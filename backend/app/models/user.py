"""Users and their saved travel preferences.

The user id is the Supabase Auth user id (the "sub" claim of the sign-in token),
so our table and Supabase's auth.users always line up.
"""

import uuid

from sqlalchemy import ForeignKey, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, JSONType, TimestampMixin


class User(TimestampMixin, Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    email: Mapped[str] = mapped_column(String(320), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(80), nullable=False)

    preferences: Mapped["UserPreference"] = relationship(
        back_populates="user", cascade="all, delete-orphan", uselist=False, lazy="joined"
    )
    trips: Mapped[list["Trip"]] = relationship(  # noqa: F821
        back_populates="user", cascade="all, delete-orphan", passive_deletes=True
    )


class UserPreference(TimestampMixin, Base):
    __tablename__ = "user_preferences"

    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    home_currency: Mapped[str] = mapped_column(String(3), nullable=False, default="USD")
    travel_styles: Mapped[list[str]] = mapped_column(JSONType, nullable=False, default=list)
    activities: Mapped[list[str]] = mapped_column(JSONType, nullable=False, default=list)
    dietary: Mapped[list[str]] = mapped_column(JSONType, nullable=False, default=list)
    avoid: Mapped[list[str]] = mapped_column(JSONType, nullable=False, default=list)
    accommodation: Mapped[str] = mapped_column(String(30), nullable=False, default="")

    user: Mapped[User] = relationship(back_populates="preferences")
