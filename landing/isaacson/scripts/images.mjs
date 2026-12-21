// Makes every picture of the page from its source: name.webp (full), -m.webp (828), -t.webp (320), -p.avif (phone), -w.avif (wide).
// Usage: node scripts/images.mjs <source folder>. Raise V in src/lib/image-loader.ts after replacing a picture.
import sharp from "sharp";
import path from "node:path";
const src = process.argv[2], D = "public/media/";
const SETS = { "hero-view": "hero0.png", "talk-poster": "talk0.png", render: "deck5_2.png", aerial: "deck2_2.png", zoning: "deck3_2.png", tma70: "deck4_2.png", "tower-day": "tower-day.webp", "tower-night": "tower-night.webp" };
for (const [n, f] of Object.entries(SETS)) {
  const im = () => sharp(path.join(src, f)).resize({ width: 1920, withoutEnlargement: true });
  await im().webp({ quality: 82, alphaQuality: 90 }).toFile(D + n + ".webp");
  await im().resize({ width: 828, withoutEnlargement: true }).webp({ quality: 78 }).toFile(D + n + "-m.webp");
  await im().resize({ width: 320, withoutEnlargement: true }).webp({ quality: 74 }).toFile(D + n + "-t.webp");
  await im().resize({ width: 900, withoutEnlargement: true }).avif({ quality: 50, effort: 6 }).toFile(D + n + "-p.avif");
  await im().avif({ quality: 56, effort: 6 }).toFile(D + n + "-w.avif");
  console.log(n);
}
// the picture shown when the page is shared: the model at night on the page's own ink
const night = await sharp(path.join(src, "tower-night.webp")).resize({ height: 600 }).toBuffer();
await sharp({ create: { width: 1200, height: 630, channels: 3, background: "#0f1c22" } }).composite([{ input: night, gravity: "center" }]).jpeg({ quality: 84 }).toFile(D + "og.jpg");
