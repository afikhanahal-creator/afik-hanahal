"use client";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { asset } from "@/lib/asset";
import { useLang, useT, type Txt } from "@/lib/i18n";
import SiteVideo from "./SiteVideo";
import { Label } from "./ui";

type Item = { src: string; cap: Txt; video?: string };
const ITEMS: Item[] = [
  { src: "/media/dusk-west.webp", cap: ["החזית המערבית בשקיעה", "West facade at sunset"] },
  { src: "/media/facade-west.webp", cap: ["החזית המערבית", "West facade"] },
  { src: "/media/facade-north.webp", cap: ["החזית הצפונית", "North facade"] },
  { src: "/media/dusk-north.webp", cap: ["החזית הצפונית בשקיעה", "North facade at sunset"] },
  { src: "/media/aerial.webp", cap: ["מבט על המתחם", "The complex from above"] },
  { src: "/media/street.webp", cap: ["הבניינים מהרחוב", "The buildings from the street"] },
  { src: "/media/hood-south.webp", cap: ["השכונה המתוכננת, מבט לכיוון הים", "The planned neighborhood, looking toward the sea"] },
  { src: "/media/hood-east.webp", cap: ["הכניסה לשכונה ממזרח", "The eastern entrance to the neighborhood"] },
  { src: "/media/dusk-sea.webp", cap: ["השכונה בשקיעה", "The neighborhood at sunset"] },
  { src: "/media/hood-model.webp", cap: ["בינוי השכונה", "Neighborhood massing model"] },
  { src: "/media/site-poster.webp", cap: ["סרטון מהשטח", "Video from the site"], video: "/media/site.mp4" },
];

/** One large picture, a strip of black-and-white thumbnails under it, and only the active one in colour. */
export default function Gallery() {
  const t = useT(), rtl = useLang() === "he";
  const [i, setI] = useState(0);
  const [prev, setPrev] = useState(0);
  const [big, setBig] = useState(false);
  const dlg = useRef<HTMLDialogElement>(null), strip = useRef<HTMLDivElement>(null), touch = useRef(0);
  const go = useCallback((n: number) => { const k = (n + ITEMS.length) % ITEMS.length; setPrev(i); setI(k); }, [i]);
  const cur = ITEMS[i];

  useEffect(() => {
    // keep the active thumbnail in view, moving the strip only and never the page
    const s = strip.current!, b = s.children[i] as HTMLElement, sr = s.getBoundingClientRect(), br = b.getBoundingClientRect();
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    s.scrollBy({ left: br.left + br.width / 2 - (sr.left + sr.width / 2), behavior: reduce ? "auto" : "smooth" });
  }, [i]);
  const keys = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    go(i + ((e.key === "ArrowLeft") === rtl ? 1 : -1));
  };
  const swipe = {
    onTouchStart: (e: React.TouchEvent) => { touch.current = e.touches[0].clientX; },
    onTouchEnd: (e: React.TouchEvent) => { const d = e.changedTouches[0].clientX - touch.current; if (Math.abs(d) > 45) go(i + (d > 0 === rtl ? 1 : -1)); },
  };
  const open = () => { dlg.current?.showModal(); setBig(true); };
  const arrows = (
    <>
      <button type="button" className="round" onClick={() => go(i - 1)} aria-label={t("התמונה הקודמת", "Previous picture")}><Arrow flip={!rtl} /></button>
      <button type="button" className="round" onClick={() => go(i + 1)} aria-label={t("התמונה הבאה", "Next picture")}><Arrow flip={rtl} /></button>
    </>
  );

  return (
    <section id="gallery" data-theme-zone="dark" className="px-6 py-24 md:px-16 md:py-36" onKeyDown={keys}>
      <Label>{t("גלריה", "Gallery")}</Label>
      <figure className="mt-8">
        <div className="relative aspect-[4/3] overflow-hidden md:aspect-auto md:h-[min(66svh,56vw)]" {...swipe}>
          {cur.video ? <SiteVideo src={cur.video} poster={cur.src} label={t(cur.cap)} /> : (
            <>
              {prev !== i && <Image key={"p" + prev} src={ITEMS[prev].src} alt="" fill sizes="(min-width:768px) 92vw, 130vw" className="object-cover grayscale" />}
              <Image key={i} src={cur.src} alt={t(cur.cap)} fill sizes="(min-width:768px) 92vw, 130vw" data-cursor={t("הגדלה", "Enlarge")} onClick={open} className="tint-in object-cover" />
              <button type="button" onClick={open} className="round absolute bottom-4 end-4" aria-label={t("הגדלת התמונה למסך מלא", "Open the picture full screen")}>
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5M10.5 7.5v6M7.5 10.5h6" /></svg>
              </button>
            </>
          )}
        </div>
        <div className="mt-4 flex items-center justify-between gap-6">
          <figcaption aria-live="polite" className="text-lg md:text-2xl">{t(cur.cap)}</figcaption>
          <div className="flex shrink-0 items-center gap-2"><span dir="ltr" className="me-3 tabular-nums">{i + 1} / {ITEMS.length}</span>{arrows}</div>
        </div>
      </figure>
      <div ref={strip} data-lenis-prevent-touch className="strip mt-5 flex gap-2 overflow-x-auto md:gap-3" role="group" aria-label={t("כל התמונות", "All pictures")}>
        {ITEMS.map((x, k) => (
          <button key={x.src} type="button" aria-pressed={k === i} aria-label={t(x.cap)} onClick={() => go(k)} className="thumb relative aspect-[3/2] w-28 shrink-0 md:w-auto md:min-w-32 md:flex-1">
            <Image src={x.src} alt="" fill sizes="160px" className="object-cover" />
            {x.video && <svg viewBox="0 0 24 24" className="absolute inset-0 m-auto size-8 text-white" aria-hidden><path d="M8 5v14l11-7z" fill="currentColor" /></svg>}
          </button>
        ))}
      </div>
      <dialog ref={dlg} data-lenis-prevent aria-label={t("גלריה במסך מלא", "Full screen gallery")} onClose={() => setBig(false)} className="menu m-0 h-dvh max-h-none w-full max-w-none bg-[#0b1029] text-white">
        {big && (
          <div className="flex h-full flex-col" {...swipe}>
            <div className="flex items-center justify-between gap-4 p-4 md:px-8">
              <p className="md:text-xl">{t(cur.cap)}</p>
              <button type="button" onClick={() => dlg.current?.close()} className="rounded-full border border-white px-5 py-3 leading-none">{t("סגירה", "Close")}</button>
            </div>
            <div className="relative min-h-0 flex-1">
              {cur.video ? <SiteVideo src={cur.video} poster={cur.src} label={t(cur.cap)} contain /> : <Image key={i} src={cur.src} alt={t(cur.cap)} fill sizes="100vw" className="tint-in object-contain" />}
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
