"use client";
import WeightTitle from "./WeightTitle";
import { useEffect, useRef, useState } from "react";
import { later } from "@/lib/later";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import BuildingSequence, { type Turn } from "./BuildingSequence";
import Pic from "./Pic";
import Play3D from "./Play3D";
import ORBIT from "@/lib/orbit.json";
import { useLang, useT, type Txt } from "@/lib/i18n";

// Four figures, one at a time: each stands alone on the screen while the model turns, so the reader takes in one fact per view.
const STEPS: { k: Txt; n: string; u: Txt; p: Txt }[] = [
  { k: ["הקרקע", "The ground"], n: "4", u: ["דונם בצומת", "dunams at the junction"], p: ["מגרש החניה בפינת ז׳בוטינסקי ודרך רמתיים, ליד הקניון והפארק.", "The car park at Jabotinsky and Derech Ramatayim, by the mall and the park."] },
  { k: ["המגדל", "The tower"], n: "20", u: ["קומות", "floors"], p: ["נפחי זכוכית שמונחים זה על זה, ובין כל שניים קומת מרפסות ירוקה.", "Glass volumes stacked on one another, with a green terrace floor between each two."] },
  { k: ["השטח", "The area"], n: "24,000", u: ["מ״ר בנויים", "built sqm"], p: ["לובי וכנף נמוכה בגובה הרחוב, ומעליהם קומות המרכז הרפואי.", "A lobby and a low wing at street level, and above them the floors of the medical center."] },
  { k: ["החניה", "Parking"], n: "350", u: ["מקומות חניה", "parking spaces"], p: ["5 קומות מתחת לבניין. הקרקע שמעליהן מתפנה לכיכר ולעצים.", "5 floors under the building. The ground above them is freed for a plaza and trees."] },
];

// The places around, where they really are (measured on the satellite view). The dots carry the colour each place has in the model (USE in src/lib/tower.ts).
const PLACES: { k: keyof typeof ORBIT; name: Txt; c?: string }[] = [
  { k: "shop", name: ["קניון מרגלית", "Margalit mall"], c: "#5f9c86" }, { k: "home", name: ["עד 120, בית אבות", "Ad 120 senior residence"], c: "#cf8566" },
  { k: "school", name: ["תיכון הדרים", "Hadarim high school"], c: "#e0d3aa" }, { k: "sport", name: ["ספורטן ומסעדות", "Sportan, restaurants"], c: "#e2bb8c" },
  { k: "road", name: ["ז׳בוטינסקי", "Jabotinsky"] }, { k: "center", name: ["המרכז הרפואי", "The medical center"], c: "#fff" },
];

/** The planned building as a 3D model: first the whole neighbourhood with its places named, then the camera flies in to the tower as the page is read. */
export default function Building() {
  const root = useRef<HTMLElement>(null);
  const t = useT(), he = useLang() === "he";
  const [turn] = useState<Turn>(() => ({ current: 0 }));
  const [at, setAt] = useState(-1); // -1: the heading (phones)
  const model = useRef<HTMLDivElement>(null);
  useEffect(() => later(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia(root);
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const cam = { p: 0 };
      const box = model.current!, tags = [...box.querySelectorAll<HTMLElement>(".place")];
      let w = box.clientWidth, h = box.clientHeight;
      const ro = new ResizeObserver(() => { w = box.clientWidth; h = box.clientHeight; place(); });
      // the same easing as the renders' camera (view() in scripts/render.mjs): the picture grows exactly while the camera comes closer
      const place = () => {
        const k = Math.min(1, Math.max(0, (cam.p - 0.12) / 0.88)), near = k * k * (3 - 2 * k), z = 1 + near * (innerWidth < 768 ? 0.46 : 0.1);
        box.style.transform = `scale(${z.toFixed(4)})`;
        const seen = Math.min(1, Math.max(0, (0.44 - cam.p) / 0.1)), f = cam.p * 71, i = Math.min(70, Math.floor(f)), d = f - i;
        tags.forEach((el, n) => {
          const p = ORBIT[PLACES[n].k];
          el.style.opacity = String(seen); el.style.visibility = seen ? "visible" : "hidden";
          if (seen) el.style.transform = `translate(${((p[i][0] + (p[i + 1][0] - p[i][0]) * d) * w).toFixed(1)}px, ${((p[i][1] + (p[i + 1][1] - p[i][1]) * d) * h).toFixed(1)}px)`;
        });
      };
      const draw = () => { turn.current = cam.p; turn.draw?.(); place(); };
      ro.observe(box); place();
      let cur = -2;
      const phone = matchMedia("(max-width: 767px)"), step = (p: number) => { const k = phone.matches ? Math.min(STEPS.length - 1, Math.floor(p * 5.4 - 1)) : Math.min(STEPS.length - 1, Math.floor(p * STEPS.length)); if (k !== cur) { cur = k; setAt(k); } };
      step(0);
      if (phone.matches) gsap.fromTo(".bh", { opacity: 0.12, y: 26 }, { opacity: 1, y: 0, ease: "none", stagger: 0.35, scrollTrigger: { trigger: ".orbit-run", start: "top 85%", end: "top 12%", scrub: true } });
      ScrollTrigger.create({ trigger: ".orbit-run", start: "top top", end: "bottom bottom", onUpdate: (st) => {
        gsap.to(cam, { p: st.progress, duration: 0.35, ease: "power2.out", overwrite: true, onUpdate: draw });
        step(st.progress);
      } });
      return () => ro.disconnect();
    });
    return () => mm.revert();
  }), [turn]);
  return (
    <section ref={root} id="building" data-theme-zone="dark" aria-labelledby="building-h" className="relative">
      {/* on a phone the heading is the first view of the model's way: it stands large on the same stage, and gives its place to the first figure */}
      <div className="build-head px-6 md:px-16" data-on={at < 0}>
        <WeightTitle id="building-h" className="t-h2 mid max-w-[18ch] max-md:max-w-none" lines={(he ? ["מוקד רפואי אחד", "בכתובת שכולם מכירים"] : ["One medical hub", "at an address", "everyone knows"]).map((text) => ({ text, className: "bh" }))} />
      </div>
      <div className="orbit-run relative h-[285svh] md:h-[280svh] motion-reduce:hidden">
        <div className="orbit-stick">
          {/* the place as it is today, faded behind the model: the same corner seen from the air */}
          <div aria-hidden className="orbit-ground"><Pic src="/media/aerial.webp" alt="" fill sizes="100vw" className="object-cover" /></div>
          <div ref={model} className="model">
            <BuildingSequence turn={turn} label={t("מודל תלת־ממד של המרכז הרפואי המתוכנן והסביבה: מצד אחד של ז׳בוטינסקי הדיור המוגן עד 120 וקניון מרגלית, ומעבר לכביש ספורטן, המסעדות ותיכון הדרים", "3D model of the planned medical center and its surroundings: on one side of Jabotinsky the Ad 120 senior residence and the Margalit mall, across the road Sportan, the restaurants and the Hadarim high school")} />
            {PLACES.map((p) => <span key={p.k} aria-hidden className={"place " + p.k} style={{ "--c": p.c } as React.CSSProperties}><b>{p.c && <i />}{t(p.name)}</b></span>)}
          </div>
          <div aria-hidden className="orbit-shade" />
          <ol className="facts">
            {STEPS.map((s, k) => (
              <li key={s.n} data-on={k === at}>
                <p className="fact-n"><span className="t-num" dir="ltr">{s.n}</span> <span className="fact-u">{t(s.u)}</span></p>
                <p className="fact-p">{t(s.p)}</p>
              </li>
            ))}
          </ol>
          <ol aria-hidden className="fact-rail">
            {STEPS.map((s, k) => <li key={s.n} data-on={k === at} data-done={k < at}><span>{t(s.k)}</span></li>)}
          </ol>
          <p className="t-small absolute inset-x-0 bottom-6 text-center md:inset-x-auto md:end-28">{t("מודל נפחי, להמחשה", "Massing model, for illustration")}</p>
        </div>
      </div>
      <div className="hidden px-6 py-10 motion-reduce:block md:px-16">
        <Pic wide src="/media/tower-day.webp" alt={t("מודל תלת־ממד של המרכז הרפואי המתוכנן", "3D model of the planned medical center")} width={1920} height={1180} sizes="100vw" className="h-auto w-full" />
        <dl className="mt-8 grid grid-cols-2 gap-6 md:grid-cols-4">
          {STEPS.map((s) => <div key={s.n}><dt className="t-h2"><span dir="ltr">{s.n}</span></dt><dd className="t-body mt-1">{t(s.u)}</dd></div>)}
        </dl>
      </div>
      <div className="flex justify-center px-6 pb-12 pt-8 md:pb-20 md:pt-14"><Play3D /></div>
    </section>
  );
}
