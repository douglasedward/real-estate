"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RateLimitedError, fetchSearchIntent } from "@/lib/fetchSearchIntent";
import type { SearchIntentResponse } from "@/lib/searchIntent";

export type LiveIntentStatus = "idle" | "reading" | "ready" | "unavailable";

type Options = { delayMs?: number; fetcher?: typeof fetchSearchIntent };

const MIN_LENGTH = 3;

// Reads the sentence while the visitor types: one request about `delayMs`
// after typing stops, at most one in flight, stale answers dropped. After a
// 429 live reading stops for good; parseNow (the Search button) still works.
export function useLiveIntent(
  text: string,
  { delayMs = 600, fetcher = fetchSearchIntent }: Options = {}
) {
  const query = text.trim();
  const [intent, setIntent] = useState<SearchIntentResponse | null>(null);
  const [status, setStatus] = useState<LiveIntentStatus>("idle");
  const [liveDisabled, setLiveDisabled] = useState(false);

  const fetcherRef = useRef(fetcher);
  const current = useRef(query);
  const inFlight = useRef<AbortController | null>(null);
  const queued = useRef<string | null>(null);
  const lastRead = useRef<{ text: string; intent: SearchIntentResponse } | null>(null);
  const disabled = useRef(false);
  const mounted = useRef(true);
  const scheduled = useRef<{ text: string; timer: ReturnType<typeof setTimeout> } | null>(null);

  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  const disableLive = useCallback(() => {
    disabled.current = true;
    setLiveDisabled(true);
  }, []);

  const request = useCallback(
    async (target: string) => {
      if (disabled.current) return;
      if (inFlight.current) {
        queued.current = target;
        return;
      }
      const controller = new AbortController();
      inFlight.current = controller;
      try {
        const result = await fetcherRef.current(target, controller.signal);
        if (controller.signal.aborted) return;
        lastRead.current = { text: target, intent: result };
        if (current.current === target) {
          setIntent(result);
          setStatus("ready");
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error instanceof RateLimitedError) {
          disableLive();
          setIntent(null);
          setStatus("idle");
        } else if (current.current === target) {
          setIntent(null);
          setStatus("unavailable");
        }
      } finally {
        inFlight.current = null;
        const next = queued.current;
        queued.current = null;
        if (!controller.signal.aborted && next !== null && next === current.current) {
          void request(next);
        }
      }
    },
    [disableLive]
  );

  useEffect(() => {
    current.current = query;
    if (query.length < MIN_LENGTH) {
      setIntent(null);
      setStatus("idle");
      return;
    }
    if (lastRead.current?.text === query) {
      setIntent(lastRead.current.intent);
      setStatus("ready");
      return;
    }
    if (disabled.current) {
      setIntent(null);
      setStatus("idle");
      return;
    }
    setStatus("reading");
    const timer = setTimeout(() => {
      scheduled.current = null;
      void request(query);
    }, delayMs);
    scheduled.current = { text: query, timer };
    return () => {
      clearTimeout(timer);
      scheduled.current = null;
    };
  }, [query, delayMs, request]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      inFlight.current?.abort();
    };
  }, []);

  // For the Search button: reuses the live answer for the same text,
  // otherwise asks once (and drops the live read still waiting for that
  // text). Null means "no answer": unavailable, rate limited or too short,
  // and the caller falls back.
  const parseNow = useCallback(
    async (sentence: string): Promise<SearchIntentResponse | null> => {
      const target = sentence.trim();
      if (target.length < MIN_LENGTH) return null;
      if (lastRead.current?.text === target) return lastRead.current.intent;
      if (scheduled.current?.text === target) {
        clearTimeout(scheduled.current.timer);
        scheduled.current = null;
      }
      try {
        const result = await fetcherRef.current(target);
        lastRead.current = { text: target, intent: result };
        if (mounted.current && current.current === target) {
          setIntent(result);
          setStatus("ready");
        }
        return result;
      } catch (error) {
        if (!mounted.current) return null;
        if (error instanceof RateLimitedError) disableLive();
        if (current.current === target) {
          setIntent(null);
          setStatus(error instanceof RateLimitedError ? "idle" : "unavailable");
        }
        return null;
      }
    },
    [disableLive]
  );

  return { intent, status, liveDisabled, parseNow };
}
