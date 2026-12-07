import { daysUntil, getTripTiming } from "../../lib/dates.js";

export default function TripTimingBadge({ trip, className = "" }) {
  const timing = getTripTiming(trip.startDate, trip.endDate);
  const days = daysUntil(trip.startDate);

  const config = {
    upcoming: {
      text: days === 1 ? "Tomorrow" : `In ${days} days`,
      style: "bg-white/90 text-navy",
    },
    ongoing: { text: "Happening now", style: "bg-sage text-white" },
    past: { text: "Completed", style: "bg-navy/70 text-cream" },
  }[timing];

  return (
    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold backdrop-blur ${config.style} ${className}`}>
      {config.text}
    </span>
  );
}
