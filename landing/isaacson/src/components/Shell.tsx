"use client";
import { useEffect, useRef } from "react";
import { later } from "@/lib/later";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { waLink } from "@/lib/data";
import { useLang, useT } from "@/lib/i18n";
import Accessibility from "./Accessibility";
import Cursor from "./Cursor";

gsap.registerPlugin(ScrollTrigger, SplitText);

/** Smooth scroll, light/dark switching, text reveals, parallax, progress dot. */
export default function Shell({ children }: { children: React.ReactNode }) {
  const t = useT(), dot = useRef<HTMLSpanElement>(null);
  useEffect(() => later(() => {
    const root = document.documentElement;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let lenis: Lenis | undefined;
    const raf = (t: number) => { if (!lenis) return; lenis.options.lerp = root.classList.contains("a11y-noanim") ? 1 : 0.12; lenis.raf(t * 1000); };
    if (!reduce) {
      // the same scroll for one turn of the wheel in every browser: Firefox may count it in lines, which Lenis reads as half of what Chrome, Edge and Safari move;
      // on a tall screen a turn moves a little more, so it takes as many turns as on a laptop; and a "page" setting or a fast trackpad flick never jumps more than a quarter of the screen in one event
      const wheel = (d: { deltaX: number; deltaY: number; event: WheelEvent | TouchEvent }) => {
        if (d.event.type !== "wheel") return true;
        const e = d.event as WheelEvent, max = innerHeight * 0.25, k = gsap.utils.clamp(1, 1.35, innerHeight / 800) * (e.deltaMode === 1 ? 2 : 1);
        d.deltaY *= k; d.deltaX *= k;
        d.deltaY = gsap.utils.clamp(-max, max, d.deltaY);
        return true;
      };
      lenis = new Lenis({ anchors: true, lerp: 0.12, virtualScroll: wheel });
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);
    }
    const ios: IntersectionObserver[] = [];
    let later = 0; // one refresh after a batch of new triggers, not one each
    const settle = () => { clearTimeout(later); later = window.setTimeout(() => ScrollTrigger.refresh(), 150); };
    const lazy = (sel: string, fn: (el: HTMLElement) => void) => {
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; io.unobserve(e.target); ctx.add(() => fn(e.target as HTMLElement)); settle(); }), { rootMargin: "900px 0px" });
      document.querySelectorAll<HTMLElement>(sel).forEach((el) => io.observe(el));
      ios.push(io);
    };
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>("[data-theme-zone]").forEach((el) => {
        ScrollTrigger.create({ trigger: el, start: "top 50%", end: "bottom 50%", onToggle: (s) => { if (s.isActive) root.dataset.theme = el.dataset.themeZone; } });
      });
      ScrollTrigger.create({ start: 0, end: "max", onUpdate: (s) => { if (dot.current) dot.current.style.transform = `translateY(${s.progress * 72}px)`; } });
      if (reduce) return;
      // each heading and paragraph is split only as it nears the screen: splitting them all on load was a second of blocked main thread on a phone
      lazy("[data-reveal]", (el) => {
        SplitText.create(el, {
          type: "lines", mask: "lines", autoSplit: true, aria: "none", linesClass: "reveal-line",
          onSplit: (s) => gsap.from(s.lines, { yPercent: 105, duration: 0.9, ease: "power3.out", stagger: 0.08, scrollTrigger: { trigger: el, start: "top 88%", once: true } }),
        });
      });
      // words fill in as they are read
      lazy("[data-fill]", (el) => {
        SplitText.create(el, { type: "words", wordDelimiter: " ", aria: "none", onSplit: (s) => gsap.from(s.words, { opacity: 0.72, ease: "none", stagger: 0.12, duration: 0.3, scrollTrigger: { trigger: el, start: "top 85%", end: "bottom 45%", scrub: true } }) });
      });
      gsap.utils.toArray<HTMLElement>("[data-slash]").forEach((el) => gsap.from(el, { xPercent: 150, rotate: 60, opacity: 0, duration: 0.9, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 90%", once: true } }));
      gsap.utils.toArray<HTMLElement>("[data-parallax]").forEach((el) => gsap.fromTo(el, { yPercent: -6 }, { yPercent: 6, ease: "none", scrollTrigger: { trigger: el.parentElement, start: "top bottom", end: "bottom top", scrub: true } }));
    });
    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener("load", refresh);
    return () => { clearTimeout(later); ios.forEach((io) => io.disconnect()); ctx.revert(); gsap.ticker.remove(raf); lenis?.destroy(); window.removeEventListener("load", refresh); };
  }), []);
  return (
    <>
      <a href="#main" className="skip" onClick={(e) => { e.preventDefault(); e.stopPropagation(); document.getElementById("main")!.focus(); }}>{t("דילוג לתוכן הראשי", "Skip to main content")}</a>
      {children}
      <aside aria-label={t("וואטסאפ ונגישות", "WhatsApp and accessibility")}><WhatsApp /><Accessibility /></aside>
      <Cursor />
      <div aria-hidden className="fixed bottom-28 left-12 z-30 hidden h-20 w-2 md:block"><span ref={dot} className="block size-2 rounded-full bg-fg" /></div>
    </>
  );
}

function WhatsApp() {
  const t = useT(), lang = useLang();
  return (
    <a href={waLink(lang)} target="_blank" rel="noopener noreferrer" data-magnetic aria-label={t("וואטסאפ לאפיק הנחל", "WhatsApp Afik Hanahal")} className="wa-fab fixed bottom-4 right-4 z-30 grid size-14 place-items-center rounded-full bg-[#25D366] text-white shadow-[0_4px_18px_#0005] md:bottom-6 md:right-6">
      <svg viewBox="0 0 24 24" className="size-8" fill="currentColor" aria-hidden><path d="M17.5 14.4c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.2-.2.3-.8 1-.9 1.1-.2.2-.3.2-.6.1-.3-.2-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.5-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5C10 8.900 9.400 7.400 9.200 6.800c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.500s1.100 2.900 1.200 3.100c.1.2 2.100 3.200 5.100 4.500.7.3 1.300.5 1.700.6.7.2 1.400.2 1.900.1.6-.1 1.800-.7 2-1.400.2-.7.2-1.300.2-1.400-.1-.2-.3-.2-.7-.3M12 21.800c-1.800 0-3.500-.5-5-1.400l-.4-.2-3.700 1 1-3.600-.2-.4a9.800 9.800 0 1 1 8.300 4.600M20.500 3.500A11.800 11.800 0 0 0 1.900 17.700L.2 24l6.500-1.700A11.800 11.800 0 0 0 20.500 3.500"/></svg>
    </a>
  );
}
