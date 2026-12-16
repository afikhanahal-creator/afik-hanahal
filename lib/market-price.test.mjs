// One price for a property: the rules, and the server with an in-memory app_settings. All names are made up.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as C from './market-price.js'
import * as N from './market-now.js'
import * as S from './market-refresh-server.js'
import { allowed } from './admin-roles.js'

const NOW = Date.parse('2026-12-16T10:00:00Z'), AC = '1000000001', iso = t => new Date(t).toISOString()
const prop = (id, o = {}) => ({ id, title: `בית, דוגמה ${id}`, street: `דוגמה ${id}`, location: 'רעננה', price: 7600000, status: 'בשיווק', published: true, txType: 'sale', images: ['https://x/1.jpg'], ...o })
const ad = (key, pid, price, o = {}) => ({ key, account: AC, post: key, pid: String(pid), how: 'person', kind: 'property', title: `בית למכירה, דוגמה ${pid}`, status: 'active', price, listedAt: '2026-12-01', seenAt: iso(NOW), ...o })

test('a price is read however it is typed, and a missing digit has to be confirmed', () => {
  for (const v of ['8,260,000', '₪8260000', 8260000, ' 8260000 ']) assert.deepEqual(C.checkPrice(prop(1), v), { price: 8260000 })
  assert.equal(C.checkPrice(prop(1), '826000').sure, true); assert.equal(C.checkPrice(prop(1), '826000', { sure: true }).price, 826000)
  for (const v of ['', 'abc', '-5', '8.2', 1, 9e9]) assert.ok(C.checkPrice(prop(1), v, { sure: true }).error, String(v))
  assert.equal(C.checkPrice(prop(1, { price: 0 }), 5000000).price, 5000000)
})
test('the record: the price, how it is shown, and the old number in the texts; never a part of another number', () => {
  const p = C.withPrice(prop(1, { description: 'המחיר 7,600,000 ₪. טלפון 17,600,000 או 7,600,000,1', pricePerSqm: 28000 }), 8260000, NOW)
  assert.deepEqual([p.price, p.priceDisplay, p.pricePerSqm, p.updatedAt], [8260000, '₪8,260,000', 0, NOW])
  assert.equal(p.description, 'המחיר 8,260,000 ₪. טלפון 17,600,000 או 7,600,000,1')
  assert.equal(C.withPrice(prop(1, { price: 6000, txType: 'rent' }), 6500).priceDisplay, '₪6,500 לחודש')
})
test('only open ads with another price; ₪1 is the office\'s choice', () => {
  const l = [ad('111111', 1, 7600000), ad('222222', 1, 8260000), ad('333333', 1, 1), ad('444444', 1, 7600000, { status: 'sold' }), ad('555555', 2, 7600000)]
  assert.deepEqual(C.priceAds(prop(1, { price: 8260000 }), l).map(x => x.key), ['111111'])
})
function world() {
  const rows = new Map(), from = () => {
    const st = { op: 'select', f: [] }, hit = k => st.f.every(([op, v]) => (op === 'eq' ? k === v : k.startsWith(v.replace(/%$/, ''))))
    const run = () => { const keys = [...rows.keys()].filter(hit); if (st.op === 'delete') { keys.forEach(k => rows.delete(k)); return {} } const data = keys.map(k => ({ key: k, value: structuredClone(rows.get(k)) })); return { data: st.one ? data[0] || null : data } }
    const q = { select: () => q, delete: () => { st.op = 'delete'; return q }, eq: (_, v) => { st.f.push(['eq', v]); return q }, like: (_, v) => { st.f.push(['like', v]); return q }, maybeSingle: () => { st.one = true; return q },
      upsert: async r => { rows.set(r.key, structuredClone(r.value)); return {} }, insert: async r => (rows.has(r.key) ? { error: { message: 'duplicate' } } : (rows.set(r.key, structuredClone(r.value)), {})), then: (a, b) => Promise.resolve(run()).then(a, b) }
    return q
  }
  const props = [prop(1), prop(2)], db = { from, rows }, d = { properties: async () => structuredClone(props), notify: async () => {}, savePrice: async (id, price) => { props.find(p => String(p.id) === id).price = price; return { ok: true } } }
  for (const a of [ad('111111', 1, 7600000), ad('222222', 1, 8260000), ad('333333', 1, 7600000)]) rows.set(`mkl:${AC}:${a.key}`, a)
  rows.set(`mka:${AC}`, { id: AC, name: 'חשבון', status: 'connected', complete: true, syncedAt: iso(NOW) })
  return { db, d, props, jobs: () => [...rows].filter(([k]) => k.startsWith('rfj:')).map(([, v]) => v), set: b => S.setPrice(db, d, { pid: '1', ...b }, { by: 'דנה', now: NOW }), ag: (what, b = {}) => S.agent(db, d, what, { version: '8', ...b }, { now: NOW }) }
}
test('one price: the system at once, a job for every ad with another price, done only when it was seen', async () => {
  const w = world()
  assert.equal((await w.set({ price: '826000' })).sure, true); assert.equal(w.props[0].price, 7600000); assert.equal(w.jobs().length, 0)
  const r = await w.set({ price: '8,260,000' })
  assert.deepEqual([r.changed, r.made.length, w.props[0].price], [true, 2, 8260000])
  assert.equal((await w.set({ price: 8260000 })).made.length, 0)                                  // twice = still one job an ad
  assert.match((await w.ag('next', { version: '7' })).reason, /גרסה ישנה/)
  const { job } = await w.ag('next')
  assert.deepEqual([job.action, job.price], ['price', { from: 7600000, to: 8260000 }])
  assert.equal((await w.ag('acting', { id: job.id })).go, true)
  assert.equal((await w.ag('result', { id: job.id, outcome: 'repriced', verified: true, after: { price: 8260000 } })).status, 'done')
  assert.equal(w.db.rows.get(`mkl:${w.jobs().find(j => j.id === job.id).ref}`).price, 8260000)
  assert.equal(w.db.rows.get('publish_guard_log'), undefined)                                       // an edit doesn't use the day's ads
  const two = (await w.ag('next')).job; await w.ag('acting', { id: two.id })
  assert.equal((await w.ag('result', { id: two.id, outcome: 'repriced' })).status, 'approval')     // not seen = not a success
})
test('what stopped because of the old price is closed, never told as done; a text written with it is written again', async () => {
  const w = world(), j = (id, o) => w.db.rows.set(`rfj:${id}`, { id, pid: '1', ref: `${AC}:111111`, kind: 'repost', manual: true, sim: false, status: 'approval', outcome: 'mismatch', createdAt: iso(NOW), due: iso(NOW), endedAt: iso(NOW), ...o })
  j('1-a', {}); j('1-b', { ref: `${AC}:222222`, status: 'waiting', outcome: '', endedAt: null, pack: { title: 'x', text: '7,600,000', photos: [], warn: [] }, packTries: 1 })
  assert.match((await S.act(w.db, w.d, { op: 'job', id: '1-a', do: 'happened' }, { now: NOW })).error, /לפני שנגעה/)
  assert.ok(N.untouched(w.db.rows.get('rfj:1-a'))); assert.equal(w.db.rows.get(`mkl:${AC}:111111`).status, 'active')
  const r = await w.set({ price: 8260000 })
  assert.equal(w.db.rows.get('rfj:1-a').status, 'cancelled'); assert.equal(w.db.rows.get('rfj:1-b').pack, undefined); assert.equal(r.made.length, 2)
})
test('only a manager sets a price', () => { assert.equal(!!allowed('editor', { method: 'POST', action: 'market-price' }).ok, false); assert.equal(!!allowed('manager', { method: 'POST', action: 'market-price' }).ok, true) })
