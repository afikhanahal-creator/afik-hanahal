// Google's own MCP address for Search Console (POST https://searchconsole.googleapis.com/mcp, JSON-RPC, stateless), called with the
// office's Google login (lib/gsc-connect.js — the same scope). Two read-only tools: `query` (Search Analytics, with Google's AI answers
// through `scope`) and `sites_list`. Google never announced it and said in December 2026 that it may be taken down, so every read has
// the official Search Console API behind it: an MCP that fails is left alone for five minutes and the same question goes to the API.
// Pure parts (readResult, cleanRead, topRows) are tested in gsc-mcp.test.mjs.
import { apiOffLink, pickSites } from './gsc.js'

export const MCP_URL = 'https://searchconsole.googleapis.com/mcp'
const API = 'https://searchconsole.googleapis.com/webmasters/v3'
const REST_MS = 5 * 60e3
let restUntil = 0, siteCache = { token: '', site: '', at: 0 }
export const _reset = () => { restUntil = 0; siteCache = { token: '', site: '', at: 0 } }

const fail = (message, more = {}) => Object.assign(new Error(message), more)

/** A JSON-RPC answer → the tool's own object. An error of the protocol or of the tool is thrown, never read as "no rows". */
export function readResult(d) {
  if (!d || typeof d !== 'object') throw fail('empty answer')
  if (d.error) throw fail(String(d.error.message || 'MCP error').slice(0, 300), { rpc: d.error.code })
  const r = d.result
  if (!r) throw fail('no result')
  const text = (r.content || []).filter(c => c?.type === 'text').map(c => c.text).join('')
  if (r.isError) throw fail(text.slice(0, 300) || 'the tool failed')
  if (r.structuredContent && typeof r.structuredContent === 'object') return r.structuredContent
  if (!text.trim()) return {}
  try { return JSON.parse(text) } catch { throw fail('the answer is not JSON') }
}

export async function rpc(token, method, params = {}, fetchImpl = fetch) {
  const r = await fetchImpl(MCP_URL, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(15000),
  })
  const raw = await r.text()
  const line = /^data:\s*(.+)$/m.exec(raw)   // the answer may come as one server-sent event
  let d = null
  try { d = JSON.parse(line ? line[1] : raw) } catch {}
  if (!r.ok && !d?.error) throw fail(`MCP ${r.status}`, { status: r.status })
  if (d?.error) throw fail(String(d.error.message || `MCP ${r.status}`).slice(0, 300), { status: r.status, rpc: d.error.code })
  return d
}
export const callTool = async (token, name, args, fetchImpl) => readResult(await rpc(token, 'tools/call', { name, arguments: args }, fetchImpl))

async function api(token, path, body, fetchImpl = fetch) {
  const r = await fetchImpl(`${API}${path}`, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(20000) })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw fail(`Search Console ${r.status}: ${d?.error?.message || ''}`.trim(), { status: r.status, link: apiOffLink(r.status, d) })
  return d
}

/** MCP first, the official API when it fails → { data, via: 'mcp' | 'api', why } */
async function either(viaMcp, viaApi, now = Date.now()) {
  let why = 'resting'
  if (now >= restUntil) {
    try { return { data: await viaMcp(), via: 'mcp' } } catch (e) { why = e.message; restUntil = now + REST_MS }
  }
  return { data: await viaApi(), via: 'api', why }
}

/** The account's property for this site, the domain property first → { site, via } */
export async function findSite(token, fetchImpl) {
  if (siteCache.token === token && Date.now() - siteCache.at < 600e3) return { site: siteCache.site, via: siteCache.via }
  const r = await either(() => callTool(token, 'sites_list', {}, fetchImpl), () => api(token, '/sites', null, fetchImpl))
  const site = pickSites(r.data.siteEntry || [])[0] || ''
  if (site) siteCache = { token, site, via: r.via, at: Date.now() }
  return { site, via: r.via }
}

export const DIMENSIONS = ['DATE', 'QUERY', 'PAGE', 'COUNTRY', 'DEVICE', 'SEARCH_APPEARANCE', 'BRANDED_CLASSIFICATION']
const FILTER_ON = ['QUERY', 'PAGE', 'COUNTRY', 'DEVICE', 'SEARCH_APPEARANCE', 'BRANDED_CLASSIFICATION']
const OPS = ['EQUALS', 'NOT_EQUALS', 'CONTAINS', 'NOT_CONTAINS', 'INCLUDING_REGEX', 'EXCLUDING_REGEX']
const isDay = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !Number.isNaN(Date.parse(s))
/** What someone asked to read → a request Google takes, or a reason in words (the site is never part of it: the server sets it) */
export function cleanRead(a = {}) {
  if (!isDay(a.startDate) || !isDay(a.endDate)) return { error: 'startDate and endDate must be YYYY-MM-DD' }
  if (a.startDate > a.endDate) return { error: 'startDate is after endDate' }
  const dimensions = [...new Set((Array.isArray(a.dimensions) ? a.dimensions : []).map(x => String(x).toUpperCase()).filter(x => DIMENSIONS.includes(x)))].slice(0, 3)
  const filters = (Array.isArray(a.filters) ? a.filters : []).slice(0, 5).map(f => ({ dimension: String(f?.dimension || '').toUpperCase(), operator: String(f?.operator || 'CONTAINS').toUpperCase(), expression: String(f?.expression || '').slice(0, 400) }))
  const bad = filters.find(f => !FILTER_ON.includes(f.dimension) || !OPS.includes(f.operator) || !f.expression)
  if (bad) return { error: `a filter needs a dimension of ${FILTER_ON.join(', ')}, an operator of ${OPS.join(', ')} and an expression` }
  const ai = String(a.scope || '').toUpperCase() === 'GENERATIVE_AI'
  const orderBy = ['clicks', 'impressions', 'position', 'ctr'].includes(a.orderBy) ? a.orderBy : 'clicks'
  const rows = Math.min(50, Math.max(1, Math.round(Number(a.rows)) || 25))
  return { body: { startDate: a.startDate, endDate: a.endDate, dimensions, rowLimit: 1000, ...(filters.length ? { dimensionFilterGroups: [{ groupType: 'AND', filters }] } : {}), ...(ai ? { scope: 'GENERATIVE_AI' } : {}) }, orderBy, rows, ai }
}

/** Google's rows (always by clicks) → the ones asked for, in the order asked for; dates stay in time order */
export function topRows(rows = [], { orderBy = 'clicks', rows: n = 25, dimensions = [] } = {}) {
  const list = rows.map(r => ({ keys: r.keys || [], clicks: r.clicks || 0, impressions: r.impressions || 0, ctr: +((r.ctr || 0) * 100).toFixed(2), position: +(r.position || 0).toFixed(1) }))
  if (dimensions[0] === 'DATE') return list.sort((a, b) => String(a.keys[0]).localeCompare(String(b.keys[0]))).slice(-Math.max(n, 31))
  return list.sort((a, b) => (orderBy === 'position' ? a.position - b.position : b[orderBy] - a[orderBy]) || b.impressions - a.impressions).slice(0, n)
}

/** One read → { rows, found, dimensions, startDate, endDate, ai, via } | { error } */
export async function readSearch(token, site, args, fetchImpl) {
  const c = cleanRead(args)
  if (c.error) return { error: c.error }
  const r = await either(() => callTool(token, 'query', { siteUrl: site, ...c.body }, fetchImpl), () => api(token, `/sites/${encodeURIComponent(site)}/searchAnalytics/query`, c.body, fetchImpl))
  const all = r.data.rows || []
  return { rows: topRows(all, { orderBy: c.orderBy, rows: c.rows, dimensions: c.body.dimensions }), found: all.length, dimensions: c.body.dimensions, startDate: c.body.startDate, endDate: c.body.endDate, ai: c.ai, via: r.via }
}

/** The three links of the chain, each measured now: the office's login, Google's MCP, the official API behind it */
export async function mcpStatus(own, fetchImpl) {
  if (own?.expired) return { account: own.email || '', connected: false, why: 'expired' }
  if (!own?.token) return { connected: false, why: 'start' }
  const t0 = Date.now()
  const mcp = (async () => {
    const tools = ((await rpc(own.token, 'tools/list', {}, fetchImpl)).result?.tools || []).map(x => x.name)
    const sites = pickSites((await callTool(own.token, 'sites_list', {}, fetchImpl)).siteEntry || [])
    return { ok: true, tools, site: sites[0] || '', ms: Date.now() - t0 }
  })().catch(e => ({ ok: false, error: e.message, status: e.status || null }))
  const back = api(own.token, '/sites', null, fetchImpl).then(d => ({ ok: true, site: pickSites(d.siteEntry || [])[0] || '' }), e => ({ ok: false, error: e.message, link: e.link || '' }))
  const [m, a] = await Promise.all([mcp, back])
  if (m.ok) restUntil = 0   // it answers again: no need to wait out the rest
  return { account: own.email || '', connected: true, site: m.site || a.site || '', mcp: m, api: a }
}
