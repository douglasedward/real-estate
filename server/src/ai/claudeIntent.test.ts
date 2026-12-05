import { beforeEach, describe, expect, it, vi } from "vitest";
import { APIConnectionTimeoutError, APIError } from "@anthropic-ai/sdk";
import {
  IntentUnavailableError,
  SYSTEM_PROMPT,
  createIntentParser,
} from "./claudeIntent";
import type { RawIntent } from "./intentSchema";

const parsedOutput: RawIntent = {
  beds: 2,
  baths: null,
  priceMin: null,
  priceMax: null,
  propertyType: null,
  amenities: [],
  highlights: ["QuietNeighborhood"],
  petsAllowed: null,
  place: null,
  nearness: null,
  phrases: [{ text: "quiet", field: "highlights", label: "Quiet street" }],
};

const response = (over: Record<string, unknown> = {}) => ({
  stop_reason: "end_turn",
  parsed_output: parsedOutput,
  usage: { input_tokens: 120, output_tokens: 80, cache_read_input_tokens: 0 },
  ...over,
});

let parse: ReturnType<typeof vi.fn>;
let log: ReturnType<typeof vi.fn>;
let parser: (text: string) => Promise<RawIntent>;

beforeEach(() => {
  parse = vi.fn().mockResolvedValue(response());
  log = vi.fn();
  parser = createIntentParser({ beta: { messages: { parse } } } as never, log);
});

describe("createIntentParser", () => {
  it("sends the pinned request shape", async () => {
    await parser("a quiet 2-bed");
    const [body, opts] = parse.mock.calls[0];
    expect(body).toMatchObject({
      model: "claude-opus-5-5",
      // Room for thinking plus a five-phrase answer; unused tokens cost nothing.
      max_tokens: 4096,
      output_config: { effort: "low" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      messages: [{ role: "user", content: "a quiet 2-bed" }],
    });
    expect(body.output_config.format).toBeDefined();
    expect(body.thinking).toBeUndefined();
    expect(body.system).toEqual([
      { type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } },
    ]);
    expect(opts).toMatchObject({ timeout: 5000, maxRetries: 0 });
  });

  it("returns parsed_output on end_turn", async () => {
    await expect(parser("a quiet 2-bed")).resolves.toEqual(parsedOutput);
  });

  it("throws refusal when stop_reason is refusal", async () => {
    parse.mockResolvedValue(response({ stop_reason: "refusal", parsed_output: null }));
    await expect(parser("x")).rejects.toMatchObject({ reason: "refusal" });
    await expect(parser("x")).rejects.toBeInstanceOf(IntentUnavailableError);
  });

  it("throws no_output when parsed_output is null", async () => {
    parse.mockResolvedValue(response({ parsed_output: null }));
    await expect(parser("x")).rejects.toMatchObject({ reason: "no_output" });
  });

  it("throws no_output when the answer was cut off at max_tokens", async () => {
    parse.mockResolvedValue(response({ stop_reason: "max_tokens" }));
    await expect(parser("x")).rejects.toMatchObject({ reason: "no_output" });
  });

  it("maps a connection timeout to timeout", async () => {
    parse.mockRejectedValue(new APIConnectionTimeoutError());
    await expect(parser("x")).rejects.toMatchObject({ reason: "timeout" });
  });

  it("maps other errors to api_error", async () => {
    parse.mockRejectedValue(
      new APIError(500, { type: "error" }, "boom", new Headers())
    );
    await expect(parser("x")).rejects.toMatchObject({ reason: "api_error" });
  });

  it("logs one usage line per call", async () => {
    await parser("a quiet 2-bed");
    expect(log).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({
        event: "ai.search_intent",
        input_tokens: 120,
        output_tokens: 80,
        cache_read_input_tokens: 0,
        stop_reason: "end_turn",
        ms: expect.any(Number),
      })
    );
  });

  it("logs failures too", async () => {
    parse.mockRejectedValue(new APIConnectionTimeoutError());
    await parser("x").catch(() => {});
    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({ event: "ai.search_intent", error: "timeout" })
    );
  });

  it("system prompt is stable", () => {
    expect(SYSTEM_PROMPT).not.toMatch(/\d{4}-\d{2}-\d{2}/);
    expect(SYSTEM_PROMPT.length).toBeGreaterThan(200);
  });
});
