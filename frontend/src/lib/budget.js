// Budget estimation used by the Budget dashboard and trip pages.
//
// These are ESTIMATES: a sensible split of the user's own total budget based on
// travel style. They are not prices. Real prices (from APIs) and actual expenses
// (entered by the user) are always shown separately. Once an itinerary exists,
// pages prefer Claude's estimate from the backend budget service (/api/trips/:id/budget).

import { tripDayCount, tripNightCount } from "./dates.js";

// Colors validated for color-blind separation (see dataviz palette check).
export const BUDGET_CATEGORIES = [
  { key: "accommodation", label: "Accommodation", color: "#3b75b8" },
  { key: "food", label: "Food & dining", color: "#e0703a" },
  { key: "transport", label: "Transportation", color: "#1fa386" },
  { key: "activities", label: "Activities", color: "#e5a823" },
  { key: "misc", label: "Miscellaneous", color: "#c4609a" },
];

const BASE_SPLIT = { accommodation: 40, food: 25, transport: 15, activities: 15, misc: 5 };

// Percentage-point adjustments per style; averaged when several styles are chosen.
const STYLE_ADJUSTMENTS = {
  relaxed: { accommodation: 5, activities: -5 },
  adventurous: { activities: 10, accommodation: -5, food: -5 },
  food: { food: 12, accommodation: -6, activities: -6 },
  historical: { activities: 5, misc: -2, food: -3 },
  cultural: { activities: 5, food: -2, misc: -3 },
  nature: { transport: 5, activities: 3, accommodation: -8 },
  luxury: { accommodation: 12, food: 5, transport: -7, activities: -5, misc: -5 },
  budget: { accommodation: -10, food: -3, transport: 3, activities: 8, misc: 2 },
};

const MIN_PERCENT = 3;

export function estimateAllocation(trip) {
  const split = { ...BASE_SPLIT };
  const styles = (trip.travelStyles ?? []).filter((s) => STYLE_ADJUSTMENTS[s]);

  for (const style of styles) {
    for (const [key, delta] of Object.entries(STYLE_ADJUSTMENTS[style])) {
      split[key] += delta / styles.length;
    }
  }
  // A day trip needs no accommodation.
  if (tripNightCount(trip.startDate, trip.endDate) === 0) split.accommodation = 0;

  for (const key of Object.keys(split)) {
    if (key !== "accommodation" || split.accommodation > 0) {
      split[key] = Math.max(MIN_PERCENT, split[key]);
    }
  }
  const totalPercent = Object.values(split).reduce((a, b) => a + b, 0);
  const total = Math.max(0, Number(trip.budget) || 0);

  // Round amounts down, then hand leftover units to the largest categories,
  // so the parts always add up exactly to the total budget.
  const rows = BUDGET_CATEGORIES.map((cat) => {
    const percent = (split[cat.key] / totalPercent) * 100;
    const exact = (total * percent) / 100;
    return { ...cat, percent, amount: Math.floor(exact), remainder: exact - Math.floor(exact) };
  });
  let leftover = Math.round(total - rows.reduce((sum, r) => sum + r.amount, 0));
  [...rows]
    .sort((a, b) => b.remainder - a.remainder)
    .forEach((row) => {
      if (leftover > 0) {
        row.amount += 1;
        leftover -= 1;
      }
    });

  return rows.map(({ remainder: _unused, ...row }) => row);
}

export function summarizeExpenses(expenses = []) {
  const byCategory = Object.fromEntries(BUDGET_CATEGORIES.map((c) => [c.key, 0]));
  for (const e of expenses) {
    if (byCategory[e.category] !== undefined) byCategory[e.category] += Number(e.amount) || 0;
  }
  const total = Object.values(byCategory).reduce((a, b) => a + b, 0);
  return { byCategory, total };
}

export function perPersonPerDay(trip) {
  const days = tripDayCount(trip.startDate, trip.endDate);
  const people = Math.max(1, Number(trip.travelers) || 1);
  return days > 0 ? (Number(trip.budget) || 0) / days / people : 0;
}

/** Days, nights and budget per person per day, shown while filling in the trip form. */
export function budgetHint(trip) {
  const days = tripDayCount(trip.startDate, trip.endDate);
  if (!days || !trip.budget || !trip.travelers) return null;
  return {
    days,
    nights: tripNightCount(trip.startDate, trip.endDate),
    perPersonPerDay: perPersonPerDay(trip),
  };
}
