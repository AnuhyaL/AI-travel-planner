import { useCallback, useEffect, useMemo, useState } from "react";
import { BadgeCheck, Bookmark, BookmarkCheck, ExternalLink, KeyRound, Map as MapIcon, Search, Star, Trash2 } from "lucide-react";
import PageHeader from "../components/layout/PageHeader.jsx";
import Button from "../components/ui/Button.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import TripSelector from "../components/trips/TripSelector.jsx";
import TripMap from "../components/map/TripMap.jsx";
import { useSelectedTrip } from "../hooks/useSelectedTrip.js";
import { useTripDetail } from "../hooks/useTripDetail.js";
import { dayColor, hasMapsKey } from "../lib/maps.js";
import { mainActivities, mapsLink } from "../lib/itinerary.js";
import * as api from "../lib/api.js";

const SEARCH_COLOR = "#1b2a41";
const SAVED_COLOR = "#557359";

function placeLink(p) {
  if (p.mapsUrl || p.details?.mapsUrl) return p.mapsUrl || p.details.mapsUrl;
  const params = new URLSearchParams({ api: "1", query: `${p.latitude},${p.longitude}` });
  if (p.googlePlaceId) params.set("query_place_id", p.googlePlaceId);
  return `https://www.google.com/maps/search/?${params}`;
}

function PlaceRow({ place, saved, onSave, onRemove }) {
  return (
    <li className="flex items-start gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{place.name}</p>
        <p className="truncate text-xs text-navy-muted">
          {place.rating != null && (
            <span className="mr-1 inline-flex items-center gap-0.5">
              <Star className="h-3 w-3 fill-[#e5a823] text-[#e5a823]" aria-hidden="true" />
              {place.rating}
            </span>
          )}
          {place.typeLabel || place.category || place.address || place.details?.address}
        </p>
        <a href={placeLink(place)} target="_blank" rel="noreferrer" className="text-xs font-semibold text-sage-dark hover:underline">
          Google Maps <ExternalLink className="inline h-3 w-3" aria-hidden="true" />
        </a>
      </div>
      {onSave && (
        <button
          type="button"
          onClick={onSave}
          disabled={saved}
          className="rounded-lg p-1.5 text-navy-muted transition hover:bg-sage-light hover:text-sage-dark disabled:text-sage-dark"
          aria-label={saved ? `${place.name} saved` : `Save ${place.name}`}
        >
          {saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
        </button>
      )}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="rounded-lg p-1.5 text-navy-muted transition hover:bg-terracotta-light hover:text-terracotta"
          aria-label={`Remove ${place.name}`}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}
    </li>
  );
}

function MapWorkspace({ tripSummary }) {
  const { trip } = useTripDetail(tripSummary.id);
  const [dayFilter, setDayFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [saved, setSaved] = useState([]);
  const [savedError, setSavedError] = useState("");

  const loadSaved = useCallback(() => {
    api
      .listSavedPlaces(tripSummary.id)
      .then(setSaved)
      .catch((err) => setSavedError(err.message));
  }, [tripSummary.id]);
  useEffect(loadSaved, [loadSaved]);

  const days = useMemo(() => trip?.days ?? [], [trip]);
  const visibleDays = useMemo(
    () => (dayFilter === "all" ? days : days.filter((d) => String(d.dayNumber) === dayFilter)),
    [days, dayFilter],
  );

  const { markers, paths, stops } = useMemo(() => {
    const markerList = [];
    const pathList = [];
    const stopList = [];
    for (const day of visibleDays) {
      const located = mainActivities(day).filter((a) => a.latitude != null && a.longitude != null);
      located.forEach((a, i) => {
        const label = dayFilter === "all" ? `${day.dayNumber}.${i + 1}` : String(i + 1);
        markerList.push({
          id: a.id,
          lat: a.latitude,
          lng: a.longitude,
          label,
          title: a.placeName || a.title,
          subtitle: `Day ${day.dayNumber} · ${a.title}`,
          color: dayColor(day.dayNumber),
          link: mapsLink(a),
        });
        stopList.push({ ...a, label, dayNumber: day.dayNumber });
      });
      pathList.push({ id: day.id, color: dayColor(day.dayNumber), points: located.map((a) => ({ lat: a.latitude, lng: a.longitude })) });
    }
    for (const p of results) {
      if (p.latitude == null) continue;
      markerList.push({ id: `r-${p.googlePlaceId}`, lat: p.latitude, lng: p.longitude, label: "?", title: p.name, subtitle: p.typeLabel, color: SEARCH_COLOR, link: placeLink(p) });
    }
    for (const p of saved) {
      if (p.latitude == null) continue;
      markerList.push({ id: `s-${p.id}`, lat: p.latitude, lng: p.longitude, label: "★", title: p.name, subtitle: "Saved place", color: SAVED_COLOR, link: placeLink(p) });
    }
    return { markers: markerList, paths: pathList, stops: stopList };
  }, [visibleDays, dayFilter, results, saved]);

  // Stable objects so the map only redraws when the data really changes.
  const lat = trip?.latitude;
  const lng = trip?.longitude;
  const center = useMemo(() => (lat != null ? { lat, lng } : null), [lat, lng]);
  const savedIds = new Set(saved.map((p) => p.googlePlaceId));

  const search = async (e) => {
    e.preventDefault();
    if (query.trim().length < 2) return;
    setSearching(true);
    setSearchError(null);
    try {
      const data = await api.searchPlaces(query.trim(), tripSummary.id);
      setResults(data.results);
    } catch (err) {
      setSearchError(err);
      setResults([]);
    } finally {
      setSearching(false);
    }
  };

  const save = async (p) => {
    try {
      const place = await api.savePlace({
        googlePlaceId: p.googlePlaceId,
        name: p.name,
        tripId: tripSummary.id,
        category: (p.typeLabel || "").slice(0, 40),
        address: (p.address || "").slice(0, 300),
        latitude: p.latitude,
        longitude: p.longitude,
        rating: p.rating,
        details: { mapsUrl: p.mapsUrl, weekdayHours: p.weekdayHours, priceLevel: p.priceLevel },
      });
      setSaved((list) => (list.some((x) => x.id === place.id) ? list : [place, ...list]));
    } catch (err) {
      setSavedError(err.message);
    }
  };

  const remove = async (p) => {
    try {
      await api.deleteSavedPlace(p.id);
      setSaved((list) => list.filter((x) => x.id !== p.id));
    } catch (err) {
      setSavedError(err.message);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[20rem_1fr]">
      <aside className="card space-y-6 p-5 lg:max-h-[40rem] lg:overflow-y-auto">
        <form onSubmit={search}>
          <label htmlFor="place-search" className="text-sm font-semibold uppercase tracking-wider text-navy-muted">
            Find places
          </label>
          <div className="relative mt-2">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-muted" aria-hidden="true" />
            <input
              id="place-search"
              className="input pl-10"
              value={query}
              maxLength={120}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. vegetarian ramen"
            />
          </div>
          <Button type="submit" size="sm" variant="primary" loading={searching} className="mt-2 w-full">
            Search near {tripSummary.destination.split(",")[0]}
          </Button>
          {searchError && (
            <p role="alert" className="mt-2 text-xs text-terracotta">
              {searchError.code === "google_not_configured" && <KeyRound className="mr-1 inline h-3 w-3" aria-hidden="true" />}
              {searchError.message}
            </p>
          )}
          {results.length > 0 && (
            <ul className="mt-2 divide-y divide-cream-dark">
              {results.map((p) => (
                <PlaceRow key={p.googlePlaceId} place={p} saved={savedIds.has(p.googlePlaceId)} onSave={() => save(p)} />
              ))}
            </ul>
          )}
        </form>

        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-navy-muted">Itinerary stops</h2>
          {days.length > 0 && (
            <select
              value={dayFilter}
              onChange={(e) => setDayFilter(e.target.value)}
              className="input mt-2 h-10"
              aria-label="Show day"
            >
              <option value="all">All days</option>
              {days.map((d) => (
                <option key={d.id} value={String(d.dayNumber)}>Day {d.dayNumber}</option>
              ))}
            </select>
          )}
          {stops.length === 0 ? (
            <p className="mt-3 rounded-xl bg-cream px-4 py-4 text-center text-sm text-navy-muted">
              {days.length ? "No mapped stops for this selection." : "Generate the itinerary to see its stops here."}
            </p>
          ) : (
            <ol className="mt-3 space-y-2">
              {stops.map((s) => (
                <li key={s.id} className="flex items-start gap-2 text-sm">
                  <span
                    className="mt-0.5 flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-[10px] font-semibold text-white"
                    style={{ backgroundColor: dayColor(s.dayNumber) }}
                  >
                    {s.label}
                  </span>
                  <span className="min-w-0">
                    <a href={mapsLink(s)} target="_blank" rel="noreferrer" className="font-medium hover:underline">
                      {s.placeName || s.title}
                    </a>
                    {s.verified && <BadgeCheck className="ml-1 inline h-3.5 w-3.5 text-sage-dark" aria-label="From Google Places" />}
                    {s.travelMinutesFromPrevious != null && (
                      <span className="block text-xs text-navy-muted">
                        {s.travelMinutesFromPrevious} min {s.travelMode === "walk" ? "walk" : "drive"} from previous
                        {s.travelIsEstimate ? " (est.)" : ""}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>

        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-navy-muted">Saved places</h2>
          {savedError && <p className="mt-2 text-xs text-terracotta">{savedError}</p>}
          {saved.length === 0 ? (
            <p className="mt-2 text-sm text-navy-muted">Search above and bookmark places to keep them here.</p>
          ) : (
            <ul className="divide-y divide-cream-dark">
              {saved.map((p) => (
                <PlaceRow key={p.id} place={p} onRemove={() => remove(p)} />
              ))}
            </ul>
          )}
        </div>
      </aside>

      <section aria-label="Map" className="relative min-h-[28rem] overflow-hidden rounded-card bg-[#e8ecdf] shadow-card lg:min-h-[40rem]">
        {hasMapsKey ? (
          <TripMap center={center} markers={markers} paths={paths} />
        ) : (
          <div className="flex h-full min-h-[inherit] flex-col items-center justify-center p-8 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-sage-dark shadow-card">
              <MapIcon className="h-7 w-7" aria-hidden="true" />
            </div>
            <h2 className="mt-5 text-2xl font-semibold">Interactive map needs a browser key</h2>
            <p className="mt-2 max-w-md text-sm text-navy-muted">
              Add <code>VITE_GOOGLE_MAPS_BROWSER_KEY</code> to <code>frontend/.env</code> and restart{" "}
              <code>npm run dev</code>. Until then, every stop on the left opens in Google Maps.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

export default function ExploreMapPage() {
  const { trip, trips, selectTrip } = useSelectedTrip();

  if (!trip) {
    return (
      <>
        <PageHeader eyebrow="Explore" title="Explore map" />
        <EmptyState
          icon={MapIcon}
          title="Create a trip to explore its map"
          description="Your itinerary's stops, routes between them and places you save appear on an interactive map."
          action={<Button to="/app/trips/new" variant="accent">Create a trip</Button>}
        />
      </>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="Explore"
        title="Explore map"
        description={`Stops, routes and saved places for ${trip.destination}.`}
        actions={<TripSelector trips={trips} trip={trip} onSelect={selectTrip} />}
      />
      <MapWorkspace key={trip.id} tripSummary={trip} />
    </div>
  );
}
