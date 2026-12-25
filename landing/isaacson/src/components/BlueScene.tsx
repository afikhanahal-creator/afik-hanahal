"use client";
import WeightTitle from "./WeightTitle";
import { useEffect, useRef } from "react";
import { later } from "@/lib/later";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Pic from "./Pic";
import B from "@/lib/blue.json";
import { useT, type Txt } from "@/lib/i18n";

/**
 * The junction at dusk, from the 3D model (scripts/render.mjs blue): the plot marked in glowing sage, car lights moving along
 * Jabotinsky and Derech Ramatayim, the places around named where they really are. Every point was projected from the model with the
 * same camera (src/lib/blue.json), so the lines sit on the roads. The picture covers the screen by CSS alone (.blue-stage).
 */
const LABELS: { k: keyof typeof B.spots; name: Txt; far?: boolean; main?: boolean }[] = [
  { k: "center", name: ["המרכז הרפואי", "The medical center"], main: true },
  { k: "mall", name: ["קניון עזריאלי (מרגלית)", "Azrieli (Margalit) mall"], far: true },
  { k: "well", name: ["באר איזקסון", "Be'er Isaacson"] },
  { k: "ramatayim", name: ["דרך רמתיים", "Derech Ramatayim"], far: true },
  { k: "park", name: ["פארק הכבשים", "Park HaKvasim"], far: true },
  { k: "sport", name: ["ספורטן והמסעדות", "Sportan and restaurants"], far: true },
  { k: "school", name: ["תיכון הדרים", "Hadarim high school"], far: true },
  { k: "senior", name: ["עד 120, דיור מוגן", "Ad 120 senior residence"] },
  { k: "jabotinsky", name: ["ז׳בוטינסקי", "Jabotinsky"], far: true },
];
const path = (pts: number[][]) => "M" + pts.map((p) => p.join(" ")).join("L");
const LANES = [
  { d: path(B.lanes.ramN), s: 15, n: 4, back: false, warm: true }, { d: path(B.lanes.ramS), s: 17, n: 4, back: false, warm: false },
  { d: path(B.lanes.jabE), s: 13, n: 3, back: false, warm: true }, { d: path(B.lanes.jabW), s: 14, n: 3, back: false, warm: false },
];

export default function BlueScene({ title, id }: { title: Txt; id: string }) {
  const t = useT();
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => later(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia(root);
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const phone = innerWidth < 768;
      gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: root.current, start: "top 70%", end: "bottom bottom", scrub: true } })
        .fromTo(".blue-stage", { scale: phone ? 1.12 : 1.22 }, { scale: 1, duration: 1 }, 0)
        .fromTo(".blue-mark", { opacity: 0 }, { opacity: 1, duration: 0.3 }, 0.3)
        .fromTo(".spot", { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.12, stagger: 0.06 }, 0.42);
    });
    return () => mm.revert();
  }), []);
  const plot = B.plot.map((p) => p.join(",")).join(" ");
  const [cx, cy] = [B.plot.reduce((a, p) => a + p[0], 0) / 4, B.plot.reduce((a, p) => a + p[1], 0) / 4];
  return (
    <div ref={root} className="h-[150svh] motion-reduce:h-auto md:h-[165svh]">
      <div className="blue-sky sticky top-0 h-svh overflow-hidden">
        <div className="blue-stage">
          <Pic wide src="/media/blue.webp" alt={t("הצומת בשעת ערב, מתוך המודל: המגרש מסומן, דרך רמתיים משמאל, הדיור המוגן והקניון מימין והפארק מאחור", "The junction at dusk, from the model: the plot marked, Derech Ramatayim on the left, the senior residence and the mall on the right, the park behind")} fill sizes="(min-width:768px) 122vw, 340vw" priority={false} />
          <svg aria-hidden viewBox={`0 0 ${B.w} ${B.h}`} className="absolute inset-0 size-full">
            <g className="blue-mark">
              <polygon points={plot} fill="#9cc3b4" fillOpacity=".26" />
              <polygon points={plot} fill="none" stroke="#b4dccc" strokeWidth="22" strokeOpacity=".35" className="blue-glow" />
              <polygon points={plot} fill="none" stroke="#eefaf4" strokeWidth="5" strokeLinejoin="round" />
              <polygon points={plot} fill="none" stroke="#cfeade" strokeWidth="4" className="blue-ping" style={{ transformOrigin: `${cx}px ${cy}px` }} />
            </g>
            {/* the tower hides nothing it shouldn't: no car light is drawn over it */}
            <mask id="behind"><rect width={B.w} height={B.h} fill="#fff" /><polygon points={path(B.tower).slice(1).replaceAll("L", " ")} fill="#000" /></mask>
            <g mask="url(#behind)">{LANES.flatMap((l, i) => Array.from({ length: l.n }, (_, k) => (
              <g key={`${i}-${k}`} className="car" style={{ offsetPath: `path("${l.d}")`, animationDuration: `${l.s}s`, animationDelay: `${-((k / l.n) + i * 0.13) * l.s}s` }}>
                <circle r="16" fill={l.warm ? "#fff1cf" : "#ff5a4a"} opacity=".22" /><circle r="5" fill={l.warm ? "#fff" : "#ff8a7a"} />
              </g>
            )))}</g>
          </svg>
          {LABELS.map((l) => {
            const [x, y] = B.spots[l.k];
            return <span key={l.k} className={"spot " + l.k + (l.far ? " far" : "") + (l.main ? " main" : "")} style={{ left: `${(x / B.w) * 100}%`, top: `${(y / B.h) * 100}%` }}><b>{t(l.name)}</b></span>;
          })}
        </div>
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[38%] bg-gradient-to-b from-[#0b1a14] to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-bg to-transparent" />
        <div className="relative px-6 pt-24 md:px-16 md:pt-28">
          <WeightTitle id={id} className="t-h2 max-w-[17ch] text-white" lines={t(title)} />
        </div>
      </div>
    </div>
  );
}
