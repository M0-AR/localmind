# Frequently asked questions

## Does LocalMind really work offline?

Yes, after the model file is downloaded. The model is stored locally and inference runs on your CPU. Put the device in airplane mode and keep chatting. On the web, the browser caches the model; on native, the app stores it in its sandbox.

## Is there an account or a subscription?

No. There is no account, no subscription, no API key and no per-token bill. The app is MIT-licensed. You pay for your device and your time.

## Where do my chats go?

They stay in local storage on the device. There is no synchronization and no cloud backup. See [PRIVACY.md](PRIVACY.md) for the full data map.

## Which model should I start with?

- Browser, old phone, quick drafts: **LFM2.5 350M Q4_0 (QAD)** (209 MB).
- Modern phone: **LFM2 700M Q4_K_M** (447 MB).
- Laptop or 12 GB phone: **Qwen3.5 2B Q4_0** (1.13 GB).

Start small, confirm the full download → load → answer → export loop, then move up.

## Why is the first answer slow?

The engine must read the model weights into memory and process the prompt. Later responses reuse the loaded model. A cold start after switching models is slower than a warm chat.

## Why is it slower than ChatGPT?

ChatGPT runs on data-center GPUs. LocalMind runs on a phone CPU. That is the trade: no account, no network and no per-token bill, at the cost of speed and model size.

## Does it use my GPU?

No. Both the web and native paths force CPU inference (`n_gpu_layers: 0`, `no_gpu_devices: true`). This keeps behavior consistent across devices and avoids device-specific acceleration paths.

## Can I use my own model?

Yes. In **Models**, add a direct HTTPS URL ending in `.gguf`. LocalMind downloads it, checks the size and stores it locally. It does not convert models, run a server or accept HTML download pages.

## Can I use a model from another store?

Yes, if it is a GGUF file served over HTTPS. Check the model's license before use. LocalMind does not rehost or redistribute model weights.

## Is my data used for training?

No. There is no training pipeline and no inference server. Your prompts never reach a LocalMind-operated service.

## Can I self-host the web app?

Yes. The app is static. Build `dist/` and serve it with COOP/COEP headers, or use the Docker image. See [SELF-HOSTING.md](SELF-HOSTING.md).

## Why does GitHub Pages feel slower?

GitHub Pages cannot set the COOP/COEP headers needed for multi-threaded WebAssembly. The app falls back to a single thread. The Docker image sets the headers and is faster.

## Is there an iOS download?

Yes. The [latest release](https://github.com/M0-AR/localmind/releases/latest/download/localmind-ios.ipa) carries an unsigned sideload IPA. It must be re-signed with Sideloadly or AltStore before it can be installed; a free Apple ID normally expires after 7 days. For a public install, use TestFlight, the App Store or Ad Hoc with the Capacitor shell in `ios/`. See [IOS-SIDELOAD.md](IOS-SIDELOAD.md).

## Is there an Android APK?

Yes. Download the signed APK from the [latest release](https://github.com/M0-AR/localmind/releases/latest). The package id is `app.localmind.chat`. Android 7.0+ on arm64 or x86_64.

## Can I use it commercially?

The code is MIT, so yes, with the license notice. Model weights have their own licenses; check each model card. “Apache-2.0” on the curated models is permissive, but verify the exact model you ship.

## How large is the app?

The Android APK includes the Capacitor shell and native inference libraries. The models are downloaded separately: 209 MB to 1.87 GB depending on the model. The web build includes the WASM runtime and is served as static files.

## Does it work on a 4 GB phone?

LFM2.5 350M is the safest starting point. LFM2 700M usually fits on a 4 GB phone depending on the OS and background apps. The fit estimator is conservative but advisory.

## Why does iOS sometimes ask me to download the model again?

iOS stores models in `Library/Caches` because they are re-downloadable. The system may reclaim that space. LocalMind detects a missing or truncated file and marks it for re-download.

## Are there cookies or trackers?

No. There is no analytics, advertising or tracking code. The static host may keep standard access logs, as any web host does.

## How do I report a bug or a security issue?

For bugs, open a GitHub issue with the template. For security, follow [SECURITY.md](../SECURITY.md) and do not open a public issue with an exploit.
