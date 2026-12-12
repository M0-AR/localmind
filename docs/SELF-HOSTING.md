# Self-hosting LocalMind

LocalMind has no backend. The web app is a static build: HTML, CSS, JavaScript, WebAssembly and whatever model files you choose to download. Self-hosting means serving files and setting a few headers correctly.

You can use:

- the published container at `ghcr.io/m0-ar/localmind:latest`,
- the included `Dockerfile` and nginx config,
- any static host that supports custom headers,
- a local `npm run preview` for testing.

---

## The only hard requirement: COOP/COEP

wllama uses WebAssembly. Multi-threaded WebAssembly needs `SharedArrayBuffer`, and browsers expose it only to cross-origin-isolated pages. Send these headers on the document and its subresources:

```text
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

Without them the app still works, but wllama falls back to a single thread. It is slower. GitHub Pages cannot set these headers, which is why the public Pages demo is single-threaded and the container is the recommended self-host path.

The Vite dev server and `npm run preview` already send both headers.

---

## Docker

### Pull and run

```bash
docker pull ghcr.io/m0-ar/localmind:latest
docker run --rm -p 8080:8080 ghcr.io/m0-ar/localmind:latest
```

Open <http://127.0.0.1:8080>.

### Build locally

```bash
docker build -t localmind .
docker run --rm -p 8080:8080 localmind
```

### Compose

A ready-to-use [`docker-compose.yml`](../docker-compose.yml) is included:

```bash
docker compose up --build
```

The service is named `localmind`, publishes port `8080`, mounts no persistent volumes and runs as uid `101` from the nginx unprivileged image. The compose file uses a read-only root filesystem with tmpfs for `/tmp`, the nginx cache and the pid directory, drops all Linux capabilities and sets `no-new-privileges`. Because there is no backend, there is nothing to persist except optional model files, which are downloaded by the browser or the app.

### What is in the image

The multi-stage `Dockerfile`:

1. Uses Node 22 to install dependencies and build `dist/`.
2. Copies `dist/` into `nginxinc/nginx-unprivileged:1.27-alpine`.
3. Applies the headers in `docker/nginx.conf`.
4. Exposes port 8080.

The nginx configuration:

- serves the SPA fallback for unknown routes,
- serves `preview.html` as a real file,
- caches hashed assets for 30 days,
- keeps `sw.js` uncached,
- sets COOP, COEP, `X-Content-Type-Options`, `Referrer-Policy` and a conservative `Permissions-Policy`.

The image does not include model weights. Downloading a model is a user action, not a build step.

---

## Static hosting without Docker

### Build

```bash
npm install --ignore-scripts --no-audit --no-fund
npm run build
```

Upload the contents of `dist/` to your host.

Because Vite uses `base: './'`, the build works at:

- a domain root: `https://example.com/`
- a subpath: `https://example.com/localmind/`
- the GitHub Pages project path

Do not rewrite the asset paths to absolute `/assets/...` unless you also change `base`.

### Required headers

Configure your host to send:

```text
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

Examples:

**Netlify** (`public/_headers` or a redirects file):

```text
/*
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp
```

**Cloudflare Pages** (`public/_headers`):

```text
/*
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp
```

**Caddy**:

```caddy
example.com {
  root * /srv/localmind
  header {
    Cross-Origin-Opener-Policy same-origin
    Cross-Origin-Embedder-Policy require-corp
    X-Content-Type-Options nosniff
  }
  try_files {path} /index.html
  file_server
}
```

**Apache**:

```apache
<IfModule mod_headers.c>
  Header always set Cross-Origin-Opener-Policy "same-origin"
  Header always set Cross-Origin-Embedder-Policy "require-corp"
</IfModule>
```

### HTTPS

Use HTTPS in production. Model downloads from Hugging Face are HTTPS, and the browser will block mixed content. Use a reverse proxy with a certificate (Caddy, nginx + certbot, or your platform's managed TLS).

---

## Model hosting and CORS

By default, the catalog uses Hugging Face URLs. The browser fetches the model directly. Hugging Face serves permissive CORS headers for public files, so this works.

If you host your own GGUF files:

- serve them over HTTPS,
- allow `GET` and `HEAD` from your app's origin,
- expose `Content-Length` and `Content-Range` if you want progress and resume,
- do not require cookies or an account for the model URL,
- keep the URL stable; the web cache is keyed by URL,
- use a direct file URL, not an HTML download page.

For nginx:

```nginx
location /models/ {
  add_header Access-Control-Allow-Origin "https://your-app.example" always;
  add_header Access-Control-Allow-Methods "GET, HEAD, OPTIONS" always;
  add_header Access-Control-Expose-Headers "Content-Length, Content-Range" always;
  types { }
  default_type application/octet-stream;
  add_header Cache-Control "public, max-age=31536000, immutable" always;
}
```

Custom URLs must end in `.gguf` and use HTTPS. LocalMind verifies the downloaded size against the expected byte count before marking the model installed.

---

## Browser caching

wllama stores the model in the browser's Cache API / OPFS where available. The service worker caches the app shell, not the weights. This means:

- clearing site data removes downloaded models,
- browser eviction under storage pressure can remove a model,
- reinstalling the PWA does not necessarily remove the model,
- self-hosted model URLs should be immutable for cache correctness.

If you are testing a model update, change its URL or clear the site data. A changed file behind the same URL can collide with the cached copy.

---

## Security notes

- The app has no server-side secrets.
- The container runs nginx, not Node.
- No analytics, cookies or telemetry are injected.
- The `Permissions-Policy` disables camera, microphone and geolocation.
- CSP is intentionally not set by the sample config because the app uses inline SVG, blob URLs for downloads and a service worker. If you add a CSP, test the model download, blob export and wllama loading paths.
- If you put the app behind authentication, remember that model downloads are large and long-lived. Set timeouts and range support accordingly.
- Do not proxy model files through an endpoint that logs prompt data; there is no prompt data in a model download, but the principle matters.

---

## Updating

### Container

```bash
docker pull ghcr.io/m0-ar/localmind:latest
docker compose up -d
```

The image tag is immutable per digest; pin a version tag for production:

```bash
docker pull ghcr.io/m0-ar/localmind:v1.0.0
```

### Static build

```bash
git pull
npm install --ignore-scripts --no-audit --no-fund
npm run build
```

Upload the new `dist/`. The service worker cache name should change when the app shell changes; if you maintain a fork, bump `CACHE` in `public/sw.js` on releases.

---

## Verifying a deployment

```bash
curl -I https://your-host.example/
```

Look for:

```text
cross-origin-opener-policy: same-origin
cross-origin-embedder-policy: require-corp
```

Then:

1. Open the app.
2. Open DevTools → Application → Storage and confirm IndexedDB is available.
3. Check that `crossOriginIsolated` is `true` in the console.
4. Download SmolLM2 360M.
5. Ask a question with the network disabled.

If `crossOriginIsolated` is false, the headers are missing or applied only to the HTML document, not the worker/WASM paths. Check every response, including `wllama.wasm`.
