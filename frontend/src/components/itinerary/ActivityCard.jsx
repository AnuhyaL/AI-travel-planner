import {
  AlertTriangle,
  BadgeCheck,
  Car,
  Clock,
  CloudRain,
  ExternalLink,
  Footprints,
  HelpCircle,
  Star,
  Wallet,
} from "lucide-react";
import { formatCurrency } from "../../lib/format.js";
import { formatClock, formatDuration, hoursForDate, mapsLink } from "../../lib/itinerary.js";

export function TravelLeg({ activity }) {
  if (activity.travelMinutesFromPrevious == null) return null;
  const Icon = activity.travelMode === "walk" ? Footprints : Car;
  const verb = activity.travelMode === "walk" ? "walk" : "by car or taxi";
  return (
    <p className="flex items-center gap-2 py-2 pl-[4.25rem] text-xs text-navy-muted">
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {activity.travelMinutesFromPrevious} min {verb}
      <span className="rounded-full bg-cream-dark px-2 py-0.5 text-[10px] font-medium">
        {activity.travelIsEstimate ? "Estimate" : "Google Routes"}
      </span>
    </p>
  );
}

function SourceBadge({ activity }) {
  if (activity.verified) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-sage-light px-2 py-0.5 text-[11px] font-medium text-sage-dark">
        <BadgeCheck className="h-3 w-3" aria-hidden="true" /> Google Places
      </span>
    );
  }
  if (activity.placeName) {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full bg-[#fbf0d9] px-2 py-0.5 text-[11px] font-medium text-[#8a5a00]"
        title="Suggested from general knowledge. Check it exists and is open before you go."
      >
        <HelpCircle className="h-3 w-3" aria-hidden="true" /> Unverified
      </span>
    );
  }
  return null;
}

export default function ActivityCard({ activity, date, currency, children }) {
  const details = activity.placeDetails ?? {};
  const hours = hoursForDate(details.weekdayHours, date);
  return (
    <article className="flex gap-4">
      <div className="w-14 shrink-0 pt-1 text-right">
        <p className="font-display text-base font-semibold tabular-nums">{formatClock(activity.startTime)}</p>
      </div>
      <div className="min-w-0 flex-1 rounded-2xl border border-cream-dark bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h4 className="font-semibold leading-snug">{activity.title}</h4>
          <SourceBadge activity={activity} />
        </div>
        {activity.placeName && (
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-navy-muted">
            {activity.placeName}
            {details.rating != null && (
              <span className="inline-flex items-center gap-0.5">
                <Star className="h-3.5 w-3.5 fill-[#e5a823] text-[#e5a823]" aria-hidden="true" />
                {details.rating}
                {details.ratingCount ? ` (${details.ratingCount.toLocaleString()})` : ""}
              </span>
            )}
            {activity.isIndoor != null && <span>· {activity.isIndoor ? "Indoor" : "Outdoor"}</span>}
          </p>
        )}
        {activity.description && <p className="mt-2 text-sm leading-relaxed">{activity.description}</p>}

        <div className="mt-3 flex flex-wrap gap-2 text-xs text-navy-muted">
          {activity.durationMinutes ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-cream px-2.5 py-1">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" /> {formatDuration(activity.durationMinutes)}
            </span>
          ) : null}
          {activity.estimatedCost != null && (
            <span className="inline-flex items-center gap-1 rounded-full bg-cream px-2.5 py-1" title={activity.costNote || "Estimate"}>
              <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
              {activity.estimatedCost > 0 ? `Est. ${formatCurrency(activity.estimatedCost, currency)}` : "Free (est.)"}
              {activity.costNote ? <span className="hidden sm:inline"> · {activity.costNote}</span> : null}
            </span>
          )}
        </div>

        {hours && <p className="mt-2 text-xs text-navy-muted">Hours (Google): {hours.split(": ").slice(1).join(": ")}</p>}

        {activity.warnings?.length > 0 && (
          <ul className="mt-3 space-y-1">
            {activity.warnings.map((w) => (
              <li key={w} className="flex items-start gap-1.5 text-xs font-medium text-terracotta">
                {w.startsWith("Rain") ? (
                  <CloudRain className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                {w}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-3">
          {(activity.placeName || activity.latitude != null) && (
            <a
              href={mapsLink(activity)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-sage-dark hover:underline"
            >
              Open in Google Maps <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
          {children}
        </div>
      </div>
    </article>
  );
}
