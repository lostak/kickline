#!/usr/bin/env bash
# Build Kickline Offline (android/) with the plain Android SDK tools: no Gradle, no dependencies.
# usage: android/build.sh <versionCode> <versionName> [out dir]   (needs ANDROID_HOME, build-tools 35, platform 35)
set -euo pipefail
cd "$(dirname "$0")/.."
VC="${1:?versionCode}"; VN="${2:?versionName}"; OUT="${3:-android/build/out}"
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
BT="$SDK/build-tools/35.0.0"; JAR="$SDK/platforms/android-35/android.jar"
W=android/build/work; rm -rf "$W"; mkdir -p "$W/assets/www" "$W/gen" "$W/classes" "$W/res" "$OUT"

# the game itself (the code GitHub Pages serves), minus the worldwide park index, which needs the net
# packed: 30 files at the start instead of 300 (scripts/pack.mjs; three.js is in them)
[ -d node_modules/esbuild ] || npm install --no-save --no-audit --no-fund
node scripts/pack.mjs "$W/assets/www"
cp -r vendor "$W/assets/www/" && rm "$W/assets/www/vendor/three.module.min.js"
mkdir -p "$W/assets/www/data" && echo '[]' > "$W/assets/www/data/parks.json" && echo '[]' > "$W/assets/www/data/cities.json"
# the real parks that are in the app (src/packlist.js): their map, heights and far skyline
mkdir -p "$W/assets/www/data/places" "$W/assets/www/data/packs" "$W/assets/www/data/skylines"
for id in $(node --input-type=module -e "import('./src/packlist.js').then((m) => console.log(m.PARKS.join(' ')))"); do
  cp "data/places/$id.json" "$W/assets/www/data/places/"; cp "data/packs/$id.json" "$W/assets/www/data/packs/"
  if [ -f "data/skylines/$id.json" ]; then cp "data/skylines/$id.json" "$W/assets/www/data/skylines/"; fi
done
cp -r data/pics "$W/assets/www/data/"                        # (a picture of every place for the first page, src/home.js, scripts/pics.mjs)
cp data/usual.json "$W/assets/www/data/"                       # (their weather by the day, src/usual.js)
echo "{\"versionCode\":$VC,\"versionName\":\"$VN\",\"commit\":\"$(git rev-parse --short HEAD 2>/dev/null || echo dev)\"}" > "$W/assets/www/app-version.json"

# tests only: UPDATE_URL=http://10.0.2.2:8765/version.json points the updater at a local server
cp -r android/res "$W/resin"; cp android/AndroidManifest.xml "$W/AndroidManifest.xml"
if [ -n "${UPDATE_URL:-}" ]; then
  sed -i "s#<string name=\"update_url\">[^<]*#<string name=\"update_url\">$UPDATE_URL#" "$W/resin/values/strings.xml"
  sed -i 's#<application#<application android:usesCleartextTraffic="true"#' "$W/AndroidManifest.xml"
fi
"$BT/aapt2" compile --dir "$W/resin" -o "$W/res/res.zip"
"$BT/aapt2" link -o "$W/base.apk" -I "$JAR" --manifest "$W/AndroidManifest.xml" -A "$W/assets" \
  --java "$W/gen" --min-sdk-version 26 --target-sdk-version 35 --version-code "$VC" --version-name "$VN" "$W/res/res.zip"
javac -nowarn -source 11 -target 11 -encoding UTF-8 -cp "$JAR" -d "$W/classes" $(find "$W/gen" android/src -name '*.java')
"$BT/d8" --release --min-api 26 --lib "$JAR" --output "$W" $(find "$W/classes" -name '*.class')
cp "$W/base.apk" "$W/unsigned.apk"
(cd "$W" && zip -q -j unsigned.apk classes.dex)
"$BT/zipalign" -f -p 4 "$W/unsigned.apk" "$W/aligned.apk"
cp "$W/aligned.apk" "$OUT/Kickline-unsigned.apk"
# signing: KS=<keystore> KS_PASS=<password> [KS_ALIAS]; CI signs a throwaway test copy only. The release key
# never lives in this public repo: release builds are signed outside CI (android/README.md).
if [ -n "${KS:-}" ]; then
  "$BT/apksigner" sign --ks "$KS" --ks-key-alias "${KS_ALIAS:-kickline}" --ks-pass "pass:$KS_PASS" --key-pass "pass:$KS_PASS" \
    --out "$OUT/Kickline.apk" "$W/aligned.apk"
  "$BT/apksigner" verify "$OUT/Kickline.apk"
fi
echo "{\"versionCode\":$VC,\"versionName\":\"$VN\"}" > "$OUT/build.json"
ls -la "$OUT"
