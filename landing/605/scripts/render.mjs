// Pre-renders the building visuals into public/media/seq.  Usage: node scripts/render.mjs [test|all]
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
mkdirSync("public/media/seq/d", { recursive: true }); mkdirSync("public/media/seq/m", { recursive: true });

const FRAMES = 72, START = -62; // degrees, 0 = from the south, -90 = from the west
const orbit = { el: 22, dist: 292, ty: 12 };
if ((process.argv[2] || "all") === "test") {
  let t = Date.now();
  console.log(await shot(process.argv[3] + "/day.webp", { w: 1280, h: 860, az: START, ...orbit, n: 48, q: 0.8 }), Date.now() - t, await page.evaluate(() => window.gpu()));
  console.log(await shot(process.argv[3] + "/night.webp", { w: 1280, h: 860, az: START, ...orbit, night: 1, n: 48, q: 0.8 }));
  console.log(await shot(process.argv[3] + "/close.webp", { w: 1280, h: 860, az: -118, el: 14, dist: 190, ty: 13, n: 48, q: 0.8 }));
} else {
  let d = 0, m = 0;
  for (let i = 0; i < FRAMES; i++) {
    const az = START + (i * 360) / FRAMES, f = String(i).padStart(2, "0") + ".webp";
    d += await shot("public/media/seq/d/" + f, { w: 1280, h: 860, az, ...orbit, n: 64, q: 0.72 });
    m += await shot("public/media/seq/m/" + f, { w: 640, h: 430, az, ...orbit, n: 48, q: 0.68 });
  }
  console.log("orbit MB desktop/mobile", (d / 1e6).toFixed(1), (m / 1e6).toFixed(1));
  const dn = { w: 1920, h: 1180, az: -104, el: 13, dist: 250, ty: 11, n: 128, q: 0.8 };
  console.log("day", await shot("public/media/day.webp", dn), "night", await shot("public/media/night.webp", { ...dn, night: 1 }));
  console.log("poster", await shot("public/media/picker-poster.webp", { w: 1400, h: 1000, az: 58, el: 26, dist: 330, ty: 9, n: 96, q: 0.8 }));
}
await browser.close();
