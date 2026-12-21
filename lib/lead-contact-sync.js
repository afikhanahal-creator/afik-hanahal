// Every lead's name, in proper Hebrew, in the office phone's WhatsApp contacts (2026-12-06 — the office: "make sure every name
// that comes in as a lead is saved in proper Hebrew in WhatsApp too"). A lead arrives from an ad (the Meta webhook / sync), the
// site's forms, a booking, by hand or from WhatsApp itself; the name is written in Hebrew on the way in (lib/hebrew-names.js,
// the Claude proofread, hebrewizeRecentNames). This puts that name into the phone's contacts (Green editContact / addContact,
// read back) and stamps the lead `crm_data.waContact { ok, name, at, how, tries, error }`, so each lead is written once and a
// rename (which syncs by itself) is noticed. A name the office saved on the phone for that number that is another name (a label,
// another person) is never overwritten — it is counted and left alone.

import { nameWithProject } from './wa-intel.js'
import { projectOfLead } from './projects.js'
import { leadProject } from '../src/lib/leadFields.js'

const HEB = /[֐-׿]/
const LAT = /[A-Za-z]/
const clean = s => String(s || '').replace(/\s+/g, ' ').trim()
export const tail9 = p => String(p || '').replace(/\D/g, '').slice(-9)
const base = s => clean(String(s || '').split(' · ')[0])
const first = s => base(s).split(' ')[0] || ''

/** a name fit to save: Hebrew letters, no Latin ones, not a phone number, not a test */
export function properHebrew(name) {
  const n = clean(name)
  if (!n || !HEB.test(n) || LAT.test(n)) return false
  if ((n.match(/\d/g) || []).length >= 5) return false
  if (/בדיקה|טסט|test/i.test(n)) return false
  return true
}
/** a phone WhatsApp can hold: Israeli mobile / landline or an international number */
export function phoneOk(phone) {
  const d = String(phone || '').replace(/\D/g, '')
  return d.length >= 9 && d.length <= 15
}

/** The project a lead's contact name carries (2026-12-18 — the office: "save her name in Hebrew with the project in WhatsApp"):
 *  the project the lead is in (by hand or by its campaign — lib/projects.js), else a Meta lead's campaign short name; '' when
 *  none is known (a plain website form gets its name alone) */
export function contactProject(lead = {}, projects = []) {
  const c = lead.crm_data || {}
  const L = { ...lead, ...c, crm_data: c }
  const p = projectOfLead(L, projects)
  if (p) return p.name
  const src = String(lead.source || c.source || '')
  return src === 'meta' || c.metaLeadId ? leadProject(L) : ''
}
/** The name saved on the phone: "ויקי · הנרייטה סאלד 22-24" when the project is known, else the lead's name */
export function contactName(lead = {}, project = '') {
  const name = clean(lead.name)
  return project ? clean(nameWithProject(name, project)) : name
}

/**
 * What to do for one lead → { act: 'skip' | 'done' | 'write' | 'keep', why }
 *   skip  — nothing to save (no phone, a name that isn't proper Hebrew yet, a test lead, the office line, gave up)
 *   done  — already saved under this very name (stamped, or the phone already holds it)
 *   write — save it now
 *   keep  — the phone holds another name for the number (the office's own label / another person): left alone
 */
export function contactPlan(lead = {}, { bookName = '', officeTails = [], maxTries = 3, project = '', force = false } = {}) {
  const c = lead.crm_data || {}
  const name = contactName(lead, project)
  if (c.test || /בדיקה|test/i.test(name)) return { act: 'skip', why: 'test' }
  if (!phoneOk(lead.phone)) return { act: 'skip', why: 'no-phone' }
  if (officeTails.includes(tail9(lead.phone))) return { act: 'skip', why: 'office' }
  if (!properHebrew(clean(lead.name))) return { act: 'skip', why: 'not-hebrew' }
  const w = c.waContact || {}
  if (w.ok && clean(w.name) === name) return { act: 'done', why: 'stamped', name }
  const book = clean(bookName)
  if (book === name) return { act: 'done', why: 'book', name }
  // the phone holds another name: overwrite only what is clearly a worse form of the same person
  // (a Latin name, a number, the first name alone, or a shorter form of this very name); anything else is the office's own
  const worse = !book || LAT.test(book) || (book.match(/\d/g) || []).length >= 5 || (!book.includes(' ') && book === first(name)) || base(name).startsWith(base(book))
  if (!worse && !force) return { act: 'keep', why: 'other-name' }
  if (!w.ok && (w.tries || 0) >= maxTries) return { act: 'skip', why: 'gave-up' }
  if (!worse) {
    // the office asked to update these too (2026-12-18): a fuller name of the same person (the same first name, more words —
    // "רונן כהן" for the lead "רונן") stays and gets the project; anything else becomes the lead's name. The old one is kept on the lead.
    const b = base(book), n = base(name)
    const fuller = first(b) === first(n) && b.split(' ').length > n.split(' ').length && properHebrew(b)
    const want = fuller ? clean(project ? nameWithProject(b, project) : b) : name
    if (want === book) return { act: 'done', why: 'book', name: want }
    return { act: 'write', why: fuller ? 'force-fuller' : 'force', name: want, prev: book }
  }
  if (!w.ok && (w.tries || 0) >= maxTries && clean(w.name) === name) return { act: 'skip', why: 'gave-up' }
  return { act: 'write', why: book ? 'replace' : 'new', name }
}
/** the phone's contacts, read once more after a pause when the first read comes back empty (Green refuses a second call within a
 *  second — an empty book must never be taken as "the phone holds no names": the pass would then write over the office's own names) */
export async function readBook(deps, { wait = 1500 } = {}) {
  for (let i = 0; i < 3; i++) {
    let b = null
    try { b = await deps.phoneBook() } catch { b = null }
    if (b && b.size) return b
    if (i < 2) await new Promise(r => setTimeout(r, wait))
  }
  return new Map()
}
/** the stamp after a write / a match */
export function contactStamp(prev = {}, name, r = {}, how = 'write', at = new Date().toISOString()) {
  const sameName = clean(prev.name) === clean(name)
  return { ok: !!r.ok, name: clean(name), at, how, saved: r.saved || '', synced: !!r.synced, error: r.ok ? '' : String(r.error || '').slice(0, 160), tries: r.ok ? 0 : (sameName ? (prev.tries || 0) : 0) + 1 }
}

/**
 * The pass (auto-tick / auto-run / the live check): leads that arrived (or changed name) in the last `hours` — or every lead with
 * `all` — compared with the phone's contacts (ONE getContacts) and written, a few a run (Green answers ~one call a second).
 * deps: { phoneBook(): Map(tail9 → { name }), saveWaContact(phone, name), officeTails: [] }
 */
export async function syncLeadContacts(client, deps, { hours = 72, all = false, ids = null, max = 4, budgetMs = 15000, dry = false, force = false, now = Date.now() } = {}) {
  if (!client) return { skipped: 'no client' }
  const t0 = Date.now()
  const out = { leads: 0, done: 0, written: 0, failed: 0, keep: 0, forced: 0, fuller: 0, skip: { 'not-hebrew': 0, 'no-phone': 0, test: 0, office: 0, 'gave-up': 0 }, todo: 0, more: false }
  const rows = []
  for (let from = 0; from < 5000; from += 1000) {
    let q = client.from('contacts').select('id,name,phone,crm_data,created_at,updated_at').range(from, from + 999)
    if (Array.isArray(ids)) q = q.in('id', ids.slice(0, 1000))   // these leads only (a landing page's, lib/source-project.js)
    else if (!all) q = q.gte('updated_at', new Date(now - hours * 3600e3).toISOString())
    const { data, error } = await q
    if (error) return { ...out, error: error.message }
    rows.push(...(data || []))
    if ((data || []).length < 1000) break
  }
  out.leads = rows.length
  if (!rows.length) return out
  const newest = new Map()
  for (const l of rows) {
    const t = tail9(l.phone); if (!t) continue
    const cur = newest.get(t)
    if (!cur || String(l.created_at || '') > String(cur.created_at || '')) newest.set(t, l)
  }
  const book = await readBook(deps, { wait: deps.bookWait ?? 1500 })
  out.book = book.size
  if (!book.size) return { ...out, error: 'phone-book-unreadable' }   // never write blind
  let projects = []
  try { projects = deps.projects ? (await deps.projects()) || [] : [] } catch { projects = [] }
  let withProject = deps.projectInName !== false
  if (typeof deps.projectInName === 'function') { try { withProject = (await deps.projectInName()) !== false } catch { withProject = true } }
  const todo = []
  for (const l of rows) {
    const t9 = tail9(l.phone)
    if (t9 && newest.get(t9) !== l) { out.skip.shared = (out.skip.shared || 0) + 1; continue }   // another lead with this number names it
    const project = withProject ? contactProject(l, projects) : ''
    const p = contactPlan(l, { bookName: book.get(tail9(l.phone))?.name || '', officeTails: deps.officeTails || [], project, force })
    if (p.act === 'skip') { out.skip[p.why] = (out.skip[p.why] || 0) + 1; continue }
    if (p.act === 'keep') { out.keep++; continue }
    if (p.act === 'done') { out.done++; if (p.why === 'book' && !dry && !(l.crm_data?.waContact?.ok)) todo.push({ l, stampOnly: true, want: p.name }); continue }
    if (p.why === 'force') out.forced++
    if (p.why === 'force-fuller') out.fuller++
    todo.push({ l, want: p.name, prev: p.prev })
  }
  out.todo = todo.filter(t => !t.stampOnly).length
  if (dry) return out
  let writes = 0
  for (const { l, stampOnly, want, prev } of todo) {
    if (Date.now() - t0 > budgetMs) { out.more = true; break }
    if (!stampOnly && writes >= max) { out.more = true; continue }
    const name = clean(l.name), save = clean(want) || name
    const r = stampOnly ? { ok: true, saved: save, synced: true } : await deps.saveWaContact(l.phone, save).catch(e => ({ ok: false, error: e.message }))
    if (!stampOnly) { writes++; if (r.ok) out.written++; else out.failed++ }
    // read the row again right before writing, so a note / stage saved a moment ago is never overwritten
    const { data: cur } = await client.from('contacts').select('crm_data,name').eq('id', l.id).maybeSingle()
    if (!cur || clean(cur.name) !== name) continue
    const c = cur.crm_data || {}
    await client.from('contacts').update({ crm_data: { ...c, waContact: { ...contactStamp(c.waContact, save, r, stampOnly ? 'book' : (prev ? 'force' : 'write')), ...((prev || c.waContact?.prevBook) ? { prevBook: c.waContact?.prevBook || prev } : {}) } } }).eq('id', l.id).then(() => {}, () => {})
  }
  return out
}

/**
 * The live check (counts only — the workflow's log is public): every lead of the last `days` days and every number that wrote to
 * the office line → { leads: { total, phone, hebrew, latin, other, inWhatsApp, otherName, missing }, incoming: { numbers, leads,
 * notLead: { review, ignored, unread } } }
 */
export async function leadCheck(client, deps, { days = 14, now = Date.now() } = {}) {
  const since = new Date(now - days * 864e5).toISOString()
  const { data: leads, error } = await client.from('contacts').select('id,name,phone,crm_data,source').gte('created_at', since).limit(2000)
  if (error) return { error: error.message }
  const book = await readBook(deps, { wait: deps.bookWait ?? 1500 })
  const L = { total: 0, phone: 0, hebrew: 0, latin: 0, other: 0, inWhatsApp: 0, otherName: 0, missing: 0, stamped: 0, bySource: {} }
  const leadTails = new Set()
  for (const l of leads || []) {
    if (l.crm_data?.test) continue
    L.total++
    const src = String(l.source || '').replace(/^manual_.*/, 'manual').replace(/^page_.*/, 'site') || 'other'
    L.bySource[src] = (L.bySource[src] || 0) + 1
    const name = clean(l.name)
    if (properHebrew(name)) L.hebrew++; else if (LAT.test(name)) L.latin++; else L.other++
    if (!phoneOk(l.phone)) continue
    L.phone++
    leadTails.add(tail9(l.phone))
    if (l.crm_data?.waContact?.ok) L.stamped++
    const b = clean(book.get(tail9(l.phone))?.name)
    if (b && (b === name || base(b) === base(name))) L.inWhatsApp++   // "ויקי · הנרייטה סאלד 22-24" is the same name
    else if (b) L.otherName++
    else L.missing++
  }
  // numbers that wrote to the office line in the window → are they in the system?
  const { data: msgs } = await client.from('wa_messages').select('phone').eq('direction', 'in').gt('ts', since).limit(5000)
  const tails = [...new Set((msgs || []).map(m => tail9(m.phone)).filter(t => t.length === 9 && !(deps.officeTails || []).includes(t)))]
  const I = { numbers: tails.length, leads: 0, notLead: { review: 0, ignored: 0, unread: 0, other: 0 } }
  const known = new Set()
  for (let from = 0; from < 10000; from += 1000) {
    const { data: rows, error: e2 } = await client.from('contacts').select('phone').not('phone', 'is', null).range(from, from + 999)
    if (e2) break
    for (const r of rows || []) known.add(tail9(r.phone))
    if ((rows || []).length < 1000) break
  }
  const wai = new Map()
  for (let i = 0; i < tails.length; i += 100) {
    const { data: rows } = await client.from('app_settings').select('key,value').in('key', tails.slice(i, i + 100).map(t => `wai:${t}`))
    for (const r of rows || []) wai.set(r.key.slice(4), r.value)
  }
  for (const t of tails) {
    if (known.has(t)) { I.leads++; continue }
    const st = wai.get(t)?.status
    if (!st) I.notLead.unread++
    else if (st === 'review') I.notLead.review++
    else if (st === 'ignored') I.notLead.ignored++
    else I.notLead.other++
  }
  // why (counts and anonymous reasons only): every lead whose name didn't make it, and the recent ones the phone shows otherwise
  const D = { failures: {}, notHebrew: { empty: 0, latin: 0, number: 0, email: 0, test: 0, other: 0 }, otherNameRecent: [] }
  for (let from = 0; from < 10000; from += 1000) {
    const { data: rows, error: e3 } = await client.from('contacts').select('name,phone,crm_data').range(from, from + 999)
    if (e3) break
    for (const l of rows || []) {
      const w = l.crm_data?.waContact
      if (w && !w.ok && w.error) { const k = String(w.error).replace(/\d{5,}/g, '#').replace(/@c\.us/g, '').slice(0, 90); D.failures[k] = (D.failures[k] || 0) + 1 }
      const n = clean(l.name)
      if (!properHebrew(n) && phoneOk(l.phone) && !l.crm_data?.test) {
        D.notHebrew[!n ? 'empty' : /@/.test(n) ? 'email' : (n.match(/\d/g) || []).length >= 5 ? 'number' : /בדיקה|test/i.test(n) ? 'test' : LAT.test(n) ? 'latin' : 'other']++
      }
    }
    if ((rows || []).length < 1000) break
  }
  for (const l of leads || []) {
    if (l.crm_data?.test || !phoneOk(l.phone)) continue
    const b = clean(book.get(tail9(l.phone))?.name), n = clean(l.name), w = l.crm_data?.waContact || {}
    if (b && b !== n && base(b) !== base(n)) D.otherNameRecent.push({ stamped: !!w.ok, how: w.how || '', synced: !!w.synced, readBackMatched: clean(w.saved) === n, sameFirst: first(b) === first(n), bookHasProject: b.includes(' · '), leadHasProject: n.includes(' · '), bookWords: b.split(' ').length, leadWords: n.split(' ').length })
  }
  return { days, book: book.size, leads: L, incoming: I, why: D }
}
