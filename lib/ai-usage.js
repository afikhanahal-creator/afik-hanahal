// What the Claude API costs us, per day and per feature, and a daily cap (2026-12-08 — the office: "make sure you aren't eating
// our API credits"; the Console said $2.40 left). Every Claude call in the server records its usage here (claudeJson, the lead
// research, the SEO AI check); the calls that run by themselves (WhatsApp lead reading, the callback-time reading, name proofing,
// automatic marketing drafts, the weekly SEO check) are refused once today's automatic spend reaches the cap, and every call once
// the whole day's spend reaches the total cap. Storage: app_settings `ai_usage:<YYYY-MM-DD>` (Israel date) = { usd, calls, auto,
// features: { [feature]: { calls, in, out, searches, usd } } } and `ai_budget` = { autoUsd, totalUsd } (the office's caps).
// Prices per million tokens (input / output; thinking counts as output); a web search is $10 per 1,000.

export const PRICES = {
  'claude-opus-5-5': [4, 20], 'claude-opus-5': [5, 25], 'claude-opus-4-8': [5, 25], 'claude-opus-4-7': [5, 25],
  'claude-sonnet-5-5': [2, 10], 'claude-sonnet-5': [2, 10], 'claude-sonnet-4-6': [3, 15],
  'claude-haiku-5-5': [0.1, 0.5], 'claude-haiku-4-5': [1, 5],
}
export const SEARCH_USD = 0.01
export const DEFAULT_BUDGET = { autoUsd: 1, totalUsd: 4 }

const priceOf = model => {
  const m = String(model || '')
  const key = Object.keys(PRICES).sort((a, b) => b.length - a.length).find(k => m.startsWith(k))
  return PRICES[key] || PRICES['claude-opus-5-5']
}

/** usage (the API's `usage` object) → dollars. Cache writes cost 1.25× input, cache reads 0.1×. */
export function costUsd(model, usage = {}) {
  const [pin, pout] = priceOf(model)
  const u = usage || {}
  const input = (Number(u.input_tokens) || 0) + 1.25 * (Number(u.cache_creation_input_tokens) || 0) + 0.1 * (Number(u.cache_read_input_tokens) || 0)
  const searches = Number(u.server_tool_use?.web_search_requests) || 0
  return (input * pin + (Number(u.output_tokens) || 0) * pout) / 1e6 + searches * SEARCH_USD
}

/** Several responses' usage (a research loop with pause_turn) → one usage object */
export function sumUsage(list = []) {
  const out = { input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, server_tool_use: { web_search_requests: 0 } }
  for (const u of list) {
    if (!u) continue
    for (const k of ['input_tokens', 'output_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens']) out[k] += Number(u[k]) || 0
    out.server_tool_use.web_search_requests += Number(u.server_tool_use?.web_search_requests) || 0
  }
  return out
}

/** The Israel date of a moment, YYYY-MM-DD (the day the caps count) */
export const ilDay = (ms = Date.now()) => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' })

/** A day's row + one call → the new row (pure) */
export function addToDay(day = {}, { feature = 'other', auto = false, usage = {}, model = '' } = {}) {
  const usd = costUsd(model, usage)
  const f = (day.features || {})[feature] || { calls: 0, in: 0, out: 0, searches: 0, usd: 0 }
  const r = n => Math.round(n * 1e6) / 1e6
  return {
    ...day,
    usd: r((Number(day.usd) || 0) + usd),
    auto: r((Number(day.auto) || 0) + (auto ? usd : 0)),
    calls: (Number(day.calls) || 0) + 1,
    features: {
      ...(day.features || {}),
      [feature]: {
        calls: f.calls + 1, in: f.in + (Number(usage?.input_tokens) || 0) + (Number(usage?.cache_read_input_tokens) || 0),
        out: f.out + (Number(usage?.output_tokens) || 0), searches: f.searches + (Number(usage?.server_tool_use?.web_search_requests) || 0),
        usd: r(f.usd + usd), auto: !!auto || !!f.auto,
      },
    },
  }
}

export function cleanBudget(b = {}) {
  const num = (v, d, max) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : d }
  return { autoUsd: num(b.autoUsd, DEFAULT_BUDGET.autoUsd, 100), totalUsd: num(b.totalUsd, DEFAULT_BUDGET.totalUsd, 500) }
}

/** May a call run now? → '' (yes) or the reason it may not (pure) */
export function budgetBlock(day = {}, budget = DEFAULT_BUDGET, { auto = false } = {}) {
  const b = cleanBudget(budget)
  if ((Number(day.usd) || 0) >= b.totalUsd) return 'total'
  if (auto && (Number(day.auto) || 0) >= b.autoUsd) return 'auto'
  return ''
}

// ── Server side: the rows in Supabase through REST (works from every function, no client needed) ──────────────────────
// the same names api/meta.js reads (the URL is often only VITE_SUPABASE_URL in Vercel)
const SB = () => ({ url: String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, ''), key: process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '' })
const H = key => ({ apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Accept: 'application/json' })
let cache = { day: '', row: null, budget: null, at: 0 }

async function readRows(day) {
  const { url, key } = SB()
  if (!url || !key) return null
  const r = await fetch(`${url}/rest/v1/app_settings?key=in.(${encodeURIComponent(`ai_usage:${day}`)},ai_budget)&select=key,value`, { headers: H(key), signal: AbortSignal.timeout(3000) })
  if (!r.ok) return null
  const rows = await r.json()
  return { row: rows.find(x => x.key === `ai_usage:${day}`)?.value || {}, budget: cleanBudget(rows.find(x => x.key === 'ai_budget')?.value || {}) }
}

/** Today's row and the caps (read at most once a minute per instance) */
export async function today({ fresh = false } = {}) {
  const day = ilDay()
  if (!fresh && cache.day === day && Date.now() - cache.at < 60e3 && cache.row) return { day, row: cache.row, budget: cache.budget }
  const got = await readRows(day).catch(() => null)
  if (got) cache = { day, row: got.row, budget: got.budget, at: Date.now() }
  return { day, row: got?.row || (cache.day === day ? cache.row : {}) || {}, budget: got?.budget || cache.budget || DEFAULT_BUDGET }
}

/** '' = go ahead; else why not ('auto' / 'total'). A failed read never blocks. */
export async function aiBlocked({ auto = false } = {}) {
  try { const { row, budget } = await today(); return budgetBlock(row, budget, { auto }) } catch { return '' }
}

/** Record one call (never throws, never blocks the answer for long) */
export async function recordAiUsage({ feature, auto = false, usage, model }) {
  if (!usage) return
  try {
    const { url, key } = SB()
    if (!url || !key) return
    const { day, row } = await today({ fresh: true })
    const next = addToDay(row, { feature, auto, usage, model })
    cache = { ...cache, day, row: next, at: Date.now() }
    await fetch(`${url}/rest/v1/app_settings?on_conflict=key`, {
      method: 'POST', headers: { ...H(key), Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ key: `ai_usage:${day}`, value: next, updated_at: new Date().toISOString() }), signal: AbortSignal.timeout(3000),
    })
  } catch {}
}

/** The last N days (the screen / the tick probe) — totals per day and per feature, no content */
export async function usageReport(days = 7) {
  const { url, key } = SB()
  if (!url || !key) return { error: 'no store' }
  const r = await fetch(`${url}/rest/v1/app_settings?key=like.ai_usage:*&select=key,value&order=key.desc&limit=${Math.min(60, days)}`, { headers: H(key), signal: AbortSignal.timeout(4000) })
  const rows = r.ok ? await r.json() : []
  const { budget } = await today().catch(() => ({ budget: DEFAULT_BUDGET }))
  return { budget, days: rows.map(x => ({ day: x.key.slice(9), usd: x.value?.usd || 0, auto: x.value?.auto || 0, calls: x.value?.calls || 0, features: x.value?.features || {} })) }
}
