"""Place search (Google Places, via the server key) and saved places."""

import uuid

from fastapi import APIRouter, Query, Response, status

from app.api.deps import CurrentUser, DbSession
from app.core.config import get_settings
from app.core.rate_limit import check_rate_limit
from app.schemas.place import SavedPlaceCreate, SavedPlaceOut
from app.services import places_service, trip_service, weather_service

router = APIRouter(prefix="/places")


@router.get("/search")
def search_places(
    user: CurrentUser,
    db: DbSession,
    q: str = Query(min_length=2, max_length=120),
    trip_id: uuid.UUID | None = Query(default=None, alias="tripId"),
) -> dict:
    near = None
    if trip_id is not None:
        trip = trip_service.get_trip(db, user, trip_id)
        near = weather_service.ensure_trip_location(db, trip)
    check_rate_limit(user.id, "places_search", get_settings().place_searches_per_hour)
    places = places_service.search_text(q, near=near, limit=12)
    return {"results": [p.public() for p in places], "source": "Google Places"}


@router.get("/saved", response_model=list[SavedPlaceOut])
def list_saved(
    user: CurrentUser,
    db: DbSession,
    trip_id: uuid.UUID | None = Query(default=None, alias="tripId"),
):
    return places_service.list_saved(db, user, trip_id)


@router.post("/saved", response_model=SavedPlaceOut, status_code=status.HTTP_201_CREATED)
def save_place(data: SavedPlaceCreate, user: CurrentUser, db: DbSession):
    return places_service.save_place(db, user, data)


@router.delete("/saved/{place_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_saved(place_id: uuid.UUID, user: CurrentUser, db: DbSession) -> Response:
    places_service.delete_saved(db, user, place_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
