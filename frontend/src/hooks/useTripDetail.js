// Loads one trip with its full day-by-day plan from /api/trips/:id.
// `apply(trip)` stores a fresh copy returned by any planning action
// (generate, regenerate day, swap, optimize) and keeps the trip list in sync.

import { useCallback, useEffect, useState } from "react";
import { getTrip } from "../lib/api.js";
import { useTrips } from "../context/TripsContext.jsx";

export function useTripDetail(tripId) {
  const { syncTrip } = useTrips();
  const [state, setState] = useState({ trip: null, status: "loading", error: null });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!tripId) return undefined;
    const controller = new AbortController();
    setState((s) => ({ ...s, status: s.trip?.id === tripId ? "ready" : "loading", error: null }));
    getTrip(tripId, { signal: controller.signal })
      .then((trip) => setState({ trip, status: "ready", error: null }))
      .catch((err) => {
        if (err.name === "AbortError") return;
        setState({ trip: null, status: err.status === 404 ? "missing" : "error", error: err });
      });
    return () => controller.abort();
  }, [tripId, reloadKey]);

  const apply = useCallback(
    (trip) => {
      setState({ trip, status: "ready", error: null });
      syncTrip(trip);
    },
    [syncTrip],
  );

  const reload = useCallback(() => setReloadKey((n) => n + 1), []);
  return { ...state, apply, reload };
}
