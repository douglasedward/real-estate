import type { RequestHandler } from "express";
import type { geocodePlace } from "../ai/geocode";
import type { LruCache } from "../ai/lruCache";
import type { RawIntent, SearchIntentResponse } from "../ai/intentSchema";
import { sanitizeIntent } from "../ai/sanitizeIntent";

export type SearchIntentDeps = {
  parse: (text: string) => Promise<RawIntent>;
  geocode: typeof geocodePlace;
  cache: LruCache<SearchIntentResponse>;
};

const MIN_LENGTH = 3;
const MAX_LENGTH = 280;

export const cacheKey = (text: string) => text.toLowerCase().replace(/\s+/g, " ");

export const createSearchIntentHandler =
  ({ parse, geocode, cache }: SearchIntentDeps): RequestHandler =>
  async (req, res) => {
    const raw = req.body?.text;
    const text = typeof raw === "string" ? raw.trim() : "";
    if (text.length < MIN_LENGTH || text.length > MAX_LENGTH) {
      res.status(400).json({
        message: `text must be ${MIN_LENGTH} to ${MAX_LENGTH} characters`,
      });
      return;
    }

    const key = cacheKey(text);
    const cached = cache.get(key);
    if (cached) {
      res.status(200).json(cached);
      return;
    }

    let intent: RawIntent;
    try {
      intent = sanitizeIntent(await parse(text), text);
    } catch {
      // The client falls back to a plain location search.
      res.status(503).json({ message: "unavailable" });
      return;
    }

    const { place, nearness, ...rest } = intent;
    const location = place ? await geocode(place, nearness) : null;
    // A place that did not geocode filters nothing, so its chip goes too.
    const phrases =
      place && !location
        ? intent.phrases.filter((p) => p.field !== "place" && p.field !== "nearness")
        : intent.phrases;
    const response: SearchIntentResponse = {
      filters: {
        beds: rest.beds,
        baths: rest.baths,
        priceMin: rest.priceMin,
        priceMax: rest.priceMax,
        propertyType: rest.propertyType,
        amenities: rest.amenities,
        highlights: rest.highlights,
        petsAllowed: rest.petsAllowed,
      },
      phrases,
      location,
    };

    // A geocoding failure may be passing (timeout, network), so it is not cached.
    if (!place || location) cache.set(key, response);
    res.status(200).json(response);
  };
