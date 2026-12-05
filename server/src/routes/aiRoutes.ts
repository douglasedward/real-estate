import express from "express";
import Anthropic from "@anthropic-ai/sdk";
import { rateLimit } from "express-rate-limit";
import { createIntentParser } from "../ai/claudeIntent";
import { geocodePlace } from "../ai/geocode";
import { LruCache } from "../ai/lruCache";
import type { SearchIntentResponse } from "../ai/intentSchema";
import {
  createSearchIntentHandler,
  type SearchIntentDeps,
} from "../controllers/aiControllers";

type Limits = { perMinute: number; perDay: number };

const DEFAULT_LIMITS: Limits = { perMinute: 10, perDay: 100 };

const limiter = (windowMs: number, limit: number) =>
  rateLimit({
    windowMs,
    limit,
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
    limiter(60 * 1000, limits.perMinute),
    limiter(24 * 60 * 60 * 1000, limits.perDay),
    createSearchIntentHandler(deps)
  );
  return router;
};
