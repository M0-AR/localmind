# Install the LocalMind iOS sideload build

The release carries an unsigned iOS build:

```text
https://github.com/M0-AR/localmind/releases/latest/download/localmind-ios.ipa
```

It is a development/private-testing artifact, not a one-tap install. Apple requires every app on a normal iPhone or iPad to be signed with an Apple identity. The download is a valid `.ipa`, but iOS will not install it until a signing tool re-signs it for your device.

This build is separate from the TestFlight/App Store route. For public distribution, use TestFlight or the App Store and the Capacitor app in `ios/`.

## What you need

- An iPhone or iPad on iOS 17 or newer.
- A computer with a signing tool, or an on-device sideloading setup.
- An Apple ID. A free Apple ID works for personal sideloading; a paid Apple Developer account gives longer-lived certificates and Ad Hoc distribution.
- A USB cable for the first install in most tools.
- Developer Mode enabled on iOS 16 and newer: **Settings → Privacy & Security → Developer Mode**, then restart and confirm.

The build is `arm64` and CPU-only. It bundles the same web app as the website and runs inference through `wllama`/WebAssembly, so it does not need Metal or a native llama pod.

## Sign and install

### Sideloadly

1. Install Sideloadly on Windows or macOS.
2. Connect the iPhone or iPad and trust the computer.
3. Drag `localmind-ios.ipa` into Sideloadly.
4. Enter your Apple ID when prompted.
5. Start the install.
6. On the device, open **Settings → General → VPN & Device Management** and trust the developer certificate if iOS asks.
7. Launch LocalMind.

Free Apple IDs normally produce a 7-day certificate. After it expires, connect the device and sign/install again. Sideloadly also has a 3-app limit for free accounts.

### AltStore

1. Install AltServer on Windows or macOS and AltStore on the device.
2. Sign in with your Apple ID in AltStore.
3. Open the `.ipa` with AltStore, or add it as a source and install it.
4. Refresh the app before the 7-day expiry.

### Xcode and a paid account

With a paid Apple Developer account you can use Xcode, Apple Configurator or an Ad Hoc provisioning profile. Ad Hoc requires the device UDID in the profile. This is the better route for a small private pilot; it is not a public download.

## Free Apple ID limits

- Certificate lifetime: about 7 days.
- Maximum active sideloaded apps: usually 3.
- Re-signing is required after expiry.
- No push notifications or some entitlements for free accounts.
- A paid Apple Developer account is required for TestFlight, the App Store and Ad Hoc distribution.

## Verify the download

The release `SHA256SUMS` asset contains the checksum. On macOS or Linux:

```bash
shasum -a 256 localmind-ios.ipa
```

The build embeds `www/wllama/wllama.wasm` and uses a loopback-only HTTP server for the WebView. It asks for no account, sends no telemetry, and does not require a jailbreak.

## Troubleshooting

**The IPA will not install.** Confirm that it was re-signed for your Apple ID and that Developer Mode is on. Free certificates expire quickly; re-sign rather than retrying the original file.

**The app opens to a blank or error screen.** Make sure the web bundle is intact (re-download the release asset) and check that the device is iOS 17 or newer. The app needs local loopback networking; it does not need LAN access.

**The app icon or name conflicts with TestFlight.** Both use `app.localmind.chat` by default. Remove the other copy, or change `CFBundleIdentifier` in `ios-sideload/App/Info.plist` and rebuild.

**I want a permanent public install.** Use TestFlight or the App Store with the Capacitor app in `ios/`. An unsigned IPA cannot provide that.
