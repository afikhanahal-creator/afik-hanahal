// Vercel serverless — contacts CRUD backed by Supabase + email notification on new lead.
// Supabase never sleeps → DELETE and PATCH are reliable regardless of Render's state.
//
// Required Vercel env vars: SUPABASE_URL, SUPABASE_SERVICE_KEY, GMAIL_USER, GMAIL_APP_PASSWORD
//
// One-time SQL migration (run in Supabase SQL editor):
//   CREATE TABLE IF NOT EXISTS contacts (
//     id TEXT PRIMARY KEY,
//     name TEXT, phone TEXT, email TEXT, message TEXT,
//     prop_title TEXT, prop_location TEXT,
//     source TEXT DEFAULT 'website',
//     crm_data JSONB DEFAULT '{}',
//     created_at TIMESTAMPTZ DEFAULT NOW()
//   );
//   CREATE INDEX IF NOT EXISTS contacts_created_at_idx ON contacts(created_at DESC);

// nodemailer is loaded dynamically inside sendLeadEmail to prevent a static-import
// crash from taking down the entire module (same fix applied to meta.js).

import { sendJson, compressJson } from '../lib/http.js'
import { backupEnabled, backupPut, backupList, backupGet, backupDelete } from '../lib/backup.js'
import { onLeadCreated, onStageChanged, saveWaContact } from '../lib/automations.js'
import { buildLeadEmailHtml } from '../lib/lead-email.js'
import { hebrewFullName } from '../lib/hebrew-names.js'
import { restoreRow } from '../lib/lead-restore.js'
import { properHebrewName } from '../lib/name-proof.js'
import { manualLeadRow } from '../lib/manual-lead.js'
import { statusForStage } from '../lib/lead-status-sync.js'
import { roleGate, isAdminReq } from '../lib/admin-auth.js'
import { createClient } from '@supabase/supabase-js'
import { waitUntil } from '@vercel/functions'
import { specFor, ensureSourceProjects, withSourceProject } from '../lib/source-project.js'
import { syncLeadContacts } from '../lib/lead-contact-sync.js'
import { phoneBook } from '../lib/automations.js'
import { cleanProjects } from '../lib/projects.js'
import { cleanSettings } from '../lib/wa-intel.js'

// ── Lead backup (Vercel Blob) ────────────────────────────────────────────────
// If Supabase refuses the INSERT (quota / paused project / outage) the lead used to exist only in the
// notification email. Now it is also written to the private Blob store under leads/, listed by GET
// like a normal lead (id "bk:<path>"), and moved into Supabase automatically once Supabase accepts
// writes again.
async function backupLead(row, reason) {
  if (!backupEnabled()) return null
  const rec = { ...row, created_at: new Date().toISOString(), backup: true, supabase_error: String(reason || '').slice(0, 300) }
  const bl = await backupPut(`leads/${Date.now()}.json`, rec)
  wroteBackup = true
  return { ...rec, id: `bk:${bl.pathname}`, blob_url: bl.url }
}
// Listing the Blob store is a paid "advanced operation" (2,000 a month on Hobby), and every refresh of the leads board
// used to list it. Backups exist only after Supabase refused a write, so a warm instance looks at most every 30 minutes
// while Supabase answers, and on every call while it doesn't (or right after this instance wrote a backup).
let lastBlobList = 0, wroteBackup = false
const BLOB_LIST_EVERY = 30 * 60 * 1000
function shouldListBackups(supabaseOk) {
  if (!supabaseOk || wroteBackup || Date.now() - lastBlobList > BLOB_LIST_EVERY) { lastBlobList = Date.now(); wroteBackup = false; return true }
  return false
}
async function listBackupLeads() {
  if (!backupEnabled()) return []
  const blobs = await backupList('leads/', 200).catch(() => [])
  const out = []
  for (const bl of blobs.slice(0, 100)) {
    try { const rec = await backupGet(bl.downloadUrl || bl.url); out.push({ ...rec, id: `bk:${bl.pathname}`, blob_url: bl.url, created_at: rec.created_at || bl.uploadedAt }) }
    catch (e) { console.warn('[contacts] backup read failed:', bl.pathname, e.message) }
  }
  return out
}
// Move backed-up leads into Supabase. The restored row keeps crm_data.backup_id so the admin panel
// can swap its local "bk:" copy for the real row instead of showing the lead twice.
async function restoreBackupLeads(backups) {
  const restored = [], pending = []
  for (const b of backups) {
    const { id, blob_url, backup, supabase_error, ...row } = b
    try {
      const saved = await insertContact({ ...row, crm_data: { ...(row.crm_data || {}), backup_id: id } })
      if (saved && saved.id) { restored.push(saved); await backupDelete([blob_url]) } else pending.push(b)
    } catch { pending.push(b) }
  }
  return { restored, pending }
}
const SUPA_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const SUPA_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY

// ── Green API (token stays server-side) ──────────────────────────────────────
const GREEN_INSTANCE          = process.env.WA_GREENAPI_INSTANCE || ''
const GREEN_TOKEN             = process.env.WA_GREENAPI_TOKEN    || ''
const BUSINESS_NOTIFY_CHATID  = process.env.BUSINESS_NOTIFY_CHATID || ''
const GREEN_BASE_URL = (() => {
  const region = String(GREEN_INSTANCE).slice(0, 4)
  return region ? `https://${region}.api.greenapi.com` : 'https://api.green-api.com'
})()
const greenUrl = (method) => `${GREEN_BASE_URL}/waInstance${GREEN_INSTANCE}/${method}/${GREEN_TOKEN}`
// The lead welcome message moved to lib/automations.js (admin tab "אוטומציות"); WA_AUTOREPLY_ENABLED=false
// and WA_AUTOREPLY_TEMPLATE are still honoured there.

function toIntlPhone(raw) {
  const d = String(raw || '').replace(/\D/g, '')
  if (!d) return ''
  if (d.startsWith('972')) return d
  if (d.startsWith('0'))   return '972' + d.slice(1)
  return d
}

// Low-level send — chatId may be "972XXXXXXXX@c.us" or a raw phone number.
async function sendToChatId(chatId, message) {
  if (!GREEN_INSTANCE || !GREEN_TOKEN) {
    console.error('[green-api] WA_GREENAPI_INSTANCE or WA_GREENAPI_TOKEN not set in Vercel env vars')
    return { ok: false, error: 'Green API not configured (WA_GREENAPI_INSTANCE/TOKEN missing in Vercel)' }
  }
  if (!chatId) return { ok: false, error: 'no chatId' }
  const finalChatId = chatId.includes('@') ? chatId : `${toIntlPhone(chatId)}@c.us`
  if (!finalChatId || finalChatId === '@c.us') return { ok: false, error: 'invalid chatId' }
  console.log('[green-api] sending to', finalChatId, '| instance:', GREEN_INSTANCE)
  try {
    const r = await fetch(greenUrl('sendMessage'), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chatId: finalChatId, message }),
      signal: AbortSignal.timeout(20000),
    })
    const text = await r.text()
    if (!r.ok) {
      console.error('[green-api] HTTP', r.status, text.slice(0, 300))
      return { ok: false, error: `Green API HTTP ${r.status}: ${text.slice(0, 200)}` }
    }
    let d; try { d = JSON.parse(text) } catch { d = {} }
    console.log('[green-api] ✓ sent, idMessage:', d.idMessage || 'n/a')
    return { ok: true, idMessage: d.idMessage || null }
  } catch (e) {
    console.error('[green-api] error:', e.message)
    return { ok: false, error: e.message }
  }
}

// Send to a phone number (converts to chatId automatically).
async function sendGreenMessage(phone, message) {
  const p = toIntlPhone(phone)
  if (!p) return { ok: false, error: 'invalid phone' }
  return sendToChatId(`${p}@c.us`, message)
}

// Notify the business owner (admin) about a new lead.
async function notifyAdmin(lead) {
  // Falls back to Afik's number (055-981-1814 = 972559811814) so the alert
  // still fires even when BUSINESS_NOTIFY_CHATID was never configured on Vercel.
  const target = BUSINESS_NOTIFY_CHATID || '972559811814'
  const ts = new Date().toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem' })
  const lines = [
    '🔔 *ליד חדש התקבל!*',
    '',
    `👤 שם: ${lead.name || '—'}`,
    `📱 טלפון: ${lead.phone ? `https://wa.me/${toIntlPhone(lead.phone)}` : '—'}`,
  ]
  if (lead.email)                       lines.push(`📧 אימייל: ${lead.email}`)
  if (lead.message || lead.msg)         lines.push(`💬 הודעה: ${lead.message || lead.msg}`)
  if (lead.prop_title || lead.propTitle) lines.push(`🏠 נכס: ${lead.prop_title || lead.propTitle}`)
  if (lead.source)                      lines.push(`📍 מקור: ${lead.source}`)
  lines.push(`🕐 ${ts}`)
  const r = await sendToChatId(target, lines.join('\n'))
  if (r.ok) console.log(`[admin-notify] ✓ alert sent to ${target}`)
  else      console.error(`[admin-notify] failed sending to ${target}: ${r.error}`)
  return r
}

const CORS = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization',
}

// ── Supabase helpers ──────────────────────────────────────────────────────────

// A lead from a project's own landing page (lib/source-project.js — the 605 page, a booking made from it) is saved in that
// project from its first second, its name with the project ("דנה כהן · חבצלת השרון - מגרש 605"), like a WhatsApp lead whose project is
// known. The project is made the first time it is needed. A failed read changes nothing (never a list written over blind).
async function placeInProject(row) {
  if (!specFor(row) || !SUPA_URL || !SUPA_KEY) return { row, inName: true, placed: false }
  try {
    const r = await supaFetch('/app_settings?key=in.(lead_projects,wa_intel_settings)&select=key,value', { signal: AbortSignal.timeout(4000) })
    if (!r.ok) return { row, inName: true, placed: false }
    const rows = await r.json().catch(() => null)
    if (!Array.isArray(rows)) return { row, inName: true, placed: false }
    const get = k => rows.find(x => x.key === k)?.value
    const ens = ensureSourceProjects(get('lead_projects') || [])
    if (ens.changed) {
      const w = await supaFetch('/app_settings', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ key: 'lead_projects', value: ens.projects }) })
      if (!w.ok) return { row, inName: true, placed: false }
    }
    const inName = cleanSettings(get('wa_intel_settings') || {}).projectInName
    const next = withSourceProject(row, ens.projects, { projectInName: inName })
    return { row: next, inName, placed: next !== row, projects: ens.projects }
  } catch (e) { console.warn('[new-lead] project:', e.message); return { row, inName: true, placed: false } }
}
const OFFICE_TAILS9 = [String(process.env.BUSINESS_NOTIFY_CHATID || '972559811814').replace(/\D/g, '').slice(-9), '559811814']
/** the lead's Hebrew name with its project into the office phone's WhatsApp contacts, in the background (as a Meta lead's) */
function contactSoon({ projects, inName }) {
  if (!SUPA_URL || !SUPA_KEY || !String(SUPA_KEY).length) return
  const client = createClient(SUPA_URL, SUPA_KEY, { auth: { persistSession: false } })
  let book = null
  const deps = {
    phoneBook: () => (book ||= phoneBook().then(b => { if (!b?.size) book = null; return b })),
    saveWaContact: (p, n) => saveWaContact(p, n), officeTails: OFFICE_TAILS9,
    projects: async () => projects || [], projectInName: async () => inName !== false,
  }
  try { waitUntil(syncLeadContacts(client, deps, { hours: 1, max: 3, budgetMs: 12000 }).catch(() => null)) } catch { /* outside Vercel */ }
}

async function supaFetch(path, opts = {}) {
  const r = await fetch(`${SUPA_URL}/rest/v1${path}`, {
    ...opts,
    headers: {
      apikey:         SUPA_KEY,
      Authorization:  `Bearer ${SUPA_KEY}`,
      'Content-Type': 'application/json',
      Accept:         'application/json',
      ...(opts.headers || {}),
    },
    signal: opts.signal || AbortSignal.timeout(10000),
  })
  return r
}

// Whitelist + truncate the client-supplied origin object before it lands in crm_data
function sanitizeOrigin(o, lang) {
  const str = (v, n = 200) => (typeof v === 'string' ? v.slice(0, n) : '')
  if (!o || typeof o !== 'object') return lang ? { lang: str(lang, 5) } : {}
  const utm = {}
  for (const [k, v] of Object.entries(o.utm || {})) if (/^(utm_\w{1,20}|fbclid|gclid)$/.test(k) && typeof v === 'string') utm[k] = v.slice(0, 120)
  return { page: str(o.page, 160), referrer: str(o.referrer), device: str(o.device, 10), lang: str(lang, 5), utm }
}

const CONTACT_COLS = 'id,name,phone,email,message,prop_title,prop_location,source,created_at,updated_at,crm_data'
async function getContacts(since = '', changed = '') {
  // Incremental sync: the admin panel remembers the newest created_at it has and asks only for
  // rows after it — a poll of an unchanged board pulls 0 rows out of Supabase instead of 500.
  // With `changed` (the newest updated_at it has seen) it also gets the leads edited since — a note, a rename, a task
  // written on another screen or device (server/contacts-updated-at-migration.sql).
  const q = since && changed ? `&or=(created_at.gt.${encodeURIComponent(since)},updated_at.gt.${encodeURIComponent(changed)})`
    : since ? `&created_at=gt.${encodeURIComponent(since)}` : ''
  let r = await supaFetch(`/contacts?select=${CONTACT_COLS}&order=created_at.desc&limit=500${q}`)
  // A table created before crm_data / prop_location existed rejects the explicit column list with 400
  // ("column contacts.crm_data does not exist") — the INSERT path already tolerates that, the list must too.
  if (r.status === 400) {
    const why = await r.text().catch(() => '')
    console.warn('[contacts] column list rejected, retrying with select=* —', why.slice(0, 200))
    r = await supaFetch(`/contacts?select=*&order=created_at.desc&limit=500${q}`)
  }
  // 404 / 406 means the contacts table hasn't been created yet — return empty instead of 500
  if (r.status === 404 || r.status === 406) {
    console.warn('[contacts] table not found — run the SQL migration in Supabase')
    return []
  }
  if (!r.ok) throw new Error(`Supabase GET ${r.status}: ${await r.text().catch(() => '')}`)
  return r.json()
}

async function insertContact(row) {
  const r = await supaFetch('/contacts', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(row),
  })
  if (r.ok) {
    const rows = await r.json().catch(() => [])
    return Array.isArray(rows) ? rows[0] : rows
  }
  if (r.status === 409) return row  // duplicate id — already saved

  const msg = await r.text().catch(() => '')
  // Schema-mismatch retry: if the Supabase contacts table is missing optional
  // columns (e.g. crm_data was never migrated), strip unknown fields and try
  // again. The error message includes 'Could not find the X column'.
  const missingCol = /Could not find the '([^']+)' column/i.exec(msg)
  if (missingCol && missingCol[1] in row) {
    const colName = missingCol[1]
    console.warn(`[contacts] retrying INSERT without missing column '${colName}'`)
    const { [colName]: _dropped, ...trimmed } = row
    return insertContact(trimmed)   // recursive retry — may strip more cols
  }
  throw new Error(`Supabase INSERT ${r.status}: ${msg}`)
}

async function getCrmData(id) {
  const r = await supaFetch(`/contacts?id=eq.${encodeURIComponent(id)}&select=crm_data`, {
    signal: AbortSignal.timeout(5000),
  })
  if (!r.ok) return {}
  const rows = await r.json().catch(() => [])
  return rows[0]?.crm_data || {}
}

async function patchContact(id, body) {
  const url = `/contacts?id=eq.${encodeURIComponent(id)}`
  const r = await supaFetch(url, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  })
  // Schema-mismatch: drop unknown columns and retry. Keeps CRM-edit alive even
  // if the contacts table is missing crm_data — at worst, that field silently
  // no-ops until the column is migrated.
  if (!r.ok) {
    const msg = await r.text().catch(() => '')
    const missingCol = /Could not find the '([^']+)' column/i.exec(msg)
    if (missingCol && missingCol[1] in body) {
      const colName = missingCol[1]
      const { [colName]: _dropped, ...trimmed } = body
      console.warn(`[contacts] PATCH retrying without missing column '${colName}'`)
      if (Object.keys(trimmed).length === 0) return true  // nothing left to write
      return patchContact(id, trimmed)
    }
    console.error(`[contacts] PATCH failed: ${r.status} — ${msg}`)
    return false
  }
  return true
}

async function deleteContact(id) {
  const r = await supaFetch(`/contacts?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Prefer: 'return=minimal' },
    signal: AbortSignal.timeout(8000),
  })
  return r.ok
}

// ── Email notification ────────────────────────────────────────────────────────


// buildLeadEmailHtml: lib/lead-email.js (shared with the other lead email)

async function sendLeadEmail(lead) {
  const user = process.env.GMAIL_USER
  const pass = process.env.GMAIL_APP_PASSWORD
  const to   = process.env.ADMIN_NOTIFY_EMAIL || user
  if (!user || !pass) {
    console.warn('[lead-email] skipped — GMAIL_USER / GMAIL_APP_PASSWORD missing on Vercel')
    return { ok: false, error: 'GMAIL_USER / GMAIL_APP_PASSWORD missing' }
  }
  const ts = new Date().toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  try {
    const { default: nodemailer } = await import('nodemailer')
    const transporter = nodemailer.createTransport({
      host:   'smtp.gmail.com',
      port:   465,
      secure: true,
      auth:   { user, pass: pass.replace(/\s+/g, '') },
    })
    const info = await transporter.sendMail({
      from:    `"אפיק הנחל CRM" <${user}>`,
      to,
      subject: `${lead.__storage === 'lost' ? '⚠️ לא נשמר במערכת · ' : lead.__storage === 'backup' ? '⚠️ נשמר בגיבוי · ' : ''}🔔 ליד חדש: ${lead.name || lead.phone || 'אנונימי'} — אפיק הנחל`,
      html:    buildLeadEmailHtml({
        name:      lead.name,
        phone:     lead.phone,
        email:     lead.email,
        message:   lead.msg || lead.message,
        propTitle: lead.propTitle || lead.prop_title,
        source:    lead.source,
        campaign:  lead.origin?.utm?.utm_campaign || '',
        leadId:    lead.__id || '',
        ts,
        badge: lead.__storage === 'lost' ? 'ליד חדש — לא נשמר במערכת! הוסיפו אותו ידנית' : lead.__storage === 'backup' ? 'ליד חדש — נשמר בגיבוי (Supabase לא זמין)' : '',
      }),
    })
    console.log(`[lead-email] ✓ sent to ${to}, messageId: ${info.messageId}`)
    return { ok: true, messageId: info.messageId }
  } catch (e) {
    console.error(`[lead-email] failed sending to ${to}: ${e.message}`)
    return { ok: false, error: e.message }
  }
}

// ── Handler ───────────────────────────────────────────────────────────────────

// The office CRM webhook lives in the Render server's admin settings (Supabase site_config → admin_settings).
// Read at most every 10 minutes per instance; a missing / invalid URL means nothing to do.
let crmHookCache = { at: 0, url: '' }
async function crmWebhookUrl() {
  if (Date.now() - crmHookCache.at < 600000) return crmHookCache.url
  let url = ''
  try {
    const r = await supaFetch('/site_config?key=eq.admin_settings&select=value', { signal: AbortSignal.timeout(4000) })
    const rows = r.ok ? await r.json() : null
    const v = Array.isArray(rows) && rows[0] && rows[0].value
    if (v && typeof v.crmWebhook === 'string' && /^https:\/\/[^\s]+$/.test(v.crmWebhook.trim())) url = v.crmWebhook.trim()
  } catch {}
  crmHookCache = { at: Date.now(), url }
  return url
}
async function forwardToCrmWebhook(row) {
  const url = await crmWebhookUrl()
  if (!url) return
  await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(row), signal: AbortSignal.timeout(8000) })
}

export default async function handler(req, res) {
  compressJson(req, res)   // gzip + ETag on every JSON answer (Vercel Fast Origin Transfer)
  Object.entries(CORS).forEach(([k, v]) => res.setHeader(k, v))
  if (req.method === 'OPTIONS') return res.status(200).end()
  if (await roleGate(req, res)) return   // the person's role (lib/admin-roles.js)

  // ── Sub-action: test-email (merged from /api/contacts/test-email) ────────────
  if (req.query.action === 'test-email') {
    if (req.method !== 'POST') return res.status(405).end()
    if (!isAdminReq(req)) {
      return res.status(401).json({ error: 'unauthorized' })
    }
    const user = process.env.GMAIL_USER
    const pass = process.env.GMAIL_APP_PASSWORD
    if (!user || !pass) {
      return res.status(500).json({ error: 'GMAIL_USER / GMAIL_APP_PASSWORD לא מוגדרים ב-Vercel env vars' })
    }
    try {
      const { default: nodemailer } = await import('nodemailer')
      const transporter = nodemailer.createTransport({ service: 'gmail', auth: { user, pass } })
      await transporter.sendMail({
        from: `"אפיק הנחל CRM" <${user}>`,
        to: user,
        subject: '✅ בדיקת אימייל — מערכת CRM אפיק הנחל',
        html: `
          <div dir="rtl" style="font-family:Arial,sans-serif;direction:rtl;max-width:480px;margin:0 auto">
            <h2 style="color:#8490D8;margin-bottom:8px">✅ אימייל בדיקה נשלח בהצלחה!</h2>
            <p style="color:#333;line-height:1.7">מערכת האימייל של <strong>אפיק הנחל CRM</strong> פועלת כראוי.</p>
            <p style="color:#666;font-size:13px">נשלח מ-${user}</p>
          </div>`,
      })
      return res.status(200).json({ ok: true })
    } catch (e) {
      console.error('[test-email]', e.message)
      return res.status(500).json({ ok: false, error: e.message })
    }
  }

  // ── Sub-action: test-wa (admin button — server-side Green API send) ──────────
  if (req.query.action === 'test-wa') {
    if (req.method !== 'POST') return res.status(405).end()
    if (!isAdminReq(req)) {
      return res.status(401).json({ error: 'unauthorized' })
    }
    const phone = req.body?.phone || '0559811814'
    const result = await sendGreenMessage(phone, 'הודעת בדיקה ממערכת אפיק הנחל ✅')
    return res.status(result.ok ? 200 : 500).json(result)
  }

  if (!SUPA_URL || !SUPA_KEY) {
    return res.status(500).json({
      error: 'SUPABASE_URL / SUPABASE_SERVICE_KEY not configured in Vercel env vars',
    })
  }

  const id = req.query.id || req.body?.id

  try {
    // ── GET: list all contacts ───────────────────────────────────────────────
    if (req.method === 'GET') {
      if (!isAdminReq(req)) return res.status(401).json({ error: 'unauthorized' })
      res.setHeader('Cache-Control', 'no-store')
      const sinceRaw = String(req.query?.since || '')
      const since = /^\d{4}-\d{2}-\d{2}T[\d:.]+(Z|[+-]\d{2}:\d{2})?$/.test(sinceRaw) ? sinceRaw : ''
      const changedRaw = String(req.query?.changed || '')
      const changed = since && /^\d{4}-\d{2}-\d{2}T[\d:.]+(Z|[+-]\d{2}:\d{2})?$/.test(changedRaw) ? changedRaw : ''
      let contacts = null, supaErr = ''
      try { contacts = await getContacts(since, changed) } catch (e) {
        // a table without updated_at (before the migration) rejects the or=(…updated_at…) filter: new leads only then
        if (changed) { try { contacts = await getContacts(since) } catch (e2) { supaErr = e2.message } } else supaErr = e.message
      }
      let backups = shouldListBackups(!!contacts) ? await listBackupLeads() : []
      if (contacts && backups.length) {
        const { restored, pending } = await restoreBackupLeads(backups)
        if (restored.length) console.log(`[contacts] restored ${restored.length} backed-up lead(s) into Supabase`)
        contacts = [...restored, ...contacts]
        backups = pending
      }
      const extra = backups.filter(b => !since || String(b.created_at) > since)
      if (!contacts && !extra.length) return res.status(503).json({ error: `Supabase: ${supaErr}` })
      if (!contacts) res.setHeader('X-Leads-Degraded', encodeURIComponent(supaErr.slice(0, 180)))
      return sendJson(req, res, [...extra, ...(contacts || [])])
    }

    // ── POST ?restore=1: put deleted leads back exactly as they were (admin) ────
    // The board's trash / "בטל" sends the leads it kept; each becomes the very same row (id, created_at, stage, notes, tasks —
    // lib/lead-restore.js). An upsert on id, so a lead that is still there is just refreshed. Not a new lead: no email, no
    // WhatsApp, no automations.
    if (req.method === 'POST' && req.query.restore) {
      if (!isAdminReq(req)) return res.status(401).json({ error: 'unauthorized' })
      const list = Array.isArray(req.body?.leads) ? req.body.leads.slice(0, 500) : []
      let rows = list.map(restoreRow).filter(Boolean)
      if (!rows.length) return res.status(400).json({ error: 'nothing_to_restore', skipped: list.length })
      // A Meta lead's CRM copy that the daily crm-sync already copied again (a new row, same metaLeadId) isn't restored a
      // second time: the client drops its old id and keeps the new copy
      const existing = []
      const mids = [...new Set(rows.map(r => r.crm_data?.metaLeadId).filter(Boolean).map(String))].filter(x => /^[\w-]{1,40}$/.test(x))
      if (mids.length) {
        const q = await supaFetch(`/contacts?select=id,mid:crm_data->>metaLeadId&crm_data->>metaLeadId=in.(${mids.map(encodeURIComponent).join(',')})`).catch(() => null)
        const have = q && q.ok ? await q.json().catch(() => []) : []
        const byMid = new Map(have.map(h => [String(h.mid), String(h.id)]))
        rows = rows.filter(r => {
          const now = byMid.get(String(r.crm_data?.metaLeadId || ''))
          if (now && now !== String(r.id)) { existing.push({ id: String(r.id), now }); return false }
          return true
        })
      }
      if (!rows.length) return res.status(200).json({ ok: true, restored: [], existing, skipped: list.length - existing.length })
      const r = await supaFetch('/contacts?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify(rows),
        signal: AbortSignal.timeout(15000),
      })
      if (!r.ok) {
        const msg = await r.text().catch(() => '')
        console.error(`[contacts] restore failed: ${r.status} — ${msg.slice(0, 200)}`)
        return res.status(502).json({ error: 'restore_failed', status: r.status })
      }
      const saved = await r.json().catch(() => [])
      console.log(`[contacts] restored ${saved.length} lead(s)`)
      return res.status(200).json({ ok: true, restored: saved.map(x => String(x.id)), existing, skipped: list.length - rows.length - existing.length })
    }

    // ── POST ?manual=1: a lead the office adds by hand (the board's "ליד חדש", admin only) ─────────────────────
    // Saved like any lead, with its stage, project, first note and source; no new-lead email / WhatsApp to the office (we
    // typed it), and the WhatsApp welcome only when the office ticked it (welcome: true)
    if (req.method === 'POST' && req.query.manual) {
      if (!isAdminReq(req)) return res.status(401).json({ error: 'unauthorized' })
      const b = req.body || {}
      const r = manualLeadRow(b, await properHebrewName(b.name || ''))
      if (r.error) return res.status(400).json({ error: r.error })
      const saved = await insertContact(r.row).catch(e => ({ error: e.message }))
      if (!saved || saved.error || !saved.id) return res.status(502).json({ error: saved?.error || 'insert failed' })
      let welcome = null
      if (b.welcome && saved.phone) {
        welcome = await Promise.race([onLeadCreated({ ...saved }), new Promise(ok => setTimeout(() => ok({ pending: true }), 12000))]).catch(e => ({ ok: false, error: e.message }))
      }
      return res.status(201).json({ ...saved, welcome })
    }

    // ── POST: create new contact ─────────────────────────────────────────────
    if (req.method === 'POST') {
      const b = req.body || {}
      const heName = await properHebrewName(b.name || '')   // lists first, Claude for a name they don't know (lib/name-proof.js)
      const row = {
        // No custom id — let Supabase auto-generate it.
        // The contacts table uses bigint (serial), so sending a text id causes a 400.
        // a Latin name is saved in Hebrew; the name as typed stays in crm_data.originalName
        name:         heName || null,
        phone:        b.phone        || null,
        email:        b.email        || null,
        message:      b.msg          || b.message || null,
        prop_title:   b.propTitle    || null,
        prop_location:b.propLocation || null,
        source:       b.source       || 'website',
        // Everything else the form knew — page, referrer, UTM, language, device — so the admin
        // can see exactly where each lead came from (shown in the lead drawer as "מקור").
        crm_data:     { origin: sanitizeOrigin(b.origin, b.lang), ...(b.name && heName !== String(b.name).trim() ? { originalName: String(b.name).trim().slice(0, 120) } : {}) },
      }
      const placed = await placeInProject(row)
      if (placed.placed) Object.assign(row, placed.row)
      console.log(`[new-lead] ${row.name || '—'} | ${row.phone || '—'} | source=${row.source}${placed.placed ? ` | project=${row.crm_data.projectName}` : ''}`)

      // A lead with no phone and no email can't be called back: an empty form (a mis-click, a bot) used to land as
      // "ליד חדש: אנונימי" with nothing in it. The admin panel (token) may still add such a lead by hand.
      const digits = String(row.phone || '').replace(/\D/g, '')
      const reachable = digits.length >= 9 || /\S+@\S+\.\S+/.test(String(row.email || ''))
      if (!reachable && !isAdminReq(req)) {
        console.warn(`[new-lead] rejected: no phone / email (source=${row.source}, page=${row.crm_data?.origin?.page || '—'})`)
        return res.status(400).json({ error: 'missing_contact', message: 'phone or email is required' })
      }

      // Fast-path dedup: SAME phone submitted in the last 2 minutes (double-click /
      // form retry / network retry) → skip insert AND notifications entirely.
      // Best-effort: any error here never blocks a genuine lead.
      if (row.phone) {
        try {
          const since = new Date(Date.now() - 2 * 60 * 1000).toISOString()
          const dupR = await supaFetch(`/contacts?phone=eq.${encodeURIComponent(row.phone)}&created_at=gte.${encodeURIComponent(since)}&select=id&order=created_at.desc&limit=1`)
          if (dupR.ok) {
            const dups = await dupR.json().catch(() => [])
            if (Array.isArray(dups) && dups.length) {
              console.log(`[new-lead] duplicate within 2min for ${row.phone} — skipping notify + insert`)
              return res.status(200).json(dups[0])
            }
          }
        } catch { /* dedup is best-effort — never block a real lead */ }
      }

      // Insert FIRST so the saved row is the atomic dedup anchor. This closes the
      // race where two near-simultaneous submits both pass the fast-path check
      // above (neither has inserted yet) and both fire an email.
      let inserted = row
      let insertOk = false
      try {
        inserted = await insertContact(row) || row
        insertOk = !!(inserted && inserted.id)
      } catch (dbErr) {
        console.error('[new-lead] DB insert failed (will still notify as fallback):', dbErr.message)
        try {
          const bk = await backupLead(row, dbErr.message)
          if (bk) { inserted = bk; console.warn(`[new-lead] saved to backup store ${bk.id}`) }
          else console.error('[new-lead] BLOB_READ_WRITE_TOKEN missing — lead exists only in the notification email')
        } catch (e) { console.error('[new-lead] backup failed too:', e.message) }
      }

      // Originality gate: only the EARLIEST same-phone row in the 2-min window sends
      // notifications. Concurrent duplicates see an earlier row and defer → exactly
      // ONE email per lead, sent immediately after the row lands. If the insert
      // failed we can't dedup reliably, so we fall back to notifying (never lose a lead).
      let shouldNotify = true
      if (insertOk && row.phone) {
        try {
          const since = new Date(Date.now() - 2 * 60 * 1000).toISOString()
          const origR = await supaFetch(`/contacts?phone=eq.${encodeURIComponent(row.phone)}&created_at=gte.${encodeURIComponent(since)}&select=id&order=created_at.asc&limit=1`)
          if (origR.ok) {
            const rows = await origR.json().catch(() => [])
            if (rows[0] && String(rows[0].id) !== String(inserted.id)) {
              shouldNotify = false
              console.log(`[new-lead] not the original submission for ${row.phone} — skipping duplicate notify`)
            }
          }
        } catch { /* best-effort — on error, default to notifying */ }
      }

      // CRM webhook (admin settings → crmWebhook): forwarded from here, so the public site never has to
      // read the admin settings (that read used to go to Render on every page view)
      forwardToCrmWebhook(row).catch(() => {})
      if (placed.placed && insertOk && row.phone) contactSoon(placed)   // the name with the project into the office phone's WhatsApp now

      if (shouldNotify) {
        // Fire all 3 notifications immediately, in parallel. Hard 12s cap fits the 30s maxDuration.
        const labels = ['lead-email', 'admin-wa', 'lead-autoreply']
        const work = Promise.allSettled([
          sendLeadEmail({ ...b, __id: insertOk ? inserted?.id : '', __storage: insertOk ? 'db' : (String(inserted?.id || '').startsWith('bk:') ? 'backup' : 'lost') }),
          notifyAdmin(row),
          // Welcome message: the automations engine (template, on/off and send log in the admin tab "אוטומציות")
          onLeadCreated({ ...row, ...(insertOk ? { id: inserted.id, created_at: inserted.created_at } : {}), crm_data: { origin: row.crm_data?.origin || {} } }),
        ])
        const results = await Promise.race([
          work,
          new Promise(resolve => setTimeout(() => resolve(null), 12000)),
        ])
        if (results) {
          results.forEach((r, i) => {
            if (r.status === 'rejected')              console.error(`[${labels[i]}] crashed:`, r.reason?.message || r.reason)
            else if (r.value && r.value.ok === false) console.error(`[${labels[i]}] failed:`, r.value.error)
          })
        } else {
          console.warn('[new-lead] notifications past 12s cap — completing in background')
          work.then(rs => rs.forEach((r, i) => {
            if (r.status === 'rejected')              console.error(`[${labels[i]}] late-crash:`, r.reason?.message || r.reason)
            else if (r.value && r.value.ok === false) console.error(`[${labels[i]}] late-fail:`, r.value.error)
          })).catch(() => {})
        }
      }

      return res.status(201).json(inserted || row)
    }

    // ── PATCH: update CRM data (merge with existing) ─────────────────────────
    if (req.method === 'PATCH') {
      if (!id) return res.status(400).json({ error: 'id required' })
      const patch = req.body || {}
      // Merge patch into existing crm_data so partial updates don't wipe other fields
      const existing = await getCrmData(id)
      // A rename is one name everywhere: the contacts column (the chats' names), crm_data (what the board reads)
      // and, for a copy of a Meta lead, the Lead Center's own row in meta_leads.
      const newName  = typeof patch.name === 'string' ? patch.name.replace(/\s+/g, ' ').trim().slice(0, 80) : ''
      if (typeof patch.name === 'string') { if (!newName) return res.status(400).json({ error: 'name required' }); patch.name = newName }
      const merged   = { ...existing, ...patch }
      if (newName && !existing.originalName) {           // the name the lead typed stays visible after a rename
        const r0 = await supaFetch(`/contacts?id=eq.${encodeURIComponent(id)}&select=name`, { signal: AbortSignal.timeout(5000) }).catch(() => null)
        const was = r0?.ok ? String((await r0.json().catch(() => []))?.[0]?.name || '').trim() : ''
        if (was && was !== newName) merged.originalName = was
      }
      const ok       = await patchContact(id, newName ? { crm_data: merged, name: newName } : { crm_data: merged })
      let metaRenamed = null
      if (ok && newName && existing.metaLeadId) {
        const r = await supaFetch(`/meta_leads?id=eq.${encodeURIComponent(existing.metaLeadId)}`, {
          method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ name: newName }), signal: AbortSignal.timeout(8000),
        }).catch(() => null)
        metaRenamed = r?.ok ? { id: existing.metaLeadId } : { error: r ? `meta_leads ${r.status}` : 'meta_leads unreachable' }
      }
      // …and the office phone's WhatsApp contacts (lib/wa-book.js): the same name in the official app
      let wa = null
      if (ok && newName) {
        const r1 = await supaFetch(`/contacts?id=eq.${encodeURIComponent(id)}&select=phone`, { signal: AbortSignal.timeout(5000) }).catch(() => null)
        const phone = r1?.ok ? String((await r1.json().catch(() => []))?.[0]?.phone || '') : ''
        if (phone) wa = await Promise.race([saveWaContact(phone, newName), new Promise(r => setTimeout(() => r({ ok: false, error: 'timeout' }), 12000))]).catch(e => ({ ok: false, error: e.message }))
      }
      // …and a Meta lead's status chip in the Lead Center follows its stage (lib/lead-status-sync.js), from every screen
      let metaStatus = null
      if (ok && typeof patch.leadStatus === 'string' && patch.leadStatus !== existing.leadStatus && existing.metaLeadId) {
        const st = statusForStage(patch.leadStatus)
        if (st) {
          const r = await supaFetch(`/meta_leads?id=eq.${encodeURIComponent(existing.metaLeadId)}&status=neq.${st}`, {
            method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: st }), signal: AbortSignal.timeout(8000),
          }).catch(() => null)
          metaStatus = r?.ok ? st : { error: r ? `meta_leads ${r.status}` : 'meta_leads unreachable' }
        }
      }
      // Stage moved on the board → stage automations (send now, or offer it in the approval queue)
      let automation = null
      if (ok && typeof patch.leadStatus === 'string' && patch.leadStatus !== existing.leadStatus) {
        automation = await Promise.race([
          onStageChanged(id, patch.leadStatus, existing.leadStatus || 'new'),
          new Promise(r => setTimeout(() => r({ pending: true }), 18000)),
        ]).catch(e => ({ ok: false, error: e.message }))
      }
      return res.status(ok ? 200 : 404).json({ ok, automation, ...(metaRenamed ? { meta: metaRenamed } : {}), ...(metaStatus ? { metaStatus } : {}), ...(wa ? { wa } : {}) })
    }

    // ── DELETE: remove contact permanently ───────────────────────────────────
    if (req.method === 'DELETE') {
      if (!id) return res.status(400).json({ error: 'id required' })
      const ok = await deleteContact(id)
      return res.status(ok ? 200 : 404).json({ ok })
    }

    return res.status(405).json({ error: 'Method not allowed' })
  } catch (e) {
    console.error('[contacts]', e.message)
    return res.status(500).json({ error: e.message })
  }
}
