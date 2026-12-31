import test from 'node:test'
import assert from 'node:assert/strict'
import { swapPropertyText, fieldsWith } from './property-text.js'

const p = { id: 1, type: 'דירת גן', title: 'דירת גן, 7 חד׳', description: 'דירת גן בפרויקט. הדירה מגיעה עם חניה.', price: 7500000, images: ['a'], updatedAt: 5 }

test('the phrases are replaced and nothing else in the record moves', () => {
  const r = swapPropertyText(p, [{ f: 'type', from: 'דירת גן', to: 'דופלקס גן' }, { f: 'title', from: 'דירת גן', to: 'דופלקס גן' }, { f: 'description', from: 'דירת גן בפרויקט', to: 'דופלקס גן בפרויקט' }, { f: 'description', from: 'הדירה מגיעה', to: 'הדופלקס מגיע' }], 9)
  assert.deepEqual(r.p, { ...p, type: 'דופלקס גן', title: 'דופלקס גן, 7 חד׳', description: 'דופלקס גן בפרויקט. הדופלקס מגיע עם חניה.', updatedAt: 9 })
  assert.equal(p.type, 'דירת גן'); assert.deepEqual(Object.keys(fieldsWith(p, 'דירת גן')), ['type', 'title', 'description']); assert.deepEqual(fieldsWith(r.p, 'דירת גן'), {})
})
test('a phrase that is missing, repeated, or not a text field changes nothing', () => {
  for (const s of [[], [{ f: 'price', from: '7', to: '8' }], [{ f: 'title', from: 'וילה', to: 'x' }], [{ f: 'description', from: 'ד', to: 'x' }], [{ f: 'title', from: 'דירת', to: ' ' }], [{ f: 'title', from: 'דירת גן', to: 'x' }, { f: 'type', from: 'nope', to: 'y' }]]) {
    const r = swapPropertyText(p, s); assert.ok(r.error && !r.p, JSON.stringify(s))
  }
})
