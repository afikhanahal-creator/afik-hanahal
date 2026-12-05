import { test } from 'node:test'
import assert from 'node:assert/strict'
import { summarize, gscRanges, gscReport, LAND_RE } from './gsc.js'

test('ranges: the last N full days ending two days ago, and the same length before', () => {
  const r = gscRanges(28, new Date('2026-12-05T10:00:00Z'))
  assert.deepEqual(r.cur, { startDate: '2026-11-06', endDate: '2026-12-03' })
  assert.deepEqual(r.prev, { startDate: '2026-10-09', endDate: '2026-11-05' })
})

test('summarize: totals weighted by impressions, land queries, near page one, low CTR, the previous position', () => {
  const s = summarize({
    days: [{ keys: ['2026-11-01'], clicks: 2, impressions: 100, position: 10 }, { keys: ['2026-11-02'], clicks: 0, impressions: 300, position: 20 }],
    queries: [
      { keys: ['מגרשים למכירה בהוד השרון'], clicks: 1, impressions: 80, ctr: 0.0125, position: 11.4 },
      { keys: ['אפיק הנחל'], clicks: 30, impressions: 60, ctr: 0.5, position: 1.2 },
      { keys: ['קרקע חקלאית למכירה'], clicks: 0, impressions: 200, ctr: 0, position: 5 },
    ],
  }, { queries: [{ keys: ['אפיק הנחל'], clicks: 20, position: 1.5 }] })
  assert.deepEqual(s.totals, { clicks: 2, impressions: 400, ctr: 0.5, position: 17.5 })
  assert.deepEqual(s.land.map(q => q.key), ['מגרשים למכירה בהוד השרון', 'קרקע חקלאית למכירה'])
  assert.deepEqual(s.nearTop.map(q => q.key), ['מגרשים למכירה בהוד השרון'])
  assert.deepEqual(s.lowCtr.map(q => q.key), ['קרקע חקלאית למכירה'])
  assert.equal(s.queries[1].prevPosition, 1.5)
  assert.ok(LAND_RE.test('buy a plot in Israel') && !LAND_RE.test('דירה למכירה'))
})

test('no credentials → the setup steps, never a number', async () => {
  const r = await gscReport({ env: {}, fetchImpl: () => { throw new Error('no call expected') } })
  assert.equal(r.setup.why, 'no_credentials')
})
