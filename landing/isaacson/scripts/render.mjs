// Pre-renders the medical center's orbit into render/d (then: node scripts/pack.mjs render).  Usage: node scripts/render.mjs [test <dir>|orbit]
import { build } from "esbuild";
import puppeteer from "puppeteer-core";
import { mkdirSync, writeFileSync, existsSync, statSync } from "node:fs";
const chrome = process.env.CHROME_PATH || ["C:/Program Files/Google/Chrome/Application/chrome.exe", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome"].find(existsSync);
const js = (await build({ entryPoints: ["scripts/stage.ts"], bundle: true, write: false, format: "iife" })).outputFiles[0].text;
const launch = () => puppeteer.launch({ executablePath: chrome, headless: true, protocolTimeout: 900000, args: ["--enable-gpu", "--use-angle=" + (process.platform === "win32" ? "d3d11" : "default"), "--ignore-gpu-blocklist"] });
// The GPU loses its context now and then on a long run (the frame comes back empty): a fresh page every few frames, and a retry
let browser = await launch(), page, used = 0;
const fresh = async (hard) => { if (page) await page.close().catch(() => {}); if (hard) { await browser.close().catch(() => {}); await new Promise((r) => setTimeout(r, 2500)); browser = await launch(); } page = await browser.newPage(); page.on("pageerror", (e) => console.log("ERR", e.message)); await page.setContent("<body></body>"); await page.addScriptTag({ content: js }); used = 0; };
const shot = async (file, o) => {
  if (existsSync(file) && statSync(file).size > 20000 && process.env.RESUME) return statSync(file).size;
  for (let k = 0; k < 4; k++) {
    if (!page || used >= 3) await fresh(used >= 3);
    used++;
    const b = await page.evaluate((x) => window.shot(x), o).then((r) => Buffer.from(r, "base64"), () => Buffer.alloc(0));
    if (b.length > 20000) { writeFileSync(file, b); return b.length; }
    console.log("empty frame, again:", file); await new Promise((r) => setTimeout(r, 8000 + k * 8000)); await fresh(true); // the GPU needs a moment before it takes work again
  }
  throw new Error("the GPU keeps failing on " + file);
};
// One move in two parts: first the whole neighbourhood from high up, so its places are read, then the camera flies in to the tower itself.
// Degrees: 0 = from the south, 90 = from the east.
const FRAMES = 72, W = 1600, H = 1040;
const mix = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k);
const view = (u) => { const k = ease(Math.min(1, Math.max(0, (u - 0.12) / 0.88))); return { az: mix(128, 38, 0.18 * u + 0.82 * k), el: mix(47, 11, k), dist: Math.exp(mix(Math.log(1280), Math.log(345), k)), tx: mix(-64, -6, k), ty: mix(-32, 43, k), tz: mix(6, -2, k) }; };
const mode = process.argv[2] || "orbit";
if (mode === "test") {
  mkdirSync(process.argv[3], { recursive: true });
  for (const u of [0, 0.25, 0.5, 0.75, 1]) console.log(u, await shot(`${process.argv[3]}/view-${u * 10}.webp`, { w: W, h: H, ...view(u), n: 24, q: 0.8 }));
} else if (mode === "spots") {
  // where the known places land in every view of the orbit, as shares of the picture: the labels over the model follow it (src/lib/orbit.json)
  const S = { shop: [-203, 18, -2], home: [-100, 30, 68], sport: [-19, 24, -146], school: [-147, 17, -115], road: [-92, 1, -41], center: [-8, 96, -3] };
  await fresh(); const out = {};
  for (const [k, v] of Object.entries(S)) out[k] = [];
  for (let i = 0; i < FRAMES; i++) { const p = await page.evaluate((o, p) => window.project(o, p), { w: W, h: H, ...view(i / (FRAMES - 1)) }, Object.values(S)); Object.keys(S).forEach((k, n) => out[k].push([+(p[n][0] / W).toFixed(4), +(p[n][1] / H).toFixed(4)])); }
  writeFileSync("src/lib/orbit.json", JSON.stringify(out)); console.log("spots", JSON.stringify(out.shop[0]), JSON.stringify(out.center[71]));
} else if (mode === "blue") {
  // the junction at blue hour for the location section, with the lines and points to draw over it (public/media/blue.json)
  const B = { w: 2560, h: 1640, az: 28, el: 36, dist: 780, ty: 0, tx: -62, tz: -22, fov: 30, night: 1, blue: 1, n: 56, q: 0.9 };
  const line = (pts) => pts;
  const seg = (a, b, n = 24) => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, 0.9, a[1] + (b[1] - a[1]) * i / n]);
  const lanes = { jabE: seg([-282, -46], [43, -46], 34), jabW: seg([43, -36], [-282, -36], 34), ramN: seg([50.6, 215], [50.6, -215], 46), ramS: seg([67.2, -215], [67.2, 215], 46) };
  const spots = { center: [-8, 88, -3], mall: [-203, 18, -2], park: [-12, 12, 112], senior: [-100, 30, 68], sport: [-19, 24, -146], school: [-147, 17, -115], ramatayim: [59, 1, 118], jabotinsky: [-112, 1, -41], well: [11, 8, 65], farms: [112, 6, 70] };
  const plot = [[-43, 0.4, -28.5], [40.5, 0.4, -28.5], [40.5, 0.4, 31], [-43, 0.4, 31]];
  await fresh();
  const P = async (pts) => page.evaluate((o, p) => window.project(o, p), B, pts);
  const out = { w: B.w, h: B.h, lanes: {}, spots: {}, plot: await P(plot) };
  // the tower's outline in the picture: the cars of Jabotinsky pass behind it
  const pts = (await P([-31, 15].flatMap((x) => [-23, 19].flatMap((z) => [[x, 0, z], [x, 13, z]])).concat([-30, 8].flatMap((x) => [-20, 12].map((z) => [x, 86, z]))))).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (l) => l.reduce((h, p) => { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) <= (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0])) h.pop(); h.push(p); return h; }, []).slice(0, -1);
  out.tower = [...half(pts), ...half([...pts].reverse())];
  for (const [k, v] of Object.entries(lanes)) out.lanes[k] = await P(v);
  for (const [k, v] of Object.entries(spots)) out.spots[k] = (await P([v]))[0];
  writeFileSync("src/lib/blue.json", JSON.stringify(out));
  if (!process.env.LINES) console.log("blue", await shot("public/media/blue.webp", B));
} else if (mode === "menu") {
  // the lit tower turning with the menu's list (src/components/MenuTower.tsx); then: node scripts/menu-dusk.mjs
  mkdirSync("render/menu", { recursive: true });
  for (let i = 0; i < 31; i++) await shot("render/menu/" + String(i).padStart(2, "0") + ".webp", { w: 1400, h: 910, az: mix(72, 6, i / 30), el: 11, dist: 440, ty: 38, tx: -10, tz: -4, n: 28, q: 0.92, night: 1 });
} else if (mode === "posters") {
  console.log("day", await shot("public/media/tower-day.webp", { w: 2880, h: 1770, az: 38, el: 10, dist: 430, ty: 40, tx: -12, tz: -4, n: 56, q: 0.93 }));
  console.log("night", await shot("public/media/tower-night.webp", { w: 2880, h: 1770, az: 38, el: 10, dist: 430, ty: 40, tx: -12, tz: -4, n: 56, q: 0.93, night: 1 }));
} else {
  mkdirSync("render/d", { recursive: true });
  let d = 0;
  for (let i = 0; i < FRAMES; i++) d += await shot("render/d/" + String(i).padStart(2, "0") + ".webp", { w: W, h: H, ...view(i / (FRAMES - 1)), n: 40, q: 0.92 });
  console.log("orbit MB", (d / 1e6).toFixed(1));
  console.log("poster", await shot("public/media/tower-day.webp", { w: 2560, h: 1574, az: 128, el: 15, dist: 700, ty: 22, tx: -30, tz: -16, n: 48, q: 0.92 }));
  console.log("night", await shot("public/media/tower-night.webp", { w: 2560, h: 1574, az: 128, el: 15, dist: 700, ty: 22, tx: -30, tz: -16, n: 48, q: 0.92, night: 1 }));
}
await browser.close();
