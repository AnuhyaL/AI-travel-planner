"""Real places from the Google Places API (New): search, trip candidates, saved places.

The key (GOOGLE_MAPS_SERVER_API_KEY) never leaves the server. Every name,
address, rating and opening-hours line shown in TripWise comes from here, so
the AI picks from real places instead of inventing them.
"""

import logging
import math
import uuid
from dataclasses import dataclass, field

import httpx
from fastapi import status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError
from app.core.http import TTLCache, http_client
from app.models import SavedPlace, Trip, User
from app.services.weather_service import Location

logger = logging.getLogger(__name__)

SEARCH_URL = "https://places.googleapis.com/v1/places:searchText"
FIELD_MASK = ",".join(
    "places." + f
    for f in (
        "id",
        "displayName",
        "formattedAddress",
        "location",
        "rating",
        "userRatingCount",
        "priceLevel",
        "types",
        "primaryType",
        "primaryTypeDisplayName",
        "regularOpeningHours.weekdayDescriptions",
        "regularOpeningHours.periods",
        "googleMapsUri",
        "businessStatus",
    )
)
MAX_SAVED_PLACES = 300
CANDIDATE_RADIUS_KM = 60
MAX_CANDIDATES = 70

INDOOR_TYPES = {
    "museum", "art_gallery", "shopping_mall", "aquarium", "movie_theater", "library",
    "restaurant", "cafe", "bakery", "bar", "spa", "bowling_alley", "casino", "department_store",
    "book_store", "store", "market", "night_club", "performing_arts_theater", "church",
    "hindu_temple", "mosque", "synagogue", "planetarium", "cultural_center", "food_court",
}
OUTDOOR_TYPES = {
    "park", "national_park", "hiking_area", "beach", "zoo", "amusement_park", "garden",
    "botanical_garden", "campground", "marina", "observation_deck", "plaza", "ski_resort",
    "playground", "dog_park", "state_park", "wildlife_park", "tourist_attraction",
}

_search_cache = TTLCache(ttl_seconds=3600, max_items=256)


@dataclass
class Place:
    id: str
    name: str
    address: str = ""
    latitude: float | None = None
    longitude: float | None = None
    rating: float | None = None
    rating_count: int | None = None
    price_level: str | None = None
    types: list[str] = field(default_factory=list)
    primary_type: str = ""
    type_label: str = ""
    weekday_hours: list[str] = field(default_factory=list)
    periods: list[dict] = field(default_factory=list)
    maps_url: str = ""

    @property
    def is_indoor(self) -> bool | None:
        kinds = set(self.types) | {self.primary_type}
        if kinds & INDOOR_TYPES and not kinds & {"park", "national_park", "hiking_area", "beach"}:
            return True
        if kinds & OUTDOOR_TYPES:
            return False
        return None

    def details(self) -> dict:
        """What we store and send to the browser (camelCase, Google's own values)."""
        return {
            "address": self.address,
            "rating": self.rating,
            "ratingCount": self.rating_count,
            "priceLevel": self.price_level,
            "types": self.types[:8],
            "typeLabel": self.type_label,
            "weekdayHours": self.weekday_hours,
            "periods": self.periods,
            "mapsUrl": self.maps_url,
            "source": "Google Places",
        }

    def public(self) -> dict:
        return {
            "googlePlaceId": self.id,
            "name": self.name,
            "latitude": self.latitude,
            "longitude": self.longitude,
            "isIndoor": self.is_indoor,
            **self.details(),
        }


def is_configured() -> bool:
    return bool(get_settings().google_maps_server_api_key.get_secret_value().strip())


def _api_key() -> str:
    key = get_settings().google_maps_server_api_key.get_secret_value().strip()
    if not key:
        raise AppError(
            "Place search needs a Google Maps server key. Add GOOGLE_MAPS_SERVER_API_KEY to backend/.env.",
            status_code=503,
            code="google_not_configured",
        )
    return key


def _parse_place(raw: dict) -> Place | None:
    if raw.get("businessStatus") in {"CLOSED_PERMANENTLY", "CLOSED_TEMPORARILY"}:
        return None
    name = (raw.get("displayName") or {}).get("text")
    if not raw.get("id") or not name:
        return None
    loc = raw.get("location") or {}
    hours = raw.get("regularOpeningHours") or {}
    return Place(
        id=raw["id"],
        name=name,
        address=raw.get("formattedAddress", ""),
        latitude=loc.get("latitude"),
        longitude=loc.get("longitude"),
        rating=raw.get("rating"),
        rating_count=raw.get("userRatingCount"),
        price_level=raw.get("priceLevel"),
        types=raw.get("types") or [],
        primary_type=raw.get("primaryType", ""),
        type_label=(raw.get("primaryTypeDisplayName") or {}).get("text", ""),
        weekday_hours=hours.get("weekdayDescriptions") or [],
        periods=hours.get("periods") or [],
        maps_url=raw.get("googleMapsUri", ""),
    )


def search_text(query: str, near: Location | None = None, limit: int = 12) -> list[Place]:
    """Google Places Text Search, biased to `near` when given."""
    key = _api_key()
    query = " ".join(query.split())[:200]
    cache_key = (query.lower(), round(near.latitude, 2) if near else None, round(near.longitude, 2) if near else None, limit)
    cached = _search_cache.get(cache_key)
    if cached is not None:
        return cached

    body: dict = {"textQuery": query, "pageSize": max(1, min(limit, 20)), "languageCode": "en"}
    if near is not None:
        body["locationBias"] = {
            "circle": {
                "center": {"latitude": near.latitude, "longitude": near.longitude},
                "radius": 30000.0,
            }
        }
    try:
        response = http_client().post(
            SEARCH_URL,
            json=body,
            headers={"X-Goog-Api-Key": key, "X-Goog-FieldMask": FIELD_MASK},
        )
    except httpx.HTTPError as exc:
        logger.warning("Google Places request failed: %s", exc)
        raise AppError("Google Places is not reachable right now.", status_code=503) from exc

    if response.status_code == 429:
        raise AppError("Google Places quota reached. Try again shortly.", status_code=429)
    if response.status_code in (400, 401, 403):
        logger.warning("Google Places rejected the request (%s): %s", response.status_code, response.text[:400])
        raise AppError(
            "Google rejected the place search. Check that the Places API (New) is enabled "
            "for your key and that the key's restrictions allow this server.",
            status_code=502,
        )
    if response.status_code >= 400:
        logger.warning("Google Places error %s: %s", response.status_code, response.text[:400])
        raise AppError("Google Places returned an error.", status_code=502)

    places = [p for p in (_parse_place(r) for r in response.json().get("places", [])) if p]
    _search_cache.set(cache_key, places)
    return places


def distance_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Straight-line (great-circle) distance."""
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


STYLE_QUERIES = {
    "food": "famous local food spots",
    "historical": "historic sites and landmarks",
    "cultural": "museums and cultural attractions",
    "nature": "parks gardens and nature spots",
    "adventurous": "outdoor adventure activities",
    "relaxed": "relaxing scenic spots",
    "luxury": "upscale experiences",
    "budget": "free attractions",
}


def candidates_for_trip(trip: Trip, location: Location) -> list[Place]:
    """Real places the itinerary can use: sights, interests, restaurants and indoor backups."""
    dest = location.name or trip.destination
    queries = [f"top tourist attractions in {dest}"]
    queries += [f"{STYLE_QUERIES[s]} in {dest}" for s in trip.travel_styles if s in STYLE_QUERIES][:2]
    queries += [f"{interest} in {dest}" for interest in trip.activities[:3]]
    diet = trip.dietary[0] if trip.dietary else ""
    queries.append(f"{diet} restaurants in {dest}".strip() if diet else f"popular local restaurants in {dest}")
    queries.append(f"cafes in {dest}")
    queries.append(f"museums and indoor attractions in {dest}")

    seen: dict[str, Place] = {}
    for query in dict.fromkeys(queries):
        try:
            results = search_text(query, near=location, limit=12)
        except AppError:
            if not seen:
                raise
            break  # keep what we have if a later search fails
        for place in results:
            if place.id in seen or place.latitude is None or place.longitude is None:
                continue
            if distance_km(location.latitude, location.longitude, place.latitude, place.longitude) > CANDIDATE_RADIUS_KM:
                continue
            seen[place.id] = place
        if len(seen) >= MAX_CANDIDATES:
            break
    return list(seen.values())[:MAX_CANDIDATES]


# ---- Saved places ----


def list_saved(db: Session, user: User, trip_id: uuid.UUID | None = None) -> list[SavedPlace]:
    stmt = select(SavedPlace).where(SavedPlace.user_id == user.id)
    if trip_id is not None:
        stmt = stmt.where(SavedPlace.trip_id == trip_id)
    return list(db.scalars(stmt.order_by(SavedPlace.created_at.desc())))


def save_place(db: Session, user: User, data) -> SavedPlace:
    if data.trip_id is not None:
        owned = db.scalar(select(Trip.id).where(Trip.id == data.trip_id, Trip.user_id == user.id))
        if owned is None:
            raise AppError("Trip not found.", status_code=status.HTTP_404_NOT_FOUND)
    existing = db.scalars(
        select(SavedPlace).where(
            SavedPlace.user_id == user.id,
            SavedPlace.google_place_id == data.google_place_id,
            SavedPlace.trip_id.is_(None) if data.trip_id is None else SavedPlace.trip_id == data.trip_id,
        )
    ).first()
    if existing:
        return existing
    count = db.scalar(select(func.count()).select_from(SavedPlace).where(SavedPlace.user_id == user.id))
    if count >= MAX_SAVED_PLACES:
        raise AppError(f"You can save up to {MAX_SAVED_PLACES} places.", status_code=status.HTTP_409_CONFLICT)
    place = SavedPlace(
        user_id=user.id,
        trip_id=data.trip_id,
        google_place_id=data.google_place_id,
        name=data.name,
        category=data.category,
        address=data.address,
        latitude=data.latitude,
        longitude=data.longitude,
        rating=data.rating,
        details=data.details or {},
    )
    db.add(place)
    db.commit()
    return place


def delete_saved(db: Session, user: User, place_id: uuid.UUID) -> None:
    place = db.scalars(select(SavedPlace).where(SavedPlace.id == place_id, SavedPlace.user_id == user.id)).first()
    if place is None:
        raise AppError("Saved place not found.", status_code=status.HTTP_404_NOT_FOUND)
    db.delete(place)
    db.commit()


def clear_caches() -> None:
    _search_cache.clear()
