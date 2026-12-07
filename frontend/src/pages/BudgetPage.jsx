import { useEffect, useState } from "react";
import { AlertTriangle, Receipt, Trash2, Wallet } from "lucide-react";
import PageHeader from "../components/layout/PageHeader.jsx";
import Button from "../components/ui/Button.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import TripSelector from "../components/trips/TripSelector.jsx";
import AllocationDonut from "../components/budget/AllocationDonut.jsx";
import ExpenseForm from "../components/budget/ExpenseForm.jsx";
import { useTrips } from "../context/TripsContext.jsx";
import { useSelectedTrip } from "../hooks/useSelectedTrip.js";
import { BUDGET_CATEGORIES, estimateAllocation, summarizeExpenses } from "../lib/budget.js";
import { formatDate } from "../lib/dates.js";
import { formatCurrency } from "../lib/format.js";
import { getTripBudget } from "../lib/api.js";

/** Server-side budget summary: Claude's estimate (if a plan exists), alerts, daily spending. */
function useBudgetSummary(trip) {
  const [summary, setSummary] = useState(null);
  const tripId = trip?.id;
  const version = `${trip?.expenses?.length ?? 0}-${trip?.generatedAt ?? ""}-${trip?.budget}`;
  useEffect(() => {
    if (!tripId) return undefined;
    const controller = new AbortController();
    getTripBudget(tripId, { signal: controller.signal })
      .then(setSummary)
      .catch(() => setSummary(null)); // the page still works from local data
    return () => controller.abort();
  }, [tripId, version]);
  return summary?.currency === trip?.currency ? summary : null;
}

function SummaryTile({ label, value, note, tone = "default" }) {
  const tones = {
    default: "text-navy",
    good: "text-sage-dark",
    warn: "text-terracotta",
  };
  return (
    <div className="card p-5">
      <p className="text-sm text-navy-muted">{label}</p>
      <p className={`mt-1 font-display text-2xl font-semibold tabular-nums ${tones[tone]}`}>{value}</p>
      {note && <p className="mt-1 text-xs text-navy-muted">{note}</p>}
    </div>
  );
}

export default function BudgetPage() {
  const { trip, trips, selectTrip } = useSelectedTrip();
  const { addExpense, deleteExpense } = useTrips();
  const [deleteError, setDeleteError] = useState("");
  const summary = useBudgetSummary(trip);

  if (!trip) {
    return (
      <>
        <PageHeader eyebrow="Budget" title="Budget dashboard" />
        <EmptyState
          icon={Wallet}
          title="No trips to budget yet"
          description="Create a trip to see an estimated budget split and track what you actually spend."
          action={<Button to="/app/trips/new" variant="accent">Create a trip</Button>}
        />
      </>
    );
  }

  const currency = trip.currency;
  const claudeEstimate = summary?.estimated;
  const allocation = claudeEstimate
    ? BUDGET_CATEGORIES.map((c) => {
        const amount = claudeEstimate.byCategory[c.key] ?? 0;
        return { ...c, amount, percent: claudeEstimate.total > 0 ? (amount / claudeEstimate.total) * 100 : 0 };
      })
    : estimateAllocation(trip);
  const estimateLabel = claudeEstimate ? "Claude's estimate" : "Style-based split";
  const expenses = trip.expenses ?? [];

  const removeExpense = async (expenseId) => {
    setDeleteError("");
    try {
      await deleteExpense(trip.id, expenseId);
    } catch (err) {
      setDeleteError(err.message);
    }
  };
  const actual = summarizeExpenses(expenses);
  const remaining = trip.budget - actual.total;
  const usedPercent = trip.budget > 0 ? Math.min(100, (actual.total / trip.budget) * 100) : 0;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Budget"
        title="Budget dashboard"
        description={`Estimated split and actual spending for ${trip.destination}.`}
        actions={<TripSelector trips={trips} trip={trip} onSelect={selectTrip} />}
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <SummaryTile label="Total budget" value={formatCurrency(trip.budget, currency)} note="Set by you" />
        <SummaryTile label="Estimated expenses" value={formatCurrency(allocation.reduce((s, a) => s + a.amount, 0), currency)} note={claudeEstimate ? "Claude's estimate from your plan" : "Planning estimate"} />
        <SummaryTile label="Actual spent" value={formatCurrency(actual.total, currency)} note={`${expenses.length} logged ${expenses.length === 1 ? "expense" : "expenses"}`} />
        <SummaryTile
          label="Remaining"
          value={formatCurrency(remaining, currency)}
          note={remaining < 0 ? "Over budget" : `${(100 - usedPercent).toFixed(0)}% left`}
          tone={remaining < 0 ? "warn" : "good"}
        />
      </div>

      {summary?.alerts?.length > 0 && (
        <ul className="space-y-2" aria-label="Budget alerts">
          {summary.alerts.map((a) => (
            <li key={a} className="flex items-start gap-2 rounded-xl bg-terracotta-light px-4 py-3 text-sm text-terracotta">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {a}
            </li>
          ))}
        </ul>
      )}

      <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
        {/* Estimated split */}
        <section className="card p-6" aria-labelledby="split-heading">
          <div className="flex items-center justify-between">
            <h2 id="split-heading" className="text-lg font-semibold">Estimated split</h2>
            <span className="rounded-full bg-cream-dark px-2 py-0.5 text-[11px] font-medium text-navy-muted">{estimateLabel}</span>
          </div>
          <AllocationDonut allocation={allocation} total={trip.budget} currency={currency} />
          <ul className="mt-2 space-y-2.5">
            {allocation.map((c) => (
              <li key={c.key} className="flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.color }} aria-hidden="true" />
                  {c.label}
                </span>
                <span className="tabular-nums text-navy-muted">
                  {c.percent.toFixed(0)}% · <span className="font-medium text-navy">{formatCurrency(c.amount, currency)}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-xs leading-relaxed text-navy-muted">
            {claudeEstimate
              ? `Claude's estimate for the whole group, made when the itinerary was generated. ${claudeEstimate.assumptions.map((a) => (/[.!?]$/.test(a) ? a : `${a}.`)).join(" ")}`
              : "Split based on your travel style. Generate an itinerary to get Claude's estimate for your plan."}{" "}
            Estimates are not prices; your logged expenses are tracked separately.
          </p>
        </section>

        {/* Estimated vs actual */}
        <section className="card p-6" aria-labelledby="compare-heading">
          <h2 id="compare-heading" className="text-lg font-semibold">Estimated vs actual</h2>
          <p className="mt-1 text-sm text-navy-muted">How your real spending compares with each category's estimate.</p>
          <ul className="mt-6 space-y-5">
            {allocation.map((c) => {
              const spent = actual.byCategory[c.key];
              const pct = c.amount > 0 ? (spent / c.amount) * 100 : spent > 0 ? 100 : 0;
              const over = spent > c.amount;
              return (
                <li key={c.key}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-medium">{c.label}</span>
                    <span className="tabular-nums text-navy-muted">
                      <span className={`font-semibold ${over ? "text-terracotta" : "text-navy"}`}>{formatCurrency(spent, currency)}</span>
                      {" "}of {formatCurrency(c.amount, currency)}
                    </span>
                  </div>
                  <div
                    className="mt-2 h-2.5 overflow-hidden rounded-full bg-cream-dark"
                    role="progressbar"
                    aria-label={`${c.label}: ${pct.toFixed(0)}% of estimate used`}
                    aria-valuenow={Math.round(Math.min(pct, 100))}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    title={`${pct.toFixed(0)}% of estimate`}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(pct, 100)}%`, backgroundColor: c.color }}
                    />
                  </div>
                  {over && (
                    <p className="mt-1 text-xs text-terracotta">
                      Over estimate by {formatCurrency(spent - c.amount, currency)}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-6" aria-labelledby="add-expense-heading">
          <h2 id="add-expense-heading" className="text-lg font-semibold">Log an actual expense</h2>
          <p className="mb-5 mt-1 text-sm text-navy-muted">Record what you really spend during the trip.</p>
          <ExpenseForm currency={currency} onAdd={(exp) => addExpense(trip.id, exp)} />
        </section>

        <section className="card p-6" aria-labelledby="expenses-heading">
          <h2 id="expenses-heading" className="text-lg font-semibold">Actual expenses</h2>
          {deleteError && (
            <p role="alert" className="mt-3 rounded-xl bg-terracotta-light px-4 py-3 text-sm text-terracotta">
              {deleteError}
            </p>
          )}
          {expenses.length === 0 ? (
            <div className="mt-6 flex flex-col items-center rounded-2xl bg-cream px-6 py-10 text-center">
              <Receipt className="h-6 w-6 text-navy-muted" aria-hidden="true" />
              <p className="mt-2 text-sm text-navy-muted">No expenses logged yet.</p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-cream-dark">
              {[...expenses]
                .sort((a, b) => b.spentOn.localeCompare(a.spentOn) || b.createdAt.localeCompare(a.createdAt))
                .map((e) => {
                  const cat = BUDGET_CATEGORIES.find((c) => c.key === e.category);
                  return (
                    <li key={e.id} className="flex items-center gap-3 py-3">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: cat?.color }} aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{e.description}</p>
                        <p className="text-xs text-navy-muted">
                          {cat?.label} · {formatDate(e.spentOn)}
                        </p>
                      </div>
                      <span className="text-sm font-semibold tabular-nums">{formatCurrency(e.amount, currency)}</span>
                      <button
                        type="button"
                        onClick={() => removeExpense(e.id)}
                        className="rounded-lg p-1.5 text-navy-muted transition hover:bg-terracotta-light hover:text-terracotta"
                        aria-label={`Delete expense ${e.description}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
            </ul>
          )}
        </section>
      </div>

      {summary && summary.actual.total > 0 && (
        <section className="card p-6" aria-labelledby="daily-heading">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="daily-heading" className="text-lg font-semibold">Spending by day</h2>
            {summary.dailyAllowance != null && (
              <p className="text-sm text-navy-muted">
                You can spend about <span className="font-semibold text-navy">{formatCurrency(summary.dailyAllowance, currency)}</span>{" "}
                a day for the {summary.daysLeft} days left.
              </p>
            )}
          </div>
          <ul className="mt-5 space-y-2">
            {summary.actual.byDay.map((d) => {
              const max = Math.max(...summary.actual.byDay.map((x) => x.amount), 1);
              return (
                <li key={d.date} className="grid grid-cols-[6.5rem_1fr_6rem] items-center gap-3 text-sm">
                  <span className="text-navy-muted">{formatDate(d.date, { weekday: "short", day: "numeric", month: "short" })}</span>
                  <span className="h-2.5 overflow-hidden rounded-full bg-cream-dark" aria-hidden="true">
                    <span className="block h-full rounded-full bg-[#3b75b8]" style={{ width: `${(d.amount / max) * 100}%` }} />
                  </span>
                  <span className="text-right font-medium tabular-nums">{formatCurrency(d.amount, currency)}</span>
                </li>
              );
            })}
          </ul>
          {summary.actual.outsideTripDates > 0 && (
            <p className="mt-3 text-xs text-navy-muted">
              {formatCurrency(summary.actual.outsideTripDates, currency)} was spent before or after the trip dates (e.g. bookings).
            </p>
          )}
        </section>
      )}
    </div>
  );
}
