"""Actual expense schemas."""

import uuid
from datetime import date, datetime

from pydantic import Field, field_validator

from app.core.constants import BUDGET_CATEGORIES, MAX_BUDGET
from app.schemas.common import CamelModel


class ExpenseCreate(CamelModel):
    category: str
    amount: float = Field(gt=0, le=MAX_BUDGET)
    description: str = Field(min_length=1, max_length=120)
    spent_on: date

    @field_validator("category")
    @classmethod
    def _category(cls, v: str) -> str:
        if v not in BUDGET_CATEGORIES:
            raise ValueError(f"Category must be one of: {', '.join(sorted(BUDGET_CATEGORIES))}.")
        return v

    @field_validator("amount")
    @classmethod
    def _two_decimals(cls, v: float) -> float:
        return round(v, 2)


class ExpenseOut(CamelModel):
    id: uuid.UUID
    category: str
    amount: float
    description: str
    spent_on: date
    created_at: datetime
