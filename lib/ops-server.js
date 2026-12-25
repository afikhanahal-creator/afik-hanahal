// Reads what the "מאחורי הקלעים" screen shows (rules: lib/ops.js). GET /api/meta/ops — any admin login, 45 s cache per instance.
// Counts only (HEAD requests), never whole tables: the free plan's egress is small. A read that fails is null, not 0.
// The jobs that leave no trace of their own write a heartbeat: beat(client, 'tick' | 'panel' | 'daily', …) → app_settings `ops_beat:<id>`.
import { aiSummary, attention, dayStart, jobStates, supabaseSummary } from './ops.js'
import { usageReport } from './ai-usage.js'

export async function beat(client, id, { ok = true, note = '', ms = 0 } = {}) {
  try { await client.from('app_settings').upsert({ key: `ops_beat:${id}`, value: { at: new Date().toISOString(), ok, note: String(note || '').slice(0, 160), ms }, updated_at: new Date().toISOString() }) } catch {}
}

const safe = p => Promise.resolve(p).then(v => v, () => null)
let cache = { at: 0, v: null }

export async function opsReport(client, { now = Date.now(), fresh = false } = {}) {
  if (!fresh && cache.v && now - cache.at < 45e3) return cache.v
  const t0 = dayStart(now), y0 = dayStart(now, 1), w0 = dayStart(now, 6)
  const count = async (table, col, from, to, f = q => q) => {
    let q = f(client.from(table).select('*', { count: 'exact', head: true })).gte(col, from)
    if (to) q = q.lt(col, to)
    const { count: n, error } = await q
    return error ? null : n
  }
  const three = (table, col, f) => Promise.all([safe(count(table, col, t0, null, f)), safe(count(table, col, y0, t0, f)), safe(count(table, col, w0, null, f))]).then(([today, yesterday, week]) => ({ today, yesterday, week }))
  const value = async (key, path = '') => { const { data, error } = await client.from('app_settings').select(path ? `v:value->${path}` : 'v:value').eq('key', key).maybeSingle(); if (error) throw error; return data?.v ?? undefined }
  const latest = async (kind, cols = 'at,summary') => { const { data, error } = await client.from('seo_runs').select(cols).eq('kind', kind).order('id', { ascending: false }).limit(1).maybeSingle(); if (error) throw error; return data || undefined }

  const [leads, waIn, waPhone, waSystem, autoSent, failed, docsSent, docsSigned, beats, meta, lastIn, crawl, ai1, ga, gsc, assets, market, quota, usage, aiRep, autoRows, docRows, bookings, logins] = await Promise.all([
    three('contacts', 'created_at'),
    three('wa_messages', 'ts', q => q.eq('direction', 'in')),
    three('wa_messages', 'ts', q => q.eq('direction', 'out').eq('by_api', false)),
    three('wa_messages', 'ts', q => q.eq('direction', 'out').eq('by_api', true)),
    three('automation_log', 'created_at', q => q.eq('ok', true).neq('by', 'manual')),
    three('automation_log', 'created_at', q => q.eq('ok', false)),
    three('document_events', 'at', q => q.in('type', ['sent_whatsapp', 'sent_email'])),
    three('document_events', 'at', q => q.eq('type', 'signed')),
    safe(client.from('app_settings').select('key,value').like('key', 'ops_beat:%').then(r => (r.error ? null : Object.fromEntries((r.data || []).map(x => [x.key.slice(9), x.value]))))),
    safe(value('meta_webhook_log', 'last')),
    safe(client.from('wa_messages').select('ts').eq('direction', 'in').order('ts', { ascending: false }).limit(1).maybeSingle().then(r => { if (r.error) throw r.error; return r.data || undefined })),
    safe(latest('crawl')), safe(latest('ai')), safe(latest('ga')), safe(latest('gsc')),
    safe(value('asset_sync', 'lastRun')), safe(value('mkt_sync', 'lastAt')), safe(value('green_quota')),
    safe(client.rpc('afik_usage').then(r => (r.error ? null : r.data))),
    safe(usageReport(14)),
    safe(client.from('automation_log').select('created_at,lead_id,name,rule_key,ok,error,by').order('id', { ascending: false }).limit(15).then(r => (r.error ? null : r.data))),
    safe(client.from('document_events').select('at,type,document_id,documents(number)').in('type', ['sent_whatsapp', 'sent_email', 'opened', 'signed', 'partial_signed', 'send_failed', 'expired']).order('id', { ascending: false }).limit(12).then(r => (r.error ? null : r.data))),
    safe(value('booking_log')), safe(value('admin_login_log', 'list')),
  ])
  const b = id => (beats ? beats[id] : null)
  const at = x => (x === null ? null : x ? { at: typeof x === 'string' ? x : x.at || x.ts } : undefined)
  const jobs = jobStates({
    tick: b('tick'), panel: b('panel'), daily: b('daily'), meta: at(meta), wa: at(lastIn), seo: at(crawl), market: at(market),
    assets: assets ? { at: assets.at, ok: !(assets.failed > 0), note: assets.pending ? `${assets.pending} קבצים ממתינים` : '' } : at(assets),
  }, now)
  const bk = Array.isArray(bookings) ? bookings : bookings === null ? null : []
  const inDay = (list, from, to) => (list ? list.filter(x => x.at >= from && (!to || x.at < to)).length : null)
  const activity = { leads, waIn, waPhone, waSystem, autoSent, failed, docsSent, docsSigned, bookings: { today: inDay(bk, t0), yesterday: inDay(bk, y0, t0), week: inDay(bk, w0) } }
  const ai = aiSummary(aiRep, now), supabase = supabaseSummary(usage)
  const c = crawl?.summary
  const seo = c ? { at: crawl.at, score: c.score ?? null, pages: c.pages ?? null, p0: c.p0 ?? c.counts?.P0 ?? c.bySeverity?.P0 ?? null, broken: c.broken ?? null, organic: ga?.summary?.organic || null, aiVisits: ga?.summary?.aiTotal || null, gsc: gsc?.summary?.totals || null, lastAi: ai1?.at || null } : null
  const events = [
    ...(autoRows || []).map(r => ({ at: r.created_at, kind: r.ok ? 'message' : 'failed', name: r.name || '', leadId: r.lead_id, rule: r.rule_key || '', auto: r.by !== 'manual' })),
    ...(docRows || []).map(r => ({ at: r.at, kind: `doc_${r.type}`, name: r.documents?.number || '' })),
    ...(bk || []).slice(-10).map(x => ({ at: x.at, kind: 'booking', name: x.name || '' })),
    ...(Array.isArray(logins) ? logins : []).filter(x => x.ok && !['link-sent', 'password-changed', 'user-created'].includes(x.via)).slice(-8).map(x => ({ at: x.at, kind: 'login', name: x.user === 'owner' ? '' : x.user || '' })),
  ].filter(x => x.at).map(x => ({ ...x, at: new Date(x.at).toISOString() })).sort((x, y) => (x.at < y.at ? 1 : -1)).slice(0, 25)
  const quotaNow = quota ? { exceeded: !!quota.blocked } : null
  const out = { at: new Date(now).toISOString(), activity, jobs, ai, supabase, seo, events, attention: attention({ jobs, ai, supabase, activity, quota: quotaNow, seo }) }
  cache = { at: now, v: out }
  return out
}
