#!/usr/bin/env bash
# Reinstalls the build toolchain (portable JDK 17 + Android SDK) in .android-build/.
# Needed only when .android-build/tools or .android-build/sdk are missing.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BD="$ROOT/.android-build"
JDK="$BD/tools/jdk-17.0.21.1+2"
SDK="$BD/sdk"
BT="$SDK/build-tools/34.0.0"
TMP="$(mktemp -d)"

trap 'rm -rf "$TMP"' EXIT

echo "== 1/3 JDK 17 portabile =="
if [ -x "$JDK/bin/javac.exe" ]; then
  echo "gia presente: $JDK"
else
  mkdir -p "$BD/tools"
  curl -fL -o "$TMP/jdk17.zip" \
    "https://api.adoptium.net/v3/binary/latest/17/ga/windows/x64/jdk/hotspot/normal/eclipse"
  rm -rf "$TMP/jdk" && mkdir -p "$TMP/jdk"
  unzip -q "$TMP/jdk17.zip" -d "$TMP/jdk"
  SRC="$(find "$TMP/jdk" -maxdepth 1 -mindepth 1 -type d | head -1)"
  [ -x "$SRC/bin/javac.exe" ] || { echo "ERRORE: javac.exe non trovato nel pacchetto JDK"; exit 1; }
  rm -rf "$JDK"
  mv "$SRC" "$JDK"
  echo "installato: $JDK"
fi

echo "== 2/3 Android SDK =="
mkdir -p "$SDK/cmdline-tools"
if [ ! -f "$SDK/cmdline-tools/latest/bin/sdkmanager.bat" ]; then
  curl -fL -o "$TMP/cmdline-tools.zip" \
    "https://dl.google.com/android/repository/commandlinetools-win-11076708_latest.zip"
  rm -rf "$TMP/clt" && mkdir -p "$TMP/clt"
  unzip -q "$TMP/cmdline-tools.zip" -d "$TMP/clt"
  rm -rf "$SDK/cmdline-tools/latest"
  # il pacchetto si estrae in <tmp>/cmdline-tools/<una cartella>: serve <sdk>/cmdline-tools/latest
  SRC="$(find "$TMP/clt/cmdline-tools" -maxdepth 1 -mindepth 1 | head -1)"
  if [ -f "$SRC/bin/sdkmanager.bat" ]; then
    mv "$SRC" "$SDK/cmdline-tools/latest"
  else
    mv "$TMP/clt/cmdline-tools" "$SDK/cmdline-tools/latest"
  fi
fi

export JAVA_HOME="$(cygpath -w "$JDK")"
SDKMANAGER="$SDK/cmdline-tools/latest/bin/sdkmanager.bat"
[ -f "$SDKMANAGER" ] || { echo "ERRORE: sdkmanager non trovato in $SDKMANAGER"; exit 1; }
( yes || true ) | "$SDKMANAGER" --sdk_root="$(cygpath -w "$SDK")" \
  "platforms;android-34" "build-tools;34.0.0" > "$TMP/sdkmanager.log" 2>&1 \
  || { echo "ERRORE: sdkmanager fallito"; tail -20 "$TMP/sdkmanager.log"; exit 1; }

echo "== 3/3 controlli =="
for f in "$BT/aapt2.exe" "$BT/d8.bat" "$BT/zipalign.exe" "$BT/apksigner.bat" \
         "$SDK/platforms/android-34/android.jar" "$JDK/bin/javac.exe"; do
  [ -f "$f" ] || { echo "ERRORE: manca $f"; exit 1; }
  echo "ok: $f"
done

echo
echo "Ambiente pronto. Ora: bash .android-build/build-viewer.sh && bash .android-build/build-apk.sh"
