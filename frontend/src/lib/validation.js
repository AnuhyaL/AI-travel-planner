// Client-side validation gives instant feedback. The backend validates again
// with Pydantic. Never trust the browser alone.

import { diffInDays, todayISO } from "./dates.js";

export const LIMITS = {
  maxTripDays: 30,
  maxTravelers: 20,
  maxBudget: 100_000_000,
  maxListItems: 15,
  maxTextLength: 500,
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email) {
  if (!email.trim()) return "Email is required.";
  if (!EMAIL_RE.test(email.trim())) return "Enter a valid email address.";
  return null;
}

export function validatePassword(password) {
  if (!password) return "Password is required.";
  if (password.length < 8) return "Use at least 8 characters.";
  return null;
}

/** Returns an object of field → message. Empty object means valid. */
export function validateTrip(form, { isEditing = false } = {}) {
  const errors = {};
  const today = todayISO();

  const destination = form.destination.trim();
  if (destination.length < 2) errors.destination = "Enter a destination (city, region or country).";
  else if (destination.length > 120) errors.destination = "Keep the destination under 120 characters.";

  if (!form.startDate) errors.startDate = "Pick a start date.";
  else if (!isEditing && form.startDate < today) errors.startDate = "The start date can't be in the past.";

  if (!form.endDate) errors.endDate = "Pick an end date.";
  else if (form.startDate && form.endDate < form.startDate) errors.endDate = "End date must be on or after the start date.";
  else if (form.startDate && diffInDays(form.startDate, form.endDate) + 1 > LIMITS.maxTripDays)
    errors.endDate = `Trips can be up to ${LIMITS.maxTripDays} days.`;

  const budget = Number(form.budget);
  if (form.budget === "" || Number.isNaN(budget)) errors.budget = "Enter your total budget.";
  else if (budget <= 0) errors.budget = "Budget must be more than zero.";
  else if (budget > LIMITS.maxBudget) errors.budget = "That budget is too large.";

  const travelers = Number(form.travelers);
  if (!Number.isInteger(travelers) || travelers < 1) errors.travelers = "At least 1 traveler.";
  else if (travelers > LIMITS.maxTravelers) errors.travelers = `Up to ${LIMITS.maxTravelers} travelers.`;

  if (form.travelStyles.length === 0) errors.travelStyles = "Choose at least one travel style.";

  if (form.notes.length > LIMITS.maxTextLength)
    errors.notes = `Keep notes under ${LIMITS.maxTextLength} characters.`;

  return errors;
}
