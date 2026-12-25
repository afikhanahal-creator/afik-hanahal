// Packs the orbit renders for the web: AVIF for every current browser, a small WebP set as the fallback. Usage: node scripts/pack.mjs render
// Rendered again? Publish under a new folder name (here and in src/lib/frames.ts): /media/orbit is cached for a year.
import sharp from "sharp";
import { mkdirSync, readdirSync } from "node:fs";
const src = process.argv[2], out = "public/media/orbit/v7";
for (const k of ["d", "m", "fallback"]) mkdirSync(`${out}/${k}`, { recursive: true });
let d = 0, m = 0, cut = [];
for (const f of readdirSync(`${src}/d7`)) {
  const n = f.replace(".webp", ".avif"), im = () => sharp(`${src}/d7/${f}`);
  d += (await im().avif({ quality: 56, effort: 6 }).toFile(`${out}/d/${n}`)).size;
  m += (await im().resize(1280).sharpen({ sigma: 0.6 }).avif({ quality: 50, effort: 6 }).toFile(`${out}/m/${n}`)).size;
  await im().resize(720).webp({ quality: 68 }).toFile(`${out}/fallback/${f}`);
  // the model must never touch the edge of its picture
  const { data, info } = await im().extractChannel(3).raw().toBuffer({ resolveWithObject: true }), { width: w, height: h } = info;
  let hit = 0;
  for (let x = 0; x < w; x++) hit += +(data[x] > 8) + +(data[(h - 1) * w + x] > 8);
  for (let y = 0; y < h; y++) hit += +(data[y * w] > 8) + +(data[y * w + w - 1] > 8);
  if (hit) cut.push(f);
}
console.log("KB desktop, phone:", (d / 1024) | 0, (m / 1024) | 0, "cut at the edge:", cut.join(" ") || "none");
