"use client";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { loadFrames, readiness, onFrame } from "@/lib/frames";
import { waLink } from "@/lib/data";
import { useLang, useT } from "@/lib/i18n";
import Accessibility from "./Accessibility";
import Cursor from "./Cursor";
import BuildingSequence, { type Turn } from "./BuildingSequence";

gsap.registerPlugin(ScrollTrigger, SplitText);

/** Smooth scroll, light/dark switching, text reveals, parallax, progress dot and the loader. */
export default function Shell({ children }: { children: React.ReactNode }) {
  const dot = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const root = document.documentElement;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let lenis: Lenis | undefined;
    const raf = (t: number) => { if (!lenis) return; lenis.options.lerp = root.classList.contains("a11y-noanim") ? 1 : 0.12; lenis.raf(t * 1000); };
    if (!reduce) {
      lenis = new Lenis({ anchors: true, lerp: 0.12 });
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);
    }
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>("[data-theme-zone]").forEach((el) => {
        ScrollTrigger.create({ trigger: el, start: "top 50%", end: "bottom 50%", onToggle: (s) => { if (s.isActive) root.dataset.theme = el.dataset.themeZone; } });
      });
      ScrollTrigger.create({ start: 0, end: "max", onUpdate: (s) => { if (dot.current) dot.current.style.transform = `translateY(${s.progress * 72}px)`; } });
      if (reduce) return;
      gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((el) => {
        SplitText.create(el, {
          type: "lines", mask: "lines", autoSplit: true, aria: "none", linesClass: "reveal-line",
          onSplit: (s) => gsap.from(s.lines, { yPercent: 105, duration: 0.9, ease: "power3.out", stagger: 0.08, scrollTrigger: { trigger: el, start: "top 88%", once: true } }),
        });
      });
      // words fill in as they are read
      gsap.utils.toArray<HTMLElement>("[data-fill]").forEach((el) => {
        SplitText.create(el, { type: "words", aria: "none", onSplit: (s) => gsap.from(s.words, { opacity: 0.15, ease: "none", stagger: 0.12, duration: 0.3, scrollTrigger: { trigger: el, start: "top 85%", end: "bottom 45%", scrub: true } }) });
      });
      gsap.utils.toArray<HTMLElement>("[data-slash]").forEach((el) => gsap.from(el, { xPercent: 150, rotate: 60, opacity: 0, duration: 0.9, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 90%", once: true } }));
      gsap.utils.toArray<HTMLElement>("[data-parallax]").forEach((el) => gsap.fromTo(el, { yPercent: -6 }, { yPercent: 6, ease: "none", scrollTrigger: { trigger: el.parentElement, start: "top bottom", end: "bottom top", scrub: true } }));
    });
    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener("load", refresh);
    return () => { ctx.revert(); gsap.ticker.remove(raf); lenis?.destroy(); window.removeEventListener("load", refresh); };
  }, []);
  return (
    <>
      <Loader />
      {children}
      <WhatsApp />
      <Accessibility />
      <Cursor />
      <div aria-hidden className="fixed bottom-28 left-12 z-30 hidden h-20 w-2 md:block"><span ref={dot} className="block size-2 rounded-full bg-fg" /></div>
    </>
  );
}

function WhatsApp() {
  const t = useT(), lang = useLang();
  return (
    <a href={waLink(lang)} target="_blank" rel="noopener noreferrer" data-magnetic aria-label={t("וואטסאפ לאפיק הנחל", "WhatsApp Afik Hanahal")} className="fixed bottom-4 right-4 z-30 grid size-14 place-items-center rounded-full bg-[#25D366] text-white shadow-[0_4px_18px_#0005] md:bottom-6 md:right-6">
      <svg viewBox="0 0 24 24" className="size-8" fill="currentColor" aria-hidden><path d="M17.5 14.4c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.2-.2.3-.8 1-.9 1.1-.2.2-.3.2-.6.1-.3-.2-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.5-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5C10 8.900 9.400 7.400 9.200 6.800c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.500s1.100 2.900 1.200 3.100c.1.2 2.100 3.200 5.100 4.500.7.3 1.300.5 1.700.6.7.2 1.400.2 1.900.1.6-.1 1.800-.7 2-1.400.2-.7.2-1.300.2-1.400-.1-.2-.3-.2-.7-.3M12 21.800c-1.800 0-3.500-.5-5-1.400l-.4-.2-3.700 1 1-3.600-.2-.4a9.800 9.800 0 1 1 8.300 4.600M20.500 3.500A11.800 11.800 0 0 0 1.900 17.700L.2 24l6.500-1.700A11.800 11.800 0 0 0 20.500 3.500"/></svg>
    </a>
  );
}

function Loader() {
  const t = useT();
  const [pct, setPct] = useState(0);
  const [state, setState] = useState<"on" | "fade" | "gone">("on");
  const [turn] = useState<Turn>(() => ({ current: 0 }));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      setState("fade");
      window.dispatchEvent(new Event("page-open"));
      timer = setTimeout(() => setState("gone"), 1100);
    };
    const upd = () => {
      const p = readiness();
      turn.current = p * 0.25;
      turn.draw?.();
      setPct(Math.round(p * 100));
      if (p >= 1) finish();
    };
    loadFrames();
    const off = onFrame(upd), max = setTimeout(finish, 5000);
    upd();
    return () => { off(); clearTimeout(max); clearTimeout(timer); };
  }, [turn]);
  if (state === "gone") return null;
  return (
    <div className="loader fixed inset-0 z-50 grid place-items-center bg-navy text-ice" data-out={state === "fade"}>
      <div className="flex flex-col items-center">
        <BuildingSequence turn={turn} className="w-64" />
        <p className="mt-2 text-lg">{t("בונים את מגרש 605", "Building Plot 605")}</p>
        <p className="mt-1 tabular-nums opacity-70" dir="ltr">{pct}%</p>
      </div>
    </div>
  );
}
