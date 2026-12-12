# Changelog

All notable changes are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [1.0.0] — 2026-12-12

### Added

- Local-first chat with streaming generation, thinking blocks, stop and regenerate.
- Web inference through wllama/WebAssembly, with CPU-only configuration.
- Android and iOS Capacitor shells backed by `@cantoo/capacitor-llama`.
- Curated catalog of five CPU-friendly GGUF models with license links.
- RAM-fit estimator with model size, KV-cache and overhead planning.
- Native model downloads with progress, single-flight handling, size verification and cleanup.
- Custom HTTPS GGUF URLs with protocol and extension validation.
- Per-chat system prompt, temperature, top-p, top-k, repeat penalty, max-token and context controls.
- Local chats via Dexie, plus JSON import/export and markdown/JSON chat export.
- Native share-sheet export, Android back handling, status bar, keyboard and haptics integration.
- Light/dark themes, four accents, font scaling and responsive drawers.
- PWA manifest, app-shell service worker, icons and splash assets.
- GitHub Pages showcase with live app iframes, a value lab, a 3D neural lab and a seven-chapter quiz.
- Demo mode with an isolated `localmind-demo` database.
- Docker/nginx self-hosting image with COOP/COEP and security headers.
- CI, Pages, release, CodeQL and container workflows.
- Signed Android release configuration, checksums and 16 KB alignment verification.
- Beginner guide, architecture, distribution, self-hosting, privacy, security and FAQ docs.
- Android, desktop and neural-lab screenshots plus a real on-device demo GIF.

### Security

- Disabled Android cloud backup and device transfer; excluded app data from backup rules.
- Added iOS privacy manifest and Caches-based model storage.
- Sanitized imported JSON and blocked prototype pollution.
- Restricted custom model URLs to HTTPS `.gguf` files.
- Verified native model size before loading.
- Rendered markdown without raw HTML.
- Added release signature and alignment checks.

### Known limitations

- CPU inference only; 2B models are slow on phones.
- Text only; no vision or audio integration.
- iOS shell requires macOS/Xcode to compile and Apple signing to distribute.
- GitHub Pages cannot set COOP/COEP, so WebAssembly falls back to a single thread there.
- iOS may reclaim cached models; the app detects and re-downloads them.

[1.0.0]: https://github.com/M0-AR/localmind/releases/tag/v1.0.0
