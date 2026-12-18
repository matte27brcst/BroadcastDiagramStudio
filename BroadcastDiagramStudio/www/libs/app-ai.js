/* =============================================================================
   Broadcast Diagram Studio — Assistente IA (chat reale con generazione JSON)
   -----------------------------------------------------------------------------
   Il pulsante "Disegna con AI" apre una chat che parla davvero con un modello
   e restituisce il JSON del diagramma, applicabile con un clic.

   Due modalità, stesso file:
     • App desktop (WebView2): la chiamata passa da C# (nessun problema di CORS,
       chiave cifrata con DPAPI nel profilo Windows).
         { cmd:"aiStatus" } / { cmd:"aiConfigure" }
         { cmd:"aiChat", id, messages }
       risposte: { cmd:"aiStatus" , configured, model, baseUrl, local }
                 { cmd:"aiReply"  , id, ok, text, error, model }

     • Browser (file .html aperto in Chrome/Edge, o www/index.html servito):
       fetch diretta all'endpoint OpenAI-compatibile, configurazione salvata in
       localStorage. Funzionano i provider che espongono gli header CORS
       (Gemini, Groq, OpenAI, Ollama locale con OLLAMA_ORIGINS).

   Il prompt di sistema descrive l'app e il formato del progetto: il modello
   risponde con 1-3 righe di spiegazione + un blocco ```json con il progetto
   COMPLETO, che l'utente applica al canvas con un clic.
   ========================================================================== */
(function () {
    'use strict';

    if (window.__bdsAi) return;
    window.__bdsAi = true;

    var host = (window.chrome && window.chrome.webview) ? window.chrome.webview : null;
    var isDesktop = !!host;

    var STORAGE_KEY = 'bds_ai_config';

    var status = { configured: false, model: '', baseUrl: '', local: false, hasKey: false };
    var conversation = [];   /* {role:'user'|'assistant', content} per il contesto */
    var pendingId = null;
    var typingEl = null;
    var busy = false;

    var NODE_TYPES = [
        'SOURCE', 'MICS', 'PLAYERS', 'MIXER', 'PROCESSOR', 'SOUNDCARD', 'WORKSTATION',
        'MATRIX_NODE', 'DISTRIBUTOR', 'SPLITTER', 'AUDIO_CONVERTER', 'AMP', 'ACTIVE_SPEAKERS', 'PASSIVE_SPEAKERS',
        'HEADPHONES', 'CODEC_IP', 'RDS', 'TRANSMITTER_ANALOG',
        'ROUTER', 'ETHERNET_SWITCH', 'MODEM_4G_5G', 'WIFI_AP', 'FIREWALL', 'UPS',
        'CAMERA', 'PTZ', 'VIDEO_MIXER', 'NDI_CODEC', 'VIDEO_ENCODER', 'VIDEO_MATRIX',
        'MONITOR_SCREEN', 'VIDEO_CONVERTER',
        'APP_STREAMER', 'APP_DSP', 'APP_VIRTUAL_MIXER', 'APP_AUTOMATION', 'APP_VIDEO_SUITE',
        'APP_NET_MONITOR', 'NOTE', 'GENERIC'
    ];

    var SIGNAL_HINTS = 'ANALOG (#ff3333), DIGITAL (#00e5ff), MPX (#ffcc00, dash "6,4"), ' +
        'IP_DANTE (#00e676), VIDEO (#ec4899), LAN_DATA (#3b82f6), GPI_GPO (#f97316, dash "2,2"), CUSTOM (#ab47bc)';

    /* Provider proposti nella finestra di configurazione.
       "models" = voci del menu a tendina del modello (si puo sempre scegliere
       "Altro..." e scrivere un ID diverso).
       "browser:false" = non espone gli header CORS, funziona solo nell'app desktop. */
    var PRESETS = [
        {
            name: 'Google Gemini — piano gratuito (AI Studio)',
            baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
            model: 'gemini-3.8-flash',
            models: ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite',
                'gemini-3.1-flash-lite', 'gemma-4-31b-it'],
            keysUrl: 'https://aistudio.google.com/apikey',
            note: 'Chiave gratuita su AI Studio. Tutti i modelli dell\'elenco hanno una riga gratuita ' +
                '(Flash = qualità, Flash-Lite = più veloce, Gemma 4 = senza limiti di piano).',
            browser: true
        },
        {
            name: 'Groq — GPT-OSS / Qwen (veloce, piano gratuito)',
            baseUrl: 'https://api.groq.com/openai/v1',
            model: 'openai/gpt-oss-120b',
            models: ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b',
                'moonshotai/kimi-k2-instruct-0905'],
            keysUrl: 'https://console.groq.com/keys',
            note: 'I vecchi llama-3.1-8b-instant e llama-3.3-70b-versatile non sono più disponibili nei ' +
                'piani gratuiti: si usano openai/gpt-oss-120b (qualità) e gpt-oss-20b (più veloce).',
            browser: true
        },
        {
            name: 'OpenAI — GPT',
            baseUrl: 'https://api.openai.com/v1',
            model: 'gpt-4o-mini',
            models: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4.1', 'gpt-4o'],
            keysUrl: 'https://platform.openai.com/api-keys',
            browser: true
        },
        {
            name: 'Ollama locale — 100% offline, nessuna chiave',
            baseUrl: 'http://localhost:11434/v1',
            model: 'llama3.1',
            models: ['llama3.1', 'llama3.2', 'qwen2.5:7b', 'gemma3:4b', 'mistral', 'deepseek-r1:7b'],
            keysUrl: '',
            browser: true
        },
        {
            name: 'Z.ai — GLM (solo app desktop: blocca il browser)',
            baseUrl: 'https://api.z.ai/api/paas/v4',
            model: 'glm-4.5-flash',
            models: ['glm-4.5-flash', 'glm-4.7-flash', 'glm-4.6', 'glm-4.7', 'glm-5.3-flash', 'glm-5.3'],
            keysUrl: 'https://z.ai/manage-apikey/apikey-list',
            note: 'glm-4.5-flash e glm-4.7-flash sono i modelli con piano gratuito; GLM-4.6/4.7/5.x ' +
                'si pagano a consumo.',
            browser: false
        },
        {
            name: 'Freebuff — DeepSeek free (solo app desktop: blocca il browser)',
            baseUrl: 'https://freebuff.com/api/v1/paid',
            model: 'deepseek-v4.1-flash',
            models: ['deepseek-v4.1-flash', 'deepseek-v4.1-flash-fast', 'deepseek-v4-flash',
                'deepseek-v4-pro', 'deepseek-v3.2'],
            keysUrl: 'https://freebuff.com/account/api',
            note: 'Chiave da Freebuff → Account → Developer API: si usa il credito giornaliero gratuito ' +
                '(Freebucks), nessun pagamento.',
            browser: false
        }
    ];

    /* ------------------------------------------------------------------ */
    /* Prompt di sistema: è qui che il modello impara il formato           */
    /* ------------------------------------------------------------------ */
    function systemPrompt() {
        return [
            'Sei l\'assistente tecnico di "Broadcast Diagram Studio", un editor di schemi a blocchi per impianti radio, TV e studi di trasmissione.',
            'Rispondi SEMPRE in italiano, in modo sintetico e concreto. Non usare altre lingue.',
            '',
            'Quando l\'utente chiede di creare, modificare, correggere o ampliare lo schema, restituisci il progetto COMPLETO aggiornato in un unico blocco ```json preceduto da 1-3 righe di spiegazione.',
            '',
            'Formato del progetto (JSON):',
            '{',
            '  "projectTitle": "titolo breve",',
            '  "projectSubtitle": "sottotitolo",',
            '  "nodes": [',
            '    { "id": "n1", "type": "MIXER", "title": "MIXER REGIA", "subtitle": "Console principale",',
            '      "icon": "fa-solid fa-sliders", "x": 120, "y": 160, "color": "green",',
            '      "inputs": [ { "id": "in-1", "label": "IN 1", "alias": "Playout" } ],',
            '      "outputs": [ { "id": "out-1", "label": "PGM OUT", "alias": "AES/EBU" } ] }',
            '  ],',
            '  "connections": [',
            '    { "id": "c1", "fromNode": "n1", "fromPort": 0, "toNode": "n2", "toPort": 0,',
            '      "label": "PGM", "signalType": "DIGITAL", "color": "#00e5ff", "dash": "none", "arrow": "end" }',
            '  ],',
            '  "panX": 0, "panY": 0, "zoomLevel": 1',
            '}',
            '',
            'Regole obbligatorie:',
            '- "type" deve essere uno di: ' + NODE_TYPES.join(', ') + '.',
            '- "color" del blocco: green, orange, purple, network, video, accent, red, slate.',
            '- "icon": icona Font Awesome 6 solid coerente col tipo (es. "fa-solid fa-broadcast-tower").',
            '- "id" univoci e stabili; "fromPort"/"toPort" sono indici 0-based degli array outputs/inputs del nodo collegato.',
            '- Posiziona i blocchi su una griglia regolare: primo blocco a x=120, y=160, passo orizzontale ~300px, verticale ~160px.',
            '- "signalType" e colore del cavo tra: ' + SIGNAL_HINTS + '.',
            '- Non inventare campi diversi da quelli indicati; non omettere "nodes" o "connections".',
            '- Se l\'utente chiede una modifica, riparti dallo schema attuale e cambia SOLO ciò che serve (mantieni id e posizioni non coinvolti).',
            '- Se la richiesta è ambigua o manca un dato essenziale (per esempio che tipo di impianto), fai 1-2 domande brevi senza produrre JSON.',
            '- Se la richiesta non riguarda lo schema (domande generiche), rispondi normalmente senza JSON.'
        ].join('\n');
    }

    function currentSchemaJson() {
        try {
            /* le variabili dell'app sono `let` globali: si leggono per nome */
            return JSON.stringify({
                projectTitle: projectTitle,
                projectSubtitle: projectSubtitle,
                nodes: nodes,
                connections: connections,
                panX: panX,
                panY: panY,
                zoomLevel: zoomLevel
            }, null, 2);
        } catch (e) {
            return '{}';
        }
    }

    /* ------------------------------------------------------------------ */
    /* Utilità UI                                                          */
    /* ------------------------------------------------------------------ */
    function esc(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
    }

    function addBubble(role, html) {
        var container = document.getElementById('ai-chat-messages');
        if (!container) return null;

        var wrap = document.createElement('div');
        wrap.className = role === 'user'
            ? 'bg-broadcast-600/50 p-2.5 rounded-lg text-slate-100 ml-6'
            : 'bg-broadcast-700/60 p-2.5 rounded-lg border border-broadcast-600/40 text-slate-200 mr-4';
        wrap.innerHTML = '<div class="text-[10px] uppercase tracking-wider mb-1 ' +
            (role === 'user' ? 'text-slate-400' : 'text-broadcast-accent') + '">' +
            (role === 'user' ? 'Tu' : 'IA') + '</div><div class="bds-ai-body"></div>';

        wrap.querySelector('.bds-ai-body').innerHTML = html;
        container.appendChild(wrap);
        container.scrollTop = container.scrollHeight;
        return wrap;
    }

    function addTyping() {
        removeTyping();
        typingEl = addBubble('assistant', '<span class="text-slate-400 italic">sto pensando…</span>');
    }

    function removeTyping() {
        if (typingEl && typingEl.parentElement) typingEl.parentElement.removeChild(typingEl);
        typingEl = null;
    }

    function toast(message) {
        try {
            if (typeof window.showToast === 'function') { window.showToast(message); return; }
        } catch (e) { }
        console.log('[BDS-AI] ' + message);
    }

    /* Estrae il primo blocco JSON valido da una risposta del modello */
    function extractProject(text) {
        if (!text) return null;

        var candidates = [];
        var fenced = /```(?:json)?\s*([\s\S]*?)```/gi;
        var match;
        while ((match = fenced.exec(text)) !== null) candidates.push(match[1]);

        var firstBrace = text.indexOf('{');
        var lastBrace = text.lastIndexOf('}');
        if (firstBrace !== -1 && lastBrace > firstBrace) candidates.push(text.slice(firstBrace, lastBrace + 1));

        for (var i = 0; i < candidates.length; i++) {
            try {
                var parsed = JSON.parse(candidates[i].trim());
                if (parsed && Array.isArray(parsed.nodes) && Array.isArray(parsed.connections)) {
                    return parsed;
                }
            } catch (e) { /* prova il candidato successivo */ }
        }
        return null;
    }

    /* Testo della risposta: spiegazione + riepilogo JSON + pulsante Applica */
    function renderReply(text) {
        var project = extractProject(text);
        var html = '';

        if (project) {
            var explanation = text.replace(/```(?:json)?[\s\S]*?```/gi, '').trim();
            html += '<div class="whitespace-pre-wrap">' + esc(explanation || 'Schema pronto.') + '</div>';
            html += '<div class="mt-2 text-[10px] text-slate-400">JSON ricevuto: ' +
                project.nodes.length + ' blocchi · ' + project.connections.length + ' cavi</div>';

            var buttonId = 'bds-ai-apply-' + Date.now();
            html += '<button id="' + buttonId + '" class="mt-2 w-full px-3 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 ' +
                'text-emerald-300 border border-emerald-500/40 text-xs font-semibold rounded-lg transition flex items-center justify-center gap-1.5">' +
                '<i class="fa-solid fa-wand-magic-sparkles"></i> Applica al diagramma</button>';

            /* il pulsante viene agganciato dopo l'inserimento nel DOM */
            setTimeout(function () {
                var btn = document.getElementById(buttonId);
                if (btn) btn.addEventListener('click', function () { applyProject(project, btn); });
            }, 0);
        } else {
            html = '<div class="whitespace-pre-wrap">' + esc(text) + '</div>';
        }

        addBubble('assistant', html);
    }

    function applyProject(project, button) {
        var applied = false;

        if (typeof window.bdsApplyAiProjectObject === 'function') {
            /* desktop: normalizza e ridisegna */
            applied = !!window.bdsApplyAiProjectObject(project);
        } else if (typeof window.applyAIGeneratedJSONData === 'function') {
            /* browser: usa la funzione già presente nell'app */
            try {
                if (typeof window.saveStateToHistory === 'function') window.saveStateToHistory();
                window.applyAIGeneratedJSONData(project);
                applied = true;
            } catch (e) {
                applied = false;
            }
        }

        if (!applied) {
            toast('JSON non applicabile: struttura non valida');
            return;
        }

        if (button) {
            button.disabled = true;
            button.className = button.className.replace('bg-emerald-500/20', 'bg-broadcast-700');
            button.innerHTML = '<i class="fa-solid fa-check"></i> Applicato';
        }
        toast('Schema applicato al diagramma');
    }

    /* ------------------------------------------------------------------ */
    /* Configurazione (localStorage nel browser)                           */
    /* ------------------------------------------------------------------ */
    function loadConfig() {
        try {
            var raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return null;
            var cfg = JSON.parse(raw);
            if (!cfg || !cfg.baseUrl || !cfg.model) return null;
            return cfg;
        } catch (e) {
            return null;
        }
    }

    function storeConfig(cfg) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
            return true;
        } catch (e) {
            return false;
        }
    }

    function isLocalUrl(url) {
        return /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])/i.test(String(url || ''));
    }

    function refreshStatusFromConfig() {
        var cfg = isDesktop ? null : loadConfig();
        if (!cfg) {
            status = { configured: false, model: '', baseUrl: '', local: false, hasKey: false };
            return;
        }
        status = {
            configured: true,
            model: cfg.model,
            baseUrl: cfg.baseUrl,
            local: isLocalUrl(cfg.baseUrl),
            hasKey: !!cfg.apiKey
        };
    }

    /* ------------------------------------------------------------------ */
    /* Chiamata HTTP diretta (solo browser)                                */
    /* ------------------------------------------------------------------ */
    function describeNetworkError(err) {
        var name = err && err.name ? err.name : '';
        if (name === 'AbortError') return 'Timeout: il provider non ha risposto in tempo.';
        return 'Impossibile raggiungere il provider dal browser (rete o CORS). ' +
            'Se il provider non espone gli header CORS usa l\'app desktop, oppure scegli ' +
            'Gemini, Groq, OpenAI o Ollama locale.';
    }

    function readErrorBody(text, httpStatus) {
        try {
            var parsed = JSON.parse(text);
            var message = (parsed.error && (parsed.error.message || parsed.error.code)) || parsed.message;
            if (message) return message + ' (HTTP ' + httpStatus + ')';
        } catch (e) { }
        return 'HTTP ' + httpStatus + (text ? ' — ' + String(text).slice(0, 240) : '');
    }

    function browserChat(messages, done, overrideCfg) {
        var cfg = overrideCfg || loadConfig();
        if (!cfg) { done({ ok: false, error: 'Configurazione mancante' }); return; }

        var url = String(cfg.baseUrl).replace(/\/+$/, '') + '/chat/completions';
        var headers = { 'Content-Type': 'application/json' };
        if (cfg.apiKey) headers['Authorization'] = 'Bearer ' + cfg.apiKey;

        var controller = (typeof AbortController === 'function') ? new AbortController() : null;
        var timer = controller ? setTimeout(function () { controller.abort(); }, 180000) : null;

        fetch(url, {
            method: 'POST',
            mode: 'cors',
            headers: headers,
            body: JSON.stringify({
                model: cfg.model,
                messages: messages,
                temperature: 0.2,
                stream: false
            }),
            signal: controller ? controller.signal : undefined
        }).then(function (response) {
            return response.text().then(function (text) {
                return { response: response, text: text };
            });
        }).then(function (result) {
            if (timer) clearTimeout(timer);
            if (!result.response.ok) {
                done({ ok: false, error: readErrorBody(result.text, result.response.status) });
                return;
            }
            var data;
            try {
                data = JSON.parse(result.text);
            } catch (e) {
                done({ ok: false, error: 'Risposta non JSON dal provider' });
                return;
            }
            var choice = data && data.choices && data.choices[0];
            var content = choice && ((choice.message && choice.message.content) ||
                (typeof choice.text === 'string' ? choice.text : ''));
            if (typeof content !== 'string' || !content.trim()) {
                done({ ok: false, error: 'Il modello ha risposto a vuoto' });
                return;
            }
            done({ ok: true, text: content, model: data.model || '' });
        }).catch(function (err) {
            if (timer) clearTimeout(timer);
            done({ ok: false, error: describeNetworkError(err) });
        });
    }

    /* ------------------------------------------------------------------ */
    /* Invio                                                              */
    /* ------------------------------------------------------------------ */
    function buildMessages(userText) {
        var messages = [{ role: 'system', content: systemPrompt() }];
        var history = conversation.slice(-6);

        history.forEach(function (entry) {
            messages.push({ role: entry.role, content: entry.content });
        });

        messages.push({
            role: 'user',
            content: 'Richiesta: ' + userText +
                '\n\nSchema attuale del diagramma (JSON):\n```json\n' + currentSchemaJson() + '\n```'
        });

        return messages;
    }

    function handleReply(data) {
        removeTyping();
        busy = false;
        pendingId = null;

        if (!data.ok) {
            addBubble('assistant', '<span class="text-red-300">Errore: ' +
                esc(data.error || 'sconosciuto') + '</span>');
            return;
        }

        conversation.push({ role: 'assistant', content: String(data.text || '') });
        renderReply(String(data.text || ''));
    }

    function sendMessage() {
        var input = document.getElementById('bds-ai-input');
        if (!input) return;

        var text = input.value.trim();
        if (!text) return;

        if (busy) {
            toast('Attendi la risposta in corso');
            return;
        }

        if (!status.configured) {
            addBubble('user', esc(text));
            addBubble('assistant', 'Prima di iniziare configura l\'assistente: provider, modello e chiave API ' +
                '(oppure un modello locale gratuito con Ollama).');
            openConfig();
            return;
        }

        /* i messaggi vanno costruiti PRIMA di aggiungere il testo alla cronologia,
           altrimenti la richiesta comparirebbe due volte */
        var outgoing = buildMessages(text);

        addBubble('user', esc(text));
        conversation.push({ role: 'user', content: text });
        input.value = '';
        addTyping();

        busy = true;

        if (isDesktop) {
            pendingId = 'ai' + Date.now();
            host.postMessage({
                cmd: 'aiChat',
                id: pendingId,
                messages: JSON.stringify(outgoing)
            });
            return;
        }

        browserChat(outgoing, handleReply);
    }

    /* ------------------------------------------------------------------ */
    /* Finestra di configurazione (browser)                                */
    /* ------------------------------------------------------------------ */
    function buildConfigDialog() {
        if (document.getElementById('bds-ai-cfg')) return;

        var cfg = loadConfig() || {};
        var preset = PRESETS[0];

        var overlay = document.createElement('div');
        overlay.id = 'bds-ai-cfg';
        overlay.style.cssText = [
            'position:fixed', 'inset:0', 'background:rgba(3,7,18,.72)', 'backdrop-filter:blur(3px)',
            'z-index:2147483000', 'display:none', 'align-items:center', 'justify-content:center',
            'padding:20px', 'font-family:Inter,system-ui,-apple-system,Segoe UI,sans-serif'
        ].join(';');

        var options = PRESETS.map(function (item, index) {
            return '<option value="' + index + '"' +
                (cfg.baseUrl && cfg.baseUrl === item.baseUrl ? ' selected' : '') +
                '>' + esc(item.name) + '</option>';
        }).join('');

        overlay.innerHTML = [
            '<div style="width:560px;max-width:100%;max-height:92vh;overflow:auto;background:#111a2e;',
            'border:1px solid #2b3a55;border-radius:14px;box-shadow:0 24px 60px rgba(0,0,0,.55);color:#e2e8f0">',
            '  <div style="display:flex;align-items:center;justify-content:space-between;padding:14px 18px;',
            'border-bottom:1px solid #24324b">',
            '    <div style="font-size:13px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#7dd3fc">',
            'Assistente IA</div>',
            '    <button id="bds-ai-cfg-close" style="background:none;border:0;color:#94a3b8;font-size:18px;cursor:pointer">&#10005;</button>',
            '  </div>',
            '  <div style="padding:16px 18px;display:flex;flex-direction:column;gap:12px;font-size:12px">',
            '    <label style="display:block">Provider',
            '      <select id="bds-ai-cfg-preset" style="margin-top:6px;width:100%;padding:9px 10px;border-radius:8px;',
            'background:#0b1424;border:1px solid #24324b;color:#e2e8f0;font-size:12px">' + options + '</select>',
            '    </label>',
            '    <label style="display:block">Indirizzo API (base URL)',
            '      <input id="bds-ai-cfg-url" type="text" spellcheck="false" style="margin-top:6px;width:100%;padding:9px 10px;',
            'border-radius:8px;background:#0b1424;border:1px solid #24324b;color:#e2e8f0;font-family:JetBrains Mono,Consolas,monospace;font-size:12px">',
            '    </label>',
            '    <label style="display:block">Modello',
            '      <select id="bds-ai-cfg-model" style="margin-top:6px;width:100%;padding:9px 10px;border-radius:8px;',
            'background:#0b1424;border:1px solid #24324b;color:#e2e8f0;font-family:JetBrains Mono,Consolas,monospace;font-size:12px"></select>',
            '      <input id="bds-ai-cfg-model-custom" type="text" spellcheck="false" placeholder="ID del modello"',
            ' style="display:none;margin-top:6px;width:100%;padding:9px 10px;border-radius:8px;background:#0b1424;',
            'border:1px solid #24324b;color:#e2e8f0;font-family:JetBrains Mono,Consolas,monospace;font-size:12px">',
            '    </label>',
            '    <label style="display:block">Chiave API',
            '      <div style="display:flex;gap:8px;margin-top:6px">',
            '        <input id="bds-ai-cfg-key" type="password" spellcheck="false" autocomplete="off" placeholder="sk-..."',
            ' style="flex:1;padding:9px 10px;border-radius:8px;background:#0b1424;border:1px solid #24324b;color:#e2e8f0;',
            'font-family:JetBrains Mono,Consolas,monospace;font-size:12px">',
            '        <button id="bds-ai-cfg-show" type="button" style="padding:0 12px;border-radius:8px;background:#1b2740;',
            'border:1px solid #2b3a55;color:#cbd5e1;font-size:11px;cursor:pointer">Mostra</button>',
            '      </div>',
            '    </label>',
            '    <div id="bds-ai-cfg-hint" style="color:#7f8ca3;line-height:1.55;font-size:11px"></div>',
            '    <div id="bds-ai-cfg-result" style="min-height:32px;color:#94a3b8;line-height:1.5;font-size:11px"></div>',
            '  </div>',
            '  <div style="display:flex;gap:8px;justify-content:space-between;padding:14px 18px;border-top:1px solid #24324b">',
            '    <button id="bds-ai-cfg-test" type="button" style="padding:9px 14px;border-radius:9px;background:#1b2740;',
            'border:1px solid #2b3a55;color:#cbd5e1;font-size:12px;font-weight:600;cursor:pointer">Verifica collegamento</button>',
            '    <div style="display:flex;gap:8px">',
            '      <button id="bds-ai-cfg-cancel" type="button" style="padding:9px 16px;border-radius:9px;background:transparent;',
            'border:1px solid #2b3a55;color:#cbd5e1;font-size:12px;cursor:pointer">Annulla</button>',
            '      <button id="bds-ai-cfg-save" type="button" style="padding:9px 18px;border-radius:9px;border:0;',
            'background:linear-gradient(90deg,#38bdf8,#3b82f6);color:#06121f;font-size:12px;font-weight:700;cursor:pointer">Salva</button>',
            '    </div>',
            '  </div>',
            '</div>'
        ].join('');

        document.body.appendChild(overlay);

        var $ = function (id) { return overlay.querySelector('#' + id); };
        var presetEl = $('bds-ai-cfg-preset');
        var urlEl = $('bds-ai-cfg-url');
        var modelEl = $('bds-ai-cfg-model');
        var modelCustomEl = $('bds-ai-cfg-model-custom');
        var keyEl = $('bds-ai-cfg-key');
        var hintEl = $('bds-ai-cfg-hint');
        var resultEl = $('bds-ai-cfg-result');

        var OTHER_MODEL = '__altro__';

        urlEl.value = cfg.baseUrl || preset.baseUrl;
        keyEl.value = cfg.apiKey || '';
        fillModels(preset, cfg.model || preset.model);

        function currentPreset() {
            return PRESETS[Number(presetEl.value)] || PRESETS[0];
        }

        /* Riempie il menu a tendina con i modelli del provider scelto.
           Se il modello salvato non è nell'elenco viene aggiunto in cima. */
        function fillModels(item, selected) {
            var list = (item.models && item.models.length ? item.models : [item.model]).slice();
            var value = String(selected || item.model || '');
            if (value && list.indexOf(value) < 0) list.unshift(value);

            modelEl.innerHTML = list.map(function (id) {
                return '<option value="' + esc(id) + '"' + (id === value ? ' selected' : '') +
                    '>' + esc(id) + '</option>';
            }).join('') + '<option value="' + OTHER_MODEL + '">Altro… (scrivi l\'ID del modello)</option>';

            if (value) modelEl.value = value;
            setCustomVisible(false);
        }

        function setCustomVisible(visible) {
            modelCustomEl.style.display = visible ? 'block' : 'none';
            if (visible) {
                if (!modelCustomEl.value) modelCustomEl.value = '';
                setTimeout(function () { modelCustomEl.focus(); }, 30);
            }
        }

        function selectedModel() {
            if (modelEl.value === OTHER_MODEL) return modelCustomEl.value.trim();
            return String(modelEl.value || '').trim();
        }

        function updateHint() {
            var item = currentPreset();
            var lines = [];
            if (!item.browser) {
                lines.push('<span style="color:#fbbf24">Questo provider blocca le chiamate dal browser: usa l\'app desktop.</span>');
            }
            if (item.keysUrl) {
                lines.push('Chiave API: <a href="' + esc(item.keysUrl) + '" target="_blank" rel="noopener" ' +
                    'style="color:#7dd3fc">' + esc(item.keysUrl) + '</a>');
            }
            if (item.note) {
                lines.push(esc(item.note));
            }
            if (/localhost|127\.0\.0\.1/.test(urlEl.value)) {
                lines.push('Per Ollama avvia il server con <code>OLLAMA_ORIGINS=*</code> (Windows: variabile d\'ambiente) ' +
                    'altrimenti il browser blocca le richieste.');
            }
            lines.push('La chiave resta solo in questo browser (localStorage). Nell\'app desktop è cifrata con DPAPI.');
            hintEl.innerHTML = lines.join('<br>');
        }

        presetEl.addEventListener('change', function () {
            var item = currentPreset();
            urlEl.value = item.baseUrl;
            fillModels(item, item.model);
            modelCustomEl.value = '';
            keyEl.value = '';
            updateHint();
        });

        modelEl.addEventListener('change', function () {
            setCustomVisible(modelEl.value === OTHER_MODEL);
        });

        urlEl.addEventListener('input', updateHint);

        $('bds-ai-cfg-show').addEventListener('click', function () {
            var visible = keyEl.type === 'text';
            keyEl.type = visible ? 'password' : 'text';
            this.textContent = visible ? 'Mostra' : 'Nascondi';
        });

        function close() { overlay.style.display = 'none'; }
        $('bds-ai-cfg-close').addEventListener('click', close);
        $('bds-ai-cfg-cancel').addEventListener('click', close);
        overlay.addEventListener('mousedown', function (e) { if (e.target === overlay) close(); });

        $('bds-ai-cfg-test').addEventListener('click', function () {
            var baseUrl = urlEl.value.trim();
            var model = selectedModel();
            if (!baseUrl || !model) {
                resultEl.innerHTML = '<span style="color:#fca5a5">Indica indirizzo API e modello.</span>';
                return;
            }
            var button = this;
            button.disabled = true;
            resultEl.innerHTML = '<span style="color:#94a3b8">Verifico la connessione…</span>';

            /* prova con i valori correnti, senza salvarli */
            var probe = { baseUrl: baseUrl, model: model, apiKey: keyEl.value.trim() };
            browserChat([{ role: 'user', content: 'Rispondi solo con la parola OK' }], function (reply) {
                button.disabled = false;
                if (reply.ok) {
                    resultEl.innerHTML = '<span style="color:#6ee7b7">Collegamento riuscito ✓ Il modello risponde.</span>';
                } else {
                    resultEl.innerHTML = '<span style="color:#fca5a5">' + esc(reply.error) + '</span>';
                }
            }, probe);
        });

        $('bds-ai-cfg-save').addEventListener('click', function () {
            var baseUrl = urlEl.value.trim();
            var model = selectedModel();
            if (!baseUrl || !model) {
                resultEl.innerHTML = '<span style="color:#fca5a5">Indica indirizzo API e modello.</span>';
                return;
            }
            if (!storeConfig({ baseUrl: baseUrl, model: model, apiKey: keyEl.value.trim() })) {
                resultEl.innerHTML = '<span style="color:#fca5a5">Impossibile salvare la configurazione in questo browser.</span>';
                return;
            }
            refreshStatusFromConfig();
            updateStatusLabel();
            close();
            toast('Assistente IA configurato');
        });

        updateHint();
    }

    /* ------------------------------------------------------------------ */
    /* Stato / configurazione                                              */
    /* ------------------------------------------------------------------ */
    function openConfig() {
        if (isDesktop) {
            host.postMessage({ cmd: 'aiConfigure' });
            return;
        }
        buildConfigDialog();
        var overlay = document.getElementById('bds-ai-cfg');
        if (overlay) overlay.style.display = 'flex';
    }

    function askStatus() {
        if (!isDesktop) {
            refreshStatusFromConfig();
            updateStatusLabel();
            return;
        }
        try { host.postMessage({ cmd: 'aiStatus' }); } catch (e) { }
    }

    function updateStatusLabel() {
        var label = document.getElementById('bds-ai-status');
        if (!label) return;

        if (status.configured) {
            label.textContent = 'IA pronta · ' + (status.model || 'modello') + (status.local ? ' (locale)' : '');
            label.className = 'text-emerald-300';
        } else {
            label.textContent = 'IA non configurata';
            label.className = 'text-amber-300';
        }
    }

    /* ------------------------------------------------------------------ */
    /* Risposte dall'host desktop                                          */
    /* ------------------------------------------------------------------ */
    if (isDesktop) {
        host.addEventListener('message', function (event) {
            var data = event.data;
            if (!data || typeof data !== 'object') return;

            if (data.cmd === 'aiStatus') {
                status.configured = !!data.configured;
                status.model = data.model || '';
                status.baseUrl = data.baseUrl || '';
                status.local = !!data.local;
                updateStatusLabel();
                return;
            }

            if (data.cmd === 'aiReply') {
                if (pendingId && data.id !== pendingId) return;
                handleReply(data);
            }
        });
    } else {
        refreshStatusFromConfig();
    }

    /* ------------------------------------------------------------------ */
    /* Costruzione dell'interfaccia dentro il pannello esistente           */
    /* ------------------------------------------------------------------ */
    function buildUi() {
        var drawer = document.getElementById('ai-chat-drawer');
        var messages = document.getElementById('ai-chat-messages');
        if (!drawer || !messages || document.getElementById('bds-ai-input')) return;

        var style = document.createElement('style');
        style.textContent = [
            /* larghezza massima 27rem ma sempre dentro la finestra: su schermi
               stretti il cassetto non deve finire fuori dall'area visibile */
            /* z-index sopra la schermata home (#adobe-home-screen, z-50): senza
               questo il cassetto resta sotto e i suoi comandi non si cliccano */
            '#ai-chat-drawer { width: min(27rem, calc(100vw - 2rem)) !important;',
            '  max-width: calc(100vw - 2rem) !important; z-index: 70 !important;',
            '  max-height: calc(100vh - 2rem) !important; }',
            '#ai-chat-messages { max-height: min(46vh, 360px) !important; }',
            '#bds-ai-input { resize: none; }',
            /* la finestra di configurazione resta usabile anche su schermi stretti */
            '#bds-ai-cfg > div { max-width: 100% !important; }'
        ].join('\n');
        document.head.appendChild(style);

        /* Il vecchio footer (copia/incolla + Applica al Canvas) va in "modalità manuale" */
        var legacyFooter = drawer.lastElementChild;
        if (legacyFooter && legacyFooter.querySelector('#ai-user-input')) {
            legacyFooter.style.display = 'none';

            var composer = document.createElement('div');
            composer.className = 'p-3 bg-broadcast-900 border-t border-broadcast-600/50 space-y-2';
            composer.innerHTML = [
                '<div class="flex items-center justify-between text-[10px]">',
                '  <span id="bds-ai-status" class="text-slate-400">…</span>',
                '  <button id="bds-ai-config" class="text-broadcast-accent hover:underline font-semibold flex items-center gap-1">',
                '    <i class="fa-solid fa-gear"></i> Configura</button>',
                '</div>',
                '<textarea id="bds-ai-input" rows="3"',
                '  placeholder="Es. Crea uno schema FM: playout, mixer, processore, encoder RDS, trasmettitore"',
                '  class="w-full bg-broadcast-800 border border-broadcast-600 rounded-lg p-2.5 text-xs text-slate-100 focus:outline-none focus:border-broadcast-accent"></textarea>',
                '<div class="flex items-center justify-between">',
                '  <button id="bds-ai-manual" class="text-[10px] text-slate-400 hover:underline">Modalità manuale (incolla JSON)</button>',
                '  <button id="bds-ai-send" class="px-3 py-1.5 bg-gradient-to-r from-broadcast-accent to-blue-500 text-broadcast-900 font-bold text-xs rounded-lg hover:opacity-90 transition flex items-center gap-1.5">',
                '    <i class="fa-solid fa-paper-plane"></i> Invia</button>',
                '</div>'
            ].join('');

            drawer.insertBefore(composer, legacyFooter);

            composer.querySelector('#bds-ai-send').addEventListener('click', sendMessage);
            composer.querySelector('#bds-ai-config').addEventListener('click', openConfig);
            composer.querySelector('#bds-ai-manual').addEventListener('click', function () {
                var visible = legacyFooter.style.display !== 'none';
                legacyFooter.style.display = visible ? 'none' : 'block';
                this.textContent = visible ? 'Modalità manuale (incolla JSON)' : 'Chiudi modalità manuale';
            });

            var input = composer.querySelector('#bds-ai-input');
            input.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                }
            });
        }

        /* Il messaggio di benvenuto del vecchio pannello viene aggiornato */
        var welcome = messages.querySelector('div');
        if (welcome) {
            welcome.innerHTML = 'Ciao! Descrivi l\'impianto che vuoi creare o la modifica da fare ' +
                '(es. <i>"aggiungi un compressore dopo il mixer"</i>): genero il JSON e lo applico al diagramma con un clic.';
        }

        updateStatusLabel();
        askStatus();
    }

    function boot() {
        buildUi();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
    window.addEventListener('load', boot);

    /* API per prove manuali */
    window.bdsAiInfo = function () {
        return {
            desktop: isDesktop,
            status: status,
            pending: pendingId,
            busy: busy,
            exchange: conversation.length
        };
    };
    window.bdsAiSend = sendMessage;
    window.bdsAiExtract = extractProject;
    window.bdsAiConfig = function () { return loadConfig(); };
})();
