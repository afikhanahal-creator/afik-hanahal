import test from 'node:test'
import assert from 'node:assert/strict'
import { lineup, upcoming, personalItems, ledger, daysAhead, delayWhy, moments, freeMoments } from './market-lineup.js'
const P = (id, x = {}) => ({ id, street: id, images: [`https://x/${id}.jpg`], onMarket: true, ...x })
const L = (key, pid, x = {}) => ({ account: 'a', key, pid, status: 'active', listedAt: '2026-12-10', ...x })
const card = (p, l, state = l ? 'live' : 'none') => ({ p, l, state })
const q = (kind, pid, pos, x = {}) => ({ pos, at: `2026-12-2${pos}T08:00:00Z`, running: false, job: { id: `${kind}${pos}`, kind, pid, ref: '', status: 'waiting', ...x } })

test('lineup: one row per property, what goes up next first, then decisions, then no ad, then the oldest ad', () => {
  const [a, b, c, d, e] = ['a', 'b', 'c', 'd', 'e'].map(k => P(k))
  const rows = lineup({
    cards: [card(a, L('1', 'a', { listedAt: '2026-12-01' })), card(b, null), card(c, L('2', 'c')), card(c, L('3', 'c', { listedAt: '2026-12-18' })), card(d, L('4', 'd', { listedAt: '2026-11-01' })), card(e, L('5', 'e'))],
    order: [q('price', 'c', 1), q('repost', 'c', 2)], jobs: [{ pid: 'e', status: 'approval', kind: 'repost' }],
  })
  assert.deepEqual(rows.map(r => r.id), ['c', 'e', 'b', 'd', 'a'])
  const r = rows[0]
  // a price update isn't "going up": it is counted apart; two open ads are one row, dated by the newest
  assert.equal(r.next.job.kind, 'repost'); assert.equal(r.other, 1); assert.equal(r.ads, 2); assert.equal(r.up, '2026-12-18'); assert.equal(r.onAir, true)
  assert.equal(rows[2].state, 'none'); assert.equal(rows[2].onAir, false)
})
test('lineup: a running ad wins over a blocked one of the same property; a stopped request is not "next"', () => {
  const p = P('a')
  const [r] = lineup({ cards: [card(p, L('1', 'a', { listedAt: '2026-12-20' }), 'rejected'), card(p, L('2', 'a'), 'live')], order: [q('repost', 'a', 1, { status: 'approval' })], jobs: [] })
  assert.equal(r.state, 'live'); assert.equal(r.up, '2026-12-10'); assert.equal(r.next, null)
})
test('upcoming: only what goes up, in order, with the photo it goes up with', () => {
  const list = upcoming({ order: [q('repost', 'a', 1, { pack: { photos: ['https://x/new.jpg', 'https://x/2.jpg'] } }), q('edit', 'a', 2), q('renew', '', 3, { ref: 'a:9' })], properties: [P('a')], listings: [L('9', '', { thumb: 'https://x/t.jpg' })] })
  assert.deepEqual(list.map(x => [x.job.kind, x.photo, x.photos]), [['repost', 'https://x/new.jpg', 2], ['renew', 'https://x/t.jpg', 1]])
})
test('personalItems: running first, sold apart, real estate never', () => {
  const s = personalItems({ listings: [L('1', '', { kind: 'personal', status: 'sold' }), L('2', '', { kind: 'personal', status: 'pending', listedAt: '2026-12-22' }), L('3', '', { kind: 'personal' }), L('4', 'a'), L('5', '', { kind: 'personal', status: 'gone' })], order: [q('renew', '', 1, { ref: 'a:3' })] })
  assert.deepEqual([s.open.map(x => x.l.key), s.closed.map(x => x.l.key)], [['3', '2'], ['1']])
  assert.equal(s.open[0].next.pos, 1)
})

// ── the ledger: one row per ad, one answer to "when does it go up again" ──
const NOW = Date.parse('2026-12-30T07:00:00Z')
const C = (p, l, x = {}) => ({ id: l ? `a:${l.key}` : `p${p.id}`, p, l, ref: l ? `a:${l.key}` : '', state: l ? 'live' : 'none', i: l ? 1 : 0, ...x })
test('ledger: an ad the autopilot gave a day is never "not scheduled"', () => {
  const p = P('a'), [r] = ledger({ cards: [C(p, L('1', 'a'))], pilot: [{ pid: 'a', ref: 'a:1', kind: 'renew', day: '2027-01-04', why: '', job: '' }] })
  assert.equal(r.next.type, 'pilot'); assert.equal(r.next.day, '2027-01-04'); assert.equal(r.group, 'next'); assert.equal(r.live, true)
  const [s] = ledger({ cards: [C(p, L('1', 'a'))], pilot: [{ pid: 'a', ref: 'a:1', kind: 'renew', day: '', why: 'המחיר שונה', job: '' }] })
  assert.equal(s.next.type, 'none'); assert.equal(s.next.skip, 'המחיר שונה'); assert.equal(s.group, 'live')
})
test('ledger: groups and their order, soonest first, then the ad that went up longest ago', () => {
  const j = (id, kind, x = {}) => ({ id, kind, status: 'waiting', ...x }), J1 = j('j1', 'repost', { pid: 'b' }), J2 = j('j2', 'renew', { pid: 'c' }), A = j('j3', 'publish', { status: 'approval', pid: 'd' })
  const rows = ledger({
    cards: [C(P('a'), L('1', 'a', { listedAt: '2026-12-20' })), C(P('b'), L('2', 'b'), { own: J1 }), C(P('c'), L('3', 'c'), { own: J2 }), C(P('d'), null, { own: A }), C(P('e'), null), C(P('f'), L('6', 'f', { listedAt: '2026-11-01' })), C(P('g', { onMarket: false }), L('7', 'g')), C(P('h'), L('8', 'h'))],
    order: [{ pos: 1, at: '2026-12-31T08:00:00Z', job: J1 }, { pos: 2, at: '2027-01-02T08:00:00Z', job: J2 }], pilot: [{ pid: 'h', ref: 'a:8', kind: 'renew', day: '2027-01-01' }],
  })
  assert.deepEqual(rows.map(r => `${r.group}:${r.c.p.id}`), ['care:g', 'care:d', 'next:b', 'next:h', 'next:c', 'live:f', 'live:a', 'off:e'])
})
test('ledger: a request whose ad was replaced still shows on the property; a price update is not "going up"', () => {
  const J = { id: 'j', kind: 'renew', pid: 'a', ref: 'a:old', status: 'waiting' }, [r] = ledger({ cards: [C(P('a'), L('1', 'a'))], order: [{ pos: 1, at: '2026-12-31T08:00:00Z', job: J }] })
  assert.equal(r.next.type, 'job'); assert.equal(r.next.goesUp, true)
  const K = { id: 'k', kind: 'price', pid: 'a', ref: 'a:1', status: 'waiting' }, [s] = ledger({ cards: [C(P('a'), L('1', 'a'), { own: K })], order: [{ pos: 1, at: '2026-12-31T08:00:00Z', job: K }] })
  assert.equal(s.next.goesUp, false)
})
test('daysAhead: the queue and the autopilot on their Israel days, with the places taken', () => {
  const r = daysAhead({ now: NOW, usedToday: 1, properties: [P('a'), P('b')], order: [q('repost', 'a', 1, {}), { pos: 2, at: '2026-12-31T22:30:00Z', job: { id: 'x', kind: 'renew', pid: 'b', ref: '', status: 'waiting' } }, { pos: 3, at: '2027-02-01T08:00:00Z', job: { id: 'y', kind: 'renew', pid: 'b', ref: '', status: 'waiting' } }].map((x, i) => (i ? x : { ...x, at: '2026-12-30T09:00:00Z' })), pilot: [{ pid: 'b', ref: '', kind: 'renew', day: '2027-01-02' }, { pid: 'a', ref: '', day: '2027-01-02', why: 'לא' }] })
  assert.deepEqual(r.days.map(d => d.items.length), [1, 0, 1, 1, 0, 0, 0])   // 22:30 UTC on the 31st is already the 1st in Israel
  assert.equal(r.days[0].used, 2); assert.equal(r.later, 1)
})
test('delayWhy: only for a time a person chose, and only a reason that is true', () => {
  const job = (due, x = {}) => ({ id: 'j', kind: 'repost', createdAt: '2026-12-30T03:00:00Z', due, ...x }), o = { now: NOW, cap: 3 }
  // asked "now" at 05:00 in the morning: nobody chose 05:00, so nothing to explain (the screen used to blame the day's cap)
  assert.equal(delayWhy({ at: '2026-12-30T06:00:00Z', job: job('2026-12-30T03:00:00Z') }, o), '')
  assert.equal(delayWhy({ at: '2026-12-30T15:10:00Z', job: job('2026-12-30T15:00:00Z') }, o), '')
  assert.match(delayWhy({ at: '2026-12-31T06:00:00Z', job: job('2026-12-30T15:00:00Z') }, { ...o, usedToday: 3 }), /מכסה/)
  assert.match(delayWhy({ at: '2026-12-31T06:00:00Z', job: job('2026-12-30T21:00:00Z') }, o), /מחשב המשרד/)
  assert.match(delayWhy({ at: '2026-12-30T16:00:00Z', job: job('2026-12-30T15:00:00Z', { kind: 'renew' }) }, o), /שעה בין/)
  // 10:00 → 13:15: uploads go up only in the three visits, and that is the reason to give
  assert.match(delayWhy({ at: '2026-12-30T11:15:00Z', job: job('2026-12-30T08:00:00Z') }, o), /עולות רק ב-09:15/)
  assert.match(delayWhy({ at: '2026-12-30T15:15:00Z', job: job('2026-12-30T08:00:00Z') }, o), /לפניה בתור/)
  // the autopilot's own turn and a request the system put back: nobody asked for 05:18 (the screen said "you asked for today, 05:18")
  assert.equal(delayWhy({ at: '2027-01-01T07:15:00Z', job: job('2026-12-30T06:00:00Z', { pilot: true, createdAt: '2026-12-29T15:00:00Z' }) }, o), '')
  assert.equal(delayWhy({ at: '2027-01-01T07:15:00Z', job: job('2026-12-30T03:18:00Z', { settledAt: '2026-12-30T03:18:00Z', createdAt: '2026-12-27T15:00:00Z' }) }, o), '')
})
test('moments: three a day, a taken one says by whom, the autopilot takes the free ones, a past or full one is closed', () => {
  const day = (k, items = [], used = items.length) => ({ day: k, items, used, cap: 3 }), job = at => ({ type: 'job', at, job: { id: at } }), plan = { type: 'pilot', day: '2026-12-31' }
  const a = moments(day('2026-12-31', [job('2026-12-31T07:15:00Z'), plan]), { now: NOW })
  assert.deepEqual(a.map(m => [m.items.length, m.free]), [[1, false], [1, false], [0, true]])
  assert.deepEqual(moments(day('2026-12-30'), { now: Date.parse('2026-12-30T12:00:00Z') }).map(m => [m.past, m.free]), [[true, false], [true, false], [false, true]])   // 14:00 in Israel
  assert.deepEqual(moments(day('2026-12-31', [], 3), { now: NOW }).map(m => m.free), [false, false, false])
  assert.deepEqual(freeMoments([day('2026-12-31', [job('2026-12-31T07:15:00Z')]), day('2027-01-01')], { now: NOW }).slice(0, 3).map(m => `${m.day} ${m.due}`), ['2026-12-31 13:00', '2026-12-31 17:00', '2027-01-01 09:00'])
})

test('two open ads of one property stand together in their group', () => {
  const c = (id, pid, i, of, up) => ({ id, ref: id, i, of, state: 'live', l: { key: id, listedAt: up }, p: { id: pid, onMarket: true } })
  const rows = ledger({ cards: [c('a1', 1, 1, 2, '2026-12-01'), c('b', 2, 1, 1, '2026-12-05'), c('a2', 1, 2, 2, '2026-12-20')] })
  assert.deepEqual(rows.map(r => r.id), ['a1', 'a2', 'b'])
})

test('an upload that waits for a deletion a person must decide on says so, and has no time', () => {
  const p = P('h'), rm = { id: 'rm', kind: 'remove', pid: 'h', status: 'approval', outcome: 'not-found' }, up = { ...q('repost', 'h', 1), at: null }; up.job.after = ['rm']
  const r = ledger({ cards: [{ id: 'c', i: 1, of: 1, ref: 'a:1', p, l: L('1', 'h'), state: 'live', own: up.job }], order: [up], jobs: [rm, up.job] })[0]
  assert.equal(r.next.type, 'job'); assert.equal(r.next.held.id, 'rm'); assert.equal(r.next.at, null); assert.equal(r.group, 'care')
})
