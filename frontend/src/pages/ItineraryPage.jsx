import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CloudSun,
  Copy,
  FileDown,
  Lightbulb,
  Loader2,
  Pencil,
  RefreshCw,
  Route,
  SearchX,
  ServerCrash,
  Trash2,
  Users,
  Wallet,
} from "lucide-react";
import Button from "../components/ui/Button.jsx";
import ConfirmDialog from "../components/ui/ConfirmDialog.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import TripCover from "../components/trips/TripCover.jsx";
import TripTimingBadge from "../components/trips/TripTimingBadge.jsx";
import DayPlan from "../components/itinerary/DayPlan.jsx";
import GeneratePanel from "../components/itinerary/GeneratePanel.jsx";
import WeatherBadge from "../components/itinerary/WeatherBadge.jsx";
import { useTrips } from "../context/TripsContext.jsx";
import { useTripDetail } from "../hooks/useTripDetail.js";
import { ACCOMMODATION_OPTIONS, TRAVEL_STYLES, labelFor } from "../data/options.js";
import { BUDGET_CATEGORIES, estimateAllocation } from "../lib/budget.js";
import { formatDate, formatDateRange, listTripDates } from "../lib/dates.js";
import { formatCurrency, pluralize } from "../lib/format.js";
import * as api from "../lib/api.js";

function DetailList({ title, items, empty = "None" }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wider text-navy-muted">{title}</dt>
      <dd className="mt-1.5 flex flex-wrap gap-1.5">
        {items.length ? (
          items.map((i) => (
            <span key={i} className="rounded-full bg-cream-dark px-2.5 py-0.5 text-xs">
              {i}
            </span>
          ))
        ) : (
          <span className="text-sm text-navy-muted">{empty}</span>
        )}
      </dd>
    </div>
  );
}

/** Claude's estimate when a plan exists, otherwise the simple style-based split. */
function budgetRows(trip) {
  const est = trip.planNotes?.budgetEstimate;
  if (!est) return { rows: estimateAllocation(trip), source: "style" };
  return {
    rows: BUDGET_CATEGORIES.map((c) => ({ ...c, amount: est[c.key] ?? 0 })),
    source: "claude",
  };
}

function useForecast(tripId, needed) {
  const [forecast, setForecast] = useState({ days: null, error: "" });
  useEffect(() => {
    if (!needed) return undefined;
    const controller = new AbortController();
    api
      .getTripWeather(tripId, { signal: controller.signal })
      .then((data) => setForecast({ days: data.days, error: "" }))
      .catch((err) => err.name !== "AbortError" && setForecast({ days: null, error: err.message }));
    return () => controller.abort();
  }, [tripId, needed]);
  return forecast;
}

export default function ItineraryPage() {
  const { tripId } = useParams();
  const { deleteTrip, duplicateTrip } = useTrips();
  const { trip, status, error, apply, reload } = useTripDetail(tripId);
  const navigate = useNavigate();
  const [dayIndex, setDayIndex] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState("");
  const [actionError, setActionError] = useState("");
  const [showRegenerate, setShowRegenerate] = useState(false);

  const hasPlan = Boolean(trip?.days?.length);
  // Before a plan exists, the sidebar still shows the forecast.
  const forecast = useForecast(tripId, status === "ready" && !hasPlan);

  const runAction = async (name, action) => {
    setBusy(name);
    setActionError("");
    try {
      await action();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy("");
    }
  };

  if (status === "loading") {
    return (
      <div className="flex min-h-[50vh] items-center justify-center" role="status">
        <Loader2 className="h-6 w-6 animate-spin text-sage" aria-hidden="true" />
        <span className="sr-only">Loading trip</span>
      </div>
    );
  }
  if (status === "missing") {
    return (
      <EmptyState
        icon={SearchX}
        title="Trip not found"
        description="This trip doesn't exist or was deleted."
        action={<Button to="/app/trips">Back to saved trips</Button>}
      />
    );
  }
  if (status === "error") {
    return (
      <EmptyState
        icon={ServerCrash}
        title="Couldn't load this trip"
        description={error?.message}
        action={<Button onClick={reload}>Try again</Button>}
      />
    );
  }

  const dates = listTripDates(trip.startDate, trip.endDate);
  const safeIndex = Math.min(dayIndex, Math.max(0, (trip.days?.length ?? 1) - 1));
  const { rows: budget, source: budgetSource } = budgetRows(trip);
  const notes = trip.planNotes ?? {};
  const weatherDays = hasPlan ? trip.days.map((d) => d.weather).filter(Boolean) : forecast.days ?? [];

  const generate = async (body) => {
    const updated = await api.generateItinerary(trip.id, body);
    apply(updated);
    setDayIndex(0);
    setShowRegenerate(false);
  };
  const regenerateDay = async (dayNumber, instructions) => {
    setActionError("");
    try {
      apply(await api.regenerateDay(trip.id, dayNumber, { instructions }));
    } catch (err) {
      setActionError(err.message);
    }
  };
  const swap = async (dayNumber, activityId, backupId) => {
    setActionError("");
    try {
      apply(await api.swapBackup(trip.id, dayNumber, { activityId, backupId }));
    } catch (err) {
      setActionError(err.message);
    }
  };

  return (
    <div className="space-y-8">
      <Link to="/app/trips" className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-muted hover:text-navy">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Saved trips
      </Link>

      <TripCover destination={trip.destination} className="rounded-card shadow-card">
        <div className="flex flex-col gap-6 p-7 text-white sm:p-10 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <TripTimingBadge trip={trip} />
            <h1 className="mt-5 text-4xl font-semibold sm:text-5xl">{trip.destination}</h1>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/85">
              <span className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4" aria-hidden="true" />
                {formatDateRange(trip.startDate, trip.endDate)} · {pluralize(dates.length, "day")}
              </span>
              <span className="flex items-center gap-2">
                <Users className="h-4 w-4" aria-hidden="true" />
                {pluralize(trip.travelers, "traveler")}
              </span>
              <span className="flex items-center gap-2">
                <Wallet className="h-4 w-4" aria-hidden="true" />
                {formatCurrency(trip.budget, trip.currency)} total
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="light" size="sm" to={`/app/trips/${trip.id}/edit`}>
              <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
            </Button>
            <Button
              variant="light"
              size="sm"
              loading={busy === "duplicate"}
              disabled={Boolean(busy)}
              onClick={() =>
                runAction("duplicate", async () => {
                  const copy = await duplicateTrip(trip.id);
                  navigate(`/app/trips/${copy.id}`);
                })
              }
            >
              <Copy className="h-4 w-4" aria-hidden="true" /> Duplicate
            </Button>
            {hasPlan && (
              <Button variant="light" size="sm" to={`/print/trips/${trip.id}`} target="_blank" rel="noreferrer">
                <FileDown className="h-4 w-4" aria-hidden="true" /> Export PDF
              </Button>
            )}
            <Button
              variant="light"
              size="sm"
              loading={busy === "delete"}
              disabled={Boolean(busy)}
              onClick={() => setConfirmDelete(true)}
              className="text-terracotta"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete
            </Button>
          </div>
        </div>
      </TripCover>

      {actionError && (
        <p role="alert" className="rounded-xl bg-terracotta-light px-4 py-3 text-sm text-terracotta">
          {actionError}
        </p>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <section aria-labelledby="plan-heading" className="min-w-0 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="plan-heading" className="text-2xl font-semibold">Day-by-day plan</h2>
            {hasPlan && (
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  loading={busy === "optimize"}
                  disabled={Boolean(busy)}
                  onClick={() => runAction("optimize", async () => apply(await api.optimizeTrip(trip.id)))}
                  title="Reorder stops to cut travel time"
                >
                  <Route className="h-4 w-4" aria-hidden="true" /> Optimize routes
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={busy === "weather"}
                  disabled={Boolean(busy)}
                  onClick={() => runAction("weather", async () => apply(await api.refreshWeather(trip.id)))}
                >
                  <CloudSun className="h-4 w-4" aria-hidden="true" /> Refresh weather
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setShowRegenerate((v) => !v)}>
                  <RefreshCw className="h-4 w-4" aria-hidden="true" /> Regenerate
                </Button>
              </div>
            )}
          </div>

          {(!hasPlan || showRegenerate) && (
            <GeneratePanel
              dayCount={dates.length}
              hasPlan={hasPlan}
              defaultPace={notes.pace ?? "balanced"}
              onGenerate={generate}
            />
          )}

          {hasPlan && (
            <>
              {notes.overview && (
                <div className="card space-y-4 p-6">
                  <p className="leading-relaxed">{notes.overview}</p>
                  {notes.warnings?.length > 0 && (
                    <ul className="space-y-1.5">
                      {notes.warnings.map((w) => (
                        <li key={w} className="flex items-start gap-2 text-sm text-terracotta">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {w}
                        </li>
                      ))}
                    </ul>
                  )}
                  {notes.placesSource === "none" && (
                    <p className="rounded-xl bg-[#fbf0d9] px-4 py-3 text-sm text-[#8a5a00]">
                      Planned without Google Places, so place names are unverified suggestions. Add a Google Maps
                      server key to plan with real, checked places.
                    </p>
                  )}
                </div>
              )}

              <div role="tablist" aria-label="Trip days" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
                {trip.days.map((day, i) => (
                  <button
                    key={day.id}
                    role="tab"
                    type="button"
                    aria-selected={i === safeIndex}
                    onClick={() => setDayIndex(i)}
                    className={`flex min-w-20 shrink-0 flex-col items-center rounded-2xl border px-4 py-2.5 transition ${
                      i === safeIndex ? "border-navy bg-navy text-cream" : "border-sand bg-white text-navy hover:border-navy/40"
                    }`}
                  >
                    <span className="text-xs opacity-75">Day {day.dayNumber}</span>
                    <span className="text-sm font-semibold">{formatDate(day.date, { day: "numeric", month: "short" })}</span>
                    {day.weather?.available && day.weather.isWet && (
                      <span className="mt-0.5 text-[10px] opacity-80">Rain likely</span>
                    )}
                  </button>
                ))}
              </div>

              <DayPlan
                key={trip.days[safeIndex].id}
                day={trip.days[safeIndex]}
                currency={trip.currency}
                onRegenerate={regenerateDay}
                onSwap={swap}
              />

              {notes.tips?.length > 0 && (
                <div className="card p-6">
                  <h3 className="flex items-center gap-2 text-lg font-semibold">
                    <Lightbulb className="h-5 w-5 text-[#e5a823]" aria-hidden="true" /> Tips
                  </h3>
                  <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm">
                    {notes.tips.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </section>

        <aside className="space-y-5">
          <div className="card p-6">
            <h2 className="text-lg font-semibold">Trip preferences</h2>
            <dl className="mt-4 space-y-4">
              <DetailList title="Travel style" items={trip.travelStyles.map((s) => labelFor(TRAVEL_STYLES, s))} />
              <DetailList title="Activities" items={trip.activities} empty="No preference" />
              <DetailList title="Avoid" items={trip.avoid} />
              <DetailList title="Dietary" items={trip.dietary} />
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-navy-muted">Accommodation</dt>
                <dd className="mt-1 text-sm">{labelFor(ACCOMMODATION_OPTIONS, trip.accommodation)}</dd>
              </div>
              {trip.notes && (
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wider text-navy-muted">Notes</dt>
                  <dd className="mt-1 text-sm">{trip.notes}</dd>
                </div>
              )}
            </dl>
          </div>

          <div className="card p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Budget estimate</h2>
              <span className="rounded-full bg-cream-dark px-2 py-0.5 text-[11px] font-medium text-navy-muted">
                {budgetSource === "claude" ? "Claude's estimate" : "Style-based split"}
              </span>
            </div>
            <ul className="mt-4 space-y-2.5">
              {budget.map((c) => (
                <li key={c.key} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.color }} aria-hidden="true" />
                    {c.label}
                  </span>
                  <span className="font-medium tabular-nums">{formatCurrency(c.amount, trip.currency)}</span>
                </li>
              ))}
            </ul>
            {budgetSource === "claude" && notes.budgetEstimate?.assumptions?.length > 0 && (
              <p className="mt-3 text-xs text-navy-muted">{notes.budgetEstimate.assumptions.map((a) => (/[.!?]$/.test(a) ? a : `${a}.`)).join(" ")}</p>
            )}
            <Link to={`/app/budget?trip=${trip.id}`} className="mt-5 inline-block text-sm font-semibold text-sage-dark hover:underline">
              Open budget dashboard →
            </Link>
          </div>

          <div className="card p-6">
            <div className="flex items-center gap-2">
              <CloudSun className="h-5 w-5 text-sage" aria-hidden="true" />
              <h2 className="text-lg font-semibold">Weather</h2>
            </div>
            {forecast.error && !hasPlan ? (
              <p className="mt-3 text-sm text-terracotta">{forecast.error}</p>
            ) : weatherDays.length === 0 ? (
              <p className="mt-3 text-sm text-navy-muted">Loading the forecast...</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {weatherDays.map((w) => (
                  <li key={w.date} className="flex items-center justify-between gap-2 text-sm">
                    <span className="text-navy-muted">{formatDate(w.date, { weekday: "short", day: "numeric", month: "short" })}</span>
                    <WeatherBadge weather={w} compact />
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-4 text-xs text-navy-muted">
              Forecasts from Open-Meteo cover the next 16 days. Later dates show no forecast until it exists; we never
              guess.
            </p>
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title={`Delete ${trip.destination}?`}
        description="This removes the trip, its plan and any expenses you've logged. This can't be undone."
        confirmLabel="Delete trip"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          runAction("delete", async () => {
            await deleteTrip(trip.id);
            navigate("/app/trips", { replace: true });
          });
        }}
      />
    </div>
  );
}
