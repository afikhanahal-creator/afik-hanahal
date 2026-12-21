"use client";
import Pic from "./Pic";
import { useState } from "react";
import { OFFICE, bookLink, waLink } from "@/lib/data";
import { useLang, useT } from "@/lib/i18n";
import { submitLead } from "@/lib/lead";

export default function Contact() {
  const t = useT(), lang = useLang();
  const [state, setState] = useState<"idle" | "busy" | "sent" | "error">("idle");
  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setState("busy");
    try { await submitLead({ name: d.name, phone: d.phone, email: d.email, note: d.note }, lang); setState("sent"); } catch { setState("error"); }
  }
  return (
    <section id="contact" data-theme-zone="dark" className="relative isolate scroll-mt-12 overflow-hidden px-6 pb-10 pt-[50svh] md:px-16 md:pb-16 md:pt-[62svh]">
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[62svh] overflow-hidden md:h-[78svh]">
        <div data-parallax className="absolute inset-x-0 -inset-y-[8%]"><Pic wide src="/media/tower-night.webp" alt="" fill sizes="(min-width:768px) 100vw, 170vw" className="object-cover object-[50%_30%]" /></div>
        <div className="absolute inset-0 bg-[linear-gradient(to_bottom,#0f1c22_0%,#0f1c2200_22%,#0f1c2200_45%,#0f1c22_100%)]" />
      </div>
      <div className="grid gap-10 md:gap-14 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_34rem] lg:gap-[clamp(3rem,7vw,9rem)]">
        <div className="flex flex-col justify-between">
          <div>
          <h2 className="t-h2 relative max-md:text-center"><span className="underline decoration-accent decoration-2 underline-offset-[.16em]">{t("דברו איתנו", "Talk to us")}</span></h2>
          <p data-fill className="relative mt-5 max-w-[32ch] max-md:mx-auto max-md:text-center max-md:text-balance text-[1.0625rem] leading-relaxed md:mt-8 md:max-w-[28ch] md:text-[clamp(1.5rem,1.9vw,2.1rem)] md:leading-snug">{t("רוצים לשמוע עוד על המרכז הרפואי, על המגרש או על ההזדמנויות סביבו? השאירו פרטים ונחזור אליכם.", "Would you like to hear more about the medical center, the plot or the opportunities around it? Leave your details and we will get back to you.")}</p>
          </div>
          <ul className="mt-6 border-t border-fg/30 text-[.9375rem] md:mt-8 md:text-lg xl:mt-14 xl:grid xl:grid-cols-[1.45fr_1fr] xl:gap-x-12 xl:border-t-0">
            {[
              { href: bookLink(lang), k: t("קביעת שיחה עם ישראל בן יהודה", "Book a call with Israel Ben-Yehuda"), v: t("בחירת מועד", "Pick a time") },
              { href: `tel:${OFFICE.tel}`, k: t("שיחת טלפון", "Phone call"), v: OFFICE.tel },
              { href: waLink(lang), k: t("וואטסאפ", "WhatsApp"), v: t("הודעה ישר למשרד", "Message the office"), out: true },
              { href: `mailto:${OFFICE.email}?subject=${encodeURIComponent(t("מרכז רפואי איזקסון, הוד השרון", "Isaacson Medical Center, Hod HaSharon"))}`, k: t("שליחת מייל", "Send an email"), v: OFFICE.email },
            ].map((x) => (
              <li key={x.k} className="border-b border-fg/30"><a href={x.href} {...(x.out ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="way line-fx flex flex-wrap items-baseline justify-between gap-x-6 py-3.5 md:py-4 xl:flex-col xl:items-start xl:gap-1 xl:py-5"><span className="text-[1.0625rem] md:text-xl 2xl:text-2xl">{x.k}</span><bdi className="opacity-80">{x.v}</bdi></a></li>
            ))}
          </ul>
        </div>
        <form onSubmit={send} className="lead-card">
          <h3 className="max-md:pb-4 max-md:text-center max-md:text-[clamp(2.375rem,8vw,8.5rem)] max-md:leading-none md:pb-2 md:text-2xl lg:text-3xl"><span className="max-md:underline decoration-accent decoration-2 underline-offset-[.16em]">{t("השארת פרטים", "Leave your details")}</span></h3>
          <Field name="name" label={t("שם מלא", "Full name")} autoComplete="name" />
          <Field name="phone" label={t("טלפון", "Phone")} type="tel" autoComplete="tel" pattern="[0-9+\-\s\(\)]{9,}" title={t("מספר טלפון, לפחות 9 ספרות", "Phone number, at least 9 digits")} ltr />
          <Field name="email" label={t("אימייל (לא חובה)", "Email (optional)")} type="email" autoComplete="email" ltr required={false} />
          <label className="line-fx block border-b border-fg/50 pb-2 pt-3 md:pb-3">
            <span className="text-[.9375rem] opacity-80 md:text-base">{t("מה מעניין אתכם? (לא חובה)", "What interests you? (optional)")}</span>
            <input name="note" className="field" />
          </label>
          <button disabled={state === "busy"} data-magnetic className="btn btn-send mt-6 max-md:mx-auto max-md:block max-md:text-base md:mt-8 lg:w-full lg:py-5 lg:text-xl"><span>{state === "busy" ? t("שולח…", "Sending…") : t("שליחת פרטים", "Send details")}<svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 12h16M13 5l7 7-7 7" /></svg></span></button>
          <div role="status" className="mt-4 max-md:text-center max-md:text-balance min-h-12 md:mt-5 md:min-h-14 text-lg lg:min-h-0">
            {state === "idle" && <span className="text-[.9375rem] opacity-80 md:text-base">{t("הפרטים נשמרים אצלנו בלבד ומשמשים לחזרה אליכם.", "Your details stay with us and are used only to get back to you.")}</span>}
            {state === "sent" && t("קיבלנו את הפרטים ונחזור אליכם.", "We received your details and will get back to you.")}
            {state === "error" && <>
              {t("השליחה נכשלה. אפשר להתקשר אלינו:", "The form could not be sent. You can call us:")} <a className="link" dir="ltr" href={`tel:${OFFICE.tel}`}>{OFFICE.tel}</a>
            </>}
          </div>
        </form>
      </div>
    </section>
  );
}
function Field({ label, ltr, required = true, ...p }: { label: string; ltr?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="line-fx block border-b border-fg/50 pb-2 pt-3 md:pb-3">
      <span className="text-[.9375rem] opacity-80 md:text-base">{label}</span>
      <input {...p} required={required} dir={ltr ? "ltr" : undefined} className={"field " + (ltr ? "text-end" : "")} />
    </label>
  );
}
