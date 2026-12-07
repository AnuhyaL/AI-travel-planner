"""Planning endpoints for one trip: AI itinerary, optimization, weather, budget, chat.

All require sign-in and only work on the signed-in user's own trips.
Claude and Google calls are rate limited per user.
"""

import uuid

from fastapi import APIRouter, Path, Response, status

from app.api.deps import CurrentUser, DbSession
from app.core.config import get_settings
from app.core.constants import MAX_TRIP_DAYS
from app.core.rate_limit import check_rate_limit
from app.schemas.chat import ChatMessageOut, ChatReply, ChatRequest
from app.schemas.itinerary import GenerateRequest, RegenerateDayRequest, SwapRequest
from app.schemas.trip import TripDetail
from app.services import budget_service, chat_service, itinerary_service, trip_service, weather_service

router = APIRouter(prefix="/trips/{trip_id}")
DayNumber = Path(ge=1, le=MAX_TRIP_DAYS)


@router.post("/itinerary/generate", response_model=TripDetail)
def generate_itinerary(trip_id: uuid.UUID, data: GenerateRequest, user: CurrentUser, db: DbSession):
    trip_service.get_trip(db, user, trip_id)  # 404 before spending the rate limit
    check_rate_limit(user.id, "ai_generate", get_settings().ai_generations_per_hour)
    return itinerary_service.generate_itinerary(db, user, trip_id, data.pace, data.instructions)


@router.post("/days/{day_number}/regenerate", response_model=TripDetail)
def regenerate_day(
    trip_id: uuid.UUID,
    data: RegenerateDayRequest,
    user: CurrentUser,
    db: DbSession,
    day_number: int = DayNumber,
):
    trip_service.get_trip(db, user, trip_id)
    check_rate_limit(user.id, "ai_generate", get_settings().ai_generations_per_hour)
    return itinerary_service.regenerate_day(db, user, trip_id, day_number, data.instructions)


@router.post("/days/{day_number}/swap", response_model=TripDetail)
def swap_backup(trip_id: uuid.UUID, data: SwapRequest, user: CurrentUser, db: DbSession, day_number: int = DayNumber):
    return itinerary_service.swap_backup(db, user, trip_id, day_number, data.activity_id, data.backup_id)


@router.post("/optimize", response_model=TripDetail)
def optimize(trip_id: uuid.UUID, user: CurrentUser, db: DbSession):
    return itinerary_service.optimize_trip(db, user, trip_id)


@router.get("/weather")
def trip_weather(trip_id: uuid.UUID, user: CurrentUser, db: DbSession) -> dict:
    trip = trip_service.get_trip_detail(db, user, trip_id)
    return weather_service.trip_weather(db, trip)


@router.post("/weather/refresh", response_model=TripDetail)
def refresh_weather(trip_id: uuid.UUID, user: CurrentUser, db: DbSession):
    return itinerary_service.refresh_weather(db, user, trip_id)


@router.get("/budget")
def trip_budget(trip_id: uuid.UUID, user: CurrentUser, db: DbSession) -> dict:
    return budget_service.trip_budget(db, user, trip_id)


@router.get("/chat", response_model=list[ChatMessageOut])
def chat_history(trip_id: uuid.UUID, user: CurrentUser, db: DbSession):
    return chat_service.get_history(db, user, trip_id)


@router.post("/chat", response_model=ChatReply)
def send_chat(trip_id: uuid.UUID, data: ChatRequest, user: CurrentUser, db: DbSession):
    trip_service.get_trip(db, user, trip_id)
    check_rate_limit(user.id, "ai_chat", get_settings().chat_messages_per_hour)
    user_message, reply = chat_service.send_message(db, user, trip_id, data.message)
    return ChatReply(user_message=user_message, reply=reply)


@router.delete("/chat", status_code=status.HTTP_204_NO_CONTENT)
def clear_chat(trip_id: uuid.UUID, user: CurrentUser, db: DbSession) -> Response:
    chat_service.clear_history(db, user, trip_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
