import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { INTRO_GATE_SCRIPT, holdInView, scrollToSection, useMotionPrefs } from "./motion";

const stubMedia = (matching: string[]) =>
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: matching.includes(query),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
  );

const runGate = () => new Function(INTRO_GATE_SCRIPT)();
const html = document.documentElement;

beforeEach(() => {
  html.className = "";
  sessionStorage.clear();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("INTRO_GATE_SCRIPT", () => {
  it("marks the page intro-pending on a first visit with motion allowed", () => {
    stubMedia([]);
    runGate();
    expect(html.classList.contains("intro-pending")).toBe(true);
  });

  it("does nothing with reduced motion", () => {
    stubMedia(["(prefers-reduced-motion: reduce)"]);
    runGate();
    expect(html.classList.contains("intro-pending")).toBe(false);
  });

  it("does nothing once the intro was seen this session", () => {
    stubMedia([]);
    sessionStorage.setItem("rentify:intro-seen", "1");
    runGate();
    expect(html.classList.contains("intro-pending")).toBe(false);
  });

  it("swallows storage errors and leaves the page ungated", () => {
    stubMedia([]);
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(runGate).not.toThrow();
    expect(html.classList.contains("intro-pending")).toBe(false);
  });
});

describe("useMotionPrefs", () => {
  it("reads reduced motion, fine pointer and phone width", () => {
    stubMedia(["(hover: hover) and (pointer: fine)", "(max-width: 820px)"]);
    const { result } = renderHook(() => useMotionPrefs());
    expect(result.current).toEqual({ reduce: false, fine: true, phone: true });
  });
});

describe("scrollToSection", () => {
  it("scrolls the window to an unpinned section's top when Lenis is off", () => {
    stubMedia(["(prefers-reduced-motion: reduce)"]);
    const section = document.createElement("section");
    section.id = "how";
    document.body.appendChild(section);
    vi.spyOn(section, "getBoundingClientRect").mockReturnValue({ top: 640 } as DOMRect);
    const scrollTo = vi.fn();
    vi.stubGlobal("scrollTo", scrollTo);

    scrollToSection("how");
    expect(scrollTo).toHaveBeenCalledWith({ top: 640, behavior: "auto" });
    section.remove();
  });

  it("ignores an unknown id", () => {
    const scrollTo = vi.fn();
    vi.stubGlobal("scrollTo", scrollTo);
    scrollToSection("nope");
    expect(scrollTo).not.toHaveBeenCalled();
  });
});

// Typing in the close bar rebuilds the pinned sections above it, which
// changes the page height under a fixed scroll position.
describe("holdInView", () => {
  const anchored = (tops: number[]) => {
    const el = document.createElement("div");
    let i = 0;
    el.getBoundingClientRect = () => ({ top: tops[Math.min(i++, tops.length - 1)] }) as DOMRect;
    return el;
  };

  it("after a ScrollTrigger refresh, scrolls so the element is back where it was", () => {
    const scrollTo = vi.fn();
    vi.stubGlobal("scrollTo", scrollTo);
    vi.spyOn(window, "scrollY", "get").mockReturnValue(3216);
    const release = holdInView(anchored([298, 6072]));
    ScrollTrigger.refresh();
    expect(scrollTo).toHaveBeenCalledWith(0, 3216 + 6072 - 298);
    release();
  });

  it("lets go once the visitor scrolls", () => {
    const scrollTo = vi.fn();
    vi.stubGlobal("scrollTo", scrollTo);
    const release = holdInView(anchored([298, 6072]));
    window.dispatchEvent(new Event("wheel"));
    ScrollTrigger.refresh();
    expect(scrollTo).not.toHaveBeenCalled();
    release();
  });
});
