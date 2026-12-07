// Pages like Map, Budget and Assistant work on one trip at a time.
// The chosen trip lives in the URL (?trip=<id>) so links and refreshes keep it.

import { useSearchParams } from "react-router-dom";
import { useTrips } from "../context/TripsContext.jsx";

export function useSelectedTrip() {
  const { trips, getTrip } = useTrips();
  const [params, setParams] = useSearchParams();

  // Default: first trip in sorted order (the next upcoming or current trip).
  const trip = getTrip(params.get("trip")) ?? trips[0] ?? null;

  const selectTrip = (id) => {
    const next = new URLSearchParams(params);
    next.set("trip", id);
    setParams(next, { replace: true });
  };

  return { trip, trips, selectTrip };
}
