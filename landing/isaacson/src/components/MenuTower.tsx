"use client";
import { useEffect, useRef } from "react";
import { asset } from "@/lib/asset";
import type { Turn } from "./BuildingSequence";

const N = 31, W = 1400, H = 910;

/** The tower lit at dusk, turning with the menu's list. Its pictures (scripts/render.mjs menu) are asked for when the menu first opens: the one on show first, then the rest, coarse to fine. */
export default function MenuTower({ turn }: { turn: Turn }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, g = c.getContext("2d")!, dir = innerWidth < 768 ? "m" : "d", at = () => Math.max(0, Math.min(N - 1, Math.round(turn.current * (N - 1))));
    const imgs: (HTMLImageElement | null)[] = Array(N).fill(null);
    let last: unknown = null, size = 0, dead = false;
    const draw = () => {
      let im: HTMLImageElement | null = null;
      for (let d = 0, i = at(); d < N && !im; d++) im = imgs[i + d] || imgs[i - d] || null;
      const w = Math.min(Math.round(c.clientWidth * devicePixelRatio), im?.naturalWidth ?? 0);
      if (!im || !w || (im === last && w === size)) return;
      if (w !== size) { c.width = w; c.height = Math.round(w * H / W); size = w; }
      g.clearRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); last = im;
    };
    turn.draw = draw;
    const order = [at()];
    for (const s of [6, 3, 1]) for (let i = 0; i < N; i += s) if (!order.includes(i)) order.push(i);
    const pump = () => {
      const i = order.shift();
      if (i === undefined || dead) return;
      const im = new Image(); im.src = asset(`/media/orbit/menu1/${dir}/${String(i).padStart(2, "0")}.avif`);
      im.decode().then(() => { imgs[i] = im; draw(); }, () => {}).finally(pump);
    };
    pump(); for (let k = 0; k < 4; k++) pump();
    return () => { dead = true; };
  }, [turn]);
  return <canvas ref={ref} aria-hidden className="w-full" style={{ aspectRatio: W / H }} />;
}
