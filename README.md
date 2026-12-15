# LocalMind

**Private AI that fits in your pocket.** A local-first AI workspace for Android, iOS and the web. Small language models run on your device's CPU — no account, no API key, no inference server, no telemetry.

[![CI](https://github.com/M0-AR/localmind/actions/workflows/ci.yml/badge.svg)](https://github.com/M0-AR/localmind/actions/workflows/ci.yml)
[![Live demo](https://img.shields.io/badge/live-demo-e8a33d)](https://M0-AR.github.io/localmind/preview.html)
[![Release](https://img.shields.io/github/v/release/M0-AR/localmind?display_name=tag&sort=semver)](https://github.com/M0-AR/localmind/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-2f6f62)](LICENSE)
[![Container](https://img.shields.io/badge/container-ghcr.io%2Fm0--ar%2Flocalmind-2496ED?logo=docker&logoColor=white)](https://github.com/M0-AR/localmind/pkgs/container/localmind)

<p align="center">
  <a href="https://M0-AR.github.io/localmind/preview.html">
    <img src="docs/screenshots/social-preview.png" alt="LocalMind — private AI that runs on your device" width="100%">
  </a>
</p>

## The one-page version

**The problem:** most AI products work by sending your words to someone else's computer. That is acceptable for public questions and unacceptable for private notes, early strategy, legal drafts, research data and work that has to happen offline.

**The product:** LocalMind moves the model to the device. You download a GGUF file once, the app loads it into memory, and generation runs on the CPU beside you. The chat history, system prompt, settings and model file stay in local storage. There is no account to create and no per-token bill.

**What makes it credible:** the privacy claim is architectural, not a policy promise. The web build and the Linux-built iOS sideload shell use [`@wllama/wllama`](https://github.com/ngxson/wllama) (llama.cpp compiled to WebAssembly); Android and the signed Capacitor iOS app use [`@cantoo/capacitor-llama`](https://github.com/cantoo-scribe/capacitor-llama) (llama.cpp compiled into the app). Both paths force CPU inference. The same React and TypeScript codebase ships to all three platforms.

**Who it is for:** founders and operators who need private drafts; researchers and students who want to touch the stack; field and regulated teams who cannot depend on connectivity; builders who want a serious Capacitor + local-inference reference.

**The honest limits:** small CPU models are not frontier models. They are slower and less capable than a hosted 70B system. LocalMind is for private, useful, offline work — not for pretending a 360M model is a research lab. The [limitations](#limitations) section says exactly where the line is.

**New to local AI?** [Read 🌱 Beginner guide](#-beginner-guide--read-this-and-you-are-a-professional) — ten mental models, no math required.

---

## Live demo and download

| Channel | What you get | Link |
| --- | --- | --- |
| **Showcase** | The product story, live iframes, value lab, 3D neural lab and installation guide | [M0-AR.github.io/localmind/preview.html](https://M0-AR.github.io/localmind/preview.html) |
| **Web app** | The real React app in your browser. Pick LFM2.5 350M for the smallest bilingual download. | [Open the web app](https://M0-AR.github.io/localmind/?demo=chat) |
| **Android** | Signed APK, direct install. Android 7.0+ (`minSdk 24`), arm64 or x86_64. | [Download APK](https://github.com/M0-AR/localmind/releases/latest/download/localmind-android.apk) |
| **iOS** | Unsigned sideload IPA built on Linux. Re-sign with Sideloadly/AltStore; TestFlight or the App Store for public installs. | [Download IPA](https://github.com/M0-AR/localmind/releases/latest/download/localmind-ios.ipa) · [guide](docs/IOS-SIDELOAD.md) |
| **Self-host** | Static build or the published container. No backend to operate. | [Self-hosting guide](docs/SELF-HOSTING.md) |
| **Container** | `ghcr.io/m0-ar/localmind:latest` | [GitHub Packages](https://github.com/M0-AR/localmind/pkgs/container/localmind) |

<p align="center">
  <img src="public/qr/android.png" width="136" alt="QR code for the Android APK">
  &nbsp;&nbsp;
  <img src="public/qr/web.png" width="136" alt="QR code for the live demo">
  &nbsp;&nbsp;
  <img src="public/qr/ios.png" width="136" alt="QR code for the iOS guide">
  <br>
  <sub>Android APK &nbsp;&nbsp;·&nbsp;&nbsp; Live demo &nbsp;&nbsp;·&nbsp;&nbsp; iOS guide</sub>
</p>

> The Android APK is signed by the release key. The iOS IPA is unsigned: download it, re-sign it with Sideloadly or AltStore, and install it over USB. A free Apple ID normally needs re-signing every 7 days. The QR codes point at stable, public URLs; if you fork the project, regenerate them with `npm run assets:qr`.

---

## Why LocalMind

### 1. Privacy you can inspect

No account. No analytics SDK. No inference API. After the model is downloaded, the app does not need a network connection to answer. You can put the phone in airplane mode and keep working.

That is a different claim from “we do not train on your data.” It means there is no request to train on. The boundary is visible in the code: model download, local file, local engine, local database.

### 2. A real product, not a demo shell

LocalMind ships the whole loop: a curated model catalog, resumable downloads, integrity checks, a RAM-fit estimator, streaming generation, stop/regenerate, markdown and code highlighting, four accents, light/dark themes, adjustable text size, chat export, JSON import/export, native share sheets, Android back-button handling and in-app browser links.

### 3. One codebase, three platforms

The UI is React 19 + TypeScript + Vite. State is Zustand. Chats and installed-model records live in Dexie/IndexedDB on the web and in the app's WebView storage on native. The native shells are Capacitor 8 projects. The engine adapter chooses WebAssembly or the native plugin at runtime.

### 4. Honest economics

A hosted assistant has a bill that grows with every token. LocalMind has a download, some storage and CPU time. The [value lab](https://M0-AR.github.io/localmind/preview.html#value) lets you put in seats, daily queries and hosted pricing, then compare the hosted monthly bill with a one-year local-device budget. It does not pretend local is always cheaper. It shows you when it is.

### 5. Designed for the small screen and the small model

The model catalog is deliberately small and CPU-friendly. LFM2 700M is the recommended phone model for Arabic and English; LFM2.5 350M is the fastest option for older phones and the browser; 2B is for machines with more headroom. The fit estimator adds model size, KV-cache cost and a safety margin before it tells you “Fits.”

---

## What it does

- **Streaming local chat** with markdown, code highlighting, thinking blocks, token counts and tokens/second.
- **Bring your own GGUF** — paste a direct HTTPS link to a single `.gguf` file. The URL is validated, the file is downloaded once and its size is checked.
- **Seven curated models** from Hugging Face, with license links on every card.
- **A fit estimator** that compares model size plus KV cache with your RAM budget.
- **Per-chat controls** for temperature, top-p, top-k, repeat penalty, max tokens and context length.
- **Local history** with rename, delete, export, import and full reset.
- **Native extras** — share-sheet export, external links in the system browser, Android back navigation, haptics and status-bar integration.
- **A marketing and learning surface** at `preview.html`: live app iframes, an interactive value lab, a 3D neural-network lab and a seven-chapter quiz.
- **A demo mode** (`?demo=chat`) that seeds a separate database so screenshots and public demos never touch your real chats.

---

## See it

<p align="center">
  <img src="docs/screenshots/android-demo.gif" width="320" alt="LocalMind on Android: switching between chat, models and settings, then generating an answer on-device">
  <br>
  <sub>Real Android capture: chat → model catalog → settings → a fresh on-device answer.</sub>
</p>

| Web app | Model catalog | Settings |
| --- | --- | --- |
| ![Chat](docs/screenshots/chat.png) | ![Models](docs/screenshots/models.png) | ![Settings](docs/screenshots/settings.png) |

| Neural lab | Android models | Android settings |
| --- | --- | --- |
| ![3D neural lab](docs/screenshots/neural-lab.png) | ![Android models](docs/screenshots/android-models.png) | ![Android settings](docs/screenshots/android-settings.png) |

The GIF is a real device recording. A larger MP4 is in [`docs/screenshots/android-demo.mp4`](docs/screenshots/android-demo.mp4).

---

## 🌱 Beginner guide — read this and you are a professional

If the words “local model,” “GGUF,” “quantization” and “KV cache” currently sound like a foreign language, this section is for you. Read it once and you will understand the system well enough to explain it to a customer, a hiring manager or a room of engineers.

**You will know more than most interview candidates.**

### 1. A local model is a file, not a website

A language model is a large collection of numbers called **weights**. Those numbers are stored in a file. LocalMind downloads that file and gives it to an inference engine. The engine reads the numbers, does matrix math on your CPU, and produces text. Nothing needs to be sent to a server.

The model file used by LocalMind is **GGUF**. Think of GGUF as a shipping container: it holds the weights, metadata and tokenizer information in a format that llama.cpp can load.

### 2. The runtime is the engine

A model file cannot run by itself. The **runtime** is the software that loads the weights and performs the math. LocalMind uses llama.cpp through two wrappers:

- **Web:** wllama, which is llama.cpp compiled to WebAssembly.
- **Android / iOS:** a Capacitor plugin that calls llama.cpp compiled for the device.

The app chooses the right wrapper automatically. The same chat screen talks to either one.

### 3. Tokens are pieces of words

Models do not read letters or whole sentences. They read **tokens**. A token is often a word fragment: `local` + `mind`, or part of a punctuation sequence. The tokenizer turns your text into numbers; the model predicts the next token; the app turns the numbers back into text.

When you see **tokens/second**, that is how fast the model is producing new pieces of the answer.

### 4. Context is the model's working memory

The **context window** is the maximum number of tokens the model can consider at once. It includes:

- your system prompt,
- the conversation history,
- the current question,
- the answer being generated.

A larger context uses more memory because the model must keep a **KV cache** — a record of attention state for every token in the window. This is why LocalMind's fit estimator adds context cost, not just model size.

### 5. Quantization is compression with a tradeoff

A raw model might store each weight in 16 or 32 bits. **Quantization** stores weights in fewer bits:

- `Q8_0`: about 8 bits per weight. Larger, slower, closer to the original.
- `Q4_0`: about 4 bits per weight. Smaller and faster, with some quality loss.

A smaller quantized model fits on more devices. That is the whole reason LFM2.5 350M at Q4_0 is the browser starting point: roughly 209 MB instead of a file several times larger.

### 6. RAM is the real constraint

Your phone does not need a GPU, but it does need free memory. Two things compete for it:

1. **Model weights** — the file size is a good first estimate.
2. **KV cache and runtime overhead** — grows with context length and model architecture.

LocalMind uses a deliberately conservative estimate:

```text
estimated peak = model size × 1.08 + context length × 0.000075 GB + 0.25 GB
device budget   = RAM × 0.75
```

If the peak is below the budget, the model is marked **Fits**. This is planning guidance, not a guarantee. Other apps, the operating system and the browser all need memory too.

### 7. Speed is tokens per second, not magic

CPU inference is slower than a data-center GPU. On the Android 16 test emulator, SmolLM2 360M generated roughly 25–45 tokens/second after load; prompt processing was faster. In the browser on the x86_64 build host, LFM2 700M generated 72–77 tokens/second. A real phone will vary with cores, thermal state and memory pressure. A 2B model is noticeably slower than a 700M model.

The first response after a model loads is also slower because the weights have to be read into memory. Later responses reuse the loaded model.

### 8. Sampling parameters change the personality

These are not “quality settings.” They are tradeoffs:

- **Temperature** — higher is more random, lower is more deterministic.
- **Top-p** — keeps the smallest set of tokens whose combined probability reaches `p`.
- **Top-k** — only considers the `k` most likely next tokens.
- **Repeat penalty** — discourages repeating the same tokens.

LocalMind lets you set defaults globally and override them per chat.

### 9. The privacy boundary is the network

A local-first app still needs a network once: to download the model. That request goes to the model host. After the download, inference, storage and chat history are local.

On Android, the model lives in the app's data directory. The signed Capacitor iOS app keeps it in `Library/Caches` so the system can reclaim it; LocalMind detects a missing file and asks you to download it again. The iOS sideload shell uses WebView storage. On the web, the browser caches the model. The app has no account system and no telemetry endpoint.

### 10. How to choose your first model

- **Browser or old phone:** LFM2.5 350M Q4_0 (QAD), or SmolLM2 360M for English-only drafts.
- **Modern phone, 6–8 GB RAM:** LFM2 700M Q4_K_M.
- **Laptop or 12 GB phone:** Qwen3.5 2B Q4_0.
- **You care more about quality than speed:** try Q8_0 after the Q4_0 version works.

Start small. Confirm the full loop — download, load, answer, export — before spending time on a larger model.

For a longer version with diagrams, troubleshooting and interview-ready explanations, read the [full beginner guide](docs/BEGINNER-GUIDE.md).

---

## How it works

```text
┌──────────────────────────────────────────────────────────────┐
│ React UI: chat · models · settings · context panel          │
│ Zustand state · Dexie / IndexedDB                           │
└─────────────────────────────┬────────────────────────────────┘
                              │
                    ┌─────────▼─────────┐
                    │   Engine adapter  │
                    │ web or native?    │
                    └──────┬──────┬─────┘
                           │      │
              ┌────────────▼─┐  ┌─▼──────────────────┐
              │ wllama       │  │ @cantoo/            │
              │ WebAssembly  │  │ capacitor-llama     │
              │ llama.cpp    │  │ native llama.cpp    │
              └──────┬───────┘  └─────────┬──────────┘
                     │                    │
              browser cache        app sandbox / Caches
                     │                    │
                     └──────── GGUF model ┘
```

| Layer | Web | Android | iOS |
| --- | --- | --- | --- |
| UI | React 19 + Vite | same web build in Capacitor | same web build in Capacitor |
| Inference | wllama / WebAssembly | llama.cpp via Capacitor plugin | llama.cpp via Capacitor plugin |
| Model storage | browser cache / OPFS | app data directory | `Library/Caches` |
| Chat storage | IndexedDB | WebView IndexedDB | WebView IndexedDB |
| GPU | forced CPU | forced CPU (`n_gpu_layers: 0`) | forced CPU (`n_gpu_layers: 0`) |
| Network after download | none | none | none |

The web build needs `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` for SharedArrayBuffer and multi-threaded WebAssembly. The Vite dev/preview servers set them; the Docker image sets them; GitHub Pages cannot. On Pages, wllama falls back to a single thread. The app still works.

## Model catalog

| Model | Quant | Size | Suggested RAM | Best for |
| --- | --- | ---: | ---: | --- |
| LFM2.5 350M | Q4_0 (QAD) | 209 MB | 1 GB+ | Fastest Arabic/English option, browser, old phones |
| SmolLM2 360M Instruct | Q4_0 | 219 MB | 1 GB+ | English-only browser demo and quick drafts |
| LFM2 700M | Q4_K_M | 447 MB | 2 GB+ | Best bilingual pick under 1B |
| Qwen3.5 0.8B | Q4_K_M | 508 MB | 2 GB+ | Experimental multilingual |
| Qwen3.5 0.8B | Q8_0 | 774 MB | 4 GB+ | Experimental higher-precision small model |
| Qwen3.5 2B | Q4_0 | 1.13 GB | 5 GB+ | Laptops and 8 GB phones |
| Qwen3.5 2B | Q8_0 | 1.87 GB | 8 GB+ | High-memory devices, best quality |

Qwen and SmolLM2 are Apache-2.0. LFM2 and LFM2.5 use the LFM Open License v1.0, which allows commercial use below $10M annual revenue; larger deployments need a commercial license. The app links to the publisher's license and model card. Downloads come from the original Hugging Face publishers. LocalMind does not rehost weights.

---

## Quick start

### Requirements

- Node.js 22+
- npm 10+
- For Android: JDK 21, Android SDK platform 36, build-tools 36.0.0, adb
- For signed iOS: macOS, Xcode and CocoaPods
- For the unsigned iOS sideload shell: Linux, Clang, `ld64.lld` 20+, and the iPhoneOS 18.6 SDK (see [`ios-sideload/`](ios-sideload/))

### Web

```bash
git clone https://github.com/M0-AR/localmind.git
cd localmind
npm install --ignore-scripts --no-audit --no-fund
npm run dev
```

Open <http://127.0.0.1:5173>. Choose **Models**, download LFM2 700M, then start a chat.

> **Why `--ignore-scripts`?** The native inference plugin depends on `node-llama-cpp`, whose postinstall tries to compile llama.cpp and can fail on machines without a full native toolchain. The web build does not need it. If the script succeeds on your machine, a plain `npm install` is fine.

Production checks:

```bash
npm run typecheck
npm run lint
npm run build
npm run preview   # sets COOP/COEP and serves dist/
```

### Android

```bash
export JAVA_HOME=/path/to/jdk-21
export ANDROID_HOME=/path/to/android-sdk
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"

npm run build
npx cap sync android
node node_modules/@cantoo/capacitor-llama/install/download-native-artifacts.js
cd android
./gradlew assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

The release build uses the same project with a signing config. See [distribution](docs/DISTRIBUTION.md) and the [release workflow](.github/workflows/release.yml).

### iOS

Two paths exist:

1. **Signed Capacitor app** (the existing `ios/` project):

```bash
npm run build
npx cap sync ios          # runs pod install when CocoaPods is available
cd ios/App && pod install # if sync did not do it
open App.xcworkspace
```

Build and sign in Xcode, then distribute through TestFlight, the App Store or Ad Hoc. This is the right path for a public install.

2. **Unsigned sideload shell** (`ios-sideload/`, builds on Linux):

```bash
npm run build
./ios-sideload/build.sh
```

The output is `ios-sideload/build/localmind-ios.ipa`. It is unsigned, so it must be re-signed with Sideloadly or AltStore (or a paid Apple Developer certificate). See [`docs/IOS-SIDELOAD.md`](docs/IOS-SIDELOAD.md) for the install steps and the 7-day limitation of a free Apple ID.

### Docker

```bash
docker build -t localmind .
docker run --rm -p 8080:8080 localmind
```

Or:

```bash
docker compose up --build
```

Open <http://127.0.0.1:8080>. The image is a static nginx build with COOP/COEP and no backend. See [docs/SELF-HOSTING.md](docs/SELF-HOSTING.md) for HTTPS, model-host CORS and updates.

---

## Project layout

```text
android/               Capacitor Android shell (minSdk 24, targetSdk 36)
ios/                   Capacitor iOS shell (CocoaPods, iOS 15+)
ios-sideload/          Linux-built WKWebView shell, unsigned sideload IPA
src/
  App.tsx              layout, onboarding, themes, views
  store.ts             Zustand store: chats, settings, downloads, generation
  catalog.ts           curated GGUF catalog, defaults, fit helpers
  db.ts                Dexie schema (chats, installed models, meta)
  lib/engine.ts        wllama / native llama.cpp adapter
  lib/fit.ts           RAM-fit estimator
  lib/text.ts          prompt building, token estimates, formatting
  lib/links.ts         external links via Capacitor Browser
  lib/save.ts          share-sheet / download export
  components/          chat, composer, sidebar, models, settings, context panel
site/                  showcase app: live iframes, value lab, 3D neural lab
preview.html           GitHub Pages showcase
public/
  wllama/              WebAssembly runtime shipped with the build
  demo/                real app screenshots used as iframe posters
  qr/                  Android, iOS and web QR codes
  sw.js                app-shell service worker
docs/                  beginner guide, architecture, distribution, security
Dockerfile             static multi-stage image
```

## Verification and trust

What has actually been tested in this repository:

- Web: `npm run typecheck`, `npm run lint` and `npm run build` pass. The live demo, model tabs, quiz and responsive layouts have been exercised in a real browser. LFM2 700M was downloaded and loaded through wllama in Chromium, then answered Arabic and English prompts at 72–77 tokens/second.
- Android: signed release APK (`v1.0.0`, version code `10000`) built with Gradle 8.14.3, installed on an Android 16 (API 36) x86_64 emulator, restored with SmolLM2 360M, and answered a fresh prompt in airplane mode. Observed generation was roughly 25–45 tokens/second on that emulator.
- Native integrations: share-sheet export, Android back navigation, external browser links, model license links and a cold start with a cached model.
- Hardening: malformed JSON imports are sanitized; invalid settings, HTTP model URLs and invalid roles are dropped; prototype pollution is blocked.
- Packaging: the signed APK passes `apksigner verify` and `zipalign -c -P 16`; native libraries are 16 KB aligned. The AAB verifies with `jarsigner`.
- iOS: the unsigned sideload shell builds on Linux with the iPhoneOS 18.6 SDK and Clang/LLD. The final arm64 binary uses chained fixups, targets iOS 17.0, has no dynamic-lookup placeholders, and its `wllama.wasm` matches the web build byte for byte. It has not been installed or exercised on a physical iPhone in this environment. The signed Capacitor shell requires macOS and Xcode and has not been compiled here.

The checks are reproducible in [`.github/workflows/ci.yml`](.github/workflows/ci.yml). Release artifacts include SHA-256 checksums. Verify the APK before installing:

```bash
sha256sum -c SHA256SUMS
apksigner verify --print-certs localmind-android.apk
```

## Limitations

- **CPU only, by design.** No Metal, Vulkan or CUDA path. This keeps behavior consistent and the privacy story simple; it also means 2B models are slow on phones.
- **Small models are small.** A 350M, 700M or 2B model will not match a frontier hosted model. Use LocalMind for private and offline work, not for pretending otherwise.
- **Text only.** The engine integration does not expose vision or audio.
- **The iOS sideload build is unsigned.** Re-sign it with Sideloadly/AltStore or a paid certificate. A free Apple ID normally needs re-signing every 7 days. For a public install, use TestFlight or the App Store with the Capacitor app.
- **The iOS sideload build is a WebView shell.** It uses the same wllama/WASM path as the web app, not the native llama.cpp plugin in the Capacitor app, so it is slower and subject to WebView storage limits.
- **iOS can purge models.** The Capacitor app keeps them in `Library/Caches`; the sideload shell uses WebView storage. LocalMind detects a missing or truncated file and asks for a re-download.
- **GitHub Pages is single-threaded for WebAssembly.** The static host cannot send COOP/COEP. Use the Docker image or a host you control for SharedArrayBuffer.
- **Browser storage can be evicted.** Keep the PWA installed and enough free space available.
- **No synchronization.** Chats are local. There is no account and no cloud backup by default.

## Distribution

| Target | Channel | Status |
| --- | --- | --- |
| Web | GitHub Pages and any static host | Live |
| Android | Signed APK from GitHub Releases | Published per release |
| Android | Google Play (AAB) | Build artifact included; store listing is separate |
| iOS | Unsigned sideload IPA from GitHub Releases | Published; re-sign to install |
| iOS | TestFlight / App Store / Ad Hoc | Requires Apple signing |
| Container | GHCR | Published per release |
| Source | MIT | Open |

The Android package id is `app.localmind.chat`. The release key is never committed. Maintainers keep it outside the repository and expose it to CI as encrypted secrets. Full release steps, QR regeneration and verification commands are in [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md).

## Security and privacy

- No account, no analytics, no telemetry, no inference API.
- Model downloads are the only network calls the app initiates; they go to the publisher you choose.
- Custom model URLs must be HTTPS and end in `.gguf`; the downloaded size is checked against the expected size.
- Android cloud backup and device transfer are disabled; backup rules exclude app data.
- iOS keeps models in `Library/Caches` and declares only the file-timestamp API access it uses.
- Imported data is treated as untrusted and sanitized before it reaches the store.
- The web build never evaluates model output as HTML; markdown is rendered through `react-markdown` with raw HTML disabled.

Read [SECURITY.md](SECURITY.md) for the threat model and reporting process, and [docs/PRIVACY.md](docs/PRIVACY.md) for the data map.

## Contributing

Contributions are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md), keep changes focused, run the checks, and include a screenshot or recording for UI changes.

```bash
npm run typecheck
npm run lint
npm run build
```

Good first issues: new CPU-friendly GGUF entries with verified sizes and licenses, accessibility review, mobile layout polish, model-download edge cases and documentation fixes. Please do not add telemetry, accounts or a hosted inference dependency.

## License

MIT. See [LICENSE](LICENSE). Model weights keep their own licenses; check the model card before commercial use.

---

<p align="center">
  <strong>Your words never leave the room.</strong><br>
  <sub>If you can open a browser, you can try it. If you can read this page, you can run it.</sub>
</p>
