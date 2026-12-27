"use client";
import Image from "next/image";
import Pic from "./Pic";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ZONES } from "@/lib/data";
import { useT } from "@/lib/i18n";
import MapFigure, { type MapProps } from "./MapFigure";
import { CircleLink, Label } from "./ui";

// All in the pixels of blue-hood.webp (2560 x 1848, made by scripts/bluehour.mjs)
const MAIN = "M0 1681 L512 1577 L640 1545 L800 1545 L998 1530 L1536 1507 L2560 1484", FAST = "M1234 1848 L1782 1763 L2560 1653", SLOW = "M1700 1848 L2200 1780 L2560 1735";
const RING = "M748 1461 L727 1351 L768 1282 L850 1221 L960 1168 L1234 1198 L1536 1193 L1782 1132 L2056 1001";
const CARS = [{ d: RING, s: 22, at: 0.15, k: 0.7 }, { d: RING, s: 25, at: 0.45, k: 0.7 }, { d: RING, s: 23, at: 0.8, k: 0.7 }, { d: RING, s: 27, at: 0.3, back: true, k: 0.7 }, { d: RING, s: 24, at: 0.65, back: true, k: 0.7 }, { d: MAIN, s: 26, at: 0.1 }, { d: MAIN, s: 30, at: 0.55 }, { d: MAIN, s: 28, at: 0.35, back: true }, { d: MAIN, s: 33, at: 0.8, back: true }, { d: FAST, s: 9, at: 0.2 }, { d: FAST, s: 10, at: 0.7 }, { d: SLOW, s: 11, at: 0.4, back: true }, { d: SLOW, s: 12, at: 0.9, back: true }];
const STARS = Array.from({ length: 46 }, (_, i) => [(i * 997) % 2560, 70 + ((i * 389) % 430), 1.6 + ((i * 7) % 5) * 0.45]);
// On a phone only the middle of the picture shows: `m` is the distance from the middle of the screen (in vw) and the height there, so every label stays whole.
const PLACES: { x: number; y: number; m: [number, number]; name: [string, string] }[] = [{ x: 16, y: 43.5, m: [-33, 44.6], name: ["נתניה", "Netanya"] }, { x: 57, y: 45.3, m: [0, 45.3], name: ["השכונה המתוכננת", "The planned neighborhood"] }, { x: 90, y: 48, m: [31, 46.6], name: ["הים התיכון", "Mediterranean Sea"] }];

// The plot's outline was traced on the plan and carried over to the photo and the government map by their shared streets.
type M = Omit<MapProps, "className" | "sizes">;
const MAPS: M[] = [
  { src: "/media/hood-plan.webp", w: 1380, h: 720, plot: [[328, 376], [391, 366], [396, 369], [408, 439], [340, 452], [335, 448], [325, 381]], pin: [366, 410], alt: ["תוכנית הבינוי של השכונה, מגרש 605 מסומן בצפון־מערב", "Neighborhood site plan with Plot 605 marked in the north-west"], caption: ["תוכנית השכונה, תמ״ל 1071", "Neighborhood plan, TAMAL 1071"] },
  { src: "/media/satellite.webp", w: 588, h: 499, plot: [[348, 85], [402, 75], [416, 135], [358, 143], [352, 138]], pin: [382, 110], down: true, alt: ["תצלום לוויין של האזור: קו החוף ממערב והמגרש מצפון־מזרח לשושנת העמקים", "Satellite photo of the area: the coastline to the west and the plot north-east of Shoshanat HaAmakim"], caption: ["תצלום לוויין של האזור", "Satellite photo of the area"] },
  { src: "/media/gov-map.webp", w: 657, h: 380, plot: [[505, 17], [587, 4], [607, 93], [528, 104], [517, 99]], pin: [556, 54], down: true, alt: ["מפת האזור מאתר המפות הממשלתי, המגרש ממזרח לרחוב ההדר", "Government map of the area, the plot is east of HaHadar Street"], caption: ["אתר המפות הממשלתי", "Government map site"] },
];
const SITE: M = { src: "/media/site-plan.webp", w: 818, h: 494, plot: [[80, 118], [136, 108], [141, 112], [149, 190], [92, 202], [86, 198], [76, 124]], alt: ["תוכנית הבינוי, שני חיצים מצביעים על מגרש 605", "Site plan, two arrows point to Plot 605"], caption: ["המגרש בתוכנית הבינוי: 132 יחידות דיור בחמישה בניינים", "The plot on the site plan: 132 homes in five buildings"] };
const ZONING: M = { src: "/media/zoning.webp", w: 811, h: 997, plot: [[272, 190], [436, 158], [466, 370], [322, 399], [300, 384]], alt: ["תשריט ייעודי הקרקע של תמ״ל 1071, חץ מצביע על מגרש 605", "Zoning map of plan TAMAL 1071, an arrow points to Plot 605"], caption: ["תשריט ייעודי הקרקע, החץ מצביע על מגרש 605", "Zoning map, the arrow points to Plot 605"] };

export default function Location() {
  const root = useRef<HTMLDivElement>(null);
  const t = useT();
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia(root);
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: root.current, start: "top 60%", end: "bottom bottom", scrub: true } })
        .fromTo(".blue-scene", { scale: innerWidth < 768 ? 1.1 : 1.25 }, { scale: 1, duration: 1 }, 0)
        .fromTo(".lights-a", { opacity: 0 }, { opacity: 1, duration: 0.25 }, 0.25)
        .fromTo(".lights-b", { opacity: 0 }, { opacity: 1, duration: 0.25 }, 0.42)
        .fromTo(".place", { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.1, stagger: innerWidth < 768 ? 0.03 : 0.1 }, innerWidth < 768 ? 0.34 : 0.5);
      gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: ".dn", start: "top 85%", end: "top 12%", scrub: true } })
        .fromTo(".dn", { scale: 0.8 }, { scale: 1, duration: 1 }, 0)
        .fromTo(".night", { opacity: 0 }, { opacity: 1, duration: 0.35 }, 0.35)
        .fromTo(".day", { opacity: 1 }, { opacity: 0, duration: 0.3 }, 0.6);
    });
    return () => mm.revert();
  }, []);
  return (
    <section id="location" data-theme-zone="dark">
      <div ref={root} className="h-[180svh] motion-reduce:h-auto md:h-[210svh]">
        <div className="sticky top-0 h-svh overflow-hidden bg-[#070e2c]">
          <div className="blue-scene">
            <Pic wide src="/media/blue-hood.webp" alt={t("הדמיה של השכונה בשעה הכחולה: הים במערב, נתניה משמאל", "Rendering of the neighborhood at blue hour: the sea to the west, Netanya on the left")} fill sizes="(min-width:768px) 100vw, 326vw" />
            {["a", "b"].map((k) => <div key={k} className={`lights-${k} absolute inset-0`}><Pic wide src={`/media/blue-lights-${k}.webp`} alt="" fill sizes="(min-width:768px) 100vw, 326vw" className={`twinkle twinkle-${k}`} /></div>)}
            <svg aria-hidden viewBox="0 0 2560 1848" className="absolute inset-0 size-full">
              {STARS.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#fff" className="star-dot" style={{ animationDelay: `${-(i * 0.73) % 5}s` }} />)}
              {CARS.map((c, i) => (
                <g key={i} className="car" style={{ offsetPath: `path("${c.d}")`, animationDuration: `${c.s}s`, animationDelay: `${-c.at * c.s}s`, animationDirection: c.back ? "reverse" : "normal" }}>
                  <g transform={`scale(${c.k ?? 1})`}><circle r="20" fill={c.back ? "#ff5a4a" : "#fff1cf"} opacity=".22" /><circle r="9" fill={c.back ? "#ff6a58" : "#fff1cf"} opacity=".35" /><circle cy="-3.500" r="3.200" fill={c.back ? "#ff8a7a" : "#fff"} /><circle cy="3.500" r="3.200" fill={c.back ? "#ff8a7a" : "#fff"} /></g>
                </g>
              ))}
            </svg>
            {PLACES.map((p) => <span key={p.x} className="place" style={{ "--x": `${p.x}%`, "--y": `${p.y}%`, "--mx": `calc(57% + ${p.m[0]}vw)`, "--my": `${p.m[1]}%` } as React.CSSProperties}><b>{t(p.name)}</b></span>)}
          </div>
          <div className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-[#070e2c] max-md:h-[34svh] to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-bg to-transparent" />
          <div className="relative px-6 pt-28 md:px-16">
            <Label>{t("הלוקיישן", "Location")}</Label>
            <h2 className="mt-4 max-w-[13ch] text-[clamp(2.5rem,5.4vw,5.5rem)] leading-[1.08] text-white" data-reveal>{t("הים ממערב, נתניה מדרום", "The sea to the west, Netanya to the south")}</h2>
          </div>
        </div>
      </div>
      <div className="relative grid grid-cols-1 gap-12 px-6 pb-8 max-md:-mt-[9svh] md:grid-cols-[1fr_1.2fr] md:items-center md:px-16 md:py-32">
        <div>
          <p data-fill className="max-w-[26ch] text-[clamp(1.75rem,3.2vw,3.25rem)] leading-[1.25]">{t("המגרש נמצא בקצה הצפון־מערבי של השכונה, ליד הפארק המתוכנן. בשכונה מתוכננים גם בתי ספר, גני ילדים ומסוף תחבורה.", "The plot sits at the north-western edge of the neighborhood, next to the planned park. Schools, kindergartens and a transport terminal are planned too.")}</p>
          <div className="mt-7 md:mt-10"><CircleLink href="#map">{t("מפה", "Map")}</CircleLink></div>
        </div>
        <div className="dn relative aspect-[1920/1180] max-md:hidden">
          <Pic wide src="/media/night.webp" alt={t("הדמיית הפרויקט בשעות הלילה, מבט ממערב", "Rendering of the project at night, seen from the west")} fill sizes="(min-width:768px) 55vw, 125vw" className="night object-contain" />
          <Pic wide src="/media/day.webp" alt="" fill sizes="(min-width:768px) 55vw, 125vw" className="day object-contain motion-reduce:hidden" />
        </div>
      </div>
      <div id="map" className="maps scroll-mt-24 px-6 pb-6 md:px-16 md:pb-24">
        {MAPS.map((m, i) => <MapFigure key={m.src} {...m} className={i ? "" : "wide"} sizes={i ? "(min-width:1024px) 28vw, 50vw" : "(min-width:1024px) 46vw, 100vw"} />)}
      </div>
      <div id="planning" className="grid scroll-mt-12 grid-cols-1 gap-12 px-6 pb-24 pt-8 md:scroll-mt-0 md:grid-cols-[minmax(0,34rem)_1fr] md:items-center md:gap-16 md:px-16 md:py-28">
        <div>
          <Label>{t("מצב תכנוני", "Planning status")}</Label>
          <h3 data-reveal className="mt-4 text-[clamp(2.5rem,6vw,6rem)] leading-[1.08]">{t("תמ״ל 1071", "Plan TAMAL 1071")}</h3>
          <p className="mt-8 max-w-[38ch] text-xl leading-relaxed md:text-2xl">{t("תוכנית להקמת שכונת מגורים, מצפון לנתניה ומדרום לחבצלת השרון. התוכנית מפרטת את מיקום המגרשים והמבנים, הכבישים והאזורים הירוקים.", "A plan for a new residential neighborhood north of Netanya and south of Havatzelet HaSharon. It sets out where the plots and buildings, the roads and the green areas go.")}</p>
          <h4 className="mt-12 text-lg">{t("מקרא", "Legend")}</h4>
          <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3">
            {ZONES.map((z) => <li key={z.name[0]} className="flex items-center gap-3"><span aria-hidden className="h-6 w-10 shrink-0 p-[3px]" style={{ background: z.fill }} />{t(z.name)}</li>)}
          </ul>
          <MapFigure {...SITE} className="mt-12 max-w-md" sizes="(min-width:768px) 28rem, 100vw" />
        </div>
        <MapFigure {...ZONING} className="w-full max-w-lg justify-self-center" sizes="(min-width:768px) 32rem, 100vw" />
      </div>
    </section>
  );
}
