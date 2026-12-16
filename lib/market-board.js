// Marketplace Control Center, stage 3 — one property's numbers over a period (pure rules, tested in lib/market-board.test.mjs).
// Facebook gives an ad's clicks, saves and shares for the last 7, 14 or 30 days and nothing else (checked 2026-12-15; the number on the
// ads list is the 14-day one, not "since it was posted"), so those are the only periods here. Every number carries its source and when it
// was read; a number nobody read is null, never 0; a sum over ads that weren't all read says how many of them it covers.
import { isOpen, onMarket, ilDay, hash } from './market-sync.js'
import { normText } from './project-chat.js'
import { adRef, adTag, sourceOf, isQualified } from './market-leads.js'

export const PERIODS = [7, 14, 30], FB_KEYS = ['clicks', 'saves', 'shares'], DAY = 864e5, STALE_MS = 48 * 3600e3, HISTORY_DAYS = 120, CHAT_DAYS = 60
const num = v => (v == null || v === '' || !Number.isFinite(Number(v)) || Number(v) < 0 ? null : Math.round(Number(v)))
export const SOURCE = {
  clicks: 'פייסבוק, סטטיסטיקת המודעה', saves: 'פייסבוק, סטטיסטיקת המודעה', shares: 'פייסבוק, סטטיסטיקת המודעה', chats: "תיבת הצ'אט של מרקטפלייס, ספירה לפי כותרת המודעה",
  linkClicks: 'האתר, כניסות דרך קישור המעקב', leads: 'מערכת הלידים, לפי קישור או בחירה ידנית', qualified: 'מערכת הלידים, לפי השלב או סימון ידני',
}

// ── reading ────────────────────────────────────────────────────────────────────────────────────────
/**
 * The statistics window of each ad → the ads' rows. An ad is found by its Facebook id, else by a title only one ad has; what fits none, or
 * more than one, is left out and counted. → { rows, used, skipped }
 */
export function addPeriods(rows, list = [], now = Date.now()) {
  const at = new Date(now).toISOString(), day = ilDay(now), got = new Map()
  let skipped = 0
  for (const x of Array.isArray(list) ? list.slice(0, 600) : []) {
    const days = Number(x?.days), title = String(x?.title || '').replace(/\s+/g, ' ').trim()
    const hits = x?.post ? rows.filter(r => r.post === String(x.post)) : rows.filter(r => title && r.title === title && r.status !== 'gone')
    if (!PERIODS.includes(days) || hits.length !== 1 || FB_KEYS.every(k => num(x[k]) == null)) { skipped++; continue }
    const m = got.get(hits[0].key) || {}
    m[days] = { ...Object.fromEntries(FB_KEYS.map(k => [k, num(x[k])])), at }
    got.set(hits[0].key, m)
  }
  return {
    used: got.size, skipped, rows: rows.map(r => {
      const m = got.get(r.key)
      if (!m) return r
      const hist = { ...(r.hist || {}), [day]: Object.fromEntries(Object.entries(m).map(([d, v]) => [d, [v.clicks, v.saves, v.shares]])) }
      return { ...r, periods: { ...(r.periods || {}), ...m }, hist: Object.fromEntries(Object.keys(hist).sort().slice(-HISTORY_DAYS).map(k => [k, hist[k]])) }
    }),
  }
}
export const chatKey = t => hash(normText(String(t || '')).slice(0, 40))
/** one day's chat counts, by a hash of the ad's title (no title, name or text is kept) */
export function addChatDay(days = {}, chats = [], now = Date.now()) {
  const d = {}
  for (const c of chats) { const n = num(c?.n); if (n) { const k = chatKey(c.title); d[k] = (d[k] || 0) + n } }
  const next = { ...(days || {}), [ilDay(now)]: d }
  return Object.fromEntries(Object.keys(next).sort().slice(-CHAT_DAYS).map(k => [k, next[k]]))
}

// ── numbers ────────────────────────────────────────────────────────────────────────────────────────
/** one ad, one number → { v, at } | null */
export function adNumber(l, key, days) {
  if (key === 'clicks' && days === 14 && num(l.clicks) != null) return { v: num(l.clicks), at: l.seenAt || null }
  const p = l.periods?.[days]
  return p && num(p[key]) != null ? { v: num(p[key]), at: p.at } : null
}
/** a number over several ads → { v, at (the oldest read), of, got, stale } ; v null when none was read */
function sum(ads, key, days, now) {
  const got = ads.map(l => adNumber(l, key, days)).filter(Boolean), at = got.map(x => x.at).filter(Boolean).sort()[0] || null
  return { v: got.length ? got.reduce((n, x) => n + x.v, 0) : null, at, of: ads.length, got: got.length, stale: !!at && now - Date.parse(at) > STALE_MS }
}
const addDays = (day, n) => new Date(Date.parse(`${day}T12:00:00Z`) + n * DAY).toISOString().slice(0, 10)
/** chats of some ads: all that are in the inbox, and how many of them are new in the period (null until there is a reading from its start) */
export function chatsOf(ads, chatDays, days) {
  const list = Object.keys(chatDays || {}).sort(), last = list[list.length - 1]
  if (!last) return { total: null, fresh: null, since: '', day: '' }
  const keys = [...new Set(ads.flatMap(l => [l.title, ...(l.titles || [])]).map(chatKey))], n = d => keys.reduce((s, k) => s + (chatDays[d][k] || 0), 0)
  const start = addDays(last, -days), base = list.filter(d => d <= start && d >= addDays(start, -3)).pop()
  return { total: n(last), fresh: base ? keys.reduce((s, k) => s + Math.max(0, (chatDays[last][k] || 0) - (chatDays[base][k] || 0)), 0) : null, since: list[0], day: last }
}
/** a part of a whole, always with both numbers; null when one of them isn't known or the whole is 0 */
export const rate = (part, whole) => (part == null || whole == null || !whole || part > whole ? null : { part, whole, pct: Math.round((part / whole) * 1000) / 10 })

/**
 * The whole board of one period: a row per property that is marketed or has an open ad. Facebook's numbers are of its open ads; leads are
 * counted by the day they came in, also from an ad that was closed since. `leads` / `clicks` null = they couldn't be read.
 */
export function board({ properties = [], listings = [], leads = null, clicks = null, chatDays = null, days = 7, now = Date.now() }) {
  const from = now - days * DAY, at = new Date(now).toISOString(), fromDay = ilDay(from + DAY)
  const src = (leads || []).map(l => ({ l, s: sourceOf(l, listings) })).filter(x => x.s.market && Date.parse(x.l.created_at) >= from)
  return properties.map(p => {
    const pid = String(p.id), all = listings.filter(l => l.pid === pid), open = all.filter(isOpen)
    if (!open.length && !onMarket(p)) return null
    const refs = new Set(all.map(adRef)), mine = src.filter(x => (x.s.ref ? refs.has(x.s.ref) : x.s.pid === pid))
    const linkOfDays = c => Object.entries(c?.days || {}).reduce((n, [d, v]) => n + (d >= fromDay ? Number(v) || 0 : 0), 0)
    const own = v => ({ v, at: v == null ? null : at, of: 0, got: 0, stale: false })
    const ch = chatsOf(all, chatDays, days), used = all.some(l => l.linkedAt || Number(clicks?.[adTag(l)]?.total) > 0) || mine.length > 0
    const m = {
      ...Object.fromEntries(FB_KEYS.map(k => [k, sum(open, k, days, now)])),
      chats: { v: all.length ? ch.fresh : null, at: ch.day, of: 0, got: 0, stale: !!ch.day && now - Date.parse(`${ch.day}T12:00:00Z`) > STALE_MS + DAY / 2, total: all.length ? ch.total : null, since: ch.since },
      linkClicks: own(clicks && all.length ? all.reduce((n, l) => n + linkOfDays(clicks[adTag(l)]), 0) : null),
      // no link was ever used and nobody chose an ad: the leads weren't counted, which isn't the same as none
      leads: own(leads && used ? mine.length : null), qualified: own(leads && used ? mine.filter(x => isQualified(x.l)).length : null),
    }
    const viaLink = mine.filter(x => x.s.how === 'link').length
    return {
      pid, open: open.length, live: open.filter(l => l.status === 'active').length, ads: all.filter(l => l.status !== 'gone').length, since: open.map(l => l.listedAt).filter(Boolean).sort()[0] || '', m,
      rates: { linkToLead: rate(leads && used ? viaLink : null, m.linkClicks.v), leadToGood: rate(m.qualified.v, m.leads.v), clickToSave: m.saves.got === m.clicks.got ? rate(m.saves.v, m.clicks.v) : null },
    }
  }).filter(Boolean)
}
/** rows by a number; what isn't available is always last, whichever the direction */
export function sortBoard(rows, key, dir = -1) {
  const v = r => (key === 'open' ? r.open : r.m[key]?.v ?? null)
  return [...rows].sort((a, b) => { const x = v(a), y = v(b); return x == null || y == null ? Number(x == null) - Number(y == null) : (x - y) * dir })
}
/** the readings of the 14-day clicks of some ads, by day — only days when every one of them that existed was read */
export function clicksLine(ads) {
  const list = [...new Set(ads.flatMap(l => Object.keys(l.days || {})))].sort()
  return list.map(d => { const there = ads.filter(l => ilDay(Date.parse(l.firstSeen || l.seenAt)) <= d); return there.length && there.every(l => l.days?.[d] != null) ? { day: d, v: there.reduce((n, l) => n + l.days[d], 0), ads: there.length } : null }).filter(Boolean)
}
