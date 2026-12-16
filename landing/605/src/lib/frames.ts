import { asset } from "./asset";
/** Shared store for the pre-rendered 360° sequence, so hero, marquee and CTA reuse one download. */
export const COUNT = 72;
export const ASPECT = 1280 / 860;
let imgs: (HTMLImageElement | null)[] | null = null;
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
  let next = 0, ext = "avif";
  const pump = () => {
    const i = order[next++];
    if (i === undefined) return;
    const im = new Image();
    im.src = `${asset("/media/orbit")}/${ext === "avif" ? dir : "fallback"}/${String(i).padStart(2, "0")}.${ext}`;
    im.decode().then(() => { imgs![i] = im; subs.forEach((f) => f()); pump(); }, () => { if (ext === "avif") { ext = "webp"; order.push(i); } pump(); });
  };
  // the first screen is a picture: it gets the whole connection, the building streams in right behind it
  heroReady().then(() => { for (let k = 0; k < 12; k++) pump(); });
}
let hero: Promise<void> | null = null;
/** Resolves once the first picture is decoded (or after 2.5s on a very slow line). */
export const heroReady = () => (hero ??= Promise.race([
  document.querySelector<HTMLImageElement>(".hero-pic")?.decode().catch(() => {}) ?? Promise.resolve(),
  new Promise<void>((r) => setTimeout(r, 2500)),
]).then(() => {}));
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
