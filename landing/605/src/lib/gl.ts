/** Opening WebGL safely: what the device really gives, not what it says about itself (privacy browsers fake the core count and the memory). */
const open = (c: HTMLCanvasElement, antialias: boolean) => c.getContext("webgl2", { alpha: true, depth: true, stencil: false, antialias, premultipliedAlpha: true, powerPreference: "low-power" });

/** A context for this canvas, or null. Some drivers refuse only the smoothed one. */
export function context(c: HTMLCanvasElement) {
  try { return open(c, true) ?? open(c, false); } catch { return null; }
}

let known: boolean | undefined;
/** Is there a graphics card behind the browser? Asked once: every check costs a context. A processor that draws in software gets the filmed model instead. */
export function capable() {
  if (known !== undefined) return known;
  const g = context(document.createElement("canvas"));
  if (!g) return (known = false);
  let name = String(g.getParameter(g.RENDERER));
  if (!navigator.userAgent.includes("Firefox")) { const d = g.getExtension("WEBGL_debug_renderer_info"); if (d) name = String(g.getParameter(d.UNMASKED_RENDERER_WEBGL)); }
  g.getExtension("WEBGL_lose_context")?.loseContext();
  return (known = !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name));
}
export const saveData = () => !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

/** Watches the pace of the frames and asks for fewer pixels on a slow device. `slow` is called when even that is not enough. */
export function pace(set: (k: number) => void, slow?: () => void) {
  let k = 1, n = -4, sum = 0;
  return (ms: number) => {
    if (ms > 400 || ms <= 0) return; // a hidden tab, a pause
    if (++n <= 0) return;
    sum += ms;
    if (n < 14) return;
    const avg = sum / n; n = 0; sum = 0;
    if (avg < 40) return;
    if (k > 0.5) { k *= 0.7; n = -3; set(k); } else if (avg > 80) slow?.();
  };
}
