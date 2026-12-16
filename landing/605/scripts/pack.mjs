// Packs the orbit renders for the web: AVIF for every current browser, the small WebP set as the fallback. Usage: node scripts/pack.mjs <seqDir>
// Rendered again? Publish under a new folder name (here and in src/lib/frames.ts): /media/orbit is cached for a year.
import sharp from "sharp";
import { mkdirSync, readdirSync, copyFileSync } from "node:fs";
const src = process.argv[2], out = "public/media/orbit";
for (const k of ["d", "m", "fallback"]) mkdirSync(`${out}/${k}`, { recursive: true });
const sizes = await Promise.all(readdirSync(`${src}/d`).map(async (f) => {
  const n = f.replace(".webp", ".avif");
  const d = (await sharp(`${src}/d/${f}`).avif({ quality: 42, effort: 6 }).toFile(`${out}/d/${n}`)).size;
  const m = (await sharp(`${src}/d/${f}`).resize(820).avif({ quality: 40, effort: 6 }).toFile(`${out}/m/${n}`)).size;
  copyFileSync(`${src}/m/${f}`, `${out}/fallback/${f}`);
  return [d, m];
}));
console.log("KB desktop, phone:", [0, 1].map((k) => (sizes.reduce((a, x) => a + x[k], 0) / 1024) | 0).join(", "));
