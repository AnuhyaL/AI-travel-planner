"""Test setup: an in-memory database and real signed tokens, no Supabase needed.

Environment variables are set BEFORE the app is imported, so the app's
settings pick them up instead of backend/.env.
"""

import os
import uuid
from datetime import date, datetime, timedelta, timezone

os.environ.update(
    {
        "ENVIRONMENT": "test",
        "DATABASE_URL": "sqlite://",
        "SUPABASE_URL": "https://test-project.supabase.co",
        "SUPABASE_JWT_SECRET": "test-secret-that-is-at-least-32-bytes-long!!",
        "ANTHROPIC_API_KEY": "",
        "CORS_ORIGINS": "http://localhost:5173",
    }
)

import jwt  # noqa: E402
from pydantic import SecretStr  # noqa: E402
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

import app.models  # noqa: E402,F401
from app.db.base import Base  # noqa: E402
from app.db.session import engine  # noqa: E402
from app.main import app  # noqa: E402

SECRET = os.environ["SUPABASE_JWT_SECRET"]
ISSUER = "https://test-project.supabase.co/auth/v1"


def make_token(
    user_id: uuid.UUID | None = None,
    email: str = "alex@example.com",
    name: str = "Alex Morgan",
    expires_in: int = 3600,
    audience: str = "authenticated",
    issuer: str = ISSUER,
    secret: str = SECRET,
) -> str:
    """Builds a token shaped like a real Supabase access token."""
    now = datetime.now(timezone.utc)
    claims = {
        "sub": str(user_id or uuid.uuid4()),
        "email": email,
        "aud": audience,
        "iss": issuer,
        "role": "authenticated",
        "iat": now,
        "exp": now + timedelta(seconds=expires_in),
        "user_metadata": {"name": name},
    }
    return jwt.encode(claims, secret, algorithm="HS256")


def auth_header(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def valid_trip(**overrides) -> dict:
    start = date.today() + timedelta(days=30)
    body = {
        "destination": "Kyoto, Japan",
        "startDate": start.isoformat(),
        "endDate": (start + timedelta(days=5)).isoformat(),
        "budget": 3000,
        "currency": "USD",
        "travelers": 2,
        "travelStyles": ["cultural", "food"],
        "activities": ["Temples & heritage", "Street food"],
        "avoid": ["Crowded nightlife"],
        "dietary": ["Vegetarian"],
        "accommodation": "boutique",
        "notes": "Anniversary trip",
    }
    body.update(overrides)
    return body


@pytest.fixture(autouse=True)
def fresh_database():
    Base.metadata.create_all(engine)
    yield
    Base.metadata.drop_all(engine)


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


@pytest.fixture
def alex() -> dict[str, str]:
    return auth_header(make_token(uuid.UUID("11111111-1111-1111-1111-111111111111")))


@pytest.fixture
def sam() -> dict[str, str]:
    return auth_header(
        make_token(uuid.UUID("22222222-2222-2222-2222-222222222222"), email="sam@example.com", name="Sam Lee")
    )


# ---- External services (Phases 4-8): always faked, never the network ----

import httpx  # noqa: E402

from app.core import http as http_module  # noqa: E402
from app.core.config import get_settings  # noqa: E402
from app.core.rate_limit import reset_rate_limits  # noqa: E402
from app.services import claude_service, places_service, routes_service, weather_service  # noqa: E402
from tests.fakes import ExternalApis, NoCredentialsClaude  # noqa: E402


@pytest.fixture(autouse=True)
def external_apis(monkeypatch):
    """Every test gets fake Open-Meteo/Google endpoints and an unconfigured Claude."""
    apis = ExternalApis()
    http_module.set_http_client(httpx.Client(transport=httpx.MockTransport(apis.handler)))
    claude_service.set_client(NoCredentialsClaude())
    monkeypatch.setattr(get_settings(), "google_maps_server_api_key", SecretStr(""))
    reset_rate_limits()
    for module in (weather_service, places_service, routes_service):
        module.clear_caches()
    yield apis
    http_module.set_http_client(None)
    claude_service.set_client(None)


@pytest.fixture
def google_key(monkeypatch):
    monkeypatch.setattr(get_settings(), "google_maps_server_api_key", SecretStr("test-google-key"))


def soon_trip(days: int = 4, offset: int = 2, **overrides) -> dict:
    """A trip starting in `offset` days, so it is inside the 16-day forecast window."""
    start = date.today() + timedelta(days=offset)
    return valid_trip(startDate=start.isoformat(), endDate=(start + timedelta(days=days - 1)).isoformat(), **overrides)
