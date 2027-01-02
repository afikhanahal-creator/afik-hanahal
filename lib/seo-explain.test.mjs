import test from 'node:test'
import assert from 'node:assert/strict'
import { explain, EXPLAINED } from './seo-explain.js'

test('every number has an explanation in both languages, for a real value, zero and a missing one', () => {
  for (const id of EXPLAINED) for (const lang of ['he', 'en']) for (const x of [{ v: 90, prev: 84, of: 204 }, { v: 0, prev: 0, of: 0 }, { v: null }]) {
    const e = explain(id, x, lang); assert.ok(e.what.length > 20, id)
    const all = `${e.what} ${e.read} ${e.next}`; assert.ok(!/NaN|Infinity|undefined|null/.test(all), `${id}: ${all}`)
    assert.equal(/[א-ת]/.test(all), lang === 'he', `${id} ${lang}`); assert.ok(['', 'good', 'mid', 'low'].includes(e.tone))
  }
  assert.equal(explain('nope', { v: 1 }), null); assert.equal(explain('clicks', {}), null)
})
test('the reading follows the value', () => {
  assert.match(explain('clicks', { v: 90, prev: 84 }).read, /בערך 3 כניסות ביום.*עלייה של 7%/); assert.match(explain('clicks', { v: 5, prev: 3 }).read, /מקרי/)
  assert.match(explain('position', { v: 28.4, prev: 27.5 }).read, /עמוד 3\. כמעט בלי שינוי/); assert.equal(explain('position', { v: 8, prev: 15 }).tone, 'good'); assert.match(explain('position', { v: 8, prev: 15 }).read, /טוב מקודם/)
  assert.match(explain('ctr', { v: .47 }).read, /213/); assert.match(explain('indexed', { v: 101, of: 204 }).read, /50%.*חסרים 103/)
  assert.match(explain('contacts', { v: 4, of: 71 }).read, /18 כניסות/); assert.equal(explain('ms', { v: 190 }).tone, 'good'); assert.equal(explain('broken', { v: 0 }).tone, 'good')
})
