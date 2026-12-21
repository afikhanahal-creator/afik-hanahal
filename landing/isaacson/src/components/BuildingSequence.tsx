"use client";
import { useEffect, useRef } from "react";
import { ASPECT, COUNT, loadFrames, nearest, onFrame, warm } from "@/lib/frames";

export type Turn = { current: number; draw?: () => void };

/** Transparent pre-rendered building. `turn.current` goes from 0 (over the roofs) to 1 (the street). */
export default function BuildingSequence({ turn, className = "", label }: { turn: Turn; className?: string; label?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, g = c.getContext("2d")!;
    let last: unknown = null, size = 0, visible = false, cw = c.clientWidth; // the width is read once and then kept by the ResizeObserver: reading it while the scroll moves things would force a layout on every frame
    const draw = () => {
      const im = nearest(turn.current * (COUNT - 1));
      // as many dots as the screen has, up to what the picture holds
      const w = Math.min(Math.round(cw * devicePixelRatio), im?.naturalWidth ?? 0);
      if (!im || !w || (im === last && w === size)) return;
      if (w !== size) { c.width = w; c.height = Math.round(w / ASPECT); size = w; }
      g.clearRect(0, 0, c.width, c.height);
      g.drawImage(im, 0, 0, c.width, c.height);
      last = im;
      warm(turn.current * (COUNT - 1));
    };
    loadFrames();
    turn.draw = draw;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) draw();
    });
    io.observe(c);
    const off = onFrame(() => visible && draw());
    const ro = new ResizeObserver(([e]) => { cw = e.contentRect.width; draw(); });
    ro.observe(c);
    draw();
    return () => { io.disconnect(); ro.disconnect(); off(); };
  }, [turn]);
  return <canvas ref={ref} className={className} style={{ aspectRatio: ASPECT }} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })} />;
}
