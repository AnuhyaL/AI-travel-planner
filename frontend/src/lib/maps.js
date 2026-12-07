// Loads the Google Maps JavaScript API once, with the restricted BROWSER key.
// (The server key for Places/Routes stays on the backend.)

const BROWSER_KEY = import.meta.env.VITE_GOOGLE_MAPS_BROWSER_KEY || "";
// Advanced markers need a Map ID. "DEMO_MAP_ID" works for development;
// create your own in Google Cloud (Map Management) for production.
export const MAP_ID = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || "DEMO_MAP_ID";

export const hasMapsKey = Boolean(BROWSER_KEY);

let loading = null;
let authError = null;
const authListeners = new Set();

export function onMapsAuthError(listener) {
  authListeners.add(listener);
  if (authError) listener(authError);
  return () => authListeners.delete(listener);
}

export function loadGoogleMaps() {
  if (!BROWSER_KEY) return Promise.reject(new Error("No Google Maps browser key configured."));
  if (window.google?.maps?.importLibrary) return Promise.resolve(window.google.maps);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const callback = "__tripwiseMapsReady";
      window[callback] = () => resolve(window.google.maps);
      // Google calls this when the key is invalid or not allowed for this site.
      window.gm_authFailure = () => {
        authError = "Google Maps rejected the browser key. Check its HTTP referrer restrictions and that the Maps JavaScript API is enabled.";
        authListeners.forEach((l) => l(authError));
      };
      const params = new URLSearchParams({ key: BROWSER_KEY, v: "weekly", loading: "async", callback });
      const script = document.createElement("script");
      script.src = `https://maps.googleapis.com/maps/api/js?${params}`;
      script.async = true;
      script.onerror = () => {
        loading = null;
        reject(new Error("Google Maps couldn't load. Check your internet connection."));
      };
      document.head.appendChild(script);
    });
  }
  return loading;
}

// Day colours (same validated palette as the budget charts).
export const DAY_COLORS = ["#3b75b8", "#e0703a", "#1fa386", "#e5a823", "#c4609a"];
export const dayColor = (dayNumber) => DAY_COLORS[(dayNumber - 1) % DAY_COLORS.length];
