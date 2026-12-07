// System status (/status): verifies frontend ↔ backend wiring and shows which
// integrations have keys configured (true/false only, never key values).
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { getDatabaseHealth, getHealth } from "../lib/api.js";
import { isSupabaseConfigured } from "../lib/supabase.js";

const INTEGRATIONS = [
  { key: "database", label: "Supabase database URL (empty = local SQLite)", phase: 3 },
  { key: "supabase_auth", label: "Supabase Auth on the backend (SUPABASE_URL)", phase: 3 },
  { key: "claude_llm", label: "Claude by Anthropic", phase: 4 },
  { key: "google_maps", label: "Google Places & Routes", phase: 5 },
  { key: "open_meteo", label: "Open-Meteo Weather", phase: 6 },
  { key: "amadeus", label: "Amadeus (optional)", phase: "Later" },
];

function StatusPill({ ok, okText = "Configured", offText = "Not set yet" }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
        ok ? "bg-sage-light text-sage-dark" : "bg-cream-dark text-navy-muted"
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-sage" : "bg-sand"}`} />
      {ok ? okText : offText}
    </span>
  );
}

export default function SystemStatusPage() {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [database, setDatabase] = useState(null); // {status, engine} or {error}

  const check = useCallback(async (signal) => {
    setLoading(true);
    setError(null);
    try {
      setHealth(await getHealth({ signal }));
      try {
        setDatabase(await getDatabaseHealth({ signal }));
      } catch (dbErr) {
        if (dbErr.name !== "AbortError") setDatabase({ error: dbErr.message });
      }
    } catch (err) {
      if (err.name !== "AbortError") {
        setHealth(null);
        setDatabase(null);
        setError(err.message);
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    check(controller.signal);
    return () => controller.abort();
  }, [check]);

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6 py-16">
      <Link to="/" className="mb-8 inline-flex items-center gap-1.5 text-sm font-medium text-navy-muted hover:text-navy">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to TripWise
      </Link>
      <p className="text-sm font-medium uppercase tracking-[0.2em] text-sage">System status</p>
      <h1 className="mt-3 text-4xl font-semibold sm:text-5xl">TripWise AI</h1>
      <p className="mt-3 max-w-xl text-navy-muted">
        Your environment is ready when the backend shows as connected. API keys can stay empty
        until the phase that needs them.
      </p>

      <section className="mt-10 card p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold">Backend API</h2>
            <p className="mt-1 text-sm text-navy-muted">
              {loading && "Checking…"}
              {!loading && health && `${health.app} v${health.version} · ${health.environment}`}
              {!loading && error}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {!loading && <StatusPill ok={Boolean(health)} okText="Connected" offText="Offline" />}
            <button
              type="button"
              onClick={() => check()}
              disabled={loading}
              className="rounded-full bg-navy px-4 py-2 text-sm font-medium text-cream transition hover:bg-navy-light disabled:opacity-50"
            >
              Recheck
            </button>
          </div>
        </div>

        <ul className="mt-8 divide-y divide-cream-dark">
          <li className="flex items-center justify-between gap-4 py-3">
            <div>
              <p className="font-medium">Database connection</p>
              <p className="text-xs text-navy-muted">
                {database?.engine === "postgresql" && "Connected to PostgreSQL (Supabase)"}
                {database?.engine === "sqlite" && "Using the local SQLite file for development"}
                {database?.error}
              </p>
            </div>
            {database ? (
              <StatusPill ok={database.status === "ok"} okText="Connected" offText="Not reachable" />
            ) : (
              <span className="text-xs text-navy-muted">Unknown</span>
            )}
          </li>
          <li className="flex items-center justify-between gap-4 py-3">
            <div>
              <p className="font-medium">Supabase keys in the frontend</p>
              <p className="text-xs text-navy-muted">VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY</p>
            </div>
            <StatusPill ok={isSupabaseConfigured} />
          </li>
          {INTEGRATIONS.map(({ key, label, phase }) => (
            <li key={key} className="flex items-center justify-between gap-4 py-3">
              <div>
                <p className="font-medium">{label}</p>
                <p className="text-xs text-navy-muted">
                  {phase === "Later" ? "Future integration" : `Needed from Phase ${phase}`}
                </p>
              </div>
              {health ? (
                <StatusPill ok={health.integrations[key]} />
              ) : (
                <span className="text-xs text-navy-muted">Unknown</span>
              )}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
