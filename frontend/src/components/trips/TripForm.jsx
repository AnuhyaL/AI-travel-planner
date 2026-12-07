import { useMemo, useState } from "react";
import { CalendarDays, MapPin, Minus, Plus, Users, Wallet } from "lucide-react";
import Button from "../ui/Button.jsx";
import ChipGroup from "../ui/ChipGroup.jsx";
import FormField from "../ui/FormField.jsx";
import TagInput from "../ui/TagInput.jsx";
import {
  ACCOMMODATION_OPTIONS,
  ACTIVITY_OPTIONS,
  CURRENCIES,
  DIETARY_OPTIONS,
  TRAVEL_STYLES,
} from "../../data/options.js";
import { addDays, todayISO } from "../../lib/dates.js";
import { budgetHint } from "../../lib/budget.js";
import { formatCurrency, pluralize } from "../../lib/format.js";
import { LIMITS, validateTrip } from "../../lib/validation.js";

/** Empty form, pre-filled with the user's saved preferences when available. */
export function emptyTripForm(preferences = {}) {
  const start = addDays(todayISO(), 14);
  return {
    destination: "",
    startDate: start,
    endDate: addDays(start, 4),
    budget: "",
    currency: preferences.homeCurrency || "USD",
    travelers: 2,
    travelStyles: preferences.travelStyles ?? [],
    activities: preferences.activities ?? [],
    avoid: preferences.avoid ?? [],
    dietary: preferences.dietary ?? [],
    accommodation: preferences.accommodation ?? "",
    notes: "",
  };
}

export function tripToForm(trip) {
  return {
    destination: trip.destination,
    startDate: trip.startDate,
    endDate: trip.endDate,
    budget: String(trip.budget),
    currency: trip.currency,
    travelers: trip.travelers,
    travelStyles: trip.travelStyles,
    activities: trip.activities,
    avoid: trip.avoid,
    dietary: trip.dietary,
    accommodation: trip.accommodation,
    notes: trip.notes ?? "",
  };
}

function Section({ step, title, description, children }) {
  return (
    <section className="card p-6 sm:p-8">
      <div className="mb-6 flex items-start gap-4">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy font-display text-sm font-semibold text-cream">
          {step}
        </span>
        <div>
          <h2 className="text-xl font-semibold">{title}</h2>
          {description && <p className="mt-1 text-sm text-navy-muted">{description}</p>}
        </div>
      </div>
      <div className="space-y-6">{children}</div>
    </section>
  );
}

export default function TripForm({ initialValues, isEditing = false, onSubmit, onCancel, submitLabel }) {
  const [form, setForm] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");

  const set = (field) => (value) => {
    setForm((f) => ({ ...f, [field]: value }));
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }));
  };
  const onInput = (field) => (e) => set(field)(e.target.value);

  const hint = useMemo(
    () =>
      form.endDate >= form.startDate && Number(form.budget) > 0
        ? budgetHint({ ...form, budget: Number(form.budget), travelers: Number(form.travelers) })
        : null,
    [form],
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = validateTrip(form, { isEditing });
    setErrors(found);
    if (Object.keys(found).length > 0) {
      const first = document.getElementById(Object.keys(found)[0]);
      first?.scrollIntoView({ behavior: "smooth", block: "center" });
      first?.focus?.({ preventScroll: true });
      return;
    }
    setSubmitting(true);
    setServerError("");
    try {
      await onSubmit(form);
    } catch (err) {
      // The backend validates again; show its messages next to the matching fields.
      const fieldErrors = {};
      for (const detail of err.details ?? []) {
        const field = String(detail.field ?? "").split(".")[0];
        if (field && field in form && !fieldErrors[field]) fieldErrors[field] = detail.message;
      }
      setErrors(fieldErrors);
      setServerError(Object.keys(fieldErrors).length ? "Please fix the highlighted fields." : err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const fieldA11y = (id) => ({
    id,
    "aria-invalid": Boolean(errors[id]),
    "aria-describedby": errors[id] ? `${id}-error` : undefined,
  });

  const changeTravelers = (delta) =>
    set("travelers")(Math.min(LIMITS.maxTravelers, Math.max(1, Number(form.travelers) + delta)));

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <Section step="1" title="Where and when" description="Tell us where you're headed and for how long.">
        <FormField id="destination" label="Destination" error={errors.destination} hint="A city, region or country, e.g. Kyoto, Japan">
          <div className="relative">
            <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-muted" aria-hidden="true" />
            <input
              {...fieldA11y("destination")}
              className={`input pl-10 ${errors.destination ? "input-error" : ""}`}
              value={form.destination}
              onChange={onInput("destination")}
              placeholder="Where do you want to go?"
              maxLength={120}
              autoComplete="off"
            />
          </div>
        </FormField>

        <div className="grid gap-6 sm:grid-cols-2">
          <FormField id="startDate" label="Start date" error={errors.startDate}>
            <div className="relative">
              <CalendarDays className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-muted" aria-hidden="true" />
              <input
                {...fieldA11y("startDate")}
                type="date"
                className={`input pl-10 ${errors.startDate ? "input-error" : ""}`}
                value={form.startDate}
                min={isEditing ? undefined : todayISO()}
                onChange={(e) => {
                  const start = e.target.value;
                  set("startDate")(start);
                  // Keep the end date valid when the start moves past it.
                  if (start && form.endDate < start) set("endDate")(start);
                }}
              />
            </div>
          </FormField>
          <FormField id="endDate" label="End date" error={errors.endDate}>
            <div className="relative">
              <CalendarDays className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-muted" aria-hidden="true" />
              <input
                {...fieldA11y("endDate")}
                type="date"
                className={`input pl-10 ${errors.endDate ? "input-error" : ""}`}
                value={form.endDate}
                min={form.startDate || todayISO()}
                max={form.startDate ? addDays(form.startDate, LIMITS.maxTripDays - 1) : undefined}
                onChange={onInput("endDate")}
              />
            </div>
          </FormField>
        </div>
      </Section>

      <Section step="2" title="Budget and group" description="Your total budget for the whole trip, for everyone.">
        <div className="grid gap-6 sm:grid-cols-[1fr_auto]">
          <FormField id="budget" label="Total budget" error={errors.budget}>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Wallet className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-muted" aria-hidden="true" />
                <input
                  {...fieldA11y("budget")}
                  type="number"
                  inputMode="decimal"
                  min="1"
                  step="1"
                  className={`input pl-10 ${errors.budget ? "input-error" : ""}`}
                  value={form.budget}
                  onChange={onInput("budget")}
                  placeholder="e.g. 2500"
                />
              </div>
              <label htmlFor="currency" className="sr-only">Currency</label>
              <select id="currency" className="input w-28" value={form.currency} onChange={onInput("currency")}>
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </FormField>

          <FormField id="travelers" label="Travelers" error={errors.travelers}>
            <div className="flex h-11 items-center rounded-xl border border-sand bg-white">
              <button type="button" onClick={() => changeTravelers(-1)} className="flex h-full w-11 items-center justify-center text-navy-muted hover:text-navy disabled:opacity-30" disabled={form.travelers <= 1} aria-label="Fewer travelers">
                <Minus className="h-4 w-4" />
              </button>
              <div className="flex min-w-16 items-center justify-center gap-1.5 text-sm font-semibold" id="travelers" aria-live="polite">
                <Users className="h-4 w-4 text-navy-muted" aria-hidden="true" />
                {form.travelers}
              </div>
              <button type="button" onClick={() => changeTravelers(1)} className="flex h-full w-11 items-center justify-center text-navy-muted hover:text-navy disabled:opacity-30" disabled={form.travelers >= LIMITS.maxTravelers} aria-label="More travelers">
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </FormField>
        </div>

        {hint && (
          <div className="grid grid-cols-3 divide-x divide-sand rounded-2xl bg-cream px-2 py-4 text-center">
            <div>
              <p className="font-display text-xl font-semibold">{hint.days}</p>
              <p className="text-xs text-navy-muted">{hint.days === 1 ? "day" : "days"}</p>
            </div>
            <div>
              <p className="font-display text-xl font-semibold">{hint.nights}</p>
              <p className="text-xs text-navy-muted">{hint.nights === 1 ? "night" : "nights"}</p>
            </div>
            <div>
              <p className="font-display text-xl font-semibold">{formatCurrency(hint.perPersonPerDay, form.currency)}</p>
              <p className="text-xs text-navy-muted">per person / day</p>
            </div>
          </div>
        )}
      </Section>

      <Section step="3" title="Your travel style" description="We'll shape the pace and picks around these.">
        <FormField id="travelStyles" label="Travel style" error={errors.travelStyles} hint="Pick up to 3.">
          <div id="travelStyles" tabIndex={-1}>
            <ChipGroup options={TRAVEL_STYLES} value={form.travelStyles} onChange={set("travelStyles")} max={3} ariaLabel="Travel style" />
          </div>
        </FormField>
        <FormField id="activities" label="Activities you'd enjoy" optional>
          <ChipGroup options={ACTIVITY_OPTIONS} value={form.activities} onChange={set("activities")} size="sm" ariaLabel="Preferred activities" max={LIMITS.maxListItems} />
        </FormField>
        <FormField id="avoid" label="Places or things to avoid" optional hint="Press Enter after each one, e.g. crowded markets, long hikes">
          <TagInput id="avoid" value={form.avoid} onChange={set("avoid")} placeholder="Add something to avoid" max={LIMITS.maxListItems} />
        </FormField>
      </Section>

      <Section step="4" title="Food and stay" description="Optional, but it helps us recommend the right places.">
        <FormField id="dietary" label="Dietary preferences" optional>
          <ChipGroup options={DIETARY_OPTIONS} value={form.dietary} onChange={set("dietary")} size="sm" ariaLabel="Dietary preferences" />
        </FormField>
        <div className="grid gap-6 sm:grid-cols-2">
          <FormField id="accommodation" label="Accommodation" optional>
            <select id="accommodation" className="input" value={form.accommodation} onChange={onInput("accommodation")}>
              {ACCOMMODATION_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </FormField>
        </div>
        <FormField id="notes" label="Anything else?" optional error={errors.notes} hint={`${form.notes.length}/${LIMITS.maxTextLength}`}>
          <textarea
            {...fieldA11y("notes")}
            rows={3}
            className={`input resize-none ${errors.notes ? "input-error" : ""}`}
            value={form.notes}
            onChange={onInput("notes")}
            placeholder="e.g. Travelling with kids, celebrating an anniversary, need step-free access"
            maxLength={LIMITS.maxTextLength}
          />
        </FormField>
      </Section>

      {serverError && (
        <p role="alert" className="rounded-xl bg-terracotta-light px-4 py-3 text-sm text-terracotta">
          {serverError}
        </p>
      )}

      <div className="sticky bottom-4 z-10 flex flex-col-reverse gap-3 rounded-card bg-white/90 p-4 shadow-lift backdrop-blur sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-navy-muted">
          {form.destination.trim() ? (
            <>
              <span className="font-semibold text-navy">{form.destination.trim()}</span>
              {hint && ` · ${pluralize(hint.days, "day")} · ${pluralize(Number(form.travelers), "traveler")}`}
            </>
          ) : (
            "Fill in the details above to continue."
          )}
        </p>
        <div className="flex gap-3">
          {onCancel && (
            <Button variant="secondary" onClick={onCancel}>Cancel</Button>
          )}
          <Button type="submit" variant="accent" loading={submitting} className="flex-1 sm:flex-none">
            {submitLabel ?? (isEditing ? "Save changes" : "Create trip")}
          </Button>
        </div>
      </div>
    </form>
  );
}
