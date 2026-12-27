import test from 'node:test'
import assert from 'node:assert/strict'
import { priceText, placeText, factLine, flags, featured, typeLabel, isRental } from './prop-view.js'
const P = { title: 'א', location: 'הוד השרון', neighborhood: 'גני צבי', category: 'apartments', rooms: '5.5', size: '136', balconySqm: 18, floor: '2', price: '4,650,000', images: ['https://x/1.jpg'] }
test('price: whole number, per month for rent, on request for a placeholder', () => {
  assert.equal(priceText(P), '4,650,000 ₪'); assert.equal(priceText(P, 'en'), '₪4,650,000')
  assert.equal(priceText({ price: '1' }), 'מחיר בפנייה'); assert.equal(priceText({ price: 0 }, 'en'), 'Price on request')
  assert.equal(priceText({ price: 9500, category: 'rentals' }), '9,500 ₪ לחודש'); assert.ok(isRental({ status: 'להשכרה' }))
})
test('place and facts in both languages; an English line has no Hebrew labels', () => {
  assert.equal(placeText(P), 'הוד השרון, גני צבי')
  assert.deepEqual(factLine(P), ['5.5 חדרים', '136 מ״ר', 'מרפסת 18 מ״ר', 'קומה 2'])
  assert.doesNotMatch(factLine(P, 'en').join(' '), /[א-ת]/); assert.equal(typeLabel('פנטהאוז', 'en'), 'Penthouse')
  assert.deepEqual(factLine({ category: 'land', dunams: 2, floor: 3, zoning: 'מגורים' }), ['2 דונם', 'מגורים'])
})
test('labels on the photo and the opening property', () => {
  assert.deepEqual(flags({ status: 'נמכר', exclusive: true }), ['נמכר']); assert.deepEqual(flags({ status: 'זמין' }), [])
  assert.deepEqual(flags({ createdAt: '2026-12-20', exclusive: true }, 'he', Date.parse('2026-12-27')), ['חדש', 'בבלעדיות'])
  assert.equal(featured([{ ...P, id: 1, status: 'נמכר' }, { ...P, id: 2, images: [] }, { ...P, id: 3, published: false }, { ...P, id: 4 }]).id, 4); assert.equal(featured([]), null)
})
