// A sketch map of the Sharon and the centre for the area pages: the coast and the towns sit at their real coordinates (WGS84), projected
// flat, so distances between them are right; nothing else is drawn and the map says it is a sketch. The names are HTML links over the
// drawing, so they stay readable on a phone. Pure, built at build time, tested in area-map.test.mjs.
const COAST = [[31.86, 34.70], [31.93, 34.715], [31.99, 34.734], [32.024, 34.739], [32.054, 34.749], [32.08, 34.765], [32.1, 34.773], [32.14, 34.788], [32.165, 34.797], [32.195, 34.807], [32.235, 34.818], [32.28, 34.833], [32.33, 34.847], [32.37, 34.859], [32.42, 34.872], [32.5, 34.889], [32.57, 34.905], [32.65, 34.924], [32.75, 34.948]]
// at = where the name stands next to its dot: r(ight) l(eft) t(op) b(ottom); page = an area page of ours
export const TOWNS = {
  netanya: { ll: [32.321, 34.857], r: 2.3, at: 'r', he: 'נתניה', en: 'Netanya', page: 1 },
  'even-yehuda': { ll: [32.269, 34.888], r: 0.9, at: 'r', he: 'אבן יהודה', en: 'Even Yehuda' },
  'kfar-yona': { ll: [32.317, 34.935], r: 1, at: 'b', he: 'כפר יונה', en: 'Kfar Yona' },
  raanana: { ll: [32.184, 34.871], r: 1.5, at: 't', he: 'רעננה', en: "Ra'anana", page: 1 },
  'kfar-saba': { ll: [32.178, 34.907], r: 1.7, at: 'r', he: 'כפר סבא', en: 'Kfar Saba', page: 1 },
  'hod-hasharon': { ll: [32.15, 34.888], r: 1.6, at: 'b', he: 'הוד השרון', en: 'Hod Hasharon', page: 1 },
  herzliya: { ll: [32.166, 34.838], r: 1.7, at: 'l', he: 'הרצליה', en: 'Herzliya', page: 1 },
  'ramat-hasharon': { ll: [32.14, 34.839], r: 1.2, at: 'l', he: 'רמת השרון', en: 'Ramat Hasharon', page: 1 },
  'petah-tikva': { ll: [32.088, 34.886], r: 2, at: 'r', he: 'פתח תקווה', en: 'Petah Tikva' },
  'tel-aviv': { ll: [32.078, 34.787], r: 2.7, at: 'r', he: 'תל אביב', en: 'Tel Aviv' },
  rishon: { ll: [31.968, 34.79], r: 2.3, at: 'r', he: 'ראשון לציון', en: 'Rishon LeZion' },
  hadera: { ll: [32.434, 34.919], r: 1.8, at: 'r', he: 'חדרה', en: 'Hadera' },
  'or-yam': { ll: [32.506, 34.902], r: 0.9, at: 'r', he: 'אור ים', en: 'Or Yam' },
  yehud: { ll: [32.033, 34.888], r: 1, at: 'r', he: 'יהוד', en: 'Yehud' },
  'beer-yaakov': { ll: [31.942, 34.837], r: 1.1, at: 'r', he: 'באר יעקב', en: "Be'er Ya'akov" },
}
const KM_LAT = 110.9, KM_LON = 94.2   // one degree in km at 32°
/** the views: centre and height in km; ratio = width / height */
const VIEWS = {
  hub: { c: [32.229, 34.857], h: 31, ratio: 0.8, show: ['netanya', 'even-yehuda', 'raanana', 'kfar-saba', 'hod-hasharon', 'herzliya', 'ramat-hasharon'] },
  'sharon-region': { c: [32.233, 34.858], h: 31, ratio: 1.12, show: ['netanya', 'even-yehuda', 'kfar-yona', 'raanana', 'kfar-saba', 'hod-hasharon', 'herzliya', 'ramat-hasharon'] },
  'central-israel': { c: [32.033, 34.832], h: 26, ratio: 1.12, show: ['tel-aviv', 'petah-tikva', 'rishon', 'yehud', 'beer-yaakov'] },
  netanya: { c: [32.30, 34.878], h: 15, ratio: 1.12 },
}
const town = id => ({ c: [TOWNS[id].ll[0], TOWNS[id].ll[1] + (id === 'herzliya' || id === 'ramat-hasharon' ? 0.012 : 0)], h: 13.5, ratio: 1.12 })
/** the view that holds these towns, with room for their names */
function around(ids) {
  const la = ids.map(i => TOWNS[i].ll[0]), lo = ids.map(i => TOWNS[i].ll[1]), h = Math.max(24, (Math.max(...la) - Math.min(...la)) * KM_LAT + 13)
  return { c: [(Math.max(...la) + Math.min(...la)) / 2, (Math.max(...lo) + Math.min(...lo)) / 2 + 0.01], h, ratio: Math.max(0.62, Math.min(1.1, 34 / h)), show: ids }
}
/** the town of a listing's place name ("יהוד-מונסון" is Yehud); '' when it isn't on the map */
export const townOf = name => { const v = String(name || '').trim(); return v ? Object.keys(TOWNS).find(k => TOWNS[k].he === v) || Object.keys(TOWNS).find(k => v.startsWith(TOWNS[k].he)) || '' : '' }
/** a town as its blocks: small plots on a turned grid inside its circle, always the same ones for the same town */
function blocks(s, x, y, r, k, on) {
  let seed = [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)
  const step = Math.max(9, 0.52 * k), turn = Math.round(rnd() * 34 - 17), R = r * k, tones = on ? ['#3f4eb0', '#3f4eb0', '#2b3585', '#d3a763'] : ['#a9b5f0', '#b9c3f3', '#cfd6fa', '#e6d5b3']
  let out = ''
  for (let i = -R; i <= R; i += step) for (let j = -R; j <= R; j += step) {
    const d = Math.hypot(i, j) / R, a = rnd(), b = rnd(), c = rnd()
    if (d > 0.98 || a < Math.max(0.05, (d - 0.55) * 1.5)) continue
    out += `<rect x="${n1(i - step * 0.4)}" y="${n1(j - step * 0.4)}" width="${n1(step * (b > 0.82 ? 0.38 : 0.8))}" height="${n1(step * (c > 0.82 ? 0.38 : 0.8))}" fill="${tones[Math.floor(c * 3.99)]}"/>`
  }
  return `<g class="tn${on ? ' on' : ''}" data-t="${s}" transform="translate(${n1(x)} ${n1(y)}) rotate(${turn})">${out}</g>`
}
const n1 = n => Math.round(n * 10) / 10

export function areaMap(id = 'hub', { lang = 'he', href = () => '', copy, title = '', counts = null, sel = '' }) {
  // counts = { town: how many } → the listings' own view: as much of the map as holds those towns, each name a link with its number
  const v = counts ? around(Object.keys(counts)) : VIEWS[id] || town(id), H = 600, W = Math.round(H * v.ratio), k = H / v.h
  const P = ([la, lo]) => [W / 2 + (lo - v.c[1]) * KM_LON * k, H / 2 - (la - v.c[0]) * KM_LAT * k]
  const pts = COAST.map(P), line = pts.map((p, i) => {
    if (!i) return `M${n1(p[0])} ${n1(p[1])}`
    const a = pts[i - 2] || pts[i - 1], b = pts[i - 1], d = pts[i + 1] || p   // a smooth line through the points (Catmull-Rom)
    return `C${n1(b[0] + (p[0] - a[0]) / 6)} ${n1(b[1] + (p[1] - a[1]) / 6)} ${n1(p[0] - (d[0] - b[0]) / 6)} ${n1(p[1] - (d[1] - b[1]) / 6)} ${n1(p[0])} ${n1(p[1])}`
  }).join('')
  const first = pts[0], last = pts[pts.length - 1]
  const shift = (dx) => `<path d="${line}" transform="translate(${-dx} ${n1(dx * 0.18)})" fill="none" stroke="#8b98dd" stroke-width="1.2" opacity="${n1(1 - dx / 70)}"/>`
  const seen = Object.entries(TOWNS).filter(([s, t]) => { const [x, y] = P(t.ll); return (!v.show || v.show.includes(s)) && x > 40 && x < W - 40 && y > 24 && y < H - 40 })
  const on = s => s === (counts ? sel : id)
  const blots = seen.map(([s, t]) => { const [x, y] = P(t.ll); return blocks(s, x, y, t.r, k, on(s)) }).join('')
  const bar = (v.h > 20 ? 5 : 2) * k
  const svg = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false"><rect width="${W}" height="${H}" fill="#f7f1e4"/><path d="${line}L-20 ${n1(last[1])}L-20 ${n1(first[1])}Z" fill="#c5ccf6"/>${[10, 22, 36, 52].map(shift).join('')}<path d="${line}" fill="none" stroke="#1c2050" stroke-width="2"/>${blots}</svg>`
  const labels = seen.map(([s, t]) => {
    const [x, y] = P(t.ll), u = counts || (t.page && !on(s)) ? href(s) : '', cls = `tl${v.h > 20 ? ' ' + t.at : ''}${on(s) ? ' on' : ''}`, st = `left:${n1(Math.min(86, Math.max(14, x / W * 100)))}%;top:${n1(y / H * 100)}%`
    return u ? `<a class="${cls}" data-t="${s}" href="${u}" style="${st}"${counts && on(s) ? ' aria-current="true"' : ''}><span>${t[lang]}${counts ? ` <i>${counts[s]}</i>` : ''}</span></a>` : `<span class="${cls}" style="${st}"><span>${t[lang]}</span></span>`
  }).join('')
  return `<div class="map" style="aspect-ratio:${W}/${H}"${title ? ` role="group" aria-label="${title}"` : ''}>${svg}${labels}<span class="ms">${copy.sea}</span><span class="mk" dir="${lang === 'en' ? 'ltr' : 'rtl'}" style="width:${n1(bar / W * 100)}%">${v.h > 20 ? 5 : 2} ${copy.km}</span><span class="mc">${copy.map}</span></div>`
}
