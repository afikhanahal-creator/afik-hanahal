// Writes the 3D model as model/isaacson-medical-center.glb: opens in Blender (File > Import > glTF 2.0), in Windows' 3D Viewer and in any 3D program.
// Usage: node scripts/export-glb.mjs
import { build } from "esbuild";
import puppeteer from "puppeteer-core";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
const chrome = process.env.CHROME_PATH || ["C:/Program Files/Google/Chrome/Application/chrome.exe", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome"].find(existsSync);
const js = (await build({ entryPoints: ["scripts/glb-entry.ts"], bundle: true, write: false, format: "iife" })).outputFiles[0].text;
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, protocolTimeout: 600000 });
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.setContent("<body></body>"); await page.addScriptTag({ content: js });
const b = Buffer.from(await page.evaluate(() => window.glb()), "base64");
mkdirSync("model", { recursive: true });
writeFileSync("model/isaacson-medical-center.glb", b);
console.log("glb MB", (b.length / 1e6).toFixed(1));
await browser.close();
