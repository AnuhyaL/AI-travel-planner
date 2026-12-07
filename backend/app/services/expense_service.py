"""Actual expenses logged against a trip."""

import uuid
from decimal import Decimal

from fastapi import status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.constants import MAX_EXPENSES_PER_TRIP
from app.core.errors import AppError
from app.models import BudgetExpense, User
from app.schemas.expense import ExpenseCreate
from app.services.trip_service import get_trip


def list_expenses(db: Session, user: User, trip_id: uuid.UUID) -> list[BudgetExpense]:
    return list(get_trip(db, user, trip_id).expenses)


def add_expense(db: Session, user: User, trip_id: uuid.UUID, data: ExpenseCreate) -> BudgetExpense:
    trip = get_trip(db, user, trip_id)
    count = db.scalar(
        select(func.count()).select_from(BudgetExpense).where(BudgetExpense.trip_id == trip.id)
    )
    if count >= MAX_EXPENSES_PER_TRIP:
        raise AppError(
            f"A trip can have up to {MAX_EXPENSES_PER_TRIP} expenses.",
            status_code=status.HTTP_409_CONFLICT,
        )
    expense = BudgetExpense(
        trip_id=trip.id,
        category=data.category,
        amount=Decimal(str(data.amount)),
        description=data.description,
        spent_on=data.spent_on,
    )
    db.add(expense)
    db.commit()
    db.refresh(expense)
    return expense


def delete_expense(db: Session, user: User, trip_id: uuid.UUID, expense_id: uuid.UUID) -> None:
    trip = get_trip(db, user, trip_id)  # also checks the trip belongs to this user
    expense = db.scalars(
        select(BudgetExpense).where(BudgetExpense.id == expense_id, BudgetExpense.trip_id == trip.id)
    ).first()
    if expense is None:
        raise AppError("Expense not found.", status_code=status.HTTP_404_NOT_FOUND)
    db.delete(expense)
    db.commit()
