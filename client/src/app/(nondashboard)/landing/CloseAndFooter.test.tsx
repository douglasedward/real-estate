import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import CloseSection from "./CloseSection";
import FooterSection from "./FooterSection";
import { LandingSentenceProvider } from "./LandingSentence";
import { DEMO_SENTENCE } from "./demo";

const { scrollToSection } = vi.hoisted(() => ({ scrollToSection: vi.fn() }));
vi.mock("./motion", async (original) => ({
  ...(await original<typeof import("./motion")>()),
  scrollToSection,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("react-redux", () => ({ useDispatch: () => vi.fn() }));

describe("CloseSection", () => {
  it("is the #start section with a coral search bar holding the current sentence", () => {
    render(
      <LandingSentenceProvider>
        <CloseSection />
      </LandingSentenceProvider>
    );
    const section = document.querySelector("section#start.close");
    expect(section?.textContent).toContain("Your next home,in one sentence.");
    const form = document.getElementById("ask-close");
    expect(form?.getAttribute("data-variant")).toBe("coral");
    const input = form?.querySelector("input") as HTMLInputElement;
    expect(input.placeholder).toBe("Try: loft with big windows near the park");
    expect(input.value).toBe(DEMO_SENTENCE);
  });
});

describe("FooterSection", () => {
  it("credits Unsplash, says the listings are sample data and goes back to the top", () => {
    render(<FooterSection />);
    expect(screen.getByText("© 2026 Rentify")).toBeTruthy();
    const unsplash = screen.getByRole("link", { name: "Unsplash" });
    expect(unsplash.getAttribute("href")).toBe("https://unsplash.com");
    expect(unsplash.parentElement?.textContent).toBe(
      "Listings are sample data. Photographs from Unsplash."
    );
    fireEvent.click(screen.getByRole("link", { name: "Back to top ↑" }));
    expect(scrollToSection).toHaveBeenCalledWith("top");
  });
});
