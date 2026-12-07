import { Link } from "react-router-dom";
import { CalendarDays, Copy, Pencil, Trash2, Users, Wallet } from "lucide-react";
import TripCover from "./TripCover.jsx";
import TripTimingBadge from "./TripTimingBadge.jsx";
import { formatDateRange, tripDayCount } from "../../lib/dates.js";
import { formatCurrency, pluralize } from "../../lib/format.js";
import { TRAVEL_STYLES, labelFor } from "../../data/options.js";

function IconButton({ label, onClick, children, danger = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`rounded-lg p-2 text-navy-muted transition ${
        danger ? "hover:bg-terracotta-light hover:text-terracotta" : "hover:bg-cream-dark hover:text-navy"
      }`}
    >
      {children}
    </button>
  );
}

/** Trip summary card. Action handlers are optional; omit them for a read-only card. */
export default function TripCard({ trip, onEdit, onDuplicate, onDelete }) {
  const days = tripDayCount(trip.startDate, trip.endDate);
  const hasActions = onEdit || onDuplicate || onDelete;

  return (
    <article className="card group flex flex-col overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-lift">
      <Link to={`/app/trips/${trip.id}`} className="block" aria-label={`Open trip to ${trip.destination}`}>
        <TripCover destination={trip.destination} className="h-36">
          <div className="flex h-full flex-col justify-between p-4">
            <TripTimingBadge trip={trip} className="self-start" />
            <h3 className="font-display text-2xl font-semibold text-white drop-shadow-sm">{trip.destination}</h3>
          </div>
        </TripCover>
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <dl className="grid grid-cols-1 gap-2 text-sm text-navy-muted">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
            <dt className="sr-only">Dates</dt>
            <dd>
              {formatDateRange(trip.startDate, trip.endDate)} · {pluralize(days, "day")}
            </dd>
          </div>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-2">
              <Users className="h-4 w-4" aria-hidden="true" />
              <dt className="sr-only">Travelers</dt>
              <dd>{pluralize(trip.travelers, "traveler")}</dd>
            </span>
            <span className="flex items-center gap-2">
              <Wallet className="h-4 w-4" aria-hidden="true" />
              <dt className="sr-only">Budget</dt>
              <dd>{formatCurrency(trip.budget, trip.currency)}</dd>
            </span>
          </div>
        </dl>

        <ul className="mb-5 mt-4 flex flex-wrap gap-1.5">
          {trip.travelStyles.slice(0, 3).map((s) => (
            <li key={s} className="rounded-full bg-sage-light px-2.5 py-0.5 text-xs font-medium text-sage-dark">
              {labelFor(TRAVEL_STYLES, s)}
            </li>
          ))}
          {trip.travelStyles.length > 3 && (
            <li className="rounded-full bg-cream-dark px-2.5 py-0.5 text-xs text-navy-muted">
              +{trip.travelStyles.length - 3}
            </li>
          )}
        </ul>

        {hasActions && (
          <div className="mt-auto flex items-center justify-between border-t border-cream-dark pt-3">
            <Link to={`/app/trips/${trip.id}`} className="text-sm font-semibold text-sage-dark hover:underline">
              View plan →
            </Link>
            <div className="flex">
              {onEdit && (
                <IconButton label="Edit trip" onClick={() => onEdit(trip)}>
                  <Pencil className="h-4 w-4" />
                </IconButton>
              )}
              {onDuplicate && (
                <IconButton label="Duplicate trip" onClick={() => onDuplicate(trip)}>
                  <Copy className="h-4 w-4" />
                </IconButton>
              )}
              {onDelete && (
                <IconButton label="Delete trip" onClick={() => onDelete(trip)} danger>
                  <Trash2 className="h-4 w-4" />
                </IconButton>
              )}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
