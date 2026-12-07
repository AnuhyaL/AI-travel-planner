// Photos hosted by Unsplash (free to use under the Unsplash License; hotlinking
// their CDN is the method Unsplash asks for). Captions were checked against each photo.

const unsplash = (id, width = 1600) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${width}&q=75`;

export const HERO_IMAGE = {
  src: unsplash("1501785888041-af3ef285b470", 2000),
  alt: "Turquoise alpine lake surrounded by forested mountains",
};

export const AUTH_IMAGE = {
  src: unsplash("1476514525535-07fb3b4ae5f1", 1400),
  alt: "Bow of a wooden boat on Lago di Braies in the Dolomites",
};

export const PLANNING_IMAGE = {
  src: unsplash("1488646953014-85cb44e25828", 1200),
  alt: "Map, camera, notebook and travel guides laid out on a table",
};

export const ROAD_TRIP_IMAGE = {
  src: unsplash("1469854523086-cc02fe5d8800", 1200),
  alt: "Yellow camper van on a desert road between red rock formations",
};

export const INSPIRATION = [
  { name: "Kyoto", country: "Japan", tag: "Cultural", src: unsplash("1493976040374-85c8e12f0c0e", 900), alt: "Traditional street in Kyoto leading to a five-storey pagoda" },
  { name: "Paris", country: "France", tag: "Historical", src: unsplash("1502602898657-3e91760cbb34", 900), alt: "Eiffel Tower above the Seine at dusk" },
  { name: "Santorini", country: "Greece", tag: "Relaxed", src: unsplash("1530841377377-3ff06c0ca713", 900), alt: "White church with blue domes overlooking the Aegean Sea" },
  { name: "Ha Long Bay", country: "Vietnam", tag: "Nature", src: unsplash("1528127269322-539801943592", 900), alt: "Limestone islands and boats in Ha Long Bay" },
  { name: "Venice", country: "Italy", tag: "Food-focused", src: unsplash("1523906834658-6e24ef2386f9", 900), alt: "Gondola on the Grand Canal near the Rialto Bridge" },
  { name: "Agra", country: "India", tag: "Historical", src: unsplash("1524492412937-b28074a5d7da", 900), alt: "The Taj Mahal reflected in its long garden pool" },
  { name: "Bali", country: "Indonesia", tag: "Cultural", src: unsplash("1537996194471-e657df975ab4", 900), alt: "Ulun Danu Beratan temple on a calm lake in Bali" },
  { name: "Dubai", country: "UAE", tag: "Luxury", src: unsplash("1512453979798-5ea266f8880c", 900), alt: "Dubai skyline with the Burj Khalifa at sunset" },
];
