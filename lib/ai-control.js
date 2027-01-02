// Every paid AI call of Afik, reported to the AI control center in the kurkoos-group admin (/admin?tab=ai): calls, tokens and
// dollars per job. Numbers only: never a lead, a message or a prompt. lib/ai-usage.js calls sendLive() in the background
// (waitUntil), so a request never waits for it, and nothing is sent while AI_CONTROL_SECRET is missing. The receiving side is
// server/ai-control.js (`ingest`) in the kurkoos-group repository; the AF-* ids are its registry (src/lib/aiControl/registry.js).

export const CONTROL_URL = 'https://www.kurkoos-group.co.il/api/ai-control'
export const SEND_TIMEOUT_MS = 5000
export const UNMETERED = '-unmetered'   // calls whose provider reported no usage: counted apart, their tokens and dollars are unknown

export const JOBS = {
  'lead-analyze': 'AF-LEAD-ANALYZE',
  'lead-research': 'AF-LEAD-RESEARCH',
  'callback-time': 'AF-CALLBACK-TIME',
  'name-proof': 'AF-NAME-PROOF',
  'wa-intel': 'AF-WA-INTEL',
  'chat-summary': 'AF-CHAT-SUMMARY',
  'doc-extract': 'AF-DOC-EXTRACT',
  'asset-classify': 'AF-ASSET-CLASSIFY',
  'market-titles': 'AF-MARKET-TITLES', 'market-words': 'AF-MARKET-WORDS',
  marketing: 'AF-MARKETING-ANGLES', 'marketing-auto': 'AF-MARKETING-ANGLES', 'marketing-angles': 'AF-MARKETING-ANGLES',
  'seo-ai': 'AF-SEO-AI', 'seo-ask': 'AF-SEO-AI', 'seo-pilot': 'AF-SEO-AI',
  probe: 'AF-PROBE',
  'wa-reply': 'AF-WA-REPLY',
  voice: 'AF-VOICE',
  other: 'AF-VOICE',   // until 2026-12-23 the voice processing was the one caller that named no feature
  transcribe: 'AF-TRANSCRIBE',
  'property-text': 'AF-PROPERTY-TEXT',
}
/** feature → the control center's job id. A feature nobody mapped gets its own AF- id, which shows there as "not assigned". */
export function jobOf(feature) {
  const f = String(feature || 'other').replace(new RegExp(`${UNMETERED}$`), '')
  return Object.hasOwn(JOBS, f) ? JOBS[f] : `AF-${f.toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'OTHER'}`.slice(0, 64)
}

const n = v => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : 0)
const r6 = v => Math.round(v * 1e6) / 1e6

/** The provider's usage object → its token counts alone, or null when it reported none */
export function cleanUsage(u) {
  if (!u || (u.input_tokens == null && u.output_tokens == null)) return null
  const out = { input_tokens: n(u.input_tokens), output_tokens: n(u.output_tokens) }
  for (const k of ['cache_creation_input_tokens', 'cache_read_input_tokens']) if (n(u[k])) out[k] = n(u[k])
  const searches = n(u.server_tool_use?.web_search_requests)
  if (searches) out.server_tool_use = { web_search_requests: searches }
  return out
}

/** One call → one event. Claude's dollars are computed there from the tokens; `usd` is sent only for a price it does not know. */
export function liveEvent({ feature, usage, model, provider = 'anthropic', usd = null, at = Date.now() }) {
  const u = cleanUsage(usage)
  return {
    job: jobOf(feature), provider, model: model || null, feature: feature || 'other', calls: 1, source: 'afik', at: new Date(at).toISOString(),
    ...(u ? { usage: u } : {}),
    ...(u && usd != null ? { cost_usd: usd, cost_basis: 'estimate' } : {}),
  }
}

export const controlSecret = (env = process.env) => String(env.AI_CONTROL_SECRET || '').trim()

/** Send events → 'off' (no secret) · 'sent' · 'unknown' (no answer in time: it may have arrived) · 'failed'. Never throws. */
export async function sendEvents(events, { secret = controlSecret(), fetchImpl = fetch, timeoutMs = SEND_TIMEOUT_MS } = {}) {
  if (!secret) return 'off'
  try {
    const r = await fetchImpl(CONTROL_URL, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${secret}` },
      body: JSON.stringify({ action: 'ingest', events }), signal: AbortSignal.timeout(timeoutMs),
    })
    if (!r.ok) return 'failed'
    const d = await r.json()
    return Number(d?.inserted) >= events.length ? 'sent' : 'failed'
  } catch (e) { return e?.name === 'TimeoutError' || e?.name === 'AbortError' ? 'unknown' : 'failed' }
}

/**
 * The stored days (usageReport) → one event per day and feature, for scripts/ai-control-history.mjs. A day's row holds every
 * call, `live` in it what was sent as it happened, and `unsent` (its own row) the live calls that did not get through:
 * total − live + unsent is exactly what the control center does not have. The dedupe key replaces the row when sent again.
 */
export function historyEvents(days = [], { now = Date.now() } = {}) {
  const out = []
  for (const d of days) {
    for (const [feature, f] of Object.entries(d.features || {})) {
      const back = d.unsent?.[feature] || {}
      const left = k => n(f[k]) - n(f.live?.[k]) + n(back[k])
      const calls = Math.round(left('calls'))
      if (calls <= 0) continue
      const unmetered = feature.endsWith(UNMETERED)
      out.push({
        job: jobOf(feature), provider: f.provider || 'anthropic', model: null, feature, calls, source: 'afik',
        at: new Date(Math.min(now, Date.parse(`${d.day}T09:00:00Z`))).toISOString(),   // noon in Israel: the right day in any season
        ...(unmetered ? {} : { usage: { input_tokens: Math.max(0, left('in')), output_tokens: Math.max(0, left('out')) }, cost_usd: r6(Math.max(0, left('usd'))), cost_basis: f.provider === 'openai' ? 'estimate' : 'reported' }),
        dedupe: `afik:${d.day}:${feature}`, reason: 'daily history',
      })
    }
  }
  return out
}
