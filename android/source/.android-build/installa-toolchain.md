# Reinstallare l'ambiente di compilazione su un nuovo PC

Serve solo per ricostruire l'APK. La build si aspetta due cartelle dentro `.android-build/`:

- `.android-build/tools/jdk-17.0.21.1+2` — JDK 17 portabile
- `.android-build/sdk` — Android SDK con `build-tools/34.0.0` e `platforms/android-34`

## Modo rapido (Git Bash su Windows)

```bash
bash .android-build/install-toolchain.sh
```

Lo script scarica il JDK 17 portabile e l'Android SDK, installa `platforms;android-34` e
`build-tools;34.0.0`, poi controlla i file.

## Passi manuali

```bash
cd .android-build
mkdir -p tools sdk

# 1) JDK 17 (Eclipse Temurin, versione portabile)
curl -L -o jdk17.zip "https://api.adoptium.net/v3/binary/latest/17/ga/windows/x64/jdk/hotspot/normal/eclipse"
unzip -q jdk17.zip -d tools
mv tools/jdk-17* tools/jdk-17.0.21.1+2

# 2) Android command line tools
curl -L -o cmdline-tools.zip "https://dl.google.com/android/repository/commandlinetools-win-11076708_latest.zip"
unzip -q cmdline-tools.zip -d sdk
mv sdk/cmdline-tools sdk/cmdline-tools/latest

# 3) build-tools 34.0.0 + platform android-34
export JAVA_HOME="$(cygpath -w "$PWD/tools/jdk-17.0.21.1+2")"
yes | sdk/cmdline-tools/latest/bin/sdkmanager.bat --sdk_root="$(cygpath -w "$PWD/sdk")" \
  "platforms;android-34" "build-tools;34.0.0"

# 4) pulizia archivi
rm -f jdk17.zip cmdline-tools.zip
```

## Controlli

```bash
ls .android-build/sdk/build-tools/34.0.0/aapt2.exe
ls .android-build/sdk/platforms/android-34/android.jar
ls .android-build/tools/jdk-17.0.21.1+2/bin/javac.exe
```

## Build

```bash
bash .android-build/build-viewer.sh
bash .android-build/build-apk.sh
```

Servono anche `bun` e `unzip`: la build usa `${FREEBUFF_BUN}` se è impostata, altrimenti `bun` nel PATH.

La chiave di firma è già nel progetto: `build/broadcast-release.jks` (password `broadcast2026`, alias `broadcast`). Se esiste, l'APK è installabile sopra le versioni precedenti.
