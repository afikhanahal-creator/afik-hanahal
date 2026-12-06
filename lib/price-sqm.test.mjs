import test from 'node:test'
import assert from 'node:assert/strict'
import { pricePerSqm, sqmBasis, sqmBasisText, areaText } from './price-sqm.js'

const golda = { category: 'apartments', price: 4650000, size: '154', buildSqm: '154', balconySqm: 18 }
test('the balcony counts at half: 154 + 9 = 163 m²', () => {
  assert.deepEqual(sqmBasis(golda), { built: 154, balcony: 18, area: 163 })
  assert.equal(pricePerSqm(golda).value, 28528)
})
test('without a balcony the built area is used', () => {
  assert.equal(pricePerSqm({ category: 'apartments', price: '4,650,000', size: 154 }).value, 30195)
})
test('nothing for land, no price or no area', () => {
  assert.equal(pricePerSqm({ category: 'land', price: 1e6, size: 500 }).value, 0)
  assert.equal(pricePerSqm({ category: 'apartments', size: 100 }).value, 0)
  assert.equal(pricePerSqm({ category: 'apartments', price: 1e6 }).value, 0)
  assert.equal(pricePerSqm({ category: 'land', price: 1e6, size: 500 }, { anyCategory: true }).value, 2000)
})
test('buildSqm is used when size is empty', () => {
  assert.equal(sqmBasis({ buildSqm: '100', balconySqm: '12' }).area, 106)
})
test('the texts say what the number is based on', () => {
  assert.equal(sqmBasisText(golda), 'לפי 163 מ״ר: 154 בנוי + מחצית המרפסת (18 מ״ר)')
  assert.equal(sqmBasisText(golda, 'en'), 'Per 163 m²: 154 built + half the 18 m² balcony')
  assert.equal(areaText(golda), '154 מ״ר + מרפסת 18 מ״ר')
  assert.equal(areaText({ size: 90 }), '90 מ״ר')
})
