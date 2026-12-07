"""Trip schemas: what the API accepts (TripCreate/TripUpdate) and returns (TripOut).

Cross-field rules (end after start, trip length) are field validators on the
later field, so error messages point at the exact field in the form.
"""

import uuid
from datetime import date, datetime, timedelta

from pydantic import Field, ValidationInfo, field_validator

from app.core.constants import (
    ACCOMMODATION_TYPES,
    CURRENCIES,
    MAX_BUDGET,
    MAX_NOTES_LENGTH,
    MAX_TRAVEL_STYLES,
    MAX_TRAVELERS,
    MAX_TRIP_DAYS,
    TRAVEL_STYLES,
)
from app.schemas.common import CamelModel, clean_text_list
from app.schemas.expense import ExpenseOut
from app.schemas.itinerary import DayOut


class TripFields(CamelModel):
    destination: str = Field(min_length=2, max_length=120)
    start_date: date
    end_date: date
    budget: float = Field(gt=0, le=MAX_BUDGET)
    currency: str
    travelers: int = Field(ge=1, le=MAX_TRAVELERS)
    travel_styles: list[str]
    activities: list[str] = Field(default_factory=list)
    avoid: list[str] = Field(default_factory=list)
    dietary: list[str] = Field(default_factory=list)
    accommodation: str = ""
    notes: str = Field(default="", max_length=MAX_NOTES_LENGTH)

    @field_validator("end_date")
    @classmethod
    def _end_after_start(cls, v: date, info: ValidationInfo) -> date:
        start = info.data.get("start_date")
        if start is None:
            return v
        if v < start:
            raise ValueError("End date must be on or after the start date.")
        if (v - start).days + 1 > MAX_TRIP_DAYS:
            raise ValueError(f"Trips can be up to {MAX_TRIP_DAYS} days.")
        return v

    @field_validator("budget")
    @classmethod
    def _round_budget(cls, v: float) -> float:
        return round(v, 2)

    @field_validator("currency")
    @classmethod
    def _currency(cls, v: str) -> str:
        v = v.upper()
        if v not in CURRENCIES:
            raise ValueError(f"Currency must be one of: {', '.join(sorted(CURRENCIES))}.")
        return v

    @field_validator("travel_styles")
    @classmethod
    def _styles(cls, v: list[str]) -> list[str]:
        unique = list(dict.fromkeys(v))
        if not unique:
            raise ValueError("Choose at least one travel style.")
        unknown = [s for s in unique if s not in TRAVEL_STYLES]
        if unknown:
            raise ValueError(f"Unknown travel style: {', '.join(unknown)}.")
        if len(unique) > MAX_TRAVEL_STYLES:
            raise ValueError(f"Choose at most {MAX_TRAVEL_STYLES} travel styles.")
        return unique

    @field_validator("activities", "avoid", "dietary")
    @classmethod
    def _lists(cls, v: list[str], info: ValidationInfo) -> list[str]:
        return clean_text_list(v, info.field_name)

    @field_validator("accommodation")
    @classmethod
    def _accommodation(cls, v: str) -> str:
        if v not in ACCOMMODATION_TYPES:
            raise ValueError("Unknown accommodation type.")
        return v


class TripCreate(TripFields):
    @field_validator("start_date")
    @classmethod
    def _not_in_past(cls, v: date) -> date:
        # One day of grace: the user's local "today" can be ahead of the server's.
        if v < date.today() - timedelta(days=1):
            raise ValueError("The start date can't be in the past.")
        return v


class TripUpdate(TripFields):
    """PUT replaces all editable fields. Past dates are allowed (editing an old trip)."""


class TripOut(TripFields):
    id: uuid.UUID
    status: str
    created_at: datetime
    updated_at: datetime
    expenses: list[ExpenseOut]
    location_name: str
    latitude: float | None
    longitude: float | None
    generated_at: datetime | None


class TripDetail(TripOut):
    """A single trip with its full day-by-day plan."""

    days: list[DayOut]
    plan_notes: dict | None
