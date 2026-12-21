"use client";
import { useT, type Txt } from "@/lib/i18n";

const GAINS: { h: Txt; p: Txt }[] = [
  { h: ["רפואה במרחק דקות מהבית", "Care minutes from home"], p: ["פחות נסיעות לערים אחרות בשביל בדיקות, ייעוץ וטיפולים.", "Fewer trips to other cities for tests, consultations and treatment."] },
  { h: ["אנשי מקצוע שמגיעים לעיר", "Professionals who come to the city"], p: ["רופאים, מומחים, צוותים רפואיים ועובדים נוספים.", "Doctors, specialists, medical teams and more staff."] },
  { h: ["תנועה לאורך כל היום", "Activity all day long"], p: ["מטופלים, מלווים, עובדים ומבקרים שמגיעים להוד השרון.", "Patients, companions, staff and visitors coming to Hod HaSharon."] },
  { h: ["הזדמנויות לעסקים בסביבה", "Openings for nearby businesses"], p: ["בתי קפה, מסעדות, בתי מרקחת ושירותים משלימים.", "Cafés, restaurants, pharmacies and complementary services."] },
  { h: ["עוד סיבה להגיע להוד השרון", "One more reason to come to Hod HaSharon"], p: ["חיזוק מעמדה של העיר כמי שנותנת שירות גם לתושבי הערים השכנות.", "A stronger standing for the city as one that serves its neighbors' residents too."] },
];

/** Why a medical center here matters: the office's own words, laid out as a statement and five numbered rows. */
export default function Value() {
  const t = useT();
  return (
    <section id="value" data-theme-zone="light" aria-labelledby="value-h" className="px-6 py-24 md:px-16 md:py-40">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-24">
        <h2 id="value-h" data-reveal className="t-h2 max-w-[14ch]">{t("זה לא רק עניין של רפואה.", "It is not only about medicine.")}</h2>
        <div className="t-body max-w-[46ch] space-y-5 lg:pt-3">
          <p data-fill className="t-lead">{t("הוד השרון נמצאת בלב אזור מגורים ותיק ומתפתח, שמשרת אוכלוסייה גדולה גם מהערים השכנות.", "Hod HaSharon sits at the heart of an established, growing residential area that serves a large population from the neighboring cities too.")}</p>
          <p>{t("מרכז רפואי חדש בעיר יכול להפוך לכתובת עבור אלפי תושבים שזקוקים לשירותי רפואה, בדיקות וייעוץ מקצועי לאורך כל השנה. המשמעות היא פחות נסיעות מחוץ לאזור, יותר שירותים זמינים קרוב לבית, ותנועה חדשה של אנשי מקצוע, עובדים ועסקים שיגיעו בעקבות הפעילות במקום.",
            "A new medical center in the city can become the address for thousands of residents who need medical services, tests and professional advice all year round. That means fewer trips out of the area, more services close to home, and a new flow of professionals, staff and businesses that follow the activity there.")}</p>
          <p>{t("זו הזדמנות להוסיף להוד השרון מוקד פעילות משמעותי, כזה שמשתלב בחיי היומיום של התושבים ומשפיע גם על סביבת העסקים והשירותים בעיר.",
            "It is a chance to give Hod HaSharon a significant center of activity, one that fits into residents' daily lives and shapes the city's businesses and services as well.")}</p>
        </div>
      </div>

      <div className="mt-24 md:mt-36">
        <h3 className="t-h3 max-w-[24ch]">{t("מה מרכז רפואי חדש יכול להביא לאזור", "What a new medical center can bring to the area")}</h3>
        <ol className="mt-8 border-b border-fg/20 md:mt-12">
          {GAINS.map((g, i) => (
            <li key={g.h[0]} className="gain rule">
              <span aria-hidden className="t-num text-[clamp(1.5rem,3.4vw,3.25rem)] leading-none text-accent" dir="ltr">{String(i + 1).padStart(2, "0")}</span>
              <h4 className="t-h3">{t(g.h)}</h4>
              <p className="t-body col-start-2 mt-2 opacity-80 md:col-start-3 md:mt-0">{t(g.p)}</p>
            </li>
          ))}
        </ol>
        <blockquote className="mt-20 grid gap-6 md:mt-28 md:grid-cols-[7rem_minmax(0,1fr)] md:gap-10">
          <p className="t-kicker md:pt-3">{t("היתרון הגדול", "The big advantage")}</p>
          <p className="t-lead max-w-[34ch]">{t("מרכז רפואי לא משרת רק את מי שגר לידו. הוא מושך אליו אנשים מכל האזור, והפעילות שלו מורגשת גם בסביבה הקרובה.", "A medical center does not serve only the people who live next to it. It draws people from the whole region, and its activity is felt in its surroundings too.")}</p>
        </blockquote>
      </div>
    </section>
  );
}
