import { useEffect, useState } from "react";
import { KeyRound, Sparkles } from "lucide-react";
import Button from "../ui/Button.jsx";
import { PACE_OPTIONS } from "../../lib/itinerary.js";
import { pluralize } from "../../lib/format.js";

/** Pace + optional instructions, then asks the backend to have Claude build the plan. */
export default function GeneratePanel({ dayCount, hasPlan, defaultPace = "balanced", onGenerate }) {
  const [pace, setPace] = useState(defaultPace);
  const [instructions, setInstructions] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!busy) return undefined;
    setSeconds(0);
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [busy]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onGenerate({ pace, instructions: instructions.trim() });
      setInstructions("");
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="card p-6">
      <div className="flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sage-light text-sage-dark">
          <Sparkles className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h3 className="text-lg font-semibold">{hasPlan ? "Regenerate the whole plan" : "Generate your itinerary"}</h3>
          <p className="text-sm text-navy-muted">
            Claude plans {pluralize(dayCount, "day")} using real places from Google, the weather forecast and your
            preferences, with backups for bad weather.
          </p>
        </div>
      </div>

      <fieldset className="mt-5">
        <legend className="text-sm font-medium">Pace</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {PACE_OPTIONS.map((p) => (
            <label
              key={p.value}
              className={`cursor-pointer rounded-xl border px-4 py-3 text-sm transition ${
                pace === p.value ? "border-navy bg-navy text-cream" : "border-sand bg-white hover:border-navy/40"
              }`}
            >
              <input type="radio" name="pace" value={p.value} checked={pace === p.value} onChange={() => setPace(p.value)} className="sr-only" />
              <span className="block font-semibold">{p.label}</span>
              <span className="text-xs opacity-80">{p.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <label htmlFor="plan-instructions" className="mt-5 block text-sm font-medium">
        Anything else? <span className="font-normal text-navy-muted">(optional)</span>
      </label>
      <textarea
        id="plan-instructions"
        className="input mt-2 min-h-20 resize-y py-3"
        maxLength={500}
        value={instructions}
        onChange={(e) => setInstructions(e.target.value)}
        placeholder="e.g. We land at 3 pm on day 1. Keep one evening free."
      />

      {error && (
        <div role="alert" className="mt-4 rounded-xl bg-terracotta-light px-4 py-3 text-sm text-terracotta">
          {error.code === "ai_not_configured" ? (
            <p className="flex items-start gap-2">
              <KeyRound className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {error.message} The key goes in <code>backend/.env</code> only, never in the frontend.
              </span>
            </p>
          ) : (
            error.message
          )}
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-4">
        <Button type="submit" variant="accent" loading={busy}>
          {!busy && <Sparkles className="h-4 w-4" aria-hidden="true" />}
          {busy ? "Planning..." : hasPlan ? "Regenerate plan" : "Generate plan"}
        </Button>
        {busy && (
          <p className="text-sm text-navy-muted" role="status">
            Claude is planning your trip ({seconds}s). Longer trips can take a minute or two.
          </p>
        )}
      </div>
    </form>
  );
}
