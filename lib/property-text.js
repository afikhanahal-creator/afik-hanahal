// One phrase of a property's own text, replaced exactly (the office: "write garden duplex, not garden apartment"): everything else in the record stays.
// Pure, tested in lib/property-text.test.mjs; the live run is the Lead tick workflow's `tpladd` = { "property": { "id", "swap": [{ "f", "from", "to" }], "run": true } }.

export const TEXT_FIELDS = ['type', 'title', 'en_title', 'enTitle', 'titleEn', 'description', 'en_description', 'descriptionEn', 'enDescription', 'subtitle', 'tagline', 'seoTitle', 'seoDescription']

/** the public text fields that say `word` → { field: text } */
export const fieldsWith = (p = {}, word = '') => Object.fromEntries(TEXT_FIELDS.filter(f => typeof p[f] === 'string' && word && p[f].includes(word)).map(f => [f, p[f]]))

/** swap = [{ f, from, to }], each `from` found exactly once in its field, or nothing at all changes → { p } | { error } */
export function swapPropertyText(p = {}, swap = [], now = Date.now()) {
  if (!Array.isArray(swap) || !swap.length) return { error: 'nothing to change' }
  const next = { ...p }
  for (const { f, from, to } of swap) {
    if (!TEXT_FIELDS.includes(f) || typeof next[f] !== 'string' || !String(from || '') || !String(to || '').trim()) return { error: `bad change: ${f}` }
    if (next[f].split(from).length !== 2) return { error: `${f}: "${from}" is there ${next[f].split(from).length - 1} times` }
    next[f] = next[f].replace(from, () => to)
  }
  return { p: { ...next, updatedAt: now } }
}
