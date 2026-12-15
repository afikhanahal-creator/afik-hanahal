// Clicks since an ad went up. Made-up data.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as S from './market-since.js'
import { reconcile } from './market-sync.js'

const at = d => Date.parse(`${d}T15:00:00Z`)
const ad = (o = {}) => ({ account: '1', key: 'a', pid: '7', title: 'מודעה', status: 'active', listedAt: '2026-12-10', days: {}, ...o })

test('a young ad: the total is since it went up, and what is new is the difference between two readings', () => {
  const s = S.since(ad({ days: { '2026-12-10': 2, '2026-12-11': 7, '2026-12-13': 10 } }), { now: at('2026-12-13') })
  assert.deepEqual([s.total, s.days, s.perDay, s.last.v], [10, 4, 2.5, 3])
  assert.deepEqual(s.bars.map(b => [b.from, b.to, b.v]), [['2026-12-10', '2026-12-10', 2], ['2026-12-10', '2026-12-11', 5], ['2026-12-11', '2026-12-13', 3]])
})
test('between 14 and 30 days the 30-day reading is used; past 30 there is no total, only the last days', () => {
  const l = ad({ listedAt: '2026-12-01', days: { '2026-12-05': 9, '2026-12-20': 4 }, hist: { '2026-12-20': { 7: [2, 0, 0], 14: [4, 0, 0], 30: [21, 1, 0] } } })
  assert.equal(S.since(l, { now: at('2026-12-20') }).total, 21)
  const old = S.since(ad({ listedAt: '2026-10-01', days: { '2026-12-20': 14 }, hist: { '2026-12-20': { 30: [60, 0, 0] } } }), { now: at('2026-12-20') })
  assert.deepEqual([old.total, old.recent, old.perDay], [null, { v: 60, days: 30 }, 2])
  // the 14-day number alone doesn't hold the life of a 20-day ad, so it isn't shown as its total
  assert.equal(S.since(ad({ listedAt: '2026-12-01', days: { '2026-12-05': 9, '2026-12-21': 4 } }), { now: at('2026-12-21') }).total, null)
})
test('a renewal starts a new count, with the rate of before next to it', () => {
  const l = ad({ starts: [{ day: '2026-12-01', kind: 'new' }, { day: '2026-12-08', kind: 'renew' }], listedAt: '2026-12-08', days: { '2026-12-07': 14, '2026-12-08': 15, '2026-12-10': 26 } })
  const s = S.since(l, { now: at('2026-12-10') })
  assert.deepEqual([s.kind, s.total, s.days, s.perDay, s.before.perDay], ['renew', 12, 3, 4, 2])
})
test('an old ad that was renewed: unknown for a week, then Facebook\'s 7 days are all after the renewal', () => {
  const base = { starts: [{ day: '2026-10-01', kind: 'new' }, { day: '2026-12-08', kind: 'renew' }], listedAt: '2026-12-08' }
  const soon = S.since(ad({ ...base, days: { '2026-12-10': 20 } }), { now: at('2026-12-10') })
  assert.deepEqual([soon.total, soon.recent, soon.knownOn], [null, null, '2026-12-15'])
  assert.deepEqual(S.since(ad({ ...base, hist: { '2026-12-16': { 7: [21, 0, 0], 14: [25, 0, 0] } } }), { now: at('2026-12-16') }).recent, { v: 21, days: 7 })
})
test('the sync notices a new date on the same ad, once', () => {
  const inc = d => ({ title: 'מודעה', post: '123456', listedAt: d, clicks: 3, status: 'active' })
  const a = reconcile({ incoming: [inc('2026-12-01')], account: '1', now: at('2026-12-02') }).next
  const b = reconcile({ stored: a, incoming: [inc('2026-12-09')], account: '1', now: at('2026-12-09') }).next
  assert.deepEqual(b[0].starts, [{ day: '2026-12-01', kind: 'new' }, { day: '2026-12-09', kind: 'renew' }])
  assert.equal(reconcile({ stored: b, incoming: [inc('2026-12-09')], account: '1', now: at('2026-12-10') }).next[0].starts.length, 2)
  assert.equal(S.addStart({ starts: b[0].starts }, '2026-12-10').length, 2)
})
test('a repost is compared with the ad it replaced; a number nobody read stays unknown, never 0', () => {
  const old = ad({ key: 'old', title: 'ישנה', status: 'gone', listedAt: '2026-11-01', hist: { '2026-12-10': { 7: [7, 0, 0] } }, replacedBy: { title: 'חדשה', day: '2026-12-10' } })
  const rows = S.sinceAll([old, ad({ key: 'new', title: 'חדשה', days: { '2026-12-12': 9 } }), ad({ key: 'x', title: 'אחרת' })], { now: at('2026-12-12') })
  assert.deepEqual([rows.length, rows[0].prevTitle, rows[0].s.perDay, rows[0].s.before.perDay], [2, 'ישנה', 3, 1])
  assert.deepEqual([rows[1].s.total, rows[1].advice], [null, 'none'])
})
test('weak and good are against our own ads, and not in the first days', () => {
  const mk = (key, v, listedAt = '2026-12-01') => ad({ key, title: key, listedAt, days: { '2026-12-10': v } })
  const by = Object.fromEntries(S.sinceAll([mk('a', 20), mk('b', 22), mk('c', 4), mk('d', 60), mk('e', 1, '2026-12-10')], { now: at('2026-12-10') }).map(r => [r.title, r.advice]))
  assert.deepEqual(by, { a: 'ok', b: 'ok', c: 'weak', d: 'good', e: 'early' })
})
