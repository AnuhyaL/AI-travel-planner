import { Fragment, useState } from "react";
import { LifeBuoy, RefreshCw, Repeat } from "lucide-react";
import ActivityCard, { TravelLeg } from "./ActivityCard.jsx";
import WeatherBadge from "./WeatherBadge.jsx";
import Button from "../ui/Button.jsx";
import { formatDate } from "../../lib/dates.js";
import { formatCurrency } from "../../lib/format.js";
import { SLOT_LABELS, backupActivities, mainActivities } from "../../lib/itinerary.js";

function BackupSwap({ backup, options, onSwap }) {
  const [target, setTarget] = useState(options[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  if (!options.length) return null;
  return (
    <span className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor={`swap-${backup.id}`}>Activity to replace</label>
      <select
        id={`swap-${backup.id}`}
        value={target}
        onChange={(e) => setTarget(e.target.value)}
        className="h-8 max-w-[14rem] rounded-full border border-sand bg-white px-3 text-xs"
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>Instead of: {o.title}</option>
        ))}
      </select>
      <Button
        size="sm"
        variant="secondary"
        loading={busy}
        className="h-8"
        onClick={async () => {
          setBusy(true);
          try {
            await onSwap(target, backup.id);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Repeat className="h-3.5 w-3.5" aria-hidden="true" /> Use this
      </Button>
    </span>
  );
}

export default function DayPlan({ day, currency, onRegenerate, onSwap }) {
  const [showRegen, setShowRegen] = useState(false);
  const [instructions, setInstructions] = useState("");
  const [busy, setBusy] = useState(false);
  const main = mainActivities(day);
  const backups = backupActivities(day);
  const dayCost = main.reduce((sum, a) => sum + (a.estimatedCost ?? 0), 0);

  const regenerate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onRegenerate(day.dayNumber, instructions.trim());
      setInstructions("");
      setShowRegen(false);
    } finally {
      setBusy(false);
    }
  };

  let lastSlot = null;
  return (
    <div role="tabpanel" className="card p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-navy-muted">
            {formatDate(day.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
          </p>
          <h3 className="mt-1 text-2xl font-semibold">Day {day.dayNumber}</h3>
          {day.summary && <p className="mt-1 text-sm text-navy-muted">{day.summary}</p>}
        </div>
        <div className="flex flex-col items-end gap-2">
          <WeatherBadge weather={day.weather} />
          {dayCost > 0 && (
            <span className="text-xs text-navy-muted">Est. {formatCurrency(dayCost, currency)} for the group</span>
          )}
        </div>
      </div>

      <div className="mt-4">
        {showRegen ? (
          <form onSubmit={regenerate} className="flex flex-col gap-2 rounded-2xl bg-cream p-4 sm:flex-row">
            <label htmlFor={`regen-${day.dayNumber}`} className="sr-only">Instructions for this day</label>
            <input
              id={`regen-${day.dayNumber}`}
              className="input flex-1"
              maxLength={500}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="e.g. More indoor activities, cheaper lunch"
            />
            <div className="flex gap-2">
              <Button type="submit" variant="accent" loading={busy}>Regenerate day</Button>
              <Button variant="ghost" onClick={() => setShowRegen(false)} disabled={busy}>Cancel</Button>
            </div>
          </form>
        ) : (
          <Button size="sm" variant="secondary" onClick={() => setShowRegen(true)}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Regenerate this day
          </Button>
        )}
      </div>

      {main.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-dashed border-sand px-4 py-6 text-center text-sm text-navy-muted">
          Nothing planned for this day yet.
        </p>
      ) : (
        <div className="mt-6">
          {main.map((a) => {
            const showSlot = a.timeSlot !== lastSlot;
            lastSlot = a.timeSlot;
            return (
              <Fragment key={a.id}>
                {showSlot && (
                  <p className="mb-2 mt-5 pl-[4.5rem] text-xs font-semibold uppercase tracking-wider text-navy-muted first:mt-0">
                    {SLOT_LABELS[a.timeSlot] ?? a.timeSlot}
                  </p>
                )}
                {!showSlot && <TravelLeg activity={a} />}
                {showSlot && a.travelMinutesFromPrevious != null && <TravelLeg activity={a} />}
                <ActivityCard activity={a} date={day.date} currency={currency} />
              </Fragment>
            );
          })}
        </div>
      )}

      {backups.length > 0 && (
        <section className="mt-8 border-t border-cream-dark pt-6" aria-label="Backup options">
          <h4 className="flex items-center gap-2 text-sm font-semibold">
            <LifeBuoy className="h-4 w-4 text-sage" aria-hidden="true" /> Backup options
            <span className="font-normal text-navy-muted">for rain or closures</span>
          </h4>
          <div className="mt-4 space-y-4">
            {backups.map((b) => (
              <ActivityCard key={b.id} activity={{ ...b, startTime: null }} date={day.date} currency={currency}>
                <BackupSwap backup={b} options={main} onSwap={(activityId, backupId) => onSwap(day.dayNumber, activityId, backupId)} />
              </ActivityCard>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
