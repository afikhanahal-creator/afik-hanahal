"use client";
import Image from "next/image";
import Pic from "./Pic";
import { useState } from "react";
import { PLANS, TYPES, marketGap, nis, type Cost } from "@/lib/data";
import { useLang, useT, type Txt } from "@/lib/i18n";
import PlanZoom from "./PlanZoom";
import Solo from "./Solo";
import { Label } from "./ui";

const STAGES: Txt[] = [["תשלום ראשון", "First payment"], ["השלמה ל־50%", "Up to 50%"], ["השלמה ל־100%", "Up to 100%"]];

export default function Types() {
  const t = useT(), lang = useLang();
  const [plan, setPlan] = useState(1), [big, setBig] = useState(false);
  const p = PLANS[plan];
  return (
    <section id="types" data-theme-zone="light" className="relative isolate px-6 py-24 md:px-16 md:py-36">
      <div aria-hidden className="types-bg"><Pic wide src="/media/hood-south.webp" alt="" fill sizes="(min-width:768px) 100vw, 170vw" className="object-cover" /></div>
      <div className="relative md:min-h-[min(52vw,46rem)]">
      <Label>{t("דירות ועלויות", "Apartments and costs")}</Label>
      <h2 data-reveal className="mt-4 max-w-[16ch] text-[clamp(2.5rem,6vw,6rem)] leading-[1.08]">{t("מ־3 חדרים ועד פנטהאוז", "From 3 rooms to a penthouse")}</h2>
      <Solo className="max-md:mx-auto max-md:mt-6 max-md:w-[min(88vw,26rem)] md:absolute md:bottom-0 md:end-[7%] md:w-[min(48vw,46rem)]" />
      </div>
      <div className="relative mt-6 border-t border-fg/30">
        {TYPES.map((x) => (
          <details key={x.id} name="types" className="type border-b border-fg/30">
            <summary className="line-fx grid cursor-pointer grid-cols-[1fr_auto] items-baseline gap-x-6 gap-y-1 py-5 md:grid-cols-[1.4fr_1.4fr_1fr_auto]">
              <h3 className="text-2xl md:text-4xl">{t(x.name)}</h3>
              <p className="order-3 col-span-2 text-lg md:order-none md:col-span-1">{x.sizes.map((s) => <span key={s[0]} className="block">{t(s)}</span>)}</p>
              <p className="order-4 text-lg tabular-nums md:order-none">{x.cost ? nis(x.cost.total, lang) : t("מחיר לפי פנייה", "Price on request")}</p>
              <span aria-hidden className="plus text-3xl leading-none">+</span>
            </summary>
            {x.cost ? (
              <div className="grid gap-8 pb-8 pt-2 md:grid-cols-2 md:gap-16">
                <Rows main={2} after={<Gap cost={x.cost} />} note={marketGap(x.cost) && t("ההשוואה מבוססת על שווי שוק מוערך ואינה מהווה התחייבות למחיר מימוש.", "The comparison is based on an estimated market value and is not a commitment to a sale price.")} title={t("עלות משוערת", "Estimated cost")} rows={[[t("קרקע", "Land"), x.cost.land], [t("בנייה וכלליות", "Construction and general"), x.cost.build], [t("סך הכול", "Total"), x.cost.total], [t("שווי שוק מוערך", "Estimated market value"), x.cost.market]]} />
                <Rows title={t("תשלומי הקרקע", "Land payments")} rows={STAGES.map((s, i) => [t(s), x.cost!.stages[i]])} />
              </div>
            ) : <p className="pb-8 text-lg">{t("עוד אין אומדן עלות לדירה הזו.", "There is no cost estimate for this apartment yet.")} <a className="link" href="#contact">{t("השאירו פרטים ונחזור עם תשובה", "Leave your details and we will get back to you")}</a></p>}
          </details>
        ))}
      </div>
      <p className="mt-5 max-w-[70ch] text-base">{t("מחיר הבנייה אינו סופי ועלול להשתנות בהתאם למכרז קבלנים. מחיר הקרקע בכפוף לשובר מנהל מקרקעי ישראל. שווי השוק הוא הערכה מתוך מצגת הפרויקט.", "The construction price is not final and may change with the contractors' tender. The land price is subject to the Israel Land Authority payment voucher. Market value is an estimate from the project presentation.")}</p>

      <div className="mt-24 grid gap-8 md:mt-36 md:grid-cols-[1fr_1.5fr] md:gap-16">
        <div>
          <h3 className="text-[clamp(2rem,4vw,3.75rem)] leading-tight">{t("תוכניות הקומות", "Floor plans")}</h3>
          <div className="mt-8 flex flex-wrap gap-2 md:flex-col md:items-start" role="group" aria-label={t("בחירת קומה", "Choose a floor")}>
            {PLANS.map((x, i) => <button key={x.src} type="button" aria-pressed={i === plan} onClick={() => setPlan(i)} className="chip">{t(x.name)}</button>)}
          </div>
          <dl aria-live="polite" className="mt-10 text-lg">{p.rows.map(([k, v]) => <div key={k[0]} className="flex justify-between gap-6 border-t border-fg/20 py-2"><dt>{t(k)}</dt><dd className="text-end">{t(v)}</dd></div>)}</dl>
        </div>
        <figure>
          <button type="button" onClick={() => setBig(true)} aria-label={t(`הגדלת התוכנית: ${p.name[0]}`, `Enlarge the plan: ${p.name[1]}`)} className="plan-open relative block aspect-square w-full md:aspect-[5/4] cursor-zoom-in bg-white">
            <Image key={p.src} src={p.src} fill sizes="(min-width:768px) 55vw, 95vw" alt={t(`תוכנית אדריכלית, ${p.name[0]}`, `Architectural plan, ${p.name[1]}`)} className="object-contain p-4 max-md:pb-16 md:p-8" />
            <span aria-hidden className="plan-tag"><svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" /></svg>{t("הגדלה", "Enlarge")}</span>
          </button>
          {big && <PlanZoom plan={plan} setPlan={setPlan} onClose={() => setBig(false)} />}
          <figcaption className="mt-3">{t("תוכנית עקרונית להמחשה בלבד. הכול בכפוף להיתר בנייה ואישור המועצה.", "Schematic plan, for illustration only. Everything is subject to a building permit and council approval.")}</figcaption>
        </figure>
      </div>
    </section>
  );
}
/** The gap between the estimated total and the estimated market value: one quiet line under the figures it comes from. */
function Gap({ cost }: { cost: Cost }) {
  const t = useT(), g = marketGap(cost);
  if (!g) return null;
  return (
    <div className="gap-row">
      <dt><svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 17l6-6 4 4 8-9M15 6h6v6" /></svg>{t("פער מול שווי שוק מוערך", "Below estimated value")}</dt>
      <dd><b><bdi dir="ltr">₪{g.sum.toLocaleString("en-US")}</bdi></b><span>{t(`כ־${g.pct}%`, `~${g.pct}%`)}</span></dd>
    </div>
  );
}
function Rows({ title, rows, main, after, note }: { title: string; rows: (string | number)[][]; main?: number; after?: React.ReactNode; note?: string | null }) {
  const lang = useLang();
  return (
    <div>
      <h4 className="mb-2 text-lg">{title}</h4>
      <dl>{rows.map(([k, v], i) => <div key={k} className={"flex items-baseline justify-between border-t border-fg/20 py-2 " + (i === main ? "strong text-[1.375rem]" : "text-lg")}><dt>{k}</dt><dd className="tabular-nums">{nis(v as number, lang)}</dd></div>)}{after}</dl>
      {note && <p className="mt-2 text-sm opacity-80">{note}</p>}
    </div>
  );
}
