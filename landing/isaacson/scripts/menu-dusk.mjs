// The lighter versions of the menu's background (after scripts/menu-dusk.py).
import sharp from "sharp";
import { mkdirSync, readdirSync } from "node:fs";
const f = "public/media/menu-dusk", s = sharp(f + ".webp");
await s.clone().avif({ quality: 52 }).toFile(f + "-w.avif"); await s.clone().resize({ height: 1300 }).avif({ quality: 50 }).toFile(f + "-p.avif");
await s.clone().resize({ width: 828 }).webp({ quality: 78 }).toFile(f + "-m.webp"); await s.clone().resize({ width: 320 }).webp({ quality: 74 }).toFile(f + "-t.webp");
// the turning tower (after: node scripts/render.mjs menu). Rendered again? A new folder name here and in MenuTower.tsx
for (const k of ["d", "m"]) mkdirSync(`public/media/orbit/menu2/${k}`, { recursive: true });
for (const n of readdirSync("render/menu2")) { const im = () => sharp("render/menu2/" + n), o = n.replace("webp", "avif"); await im().avif({ quality: 52 }).toFile("public/media/orbit/menu2/d/" + o); await im().resize(900).avif({ quality: 46 }).toFile("public/media/orbit/menu2/m/" + o); }
