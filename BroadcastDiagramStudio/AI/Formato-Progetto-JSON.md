# Broadcast Diagram Studio — Formato del file di progetto JSON

Questo documento descrive il formato del file che il programma importa (menu **Importa JSON**)
e che viene esportato con **Esporta JSON**. Contiene tutto ciò che serve a un'intelligenza
artificiale esterna (ChatGPT, Gemini, Claude, Ollama, ecc.) oppure a una persona per scrivere a
mano lo schema di un impianto.

> **Come si usa:** il messaggio pronto per l'AI è nel file [`Prompt-per-AI.txt`](Prompt-per-AI.txt).
> Il file di esempio completo e importabile è [`Esempio-Progetto.json`](Esempio-Progetto.json).

---

## 1. Struttura generale

Il file è **un solo oggetto JSON**. Non sono ammessi commenti, virgole finali, blocchi Markdown
o testo fuori dal JSON: il programma fa `JSON.parse` e, se il file non è valido, mostra
"File JSON non valido".

```json
{
  "projectTitle": "Regia FM 1 — Studio A",
  "projectSubtitle": "Catena: playout → mixer → DSP → RDS → TX",
  "nodes": [ /* blocchi dello schema */ ],
  "connections": [ /* cavi tra i blocchi */ ],
  "panX": 0,
  "panY": 0,
  "zoomLevel": 1,
  "rackData": { /* opzionale: vista Armadi Rack */ }
}
```

### Campi di primo livello

| Campo | Obbligatorio | Tipo | Descrizione |
|---|---|---|---|
| `projectTitle` | consigliato | string | Titolo del progetto (mostrato in testa, nei recenti, nel PDF e nei nomi dei file). Default: `Senza titolo`. |
| `projectSubtitle` | no | string | Sottotitolo / descrizione breve. |
| `nodes` | **sì** | array | Blocchi dello schema. Può essere vuoto `[]`. |
| `connections` | **sì** | array | Cavi tra i blocchi. Può essere vuoto `[]`. |
| `panX`, `panY` | no | number | Spostamento del canvas in pixel. Default `0`. |
| `zoomLevel` | no | number | Zoom del canvas (0.5 – 1.8). Default `1`. |
| `rackData` | no | object | Vista **Armadi Rack** (sezione 5). Se manca, il progetto non ha armadi. |

Se `nodes` o `connections` non sono array, l'import viene rifiutato: sono i due campi che
determinano se il file è un progetto valido.

---

## 2. Blocchi (`nodes`)

Ogni elemento dell'array è un apparato / funzione dell'impianto.

```json
{
  "id": "n1",
  "type": "MIXER",
  "title": "MIXER REGIA",
  "subtitle": "Console principale",
  "icon": "fa-solid fa-sliders",
  "x": 120,
  "y": 160,
  "color": "green",
  "inputs": [
    { "id": "in-1", "label": "IN 1", "alias": "Playout", "connector": "xlr_f" }
  ],
  "outputs": [
    { "id": "out-1", "label": "PGM OUT", "alias": "AES/EBU", "connector": "xlr_m" }
  ]
}
```

| Campo | Obbligatorio | Tipo | Note |
|---|---|---|---|
| `id` | **sì** | string | Identificativo univoco nel file (es. `n1`, `mixer-1`). Usato dai cavi. |
| `type` | **sì** | string | Tipo funzionale, elenco in sezione 2.1. Determina l'icona predefinita e i gruppi nel PDF. |
| `title` | **sì** | string | Nome mostrato in maiuscolo sul blocco. Max ~24 caratteri per non andare a capo. |
| `subtitle` | no | string | Seconda riga sotto il titolo (modello, posizione, funzione). |
| `icon` | no | string | Classe Font Awesome 6: `"fa-solid fa-sliders"`. Se manca, si usa quella del `type`. |
| `x`, `y` | **sì** | number | Posizione in pixel sul canvas, origine in alto a sinistra. |
| `color` | no | string | `green`, `orange`, `purple`, `network`, `video`, `accent`, `red`, `slate`. Default `slate`. |
| `inputs` | **sì** | array | Porte di ingresso, in ordine. Può essere `[]` (es. una videocamera). |
| `outputs` | **sì** | array | Porte di uscita, in ordine. Può essere `[]` (es. un trasmettitore finale). |
| `hostNodeId` | no | string | Solo per i blocchi software (`APP_*`): id del blocco hardware su cui girano. |
| `notes` | no | string | Nota libera (non disegnata sul canvas). |

### 2.1 Valori ammessi di `type`

Audio e regia:
`SOURCE`, `MICS`, `PLAYERS`, `MIXER`, `PROCESSOR`, `SOUNDCARD`, `WORKSTATION`, `HEADPHONES`

Routing e distribuzione:
`MATRIX_NODE`, `DISTRIBUTOR`, `SPLITTER`, `AMP`, `ACTIVE_SPEAKERS`, `PASSIVE_SPEAKERS`

Convertitori audio:
`AUDIO_CONVERTER` (convertitore A/D-D/A, extender su Cat5/fibra)

RF e trasmissione:
`CODEC_IP`, `RDS`, `TRANSMITTER_ANALOG`

Rete e IT:
`ROUTER`, `ETHERNET_SWITCH`, `MODEM_4G_5G`, `WIFI_AP`, `FIREWALL`, `UPS`

Video:
`CAMERA`, `PTZ`, `VIDEO_MIXER`, `NDI_CODEC`, `VIDEO_ENCODER`, `VIDEO_MATRIX`,
`MONITOR_SCREEN` (monitor / schermo), `VIDEO_CONVERTER` (convertitore video / extender)

Software (applicazioni sulla workstation):
`APP_STREAMER`, `APP_DSP`, `APP_VIRTUAL_MIXER`, `APP_AUTOMATION`, `APP_VIDEO_SUITE`, `APP_NET_MONITOR`

Altro:
`NOTE` (blocco testo), `GENERIC` (apparato generico).

Un `type` fuori elenco non blocca l'import: il blocco viene disegnato come generico
(icona `fa-solid fa-cube`).

### 2.2 Porte (`inputs` / `outputs`)

```json
{ "id": "in-1", "label": "IN 1", "alias": "Playout", "connector": "xlr_f" }
```

| Campo | Obbligatorio | Tipo | Note |
|---|---|---|---|
| `id` | consigliato | string | Univoco all'interno del blocco (es. `in-1`, `out-2`). |
| `label` | **sì** | string | Nome breve della porta mostrato sul blocco (max ~10 caratteri). |
| `alias` | no | string | Descrizione estesa (destinazione, segnale, apparecchiatura collegata). |
| `connector` | no | string | Tipo di connettore fisico, elenco sotto. Se manca: pallino generico. |

Valori di `connector`:

| Valore | Significato |
|---|---|
| `none` | nessun connettore / pallino generico |
| `xlr_f` | XLR femmina (ingresso audio bilanciato) |
| `xlr_m` | XLR maschio (uscita audio bilanciata) |
| `jack` | Jack 6,3 mm |
| `rca` | RCA / Phono |
| `bnc_mpx` | BNC per MPX radio |
| `bnc_sdi` | BNC per video SDI |
| `rj45` | Ethernet RJ45 (LAN, Dante, AES67) |
| `hdmi` | HDMI |
| `serial` | Seriale / GPI-GPO |

I connettori servono alla vista **Armadi** e alle tavole PDF: scegliendo quelli giusti,
l'intestazione dei cavi (es. "XLR maschio → XLR femmina") si compila da sola.

---

## 3. Cavi (`connections`)

```json
{
  "id": "c1",
  "fromNode": "n1",
  "fromPort": 0,
  "toNode": "n2",
  "toPort": 0,
  "label": "PGM",
  "signalType": "DIGITAL",
  "color": "#00e5ff",
  "dash": "none",
  "arrow": "end",
  "cableCode": "C-01"
}
```

| Campo | Obbligatorio | Tipo | Note |
|---|---|---|---|
| `id` | **sì** | string | Univoco (es. `c1`). |
| `fromNode` | **sì** | string | `id` del blocco di partenza. |
| `fromPort` | **sì** | number | **Indice** (da 0) nell'array `outputs` del blocco di partenza. |
| `toNode` | **sì** | string | `id` del blocco di arrivo. |
| `toPort` | **sì** | number | **Indice** (da 0) nell'array `inputs` del blocco di arrivo. |
| `label` | no | string | Testo sul cavo (es. `PGM`, `MPX+RDS`, `Dante`). |
| `signalType` | no | string | Vedi tabella sotto. Definisce colore e tratteggio predefiniti. |
| `color` | no | string | Colore esadecimale `#rrggbb`; sovrascrive quello del `signalType`. |
| `dash` | no | string | `none` oppure tratteggio SVG, es. `"6,4"`. |
| `arrow` | no | string | `end` (freccia finale), `start`, `both`, `none`. Default `end`. |
| `cableCode` | no | string | Codice cavo esistente / etichetta. Se manca, il programma numera da solo `C-01`, `C-02`… |

### 3.1 Tipi di segnale

| `signalType` | Significato | Colore | Tratteggio |
|---|---|---|---|
| `ANALOG` | Audio analogico | `#ff3333` | `none` |
| `DIGITAL` | Audio digitale AES/EBU | `#00e5ff` | `none` |
| `MPX` | Segnale MPX (composito FM + RDS) | `#ffcc00` | `6,4` |
| `IP_DANTE` | Rete / audio IP (Dante, AES67) | `#00e676` | `none` |
| `VIDEO` | Video SDI / HDMI / NDI | `#ec4899` | `none` |
| `LAN_DATA` | LAN / dati di rete | `#3b82f6` | `none` |
| `GPI_GPO` | GPI / GPO (tally, controllo) | `#f97316` | `2,2` |
| `CUSTOM` | Personalizzato (colore scelto a mano) | `#ab47bc` | `none` |

### 3.2 Regole di collegamento

- `fromPort` deve essere un indice **esistente** in `outputs` (0 … lunghezza-1) e `toPort` un
  indice esistente in `inputs`. Riferimenti fuori intervallo non disegnano il cavo.
- Un'uscita può alimentare più ingressi (stesso `fromNode` + `fromPort`, `toPort` diversi):
  è il caso tipico della distribuzione e dello splitter.
- Un ingresso dovrebbe ricevere un solo cavo. Se ne arrivano due, il secondo resta sopra il primo.
- I cavi collegano sempre porta → porta: non si collega un blocco al blocco.

---

## 4. Coordinate e disposizione

- `x` e `y` sono pixel, con origine nell'angolo in alto a sinistra del canvas.
- Un blocco è largo circa 280 px e alto 130–200 px secondo il numero di porte: lascia almeno
  **300 px in orizzontale** e **180 px in verticale** tra un blocco e l'altro.
- Griglia consigliata: prima colonna `x = 120`, passo orizzontale `+300`, riga iniziale
  `y = 160`, passo verticale `+180`. Blocchi affiancati sulla stessa colonna partono da
  `y = 120`, `300`, `480`…
- Il segnale scorre da sinistra a destra (sorgenti → lavorazione → trasmissione). Il programma ha
  comunque **Auto-Layout** che ridispone tutto per flusso, quindi posizioni approssimative vanno bene.
- Valori negativi o sovrapposti non invalidano il file, ma rendono lo schema illeggibile.

---

## 5. Vista Armadi Rack (`rackData`, opzionale)

Sezione facoltativa: descrive gli armadi 19" della vista **Armadi**. Può essere omessa
(progetto senza armadi), oppure contenere `"racks": []` per dichiararli esplicitamente vuoti.

```json
"rackData": {
  "version": 1,
  "face": "front",
  "bottomUp": true,
  "racks": [
    {
      "id": "rack-1",
      "name": "RACK-01 — REGIA",
      "location": "Sala tecnica",
      "totalU": 42,
      "widthMm": 600,
      "depthMm": 800,
      "maxLoadKg": 400,
      "x": 24,
      "y": 24,
      "notes": "Lasciare 1U libera sopra i processori.",
      "items": [
        {
          "id": "ritem-1",
          "type": "DSP",
          "title": "PROCESSORE AUDIO DSP",
          "startU": 20,
          "u": 1,
          "depth": 320,
          "weight": 5,
          "color": "#fb923c",
          "style": "dsp",
          "linkedNodeId": "n2",
          "notes": "Collegato al blocco PROCESSORE"
        }
      ]
    }
  ],
  "notes": [
    { "id": "note-1", "x": 520, "y": 40, "w": 262, "text": "Aria condizionata sul retro" }
  ],
  "custom": []
}
```

### Armadio (`racks[]`)

| Campo | Default | Note |
|---|---|---|
| `id` | generato | Univoco nel file. |
| `name` | `RACK` | Nome dell'armadio. |
| `location` | vuoto | Locale / posizione. |
| `totalU` | `42` | Altezza in unità U (1 – 48). Valori tipici: 12, 16, 24, 32, 42. |
| `widthMm` | `600` | 600 o 800. |
| `depthMm` | `800` | Profondità in mm (400 – 1400). |
| `maxLoadKg` | `400` | Portata massima dichiarata. |
| `x`, `y` | automatiche | Posizione dell'armadio sulla tavola. Passo consigliato: 500 px. |
| `notes` | vuoto | Note dell'armadio. |
| `items` | `[]` | Apparati installati. |

### Apparato (`items[]`)

| Campo | Default | Note |
|---|---|---|
| `id` | generato | Univoco nel file. |
| `type` | `GENERIC` | Tipo dell'apparato (vedi tabella sotto). |
| `title` | `APPARATO` | Nome stampato sul pannello e nella distinta. |
| `startU` | `1` | Unità U **inferiore** occupata (1 = fondo armadio). |
| `u` | `1` | Altezza occupata in U. |
| `depth`, `weight` | 300 / 0 | Profondità (mm) e peso (kg), per ingombri e distinta. |
| `color` | `#38bdf8` | Colore del pannello `#rrggbb`. |
| `style` | `dsp` | Disegno del pannello, elenco sotto. |
| `face` | `both` | Facciata di montaggio: `both`, `front` (solo frontale), `rear` (solo posteriore). |
| `internal` | `false` | `true` = apparato interno all'armadio: occupa le U ma non viene disegnato nelle viste frontale e posteriore. |
| `linkedNodeId` | vuoto | `id` del blocco dello schema: la vista Armadi riporta porte e codici cavo. |
| `notes` | vuoto | Note dell'apparato. |

**Regole:** gli apparati non possono sovrapporsi sulla stessa facciata e devono stare dentro
`totalU` (`startU + u - 1 ≤ totalU`). Due apparati possono occupare le stesse U solo se uno è
solo frontale (`front`) e l'altro solo posteriore (`rear`); `both` occupa entrambe le facciate.
Around il programma scarta gli apparati in conflitto, quindi controlla che le unità U non si
accavallino sulla stessa facciata.

Valori consigliati di `type` / `style` (usati dalla libreria e dal disegno):

| `type` | `style` | U tipiche |
|---|---|---|
| `AUDIO_MATRIX` | `matrix` | 2 |
| `DSP`, `CONVERTER` | `dsp` | 1 |
| `CODEC_IP`, `RDS_ENCODER` | `codec` | 1 |
| `AUDIO_DIST` | `matrix` | 1 |
| `MONITOR_1U` | `monitor` | 1 |
| `RF_RX` | `rf` | 1 |
| `RF_EXCITER` | `rf` | 2 |
| `RF_SPLITTER` | `rf` | 1 |
| `SERVER_1U`, `SERVER_2U` | `server` | 1 / 2 |
| `PC_RACK` | `pc` | 4 |
| `SWITCH`, `ROUTER` | `switch` | 1 |
| `VIDEO_ROUTER` | `matrix` | 2 |
| `PATCH_XLR` | `patch_xlr` | 1 |
| `PATCH_RJ45` | `patch_rj45` | 1 |
| `PATCH_BNC` | `patch_bnc` | 1 |
| `PDU` | `pdu` | 1 |
| `UPS` | `ups` | 2 |
| `SHELF`, `SHELF_2U` | `shelf` | 1 / 2 |
| `CABLE_MGR` | `cable` | 1 |
| `BLANK` | `blank` | 1 |
| `GENERIC` | `dsp` | 1 |

`face` vale `front` (vista frontale) o `rear` (retro); `bottomUp: true` numera le U partendo dal
basso, come in un armadio reale.

---

## 6. Errori frequenti

| Sintomo | Causa |
|---|---|
| "File JSON non valido" | `nodes` o `connections` non sono array, JSON malformato, commenti nel file, testo prima/dopo le graffe. |
| Il cavo non compare | `fromPort`/`toPort` fuori intervallo o `fromNode`/`toNode` non esistono. |
| Il blocco è grigio con un cubo | `type` non presente nell'elenco: usa un tipo della sezione 2.1. |
| Etichette tagliate / blocchi sovrapposti | `title` troppo lungo o posizioni troppo vicine: rispetta i passi della sezione 4. |
| Apparato "sparito" dall'armadio | si sovrapponeva a un altro o usciva da `totalU`. |
| Il file si importa ma la vista Armadi è vuota | `rackData` assente o `racks: []`. |

---

## 7. Nota sull'importazione

- **Browser (file HTML)**: menu → *Importa JSON* (o trascina il file nella schermata iniziale).
- **App desktop**: *File → Apri* oppure *Importa JSON*.
- Se `rackData` è presente, la vista Armadi viene **sostituita** con quella del file; se manca
  viene svuotata (progetto senza armadi).
- Il campo `cableCode`, se compilato, ha la precedenza sulla numerazione automatica `C-01…`.
