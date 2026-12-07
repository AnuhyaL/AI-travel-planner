"""GET /api/auth/me: the signed-in user's profile (created on first call).

Sign-up, sign-in and sign-out happen in the browser with Supabase Auth.
The backend only verifies the token Supabase issues.
"""

from fastapi import APIRouter

from app.api.deps import CurrentUser
from app.schemas.user import ProfileOut
from app.services.user_service import to_profile

router = APIRouter(prefix="/auth")


@router.get("/me", response_model=ProfileOut)
def read_me(user: CurrentUser) -> ProfileOut:
    return to_profile(user)
