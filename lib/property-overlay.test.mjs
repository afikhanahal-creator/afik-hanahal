import test from 'node:test'
import assert from 'node:assert/strict'
import { newerFromTable } from '../api/properties.js'

test('a property fixed in the table more recently than Render\'s copy wins in the admin list', async () => {
  const list = [{ id: 1, size: 154, updatedAt: '2026-12-01T00:00:00Z' }, { id: 2, size: 5 }, { id: 3, size: 9, updatedAt: '2026-12-08T00:00:00Z' }]
  const read = []
  const out = await newerFromTable(list, [{ id: '1', u: '2026-12-07T00:00:00Z' }, { id: '2', u: null }, { id: '3', u: '2026-12-07T00:00:00Z' }],
    async id => { read.push(id); return { id, size: 136, updatedAt: '2026-12-07T00:00:00Z' } })
  assert.deepEqual(out.map(p => p.size), [136, 5, 9])
  assert.deepEqual(read, [1])   // only the newer one is read in full
})

test('no stamps (the table unreachable) → Render\'s list as it is', async () => {
  const list = [{ id: 1, size: 154 }]
  assert.equal(await newerFromTable(list, null), list)
})

test('a stamp in milliseconds (the admin saves Date.now()) counts too', async () => {
  const list = [{ id: 7, size: 154, updatedAt: 1796500000000 }]
  const out = await newerFromTable(list, [{ id: '7', u: '1796556893354' }], async id => ({ id, size: 136, updatedAt: 1796556893354 }))
  assert.equal(out[0].size, 136)
})
