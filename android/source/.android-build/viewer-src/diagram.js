let projectTitle = "Senza titolo";
        let projectSubtitle = "Schema a Blocchi & Routing Ingressi/Uscite Broadcast";
        let nodes = [];
        let connections = [];
        let customBlocksLibrary = [];
        let historyStack = [];
        
        let selectedNodeId = null;
        let selectedConnectionId = null;
        let focusedNodeIds = new Set();
        let traceFullChain = false;
        let showCableCodes = true;
        let activeMode = 'select';
        let connectSource = null;
        
        let panX = 0;
        let panY = 0;
        let zoomLevel = 1;
        let isPanning = false;
        let panStartX = 0;
        let panStartY = 0;
        let isSpacePressed = false;
        let connRafId = null;

        const SIGNAL_TYPES = {
            ANALOG: { label: 'Audio Analogico', color: '#ff3333', dash: 'none' },
            DIGITAL: { label: 'Audio Digitale AES/EBU', color: '#00e5ff', dash: 'none' },
            MPX: { label: 'Segnale MPX', color: '#ffcc00', dash: '6,4' },
            IP_DANTE: { label: 'Network / IP Audio (Dante)', color: '#00e676', dash: 'none' },
            VIDEO: { label: 'Video SDI / HDMI / NDI', color: '#ec4899', dash: 'none' },
            LAN_DATA: { label: 'LAN / Dati di rete', color: '#3b82f6', dash: 'none' },
            GPI_GPO: { label: 'GPI / GPO (tally, controllo)', color: '#f97316', dash: '2,2' },
            CUSTOM: { label: 'Personalizzato', color: '#ab47bc', dash: 'none' }
        };

        /* ===== Connettori fisici delle porte =====
           Ogni porta di ingresso/uscita può mostrare il simbolo del connettore
           realmente presente sulla macchina al posto del "pallino" tondo.
           La proprietà è opzionale: senza di essa resta il pallino generico.  */
        const PORT_CONNECTORS = {
            none:    { label: 'Nessuno (pallino generico)', short: 'Pallino generico', color: '' },
            xlr_f:   { label: 'XLR femmina — ingresso audio bilanciato', short: 'XLR femmina (IN)', color: '#34d399' },
            xlr_m:   { label: 'XLR maschio — uscita audio bilanciata', short: 'XLR maschio (OUT)', color: '#10b981' },
            jack:    { label: 'Jack 6,3 mm (TRS / TS)', short: 'Jack 6,3 mm', color: '#a3e635' },
            rca:     { label: 'RCA / Phono', short: 'RCA / Phono', color: '#f472b6' },
            bnc_mpx: { label: 'BNC — MPX radio', short: 'BNC (MPX radio)', color: '#fbbf24' },
            bnc_sdi: { label: 'BNC — video SDI', short: 'BNC (video SDI)', color: '#38bdf8' },
            rj45:    { label: 'Ethernet RJ45 — LAN / Dante / AES67 (AoIP)', short: 'Ethernet RJ45', color: '#818cf8' },
            hdmi:    { label: 'HDMI — video non professionale', short: 'HDMI', color: '#c084fc' },
            serial:  { label: 'Seriale / GPI-GPO (DB9, tally)', short: 'Seriale / GPI', color: '#fb923c' }
        };

        function getPortConnectorKey(port) {
            const key = port && port.connector;
            return (key && PORT_CONNECTORS[key]) ? key : 'none';
        }

        function getPortConnectorLabel(port) {
            return PORT_CONNECTORS[getPortConnectorKey(port)].label;
        }

        function getPortConnectorColor(port) {
            return PORT_CONNECTORS[getPortConnectorKey(port)].color;
        }

        const PORT_CONNECTOR_GLYPHS = {
            xlr_f: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="6.6" r="2.1"/><circle cx="7.3" cy="14.6" r="2.1"/><circle cx="16.7" cy="14.6" r="2.1"/>',
            xlr_m: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="6.6" r="1.9" fill="currentColor"/><circle cx="7.3" cy="14.6" r="1.9" fill="currentColor"/><circle cx="16.7" cy="14.6" r="1.9" fill="currentColor"/>',
            jack: '<rect x="9.6" y="2.4" width="4.8" height="2.6" rx="0.8"/><rect x="7.4" y="5" width="9.2" height="3.4" rx="0.9"/><rect x="9" y="8.4" width="6" height="13.2" rx="1.6"/><path d="M11 12.8h2"/>',
            rca: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.6"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>',
            bnc_mpx: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.4"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>',
            bnc_sdi: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.4"/><path d="M3.4 12h3.2M17.4 12h3.2"/>',
            rj45: '<rect x="3.4" y="8" width="17.2" height="12" rx="1.6"/><path d="M7.4 8V4.8h9.2V8"/><path d="M8.4 11v5.6M11 11v5.6M13 11v5.6M15.6 11v5.6"/>',
            hdmi: '<path d="M2.8 8.2h18.4v5.4l-2.4 4.4H5.2l-2.4-4.4z"/><path d="M6.6 11.2h1.8M10.2 11.2h1.8M13.8 11.2h1.8"/>',
            serial: '<path d="M3.8 7h16.4v6.6l-3.2 4.4H7l-3.2-4.4z"/><circle cx="8.4" cy="11.4" r="1" fill="currentColor"/><circle cx="12" cy="11.4" r="1" fill="currentColor"/><circle cx="15.6" cy="11.4" r="1" fill="currentColor"/>'
        };

        function portConnectorGlyph(key) {
            const body = PORT_CONNECTOR_GLYPHS[key];
            if (!body) return '';
            return `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
        }

        /* Markup del "pin" di una porta: simbolo del connettore o pallino tondo */
        function portPinMarkup(port) {
            const key = getPortConnectorKey(port);
            return key === 'none' ? '<span class="port-pin-dot"></span>' : portConnectorGlyph(key);
        }

        function portConnectorOptions(selected) {
            const sel = (selected && PORT_CONNECTORS[selected]) ? selected : 'none';
            return Object.entries(PORT_CONNECTORS).map(([key, def]) =>
                `<option value="${key}" ${key === sel ? 'selected' : ''}>${def.short}</option>`
            ).join('');
        }

        const PRESET_ICONS = [
            { group: 'Audio & Studio', label: 'Microfono Studio', class: 'fa-solid fa-microphone' },
            { group: 'Audio & Studio', label: 'Microfono Gelato / Live', class: 'fa-solid fa-microphone-lines' },
            { group: 'Audio & Studio', label: 'Mixer Audio / Console', class: 'fa-solid fa-sliders' },
            { group: 'Audio & Studio', label: 'Cuffie Studio', class: 'fa-solid fa-headphones' },
            { group: 'Audio & Studio', label: 'Cuffie con Microfono', class: 'fa-solid fa-headset' },
            { group: 'Audio & Studio', label: 'Monitor / Casse Audio', class: 'fa-solid fa-volume-high' },
            { group: 'Audio & Studio', label: 'Amplificatore / Tromba', class: 'fa-solid fa-bullhorn' },
            { group: 'Audio & Studio', label: 'Onda Sonora / Processore DSP', class: 'fa-solid fa-wave-square' },
            { group: 'Audio & Studio', label: 'Lettore CD / Disco', class: 'fa-solid fa-compact-disc' },
            { group: 'Audio & Studio', label: 'Vinile / Giradischi', class: 'fa-solid fa-record-vinyl' },
            { group: 'Audio & Studio', label: 'Musica / Playlist', class: 'fa-solid fa-music' },
            { group: 'Audio & Studio', label: 'Podcast / On-Air', class: 'fa-solid fa-podcast' },
            { group: 'Apparati di Rete', label: 'Router IP / Server', class: 'fa-solid fa-server' },
            { group: 'Apparati di Rete', label: 'Switch Ethernet', class: 'fa-solid fa-ethernet' },
            { group: 'Apparati di Rete', label: 'Modem 4G / 5G', class: 'fa-solid fa-signal' },
            { group: 'Apparati di Rete', label: 'Access Point Wi-Fi', class: 'fa-solid fa-wifi' },
            { group: 'Apparati di Rete', label: 'Firewall / Gateway', class: 'fa-solid fa-shield-halved' },
            { group: 'RF & Trasmissione', label: 'Traliccio / Trasmettitore FM', class: 'fa-solid fa-broadcast-tower' },
            { group: 'RF & Trasmissione', label: 'Cella / Ripetitore / RDS', class: 'fa-solid fa-tower-cell' },
            { group: 'RF & Trasmissione', label: 'Parabola / Link Satellite', class: 'fa-solid fa-satellite-dish' },
            { group: 'RF & Trasmissione', label: 'Satellite in Orbita', class: 'fa-solid fa-satellite' },
            { group: 'RF & Trasmissione', label: 'Radio Ricevitore / Tuner', class: 'fa-solid fa-radio' },
            { group: 'RF & Trasmissione', label: 'Ponte Radio IP', class: 'fa-solid fa-network-wired' },
            { group: 'Matrici & IT', label: 'Diagramma Routing', class: 'fa-solid fa-diagram-project' },
            { group: 'Matrici & IT', label: 'Distributore / Branch', class: 'fa-solid fa-code-branch' },
            { group: 'Matrici & IT', label: 'Splitter Segnale', class: 'fa-solid fa-arrows-split-up-and-left' },
            { group: 'Matrici & IT', label: 'PC / Workstation Regia', class: 'fa-solid fa-desktop' },
            { group: 'Matrici & IT', label: 'Laptop / Regia Mobile', class: 'fa-solid fa-laptop' },
            { group: 'Matrici & IT', label: 'Storage / Logger Archivio', class: 'fa-solid fa-hard-drive' },
            { group: 'Matrici & IT', label: 'Streaming Web / Globe', class: 'fa-solid fa-globe' },
            { group: 'Matrici & IT', label: 'Cloud / CDN Streaming', class: 'fa-solid fa-cloud' },
            { group: 'Video & Regia TV', label: 'Videocamera Studio', class: 'fa-solid fa-video' },
            { group: 'Video & Regia TV', label: 'Telecamera PTZ', class: 'fa-solid fa-camera-rotate' },
            { group: 'Video & Regia TV', label: 'Mixer Video / Ciak', class: 'fa-solid fa-clapperboard' },
            { group: 'Video & Regia TV', label: 'Encoder Video / Pellicola', class: 'fa-solid fa-film' },
            { group: 'Video & Regia TV', label: 'Monitor Video / Multiviewer', class: 'fa-solid fa-display' },
            { group: 'Video & Regia TV', label: 'TV / Ricevitore DVB', class: 'fa-solid fa-tv' },
            { group: 'Alimentazione & Varia', label: 'UPS / Gruppo Continuità', class: 'fa-solid fa-battery-full' },
            { group: 'Alimentazione & Varia', label: 'Alimentazione / Tensione', class: 'fa-solid fa-bolt' },
            { group: 'Alimentazione & Varia', label: 'Spina / Collegamento', class: 'fa-solid fa-plug' },
            { group: 'Alimentazione & Varia', label: 'Clock / Sync Wordclock', class: 'fa-solid fa-clock' },
            { group: 'Alimentazione & Varia', label: 'Nota / Post-it', class: 'fa-solid fa-note-sticky' },
            { group: 'Alimentazione & Varia', label: 'Modulo Generico', class: 'fa-solid fa-cube' }
        ];

        window.addEventListener('DOMContentLoaded', () => {
            loadFromLocalStorage();
            loadRecentProjects();
            loadCableColorPresets();
            if (recentProjects.length === 0 && (nodes.length > 0 || connections.length > 0 || projectTitle !== 'Senza titolo')) {
                recordRecentProject('Sessione Salvata');
            }
            setupWindowEvents();
            setupAutoSave();
            updateTransform();
            render();
            renderHomeView();
        });

        function scheduleRenderConnections() {
            renderConnections();
            renderMinimap();
            if (connRafId !== null) cancelAnimationFrame(connRafId);
            connRafId = requestAnimationFrame(() => {
                connRafId = null;
                renderConnections();
                renderMinimap();
            });
        }

        function renderMinimap() {
            const mini = document.getElementById('minimap-canvas');
            if (!mini) return;
            const ctx = mini.getContext('2d');
            const mw = mini.width;
            const mh = mini.height;

            ctx.fillStyle = '#0c0f14';
            ctx.fillRect(0, 0, mw, mh);

            if (nodes.length === 0) return;

            let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            nodes.forEach(n => {
                const el = document.getElementById(`node-element-${n.id}`);
                const w = el ? el.offsetWidth : 260;
                const h = el ? el.offsetHeight : 130;
                minX = Math.min(minX, n.x);
                minY = Math.min(minY, n.y);
                maxX = Math.max(maxX, n.x + w);
                maxY = Math.max(maxY, n.y + h);
            });

            const pad = 120;
            minX -= pad; minY -= pad; maxX += pad; maxY += pad;
            const worldW = Math.max(400, maxX - minX);
            const worldH = Math.max(300, maxY - minY);
            const scale = Math.min(mw / worldW, mh / worldH);
            const offX = (mw - worldW * scale) / 2;
            const offY = (mh - worldH * scale) / 2;

            mini._bounds = { minX, minY, scale, offX, offY };

            // Linee nella minimappa
            connections.forEach(c => {
                const fn = nodes.find(n => n.id === c.fromNode);
                const tn = nodes.find(n => n.id === c.toNode);
                if (!fn || !tn) return;
                ctx.strokeStyle = c.color || '#00e5ff';
                ctx.globalAlpha = 0.45;
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(offX + (fn.x + 120 - minX) * scale, offY + (fn.y + 50 - minY) * scale);
                ctx.lineTo(offX + (tn.x - minX) * scale, offY + (tn.y + 50 - minY) * scale);
                ctx.stroke();
            });
            ctx.globalAlpha = 1;

            // Blocchi nella minimappa
            nodes.forEach(n => {
                const el = document.getElementById(`node-element-${n.id}`);
                const w = el ? el.offsetWidth : 260;
                const h = el ? el.offsetHeight : 130;
                ctx.fillStyle = getHeaderHexColor(n.color);
                ctx.fillRect(
                    offX + (n.x - minX) * scale,
                    offY + (n.y - minY) * scale,
                    Math.max(4, w * scale),
                    Math.max(3, h * scale)
                );
            });

            // Rettangolo viewport visibile
            const canvas = document.getElementById('canvas-container');
            if (canvas) {
                const vx = (-panX / zoomLevel - minX) * scale + offX;
                const vy = (-panY / zoomLevel - minY) * scale + offY;
                const vw = (canvas.clientWidth / zoomLevel) * scale;
                const vh = (canvas.clientHeight / zoomLevel) * scale;
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 1.2;
                ctx.strokeRect(vx, vy, vw, vh);
            }
        }


        function setupTouchNavigation() {
            const canvas = document.getElementById('canvas-container');
            if (!canvas) return;

            let touchMode = null; // 'pan' | 'pinch' | 'drag-node'
            let lastTouchX = 0;
            let lastTouchY = 0;
            let touchStartX = 0;
            let touchStartY = 0;
            let touchMoved = false;
            let initialPinchDist = 0;
            let initialZoom = 1;
            let pinchWorldX = 0;
            let pinchWorldY = 0;
            let draggedNode = null;

            const getDist = (t1, t2) => Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
            const getMid = (t1, t2) => ({
                x: (t1.clientX + t2.clientX) / 2,
                y: (t1.clientY + t2.clientY) / 2
            });

            canvas.addEventListener('touchstart', (e) => {
                if (e.target && e.target.id === 'minimap-canvas') return;

                if (e.touches.length === 2) {
                    e.preventDefault();
                    touchMode = 'pinch';
                    const t1 = e.touches[0];
                    const t2 = e.touches[1];
                    initialPinchDist = Math.max(10, getDist(t1, t2));
                    initialZoom = zoomLevel;
                    const rect = canvas.getBoundingClientRect();
                    const mid = getMid(t1, t2);
                    pinchWorldX = (mid.x - rect.left - panX) / zoomLevel;
                    pinchWorldY = (mid.y - rect.top - panY) / zoomLevel;
                } else if (e.touches.length === 1) {
                    const t = e.touches[0];
                    touchStartX = lastTouchX = t.clientX;
                    touchStartY = lastTouchY = t.clientY;
                    touchMoved = false;

                    // Controlla se si sta toccando un blocco
                    const nodeCard = e.target.closest('[id^="node-element-"]');
                    if (nodeCard && activeMode === 'select') {
                        const nid = nodeCard.id.replace('node-element-', '');
                        draggedNode = nodes.find(n => n.id === nid) || null;
                        if (draggedNode) {
                            touchMode = 'drag-node';
                            saveStateToHistory();
                            return;
                        }
                    }

                    // In modalità Esplora o Manina, oppure toccando lo sfondo, attiva Pan Touch fluido
                    if (activeMode === 'view' || activeMode === 'pan' || !nodeCard) {
                        touchMode = 'pan';
                    } else {
                        touchMode = null;
                    }
                }
            }, { passive: false });

            canvas.addEventListener('touchmove', (e) => {
                if (!touchMode) return;

                if (e.touches.length === 2 && touchMode === 'pinch') {
                    e.preventDefault();
                    const t1 = e.touches[0];
                    const t2 = e.touches[1];
                    const currDist = getDist(t1, t2);
                    const scaleFactor = currDist / initialPinchDist;
                    const nextZoom = Math.max(0.35, Math.min(2.0, Number((initialZoom * scaleFactor).toFixed(3))));

                    const rect = canvas.getBoundingClientRect();
                    const mid = getMid(t1, t2);
                    zoomLevel = nextZoom;
                    panX = Math.round((mid.x - rect.left) - pinchWorldX * zoomLevel);
                    panY = Math.round((mid.y - rect.top) - pinchWorldY * zoomLevel);
                    updateTransform();
                } else if (e.touches.length === 1) {
                    const t = e.touches[0];
                    const dx = t.clientX - lastTouchX;
                    const dy = t.clientY - lastTouchY;
                    if (Math.hypot(t.clientX - touchStartX, t.clientY - touchStartY) > 6) {
                        touchMoved = true;
                    }
                    lastTouchX = t.clientX;
                    lastTouchY = t.clientY;

                    if (touchMode === 'pan') {
                        e.preventDefault();
                        panX += dx;
                        panY += dy;
                        updateTransform();
                    } else if (touchMode === 'drag-node' && draggedNode) {
                        e.preventDefault();
                        draggedNode.x += dx / zoomLevel;
                        draggedNode.y += dy / zoomLevel;
                        const el = document.getElementById(`node-element-${draggedNode.id}`);
                        if (el) {
                            el.style.left = `${draggedNode.x}px`;
                            el.style.top = `${draggedNode.y}px`;
                        }
                        scheduleRenderConnections();
                    }
                }
            }, { passive: false });

            canvas.addEventListener('touchend', (e) => {
                if (e.touches.length === 0) {
                    // Se era un tap veloce senza trascinamento in modalità Esplora su un blocco, attiva Spotlight
                    if (!touchMoved && activeMode === 'view' && e.changedTouches.length === 1) {
                        const targetEl = document.elementFromPoint(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
                        const nodeCard = targetEl ? targetEl.closest('[id^="node-element-"]') : null;
                        if (nodeCard) {
                            const nid = nodeCard.id.replace('node-element-', '');
                            if (focusedNodeIds.size === 1 && focusedNodeIds.has(nid)) {
                                focusedNodeIds.clear();
                            } else {
                                focusedNodeIds.clear();
                                focusedNodeIds.add(nid);
                            }
                            selectedNodeId = nid;
                            selectedConnectionId = null;
                            render();
                        }
                    }
                    touchMode = null;
                    draggedNode = null;
                } else if (e.touches.length === 1) {
                    // Passaggio da 2 dita a 1 dito senza salti
                    touchMode = 'pan';
                    lastTouchX = e.touches[0].clientX;
                    lastTouchY = e.touches[0].clientY;
                }
            });
        }

        function setupMinimapEvents() {
            const mini = document.getElementById('minimap-canvas');
            if (!mini) return;
            let draggingMini = false;

            const jumpToMiniPoint = (e) => {
                if (!mini._bounds || nodes.length === 0) return;
                const rect = mini.getBoundingClientRect();
                const mx = e.clientX - rect.left;
                const my = e.clientY - rect.top;
                const { minX, minY, scale, offX, offY } = mini._bounds;
                const worldX = (mx - offX) / scale + minX;
                const worldY = (my - offY) / scale + minY;
                const canvas = document.getElementById('canvas-container');
                panX = Math.round((canvas.clientWidth / 2) - worldX * zoomLevel);
                panY = Math.round((canvas.clientHeight / 2) - worldY * zoomLevel);
                updateTransform();
            };

            mini.addEventListener('mousedown', (e) => {
                e.stopPropagation();
                draggingMini = true;
                jumpToMiniPoint(e);
            });
            window.addEventListener('mousemove', (e) => {
                if (draggingMini) jumpToMiniPoint(e);
            });
            window.addEventListener('mouseup', () => {
                draggingMini = false;
            });
        }

        function saveStateToHistory() {
            const stateSnapshot = {
                projectTitle,
                projectSubtitle,
                nodes: JSON.parse(JSON.stringify(nodes)),
                connections: JSON.parse(JSON.stringify(connections))
            };
            historyStack.push(stateSnapshot);
            if (historyStack.length > 30) historyStack.shift();
        }

        function undoAction() {
            if (window.bdsRackActive && window.bdsRackActive() && typeof window.bdsRackUndo === 'function') {
                window.bdsRackUndo();
                return;
            }
            if (historyStack.length === 0) {
                showToast("Nessuna azione da annullare");
                return;
            }
            const previousState = historyStack.pop();
            projectTitle = previousState.projectTitle;
            projectSubtitle = previousState.projectSubtitle;
            nodes = previousState.nodes;
            connections = previousState.connections;
            
            document.getElementById('project-title-input').value = projectTitle;
            document.getElementById('project-subtitle-input').value = projectSubtitle;
            selectedNodeId = null;
            selectedConnectionId = null;
            render();
            showToast("Modifica annullata (Undo)");
        }

        function updateProjectTitle(val) {
            saveStateToHistory();
            projectTitle = val.trim() || "Senza titolo";
            document.getElementById('project-title-input').value = projectTitle;
        }

        function updateProjectSubtitle(val) {
            saveStateToHistory();
            projectSubtitle = val.trim() || "";
            document.getElementById('project-subtitle-input').value = projectSubtitle;
        }

        function toggleAIChat() {
            const drawer = document.getElementById('ai-chat-drawer');
            if (!drawer) return;
            // Il drawer vive nel body per restare visibile anche nella vista Armadi Rack.
            if (drawer.parentElement !== document.body) {
                document.body.appendChild(drawer);
                drawer.classList.remove('absolute');
                drawer.classList.add('fixed', 'top-16', 'right-4');
                drawer.style.zIndex = '120';
            }
            drawer.classList.toggle('hidden');
        }

        function copyAIPromptSample() {
            const promptText = `Genera un diagramma a blocchi JSON per un impianto broadcast composto da: [Descrivi qui il tuo impianto]. Restituisci SOLO un oggetto JSON valido con chiavi "projectTitle", "projectSubtitle", "nodes" (array con id, type, title, subtitle, icon, x, y, inputs, outputs, color) e "connections" (array con id, fromNode, fromPort, toNode, toPort, label, signalType, color, dash, arrow).`;
            navigator.clipboard.writeText(promptText).then(() => {
                showToast("Prompt guida copiato negli appunti!");
            });
        }

        function exportCurrentSchemaToAIPrompt() {
            const currentData = { projectTitle, projectSubtitle, nodes, connections, panX, panY, zoomLevel };
            navigator.clipboard.writeText(JSON.stringify(currentData, null, 2)).then(() => {
                showToast("JSON attuale copiato! Incollalo nella chat principale con l'IA.");
            });
        }

        function sendAIPrompt() {
            const inputEl = document.getElementById('ai-user-input');
            const text = inputEl.value.trim();
            if (!text) return;

            const chatMsgs = document.getElementById('ai-chat-messages');
            chatMsgs.innerHTML += `
                <div class="bg-broadcast-700/80 p-2 rounded-lg text-slate-100 ml-4">
                    <b>Tu:</b> ${escapeHtml(text.substring(0, 80))}...
                </div>
            `;
            inputEl.value = '';
            chatMsgs.scrollTop = chatMsgs.scrollHeight;

            try {
                let cleanJson = text;
                if (cleanJson.startsWith('```')) {
                    cleanJson = cleanJson.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
                }
                const firstBrace = cleanJson.indexOf('{');
                const lastBrace = cleanJson.lastIndexOf('}');
                if (firstBrace !== -1 && lastBrace !== -1) {
                    cleanJson = cleanJson.slice(firstBrace, lastBrace + 1);
                }
                const parsed = JSON.parse(cleanJson);
                if (Array.isArray(parsed.nodes) && Array.isArray(parsed.connections)) {
                    saveStateToHistory();
                    applyAIGeneratedJSONData(parsed);
                    chatMsgs.innerHTML += `
                        <div class="bg-broadcast-accent/10 border border-broadcast-accent/30 p-2 rounded-lg text-broadcast-accent">
                            <b>IA:</b> Schema aggiornato con successo sul canvas!
                        </div>
                    `;
                    chatMsgs.scrollTop = chatMsgs.scrollHeight;
                    return;
                }
            } catch (e) {}

            setTimeout(() => {
                chatMsgs.innerHTML += `
                    <div class="bg-broadcast-900 border border-broadcast-600/60 p-2.5 rounded-lg text-slate-300">
                        <b>Assistente IA:</b> Per aggiornare il canvas, incolla un oggetto JSON valido con chiavi <code>nodes</code> e <code>connections</code>.
                    </div>
                `;
                chatMsgs.scrollTop = chatMsgs.scrollHeight;
            }, 300);
        }

        function applyAIGeneratedJSONData(parsed) {
            if (parsed.projectTitle) {
                projectTitle = String(parsed.projectTitle).trim() || "Senza titolo";
                document.getElementById('project-title-input').value = projectTitle;
            }
            if (parsed.projectSubtitle !== undefined) {
                projectSubtitle = String(parsed.projectSubtitle);
                document.getElementById('project-subtitle-input').value = projectSubtitle;
            }
            nodes = parsed.nodes;
            connections = parsed.connections;
            if (parsed.panX !== undefined) panX = Number(parsed.panX) || 0;
            if (parsed.panY !== undefined) panY = Number(parsed.panY) || 0;
            if (parsed.zoomLevel !== undefined) zoomLevel = Number(parsed.zoomLevel) || 1;
            
            selectedNodeId = null;
            selectedConnectionId = null;
            updateTransform();
            render();
            recordRecentProject("Aggiornato IA");
            showToast("Schema applicato con successo!");
        }

        function saveCurrentNodeAsCustom(nodeId) {
            const node = nodes.find(n => n.id === nodeId);
            if (!node) return;

            const customTemplate = {
                id: 'custom-' + Date.now(),
                type: 'CUSTOM_SAVED',
                isCustom: true,
                hostNodeId: node.hostNodeId || '',
                title: node.title,
                subtitle: node.subtitle,
                icon: node.icon,
                color: node.color,
                inputs: JSON.parse(JSON.stringify(node.inputs || [])),
                outputs: JSON.parse(JSON.stringify(node.outputs || []))
            };

            customBlocksLibrary.push(customTemplate);
            localStorage.setItem('broadcast_custom_blocks', JSON.stringify(customBlocksLibrary));
            renderCustomPalette();
            showToast(`Blocco "${node.title}" salvato nei personalizzati!`);
        }

        function renderCustomPalette() {
            const container = document.getElementById('custom-palette-container');
            if (!container) return;

            try {
                const saved = localStorage.getItem('broadcast_custom_blocks');
                if (saved) {
                    customBlocksLibrary = JSON.parse(saved);
                }
            } catch(e) {}

            if (customBlocksLibrary.length === 0) {
                container.innerHTML = `<div class="text-[11px] text-slate-500 italic px-1">Nessun blocco salvato. Seleziona un blocco e clicca "Salva Menu".</div>`;
                return;
            }

            container.innerHTML = customBlocksLibrary.map((b, idx) => `
                <div draggable="true" ondragstart="handleCustomDragStart(event, ${idx})" class="p-2 bg-broadcast-700/80 hover:bg-broadcast-700 border border-broadcast-accent/40 rounded-lg cursor-grab active:cursor-grabbing transition flex items-center justify-between group">
                    <div class="flex items-center space-x-2 truncate">
                        <i class="${b.icon} text-broadcast-accent"></i>
                        <span class="truncate">${escapeHtml(b.title)}</span>
                    </div>
                    <button onclick="removeCustomBlock(${idx}, event)" class="text-slate-500 hover:text-red-400 p-1" title="Elimina da libreria"><i class="fa-solid fa-trash text-[10px]"></i></button>
                </div>
            `).join('');
        }

        function handleCustomDragStart(e, index) {
            e.dataTransfer.setData('customIndex', index);
            e.dataTransfer.setData('nodeType', 'CUSTOM_SAVED_TEMPLATE');
        }

        function removeCustomBlock(index, e) {
            e.stopPropagation();
            customBlocksLibrary.splice(index, 1);
            localStorage.setItem('broadcast_custom_blocks', JSON.stringify(customBlocksLibrary));
            renderCustomPalette();
            showToast("Blocco rimosso dalla libreria");
        }

        function duplicateNode(nodeId) {
            saveStateToHistory();
            const node = nodes.find(n => n.id === nodeId);
            if (!node) return;

            const newId = 'node-' + Date.now();
            const duplicated = {
                ...JSON.parse(JSON.stringify(node)),
                id: newId,
                x: node.x + 35,
                y: node.y + 35
            };

            nodes.push(duplicated);
            selectedNodeId = newId;
            selectedConnectionId = null;
            render();
            showToast("Blocco duplicato!");
        }

        function openNewProjectModal() {
            document.getElementById('modal-project-name').textContent = projectTitle;
            document.getElementById('new-project-modal').classList.remove('hidden');
        }

        function closeNewProjectModal() {
            document.getElementById('new-project-modal').classList.add('hidden');
        }

        function modalExportJSON() {
            closeNewProjectModal();
            exportJSON();
        }

        function modalExportPDF() {
            closeNewProjectModal();
            exportPDF();
        }

        function confirmNewProject() {
            closeNewProjectModal();
            saveStateToHistory();
            nodes = [];
            connections = [];
            projectTitle = "Senza titolo";
            projectSubtitle = "Schema a Blocchi & Routing Ingressi/Uscite Broadcast";
            document.getElementById('project-title-input').value = projectTitle;
            document.getElementById('project-subtitle-input').value = projectSubtitle;
            selectedNodeId = null;
            selectedConnectionId = null;
            zoomReset();
            render();
            localStorage.removeItem('broadcast_diagram_autosave');
            showToast("Nuovo progetto avviato");
        }

        function setMode(mode) {
            activeMode = mode;
            connectSource = null;
            document.getElementById('temp-line').classList.add('hidden');
            
            const btnSelect = document.getElementById('btn-mode-select');
            const btnView = document.getElementById('btn-mode-view');
            const btnPan = document.getElementById('btn-mode-pan');
            const btnConnect = document.getElementById('btn-mode-connect');
            const exploreHud = document.getElementById('explore-hud');

            const leftAside = document.getElementById('left-sidebar-palette');
            const rightAside = document.getElementById('right-sidebar-inspector');
            const btnUndo = document.getElementById('btn-top-undo');
            const btnAi = document.getElementById('btn-top-ai');
            const aiDrawer = document.getElementById('ai-chat-drawer');

            const isExplore = (mode === 'view');

            const inactiveClass = "px-2.5 py-1.5 rounded text-xs font-medium flex items-center gap-1.5 text-slate-300 hover:text-white hover:bg-broadcast-600/50 transition";
            const activeClass = "px-2.5 py-1.5 rounded text-xs font-medium flex items-center gap-1.5 bg-broadcast-accent text-broadcast-900 font-semibold shadow transition";

            btnSelect.className = mode === 'select' ? activeClass : inactiveClass;
            if (btnView) btnView.className = isExplore ? activeClass : inactiveClass;
            btnPan.className = mode === 'pan' ? activeClass : inactiveClass;
            btnConnect.className = mode === 'connect' ? activeClass : inactiveClass;

            // Nascondi/Mostra sidebar e pulsanti di editing in modalità Esplora
            if (leftAside) leftAside.classList.toggle('hidden', isExplore);
            if (rightAside) rightAside.classList.toggle('hidden', isExplore);
            if (btnUndo) btnUndo.classList.toggle('hidden', isExplore);
            if (btnAi) btnAi.classList.toggle('hidden', isExplore);
            if (btnConnect) btnConnect.classList.toggle('hidden', isExplore);
            if (isExplore && aiDrawer) aiDrawer.classList.add('hidden');

            if (exploreHud) {
                exploreHud.classList.toggle('hidden', !isExplore);
            }

            if (!isExplore && focusedNodeIds.size > 0) {
                focusedNodeIds.clear();
            }

            const container = document.getElementById('canvas-container');
            if (mode === 'pan' || isExplore) {
                container.style.cursor = 'grab';
                if (isExplore) showToast("Modalità Esplora a schermo intero: trascina/pizzica per navigare, tocca i blocchi per isolare le linee");
            } else {
                container.style.cursor = 'default';
            }
            render();
        }

        function toggleCableCodesOverlay() {
            showCableCodes = !showCableCodes;
            const btn = document.getElementById('btn-cable-codes');
            if (btn) btn.textContent = `ID Cavi: ${showCableCodes ? 'ON' : 'OFF'}`;
            scheduleRenderConnections();
        }

        function toggleTraceFullPath() {
            traceFullChain = !traceFullChain;
            const btn = document.getElementById('btn-trace-chain');
            if (btn) {
                btn.innerHTML = `<i class="fa-solid fa-diagram-next text-cyan-400 mr-1"></i> Catena Completa: ${traceFullChain ? 'ON' : 'OFF'}`;
            }
            render();
        }

        function clearFocusSelection() {
            focusedNodeIds.clear();
            render();
        }

        function getHighlightedSets() {
            if (focusedNodeIds.size === 0) {
                return { activeNodes: null, activeConns: null };
            }
            const activeNodes = new Set(focusedNodeIds);
            const activeConns = new Set();

            if (!traceFullChain) {
                connections.forEach((c, idx) => {
                    if (focusedNodeIds.has(c.fromNode) || focusedNodeIds.has(c.toNode)) {
                        activeConns.add(c.id || `idx-${idx}`);
                        activeNodes.add(c.fromNode);
                        activeNodes.add(c.toNode);
                    }
                });
            } else {
                // Propagazione a valle (downstream) e a monte (upstream)
                const downQueue = [...focusedNodeIds];
                const upQueue = [...focusedNodeIds];
                const visitedDown = new Set(focusedNodeIds);
                const visitedUp = new Set(focusedNodeIds);

                while (downQueue.length > 0) {
                    const curr = downQueue.shift();
                    connections.forEach((c, idx) => {
                        if (c.fromNode === curr) {
                            activeConns.add(c.id || `idx-${idx}`);
                            activeNodes.add(c.toNode);
                            if (!visitedDown.has(c.toNode)) {
                                visitedDown.add(c.toNode);
                                downQueue.push(c.toNode);
                            }
                        }
                    });
                }
                while (upQueue.length > 0) {
                    const curr = upQueue.shift();
                    connections.forEach((c, idx) => {
                        if (c.toNode === curr) {
                            activeConns.add(c.id || `idx-${idx}`);
                            activeNodes.add(c.fromNode);
                            if (!visitedUp.has(c.fromNode)) {
                                visitedUp.add(c.fromNode);
                                upQueue.push(c.fromNode);
                            }
                        }
                    });
                }
            }
            return { activeNodes, activeConns };
        }

        function getCableCode(idx, connObj) {
            if (connObj && typeof connObj.cableCode === 'string' && connObj.cableCode.trim() !== '') {
                return connObj.cableCode.trim();
            }
            return `C-${String(idx + 1).padStart(2, '0')}`;
        }

        function computeAutoLayoutPositions(targetNodes, targetConnections) {
            if (!targetNodes || targetNodes.length === 0) return new Map();

            const inEdges = new Map();
            const outEdges = new Map();
            const inDegree = new Map();

            targetNodes.forEach(n => {
                inEdges.set(n.id, []);
                outEdges.set(n.id, []);
                inDegree.set(n.id, 0);
            });

            targetConnections.forEach(c => {
                if (inEdges.has(c.toNode) && outEdges.has(c.fromNode) && c.fromNode !== c.toNode) {
                    outEdges.get(c.fromNode).push(c);
                    inEdges.get(c.toNode).push(c);
                    inDegree.set(c.toNode, (inDegree.get(c.toNode) || 0) + 1);
                }
            });

            // Assegnazione livelli (colonne da sinistra a destra secondo il flusso del segnale)
            const layerMap = new Map();
            const tempInDeg = new Map(inDegree);
            const queue = [];

            targetNodes.forEach(n => {
                if ((tempInDeg.get(n.id) || 0) === 0) {
                    layerMap.set(n.id, 0);
                    queue.push(n.id);
                }
            });

            let processedCount = 0;
            while (queue.length > 0) {
                const currId = queue.shift();
                processedCount++;
                const currLayer = layerMap.get(currId) || 0;
                (outEdges.get(currId) || []).forEach(edge => {
                    const nextId = edge.toNode;
                    const candidateLayer = currLayer + 1;
                    if (candidateLayer > (layerMap.get(nextId) ?? -1)) {
                        layerMap.set(nextId, candidateLayer);
                    }
                    tempInDeg.set(nextId, (tempInDeg.get(nextId) || 1) - 1);
                    if (tempInDeg.get(nextId) <= 0) {
                        queue.push(nextId);
                    }
                });
            }

            // Gestione eventuali cicli (es. loop di ritorno registrazione / monitoring)
            if (processedCount < targetNodes.length) {
                targetNodes.forEach(n => {
                    if (!layerMap.has(n.id)) {
                        let maxParentLayer = -1;
                        (inEdges.get(n.id) || []).forEach(e => {
                            if (layerMap.has(e.fromNode)) {
                                maxParentLayer = Math.max(maxParentLayer, layerMap.get(e.fromNode));
                            }
                        });
                        layerMap.set(n.id, maxParentLayer + 1);
                    }
                });
            }

            // Posiziona eventuali blocchi SW associati a un Host vicino alla colonna del loro Host
            targetNodes.forEach(n => {
                if (n.hostNodeId && layerMap.has(n.hostNodeId)) {
                    const hostLayer = layerMap.get(n.hostNodeId);
                    if ((inEdges.get(n.id) || []).length === 0 && (outEdges.get(n.id) || []).length === 0) {
                        layerMap.set(n.id, hostLayer);
                    }
                }
            });

            // Raggruppa per colonna
            const columns = new Map();
            targetNodes.forEach(n => {
                const col = layerMap.get(n.id) || 0;
                if (!columns.has(col)) columns.set(col, []);
                columns.get(col).push(n);
            });

            const sortedCols = [...columns.keys()].sort((a, b) => a - b);

            // Ordinamento verticale baricentrico per ridurre al minimo gli incroci delle linee
            const orderInCol = new Map();
            sortedCols.forEach((col, cIdx) => {
                const list = columns.get(col);
                if (cIdx === 0) {
                    list.sort((a, b) => (a.y || 0) - (b.y || 0));
                } else {
                    list.sort((a, b) => {
                        const avgA = getBarycenterY(a, inEdges, orderInCol);
                        const avgB = getBarycenterY(b, inEdges, orderInCol);
                        if (avgA !== avgB) return avgA - avgB;
                        return (a.y || 0) - (b.y || 0);
                    });
                }
                list.forEach((n, idx) => orderInCol.set(n.id, idx));
            });

            // Calcolo coordinate pulite con spaziatura generosa
            const posMap = new Map();
            let currentX = 80;

            sortedCols.forEach(col => {
                const list = columns.get(col);
                let maxColWidth = 240;
                let currentY = 80;

                list.forEach(n => {
                    const cardEl = document.getElementById(`node-element-${n.id}`);
                    const isNote = (n.type === 'NOTE');
                    const hasBoth = (n.inputs && n.inputs.length > 0) && (n.outputs && n.outputs.length > 0);
                    const w = cardEl ? cardEl.offsetWidth : (isNote ? 250 : (hasBoth ? 380 : 235));
                    const h = cardEl ? cardEl.offsetHeight : (isNote ? 88 : Math.max(125, 68 + Math.max(n.inputs?.length || 0, n.outputs?.length || 0) * 36));

                    maxColWidth = Math.max(maxColWidth, w);
                    posMap.set(n.id, { x: Math.round(currentX), y: Math.round(currentY), w, h });
                    currentY += h + 58;
                });

                currentX += maxColWidth + 150;
            });

            return posMap;
        }

        function getBarycenterY(node, inEdges, orderInCol) {
            const parents = (inEdges.get(node.id) || []).map(e => e.fromNode).filter(pid => orderInCol.has(pid));
            if (parents.length === 0) return 9999;
            const sum = parents.reduce((acc, pid) => acc + orderInCol.get(pid), 0);
            return sum / parents.length;
        }

        function autoLayoutBeauty() {
            if (nodes.length === 0) {
                showToast("Nessun blocco sul canvas da ordinare");
                return;
            }
            saveStateToHistory();
            const posMap = computeAutoLayoutPositions(nodes, connections);
            nodes.forEach(n => {
                const p = posMap.get(n.id);
                if (p) {
                    n.x = p.x;
                    n.y = p.y;
                }
            });
            render();
            fitDiagramToScreen();
            showToast("Auto-Layout applicato: blocchi indentati per flusso di segnale!");
        }

        function fitDiagramToScreen() {
            if (nodes.length === 0) {
                zoomReset();
                return;
            }
            let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            nodes.forEach(n => {
                const el = document.getElementById(`node-element-${n.id}`);
                const w = el ? el.offsetWidth : 280;
                const h = el ? el.offsetHeight : 140;
                minX = Math.min(minX, n.x);
                minY = Math.min(minY, n.y);
                maxX = Math.max(maxX, n.x + w);
                maxY = Math.max(maxY, n.y + h);
            });
            const canvas = document.getElementById('canvas-container');
            const cw = canvas.clientWidth || 1000;
            const ch = canvas.clientHeight || 700;
            const diagW = Math.max(200, maxX - minX + 120);
            const diagH = Math.max(200, maxY - minY + 120);

            zoomLevel = Math.max(0.45, Math.min(1.15, Number(Math.min(cw / diagW, ch / diagH).toFixed(2))));
            panX = Math.round((cw - (maxX - minX) * zoomLevel) / 2 - minX * zoomLevel);
            panY = Math.round((ch - (maxY - minY) * zoomLevel) / 2 - minY * zoomLevel);
            updateTransform();
        }

        function updateZoomLabel() {
            const lbl = document.getElementById('zoom-percent-label');
            if (lbl) lbl.textContent = `${Math.round(zoomLevel * 100)}%`;
        }

        function zoomIn() { zoomLevel = Math.min(Number((zoomLevel + 0.1).toFixed(2)), 1.8); updateTransform(); }
        function zoomOut() { zoomLevel = Math.max(Number((zoomLevel - 0.1).toFixed(2)), 0.5); updateTransform(); }
        function zoomReset() { zoomLevel = 1; panX = 0; panY = 0; updateTransform(); }

        function updateTransform() {
            const container = document.getElementById('diagram-nodes');
            const svgGroup = document.getElementById('svg-group');
            const canvas = document.getElementById('canvas-container');

            container.style.transform = `translate(${panX}px, ${panY}px) scale(${zoomLevel})`;
            container.style.transformOrigin = `0 0`;

            if (svgGroup) {
                svgGroup.setAttribute('transform', `translate(${panX}, ${panY}) scale(${zoomLevel})`);
            }

            const bgStep = 24 * zoomLevel;
            const bgStepSmall = 12 * zoomLevel;
            canvas.style.backgroundSize = `${bgStep}px ${bgStep}px, ${bgStepSmall}px ${bgStepSmall}px`;
            canvas.style.backgroundPosition = `${panX}px ${panY}px, ${panX + 6 * zoomLevel}px ${panY + 6 * zoomLevel}px`;

            updateZoomLabel();
            scheduleRenderConnections();
        }

        function handleDragStart(e, type) {
            e.dataTransfer.setData('nodeType', type);
        }

        function handleDragOver(e) {
            e.preventDefault();
        }

        function handleDrop(e) {
            e.preventDefault();
            const type = e.dataTransfer.getData('nodeType');
            if (!type) return;

            const rect = document.getElementById('canvas-container').getBoundingClientRect();
            const x = Math.max(20, (e.clientX - rect.left - panX) / zoomLevel - 80);
            const y = Math.max(20, (e.clientY - rect.top - panY) / zoomLevel - 40);

            let newNode;
            if (type === 'CUSTOM_SAVED_TEMPLATE') {
                const customIndex = e.dataTransfer.getData('customIndex');
                const template = customBlocksLibrary[customIndex];
                if (template) {
                    newNode = {
                        ...JSON.parse(JSON.stringify(template)),
                        id: 'node-' + Date.now(),
                        x, y
                    };
                }
            }

            if (!newNode) {
                newNode = createNodeInstance(type, x, y);
            }

            saveStateToHistory();
            nodes.push(newNode);
            selectedNodeId = newNode.id;
            selectedConnectionId = null;
            render();
            showToast(`Aggiunto: ${newNode.title}`);
        }

        function isAppNode(node) {
            return Boolean(node && (String(node.type || '').startsWith('APP_') || node.isApplication));
        }

        function canAssociateHost(node) {
            if (!node) return false;
            return isAppNode(node) || node.type === 'CUSTOM_SAVED' || node.type === 'GENERIC' || Boolean(node.isCustom);
        }

        function createNodeInstance(type, x, y) {
            const id = 'node-' + Date.now();
            switch (type) {
                case 'APP_STREAMER':
                    return { id, type, isApplication: true, hostNodeId: '', title: 'STREAMER AUDIO', subtitle: 'Encoder / Icecast / Shoutcast', icon: 'fa-solid fa-tower-broadcast', x, y, inputs: [{ id: 'in-1', label: 'AUDIO IN', alias: 'Stream Source' }], outputs: [{ id: 'out-1', label: 'STREAM OUT', alias: 'Icecast/SRT' }], color: 'accent' };
                case 'APP_DSP':
                    return { id, type, isApplication: true, hostNodeId: '', title: 'PROCESSORE SOFTWARE', subtitle: 'Loudness / Limiter / EQ SW', icon: 'fa-solid fa-sliders', x, y, inputs: [{ id: 'in-1', label: 'RAW IN', alias: 'Audio In' }], outputs: [{ id: 'out-1', label: 'PROC OUT', alias: 'Processed In' }], color: 'accent' };
                case 'APP_VIRTUAL_MIXER':
                    return { id, type, isApplication: true, hostNodeId: '', title: 'VIRTUAL MIXER', subtitle: 'Routing Audio / Bus Software', icon: 'fa-solid fa-volume-high', x, y, inputs: [{ id: 'in-1', label: 'BUS A IN', alias: 'Input A' }], outputs: [{ id: 'out-1', label: 'BUS A OUT', alias: 'Output A' }], color: 'accent' };
                case 'APP_AUTOMATION':
                    return { id, type, isApplication: true, hostNodeId: '', title: 'PLAYOUT / AUTOMAZIONE', subtitle: 'Palinsesto & Regia Automatica', icon: 'fa-solid fa-play-circle', x, y, inputs: [{ id: 'in-1', label: 'CUE IN', alias: 'Control/Audio' }], outputs: [{ id: 'out-1', label: 'PGM OUT', alias: 'On-Air Feed' }], color: 'accent' };
                case 'APP_VIDEO_SUITE':
                    return { id, type, isApplication: true, hostNodeId: '', title: 'REGIA VIDEO SW', subtitle: 'OBS / vMix / NDI Studio', icon: 'fa-solid fa-film', x, y, inputs: [{ id: 'in-1', label: 'CAM/NDI IN', alias: 'Source In' }], outputs: [{ id: 'out-1', label: 'PGM/RTMP', alias: 'Stream/Out' }], color: 'accent' };
                case 'APP_NET_MONITOR':
                    return { id, type, isApplication: true, hostNodeId: '', title: 'GESTIONE RETE SW', subtitle: 'SNMP / Dante Controller / Log', icon: 'fa-solid fa-chart-line', x, y, inputs: [{ id: 'in-1', label: 'TELEMETRY', alias: 'SNMP/Syslog' }], outputs: [{ id: 'out-1', label: 'ALERT OUT', alias: 'Status/API' }], color: 'accent' };
                case 'SOURCE':
                    return { id, type, title: 'SORGENTE AUDIO', subtitle: 'Studio / Ingresso', icon: 'fa-solid fa-microphone', x, y, inputs: [], outputs: [{ id: 'out-1', label: 'OUT 1', alias: 'Audio Out' }], color: 'green' };
                case 'MIXER':
                    return { id, type, title: 'MIXER AUDIO', subtitle: 'Console Principale', icon: 'fa-solid fa-sliders', x, y, inputs: [{ id: 'in-1', label: 'IN 1', alias: 'Line In' }], outputs: [{ id: 'out-1', label: 'PGM OUT', alias: 'Master Out' }], color: 'green' };
                case 'MICS':
                    return { id, type, title: 'MICROFONI', subtitle: 'Saletta / Studio', icon: 'fa-solid fa-headset', x, y, inputs: [], outputs: [{ id: 'out-1', label: 'MIC OUT', alias: 'Pre Out' }], color: 'green' };
                case 'PLAYERS':
                    return { id, type, title: 'LETTORI CD / MULTIMEDIA', subtitle: 'Player Audio', icon: 'fa-solid fa-compact-disc', x, y, inputs: [], outputs: [{ id: 'out-1', label: 'OUT', alias: 'Line Out' }], color: 'green' };
                case 'SOUNDCARD':
                    return { id, type, title: 'SCHEDA AUDIO USB/JACK', subtitle: 'USB Audio Interface', icon: 'fa-solid fa-bolt', x, y, inputs: [{ id: 'in-1', label: 'IN', alias: 'USB In' }], outputs: [{ id: 'out-1', label: 'OUT', alias: 'USB Out' }], color: 'green' };
                case 'WORKSTATION':
                    return { id, type, title: 'PC WORKSTATION', subtitle: 'Playout Automazione', icon: 'fa-solid fa-desktop', x, y, inputs: [{ id: 'in-1', label: 'IN 1', alias: 'Audio In' }], outputs: [{ id: 'out-1', label: 'OUT 1', alias: 'Audio Out' }], color: 'green' };
                case 'ROUTER':
                    return { id, type, title: 'ROUTER IP', subtitle: 'Gateway / Core Router', icon: 'fa-solid fa-server', x, y, inputs: [{ id: 'in-1', label: 'WAN IN', alias: 'Internet' }], outputs: [{ id: 'out-1', label: 'LAN OUT', alias: 'Local Network' }], color: 'network' };
                case 'ETHERNET_SWITCH':
                    return { id, type, title: 'SWITCH ETHERNET', subtitle: 'Managed Switch Gigabit', icon: 'fa-solid fa-ethernet', x, y, inputs: [{ id: 'in-1', label: 'UPLINK', alias: 'Trunk In' }], outputs: [{ id: 'out-1', label: 'PORT 1', alias: 'Device Port' }], color: 'network' };
                case 'MODEM_4G_5G':
                    return { id, type, title: 'MODEM 4G / 5G', subtitle: 'Backup Connettività', icon: 'fa-solid fa-signal', x, y, inputs: [], outputs: [{ id: 'out-1', label: 'ETH OUT', alias: 'Data Feed' }], color: 'network' };
                case 'WIFI_AP':
                    return { id, type, title: 'ACCESS POINT WIFI', subtitle: 'Wireless Coverage', icon: 'fa-solid fa-wifi', x, y, inputs: [{ id: 'in-1', label: 'POE IN', alias: 'Network In' }], outputs: [], color: 'network' };
                case 'FIREWALL':
                    return { id, type, title: 'FIREWALL / GATEWAY', subtitle: 'Sicurezza Rete', icon: 'fa-solid fa-shield-halved', x, y, inputs: [{ id: 'in-1', label: 'WAN', alias: 'External' }], outputs: [{ id: 'out-1', label: 'LAN', alias: 'Protected' }], color: 'network' };
                case 'MATRIX_NODE':
                    return { id, type, title: 'MATRICE ROUTER', subtitle: 'Switcher Crosspoint', icon: 'fa-solid fa-network-wired', x, y, inputs: [{ id: 'in-1', label: 'IN 01', alias: 'Input 1' }], outputs: [{ id: 'out-1', label: 'OUT 01', alias: 'Output 1' }], color: 'accent' };
                case 'PROCESSOR':
                    return { id, type, title: 'PROCESSORE AUDIO DSP', subtitle: 'Loudness / Dynamics', icon: 'fa-solid fa-wave-square', x, y, inputs: [{ id: 'in-1', label: 'IN', alias: 'Audio In' }], outputs: [{ id: 'out-1', label: 'OUT', alias: 'Processed Out' }], color: 'orange' };
                case 'DISTRIBUTOR':
                    return { id, type, title: 'DISTRIBUTORE AUDIO', subtitle: 'DA - Distribuzione Segnale', icon: 'fa-solid fa-code-branch', x, y, inputs: [{ id: 'in-1', label: 'IN', alias: 'Source In' }], outputs: [{ id: 'out-1', label: 'OUT 1', alias: 'Split 1' }, { id: 'out-2', label: 'OUT 2', alias: 'Split 2' }], color: 'orange' };
                case 'SPLITTER':
                    return { id, type, title: 'SPLITTER AUDIO', subtitle: 'Divisione Linee', icon: 'fa-solid fa-arrows-split-up-and-left', x, y, inputs: [{ id: 'in-1', label: 'IN', alias: 'Input' }], outputs: [{ id: 'out-1', label: 'A', alias: 'Branch A' }, { id: 'out-2', label: 'B', alias: 'Branch B' }], color: 'orange' };
                case 'AUDIO_CONVERTER':
                    return { id, type, title: 'CONVERTITORE AUDIO / EXTENDER', subtitle: 'A/D-D/A · Cat5 · Fibra', icon: 'fa-solid fa-right-left', x, y, inputs: [{ id: 'in-1', label: 'IN', alias: 'Audio In' }], outputs: [{ id: 'out-1', label: 'OUT', alias: 'Audio Out' }], color: 'orange' };
                case 'MONITOR_SCREEN':
                    return { id, type, title: 'MONITOR / SCHERMO', subtitle: 'Display di controllo', icon: 'fa-solid fa-display', x, y, inputs: [{ id: 'in-1', label: 'IN', alias: 'Video / Audio In' }], outputs: [], color: 'video' };
                case 'VIDEO_CONVERTER':
                    return { id, type, title: 'CONVERTITORE VIDEO / EXTENDER', subtitle: 'SDI-HDMI · NDI · Fibra', icon: 'fa-solid fa-right-left', x, y, inputs: [{ id: 'in-1', label: 'IN', alias: 'Video In' }], outputs: [{ id: 'out-1', label: 'OUT', alias: 'Video Out' }], color: 'video' };
                case 'AMP':
                    return { id, type, title: 'AMPLIFICATORE', subtitle: 'Potenza / Linea', icon: 'fa-solid fa-bullhorn', x, y, inputs: [{ id: 'in-1', label: 'IN', alias: 'Audio In' }], outputs: [{ id: 'out-1', label: 'SPEAKER', alias: 'Power Out' }], color: 'orange' };
                case 'CODEC_IP':
                    return { id, type, title: 'CODEC IP / STL', subtitle: 'Streaming AoIP', icon: 'fa-solid fa-globe', x, y, inputs: [{ id: 'in-1', label: 'IP IN', alias: 'RX' }], outputs: [{ id: 'out-1', label: 'IP OUT', alias: 'TX' }], color: 'orange' };
                case 'RDS':
                    return { id, type, title: 'ENCODER RDS / MPX', subtitle: 'Dynamic RDS Generator', icon: 'fa-solid fa-tower-cell', x, y, inputs: [{ id: 'in-1', label: 'MPX IN', alias: 'Pilot' }], outputs: [{ id: 'out-1', label: 'COMPOSITE', alias: 'MPX+RDS' }], color: 'orange' };
                case 'TRANSMITTER_ANALOG':
                    return { id, type, title: 'TRASMETTITORE FM', subtitle: 'Sito TX RF', icon: 'fa-solid fa-broadcast-tower', x, y, inputs: [{ id: 'in-1', label: 'TX IN', alias: 'Exciter In' }], outputs: [], color: 'purple' };
                case 'ACTIVE_SPEAKERS':
                    return { id, type, title: 'CASSE ATTIVE', subtitle: 'Monitor Studio', icon: 'fa-solid fa-volume-high', x, y, inputs: [{ id: 'in-1', label: 'IN L/R', alias: 'Audio In' }], outputs: [], color: 'purple' };
                case 'PASSIVE_SPEAKERS':
                    return { id, type, title: 'AMPLI / CASSE PASSIVE', subtitle: 'Diffusori Sala', icon: 'fa-solid fa-music', x, y, inputs: [{ id: 'in-1', label: 'POWER IN', alias: 'Amplified' }], outputs: [], color: 'purple' };
                case 'HEADPHONES':
                    return { id, type, title: 'CUFFIE / AMPLI CUFFIE', subtitle: 'Ascolto in Studio', icon: 'fa-solid fa-headphones', x, y, inputs: [{ id: 'in-1', label: 'HPH IN', alias: 'Cue In' }], outputs: [], color: 'purple' };
                case 'CAMERA':
                    return { id, type, title: 'VIDEOCAMERA', subtitle: 'Ripresa Studio', icon: 'fa-solid fa-video', x, y, inputs: [], outputs: [{ id: 'out-1', label: 'SDI OUT', alias: 'Video Feed' }], color: 'video' };
                case 'PTZ':
                    return { id, type, title: 'VIDEOCAMERA PTZ', subtitle: 'Controllo Remoto', icon: 'fa-solid fa-camera-rotate', x, y, inputs: [], outputs: [{ id: 'out-1', label: 'IP/HDMI', alias: 'Stream Out' }], color: 'video' };
                case 'VIDEO_MIXER':
                    return { id, type, title: 'MIXER VIDEO', subtitle: 'Regia Video / Switcher', icon: 'fa-solid fa-clapperboard', x, y, inputs: [{ id: 'in-1', label: 'CAM 1', alias: 'Input 1' }], outputs: [{ id: 'out-1', label: 'PGM OUT', alias: 'Program Video' }], color: 'video' };
                case 'NDI_CODEC':
                    return { id, type, title: 'CODEC NDI VIDEO', subtitle: 'Video over IP NDI', icon: 'fa-solid fa-satellite-dish', x, y, inputs: [{ id: 'in-1', label: 'NDI IN', alias: 'RX Stream' }], outputs: [{ id: 'out-1', label: 'NDI OUT', alias: 'TX Stream' }], color: 'video' };
                case 'VIDEO_ENCODER':
                    return { id, type, title: 'ENCODER VIDEO / LOGGER', subtitle: 'Registratore H.264 / Stream', icon: 'fa-solid fa-film', x, y, inputs: [{ id: 'in-1', label: 'FEED IN', alias: 'Video In' }], outputs: [{ id: 'out-1', label: 'STREAM', alias: 'Web Out' }], color: 'video' };
                case 'VIDEO_MATRIX':
                    return { id, type, title: 'MATRICE ROUTER VIDEO', subtitle: 'SDI Video Matrix', icon: 'fa-solid fa-display', x, y, inputs: [{ id: 'in-1', label: 'SDI IN 1', alias: 'Video In 1' }], outputs: [{ id: 'out-1', label: 'SDI OUT 1', alias: 'Video Out 1' }], color: 'video' };
                case 'UPS':
                    return { id, type, title: 'UPS / GRUPPO CONTINUITÀ', subtitle: 'Alimentazione Emergenza', icon: 'fa-solid fa-battery-full', x, y, inputs: [{ id: 'in-1', label: 'AC IN', alias: 'Mains In' }], outputs: [{ id: 'out-1', label: 'AC OUT', alias: 'Protected Power' }], color: 'slate' };
                case 'NOTE':
                    return { id, type, title: 'NOTA / TESTO', subtitle: 'Scrivi qui le tue note...', icon: 'fa-solid fa-note-sticky', x, y, inputs: [], outputs: [], color: 'slate' };
                default:
                    return { id, type: 'GENERIC', title: 'BLOCCO CUSTOM', subtitle: 'Apparecchiatura', icon: 'fa-solid fa-cube', x, y, inputs: [{ id: 'in-1', label: 'IN 1', alias: 'Input' }], outputs: [{ id: 'out-1', label: 'OUT 1', alias: 'Output' }], color: 'slate' };
            }
        }

        function render() {
            renderNodes();
            renderPropertiesPanel();
            renderCustomPalette();
            scheduleRenderConnections();
        }

        function renderNodes() {
            const container = document.getElementById('diagram-nodes');
            container.innerHTML = '';

            const { activeNodes } = getHighlightedSets();

            nodes.forEach(node => {
                const isSelected = (node.id === selectedNodeId);
                const isFocused = activeNodes ? activeNodes.has(node.id) : false;
                const isDimmed = activeNodes ? !activeNodes.has(node.id) : false;
                const isNote = (node.type === 'NOTE');
                const hasBoth = (node.inputs && node.inputs.length > 0) && (node.outputs && node.outputs.length > 0);

                const card = document.createElement('div');
                card.id = `node-element-${node.id}`;
                card.className = `pointer-events-auto absolute rounded-xl border shadow-xl flex flex-col transition-shadow duration-150 ${activeMode === 'view' ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'} ${getNodeColorClasses(node.color, isSelected)} ${isFocused ? 'node-focused' : ''} ${isDimmed ? 'node-dimmed' : ''}`;
                card.style.left = `${node.x}px`;
                card.style.top = `${node.y}px`;
                card.style.width = isNote ? '250px' : (hasBoth ? '380px' : '235px');

                const iconClass = node.icon || getNodeIcon(node.type);

                const header = document.createElement('div');
                header.className = `px-3 py-2.5 border-b flex items-start justify-between rounded-t-xl gap-2 ${getHeaderColorClasses(node.color)}`;
                const hostNode = node.hostNodeId ? nodes.find(n => n.id === node.hostNodeId) : null;
                const hostBadgeHtml = hostNode
                    ? `<div class="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-broadcast-900/80 border border-cyan-400/40 text-[9px] font-mono text-cyan-300 truncate max-w-full" title="Associato a ${escapeHtml(hostNode.title)}"><i class="fa-solid fa-link text-[8px]"></i><span>Host: ${escapeHtml(hostNode.title)}</span></div>`
                    : (isAppNode(node) ? `<div class="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-broadcast-900/50 border border-slate-600/40 text-[9px] font-mono text-slate-400"><span>APP SW</span></div>` : '');

                header.innerHTML = `
                    <div class="flex items-start space-x-2.5 min-w-0 flex-1">
                        <i class="${iconClass} text-sm mt-0.5 shrink-0"></i>
                        <div class="min-w-0 flex-1">
                            <div class="text-xs font-bold tracking-wide text-white node-title-text">${escapeHtml(node.title)}</div>
                            ${isNote ? '' : `<div class="text-[10px] text-slate-300 font-mono mt-0.5 node-subtitle-text">${escapeHtml(node.subtitle)}</div>`}
                            ${hostBadgeHtml}
                        </div>
                    </div>
                    <button onclick="deleteNode('${node.id}', event)" class="no-export text-slate-400 hover:text-red-400 p-0.5 text-xs transition shrink-0" title="Elimina Blocco">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                `;

                header.onmousedown = (e) => startDragNode(e, node);
                card.appendChild(header);

                if (isNote) {
                    const noteBody = document.createElement('div');
                    noteBody.className = 'px-3 py-2 text-[11px] text-slate-200 whitespace-pre-wrap break-words leading-relaxed node-note-text';
                    noteBody.textContent = node.subtitle || '';
                    card.appendChild(noteBody);
                }

                if (!isNote) {
                    const body = document.createElement('div');
                    body.className = `p-3 flex-1 flex ${hasBoth ? 'flex-row justify-between gap-6' : 'flex-col gap-3'} text-xs font-mono`;

                    const inputsCol = document.createElement('div');
                    inputsCol.className = `space-y-2 ${hasBoth ? 'flex-1' : ''}`;
                    (node.inputs || []).forEach((input, idx) => {
                        const portEl = document.createElement('div');
                        portEl.className = 'flex items-center space-x-2 group cursor-pointer';
                        portEl.onclick = (e) => handlePortClick(e, node.id, 'input', idx);

                        const pin = document.createElement('div');
                        pin.id = `port-${node.id}-in-${idx}`;
                        pin.className = 'port-pin w-[18px] h-[18px] flex items-center justify-center shrink-0';
                        pin.title = getPortConnectorLabel(input);
                        if (getPortConnectorColor(input)) pin.style.color = getPortConnectorColor(input);
                        pin.innerHTML = portPinMarkup(input);

                        const textBox = document.createElement('div');
                        textBox.className = 'min-w-0 flex-1';
                        textBox.innerHTML = `
                            <span class="text-slate-200 font-semibold block leading-snug">${escapeHtml(input.label)}</span>
                            <span class="text-[9px] text-slate-400 block leading-snug">${escapeHtml(input.alias || '')}</span>
                        `;

                        portEl.appendChild(pin);
                        portEl.appendChild(textBox);
                        inputsCol.appendChild(portEl);
                    });

                    const outputsCol = document.createElement('div');
                    outputsCol.className = `space-y-2 text-right ${hasBoth ? 'flex-1' : 'pt-1'}`;
                    (node.outputs || []).forEach((output, idx) => {
                        const portEl = document.createElement('div');
                        portEl.className = 'flex items-center justify-end space-x-2 group cursor-pointer';
                        portEl.onclick = (e) => handlePortClick(e, node.id, 'output', idx);

                        const pin = document.createElement('div');
                        pin.id = `port-${node.id}-out-${idx}`;
                        pin.className = 'port-pin w-[18px] h-[18px] flex items-center justify-center shrink-0 order-2';
                        pin.title = getPortConnectorLabel(output);
                        if (getPortConnectorColor(output)) pin.style.color = getPortConnectorColor(output);
                        pin.innerHTML = portPinMarkup(output);

                        const textContainer = document.createElement('div');
                        textContainer.className = 'min-w-0 flex-1 order-1';
                        textContainer.innerHTML = `
                            <span class="text-slate-200 font-semibold block leading-snug">${escapeHtml(output.label)}</span>
                            <span class="text-[9px] text-slate-400 block leading-snug">${escapeHtml(output.alias || '')}</span>
                        `;

                        portEl.appendChild(textContainer);
                        portEl.appendChild(pin);
                        outputsCol.appendChild(portEl);
                    });

                    if (node.inputs?.length > 0) body.appendChild(inputsCol);
                    if (node.outputs?.length > 0) body.appendChild(outputsCol);
                    card.appendChild(body);
                }

                card.onclick = (e) => {
                    e.stopPropagation();
                    if (activeMode === 'view') {
                        if (e.shiftKey) {
                            if (focusedNodeIds.has(node.id)) focusedNodeIds.delete(node.id);
                            else focusedNodeIds.add(node.id);
                        } else {
                            if (focusedNodeIds.size === 1 && focusedNodeIds.has(node.id)) {
                                focusedNodeIds.clear();
                            } else {
                                focusedNodeIds.clear();
                                focusedNodeIds.add(node.id);
                            }
                        }
                        selectedNodeId = node.id;
                        selectedConnectionId = null;
                        render();
                    } else if (activeMode !== 'pan') {
                        selectedNodeId = node.id;
                        selectedConnectionId = null;
                        render();
                    }
                };

                container.appendChild(card);
            });
        }

        function getNodeColorClasses(color, isSelected) {
            const base = "bg-broadcast-800/95 border-broadcast-600/70";
            const selectRing = isSelected ? "ring-2 ring-broadcast-accent shadow-broadcast-accent/20 shadow-2xl" : "hover:border-slate-400/50";
            return `${base} ${selectRing}`;
        }

        function getHeaderColorClasses(color) {
            switch (color) {
                case 'accent': return 'bg-broadcast-accent/15 border-broadcast-accent/30 text-broadcast-accent';
                case 'green': return 'bg-broadcast-green/15 border-broadcast-green/30 text-broadcast-green';
                case 'orange': return 'bg-broadcast-orange/15 border-broadcast-orange/30 text-broadcast-orange';
                case 'purple': return 'bg-broadcast-purple/15 border-broadcast-purple/30 text-broadcast-purple';
                case 'video': return 'bg-pink-500/15 border-pink-500/30 text-pink-400';
                case 'network': return 'bg-blue-500/15 border-blue-500/30 text-blue-400';
                default: return 'bg-broadcast-700/50 border-broadcast-600/50 text-slate-300';
            }
        }

        function getNodeIcon(type) {
            switch (type) {
                case 'MATRIX_NODE': return 'fa-solid fa-network-wired text-broadcast-accent';
                case 'SOURCE': return 'fa-solid fa-microphone text-broadcast-green';
                case 'MIXER': return 'fa-solid fa-sliders text-broadcast-green';
                case 'MICS': return 'fa-solid fa-headset text-broadcast-green';
                case 'PLAYERS': return 'fa-solid fa-compact-disc text-broadcast-green';
                case 'SOUNDCARD': return 'fa-solid fa-bolt text-broadcast-green';
                case 'WORKSTATION': return 'fa-solid fa-desktop text-broadcast-green';
                case 'ROUTER': return 'fa-solid fa-server text-blue-400';
                case 'ETHERNET_SWITCH': return 'fa-solid fa-ethernet text-blue-400';
                case 'MODEM_4G_5G': return 'fa-solid fa-signal text-blue-400';
                case 'WIFI_AP': return 'fa-solid fa-wifi text-blue-400';
                case 'FIREWALL': return 'fa-solid fa-shield-halved text-blue-400';
                case 'PROCESSOR': return 'fa-solid fa-wave-square text-broadcast-orange';
                case 'DISTRIBUTOR': return 'fa-solid fa-code-branch text-broadcast-orange';
                case 'SPLITTER': return 'fa-solid fa-arrows-split-up-and-left text-broadcast-orange';
                case 'AMP': return 'fa-solid fa-bullhorn text-broadcast-orange';
                case 'CODEC_IP': return 'fa-solid fa-globe text-broadcast-orange';
                case 'RDS': return 'fa-solid fa-tower-cell text-broadcast-orange';
                case 'TRANSMITTER_ANALOG': return 'fa-solid fa-broadcast-tower text-broadcast-purple';
                case 'ACTIVE_SPEAKERS': return 'fa-solid fa-volume-high text-broadcast-purple';
                case 'PASSIVE_SPEAKERS': return 'fa-solid fa-music text-broadcast-purple';
                case 'HEADPHONES': return 'fa-solid fa-headphones text-broadcast-purple';
                case 'CAMERA': return 'fa-solid fa-video text-pink-400';
                case 'PTZ': return 'fa-solid fa-camera-rotate text-pink-400';
                case 'VIDEO_MIXER': return 'fa-solid fa-clapperboard text-pink-400';
                case 'NDI_CODEC': return 'fa-solid fa-satellite-dish text-pink-400';
                case 'VIDEO_ENCODER': return 'fa-solid fa-film text-pink-400';
                case 'VIDEO_MATRIX': return 'fa-solid fa-display text-pink-400';
                case 'AUDIO_CONVERTER': return 'fa-solid fa-right-left text-broadcast-orange';
                case 'MONITOR_SCREEN': return 'fa-solid fa-display text-pink-400';
                case 'VIDEO_CONVERTER': return 'fa-solid fa-right-left text-pink-400';
                case 'UPS': return 'fa-solid fa-battery-full text-amber-400';
                case 'APP_STREAMER': return 'fa-solid fa-tower-broadcast text-cyan-400';
                case 'APP_DSP': return 'fa-solid fa-sliders text-cyan-400';
                case 'APP_VIRTUAL_MIXER': return 'fa-solid fa-volume-high text-cyan-400';
                case 'APP_AUTOMATION': return 'fa-solid fa-play-circle text-cyan-400';
                case 'APP_VIDEO_SUITE': return 'fa-solid fa-film text-cyan-400';
                case 'APP_NET_MONITOR': return 'fa-solid fa-chart-line text-cyan-400';
                case 'NOTE': return 'fa-solid fa-note-sticky text-amber-400';
                default: return 'fa-solid fa-cube text-slate-400';
            }
        }

        function resolvePortIndex(node, portRef, portListKey) {
            const list = (node && Array.isArray(node[portListKey])) ? node[portListKey] : [];
            if (list.length === 0) return 0;
            if (typeof portRef === 'number' && !Number.isNaN(portRef)) {
                return Math.max(0, Math.min(Math.floor(portRef), list.length - 1));
            }
            if (typeof portRef === 'string') {
                if (/^\d+$/.test(portRef.trim())) {
                    return Math.max(0, Math.min(parseInt(portRef.trim(), 10), list.length - 1));
                }
                const byId = list.findIndex(p => p && p.id === portRef);
                if (byId >= 0) return byId;
            }
            return 0;
        }

        function createArrowMarker(svgNS, markerId, color, isStart) {
            const marker = document.createElementNS(svgNS, 'marker');
            marker.setAttribute('id', markerId);
            marker.setAttribute('viewBox', '0 0 14 14');
            marker.setAttribute('refX', '12');
            marker.setAttribute('refY', '7');
            marker.setAttribute('markerWidth', '14');
            marker.setAttribute('markerHeight', '14');
            marker.setAttribute('markerUnits', 'userSpaceOnUse');
            marker.setAttribute('orient', isStart ? '180' : '0');

            const mp = document.createElementNS(svgNS, 'path');
            mp.setAttribute('d', 'M 1 2 L 13 7 L 1 12 L 3.5 7 Z');
            mp.setAttribute('fill', color);
            marker.appendChild(mp);
            return marker;
        }

        function getPinLogicalCoords(node, cardEl, pinEl, isOutput, portIdx, totalPorts) {
            const safeZoom = zoomLevel || 1;
            const nx = Number(node.x) || 0;
            const ny = Number(node.y) || 0;
            const cardW = cardEl ? cardEl.offsetWidth : 235;
            const cardH = cardEl ? cardEl.offsetHeight : 120;

            const x = isOutput ? nx + cardW : nx;

            if (cardEl && pinEl && cardEl.getBoundingClientRect().height > 0) {
                const cardRect = cardEl.getBoundingClientRect();
                const pinRect = pinEl.getBoundingClientRect();
                const pinCenterYInCard = ((pinRect.top + pinRect.height / 2) - cardRect.top) / safeZoom;
                if (!Number.isNaN(pinCenterYInCard) && pinCenterYInCard > 0 && pinCenterYInCard < cardH + 20) {
                    return { x, y: ny + pinCenterYInCard };
                }
            }

            const count = Math.max(1, totalPorts || 1);
            const ratio = (portIdx + 0.5) / count;
            return { x, y: ny + 56 + ratio * Math.max(24, cardH - 68) };
        }

        // --- RENDERIZZAZIONE CONNESSIONI E FRECCE ---
        function renderConnections() {
            const svgGroup = document.getElementById('svg-group');
            const defs = document.getElementById('svg-defs');
            if (!svgGroup || !defs) return;

            svgGroup.innerHTML = '';
            defs.innerHTML = '';
            svgGroup.setAttribute('transform', `translate(${panX}, ${panY}) scale(${zoomLevel})`);

            const svgNS = 'http://www.w3.org/2000/svg';
            const { activeConns } = getHighlightedSets();

            connections.forEach((conn, index) => {
                const fromNode = nodes.find(n => n.id === conn.fromNode);
                const toNode = nodes.find(n => n.id === conn.toNode);
                if (!fromNode || !toNode) return;

                const safeId = String(conn.id || `conn-${index}`).replace(/[^a-zA-Z0-9_-]/g, '_');

                const fromPortIdx = resolvePortIndex(fromNode, conn.fromPort, 'outputs');
                const toPortIdx = resolvePortIndex(toNode, conn.toPort, 'inputs');

                const fromPin = document.getElementById(`port-${fromNode.id}-out-${fromPortIdx}`);
                const toPin = document.getElementById(`port-${toNode.id}-in-${toPortIdx}`);
                const fromCard = document.getElementById(`node-element-${fromNode.id}`);
                const toCard = document.getElementById(`node-element-${toNode.id}`);

                const startPt = getPinLogicalCoords(fromNode, fromCard, fromPin, true, fromPortIdx, fromNode.outputs?.length);
                const endPt = getPinLogicalCoords(toNode, toCard, toPin, false, toPortIdx, toNode.inputs?.length);

                const x1 = startPt.x;
                const y1 = startPt.y;
                const x2 = endPt.x;
                const y2 = endPt.y;

                if ([x1, y1, x2, y2].some(v => Number.isNaN(v))) return;

                const dx = Math.max(45, Math.abs(x2 - x1) * 0.5);
                const pathData = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;

                const isSelected = (conn.id === selectedConnectionId);
                const strokeColor = conn.color || '#00e5ff';
                const strokeDash = conn.dash || 'none';
                const arrowStyle = conn.arrow || 'end';

                const markerEndId = `arrow-end-${safeId}-${index}`;
                if (arrowStyle === 'end' || arrowStyle === 'both') {
                    defs.appendChild(createArrowMarker(svgNS, markerEndId, strokeColor, false));
                }

                const markerStartId = `arrow-start-${safeId}-${index}`;
                if (arrowStyle === 'start' || arrowStyle === 'both') {
                    defs.appendChild(createArrowMarker(svgNS, markerStartId, strokeColor, true));
                }

                const connKey = conn.id || `idx-${index}`;
                const isConnFocused = activeConns ? activeConns.has(connKey) : false;
                const isConnDimmed = activeConns ? !activeConns.has(connKey) : false;
                const group = document.createElementNS(svgNS, 'g');
                group.setAttribute('class', `connection-group ${isSelected ? 'selected' : ''} ${isConnFocused ? 'conn-focused' : ''} ${isConnDimmed ? 'conn-dimmed' : ''}`);

                const selectThisConn = (e) => {
                    if (e) e.stopPropagation();
                    if (activeMode !== 'pan') {
                        selectedConnectionId = conn.id;
                        selectedNodeId = null;
                        render();
                    }
                };

                const hitbox = document.createElementNS(svgNS, 'path');
                hitbox.setAttribute('d', pathData);
                hitbox.setAttribute('stroke', 'transparent');
                hitbox.setAttribute('stroke-width', '36');
                hitbox.setAttribute('fill', 'none');
                hitbox.setAttribute('class', 'connection-hitbox');
                hitbox.onmousedown = selectThisConn;
                hitbox.onclick = selectThisConn;

                const path = document.createElementNS(svgNS, 'path');
                path.setAttribute('d', pathData);
                path.setAttribute('stroke', strokeColor);
                path.setAttribute('stroke-width', isSelected ? '4.5' : '2.8');
                if (strokeDash !== 'none') path.setAttribute('stroke-dasharray', strokeDash);
                path.setAttribute('fill', 'none');
                
                if (arrowStyle === 'end' || arrowStyle === 'both') {
                    path.setAttribute('marker-end', `url(#${markerEndId})`);
                }
                if (arrowStyle === 'start' || arrowStyle === 'both') {
                    path.setAttribute('marker-start', `url(#${markerStartId})`);
                }

                path.setAttribute('class', 'connection-line');

                group.appendChild(hitbox);
                group.appendChild(path);

                const cx1 = x1 + dx, cy1 = y1;
                const cx2 = x2 - dx, cy2 = y2;
                const midX = 0.125 * x1 + 0.375 * cx1 + 0.375 * cx2 + 0.125 * x2;
                const midY = 0.125 * y1 + 0.375 * cy1 + 0.375 * cy2 + 0.125 * y2;

                const cableCode = getCableCode(index, conn);
                const arrowSymbol = arrowStyle === 'end' ? ' →' : (arrowStyle === 'start' ? '← ' : (arrowStyle === 'both' ? ' ↔' : ''));
                const rawLabel = (conn.label && conn.label.trim() !== '') ? conn.label.trim() : '';
                const baseText = showCableCodes
                    ? (rawLabel ? `${cableCode} · ${rawLabel}` : cableCode)
                    : rawLabel;
                const displayLabel = baseText !== ''
                    ? (arrowStyle === 'start' ? `${arrowSymbol}${baseText}` : `${baseText}${arrowSymbol}`)
                    : '';

                if (displayLabel !== '') {
                    const textBg = document.createElementNS(svgNS, 'rect');
                    const textLen = displayLabel.length * 7.2 + 16;
                    textBg.setAttribute('x', midX - textLen / 2);
                    textBg.setAttribute('y', midY - 10);
                    textBg.setAttribute('width', textLen);
                    textBg.setAttribute('height', '20');
                    textBg.setAttribute('rx', '4');
                    textBg.setAttribute('fill', '#0c0f14');
                    textBg.setAttribute('stroke', strokeColor);
                    textBg.setAttribute('stroke-width', isSelected ? '2' : '1.2');
                    textBg.setAttribute('style', 'cursor: pointer; pointer-events: all;');
                    textBg.onmousedown = selectThisConn;
                    textBg.onclick = selectThisConn;

                    const text = document.createElementNS(svgNS, 'text');
                    text.setAttribute('x', midX);
                    text.setAttribute('y', midY + 4);
                    text.setAttribute('fill', '#ffffff');
                    text.setAttribute('font-size', '10');
                    text.setAttribute('font-weight', '700');
                    text.setAttribute('font-family', 'JetBrains Mono, monospace');
                    text.setAttribute('text-anchor', 'middle');
                    text.setAttribute('style', 'cursor: pointer; pointer-events: all;');
                    text.textContent = displayLabel;
                    text.onmousedown = selectThisConn;
                    text.onclick = selectThisConn;

                    group.appendChild(textBg);
                    group.appendChild(text);
                }

                svgGroup.appendChild(group);
            });
        }

        function startDragNode(e, node) {
            if (activeMode !== 'select') return;
            e.stopPropagation();
            saveStateToHistory();

            let startX = e.clientX;
            let startY = e.clientY;

            const onMouseMove = (moveEvent) => {
                const dx = (moveEvent.clientX - startX) / zoomLevel;
                const dy = (moveEvent.clientY - startY) / zoomLevel;

                node.x += dx;
                node.y += dy;

                startX = moveEvent.clientX;
                startY = moveEvent.clientY;

                const el = document.getElementById(`node-element-${node.id}`);
                if (el) {
                    el.style.left = `${node.x}px`;
                    el.style.top = `${node.y}px`;
                }
                renderConnections();
            };

            const onMouseUp = () => {
                window.removeEventListener('mousemove', onMouseMove);
                window.removeEventListener('mouseup', onMouseUp);
            };

            window.addEventListener('mousemove', onMouseMove);
            window.addEventListener('mouseup', onMouseUp);
        }

        function setupWindowEvents() {
            const canvas = document.getElementById('canvas-container');

            canvas.onmousedown = (e) => {
                if (e.button === 1 || isSpacePressed || activeMode === 'pan' || (activeMode === 'view' && (e.target === canvas || e.target.id === 'svg-connections' || e.target.id === 'svg-group'))) {
                    e.preventDefault();
                    isPanning = true;
                    panStartX = e.clientX - panX;
                    panStartY = e.clientY - panY;
                    canvas.style.cursor = 'grabbing';
                } else if (e.target === canvas || e.target.id === 'svg-connections' || e.target.id === 'svg-group') {
                    selectedNodeId = null;
                    selectedConnectionId = null;
                    render();
                }
            };

            canvas.addEventListener('wheel', (e) => {
                e.preventDefault();
                if (e.ctrlKey || activeMode === 'view') {
                    const delta = e.deltaY < 0 ? 0.08 : -0.08;
                    zoomLevel = Math.max(0.4, Math.min(1.8, Number((zoomLevel + delta).toFixed(2))));
                    updateTransform();
                } else {
                    panX -= e.deltaX;
                    panY -= e.deltaY;
                    updateTransform();
                }
            }, { passive: false });

            setupMinimapEvents();
            setupTouchNavigation();

            window.onmousemove = (e) => {
                if (isPanning) {
                    panX = e.clientX - panStartX;
                    panY = e.clientY - panStartY;
                    updateTransform();
                } else if (activeMode === 'connect' && connectSource) {
                    const fromNode = nodes.find(n => n.id === connectSource.nodeId);
                    const tempLine = document.getElementById('temp-line');
                    if (fromNode && tempLine) {
                        const fromPin = document.getElementById(`port-${fromNode.id}-out-${connectSource.portIndex}`);
                        const fromCard = document.getElementById(`node-element-${fromNode.id}`);
                        const startPt = getPinLogicalCoords(fromNode, fromCard, fromPin, true, connectSource.portIndex, fromNode.outputs?.length);
                        const rect = canvas.getBoundingClientRect();
                        const sx = (startPt.x * zoomLevel) + panX;
                        const sy = (startPt.y * zoomLevel) + panY;
                        const ex = e.clientX - rect.left;
                        const ey = e.clientY - rect.top;
                        const dx = Math.max(40, Math.abs(ex - sx) * 0.5);
                        tempLine.setAttribute('d', `M ${sx} ${sy} C ${sx + dx} ${sy}, ${ex - dx} ${ey}, ${ex} ${ey}`);
                        tempLine.classList.remove('hidden');
                    }
                }
            };

            window.onmouseup = (e) => {
                if (isPanning) {
                    isPanning = false;
                    canvas.style.cursor = (activeMode === 'pan' || activeMode === 'view' || isSpacePressed) ? 'grab' : 'default';
                }
            };

            window.addEventListener('keydown', (e) => {
                if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
                    if (document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
                        e.preventDefault();
                        undoAction();
                        return;
                    }
                }

                if (e.code === 'Space' && !isSpacePressed && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
                    isSpacePressed = true;
                    canvas.style.cursor = 'grab';
                }
                if (e.key === 'Delete' || e.key === 'Backspace') {
                    if (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA') return;
                    if (window.bdsRackActive && window.bdsRackActive()) return;
                    saveStateToHistory();
                    if (selectedConnectionId) deleteConnection(selectedConnectionId);
                    else if (selectedNodeId) deleteNode(selectedNodeId);
                }
            });

            window.addEventListener('keyup', (e) => {
                if (e.code === 'Space') {
                    isSpacePressed = false;
                    if (activeMode !== 'pan') canvas.style.cursor = 'default';
                }
            });
        }

        function handlePortClick(e, nodeId, portType, portIndex) {
            e.stopPropagation();

            if (activeMode === 'connect') {
                if (!connectSource) {
                    if (portType !== 'output') {
                        showToast("Seleziona prima una porta di USCITA (Output)");
                        return;
                    }
                    connectSource = { nodeId, portType, portIndex };
                    showToast("Ora clicca su una porta di INGRESSO (Input)");
                } else {
                    if (portType !== 'input') {
                        showToast("Seleziona una porta di INGRESSO valida");
                        connectSource = null;
                        return;
                    }

                    if (connectSource.nodeId === nodeId) {
                        showToast("Non puoi collegare un blocco a se stesso");
                        connectSource = null;
                        return;
                    }

                    saveStateToHistory();
                    const newConn = {
                        id: 'conn-' + Date.now(),
                        fromNode: connectSource.nodeId,
                        fromPort: connectSource.portIndex,
                        toNode: nodeId,
                        toPort: portIndex,
                        label: '',
                        signalType: 'DIGITAL',
                        color: SIGNAL_TYPES.DIGITAL.color,
                        dash: SIGNAL_TYPES.DIGITAL.dash,
                        arrow: 'end'
                    };

                    connections.push(newConn);
                    connectSource = null;
                    selectedConnectionId = newConn.id;
                    selectedNodeId = null;
                    setMode('select');
                    render();
                    showToast("Connessione creata!");
                }
            } else if (activeMode !== 'pan') {
                selectedNodeId = nodeId;
                selectedConnectionId = null;
                render();
            }
        }

        function renderPropertiesPanel() {
            const panel = document.getElementById('properties-content');
            const badge = document.getElementById('selected-type-badge');

            if (selectedNodeId) {
                const node = nodes.find(n => n.id === selectedNodeId);
                if (!node) return;

                badge.textContent = node.type;
                badge.className = "text-[10px] bg-broadcast-accent/20 text-broadcast-accent border border-broadcast-accent/40 px-2 py-0.5 rounded font-mono";

                const nodeConns = connections.filter(c => c.fromNode === node.id || c.toNode === node.id);
                const isNote = (node.type === 'NOTE');
                const currentIcon = (node.icon || getNodeIcon(node.type)).split(' text-')[0];
                const groups = [...new Set(PRESET_ICONS.map(i => i.group))];

                panel.innerHTML = `
                    <div class="space-y-4">
                        <div class="grid grid-cols-2 gap-2 pb-2 border-b border-broadcast-600/50">
                            <button onclick="duplicateNode('${node.id}')" class="px-3 py-1.5 bg-broadcast-700 hover:bg-broadcast-600 text-xs font-semibold rounded-lg border border-broadcast-600 text-broadcast-accent transition flex items-center justify-center gap-1.5">
                                <i class="fa-solid fa-copy"></i> Duplica
                            </button>
                            <button onclick="saveCurrentNodeAsCustom('${node.id}')" class="px-3 py-1.5 bg-broadcast-700 hover:bg-broadcast-600 text-xs font-semibold rounded-lg border border-broadcast-600 text-broadcast-green transition flex items-center justify-center gap-1.5">
                                <i class="fa-solid fa-bookmark"></i> Salva Menu
                            </button>
                        </div>

                        <div>
                            <label class="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">Nome Apparecchio / Titolo</label>
                            <input type="text" value="${escapeHtml(node.title)}" onfocus="saveStateToHistory()" oninput="updateNodePropertyLive('${node.id}', 'title', this.value)" class="w-full bg-broadcast-900 border border-broadcast-600/60 rounded px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-broadcast-accent">
                        </div>

                        <div>
                            <label class="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">${isNote ? 'Testo della nota (vai a capo liberamente)' : 'Sottotitolo / Info'}</label>
                            ${isNote
                                ? `<textarea rows="6" onfocus="saveStateToHistory()" oninput="updateNodePropertyLive('${node.id}', 'subtitle', this.value)" placeholder="Scrivi qui la nota: puoi andare a capo, creare elenchi e riferirti ai blocchi (es. «SW-01 → matrice»)." class="w-full bg-broadcast-900 border border-broadcast-600/60 rounded px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-broadcast-accent resize-y leading-relaxed whitespace-pre-wrap">${escapeHtml(node.subtitle)}</textarea>`
                                : `<input type="text" value="${escapeHtml(node.subtitle)}" onfocus="saveStateToHistory()" oninput="updateNodePropertyLive('${node.id}', 'subtitle', this.value)" class="w-full bg-broadcast-900 border border-broadcast-600/60 rounded px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-broadcast-accent">`}
                        </div>

                        <div>
                            <label class="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1 flex items-center justify-between">
                                <span>Icona Broadcast</span>
                                <i class="${currentIcon} text-broadcast-accent text-sm"></i>
                            </label>
                            <select onchange="saveStateToHistory(); updateNodeProperty('${node.id}', 'icon', this.value)" class="w-full bg-broadcast-900 border border-broadcast-600/60 rounded px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-broadcast-accent font-sans mb-2">
                                ${groups.map(g => `
                                    <optgroup label="${g}">
                                        ${PRESET_ICONS.filter(ic => ic.group === g).map(ic => `
                                            <option value="${ic.class}" ${currentIcon===ic.class?'selected':''}>${ic.label}</option>
                                        `).join('')}
                                    </optgroup>
                                `).join('')}
                            </select>

                            <div class="grid grid-cols-7 gap-1.5 bg-broadcast-900/80 p-2 rounded-lg border border-broadcast-600/50 max-h-28 overflow-y-auto">
                                ${PRESET_ICONS.map(ic => `
                                    <button type="button" onclick="saveStateToHistory(); updateNodeProperty('${node.id}', 'icon', '${ic.class}')" 
                                        title="${ic.label}"
                                        class="p-1.5 rounded flex items-center justify-center transition ${currentIcon===ic.class ? 'bg-broadcast-accent text-broadcast-900 font-bold' : 'text-slate-400 hover:bg-broadcast-700 hover:text-white'}">
                                        <i class="${ic.class} text-xs"></i>
                                    </button>
                                `).join('')}
                            </div>
                        </div>

                        ${canAssociateHost(node) ? `
                        <div class="bg-broadcast-900/70 border border-cyan-500/30 rounded-lg p-2.5 space-y-1.5">
                            <label class="text-[10px] font-bold text-cyan-300 uppercase tracking-wider flex items-center justify-between">
                                <span><i class="fa-solid fa-link mr-1"></i> Blocco Informatico / Host</span>
                                ${node.hostNodeId ? `<button type="button" onclick="saveStateToHistory(); updateNodeProperty('${node.id}', 'hostNodeId', '')" class="text-[9px] text-slate-400 hover:text-red-400">Scollega</button>` : ''}
                            </label>
                            <select onchange="saveStateToHistory(); updateNodeProperty('${node.id}', 'hostNodeId', this.value)" class="w-full bg-broadcast-800 border border-broadcast-600/60 rounded px-2 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-cyan-400">
                                <option value="">-- Nessuna associazione (indipendente) --</option>
                                ${nodes.filter(n => n.id !== node.id && !isAppNode(n)).map(n => `
                                    <option value="${n.id}" ${node.hostNodeId === n.id ? 'selected' : ''}>${escapeHtml(n.title)} (${escapeHtml(n.type)})</option>
                                `).join('')}
                            </select>
                            <div class="text-[9px] text-slate-400 leading-snug">Associa questo blocco a un sistema informatico/host senza aggiungere linee extra sullo schema centrale.</div>
                        </div>
                        ` : ''}

                        <div>
                            <label class="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">Colore Tema</label>
                            <select onchange="saveStateToHistory(); updateNodeProperty('${node.id}', 'color', this.value)" class="w-full bg-broadcast-900 border border-broadcast-600/60 rounded px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-broadcast-accent">
                                <option value="accent" ${node.color==='accent'?'selected':''}>Azzurro (Core)</option>
                                <option value="green" ${node.color==='green'?'selected':''}>Verde (Sorgenti/PC)</option>
                                <option value="network" ${node.color==='network'?'selected':''}>Blu (Rete / IP)</option>
                                <option value="orange" ${node.color==='orange'?'selected':''}>Arancione (Processore/Codec)</option>
                                <option value="purple" ${node.color==='purple'?'selected':''}>Viola (Uscite/TX)</option>
                                <option value="video" ${node.color==='video'?'selected':''}>Rosa / Magenta (Video)</option>
                                <option value="slate" ${node.color==='slate'?'selected':''}>Grigio (Generico/UPS)</option>
                            </select>
                        </div>

                        ${!isNote ? `
                        <div id="prop-lines-section" class="border-t border-broadcast-600/50 pt-3">
                            <div class="flex items-center justify-between mb-2">
                                <span class="text-[11px] font-bold text-slate-300 uppercase tracking-wider">Linee di Questo Blocco (${nodeConns.length})</span>
                            </div>
                            <div class="space-y-1.5 max-h-28 overflow-y-auto pr-1">
                                ${nodeConns.length === 0 ? '<div class="text-[11px] text-slate-500 italic">Nessuna connessione attiva</div>' : nodeConns.map(c => {
                                    const isOut = c.fromNode === node.id;
                                    const otherNodeId = isOut ? c.toNode : c.fromNode;
                                    const otherNode = nodes.find(n => n.id === otherNodeId);
                                    const label = c.label ? `"${escapeHtml(c.label)}"` : (isOut ? `OUT` : `IN`);
                                    return `
                                        <div onclick="selectConnectionDirectly('${c.id}')" class="p-2 bg-broadcast-900/80 hover:bg-broadcast-700/60 border border-broadcast-600/50 rounded cursor-pointer transition text-[11px] flex items-center justify-between">
                                            <div class="truncate">
                                                <span class="font-bold text-broadcast-accent">${isOut ? 'OUT &rarr;' : '&larr; IN'}</span>
                                                <span class="text-slate-200 ml-1 truncate">${escapeHtml(otherNode?.title || 'Nodo')}</span>
                                                <div class="text-[9px] text-slate-400 font-mono">${label}</div>
                                            </div>
                                            <div class="w-2.5 h-2.5 rounded-full shrink-0 ml-2" style="background-color: ${c.color}"></div>
                                        </div>
                                    `;
                                }).join('')}
                            </div>
                        </div>

                        <div class="border-t border-broadcast-600/50 pt-3">
                            <div class="flex items-center justify-between mb-2">
                                <span class="text-[11px] font-bold text-slate-300 uppercase tracking-wider">Porte Ingresso (${node.inputs.length})</span>
                                <button onclick="saveStateToHistory(); addPort('${node.id}', 'inputs')" class="text-[10px] bg-broadcast-700 hover:bg-broadcast-600 px-2 py-0.5 rounded border border-broadcast-600/60 text-broadcast-accent transition">+ Aggiungi</button>
                            </div>
                            <div class="space-y-2 max-h-64 overflow-y-auto pr-1">
                                ${node.inputs.map((inp, idx) => `
                                    <div class="bg-broadcast-900/60 p-1.5 rounded border border-broadcast-600/40 space-y-1">
                                        <div class="flex items-center gap-1.5">
                                            <input type="text" value="${escapeHtml(inp.label)}" title="Nome porta" onfocus="saveStateToHistory()" oninput="updatePortPropertyLive('${node.id}', 'inputs', ${idx}, 'label', this.value)" class="flex-1 min-w-0 bg-broadcast-800 border border-broadcast-600/40 rounded px-1.5 py-0.5 text-[11px] text-slate-200">
                                            <input type="text" value="${escapeHtml(inp.alias||'')}" placeholder="Alias" onfocus="saveStateToHistory()" oninput="updatePortPropertyLive('${node.id}', 'inputs', ${idx}, 'alias', this.value)" class="flex-1 min-w-0 bg-broadcast-800 border border-broadcast-600/40 rounded px-1.5 py-0.5 text-[11px] text-slate-400">
                                            <button onclick="duplicatePort('${node.id}', 'inputs', ${idx})" title="Duplica porta" class="text-slate-400 hover:text-broadcast-accent text-xs px-1"><i class="fa-solid fa-clone"></i></button>
                                            <button onclick="saveStateToHistory(); removePort('${node.id}', 'inputs', ${idx})" title="Elimina porta" class="text-slate-500 hover:text-red-400 text-xs px-1"><i class="fa-solid fa-trash"></i></button>
                                        </div>
                                        <div class="flex items-center gap-1.5" title="${getPortConnectorLabel(inp)}">
                                            <span class="port-pin w-[18px] h-[18px] flex items-center justify-center shrink-0" ${getPortConnectorColor(inp) ? `style="color:${getPortConnectorColor(inp)}"` : ''}>${portPinMarkup(inp)}</span>
                                            <select onchange="saveStateToHistory(); updatePortProperty('${node.id}', 'inputs', ${idx}, 'connector', this.value)" class="flex-1 min-w-0 bg-broadcast-800 border border-broadcast-600/40 rounded px-1.5 py-0.5 text-[10px] text-slate-300 focus:outline-none focus:border-broadcast-accent font-sans">
                                                ${portConnectorOptions(inp.connector)}
                                            </select>
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>

                        <div id="prop-ports-out" class="border-t border-broadcast-600/50 pt-3">
                            <div class="flex items-center justify-between mb-2">
                                <span class="text-[11px] font-bold text-slate-300 uppercase tracking-wider">Porte Uscita (${node.outputs.length})</span>
                                <button onclick="saveStateToHistory(); addPort('${node.id}', 'outputs')" class="text-[10px] bg-broadcast-700 hover:bg-broadcast-600 px-2 py-0.5 rounded border border-broadcast-600/60 text-broadcast-accent transition">+ Aggiungi</button>
                            </div>
                            <div class="space-y-2 max-h-64 overflow-y-auto pr-1">
                                ${node.outputs.map((out, idx) => `
                                    <div class="bg-broadcast-900/60 p-1.5 rounded border border-broadcast-600/40 space-y-1">
                                        <div class="flex items-center gap-1.5">
                                            <input type="text" value="${escapeHtml(out.label)}" title="Nome porta" onfocus="saveStateToHistory()" oninput="updatePortPropertyLive('${node.id}', 'outputs', ${idx}, 'label', this.value)" class="flex-1 min-w-0 bg-broadcast-800 border border-broadcast-600/40 rounded px-1.5 py-0.5 text-[11px] text-slate-200">
                                            <input type="text" value="${escapeHtml(out.alias||'')}" placeholder="Alias" onfocus="saveStateToHistory()" oninput="updatePortPropertyLive('${node.id}', 'outputs', ${idx}, 'alias', this.value)" class="flex-1 min-w-0 bg-broadcast-800 border border-broadcast-600/40 rounded px-1.5 py-0.5 text-[11px] text-slate-400">
                                            <button onclick="duplicatePort('${node.id}', 'outputs', ${idx})" title="Duplica porta" class="text-slate-400 hover:text-broadcast-accent text-xs px-1"><i class="fa-solid fa-clone"></i></button>
                                            <button onclick="saveStateToHistory(); removePort('${node.id}', 'outputs', ${idx})" title="Elimina porta" class="text-slate-500 hover:text-red-400 text-xs px-1"><i class="fa-solid fa-trash"></i></button>
                                        </div>
                                        <div class="flex items-center gap-1.5" title="${getPortConnectorLabel(out)}">
                                            <span class="port-pin w-[18px] h-[18px] flex items-center justify-center shrink-0" ${getPortConnectorColor(out) ? `style="color:${getPortConnectorColor(out)}"` : ''}>${portPinMarkup(out)}</span>
                                            <select onchange="saveStateToHistory(); updatePortProperty('${node.id}', 'outputs', ${idx}, 'connector', this.value)" class="flex-1 min-w-0 bg-broadcast-800 border border-broadcast-600/40 rounded px-1.5 py-0.5 text-[10px] text-slate-300 focus:outline-none focus:border-broadcast-accent font-sans">
                                                ${portConnectorOptions(out.connector)}
                                            </select>
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                        ` : ''}

                        <div class="border-t border-broadcast-600/50 pt-3">
                            <button onclick="saveStateToHistory(); deleteNode('${node.id}')" class="w-full bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 rounded-lg py-2 text-xs font-semibold transition flex items-center justify-center gap-2">
                                <i class="fa-solid fa-trash-can"></i> Elimina Questo Blocco
                            </button>
                        </div>
                    </div>
                `;
                const linesSec = panel.querySelector('#prop-lines-section');
                const portsOutSec = panel.querySelector('#prop-ports-out');
                if (linesSec && portsOutSec) portsOutSec.parentNode.insertBefore(linesSec, portsOutSec.nextSibling);
            } else if (selectedConnectionId) {
                const conn = connections.find(c => c.id === selectedConnectionId);
                if (!conn) return;

                const fromNode = nodes.find(n => n.id === conn.fromNode);
                const toNode = nodes.find(n => n.id === conn.toNode);
                const connIdx = connections.findIndex(c => c.id === conn.id);
                const autoCodePlaceholder = `C-${String((connIdx >= 0 ? connIdx : 0) + 1).padStart(2, '0')}`;

                badge.textContent = "CONNESSIONE";
                badge.className = "text-[10px] bg-broadcast-orange/20 text-broadcast-orange border border-broadcast-orange/40 px-2 py-0.5 rounded font-mono";

                panel.innerHTML = `
                    <div class="space-y-4">
                        <div>
                            <div class="flex items-center justify-between mb-1">
                                <label class="text-[11px] font-semibold text-amber-300 uppercase tracking-wider">Codice Cavo (ID Cavi)</label>
                                ${conn.cableCode ? `<button type="button" onclick="saveStateToHistory(); updateConnectionProperty('${conn.id}', 'cableCode', '')" class="text-[10px] text-slate-400 hover:text-cyan-300 underline" title="Ripristina numerazione automatica">Auto (${autoCodePlaceholder})</button>` : `<span class="text-[10px] text-slate-500 font-mono">Auto: ${autoCodePlaceholder}</span>`}
                            </div>
                            <input type="text" value="${escapeHtml(conn.cableCode || '')}" placeholder="Automatico (${autoCodePlaceholder}) — oppure scrivi codice esistente..." onchange="saveStateToHistory(); updateConnectionProperty('${conn.id}', 'cableCode', this.value)" class="w-full bg-broadcast-900 border border-amber-500/40 rounded px-2.5 py-1.5 text-xs text-amber-200 focus:outline-none focus:border-amber-400 font-mono">
                        </div>

                        <div>
                            <label class="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">Etichetta Linea / Segnale</label>
                            <input type="text" value="${escapeHtml(conn.label || '')}" placeholder="Scrivi etichetta..." onchange="saveStateToHistory(); updateConnectionProperty('${conn.id}', 'label', this.value)" class="w-full bg-broadcast-900 border border-broadcast-600/60 rounded px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-broadcast-accent font-mono">
                        </div>

                        <div>
                            <label class="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">Tipo Segnale (Preset)</label>
                            <select onchange="saveStateToHistory(); changeSignalType('${conn.id}', this.value)" class="w-full bg-broadcast-900 border border-broadcast-600/60 rounded px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-broadcast-accent">
                                <option value="ANALOG" ${conn.signalType==='ANALOG'?'selected':''}>Audio Analogico (Rosso)</option>
                                <option value="DIGITAL" ${conn.signalType==='DIGITAL'?'selected':''}>Audio Digitale AES/EBU (Ciano)</option>
                                <option value="MPX" ${conn.signalType==='MPX'?'selected':''}>Segnale MPX (Giallo Tratteggiato)</option>
                                <option value="IP_DANTE" ${conn.signalType==='IP_DANTE'?'selected':''}>Network / IP Audio Dante (Verde)</option>
                                <option value="VIDEO" ${conn.signalType==='VIDEO'?'selected':''}>Video SDI / HDMI / NDI (Rosa)</option>
                                <option value="LAN_DATA" ${conn.signalType==='LAN_DATA'?'selected':''}>LAN / Dati di rete (Blu)</option>
                                <option value="GPI_GPO" ${conn.signalType==='GPI_GPO'?'selected':''}>GPI / GPO tally, controllo (Arancio punteggiato)</option>
                                <option value="CUSTOM" ${conn.signalType==='CUSTOM'?'selected':''}>Personalizzato</option>
                            </select>
                        </div>

                        <div>
                            <label class="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">Direzione / Frecce</label>
                            <select onchange="saveStateToHistory(); updateConnectionProperty('${conn.id}', 'arrow', this.value)" class="w-full bg-broadcast-900 border border-broadcast-600/60 rounded px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-broadcast-accent">
                                <option value="end" ${(conn.arrow||'end')==='end'?'selected':''}>Verso l'arrivo (&rarr;)</option>
                                <option value="start" ${conn.arrow==='start'?'selected':''}>Verso la partenza (&larr;)</option>
                                <option value="both" ${conn.arrow==='both'?'selected':''}>Bidirezionali / Doppie (&harr;)</option>
                                <option value="none" ${conn.arrow==='none'?'selected':''}>Nessuna freccia (-)</option>
                            </select>
                        </div>

                        <div class="flex items-center gap-3">
                            <div class="flex-1">
                                <label class="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">Colore Cavo</label>
                                <input type="color" value="${conn.color || '#00e5ff'}" onchange="saveStateToHistory(); changeConnectionColor('${conn.id}', this.value)" class="w-full h-8 bg-broadcast-900 border border-broadcast-600/60 rounded p-0.5 cursor-pointer">
                            </div>
                            <div class="flex-1">
                                <label class="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">Stile Tratto</label>
                                <select onchange="saveStateToHistory(); updateConnectionProperty('${conn.id}', 'dash', this.value)" class="w-full bg-broadcast-900 border border-broadcast-600/60 rounded px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-broadcast-accent">
                                    <option value="none" ${conn.dash==='none'?'selected':''}>Continuo</option>
                                    <option value="6,4" ${conn.dash==='6,4'?'selected':''}>Tratteggiato</option>
                                    <option value="2,2" ${conn.dash==='2,2'?'selected':''}>Punteggiato</option>
                                </select>
                            </div>
                        </div>

                        <div class="bg-broadcast-900/60 border border-broadcast-600/50 rounded-lg p-2">
                            <div class="flex items-center justify-between mb-1.5">
                                <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Preset Colori Personali</span>
                                <button type="button" onclick="saveCurrentCableColorPreset('${conn.id}')" class="text-[10px] bg-broadcast-700 hover:bg-broadcast-600 px-2 py-0.5 rounded border border-broadcast-600/60 text-broadcast-accent transition">+ Salva colore</button>
                            </div>
                            ${cableColorPresetsMarkup(conn)}
                        </div>

                        <div class="bg-broadcast-900/80 p-3 rounded-lg border border-broadcast-600/50 space-y-2 text-xs">
                            <div class="text-[11px] font-bold text-slate-400 uppercase">Routing</div>
                            <div class="flex items-center justify-between">
                                <span class="text-slate-400">OUT:</span>
                                <span class="text-broadcast-green font-semibold">${escapeHtml(fromNode?.title)}</span>
                            </div>
                            <div class="flex items-center justify-between">
                                <span class="text-slate-400">IN:</span>
                                <span class="text-broadcast-accent font-semibold">${escapeHtml(toNode?.title)}</span>
                            </div>
                        </div>

                        <div class="border-t border-broadcast-600/50 pt-4">
                            <button onclick="saveStateToHistory(); deleteConnection('${conn.id}')" class="w-full bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 rounded-lg py-2 text-xs font-semibold transition flex items-center justify-center gap-2">
                                <i class="fa-solid fa-link-slash"></i> Elimina Linea
                            </button>
                        </div>
                    </div>
                `;
            } else {
                badge.textContent = "Nessuno";
                badge.className = "text-[10px] bg-broadcast-600/50 px-2 py-0.5 rounded font-mono text-slate-300";

                panel.innerHTML = `
                    <div class="text-center py-12 text-slate-500 text-xs">
                        <i class="fa-solid fa-arrow-pointer text-3xl mb-3 block opacity-30"></i>
                        Clicca su un blocco o una linea per modificarne i dettagli.
                    </div>
                `;
            }
        }

        function selectConnectionDirectly(connId) {
            selectedConnectionId = connId;
            selectedNodeId = null;
            render();
        }

        function changeSignalType(connId, typeKey) {
            const conn = connections.find(c => c.id === connId);
            if (!conn) return;
            const preset = SIGNAL_TYPES[typeKey];
            if (preset) {
                conn.signalType = typeKey;
                conn.color = preset.color;
                conn.dash = preset.dash;
                render();
            }
        }

        function changeConnectionColor(connId, colorHex) {
            const conn = connections.find(c => c.id === connId);
            if (!conn) return;
            conn.color = colorHex;
            conn.signalType = 'CUSTOM';
            render();
        }

        function updateNodeProperty(id, prop, val) {
            const node = nodes.find(n => n.id === id);
            if (node) { node[prop] = val; render(); }
        }

        function updatePortProperty(nodeId, type, index, prop, val) {
            const node = nodes.find(n => n.id === nodeId);
            if (node && node[type][index]) { node[type][index][prop] = val; render(); }
        }

        /* Aggiornamenti dal vivo: ridisegnano solo lo schema, senza ricostruire
           il pannello proprietà (che altrimenti riporterebbe lo scorrimento in alto). */
        function refreshDiagramOnly() {
            renderNodes();
            scheduleRenderConnections();
        }

        function updateNodePropertyLive(id, prop, val) {
            const node = nodes.find(n => n.id === id);
            if (!node) return;
            node[prop] = val;
            refreshDiagramOnly();
        }

        function updatePortPropertyLive(nodeId, type, index, prop, val) {
            const node = nodes.find(n => n.id === nodeId);
            if (!node || !Array.isArray(node[type]) || !node[type][index]) return;
            node[type][index][prop] = val;
            refreshDiagramOnly();
        }

        function updateConnectionPropertyLive(id, prop, val) {
            const conn = connections.find(c => c.id === id);
            if (!conn) return;
            conn[prop] = val;
            scheduleRenderConnections();
        }

        function addPort(nodeId, type) {
            const node = nodes.find(n => n.id === nodeId);
            if (!node) return;
            const count = node[type].length + 1;
            const prefix = type === 'inputs' ? 'IN' : 'OUT';
            node[type].push({ id: `${type.slice(0,-1)}-${count}-${Date.now().toString().slice(-4)}`, label: `${prefix} ${count}`, alias: `Porta ${count}` });
            render();
        }

        function duplicatePort(nodeId, type, index) {
            const node = nodes.find(n => n.id === nodeId);
            if (!node || !Array.isArray(node[type]) || !node[type][index]) return;
            saveStateToHistory();
            const src = node[type][index];
            const copy = JSON.parse(JSON.stringify(src));
            copy.id = `${type.slice(0,-1)}-dup-${Date.now().toString().slice(-5)}`;
            copy.label = `${src.label || ''} copia`;
            node[type].splice(index + 1, 0, copy);
            render();
        }

        function removePort(nodeId, type, index) {
            const node = nodes.find(n => n.id === nodeId);
            if (!node) return;
            node[type].splice(index, 1);
            connections = connections.filter(c => {
                const n1 = nodes.find(n => n.id === c.fromNode);
                const n2 = nodes.find(n => n.id === c.toNode);
                const fromIdx = resolvePortIndex(n1, c.fromPort, 'outputs');
                const toIdx = resolvePortIndex(n2, c.toPort, 'inputs');
                return !(
                    (type === 'inputs' && c.toNode === nodeId && toIdx === index) ||
                    (type === 'outputs' && c.fromNode === nodeId && fromIdx === index)
                );
            });
            render();
        }

        /* ===== Preset di colore personalizzati per i cavi ===== */
        let cableColorPresets = [];

        function loadCableColorPresets() {
            try {
                const raw = localStorage.getItem('broadcast_cable_color_presets_v1');
                const arr = raw ? JSON.parse(raw) : [];
                cableColorPresets = Array.isArray(arr)
                    ? arr.filter(h => /^#[0-9a-f]{6}$/i.test(String(h))).slice(0, 16)
                    : [];
            } catch (e) {
                cableColorPresets = [];
            }
        }

        function persistCableColorPresets() {
            try {
                localStorage.setItem('broadcast_cable_color_presets_v1', JSON.stringify(cableColorPresets));
            } catch (e) { }
        }

        function cableColorPresetsMarkup(conn) {
            if (!cableColorPresets.length) {
                return '<div class="text-[10px] text-slate-500 italic">Nessun preset salvato: imposta un colore e premi «Salva colore».</div>';
            }
            const current = String(conn.color || '').toLowerCase();
            return '<div class="flex flex-wrap gap-1.5">' + cableColorPresets.map(hex => {
                const active = (hex.toLowerCase() === current);
                return `<span class="relative inline-flex items-center">
                    <button type="button" onclick="applyCableColorPreset('${conn.id}', '${hex}')" title="Applica ${hex}" class="w-6 h-6 rounded border ${active ? 'border-white ring-2 ring-broadcast-accent' : 'border-broadcast-600/70'} transition" style="background-color:${hex}"></button>
                    <button type="button" onclick="deleteCableColorPreset('${hex}')" title="Rimuovi preset" class="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-broadcast-900 border border-broadcast-600 text-slate-400 hover:text-red-400 text-[8px] leading-none flex items-center justify-center">&times;</button>
                </span>`;
            }).join('') + '</div>';
        }

        function saveCurrentCableColorPreset(connId) {
            const conn = connections.find(c => c.id === connId);
            if (!conn || !conn.color) return;
            const hex = String(conn.color).toLowerCase();
            if (!cableColorPresets.some(h => h.toLowerCase() === hex)) {
                cableColorPresets.unshift(hex);
                if (cableColorPresets.length > 16) cableColorPresets.pop();
                persistCableColorPresets();
            }
            renderPropertiesPanel();
            showToast('Preset colore salvato: ' + hex);
        }

        function applyCableColorPreset(connId, hex) {
            saveStateToHistory();
            changeConnectionColor(connId, hex);
        }

        function deleteCableColorPreset(hex) {
            cableColorPresets = cableColorPresets.filter(h => h.toLowerCase() !== String(hex).toLowerCase());
            persistCableColorPresets();
            renderPropertiesPanel();
            showToast('Preset colore rimosso');
        }

        function deleteNode(id, e) {
            if (e) e.stopPropagation();
            nodes = nodes.filter(n => n.id !== id);
            connections = connections.filter(c => c.fromNode !== id && c.toNode !== id);
            selectedNodeId = null;
            render();
            showToast("Blocco eliminato");
        }

        function updateConnectionProperty(id, prop, val) {
            const conn = connections.find(c => c.id === id);
            if (conn) { conn[prop] = val; render(); }
        }

        function deleteConnection(id) {
            connections = connections.filter(c => c.id !== id);
            selectedConnectionId = null;
            render();
            showToast("Connessione eliminata");
        }

        function saveToLocalStorage() {
            const projectData = { projectTitle, projectSubtitle, nodes, connections, panX, panY, zoomLevel, rackData: (typeof window.bdsRackSnapshot === 'function' ? window.bdsRackSnapshot() : null) };
            localStorage.setItem('broadcast_diagram_autosave', JSON.stringify(projectData));
            recordRecentProject('Modificato');
        }

        function loadFromLocalStorage() {
            try {
                const saved = localStorage.getItem('broadcast_diagram_autosave');
                if (saved) {
                    const parsed = JSON.parse(saved);
                    if (Array.isArray(parsed.nodes) && Array.isArray(parsed.connections)) {
                        if (parsed.projectTitle) {
                            projectTitle = parsed.projectTitle;
                            document.getElementById('project-title-input').value = projectTitle;
                        }
                        if (parsed.projectSubtitle !== undefined) {
                            projectSubtitle = parsed.projectSubtitle;
                            document.getElementById('project-subtitle-input').value = projectSubtitle;
                        }
                        nodes = parsed.nodes;
                        connections = parsed.connections;
                        if (parsed.panX !== undefined) panX = Number(parsed.panX) || 0;
                        if (parsed.panY !== undefined) panY = Number(parsed.panY) || 0;
                        if (parsed.zoomLevel !== undefined) zoomLevel = Number(parsed.zoomLevel) || 1;
                    }
                }
            } catch (e) {
                console.error("Errore caricamento autosave", e);
            }
        }

        function setupAutoSave() {
            setInterval(() => {
                saveToLocalStorage();
            }, 10 * 60 * 1000);
        }

        function exportJSON() {
            const fileName = (projectTitle || 'progetto').toLowerCase().replace(/[^a-z0-9]/g, '_');
            const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({ projectTitle, projectSubtitle, nodes, connections, panX, panY, zoomLevel, rackData: (typeof window.bdsRackSnapshot === 'function' ? window.bdsRackSnapshot() : null) }, null, 2));
            const downloadAnchor = document.createElement('a');
            downloadAnchor.setAttribute("href", dataStr);
            downloadAnchor.setAttribute("download", `${fileName}.json`);
            document.body.appendChild(downloadAnchor);
            downloadAnchor.click();
            downloadAnchor.remove();
            recordRecentProject("Esportato JSON");
            showToast("Progetto esportato in JSON");
        }

        function importJSON(event) {
            const file = event.target.files[0];
            if (!file) return;
            const fileReader = new FileReader();
            fileReader.onload = (e) => {
                try {
                    const parsed = JSON.parse(e.target.result);
                    if (Array.isArray(parsed.nodes) && Array.isArray(parsed.connections)) {
                        saveStateToHistory();
                        if (parsed.projectTitle) {
                            projectTitle = parsed.projectTitle;
                            document.getElementById('project-title-input').value = projectTitle;
                        }
                        if (parsed.projectSubtitle !== undefined) {
                            projectSubtitle = parsed.projectSubtitle;
                            document.getElementById('project-subtitle-input').value = projectSubtitle;
                        }
                        nodes = parsed.nodes;
                        connections = parsed.connections;
                        if (parsed.panX !== undefined) panX = Number(parsed.panX) || 0;
                        if (parsed.panY !== undefined) panY = Number(parsed.panY) || 0;
                        if (parsed.zoomLevel !== undefined) zoomLevel = Number(parsed.zoomLevel) || 1;
                        if (typeof window.bdsRackRestore === 'function') window.bdsRackRestore(parsed.rackData || null);
                        selectedNodeId = null;
                        selectedConnectionId = null;
                        updateTransform();
                        render();
                        recordRecentProject("Importato JSON");
                        showToast("Progetto importato con successo!");
                    } else {
                        showToast("File JSON non valido");
                    }
                } catch (err) {
                    showToast("Errore durante l'importazione");
                }
            };
            fileReader.readAsText(file);
            event.target.value = '';
        }

        function getHeaderHexColor(color) {
            switch (color) {
                case 'accent': return '#00e5ff';
                case 'green': return '#00e676';
                case 'orange': return '#ff6b00';
                case 'purple': return '#ab47bc';
                case 'video': return '#ec4899';
                case 'network': return '#3b82f6';
                default: return '#94a3b8';
            }
        }

        function drawArrowHead2D(ctx, fromX, fromY, toX, toY, color) {
            const angle = Math.atan2(toY - fromY, toX - fromX);
            const headLen = 11;
            const spread = Math.PI / 7;

            ctx.save();
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.moveTo(toX, toY);
            ctx.lineTo(toX - headLen * Math.cos(angle - spread), toY - headLen * Math.sin(angle - spread));
            ctx.lineTo(toX - headLen * 0.72 * Math.cos(angle), toY - headLen * 0.72 * Math.sin(angle));
            ctx.lineTo(toX - headLen * Math.cos(angle + spread), toY - headLen * Math.sin(angle + spread));
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }

        function drawRoundRect2D(ctx, x, y, w, h, r) {
            const radius = Math.min(r, w / 2, h / 2);
            ctx.beginPath();
            ctx.moveTo(x + radius, y);
            ctx.arcTo(x + w, y, x + w, y + h, radius);
            ctx.arcTo(x + w, y + h, x, y + h, radius);
            ctx.arcTo(x, y + h, x, y, radius);
            ctx.arcTo(x, y, x + w, y, radius);
            ctx.closePath();
        }

        /* Testo su più righe dentro il canvas del PDF (rispetta gli a capo). */
        function wrapCanvasText(ctx, text, maxWidth) {
            const out = [];
            String(text == null ? '' : text).split(/\r?\n/).forEach(par => {
                const words = par.split(/\s+/).filter(w => w.length);
                if (!words.length) { out.push(''); return; }
                let line = '';
                words.forEach(w => {
                    const test = line ? line + ' ' + w : w;
                    if (ctx.measureText(test).width > maxWidth && line) {
                        out.push(line);
                        line = w;
                    } else {
                        line = test;
                    }
                });
                if (line) out.push(line);
            });
            return out;
        }

        function renderDiagramSnapshotToCanvas(customPosMap) {
            const nodeMetrics = new Map();
            let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

            if (nodes.length === 0) {
                minX = 0; minY = 0; maxX = 1200; maxY = 800;
            } else {
                nodes.forEach(n => {
                    const cardEl = document.getElementById(`node-element-${n.id}`);
                    const isNote = (n.type === 'NOTE');
                    const hasBoth = (n.inputs && n.inputs.length > 0) && (n.outputs && n.outputs.length > 0);
                    const defaultW = isNote ? 250 : (hasBoth ? 380 : 235);
                    const noteLineCount = isNote ? Math.max(1, String(n.subtitle || '').split(/\r?\n/).reduce((acc, par) => acc + Math.max(1, Math.ceil(par.length / 34)), 0)) : 0;
                    const defaultH = isNote ? Math.max(88, 44 + noteLineCount * 13) : Math.max(115, 62 + Math.max(n.inputs?.length || 0, n.outputs?.length || 0) * 34);

                    const overridePos = customPosMap ? customPosMap.get(n.id) : null;
                    const w = overridePos ? overridePos.w : (cardEl ? cardEl.offsetWidth : defaultW);
                    const h = overridePos ? overridePos.h : (cardEl ? cardEl.offsetHeight : defaultH);
                    const nx = overridePos ? overridePos.x : (Number(n.x) || 0);
                    const ny = overridePos ? overridePos.y : (Number(n.y) || 0);

                    const inOffsets = [];
                    (n.inputs || []).forEach((inp, idx) => {
                        const pinEl = document.getElementById(`port-${n.id}-in-${idx}`);
                        let relY = 74 + idx * 34;
                        if (cardEl && pinEl && zoomLevel > 0) {
                            const cRect = cardEl.getBoundingClientRect();
                            const pRect = pinEl.getBoundingClientRect();
                            if (cRect.height > 0 && pRect.height > 0) {
                                relY = ((pRect.top + pRect.height / 2) - cRect.top) / zoomLevel;
                            }
                        }
                        inOffsets.push(relY);
                    });

                    const outOffsets = [];
                    (n.outputs || []).forEach((outp, idx) => {
                        const pinEl = document.getElementById(`port-${n.id}-out-${idx}`);
                        let relY = 74 + idx * 34;
                        if (cardEl && pinEl && zoomLevel > 0) {
                            const cRect = cardEl.getBoundingClientRect();
                            const pRect = pinEl.getBoundingClientRect();
                            if (cRect.height > 0 && pRect.height > 0) {
                                relY = ((pRect.top + pRect.height / 2) - cRect.top) / zoomLevel;
                            }
                        }
                        outOffsets.push(relY);
                    });

                    nodeMetrics.set(n.id, { x: nx, y: ny, w, h, inOffsets, outOffsets });

                    if (nx < minX) minX = nx;
                    if (ny < minY) minY = ny;
                    if (nx + w > maxX) maxX = nx + w;
                    if (ny + h > maxY) maxY = ny + h;
                });
            }

            const padding = 160;
            const fullWidth = Math.max(1200, Math.ceil((maxX - minX) + padding * 2));
            const fullHeight = Math.max(800, Math.ceil((maxY - minY) + padding * 2));
            const shiftX = -minX + padding;
            const shiftY = -minY + padding;

            const scale = 1.3;
            const offCanvas = document.createElement('canvas');
            offCanvas.width = Math.ceil(fullWidth * scale);
            offCanvas.height = Math.ceil(fullHeight * scale);
            const ctx = offCanvas.getContext('2d');
            ctx.scale(scale, scale);

            ctx.fillStyle = '#0c0f14';
            ctx.fillRect(0, 0, fullWidth, fullHeight);

            ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
            for (let gx = (shiftX % 24); gx < fullWidth; gx += 24) {
                for (let gy = (shiftY % 24); gy < fullHeight; gy += 24) {
                    ctx.fillRect(gx, gy, 1.5, 1.5);
                }
            }

            // Disegna blocchi
            nodes.forEach(n => {
                const m = nodeMetrics.get(n.id);
                if (!m) return;
                const bx = m.x + shiftX;
                const by = m.y + shiftY;
                const bw = m.w;
                const bh = m.h;
                const accentHex = getHeaderHexColor(n.color);
                const isNote = (n.type === 'NOTE');

                ctx.save();
                drawRoundRect2D(ctx, bx, by, bw, bh, 12);
                ctx.fillStyle = '#151921';
                ctx.fill();
                ctx.lineWidth = 1.5;
                ctx.strokeStyle = '#2a3242';
                ctx.stroke();

                const headerH = isNote ? bh : 48;
                ctx.save();
                drawRoundRect2D(ctx, bx, by, bw, headerH, 12);
                ctx.clip();
                ctx.fillStyle = '#1e2430';
                ctx.fillRect(bx, by, bw, headerH);
                ctx.restore();

                ctx.fillStyle = accentHex;
                ctx.fillRect(bx, by + 6, 4, Math.min(headerH - 12, 36));

                if (!isNote) {
                    ctx.strokeStyle = 'rgba(42, 50, 66, 0.8)';
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.moveTo(bx, by + headerH);
                    ctx.lineTo(bx + bw, by + headerH);
                    ctx.stroke();
                }

                ctx.fillStyle = '#f8fafc';
                ctx.font = 'bold 12px Inter, sans-serif';
                ctx.textAlign = 'left';
                ctx.fillText(String(n.title || ''), bx + 14, by + 20);

                let subText = String(n.subtitle || '');
                const hostNode = n.hostNodeId ? nodes.find(hn => hn.id === n.hostNodeId) : null;
                if (hostNode) {
                    subText = `${subText ? subText + ' | ' : ''}Host: ${hostNode.title}`;
                }

                if (isNote) {
                    // Nota libera: testo a capo come nel canvas
                    ctx.save();
                    ctx.beginPath();
                    ctx.rect(bx + 2, by + 2, bw - 4, bh - 4);
                    ctx.clip();
                    ctx.fillStyle = '#e2e8f0';
                    ctx.font = '10px Inter, sans-serif';
                    const noteLines = wrapCanvasText(ctx, subText, bw - 28);
                    noteLines.forEach((line, li) => {
                        ctx.fillText(line, bx + 14, by + 34 + li * 13);
                    });
                    ctx.restore();
                } else {
                    ctx.fillStyle = '#94a3b8';
                    ctx.font = '10px JetBrains Mono, monospace';
                    ctx.fillText(subText, bx + 14, by + 35);
                }

                (n.inputs || []).forEach((inp, idx) => {
                    const py = by + (m.inOffsets[idx] ?? (74 + idx * 34));
                    ctx.beginPath();
                    ctx.arc(bx, py, 5, 0, Math.PI * 2);
                    ctx.fillStyle = '#0c0f14';
                    ctx.fill();
                    ctx.lineWidth = 2;
                    ctx.strokeStyle = '#94a3b8';
                    ctx.stroke();

                    ctx.fillStyle = '#e2e8f0';
                    ctx.font = 'bold 11px JetBrains Mono, monospace';
                    ctx.textAlign = 'left';
                    ctx.fillText(String(inp.label || `IN ${idx + 1}`), bx + 12, py + 3);

                    if (inp.alias) {
                        ctx.fillStyle = '#94a3b8';
                        ctx.font = '9px JetBrains Mono, monospace';
                        ctx.fillText(String(inp.alias), bx + 12, py + 14);
                    }
                });

                (n.outputs || []).forEach((outp, idx) => {
                    const py = by + (m.outOffsets[idx] ?? (74 + idx * 34));
                    ctx.beginPath();
                    ctx.arc(bx + bw, py, 5, 0, Math.PI * 2);
                    ctx.fillStyle = '#0c0f14';
                    ctx.fill();
                    ctx.lineWidth = 2;
                    ctx.strokeStyle = '#94a3b8';
                    ctx.stroke();

                    ctx.fillStyle = '#e2e8f0';
                    ctx.font = 'bold 11px JetBrains Mono, monospace';
                    ctx.textAlign = 'right';
                    ctx.fillText(String(outp.label || `OUT ${idx + 1}`), bx + bw - 12, py + 3);

                    if (outp.alias) {
                        ctx.fillStyle = '#94a3b8';
                        ctx.font = '9px JetBrains Mono, monospace';
                        ctx.fillText(String(outp.alias), bx + bw - 12, py + 14);
                    }
                });

                ctx.restore();
            });

            // Disegna connessioni con Codice Cavo univoco (C-01, C-02...)
            connections.forEach((conn, idx) => {
                const mFrom = nodeMetrics.get(conn.fromNode);
                const mTo = nodeMetrics.get(conn.toNode);
                const fn = nodes.find(n => n.id === conn.fromNode);
                const tn = nodes.find(n => n.id === conn.toNode);
                if (!mFrom || !mTo || !fn || !tn) return;

                const outIdx = resolvePortIndex(fn, conn.fromPort, 'outputs');
                const inIdx = resolvePortIndex(tn, conn.toPort, 'inputs');

                const x1 = mFrom.x + mFrom.w + shiftX;
                const y1 = mFrom.y + (mFrom.outOffsets[outIdx] ?? 74) + shiftY;
                const x2 = mTo.x + shiftX;
                const y2 = mTo.y + (mTo.inOffsets[inIdx] ?? 74) + shiftY;

                const dx = Math.max(45, Math.abs(x2 - x1) * 0.5);
                const cx1 = x1 + dx, cy1 = y1;
                const cx2 = x2 - dx, cy2 = y2;

                const strokeColor = conn.color || '#00e5ff';
                const dash = conn.dash || 'none';
                const arrowStyle = conn.arrow || 'end';

                ctx.save();
                ctx.strokeStyle = strokeColor;
                ctx.lineWidth = 2.8;
                if (dash === '6,4') ctx.setLineDash([6, 4]);
                else if (dash === '2,2') ctx.setLineDash([2, 2]);
                else ctx.setLineDash([]);

                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.bezierCurveTo(cx1, cy1, cx2, cy2, x2, y2);
                ctx.stroke();
                ctx.setLineDash([]);

                if (arrowStyle === 'end' || arrowStyle === 'both') {
                    drawArrowHead2D(ctx, cx2, cy2, x2, y2, strokeColor);
                }
                if (arrowStyle === 'start' || arrowStyle === 'both') {
                    drawArrowHead2D(ctx, cx1, cy1, x1, y1, strokeColor);
                }

                const cableCode = getCableCode(idx, conn);
                const rawLbl = (conn.label && conn.label.trim() !== '') ? conn.label.trim() : '';
                const badgeText = rawLbl ? `${cableCode} · ${rawLbl}` : cableCode;

                const midX = 0.125 * x1 + 0.375 * cx1 + 0.375 * cx2 + 0.125 * x2;
                const midY = 0.125 * y1 + 0.375 * cy1 + 0.375 * cy2 + 0.125 * y2;
                ctx.font = 'bold 10px JetBrains Mono, monospace';
                const tw = ctx.measureText(badgeText).width + 14;
                const th = 18;

                drawRoundRect2D(ctx, midX - tw / 2, midY - th / 2, tw, th, 4);
                ctx.fillStyle = '#0c0f14';
                ctx.fill();
                ctx.lineWidth = 1.2;
                ctx.strokeStyle = strokeColor;
                ctx.stroke();

                ctx.fillStyle = '#ffffff';
                ctx.textAlign = 'center';
                ctx.fillText(badgeText, midX, midY + 3.5);

                ctx.restore();
            });

            return { canvas: offCanvas, fullWidth, fullHeight };
        }

        function addCanvasPageToPdf(doc, snapObj, headerTitle, headerRightText, isFirstPage) {
            if (!isFirstPage) doc.addPage();
            const pageW = doc.internal.pageSize.getWidth();
            const pageH = doc.internal.pageSize.getHeight();

            doc.setFillColor(15, 23, 42);
            doc.rect(0, 0, pageW, 18, 'F');
            doc.setTextColor(0, 229, 255);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(12);
            doc.text(headerTitle, 12, 12);

            doc.setTextColor(160, 170, 190);
            doc.setFontSize(8);
            doc.text(headerRightText, pageW - 12, 12, { align: 'right' });

            const availW = pageW - 20;
            const availH = pageH - 28;
            const ratio = Math.min(availW / snapObj.canvas.width, availH / snapObj.canvas.height);
            const finalW = snapObj.canvas.width * ratio;
            const finalH = snapObj.canvas.height * ratio;
            const offsetX = (pageW - finalW) / 2;

            const imgData = snapObj.canvas.toDataURL('image/jpeg', 0.9);
            doc.addImage(imgData, 'JPEG', offsetX, 22, finalW, finalH);
        }

        async function exportPDF() {
            showToast("Generazione PDF: schema, distinta cavi e armadi rack...");

            selectedNodeId = null;
            selectedConnectionId = null;
            focusedNodeIds.clear();
            render();

            try {
                const originalSnap = renderDiagramSnapshotToCanvas(null);

                const { jsPDF } = window.jspdf;
                const isWide = originalSnap.fullWidth > 1800;
                const doc = new jsPDF({
                    orientation: 'landscape',
                    unit: 'mm',
                    format: isWide ? 'a3' : 'a4'
                });

                const pageW = doc.internal.pageSize.getWidth();
                const pageH = doc.internal.pageSize.getHeight();

                // Pagina 1: Layout Originale con ID Cavi
                addCanvasPageToPdf(doc, originalSnap, `${projectTitle} — Layout Originale`, projectSubtitle, true);

                // Pagina 2: Tabella Cavi & Report Apparati
                doc.addPage();
                doc.setFillColor(15, 23, 42);
                doc.rect(0, 0, pageW, 18, 'F');
                doc.setTextColor(0, 229, 255);
                doc.setFont("helvetica", "bold");
                doc.setFontSize(12);
                doc.text(`${projectTitle} — Distinta Cavi & Apparati`, 12, 12);

                doc.setTextColor(30, 30, 30);
                doc.setFontSize(10);
                doc.text(`Distinta Cavi & Routing (${connections.length})`, 12, 27);

                let y = 34;
                // Intestazione tabella cavi
                doc.setFillColor(235, 240, 248);
                doc.rect(12, y - 4.5, pageW - 24, 6.5, 'F');
                doc.setFont("helvetica", "bold");
                doc.setFontSize(8);
                doc.setTextColor(30, 41, 59);
                doc.text("ID CAVO", 14, y);
                doc.text("ETICHETTA", 34, y);
                doc.text("SORGENTE (USCITA)", 72, y);
                doc.text("DESTINAZIONE (INGRESSO)", 155, y);
                doc.text("SEGNALE", pageW - 35, y);
                y += 6.5;

                connections.forEach((c, idx) => {
                    if (y > pageH - 15) {
                        doc.addPage();
                        y = 20;
                    }
                    const fn = nodes.find(n => n.id === c.fromNode);
                    const tn = nodes.find(n => n.id === c.toNode);

                    const outIdx = resolvePortIndex(fn, c.fromPort, 'outputs');
                    const inIdx = resolvePortIndex(tn, c.toPort, 'inputs');
                    const outPortObj = fn?.outputs?.[outIdx];
                    const inPortObj = tn?.inputs?.[inIdx];

                    const outChName = outPortObj
                        ? `${outPortObj.label || ('OUT ' + (outIdx + 1))}${outPortObj.alias ? ' (' + outPortObj.alias + ')' : ''}`
                        : `OUT ${outIdx + 1}`;
                    const inChName = inPortObj
                        ? `${inPortObj.label || ('IN ' + (inIdx + 1))}${inPortObj.alias ? ' (' + inPortObj.alias + ')' : ''}`
                        : `IN ${inIdx + 1}`;

                    const cableCode = getCableCode(idx, c);

                    if (idx % 2 === 1) {
                        doc.setFillColor(248, 250, 252);
                        doc.rect(12, y - 4, pageW - 24, 6, 'F');
                    }

                    doc.setFont("helvetica", "bold");
                    doc.setFontSize(8);
                    doc.setTextColor(14, 116, 144);
                    doc.text(cableCode, 14, y);

                    doc.setFont("helvetica", "normal");
                    doc.setTextColor(30, 30, 30);
                    doc.text(String(c.label || '-').slice(0, 22), 34, y);
                    doc.text(`${fn?.title || 'Sorgente'} [${outChName}]`.slice(0, 46), 72, y);
                    doc.text(`${tn?.title || 'Destinazione'} [${inChName}]`.slice(0, 46), 155, y);
                    doc.text(String(c.signalType || '-'), pageW - 35, y);
                    y += 6;
                });

                y += 6;
                if (y > pageH - 25) { doc.addPage(); y = 20; }

                doc.setFont("helvetica", "bold");
                doc.setFontSize(10);
                doc.setTextColor(30, 30, 30);
                doc.text(`Apparecchiature Configurate (${nodes.length})`, 12, y);
                y += 7;

                nodes.forEach((n, idx) => {
                    if (y > pageH - 16) { doc.addPage(); y = 20; }
                    doc.setFont("helvetica", "bold");
                    doc.setFontSize(8.5);
                    doc.setTextColor(25, 25, 25);
                    const hostInfo = n.hostNodeId ? ` | Host: ${nodes.find(hn => hn.id === n.hostNodeId)?.title || 'N/D'}` : '';
                    doc.text(`${idx + 1}. ${n.title} (${n.type})`, 12, y);
                    doc.setFont("helvetica", "normal");
                    doc.setFontSize(8);
                    doc.setTextColor(95, 105, 120);
                    doc.text(`Info: ${n.subtitle || 'N/D'} | Ingressi: ${n.inputs?.length || 0} | Uscite: ${n.outputs?.length || 0}${hostInfo}`, 12, y + 4);
                    y += 9.5;
                });

                const hostLinks = nodes.filter(n => n.hostNodeId);
                if (hostLinks.length > 0) {
                    y += 4;
                    if (y > pageH - 20) { doc.addPage(); y = 20; }
                    doc.setFont("helvetica", "bold");
                    doc.setFontSize(10);
                    doc.setTextColor(25, 25, 25);
                    doc.text(`Associazioni Blocchi -> Sistemi Informatici / Host (${hostLinks.length})`, 12, y);
                    y += 7;
                    hostLinks.forEach((blk, aIdx) => {
                        if (y > pageH - 14) { doc.addPage(); y = 20; }
                        const host = nodes.find(n => n.id === blk.hostNodeId);
                        doc.setFont("helvetica", "normal");
                        doc.setFontSize(8.5);
                        doc.setTextColor(40, 40, 40);
                        doc.text(`${aIdx + 1}. "${blk.title}"  ->  Host: ${host ? host.title : 'N/D'}`, 12, y);
                        y += 6;
                    });
                }

                if (typeof window.bdsRackAppendPdf === 'function') {
                    await window.bdsRackAppendPdf(doc, { projectTitle: projectTitle, projectSubtitle: projectSubtitle });
                }

                const fileName = (projectTitle || 'schema').toLowerCase().replace(/[^a-z0-9]/g, '_') + '.pdf';
                doc.save(fileName);
                showToast("PDF esportato con successo!");
            } catch (err) {
                console.error(err);
                showToast("Errore durante la generazione del PDF");
            }
        }

        function showToast(msg) {
            const toast = document.getElementById('toast');
            const toastMsg = document.getElementById('toast-msg');
            toastMsg.textContent = msg;
            toast.classList.remove('translate-y-20', 'opacity-0');
            toast.classList.add('translate-y-0', 'opacity-100');

            setTimeout(() => {
                toast.classList.remove('translate-y-0', 'opacity-100');
                toast.classList.add('translate-y-20', 'opacity-0');
            }, 3000);
        }

        function escapeHtml(str) {
            if (!str) return '';
            return String(str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#039;');
        }
/* Hook del viewer: stato dello schema per la scheda dettagli blocco. */
window.__bdsViewerState = function () {
    return {
        title: projectTitle,
        subtitle: projectSubtitle,
        nodes: nodes,
        connections: connections,
        selectedNodeId: selectedNodeId
    };
};

