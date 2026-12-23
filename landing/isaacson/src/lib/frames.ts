import { asset } from "./asset";
/** Shared store for the pre-rendered way around the building, from over the roofs down to the street; the top section and the menu reuse one download. */
export const COUNT = 72;
export const ASPECT = 1600 / 1040;
let imgs: (HTMLImageElement | null)[] | null = null;
const subs = new Set<() => void>();

export function loadFrames() {
  if (imgs) return;
  imgs = Array(COUNT).fill(null);
  const dir = window.innerWidth < 768 ? "m" : "d";
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
  const still = nav.connection?.saveData || matchMedia("(prefers-reduced-motion: reduce)").matches;
  // the turn the reader meets first comes first, every second view of it; then the whole way coarse to fine. Usable after a dozen views, smooth as the rest arrive
  const order: number[] = [];
  const add = (i: number) => { if (i < COUNT && !order.includes(i)) order.push(i); };
  if (still) { add(0); add(COUNT - 1); for (let i = 0; i < COUNT; i += 24) add(i); }
  else { for (let i = 0; i <= 16; i += 2) add(i); add(COUNT - 1); for (const s of [8, 4, 2, 1]) for (let i = 0; i < COUNT; i += s) add(i); }
  const FIRST = dir === "m" ? 18 : 36;
  let next = 0, running = 0, ext = "avif", fast = false, film = true;
  const pump = (once = false) => {
    // while the opening film is still loading, one view at a time; then the first views at once, the rest quietly (two at a time), and at full speed once the reader moves
    if (film ? running > 0 : !fast && next >= FIRST && running > 2) return;
    const i = order[next++];
    if (i === undefined) return;
    running++;
    const im = new Image();
    if (next <= 2) im.fetchPriority = "low";
    im.src = `${asset("/media/orbit/v7")}/${ext === "avif" ? dir : "fallback"}/${String(i).padStart(2, "0")}.${ext}`;
    const done = () => { running--; if (!once) pump(); };
    im.decode().then(() => { imgs![i] = im; subs.forEach((f) => f()); done(); }, () => { if (ext === "avif") { ext = "webp"; order.push(i); } done(); });
  };
  // the first views of the building trickle in next to the opening film, one at a time; the rest stream in once the film has enough
  pump();
  heroReady().then(() => {
    film = false;
    for (let k = 0; k < 6; k++) pump();
    if (still) return;
    const go = () => { if (fast) return; fast = true; for (const e of MOVES) removeEventListener(e, go); for (let k = 0; k < 8; k++) pump(); };
    const MOVES = ["scroll", "touchstart", "pointerdown", "keydown"];
    for (const e of MOVES) addEventListener(e, go, { passive: true });
    setTimeout(go, 6000);
  });
}
let hero: Promise<void> | null = null;
/** The opening film gets the line first: the building's views go one at a time until the film has 6 s loaded ahead of where it plays
 *  (it plays without stopping from there), or the reader scrolls, or 8 s; on a computer only until it starts. With no film playing they go at once. */
export const heroReady = () => (hero ??= new Promise<void>((ok) => {
  const v = document.querySelector<HTMLVideoElement>(".hero-film");
  if (!v || !v.autoplay) return ok();
  // a computer's line carries both: there the views wait only for the film to start
  if (innerWidth >= 768) { v.addEventListener("playing", () => ok(), { once: true }); setTimeout(ok, 2500); if (!v.paused && v.readyState > 2) ok(); return; }
  const ahead = () => { const b = v.buffered; if (v.duration && b.length && b.end(b.length - 1) >= Math.min(v.duration - 0.3, v.currentTime + 6)) ok(); };
  v.addEventListener("progress", ahead); v.addEventListener("timeupdate", ahead); ahead();
  addEventListener("scroll", () => ok(), { once: true, passive: true });
  setTimeout(ok, 8000);
}));
/** Safari throws decoded pictures away to save memory: decode the next ones again before the scroll reaches them. */
let at = 0;
export function warm(i: number) {
  if (!("GestureEvent" in window)) return;
  i = Math.round(i);
  const way = i < at ? -1 : 1;
  at = i;
  for (let d = 1; d < 5; d++) imgs?.[i + d * way]?.decode().catch(() => {});
}
export const onFrame = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export function nearest(i: number) {
  if (!imgs) return null;
  i = Math.max(0, Math.min(COUNT - 1, Math.round(i)));
  for (let d = 0; d < COUNT; d++) {
    const a = imgs[i + d] || imgs[i - d];
    if (a) return a;
  }
  return null;
}
