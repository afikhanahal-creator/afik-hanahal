// Pre-renders the building visuals into render/, then run scripts/pack.mjs render.  Usage: node scripts/render.mjs [test <dir>|orbit|all]
import { build } from "esbuild";
import puppeteer from "puppeteer-core";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";

const chrome = process.env.CHROME_PATH || ["C:/Program Files/Google/Chrome/Application/chrome.exe", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome"].find(existsSync);
const js = (await build({ entryPoints: ["scripts/stage.ts"], bundle: true, write: false, format: "iife" })).outputFiles[0].text;
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, protocolTimeout: 600000, args: ["--enable-gpu", "--use-angle=" + (process.platform === "win32" ? "d3d11" : "default"), "--ignore-gpu-blocklist"] });
const page = await browser.newPage();
page.on("console", (m) => console.log("page:", m.text())); page.on("pageerror", (e) => console.log("ERR", e.message));
await page.setContent("<body></body>"); await page.addScriptTag({ content: js });
const shot = async (file, o) => { const b = Buffer.from(await page.evaluate((x) => window.shot(x), o), "base64"); writeFileSync(file, b); return b.length; };
mkdirSync("render/d", { recursive: true });

// The camera comes down as the page is scrolled: from a view over the roofs to the height of the lower floors, while it goes around the plot.
// It ends on the sunny west front. Degrees: 0 = from the south, -90 = from the west.
const FRAMES = 72, W = 1600, H = 1040;
const view = (u) => ({ az: 163 - 225 * u, el: 13 + 35 * (1 - u) ** 1.5, dist: 270 + 24 * (1 - u) ** 1.5, ty: 14 - 26 * (1 - u) ** 1.5 });
if ((process.argv[2] || "all") === "test") {
  for (const u of [0, 0.05, 0.1, 0.15, 0.2, 0.5, 1]) { const t = Date.now(); console.log(u, await shot(`${process.argv[3]}/view-${u * 10}.webp`, { w: W, h: H, ...view(u), n: 48, q: 0.8 }), Date.now() - t); }
} else {
  let d = 0;
  for (let i = 0; i < FRAMES; i++) d += await shot("render/d/" + String(i).padStart(2, "0") + ".webp", { w: W, h: H, ...view(i / (FRAMES - 1)), n: 64, q: 0.92 });
  console.log("orbit MB", (d / 1e6).toFixed(1));
  if (process.argv[2] === "orbit") { await browser.close(); process.exit(); }
  const dn = { w: 1920, h: 1180, az: -104, el: 13, dist: 250, ty: 11, n: 128, q: 0.8 };
  console.log("day", await shot("public/media/day.webp", dn), "night", await shot("public/media/night.webp", { ...dn, night: 1 }));
  console.log("poster", await shot("public/media/picker-poster.webp", { w: 1400, h: 1000, az: 58, el: 26, dist: 330, ty: 9, n: 96, q: 0.8 }));
}
await browser.close();
