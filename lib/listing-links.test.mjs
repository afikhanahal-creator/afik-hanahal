import test from 'node:test'
import assert from 'node:assert/strict'
import { cityAreaSlug, listingsFor, relatedListings, listingPages, listingsBlock, injectListings } from './listing-links.js'

const P = [
  { id: 1, title: 'דו משפחתי בגני צבי', location: 'הוד השרון', category: 'projects', status: 'בשיווק', region: 'שרון', price: 9900000 },
  { id: 2, title: 'קרקע חקלאית', location: 'הוד השרון ', category: 'land', status: 'בשיווק', region: 'שרון', price: '' },
  { id: 3, title: 'משרד', location: 'הוד השרון', category: 'commercial', status: 'הושכר', region: 'שרון' },
  { id: 4, title: 'דירה', location: 'כפר סבא', category: 'apartments', status: 'בשיווק', region: 'שרון' },
  { id: 5, title: 'קרקע בחדרה', location: 'חדרה', category: 'land', status: 'בשיווק', region: 'חוף' },
  { id: 6, title: 'טיוטה', location: 'הוד השרון', category: 'land', published: false },
  { id: 'bad id!', title: 'x', location: 'הוד השרון', category: 'land' },
]

test('a listing city maps to its area page', () => {
  assert.equal(cityAreaSlug('הוד השרון '), 'hod-hasharon')
  assert.equal(cityAreaSlug('כפר-סבא'), 'kfar-saba')
  assert.equal(cityAreaSlug("Ra'anana"), 'raanana')
  assert.equal(cityAreaSlug('חדרה'), '')
})

test('content pages list only available, published listings they cover', () => {
  assert.deepEqual(listingsFor(P, 'hod-hasharon').map(p => p.id), [1, 2])
  assert.deepEqual(listingsFor(P, 'land-for-sale').map(p => p.id), [2, 5])
  assert.deepEqual(listingsFor(P, 'sharon-region').map(p => p.id), [1, 2, 4])
  assert.deepEqual(listingsFor(P, 'central-israel').map(p => p.id), [1, 2, 4, 5])
})

test('related listings: same city first, never itself, never closed or unpublished', () => {
  const r = relatedListings(P, P[1], 6).map(p => p.id)
  assert.equal(r[0], 1)
  assert.ok(!r.includes(2) && !r.includes(3) && !r.includes(6))
})

test('a listing links its city page and the service that fits it', () => {
  const land = listingPages(P[1]).map(x => x.href)
  assert.deepEqual(land.slice(0, 2), ['/areas/hod-hasharon/', '/services/land-for-sale/'])
  assert.ok(listingPages(P[4]).some(x => x.href === '/areas/central-israel/'))
  assert.ok(listingPages(P[0], 'en').every(x => x.href.startsWith('/en/')))
})

test('the block goes before the related links, once', () => {
  const page = '<article><h1>x</h1><p>text</p><h2>שירותים קשורים</h2><div class="grid"></div></article>'
  const block = listingsBlock(listingsFor(P, 'hod-hasharon'), 'hod-hasharon')
  assert.match(block, /נכסים זמינים כעת בהוד השרון/)
  assert.match(block, /href="\/p\/1"/)
  const out = injectListings(page, block)
  assert.ok(out.indexOf('class="listings"') < out.indexOf('שירותים קשורים'))
  assert.equal(injectListings(out, block), out)
  assert.equal(injectListings(page, ''), page)
  assert.match(injectListings('<article><p>a</p></article>', block), /class="listings"[\s\S]*<\/article>/)
})
