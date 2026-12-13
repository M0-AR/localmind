# Distribution guide

LocalMind ships through six channels: GitHub Pages, a signed Android APK, a Google Play upload bundle, an unsigned iOS sideload IPA, TestFlight/App Store for iOS, and a container image on GHCR. This document explains what each channel can and cannot do, how to build it, and how to verify it.

The stable URLs used by the app, the showcase and the QR codes are:

| Purpose | URL |
| --- | --- |
| Showcase | `https://M0-AR.github.io/localmind/preview.html` |
| Web app | `https://M0-AR.github.io/localmind/?demo=chat` |
| Android APK | `https://github.com/M0-AR/localmind/releases/latest/download/localmind-android.apk` |
| iOS sideload IPA | `https://github.com/M0-AR/localmind/releases/latest/download/localmind-ios.ipa` |
| Releases | `https://github.com/M0-AR/localmind/releases` |
| Container | `ghcr.io/m0-ar/localmind:latest` |
| iOS sideload guide | [docs/IOS-SIDELOAD.md](IOS-SIDELOAD.md) |

If you fork the repository, replace `M0-AR` and `localmind` everywhere, then regenerate the QR codes.

---

## Web: GitHub Pages

Pages serves the static build from `dist/`. The Vite `base` is `./`, so the same build works at a custom domain, at a repository subpath, and in the Docker image.

The deployment workflow is [`.github/workflows/pages.yml`](../.github/workflows/pages.yml). It runs on every push to `main` and can be triggered manually. It uses the official GitHub Pages actions, not a `gh-pages` branch.

One important limitation: GitHub Pages cannot send custom response headers. LocalMind's web inference works, but wllama cannot use `SharedArrayBuffer` for multi-threaded WebAssembly without:

```text
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

Pages therefore runs the single-threaded fallback. For the faster path, self-host with the included Docker image or any host that lets you set headers. See [SELF-HOSTING.md](SELF-HOSTING.md).

### Enabling Pages

1. Push the repository to GitHub.
2. Open **Settings → Pages**.
3. Set **Source** to **GitHub Actions**.
4. Run the Pages workflow, or push to `main`.
5. Wait for the deployment URL and open `/preview.html`.

---

## Android: direct APK

The direct APK is the fastest public install path. It is signed with the release key, not the debug key.

### Requirements

- Android 7.0 (API 24) or newer.
- `arm64-v8a` or `x86_64` device. The native inference plugin ships those ABIs.
- Enough free storage for the app plus one model (219 MB for SmolLM2 360M).
- Permission to install unknown apps if installing from a browser.

The package id is `app.localmind.chat`.

### Build a signed APK locally

Create the release key once, outside the repository:

```bash
mkdir -p ~/.local/state/localmind-release
chmod 700 ~/.local/state/localmind-release

keytool -genkeypair \
  -keystore ~/.local/state/localmind-release/localmind-release.jks \
  -alias localmind \
  -keyalg RSA \
  -keysize 4096 \
  -validity 10000 \
  -storepass "$LOCALMIND_STORE_PASSWORD" \
  -keypass "$LOCALMIND_KEY_PASSWORD" \
  -dname "CN=LocalMind, OU=Release, O=LocalMind, C=US"
```

Create `android/keystore.properties` (gitignored) with an absolute path:

```properties
storeFile=/home/you/.local/state/localmind-release/localmind-release.jks
storePassword=...
keyAlias=localmind
keyPassword=...
```

Then build and verify with one command:

```bash
export JAVA_HOME=/path/to/jdk-21
export ANDROID_HOME=/path/to/android-sdk
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"

npm run release:android
```

The script runs the web build, Capacitor sync, native-artifact download, Gradle release build, signature verification, 16 KB alignment check and checksum generation. Outputs:

```text
release/localmind-android.apk
release/localmind-android.aab
release/SHA256SUMS
```

The equivalent manual steps are in [`scripts/build-android-release.sh`](../scripts/build-android-release.sh). Do not commit the keystore, `keystore.properties`, passwords or generated release files.

### Verify before publishing

```bash
apksigner verify --verbose --print-certs localmind-android.apk
zipalign -c -P 16 -v 4 localmind-android.apk
sha256sum localmind-android.apk localmind-android.aab localmind-web.zip > SHA256SUMS
```

Install on a clean device or emulator:

```bash
adb uninstall app.localmind.chat || true
adb install localmind-android.apk
adb shell am start -n app.localmind.chat/.MainActivity
```

Test the full loop: open Models, download SmolLM2 360M, ask a question, enable airplane mode, ask another question, export the chat.

### GitHub Actions release secrets

The release workflow reads four repository secrets:

| Secret | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | `base64 -w0 localmind-release.jks` |
| `ANDROID_KEYSTORE_PASSWORD` | The store password |
| `ANDROID_KEY_ALIAS` | `localmind` |
| `ANDROID_KEY_PASSWORD` | The key password |

Set them with the GitHub CLI:

```bash
base64 -w0 ~/.local/state/localmind-release/localmind-release.jks | gh secret set ANDROID_KEYSTORE_BASE64
gh secret set ANDROID_KEYSTORE_PASSWORD
gh secret set ANDROID_KEY_ALIAS --body localmind
gh secret set ANDROID_KEY_PASSWORD
```

The workflow writes `android/keystore.properties` in the runner's temporary directory, builds the APK and AAB, verifies the signature and alignment, writes checksums, and attaches both artifacts to the GitHub release.

### Publishing a release

```bash
git tag v1.0.0
git push origin v1.0.0
```

The tag triggers [`.github/workflows/release.yml`](../.github/workflows/release.yml). The release page carries:

- `localmind-android.apk`
- `localmind-android.aab`
- `localmind-web.zip`
- `SHA256SUMS`
- release notes

The `releases/latest/download/localmind-android.apk` URL is stable across versions.

### Google Play

The AAB is ready for Play Console upload. The store listing itself is not automated:

1. Create the app in Play Console with package id `app.localmind.chat`.
2. Enroll in Play App Signing. Google will manage the distribution key; your upload key remains the release key.
3. Upload `localmind-android.aab`.
4. Complete data safety, privacy policy, content rating and store listing.
5. Roll out to internal testing first.

Target API 36 is required for new apps and updates as of August 31, 2026. The project already targets it.

---

## iOS: sideload, TestFlight, App Store or Ad Hoc

Apple requires every installable iOS app to be signed and provisioned. A website cannot install an unsigned app directly. LocalMind therefore has two iOS shells:

- `ios-sideload/`: a Linux-buildable WKWebView shell that serves the same `dist/` build as the web app. The GitHub release carries its unsigned IPA; Sideloadly, AltStore or a paid certificate re-signs it for a device.
- `ios/`: the Capacitor shell with the native `@cantoo/capacitor-llama` plugin. It needs macOS and Xcode and is the route for TestFlight, the App Store and Ad Hoc.

The sideload shell uses wllama/WASM, not native llama.cpp. It is slower, subject to WebView storage limits, and intended for private testing and sharing.

### Unsigned sideload IPA

Download: `https://github.com/M0-AR/localmind/releases/latest/download/localmind-ios.ipa`

Requirements:

- iOS 17.0 or newer, arm64.
- A Windows or macOS computer with Sideloadly or AltStore.
- A free Apple ID (normally 7-day signing) or a paid Apple Developer certificate.
- Developer Mode enabled on the device if iOS asks for it.

Build the IPA on Linux with Clang, `ld64.lld` 20+, and the iPhoneOS 18.6 SDK:

```bash
npm ci --ignore-scripts --no-audit --no-fund
npm run build
./ios-sideload/build.sh
```

The output is `ios-sideload/build/localmind-ios.ipa`. The build is unsigned/ad-hoc; no Mac or Xcode is required. Full toolchain notes and install steps are in [IOS-SIDELOAD.md](IOS-SIDELOAD.md).

Caveats:

- The bundle id is `app.localmind.chat`; it conflicts with the signed TestFlight/App Store build. Remove one or change the id and rebuild.
- A free Apple ID normally needs re-signing every 7 days.
- The web UI stores models in WebView storage; iOS may reclaim that space.
- This is not a public one-tap install. Use TestFlight or the App Store for that.

### Build the signed Capacitor shell

On macOS with Xcode and CocoaPods:

```bash
npm install --ignore-scripts --no-audit --no-fund
npm run build
npx cap sync ios
cd ios/App
pod install
open App.xcworkspace
```

The app forces CPU inference at runtime. To compile the plugin without Metal:

```bash
LLAMA_DISABLE_METAL=1 pod install
```

### TestFlight (recommended public beta)

1. Open `App.xcworkspace` in Xcode.
2. Set the signing team and a unique bundle identifier if you forked the app.
3. Select **Any iOS Device** and choose **Product → Archive**.
4. In Organizer, choose **Distribute App → App Store Connect → Upload**.
5. In App Store Connect, complete the app metadata and export compliance.
6. Add the build to a TestFlight group.
7. Put the public TestFlight link on the release page and in the showcase.

TestFlight links expire; a release page should say which build is current.

### App Store

Use the same archive and submit it for review. You will need:

- privacy policy (see [PRIVACY.md](PRIVACY.md)),
- app privacy answers (no data collected, no tracking),
- screenshots,
- support URL,
- content rating,
- export compliance for the encryption used by HTTPS.

### Ad Hoc

Ad Hoc works for registered devices only. You need the device UDIDs in the provisioning profile and a signed `.ipa`. It is useful for a private pilot, not for a public download.

### Current iOS status

The unsigned sideload IPA is built and attached to release `v1.0.0`. The arm64 binary was verified for chained fixups, iOS 17.0 minimum, no dynamic-lookup placeholders, and a byte-identical `wllama.wasm`; it has not been installed on a physical iPhone in this environment. The Capacitor shell is present, synced and documented but has not been compiled here because Xcode requires macOS. A signed TestFlight link should be added once a macOS build exists.

---

## Container: GHCR

The container is a static nginx image. It sets COOP/COEP, so web inference can use SharedArrayBuffer and multiple threads.

Pull:

```bash
docker pull ghcr.io/m0-ar/localmind:latest
docker run --rm -p 8080:8080 ghcr.io/m0-ar/localmind:latest
```

Local build:

```bash
docker build -t localmind .
docker run --rm -p 8080:8080 localmind
```

The container workflow publishes `latest` on `main` and version tags on release tags. See [SELF-HOSTING.md](SELF-HOSTING.md) for a compose file and HTTPS guidance.

---

## QR codes

The QR assets live in `public/qr/`:

- `android.png` → latest APK
- `ios.png` → the iOS guide anchor on the showcase
- `web.png` → the live demo anchor

Regenerate them after changing the URLs:

```bash
npm run assets:qr
```

The script is [`scripts/generate-qr.mjs`](../scripts/generate-qr.mjs). It uses brand colors, a 4-module quiet zone and a 480 px output size. The QR codes are committed so the static site does not need a runtime QR dependency.

Always scan the regenerated codes with a phone before publishing. `zbarimg` is optional; a phone camera is the real test.

---

## Release checklist

- [ ] `npm run typecheck`, `npm run lint`, `npm run build`
- [ ] Web demo works at `/preview.html` and `/?demo=chat`
- [ ] Android release APK and AAB build with the release key
- [ ] `apksigner verify` passes
- [ ] `zipalign -c -P 16` passes
- [ ] Clean install opens and generates offline
- [ ] `SHA256SUMS` covers the APK, AAB and web zip
- [ ] `localmind-web.zip` is attached
- [ ] Screenshots and GIF are current
- [ ] QR codes resolve
- [ ] README badges resolve
- [ ] Release notes and version tag match
- [ ] Pages deployment is live
- [ ] Container image is published
- [ ] No keystore, password or `.env` file is tracked

---

## Troubleshooting

**The APK will not install.**
Check the Android version, the ABI and whether an older build with a different signature is installed. Uninstall the old package first. A debug-signed and release-signed build cannot replace each other.

**The model download fails.**
The host must serve the `.gguf` over HTTPS with CORS allowed for the web build. Native downloads use the native HTTP stack and are less restrictive, but the URL still must be direct and the file size must match.

**The browser says SharedArrayBuffer is unavailable.**
You are probably on GitHub Pages or another host without COOP/COEP. The app falls back to one thread. Use Docker or a host with custom headers for multi-threaded WebAssembly.

**Android release build is unsigned.**
`android/keystore.properties` is missing or points to a file the build cannot read. Check the absolute path and passwords.

**iOS pod install fails.**
Use macOS, Xcode command-line tools and CocoaPods. Run `npx cap sync ios` first so the plugin paths exist. Do not switch the project to Swift Package Manager unless the inference plugin ships a package.
