"""Phase 5: Google place search through the backend, and saved places."""

from tests.conftest import soon_trip


def test_search_needs_server_key(client, alex):
    response = client.get("/api/places/search?q=ramen", headers=alex)
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "google_not_configured"


def test_search_near_trip(client, alex, google_key, external_apis):
    trip = client.post("/api/trips", json=soon_trip(), headers=alex).json()
    response = client.get(f"/api/places/search?q=temples&tripId={trip['id']}", headers=alex)
    assert response.status_code == 200
    results = response.json()["results"]
    assert [r["name"] for r in results][:2] == ["Kinkaku-ji", "Nishiki Market"]
    assert "Closed Forever Cafe" not in [r["name"] for r in results]
    assert results[2]["isIndoor"] is True  # museum
    request = next(r for r in external_apis.calls if "searchText" in str(r.url))
    assert request.headers["X-Goog-Api-Key"] == "test-google-key"
    assert "locationBias" in request.content.decode()
    assert "test-google-key" not in response.text


def test_google_rejection_is_explained(client, alex, google_key, external_apis):
    external_apis.places_status = 403
    response = client.get("/api/places/search?q=ramen", headers=alex)
    assert response.status_code == 502
    assert "Places API (New)" in response.json()["error"]["message"]


def test_search_validation(client, alex, google_key):
    assert client.get("/api/places/search?q=a", headers=alex).status_code == 422
    assert client.get("/api/places/search?q=ramen").status_code == 401


def test_saved_places(client, alex, sam):
    trip = client.post("/api/trips", json=soon_trip(), headers=alex).json()
    body = {"googlePlaceId": "place_nishiki", "name": "Nishiki Market", "tripId": trip["id"],
            "latitude": 35.005, "longitude": 135.76, "rating": 4.3, "details": {"mapsUrl": "https://maps.google.com/?cid=2"}}
    first = client.post("/api/places/saved", json=body, headers=alex)
    assert first.status_code == 201
    again = client.post("/api/places/saved", json=body, headers=alex)
    assert again.json()["id"] == first.json()["id"]  # no duplicates

    listed = client.get(f"/api/places/saved?tripId={trip['id']}", headers=alex).json()
    assert [p["name"] for p in listed] == ["Nishiki Market"]
    assert client.get("/api/places/saved", headers=sam).json() == []

    assert client.post("/api/places/saved", json={**body, "tripId": trip["id"]}, headers=sam).status_code == 404
    assert client.post("/api/places/saved", json={**body, "googlePlaceId": "bad id!"}, headers=alex).status_code == 422
    assert client.post("/api/places/saved", json={**body, "rating": 9}, headers=alex).status_code == 422

    place_id = first.json()["id"]
    assert client.delete(f"/api/places/saved/{place_id}", headers=sam).status_code == 404
    assert client.delete(f"/api/places/saved/{place_id}", headers=alex).status_code == 204
