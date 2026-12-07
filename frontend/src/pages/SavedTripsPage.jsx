import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BookMarked, PlusCircle, Search } from "lucide-react";
import PageHeader from "../components/layout/PageHeader.jsx";
import Button from "../components/ui/Button.jsx";
import ConfirmDialog from "../components/ui/ConfirmDialog.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import TripCard from "../components/trips/TripCard.jsx";
import { useTrips } from "../context/TripsContext.jsx";
import { getTripTiming } from "../lib/dates.js";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "upcoming", label: "Upcoming" },
  { value: "past", label: "Past" },
];

export default function SavedTripsPage() {
  const { trips, deleteTrip, duplicateTrip } = useTrips();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [toDelete, setToDelete] = useState(null);
  const [actionError, setActionError] = useState("");

  const run = async (action) => {
    setActionError("");
    try {
      await action();
    } catch (err) {
      setActionError(err.message);
    }
  };

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return trips.filter((t) => {
      const timing = getTripTiming(t.startDate, t.endDate);
      const matchesFilter =
        filter === "all" || (filter === "past" ? timing === "past" : timing !== "past");
      return matchesFilter && (!q || t.destination.toLowerCase().includes(q));
    });
  }, [trips, query, filter]);

  return (
    <div>
      <PageHeader
        eyebrow="Your trips"
        title="Saved trips"
        description="Every trip you've planned, past and upcoming."
        actions={
          <Button to="/app/trips/new" variant="accent">
            <PlusCircle className="h-4 w-4" aria-hidden="true" /> New trip
          </Button>
        }
      />

      {trips.length === 0 ? (
        <EmptyState
          icon={BookMarked}
          title="No trips yet"
          description="Trips you create are saved here so you can edit, duplicate or revisit them anytime."
          action={<Button to="/app/trips/new" variant="accent">Plan your first trip</Button>}
        />
      ) : (
        <>
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative sm:w-80">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-muted" aria-hidden="true" />
              <label htmlFor="trip-search" className="sr-only">Search trips</label>
              <input
                id="trip-search"
                type="search"
                className="input pl-10"
                placeholder="Search by destination"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div role="radiogroup" aria-label="Filter trips" className="inline-flex rounded-full bg-cream-dark p-1">
              {FILTERS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  role="radio"
                  aria-checked={filter === f.value}
                  onClick={() => setFilter(f.value)}
                  className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                    filter === f.value ? "bg-white text-navy shadow-sm" : "text-navy-muted hover:text-navy"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {actionError && (
            <p role="alert" className="mb-6 rounded-xl bg-terracotta-light px-4 py-3 text-sm text-terracotta">
              {actionError}
            </p>
          )}

          {visible.length === 0 ? (
            <EmptyState icon={Search} title="No matching trips" description="Try a different search or filter." />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((t) => (
                <TripCard
                  key={t.id}
                  trip={t}
                  onEdit={() => navigate(`/app/trips/${t.id}/edit`)}
                  onDuplicate={() => run(() => duplicateTrip(t.id))}
                  onDelete={() => setToDelete(t)}
                />
              ))}
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title={`Delete ${toDelete?.destination ?? "trip"}?`}
        description="This removes the trip, its plan and any expenses you've logged. This can't be undone."
        confirmLabel="Delete trip"
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          const { id } = toDelete;
          setToDelete(null);
          run(() => deleteTrip(id));
        }}
      />
    </div>
  );
}
