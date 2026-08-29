# Deploy RILEY (portfolio) — Netlify + Render free

Live demo pattern: **static React on Netlify** + **FastAPI on Render free**, default AI = **demo (rule-based)**. Visitors can optionally paste their own OpenAI/Groq key (BYOK) — keys stay in the browser session and are sent only as request headers (never stored on the server).

## Architecture

```
Netlify (free)                     Render free web service
┌──────────────────┐               ┌─────────────────────────┐
│ React (Vite)     │ ── HTTPS ───▶ │ FastAPI + SQLite seed   │
│ VITE_API_URL=…   │               │ AI_PROVIDER=demo        │
└──────────────────┘               └─────────────────────────┘
```

## 1. One-click deploy (recommended)

Repo: https://github.com/Lgernier/riley-resource-allocation

**Deploy to Render (API + UI together):**  
https://render.com/deploy?repo=https://github.com/Lgernier/riley-resource-allocation

1. Sign in to Render with GitHub
2. Click **Apply** on the Blueprint (`render.yaml`)
3. Wait for the first build (~3–5 min; installs Node + Python)
4. Open the `.onrender.com` URL — SPA + API on one host

Monthly AI caps (defaults): **500 site-wide / 50 per visitor** via `AI_MONTHLY_CALL_LIMIT` and `AI_MONTHLY_CALL_LIMIT_PER_IP`.

## 1b. Deploy the API only (Render)

1. Push this repo to GitHub.
2. [Render Dashboard](https://dashboard.render.com) → **New → Web Service**.
3. Connect the repo.
4. Settings:
   - **Root Directory:** `RILEY_SYSTEM_UPDATED/RILEY_SYSTEM/Backend`
   - **Runtime:** Python 3
   - **Build:** `pip install -r requirements.txt`
   - **Start:** `uvicorn main:app --host 0.0.0.0 --port $PORT`
5. Environment variables:

| Key | Value |
|-----|--------|
| `AI_PROVIDER` | `demo` |
| `SEED_ON_STARTUP` | `true` |
| `DATABASE_PATH` | `data/riley.db` |
| `CORS_ORIGINS` | `https://YOUR-SITE.netlify.app,http://localhost:3000` |

6. Deploy → copy the public URL, e.g. `https://riley-api.onrender.com`.
7. Smoke test: open `https://riley-api.onrender.com/health` — should show `employees` / `projects` after seed.

**Note:** Render free services spin down after ~15 minutes idle (cold start ~30–60s). That’s fine for a portfolio.

## 2. Deploy the UI (Netlify)

1. [Netlify](https://app.netlify.com) → **Add new site → Import from Git**.
2. Settings:
   - **Base directory:** `RILEY_SYSTEM_UPDATED/RILEY_SYSTEM/Frontend`
   - **Build command:** `npm ci && npm run build`
   - **Publish directory:** `dist`
3. Environment variable:

| Key | Value |
|-----|--------|
| `VITE_API_URL` | `https://riley-api.onrender.com` (your Render URL, no trailing slash) |

4. Deploy. SPA redirects are in `Frontend/netlify.toml`.

## 3. After deploy — update CORS

Set Render `CORS_ORIGINS` to your real Netlify URL, then redeploy the API (or restart).

## 4. Optional: owner-paid AI

If you want LLM responses without visitor keys (you pay):

- `AI_PROVIDER=openai` + `OPENAI_API_KEY=sk-...` **or**
- `AI_PROVIDER=groq` + `GROQ_API_KEY=gsk_...`

Keep a hard spend limit in the OpenAI/Groq dashboards. Rate limit: `AI_RATE_LIMIT_PER_MINUTE` (default 20).

## 5. Visitor BYOK (recommended for portfolio)

1. Open **Integrations** in the live app.
2. Choose **OpenAI** or **Groq**.
3. Paste an API key — stored in `sessionStorage` only.
4. Smart Allocation / Optimize use that key via `X-API-Key` header.

## Local development

```bash
# Backend
cd RILEY_SYSTEM_UPDATED/RILEY_SYSTEM/Backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000

# Frontend
cd ../Frontend
npm install
# optional: echo VITE_API_URL=http://localhost:8000 > .env.local
npm run dev
```

## What works without any AI keys

- People DB, Projects, Teams, CSV import
- Rule-based **Optimize** and Smart Allocation (demo mode)
- Charts and apply-moves flows

## Monthly AI call limits

| Env | Default | Meaning |
|-----|---------|---------|
| `AI_MONTHLY_CALL_LIMIT` | `500` | Site-wide AI chat/allocate calls per calendar month |
| `AI_MONTHLY_CALL_LIMIT_PER_IP` | `50` | Per-visitor monthly cap |
| `AI_RATE_LIMIT_PER_MINUTE` | `20` | Short-term burst protection |

When a limit is hit, `/ai/chat` and `/ai/allocate` return **429**. Rule-based project Optimize (without AI) still works. Usage appears on `/ai/status` and `/health` as `ai_usage`.
