"""PUT /api/users/me: update name and travel preferences."""

from fastapi import APIRouter

from app.api.deps import CurrentUser, DbSession
from app.schemas.user import ProfileOut, ProfileUpdate
from app.services.user_service import to_profile, update_profile

router = APIRouter(prefix="/users")


@router.put("/me", response_model=ProfileOut)
def update_me(data: ProfileUpdate, user: CurrentUser, db: DbSession) -> ProfileOut:
    return to_profile(update_profile(db, user, data))
