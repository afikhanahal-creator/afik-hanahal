// Posting an ad in Facebook groups: which fit, how few, and what is remembered. End to end with an in-memory app_settings. Made-up data.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as G from './market-groups.js'
import * as N from './market-now.js'
import * as S from './market-refresh-server.js'
import { parseGroups } from '../agent/market-agent.mjs'

const NOW = Date.parse('2026-12-16T09:30:00Z'), DAY = 864e5, HOUR = 3600e3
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
const P = (id, o = {}) => ({ id, title: `נכס ${id}`, type: 'דירה', street: `הדגמה ${id}`, location: 'רעננה', price: 5000000, txType: 'sale', status: 'בשיווק', published: true, images: [`https://x/${id}a.jpg`, `https://x/${id}b.jpg`], ...o })
const AD = (pid, key, o = {}) => ({ account: '1000000001', key, post: key, title: `מודעה ${key}`, titles: [], pid: String(pid), how: 'person', kind: 'property', status: 'active', listedAt: '2026-12-01', price: 5000000, clicks: 5, rental: false, seenAt: new Date(NOW).toISOString(), ...o })
const NAMES = Array.from({ length: 8 }, (_, i) => `דירות למכירה ברעננה ${i + 1}`), K = NAMES.map(G.groupKey)
function world(ads = [AD(1, '11111'), AD(2, '22222')]) {
  const db = fakeDb(), sent = [], d = { properties: async () => [P(1), P(2)], notify: async t => { sent.push(t) } }
  for (const a of ads) db.rows.set(`mkl:1000000001:${a.key}`, a)
  db.rows.set('mka:1000000001', { id: '1000000001', name: 'חשבון', status: 'connected', complete: true, syncedAt: new Date(NOW).toISOString() })
  db.rows.set('mkt_groups', { at: '', list: G.mergeGroups([], NAMES.map((name, i) => ({ name, members: 5000, fb: `10000${i}` })), NOW) })
  return { db, d, sent, grant: pid => db.rows.get(`mkg:${pid}`), jobs: () => [...db.rows].filter(([k]) => k.startsWith('rfj:')).map(([, v]) => v), fresh: t => db.rows.set('mka:1000000001', { ...db.rows.get('mka:1000000001'), syncedAt: new Date(t).toISOString() }) }
}
const ask = (w, b, now = NOW) => S.ask(w.db, w.d, { kind: 'groups', pid: '1', ref: '1000000001:11111', auto: true, ...b }, { by: 'בודק', now })
const ag = (w, what, b = {}, now = NOW) => S.agent(w.db, w.d, what, { version: '6', ...b }, { now })
const all = (j, result = 'posted') => j.groups.map(g => ({ id: g.id, result, rules: 'ok' }))

test('which groups fit: the place, sale or rent, the kind of property, and never one that doesn\'t want brokers', () => {
  const f = (name, p = {}) => G.fit({ name, members: 5000 }, P(1, p))
  assert.ok(f('דירות למכירה ברעננה') > f('דירות למכירה בשרון') && f('דירות למכירה בשרון') > f('פשוט נדל״ן') && f('פשוט נדל״ן') > 0)
  for (const no of ['דירות להשכרה ברעננה', 'דירות למכירה ברעננה ללא תיווך', 'דירות למכירה בתל אביב', 'נדל"ן ברמת השרון', 'דירות להשכרה ומכירה כפר סבא', 'רעננה שלנו', 'יד שניה רעננה', 'משרדים למכירה ברעננה', 'דירות בשושו - אין כניסה למתווכים']) assert.equal(f(no), 0, no)
  assert.ok(f('דירות להשכרה ברעננה', { txType: 'rent' })); assert.equal(f('דירות למכירה ברעננה', { txType: 'rent' }), 0)
  assert.ok(f('משרדים להשכרה ומכירה בשרון', { type: 'משרד' })); assert.equal(f('דירות ברעננה', { type: 'משרד' }), 0); assert.equal(f('דירות ברעננה', { type: 'קרקע חקלאית' }), 0)
  assert.equal(G.fit({ name: 'דירות ברעננה', twin: true }, P(1)), 0)
})
test('the list: names, sizes, two groups of one name, and what was known stays', () => {
  const r = parseGroups('קבוצה א\t4.6K members\tPublic\t123456\nקבוצה ב\t823 members\tPrivate\nקבוצה ב\t900 members\tPublic\nכותרת\n')
  assert.deepEqual(r.map(x => [x.members, x.private, x.fb || '']), [[4600, false, '123456'], [823, true, ''], [900, false, '']])
  const l = G.mergeGroups([], r), again = G.mergeGroups(l.map(g => ({ ...g, rulesAt: 'x' })), [{ name: 'קבוצה א' }])
  assert.deepEqual(l.map(g => g.twin), [false, true]); assert.equal(again.length, 2); assert.deepEqual([again[0].fb, again[0].members, again[0].rulesAt], ['123456', 4600, 'x'])
})
test('a pass: only approved groups, five at most, once a day, and then the property rests there for a month', async () => {
  const w = world(); assert.ok((await ask(w, { groups: K.slice(0, 7), post: true })).made.length)
  assert.match((await S.agent(w.db, w.d, 'next', { version: '5' }, { now: NOW })).reason, /גרסה ישנה/)
  const { job: j } = await ag(w, 'next'); assert.deepEqual([j.action, j.simulation, j.ad.post, j.groups.length, j.groups[0].rulesRead], ['groups', false, '11111', 5, false]); assert.match(j.groups[0].url, /groups\/100000\/about/)
  assert.equal((await ag(w, 'acting', { id: j.id })).go, true)
  assert.equal((await ag(w, 'result', { id: j.id, outcome: 'grouped', verified: true, groups: all(j) })).status, 'done')
  assert.equal(Object.keys(w.grant('1').posted).length, 5); assert.match(w.jobs()[0].note, /5 קבוצות/); assert.equal(w.db.rows.get('publish_guard_log'), undefined)
  await ask(w, { groups: K.slice(0, 7), post: true }, NOW + HOUR); assert.match((await ag(w, 'next', {}, NOW + HOUR)).reason, /מחר/)
  w.fresh(NOW + DAY); const { job: k } = await ag(w, 'next', {}, NOW + DAY); assert.deepEqual(k.groups.map(g => g.id), K.slice(5, 7))
  await ag(w, 'acting', { id: k.id }, NOW + DAY); await ag(w, 'result', { id: k.id, outcome: 'grouped', verified: true, groups: all(k) }, NOW + DAY)
  w.fresh(NOW + 2 * DAY); assert.match((await ask(w, { groups: K.slice(0, 7), post: true }, NOW + 2 * DAY)).error, /30 הימים/)
})
test('rules that say no block the group for everyone; an unread one never counts as posted', async () => {
  const w = world(); await ask(w, { groups: K.slice(0, 2), post: true }); const { job: j } = await ag(w, 'next')
  assert.equal((await ag(w, 'result', { id: j.id, outcome: 'grouped', verified: true, groups: [{ id: K[0], result: 'skipped', rules: 'no', why: 'אסור למתווכים' }, { id: K[1], result: 'skipped', why: 'לא מופיעה בחלון' }] })).status, 'failed')
  assert.deepEqual(w.grant('1').posted, {}); assert.match((await ask(w, { groups: [K[0]] })).error, /אי אפשר לפרסם/)
})
test('not sure is told as not sure, rests, and a person can say it isn\'t there', async () => {
  for (const rep of [{ outcome: 'grouped', verified: false }, { outcome: 'failed' }]) {
    const w = world(); await ask(w, { groups: K.slice(0, 2), post: true }); const { job: j } = await ag(w, 'next'); await ag(w, 'acting', { id: j.id })
    assert.equal((await ag(w, 'result', { id: j.id, ...rep })).status, 'approval'); assert.equal(Object.keys(w.grant('1').posted).length, 2)
    await S.act(w.db, w.d, { op: 'job', id: j.id, do: 'close' }, { now: NOW }); assert.deepEqual(w.grant('1').posted, {})
  }
  const w = world(); await ask(w, { groups: K.slice(0, 2), post: true }); const { job: j } = await ag(w, 'next')   // reported without asking first
  assert.equal((await ag(w, 'result', { id: j.id, outcome: 'grouped', verified: true, groups: all(j) })).status, 'approval')
})
test('an agent that went silent after the go-ahead: the groups rest and nothing more goes out today', async () => {
  const w = world(); await ask(w, { groups: K.slice(0, 2), post: true }); const { job: j } = await ag(w, 'next'); await ag(w, 'acting', { id: j.id })
  await S.tick(w.db, w.d, null, { now: NOW + HOUR }); assert.equal(w.jobs()[0].status, 'approval'); assert.equal(Object.keys(w.grant('1').posted).length, 2); assert.equal(G.passedToday(w.jobs(), NOW + HOUR), true)
})
test('a warning of Facebook stops everything', async () => {
  const w = world(); await ask(w, { groups: K.slice(0, 2), post: true }); const { job: j } = await ag(w, 'next'); await ag(w, 'acting', { id: j.id })
  await ag(w, 'result', { id: j.id, outcome: 'blocked', note: 'You can\'t post right now' }); assert.equal(w.db.rows.get('refresh_settings').stopped, true); assert.equal(w.sent.length, 1)
  assert.match((await ag(w, 'next')).reason, /עצור/)
})
test('after a repost the new ad goes to the groups by itself, when it is seen running and an hour has passed', async () => {
  const w = world(); await ask(w, { groups: K.slice(0, 3) }); assert.equal(w.jobs().length, 0)
  await S.ask(w.db, w.d, { kind: 'repost', items: [{ pid: '1', ref: '1000000001:11111' }] }, { now: NOW }); const { job: r } = await ag(w, 'next')
  await ag(w, 'acting', { id: r.id }); await ag(w, 'acting', { id: r.id, step: 'remove', newAd: { title: 'חדשה', verified: true } }); await ag(w, 'result', { id: r.id, outcome: 'reposted', verified: true, after: { title: 'חדשה' } })
  const g = w.jobs().find(j => j.kind === 'groups'); assert.equal(g.status, 'waiting'); assert.equal((await ag(w, 'next')).job, null)
  const t = NOW + 61 * 60e3; assert.match((await ag(w, 'next', {}, t)).reason, /תופיע כפעילה/)
  w.db.rows.set('mkl:1000000001:33333', AD(1, '33333', { listedAt: '2026-12-16', review: true })); assert.match((await ag(w, 'next', {}, t)).reason, /תופיע כפעילה/)
  w.db.rows.set('mkl:1000000001:33333', AD(1, '33333', { listedAt: '2026-12-16' })); assert.equal((await ag(w, 'next', {}, t)).job.ad.post, '33333')
  const x = world(); await ask(x, { groups: K.slice(0, 3), auto: false }); await S.ask(x.db, x.d, { kind: 'repost', items: [{ pid: '1', ref: '1000000001:11111' }] }, { now: NOW }); const { job: y } = await ag(x, 'next')
  await ag(x, 'acting', { id: y.id }); await ag(x, 'result', { id: y.id, outcome: 'reposted', verified: true }); assert.ok(!x.jobs().some(j => j.kind === 'groups'))
})
test('the choice changed, the property was sold, or a repost is coming: nothing goes out', async () => {
  const w = world(); await ask(w, { groups: K.slice(0, 2), post: true }); const { job: j } = await ag(w, 'next'); await ask(w, { groups: K.slice(1, 2) })
  assert.match((await ag(w, 'acting', { id: j.id })).reason, /השתנו/)
  const x = world(); await ask(x, { groups: K.slice(0, 2), post: true }); x.d.properties = async () => [P(1, { status: 'נמכר' }), P(2)]; assert.equal((await ag(x, 'next')).job, null); assert.equal(x.jobs()[0].status, 'cancelled')
  const y = world(); await ask(y, { groups: K.slice(0, 2), post: true }); await ask(y, { groups: [] }); assert.equal(y.jobs()[0].status, 'cancelled')
  const z = world(); await ask(z, { groups: K.slice(0, 2), post: true }); assert.ok((await S.ask(z.db, z.d, { kind: 'repost', items: [{ pid: '1', ref: '1000000001:11111' }] }, { now: NOW })).ok)   // waiting for groups doesn't hold a repost
  const n = await ag(z, 'next'); assert.equal(n.job.action, 'repost')
})
test('not more than twenty, only groups on the list; the estimate is one pass a day', async () => {
  const w = world(); assert.match((await ask(w, { groups: Array.from({ length: 21 }, (_, i) => `g${i}`) })).error, /עד 20/); assert.match((await ask(w, { groups: ['gx'] })).error, /לא ברשימה/)
  const due = new Date(NOW - 1).toISOString(), f = N.forecast([{ id: 'a', kind: 'groups', status: 'waiting', due }, { id: 'b', kind: 'groups', status: 'waiting', due }, { id: 'c', kind: 'repost', status: 'waiting', due }], { cap: 3, left: 3, now: NOW })
  assert.equal(f.a.slice(0, 10), '2026-12-16'); assert.equal(f.b.slice(0, 10), '2026-12-17'); assert.equal(f.c.slice(0, 10), '2026-12-16')
  const desk = await S.desk(w.db, w.d, { now: NOW }); assert.equal(desk.groups.list.length, 8); assert.equal(desk.limits.groupsLeft, 1)
})
