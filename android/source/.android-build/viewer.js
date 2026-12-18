/* =====================================================================
   Broadcast Diagram Viewer — sola lettura
   - forza la modalità "Esplora" (pan/pinch + spotlight)
   - titolo non modificabile, niente scorciatoie che cancellano/annullano
   - messaggio "apri schema" quando il canvas è vuoto
   - vista rack: pan e selezione sì, spostamento/aggiunta/eliminazione no;
     su schermi stretti i dettagli si aprono come pannello laterale
   ===================================================================== */
(function () {
    'use strict';

    if (window.__bdsViewerLoaded) return;
    window.__bdsViewerLoaded = true;

    function ready(fn) {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
        else fn();
    }

    function blockEditKeys(e) {
        var t = e.target || {};
        var tag = String(t.tagName || '').toUpperCase();
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable) return;
        var key = String(e.key || '');
        var mod = e.ctrlKey || e.metaKey;
        var block = key === 'Delete' || key === 'Backspace' ||
            (mod && (key.toLowerCase() === 'z' || key.toLowerCase() === 's'));
        if (!block) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    }

    function setupEmptyState() {
        var host = document.getElementById('canvas-container');
        var list = document.getElementById('diagram-nodes');
        if (!host || !list || document.getElementById('bds-viewer-empty')) return;

        var box = document.createElement('div');
        box.id = 'bds-viewer-empty';
        box.innerHTML =
            '<div class="bds-ve-icon"><i class="fa-solid fa-diagram-project"></i></div>' +
            '<div class="bds-ve-title">Nessuno schema aperto</div>' +
            '<div class="bds-ve-sub">Apri un file JSON esportato da Broadcast Diagram Studio ' +
            'per consultare lo schema a blocchi e la vista armadi rack.</div>' +
            '<button type="button" id="bds-empty-open"><i class="fa-solid fa-folder-open"></i> ' +
            'Apri schema JSON</button>';
        host.appendChild(box);

        var openBtn = box.querySelector('#bds-empty-open');
        if (openBtn) openBtn.addEventListener('click', function () {
            var input = document.getElementById('import-file');
            if (input) input.click();
        });

        function sync() {
            box.classList.toggle('bds-hidden', list.children.length > 0);
        }
        if (window.MutationObserver) new MutationObserver(sync).observe(list, { childList: true });
        sync();
    }

    /* Zoom in basso a destra, come nel viewer precedente: il cluster esce
       dalla testata e diventa un comando flottante sul canvas. */
    function setupZoomFab() {
        var bar = document.getElementById('bds-toolbar');
        var zoomInBtn = bar ? bar.querySelector('button[onclick="zoomIn()"]') : null;
        var fitBtn = document.getElementById('btn-fit-screen');
        var zoomOutBtn = bar ? bar.querySelector('button[onclick="zoomOut()"]') : null;
        if (!fitBtn && !zoomInBtn) return;

        var oldLabel = fitBtn ? fitBtn.querySelector('#zoom-percent-label') : null;
        var startPct = (oldLabel && oldLabel.textContent) || '100%';

        var trailingDivider = zoomOutBtn ? zoomOutBtn.nextElementSibling : null;
        if (trailingDivider && !trailingDivider.classList.contains('w-px')) trailingDivider = null;
        [zoomInBtn, fitBtn, zoomOutBtn].forEach(function (el) {
            if (el && el.parentNode) el.parentNode.removeChild(el);
        });
        if (trailingDivider && trailingDivider.parentNode) {
            trailingDivider.parentNode.removeChild(trailingDivider);
        }

        var fab = document.createElement('div');
        fab.id = 'bds-zoom-fab';
        fab.innerHTML =
            '<button type="button" data-bds-zoom="in" title="Zoom avanti">' +
            '<i class="fa-solid fa-plus"></i></button>' +
            '<button type="button" id="bds-zoom-fit" title="Adatta allo schermo">' +
            '<span id="zoom-percent-label">' + startPct + '</span></button>' +
            '<button type="button" data-bds-zoom="out" title="Zoom indietro">' +
            '<i class="fa-solid fa-minus"></i></button>';
        document.body.appendChild(fab);

        fab.querySelector('[data-bds-zoom="in"]').addEventListener('click', function () {
            if (typeof window.zoomIn === 'function') window.zoomIn();
        });
        fab.querySelector('[data-bds-zoom="out"]').addEventListener('click', function () {
            if (typeof window.zoomOut === 'function') window.zoomOut();
        });
        fab.querySelector('#bds-zoom-fit').addEventListener('click', function () {
            if (typeof window.fitDiagramToScreen === 'function') window.fitDiagramToScreen();
        });

        /* Visibile solo con uno schema o un armadio aperto, mai in home. */
        var home = document.getElementById('adobe-home-screen');
        var list = document.getElementById('diagram-nodes');
        var rack = document.getElementById('rk-canvas');
        function sync() {
            var homeOn = !!(home && !home.classList.contains('hidden'));
            var hasNodes = !!(list && list.children.length);
            var hasRack = !!(rack && rack.querySelector('.rk-frame'));
            fab.classList.toggle('bds-hidden', homeOn || (!hasNodes && !hasRack));
        }
        if (window.MutationObserver) {
            if (home) new MutationObserver(sync).observe(home, { attributes: true, attributeFilter: ['class'] });
            if (list) new MutationObserver(sync).observe(list, { childList: true });
            if (rack) new MutationObserver(sync).observe(rack, { childList: true });
        }
        sync();
    }

    function esc(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function viewerState() {
        try {
            if (typeof window.__bdsViewerState === 'function') return window.__bdsViewerState();
        } catch (e) { /* stato non disponibile */ }
        return null;
    }

    function portConnectorShort(port) {
        try {
            var key = port && port.connector;
            if (key && typeof PORT_CONNECTORS !== 'undefined' && PORT_CONNECTORS[key]) {
                return PORT_CONNECTORS[key].short || '';
            }
        } catch (e) { }
        return '';
    }

    function resolvePort(owner, ref, listKey) {
        if (!owner) return null;
        var arr = Array.isArray(owner[listKey]) ? owner[listKey] : [];
        var idx = 0;
        if (typeof resolvePortIndex === 'function') {
            try { idx = resolvePortIndex(owner, ref, listKey); } catch (e) { idx = 0; }
        } else if (typeof ref === 'number') {
            idx = ref;
        }
        return arr[idx] || null;
    }

    function portRowHtml(port) {
        if (!port) return '';
        var conn = portConnectorShort(port);
        return '<div class="bds-dt-port">' +
            '<span class="bds-dt-port-name">' + esc(port.label || '') + '</span>' +
            (port.alias ? '<span class="bds-dt-port-alias">' + esc(port.alias) + '</span>' : '') +
            (conn ? '<span class="bds-dt-port-conn">' + esc(conn) + '</span>' : '') +
            '</div>';
    }

    /* Scheda dettagli del blocco: gli stessi dati della 1.1 (porte, linee
       collegate, codice cavo), in sola lettura e senza comandi di modifica. */
    function buildNodeDetailsBody(node, state) {
        var conns = state.connections || [];
        var nodes = state.nodes || [];
        var inputs = Array.isArray(node.inputs) ? node.inputs : [];
        var outputs = Array.isArray(node.outputs) ? node.outputs : [];
        var related = conns.filter(function (c) {
            return c.fromNode === node.id || c.toNode === node.id;
        });
        var host = node.hostNodeId ? nodes.filter(function (n) { return n.id === node.hostNodeId; })[0] : null;

        var html = '<div class="bds-dt-summary">' +
            '<div class="bds-dt-badge">' + esc(node.type || 'BLOCCO') + '</div>' +
            '<div class="bds-dt-counts">' + inputs.length + ' IN · ' + outputs.length + ' OUT</div>' +
            '</div>';

        if (node.subtitle) html += '<div class="bds-dt-sub">' + esc(node.subtitle) + '</div>';
        if (host) html += '<div class="bds-dt-host"><i class="fa-solid fa-link"></i> Host: ' + esc(host.title) + '</div>';

        if (!inputs.length && !outputs.length) {
            html += '<div class="bds-dt-empty">Nessuna porta definita su questo blocco.</div>';
        } else {
            if (inputs.length) {
                html += '<div class="bds-dt-sec"><div class="bds-dt-label">Ingressi (' + inputs.length + ')</div>' +
                    inputs.map(portRowHtml).join('') + '</div>';
            }
            if (outputs.length) {
                html += '<div class="bds-dt-sec"><div class="bds-dt-label">Uscite (' + outputs.length + ')</div>' +
                    outputs.map(portRowHtml).join('') + '</div>';
            }
        }

        html += '<div class="bds-dt-sec"><div class="bds-dt-label">Linee collegate (' + related.length + ')</div>';
        if (!related.length) {
            html += '<div class="bds-dt-empty">Nessuna linea collegata direttamente a questo blocco.</div>';
        } else {
            html += related.map(function (c) {
                var isOut = c.fromNode === node.id;
                var other = nodes.filter(function (n) { return n.id === (isOut ? c.toNode : c.fromNode); })[0] || {};
                var localPort = isOut ? resolvePort(node, c.fromPort, 'outputs') : resolvePort(node, c.toPort, 'inputs');
                var remotePort = isOut ? resolvePort(other, c.toPort, 'inputs') : resolvePort(other, c.fromPort, 'outputs');
                var code = (c.cableCode && String(c.cableCode).trim()) ||
                    ('C-' + String(conns.indexOf(c) + 1).padStart(2, '0'));
                var signal = '';
                try {
                    if (typeof SIGNAL_TYPES !== 'undefined' && SIGNAL_TYPES[c.signalType]) {
                        signal = SIGNAL_TYPES[c.signalType].label || '';
                    }
                } catch (e) { }
                var nameOf = function (p) {
                    if (!p) return '';
                    return p.alias ? p.label + ' (' + p.alias + ')' : (p.label || '');
                };
                return '<div class="bds-dt-line">' +
                    '<div class="bds-dt-line-top">' +
                    '<span class="bds-dt-dir ' + (isOut ? 'is-out' : 'is-in') + '">' +
                    (isOut ? 'USCITA →' : '← INGRESSO') + '</span>' +
                    '<span class="bds-dt-code">' + esc(code) + '</span>' +
                    '</div>' +
                    '<div class="bds-dt-other">' + esc(other.title || (isOut ? 'Destinazione' : 'Sorgente')) + '</div>' +
                    (node.type !== 'NOTE' ? '<div class="bds-dt-line-meta">' +
                        (nameOf(localPort) ? '<span>Qui: <strong>' + esc(nameOf(localPort)) + '</strong></span>' : '') +
                        (nameOf(remotePort) ? '<span>Remoto: <strong>' + esc(nameOf(remotePort)) + '</strong></span>' : '') +
                        (signal ? '<span>' + esc(signal) + '</span>' : '') +
                        (c.label ? '<span>· ' + esc(c.label) + '</span>' : '') +
                        '</div>' : '') +
                    '</div>';
            }).join('');
        }
        html += '</div>';
        return html;
    }

    function setupBlockDetailsSheet() {
        if (document.getElementById('bds-dt-sheet')) return;

        var sheet = document.createElement('section');
        sheet.id = 'bds-dt-sheet';
        sheet.innerHTML =
            '<div class="bds-dt-head">' +
            '<div class="bds-dt-heading">' +
            '<div class="bds-dt-kicker" id="bds-dt-kicker">Dettagli blocco</div>' +
            '<div class="bds-dt-title" id="bds-dt-title"></div>' +
            '</div>' +
            '<button type="button" id="bds-dt-close" aria-label="Chiudi dettagli">' +
            '<i class="fa-solid fa-xmark"></i></button>' +
            '</div>' +
            '<div class="bds-dt-body" id="bds-dt-body"></div>';
        document.body.appendChild(sheet);

        var titleEl = sheet.querySelector('#bds-dt-title');
        var bodyEl = sheet.querySelector('#bds-dt-body');
        var openedNodeId = null;
        var pending = null;

        function close() {
            openedNodeId = null;
            sheet.classList.remove('bds-open');
            document.body.classList.remove('bds-sheet-open');
        }

        function open(nodeId) {
            var state = viewerState();
            if (!state) return;
            var node = (state.nodes || []).filter(function (n) { return n.id === nodeId; })[0];
            if (!node) return;
            titleEl.textContent = node.title || node.type || 'Blocco';
            bodyEl.innerHTML = buildNodeDetailsBody(node, state);
            bodyEl.scrollTop = 0;
            openedNodeId = nodeId;
            sheet.classList.add('bds-open');
            document.body.classList.add('bds-sheet-open');
        }

        sheet.querySelector('#bds-dt-close').addEventListener('click', close);

        /* La selezione la fa il modulo schema: qui la leggiamo dopo il suo
           click, così la scheda mostra il blocco appena toccato. */
        document.addEventListener('click', function (e) {
            var t = e.target;
            if (!t || !t.closest) return;
            if (t.closest('#bds-dt-sheet')) return;

            var card = t.closest('#diagram-nodes > div[id^="node-element-"]');
            if (card) {
                var id = card.id.replace('node-element-', '');
                if (pending) clearTimeout(pending);
                pending = setTimeout(function () {
                    pending = null;
                    if (openedNodeId === id && sheet.classList.contains('bds-open')) close();
                    else open(id);
                }, 0);
                return;
            }

            /* Tocco sul vuoto del canvas (o passaggio al rack): chiudi. */
            if (openedNodeId && (t.closest('#canvas-container') || t.closest('#bds-rack-view'))) close();
        }, true);

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && sheet.classList.contains('bds-open')) close();
        }, true);

        var rackView = document.getElementById('bds-rack-view');
        if (rackView && window.MutationObserver) {
            new MutationObserver(function () {
                if (rackView.classList.contains('active')) close();
            }).observe(rackView, { attributes: true, attributeFilter: ['class'] });
        }
    }

    function setupRackViewer() {
        var view = document.getElementById('bds-rack-view');
        if (!view) return;

        /* Pulsante "Dettagli" (visibile solo su schermi stretti). */
        var toolbar = view.querySelector('.rk-toolbar');
        if (toolbar && !document.getElementById('rk-btn-details')) {
            var details = document.createElement('button');
            details.type = 'button';
            details.id = 'rk-btn-details';
            details.className = 'rk-btn rk-details-btn';
            details.innerHTML = '<i class="fa-solid fa-circle-info"></i> Dettagli';
            details.addEventListener('click', function () {
                var insp = view.querySelector('.rk-insp');
                if (insp) insp.classList.toggle('rk-open');
            });
            var spacer = toolbar.querySelector('.rk-spacer');
            toolbar.insertBefore(details, spacer || null);
        }

        /* L'ispettore viene ridisegnato a ogni selezione: togli i blocchi di
           modifica e rendi i campi sola lettura. */
        var body = view.querySelector('#rk-insp-body');
        if (body) {
            var cleaning = false;
            var clean = function () {
                if (cleaning) return;
                cleaning = true;

                Array.prototype.forEach.call(body.querySelectorAll('.rk-sec'), function (sec) {
                    if (sec.querySelector('.rk-pal-zone')) sec.parentNode.removeChild(sec);
                });
                Array.prototype.forEach.call(body.querySelectorAll('.rk-actions'), function (act) {
                    act.parentNode.removeChild(act);
                });
                Array.prototype.forEach.call(body.querySelectorAll(
                    '[data-rk-action="delete-rack"],[data-rk-action="save-custom"],' +
                    '[data-rk-action="duplicate-item"],[data-rk-action="delete-item"],' +
                    '[data-rk-action="import-node"],[data-rk-action="auto-place"]'
                ), function (btn) {
                    var sec = btn.closest('.rk-sec');
                    if (sec && sec.querySelectorAll('button').length <= 1) sec.parentNode.removeChild(sec);
                    else btn.parentNode.removeChild(btn);
                });
                Array.prototype.forEach.call(body.querySelectorAll('input,textarea'), function (el) {
                    el.readOnly = true;
                    el.tabIndex = -1;
                });
                Array.prototype.forEach.call(body.querySelectorAll('select'), function (el) {
                    el.tabIndex = -1;
                });

                cleaning = false;
            };
            if (window.MutationObserver) {
                new MutationObserver(function () { setTimeout(clean, 0); })
                    .observe(body, { childList: true, subtree: true });
            }
            clean();
        }

        /* Messaggio armadio vuoto e note senza editing. */
        var canvas = view.querySelector('#rk-canvas');
        if (canvas) {
            var fix = function () {
                var empty = canvas.querySelector('.rk-board-empty');
                if (empty && !empty.dataset.bdsViewer) {
                    empty.dataset.bdsViewer = '1';
                    empty.innerHTML = '<i class="fa-solid fa-server"></i>' +
                        '<div class="rk-board-empty-t">Nessun armadio in questo schema</div>';
                }
                var hint = canvas.querySelector('.rk-empty-hint');
                if (hint) hint.style.display = 'none';
                Array.prototype.forEach.call(
                    canvas.querySelectorAll('.rk-rack-notes-txt,.rk-note-text'),
                    function (el) { el.readOnly = true; el.tabIndex = -1; }
                );
            };
            if (window.MutationObserver) {
                new MutationObserver(function () { setTimeout(fix, 0); })
                    .observe(canvas, { childList: true });
            }
            fix();
        }

        /* Trascinare armadi, apparati e note è editing: fermiamo il pointerdown
           prima che arrivi al modulo rack. Il click (selezione) resta attivo. */
        document.addEventListener('pointerdown', function (e) {
            if (!view.classList.contains('active')) return;
            var target = e.target;
            if (!target || !target.closest) return;
            if (target.closest('.rk-head,.rk-note-head,.rk-item,.rk-rack-notes,.rk-note-card')) {
                e.stopPropagation();
            }
        }, true);

        /* Chiudi il pannello dettagli toccando fuori. */
        document.addEventListener('click', function (e) {
            var insp = view.querySelector('.rk-insp.rk-open');
            if (!insp) return;
            if (!e.target || !e.target.closest) return;
            if (!insp.contains(e.target) && !e.target.closest('#rk-btn-details')) insp.classList.remove('rk-open');
        }, true);
    }

    function init() {
        document.body.classList.add('bds-viewer');

        ['project-title-input', 'project-subtitle-input'].forEach(function (id) {
            var el = document.getElementById(id);
            if (!el) return;
            el.readOnly = true;
            el.tabIndex = -1;
            el.removeAttribute('onchange');
        });

        try {
            if (typeof window.setMode === 'function') window.setMode('view');
        } catch (e) { /* la pagina resta comunque visibile */ }

        /* La home serve solo a scegliere un progetto: prima si torna allo schema. */
        if (typeof window.openAdobeHomeScreen === 'function') {
            var origHome = window.openAdobeHomeScreen;
            window.openAdobeHomeScreen = function () {
                try {
                    if (typeof window.showSchemaView === 'function') window.showSchemaView();
                } catch (e) { }
                return origHome.apply(this, arguments);
            };
        }

        setupEmptyState();
        setupZoomFab();
        setupBlockDetailsSheet();
        setupRackViewer();

        document.addEventListener('keydown', blockEditKeys, true);
        document.addEventListener('dragstart', function (e) {
            e.preventDefault();
            e.stopPropagation();
        }, true);
    }

    ready(init);
})();
