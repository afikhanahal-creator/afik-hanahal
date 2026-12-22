// The picture people see when the page's link is shared (WhatsApp, Facebook ...): public/media/share2-{he,en}.jpg, 1200x630.
// Run: node scripts/og.mjs. WhatsApp keeps a picture by its address, so after a change give the files a new name here and in Document.tsx.
import puppeteer from "puppeteer-core";
import sharp from "sharp";
import { readFileSync, statSync } from "node:fs";
const D = "public/media/", b64 = (f, t) => `data:${t};base64,${readFileSync(f).toString("base64")}`;
const font = (w) => `@font-face{font-family:N;font-weight:${w};src:url(${b64(`public/fonts/narkiss-asaf-${w}.woff2`, "font/woff2")})}`;
const html = (he) => `<style>${font(400)}${font(700)}
*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;overflow:hidden;position:relative;font-family:N;color:#fff;background:#12251e}
.p{position:absolute;inset:0;background:url(${b64(D + "render.webp", "image/webp")}) no-repeat;background-size:1230px auto;background-position:-6px 0;filter:contrast(1.06) saturate(1.05)}
.s{position:absolute;inset:0;background:linear-gradient(to left,#0f2019 0 36%,#0f2019ee 46%,#0f201999 56%,#0f201900 70%),linear-gradient(to top,#0f2019b3,#0f201900 30%)}
.t{position:absolute;top:0;bottom:0;right:64px;width:${he ? 500 : 520}px;display:flex;flex-direction:column;justify-content:center}
.a{font-weight:700;font-size:${he ? 87 : 62}px;line-height:1;letter-spacing:-.01em;white-space:nowrap}.b{font-weight:700;font-size:${he ? 127 : 112}px;line-height:1;letter-spacing:-.015em;white-space:nowrap}
.l{width:72px;height:4px;border-radius:9px;background:#9cc3b4;margin:30px 0 24px}.c{font-size:40px;line-height:1.25;font-weight:700;color:#9cc3b4}.d{font-size:29px;white-space:nowrap;line-height:1.35;margin-top:6px}
.g{position:absolute;bottom:34px;right:64px;font-size:22px;opacity:.85}.logo{position:absolute;left:40px;bottom:32px;height:84px;filter:drop-shadow(0 2px 10px #000a)}</style>
<body dir="${he ? "rtl" : "ltr"}"><div class="p"></div><div class="s"></div><div class="t">${he
  ? `<div class="a">מרכז רפואי</div><div class="b">איזקסון</div><div class="l"></div><div class="c">הוד השרון</div><div class="d">ז׳בוטינסקי פינת דרך רמתיים</div>`
  : `<div class="b">Isaacson</div><div class="a">Medical Center</div><div class="l"></div><div class="c">Hod HaSharon</div><div class="d">Jabotinsky at Derech Ramatayim</div>`}</div>
<div class="g">${he ? "הדמיה. תכנון מבוקש, טרם אושר" : "Rendering. A requested plan, not yet approved"}</div><img class="logo" src="${b64(D + "logo-afik-white.webp", "image/webp")}"></body>`;
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
for (const l of ["he", "en"]) {
  const p = await b.newPage(); await p.setViewport({ width: 1200, height: 630, deviceScaleFactor: 2 }); await p.setContent(html(l === "he"), { waitUntil: "load" }); await p.evaluate(() => document.fonts.ready.then(() => 1));
  const f = `${D}share2-${l}.jpg`; await sharp(await p.screenshot({ type: "png" })).resize(1200, 630).jpeg({ quality: 84, mozjpeg: true, chromaSubsampling: "4:4:4" }).toFile(f);
  console.log(f, Math.round(statSync(f).size / 1024) + "K"); await p.close();
}
await b.close();
