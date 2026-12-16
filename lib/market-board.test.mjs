// The numbers of a property over a period: what is summed, what is missing, and what is never shown as 0. All names are made up.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addPeriods, addChatDay, chatKey, chatsOf, adNumber, board, sortBoard, rate, clicksLine } from './market-board.js'
import { adTag, adRef } from './market-leads.js'
import { parseStats } from '../agent/market-agent.mjs'

const NOW = Date.parse('2026-12-20T10:00:00Z'), DAY = 864e5, iso = n => new Date(NOW - n * DAY).toISOString()
const AD = (key, o = {}) => ({ account: '1', key, post: key, title: `מודעה ${key}`, titles: [], pid: '7', kind: 'property', status: 'active', listedAt: '2026-12-01', clicks: 20, seenAt: iso(0), firstSeen: iso(9), days: {}, ...o })
const P = [{ id: 7, street: 'נשר 9', status: 'בשיווק' }, { id: 8, street: 'אור ים', status: 'בשיווק' }, { id: 9, street: 'קציר 16', status: 'נמכר' }]
const read = (rows, list, t = NOW) => addPeriods(rows, list, t)
const row = (o, pid = '7') => board({ properties: P, now: NOW, ...o }).find(r => r.pid === pid)

test('statistics go to the ad they were read from; two ads with one title and no id get nothing', () => {
  const rows = [AD('111111'), AD('222222', { post: '', title: 'זהה' }), AD('333333', { post: '', title: 'זהה' })]
  const list = parseStats('111111\tמודעה\t7\t12\t0\t\n\tזהה\t7\t5\t1\t1\n111111\tמודעה\t9\t12\t0\t0\n111111\tx\t30\t\t\t\nשורה שבורה')
  const r = read(rows, list)
  assert.deepEqual([list.length, r.used, r.skipped], [4, 1, 3])
  assert.deepEqual(adNumber(r.rows[0], 'clicks', 7), { v: 12, at: iso(0) }); assert.equal(adNumber(r.rows[0], 'saves', 7).v, 0)
  assert.equal(adNumber(r.rows[0], 'shares', 7), null)             // it wasn't there: not 0
  assert.deepEqual(r.rows[0].hist['2026-12-20'], { 7: [12, 0, null] })
  assert.equal(adNumber(r.rows[1], 'clicks', 7), null); assert.equal(adNumber(r.rows[1], 'clicks', 14).v, 20)   // the list's own number is the 14-day one
})
test('a sum over ads says how many were read, and how old the oldest reading is', () => {
  const rows = read([AD('111111'), AD('222222')], [{ post: '111111', days: 7, clicks: 12, saves: 1, shares: 0 }], NOW - 3 * DAY).rows
  const c = row({ listings: rows }).m.clicks
  assert.deepEqual([c.v, c.got, c.of, c.stale], [12, 1, 2, true])
  assert.equal(row({ listings: rows }).rates.clickToSave.part, 1)
  assert.equal(row({ listings: [AD('111111')] }).m.saves.v, null)
  assert.equal(row({ listings: [AD('111111', { status: 'sold' })] }).m.clicks.v, null)
  assert.deepEqual(board({ properties: P, listings: [], now: NOW }).map(r => [r.pid, r.m.clicks.v, r.m.leads.v]), [['7', null, null], ['8', null, null]])
})
test('new chats need a reading from the start of the period; titles are kept only as a hash', () => {
  const ads = [AD('111111', { title: 'דירה חדשה', titles: ['דירה ישנה'] })]
  let d = addChatDay({}, [{ title: 'דירה ישנה', n: 3 }, { title: 'רכב', n: 9 }], NOW - 7 * DAY)
  assert.equal(chatsOf(ads, d, 7).fresh, null)
  d = addChatDay(d, [{ title: 'דירה ישנה', n: 4 }, { title: 'דירה חדשה', n: 2 }, { title: 'רכב', n: 12 }], NOW)
  assert.deepEqual(chatsOf(ads, d, 7), { total: 6, fresh: 3, since: '2026-12-13', day: '2026-12-20' })
  assert.equal(chatsOf(ads, d, 30).fresh, null); assert.equal(chatsOf(ads, null, 7).total, null)
  assert.ok(!JSON.stringify(d).includes('דירה') && d['2026-12-20'][chatKey('רכב')] === 12)
})
test('leads are counted by the day they came in; with no link in use they are unknown, not zero', () => {
  const A = AD('111111'), L = (id, days, crm) => ({ id, created_at: iso(days), crm_data: crm }), mark = { marketAd: { ref: adRef(A) } }
  assert.equal(row({ listings: [A], leads: [], clicks: {} }).m.leads.v, null)
  assert.equal(row({ listings: [{ ...A, linkedAt: iso(5) }], leads: [], clicks: {} }).m.leads.v, 0)
  const leads = [L(1, 2, { ...mark, leadStatus: 'won' }), L(2, 10, mark), L(3, 1, {})], clicks = { [adTag(A)]: { total: 9, days: { '2026-12-19': 4, '2026-12-01': 5 } } }
  const r = row({ listings: [A], leads, clicks })
  assert.deepEqual([r.m.leads.v, r.m.qualified.v, r.m.linkClicks.v, r.rates.leadToGood.pct, r.rates.linkToLead.part], [1, 1, 4, 100, 0])
  assert.equal(row({ listings: [A], leads, clicks, days: 30 }).m.leads.v, 2)
  assert.equal(row({ listings: [A], leads: null, clicks: null }).m.linkClicks.v, null)
})
test('rates keep both numbers; missing numbers sort last both ways; a half-read day is not a point on the line', () => {
  assert.deepEqual([rate(1, 4), rate(1, 0), rate(null, 4), rate(5, 4)], [{ part: 1, whole: 4, pct: 25 }, null, null, null])
  const rows = [null, 3, 8].map((v, i) => ({ pid: i, open: i, m: { clicks: { v } } }))
  assert.deepEqual([sortBoard(rows, 'clicks', -1).map(r => r.pid), sortBoard(rows, 'clicks', 1).map(r => r.pid)], [[2, 1, 0], [1, 2, 0]])
  const a = AD('111111', { days: { '2026-12-18': 5, '2026-12-19': 6 } }), b = AD('222222', { days: { '2026-12-19': 2 } })
  assert.deepEqual(clicksLine([a, b]).map(p => [p.day, p.v]), [['2026-12-19', 8]])
})
