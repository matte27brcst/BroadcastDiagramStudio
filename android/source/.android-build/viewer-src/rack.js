/* =============================================================================
   Broadcast Diagram Studio — MODULO ARMADI RACK 19"
   -----------------------------------------------------------------------------
   Vista tecnica "Armadi Rack" integrata nell'editor: impaginazione di apparati
   su unità U (EIA-310-D / IEC 60297), disegno frontale e posteriore, libreria
   apparati, distinta cavi e riferimenti incrociati con lo schema a blocchi
   (blocco collegato, porte, connettori fisici, codice cavo).

   Integrazione non invasiva:
   - inietta da sola CSS, markup della vista e pulsante di cambio vista;
   - usa le variabili globali dell'app (nodes, connections, SIGNAL_TYPES,
     portConnectorGlyph, getCableCode, render, ...) se presenti;
   - espone window.bdsRackSnapshot() / window.bdsRackRestore(data) usati dal
     salvataggio progetto (JSON, recenti, file nativo).
   ========================================================================== */
(function () {
    'use strict';
    if (window.__bdsRackEditorLoaded) return;
    window.__bdsRackEditorLoaded = true;

    var U_PX = 22;              /* altezza di 1U nella tavola               */
    var SLOT_W = 399;           /* larghezza utile tra le due spalle 19"    */
    var U_MM = 44.45;           /* 1U normalizzata                          */
    var STORE_KEY = 'broadcast_racks_state_v1';
    var MAX_U = 48;

    /* ---------------------------------------------------------------------- */
    /* 1. Libreria apparati 19"                                               */
    /* ---------------------------------------------------------------------- */
    var TEMPLATES = [
        { cat: 'Audio & Broadcast', type: 'AUDIO_MATRIX', label: 'Matrice Audio / Router', u: 2, depth: 420, weight: 9,  color: '#22d3ee', style: 'matrix' },
        { cat: 'Audio & Broadcast', type: 'DSP',          label: 'Processore Audio / DSP', u: 1, depth: 320, weight: 5,  color: '#fb923c', style: 'dsp' },
        { cat: 'Audio & Broadcast', type: 'CONVERTER',    label: 'Convertitore A/D – D/A',  u: 1, depth: 280, weight: 4,  color: '#a78bfa', style: 'dsp' },
        { cat: 'Audio & Broadcast', type: 'CODEC_IP',     label: 'Codec IP / STL',          u: 1, depth: 300, weight: 4,  color: '#fbbf24', style: 'codec' },
        { cat: 'Audio & Broadcast', type: 'RDS_ENCODER',  label: 'Encoder RDS',             u: 1, depth: 260, weight: 3,  color: '#fbbf24', style: 'codec' },
        { cat: 'Audio & Broadcast', type: 'AUDIO_DIST',   label: 'Distributore Audio / Video', u: 1, depth: 260, weight: 3, color: '#34d399', style: 'matrix' },
        { cat: 'Audio & Broadcast', type: 'MONITOR_1U',   label: 'Monitor Rack 1U',         u: 1, depth: 400, weight: 7,  color: '#94a3b8', style: 'monitor' },

        { cat: 'RF & Trasmissione', type: 'RF_RX',       label: 'Ricevitore / Tuner RF',    u: 1, depth: 380, weight: 6,  color: '#38bdf8', style: 'rf' },
        { cat: 'RF & Trasmissione', type: 'RF_EXCITER',  label: 'Eccitatore / TX 2U',       u: 2, depth: 520, weight: 15, color: '#60a5fa', style: 'rf' },
        { cat: 'RF & Trasmissione', type: 'RF_SPLITTER', label: 'Splitter / Distributore RF', u: 1, depth: 200, weight: 2, color: '#818cf8', style: 'rf' },

        { cat: 'Calcolo & IT', type: 'SERVER_1U', label: 'Server Rack 1U',          u: 1, depth: 750, weight: 14, color: '#38bdf8', style: 'server' },
        { cat: 'Calcolo & IT', type: 'SERVER_2U', label: 'Server / Storage 2U',     u: 2, depth: 800, weight: 22, color: '#38bdf8', style: 'server' },
        { cat: 'Calcolo & IT', type: 'PC_RACK',   label: 'PC Workstation Rack 4U',  u: 4, depth: 520, weight: 18, color: '#34d399', style: 'pc' },

        { cat: 'Rete & Patch', type: 'SWITCH',       label: 'Switch Ethernet 24p',    u: 1, depth: 340, weight: 5,  color: '#60a5fa', style: 'switch' },
        { cat: 'Rete & Patch', type: 'ROUTER',       label: 'Router / Firewall',      u: 1, depth: 310, weight: 4,  color: '#60a5fa', style: 'switch' },
        { cat: 'Rete & Patch', type: 'VIDEO_ROUTER', label: 'Router Video SDI 2U',    u: 2, depth: 420, weight: 10, color: '#ec4899', style: 'matrix' },
        { cat: 'Rete & Patch', type: 'PATCH_XLR',    label: 'Patch Panel XLR 16p',    u: 1, depth: 120, weight: 2,  color: '#f472b6', style: 'patch_xlr' },
        { cat: 'Rete & Patch', type: 'PATCH_RJ45',   label: 'Patch Panel RJ45 24p',   u: 1, depth: 110, weight: 2,  color: '#818cf8', style: 'patch_rj45' },
        { cat: 'Rete & Patch', type: 'PATCH_BNC',    label: 'Patch Panel BNC 16p',    u: 1, depth: 120, weight: 2,  color: '#ec4899', style: 'patch_bnc' },

        { cat: 'Meccanica & Alimentazione', type: 'PDU',      label: 'PDU Multipresa 19"',      u: 1, depth: 90,  weight: 2,   color: '#f87171', style: 'pdu' },
        { cat: 'Meccanica & Alimentazione', type: 'UPS',      label: 'UPS Rack / Batteria',      u: 2, depth: 620, weight: 26,  color: '#fbbf24', style: 'ups' },
        { cat: 'Meccanica & Alimentazione', type: 'SHELF',    label: 'Ripiano / Mensola 1U',     u: 1, depth: 450, weight: 3,   color: '#94a3b8', style: 'shelf' },
        { cat: 'Meccanica & Alimentazione', type: 'SHELF_2U', label: 'Ripiano Apparati 2U',      u: 2, depth: 500, weight: 4,   color: '#94a3b8', style: 'shelf' },
        { cat: 'Meccanica & Alimentazione', type: 'CABLE_MGR',label: 'Passacavi 1U',             u: 1, depth: 80,  weight: 1,   color: '#64748b', style: 'cable' },
        { cat: 'Meccanica & Alimentazione', type: 'BLANK',    label: 'Pannello Cieco 1U',        u: 1, depth: 15,  weight: 0.5, color: '#475569', style: 'blank' },
        { cat: 'Meccanica & Alimentazione', type: 'GENERIC',  label: 'Apparato Generico 1U',     u: 1, depth: 300, weight: 5,   color: '#94a3b8', style: 'dsp' }
    ];

    var NODE_COLORS = {
        green: '#00e676', orange: '#ff6b00', purple: '#ab47bc', network: '#3b82f6',
        video: '#ec4899', accent: '#00e5ff', red: '#ff1744', slate: '#94a3b8'
    };

    var state = {
        version: 1,
        racks: [],
        notes: [],
        custom: [],
        selectedRackId: null,
        selectedItemId: null,
        selectedNoteId: null,
        face: 'front',
        bottomUp: true
    };

    var drag = null;        /* { kind:'template', tpl } | { kind:'move', rackId, itemId } | { kind:'note' } */
    var dragEndedAt = 0;
    var els = {};
    var rkZoom = 1;         /* zoom del canvas armadi (0.3 - 1.8)      */
    var rackMode = 'select';/* modalità corrente ereditata dalla testata */

    /* ---------------------------------------------------------------------- */
    /* 2. CSS                                                                 */
    /* ---------------------------------------------------------------------- */
    var CSS = `
#bds-rack-view{display:none;flex:1;min-height:0;background:#080d16;color:#cbd5e1;
  font-family:'JetBrains Mono',ui-monospace,monospace;overflow:hidden;
  background-image:linear-gradient(rgba(56,189,248,.055) 1px,transparent 1px),
    linear-gradient(90deg,rgba(56,189,248,.055) 1px,transparent 1px),
    linear-gradient(rgba(56,189,248,.022) 1px,transparent 1px),
    linear-gradient(90deg,rgba(56,189,248,.022) 1px,transparent 1px);
  background-size:110px 110px,110px 110px,22px 22px,22px 22px}
#bds-rack-view.active{display:flex}
#bds-rack-view *{box-sizing:border-box}
.rk-side{width:262px;flex:0 0 262px;display:flex;flex-direction:column;background:#0b1220;border-right:1px solid #1e293b;min-height:0}
.rk-side-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-bottom:1px solid #1e293b;background:#0e1727}
.rk-side-title{font-size:10.5px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:#7dd3fc;display:flex;align-items:center;gap:6px}
.rk-norm{font-size:9px;color:#475569;letter-spacing:.04em}
.rk-search{padding:8px 10px;border-bottom:1px solid #16202f}
.rk-search input{width:100%;background:#080f1c;border:1px solid #24344d;border-radius:6px;color:#e2e8f0;font-size:11px;padding:6px 8px;outline:none;font-family:inherit}
.rk-search input:focus{border-color:#38bdf8;box-shadow:0 0 0 2px rgba(56,189,248,.12)}
.rk-pal{flex:1;overflow-y:auto;padding:8px 10px 16px}
.rk-pal::-webkit-scrollbar,.rk-scroll::-webkit-scrollbar,.rk-insp::-webkit-scrollbar{width:9px;height:9px}
.rk-pal::-webkit-scrollbar-thumb,.rk-scroll::-webkit-scrollbar-thumb,.rk-insp::-webkit-scrollbar-thumb{background:#243449;border-radius:6px}
.rk-pal::-webkit-scrollbar-track,.rk-scroll::-webkit-scrollbar-track,.rk-insp::-webkit-scrollbar-track{background:#0a111d}
.rk-cat{margin:10px 0 5px;font-size:9px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#5f7793;display:flex;justify-content:space-between}
.rk-tpl{display:flex;align-items:center;gap:8px;padding:4px 6px 5px;margin-bottom:4px;border:1px solid #1c2a3d;border-radius:6px;background:#0d1626;cursor:grab;transition:border-color .12s,background .12s}
.rk-tpl:hover{border-color:#38bdf8;background:#112036}
.rk-tpl:active{cursor:grabbing}
.rk-tpl.hidden{display:none}
.rk-tpl-prev{flex:0 0 64px;height:18px;border:1px solid #223047;border-radius:3px;overflow:hidden;background:#070d17}
.rk-tpl-prev svg{display:block;width:100%;height:100%}
.rk-tpl-prev svg.rk-panel{position:static;inset:auto;width:100%;height:100%}
.rk-tpl-body{flex:1;min-width:0;display:flex;flex-direction:column;overflow:hidden}
.rk-tpl-name{font-size:10.5px;color:#dbe4ef;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.25}
.rk-tpl-meta{font-size:9px;color:#5c718a;display:flex;gap:6px;line-height:1.2;margin-top:1px}
.rk-tpl-u{flex:0 0 auto;font-size:9px;font-weight:700;color:#7dd3fc;border:1px solid #23496b;background:rgba(56,189,248,.1);border-radius:4px;padding:1px 4px}
.rk-pal-foot{padding:8px 10px;border-top:1px solid #1e293b;font-size:9.5px;line-height:1.5;color:#52667f;background:#0a111c}

.rk-main{flex:1;min-width:0;display:flex;flex-direction:column}
.rk-toolbar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:7px 12px;background:#0b1220e6;border-bottom:1px solid #1e293b;min-height:42px;flex:0 0 auto}
.rk-btn{display:inline-flex;align-items:center;gap:6px;font-family:inherit;font-size:10.5px;font-weight:600;color:#cbd5e1;background:#111c2d;border:1px solid #24344d;border-radius:6px;padding:5px 9px;cursor:pointer;white-space:nowrap;transition:.12s}
.rk-btn:hover{background:#16243a;border-color:#38bdf8;color:#e2f6ff}
.rk-btn i{font-size:10px}
.rk-btn.primary{background:rgba(56,189,248,.16);border-color:rgba(56,189,248,.55);color:#7dd3fc}
.rk-btn.primary:hover{background:rgba(56,189,248,.26);color:#e0f7ff}
.rk-btn.ghost{background:transparent;border-color:#1e293b;color:#7f94ad}
.rk-btn.danger{background:rgba(239,68,68,.12);border-color:rgba(239,68,68,.45);color:#fca5a5}
.rk-btn.danger:hover{background:rgba(239,68,68,.2);border-color:#ef4444;color:#fecaca}
.rk-btn b{color:#fbbf24;font-weight:700}
.rk-spacer{flex:1}
.rk-hint{font-size:9px;letter-spacing:.08em;text-transform:uppercase;color:#3f5570}
.rk-scroll{flex:1;overflow:auto;min-height:0;padding:20px 20px 40px}
.rk-canvas{position:relative;min-width:100%;min-height:100%}
.rk-rack{position:absolute;left:0;top:0;width:462px;will-change:left,top}
.rk-rack.rk-dragging,.rk-note-card.rk-dragging{opacity:.92;z-index:20;box-shadow:0 16px 34px rgba(0,0,0,.55)}
.rk-head{cursor:grab;user-select:none}
.rk-head:active{cursor:grabbing}
.rk-note-card{position:absolute;z-index:4;min-width:160px;background:#0e1a2a;border:1px solid rgba(251,191,36,.5);border-radius:6px;box-shadow:0 10px 24px rgba(0,0,0,.4);overflow:hidden}
.rk-note-card:hover{border-color:#fbbf24}
.rk-note-head{display:flex;align-items:center;gap:6px;padding:4px 6px;background:#152538;border-bottom:1px solid rgba(251,191,36,.28);color:#fbbf24;font-size:8.5px;font-weight:700;letter-spacing:.09em;cursor:grab;user-select:none}
.rk-note-head:active{cursor:grabbing}
.rk-note-head .grip{color:#7f94ad;font-size:8px}
.rk-note-del{margin-left:auto;border:0;background:transparent;color:#94a3b8;font-size:13px;line-height:1;cursor:pointer;padding:0 2px}
.rk-note-del:hover{color:#f87171}
.rk-note-text{display:block;width:100%;min-height:66px;padding:7px 8px;background:transparent;border:0;outline:none;resize:vertical;color:#e6eef8;font-family:Inter,system-ui,sans-serif;font-size:11.5px;line-height:1.45}
.rk-note-text::placeholder{color:#4f6478}
.rk-tpl-del{flex:0 0 auto;border:1px solid #2a3a50;background:#0b1424;color:#94a3b8;font-size:12px;line-height:1;border-radius:4px;padding:2px 5px;cursor:pointer}
.rk-tpl-del:hover{color:#fca5a5;border-color:#ef4444}
.rk-pal-hint{border:1px dashed #24344d;border-radius:6px;padding:6px 8px;margin:0 0 6px;font-size:9.5px;line-height:1.45;color:#5c718a;background:#080f1c}
.rk-dim{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:9px;color:#5c8fb5;padding:0 2px 5px;letter-spacing:.02em}
.rk-frame{border:1.5px solid #38bdf8;background:#070d18;box-shadow:0 0 0 3px #060b12,0 0 0 4px rgba(56,189,248,.35),0 14px 34px rgba(0,0,0,.45);cursor:pointer}
.rk-frame.selected{border-color:#fbbf24;box-shadow:0 0 0 3px #060b12,0 0 0 4px rgba(251,191,36,.55),0 14px 34px rgba(0,0,0,.5)}
.rk-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;padding:6px 9px;background:#0f1b2c;border-bottom:1.5px solid #38bdf8}
.rk-frame.selected .rk-head{border-bottom-color:#fbbf24}
.rk-name{font-size:11.5px;font-weight:700;color:#f1f5f9;letter-spacing:.02em;line-height:1.25}
.rk-loc{font-size:9px;color:#7dd3fc;opacity:.85;line-height:1.3;margin-top:1px}
.rk-head-stats{text-align:right;font-size:9px;line-height:1.45;white-space:nowrap}
.rk-head-stats .u{color:#fbbf24;font-weight:700}
.rk-head-stats .w{color:#8aa0b8}
.rk-head-stats .over{color:#f87171;font-weight:700}
.rk-body{display:grid;grid-template-columns:30px 1fr 30px;position:relative;background:#060b13}
.rk-rail{background:#0a1524;border-right:1px solid #1b2b41;display:flex;flex-direction:column}
.rk-rail.right{border-right:0;border-left:1px solid #1b2b41}
.rk-rail span{height:${U_PX}px;flex:0 0 ${U_PX}px;display:flex;align-items:center;justify-content:center;font-size:8px;color:#4f6a86;border-bottom:1px dashed #16243a}
.rk-rail span.major{color:#7dd3fc;font-weight:700}
.rk-rail span.maj5{color:#fbbf24;font-weight:700}
.rk-slots{position:relative;background:#060b13;min-width:0}
.rk-grid{position:absolute;inset:0;pointer-events:none;display:flex;flex-direction:column}
.rk-grid i{flex:0 0 ${U_PX}px;height:${U_PX}px;border-bottom:1px dashed rgba(56,189,248,.13)}
.rk-grid i:nth-child(5n){border-bottom-color:rgba(56,189,248,.28)}
.rk-item{position:absolute;left:0;right:0;overflow:hidden;cursor:grab;border-top:1px solid #02060c;border-bottom:1px solid #02060c;background:#0b1320}
.rk-item:hover{outline:1px solid #38bdf8;outline-offset:-1px;z-index:6}
.rk-item.selected{outline:2px solid #fbbf24;outline-offset:-2px;z-index:8;box-shadow:inset 0 0 18px rgba(251,191,36,.16)}
.rk-item:active{cursor:grabbing}
.rk-panel{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none}
.rk-item-tag{position:absolute;left:5px;top:50%;transform:translateY(-50%);max-width:56%;font-size:8.5px;line-height:1.15;font-weight:700;letter-spacing:.02em;color:#e7eef8;background:rgba(5,10,18,.78);border:1px solid rgba(148,163,184,.22);border-radius:2px;padding:1px 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}
.rk-item-badge{position:absolute;right:5px;top:50%;transform:translateY(-50%);display:flex;align-items:center;gap:4px;font-size:7.5px;color:#9fb3c8;background:rgba(5,10,18,.8);border:1px solid rgba(148,163,184,.18);border-radius:2px;padding:1px 3px;pointer-events:none;white-space:nowrap}
.rk-item-badge .lnk{color:#34d399;font-size:7px}
.rk-item-badge .warn{color:#fbbf24;font-size:7px}
.rk-empty-hint{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;color:#4b6b8a;font-size:10.5px;text-align:center;pointer-events:none;padding:0 30px}
.rk-empty-hint i{font-size:20px;color:#33587a}
.rk-board-empty{position:absolute;left:50%;top:90px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;max-width:430px;padding:20px 24px;background:#0b1424;border:1px dashed #24344d;border-radius:8px;color:#5c718a;font-size:10.5px;line-height:1.5;z-index:3}
.rk-board-empty i{font-size:22px;color:#33587a}
.rk-board-empty .rk-board-empty-t{font-size:12px;font-weight:700;color:#a9bbcd;letter-spacing:.02em}
.rk-drop-ghost{position:absolute;left:0;right:0;border:1.5px dashed #22c55e;background:rgba(34,197,94,.16);pointer-events:none;z-index:9}
.rk-drop-ghost.err{border-color:#ef4444;background:rgba(239,68,68,.16)}
.rk-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:4px 9px;background:#0f1b2c;border-top:1.5px solid #38bdf8;font-size:9px;color:#8aa0b8}
.rk-frame.selected .rk-foot{border-top-color:#fbbf24}
.rk-foot .in{color:#34d399}
.rk-foot .ex{color:#fbbf24}

.rk-insp{width:340px;flex:0 0 340px;display:flex;flex-direction:column;background:#0b1220;border-left:1px solid #1e293b;min-height:0}
.rk-insp-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-bottom:1px solid #1e293b;background:#0e1727}
.rk-badge{font-size:8.5px;font-weight:700;letter-spacing:.06em;padding:2px 6px;border-radius:4px;border:1px solid;color:#7dd3fc;background:rgba(56,189,248,.12);border-color:rgba(56,189,248,.4)}
.rk-badge.item{color:#fbbf24;background:rgba(251,191,36,.1);border-color:rgba(251,191,36,.42)}
.rk-insp-body{flex:1;overflow-y:auto;padding:12px}
.rk-sec{margin-bottom:14px}
.rk-sec-title{font-size:9px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#5f7793;margin-bottom:6px;display:flex;align-items:center;justify-content:space-between;gap:6px}
.rk-lab{display:block;font-size:9px;font-weight:600;color:#7f94ad;text-transform:uppercase;letter-spacing:.06em;margin-bottom:3px}
.rk-inp,.rk-sel,.rk-txt{width:100%;background:#080f1c;border:1px solid #24344d;border-radius:5px;color:#e2e8f0;font-size:11px;padding:5px 7px;font-family:inherit;outline:none}
.rk-inp:focus,.rk-sel:focus,.rk-txt:focus{border-color:#38bdf8}
.rk-txt{resize:vertical;min-height:56px;line-height:1.45}
.rk-row2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.rk-row3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px}
.rk-field{margin-bottom:8px}
.rk-link{background:none;border:0;color:#38bdf8;font-size:9.5px;cursor:pointer;font-family:inherit;padding:0;text-decoration:underline;text-underline-offset:2px}
.rk-link:hover{color:#a5f3fc}
.rk-note{font-size:9.5px;color:#5c718a;line-height:1.5}
.rk-empty{font-size:9.5px;color:#4d647c;font-style:italic;padding:4px 0}
.rk-cable{border:1px solid #1b2a3d;border-left:2px solid #334155;border-radius:4px;background:#080f1c;padding:4px 6px;margin-bottom:4px;cursor:pointer;transition:.12s}
.rk-cable:hover{border-color:#38bdf8;border-left-color:#38bdf8;background:#0c1828}
.rk-cable.int{border-left-color:#34d399}
.rk-cable.ext{border-left-color:#fbbf24}
.rk-cable-top{display:flex;align-items:center;justify-content:space-between;gap:6px}
.rk-cable-code{font-size:9.5px;font-weight:700;color:#fbbf24;letter-spacing:.03em}
.rk-cable-sig{font-size:8px;letter-spacing:.03em;text-transform:uppercase}
.rk-cable-path{font-size:9px;color:#a9bbcd;line-height:1.45;margin-top:1px;display:flex;align-items:center;gap:3px;flex-wrap:wrap}
.rk-cable-rack{font-size:8.5px;color:#5c718a;line-height:1.4}
.rk-conn{display:inline-flex;align-items:center;justify-content:center;width:13px;height:13px;vertical-align:-2px;flex:0 0 13px}
.rk-conn svg{width:13px;height:13px}
.rk-conn-dot{display:inline-block;width:5px;height:5px;border-radius:50%;background:#64748b;vertical-align:1px}
.rk-warnbox{border:1px solid rgba(251,191,36,.35);background:rgba(251,191,36,.07);border-radius:5px;padding:6px 7px;font-size:9.5px;color:#fcd34d;line-height:1.5}
.rk-warnbox div+div{margin-top:3px}
.rk-actions{display:flex;gap:6px;margin-top:10px}
.rk-actions .rk-btn{flex:1;justify-content:center}
.rk-pal-zone{border:1px dashed #24344d;border-radius:6px;padding:7px;background:#080f1c}
.rk-okbox{border:1px solid rgba(52,211,153,.32);background:rgba(52,211,153,.07);border-radius:5px;padding:6px 7px;font-size:9.5px;color:#6ee7b7;line-height:1.5}
.rk-stat{display:flex;justify-content:space-between;font-size:9.5px;color:#8aa0b8;border-bottom:1px dashed #17243a;padding:3px 0}
.rk-stat b{color:#e2e8f0;font-weight:600}
.rk-toggle{display:inline-flex;align-items:center;gap:6px;font-size:10px;color:#cbd5e1;cursor:pointer}

.rk-switch{display:inline-flex;align-items:center;background:#0a121f;border:1px solid #24344d;border-radius:7px;padding:2px;margin-right:4px}
.rk-switch button{display:inline-flex;align-items:center;gap:5px;border:0;background:transparent;color:#8296ad;font-family:inherit;font-size:10.5px;font-weight:700;letter-spacing:.01em;padding:4px 8px;border-radius:5px;cursor:pointer;transition:.12s;white-space:nowrap}
.rk-switch button:hover{color:#e2f6ff;background:#142134}
.rk-switch button.active{background:#00e5ff;color:#06121a;box-shadow:0 1px 6px rgba(0,229,255,.3)}
.rk-switch button i{font-size:10px}

/* nota come blocco della palette */
.rk-tpl-note{border-color:rgba(251,191,36,.45);background:rgba(251,191,36,.06)}
.rk-tpl-note:hover{border-color:#fbbf24;background:rgba(251,191,36,.13)}
.rk-tpl-prev-note{display:flex;align-items:center;justify-content:center;color:#fbbf24;font-size:11px}

/* note dimensionali / strutturali visibili sotto l'armadio */
.rk-rack-notes{margin-top:6px;border:1px solid rgba(251,191,36,.32);border-radius:6px;background:rgba(251,191,36,.055);padding:5px 7px}
.rk-rack-notes:focus-within{border-color:rgba(251,191,36,.7);background:rgba(251,191,36,.1)}
.rk-rack-notes-lab{display:flex;align-items:center;gap:5px;font-size:8px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#fbbf24;margin-bottom:2px}
.rk-rack-notes-txt{display:block;width:100%;min-height:30px;padding:0;background:transparent;border:0;outline:none;resize:vertical;color:#e6eef8;font-family:Inter,system-ui,sans-serif;font-size:10px;line-height:1.45}
.rk-rack-notes-txt::placeholder{color:#5b6d84}

/* manina / esplora sul canvas armadi */
.rk-scroll.rk-pan{cursor:grab}
.rk-panning,.rk-panning *{cursor:grabbing !important;user-select:none}
#bds-rack-view.rk-focus .rk-side,#bds-rack-view.rk-focus .rk-insp{display:none}
body.rk-rack-mode #btn-mode-connect,body.rk-rack-mode #btn-top-autolayout{display:none !important}

@media (max-width:1300px){.rk-switch button span{display:none}.rk-hint{display:none}}
@media (max-width:1100px){.rk-insp{width:300px;flex-basis:300px}.rk-side{width:236px;flex-basis:236px}}
@media (max-width:1180px){#bds-rack-view{overflow-x:auto;overflow-y:hidden}.rk-side{flex:0 0 228px}.rk-insp{flex:0 0 300px}.rk-main{min-width:520px}}
`;

    /* ---------------------------------------------------------------------- */
    /* 3. Utility                                                             */
    /* ---------------------------------------------------------------------- */
    function esc(v) {
        return String(v == null ? '' : v)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
    }
    function uid(prefix) {
        return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
    }
    function num(v, fallback) {
        var n = Number(v);
        return isFinite(n) ? n : fallback;
    }
    function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }
    function toast(msg) {
        try { if (typeof window.showToast === 'function') window.showToast(msg); } catch (e) { }
    }
    function round1(v) { return Math.round(v * 10) / 10; }

    /* ---------------------------------------------------------------------- */
    /* 4. Accesso allo schema (variabili e funzioni globali dell'app)          */
    /* ---------------------------------------------------------------------- */
    function schemaNodes() {
        try { return Array.isArray(nodes) ? nodes : []; } catch (e) { return []; }
    }
    function schemaConnections() {
        try { return Array.isArray(connections) ? connections : []; } catch (e) { return []; }
    }
    function schemaNodeById(id) {
        if (!id) return null;
        var list = schemaNodes();
        for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
        return null;
    }
    function signalMeta(key) {
        try { return (typeof SIGNAL_TYPES !== 'undefined' && SIGNAL_TYPES[key]) ? SIGNAL_TYPES[key] : null; }
        catch (e) { return null; }
    }
    function cableCode(idx, conn) {
        try { if (typeof getCableCode === 'function') return getCableCode(idx, conn); } catch (e) { }
        return (conn && conn.cableCode) ? String(conn.cableCode) : ('C-' + String(idx + 1).padStart(2, '0'));
    }
    function portOf(nodeId, dir, idx) {
        var n = schemaNodeById(nodeId);
        if (!n) return null;
        var arr = dir === 'out' ? n.outputs : n.inputs;
        if (!Array.isArray(arr)) return null;
        return arr[idx] || null;
    }
    function connectorKey(port) {
        if (!port || !port.connector) return 'none';
        try {
            if (typeof PORT_CONNECTORS !== 'undefined' && PORT_CONNECTORS[port.connector]) return port.connector;
        } catch (e) { }
        return 'none';
    }
    function connectorColor(key) {
        try {
            if (typeof PORT_CONNECTORS !== 'undefined' && PORT_CONNECTORS[key]) return PORT_CONNECTORS[key].color || '#94a3b8';
        } catch (e) { }
        return '#94a3b8';
    }
    function connectorLabel(key) {
        try {
            if (typeof getPortConnectorLabel === 'function') return getPortConnectorLabel({ connector: key });
        } catch (e) { }
        return key === 'none' ? 'Pallino generico' : key;
    }
    function connectorIcon(key) {
        if (!key || key === 'none') return '<span class="rk-conn-dot"></span>';
        try {
            if (typeof portConnectorGlyph === 'function') {
                var g = portConnectorGlyph(key);
                if (g) return g;
            }
        } catch (e) { }
        return '<span class="rk-conn-dot"></span>';
    }

    /* ---------------------------------------------------------------------- */
    /* 5. Geometria rack                                                      */
    /* ---------------------------------------------------------------------- */
    function usedU(rack) {
        return (rack.items || []).reduce(function (s, it) { return s + (Number(it.u) || 1); }, 0);
    }
    function rackWeight(rack) {
        return (rack.items || []).reduce(function (s, it) { return s + (Number(it.weight) || 0); }, 0);
    }
    /* Due apparati si sovrappongono solo se condividono la stessa facciata:
       "both" occupa fronte e retro, "front"/"rear" una sola. */
    function facesOverlap(a, b) {
        a = a || 'both';
        b = b || 'both';
        if (a === 'both' || b === 'both') return true;
        return a === b;
    }
    function isRangeFree(rack, startU, heightU, ignoreId, face) {
        if (!rack) return false;
        startU = Math.round(num(startU, 1));
        heightU = Math.round(num(heightU, 1));
        face = face || 'both';
        if (startU < 1 || heightU < 1 || (startU + heightU - 1) > rack.totalU) return false;
        var end = startU + heightU - 1;
        return !(rack.items || []).some(function (it) {
            if (ignoreId && it.id === ignoreId) return false;
            if (!facesOverlap(face, it.face || 'both')) return false;
            var itEnd = it.startU + it.u - 1;
            return !(end < it.startU || startU > itEnd);
        });
    }
    function firstFreeU(rack, heightU, face) {
        for (var u = 1; u <= rack.totalU - heightU + 1; u++) {
            if (isRangeFree(rack, u, heightU, null, face)) return u;
        }
        return -1;
    }
    function itemTop(item, rack) {
        return state.bottomUp
            ? (rack.totalU - (item.startU + item.u - 1)) * U_PX
            : (item.startU - 1) * U_PX;
    }
    function rackById(id) {
        for (var i = 0; i < state.racks.length; i++) if (state.racks[i].id === id) return state.racks[i];
        return null;
    }
    function selectedRack() {
        return rackById(state.selectedRackId) || state.racks[0] || null;
    }
    function selectedItem() {
        var r = selectedRack();
        if (!r || !state.selectedItemId) return null;
        for (var i = 0; i < (r.items || []).length; i++) if (r.items[i].id === state.selectedItemId) return r.items[i];
        return null;
    }

    /* ---------------------------------------------------------------------- */
    /* 6. Riferimenti incrociati schema ↔ rack                                */
    /* ---------------------------------------------------------------------- */
    function nodeItemMap() {
        var map = {};
        state.racks.forEach(function (rack) {
            (rack.items || []).forEach(function (item) {
                if (item.linkedNodeId) map[item.linkedNodeId] = { rack: rack, item: item };
            });
        });
        return map;
    }

    function cableRowsForRack(rack) {
        var nodesById = {};
        schemaNodes().forEach(function (n) { nodesById[n.id] = n; });
        var map = nodeItemMap();
        var rows = [];
        schemaConnections().forEach(function (conn, idx) {
            var f = map[conn.fromNode], t = map[conn.toNode];
            if (!f && !t) return;
            var touches = (f && f.rack.id === rack.id) || (t && t.rack.id === rack.id);
            if (!touches) return;
            var fromNode = nodesById[conn.fromNode] || { title: conn.fromNode };
            var toNode = nodesById[conn.toNode] || { title: conn.toNode };
            var fromPort = portOf(conn.fromNode, 'out', conn.fromPort);
            var toPort = portOf(conn.toNode, 'in', conn.toPort);
            var meta = signalMeta(conn.signalType);
            var internal = !!(f && t && f.rack.id === rack.id && t.rack.id === rack.id);
            rows.push({
                idx: idx,
                conn: conn,
                code: cableCode(idx, conn),
                fromNode: fromNode,
                toNode: toNode,
                fromPort: fromPort,
                toPort: toPort,
                fromItem: f ? f.item : null,
                toItem: t ? t.item : null,
                fromRack: f ? f.rack : null,
                toRack: t ? t.rack : null,
                signal: meta ? meta.label : (conn.signalType || 'Segnale'),
                signalColor: meta ? meta.color : '#94a3b8',
                internal: internal
            });
        });
        return rows;
    }

    function cableRowsForNode(nodeId) {
        if (!nodeId) return [];
        var nodesById = {};
        schemaNodes().forEach(function (n) { nodesById[n.id] = n; });
        var rows = [];
        schemaConnections().forEach(function (conn, idx) {
            if (conn.fromNode !== nodeId && conn.toNode !== nodeId) return;
            var meta = signalMeta(conn.signalType);
            var isOut = conn.fromNode === nodeId;
            rows.push({
                idx: idx,
                code: cableCode(idx, conn),
                other: isOut ? (nodesById[conn.toNode] || { title: conn.toNode }) : (nodesById[conn.fromNode] || { title: conn.fromNode }),
                otherId: isOut ? conn.toNode : conn.fromNode,
                direction: isOut ? 'out' : 'in',
                port: isOut ? portOf(conn.fromNode, 'out', conn.fromPort) : portOf(conn.toNode, 'in', conn.toPort),
                otherPort: isOut ? portOf(conn.toNode, 'in', conn.toPort) : portOf(conn.fromNode, 'out', conn.fromPort),
                signal: meta ? meta.label : (conn.signalType || 'Segnale'),
                signalColor: meta ? meta.color : '#94a3b8'
            });
        });
        return rows;
    }

    /* ---------------------------------------------------------------------- */
    /* 7. Disegno tecnico dei pannelli (SVG)                                  */
    /* ---------------------------------------------------------------------- */
    function A(attrs) {
        var s = '';
        for (var k in attrs) {
            if (!Object.prototype.hasOwnProperty.call(attrs, k)) continue;
            if (attrs[k] === null || attrs[k] === undefined) continue;
            s += ' ' + k + '="' + attrs[k] + '"';
        }
        return s;
    }
    function R(x, y, w, h, a) { return '<rect' + A(Object.assign({ x: x, y: y, width: w, height: h }, a || {})) + '/>'; }
    function C(cx, cy, r, a) { return '<circle' + A(Object.assign({ cx: cx, cy: cy, r: r }, a || {})) + '/>'; }
    function LN(x1, y1, x2, y2, a) { return '<line' + A(Object.assign({ x1: x1, y1: y1, x2: x2, y2: y2 }, a || {})) + '/>'; }
    function TX(x, y, text, a) { return '<text' + A(Object.assign({ x: x, y: y, fill: '#64748b', 'font-size': 5, 'font-family': 'monospace', 'text-anchor': 'middle' }, a || {})) + '>' + esc(text) + '</text>'; }

    function ventLines(x, y, w, h, step, color) {
        var out = '', i;
        for (i = 0; i < w; i += step) out += LN(x + i, y, x + i, y + h, { stroke: color, 'stroke-width': 0.8 });
        return out;
    }

    function xlr(cx, cy, r, color, male) {
        var out = C(cx, cy, r, { fill: '#070e18', stroke: color, 'stroke-width': 0.9 });
        out += C(cx, cy, r * 0.72, { fill: 'none', stroke: color, 'stroke-width': 0.35, opacity: 0.5 });
        var pts = [[0, -1], [-0.87, 0.5], [0.87, 0.5]];
        for (var i = 0; i < 3; i++) {
            var px = cx + pts[i][0] * r * 0.42, py = cy + pts[i][1] * r * 0.42;
            out += male
                ? C(px, py, Math.max(0.7, r * 0.16), { fill: color })
                : C(px, py, Math.max(0.8, r * 0.19), { fill: 'none', stroke: color, 'stroke-width': 0.55 });
        }
        return out;
    }
    function bnc(cx, cy, r, color) {
        return C(cx, cy, r, { fill: '#070e18', stroke: color, 'stroke-width': 0.9 }) +
            C(cx, cy, r * 0.55, { fill: 'none', stroke: color, 'stroke-width': 0.55 }) +
            C(cx, cy, Math.max(0.8, r * 0.2), { fill: color });
    }
    function rj45(x, y, w, h, color) {
        return R(x, y, w, h, { rx: 0.8, fill: '#0a1523', stroke: color, 'stroke-width': 0.7 }) +
            R(x + w * 0.25, y + h * 0.18, w * 0.5, h * 0.3, { rx: 0.4, fill: color, opacity: 0.65 });
    }
    function knob(cx, cy, r, color) {
        return C(cx, cy, r, { fill: '#111c2b', stroke: color, 'stroke-width': 0.8 }) +
            LN(cx, cy - r * 0.65, cx, cy - r * 0.15, { stroke: color, 'stroke-width': 0.9 });
    }
    function led(x, y, color) { return C(x, y, 1.5, { fill: color }); }

    function frontBody(item) {
        var h = (item.u || 1) * U_PX, w = SLOT_W, cy = h / 2;
        var style = item.style || 'dsp';
        var col = item.color || '#38bdf8';
        var out = '', i, r0, x, y;

        switch (style) {
            case 'server': {
                var rows = item.u > 1 ? 2 : 1;
                var bayH = item.u > 1 ? 11 : 12;
                var gap = item.u > 1 ? 5 : 0;
                var blockH = rows * bayH + (rows - 1) * gap;
                var y0 = (h - blockH) / 2;
                for (r0 = 0; r0 < rows; r0++) {
                    y = y0 + r0 * (bayH + gap);
                    for (i = 0; i < 5; i++) {
                        x = 22 + i * 48;
                        out += R(x, y, 42, bayH, { rx: 1.2, fill: '#162232', stroke: '#3b4d68', 'stroke-width': 0.7 });
                        out += R(x + 5, y + bayH / 2 - 0.7, 21, 1.4, { rx: 0.7, fill: '#64748b' });
                        out += led(x + 37, y + bayH / 2, '#22c55e');
                    }
                }
                out += ventLines(288, 3, 96, h - 6, 2.4, '#1e2c3f');
                out += led(w - 26, cy, '#38bdf8');
                break;
            }
            case 'switch': {
                var py = item.u > 1 ? [7, h / 2 + 5] : [3, h / 2 + 2.5];
                var ph = item.u > 1 ? 7 : 6;
                for (r0 = 0; r0 < 2; r0++) {
                    for (i = 0; i < 12; i++) {
                        x = 24 + i * 13.4;
                        out += R(x, py[r0], 9.4, ph, { rx: 0.6, fill: '#0a1522', stroke: col, 'stroke-width': 0.6 });
                        out += R(x + 2.6, py[r0] + ph - 2.1, 4.2, 1.3, { fill: col, opacity: 0.55 });
                    }
                }
                x = 24 + 12 * 13.4 + 4;
                out += R(x, py[0], 15, 9, { rx: 1, fill: '#091320', stroke: '#64748b', 'stroke-width': 0.7 });
                out += R(x + 1.5, py[0] + 1.5, 12, 3.2, { fill: '#1e293b' });
                out += R(x, py[1], 15, 9, { rx: 1, fill: '#091320', stroke: '#64748b', 'stroke-width': 0.7 });
                out += led(x + 22, py[0] + 3, '#22c55e');
                out += led(x + 22, py[0] + 6, '#fbbf24');
                out += led(x + 22, py[1] + 3, '#22c55e');
                break;
            }
            case 'patch_xlr': {
                var stepX = (w - 56) / 16, r = Math.min(6.2, h / 2 - 2);
                for (i = 0; i < 16; i++) {
                    x = 28 + stepX * (i + 0.5);
                    out += xlr(x, cy, r, col, false);
                }
                break;
            }
            case 'patch_rj45': {
                var stp = (w - 40) / 24;
                for (i = 0; i < 24; i++) {
                    x = 20 + i * stp;
                    out += rj45(x + 1, cy - 4.6, stp - 3, 9.2, col);
                }
                break;
            }
            case 'patch_bnc': {
                var stb = (w - 56) / 16, rb = Math.min(6, h / 2 - 2);
                for (i = 0; i < 16; i++) {
                    x = 28 + stb * (i + 0.5);
                    out += bnc(x, cy, rb, col);
                }
                break;
            }
            case 'matrix': {
                out += R(20, 5, 92, h - 10, { rx: 1.5, fill: '#061019', stroke: col, 'stroke-width': 0.8 });
                out += TX(66, h / 2 + 1.6, 'MATRIX I/O', { fill: col, 'font-size': 5.5 });
                out += knob(132, h / 2, 6, col);
                for (i = 0; i < 4; i++) out += led(150 + i * 7, h / 2 - 5, i < 2 ? '#22c55e' : '#fbbf24');
                for (i = 0; i < 4; i++) out += R(150 + i * 7, h / 2 + 2, 4, 4, { rx: 0.5, fill: '#0a1522', stroke: '#475569', 'stroke-width': 0.5 });
                for (i = 0; i < 8; i++) out += xlr(196 + i * 20, h / 2 + 5, 5, col, false);
                for (i = 0; i < 4; i++) out += bnc(206 + i * 22, h / 2 - 8, 4.6, '#38bdf8');
                break;
            }
            case 'codec': {
                out += R(20, cy - 8, 78, 16, { rx: 1.5, fill: '#061019', stroke: col, 'stroke-width': 0.8 });
                out += TX(59, cy + 1.6, 'CODEC IP', { fill: col, 'font-size': 5 });
                out += knob(112, cy, 5.5, col);
                for (i = 0; i < 4; i++) out += led(126 + i * 7, cy - 6, i < 3 ? '#22c55e' : '#fbbf24');
                out += rj45(158, cy - 4.5, 15, 9, '#818cf8');
                out += rj45(178, cy - 4.5, 15, 9, '#818cf8');
                out += xlr(212, cy, 6, '#34d399', false);
                out += xlr(232, cy, 6, '#10b981', true);
                out += ventLines(252, 4, 60, h - 8, 2.6, '#1e2c3f');
                break;
            }
            case 'rf': {
                out += R(20, cy - 8, 82, 16, { rx: 1.5, fill: '#061019', stroke: col, 'stroke-width': 0.8 });
                out += TX(61, cy + 1.6, '87.5 MHz', { fill: col, 'font-size': 5.5 });
                for (i = 0; i < 5; i++) {
                    var bh = 3 + i * 2.4;
                    out += R(112 + i * 5, cy + 6 - bh, 3.2, bh, { fill: i < 4 ? '#22c55e' : '#1e293b' });
                }
                out += bnc(152, cy, 6, '#38bdf8');
                out += bnc(170, cy, 6, '#38bdf8');
                out += xlr(196, cy, 6, '#34d399', false);
                out += ventLines(220, 3, 110, h - 6, 2.8, '#1e2c3f');
                out += led(w - 26, cy, '#22c55e');
                break;
            }
            case 'pdu': {
                for (i = 0; i < 8; i++) {
                    x = 22 + i * 42;
                    out += R(x, cy - 5.5, 26, 11, { rx: 1, fill: '#131d2b', stroke: '#64748b', 'stroke-width': 0.7 });
                    out += R(x + 7, cy - 3.2, 4, 6.4, { rx: 0.5, fill: '#070d17' });
                    out += R(x + 14, cy - 3.2, 4, 6.4, { rx: 0.5, fill: '#070d17' });
                }
                out += R(w - 52, cy - 6, 16, 12, { rx: 1, fill: '#131d2b', stroke: '#64748b', 'stroke-width': 0.7 });
                out += R(w - 48, cy - 3, 8, 6, { rx: 0.5, fill: col });
                out += led(w - 26, cy, '#22c55e');
                break;
            }
            case 'ups': {
                out += R(20, cy - 8, 62, 16, { rx: 1.5, fill: '#061019', stroke: col, 'stroke-width': 0.8 });
                out += TX(51, cy + 1.6, 'BATT 96%', { fill: col, 'font-size': 4.6 });
                out += C(100, cy, 7, { fill: '#111c2b', stroke: col, 'stroke-width': 0.8 });
                out += LN(100, cy - 3, 100, cy, { stroke: col, 'stroke-width': 1.1 });
                out += LN(100, cy, 102.5, cy + 2.5, { stroke: col, 'stroke-width': 1.1 });
                for (i = 0; i < 3; i++) out += led(120 + i * 9, cy - 6, ['#22c55e', '#fbbf24', '#38bdf8'][i]);
                out += ventLines(160, 4, 150, h - 8, 3, '#1e2c3f');
                out += R(w - 64, cy - 7, 40, 14, { rx: 1, fill: '#101a27', stroke: '#475569', 'stroke-width': 0.6 });
                out += TX(w - 44, cy + 1.4, 'UPS', { fill: '#94a3b8', 'font-size': 4.6 });
                break;
            }
            case 'pc': {
                for (r0 = 0; r0 < 3; r0++) {
                    y = 8 + r0 * 24;
                    out += R(22, y, 150, 18, { rx: 1.5, fill: '#16202f', stroke: '#3b4d68', 'stroke-width': 0.7 });
                    out += R(32, y + 8, 90, 1.6, { fill: '#64748b' });
                    out += led(164, y + 9, '#22c55e');
                }
                out += C(220, 26, 9, { fill: '#111c2b', stroke: col, 'stroke-width': 1 });
                out += LN(220, 26 - 4, 220, 26, { stroke: col, 'stroke-width': 1.2 });
                for (i = 0; i < 2; i++) out += R(246 + i * 15, 20, 11, 7, { rx: 0.8, fill: '#0a1522', stroke: '#475569', 'stroke-width': 0.6 });
                out += ventLines(212, 44, 150, h - 52, 3, '#1e2c3f');
                out += led(w - 26, 26, '#38bdf8');
                break;
            }
            case 'monitor': {
                out += R(18, 3, w - 36, h - 6, { rx: 1.5, fill: '#0b121c', stroke: '#334155', 'stroke-width': 0.8 });
                out += R(24, 6, w - 48, h - 12, { rx: 0.8, fill: '#04080e', stroke: '#1f2a3a', 'stroke-width': 0.6 });
                out += LN(30, h - 8, w - 30, h - 8, { stroke: '#0e2233', 'stroke-width': 1 });
                out += TX(w / 2, h / 2 + 1.4, 'RACK MONITOR', { fill: '#1f4a63', 'font-size': 4.6 });
                break;
            }
            case 'shelf': {
                out += R(16, 3, w - 32, h - 6, { fill: '#0d1521', stroke: '#334155', 'stroke-width': 0.6 });
                for (i = 16; i < w - 16; i += 7) {
                    out += LN(i, h - 4, i + 10, 4, { stroke: '#2b3a4f', 'stroke-width': 0.6 });
                }
                out += R(16, h - 6, w - 32, 3, { fill: '#1a2433' });
                break;
            }
            case 'blank': {
                out += R(16, 3, w - 32, h - 6, { fill: '#0b1420', stroke: '#243449', 'stroke-width': 0.6 });
                for (y = 6; y < h - 4; y += 5) {
                    for (x = 24; x < w - 22; x += 5) out += C(x, y, 0.7, { fill: '#1b2739' });
                }
                break;
            }
            case 'cable': {
                for (i = 18; i < w - 18; i += 3.4) {
                    var hh = (h - 8) * (0.45 + 0.55 * Math.abs(Math.sin(i * 0.7)));
                    out += LN(i, h - 4, i, h - 4 - hh, { stroke: '#334155', 'stroke-width': 1.4, opacity: 0.9 });
                }
                out += R(16, 2, w - 32, 2, { fill: '#1e293b' });
                out += R(16, h - 4, w - 32, 2, { fill: '#1e293b' });
                break;
            }
            default: { /* dsp */
                out += R(20, cy - 8, 96, 16, { rx: 1.5, fill: '#061019', stroke: col, 'stroke-width': 0.8 });
                out += TX(68, cy + 1.6, 'DSP / AUDIO', { fill: col, 'font-size': 4.8 });
                out += knob(132, cy, 6, col);
                for (i = 0; i < 3; i++) out += led(148 + i * 7, cy - 6, ['#22c55e', '#22c55e', '#fbbf24'][i]);
                out += xlr(182, cy, 6.2, '#34d399', false);
                out += xlr(202, cy, 6.2, '#10b981', true);
                out += ventLines(226, 3, 70, h - 6, 2.6, '#1e2c3f');
                out += R(w - 76, cy - 6, 40, 12, { rx: 1, fill: '#0e1826', stroke: '#334155', 'stroke-width': 0.6 });
                out += TX(w - 56, cy + 1.4, 'AES/EBU', { fill: '#64748b', 'font-size': 4.2 });
            }
        }
        return out;
    }
    function rearBody(item) {
        var h = (item.u || 1) * U_PX, w = SLOT_W, cy = h / 2;
        var style = item.style || 'dsp';
        var col = item.color || '#38bdf8';
        var out = '', i, x;

        out += R(18, 3, 118, h - 6, { rx: 1, fill: '#0d1624', stroke: '#22304a', 'stroke-width': 0.6 });
        out += ventLines(24, 6, 106, h - 12, 3.4, '#2b3a52');

        var fx = w - 148, fr = Math.min(11, h / 2 - 2.5);
        out += C(fx, cy, fr, { fill: '#0a1320', stroke: '#334155', 'stroke-width': 0.8 });
        for (i = 0; i < 3; i++) {
            var ang = (Math.PI * 2 / 3) * i;
            out += '<path d="M' + fx + ' ' + cy + ' q ' + (Math.cos(ang) * fr * 0.9) + ' ' + (Math.sin(ang) * fr * 0.9) + ' ' +
                (Math.cos(ang) * fr * 0.95) + ' ' + (Math.sin(ang) * fr * 0.95) + '" fill="none" stroke="#3f5470" stroke-width="1.6" stroke-linecap="round"/>';
        }
        out += C(fx, cy, fr * 0.22, { fill: '#334155' });

        out += R(w - 68, cy - 7, 26, 14, { rx: 1, fill: '#111a26', stroke: '#64748b', 'stroke-width': 0.8 });
        out += R(w - 62, cy - 3.4, 4, 6.8, { fill: '#070d17' });
        out += R(w - 55, cy - 3.4, 4, 6.8, { fill: '#070d17' });
        out += R(w - 38, cy - 5, 13, 10, { rx: 1, fill: '#111a26', stroke: '#64748b', 'stroke-width': 0.6 });
        out += TX(w - 31.5, cy + 1.2, 'F', { fill: '#64748b', 'font-size': 4 });

        var cxp = 152;
        if (style === 'switch' || style === 'patch_rj45' || style === 'server' || style === 'codec') {
            var count = (style === 'server') ? 4 : (style === 'switch' ? 8 : 6);
            for (i = 0; i < count; i++) out += rj45(cxp + i * 16, cy - 4.5, 13, 9, style === 'server' ? '#64748b' : '#818cf8');
            if (style === 'server') {
                for (i = 0; i < 2; i++) out += R(cxp + count * 16 + 4 + i * 12, cy - 3, 9, 6, { rx: 0.6, fill: '#0a1522', stroke: '#475569', 'stroke-width': 0.6 });
            }
        } else if (style === 'patch_xlr') {
            for (i = 0; i < 8; i++) out += xlr(cxp + i * 20, cy, 5.6, col, true);
        } else if (style === 'matrix' || style === 'rf') {
            for (i = 0; i < 6; i++) out += bnc(cxp + i * 18, cy - 6, 4.6, '#38bdf8');
            for (i = 0; i < 4; i++) out += xlr(cxp + i * 20 + 8, cy + 8, 4.8, '#34d399', i % 2 === 1);
        } else if (style === 'patch_bnc') {
            for (i = 0; i < 8; i++) out += bnc(cxp + i * 20, cy, 5.2, col);
        } else if (style === 'pdu' || style === 'ups') {
            for (i = 0; i < 6; i++) out += R(cxp + i * 20, cy - 5, 15, 10, { rx: 0.8, fill: '#131d2b', stroke: '#64748b', 'stroke-width': 0.6 });
        } else {
            for (i = 0; i < 3; i++) out += xlr(cxp + i * 22, cy + 6, 5.2, '#34d399', i % 2 === 1);
            for (i = 0; i < 3; i++) out += bnc(cxp + i * 22 + 3, cy - 7, 4.4, '#38bdf8');
        }
        out += TX(84, h - 3.4, 'REAR I/O', { fill: '#3f5570', 'font-size': 4.2 });
        return out;
    }

    function panelSvg(item, face, width) {
        var w = width || SLOT_W;
        var h = (item.u || 1) * U_PX;
        var out = R(0, 0, w, h, { fill: face === 'rear' ? '#0a111d' : '#101a29' });
        out += R(0, 0, 15, h, { fill: '#0b1220', stroke: '#26334a', 'stroke-width': 0.7 });
        out += R(w - 15, 0, 15, h, { fill: '#0b1220', stroke: '#26334a', 'stroke-width': 0.7 });
        var ys = h > 30 ? [5, h - 5] : [h / 2];
        for (var i = 0; i < ys.length; i++) {
            out += C(7.5, ys[i], 1.7, { fill: '#070d17', stroke: '#64748b', 'stroke-width': 0.8 });
            out += C(w - 7.5, ys[i], 1.7, { fill: '#070d17', stroke: '#64748b', 'stroke-width': 0.8 });
        }
        out += face === 'rear' ? rearBody(item) : frontBody(item);
        return '<svg class="rk-panel" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true">' + out + '</svg>';
    }

    function templatePreview(tpl) {
        return panelSvg({ style: tpl.style, u: 1, color: tpl.color, type: tpl.type }, 'front', SLOT_W);
    }
    /* ---------------------------------------------------------------------- */
    /* 8. Stato: caricamento, normalizzazione, salvataggio                    */
    /* ---------------------------------------------------------------------- */
    function defaultRack() {
        return {
            id: uid('rack'),
            name: 'RACK-01 — REGIA / APPARATI',
            location: 'Sala Tecnica',
            totalU: 1,
            widthMm: 600,
            depthMm: 800,
            maxLoadKg: 400,
            x: 24,
            y: 24,
            notes: 'Armadio 19" standard. Lasciare 1U libera sopra amplificatori e processori per l\'aerazione.',
            items: []
        };
    }

    function readAutosaveRackData() {
        try {
            var raw = localStorage.getItem('broadcast_diagram_autosave');
            if (!raw) return null;
            var parsed = JSON.parse(raw);
            if (parsed && parsed.rackData && Array.isArray(parsed.rackData.racks)) return parsed.rackData;
        } catch (e) { }
        return null;
    }

    function normalizeState(raw) {
        var out = { version: 1, racks: [], notes: [], custom: [], selectedRackId: null, selectedItemId: null, selectedNoteId: null, face: 'front', bottomUp: true };
        if (!raw || typeof raw !== 'object') return normalizeState({ racks: [] });
        if (!Array.isArray(raw.racks)) raw.racks = [];

        out.face = raw.face === 'rear' ? 'rear' : 'front';
        out.bottomUp = raw.bottomUp !== false;

        raw.racks.forEach(function (r) {
            if (!r || typeof r !== 'object') return;
            var totalU = Math.round(clamp(num(r.totalU, 42), 1, MAX_U));
            var rack = {
                id: String(r.id || uid('rack')),
                name: String(r.name || 'RACK').slice(0, 80),
                location: String(r.location || '').slice(0, 80),
                totalU: totalU,
                widthMm: num(r.widthMm, 600) === 800 ? 800 : 600,
                depthMm: Math.round(clamp(num(r.depthMm, 800), 400, 1400)),
                maxLoadKg: Math.round(clamp(num(r.maxLoadKg, 400), 10, 2000)),
                x: Math.max(0, Math.round(num(r.x, 24 + (out.racks.length % 3) * 500))),
                y: Math.max(0, Math.round(num(r.y, 24 + Math.floor(out.racks.length / 3) * 780))),
                notes: String(r.notes || '').slice(0, 800),
                items: []
            };
            (Array.isArray(r.items) ? r.items : []).forEach(function (it) {
                if (!it || typeof it !== 'object') return;
                var height = Math.round(clamp(num(it.u, 1), 1, 12));
                var start = Math.round(clamp(num(it.startU, 1), 1, totalU));
                if (start + height - 1 > totalU) return;
                var normFace = (it.face === 'front' || it.face === 'rear') ? it.face : 'both';
                if (!isRangeFree(rack, start, height, null, normFace)) return;
                rack.items.push({
                    id: String(it.id || uid('ritem')),
                    type: String(it.type || 'GENERIC'),
                    title: String(it.title || 'APPARATO').slice(0, 90),
                    startU: start,
                    u: height,
                    depth: Math.round(clamp(num(it.depth, 300), 10, 1400)),
                    weight: clamp(num(it.weight, 0), 0, 300),
                    color: /^#[0-9a-f]{6}$/i.test(String(it.color || '')) ? String(it.color) : '#38bdf8',
                    style: String(it.style || 'dsp'),
                    face: (it.face === 'front' || it.face === 'rear') ? it.face : 'both',
                    internal: it.internal === true,
                    linkedNodeId: String(it.linkedNodeId || ''),
                    notes: String(it.notes || '').slice(0, 600)
                });
            });
            out.racks.push(rack);
        });

        out.notes = (Array.isArray(raw.notes) ? raw.notes : []).map(function (n) {
            if (!n || typeof n !== 'object') return null;
            return {
                id: String(n.id || uid('note')),
                x: Math.max(0, Math.round(num(n.x, 48))),
                y: Math.max(0, Math.round(num(n.y, 48))),
                w: Math.round(clamp(num(n.w, 262), 150, 760)),
                text: String(n.text || '').slice(0, 2000)
            };
        }).filter(function (n) { return !!n; });

        out.custom = (Array.isArray(raw.custom) ? raw.custom : []).map(function (tp) {
            if (!tp || typeof tp !== 'object') return null;
            return {
                id: String(tp.id || uid('tpl')),
                custom: true,
                cat: 'Miei personalizzati',
                type: String(tp.type || 'CUSTOM').slice(0, 40),
                label: String(tp.label || 'Apparato personalizzato').slice(0, 80),
                u: Math.round(clamp(num(tp.u, 1), 1, 12)),
                depth: Math.round(clamp(num(tp.depth, 300), 10, 1400)),
                weight: clamp(num(tp.weight, 5), 0, 300),
                color: /^#[0-9a-f]{6}$/i.test(String(tp.color || '')) ? String(tp.color) : '#38bdf8',
                style: String(tp.style || 'dsp')
            };
        }).filter(function (tp) { return !!tp; });

        var wantedRack = String(raw.selectedRackId || '');
        out.selectedRackId = rackIn(out.racks, wantedRack) ? wantedRack : (out.racks.length ? out.racks[0].id : null);
        var rackSel = rackIn(out.racks, out.selectedRackId);
        var wantedItem = String(raw.selectedItemId || '');
        var itemFound = null;
        ((rackSel && rackSel.items) || []).forEach(function (it) { if (it.id === wantedItem) itemFound = it; });
        out.selectedItemId = itemFound ? wantedItem : null;
        return out;
    }

    function rackIn(list, id) {
        for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
        return null;
    }

    function loadState() {
        var parsed = readAutosaveRackData();
        if (!parsed) {
            try {
                var raw = localStorage.getItem(STORE_KEY);
                if (raw) parsed = JSON.parse(raw);
            } catch (e) { }
        }
        state = normalizeState(parsed);
    }

    function saveState() {
        try {
            localStorage.setItem(STORE_KEY, JSON.stringify({
                version: 1, racks: state.racks, notes: state.notes, custom: state.custom,
                selectedRackId: state.selectedRackId, selectedItemId: state.selectedItemId,
                face: state.face, bottomUp: state.bottomUp
            }));
        } catch (e) { }
    }

    window.bdsRackSnapshot = function () {
        try {
            return JSON.parse(JSON.stringify({
                version: 1, racks: state.racks, notes: state.notes, custom: state.custom,
                selectedRackId: state.selectedRackId, selectedItemId: state.selectedItemId,
                face: state.face, bottomUp: state.bottomUp
            }));
        } catch (e) { return null; }
    };

    window.bdsRackRestore = function (data) {
        state = normalizeState(data);
        history.length = 0;
        saveState();
        renderAll();
        return true;
    };

    /* ---------------- Undo dedicato alla vista armadi ---------------- */
    var history = [];

    function pushHistory() {
        try {
            history.push(JSON.stringify({
                version: 1, racks: state.racks, notes: state.notes, custom: state.custom,
                selectedRackId: state.selectedRackId, selectedItemId: state.selectedItemId,
                face: state.face, bottomUp: state.bottomUp
            }));
            if (history.length > 40) history.shift();
        } catch (e) { }
    }

    function undo() {
        if (!history.length) {
            toast('Nessuna azione da annullare nella vista armadi');
            return;
        }
        state = normalizeState(JSON.parse(history.pop()));
        saveState();
        renderAll();
        renderPalette();
        toast('Annullato: ultima azione nella vista armadi');
    }

    window.bdsRackUndo = undo;
    window.bdsRackActive = function () {
        return !!(els.view && els.view.classList.contains('active'));
    };

    /* ---------------------------------------------------------------------- */
    /* 9. Costruzione della vista                                             */
    /* ---------------------------------------------------------------------- */
    function injectStyle() {
        if (document.getElementById('bds-rack-style')) return;
        var st = document.createElement('style');
        st.id = 'bds-rack-style';
        st.textContent = CSS;
        document.head.appendChild(st);
    }

    function buildWorkspace() {
        var host = document.createElement('div');
        host.id = 'bds-rack-view';
        host.innerHTML = `
            <aside class="rk-side">
                <div class="rk-search">
                    <input type="search" id="rk-search" placeholder="Cerca apparato o categoria…" autocomplete="off" spellcheck="false">
                </div>
                <div class="rk-pal" id="rk-palette"></div>
                <div class="rk-pal-foot">Trascina un apparato sulle unità <b style="color:#7dd3fc">U</b> oppure clicca per inserirlo nella prima unità libera.</div>
            </aside>

            <div class="rk-main">
                <div class="rk-toolbar">
                    <button type="button" class="rk-btn primary" data-rk-action="add-rack"><i class="fa-solid fa-plus"></i> Nuovo armadio</button>
                    <button type="button" class="rk-btn" data-rk-action="auto-place" title="Inserisce nel rack selezionato tutti i blocchi dello schema non ancora collocati"><i class="fa-solid fa-wand-magic-sparkles"></i> Auto-disponi da schema</button>
                    <button type="button" class="rk-btn" data-rk-action="add-note" title="Aggiunge un riquadro di testo libero nel canvas"><i class="fa-solid fa-note-sticky"></i> Nota</button>
                    <button type="button" class="rk-btn" data-rk-action="toggle-face"><i class="fa-solid fa-rotate"></i> Vista: <b id="rk-face-label">FRONTALE</b></button>
                    <button type="button" class="rk-btn" data-rk-action="toggle-numbering"><i class="fa-solid fa-arrow-down-up-across-line"></i> <span id="rk-num-label">1U dal basso</span></button>
                    <span class="rk-spacer"></span>
                    <span class="rk-hint" id="rk-global"></span>
                    <button type="button" class="rk-btn ghost" data-rk-action="schema-view"><i class="fa-solid fa-diagram-project"></i> Schema</button>
                </div>
                <div class="rk-scroll" id="rk-scroll">
                    <div class="rk-canvas" id="rk-canvas"></div>
                </div>
            </div>

            <aside class="rk-insp">
                <div class="rk-insp-head">
                    <span class="rk-side-title"><i class="fa-solid fa-compass-drafting"></i> Specifiche &amp; Cablaggio</span>
                    <span class="rk-badge" id="rk-insp-badge">ARMADIO</span>
                </div>
                <div class="rk-insp-body" id="rk-insp-body"></div>
            </aside>`;
        if (els.mainArea && els.mainArea.parentNode) {
            els.mainArea.parentNode.insertBefore(host, els.mainArea.nextSibling);
        } else {
            document.body.appendChild(host);
        }
        els.view = host;
        els.canvas = host.querySelector('#rk-canvas');
        els.palette = host.querySelector('#rk-palette');
        els.inspector = host.querySelector('#rk-insp-body');
        els.badge = host.querySelector('#rk-insp-badge');
        els.scroll = host.querySelector('#rk-scroll');
    }

    function injectSwitcher() {
        var home = document.getElementById('btn-top-home');
        if (!home || document.getElementById('rk-view-switch')) return;
        var actions = home.parentElement;
        if (!actions) return;
        var sw = document.createElement('div');
        sw.className = 'rk-switch';
        sw.id = 'rk-view-switch';
        sw.innerHTML = '<button type="button" id="rk-btn-schema" class="active" title="Schema a blocchi"><i class="fa-solid fa-diagram-project"></i><span>Schema</span></button>' +
            '<button type="button" id="rk-btn-rack" title="Armadi rack 19&quot; e cablaggio"><i class="fa-solid fa-server"></i><span>Armadi Rack</span></button>';
        actions.insertBefore(sw, actions.firstChild);
        sw.querySelector('#rk-btn-schema').addEventListener('click', showSchemaView);
        sw.querySelector('#rk-btn-rack').addEventListener('click', showRackView);
    }

    function syncSwitch() {
        var onRack = els.view && els.view.classList.contains('active');
        var bS = document.getElementById('rk-btn-schema');
        var bR = document.getElementById('rk-btn-rack');
        if (bS) bS.classList.toggle('active', !onRack);
        if (bR) bR.classList.toggle('active', !!onRack);
    }

    function showRackView() {
        if (!els.view) return;
        if (els.mainArea) els.mainArea.style.display = 'none';
        els.view.classList.add('active');
        document.body.classList.add('rk-rack-mode');
        syncSwitch();
        renderAll();
        applyRackMode();
    }

    function showSchemaView() {
        if (!els.view) return;
        els.view.classList.remove('active');
        els.view.classList.remove('rk-focus');
        if (els.scroll) els.scroll.classList.remove('rk-pan', 'rk-panning');
        document.body.classList.remove('rk-rack-mode');
        if (els.mainArea) els.mainArea.style.display = '';
        syncSwitch();
        try {
            if (typeof updateTransform === 'function') updateTransform();
            if (typeof scheduleRenderConnections === 'function') scheduleRenderConnections();
        } catch (e) { }
    }

    window.showRackView = showRackView;
    window.showSchemaView = showSchemaView;

    /* ---------------------------------------------------------------------- */
    /* 10. Palette apparati                                                   */
    /* ---------------------------------------------------------------------- */
    function paletteList() {
        return state.custom.concat(TEMPLATES);
    }

    function renderPalette() {
        var items = paletteList();
        var cats = [];
        items.forEach(function (t) { if (cats.indexOf(t.cat) < 0) cats.push(t.cat); });
        var html = cats.map(function (cat) {
            var rows = items.map(function (t, i) { return { t: t, i: i }; })
                .filter(function (o) { return o.t.cat === cat; })
                .map(function (o) {
                    var del = o.t.custom
                        ? '<button type="button" class="rk-tpl-del" data-rk-action="delete-custom" data-custom="' + esc(o.t.id) + '" title="Elimina modello personalizzato">×</button>'
                        : '';
                    return '<div class="rk-tpl" draggable="true" data-rk-action="add-template" data-idx="' + o.i + '" ' +
                        'title="' + esc(o.t.label + ' · ' + o.t.u + 'U') + '" ' +
                        'data-search="' + esc((o.t.label + ' ' + o.t.cat + ' ' + o.t.type).toLowerCase()) + '">' +
                        '<span class="rk-tpl-prev">' + templatePreview(o.t) + '</span>' +
                        '<span class="rk-tpl-body"><span class="rk-tpl-name">' + esc(o.t.label) + '</span>' +
                        '<span class="rk-tpl-meta"><i class="fa-solid fa-box" style="font-size:8px"></i> ' + o.t.u + 'U · ' + o.t.depth + ' mm · ' + o.t.weight + ' kg</span></span>' +
                        '<span class="rk-tpl-u">' + o.t.u + 'U</span>' + del + '</div>';
                }).join('');
            return '<div class="rk-cat-group" data-cat="' + esc(cat) + '"><div class="rk-cat"><span>' + esc(cat) + '</span><span>' + (items.filter(function (t) { return t.cat === cat; }).length) + '</span></div>' + rows + '</div>';
        }).join('');
        if (!state.custom.length) {
            html = '<div class="rk-pal-hint"><b>Miei personalizzati</b><br>Nessun modello salvato: seleziona un apparato nel rack e usa “Salva come modello”.</div>' + html;
        }
        var noteCard = '<div class="rk-cat"><span>Annotazioni</span><span>1</span></div>' +
            '<div class="rk-tpl rk-tpl-note" draggable="true" data-rk-note-tpl="1" data-rk-action="add-note" ' +
            'title="Nota libera: trascinala sul canvas per posizionarla, oppure clicca per aggiungerla al centro">' +
            '<span class="rk-tpl-prev rk-tpl-prev-note"><i class="fa-solid fa-note-sticky"></i></span>' +
            '<span class="rk-tpl-body"><span class="rk-tpl-name">Nota / testo libero</span>' +
            '<span class="rk-tpl-meta">blocco trascinabile sul canvas</span></span>' +
            '<span class="rk-tpl-u" style="color:#fbbf24;border-color:#7c5a12;background:rgba(251,191,36,.1)">NOTA</span></div>';
        els.palette.innerHTML = noteCard + html;
    }

    function filterPalette(q) {
        q = (q || '').trim().toLowerCase();
        var groups = els.palette.querySelectorAll('.rk-cat-group');
        Array.prototype.forEach.call(groups, function (group) {
            var visible = 0;
            Array.prototype.forEach.call(group.querySelectorAll('.rk-tpl'), function (card) {
                var hit = !q || (card.dataset.search || '').indexOf(q) >= 0;
                card.classList.toggle('hidden', !hit);
                if (hit) visible++;
            });
            group.style.display = visible ? '' : 'none';
        });
    }

    /* ---------------------------------------------------------------------- */
    /* 11. Disegno armadi                                                     */
    /* ---------------------------------------------------------------------- */
    function railHtml(rack) {
        var spans = '';
        for (var i = 0; i < rack.totalU; i++) {
            var u = state.bottomUp ? rack.totalU - i : i + 1;
            var cls = (u % 5 === 0) ? 'maj5' : (u % 2 === 0 ? 'major' : '');
            spans += '<span class="' + cls + '">' + String(u).padStart(2, '0') + '</span>';
        }
        return spans;
    }

    function itemHtml(item, rack) {
        var top = itemTop(item, rack);
        var h = item.u * U_PX;
        var isSel = item.id === state.selectedItemId && rack.id === state.selectedRackId;
        var node = item.linkedNodeId ? schemaNodeById(item.linkedNodeId) : null;
        var cables = item.linkedNodeId ? cableRowsForNode(item.linkedNodeId) : [];
        var depthWarn = Number(item.depth) > Number(rack.depthMm);
        var tip = item.title + ' · ' + item.u + 'U' + (node ? ' · schema: ' + node.title : ' · non collegato') + (cables.length ? ' · ' + cables.length + ' cavi' : '') + (depthWarn ? ' · profondità oltre l\'armadio' : '');
        return '<div class="rk-item' + (isSel ? ' selected' : '') + '" draggable="true" data-rk-item="' + esc(item.id) + '" data-rk-rack="' + esc(rack.id) + '" ' +
            'style="top:' + top + 'px;height:' + h + 'px;border-left:3px solid ' + (item.color || '#38bdf8') + '" title="' + esc(tip) + '">' +
            panelSvg(item, state.face) +
            '<span class="rk-item-tag">' + esc(item.title) + '</span>' +
            '<span class="rk-item-badge">' +
            (depthWarn ? '<i class="fa-solid fa-triangle-exclamation warn"></i>' : '') +
            (node ? '<i class="fa-solid fa-link lnk"></i>' : '') +
            'U' + item.startU + (item.u > 1 ? '–' + (item.startU + item.u - 1) : '') +
            '</span></div>';
    }

    function rackHtml(rack) {
        var used = usedU(rack), weight = rackWeight(rack);
        var rows = cableRowsForRack(rack);
        var internal = rows.filter(function (r) { return r.internal; }).length;
        var external = rows.length - internal;
        var isSel = rack.id === state.selectedRackId;
        var overWeight = weight > Number(rack.maxLoadKg || 0);
        var heightMm = Math.round(rack.totalU * U_MM);
        var visibleItems = (rack.items || []).filter(function (it) {
            if (it.internal) return false;
            return !it.face || it.face === 'both' || it.face === state.face;
        });
        var internalItems = (rack.items || []).filter(function (it) { return it.internal; }).length;
        var itemsHtml = visibleItems.map(function (it) { return itemHtml(it, rack); }).join('');
        var emptyHint = visibleItems.length ? '' : (rack.items || []).length ?
            '<div class="rk-empty-hint"><i class="fa-solid fa-box"></i><div>Nessun apparato visibile su questa facciata<br>gli apparati sono montati sul lato opposto o sono interni</div></div>' :
            '<div class="rk-empty-hint"><i class="fa-solid fa-server"></i><div>Armadio vuoto<br>trascina un apparato dalla libreria<br>o usa “Auto-disponi da schema”</div></div>';
        var grid = '';
        for (var i = 0; i < rack.totalU; i++) grid += '<i></i>';
        return '<figure class="rk-rack" data-rk-rack-wrap="' + esc(rack.id) + '" style="left:' + num(rack.x, 24) + 'px;top:' + num(rack.y, 24) + 'px">' +
            '<div class="rk-dim"><span>L ' + rack.widthMm + ' mm · P ' + rack.depthMm + ' mm</span><span>H ' + heightMm + ' mm · ' + rack.totalU + 'U · 1U = 44,45 mm</span></div>' +
            '<div class="rk-frame' + (isSel ? ' selected' : '') + '" data-rk-rack="' + esc(rack.id) + '">' +
            '<div class="rk-head"><div style="min-width:0"><div class="rk-name">' + esc(rack.name) + '</div>' +
            '<div class="rk-loc">' + esc(rack.location || 'Sala apparati') + ' · vista ' + (state.face === 'rear' ? 'POSTERIORE' : 'FRONTALE') + '</div></div>' +
            '<div class="rk-head-stats"><div class="u">' + used + '/' + rack.totalU + 'U</div>' +
            '<div class="w' + (overWeight ? ' over' : '') + '">' + round1(weight) + ' / ' + rack.maxLoadKg + ' kg</div></div></div>' +
            '<div class="rk-body" style="height:' + (rack.totalU * U_PX) + 'px">' +
            '<div class="rk-rail">' + railHtml(rack) + '</div>' +
            '<div class="rk-slots" data-rk-slots="' + esc(rack.id) + '">' +
            '<div class="rk-grid">' + grid + '</div>' + itemsHtml + emptyHint + '</div>' +
            '<div class="rk-rail right">' + railHtml(rack) + '</div>' +
            '</div>' +
            '<div class="rk-foot"><span class="in"><i class="fa-solid fa-arrows-left-right-to-line"></i> Interne: ' + internal + '</span>' +
            (internalItems ? '<span style="color:#a5b4fc"><i class="fa-solid fa-box"></i> Interni: ' + internalItems + '</span>' : '') +
            '<span class="ex"><i class="fa-solid fa-up-right-from-square"></i> Esterne: ' + external + '</span></div>' +
            '</div>' +
            '<div class="rk-rack-notes"><div class="rk-rack-notes-lab"><i class="fa-solid fa-note-sticky"></i> Note</div>' +
            '<textarea class="rk-rack-notes-txt" rows="3" data-rk-scope="rack" data-rk-prop="notes" data-rk-id="' + esc(rack.id) + '" ' +
            'placeholder="Misure, ingombri, fissaggi, ventilazione… (vai a capo liberamente)">' + esc(rack.notes) + '</textarea></div>' +
            '</figure>';
    }

    function findNote(id) {
        for (var i = 0; i < state.notes.length; i++) if (state.notes[i].id === id) return state.notes[i];
        return null;
    }

    function noteHtml(n) {
        return '<div class="rk-note-card" data-rk-note="' + esc(n.id) + '" style="left:' + num(n.x, 48) + 'px;top:' + num(n.y, 48) + 'px;width:' + num(n.w, 262) + 'px">' +
            '<div class="rk-note-head"><i class="fa-solid fa-grip-lines grip"></i><span>NOTA</span>' +
            '<button type="button" class="rk-note-del" data-rk-action="delete-note" data-note="' + esc(n.id) + '" title="Elimina nota">×</button></div>' +
            '<textarea class="rk-note-text" data-rk-note-text="' + esc(n.id) + '" placeholder="Scrivi una nota tecnica…">' + esc(n.text) + '</textarea></div>';
    }

    function boardExtents() {
        var maxX = 0, maxY = 0;
        state.racks.forEach(function (r) {
            maxX = Math.max(maxX, num(r.x, 24) + 462);
            maxY = Math.max(maxY, num(r.y, 24) + r.totalU * U_PX + 210);
        });
        state.notes.forEach(function (n) {
            maxX = Math.max(maxX, num(n.x, 48) + num(n.w, 262));
            maxY = Math.max(maxY, num(n.y, 48) + 150);
        });
        return { w: maxX, h: maxY };
    }

    function updateBoardFromDom() {
        if (!els.canvas || !els.scroll) return;
        var maxX = 0, maxY = 0;
        Array.prototype.forEach.call(els.canvas.children, function (el) {
            var l = parseFloat(el.style.left) || 0, t = parseFloat(el.style.top) || 0;
            maxX = Math.max(maxX, l + el.offsetWidth);
            maxY = Math.max(maxY, t + el.offsetHeight);
        });
        var bz = rkZoom || 1;
        els.canvas.style.zoom = String(bz);
        els.canvas.style.width = Math.max(maxX + 160, (els.scroll.clientWidth - 40) / bz) + 'px';
        els.canvas.style.height = Math.max(maxY + 140, (els.scroll.clientHeight - 40) / bz) + 'px';
    }

    function renderCanvas() {
        if (!els.canvas) return;
        var top = els.scroll ? els.scroll.scrollTop : 0;
        var left = els.scroll ? els.scroll.scrollLeft : 0;
        var ext = boardExtents();
        var vw = els.scroll ? els.scroll.clientWidth : 0;
        var vh = els.scroll ? els.scroll.clientHeight : 0;
        var z = rkZoom || 1;
        els.canvas.style.zoom = String(z);
        els.canvas.style.width = Math.max(ext.w + 160, (vw - 40) / z) + 'px';
        els.canvas.style.height = Math.max(ext.h + 140, (vh - 40) / z) + 'px';
        var emptyBoard = state.racks.length ? '' :
            '<div class="rk-board-empty"><i class="fa-solid fa-server"></i>' +
            '<div class="rk-board-empty-t">Nessun armadio nel progetto</div>' +
            '<div>Puoi lavorare solo con lo schema, oppure aggiungere il primo armadio rack 19\".</div>' +
            '<button type="button" class="rk-btn primary" data-rk-action="add-rack"><i class="fa-solid fa-plus"></i> Nuovo armadio</button></div>';
        els.canvas.innerHTML = emptyBoard + state.racks.map(rackHtml).join('') + state.notes.map(noteHtml).join('');
        if (els.scroll) { els.scroll.scrollTop = top; els.scroll.scrollLeft = left; }
        updateRackZoomLabel();
    }

    function renderStatus() {
        var el = document.getElementById('rk-global');
        if (!el) return;
        var items = 0, cables = {}, seen = {};
        state.racks.forEach(function (r) {
            items += (r.items || []).length;
            cableRowsForRack(r).forEach(function (row) {
                var key = row.conn && row.conn.id ? row.conn.id : ('i' + row.idx);
                cables[key] = true;
            });
        });
        el.textContent = 'ARMADI: ' + state.racks.length + ' · APPARATI: ' + items + ' · CAVI: ' + Object.keys(cables).length;
    }

    function updateToolbar() {
        var f = document.getElementById('rk-face-label');
        if (f) f.textContent = state.face === 'rear' ? 'POSTERIORE' : 'FRONTALE';
        var n = document.getElementById('rk-num-label');
        if (n) n.textContent = state.bottomUp ? '1U dal basso' : "1U dall'alto";
        var b = document.getElementById('rk-face-btn');
        if (b) b.setAttribute('title', state.face === 'rear' ? 'Mostra il lato frontale' : 'Mostra il lato posteriore (I/O, alimentazione, ventole)');
        renderStatus();
    }

    /* ---------------------------------------------------------------------- */
    /* 12. Ispettore                                                          */
    /* ---------------------------------------------------------------------- */
    function rackOptions(current) {
        var std = [1, 2, 4, 6, 8, 9, 12, 16, 22, 24, 27, 32, 36, 42, 47];
        if (std.indexOf(current) < 0) std.push(current);
        std.sort(function (a, b) { return a - b; });
        return std.map(function (u) {
            return '<option value="' + u + '"' + (u === current ? ' selected' : '') + '>' + u + 'U (' + Math.round(u * U_MM) + ' mm)</option>';
        }).join('') + '<option value="custom">Personalizzata… (fuori standard)</option>';
    }
    function depthOptions(current) {
        var std = [600, 700, 800, 900, 1000, 1200];
        if (std.indexOf(current) < 0) std.push(current);
        std.sort(function (a, b) { return a - b; });
        return std.map(function (d) {
            return '<option value="' + d + '"' + (Number(d) === Number(current) ? ' selected' : '') + '>' + d + ' mm</option>';
        }).join('');
    }
    function schemaNodeOptions(current, placeholder) {
        var list = schemaNodes();
        if (!list.length) return '<option value="">— nessun blocco nello schema —</option>';
        return '<option value="">' + esc(placeholder || '— nessun blocco collegato —') + '</option>' + list.map(function (n) {
            return '<option value="' + esc(n.id) + '"' + (n.id === current ? ' selected' : '') + '>' + esc(n.title) + ' · ' + esc(n.type) + '</option>';
        }).join('');
    }

    function cableRowHtml(row, rack) {
        var fromLabel = row.fromNode.title + (row.fromPort && row.fromPort.label ? ' · ' + row.fromPort.label : '');
        var toLabel = row.toNode.title + (row.toPort && row.toPort.label ? ' · ' + row.toPort.label : '');
        var fromKey = connectorKey(row.fromPort);
        var toKey = connectorKey(row.toPort);
        var loc;
        if (row.internal) {
            loc = 'U' + row.fromItem.startU + ' → U' + row.toItem.startU + ' · interno all\'armadio';
        } else {
            var outbound = row.fromRack && row.fromRack.id === rack.id;
            if (outbound) {
                loc = 'da U' + row.fromItem.startU + ' → ' + (row.toRack ? row.toRack.name + ' U' + row.toItem.startU : 'esterno / altro locale');
            } else {
                loc = (row.fromRack ? row.fromRack.name + ' U' + row.fromItem.startU : 'esterno / altro locale') + ' → U' + row.toItem.startU;
            }
        }
        return '<div class="rk-cable ' + (row.internal ? 'int' : 'ext') + '" data-rk-action="jump-node" data-node="' + esc(row.conn.fromNode) + '" title="Vai al blocco nello schema">' +
            '<div class="rk-cable-top"><span class="rk-cable-code">' + esc(row.code) + '</span>' +
            '<span class="rk-cable-sig" style="color:' + row.signalColor + '">' + esc(row.signal) + '</span></div>' +
            '<div class="rk-cable-path"><span class="rk-conn" style="color:' + connectorColor(fromKey) + '" title="' + esc(connectorLabel(fromKey)) + '">' + connectorIcon(fromKey) + '</span>' +
            esc(fromLabel) + ' <span style="color:#38bdf8">→</span> <span class="rk-conn" style="color:' + connectorColor(toKey) + '" title="' + esc(connectorLabel(toKey)) + '">' + connectorIcon(toKey) + '</span>' + esc(toLabel) + '</div>' +
            '<div class="rk-cable-rack">' + esc(loc) + '</div></div>';
    }

    function rackWarnings(rack) {
        var out = [];
        var weight = rackWeight(rack);
        if (weight > Number(rack.maxLoadKg || 0)) out.push('Peso installato ' + round1(weight) + ' kg oltre la portata dichiarata (' + rack.maxLoadKg + ' kg).');
        var deep = (rack.items || []).filter(function (it) { return Number(it.depth) > Number(rack.depthMm); });
        if (deep.length) out.push(deep.length + ' apparato/i più profondi dell\'armadio (' + rack.depthMm + ' mm): ' + deep.map(function (it) { return it.title; }).join(', ') + '.');
        var free = rack.totalU - usedU(rack);
        if (free <= 0) out.push('Nessuna unità U libera: impossibile aggiungere altri apparati.');
        return out;
    }

    function hiddenItemsHtml(rack) {
        var list = (rack.items || []).filter(function (it) {
            return it.internal || (it.face && it.face !== 'both' && it.face !== state.face);
        });
        if (!list.length) return '';
        return '<div class="rk-sec"><div class="rk-sec-title">Non visibili su questa vista <span class="rk-note">' + list.length + '</span></div>' +
            list.map(function (it) {
                return '<button type="button" class="rk-btn" style="width:100%;justify-content:flex-start;margin-bottom:4px" data-rk-action="select-item" data-rack="' + esc(rack.id) + '" data-item="' + esc(it.id) + '">' +
                    '<i class="fa-solid ' + (it.internal ? 'fa-box' : 'fa-eye-slash') + '"></i> ' +
                    esc(it.title) + ' · U' + it.startU + (it.internal ? ' · interno' : ' · ' + (it.face === 'rear' ? 'retro' : 'fronte')) + '</button>';
            }).join('') + '</div>';
    }

    function renderInspector() {
        if (!els.inspector) return;
        var rack = selectedRack();
        if (!rack) {
            els.badge.className = 'rk-badge';
            els.badge.textContent = 'ARMADI';
            els.inspector.innerHTML = `
                <div class="rk-sec">
                    <div class="rk-sec-title">Armadi rack 19" <span class="rk-note">nessuno</span></div>
                    <div class="rk-empty" style="font-style:normal;line-height:1.6">Nessun armadio presente: il progetto può restare solo con lo schema a blocchi. Aggiungi un armadio quando ti serve.</div>
                </div>
                <div class="rk-sec">
                    <button type="button" class="rk-btn primary" style="width:100%;justify-content:center" data-rk-action="add-rack"><i class="fa-solid fa-plus"></i> Nuovo armadio</button>
                </div>`;
            return;
        }
        var item = selectedItem();
        if (item && item.id) return renderItemInspector(rack, item);

        els.badge.className = 'rk-badge';
        els.badge.textContent = 'ARMADIO';
        var rows = cableRowsForRack(rack);
        var internal = rows.filter(function (r) { return r.internal; });
        var external = rows.filter(function (r) { return !r.internal; });
        var unlinked = schemaNodes().filter(function (n) { return !nodeItemMap()[n.id]; });
        var warns = rackWarnings(rack);

        els.inspector.innerHTML = `
            <div class="rk-sec">
                <div class="rk-sec-title">Armadio 19" <span class="rk-note">${rack.totalU}U</span></div>
                <div class="rk-field"><label class="rk-lab">Identificativo</label>
                    <input class="rk-inp" type="text" value="${esc(rack.name)}" data-rk-scope="rack" data-rk-prop="name" data-rk-id="${esc(rack.id)}"></div>
                <div class="rk-field"><label class="rk-lab">Ubicazione / locale</label>
                    <input class="rk-inp" type="text" value="${esc(rack.location)}" data-rk-scope="rack" data-rk-prop="location" data-rk-id="${esc(rack.id)}"></div>
                <div class="rk-row2">
                    <div class="rk-field"><label class="rk-lab">Unità totali</label>
                        <select class="rk-sel" data-rk-scope="rack" data-rk-prop="totalU" data-rk-id="${esc(rack.id)}">${rackOptions(rack.totalU)}</select></div>
                    <div class="rk-field"><label class="rk-lab">Larghezza</label>
                        <select class="rk-sel" data-rk-scope="rack" data-rk-prop="widthMm" data-rk-id="${esc(rack.id)}">
                            <option value="600"${rack.widthMm === 600 ? ' selected' : ''}>600 mm</option>
                            <option value="800"${rack.widthMm === 800 ? ' selected' : ''}>800 mm</option>
                        </select></div>
                </div>
                <div class="rk-row2">
                    <div class="rk-field"><label class="rk-lab">Profondità</label>
                        <select class="rk-sel" data-rk-scope="rack" data-rk-prop="depthMm" data-rk-id="${esc(rack.id)}">${depthOptions(rack.depthMm)}</select></div>
                    <div class="rk-field"><label class="rk-lab">Portata max (kg)</label>
                        <input class="rk-inp" type="number" min="10" max="2000" step="10" value="${rack.maxLoadKg}" data-rk-scope="rack" data-rk-prop="maxLoadKg" data-rk-id="${esc(rack.id)}"></div>
                </div>
            </div>

            <div class="rk-sec">
                <div class="rk-sec-title">Popola dallo schema <span class="rk-note">${unlinked.length} liberi</span></div>
                <div class="rk-pal-zone">
                    <div class="rk-field"><select class="rk-sel" id="rk-node-select">${schemaNodeOptions('', '— seleziona blocco schema —')}</select></div>
                    <div class="rk-field"><label class="rk-toggle"><input type="checkbox" id="rk-import-internal"> Inserisci come apparato interno (non visibile nelle viste)</label></div>
                    <div class="rk-actions">
                        <button type="button" class="rk-btn" data-rk-action="import-node" data-rack="${esc(rack.id)}"><i class="fa-solid fa-plus"></i> Inserisci</button>
                        <button type="button" class="rk-btn" data-rk-action="auto-place"><i class="fa-solid fa-wand-magic-sparkles"></i> Auto-disponi</button>
                    </div>
                </div>
            </div>

            ${hiddenItemsHtml(rack)}

            <div class="rk-sec">
                <div class="rk-sec-title">Cablaggio rilevato <span class="rk-note">${rows.length} ${rows.length === 1 ? 'cavo' : 'cavi'}</span></div>
                <div style="margin-bottom:8px">
                    <div class="rk-lab" style="color:#6ee7b7">Interne all'armadio (${internal.length})</div>
                    ${internal.length ? internal.map(function (r) { return cableRowHtml(r, rack); }).join('') : '<div class="rk-empty">Nessuna connessione interna rilevata.</div>'}
                </div>
                <div>
                    <div class="rk-lab" style="color:#fcd34d">Verso esterno / altri armadi (${external.length})</div>
                    ${external.length ? external.map(function (r) { return cableRowHtml(r, rack); }).join('') : '<div class="rk-empty">Nessuna linea esterna.</div>'}
                </div>
            </div>

            ${warns.length ? '<div class="rk-sec"><div class="rk-warnbox">' + warns.map(function (w) { return '<div><i class="fa-solid fa-triangle-exclamation"></i> ' + esc(w) + '</div>'; }).join('') + '</div></div>' : ''}

            <div class="rk-sec">
                <div class="rk-field"><label class="rk-lab">Note</label>
                    <textarea class="rk-txt" rows="4" data-rk-scope="rack" data-rk-prop="notes" data-rk-id="${esc(rack.id)}">${esc(rack.notes)}</textarea></div>
            </div>

            <div class="rk-sec">
                <div class="rk-stat"><span>Unità occupate</span><b>${usedU(rack)} / ${rack.totalU}U</b></div>
                <div class="rk-stat"><span>Unità libere</span><b>${rack.totalU - usedU(rack)}U</b></div>
                <div class="rk-stat"><span>Peso installato</span><b>${round1(rackWeight(rack))} kg</b></div>
                <div class="rk-stat"><span>Apparati</span><b>${(rack.items || []).length}</b></div>
            </div>

            <button type="button" class="rk-btn danger" style="width:100%;justify-content:center" data-rk-action="delete-rack" data-rack="${esc(rack.id)}"><i class="fa-solid fa-trash"></i> Elimina questo armadio</button>`;
    }

    function renderItemInspector(rack, item) {
        var tpl = TEMPLATES.filter(function (t) { return t.type === item.type; })[0] || null;
        var node = item.linkedNodeId ? schemaNodeById(item.linkedNodeId) : null;
        var nodeCables = item.linkedNodeId ? cableRowsForNode(item.linkedNodeId) : [];
        var depthWarn = Number(item.depth) > Number(rack.depthMm);
        var duplicated = 0;
        if (item.linkedNodeId) {
            state.racks.forEach(function (r) {
                (r.items || []).forEach(function (it) {
                    if (it.id !== item.id && it.linkedNodeId === item.linkedNodeId) duplicated++;
                });
            });
        }

        els.badge.className = 'rk-badge item';
        els.badge.textContent = 'APPARATO · ' + item.u + 'U';

        els.inspector.innerHTML = `
            <div class="rk-sec">
                <button type="button" class="rk-link" data-rk-action="select-rack" data-rack="${esc(rack.id)}">← Torna alle proprietà dell'armadio</button>
            </div>
            <div class="rk-sec">
                <div class="rk-sec-title">Apparato <span class="rk-note">${esc(tpl ? tpl.cat : item.type)}</span></div>
                <div class="rk-field"><label class="rk-lab">Nome / modello</label>
                    <input class="rk-inp" type="text" value="${esc(item.title)}" data-rk-scope="item" data-rk-prop="title" data-rk-id="${esc(item.id)}"></div>
                <div class="rk-row3">
                    <div class="rk-field"><label class="rk-lab">U iniziale</label>
                        <input class="rk-inp" type="number" min="1" max="${rack.totalU}" value="${item.startU}" data-rk-scope="item" data-rk-prop="startU" data-rk-id="${esc(item.id)}"></div>
                    <div class="rk-field"><label class="rk-lab">Altezza (U)</label>
                        <input class="rk-inp" type="number" min="1" max="12" value="${item.u}" data-rk-scope="item" data-rk-prop="u" data-rk-id="${esc(item.id)}"></div>
                    <div class="rk-field"><label class="rk-lab">Range</label>
                        <div class="rk-inp" style="background:#0b1424;color:#7dd3fc">U${item.startU}${item.u > 1 ? '–' + (item.startU + item.u - 1) : ''}</div></div>
                </div>
                <div class="rk-row2">
                    <div class="rk-field"><label class="rk-lab">Profondità (mm)</label>
                        <input class="rk-inp" type="number" min="10" max="1400" step="10" value="${Number(item.depth)}" data-rk-scope="item" data-rk-prop="depth" data-rk-id="${esc(item.id)}"></div>
                    <div class="rk-field"><label class="rk-lab">Peso (kg)</label>
                        <input class="rk-inp" type="number" min="0" max="300" step="0.5" value="${Number(item.weight)}" data-rk-scope="item" data-rk-prop="weight" data-rk-id="${esc(item.id)}"></div>
                </div>
            </div>

            <div class="rk-sec">
                <div class="rk-sec-title">Riferimento nello schema</div>
                <div class="rk-field"><select class="rk-sel" data-rk-scope="item" data-rk-prop="linkedNodeId" data-rk-id="${esc(item.id)}">${schemaNodeOptions(item.linkedNodeId, '— nessun blocco collegato —')}</select></div>
                ${node ? `<div class="rk-okbox" style="margin-bottom:6px"><i class="fa-solid fa-link"></i> ${esc(node.title)} <span style="color:#7dd3fc">(${esc(node.type)})</span>
                    <div style="margin-top:4px"><button type="button" class="rk-link" data-rk-action="jump-node" data-node="${esc(node.id)}">Vedi nello schema →</button></div></div>` : '<div class="rk-note" style="margin-bottom:6px">Collega il blocco dello schema per riportare qui porte, connettori e codici cavo.</div>'}
                ${nodeCables.length ? '<div class="rk-lab">Linee sul blocco (' + nodeCables.length + ')</div>' + nodeCables.map(function (c) {
                    return '<div class="rk-cable ' + (c.direction === 'out' ? 'ext' : 'int') + '" data-rk-action="jump-node" data-node="' + esc(c.otherId) + '">' +
                        '<div class="rk-cable-top"><span class="rk-cable-code">' + esc(c.code) + '</span>' +
                        '<span class="rk-cable-sig" style="color:' + c.signalColor + '">' + esc(c.direction === 'out' ? 'OUT' : 'IN') + '</span></div>' +
                        '<div class="rk-cable-path"><span class="rk-conn" style="color:' + connectorColor(connectorKey(c.port)) + '" title="' + esc(connectorLabel(connectorKey(c.port))) + '">' + connectorIcon(connectorKey(c.port)) + '</span>' +
                        esc(c.port && c.port.label ? c.port.label : 'porta') + ' <span style="color:#38bdf8">' + (c.direction === 'out' ? '→' : '←') + '</span> ' + esc(c.other.title) + '</div>' +
                        '<div class="rk-cable-rack">' + esc(c.signal) + '</div></div>';
                }).join('') : (node ? '<div class="rk-empty">Nessuna linea collegata a questo blocco.</div>' : '')}
                ${duplicated ? '<div class="rk-warnbox" style="margin-top:6px"><i class="fa-solid fa-triangle-exclamation"></i> Lo stesso blocco è collegato a ' + duplicated + ' altro/i apparato/i: i cavi risultano duplicati nella distinta.</div>' : ''}
            </div>

            ${depthWarn ? '<div class="rk-sec"><div class="rk-warnbox"><i class="fa-solid fa-triangle-exclamation"></i> Apparato profondo ' + item.depth + ' mm contro ' + rack.depthMm + ' mm dell\'armadio.</div></div>' : ''}

            <div class="rk-sec">
                <div class="rk-sec-title">Montaggio e visibilità</div>
                <div class="rk-row2">
                    <div class="rk-field"><label class="rk-lab">Facciata</label>
                        <select class="rk-sel" data-rk-scope="item" data-rk-prop="face" data-rk-id="${esc(item.id)}">
                            <option value="both"${(item.face || 'both') === 'both' ? ' selected' : ''}>Frontale + Posteriore</option>
                            <option value="front"${item.face === 'front' ? ' selected' : ''}>Solo frontale</option>
                            <option value="rear"${item.face === 'rear' ? ' selected' : ''}>Solo posteriore</option>
                        </select></div>
                    <div class="rk-field"><label class="rk-lab">Installazione</label>
                        <label class="rk-toggle"><input type="checkbox" data-rk-scope="item" data-rk-prop="internal" data-rk-id="${esc(item.id)}"${item.internal ? ' checked' : ''}> Apparato interno</label></div>
                </div>
                <div class="rk-note">Un apparato interno occupa le U ma non viene disegnato nelle viste frontale e posteriore: utile per convertitori, ciabatte e alimentatori nascosti. Con «Facciata» puoi montare apparati diversi su front e retro nella stessa unità.</div>
            </div>

            <div class="rk-sec">
                <div class="rk-field"><label class="rk-lab">Note tecniche apparato</label>
                    <textarea class="rk-txt" data-rk-scope="item" data-rk-prop="notes" data-rk-id="${esc(item.id)}" placeholder="IP management, alimentazione ridondata, seriale, patch…">${esc(item.notes)}</textarea></div>
            </div>

            <div class="rk-actions">
                <button type="button" class="rk-btn" data-rk-action="save-custom" data-rack="${esc(rack.id)}" data-item="${esc(item.id)}"><i class="fa-solid fa-floppy-disk"></i> Salva come modello</button>
            </div>

            <div class="rk-actions">
                <button type="button" class="rk-btn" data-rk-action="duplicate-item" data-rack="${esc(rack.id)}" data-item="${esc(item.id)}"><i class="fa-solid fa-clone"></i> Duplica</button>
                <button type="button" class="rk-btn danger" data-rk-action="delete-item" data-rack="${esc(rack.id)}" data-item="${esc(item.id)}"><i class="fa-solid fa-trash"></i> Rimuovi</button>
            </div>`;
    }

    function renderAll() {
        renderCanvas();
        renderInspector();
        updateToolbar();
    }

    /* ---------------------------------------------------------------------- */
    /* 13. Azioni                                                             */
    /* ---------------------------------------------------------------------- */
    function selectRack(id) {
        if (!rackById(id)) return;
        state.selectedRackId = id;
        state.selectedItemId = null;
        saveState();
        renderAll();
        scrollToRack(id);
    }

    function selectItem(rackId, itemId) {
        var rack = rackById(rackId);
        if (!rack) return;
        state.selectedRackId = rackId;
        state.selectedItemId = itemId;
        saveState();
        syncSelection();
        renderInspector();
    }

    function syncSelection() {
        if (!els.canvas) return;
        Array.prototype.forEach.call(els.canvas.querySelectorAll('.rk-frame'), function (f) {
            f.classList.toggle('selected', f.dataset.rkRack === state.selectedRackId);
        });
        Array.prototype.forEach.call(els.canvas.querySelectorAll('.rk-item'), function (it) {
            it.classList.toggle('selected', it.dataset.rkItem === state.selectedItemId && it.dataset.rkRack === state.selectedRackId);
        });
    }

    function makeItemFromTemplate(tpl, startU) {
        return {
            id: uid('ritem'), type: tpl.type, title: tpl.label.toUpperCase(), startU: startU,
            u: tpl.u, depth: tpl.depth, weight: tpl.weight, color: tpl.color, style: tpl.style,
            face: 'both', internal: false, linkedNodeId: '', notes: ''
        };
    }

    function scrollToRack(rackId) {
        if (!rackId || !els.canvas || !els.scroll) return;
        var el = els.canvas.querySelector('.rk-frame[data-rk-rack="' + rackId + '"]');
        if (!el) return;
        var er = el.getBoundingClientRect(), sr = els.scroll.getBoundingClientRect();
        if (er.top < sr.top + 60 || er.bottom > sr.bottom - 20) els.scroll.scrollTop += (er.top - sr.top) - 60;
        if (er.left < sr.left + 6 || er.right > sr.right - 6) els.scroll.scrollLeft += (er.left - sr.left) - 16;
    }

    function scrollToItem(itemId) {
        if (!itemId || !els.canvas || !els.scroll) return;
        var el = els.canvas.querySelector('.rk-item[data-rk-item="' + itemId + '"]');
        if (!el) return;
        var er = el.getBoundingClientRect(), sr = els.scroll.getBoundingClientRect();
        if (er.top < sr.top + 70 || er.bottom > sr.bottom - 30) {
            els.scroll.scrollTop += (er.top - sr.top) - (sr.height / 2) + (er.height / 2);
        }
    }

    function addTemplate(tpl) {
        if (!tpl) return;
        var rack = selectedRack();
        if (!rack) { toast('Nessun armadio: aggiungi prima un armadio con «Nuovo armadio»'); return; }
        var u = firstFreeU(rack, tpl.u);
        if (u < 0) { toast('Spazio libero insufficiente per ' + tpl.u + 'U in ' + rack.name); return; }
        pushHistory();
        var item = makeItemFromTemplate(tpl, u);
        rack.items.push(item);
        state.selectedItemId = item.id;
        saveState();
        renderAll();
        scrollToItem(item.id);
        toast('Installato ' + item.title + ' in U' + u);
    }

    function addRack() {
        var n = state.racks.length + 1;
        pushHistory();
        var rack = defaultRack();
        rack.name = 'RACK-0' + n + ' — APPARATI';
        rack.location = 'Locale tecnico';
        state.racks.push(rack);
        state.selectedRackId = rack.id;
        state.selectedItemId = null;
        saveState();
        renderAll();
        scrollToRack(rack.id);
        toast('Aggiunto ' + rack.name);
    }

    function deleteRack(id) {
        var rack = rackById(id);
        if (!rack) return;
        var msg = state.racks.length === 1
            ? 'Eliminare "' + rack.name + '"? Sarà l\'ultimo armadio: il progetto resta senza armadi.'
            : 'Eliminare "' + rack.name + '"' + ((rack.items || []).length ? ' con i suoi ' + rack.items.length + ' apparati?' : '?');
        if (!window.confirm(msg)) return;
        pushHistory();
        state.racks = state.racks.filter(function (r) { return r.id !== id; });
        if (state.selectedRackId === id) state.selectedRackId = state.racks.length ? state.racks[0].id : null;
        state.selectedItemId = null;
        saveState();
        renderAll();
        toast(state.racks.length ? 'Armadio eliminato' : 'Ultimo armadio eliminato: il progetto non ha più armadi');
    }

    function deleteItem(rackId, itemId) {
        var rack = rackById(rackId);
        if (!rack) return;
        pushHistory();
        rack.items = rack.items.filter(function (it) { return it.id !== itemId; });
        if (state.selectedItemId === itemId) state.selectedItemId = null;
        saveState();
        renderAll();
        toast('Apparato rimosso dal rack');
    }

    function duplicateItem(rackId, itemId) {
        var rack = rackById(rackId);
        if (!rack) return;
        var src = null;
        (rack.items || []).forEach(function (it) { if (it.id === itemId) src = it; });
        if (!src) return;
        var u = firstFreeU(rack, src.u, src.face);
        if (u < 0) { toast('Nessuno spazio da ' + src.u + 'U per il duplicato'); return; }
        pushHistory();
        var copy = Object.assign({}, src, { id: uid('ritem'), startU: u, title: src.title + ' (copia)' });
        rack.items.push(copy);
        state.selectedItemId = copy.id;
        saveState();
        renderAll();
        scrollToItem(copy.id);
        toast('Duplicato in U' + u);
    }

    function moveItem(rack, item, newU) {
        newU = Math.round(num(newU, item.startU));
        if (!isRangeFree(rack, newU, item.u, item.id, item.face)) {
            toast('Posizione U' + newU + ' non disponibile per ' + item.u + 'U su questa facciata');
            renderInspector();
            return;
        }
        pushHistory();
        item.startU = newU;
        saveState();
        renderAll();
        scrollToItem(item.id);
    }

    function resizeItem(rack, item, newU) {
        newU = Math.round(clamp(num(newU, item.u), 1, 12));
        if (!isRangeFree(rack, item.startU, newU, item.id, item.face)) {
            toast('Altezza ' + newU + 'U incompatibile con gli apparati adiacenti');
            renderInspector();
            return;
        }
        pushHistory();
        item.u = newU;
        saveState();
        renderAll();
        scrollToItem(item.id);
    }

    function itemSpecFromNode(node) {
        var t = String(node.type || '').toUpperCase();
        var style = /SWITCH|ROUTER|FIREWALL|ETHERNET/.test(t) ? 'switch'
            : /PATCH/.test(t) ? 'patch_rj45'
                : /MATRIX|ROUTING/.test(t) ? 'matrix'
                    : /SERVER/.test(t) ? 'server'
                        : /WORKSTATION|PLAYOUT|\bPC\b/.test(t) ? 'pc'
                            : /CODEC|STREAM|ENCODER|STL|RDS/.test(t) ? 'codec'
                                : /UPS|POWER|PDU|BATTER/.test(t) ? 'ups'
                                    : /RF|ANTENNA|TRANSMIT|EXCITER|TUNER|RECEIVER/.test(t) ? 'rf'
                                        : 'dsp';
        var u = /WORKSTATION|PLAYOUT|\bPC\b/.test(t) ? 4 : (/SERVER|MATRIX|UPS|EXCITER/.test(t) ? 2 : 1);
        return {
            type: node.type || 'GENERIC',
            title: String(node.title || 'APPARATO'),
            u: u,
            depth: u >= 2 ? 500 : 330,
            weight: u >= 2 ? Math.round(u * 6) : 5,
            color: NODE_COLORS[node.color] || '#38bdf8',
            style: style,
            face: 'both', internal: false,
            linkedNodeId: node.id
        };
    }

    function importNode(rackId) {
        var rack = rackById(rackId) || selectedRack();
        if (!rack) { toast('Nessun armadio: aggiungi prima un armadio con «Nuovo armadio»'); return; }
        var sel = document.getElementById('rk-node-select');
        var nodeId = sel && sel.value;
        if (!nodeId) { toast('Seleziona un blocco dello schema'); return; }
        var node = schemaNodeById(nodeId);
        if (!node) return;
        var spec = itemSpecFromNode(node);
        var u = firstFreeU(rack, spec.u);
        if (u < 0) { toast('Spazio insufficiente per ' + spec.u + 'U in ' + rack.name); return; }
        pushHistory();
        var internalChk = document.getElementById('rk-import-internal');
        var item = Object.assign({ id: uid('ritem'), startU: u, notes: '' }, spec);
        if (internalChk && internalChk.checked) item.internal = true;
        rack.items.push(item);
        state.selectedItemId = item.id;
        saveState();
        renderAll();
        scrollToItem(item.id);
        toast('Inserito "' + item.title + '" in U' + u);
    }

    function autoPlaceAll() {
        var rack = selectedRack();
        if (!rack) { toast('Nessun armadio: aggiungi prima un armadio con «Nuovo armadio»'); return; }
        if (!schemaNodes().length) { toast('Lo schema è vuoto: nessun blocco da inserire'); return; }
        var map = nodeItemMap();
        var placed = 0, skipped = 0, firstId = null;
        pushHistory();
        schemaNodes().forEach(function (node) {
            if (map[node.id]) return;
            var spec = itemSpecFromNode(node);
            var u = firstFreeU(rack, spec.u);
            if (u < 0) { skipped++; return; }
            var placedItem = Object.assign({ id: uid('ritem'), startU: u, notes: '' }, spec);
            rack.items.push(placedItem);
            if (!firstId) firstId = placedItem.id;
            placed++;
        });
        saveState();
        renderAll();
        scrollToItem(firstId);
        if (placed) toast('Inseriti ' + placed + ' blocchi dallo schema' + (skipped ? ' · ' + skipped + ' senza spazio' : ''));
        else toast(skipped ? 'Nessuno spazio libero sufficiente in ' + rack.name : 'Tutti i blocchi dello schema sono già nel rack');
    }

    function jumpToNode(nodeId) {
        showSchemaView();
        var node = schemaNodeById(nodeId);
        if (!node) { toast('Blocco non presente nello schema'); return; }
        try {
            selectedNodeId = nodeId;
            selectedConnectionId = null;
            var canvas = document.getElementById('canvas-container');
            if (canvas) {
                var r = canvas.getBoundingClientRect();
                var z = (typeof zoomLevel !== 'undefined') ? zoomLevel : 1;
                panX = r.width / 2 - (num(node.x, 0) + 120) * z;
                panY = r.height / 2 - (num(node.y, 0) + 60) * z;
            }
            if (typeof updateTransform === 'function') updateTransform();
            if (typeof render === 'function') render();
        } catch (e) { }
        toast('Blocco "' + node.title + '" evidenziato nello schema');
    }

    /* ---------------------------------------------------------------------- */
    /* 14. Eventi                                                             */
    /* ---------------------------------------------------------------------- */
    function createNoteAt(x, y) {
        pushHistory();
        var note = {
            id: uid('note'),
            x: Math.max(0, Math.round(num(x, 48))),
            y: Math.max(0, Math.round(num(y, 48))),
            w: 262,
            text: ''
        };
        state.notes.push(note);
        state.selectedNoteId = note.id;
        saveState();
        renderAll();
        var ta = els.canvas.querySelector('[data-rk-note-text="' + note.id + '"]');
        if (ta) { ta.focus(); ta.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
        toast('Nota aggiunta al canvas');
    }

    function addNote() {
        var scroll = els.scroll;
        var z = rkZoom || 1;
        var x = scroll ? Math.round((scroll.scrollLeft + scroll.clientWidth * 0.45) / z / 4) * 4 : 340;
        var y = scroll ? Math.round((scroll.scrollTop + 60) / z / 4) * 4 : 60;
        createNoteAt(Math.max(0, x), Math.max(0, y));
    }

    function deleteNote(id) {
        pushHistory();
        state.notes = state.notes.filter(function (n) { return n.id !== id; });
        if (state.selectedNoteId === id) state.selectedNoteId = null;
        saveState();
        renderAll();
        toast('Nota eliminata');
    }

    function saveAsCustom(rackId, itemId) {
        var rack = rackById(rackId);
        if (!rack) return;
        var item = null;
        (rack.items || []).forEach(function (it) { if (it.id === itemId) item = it; });
        if (!item) return;
        var name = window.prompt('Nome del nuovo modello personalizzato:', item.title);
        if (name === null) return;
        name = String(name).trim();
        if (!name) { toast('Nome non valido'); return; }
        pushHistory();
        state.custom.push({
            id: uid('tpl'), custom: true, cat: 'Miei personalizzati',
            type: item.type || 'CUSTOM', label: name.slice(0, 80),
            u: item.u, depth: item.depth, weight: item.weight,
            color: item.color, style: item.style
        });
        saveState();
        renderPalette();
        var s = document.getElementById('rk-search');
        filterPalette(s ? s.value : '');
        toast('Modello "' + name + '" salvato nella libreria');
    }

    function deleteCustom(id) {
        var tpl = null;
        state.custom.forEach(function (tp) { if (tp.id === id) tpl = tp; });
        if (!tpl) return;
        pushHistory();
        state.custom = state.custom.filter(function (tp) { return tp.id !== id; });
        saveState();
        renderPalette();
        var s = document.getElementById('rk-search');
        filterPalette(s ? s.value : '');
        toast('Modello "' + tpl.label + '" rimosso');
    }

    function handleAction(action, el) {
        switch (action) {
            case 'add-rack': addRack(); break;
            case 'auto-place': autoPlaceAll(); break;
            case 'toggle-face':
                state.face = state.face === 'front' ? 'rear' : 'front';
                saveState(); renderAll();
                toast(state.face === 'rear' ? 'Vista posteriore: I/O, alimentazione e ventole' : 'Vista frontale');
                break;
            case 'toggle-numbering':
                state.bottomUp = !state.bottomUp;
                saveState(); renderAll(); break;
            case 'schema-view': showSchemaView(); break;
            case 'select-rack': selectRack(el.dataset.rack); break;
            case 'select-item': selectItem(el.dataset.rack, el.dataset.item); break;
            case 'import-node': importNode(el.dataset.rack); break;
            case 'delete-rack': deleteRack(el.dataset.rack); break;
            case 'delete-item': deleteItem(el.dataset.rack, el.dataset.item); break;
            case 'duplicate-item': duplicateItem(el.dataset.rack, el.dataset.item); break;
            case 'jump-node': jumpToNode(el.dataset.node); break;
            case 'add-note': if (Date.now() - dragEndedAt < 260) break; addNote(); break;
            case 'delete-note': deleteNote(el.dataset.note); break;
            case 'save-custom': saveAsCustom(el.dataset.rack, el.dataset.item); break;
            case 'delete-custom': deleteCustom(el.dataset.custom); break;
            case 'add-template': {
                var tpl = paletteList()[Number(el.dataset.idx)];
                if (Date.now() - dragEndedAt < 260) return;
                addTemplate(tpl);
                break;
            }
        }
    }

    function onWorkspaceClick(e) {
        var actionEl = e.target.closest('[data-rk-action]');
        if (actionEl) {
            e.preventDefault();
            handleAction(actionEl.dataset.rkAction, actionEl);
            return;
        }
        var itemEl = e.target.closest('.rk-item');
        if (itemEl) {
            e.preventDefault();
            selectItem(itemEl.dataset.rkRack, itemEl.dataset.rkItem);
            return;
        }
        var frameEl = e.target.closest('[data-rk-rack]');
        if (frameEl) { selectRack(frameEl.dataset.rkRack); return; }
        if (e.target === els.canvas) {
            state.selectedItemId = null;
            state.selectedNoteId = null;
            saveState();
            renderAll();
        }
    }

    function onWorkspaceChange(e) {
        var el = e.target.closest('[data-rk-prop]');
        if (!el) return;
        var scope = el.dataset.rkScope;
        var prop = el.dataset.rkProp;
        var id = el.dataset.rkId;
        var rack = selectedRack();
        if (!rack) return;
        pushHistory();
        var val = (el.type === 'number') ? num(el.value, 0) : el.value;

        if (scope === 'rack') {
            var target = rackById(id);
            if (!target) return;
            if (prop === 'totalU') {
                var newTotal;
                if (String(val).trim().toLowerCase() === 'custom') {
                    var asked = window.prompt('Quante unità totali ha l\'armadio? (1–' + MAX_U + 'U, per esempio 3)', String(target.totalU));
                    if (asked === null) { renderInspector(); return; }
                    newTotal = Math.round(clamp(num(asked, target.totalU), 1, MAX_U));
                } else {
                    if (String(val).trim() === '' || isNaN(Number(val))) { renderInspector(); return; }
                    newTotal = Math.round(clamp(Number(val), 1, MAX_U));
                }
                var overflow = (target.items || []).some(function (it) { return it.startU + it.u - 1 > newTotal; });
                if (overflow) { toast('Riduci prima gli apparati che occupano le U superiori'); renderInspector(); return; }
                target.totalU = newTotal;
            } else if (prop === 'name' || prop === 'location') {
                target[prop] = String(val).slice(0, 80) || target[prop];
            } else if (prop === 'widthMm') {
                target.widthMm = num(val, 600) === 800 ? 800 : 600;
            } else if (prop === 'depthMm') {
                target.depthMm = Math.round(clamp(num(val, 800), 400, 1400));
            } else if (prop === 'maxLoadKg') {
                target.maxLoadKg = Math.round(clamp(num(val, 400), 10, 2000));
            } else if (prop === 'notes') {
                target.notes = String(val).slice(0, 800);
            }
            saveState();
            renderAll();
            return;
        }

        var item = null;
        (rack.items || []).forEach(function (it) { if (it.id === id) item = it; });
        if (!item) return;
        if (prop === 'startU') { moveItem(rack, item, val); return; }
        if (prop === 'u') { resizeItem(rack, item, val); return; }
        if (prop === 'face') {
            var newFace = (val === 'front' || val === 'rear') ? val : 'both';
            if (!isRangeFree(rack, item.startU, item.u, item.id, newFace)) {
                toast('Facciata non disponibile: nelle stesse U c\'è già un apparato montato sull\'altro lato');
                renderInspector();
                return;
            }
            item.face = newFace;
        }
        else if (prop === 'internal') { item.internal = el.checked === true; }
        else if (prop === 'title') { item.title = String(val).slice(0, 90) || item.title; }
        else if (prop === 'depth') { item.depth = Math.round(clamp(num(val, 300), 10, 1400)); }
        else if (prop === 'weight') { item.weight = clamp(num(val, 0), 0, 300); }
        else if (prop === 'notes') { item.notes = String(val).slice(0, 600); }
        else if (prop === 'linkedNodeId') {
            var nodeId = String(val || '');
            if (nodeId) {
                var clone = null;
                state.racks.forEach(function (r) {
                    (r.items || []).forEach(function (it) {
                        if (it.id !== item.id && it.linkedNodeId === nodeId) clone = it;
                    });
                });
                if (clone) { clone.linkedNodeId = ''; }
                var node = schemaNodeById(nodeId);
                if (node) {
                    var tpl = paletteList().filter(function (t) { return t.type === item.type; })[0];
                    if (tpl && item.title === tpl.label.toUpperCase()) item.title = node.title;
                }
            }
            item.linkedNodeId = nodeId;
        }
        saveState();
        renderAll();
    }

    function bind() {
        var search = document.getElementById('rk-search');
        if (search) search.addEventListener('input', function () { filterPalette(search.value); });

        els.palette.addEventListener('dragstart', function (e) {
            var card = e.target.closest('.rk-tpl');
            if (!card) return;
            if (card.dataset.rkNoteTpl) {
                drag = { kind: 'note' };
                try { e.dataTransfer.setData('text/plain', 'bds-rack-note'); } catch (err) { }
                e.dataTransfer.effectAllowed = 'copy';
                return;
            }
            drag = { kind: 'template', tpl: paletteList()[Number(card.dataset.idx)] };
            try { e.dataTransfer.setData('text/plain', 'bds-rack-template'); } catch (err) { }
            e.dataTransfer.effectAllowed = 'copy';
        });

        bindBoardDrag();

        if (els.scroll) els.scroll.addEventListener('pointerdown', function (e) {
            if (e.button !== 0) return;
            if (els.scroll.__bdsRackPinchOn) return;
            if (!rackActive() || (rackMode !== 'pan' && rackMode !== 'view')) return;
            if (e.target.closest('input,textarea,select,button,a,[contenteditable]')) return;
            if (e.target.closest('.rk-head,.rk-note-head')) return;
            e.preventDefault();
            var sx = e.clientX, sy = e.clientY;
            var sl = els.scroll.scrollLeft, st = els.scroll.scrollTop;
            els.scroll.classList.add('rk-panning');
            function panMove(ev) {
                if (els.scroll.__bdsRackPinchOn) return;
                els.scroll.scrollLeft = sl - (ev.clientX - sx);
                els.scroll.scrollTop = st - (ev.clientY - sy);
            }
            function panUp() {
                document.removeEventListener('pointermove', panMove);
                document.removeEventListener('pointerup', panUp);
                document.removeEventListener('pointercancel', panUp);
                els.scroll.classList.remove('rk-panning');
            }
            document.addEventListener('pointermove', panMove);
            document.addEventListener('pointerup', panUp);
            document.addEventListener('pointercancel', panUp);
        });

        els.canvas.addEventListener('dragstart', function (e) {
            var itemEl = e.target.closest('.rk-item');
            if (!itemEl) return;
            drag = { kind: 'move', rackId: itemEl.dataset.rkRack, itemId: itemEl.dataset.rkItem };
            try { e.dataTransfer.setData('text/plain', 'bds-rack-move'); } catch (err) { }
            e.dataTransfer.effectAllowed = 'move';
        });

        document.addEventListener('dragend', function () {
            dragEndedAt = Date.now();
            clearGhost();
            drag = null;
        });

        els.view.addEventListener('click', onWorkspaceClick);
        els.view.addEventListener('change', onWorkspaceChange);

        els.canvas.addEventListener('input', function (e) {
            var ta = e.target.closest('[data-rk-note-text]');
            if (!ta) return;
            var n = findNote(ta.dataset.rkNoteText);
            if (!n) return;
            n.text = String(ta.value).slice(0, 2000);
            saveState();
        });
        els.canvas.addEventListener('pointerup', function (e) {
            if (e.target.closest('[data-rk-note-text]')) updateBoardFromDom();
        });

        els.canvas.addEventListener('dragover', function (e) {
            if (drag && drag.kind === 'note') {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'copy';
                return;
            }
            var slots = e.target.closest('.rk-slots');
            if (!slots || !drag) return;
            e.preventDefault();
            var rack = rackById(slots.dataset.rkSlots);
            if (!rack) return;
            var u = dropUFromEvent(e, slots, rack);
            var hU = drag.kind === 'template' ? drag.tpl.u : itemHeight(drag);
            var ignore = drag.kind === 'move' ? drag.itemId : null;
            var ok = isRangeFree(rack, u, hU, ignore);
            showGhost(slots, rack, u, hU, ok);
            e.dataTransfer.dropEffect = ok ? (drag.kind === 'move' ? 'move' : 'copy') : 'none';
        });

        els.canvas.addEventListener('dragleave', function (e) {
            if (!e.target.closest || !e.target.closest('.rk-slots')) return;
            clearGhost();
        });

        els.canvas.addEventListener('drop', function (e) {
            if (drag && drag.kind === 'note') {
                e.preventDefault();
                var cr = els.canvas.getBoundingClientRect();
                var nz = rkZoom || 1;
                var nx = Math.max(0, Math.round((((e.clientX - cr.left) / nz) - 40) / 4) * 4);
                var ny = Math.max(0, Math.round((((e.clientY - cr.top) / nz) - 10) / 4) * 4);
                drag = null;
                clearGhost();
                createNoteAt(nx, ny);
                return;
            }
            var slots = e.target.closest('.rk-slots');
            if (!slots || !drag) return;
            e.preventDefault();
            var rack = rackById(slots.dataset.rkSlots);
            var u = dropUFromEvent(e, slots, rack);
            var hU = drag.kind === 'template' ? drag.tpl.u : itemHeight(drag);
            var payload = drag;
            clearGhost();
            drag = null;
            if (!rack) return;

            if (payload.kind === 'template') {
                if (!isRangeFree(rack, u, payload.tpl.u, null)) {
                    var nearTpl = nearestFreeU(rack, u, payload.tpl.u, null);
                    if (nearTpl < 0) { toast('Spazio insufficiente per ' + payload.tpl.u + 'U in ' + rack.name); return; }
                    u = nearTpl;
                }
                var item = makeItemFromTemplate(payload.tpl, u);
                rack.items.push(item);
                state.selectedRackId = rack.id;
                state.selectedItemId = item.id;
                saveState(); renderAll(); scrollToItem(item.id);
                toast('Installato ' + item.title + ' in U' + u);
            } else {
                var srcRack = rackById(payload.rackId);
                if (!srcRack) return;
                var moving = null;
                (srcRack.items || []).forEach(function (it) { if (it.id === payload.itemId) moving = it; });
                if (!moving) return;
                var ignore = srcRack.id === rack.id ? moving.id : null;
                if (!isRangeFree(rack, u, moving.u, ignore, moving.face)) {
                    var nearMove = nearestFreeU(rack, u, moving.u, ignore, moving.face);
                    if (nearMove < 0) { toast('Nessuna posizione libera per ' + moving.u + 'U in ' + rack.name); return; }
                    u = nearMove;
                }
                srcRack.items = srcRack.items.filter(function (it) { return it.id !== moving.id; });
                moving.startU = u;
                rack.items.push(moving);
                state.selectedRackId = rack.id;
                state.selectedItemId = moving.id;
                saveState(); renderAll(); scrollToItem(moving.id);
            }
        });

        document.addEventListener('keydown', function (e) {
            if (!els.view || !els.view.classList.contains('active')) return;
            var t = e.target;
            var typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
            if (typing) return;
            if (e.key === 'Delete' && state.selectedItemId) {
                e.preventDefault();
                deleteItem(state.selectedRackId, state.selectedItemId);
            }
            if (e.key === 'Escape') showSchemaView();
        });
    }

    function nearestFreeU(rack, u, h, ignoreId, face) {
        for (var d = 1; d <= rack.totalU; d++) {
            if (isRangeFree(rack, u + d, h, ignoreId, face)) return u + d;
            if (isRangeFree(rack, u - d, h, ignoreId, face)) return u - d;
        }
        return -1;
    }

    function bindBoardDrag() {
        if (!els.canvas) return;
        els.canvas.addEventListener('pointerdown', function (e) {
            if (e.button !== 0) return;
            if (e.target.closest('[data-rk-action]')) return;
            var noteHead = e.target.closest('.rk-note-head');
            var head = e.target.closest('.rk-head');
            if (!noteHead && !head) return;
            var wrap = noteHead ? noteHead.closest('[data-rk-note]') : head.closest('[data-rk-rack-wrap]');
            if (!wrap) return;
            var model = noteHead ? findNote(wrap.dataset.rkNote) : rackById(wrap.dataset.rkRackWrap);
            if (!model) return;
            e.preventDefault();
            var startX = e.clientX, startY = e.clientY;
            var origX = num(model.x, 24), origY = num(model.y, 24);
            var moved = false;
            wrap.classList.add('rk-dragging');
            function onMove(ev) {
                var dz = rkZoom || 1;
                var dx = (ev.clientX - startX) / dz, dy = (ev.clientY - startY) / dz;
                if (!moved && Math.abs(dx) + Math.abs(dy) < 3) return;
                moved = true;
                var nx = Math.max(0, Math.round((origX + dx) / 4) * 4);
                var ny = Math.max(0, Math.round((origY + dy) / 4) * 4);
                model.x = nx;
                model.y = ny;
                wrap.style.left = nx + 'px';
                wrap.style.top = ny + 'px';
            }
            function onUp() {
                document.removeEventListener('pointermove', onMove);
                document.removeEventListener('pointerup', onUp);
                document.removeEventListener('pointercancel', onUp);
                wrap.classList.remove('rk-dragging');
                if (!moved) return;
                updateBoardFromDom();
                saveState();
            }
            document.addEventListener('pointermove', onMove);
            document.addEventListener('pointerup', onUp);
            document.addEventListener('pointercancel', onUp);
        });
    }

    function itemHeight(payload) {
        var rack = rackById(payload.rackId);
        if (!rack) return 1;
        for (var i = 0; i < rack.items.length; i++) if (rack.items[i].id === payload.itemId) return rack.items[i].u;
        return 1;
    }

    function dropUFromEvent(e, slots, rack) {
        var rect = slots.getBoundingClientRect();
        var dz = rkZoom || 1;
        var idx = Math.floor(((e.clientY - rect.top) / dz) / U_PX);
        idx = clamp(idx, 0, rack.totalU - 1);
        var u = state.bottomUp ? rack.totalU - idx : idx + 1;
        var hU = drag && drag.kind === 'template' ? drag.tpl.u : (drag ? itemHeight(drag) : 1);
        return state.bottomUp
            ? clamp(u, hU, rack.totalU)
            : clamp(u, 1, rack.totalU - hU + 1);
    }

    function showGhost(slots, rack, u, hU, ok) {
        if (!els.ghost) {
            els.ghost = document.createElement('div');
            els.ghost.className = 'rk-drop-ghost';
            slots.appendChild(els.ghost);
        }
        if (els.ghost.parentNode !== slots) slots.appendChild(els.ghost);
        var top = state.bottomUp ? (rack.totalU - (u + hU - 1)) * U_PX : (u - 1) * U_PX;
        els.ghost.style.top = top + 'px';
        els.ghost.style.height = (hU * U_PX) + 'px';
        els.ghost.classList.toggle('err', !ok);
    }
    function clearGhost() {
        if (els.ghost && els.ghost.parentNode) els.ghost.parentNode.removeChild(els.ghost);
        els.ghost = null;
    }


    /* ---------------------------------------------------------------------- */
    /* 15b. Esportazione PDF: pagine armadi                                   */
    /* ---------------------------------------------------------------------- */
    function hexRgb(hex) {
        var h = String(hex || '#38bdf8').replace('#', '');
        if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
        var n = parseInt(h, 16);
        if (isNaN(n)) return [56, 189, 248];
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }

    function pdfHeader(doc, pageW, title, sub) {
        doc.setFillColor(15, 23, 42);
        doc.rect(0, 0, pageW, 16, 'F');
        doc.setTextColor(0, 229, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.text(String(title).slice(0, 92), 12, 10.5);
        if (sub) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.5);
            doc.setTextColor(148, 163, 184);
            doc.text(String(sub).slice(0, 120), pageW - 12, 10.5, { align: 'right' });
        }
        doc.setTextColor(30, 30, 30);
    }

    function pdfTableHead(doc, cols, y) {
        doc.setFillColor(235, 240, 248);
        doc.rect(12, y - 4.2, doc.internal.pageSize.getWidth() - 24, 6.2, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.6);
        doc.setTextColor(30, 41, 59);
        cols.forEach(function (c) { doc.text(c.label, c.x, y); });
        doc.setTextColor(30, 30, 30);
        return y + 6;
    }

    function pdfCut(v, n) {
        var s = String(v == null ? '' : v);
        return s.length > n ? s.slice(0, n) : s;
    }

    /* Elevazione di un armadio nella tavola PDF (fronte o retro) */
    function drawFaceRack(doc, rack, x, top, w, maxH, isRear, numFor) {
        var totalU = Math.max(1, rack.totalU);
        var uH = Math.min(3.4, maxH / totalU);
        var h = uH * totalU;
        var rail = 7;

        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(120, 132, 148);
        doc.rect(x, top, w, h, 'FD');
        doc.setFillColor(235, 240, 248);
        doc.rect(x, top, rail, h, 'F');
        doc.setDrawColor(30, 41, 59);
        doc.rect(x, top, w, h);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(3.4);
        var stepU = uH >= 2 ? 1 : (uH >= 1 ? 2 : 5);
        for (var u = 1; u <= totalU; u++) {
            var yy = top + (totalU - u) * uH;
            if (u > 1) {
                doc.setDrawColor(226, 232, 240);
                doc.line(x + rail, yy, x + w, yy);
            }
            if (u % stepU === 0 || u === 1) {
                doc.setTextColor(110, 122, 138);
                doc.text(String(u), x + rail - 1.2, yy + uH * 0.8, { align: 'right' });
            }
        }

        (rack.items || []).forEach(function (it) {
            if (it.internal) return;
            var face = it.face || 'both';
            if (face !== 'both' && face !== (isRear ? 'rear' : 'front')) return;
            var yTop = top + (totalU - (it.startU + it.u - 1)) * uH;
            var hgt = Math.max(0.9, it.u * uH);
            var rgb = hexRgb(it.color);
            if (isRear) {
                doc.setFillColor(Math.round(rgb[0] * 0.3 + 240 * 0.7), Math.round(rgb[1] * 0.3 + 244 * 0.7), Math.round(rgb[2] * 0.3 + 248 * 0.7));
            } else {
                doc.setFillColor(rgb[0], rgb[1], rgb[2]);
            }
            doc.setDrawColor(30, 41, 59);
            doc.rect(x + rail, yTop, w - rail, hgt, 'FD');
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(Math.max(3.2, Math.min(5.4, hgt * 0.62)));
            doc.setTextColor(15, 23, 42);
            doc.text(String(numFor[it.id] || ''), x + rail + 1.6, yTop + hgt / 2 + Math.min(1.6, hgt * 0.28));
            if (hgt >= 4.6 && (w - rail) > 24) {
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(3.3);
                doc.text(pdfCut(it.title, 15), x + rail + 6.4, yTop + hgt / 2 + 1.1);
            }
            if (isRear) {
                doc.setFillColor(90, 100, 115);
                for (var k = 0; k < 4 && (w - rail) > 14; k++) doc.circle(x + w - 3 - k * 2.4, yTop + hgt / 2, 0.5, 'F');
            }
        });

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.2);
        doc.setTextColor(15, 23, 42);
        doc.text(pdfCut(rack.name, 32), x, top + h + 4);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(4.8);
        doc.setTextColor(90, 100, 115);
        doc.text(pdfCut((rack.location || '—') + ' · ' + usedU(rack) + '/' + totalU + 'U', 34), x, top + h + 7.4);
        return h;
    }

    /* ---------------------------------------------------------------------- */
    /* 15a. Note del canvas armadi nelle tavole PDF                            */
    /* ---------------------------------------------------------------------- */
    function noteTextLines(doc, text, w) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.2);
        var maxW = Math.max(20, w - 6);
        var out = [];
        String(text == null ? '' : text).split(/\r?\n/).forEach(function (par) {
            var t = par.replace(/\s+$/, '');
            if (!t.trim()) { out.push(' '); return; }
            out = out.concat(doc.splitTextToSize(t, maxW));
        });
        return out.length ? out : [' '];
    }

    function noteCardHeight(lines) {
        return 7.8 + lines.length * 2.9 + 1.6;
    }

    function drawNoteCard(doc, note, no, x, y, w) {
        var lines = noteTextLines(doc, note.text, w);
        var h = noteCardHeight(lines);
        doc.setFillColor(255, 250, 233);
        doc.setDrawColor(226, 196, 128);
        doc.rect(x, y, w, h, 'FD');
        doc.setFillColor(251, 191, 36);
        doc.rect(x, y, 1.4, h, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(5.8);
        doc.setTextColor(146, 103, 12);
        doc.text('NOTA ' + no, x + 3.6, y + 4.1);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.2);
        doc.setTextColor(40, 40, 40);
        doc.text(lines, x + 3.6, y + 8);
        doc.setTextColor(30, 30, 30);
        doc.setDrawColor(30, 41, 59);
        return h;
    }

    /* Colonna di note accanto alle elevazioni: restituisce quelle che non entrano */
    function drawNotesColumn(doc, notes, x, w, top, bottom, label, firstNo) {
        var no = firstNo || 1;
        var rest = notes.slice();
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.4);
        doc.setTextColor(146, 103, 12);
        doc.text(pdfCut(label, 44), x, top + 4);
        var y = top + 7.6;
        while (rest.length) {
            var lines = noteTextLines(doc, rest[0].text, w);
            var h = noteCardHeight(lines);
            if (y + h > bottom) break;
            drawNoteCard(doc, rest[0], no, x, y, w);
            y += h + 2.4;
            no++;
            rest.shift();
        }
        return { rest: rest, nextNo: no };
    }

    /* Note che non entrano nella colonna: proseguono su pagine dedicate */
    function drawNotesPages(doc, notes, headTitle, sub, pageW, pageH, M, firstNo) {
        var no = firstNo || 1;
        var rest = notes.slice();
        while (rest.length) {
            doc.addPage();
            pdfHeader(doc, pageW, headTitle + ' · note del canvas armadi', sub);
            var y = 24;
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9);
            doc.setTextColor(15, 23, 42);
            doc.text('Note del canvas armadi (continua)', M, y);
            y += 6;
            var drew = 0;
            while (rest.length) {
                var lines = noteTextLines(doc, rest[0].text, pageW - 2 * M);
                var h = noteCardHeight(lines);
                if (y + h > pageH - 12) break;
                drawNoteCard(doc, rest[0], no, M, y, pageW - 2 * M);
                no++;
                y += h + 2.4;
                drew++;
                rest.shift();
            }
            if (!drew) break;
        }
    }

    /* ---------------------------------------------------------------------- */
    /* 15b. Rendering del canvas armadi nell'export PDF                        */
    /* ---------------------------------------------------------------------- */
    /* html2canvas non applica in modo affidabile i transform percentuali
       (es. translateY(-50%)) usati per centrare le etichette degli apparati:
       le disegna spostate e l'overflow:hidden del box le taglia. Prima della
       cattura "cuociamo" le traslazioni in coordinate px, poi ripristiniamo. */
    function bakeCanvasTransforms(root) {
        var undo = [];
        if (!root || typeof root.querySelectorAll !== 'function') return function () {};
        var nodes = root.querySelectorAll('*');
        for (var i = 0; i < nodes.length; i++) {
            var node = nodes[i];
            var cs = null;
            try { cs = window.getComputedStyle(node); } catch (e) { cs = null; }
            if (!cs || !cs.transform || cs.transform === 'none') continue;
            var m = cs.transform.match(/^matrix\(([^)]+)\)$/);
            if (!m) continue;
            var v = m[1].split(',').map(function (x) { return parseFloat(x); });
            if (v.length < 6) continue;
            if (Math.abs(v[0] - 1) > 0.0001 || Math.abs(v[3] - 1) > 0.0001 ||
                Math.abs(v[1]) > 0.0001 || Math.abs(v[2]) > 0.0001) continue;
            var dx = v[4] || 0, dy = v[5] || 0;
            if (!dx && !dy) continue;
            undo.push({
                node: node, transform: node.style.transform,
                top: node.style.top, bottom: node.style.bottom,
                left: node.style.left, right: node.style.right
            });
            node.style.transform = 'none';
            if (dy) {
                if (cs.top !== 'auto' && !isNaN(parseFloat(cs.top))) node.style.top = (parseFloat(cs.top) + dy) + 'px';
                else if (cs.bottom !== 'auto' && !isNaN(parseFloat(cs.bottom))) node.style.bottom = (parseFloat(cs.bottom) - dy) + 'px';
            }
            if (dx) {
                if (cs.left !== 'auto' && !isNaN(parseFloat(cs.left))) node.style.left = (parseFloat(cs.left) + dx) + 'px';
                else if (cs.right !== 'auto' && !isNaN(parseFloat(cs.right))) node.style.right = (parseFloat(cs.right) - dx) + 'px';
            }
        }
        return function () {
            undo.forEach(function (u) {
                u.node.style.transform = u.transform;
                u.node.style.top = u.top;
                u.node.style.bottom = u.bottom;
                u.node.style.left = u.left;
                u.node.style.right = u.right;
            });
        };
    }

    /* html2canvas ritaglia il testo delle etichette con overflow:hidden usando
       una metrica di riga sbagliata. Durante la cattura togliamo il clip e
       tronchiamo il testo a mano, così l'etichetta resta leggibile e intera. */
    function prepareCanvasLabels(root) {
        var undo = [];
        if (!root || typeof root.querySelectorAll !== 'function') return function () {};
        var tags = root.querySelectorAll('.rk-item-tag, .rk-item-badge');
        for (var i = 0; i < tags.length; i++) {
            var tag = tags[i];
            var original = tag.textContent;
            var text = original;
            undo.push({ node: tag, text: original, overflow: tag.style.overflow, textOverflow: tag.style.textOverflow });
            tag.style.overflow = 'visible';
            tag.style.textOverflow = 'clip';
            var guard = 0;
            while (tag.scrollWidth > tag.clientWidth + 1 && text.length > 1 && guard++ < 240) {
                text = text.slice(0, -1).replace(/[\s·\/-]+$/, '');
                tag.textContent = text + '…';
            }
        }
        return function () {
            undo.forEach(function (u) {
                u.node.textContent = u.text;
                u.node.style.overflow = u.overflow;
                u.node.style.textOverflow = u.textOverflow;
            });
        };
    }

    function captureRackCanvas() {
        return new Promise(function (resolve) {
            var el = els && els.canvas;
            var view = els && els.view;
            if (!el || typeof window.html2canvas !== 'function') { resolve(null); return; }
            var hidden = !!(view && window.getComputedStyle(view).display === 'none');
            var saved = null;
            var prevZoom = rkZoom;
            var restored = false;
            function restore() {
                if (restored) return;
                restored = true;
                setRackZoom(prevZoom);
                if (saved && view) {
                    view.style.display = saved.display;
                    view.style.position = saved.position;
                    view.style.left = saved.left;
                    view.style.top = saved.top;
                    view.style.width = saved.width;
                    view.style.height = saved.height;
                    view.style.zIndex = saved.zIndex;
                    view.style.pointerEvents = saved.pointerEvents;
                }
            }
            try {
                if (hidden) {
                    saved = {
                        display: view.style.display, position: view.style.position,
                        left: view.style.left, top: view.style.top,
                        width: view.style.width, height: view.style.height,
                        zIndex: view.style.zIndex, pointerEvents: view.style.pointerEvents
                    };
                    view.style.display = 'flex';
                    view.style.position = 'fixed';
                    view.style.left = '-20000px';
                    view.style.top = '0px';
                    view.style.width = '1600px';
                    view.style.height = '1200px';
                    view.style.zIndex = '-1';
                    view.style.pointerEvents = 'none';
                }
                setRackZoom(1);
                var ext = boardExtents();
                var w = Math.max(320, Math.round(ext.w + 120));
                var h = Math.max(240, Math.round(ext.h + 110));
                el.style.zoom = '1';
                el.style.width = w + 'px';
                el.style.height = h + 'px';
                var scale = Math.min(2, Math.max(1, 2400 / Math.max(600, w)));
                window.setTimeout(function () {
                    var undoTransforms = bakeCanvasTransforms(el);
                    var undoLabels = prepareCanvasLabels(el);
                    window.html2canvas(el, {
                        backgroundColor: '#080d16', scale: scale, logging: false,
                        useCORS: true, width: w, height: h
                    }).then(function (cv) {
                        undoLabels();
                        undoTransforms();
                        restore();
                        resolve(cv || null);
                    }).catch(function () {
                        undoLabels();
                        undoTransforms();
                        restore();
                        resolve(null);
                    });
                }, 80);
            } catch (e) {
                restore();
                resolve(null);
            }
        });
    }

    function addRackCanvasPage(doc, cv, title, sub) {
        var pageW = doc.internal.pageSize.getWidth();
        var pageH = doc.internal.pageSize.getHeight();
        var M = 12;
        doc.addPage();
        pdfHeader(doc, pageW, title + ' — Armadi rack: vista del canvas', sub);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        doc.text("Vista d'insieme del canvas armadi", M, 24);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.6);
        doc.setTextColor(70, 80, 95);
        doc.text(doc.splitTextToSize('Rendering del canvas della vista Armadi Rack 19": armadi, apparati, note dimensionali e note libere nella disposizione a schermo. Le tavole successive riportano le facciate frontale e posteriore con didascalie e riferimenti allo schema.', pageW - 2 * M), M, 28.6);
        var availW = pageW - 2 * M;
        var availH = pageH - 42;
        var ratio = Math.min(availW / cv.width, availH / cv.height);
        var w = cv.width * ratio, h = cv.height * ratio;
        doc.addImage(cv.toDataURL('image/jpeg', 0.9), 'JPEG', M + (availW - w) / 2, 34.5, w, h);
    }

    /* ---------------------------------------------------------------------- */
    /* 15c. Riepilogo impianto: prima pagina del PDF                           */
    /* ---------------------------------------------------------------------- */
    function drawImpiantoSummaryPage(doc, title, sub) {
        if (!doc) return;
        var pageW = doc.internal.pageSize.getWidth();
        var pageH = doc.internal.pageSize.getHeight();
        var M = 12;
        var headTitle = title + ' — Riepilogo impianto';
        var racks = (state && Array.isArray(state.racks)) ? state.racks : [];
        var sNodes = schemaNodes();
        var sConns = schemaConnections();
        var canvasNotes = (state && Array.isArray(state.notes))
            ? state.notes.filter(function (n) { return String(n.text || '').trim(); })
            : [];
        var totalItems = 0, totalWeight = 0, totalUsedU = 0, totalCapU = 0, linkedItems = 0, cableSet = {};
        racks.forEach(function (r) {
            totalItems += (r.items || []).length;
            totalWeight += rackWeight(r);
            totalUsedU += usedU(r);
            totalCapU += r.totalU;
            (r.items || []).forEach(function (it) {
                if (it.linkedNodeId && schemaNodeById(it.linkedNodeId)) linkedItems++;
            });
            cableRowsForRack(r).forEach(function (row) {
                cableSet[(row.conn && row.conn.id) || row.code || ('i' + row.idx)] = true;
            });
        });
        var signalCount = {}, signalOrder = [];
        sConns.forEach(function (c) {
            var k = c.signalType || 'CUSTOM';
            if (!signalCount[k]) { signalCount[k] = 0; signalOrder.push(k); }
            signalCount[k]++;
        });

        var pageNo = 1;
        if (typeof doc.insertPage === 'function') doc.insertPage(1); else doc.addPage();
        pdfHeader(doc, pageW, headTitle, sub);

        function nextPage() {
            var at = pageNo + 1;
            if (typeof doc.insertPage === 'function') doc.insertPage(at); else doc.addPage();
            pageNo = at;
            pdfHeader(doc, pageW, headTitle + ' (continua)', sub);
            return 24;
        }

        var y = 24;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(15, 23, 42);
        doc.text('Riepilogo impianto', M, y);
        y += 5.4;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.2);
        doc.setTextColor(70, 80, 95);
        var introLines = doc.splitTextToSize('Sintesi del progetto: schema a blocchi, distinta cavi, armadi rack 19" e note del canvas armadi. Le pagine che seguono riportano il layout dello schema, la distinta cavi e le tavole della vista armadi (rendering del canvas, facciata frontale e posteriore).', pageW - 2 * M);
        doc.text(introLines, M, y);
        y += introLines.length * 3.3 + 4.5;

        /* ---- Schema di impianto ---- */
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.2);
        doc.setTextColor(15, 23, 42);
        doc.text('Schema di impianto', M, y);
        y += 5;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.4);
        doc.setTextColor(60, 70, 85);
        var schemaLine = 'Blocchi: ' + sNodes.length +
            '   ·   Collegamenti: ' + sConns.length +
            '   ·   Cavi: ' + (sConns.length ? 'C-01 … C-' + String(sConns.length).padStart(2, '0') : '—') +
            '   ·   Apparati in armadio collegati a un blocco: ' + linkedItems + '/' + totalItems +
            '   ·   Note del canvas armadi: ' + canvasNotes.length;
        var schemaLines = doc.splitTextToSize(schemaLine, pageW - 2 * M);
        doc.text(schemaLines, M, y);
        y += schemaLines.length * 3.4 + 1.6;
        doc.setFontSize(6.8);
        if (signalOrder.length) {
            var sigTxt = signalOrder.map(function (k) {
                var m = signalMeta(k);
                return (m && m.label ? m.label : k) + ' ×' + signalCount[k];
            }).join('  ·  ');
            var sigLines = doc.splitTextToSize('Segnali: ' + sigTxt, pageW - 2 * M);
            doc.text(sigLines, M, y);
            y += sigLines.length * 3.1 + 3;
        } else {
            doc.setTextColor(120, 132, 148);
            doc.text('Nessun collegamento nello schema: la distinta cavi sarà vuota.', M, y);
            y += 5.5;
            doc.setTextColor(60, 70, 85);
        }

        var blkCols = [
            { x: M, label: '#' },
            { x: M + 7, label: 'TIPO' },
            { x: M + 42, label: 'BLOCCO' },
            { x: M + 132, label: 'INGRESSI / USCITE' },
            { x: M + 178, label: 'HOST / SISTEMA' }
        ];
        y = pdfTableHead(doc, blkCols, y);
        if (!sNodes.length) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(6.8);
            doc.setTextColor(120, 132, 148);
            doc.text('Nessun blocco nello schema.', M, y);
            y += 5;
        }
        sNodes.forEach(function (n, i) {
            if (y > pageH - 16) { y = nextPage(); y = pdfTableHead(doc, blkCols, y); }
            if (i % 2 === 1) {
                doc.setFillColor(248, 250, 252);
                doc.rect(M, y - 4, pageW - 24, 5.4, 'F');
            }
            var host = n.hostNodeId ? schemaNodeById(n.hostNodeId) : null;
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(6.6);
            doc.setTextColor(180, 130, 10);
            doc.text(String(i + 1), M, y);
            doc.setTextColor(25, 25, 25);
            doc.text(pdfCut(n.title, 44), M + 7, y);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(6);
            doc.setTextColor(70, 80, 95);
            doc.text(pdfCut(n.type, 20), M + 42, y);
            doc.text(String((n.inputs || []).length) + ' IN / ' + String((n.outputs || []).length) + ' OUT', M + 132, y);
            doc.setTextColor(host ? 16 : 150, host ? 130 : 150, host ? 90 : 150);
            doc.text(host ? pdfCut(host.title, 32) : '—', M + 178, y);
            y += 5.4;
        });

        /* ---- Armadi rack ---- */
        y += 5;
        if (y > pageH - 46) y = nextPage();
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.2);
        doc.setTextColor(15, 23, 42);
        doc.text('Armadi rack 19"', M, y);
        y += 5;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.4);
        doc.setTextColor(60, 70, 85);
        var rackLine = racks.length
            ? 'Armadi: ' + racks.length + '   ·   Apparati: ' + totalItems +
              '   ·   U occupate: ' + totalUsedU + '/' + totalCapU +
              '   ·   Peso installato: ' + totalWeight.toFixed(1) + ' kg' +
              '   ·   Cavi riferiti agli armadi: ' + Object.keys(cableSet).length
            : 'Nessun armadio definito: la vista Armadi Rack 19" è ancora vuota.';
        var rackLines = doc.splitTextToSize(rackLine, pageW - 2 * M);
        doc.text(rackLines, M, y);
        y += rackLines.length * 3.4 + 2.6;

        if (racks.length) {
            var rackCols = [
                { x: M, label: 'ARMADIO' },
                { x: M + 74, label: 'POSIZIONE' },
                { x: M + 128, label: 'U OCC./TOT.' },
                { x: M + 160, label: 'PESO' },
                { x: M + 196, label: 'PROFONDITÀ' },
                { x: M + 226, label: 'APPARATI' }
            ];
            if (y > pageH - 24) y = nextPage();
            y = pdfTableHead(doc, rackCols, y);
            racks.forEach(function (r, i) {
                if (y > pageH - 16) { y = nextPage(); y = pdfTableHead(doc, rackCols, y); }
                if (i % 2 === 1) {
                    doc.setFillColor(248, 250, 252);
                    doc.rect(M, y - 4, pageW - 24, 5.6, 'F');
                }
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(7.4);
                doc.setTextColor(25, 25, 25);
                doc.text(pdfCut(r.name, 34), M, y);
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(7);
                doc.setTextColor(70, 80, 95);
                doc.text(pdfCut(r.location || '—', 30), M + 74, y);
                doc.text(usedU(r) + ' / ' + r.totalU, M + 128, y);
                doc.text(rackWeight(r).toFixed(1) + ' / ' + r.maxLoadKg + ' kg', M + 160, y);
                doc.text(r.widthMm + '×' + r.depthMm + ' mm', M + 196, y);
                doc.text(String((r.items || []).length), M + 226, y);
                y += 5.6;
            });
        }

        /* ---- Note del canvas armadi ---- */
        if (canvasNotes.length) {
            y += 5;
            if (y > pageH - 24) y = nextPage();
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9.2);
            doc.setTextColor(146, 103, 12);
            doc.text('Note del canvas armadi (' + canvasNotes.length + ')', M, y);
            y += 5.6;
            canvasNotes.forEach(function (n, i) {
                var lines = noteTextLines(doc, n.text, pageW - 2 * M);
                var h = noteCardHeight(lines);
                if (y + h > pageH - 12) y = nextPage();
                drawNoteCard(doc, n, i + 1, M, y, pageW - 2 * M);
                y += h + 2.4;
            });
        }
    }

    /* Tavola PDF: illustrazione del canvas armadi, una per faccia */
    function drawRackFacePage(doc, face, title, sub) {
        if (!state.racks.length) return;
        var pageW = doc.internal.pageSize.getWidth();
        var pageH = doc.internal.pageSize.getHeight();
        var M = 12;
        var isRear = face === 'rear';
        var headTitle = title + ' — Armadi rack: vista ' + (isRear ? 'POSTERIORE' : 'FRONTALE');

        var numFor = {};
        var legend = [];
        state.racks.forEach(function (rack) {
            (rack.items || []).slice().sort(function (a, b) { return b.startU - a.startU; })
                .forEach(function (it) { legend.push({ rack: rack, item: it }); });
        });
        legend.forEach(function (row, i) { row.n = i + 1; numFor[row.item.id] = i + 1; });

        doc.addPage();
        pdfHeader(doc, pageW, headTitle, sub);
        var y = 24;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        doc.text((isRear ? 'Faccia posteriore' : 'Faccia frontale') + ' del canvas armadi', M, y);
        y += 4.6;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.8);
        doc.setTextColor(70, 80, 95);
        var intro = isRear
            ? 'Alimentazione, ventole e connettori di uscita/ingresso. In ogni colonna i numeri a sinistra sono le unità U (U1 in basso); i blocchi numerati rimandano alla tabella «Spiegazione elementi e riferimenti allo schema».'
            : 'Pannelli, display e porte di ingresso. In ogni colonna i numeri a sinistra sono le unità U (U1 in basso); i blocchi numerati rimandano alla tabella «Spiegazione elementi e riferimenti allo schema».';
        doc.text(doc.splitTextToSize(intro, pageW - 2 * M), M, y);
        y += 9.5;

        var canvasNotes = (state.notes || []).filter(function (n) { return String(n.text || '').trim(); });
        var notesW = canvasNotes.length ? 58 : 0;
        var gridRight = pageW - M - (notesW ? notesW + 8 : 0);
        var rackW = 44, gap = 12, elevH = 76, rowH = elevH + 24;
        var perRow = Math.max(1, Math.floor((gridRight - M + gap) / (rackW + gap)));
        var baseY = y, start = 0, lastRows = 0;
        var notesRest = canvasNotes, noteNo = 1;

        if (canvasNotes.length) {
            var noteCol = drawNotesColumn(doc, canvasNotes, pageW - M - notesW, notesW, baseY - 4, pageH - 42,
                'Note del canvas armadi (' + canvasNotes.length + ')', 1);
            notesRest = noteCol.rest;
            noteNo = noteCol.nextNo;
        }

        while (start < state.racks.length) {
            if (start > 0) {
                doc.addPage();
                pdfHeader(doc, pageW, headTitle + ' (continua)', sub);
                baseY = 24;
            }
            var rowsFit = Math.max(1, Math.floor((pageH - baseY - 46) / rowH));
            var chunk = state.racks.slice(start, start + rowsFit * perRow);
            chunk.forEach(function (rack, i) {
                var col = i % perRow;
                var row = Math.floor(i / perRow);
                drawFaceRack(doc, rack, M + col * (rackW + gap), baseY + row * rowH, rackW, elevH, isRear, numFor);
            });
            lastRows = Math.ceil(chunk.length / perRow);
            start += chunk.length;
        }
        y = baseY + lastRows * rowH;

        /* note che non entrano nella colonna: proseguono su pagine dedicate */
        if (notesRest.length) {
            drawNotesPages(doc, notesRest, headTitle, sub, pageW, pageH, M, noteNo);
            y = pageH + 1;
        }

        /* tabella: spiegazione elementi + riferimenti allo schema */
        if (y > pageH - 46) {
            doc.addPage();
            pdfHeader(doc, pageW, headTitle + ' · elementi e riferimenti', sub);
            y = 24;
        }
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(15, 23, 42);
        doc.text('Spiegazione elementi e riferimenti allo schema', M, y);
        y += 5.5;

        var faceCols = [
            { x: M, label: '#' },
            { x: M + 7, label: 'ARMADIO' },
            { x: M + 51, label: 'U' },
            { x: M + 64, label: 'APPARATO' },
            { x: M + 132, label: 'TIPO' },
            { x: M + 162, label: 'RIF. SCHEMA' },
            { x: M + 212, label: 'NOTE / DIDASCALIA' }
        ];
        y = pdfTableHead(doc, faceCols, y);

        legend.forEach(function (row, i) {
            if (y > pageH - 14) {
                doc.addPage();
                pdfHeader(doc, pageW, headTitle + ' · elementi e riferimenti (continua)', sub);
                y = 24;
                y = pdfTableHead(doc, faceCols, y);
            }
            if (i % 2 === 1) {
                doc.setFillColor(248, 250, 252);
                doc.rect(M, y - 4, pageW - 24, 5.4, 'F');
            }
            var it = row.item;
            var node = schemaNodeById(it.linkedNodeId);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(6.6);
            doc.setTextColor(180, 130, 10);
            doc.text(String(row.n), M, y);
            doc.setTextColor(25, 25, 25);
            doc.text(pdfCut(row.rack.name, 26), M + 7, y);
            doc.setTextColor(14, 116, 144);
            doc.text('U' + it.startU + '-' + (it.startU + it.u - 1), M + 51, y);
            doc.setTextColor(25, 25, 25);
            doc.text(pdfCut(it.title, 40), M + 64, y);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(6);
            doc.setTextColor(70, 80, 95);
            doc.text(pdfCut(it.type, 17), M + 132, y);
            doc.setTextColor(node ? 16 : 150, node ? 130 : 150, node ? 90 : 150);
            doc.text(node ? pdfCut(node.title, 30) : 'non collegato', M + 162, y);
            doc.setTextColor(70, 80, 95);
            doc.text(pdfCut((it.internal ? 'interno all\'armadio · ' : (it.face === 'front' ? 'solo fronte · ' : it.face === 'rear' ? 'solo retro · ' : '')) + (it.notes || (isRear ? 'connettori, alimentazione, ventole' : 'pannello frontale, display e porte')), 42), M + 212, y);
            y += 5.4;
        });
        if (!legend.length) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7);
            doc.setTextColor(110, 122, 138);
            doc.text('Nessun apparato installato negli armadi.', M, y);
            y += 5;
        }

        /* legenda e note dimensionali */
        y += 5;
        if (y > pageH - 30) {
            doc.addPage();
            pdfHeader(doc, pageW, headTitle + ' · legenda', sub);
            y = 24;
        }
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.4);
        doc.setTextColor(15, 23, 42);
        doc.text('Legenda', M, y);
        y += 4;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.4);
        doc.setTextColor(70, 80, 95);
        doc.text(doc.splitTextToSize('Numero = riferimento nella tabella · Colore = categoria dell\'apparato · U = unità rack (1U = 44,45 mm) · Rif. schema = blocco del diagramma a blocchi collegato all\'apparato · ' +
            (isRear ? 'i cerchi sul lato destro indicano i connettori posteriori.' : 'le etichette indicano modello e posizione in unità.'), pageW - 2 * M), M, y);
        y += 8;

        state.racks.forEach(function (rack) {
            var txt = String(rack.notes || '').trim();
            if (!txt) return;
            var lines = doc.splitTextToSize('Note — ' + rack.name + ': ' + txt, pageW - 2 * M);
            if (y + lines.length * 3.4 > pageH - 10) {
                doc.addPage();
                pdfHeader(doc, pageW, headTitle + ' · note armadi', sub);
                y = 24;
            }
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(6.2);
            doc.setTextColor(120, 85, 10);
            doc.text(lines, M, y);
            y += lines.length * 3.4 + 1.6;
        });
    }

    window.bdsRackAppendPdf = async function (doc, meta) {
        try {
            if (!doc || typeof doc.addPage !== 'function') return;
            var pageW = doc.internal.pageSize.getWidth();
            var pageH = doc.internal.pageSize.getHeight();
            var M = 12;
            var title = (meta && meta.projectTitle) || 'Progetto';
            var sub = (meta && meta.projectSubtitle) || '';
            var hasRacks = !!(state && Array.isArray(state.racks) && state.racks.length);

            /* ---------------- Rendering del canvas armadi ---------------- */
            if (hasRacks) {
                var rackShot = await captureRackCanvas();
                if (rackShot) addRackCanvasPage(doc, rackShot, title, sub);
            }

            /* ---------------- Tavole del canvas: fronte e retro ---------------- */
            if (hasRacks) {
                drawRackFacePage(doc, 'front', title, sub);
                drawRackFacePage(doc, 'rear', title, sub);
            }

            /* ---------------- Una pagina per armadio ---------------- */
            (hasRacks ? state.racks : []).forEach(function (rack, ri) {
                doc.addPage();
                pdfHeader(doc, pageW, 'Armadio ' + (ri + 1) + ' — ' + rack.name + (rack.location ? ' · ' + rack.location : ''), sub);

                var top = 23;
                var elevW = 100;
                var uH = Math.min(4.6, (pageH - top - 30) / rack.totalU);
                var elevH = uH * rack.totalU;

                doc.setDrawColor(148, 163, 184);
                doc.setFillColor(248, 250, 252);
                doc.rect(M, top, elevW, elevH, 'FD');

                /* numerazione U (U1 in basso) */
                doc.setFontSize(5);
                doc.setTextColor(120, 132, 148);
                var stepU = uH >= 3.2 ? 1 : 2;
                for (var u = 1; u <= rack.totalU; u += stepU) {
                    var ty = top + (rack.totalU - u) * uH + uH * 0.72;
                    doc.setDrawColor(226, 232, 240);
                    doc.line(M + 8, top + (rack.totalU - u) * uH, M + elevW, top + (rack.totalU - u) * uH);
                    doc.text(String(u), M + 5, ty, { align: 'right' });
                }
                doc.setDrawColor(30, 41, 59);
                doc.rect(M, top, elevW, elevH);

                (rack.items || []).forEach(function (it) {
                    if (it.internal) return;
                    var face = it.face || 'both';
                    if (face !== 'both' && face !== 'front') return;
                    var yTop = top + (rack.totalU - (it.startU + it.u - 1)) * uH;
                    var hgt = it.u * uH;
                    var rgb = hexRgb(it.color);
                    doc.setFillColor(rgb[0], rgb[1], rgb[2]);
                    doc.setDrawColor(30, 41, 59);
                    doc.rect(M + 8, yTop, elevW - 8, hgt, 'FD');

                    doc.setFont('helvetica', 'bold');
                    doc.setFontSize(Math.max(5, Math.min(7, hgt * 0.4)));
                    doc.setTextColor(15, 23, 42);
                    doc.text(String(it.title).slice(0, 40), M + 11, yTop + hgt / 2 + (hgt > 6 ? -0.4 : 1.1));

                    if (hgt >= 5.4) {
                        var node = schemaNodeById(it.linkedNodeId);
                        doc.setFont('helvetica', 'normal');
                        doc.setFontSize(5);
                        doc.setTextColor(30, 41, 59);
                        doc.text(('U' + it.startU + '-' + (it.startU + it.u - 1) + ' · ' + it.u + 'U · ' + it.depth + ' mm · ' + it.weight + ' kg' +
                            (node ? ' · schema: ' + node.title : '')).slice(0, 64), M + 11, yTop + hgt / 2 + 2.6);
                    }
                });

                doc.setFont('helvetica', 'normal');
                doc.setFontSize(6.6);
                doc.setTextColor(90, 100, 115);
                doc.text('Fronte · numerazione dal basso (U1 in basso) · ' + rack.totalU + 'U · ' + rack.widthMm + '×' + rack.depthMm + ' mm', M, top + elevH + 5);
                var rackNotes = String(rack.notes || '').trim();
                if (rackNotes) {
                    var nl = doc.splitTextToSize(rackNotes, elevW);
                    doc.text(nl.slice(0, 4), M, top + elevH + 9.5);
                }

                /* colonna destra: apparati */
                var cx = M + elevW + 8;
                var cw = pageW - cx - M;
                var ry = top - 4;
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(9);
                doc.setTextColor(15, 23, 42);
                doc.text('Apparati installati (' + (rack.items || []).length + ')', cx, ry);
                ry += 5;
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(7);
                doc.setTextColor(70, 80, 95);
                doc.text('U occupate ' + usedU(rack) + '/' + rack.totalU + ' · libere ' + (rack.totalU - usedU(rack)) +
                    ' · peso ' + rackWeight(rack).toFixed(1) + '/' + rack.maxLoadKg + ' kg', cx, ry);
                ry += 7;

                var itemCols = [
                    { x: cx, label: 'U' },
                    { x: cx + 14, label: 'APPARATO' },
                    { x: cx + 88, label: 'TIPO' },
                    { x: cx + 116, label: 'PROF.' },
                    { x: cx + 132, label: 'PESO' },
                    { x: cx + 146, label: 'SCHEMA' }
                ];
                ry = pdfTableHeadCols(doc, itemCols, ry, cw, cx);
                var sorted = (rack.items || []).slice().sort(function (a, b) { return b.startU - a.startU; });
                sorted.forEach(function (it, i) {
                    if (ry > pageH - 16) {
                        doc.addPage();
                        pdfHeader(doc, pageW, 'Armadio ' + (ri + 1) + ' — ' + rack.name + ' (continua)', sub);
                        ry = 24;
                        ry = pdfTableHeadCols(doc, itemCols, ry, cw, cx);
                    }
                    if (i % 2 === 1) {
                        doc.setFillColor(248, 250, 252);
                        doc.rect(cx, ry - 4, cw, 5.4, 'F');
                    }
                    var node = schemaNodeById(it.linkedNodeId);
                    doc.setFont('helvetica', 'bold');
                    doc.setFontSize(7);
                    doc.setTextColor(14, 116, 144);
                    doc.text('U' + it.startU + '-' + (it.startU + it.u - 1), cx, ry);
                    doc.setTextColor(25, 25, 25);
                    doc.text(String(it.title).slice(0, 40), cx + 14, ry);
                    doc.setFont('helvetica', 'normal');
                    doc.setFontSize(6.4);
                    doc.setTextColor(70, 80, 95);
                    doc.text(String(it.type).slice(0, 16), cx + 88, ry);
                    doc.text(it.depth + 'mm', cx + 116, ry);
                    doc.text(it.weight + 'kg', cx + 132, ry);
                    doc.setTextColor(16, 130, 90);
                    doc.text(node ? String(node.title).slice(0, 20) : '—', cx + 146, ry);
                    ry += 5.4;
                });

                /* ---------------- Distinta cavi dell'armadio ---------------- */
                var rows = cableRowsForRack(rack);
                if (rows.length) {
                    doc.addPage();
                    pdfHeader(doc, pageW, 'Armadio ' + (ri + 1) + ' — ' + rack.name + ' · Distinta cavi e riferimenti allo schema', sub);
                    var cy = 24;
                    doc.setFont('helvetica', 'bold');
                    doc.setFontSize(9);
                    doc.setTextColor(15, 23, 42);
                    doc.text('Cavi dell\'armadio (' + rows.length + ')', M, cy);
                    cy += 7;

                    var colDefs = [
                        { x: M, label: 'CAVO' },
                        { x: M + 34, label: 'SEGNALE' },
                        { x: M + 72, label: 'DA (APPARATO · PORTA)' },
                        { x: M + 152, label: 'A (APPARATO · PORTA)' },
                        { x: M + 232, label: 'CONNETTORI' }
                    ];
                    cy = pdfTableHead(doc, colDefs, cy);

                    rows.forEach(function (row, i) {
                        if (cy > pageH - 16) {
                            doc.addPage();
                            pdfHeader(doc, pageW, 'Armadio ' + (ri + 1) + ' — ' + rack.name + ' · Distinta cavi (continua)', sub);
                            cy = 22;
                            cy = pdfTableHead(doc, colDefs, cy);
                        }
                        if (i % 2 === 1) {
                            doc.setFillColor(248, 250, 252);
                            doc.rect(M, cy - 4, pageW - 24, 5.6, 'F');
                        }
                        var fromLabel = (row.fromItem ? row.fromItem.title : row.fromNode.title);
                        var toLabel = (row.toItem ? row.toItem.title : row.toNode.title);
                        var fromPort = row.fromPort ? (row.fromPort.label || row.fromPort.alias || 'OUT') : '—';
                        var toPort = row.toPort ? (row.toPort.label || row.toPort.alias || 'IN') : '—';
                        var conns = [];
                        if (row.fromPort) conns.push(connectorLabel(connectorKey(row.fromPort)));
                        if (row.toPort) conns.push(connectorLabel(connectorKey(row.toPort)));

                        doc.setFont('helvetica', 'bold');
                        doc.setFontSize(7.2);
                        doc.setTextColor(180, 130, 10);
                        doc.text(String(row.code).slice(0, 18), M, cy);
                        doc.setFont('helvetica', 'normal');
                        doc.setTextColor(70, 80, 95);
                        doc.setFontSize(6.6);
                        doc.text(String(row.signal).slice(0, 20), M + 34, cy);
                        doc.setTextColor(25, 25, 25);
                        doc.text((String(fromLabel) + ' · ' + String(fromPort)).slice(0, 52), M + 72, cy);
                        doc.text((String(toLabel) + ' · ' + String(toPort)).slice(0, 52), M + 152, cy);
                        doc.setTextColor(70, 80, 95);
                        doc.text(conns.join(' → ').slice(0, 34), M + 232, cy);
                        cy += 5.6;
                    });
                }
            });

            /* ---------------- Riepilogo impianto: prima pagina ---------------- */
            drawImpiantoSummaryPage(doc, title, sub);
        } catch (err) {
            if (window.console && console.warn) console.warn('PDF armadi non generato:', err);
        }
    };

    function pdfTableHeadCols(doc, cols, y, w, x0) {
        doc.setFillColor(235, 240, 248);
        doc.rect(x0, y - 4.2, w, 6.2, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.4);
        doc.setTextColor(30, 41, 59);
        cols.forEach(function (c) { doc.text(c.label, c.x, y); });
        doc.setTextColor(30, 30, 30);
        return y + 6;
    }

    /* ---------------------------------------------------------------------- */
    /* 15c. Zoom, manina ed esplora sul canvas armadi                         */
    /* ---------------------------------------------------------------------- */
    function rackActive() {
        return !!(els.view && els.view.classList.contains('active'));
    }

    function updateRackZoomLabel() {
        var lbl = document.getElementById('zoom-percent-label');
        if (lbl && rackActive()) lbl.textContent = Math.round((rkZoom || 1) * 100) + '%';
    }

    function setRackZoom(z) {
        rkZoom = clamp(Math.round(Number(z || 1) * 100) / 100, 0.3, 1.8);
        renderCanvas();
        updateRackZoomLabel();
    }

    /* Applica lo zoom al solo canvas senza ridisegnare gli armadi:
       serve al pinch, che deve restare fluido. */
    function applyRackZoomVisual() {
        if (!els.canvas || !els.scroll) return;
        var ext = boardExtents();
        var z = rkZoom || 1;
        els.canvas.style.zoom = String(z);
        els.canvas.style.width = Math.max(ext.w + 160, (els.scroll.clientWidth - 40) / z) + 'px';
        els.canvas.style.height = Math.max(ext.h + 140, (els.scroll.clientHeight - 40) / z) + 'px';
        updateRackZoomLabel();
    }

    /* Pinch a due dita sul canvas armadi: zoom del canvas con il punto
       sotto le dita fermo, senza toccare l'interfaccia. */
    function setupRackTouchZoom() {
        if (!els.scroll || els.scroll.__bdsRackPinch) return;
        els.scroll.__bdsRackPinch = true;
        var PAD = 20;
        var pinch = null;

        function dist(a, b) {
            var dx = b.clientX - a.clientX;
            var dy = b.clientY - a.clientY;
            return Math.max(10, Math.sqrt(dx * dx + dy * dy));
        }
        function mid(a, b) {
            return { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 };
        }
        function begin(e) {
            if (!rackActive() || e.touches.length !== 2) return;
            var r = els.scroll.getBoundingClientRect();
            var m = mid(e.touches[0], e.touches[1]);
            var z = rkZoom || 1;
            pinch = { dist: dist(e.touches[0], e.touches[1]), zoom: z };
            pinch.cx = (els.scroll.scrollLeft + (m.x - r.left) - PAD) / z;
            pinch.cy = (els.scroll.scrollTop + (m.y - r.top) - PAD) / z;
            els.scroll.__bdsRackPinchOn = true;
            e.preventDefault();
        }
        function move(e) {
            if (!pinch || e.touches.length !== 2) return;
            e.preventDefault();
            var r = els.scroll.getBoundingClientRect();
            var m = mid(e.touches[0], e.touches[1]);
            var z = clamp(pinch.zoom * dist(e.touches[0], e.touches[1]) / pinch.dist, 0.3, 1.8);
            rkZoom = Math.round(z * 100) / 100;
            applyRackZoomVisual();
            els.scroll.scrollLeft = pinch.cx * rkZoom + PAD - (m.x - r.left);
            els.scroll.scrollTop = pinch.cy * rkZoom + PAD - (m.y - r.top);
        }
        function end() {
            if (!pinch) return;
            pinch = null;
            els.scroll.__bdsRackPinchOn = false;
        }

        els.scroll.addEventListener('touchstart', begin, { passive: false });
        els.scroll.addEventListener('touchmove', move, { passive: false });
        els.scroll.addEventListener('touchend', end);
        els.scroll.addEventListener('touchcancel', end);
    }

    function rackZoomFit() {
        var ext = boardExtents();
        var vw = (els.scroll ? els.scroll.clientWidth : 900) - 70;
        var vh = (els.scroll ? els.scroll.clientHeight : 620) - 70;
        var z = Math.min(vw / Math.max(240, ext.w), vh / Math.max(220, ext.h));
        setRackZoom(z);
        if (els.scroll) { els.scroll.scrollLeft = 0; els.scroll.scrollTop = 0; }
    }

    function applyRackMode() {
        if (!els.view) return;
        els.view.classList.toggle('rk-focus', rackActive() && rackMode === 'view');
        if (els.scroll) els.scroll.classList.toggle('rk-pan', rackActive() && (rackMode === 'pan' || rackMode === 'view'));
        updateRackZoomLabel();
    }

    function installViewHooks() {
        if (typeof window.setMode === 'function' && !window.__bdsRackModeHook) {
            var origSetMode = window.setMode;
            window.setMode = function (mode) {
                rackMode = mode || 'select';
                var res = origSetMode.apply(this, arguments);
                applyRackMode();
                return res;
            };
            window.__bdsRackModeHook = true;
        }
        if (typeof window.zoomIn === 'function' && !window.__bdsRackZoomHook) {
            var oIn = window.zoomIn;
            var oOut = typeof window.zoomOut === 'function' ? window.zoomOut : null;
            var oReset = typeof window.zoomReset === 'function' ? window.zoomReset : null;
            var oFit = typeof window.fitDiagramToScreen === 'function' ? window.fitDiagramToScreen : null;
            window.zoomIn = function () {
                if (rackActive()) { setRackZoom((rkZoom || 1) + 0.1); return; }
                return oIn.apply(this, arguments);
            };
            if (oOut) window.zoomOut = function () {
                if (rackActive()) { setRackZoom((rkZoom || 1) - 0.1); return; }
                return oOut.apply(this, arguments);
            };
            if (oReset) window.zoomReset = function () {
                if (rackActive()) { setRackZoom(1); if (els.scroll) { els.scroll.scrollLeft = 0; els.scroll.scrollTop = 0; } return; }
                return oReset.apply(this, arguments);
            };
            if (oFit) window.fitDiagramToScreen = function () {
                if (rackActive()) { rackZoomFit(); return; }
                return oFit.apply(this, arguments);
            };
            window.__bdsRackZoomHook = true;
        }
    }

    /* ---------------------------------------------------------------------- */
    /* 15. Aggancio al progetto (export/import, recenti, PDF)                  */
    /* ---------------------------------------------------------------------- */
    function installProjectHooks() {
        /* Il PDF esporta il canvas dello schema: se siamo nei rack, torna prima allo schema. */
        if (typeof window.exportPDF === 'function') {
            var origPdf = window.exportPDF;
            window.exportPDF = function () {
                showSchemaView();
                return origPdf.apply(this, arguments);
            };
        }
    }

    /* ---------------------------------------------------------------------- */
    /* 16. Avvio                                                              */
    /* ---------------------------------------------------------------------- */
    function init() {
        var canvas = document.getElementById('canvas-container');
        if (!canvas || !canvas.parentElement) return;
        els.mainArea = canvas.parentElement;
        loadState();
        injectStyle();
        buildWorkspace();
        injectSwitcher();
        bind();
        setupRackTouchZoom();
        renderPalette();
        renderAll();
        installViewHooks();
        installProjectHooks();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
