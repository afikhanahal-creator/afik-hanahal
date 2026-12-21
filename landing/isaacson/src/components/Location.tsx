"use client";
import Pic from "./Pic";
import { PARCEL } from "@/lib/data";
import { useLang, useT, type Txt } from "@/lib/i18n";

/** Facts with their public source: Hebrew Wikipedia (Hod HaSharon, Route 402), CBS / National Insurance population figures (October 2026), the plot's GIS record. */
const ACCESS: { h: Txt; p: Txt }[] = [
  { h: ["דרך רמתיים, כביש 402", "Derech Ramatayim, Route 402"], p: ["הרחוב הראשי של הוד השרון. עובר לאורך העיר, ובו עוברת רוב התנועה בין השכונות.", "Hod HaSharon's main street. It runs the length of the city and carries most of the traffic between its neighborhoods."] },
  { h: ["כביש 531 וכביש 4", "Route 531 and Route 4"], p: ["כביש 531 מצפון, בצומת מל״ל, וכביש 4 מדרום דרך מחלף ירקון.", "Route 531 to the north at the Malal junction, and Route 4 to the south through the Yarkon interchange."] },
  { h: ["אוטובוסים ליד המגרש", "Buses by the plot"], p: ["תחנות בשני הרחובות, ז׳בוטינסקי ודרך רמתיים, צמודות לצומת.", "Stops on both streets, Jabotinsky and Derech Ramatayim, right at the junction."] },
  { h: ["רכבת", "Rail"], p: ["שתי תחנות בקו השרון בעיר: הוד השרון–סוקולוב וכפר סבא–נורדאו.", "Two Sharon-line stations in the city: Hod HaSharon–Sokolov and Kfar Saba–Nordau."] },
  { h: ["הקניון והפארק", "The mall and the park"], p: ["קניון עזריאלי הוד השרון (מרגלית) ממערב, פארק הכבשים ובאר איזקסון מדרום.", "The Azrieli Hod HaSharon (Margalit) mall to the west, the park and Be'er Isaacson to the south."] },
];

export default function Location() {
  const t = useT();
  return (
    <section id="location" data-theme-zone="dark" aria-labelledby="loc-h" className="px-6 py-24 md:px-16 md:py-40">
      <p className="t-kicker">{t("המיקום והגישה", "Location and access")}</p>
      <h2 id="loc-h" data-reveal className="t-h2 mt-4 max-w-[15ch]">{t("הצומת שכל הוד השרון עוברת בו", "The junction all of Hod HaSharon passes through")}</h2>
      <p className="t-lead mt-8 max-w-[38ch] opacity-90">{t("פינת ז׳בוטינסקי ודרך רמתיים, ליד קניון מרגלית. מי שנוסע בעיר, נכנס אליה או יוצא ממנה, עובר כאן.", "The corner of Jabotinsky and Derech Ramatayim, by the Margalit mall. Whoever drives through the city, into it or out of it, passes here.")}</p>

      <div className="mt-14 grid gap-12 lg:mt-20 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-20">
        <figure>
          <Junction />
          <figcaption className="t-small mt-3">{t("שרטוט סכמטי של הצומת, לא בקנה מידה.", "Schematic drawing of the junction, not to scale.")}</figcaption>
        </figure>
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
            <p className="t-num text-[clamp(2.5rem,5vw,4.5rem)] leading-none" dir="ltr">250,000+</p>
            <p className="t-body">{t("תושבים בהוד השרון, בכפר סבא וברעננה יחד, שלוש ערים צמודות.", "residents of Hod HaSharon, Kfar Saba and Ra'anana together, three adjoining cities.")}</p>
            <p className="t-small col-span-2 mt-3">{t("הוד השרון 67,415 (הלמ״ס, אוקטובר 2026), כפר סבא 98,664 ורעננה 85,835 (ביטוח לאומי, אוקטובר 2026).", "Hod HaSharon 67,415 (CBS, October 2026), Kfar Saba 98,664 and Ra'anana 85,835 (National Insurance, October 2026).")}</p>
          </div>
        </div>
      </div>

      <div className="mt-24 grid gap-10 md:mt-32 md:grid-cols-2">
        <figure>
          <Pic src="/media/aerial.webp" alt={t("צילום אוויר: מגרש החניה מסומן בצהוב, בפינת ז׳בוטינסקי ודרך רמתיים", "Aerial photo: the car park marked in yellow, at Jabotinsky and Derech Ramatayim")} width={949} height={776} sizes="(min-width:768px) 45vw, 100vw" className="h-auto w-full rounded-[1.25rem]" />
          <figcaption className="t-body mt-4">{t("המגרש: חניה ציבורית של כ־4 דונם, צמודה לבאר איזקסון.", "The plot: a public car park of about 4 dunams, next to Be'er Isaacson.")}</figcaption>
        </figure>
        <figure>
          <Pic src="/media/zoning.webp" alt={t("מפת ייעוד הקרקע: המגרש מסומן בורוד, שטח ציבורי פתוח", "Land-use map: the plot outlined in pink, public open space")} width={1212} height={801} sizes="(min-width:768px) 45vw, 100vw" className="h-auto w-full rounded-[1.25rem]" />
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
          <Pic wide src="/media/tma70.webp" alt={t("מפת תמ״א 70, תוכנית המתאר הארצית למטרו, עם המגרש מסומן באדום", "TMA 70 map, the national metro outline plan, with the plot marked in red")} width={1387} height={785} sizes="100vw" className="h-auto w-full rounded-[1.25rem]" />
          <figcaption className="t-body mt-4 max-w-[60ch]">{t("המגרש (מסומן באדום) על מפת תמ״א 70, תוכנית המתאר הארצית למטרו.", "The plot (marked in red) on the TMA 70 map, the national outline plan for the metro.")}</figcaption>
        </figure>
      </div>
    </section>
  );
}

/** The junction as a calm drawing: north up, the plot lit in the page's accent. Positions follow the satellite view, not a survey. */
function Junction() {
  const t = useT(), he = useLang() === "he";
  const L = (x: number, y: number, s: Txt, o: { size?: number; bold?: boolean; fill?: string; anchor?: "start" | "middle" | "end"; rot?: number } = {}) => (
    <text x={x} y={y} textAnchor={o.anchor ?? "middle"} fontSize={o.size ?? 32} fontWeight={o.bold ? 700 : 400} fill={o.fill ?? "#eeece6"} direction={he ? "rtl" : "ltr"} transform={o.rot ? `rotate(${o.rot} ${x} ${y})` : undefined}>{t(s)}</text>
  );
  return (
    <svg viewBox="0 0 1000 900" role="img" aria-label={t("שרטוט הצומת: המגרש בפינה הדרום־מערבית של ז׳בוטינסקי ודרך רמתיים, הקניון ממערב והפארק מדרום", "Junction drawing: the plot at the south-west corner of Jabotinsky and Derech Ramatayim, the mall to the west and the park to the south")} className="junction h-auto w-full rounded-[1.25rem] bg-[#13252c]">
      {/* blocks */}
      <rect x="40" y="40" width="380" height="230" rx="10" fill="#1c3038" />
      <rect x="520" y="40" width="300" height="150" rx="10" fill="#1c3038" />
      <rect x="20" y="395" width="380" height="110" rx="10" fill="#22383f" />
      <path d="M430 410h120v120h-40v300h-80V530h-40z" fill="#1c3038" />
      <path d="M580 545h270v335H580z" fill="#2a4a3c" />
      {/* roads */}
      <rect x="0" y="300" width="1000" height="70" fill="#3a4b52" />
      <rect x="860" y="0" width="90" height="900" fill="#3a4b52" />
      <path d="M0 335h1000M905 0v900" stroke="#eeece6" strokeOpacity=".35" strokeWidth="2" strokeDasharray="14 14" />
      {/* the plot */}
      <rect x="610" y="390" width="230" height="140" rx="8" fill="#9cc3b4" />
      <rect x="610" y="390" width="230" height="140" rx="8" fill="none" stroke="#eeece6" strokeWidth="3" />
      {/* Be'er Isaacson and the bus stops */}
      <circle cx="715" cy="700" r="11" fill="#d8c39a" />
      {[[580, 378], [848, 600]].map(([x, y]) => <g key={x}><rect x={x - 13} y={y - 13} width="26" height="26" rx="6" fill="#eeece6" /><path d={`M${x - 6} ${y - 5}h12v8h-12z M${x - 4} ${y + 6}v2M${x + 4} ${y + 6}v2`} stroke="#13252c" strokeWidth="2" fill="none" /></g>)}
      {/* labels */}
      {L(725, 468, ["המרכז הרפואי", "Medical center"], { size: 34, bold: true, fill: "#0f1c22" })}
      
      {L(330, 347, ["ז׳בוטינסקי", "Jabotinsky"], { size: 34, bold: true })}
      {L(917, 700, ["דרך רמתיים", "Derech Ramatayim"], { size: 34, bold: true, rot: -90 })}
      {L(210, 462, ["קניון מרגלית", "Margalit mall"], { size: 32, bold: true })}
      {L(230, 168, ["תיכון הדרים", "Hadarim school"], { size: 28, fill: "#c9d3d0" })}
      {L(670, 128, ["מסחר", "Shops"], { size: 28, fill: "#c9d3d0" })}
      
      {L(715, 840, ["פארק הכבשים", "The park"], { size: 32, bold: true })}
      {L(715, 660, ["באר איזקסון", "Be'er Isaacson"], { size: 28, fill: "#d8c39a" })}
      {/* where the roads lead */}
      {L(845, 270, ["↑ כפר סבא", "↑ Kfar Saba"], { size: 26, fill: "#c9d3d0", anchor: "end" })}
      
    </svg>
  );
}
