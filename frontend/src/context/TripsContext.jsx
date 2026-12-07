// The signed-in user's trips, loaded from and saved to the backend (/api/trips).
// Pages call the functions below; each one waits for the server and then
// updates the local list, so the UI always shows what was actually saved.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "./AuthContext.jsx";
import * as api from "../lib/api.js";
import { getTripTiming } from "../lib/dates.js";

const TripsContext = createContext(null);

/** Form values -> the JSON the API expects. */
function toPayload(form) {
  return {
    destination: form.destination.trim(),
    startDate: form.startDate,
    endDate: form.endDate,
    budget: Number(form.budget),
    currency: form.currency,
    travelers: Number(form.travelers),
    travelStyles: form.travelStyles,
    activities: form.activities,
    avoid: form.avoid,
    dietary: form.dietary,
    accommodation: form.accommodation,
    notes: form.notes.trim(),
  };
}

/** Upcoming/ongoing trips first (soonest first), then past trips (most recent first). */
function sortTrips(trips) {
  return [...trips].sort((a, b) => {
    const aPast = getTripTiming(a.startDate, a.endDate) === "past";
    const bPast = getTripTiming(b.startDate, b.endDate) === "past";
    if (aPast !== bPast) return aPast ? 1 : -1;
    return aPast ? b.startDate.localeCompare(a.startDate) : a.startDate.localeCompare(b.startDate);
  });
}

export function TripsProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  // status: "idle" (no user) | "loading" | "ready" | "error"
  const [state, setState] = useState({ trips: [], status: "idle", error: null });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!userId) {
      setState({ trips: [], status: "idle", error: null });
      return undefined;
    }
    const controller = new AbortController();
    setState((s) => ({ ...s, status: "loading", error: null }));
    api
      .listTrips({ signal: controller.signal })
      .then((trips) => setState({ trips, status: "ready", error: null }))
      .catch((err) => {
        if (err.name !== "AbortError") setState({ trips: [], status: "error", error: err });
      });
    return () => controller.abort();
  }, [userId, reloadKey]);

  const setTrips = useCallback((update) => setState((s) => ({ ...s, trips: update(s.trips) })), []);
  const replaceTrip = useCallback(
    (trip) => setTrips((list) => list.map((t) => (t.id === trip.id ? trip : t))),
    [setTrips],
  );

  const createTrip = useCallback(
    async (form) => {
      const trip = await api.createTrip(toPayload(form));
      setTrips((list) => [...list, trip]);
      return trip;
    },
    [setTrips],
  );

  const updateTrip = useCallback(
    async (id, form) => {
      const trip = await api.updateTrip(id, toPayload(form));
      replaceTrip(trip);
      return trip;
    },
    [replaceTrip],
  );

  const deleteTrip = useCallback(
    async (id) => {
      await api.deleteTrip(id);
      setTrips((list) => list.filter((t) => t.id !== id));
    },
    [setTrips],
  );

  const duplicateTrip = useCallback(
    async (id) => {
      const { days: _days, planNotes: _notes, ...copy } = await api.duplicateTrip(id);
      setTrips((list) => [...list, copy]);
      return copy;
    },
    [setTrips],
  );

  const addExpense = useCallback(
    async (tripId, { category, amount, description, spentOn }) => {
      const expense = await api.addExpense(tripId, {
        category,
        amount: Number(amount),
        description: description.trim(),
        spentOn,
      });
      setTrips((list) =>
        list.map((t) => (t.id === tripId ? { ...t, expenses: [...t.expenses, expense] } : t)),
      );
      return expense;
    },
    [setTrips],
  );

  const deleteExpense = useCallback(
    async (tripId, expenseId) => {
      await api.deleteExpense(tripId, expenseId);
      setTrips((list) =>
        list.map((t) =>
          t.id === tripId ? { ...t, expenses: t.expenses.filter((e) => e.id !== expenseId) } : t,
        ),
      );
    },
    [setTrips],
  );

  const reload = useCallback(() => setReloadKey((n) => n + 1), []);

  /** Store the summary part of a trip returned by a planning action (no day-by-day data). */
  const syncTrip = useCallback(
    (trip) => {
      const { days: _days, planNotes: _notes, ...summary } = trip;
      replaceTrip(summary);
    },
    [replaceTrip],
  );

  const value = useMemo(() => {
    const sorted = sortTrips(state.trips);
    return {
      trips: sorted,
      status: state.status,
      error: state.error,
      reload,
      syncTrip,
      getTrip: (id) => sorted.find((t) => t.id === id) ?? null,
      createTrip,
      updateTrip,
      deleteTrip,
      duplicateTrip,
      addExpense,
      deleteExpense,
    };
  }, [state, reload, syncTrip, createTrip, updateTrip, deleteTrip, duplicateTrip, addExpense, deleteExpense]);

  return <TripsContext.Provider value={value}>{children}</TripsContext.Provider>;
}

export function useTrips() {
  const ctx = useContext(TripsContext);
  if (!ctx) throw new Error("useTrips must be used inside <TripsProvider>");
  return ctx;
}
