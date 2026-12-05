"use client";

import { useEffect, type RefObject } from "react";
import gsap from "gsap";
import { useMotionPrefs } from "./motion";

// The element leans toward a fine pointer and springs back when it leaves.
export function useMagnetic<T extends HTMLElement>(ref: RefObject<T | null>) {
  const { fine, reduce } = useMotionPrefs();

  useEffect(() => {
    const el = ref.current;
    if (!el || !fine || reduce) return;
    const ease = "elastic.out(1,.4)";
    const x = gsap.quickTo(el, "x", { duration: 0.7, ease });
    const y = gsap.quickTo(el, "y", { duration: 0.7, ease });
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      x((e.clientX - r.left - r.width / 2) * 0.35);
      y((e.clientY - r.top - r.height / 2) * 0.45);
    };
    const leave = () => {
      x(0);
      y(0);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      gsap.killTweensOf(el);
      gsap.set(el, { x: 0, y: 0 });
    };
  }, [ref, fine, reduce]);
}
