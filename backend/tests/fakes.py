"""Stand-ins for Claude, Google and Open-Meteo so tests run offline with no keys."""

import json
from dataclasses import dataclass, field
from datetime import date, timedelta
from types import SimpleNamespace

import httpx

from app.schemas.itinerary import AIActivity, AIBudgetEstimate, AIDay, AIDayPlan, AIItinerary

KYOTO = {"latitude": 35.0116, "longitude": 135.7681}

# Real-looking Google Places (New) payloads. Restaurant opens 11:00-14:00 every day.
LUNCH_ONLY_PERIODS = [
    {"open": {"day": d, "hour": 11, "minute": 0}, "close": {"day": d, "hour": 14, "minute": 0}} for d in range(7)
]
GOOGLE_PLACES = [
    {
        "id": "place_kinkakuji",
        "displayName": {"text": "Kinkaku-ji"},
        "formattedAddress": "1 Kinkakujicho, Kita Ward, Kyoto",
        "location": {"latitude": 35.0394, "longitude": 135.7292},
        "rating": 4.6,
        "userRatingCount": 85000,
        "types": ["buddhist_temple", "tourist_attraction"],
        "primaryType": "tourist_attraction",
        "primaryTypeDisplayName": {"text": "Tourist attraction"},
        "googleMapsUri": "https://maps.google.com/?cid=1",
        "regularOpeningHours": {"weekdayDescriptions": ["Monday: 9:00 AM - 5:00 PM"], "periods": []},
    },
    {
        "id": "place_nishiki",
        "displayName": {"text": "Nishiki Market"},
        "formattedAddress": "Nakagyo Ward, Kyoto",
        "location": {"latitude": 35.0050, "longitude": 135.7649},
        "rating": 4.3,
        "userRatingCount": 40000,
        "types": ["market", "point_of_interest"],
        "primaryType": "market",
        "googleMapsUri": "https://maps.google.com/?cid=2",
    },
    {
        "id": "place_museum",
        "displayName": {"text": "Kyoto National Museum"},
        "formattedAddress": "Higashiyama Ward, Kyoto",
        "location": {"latitude": 34.9900, "longitude": 135.7732},
        "rating": 4.4,
        "userRatingCount": 9000,
        "types": ["museum"],
        "primaryType": "museum",
        "googleMapsUri": "https://maps.google.com/?cid=3",
    },
    {
        "id": "place_shigetsu",
        "displayName": {"text": "Shigetsu"},
        "formattedAddress": "Ukyo Ward, Kyoto",
        "location": {"latitude": 35.0156, "longitude": 135.6740},
        "rating": 4.5,
        "userRatingCount": 1200,
        "priceLevel": "PRICE_LEVEL_MODERATE",
        "types": ["vegetarian_restaurant", "restaurant"],
        "primaryType": "restaurant",
        "googleMapsUri": "https://maps.google.com/?cid=4",
        "regularOpeningHours": {"weekdayDescriptions": ["Monday: 11:00 AM - 2:00 PM"], "periods": LUNCH_ONLY_PERIODS},
    },
    {
        "id": "place_closed",
        "displayName": {"text": "Closed Forever Cafe"},
        "location": {"latitude": 35.01, "longitude": 135.76},
        "businessStatus": "CLOSED_PERMANENTLY",
    },
]


@dataclass
class ExternalApis:
    """Routes httpx requests to canned responses and records what was called."""

    calls: list[httpx.Request] = field(default_factory=list)
    geocode_found: bool = True
    weather_down: bool = False
    places_status: int = 200

    def handler(self, request: httpx.Request) -> httpx.Response:
        self.calls.append(request)
        url = str(request.url)
        if "geocoding-api" in url:
            if not self.geocode_found:
                return httpx.Response(200, json={"generationtime_ms": 0.1})
            return httpx.Response(
                200,
                json={
                    "results": [
                        {"name": "Kyoto", "admin1": "Kyoto", "country": "Japan", "country_code": "JP",
                         "timezone": "Asia/Tokyo", **KYOTO}
                    ]
                },
            )
        if "/forecast" in url:
            if self.weather_down:
                return httpx.Response(500, text="boom")
            start = date.fromisoformat(request.url.params["start_date"])
            end = date.fromisoformat(request.url.params["end_date"])
            days = [(start + timedelta(days=i)).isoformat() for i in range((end - start).days + 1)]
            # Every second day is rainy.
            codes = [63 if i % 2 else 1 for i in range(len(days))]
            return httpx.Response(
                200,
                json={
                    "daily": {
                        "time": days,
                        "weather_code": codes,
                        "temperature_2m_max": [24.5] * len(days),
                        "temperature_2m_min": [15.1] * len(days),
                        "precipitation_probability_max": [80 if c == 63 else 5 for c in codes],
                        "precipitation_sum": [6.2 if c == 63 else 0 for c in codes],
                        "wind_speed_10m_max": [12.0] * len(days),
                        "sunrise": [f"{d}T05:30" for d in days],
                        "sunset": [f"{d}T18:40" for d in days],
                    }
                },
            )
        if "places:searchText" in url:
            if self.places_status != 200:
                return httpx.Response(self.places_status, json={"error": {"message": "denied"}})
            return httpx.Response(200, json={"places": GOOGLE_PLACES})
        if "computeRouteMatrix" in url:
            body = json.loads(request.content)
            n = len(body["origins"])
            return httpx.Response(
                200,
                json=[
                    {"originIndex": i, "destinationIndex": j, "duration": f"{600 + 60 * abs(i - j)}s",
                     "distanceMeters": 4000, "condition": "ROUTE_EXISTS"}
                    for i in range(n) for j in range(n)
                ],
            )
        return httpx.Response(404, json={"error": "unexpected url " + url})

    def count(self, fragment: str) -> int:
        return sum(1 for r in self.calls if fragment in str(r.url))


# ---- Fake Claude ----


def activity(slot, title, category, ref=None, *, backup=False, indoor=False, minutes=90, cost=20.0, name=None):
    return AIActivity(
        time_slot=slot,
        title=title,
        description=f"{title} description.",
        category=category,
        place_ref=ref,
        place_name=name,
        is_indoor=indoor,
        duration_minutes=minutes,
        estimated_cost=cost,
        cost_note="Estimate",
        is_backup=backup,
    )


def day_plan(summary="A day in Kyoto") -> AIDayPlan:
    return AIDayPlan(
        summary=summary,
        activities=[
            activity("morning", "Golden Pavilion", "sightseeing", "P1", minutes=120, cost=10),
            activity("afternoon", "Vegetarian lunch", "food", "P4", indoor=True, minutes=60, cost=60),
            activity("afternoon", "Market browsing", "shopping", "p2", indoor=True, cost=30),
            activity("evening", "Dinner at Shigetsu", "food", "P4", indoor=True, minutes=90, cost=80),
            activity("evening", "Invented Tower", "sightseeing", "P99", cost=5, name="Should be dropped"),
            activity("afternoon", "Museum backup", "culture", "P3", backup=True, indoor=True, cost=15),
        ],
    )


def itinerary(days: int, missing: set[int] | None = None) -> AIItinerary:
    return AIItinerary(
        overview="A calm cultural trip.",
        days=[AIDay(day_number=n, **day_plan(f"Day {n} theme").model_dump()) for n in range(1, days + 1) if n not in (missing or set())],
        tips=["Buy an IC card.", "  "],
        warnings=["Temples close early."],
        budget_estimate=AIBudgetEstimate(
            accommodation=1200, food=600, transport=150, activities=400, misc=100, assumptions=["Mid-range hotel"]
        ),
    )


def fake_message(parsed=None, text="", stop_reason="end_turn"):
    content = [SimpleNamespace(type="text", text=text or (parsed.model_dump_json() if parsed else ""))]
    return SimpleNamespace(
        stop_reason=stop_reason,
        content=content,
        parsed_output=parsed,
        usage=SimpleNamespace(input_tokens=100, output_tokens=200),
        _request_id="req_test",
    )


class _Stream:
    def __init__(self, message):
        self.message = message

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False

    def get_final_message(self):
        return self.message


class FakeClaude:
    """Mimics client.beta.messages.stream/create and records every request."""

    def __init__(self, structured=None, chat_text="Happy to help!", stop_reason="end_turn", error=None):
        self.structured = structured  # object or callable(kwargs) -> object
        self.chat_text = chat_text
        self.stop_reason = stop_reason
        self.error = error
        self.requests: list[dict] = []
        self.beta = SimpleNamespace(messages=SimpleNamespace(stream=self._stream, create=self._create))

    def _stream(self, **kwargs):
        self.requests.append(kwargs)
        if self.error:
            raise self.error
        value = self.structured(kwargs) if callable(self.structured) else self.structured
        return _Stream(fake_message(value, stop_reason=self.stop_reason))

    def _create(self, **kwargs):
        self.requests.append(kwargs)
        if self.error:
            raise self.error
        return fake_message(text=self.chat_text, stop_reason=self.stop_reason)


class NoCredentialsClaude(FakeClaude):
    """What the real SDK does when no key or sign-in exists."""

    def __init__(self):
        super().__init__(
            error=TypeError(
                "Could not resolve authentication method. Expected one of api_key, auth_token, or credentials to be set."
            )
        )
