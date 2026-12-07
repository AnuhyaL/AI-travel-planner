// Small helpers for showing itinerary data.

export const SLOT_LABELS = { morning: "Morning", afternoon: "Afternoon", evening: "Evening" };

export const PACE_OPTIONS = [
  { value: "relaxed", label: "Relaxed", hint: "2-3 stops a day" },
  { value: "balanced", label: "Balanced", hint: "3-4 stops a day" },
  { value: "packed", label: "Packed", hint: "4-6 stops a day" },
];

/** "09:30:00" -> "09:30" */
export function formatClock(value) {
  return value ? value.slice(0, 5) : "";
}

export function formatDuration(minutes) {
  if (!minutes) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Google's opening-hours line for the weekday of `isoDate`, e.g. "Monday: 9:00 AM - 5:00 PM". */
export function hoursForDate(weekdayHours, isoDate) {
  if (!weekdayHours?.length || !isoDate) return "";
  const [y, m, d] = isoDate.split("-").map(Number);
  const weekday = new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "long" });
  return weekdayHours.find((line) => line.startsWith(weekday)) ?? "";
}

/** Link that opens a place in Google Maps (no API key needed). */
export function mapsLink(activity) {
  if (activity.placeDetails?.mapsUrl) return activity.placeDetails.mapsUrl;
  const params = new URLSearchParams({ api: "1" });
  if (activity.latitude != null && activity.longitude != null) {
    params.set("query", `${activity.latitude},${activity.longitude}`);
    if (activity.googlePlaceId) params.set("query_place_id", activity.googlePlaceId);
  } else {
    params.set("query", activity.placeName || activity.title);
  }
  return `https://www.google.com/maps/search/?${params}`;
}

export function mainActivities(day) {
  return (day?.activities ?? []).filter((a) => !a.isBackup);
}

export function backupActivities(day) {
  return (day?.activities ?? []).filter((a) => a.isBackup);
}
