"""All database tables. Importing this package registers every model with Base.metadata."""

from app.models.chat import ChatConversation, ChatMessage
from app.models.expense import BudgetExpense
from app.models.place import SavedPlace
from app.models.trip import Activity, ItineraryDay, Trip
from app.models.user import User, UserPreference

__all__ = [
    "Activity",
    "BudgetExpense",
    "ChatConversation",
    "ChatMessage",
    "ItineraryDay",
    "SavedPlace",
    "Trip",
    "User",
    "UserPreference",
]
