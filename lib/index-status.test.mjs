import { test } from 'node:test'
import assert from 'node:assert/strict'
import { groupOf, worth, dueUrls, indexView, inspectLink, runIndexCheck, SITEMAP, missingLines, isMoved } from './index-status.js'

const S = 'https://www.afikhanahal.co.il'
test('Google\'s answers → our groups', () => {
  assert.equal(groupOf({ verdict: 'PASS', coverageState: 'Submitted and indexed' }), 'in')
  assert.equal(groupOf({ verdict: 'NEUTRAL', coverageState: 'URL is unknown to Google' }), 'unknown')
  assert.equal(groupOf({ verdict: 'NEUTRAL', coverageState: 'Discovered - currently not indexed' }), 'discovered')
  assert.equal(groupOf({ verdict: 'NEUTRAL', coverageState: 'Crawled - currently not indexed' }), 'crawled')
  assert.equal(groupOf({ verdict: 'NEUTRAL', coverageState: 'Alternate page with proper canonical tag' }), 'duplicate')
  assert.equal(groupOf({ verdict: 'FAIL', indexingState: 'BLOCKED_BY_META_TAG' }), 'blocked')
  assert.equal(groupOf({ verdict: 'FAIL', coverageState: 'x', pageFetchState: 'SOFT_404' }), 'error')
  assert.equal(groupOf({ verdict: 'NEUTRAL', coverageState: 'Something new' }), 'other')
})
test('the money pages come first, Hebrew before English', () => {
  const order = [`${S}/glossary/taba/`, `${S}/en/services/land-for-sale/`, `${S}/services/land-for-sale/`, `${S}/`, `${S}/areas/netanya/`].sort((a, b) => worth(a) - worth(b))
  assert.deepEqual(order.map(u => u.replace(S, '')), ['/', '/services/land-for-sale/', '/areas/netanya/', '/en/services/land-for-sale/', '/glossary/taba/'])
})
test('never checked first, then what is missing from the index, then a slow re-check', () => {
  const now = Date.parse('2026-12-27T10:00:00Z'), ago = d => new Date(now - d * 864e5).toISOString()
  assert.deepEqual(dueUrls(['a', 'b', 'c', 'd', 'e'], { a: { g: 'in', at: ago(20) }, b: { g: 'unknown', at: ago(3) }, c: { g: 'in', at: ago(5) }, d: { g: 'crawled', at: ago(1) } }, now), ['e', 'b', 'a'])
})
test('an unchecked page is never counted as missing', () => {
  const v = indexView([`${S}/`, `${S}/about/`], { urls: { [`${S}/`]: { g: 'in' } } })
  assert.deepEqual([v.counts.total, v.counts.checked, v.counts.in, v.rows[1].g], [2, 1, 1, null])
  assert.match(inspectLink(`${S}/about/`), /resource_id=sc-domain%3Aafikhanahal\.co\.il&id=https%3A%2F%2Fwww/)
})
const fake = (over = {}) => { const calls = []; const f = async (url, o = {}) => { calls.push([o.method, url]); const r = over(url, o); return { status: r[0], json: async () => r[1] } }; return { f, calls } }
test('a run: the sitemap handed over, every page asked, one that left the site dropped', async () => {
  const { f, calls } = fake((url, o) => /\/sites$/.test(url) ? [200, { siteEntry: [{ siteUrl: 'sc-domain:afikhanahal.co.il', permissionLevel: 'siteOwner' }] }] : o.method === 'PUT' ? [204, {}] : [200, { inspectionResult: { indexStatusResult: { verdict: /about/.test(o.body) ? 'NEUTRAL' : 'PASS', coverageState: /about/.test(o.body) ? 'URL is unknown to Google' : 'Submitted and indexed' } } }])
  const r = await runIndexCheck({ urls: [`${S}/`, `${S}/about/`], state: { urls: { [`${S}/old/`]: { g: 'in', at: '2026-01-01' } } }, connect: async () => ({ token: 'T' }), fetchImpl: f })
  assert.deepEqual([r.checked, r.left, r.state.sitemap.ok, Object.keys(r.state.urls).length, r.state.urls[`${S}/about/`].g], [2, 0, true, 2, 'unknown'])
  assert.ok(calls.some(c => c[0] === 'PUT' && c[1].endsWith(encodeURIComponent(SITEMAP))))
})
test('the day\'s quota stops the run and keeps what was read; no login = the setup reason', async () => {
  let n = 0
  const { f } = fake((url, o) => /\/sites$/.test(url) ? [200, { siteEntry: [{ siteUrl: `${S}/`, permissionLevel: 'siteFullUser' }] }] : o.method === 'PUT' ? [403, { error: { message: 'scope' } }] : ++n > 1 ? [429, { error: { message: 'Quota' } }] : [200, { inspectionResult: { indexStatusResult: { verdict: 'PASS' } } }])
  const r = await runIndexCheck({ urls: ['a', 'b', 'c'], connect: async () => ({ token: 'T' }), fetchImpl: f })
  assert.deepEqual([r.checked, r.left, r.stop, r.state.sitemap.ok], [1, 2, 'Quota', false])
  assert.equal((await runIndexCheck({ urls: ['a'], connect: async () => null })).setup.why, 'no_access')
})

test('missingLines: only what is out of the index, by group, with the address Google chose instead', () => {
  const S = 'https://www.afikhanahal.co.il'
  const v = indexView([`${S}/`, `${S}/en/`, `${S}/areas/netanya/`], { urls: { [`${S}/`]: { g: 'in', c: 'Submitted and indexed' }, [`${S}/en/`]: { g: 'duplicate', c: 'Duplicate', canon: `${S}/`, crawl: '2026-12-20T01:00:00Z' } } })
  assert.deepEqual(missingLines(v), ['duplicate (1)', '  /en/ · Duplicate → / · crawled 2026-12-20'])
})
test('the same page on the bare domain is "moved", another page is a duplicate', () => {
  assert.equal(isMoved(`${S}/faq/`, 'https://afikhanahal.co.il/faq/'), true); assert.equal(isMoved(`${S}/faq/`, `${S}/questions/`), false); assert.equal(isMoved(`${S}/faq/`, ''), false)
  const v = indexView([`${S}/faq/`], { urls: { [`${S}/faq/`]: { g: 'duplicate', c: 'Alternate page with proper canonical tag', canon: 'https://afikhanahal.co.il/faq/' } } })
  assert.equal(v.rows[0].g, 'moved'); assert.equal(v.counts.moved, 1); assert.equal(v.counts.duplicate, undefined)
})
