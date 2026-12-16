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
  // coarse to fine: the orbit is usable after 9 frames and gets smoother as the rest arrive
  const order: number[] = [0, COUNT - 1];
  for (const s of still ? [24] : [8, 4, 2, 1]) for (let i = 0; i < COUNT; i += s) if (!order.includes(i)) order.push(i);
  const FIRST = dir === "m" ? 18 : 36;
  let next = 0, ext = "avif", all = false;
  const pump = (once = false) => {
    if (!all && next >= FIRST) return;
    const i = order[next++];
    if (i === undefined) return;
    const im = new Image();
    if (next <= 2) im.fetchPriority = "low";
    im.src = `${asset("/media/orbit/v2")}/${ext === "avif" ? dir : "fallback"}/${String(i).padStart(2, "0")}.${ext}`;
    im.decode().then(() => { imgs![i] = im; subs.forEach((f) => f()); if (!once) pump(); }, () => { if (ext === "avif") { ext = "webp"; order.push(i); } if (!once) pump(); });
  };
  // the first view of the building loads next to the opening picture, at low priority; the rest streams in right behind them
  pump(true);
  heroReady().then(() => {
    for (let k = 0; k < 6; k++) pump();
    const rest = () => { if (all) return; all = true; for (const e of MOVES) removeEventListener(e, rest); for (let k = 0; k < 8; k++) pump(); };
    const MOVES = ["scroll", "touchstart", "pointerdown", "keydown"];
    for (const e of MOVES) addEventListener(e, rest, { passive: true });
    setTimeout(rest, 8000);
  });
}
let hero: Promise<void> | null = null;
/** Resolves once the first picture is decoded (or after 2.5s on a very slow line). */
export const heroReady = () => (hero ??= Promise.race([
  document.querySelector<HTMLImageElement>(".hero-pic")?.decode().catch(() => {}) ?? Promise.resolve(),
  new Promise<void>((r) => setTimeout(r, 2500)),
]).then(() => {}));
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
