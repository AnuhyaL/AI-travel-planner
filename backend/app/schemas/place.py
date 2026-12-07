"""Place search and saved-place schemas."""

import uuid
from datetime import datetime

from pydantic import Field, field_validator

from app.schemas.common import CamelModel


class SavedPlaceCreate(CamelModel):
    google_place_id: str = Field(min_length=1, max_length=255, pattern=r"^[A-Za-z0-9_\-]+$")
    name: str = Field(min_length=1, max_length=200)
    trip_id: uuid.UUID | None = None
    category: str = Field(default="", max_length=40)
    address: str = Field(default="", max_length=300)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    rating: float | None = Field(default=None, ge=0, le=5)
    # Small subset of Google's data (hours, maps link). Size-limited below.
    details: dict = Field(default_factory=dict)

    @field_validator("details")
    @classmethod
    def _small_details(cls, v: dict) -> dict:
        if len(str(v)) > 8000:
            raise ValueError("Place details are too large.")
        return v


class SavedPlaceOut(CamelModel):
    id: uuid.UUID
    trip_id: uuid.UUID | None
    google_place_id: str
    name: str
    category: str
    address: str
    latitude: float | None
    longitude: float | None
    rating: float | None
    details: dict
    created_at: datetime
