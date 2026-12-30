// "מרקטפלייס": the queue's order and the filters every tab shares (pure, tested in lib/market-filter.test.mjs).
// The queue is read the way the agent takes it: what runs now first, then by the time it is expected (the server's forecast, else its own
// time), then a person's request before the autopilot's before the schedule's (the server's `rank`), then the oldest. A filter is a set of
// fields, each one a value (or several) per item; a field's counts are computed with the OTHER fields applied, so a chip never offers a
// choice that would show nothing.
import { heldBy } from './market-now.js'
const OPEN = new Set(['waiting', 'running'])
const rank = j => (j.pilot ? 1 : j.kind === 'price' ? 3 : j.manual ? 2 : 0)
const t = v => (v ? Date.parse(v) || 0 : 0)

/** the queue in the order it will run: [{ job, pos, at, running }] — `pos` from 1 */
export function queueOrder(jobs = [], eta = {}) {
  const list = jobs.filter(j => j && !j.sim && OPEN.has(j.status))
  const held = new Set(list.filter(j => heldBy(j, jobs)).map(j => j.id))   // it waits for a person's decision about another request: last, with no time
  const when = j => (j.status === 'running' ? 0 : held.has(j.id) ? Infinity : Math.max(t(eta?.[j.id]), t(j.due)) || t(j.due) || Infinity)
  return list.sort((a, b) => Number(b.status === 'running') - Number(a.status === 'running') || when(a) - when(b) || rank(b) - rank(a)
    || String(a.due || '').localeCompare(String(b.due || '')) || String(a.id).localeCompare(String(b.id)))
    .map((job, i) => ({ job, pos: i + 1, running: job.status === 'running', ...(held.has(job.id) ? { held: true } : {}), at: job.status === 'running' || held.has(job.id) ? '' : eta?.[job.id] && t(eta[job.id]) >= t(job.due) ? eta[job.id] : job.due || '' }))
}
/** an ad's (else its property's) first place in the queue: `${pid}|${ref}` and `${pid}|` → the queue item */
export function queueIndex(order = []) {
  const m = new Map()
  for (const q of order) {
    const k = `${q.job.pid}|${q.job.ref || ''}`
    if (!m.has(k)) m.set(k, q)
    if (!m.has(`${q.job.pid}|`)) m.set(`${q.job.pid}|`, q)
  }
  return m
}
/** the queue item of an ad (by its ref), or of a property with no ad (ref '') */
export const queueOf = (idx, pid, ref = '') => idx.get(`${pid}|${ref || ''}`) || null

// ── text search: every word, in any order, quotes / dashes / final letters forgiven ──────────────────────────────────
const FINAL = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' }
export const normText = s => String(s ?? '').toLowerCase().replace(/[ךםןףץ]/g, c => FINAL[c]).replace(/["'״׳`\-–—_.,:;()/\\|]+/g, ' ').replace(/\s+/g, ' ').trim()
export function matchText(text, q) {
  const words = normText(q).split(' ').filter(Boolean)
  if (!words.length) return true
  const hay = normText(text), flat = hay.replace(/ /g, '')
  return words.every(w => hay.includes(w) || flat.includes(w))
}

// ── fields ────────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * fields: [{ key, label, of: item => value | [values], labels?: { value: text }, order?: [values] }]
 * f: { q, [key]: [values] } — an empty / missing list means "all".
 */
const vals = (field, item) => { const v = field.of(item); return (Array.isArray(v) ? v : [v]).filter(x => x !== '' && x != null).map(String) }
function passes(item, fields, f, skip = '') {
  for (const fd of fields) {
    if (fd.key === skip) continue
    const want = f?.[fd.key]
    if (Array.isArray(want) && want.length && !vals(fd, item).some(v => want.includes(v))) return false
  }
  return true
}
export function filterItems(items = [], fields = [], f = {}, text = null) {
  return items.filter(it => passes(it, fields, f) && (!text || matchText(text(it), f.q)))
}
/** per field, its options with counts (the other fields and the search applied); options with nothing are left out unless chosen */
export function facets(items = [], fields = [], f = {}, text = null) {
  const pool = text ? items.filter(it => matchText(text(it), f.q)) : items
  return fields.map(fd => {
    const counts = new Map()
    for (const it of pool) if (passes(it, fields, f, fd.key)) for (const v of new Set(vals(fd, it))) counts.set(v, (counts.get(v) || 0) + 1)
    const chosen = Array.isArray(f[fd.key]) ? f[fd.key] : []
    for (const v of chosen) if (!counts.has(v)) counts.set(v, 0)
    const order = fd.order || []
    const options = [...counts].map(([value, n]) => ({ value, n, label: fd.labels?.[value] ?? value, on: chosen.includes(value) }))
      .sort((a, b) => (order.includes(a.value) ? order.indexOf(a.value) : 999) - (order.includes(b.value) ? order.indexOf(b.value) : 999) || b.n - a.n || String(a.label).localeCompare(String(b.label), 'he'))
    return { key: fd.key, label: fd.label, options, chosen }
  }).filter(x => x.options.length > 1 || x.chosen.length)
}
/** the chosen values as removable pills: [{ key, value, label, field }] */
export function activeChips(fields = [], f = {}) {
  return fields.flatMap(fd => (Array.isArray(f[fd.key]) ? f[fd.key] : []).map(v => ({ key: fd.key, value: v, field: fd.label, label: fd.labels?.[v] ?? v })))
}
export const activeCount = (fields = [], f = {}) => activeChips(fields, f).length + (String(f.q || '').trim() ? 1 : 0)
/** toggle one value of one field */
export function toggle(f = {}, key, value) {
  const cur = Array.isArray(f[key]) ? f[key] : []
  return { ...f, [key]: cur.includes(value) ? cur.filter(v => v !== value) : [...cur, value] }
}
/** a stored filter, kept only for fields that exist and values that are strings */
export function cleanFilter(raw, fields = [], extra = []) {
  const out = { q: typeof raw?.q === 'string' ? raw.q.slice(0, 80) : '' }
  for (const fd of fields) if (Array.isArray(raw?.[fd.key])) out[fd.key] = raw[fd.key].filter(v => typeof v === 'string').slice(0, 20)
  for (const k of extra) if (typeof raw?.[k] === 'string') out[k] = raw[k].slice(0, 40)
  return out
}

// ── the values the tabs filter on ──────────────────────────────────────────────────────────────────────────────────
export const DEAL_LABELS = { sale: 'למכירה', rent: 'להשכרה' }
export const PERF_LABELS = { weak: 'חלשה', ok: 'רגילה', good: 'טובה', early: 'חדשה, עוד מוקדם', none: 'עוד אין מספרים' }
export const PERF_ORDER = ['weak', 'ok', 'good', 'early', 'none']
export const QUEUE_LABELS = { repost: 'העלאה מחדש', renew: 'חידוש', publish: 'פרסום', groups: 'קבוצות', cover: 'תמונה ראשית', price: 'עדכון מחיר', edit: 'עריכה', remove: 'מחיקה', none: 'לא בתור' }
export const QUEUE_ORDER = ['repost', 'renew', 'publish', 'groups', 'cover', 'price', 'remove', 'none']
export const SOURCE_LABELS = { person: 'בקשה של אדם', pilot: 'הטייס האוטומטי', schedule: 'חידוש קבוע' }
export const jobSource = j => (j.pilot ? 'pilot' : j.manual ? 'person' : 'schedule')
