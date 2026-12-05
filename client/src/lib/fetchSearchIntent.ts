import type { SearchIntentResponse } from "@/lib/searchIntent";

export class RateLimitedError extends Error {
  constructor() {
    super("rate_limited");
    this.name = "RateLimitedError";
  }
}

export class IntentUnavailableError extends Error {
  constructor() {
    super("unavailable");
    this.name = "IntentUnavailableError";
  }
}

const isAbort = (error: unknown) =>
  (error as { name?: string } | null)?.name === "AbortError";

// POST /ai/search-intent. No auth: the endpoint is public and rate limited.
// An abort is passed through untouched so callers can tell it apart.
export const fetchSearchIntent = async (
  text: string,
  signal?: AbortSignal
): Promise<SearchIntentResponse> => {
  let response: Response;
  try {
    response = await fetch(
      `${process.env.NEXT_PUBLIC_API_BASE_URL ?? ""}/ai/search-intent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
        signal,
      }
    );
  } catch (error) {
    if (isAbort(error)) throw error;
    throw new IntentUnavailableError();
  }

  if (response.status === 429) throw new RateLimitedError();
  if (!response.ok) throw new IntentUnavailableError();
  try {
    return (await response.json()) as SearchIntentResponse;
  } catch (error) {
    if (isAbort(error)) throw error;
    throw new IntentUnavailableError();
  }
};
