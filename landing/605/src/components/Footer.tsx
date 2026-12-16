"use client";
import Image from "next/image";
import { OFFICE, PARTNERS, bookLink } from "@/lib/data";
import { useLang, useT } from "@/lib/i18n";

const Tel = ({ n }: { n: string }) => <a dir="ltr" className="link inline-block py-1 tabular-nums" href={`tel:${n}`}>{n}</a>;

export default function Footer() {
  const t = useT(), lang = useLang(), home = lang === "he" ? "/" : "/en/";
  return (
    <footer data-theme-zone="dark" className="px-6 pb-28 md:px-16">
      <div className="grid gap-x-10 gap-y-12 border-t border-fg/30 pt-10 text-lg sm:grid-cols-2 lg:grid-cols-4">
        {PARTNERS.map((p) => (
          <div key={p.logo}>
            <span className="inline-flex h-20 items-center overflow-hidden rounded-md bg-white"><Image src={p.logo} width={p.w} height={p.h} alt="" className={"h-full w-auto" + (p.logo.includes("uptown") ? " p-2" : "")} /></span>
            <p className="mt-4">{t(p.org)}</p>
          </div>
        ))}
        <div>
          <a href={home} className="inline-flex h-20 items-center text-3xl leading-none">{t(OFFICE.name)}</a>
          <p className="mt-4"><Tel n={OFFICE.tel} /></p>
          <ul className="mt-2 grid gap-1">
            <li><a className="link inline-block py-1" dir="ltr" href={`mailto:${OFFICE.email}`}>{OFFICE.email}</a></li>
            <li><a className="link inline-block py-1" href={bookLink(lang)}>{t("קביעת שיחה עם ישראל בן יהודה", "Book a call with Israel Ben-Yehuda")}</a></li>
            <li><a className="link inline-block py-1" href={home}>{t("לאתר אפיק הנחל", "Afik Hanahal website")}</a></li>
            <li><a className="link inline-block py-1" href="/accessibility">{t("הצהרת נגישות", "Accessibility statement")}</a></li>
          </ul>
        </div>
      </div>
      <p className="mt-12 max-w-[90ch] text-base leading-relaxed opacity-80">{t(
        "ההדמיות, התמונות בשעת שקיעה, התוכניות והמודל הם להמחשה בלבד. הכול בכפוף להיתר בנייה ואישור המועצה. מחיר הבנייה אינו סופי ועלול להשתנות בהתאם למכרז קבלנים, ומחיר הקרקע כפוף לשובר מנהל מקרקעי ישראל. שווי השוק הוא הערכה מתוך מצגת הפרויקט ואינו הבטחה.",
        "The renderings, sunset images, plans and 3D model are for illustration only. Everything is subject to a building permit and council approval. The construction price is not final and may change with the contractors' tender, and the land price is subject to the Israel Land Authority payment voucher. Market value is an estimate from the project presentation and is not a promise.")}</p>
    </footer>
  );
}
