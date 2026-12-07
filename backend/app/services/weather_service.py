"""Destination geocoding and daily weather forecasts from Open-Meteo (free, no key).

Rules:
- Forecasts only exist up to 16 days ahead. Days outside that window are
  returned as "not available yet" with the reason. We never guess weather.
- Results are cached briefly so page reloads don't hammer the API.
"""

import logging
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone

import httpx
from fastapi import status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError
from app.core.http import TTLCache, http_client
from app.models import Trip

logger = logging.getLogger(__name__)

FORECAST_DAYS = 16
_geo_cache = TTLCache(ttl_seconds=24 * 3600)
_forecast_cache = TTLCache(ttl_seconds=30 * 60)

# WMO weather interpretation codes used by Open-Meteo.
WEATHER_CODES: dict[int, str] = {
    0: "Clear sky",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Freezing fog",
    51: "Light drizzle",
    53: "Drizzle",
    55: "Heavy drizzle",
    56: "Freezing drizzle",
    57: "Heavy freezing drizzle",
    61: "Light rain",
    63: "Rain",
    65: "Heavy rain",
    66: "Freezing rain",
    67: "Heavy freezing rain",
    71: "Light snow",
    73: "Snow",
    75: "Heavy snow",
    77: "Snow grains",
    80: "Light showers",
    81: "Showers",
    82: "Violent showers",
    85: "Snow showers",
    86: "Heavy snow showers",
    95: "Thunderstorm",
    96: "Thunderstorm with hail",
    99: "Severe thunderstorm with hail",
}


@dataclass(frozen=True)
class Location:
    name: str
    latitude: float
    longitude: float
    timezone: str


def _get_json(url: str, params: dict) -> dict:
    try:
        response = http_client().get(url, params=params)
    except httpx.HTTPError as exc:
        logger.warning("Open-Meteo request failed: %s", exc)
        raise AppError("The weather service is not reachable right now.", status_code=503) from exc
    if response.status_code == 429:
        raise AppError("The weather service is busy. Try again in a minute.", status_code=429)
    if response.status_code >= 400:
        logger.warning("Open-Meteo returned %s: %s", response.status_code, response.text[:300])
        raise AppError("The weather service returned an error.", status_code=502)
    return response.json()


def _label(result: dict) -> str:
    parts = [result.get("name"), result.get("admin1"), result.get("country")]
    seen: list[str] = []
    for p in parts:
        if p and p not in seen:
            seen.append(p)
    return ", ".join(seen)


def geocode(query: str) -> Location | None:
    """Finds a place by name. "Kyoto, Japan" searches "Kyoto" and prefers results in Japan."""
    query = " ".join(query.split())
    cached = _geo_cache.get(query.lower())
    if cached is not None:
        return cached or None

    settings = get_settings()
    parts = [p.strip() for p in query.split(",") if p.strip()]
    hint = " ".join(parts[1:]).lower()
    attempts = [query] if len(parts) == 1 else [parts[0], query]

    location: Location | None = None
    for name in attempts:
        data = _get_json(
            f"{settings.open_meteo_geocoding_url}/search",
            {"name": name, "count": 10, "language": "en", "format": "json"},
        )
        results = data.get("results") or []
        if not results:
            continue
        best = results[0]
        if hint:
            for r in results:
                place_text = " ".join(str(r.get(k, "")) for k in ("country", "admin1", "country_code")).lower()
                if any(word in place_text for word in hint.split()):
                    best = r
                    break
        location = Location(
            name=_label(best),
            latitude=float(best["latitude"]),
            longitude=float(best["longitude"]),
            timezone=best.get("timezone") or "",
        )
        break

    _geo_cache.set(query.lower(), location or False)
    return location


def ensure_trip_location(db: Session, trip: Trip) -> Location:
    """Returns the trip's coordinates, geocoding the destination the first time."""
    if trip.latitude is not None and trip.longitude is not None:
        return Location(trip.location_name or trip.destination, trip.latitude, trip.longitude, trip.timezone)
    location = geocode(trip.destination.removesuffix(" (copy)"))
    if location is None:
        raise AppError(
            f'We couldn\'t find "{trip.destination}" on the map. Try a city name like "Lisbon, Portugal".',
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            code="destination_not_found",
        )
    trip.location_name = location.name
    trip.latitude = location.latitude
    trip.longitude = location.longitude
    trip.timezone = location.timezone
    db.commit()
    return location


def _is_wet(code: int | None, probability: float | None) -> bool:
    if code is None:
        return False
    if code >= 61 or (code >= 51 and (probability or 0) >= 50):
        return True
    return (probability or 0) >= 70


def _unavailable(day: date, reason: str) -> dict:
    messages = {
        "beyond_forecast": "Forecast not available yet. It appears about 16 days before this date.",
        "past": "This date has passed.",
    }
    return {"date": day.isoformat(), "available": False, "reason": reason, "message": messages[reason]}


def forecast_for_dates(location: Location, start: date, end: date) -> list[dict]:
    """One entry per date. Entries outside the forecast window say so instead of guessing."""
    settings = get_settings()
    today = datetime.now(timezone.utc).date()
    last_forecast_day = today + timedelta(days=FORECAST_DAYS - 1)
    window_start = max(start, today)
    window_end = min(end, last_forecast_day)

    forecasts: dict[str, dict] = {}
    if window_start <= window_end:
        key = (round(location.latitude, 3), round(location.longitude, 3), window_start, window_end)
        cached = _forecast_cache.get(key)
        if cached is None:
            data = _get_json(
                f"{settings.open_meteo_base_url}/forecast",
                {
                    "latitude": location.latitude,
                    "longitude": location.longitude,
                    "daily": ",".join(
                        [
                            "weather_code",
                            "temperature_2m_max",
                            "temperature_2m_min",
                            "precipitation_probability_max",
                            "precipitation_sum",
                            "wind_speed_10m_max",
                            "sunrise",
                            "sunset",
                        ]
                    ),
                    "timezone": "auto",
                    "start_date": window_start.isoformat(),
                    "end_date": window_end.isoformat(),
                },
            )
            cached = data.get("daily") or {}
            _forecast_cache.set(key, cached)
        daily = cached
        fetched_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
        for i, day_text in enumerate(daily.get("time") or []):

            def pick(field: str):
                values = daily.get(field) or []
                return values[i] if i < len(values) else None

            code = pick("weather_code")
            probability = pick("precipitation_probability_max")
            forecasts[day_text] = {
                "date": day_text,
                "available": True,
                "code": code,
                "summary": WEATHER_CODES.get(code, "Unknown") if code is not None else "Unknown",
                "tempMaxC": pick("temperature_2m_max"),
                "tempMinC": pick("temperature_2m_min"),
                "precipitationProbability": probability,
                "precipitationMm": pick("precipitation_sum"),
                "windMaxKmh": pick("wind_speed_10m_max"),
                "sunrise": pick("sunrise"),
                "sunset": pick("sunset"),
                "isWet": _is_wet(code, probability),
                "source": "Open-Meteo",
                "fetchedAt": fetched_at,
            }

    days: list[dict] = []
    current = start
    while current <= end:
        text = current.isoformat()
        if text in forecasts:
            days.append(forecasts[text])
        elif current < today:
            days.append(_unavailable(current, "past"))
        else:
            days.append(_unavailable(current, "beyond_forecast"))
        current += timedelta(days=1)
    return days


def trip_weather(db: Session, trip: Trip) -> dict:
    """Forecast for every trip day; also saves the snapshot onto generated itinerary days."""
    location = ensure_trip_location(db, trip)
    days = forecast_for_dates(location, trip.start_date, trip.end_date)
    by_date = {d["date"]: d for d in days}
    changed = False
    for day in trip.days:
        snapshot = by_date.get(day.date.isoformat())
        if snapshot and snapshot != day.weather:
            day.weather = snapshot
            changed = True
    if changed:
        db.commit()
    return {
        "location": {
            "name": location.name,
            "latitude": location.latitude,
            "longitude": location.longitude,
            "timezone": location.timezone,
        },
        "forecastWindowDays": FORECAST_DAYS,
        "days": days,
    }


def clear_caches() -> None:
    _geo_cache.clear()
    _forecast_cache.clear()
