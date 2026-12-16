"use client";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import BuildingSequence, { type Turn } from "./BuildingSequence";
import { OFFICE, bookLink, waLink } from "@/lib/data";
import { useLang, useT } from "@/lib/i18n";
import { submitLead } from "@/lib/lead";

export default function Contact() {
  const t = useT(), lang = useLang();
  const root = useRef<HTMLElement>(null);
  const [turn] = useState<Turn>(() => ({ current: 0.4 }));
  const [unit, setUnit] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent" | "error">("idle");
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const on = (e: Event) => setUnit((e as CustomEvent<string>).detail);
    window.addEventListener("pick-unit", on);
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      ScrollTrigger.create({ trigger: root.current, start: "top bottom", end: "bottom bottom", onUpdate: (s) => { turn.current = 0.4 + s.progress * 0.5; turn.draw?.(); } });
    });
    return () => { window.removeEventListener("pick-unit", on); mm.revert(); };
  }, [turn]);
  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setState("busy");
    try { await submitLead({ name: d.name, phone: d.phone, email: d.email, unit: d.unit }, lang); setState("sent"); } catch { setState("error"); }
  }
  return (
    <section ref={root} id="contact" data-theme-zone="dark" className="relative overflow-hidden px-6 pb-24 pt-32 md:px-16 md:pb-36">
      <div className="grid gap-14 lg:grid-cols-[1.3fr_1fr] lg:gap-20">
        <div className="relative">
          <h2 className="relative text-[clamp(3rem,9vw,9rem)] leading-none"><span className="underline decoration-accent decoration-2 underline-offset-[.16em]">{t("דברו איתנו", "Talk to us")}</span></h2>
          <p data-fill className="relative mt-6 max-w-[28ch] text-xl md:text-2xl">{t("מעוניינים לשמוע פרטים נוספים על המגרש בחבצלת השרון? השאירו פרטים ונחזור אליכם.", "Would you like to hear more about the plot in Havatzelet HaSharon? Leave your details and we will get back to you.")}</p>
          <ul className="mt-8 max-w-xl border-t border-fg/30 text-lg">
            {[
              { href: bookLink(lang), k: t("קביעת שיחה עם ישראל בן יהודה", "Book a call with Israel Ben-Yehuda"), v: t("בחירת יום ושעה ביומן", "Pick a day and time") },
              { href: waLink(lang), k: t("וואטסאפ", "WhatsApp"), v: "055-981-1814", out: true },
              { href: `mailto:${OFFICE.email}?subject=${encodeURIComponent(t("מגרש 605, חבצלת השרון", "Plot 605, Havatzelet HaSharon"))}`, k: t("שליחת מייל", "Send an email"), v: OFFICE.email },
            ].map((x) => (
              <li key={x.k} className="border-b border-fg/30"><a href={x.href} {...(x.out ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="way flex flex-wrap items-baseline justify-between gap-x-6 py-4"><span className="text-xl">{x.k}</span><bdi className="opacity-80">{x.v}</bdi></a></li>
            ))}
          </ul>
          <BuildingSequence turn={turn} className="mt-6 w-full max-w-none -rotate-6" />
        </div>
        <form onSubmit={send} className="lg:pt-[clamp(3rem,9vw,9rem)]">
          <h3 className="pb-2 text-2xl">{t("השארת פרטים", "Leave your details")}</h3>
          <Field name="name" label={t("שם מלא", "Full name")} autoComplete="name" />
          <Field name="phone" label={t("טלפון", "Phone")} type="tel" autoComplete="tel" pattern="[0-9+\-\s\(\)]{9,}" title={t("מספר טלפון, לפחות 9 ספרות", "Phone number, at least 9 digits")} ltr />
          <Field name="email" label={t("אימייל (לא חובה)", "Email (optional)")} type="email" autoComplete="email" ltr required={false} />
          <label className="block border-b border-fg/50 py-3 focus-within:border-fg">
            <span className="text-base opacity-80">{t("דירה שמעניינת אותי (לא חובה)", "Apartment I am interested in (optional)")}</span>
            <input name="unit" value={unit} onChange={(e) => setUnit(e.target.value)} className="field" />
          </label>
          <button disabled={state === "busy"} data-magnetic className="btn mt-8">{state === "busy" ? t("שולח…", "Sending…") : t("שליחת פרטים", "Send details")}</button>
          <div role="status" className="mt-5 min-h-14 text-lg">
            {state === "idle" && <span className="text-base opacity-80">{t("הפרטים נשמרים אצלנו בלבד ומשמשים לחזרה אליכם.", "Your details stay with us and are used only to get back to you.")}</span>}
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
    <label className="block border-b border-fg/50 py-3 focus-within:border-fg">
      <span className="text-base opacity-80">{label}</span>
      <input {...p} required={required} dir={ltr ? "ltr" : undefined} className={"field " + (ltr ? "text-end" : "")} />
    </label>
  );
}
