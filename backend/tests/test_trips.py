"""Trip and expense endpoints: happy paths, validation and ownership."""

from datetime import date, timedelta

import pytest

from tests.conftest import valid_trip


def create(client, headers, **overrides):
    response = client.post("/api/trips", headers=headers, json=valid_trip(**overrides))
    assert response.status_code == 201, response.json()
    return response.json()


# ---- Create and read ----


def test_create_trip_returns_camel_case_trip(client, alex):
    trip = create(client, alex)
    assert trip["destination"] == "Kyoto, Japan"
    assert trip["travelStyles"] == ["cultural", "food"]
    assert trip["budget"] == 3000
    assert trip["status"] == "draft"
    assert trip["expenses"] == []
    assert {"id", "startDate", "endDate", "createdAt", "updatedAt"} <= trip.keys()


def test_list_only_returns_own_trips(client, alex, sam):
    create(client, alex, destination="Kyoto")
    create(client, sam, destination="Lisbon")
    alex_trips = client.get("/api/trips", headers=alex).json()
    assert [t["destination"] for t in alex_trips] == ["Kyoto"]


def test_trips_require_sign_in(client):
    assert client.get("/api/trips").status_code == 401
    assert client.post("/api/trips", json=valid_trip()).status_code == 401


# ---- Validation ----


@pytest.mark.parametrize(
    ("overrides", "field"),
    [
        ({"destination": "K"}, "destination"),
        ({"budget": 0}, "budget"),
        ({"budget": -50}, "budget"),
        ({"travelers": 0}, "travelers"),
        ({"travelers": 21}, "travelers"),
        ({"travelStyles": []}, "travelStyles"),
        ({"travelStyles": ["party"]}, "travelStyles"),
        ({"travelStyles": ["food", "nature", "luxury", "relaxed"]}, "travelStyles"),
        ({"currency": "XYZ"}, "currency"),
        ({"accommodation": "castle"}, "accommodation"),
        ({"notes": "x" * 501}, "notes"),
        ({"activities": ["x" * 61]}, "activities"),
        ({"startDate": (date.today() - timedelta(days=10)).isoformat()}, "startDate"),
    ],
)
def test_invalid_trip_fields_are_rejected(client, alex, overrides, field):
    body = valid_trip(**overrides)
    if field == "startDate":
        body["endDate"] = (date.today() + timedelta(days=2)).isoformat()
    response = client.post("/api/trips", headers=alex, json=body)
    assert response.status_code == 422
    fields = [d["field"] for d in response.json()["error"]["details"]]
    assert field in fields


def test_end_date_before_start_is_rejected_with_clear_message(client, alex):
    start = date.today() + timedelta(days=10)
    response = client.post(
        "/api/trips",
        headers=alex,
        json=valid_trip(startDate=start.isoformat(), endDate=(start - timedelta(days=1)).isoformat()),
    )
    detail = response.json()["error"]["details"][0]
    assert detail == {"field": "endDate", "message": "End date must be on or after the start date."}


def test_trip_longer_than_30_days_is_rejected(client, alex):
    start = date.today() + timedelta(days=10)
    response = client.post(
        "/api/trips",
        headers=alex,
        json=valid_trip(startDate=start.isoformat(), endDate=(start + timedelta(days=30)).isoformat()),
    )
    assert response.status_code == 422


def test_thirty_day_trip_is_allowed(client, alex):
    start = date.today() + timedelta(days=10)
    create(client, alex, startDate=start.isoformat(), endDate=(start + timedelta(days=29)).isoformat())


@pytest.mark.parametrize("budget", [50, 2500, 15000.75, 5_000_000])
def test_different_budget_ranges_are_stored_exactly(client, alex, budget):
    assert create(client, alex, budget=budget)["budget"] == budget


@pytest.mark.parametrize(
    "styles", [["relaxed"], ["adventurous", "nature"], ["luxury", "food", "cultural"], ["budget", "historical"]]
)
def test_each_travel_style_combination_is_accepted(client, alex, styles):
    assert create(client, alex, travelStyles=styles)["travelStyles"] == styles


# ---- Update ----


def test_update_trip(client, alex):
    trip = create(client, alex)
    body = valid_trip(destination="Osaka, Japan", budget=4200, travelers=3)
    response = client.put(f"/api/trips/{trip['id']}", headers=alex, json=body)
    assert response.status_code == 200
    updated = response.json()
    assert (updated["destination"], updated["budget"], updated["travelers"]) == ("Osaka, Japan", 4200, 3)


def test_update_allows_past_dates_for_old_trips(client, alex):
    trip = create(client, alex)
    past = date.today() - timedelta(days=100)
    body = valid_trip(startDate=past.isoformat(), endDate=(past + timedelta(days=3)).isoformat())
    assert client.put(f"/api/trips/{trip['id']}", headers=alex, json=body).status_code == 200


# ---- Ownership: another user's trip looks like it doesn't exist ----


def test_cannot_read_update_or_delete_someone_elses_trip(client, alex, sam):
    trip = create(client, alex)
    url = f"/api/trips/{trip['id']}"
    assert client.get(url, headers=sam).status_code == 404
    assert client.put(url, headers=sam, json=valid_trip()).status_code == 404
    assert client.delete(url, headers=sam).status_code == 404
    assert client.post(f"{url}/duplicate", headers=sam).status_code == 404
    # Still there for its owner.
    assert client.get(url, headers=alex).status_code == 200


def test_unknown_or_malformed_trip_id(client, alex):
    assert client.get("/api/trips/00000000-0000-0000-0000-000000000000", headers=alex).status_code == 404
    assert client.get("/api/trips/not-a-uuid", headers=alex).status_code == 422


# ---- Delete and duplicate ----


def test_delete_trip_also_deletes_its_expenses(client, alex):
    trip = create(client, alex)
    client.post(
        f"/api/trips/{trip['id']}/expenses",
        headers=alex,
        json={"category": "food", "amount": 20, "description": "Lunch", "spentOn": date.today().isoformat()},
    )
    assert client.delete(f"/api/trips/{trip['id']}", headers=alex).status_code == 204
    assert client.get(f"/api/trips/{trip['id']}", headers=alex).status_code == 404
    assert client.get("/api/trips", headers=alex).json() == []


def test_duplicate_copies_details_but_not_expenses(client, alex):
    trip = create(client, alex)
    client.post(
        f"/api/trips/{trip['id']}/expenses",
        headers=alex,
        json={"category": "food", "amount": 20, "description": "Lunch", "spentOn": date.today().isoformat()},
    )
    response = client.post(f"/api/trips/{trip['id']}/duplicate", headers=alex)
    assert response.status_code == 201
    copy = response.json()
    assert copy["id"] != trip["id"]
    assert copy["destination"] == "Kyoto, Japan (copy)"
    assert copy["travelStyles"] == trip["travelStyles"]
    assert copy["expenses"] == []
    assert len(client.get("/api/trips", headers=alex).json()) == 2


# ---- Actual expenses ----


def test_add_list_and_delete_expenses(client, alex):
    trip = create(client, alex)
    url = f"/api/trips/{trip['id']}/expenses"
    added = client.post(
        url,
        headers=alex,
        json={"category": "transport", "amount": 540.456, "description": "Flights", "spentOn": "2026-12-02"},
    )
    assert added.status_code == 201
    expense = added.json()
    assert expense["amount"] == 540.46
    assert expense["spentOn"] == "2026-12-02"

    assert [e["id"] for e in client.get(url, headers=alex).json()] == [expense["id"]]
    assert client.get(f"/api/trips/{trip['id']}", headers=alex).json()["expenses"][0]["id"] == expense["id"]

    assert client.delete(f"{url}/{expense['id']}", headers=alex).status_code == 204
    assert client.get(url, headers=alex).json() == []
    assert client.delete(f"{url}/{expense['id']}", headers=alex).status_code == 404


@pytest.mark.parametrize(
    "body",
    [
        {"category": "souvenirs", "amount": 10, "description": "Magnet", "spentOn": "2026-12-01"},
        {"category": "food", "amount": 0, "description": "Free", "spentOn": "2026-12-01"},
        {"category": "food", "amount": -5, "description": "Refund", "spentOn": "2026-12-01"},
        {"category": "food", "amount": 5, "description": "", "spentOn": "2026-12-01"},
        {"category": "food", "amount": 5, "description": "Coffee", "spentOn": "yesterday"},
    ],
)
def test_invalid_expenses_are_rejected(client, alex, body):
    trip = create(client, alex)
    assert client.post(f"/api/trips/{trip['id']}/expenses", headers=alex, json=body).status_code == 422


def test_cannot_touch_expenses_on_someone_elses_trip(client, alex, sam):
    trip = create(client, alex)
    url = f"/api/trips/{trip['id']}/expenses"
    body = {"category": "food", "amount": 5, "description": "Coffee", "spentOn": "2026-12-01"}
    assert client.post(url, headers=sam, json=body).status_code == 404
    assert client.get(url, headers=sam).status_code == 404
