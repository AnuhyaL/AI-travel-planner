"""Budget planner (Phase 7): estimates vs actual spending for a trip.

Three clearly separate kinds of numbers:
- budget:    what the traveler wants to spend (their input)
- estimated: Claude's estimate from the last generated plan (labelled as an estimate)
- actual:    expenses the traveler logged (real money spent)
"""

import uuid
from collections import defaultdict
from datetime import date, timedelta

from sqlalchemy.orm import Session

from app.core.constants import BUDGET_CATEGORIES
from app.models import Trip, User
from app.services import trip_service

CATEGORIES = ["accommodation", "food", "transport", "activities", "misc"]
assert set(CATEGORIES) == BUDGET_CATEGORIES


def _money(value) -> float:
    return round(float(value or 0), 2)


def summarize(trip: Trip, today: date | None = None) -> dict:
    today = today or date.today()
    total = _money(trip.budget)
    days = (trip.end_date - trip.start_date).days + 1
    nights = max(0, days - 1)

    estimate = (trip.plan_notes or {}).get("budgetEstimate")
    estimated = None
    if estimate:
        by_cat = {c: _money(estimate.get(c)) for c in CATEGORIES}
        estimated = {
            "source": "claude",
            "byCategory": by_cat,
            "total": _money(sum(by_cat.values())),
            "assumptions": estimate.get("assumptions", []),
        }

    plan_food = plan_other = 0.0
    for day in trip.days:
        for act in day.activities:
            if act.is_backup or act.estimated_cost is None:
                continue
            if act.category == "food":
                plan_food += float(act.estimated_cost)
            else:
                plan_other += float(act.estimated_cost)

    actual_by_cat = {c: 0.0 for c in CATEGORIES}
    by_day: dict[str, float] = defaultdict(float)
    for e in trip.expenses:
        actual_by_cat[e.category] = actual_by_cat.get(e.category, 0.0) + float(e.amount)
        by_day[e.spent_on.isoformat()] += float(e.amount)
    actual_total = _money(sum(actual_by_cat.values()))
    remaining = _money(total - actual_total)

    days_left = None
    if trip.start_date <= today <= trip.end_date:
        days_left = (trip.end_date - today).days + 1
    elif today < trip.start_date:
        days_left = days

    alerts: list[str] = []
    if estimated and estimated["total"] > total:
        alerts.append(
            f"The estimated cost ({estimated['total']:,.2f} {trip.currency}) is above your budget "
            f"by {estimated['total'] - total:,.2f} {trip.currency}."
        )
    if actual_total > total:
        alerts.append(f"You've spent {actual_total - total:,.2f} {trip.currency} more than your budget.")
    elif total and actual_total >= 0.9 * total:
        alerts.append("You've used over 90% of your budget.")
    if estimated:
        for cat in CATEGORIES:
            planned = estimated["byCategory"][cat]
            spent = actual_by_cat[cat]
            if planned > 0 and spent > planned * 1.1:
                alerts.append(f"{cat.capitalize()} spending is {spent / planned:.0%} of its estimate.")

    timeline = []
    for i in range(days):
        d = trip.start_date + timedelta(days=i)
        timeline.append({"date": d.isoformat(), "amount": _money(by_day.get(d.isoformat(), 0))})
    outside = _money(sum(v for k, v in by_day.items() if not (trip.start_date.isoformat() <= k <= trip.end_date.isoformat())))

    return {
        "currency": trip.currency,
        "budget": total,
        "travelers": trip.travelers,
        "days": days,
        "nights": nights,
        "estimated": estimated,
        "itineraryCosts": {"food": _money(plan_food), "activities": _money(plan_other), "total": _money(plan_food + plan_other)},
        "actual": {
            "byCategory": {c: _money(v) for c, v in actual_by_cat.items()},
            "total": actual_total,
            "byDay": timeline,
            "outsideTripDates": outside,
        },
        "remaining": remaining,
        "percentUsed": round(actual_total / total * 100, 1) if total else 0,
        "daysLeft": days_left,
        "dailyAllowance": _money(remaining / days_left) if days_left else None,
        "alerts": alerts,
    }


def trip_budget(db: Session, user: User, trip_id: uuid.UUID) -> dict:
    return summarize(trip_service.get_trip_detail(db, user, trip_id))
