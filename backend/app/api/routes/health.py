"""Health checks.

GET /api/health     confirms the API is running and which integrations are configured.
GET /api/health/db  confirms the database is reachable.
"""

import logging
from datetime import datetime, timezone

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.api.deps import DbSession
from app.core.config import get_settings
from app.core.errors import AppError

router = APIRouter()
logger = logging.getLogger(__name__)


class HealthResponse(BaseModel):
    status: str
    app: str
    version: str
    environment: str
    server_time: datetime
    integrations: dict[str, bool]


class DatabaseHealthResponse(BaseModel):
    status: str
    engine: str


@router.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    settings = get_settings()
    return HealthResponse(
        status="ok",
        app=settings.app_name,
        version=settings.app_version,
        environment=settings.environment,
        server_time=datetime.now(timezone.utc),
        integrations=settings.integration_status(),
    )


@router.get("/health/db", response_model=DatabaseHealthResponse)
def database_health(db: DbSession) -> DatabaseHealthResponse:
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError as exc:
        logger.error("Database health check failed: %s", exc)
        raise AppError("The database is not reachable.", status_code=503) from exc
    return DatabaseHealthResponse(status="ok", engine=db.get_bind().dialect.name)
