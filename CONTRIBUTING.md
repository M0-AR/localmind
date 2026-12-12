# Contributing to LocalMind

Thanks for taking the time to improve LocalMind. The project values focused changes, honest claims and a privacy-first architecture.

## Before you start

- Search existing issues and pull requests.
- For a large feature, open an issue first so the scope is agreed.
- For a security vulnerability, follow [SECURITY.md](SECURITY.md) instead of opening a public issue.
- By participating, you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).

## Setup

Requirements: Node.js 22+, npm 10+, and a modern browser. Android work also needs JDK 21 and the Android SDK; iOS work needs macOS, Xcode and CocoaPods.

```bash
git clone https://github.com/M0-AR/localmind.git
cd localmind
npm install --ignore-scripts --no-audit --no-fund
npm run dev
```

The `--ignore-scripts` flag avoids a native postinstall that is not needed for the web build. If your machine can build native dependencies, a plain install may work too.

## Checks

Run these before opening a pull request:

```bash
npm run typecheck
npm run lint
npm run build
```

For UI changes, include a screenshot or a short recording. Use the demo mode (`/?demo=chat`) so no personal chats appear in the capture.

For Android changes:

```bash
npm run build
npx cap sync android
node node_modules/@cantoo/capacitor-llama/install/download-native-artifacts.js
cd android
./gradlew assembleDebug
```

For iOS changes, build the CocoaPods workspace on macOS and state in the PR what was compiled and what was not.

## Scope

Good contributions:

- bug fixes with a clear reproduction,
- accessibility and keyboard navigation,
- mobile layout and performance,
- new CPU-friendly GGUF entries with verified size, license and URL,
- documentation corrections,
- tests or reproducible verification steps,
- self-hosting and packaging improvements.

Please avoid:

- adding analytics, telemetry, accounts or a hosted inference dependency,
- adding a large framework or state library without a strong reason,
- changing the privacy model without a design discussion,
- committing model weights, keystores, passwords or personal screenshots,
- drive-by rewrites of unrelated code.

## Code style

- TypeScript, React function components and hooks.
- Match the existing formatting and naming.
- Prefer small, readable functions over clever abstractions.
- Keep comments for non-obvious constraints, not for restating the code.
- Do not add a dependency if the platform or an existing package already solves the problem.
- Keep native configuration changes mirrored in docs when behavior changes.

## Model catalog entries

A catalog addition must include:

- a direct HTTPS GGUF URL,
- the exact file size in bytes,
- the quantization and model architecture metadata used by the fit estimator,
- a license name and license URL,
- a short, accurate description and suggested RAM.

Verify the URL downloads the expected file and that the license allows redistribution. LocalMind downloads from the publisher; it does not rehost weights.

## Commits

Use a concise imperative subject. Conventional prefixes are welcome but not required:

```text
fix: reject truncated native model files
feat: add Qwen3.5 0.8B Q8_0 to the catalog
docs: explain COOP/COEP for self-hosting
```

Keep commits focused. Do not amend or force-push a PR that is under review unless asked.

## Pull requests

A good PR explains:

1. What changed.
2. Why it changed.
3. How it was verified.
4. What was not verified (especially for iOS or store distribution).
5. Any user-visible tradeoff.

Screenshots and recordings are expected for UI work. Logs are useful for native and model-download fixes. Remove personal data from both.

## Documentation

Claims in the README and docs must be reproducible. If a platform was not built in your environment, say so. Do not describe an unverified store listing, signed binary or device test as complete.

## License

By contributing, you agree that your contribution is licensed under the repository's MIT license.
