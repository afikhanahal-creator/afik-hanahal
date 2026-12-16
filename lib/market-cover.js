// Marketplace Control Center, stage 11 — another main photo for a weak ad, inside the ad that is already running (pure rules, tested in
// lib/market-cover.test.mjs; used by the autopilot, lib/market-pilot.js). Nothing is posted again: the same ad keeps its date, clicks and chats, and
// only the order of the photos it already has changes. It is for an ad buyers skip, never a way to make a duplicate look like another ad: an ad
// that Facebook refused, reviews or holds is left alone. One change in EVERY_DAYS, measured by clicks a day, and the photo that brought more stays.
import { ilDay } from './market-sync.js'
import { adRef } from './market-leads.js'
import { addDays, diff, rateBefore, starts } from './market-since.js'

export const COVER_DAYS = 14, MIN_AGE = 7, STEP = 0.2, FAILS = 2
const day = t => ilDay(Date.parse(t)), https = u => /^https:/.test(String(u || ''))
export const photosOf = p => (p?.images || []).map(String)
/** every change of the main photo, oldest first: [{ day, from, to, back, before }] (photos by their address in the system) */
export const covers = l => (Array.isArray(l?.covers) ? l.covers : [])

/** the last change → { day, back, before, after, verdict: 'up' | 'down' | 'same' | '', until } | null. `after` only from days that lie wholly after it */
export function coverResult(l, now = Date.now()) {
  const c = covers(l).at(-1)
  if (!c) return null
  const r = rateBefore(l, ilDay(now)), after = r && diff(c.day, r.at) >= r.days ? r.perDay : null, before = c.before ?? null
  const verdict = after == null || before == null ? '' : after >= before * (1 + STEP) && after > before ? 'up' : after <= before * (1 - STEP) && after < before ? 'down' : 'same'
  return { day: c.day, back: !!c.back, before, after, verdict, until: addDays(c.day, COVER_DAYS) }
}
/**
 * What to do with this ad's main photo now → { back: true, photo } (the earlier one did better) · { photos } (those that weren't first yet) · null.
 * Photos are numbers, from 1, in the property's own order. An ad that does well is never touched, and an unmeasured change isn't followed by another.
 */
export function nextCover(p, l, { advice = '', jobs = [], now = Date.now() } = {}) {
  const today = ilDay(now), list = photosOf(p), done = covers(l), r = coverResult(l, now)
  if (!l || list.length < 2 || advice === 'good') return null
  const tries = jobs.filter(j => j.kind === 'cover' && j.ref === adRef(l) && j.endedAt && !(j.status === 'done' && j.covered)).sort((a, b) => b.endedAt.localeCompare(a.endedAt)), t = tries[0]
  if (t && addDays(day(t.endedAt), t.status === 'failed' && !(tries.length >= FAILS && tries[1].status === 'failed') ? 1 : COVER_DAYS) > today) return null
  if (r && (today < r.until || !r.verdict)) return null
  if (r?.verdict === 'down' && !r.back) { const n = list.indexOf(done.at(-1).from) + 1; if (n) return { back: true, photo: n } }
  if (advice !== 'weak' || !starts(l)[0] || diff(starts(l)[0].day, today) < MIN_AGE) return null
  const used = new Set(done.flatMap(c => [c.from, c.to])), photos = list.map((u, i) => (https(u) && !used.has(u) ? i + 1 : 0)).filter(Boolean)
  return photos.length ? { photos } : null
}
/** the agent's { from, to } → addresses, or null when it isn't one of the photos it was given */
export function readCover(job, c = {}) {
  const w = job.cover || {}, list = w.list || [], to = Number(c?.to), from = Number(c?.from)
  if (!(w.back ? to === w.photo : (w.photos || []).includes(to)) || to === from) return null
  return { from: list[from - 1] || '', to: list[to - 1], back: w.back === true }
}
/** a change that was seen on Facebook → the ad's row, with the clicks a day it had before */
export function addCover(l, c, now = Date.now()) {
  const on = ilDay(now)
  return { ...l, covers: [...covers(l), { day: on, from: c.from, to: c.to, back: c.back === true, before: rateBefore(l, on)?.perDay ?? null }].slice(-12) }
}
const d = x => x.split('-').reverse().map(Number).slice(0, 2).join('.')
/** in words, for the ad's card */
export function coverLine(l, now = Date.now()) {
  const r = coverResult(l, now)
  if (!r) return ''
  const head = r.back ? `התמונה הראשית הקודמת הוחזרה ב-${d(r.day)}` : `התמונה הראשית הוחלפה ב-${d(r.day)}`
  if (!r.verdict) return `${head}. ${r.before == null ? '' : `לחיצות ביום לפני: ${r.before}. `}${ilDay(now) < addDays(r.day, 7) ? `התוצאה תהיה ידועה בערך מ-${d(addDays(r.day, 7))}.` : 'עוד אין מספיק נתונים להשוואה.'}`
  return `${head}. לחיצות ביום לפני: ${r.before}, עכשיו: ${r.after}. ${{ up: 'יש יותר לחיצות, התמונה נשארת.', same: 'אין הבדל ברור.', down: r.back ? 'עדיין פחות לחיצות.' : 'יש פחות לחיצות.' }[r.verdict]}`
}
