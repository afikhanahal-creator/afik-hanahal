// Makes every picture of the page from its source: name.webp (full), -m.webp (828), -t.webp (320), -p.avif (phone), -w.avif (wide).
// Usage: node scripts/images.mjs <source folder>. Raise V in src/lib/image-loader.ts after replacing a picture.
import sharp from "sharp";
import path from "node:path";
const src = process.argv[2], D = "public/media/";
const SETS = { "hero-view": "hero0.png", "talk-poster": "talk0.png", render: "up/render4x-clean.jpg", aerial: "deck2_2.png", zoning: "deck3_2.png", tma70: "deck4_2.png", "tower-day": "tower-day.webp", "tower-night": "tower-night.webp", blue: "blue.webp" };
// the model's own renders come at 4K: they keep it on a big screen; the blue scene fills a phone screen sideways, so its phone file is wider
const BIG = new Set(["tower-day", "tower-night", "blue"]), PHONE = { blue: 2000, render: 2200 };
for (const [n, f] of Object.entries(SETS)) {
  // the rendering came at 640 px and was enlarged 4x with an AI upscaler (up/render4x.jpg)
  const base = path.join(src, f);
  const im = () => { const x = sharp(base).resize({ width: BIG.has(n) ? 3840 : 2560, withoutEnlargement: true }); return n === "render" ? x.sharpen({ sigma: 0.9, m1: 0.6, m2: 1.6 }).modulate({ saturation: 1.05 }).linear(1.05, -6) : x; };
  await im().webp({ quality: 90, alphaQuality: 95, smartSubsample: true }).toFile(D + n + ".webp");
  await im().resize({ width: 828, withoutEnlargement: true }).webp({ quality: 84 }).toFile(D + n + "-m.webp");
  await im().resize({ width: 320, withoutEnlargement: true }).webp({ quality: 80 }).toFile(D + n + "-t.webp");
  await im().resize({ width: PHONE[n] ?? 1200, withoutEnlargement: true }).avif({ quality: n === "render" ? 66 : 58, effort: 6 }).toFile(D + n + "-p.avif");
  await im().avif({ quality: n === "render" ? 72 : 64, effort: 6 }).toFile(D + n + "-w.avif");
  console.log(n);
}
// the picture shown when the page is shared: the model at night on the page's own ink
const night = await sharp(path.join(src, "tower-night.webp")).resize({ height: 600 }).toBuffer();
await sharp({ create: { width: 1200, height: 630, channels: 3, background: "#0f1c22" } }).composite([{ input: night, gravity: "center" }]).jpeg({ quality: 84 }).toFile(D + "og.jpg");
