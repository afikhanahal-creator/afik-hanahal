// Opens the page in every browser engine and checks that the 3D, or its stand-in, is there. Runs in GitHub Actions (605-browsers.yml): B=<address> node browsers.mjs <engine,...>
import * as pw from "playwright";
const U = process.env.B ?? "http://localhost:8000/605-Havatzelet-HaSharon-Netanya/", want = process.argv[2].split(","), D = pw.devices;
const ALL = {
  chrome: [pw.chromium, { viewport: { width: 1440, height: 900 } }], "chrome-android": [pw.chromium, D["Pixel 7"]],
  firefox: [pw.firefox, { viewport: { width: 1440, height: 900 } }], "firefox-private": [pw.firefox, { viewport: { width: 1440, height: 900 } }, { "privacy.resistFingerprinting": true }], "firefox-no-webgl": [pw.firefox, { viewport: { width: 1440, height: 900 } }, { "webgl.disabled": true }],
  safari: [pw.webkit, { viewport: { width: 1440, height: 900 } }], iphone: [pw.webkit, D["iPhone 13"]], ipad: [pw.webkit, D["iPad Pro 11"]],
};
let bad = 0; const say = (ok, n, s) => { if (!ok) bad++; console.log(`::${ok ? "notice" : "error"} title=${process.platform} ${n}::${s}`); };
for (const n of want) {
  const [eng, opt, prefs] = ALL[n]; let b;
  try {
    b = await eng.launch(prefs ? { firefoxUserPrefs: prefs } : {}); const p = await (await b.newContext(opt)).newPage(), err = [];
    p.on("pageerror", (e) => err.push(String(e.message).slice(0, 120)));
    const t = Date.now(); await p.goto(U, { waitUntil: "load", timeout: 60000 }); const load = Date.now() - t; await p.waitForTimeout(2000);
    const gpu = await p.evaluate(() => { const g = document.createElement("canvas").getContext("webgl2"); if (!g) return "none"; const d = navigator.userAgent.includes("Firefox") ? null : g.getExtension("WEBGL_debug_renderer_info"); return String(g.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : g.RENDERER)); });
    const go = (s) => p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); window.scrollTo({ top: r.top + scrollY - (innerHeight - r.height) / 2, behavior: "instant" }); }, s);
    const till = async (f) => { const t = Date.now(); while (Date.now() - t < 15000) { if (await p.evaluate(f)) return Date.now() - t; await p.waitForTimeout(80); } return null; };
    await p.evaluate(() => { [...document.querySelectorAll(".solo")].find((e) => e.offsetWidth).id = "xsolo"; });
    await go("#xsolo"); const solo = await till(() => document.querySelector("#xsolo").dataset.on === "true");
    const kind = await p.evaluate(() => (document.querySelector("#xsolo canvas") ? "live" : document.querySelector("#xsolo video") ? "film" : "picture"));
    await go("#units > div"); await p.waitForTimeout(700); await p.evaluate(() => [...document.querySelectorAll("#units button")].find((b) => /תלת.ממד/.test(b.textContent))?.click());
    const pick = await till(() => document.querySelector("#units canvas") && !document.querySelector(".unit-still"));
    await p.evaluate(() => document.querySelector("#units .unit").click()); await p.waitForTimeout(2500);
    const unit = await p.evaluate(() => { const i = document.querySelector(".unit-view"); return i ? (i.complete && i.naturalWidth > 0 ? "picture" : "broken") : document.querySelector("#units canvas") ? "live" : "none"; });
    const open = await p.evaluate(() => !!document.querySelector("#units dl")), soft = (process.platform === "linux" && n === "safari") || /none|swiftshader|llvmpipe|software/i.test(gpu);
    // with a graphics card everything is live; without one the film (or, in Safari, the picture) and the apartment pictures stand in
    const ok = !err.length && open && unit !== "none" && unit !== "broken" && (soft || (kind === "live" && solo !== null && pick !== null));
    say(ok, n, `load ${load}ms, building ${kind} ${solo ?? "-"}ms, picker ${pick ?? "-"}ms, apartment ${unit}, gpu ${gpu.slice(0, 70)}${err.length ? ", errors: " + err.slice(0, 3).join(" / ") : ""}`);
  } catch (e) { say(false, n, e.message.split("\n")[0].slice(0, 250)); }
  await b?.close();
}
process.exit(bad ? 1 : 0);
