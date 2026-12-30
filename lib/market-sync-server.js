// Marketplace Control Center, stage 1 — the server (rules: lib/market-sync.js). Storage = app_settings, no new table; properties stay theirs:
//   mkl:<account>:<key>  one ad, with its clicks per day and its changes       mka:<account>  one Facebook account and its last real check
//   mkt_sync             { every, defaultAccount, requestedAt, lastAt, statsAt, chats }   mkt_sync_runs   the last 60 syncs
//   mkt_chat_days        chats per ad title (a hash) per day, 60 days       mkt_agent            { token hash, beat }                                    mkt_agent_pair  a one-time pairing code (hash, 10 minutes)
// The local agent has a token of its own that opens only market-agent-*: no leads, no properties, no settings. No Facebook password is
// ever asked for or stored, and buyers' names and messages never get here.
import crypto from 'node:crypto'
import * as M from './market-sync.js'
import * as ML from './market-leads.js'
import * as MB from './market-board.js'
import * as MR from './market-replies.js'
import { claudeJson } from './claude-json.js'
import { sinceAll } from './market-since.js'

const L = 'mkl:', A = 'mka:', SET = 'mkt_sync', RUNS = 'mkt_sync_runs', AGENT = 'mkt_agent', PAIR = 'mkt_agent_pair', CHATS = 'mkt_chat_days'
export const RUNS_KEEP = 60, ONLINE_MS = 75 * 60e3
const iso = t => new Date(t).toISOString(), txt = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n)
const hash = v => crypto.createHash('sha256').update(String(v)).digest('hex')
const same = (a, b) => { const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || '')); return x.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y) }
async function get(c, key) { const { data, error } = await c.from('app_settings').select('value').eq('key', key).maybeSingle(); if (error) throw new Error(error.message); return data?.value ?? null }
async function put(c, key, value) { const { error } = await c.from('app_settings').upsert({ key, value, updated_at: iso(Date.now()) }, { onConflict: 'key' }); if (error) throw new Error(error.message) }
async function putMany(c, rows) { for (let i = 0; i < rows.length; i += 50) { const { error } = await c.from('app_settings').upsert(rows.slice(i, i + 50).map(([key, value]) => ({ key, value, updated_at: iso(Date.now()) })), { onConflict: 'key' }); if (error) throw new Error(error.message) } }
async function all(c, prefix) { const { data, error } = await c.from('app_settings').select('key,value').like('key', `${prefix}%`); if (error) throw new Error(error.message); return (data || []).map(r => r.value).filter(Boolean) }
async function props(deps) { const l = await deps.properties(); if (!Array.isArray(l) || !l.length) throw new Error('לא הצלחנו לקרוא את הנכסים מהמערכת'); return l }
const settingsOf = s => ({ every: M.cleanEvery(s?.every ?? 4), defaultAccount: txt(s?.defaultAccount, 30), requestedAt: s?.requestedAt || null, lastAt: s?.lastAt || null, statsAt: s?.statsAt || null, chats: s?.chats || null })
/** who takes the queue: 'ok' = the doorbell (agent/queue-watch.mjs) asks every 5 minutes and may start Claude · 'login' = it asks, but Claude isn't signed in · '' = only the daily visits */
export const runnerOf = (a, now) => (a?.beat?.runnerAt && now - Date.parse(a.beat.runnerAt) < ONLINE_MS ? a.beat.runner : '')
const agentView = (a, now) => ({ paired: !!a?.token, at: a?.beat?.at || null, online: !!a?.beat?.at && now - Date.parse(a.beat.at) < ONLINE_MS, chrome: a?.beat?.chrome || 'unknown', version: a?.beat?.version || '', runner: runnerOf(a, now) })

/** GET market → the whole screen */
export async function desk(c, deps, { now = Date.now() } = {}) {
  const [set, accounts, rows, runs, agent, properties, contacts, clicks, chatDays] = await Promise.all([get(c, SET), all(c, A), all(c, L), get(c, RUNS), get(c, AGENT), props(deps), readLeads(c).catch(() => null), readClicks(c).catch(() => null), get(c, CHATS)])
  const s = settingsOf(set), listings = M.assign(rows, properties), rep = M.report({ accounts, listings, properties, now })
  const leads = contacts ? ML.leadsPerAd(contacts, listings) : null
  const n = id => listings.filter(l => l.account === id && l.status !== 'gone')
  return {
    settings: s, agent: agentView(agent, now), due: M.syncDue(s, now), report: rep, runs: (runs || []).slice(0, 20),
    accounts: accounts.map(a => ({ ...a, shown: M.shownStatus(a, now), listings: n(a.id).length, properties: new Set(n(a.id).filter(l => l.pid).map(l => l.pid)).size, isDefault: s.defaultAccount === a.id })),
    listings: listings.sort((x, y) => String(y.listedAt).localeCompare(String(x.listedAt))).map(l => { const link = l.kind === 'property' ? ML.linkOf(l) : '', ck = clicks?.[ML.adTag(l)]; return { ...l, link, linkIn: ML.linkIn(l, ck), linkClicks: clicks ? Number(ck?.total) || 0 : null, leads: leads ? leads.byAd[ML.adRef(l)] || { total: 0, link: 0, person: 0, qualified: 0, last: '', ids: [] } : null } }),
    leads: leads && { total: leads.total, loose: leads.loose.length, people: contacts.map(x => ({ x, s: ML.sourceOf(x, listings) })).filter(r => r.s.market).map(({ x, s: src }) => ({ id: String(x.id), name: txt(x.crm_data?.name || x.name, 80), at: x.created_at, stage: x.crm_data?.leadStatus || 'new', good: ML.isQualified(x), ref: src.ref, how: src.how, pid: src.pid })).sort((a, b) => String(b.at).localeCompare(String(a.at))) },
    properties: properties.map(p => ({ id: String(p.id), title: p.title || '', street: p.street || '', city: p.location || '', price: M.priceOf(p), status: p.status || '', onMarket: M.onMarket(p), image: (p.images || []).find(u => /^https:/.test(String(u))) || '', images: (p.images || []).filter(u => /^https:/.test(String(u))).slice(0, 12), type: txt(p.type, 40), rooms: txt(p.rooms, 10), size: txt(p.size, 12), rent: p.txType === 'rent', facts: MR.adFacts(p), chats: s.chats ? s.chats.byProperty?.[String(p.id)] || 0 : null })),
    since: sinceAll(listings, { now }),
    board: Object.fromEntries(MB.PERIODS.map(days => [days, MB.board({ properties, listings, leads: contacts, clicks, chatDays, days, now })])),
    at: iso(now),
  }
}

// the leads an ad may have brought (a tracking link, or a person's choice) — nobody else's lead is read here
async function readLeads(c) {
  const page = async add => { const out = []; for (let i = 0; i < 10000; i += 500) { const { data, error } = await add(c.from('contacts').select('id,name,created_at,crm_data')).order('id').range(i, i + 499); if (error) throw new Error(error.message); out.push(...(data || [])); if ((data || []).length < 500) break } return out }
  const both = (await Promise.all([page(q => q.like('crm_data->origin->utm->>utm_content', 'ad-%')), page(q => q.not('crm_data->marketAd', 'is', null))])).flat()
  return [...new Map(both.map(l => [String(l.id), l])).values()]
}
/** clicks of every ad's own link, by the ad's code: an ad that moved to another property keeps the clicks of its earlier link */
async function readClicks(c) {
  const { data, error } = await c.from('app_settings').select('key,value').like('key', 'adclk:%-%')
  if (error) throw new Error(error.message)
  const out = {}
  for (const r of data || []) { const ad = r.key.split('-')[1]; if (!ad) continue; const o = (out[ad] ||= { total: 0, days: {} }); o.total += Number(r.value?.total) || 0; for (const [d, n] of Object.entries(r.value?.days || {})) o.days[d] = (o.days[d] || 0) + (Number(n) || 0) }
  return out
}
/** GET market-ads → the office's ads, for the choice on a lead card */
export async function pick(c, deps) {
  const properties = await props(deps), by = new Map(properties.map(p => [String(p.id), p]))
  return { ads: M.assign(await all(c, L), properties).filter(l => l.kind !== 'personal').sort((x, y) => Number(M.isOpen(y)) - Number(M.isOpen(x)) || String(y.listedAt).localeCompare(String(x.listedAt)))
    .map(l => { const p = by.get(l.pid); return { ref: ML.adRef(l), tag: ML.adTag(l), account: l.account, key: l.key, title: l.title, pid: l.pid, property: p ? [p.street, p.location].filter(Boolean).join(', ') || p.title || '' : '', status: l.status, listedAt: l.listedAt, price: l.price } }) }
}

/** POST market-action { op } — the office: tie an ad to a property, mark it as not ours, undo, the default account, ask for a sync */
export async function act(c, deps, b = {}, { by = 'admin', now = Date.now() } = {}) {
  if (b.op === 'assign') {
    const key = `${L}${txt(b.account, 30)}:${txt(b.key, 60)}`, l = await get(c, key)
    if (!l) return { error: 'המודעה לא נמצאה' }
    if (b.pid && !(await props(deps)).some(p => String(p.id) === String(b.pid))) return { error: 'הנכס לא נמצא' }
    const how = { how: 'person', by: txt(by, 40), decidedAt: iso(now) }
    const next = b.pid ? { ...l, ...how, pid: String(b.pid), kind: 'property' } : b.kind === 'personal' ? { ...l, ...how, pid: '', kind: 'personal' } : b.kind === 'unassigned' ? { ...l, ...how, pid: '', kind: 'unassigned' } : { ...l, how: '', pid: '', kind: '' }
    await put(c, key, next)
    return { ok: true }
  }
  if (b.op === 'linked') {   // the tracking link was put in the ad's text (or taken out)
    const key = `${L}${txt(b.account, 30)}:${txt(b.key, 60)}`, l = await get(c, key)
    if (!l) return { error: 'המודעה לא נמצאה' }
    await put(c, key, { ...l, linkedAt: b.on ? iso(now) : null })
    return { ok: true }
  }
  const s = settingsOf(await get(c, SET))
  if (b.op === 'default') { if (!(await get(c, A + txt(b.account, 30)))) return { error: 'החשבון לא נמצא' }; await put(c, SET, { ...s, defaultAccount: txt(b.account, 30) }); return { ok: true } }
  if (b.op === 'request') { await put(c, SET, { ...s, requestedAt: iso(now) }); return { ok: true } }
  return { error: 'פעולה לא מוכרת' }
}
/** POST market-settings (managers) { every } · { pair: true } → a one-time code · { unpair: true } */
export async function settings(c, b = {}, { now = Date.now() } = {}) {
  if (b.pair) { const code = crypto.randomBytes(15).toString('base64url'); await put(c, PAIR, { h: hash(code), until: now + 10 * 60e3 }); return { code, minutes: 10 } }
  if (b.unpair) { await put(c, AGENT, { token: null, beat: null }); return { ok: true } }
  const s = settingsOf(await get(c, SET))
  if (b.every != null) s.every = M.cleanEvery(b.every)
  await put(c, SET, s)
  return { ok: true, settings: s }
}

// ── the local agent ────────────────────────────────────────────────────────────────────────────────
/** one try per code: a wrong guess burns it too */
export async function pair(c, code, { now = Date.now() } = {}) {
  const p = await get(c, PAIR)
  if (!p) return null
  await c.from('app_settings').delete().eq('key', PAIR)
  if (now > p.until || !same(p.h, hash(code))) return null
  const token = crypto.randomBytes(32).toString('base64url')
  await put(c, AGENT, { token: hash(token), pairedAt: iso(now), beat: null })
  return token
}
export async function agentOk(c, token) { const a = await get(c, AGENT); return !!token && !!a?.token && same(a.token, hash(token)) }
export const beat = async (c, b, now) => { const a = (await get(c, AGENT)) || {}; await put(c, AGENT, { ...a, beat: { at: iso(now), chrome: ['ok', 'closed', 'signed-out', 'blocked'].includes(b.chrome) ? b.chrome : a.beat?.chrome || 'unknown', version: txt(b.version, 20), runner: ['ok', 'login'].includes(b.runner) ? b.runner : a.beat?.runner || '', runnerAt: b.runner ? iso(now) : a.beat?.runnerAt || null } }) }

/** POST market-agent-beat → is a sync due · POST market-agent-sync → one account's read */
export async function agent(c, deps, what, b = {}, { now = Date.now() } = {}) {
  // only the agent's own visit asks this way (the doorbell calls `ready`): it is the one that may take an upload
  if (what === 'beat') { await beat(c, b, now); await put(c, 'market_visit', { at: iso(now) }); const s = settingsOf(await get(c, SET)); return { ok: true, due: M.syncDue(s, now), stats: M.statsDue(s, now), every: s.every } }
  if (what !== 'sync') return { error: 'פעולה לא מוכרת' }
  const id = /^\d{5,25}$/.test(String(b.account?.id || '')) ? String(b.account.id) : ''
  const checks = M.cleanChecks(b.checks), blocked = b.blocked === true
  await beat(c, { ...b, chrome: blocked ? 'blocked' : checks.chrome === false || checks.extension === false ? 'closed' : checks.facebook === false ? 'signed-out' : checks.facebook ? 'ok' : 'unknown' }, now)
  const runs = (await get(c, RUNS)) || [], s = settingsOf(await get(c, SET))
  const log = async run => { const r = { at: iso(now), account: id, ...run }; await put(c, RUNS, [r, ...runs].slice(0, RUNS_KEEP)); return r }
  const status = M.statusOf(checks, { blocked })
  // which account it is wasn't proven: nothing is written on any account, only the failed try
  if (!id || checks.identity !== true) return { ok: false, run: await log({ ok: false, status, note: txt(b.note, 300) || 'החשבון לא זוהה' }) }
  const prev = (await get(c, A + id)) || { id, firstSeen: iso(now) }
  const acc = { ...prev, name: txt(b.account.name, 80) || prev.name || id, type: b.account.type === 'page' ? 'page' : 'profile', status, checks, checkedAt: iso(now), note: txt(b.note, 300) }
  if (status !== 'connected' || !Array.isArray(b.listings)) { await put(c, A + id, acc); return { ok: false, run: await log({ ok: false, status, note: acc.note || M.ACCOUNT_STATUS[status].he }) } }

  const [stored, properties] = await Promise.all([all(c, `${L}${id}:`), props(deps)])
  const readable = b.listings.filter(x => txt(x?.title, 10)), odd = M.suspicious(readable.length, stored)
  const complete = b.complete === true && !odd
  const r = M.reconcile({ stored, incoming: readable, account: id, complete, now })
  const per = MB.addPeriods(r.next, b.periods, now)
  r.next = per.rows
  // only rows that were read or left the list are written, with a person's decision kept as it is now
  const touched = r.next.filter(l => l.seenAt === iso(now) || r.gone.includes(l.key))
  const pics = await keepPics(c, deps, id, touched)
  await putMany(c, touched.map(l => [`${L}${id}:${l.key}`, l]))
  const listings = M.assign(r.next, properties)
  const ins = b.insights && Number.isFinite(Number(b.insights.days)) ? { days: Number(b.insights.days), clicks: num(b.insights.clicks), saves: num(b.insights.saves), shares: num(b.insights.shares), followers: num(b.insights.followers), at: iso(now) } : prev.insights || null
  await put(c, A + id, { ...acc, insights: ins, syncedAt: iso(now), complete })
  const chats = Array.isArray(b.chats) ? { ...M.chatCounts(b.chats, listings, properties), complete: b.chatsComplete === true, at: iso(now) } : s.chats
  if (Array.isArray(b.chats) && b.chatsComplete === true) await put(c, CHATS, MB.addChatDay(await get(c, CHATS), b.chats, now))
  const rep = M.report({ accounts: [acc], listings, properties, now })
  const run = await log({ ok: true, status, complete, partial: !complete, note: odd ? `נקראו ${readable.length} מודעות מתוך ${stored.filter(x => x.status !== 'gone').length} שהיו. הסריקה לא נחשבת מלאה` : acc.note,
    read: readable.length, skipped: Math.max(0, Number(b.expected || 0) - readable.length) || 0, added: r.added.length, changed: r.changed.length, gone: r.gone.length, matched: rep.matched, unassigned: rep.unassigned.length, without: rep.without.length, duplicates: rep.duplicates.length, personal: rep.personal, chats: chats?.at === iso(now) ? chats.total : null, stats: Array.isArray(b.periods) ? per.used : null, statsSkipped: per.skipped, pics })
  // a partial read doesn't answer a request and doesn't push the next one away
  await put(c, SET, { ...settingsOf(await get(c, SET)), chats, ...(complete ? { lastAt: iso(now) } : {}), ...(complete && per.used > 0 ? { statsAt: iso(now) } : {}), defaultAccount: s.defaultAccount || id })
  return { ok: true, run }
}
// ── the ads' own photos ─────────────────────────────────────────────────────────────────────────────────────────────────────
// Facebook's photo addresses are signed and expire in days, so the first photo of every ad is copied once into our storage
// (a small JPEG, a year's cache) and the row keeps that address. The same photo (its file name) is never copied twice.
export async function keepPics(c, deps, account, rows, { max = 20, ms = 9000 } = {}) {
  const due = M.picsDue(rows, max), out = { kept: 0, failed: 0 }
  const one = async l => {
    const key = M.picKey(l.pic), path = `market/${account}/${String(l.key).replace(/[^\w-]/g, '')}-${key.replace(/\.\w+$/, '')}.jpg`
    try {
      const fetcher = deps.fetch || fetch
      const get = async u => { const r = await fetcher(u, { signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error(`HTTP ${r.status}`); const b = Buffer.from(await r.arrayBuffer()); if (b.length < 500 || b.length > 3e6) throw new Error('size'); return b }
      // through the image CDN first (a 600 px JPEG), else the file as Facebook serves it
      const buf = await get(`https://wsrv.nl/?url=${encodeURIComponent(l.pic)}&w=600&h=600&fit=inside&output=jpg&q=80`).catch(() => get(l.pic))
      const st = (deps.storage || (() => c.storage))().from('property-media')
      const { error } = await st.upload(path, buf, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: true })
      if (error) throw new Error(error.message)
      l.thumb = st.getPublicUrl(path).data.publicUrl; l.thumbKey = key; out.kept++
    } catch { out.failed++ }
  }
  for (let i = 0; i < due.length; i += 4) await Promise.all(due.slice(i, i + 4).map(one))
  for (const l of rows) delete l.pic   // the signed address itself is never stored
  return out
}
const num = v => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Math.max(0, Math.round(Number(v))))

// ── replies and titles (lib/market-replies.js) ───────────────────────────────────────────────────────────────────────────
const REPLIES_KEY = 'market_replies'
/** GET: the office's edits of the reply templates · POST { ops }: change them (every ad shares them) */
export async function replies(c, b = null) {
  const cur = (await get(c, REPLIES_KEY)) || {}
  if (!b) return { edits: cur }
  const next = MR.applyReplyOps(cur, b.ops)
  await put(c, REPLIES_KEY, next)
  return { edits: next }
}
/** POST market-titles { pid, ref }: title ideas by Claude (a person's click), checked against the record, next to our own titles by clicks a day */
export async function titles(c, deps, b = {}, { now = Date.now() } = {}) {
  const pid = String(b.pid || ''), p = (await deps.properties()).find(x => String(x.id) === pid)
  if (!p) return { error: 'הנכס לא נמצא במערכת' }
  const listings = await all(c, 'mkl:'), ad = listings.find(l => `${l.account}:${l.key}` === String(b.ref || '')) || null
  const f = MR.adFacts(p), worked = MR.workedTitles(listings, { now })
  const r = await claudeJson({ system: 'אתם קופירייטר נדל"ן ותיק בישראל שכותב כותרות למרקטפלייס של פייסבוק. כותבים רק עובדות שניתנו, בעברית טבעית.', user: MR.titlesPrompt(p, f, { current: ad?.title || '', clicks: ad?.clicks ?? null, worked }),
    schema: MR.TITLES_SCHEMA, model: 'claude-sonnet-5-5', effort: 'low', maxTokens: 4000, timeout: 50000, feature: 'market-titles' })
  if (r.error) return { error: r.error, code: r.code }
  return { titles: MR.cleanTitles(r.data?.titles, p, f).filter(x => !x.warn.some(w => /מספר שלא|ארוכה/.test(w))) }
}
