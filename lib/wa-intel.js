// WhatsApp Lead Intelligence (2026-12-06 — the office: "everyone who writes to 055-981-1814 becomes a lead, in the right project,
// with a proper Hebrew name, and the name is saved on the phone's WhatsApp too"). The pure rules — tested in wa-intel.test.mjs;
// the server side (reading the chat, Claude, the CRM, Green API) is lib/wa-intel-server.js.
//
// One incoming message → the person's whole recent conversation is read by Claude together with the office's projects and
// properties, and the answer is checked here before anything is written:
//   · who it is   — a client inquiry (buy / sell / rent / invest), a business contact (a broker, a partner), a supplier, someone
//                   personal, spam — only an inquiry becomes a lead by itself; a doubtful one waits for a person ("לבדיקה")
//   · the name    — in standard Hebrew from what the person wrote / their WhatsApp name; a surname only when one was given
//   · the project — ≥ 90 % assigned, 70–89 % suggested for a person to confirm, below that none (and two close ones are never
//                   guessed — the screen shows both and the question to ask)
//   · what they want, a 0–100 interest score with its reasons, a summary and a draft reply (never sent by itself)
import { hebrewFullName, isLatinName } from './hebrew-names.js'
import { normText, projectKeys, projectsInText } from './project-chat.js'
import { toggleProjectInName } from '../src/lib/leadFields.js'

export const INTEL_VERSION = 1
export const KINDS = {
  client: 'פנייה של לקוח',
  business: 'פנייה עסקית / מתווך',
  supplier: 'ספק או נותן שירות',
  personal: 'אישי / לא עסקי',
  spam: 'ספאם',
  unclear: 'לא ברור',
}
export const INTENTS = {
  buy: 'רכישת נכס', details: 'מבקש פרטים', price: 'מבקש מחיר', plans: 'מבקש תוכניות', media: 'תמונות / סרטונים',
  meeting: 'תיאום פגישה', visit: 'לראות את הנכס', developer: 'פרטים על היזם', timeline: 'לוחות זמנים / אכלוס', invest: 'השקעה',
  sell: 'מוכר נכס', rent: 'שכירות', partnership: 'שיתוף פעולה', supplier: 'ספק', other: 'אחר',
}
const INTENT_IDS = Object.keys(INTENTS)
export const DEFAULT_SETTINGS = { mode: 'auto', minClient: 0.6, autoProject: 0.9, suggestProject: 0.7, autoName: 0.85, notify: true, syncContact: true, projectInName: true }

/** the office's settings, cleaned (app_settings.wa_intel_settings) */
export function cleanSettings(s = {}) {
  const n = (v, d, lo, hi) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d)
  return {
    mode: ['auto', 'suggest', 'off'].includes(s.mode) ? s.mode : DEFAULT_SETTINGS.mode,
    minClient: n(s.minClient, DEFAULT_SETTINGS.minClient, 0.4, 0.95),
    autoProject: n(s.autoProject, DEFAULT_SETTINGS.autoProject, 0.75, 1),
    suggestProject: n(s.suggestProject, DEFAULT_SETTINGS.suggestProject, 0.5, 0.9),
    autoName: n(s.autoName, DEFAULT_SETTINGS.autoName, 0.6, 1),
    notify: s.notify !== false,
    syncContact: s.syncContact !== false,
    projectInName: s.projectInName !== false,       // "לידור · זרובבל 15" — only when the project is known
    // who handles a project's leads (a name, the lead card's "אחראי"), and everything else
    owners: s.owners && typeof s.owners === 'object' ? Object.fromEntries(Object.entries(s.owners).filter(([k, v]) => /^p_[a-z0-9]{3,20}$/.test(k) && typeof v === 'string' && v.trim()).map(([k, v]) => [k, v.trim().slice(0, 60)]).slice(0, 60)) : {},
    defaultOwner: String(s.defaultOwner || '').trim().slice(0, 60),
  }
}

const tail9 = p => String(p || '').replace(/\D/g, '').slice(-9)

/** Is this stored message one to read? (an incoming message of a private chat, not the office line itself, not a reaction) */
export function considerMessage(row, { officeTails = [] } = {}) {
  if (!row || row.direction !== 'in') return 'not incoming'
  const t = tail9(row.phone)
  if (!t || t.length < 9) return 'no phone'
  if (officeTails.includes(t)) return 'the office line'
  if (row.type === 'reactionMessage') return 'a reaction'
  return ''
}

// ── The catalog Claude reads: projects (the CRM's) and properties (the site's) ─────────────────────────────────────────────
const clip = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n)
const money = v => (Number(v) > 0 ? `₪${Math.round(Number(v)).toLocaleString('en-US')}` : '')
export function catalog(projects = [], properties = []) {
  const P = (projects || []).filter(p => p && p.status !== 'archived').slice(0, 60)
    .map(p => ({ id: p.id, name: clip(p.name, 60), town: clip(p.town, 30), aliases: (p.aliases || []).map(a => clip(a, 60)).slice(0, 6) }))
  const Q = (properties || []).filter(p => p && p.id != null).slice(0, 80).map(p => ({
    id: String(p.id), title: clip(p.title, 90), town: clip(p.location || p.city, 30), street: clip(p.street, 40), area: clip(p.neighborhood, 30),
    type: clip(p.type, 30), rooms: p.rooms || '', size: p.size || '', price: money(p.price), deal: p.category === 'rentals' ? 'השכרה' : 'מכירה',
    features: (Array.isArray(p.features) ? p.features : []).slice(0, 8).map(f => clip(f, 24)).join(', '),
    status: p.status === 'sold' ? 'נמכר' : p.status === 'rented' ? 'הושכר' : p.published === false ? 'לא באתר' : 'באתר',
  }))
  return { projects: P, properties: Q }
}
export function catalogText({ projects, properties }) {
  const pr = projects.map(p => `- ${p.id} · ${p.name}${p.town ? ` · ${p.town}` : ''}${p.aliases.length ? ` · נקרא גם: ${p.aliases.join(' / ')}` : ''}`).join('\n')
  const pp = properties.map(p => `- ${p.id} · ${p.title}${p.street ? ` · ${p.street}` : ''}${p.town ? ` · ${p.town}` : ''}${p.area ? ` · ${p.area}` : ''} · ${[p.deal, p.type, p.rooms && `${p.rooms} חד׳`, p.size && `${p.size} מ"ר`, p.price, p.status].filter(Boolean).join(' · ')}${p.features ? ` · ${p.features}` : ''}`).join('\n')
  return `פרויקטים (מזהה · שם):\n${pr || '(אין)'}\n\nנכסים באתר (מזהה · פרטים):\n${pp || '(אין)'}`
}

/** The conversation as Claude reads it: oldest first, who wrote, Israel time, media named */
export function conversationText(msgs = [], { max = 30 } = {}) {
  const fmt = ts => { try { return new Date(ts).toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) } catch { return '' } }
  const media = { imageMessage: '[תמונה]', videoMessage: '[סרטון]', documentMessage: '[מסמך]', audioMessage: '[הודעה קולית]', locationMessage: '[מיקום]', contactMessage: '[איש קשר]', stickerMessage: '[מדבקה]' }
  return msgs.filter(m => m && m.type !== 'reactionMessage').slice(-max).map(m => {
    const who = m.direction === 'in' ? 'הפונה' : m.by_api ? 'המערכת (הודעה אוטומטית)' : 'המשרד'
    const body = [media[m.type] || '', m.transcript ? `(תמלול: ${clip(m.transcript, 600)})` : '', clip(m.body, 1200)].filter(Boolean).join(' ')
    return `[${fmt(m.ts)}] ${who}: ${body || '[הודעה ריקה]'}`
  }).join('\n')
}

export const SYSTEM = `אתה מנתח פניות שמגיעות לוואטסאפ העסקי של "אפיק הנחל" — משרד ייזום, שיווק ותיווך נדל"ן בשרון ובמרכז.
קוראים את השיחה עם אדם אחד ומחזירים ניתוח מובנה לצוות המכירות. כללים:
- עובדות רק מהשיחה ומהקטלוג. אסור להמציא שם, שם משפחה, תקציב, פרויקט או פרט אחר.
- kind: client = לקוח שמתעניין בנכס / פרויקט / מכירת נכס שלו / השכרה / השקעה; business = מתווך, יזם, שיתוף פעולה; supplier = ספק או נותן שירות שמציע משהו למשרד; personal = שיחה אישית / משפחה / חברים / תיאום שאינו עסקי; spam = ספאם / הודעה אוטומטית של מערכת; unclear = אי אפשר לדעת עדיין. ודאות (confidence) אמיתית בין 0 ל-1.
- name: השם בעברית תקנית כפי שישראלי היה כותב אותו. מקורות: הצגה עצמית בשיחה ("היי, כאן לידור"), חתימה, שם הוואטסאפ שלו, שם שמור בטלפון המשרד. שם משפחה רק אם הופיע באחד המקורות — אחרת ריק. אם המקור הוא שם עסק — person=false. source = self / signature / whatsapp / book / crm / none.
- project: התאם רק למזהה מהקטלוג. אם האדם מתאר נכס (עיר, רחוב, גוש/חלקה, "הבית עם הבריכה") — מצא את הנכס או הפרויקט המתאים. אם שני פרויקטים מתאימים באותה מידה — אל תבחר; החזר את שניהם ב-alternatives ושאלה קצרה ללקוח ב-question. confidence אמיתי.
- score 0–100 לרמת העניין לפי מה שנכתב בלבד (פירוט, בקשת מחיר / תוכניות / פגישה, שאלות על תנאי רכישה, המשכיות). לעולם לא לפי סגנון כתיבה, מוצא, מצב כלכלי או אישי. reasons = משפטים קצרים.
- summary: 1–2 משפטים. wants: מה ביקש. open: שאלות שלו שעוד לא קיבלו מענה מהמשרד. sent: מה המשרד כבר שלח לו (תוכניות, מחירון, תמונות).
- next: הפעולה המומלצת הבאה לאיש המכירות, משפט אחד.
- reply: טיוטת תשובה בעברית בשם המשרד, ברבים ("נשמח", "לכם"), קצרה (2–3 שורות), אנושית, בלי אימוג'י, בלי "פנייתך", בלי לחזור על מה שכבר נשלח, עונה בדיוק על מה שנשאל ונגמרת שם: בלי שאלה נוספת בסוף רק כדי לסיים. שואלים רק כשחסר פרט שבלעדיו אי אפשר לענות. "מתי נוח לכם לדבר?" רק בהודעה ראשונה שמזמינה לשיחה, לא בכל תשובה. אל תציע יום או שעה, הלקוח בוחר. אם הפרויקט לא ודאי — שאלה קצרה שמבררת אותו. אם זו לא פנייה של לקוח — ריק.`

export const SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['kind', 'kind_confidence', 'name', 'project', 'intents', 'topics', 'summary', 'wants', 'open', 'sent', 'score', 'reasons', 'next', 'reply', 'budget'],
  properties: {
    kind: { type: 'string', enum: Object.keys(KINDS) },
    kind_confidence: { type: 'number' },
    name: {
      type: 'object', additionalProperties: false, required: ['first_he', 'last_he', 'person', 'source', 'confidence'],
      properties: { first_he: { type: 'string' }, last_he: { type: 'string' }, person: { type: 'boolean' }, source: { type: 'string', enum: ['self', 'signature', 'whatsapp', 'book', 'crm', 'none'] }, confidence: { type: 'number' } },
    },
    project: {
      type: 'object', additionalProperties: false, required: ['project_id', 'property_id', 'confidence', 'why', 'alternatives', 'question'],
      properties: {
        project_id: { type: 'string', description: 'p_… from the catalog, or empty' },
        property_id: { type: 'string', description: 'a property id from the catalog, or empty' },
        confidence: { type: 'number' }, why: { type: 'string' },
        alternatives: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'confidence'], properties: { id: { type: 'string' }, confidence: { type: 'number' } } } },
        question: { type: 'string' },
      },
    },
    intents: { type: 'array', items: { type: 'string', enum: INTENT_IDS } },
    topics: { type: 'array', items: { type: 'string' } },
    summary: { type: 'string' }, wants: { type: 'string' },
    open: { type: 'array', items: { type: 'string' } }, sent: { type: 'array', items: { type: 'string' } },
    score: { type: 'integer' }, reasons: { type: 'array', items: { type: 'string' } },
    next: { type: 'string' }, reply: { type: 'string' },
    budget: { type: 'string', description: 'only when the person stated it, else empty' },
  },
}

export function buildPrompt({ phone, waName, bookName, crmName, convo, cat, lead }) {
  return [
    `מספר: ${phone}`,
    `שם הוואטסאפ שלו: ${waName || '(אין)'}`,
    `שם שמור בטלפון המשרד: ${bookName || '(אין)'}`,
    lead ? `כבר ליד במערכת: ${crmName || 'ללא שם'}${lead.projectName ? ` · פרויקט: ${lead.projectName}` : ''}${lead.stage ? ` · שלב: ${lead.stage}` : ''}` : 'עוד לא ליד במערכת.',
    '', catalogText(cat), '', 'השיחה (הישנה ראשונה):', convo || '(אין הודעות)',
  ].join('\n')
}

// ── Checking Claude's answer ─────────────────────────────────────────────────────────────────────────────────────────────
const conf = v => (Number.isFinite(+v) ? Math.max(0, Math.min(1, +v)) : 0)
const HEB = /^[א-ת][א-ת'"׳״\- ]{0,28}$/

/** Was this word given anywhere? (the conversation, the WhatsApp / phone-book name — in Hebrew or as its Hebrew spelling) */
function given(word, sources) {
  const w = normText(word)
  if (!w) return false
  return sources.some(s => {
    const n = normText(s)
    if (n && (` ${n} `).includes(` ${w} `)) return true
    if (isLatinName(s)) return normText(hebrewFullName(s)).split(' ').includes(w)
    return false
  })
}

/**
 * The name to save → { value, first, last, original, source, confidence, status: 'auto' | 'suggested' | 'none', why }
 * Never a surname nobody wrote; a business name is not a person's name; a name already confirmed by a person is kept.
 */
export function nameDecision(a, { waName = '', bookName = '', crmName = '', crmConfirmed = false, handConfirmed = false, convoIn = '', settings = DEFAULT_SETTINGS } = {}) {
  const original = clip(waName || bookName, 80)
  const book = handConfirmed ? '' : personBookName(bookName)
  if (book && (!crmName || bookNameFix(crmName, book) || normText(baseName(crmName)) === normText(book))) return { value: book, original, source: 'book', confidence: 0.98, status: 'verified', why: 'כפי שנשמר באנשי הקשר בטלפון המשרד' }
  if (crmConfirmed && crmName) return { value: crmName, original, source: 'crm', confidence: 1, status: 'verified', why: 'שם שאושר בעבר' }
  const n = a?.name || {}
  const sources = [convoIn, waName, bookName, crmName].filter(Boolean)
  let first = clip(n.first_he, 30), last = clip(n.last_he, 30)
  if (!HEB.test(first)) first = ''
  if (last && (!HEB.test(last) || !given(last, sources))) last = ''          // a surname must come from somewhere
  if (first && !given(first, sources)) first = ''                            // so must the first name
  let c = conf(n.confidence)
  if (n.person === false) return { value: '', original, source: n.source || 'none', confidence: c, status: 'none', why: 'נראה כמו שם של עסק' }
  if (!first) {
    // no answer from Claude (or nothing to back it): the lists' Hebrew spelling of the WhatsApp name, as a suggestion only
    const fallback = isLatinName(waName) ? hebrewFullName(waName) : (/[א-ת]/.test(waName) ? clip(waName, 60) : '')
    return fallback ? { value: fallback, original, source: 'whatsapp', confidence: 0.6, status: 'suggested', why: 'לפי שם הוואטסאפ' } : { value: '', original, source: 'none', confidence: 0, status: 'none', why: 'לא נמסר שם' }
  }
  if (crmName && normText(crmName).startsWith(normText(first)) && !last) return { value: crmName, original, source: 'crm', confidence: Math.max(c, 0.9), status: 'auto', why: 'תואם לשם שבמערכת' }
  const value = [first, last].filter(Boolean).join(' ')
  const status = c >= settings.autoName ? 'auto' : 'suggested'
  return { value, first, last, original, source: n.source || 'whatsapp', confidence: c, status, why: n.source === 'self' ? 'הציג את עצמו בשיחה' : n.source === 'signature' ? 'חתימה בהודעה' : 'לפי שם הוואטסאפ' }
}

// ── The office phone's own contact name ("אילנית סרור", typed by someone in the office) ──────────────────────────────────────
// A person's full Hebrew name saved on the office phone is the best name there is: it beats a WhatsApp display name, a Latin name
// and a lead saved under the first name only. Not a label ("אילנית לקוחה זרובבל"), not a business, never a project's words.
const NOT_A_NAME = /^(?:לקוח|לקוחה|לקוחות|מתווך|מתווכת|תיווך|קבלן|שיפוצים|שיפוצניק|עו"ד|עוד|רו"ח|שמאי|שמאית|מעצב|מעצבת|אדריכל|אדריכלית|דירה|נכס|מגרש|משרד|המשרד|אפיק|הנחל|בע"מ|חברה|ספק|טכנאי|אינסטלטור|חשמלאי|מוביל|הובלות|ביטוח|בנק|משכנתא|משכנתאות|יועץ|יועצת|שכן|שכנה|אבא|אמא|דוד|דודה|סבא|סבתא|מנהל|מנהלת|מזכירה|פרויקט|בניין|קומה|דירת)$/
const baseName = s => String(s || '').split(' · ')[0].replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim()
export function personBookName(bookName, { avoid = [] } = {}) {
  const n = baseName(bookName)
  const words = n.split(' ').filter(Boolean)
  if (words.length < 2 || words.length > 3) return ''
  const bad = new Set(avoid.map(w => normText(w)).filter(w => w.length > 1))
  for (const w of words) {
    if (!/^[א-ת][א-ת'׳"״-]+$/.test(w) || NOT_A_NAME.test(w) || bad.has(normText(w))) return ''
  }
  return words.join(' ')
}
/**
 * The book's name instead of the lead's, or '' — only for the same person: the lead's name is empty / Latin / a phone number, or
 * starts with the same first name (a first name alone, a misspelled surname). A name the office confirmed by hand is never touched.
 */
export function bookNameFix(leadName, bookName, { confirmed = false, avoid = [] } = {}) {
  if (confirmed) return ''
  const book = personBookName(bookName, { avoid })
  if (!book) return ''
  const cur = baseName(leadName)
  if (normText(cur) === normText(book)) return ''
  if (!cur || isLatinName(cur) || /^[+\d\s()-]+$/.test(cur) || !/[א-ת]/.test(cur)) return book
  const f1 = normText(cur.split(' ')[0]), f2 = normText(book.split(' ')[0])
  return f1 && f1 === f2 && cur.split(' ').length <= book.split(' ').length ? book : ''
}

/**
 * The project → { id, name, confidence, status: 'auto' | 'suggested' | 'none', propertyId, propertyTitle, alternatives, question, why }
 * The street-name match of lib/project-chat.js backs Claude up: both agreeing on one project = assigned.
 */
export function projectDecision(a, { projects = [], properties = [], convoIn = '', settings = DEFAULT_SETTINGS } = {}) {
  const p = a?.project || {}
  const byId = new Map(projects.filter(x => x.status !== 'archived').map(x => [x.id, x]))
  const props = new Map(properties.map(x => [String(x.id), x]))
  let c = conf(p.confidence)
  let proj = byId.get(String(p.project_id || '')) || null
  const prop = props.get(String(p.property_id || '')) || null
  // a property with no project id: the project whose street / name the property's title carries
  if (!proj && prop) {
    const hits = projectsInText([prop.title, prop.street].filter(Boolean).join(' '), projectKeys(projects))
    if (hits.size === 1) proj = byId.get([...hits][0]) || null
  }
  const street = projectsInText(convoIn, projectKeys(projects))
  if (proj && street.size === 1 && street.has(proj.id)) c = Math.max(c, 0.95)               // the street confirms it
  if (!proj && street.size === 1) { proj = byId.get([...street][0]) || null; if (proj) c = Math.max(c, 0.75) }
  const alternatives = (Array.isArray(p.alternatives) ? p.alternatives : [])
    .map(x => ({ id: String(x.id || ''), confidence: conf(x.confidence) }))
    .filter(x => x.id && x.id !== proj?.id && (byId.has(x.id) || props.has(x.id)))
    .map(x => ({ ...x, name: byId.get(x.id)?.name || props.get(x.id)?.title || x.id })).slice(0, 3)
  // two close candidates: never a guess
  const close = alternatives.some(x => x.confidence >= c - 0.1 && x.confidence >= settings.suggestProject)
  const status = !proj && !prop ? 'none' : close ? 'suggested' : c >= settings.autoProject ? 'auto' : c >= settings.suggestProject ? 'suggested' : 'none'
  return {
    id: proj?.id || '', name: proj?.name || '', confidence: Math.round(c * 100) / 100, status,
    propertyId: prop ? String(prop.id) : '', propertyTitle: prop?.title || '',
    alternatives, question: clip(p.question, 200), why: clip(p.why, 240),
  }
}

export function scoreBand(score) {
  const s = Math.max(0, Math.min(100, Math.round(Number(score) || 0)))
  return s >= 80 ? { band: 'hot', label: 'כוונת רכישה גבוהה' } : s >= 50 ? { band: 'warm', label: 'מתעניין, דורש המשך' } : { band: 'cold', label: 'פנייה ראשונית' }
}

/**
 * What to do with the person → 'create' | 'update' | 'review' | 'ignore'
 *  · already a lead → update (never a second lead for one number)
 *  · a client / business inquiry Claude is sure enough about → create (mode 'auto'), else a person decides (review)
 *  · supplier / personal / spam it is sure about → ignore (kept in the list, one click makes it a lead)
 *  · the office marked the number "not a lead" → ignore, always
 */
export function leadAction(a, { lead = null, ignored = false, settings = DEFAULT_SETTINGS } = {}) {
  if (lead) return 'update'
  if (ignored) return 'ignore'
  const kind = a?.kind || 'unclear', c = conf(a?.kind_confidence)
  if ((kind === 'client' || kind === 'business') && c >= settings.minClient) return settings.mode === 'auto' ? 'create' : 'review'
  if (['supplier', 'personal', 'spam'].includes(kind) && c >= 0.75) return 'ignore'
  return 'review'
}

/** Claude's answer + the decisions → the record kept on the lead (crm_data.waIntel) and in the screen's list */
export function intelRecord(a, { name, project, msgCount = 0, lastId = '', lastAt = '', now = new Date() } = {}) {
  const score = Math.max(0, Math.min(100, Math.round(Number(a?.score) || 0)))
  const list = (v, n, m) => (Array.isArray(v) ? v : []).map(x => clip(x, m)).filter(Boolean).slice(0, n)
  return {
    v: INTEL_VERSION, at: now.toISOString(),
    kind: KINDS[a?.kind] ? a.kind : 'unclear', kindConfidence: conf(a?.kind_confidence),
    intents: list(a?.intents, 6, 20).filter(i => INTENTS[i]), topics: list(a?.topics, 6, 40),
    summary: clip(a?.summary, 400), wants: clip(a?.wants, 300), open: list(a?.open, 5, 160), sent: list(a?.sent, 6, 80),
    score, ...scoreBand(score), reasons: list(a?.reasons, 5, 160),
    next: clip(a?.next, 240), reply: clip(a?.reply, 700), budget: clip(a?.budget, 60),
    name, project, msgCount, lastId: String(lastId || ''), lastAt: lastAt || '',
  }
}

/** The patch on a lead's crm_data (existing or new): the record, the project when sure, interests in other projects, the name */
export function leadPatch(crm = {}, rec, { currentProjectId = '', nameConfirmed = false } = {}) {
  const c = { ...(crm || {}) }
  const prev = c.waIntel || {}
  c.waIntel = { ...rec, contactSync: prev.contactSync || null, nameHistory: prev.nameHistory || [] }
  const p = rec.project || {}
  if (p.status === 'auto' && p.id && c.projectId !== '__none') {
    const has = c.projectId || currentProjectId       // a project chosen by hand or from the ad's campaign is never replaced
    if (!has) { c.projectId = p.id; c.projectName = p.name; c.projectChat = { id: p.id, at: rec.at, from: 'wa-intel' } }
    else if (has !== p.id) {
      // the same person asks about another project: one more interest, the first one stays
      const ints = Array.isArray(c.interests) ? c.interests : []
      if (!ints.some(i => i.projectId === p.id)) c.interests = [...ints, { projectId: p.id, name: p.name, at: rec.at, from: 'wa-intel' }].slice(-10)
    }
  }
  if (p.propertyId && !c.propertyId) { c.propertyId = p.propertyId; c.propertyTitle = p.propertyTitle }
  if (rec.budget && !c.budget) c.budget = rec.budget
  if (rec.name?.status === 'auto' && rec.name.value && !nameConfirmed) {
    if (!c.originalName && rec.name.original) c.originalName = rec.name.original
    c.name = rec.name.value
  }
  return c
}

/**
 * The lead's name with its project ("לידור" + "זרובבל 15" → "לידור · זרובבל 15", the same form the board's "+ הוספת הפרויקט" writes).
 * Only with a known project and a real name (never a phone number, never the project alone); a name that already carries a project
 * keeps it unless `replace` (the office picked another project).
 */
export function nameWithProject(name, project, { replace = false } = {}) {
  const n = String(name || '').replace(/\s+/g, ' ').trim(), p = String(project || '').replace(/\s+/g, ' ').trim()
  if (!n || !p || /^[+\d\s()-]+$/.test(n) || n === p) return n
  if (n.includes(' · ') && !replace) return n
  const t = toggleProjectInName(n, p)
  return t.has ? n : t.next
}

/** The office's WhatsApp notice about a new lead (to the office line — the client gets nothing) */
export function noticeText({ lead, rec, origin = 'https://www.afikhanahal.co.il' }) {
  const p = rec.project || {}
  const proj = p.status === 'auto' ? p.name : p.status === 'suggested' ? `${p.name || p.propertyTitle} (לבדיקה)` : 'לא זוהה — לבדיקה'
  return [
    `ליד חדש מהוואטסאפ: ${lead.name || 'ללא שם'}`,
    `פרויקט: ${proj}`,
    rec.summary ? `מה כתבו: ${rec.summary}` : '',
    `עניין: ${rec.score}/100 · ${rec.label}`,
    rec.next ? `מומלץ: ${rec.next}` : '',
    `טלפון: ${lead.phone || ''}`,
    `${origin}/admin-panel/wa-leads?lead=${encodeURIComponent(lead.id)}`,
  ].filter(Boolean).join('\n')
}

/** The screen's counters from the list of records */
export function intelStats(items = [], now = Date.now()) {
  const day = 864e5
  const israelDay = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' })
  const today = israelDay(now)
  const out = { total: 0, today: 0, week: 0, review: 0, noProject: 0, projectSuggested: 0, hot: 0, nameUnverified: 0, ignored: 0, waiting: 0, byProject: {} }
  for (const it of items) {
    const r = it.rec || {}
    if (it.status === 'ignored') { out.ignored++; continue }
    if (it.status === 'review') out.review++
    if (!it.leadId) continue
    out.total++
    const t = Date.parse(it.firstAt || r.at || 0)
    if (israelDay(t) === today) out.today++
    if (now - t < 7 * day) out.week++
    if (!r.project?.id || r.project.status === 'none') out.noProject++
    if (r.project?.status === 'suggested') out.projectSuggested++
    if (r.band === 'hot') out.hot++
    if (r.name?.status !== 'auto' && r.name?.status !== 'verified') out.nameUnverified++
    if (it.waiting) out.waiting++
    const k = r.project?.status === 'auto' ? r.project.name : 'ללא שיוך'
    out.byProject[k] = (out.byProject[k] || 0) + 1
  }
  return out
}

// ── Reading a number again costs a paid Claude call (2026-12-08 — "don't eat our API credits") ─────────────────────────────
// Every incoming message used to re-read the whole conversation. Now: a first message is read at once (a new lead must not
// wait); after that a number is read again at most every READ_COOLDOWN_MS (messages that arrive meanwhile wait — the number is
// marked pending and the tick reads them together), at most READS_PER_DAY times a day, never for a number the office set aside,
// and never for a message with nothing to read ("תודה", "👍", "אוקי").
export const READ_COOLDOWN_MS = 20 * 60e3
export const READS_PER_DAY = 6
const TRIVIAL = /^(?:תודה(?: רבה)?|תודה לך|תודה לכם|ok|okay|אוקי+|אוקיי+|סבבה|מעולה|יופי|בסדר|בסדר גמור|כן|לא|אחלה|קיבלתי|מצוין|נהדר|שבת שלום|שבוע טוב|ערב טוב|בוקר טוב|לילה טוב|חג שמח|👍|🙏|❤️|😊|🙂)$/i
export function trivialMessage(m = {}) {
  if (m.type && !/text|extended/i.test(m.type)) return false                    // a voice note / photo / file is never trivial
  const t = String(m.body || '').trim().replace(/[\s!.,?…🙏👍❤️😊🙂🏼🏻]+$/u, '').trim()
  if (!t) return true
  if (TRIVIAL.test(t)) return true
  return !/[\p{L}\p{N}]/u.test(t)                                              // emoji / punctuation only
}
/**
 * Should this number be read by Claude now? → { run, why, pending }
 * item = the stored `wai:<number>` record, newIns = the incoming messages since it was last read, reason = hook | tick | office
 */
export function analysisDue(item = {}, newIns = [], { now = Date.now(), reason = 'hook', force = false } = {}) {
  if (force || reason === 'office') return { run: true, why: 'office' }
  if (!item || !item.analyzedAt) return { run: true, why: 'first' }
  if (item.status === 'ignored' && item.ignoredBy === 'office') return { run: false, why: 'set-aside' }
  if (newIns.length && newIns.every(trivialMessage)) return { run: false, why: 'nothing-to-read' }
  const day = new Date(now).toISOString().slice(0, 10)
  const reads = item.reads?.day === day ? Number(item.reads.n) || 0 : 0
  if (reads >= READS_PER_DAY) return { run: false, why: 'daily-limit', pending: true }
  const since = now - (Date.parse(item.analyzedAt) || 0)
  if (since < READ_COOLDOWN_MS) return { run: false, why: 'cooldown', pending: true }
  return { run: true, why: 'due' }
}
export const countRead = (item = {}, now = Date.now()) => {
  const day = new Date(now).toISOString().slice(0, 10)
  return { day, n: (item.reads?.day === day ? Number(item.reads.n) || 0 : 0) + 1 }
}
