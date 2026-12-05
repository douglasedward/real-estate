"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { useGetPropertiesQuery } from "@/state/api";
import { intentToFilters } from "@/lib/searchIntent";
import { useLandingSentence } from "./LandingSentence";
import { panelMeta, pickPanels, resultsTitle, type Listing } from "./results";
import "./motion"; // registers ScrollTrigger and useGSAP

const PLACEHOLDER = "https://dte4lj9t9uodb.cloudfront.net/realestate/placeholder.jpg";

function PanelPhoto({ listing, eager }: { listing: Listing; eager: boolean }) {
  const [src, setSrc] = useState(listing.photoUrls?.[0] || PLACEHOLDER);
  return (
    <div className="panel-img">
      <Image
        src={src}
        alt={listing.name}
        fill
        sizes="100vw"
        loading={eager ? "eager" : "lazy"}
        onError={() => setSrc(PLACEHOLDER)}
      />
    </div>
  );
}

export default function ResultsSection() {
  const { intent } = useLandingSentence();
  const matchesQuery = useGetPropertiesQuery(intentToFilters(intent));
  const matches = matchesQuery.data as Listing[] | undefined;
  const needFill = matches !== undefined && matches.length < 3;
  const fill = useGetPropertiesQuery({}, { skip: !needFill });
  const newest = fill.data as Listing[] | undefined;
  const ready = matches !== undefined && (!needFill || newest !== undefined || fill.isError);

  const panels = ready ? pickPanels(matches, newest ?? []) : [];
  const title = resultsTitle(matches?.length ?? 0);
  const chips = intent.phrases.slice(0, 4).map((phrase) => phrase.label);
  const panelKey = panels.map((p) => p.listing.id).join(",");

  const root = useRef<HTMLElement>(null);

  // Pinned: the first photo opens to full bleed, then the panels run
  // sideways while each photo shifts inside its frame.
  useGSAP(
    () => {
      const section = root.current;
      if (!section || !panelKey) return;
      const mm = gsap.matchMedia();
      mm.add(
        {
          desktop: "(min-width: 821px) and (prefers-reduced-motion: no-preference)",
          phone: "(max-width: 820px) and (prefers-reduced-motion: no-preference)",
        },
        (context) => {
          const { phone } = context.conditions as Record<string, boolean>;
          const all = gsap.utils.toArray<HTMLElement>(".panel", section);
          const track = section.querySelector<HTMLElement>(".track")!;
          const first = all[0];
          const n = all.length;
          const [base, per] = phone ? [1, 0.6] : [1.4, 0.9];
          const tl = gsap.timeline({
            defaults: { ease: "none" },
            scrollTrigger: {
              trigger: section,
              start: "top top",
              end: () => `+=${window.innerHeight * (base + (n - 1) * per)}`,
              pin: true,
              scrub: 1,
              refreshPriority: 1,
              invalidateOnRefresh: true,
            },
          });
          tl.fromTo(
            first.querySelector(".panel-media"),
            { clipPath: "inset(26% 35% 26% 35% round 18px)" },
            { clipPath: "inset(0% 0% 0% 0% round 0px)", duration: 1.1, ease: "power2.inOut" }
          )
            .fromTo(
              first.querySelector(".panel-img"),
              { scale: 1.45 },
              { scale: 1, duration: 1.1, ease: "power2.inOut" },
              "<"
            )
            .from(
              first.querySelectorAll(".results-title .line > span"),
              { yPercent: 110, stagger: 0.1, duration: 0.5, ease: "power3.out" },
              "-=.35"
            )
            .from(first.querySelector(".panel-info"), { opacity: 0, y: 30, duration: 0.5, ease: "power2.out" }, "<.1")
            .addLabel("run", "+=.35")
            .to(track, { x: () => -(track.scrollWidth - window.innerWidth), duration: n - 1 }, "run");
          all.forEach((panel, k) => {
            const img = panel.querySelector(".panel-img");
            if (k === 0) {
              tl.fromTo(img, { xPercent: 0 }, { xPercent: 7, duration: 1, immediateRender: false }, "run");
            } else {
              const last = k === n - 1;
              tl.fromTo(img, { xPercent: -7 }, { xPercent: last ? 0 : 7, duration: last ? 1 : 2 }, `run+=${k - 1}`);
            }
          });
        }
      );
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
    },
    { scope: root, dependencies: [panelKey], revertOnUpdate: true }
  );

  return (
    <section className="results" id="results" aria-labelledby="results-title" ref={root}>
      <div className="track">
        {panels.map(({ listing, match }, i) => (
          <Link
            key={listing.id}
            href={`/search/${listing.id}`}
            className="panel"
            data-cursor="view"
          >
            <div className="panel-media">
              <PanelPhoto listing={listing} eager={i < 2} />
            </div>
            <div className="panel-scrim" />
            {i === 0 && (
              <h2 className="results-title" id="results-title">
                <span className="line">
                  <span>{title.count}</span>
                </span>
                <span className="line">
                  <span className="soft">{title.soft}</span>
                </span>
              </h2>
            )}
            <div className="panel-info">
              <div>
                <h3>{listing.name}</h3>
                <p className="panel-meta">{panelMeta(listing, intent.location)}</p>
                {match && (
                  <div className="panel-match">
                    {chips.map((label) => (
                      <span className="chip" key={label}>
                        {label}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <p className="panel-price">
                ${listing.pricePerMonth.toLocaleString("en-US")}
                <small>per month</small>
              </p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
