// "מאחורי הקלעים" (/admin-panel/behind) — what the system did today and whether every background job is alive. Pure rules, tested
// (ops.test.mjs); the reading is lib/ops-server.js. A number that could not be read is null and the screen says "לא זמין" — never 0.
import { FREE_LIMITS } from './supabase-watch.js'

const H = 3600e3
/** every background job: how long it may be silent before it is late (hours), and the screen it belongs to */
export const JOBS = [
  { id: 'tick', late: 12, tab: 'automations', he: 'המנוע האוטומטי', en: 'Automation engine', about: 'הודעות, תזכורות, סנכרון לידים. GitHub מפעיל אותו כמה פעמים ביום', en_about: 'Messages, reminders, lead sync. GitHub starts it a few times a day' },
  { id: 'panel', late: 0, tab: 'automations', he: 'ריענון מהמערכת הפתוחה', en: 'Refresh from the open panel', about: 'רץ כל רבע שעה כשהמערכת פתוחה אצל מישהו', en_about: 'Every 15 minutes while someone has the admin open' },
  { id: 'daily', late: 30, tab: '', he: 'התחזוקה היומית', en: 'Daily maintenance', about: 'סנכרון מלא של מטא, תמונות, מכסות', en_about: 'Full Meta sync, photos, quotas' },
  { id: 'meta', late: 0, tab: 'meta', he: 'לידים ממטא', en: 'Meta leads', about: 'ההודעה האחרונה שמטא שלחה למערכת', en_about: 'The last event Meta sent' },
  { id: 'wa', late: 48, tab: 'chats', he: 'קו הוואטסאפ', en: 'WhatsApp line', about: 'ההודעה הנכנסת האחרונה', en_about: 'The last incoming message' },
  { id: 'seo', late: 36, tab: 'seo', he: 'סוכן ה-SEO', en: 'SEO agent', about: 'סורק את האתר כל לילה', en_about: 'Crawls the site every night' },
  { id: 'assets', late: 48, tab: 'assets', he: 'גיבוי ל-Google Drive', en: 'Google Drive backup', about: 'תמונות, סרטונים ומסמכים של הנכסים', en_about: "The properties' photos, videos and documents" },
  { id: 'market', late: 36, tab: 'market', he: 'סנכרון מרקטפלייס', en: 'Marketplace sync', about: 'המחשב במשרד קורא את המודעות', en_about: 'The office computer reads the ads' },
]

/** the jobs with their state: ok · late · bad (the last run failed) · none (never recorded) */
export function jobStates(beats = {}, now = Date.now()) {
  return JOBS.map(j => {
    const b = beats[j.id]
    const at = b?.at ? Date.parse(b.at) : NaN
    if (b === null) return { ...j, state: 'unknown', at: null }     // the read failed
    if (!Number.isFinite(at)) return { ...j, state: 'none', at: null }
    const state = b.ok === false ? 'bad' : j.late && now - at > j.late * H ? 'late' : 'ok'
    return { ...j, state, at: new Date(at).toISOString(), note: b.note || '', ms: b.ms || 0 }
  })
}

/** Israel's midnight `back` days ago, as a UTC ISO time (DST-safe) */
export function dayStart(now = Date.now(), back = 0) {
  const ymd = new Date(now).toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' })
  const d = new Date(`${ymd}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - back)
  const day = d.toISOString().slice(0, 10)
  for (const off of ['+03:00', '+02:00']) {
    const t = new Date(`${day}T00:00:00${off}`)
    if (t.toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' }) === '00:00') return t.toISOString()
  }
  return new Date(`${day}T00:00:00+02:00`).toISOString()
}

const FEATURES = {
  'wa-intel': ['קריאת הודעות וואטסאפ', 'Reading WhatsApp messages'], 'callback-time': ['זיהוי שעה לחזרה', 'Callback time'], 'name-proof': ['שמות בעברית', 'Hebrew names'],
  'marketing-auto': ['טיוטות שיווק אוטומטיות', 'Automatic marketing drafts'], marketing: ['כתיבת תוכן שיווקי', 'Marketing copy'], 'marketing-angles': ['זוויות למודעות', 'Ad angles'],
  'market-titles': ['כותרות למרקטפלייס', 'Marketplace titles'], 'market-words': ['ניסוח חדש למודעה', 'New ad wording'], 'chat-summary': ['סיכום שיחות', 'Chat summaries'], 'lead-analyze': ['ניתוח ליד', 'Lead analysis'], 'lead-research': ['מחקר על ליד', 'Lead research'],
  'doc-extract': ['קריאת מסמכים', 'Reading documents'], 'asset-classify': ['מיון תמונות', 'Photo sorting'], 'seo-ai': ['בדיקת נראות ב-AI', 'AI visibility check'], voice: ['עיבוד הקלטות', 'Voice notes'], transcribe: ['תמלול', 'Transcription'], 'property-text': ['טקסט לנכס', 'Property text'],
}
/** the report of lib/ai-usage.js → today against the caps, the days oldest first, and the features by cost */
export function aiSummary(report, now = Date.now()) {
  if (!report || report.error || !Array.isArray(report.days)) return null
  const today = new Date(now).toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' })
  const by = new Map(report.days.map(d => [d.day, d]))
  const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(`${today}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - (13 - i)); const day = d.toISOString().slice(0, 10); return { day, usd: by.get(day)?.usd || 0, auto: by.get(day)?.auto || 0, calls: by.get(day)?.calls || 0 } })
  const f = {}
  for (const d of report.days) if (d.day >= days[0].day) for (const [k, v] of Object.entries(d.features || {})) { f[k] = f[k] || { id: k, he: FEATURES[k]?.[0] || k, en: FEATURES[k]?.[1] || k, usd: 0, calls: 0, auto: !!v.auto }; f[k].usd += v.usd || 0; f[k].calls += v.calls || 0 }
  return { today: days[13], budget: report.budget, days, total: days.reduce((a, d) => a + d.usd, 0), features: Object.values(f).sort((a, b) => b.usd - a.usd) }
}

/** What needs a person, the most urgent first → [{ level: bad | warn, he, en, tab }] */
export function attention({ jobs = [], ai = null, supabase = null, activity = null, quota = null, seo = null } = {}) {
  const out = []
  const add = (level, he, en, tab = '') => out.push({ level, he, en, tab })
  if (quota?.exceeded) add('bad', 'וואטסאפ לא שולח: נגמרה המכסה של Green API', 'WhatsApp is not sending: the Green API quota ran out', 'automations')
  for (const j of jobs) {
    if (j.state === 'bad') add('bad', `${j.he}: הריצה האחרונה נכשלה`, `${j.en}: the last run failed`, j.tab)
    if (j.state === 'late') add('warn', `${j.he}: לא עבד בזמן האחרון`, `${j.en}: silent for too long`, j.tab)
  }
  const failed = activity?.failed?.today
  if (failed > 0) add('warn', failed === 1 ? 'הודעה אוטומטית אחת נכשלה היום' : `${failed} הודעות אוטומטיות נכשלו היום`, `${failed} automatic messages failed today`, 'automations')
  if (ai?.budget && ai.today.usd >= ai.budget.totalUsd) add('bad', 'תקרת ה-AI היומית נוצלה: כל פעולות ה-AI עצרו עד מחר', 'The daily AI cap is used up: every AI action waits until tomorrow')
  else if (ai?.budget && ai.today.auto >= ai.budget.autoUsd) add('warn', 'תקרת ה-AI האוטומטי נוצלה: מה שרץ לבד ממתין למחר', 'The automatic AI cap is used up: background AI waits until tomorrow')
  if (supabase) for (const [k, he, en] of [['db', 'מסד הנתונים', 'The database'], ['storage', 'אחסון הקבצים', 'File storage']]) { const p = supabase[k].pct; if (p >= 70) add(p >= 90 ? 'bad' : 'warn', `${he} מלא ב-${p}%`, `${en} is ${p}% full`) }
  if (seo?.p0 > 0) add('bad', `${seo.p0} תקלות SEO דחופות`, `${seo.p0} urgent SEO issues`, 'seo')
  return out.sort((a, b) => (a.level === 'bad' ? 0 : 1) - (b.level === 'bad' ? 0 : 1))
}

export function supabaseSummary(u) {
  if (!u || typeof u !== 'object' || !(u.db_bytes >= 0)) return null
  const row = (bytes, limit) => ({ mb: Math.round(bytes / 1048576), limitMb: Math.round(limit / 1048576), pct: Math.round(bytes / limit * 100) })
  return { db: row(u.db_bytes, FREE_LIMITS.db), storage: row(u.storage_bytes || 0, FREE_LIMITS.storage), files: u.storage_files ?? null }
}
