"""Actual money spent on a trip, logged by the user.

Estimated costs are calculated, never stored here, so "actual" always means
"the user really spent this".
"""

import uuid
from datetime import date
from decimal import Decimal

from sqlalchemy import Date, ForeignKey, Numeric, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin


class BudgetExpense(TimestampMixin, Base):
    __tablename__ = "budget_expenses"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    trip_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("trips.id", ondelete="CASCADE"), nullable=False, index=True
    )
    category: Mapped[str] = mapped_column(String(20), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    description: Mapped[str] = mapped_column(String(120), nullable=False)
    spent_on: Mapped[date] = mapped_column(Date, nullable=False)

    trip: Mapped["Trip"] = relationship(back_populates="expenses")  # noqa: F821
