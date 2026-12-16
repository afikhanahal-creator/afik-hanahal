"use client";
import { OFFICE, bookLink } from "@/lib/data";
import { useLang, useT } from "@/lib/i18n";

export default function Footer() {
  const t = useT(), lang = useLang(), home = lang === "he" ? "/" : "/en/";
  return (
    <footer data-theme-zone="dark" className="px-6 pb-24 md:px-16 md:pb-28">
      <div className="flex flex-col gap-6 border-t border-fg/30 pt-8 text-lg md:flex-row md:items-center md:justify-between md:gap-10">
        <a href={home} className="self-start text-3xl leading-none md:self-auto">{t(OFFICE.name)}</a>
        <ul className="grid justify-items-start gap-1 md:flex md:flex-wrap md:justify-end md:gap-x-8">
          <li><a className="link inline-block py-1 tabular-nums" dir="ltr" href={`tel:${OFFICE.tel}`}>{OFFICE.tel}</a></li>
          <li><a className="link inline-block py-1" dir="ltr" href={`mailto:${OFFICE.email}`}>{OFFICE.email}</a></li>
          <li><a className="link inline-block py-1" href={bookLink(lang)}>{t("קביעת שיחה עם ישראל בן יהודה", "Book a call with Israel Ben-Yehuda")}</a></li>
          <li><a className="link inline-block py-1" href={home}>{t("לאתר אפיק הנחל", "Afik Hanahal website")}</a></li>
          <li><a className="link inline-block py-1" href="/accessibility">{t("הצהרת נגישות", "Accessibility statement")}</a></li>
        </ul>
      </div>
      <p className="mt-6 max-w-[110ch] text-base leading-relaxed opacity-80">{t(
        "ההדמיות, התמונות בשעת שקיעה, התוכניות והמודל הם להמחשה בלבד. הכול בכפוף להיתר בנייה ואישור המועצה. מחיר הבנייה אינו סופי ועלול להשתנות בהתאם למכרז קבלנים, ומחיר הקרקע כפוף לשובר מנהל מקרקעי ישראל. שווי השוק הוא הערכה מתוך מצגת הפרויקט ואינו הבטחה.",
        "The renderings, sunset images, plans and 3D model are for illustration only. Everything is subject to a building permit and council approval. The construction price is not final and may change with the contractors' tender, and the land price is subject to the Israel Land Authority payment voucher. Market value is an estimate from the project presentation and is not a promise.")}</p>
    </footer>
  );
}
