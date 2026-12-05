import type { PropertyType } from "@prisma/client";

export type Neighbourhood = {
  name: string;
  center: [number, number]; // [lng, lat]
  spreadKm: number;
  count: number;
  postalCodes: string[];
  streets: string[];
  priceBand: [number, number];
  // Property types other than Apartment; the rest of `count` are apartments.
  types: Partial<Record<Exclude<PropertyType, "Apartment">, number>>;
  odds: { quiet: number; transit: number; view: number; renovated: number };
  transitNote: string;
  viewNote: string;
};

export const NEIGHBOURHOODS: Neighbourhood[] = [
  {
    name: "Downtown",
    center: [-118.2437, 34.0522],
    spreadKm: 1.6,
    count: 15,
    postalCodes: ["90012", "90013", "90014", "90015", "90017", "90071"],
    streets: ["S Spring St", "S Broadway", "W 7th St", "S Hope St", "S Main St", "E 3rd St"],
    priceBand: [1600, 3800],
    types: { Rooms: 1 },
    odds: { quiet: 0.3, transit: 0.8, view: 0.35, renovated: 0.3 },
    transitNote: "Pershing Square and 7th St/Metro Center stations are a short walk away.",
    viewNote: "the downtown skyline",
  },
  {
    name: "Koreatown",
    center: [-118.3009, 34.0618],
    spreadKm: 1.4,
    count: 9,
    postalCodes: ["90005", "90006", "90010", "90020"],
    streets: ["S Catalina St", "S Serrano Ave", "W 6th St", "S Normandie Ave", "S Kingsley Dr"],
    priceBand: [1300, 2800],
    types: { Rooms: 2, Townhouse: 1 },
    odds: { quiet: 0.15, transit: 0.75, view: 0.15, renovated: 0.3 },
    transitNote: "Wilshire/Vermont and Wilshire/Normandie stations are nearby.",
    viewNote: "the Hollywood Hills",
  },
  {
    name: "Silver Lake",
    center: [-118.2702, 34.0869],
    spreadKm: 1.5,
    count: 8,
    postalCodes: ["90026", "90039"],
    streets: ["Silver Lake Blvd", "Griffith Park Blvd", "Effie St", "Lucile Ave", "Hyperion Ave"],
    priceBand: [1800, 4200],
    types: { Villa: 1, Townhouse: 1, Cottage: 1, Tinyhouse: 1 },
    odds: { quiet: 0.45, transit: 0.25, view: 0.4, renovated: 0.3 },
    transitNote: "Bus lines on Sunset Blvd connect to the Red Line in a few stops.",
    viewNote: "the reservoir and the hills around it",
  },
  {
    name: "Echo Park",
    center: [-118.2606, 34.0782],
    spreadKm: 1.2,
    count: 8,
    postalCodes: ["90026"],
    streets: ["Echo Park Ave", "Logan St", "Laguna Ave", "Baxter St", "Montana St"],
    priceBand: [1500, 3400],
    types: { Townhouse: 1, Cottage: 1, Tinyhouse: 1 },
    odds: { quiet: 0.4, transit: 0.3, view: 0.35, renovated: 0.3 },
    transitNote: "Downtown is ten minutes away by bus on Sunset Blvd.",
    viewNote: "Echo Park Lake and the downtown towers",
  },
  {
    name: "Santa Monica",
    center: [-118.4912, 34.0195],
    spreadKm: 1.8,
    count: 8,
    postalCodes: ["90401", "90402", "90403", "90405"],
    streets: ["Ocean Ave", "Montana Ave", "Wilshire Blvd", "4th St", "Pico Blvd"],
    priceBand: [2600, 6000],
    types: { Villa: 2, Townhouse: 1 },
    odds: { quiet: 0.35, transit: 0.35, view: 0.5, renovated: 0.3 },
    transitNote: "The E Line's Downtown Santa Monica station is close by.",
    viewNote: "the ocean",
  },
  {
    name: "Venice",
    center: [-118.4695, 33.985],
    spreadKm: 1.4,
    count: 7,
    postalCodes: ["90291"],
    streets: ["Abbot Kinney Blvd", "Rose Ave", "Main St", "Electric Ave", "Venice Blvd"],
    priceBand: [2400, 5800],
    types: { Villa: 1, Cottage: 1, Tinyhouse: 1, Rooms: 1 },
    odds: { quiet: 0.3, transit: 0.15, view: 0.4, renovated: 0.3 },
    transitNote: "Big Blue Bus lines run along Main St and Lincoln Blvd.",
    viewNote: "the canals",
  },
  {
    name: "Pasadena",
    center: [-118.1445, 34.1478],
    spreadKm: 2,
    count: 7,
    postalCodes: ["91101", "91103", "91105", "91106"],
    streets: ["E Colorado Blvd", "S Lake Ave", "N Los Robles Ave", "S Marengo Ave", "E California Blvd"],
    priceBand: [1700, 4200],
    types: { Villa: 2, Townhouse: 1, Cottage: 1 },
    odds: { quiet: 0.55, transit: 0.4, view: 0.2, renovated: 0.3 },
    transitNote: "Memorial Park and Lake stations on the A Line are close.",
    viewNote: "the San Gabriel Mountains",
  },
  {
    name: "West Hollywood",
    center: [-118.3617, 34.09],
    spreadKm: 1.3,
    count: 7,
    postalCodes: ["90046", "90048", "90069"],
    streets: ["N Fairfax Ave", "Santa Monica Blvd", "N Kings Rd", "Fountain Ave", "N Crescent Heights Blvd"],
    priceBand: [2200, 5200],
    types: { Villa: 1, Townhouse: 1 },
    odds: { quiet: 0.3, transit: 0.3, view: 0.35, renovated: 0.3 },
    transitNote: "Frequent buses run along Santa Monica Blvd.",
    viewNote: "the Hollywood Hills",
  },
  {
    name: "Highland Park",
    center: [-118.1923, 34.1115],
    spreadKm: 1.5,
    count: 6,
    postalCodes: ["90042"],
    streets: ["N Figueroa St", "York Blvd", "Avenue 56", "Monte Vista St", "Aldama St"],
    priceBand: [1400, 3200],
    types: { Cottage: 2, Townhouse: 1, Tinyhouse: 1 },
    odds: { quiet: 0.5, transit: 0.45, view: 0.25, renovated: 0.3 },
    transitNote: "The Highland Park station on the A Line is within walking distance.",
    viewNote: "the Arroyo Seco hills",
  },
  {
    name: "Culver City",
    center: [-118.3965, 34.0211],
    spreadKm: 1.6,
    count: 6,
    postalCodes: ["90230", "90232"],
    streets: ["Washington Blvd", "Culver Blvd", "Motor Ave", "Overland Ave", "Main St"],
    priceBand: [2000, 4600],
    types: { Villa: 1, Townhouse: 1 },
    odds: { quiet: 0.4, transit: 0.5, view: 0.15, renovated: 0.3 },
    transitNote: "The E Line's Culver City station is nearby.",
    viewNote: "the Baldwin Hills",
  },
];

// The demo sentence: "a quiet 2-bed near downtown under $2k, dog friendly".
// These Downtown listings are generated to match it, so the landing page shows
// a believable result count for its opening sentence.
export const DEMO_MATCHES_IN_DOWNTOWN = 10;

// Near misses: homes that match the demo sentence on every criterion but one,
// so removing any one of its filters on /search changes the count. "place"
// misses sit outside the 3 km Downtown radius.
export type DemoMiss = "beds" | "price" | "quiet" | "pets" | "place";
export const DEMO_NEAR_MISSES: Record<string, DemoMiss[]> = {
  Downtown: ["beds", "price", "quiet", "pets"],
  Koreatown: ["place"],
};
