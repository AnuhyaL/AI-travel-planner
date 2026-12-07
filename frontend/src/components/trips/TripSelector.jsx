import { ChevronDown } from "lucide-react";
import { formatDateRange } from "../../lib/dates.js";

/** Dropdown to switch which trip a page (Map, Budget, Assistant) is showing. */
export default function TripSelector({ trips, trip, onSelect }) {
  if (trips.length === 0) return null;
  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">Choose a trip</span>
      <select
        value={trip?.id ?? ""}
        onChange={(e) => onSelect(e.target.value)}
        className="h-11 appearance-none rounded-full border border-sand bg-white pl-4 pr-10 text-sm font-medium text-navy shadow-sm outline-none transition hover:border-navy/30 focus:border-sage focus:ring-4 focus:ring-sage/15"
      >
        {trips.map((t) => (
          <option key={t.id} value={t.id}>
            {t.destination} · {formatDateRange(t.startDate, t.endDate)}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3.5 h-4 w-4 text-navy-muted" aria-hidden="true" />
    </label>
  );
}
