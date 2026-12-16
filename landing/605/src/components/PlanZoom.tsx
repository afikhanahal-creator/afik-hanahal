"use client";
import { useEffect, useRef } from "react";
import { asset } from "@/lib/asset";
import { PLANS } from "@/lib/data";
import { V } from "@/lib/image-loader";
import { useLang, useT } from "@/lib/i18n";

const MAX = 6, TAP = 2.8;
type Pt = { x: number; y: number };

/**
 * A floor plan on the whole screen. Pinch, double tap, the wheel or the buttons zoom in; a drag moves the plan.
 * While the whole plan is in view a sideways swipe goes to the next floor and a swipe down closes, and so does the phone's Back button.
 */
export default function PlanZoom({ plan, setPlan, onClose }: { plan: number; setPlan: (i: number) => void; onClose: () => void }) {
  const t = useT(), rtl = useLang() === "he";
  const dlg = useRef<HTMLDialogElement>(null), stage = useRef<HTMLDivElement>(null), sheet = useRef<HTMLDivElement>(null), tabs = useRef<HTMLDivElement>(null);
  const act = useRef({ zoom: (_: number) => {}, fit: () => {} });
  const p = PLANS[plan];
  const file = (ext: string) => `${asset(p.src.replace(/\.webp$/, ext))}?v=${V}`;

  useEffect(() => {
    const d = dlg.current!;
    d.showModal();
    // Back closes the plan, not the page
    history.pushState(null, "");
    let popped = false;
    const pop = () => { popped = true; d.close(); };
    addEventListener("popstate", pop);
    return () => { removeEventListener("popstate", pop); if (!popped) history.back(); };
  }, []);

  useEffect(() => {
    const d = dlg.current!, box = stage.current!, el = sheet.current!, { w, h } = p;
    let s = 1, x = 0, y = 0, W = 0, H = 0, fw = 0, fh = 0;
    const pts = new Map<number, Pt>();
    let from = { s: 1, x: 0, y: 0, mid: { x: 0, y: 0 }, gap: 0 }, start: Pt & { at: number } = { x: 0, y: 0, at: 0 }, many = false, tap: Pt & { at: number } = { x: 0, y: 0, at: 0 };

    const draw = (soft = false) => {
      el.dataset.soft = String(soft);
      el.style.transform = `translate(${x}px,${y}px) scale(${s})`;
      box.dataset.zoomed = String(s > 1.01);
    };
    const clamp = () => {
      s = Math.min(MAX, Math.max(1, s));
      const mx = Math.max(0, (fw * s - W) / 2), my = Math.max(0, (fh * s - H) / 2);
      x = Math.min(mx, Math.max(-mx, x)); y = Math.min(my, Math.max(-my, y));
    };
    const size = () => {
      W = box.clientWidth; H = box.clientHeight;
      const k = Math.min((W - 16) / w, (H - 16) / h);
      fw = w * k; fh = h * k;
      el.style.width = `${fw}px`; el.style.height = `${fh}px`;
      clamp(); draw();
    };
    // points are measured from the middle of the stage
    const at = (e: { clientX: number; clientY: number }): Pt => { const r = box.getBoundingClientRect(); return { x: e.clientX - r.left - W / 2, y: e.clientY - r.top - H / 2 }; };
    const zoomAt = (to: number, c: Pt, soft: boolean) => { const n = Math.min(MAX, Math.max(1, to)); x = c.x - ((c.x - x) * n) / s; y = c.y - ((c.y - y) * n) / s; s = n; clamp(); draw(soft); };
    const grab = () => {
      const [a, b] = [...pts.values()];
      from = { s, x, y, mid: b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : a, gap: b ? Math.hypot(a.x - b.x, a.y - b.y) : 0 };
    };
    const down = (e: PointerEvent) => {
      if (e.button || pts.size > 1) return;
      box.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, at(e));
      if (pts.size === 1) { start = { ...at(e), at: e.timeStamp }; many = false; } else many = true;
      grab();
    };
    const move = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, at(e));
      const [a, b] = [...pts.values()];
      if (b) {
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        s = Math.min(MAX, Math.max(1, (from.s * Math.hypot(a.x - b.x, a.y - b.y)) / (from.gap || 1)));
        x = mid.x - ((from.mid.x - from.x) * s) / from.s; y = mid.y - ((from.mid.y - from.y) * s) / from.s;
        clamp();
      } else {
        x = from.x + a.x - from.mid.x; y = from.y + a.y - from.mid.y;
        if (s > 1.01) clamp();
        else if (many) { x = 0; y = 0; }
        // the whole plan is in view: follow the finger along one line, as a hint of what letting go will do
        else if (Math.abs(x) > Math.abs(y)) y = 0;
        else { x = 0; y = Math.max(0, y); }
      }
      draw();
    };
    const up = (e: PointerEvent) => {
      if (!pts.delete(e.pointerId)) return;
      if (pts.size) return grab();
      const q = at(e), dx = q.x - start.x, dy = q.y - start.y, quick = e.timeStamp - start.at < 300;
      if (e.type === "pointerup" && !many) {
        if (Math.hypot(dx, dy) < 10 && quick) {
          if (e.timeStamp - tap.at < 320 && Math.hypot(q.x - tap.x, q.y - tap.y) < 40) { tap.at = 0; return s > 1.01 ? act.current.fit() : zoomAt(TAP, q, true); }
          tap = { ...q, at: e.timeStamp };
        } else if (s <= 1.01) {
          const side = Math.abs(dx) > Math.abs(dy);
          if (side && Math.abs(dx) > (quick ? 40 : W * 0.28)) {
            const next = plan + (dx > 0 === rtl ? 1 : -1);
            if (PLANS[next]) return setPlan(next);
          }
          if (!side && dy > (quick ? 60 : H * 0.22)) return d.close();
        }
      }
      clamp(); draw(true);
    };
    const wheel = (e: WheelEvent) => { e.preventDefault(); zoomAt(s * Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0022)), at(e), false); };
    const keys = (e: KeyboardEvent) => {
      const step = 60;
      if (e.key === "+" || e.key === "=") zoomAt(s * 1.5, { x: 0, y: 0 }, true);
      else if (e.key === "-") zoomAt(s / 1.5, { x: 0, y: 0 }, true);
      else if (e.key === "0") act.current.fit();
      else if (e.key.startsWith("Arrow") && s > 1.01) { e.preventDefault(); x += e.key === "ArrowLeft" ? step : e.key === "ArrowRight" ? -step : 0; y += e.key === "ArrowUp" ? step : e.key === "ArrowDown" ? -step : 0; clamp(); draw(true); }
    };
    act.current = { zoom: (k) => zoomAt(s * k, { x: 0, y: 0 }, true), fit: () => { s = 1; x = y = 0; draw(true); } };

    size();
    tabs.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: "center", block: "nearest" });
    const ro = new ResizeObserver(size);
    ro.observe(box);
    box.addEventListener("pointerdown", down); box.addEventListener("pointermove", move);
    box.addEventListener("pointerup", up); box.addEventListener("pointercancel", up);
    box.addEventListener("wheel", wheel, { passive: false }); d.addEventListener("keydown", keys);
    return () => {
      ro.disconnect();
      box.removeEventListener("pointerdown", down); box.removeEventListener("pointermove", move);
      box.removeEventListener("pointerup", up); box.removeEventListener("pointercancel", up);
      box.removeEventListener("wheel", wheel); d.removeEventListener("keydown", keys);
    };
  }, [p, plan, rtl, setPlan]);

  const alt = t(`תוכנית אדריכלית, ${p.name[0]}`, `Architectural plan, ${p.name[1]}`);
  return (
    <dialog ref={dlg} data-lenis-prevent onClose={onClose} aria-label={t("תוכנית הקומה במסך מלא", "Floor plan, full screen")} className="plan-dlg">
      <div className="plan-top">
        <p aria-live="polite">{t(p.name)}</p>
        <button type="button" onClick={() => dlg.current!.close()} className="plan-close">{t("סגירה", "Close")}<svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="m5 5 14 14M19 5 5 19" /></svg></button>
      </div>
      <div ref={stage} className="plan-stage" dir="ltr">
        {/* the small picture is already here: it shows until the detailed one arrives */}
        <div key={p.src} ref={sheet} className="plan-sheet" style={{ backgroundImage: `url(${file(".webp")})` }}>
          <picture>
            <source type="image/avif" srcSet={file("-big.avif")} />
            <img src={file("-big.webp")} alt={alt} draggable={false} />
          </picture>
        </div>
        <p className="plan-hint" dir={rtl ? "rtl" : "ltr"} aria-hidden>
          <span className="touch">{t("צביטה או הקשה כפולה להגדלה", "Pinch or double tap to zoom")}</span>
          <span className="mouse">{t("גלגלת העכבר להגדלה, גרירה להזזה", "Scroll to zoom, drag to move")}</span>
        </p>
        <div className="plan-zoom" dir="ltr">
          <button type="button" onClick={() => act.current.zoom(1.7)} aria-label={t("הגדלה", "Zoom in")}><svg viewBox="0 0 24 24" aria-hidden><path d="M12 5v14M5 12h14" /></svg></button>
          <button type="button" onClick={() => act.current.zoom(1 / 1.7)} aria-label={t("הקטנה", "Zoom out")}><svg viewBox="0 0 24 24" aria-hidden><path d="M5 12h14" /></svg></button>
        </div>
      </div>
      <div ref={tabs} className="plan-tabs" role="group" aria-label={t("בחירת קומה", "Choose a floor")}>
        {PLANS.map((x, i) => <button key={x.src} type="button" aria-pressed={i === plan} onClick={() => setPlan(i)}>{t(x.name)}</button>)}
      </div>
    </dialog>
  );
}
