// The page's files of the restored rendering: node scripts/render-fix.mjs <png from render-fix.py>. Then raise V in src/lib/image-loader.ts.
import sharp from "sharp";
const D = "public/media/render", im = () => sharp(process.argv[2]);
await im().webp({ quality: 90 }).toFile(D + ".webp"); await im().avif({ quality: 70, effort: 6 }).toFile(D + "-w.avif"); await im().resize(2200).avif({ quality: 62, effort: 6 }).toFile(D + "-p.avif");
await im().resize(828).webp({ quality: 82 }).toFile(D + "-m.webp"); await im().resize(320).webp({ quality: 78 }).toFile(D + "-t.webp");
