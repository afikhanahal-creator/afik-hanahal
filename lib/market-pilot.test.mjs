// The autopilot: whose turn it is, what is done to it, and that it stops. End to end with an in-memory app_settings. Made-up data.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as P from './market-pilot.js'
import * as S from './market-refresh-server.js'

const NOW = Date.parse('2026-12-16T07:05:00Z'), DAY = 864e5, AC = '1000000001'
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
const prop = (id, o = {}) => ({ id, title: `נכס ${id}`, type: 'דירה', street: `הדגמה ${id}`, location: 'רעננה', price: 5000000, txType: 'sale', status: 'בשיווק', published: true, images: ['https://x/1.jpg'], ...o })
const ad = (pid, key, o = {}) => ({ account: AC, key, post: key, title: `מודעה ${key}`, pid: String(pid), how: 'person', kind: 'property', status: 'active', listedAt: '2026-12-01', price: 5000000, clicks: 5, rental: false, seenAt: new Date(NOW).toISOString(), ...o })
const on = (pids, o = {}) => ({ ...P.DEFAULT_PILOT, on: true, pids: pids.map(String), at: '2026-12-01T00:00:00Z', by: 'דנה', ...o })
const plan = (o, pilot) => P.pilotPlan({ properties: [prop(1), prop(2), prop(3)], now: NOW, pilot, ...o })
const job = (o = {}) => ({ id: 'j', pid: '1', ref: `${AC}:11111`, kind: 'renew', pilot: true, manual: true, sim: false, status: 'done', createdAt: '2026-12-15T07:00:00Z', endedAt: '2026-12-15T07:00:00Z', ...o })

test('switching on: chosen properties, a known rhythm, and deleting old ads only with its own yes', () => {
  const known = [1, 2]
  assert.ok(P.cleanPilot({ on: true, every: 7, pids: [] }, {}, { known }).error)
  assert.ok(P.cleanPilot({ on: true, every: 1, pids: ['1'] }, {}, { known }).error)
  assert.ok(P.cleanPilot({ on: true, every: 7, pids: ['1'], relist: true }, {}, { known }).error)
  assert.deepEqual(P.cleanPilot({ on: true, every: 7, pids: ['1', '9'], relist: true, sure: true }, {}, { known }).pilot.pids, ['1'])
  assert.equal(P.cleanPilot({ on: false }, on([1]), { known }).pilot.on, false)
})
test('turns: the longest wait first, two a day, never two ads of one property on one day', () => {
  const r = plan({ listings: [ad(1, '11111', { listedAt: '2026-11-01' }), ad(1, '11112', { listedAt: '2026-11-02' }), ad(2, '22222', { listedAt: '2026-11-03' }), ad(3, '33333', { listedAt: '2026-12-15' })] }, on([1, 2, 3]))
  assert.deepEqual(r.map(x => [x.title.slice(-5), x.day, x.kind]), [['11111', '2026-12-16', 'renew'], ['11112', '2026-12-17', 'renew'], ['22222', '2026-12-16', 'renew'], ['33333', '2026-12-22', 'renew']])
})
test('a renewal of ours counts as a turn also when Facebook\'s date did not change', () => {
  const l = ad(1, '11111'), r = plan({ listings: [l], jobs: [job()] }, on([1]))[0]
  assert.equal(r.last, '2026-12-15'); assert.equal(r.day, '2026-12-22')
})
test('an ad is replaced only when allowed, when Renew does not help, and never when it does well', () => {
  const l = [ad(1, '11111')], no = [job({ status: 'deferred' })], k = (o, a = {}, jobs = no) => plan({ listings: l, jobs, advice: a }, on([1], o))[0]
  assert.equal(k({ relist: true }).kind, 'repost')
  assert.equal(k({ relist: false }).kind, 'renew'); assert.equal(k({ relist: false }).day, '2026-12-18')
  const good = k({ relist: true }, { [`${AC}:11111`]: 'good' }); assert.equal(good.kind, 'renew')
  assert.equal(k({ relist: true }, { [`${AC}:11111`]: 'weak' }, []).kind, 'repost')
  assert.equal(plan({ listings: [ad(1, '11111', { listedAt: '2026-12-10' })], jobs: no }, on([1], { relist: true }))[0].kind, 'renew')
})
test('another price: replaced at once if allowed, else it says why it waits', () => {
  const l = [ad(1, '11111', { price: 4000000, listedAt: '2026-12-15' })]
  const a = plan({ listings: l }, on([1], { relist: true }))[0]; assert.deepEqual([a.kind, a.day], ['repost', '2026-12-16'])
  assert.match(plan({ listings: l }, on([1]))[0].why, /המחיר/)
})
test('no turn: sold, pending, in review, failed twice, deleted on request', () => {
  const w = (o, p) => P.pilotPlan({ properties: [prop(1, p)], now: NOW, pilot: on([1]), ...o })[0]
  assert.match(w({}, { status: 'נמכר' }).why, /נמכר/)
  assert.ok(w({ listings: [ad(1, '11111', { status: 'pending' })] }).why); assert.ok(w({ listings: [ad(1, '11111', { review: true })] }).why)
  assert.match(w({ listings: [ad(1, '11111')], jobs: [job({ status: 'failed' }), job({ status: 'failed', endedAt: '2026-12-14T07:00:00Z' })] }).why, /ברצף/)
  assert.equal(w({}).kind, 'publish'); assert.equal(w({}).day, '2026-12-16')
  assert.match(w({ jobs: [job({ kind: 'remove', pilot: false })] }).why, /נמחקה/)
  assert.match(w({}, { price: 0 }).why, /מחיר/)
})

function world(ads) {
  const db = fakeDb(), d = { properties: async () => [prop(1), prop(2), prop(3)], notify: async () => {} }
  for (const a of ads) db.rows.set(`mkl:${AC}:${a.key}`, a)
  db.rows.set(`mka:${AC}`, { id: AC, name: 'חשבון', status: 'connected', complete: true, syncedAt: new Date(NOW).toISOString() })
  return { db, d, jobs: () => [...db.rows].filter(([k]) => k.startsWith('rfj:')).map(([, v]) => v) }
}
const set = (w, b, now = NOW) => S.settings(w.db, w.d, b, { by: 'דנה', now }), ag = (w, what, b = {}, now = NOW) => S.agent(w.db, w.d, what, { version: '6', ...b }, { now })
test('end to end: on → two requests → renewed → the turn moves; off → what waits is dropped', async () => {
  const w = world([ad(1, '11111'), ad(2, '22222'), ad(3, '33333')])
  assert.ok((await set(w, { pilot: { on: true, every: 7, pids: ['1', '2', '3'] } })).ok)
  assert.equal(w.jobs().length, 2); assert.ok(w.jobs().every(j => j.pilot && j.kind === 'renew' && j.by.includes('דנה')))
  await S.tick(w.db, w.d, null, { now: NOW + 6e5 }); assert.equal(w.jobs().length, 2)
  const { job: j } = await ag(w, 'next'); assert.equal(j.action, 'renew'); assert.equal((await ag(w, 'acting', { id: j.id })).go, true)
  assert.equal((await ag(w, 'result', { id: j.id, outcome: 'refreshed', verified: true })).status, 'done')
  const desk = await S.desk(w.db, w.d, { now: NOW + 6e5 }); assert.equal(desk.pilot.done, 1); assert.equal(desk.pilot.rows.find(r => r.pid === j.property.id).day, '2026-12-23')
  await set(w, { pilot: { on: false } }); assert.equal(w.jobs().filter(x => x.status === 'waiting').length, 0)
  await S.tick(w.db, w.d, null, { now: NOW + DAY }); assert.equal(w.jobs().length, 1)
})
test('off in the middle: the click is refused; stopped, night, or an account that was not read: nothing is asked', async () => {
  const w = world([ad(1, '11111')]), go = { pilot: { on: true, every: 7, pids: ['1'] } }
  await set(w, go); const { job: j } = await ag(w, 'next'); await set(w, { pilot: { on: false } })
  assert.equal((await ag(w, 'acting', { id: j.id })).go, false)
  for (const prep of [x => set(x, { stopped: true }), x => { x.db.rows.set(`mka:${AC}`, { ...x.db.rows.get(`mka:${AC}`), complete: false }) }]) { const x = world([ad(1, '11111')]); await prep(x); await set(x, go); assert.equal(x.jobs().length, 0) }
  const n = world([ad(1, '11111')]); await set(n, go, NOW + 14 * 3600e3); assert.equal(n.jobs().length, 0)
})
