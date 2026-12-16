"use client";
import { OFFICE } from "@/lib/data";
import { useLang, useT } from "@/lib/i18n";

export default function Footer() {
  const t = useT(), lang = useLang(), home = lang === "he" ? "/" : "/en/";
  return (
    <footer data-theme-zone="dark" className="px-6 pb-24 md:px-16 md:pb-28">
      <div className="grid justify-items-start gap-5 border-t border-fg/30 pt-8 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:items-start lg:gap-14">
        <a href={home} aria-label={t("לאתר אפיק הנחל", "Afik Hanahal website")} className="way line-fx block py-1 text-3xl leading-tight">{t(OFFICE.name)}</a>
        <p className="text-base leading-relaxed opacity-80 max-lg:order-3 lg:max-w-[100ch]">{t(
        "ההדמיות, התמונות בשעת שקיעה, התוכניות והמודל הם להמחשה בלבד. הכול בכפוף להיתר בנייה ואישור המועצה. מחיר הבנייה אינו סופי ועלול להשתנות בהתאם למכרז קבלנים, ומחיר הקרקע כפוף לשובר מנהל מקרקעי ישראל. שווי השוק הוא הערכה מתוך מצגת הפרויקט ואינו הבטחה.",
        "The renderings, sunset images, plans and 3D model are for illustration only. Everything is subject to a building permit and council approval. The construction price is not final and may change with the contractors' tender, and the land price is subject to the Israel Land Authority payment voucher. Market value is an estimate from the project presentation and is not a promise.")}</p>
        <a className="link inline-block py-1 text-lg lg:py-2" href="/accessibility">{t("הצהרת נגישות", "Accessibility statement")}</a>
      </div>
    </footer>
  );
}
