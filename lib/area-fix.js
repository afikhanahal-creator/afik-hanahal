// "The area includes the balcony" (2026-12-07 — the office: "Golda Meir 5: 154 m² INCLUDES the balcony, it isn't on top of it —
// do the math, 154 − 18, and fix it everywhere"). A property's `size` is the built area WITHOUT the balcony (lib/price-sqm.js), so a
// size that was typed with the balcony inside it is split: size = size − balcony, balconySqm = balcony; the title and the office's
// description follow (only the number written as an area changes — "154 מ"ר" → "136 מ"ר"); the intake row gets the same as its
// overrides. Pure, tested in lib/area-fix.test.mjs.
const num = v => { const n = Number(String(v ?? '').replace(/[^\d.]/g, '')); return Number.isFinite(n) && n > 0 ? n : 0 }
const M2 = '(?:מ["״\']?ר|מ״ר|מטר(?:ים)?|מ\\"ר|sqm|m²)'

/** "154 מ"ר" (with or without "+ מרפסת 18") in a text → the built area, the balcony said once */
export function fixAreaText(text, total, built, balcony, { addBalcony = true } = {}) {
  let t = String(text ?? '')
  if (!t || !total) return t
  const re = new RegExp(`(^|[^\\d.,])${String(total).replace('.', '\\.')}(\\s*${M2})`, 'g')
  const mentionsBalcony = new RegExp(`מרפסת[^\\d\\n]{0,12}${balcony}(?!\\d)`).test(t)
  t = t.replace(re, (m, pre, unit) => `${pre}${built}${unit}${addBalcony && !mentionsBalcony ? ` + מרפסת ${balcony} מ"ר` : ''}`)
  return t
}

/**
 * The patch for a property whose `size` was typed with the balcony inside it → { size, balconySqm, buildSqm?, title?, description? }
 * | null (nothing to do: no size, no balcony, a balcony as big as the size, or already split).
 */
export function balconyIncludedPatch(p = {}, balcony) {
  const b = num(balcony), total = num(p.size)
  if (!b || !total || b >= total) return null
  if (num(p.balconySqm) === b && p.areaIncludedBalcony) return null   // done before
  const built = Math.round((total - b) * 10) / 10
  const patch = { size: built, balconySqm: b, areaIncludedBalcony: total }
  if (num(p.buildSqm) === total) patch.buildSqm = built
  const title = fixAreaText(p.title, total, built, b)
  if (title !== String(p.title ?? '')) patch.title = title
  const desc = fixAreaText(p.description, total, built, b)
  if (desc !== String(p.description ?? '')) patch.description = desc
  return patch
}

/** the intake row's overrides for the same correction (the seller's answers stay as they were typed) */
export function intakeAreaOverrides(row = {}, built, balcony, title = '') {
  const ov = { ...(row.overrides || {}), size: built, balconySqm: balcony }
  if (title) ov.title = title
  return ov
}

/** a marketing text that still carries the old total as an area */
export const mentionsArea = (text, total) => new RegExp(`(^|[^\\d.,])${String(total)}(\\s*${M2})`).test(String(text || ''))

/** every string inside a stored content object, joined (JSON escapes the quote in מ"ר, so never test the JSON itself) */
export function textsOf(v) {
  if (v == null) return ''
  if (typeof v === 'string') return v
  if (Array.isArray(v)) return v.map(textsOf).join('\n')
  if (typeof v === 'object') return Object.values(v).map(textsOf).join('\n')
  return String(v)
}
