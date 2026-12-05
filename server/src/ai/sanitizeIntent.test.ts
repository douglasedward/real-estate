import { describe, expect, it } from "vitest";
import { sanitizeIntent } from "./sanitizeIntent";
import { IntentSchema, type IntentField, type RawIntent } from "./intentSchema";

const input = "a quiet 2-bed near downtown under $2k, Dog friendly";

const raw = (over: Partial<RawIntent> = {}): RawIntent => ({
  beds: 2,
  baths: null,
  priceMin: null,
  priceMax: 2000,
  propertyType: null,
  amenities: [],
  highlights: ["QuietNeighborhood"],
  petsAllowed: true,
  place: "downtown",
  nearness: "near",
  phrases: [],
  ...over,
});

const p = (text: string, field: IntentField = "highlights", label = text) => ({
  text,
  field,
  label,
});

describe("IntentSchema", () => {
  it("accepts a well-formed intent and rejects an unknown enum value", () => {
    expect(IntentSchema.safeParse(raw()).success).toBe(true);
    expect(
      IntentSchema.safeParse(raw({ highlights: ["Haunted" as never] })).success
    ).toBe(false);
  });
});

describe("sanitizeIntent", () => {
  it("drops phrases that are not in the input", () => {
    const out = sanitizeIntent(raw({ phrases: [p("quiet"), p("sunny")] }), input);
    expect(out.phrases.map((x) => x.text)).toEqual(["quiet"]);
  });

  it("keeps a case-insensitive match and rewrites it to the input's casing", () => {
    const out = sanitizeIntent(
      raw({ phrases: [p("dog friendly", "petsAllowed")] }),
      input
    );
    expect(out.phrases[0].text).toBe("Dog friendly");
  });

  it("clamps numbers to sane ranges", () => {
    const out = sanitizeIntent(
      raw({ beds: 40, baths: -1, priceMin: -5, priceMax: 1e9, phrases: [] }),
      input
    );
    expect(out).toMatchObject({ beds: 10, baths: 0, priceMin: 0, priceMax: 50000 });
  });

  it("nulls non-finite numbers", () => {
    const out = sanitizeIntent(raw({ beds: Number.NaN, priceMax: Infinity }), input);
    expect(out).toMatchObject({ beds: null, priceMax: null });
  });

  it("rounds beds and baths to the nearest half", () => {
    expect(sanitizeIntent(raw({ beds: 2.3, baths: 1.7 }), input)).toMatchObject({
      beds: 2.5,
      baths: 1.5,
    });
  });

  it("swaps an inverted price range", () => {
    expect(
      sanitizeIntent(raw({ priceMin: 3000, priceMax: 2000 }), input)
    ).toMatchObject({ priceMin: 2000, priceMax: 3000 });
  });

  it("dedupes amenities and highlights", () => {
    const out = sanitizeIntent(
      raw({
        amenities: ["Pool", "Pool", "Gym"],
        highlights: ["GreatView", "GreatView"],
      }),
      input
    );
    expect(out.amenities).toEqual(["Pool", "Gym"]);
    expect(out.highlights).toEqual(["GreatView"]);
  });

  it("drops a phrase whose field has no value", () => {
    const out = sanitizeIntent(
      raw({ beds: null, amenities: [], phrases: [p("2-bed", "beds"), p("quiet")] }),
      input
    );
    expect(out.phrases.map((x) => x.field)).toEqual(["highlights"]);
    const noAmenities = sanitizeIntent(
      raw({ amenities: [], phrases: [p("quiet", "amenities")] }),
      input
    );
    expect(noAmenities.phrases).toEqual([]);
  });

  it("nulls an empty or whitespace place", () => {
    expect(sanitizeIntent(raw({ place: "  " }), input).place).toBeNull();
  });

  it("drops an empty or whitespace-only phrase", () => {
    expect(sanitizeIntent(raw({ phrases: [p("  ")] }), input).phrases).toEqual([]);
  });

  // beds is a minimum and only petsAllowed=true is sent to the API, so these
  // values would show a chip that narrows nothing.
  it("drops beds 0 (studio) and its phrase, since a minimum of 0 filters nothing", () => {
    const out = sanitizeIntent(
      raw({ beds: 0, phrases: [p("2-bed", "beds", "Studio"), p("quiet")] }),
      input
    );
    expect(out.beds).toBeNull();
    expect(out.phrases.map((x) => x.field)).toEqual(["highlights"]);
  });

  it("drops petsAllowed false and its phrase, since only true filters", () => {
    const out = sanitizeIntent(
      raw({ petsAllowed: false, phrases: [p("Dog friendly", "petsAllowed", "No pets")] }),
      input
    );
    expect(out.petsAllowed).toBeNull();
    expect(out.phrases).toEqual([]);
  });
});
