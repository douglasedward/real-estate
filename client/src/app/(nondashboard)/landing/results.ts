import type { Property } from "@/types/prismaTypes";
import type { IntentLocation } from "@/lib/searchIntent";

// GET /properties returns each property with its location joined in.
export type Listing = Property & {
  location: {
    city: string;
    coordinates: { longitude: number; latitude: number };
  };
};

export type Panel = { listing: Listing; match: boolean };

const MAX_PANELS = 6;
const MIN_PANELS = 3;
const EARTH_RADIUS_KM = 6371;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

// Great-circle distance between two [lng, lat] points.
export function haversineKm([lng1, lat1]: [number, number], [lng2, lat2]: [number, number]) {
  const dLat = radians(lat2 - lat1);
  const dLng = radians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
}

// Up to six matches. Fewer than three are topped up with the newest homes
// that did not match, so the section always has something to run through.
export function pickPanels(matches: Listing[], newest: Listing[]): Panel[] {
  const panels: Panel[] = matches.slice(0, MAX_PANELS).map((listing) => ({ listing, match: true }));
  if (panels.length >= MIN_PANELS) return panels;
  const taken = new Set(panels.map((p) => p.listing.id));
  const fillers = newest
    .filter((listing) => !taken.has(listing.id))
    .sort((a, b) => new Date(b.postedDate).getTime() - new Date(a.postedDate).getTime())
    .slice(0, MIN_PANELS - panels.length)
    .map((listing) => ({ listing, match: false }));
  return [...panels, ...fillers];
}

export function resultsTitle(count: number) {
  if (count === 0) return { count: "No homes yet,", soft: "here are the newest." };
  return { count: count === 1 ? "1 home" : `${count} homes`, soft: "said yes." };
}

export function panelMeta(listing: Listing, place: IntentLocation | null) {
  const parts = [listing.location.city];
  if (place) {
    const { longitude, latitude } = listing.location.coordinates;
    const km = haversineKm([longitude, latitude], place.coordinates);
    parts.push(`${km.toFixed(1)} km from ${place.label}`);
  }
  parts.push(`${listing.beds} bd`, `${listing.baths} ba`);
  return parts.join(" · ");
}
