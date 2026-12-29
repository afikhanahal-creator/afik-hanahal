// WhatsApp Lead Intelligence — the server side (rules: lib/wa-intel.js). Every incoming message of the office line is read here:
// the webhook (api/meta.js handleGreenHook → onIncoming, in the background) and, as a safety net, auto-tick (tick) — so a
// message the webhook missed (catchUpMessages brings it into wa_messages) is still read. Nothing is ever sent to the person:
// a lead, a project, a Hebrew name, a summary and a draft reply are written for the office; the office line gets one notice.
//
// Storage, no new table: app_settings rows `wai:<last 9 digits>` (one per number — the latest analysis, the status, the lead),
// `wai-lock:<last 9>` (one worker per number at a time) and `wa_intel_settings`. The lead's own copy is crm_data.waIntel.
import { claudeJson } from './claude-json.js'
import { createStore } from './property-store.js'
import { cleanProjects, projectOfLead } from './projects.js'
import { specForText, projectForSpec } from './source-project.js'
import { manualLeadRow, cleanTask, withTask } from './manual-lead.js'
import { hebrewFullName, isLatinName } from './hebrew-names.js'
import { transcribeAudio, voiceProvider } from './transcribe.js'
import { findLeadByPhone, saveWaContact, notifyTeam, getSetting, phoneBook, tagPeople } from './automations.js'
import { peopleTails } from './tag-people.js'
import { SYSTEM, SCHEMA, buildPrompt, catalog, conversationText, considerMessage, nameDecision, projectDecision, leadAction, intelRecord, leadPatch, noticeText, intelStats, cleanSettings, scoreBand, nameWithProject, bookNameFix, personBookName, analysisDue, countRead } from './wa-intel.js'
import { toggleProjectInName } from '../src/lib/leadFields.js'

const SUPA_URL = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
const SUPA_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''
// Haiku 5.5 (2026-12-08, the office chose it): every incoming message may be read, and it costs ~40× less than Opus
const MODEL = 'claude-haiku-5-5'
const OFFICE = (process.env.BUSINESS_NOTIFY_CHATID || '972559811814').replace(/@.*/, '').replace(/\D/g, '')
const OFFICE_TAILS = [OFFICE.slice(-9), '559811814']
const tail9 = p => String(p || '').replace(/\D/g, '').slice(-9)
const intl = p => { const d = String(p || '').replace(/\D/g, ''); return d.startsWith('972') ? d : d.startsWith('0') ? `972${d.slice(1)}` : d.length === 9 ? `972${d}` : d }
const nowIso = () => new Date().toISOString()
let _store = null
const store = () => (_store ||= createStore({ supaUrl: SUPA_URL, supaKey: SUPA_KEY, timeoutMs: 8000 }))
// the outside world, swappable in tests (wa-intel-server.test.mjs)
const D = { findLeadByPhone, saveWaContact, notifyTeam, getSetting, phoneBook, claudeJson, transcribeAudio, voiceProvider, properties: () => store().list({ timeout: 8000 }) }
export function __setDeps(o) { Object.assign(D, o) }

async function readKey(client, key) { const { data } = await client.from('app_settings').select('value,updated_at').eq('key', key).maybeSingle(); return data?.value ?? null }
async function writeKey(client, key, value) { const { error } = await client.from('app_settings').upsert({ key, value, updated_at: nowIso() }, { onConflict: 'key' }); if (error) throw new Error(error.message) }

export async function getSettings(client) { return cleanSettings((await readKey(client, 'wa_intel_settings').catch(() => null)) || {}) }

// one worker per number: a row that exists means "busy" (older than 2 minutes = a worker that died — taken over)
async function lock(client, t) {
  const key = `wai-lock:${t}`
  const { error } = await client.from('app_settings').insert({ key, value: { at: nowIso() }, updated_at: nowIso() })
  if (!error) return true
  const { data } = await client.from('app_settings').select('updated_at').eq('key', key).maybeSingle()
  if (data && Date.now() - Date.parse(data.updated_at) > 120e3) { await client.from('app_settings').update({ value: { at: nowIso() }, updated_at: nowIso() }).eq('key', key); return true }
  return false
}
const unlock = (client, t) => client.from('app_settings').delete().eq('key', `wai-lock:${t}`).then(() => {}, () => {})

async function catalogData(client) {
  const [projects, properties] = await Promise.all([
    readKey(client, 'lead_projects').then(v => cleanProjects(v || [])).catch(() => []),
    D.properties().catch(() => []),
  ])
  return { projects, properties: Array.isArray(properties) ? properties : [] }
}

// voice notes: the newest two without a transcript are transcribed (when a speech key is set) and kept on the number's row
async function transcripts(msgs, known = {}) {
  if (!D.voiceProvider()) return known
  const out = { ...known }
  const todo = msgs.filter(m => m.direction === 'in' && (m.type === 'audioMessage' || /^audio\//.test(m.mime || '')) && m.file_url && !out[m.id]).slice(-2)
  for (const m of todo) {
    try {
      const r = await fetch(m.file_url, { signal: AbortSignal.timeout(10000) })
      if (!r.ok) continue
      const buf = Buffer.from(await r.arrayBuffer())
      const t = await D.transcribeAudio(buf, { mime: (m.mime || 'audio/ogg').split(';')[0] })
      if (t.text) out[m.id] = t.text.slice(0, 1500)
    } catch {}
  }
  return out
}

const fresh = async (client, id) => (await client.from('contacts').select('*').eq('id', id).maybeSingle()).data || null
const latinOrEmpty = n => !n || isLatinName(n) || /^\+?[\d\s-]+$/.test(n)

/**
 * Read one number's conversation and act on it. → { action, leadId, rec } | { skipped }
 * force = read again even when nothing new arrived (the screen's "ניתוח מחדש").
 */
export async function processPhone(client, phone, { force = false, reason = 'hook' } = {}) {
  const p = intl(phone), t = tail9(p)
  if (!p || t.length < 9 || OFFICE_TAILS.includes(t)) return { skipped: 'not a client number' }
  const settings = await getSettings(client)
  if (settings.mode === 'off' && !force) return { skipped: 'off' }
  if (!(await lock(client, t))) {
    // another worker is on this number: leave a mark so the next tick reads the message it may have missed
    const cur = (await readKey(client, `wai:${t}`).catch(() => null)) || {}
    await writeKey(client, `wai:${t}`, { ...cur, phone: p, pending: true }).catch(() => {})
    return { skipped: 'busy' }
  }
  let last = null
  try {
    for (let round = 0; round < 2; round++) {
      const item = (await readKey(client, `wai:${t}`)) || {}
      const { data: rows, error } = await client.from('wa_messages').select('id,direction,by_api,body,type,file_url,mime,sender_name,ts').eq('phone', p).order('ts', { ascending: false }).limit(40)
      if (error) return { error: error.message }
      const msgs = (rows || []).reverse()
      const ins = msgs.filter(m => m.direction === 'in' && m.type !== 'reactionMessage')
      const lastIn = ins.at(-1)
      if (!lastIn) return { skipped: 'no incoming message' }
      if (!force && round === 0 && item.lastId === lastIn.id && !item.pending) return { skipped: 'already read' }
      if (round > 0 && item.lastId === lastIn.id) break          // nothing new arrived while we were working
      // a paid Claude read only when it is worth it (lib/wa-intel.js analysisDue): first message at once, then at most every 20 min
      const at = item.lastId ? ins.findIndex(m => m.id === item.lastId) : -1
      const newIns = at >= 0 ? ins.slice(at + 1) : ins.filter(m => !item.lastAt || Date.parse(m.ts) > Date.parse(item.lastAt))
      const due = analysisDue(item, newIns, { reason, force })
      if (!due.run) {
        const rest = due.pending ? { pending: true, deferred: due.why } : { lastId: lastIn.id, lastAt: lastIn.ts, pending: false, deferred: due.why }
        await writeKey(client, `wai:${t}`, { ...item, phone: p, ...rest }).catch(() => {})
        return { skipped: due.why }
      }
      const res = await analyzeAndAct(client, { p, t, item, msgs, ins, lastIn, settings, reason })
      if (round === 1 || res.error) return res
      last = res                                  // once more: a message that arrived while this one was being read
    }
    return last || { skipped: 'nothing new' }
  } finally { await unlock(client, t) }
}

async function analyzeAndAct(client, { p, t, item, msgs, ins, lastIn, settings, reason }) {
  const [cat, book, leadRow] = await Promise.all([catalogData(client), D.getSetting('wa_book_names').then(r => r.value || {}).catch(() => ({})), D.findLeadByPhone(p)])
  const lead = leadRow ? await fresh(client, leadRow.id) || leadRow : null
  const crm = lead?.crm_data || {}
  const waName = [...ins].reverse().find(m => m.sender_name)?.sender_name || item.waName || ''
  const bookName = book[t] || ''
  const tr = await transcripts(msgs, item.transcripts || {})
  const withTr = msgs.map(m => (tr[m.id] ? { ...m, transcript: tr[m.id] } : m))
  const convo = conversationText(withTr)
  const convoIn = withTr.filter(m => m.direction === 'in').map(m => [m.body, m.transcript].filter(Boolean).join(' ')).join('\n')
  const curProject = lead ? projectOfLead({ ...lead, ...crm }, cat.projects) : null
  const ai = await D.claudeJson({
    system: SYSTEM, schema: SCHEMA, model: MODEL, effort: 'low', maxTokens: 6000, timeout: 40000, feature: 'wa-intel', auto: reason !== 'office',
    user: buildPrompt({ phone: p, waName, bookName, crmName: lead?.name || '', convo, cat: catalog(cat.projects, cat.properties), lead: lead ? { projectName: curProject?.name || '', stage: crm.leadStatus || '' } : null }),
  })
  const a = ai.data || null
  const crmConfirmed = !!crm.nameConfirmed || !!(lead && !latinOrEmpty(lead.name))      // a lead's Hebrew name is never replaced by itself
  const name = nameDecision(a, { waName, bookName, crmName: lead?.name || '', crmConfirmed, handConfirmed: !!crm.nameConfirmed, convoIn, settings })
  let project = a ? projectDecision(a, { projects: cat.projects, properties: cat.properties, convoIn, settings }) : projectDecision({ project: {} }, { projects: cat.projects, properties: cat.properties, convoIn, settings })
  // a person who wrote about a project's own landing page / its name ("הגעתי דרך הפרוייקט של חבצלת השרון מגרש 605") is a client of that
  // project — known without guessing (lib/source-project.js), even when Claude is unsure or unavailable
  const page = specForText(convoIn), pageProject = page ? projectForSpec(page, cat.projects) : null
  if (pageProject && pageProject.status !== 'archived') {
    project = { ...project, id: pageProject.id, name: pageProject.name, confidence: 0.98, status: 'auto', why: 'הפונה כתב/ה על הפרויקט בשמו', alternatives: [] }
  }
  const rec = intelRecord(a || { kind: 'unclear', kind_confidence: 0, summary: '', score: 0 }, { name, project, msgCount: msgs.length, lastId: lastIn.id, lastAt: lastIn.ts })
  if (ai.error) rec.aiError = ai.code === 'no_key' ? 'חסר ANTHROPIC_API_KEY ב-Vercel' : String(ai.error).slice(0, 200)
  const ignored = item.status === 'ignored' && item.ignoredBy === 'office'
  let action = leadAction(a, { lead, ignored, settings })
  if (!a && !lead) action = 'review'                                  // no analysis → a person decides
  if (pageProject && !lead && !ignored && a?.kind !== 'supplier') {   // they asked about the project: a new lead in it
    action = settings.mode === 'auto' ? 'create' : 'review'
    if (rec.kind !== 'client') { rec.kind = 'client'; rec.kindConfidence = Math.max(rec.kindConfidence || 0, 0.95) }
    if (!rec.summary) rec.summary = `פנייה על ${pageProject.name}`
  }
  const base = { phone: p, waName, transcripts: tr, lastId: lastIn.id, lastAt: lastIn.ts, firstAt: item.firstAt || ins[0]?.ts || nowIso(), analyzedAt: nowIso(), reads: countRead(item), rec, pending: false, deferred: '', reason }
  let leadId = lead?.id || item.leadId || null, created = null

  if (action === 'create') {
    const r = manualLeadRow({ phone: p, name: waName, channel: 'whatsapp', ...(project.status === 'auto' ? { projectId: project.id, projectName: project.name } : {}) }, name.value || (isLatinName(waName) ? hebrewFullName(waName) : ''))
    if (r.error) action = 'review'
    else {
      const row = r.row
      row.message = (lastIn.body || tr[lastIn.id] || '').slice(0, 1500) || null
      row.crm_data = leadPatch(row.crm_data, rec, {})
      row.crm_data.origin = { ...row.crm_data.origin, by: 'wa-intel', firstMessageAt: base.firstAt }
      row.crm_data.auto = { sent: {}, skipped: { welcome: nowIso() }, tries: {}, log: [] }       // they wrote first: a person answers, no automatic welcome
      if (waName && !row.crm_data.originalName && waName !== row.name) row.crm_data.originalName = waName
      // the project in the name ("לידור · זרובבל 15") — only when the project is sure
      if (settings.projectInName && project.status === 'auto' && row.name) { row.name = nameWithProject(row.name, project.name); row.crm_data.name = row.name }
      const said = ins.slice(-6).map(m => `← ${m.body || tr[m.id] || `[${m.type}]`}`).join('\n').slice(0, 1200)
      row.crm_data.notes = [{ id: `n${Date.now().toString(36)}i`, text: `💬 פנייה בוואטסאפ${rec.summary ? ` — ${rec.summary}` : ''}\n${said}`, ts: Date.now(), kind: 'wa' }, ...(row.crm_data.notes || [])]
      const owner = settings.owners?.[project.id] || settings.defaultOwner
      if (owner) row.crm_data.owner = owner
      if ((rec.intents.includes('meeting') || rec.intents.includes('visit'))) {
        const task = cleanTask({ text: `לתאם פגישה עם ${(row.name || '').split(' ')[0] || 'הפונה'}`, due: new Date(Date.now() + 3600e3).toISOString(), kind: 'followup', remind: true })
        if (task) Object.assign(row.crm_data, withTask(row.crm_data, task))
      }
      // the last check before writing: no second lead for one number, even if another path made one a moment ago
      const again = await D.findLeadByPhone(p)
      if (again) { action = 'update'; leadId = again.id }
      else {
        const ins2 = await client.from('contacts').insert(row).select('*').single()
        if (ins2.error) return { error: ins2.error.message }
        created = ins2.data; leadId = created.id
      }
    }
  }

  let target = created || (action === 'update' && leadId ? await fresh(client, leadId) : null)
  if (action === 'update' && target) {
    const c = target.crm_data || {}
    const prevScore = c.waIntel?.score || 0
    const cur = projectOfLead({ ...target, ...c }, cat.projects)
    const patched = leadPatch(c, rec, { currentProjectId: cur?.id || '', nameConfirmed: !!c.nameConfirmed || !latinOrEmpty(target.name) })
    const upd = { crm_data: patched }
    if (patched.name && patched.name !== c.name && latinOrEmpty(target.name)) upd.name = patched.name
    // the office phone's own contact name corrects a first-name-only / misspelled / Latin name (never one confirmed by hand)
    if (rec.name?.source === 'book' && bookNameFix(target.name, rec.name.value, { confirmed: !!c.nameConfirmed })) { upd.name = rec.name.value; patched.name = rec.name.value; if (!patched.originalName && target.name) patched.originalName = target.name }
    // the project in the name, when the lead's project is known (by hand, by its campaign or sure from the chat)
    const known = projectOfLead({ ...target, ...patched, crm_data: patched }, cat.projects)
    const nm = upd.name || target.name
    if (settings.projectInName && known && nm && !latinOrEmpty(nm)) { const want = nameWithProject(nm, known.name); if (want !== nm) { upd.name = want; patched.name = want } }
    const w = await client.from('contacts').update(upd).eq('id', target.id).select('*').single()
    if (!w.error) { target = w.data; if (upd.name && patched.metaLeadId) await client.from('meta_leads').update({ name: upd.name }).eq('id', patched.metaLeadId).then(() => {}, () => {}) }
    // returning after a month, or crossing into "hot": the office hears about it
    const back = item.lastAt && Date.parse(lastIn.ts) - Date.parse(item.lastAt) > 30 * 864e5
    if (settings.notify && (back || (rec.score >= 80 && prevScore < 80))) {
      await D.notifyTeam(`${back ? 'ליד חזר לשיחה' : 'ליד חם בוואטסאפ'}: ${target.name || p}\n${rec.summary || ''}\nעניין: ${rec.score}/100\nhttps://www.afikhanahal.co.il/admin-panel/wa-leads?lead=${encodeURIComponent(target.id)}`).catch(() => {})
    }
  }

  // one name on both sides: the Hebrew name goes into the office phone's WhatsApp contacts (verified by reading it back)
  if (target && settings.syncContact && target.name && !latinOrEmpty(target.name) && (rec.name.status === 'auto' || rec.name.status === 'verified' || created || target.crm_data?.nameConfirmed || target.name.includes(' · '))) {
    const done = target.crm_data?.waIntel?.contactSync
    const tried = done && done.name === target.name
    if (!(tried && (done.ok || Date.now() - Date.parse(done.at) < 6 * 3600e3))) await syncContact(client, target)
  }
  if (created && settings.notify) await D.notifyTeam(noticeText({ lead: created, rec })).catch(() => {})

  const status = action === 'create' || action === 'update' ? 'lead' : action === 'ignore' ? 'ignored' : 'review'
  await writeKey(client, `wai:${t}`, { ...item, ...base, status: target ? 'lead' : status, leadId: target?.id || leadId || null, ignoredBy: status === 'ignored' ? (item.ignoredBy || 'ai') : undefined })
  return { action, leadId: target?.id || null, rec }
}

// ── The office phone's contact names → the leads (the office: "the lead's name must be correct Hebrew — it is <the name saved
// on the phone>") ───────────────────────────────────────────────────────────────────────────────────────────────────────────
// Every lead whose name is empty / Latin / the first name alone / a misspelled surname, while the office phone holds the same
// person's full Hebrew name (bookNameFix), gets that name — with " · <project>" when the project is known. Confirmed-by-hand names,
// test leads and labels ("… לקוחה", a project's words) are left alone. dry = only count. The phone already holds the name, so
// WhatsApp is written only when the project was added (the queue, a few each tick).
export async function bookNamesPass(client, { dry = true, budgetMs = 30000, max = 3000 } = {}) {
  const t0 = Date.now()
  const out = { book: 0, leads: 0, change: 0, withProject: 0, renamed: 0, samples: [], queued: 0, synced: 0 }
  const live = await D.phoneBook().catch(() => new Map())
  const stored = (await readKey(client, 'wa_book_names').catch(() => null)) || {}
  const book = new Map(Object.entries(stored).map(([k, v]) => [k, String(v || '')]))
  for (const [k, v] of live) if (v?.name) book.set(k, v.name)
  out.book = book.size
  if (!book.size) return out
  const projects = cleanProjects((await readKey(client, 'lead_projects')) || [])
  const avoid = projects.flatMap(p => [p.name, ...(p.aliases || [])]).join(' ').split(/\s+/).filter(w => /[א-ת]{2,}/.test(w))
  const settings = await getSettings(client)
  const todo = []
  for (let from = 0; from < max; from += 1000) {
    const { data, error } = await client.from('contacts').select('id,name,phone,source,prop_title,crm_data').range(from, from + 999)
    if (error) return { ...out, error: error.message }
    for (const l of data || []) {
      out.leads++
      const c = l.crm_data || {}
      const t = String(l.phone || '').replace(/\D/g, '').slice(-9)
      if (t.length < 9 || c.test || /בדיקה|test/i.test(String(l.name || ''))) continue
      const fix = bookNameFix(l.name, book.get(t), { confirmed: !!c.nameConfirmed, avoid })
      if (!fix) continue
      const pr = settings.projectInName ? projectOfLead({ ...l, ...c, crm_data: c }, projects) : null
      const want = pr ? nameWithProject(fix, pr.name) : fix
      if (want === String(l.name || '').trim()) continue
      out.change++
      if (pr) out.withProject++
      if (out.samples.length < 8) out.samples.push({ from: l.name || '', to: want })
      todo.push({ l, want, pr })
    }
    if ((data || []).length < 1000) break
  }
  if (dry) return out
  const queue = new Set((await readKey(client, QUEUE).catch(() => null)) || [])
  for (const { l, want, pr } of todo) {
    const c0 = l.crm_data || {}
    const c = { ...c0, name: want, ...(c0.originalName || !l.name ? {} : { originalName: l.name }) }
    const { error } = await client.from('contacts').update({ name: want, crm_data: c }).eq('id', l.id)
    if (error) continue
    out.renamed++
    if (c.metaLeadId) await client.from('meta_leads').update({ name: want }).eq('id', c.metaLeadId).then(() => {}, () => {})
    if (pr) queue.add(String(l.id))
  }
  await writeKey(client, QUEUE, [...queue].slice(0, 3000))
  const r = await drainNameQueue(client, { budgetMs: Math.max(0, budgetMs - (Date.now() - t0)) })
  return { ...out, queued: r.left, synced: r.synced }
}

/** Is a person (by the sha256 of their name, so a public log never carries it) a lead, under that exact name, with a project? Counts only. */
export async function nameCheck(client, hash, { make = false, first = '' } = {}) {
  const crypto = await import('node:crypto')
  const h = s => crypto.createHash('sha256').update(String(s || '').split(' · ')[0].replace(/\s+/g, ' ').trim()).digest('hex')
  const want = String(hash || '').toLowerCase()
  const out = { leads: 0, exact: 0, withProject: 0, book: 0, firstOnly: 0 }
  const fh = String(first || '').toLowerCase(), hw = w => crypto.createHash('sha256').update(String(w || '')).digest('hex')
  if (fh) out.sameFirst = []
  const stored = (await readKey(client, 'wa_book_names').catch(() => null)) || {}
  const tails = new Set(Object.entries(stored).filter(([, v]) => h(v) === want).map(([k]) => k))
  out.book = tails.size
  const projects = cleanProjects((await readKey(client, 'lead_projects')) || [])
  for (let from = 0; from < 5000; from += 1000) {
    const { data } = await client.from('contacts').select('id,name,phone,source,prop_title,crm_data,created_at').range(from, from + 999)
    for (const l of data || []) {
      out.leads++
      const t = String(l.phone || '').replace(/\D/g, '').slice(-9)
      if (h(l.name) === want) { out.exact++; if (String(l.name).includes(' · ') || projectOfLead({ ...l, ...(l.crm_data || {}) }, projects)) out.withProject++ }
      else if (tails.has(t)) out.firstOnly++
      const words = String(l.name || '').split(' · ')[0].trim().split(/\s+/)
      if (fh && hw(words[0]) === fh && out.sameFirst.length < 10) { const c = l.crm_data || {}; out.sameFirst.push({ words: words.length, source: l.source || '', days: l.created_at ? Math.round((Date.now() - Date.parse(l.created_at)) / 864e5) : null, project: !!projectOfLead({ ...l, ...c }, projects), stage: c.leadStatus || '', confirmed: !!c.nameConfirmed, il: t.startsWith('5') }) }
    }
    if ((data || []).length < 1000) break
  }
  // make: the office named this person ("the name is …") — read the chat, and when no lead came out of it, make the lead under the
  // phone's name (confirmed), in the project only when the analysis is sure of it
  if (make && !out.exact && !out.firstOnly) {
    out.made = []
    for (const t of [...tails].slice(0, 2)) {
      const book = await D.phoneBook().catch(() => new Map())
      const { data: seen } = await client.from('wa_messages').select('phone,direction,ts').like('phone', `%${t}`).order('ts', { ascending: false }).limit(50)
      const phone = (seen || [])[0]?.phone || book.get(t)?.phone || `972${t}`
      out.msgs = { all: (seen || []).length, in: (seen || []).filter(m => m.direction === 'in').length, hoursSinceLast: seen?.[0] ? Math.round((Date.now() - Date.parse(seen[0].ts)) / 36e5) : null, il: String(phone).startsWith('972') }
      const pr = await processPhone(client, phone, { force: true, reason: 'office' }).catch(e => ({ error: e.message }))
      let lead = await D.findLeadByPhone(phone)
      const item = (await readKey(client, `wai:${t}`)) || null
      let how = lead ? `analysis:${pr.action || 'lead'}` : ''
      if (!lead && item) { const r = await act(client, { phone, op: 'make-lead', name: personBookName(stored[t]) || String(stored[t]).split(' · ')[0] }); lead = r.lead || (r.leadId ? await fresh(client, r.leadId) : null); how = r.error ? `error:${r.error}` : 'make-lead' }
      if (!item) how = how || `no-chat:${pr.skipped || pr.error || ''}`.slice(0, 80)
      const fixed = lead && bookNameFix(lead.name, stored[t], { confirmed: false })
      if (lead && fixed) {
        const settings = await getSettings(client)
        const projects = cleanProjects((await readKey(client, 'lead_projects')) || [])
        const known = settings.projectInName ? projectOfLead({ ...lead, ...(lead.crm_data || {}) }, projects) : null
        const nm = known ? nameWithProject(fixed, known.name) : fixed
        await client.from('contacts').update({ name: nm, crm_data: { ...(lead.crm_data || {}), name: nm, nameConfirmed: true } }).eq('id', lead.id)
        lead = await fresh(client, lead.id)
      }
      out.made.push({ how, lead: !!lead, nameOk: !!lead && h(lead.name) === want, withProject: !!lead && String(lead.name || '').includes(' · '), status: item?.status || '', kind: item?.rec?.kind || '', project: item?.rec?.project?.status || '' })
    }
  }
  return out
}

/** The lead's name → the office phone's WhatsApp contacts; success only when WhatsApp reads it back */
export async function syncContact(client, lead) {
  const r = await D.saveWaContact(lead.phone, lead.name)
  const ok = !!(r.ok && r.synced)
  const entry = { ok, name: lead.name, at: nowIso(), saved: r.saved || '', error: r.ok ? (r.synced ? '' : 'WhatsApp לא שמר את השם (סנכרון אנשי הקשר כבוי בטלפון?)') : (r.error || 'נכשל') }
  const cur = await fresh(client, lead.id)
  if (cur) {
    const c = cur.crm_data || {}
    const wi = { ...(c.waIntel || {}), contactSync: entry, nameHistory: [...(c.waIntel?.nameHistory || []), { name: lead.name, at: entry.at, ok }].slice(-10) }
    await client.from('contacts').update({ crm_data: { ...c, waIntel: wi } }).eq('id', lead.id)
  }
  return entry
}

// ── The project in every lead's name (the office: "a name per project for every lead — only when you recognise it") ─────────
// One pass over the CRM: every lead whose project is known (put in by hand, its Meta campaign, or sure from the chat —
// projectOfLead) and whose name doesn't carry it yet gets " · <project>"; a name that carries another project, a phone number,
// a Latin / empty name and a test lead are left alone. dry = only count. The WhatsApp contacts follow in the background
// (`wa_name_sync_queue`, a few each tick — Green answers about one call a second).
const QUEUE = 'wa_name_sync_queue'
export async function projectNames(client, { dry = true, budgetMs = 30000, max = 2000 } = {}) {
  const t0 = Date.now()
  const projects = cleanProjects((await readKey(client, 'lead_projects')) || [])
  const out = { leads: 0, withProject: 0, change: 0, renamed: 0, samples: [], queued: 0, synced: 0 }
  const todo = []
  for (let from = 0; from < max; from += 1000) {
    const { data, error } = await client.from('contacts').select('id,name,phone,source,prop_title,crm_data').range(from, from + 999)
    if (error) return { error: error.message }
    for (const l of data || []) {
      out.leads++
      const c = l.crm_data || {}
      if (c.test || /בדיקה|test/i.test(String(l.name || ''))) continue
      const pr = projectOfLead({ ...l, ...c, crm_data: c }, projects)
      if (!pr) continue
      out.withProject++
      const nm = String(l.name || '').trim()
      if (!nm || latinOrEmpty(nm)) continue
      const want = nameWithProject(nm, pr.name)
      if (want === nm) continue
      out.change++
      if (out.samples.length < 8) out.samples.push({ from: nm, to: want })
      todo.push({ l, want })
    }
    if ((data || []).length < 1000) break
  }
  if (dry) return out
  const queue = new Set((await readKey(client, QUEUE).catch(() => null)) || [])
  for (const { l, want } of todo) {
    const c = { ...(l.crm_data || {}), name: want }
    const { error } = await client.from('contacts').update({ name: want, crm_data: c }).eq('id', l.id)
    if (error) continue
    out.renamed++
    if (c.metaLeadId) await client.from('meta_leads').update({ name: want }).eq('id', c.metaLeadId).then(() => {}, () => {})
    if (l.phone) queue.add(String(l.id))
  }
  await writeKey(client, QUEUE, [...queue].slice(0, 3000))
  const r = await drainNameQueue(client, { budgetMs: Math.max(0, budgetMs - (Date.now() - t0)) })
  return { ...out, queued: r.left, synced: r.synced }
}
/** a few names from the queue into the phone's WhatsApp contacts (each one read back) */
export async function drainNameQueue(client, { budgetMs = 12000, max = 6 } = {}) {
  const t0 = Date.now()
  const q = (await readKey(client, QUEUE).catch(() => null)) || []
  if (!q.length) return { synced: 0, left: 0 }
  const st = await getSettings(client)
  if (!st.syncContact) return { synced: 0, left: q.length, skipped: 'off' }
  let i = 0, synced = 0
  for (; i < q.length && i < max && Date.now() - t0 < budgetMs; i++) {
    const lead = await fresh(client, q[i])
    if (!lead?.phone || !lead.name || latinOrEmpty(lead.name)) continue
    const r = await syncContact(client, lead).catch(() => null)
    if (r?.ok) synced++
  }
  const left = q.slice(i)
  await writeKey(client, QUEUE, left)
  return { synced, left: left.length }
}

// our own people (the ones a note can tag: they get reminders from this line and answer them) are never read as leads
const ourTails = async () => [...OFFICE_TAILS, ...peopleTails(await tagPeople().catch(() => []))]

/** The webhook's entry: one stored incoming message */
export async function onIncoming(client, row) {
  if (considerMessage(row, { officeTails: row?.direction === 'in' ? await ourTails() : OFFICE_TAILS })) return { skipped: 'not considered' }
  return processPhone(client, row.phone, { reason: 'hook' })
}

/** auto-tick's safety net: numbers with an incoming message the engine hasn't read (a missed webhook, the catch-up, a busy lock) */
export async function tick(client, { budgetMs = 20000, max = 6, hours = 6 } = {}) {
  const t0 = Date.now()
  const settings = await getSettings(client)
  if (settings.mode === 'off') return { skipped: 'off' }
  const since = new Date(Date.now() - hours * 3600e3).toISOString()
  const { data, error } = await client.from('wa_messages').select('id,phone,ts').eq('direction', 'in').neq('type', 'reactionMessage').gt('ts', since).order('ts', { ascending: false }).limit(hours > 6 ? 5000 : 500)
  if (error) return { error: error.message }
  const newest = new Map(), ours = await ourTails()
  for (const m of data || []) { const k = tail9(m.phone); if (!newest.has(k) && !ours.includes(k)) newest.set(k, m) }
  const keys = [...newest.keys()].map(k => `wai:${k}`)
  const items = new Map()
  for (let i = 0; i < keys.length; i += 100) {
    const { data: rows } = await client.from('app_settings').select('key,value').in('key', keys.slice(i, i + 100))
    for (const r of rows || []) items.set(r.key.slice(4), r.value)
  }
  const todo = [...newest.entries()].filter(([k, m]) => { const it = items.get(k); return !it || it.lastId !== m.id || it.pending })
  const out = { numbers: newest.size, todo: todo.length, done: 0, created: 0, errors: 0 }
  // names waiting to reach the phone's WhatsApp contacts (the one-time "project in every name" pass)
  out.names = await drainNameQueue(client, { budgetMs: 6000, max: 3 }).catch(() => null)
  for (const [, m] of todo) {
    if (out.done >= max || Date.now() - t0 > budgetMs) break
    const r = await processPhone(client, m.phone, { reason: 'tick' }).catch(e => ({ error: e.message }))
    out.done++
    if (r.action === 'create') out.created++
    if (r.error) out.errors++
  }
  return out
}

/** The screen: every number read (newest first) with its lead, the counters and the settings */
export async function list(client, { limit = 300 } = {}) {
  const { data, error } = await client.from('app_settings').select('key,value,updated_at').like('key', 'wai:%').order('updated_at', { ascending: false }).limit(limit)
  if (error) return { error: error.message }
  const items = (data || []).map(r => ({ key: r.key.slice(4), ...r.value, transcripts: undefined }))
  const ids = [...new Set(items.map(i => i.leadId).filter(Boolean))]
  const leads = new Map()
  for (let i = 0; i < ids.length; i += 100) {
    const { data: rows } = await client.from('contacts').select('id,name,phone,crm_data,created_at').in('id', ids.slice(i, i + 100))
    for (const l of rows || []) leads.set(String(l.id), l)
  }
  // who is waiting for an answer (their message is the newest of the chat)
  const { data: wait } = await client.rpc('afik_wa_waiting', { days: 30 }).then(r => r, () => ({ data: [] }))
  const waiting = new Set((wait || []).map(w => tail9(w.phone)))
  const projects = cleanProjects((await readKey(client, 'lead_projects').catch(() => [])) || [])
  const out = items.map(it => {
    const l = it.leadId ? leads.get(String(it.leadId)) : null
    const c = l?.crm_data || {}
    return { ...it, waiting: waiting.has(it.key), lead: l ? { id: l.id, name: l.name, phone: l.phone, stage: c.leadStatus || 'new', owner: c.owner || '', projectId: c.projectId || '', projectName: c.projectName || '', interests: c.interests || [], contactSync: c.waIntel?.contactSync || null, nameConfirmed: !!c.nameConfirmed, originalName: c.originalName || '' } : null }
  })
  return { items: out, stats: intelStats(out), settings: await getSettings(client), projects: projects.map(p => ({ id: p.id, name: p.name, town: p.town })), ai: !!process.env.ANTHROPIC_API_KEY, voice: !!D.voiceProvider() }
}

/** The screen's actions */
export async function act(client, b = {}) {
  const t = tail9(b.phone || b.key)
  const item = t ? (await readKey(client, `wai:${t}`)) || null : null
  const op = String(b.op || '')
  if (op === 'settings') { const s = cleanSettings({ ...(await getSettings(client)), ...(b.settings || {}) }); await writeKey(client, 'wa_intel_settings', s); return { ok: true, settings: s } }
  if (op === 'project-names') return projectNames(client, { dry: b.dry !== false, budgetMs: 35000 })
  if (op === 'book-names') return bookNamesPass(client, { dry: b.dry !== false, budgetMs: 35000 })
  if (!item) return { error: 'המספר לא נמצא ברשימה' }
  if (op === 'reanalyze') return processPhone(client, item.phone, { force: true, reason: 'office' })
  if (op === 'ignore') { await writeKey(client, `wai:${t}`, { ...item, status: 'ignored', ignoredBy: 'office' }); return { ok: true } }
  if (op === 'unignore' || op === 'make-lead') {
    await writeKey(client, `wai:${t}`, { ...item, status: 'review', ignoredBy: undefined })
    if (op === 'unignore') return { ok: true }
    // make-lead: the same path as the automatic one, decided by a person
    const s = await getSettings(client)
    const rec = item.rec || {}
    const r = manualLeadRow({ phone: item.phone, name: item.waName, channel: 'whatsapp', ...(b.projectId ? { projectId: b.projectId, projectName: b.projectName } : rec.project?.status === 'auto' ? { projectId: rec.project.id, projectName: rec.project.name } : {}) }, String(b.name || rec.name?.value || '').trim())
    if (r.error) return { error: r.error }
    const again = await D.findLeadByPhone(item.phone)
    if (again) { await writeKey(client, `wai:${t}`, { ...item, status: 'lead', leadId: again.id }); return { ok: true, existing: true, leadId: again.id } }
    const row = r.row
    const pn = b.projectId ? b.projectName : rec.project?.status === 'auto' ? rec.project.name : ''
    if (s.projectInName && pn && row.name) row.name = nameWithProject(row.name, pn)
    row.crm_data = leadPatch(row.crm_data, rec, { nameConfirmed: !!b.name })
    row.crm_data.name = row.name
    if (b.name) row.crm_data.nameConfirmed = true
    row.crm_data.origin = { ...row.crm_data.origin, by: 'wa-intel-office' }
    row.crm_data.auto = { sent: {}, skipped: { welcome: nowIso() }, tries: {}, log: [] }
    if (item.waName && item.waName !== row.name) row.crm_data.originalName = item.waName
    const ins = await client.from('contacts').insert(row).select('*').single()
    if (ins.error) return { error: ins.error.message }
    await writeKey(client, `wai:${t}`, { ...item, status: 'lead', leadId: ins.data.id })
    if (s.syncContact && ins.data.name && !isLatinName(ins.data.name)) await syncContact(client, ins.data)
    return { ok: true, leadId: ins.data.id, lead: ins.data }
  }
  const lead = item.leadId ? await fresh(client, item.leadId) : null
  if (!lead) return { error: 'זה עוד לא ליד' }
  const c = lead.crm_data || {}
  if (op === 'set-project') {
    const projects = cleanProjects((await readKey(client, 'lead_projects')) || [])
    const pr = projects.find(x => x.id === b.projectId)
    const crm = { ...c, ...(pr ? { projectId: pr.id, projectName: pr.name } : { projectId: '__none', projectName: '' }) }
    if (crm.waIntel?.project) crm.waIntel = { ...crm.waIntel, project: { ...crm.waIntel.project, id: pr?.id || '', name: pr?.name || '', status: pr ? 'confirmed' : 'none' } }
    // the name follows the project ("לידור · זרובבל 15"); taken out of the project → its name loses it
    const st = await getSettings(client)
    let name = lead.name || ''
    if (st.projectInName && pr && name && !latinOrEmpty(name)) name = nameWithProject(name, pr.name, { replace: true })
    else if (!pr && c.projectName) { const t2 = toggleProjectInName(name, c.projectName); if (t2.has) name = t2.next }
    if (name !== (lead.name || '')) crm.name = name
    const w = await client.from('contacts').update({ crm_data: crm, prop_title: pr?.name || lead.prop_title, ...(name !== (lead.name || '') ? { name } : {}) }).eq('id', lead.id).select('*').single()
    if (w.error) return { error: w.error.message }
    if (name !== (lead.name || '')) {
      if (crm.metaLeadId) await client.from('meta_leads').update({ name }).eq('id', crm.metaLeadId).then(() => {}, () => {})
      if (st.syncContact) await syncContact(client, w.data)
    }
    await writeKey(client, `wai:${t}`, { ...item, rec: { ...item.rec, project: crm.waIntel?.project || item.rec?.project } })
    return { ok: true, lead: w.data }
  }
  if (op === 'set-name') {
    const name = String(b.name || '').replace(/\s+/g, ' ').trim().slice(0, 80)
    if (!name) return { error: 'שם ריק' }
    const crm = { ...c, name, nameConfirmed: true, ...(c.originalName ? {} : lead.name && lead.name !== name ? { originalName: lead.name } : {}) }
    if (crm.waIntel?.name) crm.waIntel = { ...crm.waIntel, name: { ...crm.waIntel.name, value: name, status: 'verified' } }
    const w = await client.from('contacts').update({ name, crm_data: crm }).eq('id', lead.id).select('*').single()
    if (w.error) return { error: w.error.message }
    const sync = (await getSettings(client)).syncContact || b.sync ? await syncContact(client, w.data) : null
    await writeKey(client, `wai:${t}`, { ...item, rec: { ...item.rec, name: crm.waIntel?.name || item.rec?.name } })
    return { ok: true, lead: w.data, contactSync: sync }
  }
  if (op === 'sync-contact') return { ok: true, contactSync: await syncContact(client, lead) }
  return { error: 'unknown op' }
}
export { scoreBand }
