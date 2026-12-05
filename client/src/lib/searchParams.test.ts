import { describe, expect, it } from "vitest";
import { searchParamsToFilters } from "./searchParams";

const f = (query: string) => searchParamsToFilters(new URLSearchParams(query));

describe("searchParamsToFilters", () => {
  it("parses coordinates as [lng, lat]", () => {
    expect(f("coordinates=-118.24,34.05").coordinates).toEqual([-118.24, 34.05]);
  });

  it("splits amenities and highlights into arrays", () => {
    expect(f("amenities=Pool,Gym&highlights=GreatView")).toMatchObject({
      amenities: ["Pool", "Gym"],
      highlights: ["GreatView"],
    });
  });

  it("parses petsAllowed and radiusKm", () => {
    expect(f("petsAllowed=true&radiusKm=3")).toMatchObject({
      petsAllowed: true,
      radiusKm: 3,
    });
    expect(f("petsAllowed=false").petsAllowed).toBe(false);
  });

  it("parses an open price range", () => {
    expect(f("priceRange=,2000").priceRange).toEqual([null, 2000]);
  });

  it("keeps plain string filters as they are", () => {
    expect(f("location=Downtown&beds=2&propertyType=Villa")).toEqual({
      location: "Downtown",
      beds: "2",
      propertyType: "Villa",
    });
  });

  it("drops empty and 'any' values", () => {
    expect(f("beds=any&location=&amenities=")).toEqual({});
  });

  it("ignores a non-numeric radius", () => {
    expect(f("radiusKm=abc")).toEqual({});
  });
});
