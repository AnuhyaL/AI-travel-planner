"""Travel time between activities.

Short hops (under about 1.2 km in a straight line) are walking estimates.
Longer legs use Google Routes (driving) when a server key is configured, and a
clearly labelled distance-based estimate otherwise.
"""

import logging
import math
import re
from dataclasses import dataclass

import httpx

from app.core.config import get_settings
from app.core.http import TTLCache, http_client
from app.services.places_service import distance_km

logger = logging.getLogger(__name__)

MATRIX_URL = "https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix"
WALK_LIMIT_KM = 1.2
WALK_SPEED_KMH = 4.5
CITY_DRIVE_SPEED_KMH = 25.0
DETOUR_FACTOR = 1.3  # real paths are longer than straight lines
MAX_MATRIX_POINTS = 25

_matrix_cache = TTLCache(ttl_seconds=3600, max_items=256)
Point = tuple[float, float]


@dataclass(frozen=True)
class Leg:
    minutes: int
    mode: str  # "walk" or "drive"
    is_estimate: bool
    distance_km: float


def _estimate(a: Point, b: Point) -> Leg:
    km = distance_km(a[0], a[1], b[0], b[1])
    if km <= WALK_LIMIT_KM:
        minutes = math.ceil(km * DETOUR_FACTOR / WALK_SPEED_KMH * 60)
        return Leg(max(1, minutes), "walk", True, round(km, 2))
    minutes = math.ceil(km * DETOUR_FACTOR / CITY_DRIVE_SPEED_KMH * 60) + 5  # +5 for parking/waiting
    return Leg(minutes, "drive", True, round(km, 2))


def _google_drive_matrix(points: list[Point], key: str) -> dict[tuple[int, int], Leg]:
    def waypoint(p: Point) -> dict:
        return {"waypoint": {"location": {"latLng": {"latitude": p[0], "longitude": p[1]}}}}

    body = {
        "origins": [waypoint(p) for p in points],
        "destinations": [waypoint(p) for p in points],
        "travelMode": "DRIVE",
    }
    response = http_client().post(
        MATRIX_URL,
        json=body,
        headers={
            "X-Goog-Api-Key": key,
            "X-Goog-FieldMask": "originIndex,destinationIndex,duration,distanceMeters,condition",
        },
    )
    if response.status_code >= 400:
        logger.warning("Google Routes error %s: %s", response.status_code, response.text[:300])
        return {}
    legs: dict[tuple[int, int], Leg] = {}
    for el in response.json():
        if el.get("condition") != "ROUTE_EXISTS":
            continue
        match = re.fullmatch(r"(\d+(?:\.\d+)?)s", str(el.get("duration", "")))
        if not match:
            continue
        i, j = el.get("originIndex", 0), el.get("destinationIndex", 0)
        legs[(i, j)] = Leg(
            minutes=max(1, math.ceil(float(match.group(1)) / 60)),
            mode="drive",
            is_estimate=False,
            distance_km=round(el.get("distanceMeters", 0) / 1000, 2),
        )
    return legs


def travel_matrix(points: list[Point]) -> list[list[Leg]]:
    """matrix[i][j] is the leg from points[i] to points[j]."""
    n = len(points)
    matrix = [[_estimate(points[i], points[j]) for j in range(n)] for i in range(n)]
    key = get_settings().google_maps_server_api_key.get_secret_value().strip()
    needs_driving = any(matrix[i][j].mode == "drive" for i in range(n) for j in range(n) if i != j)
    if not key or not needs_driving or n < 2 or n > MAX_MATRIX_POINTS:
        return matrix

    cache_key = tuple((round(p[0], 5), round(p[1], 5)) for p in points)
    google = _matrix_cache.get(cache_key)
    if google is None:
        try:
            google = _google_drive_matrix(points, key)
        except (httpx.HTTPError, ValueError) as exc:
            logger.warning("Google Routes request failed, using estimates: %s", exc)
            google = {}
        _matrix_cache.set(cache_key, google)

    for (i, j), leg in google.items():
        if i != j and matrix[i][j].mode == "drive":
            matrix[i][j] = leg
    return matrix


def clear_caches() -> None:
    _matrix_cache.clear()
