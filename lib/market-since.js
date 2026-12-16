// Marketplace Control Center, stage 6 — clicks since an ad went up (pure rules, tested in lib/market-since.test.mjs; screen src/MarketSince.jsx).
// Facebook has no "since it was posted" number, only the last 7 / 14 / 30 days. While an ad is younger than one of those periods, that period
// holds its whole life, so its number IS the number since it went up; two of those readings may be subtracted, and the difference is what is new.
// Once an ad is older than 30 days this is no longer true, and the screen then says "the last N days" instead of inventing a total.
import { ilDay, isOpen } from './market-sync.js'
import { adRef } from './market-leads.js'

const DAY = 864e5, WINDOWS = [7, 14, 30]
const isDay = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '')
export const diff = (from, to) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / DAY)
export const addDays = (day, n) => new Date(Date.parse(`${day}T12:00:00Z`) + n * DAY).toISOString().slice(0, 10)
const round = n => Math.round(n * 10) / 10

// ── when did it go up? ─────────────────────────────────────────────────────────────────────────────
/** every time the ad got a new date: first the day it was posted, then each renewal */
export function starts(l = {}) {
  const list = (Array.isArray(l.starts) ? l.starts : []).filter(s => isDay(s?.day))
  return list.length ? list : isDay(l.listedAt) ? [{ day: l.listedAt, kind: 'new' }] : []
}
/** a newer date → the list with it; the same renewal told twice (by the agent, and by Facebook's date a day later) stays one */
export function addStart(l, day) {
  const list = starts(l), last = list[list.length - 1]
  if (!isDay(day) || (last && diff(last.day, day) <= (last.kind === 'renew' ? 1 : 0))) return list
  return [...list, { day, kind: list.length ? 'renew' : 'new' }].slice(-20)
}

// ── the readings ───────────────────────────────────────────────────────────────────────────────────
/** a day → what was read that day, per period. `days` is the number on Facebook's list, which is the 14-day one. */
function readings(l = {}) {
  const out = {}
  for (const [d, v] of Object.entries(l.days || {})) if (v != null) out[d] = { 14: v }
  for (const [d, m] of Object.entries(l.hist || {})) for (const w of WINDOWS) if (m?.[w]?.[0] != null) out[d] = { ...(out[d] || {}), [w]: out[d]?.[w] ?? m[w][0] }
  return out
}
/** all the clicks of the ad's life up to each reading, only for days when a period really covers it */
function whole(l) {
  const first = starts(l)[0]
  if (!first) return []
  return Object.entries(readings(l)).sort(([a], [b]) => a.localeCompare(b)).map(([day, r]) => {
    const age = diff(first.day, day), w = age < 0 ? 0 : WINDOWS.find(x => age < x && r[x] != null)
    return w ? { day, v: r[w] } : null
  }).filter(Boolean)
}
/** clicks a day just before `day`, from the shortest period that was read → { perDay, clicks, days, at } | null */
export function rateBefore(l, day) {
  const r = readings(l), at = Object.keys(r).filter(d => d <= day).sort().pop(), first = starts(l)[0]
  if (!at || diff(at, day) > 7) return null
  const w = WINDOWS.find(x => r[at][x] != null), days = Math.min(w, first ? Math.max(1, diff(first.day, at) + 1) : w)
  return { perDay: round(r[at][w] / days), clicks: r[at][w], days, at }
}

/**
 * One ad since its newest date → { day, kind, days (in the air at the last reading), total | null, perDay | null, recent: { v, days } | null,
 * bars: [{ from, to, v }] (each = what was new between two readings), last (the newest bar), before | null, knownOn, readOn }
 */
export function since(l, { prev = null, now = Date.now() } = {}) {
  const list = starts(l), start = list[list.length - 1]
  if (!start) return null
  const r = readings(l), readOn = Object.keys(r).sort().pop() || '', all = whole(l), after = all.filter(x => x.day >= start.day)
  // a renewal starts from what the ad already had the day before; a new ad starts from nothing
  const base = start.kind === 'renew' ? [...all].reverse().find(x => x.day < start.day) : { day: start.day, v: 0 }
  const out = { day: start.day, kind: start.kind, age: Math.max(0, diff(start.day, ilDay(now))), total: null, days: null, perDay: null, recent: null, bars: [], last: null, before: null, knownOn: '', readOn }
  out.before = start.kind === 'renew' ? rateBefore(l, addDays(start.day, -1)) : prev ? rateBefore(prev, start.day) : null
  const newest = after[after.length - 1]
  if (base && newest && newest.day === readOn) {
    let from = base
    for (const x of after) { out.bars.push({ from: from.day < start.day ? start.day : from.day, to: x.day, v: Math.max(0, x.v - from.v) }); from = x }
    out.last = out.bars[out.bars.length - 1]
    out.total = Math.max(0, newest.v - base.v); out.days = diff(start.day, newest.day) + 1; out.perDay = round(out.total / out.days)
    return out
  }
  // the ad is older than Facebook's periods: the longest one that lies wholly after the date
  const w = readOn ? [...WINDOWS].reverse().find(x => r[readOn][x] != null && diff(start.day, readOn) >= x) : 0
  if (w) { out.recent = { v: r[readOn][w], days: w }; out.perDay = round(r[readOn][w] / w) } else if (readOn) out.knownOn = addDays(start.day, 7)
  return out
}

// ── all the ads together ───────────────────────────────────────────────────────────────────────────
const EARLY = 3
const median = v => { const s = [...v].sort((a, b) => a - b), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null }
export const ADVICE = {
  early: { he: 'מוקדם לדעת', tone: '', tip: 'צריך לפחות 3 ימים באוויר' },
  good: { he: 'טובה מהשאר', tone: 'green', tip: 'כדאי לראות מה עובד בתמונה הראשונה ובכותרת' },
  weak: { he: 'חלשה מהשאר', tone: 'amber', tip: 'כדאי להחליף תמונה ראשונה וכותרת, ואז להעלות מחדש' },
  ok: { he: 'כמו השאר', tone: '', tip: '' }, none: { he: 'אין מספיק נתונים', tone: '', tip: '' },
}
/** open property ads with their numbers; each is compared with the median of our own ads, never with numbers we don't have */
export function sinceAll(listings = [], { now = Date.now() } = {}) {
  const rows = listings.filter(l => l.pid && isOpen(l)).map(l => {
    const prev = listings.find(x => x.pid === l.pid && x !== l && x.replacedBy?.title === l.title && diff(x.replacedBy.day, l.listedAt || x.replacedBy.day) >= -1) || null
    return { ref: adRef(l), pid: l.pid, title: l.title, status: l.status, prevTitle: prev?.title || '', s: since(l, { prev, now }) }
  })
  const known = rows.filter(r => r.s?.perDay != null && r.status === 'active' && (r.s.days == null || r.s.days >= EARLY)), mid = known.length >= 3 ? median(known.map(r => r.s.perDay)) : null
  return rows.map(r => ({ ...r, mid, advice: r.s?.perDay == null ? 'none' : r.s.days != null && r.s.days < EARLY ? 'early' : mid == null || r.status !== 'active' ? 'none' : r.s.perDay < mid / 2 ? 'weak' : r.s.perDay >= mid * 1.5 && r.s.perDay > 0 ? 'good' : 'ok' }))
}
