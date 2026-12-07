import { Suspense, useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  BookMarked,
  Bot,
  Compass,
  LayoutDashboard,
  Loader2,
  LogOut,
  Map,
  Menu,
  PlusCircle,
  ServerCrash,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import Button from "../ui/Button.jsx";
import Logo from "../ui/Logo.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useTrips } from "../../context/TripsContext.jsx";
import { initials } from "../../lib/format.js";

const NAV = [
  { to: "/app", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/app/trips/new", label: "Create a trip", icon: PlusCircle },
  { to: "/app/trips", label: "Saved trips", icon: BookMarked, end: true },
  { to: "/app/map", label: "Explore map", icon: Map },
  { to: "/app/assistant", label: "AI assistant", icon: Bot },
  { to: "/app/budget", label: "Budget", icon: Wallet },
  { to: "/app/profile", label: "Profile", icon: UserRound },
];

function NavItems({ onNavigate }) {
  return (
    <ul className="space-y-1">
      {NAV.map(({ to, label, icon: Icon, end }) => (
        <li key={to}>
          <NavLink
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                isActive ? "bg-navy text-cream shadow-sm" : "text-navy-muted hover:bg-cream-dark hover:text-navy"
              }`
            }
          >
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
            {label}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

function UserBlock() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-cream-dark/70 p-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sage text-sm font-semibold text-white">
        {initials(user?.name)}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{user?.name}</p>
        <p className="truncate text-xs text-navy-muted">{user?.email}</p>
      </div>
      <button
        type="button"
        onClick={async () => {
          await signOut();
          navigate("/");
        }}
        className="rounded-lg p-2 text-navy-muted transition hover:bg-sand hover:text-navy"
        aria-label="Sign out"
        title="Sign out"
      >
        <LogOut className="h-4 w-4" />
      </button>
    </div>
  );
}

function PageLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status">
      <Loader2 className="h-6 w-6 animate-spin text-sage" aria-hidden="true" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}

/** Shell for signed-in pages: fixed sidebar on desktop, slide-in drawer on mobile. */
export default function AppLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { pathname } = useLocation();
  const { status: tripsStatus, error: tripsError, reload: reloadTrips } = useTrips();

  useEffect(() => setDrawerOpen(false), [pathname]);

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-68 flex-col border-r border-sand/70 bg-white/70 px-4 py-6 backdrop-blur lg:flex">
        <Logo to="/app" className="px-2" />
        <nav className="mt-10 flex-1" aria-label="Main">
          <NavItems />
        </nav>
        <div className="mb-4 rounded-2xl bg-navy p-4 text-cream">
          <Compass className="h-5 w-5 text-sage-light" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold">Plan smarter</p>
          <p className="mt-1 text-xs text-cream/70">Real places, routes and weather, organized by AI.</p>
        </div>
        <UserBlock />
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-sand/70 bg-cream/90 px-4 backdrop-blur lg:hidden">
        <Logo to="/app" />
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="rounded-full p-2"
          aria-label="Open menu"
          aria-expanded={drawerOpen}
        >
          <Menu className="h-6 w-6" />
        </button>
      </header>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-navy/40 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
          <div className="absolute inset-y-0 right-0 flex w-[min(20rem,85vw)] flex-col bg-cream p-5 shadow-lift">
            <div className="flex items-center justify-between">
              <Logo to="/app" />
              <button type="button" onClick={() => setDrawerOpen(false)} className="rounded-full p-2" aria-label="Close menu">
                <X className="h-6 w-6" />
              </button>
            </div>
            <nav className="mt-8 flex-1" aria-label="Main">
              <NavItems onNavigate={() => setDrawerOpen(false)} />
            </nav>
            <UserBlock />
          </div>
        </div>
      )}

      <main className="lg:pl-68">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-10">
          {tripsStatus === "error" ? (
            <div className="card mx-auto mt-10 max-w-md p-8 text-center">
              <ServerCrash className="mx-auto h-8 w-8 text-terracotta" aria-hidden="true" />
              <h1 className="mt-4 text-2xl font-semibold">Couldn't load your trips</h1>
              <p className="mt-2 text-sm text-navy-muted">{tripsError?.message}</p>
              <Button className="mt-6" onClick={reloadTrips}>
                Try again
              </Button>
            </div>
          ) : tripsStatus !== "ready" ? (
            <PageLoader />
          ) : (
            <Suspense fallback={<PageLoader />}>
              <Outlet />
            </Suspense>
          )}
        </div>
      </main>
    </div>
  );
}
