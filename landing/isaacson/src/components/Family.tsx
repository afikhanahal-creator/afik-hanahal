"use client";
import WeightTitle from "./WeightTitle";
import { useEffect, useRef } from "react";
import { later } from "@/lib/later";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useT, type Txt } from "@/lib/i18n";

/** Sources: he.wikipedia (צבי איזקסון, מירון ח. איזקסון, הוד השרון), Walla Finance 23.10.2008 (the mall's ownership). */
const TIMELINE: { y: Txt; h: Txt; p: Txt }[] = [
  { y: ["שנות ה־20", "1920s"], h: ["שטחים מעבר לירקון", "Land beyond the Yarkon"], p: ["צבי איזקסון, מחלוצי הפרדסנות בארץ, רוכש ומכשיר שטחים מצפון לפתח תקווה ונוטע עליהם פרדסים. על השטחים האלה קמים כפר הדר, רמת הדר ורמתיים.", "Tzvi Isaacson, a pioneer of citrus growing, buys and prepares land north of Petah Tikva and plants orchards on it. Kfar Hadar, Ramat Hadar and Ramatayim are founded on that land."] },
  { y: ["1957–1974", "1957–1974"], h: ["נשיא התאחדות האיכרים", "President of the Farmers' Federation"], p: ["איזקסון עומד בראש התאחדות האיכרים ומכהן כיו״ר בנק אוצר האיכרים למשכנתאות. בנו, אליהו, ממשיך את עסקי הפרדסים ואחר כך גם את הנשיאות.", "Isaacson heads the Farmers' Federation and chairs the Otzar HaIkarim mortgage bank. His son Eliyahu carries on the orchards and later the presidency too."] },
  { y: ["1964", "1964"], h: ["הוד השרון", "Hod HaSharon"], p: ["מגדיאל, רמתיים, כפר הדר ורמת הדר מתאחדות לעיר אחת. היישובים שקמו על השטחים האלה הם היום שכונות של הוד השרון.", "Magdiel, Ramatayim, Kfar Hadar and Ramat Hadar merge into one town. The settlements founded on Isaacson land are neighborhoods of Hod HaSharon today."] },
  { y: ["2008", "2008"], h: ["הקניון שליד המגרש", "The mall next to the plot"], p: ["עד 2008 החזיקה משפחת איזקסון כ־27.6% מקניון מרגלית השרון, הקניון הסמוך למגרש, עד שעזריאלי רכשה את כל הקניון.", "Until 2008 the Isaacson family held about 27.6% of the Margalit HaSharon mall, a short walk from the plot, before Azrieli bought the whole mall."] },
  { y: ["היום", "Today"], h: ["דור שלישי", "The third generation"], p: ["מירון ח. איזקסון, נכדו של צבי, מנהל את עסקי המשפחה, שהפכה לאורך השנים קרקעות ופרדסים בשרון למיזמי נדל״ן.", "Miron H. Isaacson, Tzvi's grandson, runs the family business, which over the years turned land and orchards in the Sharon into real-estate projects."] },
];

export default function Family() {
  const t = useT();
  const list = useRef<HTMLOListElement>(null);
  // a line down the side of the years fills as you read, and each year lights up when its line reaches it
  useEffect(() => later(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia(list);
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const ol = list.current!;
      gsap.fromTo(".tl-fill", { scaleY: 0 }, { scaleY: 1, ease: "none", scrollTrigger: { trigger: ol, start: "top 65%", end: "bottom 65%", scrub: true } });
      ol.querySelectorAll(".tl-item").forEach((li) => ScrollTrigger.create({ trigger: li, start: "top 65%", toggleClass: "lit" }));
    });
    return () => mm.revert();
  }), []);
  return (
    <section id="isaacson" data-theme-zone="light" aria-labelledby="fam-h" className="px-6 pb-12 pt-6 md:px-16 md:pb-24 md:pt-32">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-24">
        <div className="lg:sticky lg:top-32 lg:self-start">
          <WeightTitle id="fam-h" className="t-h2 max-w-[12ch] max-md:mx-auto max-md:text-center" lines={t("משפחת איזקסון והוד השרון", "The Isaacson family and Hod HaSharon")} />
          <p className="t-lead mt-5 md:mt-8 max-w-[28ch] opacity-90 max-md:mx-auto max-md:text-center">{t("מאה שנה של קרקע בשרון: מפרדסים, דרך יישובים, ועד נדל״ן.", "A hundred years of land in the Sharon: from orchards, through settlements, to real estate.")}</p>
        </div>
        <ol ref={list} className="tl relative ps-8 md:ps-10">
          <span aria-hidden className="tl-track"><span className="tl-fill" /></span>
          {TIMELINE.map((x) => (
            <li key={x.h[0]} className="tl-item rule relative grid gap-2 py-7 first-of-type:border-t-0 first-of-type:pt-0 md:grid-cols-[11rem_minmax(0,1fr)] md:gap-8">
              <p className="t-sub whitespace-nowrap tabular-nums text-accent"><bdi dir={/^\d/.test(x.y[0]) ? "ltr" : undefined}>{t(x.y)}</bdi></p>
              <div>
                <h3 className="t-h3">{t(x.h)}</h3>
                <p className="t-body mt-2 opacity-85">{t(x.p)}</p>
              </div>
            </li>
          ))}
          <li className="t-small rule pt-6">{t("מקורות: ויקיפדיה (צבי איזקסון, מירון ח. איזקסון, הוד השרון), וואלה כסף 23.10.2008.", "Sources: Hebrew Wikipedia (Tzvi Isaacson, Miron H. Isaacson, Hod HaSharon), Walla Finance 23.10.2008.")}</li>
        </ol>
      </div>
    </section>
  );
}
