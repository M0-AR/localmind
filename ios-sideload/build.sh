#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$ROOT/.." && pwd)"
SDK="${IOS_SDK:-$HOME/.local/share/ios-sdks/iPhoneOS18.6.sdk}"
LD64_LLD="${LD64_LLD:-$HOME/.local/share/darwin-tools/1.0.1/bin/ld64.lld}"
CLANG="${CLANG:-/usr/local/usr/bin/clang}"
OUT="$ROOT/build"
APP="$OUT/LocalMind.app"
IPA="$OUT/localmind-ios.ipa"
SRC_WEB="${SRC_WEB:-$REPO_ROOT/dist}"
ICON="${ICON:-$REPO_ROOT/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png}"
MIN_IOS="${MIN_IOS:-17.0}"
SDK_VERSION="${SDK_VERSION:-18.6}"

for path in "$CLANG" "$LD64_LLD" "$SDK/usr/lib/libSystem.tbd"; do
  if [ ! -e "$path" ]; then
    echo "missing required tool or SDK file: $path" >&2
    exit 1
  fi
done
if [ ! -f "$SRC_WEB/index.html" ]; then
  echo "missing built web assets at $SRC_WEB; run npm run build first" >&2
  exit 1
fi
if [ ! -f "$ICON" ]; then
  echo "missing app icon: $ICON" >&2
  exit 1
fi

rm -rf "$OUT"
mkdir -p "$APP/www"
cp -R "$SRC_WEB/." "$APP/www/"

"$CLANG" \
  -target "arm64-apple-ios$MIN_IOS" \
  -isysroot "$SDK" \
  -F "$SDK/System/Library/Frameworks" \
  -O2 -fobjc-arc -fblocks -Wall -Werror \
  -c "$ROOT/App/main.m" \
  -o "$OUT/main.o"

"$LD64_LLD" \
  -arch arm64 \
  -platform_version ios "$MIN_IOS" "$SDK_VERSION" \
  -syslibroot "$SDK" \
  -F "$SDK/System/Library/Frameworks" \
  -L "$SDK/usr/lib" \
  -adhoc_codesign \
  -o "$APP/LocalMind" \
  "$OUT/main.o" \
  -lSystem -lobjc \
  -framework Foundation \
  -framework UIKit \
  -framework CoreGraphics \
  -framework CoreFoundation \
  -framework QuartzCore \
  -framework WebKit

cp "$ROOT/App/Info.plist" "$APP/Info.plist"
cp "$ICON" "$APP/AppIcon.png"
chmod +x "$APP/LocalMind"

mkdir -p "$OUT/Payload"
cp -R "$APP" "$OUT/Payload/"
(cd "$OUT" && rm -f localmind-ios.ipa && zip -qry localmind-ios.ipa Payload)
(cd "$OUT" && unzip -tq localmind-ios.ipa)
(cd "$OUT" && sha256sum localmind-ios.ipa > localmind-ios.ipa.sha256)

echo "built $IPA"
ls -lh "$IPA"
cat "$IPA.sha256"
