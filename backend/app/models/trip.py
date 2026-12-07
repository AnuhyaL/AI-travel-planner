"""Trips and their day-by-day itinerary.

Trip -> ItineraryDay (one per date) -> Activity (morning/afternoon/evening items).
Itinerary days and activities are filled in by AI generation in Phase 4.
"""

import uuid
from datetime import date, datetime, time
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    Time,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy import false as sa_false
from sqlalchemy import true as sa_true
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, JSONType, TimestampMixin


class Trip(TimestampMixin, Base):
    __tablename__ = "trips"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    destination: Mapped[str] = mapped_column(String(120), nullable=False)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    budget: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), nullable=False)
    travelers: Mapped[int] = mapped_column(Integer, nullable=False)
    travel_styles: Mapped[list[str]] = mapped_column(JSONType, nullable=False, default=list)
    activities: Mapped[list[str]] = mapped_column(JSONType, nullable=False, default=list)
    avoid: Mapped[list[str]] = mapped_column(JSONType, nullable=False, default=list)
    dietary: Mapped[list[str]] = mapped_column(JSONType, nullable=False, default=list)
    accommodation: Mapped[str] = mapped_column(String(30), nullable=False, default="")
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    # "draft" until an itinerary is generated, then "planned".
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="draft")
    # Where the destination is, resolved once by geocoding (Open-Meteo, no key needed).
    location_name: Mapped[str] = mapped_column(String(200), nullable=False, default="", server_default="")
    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    timezone: Mapped[str] = mapped_column(String(64), nullable=False, default="", server_default="")
    # Overview, tips, warnings and the AI budget estimate from the last generation.
    plan_notes: Mapped[dict | None] = mapped_column(JSONType, nullable=True)
    generated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    user: Mapped["User"] = relationship(back_populates="trips")  # noqa: F821
    days: Mapped[list["ItineraryDay"]] = relationship(
        back_populates="trip",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="ItineraryDay.day_number",
    )
    expenses: Mapped[list["BudgetExpense"]] = relationship(  # noqa: F821
        back_populates="trip",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="BudgetExpense.spent_on",
    )


class ItineraryDay(TimestampMixin, Base):
    __tablename__ = "itinerary_days"
    __table_args__ = (UniqueConstraint("trip_id", "day_number"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    trip_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("trips.id", ondelete="CASCADE"), nullable=False, index=True
    )
    day_number: Mapped[int] = mapped_column(Integer, nullable=False)
    date: Mapped[date] = mapped_column(Date, nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False, default="")
    # Forecast snapshot from Open-Meteo (Phase 6); null when outside the forecast window.
    weather: Mapped[dict | None] = mapped_column(JSONType, nullable=True)

    trip: Mapped[Trip] = relationship(back_populates="days")
    activities: Mapped[list["Activity"]] = relationship(
        back_populates="day",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="Activity.position",
    )


class Activity(TimestampMixin, Base):
    __tablename__ = "activities"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    day_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("itinerary_days.id", ondelete="CASCADE"), nullable=False, index=True
    )
    position: Mapped[int] = mapped_column(Integer, nullable=False)
    time_slot: Mapped[str] = mapped_column(String(20), nullable=False)  # morning/afternoon/evening
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    category: Mapped[str] = mapped_column(String(40), nullable=False, default="")
    # Real place data from Google Places (Phase 5). Null when not tied to a place.
    google_place_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    place_name: Mapped[str | None] = mapped_column(String(200), nullable=True)
    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    start_time: Mapped[time | None] = mapped_column(Time, nullable=True)
    duration_minutes: Mapped[int | None] = mapped_column(Integer, nullable=True)
    travel_minutes_from_previous: Mapped[int | None] = mapped_column(Integer, nullable=True)
    estimated_cost: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    is_backup: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    # True when the place came from Google Places (real, checked data). False means the
    # name comes from Claude's general knowledge and the UI asks the user to check it.
    verified: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=sa_false())
    is_indoor: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    # "walk" or "drive" for the leg from the previous activity.
    travel_mode: Mapped[str] = mapped_column(String(10), nullable=False, default="", server_default="")
    # False only when the travel time came from Google Routes.
    travel_is_estimate: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default=sa_true())
    cost_note: Mapped[str] = mapped_column(String(200), nullable=False, default="", server_default="")
    # Problems found when scheduling, e.g. "May be closed at 19:00".
    warnings: Mapped[list[str]] = mapped_column(JSONType, nullable=False, default=list)
    # Google data exactly as returned: address, rating, opening hours, maps link, price level.
    place_details: Mapped[dict | None] = mapped_column(JSONType, nullable=True)

    day: Mapped[ItineraryDay] = relationship(back_populates="activities")
