/**
 * The visitor's accessibility choices: what is stored, and which class each one puts on <html>.
 * Same storage key, shape and class names as the main site's menu (src/AccessibilityWidget.jsx): a choice made there holds here.
 * The menu only adds classes; it never changes the content, the alt texts or the ARIA of the page.
 */
export const KEY = "afik_a11y";
export const OFF = { textSize: 0, contrast: "", links: false, font: false, spacing: false, noAnim: false, focus: false, bigCursor: false, readingMask: false, headings: false };
export type Prefs = typeof OFF;
export type Flag = Exclude<keyof Prefs, "textSize" | "contrast">;
/** What each text step really is, in percent (globals.css, html.a11y-t1 to t4). */
export const SIZES = [100, 110, 120, 130, 150];

const FLAGS: Record<Flag, string> = { links: "lnk", font: "font", spacing: "spc", noAnim: "noanim", focus: "foc", bigCursor: "cur", readingMask: "msk", headings: "hdg" };
const CONTRAST: Record<string, string> = { high: "hi", invert: "inv", bw: "bw" };

/** Also runs as text inside the page's head (BOOT), so it may use nothing but its arguments. */
function classes(p: Prefs, flags: Record<string, string>, contrast: Record<string, string>) {
  const r: string[] = [], o = p as unknown as Record<string, unknown>;
  if (p.textSize) r.push("a11y-t" + p.textSize);
  if (contrast[p.contrast]) r.push("a11y-" + contrast[p.contrast]);
  for (const k in flags) if (o[k]) r.push("a11y-" + flags[k]);
  return r;
}
export function setClasses(p: Prefs) {
  const c = document.documentElement.classList;
  [...c].filter((x) => x.startsWith("a11y-")).forEach((x) => c.remove(x));
  c.add(...classes(p, FLAGS, CONTRAST));
}
/** Puts the saved choices on the page before the first paint, so nobody sees a flash of small text or low contrast. */
export const BOOT = `try{document.documentElement.classList.add(...(${classes.toString()})(JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})||"{}"),${JSON.stringify(FLAGS)},${JSON.stringify(CONTRAST)}))}catch(e){}`;

export const count = (p: Prefs) => (Object.keys(OFF) as (keyof Prefs)[]).filter((k) => p[k]).length;
