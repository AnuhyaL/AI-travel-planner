"""Turns a day's activities into a realistic timeline (Phase 8 optimization).

- Orders activities morning -> afternoon -> evening.
- Optionally reorders stops inside each part of the day to cut travel time
  (meals keep their place so lunch stays at lunchtime).
- Fills in travel time from the previous stop and a start time for each stop.
- Checks Google opening hours and warns instead of silently planning a visit
  to a closed place. Flags outdoor plans on days with rain in the forecast.
"""

import itertools
import math
from datetime import date, time

from app.models import Activity, ItineraryDay
from app.services.routes_service import Leg, travel_matrix

SLOT_ORDER = ["morning", "afternoon", "evening"]
SLOT_START_MINUTES = {"morning": 9 * 60, "afternoon": 13 * 60, "evening": 18 * 60}
DEFAULT_DURATION = 90
MAX_PERMUTE = 7
MAX_COMBINATIONS = 20000
DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
WEEK = 7 * 1440


def _slot_index(activity: Activity) -> int:
    return SLOT_ORDER.index(activity.time_slot) if activity.time_slot in SLOT_ORDER else 1


def _point(activity: Activity) -> tuple[float, float] | None:
    if activity.latitude is None or activity.longitude is None:
        return None
    return (activity.latitude, activity.longitude)


def _hhmm(minutes: int) -> str:
    minutes %= 1440
    return f"{minutes // 60:02d}:{minutes % 60:02d}"


def opening_status(periods: list[dict], day: date, start: int, duration: int) -> str | None:
    """None if fine or unknown; otherwise a short warning about opening hours."""
    if not periods:
        return None
    intervals: list[tuple[int, int]] = []
    for p in periods:
        o = p.get("open") or {}
        c = p.get("close")
        if "day" not in o:
            continue
        open_w = o["day"] * 1440 + o.get("hour", 0) * 60 + o.get("minute", 0)
        if not c:  # open 24 hours
            return None
        close_w = c.get("day", o["day"]) * 1440 + c.get("hour", 0) * 60 + c.get("minute", 0)
        if close_w <= open_w:
            close_w += WEEK
        intervals.append((open_w, close_w))
    if not intervals:
        return None

    google_day = (day.weekday() + 1) % 7  # Google counts from Sunday = 0
    visit_start = google_day * 1440 + start
    for shift in (0, WEEK, -WEEK):
        for open_w, close_w in intervals:
            if open_w <= visit_start + shift < close_w:
                close_at = close_w - shift
                if visit_start + min(duration, 60) > close_at:
                    return f"Closes at {_hhmm(close_at)}, soon after you arrive. Check the hours."
                return None
    return f"May be closed at {_hhmm(start)} on {DAY_NAMES[day.weekday()]}. Check the hours."


def _chain_cost(order: list[Activity], legs, index_of) -> float:
    """Total travel minutes along the day in this order (stops without coordinates are skipped)."""
    total, prev = 0.0, None
    for a in order:
        p = _point(a)
        if p is not None and prev is not None:
            total += legs[index_of[prev]][index_of[p]].minutes
        if p is not None:
            prev = p
    return total


def _slot_orders(items: list[Activity]) -> list[list[Activity]]:
    """Every order of one part of the day; meals keep their positions."""
    fixed = {i: a for i, a in enumerate(items) if a.category == "food"}
    movable = [a for a in items if a.category != "food"]
    if len(movable) < 2 or len(movable) > MAX_PERMUTE:
        return [items]
    orders = []
    for perm in itertools.permutations(movable):
        it = iter(perm)
        orders.append([fixed[i] if i in fixed else next(it) for i in range(len(items))])
    return orders


def _optimize(main: list[Activity], legs, index_of) -> list[Activity]:
    """Cheapest whole-day order that keeps morning/afternoon/evening and meal positions.

    The day is optimized as one chain (including the hop from the last morning stop
    to the first afternoon stop), and the original order is kept unless a new
    order is strictly faster, so optimizing never makes a day worse.
    """
    groups = [[a for a in main if (a.time_slot if a.time_slot in SLOT_ORDER else "other") == slot] for slot in SLOT_ORDER + ["other"]]
    options = [_slot_orders(g) for g in groups]
    best, best_cost = main, _chain_cost(main, legs, index_of)
    if math.prod(len(o) for o in options) <= MAX_COMBINATIONS:
        candidates = ([a for group in choice for a in group] for choice in itertools.product(*options))
    else:  # very long day: optimize each part in turn, starting from where the last part ended
        chosen: list[Activity] = []
        for group_options in options:
            chosen += min(group_options, key=lambda g: _chain_cost(chosen + g, legs, index_of))
        candidates = iter([chosen])
    for candidate in candidates:
        cost = _chain_cost(candidate, legs, index_of)
        if cost < best_cost - 0.5:
            best, best_cost = candidate, cost
    return best


def schedule_day(day: ItineraryDay, reorder: bool = False) -> None:
    activities = list(day.activities)
    main = sorted((a for a in activities if not a.is_backup), key=lambda a: (_slot_index(a), a.position))
    backups = sorted((a for a in activities if a.is_backup), key=lambda a: a.position)

    points = list(dict.fromkeys(p for p in (_point(a) for a in main) if p is not None))
    legs: list[list[Leg]] = travel_matrix(points) if len(points) > 1 else [[]]
    index_of = {p: i for i, p in enumerate(points)}

    if reorder and len(points) > 2:
        main = _optimize(main, legs, index_of)

    wet = bool(day.weather and day.weather.get("isWet"))
    clock = SLOT_START_MINUTES["morning"]
    prev_point = None
    for position, act in enumerate(main):
        act.position = position
        point = _point(act)
        warnings: list[str] = []

        if position == 0 or point is None or prev_point is None:
            act.travel_minutes_from_previous = None
            act.travel_mode = ""
            act.travel_is_estimate = True
            travel = 0
        else:
            leg = legs[index_of[prev_point]][index_of[point]]
            act.travel_minutes_from_previous = leg.minutes
            act.travel_mode = leg.mode
            act.travel_is_estimate = leg.is_estimate
            travel = leg.minutes

        duration = act.duration_minutes or DEFAULT_DURATION
        slot_start = SLOT_START_MINUTES.get(act.time_slot, clock)
        start = max(clock + travel, slot_start)
        start = -(-start // 5) * 5  # round up to the next 5 minutes, like a real timetable
        act.start_time = time(hour=min(start // 60, 23), minute=start % 60 if start < 24 * 60 else 59)
        clock = start + duration

        details = act.place_details or {}
        hours_warning = opening_status(details.get("periods") or [], day.date, start, duration)
        if hours_warning:
            warnings.append(hours_warning)
        if wet and act.is_indoor is False:
            warnings.append("Rain is forecast. Consider swapping in an indoor backup.")
        if start >= 23 * 60:
            warnings.append("This runs very late. Consider moving it to another day.")
        act.warnings = warnings
        if point is not None:
            prev_point = point

    for offset, act in enumerate(backups):
        act.position = len(main) + offset
        act.travel_minutes_from_previous = None
        act.travel_mode = ""
        act.travel_is_estimate = True
        act.start_time = None
        act.warnings = []
