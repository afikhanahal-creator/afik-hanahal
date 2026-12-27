import test from 'node:test'
import assert from 'node:assert/strict'
import { listingsMap, townOf } from './listings-map.js'
test('the listings map holds every town with a listing, with its number, and marks the chosen one', () => {
  assert.equal(townOf('יהוד-מונסון'), 'yehud'); assert.equal(townOf('אור ים'), 'or-yam'); assert.equal(townOf('אילת'), ''); assert.equal(townOf(''), '')
  const h = listingsMap({ copy: { sea: 'ים', km: 'ק״מ', map: 'מפה' }, counts: { 'hod-hasharon': 5, hadera: 1, 'beer-yaakov': 1, 'or-yam': 1 }, sel: 'hadera' })
  assert.equal((h.match(/<a class="tl/g) || []).length, 4); assert.ok(h.includes('<i>5</i>')); assert.equal((h.match(/aria-current/g) || []).length, 1)
  assert.ok(!/#[0-9a-f]{6}/.test(h), 'its colours follow the site theme')
  for (const [, x, y] of h.matchAll(/left:([\d.]+)%;top:([\d.]+)%/g)) assert.ok(+x >= 14 && +x <= 86 && +y > 2 && +y < 98)
})
