"""Trip endpoints. All require a signed-in user and only touch that user's trips."""

import uuid

from fastapi import APIRouter, Response, status

from app.api.deps import CurrentUser, DbSession
from app.schemas.expense import ExpenseCreate, ExpenseOut
from app.schemas.trip import TripCreate, TripDetail, TripOut, TripUpdate
from app.services import expense_service, trip_service

router = APIRouter(prefix="/trips")


@router.get("", response_model=list[TripOut])
def list_trips(user: CurrentUser, db: DbSession):
    return trip_service.list_trips(db, user)


@router.post("", response_model=TripOut, status_code=status.HTTP_201_CREATED)
def create_trip(data: TripCreate, user: CurrentUser, db: DbSession):
    return trip_service.create_trip(db, user, data)


@router.get("/{trip_id}", response_model=TripDetail)
def get_trip(trip_id: uuid.UUID, user: CurrentUser, db: DbSession):
    return trip_service.get_trip_detail(db, user, trip_id)


@router.put("/{trip_id}", response_model=TripOut)
def update_trip(trip_id: uuid.UUID, data: TripUpdate, user: CurrentUser, db: DbSession):
    return trip_service.update_trip(db, user, trip_id, data)


@router.delete("/{trip_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_trip(trip_id: uuid.UUID, user: CurrentUser, db: DbSession) -> Response:
    trip_service.delete_trip(db, user, trip_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{trip_id}/duplicate", response_model=TripDetail, status_code=status.HTTP_201_CREATED)
def duplicate_trip(trip_id: uuid.UUID, user: CurrentUser, db: DbSession):
    return trip_service.duplicate_trip(db, user, trip_id)


# ---- Actual expenses for a trip ----


@router.get("/{trip_id}/expenses", response_model=list[ExpenseOut])
def list_expenses(trip_id: uuid.UUID, user: CurrentUser, db: DbSession):
    return expense_service.list_expenses(db, user, trip_id)


@router.post("/{trip_id}/expenses", response_model=ExpenseOut, status_code=status.HTTP_201_CREATED)
def add_expense(trip_id: uuid.UUID, data: ExpenseCreate, user: CurrentUser, db: DbSession):
    return expense_service.add_expense(db, user, trip_id, data)


@router.delete("/{trip_id}/expenses/{expense_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_expense(trip_id: uuid.UUID, expense_id: uuid.UUID, user: CurrentUser, db: DbSession) -> Response:
    expense_service.delete_expense(db, user, trip_id, expense_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
