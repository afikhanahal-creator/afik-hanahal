// Pre-renders the medical center's orbit into render/d (then: node scripts/pack.mjs render).  Usage: node scripts/render.mjs [test <dir>|orbit]
import { build } from "esbuild";
import puppeteer from "puppeteer-core";
import { mkdirSync, writeFileSync, existsSync, statSync } from "node:fs";
const chrome = process.env.CHROME_PATH || ["C:/Program Files/Google/Chrome/Application/chrome.exe", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome"].find(existsSync);
const js = (await build({ entryPoints: ["scripts/stage.ts"], bundle: true, write: false, format: "iife" })).outputFiles[0].text;
const launch = () => puppeteer.launch({ executablePath: chrome, headless: true, protocolTimeout: 900000, args: ["--enable-gpu", "--use-angle=" + (process.platform === "win32" ? "d3d11" : "default"), "--ignore-gpu-blocklist"] });
// The GPU loses its context now and then on a long run (the frame comes back empty): a fresh page every few frames, and a retry
let browser = await launch(), page, used = 0;
const fresh = async (hard) => { if (page) await page.close().catch(() => {}); if (hard) { await browser.close().catch(() => {}); browser = await launch(); } page = await browser.newPage(); page.on("pageerror", (e) => console.log("ERR", e.message)); await page.setContent("<body></body>"); await page.addScriptTag({ content: js }); used = 0; };
const shot = async (file, o) => {
  if (existsSync(file) && statSync(file).size > 20000 && process.env.RESUME) return statSync(file).size;
  for (let k = 0; k < 4; k++) {
    if (!page || used >= 8) await fresh(used >= 8);
    used++;
    const b = await page.evaluate((x) => window.shot(x), o).then((r) => Buffer.from(r, "base64"), () => Buffer.alloc(0));
    if (b.length > 20000) { writeFileSync(file, b); return b.length; }
    console.log("empty frame, again:", file); await fresh(true);
  }
  throw new Error("the GPU keeps failing on " + file);
};
// From high over the junction, looking down at the whole plot, around and down to the height of the podium. Degrees: 0 = from the south, 90 = from the east.
const FRAMES = 72, W = 1600, H = 1040;
const view = (u) => ({ az: 165 - 150 * u, el: 14 + 30 * (1 - u) ** 1.4, dist: 700 + 210 * (1 - u) ** 1.4, ty: 26 - 12 * (1 - u) ** 1.4, tx: -6, tz: -30 });
const mode = process.argv[2] || "orbit";
if (mode === "test") {
  mkdirSync(process.argv[3], { recursive: true });
  for (const u of [0, 0.3, 0.6, 1]) console.log(u, await shot(`${process.argv[3]}/view-${u * 10}.webp`, { w: W, h: H, ...view(u), n: 24, q: 0.8 }));
} else if (mode === "blue") {
  // the junction at blue hour for the location section, with the lines and points to draw over it (public/media/blue.json)
  const B = { w: 2560, h: 1640, az: 28, el: 33, dist: 560, ty: 0, tx: -8, tz: -40, fov: 30, night: 1, blue: 1, n: 96, q: 0.9 };
  const line = (pts) => pts;
  const seg = (a, b, n = 24) => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, 0.9, a[1] + (b[1] - a[1]) * i / n]);
  const lanes = { jabE: seg([-150, -46], [43, -46]), jabW: seg([43, -36], [-150, -36]), ramN: seg([50.6, 150], [50.6, -215], 40), ramS: seg([67.2, -215], [67.2, 150], 40) };
  const spots = { center: [-8, 88, -3], mall: [-4, 34, -178], park: [-12, 12, 108], senior: [-88, 40, 40], ramatayim: [59, 1, 118], jabotinsky: [-112, 1, -41], well: [11, 8, 65], farms: [112, 6, 70] };
  const plot = [[-43, 0.4, -28.5], [40.5, 0.4, -28.5], [40.5, 0.4, 31], [-43, 0.4, 31]];
  await fresh();
  const P = async (pts) => page.evaluate((o, p) => window.project(o, p), B, pts);
  const out = { w: B.w, h: B.h, lanes: {}, spots: {}, plot: await P(plot) };
  for (const [k, v] of Object.entries(lanes)) out.lanes[k] = await P(v);
  for (const [k, v] of Object.entries(spots)) out.spots[k] = (await P([v]))[0];
  writeFileSync("src/lib/blue.json", JSON.stringify(out));
  console.log("blue", await shot("public/media/blue.webp", B));
} else if (mode === "posters") {
  console.log("day", await shot("public/media/tower-day.webp", { w: 3840, h: 2360, az: 140, el: 15, dist: 640, ty: 22, tx: -6, tz: -26, n: 96, q: 0.93 }));
  console.log("night", await shot("public/media/tower-night.webp", { w: 3840, h: 2360, az: 140, el: 15, dist: 640, ty: 22, tx: -6, tz: -26, n: 96, q: 0.93, night: 1 }));
} else {
  mkdirSync("render/d", { recursive: true });
  let d = 0;
  for (let i = 0; i < FRAMES; i++) d += await shot("render/d/" + String(i).padStart(2, "0") + ".webp", { w: W, h: H, ...view(i / (FRAMES - 1)), n: 64, q: 0.92 });
  console.log("orbit MB", (d / 1e6).toFixed(1));
  console.log("poster", await shot("public/media/tower-day.webp", { w: 2560, h: 1574, az: 140, el: 15, dist: 640, ty: 22, tx: -6, tz: -26, n: 160, q: 0.92 }));
  console.log("night", await shot("public/media/tower-night.webp", { w: 2560, h: 1574, az: 140, el: 15, dist: 640, ty: 22, tx: -6, tz: -26, n: 160, q: 0.92, night: 1 }));
}
await browser.close();
