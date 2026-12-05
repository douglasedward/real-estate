import { Prisma } from "@prisma/client";

const DEFAULT_RADIUS_KM = 1000;

const parseRadiusKm = (value: unknown): number => {
  const km = Number(value);
  return Number.isFinite(km) && km > 0 ? km : DEFAULT_RADIUS_KM;
};

export const buildPropertyWhere = (
  query: Record<string, unknown>
): Prisma.Sql[] => {
  const {
    favoriteIds,
    priceMin,
    priceMax,
    beds,
    baths,
    sqftMin,
    sqftMax,
    propertyType,
    amenities,
    highlights,
    petsAllowed,
    availableFrom,
    latitude,
    longitude,
    radiusKm,
  } = query;

  const whereConditions: Prisma.Sql[] = [];

  if (favoriteIds) {
    const favoriteIdsArray = (favoriteIds as string).split(",").map(Number);
    whereConditions.push(
      Prisma.sql`p.id IN (${Prisma.join(favoriteIdsArray)})`
    );
  }

  if (priceMin) {
    whereConditions.push(Prisma.sql`p."pricePerMonth" >= ${Number(priceMin)}`);
  }

  if (priceMax) {
    whereConditions.push(Prisma.sql`p."pricePerMonth" <= ${Number(priceMax)}`);
  }

  if (beds && beds !== "any") {
    whereConditions.push(Prisma.sql`p.beds >= ${Number(beds)}`);
  }

  if (baths && baths !== "any") {
    whereConditions.push(Prisma.sql`p.baths >= ${Number(baths)}`);
  }

  if (sqftMin) {
    whereConditions.push(Prisma.sql`p."squareFeet" >= ${Number(sqftMin)}`);
  }

  if (sqftMax) {
    whereConditions.push(Prisma.sql`p."squareFeet" <= ${Number(sqftMax)}`);
  }

  if (propertyType && propertyType !== "any") {
    whereConditions.push(
      Prisma.sql`p."propertyType" = ${propertyType}::"PropertyType"`
    );
  }

  if (amenities && amenities !== "any") {
    const amenitiesArray = (amenities as string).split(",");
    whereConditions.push(Prisma.sql`p.amenities @> ${amenitiesArray}::"Amenity"[]`);
  }

  if (highlights && highlights !== "any") {
    const highlightsArray = (highlights as string).split(",");
    whereConditions.push(
      Prisma.sql`p.highlights @> ${highlightsArray}::"Highlight"[]`
    );
  }

  if (petsAllowed === "true") {
    whereConditions.push(Prisma.sql`p."isPetsAllowed" = true`);
  }

  if (availableFrom && availableFrom !== "any") {
    const availableFromDate =
      typeof availableFrom === "string" ? availableFrom : null;
    if (availableFromDate) {
      const date = new Date(availableFromDate);
      if (!isNaN(date.getTime())) {
        whereConditions.push(
          Prisma.sql`EXISTS (
            SELECT 1 FROM "Lease" l
            WHERE l."propertyId" = p.id
            AND l."startDate" <= ${date.toISOString()}
          )`
        );
      }
    }
  }

  if (latitude && longitude) {
    const lat = parseFloat(latitude as string);
    const lng = parseFloat(longitude as string);
    const radiusMeters = parseRadiusKm(radiusKm) * 1000;

    whereConditions.push(
      Prisma.sql`ST_DWithin(
        l.coordinates,
        ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography,
        ${radiusMeters}
      )`
    );
  }

  return whereConditions;
};
