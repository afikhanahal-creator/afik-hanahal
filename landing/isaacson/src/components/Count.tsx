"use client";
import { useEffect, useRef } from "react";

/**
 * A figure that counts up from zero the first time it comes on screen. The real number is in the HTML from the start
 * (search engines, no JavaScript, screen readers); only what is drawn moves. "Stop animations" and reduced motion keep it still.
 */
export default function Count({ value, ms = 1600 }: { value: string; ms?: number }) {
  const el = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const node = el.current!, m = value.match(/^([^\d]*)([\d,.]+)(.*)$/);
    if (!m || matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("a11y-noanim")) return;
    const end = Number(m[2].replace(/,/g, "")), comma = m[2].includes(",");
    const fmt = (n: number) => m[1] + (comma ? Math.round(n).toLocaleString("en-US") : String(Math.round(n))) + m[3];
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const step = (now: number) => {
        const k = Math.min(1, (now - t0) / ms), ease = 1 - Math.pow(1 - k, 4);
        node.textContent = fmt(end * ease);
        if (k < 1) raf = requestAnimationFrame(step);
      };
      node.textContent = fmt(0);
      raf = requestAnimationFrame(step);
    }, { threshold: 0.6 });
    io.observe(node);
    return () => { io.disconnect(); cancelAnimationFrame(raf); node.textContent = value; };
  }, [value, ms]);
  return <span ref={el} className="tabular-nums">{value}</span>;
}
