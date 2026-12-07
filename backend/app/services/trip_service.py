"""Trip management: create, list, read, update, delete and duplicate.

Every function takes the signed-in user, and every lookup is scoped to that
user. A trip that belongs to someone else is reported as "not found", so the
API never reveals whether another user's trip id exists.
"""

import uuid
from decimal import Decimal

from fastapi import status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.constants import MAX_TRIPS_PER_USER
from app.core.errors import AppError
from app.models import Activity, ItineraryDay, Trip, User
from app.schemas.trip import TripCreate, TripUpdate

EDITABLE_FIELDS = (
    "destination",
    "start_date",
    "end_date",
    "currency",
    "travelers",
    "travel_styles",
    "activities",
    "avoid",
    "dietary",
    "accommodation",
    "notes",
)


def _not_found() -> AppError:
    return AppError("Trip not found.", status_code=status.HTTP_404_NOT_FOUND)


def _apply_fields(trip: Trip, data: TripCreate | TripUpdate) -> None:
    for field in EDITABLE_FIELDS:
        setattr(trip, field, getattr(data, field))
    trip.budget = Decimal(str(data.budget))


def list_trips(db: Session, user: User) -> list[Trip]:
    stmt = (
        select(Trip)
        .where(Trip.user_id == user.id)
        .options(selectinload(Trip.expenses))
        .order_by(Trip.start_date)
    )
    return list(db.scalars(stmt))


def get_trip(db: Session, user: User, trip_id: uuid.UUID) -> Trip:
    stmt = (
        select(Trip)
        .where(Trip.id == trip_id, Trip.user_id == user.id)
        .options(selectinload(Trip.expenses))
    )
    trip = db.scalars(stmt).first()
    if trip is None:
        raise _not_found()
    return trip


def get_trip_detail(db: Session, user: User, trip_id: uuid.UUID) -> Trip:
    """A trip with its days and activities loaded (for the itinerary page)."""
    stmt = (
        select(Trip)
        .where(Trip.id == trip_id, Trip.user_id == user.id)
        .options(
            selectinload(Trip.expenses),
            selectinload(Trip.days).selectinload(ItineraryDay.activities),
        )
        .execution_options(populate_existing=True)
    )
    trip = db.scalars(stmt).first()
    if trip is None:
        raise _not_found()
    return trip


def clear_plan(trip: Trip) -> None:
    trip.days.clear()
    trip.status = "draft"
    trip.plan_notes = None
    trip.generated_at = None


def _check_trip_limit(db: Session, user: User) -> None:
    count = db.scalar(select(func.count()).select_from(Trip).where(Trip.user_id == user.id))
    if count >= MAX_TRIPS_PER_USER:
        raise AppError(
            f"You can save up to {MAX_TRIPS_PER_USER} trips. Delete an old one to add more.",
            status_code=status.HTTP_409_CONFLICT,
        )


def create_trip(db: Session, user: User, data: TripCreate) -> Trip:
    _check_trip_limit(db, user)
    trip = Trip(user_id=user.id, status="draft")
    _apply_fields(trip, data)
    db.add(trip)
    db.commit()
    return get_trip(db, user, trip.id)


def update_trip(db: Session, user: User, trip_id: uuid.UUID, data: TripUpdate) -> Trip:
    trip = get_trip(db, user, trip_id)
    dates_changed = (trip.start_date, trip.end_date) != (data.start_date, data.end_date)
    destination_changed = trip.destination.strip().lower() != data.destination.strip().lower()
    _apply_fields(trip, data)
    if destination_changed:
        trip.location_name, trip.latitude, trip.longitude, trip.timezone = "", None, None, ""
    if dates_changed or destination_changed:
        # The generated plan no longer matches the trip, so clear it.
        clear_plan(trip)
    db.commit()
    db.expire(trip)
    return get_trip(db, user, trip_id)


def delete_trip(db: Session, user: User, trip_id: uuid.UUID) -> None:
    trip = get_trip(db, user, trip_id)
    db.delete(trip)
    db.commit()


def duplicate_trip(db: Session, user: User, trip_id: uuid.UUID) -> Trip:
    """Copies the trip and its itinerary. Actual expenses stay with the original."""
    _check_trip_limit(db, user)
    source = get_trip(db, user, trip_id)
    copy = Trip(
        user_id=user.id,
        status=source.status,
        budget=source.budget,
        location_name=source.location_name,
        latitude=source.latitude,
        longitude=source.longitude,
        timezone=source.timezone,
        plan_notes=dict(source.plan_notes) if source.plan_notes else None,
        generated_at=source.generated_at,
    )
    for field in EDITABLE_FIELDS:
        value = getattr(source, field)
        setattr(copy, field, list(value) if isinstance(value, list) else value)
    copy.destination = f"{source.destination[:113]} (copy)"

    for day in source.days:
        new_day = ItineraryDay(
            day_number=day.day_number,
            date=day.date,
            summary=day.summary,
            weather=dict(day.weather) if day.weather else None,
        )
        for act in day.activities:
            new_day.activities.append(
                Activity(
                    position=act.position,
                    time_slot=act.time_slot,
                    title=act.title,
                    description=act.description,
                    category=act.category,
                    google_place_id=act.google_place_id,
                    place_name=act.place_name,
                    latitude=act.latitude,
                    longitude=act.longitude,
                    start_time=act.start_time,
                    duration_minutes=act.duration_minutes,
                    travel_minutes_from_previous=act.travel_minutes_from_previous,
                    estimated_cost=act.estimated_cost,
                    is_backup=act.is_backup,
                    verified=act.verified,
                    is_indoor=act.is_indoor,
                    travel_mode=act.travel_mode,
                    travel_is_estimate=act.travel_is_estimate,
                    cost_note=act.cost_note,
                    warnings=list(act.warnings or []),
                    place_details=dict(act.place_details) if act.place_details else None,
                )
            )
        copy.days.append(new_day)

    db.add(copy)
    db.commit()
    return get_trip_detail(db, user, copy.id)
