#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
T=/home/ubuntu/android-tools
AJAR=$T/pf/android-35/android.jar
RJAR=/usr/lib/android-sdk/platforms/android-23/android.jar
D8=$T/bt/android-15/lib/d8.jar
KD=$HOME/.android-krug
KS=$KD/krug-release.jks
OUT=build
rm -rf $OUT && mkdir -p $OUT/gen $OUT/classes $OUT/dex
if [ ! -f "$KS" ]; then
  mkdir -p "$KD"; chmod 700 "$KD"
  head -c 24 /dev/urandom | base64 | tr -dc 'a-zA-Z0-9' > "$KD/pass"; chmod 600 "$KD/pass"
  P=$(cat "$KD/pass")
  keytool -genkeypair -keystore "$KS" -storepass "$P" -keypass "$P" -alias krug -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=KRUG, O=Kosta" >/dev/null
fi
P=$(cat "$KD/pass")
aapt package -f -m -J $OUT/gen -M AndroidManifest.xml -S res -I "$RJAR" -F $OUT/res.apk
javac -nowarn -Xlint:-options --release 11 -encoding UTF-8 -cp "$AJAR" -d $OUT/classes $(find src $OUT/gen -name '*.java')
java -cp "$D8" com.android.tools.r8.D8 --release --min-api 26 --lib "$AJAR" --output $OUT/dex $(find $OUT/classes -name '*.class')
cp $OUT/res.apk $OUT/unsigned.apk
(cd $OUT/dex && zip -q ../unsigned.apk classes.dex)
zipalign -f -p 4 $OUT/unsigned.apk $OUT/aligned.apk
apksigner sign --ks "$KS" --ks-pass "pass:$P" --ks-key-alias krug --key-pass "pass:$P" --out $OUT/KRUG.apk $OUT/aligned.apk
apksigner verify $OUT/KRUG.apk
cp $OUT/KRUG.apk ../public/KRUG.apk
VC=$(grep -o 'versionCode="[0-9]*"' AndroidManifest.xml | grep -o '[0-9]*')
VN=$(grep -o 'versionName="[^"]*"' AndroidManifest.xml | cut -d'"' -f2)
printf '{"code":%s,"name":"%s","url":"/KRUG.apk?v=%s"}\n' "$VC" "$VN" "$VC" > ../public/apk.json
ls -la ../public/KRUG.apk
