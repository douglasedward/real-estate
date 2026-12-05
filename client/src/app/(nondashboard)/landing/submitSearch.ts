import type { FiltersState } from "@/state";
import {
  filtersToSearchHref,
  hasUsableFilters,
  intentToFilters,
  type SearchIntentResponse,
} from "@/lib/searchIntent";

export const ADD_MORE_NOTE =
  "Add a little more: a budget, a place or a number of bedrooms.";

export type SubmitOutcome =
  | { kind: "search"; filters: Partial<FiltersState>; href: string }
  | { kind: "note" };

type Geocode = (text: string) => Promise<[number, number] | null>;

const LA_PROXIMITY = "-118.2437,34.0522";

// What Search does with a sentence. `intent` is null when the reader was
// unavailable or rate limited; the sentence is then tried as a place name,
// which is what the old hero search did.
export async function resolveSubmit(
  text: string,
  intent: SearchIntentResponse | null,
  geocode: Geocode
): Promise<SubmitOutcome> {
  const sentence = text.trim();
  if (intent) {
    if (!hasUsableFilters(intent)) return { kind: "note" };
    const filters = intentToFilters(intent);
    return { kind: "search", filters, href: filtersToSearchHref(filters) };
  }
  const coordinates = await geocode(sentence);
  if (!coordinates) return { kind: "note" };
  const filters: Partial<FiltersState> = { location: sentence, coordinates };
  return { kind: "search", filters, href: filtersToSearchHref(filters) };
}

// Mapbox forward geocoding from the browser. Never throws.
export async function geocodeText(
  text: string,
  fetcher: typeof fetch = fetch,
  token: string | undefined = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN
): Promise<[number, number] | null> {
  if (!token) return null;
  const url = new URL(
    `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(text)}.json`
  );
  url.searchParams.set("access_token", token);
  url.searchParams.set("proximity", LA_PROXIMITY);
  url.searchParams.set("limit", "1");
  try {
    const response = await fetcher(url.toString());
    if (!response.ok) return null;
    const data = (await response.json()) as { features?: { center?: [number, number] }[] };
    const center = data.features?.[0]?.center;
    return Array.isArray(center) && center.length === 2 ? center : null;
  } catch {
    return null;
  }
}
