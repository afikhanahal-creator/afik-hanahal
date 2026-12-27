// Which of our pages Google holds in its index, page by page — Search Console's URL Inspection API (read only, 2,000 addresses a day per
// site) through the office's own login (lib/gsc-connect.js) — and the sitemap handed to Google through the same API. Google has no API that
// adds an ordinary page to the index (the Indexing API is for job ads and live streams only): what we can do is the sitemap, links to
// every page and, by hand, "Request indexing" in Search Console, about ten addresses a day. So the screen gives those in order of worth.
// Pure rules + a runner with its fetch passed in; tested in index-status.test.mjs. No access → nothing is guessed.
import { pickSites, apiOffLink } from './gsc.js'

const V1 = 'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect'
const V3 = 'https://www.googleapis.com/webmasters/v3'
export const SITEMAP = 'https://www.afikhanahal.co.il/sitemap.xml'

/** What each answer means and what to do. `ask` = "Request indexing" helps. */
export const GROUPS = {
  in: { he: 'באינדקס', en: 'Indexed', tone: 'ok', ask: false, fix: '', fixEn: '' },
  unknown: { he: 'גוגל לא מכיר', en: 'Unknown to Google', tone: 'bad', ask: true, fix: 'לבקש אינדוקס ב-Search Console', fixEn: 'Request indexing in Search Console' },
  discovered: { he: 'התגלה, עוד לא נסרק', en: 'Found, not crawled yet', tone: 'draft', ask: true, fix: 'לבקש אינדוקס, או לחכות לסריקה', fixEn: 'Request indexing, or wait for the crawl' },
  crawled: { he: 'נסרק, לא הוכנס', en: 'Crawled, not indexed', tone: 'bad', ask: true, fix: 'גוגל קרא ובחר לא להציג: להרחיב את התוכן ולקשר לעמוד, ואז לבקש שוב', fixEn: 'Google read it and left it out: add content and links, then ask again' },
  duplicate: { he: 'כפול לעמוד אחר', en: 'Duplicate of another page', tone: 'draft', ask: false, fix: 'גוגל מציג עמוד אחר במקומו', fixEn: 'Google shows another page instead' },
  moved: { he: 'רשום בכתובת הישנה, בלי www', en: 'Held under the old address, without www', tone: 'draft', ask: false, fix: 'אותו עמוד בדיוק; יעבור לכתובת החדשה כשגוגל יסרוק אותו שוב', fixEn: 'The same page; it moves once Google crawls it again' },
  blocked: { he: 'חסום לסריקה', en: 'Blocked', tone: 'bad', ask: false, fix: 'להסיר את החסימה מהעמוד', fixEn: 'Remove the block from the page' },
  error: { he: 'שגיאה בעמוד', en: 'Page error', tone: 'bad', ask: false, fix: 'לתקן את העמוד', fixEn: 'Fix the page' },
  other: { he: 'מצב אחר', en: 'Other', tone: 'draft', ask: true, fix: '', fixEn: '' },
}

/** Google's answer about one address → a group (pure). coverageState is free text, so the documented enums decide first. */
export function groupOf(r = {}) {
  const s = String(r.coverageState || '')
  if (r.verdict === 'PASS') return 'in'
  if (/BLOCKED/.test(r.indexingState || '') || r.robotsTxtState === 'DISALLOWED' || r.pageFetchState === 'BLOCKED_ROBOTS_TXT' || /noindex|robots\.txt/i.test(s)) return 'blocked'
  if (/unknown to google/i.test(s)) return 'unknown'
  if (/duplicate|alternate|canonical/i.test(s)) return 'duplicate'
  if (/^discovered/i.test(s)) return 'discovered'
  if (/^crawled/i.test(s)) return 'crawled'
  if (/redirect|not found|404|server error|forbidden|unauthorized|4xx/i.test(s) || /SOFT_404|NOT_FOUND|DENIED|FORBIDDEN|SERVER_ERROR|REDIRECT_ERROR|4XX/.test(r.pageFetchState || '')) return 'error'
  return 'other'
}

/** The page Google shows instead is this very page on the bare domain (the site's official address until 2026-11-18; it answers 308 → www) */
export const isMoved = (url, canon) => !!canon && String(canon).replace(/^https?:\/\/afikhanahal\.co\.il(?=\/)/, 'https://www.afikhanahal.co.il') === url && canon !== url

/** How much an address is worth to the business: lower = ask Google for it first (pure) */
export function worth(url) {
  let p = String(url || '').replace(/^https?:\/\/[^/]+/, '') || '/'
  const en = /^\/en\/|\/en\/$/.test(p); p = p.replace(/^\/en\//, '/')
  const base = p === '/' ? 0 : /^\/services\/./.test(p) ? 1 : /^\/(605-|Isaacson)/.test(p) ? 2 : /^\/p\//.test(p) ? 3 : /^\/areas\/./.test(p) ? 4 : /^\/(properties|services|areas|company|contact)\/$/.test(p) ? 5
    : /^\/guides\/./.test(p) ? 6 : /^\/tools\/./.test(p) ? 7 : /^\/glossary\/./.test(p) ? 9 : 8
  return base * 2 + (en ? 9 : 0)
}

const DAY = 864e5
/** The addresses to ask Google about now: never checked first, then those not in the index (every 2 days), then the rest (every 14) (pure) */
export function dueUrls(urls, seen = {}, now = Date.now()) {
  const due = u => { const s = seen[u]; if (!s?.at) return 0; const age = now - Date.parse(s.at); return age > (s.g === 'in' ? 14 : 2) * DAY ? 1 + (s.g === 'in' ? 1 : 0) : -1 }
  return urls.map(u => [u, due(u)]).filter(x => x[1] >= 0).sort((a, b) => a[1] - b[1] || worth(a[0]) - worth(b[0])).map(x => x[0])
}

/** state + the site's addresses → the screen's rows and counts (pure). A page nobody checked is `null`, never "not indexed". */
export function indexView(urls, state = {}) {
  const seen = state.urls || {}, asked = state.asked || {}
  const rows = urls.map(u => ({ u, g: isMoved(u, seen[u]?.canon) ? 'moved' : seen[u]?.g || null, c: seen[u]?.c || '', at: seen[u]?.at || null, crawl: seen[u]?.crawl || null, canon: seen[u]?.canon || '', asked: asked[u] || null }))
    .sort((a, b) => worth(a.u) - worth(b.u) || a.u.localeCompare(b.u))
  const counts = { total: rows.length, checked: 0, in: 0 }
  for (const r of rows) if (r.g) { counts.checked++; counts[r.g] = (counts[r.g] || 0) + 1 }
  return { rows, counts, at: state.at || null, site: state.site || '', sitemap: state.sitemap || null }
}

/** What isn't in the index, as short text lines for the agent's log: public paths and Google's own words, by group (pure) */
export function missingLines(view) {
  const short = u => String(u || '').replace('https://www.afikhanahal.co.il', '')
  return Object.keys(GROUPS).filter(g => g !== 'in').flatMap(g => {
    const rs = view.rows.filter(r => r.g === g)
    return rs.length ? [`${g} (${rs.length})`, ...rs.map(r => `  ${short(r.u)} · ${r.c}${r.canon ? ` → ${short(r.canon)}` : ''}${r.crawl ? ` · crawled ${String(r.crawl).slice(0, 10)}` : ''}`)] : []
  })
}

/** The page of Search Console that inspects one address (its "Request indexing" button). Works with no connection to our system. */
export const inspectLink = (url, site = 'sc-domain:afikhanahal.co.il') => `https://search.google.com/search-console/inspect?resource_id=${encodeURIComponent(site || 'sc-domain:afikhanahal.co.il')}&id=${encodeURIComponent(url)}`

/** One pass within `budgetMs`: the sitemap handed over (once a week), then the due addresses, five at a time. → { state, checked, left } | { setup } */
export async function runIndexCheck({ urls, state = {}, connect, fetchImpl = fetch, budgetMs = 40000, now = Date.now }) {
  const t0 = now()
  let own = null
  try { own = await connect() } catch (e) { return { setup: { why: 'login_error', detail: String(e?.message || '').slice(0, 160) } } }
  if (own?.expired) return { setup: { why: 'expired' } }
  if (!own?.token) return { setup: { why: 'no_access' } }
  const call = (url, method = 'GET', body) => fetchImpl(url, { method, headers: { Authorization: `Bearer ${own.token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(20000) })
    .then(async r => ({ status: r.status, d: await r.json().catch(() => ({})) }))
  const l = await call(`${V3}/sites`), off = apiOffLink(l.status, l.d)
  if (off) return { setup: { why: 'api_off', link: off } }
  const site = pickSites(l.d.siteEntry)[0]
  if (!site) return { setup: { why: 'no_site' } }
  const next = { ...state, site, urls: { ...(state.urls || {}) } }
  for (const u of Object.keys(next.urls)) if (!urls.includes(u)) delete next.urls[u]   // an address that left the site
  if (!(state.sitemap?.ok && now() - Date.parse(state.sitemap.at) < 7 * DAY)) {
    const r = await call(`${V3}/sites/${encodeURIComponent(site)}/sitemaps/${encodeURIComponent(SITEMAP)}`, 'PUT').catch(e => ({ status: 0, d: { error: { message: e.message } } }))
    const ok = r.status >= 200 && r.status < 300
    next.sitemap = { at: new Date(now()).toISOString(), ok, ...(ok ? {} : { error: String(r.d?.error?.message || `HTTP ${r.status}`).slice(0, 160) }) }
  }
  const due = dueUrls(urls, next.urls, now())
  let i = 0, checked = 0, stop = ''
  const worker = async () => {
    while (i < due.length && !stop && now() - t0 < budgetMs) {
      const u = due[i++]
      const r = await call(V1, 'POST', { inspectionUrl: u, siteUrl: site }).catch(e => ({ status: 0, d: { error: { message: e.message } } }))
      if (r.status === 429 || r.status === 403) { stop = String(r.d?.error?.message || `HTTP ${r.status}`).slice(0, 160); break }   // the day's quota, or no permission: the rest waits
      const s = r.d?.inspectionResult?.indexStatusResult
      if (r.status !== 200 || !s) continue   // stays unchecked, asked again next time
      const g = groupOf(s)
      next.urls[u] = { g, c: String(s.coverageState || '').slice(0, 90), at: new Date(now()).toISOString(), crawl: s.lastCrawlTime || null, ...(s.googleCanonical && s.googleCanonical !== u && g !== 'in' ? { canon: s.googleCanonical } : {}) }
      checked++
    }
  }
  await Promise.all([1, 2, 3, 4, 5].map(worker))
  next.at = new Date(now()).toISOString()
  return { state: next, checked, left: dueUrls(urls, next.urls, now()).length, ...(stop ? { stop } : {}) }
}
