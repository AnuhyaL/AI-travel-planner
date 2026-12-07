"""Application settings loaded from environment variables / backend/.env.

Every secret is a SecretStr so it is never printed in logs or error messages.
Use get_settings() everywhere instead of creating Settings() directly.
"""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

# backend/ folder (this file lives in backend/app/core/config.py)
BACKEND_DIR = Path(__file__).resolve().parents[2]
LOCAL_SQLITE_URL = f"sqlite:///{(BACKEND_DIR / 'tripwise.db').as_posix()}"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # ---- App ----
    app_name: str = "TripWise AI"
    app_version: str = "1.0.0"
    environment: Literal["development", "test", "production"] = "development"
    debug: bool = False
    api_prefix: str = "/api"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # ---- Database ----
    database_url: SecretStr = SecretStr("")

    # ---- Supabase Auth ----
    supabase_url: str = ""
    supabase_jwt_secret: SecretStr = SecretStr("")

    # ---- AI: Claude by Anthropic ----
    anthropic_api_key: SecretStr = SecretStr("")
    claude_model: str = "claude-opus-5-5"
    # How hard Claude thinks. Itineraries benefit from "medium"; chat stays quick on "low".
    claude_effort: Literal["low", "medium", "high", "xhigh", "max"] = "medium"
    claude_chat_effort: Literal["low", "medium", "high", "xhigh", "max"] = "low"
    claude_max_tokens: int = 64000
    claude_timeout_seconds: float = 600
    # If Claude's safety classifiers decline a request, retry it on Anthropic's
    # recommended fallback model instead of failing (server-side, one round trip).
    claude_fallbacks_enabled: bool = True

    # ---- External APIs ----
    google_maps_server_api_key: SecretStr = SecretStr("")
    open_meteo_base_url: str = "https://api.open-meteo.com/v1"
    open_meteo_geocoding_url: str = "https://geocoding-api.open-meteo.com/v1"
    http_timeout_seconds: float = 15
    amadeus_client_id: SecretStr = SecretStr("")
    amadeus_client_secret: SecretStr = SecretStr("")

    # ---- Rate limits (per signed-in user, per hour) ----
    ai_generations_per_hour: int = 12
    chat_messages_per_hour: int = 60
    place_searches_per_hour: int = 120

    @property
    def cors_origin_list(self) -> list[str]:
        """CORS_ORIGINS is a comma-separated string; turn it into a list."""
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def sqlalchemy_url(self) -> str:
        """The URL SQLAlchemy connects to.

        Supabase gives "postgresql://..." URLs; we tell SQLAlchemy to use the
        modern psycopg (v3) driver. With no DATABASE_URL in development we fall
        back to a local SQLite file so you can work before Supabase is set up.
        """
        url = self.database_url.get_secret_value().strip()
        if not url:
            if self.environment == "production":
                raise RuntimeError("DATABASE_URL must be set in production.")
            return LOCAL_SQLITE_URL
        for prefix in ("postgresql://", "postgres://"):
            if url.startswith(prefix):
                return "postgresql+psycopg://" + url[len(prefix):]
        return url

    @property
    def supabase_issuer(self) -> str:
        """The "iss" claim Supabase puts in its access tokens."""
        return f"{self.supabase_url.rstrip('/')}/auth/v1" if self.supabase_url else ""

    def integration_status(self) -> dict[str, bool]:
        """Which integrations have credentials set. Reports True/False only, never values."""

        def has(secret: SecretStr) -> bool:
            return bool(secret.get_secret_value().strip())

        return {
            "database": has(self.database_url),
            "supabase_auth": bool(self.supabase_url.strip()),
            "claude_llm": has(self.anthropic_api_key),
            "google_maps": has(self.google_maps_server_api_key),
            "open_meteo": bool(self.open_meteo_base_url.strip()),  # free, no key needed
            "amadeus": has(self.amadeus_client_id) and has(self.amadeus_client_secret),
        }


@lru_cache
def get_settings() -> Settings:
    """Cached so .env is read once per process."""
    return Settings()
