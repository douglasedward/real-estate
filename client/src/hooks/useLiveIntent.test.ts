import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useLiveIntent } from "./useLiveIntent";
import { IntentUnavailableError, RateLimitedError } from "@/lib/fetchSearchIntent";
import type { SearchIntentResponse } from "@/lib/searchIntent";
import { DEMO_INTENT } from "@/app/(nondashboard)/landing/demo";

type Call = {
  text: string;
  signal?: AbortSignal;
  resolve: (v: SearchIntentResponse) => void;
  reject: (e: unknown) => void;
};

let calls: Call[];
const fetcher = vi.fn(
  (text: string, signal?: AbortSignal) =>
    new Promise<SearchIntentResponse>((resolve, reject) => {
      calls.push({ text, signal, resolve, reject });
    })
);

const intentFor = (label: string): SearchIntentResponse => ({
  ...DEMO_INTENT,
  phrases: [{ text: label, field: "place", label }],
});

const setup = (initial = "") =>
  renderHook(({ text }) => useLiveIntent(text, { fetcher }), {
    initialProps: { text: initial },
  });

const wait = (ms: number) =>
  act(async () => {
    vi.advanceTimersByTime(ms);
  });

beforeEach(() => {
  calls = [];
  fetcher.mockClear();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe("useLiveIntent", () => {
  it("waits 600 ms after the last change before fetching", async () => {
    const { result, rerender } = setup();
    rerender({ text: "a quiet" });
    expect(result.current.status).toBe("reading");
    await wait(400);
    rerender({ text: "a quiet 2-bed" });
    await wait(599);
    expect(fetcher).not.toHaveBeenCalled();
    await wait(1);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(calls[0].text).toBe("a quiet 2-bed");
    await act(async () => calls[0].resolve(DEMO_INTENT));
    expect(result.current).toMatchObject({ status: "ready", intent: DEMO_INTENT });
  });

  it("does not fetch for text shorter than 3 characters after trimming", async () => {
    const { result, rerender } = setup();
    rerender({ text: "  ab  " });
    await wait(1000);
    expect(fetcher).not.toHaveBeenCalled();
    expect(result.current.status).toBe("idle");
  });

  it("keeps at most one request in flight and fetches the latest text when it settles", async () => {
    const { result, rerender } = setup();
    rerender({ text: "first" });
    await wait(600);
    rerender({ text: "second" });
    await wait(600);
    rerender({ text: "third" });
    await wait(600);
    expect(fetcher).toHaveBeenCalledTimes(1);
    await act(async () => calls[0].resolve(intentFor("first")));
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(calls[1].text).toBe("third");
    await act(async () => calls[1].resolve(intentFor("third")));
    expect(result.current.intent).toEqual(intentFor("third"));
  });

  it("drops a response for text that is no longer current", async () => {
    const { result, rerender } = setup();
    rerender({ text: "first" });
    await wait(600);
    rerender({ text: "fi" });
    await act(async () => calls[0].resolve(intentFor("first")));
    expect(result.current.intent).toBeNull();
    expect(result.current.status).toBe("idle");
  });

  it("aborts in flight and sets no state after unmount", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { rerender, unmount } = setup();
    rerender({ text: "first" });
    await wait(600);
    unmount();
    expect(calls[0].signal?.aborted).toBe(true);
    await act(async () => calls[0].resolve(DEMO_INTENT));
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it("after a 429 stops live fetching but parseNow still calls the fetcher", async () => {
    const { result, rerender } = setup();
    rerender({ text: "first" });
    await wait(600);
    await act(async () => calls[0].reject(new RateLimitedError()));
    expect(result.current.liveDisabled).toBe(true);
    rerender({ text: "second sentence" });
    await wait(2000);
    expect(fetcher).toHaveBeenCalledTimes(1);

    let parsed: SearchIntentResponse | null = null;
    await act(async () => {
      const pending = result.current.parseNow("second sentence");
      calls[1].resolve(DEMO_INTENT);
      parsed = await pending;
    });
    expect(parsed).toEqual(DEMO_INTENT);
  });

  it("parseNow returns null when the service is unavailable or rate limited", async () => {
    const { result } = setup();
    let parsed: SearchIntentResponse | null = DEMO_INTENT;
    await act(async () => {
      const pending = result.current.parseNow("a quiet 2-bed");
      calls[0].reject(new IntentUnavailableError());
      parsed = await pending;
    });
    expect(parsed).toBeNull();
  });

  it("503 -> status 'unavailable', intent null", async () => {
    const { result, rerender } = setup();
    rerender({ text: "first" });
    await wait(600);
    await act(async () => calls[0].reject(new IntentUnavailableError()));
    expect(result.current).toMatchObject({ status: "unavailable", intent: null });
  });

  it("parseNow cancels the pending live read of the same text", async () => {
    const { result, rerender } = setup();
    rerender({ text: "a quiet 2-bed" });
    await act(async () => {
      const pending = result.current.parseNow("a quiet 2-bed");
      calls[0].resolve(DEMO_INTENT);
      await pending;
    });
    await wait(1000);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(result.current).toMatchObject({ status: "ready", intent: DEMO_INTENT });
  });

  it("a failed parseNow for the current text ends the reading state", async () => {
    const { result, rerender } = setup();
    rerender({ text: "a quiet 2-bed" });
    await act(async () => {
      const pending = result.current.parseNow("a quiet 2-bed");
      calls[0].reject(new IntentUnavailableError());
      await pending;
    });
    await wait(1000);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(result.current).toMatchObject({ status: "unavailable", intent: null });
  });

  it("parseNow reuses the live intent already read for the same text", async () => {
    const { result, rerender } = setup();
    rerender({ text: "a quiet 2-bed" });
    await wait(600);
    await act(async () => calls[0].resolve(DEMO_INTENT));
    let parsed: SearchIntentResponse | null = null;
    await act(async () => {
      parsed = await result.current.parseNow("  a quiet 2-bed ");
    });
    expect(parsed).toEqual(DEMO_INTENT);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
