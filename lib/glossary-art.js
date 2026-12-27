// The glossary's drawings: one small axonometric plate per term, and the town on the cover. An axonometric (parallel lines stay
// parallel, nothing is foreshortened) is how architects explain a building. The colours are Afik Hanahal's own: indigo, periwinkle, sand, bronze.
// Everything here is a string of SVG made at build time: no library, no request but the plate itself. Pure, tested in
// glossary-art.test.mjs (a term without a plate fails the build).
export const INK = '#1c2050'
export const Z = {
  white: '#ffffff', paper: '#f8f5ef', shade: '#e4e0ea', deep: '#bdbbd0',
  green: '#cdd6bd', leaf: '#8ba784', sky: '#cdd6fb', water: '#93a3ec', yellow: '#ecd29c', orange: '#d3a763', coral: '#7f8cdb',
  lilac: '#b9c3f3', brand: '#3f4eb0', brown: '#dcc9a9', road: '#d8d6e0',
  pop: '#82f67f',   // the brand's green: only the mark that says what the drawing is about (a pin, a badge, the sign), never a building
}
const C = 0.866, S = 0.5
const f = n => Math.round(n * 10) / 10
/** a colour a little darker (k < 0) or lighter — the two shaded sides of a volume */
export function tone(hex, k) {
  const n = parseInt(hex.slice(1), 16), to = k < 0 ? 0x1c2050 : 0xffffff, a = Math.abs(k)
  const ch = s => Math.round(((n >> s) & 255) * (1 - a) + ((to >> s) & 255) * a)
  return '#' + [16, 8, 0].map(s => ch(s).toString(16).padStart(2, '0')).join('')
}

/** A drawing surface: u = pixels per unit, ox / oy = where the origin sits. Things are collected and painted back to front. */
export function stage({ u = 22, ox = 240, oy = 120 } = {}) {
  const items = []
  let n = 0
  const box = [1e9, 1e9, -1e9, -1e9]
  const seen = (a, b) => { if (a < box[0]) box[0] = a; if (b < box[1]) box[1] = b; if (a > box[2]) box[2] = a; if (b > box[3]) box[3] = b }
  const P = (x, y, z = 0) => { const a = f(ox + (x - y) * C * u), b = f(oy + (x + y) * S * u - z * u); seen(a, b); return [a, b] }
  const pts = a => a.map(p => P(...p).join(',')).join(' ')
  const poly = (a, fill, o = {}) => `<polygon points="${pts(a)}" fill="${fill}"${o.none ? '' : ` stroke="${o.stroke || INK}" stroke-width="${o.w || 1.4}" stroke-linejoin="round"`}${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${o.op ? ` opacity="${o.op}"` : ''}/>`
  const line = (a, o = {}) => `<polyline points="${pts(a)}" fill="none" stroke="${o.stroke || INK}" stroke-width="${o.w || 1.4}" stroke-linecap="round" stroke-linejoin="round"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>`
  const add = (key, svg, id) => { items.push({ key, svg, id, n: n++ }); return api }

  /** windows on the two visible faces; r = the right face (along x, at y+d), l = the left one (along y, at x+w) */
  const windows = (x, y, z, w, d, h, { cols = [3, 3], rows = 3, fill = Z.white, m = 0.18, skip } = {}) => {
    let out = ''
    const rh = h / rows
    for (let r = 0; r < rows; r++) {
      const z0 = z + r * rh + rh * 0.3, z1 = z + r * rh + rh * 0.78
      for (let c = 0; c < cols[0]; c++) {
        if (skip && skip('r', c, r)) continue
        const cw = w / cols[0], a = x + c * cw + cw * m, b = x + (c + 1) * cw - cw * m
        out += poly([[a, y + d, z0], [b, y + d, z0], [b, y + d, z1], [a, y + d, z1]], fill, { w: 0.9 })
      }
      for (let c = 0; c < cols[1]; c++) {
        if (skip && skip('l', c, r)) continue
        const cw = d / cols[1], a = y + c * cw + cw * m, b = y + (c + 1) * cw - cw * m
        out += poly([[x + w, a, z0], [x + w, b, z0], [x + w, b, z1], [x + w, a, z1]], tone(fill, -0.08), { w: 0.9 })
      }
    }
    return out
  }
  const boxSvg = (x, y, z, w, d, h, c, o = {}) => {
    const e = { dash: o.dash, w: o.w, op: o.op, stroke: o.stroke }
    if (o.ghost) {   // an outline only: what may be built, or what used to stand here
      const g = { dash: o.dash || '4 4', w: 1.3, stroke: o.stroke }
      return `<g>${poly([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], o.fill || 'none', g)}${line([[x, y + d, z + h], [x, y + d, z], [x + w, y + d, z], [x + w, y, z], [x + w, y, z + h]], g)}${line([[x + w, y + d, z + h], [x + w, y + d, z]], g)}</g>`
    }
    return poly([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]], o.right || tone(c, -0.06), e)
      + poly([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]], o.left || tone(c, -0.2), e)
      + poly([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], o.top || c, e)
      + (o.win ? windows(x, y, z, w, d, h, o.win) : '')
  }
  const key = (x, y, w = 0, d = 0, z = 0) => x + w / 2 + y + d / 2 + z * 0.01
  const api = {
    P, poly, line, add, bounds: () => box.slice(), reach: seen, boxSvg, windows,
    raw: (k, svg, id) => add(k, svg, id),
    /** the slab everything stands on */
    slab: (x, y, w, d, c = Z.paper, o = {}) => add(o.k ?? -99, boxSvg(x, y, -0.35, w, d, 0.35, c, o), o.id),
    flat: (a, c, o = {}) => add(o.k ?? -50, poly(a.map(p => [p[0], p[1], p[2] ?? 0.001]), c, o), o.id),
    rect: (x, y, w, d, c, o = {}) => api.flat([[x, y, o.z], [x + w, y, o.z], [x + w, y + d, o.z], [x, y + d, o.z]], c, o),
    path: (a, o = {}) => add(o.k ?? -40, line(a, o), o.id),
    box: (x, y, z, w, d, h, c = Z.white, o = {}) => add(o.k ?? key(x, y, w, d, z), boxSvg(x, y, z, w, d, h, c, o), o.id),
    /** a pitched-roof house: ridge along x (or along y with o.turn) */
    house: (x, y, w = 2, d = 2, h = 1.1, roof = Z.orange, o = {}) => {
      const r = o.rise || 0.8, z = o.z || 0, wall = o.wall || Z.white, v = 0.12
      let s = boxSvg(x, y, z, w, d, h, wall)
      if (o.turn) {
        const mx = x + w / 2
        s += poly([[x, y + d, z + h], [x + w, y + d, z + h], [mx, y + d, z + h + r]], tone(wall, -0.06))
        s += poly([[mx, y - v, z + h + r], [mx, y + d + v, z + h + r], [x + w + v, y + d + v, z + h - 0.08], [x + w + v, y - v, z + h - 0.08]], tone(roof, -0.12))
        s += poly([[mx, y - v, z + h + r], [mx, y + d + v, z + h + r], [x - v, y + d + v, z + h - 0.08], [x - v, y - v, z + h - 0.08]], roof)
      } else {
        const my = y + d / 2
        s += poly([[x + w, y, z + h], [x + w, y + d, z + h], [x + w, my, z + h + r]], tone(wall, -0.2))
        s += poly([[x - v, my, z + h + r], [x + w + v, my, z + h + r], [x + w + v, y - v, z + h - 0.08], [x - v, y - v, z + h - 0.08]], tone(roof, 0.25))
        s += poly([[x - v, my, z + h + r], [x + w + v, my, z + h + r], [x + w + v, y + d + v, z + h - 0.08], [x - v, y + d + v, z + h - 0.08]], roof)
      }
      const dz = z + Math.min(0.72, h * 0.7)
      s += poly([[x + w * 0.62, y + d, z], [x + w * 0.82, y + d, z], [x + w * 0.82, y + d, dz], [x + w * 0.62, y + d, dz]], o.door || Z.brand, { w: 1 })
      s += poly([[x + w * 0.16, y + d, z + h * 0.35], [x + w * 0.46, y + d, z + h * 0.35], [x + w * 0.46, y + d, z + h * 0.76], [x + w * 0.16, y + d, z + h * 0.76]], Z.sky, { w: 1 })
      s += poly([[x + w, y + d * 0.3, z + h * 0.35], [x + w, y + d * 0.7, z + h * 0.35], [x + w, y + d * 0.7, z + h * 0.76], [x + w, y + d * 0.3, z + h * 0.76]], tone(Z.sky, -0.12), { w: 1 })
      return add(o.k ?? key(x, y, w, d, z), s, o.id)
    },
    tree: (x, y, s = 1, c = Z.leaf, o = {}) => {
      const [a, b] = P(x, y, o.z || 0), r = f(0.42 * u * s), t = f(0.75 * u * s); seen(a, b - t - r * 1.5)
      return add(o.k ?? x + y, `<g><path d="M${a} ${b}v-${t}" stroke="${INK}" stroke-width="1.3"/><circle cx="${a}" cy="${f(b - t - r * 0.5)}" r="${r}" fill="${c}" stroke="${INK}" stroke-width="1.3"/></g>`, o.id)
    },
    person: (x, y, c = Z.brand, o = {}) => {
      const [a, b] = P(x, y, o.z || 0), h = u * (o.s || 0.62)
      return add(o.k ?? x + y + 0.05, `<g stroke="${INK}" stroke-width="1.2"><path d="M${f(a - h * 0.26)} ${b}v-${f(h * 0.62)}a${f(h * 0.26)} ${f(h * 0.26)} 0 0 1 ${f(h * 0.52)} 0v${f(h * 0.62)}z" fill="${c}"/><circle cx="${a}" cy="${f(b - h * 1.14)}" r="${f(h * 0.24)}" fill="${o.hat ? Z.yellow : '#fff'}"/>${o.hat ? `<path d="M${f(a - h * 0.36)} ${f(b - h * 1.12)}h${f(h * 0.72)}" stroke-width="1.6"/>` : ''}</g>`, o.id)
    },
    /** type lying on the ground (plane 'g') or standing on the right-hand face (plane 'r') */
    text: (x, y, z, str, size = 1, o = {}) => {
      const [a, b] = P(x, y, z), m = o.plane === 'r' ? [C, S, 0, 1] : o.plane === 'l' ? [C, -S, 0, 1] : [C, S, -C, S]
      return add(o.k ?? 90, `<text transform="matrix(${m.join(' ')} ${a} ${b})" font-family="Rubik,Arial,sans-serif" font-weight="${o.weight || 600}" font-size="${f(size * u)}" text-anchor="${o.anchor || 'middle'}" direction="ltr" fill="${o.fill || INK}">${str}</text>`, o.id)
    },
    /** a sheet of paper lying (z) or floating; lines = ruled rows [from, to, colour?] in 0..1 */
    sheet: (x, y, z, w, d, rows = [], o = {}) => {
      let s = boxSvg(x, y, z - 0.07, w, d, 0.07, o.fill || Z.white)
      rows.forEach(([a, b, t, c, th]) => { const yy = y + d * t; s += c ? poly([[x + w * a, yy, z], [x + w * b, yy, z], [x + w * b, yy + (th || 0.34), z], [x + w * a, yy + (th || 0.34), z]], c, { w: 0.9 }) : line([[x + w * a, yy, z], [x + w * b, yy, z]], { w: 1.5 }) })
      return add(o.k ?? key(x, y, w, d, z), s, o.id)
    },
    dim: (a, b, o = {}) => {   // a dimension line with the two ticks an architect draws
      const [x1, y1] = P(...a), [x2, y2] = P(...b), t = 4
      return add(o.k ?? 95, `<g stroke="${o.stroke || Z.brand}" stroke-width="1.4" fill="none"><path d="M${x1} ${y1}L${x2} ${y2}"/><path d="M${x1 - t} ${y1 + t}l${2 * t} ${-2 * t}M${x2 - t} ${y2 + t}l${2 * t} ${-2 * t}"/></g>`)
    },
    crane: (x, y, h = 6, o = {}) => {
      const [a, b] = P(x, y), [, t] = P(x, y, h), j = u * (o.jib || 3.6), k = u * 1.3, sg = o.flip ? -1 : 1; seen(a - sg * j, t - 18); seen(a + sg * k, t)
      let lat = ''
      for (let i = 0, q = b; q - 9 > t; i++, q -= 9) lat += `M${a - 4} ${f(q)}L${a + 4} ${f(q - 9)}`
      return add(o.k ?? x + y, `<g fill="none" stroke="${INK}" stroke-width="1.4"${o.flip ? ` transform="matrix(-1 0 0 1 ${f(2 * a)} 0)"` : ''}><path d="M${a - 4} ${b}V${t}M${a + 4} ${b}V${t}"/><path d="${lat}" stroke-width=".9"/><g class="jib"><path d="M${f(a - j)} ${t}H${f(a + k)}M${f(a - j)} ${t - 6}H${a + 4}L${f(a + k)} ${t}M${a} ${t}v-16L${f(a - j * 0.75)} ${t - 6}M${a} ${t - 16}L${f(a + k)} ${t}"/><rect x="${f(a + k * 0.62)}" y="${t}" width="${f(k * 0.38)}" height="9" fill="${Z.yellow}"/><path d="M${f(a - j * 0.72)} ${t}v${f(u * 1.5)}"/><rect x="${f(a - j * 0.72 - 7)}" y="${f(t + u * 1.5)}" width="14" height="7" fill="${Z.orange}"/></g><rect x="${a - 5}" y="${t}" width="12" height="11" fill="${Z.sky}"/></g>`, o.id)
    },
    pin: (x, y, z, c = Z.pop, o = {}) => {
      const [a, b] = P(x, y, z), r = u * (o.s || 0.55); seen(a, b - r * 3)
      return add(o.k ?? 99, `<g stroke="${INK}" stroke-width="1.5"><path d="M${a} ${b}c${f(-r * 0.3)} ${f(-r * 0.9)} ${f(-r)} ${f(-r * 1.2)} ${f(-r)} ${f(-r * 2)}a${f(r)} ${f(r)} 0 0 1 ${f(2 * r)} 0c0 ${f(r * 0.8)} ${f(-r * 0.7)} ${f(r * 1.1)} ${f(-r)} ${f(r * 2)}z" fill="${c}"/><circle cx="${a}" cy="${f(b - r * 2)}" r="${f(r * 0.38)}" fill="#fff"/></g>`)
    },
    /** a small badge that always faces the reader: a tick, an exclamation mark, a number */
    badge: (x, y, z, kind, c = Z.pop, o = {}) => {
      const [a, b] = P(x, y, z), r = f(u * (o.s || 0.8)); seen(a - r, b - r); seen(a + r, b + r)
      const inner = kind === 'tick' ? `<path d="M${f(a - r * 0.42)} ${f(b)}l${f(r * 0.3)} ${f(r * 0.34)} ${f(r * 0.56)} ${f(-r * 0.7)}" fill="none" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`
        : kind === '!' ? `<path d="M${a} ${f(b - r * 0.45)}v${f(r * 0.5)}M${a} ${f(b + r * 0.4)}v.1" stroke-width="3" stroke-linecap="round"/>`
        : `<text x="${a}" y="${f(b + r * 0.34)}" font-family="Rubik,Arial,sans-serif" font-size="${f(r * (String(kind).length > 2 ? 0.8 : 1))}" font-weight="700" text-anchor="middle" direction="ltr" fill="${INK}" stroke="none">${kind}</text>`
      return add(o.k ?? 99, `<g stroke="${INK}" stroke-width="1.5"><circle cx="${a}" cy="${b}" r="${r}" fill="${c}"/>${inner}</g>`)
    },
    crops: (x, y, w, d, c = Z.leaf, rows = 5, o = {}) => {
      let s = ''
      for (let i = 0; i < rows; i++) {
        const yy = y + (i + 0.5) * d / rows
        s += line([[x + 0.15, yy], [x + w - 0.15, yy]], { w: 0.9 })
        for (let q = x + 0.35; q < x + w - 0.2; q += 0.55) { if (o.skip && o.skip(q, yy)) continue; const [a, b] = P(q, yy, 0.12); s += `<ellipse cx="${a}" cy="${b}" rx="${f(u * 0.17)}" ry="${f(u * 0.15)}" fill="${c}" stroke="${INK}" stroke-width=".9"/>` }
      }
      return add(o.k ?? -30, s, o.id)
    },
    fence: (a, b, o = {}) => {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(2, Math.round(L / 0.5)); let s = ''
      for (let i = 0; i <= k; i++) { const x = a[0] + (b[0] - a[0]) * i / k, y = a[1] + (b[1] - a[1]) * i / k; s += line([[x, y, 0], [x, y, 0.45]], { w: 1.1 }) }
      return add(o.k ?? Math.max(a[0] + a[1], b[0] + b[1]) - 0.5, s + line([[...a, 0.36], [...b, 0.36]], { w: 1.1 }))
    },
    items: () => items.slice().sort((p, q) => p.key - q.key || p.n - q.n),
    svg: () => api.items().map(i => i.svg).join(''),
  }
  return api
}

/* ── one scene per term ─────────────────────────────────────────────────────── c = the chapter's colour */
const std = { u: 24, ox: 240, oy: 132 }
const block = (s, x, y, w, d, floors, c = Z.white, o = {}) => s.box(x, y, o.z || 0, w, d, floors * 0.8, c, { win: { cols: o.cols || [3, 3], rows: floors, fill: o.glass || Z.sky }, ...o })

export const PLATES = {
  'gush-helka': c => {
    const s = stage(std); s.slab(0, 0, 8, 7)
    const cells = [[0, 0, 2.6, 3], [2.6, 0, 2.4, 3], [5, 0, 3, 3], [0, 4, 2.6, 3], [2.6, 4, 2.4, 3], [5, 4, 3, 3]]
    s.rect(0, 3, 8, 1, Z.road)
    cells.forEach((q, i) => s.rect(...q, i === 4 ? c : Z.white))
    s.path([[0.4, 3.5], [7.6, 3.5]], { dash: '7 6', stroke: '#fff', w: 2 })
    ;['41', '42', '43', '44', '45', '46'].forEach((t, i) => { const [x, y, w, d] = cells[i]; s.text(x + w / 2, y + d / 2 + 0.3, 0.02, t, i === 4 ? 1.15 : 0.8, { fill: i === 4 ? INK : '#7a7ea6' }) })
    return s.pin(4.6, 5, 0.02, Z.pop, { s: 0.62 })
  },
  tabu: c => {
    const s = stage(std)
    s.slab(0.4, 0.2, 6.4, 7.4, tone(c, 0.35))
    s.sheet(1, 0.8, 0.25, 5.2, 6.2, [[0.08, 0.5, 0.09], [0.08, 0.92, 0.2, c], [0.08, 0.7, 0.38], [0.08, 0.84, 0.47], [0.08, 0.92, 0.57, Z.yellow], [0.08, 0.62, 0.76]], { k: 1 })
    s.house(5.3, 0.5, 1.9, 1.9, 1.05, Z.orange, { k: 20, z: 0.25 })
    return s.badge(5.2, 6.1, 0.3, 'tick', Z.pop, { s: 0.72 })
  },
  'private-land': c => {
    const s = stage(std); s.slab(0, 0, 8, 7)
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) if (!(i > 0 && i < 3 && j === 1)) s.rect(i * 2, j * 7 / 3, 2, 7 / 3, Z.white, {})
    for (let i = 0; i < 16; i++) s.path([[i * 0.5, 0], [i * 0.5 + 0.001, 0.001]], {})
    s.rect(2, 7 / 3, 4, 7 / 3, c)
    const a = [2, 2.35], b = [6, 2.35], d = [6, 4.65], e = [2, 4.65]
    s.fence(a, b).fence(a, e, { k: 7 }).fence(b, d, { k: 11 }).fence(e, d, { k: 11.2 })
    s.tree(2.8, 3.1, 1.15).tree(3.5, 3.9, 0.85)
    return s.pin(4.9, 3.5, 0.02, Z.pop, { s: 0.6 })
  },
  'agricultural-land': c => {
    const s = stage(std); s.slab(0, 0, 8, 7, c)
    s.crops(0, 0, 8, 7, Z.leaf, 9, { skip: (x, y) => x > 4.1 && x < 7.1 && y > 1.9 && y < 4.9 })
    s.box(4.4, 2.2, 0.02, 2.4, 2.4, 1.6, Z.white, { ghost: 1, k: 20 })
    s.path([[4.4, 3.4, 2.5], [6.8, 3.4, 2.5]], { dash: '4 4', k: 21 }).path([[4.4, 2.2, 1.62], [4.4, 3.4, 2.5], [4.4, 4.6, 1.62]], { dash: '4 4', k: 21 }).path([[6.8, 2.2, 1.62], [6.8, 3.4, 2.5], [6.8, 4.6, 1.62]], { dash: '4 4', k: 21 })
    s.rect(4.1, 1.9, 3, 3, Z.white, { k: 0 })
    return s.tree(0.7, 5.9, 1.3).tree(7.5, 0.6, 1.2)
  },
  taba: c => {
    const s = stage({ u: 21, ox: 240, oy: 196 }); s.slab(0, 0, 8, 7, '#ece9dc')
    s.crops(0.3, 0.3, 3, 2.4, Z.leaf, 3).tree(6.6, 1.2, 1).tree(1, 5.8, 1).house(4.6, 3.4, 1.5, 1.5, 0.8, Z.orange)
    const h = 4.6, k = 40
    ;[[0, 0], [8, 0], [8, 7], [0, 7]].forEach(([x, y]) => s.path([[x, y, 0], [x, y, h]], { dash: '3 5', k: k - 1, w: 1.1 }))
    s.box(0, 0, h - 0.08, 8, 7, 0.08, Z.white, { k })
    const q = (x, y, w, d, col) => s.rect(x, y, w, d, col, { z: h, k: k + 1 })
    q(0, 0, 3, 3, Z.yellow); q(3, 0, 2.4, 3, Z.orange); q(5.4, 0, 2.6, 3, c); q(0, 4, 2.2, 3, Z.green); q(2.2, 4, 3.2, 3, Z.yellow); q(5.4, 4, 2.6, 3, Z.brown); q(0, 3, 8, 1, '#aab4ec')
    return s
  },
  'building-rights': c => {
    const s = stage({ ...std, oy: 158 }); s.slab(0, 0, 7, 7).rect(0.5, 0.5, 6, 6, tone(c, 0.35)).rect(1.4, 1.4, 4.2, 4.2, Z.white, { dash: '4 4', k: -45 })
    block(s, 1.9, 1.9, 3.2, 3.2, 3, Z.white, { k: 5 })
    s.box(1.4, 1.4, 0, 4.2, 4.2, 4.6, c, { ghost: 1, k: 30, stroke: Z.brand })
    return s.dim([5.6, 6.5, 0], [6.5, 6.5, 0]).dim([6.5, 1.4, 0], [6.5, 5.6, 0]).dim([1.0, 5.9, 0], [1.0, 5.9, 4.6])
  },
  rezoning: c => {
    const s = stage({ u: 20, ox: 226, oy: 112 })
    s.slab(-2.4, 2.4, 5, 5, Z.green).crops(-2.4, 2.4, 5, 5, Z.leaf, 6)
    s.box(4.8, 1.6, -0.35, 5, 5, 0.35, tone(c, 0.35), { k: 6 })
    s.house(5.3, 2.1, 1.6, 1.6, 0.9, Z.orange).house(7.6, 2.1, 1.6, 1.6, 0.9, Z.coral)
    block(s, 5.4, 4.4, 1.8, 1.7, 3, Z.white, { cols: [2, 2] }); s.house(7.7, 4.5, 1.5, 1.5, 0.9, Z.yellow).tree(7.3, 4, 0.8)
    const [a, b] = s.P(3.4, 0.9, 2.9)
    return s.raw(99, `<path d="M${a - 74} ${b + 6}C${a - 40} ${b - 40} ${a + 44} ${b - 36} ${a + 78} ${b + 12}m-15 -5l15 5 3-16" fill="none" stroke="${Z.brand}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`)
  },
  'land-thawing': c => {
    const s = stage({ u: 18, ox: 150, oy: 190 })
    const step = (i, col) => { const x = i * 3.1, z = i * 1.05; s.box(x, 0, -0.5, 2.8, 4.4, z + 0.5, col, { k: i * 10 }); return [x, z, i * 10] }
    const [x0, , k0] = step(0, Z.green); s.crops(x0, 0, 2.8, 4.4, Z.leaf, 5, { k: k0 + 1 })
    const [x1, z1, k1] = step(1, tone(Z.green, 0.4)); [[0.5, 0.5], [2.3, 0.5], [2.3, 3.9], [0.5, 3.9]].forEach(([a, b], i, all) => { const n = all[(i + 1) % 4]; s.path([[x1 + a, b, z1], [x1 + a, b, z1 + 0.7]], { k: k1 + 2 }).path([[x1 + a, b, z1 + 0.5], [x1 + n[0], n[1], z1 + 0.5]], { k: k1 + 1, dash: '3 3', stroke: Z.brand }) })
    const [x2, z2, k2] = step(2, tone(c, 0.3)); s.rect(x2, 1.8, 2.8, 0.8, Z.road, { z: z2, k: k2 + 1 }).rect(x2 + 1, 0, 0.8, 4.4, Z.road, { z: z2, k: k2 + 1 })
    const [x3, z3, k3] = step(3, c); s.house(x3 + 0.5, 1.2, 1.8, 1.9, 1, Z.orange, { z: z3, k: k3 + 2 })
    return s
  },
  'local-committee': c => {
    const s = stage({ ...std, oy: 140 }); s.slab(0, 0, 8, 7, Z.paper)
    s.box(1, 0.8, 0, 5.4, 3.2, 0.3, Z.shade, { k: 3 }).box(1.4, 1.1, 0.3, 4.6, 2.2, 2.2, Z.white, { k: 4 })
    for (let i = 0; i < 6; i++) s.box(1.5 + i * 0.86, 3.35, 0.3, 0.26, 0.26, 2, c, { k: 5 + i * 0.1 })
    s.box(1.2, 0.9, 2.5, 5, 2.9, 0.35, tone(c, 0.2), { k: 6 })
    const [a, b] = s.P(3.7, 2.3, 2.85); s.raw(7, `<g stroke="${INK}" stroke-width="1.5"><path d="M${a} ${b}v-46"/><path d="M${a} ${b - 46}h26l-6 8 6 8h-26z" fill="${Z.brand}"/></g>`)
    s.person(2.6, 5.4, Z.coral).person(5.4, 5.8, Z.brand)
    return s.sheet(3.3, 5, 0.08, 1.4, 1.3, [[0.12, 0.88, 0.3], [0.12, 0.6, 0.6]], { k: 8 }).tree(7.3, 1.4, 1.1).tree(7.3, 4.6, 0.95)
  },
  'district-committee': c => {
    const s = stage({ u: 21, ox: 240, oy: 128 }); s.slab(0, 0, 9, 8, Z.paper)
    const towns = [[0.5, 0.6], [6.7, 0.6], [0.5, 5.8], [6.7, 5.8]]
    towns.forEach(([x, y], i) => { s.rect(x - 0.2, y - 0.2, 2, 2, tone([Z.green, Z.yellow, Z.orange, Z.sky][i], 0.25)); s.house(x + 0.1, y + 0.1, 1.2, 1.2, 0.7, [Z.orange, Z.coral, Z.coral, Z.orange][i], { rise: 0.6 }).tree(x + 1.55, y + 0.1, 0.6); s.path([[x + 0.8, y + 0.8], [4.5, 4]], { dash: '4 5', stroke: Z.brand, k: -45, w: 1.8 }) })
    s.box(2.9, 2.6, 0, 3.2, 2.8, 0.35, Z.shade, { k: 7 }); block(s, 3.2, 2.9, 2.6, 2.2, 4, Z.white, { k: 8, z: 0.35, cols: [4, 3], glass: c })
    return s.box(3.05, 2.75, 3.55, 2.9, 2.5, 0.3, c, { k: 9 })
  },
  vatmal: c => {
    const s = stage({ u: 18, ox: 240, oy: 128 }); s.slab(0, 0, 11, 9, tone(Z.green, 0.35)).rect(0, 4, 11, 1, Z.road).rect(5, 0, 1, 9, Z.road)
    const H = [[0.4, 0.4, 6], [2.6, 0.4, 8], [0.4, 2.3, 4], [2.8, 2.3, 5], [6.4, 0.4, 7], [8.8, 0.4, 5], [6.4, 2.3, 5], [8.8, 2.3, 8], [0.4, 5.4, 5], [2.8, 5.4, 7], [0.4, 7.3, 3], [2.8, 7.3, 4], [6.4, 5.4, 4], [8.8, 5.4, 6], [6.4, 7.3, 3]]
    H.forEach(([x, y, n], i) => block(s, x, y, 1.6, 1.4, n * 0.8, i % 3 === 1 ? c : Z.white, { cols: [2, 2], win: { cols: [2, 2], rows: n, fill: i % 3 === 1 ? Z.white : Z.sky } }))
    return s.tree(9.2, 7.8, 0.9).tree(10.2, 8, 1.1).tree(9.8, 7.4, 0.8)
  },
  'building-permit': c => {
    const s = stage({ ...std, oy: 140 }); s.slab(0, 0, 8, 7, tone(c, 0.4))
    s.house(1.2, 1, 3.4, 3.2, 1.9, Z.orange, { rise: 1.2, k: 4 })
    for (let i = 0; i < 4; i++) s.path([[0.9 + i * 1.3, 4.7, 0], [0.9 + i * 1.3, 4.7, 2.7]], { k: 10 })
    ;[0.9, 1.8, 2.6].forEach(z => s.path([[0.9, 4.7, z], [4.8, 4.7, z]], { k: 10 })); s.path([[0.9, 4.7, 0.9], [2.2, 4.7, 1.8]], { k: 10 }).path([[3.5, 4.7, 0], [4.8, 4.7, 0.9]], { k: 10 })
    s.path([[5.9, 5.6, 0], [5.9, 5.6, 1]], { k: 14, w: 2 }).path([[7.3, 5.6, 0], [7.3, 5.6, 1]], { k: 14, w: 2 })
    s.raw(15, s.poly([[5.6, 5.6, 0.9], [7.6, 5.6, 0.9], [7.6, 5.6, 3], [5.6, 5.6, 3]], Z.white) + s.line([[5.9, 5.6, 2.6], [7.3, 5.6, 2.6]]) + s.line([[5.9, 5.6, 2.25], [6.9, 5.6, 2.25]]))
    return s.badge(6.6, 5.6, 1.5, 'tick', Z.pop, { s: 0.52 }).tree(6.8, 1.2, 1.2)
  },
  'memorandum-of-understanding': c => {
    const s = stage(std); s.slab(0.2, 0.6, 7.2, 6.4, tone(c, 0.35))
    s.sheet(1.2, 1.4, 0.3, 4.9, 4.6, [[0.08, 0.6, 0.12], [0.08, 0.92, 0.26], [0.08, 0.82, 0.38], [0.08, 0.4, 0.82], [0.58, 0.92, 0.82]], { k: 2 })
    const sig = (x, y) => { const [a, b] = s.P(x, y, 0.3); return `<path d="M${a} ${b}c6-16 12-8 8 2s10-12 14-4 8-2 12 2" fill="none" stroke="${Z.brand}" stroke-width="2.2" stroke-linecap="round"/>` }
    s.raw(5, sig(1.9, 5) + sig(4.3, 5))
    const [a, b] = s.P(5.1, 5, 0.3)
    return s.raw(60, `<g stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"><path d="M${a + 40} ${b + 2}l8-15 62-76 13 11-62 76z" fill="${c}"/><path d="M${a + 40} ${b + 2}l8-15 13 11z" fill="#fff"/><path d="M${a + 102} ${b - 80}l13 11"/></g>`)
  },
  caveat: c => {
    const s = stage({ ...std, oy: 140 }); s.slab(0, 0, 8, 7, tone(c, 0.4)); s.house(1.4, 1.2, 3.2, 3, 1.7, Z.orange, { rise: 1.1 })
    const a = [0.8, 0.6], b = [5.4, 0.6], d = [5.4, 5], e = [0.8, 5]
    ;[[a, b, 1], [a, e, 5], [b, d, 10], [e, d, 11]].forEach(([p, q, k]) => s.path([[...p, 0.55], [...q, 0.55]], { stroke: Z.coral, w: 3, k }))
    ;[a, b, d, e].forEach((p, i) => s.path([[...p, 0], [...p, 0.8]], { w: 2, k: [1, 6, 12, 7][i] }))
    s.sheet(5.9, 3.6, 0.1, 1.7, 2.8, [[0.12, 0.88, 0.12], [0.12, 0.88, 0.28], [0.12, 0.88, 0.45, c, 0.55], [0.12, 0.6, 0.84]], { k: 14 })
    return s.badge(0.8, 5, 1.9, '!', Z.pop, { s: 0.78 }).path([[0.8, 5, 0.7], [0.8, 5, 1.2]], { k: 98, w: 2 })
  },
  exclusivity: c => {
    const s = stage({ ...std, oy: 136 }); s.slab(0, 0, 8, 7, tone(c, 0.45)); s.house(1.2, 1.1, 3.6, 3.2, 1.9, Z.orange, { rise: 1.2 }).tree(6.6, 1.2, 1.3)
    s.path([[5.7, 5.4, 0], [5.7, 5.4, 2.7]], { k: 14, w: 2.4 })
    s.raw(15, s.poly([[5.7, 5.4, 1.4], [7.6, 5.4, 1.4], [7.6, 5.4, 2.6], [5.7, 5.4, 2.6]], c) + s.line([[6, 5.4, 2.2], [7.3, 5.4, 2.2]], { w: 2.2 }) + s.line([[6, 5.4, 1.8], [6.8, 5.4, 1.8]], { w: 1.6 }))
    const [a, b] = s.P(2.2, 5.8, 0.05)
    return s.raw(20, `<g stroke="${INK}" stroke-width="1.5" fill="${Z.yellow}" transform="rotate(26 ${a} ${b})"><path d="M${a + 9} ${b - 4}h42v8h-7v7h-7v-7h-6v5h-7v-5h-15z"/><circle cx="${a}" cy="${b}" r="13"/><circle cx="${a - 3}" cy="${b}" r="4.5" fill="#fff"/></g>`)
  },
  'brokerage-fee': c => {
    const s = stage({ ...std, oy: 140 }); s.slab(0, 0, 8, 7, tone(c, 0.45)); s.house(2.4, 0.5, 3.2, 2.6, 1.7, Z.orange, { rise: 1.1 })
    s.rect(1.1, 4.7, 1.5, 1.5, Z.white).rect(5.4, 4.7, 1.5, 1.5, Z.white).path([[2.6, 5.45], [5.4, 5.45]], { stroke: Z.brand, w: 2, dash: '5 5' })
    s.person(1.85, 5.45, Z.coral, { s: 1 }).person(6.15, 5.45, Z.brand, { s: 1 })
    return s.badge(4, 5.45, 0.9, '2%', Z.pop, { s: 0.95 })
  },
  'combination-deal': c => {
    const s = stage({ ...std, oy: 176 }); s.slab(0, 0, 8, 6.4, Z.paper).rect(0.4, 0.4, 7.2, 5.6, tone(Z.green, 0.3))
    for (let i = 0; i < 5; i++) { const own = i < 2; s.box(1.4, 1.2, i * 0.92, 4.6, 3.2, 0.92, own ? c : Z.white, { k: 5 + i, win: { cols: [4, 3], rows: 1, fill: own ? Z.white : Z.sky } }) }
    s.dim([1, 5, 0], [1, 5, 1.84]).dim([1, 5, 1.84], [1, 5, 4.6], { stroke: '#7a7ea6' })
    return s.person(6.9, 2.4, c, { s: 0.8 }).person(6.9, 4.4, Z.brand, { s: 0.8 }).tree(0.9, 0.9, 0.9)
  },
  'purchase-group': c => {
    const s = stage({ ...std, oy: 168 }); s.slab(0, 0, 8, 7, tone(c, 0.45))
    const col = [c, Z.coral, Z.sky, Z.lilac, Z.green, Z.orange, Z.sky, c, Z.coral, Z.green, Z.lilac, Z.orange]
    for (let z = 0; z < 4; z++) for (let i = 0; i < 3; i++) s.box(1.2 + i * 1.6, 1, z * 1.05, 1.6, 2.6, 1.05, col[z * 3 + i], { k: 5 + z + i * 0.1, win: { cols: [1, 2], rows: 1, m: 0.24 } })
    ;[c, Z.coral, Z.sky, Z.lilac, Z.green, Z.orange].forEach((q, i) => s.person(1 + i * 1.12, 5.6, q, { s: 0.74, k: 20 + i }))
    return s
  },
  appraiser: c => {
    const s = stage({ ...std, oy: 142 }); s.slab(0, 0, 8, 7, tone(c, 0.45)); s.house(2, 1.4, 3.6, 3.2, 1.9, Z.orange, { rise: 1.2 })
    s.dim([2, 5.5, 0], [5.6, 5.5, 0]).dim([6.6, 1.4, 0], [6.6, 4.6, 0]).dim([1.4, 5.1, 0], [1.4, 5.1, 1.9])
    const [a, b] = s.P(4.9, 4.6, 1.3)
    return s.raw(99, `<g stroke="${INK}" stroke-width="1.6"><path d="M${a + 26} ${b + 26}l30 30" stroke-width="9" stroke-linecap="round"/><path d="M${a + 26} ${b + 26}l30 30" stroke="${c}" stroke-width="5.5" stroke-linecap="round"/><circle cx="${a}" cy="${b}" r="37" fill="#fff" fill-opacity=".82"/><text x="${a}" y="${b + 15}" text-anchor="middle" font-family="Rubik,Arial,sans-serif" font-weight="600" font-size="42" fill="${INK}" stroke="none">₪</text></g>`)
  },
  'purchase-tax': c => {
    const s = stage({ u: 21, ox: 168, oy: 178 }); s.slab(-0.6, -0.6, 11.4, 4.8, Z.paper)
    ;[4.7, 3.3, 2.1, 1.2, 0.5].forEach((h, i) => { s.box(i * 2.05, 0, 0, 2.05, 3.6, h, i < 4 ? tone(c, i * 0.17) : Z.white, { k: i + 1 }) })
    s.house(8.5, 0.8, 1.45, 1.7, 0.85, Z.orange, { z: 0.5, k: 7, rise: 0.7 })
    return s.text(1.03, 3.62, 1.9, '%', 1.6, { plane: 'r', k: 9 })
  },
  'capital-gains-tax': c => {
    const s = stage({ ...std, oy: 176 }); s.slab(0, 0, 9, 6, Z.paper)
    block(s, 0.8, 1.2, 2.6, 2.8, 2, Z.white, { k: 2, cols: [2, 2] })
    block(s, 5, 1.2, 2.6, 2.8, 2, Z.white, { k: 8, cols: [2, 2] })
    s.box(5, 1.2, 1.6, 2.6, 2.8, 2.55, Z.green, { k: 9 }).box(5, 1.2, 4.15, 2.6, 2.8, 0.85, c, { k: 10 })
    s.path([[3.4, 4, 1.6], [5, 4, 1.6]], { dash: '4 4', k: 7 }).dim([8.2, 4, 1.6], [8.2, 4, 5])
    return s.text(6.3, 4.02, 4.35, '25%', 0.78, { plane: 'r', k: 12 })
  },
  'betterment-levy': c => {
    const s = stage({ ...std, oy: 178 }); s.slab(0, 0, 8, 7, Z.paper).rect(0.6, 0.6, 6.8, 5.8, tone(Z.green, 0.3))
    block(s, 1.6, 1.4, 4.4, 3.8, 2, Z.white, { k: 4, cols: [4, 3] })
    s.box(1.6, 1.4, 1.6, 4.4, 3.8, 1.5, Z.green, { k: 5 }).box(1.6, 1.4, 3.1, 4.4, 3.8, 1.5, c, { k: 6 })
    s.dim([1, 5.7, 1.6], [1, 5.7, 4.6])
    return s.text(3.8, 5.22, 3.45, '50%', 1.15, { plane: 'r', k: 8 })
  },
  yield: c => {
    const s = stage({ ...std, oy: 152 }); s.slab(0, 0, 9, 6.6, Z.paper); block(s, 0.8, 0.9, 3, 3, 4, Z.white, { cols: [3, 3] })
    const coin = (x, y, z) => { const [a, b] = s.P(x, y, z), rx = 17, ry = 9.6; return `<path d="M${a - rx} ${b}v5a${rx} ${ry} 0 0 0 ${2 * rx} 0v-5" fill="${tone(c, -0.12)}"/><ellipse cx="${a}" cy="${b}" rx="${rx}" ry="${ry}" fill="${c}"/>` }
    ;[1, 3, 5, 8].forEach((m, i) => { let g = ''; for (let j = 0; j < m; j++) g += coin(5 + i * 0.95, 4.6 - i * 0.95 + 0.35, 0.25 + j * 0.24); s.raw(12 + i * 0.1, `<g stroke="${INK}" stroke-width="1.3">${g}</g>`) })
    return s.path([[4.2, 5.6, 0], [8, 1.8, 0]], { dash: '4 5', stroke: Z.brand, k: 0 })
  },
  developer: c => {
    const s = stage({ ...std, oy: 172 }); s.slab(0, 0, 8.4, 6.4, Z.paper).rect(0.5, 0.5, 7.4, 5.4, tone(Z.green, 0.3))
    const seg = (i, o) => s.box(1.1 + i * 2, 1.2, 0, 2, 3.2, 4.2, c, { k: 4 + i, ...o })
    seg(0, { ghost: 1, stroke: Z.brand })
    for (let z = 0; z < 4; z++) { s.box(3.1, 1.2, z * 1.05, 2, 3.2, 0.14, Z.shade, { k: 5 + z * 0.1 }); [[3.15, 4.2], [4.85, 4.2], [4.85, 1.3]].forEach(([x, y]) => s.box(x, y, z * 1.05 + 0.14, 0.18, 0.18, 0.91, Z.white, { k: 5 + z * 0.1 + 0.05, w: 1 })) }
    s.box(3.1, 1.2, 4.2, 2, 3.2, 0.14, Z.shade, { k: 5.6 })
    seg(2, { win: { cols: [2, 3], rows: 4, fill: Z.white } })
    return s.person(2.2, 5.4, Z.coral, { s: 0.8 }).sheet(3, 5, 0.06, 1.5, 0.9, [[0.1, 0.9, 0.35], [0.1, 0.6, 0.7]], { k: 9 }).tree(7.5, 5.3, 0.85)
  },
  contractor: c => {
    const s = stage({ u: 22, ox: 260, oy: 196 }); s.slab(0, 0, 8, 7, tone(Z.brown, 0.45))
    for (let z = 0; z < 3; z++) {
      s.box(1.6, 1.4, z * 1.2, 4.4, 3.8, 0.2, Z.shade, { k: 5 + z })
      ;[[1.6, 5], [3.7, 5], [5.8, 5], [5.8, 3.2], [5.8, 1.4]].forEach(([x, y], i) => s.box(x, y - (y > 1.5 && y < 5 ? 0 : 0.02), z * 1.2 + 0.2, 0.2, 0.2, 1, c, { k: 5 + z + 0.1 + i * 0.01, w: 1.1 }))
    }
    s.box(1.6, 1.4, 3.6, 4.4, 3.8, 0.2, Z.shade, { k: 9 })
    ;[[2, 1.8], [3.7, 1.8], [2, 4.8], [3.7, 4.8], [5.6, 4.8]].forEach(([x, y]) => s.path([[x, y, 3.8], [x, y, 4.4]], { k: 10, w: 1.6 }))
    s.crane(0.7, 0.8, 8, { jib: 4.6, flip: 1, k: 0 })
    return s.box(6.5, 5.7, 0, 1, 0.9, 0.3, c, { k: 13 }).box(6.5, 5.7, 0.3, 1, 0.9, 0.3, c, { k: 13.1 }).person(4.6, 6.2, Z.brand, { hat: 1, s: 0.72 })
  },
  supervisor: c => {
    const s = stage({ ...std, oy: 150 }); s.slab(0, 0, 8, 7, tone(c, 0.5))
    s.box(1, 1, 0, 4.4, 0.4, 3, Z.white, { k: 1 }).box(1, 1.4, 0, 0.4, 3.2, 3, Z.white, { k: 1.5 })
    s.raw(2, s.poly([[2.2, 1.4, 1], [4.2, 1.4, 1], [4.2, 1.4, 2.4], [2.2, 1.4, 2.4]], Z.sky)); s.dim([2.2, 1.42, 2.7], [4.2, 1.42, 2.7], { k: 3 }).dim([5.9, 1.4, 0], [5.9, 1.4, 3], { k: 3 })
    s.path([[1.5, 4.9, 1.2], [6.2, 4.9, 1.2]], { stroke: Z.coral, w: 1.8, dash: '6 4', k: 9 })
    s.person(3.4, 4.2, Z.brand, { hat: 1, s: 1.35, k: 8 })
    return s.sheet(5, 4.4, 0.08, 2.2, 2.2, [[0.14, 0.86, 0.18], [0.14, 0.86, 0.42], [0.14, 0.6, 0.66]], { k: 7 }).badge(7.1, 6.5, 0.4, 'tick', Z.pop, { s: 0.6 })
  },
  'boutique-project': c => {
    const s = stage({ ...std, oy: 156 }); s.slab(0, 0, 8.4, 7, tone(Z.green, 0.25)).rect(0, 5.9, 8.4, 1.1, Z.paper)
    s.box(1.2, 1.2, 0, 5, 3.6, 1.05, Z.white, { k: 4, win: { cols: [4, 3], rows: 1, fill: Z.sky, m: 0.1 } })
    s.box(1.2, 1.2, 1.05, 4.6, 3.3, 1.05, c, { k: 5, win: { cols: [4, 3], rows: 1, fill: Z.white, m: 0.1 } })
    s.box(1.2, 1.2, 2.1, 3.6, 2.6, 1.05, Z.white, { k: 6, win: { cols: [3, 2], rows: 1, fill: Z.sky, m: 0.1 } })
    s.tree(5.2, 2, 0.6, Z.leaf, { z: 2.1, k: 5.8 }).tree(3.2, 4.2, 0.55, Z.leaf, { z: 2.1, k: 6.5 })
    return s.tree(0.8, 5.3, 1.15).tree(7.2, 1.2, 1.2).tree(7.3, 4.6, 1).person(4.4, 6.4, Z.brand, { s: 0.6 }).person(5, 6.4, Z.coral, { s: 0.6 })
  },
  'detached-house': c => {
    const s = stage({ ...std, oy: 128 }); s.slab(0, 0, 8.4, 7.4, tone(Z.green, 0.1))
    s.house(1.4, 1, 3.8, 2.8, 1.8, c, { rise: 1.2, k: 5 }).box(5.2, 1.4, 0, 1.6, 2.2, 1.1, Z.white, { k: 6 })
    s.rect(3.6, 5, 3.4, 1.5, Z.white).rect(3.8, 5.2, 3, 1.1, Z.water).rect(1.2, 3.8, 1.4, 3.6, Z.paper)
    s.fence([0.2, 7.2], [1.2, 7.2], { k: 20 }).fence([2.6, 7.2], [8.2, 7.2], { k: 20 }).fence([8.2, 0.2], [8.2, 7.2], { k: 20 })
    return s.tree(0.7, 4.6, 1.2).tree(7.5, 1, 1.25).tree(7.5, 4.4, 0.85).path([[4.6, 5.6], [5.4, 5.6]], { stroke: '#fff', w: 1.6 })
  },
  penthouse: c => {
    const s = stage({ u: 23, ox: 240, oy: 222 }); s.slab(0, 0, 6.6, 6.2, tone(Z.green, 0.25))
    s.box(1, 0.9, 0, 4.4, 4, 4.8, Z.white, { k: 4, win: { cols: [4, 3], rows: 5, fill: Z.shade } })
    s.box(0.85, 0.75, 4.8, 4.7, 4.3, 0.16, Z.paper, { k: 5 })
    s.box(1, 0.9, 4.96, 2.7, 2.6, 1.25, c, { k: 6, win: { cols: [2, 2], rows: 1, fill: Z.white, m: 0.1 } }).box(0.9, 0.8, 6.21, 2.95, 2.85, 0.14, tone(c, -0.1), { k: 7 })
    ;[[4.9, 1.2], [4.9, 2.8]].forEach(([x, y]) => s.tree(x, y, 0.62, Z.leaf, { z: 4.96, k: 8 }))
    ;[[1.2, 4.7], [2.7, 4.7]].forEach(([x, y]) => s.path([[x, y, 4.96], [x, y, 5.9]], { k: 9 })); s.path([[1.2, 3.5, 5.9], [1.2, 4.7, 5.9], [2.7, 4.7, 5.9], [2.7, 3.5, 5.9]], { k: 9 }).path([[1.7, 3.5, 5.9], [1.7, 4.7, 5.9]], { k: 9, w: 1 }).path([[2.2, 3.5, 5.9], [2.2, 4.7, 5.9]], { k: 9, w: 1 })
    s.path([[0.9, 4.98, 5.35], [5.45, 4.98, 5.35], [5.45, 0.8, 5.35]], { k: 10, w: 1.2 }); s.person(3.9, 4.3, Z.brand, { z: 4.96, k: 9.5, s: 0.66 })
    return s.tree(6, 5.4, 0.9).tree(0.5, 5.6, 0.8)
  },
  'urban-renewal': c => {
    const s = stage({ u: 21, ox: 236, oy: 184 }); s.slab(0, 0, 9.6, 6.6, Z.paper)
    s.box(0.8, 1.2, 0, 3.2, 3, 2.6, Z.shade, { k: 3, win: { cols: [3, 3], rows: 3, fill: Z.deep } })
    s.path([[1.3, 4.21, 2.2], [1.7, 4.21, 1.6], [1.4, 4.21, 1.1], [1.9, 4.21, 0.5]], { k: 4, w: 1.6 })
    s.box(5.4, 1.2, 0, 3.2, 3, 6.2, c, { k: 8, win: { cols: [3, 3], rows: 6, fill: Z.white } })
    s.tree(5, 5.3, 0.9).tree(6.4, 5.5, 1).tree(8.6, 5.2, 1.1)
    const [a, b] = s.P(4.6, 2.6, 5)
    return s.raw(99, `<path d="M${a - 70} ${b + 34}c4-34 24-52 54-54m-14-9l14 9-10 13" fill="none" stroke="${Z.brand}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`)
  },
  'tama-38': c => {
    const s = stage({ ...std, oy: 178 }); s.slab(0, 0, 8, 6.8, Z.paper)
    s.box(1.4, 1.2, 0, 4.4, 3.4, 2.7, Z.shade, { k: 4, win: { cols: [4, 3], rows: 3, fill: Z.white } })
    s.box(1.4, 1.2, 2.7, 4.4, 3.4, 1.9, c, { k: 5, win: { cols: [4, 3], rows: 2, fill: Z.white } })
    ;[[5.8, 1.2], [5.8, 3.4]].forEach(([x, y], i) => s.box(x, y, 0, 0.9, 1.2, 4.6, tone(c, 0.35), { k: 6 + i, win: { cols: [1, 1], rows: 5, fill: Z.white, m: 0.26 } }))
    return s.dim([1, 5, 2.7], [1, 5, 4.6]).tree(1, 5.9, 0.9).tree(7.4, 5.8, 1)
  },
  'pinui-binui': c => {
    const s = stage({ u: 20, ox: 240, oy: 190 }); s.slab(0, 0, 9, 8, tone(Z.green, 0.3))
    s.box(0.9, 0.9, 0, 2.6, 2.6, 6.4, c, { k: 4, win: { cols: [3, 3], rows: 7, fill: Z.white } }).box(5.4, 0.9, 0, 2.6, 2.6, 4.8, Z.white, { k: 7, win: { cols: [3, 3], rows: 5, fill: c } })
    ;[[0.8, 5], [3.6, 5], [6.2, 5]].forEach(([x, y], i) => s.rect(x, y, 2, 2, Z.white, { dash: '4 4' }).box(x, y, 0, 2, 2, 1.5, c, { ghost: 1, k: 12 + i }))
    return s.tree(4.4, 1.6, 1).tree(4.4, 3.3, 0.85)
  },
}

/** three more, for guides whose subject is not a term of the glossary (content/site-pages.mjs) */
export const EXTRA = {
  // one plot, several owners, and no line on the ground between them
  musha: c => {
    const s = stage(std); s.slab(0, 0, 8, 7, tone(Z.green, 0.25)); s.rect(1, 0.9, 6, 5.2, c, { k: -45 })
    ;[[[3, 0.9], [3, 6.1]], [[5, 0.9], [5, 6.1]], [[1, 3.5], [7, 3.5]]].forEach(l => s.path(l, { dash: '5 6', w: 1.8, k: -40 }))
    ;[[2, 2.2, Z.coral], [4, 2.2, Z.sky], [6, 2.2, Z.brand], [2, 4.8, Z.lilac], [4, 4.8, Z.orange], [6, 4.8, Z.coral]].forEach(([x, y, q], i) => s.person(x, y, q, { s: 1, k: 10 + i }))
    return s.tree(0.4, 6.5, 0.9).tree(7.6, 0.5, 1)
  },
  // a moshav farmstead: the house by the road, a second home, and the long field behind
  nahala: c => {
    const s = stage({ ...std, u: 22 }); s.slab(0, 0, 9.4, 6.6, tone(Z.green, 0.2)); s.rect(8, 0, 1.4, 6.6, Z.road, { k: -48 }).path([[8.7, 0.3], [8.7, 6.3]], { dash: '7 6', stroke: '#fff', w: 2, k: -45 })
    s.rect(0, 0.5, 4.4, 5.6, c, { k: -47 }).crops(0, 0.5, 4.4, 5.6, Z.leaf, 7)
    return s.house(5.1, 0.9, 2.1, 1.9, 1.05, Z.orange, { k: 20 }).house(5.3, 4.1, 1.5, 1.5, 0.85, Z.coral, { k: 22 }).tree(4.8, 3.3, 1).tree(7.4, 3.4, 0.9)
  },
  // buying from abroad: the papers and the keys travel, the land stays
  'foreign-buyer': c => {
    const s = stage(std); s.slab(0, 0, 8, 7, Z.paper); s.rect(4.3, 0.7, 3, 3, c, { k: -45 }).house(4.8, 1.2, 2, 2, 1.1, Z.orange, { k: 10 })
    s.sheet(0.8, 3.6, 0.02, 2.6, 2.6, [[0.1, 0.6, 0.16], [0.1, 0.9, 0.34, c], [0.1, 0.8, 0.52]], { k: 12 }).badge(3.1, 5.8, 0.05, 'tick', Z.pop, { s: 0.6 })
    return s.path([[2.6, 3.2, 0.3], [3.4, 2.5, 1.2], [4.4, 2.2, 1]], { dash: '6 6', stroke: Z.brand, w: 2, k: 40 }).person(1.4, 2.4, Z.brand, { s: 1.1, k: 14 }).tree(7.5, 5.6, 1).pin(6, 5.2, 0.02, Z.pop, { s: 0.6, k: 30 })
  },
}

/** the drawing's own bounds, opened to a 4:3 frame with the same air around every plate */
export function frame(st, pad = 16) {
  let [x0, y0, x1, y1] = st.bounds(); x0 -= pad; y0 -= pad; x1 += pad; y1 += pad
  let w = x1 - x0, h = y1 - y0; const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
  w = Math.max(w, 330, h * 4 / 3); h = w * 3 / 4
  return [cx - w / 2, cy - h / 2, w, h].map(f)
}
export function plate(slug, color, { title = '' } = {}) {
  const st = (PLATES[slug] || EXTRA[slug])(color), body = st.svg()
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${frame(st).join(' ')}" width="480" height="360" role="img"${title ? ` aria-label="${title}"` : ''}>${body}</svg>`
}

/* ── the cover: a town where every term has a place ─────────────────────────── */
export function town() {
  const s = stage({ u: 30, ox: 560, oy: 210 })
  s.slab(0, 0, 18, 15, Z.paper)
  // roads: one along each axis
  s.rect(0, 6.2, 18, 1.4, Z.road, { k: -48 }).rect(8.4, 0, 1.4, 15, Z.road, { k: -47 }).rect(8.4, 6.2, 1.4, 1.4, Z.road, { k: -46, none: 1 })
  s.path([[0.4, 6.9], [8, 6.9]], { dash: '9 9', stroke: '#fff', w: 2.4 }).path([[10.2, 6.9], [17.6, 6.9]], { dash: '9 9', stroke: '#fff', w: 2.4 })
  s.path([[9.1, 0.4], [9.1, 5.8]], { dash: '9 9', stroke: '#fff', w: 2.4 }).path([[9.1, 8], [9.1, 14.6]], { dash: '9 9', stroke: '#fff', w: 2.4 })
  // back quarter: the municipality, the tower, two old blocks
  s.rect(0, 0, 8.4, 6.2, tone(Z.green, 0.35), { k: -49 })
  s.box(0.7, 0.7, 0, 2.9, 2.6, 7.2, Z.white, { k: 2, id: 'penthouse', win: { cols: [3, 3], rows: 8, fill: Z.sky } }).box(0.6, 0.6, 7.2, 3.1, 2.8, 0.14, Z.paper, { k: 2.1, id: 'penthouse' })
    .box(0.7, 0.7, 7.34, 1.9, 1.8, 1.1, Z.orange, { k: 2.2, id: 'penthouse', win: { cols: [2, 2], rows: 1, fill: Z.white, m: 0.1 } }).tree(3.2, 1, 0.55, Z.leaf, { z: 7.34, k: 2.3, id: 'penthouse' }).tree(3.2, 2.2, 0.5, Z.leaf, { z: 7.34, k: 2.4, id: 'penthouse' }).person(1.8, 3, Z.brand, { z: 7.34, k: 2.5, s: 0.5, id: 'penthouse' })
  s.box(4.6, 0.8, 0, 3.2, 1.5, 2.7, Z.shade, { k: 6, id: 'pinui-binui', win: { cols: [4, 2], rows: 3, fill: Z.white } }).box(4.6, 3.2, 0, 3.2, 1.5, 2.7, Z.shade, { k: 9.6, id: 'pinui-binui', win: { cols: [4, 2], rows: 3, fill: Z.white } })
  s.tree(4.2, 2.8, 0.8).tree(6.2, 2.75, 0.8).tree(7.9, 2.8, 0.9).tree(7.7, 5.5, 0.9)
  // the municipality
  s.box(0.6, 4, 0, 3, 1.7, 0.25, Z.shade, { k: 6.6, id: 'local-committee' }).box(0.8, 4.15, 0.25, 2.6, 1.05, 1.5, Z.white, { k: 6.7, id: 'local-committee' })
  for (let i = 0; i < 5; i++) s.box(0.85 + i * 0.59, 5.25, 0.25, 0.18, 0.18, 1.4, Z.sky, { k: 6.8 + i * 0.01, id: 'local-committee', w: 1.1 })
  s.box(0.7, 4.05, 1.7, 2.85, 1.5, 0.25, Z.sky, { k: 6.9, id: 'local-committee' })
  { const [a, b] = s.P(2.1, 4.8, 1.95); s.raw(6.95, `<g stroke="${INK}" stroke-width="1.4"><path d="M${a} ${b}v-34"/><path d="M${a} ${b - 34}h20l-5 6 5 6h-20z" fill="${Z.brand}"/></g>`, 'local-committee') }
  // right quarter: the site and the boutique building
  s.rect(9.8, 0, 8.2, 6.2, tone(Z.brown, 0.55), { k: -49 }).rect(13.9, 0, 4.1, 6.2, tone(Z.green, 0.35), { k: -48.5 })
  for (let z = 0; z < 3; z++) {
    s.box(10.6, 1.2, z * 1.1, 2.6, 3.4, 0.16, Z.shade, { k: 12 + z * 0.1, id: 'building-permit' })
    ;[[10.65, 4.4], [11.85, 4.4], [13, 4.4], [13, 2.9], [13, 1.25]].forEach(([x, y], i) => s.box(x, y, z * 1.1 + 0.16, 0.16, 0.16, 0.94, Z.orange, { k: 12.05 + z * 0.1 + i * 0.001, w: 1.1, id: 'building-permit' }))
  }
  s.box(10.6, 1.2, 3.3, 2.6, 3.4, 0.16, Z.shade, { k: 12.4, id: 'building-permit' }).crane(10.2, 0.7, 9.4, { jib: 4.4, flip: 1, k: 10.5, id: 'building-permit' })
  s.person(12.4, 5.5, Z.brand, { hat: 1, id: 'building-permit' }).person(10.9, 5.6, Z.coral, { hat: 1, id: 'building-permit' })
  s.box(14.5, 1, 0, 3, 3.2, 0.95, Z.white, { k: 17.6, id: 'boutique-project', win: { cols: [3, 3], rows: 1, fill: Z.sky, m: 0.1 } }).box(14.5, 1, 0.95, 2.7, 2.9, 0.95, Z.coral, { k: 17.7, id: 'boutique-project', win: { cols: [3, 3], rows: 1, fill: Z.white, m: 0.1 } }).box(14.5, 1, 1.9, 2.1, 2.2, 0.95, Z.white, { k: 17.8, id: 'boutique-project', win: { cols: [2, 2], rows: 1, fill: Z.sky, m: 0.1 } })
  s.tree(14.3, 5.2, 1).tree(15.6, 5.4, 0.85).tree(17.4, 5.3, 1.05)
  // left quarter: fields and a numbered parcel
  s.rect(0, 7.6, 8.4, 7.4, Z.green, { k: -49 }).crops(0, 7.6, 4.4, 7.4, Z.leaf, 9, { id: 'agricultural-land' })
  s.rect(4.4, 7.6, 4, 2.45, Z.white, { k: -44 }).rect(4.4, 10.05, 4, 2.5, Z.yellow, { k: -44, id: 'gush-helka' }).rect(4.4, 12.55, 4, 2.45, Z.white, { k: -44 })
  s.text(6.4, 9.2, 0.02, '41', 0.95, { fill: '#7a7ea6', k: -43 }).text(6.0, 11.75, 0.02, '42', 1.15, { k: -43, id: 'gush-helka' }).text(6.4, 14.2, 0.02, '43', 0.95, { fill: '#7a7ea6', k: -43 })
  s.pin(7.4, 11.3, 0.02, Z.pop, { k: 19, s: 0.52, id: 'gush-helka' })
  // front quarter: private houses
  s.rect(9.8, 7.6, 8.2, 7.4, tone(Z.green, 0.1), { k: -49 }).path([[14, 7.6], [14, 15]], { k: -45 }).path([[9.8, 11.4], [18, 11.4]], { k: -45 })
  s.house(10.5, 8.2, 2.5, 2, 1.25, Z.orange, { id: 'detached-house' }).house(14.8, 8.2, 2.3, 2, 1.25, Z.coral, {}).house(10.5, 12, 2.4, 2, 1.25, Z.coral, {}).house(14.7, 12, 2.5, 2, 1.25, Z.orange, { id: 'exclusivity' })
  s.rect(11.6, 10.45, 1.8, 0.75, Z.white, { k: -44, id: 'detached-house' }).rect(11.75, 10.55, 1.5, 0.55, Z.water, { k: -43, id: 'detached-house' })
  s.tree(13.6, 8.2, 0.8).tree(10.1, 11, 0.7).tree(17.6, 8.2, 0.9).tree(17.6, 10.8, 0.8).tree(13.5, 14.4, 0.9).tree(10.1, 14.6, 0.85).tree(13.6, 12, 0.7)
  s.path([[17.4, 14.6, 0], [17.4, 14.6, 1.7]], { k: 40, w: 2.2, id: 'exclusivity' })
  s.raw(41, s.poly([[16.1, 14.6, 0.9], [17.4, 14.6, 0.9], [17.4, 14.6, 1.7], [16.1, 14.6, 1.7]], Z.pop) + s.line([[16.35, 14.6, 1.42], [17.15, 14.6, 1.42]], { w: 2 }) + s.line([[16.35, 14.6, 1.16], [16.85, 14.6, 1.16]]), 'exclusivity')
  s.person(8.1, 13.6, Z.coral, { s: 0.5 }).person(10, 8.6, Z.brand, { s: 0.5 }).tree(0.4, 7.9, 0.9).tree(4.1, 14.7, 0.9)
  // two cars, so the roads are roads
  const car = (x, y, c, turn) => { const [w, d] = turn ? [0.6, 1.1] : [1.1, 0.6]; s.box(x, y, 0.08, w, d, 0.26, c, { k: x + y + 0.5, w: 1.1 }).box(x + (turn ? 0.06 : 0.25), y + (turn ? 0.25 : 0.06), 0.34, w - (turn ? 0.12 : 0.45), d - (turn ? 0.45 : 0.12), 0.24, Z.sky, { k: x + y + 0.51, w: 1.1 }) }
  car(5, 7.05, Z.coral); car(13.4, 6.3, Z.yellow); car(8.55, 10.4, Z.lilac, 1)
  return s
}
/** where each label of the cover hangs: the point on the drawing it belongs to (x, y, z in the town) */
export const SPOTS = [
  ['penthouse', 1.7, 1.7, 8.6], ['pinui-binui', 6.4, 1.6, 2.9], ['building-permit', 11.9, 2.9, 3.6], ['boutique-project', 15.6, 2, 3],
  ['local-committee', 1.2, 5.6, 1.4], ['agricultural-land', 1.8, 11.4, 0.1], ['gush-helka', 7.4, 11.3, 1.3], ['detached-house', 11.7, 9.2, 2], ['exclusivity', 16.6, 14.6, 1.6],
]
/** the cover drawing + its hotspots as percentages of the frame, so the page can lay real links over it */
export function cover() {
  const st = town(), body = st.items().map((i, n) => `<g class="o"${i.id ? ` data-t="${i.id}"` : ''} style="--i:${n}">${i.svg}</g>`).join('')
  const spots = SPOTS.map(([slug, ...p]) => ({ slug, p: st.P(...p) }))
  let [x0, y0, x1, y1] = st.bounds(); x0 -= 12; y0 -= 12; x1 += 12; y1 += 12
  const w = x1 - x0, h = y1 - y0
  return { svg: `<svg class="town" viewBox="${[x0, y0, w, h].map(f).join(' ')}" aria-hidden="true" focusable="false">${body}</svg>`, ratio: f(w) + '/' + f(h), spots: spots.map(({ slug, p }) => ({ slug, x: f((p[0] - x0) / w * 100), y: f((p[1] - y0) / h * 100) })) }
}
