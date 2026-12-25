import { test } from 'node:test'
import { generateKeyPairSync } from 'node:crypto'
import assert from 'node:assert/strict'
import { summarize, gscRanges, gscReport, LAND_RE, extras, pickSites, apiOffLink } from './gsc.js'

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

test('the property of the site is picked from the account, the domain property first', () => {
  assert.deepEqual(pickSites([{ siteUrl: 'https://www.afikhanahal.co.il/', permissionLevel: 'siteOwner' }, { siteUrl: 'https://other.co.il/', permissionLevel: 'siteOwner' }, { siteUrl: 'sc-domain:afikhanahal.co.il', permissionLevel: 'siteOwner' }]), ['sc-domain:afikhanahal.co.il', 'https://www.afikhanahal.co.il/'])
  assert.deepEqual(pickSites([{ siteUrl: 'sc-domain:afikhanahal.co.il', permissionLevel: 'siteUnverifiedUser' }]), [])
})

test('AI data: shown only when it differs from the whole site; a failed report is null, never 0', () => {
  const days = [{ keys: ['2026-12-01'], clicks: 5, impressions: 100 }]
  assert.equal(extras({ days, aiDays: days }).ai, null)
  assert.equal(extras({ days, aiDays: null }).ai, null)
  const x = extras({ days, aiDays: [{ keys: ['2026-12-01'], clicks: 1, impressions: 20 }], aiPages: null, qp: [{ keys: ['a', '/1'], clicks: 1, impressions: 30 }, { keys: ['a', '/2'], clicks: 0, impressions: 12 }, { keys: ['b', '/2'], impressions: 3 }] })
  assert.deepEqual([x.ai.clicks, x.ai.impressions, x.ai.pages], [1, 20, null])
  assert.equal(x.devices, null)
  assert.deepEqual(x.split.map(s => [s.key, s.pages.length]), [['a', 2]])
  assert.equal(x.pageOf.a, '/1')
})

test('the connected account is used first; API off, expired and no property are said in words', async () => {
  const calls = []
  const impl = answers => async (url, o = {}) => { calls.push([url, o.body && JSON.parse(o.body), o.headers.Authorization]); const r = answers(url, o); return { status: r[0], ok: r[0] === 200, json: async () => r[1] } }
  const connect = async () => ({ token: 'T', email: 'x@y' })
  const ok = await gscReport({ env: {}, connect, fetchImpl: impl(url => (/\/sites$/.test(url) ? [200, { siteEntry: [{ siteUrl: 'sc-domain:afikhanahal.co.il', permissionLevel: 'siteOwner' }] }] : [200, { rows: [] }])) })
  assert.equal(ok.site, 'sc-domain:afikhanahal.co.il'); assert.equal(ok.via, 'account')
  assert.ok(calls.every(c => c[2] === 'Bearer T') && calls.some(c => c[1]?.scope === 'GENERATIVE_AI'))
  assert.equal((await gscReport({ env: {}, connect, fetchImpl: impl(() => [200, { siteEntry: [] }]) })).setup.why, 'no_site')
  assert.equal((await gscReport({ env: {}, connect: async () => ({ expired: true, email: 'x@y' }), fetchImpl: impl(() => [500, {}]) })).setup.why, 'expired')
  const off = await gscReport({ env: {}, connect, fetchImpl: impl(() => [403, { error: { message: 'Google Search Console API has not been used in project 123456789 before or it is disabled.' } }]) })
  assert.equal(off.setup.why, 'api_off'); assert.match(off.setup.link, /searchconsole\.googleapis\.com\?project=123456789/)
  assert.equal(apiOffLink(403, { error: { message: 'User does not have sufficient permission' } }), '')
})

test('nobody logged in: a service account whose API is off still says "connect", never "the account was approved"', async () => {
  const off = async url => (/oauth2/.test(url) ? { status: 200, ok: true, json: async () => ({ access_token: 'S', expires_in: 3600 }) } : { status: 403, ok: false, json: async () => ({ error: { message: 'Google Search Console API has not been used in project 5 before or it is disabled.' } }) })
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } })
  const env = { GA4_CLIENT_EMAIL: 's@p.iam.gserviceaccount.com', GA4_PRIVATE_KEY: privateKey }
  const r = await gscReport({ env, connect: async () => null, fetchImpl: off })
  assert.deepEqual([r.setup.why, r.setup.connected, r.setup.serviceApiOff, r.setup.link], ['no_access', false, true, undefined])
  const failed = await gscReport({ env, connect: async () => { throw new Error('Google 500') }, fetchImpl: off })
  assert.deepEqual([failed.setup.why, failed.setup.detail], ['login_error', 'Google 500'])
})
