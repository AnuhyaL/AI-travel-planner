"""Phase 8: scheduling helpers."""

from datetime import date

from app.models import Activity, ItineraryDay
from app.services.schedule_service import opening_status, schedule_day

MONDAY = date(2027, 1, 4)
DAILY_9_TO_17 = [{"open": {"day": d, "hour": 9, "minute": 0}, "close": {"day": d, "hour": 17, "minute": 0}} for d in range(7)]


def test_opening_hours_checks():
    assert opening_status(DAILY_9_TO_17, MONDAY, 10 * 60, 90) is None
    assert "May be closed at 08:00 on Monday" in opening_status(DAILY_9_TO_17, MONDAY, 8 * 60, 60)
    assert "Closes at 17:00" in opening_status(DAILY_9_TO_17, MONDAY, 16 * 60 + 30, 90)
    assert opening_status([], MONDAY, 3 * 60, 60) is None
    always_open = [{"open": {"day": 0, "hour": 0, "minute": 0}}]
    assert opening_status(always_open, MONDAY, 3 * 60, 60) is None


def test_overnight_bar_hours():
    # Open Sunday 20:00 until Monday 02:00.
    periods = [{"open": {"day": 0, "hour": 20, "minute": 0}, "close": {"day": 1, "hour": 2, "minute": 0}}]
    assert opening_status(periods, MONDAY, 60, 30) is None
    # Saturday 20:00 until Sunday 02:00 wraps the end of the week.
    periods = [{"open": {"day": 6, "hour": 20, "minute": 0}, "close": {"day": 0, "hour": 2, "minute": 0}}]
    assert opening_status(periods, date(2027, 1, 3), 60, 30) is None  # Sunday 01:00


def _act(title, slot, lat, lng, category="sightseeing", position=0, **kw):
    return Activity(title=title, time_slot=slot, latitude=lat, longitude=lng, category=category,
                    position=position, duration_minutes=60, is_backup=False, warnings=[], **kw)


def test_reorder_cuts_travel_and_keeps_meals():
    day = ItineraryDay(day_number=1, date=MONDAY, summary="", weather={"isWet": True})
    # A and C are next to each other, B is far away: A, B, C should become A, C, B.
    a = _act("A", "morning", 35.000, 135.700, position=0)
    b = _act("B", "morning", 35.100, 135.900, position=1)
    c = _act("C", "morning", 35.001, 135.701, position=2, is_indoor=False)
    lunch = _act("Lunch", "afternoon", 35.05, 135.8, category="food", position=3)
    day.activities.extend([a, b, c, lunch])

    def travel(d):
        return sum(x.travel_minutes_from_previous or 0 for x in d.activities)

    schedule_day(day, reorder=False)
    original = travel(day)
    schedule_day(day, reorder=True)
    ordered = [x.title for x in sorted(day.activities, key=lambda x: x.position)]
    assert travel(day) < original
    assert ordered[-1] == "Lunch"  # meals keep their place
    assert abs(ordered.index("A") - ordered.index("C")) == 1  # neighbours stay together
    assert c.travel_mode == "walk" or a.travel_mode == "walk"
    assert any(x.travel_mode == "drive" for x in day.activities)  # the far stop needs a ride
    assert lunch.start_time.hour >= 13
    assert any("Rain" in w for w in c.warnings)
    first = min(day.activities, key=lambda x: x.position)
    assert first.travel_minutes_from_previous is None  # nothing before the first stop


def test_optimizing_never_makes_a_day_worse():
    import random

    random.seed(7)
    for _ in range(200):
        acts = [
            _act(f"S{i}", slot, 35 + random.random() / 20, 135.7 + random.random() / 20,
                 category="food" if i in (2, 5) else "sightseeing", position=i)
            for i, slot in enumerate(["morning", "morning", "afternoon", "afternoon", "afternoon", "evening", "evening"])
        ]
        day = ItineraryDay(day_number=1, date=MONDAY, summary="", weather=None)
        day.activities.extend(acts)
        schedule_day(day, reorder=False)
        before = sum(x.travel_minutes_from_previous or 0 for x in day.activities)
        schedule_day(day, reorder=True)
        after = sum(x.travel_minutes_from_previous or 0 for x in day.activities)
        assert after <= before
