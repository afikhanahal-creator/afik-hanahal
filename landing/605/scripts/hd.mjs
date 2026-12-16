// The neighborhood picture in HD and the faint view behind the 3D model. Usage: node scripts/hd.mjs <hood-south original .png> <the same enlarged 3x or more .png>
import sharp from "sharp";
const D = "public/media/", [, , orig, big] = process.argv;
// the original's own colours and edges, with the enlarged file laid over it at 60%: crisp without the painted look of the enlargement alone
const H = 1760, { width: w0, height: h0 } = await sharp(orig).metadata(), w = Math.round((w0 / h0) * H);
const base = await sharp(orig).removeAlpha().resize(w, H, { fit: "fill", kernel: "lanczos3" }).sharpen({ sigma: 1.1, m1: 0.4, m2: 1.4 }).png().toBuffer();
const over = await sharp(await sharp(big).removeAlpha().resize(w, H, { fit: "fill", kernel: "lanczos3" }).png().toBuffer()).ensureAlpha(0.6).png().toBuffer();
const a = await sharp(base).composite([{ input: over }]).removeAlpha().png().toBuffer();
// the phone shows it at 4:5 (Break.tsx, tall)
const cut = Math.round(H * 0.84);
await sharp(a).extract({ left: Math.round((w - cut) / 2), top: 0, width: cut, height: H }).resize({ height: 1640 }).avif({ quality: 58, effort: 7 }).toFile(D + "hood-south-v.avif");
await sharp(a).resize(2560).avif({ quality: 52, effort: 7 }).toFile(D + "hood-south-w.avif");
await sharp(a).resize(1500).avif({ quality: 50, effort: 7 }).toFile(D + "hood-south-p.avif");
await sharp(a).resize(2560).webp({ quality: 80, effort: 6 }).toFile(D + "hood-south.webp");
await sharp(a).resize(828).webp({ quality: 80 }).toFile(D + "hood-south-m.webp");
await sharp(a).resize(320).webp({ quality: 78 }).toFile(D + "hood-south-t.webp");
const e = sharp(D + "hood-east.webp").modulate({ saturation: 1.1 });
await e.clone().webp({ quality: 70 }).toFile(D + "stage-place.webp");
await e.clone().avif({ quality: 40, effort: 7 }).toFile(D + "stage-place-w.avif");
await e.clone().extract({ left: 1000, top: 25, width: 520, height: 760 }).resize(1040).avif({ quality: 40, effort: 7 }).toFile(D + "stage-place-p.avif");
