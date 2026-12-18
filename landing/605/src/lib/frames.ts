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
  let next = 0, running = 0, ext = "avif", fast = false;
  const pump = (once = false) => {
    // after the first views the rest keeps coming quietly (two at a time), and at full speed once the reader moves
    if (!fast && next >= FIRST && running > 2) return;
    const i = order[next++];
    if (i === undefined) return;
    running++;
    const im = new Image();
    if (next <= 2) im.fetchPriority = "low";
    im.src = `${asset("/media/orbit/v2")}/${ext === "avif" ? dir : "fallback"}/${String(i).padStart(2, "0")}.${ext}`;
    const done = () => { running--; if (!once) pump(); };
    im.decode().then(() => { imgs![i] = im; subs.forEach((f) => f()); done(); }, () => { if (ext === "avif") { ext = "webp"; order.push(i); } done(); });
  };
  // the first view of the building loads next to the opening picture, at low priority; the rest streams in right behind them
  pump(true);
  heroReady().then(() => {
    for (let k = 0; k < 6; k++) pump();
    if (still) return;
    const go = () => { if (fast) return; fast = true; for (const e of MOVES) removeEventListener(e, go); for (let k = 0; k < 8; k++) pump(); };
    const MOVES = ["scroll", "touchstart", "pointerdown", "keydown"];
    for (const e of MOVES) addEventListener(e, go, { passive: true });
    setTimeout(go, 6000);
  });
}
let hero: Promise<void> | null = null;
/** The opening film gets the line first: the building's views wait until it plays (or the reader scrolls, or 2.5 s). With no film playing they start at once. */
export const heroReady = () => (hero ??= new Promise<void>((ok) => {
  const v = document.querySelector<HTMLVideoElement>(".hero-film");
  if (!v || !v.autoplay || (!v.paused && v.readyState > 2)) return ok();
  v.addEventListener("playing", () => ok(), { once: true });
  addEventListener("scroll", () => ok(), { once: true, passive: true });
  setTimeout(ok, 2500);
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
