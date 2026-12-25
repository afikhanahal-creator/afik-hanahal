import { test } from 'node:test'
import assert from 'node:assert/strict'
import { JOBS, aiSummary, attention, dayStart, jobStates, supabaseSummary } from './ops.js'
import { opsReport } from './ops-server.js'

const NOW = Date.parse('2026-12-25T12:00:00Z'), ago = h => new Date(NOW - h * 3600e3).toISOString()

test('a job is late only past its own limit; never recorded, failed and unreadable are three different things', () => {
  const by = Object.fromEntries(jobStates({ tick: { at: ago(13) }, daily: { at: ago(20) }, seo: { at: ago(1), ok: false }, wa: null, panel: { at: ago(900) } }, NOW).map(j => [j.id, j.state]))
  assert.deepEqual([by.tick, by.daily, by.seo, by.wa, by.panel, by.assets], ['late', 'ok', 'bad', 'unknown', 'ok', 'none'])
  assert.ok(JOBS.every(j => j.he && j.en && j.about && j.en_about))
})

test('the day starts at midnight in Israel, in winter and in summer', () => {
  assert.equal(dayStart(NOW), '2026-12-24T22:00:00.000Z')
  assert.equal(dayStart(NOW, 1), '2026-12-23T22:00:00.000Z')
  assert.equal(dayStart(Date.parse('2026-07-10T21:30:00Z')), '2026-07-10T21:00:00.000Z')
})

test('AI cost: 14 days with the empty ones, features by cost; an unreadable report is null', () => {
  const s = aiSummary({ budget: { autoUsd: 1, totalUsd: 4 }, days: [{ day: '2026-12-25', usd: 0.5, auto: 0.2, calls: 3, features: { marketing: { usd: 0.3, calls: 1 }, 'wa-intel': { usd: 0.2, calls: 2, auto: true } } }] }, NOW)
  assert.equal(s.days.length, 14); assert.equal(s.today.usd, 0.5); assert.equal(s.days[0].usd, 0)
  assert.deepEqual(s.features.map(f => f.id), ['marketing', 'wa-intel'])
  assert.equal(aiSummary({ error: 'x' }), null)
})

test('attention: urgent first, and silence when all is well', () => {
  const ok = { jobs: jobStates({}, NOW), ai: { today: { usd: 0, auto: 0 }, budget: { autoUsd: 1, totalUsd: 4 } }, supabase: supabaseSummary({ db_bytes: 3e7, storage_bytes: 3e8 }), activity: { failed: { today: 0 } }, quota: { exceeded: false }, seo: { p0: 0 } }
  assert.deepEqual(attention(ok), [])
  const a = attention({ ...ok, activity: { failed: { today: 2 } }, supabase: supabaseSummary({ db_bytes: 3e7, storage_bytes: 8e8 }), quota: { exceeded: true } })
  assert.deepEqual(a.map(x => x.level), ['bad', 'warn', 'warn'])
  assert.ok(a.every(x => x.he && x.en && !/[א-ת]/.test(x.en)))
})

test('the report: a read that fails is null, never 0', async () => {
  const chain = result => new Proxy({}, { get: (_, k) => (k === 'then' ? (ok, no) => Promise.resolve(result).then(ok, no) : () => chain(result)) })
  const r = await opsReport({ from: t => chain(t === 'contacts' ? { count: 7, error: null } : { data: null, count: null, error: { message: 'down' } }), rpc: () => chain({ data: null, error: { message: 'down' } }) }, { now: NOW, fresh: true })
  assert.equal(r.activity.leads.today, 7)
  assert.equal(r.activity.waIn.today, null)
  assert.equal(r.activity.bookings.today, null)
  assert.equal(r.supabase, null)
  assert.equal(r.jobs.find(j => j.id === 'tick').state, 'unknown')
})
