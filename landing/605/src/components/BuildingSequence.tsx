"use client";
import { useEffect, useRef } from "react";
import { ASPECT, COUNT, loadFrames, nearest, onFrame } from "@/lib/frames";

export type Turn = { current: number; draw?: () => void };

/** Transparent pre-rendered building. `loop` spins on its own; `turn.current` (0..1 = full orbit) is for scroll scrubbing. */
export default function BuildingSequence({ loop, turn, className = "", label }: { loop?: boolean; turn?: Turn; className?: string; label?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, g = c.getContext("2d")!;
    let last: unknown = null, size = 0, f = 0, raf = 0, t0 = 0, visible = false;
    const draw = () => {
      const im = nearest(loop ? f : (turn?.current ?? 0) * COUNT);
      const w = Math.round(c.clientWidth * Math.min(devicePixelRatio, 2));
      if (!im || !w || (im === last && w === size)) return;
      if (w !== size) { c.width = w; c.height = Math.round(w / ASPECT); size = w; }
      g.clearRect(0, 0, c.width, c.height);
      g.drawImage(im, 0, 0, c.width, c.height);
      last = im;
    };
    loadFrames();
    if (turn) turn.draw = draw;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tick = (t: number) => {
      if (t - t0 > 90) { t0 = t; f = (f + 1) % COUNT; draw(); }
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible && loop && !still) raf = requestAnimationFrame(tick);
      if (visible) draw();
    });
    io.observe(c);
    const off = onFrame(() => visible && draw());
    const ro = new ResizeObserver(draw);
    ro.observe(c);
    draw();
    return () => { io.disconnect(); ro.disconnect(); off(); cancelAnimationFrame(raf); };
  }, [loop, turn]);
  return <canvas ref={ref} className={className} style={{ aspectRatio: ASPECT }} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })} />;
}
