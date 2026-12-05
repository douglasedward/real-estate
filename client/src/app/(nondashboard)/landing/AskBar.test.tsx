import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import AskBar from "./AskBar";
import { LandingSentenceProvider, useLandingSentence } from "./LandingSentence";
import { DEMO_INTENT, DEMO_SENTENCE } from "./demo";
import { setFilters } from "@/state";
import { filtersToSearchHref, intentToFilters, type SearchIntentResponse } from "@/lib/searchIntent";

const { push, dispatch, holdInView } = vi.hoisted(() => ({
  push: vi.fn(),
  dispatch: vi.fn(),
  holdInView: vi.fn(),
}));
vi.mock("./motion", async (original) => ({
  ...(await original<typeof import("./motion")>()),
  holdInView,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("react-redux", () => ({ useDispatch: () => dispatch }));

const TYPED = "2 bed in Santa Monica with a pool";
const TYPED_INTENT: SearchIntentResponse = {
  filters: {
    beds: 2,
    baths: null,
    priceMin: null,
    priceMax: null,
    propertyType: null,
    amenities: ["Pool"],
    highlights: [],
    petsAllowed: null,
  },
  phrases: [
    { text: "2 bed", field: "beds", label: "2 beds" },
    { text: "Santa Monica", field: "place", label: "Near Santa Monica" },
    { text: "pool", field: "amenities", label: "Pool" },
  ],
  location: { label: "Santa Monica", coordinates: [-118.4912, 34.0195], radiusKm: 3 },
};
const NOTHING: SearchIntentResponse = {
  filters: { ...TYPED_INTENT.filters, beds: null, amenities: [] },
  phrases: [],
  location: null,
};

let intentResponse: () => Response;
let geocodeResponse: () => Response;
const fetchMock = vi.fn(async (url: string) =>
  String(url).includes("/ai/search-intent") ? intentResponse() : geocodeResponse()
);
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const aiCalls = () => fetchMock.mock.calls.filter(([u]) => String(u).includes("/ai/"));

function Probe() {
  const { text, source } = useLandingSentence();
  return <output data-testid="probe">{`${source}|${text}`}</output>;
}

const renderBars = () =>
  render(
    <LandingSentenceProvider>
      <AskBar id="hero" placeholder="Describe the home you want…" />
      <AskBar id="close" variant="coral" placeholder="Try: loft with big windows near the park" />
      <Probe />
    </LandingSentenceProvider>
  );

const form = (id: string) => document.getElementById(`ask-${id}`) as HTMLFormElement;
const input = (id: string) => form(id).querySelector("input") as HTMLInputElement;
const chips = (id: string) =>
  [...document.querySelectorAll(`.chips[data-for="ask-${id}"] .chip`)].map((c) => c.textContent);
const litHits = (id: string) =>
  [...form(id).querySelectorAll(".hit.on")].map((h) => h.textContent);

const type = async (id: string, text: string) => {
  fireEvent.change(input(id), { target: { value: text } });
  await act(async () => {
    vi.advanceTimersByTime(600);
  });
  await act(async () => {});
};
const submit = async (id: string) => {
  await act(async () => {
    fireEvent.submit(form(id));
  });
  await act(async () => {});
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
  );
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN", "tok");
  intentResponse = () => json(TYPED_INTENT);
  geocodeResponse = () => json({ features: [] });
  fetchMock.mockClear();
  push.mockClear();
  dispatch.mockClear();
  holdInView.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("AskBar", () => {
  it("starts on the demo sentence with its chips and never reads it from the API", async () => {
    renderBars();
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(input("close").value).toBe(DEMO_SENTENCE);
    expect(chips("close")).toEqual(DEMO_INTENT.phrases.map((p) => p.label));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reads a typed sentence live, lights its phrases and shares it", async () => {
    renderBars();
    fireEvent.change(input("hero"), { target: { value: TYPED } });
    expect(form("hero").classList.contains("thinking")).toBe(true);
    await type("hero", TYPED);
    expect(aiCalls()).toHaveLength(1);
    expect(form("hero").classList.contains("thinking")).toBe(false);
    expect(litHits("hero")).toEqual(["2 bed", "Santa Monica", "pool"]);
    expect(chips("hero")).toEqual(["2 beds", "Near Santa Monica", "Pool"]);
    expect(screen.getByTestId("probe").textContent).toBe(`visitor|${TYPED}`);
  });

  it("keeps the bar in place on screen while sharing its sentence rebuilds the page", async () => {
    renderBars();
    await type("close", TYPED);
    expect(holdInView).toHaveBeenCalledWith(form("close"));
  });

  it("shows the sentence from the other bar with its chips", async () => {
    renderBars();
    await type("hero", TYPED);
    expect(input("close").value).toBe(TYPED);
    expect(chips("close")).toEqual(["2 beds", "Near Santa Monica", "Pool"]);
    expect(aiCalls()).toHaveLength(1);
  });

  it("does not share a sentence that yields nothing usable", async () => {
    intentResponse = () => json(NOTHING);
    renderBars();
    await type("hero", "asdf qwer zxcv");
    expect(screen.getByTestId("probe").textContent).toBe(`demo|${DEMO_SENTENCE}`);
    expect(chips("hero")).toEqual([]);
  });

  it("Search goes to /search with the sentence's filters", async () => {
    renderBars();
    await type("hero", TYPED);
    await submit("hero");
    const filters = intentToFilters(TYPED_INTENT);
    expect(dispatch).toHaveBeenCalledWith(setFilters(filters));
    expect(push).toHaveBeenCalledWith(filtersToSearchHref(filters));
    expect(aiCalls()).toHaveLength(1);
  });

  it("Search on the demo sentence uses the demo intent without calling the API", async () => {
    renderBars();
    await submit("close");
    expect(push).toHaveBeenCalledWith(filtersToSearchHref(intentToFilters(DEMO_INTENT)));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("Search with nothing usable shows the note and stays", async () => {
    intentResponse = () => json(NOTHING);
    renderBars();
    fireEvent.change(input("hero"), { target: { value: "asdf qwer zxcv" } });
    await submit("hero");
    expect(chips("hero")).toEqual([
      "Add a little more: a budget, a place or a number of bedrooms.",
    ]);
    expect(push).not.toHaveBeenCalled();
  });

  it("Search falls back to a place search when the reader is unavailable", async () => {
    intentResponse = () => json({ message: "unavailable" }, 503);
    geocodeResponse = () => json({ features: [{ center: [-118.4912, 34.0195] }] });
    renderBars();
    fireEvent.change(input("hero"), { target: { value: "Santa Monica" } });
    await submit("hero");
    expect(push).toHaveBeenCalledWith(
      "/search?location=Santa+Monica&coordinates=-118.4912%2C34.0195"
    );
  });

  it("Search shows the note when the reader is unavailable and the place is unknown", async () => {
    intentResponse = () => json({ message: "unavailable" }, 503);
    renderBars();
    fireEvent.change(input("hero"), { target: { value: "zzzz qqqq" } });
    await submit("hero");
    expect(chips("hero")).toEqual([
      "Add a little more: a budget, a place or a number of bedrooms.",
    ]);
    expect(push).not.toHaveBeenCalled();
  });

  it("caps input at 280 characters", () => {
    renderBars();
    expect(input("hero").maxLength).toBe(280);
  });
});
