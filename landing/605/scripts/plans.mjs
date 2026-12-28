// The detailed floor plans for the full-screen view (PlanZoom). Usage: node scripts/plans.mjs <folder with plan-*-4.png, the plans enlarged 4x (super-resolution, or lanczos and a light sharpening)>
import sharp from "sharp";
import { statSync } from "node:fs";
for (const n of ["plan-ground", "plan-typical", "plan-6", "plan-7-a26"]) {
  const s = sharp(`${process.argv[2]}/${n}-4.png`).resize({ width: 2600, withoutEnlargement: true }), o = `public/media/${n}-big`;
  await s.clone().avif({ quality: 52, effort: 6, chromaSubsampling: "4:4:4" }).toFile(o + ".avif");
  await s.clone().webp({ quality: 78, effort: 6 }).toFile(o + ".webp");
  console.log(n, Math.round(statSync(o + ".avif").size / 1024) + "K", Math.round(statSync(o + ".webp").size / 1024) + "K");
}
