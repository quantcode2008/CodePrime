# Deploying BriefReady

BriefReady can be deployed either as a **single multi-service Vercel project** (`vercel.json` at the repo root) or split across **Vercel (web)** + **Render/Railway (`Dockerfile`)**:

- **Vercel Services (recommended, single domain):**
  - `web` (`apps/web`, `vite`) → served at `/(.*)`
  - `api` (`apps/api`, `express`) → served at `/api/(.*)`
- **Split Hosting (optional):**
  - **Web (`apps/web`)** → Vercel
  - **API (`apps/api`)** → Render or Railway via Docker (`Dockerfile`)

---

## 1. Environment Variables

### API (`apps/api`)

| Variable               | Required           | Default                     | Description                                                                                                                  |
| :--------------------- | :----------------- | :-------------------------- | :--------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`             | Yes (prod)         | `development`               | Set to `production` in deployed environments.                                                                                |
| `PORT`                 | Platform-injected  | `3001`                      | Port bound by Express (Render/Railway inject `PORT` automatically).                                                          |
| `WEB_ORIGIN`           | Yes (prod)         | `http://localhost:5173`     | Exact allowed frontend origin(s) for CORS (comma-separated, no trailing slash, no `*`). Required when `NODE_ENV=production`. |
| `LLM_PROVIDER`         | No                 | `auto`                      | `auto`, `anthropic`, `openai`, or `mock`.                                                                                    |
| `MOCK_MODE`            | No                 | `false`                     | Set `"true"` to force deterministic heuristic mode even if an API key is set.                                                |
| `ANTHROPIC_API_KEY`    | For live Anthropic | `""`                        | Server-only Anthropic API key.                                                                                               |
| `ANTHROPIC_MODEL`      | No                 | `claude-3-5-sonnet-latest`  | Anthropic model name.                                                                                                        |
| `OPENAI_API_KEY`       | For live OpenAI    | `""`                        | Server-only OpenAI or OpenAI-compatible API key.                                                                             |
| `OPENAI_BASE_URL`      | No                 | `https://api.openai.com/v1` | OpenAI-compatible API base URL.                                                                                              |
| `OPENAI_MODEL`         | No                 | `gpt-4o-mini`               | OpenAI model name.                                                                                                           |
| `RATE_LIMIT_WINDOW_MS` | No                 | `60000`                     | Sliding window in ms for `POST /api/analyse` rate limiting.                                                                  |
| `RATE_LIMIT_MAX`       | No                 | `10`                        | Max requests per IP per window on `POST /api/analyse`.                                                                       |
| `LOG_LEVEL`            | No                 | `info`                      | Pino log level (`fatal`, `error`, `warn`, `info`, `debug`, `trace`, `silent`).                                               |

### Web (`apps/web`)

| Variable       | Required   | Default                              | Description                                                                                |
| :------------- | :--------- | :----------------------------------- | :----------------------------------------------------------------------------------------- |
| `VITE_API_URL` | Yes (prod) | `""` (uses Vite `/api` proxy in dev) | Deployed API base URL without trailing slash (e.g. `https://briefready-api.onrender.com`). |

---

## 2. Deploy Both Services Together on Vercel (`vercel.json`)

The root `vercel.json` defines two services under `services`:

- `api` (`apps/api`, `express`, entrypoint `dist/server.js`) routed from `/api/(.*)`
- `web` (`apps/web`, `vite`, SPA fallback rewrite to `/index.html`) routed from `/(.*)`

1. In Vercel, click **Add New → Project** and import this repository with Root Directory `.`.
2. Leave `VITE_API_URL` **unset** so the frontend calls relative `/api/*` paths on the same domain.
3. Add server environment variables (`ANTHROPIC_API_KEY` and/or `OPENAI_API_KEY`, or `MOCK_MODE=true`). On Vercel (`VERCEL=1`), `apps/api` automatically allows `VERCEL_PROJECT_PRODUCTION_URL`, `VERCEL_BRANCH_URL`, and `VERCEL_URL` for CORS (set `WEB_ORIGIN` explicitly if you attach additional custom domains).
4. Test locally with all services wired together via:
   ```bash
   vercel dev
   ```

---

## 3. Alternative: Deploy the API Separately (Render or Railway)

### Option A: Render (`render.yaml` + `Dockerfile`)

1. Push your repository to GitHub.
2. In the Render dashboard, click **New → Blueprint** and select this repository.
3. Render reads `render.yaml` and creates the `briefready-api` Docker service with health checks at `/api/health`.
4. Set the prompted secret environment variables in Render:
   - `WEB_ORIGIN`: temporarily use `http://localhost:5173`, then update to your exact Vercel URL (`https://your-app.vercel.app`) right after Step 3.
   - `ANTHROPIC_API_KEY` and/or `OPENAI_API_KEY` (or set `MOCK_MODE=true` for a key-free demo).
5. Wait for the deploy to become healthy and verify:
   ```bash
   curl https://your-api-url.onrender.com/api/health
   # Expected: {"status":"ok","mode":"live"} (or "mock")
   ```

### Option B: Railway (`railway.json` + `Dockerfile`)

1. In Railway, click **New Project → Deploy from GitHub repo** and select this repository.
2. Railway automatically detects `railway.json` and builds using `Dockerfile` with health checks on `/api/health`.
3. Under **Variables**, add:
   - `NODE_ENV=production`
   - `WEB_ORIGIN=https://your-app.vercel.app`
   - `LLM_PROVIDER=auto`
   - `MOCK_MODE=false` (or `"true"` for demo without keys)
   - `ANTHROPIC_API_KEY` or `OPENAI_API_KEY`
   - `RATE_LIMIT_WINDOW_MS=60000`
   - `RATE_LIMIT_MAX=10`
4. Generate a public domain under **Settings → Networking** and verify `GET /api/health`.

---

## 4. Deploy Standalone Web App (When Using Render/Railway API)

1. Deploy `apps/web` to Vercel (or set `VITE_API_URL=https://your-deployed-api-url` with no trailing slash).
2. **Lock Production CORS**: On Render/Railway, set `WEB_ORIGIN` to your exact `https://` frontend URL (no trailing slash, no `*`), then redeploy/restart the API service.

---

## 4. Verify Production Builds Locally

Run the same commands CI executes before pushing:

```bash
npm ci
npm run build --workspace=@briefready/shared
npm run typecheck
npm run lint
npm run test
npm run build
```

Test the compiled production API server locally:

```bash
NODE_ENV=production \
PORT=3001 \
WEB_ORIGIN=https://briefready.vercel.app \
MOCK_MODE=true \
npm run start --workspace=@briefready/api
```

Verify health check and CORS lock:

```bash
curl -i http://localhost:3001/api/health
curl -i -H "Origin: https://briefready.vercel.app" http://localhost:3001/api/health
curl -i -H "Origin: https://unauthorized.example.com" http://localhost:3001/api/health
```
