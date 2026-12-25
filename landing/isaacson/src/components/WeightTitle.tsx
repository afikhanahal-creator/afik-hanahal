"use client";
import { useEffect, useRef } from "react";
import { later } from "@/lib/later";

type Line = { text: string; className?: string };

/**
 * A heading whose letters change weight. It opens thin and thickens letter by letter; then the letters near the mouse or the finger grow heavier,
 * rise a little and take the accent, and fall off softly to their neighbours. On a phone, where nothing hovers, the same wave crosses the words by itself now and then.
 * The page's name (h1) does it as the page opens; a section's heading (h2) once, when the reader reaches it.
 * After "Variable Weight Hover Text" (systra.tools), made for this page's own font: Narkiss Asaf has two weights and no weight axis, so the thin
 * letter fades into the bold one (globals.css, .wl) and past bold the letter's own outline thickens. No letter changes its width, so nothing is laid out again.
 */
export default function WeightTitle({ lines, className = "", as: Tag = "h2", id }: { lines: Line[] | string; className?: string; as?: "h1" | "h2"; id?: string }) {
  const root = useRef<HTMLHeadingElement>(null), first = Tag === "h1", rows: Line[] = typeof lines === "string" ? [{ text: lines }] : lines;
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
    let one = 0, every = 0, come: IntersectionObserver | undefined;
    if (first) { one = window.setTimeout(sweep, 3200); every = window.setInterval(sweep, 9000); }
    else if (!quiet()) {
      // the letters wait thin, and thicken when the heading comes into view; the wave follows once
      if (el.getBoundingClientRect().top > innerHeight * 0.9) el.dataset.wait = "";
      come = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; come!.disconnect(); if (el.dataset.wait !== undefined) { delete el.dataset.wait; el.dataset.come = ""; } one = window.setTimeout(sweep, 900 + L.length * 40); }, { rootMargin: "0px 0px -14% 0px", threshold: 0.4 });
      come.observe(el);
    }
    return () => { clearTimeout(one); clearInterval(every); io.disconnect(); come?.disconnect(); delete el.dataset.wait; cancelAnimationFrame(raf); el.removeEventListener("pointermove", move); el.removeEventListener("pointerdown", move); };
  }), [first]);
  let i = 0;
  return (
    <Tag ref={root} id={id} data-first={first || undefined} className={"wt " + className} aria-label={rows.map((l) => l.text).join(" ")}>
      {rows.map((l, n) => (
        <span key={n} aria-hidden className={l.className}>{l.text.split(" ").map((w, k) => (
          <span key={k}><span className="wt-word">{[...w].map((ch, c) => <span key={c} className="wl" data-ch={ch} style={{ "--i": i++ } as React.CSSProperties}><span className="wb">{ch}</span></span>)}</span>{" "}</span>
        ))}</span>
      ))}
    </Tag>
  );
}
