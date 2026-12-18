# Broadcast Diagram Viewer per Android — sorgenti

Visualizzatore di sola lettura per gli schemi a blocchi e gli armadi rack creati con
Broadcast Diagram Studio. L'APK installabile è in [`../BroadcastDiagramViewer-2.2.apk`](../BroadcastDiagramViewer-2.2.apk).

Qui c'è solo il sorgente: niente librerie di compilazione, niente APK, niente cartelle
di build. Le parti pesanti si scaricano o si generano con i comandi qui sotto.

## Contenuto

```
android/
├─ AndroidManifest.xml                 manifest dell'app (package com.broadcast.diagramviewer)
├─ res/                                icona e stili
└─ src/com/broadcast/diagramviewer/
   └─ MainActivity.java                WebView che carica app/assets/index.html
app/assets/
├─ index.html                          pagina del viewer (sola lettura)
└─ vendor/                             CSS/JS/font già compilati e pronti (tailwind, font, viewer)
.android-build/
├─ viewer.js, viewer.css               logica e stili del viewer (sola lettura)
├─ viewer-src/                         script usciti dal parsing di index.html (per il transpile)
├─ tailwind.config.js, tailwind.input.css
├─ build-apk.sh                        compila e firma l'APK senza Gradle
├─ install-toolchain.sh                scarica JDK 17 + Android SDK
├─ PackApk.java                        impacchetta dex + asset nell'APK
└─ installa-toolchain.md               istruzioni manuali per l'ambiente
build/
├─ broadcast-release.jks               chiave di firma (alias "broadcast", password "broadcast2026")
└─ gen/com/broadcast/diagramviewer/R.java  risorse generate (rigenerata dalla build)
```

## Compilare l'APK

Serve un PC Windows con Git Bash. Dalla cartella `android/source`:

```bash
bash .android-build/install-toolchain.sh   # una sola volta: scarica JDK 17 e Android SDK (~1 GB)
bash .android-build/build-apk.sh           # crea ../BroadcastDiagramViewer-<versione>.apk
```

Al primo comando sono richiesti `curl` e `unzip`. La versione e il codice versione
sono in testa a `build-apk.sh` (`VERSION_NAME`, `VERSION_CODE`).

`build-apk.sh` gira senza Gradle: `aapt2` compila manifest e risorse, `javac` compila
`MainActivity.java`, `d8` crea il dex, `PackApk.java` unisce dex e `app/assets`, poi
`zipalign` e `apksigner` firmano l'APK con la chiave di `build/`.

## Ricreare gli asset del viewer

Gli asset in `app/assets/vendor/` sono già pronti e compilati. Per rigenerarli dalla
pagina sorgente servono anche `bun` e i file di `.android-build/` che non sono in
questo repository (script di preparazione, `build-web.ts`, `polyfills.js`,
`app.src.js`, fonte `viewer-src/`): vedi `.android-build/installa-toolchain.md`.

L'APK aggiunge anche il wrapper WebView: `MainActivity.java` apre `index.html` in
un `WebView` locale, con storage DOM attivo e un selettore di file vero per i `.json`.

## Note

- La chiave `build/broadcast-release.jks` serve solo a firmare l'APK: chiunque la
  legga può firmare un aggiornamento dell'app. Se cambi la chiave, chi ha già
  installato la versione precedente deve prima disinstallarla.
- `build/broadcast-release.jks` e la password in `build-apk.sh` sono quelli
  originali: non modificarli se vuoi che l'APK nuovo si installi sopra il vecchio.
