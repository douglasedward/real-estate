import { afterEach, describe, expect, it, vi } from "vitest";
import {
  IntentUnavailableError,
  RateLimitedError,
  fetchSearchIntent,
} from "./fetchSearchIntent";
import { DEMO_INTENT } from "@/app/(nondashboard)/landing/demo";

const respond = (status: number, body: unknown = {}) =>
  vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));

afterEach(() => vi.unstubAllGlobals());

describe("fetchSearchIntent", () => {
  it("POSTs the text and returns the intent", async () => {
    const fetch = respond(200, DEMO_INTENT);
    vi.stubGlobal("fetch", fetch);
    await expect(fetchSearchIntent("a quiet 2-bed")).resolves.toEqual(DEMO_INTENT);
    const [url, init] = fetch.mock.calls[0];
    expect(String(url)).toMatch(/\/ai\/search-intent$/);
    expect(init).toMatchObject({ method: "POST", body: JSON.stringify({ text: "a quiet 2-bed" }) });
    expect(init.headers).toMatchObject({ "Content-Type": "application/json" });
  });

  it("throws RateLimitedError on 429", async () => {
    vi.stubGlobal("fetch", respond(429));
    await expect(fetchSearchIntent("abc")).rejects.toBeInstanceOf(RateLimitedError);
  });

  it("throws IntentUnavailableError on 503 and other failures", async () => {
    vi.stubGlobal("fetch", respond(503));
    await expect(fetchSearchIntent("abc")).rejects.toBeInstanceOf(IntentUnavailableError);
    vi.stubGlobal("fetch", respond(500));
    await expect(fetchSearchIntent("abc")).rejects.toBeInstanceOf(IntentUnavailableError);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(fetchSearchIntent("abc")).rejects.toBeInstanceOf(IntentUnavailableError);
  });

  it("lets an abort through as an AbortError", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new DOMException("aborted", "AbortError"))
    );
    await expect(fetchSearchIntent("abc")).rejects.toMatchObject({ name: "AbortError" });
  });
});
