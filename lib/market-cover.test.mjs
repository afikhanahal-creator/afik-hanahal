// Another main photo for a weak ad: when, which one, whether it helped, and the whole way through the queue. Made-up data.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as C from './market-cover.js'
import * as P from './market-pilot.js'
import * as S from './market-refresh-server.js'

const NOW = Date.parse('2026-12-16T07:05:00Z'), DAY = 864e5, AC = '1000000001', u = n => `https://x/${n}.jpg`
const prop = (id, o = {}) => ({ id, title: `נכס ${id}`, street: `הדגמה ${id}`, location: 'רעננה', price: 5000000, txType: 'sale', status: 'בשיווק', published: true, images: [u(1), u(2), u(3)], ...o })
// `c` = clicks of the last 14 days, read today
const ad = (pid, c, o = {}) => ({ account: AC, key: `${pid}1111`, post: `${pid}1111`, lid: `${pid}999999`, title: `מודעה ${pid}`, pid: String(pid), how: 'person', kind: 'property', status: 'active', listedAt: '2026-12-01', price: 5000000, clicks: c, hist: { '2026-12-16': { 7: [Math.round(c / 2)], 14: [c] } }, seenAt: new Date(NOW).toISOString(), ...o })
const ref = pid => `${AC}:${pid}1111`, change = (o = {}) => ({ day: '2026-12-01', from: u(1), to: u(2), back: false, before: 1, ...o })
const after = (c7, cover) => ad(1, c7 * 2, { listedAt: '2026-11-01', covers: [cover], hist: { '2026-12-16': { 7: [c7] } } })

test('only a weak ad, a week old, with photos that were not first yet', () => {
  const n = (l, o) => C.nextCover(prop(1), l, { now: NOW, advice: 'weak', ...o })
  assert.deepEqual(n(ad(1, 2)), { photos: [1, 2, 3] })
  for (const advice of ['good', 'ok', 'early', 'none']) assert.equal(n(ad(1, 2), { advice }), null)
  assert.equal(n(ad(1, 2, { listedAt: '2026-12-11' })), null)
  assert.equal(C.nextCover(prop(1, { images: [u(1)] }), ad(1, 2), { now: NOW, advice: 'weak' }), null)
})
test('once in two weeks, never after a change that was not measured; worse goes back, better stays', () => {
  const n = (l, advice = 'weak') => C.nextCover(prop(1), l, { now: NOW, advice })
  assert.equal(n(after(1, change({ day: '2026-12-05' }))), null)
  assert.equal(n({ ...after(1, change()), hist: {}, clicks: null }), null)
  assert.deepEqual(n(after(1, change())), { back: true, photo: 1 }); assert.equal(n(after(1, change()), 'good'), null)
  assert.deepEqual(n(after(1, change({ back: true, from: u(2), to: u(1) }))), { photos: [3] })
  assert.equal(n(after(70, change()), 'ok'), null); assert.equal(C.coverResult(after(70, change()), NOW).verdict, 'up')
  assert.equal(C.coverResult(after(7, change()), NOW).verdict, 'same')
  assert.match(C.coverLine(after(70, change()), NOW), /לפני: 1 .*עכשיו: 10/); assert.match(C.coverLine(after(1, change({ day: '2026-12-14' })), NOW), /21\.12/)
})
test('a try that failed rests a day, one that had no photo rests two weeks', () => {
  const j = o => [{ kind: 'cover', ref: ref(1), status: 'failed', endedAt: '2026-12-15T07:00:00Z', ...o }], n = jobs => C.nextCover(prop(1), ad(1, 2), { now: NOW, advice: 'weak', jobs })
  assert.ok(n(j())); assert.equal(n(j({ endedAt: '2026-12-16T05:00:00Z' })), null); assert.equal(n(j({ status: 'deferred' })), null); assert.equal(n([...j(), ...j({ endedAt: '2026-12-14T07:00:00Z' })]), null)
})
test('in the pilot: only when allowed, before an ad is replaced, and the renewal keeps its turn', () => {
  const row = (o, l = ad(1, 2), jobs = []) => P.pilotPlan({ pilot: { ...P.DEFAULT_PILOT, on: true, pids: ['1'], at: '2026-12-01T00:00:00Z', ...o }, properties: [prop(1)], listings: [l], jobs, advice: { [ref(1)]: 'weak' }, now: NOW })[0]
  assert.equal(row({}).kind, 'renew'); assert.deepEqual([row({ cover: true, relist: true }).kind, row({ cover: true }).day], ['cover', '2026-12-16'])
  assert.equal(row({ relist: true }).kind, 'repost')
  const l = ad(1, 2, { covers: [change({ day: '2026-12-15' })] }); assert.equal(row({ cover: true, relist: true }, l).kind, 'renew')
  assert.notEqual(row({ cover: true }, ad(1, 2, { review: true })).kind, 'cover')
  const f = [{ id: 'c', pid: '1', ref: ref(1), kind: 'cover', pilot: true, manual: true, sim: false, status: 'failed', createdAt: '2026-12-16T05:00:00Z', endedAt: '2026-12-16T05:00:00Z' }]
  const r = row({ cover: true }, ad(1, 2), f); assert.equal(r.kind, 'renew'); assert.equal(r.why, '')
})

function fakeDb() {
  const rows = new Map()
  const from = () => {
    const st = { op: 'select', f: [] }, hit = k => st.f.every(([op, v]) => (op === 'eq' ? k === v : k.startsWith(v.replace(/%$/, ''))))
    const run = () => { const keys = [...rows.keys()].filter(hit); if (st.op === 'delete') { keys.forEach(k => rows.delete(k)); return {} } const data = keys.map(k => ({ key: k, value: structuredClone(rows.get(k)) })); return { data: st.single ? data[0] || null : data } }
    const q = { select: () => q, delete: () => { st.op = 'delete'; return q }, eq: (_, v) => { st.f.push(['eq', v]); return q }, like: (_, v) => { st.f.push(['like', v]); return q }, maybeSingle: () => { st.single = true; return q },
      upsert: async r => { rows.set(r.key, structuredClone(r.value)); return {} }, insert: async r => (rows.has(r.key) ? { error: { message: 'duplicate' } } : (rows.set(r.key, structuredClone(r.value)), {})), then: (a, b) => Promise.resolve(run()).then(a, b) }
    return q
  }
  return { rows, from }
}
async function world() {
  const db = fakeDb(), d = { properties: async () => [1, 2, 3, 4].map(i => prop(i)), notify: async () => {} }
  for (const a of [ad(1, 2), ad(2, 40), ad(3, 40), ad(4, 40)]) db.rows.set(`mkl:${AC}:${a.key}`, a)
  db.rows.set(`mka:${AC}`, { id: AC, name: 'חשבון', status: 'connected', complete: true, syncedAt: new Date(NOW).toISOString() })
  assert.ok((await S.settings(db, d, { pilot: { on: true, every: 14, cover: true, pids: ['1'] } }, { by: 'דנה', now: NOW })).ok)
  return { db, ad: () => db.rows.get(`mkl:${ref(1)}`), jobs: () => [...db.rows].filter(([k]) => k.startsWith('rfj:')).map(([, v]) => v), set: b => S.settings(db, d, b, { by: 'דנה', now: NOW }), ag: (what, b = {}) => S.agent(db, d, what, { version: '7', ...b }, { now: NOW }), ask: b => S.ask(db, d, b, { now: NOW }) }
}
test('end to end: asked → changed → kept on the ad, which stays the same ad', async () => {
  const w = await world(); assert.deepEqual(w.jobs().map(j => j.kind), ['cover'])
  assert.equal((await w.ag('next', { version: '6' })).job, null)
  const { job } = await w.ag('next'); assert.equal(job.action, 'cover'); assert.deepEqual(job.cover, { photos: [1, 2, 3] }); assert.equal(job.ad.lid, '1999999')
  assert.equal((await w.ag('acting', { id: job.id })).go, true)
  assert.equal((await w.ag('result', { id: job.id, outcome: 'covered', verified: true, cover: { from: 1, to: 3 } })).status, 'done')
  const l = w.ad(); assert.equal(l.status, 'active'); assert.deepEqual(l.covers, [{ day: '2026-12-16', from: u(1), to: u(3), back: false, before: 0.1 }])
})
test('not done: switched off in the middle, not verified, or a photo nobody allowed', async () => {
  const a = await world(); let j = (await a.ag('next')).job; await a.set({ pilot: { on: true, every: 14, cover: false, pids: ['1'] } }); assert.equal((await a.ag('acting', { id: j.id })).go, false)
  for (const b of [{ verified: false, cover: { from: 1, to: 3 } }, { verified: true, cover: { from: 1, to: 9 } }, { verified: true }]) {
    const w = await world(); j = (await w.ag('next')).job; await w.ag('acting', { id: j.id })
    assert.equal((await w.ag('result', { id: j.id, outcome: 'covered', ...b })).status, 'approval'); assert.equal(w.ad().covers, undefined)
  }
  assert.ok((await a.ask({ kind: 'cover', items: [{ pid: '1', ref: ref(1) }] })).error)
})
