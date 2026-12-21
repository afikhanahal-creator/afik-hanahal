"use client";
import Zoom from "./Zoom";
import Count from "./Count";
import BlueScene from "./BlueScene";
import { PARCEL } from "@/lib/data";
import { useT, type Txt } from "@/lib/i18n";

/** Facts with their public source: Hebrew Wikipedia (Hod HaSharon, Route 402), CBS / National Insurance population figures (October 2026), the plot's GIS record. */
const ACCESS: { h: Txt; p: Txt }[] = [
  { h: ["דרך רמתיים, כביש 402", "Derech Ramatayim, Route 402"], p: ["הרחוב הראשי של הוד השרון. עובר לאורך העיר, ובו עוברת רוב התנועה בין השכונות.", "Hod HaSharon's main street. It runs the length of the city and carries most of the traffic between its neighborhoods."] },
  { h: ["כביש 531 וכביש 4", "Route 531 and Route 4"], p: ["כביש 531 מצפון, בצומת מל״ל, וכביש 4 מדרום דרך מחלף ירקון.", "Route 531 to the north at the Malal junction, and Route 4 to the south through the Yarkon interchange."] },
  { h: ["אוטובוסים ליד המגרש", "Buses by the plot"], p: ["תחנות בשני הרחובות, ז׳בוטינסקי ודרך רמתיים, צמודות לצומת.", "Stops on both streets, Jabotinsky and Derech Ramatayim, right at the junction."] },
  { h: ["רכבת", "Rail"], p: ["שתי תחנות בקו השרון בעיר: הוד השרון–סוקולוב וכפר סבא–נורדאו.", "Two Sharon-line stations in the city: Hod HaSharon–Sokolov and Kfar Saba–Nordau."] },
  { h: ["הקניון והפארק", "The mall and the park"], p: ["קניון עזריאלי הוד השרון (מרגלית) מעבר לז׳בוטינסקי, מצפון למגרש. פארק הכבשים ובאר איזקסון מדרום.", "The Azrieli Hod HaSharon (Margalit) mall across Jabotinsky, north of the plot. Park HaKvasim and Be'er Isaacson to the south."] },
];

export default function Location() {
  const t = useT();
  return (
    <section id="location" data-theme-zone="dark" aria-labelledby="loc-h">
      <BlueScene id="loc-h" title={["הצומת שכל הוד השרון עוברת בו", "The junction all of Hod HaSharon passes through"]} />
      <div className="px-6 pb-16 md:px-16 md:pb-28">
      <p className="t-lead max-w-[38ch] opacity-90 max-md:-mt-[10svh] max-md:relative">{t("פינת ז׳בוטינסקי ודרך רמתיים, ליד קניון מרגלית. מי שנוסע בעיר, נכנס אליה או יוצא ממנה, עובר כאן.", "The corner of Jabotinsky and Derech Ramatayim, by the Margalit mall. Whoever drives through the city, into it or out of it, passes here.")}</p>

      <div className="mt-12 grid gap-12 lg:mt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-20">
        <div>
          <ul>
            {ACCESS.map((a) => (
              <li key={a.h[0]} className="rule py-5 first:border-t-0 first:pt-0">
                <h3 className="t-h3">{t(a.h)}</h3>
                <p className="t-body mt-1.5 opacity-80">{t(a.p)}</p>
              </li>
            ))}
          </ul>
          <div className="rule mt-4 grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-6 pt-8">
            <p className="t-num text-[clamp(2.5rem,5vw,4.5rem)] leading-none" dir="ltr"><Count value="250,000+" /></p>
            <p className="t-body">{t("תושבים בהוד השרון, בכפר סבא וברעננה יחד, שלוש ערים צמודות.", "residents of Hod HaSharon, Kfar Saba and Ra'anana together, three adjoining cities.")}</p>
            <p className="t-small col-span-2 mt-3">{t("הוד השרון 67,415 (הלמ״ס, אוקטובר 2026), כפר סבא 98,664 ורעננה 85,835 (ביטוח לאומי, אוקטובר 2026).", "Hod HaSharon 67,415 (CBS, October 2026), Kfar Saba 98,664 and Ra'anana 85,835 (National Insurance, October 2026).")}</p>
          </div>
        </div>
      </div>

      <div className="mt-16 grid gap-10 md:mt-20 md:grid-cols-2">
        <figure>
          <Zoom src="/media/aerial.webp" alt={t("צילום אוויר: מגרש החניה מסומן בצהוב, בפינת ז׳בוטינסקי ודרך רמתיים", "Aerial photo: the car park marked in yellow, at Jabotinsky and Derech Ramatayim")} w={949} h={776} sizes="(min-width:768px) 45vw, 100vw" />
          <figcaption className="t-body mt-4">{t("המגרש: חניה ציבורית של כ־4 דונם, צמודה לבאר איזקסון.", "The plot: a public car park of about 4 dunams, next to Be'er Isaacson.")}</figcaption>
        </figure>
        <figure>
          <Zoom src="/media/zoning.webp" alt={t("מפת ייעוד הקרקע: המגרש מסומן בורוד, שטח ציבורי פתוח", "Land-use map: the plot outlined in pink, public open space")} w={1212} h={801} sizes="(min-width:768px) 45vw, 100vw" />
          <figcaption className="mt-4">
            <dl>
              {PARCEL.map(([k, v]) => (
                <div key={k[0]} className="rule flex items-baseline justify-between gap-6 py-2.5">
                  <dt className="t-small !opacity-75">{t(k)}</dt>
                  <dd className="t-body text-end" dir="auto">{t(v)}</dd>
                </div>
              ))}
            </dl>
          </figcaption>
        </figure>
        <figure className="md:col-span-2">
          <Zoom wide src="/media/tma70.webp" alt={t("מפת תמ״א 70, תוכנית המתאר הארצית למטרו, עם המגרש מסומן באדום", "TMA 70 map, the national metro outline plan, with the plot marked in red")} w={1387} h={785} sizes="100vw" />
          <figcaption className="t-body mt-4 max-w-[60ch]">{t("המגרש (מסומן באדום) על מפת תמ״א 70, תוכנית המתאר הארצית למטרו.", "The plot (marked in red) on the TMA 70 map, the national outline plan for the metro.")}</figcaption>
        </figure>
      </div>
      </div>
    </section>
  );
}

/** The junction as a calm drawing: north up, the plot lit in the page's accent. Positions follow the satellite view, not a survey. */
