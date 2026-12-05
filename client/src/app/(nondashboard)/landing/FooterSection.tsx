"use client";

import { useRef, type MouseEvent } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { prefersReducedMotion, scrollToSection, useMotionPrefs } from "./motion";

export default function FooterSection() {
  const root = useRef<HTMLElement>(null);
  const { reduce } = useMotionPrefs();

  useGSAP(
    () => {
      if (!root.current || reduce || prefersReducedMotion()) return;
      gsap.from(".foot-word .line > span", {
        yPercent: 100,
        duration: 1.4,
        ease: "expo.out",
        scrollTrigger: { trigger: root.current, start: "top 85%" },
      });
    },
    { scope: root, dependencies: [reduce] }
  );

  const toTop = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    scrollToSection("top");
  };

  return (
    <footer className="foot" ref={root}>
      <div className="foot-word">
        <span className="line">
          <span>rentify</span>
        </span>
      </div>
      <div className="foot-row">
        <span>© 2026 Rentify</span>
        <span>
          Listings are sample data. Photographs from{" "}
          <a href="https://unsplash.com" target="_blank" rel="noreferrer">
            Unsplash
          </a>
          .
        </span>
        <a href="#top" onClick={toTop}>
          Back to top ↑
        </a>
      </div>
    </footer>
  );
}
