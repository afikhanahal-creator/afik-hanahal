import { asset } from "./asset";
/** Shared store for the pre-rendered 360° sequence, so loader, hero, marquee and CTA reuse one download. */
export const COUNT = 72;
export const ASPECT = 1280 / 860;
let imgs: (HTMLImageElement | null)[] | null = null;
let loaded = 0, need = 9;
const subs = new Set<() => void>();

export function loadFrames() {
  if (imgs) return;
  imgs = Array(COUNT).fill(null);
  const dir = window.innerWidth < 768 ? "m" : "d";
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
  const still = nav.connection?.saveData || matchMedia("(prefers-reduced-motion: reduce)").matches;
  // coarse to fine: the orbit is usable after 9 frames and gets smoother as the rest arrive
  const order: number[] = [];
  for (const s of still ? [24] : [8, 4, 2, 1]) for (let i = 0; i < COUNT; i += s) if (!order.includes(i)) order.push(i);
  need = Math.min(9, order.length);
  let next = 0;
  const pump = () => {
    const i = order[next++];
    if (i === undefined) return;
    const im = new Image();
    im.src = `${asset("/media/seq")}/${dir}/${String(i).padStart(2, "0")}.webp`;
    im.decode().then(() => { imgs![i] = im; loaded++; subs.forEach((f) => f()); pump(); }, pump);
  };
  for (let k = 0; k < 6; k++) pump();
}
/** 0..1, reaches 1 once there are enough frames to open the page. */
export const readiness = () => Math.min(1, loaded / need);
export const onFrame = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export function nearest(i: number) {
  if (!imgs) return null;
  i = ((Math.round(i) % COUNT) + COUNT) % COUNT;
  for (let d = 0; d <= COUNT / 2; d++) {
    const a = imgs[(i + d) % COUNT] || imgs[(i - d + COUNT) % COUNT];
    if (a) return a;
  }
  return null;
}
