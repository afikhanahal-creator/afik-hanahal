// Blue hour version of the neighborhood aerial, with a taller sky, plus two transparent layers of lights that the page makes twinkle.
// Usage: node scripts/bluehour.mjs <in> <outDir>   writes blue-hood.webp, blue-lights-a.webp, blue-lights-b.webp
import puppeteer from "puppeteer-core";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
const [, , src, dir] = process.argv;
const chrome = process.env.CHROME_PATH || ["C:/Program Files/Google/Chrome/Application/chrome.exe", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome"].find(existsSync);
const b = await puppeteer.launch({ executablePath: chrome, headless: true, protocolTimeout: 300000 });
const p = await b.newPage(); p.on("console", (m) => console.log(m.text()));
const res = await p.evaluate(async (src) => {
  const im = new Image(); im.src = src; await im.decode();
  const W = 2560, h = Math.round((im.height * W) / im.width), PAD = Math.round(h * 0.6), H = h + PAD, HZ = PAD + Math.round(h * 0.0985);
  const c = new OffscreenCanvas(W, H), g = c.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high";
  g.drawImage(im, 0, PAD, W, h);
  const d = g.getImageData(0, 0, W, H), px = d.data, cl = (x, a = 0, z = 1) => (x < a ? a : x > z ? z : x), ss = (a, z, x) => { const t = cl((x - a) / (z - a)); return t * t * (3 - 2 * t); };
  let seed = 11; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const L = new Float32Array(W * H), C = new Float32Array(W * H); for (let i = 0; i < W * H; i++) { const mx = Math.max(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]), mn = Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]); C[i] = mx ? (mx - mn) / mx : 0; L[i] = (0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]) / 255; }
  // typical sky brightness of every row: what is darker than it is skyline, not sky
  const row = new Float32Array(H).fill(1); for (let y = PAD; y < HZ + 4; y++) { const a = []; for (let x = 0; x < W; x += 9) a.push(L[y * W + x]); a.sort((m, n) => m - n); row[y] = a[(a.length * 0.6) | 0]; }
  const stops = [[0, [7, 14, 44]], [0.35, [16, 32, 84]], [0.68, [38, 72, 142]], [0.88, [92, 124, 186]], [0.97, [196, 158, 164]], [1, [236, 176, 138]]];
  const sky = (t) => { let k = 1; while (k < stops.length - 1 && t > stops[k][0]) k++; const u = cl((t - stops[k - 1][0]) / (stops[k][0] - stops[k - 1][0])); return [0, 1, 2].map((q) => stops[k - 1][1][q] + (stops[k][1][q] - stops[k - 1][1][q]) * u); };
  // thin evening clouds: a few octaves of stretched value noise
  const N = 64, grid = Float32Array.from({ length: N * N }, rnd), vn = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, f = (a, e) => grid[((e % N + N) % N) * N + ((a % N + N) % N)], su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v); return (f(X, Y) * (1 - su) + f(X + 1, Y) * su) * (1 - sv) + (f(X, Y + 1) * (1 - su) + f(X + 1, Y + 1) * su) * sv; };
  for (let y = 0; y < H; y++) {
    const t = cl(y / HZ), S = sky(t);
    for (let x = 0; x < W; x++) {
      const i = y * W + x, l = y < PAD ? 1 : L[i], west = Math.exp(-(((x / W - 0.72) / 0.42) ** 2));
      let cloud = 0; if (y < HZ) { const a = x / 420, e = y / 62; cloud = ss(0.5, 0.82, vn(a, e) * 0.55 + vn(a * 2.1 + 7, e * 2 + 3) * 0.3 + vn(a * 4.3, e * 4) * 0.15) * ss(0.1, 0.5, t) * 0.55; }
      const s = [S[0] * (0.82 + 0.25 * west) + cloud * (70 + 90 * t), S[1] * (0.88 + 0.14 * west) + cloud * (48 + 34 * t), S[2] * (0.95 + 0.05 * west) + cloud * 34];
      // land and sea: moonlit, cool, a little of their own colour left, hazier toward the horizon
      const r = px[i * 4] / 255, G = px[i * 4 + 1] / 255, B = px[i * 4 + 2] / 255, e = Math.pow(l, 1.5), keep = 0.3, far = cl(1 - (y - HZ) / (h * 0.3)), sea = B > r + 0.06 && G > r && y < HZ + h * 0.12 && y > HZ ? 1 : 0;
      const m = [e * (1 - keep) + r ** 1.5 * keep, e * (1 - keep) + G ** 1.5 * keep, e * (1 - keep) + B ** 1.5 * keep];
      const near = 1 - 0.45 * ss(0.45, 1, (y - PAD) / h);
      const land = [6 + m[0] * 74 * near + far * 14, 13 + m[1] * 96 * near + far * 22, 34 + m[2] * 138 * near + far * 38];
      if (sea) { const q = cl(1 - (y - HZ) / (h * 0.1)); land[0] += q * 70 * west; land[1] += q * 44 * west; land[2] += q * 22; }
      // skyline against the sky
      const dark = y < HZ ? cl((row[y] - l - 0.03) * 12) : 0, mix = y < PAD ? 1 : cl((HZ + 3 - y) / 6) * (1 - dark);
      px[i * 4 + 3] = 255;
      const n = (Math.random() - 0.5) * 3;
      for (let q = 0; q < 3; q++) px[i * 4 + q] = cl(s[q] * mix + land[q] * (1 - mix) + n, 0, 255);
    }
  }
  g.putImageData(d, 0, 0);
  const at = (u, v) => { const x = (u * W) | 0, y = (PAD + v * h) | 0; const i = y * W + x; return C[i] < 0.2 ? L[i] : 0; };
  const layers = [0, 1].map(() => { const o = new OffscreenCanvas(W, H), k = o.getContext("2d"); k.globalCompositeOperation = "lighter"; return [o, k]; });
  const cols = ["255,214,150", "255,196,120", "255,236,205", "255,178,96"];
  const dot = (k, x, y, r, a, col = cols[(rnd() * 4) | 0]) => { const f = k.createRadialGradient(x, y, 0, x, y, r * 4.5); f.addColorStop(0, `rgba(${col},${a})`); f.addColorStop(0.22, `rgba(${col},${a * 0.75})`); f.addColorStop(0.4, `rgba(${col},${a * 0.16})`); f.addColorStop(1, `rgba(${col},0)`); k.fillStyle = f; k.fillRect(x - r * 4.5, y - r * 4.5, r * 9, r * 9); };
  const pick = () => layers[rnd() < 0.5 ? 0 : 1][1]; let cnt = 0;
  // the city on the left and the coast villages
  for (let n = 0; n < 5200; n++) { const u = rnd() * 0.5, v = 0.106 + rnd() ** 1.5 * 0.2; if (at(u, v) < 0.6 || (v < 0.145 && u > 0.42)) continue; dot(rnd() < 0.5 ? g : pick(), u * W, PAD + v * h, 0.7 + rnd() * 0.9 * (0.5 + v * 3), 0.35 + rnd() * 0.6); cnt++; }
  for (let n = 0; n < 900; n++) { const u = 0.82 + rnd() * 0.18, v = 0.32 + rnd() * 0.13; if (at(u, v) < 0.72) continue; dot(pick(), u * W, PAD + v * h, 1.4, 0.7); cnt++; }
  // windows of the planned neighborhood: small rectangles on the bright facades
  for (let v = 0.13; v < 0.41; v += 0.0105) for (let u = 0.342; u < 0.765; u += 0.0042) {
    const uu = u + (rnd() - 0.5) * 0.0012; if (at(uu, v) < 0.42 || rnd() > 0.42) continue;
    const i = (((PAD + v * h) | 0) * W + ((uu * W) | 0)) * 4; if (Math.abs(px[i] - px[i + 2]) < 22 && px[i] < 40) continue;
    const k = rnd() < 0.45 ? g : pick(), x = uu * W, y = PAD + (v + (rnd() - 0.5) * 0.003) * h, col = cols[(rnd() * 3) | 0], a = 0.55 + rnd() * 0.45;
    k.fillStyle = `rgba(${col},${a})`; k.fillRect(x, y, 3.200, 3.800); dot(k, x + 1.600, y + 1.900, 2.200, 0.22, col); cnt++;
  }
  // street lamps along the roads (points measured on the picture, 0..1)
  const roads = [[[0, 0.855], [0.2, 0.765], [0.25, 0.735]], [[0.39, 0.725], [0.6, 0.705], [1, 0.685]], [[0.292, 0.665], [0.284, 0.57], [0.3, 0.51], [0.332, 0.457], [0.375, 0.41]], [[0.394, 0.422], [0.482, 0.437], [0.6, 0.433], [0.696, 0.38], [0.803, 0.267]], [[0.482, 1], [0.696, 0.926], [1, 0.831]], [[0.292, 1], [0.3, 0.855]]];
  for (const r of roads) for (let s = 1; s < r.length; s++) { const [a, e] = [r[s - 1], r[s]], len = Math.hypot(e[0] - a[0], (e[1] - a[1]) * 0.53), n = Math.max(2, Math.round(len / 0.034)); for (let q = 0; q < n; q++) { const u = a[0] + ((e[0] - a[0]) * q) / n, v = a[1] + ((e[1] - a[1]) * q) / n; dot(g, u * W, PAD + v * h, 1 + v * 1.500, 0.95, "255,200,130"); dot(g, u * W, PAD + v * h, 7 + v * 9, 0.22, "255,176,96"); } }
  console.log(`${W}x${H} horizon ${(HZ / H).toFixed(4)} pad ${(PAD / H).toFixed(4)} lights ${cnt}`);
  const enc = async (o, q) => { const u = new Uint8Array(await (await o.convertToBlob({ type: "image/webp", quality: q })).arrayBuffer()); let s = ""; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
  return [await enc(c, 0.84), await enc(layers[0][0], 0.6), await enc(layers[1][0], 0.6)];
}, `data:image/${src.endsWith("png") ? "png" : "webp"};base64,${readFileSync(src).toString("base64")}`);
["blue-hood", "blue-lights-a", "blue-lights-b"].forEach((n, i) => writeFileSync(`${dir}/${n}.webp`, Buffer.from(res[i], "base64")));
await b.close();
