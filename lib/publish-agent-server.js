// Afik Publishing Agent — the engine (orchestrator + job queue + approval + verification + retry). The rules are lib/publish-agent.js;
// the platform connectors (Graph API, Green, the site's store) come from api/meta.js through `deps`, so nothing is duplicated and the
// tests run it with fakes (lib/publish-agent-server.test.mjs).
// Storage, no new table: app_settings `agentjob:<job id>` (the job: steps, results, verification, the activity log),
// `mkt:<property id>:jobs` (that property's job ids, newest first) and `agent_jobs_open` (jobs auto-tick keeps advancing).
// A job advances in budgeted calls (the screen's `agent-run`, and auto-tick every 15 minutes), one platform step after another, so a
// failure on one platform never stops the others, and the office can keep working while it runs.
import { AGENT_PLATFORMS, FINAL, readiness, newJob, logEntry, jobStatus, jobProgress, jobReport, idemKey, cleanAgentSettings } from './publish-agent.js'
import { fullText, yad2Fields, marketplaceFields, checkText, priceMode, asAdvertised, priceInfo, dealCheck, addDeal } from './marketing.js'
import { adLink } from './ads.js'

const KEY = id => `agentjob:${id}`
const IDX = pid => `mkt:${pid}:jobs`
const OPEN = 'agent_jobs_open'
const now = () => new Date().toISOString()
async function read(client, key) { const { data } = await client.from('app_settings').select('value').eq('key', key).maybeSingle(); return data?.value ?? null }
async function write(client, key, value) { const { error } = await client.from('app_settings').upsert({ key, value, updated_at: now() }, { onConflict: 'key' }); if (error) throw new Error(error.message) }

export async function getSettings(client) { return cleanAgentSettings((await read(client, 'publish_agent_settings').catch(() => null)) || {}) }
export async function saveSettings(client, s) { const c = cleanAgentSettings(s); await write(client, 'publish_agent_settings', c); return c }
export async function getJob(client, id) { const j = await read(client, KEY(String(id || '').replace(/[^\w-]/g, ''))); return j ? { ...j, progress: jobProgress(j), report: jobReport(j) } : null }
export async function listJobs(client, pid) {
  const ids = (await read(client, IDX(pid)).catch(() => null)) || []
  const out = []
  for (const id of ids.slice(0, 20)) { const j = await read(client, KEY(id)).catch(() => null); if (j) out.push({ id: j.id, createdAt: j.createdAt, status: j.status, test: j.test, mode: j.mode, platforms: j.platforms, progress: jobProgress(j), report: jobReport(j), by: j.by }) }
  return out
}

/** the text and media one platform will publish (the Marketing Center's own content and photo choice) */
function material(platform, doc = {}, sheet = {}) {
  const variant = platform === 'fb_page' ? (doc.variant ?? 0) : platform === 'instagram' ? 'feed' : platform === 'whatsapp' ? 'new' : 0
  const link = sheet.published ? adLink(sheet.link, platform, sheet.link.split('/p/')[1] || '') : ''   // the ad's own tracking link where a link can be clicked (lib/ads.js)
  const text = doc.content ? fullText(platform, doc.content, { variant, link }) : ''
  const max = { instagram: 10, fb_page: 10, whatsapp: 1, gbp: 1 }[platform] || 20
  const media = (doc.media?.length ? doc.media : sheet.images || []).filter(u => /^https:/.test(u)).slice(0, max)
  return { text, media, link }
}

/** POST agent-preview → per platform: method, account, readiness — before anything is done */
export async function preview(client, pid, deps) {
  const st = await deps.state(pid)
  if (!st || st.error) return { error: 'הנכס לא נמצא' }
  const accounts = await deps.accounts().catch(() => ({}))
  const settings = await getSettings(client)
  const rows = settings.order.map(p => {
    const doc = st.docs[p] || {}
    const m = material(p, doc, st.sheet)
    const acc = accounts[p] || null
    const r = readiness(p, { doc: m.text ? { ...doc, checks: checkText(m.text.replace(/https?:\/\/\S+/g, ''), st.property, st.settings) } : doc, sheet: st.sheet, media: m.media, account: acc, ai: st.ai })
    return { platform: p, he: AGENT_PLATFORMS[p].he, method: AGENT_PLATFORMS[p].method, how: AGENT_PLATFORMS[p].how, account: acc, hasContent: !!doc.content, media: m.media.length, text: m.text.slice(0, 600), ...r }
  })
  return { property: { id: st.property.id, title: st.property.title, published: st.property.published !== false, images: (st.sheet.images || []).length, videos: (st.property.videos || []).length }, price: st.price || priceInfo(st.settings || {}, st.property), rows, settings, jobs: await listJobs(client, pid) }
}

/** POST agent-start → a new job (only the platforms the person ticked; nothing is done before this call — it IS the approval) */
export async function start(client, pid, { platforms = [], mode, test = false, siteApplyText = false, again = false, by = 'admin', showPrice = '' } = {}, deps) {
  const st = await deps.state(pid)
  if (!st || st.error) return { error: 'הנכס לא נמצא' }
  const settings = await getSettings(client)
  const list = platforms.filter(p => AGENT_PLATFORMS[p])
  if (!list.length) return { error: 'לא נבחרה פלטפורמה' }
  // with the price or without it: chosen by the office before anything goes out (it IS part of the approval)
  if (showPrice !== 'show' && showPrice !== 'hide') return { error: 'בחרו אם המודעה תתפרסם עם מחיר או בלי מחיר' }
  const pinfo = st.price || priceInfo(st.settings || {}, st.property)
  if (showPrice === 'show' && !pinfo.canShow) return { error: 'אין מחיר בפרטי הנכס — אפשר לפרסם רק בלי מחיר, או להוסיף מחיר באשף' }
  if (deps.setPriceMode && by !== 'agent-test') await deps.setPriceMode(pid, showPrice)   // the workflow's live test never changes the office's choice
  const id = `j${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
  const job = newJob({ id, propertyId: pid, title: st.property.title || '', platforms: list, mode: mode || settings.mode, test, siteApplyText, by, order: settings.order, again: again ? id : '' })
  job.showPrice = showPrice
  logEntry(job, '', showPrice === 'hide' ? 'המודעות יתפרסמו בלי מחיר ("מחיר בפנייה") — לפי הבחירה שלך' : `המודעות יתפרסמו עם המחיר (₪${Number(pinfo.real).toLocaleString('he-IL')}) — לפי הבחירה שלך`)
  logEntry(job, '', test ? `התחלתי משימת בדיקה ל-${list.length} פלטפורמות (שום דבר לא מתפרסם לציבור)` : `קיבלתי את המשימה: ${list.length} פלטפורמות, מצב ${job.mode === 'batch' ? 'פרסום מרוכז (אושר מראש)' : 'פרסום מלווה (אישור לכל פלטפורמה)'}`)
  await write(client, KEY(id), job)
  const idx = (await read(client, IDX(pid)).catch(() => null)) || []
  await write(client, IDX(pid), [id, ...idx].slice(0, 30))
  const open = (await read(client, OPEN).catch(() => null)) || []
  await write(client, OPEN, [...new Set([id, ...open])].slice(0, 50))
  return { job: { ...job, progress: 0, report: jobReport(job) } }
}

/** one platform step forward; every log line is something that was actually done */
async function stepRun(job, p, deps, st, accounts) {
  const step = job.steps[p]
  const def = AGENT_PLATFORMS[p]
  const L = (t, k) => logEntry(job, p, t, k)
  if (step.status === 'waiting' || step.status === 'checking') {
    step.status = 'checking'; step.startedAt = step.startedAt || now()
    let doc = st.docs[p] || {}
    if (!doc.content && st.ai) {
      L('אין עדיין תוכן — כותב אותו מפרטי הנכס')
      const g = await deps.generate(job.propertyId, p)
      if (g.error) { step.status = 'attention'; step.error = `כתיבת התוכן נכשלה: ${g.error}`; L(step.error, 'error'); return }
      doc = g.doc; st.docs[p] = doc
      L('כתבתי את התוכן לפלטפורמה')
    }
    // sale or rent: the opening of what goes out names the deal (added, no AI, when it is missing), and a text that names the
    // other deal is written again once, then waits for a person
    if (doc.content && st.property) {
      let dc = dealCheck(p, doc.content, st.property)
      if (dc.wrong.length && !step.approvedDeal && st.ai && !step.dealRewritten) {
        L(`בטקסט כתוב "${dc.wrong.join('", "')}", והנכס ${dc.he} — כותב אותו מחדש`)
        step.dealRewritten = true
        const g = await deps.generate(job.propertyId, p)
        if (g.error) { step.status = 'attention'; step.error = `כתיבת התוכן נכשלה: ${g.error}`; L(step.error, 'error'); return }
        doc = g.doc; st.docs[p] = doc; dc = dealCheck(p, doc.content, st.property)
      }
      if (dc.wrong.length && !step.approvedDeal) { step.status = 'attention'; step.error = `בטקסט כתוב "${dc.wrong.join('", "')}", אבל הנכס ${dc.he}`; step.fix = 'תקנו את הטקסט בטאב של הפלטפורמה, או אשרו שזה נכון (למשל "אפשרות להשכרה של היחידה")'; step.warnDeal = true; L(`עצרתי: ${step.error}`, 'error'); return }
      if (dc.missing.length) { doc = { ...doc, content: addDeal(p, doc.content, st.property) }; L(`הוספתי "${dc.he}" לפתיחה (${dc.missing.join(', ')}), כדי שיהיה ברור שהנכס ${dc.he}`) }
    }
    let m = material(p, doc, st.sheet)
    // the price choice: a text that carries the price when the ad goes out without it (or says "מחיר בפנייה" when it goes out with
    // it) is written again once — never published as it is
    const pmode = job.showPrice || priceMode(st.settings || {}, st.property)
    const plain = t => String(t || '').replace(/https?:\/\/\S+/g, '')
    const conflict = d => { const t = material(p, d, st.sheet).text; return !t ? '' : pmode === 'hide' && checkText(plain(t), st.property, { ...(st.settings || {}), showPrice: 'hide' }).price.length ? 'hide' : pmode === 'show' && /מחיר בפנייה/.test(t) ? 'show' : '' }
    if (p !== 'site' && conflict(doc)) {
      const c = conflict(doc)
      if (!st.ai || step.priceRewritten) { step.status = 'attention'; step.error = c === 'hide' ? 'בטקסט מופיע המחיר, ובחרתם לפרסם בלי מחיר' : 'בטקסט כתוב "מחיר בפנייה", ובחרתם לפרסם עם מחיר'; step.fix = 'כתבו את הטקסט מחדש בטאב של הפלטפורמה, או שנו את הבחירה'; L(`עצרתי: ${step.error}`, 'error'); return }
      L(c === 'hide' ? 'בטקסט הופיע המחיר, ובחרתם בלי מחיר — כותב אותו מחדש בלי המחיר' : 'בטקסט היה כתוב "מחיר בפנייה", ובחרתם עם מחיר — כותב אותו מחדש עם המחיר')
      step.priceRewritten = true
      const g = await deps.generate(job.propertyId, p)
      if (g.error) { step.status = 'attention'; step.error = `כתיבת התוכן נכשלה: ${g.error}`; L(step.error, 'error'); return }
      doc = g.doc; st.docs[p] = doc
      if (conflict(doc)) { step.status = 'attention'; step.error = c === 'hide' ? 'גם בכתיבה החדשה הופיע המחיר' : 'גם בכתיבה החדשה לא הופיע המחיר'; step.fix = 'ערכו את הטקסט בטאב של הפלטפורמה'; L(`עצרתי: ${step.error}`, 'error'); return }
      L(c === 'hide' ? 'כתבתי מחדש — בלי המחיר' : 'כתבתי מחדש — עם המחיר')
      m = material(p, doc, st.sheet)
    }
    // the photos must really be reachable before anything goes out
    const dead = []
    for (const u of m.media.slice(0, 10)) if (!(await deps.reachable(u).catch(() => false))) dead.push(u)
    if (m.media.length) L(dead.length ? `${dead.length} מתוך ${Math.min(10, m.media.length)} תמונות לא נטענות` : `בדקתי ${Math.min(10, m.media.length)} תמונות — כולן נטענות`, dead.length ? 'warn' : 'info')
    // the numbers are checked again on the exact text going out, against the record as it is now (a stored check can be stale)
    if (m.text) doc = { ...doc, checks: checkText(plain(m.text), st.property, { ...(st.settings || {}), showPrice: pmode }) }
    const r = readiness(p, { doc, sheet: st.sheet, media: m.media.filter(u => !dead.includes(u)), account: accounts[p], ai: st.ai, approvedWarnings: !!step.approvedWarnings })
    if (dead.length) r.stop.push(`${dead.length} תמונות לא נטענות — בחרו תמונות אחרות בטאב של הפלטפורמה`)
    step.warn = r.warn
    if (r.stop.length) { step.status = 'attention'; step.error = r.stop.join(' · '); step.fix = r.fix; step.warnNumbers = r.stop.some(s => s.includes('מספרים')) && r.stop.length === 1; L(`עצרתי: ${step.error}`, 'error'); return }
    step.prepared = { text: m.text, media: m.media, account: accounts[p]?.name || '' }
    step.account = accounts[p]?.name || ''
    if (def.method === 'manual') {
      step.package = { text: m.text, media: m.media, open: def.open, fields: p === 'yad2' ? yad2Fields(asAdvertised(st.property, pmode)) : p === 'fb_market' ? marketplaceFields(asAdvertised(st.property, pmode)) : [] }
      step.status = 'manual'; step.endedAt = now()
      L(`הכנתי את כל החומרים ל${def.he}: ${p === 'gbp' ? 'כותרת וטקסט' : `${step.package.fields.length} שדות, הטקסט`}${m.media.length ? ` ו-${m.media.length} תמונות` : ''}. הפרסום עצמו נעשה ידנית (${def.how.split(' — ')[0]})`)
      return
    }
    L(`הכנתי את הפרסום${m.media.length ? ` עם ${m.media.length} תמונות` : ''}${accounts[p]?.name ? ` לחשבון ${accounts[p].name}` : ''}`)
    if (!step.approved && !job.test) { step.status = 'awaiting'; L('ממתין לאישור שלך לפני הפרסום'); return }
    step.status = 'publishing'
  }
  if (step.status === 'awaiting') { if (!step.approved) return; step.status = 'publishing' }
  if (step.status === 'publishing') {
    const conn = deps.connectors[p]
    if (!conn) { step.status = 'failed'; step.error = 'אין חיבור פרסום לפלטפורמה'; L(step.error, 'error'); return }
    const { text, media } = step.prepared || {}
    step.idem = idemKey(job.propertyId, p, text, media, job.again)
    step.attempts = (step.attempts || 0) + 1
    // never twice: a step that already has a result, or a post with the same text already on the platform
    if (!step.result && !job.test && !job.again && conn.find) {
      const found = await conn.find({ text, media, propertyId: job.propertyId, job }).catch(() => null)
      if (found?.id || found?.url) { step.result = found; L(`הפרסום הזה כבר קיים ב${def.he} — לא פרסמתי שוב`) }
    }
    if (!step.result) {
      const r = await conn.publish({ text, media, test: job.test, job, propertyId: job.propertyId, siteApplyText: job.siteApplyText, showPrice: job.showPrice || '' })
      for (const line of r.did || []) L(line)
      if (r.error) { step.status = 'failed'; step.error = r.error; step.fix = r.fix || ''; step.endedAt = now(); L(`הפרסום נכשל: ${r.error}`, 'error'); return }
      step.result = { id: r.id || '', url: r.url || '', account: r.account || step.account || '' }
    }
    step.status = 'verifying'
  }
  if (step.status === 'verifying') {
    const conn = deps.connectors[p]
    const v = await conn.verify({ ...step.result, text: step.prepared?.text, media: step.prepared?.media, test: job.test, propertyId: job.propertyId, showPrice: job.showPrice || '' }).catch(e => ({ ok: false, checks: [{ he: `האימות נכשל: ${e.message}`, ok: false }] }))
    step.verify = { ok: !!v.ok, checks: v.checks || [], at: now() }
    for (const c of v.checks || []) L(`${c.ok ? 'אומת' : c.soft ? 'לתשומת לב' : 'לא אומת'}: ${c.he}`, c.ok ? 'ok' : 'warn')
    if (v.url && !step.result.url) step.result.url = v.url
    if (job.test && conn.cleanup) { const c = await conn.cleanup(step.result).catch(e => ({ error: e.message })); if (c?.did) L(c.did); if (c?.error) L(`ניקוי הבדיקה: ${c.error}`, 'warn') }
    step.endedAt = now()
    if (!v.ok) { step.status = 'attention'; step.error = job.test ? 'הבדיקה לא עברה' : 'הפרסום בוצע אבל לא אומת — בדקו בפלטפורמה'; step.fix = 'פתחו את הקישור ובדקו; "ניסיון חוזר" לא יפרסם שוב פוסט שכבר קיים'; L(step.error, 'error'); return }
    step.status = job.test ? 'tested' : 'done'
    L(job.test ? `הבדיקה ב${def.he} עברה` : `פורסם ואומת ב${def.he}`, 'ok')
    if (!job.test) await deps.record(job.propertyId, p, { action: 'agent', status: 'published', text: step.prepared?.text || '', media: step.prepared?.media || [], externalId: step.result.id, url: step.result.url, by: 'agent' }).catch(() => {})
  }
}

/** POST agent-run → advance a job within the budget */
export async function advance(client, jobId, deps, { budgetMs = 40000 } = {}) {
  const t0 = Date.now()
  const job = await read(client, KEY(jobId))
  if (!job) return { error: 'המשימה לא נמצאה' }
  if (job.status === 'cancelled' || job.status === 'paused') return { job: { ...job, progress: jobProgress(job), report: jobReport(job) } }
  const st = await deps.state(job.propertyId)
  if (!st || st.error) { logEntry(job, '', 'הנכס לא נמצא — המשימה נעצרה', 'error'); job.status = 'paused'; await write(client, KEY(jobId), job); return { job } }
  const accounts = await deps.accounts().catch(() => ({}))
  const settings = await getSettings(client)
  for (const p of job.platforms) {
    if (Date.now() - t0 > budgetMs) break
    const step = job.steps[p]
    for (let i = 0; i < 4 && !FINAL.has(step.status) && step.status !== 'manual' && step.status !== 'attention' && !(step.status === 'awaiting' && !step.approved); i++) {
      if (Date.now() - t0 > budgetMs) break
      const before = step.status
      try { await stepRun(job, p, deps, st, accounts) } catch (e) { step.status = 'failed'; step.error = e.message; step.endedAt = now(); logEntry(job, p, `שגיאה: ${e.message}`, 'error') }
      job.updatedAt = now()
      await write(client, KEY(jobId), job)
      if (step.status === before) break
    }
    if (settings.onError === 'stop' && (step.status === 'failed' || step.status === 'attention')) { logEntry(job, '', 'עצרתי את שאר הפלטפורמות (לפי ההגדרות: לעצור בשגיאה)', 'warn'); job.status = 'paused'; break }
  }
  if (job.status !== 'paused') job.status = jobStatus(job)
  if (job.status === 'done' || job.status === 'manual-left') {
    if (!job.finishedAt) { job.finishedAt = now(); const r = jobReport(job); logEntry(job, '', `סיימתי: ${r.published} פורסמו${r.tested ? `, ${r.tested} בדיקות עברו` : ''}${r.manual ? `, ${r.manual} ממתינים להשלמה ידנית` : ''}${r.failed ? `, ${r.failed} דורשים טיפול` : ''}`, 'ok') }
    const open = ((await read(client, OPEN).catch(() => null)) || []).filter(x => x !== jobId)
    await write(client, OPEN, open)
  }
  job.updatedAt = now()
  await write(client, KEY(jobId), job)
  return { job: { ...job, progress: jobProgress(job), report: jobReport(job) } }
}

/** POST agent-action { job, platform, op } — the person's decisions on one step */
export async function action(client, jobId, platform, op, { url = '', by = 'admin' } = {}, deps) {
  const job = await read(client, KEY(jobId))
  if (!job) return { error: 'המשימה לא נמצאה' }
  const step = job.steps[platform]
  if (!step && !['pause', 'resume', 'cancel'].includes(op)) return { error: 'הפלטפורמה לא במשימה' }
  const L = t => logEntry(job, platform, t)
  if (op === 'approve' && step.status === 'awaiting') { step.approved = true; step.approvedBy = by; L('אישרת את הפרסום') }
  else if (op === 'approve-deal' && step.status === 'attention') { step.approvedDeal = true; step.warnDeal = false; step.status = 'waiting'; step.error = ''; L('אישרת שהטקסט נכון לסוג העסקה') }
  else if (op === 'approve-warnings' && step.status === 'attention') { step.approvedWarnings = true; step.status = 'waiting'; step.error = ''; L('אישרת שהמספרים בטקסט נכונים') }
  else if (op === 'retry' && (step.status === 'failed' || step.status === 'attention')) {
    // a result that exists is verified again, never published again
    step.status = step.result ? 'verifying' : 'waiting'; step.error = ''; step.fix = ''
    L(step.result ? 'ניסיון חוזר: מאמת שוב את הפרסום הקיים' : 'ניסיון חוזר')
  }
  else if (op === 'skip') { step.status = 'skipped'; step.endedAt = now(); L('דילגת על הפלטפורמה') }
  else if (op === 'manual-done' && step.status === 'manual') {
    const u = /^https?:\/\//.test(url) ? url.slice(0, 500) : ''
    const v = u && deps.checkUrl ? await deps.checkUrl(u).catch(() => null) : null
    step.result = { id: '', url: u }; step.status = 'manual-done'; step.endedAt = now()
    step.verify = { ok: !!v?.ok, checks: [{ he: !u ? 'לא הודבק קישור' : v?.ok ? 'הקישור נפתח' : 'הקישור נשמר, הפלטפורמה לא מאפשרת לאמת אותו אוטומטית', ok: !!v?.ok }], at: now() }
    L(u ? `סימנת שפורסם ידנית: ${u}` : 'סימנת שפורסם ידנית (בלי קישור)')
    await deps.record(job.propertyId, platform, { action: 'manual', status: 'manual-published', text: step.package?.text || '', url: u, by }).catch(() => {})
  }
  else if (op === 'pause') { job.status = 'paused'; logEntry(job, '', 'עצרת את הסוכן') }
  else if (op === 'resume') { job.status = 'running'; logEntry(job, '', 'הסוכן ממשיך') }
  else if (op === 'cancel') { job.status = 'cancelled'; logEntry(job, '', 'ביטלת את המשימה'); for (const s of Object.values(job.steps)) if (!FINAL.has(s.status) && s.status !== 'manual') s.status = 'skipped' }
  else return { error: 'הפעולה לא מתאימה לשלב הנוכחי' }
  if (job.status !== 'paused' && job.status !== 'cancelled') job.status = jobStatus(job)
  job.updatedAt = now()
  await write(client, KEY(jobId), job)
  if (['approve', 'approve-warnings', 'approve-deal', 'retry', 'resume'].includes(op)) {
    const open = (await read(client, OPEN).catch(() => null)) || []
    await write(client, OPEN, [...new Set([jobId, ...open])].slice(0, 50))
  }
  return { job: { ...job, progress: jobProgress(job), report: jobReport(job) } }
}

/** auto-tick: keep the open jobs going while nobody watches the screen */
export async function tick(client, deps, { budgetMs = 20000 } = {}) {
  const t0 = Date.now()
  const open = (await read(client, OPEN).catch(() => null)) || []
  const out = [], keep = []
  for (const id of open) {
    if (Date.now() - t0 > budgetMs) { keep.push(id); continue }
    const j = await read(client, KEY(id)).catch(() => null)
    // a job nobody touched for 3 days, a cancelled / paused / finished one leaves the queue (the screen can still open it)
    if (!j || ['cancelled', 'paused', 'done', 'manual-left'].includes(j.status) || Date.now() - Date.parse(j.updatedAt || j.createdAt || 0) > 3 * 864e5) continue
    // waiting only for a person: nothing to do until they act (their action puts it back)
    if (j.status === 'waiting-you') { keep.push(id); continue }
    const r = await advance(client, id, deps, { budgetMs: Math.max(3000, budgetMs - (Date.now() - t0)) }).catch(e => ({ error: e.message }))
    out.push({ id, status: r.job?.status || r.error })
    if (r.job && ['running', 'waiting-you'].includes(r.job.status)) keep.push(id)
  }
  await write(client, OPEN, keep)
  return { jobs: out }
}
