import test from 'node:test'
import assert from 'node:assert/strict'
import { lineup, upcoming, personalItems } from './market-lineup.js'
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
