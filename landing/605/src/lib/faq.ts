import { OFFICE, TYPES, UNITS, nis } from "./data";
import type { Txt } from "./i18n";

/** Questions people ask before they call. Every answer comes from the page's own data, so a sold apartment or a new estimate changes it too. */
const cost = (id: string) => TYPES.find((x) => x.id === id)?.cost?.total;
const kinds: Txt = [
  TYPES.map((x) => `${x.name[0]} (${x.sizes.map((s) => s[0]).join(" או ")})`).join(", "),
  TYPES.map((x) => `${x.name[1]} (${x.sizes.map((s) => s[1]).join(" or ")})`).join(", "),
];
const c3 = cost("3"), c5 = cost("5");

export const FAQ: { q: Txt; a: Txt }[] = [
  {
    q: ["איפה נמצא מגרש 605?", "Where is Plot 605?"],
    a: [
      "בשכונת המגורים החדשה של תמ״ל 1071, ״מתחם חבצלת״, בצפון נתניה: מצפון לנתניה ומדרום למושב חבצלת השרון, עם הים ממערב. המגרש נמצא בקצה הצפון־מערבי של השכונה, ליד הפארק המתוכנן.",
      "In the new neighborhood of Plan TAMAL 1071, the Havatzelet compound, in north Netanya: north of Netanya and south of Moshav Havatzelet HaSharon, with the sea to the west. The plot is at the north-western edge of the neighborhood, next to the planned park.",
    ],
  },
  {
    q: ["אילו דירות יש בפרויקט?", "What apartments does the project have?"],
    a: [
      `132 יחידות דיור בחמישה בניינים של 9 קומות: ${kinds[0]}.`,
      `132 homes in five 9-floor buildings: ${kinds[1]}.`,
    ],
  },
  {
    q: ["כמה דירות פנויות למכירה עכשיו?", "How many apartments are available now?"],
    a: [
      `${UNITS.length} דירות 5 חדרים, בבניינים 3 ו-4, לפי רשימה מ-14.12.2026. בעמוד אפשר לבחור דירה במודל התלת־ממד ולראות את הקומה והכיוון שלה. את הזמינות המעודכנת נמסור בשיחה.`,
      `${UNITS.length} five-room apartments, in buildings 3 and 4, according to a list from 14 December 2026. On this page you can pick an apartment in the 3D model and see its floor and direction. We will confirm current availability on a call.`,
    ],
  },
  ...(c3 && c5 ? [{
    q: ["כמה עולה דירה במגרש 605?", "How much does an apartment on Plot 605 cost?"] as Txt,
    a: [
      `לכל סוג דירה מוצג אומדן עלות שכולל קרקע, בנייה וכלליות, למשל 3 חדרים כ-${nis(c3)} ו-5 חדרים כ-${nis(c5)}. האומדן אינו סופי: מחיר הבנייה תלוי במכרז קבלנים, ומחיר הקרקע כפוף לשובר של רשות מקרקעי ישראל.`,
      `Each apartment type shows a cost estimate covering land, construction and general costs, for example about ${nis(c3, "en")} for 3 rooms and about ${nis(c5, "en")} for 5 rooms. The estimate is not final: construction depends on the contractors' tender, and the land price is subject to the Israel Land Authority voucher.`,
    ] as Txt,
  }] : []),
  {
    q: ["מה זה תמ״ל 1071?", "What is Plan TAMAL 1071?"],
    a: [
      "תוכנית של הוועדה לתכנון מתחמים מועדפים לדיור (ותמ״ל) להקמת שכונת מגורים חדשה מצפון לנתניה ומדרום לחבצלת השרון. התוכנית מפרטת את מיקום המגרשים והמבנים, הכבישים והאזורים הירוקים, ומתוכננים בשכונה גם בתי ספר, גני ילדים, פארק ומסוף תחבורה.",
      "A plan of the national committee for preferred housing sites (VATMAL) for a new neighborhood north of Netanya and south of Havatzelet HaSharon. It sets out the plots and buildings, roads and green areas, and the neighborhood is also planned to have schools, kindergartens, a park and a transport terminal.",
    ],
  },
  {
    q: ["איך מקבלים פרטים או קובעים שיחה?", "How do I get details or book a call?"],
    a: [
      `בטלפון ${OFFICE.tel}, בוואטסאפ, בטופס שבתחתית העמוד, או בקביעת שיחה ביומן של המשרד.`,
      `Call ${OFFICE.tel}, write on WhatsApp, use the form at the bottom of the page, or book a call in the office calendar.`,
    ],
  },
];
