// Printable itinerary. "Export PDF" opens this page; the browser's
// "Save as PDF" turns it into a file (works for every language and script).

import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Loader2, Printer } from "lucide-react";
import Logo from "../components/ui/Logo.jsx";
import { getTrip } from "../lib/api.js";
import { formatDate, formatDateRange } from "../lib/dates.js";
import { formatCurrency, pluralize } from "../lib/format.js";
import { BUDGET_CATEGORIES } from "../lib/budget.js";
import { SLOT_LABELS, backupActivities, formatClock, formatDuration, hoursForDate, mainActivities } from "../lib/itinerary.js";

export default function PrintTripPage() {
  const { tripId } = useParams();
  const [trip, setTrip] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    getTrip(tripId, { signal: controller.signal })
      .then((t) => {
        setTrip(t);
        document.title = `${t.destination} itinerary | TripWise AI`;
      })
      .catch((err) => err.name !== "AbortError" && setError(err.message));
    return () => controller.abort();
  }, [tripId]);

  if (error) return <p className="p-10 text-terracotta">{error}</p>;
  if (!trip) {
    return (
      <div className="flex min-h-screen items-center justify-center" role="status">
        <Loader2 className="h-6 w-6 animate-spin text-sage" aria-hidden="true" />
      </div>
    );
  }

  const notes = trip.planNotes ?? {};
  const est = notes.budgetEstimate;

  return (
    <div className="min-h-screen bg-white text-navy">
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-cream-dark bg-white/95 px-6 py-3 backdrop-blur print:hidden">
        <p className="text-sm text-navy-muted">Use "Save as PDF" in the print dialog to download.</p>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-navy px-5 text-sm font-medium text-cream"
        >
          <Printer className="h-4 w-4" aria-hidden="true" /> Print or save as PDF
        </button>
      </div>

      <main className="mx-auto max-w-3xl px-6 py-10 print:max-w-none print:px-0 print:py-0">
        <header className="flex items-start justify-between gap-6 border-b border-sand pb-6">
          <div>
            <h1 className="font-display text-4xl font-semibold">{trip.destination}</h1>
            <p className="mt-2 text-sm text-navy-muted">
              {formatDateRange(trip.startDate, trip.endDate)} · {pluralize(trip.days.length, "day")} ·{" "}
              {pluralize(trip.travelers, "traveler")} · Budget {formatCurrency(trip.budget, trip.currency)}
            </p>
          </div>
          <Logo />
        </header>

        {notes.overview && <p className="mt-6 leading-relaxed">{notes.overview}</p>}
        {notes.warnings?.length > 0 && (
          <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-terracotta">
            {notes.warnings.map((w) => <li key={w}>{w}</li>)}
          </ul>
        )}

        {trip.days.map((day) => (
          <section key={day.id} className="mt-10 break-inside-avoid-page">
            <div className="flex items-baseline justify-between gap-4 border-b border-cream-dark pb-2">
              <h2 className="font-display text-2xl font-semibold">
                Day {day.dayNumber} · {formatDate(day.date, { weekday: "long", day: "numeric", month: "long" })}
              </h2>
              {day.weather?.available && (
                <span className="text-sm text-navy-muted">
                  {day.weather.summary}, {Math.round(day.weather.tempMaxC)}° / {Math.round(day.weather.tempMinC)}°C
                </span>
              )}
            </div>
            {day.summary && <p className="mt-2 text-sm text-navy-muted">{day.summary}</p>}
            <table className="mt-4 w-full text-sm">
              <tbody>
                {mainActivities(day).map((a) => {
                  const hours = hoursForDate(a.placeDetails?.weekdayHours, day.date);
                  return (
                    <tr key={a.id} className="break-inside-avoid border-b border-cream-dark align-top">
                      <td className="w-16 py-3 pr-3 font-semibold tabular-nums">{formatClock(a.startTime) || SLOT_LABELS[a.timeSlot]}</td>
                      <td className="py-3">
                        <p className="font-semibold">
                          {a.title}
                          {a.placeName && <span className="font-normal text-navy-muted"> · {a.placeName}</span>}
                          {!a.verified && a.placeName && <span className="text-xs text-[#8a5a00]"> (unverified)</span>}
                        </p>
                        {a.description && <p className="mt-0.5">{a.description}</p>}
                        <p className="mt-1 text-xs text-navy-muted">
                          {[
                            a.durationMinutes && formatDuration(a.durationMinutes),
                            a.estimatedCost != null && `Est. ${formatCurrency(a.estimatedCost, trip.currency)}`,
                            a.travelMinutesFromPrevious != null &&
                              `${a.travelMinutesFromPrevious} min ${a.travelMode === "walk" ? "walk" : "by car"}${a.travelIsEstimate ? " (est.)" : ""}`,
                            hours && `Hours: ${hours.split(": ").slice(1).join(": ")}`,
                            a.placeDetails?.address,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                        {a.warnings?.map((w) => (
                          <p key={w} className="mt-1 text-xs font-medium text-terracotta">{w}</p>
                        ))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {backupActivities(day).length > 0 && (
              <p className="mt-3 text-xs text-navy-muted">
                <span className="font-semibold">Backups:</span>{" "}
                {backupActivities(day).map((b) => b.placeName || b.title).join(", ")}
              </p>
            )}
          </section>
        ))}

        {est && (
          <section className="mt-10 break-inside-avoid">
            <h2 className="font-display text-2xl font-semibold">Budget estimate</h2>
            <p className="text-xs text-navy-muted">Claude's estimate for the whole group. Not actual prices.</p>
            <table className="mt-3 w-full text-sm">
              <tbody>
                {BUDGET_CATEGORIES.map((c) => (
                  <tr key={c.key} className="border-b border-cream-dark">
                    <td className="py-1.5">{c.label}</td>
                    <td className="py-1.5 text-right tabular-nums">{formatCurrency(est[c.key] ?? 0, trip.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {notes.tips?.length > 0 && (
          <section className="mt-10 break-inside-avoid">
            <h2 className="font-display text-2xl font-semibold">Tips</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              {notes.tips.map((t) => <li key={t}>{t}</li>)}
            </ul>
          </section>
        )}

        <footer className="mt-12 border-t border-sand pt-4 text-xs text-navy-muted">
          Places and opening hours from Google Places where marked; weather from Open-Meteo; costs are estimates.
          Always check opening hours before you go.
        </footer>
      </main>
    </div>
  );
}
