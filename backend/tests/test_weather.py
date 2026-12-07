"""Phase 6: weather from Open-Meteo, never invented."""

from datetime import datetime, timedelta, timezone

from tests.conftest import soon_trip, valid_trip


def create(client, headers, body):
    response = client.post("/api/trips", json=body, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


def test_forecast_inside_window(client, alex, external_apis):
    trip = create(client, alex, soon_trip(days=3))
    response = client.get(f"/api/trips/{trip['id']}/weather", headers=alex)
    assert response.status_code == 200
    data = response.json()
    assert data["location"]["name"] == "Kyoto, Japan"
    assert [d["available"] for d in data["days"]] == [True, True, True]
    first, second = data["days"][0], data["days"][1]
    assert first["summary"] == "Mainly clear" and first["isWet"] is False
    assert second["summary"] == "Rain" and second["isWet"] is True
    assert first["source"] == "Open-Meteo"


def test_days_beyond_forecast_are_not_guessed(client, alex, external_apis):
    trip = create(client, alex, valid_trip())  # starts in 30 days
    data = client.get(f"/api/trips/{trip['id']}/weather", headers=alex).json()
    assert all(d["available"] is False and d["reason"] == "beyond_forecast" for d in data["days"])
    assert "summary" not in data["days"][0]
    assert external_apis.count("/forecast") == 0  # nothing to ask for


def test_trip_straddling_window_edge(client, alex):
    # The forecast window is counted in UTC, like the server does.
    start = datetime.now(timezone.utc).date() + timedelta(days=14)
    body = valid_trip(startDate=start.isoformat(), endDate=(start + timedelta(days=4)).isoformat())
    trip = create(client, alex, body)
    days = client.get(f"/api/trips/{trip['id']}/weather", headers=alex).json()["days"]
    assert [d["available"] for d in days] == [True, True, False, False, False]


def test_location_is_geocoded_once_and_saved(client, alex, external_apis):
    trip = create(client, alex, soon_trip())
    client.get(f"/api/trips/{trip['id']}/weather", headers=alex)
    client.get(f"/api/trips/{trip['id']}/weather", headers=alex)
    assert external_apis.count("geocoding-api") == 1
    saved = client.get(f"/api/trips/{trip['id']}", headers=alex).json()
    assert saved["locationName"] == "Kyoto, Japan"
    assert round(saved["latitude"], 2) == 35.01


def test_creating_a_trip_calls_no_external_api(client, alex, external_apis):
    create(client, alex, soon_trip(destination="Kyoto, Japan"))
    names = [r.url.params.get("name") for r in external_apis.calls if "geocoding-api" in str(r.url)]
    assert names == []  # nothing geocoded until weather or a plan is requested


def test_unknown_destination(client, alex, external_apis):
    external_apis.geocode_found = False
    trip = create(client, alex, soon_trip(destination="Atlantis"))
    response = client.get(f"/api/trips/{trip['id']}/weather", headers=alex)
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "destination_not_found"


def test_weather_service_down(client, alex, external_apis):
    external_apis.weather_down = True
    trip = create(client, alex, soon_trip())
    response = client.get(f"/api/trips/{trip['id']}/weather", headers=alex)
    assert response.status_code == 502
    assert response.json()["error"]["message"] == "The weather service returned an error."


def test_weather_requires_owner(client, alex, sam):
    trip = create(client, alex, soon_trip())
    assert client.get(f"/api/trips/{trip['id']}/weather", headers=sam).status_code == 404
    assert client.get(f"/api/trips/{trip['id']}/weather").status_code == 401
