// Pre-renders the medical center's orbit into render/d (then: node scripts/pack.mjs render).  Usage: node scripts/render.mjs [test <dir>|orbit]
import { build } from "esbuild";
import puppeteer from "puppeteer-core";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
const chrome = process.env.CHROME_PATH || ["C:/Program Files/Google/Chrome/Application/chrome.exe", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome"].find(existsSync);
const js = (await build({ entryPoints: ["scripts/stage.ts"], bundle: true, write: false, format: "iife" })).outputFiles[0].text;
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, protocolTimeout: 900000, args: ["--enable-gpu", "--use-angle=" + (process.platform === "win32" ? "d3d11" : "default"), "--ignore-gpu-blocklist"] });
const page = await browser.newPage();
page.on("console", (m) => console.log("page:", m.text())); page.on("pageerror", (e) => console.log("ERR", e.message));
await page.setContent("<body></body>"); await page.addScriptTag({ content: js });
const shot = async (file, o) => { const b = Buffer.from(await page.evaluate((x) => window.shot(x), o), "base64"); writeFileSync(file, b); return b.length; };
// From high over the junction, looking down at the whole plot, around and down to the height of the podium. Degrees: 0 = from the south, 90 = from the east.
const FRAMES = 72, W = 1600, H = 1040;
const view = (u) => ({ az: 165 - 150 * u, el: 12 + 30 * (1 - u) ** 1.4, dist: 620 + 190 * (1 - u) ** 1.4, ty: 30 - 14 * (1 - u) ** 1.4, tx: -22, tz: 4 });
const mode = process.argv[2] || "orbit";
if (mode === "test") {
  mkdirSync(process.argv[3], { recursive: true });
  for (const u of [0, 0.3, 0.6, 1]) console.log(u, await shot(`${process.argv[3]}/view-${u * 10}.webp`, { w: W, h: H, ...view(u), n: 24, q: 0.8 }));
} else {
  mkdirSync("render/d", { recursive: true });
  let d = 0;
  for (let i = 0; i < FRAMES; i++) d += await shot("render/d/" + String(i).padStart(2, "0") + ".webp", { w: W, h: H, ...view(i / (FRAMES - 1)), n: 64, q: 0.92 });
  console.log("orbit MB", (d / 1e6).toFixed(1));
  console.log("poster", await shot("public/media/tower-day.webp", { w: 2560, h: 1574, az: 128, el: 13, dist: 560, ty: 26, tx: -24, tz: 4, n: 160, q: 0.92 }));
  console.log("night", await shot("public/media/tower-night.webp", { w: 2560, h: 1574, az: 128, el: 13, dist: 560, ty: 26, tx: -24, tz: 4, n: 160, q: 0.92, night: 1 }));
}
await browser.close();
