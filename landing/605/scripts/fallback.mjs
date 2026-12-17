// Films the live models for browsers without a graphics card: solo-spin.webm (clear background) and one picture per apartment. Run after a change in lib/model.ts.
import puppeteer from "puppeteer-core"; import { buildSync } from "esbuild"; import { mkdtempSync, writeFileSync } from "node:fs"; import { spawnSync } from "node:child_process"; import { tmpdir } from "node:os"; import path from "node:path"; import { createRequire } from "node:module";
const sharp = createRequire(import.meta.url)("sharp");
const js = buildSync({ stdin: { contents: `import { mountSolo, START } from "./src/lib/solo"; import { mountPicker } from "./src/lib/picker"; import { UNITS } from "./src/lib/data"; Object.assign(window, { mountSolo, START, mountPicker, UNITS });`, resolveDir: process.cwd(), loader: "ts" }, bundle: true, write: false, alias: { "@": "./src" } }).outputFiles[0].text;
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--ignore-gpu-blocklist", "--use-angle=d3d11"] });
const p = await b.newPage(); p.on("pageerror", (e) => console.log(e.message)); await p.setViewport({ width: 1200, height: 840 });
await p.setContent("<style>body{margin:0}.x{position:relative;width:1200px;height:840px}canvas{position:absolute;inset:0;width:100%;height:100%}</style><div class=x></div>"); await p.addScriptTag({ content: js });
const dir = mkdtempSync(path.join(tmpdir(), "spin-")), N = 480;
await p.evaluate(async () => { window.c = document.createElement("canvas"); window.m = mountSolo(c, true); m.size(1408, 1280, 1); await m.warm(); });
for (let i = 0; i < N; i++) writeFileSync(path.join(dir, `${String(i).padStart(4, "0")}.png`), Buffer.from((await p.evaluate((a) => { m.render(START + a); return c.toDataURL("image/png"); }, (i / N) * Math.PI * 2)).split(",")[1], "base64"));
spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "20", "-i", path.join(dir, "%04d.png"), "-vf", "scale=704:640:flags=lanczos", "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "0", "-crf", "36", "-row-mt", "1", "-g", "60", "-auto-alt-ref", "0", "public/media/solo-spin.webm"], { stdio: "inherit" });
await p.evaluate(() => { m.dispose(); window.k = mountPicker(document.querySelector(".x"), [], { pick() {}, hover() {}, ready() { window.ok = 1; }, lost() {} }); });
await p.waitForFunction("window.ok");
for (const id of await p.evaluate(() => UNITS.map((u) => u.id))) {
  await p.evaluate((id) => k.set({ sel: id, hover: null, night: false, explore: false }), id); await new Promise((r) => setTimeout(r, 3500));
  const s = sharp(await p.screenshot({ omitBackground: true, type: "png" }));
  await s.clone().webp({ quality: 80 }).toFile(`public/media/unit-${id}.webp`); await s.clone().avif({ quality: 55 }).toFile(`public/media/unit-${id}.avif`);
}
await b.close(); console.log("done");
