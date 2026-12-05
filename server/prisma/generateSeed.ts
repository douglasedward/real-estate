// Writes seedData/location.json and seedData/property.json: ~80 Los Angeles
// sample listings. Deterministic: rerunning produces the same files.
// Usage: npm run seed:generate
import fs from "fs";
import path from "path";
import type { Amenity, Highlight, PropertyType } from "@prisma/client";
import {
  DEMO_MATCHES_IN_DOWNTOWN,
  DEMO_NEAR_MISSES,
  NEIGHBOURHOODS,
  type Neighbourhood,
} from "./neighbourhoods";
import { SEED_PHOTO_BASE, loadManifest, type SeedPhoto } from "./uploadSeedPhotos";

const SEED = 20261205;

const mulberry32 = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const rand = mulberry32(SEED);
const chance = (p: number) => rand() < p;
const between = (lo: number, hi: number) => lo + rand() * (hi - lo);
const int = (lo: number, hi: number) => Math.floor(between(lo, hi + 1));
const pick = <T>(items: T[]): T => items[Math.floor(rand() * items.length)];
const shuffle = <T>(items: T[]): T[] => {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};
const roundTo = (value: number, step: number) => Math.round(value / step) * step;

// Uniform point in a disk of radius km around [lng, lat].
const scatter = ([lng, lat]: [number, number], km: number): [number, number] => {
  const r = km * Math.sqrt(rand());
  const theta = rand() * 2 * Math.PI;
  const dLat = (r * Math.sin(theta)) / 111.32;
  const dLng = (r * Math.cos(theta)) / (111.32 * Math.cos((lat * Math.PI) / 180));
  return [Number((lng + dLng).toFixed(6)), Number((lat + dLat).toFixed(6))];
};

const NOUN: Record<PropertyType, string> = {
  Apartment: "apartment",
  Rooms: "room in a shared apartment",
  Tinyhouse: "tiny house",
  Townhouse: "townhouse",
  Villa: "house",
  Cottage: "cottage",
};

const NUMBER_WORD = ["Studio", "One-bedroom", "Two-bedroom", "Three-bedroom", "Four-bedroom"];

const bedsFor = (type: PropertyType): number => {
  switch (type) {
    case "Rooms":
      return 1;
    case "Tinyhouse":
      return int(0, 1);
    case "Townhouse":
      return int(2, 3);
    case "Cottage":
      return int(1, 3);
    case "Villa":
      return int(3, 4);
    default: {
      const r = rand();
      return r < 0.12 ? 0 : r < 0.47 ? 1 : r < 0.85 ? 2 : 3;
    }
  }
};

const bathsFor = (beds: number, type: PropertyType) =>
  type === "Rooms" || beds <= 1 ? 1 : beds === 2 ? pick([1, 2]) : beds === 3 ? pick([2, 2.5]) : 3;

const sqftFor = (beds: number, type: PropertyType) => {
  if (type === "Rooms") return int(170, 260);
  if (type === "Tinyhouse") return int(220, 400);
  if (type === "Villa") return int(2200, 3800);
  return [int(420, 560), int(600, 820), int(860, 1180), int(1200, 1650), int(1700, 2200)][beds];
};

const priceFor = (n: Neighbourhood, beds: number, type: PropertyType) => {
  const [lo, hi] = n.priceBand;
  let price: number;
  if (type === "Rooms") price = between(1300, 1600);
  else if (type === "Tinyhouse") price = lo * between(0.85, 1);
  else if (type === "Villa") price = hi * between(0.88, 1);
  else price = lo + (hi - lo) * (beds / 4) * 0.85 + (hi - lo) * between(-0.06, 0.1);
  return Math.min(6000, Math.max(1300, roundTo(price, 25)));
};

const EXTRA_HIGHLIGHTS: Highlight[] = [
  "HighSpeedInternetAccess",
  "AirConditioning",
  "Heating",
  "SmokeFree",
  "WasherDryer",
  "TubShower",
  "Intercom",
];

const AMENITY_POOL: Amenity[] = [
  "WasherDryer",
  "AirConditioning",
  "Dishwasher",
  "HighSpeedInternet",
  "HardwoodFloors",
  "WalkInClosets",
  "Microwave",
  "Refrigerator",
  "Gym",
  "Parking",
  "WiFi",
];

const AMENITY_TEXT: Partial<Record<Amenity, string>> = {
  WasherDryer: "an in-unit washer and dryer",
  AirConditioning: "air conditioning",
  Dishwasher: "a dishwasher",
  HardwoodFloors: "hardwood floors",
  WalkInClosets: "a walk-in closet",
  Gym: "a shared gym",
  Parking: "a parking space",
  Pool: "a pool",
};

const describe = (
  n: Neighbourhood,
  type: PropertyType,
  beds: number,
  sqft: number,
  highlights: Highlight[],
  amenities: Amenity[],
  pets: boolean
) => {
  const size =
    type === "Rooms"
      ? `A private bedroom in a shared apartment in ${n.name}, about ${sqft} sq ft, with a shared kitchen and living room.`
      : `A ${beds === 0 ? "studio" : NUMBER_WORD[beds].toLowerCase()} ${NOUN[type]} in ${n.name}, about ${sqft.toLocaleString("en-US")} sq ft.`;
  const lines = [size];
  if (highlights.includes("QuietNeighborhood")) lines.push("It sits on a quiet residential street.");
  if (highlights.includes("GreatView")) lines.push(`The main windows look out over ${n.viewNote}.`);
  if (highlights.includes("RecentlyRenovated")) lines.push("The kitchen and bathroom were renovated recently.");
  if (highlights.includes("CloseToTransit")) lines.push(n.transitNote);
  const features = amenities.map((a) => AMENITY_TEXT[a]).filter(Boolean) as string[];
  if (features.length) {
    const list = features.length > 1 ? `${features.slice(0, -1).join(", ")} and ${features.at(-1)}` : features[0];
    lines.push(`It has ${list}.`);
  }
  lines.push(pets ? "Dogs and cats are welcome." : "No pets, please.");
  return lines.join(" ");
};

// Picks a cover that fits the type, used fewer than twice and not yet in this
// neighbourhood, preferring the least-used ones.
const coverPicker = (manifest: SeedPhoto[]) => {
  const covers = shuffle(manifest.filter((p) => p.kind === "cover" && p.fits.length));
  const uses = new Map<string, string[]>();
  return (type: PropertyType, neighbourhood: string): SeedPhoto => {
    const options = covers
      .filter((p) => p.fits.includes(type))
      .filter((p) => (uses.get(p.file) ?? []).length < 2 && !(uses.get(p.file) ?? []).includes(neighbourhood))
      .sort((a, b) => (uses.get(a.file)?.length ?? 0) - (uses.get(b.file)?.length ?? 0));
    const chosen = options[0];
    if (!chosen) throw new Error(`No cover left for ${type} in ${neighbourhood}`);
    uses.set(chosen.file, [...(uses.get(chosen.file) ?? []), neighbourhood]);
    return chosen;
  };
};

const main = () => {
  const dataDir = path.join(__dirname, "seedData");
  const managers: { cognitoId: string }[] = JSON.parse(
    fs.readFileSync(path.join(dataDir, "manager.json"), "utf-8")
  );
  const manifest = loadManifest();
  const pickCover = coverPicker(manifest);
  const interiors = manifest.filter((p) => p.kind === "interior");

  const locations: object[] = [];
  const properties: object[] = [];
  let demoCount = 0;
  const misses = new Map(
    Object.entries(DEMO_NEAR_MISSES).map(([name, list]) => [name, [...list]])
  );
  const postedFrom = Date.UTC(2026, 8, 1);
  const postedTo = Date.UTC(2026, 11, 1);

  for (const n of NEIGHBOURHOODS) {
    const special = Object.entries(n.types).flatMap(([type, count]) =>
      Array<PropertyType>(count as number).fill(type as PropertyType)
    );
    const types = shuffle([
      ...special,
      ...Array<PropertyType>(n.count - special.length).fill("Apartment"),
    ]);

    types.forEach((type) => {
      const id = properties.length + 1;
      const demo =
        n.name === "Downtown" && type === "Apartment" && demoCount < DEMO_MATCHES_IN_DOWNTOWN;
      if (demo) demoCount++;
      const miss = !demo && type === "Apartment" ? misses.get(n.name)?.shift() : undefined;
      const near = demo || miss !== undefined;

      const beds = near ? (miss === "beds" ? 1 : 2) : bedsFor(type);
      const baths = bathsFor(beds, type);
      const sqft = sqftFor(beds, type);
      const price = near
        ? miss === "price"
          ? roundTo(between(2150, 2400), 25)
          : roundTo(between(1650, 1990), 25)
        : priceFor(n, beds, type);
      const pets = near ? miss !== "pets" : chance(0.47);

      const highlights = new Set<Highlight>();
      if (near ? miss !== "quiet" : chance(n.odds.quiet)) highlights.add("QuietNeighborhood");
      if (chance(n.odds.transit)) highlights.add("CloseToTransit");
      if (chance(n.odds.view)) highlights.add("GreatView");
      if (chance(n.odds.renovated)) highlights.add("RecentlyRenovated");
      shuffle(EXTRA_HIGHLIGHTS).slice(0, int(1, 3)).forEach((h) => highlights.add(h));

      const amenities = new Set<Amenity>(shuffle(AMENITY_POOL).slice(0, int(3, 6)));
      if (type === "Villa" && chance(0.7)) amenities.add("Pool");
      if (pets) amenities.add("PetsAllowed");
      // Shared gyms belong to buildings, not standalone homes.
      if (!["Apartment", "Rooms", "Townhouse"].includes(type)) amenities.delete("Gym");

      const coordinates = scatter(n.center, near && miss !== "place" ? 1.5 : n.spreadKm);
      const street = pick(n.streets);
      const cover = pickCover(type, n.name);
      const fitting = shuffle(interiors.filter((p) => p.fits.includes(type)));
      const photos = [cover, ...fitting.slice(0, type === "Tinyhouse" ? 2 : int(2, 3))];

      locations.push({
        id,
        country: "United States",
        city: n.name,
        state: "CA",
        address: `${int(100, 4999)} ${street}`,
        postalCode: pick(n.postalCodes),
        coordinates: `POINT(${coordinates[0]} ${coordinates[1]})`,
      });

      const highlightList = [...highlights];
      const amenityList = [...amenities];
      properties.push({
        id,
        name:
          type === "Rooms"
            ? `Room in a shared apartment on ${street}`
            : `${beds === 0 ? "Studio" : NUMBER_WORD[beds]} ${NOUN[type]} on ${street}`,
        description: describe(n, type, beds, sqft, highlightList, amenityList, pets),
        pricePerMonth: price,
        securityDeposit: price,
        applicationFee: roundTo(between(35, 75), 5),
        photoUrls: photos.map((p) => SEED_PHOTO_BASE + p.file),
        amenities: amenityList,
        highlights: highlightList,
        isPetsAllowed: pets,
        isParkingIncluded: amenities.has("Parking"),
        beds,
        baths,
        squareFeet: sqft,
        propertyType: type,
        postedDate: new Date(between(postedFrom, postedTo)).toISOString(),
        averageRating: 0,
        numberOfReviews: 0,
        locationId: id,
        managerCognitoId: managers[id % managers.length].cognitoId,
      });
    });
  }

  fs.writeFileSync(path.join(dataDir, "location.json"), JSON.stringify(locations, null, 2) + "\n");
  fs.writeFileSync(path.join(dataDir, "property.json"), JSON.stringify(properties, null, 2) + "\n");
  console.log(`Wrote ${properties.length} properties`);
};

if (require.main === module) main();
