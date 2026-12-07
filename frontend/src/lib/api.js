// Talks to the FastAPI backend. Every request automatically carries the
// signed-in user's Supabase access token, which the backend verifies.
// Errors always arrive as {"error": {"code", "message", "details"}}.

import { supabase } from "./supabase.js";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "";

export class ApiError extends Error {
  constructor(message, { status, code, details } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function accessToken() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function apiRequest(path, { method = "GET", body, signal, auth = true } = {}) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (auth) {
    const token = await accessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err.name === "AbortError") throw err;
    throw new ApiError("Cannot reach the TripWise server. Is the backend running?", {
      status: 0,
      code: "network_error",
    });
  }

  if (response.status === 204) return null;
  const isJson = response.headers.get("content-type")?.includes("application/json");
  const data = isJson ? await response.json() : null;

  if (!response.ok) {
    const error = data?.error;
    throw new ApiError(error?.message || `Request failed (${response.status})`, {
      status: response.status,
      code: error?.code || "http_error",
      details: error?.details,
    });
  }
  return data;
}

// ---- Health (public) ----
export const getHealth = (options) => apiRequest("/health", { ...options, auth: false });
export const getDatabaseHealth = (options) => apiRequest("/health/db", { ...options, auth: false });

// ---- Profile ----
export const getMe = (options) => apiRequest("/auth/me", options);
export const updateMe = (body) => apiRequest("/users/me", { method: "PUT", body });

// ---- Trips ----
export const listTrips = (options) => apiRequest("/trips", options);
export const createTrip = (body) => apiRequest("/trips", { method: "POST", body });
export const updateTrip = (id, body) => apiRequest(`/trips/${id}`, { method: "PUT", body });
export const deleteTrip = (id) => apiRequest(`/trips/${id}`, { method: "DELETE" });
export const duplicateTrip = (id) => apiRequest(`/trips/${id}/duplicate`, { method: "POST" });

// ---- Actual expenses ----
export const addExpense = (tripId, body) => apiRequest(`/trips/${tripId}/expenses`, { method: "POST", body });
export const deleteExpense = (tripId, expenseId) =>
  apiRequest(`/trips/${tripId}/expenses/${expenseId}`, { method: "DELETE" });

// ---- Trip detail and AI planning (Claude) ----
export const getTrip = (id, options) => apiRequest(`/trips/${id}`, options);
export const generateItinerary = (id, body) =>
  apiRequest(`/trips/${id}/itinerary/generate`, { method: "POST", body });
export const regenerateDay = (id, dayNumber, body) =>
  apiRequest(`/trips/${id}/days/${dayNumber}/regenerate`, { method: "POST", body });
export const swapBackup = (id, dayNumber, body) =>
  apiRequest(`/trips/${id}/days/${dayNumber}/swap`, { method: "POST", body });
export const optimizeTrip = (id) => apiRequest(`/trips/${id}/optimize`, { method: "POST" });

// ---- Weather (Open-Meteo, through the backend) ----
export const getTripWeather = (id, options) => apiRequest(`/trips/${id}/weather`, options);
export const refreshWeather = (id) => apiRequest(`/trips/${id}/weather/refresh`, { method: "POST" });

// ---- Budget planner ----
export const getTripBudget = (id, options) => apiRequest(`/trips/${id}/budget`, options);

// ---- Assistant chat ----
export const getChat = (id, options) => apiRequest(`/trips/${id}/chat`, options);
export const sendChat = (id, message) => apiRequest(`/trips/${id}/chat`, { method: "POST", body: { message } });
export const clearChat = (id) => apiRequest(`/trips/${id}/chat`, { method: "DELETE" });

// ---- Places (Google Places through the backend; the server key never reaches the browser) ----
export const searchPlaces = (q, tripId, options) => {
  const params = new URLSearchParams({ q });
  if (tripId) params.set("tripId", tripId);
  return apiRequest(`/places/search?${params}`, options);
};
export const listSavedPlaces = (tripId, options) =>
  apiRequest(`/places/saved${tripId ? `?tripId=${encodeURIComponent(tripId)}` : ""}`, options);
export const savePlace = (body) => apiRequest("/places/saved", { method: "POST", body });
export const deleteSavedPlace = (id) => apiRequest(`/places/saved/${id}`, { method: "DELETE" });
