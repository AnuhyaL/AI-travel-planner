"""Newer Supabase projects sign tokens with ES256 key pairs (verified via JWKS).

We create a real ES256 key pair and stand in for Supabase's key endpoint.
"""

import uuid
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import jwt
from cryptography.hazmat.primitives.asymmetric import ec

from app.core import security
from tests.conftest import ISSUER, auth_header

PRIVATE_KEY = ec.generate_private_key(ec.SECP256R1())
OTHER_PRIVATE_KEY = ec.generate_private_key(ec.SECP256R1())


class FakeJwksClient:
    """Returns our public key, like PyJWKClient would after fetching Supabase's JWKS."""

    def get_signing_key_from_jwt(self, _token):
        return SimpleNamespace(key=PRIVATE_KEY.public_key())


def es256_token(private_key, user_id: uuid.UUID) -> str:
    now = datetime.now(timezone.utc)
    claims = {
        "sub": str(user_id),
        "email": "kai@example.com",
        "aud": "authenticated",
        "iss": ISSUER,
        "exp": now + timedelta(hours=1),
        "user_metadata": {"name": "Kai"},
    }
    return jwt.encode(claims, private_key, algorithm="ES256", headers={"kid": "test-key"})


def test_es256_token_is_accepted(client, monkeypatch):
    monkeypatch.setattr(security, "_jwks_client", lambda _url: FakeJwksClient())
    user_id = uuid.uuid4()
    response = client.get("/api/auth/me", headers=auth_header(es256_token(PRIVATE_KEY, user_id)))
    assert response.status_code == 200
    assert response.json()["id"] == str(user_id)


def test_es256_token_signed_by_another_key_is_rejected(client, monkeypatch):
    monkeypatch.setattr(security, "_jwks_client", lambda _url: FakeJwksClient())
    token = es256_token(OTHER_PRIVATE_KEY, uuid.uuid4())
    assert client.get("/api/auth/me", headers=auth_header(token)).status_code == 401


def test_unsupported_algorithm_is_rejected(client):
    token = jwt.encode({"sub": str(uuid.uuid4()), "aud": "authenticated"}, key=None, algorithm="none")
    assert client.get("/api/auth/me", headers=auth_header(token)).status_code == 401
