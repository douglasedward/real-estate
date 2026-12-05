import { beforeEach, describe, expect, it, vi } from "vitest";
import { RADIUS_KM, geocodePlace } from "./geocode";

let get: ReturnType<typeof vi.fn>;

beforeEach(() => {
  process.env.MAPBOX_ACCESS_TOKEN = "test-token";
  get = vi.fn().mockResolvedValue({
    data: { features: [{ center: [-118.2437, 34.0522], text: "Downtown" }] },
  });
});

describe("geocodePlace", () => {
  it("calls Mapbox biased to LA and returns [lng, lat]", async () => {
    const loc = await geocodePlace("downtown", "near", get as never);
    expect(get.mock.calls[0][0]).toContain(
      "/geocoding/v5/mapbox.places/downtown.json"
    );
    expect(get.mock.calls[0][1].params).toMatchObject({
      proximity: "-118.2437,34.0522",
      limit: 1,
      access_token: "test-token",
    });
    expect(get.mock.calls[0][1].timeout).toBe(2000);
    expect(loc).toEqual({
      label: "Downtown",
      coordinates: [-118.2437, 34.0522],
      radiusKm: 3,
    });
  });

  it("encodes the place in the URL path", async () => {
    await geocodePlace("Silver Lake/Echo", "walking", get as never);
    expect(get.mock.calls[0][0]).toContain("Silver%20Lake%2FEcho.json");
  });

  it("maps nearness to radius, 15 km when null", async () => {
    expect(RADIUS_KM).toEqual({ walking: 1, near: 3, anywhere: 15 });
    expect((await geocodePlace("downtown", "walking", get as never))?.radiusKm).toBe(1);
    expect((await geocodePlace("downtown", null, get as never))?.radiusKm).toBe(15);
  });

  it("returns null when there are no features", async () => {
    get.mockResolvedValue({ data: { features: [] } });
    expect(await geocodePlace("nowhere", "near", get as never)).toBeNull();
  });

  it("returns null (not throws) on a network error or timeout", async () => {
    get.mockRejectedValue(new Error("timeout of 2000ms exceeded"));
    await expect(geocodePlace("downtown", "near", get as never)).resolves.toBeNull();
  });
});
