import { beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import { createAiRouter } from "../routes/aiRoutes";
import { IntentUnavailableError } from "../ai/claudeIntent";
import { LruCache } from "../ai/lruCache";
import type { RawIntent, SearchIntentResponse } from "../ai/intentSchema";

const intent = (over: Partial<RawIntent> = {}): RawIntent => ({
  beds: 2,
  baths: null,
  priceMin: null,
  priceMax: null,
  propertyType: null,
  amenities: [],
  highlights: ["QuietNeighborhood"],
  petsAllowed: null,
  place: "downtown",
  nearness: "near",
  phrases: [
    { text: "quiet", field: "highlights", label: "Quiet street" },
    { text: "2-bed", field: "beds", label: "2 beds" },
    { text: "near downtown", field: "place", label: "Near Downtown" },
  ],
  ...over,
});

const downtown = {
  label: "Downtown",
  coordinates: [-118.2437, 34.0522] as [number, number],
  radiusKm: 3,
};

let parse: ReturnType<typeof vi.fn>;
let geocode: ReturnType<typeof vi.fn>;

const makeApp = (trustProxy?: number) => {
  const app = express();
  if (trustProxy !== undefined) app.set("trust proxy", trustProxy);
  app.use(express.json());
  app.use(
    "/ai",
    createAiRouter({
      parse,
      geocode: geocode as never,
      cache: new LruCache<SearchIntentResponse>(500),
    })
  );
  return app;
};

const post = (app: express.Express, body: unknown, ip?: string) => {
  const req = request(app).post("/ai/search-intent");
  if (ip) req.set("X-Forwarded-For", ip);
  return req.send(body as object);
};

beforeEach(() => {
  parse = vi.fn().mockResolvedValue(intent());
  geocode = vi.fn().mockResolvedValue(downtown);
});

describe("POST /ai/search-intent", () => {
  it.each([
    [{}],
    [{ text: 5 }],
    [{ text: "  a " }],
    [{ text: "x".repeat(281) }],
  ])("400 on bad input %j", async (body) => {
    const res = await post(makeApp(), body);
    expect(res.status).toBe(400);
    expect(parse).not.toHaveBeenCalled();
  });

  it("accepts exactly 3 and 280 characters", async () => {
    expect((await post(makeApp(), { text: "abc" })).status).toBe(200);
    expect((await post(makeApp(), { text: "y".repeat(280) })).status).toBe(200);
  });

  it("200 with filters, phrases and location", async () => {
    const res = await post(makeApp(), { text: "  a quiet 2-bed near downtown  " });
    expect(res.status).toBe(200);
    expect(parse).toHaveBeenCalledWith("a quiet 2-bed near downtown");
    expect(geocode).toHaveBeenCalledWith("downtown", "near");
    expect(res.body).toEqual({
      filters: {
        beds: 2,
        baths: null,
        priceMin: null,
        priceMax: null,
        propertyType: null,
        amenities: [],
        highlights: ["QuietNeighborhood"],
        petsAllowed: null,
      },
      phrases: intent().phrases,
      location: downtown,
    });
  });

  it("sanitizes the model output before responding", async () => {
    parse.mockResolvedValue(
      intent({
        beds: 99,
        phrases: [{ text: "not in the sentence", field: "beds", label: "x" }],
      })
    );
    const res = await post(makeApp(), { text: "a quiet 2-bed near downtown" });
    expect(res.body.filters.beds).toBe(10);
    expect(res.body.phrases).toEqual([]);
  });

  it("location is null when place is null, and geocode is not called", async () => {
    parse.mockResolvedValue(intent({ place: null, nearness: null, phrases: [] }));
    const res = await post(makeApp(), { text: "a quiet 2-bed" });
    expect(res.body.location).toBeNull();
    expect(geocode).not.toHaveBeenCalled();
  });

  it("location is null when the place cannot be geocoded", async () => {
    geocode.mockResolvedValue(null);
    const res = await post(makeApp(), { text: "a quiet 2-bed near downtown" });
    expect(res.status).toBe(200);
    expect(res.body.location).toBeNull();
  });

  it("drops place phrases when the place cannot be geocoded, and does not cache that answer", async () => {
    geocode.mockResolvedValueOnce(null);
    const app = makeApp();
    const res = await post(app, { text: "a quiet 2-bed near downtown" });
    expect(res.body.phrases.map((x: { field: string }) => x.field)).toEqual([
      "highlights",
      "beds",
    ]);
    const again = await post(app, { text: "a quiet 2-bed near downtown" });
    expect(again.body.location).toEqual(downtown);
    expect(again.body.phrases).toEqual(intent().phrases);
  });

  it("503 when the parser throws IntentUnavailableError", async () => {
    parse.mockRejectedValue(new IntentUnavailableError("timeout"));
    const res = await post(makeApp(), { text: "a quiet 2-bed" });
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ message: "unavailable" });
  });

  it("503 when the parser throws anything else", async () => {
    parse.mockRejectedValue(new Error("unexpected"));
    expect((await post(makeApp(), { text: "a quiet 2-bed" })).status).toBe(503);
  });

  it("serves a repeat (case and whitespace normalised) from cache", async () => {
    const app = makeApp();
    const first = await post(app, { text: "a quiet 2-bed near downtown" });
    const second = await post(app, { text: "  A QUIET   2-bed near downtown " });
    expect(second.status).toBe(200);
    expect(parse).toHaveBeenCalledTimes(1);
    expect(second.body.filters).toEqual(first.body.filters);
  });

  it("does not cache a failure", async () => {
    const app = makeApp();
    parse.mockRejectedValueOnce(new IntentUnavailableError("timeout"));
    expect((await post(app, { text: "a quiet 2-bed" })).status).toBe(503);
    expect((await post(app, { text: "a quiet 2-bed" })).status).toBe(200);
  });

  it("429 on the 11th request in a minute from one IP", async () => {
    const app = makeApp();
    for (let i = 0; i < 10; i++) {
      expect((await post(app, { text: `a quiet ${i}-bed` })).status).toBe(200);
    }
    const res = await post(app, { text: "a quiet 11-bed" });
    expect(res.status).toBe(429);
    expect(res.body).toEqual({ message: "rate_limited" });
  });

  it("cache hits do not count against the rate limit", async () => {
    const app = makeApp();
    for (let i = 0; i < 15; i++) {
      expect((await post(app, { text: "a quiet 2-bed near downtown" })).status).toBe(200);
    }
    expect(parse).toHaveBeenCalledTimes(1);
  });

  it("with trust proxy, distinct X-Forwarded-For IPs get separate budgets", async () => {
    const app = makeApp(1);
    for (let i = 0; i < 10; i++) {
      await post(app, { text: `a quiet ${i}-bed` }, "1.1.1.1");
    }
    expect((await post(app, { text: "one more" }, "1.1.1.1")).status).toBe(429);
    expect((await post(app, { text: "one more" }, "2.2.2.2")).status).toBe(200);
  });
});
