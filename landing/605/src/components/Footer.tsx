"use client";
import { asset } from "@/lib/asset";
import { OFFICE } from "@/lib/data";
import { useLang, useT } from "@/lib/i18n";

export default function Footer() {
  const t = useT(), lang = useLang(), home = lang === "he" ? "/" : "/en/";
  return (
    <footer data-theme-zone="dark" className="px-6 pb-24 md:px-16 md:pb-28">
      <div className="grid grid-cols-[1fr_auto] items-start justify-items-start gap-x-6 gap-y-2 border-t border-fg/30 pt-8 lg:grid-cols-[auto_minmax(0,1fr)_auto_auto] lg:gap-x-14">
        <a href={home} aria-label={t("לאתר אפיק הנחל", "Afik Hanahal website")} className="way line-fx block py-1 text-3xl leading-tight">{t(OFFICE.name)}</a>
        <p className="text-base leading-relaxed opacity-80 max-lg:order-4 max-lg:col-span-2 max-lg:mt-5 lg:max-w-[100ch]">{t(
        "שיווק: אפיק הנחל, ישראל בן יהודה, רישיון תיווך 005539. ההדמיות, התמונות בשעת שקיעה, התוכניות והמודל הם להמחשה בלבד. הכול בכפוף להיתר בנייה ואישור המועצה. מחיר הבנייה אינו סופי ועלול להשתנות בהתאם למכרז קבלנים, ומחיר הקרקע כפוף לשובר מנהל מקרקעי ישראל. שווי השוק הוא הערכה מתוך מצגת הפרויקט ואינו הבטחה.",
        "Marketing: Afik Hanahal, Israel Ben-Yehuda, Israeli broker's licence 005539. The renderings, sunset images, plans and 3D model are for illustration only. Everything is subject to a building permit and council approval. The construction price is not final and may change with the contractors' tender, and the land price is subject to the Israel Land Authority payment voucher. Market value is an estimate from the project presentation and is not a promise.")}</p>
        <a className="link inline-block py-1 text-lg max-lg:order-3 lg:py-2" href="/accessibility">{t("הצהרת נגישות", "Accessibility statement")}</a>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <a href={home} aria-hidden tabIndex={-1} className="max-lg:order-2 max-lg:row-span-2"><img src={asset("/media/logo-afik-white.webp")} alt="" width={513} height={474} loading="lazy" className="h-auto w-[5.25rem] lg:w-32" /></a>
      </div>
    </footer>
  );
}
