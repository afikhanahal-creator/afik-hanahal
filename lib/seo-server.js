// /api/meta/seo-* — the SEO agent's storage and the admin's "SEO וחשיפה" screen (src/SeoTab.jsx).
//   POST seo-report   { kind:'crawl', summary, pages, issues }  key (AUTOMATION_KEY) or admin — stores a crawl, compares it with
//                     the one before (diffRuns) and answers which addresses to send to IndexNow
//   GET  seo-runs     admin — the latest crawl in full, the score history, the newest AI answer per question, the last
//                     Search Console snapshot
//   POST seo-ai-check { list:true } → the questions · { id } → asks one (Claude + web search) and stores it · admin:
//                     { queries:[{id,q}] } saves the list (app_settings 'seo_ai_queries')
//   GET  seo-ga       admin — Google Analytics: organic search and AI-assistant visits by landing page (10-min cache) · POST
//                     { snapshot:true } key / admin — stores one (kind 'ga')
//   POST seo-gsc-connect → { url } · seo-gsc-disconnect   managers — the office's own Google login (lib/gsc-connect.js)
//   GET  seo-index    admin — every address of the site with Google's own answer about it (lib/index-status.js) · POST { run, urls } key /
//        admin — one 40 s pass, repeat while left > 0 · POST { asked: url } admin — "Request indexing" was opened for it
//   GET  seo-mcp      admin / key — Google's MCP (lib/gsc-mcp.js): the login, the MCP and the official API behind it, measured now
//   POST seo-ask      admin — { q, history, lang } → an answer read from Search Console (lib/seo-ask.js) · key { test:true } → counts only
//   GET  seo-pilot    admin — "סוכן הקידום" (lib/seo-pilot-server.js): where we stand, recommendations, its changes · POST { run } key / managers — one pass,
//        again while `more` · { run, dry } → what it would do · POST seo-pilot-action { op, … } managers — what a person decides
//   GET  seo-gsc      admin — Search Console live (10-min cache) or the setup steps · POST { snapshot:true } key / admin — stores one
import { diffRuns } from './seo-audit.js'
import { aiCheck, cleanQueries, DEFAULT_AI_QUERIES } from './seo-ai.js'
import { gscReport as readGsc } from './gsc.js'
import * as GscConnect from './gsc-connect.js'
import { mcpStatus } from './gsc-mcp.js'
import { askSearch } from './seo-ask.js'
import { seal } from './seal.js'
import { indexView, missingLines, runIndexCheck } from './index-status.js'
import { seoReport } from './ga4.js'
import * as Pilot from './seo-pilot-server.js'

const KEEP = { crawl: 400, ai: 2000, gsc: 200, ga: 200 }
const gscReport = () => readGsc({ connect: GscConnect.access })   // the office's own Google login first, else the service account
let gscCache = { at: 0, v: null }, gaCache = { at: 0, v: null }

async function prune(client, kind) {
  const { data } = await client.from('seo_runs').select('id').eq('kind', kind).order('id', { ascending: false }).range(KEEP[kind], KEEP[kind])
  if (data?.[0]?.id) await client.from('seo_runs').delete().eq('kind', kind).lte('id', data[0].id)
}
async function questions(client) {
  const { data } = await client.from('app_settings').select('value').eq('key', 'seo_ai_queries').maybeSingle()
  const q = cleanQueries(data?.value)
  if (!q.length) return DEFAULT_AI_QUERIES
  return addNewDefaults(client, q)
}
/** Questions added to the defaults later (north Netanya, 2026-12-20) join an edited list once; a question the office deletes afterwards stays deleted */
const ADDED = [{ key: 'seo_ai_added_netanya', ids: ['q9', 'q10', 'q11'] }, { key: 'seo_ai_added_land', ids: ['q12', 'q13'] }]
async function addNewDefaults(client, q) {
  for (const a of ADDED) {
    const { data: flag } = await client.from('app_settings').select('value').eq('key', a.key).maybeSingle()
    if (flag?.value) continue
    const have = new Set(q.map(x => x.q))
    const add = DEFAULT_AI_QUERIES.filter(d => a.ids.includes(d.id) && !have.has(d.q))
    q = cleanQueries([...q, ...add])
    await client.from('app_settings').upsert({ key: 'seo_ai_queries', value: q })
    await client.from('app_settings').upsert({ key: a.key, value: { at: new Date().toISOString() } })
  }
  return q
}

/** The addresses IndexNow should hear about: everything indexable on the first run, then only what is new or changed */
export function indexNowList(diff, pages) {
  const ok = new Set((pages || []).filter(p => p.sm && p.s === 200 && !/noindex/.test(p.r || '')).map(p => p.u))
  if (diff.first) return [...ok]
  const changed = (diff.changes || []).filter(c => ['new_page', 'title', 'description', 'h1', 'canonical', 'status', 'listings'].includes(c.kind)).map(c => c.url)
  return [...new Set(changed)].filter(u => ok.has(u))
}

export async function handleSeo(req, res, path, deps) {
  const { client, isAdmin, keyOk } = deps
  const admin = isAdmin(req)
  // "Bearer" with an empty key arrives trimmed to the bare word — never read it as the key
  const key = String(req.headers?.authorization || '').replace(/^Bearer\b\s*/i, '').trim() || req.query?.key
  const agent = admin || keyOk(key)
  const body = req.body && typeof req.body === 'object' ? req.body : {}
  if (!client) return res.status(503).json({ error: 'Supabase is not configured' })

  if (path === 'seo-report') {
    if (!agent) return res.status(401).json({ error: 'Unauthorized' })
    if (req.method !== 'POST' || body.kind !== 'crawl' || !Array.isArray(body.pages)) return res.status(400).json({ error: 'crawl body expected' })
    const pages = body.pages.slice(0, 2000), issues = (Array.isArray(body.issues) ? body.issues : []).slice(0, 5000)
    const { data: prev } = await client.from('seo_runs').select('pages,issues').eq('kind', 'crawl').order('id', { ascending: false }).limit(1).maybeSingle()
    const diff = diffRuns(prev, { pages, issues })
    const changes = { first: diff.first, changes: diff.changes, newIssues: diff.newIssues.slice(0, 300), fixed: diff.fixed.slice(0, 300) }
    const summary = { ...(body.summary || {}), changes: diff.changes.length, newIssues: diff.newIssues.length, fixed: diff.fixed.length }
    const ins = await client.from('seo_runs').insert({ kind: 'crawl', summary, pages, issues, changes })
    if (ins.error) return res.status(502).json({ error: ins.error.message })
    await prune(client, 'crawl').catch(() => {})
    return res.status(200).json({ ok: true, changes: diff.changes.length, newIssues: diff.newIssues.length, fixed: diff.fixed.length, indexNow: indexNowList(diff, pages) })
  }

  if (path === 'seo-runs') {
    if (!admin) return res.status(401).json({ error: 'Unauthorized' })
    const [latest, history, ai, gsc, qs, ga] = await Promise.all([
      client.from('seo_runs').select('id,at,summary,pages,issues,changes').eq('kind', 'crawl').order('id', { ascending: false }).limit(1).maybeSingle(),
      client.from('seo_runs').select('id,at,summary').eq('kind', 'crawl').order('id', { ascending: false }).limit(90),
      client.from('seo_runs').select('id,at,summary').eq('kind', 'ai').order('id', { ascending: false }).limit(300),
      client.from('seo_runs').select('id,at,summary').eq('kind', 'gsc').order('id', { ascending: false }).limit(12),
      questions(client),
      client.from('seo_runs').select('id,at,summary').eq('kind', 'ga').order('id', { ascending: false }).limit(26),
    ])
    if (latest.error && !/does not exist/.test(latest.error.message || '')) return res.status(502).json({ error: latest.error.message })
    return res.status(200).json({ latest: latest.data || null, history: (history.data || []).reverse(), ai: ai.data || [], gsc: gsc.data || [], ga: ga.data || [], questions: qs, missingTable: /does not exist/.test(latest.error?.message || '') })
  }

  if (path === 'seo-ai-check') {
    if (!agent) return res.status(401).json({ error: 'Unauthorized' })
    if (Array.isArray(body.queries)) {
      if (!admin) return res.status(401).json({ error: 'Unauthorized' })
      const q = cleanQueries(body.queries)
      const up = await client.from('app_settings').upsert({ key: 'seo_ai_queries', value: q })
      if (up.error) return res.status(502).json({ error: up.error.message })
      return res.status(200).json({ ok: true, questions: q })
    }
    const list = await questions(client)
    if (body.list) return res.status(200).json({ questions: list })
    const item = list.find(x => x.id === String(body.id || ''))
    if (!item) return res.status(404).json({ error: 'no such question' })
    // each question costs a Claude call with web search: without an admin session it runs at most once in 6 days (the weekly agent)
    if (!admin) {
      const { data: last } = await client.from('seo_runs').select('at,summary').eq('kind', 'ai').order('id', { ascending: false }).limit(60)
      const prev = (last || []).find(x => x.summary?.id === item.id)
      if (prev && Date.now() - Date.parse(prev.at) < 6 * 864e5) return res.status(200).json({ ok: true, id: item.id, skipped: 'recent', mentioned: !!prev.summary.mentioned, cited: !!prev.summary.cited })
    }
    const r = await aiCheck(item.q)
    if (r.error) return res.status(r.code === 'no_key' ? 503 : 502).json(r)
    await client.from('seo_runs').insert({ kind: 'ai', summary: { id: item.id, q: item.q, ...r } })
    await prune(client, 'ai').catch(() => {})
    return res.status(200).json({ ok: true, id: item.id, mentioned: r.mentioned, cited: r.cited, competitors: r.competitors, ...(admin ? { answer: r.answer, sources: r.sources } : {}) })
  }

  if (path === 'seo-ga') {
    const read = deps => (deps.seoReportImpl || seoReport)({ days: Math.min(90, Math.max(7, Number(body.days || req.query?.days) || 28)) })
    if (req.method === 'POST' && body.snapshot) {
      if (!agent) return res.status(401).json({ error: 'Unauthorized' })
      const r = await read(deps).catch(e => ({ error: e.message, kind: e.kind }))
      if (!r.configured || r.error) return res.status(200).json({ configured: !!r.configured, error: r.error || null })
      const { configured, property, ...summary } = r
      const ins = await client.from('seo_runs').insert({ kind: 'ga', summary })
      if (ins.error) return res.status(502).json({ error: ins.error.message })
      await prune(client, 'ga').catch(() => {})
      return res.status(200).json({ ok: true, organic: r.organic, aiTotal: r.aiTotal, landing: r.landing.length })
    }
    if (!admin) return res.status(401).json({ error: 'Unauthorized' })
    if (gaCache.v && Date.now() - gaCache.at < 600000 && !req.query?.fresh) return res.status(200).json(gaCache.v)
    try {
      const r = await read(deps)
      if (r.configured) gaCache = { at: Date.now(), v: r }
      return res.status(200).json(r)
    } catch (e) { return res.status(200).json({ error: e.message, kind: e.kind || 'api' }) }
  }

  if (path === 'seo-index') {
    const KEY = 'seo_index'
    const read = async () => { const { data, error } = await client.from('app_settings').select('value').eq('key', KEY).maybeSingle(); if (error) throw new Error(error.message); return data?.value || {} }
    const siteUrls = async () => {
      const { data } = await client.from('seo_runs').select('pages').eq('kind', 'crawl').order('id', { ascending: false }).limit(1).maybeSingle()
      return (data?.pages || []).map(p => p.u).filter(Boolean)
    }
    if (req.method === 'POST') {
      if (body.asked) {
        if (!admin) return res.status(401).json({ error: 'Unauthorized' })
        const st = await read(), url = String(body.asked).slice(0, 300)
        if (!/^https:\/\/www\.afikhanahal\.co\.il\//.test(url)) return res.status(400).json({ error: 'not an address of the site' })
        await client.from('app_settings').upsert({ key: KEY, value: { ...st, asked: { ...(st.asked || {}), [url]: new Date().toISOString() } } })
        return res.status(200).json({ ok: true })
      }
      if (!body.run) return res.status(400).json({ error: 'run or asked expected' })
      if (!agent) return res.status(401).json({ error: 'Unauthorized' })
      const urls = await siteUrls()
      if (!urls.length) return res.status(200).json({ error: 'no crawl yet' })
      const r = await runIndexCheck({ urls, state: await read(), connect: GscConnect.access })
      if (r.setup) return res.status(200).json(r)
      const now = await read()   // "asked" marks made meanwhile stay
      const up = await client.from('app_settings').upsert({ key: KEY, value: { ...r.state, asked: now.asked || {} } })
      if (up.error) return res.status(502).json({ error: up.error.message })
      const v = indexView(urls, r.state)
      return res.status(200).json({ ok: true, checked: r.checked, left: r.left, stop: r.stop, counts: v.counts, sitemap: v.sitemap?.ok ?? null, missing: missingLines(v) })
    }
    if (!admin) return res.status(401).json({ error: 'Unauthorized' })
    return res.status(200).json(indexView(await siteUrls(), await read()))
  }

  // one click: Google's consent page for the account that owns the property (the callback is booking-oauth-callback in api/meta.js)
  if (path === 'seo-gsc-connect' || path === 'seo-gsc-disconnect') {
    if (!admin) return res.status(401).json({ error: 'Unauthorized' })
    if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
    gscCache = { at: 0, v: null }
    if (path === 'seo-gsc-disconnect') { await GscConnect.disconnect(); return res.status(200).json({ ok: true }) }
    if (!GscConnect.oauthReady()) return res.status(503).json({ error: 'חסרים ב-Vercel GOOGLE_OAUTH_CLIENT_ID ו-GOOGLE_OAUTH_CLIENT_SECRET' })
    await GscConnect.noteTry('started')
    return res.status(200).json({ url: GscConnect.authUrl() })
  }

  if (path === 'seo-pilot') {
    if (req.method === 'POST') {
      if (!agent) return res.status(401).json({ error: 'Unauthorized' })
      if (!body.run) return res.status(400).json({ error: 'run expected' })
      const r = await Pilot.runPilot({ client, gscReport, notify: deps.notify, dry: !!body.dry }).catch(e => ({ ok: false, error: e.message }))
      return res.status(200).json(admin && !body.dry ? { ...r, view: await Pilot.pilotView(client).catch(() => null) } : r)   // the agent's log is public: counts and our own addresses
    }
    if (!admin) return res.status(401).json({ error: 'Unauthorized' })
    return res.status(200).json(await Pilot.pilotView(client))
  }
  if (path === 'seo-pilot-action') {
    if (!admin || req.method !== 'POST') return res.status(admin ? 405 : 401).json({ error: admin ? 'POST only' : 'Unauthorized' })
    const r = await Pilot.pilotAct(client, body, { who: deps.who?.(req) || '' })
    return res.status(r.error ? 400 : 200).json(r)
  }

  if (path === 'seo-mcp') {
    if (!agent) return res.status(401).json({ error: 'Unauthorized' })
    const s = await mcpStatus(await GscConnect.access()).catch(e => ({ connected: false, why: 'login_error', detail: String(e.message || '').slice(0, 160) }))
    s.oauthReady = GscConnect.oauthReady()
    if (!admin) delete s.account   // the agent prints its answer in a public log
    return res.status(200).json(s)
  }

  if (path === 'seo-ask') {
    if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
    if (!admin && !(agent && body.test)) return res.status(401).json({ error: 'Unauthorized' })
    const r = await askSearch({ q: admin ? body.q : 'אילו חמישה חיפושים הביאו הכי הרבה הופעות ב-28 הימים האחרונים?', history: admin ? body.history : null, lang: body.lang === 'en' ? 'en' : 'he', access: GscConnect.access })
    if (r.error) return res.status(200).json({ error: r.error, code: r.code })
    return res.status(200).json(admin ? r : { ok: true, via: r.via, reads: r.reads.length, rows: r.reads.reduce((n, x) => n + x.rows.length, 0), chars: r.answer.length })
  }

  if (path === 'seo-gsc') {
    if (req.method === 'POST' && body.snapshot) {
      if (!agent) return res.status(401).json({ error: 'Unauthorized' })
      const r = await gscReport().catch(e => ({ error: e.message, kind: e.kind }))
      if (r.setup || r.error) return res.status(200).json({ ...r, lastTry: await GscConnect.lastTry() })
      if (body.seal) {   // the queries themselves, for one reader: the caller prints it in a public log
        try { return res.status(200).json({ ok: true, sealed: seal({ range: r.range, totals: r.totals, queries: r.queries, pages: r.pages, nearTop: r.nearTop, lowCtr: r.lowCtr, ai: r.ai }, body.seal) }) } catch (e) { return res.status(400).json({ error: e.message }) }
      }
      const summary = { site: r.site, range: r.range, totals: r.totals, prevTotals: r.prevTotals, queries: r.queries.slice(0, 150), pages: r.pages.slice(0, 80), land: r.land.slice(0, 80), nearTop: r.nearTop, lowCtr: r.lowCtr, devices: r.devices, brand: r.brand, ai: r.ai && { ...r.ai, days: undefined } }
      await client.from('seo_runs').insert({ kind: 'gsc', summary })
      await prune(client, 'gsc').catch(() => {})
      const n = x => (Array.isArray(x) ? x.length : null)   // null = Google gave no such report
      return res.status(200).json({ ok: true, site: r.site, via: r.via, totals: r.totals, got: { days: n(r.days), queries: n(r.queries), pages: n(r.pages), land: n(r.land), nearTop: n(r.nearTop), devices: n(r.devices), branded: n(r.brand), aiImpressions: r.ai ? r.ai.impressions : null } })
    }
    if (!admin) return res.status(401).json({ error: 'Unauthorized' })
    if (gscCache.v && Date.now() - gscCache.at < 600000 && !req.query?.fresh) return res.status(200).json(gscCache.v)
    try {
      const r = await gscReport()
      if (r.setup) r.setup.oauthReady = GscConnect.oauthReady()
      else gscCache = { at: Date.now(), v: r }   // never keep "not connected": the connection is made on another instance
      return res.status(200).json(r)
    } catch (e) { return res.status(200).json({ error: e.message, kind: e.kind || 'api' }) }
  }
  return res.status(404).json({ error: 'unknown seo action' })
}
