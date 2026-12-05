import { describe, expect, it } from "vitest";
import { Prisma } from "@prisma/client";
import { buildPropertyWhere } from "./propertyFilters";

const join = (conds: Prisma.Sql[]) => Prisma.join(conds, " AND ");
const sql = (conds: Prisma.Sql[]) => join(conds).sql;

describe("buildPropertyWhere", () => {
  it("returns no conditions for an empty query", () => {
    expect(buildPropertyWhere({})).toHaveLength(0);
  });

  it("filters pets only when petsAllowed=true", () => {
    expect(sql(buildPropertyWhere({ petsAllowed: "true" }))).toContain(
      'p."isPetsAllowed" = true'
    );
    expect(buildPropertyWhere({ petsAllowed: "false" })).toHaveLength(0);
  });

  it("filters highlights as an enum-array containment", () => {
    const w = join(
      buildPropertyWhere({ highlights: "QuietNeighborhood,GreatView" })
    );
    expect(w.sql).toContain("p.highlights @> ");
    expect(w.sql).toContain('::"Highlight"[]');
    expect(w.values).toContainEqual(["QuietNeighborhood", "GreatView"]);
  });

  it("uses radiusKm in metres", () => {
    const w = join(
      buildPropertyWhere({ latitude: "34.05", longitude: "-118.24", radiusKm: "3" })
    );
    expect(w.sql).toContain("ST_DWithin(");
    expect(w.sql).toContain("::geography");
    expect(w.values).toContain(3000);
    expect(w.values).toContain(-118.24);
    expect(w.values).toContain(34.05);
  });

  it("defaults the radius to 1000 km", () => {
    const w = join(buildPropertyWhere({ latitude: "34.05", longitude: "-118.24" }));
    expect(w.values).toContain(1_000_000);
  });

  it("ignores a non-numeric or non-positive radius", () => {
    expect(
      join(buildPropertyWhere({ latitude: "34", longitude: "-118", radiusKm: "abc" }))
        .values
    ).toContain(1_000_000);
    expect(
      join(buildPropertyWhere({ latitude: "34", longitude: "-118", radiusKm: "-2" }))
        .values
    ).toContain(1_000_000);
  });

  it("casts amenities to the enum array so Postgres can compare them", () => {
    const w = sql(buildPropertyWhere({ amenities: "Pool" }));
    expect(w).toContain("p.amenities @> ");
    expect(w).toContain('::"Amenity"[]');
  });

  it("keeps existing filters unchanged", () => {
    const w = join(
      buildPropertyWhere({
        favoriteIds: "1,2",
        priceMin: "1000",
        priceMax: "2000",
        beds: "2",
        baths: "any",
        propertyType: "Apartment",
        amenities: "Pool,Gym",
      })
    );
    expect(w.sql).toContain("p.id IN (");
    expect(w.sql).toContain('p."pricePerMonth" >= ');
    expect(w.sql).toContain('p."pricePerMonth" <= ');
    expect(w.sql).toContain("p.beds >= ");
    expect(w.sql).not.toContain("p.baths");
    expect(w.sql).toContain('::"PropertyType"');
    expect(w.sql).toContain("p.amenities @> ");
    expect(w.values).toEqual(
      expect.arrayContaining([1, 2, 1000, 2000, 2, "Apartment", ["Pool", "Gym"]])
    );
  });
});
