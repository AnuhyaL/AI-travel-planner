"""Phases 4, 5 and 8: Claude itineraries grounded in real places, schedules, optimization."""

import anthropic
import httpx
import pytest

from app.core.config import get_settings
from app.schemas.itinerary import AIDayPlan, AIItinerary
from app.services import claude_service
from tests.fakes import FakeClaude, day_plan, itinerary
from tests.conftest import soon_trip


def create(client, headers, body=None):
    response = client.post("/api/trips", json=body or soon_trip(), headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


def generate(client, headers, trip_id, **body):
    return client.post(f"/api/trips/{trip_id}/itinerary/generate", json=body, headers=headers)


@pytest.fixture
def claude():
    fake = FakeClaude(structured=lambda kw: itinerary(4) if kw.get("output_format") is AIItinerary else day_plan("New day"))
    claude_service.set_client(fake)
    return fake


def test_not_configured_gives_clear_message(client, alex):
    trip = create(client, alex)
    response = generate(client, alex, trip["id"])
    assert response.status_code == 503
    err = response.json()["error"]
    assert err["code"] == "ai_not_configured"
    assert "ANTHROPIC_API_KEY" in err["message"]


def test_generate_with_google_places(client, alex, claude, google_key, external_apis):
    trip = create(client, alex)
    response = generate(client, alex, trip["id"], pace="relaxed", instructions="Slow mornings please")
    assert response.status_code == 200, response.text
    plan = response.json()

    assert plan["status"] == "planned"
    assert plan["generatedAt"]
    assert len(plan["days"]) == 4
    notes = plan["planNotes"]
    assert notes["placesSource"] == "google"
    assert notes["pace"] == "relaxed"
    assert notes["tips"] == ["Buy an IC card."]
    assert notes["budgetEstimate"]["accommodation"] == 1200
    assert notes["budgetEstimate"]["currency"] == "USD"

    day1 = plan["days"][0]
    main = [a for a in day1["activities"] if not a["isBackup"]]
    backups = [a for a in day1["activities"] if a["isBackup"]]
    assert len(backups) == 1 and backups[0]["placeName"] == "Kyoto National Museum"

    by_title = {a["title"]: a for a in main}
    pavilion = by_title["Golden Pavilion"]
    assert pavilion["verified"] is True
    assert pavilion["googlePlaceId"] == "place_kinkakuji"
    assert pavilion["placeDetails"]["rating"] == 4.6
    assert pavilion["startTime"] == "09:00:00"
    # Lower-case "p2" still matches; unknown "P99" is kept as a generic, unverified activity.
    assert by_title["Market browsing"]["placeName"] == "Nishiki Market"
    invented = by_title["Invented Tower"]
    assert invented["verified"] is False and invented["placeName"] is None and invented["latitude"] is None

    # Travel times came from Google Routes for longer legs.
    assert any(a["travelMinutesFromPrevious"] and a["travelIsEstimate"] is False for a in main)
    # Dinner at a lunch-only restaurant is flagged, not silently planned.
    dinner = by_title["Dinner at Shigetsu"]
    assert dinner["warnings"] and "closed" in dinner["warnings"][0].lower()
    # Day 2 is rainy: outdoor stops get a rain warning.
    day2_pavilion = next(a for a in plan["days"][1]["activities"] if a["title"] == "Golden Pavilion")
    assert any("Rain" in w for w in day2_pavilion["warnings"])
    assert plan["days"][1]["weather"]["isWet"] is True

    # What we sent to Claude.
    request = claude.requests[0]
    assert request["model"] == get_settings().claude_model
    assert request["fallbacks"] == "default"
    assert request["betas"] == ["server-side-fallback-2026-07-01"]
    assert request["output_config"] == {"effort": "medium"}
    assert request["output_format"] is AIItinerary
    prompt = request["messages"][0]["content"]
    assert "P1 | Kinkaku-ji" in prompt and "Closed Forever Cafe" not in prompt
    assert "Slow mornings please" in prompt and "PACE: relaxed" in prompt
    assert "WET" in prompt
    assert "Do not mention any venue" in request["system"]
    assert "test-google-key" not in prompt


def test_generate_without_google_marks_places_unverified(client, alex, claude, external_apis):
    trip = create(client, alex)
    plan = generate(client, alex, trip["id"]).json()
    assert plan["planNotes"]["placesSource"] == "none"
    acts = plan["days"][0]["activities"]
    assert all(a["verified"] is False and a["googlePlaceId"] is None for a in acts)
    assert next(a for a in acts if a["title"] == "Invented Tower")["placeName"] == "Should be dropped"
    assert "PLACES: none provided" in claude.requests[0]["messages"][0]["content"]
    assert external_apis.count("places.googleapis") == 0


def test_missing_days_are_filled_with_a_note(client, alex):
    claude_service.set_client(FakeClaude(structured=itinerary(4, missing={3})))
    trip = create(client, alex)
    plan = generate(client, alex, trip["id"]).json()
    assert len(plan["days"]) == 4
    assert plan["days"][2]["activities"] == []
    assert "Regenerate day" in plan["days"][2]["summary"]


def test_regenerating_replaces_the_old_plan(client, alex, claude):
    trip = create(client, alex)
    generate(client, alex, trip["id"])
    plan = generate(client, alex, trip["id"]).json()
    assert [d["dayNumber"] for d in plan["days"]] == [1, 2, 3, 4]


@pytest.mark.parametrize(
    ("stop_reason", "status", "code"),
    [("refusal", 422, "ai_refused"), ("max_tokens", 502, "ai_incomplete")],
)
def test_claude_stop_reasons(client, alex, stop_reason, status, code):
    claude_service.set_client(FakeClaude(structured=itinerary(4), stop_reason=stop_reason))
    trip = create(client, alex)
    response = generate(client, alex, trip["id"])
    assert response.status_code == status
    assert response.json()["error"]["code"] == code
    assert client.get(f"/api/trips/{trip['id']}", headers=alex).json()["status"] == "draft"


def _status_error(cls, code):
    request = httpx.Request("POST", "https://api.anthropic.com/v1/messages")
    return cls("x", response=httpx.Response(code, request=request), body=None)


@pytest.mark.parametrize(
    ("error", "status"),
    [
        (lambda: _status_error(anthropic.AuthenticationError, 401), 503),
        (lambda: _status_error(anthropic.RateLimitError, 429), 429),
        (lambda: _status_error(anthropic.InternalServerError, 529), 503),
        (lambda: anthropic.APIConnectionError(request=httpx.Request("POST", "https://api.anthropic.com")), 503),
    ],
)
def test_claude_errors_are_friendly(client, alex, error, status):
    try:
        exc = error()
    except TypeError:
        pytest.skip("SDK error constructor changed")
    claude_service.set_client(FakeClaude(error=exc))
    trip = create(client, alex)
    response = generate(client, alex, trip["id"])
    assert response.status_code == status
    assert "x" != response.json()["error"]["message"]


def test_generation_rate_limit(client, alex, claude, monkeypatch):
    monkeypatch.setattr(get_settings(), "ai_generations_per_hour", 1)
    trip = create(client, alex)
    assert generate(client, alex, trip["id"]).status_code == 200
    response = generate(client, alex, trip["id"])
    assert response.status_code == 429
    assert response.json()["error"]["details"]["retryAfterSeconds"] > 0


def test_cannot_generate_someone_elses_trip(client, alex, sam, claude):
    trip = create(client, alex)
    assert generate(client, sam, trip["id"]).status_code == 404
    assert claude.requests == []


def test_instructions_are_limited(client, alex, claude):
    trip = create(client, alex)
    response = generate(client, alex, trip["id"], instructions="x" * 501)
    assert response.status_code == 422
    assert generate(client, alex, trip["id"], pace="sprint").status_code == 422


def test_regenerate_one_day(client, alex, claude, google_key):
    trip = create(client, alex)
    generate(client, alex, trip["id"])
    response = client.post(f"/api/trips/{trip['id']}/days/2/regenerate", json={"instructions": "More food"}, headers=alex)
    assert response.status_code == 200, response.text
    plan = response.json()
    assert plan["days"][1]["summary"] == "New day"
    assert plan["days"][0]["summary"] == "Day 1 theme"
    request = claude.requests[-1]
    assert request["output_format"] is AIDayPlan
    assert "Plan only day 2" in request["messages"][0]["content"]
    assert "OTHER DAYS ALREADY PLANNED" in request["messages"][0]["content"]
    missing = client.post(f"/api/trips/{trip['id']}/days/9/regenerate", json={}, headers=alex)
    assert missing.status_code == 404


def test_swap_backup_into_plan(client, alex, claude, google_key):
    trip = create(client, alex)
    plan = generate(client, alex, trip["id"]).json()
    day = plan["days"][0]
    pavilion = next(a for a in day["activities"] if a["title"] == "Golden Pavilion")
    museum = next(a for a in day["activities"] if a["isBackup"])
    response = client.post(
        f"/api/trips/{trip['id']}/days/1/swap",
        json={"activityId": pavilion["id"], "backupId": museum["id"]},
        headers=alex,
    )
    assert response.status_code == 200
    acts = {a["id"]: a for a in response.json()["days"][0]["activities"]}
    assert acts[museum["id"]]["isBackup"] is False
    assert acts[museum["id"]]["timeSlot"] == "morning"
    assert acts[museum["id"]]["startTime"] == "09:00:00"
    assert acts[pavilion["id"]]["isBackup"] is True
    bad = client.post(
        f"/api/trips/{trip['id']}/days/1/swap",
        json={"activityId": museum["id"], "backupId": museum["id"]},
        headers=alex,
    )
    assert bad.status_code == 422


def test_optimize_and_refresh_weather(client, alex, claude, google_key):
    trip = create(client, alex)
    assert client.post(f"/api/trips/{trip['id']}/optimize", headers=alex).status_code == 409
    generate(client, alex, trip["id"])
    optimized = client.post(f"/api/trips/{trip['id']}/optimize", headers=alex)
    assert optimized.status_code == 200
    refreshed = client.post(f"/api/trips/{trip['id']}/weather/refresh", headers=alex)
    assert refreshed.status_code == 200
    assert refreshed.json()["days"][0]["weather"]["available"] is True


def test_changing_dates_clears_plan_and_duplicate_keeps_it(client, alex, claude):
    trip = create(client, alex)
    generate(client, alex, trip["id"])
    copy = client.post(f"/api/trips/{trip['id']}/duplicate", headers=alex).json()
    assert copy["status"] == "planned" and len(copy["days"]) == 4
    assert copy["planNotes"]["overview"] == "A calm cultural trip."

    body = soon_trip(days=3)
    updated = client.put(f"/api/trips/{trip['id']}", json=body, headers=alex).json()
    assert updated["status"] == "draft" and updated["generatedAt"] is None
    detail = client.get(f"/api/trips/{trip['id']}", headers=alex).json()
    assert detail["days"] == [] and detail["planNotes"] is None


def test_changing_destination_resets_location(client, alex, claude):
    trip = create(client, alex)
    generate(client, alex, trip["id"])
    updated = client.put(f"/api/trips/{trip['id']}", json=soon_trip(destination="Osaka, Japan"), headers=alex).json()
    assert updated["locationName"] == "" and updated["latitude"] is None and updated["status"] == "draft"
