// The neighborhood picture in HD and the faint view behind the 3D model. Usage: node scripts/hd.mjs <hood-south enlarged 3x or more .png>
import sharp from "sharp";
const D = "public/media/", big = process.argv[2];
// the enlarged file is calmer in colour: less neon green, softer edges
const im = () => sharp(big).resize({ width: 3600, withoutEnlargement: true }).modulate({ saturation: 0.88 }).linear(0.97, 5);
const a = await im().png().toBuffer({ resolveWithObject: true }), { width: w, height: h } = a.info;
const cut = Math.round(h * 0.76);
await sharp(a.data).extract({ left: Math.round((w - cut) / 2), top: 0, width: cut, height: h }).avif({ quality: 46, effort: 7 }).toFile(D + "hood-south-v.avif");
await sharp(a.data).resize(2560).webp({ quality: 80, effort: 6 }).toFile(D + "hood-south.webp");
await sharp(a.data).resize(828).webp({ quality: 78 }).toFile(D + "hood-south-m.webp");
await sharp(a.data).resize(320).webp({ quality: 76 }).toFile(D + "hood-south-t.webp");
const e = sharp(D + "hood-east.webp").modulate({ saturation: 1.1 });
await e.clone().webp({ quality: 70 }).toFile(D + "stage-place.webp");
await e.clone().avif({ quality: 40, effort: 7 }).toFile(D + "stage-place-w.avif");
await e.clone().extract({ left: 1000, top: 25, width: 520, height: 760 }).resize(1040).avif({ quality: 40, effort: 7 }).toFile(D + "stage-place-p.avif");
