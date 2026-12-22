"use client";
import WeightTitle from "./WeightTitle";
import { FAQ } from "@/lib/faq";
import { useT } from "@/lib/i18n";

/** The same questions are given to search engines as FAQPage (Document.tsx). */
export default function Faq() {
  const t = useT();
  return (
    <section id="faq" data-theme-zone="light" aria-labelledby="faq-h" className="px-6 pb-6 pt-12 md:px-16 md:pb-16 md:pt-28">
      <div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-24">
        <WeightTitle id="faq-h" className="t-h2 max-w-[10ch]" lines={t("שאלות ותשובות", "Questions and answers")} />
        <div className="border-b border-fg/20">
          {FAQ.map((f) => (
            <details key={f.q[0]} className="faq rule">
              <summary className="flex items-center justify-between gap-6 py-6"><h3 className="t-h3">{t(f.q)}</h3><span aria-hidden className="plus text-3xl leading-none">+</span></summary>
              <p className="t-body max-w-[60ch] pb-7 opacity-85">{t(f.a)}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
