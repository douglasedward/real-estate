"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Bricolage_Grotesque } from "next/font/google";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import {
  INTRO_GATE_SCRIPT,
  LenisContext,
  setActiveLenis,
  useMotionPrefs,
} from "./motion";
import "./landing.css";

const display = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-display",
  // Variable weight (200 to 800) plus the optical-size axis. next/font
  // refuses `axes` with a fixed weight list, and 300/400/500/800 all fall
  // inside the variable range.
  axes: ["opsz"],
});

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function LandingShell({ children }: { children: ReactNode }) {
  const { reduce, fine } = useMotionPrefs();
  const showCursor = fine && !reduce;
  const [lenis, setLenis] = useState<Lenis | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const cursor = useRef<HTMLDivElement>(null);

  // Smooth scroll, driven by GSAP's ticker so ScrollTrigger and Lenis agree.
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    if (reduce || prefersReducedMotion()) return;
    const instance = new Lenis({ lerp: 0.085, smoothWheel: true });
    instance.on("scroll", ScrollTrigger.update);
    const raf = (time: number) => instance.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    setActiveLenis(instance);
    setLenis(instance);
    return () => {
      gsap.ticker.remove(raf);
      gsap.ticker.lagSmoothing(500, 33);
      instance.destroy();
      setActiveLenis(null);
      setLenis(null);
    };
  }, [reduce]);

  // Nav hides on the way down, returns on the way up; triggers re-measure
  // once fonts and images have settled.
  useEffect(() => {
    const nav = root.current?.querySelector(".nav");
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (y !== last) nav?.classList.toggle("hide", y > last && y > 140);
      last = y;
    };
    let alive = true;
    const refresh = () => alive && ScrollTrigger.refresh();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("load", refresh);
    document.fonts?.ready.then(refresh);
    return () => {
      alive = false;
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("load", refresh);
      nav?.classList.remove("hide");
      ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
      document.documentElement.classList.remove("intro-pending");
    };
  }, []);

  // Custom cursor for fine pointers.
  useEffect(() => {
    const el = cursor.current;
    if (!showCursor || !el) return;
    document.body.classList.add("has-cursor");
    const xTo = gsap.quickTo(el, "x", { duration: 0.45, ease: "power3" });
    const yTo = gsap.quickTo(el, "y", { duration: 0.45, ease: "power3" });
    const move = (e: PointerEvent) => {
      el.classList.remove("is-hidden");
      xTo(e.clientX);
      yTo(e.clientY);
    };
    const leave = () => el.classList.add("is-hidden");
    const over = (e: PointerEvent) => {
      if (!(e.target instanceof Element)) return;
      const view = !!e.target.closest('[data-cursor="view"]');
      el.classList.toggle("is-view", view);
      el.classList.toggle("is-text", !!e.target.closest(".ask-field"));
      el.classList.toggle("is-link", !view && !!e.target.closest("a,button"));
    };
    window.addEventListener("pointermove", move);
    document.documentElement.addEventListener("mouseleave", leave);
    document.addEventListener("pointerover", over);
    return () => {
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("mouseleave", leave);
      document.removeEventListener("pointerover", over);
      document.body.classList.remove("has-cursor");
      gsap.killTweensOf(el);
    };
  }, [showCursor]);

  return (
    <LenisContext.Provider value={lenis}>
      <div ref={root} className={`landing ${display.variable}`}>
        <script dangerouslySetInnerHTML={{ __html: INTRO_GATE_SCRIPT }} />
        {showCursor && (
          <>
            <div className="grain" aria-hidden="true" />
            <div ref={cursor} className="cursor is-hidden" aria-hidden="true">
              <span>View</span>
            </div>
          </>
        )}
        {children}
      </div>
    </LenisContext.Provider>
  );
}
