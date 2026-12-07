# Deploying TripWise AI

A simple, low-cost setup:

| Part | Host | Why |
|---|---|---|
| Database and sign-in | Supabase | Already used in development |
| Backend (FastAPI) | Render (Docker) | Uses `render.yaml` and `backend/Dockerfile` |
| Frontend (React) | Vercel | Static build with `frontend/vercel.json` |

Any host that runs a Docker image (Fly.io, Railway, Google Cloud Run) works the same way for
the backend, and any static host (Netlify, Cloudflare Pages) works for the frontend, as long as
every path falls back to `index.html`.

## 1. Push the code to GitHub

`.gitignore` already excludes `.env` files, `.venv`, `node_modules` and local databases.
Before the first push, check that no secrets are staged:

```powershell
git status
git diff --cached --name-only | Select-String "\.env$"   # must print nothing
```

## 2. Supabase (production project)

1. Use your existing project or create a new one for production.
2. Copy the **Session pooler** connection string (Connect button) and the **Project URL**.
3. The database tables are created by the backend on startup (`alembic upgrade head` runs
   before Uvicorn in the Docker image).

## 3. Backend on Render

1. In Render: New > Blueprint, and pick your repository. Render reads `render.yaml`.
2. Fill in the secret values it asks for:
   - `DATABASE_URL`: the Supabase Session pooler URI
   - `SUPABASE_URL`: the Project URL
   - `ANTHROPIC_API_KEY`: from the Claude Console (platform.claude.com)
   - `GOOGLE_MAPS_SERVER_API_KEY`: the server key (Places API (New) and Routes API only)
   - `CORS_ORIGINS`: your frontend URL, e.g. `https://tripwise.vercel.app` (set it after step 4
     if you don't know it yet)
   - `SUPABASE_JWT_SECRET`: only for older projects that still use the legacy JWT secret
3. Deploy. Check `https://<your-api>.onrender.com/api/health`. It should return
   `"status": "ok"`, with `true` for each integration you configured.

In production the interactive API docs are hidden (set `DEBUG=true` temporarily to see them),
and responses include HSTS and other security headers.

## 4. Frontend on Vercel

1. In Vercel: Add New > Project, pick the repository, set **Root Directory** to `frontend`.
2. Environment variables (all public by design):
   - `VITE_API_BASE_URL` = `https://<your-api>.onrender.com`
   - `VITE_SUPABASE_URL` = the Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY` = the publishable (or legacy anon) key
   - `VITE_GOOGLE_MAPS_BROWSER_KEY` = the browser key
   - `VITE_GOOGLE_MAPS_MAP_ID` = your Map ID (Google Cloud > Map Management)
3. Deploy, then put the Vercel URL into the backend's `CORS_ORIGINS` and redeploy the backend.

## 5. Connect the pieces

- **Supabase > Authentication > URL Configuration:** set Site URL to your Vercel URL, and add
  it (plus `http://localhost:5173` for development) to Redirect URLs.
- **Google Cloud > browser key > HTTP referrers:** add `https://<your-app>.vercel.app/*`.
- **Google Cloud > server key:** restrict it to Places API (New) and Routes API. If your host
  has fixed outbound IPs, add an IP restriction too.
- **Claude Console:** set a monthly spend limit for the workspace that owns the key.

## 6. Check it works

1. Open `/status` on the deployed frontend: every row you configured should be green.
2. Register, confirm the email, sign in.
3. Create a trip starting within 16 days, then generate a plan. You should see "Google Places"
   badges, travel times and a forecast.
4. Ask the assistant a question, log an expense, and open Export PDF.

## Running the backend image yourself

```powershell
docker build -t tripwise-api ./backend
docker run --env-file backend/.env -e ENVIRONMENT=production -p 8000:8000 tripwise-api
```

## Operations notes

- **Scaling:** the per-user rate limiter is in memory, so run one process per container.
  For several instances, move the counters to Redis (`app/core/rate_limit.py`).
- **Costs:** Claude requests are limited per user (`AI_GENERATIONS_PER_HOUR`,
  `CHAT_MESSAGES_PER_HOUR`), and Google searches by `PLACE_SEARCHES_PER_HOUR`. Lower them
  for a public demo.
- **Logs:** each Claude call logs its request id and token usage (never the key or the prompt).
- **Rotating keys:** change the value in Render or Vercel and redeploy. Nothing is stored in git.
