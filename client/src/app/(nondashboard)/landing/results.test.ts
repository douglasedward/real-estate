import { describe, expect, it } from "vitest";
import { haversineKm, panelMeta, pickPanels, resultsTitle, type Listing } from "./results";

const listing = (id: number, postedDate: string, extra: Partial<Listing> = {}): Listing =>
  ({
    id,
    name: `Home ${id}`,
    beds: 2,
    baths: 1,
    pricePerMonth: 1800,
    photoUrls: [],
    postedDate,
    location: { city: "Downtown", coordinates: { longitude: -118.25, latitude: 34.05 } },
    ...extra,
  }) as Listing;

describe("haversineKm", () => {
  it("measures the distance between [lng, lat] points", () => {
    // Downtown LA to Santa Monica pier is about 23.6 km as the crow flies.
    expect(haversineKm([-118.2437, 34.0522], [-118.4965, 34.0094])).toBeCloseTo(23.6, 0);
    expect(haversineKm([-118.2437, 34.0522], [-118.2437, 34.0522])).toBe(0);
  });
});

describe("pickPanels", () => {
  const matches = [1, 2, 3, 4, 5, 6, 7].map((id) => listing(id, "2026-11-01"));
  const newest = [
    listing(10, "2026-11-20"),
    listing(1, "2026-12-01"),
    listing(11, "2026-11-25"),
    listing(12, "2026-10-01"),
  ];

  it("shows up to six matches and no fillers when there are enough", () => {
    const panels = pickPanels(matches, newest);
    expect(panels.map((p) => [p.listing.id, p.match])).toEqual([
      [1, true], [2, true], [3, true], [4, true], [5, true], [6, true],
    ]);
  });

  it("fills to three with the newest listings that are not matches", () => {
    const panels = pickPanels([matches[0]], newest);
    expect(panels.map((p) => [p.listing.id, p.match])).toEqual([
      [1, true],
      [11, false],
      [10, false],
    ]);
  });

  it("shows the newest three when nothing matches", () => {
    expect(pickPanels([], newest).map((p) => p.listing.id)).toEqual([1, 11, 10]);
  });
});

describe("resultsTitle", () => {
  it("counts the real matches", () => {
    expect(resultsTitle(24)).toEqual({ count: "24 homes", soft: "said yes." });
    expect(resultsTitle(1)).toEqual({ count: "1 home", soft: "said yes." });
    expect(resultsTitle(0)).toEqual({ count: "No homes yet,", soft: "here are the newest." });
  });
});

describe("panelMeta", () => {
  it("reads city, distance from the place, beds and baths", () => {
    const home = listing(1, "2026-11-01", {
      beds: 2,
      baths: 1.5,
      location: { city: "Downtown", coordinates: { longitude: -118.2437, latitude: 34.0612 } },
    } as Partial<Listing>);
    expect(
      panelMeta(home, { label: "Downtown", coordinates: [-118.2437, 34.0522], radiusKm: 3 })
    ).toBe("Downtown · 1.0 km from Downtown · 2 bd · 1.5 ba");
  });

  it("leaves the distance out without a place", () => {
    expect(panelMeta(listing(1, "2026-11-01"), null)).toBe("Downtown · 2 bd · 1 ba");
  });
});
