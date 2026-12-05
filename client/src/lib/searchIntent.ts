import { cleanParams } from "@/lib/utils";
import type { FiltersState } from "@/state";

// Mirrors the server's SearchIntentResponse (server/src/ai/intentSchema.ts).
export type IntentField =
  | "beds"
  | "baths"
  | "priceMin"
  | "priceMax"
  | "propertyType"
  | "amenities"
  | "highlights"
  | "petsAllowed"
  | "place"
  | "nearness";

export type IntentPhrase = { text: string; field: IntentField; label: string };

export type IntentFilters = {
  beds: number | null;
  baths: number | null;
  priceMin: number | null;
  priceMax: number | null;
  propertyType: string | null;
  amenities: string[];
  highlights: string[];
  petsAllowed: boolean | null;
};

export type IntentLocation = {
  label: string;
  coordinates: [number, number];
  radiusKm: number;
};

export type SearchIntentResponse = {
  filters: IntentFilters;
  phrases: IntentPhrase[];
  location: IntentLocation | null;
};

export const FIELD_ROW_LABEL: Record<IntentField, string> = {
  beds: "Bedrooms",
  baths: "Bathrooms",
  priceMin: "Budget",
  priceMax: "Budget",
  propertyType: "Type",
  amenities: "Amenities",
  highlights: "Feel",
  petsAllowed: "Pets",
  place: "Area",
  nearness: "Area",
};

export const intentToFilters = ({
  filters,
  location,
}: SearchIntentResponse): Partial<FiltersState> => ({
  beds: filters.beds === null ? "any" : String(filters.beds),
  baths: filters.baths === null ? "any" : String(filters.baths),
  priceRange:
    filters.priceMin === null && filters.priceMax === null
      ? [null, null]
      : ([filters.priceMin, filters.priceMax] as [number, number]),
  propertyType: filters.propertyType ?? "any",
  amenities: filters.amenities,
  highlights: filters.highlights,
  petsAllowed: filters.petsAllowed,
  ...(location
    ? { location: location.label, coordinates: location.coordinates }
    : {}),
  radiusKm: location?.radiusKm ?? null,
});

export const filtersToSearchHref = (filters: Partial<FiltersState>): string => {
  const params = new URLSearchParams();
  Object.entries(cleanParams(filters)).forEach(([key, value]) => {
    params.set(key, Array.isArray(value) ? value.join(",") : String(value));
  });
  return `/search?${params.toString()}`;
};

export type SentenceSegment = { text: string; phrase?: number };

// Splits the sentence into plain text and phrase segments. Each phrase claims
// its first occurrence that doesn't overlap an earlier claim.
export const segmentSentence = (
  text: string,
  phrases: IntentPhrase[]
): SentenceSegment[] => {
  const claims: { start: number; end: number; phrase: number }[] = [];
  phrases.forEach((phrase, index) => {
    if (!phrase.text) return;
    let from = 0;
    while (from <= text.length) {
      const start = text.indexOf(phrase.text, from);
      if (start === -1) return;
      const end = start + phrase.text.length;
      if (!claims.some((c) => start < c.end && end > c.start)) {
        claims.push({ start, end, phrase: index });
        return;
      }
      from = start + 1;
    }
  });

  claims.sort((a, b) => a.start - b.start);
  const segments: SentenceSegment[] = [];
  let at = 0;
  for (const { start, end, phrase } of claims) {
    if (start > at) segments.push({ text: text.slice(at, start) });
    segments.push({ text: text.slice(start, end), phrase });
    at = end;
  }
  if (at < text.length) segments.push({ text: text.slice(at) });
  return segments;
};

export const hasUsableFilters = ({ filters, location }: SearchIntentResponse) =>
  location !== null ||
  filters.amenities.length > 0 ||
  filters.highlights.length > 0 ||
  [
    filters.beds,
    filters.baths,
    filters.priceMin,
    filters.priceMax,
    filters.propertyType,
    filters.petsAllowed,
  ].some((value) => value !== null);
