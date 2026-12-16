// Renewing Marketplace ads: the rules, and the queue end to end with an in-memory app_settings (insert refuses an existing key). Made-up data.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as R from './market-refresh.js'
import * as S from './market-refresh-server.js'

const NOW = Date.parse('2026-12-16T09:00:00Z'), MIN = 60e3, DAY = 864e5   // 11:00 in Israel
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
const P = (id, o = {}) => ({ id, title: `נכס ${id}`, street: `הדגמה ${id}`, location: 'רעננה', price: 5000000, txType: 'sale', status: 'בשיווק', published: true, images: ['https://x/1.jpg'], contactPhone: '0500000000', ...o })
const AD = (pid, key, o = {}) => ({ account: '1000000001', key, post: key, title: `מודעה ${key}`, titles: [], pid: String(pid), how: 'person', kind: 'property', status: 'active', listedAt: '2026-12-01', price: 5000000, clicks: 5, rental: false, seenAt: new Date(NOW).toISOString(), ...o })
const ref = k => `1000000001:${k}`
function world(list = [P(1), P(2)], ads = [AD(1, '11111'), AD(2, '22222')]) {
  const db = fakeDb(), sent = [], d = { list, sent, properties: async () => list, notify: async t => { sent.push(t) } }
  for (const a of ads) db.rows.set(`mkl:1000000001:${a.key}`, a)
  return { db, d, job: id => db.rows.get(`rfj:${id}`), plan: id => db.rows.get(`rfp:${id}`), seen: t => { for (const [k, v] of db.rows) if (k.startsWith('mkl:')) db.rows.set(k, { ...v, seenAt: new Date(t).toISOString() }) } }
}
const TESTED = { at: '2026-12-15T10:00:00.000Z', pid: '1', job: 'x' }
async function on(w, mode = 'live', pids = [1]) {
  w.db.rows.set('refresh_settings', { mode, paused: false, tested: mode === 'live' ? TESTED : null })
  for (const pid of pids) assert.ok((await S.act(w.db, w.d, { op: 'plan', pid, patch: { enabled: true, every: 3, startAt: '2026-12-16', hour: '10:00' } }, { now: NOW })).ok)
}
const ag = (w, what, b = {}, now = NOW) => S.agent(w.db, w.d, what, b, { now })

test('the next date: Israel hours in winter and summer, a cycle after the last renewal or after the ad was posted', () => {
  const p = { ...R.DEFAULT_PLAN, pid: '1', enabled: true, startAt: '2026-12-16', hour: '10:00', every: 3 }
  assert.equal(R.nextAt(p), '2026-12-16T08:00:00.000Z'); assert.equal(R.nextAt({ ...p, startAt: '2026-07-01' }), '2026-07-01T07:00:00.000Z')
  assert.equal(R.nextAt(p, AD(1, '11111', { listedAt: '2026-12-15' })), '2026-12-18T08:00:00.000Z')          // posted yesterday: not today
  assert.equal(R.nextAt({ ...p, lastAt: '2026-12-16T22:30:00Z' }), '2026-12-20T08:00:00.000Z')              // 00:30 on the 17th in Israel
  assert.equal(R.nextAt({ ...p, notBefore: '2026-12-30T00:00:00.000Z' }), '2026-12-30T00:00:00.000Z'); assert.equal(R.nextAt({ ...p, enabled: false }), null)
  assert.equal(R.cleanPlan(1, { every: 1 }).errors.length, 1); assert.equal(R.cleanPlan(1, { every: 45 }).plan.every, 45); assert.equal(R.cleanPlan(1, { hour: '25:00' }).errors.length, 1); assert.equal(R.cleanPlan(1, { ref: 'x' }).plan.ref, '')
})
test('which ad: the newest one with nothing wrong in it, or the chosen one and only it', () => {
  const a = AD(1, '11111'), b = AD(1, '22222', { listedAt: '2026-12-10', price: 2 }), r = AD(1, '33333', { listedAt: '2026-12-11', rental: true }), plan = { ...R.DEFAULT_PLAN, pid: '1' }
  assert.equal(R.target(plan, P(1), [a, b, r], NOW).ad.key, '11111')
  assert.match(R.target({ ...plan, ref: ref('22222') }, P(1), [a, b], NOW).why, /המחיר/); assert.match(R.target({ ...plan, ref: ref('33333') }, P(1), [a, r], NOW).why, /השכרה/)
  assert.match(R.target({ ...plan, ref: ref('44444') }, P(1), [a], NOW).why, /כבר לא פעילה/); assert.match(R.target(plan, P(1), [], NOW).why, /אין מודעה/)
  assert.match(R.target(plan, P(1), [{ ...a, seenAt: new Date(NOW - 4 * DAY).toISOString() }], NOW).why, /סנכרון/); assert.match(R.target(plan, P(1, { status: 'נמכר' }), [a], NOW).why, /נמכר/)
})
test('it starts paused; automatic is refused until one real renewal succeeded', async () => {
  const w = world()
  await S.act(w.db, w.d, { op: 'plan', pid: 1, patch: { enabled: true } }, { now: NOW })
  assert.equal((await S.desk(w.db, w.d, { now: NOW })).jobs.length, 0); assert.match((await ag(w, 'next')).reason, /מושהים/)
  assert.ok((await S.settings(w.db, w.d, { mode: 'live', paused: false })).error)
  w.db.rows.set('refresh_settings', { mode: 'live', paused: false }); assert.equal((await S.getSettings(w.db)).mode, 'simulation')   // not even by writing it
})
test('simulation: the agent may look but never act, and the schedule does not move', async () => {
  const w = world([P(1), P(2)], [AD(1, '11111', { listedAt: '2026-12-16' }), AD(2, '22222')]); await on(w, 'simulation')   // posted today: a simulation doesn't wait for its cycle
  const { job: j } = await ag(w, 'next')
  assert.equal(j.simulation, true); assert.equal((await ag(w, 'acting', { id: j.id })).go, false)
  assert.equal((await ag(w, 'result', { id: j.id, outcome: 'refreshed', verified: true })).status, 'approval')   // a "renewal" in a simulation is never a success
  assert.equal(w.plan(1).lastAt, null); assert.equal(w.db.rows.get('publish_guard_log'), undefined); assert.equal((await ag(w, 'next')).job, null)   // once a day
})
test('the one real trial: a chosen ad, now; success opens the automatic schedule and everything stops until a person starts it', async () => {
  const w = world(); await on(w, 'simulation', [1, 2])
  await S.tick(w.db, w.d, null, { now: NOW })
  assert.ok((await S.settings(w.db, w.d, { test: '2' }, { now: NOW })).ok)
  assert.equal(w.job('1-2026-12-16-sim').status, 'cancelled')
  const { job: j } = await ag(w, 'next')
  assert.deepEqual([j.simulation, j.property.id, j.ad.post], [false, '2', '22222']); assert.equal(JSON.stringify(j).includes('0500000000'), false)
  assert.equal((await ag(w, 'acting', { id: j.id, before: { price: '5,000,000' } })).go, true)
  assert.equal((await ag(w, 'result', { id: j.id, outcome: 'refreshed', verified: true })).status, 'done')
  const s = await S.getSettings(w.db)
  assert.deepEqual([s.mode, s.paused, s.tested.pid], ['simulation', true, '2']); assert.equal(w.job(j.id).before.price, 5000000)
  assert.ok((await S.settings(w.db, w.d, { mode: 'live', paused: false })).ok); assert.equal((await S.getSettings(w.db)).mode, 'live')
})
test('a trial that Facebook didn\'t offer, or that nobody could verify, opens nothing; a person who looked may confirm it', async () => {
  for (const how of ['unavailable', 'unverified', 'no-go-ahead', 'cancel']) {
    const w = world(); await S.settings(w.db, w.d, { test: '1' }, { now: NOW })
    if (how === 'cancel') await S.act(w.db, w.d, { op: 'job', id: [...w.db.rows.keys()].find(k => k.startsWith('rfj:')).slice(4), do: 'cancel' }, { now: NOW })
    else {
      const { job: j } = await ag(w, 'next')
      if (how === 'unverified') await ag(w, 'acting', { id: j.id })
      await ag(w, 'result', how === 'unavailable' ? { id: j.id, outcome: 'unavailable', availableOn: '2026-12-21' } : { id: j.id, outcome: 'refreshed', verified: how === 'no-go-ahead' })
      if (how === 'unverified') { assert.equal((await S.getSettings(w.db)).tested, null); await S.act(w.db, w.d, { op: 'job', id: j.id, do: 'happened' }, { now: NOW }) }
    }
    const s = await S.getSettings(w.db)
    assert.deepEqual([s.mode, s.paused, !!s.tested], ['simulation', true, how === 'unverified'], how)
  }
  const bad = world([P(1, { price: 1000000 })], [AD(1, '11111')]); assert.match((await S.settings(bad.db, bad.d, { test: '1' }, { now: NOW })).error, /המחיר/)
})
test('live: one job at a time, verified → done, the cycle moves, the hour holds for the next property', async () => {
  const w = world(); await on(w, 'live', [1, 2])
  const a = (await ag(w, 'next')).job
  assert.match((await ag(w, 'next')).reason, /אחרת בביצוע/)
  await ag(w, 'acting', { id: a.id }); assert.equal((await ag(w, 'result', { id: a.id, outcome: 'refreshed', verified: true })).status, 'done')
  assert.equal(R.nextAt(w.plan(a.property.id), AD(1, '11111')), '2026-12-19T08:00:00.000Z')
  assert.match((await ag(w, 'next', {}, NOW + 5 * MIN)).reason, /דקות/); assert.equal((await ag(w, 'next', {}, NOW + 61 * MIN)).job.property.id, '2')
  assert.equal((await ag(w, 'result', { id: a.id, outcome: 'refreshed', verified: true })).code, 'stale')
})
test('ads that were posted today use the daily cap too; a renewal isn\'t counted twice', async () => {
  const today = ['5', '6', '7'].map(k => AD(9, `${k}5555`, { listedAt: '2026-12-16' })), w = world([P(1), P(9)], [AD(1, '11111'), ...today]); await on(w)
  const r = await ag(w, 'next'); assert.equal(r.job, null); assert.match(r.reason, /המגבלה הפנימית/)
  assert.match((await S.settings(w.db, w.d, { test: '1' }, { now: NOW })).error, /המגבלה/)
  assert.equal(R.postedToday(today, [{ lastAt: new Date(NOW).toISOString(), lastRef: ref('55555') }], NOW), 2)
})
test('two ticks and two agents at the same moment: one job, one holder', async () => {
  const w = world(); await on(w)
  await Promise.all([S.tick(w.db, w.d, null, { now: NOW }), S.tick(w.db, w.d, null, { now: NOW })])
  assert.equal([...w.db.rows.keys()].filter(k => k.startsWith('rfj:')).length, 1)
  assert.equal((await Promise.all([ag(w, 'next'), ag(w, 'next')])).filter(x => x.job).length, 1)
})
test('no renew button: not a success and not a failure — it waits for Facebook\'s date and uses up nothing', async () => {
  const w = world(); await on(w)
  const { job: j } = await ag(w, 'next')
  assert.equal((await ag(w, 'result', { id: j.id, outcome: 'unavailable', availableOn: '2026-12-21' })).status, 'deferred')
  assert.equal(R.nextAt(w.plan(1), AD(1, '11111')), '2026-12-21T08:00:00.000Z'); assert.equal(w.db.rows.get('publish_guard_log'), undefined)
})
test('not verified, or lost after the click: a person decides, it counts, and it is not tried again', async () => {
  for (const how of ['unverified', 'silent', 'failed-after-click']) {
    const w = world(); await on(w)
    const { job: j } = await ag(w, 'next'); await ag(w, 'acting', { id: j.id })
    if (how === 'silent') await S.tick(w.db, w.d, null, { now: NOW + R.LEASE_MS + 1 }); else await ag(w, 'result', { id: j.id, outcome: how === 'unverified' ? 'refreshed' : 'failed' })
    assert.equal(w.job(j.id).status, 'approval', how); assert.equal(w.db.rows.get('publish_guard_log').length, 1, how)
    assert.equal((await ag(w, 'next', {}, NOW + 2 * DAY)).job, null, how)
    assert.ok((await S.act(w.db, w.d, { op: 'job', id: j.id, do: 'happened' }, { now: NOW + 2 * DAY })).ok, how); assert.ok(w.plan(1).lastAt, how)
  }
})
test('lost before the click: back to the queue, twice at most', async () => {
  const w = world(); await on(w)
  for (let i = 0; i < 2; i++) { const t = NOW + i * 40 * MIN; assert.ok((await ag(w, 'next', {}, t)).job); await S.tick(w.db, w.d, null, { now: t + R.LEASE_MS + 1 }) }
  assert.equal(w.job('1-2026-12-16').status, 'failed')
})
test('a CAPTCHA or a warning pauses everything and tells the office; resuming is a person\'s', async () => {
  const w = world(); await on(w, 'live', [1, 2])
  const { job: j } = await ag(w, 'next'); await ag(w, 'result', { id: j.id, outcome: 'blocked', note: 'CAPTCHA' })
  const s = await S.getSettings(w.db); assert.deepEqual([s.paused, s.reason], [true, 'CAPTCHA']); assert.equal(w.d.sent.length, 1); w.seen(NOW + DAY)
  assert.equal((await ag(w, 'next', {}, NOW + DAY)).job, null)
})
test('paused, sold, switched off or a new price between the claim and the click: the agent is told not to act', async () => {
  for (const how of ['pause', 'sold', 'off', 'price']) {
    const w = world(); await on(w)
    const { job: j } = await ag(w, 'next')
    if (how === 'pause') await S.settings(w.db, w.d, { paused: true }); if (how === 'sold') w.d.list[0].status = 'נמכר'; if (how === 'price') w.d.list[0].price = 4000000
    if (how === 'off') await S.act(w.db, w.d, { op: 'plan', pid: 1, patch: { enabled: false } }, { now: NOW })
    assert.equal((await ag(w, 'acting', { id: j.id })).go, false, how)
  }
})
test('a sold property gets no job and the office hears once; unreadable properties change nothing', async () => {
  const w = world([P(1, { status: 'נמכר' }), P(2)]); await on(w)
  await S.tick(w.db, w.d, null, { now: NOW }); await S.tick(w.db, w.d, null, { now: NOW })
  assert.equal(w.d.sent.length, 1); assert.match(w.plan(1).note, /נמכר/)
  await assert.rejects(S.tick(w.db, { properties: async () => [] }, null, { now: NOW }))
})
test('bulk: one rhythm for many; an ad only one by one; an unknown property is refused', async () => {
  const w = world()
  assert.equal((await S.act(w.db, w.d, { op: 'plan', pids: [1, 2], patch: { enabled: true, every: 14 } }, { now: NOW })).count, 2); assert.equal(w.plan(2).every, 14)
  assert.ok((await S.act(w.db, w.d, { op: 'plan', pids: [1, 2], patch: { ref: ref('11111') } })).error); assert.ok((await S.act(w.db, w.d, { op: 'plan', pid: 99, patch: {} })).error)
})
