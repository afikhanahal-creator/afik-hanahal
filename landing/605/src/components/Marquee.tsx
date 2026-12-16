"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { OFFICE, PARTNERS } from "@/lib/data";
import { useLang, useT } from "@/lib/i18n";
import BuildingSequence from "./BuildingSequence";

const SETS = 4;

/** Two bands running in opposite directions: the logos from the presentation, and the place. They speed up with the scroll. */
export default function Marquee() {
  const t = useT(), dir = useLang() === "he" ? "rtl" : "ltr";
  const root = useRef<HTMLElement>(null), stop = useRef(false);
  const [paused, setPaused] = useState(false);
  const line = t("צפונית לנתניה, קרוב לים", "North of Netanya, close to the sea");
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.registerPlugin(ScrollTrigger);
    const el = root.current!, tracks = [...el.querySelectorAll<HTMLElement>(".band-track")], x = [0, 0];
    let boost = 0, on = false;
    const st = ScrollTrigger.create({ onUpdate: (s) => { boost = gsap.utils.clamp(-14, 14, s.getVelocity() / 180); } });
    const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; });
    io.observe(el);
    const tick = () => {
      const r = gsap.ticker.deltaRatio();
      boost *= Math.pow(0.93, r);
      if (!on || stop.current || document.documentElement.classList.contains("a11y-noanim")) return;
      tracks.forEach((tr, i) => {
        const w = tr.scrollWidth / SETS;
        x[i] = (((x[i] + (1.1 + Math.abs(boost)) * r * (i ? 1 : -1) * (boost < -1 ? -1 : 1)) % w) + w) % w;
        tr.style.transform = `translate3d(${x[i] - w}px,0,0) skewX(${(i ? -1 : 1) * boost * 0.5}deg)`;
        tr.style.setProperty("--spin", `${(x[i] / w) * 720}deg`);
      });
    };
    gsap.ticker.add(tick);
    return () => { gsap.ticker.remove(tick); st.kill(); io.disconnect(); };
  }, []);
  const toggle = () => { stop.current = !paused; setPaused(!paused); };
  return (
    <section ref={root} data-theme-zone="light" aria-label={t("השותפים בפרויקט", "The project partners")} className="relative overflow-hidden py-14 md:py-20" dir="ltr">
      <p className="sr-only" dir={dir}>{PARTNERS.map((p) => t(p.org)).join(", ")}, {t(OFFICE.name)}. {line}</p>
      <div aria-hidden className="band-track flex w-max">
        {Array.from({ length: SETS }, (_, i) => (
          <div key={i} className="flex shrink-0 items-center">
            {PARTNERS.map((p) => (
              <div key={p.logo} className="flex items-center">
                <span className="capsule" style={{ background: p.bg }}><Image src={p.logo} width={p.w} height={p.h} alt="" loading="eager" className="h-full w-auto max-w-none" style={p.inset ? { paddingBlock: p.inset } : undefined} /></span>
                <Star />
              </div>
            ))}
            <span className="capsule gap-3 bg-white text-[#0b0b0f]" dir={dir}><Mark /><span className="whitespace-nowrap text-[clamp(1.2rem,1.7vw,1.6rem)] leading-none">{t(OFFICE.name)}</span></span>
            <Star />
          </div>
        ))}
      </div>
      <div aria-hidden className="band-track mt-8 flex w-max md:mt-12">
        {Array.from({ length: SETS }, (_, i) => (
          <div key={i} dir={dir} className="flex shrink-0 items-center whitespace-nowrap text-[clamp(3rem,9vw,9rem)] leading-none">
            <span className="px-6">{line}</span>
            <BuildingSequence loop className="w-[clamp(9rem,20vw,20rem)]" />
          </div>
        ))}
      </div>
      <button type="button" onClick={toggle} aria-label={paused ? t("הפעלת התנועה", "Play the motion") : t("עצירת התנועה", "Pause the motion")} className="round absolute bottom-3 left-24 bg-bg motion-reduce:hidden md:left-28">
        <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden><path d={paused ? "M7 4v16l13-8z" : "M6 4h4v16H6zM14 4h4v16h-4z"} /></svg>
      </button>
    </section>
  );
}
const Star = () => <svg viewBox="-50 -50 100 100" className="star" fill="none" stroke="currentColor" strokeWidth="17" aria-hidden><path d="M0 0V-42M0 0 40-13M0 0 25 34M0 0-25 34M0 0-40-13" /></svg>;
/** The AH mark, the same lines as /logo-mark-black.svg. */
const Mark = () => <svg viewBox="120 130 684 546" className="h-[52%] w-auto" fill="none" stroke="currentColor" strokeWidth="26" aria-hidden><path d="M344 150 136 656M344 150l208 506M222 496h248M438 150v506M788 150v506M438 400h350" /></svg>;
