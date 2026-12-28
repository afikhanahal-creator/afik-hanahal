import type { Dir } from "./model";
import type { Lang, Txt } from "./i18n";

/** All figures below come from the project presentation and the availability table. */
export const FACTS: { n: string; t: Txt }[] = [
  { n: "5", t: ["בניינים", "buildings"] },
  { n: "9", t: ["קומות", "floors"] },
  { n: "132", t: ["יחידות דיור", "homes"] },
];

export type Cost = { land: number; build: number; total: number; market: number; stages: [number, number, number] };
export type AptType = { id: string; name: Txt; sizes: Txt[]; cost?: Cost };
const size = (a: number, b: number, what: Txt = ["מרפסת", "balcony"]): Txt => [`${a} מ״ר + ${what[0]} ${b} מ״ר`, `${a} sqm + ${b} sqm ${what[1]}`];

export const TYPES: AptType[] = [
  { id: "3", name: ["3 חדרים", "3 rooms"], sizes: [size(88, 10)], cost: { land: 1851838, build: 898942, total: 2750780, market: 3420000, stages: [814496, 273423, 763919] } },
  { id: "4", name: ["4 חדרים", "4 rooms"], sizes: [size(115, 12)], cost: { land: 2290450, build: 1198619, total: 3489069, market: 4292000, stages: [944661, 362564, 983225] } },
  { id: "5", name: ["5 חדרים", "5 rooms"], sizes: [size(138, 20)], cost: { land: 2482064, build: 1498273, total: 3980337, market: 5291000, stages: [799827, 453205, 1229032] } },
  { id: "g4", name: ["דירת גן 4 חדרים", "4-room garden apartment"], sizes: [size(115, 100)] },
  { id: "g5", name: ["דירת גן 5 חדרים", "5-room garden apartment"], sizes: [size(141, 120, ["גינה", "garden"])], cost: { land: 3480000, build: 2000000, total: 5480000, market: 6840000, stages: [1461316, 543846, 1474838] } },
  { id: "mini", name: ["מיני פנטהאוז 5 חדרים", "5-room mini penthouse"], sizes: [size(144, 25)], cost: { land: 3539000, build: 1850000, total: 5389000, market: 6657000, stages: [1100000, 939000, 1500000] } },
  { id: "pent", name: ["פנטהאוז 5 חדרים", "5-room penthouse"], sizes: [size(161, 66, ["מרפסות", "terraces"])], cost: { land: 4053000, build: 2412500, total: 6465500, market: 9264000, stages: [1697869, 634487, 1720644] } },
];

/** What each architectural plan in the presentation shows. */
export const PLANS: { src: string; w: number; h: number; name: Txt; rows: [Txt, Txt][] }[] = [
  { src: "/media/plan-ground.webp", w: 973, h: 784, name: ["קומת קרקע", "Ground floor"], rows: [
    [["בניין", "Building"], ["4", "4"]],
    [["דירת גן 1", "Garden apartment 1"], ["141 מ״ר + גינות 108 ו־12 מ״ר", "141 sqm + gardens of 108 and 12 sqm"]],
    [["דירת גן 2", "Garden apartment 2"], ["141 מ״ר + גינה 146 מ״ר", "141 sqm + 146 sqm garden"]],
    [["מועדון דיירים", "Residents' club"], ["41 מ״ר", "41 sqm"]],
  ] },
  { src: "/media/plan-typical.webp", w: 694, h: 702, name: ["קומה טיפוסית", "Typical floor"], rows: [
    [["דירות בקומה", "Apartments per floor"], ["4", "4"]],
    [["3 חדרים", "3 rooms"], size(88, 10)],
    [["4 חדרים, שתי דירות", "4 rooms, two apartments"], size(115, 12)],
    [["5 חדרים", "5 rooms"], size(138, 20)],
  ] },
  { src: "/media/plan-6.webp", w: 663, h: 615, name: ["קומה שישית", "Sixth floor"], rows: [
    [["בניין", "Building"], ["1", "1"]],
    [["דירה 23", "Apartment 23"], ["144 מ״ר + מרפסת 24 מ״ר", "144 sqm + 24 sqm balcony"]],
    [["דירה 24", "Apartment 24"], ["144 מ״ר + מרפסות 93 ו־25 מ״ר", "144 sqm + balconies of 93 and 25 sqm"]],
    [["דירה 25", "Apartment 25"], ["144 מ״ר + מרפסת 28 מ״ר", "144 sqm + 28 sqm balcony"]],
  ] },
  { src: "/media/plan-7-b4.webp", w: 813, h: 817, name: ["קומה שביעית", "Seventh floor"], rows: [
    [["בניין", "Building"], ["4", "4"]],
    [["דירה 26", "Apartment 26"], ["161 מ״ר + מרפסות 43 ו־23 מ״ר", "161 sqm + terraces of 43 and 23 sqm"]],
    [["דירה 27", "Apartment 27"], ["161 מ״ר + מרפסות 69 ו־20 מ״ר", "161 sqm + terraces of 69 and 20 sqm"]],
  ] },
];

/** Legend of the zoning map, in the order it appears in the plan. */
export const ZONES: { name: Txt; fill: string }[] = [
  { name: ["מגורים א", "Residential A"], fill: "#fdf57a" },
  { name: ["מגורים ב", "Residential B"], fill: "#f3c56f" },
  { name: ["מגורים ג", "Residential C"], fill: "#f7967a" },
  { name: ["מגורים ד", "Residential D"], fill: "linear-gradient(#f7836b,#f7836b) content-box, #c9629c" },
  { name: ["דיור מיוחד", "Special housing"], fill: "repeating-linear-gradient(45deg,#e0604f 0 1.5px,#0000 1.5px 8px), repeating-linear-gradient(-45deg,#e0604f 0 1.5px,#0000 1.5px 8px), #f9e7a8" },
  { name: ["תעסוקה", "Employment"], fill: "#e46cb0" },
  { name: ["מתקנים הנדסיים", "Engineering facilities"], fill: "#8c93e4" },
  { name: ["מבנים ומוסדות ציבור", "Public buildings"], fill: "#c39480" },
  { name: ["שטחים פתוחים", "Open spaces"], fill: "#a4d99c" },
  { name: ["קרקע חקלאית", "Agricultural land"], fill: "repeating-linear-gradient(-45deg,#8fd08a 0 6px,#fff 6px 12px)" },
];

export type Unit = { id: string; building: number; floor: number; dir: Dir };
/** "מגרש 605 - דירות למכירה - 5 חדרים". Remove a row here when an apartment is sold. */
export const UNITS: Unit[] = (
  [[3, 2, "SE"], [3, 3, "SE"], [3, 4, "SE"], [3, 6, "SE"], [4, 2, "SW"], [4, 3, "NE"], [4, 4, "NE"], [4, 6, "NE"]] as [number, number, Dir][]
).map(([building, floor, dir]) => ({ id: `${building}-${floor}`, building, floor, dir }));

export const DIR_NAME: Record<Dir, Txt> = { SE: ["דרום־מזרח", "South-east"], SW: ["דרום־מערב", "South-west"], NE: ["צפון־מזרח", "North-east"], NW: ["צפון־מערב", "North-west"] };

/** Floors 2-5 follow the typical plan. The only 6th-floor plan we have is of building 1, so in buildings 3 and 4 that floor has no area, balcony or price here. */
export const unitInfo = (u: Unit): { sqm: Txt; note: Txt; balcony: Txt; price: number | null } =>
  u.floor >= 6
    ? { sqm: ["לפי פנייה", "On request"], note: ["השטח והעלות של הדירות בקומה 6 יימסרו בשיחה.", "The area and cost of the 6th-floor apartments are given on a call."], balcony: ["לפי פנייה", "On request"], price: null }
    : { sqm: ["138 מ״ר", "138 sqm"], note: ["השטח לפי קומה טיפוסית.", "Area according to the typical floor plan."], balcony: ["20 מ״ר", "20 sqm"], price: 3980337 };

export const PARTNERS: { org: Txt; logo: string; w: number; h: number; bg: string; inset?: string }[] = [
  { org: ["קו האופק, יזמות בנדל״ן", "Kav HaOfek, real estate development"], logo: "/media/logo-kav-haofek.webp", w: 514, h: 188, bg: "#fffde9" },
  { org: ["Uptown Properties", "Uptown Properties"], logo: "/media/logo-uptown.webp", w: 759, h: 196, bg: "#fff", inset: ".5rem" },
  { org: ["K.S Tamir, Real Estate Marketing", "K.S Tamir, Real Estate Marketing"], logo: "/media/logo-ks-tamir.webp", w: 401, h: 253, bg: "#1d4067" },
];
/** The office that runs this site and receives the form. */
export const OFFICE = { name: ["אפיק הנחל", "Afik Hanahal"] as Txt, tel: "055-981-1814", email: "afik.hanahal@gmail.com", wa: "972559811814" };

/** Opens WhatsApp with the office, the first message already written. */
export const waLink = (lang: Lang) => `https://wa.me/${OFFICE.wa}?text=` + encodeURIComponent(lang === "he" ? "שלום, הגעתי דרך הפרוייקט של חבצלת השרון מגרש 605, אני מעוניין לקבל עוד פרטים." : "Hello, I came from the Havatzelet HaSharon Plot 605 project page and would like more details.");
/** The site's own booking page, connected to the office calendar. */
export const bookLink = (lang: Lang) => "/book?ref=page_project_605" + (lang === "he" ? "" : "&lang=en");

/** How far the estimated total is below the estimated market value, always worked out from the two figures. Null when there is no gap to show. */
export function marketGap(c: Cost) {
  const sum = c.market - c.total;
  return sum > 0 ? { sum, pct: String(Math.round((sum / c.market) * 1000) / 10) } : null;
}
export const nis = (n: number, lang: Lang = "he") => (lang === "he" ? n.toLocaleString("en-US") + " ₪" : "₪" + n.toLocaleString("en-US"));
