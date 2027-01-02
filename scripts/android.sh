#!/usr/bin/env bash
# Builds the Android app, into target/Audio-Noter-Android.apk.
#
#   scripts/android.sh [version]
#
# Needs Java 17, the Android SDK and its NDK, with ANDROID_HOME and NDK_HOME set. Phones only update an
# app if the new one is signed with the same key. ANDROID_KEYSTORE (the file, as Base64) and
# ANDROID_KEYSTORE_PASSWORD hold it. Without them, a key is made for this one build.
#
# To make one, which asks for a new password:
#
#   openssl req -x509 -newkey rsa:2048 -days 10000 -nodes -subj "/CN=Audio Noter" \
#     -keyout key.pem -out certificate.pem
#   openssl pkcs12 -export -name audio-noter -inkey key.pem -in certificate.pem -out audio-noter.p12
#
# Keep audio-noter.p12 and the password outside of the repository. Nobody can make them again.
set -euo pipefail
cd "$(dirname "$0")/../crates/desktop"

version="${1:-$(../../scripts/version.sh)}"
project=gen/android
main="$project/app/src/main"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

# Tauri generates the project, so only what differs is kept in the repository.
rm -rf "$project"
pnpm exec tauri android init --ci
cp android/MainActivity.kt "$main/java/io/github/ajayclaugermany/audio_noter/"
pnpm exec tauri icon icon.svg --output "$work/icons" >/dev/null
cp -R "$work/icons/android/." "$main/res/"
sed -i.bak 's|^\( *\)<uses-permission android:name="android.permission.INTERNET" />|&\
\1<uses-permission android:name="android.permission.RECORD_AUDIO" />\
\1<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />|' "$main/AndroidManifest.xml"
rm "$main/AndroidManifest.xml.bak"
grep -q RECORD_AUDIO "$main/AndroidManifest.xml"

pnpm exec tauri android build --ci --apk --target "${ANDROID_TARGET:-aarch64}" \
  --config "{\"version\":\"$version\"}"

key="$work/key.jks"
if [[ -n "${ANDROID_KEYSTORE:-}" ]]; then
  base64 --decode <<<"$ANDROID_KEYSTORE" >"$key"
  export ANDROID_KEYSTORE_PASSWORD
else
  echo "warning: signed with a key for this build only, so it cannot update an installed app" >&2
  export ANDROID_KEYSTORE_PASSWORD=temporary
  keytool -genkeypair -keystore "$key" -storepass:env ANDROID_KEYSTORE_PASSWORD -alias temporary \
    -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Audio Noter" 2>/dev/null
fi
tools="$(find "$ANDROID_HOME/build-tools" -mindepth 1 -maxdepth 1 | sort --version-sort | tail -n 1)"
unsigned="$(find "$project/app/build/outputs/apk" -name '*-release-unsigned.apk')"
"$tools/zipalign" -f -P 16 4 "$unsigned" "$work/aligned.apk"
"$tools/apksigner" sign --ks "$key" --ks-pass env:ANDROID_KEYSTORE_PASSWORD \
  --out ../../target/Audio-Noter-Android.apk "$work/aligned.apk"
"$tools/apksigner" verify --print-certs ../../target/Audio-Noter-Android.apk
