import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { SEED_PHOTO_BASE, type SeedPhoto } from "./uploadSeedPhotos";

const read = <T>(file: string): T =>
  JSON.parse(fs.readFileSync(path.join(__dirname, "seedData", file), "utf-8"));

type SeedProperty = {
  id: number;
  name: string;
  description: string;
  pricePerMonth: number;
  photoUrls: string[];
  amenities: string[];
  highlights: string[];
  isPetsAllowed: boolean;
  beds: number;
  baths: number;
  propertyType: string;
  locationId: number;
  managerCognitoId: string;
};
type SeedLocation = { id: number; city: string; coordinates: string };

const properties = read<SeedProperty[]>("property.json");
const locations = read<SeedLocation[]>("location.json");
const photos = read<SeedPhoto[]>("photos.json");
const managers = read<{ cognitoId: string }[]>("manager.json");
const tenants = read<Record<string, unknown>[]>("tenant.json");
const leases = read<{ propertyId: number }[]>("lease.json");
const applications = read<{ propertyId: number }[]>("application.json");

const point = (wkt: string): [number, number] => {
  const match = wkt.match(/^POINT\((-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)\)$/);
  if (!match) throw new Error(`bad WKT ${wkt}`);
  return [Number(match[1]), Number(match[2])];
};

const haversineKm = ([lng1, lat1]: number[], [lng2, lat2]: number[]) => {
  const rad = (d: number) => (d * Math.PI) / 180;
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
};

const locationOf = (p: SeedProperty) => locations.find((l) => l.id === p.locationId)!;
const share = (pred: (p: SeedProperty) => boolean) =>
  properties.filter(pred).length / properties.length;

// The demo sentence: "a quiet 2-bed near downtown under $2k, dog friendly".
const DOWNTOWN: [number, number] = [-118.2437, 34.0522];
const DEMO_CRITERIA = {
  beds: (p: SeedProperty) => p.beds >= 2,
  price: (p: SeedProperty) => p.pricePerMonth <= 2000,
  quiet: (p: SeedProperty) => p.highlights.includes("QuietNeighborhood"),
  pets: (p: SeedProperty) => p.isPetsAllowed,
  place: (p: SeedProperty) => haversineKm(point(locationOf(p).coordinates), DOWNTOWN) <= 3,
};
type Criterion = keyof typeof DEMO_CRITERIA;
const matchingAllBut = (skip?: Criterion) =>
  properties.filter((p) =>
    (Object.keys(DEMO_CRITERIA) as Criterion[]).every((c) => c === skip || DEMO_CRITERIA[c](p))
  );
const demoMatches = matchingAllBut();

describe("seed data", () => {
  it("has 75-85 properties with contiguous ids, one location each", () => {
    expect(properties.length).toBeGreaterThanOrEqual(75);
    expect(properties.length).toBeLessThanOrEqual(85);
    expect(properties.map((p) => p.id)).toEqual(properties.map((_, i) => i + 1));
    expect(locations.map((l) => l.id)).toEqual(properties.map((p) => p.locationId));
  });

  it("demo sentence matches 8-30 properties", () => {
    expect(demoMatches.length).toBeGreaterThanOrEqual(8);
    expect(demoMatches.length).toBeLessThanOrEqual(30);
  });

  // Each chip the demo sentence produces must change the count on /search when
  // it is removed, or the filters look like they do nothing.
  it.each(Object.keys(DEMO_CRITERIA) as Criterion[])(
    "dropping the demo's %s criterion adds matches",
    (criterion) => {
      expect(matchingAllBut(criterion).length).toBeGreaterThan(demoMatches.length);
    }
  );

  it.each(["QuietNeighborhood", "CloseToTransit", "RecentlyRenovated", "GreatView"])(
    "%s on at least 20% of listings",
    (highlight) => {
      expect(share((p) => p.highlights.includes(highlight))).toBeGreaterThanOrEqual(0.2);
    }
  );

  it("40-60% pet friendly, and isPetsAllowed matches the PetsAllowed amenity", () => {
    const pets = share((p) => p.isPetsAllowed);
    expect(pets).toBeGreaterThanOrEqual(0.4);
    expect(pets).toBeLessThanOrEqual(0.6);
    for (const p of properties) {
      expect(p.amenities.includes("PetsAllowed")).toBe(p.isPetsAllowed);
    }
  });

  it("prices 1300-6000, beds 0-4, all six property types present", () => {
    for (const p of properties) {
      expect(p.pricePerMonth).toBeGreaterThanOrEqual(1300);
      expect(p.pricePerMonth).toBeLessThanOrEqual(6000);
      expect(p.beds).toBeGreaterThanOrEqual(0);
      expect(p.beds).toBeLessThanOrEqual(4);
    }
    expect(new Set(properties.map((p) => p.propertyType))).toEqual(
      new Set(["Rooms", "Tinyhouse", "Apartment", "Villa", "Townhouse", "Cottage"])
    );
  });

  it("every location is inside LA and is a valid WKT POINT(lng lat)", () => {
    for (const l of locations) {
      const [lng, lat] = point(l.coordinates);
      expect(lng).toBeGreaterThan(-118.7);
      expect(lng).toBeLessThan(-117.9);
      expect(lat).toBeGreaterThan(33.7);
      expect(lat).toBeLessThan(34.35);
    }
  });

  it("3-4 photos each, all under SEED_PHOTO_BASE and in the manifest, first photo is a cover that fits", () => {
    const byUrl = new Map(photos.map((ph) => [SEED_PHOTO_BASE + ph.file, ph]));
    for (const p of properties) {
      expect(p.photoUrls.length).toBeGreaterThanOrEqual(3);
      expect(p.photoUrls.length).toBeLessThanOrEqual(4);
      expect(new Set(p.photoUrls).size).toBe(p.photoUrls.length);
      for (const url of p.photoUrls) {
        expect(byUrl.has(url), url).toBe(true);
        expect(byUrl.get(url)!.fits).toContain(p.propertyType);
      }
      expect(byUrl.get(p.photoUrls[0])!.kind).toBe("cover");
    }
  });

  it("no cover used more than twice, never twice in one neighbourhood", () => {
    const uses = new Map<string, string[]>();
    for (const p of properties) {
      const list = uses.get(p.photoUrls[0]) ?? [];
      list.push(locationOf(p).city);
      uses.set(p.photoUrls[0], list);
    }
    for (const [, cities] of uses) {
      expect(cities.length).toBeLessThanOrEqual(2);
      expect(new Set(cities).size).toBe(cities.length);
    }
  });

  it("every manager and referenced property exists", () => {
    const managerIds = new Set(managers.map((m) => m.cognitoId));
    for (const p of properties) expect(managerIds.has(p.managerCognitoId)).toBe(true);
    const ids = new Set(properties.map((p) => p.id));
    for (const { propertyId } of [...leases, ...applications]) {
      expect(ids.has(propertyId)).toBe(true);
    }
    const connected = (JSON.stringify(tenants).match(/"connect":\[[^\]]*\]/g) ?? [])
      .flatMap((list) => list.match(/\d+/g) ?? [])
      .map(Number);
    expect(connected.length).toBeGreaterThan(0);
    for (const id of connected) expect(ids.has(id)).toBe(true);
  });

  it("a shared gym only appears on apartment-style homes", () => {
    for (const p of properties.filter((p) => p.amenities.includes("Gym"))) {
      expect(["Apartment", "Rooms", "Townhouse"]).toContain(p.propertyType);
    }
  });

  it("descriptions do not mention ratings or reviews", () => {
    for (const p of properties) {
      expect(p.description).not.toMatch(/rating|review|stars?\b|rated/i);
    }
  });
});
