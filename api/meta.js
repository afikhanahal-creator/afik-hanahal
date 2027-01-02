// Vercel serverless — combined Meta Lead Ads router
// Routes by ?_path= query param (set via vercel.json rewrite from /api/meta/*)
//
//  webhook  → GET verify / POST lead event
//  leads    → GET list all leads
//  messages → GET thread / POST send message
//  sync     → GET historical sync from Meta

import { compressJson, markWait } from '../lib/http.js'
import { GREEN_READ_TTL, greenReadKey } from '../lib/green-read.js'
import { waitUntil } from '@vercel/functions'
import { createClient } from '@supabase/supabase-js'
import crypto from 'crypto'
import * as Auto from '../lib/automations.js'
import { kurkoosWelcomeText } from '../lib/kurkoos-welcome.js'
import { isAdminReq, adminKeyOk, passwordOk, makeSession, setupMode, roleGate, gate, loadUsers, whoOfKey, bearerOf, hashPassword, checkPassword, cachedUsers, renderToken } from '../lib/admin-auth.js'
import { getTemplate, templateList, welcomeTemplateId, renderTemplate, templateImage, templateImages, leadProperty, isImageUrl, sameProject, DEFAULT_TEMPLATES, officeEdit, oldHash } from '../lib/automations-shared.js'
import { syncPropertyTemplates } from '../lib/property-templates-server.js'
import { projectOut, setProjectOut, priceClash } from '../lib/property-library.js'
import { withTemplate, swapWording, setOpening } from '../lib/template-edit.js'
import { swapPropertyText, fieldsWith } from '../lib/property-text.js'
import * as GA4 from '../lib/ga4.js'
import { analyzeLead, buildDossier } from '../lib/lead-analyze.js'
import { summarizeChat } from '../lib/chat-summary.js'
import { processVoice } from '../lib/voice-process.js'
import { transcribeAudio, voiceProvider, vocabHint, MAX_SEGMENT_BYTES } from '../lib/transcribe.js'
import { claudeJson } from '../lib/claude-json.js'
import { researchLead } from '../lib/lead-research.js'
import { mirrorMetaLead, backfillMetaLeads, findMirror } from '../lib/meta-crm.js'
import * as Booking from '../lib/booking-server.js'
import * as GCal from '../lib/google-calendar.js'
import * as Drive from '../lib/google-drive.js'
import { opsReport, beat } from '../lib/ops-server.js'
import * as Gsc from '../lib/gsc-connect.js'
import { gscReport } from '../lib/gsc.js'
import { buildLeadEmailHtml, cleanAnswers } from '../lib/lead-email.js'
import { metaFormAnswers, shortCampaign } from '../src/lib/leadFields.js'
import { hebrewFullName } from '../lib/hebrew-names.js'
import { properHebrewName } from '../lib/name-proof.js'
import { hebrewizeRecentNames } from '../lib/hebrew-lead-names.js'
import { syncLeadContacts, leadCheck } from '../lib/lead-contact-sync.js'
import { assignSourceProjects, specForText, projectForSpec, renameInTemplates, SOURCE_PROJECTS } from '../lib/source-project.js'
import { parseGreenHook, rowToGreen, mergeHistory, historyToRow } from '../lib/green-hook.js'
import { forwardGreenHook } from '../lib/green-forward.js'
import { avatarExpiry, avatarFresh, avatarPhone, socialAvatarFresh, socialKey, avatarKey, profileLinkOf } from '../lib/wa-avatar.js'
import { isOfficeLine, forwardRequest, fileGroupRequest, cleanMsgId, cleanReaction, isHandled, withHandled, withoutHandled } from '../lib/wa-actions.js'
import { cleanProjects } from '../lib/projects.js'
import { applyPeopleOp, cleanPeople, mergePeople, publicPeople, tagName, tagReminderText } from '../lib/tag-people.js'
import { seal, unseal } from '../lib/seal.js'
import { cleanCampaignCfg, applyCampaignOps, campaignLabel } from '../lib/campaign-groups.js'
import { cleanEmailRoutes, routeRecipients, maskEmail, normCampaign } from '../lib/lead-email-routes.js'
import { cleanFolders, applyFolderOps, galleryStoragePaths } from '../lib/gallery-folders.js'
import { kickAssetSync, nextHop } from '../lib/asset-kick.js'
import { parseSocialHook, threadId, parseThreadId, previewText, leadBodyFromThread, cleanSocialPages, inboxPageIds, accountLabels, conversationEvents, threadRowFrom, importJobs } from '../lib/social-hook.js'
import { manualLeadRow, cleanTask, withTask } from '../lib/manual-lead.js'
import { handleSeo } from '../lib/seo-server.js'
import { pilotDue, pilotDeploy } from '../lib/seo-pilot-server.js'
import * as Docs from '../lib/documents-server.js'
import * as Assets from '../lib/asset-server.js'
import * as Login from '../lib/admin-login.js'
import * as Roles from '../lib/admin-roles.js'
import * as Mkt from '../lib/marketing-server.js'
import * as WaIntel from '../lib/wa-intel-server.js'
import { sendLetter } from '../lib/kurkoos-mail.js'
import * as KurkoosBridge from '../lib/kurkoos-bridge.js'
import * as Conn from '../lib/connections.js'
import * as Agent from '../lib/publish-agent-server.js'
import * as Guard from '../lib/publish-guard.js'
import * as Market from '../lib/market-sync-server.js'
import * as Renew from '../lib/market-refresh-server.js'
import { withPrice } from '../lib/market-price.js'
import { turnWords } from '../lib/market-words.js'
import { adFacts, titleIdeas } from '../lib/market-replies.js'
import * as Ads from '../lib/ads-server.js'
import * as Catalog from '../lib/wa-catalog-server.js'
import { samePost } from '../lib/publish-agent.js'
import { createStore as createPropStore } from '../lib/property-store.js'
import { propertiesChanged } from '../lib/site-rebuild.js'
import * as AiUsage from '../lib/ai-usage.js'
import { balconyIncludedPatch, intakeAreaOverrides, mentionsArea, textsOf } from '../lib/area-fix.js'
import { platformOf } from '../lib/marketing.js'
import * as MktRules from '../lib/marketing.js'

const SUPERMETRICS_API_KEY    = process.env.SUPERMETRICS_API_KEY    || ''
// System User token (afik-api) — permanent, survives password changes. Used to
// DERIVE a per-page Page Access Token (required for reading leadgen forms/leads).
// We intentionally do NOT read the old META_PAGE_ACCESS_TOKEN / WA_META_TOKEN env
// vars here: the previous value was invalidated by a password change and still lives
// in Vercel's env, which would override (poison) this good token. Rotate via the
// fresh META_SYSTEM_USER_TOKEN env var instead.
let META_PAGE_ACCESS_TOKEN = process.env.META_SYSTEM_USER_TOKEN || ''   // or the token pasted in "חיבורים" (app_settings.meta_system_token)
let META_TOKEN_SOURCE = process.env.META_SYSTEM_USER_TOKEN ? 'env' : 'none'
const META_APP_SECRET         = process.env.META_APP_SECRET         || ''
const META_LEADS_VERIFY_TOKEN = process.env.META_LEADS_VERIFY_TOKEN || ''
const WA_META_TOKEN           = process.env.WA_META_TOKEN           || ''
const PHONE_NUMBER_ID         = process.env.WA_PHONE_NUMBER_ID      || '1160230953835065'
const SUPABASE_URL            = process.env.SUPABASE_URL            || process.env.VITE_SUPABASE_URL        || ''
const SUPABASE_KEY            = process.env.SUPABASE_SERVICE_KEY    || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''
const META_NOTIFY_PHONE       = process.env.META_NOTIFY_PHONE       || '972559811814'

// ── Green API (admin notifications) ──────────────────────────────────────────
const GREEN_INSTANCE = process.env.WA_GREENAPI_INSTANCE || ''
const GREEN_TOKEN    = process.env.WA_GREENAPI_TOKEN    || ''
const BUSINESS_NOTIFY_CHATID = (() => {
  const raw = (process.env.BUSINESS_NOTIFY_CHATID || '972559811814').replace(/\D/g, '')
  return raw ? `${raw}@c.us` : ''
})()
const GREEN_BASE_URL = (() => {
  const region = String(GREEN_INSTANCE).slice(0, 4)
  return region ? `https://${region}.api.greenapi.com` : 'https://api.green-api.com'
})()
// Build a Green API method URL. The apiToken stays server-side — never sent to the browser.
const greenUrl = (method) => `${GREEN_BASE_URL}/waInstance${GREEN_INSTANCE}/${method}/${GREEN_TOKEN}`
// Green API allows about one call a second per method on the line (measured: a second getChatHistory / getStateInstance /
// lastIncomingMessages within a second answers 429, then we wait 900 ms). Several screens and several people share one
// line, so identical reads are shared: a read already on its way is joined, and its answer is reused for a few seconds
// (GREEN_READ_TTL — reads only, never a send / a setting; an error is never kept). The chats still merge our own table
// (wa_messages, live) over Green's answer, so a reused history is never missing a message the webhook brought.
const greenReads = new Map()   // method + query + body → { at, p }
function greenFetch(url, init = {}) {
  const rk = greenReadKey(url, init)
  if (!rk) return greenFetchRaw(url, init)
  const hit = greenReads.get(rk.key)
  if (hit && (hit.pending || Date.now() - hit.at < GREEN_READ_TTL[rk.method])) return hit.p.then(greenResponse)
  const entry = { at: Date.now(), pending: true }
  entry.p = greenFetchRaw(url, init).then(async r => ({ status: r.status, headers: { 'content-type': r.headers.get('content-type') || 'application/json' }, body: await r.text() }))
  entry.p.then(c => { entry.pending = false; entry.at = Date.now(); if (c.status !== 200) greenReads.delete(rk.key) }, () => greenReads.delete(rk.key))
  greenReads.set(rk.key, entry)
  if (greenReads.size > 200) greenReads.delete(greenReads.keys().next().value)
  return entry.p.then(greenResponse)
}
// every caller gets its own Response over the shared text (a status that may carry no body gets none)
const greenResponse = c => new Response([101, 204, 205, 304].includes(c.status) ? null : c.body, { status: c.status, headers: c.headers })
// fetch() for Green API: its per-method rate limit answers 429 when the panel asks several things at once — wait, retry
async function greenFetchRaw(url, init = {}, attempt = 0) {
  const r = await globalThis.fetch(url, init)
  if (r.status !== 429 || attempt >= 2 || init.body instanceof FormData) return r
  markWait(900 * (attempt + 1))
  await new Promise(ok => setTimeout(ok, 900 * (attempt + 1)))
  return greenFetchRaw(url, { ...init, signal: AbortSignal.timeout(10000) }, attempt + 1)
}


// ── Email notification ────────────────────────────────────────────────────────

// buildLeadEmailHtml: lib/lead-email.js (shared with the other lead email)

// ── Green API → us: every message of the line as it happens (server/wa-messages-migration.sql, lib/green-hook.js) ──
// Green signs each delivery with the key the database made (app_settings.green_hook_key, sent as webhookUrlToken →
// "Authorization: Bearer <key>"); a delivery is stored in wa_messages and the change bus tells every open chat at once.
let greenHookKey = { v: '', at: 0 }
async function getGreenHookKey(force = false) {
  if (force || !greenHookKey.v || Date.now() - greenHookKey.at > 10 * 60e3) {
    greenHookKey = { v: String((await Auto.getSetting('green_hook_key').catch(() => ({ value: '' }))).value || ''), at: Date.now() }
  }
  return greenHookKey.v
}
async function greenHookKeyValid(key) {
  if (!key || key.length < 32) return false
  let v = await getGreenHookKey()
  if (key !== v) v = await getGreenHookKey(true)
  const a = Buffer.from(key), b = Buffer.from(v || '')
  return !!v && a.length === b.length && crypto.timingSafeEqual(a, b)
}
const GREEN_HOOK_URL = 'https://www.afikhanahal.co.il/api/meta/green-hook'
async function handleGreenHook(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  const key = String((req.headers['authorization'] || '').replace(/^Bearer\s+/i, '') || req.query?.k || '')
  if (!(await greenHookKeyValid(key))) return res.status(401).json({ error: 'Unauthorized' })
  // The line has one webhook address and Kurkoos Finance needs its receipts: every photo or document delivery (received
  // or sent from the office phone) is passed on unchanged in the background (lib/green-forward.js — KURKOOS_FINANCE_HOOK_URL
  // + KURKOOS_FINANCE_HOOK_TOKEN, nothing without both; 8 s limit, never rejects, never delays the answer to Green).
  waitUntil(forwardGreenHook(req.rawBody))
  const ev = parseGreenHook(req.body)
  if (!SUPABASE_URL || !SUPABASE_KEY || (ev.kind !== 'message' && ev.kind !== 'status')) return res.status(200).json({ ok: true, kind: ev.kind })
  // One round trip each (server/wa-fast-path-migration.sql): a message is stored / merged over the row the sender already
  // wrote (afik_wa_put 'hook' — Green's description wins, the status only moves forward, a repeat delivery is a no-op); a
  // status moves forward in one statement (afik_wa_status). The insert announces itself on the change bus at once.
  let stored = false
  try {
    const { error } = ev.kind === 'message'
      ? await sb().rpc('afik_wa_put', { r: ev.row, src: 'hook' })
      : await sb().rpc('afik_wa_status', { mid: ev.id, st: ev.status })
    if (error) console.error('[green-hook] store', error.message)
    else stored = true
  } catch (e) { console.error('[green-hook]', e.message) }
  // Green delivers its webhooks one after another and waits for each answer: the reply goes out as soon as the message is
  // stored, and the slower work (a lead's reply that names a time → Claude reads the chat → a follow-up task) carries on in
  // the background (waitUntil). It used to run before the answer — up to 25 s — and the next message waited behind it (a
  // lead's second message once arrived 124 s late). scanCallbacks (auto-tick) still re-reads the last 3 hours.
  if (stored && ev.kind === 'message' && ev.row.direction === 'in') {
    waitUntil(Promise.all([
      Auto.onIncomingMessage(ev.row).catch(e => console.error('[green-hook] callback', e.message)),
      // the Kurkoos site's WhatsApp button: one short "how can we help" reply (lib/automations.js onKurkoosSiteOpener)
      Auto.onKurkoosSiteOpener(ev.row).catch(e => console.error('[green-hook] kurkoos opener', e.message)),
      // the same inquiry goes to the leads board of the Kurkoos site, with what they tap (lib/kurkoos-bridge.js)
      KurkoosBridge.onKurkoosLead(ev.row, ev.button).then(r => { if (r.error) console.error('[green-hook] kurkoos lead', r.error) }).catch(e => console.error('[green-hook] kurkoos lead', e.message)),
      // …and a tap on one of that reply's buttons gets the next question, or the thank-you
      ...(ev.button ? [Auto.onKurkoosButton(ev.row, ev.button).catch(e => console.error('[green-hook] kurkoos button', e.message))] : []),
      // WhatsApp Lead Intelligence: who wrote, which project, a Hebrew name, a lead (lib/wa-intel-server.js) — nothing is sent to them
      WaIntel.onIncoming(sb(), ev.row).catch(e => console.error('[green-hook] wa-intel', e.message)),
    ]))
  }
  return res.status(200).json({ ok: true })
}

// ── Social inbox: Messenger + Instagram DMs of the office's pages (lib/social-hook.js, server/social-migration.sql) ──────
// The Meta webhook brings every message (handleSocialEvents); the admin's "סושיאל" tab lists the conversations, answers them
// (Send API with the page token — Instagram through the page linked to it) and turns a person into a lead in one click.
const SOCIAL_SCOPES = ['pages_messaging', 'instagram_basic', 'instagram_manage_messages', 'pages_manage_metadata']
// Pages in the inbox: the leads' pages (META_PAGE_IDS) + every page switched on in "חשבונות מחוברים" (app_settings
// 'social_pages', [{ id, name, on, ig }]) — Daniel's page, Korkos… any page the System User was given. 60-s cache.
const _sp = { at: 0, list: [] }
async function storedSocialPages(fresh = false) {
  if (!fresh && Date.now() - _sp.at < 60e3) return _sp.list
  _sp.list = cleanSocialPages((await Auto.getSetting('social_pages').catch(() => ({ value: null }))).value || [])
  _sp.at = Date.now()
  return _sp.list
}
async function saveSocialPages(list) { _sp.list = cleanSocialPages(list); _sp.at = Date.now(); await Auto.putSetting('social_pages', _sp.list) }
async function socialPageIds() { return inboxPageIds(resolvePageIds({}), await storedSocialPages()) }

const _igMap = { at: 0, v: {}, accounts: [] }
async function igPageMap() {                 // { <ig business account id>: <page id> } for the inbox pages, 10-min cache
  if (Date.now() - _igMap.at < 10 * 60e3) return _igMap.v
  const v = {}, accounts = []
  await Promise.all((await socialPageIds()).map(async pid => {
    try {
      const tok = await getPageToken(pid)
      const d = await graphGet(`/${pid}?fields=name,instagram_business_account{id,username,name,profile_picture_url}`, tok)
      const ig = d.instagram_business_account
      if (ig?.id) { v[ig.id] = pid; accounts.push({ id: ig.id, username: ig.username || '', name: ig.name || '', pageId: pid, pageName: d.name || '' }) }
    } catch {}
  }))
  Object.assign(_igMap, { at: Date.now(), v, accounts })
  return v
}
async function socialPageToken(platform, accountId) {
  if (platform === 'messenger') return getPageToken(accountId)
  const map = await igPageMap()
  return getPageToken(map[accountId] || (await socialPageIds())[0])
}
async function socialProfile(platform, userId, token) {
  try {
    if (platform === 'messenger') { const d = await graphGet(`/${userId}?fields=first_name,last_name,profile_pic`, token); return { name: [d.first_name, d.last_name].filter(Boolean).join(' '), avatar: d.profile_pic || '' } }
    const d = await graphGet(`/${userId}?fields=name,username,profile_pic`, token); return { name: d.name || '', username: d.username || '', avatar: d.profile_pic || '' }
  } catch { return {} }
}
const cleanGraphErr = e => String(e?.message || e || '').replace(/access_token=[^&\s"]+/g, '').slice(0, 300)

/** Faces from Messenger / Instagram (social_threads.avatar): for numbers WhatsApp has no picture for — the thread of the same
 *  phone, or of the CRM lead with that phone (lead_id) — and for the thread ids asked for. An expired Meta link (and every key in
 *  `refresh`) is re-read from the Graph with the page token (a few per call) and saved back. → Map key → { url, src, link } */
async function socialAvatars({ phones = [], threads = [], refresh = new Set() }) {
  const out = new Map()
  if (!SUPABASE_URL || !SUPABASE_KEY || (!phones.length && !threads.length)) return out
  const client = sb()
  const sel = 'id,platform,account_id,user_id,username,avatar,phone,lead_id,last_at'
  const rows = []
  if (threads.length) { const { data } = await client.from('social_threads').select(sel).in('id', threads); for (const r of data || []) rows.push({ ...r, keys: [r.id] }) }
  if (phones.length) {
    const leads = await leadIdsByPhone()
    const byLead = new Map()                     // lead id → the number asked for
    const tails = phones.map(p => p.slice(-9))
    phones.forEach((p, i) => { const l = leads.get(tails[i]); if (l) byLead.set(l.id, p) })
    const ors = [...tails.map(t => `phone.like.%${t}`), ...(byLead.size ? [`lead_id.in.(${[...byLead.keys()].join(',')})`] : [])]
    const { data } = await client.from('social_threads').select(sel).or(ors.join(',')).order('last_at', { ascending: false }).limit(120)
    const taken = new Set()
    for (const r of data || []) {
      const d = String(r.phone || '').replace(/\D/g, '')
      const p = phones.find(x => d && x.slice(-9) === d.slice(-9)) || byLead.get(String(r.lead_id || ''))
      if (p && !taken.has(p)) { taken.add(p); rows.push({ ...r, keys: [p] }) }
    }
  }
  let budget = 6
  for (const r of rows) {
    const stale = !socialAvatarFresh(r.avatar) || r.keys.some(k => refresh.has(k)) || refresh.has(r.id)
    if (stale && budget > 0) {
      budget--
      const p = await socialProfile(r.platform, r.user_id, await socialPageToken(r.platform, r.account_id))
      if (p.avatar) {
        r.avatar = p.avatar
        if (p.username) r.username = p.username
        await client.from('social_threads').update({ avatar: p.avatar, ...(p.username && !r.username ? { username: p.username } : {}) }).eq('id', r.id).then(() => {}, () => {})
      } else if (!socialAvatarFresh(r.avatar)) r.avatar = ''
    }
    const url = socialAvatarFresh(r.avatar) ? r.avatar : ''
    for (const k of r.keys) if (!out.has(k)) out.set(k, { url, src: r.platform, link: url ? profileLinkOf(r.platform, r) : '' })
  }
  return out
}

/** One conversation's new messages → the thread row + the messages, in 3 queries (the import stores hundreds at a time).
 *  → { stored, isNew, row } */
async function storeThreadBatch(client, { platform, accountId, userId, events, person = {}, quiet }) {
  const id = threadId(platform, accountId, userId)
  const [{ data: have, error: he }, { data: cur, error: ce }] = await Promise.all([
    client.from('social_messages').select('id').eq('thread_id', id).limit(5000),
    client.from('social_threads').select('id,name,username,avatar,phone,email,unread,last_at').eq('id', id).maybeSingle(),
  ])
  if (he || ce) throw new Error((he || ce).message)
  const seen = new Set((have || []).map(r => r.id))
  const fresh = []
  for (const e of events) if (!seen.has(e.mid)) { seen.add(e.mid); fresh.push(e) }
  if (!fresh.length) {
    // nothing new, but an older import may have left the person without a name / picture: fill them in
    if (cur && ((!cur.name && person.name) || (!cur.username && person.username) || !cur.avatar)) {
      const p = cur.avatar ? {} : await socialProfile(platform, userId, await socialPageToken(platform, accountId))
      const fix = { ...(!cur.name && (person.name || p.name) ? { name: person.name || p.name } : {}), ...(!cur.username && (person.username || p.username) ? { username: person.username || p.username } : {}), ...(p.avatar ? { avatar: p.avatar } : {}) }
      if (Object.keys(fix).length) await client.from('social_threads').update(fix).eq('id', id)
    }
    return { stored: 0, isNew: false, row: cur }
  }
  let prof = { name: person.name || '', username: person.username || '' }
  if (!cur?.avatar || (!cur?.name && !cur?.username && !prof.name && !prof.username)) {
    const p = await socialProfile(platform, userId, await socialPageToken(platform, accountId))
    prof = { name: prof.name || p.name || '', username: prof.username || p.username || '', avatar: p.avatar || '' }
  }
  const row = threadRowFrom({ cur, events: fresh, platform, accountId, userId, prof, quiet })
  const { error: te } = await client.from('social_threads').upsert(row, { onConflict: 'id' })
  if (te) throw new Error(te.message)
  const { error: me } = await client.from('social_messages').upsert(fresh.map(e => ({ id: e.mid, thread_id: id, direction: e.direction, body: e.text || null, attachments: e.attachments?.length ? e.attachments : null, ts: e.ts })), { onConflict: 'id', ignoreDuplicates: true })
  if (me) throw new Error(me.message)
  return { stored: fresh.length, isNew: !cur, row: { ...cur, ...row } }
}

/** Webhook deliveries (and our own sends): only the inbox pages; a brand-new conversation alerts the office (WhatsApp). */
async function storeSocialEvents(events, { quiet = false } = {}) {
  if (!events.length || !SUPABASE_URL || !SUPABASE_KEY) return { stored: 0, newThreads: 0 }
  const client = sb()
  const pages = await socialPageIds()
  const ig = await igPageMap()
  const groups = new Map()
  for (const e of events) {
    if (e.platform === 'messenger' && pages.length && !pages.includes(e.accountId)) continue
    if (e.platform === 'instagram' && Object.keys(ig).length && !ig[e.accountId]) continue
    const k = threadId(e.platform, e.accountId, e.userId)
    if (!groups.has(k)) groups.set(k, [])
    groups.get(k).push(e)
  }
  let stored = 0, newThreads = 0
  for (const evs of groups.values()) {
    const e0 = evs[0]
    const r = await storeThreadBatch(client, { platform: e0.platform, accountId: e0.accountId, userId: e0.userId, events: evs, quiet })
    stored += r.stored
    if (r.isNew) {
      newThreads++
      const first = evs.find(e => e.direction === 'in')
      if (!quiet && first) {
        const who = r.row?.name || (r.row?.username ? `@${r.row.username}` : 'מישהו')
        const page = accountLabels(await storedSocialPages())[e0.accountId]?.name
        Auto.notifyTeam(`*הודעה חדשה ב${e0.platform === 'instagram' ? 'אינסטגרם' : 'מסנג׳ר'}${page ? ` (${page})` : ''} מ${who}*\n${previewText(first).slice(0, 300)}${r.row?.phone ? `\nטלפון: ${r.row.phone}` : ''}\nלשיחה ולהוספה כליד: https://www.afikhanahal.co.il/admin-panel/social`).catch(() => {})
      }
    }
  }
  return { stored, newThreads }
}

// The pages the inbox imports from, with their Instagram account (names kept in social_pages for the list's labels)
async function inboxPages() {
  const stored = await storedSocialPages()
  const ids = await socialPageIds()
  const map = await igPageMap()
  const igOf = Object.fromEntries(Object.entries(map).map(([igId, pid]) => [pid, igId]))
  return ids.map(id => { const s = stored.find(p => p.id === id) || { id, name: '' }; return { ...s, ig: igOf[id] ? { id: igOf[id], username: s.ig?.username || '' } : null } })
}

/** Import every conversation, in steps (a call has ~60 s): cursor = { j: job index, after: Graph's paging cursor }.
 *  Each step: pages of 25 conversations × their last 100 messages, stored quietly (no alerts, unread kept) until ~40 s,
 *  then → { done, cursor, threads, messages, job: { pageName, platform }, jobs, errors }. The browser calls again with the cursor. */
async function syncSocialStep(cursor = {}) {
  const deadline = Date.now() + 40000
  const client = sb()
  const jobs = importJobs(await inboxPages())
  let j = Math.max(0, Number(cursor.j) || 0), after = String(cursor.after || '')
  const out = { threads: 0, messages: 0, errors: [], jobs: jobs.length }
  const names = Object.fromEntries((await storedSocialPages()).map(p => [p.id, p.name]))
  while (j < jobs.length && Date.now() < deadline) {
    const job = jobs[j]
    out.job = { pageName: names[job.pageId] || job.pageId, platform: job.platform, index: j }
    try {
      const tok = await getPageToken(job.pageId)
      const d = await graphGet(`/${job.pageId}/conversations?platform=${job.platform}&fields=id,updated_time,participants,messages.limit(100){id,message,from,created_time,attachments}&limit=25${after ? `&after=${encodeURIComponent(after)}` : ''}`, tok)
      const convs = (d.data || []).map(c => conversationEvents(c, job)).filter(c => c && c.events.length)
      for (let i = 0; i < convs.length; i += 5) {
        const res = await Promise.all(convs.slice(i, i + 5).map(c => storeThreadBatch(client, { platform: job.platform, accountId: job.accountId, userId: c.person.id, events: c.events, person: c.person, quiet: true }).catch(e => ({ error: e.message }))))
        for (const r of res) { if (r.error) out.errors.push(r.error); else { out.threads++; out.messages += r.stored } }
      }
      after = d.paging?.next && d.paging?.cursors?.after ? d.paging.cursors.after : ''
      if (!after) j++
    } catch (e) { out.errors.push(`${out.job.pageName} · ${job.platform}: ${cleanGraphErr(e)}`); j++; after = '' }
  }
  return { ...out, done: j >= jobs.length, cursor: { j, after } }
}

// ── The office's WhatsApp line in the same inbox ─────────────────────────────────────────────────────────────────────
const _leadPhones = { at: 0, map: new Map() }
async function leadIdsByPhone() {               // last 9 digits → { id, name } of the newest CRM lead with that phone, 2-min cache
  if (Date.now() - _leadPhones.at < 120e3) return _leadPhones.map
  const { data } = await sb().from('contacts').select('id,name,phone').not('phone', 'is', null).order('created_at', { ascending: false }).limit(4000)
  const map = new Map()
  for (const r of data || []) { const k = tail9(r.phone); if (k.length === 9 && !map.has(k)) map.set(k, { id: String(r.id), name: r.name || '' }) }
  Object.assign(_leadPhones, { at: Date.now(), map })
  return map
}
/** Import the WhatsApp history of every chat on the line (Green getChats → getChatHistory 100 each → wa_messages, quietly),
 *  in steps: cursor = { i } over the chats sorted by id. → { done, cursor, total, chats, messages } */
async function waImportStep(cursor = {}) {
  const deadline = Date.now() + 42000
  const r = await greenFetch(greenUrl('getChats'), { signal: AbortSignal.timeout(20000) })
  if (!r.ok) throw new Error(r.status === 466 ? 'Green API: חבילת החינם לא מאפשרת לקרוא את כל השיחות (466)' : `Green API getChats: HTTP ${r.status}`)
  const office = String(process.env.BUSINESS_NOTIFY_CHATID || '972559811814').replace(/@.*/, '').replace(/\D/g, '')
  const chats = (await r.json().catch(() => [])).map(c => String(c?.id || '')).filter(id => /^\d{8,15}@c\.us$/.test(id) && !id.startsWith(office)).sort()
  let i = Math.max(0, Number(cursor.i) || 0)
  const out = { total: chats.length, chats: 0, messages: 0, errors: 0 }
  const worker = async () => {
    while (i < chats.length && Date.now() < deadline) {
      const chatId = chats[i++]
      try {
        const h = await greenFetch(greenUrl('getChatHistory'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chatId, count: 100 }), signal: AbortSignal.timeout(15000) })
        if (!h.ok) { out.errors++; continue }
        const data = await h.json().catch(() => [])
        const rows = (Array.isArray(data) ? data : []).map(m => historyToRow(m, chatId.split('@')[0])).filter(Boolean)
        if (rows.length) { const { data: n } = await sb().rpc('afik_wa_backfill', { rows }); out.messages += Number(n) || 0 }
        out.chats++
      } catch { out.errors++ }
    }
  }
  await Promise.all([worker(), worker(), worker()])
  return { ...out, done: i >= chats.length, cursor: { i } }
}

async function handleSocial(req, res, action) {
  if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  res.setHeader('Cache-Control', 'no-store')
  const client = SUPABASE_URL && SUPABASE_KEY ? sb() : null
  const missingTables = e => /social_(threads|messages)|relation .* does not exist|schema cache|afik_wa_threads/i.test(String(e?.message || e || ''))
  try {
    if (action === 'social-threads') {
      const [{ data, error }, stored] = await Promise.all([
        client.from('social_threads').select('*').order('last_at', { ascending: false, nullsFirst: false }).limit(1000),
        storedSocialPages(),
      ])
      if (error) return res.status(missingTables(error) ? 200 : 502).json(missingTables(error) ? { threads: [], tablesMissing: true } : { error: error.message })
      // the name in proper Hebrew next to the one Meta gave ("Dana Levi" → "דנה לוי"; an @handle stays)
      return res.status(200).json({ threads: (data || []).map(r => ({ ...r, name_he: r.name ? hebrewFullName(r.name) : '' })), accounts: accountLabels(stored) })
    }
    // GET social-wa → the office line's chats from wa_messages (afik_wa_threads), named (lead, phone book) and linked to the lead
    if (action === 'social-wa') {
      const [{ data, error }, hiddenRow] = await Promise.all([client.rpc('afik_wa_threads', { lim: 600 }), Auto.getSetting('wa_hidden_chats').catch(() => ({ value: null }))])
      if (error) return res.status(missingTables(error) ? 200 : 502).json(missingTables(error) ? { chats: [], fnMissing: true } : { error: error.message })
      const office = String(process.env.BUSINESS_NOTIFY_CHATID || '972559811814').replace(/@.*/, '').replace(/\D/g, '')
      const rows = (data || []).filter(r => r.phone !== office)
      const hidden = hiddenRow?.value || []
      const [names, leads] = await Promise.all([
        chatNames(rows.map(r => ({ phone: r.phone, chatId: `${r.phone}@c.us`, name: '' }))).catch(() => ({ map: new Map() })),
        leadIdsByPhone().catch(() => new Map()),
      ])
      return res.status(200).json({ chats: rows.map(r => {
        const k = tail9(r.phone), n = names.map.get(k), l = leads.get(k)
        const nm = l?.name || n?.name || ''
        return { phone: r.phone, name: nm ? hebrewFullName(nm) : '', waName: n?.waName || '', lead_id: l?.id || null, last_text: r.body || (r.type && r.type !== 'textMessage' ? r.type : ''), last_type: r.type, last_dir: r.direction, last_at: r.ts, msgs: Number(r.msgs) || 0, waiting: Number(r.waiting) || 0, hidden: hidden.includes(r.phone) }
      }), hidden })
    }
    // POST social-wa-lead { phone, name, email, projectId, projectName, leadStatus, note } → a CRM lead from a WhatsApp chat, with
    // the chat's last messages as its first note; a phone that is already a lead answers that lead (existing: true)
    if (action === 'social-wa-lead') {
      const b = req.body || {}
      const p = normalizePhone(b.phone)
      if (!p) return res.status(400).json({ error: 'מספר הטלפון לא תקין' })
      _leadPhones.at = 0
      const had = (await leadIdsByPhone()).get(tail9(p))
      if (had) {
        // already a lead: a task sent along ("לחזור אליהם" on a chat the screen didn't know yet) is added to that lead
        const task = cleanTask(b.task)
        if (!task) return res.status(200).json({ ok: true, existing: true, lead: { id: had.id, name: had.name } })
        const { data: cur, error: re } = await client.from('contacts').select('id,crm_data').eq('id', had.id).maybeSingle()
        if (re || !cur) return res.status(502).json({ error: re?.message || 'הליד לא נמצא' })
        const up = await client.from('contacts').update({ crm_data: withTask(cur.crm_data, task) }).eq('id', had.id).select('*').single()
        if (up.error) return res.status(502).json({ error: up.error.message })
        return res.status(200).json({ ok: true, existing: true, task, lead: up.data })
      }
      const r = manualLeadRow({ ...b, phone: p, channel: 'whatsapp', social: null }, await properHebrewName(b.name || ''))
      if (r.error) return res.status(400).json({ error: r.error })
      const { data: msgs } = await client.from('wa_messages').select('direction,body,type,ts').eq('phone', p).order('ts', { ascending: false }).limit(8)
      const said = (msgs || []).reverse().filter(m => m.body && m.type !== 'reactionMessage').map(m => `${m.direction === 'in' ? '←' : '→'} ${m.body}`).join('\n').slice(0, 1200)
      if (said) { const crm = r.row.crm_data; crm.notes = [{ id: `n${Date.now().toString(36)}w`, text: `💬 מה נכתב בוואטסאפ:\n${said}`, ts: Date.now(), kind: 'wa' }, ...(crm.notes || [])] }
      const ins = await client.from('contacts').insert(r.row).select('*').single()
      if (ins.error) return res.status(502).json({ error: ins.error.message })
      _leadPhones.at = 0
      return res.status(201).json({ ok: true, lead: ins.data, task: (ins.data.crm_data?.tasks || []).slice(-1)[0] || null })
    }
    if (action === 'social-thread') {
      const id = String(req.query.id || '')
      if (!parseThreadId(id)) return res.status(400).json({ error: 'bad id' })
      const [{ data: thread }, { data: msgs }] = await Promise.all([
        client.from('social_threads').select('*').eq('id', id).maybeSingle(),
        client.from('social_messages').select('id,direction,body,attachments,ts').eq('thread_id', id).order('ts', { ascending: false }).limit(500),
      ])
      if (thread?.unread) {
        await client.from('social_threads').update({ unread: 0 }).eq('id', id)
        // Messenger shows the person "seen" like a human agent would (Instagram has no such action)
        const tt = parseThreadId(id)
        if (tt.platform === 'messenger') socialPageToken('messenger', tt.accountId).then(tok => fetch(`https://graph.facebook.com/v20.0/me/messages?access_token=${tok}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ recipient: { id: tt.userId }, sender_action: 'mark_seen' }), signal: AbortSignal.timeout(8000) })).catch(() => {})
      }
      // the unread count the screen draws its "new messages" line with (it is cleared here, so it is sent along)
      const lastIn = (msgs || []).find(m => m.direction === 'in')?.ts || null
      return res.status(200).json({ thread: thread ? { ...thread, unread: 0 } : null, unread: thread?.unread || 0, lastIn, messages: (msgs || []).reverse() })
    }
    if (action === 'social-send') {
      const id = String(req.body?.id || ''), text = String(req.body?.text || '').trim().slice(0, 2000)
      const t = parseThreadId(id)
      if (!t || !text) return res.status(400).json({ error: 'id and text required' })
      const tok = await socialPageToken(t.platform, t.accountId)
      const send = async extra => {
        const r = await fetch(`https://graph.facebook.com/v20.0/me/messages?access_token=${tok}`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ recipient: { id: t.userId }, message: { text }, ...extra }), signal: AbortSignal.timeout(15000) })
        const d = await r.json().catch(() => ({}))
        return { ok: r.ok && !!d.message_id, d }
      }
      let s = await send({ messaging_type: 'RESPONSE' })
      // more than 24 h since their last message: Meta allows a person's reply for 7 days with the HUMAN_AGENT tag
      if (!s.ok && /24|outside of allowed window|2018278|10\b/.test(JSON.stringify(s.d?.error || {}))) s = await send({ messaging_type: 'MESSAGE_TAG', tag: 'HUMAN_AGENT' })
      if (!s.ok) {
        const err = s.d?.error || {}
        const txt = JSON.stringify(err)
        const window = /window|2018278|HUMAN_AGENT|human_agent/i.test(txt)
        const approval = /Human Agent.*reviewed|reviewed and approved|\(#10\)/i.test(txt)
        // the person's last message is older than 24 h: Meta lets a page answer only with the HUMAN_AGENT tag, and that tag
        // works only once the app's "Human Agent" feature passed App Review — until then the answer goes from Meta's own inbox
        const msg = approval
          ? 'עברו יותר מ-24 שעות מההודעה האחרונה של הלקוח. Meta מאפשרת לענות מהמערכת רק אחרי אישור "Human Agent" ב-App Review (עוד לא אושר) — בינתיים עונים מ-Meta Business Suite.'
          : window ? 'עברו יותר מ-24 שעות מההודעה האחרונה של הלקוח, ו-Meta לא מאפשרת לשלוח עכשיו. אפשר לענות מ-Meta Business Suite.'
          : (err.message ? `Meta: ${String(err.message).slice(0, 200)}` : 'השליחה נכשלה')
        return res.status(502).json({ error: msg, code: err.code || null, window: window || approval, approval })
      }
      const ts = new Date().toISOString()
      await storeSocialEvents([{ platform: t.platform, accountId: t.accountId, userId: t.userId, direction: 'out', mid: String(s.d.message_id), text, attachments: [], ts }], { quiet: true }).catch(() => {})
      await client.from('social_threads').update({ unread: 0 }).eq('id', id)
      return res.status(200).json({ ok: true, id: s.d.message_id, ts })
    }
    // POST social-react { id, mid, on } → Instagram's ❤️ on a person's message (Meta's API knows only "love"; Messenger has none)
    if (action === 'social-react') {
      const t = parseThreadId(String(req.body?.id || '')), mid = String(req.body?.mid || '').slice(0, 200)
      if (!t || !mid) return res.status(400).json({ error: 'id and mid required' })
      if (t.platform !== 'instagram') return res.status(400).json({ error: 'במסנג׳ר Meta לא מאפשרת לשלוח תגובת אימוג׳י דרך המערכת' })
      const tok = await socialPageToken('instagram', t.accountId)
      const r = await fetch(`https://graph.facebook.com/v20.0/me/messages?access_token=${tok}`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipient: { id: t.userId }, sender_action: req.body?.on === false ? 'unreact' : 'react', payload: { message_id: mid, ...(req.body?.on === false ? {} : { reaction: 'love' }) } }), signal: AbortSignal.timeout(12000) })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) return res.status(502).json({ error: d.error?.message ? `Meta: ${String(d.error.message).slice(0, 200)}` : 'התגובה לא נשלחה' })
      return res.status(200).json({ ok: true })
    }
    // POST social-wa-hide { phone, on } → a WhatsApp chat out of the inbox (the history stays; "מוסתרות" shows it, on:false brings it back)
    if (action === 'social-wa-hide') {
      const p = normalizePhone(req.body?.phone)
      if (!p) return res.status(400).json({ error: 'phone required' })
      const cur = (await Auto.getSetting('wa_hidden_chats').catch(() => ({ value: null }))).value || []
      const next = req.body?.on === false ? cur.filter(x => x !== p) : [...new Set([...cur, p])].slice(-500)
      await Auto.putSetting('wa_hidden_chats', next)
      return res.status(200).json({ ok: true, hidden: next })
    }
    // POST social-rename { id, name } → the person's name on a Messenger / Instagram thread (and on its CRM lead, when it has one)
    if (action === 'social-rename') {
      const id = String(req.body?.id || ''), name = String(req.body?.name || '').replace(/\s+/g, ' ').trim().slice(0, 80)
      if (!parseThreadId(id) || !name) return res.status(400).json({ error: 'id and name required' })
      const { data: th, error } = await client.from('social_threads').update({ name }).eq('id', id).select('lead_id').maybeSingle()
      if (error) return res.status(502).json({ error: error.message })
      if (th?.lead_id) {
        const { data: l } = await client.from('contacts').select('id,crm_data').eq('id', th.lead_id).maybeSingle()
        if (l) await client.from('contacts').update({ name, crm_data: { ...(l.crm_data || {}), name } }).eq('id', l.id)
      }
      return res.status(200).json({ ok: true, name, name_he: hebrewFullName(name) })
    }
    // POST social-delete { id } → the conversation out of the inbox for good (its messages with it; the lead, if any, stays)
    if (action === 'social-delete') {
      const id = String(req.body?.id || '')
      if (!parseThreadId(id)) return res.status(400).json({ error: 'bad id' })
      const { error } = await client.from('social_threads').delete().eq('id', id)
      if (error) return res.status(502).json({ error: error.message })
      return res.status(200).json({ ok: true })
    }
    // POST social-unread { id } → back to "unread" (the row is bold again, like WhatsApp's "mark as unread")
    if (action === 'social-unread') {
      const id = String(req.body?.id || '')
      if (!parseThreadId(id)) return res.status(400).json({ error: 'bad id' })
      await client.from('social_threads').update({ unread: 1 }).eq('id', id)
      return res.status(200).json({ ok: true })
    }
    if (action === 'social-to-lead') {
      const b = req.body || {}
      const { data: thread } = await client.from('social_threads').select('*').eq('id', String(b.id || '')).maybeSingle()
      if (!thread) return res.status(404).json({ error: 'השיחה לא נמצאה' })
      const body = leadBodyFromThread(thread, b)
      const r = manualLeadRow(body, await properHebrewName(body.name || ''))
      if (r.error) return res.status(400).json({ error: r.error })
      // the conversation's last messages go into the lead's first note, so the card shows what was said
      const { data: msgs } = await client.from('social_messages').select('direction,body,ts').eq('thread_id', thread.id).order('ts', { ascending: false }).limit(8)
      const said = (msgs || []).reverse().filter(m => m.body).map(m => `${m.direction === 'in' ? '←' : '→'} ${m.body}`).join('\n').slice(0, 1200)
      if (said) {
        const crm = r.row.crm_data
        crm.notes = [{ id: `n${Date.now().toString(36)}s`, text: `💬 מה נכתב ב${thread.platform === 'instagram' ? 'אינסטגרם' : 'מסנג׳ר'}:\n${said}`, ts: Date.now(), kind: 'note' }, ...(crm.notes || [])]
      }
      const ins = await client.from('contacts').insert(r.row).select('*').single()
      if (ins.error) return res.status(502).json({ error: ins.error.message })
      await client.from('social_threads').update({ lead_id: String(ins.data.id), ...(r.row.phone && !thread.phone ? { phone: r.row.phone } : {}) }).eq('id', thread.id)
      _leadPhones.at = 0
      return res.status(201).json({ ok: true, lead: ins.data })
    }
    // POST social-sync { cursor } → one step of importing every conversation of every inbox page (see syncSocialStep)
    if (action === 'social-sync') return res.status(200).json(await syncSocialStep((req.body || {}).cursor || {}))
    // POST wa-import (social-wa-import) { cursor } → one step of importing the WhatsApp line's history
    if (action === 'social-wa-import') return res.status(200).json(await waImportStep((req.body || {}).cursor || {}))
    // POST social-page { id, name, on } → a page in / out of the inbox; in = subscribed to messages (its other fields kept)
    if (action === 'social-page') {
      const b = req.body || {}
      const id = String(b.id || '')
      if (!/^\d{3,25}$/.test(id)) return res.status(400).json({ error: 'bad page id' })
      const list = await storedSocialPages(true)
      const cur = list.find(p => p.id === id)
      const next = cur ? list.map(p => (p.id === id ? { ...p, on: !!b.on, name: b.name || p.name } : p)) : [...list, { id, name: String(b.name || ''), on: !!b.on }]
      let fix = null
      if (b.on) {
        try {
          const tok = await getPageToken(id)
          const subs = await graphGet(`/${id}/subscribed_apps`, tok)
          const fields = [...new Set((subs.data || []).flatMap(a => a.subscribed_fields || []))]
          if (!fields.includes('messages')) {
            const want = [...new Set([...fields, 'messages', 'message_echoes', 'messaging_postbacks'])].join(',')
            const r = await fetch(`https://graph.facebook.com/v20.0/${id}/subscribed_apps?subscribed_fields=${want}&access_token=${tok}`, { method: 'POST', signal: AbortSignal.timeout(15000) })
            fix = r.ok ? 'subscribed' : cleanGraphErr(await r.text())
          }
        } catch (e) { fix = cleanGraphErr(e) }
      }
      await saveSocialPages(next)
      _igMap.at = 0
      return res.status(200).json({ ok: true, pages: next, fix })
    }
    if (action === 'social-status') {
      // what is connected and what is missing: the token's messaging scopes, every page the token reaches (in the inbox or
      // not), each inbox page's webhook fields (messages), its Instagram account; ?fix=1 subscribes the inbox pages to messages
      const out = { pages: [], instagram: [], scopes: [], missing: [], available: [] }
      try {
        const dbg = await graphGet(`/debug_token?input_token=${encodeURIComponent(META_PAGE_ACCESS_TOKEN)}`, META_PAGE_ACCESS_TOKEN)
        out.scopes = dbg.data?.scopes || []
        out.missing = SOCIAL_SCOPES.filter(s => !out.scopes.includes(s))
      } catch (e) { out.tokenError = cleanGraphErr(e) }
      // every page the System User was given (business.facebook.com → System users → Assign assets)
      try {
        const d = await graphGet('/me/accounts?fields=id,name,picture{url},instagram_business_account{id,username}&limit=100', META_PAGE_ACCESS_TOKEN)
        out.available = (d.data || []).map(p => ({ id: String(p.id), name: p.name || '', picture: p.picture?.data?.url || '', ig: p.instagram_business_account ? { id: String(p.instagram_business_account.id), username: p.instagram_business_account.username || '' } : null }))
      } catch (e) { out.availableError = cleanGraphErr(e) }
      const leadsPages = resolvePageIds({})
      _igMap.at = 0
      await igPageMap()
      out.instagram = _igMap.accounts
      const inbox = await socialPageIds()
      for (const pid of inbox) {
        const pc = { id: pid, leads: leadsPages.includes(pid) }
        try {
          const tok = await getPageToken(pid)
          pc.name = (await graphGet(`/${pid}?fields=name`, tok)).name
          const subs = await graphGet(`/${pid}/subscribed_apps`, tok)
          const fields = [...new Set((subs.data || []).flatMap(a => a.subscribed_fields || []))]
          pc.fields = fields
          pc.messages = fields.includes('messages')
          if (req.query.fix && !pc.messages) {
            const want = [...new Set([...fields, ...(pc.leads ? ['leadgen'] : []), 'messages', 'message_echoes', 'messaging_postbacks'])].join(',')
            const r = await fetch(`https://graph.facebook.com/v20.0/${pid}/subscribed_apps?subscribed_fields=${want}&access_token=${tok}`, { method: 'POST', signal: AbortSignal.timeout(15000) })
            pc.fix = r.ok ? 'subscribed' : cleanGraphErr(await r.text())
            if (r.ok) pc.messages = true
          }
        } catch (e) { pc.error = cleanGraphErr(e) }
        out.pages.push(pc)
      }
      // keep the names (and Instagram accounts) for the list's labels; the leads pages are saved as "on"
      const stored = await storedSocialPages(true)
      const known = new Map(stored.map(p => [p.id, p]))
      for (const pc of out.pages) {
        const ig = out.instagram.find(a => a.pageId === pc.id)
        known.set(pc.id, { ...(known.get(pc.id) || { on: true }), id: pc.id, name: pc.name || known.get(pc.id)?.name || '', ig: ig ? { id: ig.id, username: ig.username } : null })
      }
      for (const a of out.available) if (known.has(a.id)) known.set(a.id, { ...known.get(a.id), name: a.name || known.get(a.id).name })
      await saveSocialPages([...known.values()]).catch(() => {})
      out.available = out.available.map(a => ({ ...a, inbox: inbox.includes(a.id), leads: leadsPages.includes(a.id) }))
      if (client) { const { error } = await client.from('social_threads').select('id').limit(1); out.tablesMissing = !!(error && missingTables(error)) }
      out.ok = !out.missing.length && out.pages.length > 0 && out.pages.every(p => p.messages) && !out.tablesMissing
      return res.status(200).json(out)
    }
    return res.status(404).json({ error: 'unknown action' })
  } catch (e) {
    if (missingTables(e)) return res.status(200).json({ tablesMissing: true, threads: [] })
    return res.status(500).json({ error: cleanGraphErr(e) })
  }
}

// ── Projects (deals) the leads belong to (lib/projects.js) — the list lives in app_settings 'lead_projects' ──────────────
// GET → { projects } · POST { projects } → the cleaned list saved (the board sends the whole list; a project is never lost by a
// stale tab: the server merges by id, a missing id stays unless `removed` names it)
// The gallery's own folders (lib/gallery-folders.js): GET → { folders } · POST { ops: [...] } → the ops applied to the stored list.
// A photo no folder holds any more is deleted from Storage — only a gallery upload (property-media/gallery/…), and only when no
// template and no sent WhatsApp message still points at it.
async function handleGalleryFolders(req, res) {
  if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  res.setHeader('Cache-Control', 'no-store')
  const cur = cleanFolders((await Auto.getSetting('gallery_folders').catch(() => ({ value: null }))).value || [])
  if (req.method === 'GET') return res.status(200).json({ folders: cur })
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  const { folders, removed, errors } = applyFolderOps(cur, (req.body || {}).ops)
  try { await Auto.putSetting('gallery_folders', folders) } catch (e) { return res.status(502).json({ error: e.message }) }
  if (((req.body || {}).ops || []).some(o => o && ['add', 'create', 'rename'].includes(o.op))) runAssetsInBackground(req.headers.host, 0)   // new photos → Drive (lib/asset-kick.js)
  let deleted = 0
  const ours = removed.filter(u => galleryStoragePaths([u]).length)
  if (ours.length && SUPABASE_URL && SUPABASE_KEY) {
    try {
      const cfg = JSON.stringify(await Auto.loadConfig().catch(() => ({})) || {})
      const { data: used } = await sb().from('wa_messages').select('file_url').in('file_url', ours.slice(0, 200)).limit(400)
      const keep = new Set((used || []).map(r => r.file_url))
      const paths = galleryStoragePaths(ours.filter(u => !keep.has(u) && !cfg.includes(u)))
      if (paths.length) { const { data } = await sb().storage.from('property-media').remove(paths); deleted = (data || []).length }
    } catch (e) { console.warn('[gallery] storage cleanup failed:', e.message) }
  }
  return res.status(200).json({ folders, errors, deleted })
}

// The people a note or a task can tag with "@name" (lib/tag-people.js): GET → names and masked phones · POST { op: save | remove }.
// Reminders reach them through Auto.remindTasks(). The phones stay in app_settings, never in an answer or the code.
async function handleTagPeople(req, res) {
  if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  res.setHeader('Cache-Control', 'no-store')
  if (req.method === 'POST') {
    const cur = await Auto.getSetting('tag_people')
    if (cur.error || 'missing' in cur) return res.status(502).json({ error: 'אין חיבור למסד הנתונים, נסו שוב' })
    const r = applyPeopleOp(cur.value || [], req.body || {})
    if (r.error) return res.status(400).json({ error: r.error })
    try { await Auto.putSetting('tag_people', r.people) } catch (e) { return res.status(502).json({ error: e.message }) }
    const all = mergePeople(r.people, (await Auto.getSetting('admin_users')).value || [])
    return res.status(200).json({ people: publicPeople(all), person: r.person ? publicPeople([r.person])[0] : null })
  }
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })
  try { return res.status(200).json({ people: publicPeople(await Auto.tagPeople()) }) } catch { return res.status(502).json({ error: 'אין חיבור למסד הנתונים, נסו שוב' }) }
}

async function handleProjects(req, res) {
  if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  res.setHeader('Cache-Control', 'no-store')
  const cur = cleanProjects((await Auto.getSetting('lead_projects').catch(() => ({ value: null }))).value || [])
  // campaign names already made into projects automatically (lib/projects.js autoProjects) — a project deleted later never returns
  const autoDone = (await Auto.getSetting('lead_projects_auto').catch(() => ({ value: null }))).value || []
  if (req.method === 'GET') return res.status(200).json({ projects: cur, autoDone })
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  const b = req.body || {}
  const removed = new Set((Array.isArray(b.removed) ? b.removed : []).map(String))
  const incoming = cleanProjects(b.projects)
  const byId = new Map(cur.filter(p => !removed.has(p.id)).map(p => [p.id, p]))
  for (const p of incoming) if (!removed.has(p.id)) byId.set(p.id, p)
  const next = cleanProjects([...incoming.filter(p => byId.has(p.id)), ...[...byId.values()].filter(p => !incoming.some(x => x.id === p.id))])
  try { await Auto.putSetting('lead_projects', next) } catch (e) { return res.status(502).json({ error: e.message }) }
  // a project deleted in the CRM takes its templates out of the chats (a merge keeps them); one made again brings them back
  const names = l => l.map(p => p.name), goneNames = b.merge ? [] : names(cur.filter(p => removed.has(p.id) && !next.some(n => sameProject(n.name, p.name)))), madeNames = names(next.filter(p => !cur.some(c => c.id === p.id)))
  if (goneNames.length || madeNames.length) {
    try {
      const { cfg, storage } = await Auto.loadConfig({ fresh: true })
      let c = cfg
      for (const n of goneNames) c = setProjectOut(c, n, true)
      for (const n of madeNames) if (projectOut(c, n) === 'hidden') c = setProjectOut(c, n, false)
      if (c !== cfg && storage === 'ok') await Auto.saveConfig(c)
    } catch (e) { console.warn('[projects] templates', e.message) }
  }
  if (SUPABASE_URL && SUPABASE_KEY) waitUntil(syncPropTemplates())
  // a merge: the leads put by hand in a merged-away project move to the one that stays (the board follows on the change bus)
  let moved = 0
  const mg = b.merge && typeof b.merge === 'object' ? b.merge : null
  if (mg && /^p_[a-z0-9]{3,20}$/.test(String(mg.into || '')) && Array.isArray(mg.from) && SUPABASE_URL && SUPABASE_KEY) {
    const into = next.find(p => p.id === mg.into)
    const from = mg.from.map(String).filter(id => /^p_[a-z0-9]{3,20}$/.test(id) && id !== mg.into).slice(0, 20)
    if (into && from.length) {
      const { data: rows } = await sb().from('contacts').select('id,crm_data').in('crm_data->>projectId', from).limit(2000)
      for (const r of rows || []) {
        const { error } = await sb().from('contacts').update({ crm_data: { ...(r.crm_data || {}), projectId: into.id, projectName: into.name } }).eq('id', r.id)
        if (!error) moved++
      }
      // the kept project's leads carry its (maybe new) name too
      const { data: own } = await sb().from('contacts').select('id,crm_data').eq('crm_data->>projectId', into.id).neq('crm_data->>projectName', into.name).limit(2000)
      for (const r of own || []) await sb().from('contacts').update({ crm_data: { ...(r.crm_data || {}), projectName: into.name } }).eq('id', r.id)
    }
  }
  let auto = autoDone
  if (Array.isArray(b.autoDone) && b.autoDone.length) {
    auto = [...new Set([...autoDone, ...b.autoDone.map(x => String(x || '').trim().slice(0, 80)).filter(Boolean)])].slice(-300)
    await Auto.putSetting('lead_projects_auto', auto).catch(() => {})
  }
  return res.status(200).json({ ok: true, projects: next, autoDone: auto, moved })
}

// The Lead Center's campaign names (lib/campaign-groups.js): merge / rename / archive Meta campaigns, the office's way.
// GET → { cfg }; POST { ops } → applied to the stored config (each op is safe to repeat), → { ok, cfg }.
async function handleCampaignNames(req, res) {
  if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  res.setHeader('Cache-Control', 'no-store')
  const cur = cleanCampaignCfg((await Auto.getSetting('lead_campaign_names').catch(() => ({ value: null }))).value)
  if (req.method === 'GET') return res.status(200).json({ cfg: cur })
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  const ops = Array.isArray(req.body?.ops) ? req.body.ops : []
  if (!ops.length) return res.status(400).json({ error: 'no ops' })
  const next = applyCampaignOps(cur, ops)
  try { await Auto.putSetting('lead_campaign_names', next) } catch (e) { return res.status(502).json({ error: e.message }) }
  return res.status(200).json({ ok: true, cfg: next })
}

// ── Green API instance settings: the journals that keep the lead's replies ──────────────────────────────────────────
const JOURNAL_FLAGS = ['incomingWebhook', 'outgoingWebhook', 'outgoingMessageWebhook', 'outgoingAPIMessageWebhook']
async function readGreenSettings() {
  const r = await greenFetch(greenUrl('getSettings'), { signal: AbortSignal.timeout(10000) })
  if (!r.ok) throw new Error(`getSettings ${r.status}`)
  return r.json()
}
async function greenSettingsReport({ count = false } = {}) {
  const st = await readGreenSettings()
  const flags = Object.fromEntries(JOURNAL_FLAGS.map(k => [k, st[k] === 'yes']))
  const out = { ok: true, ...flags, stateWebhook: st.stateWebhook === 'yes', hasWebhookUrl: !!st.webhookUrl, webhookOurs: String(st.webhookUrl || '').startsWith(GREEN_HOOK_URL), incomingOff: !flags.incomingWebhook }
  if (count) {
    const [ri, ro] = await Promise.all([
      greenFetch(`${greenUrl('lastIncomingMessages')}?minutes=1440`, { signal: AbortSignal.timeout(20000) }),
      greenFetch(`${greenUrl('lastOutgoingMessages')}?minutes=1440`, { signal: AbortSignal.timeout(20000) }),
    ])
    const n = async r => (r.ok ? ((await r.json().catch(() => [])) || []).length : null)
    out.last24h = { incoming: await n(ri), outgoing: await n(ro) }
  }
  return out
}
async function fixGreenSettings() {
  const body = Object.fromEntries(JOURNAL_FLAGS.map(k => [k, 'yes']))
  // and the deliveries to us, signed with the database's key (only when the key exists — the migration makes it)
  const hookKey = await getGreenHookKey(true)
  if (hookKey) Object.assign(body, { webhookUrl: GREEN_HOOK_URL, webhookUrlToken: hookKey, stateWebhook: 'yes' })
  const r = await greenFetch(greenUrl('setSettings'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) })
  if (!r.ok) return { ok: false, error: `setSettings ${r.status}: ${(await r.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 160)}` }
  settingsCache.at = 0
  return { ok: true, hooked: !!hookKey }
}
// chat-status asks at most every 10 minutes and turns the incoming journal back on by itself when it finds it off (a plan
// change reset it once — the chats then showed only our side)
const settingsCache = { at: 0, value: null, fixedAt: 0 }
async function greenSettingsCheck() {
  if (Date.now() - settingsCache.at < 10 * 60e3 && settingsCache.value) return settingsCache.value
  let v = await greenSettingsReport()
  if ((v.incomingOff || !v.webhookOurs) && Date.now() - settingsCache.fixedAt > 60 * 60e3) {
    settingsCache.fixedAt = Date.now()
    const elsewhere = v.hasWebhookUrl && !v.webhookOurs          // another system had pointed the line's webhook at itself
    const fx = await fixGreenSettings().catch(e => ({ ok: false, error: e.message }))
    v = fx.ok ? { ...v, ...Object.fromEntries(JOURNAL_FLAGS.map(k => [k, true])), incomingOff: false, ...(fx.hooked ? { hasWebhookUrl: true, webhookOurs: true } : {}), autoFixed: true, wasElsewhere: !!(elsewhere && fx.hooked) } : { ...v, fixError: fx.error || 'setSettings failed' }
  }
  settingsCache.at = Date.now(); settingsCache.value = v
  return v
}

// Extra recipients per campaign (lib/lead-email-routes.js, app_settings.lead_email_routes), with the office's own name for the
// campaign (lead_campaign_names) — read at most once a minute per instance
let emailRoutesCache = { at: 0, routes: [], names: null }
async function leadEmailExtras({ campaign, form }, exclude) {
  if (Date.now() - emailRoutesCache.at > 60e3) {
    const [r, n] = await Promise.all([
      Auto.getSetting('lead_email_routes').catch(() => ({ value: null })),
      Auto.getSetting('lead_campaign_names').catch(() => ({ value: null })),
    ])
    emailRoutesCache = { at: Date.now(), routes: cleanEmailRoutes(r?.value), names: cleanCampaignCfg(n?.value) }
  }
  const label = campaignLabel(campaign || form || '', emailRoutesCache.names, shortCampaign) || ''
  return routeRecipients(emailRoutesCache.routes, { campaign, form, label }, exclude)
}

async function sendMetaLeadEmail({ name, phone, email, campaign, form, message, ts, fields, test = false, only = null, resend = false, sample = false }) {
  const user = process.env.GMAIL_USER
  const pass = process.env.GMAIL_APP_PASSWORD
  const office = process.env.ADMIN_NOTIFY_EMAIL || user
  const extra = only || await leadEmailExtras({ campaign, form }, [office, user]).catch(() => [])
  const to   = only ? only.join(', ') : office
  if (!user || !pass) {
    console.warn('[meta-lead-email] skipped — GMAIL_USER / GMAIL_APP_PASSWORD missing on Vercel')
    return
  }
  try {
    // Dynamic import keeps a potential nodemailer bundling issue from crashing the module
    const { default: nodemailer } = await import('nodemailer')
    // Explicit smtp.gmail.com:465 + secure — service:'gmail' can fail on Vercel
    // cold-starts. App-password spaces are stripped (Google shows them with spaces).
    const transporter = nodemailer.createTransport({
      host:   'smtp.gmail.com',
      port:   465,
      secure: true,
      auth:   { user, pass: pass.replace(/\s+/g, '') },
    })
    const timestamp = ts || new Date().toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    const info = await transporter.sendMail({
      from:    `"אפיק הנחל CRM" <${user}>`,
      to,
      // the campaign's extra recipients get the same email as Bcc (they never see each other or the office's address)
      ...(!only && extra.length ? { bcc: extra.join(', ') } : {}),
      subject: `${sample ? '[דוגמה לעיצוב] ' : test ? '[בדיקה] ' : resend ? '[שליחה חוזרת] ' : ''}🔔 ליד חדש ממטא: ${name || phone || 'אנונימי'}${shortCampaign(campaign || '') ? ` · ${shortCampaign(campaign || '')}` : ''}`,
      // what they asked about (the campaign's short name) and every answer they left in the form
      html:    buildLeadEmailHtml({ name, phone, email, campaign, message, ts: timestamp, badge: 'ליד חדש ממטא', openUrl: 'https://www.afikhanahal.co.il/admin-panel/meta',
        interest: shortCampaign(campaign || '') || '', answers: metaFormAnswers(fields || [], 'he').filter(x => !message || x.a !== message) }),
    })
    console.log(`[meta-lead-email] ✓ sent (${only ? only.length + ' test' : 'office' + (extra.length ? ` + ${extra.length} by campaign` : '')}), messageId: ${info.messageId}`)
    return { ok: true, extra: only ? only.length : extra.length }
  } catch (e) {
    console.error(`[meta-lead-email] failed: ${e.message}`)
    return { ok: false, error: e.message }
  }
}

// GET → { routes } (the addresses masked for nothing: admin only) · POST { routes } → saved · POST { test: routeId } → a sample lead email
// to that route's addresses only, marked "[בדיקה]"
async function handleLeadEmailRoutes(req, res) {
  if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  res.setHeader('Cache-Control', 'no-store')
  const cur = cleanEmailRoutes((await Auto.getSetting('lead_email_routes').catch(() => ({ value: null }))).value)
  if (req.method === 'GET') return res.status(200).json({ routes: cur, mail: !!(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) })
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  const b = req.body || {}
  if (b.test) {
    const r = cur.find(x => x.id === String(b.test))
    if (!r) return res.status(404).json({ error: 'route not found' })
    const out = await sendMetaLeadEmail({ name: 'ליד לדוגמה (בדיקה)', phone: '050-000-0000', campaign: r.match, test: true, only: r.to,
      message: 'זו הודעת בדיקה: כך ייראה כל ליד חדש מהקמפיין הזה.' })
    return res.status(out?.ok ? 200 : 502).json({ ok: !!out?.ok, sent: r.to.map(maskEmail), error: out?.error })
  }
  const next = cleanEmailRoutes(b.routes)
  try { await Auto.putSetting('lead_email_routes', next) } catch (e) { return res.status(502).json({ error: e.message }) }
  emailRoutesCache.at = 0
  return res.status(200).json({ ok: true, routes: next })
}

// ── helpers ──────────────────────────────────────────────────────────────────

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization')
}

// one client per instance (it used to be made again for every call: ~1–3 ms of CPU and a fresh auth helper each time)
let sbClient = null
function sb() {
  return sbClient || (sbClient = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } }))
}

// The asset library (admin "מדיה וגיבוי בענן", src/AssetLibraryTab.jsx; rules in lib/asset-sync.js, wiring in lib/asset-server.js):
//   GET assets → every property / intake asset with its files, their Google Drive status and a download URL each
//   POST assets-sync { only, retryFailed } → one budgeted copy run into Drive (the screen repeats it until `done`)
// Connecting Drive is the documents module's own connection (docs-drive-connect): one Drive, one consent, `drive.file` only.
// one background run at a time (a lock row in app_settings, 75 s), then the next hop while it makes progress
function runAssetsInBackground(host, hop = 0) {
  if (!SUPABASE_URL || !SUPABASE_KEY) return
  waitUntil((async () => {
    const lock = (await Auto.getSetting('asset_sync_lock').catch(() => ({ value: null }))).value
    if (lock && Date.now() - Number(lock.at || 0) < 75000 && lock.hop !== hop - 1) return   // another run is on it
    await Auto.putSetting('asset_sync_lock', { at: Date.now(), hop }).catch(() => {})
    // 28 s of starting new files: a video already on its way may take ~20 s more, and the function stops at 60 s — a run cut off
    // there never called the next one (2026-12-06: the chain stalled at 108 of 131)
    const r = await Assets.runSync(sb(), { budgetMs: 28000 }).catch(e => ({ ok: false, error: e.message }))
    await Auto.putSetting('asset_sync_lock', { at: 0, hop }).catch(() => {})
    if (nextHop(r, hop)) await kickAssetSync(host, hop + 1)
  })())
}
// The office line's WhatsApp Business catalog ← the site's properties (lib/wa-catalog.js rules, lib/wa-catalog-server.js engine):
//   GET wa-catalog → every property with its catalog state · POST wa-catalog { op: sync | add (ids) | remove (ids) | settings }
//   POST wa-catalog-kick (internal) → a background run right after a property was saved
const catalogDeps = () => ({ client: sb(), properties: () => propStore().list({}).then(l => l || []), notify: Catalog.notifyOffice })
// the ready answers of every property in the chats (lib/property-templates-server.js); list() = null when the read failed
const syncPropTemplates = opts => syncPropertyTemplates({ client: sb(), properties: () => propStore().list({}) }, opts).catch(e => ({ ok: false, error: e.message }))
function runCatalogInBackground(opts = {}) {
  if (!SUPABASE_URL || !SUPABASE_KEY) return
  waitUntil(syncPropTemplates())
  waitUntil(Catalog.syncCatalog(catalogDeps(), { budgetMs: 20000, max: 3, ...opts }).catch(e => ({ ok: false, error: e.message })))
}
async function handleCatalog(req, res, action) {
  if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  res.setHeader('Cache-Control', 'no-store')
  if (!SUPABASE_URL || !SUPABASE_KEY) return res.status(503).json({ error: 'Supabase לא מוגדר' })
  try {
    if (action === 'wa-catalog-kick' && req.method === 'POST') { runCatalogInBackground(); return res.status(202).json({ ok: true, queued: true }) }
    if (action !== 'wa-catalog') return res.status(404).json({ error: 'not found' })
    if (req.method === 'GET' && req.query?.pack) {
      const v = await Catalog.packView(catalogDeps(), String(req.query.pack).replace(/\D/g, '').slice(0, 20))
      return v ? res.status(200).json(v) : res.status(404).json({ error: 'הנכס לא נמצא' })
    }
    if (req.method === 'GET') return res.status(200).json(await Catalog.catalogView(catalogDeps()))
    if (req.method !== 'POST') return res.status(405).json({ error: 'method' })
    const b = req.body || {}
    const ids = v => (Array.isArray(v) ? v : [v]).map(x => String(x || '')).filter(x => /^\d{1,20}$/.test(x)).slice(0, 40)
    if (b.op === 'status') {   // a property as a WhatsApp status (main admin / office manager / editor — roleGate decides)
      const id = ids(b.ids)[0]
      if (!id) return res.status(400).json({ error: 'חסר נכס' })
      const r = await Catalog.postStatus(catalogDeps(), id, { caption: typeof b.caption === 'string' ? b.caption : '', test: !!b.test })
      return res.status(r.ok ? 200 : r.code === 'limit' ? 429 : 502).json({ ...r, view: await Catalog.packView(catalogDeps(), id) })
    }
    if (b.op === 'settings') { await Catalog.putSettings({ ...(await Catalog.getSettings()), ...(b.settings || {}) }); return res.status(200).json(await Catalog.catalogView(catalogDeps())) }
    const add = b.op === 'add' ? ids(b.ids) : [], remove = b.op === 'remove' ? ids(b.ids) : []
    const r = await Catalog.syncCatalog(catalogDeps(), { budgetMs: 40000, max: Math.max(3, add.length + remove.length), add, remove })
    return res.status(200).json({ ...r, view: await Catalog.catalogView(catalogDeps()) })
  } catch (e) { return res.status(500).json({ error: e.message }) }
}
async function handleAssets(req, res, action) {
  if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  res.setHeader('Cache-Control', 'no-store')
  if (!SUPABASE_URL || !SUPABASE_KEY) return res.status(503).json({ error: 'Supabase לא מוגדר' })
  try {
    if (action === 'assets' && req.method === 'GET') return res.status(200).json(await Assets.assetsView(sb()))
    // the background backup (lib/asset-kick.js): answers at once, copies ≤ 45 s, calls itself again while files are left
    if (action === 'assets-kick' && req.method === 'POST') { const hop = Number(req.query?.hop) || 0; runAssetsInBackground(req.headers.host, hop); return res.status(202).json({ ok: true, queued: true, hop }) }
    if (action === 'assets-sync' && req.method === 'POST') {
      const b = req.body || {}
      const r = await Assets.runSync(sb(), { budgetMs: 42000, only: typeof b.only === 'string' ? b.only.slice(0, 60) : '', retryFailed: !!b.retryFailed })
      if (r.skipped === 'not-connected') return res.status(409).json({ error: 'Google Drive לא מחובר. חברו אותו כאן (כפתור "חיבור Google Drive").', code: 'not-connected' })
      return res.status(200).json(r)
    }
    // photo categories: by hand (assets-tags) or by Claude (assets-classify) — lib/asset-sync.js PHOTO_CATS
    if (action === 'assets-tags' && req.method === 'POST') { const b = req.body || {}; return res.status(200).json({ ok: true, tags: await Assets.setTags(String(b.key || ''), b.tags || {}) }) }
    if (action === 'assets-classify' && req.method === 'POST') {
      const b = req.body || {}
      const r = await Assets.classifyAsset(sb(), String(b.key || ''), { all: !!b.all })
      if (r.error) return res.status(r.error === 'not found' ? 404 : 502).json({ ok: false, error: r.code === 'no_key' ? 'מיון אוטומטי צריך את ANTHROPIC_API_KEY ב-Vercel' : r.error })
      return res.status(200).json({ ok: true, ...r })
    }
    // a live check of the Drive connection: the account answers and the Afik HaNahal folder is there (made if missing)
    if (action === 'assets-drive-test' && req.method === 'POST') return res.status(200).json(await Drive.test())
    return res.status(404).json({ error: 'unknown action' })
  } catch (e) { return res.status(500).json({ error: e.message }) }
}

// ── Marketing & Distribution Center (lib/marketing.js rules, lib/marketing-server.js state + AI; src/MarketingCenter.jsx) ──────
//  GET mkt-state?id= · GET mkt-accounts · POST mkt-generate { id, platform, settings?, fresh? } · POST mkt-autogen { id }
//  POST mkt-save { id, platform, patch: { content?, media?, variant?, status?, restore? } } · POST mkt-settings { id, settings }
//  POST mkt-publish { id, platform, variant, media, text, to? } (fb_page / instagram through the Graph API, whatsapp through Green)
//  POST mkt-mark { id, platform, url, text } (a manual platform the office published by hand) · POST mkt-log { id, platform, action, status, text }
// Nothing is published unless the office presses the button; a refusal is recorded as "failed" with the platform's own reason.
const PUBLISH_SCOPES = { fb_page: ['pages_manage_posts', 'pages_read_engagement'], instagram: ['instagram_basic', 'instagram_content_publish'] }
async function graphPost(path, token, params) {
  const r = await fetch(`https://graph.facebook.com/v20.0${path}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ ...params, access_token: token }), signal: AbortSignal.timeout(40000) })
  const d = await r.json().catch(() => ({}))
  if (!r.ok || d.error) throw Object.assign(new Error(d.error?.message || `Graph ${path} → HTTP ${r.status}`), { metaCode: d.error?.code })
  return d
}
let _mktAcc = { at: 0, v: null }
async function marketingAccounts(fresh = false) {
  if (!fresh && _mktAcc.v && Date.now() - _mktAcc.at < 5 * 60e3) return _mktAcc.v
  const out = { meta: { token: !!META_PAGE_ACCESS_TOKEN, scopes: [], pages: [], instagram: [] }, whatsapp: { configured: Auto.greenConfigured() }, ai: !!process.env.ANTHROPIC_API_KEY,
    gbp: { connected: false, api: false }, yad2: { api: false }, marketplace: { api: false }, site: { ok: true } }
  if (META_PAGE_ACCESS_TOKEN) {
    try { const d = await graphGet(`/debug_token?input_token=${encodeURIComponent(META_PAGE_ACCESS_TOKEN)}`, META_PAGE_ACCESS_TOKEN); out.meta.scopes = d.data?.scopes || []; out.meta.valid = d.data?.is_valid !== false } catch (e) { out.meta.error = cleanGraphErr(e) }
    try {
      const ids = await socialPageIds()
      for (const pid of ids.slice(0, 6)) { try { const tok = await getPageToken(pid); const d = await graphGet(`/${pid}?fields=name,instagram_business_account{id,username}`, tok); out.meta.pages.push({ id: pid, name: d.name || '', ig: d.instagram_business_account ? { id: d.instagram_business_account.id, username: d.instagram_business_account.username || '' } : null }) } catch (e) { out.meta.pages.push({ id: pid, error: cleanGraphErr(e) }) } }
    } catch {}
    out.meta.instagram = out.meta.pages.filter(p => p.ig).map(p => ({ ...p.ig, pageId: p.id, pageName: p.name }))
  }
  const has = list => list.every(sc => out.meta.scopes.includes(sc))
  out.meta.missing = { fb_page: PUBLISH_SCOPES.fb_page.filter(sc => !out.meta.scopes.includes(sc)), instagram: PUBLISH_SCOPES.instagram.filter(sc => !out.meta.scopes.includes(sc)) }
  out.canPublish = {
    fb_page: !!(out.meta.valid !== false && out.meta.pages.some(p => !p.error) && has(PUBLISH_SCOPES.fb_page)),
    instagram: !!(out.meta.instagram.length && has(PUBLISH_SCOPES.instagram)),
    whatsapp: !!out.whatsapp.configured, site: true, fb_market: false, yad2: false, gbp: false,
  }
  _mktAcc = { at: Date.now(), v: out }
  return out
}
// ── Afik Publishing Agent (lib/publish-agent.js rules · lib/publish-agent-server.js engine) — the platform connectors ───────────
// Each connector: find (an earlier identical post on the platform → never twice), publish (test = nothing public: an unpublished page
// post / an Instagram container that is never published / no change on the site / a WhatsApp to the office line), verify (read the
// result back from the platform), cleanup (a test post is deleted). `did` = the actions really done, for the activity log.
const SITE_URL = 'https://www.afikhanahal.co.il'
let _propStore = null
const propStore = () => (_propStore ||= createPropStore({ supaUrl: SUPABASE_URL, supaKey: SUPABASE_KEY, timeoutMs: 8000 }))
async function agentAccounts() {
  const acc = await marketingAccounts()
  const st = await Agent.getSettings(sb()).catch(() => ({}))
  const page = acc.meta.pages.find(p => p.id === st.fbPageId && !p.error) || acc.meta.pages.find(p => !p.error && p.ig) || acc.meta.pages.find(p => !p.error)
  const ig = acc.meta.instagram.find(i => i.id === st.igId) || acc.meta.instagram[0]
  return {
    site: { ok: true, name: 'אתר אפיק הנחל', method: 'direct' },
    fb_page: { ok: !!acc.canPublish.fb_page, name: page?.name || '', id: page?.id || '', reason: acc.canPublish.fb_page ? '' : `חסרה הרשאה: ${acc.meta.missing.fb_page.join(', ') || 'אין עמוד מחובר'}`, method: 'direct' },
    instagram: { ok: !!acc.canPublish.instagram && !!ig, name: ig ? `@${ig.username}` : '', id: ig?.id || '', pageId: ig?.pageId || '', reason: acc.canPublish.instagram ? '' : `חסרה הרשאה: ${acc.meta.missing.instagram.join(', ') || 'אין חשבון אינסטגרם עסקי'}`, method: 'direct' },
    whatsapp: { ok: !!acc.whatsapp.configured, name: 'הקו של המשרד (Green API)', reason: acc.whatsapp.configured ? '' : 'Green API לא מוגדר', method: 'direct' },
    fb_market: { ok: null, name: 'פרסום ידני מודרך', method: 'manual' },
    yad2: { ok: null, name: 'פרסום ידני מודרך', method: 'manual' },
    gbp: { ok: null, name: 'פרסום ידני מודרך', method: 'manual' },
  }
}
async function graphDelete(path, token) { const r = await fetch(`https://graph.facebook.com/v20.0${path}?access_token=${encodeURIComponent(token)}`, { method: 'DELETE', signal: AbortSignal.timeout(20000) }); const d = await r.json().catch(() => ({})); if (!r.ok || d.error) throw new Error(d.error?.message || `HTTP ${r.status}`); return d }
/** the agent's connectors, with the page and Instagram behind the same guard (a test publishes nothing, so it isn't held) */
function agentDeps() {
  const d = agentDepsRaw()
  for (const p of ['fb_page', 'instagram']) {
    const raw = d.connectors[p].publish
    d.connectors[p].publish = async a => {
      const acc = (await agentAccounts())[p]
      if (a.test || !acc.ok || (p === 'instagram' && !a.media?.length)) return raw(a)
      const r = await Guard.guarded(sb(), { account: `${p === 'fb_page' ? 'fb' : 'ig'}:${acc.id}`, name: acc.name, platform: p, pid: a.propertyId, by: a.job?.by || 'agent' }, async () => { const x = await raw(a); return { ...x, ok: !x.error } }, { onHalt: guardHalted })
      return r.ok ? r : { ...r, error: r.error || 'הפרסום נכשל', fix: r.fix || (r.code === 'halted' ? 'במסך "מודעות ופרסום" מנהל בודק ומאשר להמשיך' : '') }
    }
  }
  return d
}
function agentDepsRaw() {
  const acc = () => agentAccounts()
  return {
    state: pid => Mkt.state(sb(), pid),
    generate: (pid, platform) => Mkt.generate(sb(), pid, platform),
    setPriceMode: async (pid, v) => { const st = await Mkt.state(sb(), pid); await Mkt.saveSettings(sb(), pid, { ...(st.settings || {}), showPrice: v }) },
    record: recordPublish,
    accounts: acc,
    reachable: async u => { const r = await fetch(u, { method: 'HEAD', signal: AbortSignal.timeout(7000) }).catch(() => null); if (r?.ok) return true; const g = await fetch(u, { headers: { Range: 'bytes=0-0' }, signal: AbortSignal.timeout(7000) }).catch(() => null); return !!(g && (g.ok || g.status === 206)) },
    checkUrl: async u => { const r = await fetch(u, { redirect: 'follow', signal: AbortSignal.timeout(8000) }).catch(() => null); return { ok: !!r?.ok } },
    connectors: {
      site: {
        async publish({ test, propertyId, siteApplyText, showPrice }) {
          const p = await propStore().one(propertyId)
          if (!p) return { error: 'הנכס לא נמצא בטבלת הנכסים' }
          const did = []
          const sitePrice = Number(p.price) >= 100 ? Number(p.price) : 0
          const kept = await Mkt.storedPrice(sb(), propertyId).catch(() => 0)
          if (test) return { id: String(p.id), url: `${SITE_URL}/p/${p.id}`, did: ['בדיקה: לא שיניתי דבר באתר, רק אבדוק את העמוד', showPrice === 'hide' && sitePrice ? 'בפרסום אמיתי המחיר יוסתר באתר ויופיע "מחיר בפנייה"' : showPrice === 'show' && !sitePrice && kept ? 'בפרסום אמיתי המחיר יחזור להופיע באתר' : ''].filter(Boolean) }
          let next = p
          if (p.published === false) { next = { ...next, published: true }; did.push('הפכתי את הנכס לגלוי באתר') }
          // with the price or without it: the price itself is kept privately (mkt:<id>:price), the site shows "מחיר בפנייה"
          if (showPrice === 'hide' && sitePrice) { await Mkt.storeRealPrice(sb(), propertyId, sitePrice); next = { ...next, price: 0, priceDisplay: 'מחיר בפנייה' }; did.push('הסתרתי את המחיר באתר — יופיע "מחיר בפנייה" (המחיר נשמר במערכת)') }
          if (showPrice === 'show' && !sitePrice && kept) { next = { ...next, price: kept, priceDisplay: '' }; did.push(`החזרתי את המחיר לאתר (₪${Number(kept).toLocaleString('he-IL')})`) }
          if (siteApplyText) {
            const st = await Mkt.state(sb(), propertyId).catch(() => null)
            const c = st?.docs?.site?.content
            if (c?.description && c.description !== p.description) { next = { ...next, description: c.description }; did.push('עדכנתי את התיאור בעמוד הנכס לתיאור מהמרכז') }
          }
          if (next !== p) {
            await propStore().upsert({ ...next, updatedAt: new Date().toISOString() })
            waitUntil(propertiesChanged({ renderUrl: process.env.RENDER_URL || 'https://afik-hanahal-server.onrender.com', supaUrl: SUPABASE_URL, supaKey: SUPABASE_KEY }).catch(() => null))
            did.push('ביקשתי לרענן את עמודי הנכסים באתר')
          } else did.push('הנכס כבר מפורסם באתר — לא שיניתי בו דבר')
          return { id: String(p.id), url: `${SITE_URL}/p/${p.id}`, did }
        },
        async verify({ propertyId, test, showPrice }) {
          const p = await propStore().one(propertyId)
          const checks = [{ he: test ? `הנכס ${p?.published === false ? 'מוסתר' : 'גלוי'} באתר (בבדיקה לא משנים)` : 'הנכס מסומן כגלוי במערכת האתר', ok: test ? !!p : !!p && p.published !== false }]
          const sitePrice = Number(p?.price) >= 100 ? Number(p.price) : 0
          if (!test && showPrice === 'hide') checks.push({ he: 'באתר: בלי מחיר ("מחיר בפנייה")', ok: !sitePrice })
          if (!test && showPrice === 'show') checks.push({ he: sitePrice ? `באתר: עם המחיר (₪${sitePrice.toLocaleString('he-IL')})` : 'באתר: עם המחיר', ok: !!sitePrice })
          const r = await fetch(`${SITE_URL}/p/${propertyId}`, { headers: { 'User-Agent': 'facebookexternalhit/1.1' }, signal: AbortSignal.timeout(12000) }).catch(() => null)
          const html = r?.ok ? await r.text().catch(() => '') : ''
          checks.push({ he: `עמוד הנכס עונה (${r?.status || 'אין תשובה'})`, ok: !!r?.ok })
          const words = String(p?.title || '').split(/[\s,·-]+/).filter(w => w.length > 2).slice(0, 3)
          if (html) checks.push({ he: 'כותרת הנכס מופיעה בעמוד', ok: words.length > 0 && words.every(w => html.includes(w)) })
          // the page itself may still be the last deploy's static copy for a while (the site rebuilds by itself) — said, not failed
          if (html && !test && sitePrice && showPrice === 'show') { const f = sitePrice.toLocaleString('en-US'); checks.push({ he: html.includes(f) ? 'המחיר מופיע בעמוד הנכס' : 'עמוד הנכס עוד בלי המחיר — יתעדכן בבנייה הבאה של האתר', ok: html.includes(f), soft: true }) }
          if (html && !test && showPrice === 'hide') { const kept = await Mkt.storedPrice(sb(), propertyId).catch(() => 0); const f = kept ? Number(kept).toLocaleString('en-US') : ''; if (f) checks.push({ he: html.includes(f) ? 'עמוד הנכס עוד מציג את המחיר — יתעדכן בבנייה הבאה של האתר' : 'המחיר לא מופיע בעמוד הנכס', ok: !html.includes(f), soft: true }) }
          return { ok: checks.every(c => c.ok || c.soft), checks, url: `${SITE_URL}/p/${propertyId}` }
        },
      },
      fb_page: {
        async find({ text }) {
          const a = (await acc()).fb_page; if (!a.id) return null
          const tok = await getPageToken(a.id)
          const d = await graphGet(`/${a.id}/posts?fields=id,message,permalink_url&limit=25`, tok)
          const hit = (d.data || []).find(x => samePost(x.message, text))
          return hit ? { id: hit.id, url: hit.permalink_url || `https://www.facebook.com/${hit.id}`, account: a.name } : null
        },
        async publish({ text, media, test }) {
          const a = (await acc()).fb_page
          if (!a.ok) return { error: a.reason, fix: 'במסך "חיבורים" רואים מה חסר' }
          const tok = await getPageToken(a.id)
          const did = [`נכנסתי לעמוד "${a.name}" דרך ה-API של Meta`]
          const ids = []
          try {
            for (const u of media) ids.push((await graphPost(`/${a.id}/photos`, tok, { url: u, published: 'false', ...(test ? { temporary: 'true' } : {}) })).id)
            if (ids.length) did.push(`העליתי ${ids.length} תמונות`)
            const post = await graphPost(`/${a.id}/feed`, tok, { message: text, ...(ids.length ? { attached_media: JSON.stringify(ids.map(x => ({ media_fbid: x }))) } : {}), ...(test ? { published: 'false', unpublished_content_type: 'DRAFT' } : {}) })
            did.push(test ? 'יצרתי פוסט בדיקה לא מפורסם (לא נראה בעמוד)' : 'הזנתי את הטקסט ופרסמתי את הפוסט')
            return { id: post.id, url: `https://www.facebook.com/${post.id}`, account: a.name, did }
          } catch (e) { return { error: cleanGraphErr(e), did, metaCode: e.metaCode, unknown: Guard.isUnknown(e) } }
        },
        async verify({ id, text, media, test }) {
          const a = (await acc()).fb_page
          const tok = await getPageToken(a.id)
          const d = await graphGet(`/${id}?fields=message,permalink_url,is_published,attachments{media_type,subattachments.limit(20){media_type}}`, tok)
          const att = d.attachments?.data?.[0]
          const n = att?.subattachments?.data?.length || (att ? 1 : 0)
          const checks = [
            { he: 'הפוסט קיים בעמוד', ok: !!d.id || !!d.message },
            { he: 'הטקסט שפורסם זהה לטקסט שאושר', ok: samePost(d.message, text) },
            { he: `${media.length} תמונות מצורפות (נמצאו ${n})`, ok: !media.length || n === media.length },
            { he: test ? 'הפוסט לא מפורסם לציבור (בדיקה)' : 'הפוסט מפורסם לציבור', ok: test ? d.is_published === false : d.is_published !== false },
          ]
          return { ok: checks.every(c => c.ok), checks, url: d.permalink_url || '' }
        },
        async cleanup({ id }) { const a = (await acc()).fb_page; const tok = await getPageToken(a.id); await graphDelete(`/${id}`, tok); return { did: 'מחקתי את פוסט הבדיקה' } },
      },
      instagram: {
        async find({ text }) {
          const a = (await acc()).instagram; if (!a.id) return null
          const tok = await getPageToken(a.pageId)
          const d = await graphGet(`/${a.id}/media?fields=id,caption,permalink&limit=25`, tok)
          const hit = (d.data || []).find(x => samePost(x.caption, text))
          return hit ? { id: hit.id, url: hit.permalink || '', account: a.name } : null
        },
        async publish({ text, media, test }) {
          const a = (await acc()).instagram
          if (!a.ok) return { error: a.reason, fix: 'במסך "חיבורים" רואים מה חסר' }
          if (!media.length) return { error: 'באינסטגרם חובה לפחות תמונה אחת' }
          const tok = await getPageToken(a.pageId)
          const did = [`נכנסתי לחשבון ${a.name} דרך ה-API של Instagram`]
          try {
            let creation
            if (media.length === 1) creation = (await graphPost(`/${a.id}/media`, tok, { image_url: igJpeg(media[0]), caption: text })).id
            else {
              // the carousel items are made side by side (one after another took most of a function's minute for 10 photos)
              const children = await Promise.all(media.map(u => graphPost(`/${a.id}/media`, tok, { image_url: igJpeg(u), is_carousel_item: 'true' }).then(r => r.id)))
              creation = (await graphPost(`/${a.id}/media`, tok, { media_type: 'CAROUSEL', children: children.join(','), caption: text })).id
            }
            did.push(`העליתי ${media.length} תמונות בפורמט של אינסטגרם${media.length > 1 ? ' כקרוסלה' : ''} והזנתי את הכיתוב`)
            let status = ''
            for (let i = 0; i < 10; i++) { const st = await graphGet(`/${creation}?fields=status_code`, tok).catch(() => ({})); status = st.status_code || ''; if (status === 'FINISHED' || status === 'ERROR') break; await new Promise(r => setTimeout(r, 1500)) }
            if (status !== 'FINISHED') return { error: status === 'ERROR' ? 'Instagram לא הצליח לעבד את התמונות' : 'Instagram עוד מעבד את התמונות — נסו שוב בעוד דקה', did }
            did.push('Instagram סיים לעבד את המדיה')
            if (test) return { id: creation, url: '', account: a.name, did: [...did, 'בדיקה: עצרתי לפני הפרסום עצמו (שום דבר לא עלה לחשבון)'] }
            const pub = await graphPost(`/${a.id}/media_publish`, tok, { creation_id: creation })
            did.push('פרסמתי את הפוסט')
            return { id: pub.id, url: '', account: a.name, did }
          } catch (e) { return { error: cleanGraphErr(e), did, metaCode: e.metaCode, unknown: Guard.isUnknown(e) } }
        },
        async verify({ id, text, media, test }) {
          const a = (await acc()).instagram
          const tok = await getPageToken(a.pageId)
          if (test) {
            const st = await graphGet(`/${id}?fields=status_code`, tok)
            return { ok: st.status_code === 'FINISHED', checks: [{ he: `Instagram קיבל ועיבד את ${media.length} התמונות והכיתוב (מוכן לפרסום)`, ok: st.status_code === 'FINISHED' }] }
          }
          const d = await graphGet(`/${id}?fields=caption,permalink,media_type,children{id}`, tok)
          const n = d.children?.data?.length || 1
          const checks = [
            { he: 'הפוסט קיים בחשבון', ok: !!d.permalink },
            { he: 'הכיתוב זהה לטקסט שאושר', ok: samePost(d.caption, text) },
            { he: `${media.length} תמונות (נמצאו ${n})`, ok: n === media.length },
          ]
          return { ok: checks.every(c => c.ok), checks, url: d.permalink || '' }
        },
      },
      whatsapp: {
        async publish({ text, media, test }) {
          const r = await Auto.sendText(String(process.env.BUSINESS_NOTIFY_CHATID || '972559811814').replace(/\D/g, ''), `${test ? '[בדיקת סוכן הפרסום] ' : '[סוכן הפרסום · הודעה לפני שליחה רחבה] '}\n${text}${media[0] ? '\n\n(בשליחה ללקוחות תצורף תמונה של הנכס)' : ''}`, { linkPreview: false })
          // text only: a photo sent to the office's own line is saved by the phone's WhatsApp into its photo gallery (the office, 2026-12-06)
          if (!r?.ok) return { error: r?.error || 'השליחה נכשלה' }
          return { id: r.idMessage || '', url: '', account: 'הקו של המשרד', did: ['שלחתי את נוסח ההודעה לקו של המשרד לבדיקה (לא ללקוחות, בלי תמונה — כדי שלא תישמר בגלריה של הטלפון)'] }
        },
        async verify({ id }) {
          let row = null
          for (let i = 0; i < 4 && !row; i++) { const { data } = await sb().from('wa_messages').select('id,status').eq('id', id).maybeSingle(); row = data; if (!row) await new Promise(r => setTimeout(r, 1500)) }
          const checks = [{ he: 'Green API קיבל את ההודעה', ok: !!id }, { he: `ההודעה נשמרה בהיסטוריית הוואטסאפ${row?.status ? ` (${row.status})` : ''}`, ok: !!row }]
          return { ok: checks.every(c => c.ok), checks }
        },
      },
    },
  }
}
// Instagram takes only 4:5 – 1.91:1 (a tall phone photo or a panorama is refused: "The aspect ratio is not supported"), and a carousel
// shows every item in the first one's frame — so every photo goes up as a 1080 × 1080 square, cropped around what matters (attention)
const igJpeg = u => `https://wsrv.nl/?url=${encodeURIComponent(u)}&w=1080&h=1080&fit=cover&a=attention&output=jpg&q=90`
// ── WhatsApp Lead Intelligence (lib/wa-intel.js · lib/wa-intel-server.js): the screen "לידים מוואטסאפ" ──────────────────────
// GET wa-intel → every number read, its lead, the counters, the settings · POST wa-intel-action { phone, op: reanalyze | ignore |
// unignore | make-lead | set-project | set-name | sync-contact, … } · POST wa-intel-settings { settings } (admin / office manager)
async function handleWaIntel(req, res, action) {
  if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  if (!SUPABASE_URL || !SUPABASE_KEY) return res.status(503).json({ error: 'Supabase is not configured' })
  res.setHeader('Cache-Control', 'no-store')
  try {
    if (action === 'wa-intel' && req.method === 'GET') {
      const r = await WaIntel.list(sb())
      return res.status(r.error ? 502 : 200).json(r)
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
    if (action === 'wa-intel-settings') return res.status(200).json(await WaIntel.act(sb(), { op: 'settings', settings: req.body?.settings || {} }))
    if (action === 'wa-intel-action') {
      const r = await WaIntel.act(sb(), req.body || {})
      return res.status(r.error ? 400 : 200).json(r)
    }
    if (action === 'wa-intel-scan') return res.status(200).json(await WaIntel.tick(sb(), { budgetMs: 45000, max: Math.min(20, +req.body?.max || 10), hours: Math.min(720, +req.body?.hours || 6) }))
    return res.status(404).json({ error: 'unknown action' })
  } catch (e) { return res.status(500).json({ error: e.message }) }
}

// ── Connections (admin "חיבורים", src/ConnectionsTab.jsx; the plan in lib/connections.js): every outside connection measured live,
// with the steps for what is missing. GET connections · POST connections-token { token } (pasted Meta token: checked, then stored
// server-side only) · POST connections-page { id, name } (a page into the inbox + messages + leadgen for the leads pages).
async function connectionFacts() {
  const meta = { source: META_PAGE_ACCESS_TOKEN ? META_TOKEN_SOURCE : 'none', scopes: [], pages: [], unassigned: [] }
  if (META_PAGE_ACCESS_TOKEN) {
    try {
      const d = await graphGet(`/debug_token?input_token=${encodeURIComponent(META_PAGE_ACCESS_TOKEN)}`, META_PAGE_ACCESS_TOKEN)
      meta.valid = d.data?.is_valid !== false; meta.scopes = d.data?.scopes || []; meta.expiresAt = d.data?.expires_at || 0; meta.type = d.data?.type || ''
      if (d.data?.error?.message) meta.error = d.data.error.message
    } catch (e) { meta.valid = false; meta.error = cleanGraphErr(e) }
    if (meta.valid) {
      const leadsPages = resolvePageIds({}), inbox = await socialPageIds().catch(() => [])
      let avail = []
      try { avail = (await graphGet('/me/accounts?fields=id,name,tasks,instagram_business_account{id,username}&limit=100', META_PAGE_ACCESS_TOKEN)).data || [] } catch (e) { meta.pagesError = cleanGraphErr(e) }
      for (const a of avail.slice(0, 20)) {
        const id = String(a.id), pg = { id, name: a.name || '', tasks: a.tasks || [], ig: a.instagram_business_account ? { id: String(a.instagram_business_account.id), username: a.instagram_business_account.username || '' } : null, inbox: inbox.includes(id), leads: leadsPages.includes(id) }
        try {
          const tok = await getPageToken(id)
          const subs = await graphGet(`/${id}/subscribed_apps`, tok)
          const fields = [...new Set((subs.data || []).flatMap(x => x.subscribed_fields || []))]
          pg.messages = fields.includes('messages'); pg.leadgen = fields.includes('leadgen')
        } catch (e) { pg.error = cleanGraphErr(e) }
        meta.pages.push(pg)
      }
      const reach = new Set(meta.pages.map(p => p.id))
      const stored = await storedSocialPages(true).catch(() => [])
      for (const id of [...new Set([...leadsPages, ...inbox])]) if (!reach.has(id) && avail.length) meta.unassigned.push({ id, name: stored.find(x => x.id === id)?.name || '' })
    }
  }
  const [green, drive, calendar] = await Promise.all([Auto.greenStatus().catch(e => ({ configured: Auto.greenConfigured(), state: 'error', error: e.message })), Drive.status().catch(() => ({})), GCal.status().catch(() => ({}))])
  const ga4 = { configured: !!(process.env.GA4_SERVICE_ACCOUNT_JSON || process.env.GA4_CLIENT_EMAIL || process.env.GA_SA_CLIENT_EMAIL) }
  return { meta, green: { configured: green.configured, state: green.state, phone: green.phone || '', error: green.error || '' }, drive, calendar, ga4 }
}
async function handleConnections(req, res, path) {
  if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  res.setHeader('Cache-Control', 'no-store')
  try {
    if (path === 'connections' && req.method === 'GET') { const facts = await connectionFacts(); return res.status(200).json({ ...Conn.connectionPlan(facts), at: new Date().toISOString(), tokenSource: facts.meta.source }) }
    if (path === 'connections-token' && req.method === 'POST') {
      const c = Conn.cleanMetaToken(req.body?.token)
      if (c.error) return res.status(400).json({ ok: false, error: c.error })
      let d
      try { d = (await graphGet(`/debug_token?input_token=${encodeURIComponent(c.token)}`, c.token)).data || {} } catch (e) { return res.status(400).json({ ok: false, error: `Meta דחתה את הטוקן: ${cleanGraphErr(e)}` }) }
      if (d.is_valid === false) return res.status(400).json({ ok: false, error: `הטוקן לא תקף${d.error?.message ? `: ${d.error.message}` : ''}` })
      let pages = 0
      try { pages = ((await graphGet('/me/accounts?fields=id&limit=100', c.token)).data || []).length } catch {}
      if (!pages) return res.status(400).json({ ok: false, error: 'הטוקן תקף אבל לא מגיע לאף עמוד. במשתמשי המערכת → Assign assets → Pages, מסמנים את העמודים עם Full control, ויוצרים טוקן מחדש.' })
      if (!SUPABASE_URL || !SUPABASE_KEY) return res.status(503).json({ ok: false, error: 'Supabase לא מוגדר' })
      const w = await sb().from('app_settings').upsert({ key: 'meta_system_token', value: { token: c.token, savedAt: new Date().toISOString(), type: d.type || '', expiresAt: d.expires_at || 0, scopes: d.scopes || [] }, updated_at: new Date().toISOString() }, { onConflict: 'key' })
      if (w.error) return res.status(500).json({ ok: false, error: w.error.message })
      await loadMetaToken(true)
      _mktAcc.at = 0
      return res.status(200).json({ ok: true, pages, scopes: d.scopes || [], missing: Conn.ALL_SCOPES.filter(s => !(d.scopes || []).includes(s)), expiresAt: d.expires_at || 0 })
    }
    if (path === 'connections-page' && req.method === 'POST') {
      const id = String(req.body?.id || '')
      if (!/^\d{3,25}$/.test(id)) return res.status(400).json({ error: 'bad page id' })
      const list = await storedSocialPages(true)
      const next = list.some(p => p.id === id) ? list.map(p => (p.id === id ? { ...p, on: true, name: req.body?.name || p.name } : p)) : [...list, { id, name: String(req.body?.name || ''), on: true }]
      await saveSocialPages(next)
      _igMap.at = 0
      const tok = await getPageToken(id)
      const subs = await graphGet(`/${id}/subscribed_apps`, tok).catch(() => ({ data: [] }))
      const fields = [...new Set((subs.data || []).flatMap(a => a.subscribed_fields || []))]
      const want = [...new Set([...fields, 'messages', 'message_echoes', 'messaging_postbacks', ...(resolvePageIds({}).includes(id) ? ['leadgen'] : [])])]
      const r = await fetch(`https://graph.facebook.com/v20.0/${id}/subscribed_apps?subscribed_fields=${want.join(',')}&access_token=${tok}`, { method: 'POST', signal: AbortSignal.timeout(15000) })
      const err = r.ok ? '' : cleanGraphErr(await r.text())
      return res.status(err ? 400 : 200).json({ ok: !err, error: err || undefined, fields: want })
    }
    return res.status(404).json({ error: 'unknown action' })
  } catch (e) { return res.status(500).json({ error: e.message }) }
}

/** a post to the Facebook page / Instagram (no record — the caller records): { ok, id, url, page, account } | { ok: false, error, code? } */
async function mktPublishRaw(platform, { text, media = [], pageId = '' }, acc) {
  if (platform === 'fb_page') {
    if (!acc.canPublish.fb_page) return { ok: false, code: 'no-permission', error: `חסרה הרשאה לפרסום בעמוד: ${acc.meta.missing.fb_page.join(', ') || 'אין עמוד מחובר'}` }
    const page = acc.meta.pages.find(p => p.id === String(pageId || '')) || acc.meta.pages.find(p => !p.error)
    try {
      const tok = await getPageToken(page.id)
      const ids = []
      for (const u of media) ids.push((await graphPost(`/${page.id}/photos`, tok, { url: u, published: 'false' })).id)
      const post = await graphPost(`/${page.id}/feed`, tok, { message: text, ...(ids.length ? { attached_media: JSON.stringify(ids.map(x => ({ media_fbid: x }))) } : {}) })
      return { ok: true, id: post.id, url: `https://www.facebook.com/${post.id}`, page: page.name }
    } catch (e) { return { ok: false, error: cleanGraphErr(e), metaCode: e.metaCode, unknown: Guard.isUnknown(e) } }
  }
  if (platform === 'instagram') {
    if (!acc.canPublish.instagram) return { ok: false, code: 'no-permission', error: `חסרה הרשאה לפרסום באינסטגרם: ${acc.meta.missing.instagram.join(', ') || 'אין חשבון אינסטגרם עסקי מקושר לעמוד'}` }
    if (!media.length) return { ok: false, code: 'no-media', status: 400, error: 'באינסטגרם חובה לפחות תמונה אחת' }
    const ig = acc.meta.instagram[0]
    try {
      const tok = await getPageToken(ig.pageId)
      let creation
      if (media.length === 1) creation = (await graphPost(`/${ig.id}/media`, tok, { image_url: igJpeg(media[0]), caption: text })).id
      else {
        const children = []
        for (const u of media) children.push((await graphPost(`/${ig.id}/media`, tok, { image_url: igJpeg(u), is_carousel_item: 'true' })).id)
        creation = (await graphPost(`/${ig.id}/media`, tok, { media_type: 'CAROUSEL', children: children.join(','), caption: text })).id
      }
      for (let i = 0; i < 8; i++) { const st = await graphGet(`/${creation}?fields=status_code`, tok).catch(() => ({})); if (st.status_code === 'FINISHED') break; if (st.status_code === 'ERROR') throw new Error('Instagram לא הצליח לעבד את התמונות'); await new Promise(r => setTimeout(r, 1500)) }
      const pub = await graphPost(`/${ig.id}/media_publish`, tok, { creation_id: creation })
      const link = (await graphGet(`/${pub.id}?fields=permalink`, tok).catch(() => ({}))).permalink || ''
      return { ok: true, id: pub.id, url: link, account: ig.username }
    } catch (e) { return { ok: false, error: cleanGraphErr(e), metaCode: e.metaCode, unknown: Guard.isUnknown(e) } }
  }
  return { ok: false, code: 'manual', error: 'אין פרסום ישיר לערוץ הזה' }
}
/** every page / Instagram post of the Marketing Center and the ads goes through the guard (lib/publish-guard.js) */
async function mktPublishDirect(platform, args, acc = null) {
  acc ||= await marketingAccounts()
  const page = platform === 'fb_page' ? acc.meta.pages.find(p => p.id === String(args.pageId || '')) || acc.meta.pages.find(p => !p.error) : null
  const ig = platform === 'instagram' ? acc.meta.instagram[0] : null
  // nothing can go out (no permission, no photo, a manual channel): the raw call says why, and it uses up nothing
  if (!acc.canPublish[platform] || !(page || ig) || (ig && !args.media?.length)) return mktPublishRaw(platform, args, acc)
  return Guard.guarded(sb(), { account: page ? `fb:${page.id}` : `ig:${ig.id}`, name: page ? page.name : `@${ig.username}`, platform, pid: args.pid || '', by: args.by || '' }, () => mktPublishRaw(platform, args, acc), { onHalt: guardHalted })
}
const guardHalted = h => Auto.notifyTeam(`⛔ הפרסום בחשבון "${h.name || h.account}" נעצר: ${h.reason}\nשום פרסום לא ייצא מהחשבון הזה עד שמנהל יאשר להמשיך במסך "מודעות ופרסום".`)
async function guardAccounts() {
  const acc = await marketingAccounts()
  return [...acc.meta.pages.filter(p => !p.error).map(p => ({ account: `fb:${p.id}`, name: p.name, platform: 'fb_page' })), ...acc.meta.instagram.map(i => ({ account: `ig:${i.id}`, name: `@${i.username}`, platform: 'instagram' })),
    { account: 'manual:fb_market', name: 'Marketplace (ידני)', platform: 'fb_market', manual: true }, { account: 'manual:yad2', name: 'יד2 (ידני)', platform: 'yad2', manual: true }]
}
/** Mkt.record + a hand-made publish counted for its channel */
async function recordPublish(pid, platform, entry) {
  const r = await Mkt.record(sb(), pid, platform, entry)
  if (entry?.status === 'manual-published' && !r?.error) await Guard.noteManual(sb(), { platform, pid, by: entry.by, url: entry.url }).catch(e => console.error('[guard] manual', e.message))
  return r
}
/** Meta's own numbers for one post: reach / impressions / clicks (page insights or Instagram insights) + reactions / comments / shares */
async function postInsights(platform, postId) {
  const acc = await marketingAccounts()
  const num = d => Number(d?.values?.[0]?.value ?? d?.total_value?.value ?? 0) || 0
  if (platform === 'fb_page') {
    const tok = await getPageToken(String(postId).split('_')[0])
    const out = {}
    try { const d = await graphGet(`/${postId}/insights?metric=post_impressions_unique,post_impressions,post_clicks`, tok); for (const m of d.data || []) { if (m.name === 'post_impressions_unique') out.reach = num(m); if (m.name === 'post_impressions') out.impressions = num(m); if (m.name === 'post_clicks') out.clicks = num(m) } }
    catch (e) { out.error = /permission|read_insights|\(#10\)|\(#200\)/i.test(e.message) ? 'חסרה הרשאת read_insights לקריאת החשיפה' : cleanGraphErr(e) }
    try { const d = await graphGet(`/${postId}?fields=reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0),shares`, tok); out.likes = d.reactions?.summary?.total_count || 0; out.comments = d.comments?.summary?.total_count || 0; out.shares = d.shares?.count || 0 } catch {}
    return out
  }
  if (platform === 'instagram') {
    const ig = acc.meta.instagram[0]
    if (!ig) return { error: 'אין חשבון אינסטגרם מחובר' }
    const tok = await getPageToken(ig.pageId)
    const out = {}
    try { const d = await graphGet(`/${postId}/insights?metric=reach,views,likes,comments,shares,saved`, tok); for (const m of d.data || []) { if (m.name === 'reach') out.reach = num(m); if (m.name === 'views') out.impressions = num(m); if (['likes', 'comments', 'shares', 'saved'].includes(m.name)) out[m.name] = num(m) } }
    catch (e) {
      out.error = /permission|instagram_manage_insights|\(#10\)|\(#200\)/i.test(e.message) ? 'חסרה הרשאת instagram_manage_insights לקריאת החשיפה' : cleanGraphErr(e)
      try { const d = await graphGet(`/${postId}?fields=like_count,comments_count`, tok); out.likes = d.like_count || 0; out.comments = d.comments_count || 0 } catch {}
    }
    return out
  }
  return {}
}
function adsDeps() {
  return {
    getProperty: pid => Mkt.getProperty(pid),
    mktState: pid => Mkt.state(sb(), pid),
    makeAngles: (pid, platform) => Mkt.generateAngles(sb(), pid, platform, { mode: 'new' }).then(r => r?.doc?.angles || r),
    publish: (pid, platform, { text, media }) => mktPublishDirect(platform, { text, media, pid, by: 'ads' }),
    record: recordPublish,
    removePost: async postId => { const tok = await getPageToken(String(postId).split('_')[0]); await graphDelete(`/${postId}`, tok); return { ok: true } },
    insights: (platform, postId) => postInsights(platform, postId),
    notify: text => Auto.notifyTeam(text),
  }
}

// ── Marketplace Control Center (admin "מרקטפלייס", src/MarketTab.jsx; rules lib/market-sync.js · lib/market-sync-server.js) ─────────────
// GET market · GET market-ads (the choice on a lead card) · POST market-action { op } · POST market-settings (managers) — the office. POST market-agent-pair { code } · market-agent-beat ·
// POST market-refresh-now { kind: renew | repost | publish | remove, items, at, ad, sure, symbolic } | { kind: groups, pid, ref, groups, auto, post } (managers) · market-draft { pid } = a text to edit, publishes nothing — what a person asked for with a button (lib/market-now.js).
// GET market-refresh · POST market-refresh-action { op: plan | job } · POST market-refresh-settings (managers) — renewing ads (lib/market-refresh-server.js).
// market-agent-sync · market-agent-next / -acting / -result (a renewal) — the office's own computer, with a token that opens nothing else (agent/README.md).
/** the ad as the cloud writes it: the office's own Marketplace draft (kept when it still matches the record), photos ordered for Marketplace */
async function marketWrite(pid, { said = null, symbolic = false } = {}) {
  const wrong = d => { const k = d?.checks || {}; return [...(k.deal?.wrong || []), ...(k.numbers || [])].map(String) }
  let st = await Mkt.state(sb(), pid)
  if (st.error) return st
  if (!st.docs.fb_market?.content || wrong(st.docs.fb_market).length) { const g = await Mkt.generate(sb(), pid, 'fb_market'); if (g.error) return g; st = await Mkt.state(sb(), pid) }
  const doc = st.docs.fb_market, own = st.property.images || []
  // the order a person set for Marketplace (market-photos / the Marketing Center's photo picker) wins; else by the photo categories
  const chosen = (doc.media || []).filter(u => own.includes(u))
  let ad = { title: doc.content.title, text: doc.content.description }
  // the property was advertised before: the same facts and price in other words; without Claude, another title and order of the same text
  if (said?.titles.length) {
    const next = await Mkt.freshAd(sb(), pid, { said }).catch(e => ({ error: e.message }))
    ad = next.error ? turnWords(ad, titleIdeas(adFacts(st.property), { symbolic: symbolic || st.price?.mode === 'hide' }).map(x => x.title), said, said.count) : next
  }
  return { ...ad, photos: chosen.length ? chosen.slice(0, 10) : MktRules.suggestPhotos(own, st.photoTags, 'fb_market'), warn: wrong(doc) }
}
/** one price for a property: the record, Render's copy, the intake row it came from, and the site's snapshot and static pages */
async function marketPrice(pid, price) {
  const p = await propStore().one(pid, { timeout: 8000 }).catch(() => null)
  if (!p) return { error: 'הנכס לא נמצא במערכת' }
  if (!(Number(p.price) > 0) && (await Mkt.storedPrice(sb(), pid).catch(() => 0))) return { error: 'המחיר של הנכס מוסתר באתר לפי הבחירה שלכם ("בלי מחיר"). משנים את זה ב"פרסום ושיווק" של הנכס' }
  const fixed = withPrice(p, price), RENDER_URL = (process.env.RENDER_URL || 'https://afik-hanahal-server.onrender.com').replace(/\/$/, '')
  await propStore().upsert(fixed)
  const ors = [`published_property_id.eq.${pid}`]; if (/^\d+$/.test(String(p.intakeId || ''))) ors.push(`id.eq.${p.intakeId}`)
  waitUntil((async () => {
    await fetch(`${RENDER_URL}/api/properties/${encodeURIComponent(pid)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${renderToken()}` }, body: JSON.stringify(fixed), signal: AbortSignal.timeout(25000) }).catch(() => null)
    const { data } = await sb().from('seller_submissions').select('id,overrides').or(ors.join(',')).limit(3)
    for (const r of data || []) await sb().from('seller_submissions').update({ overrides: { ...(r.overrides || {}), price } }).eq('id', r.id)
    await propertiesChanged({ renderUrl: RENDER_URL, supaUrl: SUPABASE_URL, supaKey: SUPABASE_KEY, force: true })
  })().catch(() => null))
  runCatalogInBackground()
  return { ok: true }
}
// One phrase of a property's text, everywhere the property is kept: the table, the site's list and pages, Render's copy (the admin reads it) and,
// in the background, the chats' answers, the WhatsApp catalog and the Drive folder's name
async function savePropertyText({ id, swap, word = '', run = false }) {
  const p = await propStore().one(String(id), { timeout: 8000 }).catch(() => null)
  if (!p) return { error: 'property not found' }
  const r = swap?.length ? swapPropertyText(p, swap) : { p }
  const { data: mk } = await sb().from('app_settings').select('key,value').like('key', `mkt:${p.id}:%`)
  const { count } = await sb().from('seller_submissions').select('id', { count: 'exact', head: true }).eq('published_property_id', p.id)
  const out = { title: p.title, says: fieldsWith(p, word), intake: count || 0, marketing: (mk || []).filter(x => word && JSON.stringify(x.value?.content || '').includes(word)).map(x => x.key.split(':')[2]) }
  if (r.error) return { ...out, error: r.error }
  if (!run || !swap?.length) return { ...out, after: fieldsWith(r.p, word), text: swap?.length ? { type: r.p.type, title: r.p.title, description: r.p.description } : undefined }
  await propStore().upsert(r.p)
  const RENDER_URL = (process.env.RENDER_URL || 'https://afik-hanahal-server.onrender.com').replace(/\/$/, '')
  out.render = await fetch(`${RENDER_URL}/api/properties/${encodeURIComponent(p.id)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${renderToken()}` }, body: JSON.stringify(r.p), signal: AbortSignal.timeout(25000) }).then(x => (x.ok ? 'ok' : `HTTP ${x.status}`)).catch(e => e.message)
  waitUntil(propertiesChanged({ renderUrl: RENDER_URL, supaUrl: SUPABASE_URL, supaKey: SUPABASE_KEY, force: true }).catch(() => null))
  runCatalogInBackground()
  const now = await propStore().one(String(id), { timeout: 8000 }).catch(() => null)
  return { ...out, saved: !!now && now.updatedAt === r.p.updatedAt, now: now && { type: now.type, title: now.title, description: now.description }, still: fieldsWith(now || {}, word) }
}
async function handleMarket(req, res, action) {
  res.setHeader('Cache-Control', 'no-store')
  if (!SUPABASE_URL || !SUPABASE_KEY) return res.status(503).json({ error: 'Supabase לא מוגדר' })
  const deps = { properties: () => propStore().list({ timeout: 8000 }), notify: text => Auto.notifyTeam(text), write: marketWrite, savePrice: marketPrice, savePhotos: (pid, media) => Mkt.saveDoc(sb(), pid, 'fb_market', { media }),
    photosOf: async pid => { const st = await Mkt.state(sb(), pid); const own = st.property?.images || [], chosen = (st.docs?.fb_market?.media || []).filter(u => own.includes(u)); return chosen.length ? chosen.slice(0, 10) : MktRules.suggestPhotos(own, st.photoTags, 'fb_market').slice(0, 10) } }, b = req.body || {}
  try {
    if (action.startsWith('market-agent-')) {
      if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
      const what = action.slice('market-agent-'.length)
      if (what === 'pair') { const token = await Market.pair(sb(), String(b.code || '')); return token ? res.status(200).json({ token }) : res.status(401).json({ error: 'הקוד לא תקף. הפיקו קוד חדש במסך "מרקטפלייס"' }) }
      const token = String(req.headers?.authorization || '').replace(/^Bearer\s+/i, '')
      if (!(await Market.agentOk(sb(), token))) return res.status(401).json({ error: 'המחשב לא מחובר ל-CRM. חברו אותו מחדש במסך "מרקטפלייס"' })
      const r = ['ready', 'next', 'acting', 'result', 'groups'].includes(what) ? await Renew.agent(sb(), deps, what, b) : await Market.agent(sb(), deps, what, b)
      if (['beat', 'sync'].includes(what) && r.ok) { const queue = await Renew.visitHint(sb(), deps).catch(() => null); if (queue) r.queue = queue }   // the visit itself takes the uploads
      // the doorbell rings every 5 minutes: the words of the next upload are written before its turn (nothing to write = one small read). It used to wait for GitHub's tick, hours apart
      if (what === 'ready') waitUntil(Renew.prepare(sb(), deps, null, { max: 1 }).catch(() => null))
      return res.status(r.error ? 400 : 200).json(r)
    }
    if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
    if (action === 'market' && req.method === 'GET') return res.status(200).json(await Market.desk(sb(), deps))
    if (action === 'market-refresh' && req.method === 'GET') return res.status(200).json(await Renew.desk(sb(), deps))
    if (action === 'market-ads' && req.method === 'GET') return res.status(200).json(await Market.pick(sb(), deps))
    if (action === 'market-replies') return res.status(200).json(await Market.replies(sb(), req.method === 'POST' ? b : null))
    if (action === 'market-titles' && req.method === 'POST') { const r = await Market.titles(sb(), deps, b); return res.status(r.error ? (r.code === 'budget' ? 429 : 409) : 200).json(r) }
    if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
    if (['market-refresh-settings', 'market-refresh-action', 'market-refresh-now'].includes(action)) { const by = gate(req).who?.name || 'admin', r = await ({ 'market-refresh-action': Renew.act, 'market-refresh-now': Renew.ask }[action] || Renew.settings)(sb(), deps, b, { by }); if (action === 'market-refresh-now' && r.made?.length) waitUntil(Renew.prepare(sb(), deps, r.made).catch(() => null)); else if (action === 'market-refresh-settings' && r.ok) waitUntil(Renew.prepare(sb(), deps).catch(() => null)); return res.status(r.error ? 409 : 200).json(r) }
    if (action === 'market-price') { const r = await Renew.setPrice(sb(), deps, b, { by: gate(req).who?.name || 'admin' }); if (r.ok) waitUntil(Renew.prepare(sb(), deps).catch(() => null)); return res.status(r.error ? 409 : 200).json(r) }
    if (action === 'market-job-edit') { const r = await Renew.editJob(sb(), deps, b, { by: gate(req).who?.name || 'admin' }); return res.status(r.error ? 409 : 200).json(r) }
    if (action === 'market-photos') { const r = await Renew.setPhotos(sb(), deps, b); return res.status(r.error ? 409 : 200).json(r) }
    if (action === 'market-draft') { const r = await Renew.draft(sb(), deps, b); return res.status(r.error ? 409 : 200).json(r) }
    if (action === 'market-settings') return res.status(200).json(await Market.settings(sb(), b))
    if (action === 'market-action') { const r = await Market.act(sb(), deps, b, { by: gate(req).who?.name || 'admin' }); return res.status(r.error ? 409 : 200).json(r) }
    return res.status(404).json({ error: 'unknown action' })
  } catch (e) { return res.status(500).json({ error: e.message }) }
}

async function handleMarketing(req, res, action) {
  if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  res.setHeader('Cache-Control', 'no-store')
  if (!SUPABASE_URL || !SUPABASE_KEY) return res.status(503).json({ error: 'Supabase לא מוגדר' })
  const b = req.body || {}, q = req.query || {}
  const id = String(b.id || q.id || '')
  try {
    if (action === 'mkt-accounts') return res.status(200).json(await marketingAccounts(!!q.fresh))
    if (action === 'mkt-state') { const r = await Mkt.state(sb(), id); return res.status(r.error ? 404 : 200).json(r) }
    if (action === 'agent-preview') return res.status(200).json(await Agent.preview(sb(), id, agentDeps()))
    if (action === 'agent-settings') return res.status(200).json(req.method === 'POST' ? { settings: await Agent.saveSettings(sb(), b.settings || {}) } : { settings: await Agent.getSettings(sb()) })
    if (action === 'agent-start') { if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' }); const r = await Agent.start(sb(), id, { platforms: Array.isArray(b.platforms) ? b.platforms : [], mode: b.mode, test: !!b.test, siteApplyText: !!b.siteApplyText, again: !!b.again, by: gate(req).who?.name || 'admin', showPrice: String(b.showPrice || '') }, agentDeps()); return res.status(r.error ? 400 : 200).json(r) }
    if (action === 'agent-job') { const j = await Agent.getJob(sb(), q.job || b.job); return res.status(j ? 200 : 404).json(j ? { job: j } : { error: 'not found' }) }
    if (action === 'agent-run' && req.method === 'POST') return res.status(200).json(await Agent.advance(sb(), String(b.job || ''), agentDeps(), { budgetMs: 40000 }))
    if (action === 'agent-action') { if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' }); const r = await Agent.action(sb(), String(b.job || ''), String(b.platform || ''), String(b.op || ''), { url: String(b.url || ''), by: gate(req).who?.name || 'admin' }, agentDeps()); return res.status(r.error ? 400 : 200).json(r) }
    if (action === 'agent-jobs') return res.status(200).json({ jobs: await Agent.listJobs(sb(), id) })
    // ── the ads registry (lib/ads.js · lib/ads-server.js · src/AdsTab.jsx)
    if (action === 'ads-list') return res.status(200).json(await Ads.list(sb(), { getProperty: pid => Mkt.getProperty(pid), propertyId: String(q.id || b.id || '') }))
    if (action === 'ads-settings') return res.status(200).json({ settings: req.method === 'POST' ? await Ads.saveSettings(sb(), b.settings || {}) : await Ads.getSettings(sb()) })
    // the publishing limits (lib/publish-guard.js): GET where every account stands · POST { dailyCap, gapMin, mode, resume } (managers)
    if (action === 'ads-guard') { if (req.method === 'POST') await Guard.save(sb(), { dailyCap: b.dailyCap, gapMin: b.gapMin, mode: b.mode, resume: b.resume }); return res.status(200).json(await Guard.status(sb(), await guardAccounts())) }
    if ((action === 'ads-action' || action === 'ads-remove') && req.method === 'POST') {
      const op = action === 'ads-remove' ? 'remove' : String(b.op || '')
      if (op === 'remove' && action !== 'ads-remove') return res.status(400).json({ error: 'remove goes through ads-remove' })
      if (['publish', 'mark'].includes(op) && (await Ads.getSettings(sb())).paused) return res.status(409).json({ ok: false, error: 'כל פעולות הסוכן מושהות. מחזירים לפעולה למעלה במסך.', code: 'paused' })
      const args = { op, patch: b.patch || {}, approve: !!b.approve, url: String(b.url || '') }
      if (Array.isArray(b.keys)) return res.status(200).json(await Ads.actMany(sb(), { keys: b.keys.map(String), ...args }, adsDeps()))
      const r = await Ads.act(sb(), { key: String(b.key || ''), ...args }, adsDeps())
      return res.status(r.ok ? 200 : r.code ? 409 : 502).json(r)
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
    if (action === 'mkt-generate') { const r = await Mkt.generate(sb(), id, String(b.platform || ''), { settings: b.settings || null, fresh: !!b.fresh }); return res.status(r.error ? 502 : 200).json(r) }
    if (action === 'mkt-angles') { const r = await Mkt.generateAngles(sb(), id, String(b.platform || ''), { mode: String(b.mode || 'new'), angle: String(b.angle || '') }); return res.status(r.error ? 502 : 200).json(r) }
    if (action === 'mkt-autogen') return res.status(200).json(await Mkt.autoGenerate(sb(), { id, budgetMs: 48000 }))
    if (action === 'mkt-save') { const r = await Mkt.saveDoc(sb(), id, String(b.platform || ''), b.patch || {}); return res.status(r.error ? 400 : 200).json(r) }
    if (action === 'mkt-settings') return res.status(200).json(await Mkt.saveSettings(sb(), id, b.settings || {}))
    if (action === 'mkt-mark') return res.status(200).json(await recordPublish(id, String(b.platform || ''), { action: 'manual', status: 'manual-published', text: b.text || '', url: /^https?:\/\//.test(b.url || '') ? b.url : '', by: 'admin' }))
    if (action === 'mkt-log') return res.status(200).json(await Mkt.record(sb(), id, String(b.platform || ''), { action: String(b.action || 'note').slice(0, 30), status: String(b.status || 'note').slice(0, 30), text: b.text || '', url: b.url || '', by: 'admin' }))
    if (action === 'mkt-publish') {
      const platform = String(b.platform || ''), text = String(b.text || '').slice(0, 5000)
      const media = (Array.isArray(b.media) ? b.media : []).filter(u => typeof u === 'string' && /^https:/.test(u)).slice(0, 10)
      if (!text.trim()) return res.status(400).json({ error: 'אין טקסט לפרסום' })
      // the price choice is made before anything goes out, and a text that contradicts it is refused (the screen says the same)
      if (!b.test) {
        const st = await Mkt.state(sb(), id).catch(() => null)
        if (st?.price && !st.price.chosen) return res.status(409).json({ ok: false, error: 'בחרו קודם אם המודעה תתפרסם עם מחיר או בלי מחיר', code: 'price-choice' })
        if (st?.price?.mode === 'hide' && MktRules.priceLeak(text.replace(/https?:\/\/\S+/g, ''), st.property).length) return res.status(409).json({ ok: false, error: 'בחרתם לפרסם בלי מחיר, אבל המחיר כתוב בטקסט', code: 'price-leak' })
        // sale or rent is said up front, and the other one never (2026-12-08)
        const dl = st?.property ? MktRules.dealText(text.replace(/https?:\/\/\S+/g, ''), st.property, { anywhere: platform === 'whatsapp' }) : null
        if (dl && (!dl.ok || dl.wrong.length)) return res.status(409).json({ ok: false, error: dl.wrong.length ? `בטקסט כתוב "${dl.wrong.join('", "')}", אבל הנכס ${dl.he}` : `כתבו בפתיחה שהנכס ${dl.he}`, code: 'deal' })
      }
      const acc = await marketingAccounts()
      const fail = async (error) => { await Mkt.record(sb(), id, platform, { action: 'publish', status: 'failed', text, media, error }); return res.status(502).json({ ok: false, error }) }
      if (platform === 'fb_page' || platform === 'instagram') {
        const r = await mktPublishDirect(platform, { text, media, pageId: b.pageId, pid: id, by: gate(req).who?.name || 'admin' }, acc)
        if (r.code) return res.status(r.status || 409).json({ ok: false, error: r.error, code: r.code })
        if (!r.ok) return fail(r.error)
        await Mkt.record(sb(), id, platform, { action: 'publish', status: 'published', text, media, externalId: r.id, url: r.url })
        return res.status(200).json({ ok: true, id: r.id, url: r.url, page: r.page, account: r.account })
      }
      if (platform === 'whatsapp') {
        // a test to the office's own line, or one number the office typed (a wider send = the bulk-sends tab)
        const to = b.test ? 'office' : String(b.to || '').replace(/\D/g, '')
        if (to !== 'office' && to.length < 9) return res.status(400).json({ error: 'מספר טלפון לא תקין' })
        const image = media[0] || ''
        const r = to === 'office' ? await Auto.notifyTeam(text) : await Auto.sendText(to, text, image ? { image } : {})
        if (to !== 'office' && r?.ok) await markManualSent(to).catch(() => {})
        await Mkt.record(sb(), id, platform, { action: b.test ? 'test' : 'send', status: r?.ok ? 'sent' : 'failed', text, media: image ? [image] : [], error: r?.ok ? '' : (r?.error || 'השליחה נכשלה'), externalId: r?.idMessage || '' })
        return res.status(r?.ok ? 200 : 502).json({ ok: !!r?.ok, error: r?.ok ? '' : (r?.error || 'השליחה נכשלה') })
      }
      return res.status(400).json({ error: `${platformOf(platform)?.he || platform}: אין פרסום ישיר. העתיקו את התוכן ופרסמו בפלטפורמה, ואז "סימון כפורסם".`, code: 'manual' })
    }
    return res.status(404).json({ error: 'unknown action' })
  } catch (e) { return res.status(500).json({ error: e.message }) }
}
// a number we wrote to from the marketing center counts as contacted by a person (the automations leave it alone)
async function markManualSent(phone) { try { await Auto.markManual(phone) } catch {} }

// admin access: a session from /api/meta/admin-login, ADMIN_TOKEN from Vercel, or the site's own internal token (lib/admin-auth.js)
function checkAuth(req) { return isAdminReq(req) }

function normalizePhone(raw) {
  if (!raw) return raw
  const d = String(raw).replace(/\D/g, '')
  if (d.startsWith('972')) return d
  if (d.startsWith('0'))   return '972' + d.slice(1)
  return d
}

function parseFieldData(fieldData) {
  const f = {}
  const items = (fieldData || []).map(item => ({
    key: (item.name || '').toLowerCase().replace(/[\s_-]/g, ''),
    val: Array.isArray(item.values) ? item.values[0] : item.value,
  })).filter(x => x.val)
  // Pass 1: Meta's standard keys, exact — so a custom "street_name" question can never
  // become the lead's name just because it appears first in the form.
  for (const { key, val } of items) {
    if (['fullname', 'name'].includes(key))                    f.name  = f.name  || val
    if (['email', 'workemail'].includes(key))                  f.email = f.email || val
    if (['phonenumber', 'phone', 'mobile', 'workphone'].includes(key)) f.phone = f.phone || val
  }
  if (!f.name) { const fn = items.find(x => x.key === 'firstname')?.val, ln = items.find(x => x.key === 'lastname')?.val; if (fn || ln) f.name = [fn, ln].filter(Boolean).join(' ') }
  // Pass 2: loose match, only for whatever is still missing
  for (const { key, val } of items) {
    if (!f.name  && key.includes('name'))                      f.name  = val
    if (!f.email && key.includes('email'))                     f.email = val
    if (!f.phone && (key.includes('phone') || key.includes('mobile'))) f.phone = val
  }
  return f
}

async function graphGet(path, token) {
  const url = `https://graph.facebook.com/v20.0${path}${path.includes('?') ? '&' : '?'}access_token=${token}`
  const r = await fetch(url)
  if (!r.ok) throw new Error(`Graph ${path} → HTTP ${r.status}: ${await r.text()}`)
  return r.json()
}

// Reading leadgen forms/leads requires a PAGE access token. We derive it on the fly
// from the System User token (which is permanent), and cache per page for this invocation.
// Falls back to the base token if derivation fails.
const _pageTokenCache = {}
// The Meta token the office pasted in "חיבורים" (app_settings.meta_system_token, read with the service key, never sent to a browser)
// wins over Vercel's META_SYSTEM_USER_TOKEN — a new token is plug and play, no redeploy. Re-read once a minute per instance.
const _metaTok = { at: 0 }
async function loadMetaToken(force = false) {
  if (!force && Date.now() - _metaTok.at < 60e3) return
  _metaTok.at = Date.now()
  if (!SUPABASE_URL || !SUPABASE_KEY) return
  try {
    const { data } = await sb().from('app_settings').select('value').eq('key', 'meta_system_token').maybeSingle()
    const t = data?.value?.token
    if (t && t !== META_PAGE_ACCESS_TOKEN) { META_PAGE_ACCESS_TOKEN = t; for (const k of Object.keys(_pageTokenCache)) delete _pageTokenCache[k]; _igMap.at = 0 }
    if (t) META_TOKEN_SOURCE = 'system'
  } catch {}
}
async function getPageToken(pageId) {
  if (!pageId) return META_PAGE_ACCESS_TOKEN
  if (_pageTokenCache[pageId]) return _pageTokenCache[pageId]
  try {
    const d = await graphGet(`/${pageId}?fields=access_token`, META_PAGE_ACCESS_TOKEN)
    if (d.access_token) { _pageTokenCache[pageId] = d.access_token; return d.access_token }
  } catch (e) { console.warn(`[meta] page-token derive failed for ${pageId}: ${e.message}`) }
  return META_PAGE_ACCESS_TOKEN
}

// Resolve a campaign's name from its ID (ad-account-scoped → System User token).
// Cached per invocation. Lets each lead show its real CAMPAIGN ("הנרייטה סאלד #3")
// instead of only the form name (which is often reused across campaigns).
const _campaignNameCache = {}
async function getCampaignName(campaignId) {
  if (!campaignId) return ''
  if (campaignId in _campaignNameCache) return _campaignNameCache[campaignId]
  let name = ''
  try { name = (await graphGet(`/${campaignId}?fields=name`, META_PAGE_ACCESS_TOKEN)).name || '' } catch {}
  _campaignNameCache[campaignId] = name
  return name
}

async function sendWA(to, message) {
  try {
    const r = await fetch(`https://graph.facebook.com/v25.0/${PHONE_NUMBER_ID}/messages`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${WA_META_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'text', text: { body: message, preview_url: false } }),
    })
    if (!r.ok) { console.error('[WA]', await r.text()); return null }
    return (await r.json())?.messages?.[0]?.id || null
  } catch (e) { console.error('[WA]', e); return null }
}

// Sends admin notification via Green API with one automatic retry
async function sendGreenNotify(chatId, message) {
  if (!GREEN_INSTANCE || !GREEN_TOKEN || !chatId) return
  const url = `${GREEN_BASE_URL}/waInstance${GREEN_INSTANCE}/sendMessage/${GREEN_TOKEN}`
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatId, message }),
        signal: AbortSignal.timeout(15000),
      })
      if (r.ok) { console.log(`[GreenNotify] ✓ sent to ${chatId}`); return }
      console.error(`[GreenNotify] attempt ${attempt}: HTTP ${r.status} — ${(await r.text().catch(() => '')).slice(0, 200)}`)
    } catch (e) {
      console.error(`[GreenNotify] attempt ${attempt} error: ${e.message}`)
    }
    if (attempt < 2) await new Promise(res => setTimeout(res, 3000))
  }
  console.error('[GreenNotify] all attempts failed — notification not delivered (lead is safe)')
}

// ── route handlers ────────────────────────────────────────────────────────────

// The last webhook deliveries (app_settings 'meta_webhook_log'): { last, count, events: [{ at, object, changes }] }
async function logWebhookEvent(ev) {
  if (!SUPABASE_URL || !SUPABASE_KEY) return
  const client = sb()
  const { data } = await client.from('app_settings').select('value').eq('key', 'meta_webhook_log').maybeSingle()
  const prev = data?.value && typeof data.value === 'object' ? data.value : {}
  const at = new Date().toISOString()
  const value = { last: at, count: (prev.count || 0) + 1, events: [{ at, ...ev }, ...(prev.events || [])].slice(0, 20) }
  await client.from('app_settings').upsert({ key: 'meta_webhook_log', value, updated_at: at }, { onConflict: 'key' })
}
async function noteWebhookError(leadgenId, error) {
  const client = sb()
  const { data } = await client.from('app_settings').select('value').eq('key', 'meta_webhook_log').maybeSingle()
  const v = data?.value
  if (!v || !Array.isArray(v.events)) return
  const ev = v.events.find(e => (e.changes || []).some(c => c.leadgen === leadgenId))
  if (!ev) return
  ev.error = error
  await client.from('app_settings').upsert({ key: 'meta_webhook_log', value: v, updated_at: new Date().toISOString() }, { onConflict: 'key' })
}
async function readWebhookLog() {
  try { const { data } = await sb().from('app_settings').select('value').eq('key', 'meta_webhook_log').maybeSingle(); return data?.value || null } catch { return null }
}

async function handleWebhook(req, res) {
  if (req.method === 'GET') {
    const { 'hub.mode': mode, 'hub.verify_token': token, 'hub.challenge': challenge } = req.query
    if (mode === 'subscribe' && token === META_LEADS_VERIFY_TOKEN) {
      console.log('[MetaLeads] Webhook verified')
      return res.status(200).send(challenge)
    }
    return res.status(403).json({ error: 'Verify token mismatch' })
  }

  if (req.method === 'POST') {
    // CRITICAL: must NOT respond before processing. Vercel kills the function as
    // soon as the response is flushed, so all the lead-save + WA/email work would
    // die mid-flight. We respond at the END once everything has run (or thrown).
    // Meta accepts up to ~20s for the webhook response; our maxDuration is 30s.

    try {
      if (META_APP_SECRET) {
        const sig      = req.headers['x-hub-signature-256'] || ''
        // Must use raw bytes — Meta signs the original payload, not re-serialised JSON
        const expected = 'sha256=' + crypto.createHmac('sha256', META_APP_SECRET).update(req.rawBuffer?.length ? req.rawBuffer : (req.rawBody || '')).digest('hex')
        // WARN-but-PROCESS: a stale/wrong META_APP_SECRET must never silently drop a
        // real lead (zero-delay email/WA is the priority). We log the mismatch for
        // visibility but still process the event. Forged page-leadgen events are low
        // risk here (worst case: a spam lead the admin deletes).
        if (sig !== expected) console.warn('[MetaLeads] Signature mismatch — processing anyway (check META_APP_SECRET)')
      }

      const body = req.body
      // Every delivery is recorded (app_settings 'meta_webhook_log', last 20): the Lead Center and /connect show when
      // Meta last reached us — a webhook that stopped arriving is visible instead of silent
      await logWebhookEvent({ object: body?.object || null, changes: (body?.entry || []).flatMap(e => (e.changes || []).map(c => ({ field: c.field, page: c.value?.page_id || e.id || null, leadgen: c.value?.leadgen_id || null }))) }).catch(() => {})
      // Messenger / Instagram messages of the office's pages → the social inbox (a failure never blocks a lead below)
      const socialEvents = parseSocialHook(body)
      if (socialEvents.length) await storeSocialEvents(socialEvents).catch(e => console.error('[social] store:', cleanGraphErr(e)))
      if (body?.object !== 'page') return res.status(200).json({ status: socialEvents.length ? 'social' : 'ignored', reason: 'not a page event' })

      const client = sb()
      for (const entry of body.entry || []) {
        for (const change of entry.changes || []) {
          if (change.field !== 'leadgen') continue
          const { leadgen_id, page_id } = change.value || {}
          if (!leadgen_id) continue
          // Only the office's own pages (META_PAGE_IDS): the token may manage other pages too, and their leads must
          // never get an Afik Hanahal welcome
          const ownPages = resolvePageIds({})
          if (ownPages.length && page_id && !ownPages.includes(String(page_id))) { console.warn(`[MetaLeads] lead ${leadgen_id} from page ${page_id} ignored (not ours)`); continue }

          const pageToken = await getPageToken(page_id)

          let leadData, campaignName = '', formName = ''
          // Meta can send the webhook while the lead is still being processed ("Pending" in the testing tool), so a
          // read is retried for ~5 s; a lead that still can't be read is noted in the webhook log and fetched through
          // the forms right away (below). A single Lead has no page_id field — asking for it made every read fail
          // with #100 until October 2026.
          let fetchErr = null
          for (const wait of [0, 1500, 3000]) {
            if (wait) await new Promise(r => setTimeout(r, wait))
            try { leadData = await graphGet(`/${leadgen_id}?fields=id,created_time,field_data,campaign_id,ad_id,form_id`, pageToken); fetchErr = null; break }
            catch (e) { fetchErr = e }
          }
          if (!leadData) {
            const msg = String(fetchErr?.message || 'fetch failed').replace(/access_token=[^&\s"]+/g, '').slice(0, 300)
            console.error('[MetaLeads] fetch lead:', msg)
            // Fallback: read the page's leads of the last 15 minutes through the forms (the path the sync uses) —
            // saves and welcomes this lead now instead of at the next tick
            const errs = [], stats = {}
            try { await syncOnePage(page_id || resolvePageIds({})[0], client, errs, { sinceSec: Math.floor(Date.now() / 1000) - 900, stats }) } catch (e) { errs.push(e.message) }
            await noteWebhookError(leadgen_id, `${msg}${stats.new ? ` → saved by fallback sync (${stats.new})` : errs.length ? ` → fallback: ${String(errs[0]).replace(/access_token=[^&\s"]+/g, '').slice(0, 160)}` : ' → fallback found nothing'}`).catch(() => {})
            continue
          }

          if (leadData.campaign_id) {
            // Campaign objects are ad-account-scoped → use the System User token (has ads access).
            try { campaignName = (await graphGet(`/${leadData.campaign_id}?fields=name`, META_PAGE_ACCESS_TOKEN)).name || '' } catch {}
          }
          if (leadData.form_id) {
            try { formName = (await graphGet(`/${leadData.form_id}?fields=name`, pageToken)).name || '' } catch {}
          }

          const parsed = parseFieldData(leadData.field_data)
          const phone  = normalizePhone(parsed.phone)
          // a Latin name is saved in Hebrew ("Ronen Cohen" → "רונן כהן", "Bechar Eddie" → "אדי בכר"); a name no list knows is
          // proofread by Claude first (lib/name-proof.js, ≤ 8 s); raw_fields keep it as typed
          const name   = await properHebrewName(parsed.name || '')
          const email  = parsed.email || ''

          // Atomic claim: plain INSERT (not upsert). If this leadgen_id already
          // exists we get a 23505 unique-violation — meaning this is a Meta webhook
          // RETRY (Meta re-delivers if it didn't get our 200 fast enough) or the
          // client sync already saved it. In that case we skip ALL notifications so
          // the admin is never emailed/pinged twice for the same lead.
          const { data: inserted, error: insErr } = await client
            .from('meta_leads')
            .insert({
              leadgen_id, name, email, phone,
              campaign_id: leadData.campaign_id || null, campaign_name: campaignName,
              ad_id: leadData.ad_id || null, form_id: leadData.form_id || null, form_name: formName,
              raw_fields: leadData.field_data || [], page_id: page_id || null,
              ...(leadData.created_time && !isNaN(Date.parse(leadData.created_time)) ? { created_at: new Date(leadData.created_time).toISOString() } : {}),
              status: 'new',
            })
            .select('id').single()

          if (insErr) {
            if (insErr.code === '23505' || /duplicate key|already exists/i.test(insErr.message || '')) {
              console.log(`[MetaLeads] ${leadgen_id} already saved — skipping duplicate notification`)
              continue
            }
            console.error('[MetaLeads] insert:', insErr); continue
          }

          const leadId    = inserted?.id
          // Welcome: the same template, on/off switch and office WhatsApp number (Green API) as website leads
          // (admin tab "אוטומציות"), logged in automation_log — see welcomeMetaLead
          await welcomeMetaLead(client, { id: leadId, name, phone, campaign: campaignName || formName })
          await mirrorToCRM(client, leadgen_id)
          contactNow()   // "ויקי · הנרייטה סאלד 22-24" in the office phone's WhatsApp right away (it waited for the next tick)

          // ── Admin notification via Green API ──────────────────────────────
          {
            const displayPhone = phone ? (phone.startsWith('972') ? '0' + phone.slice(3) : phone) : '—'
            const now = new Date().toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
            // Extract free-text message field if present in the lead form
            const msgField = (leadData.field_data || []).find(f =>
              ['message','msg','הודעה','תיאור','description','comments','comment','text'].some(k =>
                (f.name || '').toLowerCase().includes(k)
              )
            )
            const msgText = msgField ? (Array.isArray(msgField.values) ? msgField.values[0] : msgField.value) || '' : ''
            const notifyLines = [
              '🔔 ליד חדש',
              `שם: ${name || '—'}`,
              `טלפון: ${displayPhone}`,
              email ? `אימייל: ${email}` : null,
              `קמפיין: ${campaignName || formName || '—'}`,
              msgText ? `הודעה: ${msgText}` : null,
              ...cleanAnswers(metaFormAnswers(leadData.field_data || [], 'he')).filter(x => x.a !== msgText).map(x => `${x.q}: ${x.a}`),
              `התקבל: ${now}`,
            ].filter(Boolean).join('\n')
            // AWAIT both — fire-and-forget here was being killed by Vercel as
            // soon as the response was flushed, so the admin never got pinged.
            await Promise.allSettled([
              sendGreenNotify(BUSINESS_NOTIFY_CHATID, notifyLines),
              sendMetaLeadEmail({ name, phone, email, campaign: campaignName || formName, form: formName, message: msgText, ts: now, fields: leadData.field_data }),
            ]).then(rs => rs.forEach((r, i) => {
              const lbl = i === 0 ? 'admin-wa' : 'admin-email'
              if (r.status === 'rejected') console.error(`[${lbl}] crashed:`, r.reason?.message || r.reason)
            }))
          }

          // Legacy: notify via Meta Business WA API if token is configured
          if (WA_META_TOKEN && META_NOTIFY_PHONE) {
            const displayPhone = phone ? (phone.startsWith('972') ? '0' + phone.slice(3) : phone) : '—'
            const now = new Date().toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
            const notifyMsg = [
              '🔔 ליד חדש נכנס!',
              '',
              `👤 שם: ${name || '—'}`,
              `📞 טלפון: ${displayPhone}`,
              email ? `📧 אימייל: ${email}` : null,
              `📣 קמפיין: ${campaignName || formName || '—'}`,
              `📅 ${now}`,
            ].filter(Boolean).join('\n')
            await sendWA(META_NOTIFY_PHONE, notifyMsg)
          }
        }
      }
    } catch (err) {
      console.error('[MetaLeads] unhandled:', err)
      if (!res.headersSent) return res.status(200).json({ status: 'error', error: err.message })
      return
    }
    // ALL processing done — only NOW respond. Meta will accept this 200.
    if (!res.headersSent) return res.status(200).json({ status: 'ok' })
    return
  }

  return res.status(405).json({ error: 'Method not allowed' })
}

async function handleLeads(req, res) {
  if (req.method === 'PATCH') {
    if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
    const { id, status, notes, call_time, deleted_at, wa_sent, name } = req.body || {}
    if (!id) return res.status(400).json({ error: 'id required' })
    const updates = {}
    // a new name (the Lead Center's name editor): the CRM copy and the chats tab's names follow
    const newName = typeof name === 'string' ? name.replace(/\s+/g, ' ').trim().slice(0, 80) : ''
    if (typeof name === 'string' && !newName) return res.status(400).json({ error: 'name required' })
    if (newName) updates.name = newName
    // the Lead Center saw our messages in the lead's WhatsApp chat (sent from the chats tab, say): mark it contacted
    if (wa_sent === true) updates.wa_sent = true
    if (status     !== undefined) updates.status     = status
    if (notes      !== undefined) updates.notes      = notes
    if (call_time  !== undefined) updates.call_time  = call_time
    if (deleted_at !== undefined) updates.deleted_at = deleted_at  // null = restore, ISO string = soft-delete
    if (!Object.keys(updates).length) return res.status(400).json({ error: 'nothing to update' })
    const { error } = await sb().from('meta_leads').update(updates).eq('id', id)
    if (error) return res.status(500).json({ error: error.message })
    let crm = null
    if (newName) {
      nameCache.at = 0                                   // the chats tab reads names from the leads: refresh on the next poll
      const mirror = await findMirror(sb(), id).catch(() => null)
      if (mirror) {
        // the board reads crm_data over the columns, so an older crm_data.name would hide the new one
        const { data: row } = await sb().from('contacts').select('crm_data,name').eq('id', mirror.id).single()
        const cd = row?.crm_data || {}
        const originalName = cd.originalName || (row?.name && row.name !== newName ? row.name : undefined)   // what the lead typed
        const r = await sb().from('contacts').update({ name: newName, crm_data: { ...cd, name: newName, ...(originalName ? { originalName } : {}) } }).eq('id', mirror.id)
        crm = r.error ? { error: r.error.message } : { id: mirror.id }
      }
    }
    // …and the office phone's WhatsApp contacts (lib/wa-book.js)
    let wa = null
    if (newName) {
      const { data: ml } = await sb().from('meta_leads').select('phone').eq('id', id).single()
      if (ml?.phone) wa = await Auto.saveWaContact(ml.phone, newName).catch(e => ({ ok: false, error: e.message }))
    }
    return res.status(200).json({ ok: true, crm, wa })
  }

  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })
  if (!checkAuth(req))      return res.status(401).json({ error: 'Unauthorized' })
  if (!SUPABASE_URL)        return res.status(500).json({ error: 'SUPABASE_URL not configured in Vercel env vars' })
  if (!SUPABASE_KEY)        return res.status(500).json({ error: 'SUPABASE_SERVICE_KEY / SUPABASE_ANON_KEY not configured in Vercel env vars' })

  const client   = sb()
  const showDel  = req.query.deleted === '1'  // ?deleted=1 → archived leads only

  let query = client.from('meta_leads').select('*').order('created_at', { ascending: false })
  if (showDel) {
    query = query.not('deleted_at', 'is', null)
  } else {
    query = query.is('deleted_at', null)
  }

  const { data: leads, error } = await query
  if (error) {
    const msg = error.message || ''
    // Guide the user if the table simply doesn't exist yet
    if (msg.includes('does not exist') || msg.includes('relation')) {
      return res.status(500).json({ error: 'טבלת meta_leads לא קיימת — הרץ את ה-SQL ב-Supabase (ראה הוראות)' })
    }
    return res.status(500).json({ error: msg })
  }
  if (!leads?.length) return res.status(200).json({ leads: [] })

  const { data: msgs } = await client.from('meta_messages').select('lead_id').in('lead_id', leads.map(l => l.id))
  const countMap = {}
  for (const m of msgs || []) countMap[m.lead_id] = (countMap[m.lead_id] || 0) + 1

  return res.status(200).json({ leads: leads.map(l => ({ ...l, message_count: countMap[l.id] || 0 })) })
}

async function handleMessages(req, res) {
  if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  if (!SUPABASE_URL)   return res.status(500).json({ error: 'Supabase not configured' })

  const client = sb()

  if (req.method === 'GET') {
    const { lead_id } = req.query
    if (!lead_id) return res.status(400).json({ error: 'lead_id required' })
    const { data, error } = await client.from('meta_messages').select('*').eq('lead_id', lead_id).order('created_at', { ascending: true })
    if (error) return res.status(500).json({ error: error.message })
    return res.status(200).json({ messages: data || [] })
  }

  if (req.method === 'POST') {
    const { lead_id, message, image, file, fileName, quotedMessageId } = req.body || {}
    if (!lead_id || (!message && !image && !file)) return res.status(400).json({ error: 'lead_id and message required' })

    const { data: lead, error: leadErr } = await client.from('meta_leads').select('id,phone,wa_sent').eq('id', lead_id).single()
    if (leadErr || !lead)  return res.status(404).json({ error: 'Lead not found' })
    if (!lead.phone)       return res.status(400).json({ error: 'Lead has no phone number' })

    // From the office WhatsApp (Green API) — the same number as the welcome message, so the lead sees one conversation
    const sent = await Auto.sendText(lead.phone, String(message || '').slice(0, 4000), { image, file, fileName, quotedMessageId })
    if (!sent.ok) return res.status(502).json({ error: sent.error || 'send failed', quota: !!sent.quota })
    // a person wrote to this lead: the automations send it nothing more (manualContact in lib/automations-shared.js)
    waitUntil(Auto.markManual(lead.phone).catch(() => {}))
    const { data: newMsg, error: insertErr } = await client.from('meta_messages')
      .insert({ lead_id: lead.id, direction: 'out', message: [file ? `📎 ${String(fileName || 'קובץ').slice(0, 120)}` : '', message].filter(Boolean).join('\n') || '📷', wa_message_id: sent.idMessage || null })
      .select('*').single()
    if (insertErr) return res.status(500).json({ error: insertErr.message })
    if (!lead.wa_sent) await client.from('meta_leads').update({ wa_sent: true }).eq('id', lead.id).then(() => {}, () => {})
    return res.status(201).json({ message: newMsg })
  }

  return res.status(405).json({ error: 'Method not allowed' })
}

// Resolve all page IDs to sync:
// 1. ?page_id=X query param (single, for manual override)
// 2. META_PAGE_IDS env var (comma-separated list, e.g. "591701444021114,otherPageId")
// 3. META_PAGE_ID env var (single legacy)
function resolvePageIds(query) {
  if (query.page_id) return [query.page_id]
  const multi = (process.env.META_PAGE_IDS || '').split(',').map(s => s.trim()).filter(Boolean)
  if (multi.length) return multi
  const single = process.env.META_PAGE_ID || ''
  if (single) return [single]
  return []
}

async function syncOnePage(pageId, client, errors, { sinceSec = 0, stats = {} } = {}) {
  let totalSynced = 0, newLeads = 0
  const pageToken = await getPageToken(pageId)
  let formsData
  // limit=200: Graph's default page is 25 forms (the page has 23) — a new campaign's form must never fall off
  try { formsData = await graphGet(`/${pageId}/leadgen_forms?fields=id,name&limit=200`, pageToken) }
  catch (e) { errors.push(`Page ${pageId}: ${e.message}`); return 0 }

  for (const form of formsData.data || []) {
    let cursor = null, page = 1
    do {
      let url = `/${form.id}/leads?fields=id,created_time,field_data,campaign_id,ad_id,page_id`
      // A routine safety-net run reads only recent leads (the full history is the manual "סנכרון")
      if (sinceSec) url += `&filtering=${encodeURIComponent(JSON.stringify([{ field: 'time_created', operator: 'GREATER_THAN', value: sinceSec }]))}`
      if (cursor) url += `&after=${cursor}`
      let leadsData
      try { leadsData = await graphGet(url, pageToken) }
      catch (e) { errors.push(`Form ${form.id}: ${e.message}`); break }

      for (const lead of leadsData.data || []) {
        try {
          const parsed  = parseFieldData(lead.field_data)
          const phone   = normalizePhone(parsed.phone)
          const campaignName = await getCampaignName(lead.campaign_id)

          // Atomic claim: plain INSERT decides "is new". Success → genuinely new
          // (notify). 23505 unique-violation → already saved (a concurrent sync, or
          // the webhook got it first) → skip notify. This replaces the old racy
          // "pre-query existingIds" that double-notified when two syncs overlapped.
          const { error: insErr } = await client.from('meta_leads').insert({
            leadgen_id: lead.id, name: hebrewFullName(parsed.name || '') || null, email: parsed.email || null,
            phone: phone || null,
            campaign_id: lead.campaign_id || null, campaign_name: campaignName || null,
            ad_id: lead.ad_id || null,
            form_id: form.id, form_name: form.name || null,
            raw_fields: lead.field_data || [], page_id: lead.page_id || pageId, status: 'new',
            // the time the person left the details (a lead saved late keeps its real date in the Lead Center)
            ...(lead.created_time && !isNaN(Date.parse(lead.created_time)) ? { created_at: new Date(lead.created_time).toISOString() } : {}),
          })
          const isDuplicate = insErr && (insErr.code === '23505' || /duplicate key|already exists/i.test(insErr.message || ''))
          if (insErr && !isDuplicate) { errors.push(`Lead ${lead.id}: ${insErr.message}`); continue }
          const isNew = !insErr
          // a new lead's name that no list knows: proofread once (the welcome below reads the saved name)
          let properName = hebrewFullName(parsed.name || '')
          if (isNew) {
            const proofed = await properHebrewName(parsed.name || '')
            if (proofed && proofed !== properName) { properName = proofed; await client.from('meta_leads').update({ name: proofed }).eq('leadgen_id', lead.id) }
          }

          // Backfill: existing leads saved before campaign capture get their campaign
          // name filled in (only when still empty — cheap no-op once populated).
          if (isDuplicate && campaignName) {
            await client.from('meta_leads').update({ campaign_name: campaignName }).eq('leadgen_id', lead.id).is('campaign_name', null)
          }
          // Backfill: a lead saved long after it came in (a missed webhook) gets its real date back
          if (isDuplicate && lead.created_time && !isNaN(Date.parse(lead.created_time))) {
            const real = Date.parse(lead.created_time)
            await client.from('meta_leads').update({ created_at: new Date(real).toISOString() }).eq('leadgen_id', lead.id).gt('created_at', new Date(real + 3600e3).toISOString())
          }

          // For genuinely new leads: send WA to customer + admin (same as webhook handler)
          // Only a fresh lead (≤ 24 h old) is welcomed and announced. An older one the webhook missed (the token was dead
          // for months) is saved quietly — a "thanks for leaving your details" weeks later, and a burst of office
          // notifications, would do more harm than good. It shows up in the Lead Center as usual.
          const ageH = (Date.now() - Date.parse(lead.created_time || '')) / 36e5
          const fresh = Number.isFinite(ageH) ? ageH <= 24 : false
          if (isNew && !fresh) stats.quiet = (stats.quiet || 0) + 1
          if (isNew && phone && fresh) {
            const displayPhone = phone.startsWith('972') ? '0' + phone.slice(3) : phone
            const now = new Date().toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
            const adminMsg = ['🔔 ליד חדש (sync)', `שם: ${properName || '—'}`, `טלפון: ${displayPhone}`,
              parsed.email ? `אימייל: ${parsed.email}` : null,
              `קמפיין: ${campaignName || form.name || '—'}`,
              ...cleanAnswers(metaFormAnswers(lead.field_data || [], 'he')).map(x => `${x.q}: ${x.a}`),
              `התקבל: ${now}`].filter(Boolean).join('\n')

            // AWAIT all three sends so the function isn't killed before they hit
            // the wire. Per-call timeouts inside sendGreenNotify keep total bounded.
            const { data: saved } = await client.from('meta_leads').select('id').eq('leadgen_id', lead.id).maybeSingle()
            const rs = await Promise.allSettled([
              welcomeMetaLead(client, { id: saved?.id, name: parsed.name || '', phone, campaign: campaignName || form.name }),
              sendGreenNotify(BUSINESS_NOTIFY_CHATID, adminMsg),
              sendMetaLeadEmail({ name: properName || parsed.name, phone, email: parsed.email, campaign: campaignName || form.name, form: form.name, ts: now, fields: lead.field_data }),
            ])
            rs.forEach((r, i) => {
              const lbl = ['lead-wa', 'admin-wa', 'admin-email'][i]
              if (r.status === 'rejected') console.error(`[sync/${lbl}] crashed:`, r.reason?.message || r.reason)
            })

          }

          if (isNew) { newLeads++; await mirrorToCRM(client, lead.id, { quiet: !fresh }); if (fresh) contactNow() }
          totalSynced++
        } catch (e) { errors.push(`Lead ${lead.id}: ${e.message}`) }
      }

      cursor = leadsData.paging?.next ? leadsData.paging?.cursors?.after : null
      page++
    } while (cursor && page < 20)
  }
  stats.new = (stats.new || 0) + newLeads
  return totalSynced
}

// Welcome a Meta lead through the automations engine and record it on the lead (wa_sent + the thread)
async function welcomeMetaLead(client, { id, name, phone, campaign }) {
  if (!phone) return { ok: false, skipped: 'no phone' }
  const r = await Auto.welcomeExternalLead({ id, name, phone, prop_title: '', source: 'meta', campaignName: campaign || '' }, { source: 'meta' })
  if (r.ok && id) {
    await client.from('meta_messages').insert({ lead_id: id, direction: 'out', message: r.text, wa_message_id: r.idMessage || null }).then(() => {}, () => {})
    await client.from('meta_leads').update({ wa_sent: true }).eq('id', id).then(() => {}, () => {})
  }
  if (!r.ok && !r.skipped) console.error(`[MetaLeads] welcome to ${phone} failed: ${r.error}`)
  return r
}

// Every Meta lead also goes into the CRM (contacts = admin "לידים" and the bulk-send audience) — lib/meta-crm.js.
// quiet = a lead saved late (older than 24 h): no CRM follow-ups are proposed for it.
const META_CRM_FIELDS = 'id,leadgen_id,name,email,phone,campaign_name,form_name,raw_fields,status,notes,call_time,wa_sent,created_at,deleted_at'
async function mirrorToCRM(client, leadgenId, { quiet = false } = {}) {
  try {
    const { data: ml } = await client.from('meta_leads').select(META_CRM_FIELDS).eq('leadgen_id', String(leadgenId)).maybeSingle()
    if (!ml) return { skipped: 'not saved' }
    return await mirrorMetaLead(client, ml, { welcome: ml.wa_sent ? 'sent' : 'handled', quiet })
  } catch (e) { console.error('[MetaLeads] CRM copy failed:', e.message); return { error: e.message } }
}

// Safety net for the webhook: the last `hours` of leads from every lead form, saved + welcomed like a webhook
// lead (idempotent — a lead already saved is skipped). Run by auto-tick (external pinger), the panel's auto-run
// and the daily cron. → { pages, new, synced, errors? }
async function syncRecentMetaLeads({ hours = 48 } = {}) {
  if (!META_PAGE_ACCESS_TOKEN || !SUPABASE_URL) return { skipped: 'not configured' }
  const pageIds = resolvePageIds({})
  if (!pageIds.length) return { skipped: 'no page ids' }
  const client = sb(), errors = [], stats = {}
  let synced = 0
  const sinceSec = Math.floor(Date.now() / 1000) - hours * 3600
  for (const pageId of pageIds) synced += await syncOnePage(pageId, client, errors, { sinceSec, stats })
  return { pages: pageIds.length, new: stats.new || 0, synced, ...(errors.length ? { errors: errors.slice(0, 5) } : {}) }
}

// ── GET /api/meta/connect (admin) → is everything a new lead needs connected? (no secrets in the answer)
//   Meta: the token, the pages it manages, each page's webhook subscription for `leadgen`, its lead forms and the
//   newest lead on Meta vs in our table; the ad accounts it sees (and whether ?account= is one of them) with their
//   campaigns. Green API: the WhatsApp instance state and number. Automations: the welcome rule and its text.
//   ?fix=1 subscribes every page that isn't subscribed to `leadgen` (so new leads reach the webhook).
async function handleConnect(req, res) {
  if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  res.setHeader('Cache-Control', 'no-store')
  const out = { at: new Date().toISOString(), meta: {}, green: null, welcome: null, db: {} }
  const g = (p, tok = META_PAGE_ACCESS_TOKEN) => graphGet(p, tok)
  // Token
  try { const me = await g('/me?fields=id,name'); out.meta.token = { ok: true, id: me.id, name: me.name } }
  catch (e) {
    const msg = String(e.message).replace(/access_token=[^&\s"]+/g, 'access_token=…')
    // 190 = the token itself is dead (password change, expiry, revoked) → a new token is needed, nothing else helps
    out.meta.token = { ok: false, reason: /"code":190/.test(msg) ? 'invalid_token' : 'error', error: msg.slice(0, 300) }
  }
  // Quick mode (admin home tile, daily cron alert): the token and the configured pages' leadgen subscription only
  if (req.query.quick) {
    out.meta.configuredPages = resolvePageIds({})
    if (out.meta.token.ok) {
      out.meta.pageChecks = []
      for (const pid of out.meta.configuredPages.slice(0, 3)) {
        try { const subs = await g(`/${pid}/subscribed_apps`, await getPageToken(pid)); out.meta.pageChecks.push({ id: pid, leadgenSubscribed: (subs.data || []).some(a => (a.subscribed_fields || []).includes('leadgen')) }) }
        catch (e) { out.meta.pageChecks.push({ id: pid, error: String(e.message).replace(/access_token=[^&\s"]+/g, '').slice(0, 200) }) }
      }
    }
    try { const { data } = await sb().from('meta_leads').select('created_at').order('created_at', { ascending: false }).limit(1); out.db.newestMetaLead = data?.[0]?.created_at || null } catch {}
    const wl = await readWebhookLog()
    out.webhook = wl ? { last: wl.last, count: wl.count || 0, lastLead: (wl.events || []).find(e => (e.changes || []).some(c => c.field === 'leadgen'))?.at || null } : { last: null, count: 0 }
    if (req.query.green) out.green = await Auto.greenStatus().then(g => ({ state: g.state, phone: g.phone || '' })).catch(e => ({ state: 'error', error: e.message }))
    try { const { cfg } = await Auto.loadConfig(); out.welcome = { enabled: !!cfg.enabled, mode: cfg.rules.welcome.mode } } catch {}
    out.ok = !!out.meta.token.ok && (out.meta.pageChecks || []).every(p => p.leadgenSubscribed)
    return res.status(200).json(out)
  }
  // Pages the token manages + the configured ones
  const configured = resolvePageIds({})
  out.meta.configuredPages = configured
  try { const acc = await g('/me/accounts?fields=id,name,tasks&limit=50'); out.meta.pages = (acc.data || []).map(p => ({ id: p.id, name: p.name })) }
  catch (e) { out.meta.pagesError = e.message.slice(0, 200) }
  // Token details (type, expiry, scopes) — so a token that will die in 60 days is visible now
  try {
    const dbg = await g(`/debug_token?input_token=${encodeURIComponent(META_PAGE_ACCESS_TOKEN)}`)
    const d = dbg.data || {}
    out.meta.token.type = d.type; out.meta.token.app = d.application
    out.meta.token.expires = d.expires_at ? new Date(d.expires_at * 1000).toISOString() : 'never'
    out.meta.token.dataAccessExpires = d.data_access_expires_at ? new Date(d.data_access_expires_at * 1000).toISOString() : null
    out.meta.token.scopes = d.scopes || []
    out.meta.token.missing = ['leads_retrieval', 'pages_manage_metadata', 'pages_show_list', 'pages_read_engagement', 'ads_read'].filter(s => !(d.scopes || []).includes(s))
  } catch (e) { out.meta.token.debugError = e.message.replace(/input_token=[^&\s"]+|access_token=[^&\s"]+/g, '').slice(0, 160) }
  // Pages that aren't the office's but were subscribed to our app (?unsub=id,id): unsubscribe
  const unsub = String(req.query.unsub || '').split(',').map(s => s.trim()).filter(id => /^\d+$/.test(id) && !configured.includes(id))
  if (unsub.length) {
    out.meta.unsubscribed = []
    for (const pid of unsub) {
      try {
        const tok = await getPageToken(pid)
        const r = await fetch(`https://graph.facebook.com/v20.0/${pid}/subscribed_apps?access_token=${tok}`, { method: 'DELETE', signal: AbortSignal.timeout(15000) })
        out.meta.unsubscribed.push({ id: pid, result: r.ok ? 'removed' : `HTTP ${r.status}: ${(await r.text()).replace(/access_token=[^&\s"]+/g, '').slice(0, 160)}` })
      } catch (e) { out.meta.unsubscribed.push({ id: pid, error: e.message.slice(0, 160) }) }
    }
  }
  const pageIds = [...new Set([...configured, ...(out.meta.pages || []).map(p => p.id)])]
  out.meta.pageChecks = []
  for (const pid of pageIds.slice(0, 6)) {
    const pc = { id: pid }
    try {
      const tok = await getPageToken(pid)
      try { pc.name = (await g(`/${pid}?fields=name`, tok)).name } catch {}
      const subs = await g(`/${pid}/subscribed_apps`, tok)
      pc.apps = (subs.data || []).map(a => ({ id: a.id, name: a.name, fields: a.subscribed_fields || [] }))
      pc.leadgenSubscribed = pc.apps.some(a => (a.fields || []).includes('leadgen'))
      pc.ours = configured.includes(pid)
      if (req.query.fix && !pc.leadgenSubscribed && pc.ours) {   // only the office's own pages
        const r = await fetch(`https://graph.facebook.com/v20.0/${pid}/subscribed_apps?subscribed_fields=leadgen&access_token=${tok}`, { method: 'POST', signal: AbortSignal.timeout(15000) })
        pc.fix = r.ok ? 'subscribed' : `HTTP ${r.status}: ${(await r.text()).replace(/access_token=[^&\s"]+/g, '').slice(0, 200)}`
        if (r.ok) pc.leadgenSubscribed = true
      }
      const forms = await g(`/${pid}/leadgen_forms?fields=id,name,status,leads_count,created_time&limit=200`, tok)
      pc.formsTotal = (forms.data || []).length
      // forms with leads, plus any form created in the last 30 days (a new campaign's form shows up before its first lead)
      pc.forms = (forms.data || []).filter(f => f.leads_count > 0 || Date.now() - Date.parse(f.created_time || 0) < 30 * 864e5).map(f => ({ id: f.id, name: f.name, status: f.status, leads: f.leads_count, created: f.created_time }))
      // Newest lead on Meta's side across the active forms
      let newest = null
      for (const f of (forms.data || []).filter(f => f.status === 'ACTIVE').sort((a, b) => String(b.created_time).localeCompare(String(a.created_time))).slice(0, 12)) {
        try { const l = await g(`/${f.id}/leads?fields=id,created_time&limit=1`, tok); const t = l.data?.[0]?.created_time; if (t && (!newest || t > newest)) newest = t } catch {}
      }
      pc.newestLeadOnMeta = newest
    } catch (e) { pc.error = String(e.message).replace(/access_token=[^&\s"]+/g, '').slice(0, 300) }
    out.meta.pageChecks.push(pc)
  }
  // Ad accounts + the one the office runs campaigns from
  const want = String(req.query.account || '').replace(/\D/g, '')
  try {
    const ad = await g('/me/adaccounts?fields=id,account_id,name,account_status,currency&limit=50')
    out.meta.adAccounts = (ad.data || []).map(a => ({ id: a.account_id, name: a.name, status: a.account_status }))
    if (want) out.meta.wantedAccount = { id: want, visible: out.meta.adAccounts.some(a => a.id === want) }
    const acct = want || out.meta.adAccounts[0]?.id
    if (acct) {
      try {
        const c = await g(`/act_${acct}/campaigns?fields=name,objective,effective_status,daily_budget&limit=30`)
        out.meta.campaigns = (c.data || []).map(x => ({ name: x.name, objective: x.objective, status: x.effective_status }))
      } catch (e) { out.meta.campaignsError = e.message.replace(/access_token=[^&\s"]+/g, '').slice(0, 200) }
    }
  } catch (e) { out.meta.adAccountsError = e.message.replace(/access_token=[^&\s"]+/g, '').slice(0, 200) }
  // Green API + the welcome rule
  out.green = await Auto.greenStatus().catch(e => ({ state: 'error', error: e.message }))
  if (out.green && out.green.instance) out.green.instance = String(out.green.instance).slice(0, 4) + '…'
  try {
    const { cfg, saved } = await Auto.loadConfig({ fresh: true })
    const w = cfg.rules.welcome
    const tpl = getTemplate(cfg, w.templateId)
    out.welcome = { enabled: !!cfg.enabled, mode: w.mode, saved, template: w.templateId, preview: String((tpl && tpl.he) || '').slice(0, 300) }
  } catch (e) { out.welcome = { error: e.message } }
  // Our side
  try {
    const { data } = await sb().from('meta_leads').select('created_at').order('created_at', { ascending: false }).limit(1)
    out.db.newestMetaLead = data?.[0]?.created_at || null
  } catch {}
  out.webhookUrl = 'https://www.afikhanahal.co.il/api/meta/webhook'
  out.webhook = await readWebhookLog()
  return res.status(200).json(out)
}

// POST /api/meta/lead-welcome { id, text?, templateId? } (admin) → send the welcome to one Meta lead now (the Lead Center):
// the configured welcome template, or the wording picked from the template library there
async function handleLeadWelcome(req, res) {
  if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  const { id, text, templateId, image } = req.body || {}
  if (!id) return res.status(400).json({ error: 'id required' })
  if (text != null && (typeof text !== 'string' || !text.trim() || text.length > 4000)) return res.status(400).json({ error: 'invalid text' })
  const client = sb()
  const { data: lead } = await client.from('meta_leads').select('id,name,phone,campaign_name,form_name').eq('id', id).maybeSingle()
  if (!lead) return res.status(404).json({ error: 'lead not found' })
  if (!lead.phone) return res.status(400).json({ error: 'no phone' })
  // The button means "send it now", whatever the automatic rule's mode
  const r = await Auto.welcomeExternalLead({ id: lead.id, name: lead.name || '', phone: lead.phone, source: 'meta', campaignName: lead.campaign_name || lead.form_name || '' }, { source: 'meta', force: true, text: text || '', templateId: typeof templateId === 'string' ? templateId : '', ...(typeof image === 'string' ? { image } : {}) })
  if (r.ok) {
    waitUntil(Auto.markManual(lead.phone).catch(() => {}))
    await client.from('meta_messages').insert({ lead_id: lead.id, direction: 'out', message: r.text, wa_message_id: r.idMessage || null }).then(() => {}, () => {})
    await client.from('meta_leads').update({ wa_sent: true }).eq('id', lead.id).then(() => {}, () => {})
  }
  return res.status(r.ok ? 200 : 502).json(r)
}

// POST /api/meta/lead-to-crm { id } (admin) → the Meta lead's CRM row (copied now if it isn't there yet)
// POST /api/meta/crm-sync (admin) → copy every Meta lead that isn't in the CRM yet, quietly (no messages)
async function handleMetaCRM(req, res, path) {
  if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  const client = sb()
  try {
    if (path === 'crm-sync') return res.status(200).json({ ok: true, ...(await backfillMetaLeads(client)) })
    const id = (req.body || {}).id
    if (!id) return res.status(400).json({ error: 'id required' })
    const { data: ml } = await client.from('meta_leads').select(META_CRM_FIELDS).eq('id', id).maybeSingle()
    if (!ml) return res.status(404).json({ error: 'lead not found' })
    const r = await mirrorMetaLead(client, { ...ml, deleted_at: null }, { welcome: ml.wa_sent ? 'sent' : 'handled' })
    return res.status(r.id ? 200 : 422).json(r)
  } catch (e) { return res.status(500).json({ error: e.message }) }
}

async function handleSync(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })
  // Accept either a Bearer token (admin UI) OR a ?key= query param, so an external
  // cron service (e.g. cron-job.org) can trigger near-real-time lead sync with a
  // single plain URL — no custom headers needed.
  if (!checkAuth(req) && !adminKeyOk(req.query.key)) return res.status(401).json({ error: 'Unauthorized' })
  if (!META_PAGE_ACCESS_TOKEN) return res.status(500).json({ error: 'META_PAGE_ACCESS_TOKEN not configured' })
  if (!SUPABASE_URL)        return res.status(500).json({ error: 'Supabase not configured' })

  const pageIds = resolvePageIds(req.query)
  if (!pageIds.length) return res.status(400).json({ error: 'No page IDs configured. Set META_PAGE_IDS or META_PAGE_ID in Vercel env vars.' })

  const client = sb()
  let totalSynced = 0
  const errors = []

  const stats = {}
  for (const pageId of pageIds) {
    totalSynced += await syncOnePage(pageId, client, errors, { stats })
  }

  return res.status(200).json({
    synced: totalSynced, new: stats.new || 0, savedQuietly: stats.quiet || 0,
    pages: pageIds.length,
    page_ids: pageIds,
    errors: errors.length ? errors : undefined,
  })
}

// ── WhatsApp automations (admin tab "אוטומציות") ──────────────────────────────
//  GET  auto-config            → { config, storage, green }
//  POST auto-config {config}   → save
//  POST auto-run               → execute due automatic rules, return the approval queue
//  POST auto-send {items}      → send approved / manual messages (≤25 per call)
//  POST auto-skip {leadId, ruleKey}
//  POST auto-optout {leadId, optOut}
//  POST auto-test {text, phone?}
//  GET  auto-log · GET auto-leads · GET auto-status · GET auto-health
//  GET  auto-jobs · POST auto-job {job} · POST auto-job-cancel {id} · POST auto-job-delete {id}
//  GET  auto-tick?key=…       → a run triggered by an external pinger (e.g. cron-job.org every 5 minutes)
// the database scheduler's key (app_settings.remind_key); re-read at most once a minute, so a wrong key can't make us read it
let remindKey = { v: '', at: 0 }
async function remindKeyValid(key) {
  if (!key || key.length < 32) return false
  if (key !== remindKey.v && Date.now() - remindKey.at > 60e3) {
    remindKey = { v: String((await Auto.getSetting('remind_key').catch(() => ({ value: '' }))).value || ''), at: Date.now() }
  }
  if (!remindKey.v || key.length !== remindKey.v.length) return false
  return crypto.timingSafeEqual(Buffer.from(key), Buffer.from(remindKey.v))
}
// every lead's Hebrew name in the office phone's WhatsApp contacts (lib/lead-contact-sync.js)
const OFFICE_TAILS9 = [String(process.env.BUSINESS_NOTIFY_CHATID || '972559811814').replace(/\D/g, '').slice(-9), '559811814']
const contactDeps = () => { let book = null; return { phoneBook: () => (book ||= Auto.phoneBook().then(b => { if (!b?.size) book = null; return b })), saveWaContact: (p, n) => Auto.saveWaContact(p, n), officeTails: OFFICE_TAILS9,
  // the project goes into the contact's name ("ויקי · הנרייטה סאלד 22-24") unless the office switched it off (WhatsApp leads' settings)
  projects: async () => cleanProjects((await Auto.getSetting('lead_projects').catch(() => ({ value: null }))).value || []),
  projectInName: async () => (await WaIntel.getSettings(sb())).projectInName } }
/** a lead that just arrived → its Hebrew name (with the project) into the office phone's contacts at once, in the background */
// a pass of its own request, so the tick's minute isn't spent on it
async function kickPilot(host) {
  const due = await pilotDue(sb())
  if (due === 'deploy') return { deploy: await pilotDeploy(sb()).catch(() => 'error') }
  if (due === 'run') waitUntil(fetch(`https://${String(host || 'www.afikhanahal.co.il').split(',')[0].trim()}/api/meta/seo-pilot`, { method: 'POST', headers: { Authorization: `Bearer ${internalToken()}`, 'Content-Type': 'application/json' }, body: '{"run":true}', signal: AbortSignal.timeout(55000) }).catch(() => null))
  return { due: due || 'no' }
}
const contactNow = () => { if (SUPABASE_URL && SUPABASE_KEY) waitUntil(syncLeadContacts(sb(), contactDeps(), { hours: 1, max: 3, budgetMs: 12000 }).catch(() => null)) }   // one read of the phone's contacts per run, shared
/** first the names into Hebrew, then those names into WhatsApp (in this order, so a Latin name is never written to the phone) */
// a landing page's leads into their project (lib/source-project.js) — after the Hebrew names, before the phone's contacts
const sourceProjects = (opts = {}) => WaIntel.getSettings(sb()).catch(() => ({})).then(st => assignSourceProjects(sb(), { projectInName: st.projectInName !== false, ...opts }))
const hebrewThenWhatsApp = () => (SUPABASE_URL && SUPABASE_KEY ? hebrewizeRecentNames(sb()).catch(() => null).then(h => sourceProjects({ hours: 72 }).catch(() => null).then(() => h)).then(h => syncLeadContacts(sb(), contactDeps(), { hours: 72, max: 4, budgetMs: 15000 }).catch(e => ({ error: e.message })).then(c => ({ hebrew: h, contacts: c }))) : Promise.resolve(null))
async function handleAutomations(req, res, action) {
  if (action === 'auto-tick') {
    const key = req.query?.key || (req.headers['authorization'] || '').replace(/^Bearer\s+/i, '')
    if (!Auto.tickKeyValid(key)) return res.status(401).json({ error: 'Unauthorized' })
    // ?booknames=dry|run: the office phone's full Hebrew contact names → the leads saved under a first name / in English (the same
    // person only — lib/wa-intel.js bookNameFix). Counts only: the lead-tick workflow's log is public.
    // ?agenttest=1 — the publishing agent end to end in test mode on the newest published property: nothing public (an unpublished
    // page post that is deleted, an Instagram container never published, no change on the site, a WhatsApp to the office line);
    // the answer = each platform's status, the ids it got and its verification lines
    const agentSummary = job => ({ job: job.id, property: job.propertyId, status: job.status, progress: job.progress, steps: Object.fromEntries(Object.entries(job.steps).map(([k, v]) => [k, { status: v.status, id: v.result?.id || '', url: v.result?.url || '', verify: (v.verify?.checks || []).map(c => `${c.ok ? '✓' : '✗'} ${c.he}`), error: v.error || '' }])), log: (job.log || []).map(l => `${l.platform || '-'}: ${l.text}`) })
    if (req.query?.agenttest === '1' && SUPABASE_URL && SUPABASE_KEY) {
      const list = ((await propStore().list({ publishedOnly: true }).catch(() => [])) || []).sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0))
      const pid = String(req.query.pid || list[0]?.id || '')
      if (!pid) return res.status(200).json({ ok: false, agenttest: { error: 'no published property' } })
      const deps = agentDeps()
      const pinfo = (await Mkt.state(sb(), pid).catch(() => null))?.price
      const r = await Agent.start(sb(), pid, { platforms: ['site', 'fb_page', 'instagram', 'fb_market', 'yad2', 'gbp', 'whatsapp'], mode: 'batch', test: true, by: 'agent-test', showPrice: req.query.price === 'hide' || req.query.price === 'show' ? req.query.price : (pinfo?.mode || 'show') }, deps)
      if (r.error) return res.status(200).json({ ok: false, agenttest: { error: r.error } })
      const job = (await Agent.advance(sb(), r.job.id, deps, { budgetMs: 25000 })).job || r.job
      return res.status(200).json({ ok: true, agenttest: agentSummary(job) })
    }
    // ?wacat=check | run — the WhatsApp Business catalog (lib/wa-catalog-server.js): what is in it / would change (counts), or a run now
    if ((req.query?.wacat === 'check' || req.query?.wacat === 'run') && SUPABASE_URL && SUPABASE_KEY) {
      const r = await Catalog.syncCatalog(catalogDeps(), { dry: req.query.wacat === 'check', budgetMs: 40000, max: 6 }).catch(e => ({ ok: false, error: e.message }))
      const v = await Catalog.catalogView(catalogDeps()).catch(() => null)
      const by = {}; for (const x of v?.rows || []) by[x.status] = (by[x.status] || 0) + 1
      return res.status(200).json({ ok: r.ok !== false, wacat: { totals: r.totals, work: (r.work || []).map(w => w.op), ran: (r.ran || []).map(x => ({ op: x.op, ok: x.ok, error: x.error || '' })), left: r.left, skipped: r.skipped, error: r.error, catalog: v?.catalog, status: by, mode: v?.settings?.mode, offers: (v?.rows || []).filter(x => ['offer', 'pending', 'linked', 'in'].includes(x.status)).map(x => `${x.status}: ${x.title}${x.linkedTo ? ` ← ${x.linkedTo}` : ''}`) } })
    }
    // ?tplimg=… — a template's picture per project (lib/automations-shared.js templateImage), from the Lead tick workflow:
    //   check[|<id>]          the templates with a picture (+ the one asked about in full) and the projects the leads are in
    //   set|<id>|<project>|<https url>   that project's leads get this picture with the template
    //   owner|<id>|<project>  the template's own picture belongs to that project ('' = every lead)
    //   unset|<id>|<project>
    // ?tplimg=props[|run] — the ready answers of every property: how many, per property, what its record lacks (public facts only)
    if (/^props(\|run)?$/.test(String(req.query?.tplimg || ''))) {
      const r = await syncPropTemplates({ dry: req.query.tplimg !== 'props|run' })
      const { cfg } = await Auto.loadConfig({ fresh: true }), all = templateList(cfg)
      return res.status(200).json({ ok: !!r.ok, tplimg: { error: r.error || '', changed: r.changed, closed: (r.closed || []).length, hidden: (cfg.hiddenProjects || []).length, inChats: all.filter(t => t.pid).length,
        properties: (r.items || []).map(i => ({ pid: i.pid, project: i.priv ? '(address hidden on the site)' : i.project, label: i.label, own: all.filter(t => !t.pid && t.project === i.project).length, priceToCheck: all.filter(t => !t.pid && t.project === i.project && priceClash(t, cfg)).length, facts: i.vars.he, missing: i.gaps })) } })
    }
    // ?tpladd=1 + body { templates: [{ id, cat, project, he_title, en_title, he, en, image? }] } — ready-made templates for a
    // property / project, written into the office's library (the same withTemplate() as the editors; the same id again = an update)
    if (req.query?.tpladd) {
      // body { swap: [{ id, l, from, to }] } — one phrase of a stored wording (the closing question, say); the picture, files, price and the
      // rest of the text stay. The wordings as they were are kept in app_settings.templates_before_swap
      if (Array.isArray(req.body?.swap)) {
        const { cfg } = await Auto.loadConfig({ fresh: true }), r = swapWording(cfg, req.body.swap.slice(0, 200))
        if (r.done.length) {
          const kept = (await Auto.getSetting('templates_before_swap'))?.value || {}
          await Auto.putSetting('templates_before_swap', { log: [{ at: new Date().toISOString(), before: r.before }, ...(kept.log || [])].slice(0, 10) })
          await Auto.saveConfig(r.cfg)
        }
        return res.status(200).json({ ok: true, tpladd: { done: r.done.length, skipped: r.skipped } })
      }
      // body { property: { id, word, swap: [{ f, from, to }], run } } — a phrase of a property's own text (lib/property-text.js); without `run` it only shows
      if (req.body?.property?.id) { const r = await savePropertyText(req.body.property); return res.status(200).json({ ok: !r.error, tpladd: r }) }
      // body { opening: { [project]: template id }, drop: [ids], types: { [property id]: 'דופלקס גן' } } — a project's own opening (what the box and the
      // automatic welcome start with), a ready answer it replaces, and what the messages call a property (setOpening, lib/template-edit.js)
      if (req.body?.opening) {
        const { cfg } = await Auto.loadConfig({ fresh: true }), r = setOpening(cfg, req.body), was = cfg.rules?.welcome || {}
        if (!r.cfg) return res.status(200).json({ ok: false, tpladd: { error: r.error } })
        await Auto.saveConfig(r.cfg)
        const sync = await syncPropTemplates({}).catch(e => ({ error: String(e?.message || e).slice(0, 80) }))
        const now = (await Auto.loadConfig({ fresh: true })).cfg
        return res.status(200).json({ ok: true, tpladd: { mode: was.mode, before: was.byProject || {}, after: now.rules?.welcome?.byProject || {}, general: [was.templateId, was.propTemplateId], picks: Object.fromEntries(Object.keys(req.body.opening).map(p => [p, welcomeTemplateId(now, { projectName: p, crm_data: { projectName: p } })])),
          names: Object.fromEntries(Object.keys(req.body.types || {}).map(id => [id, (now.propertyLib?.items || []).find(i => i.pid === id)?.vars?.he?.p_name || ''])), synced: !!sync.ok, error: sync.error || '' } })
      }
      const list = Array.isArray(req.body?.templates) ? req.body.templates.slice(0, 40) : []
      const cats = new Set(['welcome', 'contacted', 'interested', 'progress', 'followup', 'personal', 'deal', 'closing', 'general', 'answers', 'after'])
      const ok = t => /^[a-z0-9_]{3,40}$/.test(String(t?.id || '')) && cats.has(t.cat) && String(t.he || '').trim() && String(t.en || '').trim() && String(t.he_title || '').trim()
      const bad = list.filter(t => !ok(t)).map(t => String(t?.id || '?'))
      if (!list.length || bad.length) return res.status(200).json({ ok: false, tpladd: { error: list.length ? 'invalid templates' : 'no templates', bad } })
      let { cfg } = await Auto.loadConfig({ fresh: true })
      for (const t of list) cfg = withTemplate(cfg, { id: t.id }, { cat: t.cat, he: String(t.he).slice(0, 1500), en: String(t.en).slice(0, 1500), he_title: String(t.he_title).slice(0, 90),
        en_title: String(t.en_title || t.he_title).slice(0, 90), project: String(t.project || '').slice(0, 80), image: isImageUrl(t.image) ? t.image : '' })
      await Auto.saveConfig(cfg)
      const saved = getTemplate((await Auto.loadConfig({ fresh: true })).cfg, list[0].id)
      return res.status(200).json({ ok: !!saved, tpladd: { saved: list.length, ids: list.map(t => t.id), titles: list.map(t => t.he_title), check: !!saved } })
    }
    // ?tplimg=texts|<public key> — every wording the office's library stores, sealed for that key (the workflow's log is public)
    if (/^texts\|/.test(String(req.query?.tplimg || ''))) {
      const { cfg } = await Auto.loadConfig({ fresh: true })
      try { return res.status(200).json({ ok: true, tplimg: { sealed: seal(Object.entries(cfg.templates || {}).map(([tid, t]) => ({ id: tid, ...t })), String(req.query.tplimg).slice(6)) } }) }
      catch (e) { return res.status(200).json({ ok: false, tplimg: { error: String(e?.message || e).slice(0, 120) } }) }
    }
    if (req.query?.tplimg) {
      const [op, id = '', proj = '', url = ''] = String(req.query.tplimg).split('|').map(x => x.trim())
      // prop|<text> — the published facts of the properties whose title / street has <text> (for writing a property's templates)
      if (op === 'prop') {
        const all = (await propStore().list({}).catch(() => [])) || []
        const hit = all.filter(p => `${p.title || ''} ${p.street || ''} ${p.location || ''}`.includes(id)).slice(0, 5)
        const mine = templateList((await Auto.loadConfig({ fresh: true })).cfg).filter(t => String(t.project || '').includes(id))
        const tags = (await Auto.getSetting('asset_tags').catch(() => ({})))?.value || {}
        return res.status(200).json({ ok: true, tplimg: { props: hit.map(p => ({ id: p.id, title: p.title, street: p.street, city: p.location, neighborhood: p.neighborhood, price: p.price,
          rooms: p.rooms, size: p.size, balconySqm: p.balconySqm, floor: p.floor, totalFloors: p.totalFloors, parking: p.parkingCount || p.parking, elevator: p.elevator, safeRoom: p.safeRoom,
          storage: p.storage, condition: p.condition, entry: p.entryDate, published: p.published, status: p.status, category: p.category, description: String(p.description || '').slice(0, 900), images: (p.images || []).filter(isImageUrl).slice(0, 30), photoCats: tags[`p:${p.id}`] || null })),
          templates: mine.filter(t => !t.vars || /_price$/.test(t.id)).slice(0, 20).map(t => ({ id: t.id, title: t.he_title, image: t.image || '', saysPrice: /[\d,]{7,}|מיליון|\{p_price/.test(t.he || '') })),
          answer: hit.length === 1 && mine.find(t => t.id === `pt_${hit[0].id}_price`) ? ['he', 'en'].map(l => renderTemplate(mine.find(t => t.id === `pt_${hit[0].id}_price`), { name: '' }, {}, l)) : [] } })
      }
      const { cfg } = await Auto.loadConfig({ fresh: true })
      const tpl = id ? getTemplate(cfg, id) : null
      const show = t => t && { id: t.id, title: t.he_title, image: t.image || '', project: t.project || '', imageProject: t.imageProject || '', images: templateImages(t) }
      if (op === 'check') {
        const { data: rows } = await sb().from('contacts').select('source,prop_title,pn:crm_data->>projectName,cn:crm_data->>campaignName,ml:crm_data->>metaLeadId').limit(3000)
        const projects = {}
        for (const r of rows || []) { const p = leadProperty({ source: r.source, prop_title: r.prop_title, crm_data: { projectName: r.pn || '', campaignName: r.cn || '', metaLeadId: r.ml || '' } }); if (p) projects[p] = (projects[p] || 0) + 1 }
        const withPic = templateList(cfg).filter(t => t.image || Object.keys(templateImages(t)).length).map(show)
        const edited = Object.keys(cfg.templates || {}).filter(k => DEFAULT_TEMPLATES.some(t => t.id === k) && ['he', 'en'].some(l => { const o = officeEdit(k, cfg.templates[k])[l]; return o && o !== DEFAULT_TEMPLATES.find(t => t.id === k)[l] })).map(k => [k, ...['he', 'en'].map(l => oldHash(cfg.templates[k][l] || ''))])   // hashes only: the log is public
        return res.status(200).json({ ok: true, tplimg: { edited, template: show(tpl), withPicture: withPic, projects: Object.entries(projects).sort((a, b) => b[1] - a[1]).slice(0, 40) } })
      }
      if (!tpl) return res.status(200).json({ ok: false, tplimg: { error: 'no such template', id } })
      const images = { ...templateImages(tpl) }
      let imageProject = tpl.imageProject || ''
      if (op === 'set') { if (!proj || !isImageUrl(url)) return res.status(200).json({ ok: false, tplimg: { error: 'project and an https url are needed' } }); images[proj] = url }
      else if (op === 'unset') delete images[proj]
      else if (op === 'owner') imageProject = proj
      else return res.status(200).json({ ok: false, tplimg: { error: 'op = check | set | unset | owner' } })
      await Auto.saveConfig(withTemplate(cfg, tpl, { images, imageProject }))
      const after = getTemplate((await Auto.loadConfig({ fresh: true })).cfg, id)
      const sample = p => templateImage(after, { projectName: p })
      return res.status(200).json({ ok: true, tplimg: { template: show(after), picks: Object.fromEntries([...new Set([proj, imageProject, ...Object.keys(images)].filter(Boolean))].map(p => [p, sample(p)])), noProject: templateImage(after, {}) } })
    }
    // ?aiusage=<days> — what the Claude API cost per day and per feature (dollars, calls, tokens — no content)
    // ?aiusage=haiku — one tiny structured call on Haiku 5.5 the way the automatic reads send it (works? which code if not?)
    if (req.query?.aiusage === 'haiku') {
      const t0 = Date.now()
      const r = await claudeJson({ system: 'Return the Hebrew first name you are given, in standard Hebrew spelling.', user: 'Name: Ronen', schema: { type: 'object', properties: { first_he: { type: 'string' } }, required: ['first_he'], additionalProperties: false }, model: 'claude-haiku-5-5', effort: 'low', maxTokens: 800, timeout: 20000, feature: 'probe', auto: true })
      return res.status(200).json({ ok: !r.error, aiusage: { ok: !r.error, model: r.model || null, answer: r.data || null, code: r.code || null, error: r.error ? String(r.error).slice(0, 200) : null, ms: Date.now() - t0 } })
    }
    if (/^\d{1,2}$/.test(String(req.query?.aiusage || ''))) return res.status(200).json({ ok: true, aiusage: await AiUsage.usageReport(Number(req.query.aiusage) || 7) })
    // ?docs=check — the documents touched in the last 7 days: can the client sign each one now? (number, status, link on / off,
    // a reopen that can be undone, expiry, the last events — never a name or a phone). ?docs=restore:<number> — undo a reopen that
    // wasn't sent again (Docs.restoreDoc: the client's own link works again, nothing is sent).
    // ?leadmail=check:<h> · find:<h>[,<h>] · send:<h>:<lead ids> — the campaign email routes, privately: <h> = the first 16 hex of
    // sha256(lower-case address) or of a lead's normalized name / first name, so no address or name ever appears in the public workflow
    // input or log. send = the real lead emails (meta_leads rows) to that ONE route address (it must already be in a route), marked "[שליחה חוזרת]".
    // ?leadmail=sample:site|meta|both — the newest real lead's email again, with the current design, to the office address ONLY
    // (never a campaign's extra recipients); "[דוגמה לעיצוב]" in the subject. Answers counts only, never names.
    if (/^sample:(site|meta|both)$/.test(String(req.query?.leadmail || '')) && SUPABASE_URL && SUPABASE_KEY) {
      const which = String(req.query.leadmail).split(':')[1]
      const user = process.env.GMAIL_USER, pass = process.env.GMAIL_APP_PASSWORD
      const office = process.env.ADMIN_NOTIFY_EMAIL || user
      if (!user || !pass || !office) return res.status(200).json({ ok: false, leadmail: { error: 'mail not configured' } })
      const when = t => new Date(t || Date.now()).toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
      const out = {}
      if (which !== 'meta') {
        const { data: rows } = await sb().from('contacts').select('id,name,phone,email,message,prop_title,source,created_at,crm_data').order('created_at', { ascending: false }).limit(200)
        // a website form (the email the office gets for those), not a lead made from WhatsApp, by hand, a booking or Meta
        const isForm = r => !/^(meta|whatsapp|booking)$|^manual/.test(String(r.source || '')) && !r.crm_data?.metaLeadId && (r.phone || r.email)
        const l = (rows || []).find(r => isForm(r) && /^page_|site|website|contact|form/i.test(String(r.source || ''))) || (rows || []).find(isForm)
        if (!l) out.site = { ok: false, error: 'no website lead' }
        else {
          try {
            const { default: nodemailer } = await import('nodemailer')
            const tr = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user, pass: pass.replace(/\s+/g, '') } })
            const cd = l.crm_data || {}
            await tr.sendMail({ from: `"אפיק הנחל CRM" <${user}>`, to: office,
              subject: `[דוגמה לעיצוב] 🔔 ליד חדש: ${l.name || l.phone || 'אנונימי'}${l.prop_title ? ` · ${l.prop_title}` : ''}`,
              html: buildLeadEmailHtml({ name: l.name || cd.name, phone: l.phone, email: l.email, message: l.message || cd.msg, propTitle: l.prop_title,
                source: l.source, campaign: cd.origin?.utm?.utm_campaign || '', leadId: l.id, ts: when(l.created_at) }) })
            out.site = { ok: true, source: String(l.source || '').slice(0, 40) }
          } catch (e) { out.site = { ok: false, error: String(e.message || e).slice(0, 160) } }
        }
      }
      if (which !== 'site') {
        const { data: l } = await sb().from('meta_leads').select('*').order('created_at', { ascending: false }).limit(1).maybeSingle()
        if (!l) out.meta = { ok: false, error: 'no Meta lead' }
        else {
          const r = await sendMetaLeadEmail({ name: l.name, phone: l.phone, email: l.email, campaign: l.campaign_name || l.form_name, form: l.form_name, ts: when(l.created_at),
            fields: Array.isArray(l.raw_fields) ? l.raw_fields : [], only: [office], sample: true })
          out.meta = { ok: !!r?.ok, error: r?.error || '', extra: r?.extra ?? null }
        }
      }
      return res.status(200).json({ ok: Object.values(out).every(x => x.ok), leadmail: { sample: out, to: 'office only' } })
    }
    if (/^(check|find|send|route):/.test(String(req.query?.leadmail || '')) && SUPABASE_URL && SUPABASE_KEY) {
      const [op, a = '', b = ''] = String(req.query.leadmail).split(':')
      const H = v => crypto.createHash('sha256').update(String(v || '')).digest('hex').slice(0, 16)
      const nm = v => String(v || '').normalize('NFC').replace(/\s+/g, ' ').trim()
      const routes = cleanEmailRoutes((await Auto.getSetting('lead_email_routes').catch(() => ({ value: null })))?.value)
      const addrOf = h => routes.flatMap(r => r.to).find(e => H(e) === h) || ''
      if (op === 'check') {
        const sample = 'ראיתה | סרטון תדמית #1 | לידים'
        const since = new Date(Date.now() - 14 * 864e5).toISOString()
        const { data: recent } = await sb().from('meta_leads').select('id,campaign_name,form_name,created_at').gte('created_at', since).order('created_at', { ascending: false }).limit(300)
        const rec = recent || []
        return res.status(200).json({ ok: true, leadmail: { mail: !!(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD),
          routes: routes.map(r => ({ id: r.id, match: r.match, on: r.on, count: r.to.length, hasTarget: r.to.some(e => H(e) === a) })),
          sampleRecipients: routeRecipients(routes, { campaign: sample }).length, sampleHasTarget: routeRecipients(routes, { campaign: sample }).some(e => H(e) === a),
          recentByRoute: routes.map(r => ({ id: r.id, leads14d: rec.filter(l => routeRecipients([r], { campaign: l.campaign_name || '', form: l.form_name || '' }).length).length })),
          raita14d: rec.filter(l => /ראיתה/.test(`${l.campaign_name} ${l.form_name}`)).map(l => ({ id: l.id, at: l.created_at })) } })
      }
      if (op === 'find') {
        const hs = a.split(',').filter(Boolean)
        const since = new Date(Date.now() - 21 * 864e5).toISOString()
        const { data } = await sb().from('meta_leads').select('id,name,campaign_name,created_at').gte('created_at', since).order('created_at', { ascending: false }).limit(1000)
        const hit = (data || []).filter(l => { const n = nm(l.name); const first = n.split(' ')[0]; return hs.includes(H(n)) || hs.includes(H(first)) })
        return res.status(200).json({ ok: true, leadmail: hit.map(l => ({ id: l.id, at: l.created_at, campaign: shortCampaign(l.campaign_name || ''), by: hs.indexOf(hs.find(h => h === H(nm(l.name)) || h === H(nm(l.name).split(' ')[0]))) })) })
      }
      // route:<h>:<campaign words> — every new lead of that campaign also goes to that address (one already in a route)
      if (op === 'route') {
        const to = addrOf(a), match = String(b || '').trim().slice(0, 80)
        if (!to || !match) return res.status(200).json({ ok: false, leadmail: { error: !to ? 'the address is not in any route' : 'no campaign words' } })
        const cur = routes.find(r => normCampaign(r.match) === normCampaign(match))
        const next = cur ? routes.map(r => (r === cur ? { ...r, on: true, to: [...new Set([...r.to, to])] } : r)) : [...routes, { id: `r_${Date.now().toString(36)}`, match, to: [to], on: true }]
        await Auto.putSetting('lead_email_routes', cleanEmailRoutes(next)); emailRoutesCache.at = 0
        const saved = cleanEmailRoutes(next)
        return res.status(200).json({ ok: true, leadmail: { routes: saved.map(r => ({ id: r.id, match: r.match, on: r.on, count: r.to.length, hasTarget: r.to.some(e => H(e) === a) })), sample: routeRecipients(saved, { campaign: 'ראיתה | סרטון תדמית #1 | לידים' }).some(e => H(e) === a) } })
      }
      if (op === 'send') {
        const to = addrOf(a)
        if (!to) return res.status(200).json({ ok: false, leadmail: { error: 'the address is not in any route' } })
        const ids = b.split(',').map(x => x.replace(/\D/g, '')).filter(Boolean).slice(0, 10)
        const out = []
        for (const id of ids) {
          const { data: l } = await sb().from('meta_leads').select('*').eq('id', id).maybeSingle()
          if (!l) { out.push({ id, ok: false, error: 'not found' }); continue }
          const ts = new Date(l.created_at).toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
          const r = await sendMetaLeadEmail({ name: l.name, phone: l.phone, email: l.email, campaign: l.campaign_name || l.form_name, form: l.form_name, ts, fields: Array.isArray(l.raw_fields) ? l.raw_fields : [], only: [to], resend: true })
          out.push({ id, ok: !!r?.ok, error: r?.error || '' })
        }
        return res.status(200).json({ ok: out.every(x => x.ok), leadmail: { to: maskEmail(to), sent: out } })
      }
    }
    // ?tagpeople=check — how many people can be tagged · =key — a one-time public key · =<sealed> — [{ name, phone }] sealed for that
    // key (lib/seal.js): the workflow's inputs and log are public, so a phone never passes there in clear. Counts only.
    if (req.query?.tagpeople && SUPABASE_URL && SUPABASE_KEY) {
      const v = String(req.query.tagpeople), row = await Auto.getSetting('tag_people'), now = row.value || []
      if (row.error || 'missing' in row) return res.status(200).json({ ok: false, tagpeople: { error: 'the list cannot be read' } })
      if (v === 'check') return res.status(200).json({ ok: true, tagpeople: { own: cleanPeople(now).length, all: (await Auto.tagPeople()).length } })
      // =test:<first 10 of sha256(first name)> — one sample reminder to that person, about no real lead, at most one in 10 minutes; says how far it got
      if (/^test:[0-9a-f]{10}$/.test(v)) {
        const hash = n => crypto.createHash('sha256').update(String(n || '').split(' ')[0]).digest('hex').slice(0, 10)
        const who = cleanPeople(now).filter(p => p.phone && hash(p.name) === v.slice(5))
        if (who.length !== 1) return res.status(200).json({ ok: false, tagpeople: { error: `${who.length} people match, nothing sent` } })
        const last = (await Auto.getSetting('tag_people_test')).value
        if (last?.at && Date.now() - last.at < 10 * 60e3) return res.status(200).json({ ok: false, tagpeople: { error: 'one was sent in the last 10 minutes' } })
        await Auto.putSetting('tag_people_test', { at: Date.now() })
        const task = { kind: 'followup', due: new Date().toISOString(), text: 'זו הודעת ניסיון. ככה תיראה תזכורת כשמתייגים אתכם בהערה על ליד.' }
        const r = await Auto.sendText(who[0].phone, tagReminderText({ name: 'ליד לדוגמה', phone: '0559811814', projectName: 'חבצלת השרון - מגרש 605' }, task, who[0]), { linkPreview: false })
        let status = null
        for (let i = 0; r.ok && r.idMessage && i < 8 && !/delivered|read/.test(status || ''); i++) {
          await new Promise(f => setTimeout(f, 2500))
          const { data } = await sb().from('wa_messages').select('status').eq('id', r.idMessage).maybeSingle()
          status = data?.status || status
        }
        return res.status(200).json({ ok: !!r.ok, tagpeople: { sent: !!r.ok, status, error: r.ok ? null : String(r.error || '').slice(0, 120) } })
      }
      if (v === 'key') {
        const pair = crypto.generateKeyPairSync('rsa', { modulusLength: 2048, publicKeyEncoding: { type: 'spki', format: 'der' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } })
        await Auto.putSetting('tag_people_key', { key: pair.privateKey, at: Date.now() })
        return res.status(200).json({ ok: true, tagpeople: { key: pair.publicKey.toString('base64') } })
      }
      const k = (await Auto.getSetting('tag_people_key')).value
      if (!k?.key || Date.now() - k.at > 30 * 60e3) return res.status(200).json({ ok: false, tagpeople: { error: 'ask for a key first' } })
      let list
      try { list = unseal(v, k.key) } catch { return res.status(200).json({ ok: false, tagpeople: { error: 'cannot open it' } }) }
      let people = now, added = 0, errors = 0
      for (const p of (Array.isArray(list) ? list : []).slice(0, 20)) {
        const old = cleanPeople(people).find(x => x.name === tagName(p.name))
        const r = applyPeopleOp(people, { op: 'save', id: old?.id, name: p.name, phone: p.phone })
        if (r.error) errors++; else { people = r.people; added++ }
      }
      await Auto.putSetting('tag_people', people)
      await Auto.putSetting('tag_people_key', null).catch(() => {})
      return res.status(200).json({ ok: !errors, tagpeople: { added, errors, own: people.length } })
    }
    // ?ads=market:<public key> — why Marketplace ads do or don't go up (read only), sealed for that key: the workflow's log is public
    if (/^market:[\w+/=-]{300,}$/.test(String(req.query?.ads || '')) && SUPABASE_URL && SUPABASE_KEY) {
      try { return res.status(200).json({ ok: true, ads: { sealed: seal(await Renew.health(sb(), { properties: () => propStore().list({ timeout: 8000 }) }), String(req.query.ads).slice(7)) } }) } catch (e) { return res.status(200).json({ ok: false, ads: { error: e.message } }) }
    }
    // ?ads=check — the ads registry in counts (channels, statuses, clicks, leads, the kinds of advice; never a name) · ?ads=tick — its tick now
    if (/^(check|tick)$/.test(String(req.query?.ads || '')) && SUPABASE_URL && SUPABASE_KEY) {
      const tickOut = req.query.ads === 'tick' ? await Ads.tick(sb(), adsDeps(), { budgetMs: 40000 }).catch(e => ({ error: e.message })) : null
      const l = await Ads.list(sb(), { getProperty: pid => Mkt.getProperty(pid) })
      const by = (f) => l.ads.reduce((o, a) => { const k = f(a); o[k] = (o[k] || 0) + 1; return o }, {})
      return res.status(200).json({ ok: true, ads: { tick: tickOut, count: l.ads.length, byChannel: by(a => a.platform), byStatus: by(a => a.status), totals: l.totals, advice: l.recommendations.reduce((o, r) => { o[r.kind] = (o[r.kind] || 0) + 1; return o }, {}), settings: { paused: l.settings.paused, defaultRefresh: l.settings.defaultRefresh, backfilled: l.settings.backfilled }, cycles: by(a => a.refreshDays || 0), insights: l.ads.filter(a => a.insights).map(a => ({ ch: a.platform, reach: a.insights.reach ?? null, error: a.insights.error || '' })) } })
    }
    if (/^(check|restore:AH-\d{4}-\d{4})$/.test(String(req.query?.docs || '')) && SUPABASE_URL && SUPABASE_KEY) {
      const D = await import('../lib/documents.js')
      const now = Date.now(), since = new Date(now - 7 * 864e5).toISOString()
      const { data: rows, error } = await sb().from('documents').select('id,number,status,token_hash,expires_at,sent_at,opened_at,signed_at,updated_at,data').gte('updated_at', since).order('updated_at', { ascending: false }).limit(15)
      const row = d => ({ number: d.number, status: d.status, effective: D.effectiveStatus(d, now), link: !!d.token_hash, canSign: D.canSign(d, now).ok, why: D.canSign(d, now).why || null, reopenedNotSent: d.status === 'draft' && !!d.data?.reopened, canRestore: D.canRestore(d, now), revision: Number(d.data?.revision) || 0, expires: d.expires_at, sent: d.sent_at, opened: d.opened_at, signed: d.signed_at, updated: d.updated_at })
      const out = { error: error?.message || null, docs: (rows || []).map(row) }
      const want = String(req.query.docs).startsWith('restore:') ? String(req.query.docs).slice(8) : ''
      if (want) {
        const d = (rows || []).find(x => x.number === want)
        const r = d ? await Docs.restoreDoc(d.id, { req, by: 'admin' }) : { error: 'not found in the last 7 days' }
        out.restore = r.error ? { error: r.error } : { ok: true, after: row(await Docs.getDoc(d.id, { full: true })) }
      }
      for (const d of out.docs.slice(0, 8)) { const x = (rows || []).find(r => r.number === d.number); const ev = x ? await Docs.listEvents(x.id).catch(() => []) : []; d.events = ev.slice(-5).map(e => `${e.type}@${String(e.created_at || e.at || '').slice(5, 16)}`); const officeIps = new Set(ev.filter(e => ['created', 'updated', 'sent_whatsapp', 'sent_email', 'reopened'].includes(e.type) && e.ip).map(e => e.ip)); const op = ev.find(e => e.type === 'opened'); if (op) d.openedFromOfficeIp = officeIps.has(op.ip) }
      return res.status(200).json({ ok: !error, docs: out })
    }
    // ?officemedia=1 — photos / files that reached the office's own line (they land in the phone's gallery): counts per day, ours vs the phone's
    if (req.query?.officemedia === '1' && SUPABASE_URL && SUPABASE_KEY) {
      const since = new Date(Date.now() - 30 * 864e5).toISOString()
      const { data, error } = await sb().from('wa_messages').select('ts,type,by_api,direction').in('phone', ['972559811814', `972${OFFICE_TAILS9[0]}`]).neq('type', 'textMessage').gte('ts', since).limit(2000)
      const out = {}
      for (const r of data || []) { const d = String(r.ts).slice(0, 10); const k = `${d} ${r.direction}${r.direction === 'out' ? (r.by_api ? ' (המערכת)' : ' (הטלפון)') : ''} ${r.type}`; out[k] = (out[k] || 0) + 1 }
      return res.status(200).json({ ok: !error, officemedia: { error: error?.message, total: (data || []).length, byDay: out } })
    }
    // ?areafix=<property id>&balcony=<m²>&mode=check|run — a size typed WITH the balcony inside it (lib/area-fix.js): the record
    // (size − balcony, balconySqm, title, description), its intake row's overrides, the site's snapshot + static pages, and every
    // marketing text that still says the old area is written again (≤ 2 a call — repeat until `left` is 0). Public listing facts only.
    if (/^\d{6,20}$/.test(String(req.query?.areafix || '')) && SUPABASE_URL && SUPABASE_KEY) {
      const t0 = Date.now(), id = String(req.query.areafix), b = Number(req.query.balcony) || 0, run = req.query.mode === 'run'
      const out = { id, run }
      const p = await propStore().one(id, { timeout: 8000 }).catch(() => null)
      if (!p) return res.status(200).json({ ok: false, areafix: { error: 'property not found' } })
      const total = Number(p.areaIncludedBalcony) || Number(p.size) || 0
      const patch = balconyIncludedPatch(p, b)
      out.before = { title: p.title, size: p.size, buildSqm: p.buildSqm, balconySqm: p.balconySqm, published: p.published !== false }
      out.patch = patch
      const built = patch ? patch.size : Number(p.size)
      // the intake row this property came from
      const ors = [`published_property_id.eq.${id}`]; if (/^\d+$/.test(String(p.intakeId || ''))) ors.push(`id.eq.${p.intakeId}`)
      const { data: rows } = await sb().from('seller_submissions').select('id,ref,status,overrides,answers').or(ors.join(',')).limit(3)
      out.intake = (rows || []).map(r => ({ id: r.id, ref: r.ref, status: r.status, built: r.answers?.p_area?.built ?? null, balcony: r.answers?.p_area?.balcony ?? null, ov: { size: r.overrides?.size ?? null, balconySqm: r.overrides?.balconySqm ?? null, title: r.overrides?.title ?? null } }))
      // marketing texts that still carry the old total as an area
      const { data: mk } = await sb().from('app_settings').select('key,value').like('key', `mkt:${id}:%`)
      const bare = new RegExp(`(^|[^\\d.,])${total}(?![\\d.,])`)
      // the old total as an area, or bare ("שטח: 154") — the record no longer has that number at all
      const stale = (mk || []).filter(r => MktRules.PLATFORM_IDS.includes(r.key.split(':')[2]) && r.value?.content && (mentionsArea(textsOf(r.value.content), total) || bare.test(textsOf(r.value.content)))).map(r => r.key.split(':')[2])
      const staleAngles = (mk || []).filter(r => (r.value?.angles?.items || []).some(a => bare.test(textsOf(a)))).map(r => r.key.split(':')[2])
      out.marketing = { stale, staleAngles, docs: (mk || []).filter(r => MktRules.PLATFORM_IDS.includes(r.key.split(':')[2]) && r.value?.content).length, bare: (mk || []).filter(r => MktRules.PLATFORM_IDS.includes(r.key.split(':')[2]) && bare.test(textsOf(r.value?.content) + textsOf(r.value?.angles))).map(r => r.key.split(':')[2]) }
      // Render's copy (the admin panel reads it, and every admin read stores it as the public snapshot) and the snapshot
      const RENDER_URL = (process.env.RENDER_URL || 'https://afik-hanahal-server.onrender.com').replace(/\/$/, '')
      const brief = x => x ? { size: x.size ?? null, balconySqm: x.balconySqm ?? null, title: x.title ?? null } : null
      const rList = await fetch(`${RENDER_URL}/api/properties`, { headers: { Authorization: `Bearer ${renderToken()}` }, signal: AbortSignal.timeout(20000) }).then(r => r.ok ? r.json() : { status: r.status }).catch(e => ({ error: e.message }))
      const rItem = Array.isArray(rList) ? rList.find(x => String(x.id) === id) : null
      out.render = Array.isArray(rList) ? brief(rItem) || 'missing' : rList
      const { data: snapRow } = await sb().from('app_settings').select('value').eq('key', 'public_properties').maybeSingle()
      const snapList = snapRow?.value?.list || (Array.isArray(snapRow?.value) ? snapRow.value : null)
      out.snapshot = Array.isArray(snapList) ? brief(snapList.find(x => String(x.id) === id)) || 'missing' : 'unreadable'
      if (run) {
        // updatedAt in milliseconds (the admin's own format): every browser's stored copy of the list is older than this one
        const touch = req.query.touch === '1'
        const fixed = patch || touch ? { ...p, ...(patch || {}), updatedAt: Date.now() } : p
        if (patch || touch) {
          await propStore().upsert(fixed)
          waitUntil(propertiesChanged({ renderUrl: process.env.RENDER_URL || 'https://afik-hanahal-server.onrender.com', supaUrl: SUPABASE_URL, supaKey: SUPABASE_KEY, force: true }).catch(() => null))
          runCatalogInBackground(); runAssetsInBackground(req.headers.host, 0)
          out.saved = true
        }
        // Render's copy follows the table (it holds the property in memory; an old copy there flows back into the
        // snapshot on every admin read and into the admin's next save)
        if (rItem && (touch || rItem.size !== fixed.size || rItem.balconySqm !== fixed.balconySqm || rItem.title !== fixed.title)) {
          out.renderPut = await fetch(`${RENDER_URL}/api/properties/${encodeURIComponent(id)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${renderToken()}` }, body: JSON.stringify(fixed), signal: AbortSignal.timeout(15000) }).then(r => r.ok ? 'ok' : `HTTP ${r.status}`).catch(e => e.message)
          if (!patch && !touch) waitUntil(propertiesChanged({ renderUrl: RENDER_URL, supaUrl: SUPABASE_URL, supaKey: SUPABASE_KEY, force: true }).catch(() => null))
        }
        for (const r of rows || []) {
          const ov = intakeAreaOverrides(r, built, b || Number(p.balconySqm) || 0, (patch && patch.title) || p.title)
          const { error } = await sb().from('seller_submissions').update({ overrides: ov }).eq('id', r.id)
          ;(out.intakeSaved ||= []).push({ id: r.id, ok: !error, error: error?.message })
        }
        for (const plat of staleAngles) {
          const row = (mk || []).find(r => r.key === `mkt:${id}:${plat}`)
          await Mkt.saveDoc(sb(), id, plat, { angles: (row.value.angles.items || []).filter(a => !bare.test(textsOf(a))) }).catch(() => null)
        }
        out.rewritten = []
        for (const plat of stale) {
          if (Date.now() - t0 > 22000) break
          const g = await Mkt.generate(sb(), id, plat).catch(e => ({ error: e.message }))
          out.rewritten.push({ platform: plat, ok: !g.error, still: g.doc ? bare.test(textsOf(g.doc.content)) : null, error: g.error || '' })
        }
        out.left = stale.length - out.rewritten.filter(x => x.ok).length
      }
      return res.status(200).json({ ok: true, areafix: out })
    }
    // ?agentjob=<id>: carry an agent job on (≈25 s) and show where it stands — the same summary
    if (/^j[a-z0-9]{6,20}$/.test(String(req.query?.agentjob || '')) && SUPABASE_URL && SUPABASE_KEY) {
      const r = await Agent.advance(sb(), String(req.query.agentjob), agentDeps(), { budgetMs: 25000 })
      return res.status(200).json({ ok: !r.error, agenttest: r.job ? agentSummary(r.job) : { error: r.error } })
    }
    // ?leadcheck=1 — the live check: every lead of the last 14 days (Hebrew name? in the phone's WhatsApp under that name?) and every
    // number that wrote to the office line (is it in the system?) — counts only. ?contactsync=run[&all=1] — write the names now.
    // ?srcproject=check|run — the 605 landing page's leads (lib/source-project.js): how many there are, the newest one's day, how many
    // are in the project "חבצלת השרון - מגרש 605" and saved in the office phone's WhatsApp with it, and the Meta campaign names that
    // mention the plot. `run` makes / names the project, puts every such lead in it (name + project) and writes the phone's
    // contacts (≤ 25 a call — repeat until `contactsTodo` is 0). Counts and campaign names only: the workflow's log is public.
    // ?srcproject=wa|warun — the numbers that wrote to the office line about a SOURCE_PROJECTS project in the last 10 days
    // ("הגעתי דרך הפרוייקט של חבצלת השרון מגרש 605…"): a lead or not, in the project or not, the phone's WhatsApp name; `warun` reads
    // each one again (WhatsApp Lead Intelligence → a lead in the project) and writes their names into the phone. Counts only.
    if (['wa', 'warun'].includes(String(req.query?.srcproject || '')) && SUPABASE_URL && SUPABASE_KEY) {
      const run = req.query.srcproject === 'warun'
      const since = new Date(Date.now() - 10 * 864e5).toISOString()
      const { data: rows } = await sb().from('wa_messages').select('phone,body,ts').eq('direction', 'in').gte('ts', since)
        .or('body.ilike.%חבצלת%,body.ilike.%605%,body.ilike.%havatzelet%').order('ts', { ascending: false }).limit(300)
      const phones = [...new Set((rows || []).filter(r => specForText(r.body)).map(r => r.phone))].slice(0, 12)
      const out = { numbers: phones.length, newest: (rows || []).find(r => specForText(r.body))?.ts || null, processed: [], leads: [] }
      let budget = 4                                   // a Claude read each (~10 s): four a call, repeat until nothing is left
      for (const p of phones) {
        const before = await Auto.findLeadByPhone(p).catch(() => null)
        const done = before && specForText(before.crm_data?.projectName || '') && (before.crm_data?.waContact?.ok || before.crm_data?.waIntel?.contactSync?.ok)
        if (run && !done && budget > 0) {
          budget--
          const r = await WaIntel.processPhone(sb(), p, { force: true, reason: 'office' }).catch(e => ({ error: e.message }))
          out.processed.push({ action: r.action || null, skipped: r.skipped || null, error: r.error || null })
        }
        const lead = await Auto.findLeadByPhone(p).catch(() => null)
        const c = lead?.crm_data || {}
        out.leads.push({ lead: !!lead, project: c.projectName || '', inName: !!(lead?.name || '').includes(' · '), wa: c.waContact?.ok || c.waIntel?.contactSync?.ok || false, source: lead?.source || '' })
      }
      if (run) {
        const ids = []
        for (const p of phones) { const l = await Auto.findLeadByPhone(p).catch(() => null); if (l?.id) ids.push(l.id) }
        if (ids.length) out.contacts = await syncLeadContacts(sb(), contactDeps(), { ids, force: true, max: 12, budgetMs: 30000 }).then(r => ({ written: r.written, done: r.done, keep: r.keep, failed: r.failed, error: r.error }), e => ({ error: e.message }))
      }
      out.left = phones.length - out.leads.filter(l => l.lead && specForText(l.project) && l.wa).length
      return res.status(200).json({ ok: true, srcproject: out })
    }
    if (['check', 'run'].includes(String(req.query?.srcproject || '')) && SUPABASE_URL && SUPABASE_KEY) {
      const run = req.query.srcproject === 'run'
      const a = await sourceProjects({ all: true, dry: !run, rename: run }).catch(e => ({ error: e.message }))
      const { data: rows } = await sb().from('contacts').select('source,created_at,crm_data').or('source.eq.page_project_605,crm_data->origin->>ref.eq.page_project_605,crm_data->origin->>page.ilike./605-Havatzelet%').limit(2000)
      const L = rows || []
      // a renamed project takes its templates along (their group, pictures per project, its own welcome)
      let templates = null
      try {
        const { data: st } = await sb().from('app_settings').select('value').eq('key', 'lead_projects').maybeSingle()
        const p = projectForSpec(SOURCE_PROJECTS[0], st?.value || []), { cfg } = await Auto.loadConfig({ fresh: true })
        const t = p ? renameInTemplates(cfg, p) : { changed: 0 }
        if (run && t.changed) await Auto.saveConfig(t.cfg)
        templates = { project: p?.name || '', moved: t.changed, inProject: p ? Object.values(t.cfg.templates || {}).filter(x => x?.project === p.name).length : 0 }
      } catch (e) { templates = { error: e.message } }
      const days = {}
      for (const r of L) { const d = String(r.created_at || '').slice(0, 10); days[d] = (days[d] || 0) + 1 }
      const { data: camps } = await sb().from('meta_leads').select('campaign_name').or('campaign_name.ilike.%605%,campaign_name.ilike.%חבצלת%').limit(500)
      const campaigns = {}
      for (const c of camps || []) campaigns[c.campaign_name] = (campaigns[c.campaign_name] || 0) + 1
      // the office asked for these names in WhatsApp: a number the phone holds under another name gets the lead's name + project too
      // (a fuller name of the same person keeps its words; the old one stays on the lead as waContact.prevBook)
      const { data: own } = await sb().from('contacts').select('id').or('source.eq.page_project_605,crm_data->origin->>ref.eq.page_project_605,crm_data->origin->>page.ilike./605-Havatzelet%').limit(1000)
      const ids = [...new Set([...(own || []).map(r => r.id), ...(a?.ids || [])])]
      const sync = run && ids.length ? await syncLeadContacts(sb(), contactDeps(), { ids, force: true, max: 25, budgetMs: 40000 }).catch(e => ({ error: e.message })) : null
      const plan = ids.length ? await syncLeadContacts(sb(), contactDeps(), { ids, force: true, dry: true }).catch(e => ({ error: e.message })) : null
      const { ids: _leadIds, ...counts } = a || {}
      return res.status(200).json({ ok: !a?.error, srcproject: {
        pass: counts, pageLeads: L.length, bySource: L.reduce((o, r) => ((o[r.source || '—'] = (o[r.source || '—'] || 0) + 1), o), {}), byDay: days,
        inProject: L.filter(r => r.crm_data?.projectName === SOURCE_PROJECTS[0].name).length,
        inWhatsApp: L.filter(r => r.crm_data?.waContact?.ok && String(r.crm_data.waContact.name || '').includes('605')).length,
        templates, campaigns, contacts: sync && { written: sync.written, failed: sync.failed, done: sync.done, keep: sync.keep, skip: sync.skip, error: sync.error },
        contactsTodo: plan?.todo, keep: plan?.keep,
      } })
    }
    if (req.query?.leadcheck === '1' && SUPABASE_URL && SUPABASE_KEY) {
      const deps = contactDeps()
      const check = await leadCheck(sb(), deps).catch(e => ({ error: e.message }))
      const plan = await syncLeadContacts(sb(), deps, { all: true, dry: true }).catch(e => ({ error: e.message }))
      return res.status(200).json({ ok: true, leadcheck: { ...check, plan } })
    }
    // ?waintel=<days> — WhatsApp Lead Intelligence reads every number that wrote in the last <days> days and hasn't been read
    // (numbers from before it went live): ≤ 8 a call, repeat until todo is 0. Counts only.
    if (/^\d{1,2}$/.test(String(req.query?.waintel || '')) && SUPABASE_URL && SUPABASE_KEY) {
      const r = await WaIntel.tick(sb(), { budgetMs: 45000, max: 8, hours: Math.min(30, +req.query.waintel) * 24 }).catch(e => ({ error: e.message }))
      return res.status(200).json({ ok: !r.error, leadcheck: { waintel: { numbers: r.numbers, todo: r.todo, done: r.done, created: r.created, errors: r.errors, error: r.error, skipped: r.skipped } } })
    }
    if (req.query?.contactsync === 'run' && SUPABASE_URL && SUPABASE_KEY) {
      await hebrewizeRecentNames(sb(), { hours: req.query.all === '1' ? 24 * 365 : 72 }).catch(() => null)
      const r = await syncLeadContacts(sb(), contactDeps(), { all: req.query.all === '1', force: req.query.force === '1', max: 25, budgetMs: 45000 }).catch(e => ({ error: e.message }))
      return res.status(200).json({ ok: !r.error, leadcheck: { run: r } })
    }
    if (req.query?.ops === '1' && SUPABASE_URL && SUPABASE_KEY) { const o = await opsReport(sb(), { fresh: true }).catch(e => ({ error: e.message })); return res.status(200).json({ ok: !o.error, ops: o.error ? o : { activity: o.activity, jobs: o.jobs.map(j => ({ id: j.id, state: j.state, at: j.at })), ai: o.ai && { today: o.ai.today, budget: o.ai.budget, total: o.ai.total, features: o.ai.features.length }, supabase: o.supabase, seo: o.seo, events: o.events.reduce((a, e) => ({ ...a, [e.kind]: (a[e.kind] || 0) + 1 }), {}), attention: o.attention.map(a => a.en) } }) }   // counts only: the log is public
    if (['check', 'run'].includes(String(req.query?.assets || '')) && SUPABASE_URL && SUPABASE_KEY) return res.status(200).json({ ok: true, assets: await Assets.assetCheck(sb(), { run: req.query.assets === 'run' }).catch(e => ({ error: e.message })) })
    if (req.query?.connections === '1') { await loadMetaToken(true); const f = await connectionFacts().catch(e => ({ error: e.message })); const plan = f.error ? { items: [] } : Conn.connectionPlan(f); return res.status(200).json({ ok: true, connections: { error: f.error, source: f.meta?.source, scopes: f.meta?.scopes, counts: plan.counts, items: plan.items.map(i => (i.group === 'pages' ? { id: 'page', level: i.level, ig: !!i.ig, problem: i.ok ? '' : i.summary } : { id: i.id, level: i.level, summary: i.summary })) } }) }
    if (/^[a-f0-9]{64}$/i.test(String(req.query?.namecheck || '')) && SUPABASE_URL && SUPABASE_KEY) return res.status(200).json({ ok: true, namecheck: await WaIntel.nameCheck(sb(), req.query.namecheck, { make: req.query.make === '1', first: req.query.first || '' }).catch(e => ({ error: e.message })) })
    if (req.query?.booknames === 'dry' || req.query?.booknames === 'run') {
      if (!SUPABASE_URL || !SUPABASE_KEY) return res.status(503).json({ error: 'Supabase לא מוגדר' })
      const b = await WaIntel.bookNamesPass(sb(), { dry: req.query.booknames !== 'run', budgetMs: 40000 }).catch(e => ({ error: e.message }))
      return res.status(b.error ? 500 : 200).json({ ok: !b.error, booknames: { book: b.book, leads: b.leads, change: b.change, withProject: b.withProject, renamed: b.renamed, queued: b.queued, synced: b.synced, error: b.error } })
    }
    // ?catchup=<minutes> (≤ 1440): after an outage, first bring every message of that window into wa_messages (written on the
    // office phone too), so the run below sees who was already contacted by hand (manualContact) — the default covers 3 hours
    const catchupMin = Math.min(1440, Math.max(0, parseInt(req.query?.catchup, 10) || 0))
    const caught = catchupMin > 180 ? await Auto.catchUpMessages({ minutes: catchupMin }).catch(e => ({ error: e.message })) : null
    // The line's incoming messages must reach THIS system (2026-11-11: another system pointed the instance's webhook at itself
    // and for 1.5 hours nothing arrived here live). Checked on every tick, not only while the chats screen is open; a webhook
    // found elsewhere is pointed back and the office is told once.
    const hook = await greenSettingsCheck().catch(() => null)
    if (hook?.autoFixed && hook.wasElsewhere) { hook.wasElsewhere = false; await Auto.notifyTeam('קו הוואטסאפ של המשרד: ההודעות הנכנסות הופנו למערכת אחרת, והוחזרו עכשיו למערכת הלידים. אם מישהו חיבר מערכת נוספת לקו, כדאי לבדוק איתו.').catch(() => null) }
    const [r, meta] = await Promise.all([
      Auto.run({ source: 'external' }).catch(e => ({ ok: false, error: e.message, sent: [], errors: [], suggestions: [], jobs: {} })),
      syncRecentMetaLeads({ hours: 6 }).catch(e => ({ error: e.message })),   // safety net for the Meta webhook
      Booking.retryConfirmations({ client: SUPABASE_URL && SUPABASE_KEY ? sb() : null }).catch(() => null),  // calendar sync + confirmations Green API refused
      hebrewThenWhatsApp(),   // any recent lead still named in Latin → Hebrew, then every new lead's Hebrew name into the phone's WhatsApp contacts
      Auto.syncBookNames().catch(() => null),            // a name changed in the phone's WhatsApp contacts → the lead's name
      Auto.catchUpMessages().catch(() => null).then(() => Promise.all([Auto.scanCallbacks().catch(() => null), Auto.assignProjectsFromChats({ auto: true }).catch(() => null), SUPABASE_URL && SUPABASE_KEY ? WaIntel.tick(sb(), { budgetMs: 25000 }).catch(e => ({ error: e.message })) : null])),   // + numbers the WhatsApp intelligence hasn't read yet (a missed webhook)   // missed webhook rows → wa_messages; then times the leads asked for → tasks, and the project each new conversation is about
      Docs.ready() ? Docs.sweepExpired().catch(() => 0).then(() => Docs.remindUnsigned().catch(() => null)).then(() => Docs.driveTick().catch(() => null)) : null,   // documents: expired links, reminders to signers, the Drive queue
      SUPABASE_URL && SUPABASE_KEY ? (runCatalogInBackground(), { queued: true }) : null,   // new properties on the site → the office line's WhatsApp Business catalog (lib/wa-catalog-server.js)
      SUPABASE_URL && SUPABASE_KEY ? (runAssetsInBackground(req.headers.host, 0), { queued: true }) : null,   // the asset library: every property's photos / videos / documents into Google Drive (lib/asset-sync.js)
      SUPABASE_URL && SUPABASE_KEY ? Renew.watch(sb(), { properties: () => propStore().list({ timeout: 8000 }), notify: text => Auto.notifyTeam(text), write: marketWrite }).catch(() => null) : null,   // Marketplace: texts for what waits, and a word to the office when the computer doesn't take it
      SUPABASE_URL && SUPABASE_KEY ? Mkt.autoGenerate(sb(), { budgetMs: 25000 }).catch(() => null) : null,   // marketing drafts for a new property, one platform a tick (lib/marketing-server.js)
      SUPABASE_URL && SUPABASE_KEY ? Agent.tick(sb(), agentDeps(), { budgetMs: 20000 }).catch(() => null) : null,   // the publishing agent's open jobs keep going with the screen closed (lib/publish-agent-server.js)
      SUPABASE_URL && SUPABASE_KEY ? kickPilot(req.headers.host).catch(() => null) : null,   // "סוכן הקידום": a pass that GitHub missed, or an approved text that waits for a deploy (lib/seo-pilot-server.js)
      SUPABASE_URL && SUPABASE_KEY ? Ads.tick(sb(), adsDeps(), { budgetMs: 18000 }).catch(() => null) : null,   // the ads registry: refresh cycles, sold properties' ads, Meta's numbers (lib/ads-server.js)
    ])
    if (SUPABASE_URL && SUPABASE_KEY) await beat(sb(), 'tick', { ok: r.ok !== false, note: r.error || (r.sent?.length ? `${r.sent.length} הודעות נשלחו` : '') })
    return res.status(200).json({ ok: r.ok !== false, at: r.at, sent: r.sent?.length || 0, errors: r.errors?.length || 0, queued: r.suggestions?.length || 0, jobs: r.jobs, notes: r.notes, meta, hook: !hook ? 'unknown' : hook.autoFixed ? 'fixed' : hook.webhookOurs && !hook.incomingOff ? 'ok' : 'elsewhere', ...(caught ? { catchup: { minutes: catchupMin, checked: caught.checked, added: caught.added, error: caught.error } } : {}) })
  }
  // Follow-up reminders are not polled: the database's own scheduler (pg_cron, every minute, inside Postgres — no transfer)
  // counts the due ones (public.afik_due_reminders()) and calls this only when there is one, with the key it keeps in
  // app_settings.remind_key (made in the database, never in the code). server/sync-bus-migration.sql.
  if (action === 'auto-remind') {
    const key = String(req.body?.key || req.query?.key || '')
    if (!(await remindKeyValid(key))) return res.status(401).json({ error: 'Unauthorized' })
    const r = await Auto.remindTasks().catch(e => ({ error: e.message }))
    return res.status(200).json({ ok: !r.error, due: r.due || 0, sent: r.sent || 0, failed: r.failed || 0 })
  }
  // Paced bulk sends: the database's scheduler (pg_cron, every minute) calls this only while a job is due
  // (public.afik_due_jobs(), server/bulk-pace-migration.sql), with the same database-made key as auto-remind
  if (action === 'auto-jobs-tick' && (req.body?.key || req.query?.key) && !checkAuth(req)) {
    if (!(await remindKeyValid(String(req.body?.key || req.query?.key)))) return res.status(401).json({ error: 'Unauthorized' })
    const r = await Auto.jobsTick().catch(e => ({ error: e.message }))
    return res.status(200).json({ ok: !r.error, busy: !!r.busy, sent: r.jobs?.sent || 0, failed: r.jobs?.failed || 0 })
  }
  if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  res.setHeader('Cache-Control', 'no-store')
  const b = req.body || {}
  try {
    // POST /api/meta/auto-project-chat { dry, full, max } → which CRM leads' conversations point at a project (lib/project-chat.js);
    // dry = only count, full = the last 90 days again. The probe's `project-chat` action prints counts only.
    if (action === 'auto-project-chat') {
      const r = await Auto.assignProjectsFromChats({ dry: !!b.dry, full: !!b.full, max: Math.min(400, Math.max(1, Number(b.max) || 40)), budgetMs: 40000 })
      return res.status(200).json(r)
    }
    if (action === 'auto-config' && req.method === 'GET') {
      const { cfg, storage, updatedAt, saved } = await Auto.loadConfig({ fresh: true })
      return res.status(200).json({ config: cfg, storage, updatedAt, saved, greenConfigured: Auto.greenConfigured() })
    }
    if (action === 'auto-config' && req.method === 'POST') {
      if (!b.config || typeof b.config !== 'object') return res.status(400).json({ error: 'config required' })
      await Auto.saveConfig(b.config)
      return res.status(200).json({ ok: true })
    }
    if (action === 'auto-run') {
      runAssetsInBackground(req.headers.host, 0)   // the Drive backup of every property (lib/asset-kick.js)
      runCatalogInBackground()   // the WhatsApp Business catalog (lib/wa-catalog-server.js)
      // The panel calls this every 5 minutes while open: also pick up any Meta lead the webhook missed
      if (Docs.ready()) Docs.sweepExpired().catch(() => 0).then(() => Docs.remindUnsigned().catch(() => null)).then(() => Docs.driveTick({ max: 2 }).catch(() => null)).catch(() => null)   // documents: reminders + Drive, best-effort
      const [r, meta] = await Promise.all([Auto.run({ source: 'panel' }), syncRecentMetaLeads({ hours: 6 }).catch(e => ({ error: e.message })), Auto.syncBookNames().catch(() => null), Auto.catchUpMessages().catch(() => null).then(() => Promise.all([Auto.scanCallbacks().catch(() => null), Auto.assignProjectsFromChats({ auto: true }).catch(() => null), SUPABASE_URL && SUPABASE_KEY ? WaIntel.tick(sb(), { budgetMs: 25000 }).catch(() => null) : null])), Booking.retryConfirmations({ client: SUPABASE_URL && SUPABASE_KEY ? sb() : null }).catch(() => null), hebrewThenWhatsApp()])
      if (SUPABASE_URL && SUPABASE_KEY) waitUntil(beat(sb(), 'panel', { ok: r.ok !== false, note: r.error || '' }))
      return res.status(200).json({ ...r, meta })
    }
    if (action === 'auto-send')   return res.status(200).json({ results: await Auto.sendItems(Array.isArray(b.items) ? b.items : [], { by: 'manual' }) })
    if (action === 'auto-skip')   return res.status(200).json({ ok: await Auto.skipItem(b.leadId, String(b.ruleKey || '')) })
    if (action === 'auto-optout') return res.status(200).json({ ok: await Auto.setOptOut(b.leadId, !!b.optOut) })
    if (action === 'auto-test') {
      const r = await Auto.sendTest(String(b.text || 'הודעת בדיקה ממערכת האוטומציות של אפיק הנחל ✅'), b.phone, typeof b.image === 'string' ? b.image : '')
      return res.status(r.ok ? 200 : 502).json(r)
    }
    if (action === 'auto-log')    return res.status(200).json(await Auto.listLog(Number(req.query?.limit) || 150))
    if (action === 'auto-leads')  return res.status(200).json(await Auto.leadStates())
    if (action === 'auto-status') return res.status(200).json(await Auto.greenStatus())
    if (action === 'auto-health') return res.status(200).json(await Auto.health())
    if (action === 'auto-jobs')   return res.status(200).json(await Auto.listJobs())
    if (action === 'auto-job')    return res.status(200).json({ job: await Auto.saveJob(b.job) })
    if (action === 'auto-job-cancel') return res.status(200).json({ ok: await Auto.cancelJob(String(b.id || '')) })
    if (action === 'auto-job-delete') return res.status(200).json({ ok: await Auto.deleteJob(String(b.id || '')) })
    if (action === 'auto-job-retry')  return res.status(200).json({ ok: await Auto.retryJob(String(b.id || '')) })
    if (action === 'auto-jobs-tick')  return res.status(200).json(await Auto.jobsTick())
    return res.status(404).json({ error: `Unknown automation action: ${action}` })
  } catch (e) {
    console.error('[automations]', action, e.message)
    return res.status(500).json({ error: e.message })
  }
}

// ── Chat name resolution ─────────────────────────────────────────────────────
// Warm serverless instances keep this cache between polls (the panel polls every 30s).
const NAME_TTL = 10 * 60 * 1000
const nameCache = { at: 0, book: new Map(), leads: new Map(), self: '', info: new Map(), asking: false }
const tail9 = p => String(p || '').replace(/\D/g, '').slice(-9)

async function chatNames(list) {
  const now = Date.now()
  if (now - nameCache.at > NAME_TTL) {
    const book = new Map(), leads = new Map()
    const [rc, rs, dbC, dbM] = await Promise.all([
      greenFetch(greenUrl('getContacts'), { signal: AbortSignal.timeout(12000) }).then(r => (r.ok ? r.json() : [])).catch(() => []),
      greenFetch(greenUrl('getWaSettings'), { signal: AbortSignal.timeout(8000) }).then(r => (r.ok ? r.json() : {})).catch(() => ({})),
      SUPABASE_URL && SUPABASE_KEY ? sb().from('contacts').select('name,phone').order('created_at', { ascending: false }).limit(3000).then(r => r.data || []).catch(() => []) : [],
      SUPABASE_URL && SUPABASE_KEY ? sb().from('meta_leads').select('name,phone').order('created_at', { ascending: false }).limit(3000).then(r => r.data || []).catch(() => []) : [],
    ])
    for (const c of Array.isArray(rc) ? rc : []) {
      if (!String(c.id || '').endsWith('@c.us')) continue
      const n = String(c.contactName || c.name || '').trim()
      if (n) book.set(tail9(c.id.split('@')[0]), n)
    }
    // Leads first (newest wins), then Meta leads fill what is still missing
    for (const row of [...dbC, ...dbM]) {
      const k = tail9(row.phone), n = String(row.name || '').trim()
      if (k.length === 9 && n && !leads.has(k)) leads.set(k, n)
    }
    Object.assign(nameCache, { at: now, book, leads, self: tail9(rs?.phone) })
  }
  const map = new Map()
  for (const c of list) {
    const k = tail9(c.phone)
    const waName = nameCache.book.get(k) || c.name || nameCache.info.get(k) || ''
    const leadName = nameCache.leads.get(k) || ''
    if (waName || leadName) map.set(k, { name: leadName || waName, leadName, waName })
  }
  // Last resort: getContactInfo for the newest still-unnamed chats. Green answers about one a second, so they are asked one
  // after another in the background (waitUntil) and the list never waits for them — a name found shows on the next read.
  // (They used to go out 6 at once inside the request: most answered 429, cost a 900 ms back-off each, and a 429 was then
  // kept as "no name", so that chat was never asked again.)
  const missing = list.filter(c => !map.has(tail9(c.phone)) && !nameCache.info.has(tail9(c.phone))).slice(0, 4)
  if (missing.length && !nameCache.asking) {
    nameCache.asking = true
    waitUntil((async () => {
      try {
        for (const [i, c] of missing.entries()) {
          if (i) await new Promise(ok => setTimeout(ok, 1100))
          const k = tail9(c.phone)
          try {
            const r = await greenFetch(greenUrl('getContactInfo'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chatId: c.chatId }), signal: AbortSignal.timeout(6000) })
            if (!r.ok) continue                              // a refusal (429) is not "no name": asked again later
            const d = await r.json().catch(() => ({}))
            nameCache.info.set(k, String(d.contactName || d.name || '').trim())   // a real miss is kept, never re-asked
          } catch { /* asked again on a later read */ }
        }
      } finally { nameCache.asking = false }
    })())
  }
  return { map, self: nameCache.self }
}

// ── Green API chat proxy ───────────────────────────────────────────────────────
// Keeps WA_GREENAPI_TOKEN server-side. The browser only ever talks to these
// endpoints (with the ADMIN_TOKEN guard); it never sees the Green API token.
async function handleChat(req, res, action) {
  if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  if (!GREEN_INSTANCE || !GREEN_TOKEN) {
    const missing = [!GREEN_INSTANCE && 'WA_GREENAPI_INSTANCE', !GREEN_TOKEN && 'WA_GREENAPI_TOKEN'].filter(Boolean)
    // 200 for the status probe so the panel can say exactly what is missing instead of guessing
    if (action === 'chat-status') return res.status(200).json({ state: 'notConfigured', missing })
    return res.status(503).json({ error: `Green API לא מוגדר ב-Vercel (חסר: ${missing.join(', ')})`, notConfigured: true, missing })
  }
  // Green API answers with plain text / JSON errors; pass the real reason through (e.g. 466 = plan limit)
  const greenError = async (r, what) => {
    const t = await r.text().catch(() => '')
    const hint = r.status === 466 ? ' — מגבלת התוכנית ב-Green API (בתוכנית DEVELOPER מספר הצ׳אטים מוגבל)' : r.status === 401 || r.status === 403 ? ' — הטוקן או מספר ה-instance שגויים' : ''
    return { error: `Green API ${what} ${r.status}${hint}`, detail: t.slice(0, 300) }
  }

  try {
    // GET /api/meta/chat-status → instance connection state + the plan quota (466: "connected" but sending is blocked)
    if (action === 'chat-status') {
      const [r, quota, settings] = await Promise.all([greenFetch(greenUrl('getStateInstance'), { signal: AbortSignal.timeout(8000) }), Auto.greenQuota().catch(() => null), greenSettingsCheck().catch(() => null)])
      const d = await r.json().catch(() => ({}))
      return res.status(r.ok ? 200 : 502).json({ state: d.stateInstance || (r.ok ? null : 'error'), instance: GREEN_INSTANCE, http: r.status, quota: quota?.blocked ? { blocked: true, since: quota.since || quota.at, at: quota.at, used: quota.used, description: quota.description } : null, settings })
    }

    // GET /api/meta/chat-settings → the instance's settings that decide whether the lead's replies are kept: Green saves
    // incoming messages (getChatHistory / lastIncomingMessages) only while incomingWebhook = 'yes' — a plan change can reset
    // it, and then a chat shows only our own messages. POST { fix: true } turns the journals on (setSettings). Only yes / no
    // flags and counts come back, never the webhook URL or a token.
    if (action === 'chat-settings') {
      if (req.method === 'POST' && (req.body || {}).fix) {
        const fx = await fixGreenSettings()
        if (!fx.ok) return res.status(502).json(fx)
      }
      return res.status(200).json(await greenSettingsReport({ count: true }))
    }

    // GET /api/meta/chat-list?days=30 → recent conversations (incoming + outgoing), newest first.
    // Lets the panel show every WhatsApp chat, not only people who are already leads.
    if (action === 'chat-list') {
      const minutes = Math.min(Math.max(Number(req.query?.days) || 30, 1), 90) * 1440
      const [ri, ro] = await Promise.all([
        greenFetch(`${greenUrl('lastIncomingMessages')}?minutes=${minutes}`, { signal: AbortSignal.timeout(20000) }),
        greenFetch(`${greenUrl('lastOutgoingMessages')}?minutes=${minutes}`, { signal: AbortSignal.timeout(20000) }),
      ])
      if (!ri.ok && !ro.ok) return res.status(502).json(await greenError(ri, 'chat-list'))
      const inc = ri.ok ? await ri.json().catch(() => []) : []
      const out = ro.ok ? await ro.json().catch(() => []) : []
      const byChat = new Map()
      for (const m of [...(Array.isArray(inc) ? inc : []), ...(Array.isArray(out) ? out : [])]) {
        const chatId = m.chatId || ''
        if (!chatId.endsWith('@c.us')) continue            // 1:1 chats only (no groups / status)
        const prev = byChat.get(chatId)
        // senderName on an outgoing message is *our* name, so only incoming messages name the chat
        const name = (m.type === 'incoming' ? (m.senderContactName || m.senderName || m.chatName) : m.chatName) || prev?.name || ''
        if (!prev || (m.timestamp || 0) > prev.timestamp) byChat.set(chatId, { chatId, phone: chatId.split('@')[0], name, timestamp: m.timestamp || 0, type: m.type, typeMessage: m.typeMessage, text: m.textMessage || m.caption || '', incoming: (prev?.incoming || 0) + (m.type === 'incoming' ? 1 : 0) })
        else { if (!prev.name && name) prev.name = name; if (m.type === 'incoming') prev.incoming++ }
      }
      const list = [...byChat.values()].sort((a, b) => b.timestamp - a.timestamp).slice(0, 300)
      // Outgoing messages carry no contact name and incoming ones only sometimes, so resolve
      // names from the phone book, our leads, Meta leads and (last resort) per-chat contact info.
      const names = await chatNames(list).catch(() => ({ map: new Map(), self: '' }))
      for (const c of list) {
        const k = c.phone.slice(-9)
        const hit = names.map.get(k)
        if (hit) { c.name = hit.name || c.name; if (hit.leadName) c.leadName = hit.leadName; if (hit.waName) c.waName = hit.waName }
        if (names.self && c.phone.endsWith(names.self)) c.self = true
        if (BUSINESS_NOTIFY_CHATID && c.chatId === BUSINESS_NOTIFY_CHATID) c.office = true
      }
      return res.status(200).json(list)
    }

    // POST /api/meta/chat-read { phone } → readChat (blue ticks on the customer's side)
    // POST /api/meta/chat-avatars { phones: [...], social: [thread ids], refresh: [keys] } → { avatars: { key: url | '' }, from:
    // { key: whatsapp | messenger | instagram }, links: { key: profile url } } — the profile picture of every face on screen: the
    // WhatsApp one (Green getAvatar, cached in wa_avatars until WhatsApp's link expires), else the Messenger / Instagram one of
    // the same person (socialAvatars: the thread with that phone or that CRM lead; a thread id asked for directly). A number
    // Green didn't answer for in time is left out (the browser asks again later). Up to 40 numbers, 3 at a time.
    if (action === 'chat-avatars') {
      const b = req.body || {}
      const list = [...new Set((b.phones || []).map(avatarPhone).filter(Boolean))].slice(0, 40)
      const social = [...new Set((b.social || []).map(socialKey).filter(Boolean))].slice(0, 40)
      const refresh = new Set((b.refresh || []).map(avatarKey).filter(Boolean))
      if (!list.length && !social.length) return res.status(200).json({ avatars: {}, from: {}, links: {} })
      const now = Date.now()
      const have = new Map()
      if (SUPABASE_URL && SUPABASE_KEY) {
        const { data } = await sb().from('wa_avatars').select('phone,url,available,expires_at,checked_at').in('phone', list)
        for (const r of data || []) have.set(r.phone, r)
      }
      const need = list.filter(p => refresh.has(p) || !avatarFresh(have.get(p), now))
      const fresh = [], deadline = now + 18000
      let i = 0
      const worker = async () => {
        while (i < need.length && Date.now() < deadline) {
          const p = need[i++]
          try {
            const r = await greenFetch(greenUrl('getAvatar'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chatId: `${p}@c.us` }), signal: AbortSignal.timeout(8000) })
            if (!r.ok) continue
            const d = await r.json().catch(() => null)
            if (!d) continue
            const url = d.available !== false && /^https:\/\//.test(d.urlAvatar || '') ? d.urlAvatar : null
            const row = { phone: p, url, available: !!url, expires_at: url ? new Date(avatarExpiry(url)).toISOString() : null, checked_at: new Date().toISOString() }
            have.set(p, row); fresh.push(row)
          } catch { /* asked again on the next screen */ }
        }
      }
      await Promise.all([worker(), worker(), worker()])
      if (fresh.length && SUPABASE_URL && SUPABASE_KEY) await sb().from('wa_avatars').upsert(fresh, { onConflict: 'phone' }).then(() => {}, () => {})
      const avatars = {}, from = {}, links = {}
      for (const p of list) { const r = have.get(p); if (r && (avatarFresh(r) || fresh.includes(r))) { avatars[p] = r.url || ''; if (r.url) from[p] = 'whatsapp' } }
      // no WhatsApp picture → the person's Messenger / Instagram one; the threads asked for by id
      const noPic = list.filter(p => p in avatars && !avatars[p])
      try {
        const faces = await socialAvatars({ phones: noPic, threads: social, refresh })
        for (const [k, v] of faces) { avatars[k] = v.url; if (v.url) { from[k] = v.src; if (v.link) links[k] = v.link } }
      } catch (e) { console.error('[chat-avatars] social', cleanGraphErr(e)) }
      for (const k of social) if (!(k in avatars)) avatars[k] = ''
      return res.status(200).json({ avatars, from, links })
    }

    if (action === 'chat-read') {
      const p = normalizePhone((req.body || {}).phone)
      if (!p) return res.status(400).json({ error: 'phone required' })
      const r = await greenFetch(greenUrl('readChat'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chatId: `${p}@c.us` }), signal: AbortSignal.timeout(10000) })
      return res.status(r.ok ? 200 : 502).json(r.ok ? { ok: true } : await greenError(r, 'readChat'))
    }

    // GET /api/meta/chat-waiting → every chat whose last word is the lead's (public.afik_wa_waiting(), server/wa-waiting-migration.sql):
    // [{ phone, ts, type, text }], newest first, the office's own number left out. The admin keeps it fresh from the live feed.
    if (action === 'chat-waiting') {
      if (!SUPABASE_URL || !SUPABASE_KEY) return res.status(200).json({ waiting: [] })
      const days = Math.min(60, Math.max(1, Number(req.query?.days) || 14))
      const [{ data, error }, doneRow] = await Promise.all([sb().rpc('afik_wa_waiting', { days }), Auto.getSetting('wa_waiting_done').catch(() => ({ value: null }))])
      if (error) return res.status(502).json({ error: error.message })
      const office = String(process.env.BUSINESS_NOTIFY_CHATID || '972559811814').replace(/@.*/, '').replace(/\D/g, '')
      // chats marked "handled" leave the list until the lead writes again (lib/wa-actions.js)
      const done = doneRow?.value || {}
      return res.status(200).json({ done, waiting: (data || []).filter(r => r.phone !== office && !isHandled(done, r.phone, r.ts)).map(r => ({ phone: r.phone, ts: r.ts, type: r.type, text: r.body || '' })) })
    }
    // GET /api/meta/chat-last → the newest WhatsApp message each way per phone, last 90 days (public.afik_wa_last,
    // server/wa-catchup-migration.sql): [{ phone, in, out }] — the leads table's "קשר אחרון בוואטסאפ" (src/lib/waLast.js keeps it
    // fresh from the live feed, so this is read once per session and when the window comes back after a while)
    if (action === 'chat-last') {
      if (!SUPABASE_URL || !SUPABASE_KEY) return res.status(200).json({ last: [] })
      const { data, error } = await sb().rpc('afik_wa_last', { days: 90 })
      if (error) return res.status(502).json({ error: error.message })
      return res.status(200).json({ last: (data || []).map(r => ({ phone: r.phone, in: r.last_in || null, out: r.last_out || null })) })
    }
    // POST /api/meta/chat-waiting-done { items: [{ phone, ts }] } → off "ממתינים לתשובה" (ts = the lead's last message);
    // { undo: [phones] } → back on. → { ok, done }
    if (action === 'chat-waiting-done') {
      const b = req.body || {}
      const cur = (await Auto.getSetting('wa_waiting_done')).value || {}
      const next = Array.isArray(b.undo) ? withoutHandled(cur, b.undo) : withHandled(cur, b.items)
      await Auto.putSetting('wa_waiting_done', next)
      return res.status(200).json({ ok: true, done: next })
    }

    // GET /api/meta/chat-updates?since=<ISO> → the messages and delivery statuses that reached us since the cursor (the
    // change bus says when; src/lib/waLive.js asks). Each item = Green's history shape + phone; cursor = the newest updated_at.
    if (action === 'chat-updates') {
      if (!SUPABASE_URL || !SUPABASE_KEY) return res.status(200).json({ messages: [], cursor: null })
      const since = Date.parse(String(req.query?.since || '')) ? new Date(String(req.query.since)).toISOString() : new Date(Date.now() - 10 * 60e3).toISOString()
      const lim = Math.min(600, Math.max(1, Number(req.query?.limit) || 300))
      const { data, error } = await sb().from('wa_messages').select('id,phone,direction,type,body,file_url,file_name,mime,quoted,status,sender_name,ts,updated_at').gt('updated_at', since).order('updated_at', { ascending: true }).limit(lim)
      if (error) return res.status(502).json({ error: error.message })
      const rows = data || []
      return res.status(200).json({ messages: rows.map(r => ({ ...slimGreenMsg(rowToGreen(r)), phone: r.phone, senderName: r.sender_name || undefined })), cursor: rows.length ? rows[rows.length - 1].updated_at : since })
    }

    // POST /api/meta/chat-history { phone, count, stored? } → the chat in Green's history shape. stored:true = only what our
    // own table holds (~0.1 s — the chat paints at once, like WhatsApp); without it Green's getChatHistory (~4 s) is merged
    // in, and whatever our table missed is saved quietly (afik_wa_backfill), so the next open of this chat is complete.
    if (action === 'chat-history') {
      const { phone, count = 100, stored: storedOnly } = req.body || {}
      const p = normalizePhone(phone)
      if (!p) return res.status(400).json({ error: 'phone required' })
      const lim = Math.min(Number(count) || 100, 200)
      const readStored = () => (SUPABASE_URL && SUPABASE_KEY
        ? sb().from('wa_messages').select('id,phone,direction,type,body,file_url,file_name,mime,quoted,status,ts').eq('phone', p).order('ts', { ascending: false }).limit(lim)
        : Promise.resolve({ data: [] }))
      if (storedOnly) {
        const { data: rows, error } = await readStored()
        if (error) return res.status(502).json({ error: error.message })
        return res.status(200).json(mergeHistory([], rows || []).reverse().map(slimGreenMsg))
      }
      const storedP = Promise.resolve(readStored())   // starts now, side by side with Green
      const r = await greenFetch(greenUrl('getChatHistory'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatId: `${p}@c.us`, count: Math.min(Number(count) || 100, 200) }),
        signal: AbortSignal.timeout(20000),
      })
      if (!r.ok) return res.status(502).json(await greenError(r, 'getChatHistory'))
      const data = await r.json().catch(() => [])
      // + what Green delivered to us (wa_messages): a reply Green's history misses still shows, and the furthest status wins
      const { data: stored } = await storedP
      if (SUPABASE_URL && SUPABASE_KEY && Array.isArray(data) && data.length) {
        const have = new Set((stored || []).map(x => x.id))
        const missing = data.filter(m => m?.idMessage && !have.has(String(m.idMessage))).map(m => historyToRow(m, p)).filter(Boolean)
        if (missing.length) await sb().rpc('afik_wa_backfill', { rows: missing }).then(() => {}, () => {})
      }
      // Only the fields the chat shows (src/GreenAPIChat.jsx normalizeGreenMsg): Green's raw messages carry a lot more,
      // and this answer is polled (Vercel meters every byte a function sends). A 304 when nothing changed.
      const merged = mergeHistory(Array.isArray(data) ? [...data].reverse() : [], stored || []).reverse()
      return res.status(200).json(merged.map(slimGreenMsg))
    }

    // POST /api/meta/chat-send { phone, message, image? } → sendMessage (or sendFileByUrl: a template's picture + caption)
    if (action === 'chat-send') {
      const { phone, message, image, file, fileName, quotedMessageId } = req.body || {}
      const p = normalizePhone(phone)
      if (!p || (!message && !image && !file)) return res.status(400).json({ error: 'phone and message required' })
      // The engine's sender: retries a 429, remembers a blocked plan (466) for the panels, clears it on success;
      // file + fileName = a file attached in the chat (uploaded to storage by the browser, src/lib/chatFiles.js);
      // quotedMessageId = a reply to that message (WhatsApp shows the quote above the text)
      const r = await Auto.sendText(p, message || '', { image, file, fileName, quotedMessageId })
      if (!r.ok) return res.status(502).json({ error: r.error, quota: !!r.quota })
      waitUntil(Auto.markManual(p).catch(() => {}))
      return res.status(200).json({ ok: true, idMessage: r.idMessage || null })
    }

    // POST /api/meta/chat-send-files { phone, caption, items: [{ file, fileName }], quotedMessageId? } → the files one after
    // another (already in storage — the browser uploaded them all first), so WhatsApp shows the photos as one album; the text
    // is the first file's caption. Stops at the first failure / a quota refusal; near the time limit it answers `partial` with
    // how many went, and the browser sends the rest (src/lib/chatFiles.js sendGroupRequest) → { ok, sent, total, partial? }
    if (action === 'chat-send-files') {
      const g = fileGroupRequest(req.body || {}, normalizePhone)
      if (g.error) return res.status(400).json({ error: g.error })
      const started = Date.now()
      let sent = 0
      for (const [i, it] of g.items.entries()) {
        if (i && Date.now() - started > 45000) return res.status(200).json({ ok: false, partial: true, sent, total: g.items.length })
        const r = await Auto.sendText(g.phone, i === 0 ? g.caption : '', { file: it.file, fileName: it.fileName, ...(i === 0 && g.quotedMessageId ? { quotedMessageId: g.quotedMessageId } : {}) })
        if (!r.ok) return res.status(502).json({ ok: false, sent, total: g.items.length, error: r.error, quota: !!r.quota })
        sent++
      }
      waitUntil(Auto.markManual(g.phone).catch(() => {}))
      return res.status(200).json({ ok: true, sent, total: g.items.length })
    }

    // POST /api/meta/chat-contact-name { phone, name } → the name in the office phone's WhatsApp contacts (a chat that isn't a
    // lead; a lead's rename goes through PATCH /api/contacts, which does the same) — the answer says what WhatsApp holds now
    // ({ saved, synced }); GET ?phone= only reads it, so the UI can verify a rename made by any path.
    if (action === 'chat-contact-name') {
      if (req.method === 'GET') return res.status(200).json(await Auto.readWaContact(normalizePhone(req.query?.phone)))
      const { phone, name } = req.body || {}
      const r = await Auto.saveWaContact(normalizePhone(phone), String(name || ''))
      if (r.ok) nameCache.at = 0
      return res.status(r.ok ? 200 : 502).json(r)
    }
    // POST /api/meta/chat-book-sync → read the phone's contacts now (names changed on the phone rename the leads)
    if (action === 'chat-book-sync') return res.status(200).json(await Auto.syncBookNames().catch(e => ({ error: e.message })))

    // POST /api/meta/chat-forward { from, to: [phones], ids: [idMessage] } → Green forwardMessages, one call per chat (a
    // short gap between them, stops at a quota refusal) → { ok, results: [{ phone, ok, error? }] }
    if (action === 'chat-forward') {
      const fr = forwardRequest(req.body || {}, normalizePhone)
      if (fr.error) return res.status(400).json({ error: fr.error })
      const results = []
      for (const [i, to] of fr.to.entries()) {
        if (i) await new Promise(ok => setTimeout(ok, 700))
        // the office's own line: nothing forwarded to it (a forwarded photo lands in the phone's gallery)
        if (isOfficeLine(to, OFFICE_TAILS9)) { results.push({ phone: to, ok: false, error: 'לקו של המשרד לא מעבירים הודעות, כדי שלא יישמרו תמונות בגלריה של הטלפון' }); continue }
        try {
          const r = await greenFetch(greenUrl('forwardMessages'), { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chatId: `${to}@c.us`, chatIdFrom: `${fr.from}@c.us`, messages: fr.ids }), signal: AbortSignal.timeout(15000) })
          const t = await r.text()
          if (r.ok) { results.push({ phone: to, ok: true }); continue }
          const quota = r.status === 466
          results.push({ phone: to, ok: false, quota, error: quota ? 'המכסה החודשית של Green API נגמרה' : `Green API ${r.status}: ${t.slice(0, 140)}` })
          if (quota) break
        } catch (e) { results.push({ phone: to, ok: false, error: e.name === 'TimeoutError' ? 'Green API לא ענה בזמן' : e.message }) }
      }
      const sent = results.filter(x => x.ok).length
      return res.status(sent ? 200 : 502).json({ ok: sent === fr.to.length, sent, total: fr.to.length, results, quota: results.some(x => x.quota) })
    }

    // POST /api/meta/chat-react { phone, id, reaction } → Green sendReaction (an empty reaction takes ours back)
    if (action === 'chat-react') {
      const { phone, id, reaction } = req.body || {}
      const p = normalizePhone(phone), mid = cleanMsgId(id), emo = cleanReaction(reaction)
      if (!p || !mid || emo === null) return res.status(400).json({ error: 'phone, id and one emoji required' })
      const r = await greenFetch(greenUrl('sendReaction'), { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatId: `${p}@c.us`, idMessage: mid, reaction: emo }), signal: AbortSignal.timeout(15000) }).catch(e => ({ ok: false, status: 0, text: async () => e.message }))
      const t = await r.text().catch(() => '')
      if (!r.ok) return res.status(502).json({ error: r.status === 466 ? 'המכסה החודשית של Green API נגמרה' : `Green API ${r.status || ''}: ${String(t).slice(0, 140)}`, quota: r.status === 466 })
      let d = {}; try { d = JSON.parse(t) } catch {}
      return res.status(200).json({ ok: true, idMessage: d.idMessage || null })
    }

    // POST /api/meta/chat-send-file { phone, fileName, fileType, fileBase64, caption } → sendFileByUpload
    if (action === 'chat-send-file') {
      const { phone, fileName, fileType, fileBase64, caption } = req.body || {}
      const p = normalizePhone(phone)
      if (!p || !fileName || !fileBase64) return res.status(400).json({ error: 'phone, fileName, fileBase64 required' })
      const buffer = Buffer.from(fileBase64, 'base64')
      const fd = new FormData()
      fd.append('chatId', `${p}@c.us`)
      fd.append('file', new Blob([buffer], { type: fileType || 'application/octet-stream' }), fileName)
      fd.append('fileName', fileName)
      if (caption) fd.append('caption', caption)
      const r = await greenFetch(greenUrl('sendFileByUpload'), { method: 'POST', body: fd, signal: AbortSignal.timeout(60000) })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) return res.status(502).json({ error: r.status === 466 ? 'Green API 466 — המכסה החודשית של Green API נגמרה' : `Green API file send failed (${r.status})`, quota: r.status === 466, detail: d })
      return res.status(200).json({ ok: true, idMessage: d.idMessage || null })
    }

    return res.status(404).json({ error: `Unknown chat action: ${action}` })
  } catch (e) {
    return res.status(502).json({ error: e.message || 'Green API proxy error' })
  }
}

// ── Diagnostics ───────────────────────────────────────────────────────────────
// GET /api/meta/diagnostics — returns which env vars are set vs missing
async function handleDiagnostics(req, res) {
  if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  const check = (v) => v ? '✅ set' : '❌ MISSING'
  return res.status(200).json({
    supabase: {
      SUPABASE_URL:         check(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL),
      SUPABASE_SERVICE_KEY: check(process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY),
    },
    whatsapp_greenapi: {
      WA_GREENAPI_INSTANCE:  check(process.env.WA_GREENAPI_INSTANCE),
      WA_GREENAPI_TOKEN:     check(process.env.WA_GREENAPI_TOKEN),
      BUSINESS_NOTIFY_CHATID:check(process.env.BUSINESS_NOTIFY_CHATID),
    },
    email: {
      GMAIL_USER:         check(process.env.GMAIL_USER),
      GMAIL_APP_PASSWORD: check(process.env.GMAIL_APP_PASSWORD),
    },
    meta_leads: {
      META_PAGE_ACCESS_TOKEN: check(process.env.META_PAGE_ACCESS_TOKEN || process.env.WA_META_TOKEN),
      META_SYSTEM_USER_TOKEN: check(process.env.META_SYSTEM_USER_TOKEN),
      META_CAPI_TOKEN:        check(process.env.META_CAPI_TOKEN),
      META_CAPI_TOKEN_LEGACY: check(process.env.META_CAPI_TOKEN_LEGACY),
      WA_META_TOKEN:          check(process.env.WA_META_TOKEN),
      META_PAGE_IDS:          check(process.env.META_PAGE_IDS || process.env.META_PAGE_ID),
      META_APP_SECRET:        check(process.env.META_APP_SECRET) + ' (optional)',
    },
    supermetrics: {
      SUPERMETRICS_API_KEY: check(process.env.SUPERMETRICS_API_KEY),
    },
    green_api_url: (() => {
      const inst = process.env.WA_GREENAPI_INSTANCE || ''
      const region = inst.slice(0, 4)
      return region ? `https://${region}.api.greenapi.com/waInstance${inst}/...` : 'https://api.green-api.com/...'
    })(),
  })
}

// ── Supermetrics proxy ────────────────────────────────────────────────────────
// Merged here (instead of a separate file) to stay within Vercel Hobby 12-function limit.

// Per-source query config — mirrors the original URLs provided by the user exactly.
// No `fields` parameter: Supermetrics returns its default field set and rejects
// custom field lists that don't exactly match the connection's schema.
const SM_SOURCES = {
  fa: {
    label:       'Facebook Ads',
    ds_id:       'FA',
    ds_accounts: 'list.all_accounts',
    // ds_user omitted — auto-resolves, avoids stale cached schedule_id
    fields:      ['adcampaign_name', 'impressions', 'Clicks', 'cost', 'reach', 'CTR', 'CPC'],
  },
  gawa: {
    label:       'Google Analytics',
    ds_id:       'GAWA',
    ds_accounts: 'list.all_accounts',
    ds_user:     'afik.hanahal@gmail.com',
    fields:      ['date', 'sessions', 'activeUsers', 'newUsers', 'screenPageViews', 'bounceRate', 'averageSessionDuration'],
  },
  igi: {
    label:       'Instagram Insights',
    ds_id:       'IGI',
    ds_accounts: '17841445211723833',
    ds_user:     '3729535990520124',
    report_type: 'AccountInsightsDaily',
    // NOTE: do NOT add 'follower_count' (New followers) — that metric rejects any
    // date range that includes the current day, which makes the WHOLE query fail
    // with a 500 ("only supports querying data for the last 30 days excluding the
    // current day"), so no Instagram data shows at all. reach + profile_views are
    // the daily metrics that actually return data.
    fields:      ['date', 'reach', 'profile_views'],
  },
  device: {
    label:       'GA4 Device Breakdown',
    ds_id:       'GAWA',
    ds_accounts: 'list.all_accounts',
    ds_user:     'afik.hanahal@gmail.com',
    // Field order MUST match the frontend row parser in AnalyticsDashboard:
    // [deviceCategory, sessions, activeUsers, newUsers, bounceRate, screenPageViews, averageSessionDuration]
    fields:      ['deviceCategory', 'sessions', 'activeUsers', 'newUsers', 'bounceRate', 'screenPageViews', 'averageSessionDuration'],
  },
  traffic: {
    label:       'GA4 Traffic Overview',
    ds_id:       'GAWA',
    ds_accounts: 'list.all_accounts',
    ds_user:     'afik.hanahal@gmail.com',
    fields:      ['date', 'sessions', 'activeUsers', 'newUsers', 'screenPageViews', 'bounceRate', 'averageSessionDuration'],
  },
}

// Recursively coerce Supermetrics' nested error object into a human-readable string.
// Their API returns shapes like { error: { code, message, description } } or
// { meta: { error: '...' } } — the frontend was getting "[object Object]"
// because we were forwarding the whole object.
function flattenError(payload, status) {
  const e = payload?.error ?? payload?.meta?.error ?? payload?.message
  if (!e) return `HTTP ${status}`
  if (typeof e === 'string') return e
  if (typeof e === 'object') {
    // Supermetrics shapes: { code, message, description }
    return e.description || e.message || e.code || JSON.stringify(e).slice(0, 300)
  }
  return String(e)
}

// Supermetrics' /enterprise/v2/query/data/json returns the result table in
// `body.data` as an array-of-arrays: [ [header...], [row...], [row...] ].
// (It is NOT an object with .headers/.rows — that mismatch is what previously
// made every query look "empty" and fall through to a broken async poll.)
// This normalises that shape into { headers, rows } for the rest of the code.
function extractTable(body) {
  const d = body?.data
  if (Array.isArray(d) && d.length) {
    return { headers: d[0] || [], rows: d.slice(1) }
  }
  // Tolerate the alternative {headers, rows} object shape, just in case.
  if (d && Array.isArray(d.rows)) return { headers: d.headers || [], rows: d.rows }
  return { headers: [], rows: [] }
}

// Most queries return their data inline in the submit response. For the rare
// async case (status_code reports the job is still running), poll the STATUS
// endpoint — /enterprise/v2/query/status?schedule_id=… — until rows appear.
// Waits up to ~25s (fits inside our 30s function maxDuration).
async function pollSupermetricsResult(scheduleId, source) {
  const url = `https://api.supermetrics.com/enterprise/v2/query/status?schedule_id=${encodeURIComponent(scheduleId)}&api_key=${encodeURIComponent(SUPERMETRICS_API_KEY)}`
  const start = Date.now()
  let delayMs = 800
  while (Date.now() - start < 25000) {
    await new Promise(res => setTimeout(res, delayMs))
    delayMs = Math.min(delayMs * 1.4, 3000)
    let r
    try { r = await fetch(url, { signal: AbortSignal.timeout(15000) }) }
    catch (e) { console.warn(`[supermetrics/poll ${source}] fetch error: ${e.message}`); continue }
    const txt = await r.text()
    let b; try { b = JSON.parse(txt) } catch { b = {} }
    if (!r.ok || b?.error) return { ok: false, error: flattenError(b, r.status) }
    const status = b?.meta?.status_code || b?.data?.status
    const { headers, rows } = extractTable(b)
    if (rows.length) return { ok: true, headers, rows, meta: b?.meta || {} }
    if (['FAILED', 'failed', 'ERROR', 'error'].includes(status)) {
      return { ok: false, error: flattenError(b, r.status) }
    }
    // SUCCESS-but-empty or still running — keep polling until rows arrive
  }
  return { ok: false, error: 'Query timed out after 25s — Supermetrics still processing' }
}

// Convert relative range (last_7_days, last_30_days, etc.) to explicit custom dates.
// This ensures every calendar day gets a unique cache key in Supermetrics so stale
// schedule_ids never block us.
function rangeToCustomDates(range) {
  const today = new Date()
  const pad = n => String(n).padStart(2,'0')
  const fmt = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`
  const end_date = fmt(today)
  const days = { last_7_days:7, last_14_days:14, last_30_days:30, last_month:30, last_90_days:90, yesterday:1 }[range] || 7
  const start = new Date(today); start.setDate(start.getDate() - days)
  return { date_range_type: 'custom', start_date: fmt(start), end_date }
}

async function handleSupermetrics(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })
  if (!checkAuth(req))        return res.status(401).json({ error: 'Unauthorized' })
  if (!SUPERMETRICS_API_KEY)  return res.status(500).json({ error: 'SUPERMETRICS_API_KEY not configured in Vercel env vars' })

  const source = (req.query.source || 'fa').toLowerCase()
  const range  = req.query.range   || 'last_7_days'
  const cfg    = SM_SOURCES[source]
  if (!cfg) return res.status(400).json({ error: `Unknown source: ${source}. Use fa, gawa, or igi.` })

  const { date_range_type, start_date, end_date } = rangeToCustomDates(range)

  const query = {
    ds_id:           cfg.ds_id,
    ds_accounts:     cfg.ds_accounts,
    ...(cfg.ds_user ? { ds_user: cfg.ds_user } : {}),
    fields:          cfg.fields,
    ...(cfg.report_type ? { report_type: cfg.report_type } : {}),
    date_range_type,
    start_date,
    end_date,
    max_rows:        1000,
    api_key:         SUPERMETRICS_API_KEY,
  }
  try {
    const url  = `https://api.supermetrics.com/enterprise/v2/query/data/json?json=${encodeURIComponent(JSON.stringify(query))}`
    console.log(`[supermetrics] querying ${source} (${range})`)
    const r    = await fetch(url, { signal: AbortSignal.timeout(15000) })
    const text = await r.text()
    let body; try { body = JSON.parse(text) } catch { body = {} }
    if (!r.ok || body?.error || body?.meta?.error) {
      const msg = flattenError(body, r.status)
      console.error(`[supermetrics] ${source} submit failed: ${msg}`)
      return res.status(502).json({ error: msg, source, status: r.status })
    }
    // The result table is normally returned inline in the submit response.
    let { headers, rows } = extractTable(body)
    const scheduleId = body?.meta?.schedule_id || body?.data?.schedule_id || body?.schedule_id
    // Only if the data hasn't materialised yet do we poll the status endpoint.
    if (rows.length === 0 && scheduleId) {
      console.log(`[supermetrics] ${source} no inline rows (schedule_id=${scheduleId.slice(0, 12)}…) — polling status`)
      const polled = await pollSupermetricsResult(scheduleId, source)
      if (!polled.ok) {
        console.error(`[supermetrics] ${source} poll failed: ${polled.error}`)
        return res.status(502).json({ error: polled.error, source, schedule_id: scheduleId })
      }
      headers = polled.headers
      rows    = polled.rows
    }
    console.log(`[supermetrics] ${source} → ${rows.length} rows ready`)
    return res.status(200).json({
      source, range, label: cfg.label,
      headers, rows,
      meta: body?.meta || {},
    })
  } catch (e) {
    console.error(`[supermetrics] ${source} exception: ${e.message}`)
    return res.status(502).json({ error: e.message || 'Supermetrics request failed', source })
  }
}

// ── Google Analytics 4 (direct Data API) ──────────────────────────────────────
// GET /api/meta/ga4?days=28[&fresh=1]   full report (KPIs vs previous period, trend, channels, pages, …)
// GET /api/meta/ga4?realtime=1           active users in the last 30 minutes
async function handleGA4(req, res) {
  if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  try {
    const q = req.query || {}
    const data = q.realtime ? await GA4.realtime() : await GA4.report({ days: q.days, fresh: !!q.fresh })
    res.setHeader('Cache-Control', 'no-store')
    return res.status(200).json(data)
  } catch (e) {
    console.error(`[ga4] ${e.message}`)
    return res.status(502).json({ configured: true, error: e.message, kind: e.kind || 'api', serviceAccount: GA4.ga4Credentials().email || '' })
  }
}

// POST /api/meta/ga4-dash { type: dashboard|realtime|page|test, start, end, path, fresh } → the analytics dashboard
// (the same reports as the Korkos site, lib/ga4.js dash). POST /api/meta/ga4-property { property } saves the property id
// (app_settings 'ga4_property_id', used when GA4_PROPERTY_ID isn't set) and tests the connection.
let ga4PropCache = { v: '', at: 0 }
async function ga4Property() {
  if (process.env.GA4_PROPERTY_ID) return ''
  if (Date.now() - ga4PropCache.at < 10 * 60000) return ga4PropCache.v
  try { const { data } = await sb().from('app_settings').select('value').eq('key', 'ga4_property_id').maybeSingle(); ga4PropCache = { v: String(data?.value || '').replace(/\D/g, ''), at: Date.now() } } catch { ga4PropCache = { v: '', at: Date.now() } }
  return ga4PropCache.v
}
async function handleGA4Dash(req, res, action) {
  if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  res.setHeader('Cache-Control', 'no-store')
  const b = req.body || {}
  try {
    if (action === 'ga4-property') {
      if (req.method !== 'POST') return res.status(200).json({ property: (await ga4Property()) || GA4.ga4Credentials().property, fromEnv: !!process.env.GA4_PROPERTY_ID })
      const v = String(b.property || '').replace(/\D/g, '')
      if (!v) return res.status(400).json({ error: 'property id required' })
      await sb().from('app_settings').upsert({ key: 'ga4_property_id', value: v, updated_at: new Date().toISOString() }, { onConflict: 'key' })
      ga4PropCache = { v, at: Date.now() }
      return res.status(200).json(await GA4.dash({ type: 'test' }, { property: v }))
    }
    return res.status(200).json(await GA4.dash(b, { property: await ga4Property(), fresh: !!b.fresh }))
  } catch (e) {
    console.error(`[ga4-dash] ${e.message}`)
    const cred = GA4.ga4Credentials()
    return res.status(e.kind === 'request' ? 400 : 502).json({ configured: true, error: e.message, kind: e.kind || 'api', serviceAccount: cred.email || '', keyId: cred.keyId || '' })
  }
}

// ── Lead analysis ─────────────────────────────────────────────────────────────
// POST /api/meta/lead-analyze { lead, ai = true } → rule-based score + Claude briefing (see lib/lead-analyze.js)
async function handleLeadAnalyze(req, res) {
  if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  const { lead, ai = true, research = null } = req.body || {}
  if (!lead || (!lead.phone && !lead.name && !lead.msg)) return res.status(400).json({ error: 'lead required' })
  try {
    return res.status(200).json(await analyzeLead(lead, { useAI: ai !== false, research: research && typeof research === 'object' ? research : null }))
  } catch (e) {
    console.error('[lead-analyze]', e.message)
    return res.status(500).json({ error: e.message })
  }
}

// POST /api/meta/chat-summary { lead } → the WhatsApp conversation with the lead, summarized for the lead card
// (lib/chat-summary.js): what was discussed, what they want, what was agreed, open questions, next step, suggested stage
async function handleChatSummary(req, res) {
  if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  const { lead } = req.body || {}
  if (!lead || !lead.phone) return res.status(400).json({ error: 'lead with a phone required' })
  try {
    const r = await summarizeChat(lead)
    return res.status(r.error ? (r.code === 'empty' || r.code === 'no_phone' ? 200 : 502) : 200).json(r)
  } catch (e) {
    console.error('[chat-summary]', e.message)
    return res.status(500).json({ error: e.message })
  }
}

// The admin's mic (src/SmartVoiceInput.jsx, src/lib/voiceService.js) — nothing is stored, the audio goes straight to the provider:
//   GET  voice-status → { provider: 'openai' | 'elevenlabs' | '', ai } — is server transcription set up (else the browser hears)
//   POST voice-transcribe?mime=&lang=&hint=  (body: the raw audio of one ≤ 4 MB segment) → { text } (lib/transcribe.js)
//   POST voice-process { transcript, mode: exact|smart|call|task, contextType, lang, hint } → { text, summary, tasks, review }
//        (lib/voice-process.js); dictation-polish (the first version's call) = exact mode
async function readRaw(req, limit) {   // the handler already read the bytes (bodyParser is off)
  const buf = req.rawBuffer || Buffer.alloc(0)
  if (buf.length > limit) throw Object.assign(new Error('too large'), { code: 'too_large' })
  return buf
}
async function handleVoice(req, res, path) {
  if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  if (path === 'voice-status') return res.status(200).json({ provider: voiceProvider(), ai: !!String(process.env.ANTHROPIC_API_KEY || '').trim() })
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  try {
    if (path === 'voice-transcribe') {
      let buf
      try { buf = await readRaw(req, MAX_SEGMENT_BYTES + 1024) } catch (e) { return res.status(413).json({ error: 'audio segment too large', code: 'too_large' }) }
      const q = req.query || {}
      const r = await transcribeAudio(buf, { mime: q.mime, lang: q.lang, hint: vocabHint(String(q.hint || '').split(',').slice(0, 12)) })
      const status = !r.error ? 200 : r.code === 'no_provider' ? 501 : r.code === 'too_large' ? 413 : r.code === 'format' || r.code === 'empty' ? 400 : 502
      return res.status(status).json(r)
    }
    const b = req.body || {}
    const legacy = path === 'dictation-polish'
    const r = await processVoice({ transcript: legacy ? b.text : b.transcript, mode: legacy ? (b.kind === 'task' ? 'task' : 'exact') : b.mode, contextType: b.contextType || b.kind, lang: b.lang, hint: b.hint }, { ask: claudeJson })
    return res.status(r.error ? (r.code === 'empty' ? 400 : 502) : 200).json(r)
  } catch (e) {
    console.error('[voice]', path, e.message)
    return res.status(500).json({ error: e.message, code: 'server' })
  }
}

// POST /api/meta/lead-research { lead } → who the person is, from public sources (lib/lead-research.js); the panel
// runs it before lead-analyze and passes the result in, so each step has its own time budget
async function handleLeadResearch(req, res) {
  if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  const { lead } = req.body || {}
  if (!lead || (!lead.phone && !lead.name)) return res.status(400).json({ error: 'lead with a name or phone required' })
  try {
    // their own recent WhatsApp messages + repeat inquiries help the search (same dossier as the analysis)
    // (capped at 4 s: the research has its own budget and the WhatsApp history is only a hint for it)
    const d = await Promise.race([buildDossier(lead).catch(() => null), new Promise(r => setTimeout(() => r(null), 4000))])
    const extras = d ? { chatSample: d.chat.filter(m => m.dir === 'in').slice(-6).map(m => m.text.slice(0, 160)), repeats: d.repeats } : {}
    return res.status(200).json(await researchLead(lead, { extras }))
  } catch (e) {
    console.error('[lead-research]', e.message)
    return res.status(500).json({ error: e.message })
  }
}

// ── Booking page (our own Calendly: /book) ────────────────────────────────────
//  public: GET booking-config · GET booking-slots?type=&from=&days=[&m=] · POST booking-create
//          GET booking-manage?m= · POST booking-reschedule {m, start} · POST booking-cancel-self {m}  (m = the client's private key)
//          GET booking-oauth-callback (Google sends the office back here after "connect the calendar")
//  admin:  GET booking-admin · POST booking-settings {config} · POST booking-connect → {url} · POST booking-disconnect
//          POST booking-cancel {id} · POST booking-resend {id} · POST booking-test-email
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
function oauthPage(ok, text, what = 'היומן', extra = null) {
  const more = extra?.href && /^https:\/\//.test(extra.href) ? `<a href="${esc(extra.href)}" target="_blank" rel="noopener" style="display:inline-block;margin:16px 8px 0;border:1px solid #8490D8;color:#C9CEF2;font-weight:700;padding:11px 22px;border-radius:999px;text-decoration:none">${esc(extra.label || 'פתיחה')}</a>` : ''
  return `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>חיבור ${what}</title></head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#09090F;color:#E8E4D8;font-family:Heebo,Arial,sans-serif">
<div style="max-width:420px;padding:32px;text-align:center"><div style="font-size:44px">${ok ? '✅' : '⚠️'}</div>
<h1 style="font-size:22px;margin:12px 0">${ok ? `${what} חובר` : 'החיבור לא הצליח'}</h1><p style="line-height:1.7;color:#B9B5AA">${esc(text)}</p>
${more}<a href="${what === 'Google Drive' ? '/admin-panel/assets' : what === 'Search Console' ? '/admin-panel/seo?view=gsc' : '/admin-panel/bookings'}" style="display:inline-block;margin:16px 8px 0;background:#8490D8;color:#09090F;font-weight:700;padding:12px 28px;border-radius:999px;text-decoration:none">חזרה לפאנל</a></div></body></html>`
}
// ── Documents & digital signatures (admin "מסמכים וחתימות", src/DocumentsTab.jsx; the client's page src/SignPage.jsx) ──────
//  admin:  GET docs-list[?status=&q=&lead=] → { docs, stats, status } · GET docs-get?id= → { doc, events, chain, urls }
//          POST docs-create {client, property, fees, agent, logo, terms, expiryDays, title, leadId, propertyId} · POST docs-update {id, …}
//          POST docs-send {id, via: [whatsapp|email], personal | messageId (SIGN_MESSAGES) | text (the edited wording, {link} = the link), renew} · POST docs-link {id} (a fresh link to paste anywhere)
//          POST docs-reopen {id} (a sent, unsigned document → a draft again: the old link dies, edit, send the corrected one)
//          POST docs-restore {id} (undo docs-reopen while nothing was sent again: the client's old link works again)
//          POST docs-cancel {id} · GET docs-file?id=&kind=original|signed|docx (the bytes) · GET/POST docs-settings · POST docs-clauses {clauses|reset}
//          POST docs-preview {…document input} → the PDF of what the wizard shows now (never stored)
//  public: GET sign-open?t= → { view } | { view, blocked } · POST sign-otp {t, via} · POST sign-submit {t, code, name, idNumber, agree, signature}
//          GET sign-file?t=&kind=original|signed (the PDF the client sees / the signed copy)
//  Everything is lib/documents-server.js; rules and texts lib/documents.js.
async function handleDocs(req, res, action) {
  const pub = action.startsWith('sign-')
  if (!pub && !checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  if (!Docs.ready()) return res.status(503).json({ error: 'Supabase לא מוגדר (SUPABASE_URL / SUPABASE_SERVICE_KEY)' })
  const b = req.body || {}
  const sendFile = f => { if (!f) return res.status(404).json({ error: 'הקובץ לא נמצא' }); res.setHeader('Content-Type', f.type); res.setHeader('Content-Disposition', `${req.query?.dl ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(f.name)}`); res.setHeader('Cache-Control', 'private, no-store'); res.setHeader('X-Robots-Tag', 'noindex'); return res.status(200).end(Buffer.from(f.bytes)) }
  try {
    if (pub) {
      const t = String(req.query?.t || b.t || '')
      if (action === 'sign-open') { const office = isAdminReq(req) || req.query?.office === '1'; const r = await Docs.openByToken(t, req, { office }); return res.status(r.code || 200).json(r) }
      if (action === 'sign-otp') { const r = await Docs.sendOtp(t, b.via, req); return res.status(r.code || 200).json(r) }
      if (action === 'sign-submit') { const r = await Docs.submitSignature(t, b, req); return res.status(r.code || 200).json(r) }
      if (action === 'sign-file') return sendFile(await Docs.signedFileByToken(t, ['signed', 'signature', 'docx', 'agent'].includes(req.query?.kind) || /^annex\d{1,2}$/.test(String(req.query?.kind || '')) ? req.query.kind : 'original'))
      return res.status(404).json({ error: `Unknown path: ${action}` })
    }
    if (action === 'docs-list') {
      await Docs.sweepExpired().catch(() => 0)
      const docs = await Docs.listDocs({ status: req.query?.status, q: req.query?.q, lead: req.query?.lead, project: req.query?.project, limit: req.query?.limit })
      return res.status(200).json({ docs, status: Docs.status() })
    }
    // templates: GET docs-templates → { templates, builtin } · GET docs-template?id= · POST docs-template {…} (id = update) · POST docs-template-delete {id}
    // POST docs-extract (the file's bytes; ?name=&type=) → { text, method, pages, warnings, source } (the file is kept under templates/)
    if (action === 'docs-templates') { const r = await Docs.listTemplates({ all: !!req.query?.all }); return res.status(200).json({ ...r, builtin: await Docs.getTemplate('brokerage') }) }
    if (action === 'docs-template') {
      if (req.method === 'POST') { const r = await Docs.saveTemplate(b, { by: 'admin' }); return res.status(r.error ? 400 : 200).json(r) }
      const t = await Docs.getTemplate(req.query?.id)
      return t ? res.status(200).json({ template: t }) : res.status(404).json({ error: 'התבנית לא נמצאה' })
    }
    if (action === 'docs-template-delete') { const r = await Docs.deleteTemplate(b.id); return res.status(r.error ? 400 : 200).json(r) }
    if (action === 'docs-extract') {
      const bytes = req.rawBuffer || Buffer.alloc(0)
      const r = await Docs.extractUpload(bytes, { name: String(req.query?.name || ''), type: String(req.query?.type || req.headers['content-type'] || '') })
      return res.status(r.error ? 400 : 200).json(r)
    }
    if (action === 'docs-missing') { const d = await Docs.getDoc(req.query?.id); return d ? res.status(200).json({ missing: await Docs.docMissing(d) }) : res.status(404).json({ error: 'המסמך לא נמצא' }) }
    if (action === 'docs-get') {
      const doc = await Docs.getDoc(req.query?.id)
      if (!doc) return res.status(404).json({ error: 'המסמך לא נמצא' })
      const events = await Docs.listEvents(doc.id)
      return res.status(200).json({ doc, events, chain: Docs.verifyChain(events), drive: { connected: await Drive.connected().catch(() => false) }, urls: { original: await Docs.fileUrl(doc.original_path), signed: await Docs.fileUrl(doc.signed_path), signature: await Docs.fileUrl(doc.signature_path) } })
    }
    if (action === 'docs-create') { const r = await Docs.createDoc(b, { req }); return res.status(r.errors ? 400 : 201).json(r) }
    if (action === 'docs-update') { const r = await Docs.updateDoc(b.id, b, { req }); return res.status(r.errors || r.error ? 400 : 200).json(r) }
    if (action === 'docs-send') { const r = await Docs.sendDoc(b.id, { via: b.via, personal: b.personal, messageId: String(b.messageId || ''), text: String(b.text || '').slice(0, 2000), renew: !!b.renew, req }); return res.status(r.error ? 400 : 200).json(r) }
    if (action === 'docs-link') { const r = await Docs.newLink(b.id, { req }); return res.status(r.error ? 400 : 200).json(r) }
    if (action === 'docs-reopen') { const r = await Docs.reopenDoc(b.id, { req }); return res.status(r.error ? 400 : 200).json(r) }
    if (action === 'docs-restore') { const r = await Docs.restoreDoc(b.id, { req }); return res.status(r.error ? 400 : 200).json(r) }
    if (action === 'docs-cancel') { const r = await Docs.cancelDoc(b.id, { req }); return res.status(r.error ? 400 : 200).json(r) }
    if (action === 'docs-delete') { const r = await Docs.deleteDoc(b.id, { req }); return res.status(r.error ? 400 : 200).json(r) }
    if (action === 'docs-file') return sendFile(await Docs.docFile(req.query?.id, req.query?.kind || 'original'))
    // appendices: POST docs-annex-url { name, type, size } → { path, signedUrl } (the browser PUTs the file there) · GET docs-annex?path= (view one)
    if (action === 'docs-annex-url') { const r = await Docs.annexUploadUrl(b); return res.status(r.error ? 400 : 200).json(r) }
    if (action === 'docs-annex') return sendFile(await Docs.annexFile(req.query?.path))
    if (action === 'docs-preview') {
      const { cleanDocInput } = await import('../lib/documents.js')
      const settings = await Docs.getSettings()
      const ptp = b.templateId && b.templateId !== 'brokerage' ? await Docs.getTemplate(b.templateId).catch(() => null) : null
      const { data, errors } = cleanDocInput({ ...b, fees: { vatRate: settings.vatRate, ...(b.fees || {}) }, agent: b.agent?.name ? b.agent : settings.agent, logo: b.logo || settings.logo }, ptp ? { requireProperty: !!ptp.sections.property, requireFees: !!ptp.sections.fees, requireAgent: false } : {})
      if (errors.length) return res.status(400).json({ errors })
      const annexWhy = await Docs.annexCheck(data)
      if (annexWhy) return res.status(400).json({ errors: [annexWhy] })
      return sendFile({ bytes: await Docs.renderCurrent({ number: b.number || 'טיוטה', status: 'draft', data, created_at: new Date().toISOString(), template_id: b.templateId && b.templateId !== 'brokerage' ? b.templateId : null, project_name: data.projectName }), type: 'application/pdf', name: 'preview.pdf' })
    }
    if (action === 'docs-agent-signature') { if (req.method !== 'POST') return res.status(200).json(await Docs.agentSignatureInfo()); const r = await Docs.saveAgentSignature(b); return res.status(r.code || 200).json(r) }
    if (action === 'docs-settings') return res.status(200).json({ settings: req.method === 'POST' ? await Docs.saveSettings(b) : await Docs.getSettings(), status: Docs.status() })
    // reminders: POST docs-remind { id, now: true, messageId?, text?, via? } sends one now (the wording picked / edited in the drawer) · { id, off: true | false } = "no reminders for this document"
    if (action === 'docs-remind') {
      if (b.now) { const r = await Docs.remindUnsigned({ only: String(b.id || ''), force: true, max: 1, messageId: String(b.messageId || ''), text: String(b.text || '').slice(0, 1500), via: Array.isArray(b.via) ? b.via.filter(v => v === 'whatsapp' || v === 'email') : [] }); return res.status(200).json({ ...r, ok: r.sent > 0, doc: await Docs.getDoc(b.id) }) }
      const r = await Docs.setNoRemind(b.id, !!b.off); return res.status(r.error ? 400 : 200).json(r)
    }
    // Google Drive: GET docs-drive-status · POST docs-drive-connect → { url } · POST docs-drive-disconnect · POST docs-drive-sync { id? }
    if (action === 'docs-drive-status') return res.status(200).json(await Docs.driveStatus())
    if (action === 'docs-drive-connect') { if (!GCal.oauthReady()) return res.status(400).json({ error: 'GOOGLE_OAUTH_CLIENT_ID / GOOGLE_OAUTH_CLIENT_SECRET חסרים ב-Vercel' }); return res.status(200).json({ url: Drive.authUrl() }) }
    if (action === 'docs-drive-disconnect') { await Drive.disconnect(); return res.status(200).json({ ok: true }) }
    if (action === 'docs-drive-sync') {
      if (b.id) { const d = await Docs.getDoc(b.id); if (!d) return res.status(404).json({ error: 'המסמך לא נמצא' }); const kinds = [d.original_path ? 'original' : '', d.signed_path ? 'signed' : ''].filter(Boolean); for (const k of kinds) await Docs.driveQueue(d, k); const r = await Docs.driveSyncDoc(d); return res.status(200).json({ ...r, doc: await Docs.getDoc(b.id) }) }
      return res.status(200).json(await Docs.driveTick({ max: 6 }))
    }
    if (action === 'docs-clauses') { await Docs.saveClauses(b.clauses, { reset: !!b.reset }); return res.status(200).json({ settings: await Docs.getSettings() }) }
    return res.status(404).json({ error: `Unknown path: ${action}` })
  } catch (e) { console.error('[docs]', action, e.message); return res.status(500).json({ error: e.message }) }
}

// ── Image library (admin "תמונות האתר", src/MediaLibraryTab.jsx) ─────────────────────────────────────────────────────
//  GET  media-status → { canReplace, repo, branch }
//  POST media-replace { path: '/img/ceo.webp', content: <base64>, type } → commits public<path> on the content branch
//       (GITHUB_CONTENT_TOKEN, a fine-grained token with Contents: read & write on the repository) → Vercel redeploys
const GH_REPO = () => process.env.GITHUB_CONTENT_REPO || 'afikhanahal-creator/afik-hanahal'
const GH_BRANCH = () => process.env.GITHUB_CONTENT_BRANCH || 'main'
async function handleMedia(req, res, action) {
  if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  res.setHeader('Cache-Control', 'no-store')
  const token = process.env.GITHUB_CONTENT_TOKEN || ''
  if (action === 'media-status') return res.status(200).json({ canReplace: !!token, repo: GH_REPO(), branch: GH_BRANCH() })
  if (action !== 'media-replace' || req.method !== 'POST') return res.status(404).json({ error: `Unknown path: ${action}` })
  if (!token) return res.status(400).json({ ok: false, setup: true, error: 'GITHUB_CONTENT_TOKEN חסר ב-Vercel' })
  const { REPLACEABLE, mimeFor } = await import('../lib/site-images.js')
  const b = req.body || {}
  const p = String(b.path || '')
  if (!REPLACEABLE.test(p)) return res.status(400).json({ ok: false, error: 'אפשר להחליף רק תמונות מתוך /img או את הלוגו' })
  const content = String(b.content || '').replace(/^data:[^,]*,/, '')
  if (!content || content.length > 4_000_000 || !/^[A-Za-z0-9+/=\s]+$/.test(content)) return res.status(400).json({ ok: false, error: 'קובץ ריק או גדול מדי (עד 3MB)' })
  const ext = p.split('.').pop()
  if (b.type && mimeFor(ext) && b.type !== mimeFor(ext)) return res.status(400).json({ ok: false, error: `הקובץ צריך להיות ${ext.toUpperCase()} כדי לשמור על אותו שם` })
  const api = `https://api.github.com/repos/${GH_REPO()}/contents/public${p}`
  const H = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'afik-hanahal-admin' }
  try {
    const cur = await fetch(`${api}?ref=${encodeURIComponent(GH_BRANCH())}`, { headers: H, signal: AbortSignal.timeout(10000) })
    const sha = cur.ok ? (await cur.json()).sha : undefined
    const put = await fetch(api, {
      method: 'PUT', headers: { ...H, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(20000),
      body: JSON.stringify({ message: `Admin image library: replace ${p}`, content: content.replace(/\s+/g, ''), branch: GH_BRANCH(), ...(sha ? { sha } : {}) }),
    })
    const d = await put.json().catch(() => ({}))
    if (!put.ok) return res.status(502).json({ ok: false, error: `GitHub ${put.status}: ${String(d.message || '').slice(0, 160)}` })
    return res.status(200).json({ ok: true, commit: d.commit?.sha?.slice(0, 7) || '', path: p })
  } catch (e) { return res.status(502).json({ ok: false, error: e.message }) }
}

async function handleBooking(req, res, action) {
  try {
    if (action === 'booking-config') {
      const [cfg, st] = await Promise.all([Booking.loadConfig(), GCal.status()])
      res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=600')
      return res.status(200).json(Booking.publicConfig(cfg, st.connected))
    }
    if (action === 'booking-slots') {
      const q = req.query || {}
      const m = String(q.m || '')
      const r = await Booking.slots({ typeId: String(q.type || ''), from: String(q.from || ''), days: Number(q.days) || 7, m })
      res.setHeader('Cache-Control', m ? 'no-store' : 'public, s-maxage=20, stale-while-revalidate=40')
      return res.status(200).json(r)
    }
    if (['booking-manage', 'booking-reschedule', 'booking-cancel-self'].includes(action)) {
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('X-Robots-Tag', 'noindex')
      const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()
      const body = req.body || {}
      if (action !== 'booking-manage' && req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
      const r = action === 'booking-manage' ? await Booking.manage(String(req.query?.m || ''), { ip, client: SUPABASE_URL && SUPABASE_KEY ? sb() : null })
        : action === 'booking-reschedule' ? await Booking.reschedule(sb(), String(body.m || ''), String(body.start || ''), { ip })
        : await Booking.cancelByClient(sb(), String(body.m || ''), { ip })
      return res.status(r.ok ? 200 : r.status || 400).json(r)
    }
    if (action === 'booking-create') {
      if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
      res.setHeader('Cache-Control', 'no-store')
      const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()
      const r = await Booking.create(sb(), req.body || {}, { ip })
      return res.status(r.ok ? 200 : r.status || 400).json(r)
    }
    if (action === 'booking-oauth-callback') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8')
      res.setHeader('Cache-Control', 'no-store')
      const q = req.query || {}
      if (Drive.isDriveState(q.state)) {   // the documents module's Google Drive connection shares this callback URL
        if (q.error) return res.status(200).end(oauthPage(false, q.error === 'access_denied' ? 'לא אישרתם גישה ל-Google Drive. אפשר לנסות שוב מהגדרות המסמכים.' : `Google: ${q.error}`, 'Google Drive'))
        if (!Drive.stateValid(q.state)) return res.status(400).end(oauthPage(false, 'הקישור פג. לחצו שוב "חיבור Google Drive" בהגדרות המסמכים.', 'Google Drive'))
        try {
          const { email } = await Drive.connect(String(q.code || ''))
          const t = await Drive.test()   // the token alone isn't enough: the Drive API must be enabled in the Google project
          if (!t.ok && t.kind === 'api-off') return res.status(200).end(oauthPage(false, `החשבון ${email || ''} אושר, אבל ה-Google Drive API עוד לא מופעל בפרויקט של Google. לחצו על "הפעלת ה-API", אשרו (Enable), ואז במערכת: "מדיה וגיבוי בענן" → "בדיקת החיבור". אין צורך לחבר שוב.`, 'Google Drive', { href: t.link, label: 'הפעלת ה-API ב-Google Cloud' }))
          return res.status(200).end(oauthPage(true, `Google Drive של ${email || ''} מחובר${t.ok ? ' ונבדק' : ''}. כל מסמך שנשלח או נחתם, וכל התמונות, הסרטונים והמסמכים של הנכסים, נשמרים מעכשיו גם בתיקייה Afik HaNahal${t.ok ? '' : ` (הבדיקה עצמה נכשלה: ${t.error})`}.`, 'Google Drive', t.ok && t.root ? { href: t.root, label: 'פתיחת התיקייה ב-Drive' } : null))
        } catch (e) { return res.status(200).end(oauthPage(false, e.message, 'Google Drive')) }
      }
      if (Gsc.isGscState(q.state)) {   // "SEO וחשיפה" → the office's own Search Console login (lib/gsc-connect.js)
        const note = Gsc.noteTry   // how it ended, for the live check (a code only)
        if (q.error) await note(q.error === 'access_denied' ? 'denied' : 'error')
        if (q.error) return res.status(200).end(oauthPage(false, q.error === 'access_denied' ? 'לא אישרתם גישה ל-Search Console. אפשר לנסות שוב ממסך SEO וחשיפה.' : `Google: ${q.error}`, 'Search Console'))
        if (!Gsc.stateValid(q.state)) await note('old_link')
        if (!Gsc.stateValid(q.state)) return res.status(400).end(oauthPage(false, 'הקישור פג. לחצו שוב "חיבור Search Console" במסך SEO וחשיפה.', 'Search Console'))
        try {
          const { email } = await Gsc.connect(String(q.code || ''))
          const r = await gscReport({ connect: Gsc.access }).catch(e => ({ error: e.message }))   // proven now, not on the next visit
          await note(r.setup?.why || (r.error ? 'read_error' : 'ok'))
          if (r.setup?.why === 'api_off') return res.status(200).end(oauthPage(false, `החשבון ${email} אושר, אבל ה-Search Console API עוד לא מופעל בפרויקט של Google. לחצו "הפעלת ה-API", אשרו (Enable), וחזרו למסך SEO. אין צורך לחבר שוב.`, 'Search Console', { href: r.setup.link, label: 'הפעלת ה-API ב-Google Cloud' }))
          if (r.setup) return res.status(200).end(oauthPage(false, `החשבון ${email} אושר, אבל אין לו גישה לאתר ב-Search Console. חברו שוב עם החשבון שבו האתר רשום.`, 'Search Console'))
          return res.status(200).end(oauthPage(true, r.error ? `החשבון ${email} מחובר. הבדיקה הראשונה נכשלה: ${r.error}` : `החשבון ${email} מחובר והנתונים נקראו: ${r.totals.clicks} קליקים ו-${r.totals.impressions} חשיפות ב-28 ימים.`, 'Search Console'))
        } catch (e) { await note(e.result || 'error'); return res.status(200).end(oauthPage(false, e.message, 'Search Console')) }
      }
      if (q.error) return res.status(200).end(oauthPage(false, q.error === 'access_denied' ? 'לא אישרתם גישה ליומן. אפשר לנסות שוב מהפאנל.' : `Google: ${q.error}`))
      if (!GCal.stateValid(q.state)) return res.status(400).end(oauthPage(false, 'הקישור פג. לחצו שוב "חבר יומן" בפאנל.'))
      try {
        const { email } = await GCal.connect(String(q.code || ''))
        return res.status(200).end(oauthPage(true, `היומן ${email || ''} מחובר. מעכשיו כל פגישה שנקבעת באתר נכנסת אליו, והשעות התפוסות בו לא יוצעו ללקוחות.`))
      } catch (e) { return res.status(200).end(oauthPage(false, e.message)) }
    }
    if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
    res.setHeader('Cache-Control', 'no-store')
    const b = req.body || {}
    if (action === 'booking-admin') return res.status(200).json(await Booking.adminState(sb()))
    if (action === 'booking-settings') return res.status(200).json({ ok: true, config: await Booking.saveConfig(b.config || {}) })
    if (action === 'booking-connect') {
      if (!GCal.oauthReady()) return res.status(400).json({ error: 'GOOGLE_OAUTH_CLIENT_ID / GOOGLE_OAUTH_CLIENT_SECRET חסרים ב-Vercel', redirectUri: GCal.REDIRECT_URI() })
      return res.status(200).json({ url: GCal.authUrl() })
    }
    if (action === 'booking-disconnect') { await GCal.disconnect(); return res.status(200).json({ ok: true }) }
    if (action === 'booking-cancel') return res.status(200).json(await Booking.cancel(String(b.id || ''), { notify: b.notify !== false, client: sb() }))
    if (action === 'booking-guests') return res.status(200).json(await Booking.setGuests(sb(), String(b.id || ''), b.guests))
    if (action === 'booking-move') return res.status(200).json(await Booking.moveByOffice(sb(), String(b.id || ''), String(b.start || ''), { notify: b.notify !== false }))
    if (action === 'booking-resend') return res.status(200).json(await Booking.resend(String(b.id || '')))
    if (action === 'booking-test-email') return res.status(200).json(await Booking.testEmail())
    return res.status(404).json({ error: `Unknown path: ${action}` })
  } catch (e) {
    console.error('[booking]', action, e.message)
    return res.status(500).json({ error: e.message })
  }
}

// ── main router ───────────────────────────────────────────────────────────────

// Disable Vercel's automatic body parser so we can read the raw bytes.
// Required for correct Meta webhook signature verification — Meta signs the
// exact raw payload bytes, and JSON.stringify(parsedBody) ≠ original bytes.
export const config = { api: { bodyParser: false } }

// The fields of a Green API message the panel's chat uses (kept in step with normalizeGreenMsg in src/GreenAPIChat.jsx)
const GREEN_MSG_FIELDS = ['idMessage', 'type', 'typeMessage', 'timestamp', 'statusMessage', 'textMessage', 'caption', 'downloadUrl', 'fileName', 'mimeType', 'jpegThumbnail', 'location', 'latitude', 'longitude', 'nameLocation', 'address', 'contact', 'chatId', 'reactedTo']
const slimQuoted = q => (q && typeof q === 'object' ? { textMessage: q.textMessage, caption: q.caption, typeMessage: q.typeMessage, type: q.type } : undefined)
function slimGreenMsg(m) {
  if (!m || typeof m !== 'object') return m
  const out = {}
  for (const k of GREEN_MSG_FIELDS) if (m[k] !== undefined && m[k] !== null && m[k] !== '') out[k] = m[k]
  // a reaction: its emoji and the message it reacts to (Green keeps them in extendedTextMessage / quotedMessage.stanzaId)
  if (m.typeMessage === 'reactionMessage') {
    const ext = m.extendedTextMessage || m.extendedTextMessageData || m.reaction || {}
    const emoji = m.textMessage || ext.text || ''
    const to = m.reactedTo || m.quotedMessage?.stanzaId || ext.stanzaId || ''
    if (emoji) out.textMessage = emoji
    if (to) out.reactedTo = to
    return out
  }
  const q = slimQuoted(m.quotedMessage || m.extendedTextMessageData?.quotedMessage)
  if (q) out.quotedMessage = q
  return out
}

// ── Kurkoos Group site leads → the welcome from the office WhatsApp ─────────────────────────────────────────────
// The Kurkoos site (kurkoos-group: server/notify-lead.js) calls POST /api/meta/kurkoos-lead {id, name, phone, topic} for
// every new lead from its forms. Same rules as a Meta lead: the welcome switch, no automatic send to a number someone
// already wrote to (welcomeExternalLead without force), logged in automation_log as "kurkoos:<id>". The text is built
// here, not by the caller, and says the lead came from Kurkoos Group. It ends with the time question, so a reply that
// names a time becomes a callback task (askedForTime). Auth: the token the two sites already share for the finance
// WhatsApp forward (KURKOOS_FINANCE_HOOK_TOKEN here = FINANCE_WHATSAPP_WEBHOOK_TOKEN there), never in the address.
function kurkoosAuth(req) {
  const want = Buffer.from(String(process.env.KURKOOS_FINANCE_HOOK_TOKEN || '').trim())
  const got = Buffer.from(String(req.headers['authorization'] || '').replace(/^Bearer\s+/i, '').trim())
  return want.length > 0 && got.length === want.length && crypto.timingSafeEqual(got, want)
}
// The Google review requests of the Kurkoos admin (kurkoos-group server/reviews.js keeps the queue, the pace and the hours):
// kurkoos-send { phone, text } sends one, kurkoos-replies { since: { phone: iso } } tells who answered (lib/kurkoos-bridge.js)
async function handleKurkoosReviews(req, res, path) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  if (!kurkoosAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  const b = req.body || {}
  if (path === 'kurkoos-replies') {
    const since = Object.fromEntries(Object.entries(b.since || {}).filter(([p, t]) => /^\d{10,15}$/.test(p) && Number.isFinite(Date.parse(t))).slice(0, 300))
    const phones = Object.keys(since)
    if (!phones.length) return res.status(200).json({ ok: true, replies: {} })
    const from = new Date(Math.min(...Object.values(since).map(t => Date.parse(t)))).toISOString()
    const { data, error } = await sb().from('wa_messages').select('phone,body,ts').in('phone', phones).eq('direction', 'in').gte('ts', from).order('ts', { ascending: false }).limit(1000)
    if (error) return res.status(502).json({ ok: false, error: 'read failed' })
    return res.status(200).json({ ok: true, replies: KurkoosBridge.repliesOf(data, since) })
  }
  if (b.check) return res.status(200).json({ ok: Auto.greenConfigured() })
  const phone = String(b.phone || '').replace(/\D/g, '')
  if (!/^\d{10,15}$/.test(phone) || phone === '972559811814' || !KurkoosBridge.mayText(b.text)) return res.status(400).json({ ok: false, error: 'bad request' })
  const lead = await Auto.findLeadByPhone(phone).catch(() => null)
  if (lead?.crm_data?.auto?.optOut) return res.status(200).json({ ok: false, optout: true })
  const r = await Auto.sendText(phone, String(b.text), { linkPreview: false })
  // maybe: no answer from Green in time, so the message may be out. The caller never sends it again
  return res.status(200).json(r?.ok ? { ok: true } : { ok: false, quota: !!r?.quota, maybe: KurkoosBridge.unclear(r?.error), error: String(r?.error || 'send failed').slice(0, 160) })
}
// The summaries of the Kurkoos academy's lessons, from the office's Gmail: lib/kurkoos-mail.js. The address and the words are never logged
async function handleKurkoosMail(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  if (!kurkoosAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  const r = await sendLetter(req.body || {})
  if (!r.ok) console.warn('[kurkoos-mail]', r.error, r.maybe ? '(unclear)' : '')
  return res.status(r.bad ? 400 : 200).json(r)
}
async function handleKurkoosLead(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  if (!kurkoosAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
  const b = req.body || {}
  const phone = normalizePhone(String(b.phone || ''))
  if (!/^972\d{8,9}$/.test(phone)) return res.status(400).json({ ok: false, error: 'bad phone' })
  const id = String(b.id || '').replace(/[^\w-]/g, '').slice(0, 64) || null
  const name = String(b.name || '').slice(0, 120)
  const text = kurkoosWelcomeText({ name, topic: b.topic })
  const r = await Auto.welcomeExternalLead({ id, name, phone }, { source: 'kurkoos', text, templateId: 'kurkoos_welcome' })
  return res.status(200).json({ ok: !!r.ok, skipped: r.skipped || null, error: r.ok ? null : (r.error || null) })
}

// ── Admin login: the password is checked here, never in the browser (lib/admin-auth.js) ─────────────────────────
// POST {password} → { ok, token } — the token is a signed 30-day session the panel sends as its Bearer.
// At most 8 wrong tries per IP per 10 minutes (per warm instance; enough against guessing by hand).
const _loginTries = new Map()
const ipOf = req => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x'
const maskIp = ip => String(ip || '').replace(/(\d+)\.(\d+)$/, '*.*').replace(/:[\da-f]*:[\da-f]*$/i, ':*:*').slice(0, 40)
// who logged in, and how (the last 60) — app_settings.admin_login_log; a refused try is counted, not stored one by one
async function loginLog(entry) {
  try {
    const cur = (await Auto.getSetting('admin_login_log')).value
    const list = Array.isArray(cur?.list) ? cur.list : []
    const next = { list: [...list, { at: new Date().toISOString(), ...entry }].slice(-60), refused: (cur?.refused || 0) + (entry.ok ? 0 : 1) }
    await Auto.putSetting('admin_login_log', next)
  } catch {}
}
// POST admin-login { password } | { link } → { ok, token, setup } · 401 { ok:false, left } · 429 { waitMin } · 410 { why } (a link)
// POST admin-login-link → a one-time login link to the office's own WhatsApp line + Gmail (lib/admin-login.js)
// GET  admin-session → { ok } — is the Bearer this browser holds still a valid session?
async function handleAdminLogin(req, res, path) {
  res.setHeader('Cache-Control', 'no-store')
  if (path === 'admin-session') {
    const key = bearerOf(req)
    await loadUsers()
    const who = whoOfKey(key)
    return res.status(200).json({ ok: !!who, setup: setupMode(), user: who ? { id: who.id, name: who.name, role: who.role, owner: !!who.owner, username: who.username || '', mustChange: !!who.mustChange } : null })
  }
  if (path === 'admin-users' || path === 'admin-users-save') return handleUsers(req, res, path)
  if (path === 'admin-password') return handleOwnPassword(req, res)
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  const ip = ipOf(req), now = Date.now()
  const gate0 = Login.rateCheck(_loginTries.get(ip), now)
  if (!gate0.ok) return res.status(429).json({ ok: false, error: 'too many tries', waitMin: Math.max(1, Math.ceil(gate0.waitMs / 60e3)) })
  const body = req.body || {}

  if (path === 'admin-login-link') {
    const cur = (await Auto.getSetting('admin_login_links').catch(() => ({ value: [] }))).value
    const may = Login.canSendLink(cur, now)
    if (!may.ok) return res.status(429).json({ ok: false, error: may.why, waitSec: Math.ceil((may.waitMs || 0) / 1000) })
    const code = Login.codeFromBytes(crypto.randomBytes(24))
    const hash = crypto.createHash('sha256').update(code).digest('hex')
    await Auto.putSetting('admin_login_links', Login.addLink(cur, hash, now, maskIp(ip)))
    const url = `https://www.afikhanahal.co.il/admin-panel?login=${code}`
    const [wa, mail] = await Promise.all([
      Auto.notifyTeam(Login.linkMessage(url, { ip: maskIp(ip) })).then(r => !!r?.ok).catch(() => false),
      sendOfficeMail(Login.linkEmail(url)).then(r => !!r?.ok).catch(() => false),
    ])
    loginLog({ ok: true, via: 'link-sent', ip: maskIp(ip), wa, mail })
    if (!wa && !mail) return res.status(502).json({ ok: false, error: 'not sent' })
    return res.status(200).json({ ok: true, whatsapp: wa, email: mail, minutes: Login.LINK_MINUTES })
  }

  await new Promise(r => setTimeout(r, 250))
  let user = null, ok = false, via = 'password', why = ''
  const users = await readUsers()
  if (body.link) {
    via = 'link'
    const hash = crypto.createHash('sha256').update(Login.cleanCode(body.link)).digest('hex')
    const cur = (await Auto.getSetting('admin_login_links').catch(() => ({ value: [] }))).value
    const u = Login.useLink(cur, hash, now)
    if (u.ok) {
      await Auto.putSetting('admin_login_links', u.list)
      if (u.uid) { user = users.find(x => String(x.id) === u.uid && x.active !== false) || null; ok = !!user; if (!ok) why = 'unknown'; via = 'invite' }
      else ok = true
    } else why = u.why
  } else if (String(body.username || '').trim()) {
    via = 'user'
    const name = Roles.cleanUsername(body.username)
    const u = users.find(x => x.username === name && x.active !== false)
    // the same work for a wrong name as for a wrong password (no hint which one was wrong)
    const good = u ? checkPassword(body.password, u.pw) : (checkPassword(body.password, DUMMY_HASH), false)
    if (good) { user = u; ok = true }
  } else ok = await passwordOk(body.password)

  if (!ok) {
    const r = Login.rateCheck(_loginTries.get(ip), now, { fail: true }); _loginTries.set(ip, r.rec)
    loginLog({ ok: false, via, ip: maskIp(ip), user: via === 'user' ? Roles.cleanUsername(body.username).slice(0, 40) : '' })
    if (via === 'link' || via === 'invite') return res.status(410).json({ ok: false, why })
    return res.status(401).json({ ok: false, left: r.left, setup: setupMode() })
  }
  _loginTries.delete(ip)
  let mustChange = false
  if (user) {
    mustChange = via === 'invite' || !!user.mustChange
    await saveUsers(users.map(x => (x.id === user.id ? { ...x, lastLogin: new Date().toISOString(), lastIp: maskIp(ip), ...(via === 'invite' ? { mustChange: true } : {}) } : x))).catch(() => {})
    user = { ...user, ...(via === 'invite' ? { mustChange: true } : {}) }
  }
  const token = makeSession(user ? Roles.sessionSub(user) : 'admin')
  if (!token) return res.status(500).json({ ok: false, error: 'server secret missing' })
  loginLog({ ok: true, via, ip: maskIp(ip), user: user ? user.username : 'owner' })
  return res.status(200).json({ ok: true, token, setup: setupMode(), user: user ? { ...Roles.publicUser(user), mustChange } : { id: 'owner', name: 'מנהל ראשי', role: 'admin', owner: true } })
}
const DUMMY_HASH = hashPassword('not-a-real-password-1')
async function readUsers() { await loadUsers(true); return cachedUsers().slice() }
async function saveUsers(list) { await Auto.putSetting('admin_users', list.slice(0, Roles.MAX_USERS)); await loadUsers(true) }

// POST admin-password { password, current? } — the logged-in team member picks their own password (the first login after an
// invite / a reset needs no current one). The owner's password is ADMIN_PASSWORD in Vercel and isn't changed from here.
async function handleOwnPassword(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  await loadUsers(true)
  const who = whoOfKey(bearerOf(req))
  if (!who) return res.status(401).json({ error: 'Unauthorized' })
  if (who.owner || who.server) return res.status(400).json({ error: 'הסיסמה הראשית מוגדרת ב-Vercel (ADMIN_PASSWORD) ולא משתנה מכאן' })
  const users = cachedUsers().slice()
  const u = users.find(x => String(x.id) === String(who.id))
  if (!u) return res.status(401).json({ error: 'Unauthorized' })
  const b = req.body || {}
  if (!u.mustChange && !checkPassword(b.current, u.pw)) return res.status(400).json({ error: 'הסיסמה הנוכחית לא נכונה', code: 'current' })
  const problem = Roles.passwordProblem(b.password, { username: u.username })
  if (problem) return res.status(400).json({ error: `הסיסמה החדשה: ${problem}`, code: 'weak' })
  const next = { ...u, pw: hashPassword(b.password), mustChange: false, ver: ((Number(u.ver) || 0) + 1) % 100000, pwAt: new Date().toISOString() }
  await saveUsers(users.map(x => (x.id === u.id ? next : x)))
  loginLog({ ok: true, via: 'password-changed', user: u.username })
  return res.status(200).json({ ok: true, token: makeSession(Roles.sessionSub(next)), user: Roles.publicUser(next) })
}

// GET admin-users → { users, log } · POST admin-users-save { op: create | update | reset | invite | disable | enable | delete, … }
// (the main admin only — lib/admin-roles.js). A new user gets an invitation link (72 h, one use) — sent on WhatsApp to their
// phone when asked, and always returned once to copy — and picks a password at the first login; no password is ever shown.
async function handleUsers(req, res, path) {
  await loadUsers(true)
  const who = whoOfKey(bearerOf(req))
  if (!who) return res.status(401).json({ error: 'Unauthorized' })
  if (who.role !== 'admin') return res.status(403).json({ error: 'ניהול המשתמשים פתוח רק למנהל הראשי', code: 'role' })
  const users = cachedUsers().slice()
  if (path === 'admin-users') {
    const log = ((await Auto.getSetting('admin_login_log').catch(() => ({ value: null }))).value || {}).list || []
    return res.status(200).json({ users: users.map(Roles.publicUser), me: { id: who.id, name: who.name, owner: !!who.owner }, roles: Roles.ROLES, log: log.slice(-40).reverse() })
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  const b = req.body || {}, op = String(b.op || '')
  const find = () => users.find(x => String(x.id) === String(b.id))
  const invite = async (u) => {
    const code = Login.codeFromBytes(crypto.randomBytes(24))
    const cur = (await Auto.getSetting('admin_login_links').catch(() => ({ value: [] }))).value
    await Auto.putSetting('admin_login_links', Login.addLink(cur, crypto.createHash('sha256').update(code).digest('hex'), Date.now(), who.name, { uid: u.id, minutes: Login.INVITE_HOURS * 60 }))
    const url = `https://www.afikhanahal.co.il/admin-panel?login=${code}`
    let sent = false
    if (b.send && u.phone) sent = !!(await Auto.sendText(u.phone, Login.inviteMessage(url, u.name), { linkPreview: false }).catch(() => null))?.ok
    return { url, sent }
  }
  if (op === 'create') {
    if (users.length >= Roles.MAX_USERS) return res.status(400).json({ error: 'הגעתם למספר המשתמשים המרבי' })
    const { errors, value } = Roles.cleanUserInput(b.user || {}, { existing: users })
    if (errors.length) return res.status(400).json({ error: errors.join(' · ') })
    const u = { id: crypto.randomBytes(6).toString('hex'), ...value, pw: '', mustChange: true, active: true, ver: 1, createdAt: new Date().toISOString(), createdBy: who.name }
    await saveUsers([...users, u])
    const inv = await invite(u)
    loginLog({ ok: true, via: 'user-created', user: u.username })
    return res.status(200).json({ ok: true, user: Roles.publicUser(u), invite: inv })
  }
  const u = find()
  if (!u) return res.status(404).json({ error: 'המשתמש לא נמצא' })
  let next = u, extra = {}
  if (op === 'update') {
    const { errors, value } = Roles.cleanUserInput({ ...u, ...(b.user || {}) }, { existing: users, id: u.id })
    if (errors.length) return res.status(400).json({ error: errors.join(' · ') })
    next = { ...u, ...value, ...(value.role !== u.role ? { ver: ((Number(u.ver) || 0) + 1) % 100000 } : {}) }
  } else if (op === 'reset' || op === 'invite') {
    next = { ...u, pw: op === 'reset' ? '' : u.pw, mustChange: true, ver: ((Number(u.ver) || 0) + 1) % 100000 }
    await saveUsers(users.map(x => (x.id === u.id ? next : x)))
    extra = { invite: await invite(next) }
    loginLog({ ok: true, via: `user-${op}`, user: u.username })
    return res.status(200).json({ ok: true, user: Roles.publicUser(next), ...extra })
  } else if (op === 'disable' || op === 'enable') next = { ...u, active: op === 'enable', ver: ((Number(u.ver) || 0) + 1) % 100000 }
  else if (op === 'delete') {
    await saveUsers(users.filter(x => x.id !== u.id))
    loginLog({ ok: true, via: 'user-deleted', user: u.username })
    return res.status(200).json({ ok: true, deleted: u.id })
  } else return res.status(400).json({ error: 'unknown op' })
  await saveUsers(users.map(x => (x.id === u.id ? next : x)))
  loginLog({ ok: true, via: `user-${op}`, user: u.username })
  return res.status(200).json({ ok: true, user: Roles.publicUser(next) })
}
// the office's own Gmail (GMAIL_USER), never an address a request names
async function sendOfficeMail({ subject, html, text }) {
  const user = process.env.GMAIL_USER, pass = process.env.GMAIL_APP_PASSWORD
  if (!user || !pass) return { ok: false, error: 'no gmail' }
  const { default: nodemailer } = await import('nodemailer')
  const t = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user, pass: pass.replace(/\s+/g, '') } })
  await t.sendMail({ from: `"אפיק הנחל" <${user}>`, to: process.env.ADMIN_NOTIFY_EMAIL || user, subject, html, text })
  return { ok: true }
}

export default async function handler(req, res) {
  compressJson(req, res)   // gzip + ETag on every JSON answer — Vercel meters what a function sends (Fast Origin Transfer)
  if (req.method === 'OPTIONS') { cors(res); return res.status(204).end() }
  cors(res)

  // Read raw body — needed for signature verification and JSON parsing
  // (bytes first, then text: a voice recording is binary, and a multi-byte letter split between two chunks stays whole)
  const chunks = []
  await new Promise((resolve, reject) => {
    req.on('data', chunk => { chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)) })
    req.on('end', resolve)
    req.on('error', reject)
  })
  req.rawBuffer = Buffer.concat(chunks)
  const isAudio = /^(audio\/|application\/octet-stream|application\/pdf|image\/|application\/vnd\.openxmlformats|application\/msword)/i.test(String(req.headers?.['content-type'] || ''))
  const rawBody = isAudio ? '' : req.rawBuffer.toString('utf8')
  try { req.body = rawBody ? JSON.parse(rawBody) : {} } catch { req.body = {} }
  req.rawBody = rawBody

  const path = (req.query._path || '').replace(/^\/+/, '')
  if (await roleGate(req, res)) return   // a logged-in person whose role may not do this (lib/admin-roles.js) → 403 in words
  await loadMetaToken()

  if (path === 'connections' || path.startsWith('connections-')) return handleConnections(req, res, path)

  if (path === 'webhook')      return handleWebhook(req, res)
  if (path === 'green-hook')   return handleGreenHook(req, res)
  if (path === 'projects')     return handleProjects(req, res)
  if (path === 'tag-people')   return handleTagPeople(req, res)
  if (path === 'campaign-names') return handleCampaignNames(req, res)
  if (path === 'lead-email-routes') return handleLeadEmailRoutes(req, res)
  if (path === 'gallery-folders') return handleGalleryFolders(req, res)
  if (path.startsWith('social-')) return handleSocial(req, res, path)
  if (path === 'leads')        return handleLeads(req, res)
  if (path === 'messages')     return handleMessages(req, res)
  if (path === 'sync')         return handleSync(req, res)
  if (path.startsWith('chat-'))  return handleChat(req, res, path)
  if (path.startsWith('auto-'))  return handleAutomations(req, res, path)
  if (path.startsWith('booking-')) return handleBooking(req, res, path)
  if (path.startsWith('docs-') || path.startsWith('sign-')) return handleDocs(req, res, path)
  if (path.startsWith('media-')) return handleMedia(req, res, path)
  if (path === 'assets' || path.startsWith('assets-')) return handleAssets(req, res, path)
  if (path.startsWith('mkt-') || path.startsWith('agent-') || path.startsWith('ads-')) return handleMarketing(req, res, path)
  if (path === 'market' || path.startsWith('market-')) return handleMarket(req, res, path)
  if (path === 'wa-catalog' || path === 'wa-catalog-kick') return handleCatalog(req, res, path)
  // What the Claude API cost per day and per feature, and the daily caps (lib/ai-usage.js) — GET the report, POST { autoUsd, totalUsd }
  if (path === 'ai-usage') {
    if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
    res.setHeader('Cache-Control', 'no-store')
    if (req.method === 'POST') {
      const b = AiUsage.cleanBudget(req.body || {})
      const { error } = await sb().from('app_settings').upsert({ key: 'ai_budget', value: b, updated_at: new Date().toISOString() })
      if (error) return res.status(502).json({ error: error.message })
      return res.status(200).json({ ok: true, budget: b })
    }
    return res.status(200).json(await AiUsage.usageReport(Math.min(60, Number(req.query?.days) || 14)))
  }
  // "מאחורי הקלעים": today's activity, every background job's last run, AI and storage use (lib/ops-server.js, rules lib/ops.js)
  if (path === 'ops') {
    if (!checkAuth(req)) return res.status(401).json({ error: 'Unauthorized' })
    if (!SUPABASE_URL || !SUPABASE_KEY) return res.status(503).json({ error: 'Supabase לא מוגדר' })
    res.setHeader('Cache-Control', 'no-store')
    return res.status(200).json(await opsReport(sb(), { fresh: req.query?.fresh === '1' }))
  }
  if (path.startsWith('wa-intel')) return handleWaIntel(req, res, path)
  if (path.startsWith('seo-')) return handleSeo(req, res, path, { client: sb(), isAdmin: checkAuth, keyOk: Auto.tickKeyValid, notify: text => Auto.notifyTeam(text), who: r => gate(r).who?.name || '' })
  if (path === 'supermetrics')   return handleSupermetrics(req, res)
  if (path === 'ga4')            return handleGA4(req, res)
  if (path === 'ga4-dash' || path === 'ga4-property') return handleGA4Dash(req, res, path)
  if (path === 'lead-analyze')   return handleLeadAnalyze(req, res)
  if (path === 'lead-research')  return handleLeadResearch(req, res)
  if (path === 'dictation-polish' || path.startsWith('voice-')) return handleVoice(req, res, path)
  if (path === 'chat-summary')   return handleChatSummary(req, res)
  if (path === 'diagnostics')    return handleDiagnostics(req, res)
  if (path === 'connect')        return handleConnect(req, res)
  if (path === 'lead-welcome')   return handleLeadWelcome(req, res)
  if (path === 'kurkoos-lead')   return handleKurkoosLead(req, res)
  if (path === 'kurkoos-send' || path === 'kurkoos-replies') return handleKurkoosReviews(req, res, path)
  if (path === 'kurkoos-mail')   return handleKurkoosMail(req, res)
  if (path === 'admin-login' || path === 'admin-login-link' || path === 'admin-session' || path === 'admin-password' || path === 'admin-users' || path === 'admin-users-save') return handleAdminLogin(req, res, path)
  if (path === 'lead-to-crm' || path === 'crm-sync') return handleMetaCRM(req, res, path)

  return res.status(404).json({ error: `Unknown path: ${path}` })
}
