# LocalMind iOS sideload shell

This directory builds an unsigned iOS `.ipa` on Linux without Xcode. It is a small native WebView host around the same static `dist/` web app that LocalMind serves on the web. Inference happens through `wllama`/WebAssembly, not through the native `@cantoo/capacitor-llama` pod.

This is separate from the Capacitor iOS app in `../ios/`. The Capacitor app remains the route for TestFlight, the App Store and signed Ad Hoc distribution. This shell exists so the project can publish a reproducible sideload build for development and private testing.

## Download

The current build is attached to the GitHub release as `localmind-ios.ipa`:

```text
https://github.com/M0-AR/localmind/releases/latest/download/localmind-ios.ipa
```

The IPA is unsigned. It does not install by tapping the link on an iPhone. Sign and install it with Sideloadly or AltStore using an Apple ID, or use a paid Apple Developer certificate. Free Apple IDs normally require re-signing every 7 days. TestFlight or the App Store remains the recommended route for public users.

See [docs/IOS-SIDELOAD.md](../docs/IOS-SIDELOAD.md) for the short user guide.

## Requirements

- Linux x86_64 with a Clang that can target `arm64-apple-ios`.
- `ld64.lld` 20 or newer. The `ld64.lld` bundled with a Swift toolchain can link iOS binaries but may print a warning; this build uses the xtool Darwin tools build.
- A real `iPhoneOS18.6.sdk` with frameworks and `.tbd` stubs. The SDK is not checked in because it is large and has its own license.
- A built web app in `../dist/` (`npm run build`).

The defaults used by the build container are:

```text
CLANG=/usr/local/usr/bin/clang
IOS_SDK=$HOME/.local/share/ios-sdks/iPhoneOS18.6.sdk
LD64_LLD=$HOME/.local/share/darwin-tools/1.0.1/bin/ld64.lld
```

Override any of them with environment variables if your toolchain lives elsewhere.

## Build

```bash
npm run build
./ios-sideload/build.sh
```

Or, from the `localmind-ios` container:

```bash
docker exec localmind-ios bash -lc 'cd /work && ./ios-sideload/build.sh'
```

The output is:

```text
ios-sideload/build/localmind-ios.ipa
ios-sideload/build/localmind-ios.ipa.sha256
```

`build.sh` compiles `App/main.m` with the real SDK, links two-level with `ld64.lld` and no `-undefined dynamic_lookup`, embeds the `dist/` app, writes an ad-hoc code signature, validates the zip, and prints the SHA-256.

## Verify

```bash
shasum -a 256 ios-sideload/build/localmind-ios.ipa
unzip -t ios-sideload/build/localmind-ios.ipa
llvm-objdump --macho --dylibs-used ios-sideload/build/Payload/LocalMind.app/LocalMind
llvm-objdump --macho --chained-fixups ios-sideload/build/Payload/LocalMind.app/LocalMind
```

The binary should report `NOUNDEFS`, `DYLDLINK`, `TWOLEVEL` and `PIE`; the chained imports should bind to `libSystem`, `libobjc`, `Foundation`, `CoreFoundation`, `UIKit` and `WebKit`.

## Runtime notes

- The app starts a loopback-only HTTP server, serves the bundled web app, and loads it in `WKWebView`.
- The server sends COOP/COEP/CORP headers so the web app can use `SharedArrayBuffer`.
- ATS allows only local networking and the `127.0.0.1`/`localhost` exceptions. There is no blanket arbitrary-loads exception.
- The server binds to `127.0.0.1` on a random port. It is not reachable from the LAN.
- The app is CPU-only and uses the same web model catalog as the web build. Models are cached by the WebView, not in the Capacitor `Library/Caches` path.
