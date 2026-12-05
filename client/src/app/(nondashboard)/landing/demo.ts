import type { SearchIntentResponse } from "@/lib/searchIntent";

// The opening sentence. Its parse is fixed here so the intro is instant and
// costs nothing; Claude is called only for sentences visitors type.
export const DEMO_SENTENCE = "a quiet 2-bed near downtown under $2k, dog friendly";

export const DEMO_INTENT: SearchIntentResponse = {
  filters: {
    beds: 2,
    baths: null,
    priceMin: null,
    priceMax: 2000,
    propertyType: null,
    amenities: [],
    highlights: ["QuietNeighborhood"],
    petsAllowed: true,
  },
  phrases: [
    { text: "quiet", field: "highlights", label: "Quiet street" },
    { text: "2-bed", field: "beds", label: "2 beds" },
    { text: "near downtown", field: "place", label: "Near Downtown" },
    { text: "under $2k", field: "priceMax", label: "Up to $2,000/mo" },
    { text: "dog friendly", field: "petsAllowed", label: "Dogs allowed" },
  ],
  location: {
    label: "Downtown",
    coordinates: [-118.2437, 34.0522],
    radiusKm: 3,
  },
};
