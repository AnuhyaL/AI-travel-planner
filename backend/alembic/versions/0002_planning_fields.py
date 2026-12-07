"""Planning fields: destination location, AI plan notes, verified places, travel legs.

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-07
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0002"
down_revision: str | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

JSON_TYPE = sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), "postgresql")


def upgrade() -> None:
    with op.batch_alter_table("trips") as batch:
        batch.add_column(sa.Column("location_name", sa.String(200), server_default="", nullable=False))
        batch.add_column(sa.Column("latitude", sa.Float(), nullable=True))
        batch.add_column(sa.Column("longitude", sa.Float(), nullable=True))
        batch.add_column(sa.Column("timezone", sa.String(64), server_default="", nullable=False))
        batch.add_column(sa.Column("plan_notes", JSON_TYPE, nullable=True))
        batch.add_column(sa.Column("generated_at", sa.DateTime(timezone=True), nullable=True))

    with op.batch_alter_table("activities") as batch:
        batch.add_column(sa.Column("verified", sa.Boolean(), server_default=sa.false(), nullable=False))
        batch.add_column(sa.Column("is_indoor", sa.Boolean(), nullable=True))
        batch.add_column(sa.Column("travel_mode", sa.String(10), server_default="", nullable=False))
        batch.add_column(sa.Column("travel_is_estimate", sa.Boolean(), server_default=sa.true(), nullable=False))
        batch.add_column(sa.Column("cost_note", sa.String(200), server_default="", nullable=False))
        batch.add_column(sa.Column("warnings", JSON_TYPE, server_default=sa.text("'[]'"), nullable=False))
        batch.add_column(sa.Column("place_details", JSON_TYPE, nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("activities") as batch:
        for name in ("place_details", "warnings", "cost_note", "travel_is_estimate", "travel_mode", "is_indoor", "verified"):
            batch.drop_column(name)
    with op.batch_alter_table("trips") as batch:
        for name in ("generated_at", "plan_notes", "timezone", "longitude", "latitude", "location_name"):
            batch.drop_column(name)
