import { describe, expect, it, vi } from "vitest";
import { ADD_MORE_NOTE, geocodeText, resolveSubmit } from "./submitSearch";
import { DEMO_INTENT } from "./demo";
import { filtersToSearchHref, intentToFilters, type SearchIntentResponse } from "@/lib/searchIntent";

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

describe("resolveSubmit", () => {
  it("searches with the intent's filters when it has usable ones", async () => {
    const geocode = vi.fn();
    const outcome = await resolveSubmit("a quiet 2-bed", DEMO_INTENT, geocode);
    const filters = intentToFilters(DEMO_INTENT);
    expect(outcome).toEqual({ kind: "search", filters, href: filtersToSearchHref(filters) });
    expect(geocode).not.toHaveBeenCalled();
  });

  it("asks for more and stays when the intent has nothing usable", async () => {
    const geocode = vi.fn();
    await expect(resolveSubmit("asdf qwer", empty, geocode)).resolves.toEqual({ kind: "note" });
    expect(geocode).not.toHaveBeenCalled();
  });

  it("falls back to a location search with [lng, lat] when the service is unavailable", async () => {
    const geocode = vi.fn().mockResolvedValue([-118.4912, 34.0195]);
    const outcome = await resolveSubmit("  Santa Monica ", null, geocode);
    expect(geocode).toHaveBeenCalledWith("Santa Monica");
    expect(outcome).toEqual({
      kind: "search",
      filters: { location: "Santa Monica", coordinates: [-118.4912, 34.0195] },
      href: "/search?location=Santa+Monica&coordinates=-118.4912%2C34.0195",
    });
  });

  it("asks for more when neither the service nor the geocoder finds anything", async () => {
    const geocode = vi.fn().mockResolvedValue(null);
    await expect(resolveSubmit("zzzz", null, geocode)).resolves.toEqual({ kind: "note" });
  });

  it("exports the note copy", () => {
    expect(ADD_MORE_NOTE).toBe("Add a little more: a budget, a place or a number of bedrooms.");
  });
});

describe("geocodeText", () => {
  const ok = (body: unknown) =>
    vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 200 }));

  it("returns the first feature's [lng, lat], biased to Los Angeles", async () => {
    const fetcher = ok({ features: [{ center: [-118.4912, 34.0195] }] });
    await expect(geocodeText("Santa Monica & Main", fetcher, "tok")).resolves.toEqual([
      -118.4912, 34.0195,
    ]);
    const url = new URL(String(fetcher.mock.calls[0][0]));
    expect(url.pathname).toContain(encodeURIComponent("Santa Monica & Main"));
    expect(url.searchParams.get("proximity")).toBe("-118.2437,34.0522");
    expect(url.searchParams.get("access_token")).toBe("tok");
  });

  it("returns null with no features, a failed response, a network error or no token", async () => {
    await expect(geocodeText("x", ok({ features: [] }), "tok")).resolves.toBeNull();
    await expect(
      geocodeText("x", vi.fn().mockResolvedValue(new Response("", { status: 401 })), "tok")
    ).resolves.toBeNull();
    await expect(
      geocodeText("x", vi.fn().mockRejectedValue(new TypeError("offline")), "tok")
    ).resolves.toBeNull();
    const fetcher = vi.fn();
    await expect(geocodeText("x", fetcher, undefined)).resolves.toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });
});
