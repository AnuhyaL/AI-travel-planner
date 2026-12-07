// Choice lists used by the trip form and profile. The `value` strings are what
// gets stored and later sent to the backend / AI, so keep them stable.

export const TRAVEL_STYLES = [
  { value: "relaxed", label: "Relaxed", description: "Slow mornings, fewer stops" },
  { value: "adventurous", label: "Adventurous", description: "Hikes, thrills, exploring" },
  { value: "food", label: "Food-focused", description: "Markets, local cuisine" },
  { value: "historical", label: "Historical", description: "Monuments and museums" },
  { value: "cultural", label: "Cultural", description: "Arts, traditions, locals" },
  { value: "nature", label: "Nature", description: "Parks, views, outdoors" },
  { value: "luxury", label: "Luxury", description: "Premium stays and dining" },
  { value: "budget", label: "Budget-friendly", description: "Great value, smart savings" },
];

export const ACTIVITY_OPTIONS = [
  "Museums",
  "Street food",
  "Fine dining",
  "Hiking",
  "Beaches",
  "Shopping",
  "Nightlife",
  "Photography",
  "Temples & heritage",
  "Local markets",
  "Wildlife",
  "Art galleries",
  "Water sports",
  "Cooking classes",
  "Live music",
  "Spa & wellness",
];

export const DIETARY_OPTIONS = [
  "Vegetarian",
  "Vegan",
  "Halal",
  "Kosher",
  "Gluten-free",
  "Dairy-free",
  "Nut allergy",
  "Jain",
];

export const ACCOMMODATION_OPTIONS = [
  { value: "", label: "No preference" },
  { value: "hostel", label: "Hostel" },
  { value: "budget_hotel", label: "Budget hotel" },
  { value: "mid_hotel", label: "Mid-range hotel" },
  { value: "boutique", label: "Boutique hotel" },
  { value: "luxury_hotel", label: "Luxury hotel / resort" },
  { value: "apartment", label: "Apartment / homestay" },
];

export const CURRENCIES = ["USD", "EUR", "GBP", "INR", "JPY", "AUD", "CAD", "SGD", "AED", "THB"];

export function labelFor(list, value) {
  return list.find((item) => item.value === value)?.label ?? value;
}
