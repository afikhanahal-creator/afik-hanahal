import { test } from 'node:test'
import assert from 'node:assert/strict'
import { trashAdd, trashFind, trashRemove, trashPrune, trashView, TRASH_MAX, TRASH_DAYS, createTrash } from './property-trash.js'

const P = (id, extra = {}) => ({ id, title: `נכס ${id}`, city: 'הוד השרון', price: 1000, images: ['data:x', `https://cdn/x${id}.jpg`], ...extra })

test('a deleted property is kept whole, the newest copy of each id', () => {
  const now = Date.parse('2026-12-06T10:00:00Z')
  let l = trashAdd([], P(1), { now })
  l = trashAdd(l, P(1, { title: 'שונה' }), { now: now + 1000 })
  assert.equal(l.length, 1)
  assert.equal(trashFind(l, '1').property.title, 'שונה')
  assert.deepEqual(trashRemove(l, 1), [])
  assert.equal(trashAdd(l, null, { now }).length, 1)
})

test('kept 180 days and at most 80', () => {
  const now = Date.parse('2026-12-06T10:00:00Z')
  let l = []
  for (let i = 1; i <= TRASH_MAX + 5; i++) l = trashAdd(l, P(i), { now })
  assert.equal(l.length, TRASH_MAX)
  assert.equal(trashFind(l, 1), null)       // the oldest went
  assert.equal(trashPrune(l, now + (TRASH_DAYS + 1) * 86400e3).length, 0)
})

test('the view: newest first, the first real photo, days left', () => {
  const now = Date.parse('2026-12-06T10:00:00Z')
  const l = trashAdd(trashAdd([], P(1), { now: now - 86400e3 }), P(2), { now })
  const v = trashView(l, now)
  assert.equal(v[0].id, 2)
  assert.equal(v[0].image, 'https://cdn/x2.jpg')
  assert.equal(v[1].daysLeft, TRASH_DAYS - 1)
})

test('stored through app_settings', async () => {
  let stored = null
  const fetchImpl = async (url, opts = {}) => {
    if (opts.method === 'POST') { stored = JSON.parse(opts.body).value; return { ok: true, json: async () => ({}) } }
    return { ok: true, json: async () => (stored ? [{ value: stored }] : []) }
  }
  const t = createTrash({ supaUrl: 'https://x.supabase.co', supaKey: 'k', fetchImpl })
  assert.equal(await t.add(P(5)), 1)
  assert.equal((await t.read())[0].property.title, 'נכס 5')
})
