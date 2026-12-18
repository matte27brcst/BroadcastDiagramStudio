/* =============================================================================
   Broadcast Diagram Studio — Gestione file + toolbar responsive
   -----------------------------------------------------------------------------
   Caricato da www/index.html (build desktop). Funziona anche in un browser
   normale: in quel caso usa la File System Access API e, se non disponibile,
   il download classico del JSON.

   Cosa fa
   1. Toolbar responsive: i pulsanti vanno a capo invece di essere tagliati;
      sotto i 1200px restano solo le icone (con tooltip).
   2. Gestione file nativa (quando gira dentro l'app Windows/WebView2):
      "Apri", "Salva" (sovrascrive il file corrente), "Salva con nome" con le
      finestre di Windows; Ctrl+S, Ctrl+Shift+S, Ctrl+O.
   3. Tiene traccia del file corrente e delle modifiche non salvate, così
      l'app può chiedere conferma prima di chiudere.

   Protocollo con l'host C# (Program.cs)
   JS -> host: { cmd:"ready" } | { cmd:"open" } |
               { cmd:"save", saveAs:bool, suggestedName:string, text:string } |
               { cmd:"dirty", dirty:bool, name:string }
   host -> JS: { cmd:"openFile", text:string, name:string, path:string } |
               { cmd:"saved", ok:bool, canceled?:bool, name?:string,
                 path?:string, error?:string }
   ========================================================================== */
(function () {
    'use strict';

    if (window.__bdsDesktop) return;
    window.__bdsDesktop = true;

    var host = (window.chrome && window.chrome.webview) ? window.chrome.webview : null;
    var isDesktop = !!host;

    var currentFileName = null;   /* solo nome, es. "schema_sala_a.json"   */
    var currentFilePath = null;   /* percorso completo (solo desktop)      */
    var savedSignature = null;    /* JSON salvato, per rilevare modifiche  */
    var isDirty = false;
    var memoryHandle = null;      /* fallback browser: handle del file     */

    /* ------------------------------------------------------------------ */
    /* 1. CSS toolbar                                                      */
    /* ------------------------------------------------------------------ */
    var CSS = [
        '#bds-toolbar {',
        '    flex-wrap: nowrap !important;',
        '    align-items: center;',
        '    height: auto !important;',
        '    max-height: none !important;',
        '    column-gap: .75rem;',
        '}',
        '#bds-toolbar > div:first-child {',
        '    flex: 0 1 auto;',
        '    min-width: 0;',
        '}',
        '#bds-toolbar #project-title-input,',
        '#bds-toolbar #project-subtitle-input {',
        '    width: 100% !important;',
        '    max-width: 22rem;',
        '    min-width: 0;',
        '}',
        '#bds-toolbar > div:last-child {',
        '    flex: 1 1 auto;',
        '    flex-wrap: wrap !important;',
        '    justify-content: flex-end;',
        '    row-gap: .45rem;',
        '    column-gap: .4rem;',
        '    min-width: 0;',
        '}',
        '#bds-toolbar > div:last-child > * {',
        '    flex: 0 0 auto;',
        '    margin-left: 0 !important;',
        '}',
        '#bds-toolbar .bds-sep {',
        '    height: 1.25rem !important;',
        '    align-self: center;',
        '}',
        '.bds-hidden { display: none !important; }',
        '@media (max-width: 1200px) {',
        '    #bds-toolbar .bds-btn-label { display: none; }',
        '    #bds-toolbar #project-title-input,',
        '    #bds-toolbar #project-subtitle-input { max-width: 14rem; }',
        '}'
    ].join('\n');

    var styleEl = document.createElement('style');
    styleEl.id = 'bds-desktop-styles';
    styleEl.textContent = CSS;
    document.head.appendChild(styleEl);

    /* ------------------------------------------------------------------ */
    /* 2. Utilità                                                          */
    /* ------------------------------------------------------------------ */
    function toast(msg) {
        if (typeof window.showToast === 'function') {
            try { window.showToast(msg); return; } catch (e) { }
        }
        console.log('[BDS] ' + msg);
    }

    function baseName(title) {
        var base = String(title || 'progetto')
            .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '');
        return base || 'progetto';
    }

    /* Stato del progetto, letto dalle variabili globali dell'app */
    function projectState() {
        try {
            return {
                projectTitle: projectTitle,
                projectSubtitle: projectSubtitle,
                nodes: nodes,
                connections: connections,
                panX: panX,
                panY: panY,
                zoomLevel: zoomLevel,
                rackData: (typeof window.bdsRackSnapshot === 'function' ? window.bdsRackSnapshot() : null)
            };
        } catch (e) {
            return null;
        }
    }

    function projectJson() {
        var state = projectState();
        return state ? JSON.stringify(state, null, 2) : null;
    }

    function suggestedFileName() {
        var state = projectState();
        return baseName(state && state.projectTitle) + '.json';
    }

    function markClean() {
        savedSignature = projectJson();
        setDirty(false);
    }

    function hasUnsavedChanges() {
        var text = projectJson();
        if (text === null) return false;
        /* se non c'è ancora una firma salvata, un canvas vuoto non è "sporco" */
        if (savedSignature === null) return (typeof nodes !== 'undefined' && nodes.length > 0) ||
            (typeof connections !== 'undefined' && connections.length > 0);
        return text !== savedSignature;
    }

    function setDirty(value) {
        value = !!value;
        if (value === isDirty) return;
        isDirty = value;
        if (isDesktop) {
            host.postMessage({ cmd: 'dirty', dirty: value, name: currentFileName || '' });
        }
    }

    function refreshSaveLabels() {
        var btn = document.getElementById('btn-top-save');
        if (!btn) return;
        if (currentFileName) {
            btn.title = 'Salva su "' + currentFileName + '" (Ctrl+S)';
        } else if (isDesktop) {
            btn.title = 'Salva il progetto: la prima volta ti chiede dove (Ctrl+S)';
        } else {
            btn.title = 'Salva le modifiche sul file corrente (Ctrl+S). La prima volta chiede dove salvare.';
        }
    }

    /* Dopo un salvataggio: nome progetto allineato al file, cronologia, UI */
    function afterSaveSuccess(name) {
        var state = projectState();
        if (name && state && String(state.projectTitle || '').trim().toLowerCase() === 'senza titolo') {
            var withoutExt = String(name).replace(/\.json$/i, '');
            var titleInput = document.getElementById('project-title-input');
            if (titleInput) titleInput.value = withoutExt;
            try { if (typeof updateProjectTitle === 'function') updateProjectTitle(withoutExt); } catch (e) { }
        }
        try { if (typeof saveToLocalStorage === 'function') saveToLocalStorage(); } catch (e) { }
        try { if (typeof recordRecentProject === 'function') recordRecentProject('Salvato su file'); } catch (e) { }
        try { if (typeof renderHomeView === 'function' && typeof isHomeVisible === 'function' && isHomeVisible()) renderHomeView(); } catch (e) { }
        markClean();
        refreshSaveLabels();
    }

    /* ------------------------------------------------------------------ */
    /* 3. Apertura di un progetto (testo JSON già letto dall'host)          */
    /* ------------------------------------------------------------------ */
    function applyProjectText(text, fileName, filePath, retries) {
        if (typeof updateTransform !== 'function' || typeof render !== 'function') {
            if ((retries || 0) < 50) {
                setTimeout(function () { applyProjectText(text, fileName, filePath, (retries || 0) + 1); }, 100);
                return false;
            }
            toast('Applicazione non ancora pronta: impossibile aprire il file');
            return false;
        }

        var parsed;
        try {
            parsed = JSON.parse(text);
        } catch (e) {
            toast('File JSON non valido');
            return false;
        }
        if (!parsed || !Array.isArray(parsed.nodes) || !Array.isArray(parsed.connections)) {
            toast('File non valido: mancano "nodes" o "connections"');
            return false;
        }

        try { if (typeof saveStateToHistory === 'function') saveStateToHistory(); } catch (e) { }

        projectTitle = parsed.projectTitle || String(fileName || '').replace(/\.json$/i, '') || 'Senza titolo';
        projectSubtitle = parsed.projectSubtitle || '';
        nodes = parsed.nodes;
        connections = parsed.connections;
        panX = Number(parsed.panX) || 0;
        panY = Number(parsed.panY) || 0;
        zoomLevel = Number(parsed.zoomLevel) || 1;
        if (typeof window.bdsRackRestore === 'function') window.bdsRackRestore(parsed.rackData || null);
        selectedNodeId = null;
        selectedConnectionId = null;

        var titleInput = document.getElementById('project-title-input');
        var subtitleInput = document.getElementById('project-subtitle-input');
        if (titleInput) titleInput.value = projectTitle;
        if (subtitleInput) subtitleInput.value = projectSubtitle;

        updateTransform();
        render();
        try { if (typeof closeAdobeHomeScreen === 'function') closeAdobeHomeScreen(); } catch (e) { }
        try { if (typeof saveToLocalStorage === 'function') saveToLocalStorage(); } catch (e) { }
        try { if (typeof recordRecentProject === 'function') recordRecentProject('Aperto'); } catch (e) { }
        try { if (typeof renderHomeView === 'function' && typeof isHomeVisible === 'function' && isHomeVisible()) renderHomeView(); } catch (e) { }

        currentFileName = fileName || null;
        currentFilePath = filePath || null;
        markClean();
        refreshSaveLabels();
        toast('Aperto: ' + (fileName || 'progetto'));
        return true;
    }

    /* ------------------------------------------------------------------ */
    /* 4. Salvataggio                                                      */
    /* ------------------------------------------------------------------ */
    function saveProject(forceDialog) {
        var text = projectJson();
        if (!text) {
            toast('Impossibile leggere lo stato del progetto');
            return;
        }

        if (isDesktop) {
            /* L'host apre la finestra di Windows solo se serve */
            host.postMessage({
                cmd: 'save',
                saveAs: !!forceDialog,
                suggestedName: suggestedFileName(),
                text: text
            });
            return;
        }

        saveInBrowser(text, forceDialog);
    }

    /* Fallback browser (utile per provare l'app fuori da Windows) */
    function saveInBrowser(text, forceDialog) {
        if (typeof window.showSaveFilePicker !== 'function') {
            var fileName = suggestedFileName();
            var anchor = document.createElement('a');
            anchor.href = 'data:text/json;charset=utf-8,' + encodeURIComponent(text);
            anchor.download = fileName;
            document.body.appendChild(anchor);
            anchor.click();
            anchor.remove();
            currentFileName = fileName;
            afterSaveSuccess(fileName);
            toast('Salvato: ' + fileName);
            return;
        }

        var picker = (!forceDialog && memoryHandle) ? Promise.resolve(memoryHandle) : window.showSaveFilePicker({
            suggestedName: suggestedFileName(),
            types: [{ description: 'Progetto diagramma Broadcast (JSON)', accept: { 'application/json': ['.json'] } }]
        });

        picker.then(function (handle) {
            memoryHandle = handle;
            currentFileName = handle.name;
            return handle.createWritable().then(function (writable) {
                return writable.write(text).then(function () { return writable.close(); });
            });
        }).then(function () {
            afterSaveSuccess(currentFileName);
            toast('Salvato: ' + currentFileName);
        }).catch(function (err) {
            if (err && err.name === 'AbortError') return;
            console.error('[BDS] salvataggio non riuscito', err);
            toast('Salvataggio annullato o non riuscito');
        });
    }

    function openProjectDialog() {
        if (isDesktop) {
            host.postMessage({ cmd: 'open' });
            return;
        }
        /* Browser: si usa il selettore file già presente nell'app */
        var input = document.getElementById('import-file');
        if (input) input.click();
    }

    /* ------------------------------------------------------------------ */
    /* 5. Messaggi dall'host (app Windows)                                 */
    /* ------------------------------------------------------------------ */
    if (isDesktop) {
        host.addEventListener('message', function (event) {
            var data = event.data;
            if (!data || typeof data !== 'object') return;

            if (data.cmd === 'openFile') {
                applyProjectText(String(data.text || ''), data.name || null, data.path || null, 0);
            } else if (data.cmd === 'saved') {
                if (data.canceled) return;
                if (!data.ok) {
                    toast('Salvataggio non riuscito: ' + (data.error || 'errore sconosciuto'));
                    return;
                }
                currentFileName = data.name || currentFileName;
                currentFilePath = data.path || currentFilePath;
                afterSaveSuccess(currentFileName);
                toast('Salvato: ' + currentFileName);
            }
        });
    }

    /* ------------------------------------------------------------------ */
    /* 6. Toolbar                                                          */
    /* ------------------------------------------------------------------ */
    function makeButton(id, icon, label, title, classes) {
        var btn = document.createElement('button');
        btn.id = id;
        btn.type = 'button';
        btn.title = title;
        btn.className = classes;
        var i = document.createElement('i');
        i.className = icon;
        btn.appendChild(i);
        btn.appendChild(document.createTextNode(' ' + label + ' '));
        return btn;
    }

    function initToolbar() {
        var titleInput = document.getElementById('project-title-input');
        if (!titleInput) return;
        var header = titleInput.closest('header');
        if (!header) return;

        header.id = 'bds-toolbar';

        var pdfBtn = header.querySelector('[onclick*="exportPDF"]');
        var jsonBtn = header.querySelector('[onclick*="exportJSON"]');
        var importInput = document.getElementById('import-file');
        var importLabel = importInput ? importInput.closest('label') : null;
        var toolbar = (pdfBtn || jsonBtn || header.lastElementChild || header).parentElement;
        if (!toolbar) return;

        Array.prototype.forEach.call(header.querySelectorAll('div.h-6.w-px'), function (sep) {
            sep.classList.add('bds-sep');
        });

        /* Nella build desktop i due pulsanti "JSON"/"Import" sono sostituiti
           da "Apri"/"Salva"/"Salva con nome" (finestre native di Windows). */
        if (isDesktop) {
            if (jsonBtn) jsonBtn.classList.add('bds-hidden');
            if (importLabel) importLabel.classList.add('bds-hidden');
        }

        if (!document.getElementById('btn-top-save')) {
            var anchor = pdfBtn;

            if (isDesktop && !document.getElementById('btn-top-open')) {
                var openBtn = makeButton(
                    'btn-top-open',
                    'fa-solid fa-folder-open',
                    'Apri',
                    'Apri un progetto dal disco (Ctrl+O)',
                    'px-3 py-1.5 bg-broadcast-700 hover:bg-broadcast-600 text-slate-200 text-xs font-medium rounded-lg border border-broadcast-600/50 transition flex items-center gap-1.5'
                );
                openBtn.addEventListener('click', openProjectDialog);
                if (anchor && anchor.parentElement === toolbar) toolbar.insertBefore(openBtn, anchor);
                else toolbar.appendChild(openBtn);
            }

            var saveBtn = makeButton(
                'btn-top-save',
                'fa-solid fa-floppy-disk',
                'Salva',
                'Salva le modifiche sul file corrente (Ctrl+S)',
                'px-3 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 text-xs font-semibold rounded-lg transition flex items-center gap-1.5'
            );
            saveBtn.addEventListener('click', function () { saveProject(false); });

            var saveAsBtn = makeButton(
                'btn-top-save-as',
                'fa-solid fa-file-export',
                'Salva con nome',
                'Scegli cartella e nome del file (Ctrl+Shift+S)',
                'px-3 py-1.5 bg-broadcast-700 hover:bg-broadcast-600 text-slate-200 text-xs font-medium rounded-lg border border-broadcast-600/50 transition flex items-center gap-1.5'
            );
            saveAsBtn.addEventListener('click', function () { saveProject(true); });

            if (anchor && anchor.parentElement === toolbar) {
                toolbar.insertBefore(saveBtn, anchor);
                toolbar.insertBefore(saveAsBtn, anchor);
            } else {
                toolbar.appendChild(saveBtn);
                toolbar.appendChild(saveAsBtn);
            }
        }

        /* Etichette avvolte in uno span: sotto i 1200px restano le sole icone */
        Array.prototype.forEach.call(toolbar.querySelectorAll('button, label'), function (el) {
            if (el.classList.contains('bds-no-label-wrap')) return;
            Array.prototype.slice.call(el.childNodes).forEach(function (node) {
                if (node.nodeType === 3 && node.textContent.trim() !== '') {
                    var text = node.textContent.trim();
                    var span = document.createElement('span');
                    span.className = 'bds-btn-label';
                    span.textContent = text;
                    if (!el.title) el.title = text;
                    el.replaceChild(span, node);
                    el.appendChild(document.createTextNode(' '));
                }
            });
        });

        refreshSaveLabels();
    }

    /* ------------------------------------------------------------------ */
    /* 7. Tastiera                                                         */
    /* ------------------------------------------------------------------ */
    document.addEventListener('keydown', function (e) {
        var key = String(e.key || '').toLowerCase();
        if ((e.ctrlKey || e.metaKey) && !e.altKey && key === 's') {
            e.preventDefault();
            e.stopPropagation();
            saveProject(!!e.shiftKey);
        } else if ((e.ctrlKey || e.metaKey) && !e.altKey && key === 'o' && isDesktop) {
            e.preventDefault();
            e.stopPropagation();
            openProjectDialog();
        }
    }, true);

    /* ------------------------------------------------------------------ */
    /* 8. Modifiche pendenti / nuovo progetto                              */
    /* ------------------------------------------------------------------ */
    /* render() viene chiamata dall'app a ogni modifica: la usiamo per
       sapere se il progetto è "sporco" (indicatore nel titolo finestra). */
    function hookRender() {
        if (typeof window.render !== 'function' || window.render.__bdsHooked) return;
        var original = window.render;
        var wrapped = function () {
            var out = original.apply(this, arguments);
            try { setDirty(hasUnsavedChanges()); } catch (e) { }
            return out;
        };
        wrapped.__bdsHooked = true;
        window.render = wrapped;
    }

    /* Nuovo progetto: il file corrente non è più quello */
    function resetCurrentFile() {
        currentFileName = null;
        currentFilePath = null;
        memoryHandle = null;
        savedSignature = null;
        setDirty(false);
        refreshSaveLabels();
    }

    function hookNewProject() {
        ['homeStartNewProject', 'confirmNewProject'].forEach(function (name) {
            var original = window[name];
            if (typeof original !== 'function' || original.__bdsHooked) return;
            var wrapped = function () {
                var out = original.apply(this, arguments);
                resetCurrentFile();
                return out;
            };
            wrapped.__bdsHooked = true;
            window[name] = wrapped;
        });
    }

    /* ------------------------------------------------------------------ */
    /* 9. Avvio                                                            */
    /* ------------------------------------------------------------------ */
    function boot() {
        initToolbar();
        hookRender();
        hookNewProject();
        savedSignature = projectJson();
        if (isDesktop) {
            try { host.postMessage({ cmd: 'ready' }); } catch (e) { }
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
    window.addEventListener('load', function () {
        hookRender();
        hookNewProject();
        refreshSaveLabels();
    });

    /* ------------------------------------------------------------------ */
    /* 10. Applicazione di un progetto generato dall'IA                    */
    /*     (mantiene il file corrente: è una modifica, non un "apri")      */
    /* ------------------------------------------------------------------ */
    function applyAiProjectObject(project) {
        if (!project || !Array.isArray(project.nodes) || !Array.isArray(project.connections)) return false;
        if (typeof updateTransform !== 'function' || typeof render !== 'function') return false;

        try { if (typeof saveStateToHistory === 'function') saveStateToHistory(); } catch (e) { }

        if (project.projectTitle) {
            projectTitle = String(project.projectTitle);
            var titleInput = document.getElementById('project-title-input');
            if (titleInput) titleInput.value = projectTitle;
        }
        if (project.projectSubtitle !== undefined && project.projectSubtitle !== null) {
            projectSubtitle = String(project.projectSubtitle);
            var subtitleInput = document.getElementById('project-subtitle-input');
            if (subtitleInput) subtitleInput.value = projectSubtitle;
        }

        nodes = project.nodes;
        connections = project.connections;
        panX = Number(project.panX) || 0;
        panY = Number(project.panY) || 0;
        zoomLevel = Number(project.zoomLevel) || 1;
        if (project.rackData && typeof window.bdsRackRestore === 'function') window.bdsRackRestore(project.rackData);
        selectedNodeId = null;
        selectedConnectionId = null;

        updateTransform();
        render();
        setDirty(true); // il diagramma è cambiato rispetto al file salvato

        try { if (typeof saveToLocalStorage === 'function') saveToLocalStorage(); } catch (e) { }
        return true;
    }

    /* ------------------------------------------------------------------ */
    /* 10. API usata dall'host C# e per prove manuali                      */
    /* ------------------------------------------------------------------ */
    window.bdsApplyAiProjectObject = applyAiProjectObject;
    window.bdsHasUnsavedChanges = function () { return hasUnsavedChanges(); };
    window.bdsExportProjectJson = function () { return projectJson() || ''; };
    window.bdsCurrentFileName = function () { return currentFileName; };
    window.bdsOpenProjectText = function (text, name, path) { return applyProjectText(text, name, path, 0); };
    window.bdsSaveProject = function (forceDialog) { saveProject(!!forceDialog); };
    window.bdsDesktopInfo = function () {
        return { desktop: isDesktop, fileName: currentFileName, filePath: currentFilePath, dirty: isDirty };
    };
})();
