const RECENT_PROJECTS_KEY = 'broadcast_recent_projects_v1';
        let recentProjects = [];
        let activeHomeTab = 'recent';
        let homeLayoutMode = 'grid';

        const QUICK_TEMPLATES = [
            {
                id: 'tpl-blank',
                title: 'Schema Vuoto',
                subtitle: 'Canvas pulito per partire da zero',
                badge: 'VUOTO',
                nodes: [],
                connections: []
            },
            {
                id: 'tpl-fm-chain',
                title: 'Catena Regia & Trasmissione FM',
                subtitle: 'Mixer -> DSP / Processore -> Encoder RDS -> TX FM',
                badge: 'RADIO FM',
                nodes: [
                    { id: 't-mixer', type: 'MIXER', title: 'MIXER STUDIO', subtitle: 'Console Principale', icon: 'fa-solid fa-sliders', x: 80, y: 120, inputs: [{ id: 'in-1', label: 'IN 1', alias: 'Playout' }], outputs: [{ id: 'out-1', label: 'PGM OUT', alias: 'AES/EBU' }], color: 'green' },
                    { id: 't-dsp', type: 'PROCESSOR', title: 'PROCESSORE AUDIO', subtitle: 'Loudness & Limiter', icon: 'fa-solid fa-wave-square', x: 380, y: 120, inputs: [{ id: 'in-1', label: 'IN', alias: 'Audio In' }], outputs: [{ id: 'out-1', label: 'OUT', alias: 'MPX / AES' }], color: 'orange' },
                    { id: 't-rds', type: 'RDS', title: 'ENCODER RDS / MPX', subtitle: 'Dynamic PS & RT', icon: 'fa-solid fa-tower-cell', x: 680, y: 120, inputs: [{ id: 'in-1', label: 'MPX IN', alias: 'Composite' }], outputs: [{ id: 'out-1', label: 'OUT', alias: 'MPX+RDS' }], color: 'orange' },
                    { id: 't-tx', type: 'TRANSMITTER_ANALOG', title: 'TRASMETTITORE FM', subtitle: 'Sito TX RF', icon: 'fa-solid fa-broadcast-tower', x: 980, y: 120, inputs: [{ id: 'in-1', label: 'TX IN', alias: 'Exciter' }], outputs: [], color: 'purple' }
                ],
                connections: [
                    { id: 'tc-1', fromNode: 't-mixer', fromPort: 0, toNode: 't-dsp', toPort: 0, label: 'PGM', signalType: 'DIGITAL', color: '#00e5ff', dash: 'none', arrow: 'end' },
                    { id: 'tc-2', fromNode: 't-dsp', fromPort: 0, toNode: 't-rds', toPort: 0, label: 'AUDIO', signalType: 'ANALOG', color: '#ff3333', dash: 'none', arrow: 'end' },
                    { id: 'tc-3', fromNode: 't-rds', fromPort: 0, toNode: 't-tx', toPort: 0, label: 'MPX+RDS', signalType: 'MPX', color: '#ffcc00', dash: '6,4', arrow: 'end' }
                ]
            },
            {
                id: 'tpl-ip-dante',
                title: 'Rete IP & Audio Dante',
                subtitle: 'Switch Ethernet -> Workstation / Streamer / Codec IP',
                badge: 'IP / DANTE',
                nodes: [
                    { id: 'd-sw', type: 'ETHERNET_SWITCH', title: 'SWITCH ETHERNET', subtitle: 'VLAN Audio & Control', icon: 'fa-solid fa-ethernet', x: 100, y: 140, inputs: [{ id: 'in-1', label: 'UPLINK', alias: 'Core' }], outputs: [{ id: 'out-1', label: 'PORT 1', alias: 'Dante A' }, { id: 'out-2', label: 'PORT 2', alias: 'Codec IP' }], color: 'network' },
                    { id: 'd-pc', type: 'WORKSTATION', title: 'PC WORKSTATION', subtitle: 'Playout & Streamer SW', icon: 'fa-solid fa-desktop', x: 440, y: 80, inputs: [{ id: 'in-1', label: 'IN 1', alias: 'Dante RX' }], outputs: [{ id: 'out-1', label: 'OUT 1', alias: 'Dante TX' }], color: 'green' },
                    { id: 'd-codec', type: 'CODEC_IP', title: 'CODEC IP / STL', subtitle: 'Link Remoto IP', icon: 'fa-solid fa-globe', x: 440, y: 260, inputs: [{ id: 'in-1', label: 'IP IN', alias: 'Audio In' }], outputs: [{ id: 'out-1', label: 'IP OUT', alias: 'STL Out' }], color: 'orange' }
                ],
                connections: [
                    { id: 'dc-1', fromNode: 'd-sw', fromPort: 0, toNode: 'd-pc', toPort: 0, label: 'DANTE', signalType: 'IP_DANTE', color: '#00e676', dash: 'none', arrow: 'end' },
                    { id: 'dc-2', fromNode: 'd-sw', fromPort: 1, toNode: 'd-codec', toPort: 0, label: 'AOIP', signalType: 'IP_DANTE', color: '#00e676', dash: 'none', arrow: 'end' }
                ]
            }
        ];

        function loadRecentProjects() {
            try {
                const raw = localStorage.getItem(RECENT_PROJECTS_KEY);
                recentProjects = raw ? JSON.parse(raw) : [];
                if (!Array.isArray(recentProjects)) recentProjects = [];
            } catch (e) {
                recentProjects = [];
            }
        }

        function persistRecentProjects() {
            try {
                localStorage.setItem(RECENT_PROJECTS_KEY, JSON.stringify(recentProjects.slice(0, 24)));
            } catch (e) {
                console.warn('Impossibile salvare cronologia recenti:', e);
            }
        }

        function recordRecentProject(sourceLabel) {
            if (!Array.isArray(nodes) || (nodes.length === 0 && connections.length === 0 && projectTitle === 'Senza titolo' && sourceLabel === 'autosave')) {
                return;
            }
            loadRecentProjects();
            const titleKey = (projectTitle || 'Senza titolo').trim().toLowerCase();
            const existing = recentProjects.find(p => (p.title || '').trim().toLowerCase() === titleKey);

            const entry = {
                id: existing ? existing.id : ('proj-' + Date.now()),
                title: projectTitle || 'Senza titolo',
                subtitle: projectSubtitle || '',
                source: sourceLabel || 'Modificato',
                starred: existing ? Boolean(existing.starred) : false,
                updatedAt: new Date().toISOString(),
                nodeCount: nodes.length,
                connCount: connections.length,
                data: {
                    projectTitle,
                    projectSubtitle,
                    nodes: JSON.parse(JSON.stringify(nodes)),
                    connections: JSON.parse(JSON.stringify(connections)),
                    panX,
                    panY,
                    zoomLevel,
                    rackData: (typeof window.bdsRackSnapshot === 'function' ? window.bdsRackSnapshot() : null)
                }
            };

            recentProjects = [entry, ...recentProjects.filter(p => p.id !== entry.id)].slice(0, 24);
            persistRecentProjects();
            if (isHomeVisible()) renderHomeView();
        }

        function isHomeVisible() {
            const el = document.getElementById('adobe-home-screen');
            return el && !el.classList.contains('hidden');
        }

        function openAdobeHomeScreen() {
            recordRecentProject('Aperto');
            loadRecentProjects();
            const el = document.getElementById('adobe-home-screen');
            if (el) {
                el.classList.remove('hidden');
                renderHomeView();
            }
        }

        function closeAdobeHomeScreen() {
            const el = document.getElementById('adobe-home-screen');
            if (el) el.classList.add('hidden');
            scheduleRenderConnections();
        }

        function switchHomeTab(tab) {
            activeHomeTab = tab;
            ['recent', 'starred', 'templates'].forEach(t => {
                const btn = document.getElementById(`home-tab-${t}`);
                if (btn) btn.classList.toggle('active', t === tab);
            });
            const titleEl = document.getElementById('home-section-title');
            const subEl = document.getElementById('home-section-subtitle');
            if (tab === 'recent') {
                if (titleEl) titleEl.textContent = 'File Recenti';
                if (subEl) subEl.textContent = "Apri un progetto recente oppure importa uno schema JSON.";
            } else if (tab === 'starred') {
                if (titleEl) titleEl.textContent = 'Progetti Preferiti';
                if (subEl) subEl.textContent = 'Accesso rapido ai diagrammi contrassegnati con la stella.';
            } else {
                if (titleEl) titleEl.textContent = 'Modelli Rapidi';
                if (subEl) subEl.textContent = 'Crea un diagramma partendo da una struttura broadcast preconfigurata.';
            }
            renderHomeView();
        }

        function setHomeLayout(mode) {
            homeLayoutMode = mode;
            const gBtn = document.getElementById('home-view-grid-btn');
            const lBtn = document.getElementById('home-view-list-btn');
            if (gBtn) gBtn.className = mode === 'grid'
                ? 'p-2 rounded-lg bg-broadcast-700 text-broadcast-accent border border-broadcast-accent/40 text-xs'
                : 'p-2 rounded-lg bg-broadcast-800 text-slate-400 hover:text-white border border-broadcast-600/60 text-xs';
            if (lBtn) lBtn.className = mode === 'list'
                ? 'p-2 rounded-lg bg-broadcast-700 text-broadcast-accent border border-broadcast-accent/40 text-xs'
                : 'p-2 rounded-lg bg-broadcast-800 text-slate-400 hover:text-white border border-broadcast-600/60 text-xs';
            renderHomeView();
        }

        function formatRelativeDate(isoStr) {
            if (!isoStr) return 'Adesso';
            const d = new Date(isoStr);
            if (Number.isNaN(d.getTime())) return 'Recente';
            const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
            if (diffSec < 60) return 'Pochi secondi fa';
            const diffMin = Math.floor(diffSec / 60);
            if (diffMin < 60) return `${diffMin} min fa`;
            const diffHr = Math.floor(diffMin / 60);
            if (diffHr < 24) return `${diffHr} ore fa`;
            return d.toLocaleString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
        }

        function toggleStarRecent(projId, e) {
            if (e) e.stopPropagation();
            const item = recentProjects.find(p => p.id === projId);
            if (!item) return;
            item.starred = !item.starred;
            persistRecentProjects();
            renderHomeView();
        }

        function removeRecentProject(projId, e) {
            if (e) e.stopPropagation();
            recentProjects = recentProjects.filter(p => p.id !== projId);
            persistRecentProjects();
            renderHomeView();
        }

        function openRecentProject(indexOrId) {
            const item = typeof indexOrId === 'number'
                ? recentProjects[indexOrId]
                : recentProjects.find(p => p.id === indexOrId);
            if (!item || !item.data) return;

            saveStateToHistory();
            const d = item.data;
            projectTitle = d.projectTitle || item.title || 'Senza titolo';
            projectSubtitle = d.projectSubtitle || '';
            nodes = Array.isArray(d.nodes) ? JSON.parse(JSON.stringify(d.nodes)) : [];
            connections = Array.isArray(d.connections) ? JSON.parse(JSON.stringify(d.connections)) : [];
            panX = Number(d.panX) || 0;
            panY = Number(d.panY) || 0;
            zoomLevel = Number(d.zoomLevel) || 1;

            if (typeof window.bdsRackRestore === 'function') window.bdsRackRestore(d.rackData || null);

            document.getElementById('project-title-input').value = projectTitle;
            document.getElementById('project-subtitle-input').value = projectSubtitle;
            selectedNodeId = null;
            selectedConnectionId = null;

            saveToLocalStorage();
            recordRecentProject('Aperto');
            closeAdobeHomeScreen();
            updateTransform();
            render();
            showToast(`Aperto: ${projectTitle}`);
        }

        function applyQuickTemplate(tplId) {
            const tpl = QUICK_TEMPLATES.find(t => t.id === tplId);
            if (!tpl) return;
            saveStateToHistory();
            projectTitle = tpl.title;
            projectSubtitle = tpl.subtitle;
            nodes = JSON.parse(JSON.stringify(tpl.nodes));
            connections = JSON.parse(JSON.stringify(tpl.connections));
            panX = 0;
            panY = 0;
            zoomLevel = 1;

            document.getElementById('project-title-input').value = projectTitle;
            document.getElementById('project-subtitle-input').value = projectSubtitle;
            selectedNodeId = null;
            selectedConnectionId = null;

            saveToLocalStorage();
            recordRecentProject('Nuovo da Modello');
            closeAdobeHomeScreen();
            updateTransform();
            render();
            showToast(`Creato da modello: ${tpl.title}`);
        }

        function homeStartNewProject() {
            saveStateToHistory();
            nodes = [];
            connections = [];
            projectTitle = 'Senza titolo';
            projectSubtitle = 'Schema a Blocchi & Routing Ingressi/Uscite Broadcast';
            panX = 0;
            panY = 0;
            zoomLevel = 1;

            document.getElementById('project-title-input').value = projectTitle;
            document.getElementById('project-subtitle-input').value = projectSubtitle;
            selectedNodeId = null;
            selectedConnectionId = null;

            closeAdobeHomeScreen();
            updateTransform();
            render();
            showToast('Nuovo diagramma pronto');
        }

        function homeImportJSON(event) {
            const file = event.target.files && event.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const parsed = JSON.parse(e.target.result);
                    if (Array.isArray(parsed.nodes) && Array.isArray(parsed.connections)) {
                        saveStateToHistory();
                        projectTitle = parsed.projectTitle || file.name.replace(/\.json$/i, '') || 'Senza titolo';
                        projectSubtitle = parsed.projectSubtitle || '';
                        nodes = parsed.nodes;
                        connections = parsed.connections;
                        panX = Number(parsed.panX) || 0;
                        panY = Number(parsed.panY) || 0;
                        zoomLevel = Number(parsed.zoomLevel) || 1;

                        document.getElementById('project-title-input').value = projectTitle;
                        document.getElementById('project-subtitle-input').value = projectSubtitle;
                        selectedNodeId = null;
                        selectedConnectionId = null;

                        if (typeof window.bdsRackRestore === 'function') window.bdsRackRestore(parsed.rackData || null);
                        saveToLocalStorage();
                        recordRecentProject('Importato JSON');
                        closeAdobeHomeScreen();
                        updateTransform();
                        render();
                        showToast(`Importato: ${projectTitle}`);
                    } else {
                        showToast('File JSON non valido');
                    }
                } catch (err) {
                    showToast('Errore durante la lettura del file JSON');
                }
            };
            reader.readAsText(file);
            event.target.value = '';
        }

        function renderHomeView() {
            loadRecentProjects();
            const searchQ = (document.getElementById('home-search-input')?.value || '').trim().toLowerCase();
            const container = document.getElementById('home-cards-container');
            const banner = document.getElementById('home-last-project-banner');
            const recentCountEl = document.getElementById('home-recent-count');
            const starredCountEl = document.getElementById('home-starred-count');

            if (recentCountEl) recentCountEl.textContent = String(recentProjects.length);
            if (starredCountEl) starredCountEl.textContent = String(recentProjects.filter(p => p.starred).length);

            if (banner) {
                if (recentProjects.length > 0 && activeHomeTab === 'recent') {
                    const top = recentProjects[0];
                    banner.classList.remove('hidden');
                    document.getElementById('home-last-project-title').textContent = top.title;
                    document.getElementById('home-last-project-meta').textContent =
                        `${top.nodeCount || 0} blocchi • ${top.connCount || 0} linee • ${top.source || 'Modificato'} • ${formatRelativeDate(top.updatedAt)}`;
                } else {
                    banner.classList.add('hidden');
                }
            }

            if (!container) return;
            container.className = homeLayoutMode === 'list'
                ? 'flex flex-col gap-2.5'
                : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4';

            if (activeHomeTab === 'templates') {
                const filteredTpls = QUICK_TEMPLATES.filter(t =>
                    !searchQ || t.title.toLowerCase().includes(searchQ) || t.subtitle.toLowerCase().includes(searchQ)
                );
                container.innerHTML = filteredTpls.map(t => `
                    <div onclick="applyQuickTemplate('${t.id}')" class="recent-card rounded-xl border border-broadcast-600/70 p-4 cursor-pointer flex flex-col justify-between gap-3">
                        <div class="space-y-1.5">
                            <div class="flex items-center justify-between">
                                <span class="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-broadcast-accent/15 text-broadcast-accent border border-broadcast-accent/30">${escapeHtml(t.badge)}</span>
                                <i class="fa-solid fa-arrow-up-right-from-square text-xs text-slate-400"></i>
                            </div>
                            <div class="text-sm font-bold text-white">${escapeHtml(t.title)}</div>
                            <div class="text-xs text-slate-400 leading-relaxed">${escapeHtml(t.subtitle)}</div>
                        </div>
                        <div class="text-[11px] font-mono text-slate-400 pt-2 border-t border-broadcast-700/80 flex items-center justify-between">
                            <span>${t.nodes.length} blocchi • ${t.connections.length} linee</span>
                            <span class="text-broadcast-accent font-semibold">Usa modello</span>
                        </div>
                    </div>
                `).join('');
                return;
            }

            let list = activeHomeTab === 'starred'
                ? recentProjects.filter(p => p.starred)
                : recentProjects;

            if (searchQ) {
                list = list.filter(p =>
                    (p.title || '').toLowerCase().includes(searchQ) ||
                    (p.subtitle || '').toLowerCase().includes(searchQ) ||
                    (p.source || '').toLowerCase().includes(searchQ)
                );
            }

            if (list.length === 0) {
                container.innerHTML = `
                    <div class="col-span-full bg-broadcast-800/60 border border-dashed border-broadcast-600/70 rounded-2xl p-10 text-center space-y-3">
                        <i class="fa-solid fa-folder-open text-3xl text-slate-500"></i>
                        <div class="text-sm font-semibold text-slate-300">
                            ${activeHomeTab === 'starred' ? 'Nessun progetto nei preferiti' : 'Nessun progetto recente trovato'}
                        </div>
                        <p class="text-xs text-slate-400 max-w-md mx-auto">Importa un file JSON esportato da Broadcast Diagram Studio per iniziare.</p>
                        <div class="pt-2 flex items-center justify-center gap-2.5">
                            <label for="home-import-file" class="px-4 py-2 bg-broadcast-accent text-broadcast-900 font-bold text-xs rounded-lg cursor-pointer"><i class="fa-solid fa-folder-open mr-1.5"></i> Apri schema JSON</label>
                        </div>
                    </div>
                `;
                return;
            }

            if (homeLayoutMode === 'list') {
                container.innerHTML = list.map(p => `
                    <div onclick="openRecentProject('${p.id}')" class="recent-card rounded-xl border border-broadcast-600/70 px-4 py-3 cursor-pointer flex items-center justify-between gap-4">
                        <div class="flex items-center gap-3 min-w-0">
                            <div class="w-9 h-9 rounded-lg bg-broadcast-700/80 border border-broadcast-600/60 text-broadcast-accent flex items-center justify-center shrink-0">
                                <i class="fa-solid fa-diagram-project"></i>
                            </div>
                            <div class="min-w-0">
                                <div class="text-xs font-bold text-white truncate">${escapeHtml(p.title)}</div>
                                <div class="text-[11px] text-slate-400 truncate">${escapeHtml(p.subtitle || 'Diagramma Broadcast')}</div>
                            </div>
                        </div>
                        <div class="flex items-center gap-4 shrink-0 text-[11px] font-mono text-slate-400">
                            <span>${p.nodeCount || 0} blocchi • ${p.connCount || 0} linee</span>
                            <span>${formatRelativeDate(p.updatedAt)}</span>
                            <button onclick="toggleStarRecent('${p.id}', event)" class="${p.starred ? 'text-amber-400' : 'text-slate-500 hover:text-amber-300'}" title="Preferito">
                                <i class="fa-${p.starred ? 'solid' : 'regular'} fa-star"></i>
                            </button>
                            <button onclick="removeRecentProject('${p.id}', event)" class="text-slate-500 hover:text-red-400" title="Rimuovi dalla cronologia">
                                <i class="fa-solid fa-trash"></i>
                            </button>
                        </div>
                    </div>
                `).join('');
            } else {
                container.innerHTML = list.map(p => `
                    <div onclick="openRecentProject('${p.id}')" class="recent-card rounded-xl border border-broadcast-600/70 p-4 cursor-pointer flex flex-col justify-between gap-3">
                        <div class="space-y-2">
                            <div class="flex items-center justify-between">
                                <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-broadcast-700/80 text-slate-300 border border-broadcast-600/60">${escapeHtml(p.source || 'Modificato')}</span>
                                <div class="flex items-center gap-2">
                                    <button onclick="toggleStarRecent('${p.id}', event)" class="${p.starred ? 'text-amber-400' : 'text-slate-500 hover:text-amber-300'} text-xs" title="Preferito">
                                        <i class="fa-${p.starred ? 'solid' : 'regular'} fa-star"></i>
                                    </button>
                                    <button onclick="removeRecentProject('${p.id}', event)" class="text-slate-500 hover:text-red-400 text-xs" title="Rimuovi">
                                        <i class="fa-solid fa-xmark"></i>
                                    </button>
                                </div>
                            </div>
                            <div class="text-sm font-bold text-white truncate" title="${escapeHtml(p.title)}">${escapeHtml(p.title)}</div>
                            <div class="text-[11px] text-slate-400 line-clamp-2 min-h-[28px]">${escapeHtml(p.subtitle || 'Diagramma a blocchi & routing broadcast')}</div>
                        </div>
                        <div class="pt-2.5 border-t border-broadcast-700/80 flex items-center justify-between text-[10px] font-mono text-slate-400">
                            <span><i class="fa-solid fa-cube text-broadcast-accent mr-1"></i>${p.nodeCount || 0} • <i class="fa-solid fa-route text-broadcast-green mx-1"></i>${p.connCount || 0}</span>
                            <span>${formatRelativeDate(p.updatedAt)}</span>
                        </div>
                    </div>
                `).join('');
            }
        }
