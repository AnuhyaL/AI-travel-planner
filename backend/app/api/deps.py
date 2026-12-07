"""Shared FastAPI dependencies: database session and the signed-in user."""

from typing import Annotated

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.core.security import verify_access_token
from app.db.session import get_db
from app.models import User
from app.services.user_service import get_or_create_user

# auto_error=False lets us return our own JSON error format instead of FastAPI's default.
bearer_scheme = HTTPBearer(auto_error=False, description="Supabase access token")

DbSession = Annotated[Session, Depends(get_db)]


def get_current_user(
    db: DbSession,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
) -> User:
    if credentials is None or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise AppError("Please sign in to continue.", status_code=401)
    auth = verify_access_token(credentials.credentials)
    return get_or_create_user(db, auth)


CurrentUser = Annotated[User, Depends(get_current_user)]
