// Afik Hanahal Marketplace AI — phase 1: the ads registry, tracking links, refresh cycles and the numbers (2026-12-15 — the office:
// "an automatic marketing manager inside the CRM: knows every property, manages the ads, refreshes old ones, manages photos,
// measures what brings inquiries"). Pure rules, shared by the server (lib/ads-server.js) and the screen (src/AdsTab.jsx); tested
// in lib/ads.test.mjs.
//
// An "ad" = one property on one channel (`<property id>:<platform>`), with every version that went out (text, photos, link, price,
// who) — a copy is kept before anything is removed or replaced. Facts are never invented: clicks come from our own tracking links
// (`/m/<code>`), leads from the CRM (the link's utm_content), reach and engagement from Meta's own API for the page / Instagram.
// The four are different events and are never added together. Nothing touches a logged-in Facebook / Yad2 account: Marketplace,
// Yad2 and Google are refreshed by a person with a ready package (the browser agent the proposal mentioned is not built).

export const DAY = 864e5
/** the channels an ad can live on (the Marketing Center's platforms minus the site and WhatsApp messages) */
export const AD_CHANNELS = {
  fb_market: { he: 'Facebook Marketplace', short: 'Marketplace', letter: 'm', api: false, tracked: true, src: 'facebook', medium: 'marketplace', removable: false },
  fb_page: { he: 'עמוד הפייסבוק', short: 'Facebook', letter: 'f', api: true, tracked: true, src: 'facebook', medium: 'social', removable: true },
  instagram: { he: 'Instagram', short: 'Instagram', letter: 'i', api: true, tracked: false, src: 'instagram', medium: 'social', removable: false },
  yad2: { he: 'יד2', short: 'יד2', letter: 'y', api: false, tracked: false, src: 'yad2', medium: 'listing', removable: false },
  gbp: { he: 'Google Business Profile', short: 'Google', letter: 'g', api: false, tracked: true, src: 'google', medium: 'business', removable: false },
  whatsapp: { he: 'WhatsApp', short: 'WhatsApp', letter: 'w', api: true, tracked: true, src: 'whatsapp', medium: 'message', removable: false, notAd: true },
}
export const AD_CHANNEL_IDS = Object.keys(AD_CHANNELS).filter(k => !AD_CHANNELS[k].notAd)
const LETTER_TO = Object.fromEntries(Object.entries(AD_CHANNELS).map(([k, v]) => [v.letter, k]))
export const REFRESH_DAYS = [0, 3, 5, 7, 14]
export const VERSIONS_MAX = 12
export const ORIGIN = 'https://www.afikhanahal.co.il'

// ── tracking links ─────────────────────────────────────────────────────────────────────────────────────────────────
/** the short code of a property on a channel: the id in base 36 + the channel's letter ("1765…" + fb_page → "mj3k9f") */
export function adCode(pid, platform) {
  const n = Number(String(pid || '').replace(/\D/g, ''))
  const ch = AD_CHANNELS[platform]
  if (!n || !ch) return ''
  return `${n.toString(36)}${ch.letter}`
}
/** a Marketplace ad's own link adds the ad after a dash ("mj3k9fm-7k2a", lib/market-leads.js): `base` = the property on the channel, `ad` = that ad */
export function parseCode(code) {
  const m = /^([0-9a-z]{2,14})([a-z])(?:-([0-9a-z]{2,8}))?$/.exec(String(code || '').toLowerCase().trim())
  if (!m || !LETTER_TO[m[2]] || (m[3] && m[2] !== 'm')) return null
  const pid = parseInt(m[1], 36)
  if (!Number.isSafeInteger(pid) || pid <= 0) return null
  const base = `${m[1]}${m[2]}`
  return { pid: String(pid), platform: LETTER_TO[m[2]], code: m[3] ? `${base}-${m[3]}` : base, ...(m[3] ? { base, ad: m[3] } : {}) }
}
export const trackUrl = (pid, platform, origin = ORIGIN) => { const c = adCode(pid, platform); return c ? `${origin}/m/${c}` : '' }
/** the link that goes into an ad's text: the tracking link on a channel that shows a clickable link, else the property's page */
export function adLink(pageLink, platform, pid, origin = ORIGIN) {
  if (!pageLink) return ''
  return AD_CHANNELS[platform]?.tracked ? trackUrl(pid, platform, origin) || pageLink : pageLink
}
/** where a tracking link sends the reader: the property's page with the ad's UTM (the site keeps it on the lead it makes) */
export function goTarget(code, origin = ORIGIN, lang = '') {
  const c = parseCode(code)
  if (!c) return `${origin}/properties/`
  const ch = AD_CHANNELS[c.platform]
  const q = new URLSearchParams({ utm_source: ch.src, utm_medium: ch.medium, utm_campaign: `prop-${c.pid}`, utm_content: `ad-${c.code}`, ...(lang === 'en' ? { lang } : {}) })
  return `${origin}/p/${c.pid}?${q}`
}
const BOTS = /bot|crawl|spider|slurp|facebookexternalhit|facebot|meta-externalagent|whatsapp|telegram|twitter|linkedin|preview|embed|curl|wget|python|node-fetch|axios|headless|lighthouse|pingdom|monitor|skype|discord|slack|google-?(read|image|site)/i
/** a link preview, a crawler or a script — counted apart, never as a click */
export const isBot = ua => !ua || BOTS.test(String(ua))
const ymd = t => new Date(t + 2 * 3600e3).toISOString().slice(0, 10)   // a day in Israel (close enough for daily counts)
/** one click into the code's row `{ total, days: { 'YYYY-MM-DD': n }, last, bots }` (120 days kept) */
export function addClick(row = {}, now = Date.now(), bot = false) {
  const r = { total: Number(row.total) || 0, days: { ...(row.days || {}) }, bots: Number(row.bots) || 0, last: row.last || null, first: row.first || null }
  if (bot) { r.bots++; return r }
  const d = ymd(now)
  r.total++; r.days[d] = (r.days[d] || 0) + 1; r.last = new Date(now).toISOString(); r.first ||= r.last
  const keep = Object.keys(r.days).sort().slice(-120)
  r.days = Object.fromEntries(keep.map(k => [k, r.days[k]]))
  return r
}
/** the clicks of every link of a property on a channel as one row (`{ code: row }` → `{ base: row }`): a Marketplace ad's own link too */
export function clicksByBase(rows = {}) {
  const out = {}
  for (const [code, row] of Object.entries(rows)) {
    const k = parseCode(code)?.base || code, a = out[k]
    if (!a) { out[k] = row; continue }
    const days = { ...(a.days || {}) }
    for (const [d, n] of Object.entries(row?.days || {})) days[d] = (days[d] || 0) + (Number(n) || 0)
    out[k] = { total: (Number(a.total) || 0) + (Number(row?.total) || 0), bots: (Number(a.bots) || 0) + (Number(row?.bots) || 0), days, last: [a.last, row?.last].filter(Boolean).sort().pop() || null, first: [a.first, row?.first].filter(Boolean).sort()[0] || null }
  }
  return out
}
/** clicks of a row between two times (by day) */
export function clicksBetween(row, from = 0, to = Infinity) {
  let n = 0
  for (const [d, v] of Object.entries(row?.days || {})) { const t = Date.parse(`${d}T12:00:00Z`); if (t >= from - DAY / 2 && t < to + DAY / 2) n += Number(v) || 0 }
  return n
}

// ── the registry ───────────────────────────────────────────────────────────────────────────────────────────────────
export const adKey = (pid, platform) => `${String(pid).replace(/\D/g, '')}:${platform}`
export const STATUS = {
  live: { he: 'פעילה', tone: 'green' },
  due: { he: 'ממתינה לרענון', tone: 'amber' },
  paused: { he: 'מושהית', tone: 'mute' },
  stop: { he: 'לעצור: הנכס לא בשיווק', tone: 'red' },
  removed: { he: 'הוסרה', tone: 'mute' },
}
const clip = (s, n) => String(s || '').slice(0, n)
/** a version of an ad — what went out, as it went out */
export function versionOf(entry = {}, extra = {}) {
  return { at: entry.at || new Date().toISOString(), text: clip(entry.text, 3000), media: (entry.media || []).filter(u => typeof u === 'string').slice(0, 10), url: clip(entry.url, 400),
    externalId: clip(entry.externalId, 120), by: clip(entry.by || 'admin', 20), price: Number(extra.price) || 0, refresh: !!extra.refresh, angle: clip(extra.angle, 30) }
}
/** a publish / a manual mark (Marketing Center's history entry) → the ad, created or with one more version */
export function applyPublish(ad, { pid, platform, entry, property = null, now = Date.now(), refresh = false, angle = '' }) {
  const prev = ad || { key: adKey(pid, platform), pid: String(pid), platform, status: 'live', refreshDays: 0, auto: false, versions: [], createdAt: new Date(now).toISOString() }
  const price = Number(property?.price) || Number(property?._realPrice) || 0
  const v = versionOf({ ...entry, at: entry.at || new Date(now).toISOString() }, { price, refresh, angle })
  // the same post recorded twice (the agent's record + a retry) is one version
  if (prev.versions.some(x => (v.externalId && x.externalId === v.externalId) || (!refresh && x.at === v.at && x.text === v.text))) return prev
  const versions = [...prev.versions, v].slice(-VERSIONS_MAX)
  return { ...prev, title: clip(property?.title || prev.title, 160), status: 'live', publishedAt: v.at, firstAt: prev.firstAt || v.at, url: v.url || prev.url || '', externalId: v.externalId || '',
    price, versions, prepared: null, dueSince: null, removedAt: null, updatedAt: new Date(now).toISOString() }
}
/** the ad's settings the office changes: refresh cycle, automatic publish (API channels only), paused */
export function cleanAdSettings(ad, patch = {}) {
  const out = { ...ad }
  if (patch.refreshDays != null) out.refreshDays = REFRESH_DAYS.includes(Number(patch.refreshDays)) ? Number(patch.refreshDays) : 0
  if (patch.auto != null) out.auto = !!patch.auto && !!AD_CHANNELS[ad.platform]?.api
  if (patch.paused != null) out.status = patch.paused ? 'paused' : (ad.status === 'paused' ? 'live' : ad.status)
  return out
}
export const DEFAULT_ADS_SETTINGS = { paused: false, defaultRefresh: 0, notify: true }
export function cleanAdsSettings(s = {}) {
  return { paused: !!s.paused, defaultRefresh: REFRESH_DAYS.includes(Number(s.defaultRefresh)) ? Number(s.defaultRefresh) : 0, notify: s.notify !== false, backfilled: !!s.backfilled, pausedAt: s.paused ? (s.pausedAt || new Date().toISOString()) : null }
}

// ── refresh cycles ─────────────────────────────────────────────────────────────────────────────────────────────────
const propSold = p => ['נמכר', 'הושכר'].includes(String(p?.status || '').trim())
/** may this ad stay up at all? → '' or why not */
export function stopReason(property) {
  if (!property) return 'הנכס נמחק מהמערכת'
  if (propSold(property)) return `הנכס ${String(property.status).trim()}`
  if (property.published === false) return 'הנכס מוסתר באתר'
  return ''
}
export const ageDays = (ad, now = Date.now()) => ad?.publishedAt ? Math.floor((now - Date.parse(ad.publishedAt)) / DAY) : 0
/** the refresh is due: a live ad with a cycle whose time has come */
export function refreshDue(ad, now = Date.now()) {
  if (!ad || !['live', 'due'].includes(ad.status) || !ad.refreshDays || !ad.publishedAt) return false
  return now - Date.parse(ad.publishedAt) >= ad.refreshDays * DAY - 3600e3
}
export const nextRefreshAt = ad => (ad?.refreshDays && ad.publishedAt ? new Date(Date.parse(ad.publishedAt) + ad.refreshDays * DAY).toISOString() : null)
/**
 * Before a refresh goes out: stop = never (the property is sold / hidden / gone, everything paused, another live ad of the same
 * property on the same channel); approve = only with a person's approval (the price changed since the last version); ok otherwise.
 */
export function refreshChecks(ad, { property, ads = [], settings = {}, now = Date.now() } = {}) {
  const stop = [], approve = []
  if (settings.paused) stop.push('כל פעולות הסוכן מושהות')
  if (ad.status === 'paused') stop.push('המודעה מושהית')
  const why = stopReason(property)
  if (why) stop.push(why)
  const dup = ads.filter(a => a.key !== ad.key && a.pid === ad.pid && a.platform === ad.platform && ['live', 'due'].includes(a.status))
  if (dup.length) stop.push('יש עוד מודעה פעילה לאותו נכס באותו ערוץ')
  const last = ad.versions?.[ad.versions.length - 1]
  const price = Number(property?.price) || Number(property?._realPrice) || 0
  if (last?.price && price && last.price !== price) approve.push(`המחיר השתנה מאז הפרסום (${last.price.toLocaleString('en-US')} → ${price.toLocaleString('en-US')})`)
  if (ad.prepared?.at && now - Date.parse(ad.prepared.at) > 7 * DAY) approve.push('הגרסה החדשה הוכנה לפני יותר משבוע')
  return { ok: !stop.length && !approve.length, stop, approve }
}
const norm = u => String(u || '').split('?')[0]
/** photos for the next version: the property's own, a different main photo than the last versions, no repeats */
export function nextMedia(ad, images = [], max = 10) {
  const seen = new Map()
  for (const u of images) if (typeof u === 'string' && /^https:/.test(u) && !seen.has(norm(u))) seen.set(norm(u), u)
  const all = [...seen.values()]
  if (!all.length) return []
  const lastMains = (ad?.versions || []).slice(-3).map(v => norm(v.media?.[0]))
  const prev = (ad?.versions || []).slice(-1)[0]?.media || []
  const inPrev = u => prev.some(p => norm(p) === norm(u))
  const main = all.find(u => !lastMains.includes(norm(u)) && !inPrev(u)) || all.find(u => !lastMains.includes(norm(u))) || all[(ad?.versions?.length || 0) % all.length]
  const rest = all.filter(u => u !== main)
  // the photos not used last time first, then the others — so the set changes, not only its order
  const fresh = rest.filter(u => !prev.some(p => norm(p) === norm(u)))
  const used = rest.filter(u => prev.some(p => norm(p) === norm(u)))
  return [main, ...fresh, ...used].slice(0, Math.min(max, all.length))
}
/** which angle to try next: one the ad hasn't used in its last versions */
export function nextAngle(ad, angles = []) {
  const used = new Set((ad?.versions || []).slice(-3).map(v => v.angle).filter(Boolean))
  return angles.find(a => !used.has(a.angle)) || null
}
/** the refresh notice to the office (text only — never a photo to the office line) */
export function dueNotice(items = [], origin = ORIGIN) {
  if (!items.length) return ''
  const lines = items.slice(0, 8).map(a => `• ${a.title || a.pid} · ${AD_CHANNELS[a.platform]?.short || a.platform}${a.why ? ` (${a.why})` : ''}`)
  return [`🔄 ${items.length === 1 ? 'מודעה אחת מחכה' : `${items.length} מודעות מחכות`} לרענון`, ...lines, items.length > 8 ? `ועוד ${items.length - 8}` : '', '', 'הגרסה החדשה מוכנה לבדיקה:', `${origin}/admin-panel/ads`].filter(x => x !== '').join('\n')
}

// ── the numbers ────────────────────────────────────────────────────────────────────────────────────────────────────
/** leads the CRM has from each tracking code: `{ code: [{ id, at }] }` (utm_content "ad-<code>") */
export function leadsByCode(rows = []) {
  const out = {}
  for (const r of rows) {
    const raw = String(r.utm_content || r.crm_data?.origin?.utm?.utm_content || '').toLowerCase()
    if (!raw.startsWith('ad-')) continue
    const c = raw.slice(3)
    const p = parseCode(c)
    if (!p) continue
    ;(out[p.base || p.code] ||= []).push({ id: r.id, at: r.created_at || r.at || null })
  }
  return out
}
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null)
/** one ad's numbers: clicks (ours), leads (CRM), reach / engagement (Meta) — each its own number */
export function adMetrics(ad, { clicks = null, leads = [], now = Date.now() } = {}) {
  const code = adCode(ad.pid, ad.platform)
  const from = ad.firstAt ? Date.parse(ad.firstAt) : 0
  const c = { total: clicksBetween(clicks, from), d7: clicksBetween(clicks, now - 7 * DAY), d30: clicksBetween(clicks, now - 30 * DAY), last: clicks?.last || null }
  const ld = leads.filter(l => !l.at || Date.parse(l.at) >= from - DAY)
  const l = { total: ld.length, d30: ld.filter(x => x.at && Date.parse(x.at) >= now - 30 * DAY).length }
  const ins = ad.insights || null
  // versions: clicks and leads while each was the live one
  const versions = (ad.versions || []).map((v, i, arr) => {
    const a = Date.parse(v.at), b = arr[i + 1] ? Date.parse(arr[i + 1].at) : now
    const days = Math.max(1, Math.round((b - a) / DAY))
    const vc = clicksBetween(clicks, a, b), vl = ld.filter(x => x.at && Date.parse(x.at) >= a && Date.parse(x.at) < b).length
    return { at: v.at, days, clicks: vc, leads: vl, perDay: Math.round((vc / days) * 10) / 10, angle: v.angle || '', refresh: !!v.refresh }
  })
  // clicks are counted only when the live version really carries the ad's tracking link (an ad posted before the links existed has the page's)
  const lastText = String((ad.versions || []).slice(-1)[0]?.text || '')
  const linkIn = !!code && lastText.includes(`/m/${code}`)
  return { code, tracked: !!AD_CHANNELS[ad.platform]?.tracked && linkIn, linkMissing: !!AD_CHANNELS[ad.platform]?.tracked && !linkIn, clicks: c, leads: l, conv: pct(l.total, c.total), reach: ins?.reach ?? null, impressions: ins?.impressions ?? null,
    engagement: ins ? (Number(ins.likes) || 0) + (Number(ins.comments) || 0) + (Number(ins.shares) || 0) : null, linkClicks: ins?.clicks ?? null, ctr: ins?.reach && ins?.clicks != null ? pct(ins.clicks, ins.reach) : null, versions, age: ageDays(ad, now) }
}
/** the totals over the ads shown */
export function adsTotals(rows = []) {
  const t = { live: 0, due: 0, stop: 0, removed: 0, clicks30: 0, clicks: 0, leads: 0, leads30: 0, reach: 0, reachAds: 0 }
  for (const { ad, m } of rows) {
    if (ad.status === 'live') t.live++
    else if (ad.status === 'due') t.due++
    else if (ad.status === 'stop') t.stop++
    else if (ad.status === 'removed') t.removed++
    t.clicks += m.clicks.total; t.clicks30 += m.clicks.d30; t.leads += m.leads.total; t.leads30 += m.leads.d30
    if (m.reach != null) { t.reach += m.reach; t.reachAds++ }
  }
  t.conv = pct(t.leads, t.clicks)
  return t
}
/**
 * What the agent suggests, from the real numbers only (no AI, no guess) → [{ key, kind, level, he, op }].
 * kinds: stop (the property isn't marketed) · refresh (an old ad with no cycle) · leads (clicks without leads) · hook (reach without
 * clicks) · version (the new version does worse than the one before) · quiet (a tracked ad nobody clicked) · cycle (no refresh set).
 */
export function recommendations(rows = [], { now = Date.now() } = {}) {
  const out = []
  for (const { ad, m, property } of rows) {
    if (ad.status === 'removed') continue
    const name = ad.title || property?.title || ad.pid, ch = AD_CHANNELS[ad.platform]?.short || ad.platform
    const why = stopReason(property)
    if (why && ad.status !== 'paused') { out.push({ key: ad.key, kind: 'stop', level: 'high', he: `${name} · ${ch}: ${why}, והמודעה עוד באוויר. להוריד אותה${ch === 'Facebook' ? '' : ` ב${ch}`}.`, op: 'remove' }); continue }
    if (ad.status === 'paused') continue
    if (m.tracked && m.clicks.d30 >= 25 && m.leads.d30 === 0) out.push({ key: ad.key, kind: 'leads', level: 'mid', he: `${name} · ${ch}: ${m.clicks.d30} הקלקות בחודש האחרון ואף פנייה. כדאי לבדוק את המחיר והתיאור בעמוד הנכס.` })
    if (m.reach != null && m.reach >= 400 && m.linkClicks != null && m.ctr != null && m.ctr < 1) out.push({ key: ad.key, kind: 'hook', level: 'mid', he: `${name} · ${ch}: ${m.reach.toLocaleString('en-US')} נחשפו ומעט הקליקו (${m.ctr}%). כדאי לנסות תמונה ראשית אחרת וכותרת חדשה.`, op: 'prepare' })
    const vs = m.versions
    if (vs.length >= 2) {
      const [a, b] = vs.slice(-2)
      if (a.days >= 3 && b.days >= 3 && a.perDay >= 1 && b.perDay < a.perDay * 0.6) out.push({ key: ad.key, kind: 'version', level: 'mid', he: `${name} · ${ch}: הגרסה הנוכחית מביאה ${b.perDay} הקלקות ביום, והקודמת הביאה ${a.perDay}. כדאי לחזור לכיוון של הגרסה הקודמת.` })
    }
    if (m.tracked && m.age >= 5 && m.clicks.total === 0) out.push({ key: ad.key, kind: 'quiet', level: 'low', he: `${name} · ${ch}: ${m.age} ימים באוויר ואף הקלקה על הקישור. אולי הקישור לא נכנס למודעה, או שהיא לא נחשפת.` })
    if (!ad.refreshDays && m.age >= 7 && !AD_CHANNELS[ad.platform]?.api) out.push({ key: ad.key, kind: 'refresh', level: 'low', he: `${name} · ${ch}: באוויר ${m.age} ימים בלי רענון. מודעה שעולה מחדש חוזרת לראש הרשימה.`, op: 'prepare' })
  }
  const rank = { high: 0, mid: 1, low: 2 }
  return out.sort((a, b) => rank[a.level] - rank[b.level])
}
/** the table's filters (the office's quick questions) */
export const FILTERS = {
  all: { he: 'הכל', test: ({ ad }) => ad.status !== 'removed' },
  live: { he: 'פעילות', test: ({ ad }) => ad.status === 'live' },
  due: { he: 'לרענון', test: ({ ad }) => ad.status === 'due' },
  stale: { he: 'לא חודשו שבוע', test: ({ ad, m }) => ['live', 'due'].includes(ad.status) && m.age >= 7 },
  noLeads: { he: 'הקלקות בלי פניות', test: ({ m }) => m.tracked && m.clicks.d30 >= 10 && m.leads.d30 === 0 },
  stop: { he: 'נכס שנמכר / הוסתר', test: ({ ad, property }) => ad.status !== 'removed' && !!stopReason(property) },
  removed: { he: 'הוסרו', test: ({ ad }) => ad.status === 'removed' },
}
