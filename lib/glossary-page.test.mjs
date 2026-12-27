import { test } from 'node:test'
import assert from 'node:assert/strict'
import { GLOSSARY } from '../content/glossary.mjs'
import { CHAPTERS, TERMS, COMPARE, COPY, SHORT, LISTING_KIND, magazineErrors } from '../content/glossary-magazine.mjs'
import { PLATES, SPOTS, plate, cover } from './glossary-art.js'
import { typo, splitTitle, norm, find, searchIndex, byLetter, magJs, listingsSection } from './glossary-page.js'
import { glossaryListings } from './area-listings.js'

const url = p => ({ he: `/glossary/${p.slug}/`, en: `/en/glossary/${p.slug}/` })
const items = GLOSSARY.map(p => ({ ...p, url: url(p) }))

test('every term has one chapter, a line in both languages and a drawing', () => {
  assert.deepEqual(magazineErrors(GLOSSARY, PLATES), [])
  assert.match(magazineErrors([...GLOSSARY, { slug: 'new-term' }], PLATES).join('\n'), /new-term: must be in exactly one chapter/)
  assert.deepEqual(Object.keys(COPY.he).sort(), Object.keys(COPY.en).sort())
  for (const c of CHAPTERS) for (const k of ['nav', 'title', 'intro']) assert.ok(c.he[k] && c.en[k], c.id + k)
  for (const c of Object.values(COMPARE)) for (const l of ['he', 'en']) { assert.equal(c[l].rows.length, c.he.rows.length); for (const [, v] of c[l].rows) assert.equal(v.length, c.slugs.length) }
  for (const s of [...Object.keys(SHORT.he), ...Object.keys(SHORT.en), ...Object.keys(LISTING_KIND), ...SPOTS.map(x => x[0])]) assert.ok(TERMS[s], s)
  for (const t of Object.values(TERMS)) { assert.doesNotMatch(t.en.one + t.en.find, /[א-ת]/); assert.ok(t.he.one.length <= 75 && t.en.one.length <= 95) }
})
test('drawings are whole SVG with no broken number, and the cover keeps its signs inside', () => {
  for (const s of Object.keys(PLATES)) { const v = plate(s, '#a4b0ec'); assert.doesNotMatch(v, /NaN|undefined/, s); assert.equal((v.match(/<g/g) || []).length, (v.match(/<\/g>/g) || []).length, s) }
  const c = cover(); assert.doesNotMatch(c.svg, /NaN|undefined/)
  for (const s of c.spots) { assert.ok(s.x > 2 && s.x < 98 && s.y > 2 && s.y < 98, s.slug); assert.ok(c.svg.includes(`data-t="${s.slug}"`), s.slug) }
})
test('Hebrew typography: an abbreviation gets gershayim, a quotation keeps its quotes', () => {
  assert.equal(typo('תב&quot;ע ומ"ר, נדל"ן - כך'), 'תב״ע ומ״ר, נדל״ן – כך')
  assert.equal(typo('שווקה כ"פנטהאוז" ברעננה'), 'שווקה כ"פנטהאוז" ברעננה')
  assert.deepEqual(splitTitle('טאבו (לשכת רישום המקרקעין)'), ['טאבו', 'לשכת רישום המקרקעין']); assert.deepEqual(splitTitle('פנטהאוז'), ['פנטהאוז', ''])
})
test('the search finds a term the way people type it', () => {
  const he = searchIndex(items, 'he'), en = searchIndex(items, 'en'), top = (ix, q) => find(ix, q)[0]?.i
  assert.equal(norm('תב״ע'), 'תבע')
  for (const [q, s] of [['תבע', 'taba'], ['תב"ע', 'taba'], ['נסח', 'tabu'], ['מיני פנטהאוז', 'penthouse'], ['עמלה', 'brokerage-fee'], ['וילה', 'detached-house'], ['תמא 38', 'tama-38'], ['פינוי בינוי', 'pinui-binui'], ['טופס 4', 'building-permit'], ['tabu', 'tabu']]) assert.equal(top(he, q), s, q)
  for (const [q, s] of [['purchase tax', 'purchase-tax'], ['commission', 'brokerage-fee'], ['villa', 'detached-house']]) assert.equal(top(en, q), s, q)
  assert.deepEqual(find(he, 'ארנונה'), []); assert.deepEqual(find(he, '  '), [])
})
test('the A–Z holds every term once, quotes ignored', () => {
  for (const l of ['he', 'en']) { const g = byLetter(items, l); assert.equal(g.flatMap(x => x[1]).length, GLOSSARY.length); assert.equal(new Set(g.map(x => x[0])).size, g.length) }
})
test('the page script parses in both languages', () => { for (const l of ['he', 'en']) new Function(magJs(l)) })
test('our properties: only what fits the term and is on the market; nothing fits = no section', () => {
  const im = ['https://x/1.jpg'], P = [{ id: 1, title: 'פנטהאוז', type: 'פנטהאוז', category: 'apartments', published: true, images: im }, { id: 2, title: 'מגרש', category: 'land', published: true, images: im }, { id: 3, title: 'פנטהאוז', status: 'נמכר', published: true, images: im }, { id: 4, title: 'וילה', type: 'בית פרטי', published: true, images: [] }]
  assert.deepEqual(glossaryListings(P, 'penthouse').map(p => p.id), [1]); assert.deepEqual(glossaryListings(P, 'land').map(p => p.id), [2]); assert.deepEqual(glossaryListings(P, 'house'), [])
  assert.deepEqual(glossaryListings(P, 'hub').map(p => p.id).sort(), [1, 2]); assert.equal(listingsSection('', { lang: 'he' }), '')
})
