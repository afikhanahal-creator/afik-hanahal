"use client";
import Image from "next/image";
import Pic from "./Pic";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useLang, useT, type Txt } from "@/lib/i18n";
import SiteVideo from "./SiteVideo";
import { Label } from "./ui";

type Item = { src: string; cap: Txt; video?: string; pos?: string };
const ITEMS: Item[] = [
  { src: "/media/dusk-west.webp", pos: "74% 50%", cap: ["החזית המערבית בשקיעה", "West facade at sunset"] },
  { src: "/media/facade-west.webp", pos: "74% 50%", cap: ["החזית המערבית", "West facade"] },
  { src: "/media/facade-north.webp", cap: ["החזית הצפונית", "North facade"] },
  { src: "/media/dusk-north.webp", cap: ["החזית הצפונית בשקיעה", "North facade at sunset"] },
  { src: "/media/aerial.webp", cap: ["מבט על המתחם", "The complex from above"] },
  { src: "/media/street.webp", cap: ["הבניינים מהרחוב", "The buildings from the street"] },
  { src: "/media/hood-south.webp", cap: ["השכונה המתוכננת, מבט לכיוון הים", "The planned neighborhood, looking toward the sea"] },
  { src: "/media/hood-east.webp", pos: "58% 50%", cap: ["הכניסה לשכונה ממזרח", "The eastern entrance to the neighborhood"] },
  { src: "/media/dusk-sea.webp", pos: "58% 50%", cap: ["השכונה בשקיעה", "The neighborhood at sunset"] },
  { src: "/media/hood-model.webp", cap: ["בינוי השכונה", "Neighborhood massing model"] },
  { src: "/media/site-poster.webp", cap: ["סרטון מהשטח", "Video from the site"], video: "/media/site.mp4" },
];

const N = ITEMS.length, GAP = 22, FRICTION = 0.935, SNAP = 0.035, DRIFT = 0.45, IDLE = 3200;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("a11y-noanim");

/** An endless wheel of cards with momentum: drag, swipe, sideways wheel, arrows. The middle card is in colour; a click lifts it to full screen. */
export default function Gallery() {
  const t = useT(), rtl = useLang() === "he", dir = rtl ? -1 : 1;
  const [i, setI] = useState(0), [big, setBig] = useState(false), [paused, setPaused] = useState(false);
  const stage = useRef<HTMLDivElement>(null), dlg = useRef<HTMLDialogElement>(null), view = useRef<HTMLDivElement>(null), from = useRef<DOMRect | null>(null);
  // live numbers of the wheel: position, speed, where it is heading, and what is holding it
  const w = useRef({ x: 0, v: 0, to: null as number | null, stride: 1, idle: 0, hold: false, hover: false, paused: false, big: false, moved: false });

  useEffect(() => {
    const el = stage.current!, s = w.current, cards = [...el.children] as HTMLElement[];
    let vw = 1, shown = -1, on = false, t0 = 0;
    const size = () => { const at = s.x / s.stride; vw = el.clientWidth; s.stride = cards[0].offsetWidth + GAP; s.x = at * s.stride; s.to = null; s.v = 0; draw(); };
    const draw = () => {
      const total = N * s.stride, small = vw < 768, flat = calm(), seen = t0 ? (performance.now() - t0) / 1000 : 0;
      cards.forEach((c, k) => {
        const p = ((((k * s.stride - s.x) % total) + total * 1.5) % total) - total / 2;
        const d = p / (vw * 0.55), a = Math.min(Math.abs(d), 1.5);
        const e = flat ? 1 : 1 - Math.pow(1 - Math.min(1, Math.max(0, (seen - a * 0.25) / 0.9)), 4); // rise in from the middle outwards
        c.style.transform = `translate(-50%,-50%) translate3d(${p * dir}px,${(1 - e) * 60}px,${flat ? 0 : a * (small ? -60 : -120)}px) rotateY(${flat ? 0 : -d * dir * (small ? 8 : 14)}deg) scale(${1 - a * (small ? 0.12 : 0.16)})`;
        c.style.opacity = `${e}`;
        c.style.zIndex = `${Math.round((2 - a) * 100)}`;
        c.style.visibility = Math.abs(p) > vw / 2 + s.stride * 1.4 ? "hidden" : "visible";
        c.style.setProperty("--shine", `${(p * dir * 200) / vw}px`);
      });
      const n = ((Math.round(s.x / s.stride) % N) + N) % N;
      if (n !== shown) { shown = n; setI(n); }
    };
    const tick = () => {
      if (!on) return;
      const r = Math.min(gsap.ticker.deltaRatio(), 3), flat = calm();
      if (s.to !== null) {
        s.x += (s.to - s.x) * (flat ? 1 : 1 - Math.pow(0.88, r));
        if (Math.abs(s.to - s.x) < 0.5) { s.x = s.to; s.to = null; }
        s.idle = performance.now();
      } else if (!s.hold) {
        s.x += s.v * r; s.v *= Math.pow(FRICTION, r);
        const still = performance.now() - s.idle, drift = still > IDLE && !s.hover && !s.paused && !s.big && !flat;
        if (drift && Math.abs(s.v) < 0.3) s.x += DRIFT * r;
        else if (Math.abs(s.v) < 0.8) { const home = Math.round(s.x / s.stride) * s.stride; s.v += (home - s.x) * SNAP * r; if (flat) { s.x = home; s.v = 0; } }
      }
      draw();
    };
    let d: { x: number; y: number; last: number; time: number; id: number; axis: "" | "x" } | null = null;
    const down = (e: PointerEvent) => { if (e.button) return; d = { x: e.clientX, y: e.clientY, last: e.clientX, time: performance.now(), id: e.pointerId, axis: "" }; s.moved = false; };
    const move = (e: PointerEvent) => {
      if (!d || e.pointerId !== d.id) return;
      if (!d.axis) {
        const x = Math.abs(e.clientX - d.x), y = Math.abs(e.clientY - d.y);
        if (Math.max(x, y) < 8) return;
        if (x < y * 1.2) { d = null; return; } // the page is being scrolled
        d.axis = "x"; d.last = e.clientX; s.hold = true; s.moved = true; s.to = null; s.v = 0;
        el.setPointerCapture(e.pointerId); el.dataset.drag = "true";
      }
      const now = performance.now(), dx = (e.clientX - d.last) * dir;
      s.x -= dx;
      s.v = s.v * 0.4 + ((-dx / Math.max(now - d.time, 4)) * 16) * 0.6;
      d.last = e.clientX; d.time = now;
    };
    const up = () => {
      if (d?.axis) { if (performance.now() - d.time > 90) s.v = 0; s.v = Math.max(-70, Math.min(70, s.v)); s.idle = performance.now(); }
      d = null; s.hold = false; delete el.dataset.drag;
    };
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      s.to = null; s.v += e.deltaX * dir * 0.06; s.idle = performance.now();
    };
    const native = (e: Event) => e.preventDefault();
    const hover = (e: PointerEvent) => { s.hover = e.type === "pointerenter" && e.pointerType === "mouse"; };
    const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on && !t0) { t0 = performance.now(); s.idle = t0; } }, { threshold: 0.15 });
    const ro = new ResizeObserver(size);
    size(); io.observe(el); ro.observe(el);
    el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false }); el.addEventListener("dragstart", native); el.addEventListener("pointerenter", hover); el.addEventListener("pointerleave", hover);
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick); io.disconnect(); ro.disconnect();
      el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel); el.removeEventListener("dragstart", native); el.removeEventListener("pointerenter", hover); el.removeEventListener("pointerleave", hover);
    };
  }, [dir]);

  const go = (n: number) => { const s = w.current; s.v = 0; s.to = (Math.round((s.to ?? s.x) / s.stride) + n) * s.stride; };
  /** The short way round to card k. */
  const reach = (k: number) => { const s = w.current, at = Math.round(s.x / s.stride); let n = (((k - at) % N) + N) % N; if (n > N / 2) n -= N; s.v = 0; s.to = (at + n) * s.stride; };
  const open = (k: number, card: HTMLElement) => {
    if (w.current.moved) { w.current.moved = false; return; } // that was a drag, not a click
    from.current = card.getBoundingClientRect();
    reach(k); setI(k); w.current.big = true; setBig(true); dlg.current!.showModal();
  };
  useEffect(() => {
    // the card grows out of its place in the wheel
    const a = from.current, b = view.current;
    if (!big || !a || !b) return;
    from.current = null;
    if (calm()) return;
    const r = b.getBoundingClientRect(), k = Math.max(a.width / r.width, 0.2);
    const tw = gsap.from(b, { x: a.left + a.width / 2 - r.left - r.width / 2, y: a.top + a.height / 2 - r.top - r.height / 2, scale: k, duration: 0.6, ease: "power3.inOut", clearProps: "transform" });
    return () => { tw.progress(1).kill(); };
  }, [big]);
  const keys = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    go((e.key === "ArrowLeft") === rtl ? 1 : -1);
  };
  const touch = useRef(0), cur = ITEMS[i];
  const swipe = {
    onTouchStart: (e: React.TouchEvent) => { touch.current = e.touches[0].clientX; },
    onTouchEnd: (e: React.TouchEvent) => { const d = e.changedTouches[0].clientX - touch.current; if (Math.abs(d) > 45) go(d > 0 === rtl ? 1 : -1); },
  };
  const arrows = (
    <>
      <button type="button" className="round" onClick={() => go(-1)} aria-label={t("התמונה הקודמת", "Previous picture")}><Arrow flip={!rtl} /></button>
      <button type="button" className="round" onClick={() => go(1)} aria-label={t("התמונה הבאה", "Next picture")}><Arrow flip={rtl} /></button>
    </>
  );

  return (
    <section id="gallery" data-theme-zone="dark" className="scroll-mt-12 overflow-x-clip pb-6 pt-8 md:scroll-mt-0 md:pb-10 md:pt-32" onKeyDown={keys}>
      <div className="px-6 md:px-16"><Label>{t("גלריה", "Gallery")}</Label></div>
      <div ref={stage} className="wheel mt-6" role="group" aria-label={t("גלריית תמונות, אפשר לגרור לצדדים", "Picture gallery, drag sideways")}>
        {ITEMS.map((x, k) => (
          <button key={x.src} type="button" data-on={k === i} data-cursor={x.video ? t("צפייה", "Watch") : t("הגדלה", "Enlarge")} onClick={(e) => open(k, e.currentTarget)} onFocus={(e) => { if (!w.current.big && e.currentTarget.matches(":focus-visible")) reach(k); }}
            aria-label={`${x.video ? t("צפייה", "Watch") : t("הגדלה", "Enlarge")}: ${t(x.cap)}`} className="card3">
            <Pic src={x.src} alt="" fill sizes="(min-width:768px) 44vw, 130vw" draggable={false} className="object-cover" style={{ objectPosition: x.pos }} />
            <span className="card3-shine" />
            <span className="card3-foot"><span>{t(x.cap)}</span></span>
            {x.video && <svg viewBox="0 0 24 24" className="absolute inset-0 m-auto size-20 text-white" aria-hidden><path d="M8 5v14l11-7z" fill="currentColor" /></svg>}
          </button>
        ))}
      </div>
      <div className="mt-8 flex items-center justify-center gap-2">
        {arrows}
        <span dir="ltr" className="mx-3 min-w-14 text-center tabular-nums">{i + 1} / {N}</span>
        <button type="button" className="round motion-reduce:hidden" onClick={() => { w.current.paused = !paused; setPaused(!paused); }} aria-label={paused ? t("הפעלת התנועה", "Play the motion") : t("עצירת התנועה", "Pause the motion")}>
          <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden><path d={paused ? "M7 4v16l13-8z" : "M6 4h4v16H6zM14 4h4v16h-4z"} /></svg>
        </button>
      </div>
      <dialog ref={dlg} data-lenis-prevent aria-label={t("גלריה במסך מלא", "Full screen gallery")} onClose={() => { setBig(false); w.current.big = false; w.current.idle = performance.now(); }} className="menu m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-[#0b1029] text-white">
        {big && (
          <div className="flex h-full flex-col" {...swipe}>
            <div className="flex items-center justify-between gap-4 p-4 md:px-8">
              <p aria-live="polite" className="md:text-xl">{t(cur.cap)}</p>
              <button type="button" onClick={() => dlg.current?.close()} className="rounded-full border border-white px-5 py-3 leading-none">{t("סגירה", "Close")}</button>
            </div>
            <div ref={view} className="relative min-h-0 flex-1">
              {cur.video ? <SiteVideo src={cur.video} poster={cur.src} label={t(cur.cap)} contain /> : <Image key={i} src={cur.src} alt={t(cur.cap)} fill loading="eager" sizes="100vw" className="fade-in object-contain" />}
            </div>
            <div className="flex items-center justify-center gap-2 p-4">{arrows}</div>
          </div>
        )}
      </dialog>
    </section>
  );
}
/** Points left as drawn. */
function Arrow({ flip }: { flip: boolean }) {
  return <svg viewBox="0 0 24 24" className="size-5" style={flip ? undefined : { transform: "scaleX(-1)" }} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><path d="M20 12H4m6-6-6 6 6 6" /></svg>;
}
