// The SEO agent (GitHub Actions, .github/workflows/seo-agent.yml — the runner reaches the live site; Vercel functions are too
// short for a full crawl). Every day: robots.txt, sitemap.xml, llms.txt, every sitemap address (status, time, title,
// description, h1, canonical, robots, hreflang, JSON-LD, images, words, links), every internal link found on them (a 4xx / 5xx,
// or a soft 404 — the SPA answering an address it doesn't have), then the rules of lib/seo-audit.js. The run is stored through
// POST /api/meta/seo-report (key = AUTOMATION_KEY); the server compares it with the run before and answers which addresses are
// new or changed — those go to IndexNow (Bing, Yandex, Naver, Seznam…; Google doesn't take part). Weekly (MODE=weekly, or on
// Sundays): also the AI-visibility questions (seo-ai-check, one question per call) and a Search Console snapshot (seo-gsc).
// The repository is public: the log prints counts and addresses of our own site only.
import { pageFacts, auditSite, pageRow, sitemapUrls, normUrl } from '../lib/seo-audit.js'
import { isAppPath } from '../lib/site-routes.js'

const PROD = 'https://www.afikhanahal.co.il'
// SITE = another copy of the site to crawl (QA against a local build); its pages still name the production addresses
const ORIGIN = (process.env.SITE || PROD).replace(/\/$/, '')
const local = u => (ORIGIN === PROD ? u : String(u).replace(PROD, ORIGIN))
const KEY = process.env.AUTOMATION_KEY || ''
const MODE = process.env.MODE || (new Date().getUTCDay() === 0 ? 'weekly' : 'daily')
const INDEXNOW_KEY = process.env.INDEXNOW_KEY || '25588e4fb4230fc5a6c1a9e793bb63d9'   // public by design: /<key>.txt on the site
const UA = 'Mozilla/5.0 (compatible; AfikSeoAgent/1.0; +https://www.afikhanahal.co.il/)'
const t0 = Date.now()
const api = (action, body, timeout = 60000) => fetch(`${ORIGIN}/api/meta/${action}`, {
  method: 'POST', headers: { 'content-type': 'application/json', ...(KEY ? { authorization: `Bearer ${KEY}` } : {}) }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeout),
}).then(async r => ({ status: r.status, body: await r.json().catch(() => ({})) }), e => ({ status: 0, body: { error: e.message } }))
// Search Console: a snapshot for the admin's history, every day (free); MODE=gsc does only this. Counts only: the log is public
async function gscSnapshot() {
  const { status, body: b } = await api('seo-gsc', { snapshot: true })
  console.log(`Search Console: HTTP ${status}${b.setup ? ` · no data (${b.setup.why}, the office account ${b.setup.connected ? 'is' : 'is not'} connected${b.setup.serviceApiOff ? ', the service account has the API off too' : ''}; last attempt: ${b.lastTry ? `${b.lastTry.result} ${b.lastTry.at}` : 'none'})` : ''}${b.error ? ' · ' + b.error : ''}${b.ok ? ` · ${b.via || ''} · clicks ${b.totals?.clicks} · impressions ${b.totals?.impressions} · position ${b.totals?.position}` : ''}${b.got ? ` · ${Object.entries(b.got).map(([k, v]) => `${k} ${v ?? 'none'}`).join(' · ')}` : ''}`)
  return !!b.ok
}
/** Google's own answer about every address (lib/index-status.js): new ones, then those not in the index; 40 s a call */
async function indexCheck() {
  let b = {}, checked = 0
  for (let k = 0; k < 8; k++) {
    const r = await api('seo-index', { run: true }, 58000); b = r.body
    checked += b.checked || 0
    if (!b.ok || !b.left || !b.checked || b.stop) break
  }
  console.log(b.ok ? `Index: checked ${checked} · left ${b.left}${b.stop ? ` (stopped: ${b.stop})` : ''} · ${Object.entries(b.counts || {}).map(([k, v]) => `${k} ${v}`).join(' · ')} · sitemap handed to Google: ${b.sitemap}` : `Index: not checked (${b.setup?.why || b.error || 'no answer'})`)
  if (MODE === 'index') for (const l of b.missing || []) console.log(`Missing: ${l}`)   // public addresses only
  return !!b.ok
}
if (MODE === 'gsc' && process.env.SEAL) {   // the queries, readable only with the reader's private key (lib/seal.js)
  const { status, body: b } = await api('seo-gsc', { snapshot: true, seal: process.env.SEAL })
  console.log(`Sealed report: HTTP ${status}${b.error ? ' · ' + b.error : ''}`)
  for (const x of (b.sealed || '').match(/.{1,4000}/g) || []) console.log(`SEALED ${x}`)
  await new Promise(r => process.stdout.write('', r))   // a pipe is written later: exit() alone cut the report at 64 KB
  process.exit(b.sealed ? 0 : 1)
}
// the chain behind "שאלו את גוגל": the login, Google's MCP, the official API; MODE=mcp also asks one fixed question (counts only)
async function mcpCheck(ask) {
  const r = await fetch(`${ORIGIN}/api/meta/seo-mcp`, { headers: { Authorization: `Bearer ${KEY}` } }), b = await r.json().catch(() => ({}))
  console.log(`MCP: HTTP ${r.status} · login ${b.connected ? 'ok' : b.why || b.error} · mcp ${b.mcp?.ok ? `ok, tools ${b.mcp.tools.join(' ')}, ${b.mcp.ms} ms` : b.mcp?.error || '-'} · api ${b.api?.ok ? 'ok' : b.api?.error || '-'} · site ${b.site || '-'}`)
  if (!ask) return !!b.connected
  const t = Date.now(), a = await api('seo-ask', { test: true })
  console.log(`Ask: HTTP ${a.status} · ${JSON.stringify(a.body)} · ${Date.now() - t} ms`)
  return !!a.body?.ok
}
// "סוכן הקידום" (lib/seo-pilot-server.js): one pass a day; MODE=pilot runs only it, MODE=pilot-dry says what it would do
async function pilot(dry = false, n = 1) {
  const { status, body: b } = await api('seo-pilot', { run: true, dry }, 59000)
  if (dry) console.log(`Pilot (dry): HTTP ${status} · ${JSON.stringify(b)}`)
  else console.log(`Pilot: HTTP ${status} · ${b.ok ? `${Object.entries(b.did || {}).filter(([k]) => k !== 'errors').map(([k, v]) => `${k} ${v}`).join(' · ')} · deploy ${b.deploy || '-'} · waiting ${b.waiting ?? '-'} · measuring ${b.measuring ?? '-'} · queued ${b.queued ?? '-'} · recommendations ${b.recs ?? '-'}${b.did?.errors?.length ? ` · errors: ${b.did.errors.join(' | ')}` : ''}` : b.why || b.error || 'no answer'}`)
  return b.more && n < 3 ? pilot(dry, n + 1) : status === 200 && b.ok
}
if (MODE === 'pilot' || MODE === 'pilot-dry') process.exit(await pilot(MODE === 'pilot-dry') ? 0 : 1)
if (MODE === 'mcp') process.exit(await mcpCheck(true) ? 0 : 1)
if (MODE === 'gsc') process.exit(await gscSnapshot() ? 0 : 1)

async function get(url, { method = 'GET', timeout = 20000 } = {}) {
  const s = Date.now()
  try {
    const r = await fetch(local(url), { method, redirect: 'follow', headers: { 'user-agent': UA, accept: 'text/html,application/xml;q=0.9,*/*;q=0.8' }, signal: AbortSignal.timeout(timeout) })
    const ms = Date.now() - s
    const text = method === 'HEAD' ? '' : Buffer.from(await r.arrayBuffer()).toString('utf8')   // decoded once, whole
    return { status: r.status, finalUrl: ORIGIN === PROD ? r.url : String(r.url).replace(ORIGIN, PROD), ms, text, type: r.headers.get('content-type') || '' }
  } catch (e) { return { status: 0, error: e.name === 'TimeoutError' ? 'timeout' : e.message, ms: Date.now() - s, text: '' } }
}
async function pool(items, n, fn) {
  const out = new Array(items.length); let i = 0
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k) } }))
  return out
}
const pathOf = u => { try { return new URL(u).pathname } catch { return '' } }

// 1. the site's own files
const [robots, sitemap, llms] = await Promise.all([get(`${ORIGIN}/robots.txt`), get(`${ORIGIN}/sitemap.xml`), get(`${ORIGIN}/llms.txt`)])
const listed = sitemap.status === 200 ? [...new Set(sitemapUrls(sitemap.text).map(u => normUrl(u)))] : []
const inSitemap = new Set(listed)
console.log(`robots ${robots.status} · sitemap ${sitemap.status} (${listed.length} addresses) · llms ${llms.status} · mode ${MODE}`)

// 2. every sitemap address, read whole
const pages = await pool(listed, 5, async url => {
  const r = await get(url)
  const facts = r.status && r.status < 400 && /html/.test(r.type) ? pageFacts(r.text, url, PROD) : null
  return { url, status: r.status, finalUrl: r.finalUrl || url, ms: r.ms, error: r.error, inSitemap: true, facts }
})

// 3. the internal links the pages point at that the sitemap doesn't list
const linkFrom = new Map()
for (const p of pages) for (const l of p.facts?.links || []) if (!inSitemap.has(l)) linkFrom.set(l, [...(linkFrom.get(l) || []), p.url].slice(0, 5))
const extra = [...linkFrom.keys()].slice(0, 300)
const brokenLinks = []
await pool(extra, 6, async url => {
  const r = await get(url)
  const facts = r.status < 400 && /html/.test(r.type) ? pageFacts(r.text, url, PROD) : null
  // the SPA answers any address with the homepage (status 200): an address it doesn't know is a soft 404
  const soft = r.status === 200 && facts && pathOf(url) !== '/' && !isAppPath(pathOf(url)) && normUrl(facts.canonical) === `${PROD}/`
  if (!r.status || r.status >= 400 || soft) brokenLinks.push({ url, status: soft ? 'soft-404' : r.status || r.error, from: linkFrom.get(url) })
})

// 4. the rules
const result = auditSite({ pages, robots: robots.status === 200 ? robots.text : '', sitemapOk: sitemap.status === 200 && listed.length > 0, llmsOk: llms.status === 200, brokenLinks })
const summary = {
  mode: MODE, score: result.score, counts: result.counts, pages: pages.length, links: extra.length, broken: brokenLinks.length,
  avgMs: Math.round(pages.reduce((s, p) => s + (p.ms || 0), 0) / Math.max(1, pages.length)), tookMs: Date.now() - t0,
  robots: robots.status, sitemap: sitemap.status, llms: llms.status,
}
console.log(`score ${summary.score} · P0 ${result.counts.P0} · P1 ${result.counts.P1} · P2 ${result.counts.P2} · P3 ${result.counts.P3} · broken links ${brokenLinks.length} · avg ${summary.avgMs} ms`)

// 5. store it; the server answers what changed since the last run

const towns = pages.filter(p => p.facts?.listings?.length)
console.log(`live listings: ${towns.length} pages list ${new Set(towns.flatMap(p => p.facts.listings)).size} properties · ${(sitemap.text || '').split('<image:loc>').length - 1} photos in the sitemap`)
const saved = await api('seo-report', { kind: 'crawl', summary, pages: pages.map(pageRow), issues: result.issues })
console.log(`stored: HTTP ${saved.status}${saved.body.error ? ' · ' + saved.body.error : ''} · changes ${saved.body.changes ?? '-'} · new issues ${saved.body.newIssues ?? '-'} · fixed ${saved.body.fixed ?? '-'}`)

// 6. IndexNow: the addresses that are new or changed (the first run sends the whole sitemap once)
const toPing = (MODE === 'index' ? listed : saved.body.indexNow || [])   // MODE=index: the whole site once, by hand
  .filter(u => u.startsWith(PROD)).slice(0, 1000)
if (toPing.length && ORIGIN === PROD) {
  const r = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: new URL(PROD).host, key: INDEXNOW_KEY, keyLocation: `${PROD}/${INDEXNOW_KEY}.txt`, urlList: toPing }),
    signal: AbortSignal.timeout(20000),
  }).catch(e => ({ status: 0, statusText: e.message }))
  console.log(`IndexNow: ${toPing.length} addresses → HTTP ${r.status}`)
}

// 7. weekly (MODE=ga: the Analytics snapshot and the rest of the weekly step without waiting for Sunday): what AI answer engines say (one question per call — each one is a web search) + a Search Console snapshot
if (MODE === 'weekly' || MODE === 'ga') {
  const q = await api('seo-ai-check', { list: true })
  const ids = (q.body.questions || []).map(x => x.id)
  let seen = 0, cited = 0
  for (const id of ids) {
    const r = await api('seo-ai-check', { id }, 70000)
    if (r.body.mentioned) seen++
    if (r.body.cited) cited++
    if (r.status !== 200) console.log(`AI check ${id}: HTTP ${r.status} ${r.body.error || ''}`)
  }
  console.log(`AI visibility: ${ids.length} questions · mentioned ${seen} · our site cited ${cited}`)
  const a = await api('seo-ga', { snapshot: true }, 60000)
  console.log(`Analytics: HTTP ${a.status}${a.body.error ? ' · ' + a.body.error : ''}${a.body.ok ? ` · organic sessions ${a.body.organic?.sessions} (before ${a.body.organic?.prevSessions}) · AI-assistant sessions ${a.body.aiTotal?.sessions} · landing pages ${a.body.landing}` : ''}`)
}
await gscSnapshot()
await indexCheck()
await pilot()
if (saved.status !== 200) process.exit(1)
