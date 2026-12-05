import { describe, expect, it } from "vitest";
import { SEED_PHOTO_BASE, planUploads, type SeedPhoto } from "./uploadSeedPhotos";

const photo = (file: string, unsplashId: string): SeedPhoto => ({
  file,
  unsplashId,
  photographer: "Someone",
  photographerUrl: "https://unsplash.com/@someone",
  kind: "cover",
  fits: ["Apartment"],
});

describe("planUploads", () => {
  it("plans every photo not already uploaded", () => {
    const plan = planUploads(
      [photo("cover-apt-01.jpg", "photo-1"), photo("cover-apt-02.jpg", "photo-2")],
      new Set()
    );
    expect(plan).toEqual([
      {
        key: "realestate/seed/cover-apt-01.jpg",
        sourceUrl: "https://images.unsplash.com/photo-1?w=2400&q=80&fm=jpg",
      },
      {
        key: "realestate/seed/cover-apt-02.jpg",
        sourceUrl: "https://images.unsplash.com/photo-2?w=2400&q=80&fm=jpg",
      },
    ]);
  });

  it("maps the hero entry outside the seed folder", () => {
    const [entry] = planUploads([photo("../landing-hero.jpg", "photo-h")], new Set());
    expect(entry.key).toBe("realestate/landing-hero.jpg");
  });

  it("skips photos already in the bucket", () => {
    const plan = planUploads(
      [photo("cover-apt-01.jpg", "photo-1"), photo("cover-apt-02.jpg", "photo-2")],
      new Set(["realestate/seed/cover-apt-01.jpg"])
    );
    expect(plan.map((p) => p.key)).toEqual(["realestate/seed/cover-apt-02.jpg"]);
  });

  it("serves seed photos from the CDN folder", () => {
    expect(SEED_PHOTO_BASE).toBe(
      "https://dte4lj9t9uodb.cloudfront.net/realestate/seed/"
    );
  });
});
