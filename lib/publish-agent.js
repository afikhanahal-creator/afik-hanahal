// Afik Publishing Agent — the rules (pure, tested in lib/publish-agent.test.mjs). The office (2026-12-06): "a publishing agent that
// does real work: open the property, press 'publish with the agent', pick the platforms, approve — and the agent does everything it
// can by itself; where no API exists, an authorised browser route, otherwise a smart manual completion. Never show success that
// wasn't verified."
// How each platform is published is decided here, honestly:
//   direct — through an official API this system is already connected to (verified by reading the result back)
//   manual — the platform has no publishing API and its terms forbid automated access to an account (Marketplace, Yad2), or the API
//            needs an approval we don't have (Google Business Profile): the agent prepares every field, text and photo, the person
//            publishes, pastes the link, and the agent records it (saying plainly that it could not verify it).
// No browser automation of a logged-in account is used: none of these platforms authorises it.

export const AGENT_PLATFORMS = {
  site: { he: 'אתר אפיק הנחל', method: 'direct', how: 'עמוד הנכס במערכת האתר שלנו' },
  fb_page: { he: 'עמוד הפייסבוק', method: 'direct', how: 'Graph API של Meta (טוקן משתמש המערכת)' },
  instagram: { he: 'Instagram', method: 'direct', how: 'Instagram Content Publishing API' },
  whatsapp: { he: 'WhatsApp', method: 'direct', how: 'Green API, הקו של המשרד' },
  fb_market: { he: 'Facebook Marketplace', method: 'manual', how: 'אין API לפרסום נכסים, והתנאים של Meta אוסרים כניסה אוטומטית לחשבון — הסוכן מכין הכל ומעביר להשלמה', open: 'https://www.facebook.com/marketplace/create/rental' },
  yad2: { he: 'יד2', method: 'manual', how: 'אין API ציבורי, והתנאים של יד2 אוסרים אוטומציה — הסוכן מכין את כל השדות ומעביר להשלמה', open: 'https://www.yad2.co.il/realestate/publish' },
  gbp: { he: 'Google Business Profile', method: 'manual', how: 'פרסום דרך ה-API דורש אישור גישה מ-Google (עוד לא קיים) — הסוכן מכין את הפוסט', open: 'https://business.google.com/' },
}
export const DEFAULT_ORDER = ['site', 'fb_page', 'instagram', 'fb_market', 'yad2', 'gbp', 'whatsapp']
export const METHOD_HE = { direct: 'פרסום ישיר', manual: 'השלמה ידנית מודרכת' }

// a step's status → words (the spec's list) and its tone
export const STEP_STATUS = {
  waiting: { he: 'ממתין', tone: 'mute' },
  checking: { he: 'בודק מוכנות', tone: 'brand' },
  connecting: { he: 'מתחבר לחשבון', tone: 'brand' },
  uploading: { he: 'מעלה מדיה', tone: 'brand' },
  writing: { he: 'מזין תוכן', tone: 'brand' },
  awaiting: { he: 'ממתין לאישור', tone: 'amber' },
  publishing: { he: 'מפרסם', tone: 'brand' },
  verifying: { he: 'מאמת', tone: 'brand' },
  done: { he: 'פורסם בהצלחה', tone: 'green' },
  tested: { he: 'הבדיקה עברה', tone: 'green' },
  attention: { he: 'נדרש טיפול', tone: 'red' },
  failed: { he: 'פרסום נכשל', tone: 'red' },
  manual: { he: 'נדרש פרסום ידני', tone: 'amber' },
  'manual-done': { he: 'פורסם ידנית', tone: 'green' },
  skipped: { he: 'דולג', tone: 'mute' },
}
export const FINAL = new Set(['done', 'tested', 'failed', 'manual-done', 'skipped'])
export const isOpen = st => !FINAL.has(st?.status) && st?.status !== 'manual'

export const DEFAULT_AGENT_SETTINGS = { order: DEFAULT_ORDER, mode: 'assisted', active: DEFAULT_ORDER, onError: 'continue', fbPageId: '', igId: '', whatsappTest: true }
export function cleanAgentSettings(s = {}) {
  const order = Array.isArray(s.order) ? s.order.filter(p => AGENT_PLATFORMS[p]) : []
  const full = [...new Set([...order, ...DEFAULT_ORDER])]
  return {
    order: full,
    mode: s.mode === 'batch' ? 'batch' : 'assisted',
    active: Array.isArray(s.active) ? s.active.filter(p => AGENT_PLATFORMS[p]) : DEFAULT_ORDER,
    onError: s.onError === 'stop' ? 'stop' : 'continue',
    fbPageId: /^\d{3,25}$/.test(String(s.fbPageId || '')) ? String(s.fbPageId) : '',
    igId: /^\d{3,25}$/.test(String(s.igId || '')) ? String(s.igId) : '',
    whatsappTest: s.whatsappTest !== false,
  }
}

/** a short stable hash (FNV-1a) — the idempotency key of one platform's text + media for one property */
export function hashOf(s) { let h = 0x811c9dc5; for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0 } return h.toString(36) }
export const idemKey = (propertyId, platform, text, media = [], again = '') => `${propertyId}:${platform}:${hashOf(`${String(text).trim()}|${media.join(',')}`)}${again ? `:${again}` : ''}`
/** two texts are the same post (whitespace and the trailing link ignored) — how an earlier publish is recognised on the platform */
export const samePost = (a, b) => { const n = t => String(t || '').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim().slice(0, 300); return !!n(a) && n(a) === n(b) }

/**
 * Is one platform ready? → { stop: [he], warn: [he], fix } — a `stop` blocks it (the step goes to "נדרש טיפול" with the fix), a
 * `warn` is said in the summary. Nothing is invented: a missing fact is a stop, never filled in.
 */
export function readiness(platform, { doc = {}, sheet = {}, media = [], account = null, ai = true, approvedWarnings = false } = {}) {
  const stop = [], warn = []
  const has = k => (sheet.rows || []).some(r => r.key === k)
  if (!doc.content) (ai ? warn : stop).push(ai ? 'עוד אין תוכן לפלטפורמה — הסוכן יכתוב אותו מפרטי הנכס' : 'אין תוכן לפלטפורמה וכתיבה אוטומטית לא זמינה')
  if (!has('city') && ['site', 'fb_market', 'yad2'].includes(platform)) stop.push('חסרה עיר בפרטי הנכס')
  if (!has('price') && ['fb_market', 'yad2'].includes(platform)) warn.push('אין מחיר בפרטי הנכס')
  if (platform === 'instagram' && !media.length) stop.push('באינסטגרם חובה לפחות תמונה אחת')
  if (platform === 'instagram' && media.length > 10) warn.push('באינסטגרם עולות עד 10 תמונות — יפורסמו 10 הראשונות')
  const nums = doc.checks?.numbers || []
  if (nums.length && !approvedWarnings) stop.push(`בטקסט מספרים שלא מופיעים בפרטי הנכס: ${nums.join(', ')}`)
  if (AGENT_PLATFORMS[platform]?.method === 'direct' && platform !== 'site' && account && account.ok === false) stop.push(account.reason || 'החשבון לא מחובר')
  const fix = stop.some(s => s.includes('מספרים')) ? 'בדקו את הטקסט בטאב של הפלטפורמה, או אשרו שהמספרים נכונים' : stop.some(s => s.includes('חשבון') || s.includes('הרשאה')) ? 'במסך "חיבורים" רואים מה חסר ואיך מחברים' : stop.length ? 'השלימו את הפרטים בכרטיס הנכס ונסו שוב' : ''
  return { stop, warn, fix }
}

/** a new job: the platforms in the settings' order, each with its method and an empty log */
export function newJob({ id, propertyId, title = '', platforms = [], mode = 'assisted', test = false, siteApplyText = false, by = 'admin', order = DEFAULT_ORDER, now = new Date().toISOString(), again = '' }) {
  const list = order.filter(p => platforms.includes(p) && AGENT_PLATFORMS[p])
  const steps = {}
  for (const p of list) steps[p] = { status: 'waiting', method: AGENT_PLATFORMS[p].method, approved: mode === 'batch', attempts: 0 }
  return { id, propertyId: String(propertyId), title, platforms: list, mode: mode === 'batch' ? 'batch' : 'assisted', test: !!test, siteApplyText: !!siteApplyText, again, by, status: 'running', createdAt: now, updatedAt: now, steps, log: [] }
}
export function logEntry(job, platform, text, kind = 'info', now = new Date().toISOString()) {
  job.log = [...(job.log || []), { at: now, platform, text: String(text).slice(0, 300), kind }].slice(-300)
  return job
}
/** progress 0–100: final steps count whole, a step under way half; manual ones count when they are prepared */
export function jobProgress(job) {
  const st = Object.values(job.steps || {})
  if (!st.length) return 0
  const v = st.reduce((n, s) => n + (FINAL.has(s.status) || s.status === 'manual' ? 1 : s.status === 'waiting' ? 0 : s.status === 'awaiting' || s.status === 'attention' ? 0.5 : 0.6), 0)
  return Math.round((v / st.length) * 100)
}
/** the job's status from its steps */
export function jobStatus(job) {
  if (job.status === 'cancelled' || job.status === 'paused') return job.status
  const st = Object.values(job.steps || {})
  const needsYou = s => s.status === 'attention' || (s.status === 'awaiting' && !s.approved)
  if (st.some(s => !FINAL.has(s.status) && s.status !== 'manual' && !needsYou(s))) return 'running'
  if (st.some(needsYou)) return 'waiting-you'
  return st.some(s => s.status === 'manual') ? 'manual-left' : 'done'
}
export const JOB_STATUS_HE = { running: 'הסוכן עובד', 'waiting-you': 'ממתין לך', 'manual-left': 'נשארו השלמות ידניות', done: 'הסתיים', paused: 'מושהה', cancelled: 'בוטל' }
/** the report at the end: counts and one line per platform */
export function jobReport(job) {
  const rows = (job.platforms || []).map(p => {
    const s = job.steps[p] || {}
    return { platform: p, he: AGENT_PLATFORMS[p]?.he || p, status: s.status, statusHe: STEP_STATUS[s.status]?.he || s.status, url: s.result?.url || '', id: s.result?.id || '', verified: !!s.verify?.ok, error: s.error || '' }
  })
  return { rows, published: rows.filter(r => r.status === 'done' || r.status === 'manual-done').length, tested: rows.filter(r => r.status === 'tested').length, failed: rows.filter(r => r.status === 'failed' || r.status === 'attention').length, manual: rows.filter(r => r.status === 'manual').length }
}
/** what the person may do with a step now */
export function stepActions(step, job) {
  const s = step?.status, out = []
  if (s === 'awaiting') out.push('approve')
  if (s === 'attention' && step.warnNumbers) out.push('approve-warnings')
  if (s === 'attention' && step.warnDeal) out.push('approve-deal')
  if (s === 'failed' || s === 'attention') out.push('retry')
  if (s === 'manual') out.push('manual-done')
  if (!FINAL.has(s) && s !== 'manual') out.push('skip')
  if (job?.status === 'cancelled') return []
  return out
}
