// A lead the office adds by hand (the board's "ליד חדש" → POST /api/contacts?manual=1). Pure and tested (manual-lead.test.mjs).
// → { row } (a contacts row) | { error } — a phone or an email is needed, so the lead can be reached.
import { dueIso, nextFollowUp } from './follow-up.js'
const str = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n)
export const MANUAL_SOURCES = ['phone', 'referral', 'walk-in', 'website', 'meta', 'yad2', 'other']
// a conversation in the social inbox (lib/social-hook.js) — saved with its own source, and allowed without a phone / email
const SOCIAL = ['messenger', 'instagram']
const STAGES = ['new', 'contacted', 'discovery', 'meeting', 'negotiating', 'won', 'partner', 'lost', 'nurture', 'irrelevant']

/** A task sent with a new lead (the chats tab's "לחזור אליהם" on a chat that isn't a lead yet) → a clean crm_data.tasks item, or null */
export function cleanTask(t, now = Date.now()) {
  if (!t || typeof t !== 'object') return null
  const due = dueIso(t.due), text = str(t.text, 300)
  if (!due || !text) return null
  const id = /^[a-z0-9_-]{4,32}$/i.test(String(t.id || '')) ? String(t.id) : `t${now.toString(36)}`
  return { id, text, due, done: false, createdAt: now, kind: t.kind === 'task' ? 'task' : 'followup', remind: t.remind !== false, by: 'chat' }
}
/** crm_data with one more task; its followUp follows the earliest open follow-up (lib/follow-up.js) */
export function withTask(crm, task) {
  const c = crm && typeof crm === 'object' ? crm : {}
  const tasks = [...(Array.isArray(c.tasks) ? c.tasks : []), task]
  return { ...c, tasks, followUp: nextFollowUp(tasks) || c.followUp || '' }
}

export function localPhone(raw) {
  let d = String(raw || '').replace(/\D/g, '')
  if (d.startsWith('972')) d = '0' + d.slice(3)
  if (d.length === 9 && /^5/.test(d)) d = '0' + d
  return d
}

export function manualLeadRow(b = {}, heName = '', now = Date.now()) {
  const typed = str(b.name, 80)
  const phone = localPhone(b.phone)
  const email = str(b.email, 120).toLowerCase()
  if (phone && !/^0\d{8,9}$/.test(phone)) return { error: 'מספר הטלפון לא תקין' }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'כתובת האימייל לא תקינה' }
  const social = b.social && SOCIAL.includes(b.social.platform) && /^(messenger|instagram):\d+:\d+$/.test(String(b.social.threadId || '')) ? b.social : null
  if (!phone && !email && !social) return { error: 'צריך טלפון או אימייל' }
  const wa = b.channel === 'whatsapp' && !social      // a WhatsApp chat of the office line (the inbox's "הוסף כליד")
  const name = str(heName, 80) || typed || null
  const source = social ? social.platform : wa ? 'whatsapp' : MANUAL_SOURCES.includes(b.source) ? b.source : 'other'
  const stage = STAGES.includes(b.leadStatus) ? b.leadStatus : 'new'
  const note = str(b.note, 1500)
  const crm = {
    leadStatus: stage,
    origin: { channel: social ? social.platform : wa ? 'whatsapp' : 'manual', by: 'office', ...(b.sourceDetail ? { detail: str(b.sourceDetail, 80) } : {}) },
    ...(social ? { social: { platform: social.platform, threadId: String(social.threadId), accountId: str(social.accountId, 30), userId: str(social.userId, 30), username: str(social.username, 60) } } : {}),
    ...(typed && name !== typed ? { originalName: typed } : {}),
    ...(/^p_[a-z0-9]{3,20}$/.test(String(b.projectId || '')) ? { projectId: b.projectId, projectName: str(b.projectName, 60) } : {}),
    ...(note ? { notes: [{ id: `n${now.toString(36)}`, text: note, ts: now, kind: 'note' }] } : {}),
    stageLog: [{ from: null, to: stage, at: now }],
  }
  const task = cleanTask(b.task, now)
  if (task) {
    // the screen wrote "לחזור ל<the name as typed>" — the lead is saved under its Hebrew name, so the task follows it
    const first = v => String(v || '').trim().split(/\s+/)[0]
    if (typed && name && name !== typed && task.text === `לחזור ל${first(typed)}`) task.text = `לחזור ל${first(name)}`
    Object.assign(crm, withTask(crm, task))
  }
  return { row: { name, phone: phone || null, email: email || null, message: note || null, prop_title: str(b.projectName, 60) || null, prop_location: null, source: source === 'website' || social || wa ? source : `manual_${source}`, crm_data: crm } }
}
