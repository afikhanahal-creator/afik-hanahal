// Google Search Console — the Search Analytics API, read only (scope webmasters.readonly), with the same service account the
// GA4 dashboard uses (lib/ga4.js ga4Credentials: GA4_SERVICE_ACCOUNT_JSON / GA4_CLIENT_EMAIL + GA4_PRIVATE_KEY). Access is
// given in Search Console itself: the property → Settings → Users and permissions → Add user → the service account's email,
// "Restricted" (read) is enough. The property is GSC_SITE (Vercel), else app_settings 'gsc_site', else the domain property
// sc-domain:afikhanahal.co.il, then the URL-prefix property https://www.afikhanahal.co.il/ (the first one that answers wins).
// `summarize()` is pure and tested (gsc.test.mjs); nothing here invents a number — no access = { setup } with the steps.
import { ga4Credentials, signJwt } from './ga4.js'

const SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly'
const API = 'https://www.googleapis.com/webmasters/v3'
export const GSC_CANDIDATES = ['sc-domain:afikhanahal.co.il', 'https://www.afikhanahal.co.il/', 'https://afikhanahal.co.il/']
let tok = { t: '', exp: 0 }

async function token(cred, fetchImpl) {
  if (tok.t && Date.now() < tok.exp - 60000) return tok.t
  const r = await fetchImpl('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: signJwt(cred.email, cred.key, Math.floor(Date.now() / 1000), SCOPE) }),
    signal: AbortSignal.timeout(10000),
  })
  const d = await r.json().catch(() => ({}))
  if (!r.ok || !d.access_token) { const e = new Error(`Google auth ${r.status}: ${d.error_description || d.error || 'no token'}`); e.kind = 'auth'; throw e }
  tok = { t: d.access_token, exp: Date.now() + (Number(d.expires_in) || 3600) * 1000 }
  return tok.t
}

const day = (d) => d.toISOString().slice(0, 10)
/** The last `days` full days (Search Console lags ~2 days) and the same length before them */
export function gscRanges(days = 28, now = new Date()) {
  const end = new Date(now.getTime() - 2 * 864e5), start = new Date(end.getTime() - (days - 1) * 864e5)
  const pEnd = new Date(start.getTime() - 864e5), pStart = new Date(pEnd.getTime() - (days - 1) * 864e5)
  return { cur: { startDate: day(start), endDate: day(end) }, prev: { startDate: day(pStart), endDate: day(pEnd) } }
}

/** rows of the API → totals + the lists the screen shows; `land` = queries about plots / land (the business goal) */
export const LAND_RE = /מגרש|קרקע|דונם|חקלאי|הפשר|תב"?ע|זכויות בני|רמ"?י|בנה ביתך|plot|land|acre|dunam/i
export function summarize(cur = {}, prev = {}) {
  const tot = rows => (rows || []).reduce((a, r) => ({ clicks: a.clicks + (r.clicks || 0), impressions: a.impressions + (r.impressions || 0), posW: a.posW + (r.position || 0) * (r.impressions || 0) }), { clicks: 0, impressions: 0, posW: 0 })
  const fin = t => ({ clicks: t.clicks, impressions: t.impressions, ctr: t.impressions ? +(t.clicks / t.impressions * 100).toFixed(2) : 0, position: t.impressions ? +(t.posW / t.impressions).toFixed(1) : 0 })
  const row = r => ({ key: (r.keys || [])[0] || '', clicks: r.clicks || 0, impressions: r.impressions || 0, ctr: +((r.ctr || 0) * 100).toFixed(2), position: +(r.position || 0).toFixed(1) })
  const queries = (cur.queries || []).map(row)
  const prevQ = new Map((prev.queries || []).map(r => [(r.keys || [])[0], r]))
  for (const q of queries) { const p = prevQ.get(q.key); q.prevPosition = p ? +(p.position || 0).toFixed(1) : null; q.prevClicks = p ? p.clicks || 0 : null }
  return {
    totals: fin(tot(cur.days)), prevTotals: fin(tot(prev.days)),
    days: (cur.days || []).map(r => ({ date: (r.keys || [])[0], clicks: r.clicks || 0, impressions: r.impressions || 0, position: +(r.position || 0).toFixed(1) })),
    queries, pages: (cur.pages || []).map(row),
    land: queries.filter(q => LAND_RE.test(q.key)),
    // close to page one: impressions with an average position 8–20 — the quickest wins
    nearTop: queries.filter(q => q.position >= 8 && q.position <= 20 && q.impressions >= 10).sort((a, b) => b.impressions - a.impressions).slice(0, 30),
    lowCtr: queries.filter(q => q.position <= 7 && q.impressions >= 50 && q.ctr < 2).slice(0, 30),
  }
}

/** { site, ...summarize } | { setup: { email, steps } } | throws on another error */
export async function gscReport({ days = 28, site = '', fetchImpl = fetch, env = process.env } = {}) {
  const cred = ga4Credentials(env)
  const email = cred.email
  const setup = why => ({ setup: { why, email, candidates: GSC_CANDIDATES } })
  if (!cred.configured) return setup('no_credentials')
  const t = await token(cred, fetchImpl)
  const { cur, prev } = gscRanges(days)
  const q = (siteUrl, body) => fetchImpl(`${API}/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`, {
    method: 'POST', headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000),
  }).then(async r => ({ status: r.status, d: await r.json().catch(() => ({})) }))
  const list = [env.GSC_SITE, site, ...GSC_CANDIDATES].map(x => String(x || '').trim()).filter((x, i, a) => x && a.indexOf(x) === i)
  for (const siteUrl of list) {
    const probe = await q(siteUrl, { ...cur, dimensions: ['date'], rowLimit: 100 })
    if (probe.status === 403 || probe.status === 404) continue
    if (probe.status !== 200) { const e = new Error(`Search Console ${probe.status}: ${probe.d?.error?.message || ''}`.trim()); e.kind = 'api'; throw e }
    const [qs, ps, pd, pq] = await Promise.all([
      q(siteUrl, { ...cur, dimensions: ['query'], rowLimit: 500 }),
      q(siteUrl, { ...cur, dimensions: ['page'], rowLimit: 300 }),
      q(siteUrl, { ...prev, dimensions: ['date'], rowLimit: 100 }),
      q(siteUrl, { ...prev, dimensions: ['query'], rowLimit: 500 }),
    ])
    return { site: siteUrl, range: cur, prevRange: prev, ...summarize({ days: probe.d.rows, queries: qs.d.rows, pages: ps.d.rows }, { days: pd.d.rows, queries: pq.d.rows }) }
  }
  return setup('no_access')
}
