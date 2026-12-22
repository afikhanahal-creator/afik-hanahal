"use client";
import WeightTitle from "./WeightTitle";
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
    <section id="value" data-theme-zone="light" aria-labelledby="value-h" className="px-6 pb-16 pt-20 md:px-16 md:pb-28 md:pt-32">
      {/* a computer: the claim stays on the side while the five gains are read; a phone: one after the other */}
      <div className="grid gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] lg:gap-[clamp(4rem,8vw,10rem)]">
        <div className="lg:sticky lg:top-32 lg:self-start">
          <WeightTitle id="value-h" className="t-h2 max-w-[14ch]" lines={t("זה לא רק עניין של רפואה.", "It is not only about medicine.")} />
          <div className="t-body mt-8 max-w-[44ch] space-y-5 max-md:mx-auto max-md:text-balance max-md:text-center lg:mt-10">
            <p data-fill className="t-lead">{t("הוד השרון נמצאת בלב אזור מגורים ותיק ומתפתח, שמשרת אוכלוסייה גדולה גם מהערים השכנות.", "Hod HaSharon sits at the heart of an established, growing residential area that serves a large population from the neighboring cities too.")}</p>
            <p className="opacity-85">{t("מרכז רפואי חדש בעיר יכול להפוך לכתובת עבור אלפי תושבים שזקוקים לשירותי רפואה, בדיקות וייעוץ מקצועי לאורך כל השנה.", "A new medical center in the city can become the address for thousands of residents who need medical services, tests and professional advice all year round.")}</p>
          </div>
        </div>
        <div>
          <h3 className="t-sub max-w-[22ch] max-md:mx-auto max-md:text-center lg:max-w-none">{t("מה מרכז רפואי חדש יכול להביא לאזור", "What a new medical center can bring to the area")}</h3>
          <ol className="mt-8 border-b border-fg/20 lg:mt-9">
            {GAINS.map((g) => (
              <li key={g.h[0]} className="gain rule max-md:text-center">
                <h4 className="t-h3">{t(g.h)}</h4>
                <p className="t-body opacity-80">{t(g.p)}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
