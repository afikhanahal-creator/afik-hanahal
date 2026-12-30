// 2026-12-30 — "no ads went up for days". What really happened, end to end: the office's computer took an upload, asked for the go-ahead and went
// silent; the job stayed open, blocked its property for good, and was counted twice against the day. Made-up data.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as N from './market-now.js'
import * as R from './market-refresh.js'
import * as S from './market-refresh-server.js'
import * as M2 from './market-sync-server.js'
import * as PL from './market-pilot.js'

const NOW = Date.parse('2026-12-16T09:30:00Z'), MIN = 60e3, DAY = 864e5   // 11:30 in Israel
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
const P = (id, o = {}) => ({ id, title: `נכס ${id}`, street: `הדגמה ${id}`, location: 'רעננה', price: 5000000, txType: 'sale', status: 'בשיווק', published: true, images: [`https://x/${id}a.jpg`, `https://x/${id}b.jpg`], ...o })
const AD = (pid, key, o = {}) => ({ account: '1000000001', key, post: key, title: `מודעה ${key}`, titles: [], pid: String(pid), how: 'person', kind: 'property', status: 'active', listedAt: '2026-12-01', price: 5000000, clicks: 5, rental: false, seenAt: new Date(NOW).toISOString(), ...o })
const ref = k => `1000000001:${k}`
function world(list = [P(1), P(2), P(3)], ads = [AD(1, '11111'), AD(2, '22222')]) {
  const db = fakeDb(), sent = [], d = { properties: async () => list, notify: async t => { sent.push(t) } }
  for (const a of ads) db.rows.set(`mkl:1000000001:${a.key}`, a)
  db.rows.set('mka:1000000001', { id: '1000000001', name: 'חשבון', status: 'connected', complete: true, syncedAt: new Date(NOW).toISOString() })
  return { db, d, list, sent, job: id => db.rows.get(`rfj:${id}`), ad: k => db.rows.get(`mkl:${ref(k)}`) }
}
const ask = (w, b, now = NOW) => S.ask(w.db, w.d, b, { by: 'בודק', now })
const ag = (w, what, b = {}, now = NOW) => S.agent(w.db, w.d, what, { version: '5', ...b }, { now })
const one = (kind, pid = '1', key = '11111') => ({ kind, items: [{ pid, ref: kind === 'publish' ? '' : ref(key) }] })


const H = 3600e3, sync = (w, now, ads = null) => { const a = w.db.rows.get('mka:1000000001'); w.db.rows.set('mka:1000000001', { ...a, syncedAt: new Date(now).toISOString() }); for (const [k, v] of [...w.db.rows]) if (k.startsWith('mkl:') && v.status !== 'gone') w.db.rows.set(k, { ...v, seenAt: new Date(now).toISOString() }); for (const x of ads || []) w.db.rows.set(`mkl:1000000001:${x.key}`, x) }
const take = async (w, now) => { const { job } = await ag(w, 'next', {}, now); assert.ok(job, 'the computer gets a job'); await ag(w, 'acting', { id: job.id }, now); return job }
const only = w => [...w.db.rows].filter(([k]) => k.startsWith('rfj:')).map(([, v]) => v)

test('an upload that went silent goes back to the queue once a whole read shows the old ad still runs', async () => {
  const w = world(); await ask(w, one('repost')); const j = await take(w, NOW)
  await S.tick(w.db, w.d, null, { now: NOW + 31 * MIN })
  assert.equal(w.job(j.id).status, 'approval'); assert.ok(w.job(j.id).endedAt, 'it has an end time, so it can be settled')
  sync(w, NOW + 3 * H); await S.tick(w.db, w.d, null, { now: NOW + 3 * H })
  assert.equal(w.job(j.id).status, 'waiting'); assert.equal(w.job(j.id).acting, false); assert.equal(w.job(j.id).tries, 1)
  assert.equal((await take(w, NOW + 4 * H)).id, j.id, 'and the computer gets it again')
})
test('the visit is told that an upload waits for it, and what the agent was last told is kept', async () => {
  const w = world(), VISIT = 'market_visit'; await ask(w, one('repost'))
  w.db.rows.set(VISIT, { at: new Date(NOW).toISOString() })
  const h = await S.visitHint(w.db, w.d, { now: NOW }); assert.equal(h.ready, true); assert.equal(h.action, 'repost'); assert.match(h.do, /market-agent\.mjs next/)
  assert.equal(only(w)[0].status, 'waiting', 'a hint takes nothing'); assert.equal(w.db.rows.has('refresh_running'), false); assert.equal(w.db.rows.has('market_bell'), false)
  assert.ok(!(await ag(w, 'ready')).ready, 'the doorbell still leaves uploads alone')
  const { job } = await ag(w, 'next'); assert.equal(job.id, h.id); assert.equal(w.db.rows.get('market_asked').job, job.id)
  assert.equal(await S.visitHint(w.db, w.d, { now: NOW }), null, 'nothing more while one is under way')
  await ag(w, 'next'); assert.ok(w.db.rows.get('market_asked').reason)
})
test('a read sent by the doorbell\'s own run gets no hint to upload', async () => {
  const w = world(); await ask(w, one('repost'))
  w.db.rows.set('market_bell', { at: new Date(NOW - 5 * MIN).toISOString() }); w.db.rows.set('market_visit', { at: new Date(NOW - 3 * H).toISOString() })
  assert.equal(await S.visitHint(w.db, w.d, { now: NOW }), null)
})
test('a job that went silent before the fix (no end time) is settled too', async () => {
  const w = world(); await ask(w, one('repost')); const j = await take(w, NOW), { endedAt, ...old } = w.job(j.id)
  w.db.rows.set(`rfj:${j.id}`, { ...old, status: 'approval', outcome: 'unknown' }); w.db.rows.delete('refresh_running')
  sync(w, NOW + 3 * H); await S.tick(w.db, w.d, null, { now: NOW + 3 * H }); assert.equal(w.job(j.id).status, 'waiting')
})
test('it was published after all: the read shows the new ad, and the job is done without a person', async () => {
  const w = world([P(1), P(3)], []); await ask(w, one('publish', '3')); const j = await take(w, NOW); await S.tick(w.db, w.d, null, { now: NOW + 31 * MIN })
  sync(w, NOW + 3 * H, [AD(3, '77777', { listedAt: '2026-12-16', seenAt: new Date(NOW + 3 * H).toISOString() })]); await S.tick(w.db, w.d, null, { now: NOW + 3 * H })
  assert.equal(w.job(j.id).status, 'done')
})
test('three times silent → it failed and says so; another upload that waits for the property wins', async () => {
  const w = world(); await ask(w, one('repost')); let t = NOW, j
  for (let i = 0; i < 3; i++) { j = await take(w, t); await S.tick(w.db, w.d, null, { now: t + 31 * MIN }); t += 26 * H; sync(w, t); await S.tick(w.db, w.d, null, { now: t }) }
  assert.equal(w.job(j.id).status, 'failed'); assert.match(w.job(j.id).note, /3 פעמים.*עדיין רצה/)
  const x = world(); await ask(x, one('repost')); const k = await take(x, NOW); await S.tick(x.db, x.d, null, { now: NOW + 31 * MIN })
  x.db.rows.set('rfj:z', { ...x.job(k.id), id: 'z', status: 'waiting', acting: false, endedAt: '', due: new Date(NOW + 48 * H).toISOString() })
  sync(x, NOW + 3 * H); await S.tick(x.db, x.d, null, { now: NOW + 3 * H }); assert.equal(x.job(k.id).status, 'cancelled'); assert.equal(x.job('z').status, 'waiting')
})
test('not clear yet: no whole read since, or Facebook holds the new ad → it still waits for a person', async () => {
  const w = world(); await ask(w, one('repost')); const j = await take(w, NOW); await S.tick(w.db, w.d, null, { now: NOW + 31 * MIN }); await S.tick(w.db, w.d, null, { now: NOW + 5 * H })
  assert.equal(w.job(j.id).status, 'approval')
  sync(w, NOW + 6 * H, [AD(1, '99999', { listedAt: '2026-12-16', rejected: true, seenAt: new Date(NOW + 6 * H).toISOString() })]); await S.tick(w.db, w.d, null, { now: NOW + 6 * H }); assert.equal(w.job(j.id).status, 'approval')
})
test('an unclear upload is counted once against the day', () => {
  const j = { manual: true, kind: 'publish', pid: '3', acting: true, status: 'approval', claimedAt: new Date(NOW).toISOString() }
  assert.equal(R.postedToday([AD(3, 'x', { listedAt: '2026-12-16' })], [], NOW, [j]), 0); assert.equal(R.postedToday([AD(2, 'y', { listedAt: '2026-12-16' })], [], NOW, [j]), 1)
})
test('an upload is for the agent\'s own visit; the doorbell does the short actions only', async () => {
  const w = world(); await ask(w, one('repost'))
  const r = await ag(w, 'ready', { version: '9' }); assert.equal(r.ready, undefined); assert.match(r.reason, /לכניסה הבאה/)
  await ask(w, one('renew', '2', '22222')); assert.equal((await ag(w, 'ready', { version: '9' })).action, 'renew')
  assert.equal((await ag(w, 'next', { version: '9' })).job.action, 'renew'); const n = only(w).find(j => j.kind === 'renew'); await ag(w, 'acting', { id: n.id }); await ag(w, 'result', { id: n.id, outcome: 'refreshed', verified: true })
  // the run the doorbell started asks once more: still no upload. The agent's own visit announces itself and gets it, also right after the bell
  assert.equal((await ag(w, 'next', { version: '9' }, NOW + 20 * MIN)).job, null)
  await M2.agent(w.db, w.d, 'beat', { version: '9' }, { now: NOW + 70 * MIN }); await ag(w, 'ready', { version: '9' }, NOW + 71 * MIN)
  assert.equal((await ag(w, 'next', { version: '9' }, NOW + 72 * MIN)).job.action, 'repost')
})
test('the estimate says a visit for an upload, one a visit', () => {
  const due = new Date(NOW).toISOString(), f = N.forecast(['a', 'b'].map(id => ({ id, kind: 'repost', status: 'waiting', due })).concat({ id: 'c', kind: 'renew', status: 'waiting', due }), { cap: 3, left: 3, now: NOW, fast: true })
  const hm = t => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' })
  assert.deepEqual([hm(f.a), hm(f.b), hm(f.c)], ['13:15', '17:15', '11:35'])
})
test('a request for an ad that was replaced goes to the property\'s one open ad, not when that one is new', async () => {
  const w = world(); await ask(w, one('repost')); const id = only(w)[0].id
  w.db.rows.set('mkl:1000000001:11111', { ...AD(1, '11111'), status: 'gone' }); w.db.rows.set('mkl:1000000001:33333', AD(1, '33333', { listedAt: '2026-12-05' }))
  const { job } = await ag(w, 'next'); assert.equal(job.id, id); assert.equal(w.job(id).ref, ref('33333'))
  const x = world(); await ask(x, one('repost')); x.db.rows.set('mkl:1000000001:11111', { ...AD(1, '11111'), status: 'gone' }); x.db.rows.set('mkl:1000000001:33333', AD(1, '33333', { listedAt: '2026-12-15' }))
  assert.equal((await ag(x, 'next')).job, null); assert.equal(only(x)[0].status, 'cancelled')
})
test('the queue\'s clock runs when nothing is due, at most once in 50 minutes', async () => {
  const w = world(); await ask(w, one('repost')); const j = await take(w, NOW)
  await ag(w, 'ready', {}, NOW + 40 * MIN); assert.equal(w.job(j.id).status, 'approval', 'a silent job is noticed without anybody opening the screen')
  const at = w.db.rows.get('market_ticked').at; await ag(w, 'ready', {}, NOW + 45 * MIN); assert.equal(w.db.rows.get('market_ticked').at, at)
})

test('a deletion that found no ad: what waits for it has no time, "it is already gone" lets it go on, and "it is still there" cancels it', async () => {
  const start = () => world([P(1), P(2), P(3)], [AD(1, '11111'), AD(1, '11112', { listedAt: '2026-10-29' }), AD(2, '22222')])
  for (const answer of ['gone', 'close']) {
    const w = start(), r = await ask(w, { dedupe: true, pid: '1', keep: ref('11111'), drop: [ref('11112')], repost: true, sure: true }); assert.ok(!r.error, r.error)
    const rm = only(w).find(j => j.kind === 'remove'), up = only(w).find(j => j.kind === 'repost'); assert.deepEqual([].concat(up.after), [rm.id])
    w.db.rows.set(`rfj:${rm.id}`, { ...rm, status: 'approval', outcome: 'not-found', note: 'lid 2286620938829206: This listing is not available', endedAt: new Date(NOW).toISOString() })
    const d = await S.desk(w.db, w.d, { now: NOW + MIN }); assert.equal(d.eta[up.id], undefined, 'no promise of a time while a person has to decide')
    assert.ok(!/[A-Za-z]|\d{9}/.test(N.askWhy(w.job(rm.id))), 'said in words, without the computer\'s ids')
    assert.match((await S.act(w.db, w.d, { op: 'job', id: up.id, do: 'gone' }, { now: NOW + MIN })).error, /מחכה להחלטה/)
    const a = await S.act(w.db, w.d, { op: 'job', id: rm.id, do: answer }, { now: NOW + MIN }); assert.ok(a.ok, a.error)
    if (answer === 'gone') { assert.equal(w.ad('11112').status, 'gone'); assert.equal(N.afterState(w.job(up.id), only(w)).state, 'go'); assert.ok((await S.desk(w.db, w.d, { now: NOW + MIN })).eta[up.id]) }
    else { assert.equal(w.ad('11112').status, 'active'); assert.equal(N.afterState(w.job(up.id), only(w)).state, 'cancel') }
  }
})
test('an upload a person asked for is the autopilot\'s turn too, also after its ad was replaced: one property isn\'t planned twice', () => {
  const props = [P(1)], ads = [AD(1, '33333', { listedAt: '2026-12-10' })], jobs = [{ id: 'j', pid: '1', ref: ref('11111'), kind: 'repost', status: 'waiting', manual: true, due: '2026-12-17T07:00:00Z', createdAt: '2026-12-16T07:00:00Z' }]
  const rows = PL.pilotPlan({ pilot: { on: true, every: 7, pids: ['1'], fresh: true, relist: true, at: '2026-12-01T00:00:00Z' }, properties: props, listings: ads, jobs, now: NOW })
  assert.equal(rows.length, 1); assert.equal(rows[0].job, 'j'); assert.equal(rows[0].day, '')
})
