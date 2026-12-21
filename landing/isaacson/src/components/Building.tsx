"use client";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import BuildingSequence, { type Turn } from "./BuildingSequence";
import Pic from "./Pic";
import Play3D from "./Play3D";
import { useT, type Txt } from "@/lib/i18n";

// Four figures, one at a time: each stands alone on the screen while the model turns, so the reader takes in one fact per view.
const STEPS: { k: Txt; n: string; u: Txt; p: Txt }[] = [
  { k: ["הקרקע", "The ground"], n: "4", u: ["דונם בצומת", "dunams at the junction"], p: ["מגרש החניה בפינת ז׳בוטינסקי ודרך רמתיים, בין הקניון לפארק.", "The car park at Jabotinsky and Derech Ramatayim, between the mall and the park."] },
  { k: ["המגדל", "The tower"], n: "20", u: ["קומות", "floors"], p: ["נפחי זכוכית שמונחים זה על זה, ובין כל שניים קומת מרפסות ירוקה.", "Glass volumes stacked on one another, with a green terrace floor between each two."] },
  { k: ["השטח", "The area"], n: "24,000", u: ["מ״ר בנויים", "built sqm"], p: ["לובי וכנף נמוכה בגובה הרחוב, ומעליהם קומות המרכז הרפואי.", "A lobby and a low wing at street level, and above them the floors of the medical center."] },
  { k: ["החניה", "Parking"], n: "350", u: ["מקומות חניה", "parking spaces"], p: ["5 קומות מתחת לבניין. הקרקע שמעליהן מתפנה לכיכר ולעצים.", "5 floors under the building. The ground above them is freed for a plaza and trees."] },
];

/** The planned building as a 3D model that turns as the page is read, from high over the junction down to the street. */
export default function Building() {
  const root = useRef<HTMLElement>(null);
  const t = useT();
  const [turn] = useState<Turn>(() => ({ current: 0 }));
  const [at, setAt] = useState(0);
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia(root);
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const cam = { p: 0 };
      const draw = () => { turn.current = cam.p; turn.draw?.(); };
      let cur = 0;
      ScrollTrigger.create({ trigger: ".orbit-run", start: "top top", end: "bottom bottom", onUpdate: (st) => {
        gsap.to(cam, { p: st.progress, duration: 0.35, ease: "power2.out", overwrite: true, onUpdate: draw });
        const k = Math.min(STEPS.length - 1, Math.floor(st.progress * STEPS.length));
        if (k !== cur) { cur = k; setAt(k); }
      } });
    });
    return () => mm.revert();
  }, [turn]);
  return (
    <section ref={root} id="building" data-theme-zone="dark" aria-labelledby="building-h" className="relative">
      <div className="px-6 pt-16 md:px-16 md:pt-28">
        <h2 id="building-h" className="t-h2 mid max-w-[18ch]">{t("מוקד רפואי אחד, בכתובת שכולם מכירים", "One medical hub, at an address everyone knows")}</h2>
      </div>
      <div className="orbit-run relative h-[380svh] motion-reduce:hidden">
        <div className="orbit-stick">
          {/* the place as it is today, faded behind the model: the same corner seen from the air */}
          <div aria-hidden className="orbit-ground"><Pic src="/media/aerial.webp" alt="" fill sizes="100vw" className="object-cover" /></div>
          <BuildingSequence turn={turn} label={t("מודל תלת־ממד של המרכז הרפואי המתוכנן והסביבה", "3D model of the planned medical center and its surroundings")} className="absolute left-1/2 top-[63%] w-[min(150vw,100svh)] max-w-none -translate-x-1/2 -translate-y-1/2 md:top-1/2 md:w-[min(76vw,128svh)] md:rtl:left-[36%] md:ltr:left-[64%]" />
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
          <p className="t-small absolute inset-x-0 bottom-6 text-center md:inset-x-auto md:end-16">{t("מודל נפחי, להמחשה", "Massing model, for illustration")}</p>
        </div>
      </div>
      <div className="hidden px-6 py-10 motion-reduce:block md:px-16">
        <Pic wide src="/media/tower-day.webp" alt={t("מודל תלת־ממד של המרכז הרפואי המתוכנן", "3D model of the planned medical center")} width={1920} height={1180} sizes="100vw" className="h-auto w-full" />
        <dl className="mt-8 grid grid-cols-2 gap-6 md:grid-cols-4">
          {STEPS.map((s) => <div key={s.n}><dt className="t-h2"><span dir="ltr">{s.n}</span></dt><dd className="t-body mt-1">{t(s.u)}</dd></div>)}
        </dl>
      </div>
      <div className="flex justify-center px-6 pb-16 md:pb-24"><Play3D /></div>
    </section>
  );
}
