"use client";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { KEY, OFF, SIZES, count, setClasses, type Flag, type Prefs } from "@/lib/a11y";
import { OFFICE } from "@/lib/data";
import { useT } from "@/lib/i18n";

function apply(p: Prefs) {
  setClasses(p);
  gsap.globalTimeline.timeScale(p.noAnim ? 1000 : 1);
  if (p.noAnim) document.querySelectorAll("video").forEach((v) => v.pause());
}

const D = {
  eye: "M2 12s3.500-6.500 10-6.500S22 12 22 12s-3.500 6.500-10 6.500S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z", book: "M12 6c-2-1.500-5-2-9-2v14c4 0 7 .5 9 2 2-1.500 5-2 9-2V4c-4 0-7 .5-9 2zM12 6v14", target: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 12h.01",
  font: "M5 19 11 5h2l6 14M7.500 14h9", spacing: "M9 6h11M9 12h11M9 18h11M4.500 5v14M3 7l1.500-2L6 7M3 17l1.500 2L6 17", links: "M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.700 5.700l1-1",
  headings: "M6 5v14M18 5v14M6 12h12", keys: "M3 7h18v10H3zM7 14h10M7 10.500h.01M11 10.500h.01M15 10.500h.01", cursor: "M6 3v15l4-4 3 6 2.500-1.200-3-5.800H18z", motion: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM10 9v6M14 9v6", mask: "M3 9h18M3 15h18M7 12h10",
};
const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;

/** White round button on the left and a panel that opens from that side; on a phone it is a sheet over the lower part, so every change is seen on the page above it. */
export default function Accessibility() {
  const t = useT();
  const dlg = useRef<HTMLDialogElement>(null), bar = useRef<HTMLDivElement>(null);
  const [p, setP] = useState<Prefs>(OFF), [open, setOpen] = useState(false), [said, setSaid] = useState("");
  const show = () => { setSaid(""); dlg.current?.showModal(); setOpen(true); };

  useEffect(() => {
    let saved = OFF;
    try { saved = { ...OFF, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { /* storage blocked */ }
    setP(saved); apply(saved);
    // the place of the key, not its letter: it works with the keyboard on Hebrew and on a Mac too
    const key = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.code !== "KeyA") return;
      e.preventDefault();
      if (dlg.current?.open) dlg.current.close(); else if (!document.querySelector("dialog[open]")) show();
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    if (!p.readingMask) return;
    // the guide follows the mouse or the finger, and the element in focus for whoever uses the keyboard
    const to = (y: number) => bar.current?.style.setProperty("--y", `${y}px`);
    const move = (e: PointerEvent) => to(e.clientY);
    const focus = (e: FocusEvent) => { const r = (e.target as Element).getBoundingClientRect(); if (r.height) to(r.top + r.height / 2); };
    addEventListener("pointermove", move, { passive: true }); addEventListener("pointerdown", move, { passive: true }); addEventListener("focusin", focus);
    return () => { removeEventListener("pointermove", move); removeEventListener("pointerdown", move); removeEventListener("focusin", focus); };
  }, [p.readingMask]);

  const save = (n: Prefs, say: string) => { setP(n); apply(n); setSaid(say); try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { /* storage blocked */ } };
  const on = t("פועל", "on"), off = t("כבוי", "off"), used = count(p);

  const size = (d: number) => {
    const n = Math.max(0, Math.min(4, p.textSize + d));
    save({ ...p, textSize: n }, t(`גודל טקסט ${SIZES[n]} אחוז`, `Text size ${SIZES[n]} percent`));
  };
  const MODES: { d: string; label: string; set: Partial<Prefs> }[] = [
    { d: D.eye, label: t("ראייה חלשה", "Low vision"), set: { textSize: 3, contrast: "high", links: true, bigCursor: true } },
    { d: D.book, label: t("קריאה קלה", "Easy reading"), set: { font: true, spacing: true, headings: true } },
    { d: D.target, label: t("ריכוז", "Focus"), set: { noAnim: true, readingMask: true } },
    { d: D.keys, label: t("מקלדת בלבד", "Keyboard only"), set: { focus: true, links: true } },
  ];
  const Tile = ({ k, d, label, mouse }: { k: Flag; d: string; label: string; mouse?: boolean }) => (
    <button type="button" aria-pressed={p[k]} onClick={() => save({ ...p, [k]: !p[k] }, `${label}: ${p[k] ? off : on}`)} className={"a11y-tile" + (mouse ? " a11y-mouse" : "")}>
      <Icon d={d} /><span>{label}</span><i aria-hidden className="a11y-switch" />
    </button>
  );
  const COLORS = [["", t("רגיל", "Normal")], ["high", t("ניגודיות גבוהה", "High contrast")], ["invert", t("היפוך צבעים", "Inverted")], ["bw", t("שחור לבן", "Black and white")]];

  return (
    <>
      <button type="button" onClick={show} aria-haspopup="dialog" aria-expanded={open} aria-controls="a11y-panel" aria-keyshortcuts="Alt+A" aria-label={t("תפריט נגישות", "Accessibility menu") + (used ? t(`, ${used} התאמות פועלות`, `, ${used} adjustments on`) : "")} className="a11y-fab">
        <svg viewBox="0 0 40 40" width="34" height="34" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="20" cy="20" r="17" /><circle cx="20" cy="11.4" r="2.5" fill="currentColor" stroke="none" /><path d="M9.5 16.600c3.400 1.700 17.600 1.700 21 0M20 15.600V24l-4.600 7.200M20 24l4.600 7.200" />
        </svg>
        {used > 0 && <span aria-hidden className="a11y-dot">{used}</span>}
      </button>
      {p.readingMask && <div ref={bar} aria-hidden className="a11y-bar" />}
      <dialog ref={dlg} id="a11y-panel" data-lenis-prevent aria-labelledby="a11y-title" className="a11y-panel" onClose={() => setOpen(false)} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        <div className="a11y-head">
          <h2 id="a11y-title">{t("תפריט נגישות", "Accessibility menu")}</h2>
          <kbd className="a11y-mouse" dir="ltr">Alt + A</kbd>
          <button type="button" onClick={() => dlg.current?.close()} aria-label={t("סגירת תפריט הנגישות", "Close the accessibility menu")} className="a11y-x"><Icon d="m5 5 14 14M19 5 5 19" /></button>
        </div>
        {/* inside the dialog: while it is open, screen readers ignore everything outside it */}
        <p role="status" className="sr-only">{said}</p>
        <div className="a11y-body">
          <section aria-labelledby="a11y-g1">
            <h3 id="a11y-g1">{t("התאמה מהירה", "Quick setup")}</h3>
            <div className="a11y-modes">
              {MODES.map((m) => {
                const ks = Object.keys(m.set) as (keyof Prefs)[], is = ks.every((k) => p[k] === m.set[k]);
                return <button key={m.label} type="button" aria-pressed={is} className="a11y-mode" onClick={() => save({ ...p, ...(is ? Object.fromEntries(ks.map((k) => [k, OFF[k]])) : m.set) }, `${m.label}: ${is ? off : on}`)}><Icon d={m.d} />{m.label}</button>;
              })}
            </div>
          </section>
          <section aria-labelledby="a11y-g2">
            <h3 id="a11y-g2">{t("טקסט", "Text")}</h3>
            <div role="group" aria-label={t("גודל הטקסט", "Text size")} className="a11y-size">
              <button type="button" aria-disabled={p.textSize === 0} onClick={() => size(-1)} aria-label={t("הקטנת הטקסט", "Smaller text")}><Icon d="M5 12h14" /></button>
              <span>{t("גודל הטקסט", "Text size")} <b dir="ltr">{SIZES[p.textSize]}%</b></span>
              <button type="button" aria-disabled={p.textSize === 4} onClick={() => size(1)} aria-label={t("הגדלת הטקסט", "Larger text")}><Icon d="M5 12h14M12 5v14" /></button>
            </div>
            <div className="a11y-tiles">
              {Tile({ k: "font", d: D.font, label: t("גופן קריא", "Readable font") })}
              {Tile({ k: "spacing", d: D.spacing, label: t("ריווח טקסט", "Text spacing") })}
              {Tile({ k: "links", d: D.links, label: t("הדגשת קישורים", "Highlight links") })}
              {Tile({ k: "headings", d: D.headings, label: t("הדגשת כותרות", "Highlight headings") })}
            </div>
          </section>
          <fieldset>
            <legend>{t("צבעים", "Colors")}</legend>
            <div className="a11y-colors">
              {COLORS.map(([k, label]) => (
                <label key={k} data-k={k}>
                  <input type="radio" name="a11y-contrast" checked={p.contrast === k} onChange={() => save({ ...p, contrast: k }, label)} />
                  <i aria-hidden>{t("א", "A")}</i><span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <section aria-labelledby="a11y-g4">
            <h3 id="a11y-g4">{t("תנועה וניווט", "Motion and navigation")}</h3>
            <div className="a11y-tiles">
              {Tile({ k: "noAnim", d: D.motion, label: t("עצירת אנימציות", "Stop animations") })}
              {Tile({ k: "readingMask", d: D.mask, label: t("סרגל קריאה", "Reading guide") })}
              {Tile({ k: "focus", d: D.keys, label: t("סימון מקום במקלדת", "Keyboard focus") })}
              {Tile({ k: "bigCursor", d: D.cursor, label: t("סמן גדול", "Large cursor"), mouse: true })}
            </div>
          </section>
          <p className="a11y-help">{t("משהו לא נגיש? ספרו לנו:", "Something not accessible? Tell us:")} <a href={`tel:${OFFICE.tel}`} dir="ltr">{OFFICE.tel}</a> · <a href="/accessibility">{t("הצהרת נגישות", "Accessibility statement")}</a></p>
        </div>
        <div className="a11y-foot">
          <button type="button" aria-disabled={!used} onClick={() => { if (used) save(OFF, t("כל ההתאמות אופסו", "All adjustments were reset")); }}>{t("איפוס ההתאמות", "Reset adjustments")}{used > 0 && ` (${used})`}</button>
        </div>
      </dialog>
    </>
  );
}
