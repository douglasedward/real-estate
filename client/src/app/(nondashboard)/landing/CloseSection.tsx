"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import AskBar from "./AskBar";
import { prefersReducedMotion, useMotionPrefs } from "./motion";

export default function CloseSection() {
  const root = useRef<HTMLElement>(null);
  const { reduce } = useMotionPrefs();

  useGSAP(
    () => {
      const section = root.current;
      if (!section || reduce || prefersReducedMotion()) return;
      gsap.from(".close-title .line > span", {
        yPercent: 110,
        stagger: 0.1,
        duration: 1.2,
        ease: "expo.out",
        scrollTrigger: { trigger: section, start: "top 70%" },
      });
      gsap.fromTo(
        ".close-title",
        { scale: 0.86 },
        {
          scale: 1,
          ease: "none",
          scrollTrigger: { trigger: section, start: "top bottom", end: "top 20%", scrub: true },
        }
      );
      gsap.from([".close-sub", "#ask-close", ".chips[data-for='ask-close']"], {
        y: 24,
        opacity: 0,
        stagger: 0.08,
        duration: 0.9,
        ease: "power3.out",
        scrollTrigger: { trigger: section.querySelector(".close-sub"), start: "top 85%" },
      });
    },
    { scope: root, dependencies: [reduce] }
  );

  return (
    <section className="close" id="start" aria-labelledby="close-title" ref={root}>
      <h2 className="close-title" id="close-title">
        <span className="line">
          <span>Your next home,</span>
        </span>
        <span className="line">
          <span className="soft">in one sentence.</span>
        </span>
      </h2>
      <p className="close-sub">
        Type it the way you&apos;d say it to a friend. Rentify works out the filters, the area and
        the budget.
      </p>
      <AskBar id="close" variant="coral" placeholder="Try: loft with big windows near the park" />
    </section>
  );
}
