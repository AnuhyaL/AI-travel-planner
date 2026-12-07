"""Itinerary schemas: what Claude must return, what clients send, what the API returns."""

import uuid
from datetime import date, datetime, time
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.common import CamelModel

TimeSlot = Literal["morning", "afternoon", "evening"]
Category = Literal[
    "sightseeing", "food", "culture", "nature", "shopping", "nightlife", "relaxation", "adventure"
]
Pace = Literal["relaxed", "balanced", "packed"]


# ---- Claude's structured output (snake_case JSON, validated before saving) ----


class AIActivity(BaseModel):
    time_slot: TimeSlot
    title: str = Field(description="Short title, e.g. 'Morning walk through the bamboo grove'.")
    description: str = Field(description="One or two sentences on what to do and why it fits.")
    category: Category
    place_ref: str | None = Field(
        description="The P-number of a place from the provided PLACES list, or null for generic activities."
    )
    place_name: str | None = Field(
        description="Only when no PLACES list was provided: a very well-known landmark name, otherwise null."
    )
    is_indoor: bool
    duration_minutes: int = Field(description="Realistic time spent at this stop, in minutes.")
    estimated_cost: float = Field(
        description="Your estimate for the whole group in the trip currency. 0 if free. Always an estimate."
    )
    cost_note: str = Field(description="Very short basis for the estimate, e.g. 'Typical entry fee'.")
    is_backup: bool = Field(description="True for indoor backup options used if weather is bad.")


class AIDayPlan(BaseModel):
    summary: str = Field(description="One sentence theme for the day.")
    activities: list[AIActivity]


class AIDay(AIDayPlan):
    day_number: int


class AIBudgetEstimate(BaseModel):
    accommodation: float
    food: float
    transport: float
    activities: float
    misc: float
    assumptions: list[str] = Field(description="Short notes on how these estimates were made.")


class AIItinerary(BaseModel):
    overview: str = Field(description="Two or three sentences describing the whole trip.")
    days: list[AIDay]
    tips: list[str] = Field(description="Practical tips for this destination and these travelers.")
    warnings: list[str] = Field(description="Real concerns: budget too tight, long travel, closures to check.")
    budget_estimate: AIBudgetEstimate


# ---- Requests ----


class GenerateRequest(CamelModel):
    instructions: str = Field(default="", max_length=500)
    pace: Pace = "balanced"


class RegenerateDayRequest(CamelModel):
    instructions: str = Field(default="", max_length=500)


class SwapRequest(CamelModel):
    activity_id: uuid.UUID
    backup_id: uuid.UUID


# ---- Responses ----


class ActivityOut(CamelModel):
    id: uuid.UUID
    position: int
    time_slot: str
    title: str
    description: str
    category: str
    google_place_id: str | None
    place_name: str | None
    latitude: float | None
    longitude: float | None
    start_time: time | None
    duration_minutes: int | None
    travel_minutes_from_previous: int | None
    travel_mode: str
    travel_is_estimate: bool
    estimated_cost: float | None
    cost_note: str
    is_backup: bool
    verified: bool
    is_indoor: bool | None
    warnings: list[str]
    place_details: dict | None


class DayOut(CamelModel):
    id: uuid.UUID
    day_number: int
    date: date
    summary: str
    weather: dict | None
    activities: list[ActivityOut]


class GenerationInfo(CamelModel):
    generated_at: datetime | None
