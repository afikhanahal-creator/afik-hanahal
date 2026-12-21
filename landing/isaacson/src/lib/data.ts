import type { Lang, Txt } from "./i18n";

/**
 * Every figure here comes from the architects' presentation (SHAPE Architects), the planning record shown in it, or a public source named next to it.
 * The project is a planned proposal: nothing here is an approved plan.
 */
export const FACTS: { n: string; t: Txt }[] = [
  { n: "20", t: ["קומות", "floors"] },
  { n: "24,000", t: ["מ״ר בנויים", "sqm built"] },
  { n: "350", t: ["חניות תת־קרקעיות", "underground spaces"] },
];

/** The planning record of the plot, as shown in the presentation (GIS record). */
export const PARCEL: [Txt, Txt][] = [
  [["גוש וחלקה", "Block and parcel"], ["6446 / 4010", "6446 / 4010"]],
  [["מגרש", "Plot"], ["3005", "3005"]],
  [["תב״ע", "Plan"], ["423-0746032", "423-0746032"]],
  [["ייעוד היום", "Zoned today"], ["שטח ציבורי פתוח (שצ״פ), משמש כחניה", "Public open space, used as a car park"]],
  [["שטח", "Area"], ["כ־4 דונם", "About 4 dunams"]],
];

/** What the presentation asks for. */
export const PROGRAM: [Txt, Txt][] = [
  [["מבנה", "Building"], ["מרכז רפואי בן 20 קומות", "A 20-floor medical center"]],
  [["שטח בנוי", "Built area"], ["24,000 מ״ר", "24,000 sqm"]],
  [["מתחת לקרקע", "Below ground"], ["5 קומות חניה, 350 מקומות", "5 parking floors, 350 spaces"]],
  [["אדריכלות", "Architects"], ["SHAPE Architects", "SHAPE Architects"]],
];

/** The office that runs this site and receives the form. */
export const OFFICE = { name: ["אפיק הנחל", "Afik Hanahal"] as Txt, tel: "055-981-1814", email: "afik.hanahal@gmail.com", wa: "972559811814" };
export const PAGE = { slug: "isaacson", source: "page_project_isaacson", title: "מרכז רפואי איזקסון, הוד השרון" };

/** Opens WhatsApp with the office, the first message already written. */
export const waLink = (lang: Lang) => `https://wa.me/${OFFICE.wa}?text=` + encodeURIComponent(lang === "he" ? "שלום, הגעתי מעמוד מרכז רפואי איזקסון בהוד השרון ואשמח לשמוע פרטים." : "Hello, I came from the Isaacson Medical Center page in Hod HaSharon and would like to hear more.");
/** The site's own booking page, connected to the office calendar. */
export const bookLink = (lang: Lang) => "/book?ref=" + PAGE.source + (lang === "he" ? "" : "&lang=en");
