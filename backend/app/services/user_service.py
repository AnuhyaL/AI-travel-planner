"""Creates and updates user profiles.

A profile row is created automatically the first time a signed-in user calls
the API, using the id, email and name from their Supabase token.
"""

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import AuthenticatedUser
from app.models import User, UserPreference
from app.schemas.user import PreferencesSchema, ProfileOut, ProfileUpdate


def get_or_create_user(db: Session, auth: AuthenticatedUser) -> User:
    user = db.get(User, auth.id)
    if user is None:
        user = User(id=auth.id, email=auth.email, name=auth.name, preferences=UserPreference())
        db.add(user)
        try:
            db.commit()
        except IntegrityError:
            # Two first requests raced to create the same user; use the winner's row.
            db.rollback()
            user = db.get(User, auth.id)
            if user is None:
                raise
    elif auth.email and user.email != auth.email:
        # Keep the email in sync if it was changed in Supabase.
        user.email = auth.email
        db.commit()

    if user.preferences is None:
        user.preferences = UserPreference()
        db.commit()
    return user


def to_profile(user: User) -> ProfileOut:
    p = user.preferences
    return ProfileOut(
        id=user.id,
        email=user.email,
        name=user.name,
        created_at=user.created_at,
        preferences=PreferencesSchema(
            home_currency=p.home_currency,
            travel_styles=p.travel_styles,
            activities=p.activities,
            dietary=p.dietary,
            avoid=p.avoid,
            accommodation=p.accommodation,
        ),
    )


def update_profile(db: Session, user: User, data: ProfileUpdate) -> User:
    if data.name is not None:
        user.name = data.name
    if data.preferences is not None:
        prefs = data.preferences
        user.preferences.home_currency = prefs.home_currency
        user.preferences.travel_styles = prefs.travel_styles
        user.preferences.activities = prefs.activities
        user.preferences.dietary = prefs.dietary
        user.preferences.avoid = prefs.avoid
        user.preferences.accommodation = prefs.accommodation
    db.commit()
    db.refresh(user)
    return user
