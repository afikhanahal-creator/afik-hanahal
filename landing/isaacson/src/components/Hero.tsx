"use client";
import HeroFilm from "./HeroFilm";
import { FACTS } from "@/lib/data";
import Count from "./Count";
import { useT } from "@/lib/i18n";

/** The first screen: the plot from the air as it is today, the name, the address and the three figures of the plan. */
export default function Hero() {
  const t = useT();
  return (
    <section id="top" data-theme-zone="dark" className="relative isolate h-[100svh] min-h-[34rem] overflow-hidden text-white">
      <div className="absolute inset-0 -z-10">
        <HeroFilm alt={t("צילום רחפן של מגרש החניה בפינת ז׳בוטינסקי ודרך רמתיים בהוד השרון", "Drone view of the car park at Jabotinsky and Derech Ramatayim, Hod HaSharon")} />
        <div aria-hidden className="hero-shade absolute inset-0" />
      </div>
      <div className="flex h-full flex-col justify-end gap-6 px-6 pb-24 md:gap-8 md:px-16 md:pb-14 md:pe-24">
        <p className="t-kicker !text-[#cfe3da]">{t("הוד השרון · ז׳בוטינסקי פינת דרך רמתיים", "Hod HaSharon · Jabotinsky at Derech Ramatayim")}</p>
        <h1 className="t-display max-w-[11ch]">{t("מרכז רפואי איזקסון", "Isaacson Medical Center")}</h1>
        <p className="t-lead max-w-[30ch] opacity-90">{t("לא כל יום נפתח מוקד רפואי שמשנה את המפה של האזור.", "It is not every day that a medical hub opens and changes the map of a region.")}</p>
        <dl className="mt-2 grid max-w-3xl grid-cols-3 gap-4 border-t border-white/30 pt-5 md:pt-6">
          {FACTS.map((f) => (
            <div key={f.n} className="flex flex-col-reverse gap-1">
              <dt className="text-[.8125rem] leading-tight opacity-80 md:text-base">{t(f.t)}</dt>
              <dd className="t-num text-[clamp(1.75rem,4.4vw,3.75rem)] leading-none" dir="ltr"><Count value={f.n} ms={1900} /></dd>
            </div>
          ))}
        </dl>
        <p className="text-[.8125rem] leading-snug opacity-75 md:text-sm">{t("תכנון מבוקש, לפי מצגת SHAPE Architects. הפרויקט טרם אושר.", "Requested plan, from the SHAPE Architects presentation. Not yet approved.")}</p>
      </div>
    </section>
  );
}
