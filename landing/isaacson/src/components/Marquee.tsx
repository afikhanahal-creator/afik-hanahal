"use client";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useLang, useT } from "@/lib/i18n";

const SETS = 4;

/** One band of the place and the plan, running across the screen; it speeds up and leans with the scroll. "Stop animations" in the accessibility menu holds it. */
export default function Marquee() {
  const t = useT(), dir = useLang() === "he" ? "rtl" : "ltr";
  const root = useRef<HTMLElement>(null);
  const words = [t("מרכז רפואי", "Medical center"), t("הוד השרון", "Hod HaSharon"), t("ז׳בוטינסקי פינת דרך רמתיים", "Jabotinsky and Derech Ramatayim"), t("רפואה ליד הבית", "Care close to home")];
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.registerPlugin(ScrollTrigger);
    const el = root.current!, tr = el.querySelector<HTMLElement>(".band-track")!;
    let x = 0, boost = 0, on = false;
    const st = ScrollTrigger.create({ onUpdate: (s) => { boost = gsap.utils.clamp(-14, 14, s.getVelocity() / 180); } });
    const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; });
    io.observe(el);
    const tick = () => {
      const r = gsap.ticker.deltaRatio();
      boost *= Math.pow(0.93, r);
      if (!on || document.documentElement.classList.contains("a11y-noanim")) return;
      const w = tr.scrollWidth / SETS || 1;
      x = (((x + (1.1 + Math.abs(boost)) * r * (dir === "rtl" ? 1 : -1)) % w) + w) % w;
      tr.style.transform = `translate3d(${x - w}px,0,0) skewX(${boost * 0.5}deg)`;
      tr.style.setProperty("--spin", `${(x / w) * 720}deg`);
    };
    gsap.ticker.add(tick);
    return () => { gsap.ticker.remove(tick); st.kill(); io.disconnect(); };
  }, [dir]);
  return (
    <section ref={root} data-theme-zone="dark" aria-label={t("המקום", "The place")} className="relative overflow-hidden py-10 md:py-16" dir="ltr">
      <p className="sr-only" dir={dir}>{words.join(", ")}</p>
      <div aria-hidden className="band-track flex w-max">
        {Array.from({ length: SETS }, (_, i) => (
          <div key={i} dir={dir} className="flex shrink-0 items-center whitespace-nowrap text-[clamp(1.875rem,4.6vw,4.25rem)] font-bold leading-none">
            {words.map((w, k) => (<span key={k} className="flex items-center"><span className={k % 2 ? "text-accent" : ""}>{w}</span><Star /></span>))}
          </div>
        ))}
      </div>
    </section>
  );
}
const Star = () => <svg viewBox="-50 -50 100 100" className="star" fill="none" stroke="currentColor" strokeWidth="17" aria-hidden><path d="M0-40V40M-40 0H40" /></svg>;
