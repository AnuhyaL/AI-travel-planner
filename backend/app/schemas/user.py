"""Profile and preference schemas."""

import uuid
from datetime import datetime

from pydantic import Field, field_validator

from app.core.constants import ACCOMMODATION_TYPES, CURRENCIES, MAX_TRAVEL_STYLES, TRAVEL_STYLES
from app.schemas.common import CamelModel, clean_text_list


class PreferencesSchema(CamelModel):
    home_currency: str = "USD"
    travel_styles: list[str] = Field(default_factory=list)
    activities: list[str] = Field(default_factory=list)
    dietary: list[str] = Field(default_factory=list)
    avoid: list[str] = Field(default_factory=list)
    accommodation: str = ""

    @field_validator("home_currency")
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
        unknown = [s for s in unique if s not in TRAVEL_STYLES]
        if unknown:
            raise ValueError(f"Unknown travel style: {', '.join(unknown)}.")
        if len(unique) > MAX_TRAVEL_STYLES:
            raise ValueError(f"Choose at most {MAX_TRAVEL_STYLES} travel styles.")
        return unique

    @field_validator("activities", "dietary", "avoid")
    @classmethod
    def _lists(cls, v: list[str], info) -> list[str]:
        return clean_text_list(v, info.field_name)

    @field_validator("accommodation")
    @classmethod
    def _accommodation(cls, v: str) -> str:
        if v not in ACCOMMODATION_TYPES:
            raise ValueError("Unknown accommodation type.")
        return v


class ProfileOut(CamelModel):
    id: uuid.UUID
    email: str
    name: str
    created_at: datetime
    preferences: PreferencesSchema


class ProfileUpdate(CamelModel):
    """PUT /api/users/me. Both fields are optional; send only what changes."""

    name: str | None = Field(default=None, min_length=1, max_length=80)
    preferences: PreferencesSchema | None = None
