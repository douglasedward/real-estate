import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render } from "@testing-library/react";
import ParseSection from "./ParseSection";
import { LandingSentenceProvider, useLandingSentence } from "./LandingSentence";
import { DEMO_INTENT } from "./demo";
import { intentToFilters, type SearchIntentResponse } from "@/lib/searchIntent";

const { query } = vi.hoisted(() => ({
  query: vi.fn((): { data?: unknown[]; isError?: boolean } => ({ data: undefined })),
}));
vi.mock("@/state/api", () => ({ useGetPropertiesQuery: query }));

let setSentence: (text: string, intent: SearchIntentResponse) => void;
function Grab() {
  setSentence = useLandingSentence().setSentence;
  return null;
}

const renderSection = () =>
  render(
    <LandingSentenceProvider>
      <Grab />
      <ParseSection />
    </LandingSentenceProvider>
  );

const rows = () =>
  [...document.querySelectorAll(".parse-rows .row")].map((r) => [
    r.querySelector(".row-k")?.textContent,
    r.querySelector(".row-v-text")?.textContent,
  ]);
const count = () => document.querySelector(".parse-count")?.textContent;

beforeEach(() => query.mockClear());

describe("ParseSection", () => {
  it("lists the sentence's phrases as labelled rows, in sentence order", () => {
    renderSection();
    expect(document.querySelector("section#how")).not.toBeNull();
    expect(rows()).toEqual([
      ["Feel", "Quiet street"],
      ["Bedrooms", "2 beds"],
      ["Area", "Near Downtown"],
      ["Budget", "Up to $2,000/mo"],
      ["Pets", "Dogs allowed"],
    ]);
    expect([...document.querySelectorAll(".parse-sentence .ph")].map((p) => p.textContent)).toEqual(
      ["quiet", "2-bed", "near downtown", "under $2k", "dog friendly"]
    );
  });

  it("counts matching homes with the sentence's filters", () => {
    query.mockReturnValue({ data: new Array(10).fill({}) });
    renderSection();
    expect(query).toHaveBeenCalledWith(intentToFilters(DEMO_INTENT));
    expect(count()).toBe("10 homes match every part of it.");
  });

  it("uses the singular for one home", () => {
    query.mockReturnValue({ data: [{}] });
    renderSection();
    expect(count()).toBe("1 home matches every part of it.");
  });

  it("leaves the count out when the listings cannot be loaded", () => {
    query.mockReturnValue({ isError: true });
    renderSection();
    expect(document.querySelector(".parse-count")).toBeNull();
  });

  it("rebuilds from a new sentence", () => {
    query.mockReturnValue({ data: [] });
    renderSection();
    const intent: SearchIntentResponse = {
      ...DEMO_INTENT,
      phrases: [
        { text: "loft", field: "propertyType", label: "Apartment" },
        { text: "Venice", field: "place", label: "Near Venice" },
      ],
    };
    act(() => setSentence("a loft in Venice", intent));
    expect(rows()).toEqual([
      ["Type", "Apartment"],
      ["Area", "Near Venice"],
    ]);
    expect(document.querySelector(".parse-sentence")?.textContent).toBe("a loft in Venice");
    expect(query).toHaveBeenLastCalledWith(intentToFilters(intent));
  });
});
