// Renders the still picture of the turning building (public/media/solo.webp), from the same code the page runs. Usage: node scripts/solo.mjs
import { build } from "esbuild";
import puppeteer from "puppeteer-core";
import sharp from "sharp";
const js = (await build({ stdin: { contents: 'import { mountSolo, START } from "./src/lib/solo"; window.go = (w, h) => { const c = document.createElement("canvas"), m = mountSolo(c, true); m.size(w, h, 1); m.render(START); return [c.toDataURL("image/png"), m.info()]; };', resolveDir: process.cwd(), loader: "ts" }, bundle: true, write: false, format: "iife" })).outputFiles[0].text;
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("ERR", e.message));
await p.setContent("<body></body>"); await p.addScriptTag({ content: js });
const [url, tris] = await p.evaluate(() => window.go(2200, 2000));
const png = Buffer.from(url.split(",")[1], "base64");
for (const [w, s] of [[1200, ""], [760, "-m"], [320, "-t"]]) console.log(s || "full", (await sharp(png).resize(w).webp({ quality: 80, effort: 6 }).toFile(`public/media/solo${s}.webp`)).size);
console.log("triangles", tris);
await b.close();
