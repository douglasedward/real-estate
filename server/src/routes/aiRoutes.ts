import express from "express";
import Anthropic from "@anthropic-ai/sdk";
import { rateLimit } from "express-rate-limit";
import { createIntentParser } from "../ai/claudeIntent";
import { geocodePlace } from "../ai/geocode";
import { LruCache } from "../ai/lruCache";
import type { SearchIntentResponse } from "../ai/intentSchema";
import {
  cacheKey,
  createSearchIntentHandler,
  type SearchIntentDeps,
} from "../controllers/aiControllers";

type Limits = { perMinute: number; perDay: number };

const DEFAULT_LIMITS: Limits = { perMinute: 10, perDay: 100 };

// Answers already in the cache cost nothing, so they do not use up the budget.
const limiter = (windowMs: number, limit: number, cache: SearchIntentDeps["cache"]) =>
  rateLimit({
    windowMs,
    limit,
    skip: (req) => {
      const text = req.body?.text;
      return typeof text === "string" && cache.has(cacheKey(text.trim()));
    },
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { message: "rate_limited" },
  });

const realDeps = (): SearchIntentDeps => ({
  parse: createIntentParser(new Anthropic()),
  geocode: geocodePlace,
  cache: new LruCache<SearchIntentResponse>(500),
});

export const createAiRouter = (
  deps: SearchIntentDeps = realDeps(),
  limits: Limits = DEFAULT_LIMITS
) => {
  const router = express.Router();
  router.post(
    "/search-intent",
    limiter(60 * 1000, limits.perMinute, deps.cache),
    limiter(24 * 60 * 60 * 1000, limits.perDay, deps.cache),
    createSearchIntentHandler(deps)
  );
  return router;
};
