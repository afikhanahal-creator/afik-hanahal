"use client";
import Image from "next/image";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ZONES } from "@/lib/data";
import { useT } from "@/lib/i18n";
import { CircleLink, Label } from "./ui";

export default function Location() {
  const root = useRef<HTMLDivElement>(null);
  const t = useT();
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia(root);
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: root.current, start: "top 60%", end: "bottom bottom", scrub: true } })
        .fromTo(".dn", { scale: 0.86 }, { scale: 1, duration: 1 }, 0)
        .fromTo(".night", { opacity: 0 }, { opacity: 1, duration: 0.35 }, 0.3)
        .fromTo(".day", { opacity: 1 }, { opacity: 0, duration: 0.3 }, 0.55);
    });
    return () => mm.revert();
  }, []);
  return (
    <section id="location" data-theme-zone="dark">
      <div ref={root} className="h-[210svh] motion-reduce:h-auto">
        <div className="sticky top-0 flex h-svh flex-col justify-between overflow-hidden px-6 pb-8 pt-28 md:px-16 motion-reduce:static motion-reduce:h-auto">
          <div className="relative z-10">
            <Label>{t("הלוקיישן", "Location")}</Label>
            <h2 className="mt-4 max-w-[13ch] text-[clamp(2.5rem,6vw,6rem)] leading-[1.08]" data-reveal>{t("הים ממערב, נתניה מדרום", "The sea to the west, Netanya to the south")}</h2>
          </div>
          <div className="dn relative aspect-[1920/1180] max-md:-mx-[12%] max-md:mb-[10svh] md:mx-auto md:w-[min(100%,115svh)]">
            <Image src="/media/night.webp" alt={t("הדמיית הפרויקט בשעות הלילה, מבט ממערב", "Rendering of the project at night, seen from the west")} fill sizes="(min-width:768px) 90vw, 135vw" className="night object-contain" />
            <Image src="/media/day.webp" alt="" fill sizes="(min-width:768px) 90vw, 135vw" className="day object-contain motion-reduce:hidden" />
          </div>
        </div>
      </div>
      <div className="grid gap-10 px-6 py-24 md:grid-cols-[1fr_auto] md:items-end md:px-16 md:py-36">
        <p data-fill className="max-w-[26ch] text-[clamp(1.75rem,3.6vw,3.5rem)] leading-[1.25]">{t("המגרש נמצא בקצה הצפון־מערבי של השכונה, ליד הפארק המתוכנן. בשכונה מתוכננים גם בתי ספר, גני ילדים ומסוף תחבורה.", "The plot sits at the north-western edge of the neighborhood, next to the planned park. Schools, kindergartens and a transport terminal are planned too.")}</p>
        <CircleLink href="#map">{t("מפה", "Map")}</CircleLink>
      </div>
      <div id="map" className="grid scroll-mt-24 gap-6 px-6 pb-24 md:grid-cols-2 md:px-16">
        <figure className="md:col-span-2">
          <div className="relative overflow-hidden">
            <Image src="/media/hood-plan.webp" width={1380} height={720} alt={t("תוכנית הבינוי של השכונה, מגרש 605 מסומן בצפון־מערב", "Neighborhood site plan with Plot 605 marked in the north-west")} className="w-full" />
            <span className="pin" style={{ left: "26.5%", top: "56%" }}><b>605</b></span>
          </div>
          <figcaption className="mt-3 opacity-80">{t("תוכנית השכונה, תמ״ל 1071", "Neighborhood plan, TAMAL 1071")}</figcaption>
        </figure>
        <figure>
          <Image src="/media/satellite.webp" width={588} height={499} alt={t("תצלום לוויין של האזור: קו החוף ממערב והמגרש מצפון־מזרח לשושנת העמקים", "Satellite photo of the area: the coastline to the west and the plot north-east of Shoshanat HaAmakim")} className="aspect-[6/5] w-full object-cover" />
          <figcaption className="mt-3 opacity-80">{t("תצלום לוויין של האזור", "Satellite photo of the area")}</figcaption>
        </figure>
        <figure>
          <div className="relative">
            <Image src="/media/gov-map.webp" width={537} height={499} alt={t("מפת האזור מאתר המפות הממשלתי, המגרש ליד רחוב ההדר", "Government map of the area, the plot is near HaHadar Street")} className="aspect-[6/5] w-full object-cover object-top" />
            <span className="pin" style={{ left: "87%", top: "12%" }}><b>605</b></span>
          </div>
          <figcaption className="mt-3 opacity-80">{t("מיקום המגרש, אתר המפות הממשלתי", "Plot location, government map site")}</figcaption>
        </figure>
      </div>
      <div id="planning" className="grid gap-12 px-6 py-24 md:grid-cols-[1fr_1.1fr] md:gap-16 md:px-16 md:py-36">
        <div>
          <Label>{t("מצב תכנוני", "Planning status")}</Label>
          <h3 data-reveal className="mt-4 text-[clamp(2.5rem,6vw,6rem)] leading-[1.08]">{t("תמ״ל 1071", "Plan TAMAL 1071")}</h3>
          <p className="mt-8 max-w-[38ch] text-xl leading-relaxed md:text-2xl">{t("תוכנית להקמת שכונת מגורים, מצפון לנתניה ומדרום לחבצלת השרון. התוכנית מפרטת את מיקום המגרשים והמבנים, הכבישים והאזורים הירוקים.", "A plan for a new residential neighborhood north of Netanya and south of Havatzelet HaSharon. It sets out where the plots and buildings, the roads and the green areas go.")}</p>
          <h4 className="mt-12 text-lg">{t("מקרא", "Legend")}</h4>
          <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3">
            {ZONES.map((z) => <li key={z.name[0]} className="flex items-center gap-3"><span aria-hidden className="h-6 w-10 shrink-0 p-[3px]" style={{ background: z.fill }} />{t(z.name)}</li>)}
          </ul>
          <figure className="mt-12">
            <Image src="/media/site-plan.webp" width={818} height={494} alt={t("תוכנית הבינוי, שני חיצים מצביעים על מגרש 605", "Site plan, two arrows point to Plot 605")} className="w-full" />
            <figcaption className="mt-3 opacity-80">{t("מיקום המגרש לפי תוכנית הבינוי: 132 יחידות דיור ב־9 קומות", "The plot on the site plan: 132 homes on 9 floors")}</figcaption>
          </figure>
        </div>
        <figure>
          <Image src="/media/zoning.webp" width={811} height={997} alt={t("תשריט ייעודי הקרקע של תמ״ל 1071, חץ מצביע על מגרש 605", "Zoning map of plan TAMAL 1071, an arrow points to Plot 605")} className="w-full" />
          <figcaption className="mt-3 opacity-80">{t("תשריט ייעודי הקרקע, החץ מצביע על מגרש 605", "Zoning map, the arrow points to Plot 605")}</figcaption>
        </figure>
      </div>
    </section>
  );
}
