import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { makeStore } from "@/state/redux";
import { setFilters, toggleFiltersFullOpen } from "@/state";
import FiltersBar from "./FiltersBar";
import FiltersFull from "./FiltersFull";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/search",
}));

const PASADENA: [number, number] = [-118.1445, 34.1478];

// A radius set by the landing page's AI search ("walking distance to Silver
// Lake") is not shown on /search, so it must not follow a new location.
const aiSearchStore = () => {
  const store = makeStore();
  store.dispatch(
    setFilters({ location: "Silver Lake", coordinates: [-118.27, 34.087], radiusKm: 1 })
  );
  return store;
};

beforeEach(() => {
  // The panel's price slider (Radix) measures itself; jsdom has no ResizeObserver.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({ json: async () => ({ features: [{ center: PASADENA }] }) })
  );
});
afterEach(() => vi.unstubAllGlobals());

describe("location search on /search", () => {
  it("the filters bar clears an AI-set radius when the location changes", async () => {
    const store = aiSearchStore();
    render(
      <Provider store={store}>
        <FiltersBar />
      </Provider>
    );
    fireEvent.change(screen.getByPlaceholderText("Search location"), {
      target: { value: "Pasadena" },
    });
    fireEvent.click(screen.getByPlaceholderText("Search location").nextElementSibling!);
    await waitFor(() => expect(store.getState().global.filters.coordinates).toEqual(PASADENA));
    expect(store.getState().global.filters.radiusKm).toBeNull();
  });

  it("the full filters panel clears an AI-set radius when the location changes", async () => {
    const store = aiSearchStore();
    store.dispatch(toggleFiltersFullOpen());
    render(
      <Provider store={store}>
        <FiltersFull />
      </Provider>
    );
    fireEvent.change(screen.getByPlaceholderText("Enter location"), {
      target: { value: "Pasadena" },
    });
    fireEvent.click(screen.getByPlaceholderText("Enter location").nextElementSibling!);
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    await waitFor(() => expect(store.getState().global.filters.coordinates).toEqual(PASADENA));
    expect(store.getState().global.filters.radiusKm).toBeNull();
  });
});
