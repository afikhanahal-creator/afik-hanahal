// Marketplace sync: the rules, the local reader's parser, and the server end to end with an in-memory app_settings. All names are made up.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as M from './market-sync.js'
import * as S from './market-sync-server.js'
import { parseListings, parseChats, dayOf, build } from '../agent/market-agent.mjs'

const NOW = Date.parse('2026-12-16T09:00:00Z'), DAY = 864e5
const P = (id, street, o = {}) => ({ id, title: `נכס ${id}`, street, location: 'רעננה', rooms: '5', size: '270', price: 5000000, status: 'בשיווק', published: true, images: ['https://x/1.jpg'], ...o })
const props = [P(1, 'רמח"ל 6'), P(2, 'נשר 9', { location: 'כפר סבא', rooms: '4', size: '131' }), P(3, 'אור ים', { location: 'אור ים', price: 0 }), P(4, 'הנגר 24', { status: 'הושכר', location: 'הוד השרון' }), P(5, 'בן גוריון 17', { location: 'יהוד', rooms: '7' })]
const I = (post, title, o = {}) => ({ post, title, price: 5000000, status: 'active', listedAt: '2026-12-01', clicks: 3, ...o })
function fakeDb() {
  const rows = new Map()
  const from = () => {
    const st = { op: 'select', f: [] }, hit = k => st.f.every(([op, v]) => (op === 'eq' ? k === v : k.startsWith(v.replace(/%$/, ''))))
    const run = () => { const ks = [...rows.keys()].filter(hit); if (st.op === 'delete') { ks.forEach(k => rows.delete(k)); return {} } const data = ks.map(k => ({ key: k, value: structuredClone(rows.get(k)) })); return { data: st.one ? data[0] || null : data } }
    const q = { select: () => q, delete: () => { st.op = 'delete'; return q }, eq: (_, v) => { st.f.push(['eq', v]); return q }, like: (_, v) => { st.f.push(['like', v]); return q }, maybeSingle: () => { st.one = true; return q }, upsert: async r => { for (const x of [r].flat()) rows.set(x.key, structuredClone(x.value)); return {} }, then: (a, b) => Promise.resolve(run()).then(a, b) }
    return q
  }
  return { rows, from }
}
const deps = { properties: async () => props }
const CHECKS = { chrome: true, extension: true, facebook: true, identity: true, marketplace: true, listings: true }
const send = (db, listings, o = {}, now = NOW) => S.agent(db, deps, 'sync', { account: { id: '1000000001', name: 'חשבון לדוגמה' }, checks: CHECKS, complete: true, listings, ...o }, { now })
const ads = db => [...db.rows].filter(([k]) => k.startsWith('mkl:')).map(([, v]) => v)

test('an ad finds its property by the street however it is written, else by facts only one property has', () => {
  const m = M.matcher(props)
  assert.equal(m('למכירה ברחוב רמחל 6-8 רעננה').pid, '1')
  assert.equal(m('למכירה: הנשר 9, כפר סבא').pid, '2')
  assert.equal(m('דירה | נשר 9').pid, '2')
  assert.equal(m('דו משפחתי חדש ברעננה | 5 חדרים, 270 מ"ר').how, 'facts')
  assert.equal(m('משרד ברחוב נשר 12').pid, undefined)          // another building
  assert.equal(m('דירה ברעננה, 3 חדרים').pid, undefined)
  assert.equal(M.matcher([...props, P(6, 'אחר 1')])('דו משפחתי ברעננה | 5 חדרים, 270 מ"ר').pid, undefined)   // two fit: a person decides
})
test('what a person decided stays; a car is personal; a home with no match waits', () => {
  const r = M.assign([{ title: 'House 5 Beds', pid: '1', how: 'person', kind: 'property' }, { title: 'רכב משפחתי 2020' }, { title: '3 Beds 1 Bath Apartment' }, { title: 'ישן', titles: ['דירה, נשר 9'] }], props)
  assert.deepEqual(r.map(l => [l.kind, l.pid]), [['property', '1'], ['personal', ''], ['unassigned', ''], ['property', '2']])
})
test('the same ad is one row: an edited title, a sold ad that lost its id, two identical ads', () => {
  const a = M.reconcile({ incoming: [I('111111', 'א'), I('222222', 'ב'), I('333333', 'ב')], account: 'x', complete: true, now: NOW })
  assert.equal(a.added.length, 3)
  const b = M.reconcile({ stored: a.next, incoming: [I('111111', 'א חדש'), I('', 'ב', { status: 'sold' }), I('333333', 'ב')], account: 'x', complete: true, now: NOW + DAY })
  assert.deepEqual([b.next.length, b.added.length, b.gone.length], [3, 0, 0])
  const one = b.next.find(l => l.post === '111111')
  assert.deepEqual([one.titles, Object.keys(one.days).length], [['א'], 2])
  assert.equal(b.next.find(l => l.post === '222222').status, 'sold')
  // without ids two identical ads still stay two, and stay the same two
  const c = M.reconcile({ incoming: [I('', 'ג'), I('', 'ג')], account: 'x', now: NOW }), d = M.reconcile({ stored: c.next, incoming: [I('', 'ג'), I('', 'ג')], account: 'x', now: NOW })
  assert.deepEqual([c.next.length, d.next.length, d.added.length], [2, 2, 0])
})
test('gone only after a full read; a missing number is null, a real zero is zero', () => {
  const a = M.reconcile({ incoming: [I('111111', 'א', { clicks: null }), I('222222', 'ב', { clicks: 0 })], account: 'x', now: NOW })
  assert.deepEqual(a.next.map(l => l.clicks), [null, 0]); assert.deepEqual(a.next.map(l => Object.keys(l.days).length), [0, 1])
  assert.equal(M.reconcile({ stored: a.next, incoming: [I('111111', 'א')], account: 'x', complete: false, now: NOW }).gone.length, 0)
  const g = M.reconcile({ stored: a.next, incoming: [I('111111', 'א')], account: 'x', complete: true, now: NOW })
  assert.equal(g.next.find(l => l.post === '222222').status, 'gone')
  assert.equal(M.reconcile({ stored: g.next, incoming: [I('222222', 'ב')], account: 'x', now: NOW }).next.find(l => l.post === '222222').status, 'active')   // it came back
})
test('an account is connected only when every step was proven, and only while the check is fresh', () => {
  assert.equal(M.statusOf(CHECKS), 'connected')
  assert.equal(M.statusOf({ ...CHECKS, facebook: false }), 'expired'); assert.equal(M.statusOf({ ...CHECKS, listings: undefined }), 'error'); assert.equal(M.statusOf(CHECKS, { blocked: true }), 'verify')
  assert.equal(M.shownStatus({ status: 'connected', checkedAt: new Date(NOW - 2 * DAY).toISOString() }, NOW), 'stale'); assert.equal(M.shownStatus({}, NOW), 'never')
})
test('chats are counts per property; a title that isn\'t an ad is only counted', () => {
  const l = M.assign([{ title: 'דירה, נשר 9' }, { title: 'שולחן' }, { title: 'House 5 Beds' }], props)
  const c = M.chatCounts([{ title: 'דירה, נשר 9', n: 2 }, { title: 'שולחן', n: 5 }, { title: 'House 5 Beds', n: 3 }, { title: 'טקסט פרטי', n: 1 }], l, props)
  assert.deepEqual(c, { total: 11, byProperty: { 2: 2 }, personal: 5, unassigned: 3, unknown: 1 })
})
test('a word inside another word is not real estate', () => {
  for (const t of ['יחידת אחסון לילדים מבית איקאה', 'מזנון לסלון', 'מצנן ביתי']) assert.equal(M.looksRealEstate(t), false, t)
  for (const t of ['בית פרטי', 'משרדים להשכרה', 'למכירה: הדירה ברחוב', '3 Beds 1 Bath', 'Maison jumelée', 'דו-משפחתי חדש']) assert.equal(M.looksRealEstate(t), true, t)
})
test('a running ad that was missed is never called a full read; a duplicate Facebook held back is not running', () => {
  const card = (t, st = 'Active', n = 'Tip: Add a longer title') => `${n}\n${t}\n₪5,000,000\n${st}\n· Listed on 12/16\nListed on Marketplace\n·\n0 clicks on listing\nMark as sold\nShare`
  const dir = n => { const d = mkdtempSync(join(tmpdir(), 'mk-')); writeFileSync(join(d, 'listings.txt'), [card('בית א'), card('בית ב', 'Sold'), card('Maison', 'Active', "This looks like a duplicate so we didn't post it. Delete it and try again."), `${n} active listings`].join('\n')); writeFileSync(join(d, 'ids.txt'), ''); writeFileSync(join(d, 'read.json'), '{"complete":true}'); return d }
  const ok = build(dir(2), { today: '2026-12-16' }), short = build(dir(3), { today: '2026-12-16' })
  assert.equal(ok.complete, true); assert.deepEqual(ok.listings.map(l => l.rejected), [false, false, true])
  assert.equal(short.complete, false); assert.match(short.note, /3 מודעות פעילות, ונקראו 2/)
})
test('the list at every visit, the statistics once a day', async () => {
  const at = h => new Date(NOW - h * 3600e3).toISOString()
  assert.equal(M.syncDue({ lastAt: at(3.8) }, NOW), 'scheduled'); assert.equal(M.syncDue({ lastAt: at(1) }, NOW), '')
  assert.equal(M.statsDue({ statsAt: at(4) }, NOW), false); assert.equal(M.statsDue({ statsAt: at(23.8) }, NOW), true)
  const db = fakeDb(); await send(db, [I('111111', 'דירה, נשר 9')])
  assert.deepEqual([db.rows.get('mkt_sync').lastAt !== null, db.rows.get('mkt_sync').statsAt], [true, null])   // a short read doesn't put the statistics off
  await send(db, [I('111111', 'דירה, נשר 9')], { periods: [{ post: '111111', title: 'דירה, נשר 9', days: 14, clicks: 3, saves: 0, shares: 0 }] })
  assert.ok(db.rows.get('mkt_sync').statsAt)
})
test('when a sync is due', () => {
  assert.equal(M.syncDue({ every: 24, lastAt: null }, NOW), 'scheduled')
  assert.equal(M.syncDue({ every: 24, lastAt: new Date(NOW - 3600e3).toISOString() }, NOW), ''); assert.equal(M.syncDue({ every: 0, lastAt: null }, NOW), '')
  assert.equal(M.syncDue({ every: 0, lastAt: new Date(NOW - 3600e3).toISOString(), requestedAt: new Date(NOW).toISOString() }, NOW), 'requested')
})

const PAGE = `Your listings
Tip: Add a longer title
דירה, נשר 9
₪3,350,000
Active

· Listed on 12/3
Listed on Marketplace and at least 1 group

·
24 clicks on listing
Mark as sold
Boost listing
Share
House 5 Beds
₪7,600,000₪8,260,000
In stock

· Listed on 12/30
Listed on Marketplace

·
1.2K clicks on listing
Mark as rented
Boost listing
Share
שולחן
₪300
Sold

· Listed on 10/27
Listed on Marketplace

·
0 clicks on listing
Mark as available
דירה בלי נתון
₪1
Pending

· Listed on 7/1
Listed on Marketplace
Mark as sold
Marketplace profile`
test('the reader: every ad, its id by order, a year that isn\'t in the future, no invented clicks', () => {
  const { listings: l, skipped, boosts } = parseListings(PAGE, { ids: ['900000001', '900000002'], today: '2026-12-16' })
  assert.deepEqual([l.length, skipped, boosts], [4, 0, 2])
  assert.deepEqual(l.map(x => x.post), ['900000001', '900000002', '', ''])
  assert.deepEqual(l.map(x => x.clicks), [24, 1200, 0, null])
  assert.deepEqual(l.map(x => x.status), ['active', 'active', 'sold', 'pending'])
  assert.deepEqual([l[1].price, l[1].was, l[1].listedAt, l[1].rental, l[0].groups], [7600000, 8260000, '2025-12-30', true, true])
  assert.equal(dayOf('12/16', '2026-12-16'), '2026-12-16')
  assert.equal(parseListings('משהו\n₪5\nמצב חדש\n· Listed on 1/1', { today: '2026-12-16' }).skipped, 1)
  assert.deepEqual(parseChats('3\tדירה, נשר 9\nשורה אחרת'), [{ n: 3, title: 'דירה, נשר 9' }])
})
test('the reader: ids that don\'t add up are dropped, and then the read isn\'t "full"', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mkt-'))
  writeFileSync(join(dir, 'listings.txt'), PAGE); writeFileSync(join(dir, 'ids.txt'), '900000001'); writeFileSync(join(dir, 'read.json'), JSON.stringify({ account: { id: '1000000001' }, checks: CHECKS, complete: true }))
  const b = build(dir, { today: '2026-12-16' })
  assert.deepEqual([b.complete, b.listings.every(l => !l.post)], [false, true])
  writeFileSync(join(dir, 'ids.txt'), '900000001,900000002')
  assert.equal(build(dir, { today: '2026-12-16' }).complete, true)
})

test('a sync end to end: rows, report, default account, the same read twice changes nothing', async () => {
  const db = fakeDb(), list = [I('111111', 'דירה, נשר 9'), I('222222', 'דירת 4 חדרים | נשר 9'), I('444444', 'House 5 Beds'), I('555555', 'רכב')]
  const { run } = await send(db, list, { chats: [{ title: 'רכב', n: 4 }], insights: { days: 7, clicks: 278, saves: 3 } })
  assert.deepEqual([run.complete, run.read, run.added, run.matched, run.unassigned, run.personal, run.duplicates, run.chats], [true, 4, 4, 2, 1, 1, 1, 4])
  const again = await send(db, list, {}, NOW + 3600e3)
  assert.deepEqual([again.run.added, again.run.changed, again.run.gone, ads(db).length], [0, 0, 0, 4])
  const d = await S.desk(db, deps, { now: NOW + 3600e3 })
  assert.equal(d.accounts[0].shown, 'connected'); assert.equal(d.accounts[0].isDefault, true); assert.equal(d.accounts[0].insights.shares, null)
  assert.deepEqual(d.report.without.map(w => [w.pid, w.missing]), [['1', []], ['3', []], ['5', []]])       // the rented one isn't missing an ad
  assert.equal(d.due, '')
})
test('a partial or a suddenly tiny read removes nothing and doesn\'t count as the daily sync', async () => {
  const db = fakeDb(), list = Array.from({ length: 8 }, (_, i) => I(`11111${i}`, `דירה ${i}, נשר 9`))
  await send(db, list, { complete: false })
  assert.equal((await S.desk(db, deps, { now: NOW })).due, 'scheduled')
  await send(db, list)
  const r = await send(db, list.slice(0, 2), {}, NOW + DAY)
  assert.deepEqual([r.run.complete, r.run.gone], [false, 0]); assert.match(r.run.note, /לא נחשבת מלאה/)
  assert.equal(ads(db).filter(l => l.status === 'gone').length, 0)
})
test('signed out, blocked or an unknown account: the failure is logged, the ads are left alone', async () => {
  const db = fakeDb()
  await send(db, [I('111111', 'דירה, נשר 9')])
  for (const [o, st] of [[{ checks: { ...CHECKS, marketplace: false } }, 'permission'], [{ blocked: true }, 'verify']]) {
    assert.equal((await send(db, [], { complete: true, ...o }, NOW + DAY)).ok, false)
    assert.equal((await S.desk(db, deps, { now: NOW + DAY })).accounts[0].shown, st)
  }
  await send(db, [], { account: { name: 'מישהו' } }, NOW + DAY)
  assert.equal([...db.rows.keys()].filter(k => k.startsWith('mka:')).length, 1)
  assert.equal(ads(db)[0].status, 'active')
})
test('the office ties an ad by hand, and the next sync keeps it', async () => {
  const db = fakeDb(), list = [I('444444', 'House 5 Beds'), I('555555', 'רכב')]
  await send(db, list)
  const row = t => ads(db).find(l => l.title === t), act = b => S.act(db, deps, { op: 'assign', account: '1000000001', ...b })
  await act({ key: row('House 5 Beds').key, pid: '1' }); await act({ key: row('רכב').key, kind: 'unassigned' })
  await send(db, list, {}, NOW + DAY)
  const d = await S.desk(db, deps, { now: NOW + DAY })
  assert.deepEqual(d.listings.map(l => [l.kind, l.pid]).sort(), [['property', '1'], ['unassigned', '']])
  assert.ok((await act({ key: row('רכב').key, pid: '99' })).error); assert.ok((await act({ key: 'nope', pid: '1' })).error)
})
test('pairing: once, ten minutes, only hashes stored; unreadable properties stop the sync before anything is written', async () => {
  const db = fakeDb(), code = async () => (await S.settings(db, { pair: true }, { now: NOW })).code
  const a = await code(); assert.equal(await S.pair(db, 'x', { now: NOW }), null); assert.equal(await S.pair(db, a, { now: NOW }), null)
  assert.equal(await S.pair(db, await code(), { now: NOW + 11 * 60e3 }), null)
  const token = await S.pair(db, await code(), { now: NOW })
  assert.equal(await S.agentOk(db, token), true); assert.equal(await S.agentOk(db, ''), false); assert.equal(JSON.stringify([...db.rows]).includes(token), false)
  await S.settings(db, { unpair: true }); assert.equal(await S.agentOk(db, token), false)
  await assert.rejects(S.agent(db, { properties: async () => null }, 'sync', { account: { id: '1000000001' }, checks: CHECKS, complete: true, listings: [I('111111', 'א')] }, { now: NOW }))
  assert.equal(ads(db).length, 0)
})
