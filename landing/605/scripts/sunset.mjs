// Re-lights an existing render to sunset: new sky, warm / violet light, lit windows. The buildings themselves are untouched.
// Usage: node scripts/sunset.mjs <in> <out.webp> <horizon 0..1> [--crop x,y,w,h] [--sun x] [--no-windows] [--mask: write only the cut-out of everything that is not sky] [--hazy: distant skyline, tint instead of cutting] [--seed n] [--q .84]
import puppeteer from "puppeteer-core";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
const [, , src, out, hz, ...rest] = process.argv;
const opt = (n) => { const i = rest.indexOf("--" + n); return i < 0 ? null : rest[i + 1] ?? true; };
const chrome = process.env.CHROME_PATH || ["C:/Program Files/Google/Chrome/Application/chrome.exe", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome"].find(existsSync);
const b = await puppeteer.launch({ executablePath: chrome, headless: true, protocolTimeout: 300000 });
const p = await b.newPage(); p.on("console", (m) => console.log(m.text()));
const r = await p.evaluate(async (o) => {
  const im = new Image(); im.src = o.src; await im.decode();
  const c0 = o.crop || [0, 0, im.width, im.height], W = Math.max(1920, c0[2]) > 1920 ? 1920 : 1920, H = Math.round((c0[3] * W) / c0[2]), N = W * H;
  const cv = new OffscreenCanvas(W, H), g = cv.getContext("2d", { willReadFrequently: true });
  g.imageSmoothingQuality = "high"; g.drawImage(im, ...c0, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H), px = d.data;
  const cl = (x, a = 0, z = 1) => (x < a ? a : x > z ? z : x), F = () => new Float32Array(N);
  // three box passes ~ gaussian
  const blur = (a, s) => {
    let A = a; const rad = Math.max(1, Math.round(s * 0.97));
    for (let k = 0; k < 3; k++) for (const hor of [true, false]) {
      const B = F(), n = hor ? W : H, m = hor ? H : W, st = hor ? 1 : W, ot = hor ? W : 1;
      for (let j = 0; j < m; j++) { let sum = 0; const at = (i) => A[j * ot + cl(i, 0, n - 1) * st]; for (let i = -rad; i <= rad; i++) sum += at(i); for (let i = 0; i < n; i++) { B[j * ot + i * st] = sum / (2 * rad + 1); sum += at(i + rad + 1) - at(i - rad); } }
      A = B;
    }
    return A;
  };
  const lum = F(), sat = F(), hue = F();
  for (let i = 0; i < N; i++) {
    const r = px[i * 4] / 255, G = px[i * 4 + 1] / 255, B = px[i * 4 + 2] / 255, M = Math.max(r, G, B), m = Math.min(r, G, B), c = M - m;
    lum[i] = 0.2126 * r + 0.7152 * G + 0.0722 * B; sat[i] = M ? c / M : 0;
    hue[i] = !c ? 0 : 60 * (M === r ? ((G - B) / c + 6) % 6 : M === G ? (B - r) / c + 2 : (r - G) / c + 4);
  }
  // sky = blue / hazy pixels reachable from the top without crossing an edge
  const ls = blur(lum, 1), sky = new Float32Array(N), q = new Int32Array(N); let a = 0, z = 0;
  const ok = (i) => {
    const y = (i / W) | 0, x = i % W; if (y > o.hz * H || x < 1 || x > W - 2) return y <= o.hz * H && lum[i] > 0.2;
    const u = y ? i - W : i, e = Math.abs(ls[i + 1] - ls[i - 1]) + Math.abs(ls[i + W] - ls[u]);
    // the plaster is a violet grey (hue 220+), the sky a cyan blue (hue under 217): that separates them where brightness can't
    return sat[i] > o.smin && hue[i] > 180 && hue[i] < 217 && lum[i] > 0.2 && e < 0.09;
  };
  for (let x = 0; x < W; x++) if (ok(x)) { sky[x] = 1; q[z++] = x; }
  while (a < z) { const i = q[a++], x = i % W; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && !sky[j] && ok(j)) { sky[j] = 1; q[z++] = j; } }
  // clouds: patches that are not sky yet never reach the ground belong to the sky
  { const seen = new Uint8Array(N), lim = Math.floor(o.hz * H);
    for (let s0 = 0; s0 < lim * W; s0++) if (!sky[s0] && !seen[s0]) {
      a = 0; z = 0; q[z++] = s0; seen[s0] = 1; let low = false;
      while (a < z) { const i = q[a++], x = i % W, y = (i / W) | 0; if (y >= lim - 1) { low = true; continue; } for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && !sky[j] && !seen[j]) { seen[j] = 1; q[z++] = j; } }
      let lm = 0; for (let k = 0; k < z; k++) lm += lum[q[k]];
      if (!low && lm / z > 0.45) for (let k = 0; k < z; k++) sky[q[k]] = 1;
    } }
  const grown = blur(sky, 2); for (let i = 0; i < N; i++) sky[i] = grown[i] > 0.42 ? 1 : 0; // close pinholes and reach the edges
  const soft = blur(sky, 1), M = F(); for (let i = 0; i < N; i++) M[i] = o.hazy ? cl((o.hz * H - ((i / W) | 0)) / 10) : cl((soft[i] - 0.35) / 0.55);
  let ms = 0, mc = 0; for (let i = 0; i < N; i++) if (sky[i]) { ms += lum[i]; mc++; }
  const fill = F(); for (let i = 0; i < N; i++) fill[i] = sky[i] || o.hazy ? lum[i] : ms / mc;
  const base = blur(fill, W * 0.05);
  // windows: dark neutral patches of a plausible size, about 70% switched on
  const glow = F(); let count = 0;
  if (o.win) {
    let seed = o.seed; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const dk = new Uint8Array(N);
    for (let i = 0; i < N; i++) { const R = px[i * 4], G = px[i * 4 + 1], B = px[i * 4 + 2]; dk[i] = lum[i] < 0.34 && lum[i] > 0.05 && sat[i] < 0.5 && !(G > R + 5 && G > B + 4) && i / W < o.wmax * H && M[i] < 0.1 ? 1 : 0; }
    const er = blur(Float32Array.from(dk), 1), core = new Uint8Array(N); for (let i = 0; i < N; i++) core[i] = er[i] > 0.6 ? 1 : 0;
    for (let s = 0; s < N; s++) if (core[s] === 1) {
      a = 0; z = 0; q[z++] = s; core[s] = 2; let x0 = W, x1 = 0, y0 = H, y1 = 0;
      while (a < z) { const i = q[a++], x = i % W, y = (i / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < N && core[j] === 1) { core[j] = 2; q[z++] = j; } }
      const w = x1 - x0 + 1, h = y1 - y0 + 1;
      // a window has frames, curtains and reflections in it; a flat patch is a wall in shade
      let mu = 0, va = 0; for (let k = 0; k < z; k++) mu += lum[q[k]]; mu /= z; for (let k = 0; k < z; k++) va += (lum[q[k]] - mu) ** 2; va = Math.sqrt(va / z);
      if (va > 0.035 && w > 6 && w < 62 && h > 16 && h < 96 && h > w * 0.75 && z / (w * h) > 0.5 && rnd() < o.lit) {
        const v = 0.5 + rnd() * 0.5; count++;
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * W + x; if (lum[i] < 0.62 && !(px[i * 4 + 1] > px[i * 4] + 8 && px[i * 4 + 1] > px[i * 4 + 2] + 6)) glow[i] = v * (0.72 + 0.28 * ((y - y0) / h)); }
      }
    }
  }
  const g1 = blur(glow, 1.2), b1 = blur(glow, 14), b2 = blur(glow, 46);
  const stops = [[0, [0.15, 0.17, 0.39]], [0.3, [0.34, 0.28, 0.53]], [0.55, [0.66, 0.42, 0.58]], [0.76, [0.94, 0.58, 0.49]], [0.92, [1, 0.74, 0.48]], [1, [1, 0.83, 0.6]]];
  const ramp = (t, s) => { let k = 1; while (k < s.length - 1 && t > s[k][0]) k++; const u = cl((t - s[k - 1][0]) / (s[k][0] - s[k - 1][0])); return [0, 1, 2].map((c) => s[k - 1][1][c] + (s[k][1][c] - s[k - 1][1][c]) * u); };
  const clouds = [[0, [0.66, 0.46, 0.6]], [0.5, [0.98, 0.6, 0.54]], [1, [1, 0.84, 0.64]]];
  const warm = [1.2, 0.82, 0.6], cool = [0.46, 0.42, 0.66], ws = [0.98, 0.52, 0.18], bl = [0.5, 0.24, 0.08], sg = [1, 0.72, 0.36], sh = [0.55, 0.28, 0.08], hc = [0.17, 0.085, 0.05];
  if (o.mask) for (let i = 0; i < N; i++) { px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = 255; px[i * 4 + 3] = 255 * (1 - M[i]); }
  else for (let y = 0; y < H; y++) {
    const yn = y / H, t = cl(yn / o.hz), G = ramp(t, stops), C = ramp(t, clouds);
    for (let x = 0; x < W; x++) {
      const i = y * W + x, xn = x / W, lr = (px[i * 4] / 255) ** 2.2, lg = (px[i * 4 + 1] / 255) ** 2.2, lb = (px[i * 4 + 2] / 255) ** 2.2, L = 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
      const k = cl((L - 0.04) / 0.6) ** 0.8, m = M[i];
      const cloud = m ? cl((lum[i] - base[i]) * 2.1 + 0.08) * cl(1.5 - sat[i] * 2.4) * 0.8 : 0;
      const ax = ((xn - o.sun) * W) / H, sd = o.sun === null ? 9 : Math.hypot(ax, (yn - o.hz * 0.93) * 1.5), sunG = o.sun === null ? 0 : Math.exp(-sd * 5), disc = o.sun === null ? 0 : cl((0.02 - Math.hypot(ax, yn - o.hz * 0.86)) / 0.003);
      const side = o.sun === null ? 0 : Math.exp(-Math.abs(xn - o.sun) * 3.2), hz = Math.exp(-(((yn - o.hz) / 0.12) ** 2)) * (o.sun === null ? 0.35 : 0.8);
      const v = 1 - 0.16 * cl(((xn - 0.5) ** 2 + (yn - 0.5) ** 2) * 2), noise = (Math.random() - 0.5) * 0.012, lin = [lr, lg, lb];
      for (let c = 0; c < 3; c++) {
        let s = 0; if (m) { s = G[c] * (1 - cloud) + C[c] * cloud; s = 1 - (1 - s) * (1 - cl(sunG * sg[c] * 0.85)); s = s * (1 - disc) + [1, 0.95, 0.8][c] * disc; if (o.hazy) s *= cl(lum[i] / base[i], 0.45, 1.04); }
        let e = cl(L + (lin[c] - L) * 0.82) * (cool[c] * (1 - k) + warm[c] * k) * 0.82 * (1 + side * sh[c]) + hz * hc[c];
        e += g1[i] * (0.5 + 0.9 * cl(lum[i] * 1.8)) * ws[c] * 0.95 + (b1[i] * 0.5 + b2[i] * 0.45) * bl[c] * 0.4;
        e = cl(e > 0.75 ? 0.75 + (e - 0.75) / (1 + (e - 0.75) * 2) : e) ** (1 / 2.2);
        px[i * 4 + c] = 255 * cl((e * (1 - m) + s * m) * v + noise);
      }
    }
  }
  g.putImageData(d, 0, 0);
  console.log(`${W}x${H}, sky ${((mc / N) * 100) | 0}%, ${count} windows lit`);
  const u = new Uint8Array(await (await cv.convertToBlob({ type: "image/webp", quality: o.q })).arrayBuffer()); let s = ""; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s);
}, { src: `data:image;base64,${readFileSync(src).toString("base64")}`.replace("image;", src.endsWith("png") ? "image/png;" : src.endsWith("webp") ? "image/webp;" : "image/jpeg;"), hz: +hz, crop: opt("crop")?.split(",").map(Number) ?? null, sun: opt("sun") === null ? null : +opt("sun"), win: !rest.includes("--no-windows"), wmax: +(opt("wmax") ?? 0.79), hazy: rest.includes("--hazy"), mask: rest.includes("--mask"), smin: +(opt("smin") ?? 0.04), lit: +(opt("lit") ?? 0.65), seed: +(opt("seed") ?? 3), q: +(opt("q") ?? 0.84) });
writeFileSync(out, Buffer.from(r, "base64")); await b.close();
