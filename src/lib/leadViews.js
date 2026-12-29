// The ready-made views over the leads board (the row of tabs above the pipeline and the table). Pure, tested.
// Each one answers a question the office asks in the morning; the count on the tab is how many leads it holds.
import { taskAgenda, reminderAllowed, israelParts } from '../../lib/follow-up.js'
import { lastContact } from './leadFields.js'

const DAY = 864e5
const ms = v => (typeof v === 'number' ? v : Date.parse(v || '')) || 0
const list = v => (Array.isArray(v) ? v : [])
const dayKey = t => { const p = israelParts(t); return p.y * 1e4 + p.m * 100 + p.d }

/** Stages a deal is moving through: only here is "nobody spoke to them for a week" a problem */
const MOVING = new Set(['contacted', 'discovery', 'meeting', 'negotiating'])
export const QUIET_DAYS = 7

/** A person wrote a note, called or moved the stage (a 🔗 note is written by the system) */
export function touched(l) {
  return !!l?.lastCallAt || list(l?.stageLog).length > 0 || list(l?.notes).some(n => n?.ts && !/^🔗/.test(n.text || ''))
}

/** Something to do for this lead by the end of today (Israel time), late ones included */
export function dueByTonight(l, now = Date.now()) {
  const today = dayKey(now), a = taskAgenda([l], { now })
  if ([...a.overdue, ...a.upcoming].some(x => !x.done && dayKey(x.due) <= today && reminderAllowed(l, x.task))) return true
  const f = ms(l?.followUp)
  return !!f && dayKey(f) <= today && reminderAllowed(l, { kind: 'followup' }) && !list(l?.tasks).length
}

/** No contact of any kind for a week, in a stage that should be moving, and nobody planned to get back to them */
export function goneQuiet(l, wa, now = Date.now()) {
  if (!MOVING.has(l?.leadStatus)) return false
  const last = Math.max(ms(l.ts), lastContact(l, null, now)?.at || 0, wa?.in || 0, wa?.out || 0,
    ...list(l.notes).map(n => ms(n?.ts)), ...list(l.stageLog).map(s => ms(s?.at)))
  if (now - last < QUIET_DAYS * DAY) return false
  return ms(l.followUp) <= now && !taskAgenda([l], { now }).upcoming.some(x => !x.done)
}

export const LEAD_VIEWS = [
  { id: 'all',       he: 'כל הלידים',        en: 'All leads' },
  { id: 'week',      he: 'חדשים השבוע',      en: 'New this week' },
  { id: 'untouched', he: 'עוד לא טופלו',     en: 'Not handled yet' },
  { id: 'waiting',   he: 'ממתינים לתשובה',   en: 'Waiting for a reply', urgent: true },
  { id: 'today',     he: 'לחזור אליהם היום', en: 'Get back today', urgent: true },
  { id: 'quiet',     he: 'לא דיברנו שבוע',   en: 'Quiet for a week' },
]

/**
 * leads → { all: [...], week: [...], … } in the leads' own order. ctx.waiting(phone) / ctx.wa(phone) read the live stores;
 * without the WhatsApp times (ctx.wa missing) "quiet" is null: the screen hides it rather than count people we did write to.
 */
export function leadViews(leads, { waiting = () => null, wa = null, now = Date.now() } = {}) {
  const all = list(leads)
  return {
    all,
    week: all.filter(l => now - ms(l.ts) < 7 * DAY),
    untouched: all.filter(l => (l.leadStatus || 'new') === 'new' && !touched(l)),
    waiting: all.filter(l => l.phone && waiting(l.phone)),
    today: all.filter(l => dueByTonight(l, now)),
    quiet: wa ? all.filter(l => goneQuiet(l, l.phone ? wa(l.phone) : null, now)) : null,
  }
}
