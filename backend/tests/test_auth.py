"""Sign-in token checks and the profile endpoints."""

import uuid

from tests.conftest import auth_header, make_token


def test_missing_token_is_rejected(client):
    response = client.get("/api/auth/me")
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "unauthorized"


def test_garbage_token_is_rejected(client):
    response = client.get("/api/auth/me", headers=auth_header("not-a-jwt"))
    assert response.status_code == 401


def test_expired_token_is_rejected(client):
    token = make_token(expires_in=-3600)
    response = client.get("/api/auth/me", headers=auth_header(token))
    assert response.status_code == 401
    assert "expired" in response.json()["error"]["message"]


def test_token_signed_with_wrong_secret_is_rejected(client):
    token = make_token(secret="someone-elses-secret-that-is-32-bytes-long!!")
    assert client.get("/api/auth/me", headers=auth_header(token)).status_code == 401


def test_token_for_wrong_audience_is_rejected(client):
    token = make_token(audience="anon")
    assert client.get("/api/auth/me", headers=auth_header(token)).status_code == 401


def test_token_from_another_supabase_project_is_rejected(client):
    token = make_token(issuer="https://other-project.supabase.co/auth/v1")
    assert client.get("/api/auth/me", headers=auth_header(token)).status_code == 401


def test_first_call_creates_profile_from_token(client):
    user_id = uuid.uuid4()
    token = make_token(user_id, email="Priya@Example.com", name="Priya Shah")
    response = client.get("/api/auth/me", headers=auth_header(token))
    assert response.status_code == 200
    body = response.json()
    assert body["id"] == str(user_id)
    assert body["email"] == "priya@example.com"
    assert body["name"] == "Priya Shah"
    assert body["preferences"] == {
        "homeCurrency": "USD",
        "travelStyles": [],
        "activities": [],
        "dietary": [],
        "avoid": [],
        "accommodation": "",
    }
    # Calling again returns the same profile instead of creating a duplicate.
    assert client.get("/api/auth/me", headers=auth_header(token)).json()["id"] == str(user_id)


def test_update_profile_and_preferences(client, alex):
    response = client.put(
        "/api/users/me",
        headers=alex,
        json={
            "name": "Alex M.",
            "preferences": {
                "homeCurrency": "inr",
                "travelStyles": ["nature", "budget"],
                "activities": ["Hiking", " hiking ", "Photography"],
                "dietary": ["Vegan"],
                "avoid": [],
                "accommodation": "hostel",
            },
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["name"] == "Alex M."
    assert body["preferences"]["homeCurrency"] == "INR"
    # Duplicates (ignoring case and spaces) are removed.
    assert body["preferences"]["activities"] == ["Hiking", "Photography"]
    assert client.get("/api/auth/me", headers=alex).json()["preferences"]["accommodation"] == "hostel"


def test_profile_rejects_unknown_travel_style(client, alex):
    response = client.put("/api/users/me", headers=alex, json={"preferences": {"travelStyles": ["party"]}})
    assert response.status_code == 422
    assert response.json()["error"]["details"][0]["field"] == "preferences.travelStyles"


def test_profile_rejects_more_than_three_styles(client, alex):
    response = client.put(
        "/api/users/me",
        headers=alex,
        json={"preferences": {"travelStyles": ["nature", "food", "luxury", "relaxed"]}},
    )
    assert response.status_code == 422


def test_profile_rejects_empty_name(client, alex):
    assert client.put("/api/users/me", headers=alex, json={"name": "   "}).status_code == 422
