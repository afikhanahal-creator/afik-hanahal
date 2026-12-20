"use client";
import { FAQ } from "@/lib/faq";
import { useT } from "@/lib/i18n";
import { Label } from "./ui";

/** The questions people ask before they call, open by click; the same list is the page's FAQPage data. */
export default function Faq() {
  const t = useT();
  return (
    <section id="faq" data-theme-zone="light" className="scroll-mt-12 px-6 py-20 md:px-16 md:py-32">
      <Label>{t("שאלות נפוצות", "FAQ")}</Label>
      <h2 className="mt-4 max-w-[18ch] text-[clamp(2.25rem,5vw,4.75rem)] leading-[1.08]">{t("דירות חדשות בצפון נתניה: מה חשוב לדעת", "New homes in north Netanya: what to know")}</h2>
      <div className="mt-10 max-w-[60rem] divide-y divide-current/15 border-y border-current/15 md:mt-14">
        {FAQ.map((f) => (
          <details key={f.q[1]} className="group py-5 md:py-6">
            <summary className="flex cursor-pointer list-none items-start justify-between gap-6 text-xl leading-snug md:text-2xl [&::-webkit-details-marker]:hidden">
              <h3>{t(f.q)}</h3>
              <span aria-hidden className="mt-1 shrink-0 text-2xl leading-none transition-transform group-open:rotate-45">+</span>
            </summary>
            <p className="mt-4 max-w-[62ch] text-lg leading-relaxed opacity-80 md:text-xl">{t(f.a)}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
