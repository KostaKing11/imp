#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
SITE=${1:?folder sajta}
APP_ID=com.kosta.krug.gh
LABEL="KRUG GH"
BASE_URL=https://kostaking11.github.io/imp/krug
AJAR=${ANDROID_ALL_JAR:?putanja do android-all jar}
RJAR=/usr/lib/android-sdk/platforms/android-23/android.jar
KD=${KRUG_GH_KEYS:-/mnt/project-files/.krug-gh-kljuc}
KS=$KD/krug-gh.jks
OUT=build-gh
rm -rf $OUT && mkdir -p $OUT/gen $OUT/classes $OUT/src
if [ ! -f "$KS" ]; then
  mkdir -p "$KD"; chmod 700 "$KD"
  head -c 24 /dev/urandom | base64 | tr -dc 'a-zA-Z0-9' > "$KD/pass"; chmod 600 "$KD/pass"
  P=$(cat "$KD/pass")
  keytool -genkeypair -keystore "$KS" -storepass "$P" -keypass "$P" -alias krug -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=KRUG GH, O=Kosta" >/dev/null 2>&1
fi
P=$(cat "$KD/pass")
python3 - "$LABEL" AndroidManifest.xml $OUT/AndroidManifest.xml <<'PY'
import re, sys
label, src, dst = sys.argv[1:]
xml = open(src, encoding="utf-8").read()
xml = xml.replace('android:label="KRUG"', f'android:label="{label}"')
xml = re.sub(r'\s*<intent-filter android:autoVerify="true">.*?</intent-filter>', "", xml, flags=re.S)
open(dst, "w", encoding="utf-8").write(xml)
PY
cp -r src/. $OUT/src/
sed -i "s#static final String BASE = \"[^\"]*\";#static final String BASE = \"$BASE_URL\";#" $OUT/src/com/kosta/krug/MainActivity.java
aapt package -f -m -J $OUT/gen -M $OUT/AndroidManifest.xml -S res -I "$RJAR" --rename-manifest-package $APP_ID -F $OUT/res.apk
javac -nowarn --release 8 -encoding UTF-8 -cp "$AJAR" -d $OUT/classes $(find $OUT/src $OUT/gen -name '*.java') 2> >(grep -v "JAVA_TOOL_OPTIONS\|bootstrap classpath\|warning" >&2)
dalvik-exchange --dex --min-sdk-version=26 --output=$OUT/classes.dex $OUT/classes 2> >(grep -v JAVA_TOOL_OPTIONS >&2)
cp $OUT/res.apk $OUT/unsigned.apk
(cd $OUT && zip -q unsigned.apk classes.dex)
zipalign -f -p 4 $OUT/unsigned.apk $OUT/aligned.apk
apksigner sign --ks "$KS" --ks-pass "pass:$P" --ks-key-alias krug --key-pass "pass:$P" --out $OUT/KRUG.apk $OUT/aligned.apk 2> >(grep -v JAVA_TOOL_OPTIONS >&2)
apksigner verify $OUT/KRUG.apk 2> >(grep -v JAVA_TOOL_OPTIONS >&2)
cp $OUT/KRUG.apk "$SITE/KRUG.apk"
VC=$(grep -o 'versionCode="[0-9]*"' AndroidManifest.xml | grep -o '[0-9]*')
VN=$(grep -o 'versionName="[^"]*"' AndroidManifest.xml | cut -d'"' -f2)
printf '{"code":%s,"name":"%s","url":"KRUG.apk?v=%s"}\n' "$VC" "$VN" "$VC" > "$SITE/apk.json"
ls -la "$SITE/KRUG.apk"
