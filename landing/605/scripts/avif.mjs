// Makes the light AVIF versions used by src/components/Pic.tsx. Run after replacing a picture in public/media, then raise V in src/lib/image-loader.ts.
import sharp from "sharp";
import { statSync } from "node:fs";
const D = "public/media/";
// [names, phone width, phone quality, wide version too]
const SETS = [
  [["dusk-west"], 1280, 52, true],
  [["hood-south", "facade-north", "dusk-north", "facade-west", "blue-hood"], 1500, 48, true],
  [["aerial", "street", "hood-east", "dusk-sea", "hood-model", "site-poster"], 1000, 50, false],
  [["blue-lights-a", "blue-lights-b", "night", "day"], 1000, 50, true],
  [["hood-plan", "site-plan", "zoning"], 1100, 58, false],
  [["satellite", "gov-map", "solo", "picker-poster"], 828, 58, false],
];
for (const [names, w, q, wide] of SETS) for (const n of names) {
  const src = sharp(`${D}${n}.webp`);
  await src.clone().resize({ width: w, withoutEnlargement: true }).avif({ quality: q, effort: 7 }).toFile(`${D}${n}-p.avif`);
  if (wide) await src.clone().avif({ quality: 56, effort: 7 }).toFile(`${D}${n}-w.avif`);
  const kb = (f) => Math.round(statSync(D + f).size / 1024) + "K";
  console.log(n.padEnd(14), "webp", kb(n + ".webp"), "phone", kb(n + "-p.avif"), wide ? "wide " + kb(n + "-w.avif") : "");
}
