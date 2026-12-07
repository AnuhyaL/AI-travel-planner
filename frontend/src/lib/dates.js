// All trip dates are stored as "YYYY-MM-DD" strings (same format the API will use).
// We parse them as LOCAL dates so they never shift by a day because of time zones.

const DAY_MS = 24 * 60 * 60 * 1000;

export function parseISODate(iso) {
  const [y, m, d] = String(iso).split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function toISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function todayISO() {
  return toISODate(new Date());
}

export function addDays(iso, days) {
  const date = parseISODate(iso);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

/** Whole days from a to b (b - a). Rounding absorbs daylight-saving hour shifts. */
export function diffInDays(aISO, bISO) {
  return Math.round((parseISODate(bISO) - parseISODate(aISO)) / DAY_MS);
}

/** Number of calendar days in a trip, counting both start and end day. */
export function tripDayCount(startISO, endISO) {
  return diffInDays(startISO, endISO) + 1;
}

/** Nights of accommodation needed (a same-day trip needs 0). */
export function tripNightCount(startISO, endISO) {
  return Math.max(0, diffInDays(startISO, endISO));
}

/** ["2027-03-12", "2027-03-13", ...] for every day of the trip. */
export function listTripDates(startISO, endISO) {
  const count = tripDayCount(startISO, endISO);
  return Array.from({ length: Math.max(0, count) }, (_, i) => addDays(startISO, i));
}

export function formatDate(iso, options = { day: "numeric", month: "short", year: "numeric" }) {
  return new Intl.DateTimeFormat(undefined, options).format(parseISODate(iso));
}

export function formatDateRange(startISO, endISO) {
  const start = parseISODate(startISO);
  const end = parseISODate(endISO);
  const sameYear = start.getFullYear() === end.getFullYear();
  const startText = new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  }).format(start);
  return `${startText} - ${formatDate(endISO)}`;
}

/** "upcoming" | "ongoing" | "past" relative to today. */
export function getTripTiming(startISO, endISO) {
  const today = todayISO();
  if (endISO < today) return "past";
  if (startISO > today) return "upcoming";
  return "ongoing";
}

export function daysUntil(iso) {
  return diffInDays(todayISO(), iso);
}
