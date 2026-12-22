"use client";
import Image from "next/image";
import Pic from "./Pic";
import { useEffect, useRef, useState } from "react";
import { useT, type Txt } from "@/lib/i18n";

/** `plot` is the outline of the plot in the picture's own w x h units. */
export type MapProps = { src: string; w: number; h: number; plot: [number, number][]; pin?: [number, number]; down?: boolean; alt: Txt; caption: Txt; className?: string; sizes: string };

/** A small map. The plot lights up in sage under the mouse (on touch screens: when the map reaches the middle of the screen); a click opens it large. */
export default function MapFigure(p: MapProps) {
  const t = useT();
  const root = useRef<HTMLElement>(null), dlg = useRef<HTMLDialogElement>(null), pane = useRef<HTMLDivElement>(null);
  const [lit, setLit] = useState(false), [big, setBig] = useState(false);
  useEffect(() => {
    if (!matchMedia("(hover: none)").matches) return;
    const io = new IntersectionObserver(([e]) => setLit(e.isIntersecting), { rootMargin: "-32% 0px -32% 0px" });
    io.observe(root.current!);
    return () => io.disconnect();
  }, []);
  const open = () => {
    setBig(true); dlg.current!.showModal();
    // wider than a phone: start on the plot
    requestAnimationFrame(() => { const b = pane.current!, x = p.plot.reduce((a, [v]) => a + v, 0) / p.plot.length / p.w; b.scrollLeft = x * b.scrollWidth - b.clientWidth / 2; });
  };
  const mark = (
    <svg aria-hidden viewBox={`0 0 ${p.w} ${p.h}`} preserveAspectRatio="none" className="plot">
      <path className="plot-dim" fillRule="evenodd" d={`M0 0H${p.w}V${p.h}H0ZM${p.plot.join("L")}Z`} />
      <path className="plot-area" pathLength={1} vectorEffect="non-scaling-stroke" d={`M${p.plot.join("L")}Z`} />
    </svg>
  );
  const pin = p.pin && <span aria-hidden className="pin" data-over={p.plot.some(([x]) => x > p.w) ? undefined : p.down ? "down" : "up"} style={{ left: `${(p.pin[0] / p.w) * 100}%`, top: `${(p.pin[1] / p.h) * 100}%` }}><b>{t("המגרש", "The plot")}</b></span>;
  return (
    <figure ref={root} className={p.className} style={{ "--ar": p.w / p.h } as React.CSSProperties}>
      <button type="button" onClick={open} aria-label={t(`הגדלה: ${p.caption[0]}`, `Enlarge: ${p.caption[1]}`)} data-lit={lit} onPointerEnter={(e) => { if (e.pointerType === "mouse") setLit(true); }} onPointerLeave={(e) => { if (e.pointerType === "mouse") setLit(false); }} className="map relative block w-full overflow-hidden rounded-[1.25rem]">
        <Pic src={p.src} width={p.w} height={p.h} alt={t(p.alt)} sizes={p.sizes} className="block w-full" />
        {mark}{pin}
        <span aria-hidden className="map-zoom"><svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" /></svg></span>
      </button>
      <figcaption className="t-small mt-3 max-md:text-center">{t(p.caption)}</figcaption>
      <dialog ref={dlg} aria-label={t(p.caption)} onClose={() => setBig(false)} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }} className="map-big">
        {big && (
          <>
            <div className="map-bar">
              <p>{t(p.caption)}</p>
              <button type="button" onClick={() => dlg.current!.close()} className="close-x" aria-label={t("סגירה", "Close")}><svg viewBox="0 0 24 24" aria-hidden><path d="m6 6 12 12M18 6 6 18" /></svg><span>{t("סגירה", "Close")}</span></button>
            </div>
            <div ref={pane} onClick={() => dlg.current!.close()} data-lenis-prevent className="map-pane" dir="ltr">
              <div className="map relative" data-lit="true" style={{ "--ar": p.w / p.h } as React.CSSProperties}>
                <Image src={p.src} width={p.w} height={p.h} alt={t(p.alt)} sizes="100vw" className="block w-full" />
                {mark}{pin}
              </div>
            </div>
            <p className="map-hint" onClick={() => dlg.current!.close()}>{t("אפשר לגרור את המפה לצדדים", "Drag the map sideways")}</p>
          </>
        )}
      </dialog>
    </figure>
  );
}
