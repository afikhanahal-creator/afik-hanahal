// "מרקטפלייס" → "מה עולה ומתי" (2026-12-23 — the office: "make it easy to understand which properties we publish, which one goes up and when,
// and show the photos and our personal items"). Pure rules: one row per PROPERTY (not per ad) with what is on air now and what goes up next,
// the coming uploads in order, and the account's personal items. The screen is src/MarketNow.jsx. Tested in lib/market-lineup.test.mjs.
import { isOpen } from './market-sync.js'
import { UPLOADS, VISITS, heldBy } from './market-now.js'

/** the actions that put an ad in front of people again; an edit, a price, a deletion or a pass in groups isn't "going up" */
export const GOES_UP = new Set(['publish', 'repost', 'renew'])
const RANK = ['live', 'review', 'pending', 'rejected']
const refOf = l => `${l.account}:${l.key}`

/** cards = MarketAds' cards ({ p, l, state, own }), order = queueOrder(), upOf(card) → the day its ad last went up */
export function lineup({ cards = [], order = [], jobs = [], upOf = c => c.l?.listedAt || '' } = {}) {
  const by = new Map()
  for (const c of cards) { if (!by.has(c.p.id)) by.set(c.p.id, []); by.get(c.p.id).push(c) }
  const rows = [...by.values()].map(list => {
    const p = list[0].p, ads = list.filter(c => c.l), best = RANK.map(s => ads.filter(c => c.state === s)).find(x => x.length) || ads
    const newest = [...best].sort((a, b) => String(upOf(b)).localeCompare(String(upOf(a))))[0] || null
    const mine = order.filter(x => x.job.pid === p.id && x.job.status !== 'approval'), next = mine.find(x => GOES_UP.has(x.job.kind)) || null
    const ask = jobs.find(j => j.pid === p.id && j.status === 'approval') || null
    return { id: p.id, p, card: newest || list[0], state: newest?.state || 'none', ads: ads.length, onAir: ads.some(c => c.state === 'live'), up: newest ? upOf(newest) : '', next, other: mine.filter(x => x !== next).length, ask }
  })
  const group = r => (r.next ? 0 : r.ask ? 1 : !r.ads ? 2 : 3)
  return rows.sort((a, b) => group(a) - group(b) || (a.next?.pos ?? 0) - (b.next?.pos ?? 0) || String(a.up || '9').localeCompare(String(b.up || '9')))
}

/** the coming uploads, in the order they will run, with the photo each goes up with: [{ job, at, running, pos, p, l, photo, photos }] */
export function upcoming({ order = [], properties = [], listings = [] } = {}) {
  return order.filter(x => GOES_UP.has(x.job.kind) && x.job.status !== 'approval').map(x => {
    const j = x.job, p = properties.find(z => z.id === j.pid) || null, l = listings.find(z => refOf(z) === j.ref) || null
    // a renewal keeps the ad's own photos; a new ad and an upload again take the request's, else the property's
    const list = j.kind !== 'renew' && j.pack?.photos?.length ? j.pack.photos : p?.images?.length ? p.images : [p?.image || l?.thumb].filter(Boolean)
    return { ...x, p, l, photo: list[0] || l?.thumb || '', photos: list.length }
  })
}

/** the account's ads that aren't real estate: the open ones (running first, newest first) and the ones that were sold or closed */
export function personalItems({ listings = [], order = [] } = {}) {
  const all = listings.filter(l => l.kind === 'personal' && l.status !== 'gone').map(l => ({ l, ref: refOf(l), next: order.find(x => x.job.ref === refOf(l) && x.job.status !== 'approval') || null }))
  const newest = (a, b) => String(b.l.listedAt || '').localeCompare(String(a.l.listedAt || ''))
  return {
    open: all.filter(x => isOpen(x.l)).sort((a, b) => Number(b.l.status === 'active') - Number(a.l.status === 'active') || newest(a, b)),
    closed: all.filter(x => !isOpen(x.l)).sort(newest),
  }
}

// ── "המודעות" (2026-12-30 — the office: "see clearly which ads are active, which wait in the queue, when each went up last and when it goes up
// again, and schedule easily"). One row per AD, one answer to "when does it go up again", whoever asked for it: a person's request, or the
// autopilot's own plan (the screen used to say "not scheduled" about ads the autopilot had already given a day).
const ilDay = t => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date(t))
const plusDays = (k, n) => new Date(Date.parse(`${k}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10)

/** what happens next to a card's ad: { type: 'ask' | 'job' | 'pilot' | 'none', … }. `mine` = the queue's items of this ad */
export function nextOf(c, { mine = [], pilot = [], jobs = [] } = {}) {
  const ask = [c.own, c.grp].find(j => j?.status === 'approval')
  if (ask) return { type: 'ask', job: ask }
  const up = mine.find(x => GOES_UP.has(x.job.kind)), any = up || mine[0]
  if (any) return { type: 'job', x: any, job: any.job, at: any.at || null, running: !!any.running, held: heldBy(any.job, jobs), pos: any.pos, goesUp: !!up, more: mine.length - 1 }
  const r = pilot.find(z => String(z.pid) === String(c.p.id) && (z.ref || '') === (c.ref || ''))
  if (r?.day && !r.job && !r.why) return { type: 'pilot', day: r.day, kind: r.kind }
  return { type: 'none', skip: r?.why || '' }
}
export const LEDGER_GROUPS = { care: 'צריך אתכם', next: 'עם מועד הבא', live: 'פעילות, בלי מועד הבא', off: 'לא באוויר' }

/** every ad (and every property on the market without one) as a row: is it on air, when it went up last, when it goes up again */
export function ledger(x) {
  // two open ads of one property stand together, under the first of them, inside their group
  const rows = sortedRows(x), out = []
  for (const r of rows) if (!out.includes(r)) out.push(r, ...rows.filter(q => q !== r && !out.includes(q) && q.group === r.group && q.c.p.id != null && q.c.p.id === r.c.p.id && r.c.of > 1))
  return out
}
function sortedRows({ cards = [], order = [], jobs = [], pilot = [], upOf = c => c.l?.listedAt || '' } = {}) {
  const taken = new Set()
  const rows = cards.map(c => {
    const ids = [c.own, c.grp].filter(Boolean).map(j => j.id), mine = order.filter(x => ids.includes(x.job.id))
    mine.forEach(x => taken.add(x.job.id))
    return { id: c.id, c, mine }
  })
  // a request whose ad is no longer in the list (it was replaced on Facebook meanwhile) still belongs to the property: its first ad shows it
  for (const x of order) if (x.job.pid && !taken.has(x.job.id)) { const r = rows.find(r => String(r.c.p.id) === String(x.job.pid) && r.c.i <= 1); if (r) r.mine.push(x) }
  return rows.map(r => {
    const { c } = r, next = nextOf(c, { mine: [...r.mine].sort((a, b) => (a.pos ?? 0) - (b.pos ?? 0)), pilot, jobs }), live = c.state === 'live' || c.state === 'review'
    const group = next.type === 'ask' || next.held || (c.l && !c.p.onMarket) || c.state === 'rejected' ? 'care' : next.type !== 'none' ? 'next' : live ? 'live' : 'off'
    return { id: c.id, c, next, live, group, up: c.l ? upOf(c) : '' }
  }).sort((a, b) => {
    const g = Object.keys(LEDGER_GROUPS), d = g.indexOf(a.group) - g.indexOf(b.group); if (d) return d
    if (a.group === 'next') return whenKey(a.next).localeCompare(whenKey(b.next)) || (a.next.pos ?? 99) - (b.next.pos ?? 99)
    return String(a.up || '9').localeCompare(String(b.up || '9'))   // the ad that went up longest ago is the one to schedule first
  })
}
/** one sortable time for a job's estimate and for the autopilot's day (a day without an hour sorts after that day's hours) */
export const whenKey = n => (n.running ? '0' : n.type === 'pilot' ? `${n.day}T99` : n.at ? `${ilDay(n.at)}T${new Date(n.at).toISOString().slice(11, 16)}` : '9')

/** the coming days with what goes up on each, and how many of the day's uploads are taken → [{ day, items, used, cap }] + how many come later */
export function daysAhead({ order = [], pilot = [], properties = [], listings = [], days = 7, cap = 3, usedToday = 0, now = Date.now() } = {}) {
  const today = ilDay(now), out = Array.from({ length: days }, (_, i) => ({ day: plusDays(today, i), items: [], used: i ? 0 : usedToday, cap })), at = k => out.find(d => d.day === k)
  let later = 0, waiting = 0
  for (const x of upcoming({ order, properties, listings })) {
    const k = x.running ? today : x.at ? ilDay(x.at) : ''
    if (!k) { waiting++; continue }
    const d = at(k); if (!d) { if (k > today) later++; continue }
    d.items.push({ ...x, type: 'job', kind: x.job.kind }); d.used++
  }
  for (const r of pilot) if (r.day && !r.job && !r.why) {
    const d = at(r.day < today ? today : r.day); if (!d) { later++; continue }
    const p = properties.find(z => String(z.id) === String(r.pid)) || null, l = listings.find(z => refOf(z) === r.ref) || null
    d.items.push({ type: 'pilot', kind: r.kind, day: r.day, ref: r.ref, p, l, at: null, photo: p?.images?.[0] || p?.image || l?.thumb || '' }); d.used++
  }
  return { days: out, later, waiting }
}

/** the time a person chose, when the queue can't keep it → why, in words that are true ('' = it keeps it, or nobody chose a time) */
export function delayWhy(x, { order = [], cap = 3, usedToday = 0, hours = [8, 21], now = Date.now() } = {}) {
  const j = x?.job, due = Date.parse(j?.due || 0), t = Date.parse(x?.at || 0)
  if (!j || x.running || !due || !t || t - due < 45 * 60e3) return ''
  // the autopilot's turn, or a request the system itself put back in the queue: nobody chose that time, so there is nothing to explain
  if (!j.movedAt && (j.pilot || j.settledAt)) return ''
  const chosen = j.movedAt || due - Date.parse(j.createdAt || 0) > 2 * 60e3
  if (!chosen || due < now - 864e5) return ''
  const k = ilDay(due), h = Number(new Date(due).toLocaleTimeString('en-GB', { hour: '2-digit', timeZone: 'Asia/Jerusalem' }).slice(0, 2))
  if (h < hours[0] || h > hours[1]) return `מחשב המשרד עובד בין ${String(hours[0]).padStart(2, '0')}:00 ל-${hours[1] + 1}:00`
  const same = order.filter(y => y !== x && y.at && ilDay(y.at) === k && GOES_UP.has(y.job.kind)).length + (k === ilDay(now) ? usedToday : 0)
  if (ilDay(t) !== k && same >= cap) return `באותו יום כבר מלאה המכסה, ${cap} העלאות`
  // uploads go up only in the computer's own visits, so 10:00 becomes 13:15 even in an empty day
  if (UPLOADS.has(j.kind)) { const hm = x => new Date(x).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' }), first = VISITS.find(v => v >= hm(due)); if (first ? ilDay(t) === k && hm(t) === first : hm(t) === VISITS[0]) return `מודעות עולות רק ב-${VISITS.join(', ')}` ; return 'יש העלאות אחרות לפניה בתור' }
  return ilDay(t) === k ? 'יש פעולה אחרת לפניה, ומשאירים שעה בין שתיים' : 'יש פעולות אחרות לפניה בתור'
}

// ── the board: a day has three moments (the agent's own visits), and one upload fits in each ──
export const MOMENTS = [{ at: '09:15', due: '09:00', he: 'בוקר' }, { at: '13:15', due: '13:00', he: 'צהריים' }, { at: '17:15', due: '17:00', he: 'אחר הצהריים' }]
const ilHM = t => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' })
/** a day of daysAhead() → its three moments: { ...moment, items, past, free }. The autopilot's plans (a day without an hour) take the free ones, in order */
export function moments(day, { now = Date.now() } = {}) {
  const today = ilDay(now), hm = ilHM(now), out = MOMENTS.map(m => ({ ...m, day: day.day, items: [], past: day.day < today || (day.day === today && m.at <= hm) }))
  const jobs = day.items.filter(x => x.type === 'job'), plans = day.items.filter(x => x.type !== 'job')
  for (const x of jobs) { const h = x.running || !x.at ? hm : ilHM(x.at); out[h < '11:30' ? 0 : h < '15:30' ? 1 : 2].items.push(x) }
  for (const x of plans) (out.find(m => !m.past && !m.items.length) || out[2]).items.push(x)
  return out.map(m => ({ ...m, free: !m.past && !m.items.length && day.used < day.cap }))
}
/** the first moments nobody took: [{ day, at, due, he }] */
export const freeMoments = (days = [], o = {}) => days.flatMap(d => moments(d, o)).filter(m => m.free)
