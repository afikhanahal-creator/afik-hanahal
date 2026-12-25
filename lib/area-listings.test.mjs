import { test } from 'node:test'
import assert from 'node:assert/strict'
import { townOf, areaSlugFor, listingsFor, landListings, areaSection, sitemapImages, AREA_TOWNS } from './area-listings.js'
import { AREAS } from '../content/areas.mjs'

const P = [
  { id: 1, title: 'דירת 5 חדרים', location: 'הוד השרון', price: 4650000, rooms: 5, size: 136, category: 'apartments', published: true, images: ['https://x.supabase.co/storage/v1/object/public/property-media/a.jpg?x=1&y=2'] },
  { id: 2, title: 'מגרש "פינתי"', location: 'הוד השרון, גני צבי', price: 0, category: 'land', published: true },
  { id: 3, title: 'נמכר', location: 'הוד השרון', status: 'נמכר', category: 'land', published: true },
  { id: 4, title: 'מוסתר', location: 'הוד השרון', published: false },
  { id: 5, title: 'משרד להשכרה', location: 'רעננה', price: 9000, category: 'rentals', published: true },
  { id: 6, title: 'דירה', location: 'באר-יעקב', price: 2500000, category: 'apartments', published: true },
  { id: 7, title: 'בית', location: 'אשדוד', category: 'apartments', published: true },
]
test('every area page has its towns, and a town is read from the location', () => {
  for (const a of AREAS) assert.ok(AREA_TOWNS[a.slug]?.length, `no towns for ${a.slug}`)
  assert.equal(townOf(P[1]), 'הוד השרון'); assert.equal(townOf(P[5]), 'באר יעקב'); assert.equal(townOf(P[6]), '')
  assert.equal(townOf({ location: 'רמת השרון' }), 'רמת השרון')
  assert.equal(areaSlugFor(P[0]), 'hod-hasharon'); assert.equal(areaSlugFor({ location: 'נתניה' }), 'sharon-region'); assert.equal(areaSlugFor(P[6]), '')
})
test('only what is on the market: never sold, hidden or another town', () => {
  assert.deepEqual(listingsFor('hod-hasharon', P).map(p => p.id).sort(), [1, 2])
  assert.deepEqual(listingsFor('sharon-region', P).map(p => p.id).sort(), [1, 2, 5])
  assert.deepEqual(listingsFor('central-israel', P).map(p => p.id), [6])
  assert.deepEqual(landListings(P).map(p => p.id), [2])
  assert.deepEqual(listingsFor('nope', P), [])
})
test('the section: links, escaped text, price or "on request", valid JSON-LD; empty town = nothing', () => {
  const h = areaSection(listingsFor('hod-hasharon', P), { place: 'הוד השרון', origin: 'https://s' })
  assert.match(h, /href="\/p\/1"/); assert.match(h, /₪4,650,000/); assert.match(h, /מחיר בפנייה/); assert.doesNotMatch(h, /מגרש "פינתי"<\/b>/)
  const ld = JSON.parse(/ld\+json">([\s\S]*?)<\/script>/.exec(h)[1]); assert.equal(ld.numberOfItems, 2); assert.match(ld.itemListElement[0].url, /^https:\/\/s\/p\/\d$/)
  const en = areaSection(listingsFor('raanana', P), { place: "Ra'anana", lang: 'en', origin: 'https://s' })
  assert.match(en, /for rent/i); assert.match(en, /a month/); assert.match(en, /\/p\/5\?lang=en/)
  assert.equal(areaSection([], { place: 'x', origin: '' }), '')
})
test('sitemap images: https only, XML-escaped, never inline', () => {
  const x = sitemapImages(P[0]); assert.match(x, /<image:loc>https:/); assert.doesNotMatch(x, /&(?!amp;|quot;|lt;|gt;)/)
  assert.equal(sitemapImages({ images: ['data:image/png;base64,AA'] }), '')
})
