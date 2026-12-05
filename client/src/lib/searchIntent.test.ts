import { describe, expect, it } from "vitest";
import {
  FIELD_ROW_LABEL,
  filtersToSearchHref,
  hasUsableFilters,
  intentToFilters,
  segmentSentence,
  type IntentPhrase,
  type SearchIntentResponse,
} from "./searchIntent";
import { searchParamsToFilters } from "./searchParams";
import { cleanParams } from "./utils";
import { DEMO_INTENT, DEMO_SENTENCE } from "@/app/(nondashboard)/landing/demo";

const ph = (text: string): IntentPhrase => ({ text, field: "place", label: text });

const empty: SearchIntentResponse = {
  filters: {
    beds: null,
    baths: null,
    priceMin: null,
    priceMax: null,
    propertyType: null,
    amenities: [],
    highlights: [],
    petsAllowed: null,
  },
  phrases: [],
  location: null,
};

describe("intentToFilters", () => {
  it("maps the demo intent to filters", () => {
    expect(intentToFilters(DEMO_INTENT)).toEqual({
      beds: "2",
      baths: "any",
      priceRange: [null, 2000],
      propertyType: "any",
      amenities: [],
      highlights: ["QuietNeighborhood"],
      petsAllowed: true,
      location: "Downtown",
      coordinates: [-118.2437, 34.0522],
      radiusKm: 3,
    });
  });

  it("leaves location alone and clears the radius when there is no place", () => {
    const filters = intentToFilters({ ...empty, filters: { ...empty.filters, beds: 1 } });
    expect(filters).not.toHaveProperty("location");
    expect(filters).not.toHaveProperty("coordinates");
    expect(filters.radiusKm).toBeNull();
    expect(filters.petsAllowed).toBeNull();
  });
});

describe("filtersToSearchHref", () => {
  it("builds a /search href with lng,lat that searchParamsToFilters round-trips", () => {
    const filters = intentToFilters(DEMO_INTENT);
    const href = filtersToSearchHref(filters);
    expect(href.startsWith("/search?")).toBe(true);
    expect(href).toContain("coordinates=-118.2437%2C34.0522");
    expect(href).toContain("priceRange=%2C2000");
    expect(searchParamsToFilters(new URL(href, "http://x").searchParams)).toEqual(
      cleanParams(filters)
    );
  });
});

describe("segmentSentence", () => {
  it("segments phrases in sentence order", () => {
    const segments = segmentSentence(DEMO_SENTENCE, DEMO_INTENT.phrases);
    expect(segments.map((s) => s.text).join("")).toBe(DEMO_SENTENCE);
    expect(segments.filter((s) => s.phrase !== undefined).map((s) => s.text)).toEqual([
      "quiet",
      "2-bed",
      "near downtown",
      "under $2k",
      "dog friendly",
    ]);
  });

  it("marks only the first non-overlapping occurrence", () => {
    expect(segmentSentence("near near", [ph("near"), ph("near")])).toEqual([
      { text: "near", phrase: 0 },
      { text: " " },
      { text: "near", phrase: 1 },
    ]);
  });

  it("skips overlapping and missing phrases", () => {
    expect(
      segmentSentence("near downtown", [ph("near downtown"), ph("downtown"), ph("pool")])
    ).toEqual([{ text: "near downtown", phrase: 0 }]);
  });

  it("orders phrases by position, keeping their original index", () => {
    expect(segmentSentence("a b", [ph("b"), ph("a")])).toEqual([
      { text: "a", phrase: 1 },
      { text: " " },
      { text: "b", phrase: 0 },
    ]);
  });
});

describe("hasUsableFilters", () => {
  it("is false for an all-empty intent", () => {
    expect(hasUsableFilters(empty)).toBe(false);
  });

  it("is true when any filter or a location is set", () => {
    expect(hasUsableFilters(DEMO_INTENT)).toBe(true);
    expect(hasUsableFilters({ ...empty, location: DEMO_INTENT.location })).toBe(true);
    expect(
      hasUsableFilters({ ...empty, filters: { ...empty.filters, amenities: ["Pool"] } })
    ).toBe(true);
  });
});

describe("FIELD_ROW_LABEL", () => {
  it("labels price fields as Budget and place fields as Area", () => {
    expect(FIELD_ROW_LABEL.priceMin).toBe("Budget");
    expect(FIELD_ROW_LABEL.priceMax).toBe("Budget");
    expect(FIELD_ROW_LABEL.place).toBe("Area");
    expect(FIELD_ROW_LABEL.highlights).toBe("Feel");
  });
});
