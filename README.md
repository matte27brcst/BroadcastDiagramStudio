# Broadcast Diagram Studio

Editor di schemi a blocchi per impianti radio, TV e regia, con vista **armadi rack 19"** integrata.
Funziona **offline** su Windows (app desktop .NET 8 + WebView2) oppure in un browser con un unico file HTML.

Schemi a blocchi con porte e cavi codificati · armadi rack con fronte/retro · distinta cavi · export PDF A4/A3 · assistente IA che scrive il progetto dal testo.

![Schema a blocchi](docs/assets/schema.png)

## Funzioni

**Schema a blocchi**
- Blocchi trascinabili dal catalogo, con porte di ingresso e uscita nominabili, alias per ogni porta.
- Tipi di connettore: XLR maschio/femmina, jack, RCA, BNC (MPX o SDI), RJ45, HDMI, seriale/GPI.
- Collega nodi porta-porta: il cavo resta agganciato alle due porte giuste. Codici cavo automatici C-01, C-02... o scritti a mano.
- Tipi di segnale con colore e tratteggio: analogico, AES/EBU, MPX, rete/Dante, video, LAN/dati, GPI/GPO, personalizzato.
- Preset di colore dei cavi personali, salvabili e richiamabili con un clic.
- Porte: si aggiungono, si duplicano e si eliminano tutte (anche restare senza ingressi o uscite).
- Blocchi nota con testo su più righe; il PDF rispetta gli a capo.
- Blocchi software (streamer, DSP, playout) agganciabili a un blocco hardware, con catene riportate nel PDF.
- Zoom, mini-mappa, percorsi del segnale a monte e a valle, auto-layout, modalità Seleziona / Vista / Manina / Collega.
- Nuovi tipi di apparato: monitor/schermo, convertitore audio/extender, convertitore video/extender.

**Armadi rack 19"**
- U totali anche fuori standard (per esempio 3U) oltre ai valori predefiniti.
- Fronte e retro di ogni apparato: due apparati diversi possono occupare le stesse U solo su lati opposti.
- Apparati interni: occupano le U ma non si vedono nelle viste.
- Trascinamento sulle U libere, riordino, duplicazione, ingombri, peso e profondità in mm.
- Apparati popolati dallo schema, con porte, connettori e codici cavo nella distinta.
- Note dell'armadio su più righe; note libere sul canvas affianco agli armadi.
- Annulla dedicato alla vista armadi, separato dalla cronologia dello schema.
- Il progetto può restare senza armadi; si possono eliminare tutti.

**Assistente IA**
- Pannello "Disegna con AI": descrivi l'impianto in italiano e l'IA restituisce il JSON del progetto, applicabile con un clic.
- Provider: Gemini, Groq, OpenAI, Ollama locale e altri. Modalità manuale per incollare il JSON di un'altra AI.

**File e PDF**
- Salva / Apri / Salva con nome (desktop) e Importa / Esporta JSON (browser). Salvataggio automatico locale, cronologia progetti recenti e preferiti.
- PDF di progetto: riepilogo impianto con legenda, schema con ID cavi, distinta cavi, tabella apparati, vista armadi con tavole fronte e retro. Formato A4 o A3 orizzontale.

## Provalo subito

- **Nel browser (nessuna installazione):** apri [`BroadcastDiagramStudio.html`](BroadcastDiagramStudio.html) con Chrome, Edge o Firefox. Il file contiene già tutte le librerie: funziona offline.
- **App desktop (Windows 10/11):** apri `BroadcastDiagramStudio/BroadcastDiagramStudio.sln` in Visual Studio 2022 ed esegui, oppure doppio clic su `BroadcastDiagramStudio/Build-Release.bat` e poi avvia `bin\Release\net8.0-windows\BroadcastDiagramStudio.exe`. Nessuna installazione e nessuna connessione richiesta; il pacchetto NuGet di WebView2 è incluso nella cartella `packages`.
- **App desktop già compilata (.NET 8, Windows):** scarica [`release/BroadcastDiagramStudio V7.rar`](release/BroadcastDiagramStudio%20V7.rar), estrailo e avvia `BroadcastDiagramStudio.exe`. Contiene anche l'interfaccia `www/`.
- **Visualizzatore Android (solo visualizzazione):** scarica [`android/BroadcastDiagramViewer-2.2.apk`](android/BroadcastDiagramViewer-2.2.apk) e installalo sul telefono. Legge i progetti JSON e mostra schemi e armadi rack. I sorgenti sono in [`android/source/`](android/source/README.md).

## Struttura del progetto

```
BroadcastDiagramStudio/               sorgenti app desktop
├─ Program.cs, AiServices.cs          avvio finestra WebView2, servizi AI (DPAPI per la chiave API)
├─ BroadcastDiagramStudio.csproj       .NET 8 / net8.0-windows / WinForms + WebView2
├─ www/index.html                      interfaccia: schema a blocchi
├─ www/libs/rack-editor.js             vista armadi rack 19" e tavole PDF
├─ www/libs/app-ai.js                  formato per l'assistente IA
├─ www/libs/app-desktop.js             integrazione con l'app desktop
├─ AI/                                 prompt, formato JSON ed esempio per le AI
└─ FUNZIONALITA.txt                    elenco completo delle funzioni
BroadcastDiagramStudio.html           versione web in un unico file (CDN + moduli inline)
release/BroadcastDiagramStudio V7.rar app desktop già compilata (.NET 8, Windows)
android/BroadcastDiagramViewer-2.2.apk visualizzatore Android (solo visualizzazione)
android/source/                       sorgenti Android: MainActivity.java, manifest, pagina viewer e script di build
docs/                                 pagina del progetto (GitHub Pages)
```

## File per le AI

Nella cartella `BroadcastDiagramStudio/AI/`:
- `Prompt-per-AI.txt` — testo da incollare in ChatGPT, Gemini o Claude per far scrivere gli schemi.
- `Formato-Progetto-JSON.md` — descrizione completa dei campi del file JSON.
- `Esempio-Progetto.json` — progetto di esempio pronto da importare.

## Licenza

[MIT](LICENSE)
