"use client";

import { Fragment, useEffect, useRef, useState, type RefObject } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { AskBarHandle } from "./AskBar";
import { DEMO_SENTENCE } from "./demo";
import { INTRO_SEEN_KEY, prefersReducedMotion, useLenis } from "./motion";

// Read from <html> once per page load. Effects can run twice (StrictMode),
// and the shell's cleanup clears the class, so the first reading is kept
// and re-applied until the intro has played.
let introState: "unknown" | "pending" | "none" | "done" = "unknown";

const SAFETY_MS = 12000;
const FONT_WAIT_MS = 2500;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function OpeningSequence({
  heroAsk,
}: {
  heroAsk: RefObject<AskBarHandle | null>;
}) {
  const lenis = useLenis();
  const lenisRef = useRef(lenis);
  const running = useRef(false);
  const loaderRef = useRef<HTMLDivElement>(null);
  const sentenceRef = useRef<HTMLParagraphElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);
  const [done, setDone] = useState(false);

  // The shell creates Lenis after this component's first effect runs.
  useEffect(() => {
    lenisRef.current = lenis;
    if (lenis && running.current) lenis.stop();
  }, [lenis]);

  useEffect(() => {
    const html = document.documentElement;
    const loader = loaderRef.current;
    const scope = loader?.closest(".landing") ?? document.body;
    if (introState === "unknown") {
      introState = html.classList.contains("intro-pending") ? "pending" : "none";
    }

    // Repeat visit: a short fade-up. Reduced motion: the final state as is.
    if (introState !== "pending" || !loader) {
      const ctx = gsap.context(() => {
        if (prefersReducedMotion()) return;
        gsap.from(
          ".hero-title .line > span, .hero-sub, #ask-hero, .chips[data-for='ask-hero']",
          { y: 18, opacity: 0, duration: 0.6, stagger: 0.06, ease: "power3.out" }
        );
      }, scope);
      setDone(true);
      return () => ctx.revert();
    }

    html.classList.add("intro-pending");
    try {
      sessionStorage.setItem(INTRO_SEEN_KEY, "1");
    } catch {}
    loader.style.animation = "none";
    running.current = true;
    lenisRef.current?.stop();
    html.style.overflow = "hidden";
    window.scrollTo(0, 0);
    heroAsk.current?.showDemoPlain();

    let alive = true;
    let finished = false;
    const ctx = gsap.context(() => {}, scope);
    const unlock = () => {
      running.current = false;
      html.style.overflow = "";
      lenisRef.current?.start();
    };
    const finish = () => {
      if (finished || !alive) return;
      finished = true;
      introState = "done";
      html.classList.remove("intro-pending");
      unlock();
      setDone(true);
      ctx.add(() => gsap.set(".chips[data-for='ask-hero']", { opacity: 1 }));
      ScrollTrigger.refresh();
      void heroAsk.current?.playDemo();
    };
    // If anything below fails, the page still opens.
    const safety = setTimeout(finish, SAFETY_MS);

    const travel = () =>
      ctx.add(() => {
        const sentence = sentenceRef.current;
        const textEl = heroAsk.current?.textEl;
        if (!sentence || !textEl) return finish();
        gsap.set(textEl, { opacity: 0 });
        const a = sentence.getBoundingClientRect();
        const b = textEl.getBoundingClientRect();
        const k =
          parseFloat(getComputedStyle(textEl).fontSize) /
          parseFloat(getComputedStyle(sentence).fontSize);
        gsap.to(sentence, {
          x: `+=${b.left - a.left}`,
          y: `+=${b.top - a.top}`,
          scale: k,
          duration: 1.25,
          ease: "expo.inOut",
          onComplete: () => {
            gsap.set(textEl, { opacity: 1 });
            finish();
          },
        });
      });

    const play = () =>
      ctx.add(() => {
        const words = gsap.utils.toArray<HTMLElement>(".loader-sentence .w > span");
        gsap.set(words, { yPercent: 115 });
        gsap.set(["#ask-hero", ".chips[data-for='ask-hero']"], { opacity: 0 });
        const counter = { v: 0 };
        gsap
          .timeline()
          .to(
            counter,
            {
              v: 100,
              duration: 2.3,
              ease: "power2.inOut",
              onUpdate: () => {
                if (countRef.current) countRef.current.textContent = String(Math.round(counter.v));
              },
            },
            0
          )
          .to(gsap.utils.shuffle(words.slice()), { yPercent: 0, duration: 0.9, ease: "expo.out", stagger: 0.17 }, 0.15)
          .to([".loader-count span", ".loader-note"], { yPercent: 100, opacity: 0, duration: 0.55, ease: "power3.in" }, "+=.2")
          .addLabel("wipe")
          .to(".loader-bg", { clipPath: "inset(0% 0% 100% 0%)", duration: 1.25, ease: "expo.inOut" }, "wipe")
          .fromTo(".hero-pan", { scale: 1.22 }, { scale: 1, duration: 2, ease: "expo.out" }, "wipe+=.15")
          .to("#ask-hero", { opacity: 1, duration: 0.6 }, "wipe+=.35")
          .add(travel, "wipe")
          .from(".hero-title .line > span", { yPercent: 110, duration: 1.15, stagger: 0.1, ease: "expo.out" }, "wipe+=.55")
          // clearProps hands the nav back to its CSS: .nav has a transform
          // transition, and an inline transform left behind would both sit
          // 18 px low and override .nav.hide.
          .from(
            [".hero-sub", ".nav", ".hero-foot"],
            { opacity: 0, y: 18, duration: 0.9, stagger: 0.08, ease: "power3.out", clearProps: "transform,opacity" },
            "wipe+=.8"
          );
      });

    Promise.race([document.fonts?.ready, wait(FONT_WAIT_MS)]).then(() => {
      if (!alive) return;
      try {
        play();
      } catch {
        finish();
      }
    });

    return () => {
      alive = false;
      clearTimeout(safety);
      ctx.revert();
      if (!finished) {
        unlock();
        html.classList.remove("intro-pending");
      }
    };
  }, [heroAsk]);

  if (done) return null;
  return (
    <div className="landing-loader" aria-hidden="true" ref={loaderRef}>
      <div className="loader-bg" />
      <p className="loader-sentence" ref={sentenceRef}>
        {DEMO_SENTENCE.split(" ").map((word, i) => (
          <Fragment key={i}>
            {i > 0 && " "}
            <span className="w">
              <span>{word}</span>
            </span>
          </Fragment>
        ))}
      </p>
      <p className="loader-note">Reading your sentence</p>
      <div className="loader-count">
        <span ref={countRef}>0</span>
      </div>
    </div>
  );
}
