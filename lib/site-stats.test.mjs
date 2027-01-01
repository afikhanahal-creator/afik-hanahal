import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { shapeStats, statsFromTable } from './site-stats.js'
const rows = [{ key: 'stats', value: [{ key: 'deals', value: 1 }], updated_at: '2026-01-01' }, { key: 'sharon', value: [{ city: 'x' }], updated_at: '2026-02-01' }, { key: 'govmap_token', value: { token: 'g' }, updated_at: '2025-01-01' }]
test('the same shape Render gives', () => assert.deepEqual(shapeStats(rows), { stats: rows[0].value, sharon: rows[1].value, govmapToken: 'g', updatedAt: '2026-02-01' }))
test('a table with no numbers, an error or no answer: Render is asked', async () => {
  assert.equal(shapeStats([rows[0]]), null); assert.equal(shapeStats(null), null)
  const o = { url: 'https://db.test', key: 'k' }
  assert.equal(await statsFromTable({ ...o, fetchImpl: async () => ({ ok: false }) }), null)
  assert.equal(await statsFromTable({ ...o, fetchImpl: async () => { throw new Error('x') } }), null)
  assert.equal((await statsFromTable({ ...o, fetchImpl: async () => ({ ok: true, json: async () => rows }) })).govmapToken, 'g')
})
test('only a visitor is answered from the table; an admin still asks Render', () => assert.match(readFileSync(new URL('../api/stats.js', import.meta.url), 'utf8'), /if \(!authHeader\) \{\s+const t = await statsFromTable/))
