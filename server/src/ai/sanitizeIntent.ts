import type { IntentField, IntentPhrase, RawIntent } from "./intentSchema";

const clamp = (
  value: number | null,
  min: number,
  max: number,
  step?: number
): number | null => {
  if (value === null || !Number.isFinite(value)) return null;
  const stepped = step ? Math.round(value / step) * step : value;
  return Math.min(max, Math.max(min, stepped));
};

const unique = <T>(items: T[]): T[] => [...new Set(items)];

const fieldHasValue = (intent: RawIntent, field: IntentField): boolean => {
  const value = intent[field];
  if (Array.isArray(value)) return value.length > 0;
  return value !== null;
};

// Finds the phrase in the input ignoring case and returns the input's own slice.
const matchInInput = (text: string, input: string): string | null => {
  const needle = text.trim();
  if (!needle) return null;
  const at = input.toLowerCase().indexOf(needle.toLowerCase());
  return at === -1 ? null : input.slice(at, at + needle.length);
};

export const sanitizeIntent = (raw: RawIntent, input: string): RawIntent => {
  let priceMin = clamp(raw.priceMin, 0, 50000);
  let priceMax = clamp(raw.priceMax, 0, 50000);
  if (priceMin !== null && priceMax !== null && priceMin > priceMax) {
    [priceMin, priceMax] = [priceMax, priceMin];
  }

  const place = raw.place?.trim() ? raw.place.trim() : null;

  const intent: RawIntent = {
    ...raw,
    // beds is a minimum, so 0 (a studio) narrows nothing; only
    // petsAllowed=true is sent as a filter. Both would leave a chip that
    // filters nothing, so they become null and their phrases drop below.
    beds: clamp(raw.beds, 0, 10, 0.5) || null,
    baths: clamp(raw.baths, 0, 10, 0.5),
    priceMin,
    priceMax,
    amenities: unique(raw.amenities),
    highlights: unique(raw.highlights),
    place,
    nearness: place ? raw.nearness : null,
    petsAllowed: raw.petsAllowed === true ? true : null,
    phrases: [],
  };

  intent.phrases = raw.phrases.flatMap((phrase): IntentPhrase[] => {
    const text = matchInInput(phrase.text, input);
    if (!text || !fieldHasValue(intent, phrase.field)) return [];
    return [{ ...phrase, text }];
  });

  return intent;
};
