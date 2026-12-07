"""Verifies Supabase sign-in tokens (JWTs) sent as "Authorization: Bearer <token>".

Supabase signs access tokens in one of two ways:
  * Newer projects: asymmetric keys (ES256/RS256). We fetch Supabase's public
    keys from {SUPABASE_URL}/auth/v1/.well-known/jwks.json, so no secret is needed.
  * Older projects: a shared "legacy JWT secret" (HS256) from SUPABASE_JWT_SECRET.

Either way we check the signature, expiry, audience and issuer before trusting
anything inside the token.
"""

import logging
import uuid
from dataclasses import dataclass
from functools import lru_cache

import jwt
from fastapi import status

from app.core.config import get_settings
from app.core.errors import AppError

logger = logging.getLogger(__name__)

ASYMMETRIC_ALGORITHMS = {"ES256", "RS256"}


@dataclass(frozen=True)
class AuthenticatedUser:
    id: uuid.UUID
    email: str
    name: str


def _unauthorized(message: str = "Your session is invalid or has expired. Please sign in again.") -> AppError:
    return AppError(message, status_code=status.HTTP_401_UNAUTHORIZED)


@lru_cache
def _jwks_client(jwks_url: str) -> jwt.PyJWKClient:
    # Keys are cached in memory for 5 minutes, so we don't call Supabase on every request.
    return jwt.PyJWKClient(jwks_url, cache_keys=True, lifespan=300, timeout=10)


def _signing_key(token: str, algorithm: str):
    settings = get_settings()
    if algorithm == "HS256":
        secret = settings.supabase_jwt_secret.get_secret_value()
        if not secret:
            logger.error("Got an HS256 token but SUPABASE_JWT_SECRET is not set.")
            raise AppError("Sign-in is not configured on the server.", status_code=503)
        return secret
    if algorithm in ASYMMETRIC_ALGORITHMS:
        if not settings.supabase_url:
            logger.error("SUPABASE_URL is not set, so tokens can't be verified.")
            raise AppError("Sign-in is not configured on the server.", status_code=503)
        try:
            return _jwks_client(f"{settings.supabase_issuer}/.well-known/jwks.json").get_signing_key_from_jwt(token).key
        except jwt.PyJWKClientConnectionError as exc:
            logger.warning("Could not reach Supabase to fetch signing keys: %s", exc)
            raise AppError("Could not verify your session right now. Try again shortly.", status_code=503) from exc
        except jwt.PyJWKClientError as exc:
            raise _unauthorized() from exc
    raise _unauthorized()


def verify_access_token(token: str) -> AuthenticatedUser:
    try:
        algorithm = jwt.get_unverified_header(token).get("alg", "")
    except jwt.InvalidTokenError as exc:
        raise _unauthorized() from exc

    settings = get_settings()
    try:
        claims = jwt.decode(
            token,
            _signing_key(token, algorithm),
            algorithms=[algorithm],
            audience="authenticated",
            issuer=settings.supabase_issuer or None,
            options={"require": ["exp", "sub", "aud"]},
            leeway=30,  # tolerate small clock differences
        )
    except jwt.ExpiredSignatureError as exc:
        raise _unauthorized("Your session has expired. Please sign in again.") from exc
    except jwt.InvalidTokenError as exc:
        raise _unauthorized() from exc

    try:
        user_id = uuid.UUID(claims["sub"])
    except (ValueError, TypeError) as exc:
        raise _unauthorized() from exc

    email = str(claims.get("email") or "").strip().lower()
    metadata = claims.get("user_metadata") or {}
    name = str(metadata.get("name") or metadata.get("full_name") or "").strip()
    if not name:
        name = email.split("@")[0] if email else "Traveler"
    return AuthenticatedUser(id=user_id, email=email, name=name[:80])
