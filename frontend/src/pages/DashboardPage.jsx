import { Link } from "react-router-dom";
import { ArrowRight, BookMarked, Bot, CalendarDays, Map, Plane, PlusCircle, Wallet } from "lucide-react";
import Button from "../components/ui/Button.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import TripCard from "../components/trips/TripCard.jsx";
import TripCover from "../components/trips/TripCover.jsx";
import TripTimingBadge from "../components/trips/TripTimingBadge.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useTrips } from "../context/TripsContext.jsx";
import { formatDateRange, getTripTiming, tripDayCount } from "../lib/dates.js";
import { formatCurrency, pluralize } from "../lib/format.js";

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

function StatTile({ icon: Icon, label, value }) {
  return (
    <div className="card p-5">
      <div className="flex items-center gap-2 text-sm text-navy-muted">
        <Icon className="h-4 w-4" aria-hidden="true" />
        {label}
      </div>
      <p className="mt-2 font-display text-3xl font-semibold">{value}</p>
    </div>
  );
}

const QUICK_ACTIONS = [
  { to: "/app/trips/new", icon: PlusCircle, label: "New trip", text: "Start a fresh plan" },
  { to: "/app/map", icon: Map, label: "Explore map", text: "See places on a map" },
  { to: "/app/assistant", icon: Bot, label: "Ask the assistant", text: "Tweak your itinerary" },
  { to: "/app/budget", icon: Wallet, label: "Budget", text: "Track spending" },
];

export default function DashboardPage() {
  const { user } = useAuth();
  const { trips } = useTrips();
  const firstName = user?.name.split(" ")[0] ?? "traveler";

  const activeTrips = trips.filter((t) => getTripTiming(t.startDate, t.endDate) !== "past");
  const nextTrip = activeTrips[0] ?? null;
  const daysPlanned = trips.reduce((sum, t) => sum + tripDayCount(t.startDate, t.endDate), 0);

  return (
    <div className="space-y-10">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm text-navy-muted">{greeting()},</p>
          <h1 className="text-4xl font-semibold">{firstName} 👋</h1>
        </div>
        <Button to="/app/trips/new" variant="accent">
          <PlusCircle className="h-4 w-4" aria-hidden="true" /> Plan a new trip
        </Button>
      </div>

      {trips.length === 0 ? (
        <EmptyState
          icon={Plane}
          title="Your first adventure starts here"
          description="Create a trip with your destination, dates and budget. We'll turn it into a realistic day-by-day plan."
          action={<Button to="/app/trips/new" variant="accent">Create your first trip</Button>}
        />
      ) : (
        <>
          {nextTrip && (
            <Link to={`/app/trips/${nextTrip.id}`} className="group block">
              <TripCover destination={nextTrip.destination} className="rounded-card shadow-card transition group-hover:shadow-lift">
                <div className="flex flex-col gap-6 p-7 text-white sm:flex-row sm:items-end sm:justify-between sm:p-10">
                  <div>
                    <TripTimingBadge trip={nextTrip} />
                    <p className="mt-6 text-sm font-medium uppercase tracking-[0.18em] text-white/70">Next trip</p>
                    <h2 className="mt-1 text-4xl font-semibold sm:text-5xl">{nextTrip.destination}</h2>
                    <p className="mt-3 text-white/80">
                      {formatDateRange(nextTrip.startDate, nextTrip.endDate)} ·{" "}
                      {pluralize(tripDayCount(nextTrip.startDate, nextTrip.endDate), "day")} ·{" "}
                      {pluralize(nextTrip.travelers, "traveler")}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-2 self-start rounded-full bg-white/90 px-5 py-2.5 text-sm font-semibold text-navy transition group-hover:bg-white sm:self-auto">
                    Open plan <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
              </TripCover>
            </Link>
          )}

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatTile icon={BookMarked} label="Trips saved" value={trips.length} />
            <StatTile icon={Plane} label="Upcoming" value={activeTrips.length} />
            <StatTile icon={CalendarDays} label="Days planned" value={daysPlanned} />
            <StatTile
              icon={Wallet}
              label="Next trip budget"
              value={nextTrip ? formatCurrency(nextTrip.budget, nextTrip.currency, { compact: true }) : "Not set"}
            />
          </div>
        </>
      )}

      <section>
        <h2 className="mb-4 text-2xl font-semibold">Quick actions</h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {QUICK_ACTIONS.map(({ to, icon: Icon, label, text }) => (
            <Link
              key={to}
              to={to}
              className="card group p-5 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lift"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cream-dark text-navy transition group-hover:bg-navy group-hover:text-cream">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="mt-4 font-semibold">{label}</p>
              <p className="text-sm text-navy-muted">{text}</p>
            </Link>
          ))}
        </div>
      </section>

      {trips.length > 0 && (
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-2xl font-semibold">Recent trips</h2>
            <Link to="/app/trips" className="text-sm font-semibold text-sage-dark hover:underline">
              View all →
            </Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[...trips]
              .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
              .slice(0, 3)
              .map((t) => (
                <TripCard key={t.id} trip={t} />
              ))}
          </div>
        </section>
      )}
    </div>
  );
}
