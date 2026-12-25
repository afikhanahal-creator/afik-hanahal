// Google Search Console — the Search Analytics API, read only (scope webmasters.readonly), with the same service account the
// GA4 dashboard uses (lib/ga4.js ga4Credentials: GA4_SERVICE_ACCOUNT_JSON / GA4_CLIENT_EMAIL + GA4_PRIVATE_KEY). Access is
// given in Search Console itself: the property → Settings → Users and permissions → Add user → the service account's email,
// "Restricted" (read) is enough — or, simpler, one click in the admin (lib/gsc-connect.js), which is tried first. The property is GSC_SITE (Vercel), else app_settings 'gsc_site', else the domain property
// sc-domain:afikhanahal.co.il, then the URL-prefix property https://www.afikhanahal.co.il/ (the first one that answers wins).
// `summarize()` is pure and tested (gsc.test.mjs); nothing here invents a number — no access = { setup } with the steps.
import { ga4Credentials, signJwt } from './ga4.js'

const SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly'
const API = 'https://searchconsole.googleapis.com/webmasters/v3'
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

/** 403 because the "Search Console API" isn't enabled in the Google Cloud project → the page that enables it, else '' (pure) */
export function apiOffLink(status, body = {}) {
  const text = `${body?.error?.message || ''} ${JSON.stringify(body?.error?.details || body?.error?.errors || [])}`
  if (status !== 403 || !/SERVICE_DISABLED|accessNotConfigured|has not been used in project|is disabled/i.test(text)) return ''
  const m = /(https:\/\/console\.(?:developers|cloud)\.google\.com\/apis\/[^\s"']+)/.exec(text), proj = /project[^\d]{0,12}(\d{5,})/i.exec(text)
  return m ? m[1] : `https://console.cloud.google.com/apis/library/searchconsole.googleapis.com${proj ? `?project=${proj[1]}` : ''}`
}

/** The account's properties → the site's own, the domain property first (pure) */
export function pickSites(entries = []) {
  const mine = entries.filter(e => e.permissionLevel !== 'siteUnverifiedUser' && /(^sc-domain:|\/\/(www\.)?)afikhanahal\.co\.il/.test(e.siteUrl || '')).map(e => e.siteUrl)
  return mine.sort((a, b) => (GSC_CANDIDATES.indexOf(a) + 1 || 99) - (GSC_CANDIDATES.indexOf(b) + 1 || 99))
}

/** The extra reports → what the screen shows; a report that failed is null and reads "not available", never 0 (pure) */
export function extras({ days, qp, devices, brand, aiDays, aiPages, aiQueries } = {}) {
  const sum = rows => (rows || []).reduce((a, r) => ({ clicks: a.clicks + (r.clicks || 0), impressions: a.impressions + (r.impressions || 0) }), { clicks: 0, impressions: 0 })
  const list = rows => rows && rows.map(r => ({ key: (r.keys || [])[0] || '', clicks: r.clicks || 0, impressions: r.impressions || 0, position: +(r.position || 0).toFixed(1) }))
  const byQ = new Map()
  for (const r of qp || []) { const [q, page] = r.keys || []; if (q) byQ.set(q, [...(byQ.get(q) || []), { page, clicks: r.clicks || 0, impressions: r.impressions || 0, position: +(r.position || 0).toFixed(1) }]) }
  for (const v of byQ.values()) v.sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions)
  const all = sum(days), aiT = aiDays ? sum(aiDays) : null
  // an API that ignored the scope answers with the site's whole numbers: that is not AI data
  const aiReal = aiT && !(all.impressions > 0 && aiT.impressions === all.impressions && aiT.clicks === all.clicks)
  return {
    pageOf: Object.fromEntries([...byQ].map(([q, v]) => [q, v[0].page])),
    // one query, two of our pages with real impressions each: they compete with each other
    split: [...byQ].map(([key, v]) => ({ key, pages: v.filter(x => x.impressions >= 10) })).filter(x => x.pages.length > 1).slice(0, 20),
    devices: list(devices) || null,
    brand: list(brand) || null,
    ai: aiReal ? { ...aiT, days: aiDays.map(r => ({ date: (r.keys || [])[0], clicks: r.clicks || 0, impressions: r.impressions || 0 })), pages: list(aiPages) || null, queries: list(aiQueries) || null } : null,
  }
}

/** { site, ...summarize, ...extras } | { setup: { why, email, … } } | throws on another error.
 *  connect = lib/gsc-connect.js access(): the office's own Google login, tried before the service account. */
export async function gscReport({ days = 28, site = '', fetchImpl = fetch, env = process.env, connect = null } = {}) {
  const cred = ga4Credentials(env)
  let own = null, loginError = ''
  if (connect) try { own = await connect() } catch (e) { loginError = String(e?.message || 'error').slice(0, 160) }   // a stored login that failed is not "never connected"
  // connected = the office's own login answered. Without it the reason is always "connect", never a fault of the service account behind it.
  const setup = (why, more = {}) => ({ setup: { why, email: cred.email, account: own?.email || '', connected: !!own?.token, candidates: GSC_CANDIDATES, ...more } })
  if (loginError) return setup('login_error', { detail: loginError })
  if (own?.expired) return setup('expired')
  if (!own?.token && !cred.configured) return setup('no_credentials')
  const t = own?.token || await token(cred, fetchImpl)
  const { cur, prev } = gscRanges(days)
  const call = (url, body) => fetchImpl(`${API}${url}`, {
    method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(20000),
  }).then(async r => ({ status: r.status, d: await r.json().catch(() => ({})) }))
  const q = (siteUrl, body) => call(`/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`, body)
  const optional = (siteUrl, body) => q(siteUrl, body).then(r => (r.status === 200 ? r.d.rows || [] : null), () => null)
  let list = [env.GSC_SITE, site, ...GSC_CANDIDATES]
  if (own?.token) {
    const l = await call('/sites')
    const off = apiOffLink(l.status, l.d)
    if (off) return setup('api_off', { link: off })
    if (l.status === 200) { list = [env.GSC_SITE, ...pickSites(l.d.siteEntry)]; if (!list.filter(Boolean).length) return setup('no_site', { sites: (l.d.siteEntry || []).length }) }
  }
  list = list.map(x => String(x || '').trim()).filter((x, i, a) => x && a.indexOf(x) === i)
  for (const siteUrl of list) {
    const probe = await q(siteUrl, { ...cur, dimensions: ['date'], rowLimit: 100 })
    const off = apiOffLink(probe.status, probe.d)
    if (off) return own?.token ? setup('api_off', { link: off }) : setup('no_access', { serviceApiOff: true })   // nobody logged in: its project isn't the one to fix
    if (probe.status === 403 || probe.status === 404) continue
    if (probe.status !== 200) { const e = new Error(`Search Console ${probe.status}: ${probe.d?.error?.message || ''}`.trim()); e.kind = 'api'; throw e }
    const ai = { ...cur, scope: 'GENERATIVE_AI' }
    const [qs, ps, pd, pq, qp, devices, brand, aiDays, aiPages, aiQueries] = await Promise.all([
      q(siteUrl, { ...cur, dimensions: ['query'], rowLimit: 500 }),
      q(siteUrl, { ...cur, dimensions: ['page'], rowLimit: 300 }),
      q(siteUrl, { ...prev, dimensions: ['date'], rowLimit: 100 }),
      q(siteUrl, { ...prev, dimensions: ['query'], rowLimit: 500 }),
      optional(siteUrl, { ...cur, dimensions: ['query', 'page'], rowLimit: 1000 }),
      optional(siteUrl, { ...cur, dimensions: ['device'], rowLimit: 5 }),
      optional(siteUrl, { ...cur, dimensions: ['BRANDED_CLASSIFICATION'], rowLimit: 5 }),
      optional(siteUrl, { ...ai, dimensions: ['date'], rowLimit: 100 }),
      optional(siteUrl, { ...ai, dimensions: ['page'], rowLimit: 50 }),
      optional(siteUrl, { ...ai, dimensions: ['query'], rowLimit: 50 }),
    ])
    const s = summarize({ days: probe.d.rows, queries: qs.d.rows, pages: ps.d.rows }, { days: pd.d.rows, queries: pq.d.rows })
    const { pageOf, ...x } = extras({ days: probe.d.rows, qp, devices, brand, aiDays, aiPages, aiQueries })
    for (const r of s.queries) r.page = pageOf[r.key] || ''   // the same row objects are in land / nearTop / lowCtr
    return { site: siteUrl, account: own?.email || '', via: own?.token ? 'account' : 'service', range: cur, prevRange: prev, ...s, ...x }
  }
  return setup(own?.token ? 'no_site' : 'no_access')
}
