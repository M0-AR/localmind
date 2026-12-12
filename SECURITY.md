# Security policy

## Supported versions

| Version | Supported |
| --- | --- |
| `1.x` | Yes |
| `< 1.0` | No |

Security fixes are shipped on the latest release line.

## Reporting a vulnerability

Please **do not open a public issue** for a vulnerability.

Use GitHub's private vulnerability reporting:

<https://github.com/M0-AR/localmind/security/advisories/new>

Include:

- affected version or commit,
- platform (web, Android, iOS, container),
- reproduction steps or a proof of concept,
- impact assessment,
- any suggested fix.

You should receive an acknowledgement within a few days. This is a volunteer project, so no formal SLA or bug bounty is offered. Please allow time for a fix before public disclosure.

## Threat model

LocalMind is a client-only app. The most relevant security boundaries are:

1. **Imported data** — JSON backups and chat files are untrusted input.
2. **Model files and URLs** — a user can add a custom HTTPS GGUF URL.
3. **Native runtime** — llama.cpp and native plugins process model files.
4. **Web content** — model output and downloaded text are displayed in the UI.
5. **Build and release** — signed Android artifacts and published container images.
6. **Local device** — anyone with unlock access to the device can read local data unless the OS encrypts it.

### In scope

- Cross-site scripting through model output, imported chats, titles or filenames.
- Path traversal or arbitrary file write through model names, exports or imports.
- Prototype pollution or unsafe object merging through imported JSON.
- Bypass of the HTTPS/`.gguf` validation for model URLs.
- Signature, checksum or release-pipeline compromise.
- Leakage of prompts or chat history to a network endpoint other than a user-initiated model download or link.
- Container misconfiguration that weakens the documented headers or exposes unintended files.
- Dependency vulnerabilities with a plausible exploit path in this app.

### Out of scope

- The inherent capability limits or factual errors of a small language model.
- A compromised device, browser, operating system or root/jailbreak.
- Malicious browser extensions or a compromised model host chosen by the user.
- Denial of service from intentionally huge model files or prompts on your own device.
- Vulnerabilities in third-party model weights that do not affect the LocalMind runtime.
- Missing security headers on GitHub Pages that the platform does not allow (COOP/COEP is documented; Pages is single-threaded).

## Existing hardening

- Imported JSON is sanitized: roles, enums, numbers, timestamps and text lengths are validated before use.
- Custom model URLs must be HTTPS and end in `.gguf`.
- Native model files are checked for existence and expected size before loading.
- Incomplete native downloads are deleted.
- Android cloud backup and device transfer are disabled; backup rules exclude app data.
- iOS stores re-downloadable models in `Library/Caches` and ships a privacy manifest.
- Android release builds are signed; release workflows verify signatures and 16 KB alignment.
- The web UI renders markdown without raw HTML.
- No analytics, telemetry, account system or inference server exists.

## Dependency and release hygiene

- Dependabot watches npm and GitHub Actions.
- The CI workflow runs type-checking, linting, the web build and an Android debug build.
- Release artifacts include SHA-256 checksums.
- The Android keystore is never committed; CI receives it through encrypted repository secrets.
- Container images are built from the repository's `Dockerfile` and published to GHCR.

## Safe usage guidance

- Download models from publishers you trust.
- Verify the release checksum before installing an APK.
- Keep the operating system and browser updated.
- Use full-disk encryption and a device passcode.
- Treat exported chat files as sensitive; they leave the app sandbox by design.
- If you self-host, use HTTPS and review any reverse-proxy or authentication layer you add.
