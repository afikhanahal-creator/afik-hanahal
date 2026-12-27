import test from 'node:test'
import assert from 'node:assert/strict'
import { withPriceHistory, dropActive } from './price-history.js'
const T = Date.UTC(2026, 11, 27), DAY = 86400000
const h = (a, b, t = T) => { const { priceWas, priceDropAt } = withPriceHistory(a, b, t); return [priceWas, priceDropAt] }

test('a lower price is remembered, a higher one forgets it, the same one keeps it', () => {
  assert.deepEqual(h({ price: '4,750,000' }, { price: 4650000 }), [4750000, T])
  const once = withPriceHistory({ price: 4750000 }, { price: 4650000 }, T)
  assert.deepEqual(h(once, { price: 4650000 }, T + DAY), [4750000, T], 'a save of something else, from a copy that never heard of the drop')
  assert.deepEqual(h(once, { price: 4550000 }, T + DAY), [4750000, T + DAY], 'a second drop is told from the first price')
  assert.deepEqual(h(once, { price: 4800000 }, T + DAY), [undefined, undefined])
  assert.deepEqual(h(once, { price: 4500000 }, T + 90 * DAY), [4650000, T + 90 * DAY], 'an old drop is over')
})
test('never a drop: a new listing, a hidden price, a typo put right, sale against rent, a number sent by the browser', () => {
  assert.deepEqual(h(null, { price: 1, priceWas: 9e6, priceDropAt: T }), [undefined, undefined])
  assert.deepEqual(h({ price: 5e6 }, { price: 0 }), [undefined, undefined])
  assert.deepEqual(h({ price: 0 }, { price: 5e6 }), [undefined, undefined])
  assert.deepEqual(h({ price: 46500000 }, { price: 4650000 }), [undefined, undefined])
  assert.deepEqual(h({ price: 3e6, txType: 'sale' }, { price: 2.9e6, txType: 'rent' }), [undefined, undefined])
  assert.deepEqual(h({ price: 5e6 }, { price: 5e6, priceWas: 6e6, priceDropAt: T }), [undefined, undefined])
})
test('shown for 60 days', () => {
  const p = { price: 90, priceWas: 100, priceDropAt: T }
  assert.equal(dropActive({ ...p, price: 9e5, priceWas: 1e6 }, T + 59 * DAY), true)
  assert.equal(dropActive({ ...p, price: 9e5, priceWas: 1e6 }, T + 61 * DAY), false)
})
