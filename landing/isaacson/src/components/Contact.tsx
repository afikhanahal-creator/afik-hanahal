"use client";
import WeightTitle from "./WeightTitle";
import Pic from "./Pic";
import { useEffect, useRef, useState } from "react";
import { asset } from "@/lib/asset";
import { OFFICE, bookLink, waLink } from "@/lib/data";
import { useLang, useT } from "@/lib/i18n";
import { submitLead } from "@/lib/lead";

export default function Contact() {
  const t = useT(), lang = useLang();
  const [state, setState] = useState<"idle" | "busy" | "sent" | "error">("idle");
  // here WhatsApp has a button of its own, so on a phone the floating one steps aside and leaves the words clear
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => document.documentElement.toggleAttribute("data-at-contact", e.isIntersecting || e.boundingClientRect.top < 0), { rootMargin: "0px 0px -45% 0px" });
    io.observe(root.current!);
    return () => { io.disconnect(); document.documentElement.removeAttribute("data-at-contact"); };
  }, []);
  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setState("busy");
    try { await submitLead({ name: d.name, phone: d.phone, email: d.email, note: d.note }, lang); setState("sent"); } catch { setState("error"); }
  }
  return (
    <section id="contact" ref={root} data-theme-zone="dark" className="relative isolate scroll-mt-0 overflow-hidden px-5 pb-10 md:px-16 md:pb-16 md:pt-[56svh]">
      {/* on a phone the tower stands alone, whole, and the words begin under it */}
      <div aria-hidden className="dusk"><div className="dusk-pic"><Pic wide src="/media/tower-night.webp" alt="" fill sizes="(min-width:768px) 100vw, 240vw" className="object-cover md:object-[50%_30%]" /></div></div>
      <div className="grid gap-8 md:gap-14 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-end lg:gap-[clamp(3rem,7vw,9rem)] xl:grid-cols-[minmax(0,1fr)_34rem]">
        <div>
          <WeightTitle className="t-h2 relative" lines={t("דברו איתנו", "Talk to us")} />
          <p className="relative mt-3 max-w-[32ch] t-lead opacity-85 max-md:mx-auto max-md:text-center max-md:text-balance md:mt-6 md:max-w-[34ch]">{t("על המרכז הרפואי, על המגרש ועל ההזדמנויות סביבו.", "About the medical center, the plot and the opportunities around it.")}</p>
          <a href={bookLink(lang)} className="meet mt-7 md:mt-10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={asset("/media/israel.webp") + "?v=2"} alt="" width={480} height={480} loading="lazy" />
            <span className="meet-text"><b className="t-h3 block">{t("קביעת שיחה עם ישראל בן יהודה", "Book a call with Israel Ben-Yehuda")}</b><span className="meet-go">{t("בוחרים יום ושעה", "Pick a day and time")}<svg aria-hidden viewBox="0 0 24 24" className="meet-arrow md:hidden" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 12h16M13 5l7 7-7 7" /></svg></span></span>
            <svg aria-hidden viewBox="0 0 24 24" className="meet-arrow max-md:hidden" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M4 12h16M13 5l7 7-7 7" /></svg>
          </a>
          <ul className="ways">
            {[
              { href: `tel:${OFFICE.tel}`, k: t("טלפון", "Call"), v: OFFICE.tel, d: "M6.5 3.5h3l1.5 4.5-2 1.5a12 12 0 0 0 5.500 5.500l1.500-2 4.500 1.500v3a2 2 0 0 1-2 2A16 16 0 0 1 4.500 5.500a2 2 0 0 1 2-2z" },
              { href: waLink(lang), k: t("וואטסאפ", "WhatsApp"), v: t("הודעה למשרד", "Message the office"), out: true, d: "M4 20l1.300-4A8 8 0 1 1 8 18.700z" },
              { href: `mailto:${OFFICE.email}?subject=${encodeURIComponent(t("מרכז רפואי איזקסון, הוד השרון", "Isaacson Medical Center, Hod HaSharon"))}`, k: t("מייל", "Email"), v: OFFICE.email, d: "M3.500 6h17v12.500h-17zM3.500 6.500l8.500 6.500 8.500-6.500" },
            ].map((x) => (
              <li key={x.k}><a href={x.href} {...(x.out ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"><path d={x.d} /></svg>
                <span>{x.k}</span><bdi className="max-lg:sr-only">{x.v}</bdi></a></li>
            ))}
          </ul>
        </div>
        <form onSubmit={send} className="lead-card">
          <h3 className="t-sub max-md:text-center">{t("השאירו פרטים ונחזור אליכם", "Leave your details and we will call you back")}</h3>
          <Field name="name" label={t("שם מלא", "Full name")} autoComplete="name" />
          <Field name="phone" label={t("טלפון", "Phone")} type="tel" autoComplete="tel" pattern="[0-9+\-\s\(\)]{9,}" title={t("מספר טלפון, לפחות 9 ספרות", "Phone number, at least 9 digits")} ltr />
          <details className="more" onInvalidCapture={(e) => { e.currentTarget.open = true; }}>
            <summary><span aria-hidden>+</span>{t("הוספת אימייל או שאלה", "Add an email or a question")}</summary>
          <Field name="email" label={t("אימייל", "Email")} type="email" autoComplete="email" ltr required={false} />
          <label className="line-fx block border-b border-fg/50 pb-2 pt-3 md:pb-3">
            <span className="text-[.9375rem] opacity-80 md:text-base">{t("מה מעניין אתכם?", "What interests you?")}</span>
            <input name="note" className="field" />
          </label>
          </details>
          <button disabled={state === "busy"} data-magnetic className="btn btn-send mt-5 w-full py-[1.15rem] text-lg md:mt-7 lg:py-5 lg:text-xl"><span>{state === "busy" ? t("שולח…", "Sending…") : t("שליחת פרטים", "Send details")}<svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 12h16M13 5l7 7-7 7" /></svg></span></button>
          <div role="status" className="mt-4 text-lg max-md:text-center max-md:text-balance">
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
