"""Allowed values and limits shared by validation and services.

These match frontend/src/data/options.js and frontend/src/lib/validation.js.
If you change one side, change the other.
"""

TRAVEL_STYLES = {
    "relaxed",
    "adventurous",
    "food",
    "historical",
    "cultural",
    "nature",
    "luxury",
    "budget",
}

ACCOMMODATION_TYPES = {
    "",
    "hostel",
    "budget_hotel",
    "mid_hotel",
    "boutique",
    "luxury_hotel",
    "apartment",
}

CURRENCIES = {"USD", "EUR", "GBP", "INR", "JPY", "AUD", "CAD", "SGD", "AED", "THB"}

BUDGET_CATEGORIES = {"accommodation", "food", "transport", "activities", "misc"}

MAX_TRIP_DAYS = 30
MAX_TRAVELERS = 20
MAX_BUDGET = 100_000_000
MAX_TRAVEL_STYLES = 3
MAX_LIST_ITEMS = 15
MAX_LIST_ITEM_LENGTH = 60
MAX_NOTES_LENGTH = 500
MAX_TRIPS_PER_USER = 200
MAX_EXPENSES_PER_TRIP = 500
