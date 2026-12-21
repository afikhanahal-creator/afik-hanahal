"use client";
import { useRef, useState } from "react";
import Pic from "./Pic";
import { asset } from "@/lib/asset";
import { V } from "@/lib/image-loader";
import { useT } from "@/lib/i18n";

/**
 * A picture that opens on the whole screen at its full quality: a tap or Enter opens it; ✕, Esc, a tap outside it or a swipe down closes it.
 * The big file loads only when it is opened. On a phone it can be pinched to zoom.
 */
export default function Zoom({ src, alt, w, h, sizes, className = "", wide }: { src: string; alt: string; w: number; h: number; sizes: string; className?: string; wide?: boolean }) {
  const t = useT();
  const dlg = useRef<HTMLDialogElement>(null), from = useRef(0);
  const [open, setOpen] = useState(false);
  const close = () => dlg.current?.close();
  return (
    <>
      <button type="button" onClick={() => { dlg.current?.showModal(); setOpen(true); }} data-cursor={t("הגדלה", "Enlarge")} aria-label={t("הגדלה: ", "Enlarge: ") + alt} className={"zoom-in group relative block w-full overflow-hidden " + className}>
        <Pic wide={wide} src={src} alt={alt} width={w} height={h} sizes={sizes} className="h-auto w-full transition-transform duration-700 group-hover:scale-[1.02]" />
        <span aria-hidden className="zoom-tag"><svg viewBox="0 0 24 24"><path d="M15 4h5v5M9 20H4v-5M20 4l-6 6M4 20l6-6" /></svg>{t("הגדלה", "Enlarge")}</span>
      </button>
      <dialog ref={dlg} data-lenis-prevent aria-label={alt} onClose={() => setOpen(false)} className="zoom-dlg"
        onClick={(e) => { if (e.target === e.currentTarget || (e.target as Element).classList.contains("zoom-stage")) close(); }}
        onTouchStart={(e) => { from.current = e.touches.length === 1 ? e.touches[0].clientY : 0; }}
        onTouchEnd={(e) => { if (from.current && e.changedTouches[0].clientY - from.current > 110 && (visualViewport?.scale ?? 1) <= 1.02) close(); }}>
        <div className="zoom-bar">
          <p className="t-small !opacity-90">{alt}</p>
          <button type="button" onClick={close} className="close-x" aria-label={t("סגירה", "Close")}><svg viewBox="0 0 24 24" aria-hidden><path d="m6 6 12 12M18 6 6 18" /></svg><span>{t("סגירה", "Close")}</span></button>
        </div>
        <div className="zoom-stage">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {open && <img src={asset(src) + "?v=" + V} alt={alt} width={w} height={h} decoding="async" className="zoom-img" />}
        </div>
      </dialog>
    </>
  );
}
