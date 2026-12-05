import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import ResultsSection from "./ResultsSection";
import { LandingSentenceProvider } from "./LandingSentence";
import { DEMO_INTENT } from "./demo";
import { intentToFilters } from "@/lib/searchIntent";

const home = (id: number, postedDate: string) => ({
  id,
  name: `Home ${id}`,
  beds: 2,
  baths: 1,
  pricePerMonth: 1840 + id,
  photoUrls: [`https://dte4lj9t9uodb.cloudfront.net/realestate/seed/cover-apt-0${id}.jpg`],
  postedDate,
  location: { city: "Downtown", coordinates: { longitude: -118.2437, latitude: 34.0522 } },
});

const { responses, query } = vi.hoisted(() => {
  const responses: { matches?: unknown[]; newest?: unknown[] } = {};
  const query = vi.fn((args: object, opts?: { skip?: boolean }) => {
    if (opts?.skip) return { data: undefined };
    return { data: Object.keys(args).length === 0 ? responses.newest : responses.matches };
  });
  return { responses, query };
});
vi.mock("@/state/api", () => ({ useGetPropertiesQuery: query }));

const panels = () =>
  [...document.querySelectorAll("#results .panel")].map((panel) => ({
    href: panel.getAttribute("href"),
    cursor: panel.getAttribute("data-cursor"),
    name: panel.querySelector("h3")?.textContent,
    chips: [...panel.querySelectorAll(".panel-match .chip")].map((c) => c.textContent),
    price: panel.querySelector(".panel-price")?.textContent,
  }));
const title = () => document.querySelector("#results-title")?.textContent;

const renderSection = () =>
  render(
    <LandingSentenceProvider>
      <ResultsSection />
    </LandingSentenceProvider>
  );

describe("ResultsSection", () => {
  it("shows the matches as linked panels with the sentence's chips", () => {
    responses.matches = [1, 2, 3, 4].map((id) => home(id, "2026-11-01"));
    responses.newest = [];
    renderSection();
    expect(query).toHaveBeenCalledWith(intentToFilters(DEMO_INTENT));
    expect(title()).toBe("4 homessaid yes.");
    const shown = panels();
    expect(shown).toHaveLength(4);
    expect(shown[0]).toEqual({
      href: "/search/1",
      cursor: "view",
      name: "Home 1",
      chips: ["Quiet street", "2 beds", "Near Downtown", "Up to $2,000/mo"],
      price: "$1,841per month",
    });
  });

  it("fills to three panels with the newest homes, without chips", () => {
    responses.matches = [home(1, "2026-11-01")];
    responses.newest = [home(7, "2026-11-30"), home(1, "2026-11-01"), home(8, "2026-11-29")];
    renderSection();
    expect(title()).toBe("1 homesaid yes.");
    expect(panels().map((p) => [p.name, p.chips.length])).toEqual([
      ["Home 1", 4],
      ["Home 7", 0],
      ["Home 8", 0],
    ]);
  });

  it("says so when nothing matches", () => {
    responses.matches = [];
    responses.newest = [home(7, "2026-11-30")];
    renderSection();
    expect(title()).toBe("No homes yet,here are the newest.");
  });
});
