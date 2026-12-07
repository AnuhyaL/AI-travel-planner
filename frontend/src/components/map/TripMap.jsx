import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { MAP_ID, loadGoogleMaps, onMapsAuthError } from "../../lib/maps.js";

function pin(label, color) {
  const el = document.createElement("div");
  el.textContent = label;
  el.style.cssText = `display:flex;align-items:center;justify-content:center;min-width:28px;height:28px;padding:0 6px;border-radius:9999px;background:${color};color:#fff;font:600 12px Inter,system-ui,sans-serif;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.3)`;
  return el;
}

/**
 * Interactive Google Map.
 * markers: [{ id, lat, lng, label, title, subtitle, color, link }]
 * paths:   [{ id, color, points: [{lat, lng}] }]
 */
export default function TripMap({ center, markers, paths }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const overlaysRef = useRef([]);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => onMapsAuthError(setError), []);

  useEffect(() => {
    let cancelled = false;
    loadGoogleMaps()
      .then(async (maps) => {
        const { Map } = await maps.importLibrary("maps");
        if (cancelled || mapRef.current) return;
        mapRef.current = new Map(containerRef.current, {
          center: center ?? { lat: 20, lng: 0 },
          zoom: center ? 12 : 2,
          mapId: MAP_ID,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
        });
        setReady(true);
      })
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
    // The map is created once; markers update below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    (async () => {
      const maps = window.google.maps;
      const { AdvancedMarkerElement } = await maps.importLibrary("marker");
      const { Polyline, InfoWindow } = await maps.importLibrary("maps");
      const { LatLngBounds } = await maps.importLibrary("core");
      if (cancelled) return;

      // Polylines use setMap(null); advanced markers are removed by setting map to null.
      overlaysRef.current.forEach((o) => (typeof o.setMap === "function" ? o.setMap(null) : (o.map = null)));
      overlaysRef.current = [];
      const map = mapRef.current;
      const info = new InfoWindow();
      const bounds = new LatLngBounds();

      for (const path of paths) {
        if (path.points.length < 2) continue;
        const line = new Polyline({
          path: path.points,
          strokeColor: path.color,
          strokeOpacity: 0.8,
          strokeWeight: 3,
          map,
        });
        overlaysRef.current.push(line);
      }
      for (const m of markers) {
        const marker = new AdvancedMarkerElement({
          map,
          position: { lat: m.lat, lng: m.lng },
          title: m.title,
          content: pin(m.label, m.color),
        });
        marker.addListener("click", () => {
          const box = document.createElement("div");
          box.style.cssText = "font:14px Inter,system-ui,sans-serif;max-width:220px";
          const title = document.createElement("strong");
          title.textContent = m.title;
          box.appendChild(title);
          if (m.subtitle) {
            const sub = document.createElement("div");
            sub.style.cssText = "color:#5a6780;margin-top:2px";
            sub.textContent = m.subtitle;
            box.appendChild(sub);
          }
          if (m.link) {
            const a = document.createElement("a");
            a.href = m.link;
            a.target = "_blank";
            a.rel = "noreferrer";
            a.textContent = "Open in Google Maps";
            a.style.cssText = "display:inline-block;margin-top:6px;color:#557359;font-weight:600";
            box.appendChild(a);
          }
          info.setContent(box);
          info.open({ map, anchor: marker });
        });
        overlaysRef.current.push(marker);
        bounds.extend({ lat: m.lat, lng: m.lng });
      }
      if (markers.length > 1) map.fitBounds(bounds, 48);
      else if (markers.length === 1) {
        map.setCenter({ lat: markers[0].lat, lng: markers[0].lng });
        map.setZoom(14);
      } else if (center) {
        map.setCenter(center);
        map.setZoom(12);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ready, markers, paths, center]);

  return (
    <div className="relative h-full min-h-[inherit]">
      <div ref={containerRef} className="absolute inset-0" aria-label="Map of trip places" />
      {!ready && !error && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#e8ecdf]" role="status">
          <Loader2 className="h-6 w-6 animate-spin text-sage" aria-hidden="true" />
        </div>
      )}
      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#e8ecdf] p-8">
          <p className="flex max-w-md items-start gap-2 rounded-2xl bg-white p-4 text-sm text-terracotta shadow-card">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {error}
          </p>
        </div>
      )}
    </div>
  );
}
