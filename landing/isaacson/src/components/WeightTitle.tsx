"use client";
import { useEffect, useRef } from "react";
import { later } from "@/lib/later";

type Line = { text: string; className?: string };

/**
 * A heading whose letters change weight. It opens thin and thickens letter by letter; then the letters near the mouse or the finger grow heavier,
 * rise a little and take the accent, and fall off softly to their neighbours. On a phone, where nothing hovers, the same wave crosses the words by itself now and then.
 * After "Variable Weight Hover Text" (systra.tools), made for this page's own font: Narkiss Asaf has two weights and no weight axis, so the thin
 * letter fades into the bold one (globals.css, .wl) and past bold the letter's own outline thickens. No letter changes its width, so nothing is laid out again.
 */
export default function WeightTitle({ lines, className = "" }: { lines: Line[]; className?: string }) {
  const root = useRef<HTMLHeadingElement>(null);
  useEffect(() => later(() => {
    const el = root.current!, html = document.documentElement;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const L = [...el.querySelectorAll<HTMLElement>(".wl")], now = L.map(() => 0);
    let box: [number, number][] = [], x = 0, y = 0, on = false, raf = 0, wave = -1, seen = true, R = 90;
    const measure = () => { box = L.map((l) => { const r = l.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); R = parseFloat(getComputedStyle(el).fontSize) * 1.35; };
    const tick = (t: number) => {
      raf = 0;
      let still = true;
      const rtl = getComputedStyle(el).direction === "rtl", r = el.getBoundingClientRect(), k = wave < 0 ? 0 : Math.min(1, (t - wave) / 1700), wx = rtl ? r.right + R * 2 - (r.width + R * 4) * k : r.left - R * 2 + (r.width + R * 4) * k;
      if (k >= 1) wave = -1;
      L.forEach((l, i) => {
        const [cx, cy] = box[i], near = on ? Math.exp(-(((cx - x) ** 2 + ((cy - y) * 0.8) ** 2) / R ** 2)) : 0, passing = wave >= 0 ? Math.exp(-(((cx - wx) / R) ** 2)) * 0.85 : 0;
        const to = Math.max(near, passing), v = now[i] + (to - now[i]) * 0.2;
        if (Math.abs(v - to) > 0.004) still = false;
        now[i] = Math.abs(v - to) > 0.004 ? v : to;
        l.style.setProperty("--w", now[i].toFixed(3));
      });
      if (!still || wave >= 0) raf = requestAnimationFrame(tick);
    };
    const kick = () => { raf ||= requestAnimationFrame(tick); };
    const quiet = () => html.classList.contains("a11y-noanim");
    const move = (e: PointerEvent) => { if (quiet()) return; if (!on) measure(); x = e.clientX; y = e.clientY; on = true; kick(); };
    const leave = () => { on = false; kick(); };
    const sweep = () => { if (!seen || on || document.hidden || quiet()) return; measure(); wave = performance.now(); kick(); };
    el.addEventListener("pointermove", move); el.addEventListener("pointerdown", move);
    for (const k of ["pointerleave", "pointercancel", "pointerup"] as const) el.addEventListener(k, (e) => { if (k !== "pointerup" || e.pointerType !== "mouse") leave(); });
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; }, { threshold: 0.6 });
    io.observe(el);
    const first = setTimeout(sweep, 3200), every = setInterval(sweep, 9000);
    return () => { clearTimeout(first); clearInterval(every); io.disconnect(); cancelAnimationFrame(raf); el.removeEventListener("pointermove", move); el.removeEventListener("pointerdown", move); };
  }), []);
  let i = 0;
  return (
    <h1 ref={root} className={"wt " + className} aria-label={lines.map((l) => l.text).join(" ")}>
      {lines.map((l, n) => (
        <span key={n} aria-hidden className={l.className}>{l.text.split(" ").map((w, k) => (
          <span key={k}><span className="wt-word">{[...w].map((ch, c) => <span key={c} className="wl" data-ch={ch} style={{ "--i": i++ } as React.CSSProperties}><span className="wb">{ch}</span></span>)}</span>{" "}</span>
        ))}</span>
      ))}
    </h1>
  );
}
