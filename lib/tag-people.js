// "@שלומי" in a note or a task: the tagged person gets a WhatsApp reminder from the office line on the day and hour chosen for
// getting back to the lead, once or several days in a row. Pure; tested in tag-people.test.mjs. Shared by the admin
// (src/TagPeople.jsx) and the server (lib/automations.js remindTasks(), api/meta.js tag-people).
//
// Every reminder is a dated task of its own on the lead ({ …a follow-up task, notify: [person ids], notifyNames, series, n, of }), so
// the database's scheduler, the follow-ups screen, the on-screen card and the stage rules treat it like any other reminder.
// The people and their phones live only in app_settings.tag_people (the repository is public); a browser gets a masked phone.
import { dueIso, israelParts, fromIsraelLocal, describeDue, defaultFollowUpText, updateTasks } from './follow-up.js'

export const MAX_PEOPLE = 40
export const MAX_REMINDERS = 14
export const TEXT_MAX = 600
const asList = v => (Array.isArray(v) ? v : [])
const uid = p => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const pad = n => String(n).padStart(2, '0')

// ── the people ──────────────────────────────────────────────────────────────────────────────────────────────────────
/** any way of typing an Israeli mobile / a number with a country code → digits with the country code, '' = not a phone */
export function tagPhone(v) {
  const raw = String(v || '').trim()
  let d = raw.replace(/\D/g, '')
  if (d.startsWith('00')) d = d.slice(2)
  if (d.startsWith('9720')) d = '972' + d.slice(4)
  if (d.startsWith('0')) d = '972' + d.slice(1)
  else if (/^5\d{8}$/.test(d)) d = '972' + d
  if (d.startsWith('972')) return /^9725\d{8}$/.test(d) ? d : ''   // WhatsApp needs a mobile
  return /^\d{10,15}$/.test(d) && /^(\+|00)/.test(raw) ? d : ''
}
/** "050-•••-5656": enough to recognise whose it is */
export function maskTagPhone(p) {
  const d = String(p || '').replace(/\D/g, ''), l = d.startsWith('972') ? '0' + d.slice(3) : d
  return l.length < 8 ? '' : `${l.slice(0, 3)}-•••-${l.slice(-4)}`
}
/** a name fit for "@name": letters, digits, spaces, ' " - and nothing that would end the tag */
export const tagName = v => String(v || '').replace(/[@\n\r\t]+/g, ' ').replace(/[^\p{L}\p{N}\p{M} '"׳״.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 40)
const sameName = (a, b) => tagName(a).toLowerCase() === tagName(b).toLowerCase()

export function cleanPeople(list) {
  const out = []
  for (const p of asList(list)) {
    const name = tagName(p?.name), phone = tagPhone(p?.phone)
    if (!name || !phone || out.some(x => x.phone === phone || sameName(x.name, name))) continue
    out.push({ id: /^p_[a-z0-9]{3,24}$/.test(String(p.id || '')) && !out.some(x => x.id === p.id) ? p.id : uid('p_'), name, phone })
    if (out.length >= MAX_PEOPLE) break
  }
  return out
}
/** { op: 'save', id?, name, phone? } · { op: 'remove', id } → { people, person, error }. A save without a phone keeps the stored one */
export function applyPeopleOp(list, b = {}) {
  const cur = cleanPeople(list)
  if (b.op === 'remove') return { people: cur.filter(p => p.id !== b.id), person: null }
  if (b.op !== 'save') return { people: cur, error: 'פעולה לא מוכרת' }
  const old = cur.find(p => p.id === b.id)
  const name = tagName(b.name), typed = String(b.phone || '').trim()
  const phone = typed ? tagPhone(typed) : old?.phone || ''
  if (!name) return { people: cur, error: 'חסר שם' }
  if (!phone) return { people: cur, error: typed ? 'מספר הנייד לא תקין. למשל: 050-1234567' : 'חסר מספר נייד' }
  const rest = cur.filter(p => p !== old)
  if (rest.some(p => sameName(p.name, name))) return { people: cur, error: `${name} כבר ברשימה. אפשר להוסיף שם משפחה` }
  const twin = rest.find(p => p.phone === phone)
  if (twin) return { people: cur, error: `המספר הזה כבר שמור אצל ${twin.name}` }
  if (!old && cur.length >= MAX_PEOPLE) return { people: cur, error: `אפשר לשמור עד ${MAX_PEOPLE} אנשים` }
  const person = { id: old?.id || uid('p_'), name, phone }
  return { people: old ? cur.map(p => (p === old ? person : p)) : [...cur, person], person }
}
/** the office's list + the system's users who have a phone (their id is "u:<user id>": they can open the lead's card) */
export function mergePeople(people, users) {
  const out = cleanPeople(people)
  for (const u of asList(users)) {
    const name = tagName(u?.name), phone = tagPhone(u?.phone)
    if (!u?.id || u.active === false || !name || !phone) continue
    const at = out.find(p => p.phone === phone)
    if (at) at.user = u.id
    else if (!out.some(p => sameName(p.name, name))) out.push({ id: `u:${u.id}`, name, phone, user: u.id })
  }
  return out
}
export const publicPeople = list => asList(list).map(p => ({ id: p.id, name: p.name, phone: maskTagPhone(p.phone), ...(String(p.id).startsWith('u:') ? { fixed: true } : {}) }))
/** the last 9 digits of every tagged person: the WhatsApp reading never turns our own people into leads */
export const peopleTails = list => asList(list).map(p => String(p.phone || '').slice(-9)).filter(t => t.length === 9)

// ── "@" in a text ───────────────────────────────────────────────────────────────────────────────────────────────────
/** the "@שלו|" the caret stands in → { start, query } or null (an email address is not a tag) */
export function mentionAt(text, caret) {
  const s = String(text || ''), c = Math.max(0, Math.min(s.length, caret == null ? s.length : caret))
  const start = s.lastIndexOf('@', c - 1)
  if (start < 0 || start >= c || (start > 0 && /[\p{L}\p{N}._-]/u.test(s[start - 1]))) return null
  const query = s.slice(start + 1, c)
  return /[\n@]/.test(query) || query.length > 30 || /^\s/.test(query) || /\s\S*\s/.test(query) ? null : { start, query }
}
/** the people whose name (any word of it) starts with what was typed */
export function matchPeople(people, query) {
  const q = tagName(query).toLowerCase()
  if (!q) return asList(people)
  return asList(people).filter(p => { const n = p.name.toLowerCase(); return n.startsWith(q) || n.split(' ').some(w => w.startsWith(q)) })
}
export function insertMention(text, at, caret, name) {
  const s = String(text || ''), head = `${s.slice(0, at.start)}@${name} `, tail = s.slice(caret).replace(/^\s+/, '')
  return { text: head + tail, caret: head.length }
}
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** who is tagged in a text, in the order they appear: "@name" exactly as saved, or a first name only one person has */
export function taggedIn(text, people) {
  let s = String(text || '')
  if (!s.includes('@')) return []
  const list = asList(people), first = p => p.name.split(' ')[0]
  const keys = []
  for (const p of list) keys.push([p.name, p])
  for (const p of list) if (first(p) !== p.name && list.filter(x => first(x) === first(p)).length === 1) keys.push([first(p), p])
  keys.sort((a, b) => b[0].length - a[0].length)
  const hits = []
  for (const [k, p] of keys) s = s.replace(new RegExp(`(^|[^\\p{L}\\p{N}._-])@${esc(k)}(?![\\p{L}\\p{N}])`, 'giu'), (m, pre, at) => { hits.push([at, p]); return pre + ' '.repeat(m.length - pre.length) })
  return [...new Map(hits.sort((a, b) => a[0] - b[0]).map(h => [h[1].id, h[1]])).values()]
}
/** the text without the tags, for the task and the message ("@שלומי לחזור אליה" → "לחזור אליה") */
export function withoutTags(text, people) {
  let s = String(text || '')
  const names = asList(people).flatMap(p => [p.name, p.name.split(' ')[0]]).sort((a, b) => b.length - a.length)
  for (const n of names) s = s.replace(new RegExp(`(^|[^\\p{L}\\p{N}._-])@${esc(n)}(?![\\p{L}\\p{N}])[,:]?`, 'giu'), '$1')
  return s.replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/^[\s,:·-]+|\s+$/g, '')
}
/** the text in parts for drawing: [{ t, tag }] with the tagged names marked */
export function mentionParts(text, names) {
  const s = String(text || ''), list = [...new Set(asList(names).flatMap(n => [n, String(n).split(' ')[0]]).filter(Boolean))].sort((a, b) => b.length - a.length)
  if (!list.length || !s.includes('@')) return [{ t: s }]
  const out = []
  let last = 0
  for (const m of s.matchAll(new RegExp(`@(?:${list.map(esc).join('|')})(?![\\p{L}\\p{N}])`, 'giu'))) {
    if (m.index > last) out.push({ t: s.slice(last, m.index) })
    out.push({ t: m[0], tag: true }); last = m.index + m[0].length
  }
  if (last < s.length) out.push({ t: s.slice(last) })
  return out
}

// ── the days ────────────────────────────────────────────────────────────────────────────────────────────────────────
const addDays = (y, m, d, n) => { const x = new Date(Date.UTC(y, m - 1, d + n)); return `${x.getUTCFullYear()}-${pad(x.getUTCMonth() + 1)}-${pad(x.getUTCDate())}` }
/** the same hour on the next day that isn't Saturday */
export function nextDay(at) {
  const iso = dueIso(at)
  if (!iso) return ''
  const p = israelParts(iso), hm = `${pad(p.h)}:${pad(p.min)}`
  for (let i = 1; i < 4; i++) { const r = fromIsraelLocal(addDays(p.y, p.m, p.d, i), hm); if (israelParts(r).wd !== 6) return r }
  return ''
}
/** `days` reminders, day after day at the same hour, from `first` (kept as picked; Saturdays are skipped) */
export function seriesDates(first, days) {
  const iso = dueIso(first)
  if (!iso) return []
  const out = [iso]
  while (out.length < Math.min(MAX_REMINDERS, Math.max(1, days))) out.push(nextDay(out[out.length - 1]))
  return out
}
/** 1, 2, 3… = the dates are a run of that many days; 0 = picked one by one */
export const runOf = dues => { const s = seriesDates(asList(dues)[0], asList(dues).length); return s.length && s.length === dues.length && s.every((x, i) => Math.abs(Date.parse(x) - Date.parse(dues[i])) < 60e3) ? s.length : 0 }
/** the first reminder moves; a run of days moves with it */
export const withFirst = (dues, v) => (!dueIso(v) ? asList(dues) : runOf(dues) > 1 ? seriesDates(v, dues.length) : cleanDues([v, ...asList(dues).slice(1)]))
export const hasPast = (dues, now = Date.now()) => asList(dues).some(d => Date.parse(dueIso(d)) < now - 60e3)
/** clean, in order, no minute twice */
export function cleanDues(dues) {
  return [...new Set(asList(dues).map(dueIso).filter(Boolean).map(x => new Date(Math.floor(Date.parse(x) / 60e3) * 60e3).toISOString()))].sort().slice(0, MAX_REMINDERS)
}

// ── the tasks ───────────────────────────────────────────────────────────────────────────────────────────────────────
/** One task per date → { tasks: [new], patch } or null without a date. Nobody tagged = the office's own reminder, as before */
export function tagTasks(lead, { text = '', people = [], dues = [], kind = 'followup', remind = true, noteId = '', now = Date.now() } = {}) {
  const at = cleanDues(dues)
  if (!at.length) return null
  const who = asList(people), series = at.length > 1 ? uid('s') : ''
  const what = withoutTags(text, who).slice(0, TEXT_MAX) || defaultFollowUpText(lead)
  const tasks = at.map((due, i) => ({
    id: uid('t'), text: what, due, done: false, createdAt: now, kind, remind: !!remind,
    ...(who.length ? { notify: who.map(p => p.id), notifyNames: who.map(p => p.name) } : {}),
    ...(series ? { series, n: i + 1, of: at.length } : {}), ...(noteId ? { noteId } : {}),
  }))
  return { tasks, patch: updateTasks(lead, [...asList(lead?.tasks), ...tasks]) }
}
export const seriesLeft = (tasks, t) => (t?.series ? asList(tasks).filter(x => x && !x.done && x.series === t.series) : [])
/** stop every reminder of the series that wasn't handled yet → the patch */
export function stopSeries(lead, series, now = Date.now()) {
  return updateTasks(lead, asList(lead?.tasks).map(t => (t && t.series === series && !t.done ? { ...t, done: true, doneAt: now, closedBy: 'series' } : t)))
}

// ── the message ─────────────────────────────────────────────────────────────────────────────────────────────────────
const local = p => { const d = String(p || '').replace(/\D/g, ''); return d.startsWith('972') ? '0' + d.slice(3) : d }
const intl = p => { const l = local(p); return l.startsWith('0') ? '972' + l.slice(1) : l }
/** What the tagged person gets: who to call back, what they are connected to, what we wrote, the phone */
export function tagReminderText(lead, task, person, { now = Date.now(), site = 'https://www.afikhanahal.co.il' } = {}) {
  const name = String(lead?.name || '').trim() || 'ליד בלי שם', what = String(task?.text || '').trim()
  const about = [lead?.projectName, lead?.campaign, lead?.prop_title].map(x => String(x || '').trim()).filter(x => x && x !== '__none')[0]
  const plain = task?.kind === 'task'
  // short blocks with an empty line between them: who · what about · how to reach them · when. WhatsApp makes a number written
  // +972… a link of its own (a tap offers a call); a tel: link stays plain text there
  const blocks = [
    [`היי ${String(person?.name || '').split(' ')[0]}, תזכורת מאפיק הנחל:`],
    [plain ? `*משימה: ${name}*` : `*לחזור ל${name}*`, about ? `קשור ל: ${about}` : ''],
    [what && what !== defaultFollowUpText(lead) ? `*${plain ? 'מה לעשות' : 'ההערה'}:* ${what}` : '', lead?.needs ? `*מחפשים:* ${lead.needs}` : ''],
    lead?.phone ? ['*טלפון לחזרה:*', `+${intl(lead.phone).replace(/^972(\d{2})(\d{3})(\d{4})$/, '972 $1-$2-$3')}`] : [],
    /^05\d{8}$/.test(local(lead?.phone)) ? ['*לכתוב בוואטסאפ:*', `https://wa.me/${intl(lead.phone)}`] : [],
    [`נקבע ל${describeDue(task?.due, { now })}${task?.of > 1 ? ` · תזכורת ${task.n} מתוך ${task.of}` : ''}`],
    person?.user && lead?.id != null ? ['*כרטיס הליד:*', `${site}/admin-panel/leads?lead=${encodeURIComponent(lead.id)}`] : [],
  ]
  return blocks.map(b => b.filter(Boolean).join('\n')).filter(Boolean).join('\n\n')
}
