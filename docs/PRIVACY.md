# Privacy policy and data map

**Effective date:** December 12, 2026

LocalMind is a local-first application. It does not require an account and does not operate an inference server. This document describes every category of data the app touches and where it lives.

## Summary

- Prompts, replies, chat history, settings and downloaded models stay on your device.
- There is no analytics, telemetry, advertising SDK or crash-reporting SDK.
- The app initiates network requests only to download a model (and to open links you tap).
- Model providers can see the download request, including your IP address and user agent, as with any HTTPS download.
- The static host that serves the web app can see requests for app files, as with any website.
- Deleting the app or clearing site data removes local data. Exported files remain wherever you saved or shared them.

## Data the app stores

| Data | Where it is stored | Why |
| --- | --- | --- |
| Chat messages and titles | IndexedDB / WebView storage | Conversation history |
| System prompt and generation parameters | IndexedDB / WebView storage | Per-chat behavior |
| App settings (theme, accent, font size, device RAM) | IndexedDB / WebView storage | Preferences |
| Installed model records | IndexedDB / WebView storage | Track file path, size and license metadata |
| Model weights on Android | App private data directory | Offline inference |
| Model weights on iOS | `Library/Caches` | Offline inference; Apple may reclaim this directory |
| Model weights on web | Browser Cache API / OPFS | Offline inference after first download |
| Demo chats | Separate `localmind-demo` IndexedDB database | Public demos and screenshots |

No server database exists. There is no account identifier, email address, phone number or payment record in the app.

## Network requests

### Model downloads

When you install a model, the app requests the GGUF file from the URL shown on the model card, or from a custom HTTPS URL you provide. The model host receives standard request metadata: IP address, user agent, requested path and time. LocalMind does not add an account token or a prompt to that request.

The default catalog uses Hugging Face. Its privacy policy applies to the download request. If you self-host models, your server's policy applies.

### External links

License links and repository links open in your system browser or an in-app browser. Those sites receive the request and apply their own privacy policies. LocalMind does not instrument those visits.

### Static hosting

The web app is served by GitHub Pages or your self-hosted host. The host can see requests for HTML, JavaScript, WebAssembly and icons, as any web host can. LocalMind does not add analytics beacons, fingerprinting or tracking cookies.

## What never happens

- No prompt or reply is uploaded to an inference API.
- No chat history is synchronized to a cloud account.
- No telemetry events are sent.
- No advertising identifiers are read.
- No contact list, location, camera, microphone or photo library is accessed.
- No model output is used to train a model.
- No third-party analytics script is loaded.

## Permissions

- **Internet** — required to download models and open links.
- **File access** — only through the system file picker for import, and through the share sheet for export.
- **No camera, microphone, location or contacts permission** is requested.

## Exports and shares

When you export a chat or a JSON backup, the app creates a file in temporary/cache storage and opens the system share sheet on native, or downloads it in the browser. The file leaves the app only because you chose a destination. That destination's privacy policy applies.

## Retention and deletion

- **Delete a chat** — removes it from local storage.
- **Delete a model** — removes the local file/cache entry and its installed record.
- **Reset app** — clears chats, settings, installed-model records and cached model data.
- **Uninstall Android app** — removes app data, including models.
- **Delete iOS app** — removes app data; models in Caches may be reclaimed earlier by the system.
- **Clear site data** — removes IndexedDB, cache and service worker data for the web app.
- **Exported files** — must be deleted from the destination where you saved or shared them.

There is no server-side account or backup to delete.

## Children

LocalMind is a general-purpose productivity tool. It is not directed at children under 13 and does not knowingly collect personal information from children. Because there is no account and no server collection, there is no child profile to delete.

## If you fork or self-host

If you add analytics, accounts, a hosted inference API, crash reporting or cloud sync, you become responsible for the resulting data. Update this policy and the store disclosures. Do not keep the “no data collection” claim if you add collection.

## Changes

Material changes will be recorded in the repository history and, for a published app, in the release notes. The effective date at the top of this file will change.

## Contact

Privacy questions can be opened as a GitHub issue at <https://github.com/M0-AR/localmind/issues>. Security vulnerabilities should follow [SECURITY.md](../SECURITY.md), not a public issue.
