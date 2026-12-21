"use client";
import { useEffect, useRef } from "react";
import Zoom from "./Zoom";
import Count from "./Count";
import { PARCEL } from "@/lib/data";
import { useLang, useT, type Txt } from "@/lib/i18n";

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
            <p className="t-num text-[clamp(2.5rem,5vw,4.5rem)] leading-none" dir="ltr"><Count value="250,000+" /></p>
            <p className="t-body">{t("תושבים בהוד השרון, בכפר סבא וברעננה יחד, שלוש ערים צמודות.", "residents of Hod HaSharon, Kfar Saba and Ra'anana together, three adjoining cities.")}</p>
            <p className="t-small col-span-2 mt-3">{t("הוד השרון 67,415 (הלמ״ס, אוקטובר 2026), כפר סבא 98,664 ורעננה 85,835 (ביטוח לאומי, אוקטובר 2026).", "Hod HaSharon 67,415 (CBS, October 2026), Kfar Saba 98,664 and Ra'anana 85,835 (National Insurance, October 2026).")}</p>
          </div>
        </div>
      </div>

      <div className="mt-24 grid gap-10 md:mt-32 md:grid-cols-2">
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
    </section>
  );
}

/** The junction as a calm drawing: north up, the plot lit in the page's accent. Positions follow the satellite view, not a survey. */
function Junction() {
  const t = useT(), he = useLang() === "he";
  const box = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = box.current!;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.add("on"); io.disconnect(); } }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const L = (x: number, y: number, s: Txt, o: { size?: number; bold?: boolean; fill?: string; anchor?: "start" | "middle" | "end"; rot?: number; d?: number } = {}) => (
    <text x={x} y={y} textAnchor={o.anchor ?? "middle"} fontSize={o.size ?? 32} fontWeight={o.bold ? 700 : 400} fill={o.fill ?? "#eeece6"} direction={he ? "rtl" : "ltr"} transform={o.rot ? `rotate(${o.rot} ${x} ${y})` : undefined} className="j-in" style={{ "--d": `${o.d ?? 1.2}s` } as React.CSSProperties}>{t(s)}</text>
  );
  const B = (d: string, fill: string, delay: number) => <path d={d} fill={fill} className="j-in" style={{ "--d": `${delay}s` } as React.CSSProperties} />;
  return (
    <svg ref={box} viewBox="0 0 1000 900" role="img" aria-label={t("שרטוט הצומת לפי צילום האוויר: המגרש בפינה הדרום־מערבית של ז׳בוטינסקי ודרך רמתיים, הקניון והחניון שלו מצפון לז׳בוטינסקי, הדיור המוגן ממערב והפארק עם באר איזקסון מדרום", "Junction drawing from the aerial view: the plot at the south-west corner of Jabotinsky and Derech Ramatayim, the mall and its car park north of Jabotinsky, the senior residence to the west, the park with Be'er Isaacson to the south")} className="junction h-auto w-full rounded-[1.25rem] bg-[#13252c]">
      {/* north of Jabotinsky: the school, the mall and its car park */}
      {B("M40 70h250v170H40z", "#1c3038", 0.1)}
      {B("M430 20h300v120H430z", "#1c3038", 0.15)}
      <circle cx="580" cy="80" r="44" fill="#2d4a55" stroke="#9cc3b4" strokeOpacity=".5" strokeWidth="2" className="j-in" style={{ "--d": ".3s" } as React.CSSProperties} />
      {B("M410 165h340v140H410z", "#22383f", 0.2)}
      {/* the senior residence west of the plot, the farms east of Ramatayim */}
      {B("M250 430h200v290H250z", "#1c3038", 0.25)}
      {B("M880 430h120v250H880z", "#24362c", 0.3)}
      {[470, 520, 570, 620].map((y, k) => <path key={y} d={`M895 ${y}h90v28h-90z`} fill="#3a5048" className="j-in" style={{ "--d": `${0.35 + k * 0.05}s` } as React.CSSProperties} />)}
      {/* the park to the south, with the dog garden */}
      {B("M500 580h250v320H500z", "#2a4a3c", 0.3)}
      <path d="M530 600h70v60h-70z" fill="none" stroke="#9cc3b4" strokeOpacity=".55" strokeWidth="2" strokeDasharray="6 6" className="j-in" style={{ "--d": ".5s" } as React.CSSProperties} />
      {/* roads: they draw themselves */}
      <path d="M0 330h760v70H0z" fill="#3a4b52" className="j-in" style={{ "--d": "0s" } as React.CSSProperties} />
      <path d="M760 0h90v900h-90z" fill="#3a4b52" className="j-in" style={{ "--d": "0s" } as React.CSSProperties} />
      <path d="M0 365H760" pathLength={1} stroke="#eeece6" strokeOpacity=".5" strokeWidth="3" className="j-draw" />
      <path d="M805 0V900" pathLength={1} stroke="#a9b78f" strokeOpacity=".8" strokeWidth="6" className="j-draw" style={{ "--d": ".2s" } as React.CSSProperties} />
      <path d="M480 400v300" stroke="#3a4b52" strokeWidth="26" className="j-in" style={{ "--d": ".2s" } as React.CSSProperties} />
      {/* the plot */}
      <rect x="512" y="415" width="236" height="150" rx="10" fill="#9cc3b4" className="j-plot" />
      <rect x="512" y="415" width="236" height="150" rx="10" fill="none" stroke="#eeece6" strokeWidth="3" pathLength={1} className="j-draw" style={{ "--d": ".6s" } as React.CSSProperties} />
      <rect x="512" y="415" width="236" height="150" rx="10" fill="none" stroke="#9cc3b4" strokeWidth="3" className="j-ping" />
      {/* Be'er Isaacson and the bus stops */}
      <circle cx="660" cy="690" r="11" fill="#d8c39a" className="j-in" style={{ "--d": ".9s" } as React.CSSProperties} />
      {[[560, 412], [752, 640]].map(([x, y]) => <g key={x} className="j-in" style={{ "--d": "1s" } as React.CSSProperties}><rect x={x - 13} y={y - 13} width="26" height="26" rx="6" fill="#eeece6" /><path d={`M${x - 6} ${y - 5}h12v8h-12z M${x - 4} ${y + 6}v2M${x + 4} ${y + 6}v2`} stroke="#13252c" strokeWidth="2" fill="none" /></g>)}
      {/* labels */}
      {L(630, 500, ["המרכז הרפואי", "Medical center"], { size: 36, bold: true, fill: "#0f1c22", d: 0.9 })}
      {L(250, 376, ["ז׳בוטינסקי", "Jabotinsky"], { size: 36, bold: true })}
      {L(822, 230, ["דרך רמתיים", "Derech Ramatayim"], { size: 34, bold: true, rot: -90 })}
      {L(580, 200, ["קניון עזריאלי (מרגלית)", "Azrieli (Margalit) mall"], { size: 33, bold: true })}
      {L(580, 255, ["חניון הקניון", "Mall car park"], { size: 30, fill: "#c9d3d0" })}
      {L(165, 165, ["תיכון הדרים", "Hadarim school"], { size: 31, fill: "#c9d3d0" })}
      {L(350, 580, ["הדיור המוגן", "Senior residence"], { size: 31, fill: "#c9d3d0" })}
      {L(625, 850, ["פארק הכבשים", "Park HaKvasim"], { size: 34, bold: true })}
      {L(660, 735, ["באר איזקסון", "Be'er Isaacson"], { size: 31, fill: "#d8c39a" })}
      {L(940, 720, ["חממות", "Farms"], { size: 28, fill: "#c9d3d0" })}
      {L(748, 40, ["↑ כפר סבא", "↑ Kfar Saba"], { size: 30, fill: "#c9d3d0", anchor: "end" })}
    </svg>
  );
}
