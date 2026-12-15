#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if [[ ! -f android/keystore.properties ]]; then
  echo "android/keystore.properties is missing." >&2
  echo "Create a release key and signing properties first; see docs/DISTRIBUTION.md." >&2
  exit 1
fi

if [[ -z "${JAVA_HOME:-}" || -z "${ANDROID_HOME:-}" ]]; then
  echo "JAVA_HOME and ANDROID_HOME must be set." >&2
  exit 1
fi

export PATH="$JAVA_HOME/bin:$PATH"

VERSION_NAME="${ANDROID_VERSION_NAME:-$(node -p "require('./package.json').version")}"
VERSION_CODE="${ANDROID_VERSION_CODE:-$(node -p "const [a,b,c]=require('./package.json').version.split('.').map(Number); a*10000+b*100+c")}"
export ANDROID_VERSION_NAME="$VERSION_NAME"
export ANDROID_VERSION_CODE="$VERSION_CODE"

echo "Building LocalMind $VERSION_NAME ($VERSION_CODE)"
npm run build
npx cap sync android
node node_modules/@cantoo/capacitor-llama/install/download-native-artifacts.js

(
  cd android
  ./gradlew clean assembleRelease bundleRelease
)

mkdir -p release
cp android/app/build/outputs/apk/release/app-release.apk release/localmind-android.apk
cp android/app/build/outputs/bundle/release/app-release.aab release/localmind-android.aab

APKSIGNER="${ANDROID_HOME}/build-tools/36.0.0/apksigner"
ZIPALIGN="${ANDROID_HOME}/build-tools/36.0.0/zipalign"

if [[ -x "$APKSIGNER" ]]; then
  "$APKSIGNER" verify --verbose --print-certs release/localmind-android.apk
else
  echo "apksigner not found at $APKSIGNER; skipping signature verification." >&2
fi

if [[ -x "$ZIPALIGN" ]]; then
  "$ZIPALIGN" -c -P 16 -v 4 release/localmind-android.apk
else
  echo "zipalign not found at $ZIPALIGN; skipping alignment verification." >&2
fi

(
  cd release
  sha256sum localmind-android.apk localmind-android.aab > SHA256SUMS
)

echo
echo "Artifacts:"
ls -lh release/localmind-android.apk release/localmind-android.aab release/SHA256SUMS
