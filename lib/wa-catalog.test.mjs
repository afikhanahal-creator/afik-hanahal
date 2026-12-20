import test from 'node:test'
import assert from 'node:assert/strict'
import { catalogItem, catalogPlan, belongsInCatalog, catalogImages, factsLine, cutText, itemHash, workOf, catalogTotals, catalogError, cleanSettings } from './wa-catalog.js'
import { greenBody, matchLinked } from './wa-catalog-server.js'

const SUPA = 'https://abc.supabase.co/storage/v1/object/public/property-images/a.jpg'
const prop = (o = {}) => ({ id: 1796543765011, title: 'דירת 4 חדרים בהוד השרון', location: 'הוד השרון', neighborhood: 'נווה נאמן', street: 'גולדה מאיר 5', price: 4400000, rooms: 4, size: 154, balconySqm: 18, floor: '3', totalFloors: '8', parkingCount: 2, elevator: true, description: 'דירה מוארת עם נוף פתוח. משופצת לפני שנתיים. קרובה לבתי ספר.', images: [SUPA, SUPA, 'https://x.example/b.jpg', 'data:image/png;base64,AAA'], published: true, ...o })

test('a catalog item carries only the record\'s own facts, the price as chosen and the property\'s link', () => {
  const it = catalogItem(prop())
  assert.equal(it.retailerId, 'afik-1796543765011')
  assert.equal(it.name, 'דירת 4 חדרים בהוד השרון')
  assert.equal(it.price, '4400000')
  assert.equal(it.currency, 'ILS')
  assert.match(it.url, /^https:\/\/www\.afikhanahal\.co\.il\/p\/1796543765011\?utm_source=whatsapp&utm_medium=catalog/)
  assert.match(it.description, /גולדה מאיר 5, נווה נאמן, הוד השרון/)
  assert.match(it.description, /4 חדרים · 154 מ״ר · מרפסת 18 מ״ר · קומה 3 מתוך 8 · 2 חניות · מעלית/)
  assert.match(it.description, /055-981-1814/)
  assert.doesNotMatch(it.description, /מחיר בפנייה/)
  const hidden = catalogItem(prop(), { showPrice: false })
  assert.equal(hidden.price, '')
  assert.match(hidden.description, /מחיר בפנייה/)
  assert.equal(catalogItem(prop({ price: 0 })).price, '')
  assert.doesNotMatch(catalogItem(prop({ hideAddress: true })).description, /גולדה/)
  assert.match(catalogItem(prop({ category: 'rentals', price: 9000 })).description, /₪9,000 לחודש/)
})

test('photos: https only, no repeats, JPEG through the CDN, at most 10', () => {
  const imgs = catalogImages(prop())
  assert.equal(imgs.length, 2)
  assert.ok(imgs.every(u => u.startsWith('https://wsrv.nl/?url=') && u.includes('output=jpg')))
  assert.equal(catalogImages(prop({ images: Array.from({ length: 14 }, (_, i) => `https://x.example/${i}.jpg`) })).length, 10)
  assert.equal(greenBody(catalogItem(prop())).imageUrl, imgs[0])
  assert.equal('images' in greenBody(catalogItem(prop())), false)
  assert.equal('price' in greenBody(catalogItem(prop(), { showPrice: false })), false)
})

test('only what is on the site belongs in the catalog', () => {
  assert.equal(belongsInCatalog(prop()), true)
  assert.equal(belongsInCatalog(prop({ published: false })), false)
  assert.equal(belongsInCatalog(prop({ status: 'sold' })), false)
  assert.equal(belongsInCatalog(prop({ images: [] })), false)
  assert.equal(belongsInCatalog(prop({ title: ' ' })), false)
})

test('the plan: new → create, changed → update, gone from the site → delete, the same → keep', () => {
  const a = prop(), b = prop({ id: 2, title: 'מגרש' }), c = prop({ id: 3, published: false })
  const itemA = catalogItem(a)
  const state = { [String(a.id)]: { productId: 'p1', hash: itemHash(itemA) }, 2: { productId: 'p2', hash: 'old' }, 3: { productId: 'p3' }, 9: { productId: 'p9' } }
  const plan = catalogPlan([a, b, c, prop({ id: 4, title: 'חדש' })], state)
  const op = id => plan.find(x => x.id === String(id)).op
  assert.equal(op(a.id), 'keep')
  assert.equal(op(2), 'update')
  assert.equal(op(3), 'delete')
  assert.equal(op(9), 'delete')
  assert.equal(op(4), 'create')
  assert.deepEqual(workOf(plan).map(x => x.op), ['create', 'update', 'delete', 'delete'])
  assert.deepEqual(catalogTotals(plan), { inCatalog: 1, create: 1, update: 1, delete: 2, skip: 0 })
  // the price choice changes the item → an update
  const p2 = catalogPlan([a], state, { priceOf: () => false })
  assert.equal(p2[0].op, 'update')
})

test('texts are cut on a sentence', () => {
  assert.equal(cutText('אחת. שתיים. שלוש ארוכה מאוד', 14), 'אחת. שתיים.')
  assert.equal(cutText('קצר', 10), 'קצר')
  assert.ok(cutText('א'.repeat(50), 20).endsWith('…'))
  assert.equal(factsLine({}), '')
})

test('an item the office made in the app is matched, never one of ours', () => {
  const p = prop({ id: 1790232349039, title: 'הזדמנות להשקעה בקרקע חקלאית פרטית בדרום חדרה' })
  assert.ok(matchLinked(p, [{ id: '1', url: 'https://www.afikhanahal.co.il/?p=1790232349039#properties', retailer_id: 'vs9y' }]))
  assert.ok(matchLinked(p, [{ id: '2', name: 'הזדמנות להשקעה בקרקע חקלאית פרטית בדרום חדרה', url: '' }]))
  assert.ok(matchLinked(prop({ street: 'קציר 16', title: 'דירה בבאר יעקב' }), [{ id: '5', name: 'דירת 4 חדרים למכירה | באר יעקב, קציר 16', url: 'https://www.yad2.co.il/item/x' }]))
  assert.equal(matchLinked(prop({ street: 'קציר 1', title: 'x' }), [{ id: '6', name: 'באר יעקב, קציר 16' }]), null)
  assert.equal(matchLinked(p, [{ id: '3', url: 'https://www.afikhanahal.co.il/?p=17902323490399' }]), null)
  assert.equal(matchLinked(p, [{ id: '4', retailer_id: 'afik-1790232349039', url: '/p/1790232349039' }]), null)
})

test('Green\'s refusals in words; settings', () => {
  assert.equal(catalogError(400, 'Catalog mutations require a business account').code, 'not-business')
  assert.equal(catalogError(466, '').code, 'quota')
  assert.equal(catalogError(500, 'x').code, 'error')
  assert.deepEqual(cleanSettings({}), { mode: 'auto', notify: true })
  assert.deepEqual(cleanSettings({ mode: 'off', notify: false }), { mode: 'off', notify: false })
})

import { bizPack, statusCaption, statusProblem, statusError, productLink, priceText } from './wa-catalog.js'
test('the copy package: every field from the record, the photos for the app, the status caption', () => {
  const pk = bizPack(prop(), { productId: '25123456789012345' })
  assert.deepEqual(pk.fields.map(f => f.key), ['name', 'price', 'description', 'url', 'code'])
  assert.equal(pk.fields.find(f => f.key === 'price').value, '4400000')
  assert.equal(pk.photos.length, 2)
  assert.equal(pk.productLink, 'https://wa.me/p/25123456789012345/972559811814')
  assert.match(pk.all, /₪4,400,000/)
  const hidden = bizPack(prop(), { showPrice: false })
  assert.equal(hidden.fields.find(f => f.key === 'price').value, '')
  assert.doesNotMatch(hidden.all + hidden.statusCaption, /4,400,000|4400000/)
  assert.match(hidden.statusCaption, /מחיר בפנייה/)
  const cap = statusCaption(prop())
  assert.match(cap, /^למכירה: דירת 4 חדרים/)
  assert.match(cap, /utm_medium=status/)
  assert.ok(cap.length <= 1024)
  assert.match(statusCaption(prop({ category: 'rentals', price: 9000, title: 'דירה להשכרה' })), /^דירה להשכרה\n[\s\S]*₪9,000 לחודש/)
  assert.ok(statusCaption(prop({ title: 'א'.repeat(1500) })).length <= 1024)
  assert.equal(productLink('abc'), '')
  assert.equal(priceText(prop({ price: 0 })), 'מחיר בפנייה')
})
test('statuses: a property once a day, three a day at most, a test never counts', () => {
  const now = Date.now()
  assert.equal(statusProblem([], 1, now), '')
  assert.match(statusProblem([{ id: 1, ok: true, at: now - 3600e3 }], 1, now), /כבר פורסם/)
  assert.equal(statusProblem([{ id: 1, ok: true, at: now - 25 * 3600e3 }], 1, now), '')
  assert.equal(statusProblem([{ id: 1, ok: true, test: true, at: now - 60e3 }], 1, now), '')
  assert.equal(statusProblem([{ id: 1, ok: false, at: now - 60e3 }], 1, now), '')
  const three = [2, 3, 4].map(id => ({ id, ok: true, at: now - 60e3 }))
  assert.match(statusProblem(three, 1, now), /ספאם/)
  assert.equal(statusError(403, 'There is no access to the functionality of the beta version of the status methods').code, 'beta')
})
