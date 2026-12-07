# TripWise AI

An AI travel planner that builds realistic, budget-aware day-by-day itineraries from real
place, route and weather data.

- **Frontend:** React + Vite, Tailwind CSS v4, React Router, Recharts, Google Maps JS
- **Backend:** Python FastAPI, Pydantic, SQLAlchemy, Alembic
- **Data/Auth:** Supabase (Postgres + Auth); local SQLite for development
- **AI:** Claude by Anthropic (official `anthropic` Python SDK, model `claude-opus-5-5`)
- **APIs:** Google Places (New) and Routes, Open-Meteo (weather, no key)

## What it does

- **Itineraries:** Claude plans each day from real Google Places candidates and the live
  forecast. Every stop shows its source ("Google Places" or "Unverified").
- **Schedules:** each day gets start times, travel time between stops (Google Routes or a
  labelled estimate), and warnings when a place may be closed or rain is forecast.
- **Backups:** every day has indoor backup options, and one click swaps a backup in.
- **Editing:** "Optimize routes" reorders stops to cut travel time. "Regenerate this day"
  rebuilds a single day with your instructions.
- **Weather:** Open-Meteo forecasts for the next 16 days. Later dates show no forecast
  rather than a guess.
- **Budget:** Claude's estimate compared with what you actually spend, plus alerts and a
  daily allowance.
- **Assistant:** a chat that answers questions using the trip's real data.
- **Map:** your stops, routes between them, place search and saved places.
- **Export:** a printable itinerary that saves as a PDF.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the design and
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) to put it online.

## Requirements

- Python 3.11+ (on Windows run it as `py`)
- Node.js 20+

## First-time setup (Windows PowerShell)

```powershell
# Backend
cd backend
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
alembic upgrade head      # creates/updates the tables (SQLite locally, or Supabase if DATABASE_URL is set)

# Frontend (new terminal)
cd frontend
npm install
Copy-Item .env.example .env
```

## Run

Terminal 1, backend:

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --port 8000
```

Terminal 2, frontend:

```powershell
cd frontend
npm run dev
```

- App: http://localhost:5173
- API docs: http://localhost:8000/api/docs
- Status page: http://localhost:5173/status (shows which keys are configured)

## Keys and accounts

The app works step by step: whatever is not configured yet is explained in the UI instead of
failing silently.

| What | Where it goes | Needed for |
|---|---|---|
| Supabase Project URL | `backend/.env` `SUPABASE_URL`, `frontend/.env` `VITE_SUPABASE_URL` | Sign-in |
| Supabase publishable (anon) key | `frontend/.env` `VITE_SUPABASE_ANON_KEY` | Sign-in |
| Supabase Session pooler URI | `backend/.env` `DATABASE_URL` (optional locally) | Cloud database |
| Claude API key | `backend/.env` `ANTHROPIC_API_KEY` | Itineraries and the assistant |
| Google server key | `backend/.env` `GOOGLE_MAPS_SERVER_API_KEY` | Verified places, real travel times, place search |
| Google browser key | `frontend/.env` `VITE_GOOGLE_MAPS_BROWSER_KEY` | Interactive map |

Open-Meteo needs no key. Restart the backend (or `npm run dev`) after changing a `.env` file.

### Supabase

1. Create a free project at https://supabase.com.
2. Copy the values in the table above. For `DATABASE_URL`, use Connect > **Session pooler** and
   replace `[YOUR-PASSWORD]`.
3. Authentication > URL Configuration: set Site URL to `http://localhost:5173`.
4. Run `alembic upgrade head` again after setting `DATABASE_URL`.

New users must confirm their email before signing in (Supabase default).

### Claude

Easiest on your own machine: run `ant auth login` (browser sign-in to a Claude Console account).
Or create a key at https://platform.claude.com and set `ANTHROPIC_API_KEY` in `backend/.env`.

If you also use Claude Code: when it warns that its own `/login` is expiring or has ended, run
`/login` there first. Otherwise Claude Code can switch to the Console sign-in without asking,
which sends the conversation to that Console organization and bills it.

### Google Maps Platform

In Google Cloud, enable **Places API (New)**, **Routes API** and **Maps JavaScript API**, then
create two keys:

- **Server key:** restricted to Places API (New) and Routes API. It lives only in `backend/.env`.
- **Browser key:** restricted to Maps JavaScript API and to HTTP referrers such as
  `http://localhost:5173/*`. It goes in `frontend/.env`.

## Tests

```powershell
# Backend: 103 tests, no keys or network needed (Claude, Google and Open-Meteo are faked)
cd backend
.\.venv\Scripts\Activate.ps1
pytest

# Frontend unit tests
cd frontend
npm test
```

CI runs both on every push (`.github/workflows/ci.yml`).

## Security

- `.env` files are git-ignored. Only `.env.example` is committed.
- Private keys (Claude, Google server key, database URL) live only in `backend/.env`.
  `frontend/.env` holds public `VITE_*` values only.
- Every API route checks the Supabase sign-in token and only returns the signed-in user's
  data. Another user's trip returns "not found".
- All input is validated with Pydantic. Claude's output is validated against a schema before
  anything is saved.
- Claude, chat and place search are rate limited per user. CORS only allows the origins in
  `CORS_ORIGINS`.
- Row Level Security is on for every table, so Supabase's public Data API can't read them.

## Troubleshooting

| Symptom | Fix |
|---|---|
| "Claude isn't set up yet" | Add `ANTHROPIC_API_KEY` to `backend/.env` and restart the backend. |
| "Claude rejected the API key" | The key is wrong or revoked: create a new one in the Claude Console. |
| Plans say "Unverified" and have no travel times | Add `GOOGLE_MAPS_SERVER_API_KEY`. |
| "Google rejected the place search" | Enable Places API (New) for that key and check its restrictions. |
| Map shows "needs a browser key" | Set `VITE_GOOGLE_MAPS_BROWSER_KEY` and restart `npm run dev`. |
| "We couldn't find ... on the map" | Use a city name, e.g. "Porto, Portugal". |
| "You've reached the limit for this action" | Per-user hourly limit; adjust `AI_GENERATIONS_PER_HOUR` etc. |
| Sign-in page says "isn't set up yet" | Add the two `VITE_SUPABASE_*` values and restart `npm run dev`. |
