"use client";

import Image from "next/image";
import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import AskBar, { type AskBarHandle } from "./AskBar";
import OpeningSequence from "./OpeningSequence";
import { prefersReducedMotion, useMotionPrefs } from "./motion";

const HERO_IMAGE = "https://dte4lj9t9uodb.cloudfront.net/realestate/landing-hero.jpg";

export default function HeroSection() {
  const root = useRef<HTMLElement>(null);
  const ask = useRef<AskBarHandle>(null);
  const { reduce, fine } = useMotionPrefs();

  // Scrubbed with the scroll: the photo sinks, the copy rises and fades.
  useGSAP(
    () => {
      if (reduce || prefersReducedMotion()) return;
      const scrollTrigger = {
        trigger: root.current,
        start: "top top",
        end: "bottom top",
        scrub: true,
        refreshPriority: 3,
      };
      gsap.to(".hero-media", { yPercent: 16, ease: "none", scrollTrigger });
      gsap.to(".hero-inner", { yPercent: -14, opacity: 0.15, ease: "none", scrollTrigger });
    },
    { scope: root, dependencies: [reduce] }
  );

  // The photo shifts slightly against a fine pointer.
  useGSAP(
    () => {
      if (!fine || reduce) return;
      const pan = root.current?.querySelector(".hero-pan");
      if (!pan) return;
      const x = gsap.quickTo(pan, "xPercent", { duration: 1.4, ease: "power3" });
      const y = gsap.quickTo(pan, "yPercent", { duration: 1.4, ease: "power3" });
      const move = (e: PointerEvent) => {
        if (window.scrollY > window.innerHeight) return;
        x((e.clientX / window.innerWidth - 0.5) * -2);
        y((e.clientY / window.innerHeight - 0.5) * -2);
      };
      window.addEventListener("pointermove", move);
      return () => window.removeEventListener("pointermove", move);
    },
    { scope: root, dependencies: [fine, reduce] }
  );

  return (
    <section className="hero" id="top" ref={root}>
      <div className="hero-media">
        <div className="hero-pan">
          <Image
            src={HERO_IMAGE}
            alt="A modern house at dusk, its rooms lit warm behind tall windows"
            fill
            priority
            sizes="100vw"
          />
        </div>
      </div>
      <div className="hero-scrim" />
      <div className="hero-inner">
        <h1 className="hero-title">
          <span className="line">
            <span>Describe it.</span>
          </span>
          <span className="line">
            <span className="soft">We&apos;ll find it.</span>
          </span>
        </h1>
        <p className="hero-sub">
          Rentify reads a plain sentence and turns it into a search across real rental listings.
        </p>
        <AskBar id="hero" ref={ask} placeholder="Describe the home you want…" />
      </div>
      <p className="hero-foot">
        Scroll to see how it reads you <i>↓</i>
      </p>
      <OpeningSequence heroAsk={ask} />
    </section>
  );
}
