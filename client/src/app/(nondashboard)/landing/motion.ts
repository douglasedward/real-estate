"use client";

import { createContext, useContext, useSyncExternalStore } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import type Lenis from "lenis";

// Registered on load rather than in an effect: section effects run before
// the shell's, and they create ScrollTriggers.
if (typeof window !== "undefined") gsap.registerPlugin(ScrollTrigger, useGSAP);

export const INTRO_SEEN_KEY = "rentify:intro-seen";

// Runs inline before first paint (see LandingShell). It only adds a class:
// the loader is shown by CSS behind that class and hides itself after 8 s,
// so a page whose JavaScript never boots still ends up readable.
export const INTRO_GATE_SCRIPT = `try{if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&!sessionStorage.getItem('${INTRO_SEEN_KEY}')){document.documentElement.classList.add('intro-pending')}}catch(e){}`;

const QUERIES = {
  reduce: "(prefers-reduced-motion: reduce)",
  fine: "(hover: hover) and (pointer: fine)",
  phone: "(max-width: 820px)",
} as const;

// For code that runs once at mount: useMotionPrefs still holds the server
// snapshot (all false) during hydration.
export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia(QUERIES.reduce).matches;

const useMedia = (query: string) =>
  useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false
  );

export function useMotionPrefs() {
  return {
    reduce: useMedia(QUERIES.reduce),
    fine: useMedia(QUERIES.fine),
    phone: useMedia(QUERIES.phone),
  };
}

export const LenisContext = createContext<Lenis | null>(null);
export const useLenis = () => useContext(LenisContext);

let activeLenis: Lenis | null = null;
export const setActiveLenis = (lenis: Lenis | null) => {
  activeLenis = lenis;
};

// Scrolls to a section. A pinned section is reached at its trigger's start,
// because its box no longer sits where the scroll position for it is.
export function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const pinned = ScrollTrigger.getAll().find((t) => t.trigger === el && t.pin);
  const top = pinned ? pinned.start : el.getBoundingClientRect().top + window.scrollY;
  if (activeLenis) {
    activeLenis.scrollTo(top, { duration: 1.8 });
    return;
  }
  const reduce = window.matchMedia(QUERIES.reduce).matches;
  window.scrollTo({ top, behavior: reduce ? "auto" : "smooth" });
}

const LET_GO_EVENTS = ["wheel", "touchstart", "pointerdown"] as const;
let releaseHold: (() => void) | null = null;

// Changing the sentence rebuilds the pinned sections, which changes the page
// height above anything below them while the scroll position stays a number.
// Until the visitor scrolls (or `ms` passes), every ScrollTrigger refresh puts
// `el` back where it sat on screen. Returns a function that lets go early.
export function holdInView(el: Element, ms = 4000): () => void {
  releaseHold?.();
  const top = el.getBoundingClientRect().top;
  const restore = () => {
    const delta = el.getBoundingClientRect().top - top;
    if (Math.abs(delta) < 1) return;
    const y = window.scrollY + delta;
    if (activeLenis) activeLenis.scrollTo(y, { immediate: true, force: true });
    else window.scrollTo(0, y);
  };
  const release = () => {
    clearTimeout(timer);
    ScrollTrigger.removeEventListener("refresh", restore);
    LET_GO_EVENTS.forEach((e) => window.removeEventListener(e, release));
    if (releaseHold === release) releaseHold = null;
  };
  const timer = setTimeout(release, ms);
  ScrollTrigger.addEventListener("refresh", restore);
  LET_GO_EVENTS.forEach((e) => window.addEventListener(e, release, { passive: true }));
  releaseHold = release;
  return release;
}
