// What a person asks for with a button, end to end with an in-memory app_settings. Made-up data.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as N from './market-now.js'
import * as R from './market-refresh.js'
import * as S from './market-refresh-server.js'
import * as W from '../agent/queue-watch.mjs'
import { parseListings, parseStats, parseLids } from '../agent/market-agent.mjs'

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

test('running or not: one word for an ad and for a property', () => {
  assert.deepEqual(['active', 'pending', 'sold', 'gone'].map(status => N.adState({ status })), ['live', 'pending', 'sold', 'gone'])
  assert.equal(N.adState({ status: 'active', review: true }), 'review'); assert.equal(N.adState({ status: 'active', rejected: true }), 'rejected')
  assert.equal(N.propertyState([]), 'none'); assert.equal(N.propertyState([{ status: 'sold' }]), 'none'); assert.equal(N.propertyState([{ status: 'pending' }, { status: 'active' }]), 'live')
  assert.equal(N.isStale({ seenAt: new Date(NOW - 2 * DAY).toISOString() }, NOW), true)
  assert.equal(N.adUrl({ lid: '1956948635029532' }), 'https://www.facebook.com/marketplace/item/1956948635029532/')
})
test('a repost: the old ad comes down first, then the new one goes up, then the list knows', async () => {
  const w = world(), r = await ask(w, one('repost')); assert.equal(r.made.length, 1)
  const { job: j } = await ag(w, 'next'); assert.deepEqual([j.action, j.simulation, j.askedBy, j.ad.post], ['repost', false, 'בודק', '11111'])
  assert.equal((await ag(w, 'acting', { id: j.id, step: 'remove' })).go, false)                                               // no go-ahead for the job yet
  assert.equal((await ag(w, 'acting', { id: j.id })).go, true)
  assert.equal((await ag(w, 'acting', { id: j.id, step: 'remove' })).step, 'remove')                                          // nothing published yet: that's the order
  assert.equal(w.job(j.id).oldRemoving, true)
  assert.equal((await ag(w, 'result', { id: j.id, outcome: 'reposted', verified: true, after: { title: 'חדשה' } })).status, 'done')
  assert.equal(w.ad('11111').status, 'gone'); assert.ok(w.db.rows.get('mkt_sync').requestedAt); assert.equal(w.db.rows.get('publish_guard_log').length, 1)
  assert.match((await ask(w, one('publish'))).error, /מחכים לסנכרון/)                                                         // not published twice while we wait
})
test('half a repost is never a success, and neither is one that wasn\'t verified', async () => {
  for (const [rep, note] of [[{ outcome: 'published', verified: true }, /הישנה לא הוסרה/], [{ outcome: 'reposted' }, /לא אומת/], [{ outcome: 'removed', verified: true }, /החדשה לא עלתה/]]) {
    const w = world(); await ask(w, one('repost')); const { job: j } = await ag(w, 'next'); await ag(w, 'acting', { id: j.id })
    assert.equal((await ag(w, 'result', { id: j.id, ...rep })).status, 'approval'); assert.match(w.job(j.id).note, note); assert.equal(w.ad('11111').status, 'active')
  }
})
test('a renewal by hand works while the schedule is off, and proves the way for it', async () => {
  const w = world(); await ask(w, one('renew')); const { job: j } = await ag(w, 'next', { version: '' }); assert.equal(j.action, 'renew')
  await ag(w, 'acting', { id: j.id }); await ag(w, 'result', { id: j.id, outcome: 'refreshed', verified: true })
  const s = await S.getSettings(w.db); assert.deepEqual([s.paused, s.tested.pid], [true, '1'])
  assert.ok((await S.settings(w.db, w.d, { mode: 'live', paused: false }, { now: NOW })).ok)
})
test('many at once: what fits goes in, the rest says why; one at a time, an hour apart', async () => {
  const w = world([P(1), P(2), P(3, { price: 0 })], [AD(1, '11111'), AD(2, '22222', { price: 2 }), AD(3, '33333')])
  const r = await ask(w, { kind: 'renew', items: ['1', '2', '3'].map(n => ({ pid: n, ref: ref(n.repeat(5)) })) })
  assert.equal(r.made.length, 2); assert.match(r.refused[0].why, /המחיר/)
  assert.match((await ask(w, { kind: 'repost', items: [{ pid: '3', ref: ref('33333') }] })).error, /פעולה פתוחה|חסר/)
  const { job: a } = await ag(w, 'next'); assert.match((await ag(w, 'next')).reason, /בביצוע/)
  await ag(w, 'acting', { id: a.id }); await ag(w, 'result', { id: a.id, outcome: 'refreshed', verified: true })
  assert.match((await ag(w, 'next', {}, NOW + 5 * MIN)).reason, /דקות/); assert.ok((await ag(w, 'next', {}, NOW + 61 * MIN)).job)
})
test('refused: no property, sold, an ad that already waits, a property that has one, a past or far date', async () => {
  const w = world(); await ask(w, one('repost'))
  assert.match((await ask(w, one('renew'))).error, /פעולה פתוחה/); assert.match((await ask(w, one('publish', '2'))).error, /מודעה פתוחה/); assert.ok((await ask(w, one('publish', '3'))).ok)
  assert.ok((await ask(w, one('repost', '99'))).error); assert.ok((await ask(w, { kind: 'delete', items: [{ pid: '1' }] })).error); assert.ok((await ask(w, { kind: 'renew', items: [] })).error)
  w.list[1].status = 'נמכר'; assert.match((await ask(w, one('renew', '2', '22222'))).error, /נמכר/)
  assert.match(N.dueOf({ day: '2026-12-01', hour: '09:00' }, NOW).error, /עבר/); assert.match(N.dueOf({ day: '2027-12-01', hour: '09:00' }, NOW).error, /90/); assert.ok(N.dueOf({ day: 'x', hour: '1' }, NOW).error)
})
test('a chosen time waits for its time, and can be cancelled', async () => {
  const w = world(), r = await ask(w, { ...one('repost'), at: { day: '2026-12-18', hour: '13:00' } })
  assert.equal((await ag(w, 'next')).job, null); assert.equal((await S.act(w.db, w.d, { op: 'job', id: r.made[0], do: 'cancel' }, { now: NOW })).ok, true)
  assert.equal(w.job(r.made[0]).status, 'cancelled')
})
test('the calendar moves a waiting request to another day; the time is checked, and what already started never moves', async () => {
  const w = world(), r = await ask(w, { ...one('repost'), at: { day: '2026-12-18', hour: '13:00' } }), id = r.made[0]
  const mv = at => S.act(w.db, w.d, { op: 'job', id, do: 'move', at }, { by: 'בודק', now: NOW })
  assert.ok((await mv({ day: '2026-12-21', hour: '10:00' })).ok); assert.equal(w.job(id).due, '2026-12-21T08:00:00.000Z'); assert.match(w.job(id).log.at(-1).text, /2026-12-21 10:00/)
  assert.match((await mv({ day: '2026-12-01', hour: '10:00' })).error, /עבר/); assert.match((await mv({})).error, /יום/)
  assert.ok((await mv({ day: '2026-12-16', hour: '11:30' })).ok); const { job } = await ag(w, 'next'); assert.equal(job.id, id)
  assert.match((await mv({ day: '2026-12-22', hour: '10:00' })).error, /מחכה בתור/)
})
test('stop stops everything, also between the claim and the click; a warning of Facebook stops too', async () => {
  const w = world(); await ask(w, one('repost')); const { job: j } = await ag(w, 'next')
  await S.settings(w.db, w.d, { stopped: true }, { now: NOW }); assert.equal((await ag(w, 'acting', { id: j.id })).go, false); assert.match((await ask(w, one('renew', '2', '22222'))).error, /עצור/)
  await S.settings(w.db, w.d, { stopped: false }, { now: NOW }); await ag(w, 'result', { id: j.id, outcome: 'blocked', note: 'CAPTCHA' })
  const s = await S.getSettings(w.db); assert.deepEqual([s.stopped, s.stopReason, w.sent.length], [true, 'CAPTCHA', 1]); assert.match((await ag(w, 'next')).reason, /CAPTCHA/)
})
test('switching the schedule off or its mode doesn\'t cancel what a person asked for', async () => {
  const w = world(), r = await ask(w, one('repost'))
  await S.act(w.db, w.d, { op: 'plan', pid: 1, patch: { enabled: false } }, { now: NOW }); await S.settings(w.db, w.d, { mode: 'simulation', paused: true }, { now: NOW })
  assert.equal(w.job(r.made[0]).status, 'waiting')
})
test('an old agent gets no repost', async () => { const w = world(); await ask(w, one('repost')); assert.match((await S.agent(w.db, w.d, 'next', {}, { now: NOW })).reason, /גרסה ישנה/) })
test('our own new ad of today isn\'t counted twice', () => {
  const ads = [AD(1, '7', { listedAt: '2026-12-16', title: 'חדשה' }), AD(1, '8', { listedAt: '2026-12-16' })], at = new Date(NOW).toISOString()
  assert.equal(R.postedToday(ads, [], NOW, [{ manual: true, pid: '1', endedAt: at, after: { title: 'חדשה' } }]), 1)
})
test('when: an hour apart, within the day\'s cap, never before its time', () => {
  const q = ['a', 'b', 'c', 'd'].map(id => ({ id, status: 'waiting', due: new Date(NOW).toISOString() }))
  const f = N.forecast(q, { cap: 2, left: 1, now: NOW }); assert.deepEqual([f.a, f.b, f.c, f.d], ['2026-12-16T09:35:00.000Z', '2026-12-17T06:00:00.000Z', '2026-12-17T07:00:00.000Z', '2026-12-18T06:00:00.000Z'])
  assert.equal(N.forecast([{ id: 'x', status: 'waiting', due: '2026-12-20T11:00:00.000Z' }], { cap: 3, left: 3, now: NOW }).x, '2026-12-20T11:00:00.000Z')
})
test('several ads, one rhythm: every property keeps its own ad', async () => {
  const w = world(); assert.equal((await S.act(w.db, w.d, { op: 'plans', items: [{ pid: '1', ref: ref('11111') }, { pid: '2', ref: ref('22222') }], patch: { enabled: true, every: 7, hour: '13:00' } }, { now: NOW })).count, 2)
  assert.deepEqual([w.db.rows.get('rfp:2').ref, w.db.rows.get('rfp:2').every], [ref('22222'), 7])
})
test('the reader: being reviewed, refused, and the ad\'s own page', () => {
  const card = (n, t) => `${n}\n${t}\n₪5,000\nActive\n· Listed on 12/15\nListed on Marketplace\n0 clicks on listing\nMark as sold\nBoost listing\nShare\n`
  const { listings: l } = parseListings(card('This listing is being reviewed.', 'א') + card('Tip: Add a longer title', 'ב') + card('This listing was removed because it goes against our standards.', 'ג'), { ids: [], today: '2026-12-16' })
  assert.deepEqual(l.map(x => [x.title, x.review, x.rejected]), [['א', true, false], ['ב', false, false], ['ג', false, true]])
  const s = '30185484824471243\tא\t7\t2\t0\t0\t1956948635029532'
  assert.equal(parseStats(s)[0].clicks, 2); assert.equal(parseLids(s).get('30185484824471243'), '1956948635029532'); assert.equal(parseStats('30185484824471243\tא\t7\t2\t0\t0').length, 1)
})
test('the cloud writes the ad when it is asked for, and the computer gets it ready', async () => {
  const w = world([P(1, { images: ['https://x/1.jpg', 'https://x/2.jpg'] })]), r = await ask(w, one('repost')); let n = 0
  const deps = { ...w.d, write: async () => { n++; return n === 1 ? { error: 'x' } : { title: 'למכירה דירה ברעננה', text: 'טקסט', photos: ['https://x/2.jpg', 'data:1'] } } }
  assert.equal((await S.prepare(w.db, deps, r.made, { now: NOW })).made, 0); assert.equal(w.job(r.made[0]).packTries, 1)
  assert.equal((await S.watch(w.db, deps, { now: NOW + 20 * MIN })).made, 1)
  const { job } = await ag(w, 'next'); assert.deepEqual([job.pack.title, job.pack.order], ['למכירה דירה ברעננה, הדגמה 1', [2]])
  await S.watch(w.db, deps, { now: NOW + 30 * MIN }); assert.equal(n, 2)   // written once
})
test('a text that comes back after the request was cancelled or taken changes nothing', async () => {
  const w = world(), r = await ask(w, one('repost')), id = r.made[0]
  await S.prepare(w.db, { ...w.d, write: async () => { await S.act(w.db, w.d, { op: 'job', id, do: 'cancel' }, { now: NOW }); return { title: 'א', text: 'ב' } } }, null, { now: NOW })
  assert.deepEqual([w.job(id).status, w.job(id).pack], ['cancelled', undefined])
})
test('nobody takes the queue: the office is told once a day, not when the day is full or at night', async () => {
  const w = world(); await ask(w, one('renew')); w.db.rows.set('mkt_agent', { beat: { runner: 'ok', runnerAt: new Date(NOW + 80 * MIN).toISOString() } })
  await S.watch(w.db, w.d, { now: NOW + 30 * MIN }); assert.equal(w.sent.length, 0)
  await S.watch(w.db, w.d, { now: NOW + 80 * MIN }); await S.watch(w.db, w.d, { now: NOW + 95 * MIN }); assert.equal(w.sent.length, 1); assert.match(w.sent[0], /המחשב/)
  const full = world([P(1)], [AD(1, '11111'), ...['1', '2', '3'].map(k => AD(1, k, { listedAt: '2026-12-16' }))]); await ask(full, one('renew')); await S.watch(full.db, full.d, { now: NOW + 80 * MIN }); assert.equal(full.sent.length, 0)
  assert.equal(N.late([{ status: 'waiting', due: new Date(NOW).toISOString() }], { now: NOW + 13 * 60 * MIN }).length, 0)
})
test('a look takes nothing; a renewal and a repost start a new count', async () => {
  const w = world(); assert.equal((await ag(w, 'ready')).ready, false); await ask(w, one('renew'))
  assert.equal((await ag(w, 'ready')).action, 'renew'); const { job: j } = await ag(w, 'next'); assert.ok(!(await ag(w, 'ready')).ready)
  await ag(w, 'acting', { id: j.id }); await ag(w, 'result', { id: j.id, outcome: 'refreshed', verified: true })
  assert.deepEqual(w.ad('11111').starts.at(-1), { day: '2026-12-16', kind: 'renew' })
  const x = world(); await ask(x, one('repost')); const { job: k } = await ag(x, 'next'); await ag(x, 'acting', { id: k.id }); await ag(x, 'result', { id: k.id, outcome: 'reposted', verified: true, after: { title: 'חדשה' } })
  assert.deepEqual(x.ad('11111').replacedBy, { title: 'חדשה', day: '2026-12-16' })
})
test('the doorbell starts Claude only for real work, and never in a loop', () => {
  const on = { ready: { ready: true, id: 'a' }, chrome: true, login: true, state: {}, now: NOW }
  assert.equal(W.decide(on).go, true)
  for (const x of [{ ready: { ready: false } }, { ready: { ready: true, simulation: true } }, { chrome: false }, { login: false }, { state: { runs: W.RUNS_MAX } }]) assert.equal(W.decide({ ...on, ...x }).go, false)
  let s = W.after(W.today({}, 'd1'), false, NOW); assert.equal(W.decide({ ...on, state: s }).go, false); assert.equal(W.decide({ ...on, state: s, now: NOW + 61 * MIN }).go, true)
  s = W.after(s, false, NOW); assert.equal(W.decide({ ...on, state: s, now: NOW + 300 * MIN }).go, false); assert.equal(W.decide({ ...on, state: W.today(s, 'd2') }).go, true)
  assert.ok(!W.args('x').some(a => /dangerously|bypass/i.test(a)))
})
test('when nothing is due the computer\'s question costs one small read', async () => {
  const w = world(); await ask(w, { ...one('renew'), at: { day: '2026-12-18', hour: '13:00' } }); let read = 0
  const r = await S.agent(w.db, { ...w.d, properties: async () => { read++; return w.list } }, 'ready', { runner: 'ok', chrome: 'ok' }, { now: NOW })
  assert.deepEqual([r.ready, read, w.db.rows.get('mkt_agent').beat.runner], [false, 0, 'ok'])
})
test('without the doorbell the estimate is the daily visits', () => assert.equal(N.forecast([{ id: 'a', status: 'waiting', due: new Date(NOW).toISOString() }], { left: 1, now: NOW, fast: false }).a, '2026-12-16T11:15:00.000Z'))
test('deleting: confirmed on the screen, of this ad only, also for a sold property, and outside the daily cap', async () => {
  const w = world([P(1, { status: 'נמכר' }), P(2)], [AD(1, '11111'), AD(2, '22222'), ...['1', '2', '3'].map(k => AD(2, k, { listedAt: '2026-12-16' }))])
  assert.match((await ask(w, one('remove'))).error, /סופית/); assert.ok((await ask(w, { ...one('remove'), sure: true })).ok)
  assert.match((await S.agent(w.db, w.d, 'next', { version: '3' }, { now: NOW })).reason, /גרסה ישנה/)
  const { job: j } = await ag(w, 'next'); assert.deepEqual([j.action, j.ad.post, j.account.id, j.pack], ['remove', '11111', '1000000001', undefined])
  assert.equal((await ag(w, 'acting', { id: j.id, step: 'remove', newAd: { title: 'x', verified: true } })).go, false); assert.equal((await ag(w, 'acting', { id: j.id })).go, true)
  assert.equal((await ag(w, 'result', { id: j.id, outcome: 'removed', verified: true })).status, 'done'); assert.equal(w.ad('11111').status, 'gone'); assert.equal(w.ad('22222').status, 'active')
  assert.equal(w.db.rows.get('publish_guard_log'), undefined); assert.ok(w.db.rows.get('mkt_sync').requestedAt)
})
test('a deletion that was not seen, or never asked for the go-ahead, is for a person to check', async () => {
  for (const act of [true, false]) { const w = world(); await ask(w, { ...one('remove'), sure: true }); const { job: j } = await ag(w, 'next'); if (act) await ag(w, 'acting', { id: j.id })
    assert.equal((await ag(w, 'result', { id: j.id, outcome: 'removed', verified: !act })).status, 'approval'); assert.equal(w.ad('11111').status, 'active') }
})
test('no whole and fresh read of the account: no publishing and no deleting, and what already waits is kept', async () => {
  const acc = { id: '1000000001', name: 'חשבון', status: 'connected', complete: true, syncedAt: new Date(NOW).toISOString() }
  for (const x of [{ complete: false }, { status: 'expired' }, { syncedAt: new Date(NOW - 40 * 3600e3).toISOString() }]) {
    const w = world(); w.db.rows.set('mka:1000000001', { ...acc, ...x })
    for (const k of ['repost', 'remove']) assert.ok((await ask(w, { ...one(k), sure: true })).error); assert.ok((await ask(w, one('publish', '3'))).error); assert.ok((await ask(w, one('renew'))).ok)
  }
  const w = world(), q = await ask(w, { ...one('remove'), sure: true }); w.db.rows.set('mka:1000000001', { ...acc, complete: false })
  assert.match((await ag(w, 'next')).reason, /מלא/); assert.equal(w.job(q.made[0]).status, 'waiting'); w.db.rows.set('mka:1000000001', acc); assert.ok((await ag(w, 'next')).job)
})
test('an ad a person wrote is published in their words, with this property\'s photos only', async () => {
  const w = world([P(1), P(2), P(3, { images: ['https://x/1.jpg', 'https://x/2.jpg'] })]), ad = { title: 'דירה מרווחת עם מרפסת', text: 'טקסט שכתב אדם במשרד, שתי שורות', photos: ['https://x/2.jpg', 'https://evil/9.jpg'] }
  assert.match((await ask(w, { ...one('publish', '3'), ad: { ...ad, photos: [] } })).error, /תמונה/); assert.match((await ask(w, { ...one('publish', '3'), ad: { ...ad, title: 'x' } })).error, /הכותרת/)
  const q = await ask(w, { ...one('publish', '3'), ad }); let n = 0
  await S.prepare(w.db, { ...w.d, write: async () => { n++; return {} } }, q.made, { now: NOW }); assert.equal(n, 0)
  const { job } = await ag(w, 'next'); assert.deepEqual([job.pack.title, job.pack.text, job.pack.order, job.pack.writtenBy], ['דירה מרווחת עם מרפסת, הדגמה 3', ad.text, [2], 'בודק'])
})
test('a draft publishes nothing, and still opens when the text could not be written', async () => {
  const w = world(), before = w.db.rows.size, d = { ...w.d, write: async () => ({ title: 'דירה', text: 'טקסט', photos: ['https://x/1.jpg'] }) }
  assert.equal((await S.draft(w.db, d, { pid: '1' })).title, 'דירה, הדגמה 1'); assert.ok((await S.draft(w.db, { ...d, write: async () => ({ error: 'x' }) }, { pid: '1' })).note); assert.ok((await S.draft(w.db, d, { pid: '99' })).error); assert.equal(w.db.rows.size, before)
})
test('a deletion behind a full day still goes, and its estimate doesn\'t wait for tomorrow', async () => {
  const w = world([P(1), P(2)], [AD(1, '11111'), AD(2, '22222'), ...['1', '2', '3'].map(k => AD(1, k, { listedAt: '2026-12-16' }))]); await ask(w, one('renew')); await ask(w, { ...one('remove', '2', '22222'), sure: true })
  assert.equal((await ag(w, 'next')).job.action, 'remove')
  assert.equal(N.forecast([{ id: 'a', kind: 'remove', status: 'waiting', due: new Date(NOW).toISOString() }], { left: 0, now: NOW }).a, '2026-12-16T09:35:00.000Z')
})
test('an ad at ₪1: chosen for that ad, also without a price in the system, told in the text, and never called a wrong price', async () => {
  const w = world([P(1), P(2), P(3, { price: 0 })]), ad = { title: 'דירה מרווחת עם מרפסת', text: 'טקסט שכתב אדם במשרד, שתי שורות', photos: ['https://x/3a.jpg'] }
  assert.match((await ask(w, { ...one('publish', '3'), ad })).error, /מחיר/); assert.ok((await ask(w, { ...one('publish', '3'), ad, symbolic: true })).ok)
  assert.match((await S.agent(w.db, w.d, 'next', { version: '4' }, { now: NOW })).reason, /גרסה ישנה/)
  const { job: j } = await ag(w, 'next'); assert.deepEqual([j.askPrice, j.property.price], [1, 0]); assert.match(j.pack.text, /המחיר בפנייה$/); assert.equal((await ag(w, 'acting', { id: j.id })).go, true)
  const x = world(); await ask(x, one('repost')); assert.equal((await ag(x, 'next')).job.askPrice, undefined)
  assert.equal(R.adProblem(P(1), AD(1, '1', { price: 1 }), NOW), ''); assert.match(R.adProblem(P(1), AD(1, '1', { price: 2 }), NOW), /המחיר/)
  for (const t of ['המחיר בפנייה', 'מחיר: ₪4,500,000', '4.5 מיליון']) assert.equal(N.withAskLine(t), t)
  const { draft } = S; assert.ok((await draft(w.db, w.d, { pid: '3' })).ok)
})

test('a personal ad can be bumped (Facebook\'s own Renew) and only that, through the same queue', async () => {
  const mine = AD('', '77777', { kind: 'personal', how: '', title: 'שולחן גינה מתקפל', price: 350 }), closed = AD('', '88888', { kind: 'personal', how: '', status: 'sold' })
  const w = world(undefined, [AD(1, '11111'), mine, closed])
  const r = await ask(w, { kind: 'renew', items: [{ pid: '', ref: ref('77777') }] }); assert.equal(r.made?.length, 1, JSON.stringify(r))
  assert.match((await ask(w, { kind: 'renew', items: [{ pid: '', ref: ref('77777') }] })).error, /כבר יש פעולה פתוחה/)
  assert.match((await ask(w, { kind: 'renew', items: [{ pid: '', ref: ref('88888') }] })).error, /לא רצה/)
  assert.match((await ask(w, { kind: 'remove', sure: true, items: [{ pid: '', ref: ref('77777') }] })).error, /רק להקפיץ/)
  const { job: j } = await ag(w, 'next'); assert.equal(j.action, 'renew'); assert.equal(j.personal, true)
  assert.equal(j.ad.title, 'שולחן גינה מתקפל'); assert.equal(j.property.price, 350); assert.equal(j.property.type, 'פריט אישי')
  assert.equal((await ag(w, 'acting', { id: j.id })).go, true)
  await ag(w, 'result', { id: j.id, outcome: 'refreshed', verified: true })
  assert.equal(w.job(j.id).status, 'done')
})
test('two open ads of one property: a repost is refused until the duplicate goes (Facebook holds it back as a duplicate)', async () => {
  const w = world([P(1), P(2)], [AD(1, '11111'), AD(1, '33333', { listedAt: '2026-12-03' })])
  assert.equal((await ask(w, one('repost'))).error, N.TWIN_WHY)
  assert.match((await ask(w, { dedupe: true, pid: '1', drop: ref('33333'), keep: ref('11111'), repost: true })).error, /סופית/)
  assert.match((await ask(w, { dedupe: true, pid: '1', drop: ref('11111'), keep: ref('11111'), repost: true, sure: true })).error, /אחרת/)
  assert.match((await ask(w, { dedupe: true, pid: '1', drop: ref('22222'), sure: true })).error, /לא נמצאה/)
})
test('delete the duplicate, then upload again: the repost waits for the deletion and goes only after it was done', async () => {
  const w = world([P(1), P(2)], [AD(1, '11111'), AD(1, '33333', { listedAt: '2026-12-03' })])
  const r = await ask(w, { dedupe: true, pid: '1', drop: ref('33333'), keep: ref('11111'), repost: true, sure: true })
  assert.equal(r.removed.length, 1); assert.equal(r.reposted.length, 1); assert.deepEqual(w.job(r.reposted[0]).after, r.removed)
  const { job: j } = await ag(w, 'next'); assert.deepEqual([j.action, j.ad.post], ['remove', '33333'])
  await ag(w, 'acting', { id: j.id }); assert.equal((await ag(w, 'result', { id: j.id, outcome: 'removed', verified: true })).status, 'done')
  const { job: k } = await ag(w, 'next', {}, NOW + 2 * MIN); assert.deepEqual([k.action, k.ad.post], ['repost', '11111'])
})
test('the repost never goes while the deletion waits, and is cancelled when the deletion did not happen', async () => {
  const w = world([P(1), P(2)], [AD(1, '11111'), AD(1, '33333')])
  const r = await ask(w, { dedupe: true, pid: '1', drop: ref('33333'), keep: ref('11111'), repost: true, sure: true })
  assert.equal(N.afterState(w.job(r.reposted[0]), [w.job(r.removed[0])]).state, 'wait')
  const { job: j } = await ag(w, 'next'); await ag(w, 'acting', { id: j.id })
  assert.equal((await ag(w, 'result', { id: j.id, outcome: 'failed', verified: true, note: 'לא נמצא כפתור' })).status, 'approval')
  assert.match((await ag(w, 'next', {}, NOW + 2 * MIN)).reason, /תימחק קודם/)                                              // a person checks first
  await S.act(w.db, w.d, { op: 'job', id: j.id, do: 'close' }, { by: 'בודק', now: NOW + 3 * MIN })                     // not done → closed
  await ag(w, 'next', {}, NOW + 4 * MIN)
  assert.equal(w.job(r.reposted[0]).status, 'cancelled'); assert.match(w.job(r.reposted[0]).note, /הכפולה לא נמחקה/); assert.equal(w.ad('11111').status, 'active')
})
test('only the deletion, when the office keeps the other ad as it is', async () => {
  const w = world([P(1), P(2)], [AD(1, '11111'), AD(1, '33333')])
  const r = await ask(w, { dedupe: true, pid: '1', drop: ref('33333'), keep: ref('11111'), sure: true })
  assert.equal(r.made.length, 1); assert.equal(r.reposted, undefined)
})
test('three ads of one property: both extra ones go, and the repost waits for both', async () => {
  const w = world([P(1), P(2)], [AD(1, '11111'), AD(1, '33333'), AD(1, '44444')])
  const r = await ask(w, { dedupe: true, pid: '1', drop: [ref('33333'), ref('44444')], keep: ref('11111'), repost: true, sure: true })
  assert.equal(r.removed.length, 2); assert.deepEqual(w.job(r.reposted[0]).after, r.removed)
  for (const n of [0, 1]) { const { job: j } = await ag(w, 'next', {}, NOW + n * MIN); assert.equal(j.action, 'remove'); await ag(w, 'acting', { id: j.id }, NOW + n * MIN)
    if (!n) assert.equal(N.afterState(w.job(r.reposted[0]), r.removed.map(w.job)).state, 'wait')
    await ag(w, 'result', { id: j.id, outcome: 'removed', verified: true }, NOW + n * MIN) }
  assert.equal((await ag(w, 'next', {}, NOW + 3 * MIN)).job.action, 'repost')
})

test('rule one: a repost never goes up with the main photo of the ad it replaces, or of any other ad in the queue', async () => {
  // the open ad was posted before the rule: its main photo is taken as the property's first one
  const w = world([P(1, { images: ['https://x/1.jpg', 'https://x/2.jpg', 'https://x/3.jpg'] })])
  const ad = { title: 'דירה מרווחת עם מרפסת', text: 'טקסט שכתב אדם במשרד, שתי שורות', photos: ['https://x/1.jpg', 'https://x/3.jpg'] }
  const r = await ask(w, { ...one('repost'), ad })
  assert.equal(r.ok, true, JSON.stringify(r))
  assert.deepEqual(w.job(r.made[0]).pack.photos, ['https://x/3.jpg', 'https://x/1.jpg'])
  assert.deepEqual(r.rotated.map(x => [x.from, x.to]), [['https://x/1.jpg', 'https://x/3.jpg']])
  const { job } = await ag(w, 'next'); assert.equal(job.pack.order[0], 3)
  // every photo already a main photo → nothing goes up, a person decides
  const x = world([P(1, { images: ['https://x/1.jpg'] })])
  assert.match((await ask(x, { ...one('repost'), ad: { ...ad, photos: ['https://x/1.jpg'] } })).error, /תמונה חדשה/)
})

test('a request in the queue can be edited (text, title, photos) until the computer takes it', async () => {
  const w = world([P(1, { images: ['https://x/1.jpg', 'https://x/2.jpg', 'https://x/3.jpg'] })])
  const ad = { title: 'דירה מרווחת עם מרפסת', text: 'טקסט שכתב אדם במשרד, שתי שורות', photos: ['https://x/2.jpg'] }
  const r = await ask(w, { ...one('repost'), ad }), id = r.made[0]
  const e = await S.editJob(w.db, w.d, { id, ad: { title: 'כותרת חדשה לגמרי למודעה', text: 'טקסט חדש שנכתב מחדש במשרד', photos: ['https://x/3.jpg', 'https://x/2.jpg', 'https://evil/1.jpg'] } }, { by: 'דני', now: NOW })
  assert.equal(e.ok, true, JSON.stringify(e))
  const j = w.job(id)
  assert.match(j.pack.title, /^כותרת חדשה לגמרי למודעה/)
  assert.equal(j.pack.text, 'טקסט חדש שנכתב מחדש במשרד')
  assert.deepEqual(j.pack.photos, ['https://x/3.jpg', 'https://x/2.jpg'])
  assert.equal(j.editedBy, 'דני')
  // rule one still holds: the replaced ad's main photo can't be first
  const e2 = await S.editJob(w.db, w.d, { id, ad: { ...ad, photos: ['https://x/1.jpg', 'https://x/2.jpg'] } }, { now: NOW })
  assert.deepEqual([e2.rotated?.from, w.job(id).pack.photos[0]], ['https://x/1.jpg', 'https://x/2.jpg'])
  assert.match((await S.editJob(w.db, w.d, { id, ad: { ...ad, text: 'קצר' } }, { now: NOW })).error, /קצר/)
  await ag(w, 'next')
  assert.match((await S.editJob(w.db, w.d, { id, ad }, { now: NOW })).error, /מבצע/)
})

test('editing an ad that runs: only what changed goes to the computer, the same ad stays, rule one holds', async () => {
  const w = world([P(1, { images: ['https://x/1.jpg', 'https://x/2.jpg', 'https://x/3.jpg'] }), P(2)], [AD(1, '11111', { lid: '123456789' }), AD(2, '22222')])
  const e = { title: 'מודעה 11111', text: 'תיאור חדש שנכתב במשרד, עם כל הפרטים', photos: ['https://x/3.jpg', 'https://x/2.jpg', 'https://evil/1.jpg'] }
  assert.match((await ask(w, { kind: 'edit', items: [{ pid: '1', ref: ref('11111') }], edit: { title: 'מודעה 11111' } })).error, /לא שונה/)
  assert.match((await ask(w, { kind: 'edit', items: [{ pid: '2', ref: ref('22222') }], edit: e })).error, /מזהה/)
  const r = await ask(w, { kind: 'edit', items: [{ pid: '1', ref: ref('11111') }], edit: e })
  assert.equal(r.ok, true, JSON.stringify(r))
  assert.deepEqual(w.job(r.made[0]).edit, { text: e.text, photos: ['https://x/3.jpg', 'https://x/2.jpg'] })
  assert.match((await ag(w, 'next', { version: '8' })).reason, /גרסה ישנה/)
  const { job: j } = await ag(w, 'next', { version: '9' })
  assert.deepEqual([j.action, j.edit.order, j.edit.text, j.edit.title], ['edit', [3, 2], e.text, undefined])
  assert.equal((await ag(w, 'acting', { id: j.id, version: '9' })).go, true)
  assert.equal((await ag(w, 'result', { id: j.id, outcome: 'edited', verified: true, version: '9' })).status, 'done')
  assert.equal(w.ad('11111').status, 'active')
  // the main photo of the edited ad is now in use: a later repost of the property won't put it first
  const { mainsInUse } = N
  assert.ok(mainsInUse(P(1, { images: ['https://x/1.jpg', 'https://x/2.jpg', 'https://x/3.jpg'] }), { jobs: [w.job(j.id)], now: NOW + 60e3 }).has('https://x/3.jpg'))
})

test('a request that stopped midway is edited and goes back to the queue only after a person checked Facebook, at the day and hour chosen', async () => {
  const w = world([P(1, { images: ['https://x/1.jpg', 'https://x/2.jpg', 'https://x/3.jpg'] })])
  const ad = { title: 'דירה מרווחת עם מרפסת', text: 'טקסט שכתב אדם במשרד, שתי שורות', photos: ['https://x/2.jpg'] }
  const id = (await ask(w, { ...one('repost'), ad })).made[0]
  // the computer said "go", the upload failed, nothing was published: it waits for a person
  w.db.rows.set(`rfj:${id}`, { ...w.job(id), status: 'approval', acting: true, outcome: 'unknown', endedAt: new Date(NOW).toISOString(), note: 'העלאת התמונות נכשלה' })
  const back = { id, ad, requeue: true }
  assert.match((await S.editJob(w.db, w.d, back, { now: NOW })).error, /בדקו בפייסבוק/)
  const at = { day: new Date(NOW + 2 * DAY).toISOString().slice(0, 10), hour: '10:00' }
  const r = await S.editJob(w.db, w.d, { ...back, sure: true, at }, { by: 'דני', now: NOW })
  assert.equal(r.ok, true, JSON.stringify(r)); assert.equal(r.requeued, true)
  const j = w.job(id)
  assert.equal(j.status, 'waiting'); assert.equal(j.acting, undefined); assert.equal(j.note, ''); assert.equal(j.endedAt, undefined)
  assert.equal(j.due, r.due); assert.ok(Date.parse(j.due) > NOW + DAY)
  assert.match(j.log.at(-1).text, /הוחזרה לתור/)
  // a waiting one moves to another day and hour from the same window
  const r2 = await S.editJob(w.db, w.d, { id, ad, at: { day: at.day, hour: '14:30' } }, { now: NOW })
  assert.equal(r2.ok, true); assert.notEqual(w.job(id).due, j.due)
  // another request of the same property, already closed: no problem; another one still open: refused
  w.db.rows.set(`rfj:${id}`, { ...w.job(id), status: 'approval', acting: true })
  w.db.rows.set('rfj:old1', { id: 'old1', pid: '1', kind: 'renew', status: 'done' })
  assert.equal((await S.editJob(w.db, w.d, { ...back, sure: true }, { now: NOW })).ok, true)
  w.db.rows.set(`rfj:${id}`, { ...w.job(id), status: 'approval', acting: true })
  w.db.rows.set('rfj:open1', { id: 'open1', pid: '1', kind: 'publish', status: 'waiting' })
  assert.match((await S.editJob(w.db, w.d, { ...back, sure: true }, { now: NOW })).error, /בקשה פתוחה אחרת/)
  // two open ads for the property: back to the queue is refused (Facebook would block it as a duplicate)
  const x = world([P(1, { images: ['https://x/1.jpg', 'https://x/2.jpg'] })], [AD(1, '11111'), AD(1, '33333')])
  x.db.rows.set('rfj:s1', { id: 's1', pid: '1', ref: ref('11111'), kind: 'repost', status: 'approval', manual: true, acting: true, note: 'x' })
  assert.match((await S.editJob(x.db, x.d, { id: 's1', ad, requeue: true, sure: true }, { now: NOW })).error, /כפולה/)
})
test('deleting a property\'s last ad takes it out of the queue and the autopilot (2026-12-30)', async () => {
  const w = world([P(1), P(2)], [AD(1, '11111'), AD(2, '22222')])
  w.db.rows.set('mkt_pilot', { on: true, every: 5, pids: ['1', '2'] })
  w.db.rows.set('rfj:1-later-groups', { id: '1-later-groups', pid: '1', kind: 'groups', status: 'waiting', ref: '', due: '2026-12-20T10:00:00.000Z' })
  const r = await ask(w, { ...one('remove'), sure: true }); assert.deepEqual([r.error, r.leftAll], [undefined, ['1']])
  assert.deepEqual(w.db.rows.get('mkt_pilot').pids, ['2'])
  const left = [...w.db.rows.entries()].filter(([k, v]) => k.startsWith('rfj:1-') && v.status === 'waiting').map(([, v]) => v.kind)
  assert.deepEqual(left, ['remove'])
})
