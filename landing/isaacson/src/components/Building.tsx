"use client";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import BuildingSequence, { type Turn } from "./BuildingSequence";
import Pic from "./Pic";
import Zoom from "./Zoom";
import { PROGRAM } from "@/lib/data";
import { useT, type Txt } from "@/lib/i18n";

const STEPS: { k: Txt; h: Txt; p: Txt }[] = [
  { k: ["הקרקע", "The ground"], h: ["כ־4 דונם בצומת", "About 4 dunams at the junction"], p: ["מגרש החניה בפינת ז׳בוטינסקי ודרך רמתיים, בין הקניון לפארק. כאן מתוכנן המבנה.", "The car park at Jabotinsky and Derech Ramatayim, between the mall and the park. This is where the building is planned."] },
  { k: ["הבסיס", "The base"], h: ["כניסה, לובי וכנף נמוכה", "Entrance, lobby and a low wing"], p: ["קומות זכוכית רחבות בגובה הרחוב, וכנף נמוכה שפונה אל הצומת ואל דרך רמתיים, עם גג מגונן.", "Wide glass floors at street level, and a low wing facing the junction and Derech Ramatayim, with a planted roof."] },
  { k: ["המגדל", "The tower"], h: ["20 קומות, 24,000 מ״ר", "20 floors, 24,000 sqm"], p: ["נפחי זכוכית שמונחים זה על זה, ובין כל שניים קומת מרפסות ירוקה.", "Glass volumes stacked on one another, with a green terrace floor between each two."] },
  { k: ["מתחת לקרקע", "Below ground"], h: ["5 קומות חניה, 350 מקומות", "5 parking floors, 350 spaces"], p: ["החניה יורדת מתחת לבניין, והקרקע שמעליה מתפנה לכיכר ולעצים.", "The parking goes under the building, and the ground above it is freed for a plaza and trees."] },
];

/** The planned building as a 3D model that turns as the page is read, from high over the junction down to the street. */
export default function Building() {
  const root = useRef<HTMLElement>(null);
  const t = useT();
  const [turn] = useState<Turn>(() => ({ current: 0 }));
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia(root);
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const cam = { p: 0 };
      const draw = () => { turn.current = cam.p; turn.draw?.(); };
      ScrollTrigger.create({ trigger: root.current, start: "top top", end: "bottom bottom", onUpdate: (s) => gsap.to(cam, { p: s.progress, duration: 0.35, ease: "power2.out", overwrite: true, onUpdate: draw }) });
      gsap.utils.toArray<HTMLElement>(".orbit-step > div", root.current!).forEach((el) => gsap.from(el, { autoAlpha: 0, y: 40, duration: 0.7, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 80%", toggleActions: "play none none reverse" } }));
    });
    return () => mm.revert();
  }, [turn]);
  return (
    <section ref={root} id="building" data-theme-zone="dark" aria-labelledby="building-h" className="relative">
      <div className="px-6 pt-24 md:px-16 md:pt-36">
        <p className="t-kicker">{t("הבניין, כפי שהוא מתוכנן", "The building, as planned")}</p>
        <h2 id="building-h" className="t-h2 mt-4 max-w-[16ch]">{t("מוקד רפואי אחד, בכתובת שכולם מכירים", "One medical hub, at an address everyone knows")}</h2>
      </div>
      <div className="relative motion-reduce:hidden">
        <div className="orbit-stick">
          <BuildingSequence turn={turn} label={t("מודל תלת־ממד של המרכז הרפואי המתוכנן והסביבה", "3D model of the planned medical center and its surroundings")} className="absolute left-1/2 top-[56%] w-[min(150vw,100svh)] max-w-none -translate-x-1/2 -translate-y-1/2 md:top-1/2 md:w-[min(96vw,150svh)]" />
          <p className="t-small absolute bottom-5 start-6 md:start-16">{t("מודל נפחי להמחשה, לפי הדמיית SHAPE Architects", "Massing model for illustration, after the SHAPE Architects rendering")}</p>
        </div>
        <div className="relative -mt-[100svh] px-6 pb-[40svh] md:px-16">
          {STEPS.map((s) => (
            <div key={s.k[0]} className="orbit-step md:justify-start">
              <div>
                <p className="t-kicker">{t(s.k)}</p>
                <h3 className="t-h3 mt-2">{t(s.h)}</h3>
                <p className="t-body mt-3 opacity-85">{t(s.p)}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="hidden px-6 py-10 motion-reduce:block md:px-16">
        <Pic wide src="/media/tower-day.webp" alt={t("מודל תלת־ממד של המרכז הרפואי המתוכנן", "3D model of the planned medical center")} width={1920} height={1180} sizes="100vw" className="h-auto w-full" />
      </div>
      <div className="grid gap-6 px-6 pb-16 md:grid-cols-2 md:px-16 md:pb-24">
        {([["tower-day", ["המודל ביום: המגדל על המגרש, דרך רמתיים מימין והקניון מאחור", "The model by day: the tower on the plot, Derech Ramatayim on the right, the mall behind"]], ["tower-night", ["המודל בערב, כשהמבנה מואר", "The model in the evening, the building lit"]]] as const).map(([k, alt]) => (
          <figure key={k} className="rounded-[1.25rem] bg-[#13252c]">
            <Zoom wide src={`/media/${k}.webp`} alt={t(alt)} w={2560} h={1574} sizes="(min-width:768px) 46vw, 100vw" />
            <figcaption className="t-small px-4 pb-4 pt-1">{t(alt)}</figcaption>
          </figure>
        ))}
      </div>
      <div className="grid gap-10 px-6 pb-24 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:px-16 md:pb-36">
        <figure>
          <Zoom src="/media/render.webp" alt={t("הדמיית המרכז הרפואי המבוקש, מגדל זכוכית בצומת", "Rendering of the requested medical center, a glass tower at the junction")} w={1280} h={758} sizes="(min-width:768px) 45vw, 100vw" />
          <figcaption className="t-small mt-3">{t("הדמיה: SHAPE Architects. להמחשה בלבד.", "Rendering: SHAPE Architects. For illustration only.")}</figcaption>
        </figure>
        <dl className="self-end">
          {PROGRAM.map(([k, v]) => (
            <div key={k[0]} className="rule flex items-baseline justify-between gap-6 py-4">
              <dt className="t-body opacity-75">{t(k)}</dt>
              <dd className="t-h3 text-end">{t(v)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
