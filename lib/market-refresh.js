// Marketplace Control Center, stage 4 — which properties' ads are renewed, how often, and the queue the local agent works through (pure rules,
// tested in lib/market-refresh.test.mjs; server lib/market-refresh-server.js; screen src/MarketRefresh.jsx; the agent agent/README.md).
// The CRM only plans, queues and records. The renewal is Facebook's own "Renew" button, pressed on the office's computer in a visible Chrome.
// A cycle is a target, not a promise: it happens only when Facebook offers it, and a job is "done" only when it was verified.
// Simulation first; then one real renewal of one chosen ad; only after it succeeded can a manager switch the automatic schedule on.
import { ilDay, priceOf, SYMBOLIC } from './market-sync.js'
import { adRef } from './market-leads.js'

export const FREQ = [2, 3, 5, 7, 14, 30]
export const EVERY_MIN = 2, EVERY_MAX = 90
export const LEASE_MS = 30 * 60e3, ATTEMPTS_MAX = 2, JOBS_KEEP = 300, SEEN_MAX_MS = 3 * 864e5

const DAY = 864e5
const txt = (v, n = 200) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n)
const num = v => { const n = Number(String(v ?? '').replace(/[^\d.]/g, '')); return Number.isFinite(n) ? n : 0 }
const isDay = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && Number.isFinite(Date.parse(v))
const isHour = v => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(v || ''))
const ilHM = t => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(t))
/** an Israel day + hour → the moment (summer and winter time) */
export function ilTime(day, hm = '10:00') {
  const utc = Date.parse(`${day}T${hm}:00Z`)
  for (const off of [2, 3]) { const t = utc - off * 3600e3; if (ilDay(t) === day && ilHM(t) === hm) return t }
  return utc - 2 * 3600e3
}
const addDays = (day, n) => new Date(Date.parse(`${day}T12:00:00Z`) + n * DAY).toISOString().slice(0, 10)

// ── a property's plan ──────────────────────────────────────────────────────────────────────────────
export const DEFAULT_PLAN = { enabled: false, paused: false, every: 7, startAt: '', hour: '10:00', ref: '', note: '', lastAt: null, lastRef: '', lastResult: '', notBefore: null }
export function cleanPlan(pid, patch = {}, cur = {}, { now = Date.now() } = {}) {
  const p = { ...DEFAULT_PLAN, ...cur }, out = { ...p, pid: String(pid).replace(/\D/g, '').slice(0, 20) }, errors = []
  if (patch.enabled != null) out.enabled = patch.enabled === true
  if (patch.paused != null) out.paused = patch.paused === true
  if (patch.every != null) { const n = Math.round(Number(patch.every)); if (n >= EVERY_MIN && n <= EVERY_MAX) out.every = n; else errors.push(`התדירות היא בין ${EVERY_MIN} ל-${EVERY_MAX} ימים`) }
  if (patch.startAt != null) { if (!patch.startAt || isDay(patch.startAt)) out.startAt = patch.startAt || ''; else errors.push('תאריך ההתחלה לא תקין') }
  if (patch.hour != null) { if (isHour(patch.hour)) out.hour = patch.hour; else errors.push('השעה לא תקינה') }
  if (patch.ref != null) out.ref = /^\d{5,25}:[\w-]{1,60}$/.test(patch.ref) ? patch.ref : ''
  if (out.enabled && !out.startAt) out.startAt = ilDay(now)
  // a change of rhythm starts from what was chosen now, not from an old "not before"
  if (['every', 'startAt', 'hour', 'ref'].some(k => patch[k] != null) || (patch.enabled && !p.enabled)) { out.notBefore = null; out.note = '' }
  return { plan: out, errors }
}
/** may this property be advertised now? → '' or why not */
export function offMarket(p) {
  if (!p) return 'הנכס לא נמצא במערכת'
  if (/נמכר|הושכר/.test(String(p.status || ''))) return `הנכס ${txt(p.status, 20)}`
  if (p.published === false) return 'הנכס מוסתר באתר'
  if (p.status && !/בשיווק/.test(String(p.status))) return `סטטוס הנכס: ${txt(p.status, 30)}`
  return ''
}
/** what is wrong with this ad as the one to renew → '' or why not */
export function adProblem(p, ad, now = Date.now()) {
  if (priceOf(p) && ad.price != null && ad.price !== SYMBOLIC && ad.price !== priceOf(p)) return 'המחיר במודעה שונה מהמחיר במערכת'
  if (ad.rental && p.txType !== 'rent') return 'המודעה מפורסמת כהשכרה, והנכס למכירה'
  if (!ad.seenAt || now - Date.parse(ad.seenAt) > SEEN_MAX_MS) return 'המודעה לא נבדקה ב-3 הימים האחרונים. צריך סנכרון'
  return ''
}
/** the ad a plan renews: the one that was chosen, else the newest active one with nothing wrong in it → { ad, why } */
export function target(plan, p, listings = [], now = Date.now()) {
  const off = offMarket(p), mine = listings.filter(l => l.pid === plan.pid && l.status === 'active')
  if (off) return { ad: null, why: off }
  if (plan.ref) { const ad = mine.find(l => adRef(l) === plan.ref) || null; return { ad, why: ad ? adProblem(p, ad, now) : 'המודעה שנבחרה כבר לא פעילה' } }
  if (!mine.length) return { ad: null, why: 'אין מודעה פעילה לחדש' }
  const list = [...mine].sort((a, b) => String(b.listedAt).localeCompare(String(a.listedAt)) || (b.clicks || 0) - (a.clicks || 0)), ok = list.find(l => !adProblem(p, l, now))
  return ok ? { ad: ok, why: '' } : { ad: list[0], why: adProblem(p, list[0], now) }
}
/** the next renewal: a cycle after the last one (or after the ad was posted), never before the start or Facebook's own date */
export function nextAt(plan = {}, ad = null) {
  if (!plan.enabled || !isDay(plan.startAt)) return null
  const hm = isHour(plan.hour) ? plan.hour : '10:00', start = ilTime(plan.startAt, hm)
  const last = [plan.lastAt && (!plan.lastRef || !ad || plan.lastRef === adRef(ad)) ? ilDay(Date.parse(plan.lastAt)) : '', ad && isDay(ad.listedAt) ? ad.listedAt : ''].filter(Boolean).sort().pop()
  return new Date(Math.max(last ? ilTime(addDays(last, plan.every), hm) : start, start, Date.parse(plan.notBefore) || 0)).toISOString()
}

// ── the queue ──────────────────────────────────────────────────────────────────────────────────────
export const JOB_STATUS = {
  waiting: { he: 'ממתינה', tone: '' }, running: { he: 'בביצוע', tone: 'amber' }, done: { he: 'בוצעה ואומתה', tone: 'green' }, simulated: { he: 'הדמיה תקינה', tone: 'green' },
  failed: { he: 'נכשלה', tone: 'red' }, approval: { he: 'מחכה להחלטה', tone: 'amber' }, deferred: { he: 'פייסבוק עוד לא מאפשרת', tone: 'amber' }, cancelled: { he: 'בוטלה', tone: '' },
}
export const MODE = { simulation: 'הדמיה', test: 'בדיקה אמיתית אחת', live: 'חידוש אוטומטי' }
export const OPEN = new Set(['waiting', 'running', 'approval'])
export const DEFAULT_SETTINGS = { mode: 'simulation', paused: true, reason: 'עוד לא הופעל', tested: null }
export function cleanSettings(s = {}) {
  const tested = s.tested?.at ? { at: s.tested.at, pid: txt(s.tested.pid, 20), job: txt(s.tested.job, 60) } : null, paused = s.paused !== false
  // the automatic schedule exists only after one real renewal succeeded
  // `stopped` = nothing at all happens, also what a person asked for (a warning of Facebook, or the stop button); `paused` = only the schedule
  const stopped = s.stopped === true
  return { mode: s.mode === 'live' && tested ? 'live' : s.mode === 'test' ? 'test' : 'simulation', paused, reason: paused ? txt(s.reason, 300) : '', stopped, stopReason: stopped ? txt(s.stopReason, 300) : '', tested }
}
/** one job per property and due date — the id itself is what stops a second one */
export const jobId = (pid, dueIso, sim) => `${pid}-${ilDay(Date.parse(dueIso))}${sim ? '-sim' : ''}`
export const newJob = (id, plan, ad, o = {}) => ({ id, pid: plan.pid, ref: ad ? adRef(ad) : '', title: txt(ad?.title, 160), status: 'waiting', sim: true, test: false, attempts: 0, log: [], ...o })
/** the jobs whose time has come; `stop` = a planned property that can't be renewed, and why (told once) */
export function dueJobs({ plans = [], properties = [], listings = [], jobs = [], settings = DEFAULT_SETTINGS, now = Date.now() }) {
  const by = new Map(properties.map(p => [String(p.id), p])), open = new Set(jobs.filter(j => OPEN.has(j.status) && j.kind !== 'groups').map(j => j.pid)), ids = new Set(jobs.map(j => j.id)), make = [], stop = []
  if (settings.paused || settings.mode === 'test') return { make, stop }
  const sim = settings.mode !== 'live'
  for (const plan of plans) {
    if (!plan.enabled || plan.paused) continue
    const { ad, why } = target(plan, by.get(plan.pid), listings, now)
    if (why) { if (plan.note !== why) stop.push({ pid: plan.pid, why }); continue }
    // a simulation presses nothing, so it doesn't wait for the cycle: every chosen property, once a day
    const due = sim ? (Date.parse(plan.notBefore) > now ? null : new Date(now).toISOString()) : nextAt(plan, ad)
    if (!due || Date.parse(due) > now || open.has(plan.pid) || ids.has(jobId(plan.pid, due, sim))) continue
    make.push(newJob(jobId(plan.pid, due, sim), plan, ad, { sim, due, createdAt: new Date(now).toISOString() }))
  }
  return { make: make.sort((a, b) => a.due.localeCompare(b.due)), stop }
}
/** what the agent gets to recognise the ad and compare it: facts of the ad and the property, nothing internal (owner, contacts, notes) */
export const brief = (p = {}, ad = {}) => ({
  ad: ad ? { title: ad.title, post: ad.post || '', lid: ad.lid || '', listedAt: ad.listedAt, price: ad.price, clicks: ad.clicks } : null,
  property: { id: String(p.id), type: txt(p.type, 40), deal: p.txType === 'rent' ? 'להשכרה' : 'למכירה', street: txt(p.street, 80), city: txt(p.location, 60), price: priceOf(p), rooms: txt(p.rooms, 10), size: txt(p.size, 12), status: txt(p.status, 20), photos: (p.images || []).length },
})
/** the office's ads Facebook dates today that aren't a renewal the queue already counted: they use the daily cap too */
export function postedToday(listings = [], plans = [], now = Date.now(), jobs = []) {
  const today = ilDay(now), mine = new Set(plans.filter(p => p.lastAt && ilDay(Date.parse(p.lastAt)) === today).map(p => p.lastRef))
  // an ad the queue itself published today was counted when it was reported; it is recognised by the title the agent gave it
  const ours = new Set(jobs.filter(j => j.manual && j.endedAt && ilDay(Date.parse(j.endedAt)) === today && j.after?.title).map(j => `${j.pid}|${j.after.title}`))
  // …and an upload that ended unclear was counted too, but has no title to be recognised by: its property is enough (2026-12-30 — it was counted
  // twice, so two broken uploads filled a day of three)
  const unclear = new Set(jobs.filter(j => ['publish', 'repost'].includes(j.kind) && j.acting && !j.after?.title && (j.endedAt || j.claimedAt) && ilDay(Date.parse(j.endedAt || j.claimedAt)) === today).map(j => String(j.pid)))
  return listings.filter(l => l.kind !== 'personal' && l.listedAt === today && !mine.has(adRef(l)) && !ours.has(`${l.pid}|${txt(l.title, 160)}`) && !unclear.has(String(l.pid))).length
}

export const OUTCOMES = ['refreshed', 'unavailable', 'mismatch', 'not-found', 'blocked', 'failed', 'simulated']
const snap = s => (s && typeof s === 'object' ? { title: txt(s.title, 160), price: num(s.price), city: txt(s.city, 60), listedAt: txt(s.listedAt, 40), clicks: num(s.clicks), status: txt(s.status, 30) } : null)
/**
 * What a report does → { job, plan, pause, counted }. "refreshed" without verification is not a success: it waits for a person, and it
 * counts against the day (it may have happened). A CAPTCHA / warning / sign-out pauses everything. Nothing here is retried by itself.
 */
export function applyResult({ job, plan, report = {}, now = Date.now() }) {
  const at = new Date(now).toISOString(), outcome = OUTCOMES.includes(report.outcome) ? report.outcome : 'failed', note = txt(report.note, 500), tomorrow = new Date(now + DAY).toISOString()
  const j = { ...job, endedAt: at, outcome, note, before: snap(report.before) || job.before || null, after: snap(report.after) }, p = { ...plan, lastResult: outcome }
  const out = (status, extra = {}) => ({ job: { ...j, status }, plan: p, pause: '', counted: false, ...extra })
  if (outcome === 'blocked') { p.notBefore = tomorrow; return out('failed', { pause: note || 'פייסבוק ביקשה אימות או הציגה אזהרה' }) }
  // a simulation never moves the schedule; the next one is tomorrow
  if (job.sim) { p.lastResult = plan.lastResult; p.notBefore = tomorrow; return out(outcome === 'simulated' ? 'simulated' : outcome === 'unavailable' ? 'deferred' : outcome === 'failed' ? 'failed' : 'approval') }
  if (outcome === 'refreshed') {
    if (report.verified !== true) { p.note = 'החידוש אולי בוצע, אבל לא אומת'; return out('approval', { counted: true }) }
    p.lastAt = at; p.lastRef = job.ref; p.notBefore = null; p.note = ''
    return out('done', { counted: true })
  }
  if (outcome === 'unavailable') {
    const when = isDay(report.availableOn) ? ilTime(report.availableOn, plan.hour) : 0
    p.notBefore = new Date(Math.min(Math.max(when, now + DAY), now + 30 * DAY)).toISOString(); p.note = ''
    return out('deferred')
  }
  p.notBefore = tomorrow
  if (outcome === 'mismatch' || outcome === 'not-found') { p.note = note || (outcome === 'not-found' ? 'המודעה לא נמצאה בפייסבוק' : 'פרטי המודעה לא תואמים לנכס'); return out('approval') }
  return out('failed')
}
/** a job whose agent went silent: before the click it goes back to the queue (twice at most); after it, only a person may say what happened */
export function expire(job, now = Date.now()) {
  if (job.status !== 'running' || now - Date.parse(job.seenAt || job.claimedAt) < LEASE_MS) return null
  const log = [...(job.log || []), { at: new Date(now).toISOString(), text: 'הסוכן הפסיק לדווח' }]
  if (job.acting) return { ...job, status: 'approval', outcome: 'unknown', endedAt: new Date(now).toISOString(), note: job.manual ? 'הסוכן נותק באמצע הפעולה. בדקו בפייסבוק מה בוצע' : 'הסוכן נותק באמצע הפעולה. בדקו במודעה אם החידוש בוצע', log }
  if (job.attempts >= ATTEMPTS_MAX) return { ...job, status: 'failed', outcome: 'failed', endedAt: new Date(now).toISOString(), note: 'הסוכן נותק פעמיים לפני הפעולה', log }
  return { ...job, status: 'waiting', log }
}
