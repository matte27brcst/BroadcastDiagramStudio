#!/usr/bin/env bash
# Builds a signed, installable APK for Broadcast Diagram Viewer without Gradle.
# Toolchain lives in .android-build/ (portable JDK + Android SDK cmdline-tools).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
JDK="$ROOT/.android-build/tools/jdk-17.0.21.1+2"
SDK="$ROOT/.android-build/sdk"
BT="$SDK/build-tools/34.0.0"
PLATFORM="$SDK/platforms/android-34/android.jar"

WROOT="$(cygpath -w "$ROOT")"
WJDK="$(cygpath -w "$JDK")"
WSDK="$(cygpath -w "$SDK")"
WB="$(cygpath -w "$BT")"
AAPT2="$WB/aapt2.exe"
D8="$WB/d8.bat"
ZIPALIGN="$WB/zipalign.exe"
APKSIGNER="$WB/apksigner.bat"

VERSION_NAME="2.3"
VERSION_CODE="6"
KS="$ROOT/build/broadcast-release.jks"
KS_PASS="broadcast2026"
KS_ALIAS="broadcast"
OUT="$ROOT/BroadcastDiagramViewer-$VERSION_NAME.apk"

export JAVA_HOME="$WJDK"
export PATH="$WJDK/bin:$PATH"

[ -f "$JDK/bin/javac.exe" ] && [ -f "$AAPT2" ] && [ -f "$PLATFORM" ] || {
  echo "ERRORE: ambiente di compilazione mancante.";
  echo "Lancia prima: bash .android-build/install-toolchain.sh";
  exit 1; }

echo "== 1/6 pulizia =="
rm -rf "$ROOT/build/gen" "$ROOT/build/classes" "$ROOT/build/dex" "$ROOT/build/res.zip" \
       "$ROOT/build/flat" "$ROOT/build/base.apk" "$ROOT/build/unsigned.apk" "$ROOT/build/aligned.apk"
mkdir -p "$ROOT/build/gen" "$ROOT/build/classes" "$ROOT/build/dex"

echo "== 2/6 risorse (aapt2 compile) =="
"$AAPT2" compile --dir "$WROOT\\android\\res" -o "$WROOT\\build\\res.zip"

echo "== 3/6 link manifest + assets (aapt2 link) =="
rm -rf "$ROOT/build/flat" && mkdir -p "$ROOT/build/flat"
(cd "$ROOT/build/flat" && "$WJDK/bin/jar.exe" xf "$ROOT/build/res.zip")
mapfile -t FLAT_RES < <(find "$ROOT/build/flat" -name "*.flat")
echo "risorse compilate: ${#FLAT_RES[@]}"
"$AAPT2" link \
  -o "$WROOT\\build\\base.apk" \
  -I "$WSDK\\platforms\\android-34\\android.jar" \
  --manifest "$WROOT\\android\\AndroidManifest.xml" \
  "${FLAT_RES[@]}" \
  --java "$WROOT\\build\\gen" \
  --min-sdk-version 24 \
  --target-sdk-version 34 \
  --version-code "$VERSION_CODE" \
  --version-name "$VERSION_NAME"

echo "== 4/6 compilazione Java (javac) =="
find "$ROOT/android/src" "$ROOT/build/gen" -name "*.java" | while read -r f; do cygpath -w "$f"; done > "$ROOT/build/sources.txt"
"$WJDK/bin/javac.exe" -nowarn -source 8 -target 8 -encoding UTF-8 \
  -bootclasspath "$WSDK\\platforms\\android-34\\android.jar" \
  -d "$WROOT\\build\\classes" "@$WROOT\\build\\sources.txt" 2>&1 | grep -v "bootstrap class path\|source value 8\|target value 8\|deprecat" || true
[ -f "$ROOT/build/classes/com/broadcast/diagramviewer/MainActivity.class" ] || {
  echo "ERRORE: compilazione Java fallita"; exit 1; }

echo "== 5/6 dex (d8) =="
find "$ROOT/build/classes" -name "*.class" | while read -r f; do cygpath -w "$f"; done > "$ROOT/build/classes.txt"
"$D8" --lib "$WSDK\\platforms\\android-34\\android.jar" --min-api 24 \
  --output "$WROOT\\build\\dex" "@$WROOT\\build\\classes.txt"
echo "== 5b/6 impacchetto dex + assets (percorsi con /) =="
"$WJDK/bin/java.exe" "$ROOT/.android-build/PackApk.java" \
  "$ROOT/build/base.apk" "$ROOT/build/dex/classes.dex" "$ROOT/app/assets" "$ROOT/build/unsigned.apk"
if "$WJDK/bin/jar.exe" tf "$ROOT/build/unsigned.apk" | grep -q '\\\\'; then
  echo "ERRORE: nomi asset con barre rovesciate"; exit 1
fi
echo "percorsi asset: OK"

echo "== 6/6 allineamento + firma =="
"$ZIPALIGN" -f -p 4 "$WROOT\\build\\unsigned.apk" "$WROOT\\build\\aligned.apk"

if [ ! -f "$KS" ]; then
  echo "-- creo keystore di firma self-signed --"
  "$WJDK/bin/keytool.exe" -genkeypair -v \
    -keystore "$KS" -storepass "$KS_PASS" -keypass "$KS_PASS" \
    -alias "$KS_ALIAS" -keyalg RSA -keysize 2048 -validity 10950 \
    -dname "CN=Broadcast Diagram Studio, OU=Mobile, O=Broadcast Diagram Studio, C=IT" \
    > /dev/null 2>&1
fi

"$APKSIGNER" sign --ks "$KS" --ks-key-alias "$KS_ALIAS" \
  --ks-pass "pass:$KS_PASS" --key-pass "pass:$KS_PASS" \
  --min-sdk-version 24 --v1-signing-enabled true --v2-signing-enabled true \
  --out "$WROOT\\BroadcastDiagramViewer-$VERSION_NAME.apk" \
  "$WROOT\\build\\aligned.apk"

"$APKSIGNER" verify --print-certs "$WROOT\\BroadcastDiagramViewer-$VERSION_NAME.apk"

echo
echo "APK PRONTO: $OUT"
ls -lh "$OUT"
