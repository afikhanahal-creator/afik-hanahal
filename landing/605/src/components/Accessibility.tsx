"use client";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useT } from "@/lib/i18n";

/** Same storage key, shape and class names as the main site's menu (src/AccessibilityWidget.jsx): a choice made there holds here. */
const KEY = "afik_a11y";
const OFF = { textSize: 0, contrast: "", links: false, font: false, spacing: false, noAnim: false, focus: false, bigCursor: false, readingMask: false, headings: false };
type Prefs = typeof OFF;
const CLASS: [keyof Prefs, string][] = [["links", "lnk"], ["font", "font"], ["spacing", "spc"], ["noAnim", "noanim"], ["focus", "foc"], ["bigCursor", "cur"], ["readingMask", "msk"], ["headings", "hdg"]];
const CONTRAST: Record<string, string> = { high: "hi", invert: "inv", bw: "bw" };

function apply(p: Prefs) {
  const c = document.documentElement.classList;
  [...c].filter((x) => x.startsWith("a11y-")).forEach((x) => c.remove(x));
  if (p.textSize) c.add(`a11y-t${p.textSize}`);
  if (CONTRAST[p.contrast]) c.add(`a11y-${CONTRAST[p.contrast]}`);
  CLASS.forEach(([k, v]) => { if (p[k]) c.add(`a11y-${v}`); });
  gsap.globalTimeline.timeScale(p.noAnim ? 1000 : 1);
  if (p.noAnim) document.querySelectorAll("video").forEach((v) => v.pause());
}

const D = {
  size: "M4 7V5h11v2M9.5 5v14M7 19h5M15 12v-1h6v1M18 11v8M16.5 19h3", high: "M12 3a9 9 0 1 0 0 18zM12 3a9 9 0 0 1 0 18", invert: "M4 4h16v16H4zM4 20 20 4", bw: "M12 3s6 6.500 6 11a6 6 0 0 1-12 0c0-4.500 6-11 6-11zM12 3v17",
  font: "M5 19 11 5h2l6 14M7.500 14h9", spacing: "M9 6h11M9 12h11M9 18h11M4.500 5v14M3 7l1.500-2L6 7M3 17l1.500 2L6 17", links: "M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.700 5.700l1-1",
  headings: "M6 5v14M18 5v14M6 12h12", focus: "M3 7h18v10H3zM7 14h10M7 10.500h.01M11 10.500h.01M15 10.500h.01", cursor: "M6 3v15l4-4 3 6 2.500-1.200-3-5.800H18z", motion: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM10 9v6M14 9v6", mask: "M3 9h18M3 15h18M7 12h10",
};

/** White round button on the left and a panel that opens from that side, as on the Kurkoos Group site. */
export default function Accessibility() {
  const t = useT();
  const dlg = useRef<HTMLDialogElement>(null), bar = useRef<HTMLDivElement>(null);
  const [p, setP] = useState<Prefs>(OFF);
  useEffect(() => {
    let saved = OFF;
    try { saved = { ...OFF, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { /* storage blocked */ }
    setP(saved); apply(saved);
  }, []);
  useEffect(() => {
    if (!p.readingMask) return;
    const move = (e: PointerEvent) => bar.current?.style.setProperty("--y", `${e.clientY}px`);
    addEventListener("pointermove", move, { passive: true });
    return () => removeEventListener("pointermove", move);
  }, [p.readingMask]);
  const save = (n: Prefs) => { setP(n); apply(n); try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { /* storage blocked */ } };
  const flag = (k: keyof Prefs) => ({ on: !!p[k], act: () => save({ ...p, [k]: !p[k] }) });
  const con = (k: string) => ({ on: p.contrast === k, act: () => save({ ...p, contrast: p.contrast === k ? "" : k }) });
  const tiles = [
    { d: D.size, label: t("הגדלת טקסט", "Larger text"), on: p.textSize > 0, act: () => save({ ...p, textSize: (p.textSize + 1) % 5 }), level: p.textSize },
    { d: D.high, label: t("ניגודיות גבוהה", "High contrast"), ...con("high") },
    { d: D.invert, label: t("היפוך צבעים", "Invert colors"), ...con("invert") },
    { d: D.bw, label: t("שחור לבן", "Black and white"), ...con("bw") },
    { d: D.font, label: t("גופן קריא", "Readable font"), ...flag("font") },
    { d: D.spacing, label: t("ריווח טקסט", "Text spacing"), ...flag("spacing") },
    { d: D.links, label: t("הדגשת קישורים", "Highlight links"), ...flag("links") },
    { d: D.headings, label: t("הדגשת כותרות", "Highlight headings"), ...flag("headings") },
    { d: D.focus, label: t("הדגשת ניווט מקלדת", "Keyboard focus"), ...flag("focus") },
    { d: D.cursor, label: t("סמן גדול", "Large cursor"), ...flag("bigCursor") },
    { d: D.motion, label: t("עצירת אנימציות", "Stop animations"), ...flag("noAnim") },
    { d: D.mask, label: t("סרגל קריאה", "Reading guide"), ...flag("readingMask") },
  ];
  return (
    <>
      <button type="button" onClick={() => dlg.current?.showModal()} aria-haspopup="dialog" aria-label={t("תפריט נגישות", "Accessibility menu")} className="a11y-fab">
        <svg viewBox="0 0 40 40" width="34" height="34" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="20" cy="20" r="17" /><circle cx="20" cy="11.4" r="2.5" fill="currentColor" stroke="none" /><path d="M9.5 16.600c3.400 1.700 17.600 1.700 21 0M20 15.600V24l-4.600 7.200M20 24l4.600 7.200" />
        </svg>
      </button>
      {p.readingMask && <div ref={bar} aria-hidden className="a11y-bar" />}
      <dialog ref={dlg} aria-label={t("תפריט נגישות", "Accessibility menu")} className="a11y-panel" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        <div className="flex min-h-full flex-col">
          <div className="flex items-center justify-between bg-navy px-5 py-4 text-white">
            <h2 className="text-xl">{t("תפריט נגישות", "Accessibility menu")}</h2>
            <button type="button" onClick={() => dlg.current?.close()} aria-label={t("סגירה", "Close")} className="grid size-11 place-items-center rounded-full bg-white/15 hover:bg-white/30">
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="m5 5 14 14M19 5 5 19" /></svg>
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5 p-4 sm:grid-cols-3">
            {tiles.map((x) => (
              <button key={x.label} type="button" aria-pressed={x.on} onClick={x.act} className="a11y-tile">
                <svg viewBox="0 0 24 24" className="size-8" fill="none" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={x.d} /></svg>
                <span>{x.label}{x.level ? <b dir="ltr"> {x.level}/4</b> : null}</span>
              </button>
            ))}
          </div>
          <div className="mt-auto grid gap-3 p-4 pt-1 text-center">
            <button type="button" onClick={() => save(OFF)} className="rounded-full bg-navy py-3.5 text-white hover:opacity-90">{t("איפוס ההגדרות", "Reset settings")}</button>
            <a className="link py-1" href="/accessibility">{t("הצהרת נגישות", "Accessibility statement")}</a>
          </div>
        </div>
      </dialog>
    </>
  );
}
