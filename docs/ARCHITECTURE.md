# TripWise AI: Architecture

## The big picture

```

Browser (React + Vite + Tailwind)
   │   pages, forms, map (Google Maps JS, browser key), charts (Recharts)
   │   Supabase JS client → login / signup (gets a JWT)
   │
   │  HTTPS  /api/*   Authorization: Bearer <Supabase JWT>
   ▼
 FastAPI backend (Python)
   ├── api/routes/      thin HTTP layer: validate input (Pydantic), call a service
   ├── services/        business logic, one module per feature
   ├── models/          SQLAlchemy tables
   ├── schemas/         Pydantic request/response models (and Claude's output schema)
   └── core/            config (.env), errors, security, rate limits, HTTP client
   │
   ├──► Supabase Postgres (data)        ├──► Claude API (Anthropic SDK)
   ├──► Google Places (New) + Routes    └──► Open-Meteo (geocoding + weather, no key)
```

## Key design rules

1. **The frontend never holds private keys.** The Claude API key, Google server key, Supabase
   JWT secret and database URL live only in `backend/.env`. The browser only gets public
   values (`VITE_*`): the Supabase publishable key and a referrer-restricted Maps browser key.
2. **Facts come from APIs; Claude organizes them.** Places, ratings, opening hours, routes and
   weather come from Google and Open-Meteo. Claude receives them as context, may only reference
   places by their list number, and returns JSON that is validated before saving. Without
   Google, names are marked "Unverified". Costs are always labelled estimates.
3. **Routes are thin, services are thick.** A route validates input, calls one service and
   returns a schema, so logic is testable without HTTP.
4. **One error format.** Every failure returns
   `{"error": {"code": "...", "message": "...", "details": ...}}`. Errors from external APIs
   become friendly messages (`ai_not_configured`, `google_not_configured`, 429 on limits).
5. **Auth via Supabase.** The backend verifies the JWT on every protected endpoint (HS256 secret
   or the project's JWKS for ES256/RS256) and scopes all data to that user id.

## How "Generate plan" works (`services/itinerary_service.py`)

1. Geocode the destination with Open-Meteo, once per trip, and save the coordinates.
2. Fetch the forecast for dates inside the 16-day window. Other dates are marked
   "not available yet".
3. With a Google server key, run several Places Text Searches: top sights, the traveler's
   interests and styles, restaurants (matching dietary needs), cafes, and museums for indoor
   backups. Results are de-duplicated, places more than 60 km away are dropped, and the rest
   are numbered P1, P2, ...
4. Send Claude the trip, pace, forecast and place list (`claude_service.generate_structured`):
   - streaming, so long plans don't time out
   - structured output matching `AIItinerary`
   - `effort` from settings
   - server-side `fallbacks: "default"`
5. Validate and clean the answer, then attach real Google data by P-number. Unknown numbers
   are dropped, and durations and costs are clamped.
6. Schedule each day (`services/schedule_service.py`):
   - order stops morning, afternoon, evening, and optionally reorder within each part to cut
     travel time (meals keep their place)
   - compute travel legs: walking estimates for short hops, Google Routes driving times
     otherwise, or a labelled estimate
   - set start times, rounded to 5 minutes
   - add warnings when Google opening hours say a place is closed, or when outdoor stops fall
     on rainy days

## API

| Method | Path | Purpose |
|---|---|---|
| GET | /api/health, /api/health/db | Status and configured integrations (booleans only) |
| GET | /api/auth/me | Profile of the signed-in user |
| PUT | /api/users/me | Update name and preferences |
| GET/POST | /api/trips | List / create trips |
| GET/PUT/DELETE | /api/trips/{id} | Trip with its full plan / update / delete |
| POST | /api/trips/{id}/duplicate | Copy a trip and its plan |
| GET/POST, DELETE | /api/trips/{id}/expenses[/{expense_id}] | Actual expenses |
| POST | /api/trips/{id}/itinerary/generate | Claude plans the trip (rate limited) |
| POST | /api/trips/{id}/days/{n}/regenerate | Claude re-plans one day (rate limited) |
| POST | /api/trips/{id}/days/{n}/swap | Swap a backup into the plan |
| POST | /api/trips/{id}/optimize | Reorder stops to cut travel time |
| GET | /api/trips/{id}/weather | Forecast per trip day |
| POST | /api/trips/{id}/weather/refresh | Save the latest forecast into the plan |
| GET | /api/trips/{id}/budget | Budget vs Claude's estimate vs actual, alerts |
| GET/POST/DELETE | /api/trips/{id}/chat | Trip assistant conversation (rate limited) |
| GET | /api/places/search?q=&tripId= | Google Places search near the trip (rate limited) |
| GET/POST, DELETE | /api/places/saved[/{id}] | Saved places |

## Database tables

- `users` (profile, linked to the Supabase auth id) and `user_preferences`
- `trips`, with resolved location, plan notes and the time the plan was generated
- `itinerary_days`, with a forecast snapshot
- `activities`, with Google place data, a verified flag, travel leg, estimate and warnings
- `saved_places`, `budget_expenses`, `chat_conversations` and `chat_messages`

Migrations are managed with Alembic (`0001` initial, `0002` planning fields). On Postgres,
Row Level Security is on for every table, so Supabase's public Data API cannot read them; only
the backend, which connects as the database owner, can. Without `DATABASE_URL`, a local SQLite
file is used.

## Frontend routes

| Path | Page | Access |
|---|---|---|
| / | Landing | public |
| /login, /register | Auth | public |
| /status | System status | public |
| /app | Dashboard | signed in |
| /app/trips | Saved trips | signed in |
| /app/trips/new, /app/trips/:id/edit | Create / edit a trip | signed in |
| /app/trips/:id | Itinerary (generate, regenerate day, optimize, swap backups) | signed in |
| /app/map?trip=id | Map, place search, saved places | signed in |
| /app/assistant?trip=id | Claude chat about the trip | signed in |
| /app/budget?trip=id | Budget dashboard | signed in |
| /app/profile | Profile and preferences | signed in |
| /print/trips/:id | Printable itinerary (Save as PDF) | signed in |

## Testing

- **Backend** (`backend/tests`, 103 tests): auth (HS256 and ES256), trips, expenses,
  validation, ownership, weather, places, scheduling, itinerary generation, budget and chat.
  External services are faked with `httpx.MockTransport` and a fake Claude client.
  `test_claude_sdk.py` runs the real Anthropic SDK against a mocked HTTP layer, to prove the
  request shape (streaming, structured output, effort, fallbacks) is accepted.
- **Frontend** (`npm test`, Vitest): budget, date and itinerary helpers.
- **CI** (`.github/workflows/ci.yml`): migrations, `alembic check`, both test suites, build.

## Limits worth knowing

- Rate limits are kept in memory per process. With several servers, move them to Redis.
- Generation is a single request that can take a minute or two for long trips; the UI shows
  progress. A job queue would be the next step at scale.
- Forecasts only exist 16 days ahead. Plans made earlier can be refreshed with
  "Refresh weather" closer to the date.
