"use client";
import MapFigure, { type MapProps } from "./MapFigure";
import Count from "./Count";
import BlueScene from "./BlueScene";
import { PARCEL } from "@/lib/data";
import { useT, type Txt } from "@/lib/i18n";

// Each outline was traced on its own picture, in that picture's pixels.
type M = Omit<MapProps, "className" | "sizes">;
const AERIAL: M = { src: "/media/aerial.webp", w: 949, h: 776, plot: [[503, 196], [715, 190], [768, 214], [782, 376], [505, 378]], pin: [640, 285], down: true, alt: ["צילום אוויר של הצומת: מגרש החניה בפינת ז׳בוטינסקי ודרך רמתיים, והפארק מדרום לו", "Aerial photo of the junction: the car park at Jabotinsky and Derech Ramatayim, the park south of it"], caption: ["המגרש היום: חניה ציבורית של כ־4 דונם, צמודה לפארק ולבאר איזקסון", "The plot today: a public car park of about 4 dunams, next to the park and Be'er Isaacson"] };
const ZONING: M = { src: "/media/zoning.webp", w: 1212, h: 801, plot: [[460, 176], [520, 181], [521, 137], [648, 134], [655, 150], [650, 505], [535, 497], [520, 690], [477, 690], [470, 440], [358, 440], [358, 426], [465, 425]], pin: [560, 330], alt: ["תשריט ייעודי הקרקע: החלקה מסומנת, שטח ציבורי פתוח", "Land-use map: the parcel outlined, public open space"], caption: ["החלקה בתשריט ייעודי הקרקע", "The parcel on the land-use map"] };
const METRO: M = { src: "/media/tma70.webp", w: 1387, h: 785, plot: [[978, 612], [1036, 612], [1036, 652], [978, 652]], pin: [1007, 632], down: true, alt: ["מפת תמ״א 70, תוכנית המתאר הארצית למטרו, עם מיקום המגרש בצומת ז׳בוטינסקי ודרך רמתיים", "TMA 70 map, the national metro outline plan, with the plot at the Jabotinsky and Derech Ramatayim junction"], caption: ["המגרש על מפת תמ״א 70, תוכנית המתאר הארצית למטרו", "The plot on the TMA 70 map, the national outline plan for the metro"] };

/** Facts with their public source: Hebrew Wikipedia (Hod HaSharon, Route 402), CBS / National Insurance population figures (October 2026), the plot's GIS record. */
const ACCESS: { h: Txt; p: Txt }[] = [
  { h: ["דרך רמתיים, כביש 402", "Derech Ramatayim, Route 402"], p: ["הרחוב הראשי של הוד השרון. עובר לאורך העיר, ובו עוברת רוב התנועה בין השכונות.", "Hod HaSharon's main street. It runs the length of the city and carries most of the traffic between its neighborhoods."] },
  { h: ["כביש 531 וכביש 4", "Route 531 and Route 4"], p: ["כביש 531 מצפון, בצומת מל״ל, וכביש 4 מדרום דרך מחלף ירקון.", "Route 531 to the north at the Malal junction, and Route 4 to the south through the Yarkon interchange."] },
  { h: ["אוטובוסים ליד המגרש", "Buses by the plot"], p: ["תחנות בשני הרחובות, ז׳בוטינסקי ודרך רמתיים, צמודות לצומת.", "Stops on both streets, Jabotinsky and Derech Ramatayim, right at the junction."] },
  { h: ["רכבת", "Rail"], p: ["שתי תחנות בקו השרון בעיר: הוד השרון–סוקולוב וכפר סבא–נורדאו.", "Two Sharon-line stations in the city: Hod HaSharon–Sokolov and Kfar Saba–Nordau."] },
  { h: ["הקניון והפארק", "The mall and the park"], p: ["קניון עזריאלי הוד השרון (מרגלית) על ז׳בוטינסקי, ממערב למגרש, אחרי הדיור המוגן. פארק הכבשים ובאר איזקסון מדרום.", "The Azrieli Hod HaSharon (Margalit) mall on Jabotinsky, west of the plot, past the senior residence. Park HaKvasim and Be'er Isaacson to the south."] },
];

export default function Location() {
  const t = useT();
  return (
    <section id="location" data-theme-zone="dark" aria-labelledby="loc-h">
      <BlueScene id="loc-h" title={["הצומת שכל הוד השרון עוברת בו", "The junction all of Hod HaSharon passes through"]} />
      <div className="px-6 pb-16 md:px-16 md:pb-28">
      <p className="t-lead mid max-w-[38ch] opacity-90 max-md:relative max-md:-mt-[10svh]">{t("פינת ז׳בוטינסקי ודרך רמתיים, ליד קניון מרגלית. מי שנוסע בעיר, נכנס אליה או יוצא ממנה, עובר כאן.", "The corner of Jabotinsky and Derech Ramatayim, by the Margalit mall. Whoever drives through the city, into it or out of it, passes here.")}</p>

      <div className="mt-12 grid gap-12 lg:mt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-20">
        <div>
          <ul>
            {ACCESS.map((a) => (
              <li key={a.h[0]} className="rule py-5 first:border-t-0 first:pt-0 max-md:text-center">
                <h3 className="t-h3">{t(a.h)}</h3>
                <p className="t-body mt-1.5 opacity-80">{t(a.p)}</p>
              </li>
            ))}
          </ul>
          <div className="rule mt-4 grid items-baseline gap-x-6 gap-y-2 pt-8 max-md:justify-items-center max-md:text-center md:grid-cols-[auto_minmax(0,1fr)]">
            <p className="t-num text-[clamp(1.75rem,3.1vw,2.75rem)] leading-none" dir="ltr"><Count value="+250,000" /></p>
            <p className="t-body">{t("תושבים בהוד השרון, בכפר סבא וברעננה יחד, שלוש ערים צמודות.", "residents of Hod HaSharon, Kfar Saba and Ra'anana together, three adjoining cities.")}</p>
            <p className="t-small mt-3 md:col-span-2">{t("הוד השרון 67,415 (הלמ״ס, אוקטובר 2026), כפר סבא 98,664 ורעננה 85,835 (ביטוח לאומי, אוקטובר 2026).", "Hod HaSharon 67,415 (CBS, October 2026), Kfar Saba 98,664 and Ra'anana 85,835 (National Insurance, October 2026).")}</p>
          </div>
        </div>
      </div>

      <div className="mt-16 grid gap-x-10 gap-y-12 md:mt-20 md:grid-cols-2">
        <MapFigure {...AERIAL} sizes="(min-width:768px) 45vw, 100vw" />
        <div>
          <MapFigure {...ZONING} sizes="(min-width:768px) 45vw, 100vw" />
          <dl className="mt-5">
            {PARCEL.map(([k, v]) => (
              <div key={k[0]} className="rule flex items-baseline justify-between gap-6 py-2.5">
                <dt className="t-small">{t(k)}</dt>
                <dd className="t-body text-end" dir="auto">{t(v)}</dd>
              </div>
            ))}
          </dl>
        </div>
        <MapFigure {...METRO} className="md:col-span-2" sizes="100vw" />
      </div>
      </div>
    </section>
  );
}

/** The junction as a calm drawing: north up, the plot lit in the page's accent. Positions follow the satellite view, not a survey. */
