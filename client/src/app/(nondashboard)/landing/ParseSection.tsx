"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { useGetPropertiesQuery } from "@/state/api";
import { FIELD_ROW_LABEL, intentToFilters, segmentSentence } from "@/lib/searchIntent";
import { useLandingSentence } from "./LandingSentence";
import "./motion"; // registers ScrollTrigger and useGSAP

const CORAL_2 = "#F1ABAB";

// Where each phrase has to travel to land on its row's value.
type Flight = { dx: number; dy: number; s: number };

export default function ParseSection() {
  const { text, intent } = useLandingSentence();
  const { data, isError } = useGetPropertiesQuery(intentToFilters(intent));
  const count = data?.length;

  const segments = segmentSentence(text, intent.phrases);
  const parts = segments.flatMap((segment) =>
    segment.phrase === undefined ? [] : [{ text: segment.text, phrase: intent.phrases[segment.phrase] }]
  );

  const root = useRef<HTMLElement>(null);
  const flights = useRef<Flight[]>([]);

  useGSAP(
    () => {
      const section = root.current;
      if (!section) return;
      const stage = section.querySelector<HTMLElement>(".parse-stage")!;
      const sentence = section.querySelector<HTMLElement>(".parse-sentence")!;
      const all = (selector: string) => gsap.utils.toArray<HTMLElement>(selector, section);

      // Each clone starts on top of its phrase; the flight is measured to
      // its row's value, so a refresh (resize, fonts) re-measures first.
      const measure = () => {
        const s = stage.getBoundingClientRect();
        const fontSize = parseFloat(getComputedStyle(sentence).fontSize);
        const slots = all(".row-v-text");
        const clones = all(".clone");
        flights.current = all(".ph").map((ph, i) => {
          const a = ph.getBoundingClientRect();
          const b = slots[i].getBoundingClientRect();
          Object.assign(clones[i].style, {
            left: `${a.left - s.left}px`,
            top: `${a.top - s.top}px`,
            fontSize: `${fontSize}px`,
          });
          return {
            dx: b.left - a.left,
            dy: b.top - a.top,
            s: parseFloat(getComputedStyle(slots[i]).fontSize) / fontSize,
          };
        });
      };

      const mm = gsap.matchMedia();
      mm.add(
        {
          desktop: "(min-width: 821px) and (prefers-reduced-motion: no-preference)",
          phone: "(max-width: 820px) and (prefers-reduced-motion: no-preference)",
          reduce: "(prefers-reduced-motion: reduce)",
        },
        (context) => {
          const { phone, reduce } = context.conditions as Record<string, boolean>;
          const fillers = all(".fl");
          const phrases = all(".ph");
          if (reduce) {
            gsap.set(fillers, { opacity: 0.3 });
            gsap.set(phrases, { color: CORAL_2 });
            return;
          }

          gsap.from(".parse-title .line > span", {
            yPercent: 110,
            duration: 1.1,
            ease: "expo.out",
            scrollTrigger: { trigger: section, start: "top 70%", refreshPriority: 2 },
          });

          const n = phrases.length;
          if (n === 0) return;
          measure();
          ScrollTrigger.addEventListener("refreshInit", measure);

          const keys = all(".row-k");
          const values = all(".row-v-text");
          const clones = all(".clone");
          const countEl = section.querySelector(".parse-count");
          gsap.set([...keys, ...values, ...(countEl ? [countEl] : [])], { opacity: 0 });

          const [base, per] = phone ? [0.9, 0.4] : [1.3, 0.65];
          const tl = gsap.timeline({
            defaults: { ease: "none" },
            scrollTrigger: {
              trigger: section,
              start: "top top",
              end: () => `+=${window.innerHeight * (base + n * per)}`,
              pin: true,
              scrub: 1,
              refreshPriority: 2,
              invalidateOnRefresh: true,
            },
          });
          tl.to(fillers, { opacity: 0.16, duration: 1 }).to(phrases, { color: CORAL_2, duration: 1 }, "<");
          phrases.forEach((_, i) => {
            const at = 1.25 + i * 1.05;
            tl.set(clones[i], { opacity: 1 }, at)
              .set(phrases[i], { opacity: 0.16 }, at)
              .to(keys[i], { opacity: 1, duration: 0.35 }, at + 0.1)
              .to(
                clones[i],
                {
                  x: () => flights.current[i].dx,
                  y: () => flights.current[i].dy,
                  scale: () => flights.current[i].s,
                  duration: 1,
                  ease: "power3.inOut",
                },
                at
              )
              .to(clones[i], { opacity: 0, duration: 0.18 }, at + 0.86)
              .to(values[i], { opacity: 1, duration: 0.18 }, at + 0.86);
          });
          if (countEl) {
            tl.fromTo(
              countEl,
              { opacity: 0, y: 24 },
              { opacity: 1, y: 0, duration: 0.7, ease: "power2.out" },
              "+=.1"
            );
          }
          tl.to({}, { duration: 0.9 });

          return () => ScrollTrigger.removeEventListener("refreshInit", measure);
        }
      );

      // A new sentence changes this pin's length and everything below it.
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
    },
    { scope: root, dependencies: [text, intent], revertOnUpdate: true }
  );

  return (
    <section className="parse" id="how" aria-labelledby="how-title" ref={root}>
      <div className="parse-stage">
        <h2 className="parse-title" id="how-title">
          <span className="line">
            <span>It reads like a person.</span>
          </span>
        </h2>
        <p className="parse-sentence" key={`s-${text}`}>
          {segments.map((segment, i) =>
            segment.phrase === undefined ? (
              <span key={i} className="fl">
                {segment.text}
              </span>
            ) : (
              <span key={i} className="ph">
                {segment.text}
              </span>
            )
          )}
        </p>
        <div className="parse-side">
          <div className="parse-rows" key={`r-${text}`}>
            {parts.map(({ phrase }, i) => (
              <div className="row" key={i}>
                <span className="row-k">{FIELD_ROW_LABEL[phrase.field]}</span>
                <span className="row-v">
                  <span className="row-v-text">{phrase.label}</span>
                </span>
              </div>
            ))}
          </div>
          {!isError && (
            <p className="parse-count">
              <b>{count ?? "…"}</b> {count === 1 ? "home matches" : "homes match"} every part of it.
            </p>
          )}
        </div>
        <div className="parse-clones" aria-hidden="true" key={`c-${text}`}>
          {parts.map((part, i) => (
            <div className="clone" key={i}>
              {part.text}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
