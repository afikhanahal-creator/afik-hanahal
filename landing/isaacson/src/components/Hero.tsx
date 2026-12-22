"use client";
import HeroFilm from "./HeroFilm";
import WeightTitle from "./WeightTitle";
import { useLang, useT } from "@/lib/i18n";

/** The first screen: the plot from the air as it is today, the name, the address and where the plan stands. */
export default function Hero() {
  const t = useT(), he = useLang() === "he";
  return (
    <section id="top" data-theme-zone="dark" className="relative isolate h-[100svh] min-h-[34rem] overflow-hidden text-white">
      <div className="absolute inset-0 -z-10">
        <HeroFilm alt={t("צילום רחפן של מגרש החניה בפינת ז׳בוטינסקי ודרך רמתיים בהוד השרון", "Drone view of the car park at Jabotinsky and Derech Ramatayim, Hod HaSharon")} />
        <div aria-hidden className="hero-shade absolute inset-0" />
      </div>
      <div className="flex h-full flex-col justify-end gap-5 px-6 pb-[5.5rem] max-md:items-center max-md:text-center md:gap-7 md:px-16 md:pb-28 md:pe-24">
        <WeightTitle as="h1" className="t-display max-w-[11ch]" lines={he ? [{ text: "מרכז רפואי" }, { text: "איזקסון", className: "hero-name" }] : [{ text: "Isaacson Medical Center" }]} />
        <p className="t-lead max-w-[30ch] opacity-90">{t("לא כל יום נפתח מוקד רפואי שמשנה את המפה של האזור.", "It is not every day that a medical hub opens and changes the map of a region.")}<span className="mt-2 block text-[.72em] opacity-80">{t("ז׳בוטינסקי פינת דרך רמתיים, הוד השרון", "Jabotinsky at Derech Ramatayim, Hod HaSharon")}</span></p>
        <p className="hero-status">{t("תכנון מבוקש. הפרויקט טרם אושר.", "A requested plan. Not yet approved.")}</p>
      </div>
    </section>
  );
}
