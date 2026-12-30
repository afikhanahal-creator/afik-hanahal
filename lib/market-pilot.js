// Marketplace Control Center, stage 10 — the autopilot: one switch, and every running ad gets its turn again and again (pure rules, tested in
// lib/market-pilot.test.mjs; server lib/market-refresh-server.js; screen src/MarketPilot.jsx). It makes ordinary requests in the queue, the same a
// manager makes with a button, so the daily cap, the hour between two, the checks on Facebook and "stop everything" hold for it too.
// Facebook's own "Renew" comes first: the ad keeps its clicks and chats. Taking an ad down for a new one is for an ad that Renew can't help, only if
// the manager allowed it, and never for an ad that does well. A weak ad gets another main photo first, if that was allowed (lib/market-cover.js). Meta treats high frequency as spam: don't raise PER_DAY or go under 5 days (the office chose 5 on 2026-12-30).
import { ilDay, isOpen, priceOf, SYMBOLIC } from './market-sync.js'
import { adRef } from './market-leads.js'
import { adState, problem, KIND, UPLOADS } from './market-now.js'
import { offMarket, OPEN } from './market-refresh.js'
import { addDays, diff, starts } from './market-since.js'
import { COVER_DAYS, covers, nextCover } from './market-cover.js'

export const EVERY = [5, 7, 10, 14], PER_DAY = 2, RELIST_DAYS = 14, RETRY_DAYS = 3, FAILS = 2, HOURS = [8, 19], AHEAD = 30
export const PILOT_BY = 'טייס אוטומטי'
export const HELD_MAX = 2, HELD_DAYS = 14, SETTLE_MS = 2 * 3600e3
export const DEFAULT_PILOT = { on: false, every: 7, fresh: false, words: true, relist: false, cover: false, pids: [], at: '', by: '' }
const hourOf = t => Number(new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', timeZone: 'Asia/Jerusalem' }).slice(0, 2))
const day = t => ilDay(Date.parse(t))

/** what the screen sends → { pilot } or { error }. Allowing ads to be replaced deletes the old ones, so it needs its own yes (`sure`). */
export function cleanPilot(b = {}, cur = {}, { known = [], by = '', now = Date.now() } = {}) {
  const c = { ...DEFAULT_PILOT, ...cur }
  if (b.on === false) return { pilot: { ...c, on: false, by, at: new Date(now).toISOString() } }
  const ids = new Set(known.map(String)), pids = [...new Set((Array.isArray(b.pids) ? b.pids : []).map(String))].filter(x => ids.has(x))
  if (!pids.length) return { error: 'צריך לבחור לפחות נכס אחד' }
  if (!EVERY.includes(Number(b.every))) return { error: 'הקצב לא תקין' }
  const fresh = b.fresh === true, relist = fresh || b.relist === true
  if (relist && b.sure !== true) return { error: 'צריך לאשר שהמודעה הישנה נמחקת לפני שהחדשה עולה' }
  return { pilot: { on: true, every: Number(b.every), fresh, words: b.words !== false, relist, cover: !fresh && b.cover === true, pids, by, at: new Date(now).toISOString() } }
}
/**
 * Facebook held ads that went up since the pilot was set → it stops replacing ads and only renews. More of the same, in other words, is not the answer.
 */
export const heldBack = (pilot, listings = [], now = Date.now()) => {
  const from = [pilot.at ? day(pilot.at) : '', addDays(ilDay(now), -HELD_DAYS)].sort().pop(), n = listings.filter(l => l.rejected && isOpen(l) && l.kind !== 'personal' && (pilot.pids || []).includes(l.pid) && String(l.listedAt || '') >= from).length
  return n >= HELD_MAX ? n : 0
}
/** an ad at ₪1 stays at ₪1 also when it went down and has to be published again: the price is the office's choice, never the pilot's */
export function wasSymbolic(pid, listings = [], jobs = []) {
  const l = listings.filter(x => x.pid === pid && x.kind !== 'personal' && x.price != null).sort((a, b) => String(b.listedAt).localeCompare(String(a.listedAt)))[0]
  const j = jobs.filter(x => x.pid === pid && ['publish', 'repost'].includes(x.kind) && !['cancelled', 'waiting'].includes(x.status)).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0]
  return j && (!l || day(j.createdAt) >= String(l.listedAt || '')) ? j.symbolic === true : l?.price === SYMBOLIC
}
/**
 * An upload that ended unclear (the computer went silent after the go-ahead), read again after a later whole sync → 'done' (the new ad runs) ·
 * 'back' (the old ad still runs and there is no new one: nothing happened, since the old one always comes down first) · 'none' (nothing of the property is
 * up, so it may be published) · '' (not clear yet, or Facebook reviews or held it: a person looks). For a person's request too (2026-12-30: such a
 * job blocked its property for good, and five of eleven properties stopped going up).
 */
export function settle(j, { listings = [], acc = null, now = Date.now() } = {}) {
  // jobs that went silent before 2026-12-30 have no end time: the last sign of life stands for it
  const ended = j.endedAt || j.seenAt || j.claimedAt
  if (j.status !== 'approval' || !j.acting || !['repost', 'publish'].includes(j.kind) || !ended) return ''
  const end = Date.parse(ended), read = Date.parse(acc?.syncedAt || 0) || 0
  if (acc?.status !== 'connected' || acc.complete !== true || read < end + SETTLE_MS || read > now + 6e4) return ''
  const open = listings.filter(l => l.pid === j.pid && l.kind !== 'personal' && isOpen(l)), old = open.some(l => adRef(l) === j.ref), next = open.find(l => adRef(l) !== j.ref && String(l.listedAt || '') >= day(ended) && Date.parse(l.seenAt) > end)
  return next && !old && adState(next) === 'live' ? 'done' : old && open.length === 1 && Date.parse(open[0].seenAt) > end ? 'back' : open.length ? '' : 'none'
}
/** the last time an ad got a new date, by Facebook's date or by a verified job of ours */
export function bumpedOn(l, jobs = []) {
  const ours = jobs.filter(j => j.ref === adRef(l) && j.kind === 'renew' && j.status === 'done' && j.endedAt).map(j => day(j.endedAt))
  return [l.listedAt, ...starts(l).map(s => s.day), ...ours].filter(Boolean).sort().pop() || ''
}
/**
 * The whole plan → one row per running ad, and one for a chosen property with none: { pid, ref, kind, title, last, day, why, job }.
 * `day` = the day its turn is expected, after everyone before it; `why` = why it has no turn. `advice` = { ref: 'good' | 'weak' | … } (lib/market-since.js).
 */
export function pilotPlan({ pilot = DEFAULT_PILOT, properties = [], listings = [], jobs = [], advice = {}, now = Date.now() }) {
  const today = ilDay(now), by = new Map(properties.map(p => [String(p.id), p])), real = jobs.filter(j => !j.sim && j.kind !== 'groups' && j.kind !== 'remove'), rows = [], brake = heldBack(pilot, listings, now)
  for (const pid of pilot.pids || []) {
    const p = by.get(pid), mine = real.filter(j => j.pid === pid), open = mine.find(j => OPEN.has(j.status)), ads = listings.filter(l => l.pid === pid && l.kind !== 'personal' && isOpen(l))
    const off = offMarket(p)
    if (off) { rows.push({ pid, ref: '', kind: '', title: '', last: '', day: '', why: off, job: '' }); continue }
    // how the pilot's own tries ended since it was set, newest first
    const tries = ref => mine.filter(j => j.pilot && j.endedAt && j.createdAt >= (pilot.at || '') && (!ref || j.ref === ref)).sort((a, b) => b.endedAt.localeCompare(a.endedAt))
    const hold = (list, every) => { const j = list[0]; return !j ? '' : j.status === 'failed' ? addDays(day(j.endedAt), 1) : j.status === 'deferred' ? addDays(day(j.endedAt), RETRY_DAYS) : j.status === 'cancelled' ? addDays(day(j.endedAt), j.decidedBy ? every : 1) : '' }
    const stuck = list => list.length >= FAILS && list.slice(0, FAILS).every(j => j.status === 'failed')
    if (!ads.length) {
      const symbolic = wasSymbolic(pid, listings, jobs), sym = !priceOf(p) && !symbolic, list = tries(''), gone = jobs.some(j => j.pid === pid && j.kind === 'remove' && j.status === 'done' && j.endedAt > (pilot.at || ''))
      const why = gone ? 'המודעה נמחקה לבקשתכם' : sym ? 'חסר במערכת: מחיר' : stuck(list) ? `נכשל ${FAILS} פעמים ברצף` : open ? '' : problem('publish', p, null, { listings, jobs, symbolic, now })
      rows.push({ pid, ref: '', kind: 'publish', symbolic, title: '', last: '', turn: [today, hold(list, pilot.every)].sort().pop(), day: '', why, job: open?.id || '' })
      continue
    }
    for (const l of ads) {
      const ref = adRef(l), state = adState(l), last = bumpedOn(l, mine), list = tries(ref).filter(j => j.kind !== 'cover'), age = starts(l)[0] ? diff(starts(l)[0].day, today) : 0, symbolic = l.price === SYMBOLIC
      const no = list.find(j => j.kind === 'renew' && j.status === 'deferred' && day(j.endedAt) >= last)   // Facebook didn't offer a renewal since the last one
      const gap = !symbolic && !!priceOf(p) && l.price != null && l.price !== priceOf(p), strong = advice[ref] === 'good'
      // the photo is changed beside the renewals and doesn't move their turn; while a change is measured the ad isn't replaced for being weak
      const photo = pilot.cover && !pilot.fresh && !gap && !problem('cover', p, l, { listings, jobs, self: open?.id, now }) ? nextCover(p, l, { advice: advice[ref], jobs: mine, now }) : null, measured = !pilot.cover || !covers(l).length || covers(l).at(-1).day <= addDays(today, -COVER_DAYS)
      const swap = pilot.relist && !photo && (pilot.fresh ? !brake : !strong) && (gap || pilot.fresh || (age >= RELIST_DAYS && (!!no || (advice[ref] === 'weak' && measured)))) && !problem('repost', p, l, { listings, jobs, self: open?.id, symbolic, now })
      // an upload a person already asked for is this ad's turn, also when it was asked for the ad that this one replaced
      const own = open && (open.ref === ref || (ads.length === 1 && UPLOADS.has(open.kind))) ? open.id : '', kind = own ? open.kind || 'renew' : photo ? 'cover' : swap ? 'repost' : 'renew'
      const why = own ? '' : state === 'review' ? 'בבדיקה של פייסבוק' : state !== 'live' ? 'המודעה לא פעילה בפייסבוק' : stuck(list) ? `נכשל ${FAILS} פעמים ברצף` : problem(kind, p, l, { listings, jobs, symbolic, now })
      const wait = swap && list[0]?.status === 'deferred' ? '' : hold(list, pilot.every)
      rows.push({ pid, ref, kind, symbolic, title: l.title || '', last, ...(photo && !own ? { cover: photo } : {}), turn: photo && !own ? today : [today, gap && swap ? '' : last && addDays(last, pilot.every), wait].filter(Boolean).sort().pop(), day: '', why, job: own })
    }
  }
  // the days: who waits longest goes first, PER_DAY a day, and never two ads of one property on one day
  const line = rows.filter(r => !r.why && !r.job).sort((a, b) => a.turn.localeCompare(b.turn) || Number(b.kind === 'publish') - Number(a.kind === 'publish') || a.last.localeCompare(b.last) || a.pid.localeCompare(b.pid))
  // a request made the day before counts on its own day; one that is late still takes a place today
  const at = j => day(j.due || j.createdAt), ran = on => real.filter(j => j.pilot && j.status !== 'cancelled' && (at(j) === on || (on === today && OPEN.has(j.status) && at(j) < today))).length, busy = new Set(real.filter(j => OPEN.has(j.status) || (j.endedAt && day(j.endedAt) === today && j.status === 'done')).map(j => j.pid))
  for (let d = 0; d < AHEAD && line.length; d++) {
    const on = addDays(today, d), used = new Set(d ? real.filter(j => OPEN.has(j.status) && at(j) === on).map(j => j.pid) : busy)
    let room = !d && hourOf(now) >= HOURS[1] ? 0 : PER_DAY - ran(on)
    for (let i = 0; i < line.length && room > 0;) {
      if (line[i].turn > on || used.has(line[i].pid)) { i++; continue }
      const r = line.splice(i, 1)[0]; r.day = on; used.add(r.pid); room--
    }
  }
  return rows.map(({ turn, ...r }) => r)
}
/** the requests to put in the queue now: today's, and an upload of tomorrow already today, so its text and photos can be read and changed before it goes up */
export function pilotDue(o) {
  const now = o.now ?? Date.now(), h = hourOf(now)
  if (!o.pilot?.on || h < HOURS[0] || h >= HOURS[1]) return []
  const today = ilDay(now), next = addDays(today, 1)
  return pilotPlan({ ...o, now }).filter(r => r.day === today || (r.day === next && ['repost', 'publish'].includes(r.kind)))
}
/** what it did in the last days, from verified jobs only */
export const pilotDone = (jobs = [], days = 7, now = Date.now()) => jobs.filter(j => !j.sim && j.status === 'done' && ['renew', 'repost', 'publish'].includes(j.kind) && now - Date.parse(j.endedAt) < days * 864e5).length
export const pilotWhat = { renew: KIND.renew, repost: 'מודעה חדשה במקום הישנה', publish: 'פרסום ראשון', cover: 'תמונה ראשית אחרת' }
