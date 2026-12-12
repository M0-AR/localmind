# Architecture

LocalMind is a client-only application. There is no API server, no account service and no inference backend. The architecture is designed around one invariant: **after a model is downloaded, prompts and replies stay on the device.**

## High-level shape

```text
┌───────────────────────────────────────────────────────────────┐
│ React UI                                                       │
│  App · Sidebar · ChatView · Composer · Models · Settings       │
│  ContextPanel · Onboarding · Toast                             │
└──────────────────────────┬────────────────────────────────────┘
                           │ actions / selectors
┌──────────────────────────▼────────────────────────────────────┐
│ Zustand store                                                  │
│  chats · settings · installed models · downloads · engine      │
│  view state · generation state · toasts                        │
└───────────────┬───────────────────────────────┬───────────────┘
                │                               │
┌───────────────▼───────────────┐   ┌───────────▼───────────────┐
│ Dexie / IndexedDB             │   │ Engine adapter            │
│  chats · installed · meta     │   │ web: wllama               │
│  DB name: localmind           │   │ native: cantoo llama      │
│  demo: localmind-demo         │   └───────────┬───────────────┘
└───────────────────────────────┘               │
                                    ┌───────────▼───────────────┐
                                    │ llama.cpp                 │
                                    │ WebAssembly or native     │
                                    └───────────┬───────────────┘
                                                │
                                    ┌───────────▼───────────────┐
                                    │ GGUF file                 │
                                    │ browser cache / app data  │
                                    └───────────────────────────┘
```

## Runtime paths

### Web

1. `src/lib/engine.ts` imports `@wllama/wllama`.
2. The WASM binaries are served from `public/wllama/` and resolved relative to `BASE_URL`.
3. The model is loaded from the catalog URL (or a user-provided HTTPS GGUF URL) and cached by wllama.
4. `createChatCompletion` streams deltas to the store.
5. The app stores chats in IndexedDB.

The dev and preview servers set COOP/COEP. Static hosts that cannot set them fall back to single-threaded WebAssembly. The app remains functional.

### Android / iOS

1. `Capacitor.isNativePlatform()` selects the native branch.
2. `@cantoo/capacitor-llama` is imported lazily, keeping the web bundle free of the native implementation at runtime.
3. The model is downloaded with `@capacitor/file-transfer` into:
   - Android: app data directory (`Directory.Data`),
   - iOS: `Directory.Cache` (`Library/Caches`).
4. Before loading, the engine checks the file exists and its size matches the installed record.
5. Inference is forced to CPU with `n_gpu_layers: 0` and `no_gpu_devices: true`.
6. Streaming deltas are forwarded to the same store path as the web engine.

The app handles native concerns in the shell: Android back navigation, share-sheet export, status bar, keyboard resize, haptics and external links through `@capacitor/browser`.

## State and storage

`src/db.ts` defines three IndexedDB tables:

| Table | Key | Purpose |
| --- | --- | --- |
| `chats` | `id` | Messages, params, model id, timestamps |
| `installed` | `modelId` | Local file path, size, model metadata |
| `meta` | `key` | Settings and small app metadata |

A demo session (`?demo=...`) opens a separate database named `localmind-demo`. This keeps public screenshots and the Pages demo from touching real local chats.

Chat writes are serialized through a promise chain so streaming updates cannot interleave and corrupt a record. The store keeps the active chat in memory and persists after each meaningful change.

## Generation flow

```text
Composer submit
  → store.send(text)
  → append user message
  → create empty assistant message
  → build prompt (system + trimmed history)
  → engine.load(model, installed, options) if needed
  → engine.chat(options, onDelta)
      → append streamed text to the assistant message
      → persist
  → final stats: tokens, ms, tokens/second, first-token latency
```

Stop and regenerate use the same engine handle. Native stop calls `Llama.stopCompletion`; web stop aborts the wllama completion. Regenerate removes the last assistant message and runs the completion again.

## Prompt construction

`src/lib/text.ts` handles:

- system prompt defaults,
- prompt trimming to the context budget,
- token estimates for UI display,
- title generation from the first user message,
- reasoning-block splitting,
- safe file names for model storage.

The engine receives OpenAI-style `messages` with roles. Native and web adapters translate those into the llama.cpp chat completion API.

## Model lifecycle

```text
catalog entry
  → installModel(model)
      → native: FileTransfer download + size check + DB record
      → web: wllama cache on first load
  → activateModel(model)
      → engine.load(...)
  → generate
  → deleteModel(model)
      → delete native file or web cache entry
      → remove DB record
```

Downloads are single-flight. Incomplete native files are deleted. A file whose size does not match the catalog entry is rejected. Custom URLs are validated as HTTPS and must end in `.gguf`.

The fit estimator (`src/lib/fit.ts`) is separate from the download path. It estimates peak memory from weights, KV cache and overhead, then compares it with a fraction of reported device RAM. The estimate is advisory; it never blocks a user from trying a model.

## UI structure

| Area | Files |
| --- | --- |
| App shell, routing, theme | `src/App.tsx`, `src/index.css` |
| Chat | `src/components/ChatView.tsx`, `Composer.tsx`, `Markdown.tsx` |
| Model catalog | `src/components/ModelsView.tsx` |
| Settings and data controls | `src/components/SettingsView.tsx` |
| Per-chat context panel | `src/components/ContextPanel.tsx` |
| Navigation | `src/components/Sidebar.tsx`, `Topbar.tsx` |
| Shared controls | `src/components/Controls.tsx` |
| Logo | `src/components/Logo.tsx` |
| Onboarding and toasts | `Onboarding.tsx`, `Toast.tsx` |

The layout is three panes on desktop and drawer-based on phones. The context panel exposes system prompt, model info, fit estimate, context usage and generation parameters.

## Showcase

`preview.html` is a separate page built by Vite alongside the app. `site/main.ts` handles:

- live product iframes,
- ARIA tabs and keyboard navigation,
- lazy iframe loading,
- value-lab calculators,
- reveal animations,
- voice narration and the seven-chapter quiz,
- a Three.js neural lab in `site/neural-game.ts`.

The showcase never replaces the real app. It embeds the actual app in an iframe and uses posters as a fallback. Demo modes seed a separate database.

## Build and release

```text
npm run build
  → tsc -b
  → vite build
      → dist/index.html + app assets
      → dist/preview.html + site assets
      → dist/wllama WASM
      → PWA icons, manifest, service worker

npx cap sync android|ios
  → copies dist into the native project
  → updates native plugin config

Gradle / Xcode
  → signed APK, AAB or iOS archive
```

The GitHub Pages workflow deploys `dist/`. The release workflow builds signed Android artifacts. The container workflow packages `dist/` behind nginx with COOP/COEP.

## Security boundaries

- **UI output** is rendered as markdown; raw HTML is not enabled.
- **Imported data** is treated as untrusted. Roles, numbers, enums, timestamps and message lengths are validated before use.
- **Model URLs** must be HTTPS and end in `.gguf`.
- **Native files** are checked for size before loading.
- **Android backup** is disabled; backup rules exclude app data.
- **iOS models** live in Caches and are re-downloadable.
- **No telemetry** exists to disable.
- **No server** exists to breach.

The threat model and reporting process are in [SECURITY.md](../SECURITY.md). The data map is in [PRIVACY.md](PRIVACY.md).

## Deliberate decisions

**CPU only.** GPU paths differ across devices and add risk. CPU inference is portable, consistent and easier to explain. The cost is speed.

**A small catalog.** Five verified models are easier to support than an arbitrary model marketplace. Custom GGUF URLs still exist for advanced users.

**WebAssembly on web.** A native server would defeat the privacy model. WebAssembly keeps inference in the browser, at the cost of performance.

**Capacitor rather than separate native UIs.** One UI codebase reduces drift across platforms. Native code is limited to what the web layer cannot do.

**Dexie rather than a server database.** Chats are local and small. IndexedDB is sufficient, survives reloads and requires no account.

**No analytics.** Product decisions are made from issues, discussions and direct feedback, not from tracking users.
