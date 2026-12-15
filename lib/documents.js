// Documents & digital signatures (admin "מסמכים וחתימות"): the pure rules — the brokerage-order template (8 clauses with
// placeholders), fee arithmetic (percent / fixed / months of rent, VAT), document numbers, statuses, what the public signing
// page may see, the audit-trail hash chain, and every message (WhatsApp / email, client and office). Tested in
// lib/documents.test.mjs. The database, storage, sending and signing calls live in lib/documents-server.js; the PDF in
// lib/doc-pdf.js, the Word file in lib/doc-docx.js.

export const COMPANY = {
  name: 'אפיק הנחל יזום, שיווק, תיווך נדל"ן בע"מ',
  short: 'אפיק הנחל',
  idLabel: 'ח.פ.',
  id: '517082038',
  phone: '055-981-1814',
  email: 'afik.hanahal@gmail.com',
  site: 'https://www.afikhanahal.co.il',
}
export const SITE = 'https://www.afikhanahal.co.il'
export const DEFAULT_VAT = 18                      // % — editable in the module's settings (changes every few years)
export const DOC_TYPES = { brokerage: { id: 'brokerage', name: 'טופס הזמנת שירותי תיווך', en: 'Brokerage services order form' } }
export const DEAL_TYPES = { sale: 'מכר', rent: 'שכירות' }
export const CLIENT_ROLES = { buyer: 'קונה', renter: 'שוכר', seller: 'מוכר', landlord: 'משכיר', broker: 'מתווך' }   // broker = a colleague's office (shared deal)
export const FEE_MODES = { percent: 'אחוז ממחיר העסקה', land: 'אחוז מעלויות הקרקע', fixed: 'סכום בשקלים', months: 'חודשי שכירות' }
/** the modes that take a percent (of the deal price, or of the land costs — 2026-12-14, the office: a combination / land deal is
 *  paid on what the land cost, not on the price) */
export const PCT_MODES = ['percent', 'land']
export const SIGNER_ROLES = { client: 'הלקוח', spouse: 'בן/בת זוג', partner: 'שותף/ה', guarantor: 'ערב/ה', other: 'חותם נוסף' }
export const MAX_SIGNERS = 4
// Off by default (2026-11-25 — the office: "remove the follow-ups to whoever hasn't signed, we send them by hand"): nothing goes to a
// client by itself; "שליחת תזכורת עכשיו" in the document's drawer is the office's own send. The switch in the settings turns them back on.
export const DEFAULT_REMINDERS = { enabled: false, days: [2, 5], from: 9, to: 20 }   // reminders to a signer who hasn't signed: N days after the link went out, Israel hours
export const DEFAULT_NOTIFY_ON = { opened: true, partial: true, signed: true, expired: true, failed: true, reminder: false }
export const STATUSES = ['draft', 'sent', 'opened', 'signed', 'expired', 'cancelled', 'failed']
export const STATUS_HE = { draft: 'טיוטה', sent: 'ממתין לחתימה', opened: 'נפתח', signed: 'נחתם', expired: 'פג תוקף', cancelled: 'בוטל', failed: 'השליחה נכשלה' }
export const EVENT_HE = {
  created: 'המסמך נוצר', updated: 'המסמך עודכן', sent_whatsapp: 'נשלח בוואטסאפ', sent_email: 'נשלח באימייל', send_failed: 'השליחה נכשלה',
  opened: 'הלקוח פתח את המסמך', otp_sent: 'קוד אימות נשלח', otp_failed: 'קוד אימות שגוי', verified: 'החותם אומת', agent_signed: 'חתימת המתווך הוטבעה', signed: 'הלקוח חתם',
  copy_sent: 'עותק חתום נשלח ללקוח', office_notified: 'המשרד עודכן', cancelled: 'המסמך בוטל', expired: 'הקישור פג', resent: 'נשלח שוב',
  link_renewed: 'קישור חדש הופק', reopened: 'נפתח לתיקון (הקישור הקודם בוטל)', restored: 'העריכה בוטלה, הקישור הקודם פעיל שוב', downloaded: 'הורדה', reminder_sent: 'תזכורת נשלחה', signer_sent: 'הקישור נשלח לחותם הבא', partial_signed: 'חותם חתם (ממתינים לחותמים נוספים)',
  drive_synced: 'נשמר ב-Google Drive', drive_failed: 'השמירה ב-Google Drive נכשלה',
}
export const DEFAULT_EXPIRY_DAYS = 14
export const OTP_MINUTES = 10
export const OTP_MAX_TRIES = 5
export const TEMPLATE_VERSION = 1

// The eight clauses of the office's brokerage order — the base wording. The office pastes / edits the exact text of its master
// Word file in the admin's "תבניות" area (saved in app_settings.doc_templates); nothing here changes legal terms by itself.
// Placeholders in {curly braces} are filled from the document; a missing value prints as a blank line.
export const DEFAULT_CLAUSES = [
  { n: 1, title: 'הצדדים', text: 'אני/אנו הח"מ, {clientName}[[, ת.ז. {clientId}]][[, מרחוב {clientAddress}]], טלפון {clientPhone} (להלן: "הלקוח"), מזמין/ה בזאת מאת {company}, {companyIdLabel} {companyId} (להלן: "המתווך"), שירותי תיווך במקרקעין כמפורט בטופס זה.' },
  { n: 2, title: 'הנכס', text: 'הנכס נשוא ההזמנה: {propertyDesc}, בכתובת {propertyAddress}, {propertyCity} (להלן: "הנכס"). סוג העסקה המבוקשת: {dealType}. הלקוח פועל בעסקה כ{clientRole}.' },
  { n: 3, title: 'הצהרת הלקוח', text: 'הלקוח מצהיר כי המתווך הוא שהציג בפניו את הנכס ו/או את הצד השני לעסקה, וכי לא ידע על הנכס קודם לכן מגורם אחר, אלא אם צוין אחרת בכתב בטופס זה.' },
  { n: 4, title: 'בלעדיות', text: 'ככל שסוכם על בלעדיות, היא תחול לתקופה ובתנאים שייקבעו בנספח נפרד בהתאם לחוק המתווכים במקרקעין, התשנ"ו-1996 ותקנותיו. בהיעדר נספח כאמור, ההזמנה אינה בלעדית.' },
  { n: 5, title: 'הגורם היעיל', text: 'הלקוח מתחייב לשלם למתווך דמי תיווך אם המתווך היה הגורם היעיל שהביא להתקשרות הצדדים בהסכם מחייב ביחס לנכס, לרבות אם ההסכם נחתם לאחר תום תקופת ההזמנה, ובלבד שהמתווך הציג את הנכס ללקוח במהלכה.' },
  { n: 6, title: 'דמי התיווך', text: 'בגין שירותי התיווך ישלם הלקוח למתווך דמי תיווך של {feeBasis}[[, בסך {commission}]] לפני מע"מ.\nלסכום זה יתווסף מע"מ כדין בשיעור {vatRate}[[, בסך {vat}]].\n[[סך הכל לתשלום: {total} כולל מע"מ.]]\n[[מחיר העסקה לצורך החישוב: {price} לפני מע"מ.]]\n[[עלויות הקרקע לצורך החישוב: {landCost} לפני מע"מ.]] {terms}' },
  { n: 7, title: 'מועד התשלום', text: 'דמי התיווך ישולמו במועד חתימת הסכם מחייב בין הצדדים לעסקה (הסכם מכר, הסכם שכירות או זיכרון דברים), כנגד חשבונית מס כדין. איחור בתשלום יישא הפרשי הצמדה וריבית כדין.' },
  { n: 8, title: 'כללי', text: 'הלקוח מאשר כי קרא טופס זה, הבין את תוכנו וחתם עליו מרצונו החופשי. טופס זה נחתם בחתימה אלקטרונית באמצעות המערכת של המתווך, ותיעוד החתימה (מועד, אמצעי אימות ומזהה המסמך) נשמר כחלק בלתי נפרד ממנו. המתווך: {agentName}, מתווך/ת מורשה/ית, רישיון מס\' {agentLicense}, טלפון {agentPhone}.' },
]

/** Clause 6 when the client is a colleague broker (role "broker", 2026-11-09 — the office: "a broker doesn't pay us, he gets paid
 *  from the deal for what he sells; the change belongs in clause 6"): the same order form, only the fee clause turns around —
 *  the broker pays nothing and is paid by the office (= "המתווך" in clause 1) out of the deal. */
export const BROKER_FEE_CLAUSE = { n: 6, title: 'התשלום למתווך מהעסקה', text: 'הלקוח פועל בעסקה כמתווך ואינו משלם דמי תיווך. בגין חלקו בעסקה יהיה הלקוח זכאי לקבל מתוך העסקה תשלום של {feeBasis}[[, בסך {commission}]] לפני מע"מ, שישולם לו על ידי המתווך.\nלסכום זה יתווסף מע"מ כדין בשיעור {vatRate}[[, בסך {vat}]], כנגד חשבונית מס כדין שיוציא הלקוח.\n[[סך הכל לתשלום ללקוח: {total} כולל מע"מ.]]\n[[מחיר העסקה לצורך החישוב: {price} לפני מע"מ.]]\n[[עלויות הקרקע לצורך החישוב: {landCost} לפני מע"מ.]] {terms}' }
/** Clauses 5 and 7 for a broker (2026-11-09, the office approved): they used to say the client pays — now who earns and when */
export const BROKER_CLAUSE_5 = { n: 5, title: 'הגורם היעיל', text: 'הלקוח יהיה זכאי לתשלום לפי סעיף 6 רק אם היה גורם יעיל בעסקה ונחתם הסכם מחייב בין הצדדים לעסקה ביחס לנכס, לרבות אם ההסכם נחתם לאחר תום תקופת ההזמנה. לא נחתם הסכם מחייב, לא יהיה הלקוח זכאי לתשלום כלשהו.' }
export const BROKER_CLAUSE_7 = { n: 7, title: 'מועד התשלום', text: 'התשלום ללקוח ישולם בתוך 14 ימים מהיום שבו קיבל המתווך בפועל את התשלום בגין העסקה, כנגד חשבונית מס כדין שיוציא הלקוח.' }
const BROKER_SWAP = [
  { n: 5, title: /הגורם היעיל/, clause: BROKER_CLAUSE_5 },
  { n: 6, title: /דמי התיווך/, clause: BROKER_FEE_CLAUSE },
  { n: 7, title: /מועד התשלום/, clause: BROKER_CLAUSE_7 },
]
/** The clauses a document reads: for a broker, clauses 5, 6 and 7 (by number, else by their title) turn around — he is paid
 *  from the deal (6), only when he was an effective cause and a binding agreement was signed (5), within 14 days of the office
 *  being paid, against his tax invoice (7). Every other clause stays. */
export function clauseSet(data = {}, clauses = DEFAULT_CLAUSES) {
  const list = Array.isArray(clauses) && clauses.length ? clauses : DEFAULT_CLAUSES
  if (data?.client?.role !== 'broker') return list
  const out = list.slice()
  for (const sw of BROKER_SWAP) {
    let k = out.findIndex(c => Number(c?.n) === sw.n)
    if (k < 0) k = out.findIndex(c => sw.title.test(c?.title || ''))
    if (k >= 0) out[k] = { ...sw.clause, n: out[k].n || sw.n }
  }
  return out
}

export const PLACEHOLDERS = ['company', 'companyIdLabel', 'companyId', 'clientName', 'clientId', 'clientPhone', 'clientEmail', 'clientAddress', 'clientRole', 'propertyAddress', 'propertyCity', 'propertyDesc', 'propertyType', 'dealType', 'price', 'landCost', 'commissionPct', 'feeBasis', 'commission', 'vatRate', 'vat', 'total', 'agentName', 'agentLicense', 'agentPhone', 'date', 'terms']

const r2 = n => Math.round((Number(n) || 0) * 100) / 100
export const fmtMoney = (n, { sign = true } = {}) => {
  const v = r2(n)
  const s = v.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
  return sign ? `₪${s}` : s
}
export const fmtPct = p => `${String(r2(p)).replace(/\.0+$/, '')}%`
export const todayHe = (d = new Date()) => new Date(d).toLocaleDateString('he-IL', { timeZone: 'Asia/Jerusalem', day: '2-digit', month: '2-digit', year: 'numeric' })
// date + time as one left-to-right island (U+202A … U+202C), so "04.11.2026, 10:13" keeps its order inside Hebrew text
export const whenHe = d => `\u202A${new Date(d).toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}\u202C`
/** a short open / send time for lists: "היום 14:32", "אתמול 09:05", "08.11 · 14:32" (the year only when it isn't this one) */
export function shortWhenHe(d, now = Date.now()) {
  if (!d) return ''
  const parts = x => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(x)).map(q => [q.type, q.value]))
  const p = parts(d), n = parts(now), y = parts(Number(now) - 864e5 || Date.parse(now) - 864e5)
  const day = `${p.day}.${p.month}.${p.year}`, time = `${p.hour}:${p.minute}`
  if (day === `${n.day}.${n.month}.${n.year}`) return `היום ${time}`
  if (day === `${y.day}.${y.month}.${y.year}`) return `אתמול ${time}`
  return `‪${p.day}.${p.month}${p.year !== n.year ? '.' + p.year.slice(2) : ''} · ${time}‬`
}

/** Fee arithmetic. fees = { mode: percent | land | fixed | months, pct, fixed, months, price (ex VAT), landCost (ex VAT), vatRate }
 *  → every amount, rounded. `land` = a percent of the land costs (landCost), never of the price. */
export function computeFees(f = {}) {
  const mode = FEE_MODES[f.mode] ? f.mode : 'percent'
  const price = Math.max(0, r2(f.price))
  const vatRate = f.vatRate == null || f.vatRate === '' ? DEFAULT_VAT : Math.max(0, r2(f.vatRate))
  const pct = Math.max(0, r2(f.pct == null || f.pct === '' ? 2 : f.pct))
  const months = Math.max(0, r2(f.months == null || f.months === '' ? 1 : f.months))
  const fixed = Math.max(0, r2(f.fixed))
  const landCost = Math.max(0, r2(f.landCost))
  const commission = r2(mode === 'percent' ? price * pct / 100 : mode === 'land' ? landCost * pct / 100 : mode === 'months' ? price * months : fixed)
  const vat = r2(commission * vatRate / 100)
  const total = r2(commission + vat)
  const basis = mode === 'percent' ? `${fmtPct(pct)} ממחיר העסקה` : mode === 'land' ? `${fmtPct(pct)} מעלויות הקרקע` : mode === 'months' ? `${String(months).replace(/\.0+$/, '')} ${months === 1 ? 'חודש שכירות' : 'חודשי שכירות'}` : 'סכום קבוע'
  return { mode, price, pct, months, fixed, landCost, vatRate, commission, vat, total, basis }
}

/** The number of a new document: AH-<year>-<4 digits> (seq = how many the year already has) */
export function docNumber(seq, now = new Date()) {
  const y = new Date(now).toLocaleDateString('en-GB', { timeZone: 'Asia/Jerusalem', year: 'numeric' })
  return `AH-${y}-${String((Number(seq) || 0) + 1).padStart(4, '0')}`
}

/** Israeli ID number checksum (9 digits, Luhn-like); an empty value passes (the office may not ask for it) */
export function validIsraeliId(id) {
  const d = String(id || '').replace(/\D/g, '')
  if (!d) return true
  if (d.length < 5 || d.length > 9) return false
  const s = d.padStart(9, '0').split('').reduce((sum, ch, i) => { let v = Number(ch) * ((i % 2) + 1); if (v > 9) v -= 9; return sum + v }, 0)
  return s % 10 === 0
}
/**
 * The client's details the regulations require (תקנות המתווכים במקרקעין (פרטי הזמנה בכתב), תשנ"ז-1997): the ID number (with its
 * checksum) and the home address. The office never has to type them before sending (2026-11-04): the client gives them with
 * the signature — the signing page asks for whatever the document lacks and submitSignature refuses the client signer without
 * them. `fillAtSign: false` (an explicit choice) still asks for them before sending. A typed ID that fails the checksum is
 * always an error.
 * → { ok, missing: ['id' | 'address'], errors: [text], idValid: true | false | null }
 */
export function clientLegalIssues(client = {}, { fillAtSign = true } = {}) {
  const id = String(client?.idNumber || '').replace(/\D/g, ''), addr = String(client?.address || '').trim()
  const missing = [], errors = []
  if (!id) missing.push('id')
  if (addr.length < 4) missing.push('address')
  const idValid = id ? validIsraeliId(id) && id.length >= 8 : null
  if (id && !idValid) errors.push('מספר תעודת הזהות של הלקוח לא תקין — בדקו את הספרות (9 ספרות, כולל ספרת ביקורת)')
  if (!fillAtSign && missing.length) errors.push(`חסר ${missing.map(m => (m === 'id' ? 'מספר ת.ז.' : 'כתובת מגורים')).join(' ו')} של הלקוח — חובה לפי תקנות המתווכים. מלאו, או סמנו "הלקוח ישלים בזמן החתימה".`)
  return { ok: !errors.length, missing, errors, idValid }
}
/** 0501234567 → 050-123-4567 (any other shape as typed) */
export const fmtPhone = p => { const d = cleanPhone(p); return d.length === 10 ? `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : d.length === 9 ? `${d.slice(0, 2)}-${d.slice(2, 5)}-${d.slice(5)}` : String(p || '') }
export const cleanPhone = p => { const d = String(p || '').replace(/\D/g, ''); return d.startsWith('972') ? '0' + d.slice(3) : d }
export const validPhone = p => /^05\d{8}$/.test(cleanPhone(p))
export const validEmail = e => !e || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e).trim())
const str = (v, n = 200) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n)

/** The document's editable content, cleaned: { client, property, fees, agent, terms, logo, expiryDays } → { data, errors } */
export function cleanDocInput(b = {}, { requireProperty = true, requireFees = true, requireAgent = true } = {}) {
  const errors = []
  const c = b.client || {}
  const client = { firstName: str(c.firstName, 60), lastName: str(c.lastName, 60), name: str(c.name, 120) || [str(c.firstName, 60), str(c.lastName, 60)].filter(Boolean).join(' '), idNumber: String(c.idNumber || '').replace(/\D/g, '').slice(0, 9), phone: cleanPhone(c.phone), email: str(c.email, 120).toLowerCase(), address: str(c.address, 200), role: CLIENT_ROLES[c.role] ? c.role : 'buyer' }
  const p = b.property || {}
  const property = { address: str(p.address, 200), city: str(p.city, 80), desc: cleanLong(p.desc, LONG_LIMITS.desc), type: str(p.type, 60), id: str(p.id, 40), link: str(p.link, 300), notes: cleanLong(p.notes, LONG_LIMITS.notes), dealType: DEAL_TYPES[p.dealType] ? p.dealType : 'sale', ...(cleanUnits(p.units).length ? { units: cleanUnits(p.units) } : {}), ...(str(p.unitsTitle, 80) ? { unitsTitle: str(p.unitsTitle, 80) } : {}) }
  const fees = computeFees({ ...(b.fees || {}), price: b.fees?.price })
  const a = b.agent || {}
  const agent = { name: str(a.name, 80), license: str(a.license, 40), phone: cleanPhone(a.phone), email: str(a.email, 120).toLowerCase(), ...(AGENT_ID.test(String(a.id || '')) ? { id: String(a.id) } : {}) }
  const l = b.logo || {}
  const logo = { show: l.show !== false, url: /^https:\/\//.test(String(l.url || '')) ? String(l.url).slice(0, 400) : '', size: ['s', 'm', 'l'].includes(l.size) ? l.size : 'm', align: ['right', 'center', 'left'].includes(l.align) ? l.align : 'right' }
  const terms = cleanLong(b.terms, LONG_LIMITS.terms)
  const note = cleanNote(b.note)
  const annexes = cleanAnnexes(b.annexes)
  const expiryDays = Math.min(90, Math.max(1, Number(b.expiryDays) || DEFAULT_EXPIRY_DAYS))
  const title = str(b.title, 120)
  // the template's own fields (key → the typed value) and the project the document belongs to
  const fields = {}
  for (const [k, v] of Object.entries(b.fields && typeof b.fields === 'object' && !Array.isArray(b.fields) ? b.fields : {})) if (/^[A-Z][A-Z0-9_]{1,40}$/.test(k)) fields[k] = typeof v === 'boolean' ? v : str(v, 300)
  const projectName = str(b.projectName, 80)
  // more signers, in order after the client (a spouse, a partner, a guarantor): each gets the link once the one before signed
  const signers = (Array.isArray(b.signers) ? b.signers : []).slice(0, MAX_SIGNERS - 1)
    .map(x => ({ name: str(x?.name, 120), idNumber: String(x?.idNumber || '').replace(/\D/g, '').slice(0, 9), phone: cleanPhone(x?.phone), email: str(x?.email, 120).toLowerCase(), role: SIGNER_ROLES[x?.role] && x.role !== 'client' ? x.role : 'other' }))
    .filter(x => x.name || x.phone || x.email)
  signers.forEach((x, i) => {
    if (!x.name) errors.push(`שם החותם הנוסף ${i + 1} חסר`)
    if (!x.phone && !x.email) errors.push(`לחותם הנוסף ${x.name || i + 1} צריך טלפון או אימייל`)
    if (x.phone && !validPhone(x.phone)) errors.push(`מספר הטלפון של ${x.name || 'החותם הנוסף'} לא תקין`)
    if (!validEmail(x.email)) errors.push(`כתובת האימייל של ${x.name || 'החותם הנוסף'} לא תקינה`)
    if (x.idNumber && !validIsraeliId(x.idNumber)) errors.push(`מספר תעודת הזהות של ${x.name || 'החותם הנוסף'} לא תקין`)
  })
  if (!client.name) errors.push('שם הלקוח חסר')
  if (!client.phone && !client.email) errors.push('צריך טלפון או אימייל של הלקוח')
  if (client.phone && !validPhone(client.phone)) errors.push('מספר הטלפון של הלקוח לא תקין')
  if (!validEmail(client.email)) errors.push('כתובת האימייל של הלקוח לא תקינה')
  if (client.idNumber && !validIsraeliId(client.idNumber)) errors.push('מספר תעודת הזהות לא תקין')
  if (requireProperty && !property.address) errors.push('כתובת הנכס חסרה')
  if (requireFees) {
    // the deal price is never required (2026-11-30): without it a percent / months reads as the basis + VAT, with no amounts
    if (PCT_MODES.includes(fees.mode) && (fees.pct <= 0 || fees.pct > 15)) errors.push('אחוז דמי התיווך צריך להיות בין 0.1 ל-15')
    if (fees.mode === 'fixed' && !(fees.fixed > 0)) errors.push('סכום דמי התיווך חסר')
    if (fees.mode === 'months' && !(fees.months > 0)) errors.push('מספר חודשי השכירות חסר')
  }
  if (requireAgent && !agent.name) errors.push('שם הסוכן חסר')
  return { data: { client, property, fees, agent, logo, terms, note, ...(annexes.length ? { annexes } : {}), expiryDays, title, fields, projectName, signers }, errors }
}

/** Long texts keep their lines (2026-12-14 — the office: "more lines and more room in the description and the notes: a breakdown of
 *  the units with their prices, the timetable's notes"). They used to be squeezed into one line and cut at 400 characters. */
export const LONG_LIMITS = { desc: { chars: 4000, lines: 80 }, notes: { chars: 3000, lines: 60 }, terms: { chars: 3000, lines: 60 }, note: { chars: 3000, lines: 60 } }
export function cleanLong(v, { chars = 3000, lines = 60 } = {}) {
  return String(v ?? '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\r\n?/g, '\n').split('\n')
    .map(l => l.replace(/[ \t]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim().split('\n').slice(0, lines).join('\n').slice(0, chars)
}
/** "הערה לתנאי העסקה": the office's own words about this deal, shown in a box right after the fee table on every copy (the PDF,
 *  the Word file, the signing page) — line breaks kept, at most 3000 characters, 60 lines */
export const cleanNote = v => cleanLong(v, LONG_LIMITS.note)

// ── Appendices (2026-12-15 — the office: "let me attach appendices to a document; a file I upload counts as an appendix") ──────
// A file the office uploads (PDF / JPG / PNG) lives in the private `documents` bucket under annex/<random>/<name>; the document keeps
// { id, title, path, name, type, size }. Every PDF of the document (the one sent, the signed one) carries the appendices after the
// signatures — a PDF's own pages, each stamped "נספח א' · <title>", a photo on a page of its own — so the hashes and the signature cover
// them; the list ("נספחים") sits before the signatures in the PDF, the Word file and the sheet / signing page.
export const ANNEX_MAX = 10
export const ANNEX_MAX_BYTES = 15 * 1024 * 1024
export const ANNEX_TOTAL_BYTES = 30 * 1024 * 1024
export const ANNEX_TYPES = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' }
export const ANNEX_PATH = /^annex\/[a-z0-9]{8,40}\/[^/\\]{1,140}$/
const ANNEX_LETTERS = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט', 'י', 'יא', 'יב']
/** 0 → "א'", 10 → "יא'" */
export const annexLetter = i => `${ANNEX_LETTERS[i] || String(i + 1)}'`
/** "נספח א' – תוכנית הדירה" */
export const annexLabel = (a, i) => `נספח ${annexLetter(i)}${a?.title ? ` – ${a.title}` : ''}`
/** the file's name without its extension and upload noise, as a first title */
export const annexTitleFrom = name => String(name || '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_]+/g, ' ').replace(/^\d{10,}-[a-z0-9]{3,}-/i, '').replace(/\s+/g, ' ').trim().slice(0, 120)
/** what the office may attach: a PDF or a photo, ≤ 15 MB; '' = fine, else the reason in words */
export function annexProblem(f = {}) {
  const type = String(f.type || '').toLowerCase(), name = String(f.name || '')
  const t = ANNEX_TYPES[type] || (/\.pdf$/i.test(name) ? 'pdf' : /\.jpe?g$/i.test(name) ? 'jpg' : /\.png$/i.test(name) ? 'png' : '')
  if (!t) return /\.(docx?|xlsx?|pptx?)$/i.test(name) ? 'קובץ Word / Excel / PowerPoint צריך לשמור קודם כ-PDF (קובץ ← שמירה בשם ← PDF)' : /\.(heic|heif)$/i.test(name) ? 'תמונת HEIC של אייפון לא נתמכת — שלחו אותה כ-JPG' : 'אפשר לצרף כנספח קובץ PDF או תמונה (JPG / PNG)'
  if (Number(f.size) > ANNEX_MAX_BYTES) return `הקובץ גדול מ-${ANNEX_MAX_BYTES / 1048576} MB — כווצו אותו או פצלו לשני נספחים`
  return ''
}
/** the appendices kept on a document: only files in our annex/ folder, ≤ ANNEX_MAX, a title for each */
export function cleanAnnexes(list) {
  const out = [], seen = new Set()
  for (const a of Array.isArray(list) ? list : []) {
    const path = String(a?.path || '')
    if (!ANNEX_PATH.test(path) || seen.has(path)) continue
    seen.add(path)
    const name = str(a.name, 140) || path.split('/').pop()
    const type = ANNEX_TYPES[a.type] ? a.type : /\.pdf$/i.test(name) ? 'application/pdf' : /\.png$/i.test(name) ? 'image/png' : 'image/jpeg'
    out.push({ id: /^[a-z0-9_-]{4,40}$/i.test(String(a.id || '')) ? String(a.id) : path.split('/')[1], title: str(a.title, 120) || annexTitleFrom(name) || 'נספח', path, name, type, size: Math.max(0, Math.round(Number(a.size) || 0)) })
    if (out.length >= ANNEX_MAX) break
  }
  return out
}
/** "נספחים" as the document lists them: one line per appendix + the sentence that makes them part of it */
export const annexLines = list => cleanAnnexes(list).map((a, i) => annexLabel(a, i))
export const ANNEX_PART = 'הנספחים המצורפים למסמך זה מהווים חלק בלתי נפרד ממנו.'

// ── Duplicating a document (2026-12-15 — the office: "let me duplicate an existing document; then I change the broker's or the
// seller's name and other details, and the notes and the description stay part of it") ─────────────────────────────────────────
/** a document → the wizard's form for a NEW document with the same content: the property (description, units, notes), the fee,
 *  the terms, the deal note, the appendices, the template, the project, the agent, the other signers and the template's own fields.
 *  Never carried over: the number, the status, the link, the signatures, the send log, the signing state, Drive, revisions and the
 *  lead link (the new client may be someone else — the server links the lead by phone / email when the copy is created). */
export function duplicateInput(doc) {
  const d = doc?.data || {}, f = d.fees || {}, c = d.client || {}
  const copy = o => (o && typeof o === 'object' ? JSON.parse(JSON.stringify(o)) : o)
  const num = v => (v == null || v === '' || Number.isNaN(Number(v)) ? '' : Number(v))
  return {
    templateId: doc?.template_id || 'brokerage',
    projectId: doc?.project_id || '',
    projectName: doc?.project_name || d.projectName || '',
    client: { name: c.name || '', firstName: c.firstName || '', lastName: c.lastName || '', idNumber: c.idNumber || '', phone: c.phone || '', email: c.email || '', address: c.address || '', role: c.role || 'buyer' },
    property: { ...copy(d.property || {}), price: f.price > 0 ? String(f.price) : (d.property?.price || '') },
    fees: { mode: FEE_MODES[f.mode] ? f.mode : 'percent', pct: num(f.pct) === '' ? 2 : num(f.pct), months: num(f.months) === '' ? 1 : num(f.months), fixed: f.fixed > 0 ? f.fixed : '', landCost: f.landCost > 0 ? f.landCost : '', ...(num(f.vatRate) !== '' ? { vatRate: num(f.vatRate) } : {}) },
    agent: copy(d.agent || {}),
    logo: copy(d.logo || {}),
    terms: d.terms || '', note: d.note || '',
    annexes: cleanAnnexes(d.annexes),
    expiryDays: d.expiryDays || DEFAULT_EXPIRY_DAYS,
    title: d.title || '',
    fields: copy(d.fields || {}),
    signers: (Array.isArray(d.signers) ? d.signers : []).map(x => ({ name: x.name || '', idNumber: x.idNumber || '', phone: x.phone || '', email: x.email || '', role: x.role || 'other' })),
    copiedFrom: doc?.number || '',
  }
}

/** A long text as lines to draw: a line that starts with "-", "•", "*" or "–" is a list item (drawn with a bullet and an indent),
 *  "1." / "1)" keeps its number, an empty line is a gap. → [{ kind: 'li' | 'num' | 'p' | 'gap', text, mark }] */
export function textLines(v) {
  return String(v ?? '').split('\n').map(l => {
    const t = l.trim()
    if (!t) return { kind: 'gap', text: '' }
    const b = t.match(/^[-•*–·]\s*(.+)$/)
    if (b) return { kind: 'li', text: b[1], mark: '•' }
    const n = t.match(/^(\d{1,3})[.)]\s+(.+)$/)
    if (n) return { kind: 'num', text: n[2], mark: `${n[1]}.` }
    return { kind: 'p', text: t }
  })
}
/** The description inside a clause sentence ("הנכס נשוא ההזמנה: …"): a long one (a breakdown, a list) is cut to its first line and
 *  points at the property details, so the whole list isn't pasted into the clause */
export function clauseDesc(v) {
  const t = String(v ?? '').trim(); if (!t) return ''
  if (!isLongValue(t)) return t
  let first = t.split('\n').map(l => l.trim()).find(Boolean) || ''
  first = first.replace(/^[-•*–·]\s*/, '').replace(/[.:;,]+$/, '')
  if (first.length > 120) first = first.slice(0, 120).replace(/\s+\S*$/, '') + '…'
  return `${first} (כמפורט בפרטי הנכס)`
}
/** A value too long for its row (several lines or more than ~140 characters) is drawn under its label, the full width of the page */
export const isLongValue = v => /\n/.test(String(v || '')) || String(v || '').length > 140

/** "פירוט הנכסים והמחירים": the units of a project with their prices, a table in the document. Each row:
 *  { name, type, rooms, floor, dir, area, price } — strings, the price a number (₪). ≤ 60 rows; empty rows dropped. */
export const UNIT_COLS = [
  { k: 'name', he: 'נכס / יחידה', w: 1.5 },
  { k: 'type', he: 'סוג', w: 1.2 },
  { k: 'rooms', he: 'חדרים', w: 0.8 },
  { k: 'floor', he: 'קומה', w: 0.8 },
  { k: 'dir', he: 'כיוון', w: 1.4 },
  { k: 'area', he: 'שטח (מ"ר)', w: 1 },
  { k: 'price', he: 'מחיר', w: 1.3 },
]
export const UNITS_TITLE = 'פירוט הנכסים והמחירים'
const unitPrice = v => { const n = Number(String(v ?? '').replace(/[^\d.]/g, '')); return Number.isFinite(n) && n > 0 ? Math.round(n) : '' }
export function cleanUnits(list) {
  return (Array.isArray(list) ? list : []).slice(0, 60).map(u => {
    const o = {}
    for (const c of UNIT_COLS) o[c.k] = c.k === 'price' ? unitPrice(u?.price) : str(u?.[c.k], c.k === 'dir' ? 60 : 50)
    return o
  }).filter(u => UNIT_COLS.some(c => u[c.k] !== '' && u[c.k] != null))
}
/** The table as drawn: only the columns that have a value in some row, the price as ₪ → { head: [{ k, he, w }], rows: [[text]] } */
export function unitsTable(list) {
  const units = cleanUnits(list)
  const cols = UNIT_COLS.filter(c => units.some(u => u[c.k] !== '' && u[c.k] != null))
  return { head: cols, rows: units.map(u => cols.map(c => (c.k === 'price' ? (u.price ? fmtMoney(u.price) : '') : String(u[c.k] || '')))) }
}
/** Rows pasted from Excel / Google Sheets (tab-separated; a comma or "|" works too). A first row that reads like a header
 *  ("נכס", "סוג", "חדרים", "מחיר"…) is matched to the columns by name; otherwise the columns go in UNIT_COLS order. */
export function parseUnitsPaste(text) {
  const lines = String(text || '').replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean)
  if (!lines.length) return []
  const sep = lines.some(l => l.includes('\t')) ? '\t' : lines.some(l => l.includes('|')) ? '|' : ','
  const split = l => l.split(sep).map(x => x.trim())
  const HEAD = { name: /נכס|יחידה|בניין|דירה מס|unit|name/i, type: /סוג|type/i, rooms: /חדר|rooms?/i, floor: /קומה|floor/i, dir: /כיוון|direction/i, area: /שטח|מ"ר|מ״ר|area|sqm/i, price: /מחיר|price|₪/i }
  let order = UNIT_COLS.map(c => c.k), rows = lines
  const first = split(lines[0])
  const named = first.map(h => (/\d{3,}/.test(h) ? null : Object.keys(HEAD).find(k => HEAD[k].test(h)) || null))
  if (named.filter(Boolean).length >= 2) { order = named; rows = lines.slice(1) }
  return cleanUnits(rows.map(l => { const v = split(l), o = {}; order.forEach((k, i) => { if (k && v[i] != null && o[k] == null) o[k] = v[i] }); return o }))
}
/** The fee row of the table: the deal price only when there is one (a sum in shekels needs none) */
export const feeRows = (f, data = null) => { const b = data?.client?.role === 'broker', land = f?.mode === 'land'; if (!amountKnown(f)) return [['בסיס החישוב', f.basis], [b ? 'התשלום ללקוח (מתווך)' : 'דמי תיווך', land ? 'לפי עלויות הקרקע בפועל' : 'לפי מחיר העסקה בפועל'], ['מע"מ', `${fmtPct(f.vatRate)} בתוספת לסכום`]]; return [['בסיס החישוב', f.basis], ...(land ? [['עלויות הקרקע לפני מע"מ', fmtMoney(f.landCost)]] : f.price > 0 ? [['מחיר העסקה לפני מע"מ', fmtMoney(f.price)]] : []), [b ? 'התשלום ללקוח (מתווך) לפני מע"מ' : 'דמי תיווך לפני מע"מ', fmtMoney(f.commission)], [`מע"מ ${fmtPct(f.vatRate)}`, fmtMoney(f.vat)], [b ? 'סה"כ לתשלום ללקוח כולל מע"מ' : 'סה"כ לתשלום כולל מע"מ', fmtMoney(f.total)]] }
/** Are the fee's amounts known? A sum in shekels always is; a percent / months of rent only with the deal price (2026-11-30 — the
 *  office sends documents before the price is known: the clause then says the percent + VAT, with no amounts and no ₪0). */
export const amountKnown = f => (f?.mode === 'fixed' ? f.fixed > 0 : f?.mode === 'land' ? f.landCost > 0 : f?.price > 0)
/** The fee in one line: "2% ממחיר העסקה · ₪50,000 + מע"מ = ₪59,000", or without a price "2% ממחיר העסקה + מע"מ (הסכום לפי מחיר העסקה)" */
export const feeSummary = f => amountKnown(f) ? `${f.basis} · ${fmtMoney(f.commission)} + מע"מ = ${fmtMoney(f.total)}` : `${f.basis} + מע"מ (הסכום לפי ${f.mode === 'land' ? 'עלויות הקרקע' : 'מחיר העסקה'})`
/** A sum in shekels as a share of the price ("≈ 1.75%"), '' without a price */
export const feeShare = f => (f.mode === 'fixed' && f.price > 0 && f.commission > 0 ? `${fmtPct(Math.round(f.commission / f.price * 10000) / 100)} ממחיר העסקה` : '')

/** The values the placeholders stand for, from a document's data (missing → a blank line) */
export function placeholderValues(data = {}, { date = new Date() } = {}) {
  const f = computeFees(data.fees || {})
  const c = data.client || {}, p = data.property || {}, a = data.agent || {}
  const v = {
    company: COMPANY.name, companyIdLabel: COMPANY.idLabel, companyId: COMPANY.id,
    clientName: c.name, clientId: c.idNumber, clientPhone: fmtPhone(c.phone), clientEmail: c.email, clientAddress: c.address, clientRole: CLIENT_ROLES[c.role] || '',
    propertyAddress: p.address, propertyCity: p.city, propertyDesc: clauseDesc(p.desc) || p.type || 'הנכס', propertyType: p.type, dealType: DEAL_TYPES[p.dealType] || '',
    price: f.price > 0 && f.mode !== 'land' ? fmtMoney(f.price) : '', landCost: f.mode === 'land' && f.landCost > 0 ? fmtMoney(f.landCost) : '', commissionPct: PCT_MODES.includes(f.mode) ? fmtPct(f.pct) : f.basis, feeBasis: f.basis, ...(amountKnown(f) ? { commission: fmtMoney(f.commission), vat: fmtMoney(f.vat), total: fmtMoney(f.total) } : { commission: '', vat: '', total: '' }), vatRate: fmtPct(f.vatRate),
    agentName: a.name, agentLicense: a.license, agentPhone: fmtPhone(a.phone), date: todayHe(date), terms: data.terms || '',
  }
  return v
}
const BLANK = '________'
/** {key} → its value (a blank line when unknown); a [[ … ]] part is kept only when every placeholder in it is known, so a
 *  clause reads whole without the value instead of "ת.ז. ________" (the client fills the ID / address when signing) */
export function fillText(text, values) {
  const val = k => (k in values ? String(values[k] ?? '').trim() : null)
  let s = String(text || '').replace(/\[\[([\s\S]*?)\]\]/g, (m, inner) => { const keys = [...inner.matchAll(/\{(\w+)\}/g)].map(x => x[1]); return keys.length && keys.every(k => val(k)) ? inner : '' })
  s = s.replace(/\{(\w+)\}/g, (m, k) => (k in values ? (val(k) || (k === 'terms' ? '' : BLANK)) : m))
  return s.replace(/\s+\./g, '.').replace(/\s+,/g, ',').replace(/[ \t]{2,}/g, ' ').replace(/\n[ \t]*(?=\n)/g, '').trim()
}
/** a clause the office wrote without the brackets still reads whole: ", ת.ז. {clientId}" / ", מרחוב {clientAddress}" become optional */
export function optionalParts(text) {
  let s = String(text || '')
  if (!/\[\[[^\]]*\{clientId\}/.test(s)) s = s.replace(/,\s*ת\.?ז\.?\s*\{clientId\}/g, '[[, ת.ז. {clientId}]]')
  if (!/\[\[[^\]]*\{commission\}/.test(s)) s = s.replace(/,\s*בסך\s+\{commission\}/g, '[[, בסך {commission}]]')
  if (!/\[\[[^\]]*\{vat\}/.test(s)) s = s.replace(/,\s*בסך\s+\{vat\}/g, '[[, בסך {vat}]]')
  if (!/\[\[[^\]]*\{total\}/.test(s)) s = s.replace(/^([^\n\[]*\{total\}[^\n\]]*)$/gm, '[[$1]]')
  if (!/\[\[[^\]]*\{clientAddress\}/.test(s)) s = s.replace(/,\s*(?:מרחוב|מכתובת|כתובת)\s+\{clientAddress\}/g, '[[, מרחוב {clientAddress}]]')
  return s
}
/** The clauses as they read for a document: [{ n, title, text }] */
export function renderClauses(data = {}, clauses = DEFAULT_CLAUSES, opts = {}) {
  const v = placeholderValues(data, opts)
  return clauseSet(data, clauses).map((c, i) => ({ n: c.n || i + 1, title: str(c.title, 80), text: fillText(optionalParts(c.text), v) }))
}
/** A template's clauses, cleaned (the admin's "תבניות" editor saves them) */
export function cleanClauses(list) {
  const out = (Array.isArray(list) ? list : []).map((c, i) => ({ n: i + 1, title: str(c?.title, 80), text: String(c?.text || '').replace(/\r/g, '').trim().slice(0, 3000) })).filter(c => c.text)
  return out.length ? out.slice(0, 20) : DEFAULT_CLAUSES.map(c => ({ ...c }))
}

export const isExpired = (doc, now = Date.now()) => !!doc?.expires_at && Date.parse(doc.expires_at) < now
export const canEdit = doc => ['draft', 'failed'].includes(doc?.status)
/** A sent document nobody signed yet can be opened again for a correction (→ a draft, the old link dies, the next send is
 *  "a corrected version"); once a signer signed, the signatures belong to that text — cancel and make a new one instead. */
export function canRevise(doc) {
  if (!['sent', 'opened', 'expired', 'failed'].includes(doc?.status)) return false
  return !(doc.data?.signing?.list || []).some(x => x.status === 'signed')
}
/** The data a reopened document keeps: everything typed, a new revision number, no signing state (a fresh link at the next send) */
export function reopenData(data = {}, at = new Date().toISOString()) {
  const { signing, ...rest } = data || {}
  const drive = rest.drive ? { ...rest.drive, files: { ...(rest.drive.files || {}) } } : null
  if (drive) { delete drive.files.original; drive.want = (drive.want || []).filter(k => k !== 'original') }
  return { ...rest, ...(drive ? { drive } : {}), revision: (Number(rest.revision) || 0) + 1, revisedAt: at }
}
/** The state a reopened document can go back to (2026-11-30 — a document was opened for a correction two minutes after it was
 *  sent, nothing was changed and nothing sent again, and the client's link stayed dead): the row's status, link hash and data
 *  before the reopen, kept on the draft until the corrected version goes out. */
export function reopenSnapshot(doc, at = new Date().toISOString()) {
  const { reopened, retired, ...data } = doc?.data || {}
  return { at, status: doc?.status || 'sent', token_hash: doc?.token_hash || null, data }
}
/** Can this draft go back to the version the client already has? Only a reopened draft that wasn't sent again, with a link that
 *  hasn't expired since. */
export function canRestore(doc, now = Date.now()) {
  const snap = doc?.data?.reopened
  if (!doc || doc.status !== 'draft' || !snap?.token_hash || !snap.data) return false
  return !(doc.expires_at && Date.parse(doc.expires_at) <= now)
}
/** The data of the restored row: the snapshot, the old link taken off the retired list, the newer retired links kept */
export function restoredData(doc) {
  const snap = doc.data.reopened
  const retired = (Array.isArray(doc.data.retired) ? doc.data.retired : []).filter(h => h !== snap.token_hash)
  return { ...snap.data, ...(retired.length ? { retired } : {}) }
}
export const canSend = doc => ['draft', 'sent', 'opened', 'failed', 'expired'].includes(doc?.status)
export const canCancel = doc => ['draft', 'sent', 'opened', 'failed', 'expired'].includes(doc?.status)
export function canSign(doc, now = Date.now()) {
  if (!doc) return { ok: false, why: 'המסמך לא נמצא' }
  if (doc.status === 'signed') return { ok: false, why: 'המסמך כבר נחתם', signed: true }
  if (doc.status === 'cancelled') return { ok: false, why: 'המסמך בוטל על ידי המשרד' }
  if (!['sent', 'opened'].includes(doc.status)) return { ok: false, why: 'המסמך עדיין לא נשלח לחתימה' }
  if (isExpired(doc, now)) return { ok: false, why: 'תוקף הקישור פג. אפשר לבקש מהמשרד קישור חדש.', expired: true }
  return { ok: true }
}

export const signUrl = token => `${SITE}/s/${token}`
/** the code in a signing address: /s/<code> (short, lowercase) or the older /sign/<token> */
export function signTokenFromPath(path = '') {
  const m = /^\/(?:s|sign)\/([A-Za-z0-9_-]{8,64})\/?$/.exec(String(path))
  if (!m) return ''
  return m[1].length <= 16 ? m[1].toLowerCase() : m[1]
}
// the hashes (node's crypto) live in lib/documents-hash.js, so this file also runs in the browser (the wizard's preview)

/** What the public signing page may see: the client's own details in full (it is their document), the OTP destinations masked,
 *  no hashes, no OTP, no internal ids. `template` (lib/doc-templates.js) gives the blocks and the sections; without one the
 *  document is the brokerage order with `clauses`. */
export function publicView(doc, clauses, template = null) {
  const d = doc.data || {}
  const tp = template || null
  const cur = currentSigner(doc)   // the OTP goes to whoever signs now (the client, or the next signer)
  return {
    blocks: tp ? renderTemplateBlocks(tp, doc) : renderClauses(d, clauses, { date: doc.created_at ? new Date(doc.created_at) : new Date() }).map(c => ({ t: 'clause', n: c.n, title: c.title, text: c.text })),
    sections: tp ? tp.sections : { parties: true, property: true, fees: true, signatures: true },
    project: doc.project_name || d.projectName || '',
    number: doc.number, status: doc.status, title: d.title || DOC_TYPES.brokerage.name, created_at: doc.created_at, sent_at: doc.sent_at, signed_at: doc.signed_at, expires_at: doc.expires_at,
    client: { name: d.client?.name || '', phone: d.client?.phone || '', email: d.client?.email || '', phoneMasked: maskPhone(cur?.phone), emailMasked: maskEmail(cur?.email), idNumber: d.client?.idNumber || '', role: d.client?.role, address: d.client?.address || '' },
    property: d.property || {}, fees: computeFees(d.fees || {}), agent: { name: d.agent?.name || '', license: d.agent?.license || '', phone: d.agent?.phone || '' }, logo: d.logo || {}, terms: d.terms || '', note: cleanNote(d.note),
    annexes: cleanAnnexes(d.annexes).map((a, i) => ({ i, title: a.title, label: annexLabel(a, i), type: a.type, size: a.size })),
    clauses: renderClauses(d, clauses, { date: doc.created_at ? new Date(doc.created_at) : new Date() }),
    channels: { whatsapp: !!cur?.phone, email: !!cur?.email },
    signature: doc.signature ? { name: doc.signature.name, at: doc.signature.at } : null,
    agentSigned: d.agentSignature?.at ? { name: d.agentSignature.name, at: d.agentSignature.at } : null,
    signer: signerInfo(doc),
  }
}
/** who signs now and where the document stands: { index, total, name, role, list: [{ name, role, status, signed_at }] } */
export function signerInfo(doc) {
  const sg = doc?.data?.signing
  const list = sg?.list?.length ? sg.list : signerList(doc?.data || {}).map(s => ({ ...s, status: doc?.status === 'signed' ? 'signed' : 'waiting' }))
  const cur = sg?.list?.length ? Math.min(sg.current ?? 0, list.length - 1) : 0
  return { index: cur, total: list.length, name: list[cur]?.name || '', role: list[cur]?.role || 'client', list: list.map(s => ({ name: s.name, role: s.role, status: s.status, signed_at: s.signed_at || s.signature?.at || null })) }
}
// the template renderer lives in lib/doc-templates.js (imported lazily below to keep this module's imports one-way)
let _tpl = null
export function setTemplateRenderer(fn) { _tpl = fn }
function renderTemplateBlocks(tp, doc) { return _tpl ? _tpl(tp, doc) : [] }
export const maskPhone = p => { const d = cleanPhone(p); return d ? `${d.slice(0, 3)}-***-*${d.slice(-3)}` : '' }
export const maskEmail = e => { const s = String(e || ''); const i = s.indexOf('@'); return i > 0 ? `${s.slice(0, Math.min(2, i))}***${s.slice(i)}` : '' }

/** The compact entry kept on the lead (crm_data.documents[]) */
export function leadDocEntry(doc) {
  const d = doc.data || {}, f = computeFees(d.fees || {})
  return { id: doc.id, number: doc.number, type: doc.type || 'brokerage', title: d.title || DOC_TYPES.brokerage.name, status: doc.status, signers: signerProgressText(doc) || undefined, drive: doc.data?.drive?.status === 'synced' ? true : undefined, project: doc.project_name || d.projectName || '', property: [d.property?.address, d.property?.city].filter(Boolean).join(', '), pct: PCT_MODES.includes(f.mode) ? f.pct : null, basis: f.basis, total: f.total, created_at: doc.created_at, sent_at: doc.sent_at || null, signed_at: doc.signed_at || null, expires_at: doc.expires_at || null, signed: !!doc.signed_path }
}
/** "1/2" for a document with several signers (empty for one) */
export function signerProgressText(doc) { const p = signerProgress(doc); return p.total > 1 ? `${p.done}/${p.total}` : '' }
export function mergeLeadDocs(list, entry) {
  const arr = Array.isArray(list) ? list.filter(x => x && x.id !== entry.id) : []
  return [entry, ...arr].slice(0, 100)
}

// ── Messages ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
const firstName = n => String(n || '').trim().split(/\s+/)[0] || ''
const propLine = d => [d.property?.address, d.property?.city].filter(Boolean).join(', ')
const docTitle = d => d.title || DOC_TYPES.brokerage.name
/** the words of a document's deal for a message: "הנכס ברחוב …" / "הדירה …" */
const propRef = d => (propLine(d) ? `הנכס ב${propLine(d)}` : 'הנכס')

/**
 * The wordings the office sends with the signing link — half friendly, half formal, written by the office in the plural
 * ("אנחנו", "אתכם"), to the client's first name only, never with the document's number. `body` is the message's own lines
 * with placeholders ({first} the first name · {prop} "הנכס ב<address>" · {address} the address alone · {title} the document's
 * name · {expires} the link's last day); the frame (greeting, the link line, validity, the sign-off) is shared by
 * `signMessageLines`. The office edits any of them and adds its own in the templates area (`settings.signMessages`, merged by
 * `signMessageList`); `suggestSignMessage()` picks the fitting one for a document.
 */
export const WORDING_GROUPS = { short: 'קצר ואישי אחרי שיחה', buy: 'קונים', rent: 'שוכרים ומשכירים', sell: 'מוכרים', general: 'כללי' }
export const WORDING_VARS = { first: 'השם הפרטי', prop: 'הנכס ב<כתובת>', address: 'הכתובת', title: 'שם המסמך', expires: 'תוקף הקישור' }
export const SIGN_MESSAGES = [
  // ── short and personal, right after a call (the frame adds only the greeting and the link)
  { id: 'call_short', group: 'short', title: 'כמו שדיברנו עכשיו', hint: 'שורה אחת, מיד אחרי השיחה',
    body: 'כמו שדיברנו עכשיו, הנה {title} ל{prop}. דקה של חתימה ויוצאים לדרך.' },
  { id: 'call_thanks', group: 'short', title: 'תודה על השיחה', hint: 'חם ופשוט',
    body: 'תודה על השיחה, היה כיף לדבר. מצורף {title}, החתימה לוקחת דקה.' },
  { id: 'call_asked', group: 'short', title: 'שולחים כמו שביקשתם', hint: 'הלקוח ביקש בשיחה לקבל את הטופס',
    body: 'שולחים כמו שביקשתם בשיחה. {title} מחכה לחתימה בקישור כאן.' },
  { id: 'call_quick', group: 'short', title: 'רק זה וממשיכים', hint: 'הכי קצר',
    body: 'בהמשך לשיחה, נשאר רק לחתום על {title} וממשיכים. לוקח דקה.' },
  { id: 'call_warm', group: 'short', title: 'כיף שדיברנו', hint: 'אישי, מתחילים לעבוד',
    body: 'כיף שדיברנו. כדי שנתחיל לעבוד בשבילכם על {prop}, הנה {title}.' },
  { id: 'call_viewing', group: 'short', title: 'סיכמנו על סיור', hint: 'קונים או שוכרים, לפני שמתאמים סיור',
    body: 'סיכמנו בטלפון, אז נשאר רק לחתום על {title} ומתאמים את הסיור ב{address}.' },
  { id: 'call_questions', group: 'short', title: 'אם עלתה עוד שאלה', hint: 'תודה על הזמן, פתוחים לשאלות',
    body: 'תודה על הזמן בטלפון. {title} מצורף, ואם עלתה עוד שאלה אחרי השיחה פשוט לענות כאן.' },
  { id: 'call_seller', group: 'short', title: 'מוכרים: מתחילים לשווק', hint: 'בעלי נכס, אחרי שיחה',
    body: 'תודה על השיחה. כדי שנתחיל לשווק את {prop}, נשאר רק לחתום על {title}.' },
  { id: 'call_renter', group: 'short', title: 'שוכרים: מתאמים ביקור', hint: 'דירה להשכרה, אחרי שיחה',
    body: 'כמו שדיברנו על הדירה ב{address}, הנה {title}. אחרי החתימה מתאמים ביקור.' },
  { id: 'call_today', group: 'short', title: 'נתקדם כבר מחר', hint: 'קצת דחיפה, בנעימות',
    body: 'כמו שסיכמנו, אם {title} ייחתם עוד היום נוכל לתאם את ההמשך כבר מחר.' },
  // ── general
  { id: 'after_call', group: 'general', title: 'אחרי שיחת טלפון', hint: 'הנוסח הרגיל: בהמשך לשיחה, הטופס מצורף',
    body: 'תודה על השיחה. כפי שדיברנו, כדי שנוכל להתחיל לעבוד עבורכם על {prop}, מצורף {title} לחתימה.\nהחתימה דיגיטלית ולוקחת כדקה, ומיד אחריה תקבלו עותק חתום.' },
  { id: 'after_meeting', group: 'general', title: 'אחרי פגישה או סיור', hint: 'נעים היה להיפגש, ממשיכים לשלב הבא',
    body: 'היה נעים להיפגש. כדי שנוכל להמשיך לייצג אתכם ב{prop}, מצורף {title} לחתימה דיגיטלית.\nזה לוקח כדקה, ועותק חתום יישלח אליכם מיד לאחר מכן.' },
  { id: 'ready', group: 'general', title: 'הטופס מוכן, כפי שביקשתם', hint: 'הלקוח ביקש לקבל את הטופס',
    body: 'כפי שביקשתם, הכנו את {title} עבור {prop}. אפשר לעיין בו ולחתום דיגיטלית בנחת.\nאחרי החתימה תקבלו עותק חתום, ואנחנו ממשיכים משם.' },
  { id: 'formal', group: 'general', title: 'רשמי וקצר', hint: 'בהתאם לחוק המתווכים',
    body: 'בהתאם לחוק המתווכים במקרקעין, לפני תחילת העבודה המשותפת נדרש {title} חתום. המסמך עבור {prop} מצורף לחתימה דיגיטלית.' },
  { id: 'warm', group: 'general', title: 'חם וקצר', hint: 'משפט אחד, ידידותי',
    body: 'שמחים להתחיל לעבוד איתכם על {prop}. נשאר רק לחתום על {title}, זה לוקח כדקה.' },
  { id: 'resend', group: 'general', title: 'שליחה חוזרת של הקישור', hint: 'הקישור שוב, בלי לחץ',
    body: 'בהמשך להודעה הקודמת, הנה שוב הקישור ל{title} עבור {prop}, למקרה שההודעה התפספסה.\nהחתימה לוקחת כדקה, ואם משהו לא ברור אפשר לענות כאן.' },
  { id: 'broker', group: 'general', title: 'מתווך משתף: הסכם שיתוף פעולה', hint: 'למתווך עמית, על התשלום שמגיע לו מהעסקה',
    body: 'כפי שסיכמנו על שיתוף הפעולה ב{prop}, מצורף {title} לחתימה. סעיף 6 מפרט את התשלום שמגיע לכם מהעסקה.\nהחתימה דיגיטלית ולוקחת כדקה.' },
  { id: 'revised', group: 'general', title: 'גרסה מתוקנת של המסמך', hint: 'תיקנו פרטים במסמך, הקישור הקודם כבר לא פעיל',
    body: 'עדכנו את {title} עבור {prop} לפי מה שסיכמנו, וזה הנוסח המתוקן לחתימה. הקישור הקודם כבר לא פעיל.\nהחתימה לוקחת כדקה, ואם משהו עוד לא מדויק אפשר לענות כאן.' },
  { id: 'renew', group: 'general', title: 'קישור חדש אחרי שפג התוקף', hint: 'הקישור הקודם פג, שום דבר לא השתנה',
    body: 'הקישור הקודם ל{title} עבור {prop} פג תוקפו, אז הנה קישור חדש. התנאים לא השתנו.\nהחתימה לוקחת כדקה, ואחריה תקבלו עותק חתום.' },
  { id: 'referral', group: 'general', title: 'הגעתם בהמלצה', hint: 'לקוח שהופנה אלינו',
    body: 'שמחנו לקבל את הפנייה שלכם בהמלצה. כדי שנוכל להתחיל לעבוד עבורכם על {prop}, מצורף {title} לחתימה דיגיטלית.\nזה לוקח כדקה, ועותק חתום יישלח אליכם מיד.' },
  { id: 'returning', group: 'general', title: 'לקוחות חוזרים', hint: 'עבדנו יחד בעבר',
    body: 'תמיד כיף לעבוד איתכם שוב. גם הפעם, לפני שמתחילים עם {prop}, מצורף {title} לחתימה דיגיטלית.' },
  { id: 'cosigners', group: 'general', title: 'כמה חותמים: בני זוג או שותפים', hint: 'כשהוספתם חותם נוסף למסמך',
    body: 'מצורף {title} עבור {prop}. אחרי החתימה שלכם הקישור יעבור לחותם הנוסף, וכל אחד חותם מהטלפון שלו.\nבסוף כולם מקבלים עותק חתום.' },
  // ── buyers
  { id: 'buyer_pre_viewing', group: 'buy', title: 'קונים: לפני סיור בנכס', hint: 'הנוהל לפי חוק המתווכים לפני שמציגים נכס',
    body: 'לקראת הסיור ב{address}, מצורף {title} לחתימה דיגיטלית. לפי חוק המתווכים הטופס נחתם לפני שמציגים נכס, והוא מסדיר דמי תיווך רק אם תרכשו נכס שהצגנו לכם.\nזה לוקח כדקה, ונתראה בסיור.' },
  { id: 'before_viewing', group: 'buy', title: 'לפני סיור: קצר', hint: 'שתי שורות, לקונים או לשוכרים',
    body: 'לפני שנצא לראות את {prop}, נבקש לחתום על {title}. זה הנוהל המקובל לפי חוק המתווכים, והוא מגן על שני הצדדים.\nהחתימה דיגיטלית ולוקחת כדקה.' },
  { id: 'buyer_liked', group: 'buy', title: 'קונים שהתחברו לנכס', hint: 'הנכס מצא חן, מתקדמים לייצוג',
    body: 'שמחנו לשמוע ש{prop} דיבר אליכם. כדי שנוכל לייצג אתכם מול הצד השני ולהתקדם, מצורף {title} לחתימה.\nהחתימה דיגיטלית, ועותק חתום יישלח אליכם מיד.' },
  { id: 'buyer_pre_offer', group: 'buy', title: 'קונים: לפני הצעת מחיר', hint: 'מעבירים הצעה ומנהלים משא ומתן',
    body: 'שמחים לשמוע שאתם שוקלים להתקדם עם {prop}. כדי שנוכל להעביר הצעת מחיר ולנהל עבורכם את המשא ומתן מול המוכרים, נדרש {title} חתום.\nזה לוקח כדקה, ועותק חתום יישלח אליכם מיד.' },
  { id: 'investor_tour', group: 'buy', title: 'משקיעים: לפני סיור', hint: 'נתוני תשואה אחרי החתימה',
    body: 'לפני שנצא לסיור ב{address}, מצורף {title} לחתימה דיגיטלית. הטופס מתייחס רק לנכסים שנציג לכם ואינו מחייב רכישה.\nאחרי החתימה נעביר לכם את נתוני התשואה והמחירים המלאים.' },
  { id: 'investor', group: 'buy', title: 'משקיעים: ייצוג ברכישה', hint: 'השקעה, מספרים, מקצועי',
    body: 'כדי שנוכל לייצג אתכם ברכישת {prop} ולהתקדם מול הצד השני, מצורף {title} לחתימה דיגיטלית.\nהתנאים המוסכמים מופיעים במסמך. אחרי החתימה תקבלו עותק חתום.' },
  { id: 'developer_project', group: 'buy', title: 'דירה מקבלן / פרויקט חדש', hint: 'ייצוג מול היזם ושריון הדירה',
    body: 'בהמשך להתעניינות שלכם בפרויקט ב{address}, מצורף {title} לחתימה דיגיטלית. הוא מאפשר לנו לייצג אתכם מול היזם ולשריין עבורכם את הדירה שבחרתם.\nזה לוקח כדקה, ועותק חתום יישלח אליכם מיד.' },
  { id: 'buyer_search', group: 'buy', title: 'קונים: מתחילים לחפש עבורכם', hint: 'ייצוג בחיפוש, עוד לפני נכס מסוים',
    body: 'כדי שנתחיל לחפש עבורכם נכסים שמתאימים למה שתיארתם, מצורף {title} לחתימה דיגיטלית.\nדמי התיווך חלים רק על נכס שנציג לכם ותרכשו.' },
  { id: 'buyer_second', group: 'buy', title: 'קונים: עוד נכס לסיור', hint: 'כבר חתמו בעבר, נכס נוסף',
    body: 'יש לנו עוד נכס שכדאי לכם לראות, {prop}. לפני הסיור נבקש לחתום על {title} גם עבורו.\nזה לוקח כדקה, כמו בפעם הקודמת.' },
  { id: 'buyer_land', group: 'buy', title: 'קונים: מגרש או קרקע', hint: 'לפני הצגת מגרש',
    body: 'לקראת הצגת המגרש ב{address}, מצורף {title} לחתימה דיגיטלית.\nאחרי החתימה נעביר לכם את מה שיש בידינו על התכנון וזכויות הבנייה.' },
  { id: 'buyer_commercial', group: 'buy', title: 'נכס מסחרי או משרד', hint: 'לפני הצגת נכס מסחרי',
    body: 'לקראת הצגת {prop}, מצורף {title} לחתימה דיגיטלית. הטופס מתייחס רק לנכסים שנציג לכם ואינו מחייב התקשרות.' },
  // ── renters and landlords
  { id: 'renter_pre_viewing', group: 'rent', title: 'שוכרים: לפני סיור בדירה', hint: 'הנוהל לפני שמציגים דירה להשכרה',
    body: 'לקראת הסיור בדירה ב{address}, מצורף {title} לחתימה דיגיטלית. זה הנוהל לפי חוק המתווכים לפני שמציגים דירה, ודמי התיווך חלים רק אם תשכרו דירה שהצגנו לכם.\nלוקח כדקה, ונתראה בדירה.' },
  { id: 'renter_pre_lease', group: 'rent', title: 'שוכרים: לפני חתימת חוזה', hint: 'הדירה מתאימה, מתקדמים לחוזה מול הבעלים',
    body: 'שמחים שהדירה ב{address} מתאימה לכם. לפני שנתאם את חתימת חוזה השכירות מול בעלי הדירה, מצורף {title} לחתימה דיגיטלית.\nאחרי החתימה נשלח עותק חתום ונתקדם לחוזה.' },
  { id: 'rent', group: 'rent', title: 'שכירות: כללי', hint: 'שוכרים או משכירים, בהמשך לשיחה',
    body: 'בהמשך לשיחתנו על {prop} לשכירות, מצורף {title} לחתימה דיגיטלית.\nזה לוקח כדקה, ומיד אחרי החתימה תקבלו עותק חתום.' },
  { id: 'landlord', group: 'rent', title: 'משכירים: בעלי דירה', hint: 'מתחילים לפרסם ולהציג את הדירה',
    body: 'תודה שבחרתם בנו להשכרת הדירה ב{address}. כדי שנוכל לפרסם אותה ולהציג אותה לשוכרים מתאימים, מצורף {title} לחתימה דיגיטלית.\nאחרי החתימה נתאם צילום ונתחיל בשיווק.' },
  { id: 'landlord_again', group: 'rent', title: 'משכירים: שוכר חדש לדירה', hint: 'בעלי דירה שחוזרים אלינו',
    body: 'שמחים לעזור לכם שוב למצוא שוכרים לדירה ב{address}. מצורף {title} לחתימה דיגיטלית, ואחריו נעלה את הדירה לפרסום.' },
  // ── sellers
  { id: 'seller', group: 'sell', title: 'בעלי נכס למכירה', hint: 'מתחילים לשווק את הנכס שלכם',
    body: 'תודה שבחרתם בנו לשיווק {prop}. כדי שנוכל להתחיל לפעול עבורכם, מצורף {title} לחתימה דיגיטלית.\nאחרי החתימה נתאם את צילום הנכס ופרסומו, ועותק חתום יישלח אליכם מיד.' },
  { id: 'seller_exclusive', group: 'sell', title: 'מוכרים: בלעדיות', hint: 'תנאי הבלעדיות שסוכמו, יוצאים לדרך',
    body: 'תודה על האמון בשיווק {prop} בבלעדיות. מצורף {title} עם תנאי הבלעדיות שסיכמנו, לחתימה דיגיטלית.\nעם החתימה נצא לדרך: צילום מקצועי, פרסום ותיאום סיורים.' },
  { id: 'seller_valuation', group: 'sell', title: 'מוכרים: אחרי הערכת שווי', hint: 'אחרי פגישה והערכת מחיר',
    body: 'בהמשך לפגישה ולהערכת השווי של {prop}, מצורף {title} לחתימה דיגיטלית.\nעם החתימה נכין את תוכנית השיווק ונתחיל לפרסם.' },
  { id: 'seller_open_house', group: 'sell', title: 'מוכרים: לפני בית פתוח', hint: 'כדי שנוכל להציג את הנכס',
    body: 'לקראת הבית הפתוח ב{address}, נבקש לחתום על {title} כדי שנוכל להציג את הנכס לקונים.\nזה לוקח כדקה.' },
  { id: 'seller_land', group: 'sell', title: 'בעלי קרקע', hint: 'שיווק קרקע לקונים או ליזמים',
    body: 'תודה שפניתם אלינו לשיווק הקרקע ב{address}. כדי שנתחיל לאתר עבורכם קונים או יזמים, מצורף {title} לחתימה דיגיטלית.' },
]
export const SIGN_MESSAGE_IDS = SIGN_MESSAGES.map(m => m.id)
export const LINK_TOKEN = '{link}'
const SIGN_OFF = 'צוות אפיק הנחל'
const WORDING_ID = /^[a-z][a-z0-9_]{1,40}$/
/** The office's edits of the library: `settings.signMessages = { [id]: { title, hint, body, group } | null }` — an entry on a
 *  built-in id overrides it, a `w_…` id is the office's own wording, `null` restores a built-in / removes an own one. */
export function cleanSignMessages(cur = {}, patch = {}, groups = WORDING_GROUPS) {
  const fallback = groups.general ? 'general' : Object.keys(groups)[0]
  const out = { ...(cur && typeof cur === 'object' ? cur : {}) }
  for (const [id, v] of Object.entries(patch || {})) {
    if (!WORDING_ID.test(id)) continue
    if (v == null) { delete out[id]; continue }
    const body = String(v.body || '').replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean).join('\n').slice(0, 1200)
    if (!body) continue
    out[id] = { title: String(v.title || '').trim().slice(0, 60) || 'נוסח', hint: String(v.hint || '').trim().slice(0, 120), body, group: groups[v.group] ? v.group : fallback, updatedAt: new Date().toISOString() }
  }
  return out
}
/** the library as the office sees it: the built-ins (edited where the office edited them) + its own wordings */
export function signMessageList(settings = null) {
  const ov = settings?.signMessages && typeof settings.signMessages === 'object' ? settings.signMessages : {}
  const list = SIGN_MESSAGES.map(m => ov[m.id] ? { ...m, ...ov[m.id], edited: true } : m)
  for (const [id, v] of Object.entries(ov)) if (!SIGN_MESSAGE_IDS.includes(id) && v) list.push({ id, ...v, custom: true })
  return list
}
export const signMessage = (id, settings = null) => { const list = signMessageList(settings); return list.find(m => m.id === id) || list[0] }
/** the facts a wording needs, from the document (or the wizard's form shaped like one) */
export function signMessageCtx(doc) {
  const d = doc?.data || {}
  const first = firstName(d.client?.name) || firstName(d.client?.firstName)
  return { first, name: d.client?.name || '', prop: propRef(d), address: propLine(d) || 'הנכס', propLine: propLine(d), title: docTitle(d), dealType: d.property?.dealType || 'sale', role: d.client?.role || 'buyer', expires: todayHe(doc?.expires_at || Date.now()) }
}
/** a wording's body for one document: the placeholders filled, one array item per line */
export function renderWording(body, c) {
  const vals = { first: c.first, prop: c.prop, address: c.address, title: c.title, expires: c.expires }
  // a prefix letter on {prop} ("ב{prop}", "ל{prop}") drops the ה of "הנכס": "בנכס ב…", never "בהנכס"
  return String(body || '').split('\n').map(l => l.replace(/(^|[\s("'])([בלכ])\{prop\}/g, (_, pre, b) => pre + b + String(vals.prop || '').replace(/^ה(?=נכס)/, '')).replace(/\{(first|prop|address|title|expires)\}/g, (_, k) => vals[k] ?? '').replace(/\s{2,}/g, ' ').trim()).filter(Boolean)
}
/**
 * The lines of the message to the client: greeting · the wording's body · the link (the literal `{link}`, filled by the
 * sender) · validity + "answer here" · the sign-off. `text` = the office's edited text (used as is, `{link}` added if it was
 * removed); `personal` = the old free line (replaces the body); `messageId` = a wording from the library (`settings` brings the
 * office's edits).
 */
export function signMessageLines(doc, { messageId = '', text = '', personal = '' } = {}, settings = null) {
  const c = signMessageCtx(doc)
  if (String(text || '').trim()) {
    const lines = String(text).replace(/\r/g, '').split('\n')
    if (!lines.some(l => l.includes(LINK_TOKEN))) lines.push(LINK_TOKEN)
    return { id: 'custom', title: 'נוסח חופשי', lines }
  }
  const m = signMessage(messageId, settings)
  const body = String(personal || '').trim() ? [String(personal).trim()] : renderWording(m.body, c)
  const greeting = c.first ? `היי ${c.first},` : 'שלום,'
  const id = personal ? 'personal' : m.id, title = personal ? 'משפט אישי' : m.title
  // a short wording is the greeting, its line and the link — nothing else; the link's last day is never in the message
  if (!personal && m.group === 'short') return { id, title, lines: [greeting, ...body, LINK_TOKEN] }
  return { id, title, lines: [greeting, ...body, 'הקישור האישי לצפייה ולחתימה:', LINK_TOKEN, 'בכל שאלה אפשר לענות כאן ונשמח לעזור.', SIGN_OFF] }
}
/** the WhatsApp text (the link in place of `{link}`) */
export function clientWaText(doc, link, opts = {}, settings = null) {
  return signMessageLines(doc, opts, settings).lines.map(l => l.split(LINK_TOKEN).join(link)).join('\n')
}
/** the rendered text for the office to edit before sending — `{link}` stays a token */
export function signMessagePreview(doc, opts = {}, settings = null) { return signMessageLines(doc, opts, settings).lines.join('\n') }
/**
 * Which wording fits this document now: a rental → the renter's / landlord's; a seller → "בעלי נכס"; a lead who met us
 * (stage meeting) → "אחרי פגישה"; a negotiating lead → "לפני הצעת מחיר"; a new buyer lead → before the viewing; else "אחרי
 * שיחת טלפון". `resend` for a document that was already sent.
 */
export function suggestSignMessage(doc, { lead = null, resend = false } = {}) {
  if (resend) return 'resend'
  const d = doc?.data || doc || {}
  if (d.revision > 0) return 'revised'
  if (d.client?.role === 'broker') return 'broker'
  const role = d.client?.role, deal = d.property?.dealType
  if (role === 'seller') return 'seller'
  if (role === 'landlord') return 'landlord'
  if (deal === 'rent' || role === 'renter') return 'renter_pre_viewing'
  const stage = lead?.crm_data?.leadStatus || lead?.leadStatus || ''
  if (stage === 'meeting') return 'after_meeting'
  if (stage === 'negotiating') return 'buyer_pre_offer'
  if (/משקיע|השקעה|invest/i.test(`${lead?.crm_data?.purpose || ''} ${lead?.crm_data?.dealType || ''} ${lead?.message || ''}`)) return 'investor_tour'
  if (stage === 'new' || stage === 'contacted') return 'buyer_pre_viewing'
  return 'after_call'
}
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const BRAND = '#3F4EB0', INK = '#17172B', MUTE = '#5E5B6E', LINE = '#E6E1D6', BG = '#F5F1E9'
const FONT = 'font-family:Rubik,Heebo,Arial,sans-serif'
// Every element of the mail is written right-to-left on its own (dir + text-align on each cell — Gmail and Outlook drop <body>
// styles and reset direction per block), LTR values (phones, numbers, emails) sit inside a dir="ltr" span so their order holds,
// the heading is a centred letterhead, and the colours are pinned to the light scheme (Gmail's dark mode inverted them).
const R = `dir="rtl" align="right" style="text-align:right;direction:rtl`   // the style attribute stays open: callers add their own declarations and close it
const ltr = v => `<span dir="ltr" style="unicode-bidi:embed;direction:ltr;white-space:nowrap">${esc(v)}</span>`
const isLtrValue = v => /^[\d+().\s\-–₪$€%A-Za-z@_.,:/]+$/.test(String(v || '').trim()) && /[\dA-Za-z]/.test(String(v || ''))
function shell(title, body, foot = COMPANY.name) {
  return `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(title)}</title>
<style>:root{color-scheme:light}body{margin:0;background:${BG}}@media only screen and (max-width:620px){.ah-wrap{padding:10px 8px!important}.ah-card{border-radius:14px!important}.ah-pad{padding:18px 16px!important}.ah-ttl{font-size:21px!important}.ah-lbl{width:92px!important}}</style></head>
<body dir="rtl" style="margin:0;padding:0;background:${BG};${FONT}"><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" dir="rtl" style="background:${BG}"><tr><td class="ah-wrap" align="center" style="padding:24px 12px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="600" class="ah-card" dir="rtl" style="width:100%;max-width:600px;background:#ffffff;border:1px solid ${LINE};border-radius:12px;overflow:hidden">
<tr><td class="ah-pad" align="center" dir="rtl" style="padding:26px 28px 20px;border-bottom:1px solid ${LINE};text-align:center;direction:rtl"><div style="font-size:12.5px;letter-spacing:.04em;color:${MUTE};${FONT}">${esc(COMPANY.short)}</div><div class="ah-ttl" style="font-size:22px;font-weight:700;color:${INK};line-height:1.3;margin-top:4px;${FONT}">${esc(title)}</div><div style="width:44px;height:3px;background:${BRAND};border-radius:2px;margin:12px auto 0;font-size:0;line-height:0">&nbsp;</div></td></tr>
<tr><td class="ah-pad" ${R};color:${INK};font-size:15px;line-height:1.75;padding:22px 28px;${FONT}">${body}</td></tr>
<tr><td class="ah-pad" ${R};padding:14px 28px;border-top:1px solid ${LINE};color:${MUTE};font-size:12px;line-height:1.7;${FONT}"><div style="font-weight:600;color:${INK}">${esc(foot)}</div><div>${COMPANY.idLabel} ${ltr(COMPANY.id)} · ${ltr(COMPANY.phone)} · ${ltr(COMPANY.email)}</div></td></tr>
</table></td></tr></table></body></html>`
}
const btn = (href, label) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" dir="rtl" style="margin:18px auto"><tr><td align="center" style="background:${BRAND};border-radius:999px"><a href="${esc(href)}" style="display:inline-block;color:#ffffff;font-weight:700;font-size:15px;padding:13px 28px;border-radius:999px;text-decoration:none;${FONT}">${esc(label)}</a></td></tr></table>`
const rows = pairs => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" dir="rtl" style="margin:12px 0;border-collapse:collapse;direction:rtl">${pairs.filter(([, v]) => v).map(([k, v]) => `<tr><td class="ah-lbl" ${R};width:118px;padding:7px 0 7px 14px;color:${MUTE};font-size:13.5px;vertical-align:top;border-bottom:1px solid ${LINE};${FONT}">${esc(k)}</td><td ${R};padding:7px 0;font-weight:600;color:${INK};font-size:14.5px;vertical-align:top;border-bottom:1px solid ${LINE};${FONT}">${isLtrValue(v) ? ltr(v) : esc(v)}</td></tr>`).join('')}</table>`

export function clientEmail(doc, link, opts = {}, settings = null) {
  const d = doc.data || {}
  const { lines } = signMessageLines(doc, opts, settings)
  const subject = `${docTitle(d)} לחתימה – אפיק הנחל${propLine(d) ? ` · ${propLine(d)}` : ''}`
  const text = lines.map(l => l.split(LINK_TOKEN).join(link)).join('\n')
  const body = lines.filter(l => l !== LINK_TOKEN && l !== 'הקישור האישי לצפייה ולחתימה:' && l !== SIGN_OFF)   // the sign-off is the mail's footer
  const html = shell(docTitle(d), `${body.map(l => `<p dir="rtl" style="margin:0 0 10px;text-align:right;direction:rtl">${esc(l)}</p>`).join('')}${rows([['נכס', propLine(d)]])}${btn(link, 'לצפייה ולחתימה דיגיטלית')}<p dir="rtl" style="margin:0;text-align:right;direction:rtl;color:${MUTE};font-size:13px">הקישור אישי ומיועד לכם בלבד. אחרי החתימה יישלח אליכם עותק מלא של המסמך.</p>`)
  return { subject, html, text }
}
export function otpText(code) { return `קוד האימות לחתימה על המסמך של אפיק הנחל: ${code}\nהקוד תקף ל-${OTP_MINUTES} דקות. אם לא ביקשתם אותו, אפשר להתעלם מההודעה.` }
export function otpEmail(code) { return { subject: `קוד אימות לחתימה – אפיק הנחל`, text: otpText(code), html: shell('קוד אימות לחתימה', `<p dir="rtl" style="margin:0 0 8px;text-align:right;direction:rtl">הקוד לחתימה על המסמך:</p><div dir="ltr" style="font-size:30px;font-weight:700;letter-spacing:8px;color:${BRAND};text-align:center;padding:12px;border:1px dashed ${LINE};border-radius:10px">${esc(code)}</div><p dir="rtl" style="margin:12px 0 0;text-align:right;direction:rtl;color:${MUTE};font-size:13px">תקף ל-${OTP_MINUTES} דקות. אם לא ביקשתם אותו, אפשר להתעלם מההודעה.</p>`) } }

export function officeSignedText(doc, { cardLink = '' } = {}) {
  const d = doc.data || {}, f = computeFees(d.fees || {})
  return ['נחתם מסמך חדש!', '', `לקוח: ${d.client?.name || ''}`, d.client?.phone ? `טלפון: ${d.client.phone}` : '', `נכס: ${propLine(d) || '—'}`, `סוג מסמך: ${d.title || DOC_TYPES.brokerage.name}`, `דמי תיווך: ${amountKnown(f) ? `${PCT_MODES.includes(f.mode) ? f.basis : f.basis} · ${fmtMoney(f.total)} כולל מע"מ` : `${f.basis} + מע"מ`}`, `תאריך חתימה: ${whenHe(doc.signed_at || Date.now())}`, `מספר מסמך: ${doc.number}`, '', 'המסמך החתום מצורף לכרטיס הליד במערכת.', cardLink].filter(x => x !== '').join('\n')
}
export function officeSignedEmail(doc, { cardLink = '' } = {}) {
  const d = doc.data || {}, f = computeFees(d.fees || {})
  const subject = `מסמך תיווך נחתם – ${d.client?.name || doc.number}`
  const text = ['שלום,', '', 'התקבלה חתימה דיגיטלית על מסמך הזמנת שירותי תיווך.', '', 'פרטי הלקוח:', d.client?.name || '', d.client?.phone || '', d.client?.email || '', '', 'פרטי הנכס:', propLine(d) || '—', '', `דמי תיווך: ${amountKnown(f) ? `${f.basis} · ${fmtMoney(f.total)} כולל מע"מ` : `${f.basis} + מע"מ`}`, `מועד חתימה: ${whenHe(doc.signed_at || Date.now())}`, `מספר מסמך: ${doc.number}`, '', 'המסמך החתום מצורף להודעה. ניתן לצפות בו גם בכרטיס הליד במערכת.', cardLink, '', 'בברכה,', 'מערכת אפיק הנחל'].join('\n')
  const html = shell('מסמך תיווך נחתם', `<p dir="rtl" style="margin:0 0 10px;text-align:right;direction:rtl">התקבלה חתימה דיגיטלית על <b>${esc(d.title || DOC_TYPES.brokerage.name)}</b>.</p>${rows([['לקוח', d.client?.name], ['טלפון', fmtPhone(d.client?.phone)], ['אימייל', d.client?.email], ['נכס', propLine(d)], ['דמי תיווך', amountKnown(f) ? `${fmtMoney(f.total)} כולל מע"מ (${f.basis})` : `${f.basis} + מע"מ`], ['מועד חתימה', whenHe(doc.signed_at || Date.now())], ['מספר מסמך', doc.number]])}${cardLink ? btn(cardLink, 'לכרטיס הליד במערכת') : ''}<p dir="rtl" style="margin:0;text-align:right;direction:rtl;color:${MUTE};font-size:13px">המסמך החתום מצורף להודעה.</p>`, 'מערכת אפיק הנחל')
  return { subject, html, text }
}
export function clientSignedEmail(doc) {
  const d = doc.data || {}
  const subject = `העותק החתום שלכם – ${d.title || DOC_TYPES.brokerage.name} · אפיק הנחל`
  const text = [`שלום ${d.client?.name || ''},`, '', 'תודה! המסמך נחתם בהצלחה והעותק החתום מצורף להודעה זו.', `מועד חתימה: ${whenHe(doc.signed_at || Date.now())}`, '', 'לכל שאלה אנחנו כאן.', '', 'בברכה,', COMPANY.name].join('\n')
  const html = shell('המסמך נחתם בהצלחה', `<p dir="rtl" style="margin:0 0 10px;text-align:right;direction:rtl">שלום ${esc(d.client?.name || '')},</p><p dir="rtl" style="margin:0 0 10px;text-align:right;direction:rtl">תודה! המסמך נחתם בהצלחה והעותק החתום מצורף להודעה זו.</p>${rows([['נכס', propLine(d)], ['מועד חתימה', whenHe(doc.signed_at || Date.now())]])}<p dir="rtl" style="margin:0;text-align:right;direction:rtl;color:${MUTE};font-size:13px">לכל שאלה אנחנו כאן: ${ltr(COMPANY.phone)}.</p>`)
  return { subject, html, text }
}
export function clientSignedWaText(doc) {
  const d = doc.data || {}
  return [`היי ${firstName(d.client?.name)}, תודה! המסמך נחתם בהצלחה.`, d.client?.email ? `העותק החתום נשלח לאימייל ${d.client.email}.` : 'העותק החתום שמור אצלנו ונשלח לכם לפי בקשה.', 'צוות אפיק הנחל'].join('\n')
}

/** The lead's timeline note for an event */
export function docNoteText(type, doc, { message = '', via = '' } = {}) {
  const d = doc.data || {}
  const what = `${d.title || DOC_TYPES.brokerage.name} ${doc.number}`
  const wording = message ? ` · נוסח: ${message}` : ''
  const m = { created: `📄 נוצר ${what}${propLine(d) ? ` · ${propLine(d)}` : ''}`, sent_whatsapp: `📄 ${what} נשלח לחתימה בוואטסאפ${wording}`, sent_email: `📄 ${what} נשלח לחתימה באימייל${wording}`, resent: `📄 ${what} נשלח שוב לחתימה${via ? ` ב${via}` : ''}${wording}`, opened: `📄 הלקוח פתח את ${what}`, signed: `✅ הלקוח חתם על ${what}`, cancelled: `📄 ${what} בוטל`, reopened: `✏️ ${what} נפתח לתיקון — הקישור הקודם בוטל`, restored: `↩️ ${what}: העריכה בוטלה — הקישור שהלקוח קיבל פעיל שוב`, revised_whatsapp: `📄 גרסה מתוקנת של ${what} נשלחה לחתימה בוואטסאפ${wording}`, revised_email: `📄 גרסה מתוקנת של ${what} נשלחה לחתימה באימייל${wording}`, copy_sent: `📄 עותק חתום של ${what} נשלח ללקוח`, partial: `✍️ ${currentSigner(doc)?.name || 'חותם'} חתם על ${what} — ממתינים לחותם הבא`, expired: `⌛ תוקף הקישור לחתימה על ${what} פג`, reminder: `🔔 נשלחה תזכורת לחתימה על ${what}`, drive: `☁️ ${what} נשמר ב-Google Drive` }
  return m[type] || ''
}

/** Dashboard counts for the tab's tiles */
export function docStats(list = [], now = Date.now()) {
  const s = { total: 0, waiting: 0, signed: 0, problem: 0 }
  for (const d of list) {
    s.total++
    const st = d.status === 'sent' || d.status === 'opened' ? (isExpired(d, now) ? 'expired' : 'waiting') : d.status
    if (st === 'waiting') s.waiting++
    else if (st === 'signed') s.signed++
    else if (['expired', 'failed'].includes(st)) s.problem++
  }
  return s
}
/**
 * Sent vs. signed by month (Israel time) for the tab's overview: a month's cohort = the documents first sent in it;
 * `signed` = how many of them are signed (any time since), `signedIn` = signatures that landed in the month, `waiting` = still
 * open, `lost` = expired / cancelled / failed, `rate` = signed / sent, `medianHours` = the median time from the send to the
 * signature. `months` = how many months back (0 = since the first document); the totals and the previous equal period follow.
 */
const ilDay = ts => new Date(ts).toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' })   // YYYY-MM-DD
export const docMonthKey = ts => ilDay(ts).slice(0, 7)
const monthKey = docMonthKey
const monthLabel = key => { const [y, m] = key.split('-').map(Number); return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString('he-IL', { month: 'long', year: 'numeric', timeZone: 'UTC' }) }
const median = arr => { if (!arr.length) return null; const a = [...arr].sort((x, y) => x - y); const i = a.length >> 1; return a.length % 2 ? a[i] : (a[i - 1] + a[i]) / 2 }
export function docFunnel(list = [], { months = 6, now = Date.now() } = {}) {
  const sentOf = d => d.sent_at ? Date.parse(d.sent_at) : (['sent', 'opened', 'signed', 'expired'].includes(d.status) ? Date.parse(d.created_at) : NaN)
  const sent = list.filter(d => d.status !== 'draft' && d.status !== 'cancelled' || d.sent_at).map(d => ({ d, at: sentOf(d) })).filter(x => Number.isFinite(x.at))
  const sum = rows => {
    const o = { sent: rows.length, signed: 0, signedIn: 0, waiting: 0, lost: 0, opened: 0, rate: 0, medianHours: null }
    const hours = []
    for (const { d, at } of rows) {
      const st = effectiveStatus(d, now)
      if (st === 'signed') { o.signed++; if (d.signed_at) hours.push((Date.parse(d.signed_at) - at) / 36e5) }
      else if (st === 'sent' || st === 'opened') o.waiting++
      else o.lost++
      if (d.opened_at || st === 'opened' || st === 'signed') o.opened++
    }
    o.rate = o.sent ? Math.round(o.signed / o.sent * 100) : 0
    o.medianHours = median(hours.filter(h => h >= 0))
    return o
  }
  const curKey = monthKey(now)
  const keys = []
  if (months > 0) { const [y, m] = curKey.split('-').map(Number); for (let i = months - 1; i >= 0; i--) { const dt = new Date(Date.UTC(y, m - 1 - i, 1)); keys.push(`${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`) } }
  else { const all = [...new Set(sent.map(x => monthKey(x.at)))].sort(); if (all.length) { const [y, m] = all[0].split('-').map(Number); const [cy, cm] = curKey.split('-').map(Number); for (let i = 0; i <= (cy - y) * 12 + (cm - m); i++) { const dt = new Date(Date.UTC(y, m - 1 + i, 1)); keys.push(`${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`) } } }
  const inPeriod = keys.length ? sent.filter(x => keys.includes(monthKey(x.at))) : []
  const byMonth = keys.map(key => ({ key, label: monthLabel(key), ...sum(inPeriod.filter(x => monthKey(x.at) === key)), signedIn: list.filter(d => d.status === 'signed' && d.signed_at && monthKey(Date.parse(d.signed_at)) === key).length }))
  const totals = sum(inPeriod)
  let prev = null
  if (months > 0 && keys.length) {
    const [y, m] = keys[0].split('-').map(Number)
    const pk = []; for (let i = months; i >= 1; i--) { const dt = new Date(Date.UTC(y, m - 1 - i, 1)); pk.push(`${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`) }
    const rows = sent.filter(x => pk.includes(monthKey(x.at)))
    prev = rows.length ? sum(rows) : null
  }
  return { months: byMonth, totals, prev, waitingNow: list.filter(d => ['sent', 'opened'].includes(effectiveStatus(d, now))).length }
}
export function fmtHours(h) {
  if (h == null || !Number.isFinite(h)) return '—'
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} דק׳`
  if (h < 48) return `${Math.round(h * 10) / 10 % 1 ? (Math.round(h * 10) / 10) : Math.round(h)} שע׳`
  return `${Math.round(h / 24 * 10) / 10 % 1 ? Math.round(h / 24 * 10) / 10 : Math.round(h / 24)} ימים`
}
/** The status a row shows (a sent document past its expiry reads "expired" even before the hourly sweep) */
export function effectiveStatus(doc, now = Date.now()) {
  return ['sent', 'opened'].includes(doc?.status) && isExpired(doc, now) ? 'expired' : doc?.status
}

// ── Several signers, in order ───────────────────────────────────────────────────────────────────────────────────
// data.signers = the signers after the client (from the wizard). data.signing = the state once the document went out:
// { current, list: [{ i, name, idNumber, phone, email, role, status: waiting | sent | opened | signed, sent_at, opened_at,
// signed_at, signature, signature_path }], reminders: [{ signer, step, at, via }], tok (the current link, encrypted), noRemind }.
// The document's own token / OTP columns always belong to the signer whose turn it is.
/** every signer in signing order: the client first */
/** How a signature was verified, in words: the personal link (default since 2026-11-04) or an older one-time code.
 *  long → for the certificate ("קישור אישי שנשלח לוואטסאפ 054-***-*491"), short → under the signature box. */
/** The broker's own signature (admin "חתימת המתווך", app_settings.doc_agent_signature) goes on a document once the client has
 *  signed, when the document's broker is that person (or names no broker). Names compare without spaces / dashes / quotes. */
export const sameAgent = (a, b) => { const n = x => String(x || '').replace(/[^\p{L}\p{N}]/gu, ''); return !!n(a) && n(a) === n(b) }
export function agentSigns(doc, sig) {
  if (!sig?.name) return false
  const ag = doc?.data?.agent?.name || ''
  return !ag || sameAgent(ag, sig.name)
}
// ── the office's brokers / agents (settings.agents) — a document is made in one of their names, each with a signature ──
export const AGENT_ID = /^a_[a-z0-9]{2,24}$/
export const MAX_AGENTS = 20
const agentSlug = () => 'a_' + Math.random().toString(36).slice(2, 10)
/** [{ id, name, license, phone, email, title, isDefault }] — ≤ 20, every one named, ids kept or made, exactly one default */
export function cleanAgents(list = []) {
  const seen = new Set()
  const out = []
  for (const x of Array.isArray(list) ? list : []) {
    const name = str(x?.name, 80)
    if (!name) continue
    let id = AGENT_ID.test(String(x.id || '')) ? String(x.id) : agentSlug()
    while (seen.has(id)) id = agentSlug()
    seen.add(id)
    out.push({ id, name, license: str(x.license, 40), phone: cleanPhone(x.phone), email: str(x.email, 120).toLowerCase(), title: str(x.title, 60), isDefault: !!x.isDefault })
    if (out.length >= MAX_AGENTS) break
  }
  const d = out.findIndex(a => a.isDefault)
  out.forEach((a, i) => { a.isDefault = i === (d < 0 ? 0 : d) })
  return out
}
/** the stored settings → the agents: `agents` when the office has a list, else the old single `agent` as the one default */
export function agentsFromSettings(v = {}) {
  if (Array.isArray(v.agents) && v.agents.length) return cleanAgents(v.agents)
  const a = v.agent || {}
  return a.name ? cleanAgents([{ ...a, id: 'a_main', isDefault: true }]) : []
}
export const defaultAgent = (agents = []) => agents.find(a => a.isDefault) || agents[0] || null
/** the agent a document is made in: its own id, else the same name, else none */
export function agentOfDoc(agents = [], data = {}) {
  const a = data?.agent || {}
  return (a.id && agents.find(x => x.id === a.id)) || (a.name && agents.find(x => sameAgent(x.name, a.name))) || null
}
/** a document's agent fields from a settings agent (what the wizard / quick document put on the document) */
export const docAgent = a => (a ? { id: a.id, name: a.name, license: a.license || '', phone: a.phone || '', email: a.email || '' } : { name: '', license: '', phone: '', email: '' })
/** which agent a stored signature belongs to — sigs = { [agentId]: { name, … } } plus the old single one (legacy = { name }) */
export function signatureOwner(agents = [], legacy = null) {
  if (!legacy?.name) return null
  return agents.find(a => sameAgent(a.name, legacy.name))?.id || defaultAgent(agents)?.id || null
}
/** the signature for a document: its agent's (by id, else by the same name), or the default agent's when it names none */
export function signatureForDoc(agents = [], sigs = {}, doc = {}) {
  const named = doc?.data?.agent?.name
  const ag = agentOfDoc(agents, doc?.data) || (!named ? defaultAgent(agents) : null)
  if (ag && sigs[ag.id]) return sigs[ag.id]
  if (named) return Object.values(sigs).find(x => x && sameAgent(x.name, named)) || null
  return null
}
export function verifyLabel(sg = {}, long = false) {
  const where = sg.via === 'email' ? 'לאימייל' : 'לוואטסאפ'
  if (sg.method === 'link') return long ? `קישור אישי שנשלח ${where}${sg.to ? ` ${sg.to}` : ''}` : `באמצעות קישור אישי ${where}`
  return long ? `קוד חד-פעמי ${where}${sg.to ? ` ${sg.to}` : ''}` : `בקוד חד-פעמי ${where}`
}
export function signerList(data = {}) {
  const c = data.client || {}
  return [{ i: 0, name: c.name || '', idNumber: c.idNumber || '', phone: c.phone || '', email: c.email || '', role: 'client' },
    ...(Array.isArray(data.signers) ? data.signers : []).map((s, k) => ({ i: k + 1, name: s.name || '', idNumber: s.idNumber || '', phone: s.phone || '', email: s.email || '', role: s.role || 'other' }))]
}
/** the state at the first send */
export function startSigning(data = {}) {
  return { current: 0, list: signerList(data).map(s => ({ ...s, status: 'waiting' })), reminders: [] }
}
/** the signer whose turn it is (an old document without `signing` = the client) */
export function currentSigner(doc) {
  const sg = doc?.data?.signing
  if (sg?.list?.length) return sg.list[Math.min(sg.current ?? 0, sg.list.length - 1)]
  return signerList(doc?.data || {})[0]
}
export function signerProgress(doc) {
  const sg = doc?.data?.signing
  if (!sg?.list?.length) return { done: doc?.status === 'signed' ? 1 : 0, total: signerList(doc?.data || {}).length, multi: signerList(doc?.data || {}).length > 1 }
  const done = sg.list.filter(s => s.status === 'signed').length
  return { done, total: sg.list.length, multi: sg.list.length > 1, finished: done === sg.list.length }
}
/** signer i signed → the state with the next signer current (finished: true when they were the last) */
export function advanceSigning(signing, i, signature, { path = '' } = {}) {
  const list = (signing?.list || []).map((s, k) => k === i ? { ...s, status: 'signed', signed_at: signature.at, signature, signature_path: path || s.signature_path } : s)
  const next = list.findIndex((s, k) => k > i && s.status !== 'signed')
  return { ...signing, list, current: next === -1 ? i : next, finished: next === -1 }
}
export const signerMask = s => ({ phoneMasked: maskPhone(s?.phone), emailMasked: maskEmail(s?.email) })

// ── Reminders to a signer who hasn't signed ───────────────────────────────────────────────────────────────────────
export function cleanReminders(r = {}) {
  const days = [...new Set((Array.isArray(r.days) ? r.days : String(r.days ?? '').split(/[,\s]+/)).map(Number).filter(n => n >= 1 && n <= 60).map(n => Math.round(n)))].sort((a, b) => a - b).slice(0, 5)
  const from = Math.min(23, Math.max(0, Number(r.from ?? DEFAULT_REMINDERS.from) || 0)), to = Math.min(24, Math.max(from + 1, Number(r.to ?? DEFAULT_REMINDERS.to) || 24))
  const wording = {}
  for (const g of Object.keys(REMIND_GROUPS)) { const v = String(r.wording?.[g] || ''); if (WORDING_ID.test(v)) wording[g] = v }
  return { enabled: r.enabled === true || r.enabled === 'true', days: days.length ? days : [...DEFAULT_REMINDERS.days], from, to, wording }
}
export function cleanNotifyOn(n = {}) { const out = {}; for (const k of Object.keys(DEFAULT_NOTIFY_ON)) out[k] = k in n ? n[k] !== false && n[k] !== 'false' : DEFAULT_NOTIFY_ON[k]; return out }
export const ilHour = (now = Date.now()) => Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Jerusalem', hour: 'numeric', hourCycle: 'h23' }).format(new Date(now)))
/** which reminder is due now for the document's current signer: { step, signer } | null.
 *  One reminder a day at most; a step is sent once per signer; only in the sending hours; never for a document that is
 *  signed / cancelled / expired, or marked "no reminders". The clock starts when THIS signer got the link. */
export function reminderDue(doc, cfg = DEFAULT_REMINDERS, now = Date.now()) {
  const c = cleanReminders(cfg)
  if (!c.enabled || !doc || !['sent', 'opened'].includes(doc.status) || isExpired(doc, now)) return null
  const sg = doc.data?.signing || {}
  if (sg.noRemind) return null
  const h = ilHour(now)
  if (h < c.from || h >= c.to) return null
  const cur = sg.list?.length ? Math.min(sg.current ?? 0, sg.list.length - 1) : 0
  const base = Date.parse(sg.list?.[cur]?.sent_at || doc.sent_at || '')
  if (!base) return null
  const mine = (sg.reminders || []).filter(r => (r.signer ?? 0) === cur)
  if (mine.some(r => now - Date.parse(r.at) < 20 * 3600e3)) return null
  const sentSteps = new Set(mine.map(r => r.step))
  for (let k = c.days.length - 1; k >= 0; k--) {
    if (now >= base + c.days[k] * 864e5) return sentSteps.has(k + 1) ? null : { step: k + 1, signer: cur, days: c.days[k] }
  }
  return null
}

// ── Google Drive (the sync target; the database stays the source of truth) ────────────────────────────────────────
export const DRIVE_ROOT = ['Afik HaNahal', 'Documents']
export const safeDriveName = s => String(s || '').replace(/[\\/:*?"<>|#%{}~&]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60)
export const driveKindLabel = { original: 'Sent', signed: 'Signed', docx: 'Draft' }
/** [Project]_[Client]_[Type]_[Date]_[Status].pdf */
export function driveFileName(doc, kind = 'original', now = new Date()) {
  const d = doc?.data || {}
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date((kind === 'signed' && doc?.signed_at) || doc?.sent_at || doc?.created_at || now))
  const parts = [safeDriveName(doc?.project_name || d.projectName) || 'General', safeDriveName(d.client?.name) || 'Client', safeDriveName(d.title || DOC_TYPES.brokerage.name), date, driveKindLabel[kind] || kind]
  return `${parts.join('_')}${kind === 'docx' ? '.docx' : '.pdf'}`
}
/** the folder a file goes to: Afik HaNahal/Documents/Projects/<project>/{Sent Documents | Signed Documents}, else …/General/… */
export function driveFolderPath(doc, kind = 'original') {
  const project = safeDriveName(doc?.project_name || doc?.data?.projectName)
  const leaf = kind === 'signed' ? 'Signed Documents' : 'Sent Documents'
  return [...DRIVE_ROOT, ...(project ? ['Projects', project] : ['General']), leaf]
}
export const DRIVE_TEMPLATES_PATH = [...DRIVE_ROOT, 'Templates']
export const DRIVE_ARCHIVE_PATH = [...DRIVE_ROOT, 'Archived']

// ── More messages ────────────────────────────────────────────────────────────────────────────────────────────────
const roleHe = r => SIGNER_ROLES[r] || SIGNER_ROLES.other
/** the link to a signer after the client (the one before them signed) */
export function nextSignerWaText(doc, link, signer, prev) {
  const d = doc.data || {}
  return [`היי ${firstName(signer?.name)},`, `${prev?.name || 'הלקוח'} ${prev?.role === 'client' ? '' : `(${roleHe(prev?.role)}) `}חתמו על ${d.title || DOC_TYPES.brokerage.name} של אפיק הנחל${propLine(d) ? ` עבור הנכס ב${propLine(d)}` : ''}, ועכשיו תורכם.`,
    'אפשר לעיין במסמך ולחתום עליו דיגיטלית בקישור האישי הזה:', link, 'אחרי שכל החותמים יחתמו נשלח לכולם עותק חתום.', 'תודה, צוות אפיק הנחל'].filter(Boolean).join('\n')
}
export function nextSignerEmail(doc, link, signer, prev) {
  const d = doc.data || {}
  const subject = `${d.title || DOC_TYPES.brokerage.name} – תורכם לחתום · אפיק הנחל`
  const text = [`שלום ${signer?.name || ''},`, '', `${prev?.name || 'הלקוח'} חתמו על המסמך, ועכשיו תורכם.`, '', 'לצפייה במסמך ולחתימה דיגיטלית:', link, '', 'צוות אפיק הנחל'].join('\n')
  const html = shell(d.title || DOC_TYPES.brokerage.name, `<p dir="rtl" style="margin:0 0 10px;text-align:right;direction:rtl">שלום ${esc(signer?.name || '')},</p><p dir="rtl" style="margin:0 0 10px;text-align:right;direction:rtl">${esc(prev?.name || 'הלקוח')} חתמו על המסמך, ועכשיו תורכם.</p>${btn(link, 'לצפייה ולחתימה')}<p dir="rtl" style="margin:0;text-align:right;direction:rtl;color:${MUTE};font-size:13px">הקישור אישי ומיועד לכם בלבד.</p>`)
  return { subject, html, text }
}
/** a reminder to the signer whose turn it is */
/**
 * Follow-up wordings for a signer who hasn't signed yet — short and friendly, the office in the plural, the first name only,
 * never the document's number or an emoji. Grouped by when they fit: `first` (the first nudge), `again` (a few days later),
 * `last` (the link is about to expire). The frame is only "היי <first>," + the body + the link. The office edits them and adds
 * its own in the templates area (`settings.remindMessages`, the same shape as `signMessages`); `suggestReminder()` picks one
 * per step (or the office's pick per group in `settings.reminders.wording`).
 */
export const REMIND_GROUPS = { first: 'תזכורת ראשונה', again: 'כעבור כמה ימים', last: 'לפני שהקישור פג' }
export const REMIND_MESSAGES = [
  { id: 'r_gentle', group: 'first', title: 'תזכורת עדינה', hint: 'הנוסח הרגיל לתזכורת הראשונה',
    body: 'רק מזכירים בעדינות ש{title} עבור {prop} עדיין מחכה לחתימה שלכם.\nזה לוקח דקה, בקישור:' },
  { id: 'r_opened', group: 'first', title: 'נפתח ועוד לא נחתם', hint: 'המסמך נפתח, נשאר רק לחתום',
    body: 'נשאר רק צעד קטן: החתימה על {title} עבור {prop}.\nאם משהו במסמך לא ברור, אפשר לענות כאן ונסביר. ואם הכל בסדר, זה כאן:' },
  { id: 'r_checkin', group: 'first', title: 'בודקים שהכל ברור', hint: 'מזמינים שאלות, בלי לחץ',
    body: 'רצינו לוודא שהכל ברור ב{title} עבור {prop}. יש שאלה? אפשר לענות כאן ונעבור על זה יחד.\nואם הכל ברור, אפשר לחתום כאן:' },
  { id: 'r_viewing', group: 'first', title: 'לפני הסיור', hint: 'כשקבענו סיור והטופס עוד לא נחתם',
    body: 'לקראת הסיור ב{address}, נשמח שתחתמו על {title} עוד לפני שניפגש.\nזה לוקח דקה, בקישור:' },
  { id: 'r_short', group: 'first', title: 'הכי קצר', hint: 'שורה אחת',
    body: 'תזכורת קטנה לחתימה על {title}, בקישור:' },
  { id: 'r_busy', group: 'again', title: 'יודעים שהימים עמוסים', hint: 'התזכורת השנייה, בחיוך',
    body: 'יודעים שהימים עמוסים, אז רק תזכורת קצרה: {title} עבור {prop} מחכה לכם כאן:' },
  { id: 'r_next_step', group: 'again', title: 'כדי שנוכל להתקדם', hint: 'מה החתימה פותחת',
    body: 'כדי שנוכל להתקדם עבורכם ב{prop}, נשאר רק לחתום על {title}.\nזה לוקח דקה:' },
  { id: 'r_call', group: 'again', title: 'להציע שיחה קצרה', hint: 'אולי נוח יותר לעבור על זה בטלפון',
    body: 'אם נוח יותר לעבור על {title} יחד בטלפון, נשמח להתקשר. מתי מתאים לכם?\nואפשר גם לחתום ישירות כאן:' },
  { id: 'r_last', group: 'last', title: 'הקישור עומד לפוג', hint: 'יום או יומיים לפני שהקישור פג',
    body: 'הקישור ל{title} עבור {prop} בתוקף עד {expires}.\nאם נוח לכם לחתום עד אז, הנה הוא:' },
  { id: 'r_last_soft', group: 'last', title: 'אחרונה, בלי לחץ', hint: 'אם לא מתאים כרגע, שיגידו',
    body: 'זו התזכורת האחרונה שלנו ל{title} עבור {prop}, הקישור בתוקף עד {expires}.\nואם כרגע זה לא מתאים, גם זו תשובה טובה, אפשר פשוט לענות כאן.' },
]
export const REMIND_MESSAGE_IDS = REMIND_MESSAGES.map(m => m.id)
/** the reminder library as the office sees it (built-ins, edited where edited, + its own) */
export function remindMessageList(settings = null) {
  const ov = settings?.remindMessages && typeof settings.remindMessages === 'object' ? settings.remindMessages : {}
  const list = REMIND_MESSAGES.map(m => ov[m.id] ? { ...m, ...ov[m.id], group: REMIND_GROUPS[ov[m.id].group] ? ov[m.id].group : m.group, edited: true } : m)
  for (const [id, v] of Object.entries(ov)) if (!REMIND_MESSAGE_IDS.includes(id) && v) list.push({ id, ...v, group: REMIND_GROUPS[v.group] ? v.group : 'first', custom: true })
  return list
}
export const remindMessage = (id, settings = null) => { const list = remindMessageList(settings); return list.find(m => m.id === id) || list[0] }
/** the office's edits of the reminder library (the same rules as `cleanSignMessages`, the reminder groups) */
export const cleanRemindMessages = (cur = {}, patch = {}) => cleanSignMessages(cur, patch, REMIND_GROUPS)
const REMIND_DEFAULT = { first: 'r_gentle', again: 'r_busy', last: 'r_last' }
/** which group fits now: the link expires within 2 days → `last`; the second reminder or later → `again`; else `first` */
export function reminderGroup(doc, { step = 1, now = Date.now() } = {}) {
  const exp = Date.parse(doc?.expires_at || '')
  if (exp && exp - now <= 2 * 864e5) return 'last'
  return Number(step) >= 2 ? 'again' : 'first'
}
/** the wording a reminder goes out with: the office's pick for that group (settings.reminders.wording), else ours — a first
 *  reminder to a document that was already opened gets "נפתח ועוד לא נחתם" */
export function suggestReminder(doc, { step = 1, now = Date.now(), signer = null } = {}, settings = null) {
  const g = reminderGroup(doc, { step, now })
  const pick = settings?.reminders?.wording?.[g]
  if (pick && remindMessageList(settings).some(m => m.id === pick)) return pick
  const opened = (signer || currentSigner(doc))?.status === 'opened' || doc?.status === 'opened'
  return g === 'first' && opened ? 'r_opened' : REMIND_DEFAULT[g]
}
/** the reminder's lines: "היי <first>," · the body · the link (the literal `{link}`). `text` = the office's edited text (as is,
 *  `{link}` added at the end if it was removed); the greeting names the signer whose turn it is */
export function reminderLines(doc, { signer = null, step = 1, messageId = '', text = '', now = Date.now() } = {}, settings = null) {
  if (String(text || '').trim()) {
    const lines = String(text).replace(/\r/g, '').split('\n')
    if (!lines.some(l => l.includes(LINK_TOKEN))) lines.push(LINK_TOKEN)
    return { id: 'custom', title: 'נוסח חופשי', lines }
  }
  const s = signer || currentSigner(doc)
  const c = { ...signMessageCtx(doc), ...(s?.name ? { first: firstName(s.name) } : {}) }
  const m = remindMessage(messageId || suggestReminder(doc, { step, now, signer: s }, settings), settings)
  return { id: m.id, title: m.title, lines: [c.first ? `היי ${c.first},` : 'שלום,', ...renderWording(m.body, c), LINK_TOKEN] }
}
export function reminderPreview(doc, opts = {}, settings = null) { return reminderLines(doc, opts, settings).lines.join('\n') }
export function reminderWaText(doc, link, opts = {}, settings = null) {
  return reminderLines(doc, opts, settings).lines.map(l => l.split(LINK_TOKEN).join(link)).join('\n')
}
export function reminderEmail(doc, link, opts = {}, settings = null) {
  const d = doc.data || {}
  const { lines } = reminderLines(doc, opts, settings)
  const subject = `תזכורת: ${d.title || DOC_TYPES.brokerage.name} מחכה לחתימה · אפיק הנחל`
  const body = lines.filter(l => !l.includes(LINK_TOKEN))
  const text = [...body, '', link, '', 'צוות אפיק הנחל'].join('\n')
  const P = t => `<p dir="rtl" style="margin:0 0 10px;text-align:right;direction:rtl">${esc(t)}</p>`
  const html = shell('תזכורת לחתימה', `${body.map(P).join('')}${btn(link, 'לצפייה ולחתימה')}`)
  return { subject, html, text }
}
/** the office's short WhatsApp on an event other than the final signature */
export function officeEventText(type, doc, { cardLink = '', signer = null, error = '' } = {}) {
  const d = doc.data || {}
  const who = signer?.name || d.client?.name || ''
  const what = `${d.title || DOC_TYPES.brokerage.name} ${doc.number}${propLine(d) ? ` · ${propLine(d)}` : ''}`
  const p = signerProgress(doc)
  const head = {
    opened: `${who} פתחו את המסמך לחתימה`, partial: `${who} חתמו (${p.done} מתוך ${p.total}) — הקישור נשלח לחותם הבא`,
    expired: `תוקף הקישור לחתימה פג בלי חתימה${who ? ` (${who})` : ''}`, failed: `שליחת המסמך לחתימה נכשלה${who ? ` (${who})` : ''}${error ? ` · ${error}` : ''}`,
    reminder: `נשלחה תזכורת לחתימה ל${who}`, drive_failed: `השמירה ב-Google Drive נכשלה${error ? ` · ${error}` : ''}`,
  }[type]
  if (!head) return ''
  return [head, what, d.client?.phone && type !== 'drive_failed' ? `טלפון: ${d.client.phone}` : '', cardLink].filter(Boolean).join('\n')
}

// ── A document from an existing property (admin "מסמך מהיר מנכס") ─────────────────────────────────────────────────────
const digits = v => String(v ?? '').replace(/[^\d]/g, '')
/** a property record of the site (title, street, houseNumber, location, type, rooms, size, floor, dunams, gush, helka, price,
 *  category) → the document's fixed property details: { propertyId, property: { address, city, desc, type, dealType, price, link,
 *  notes }, fees: { mode } } — a rental starts on months of rent */
export function propertyToDoc(p = {}) {
  const rent = p.category === 'rentals' || /השכר|שכירות/.test(String(p.dealType || p.type || ''))
  const address = [p.street, p.houseNumber].filter(Boolean).join(' ').trim() || String(p.address || '').trim() || String(p.title || '').trim()
  const desc = [p.type, p.rooms && `${p.rooms} חדרים`, p.size && `${p.size} מ"ר`, p.floor !== undefined && p.floor !== null && p.floor !== '' && `קומה ${p.floor}`, p.dunams && `${p.dunams} דונם`].filter(Boolean).join(', ')
  const parcel = p.gush ? `גוש ${p.gush}${p.helka ? ` חלקה ${p.helka}` : ''}` : ''
  const price = Number(digits(p.price)) || ''
  return {
    propertyId: p.id != null ? String(p.id) : '',
    property: { address, city: String(p.location || p.city || '').trim(), desc, type: String(p.type || '').trim(), dealType: rent ? 'rent' : 'sale', price, link: p.id != null ? `${SITE}/p/${encodeURIComponent(p.id)}` : '', notes: parcel },
    fees: rent ? { mode: 'months', months: 1 } : { mode: 'percent' },
  }
}
/** what the office keeps per property so the next document asks only for what changes: template, fee, terms, validity, project */
export function cleanPreset(x = {}) {
  const f = x.fees || {}
  const mode = FEE_MODES[f.mode] ? f.mode : 'percent'
  const num = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? Math.round(n * 100) / 100 : undefined }
  const out = {
    templateId: /^(brokerage|[0-9a-f-]{36})$/.test(String(x.templateId || '')) ? String(x.templateId) : 'brokerage',
    fees: { mode, ...(num(f.pct, 0.1, 15) != null ? { pct: num(f.pct, 0.1, 15) } : {}), ...(num(f.months, 0.5, 24) != null ? { months: num(f.months, 0.5, 24) } : {}), ...(num(f.fixed, 1, 1e8) != null ? { fixed: num(f.fixed, 1, 1e8) } : {}), ...(num(f.landCost, 1, 1e10) != null ? { landCost: num(f.landCost, 1, 1e10) } : {}) },
    terms: str(x.terms, 600),
    note: cleanNote(x.note),
    ...(cleanAnnexes(x.annexes).length ? { annexes: cleanAnnexes(x.annexes) } : {}),
    role: CLIENT_ROLES[x.role] ? x.role : undefined,
    expiryDays: num(x.expiryDays, 1, 90),
    projectId: /^p_[a-z0-9]{3,20}$/.test(String(x.projectId || '')) ? String(x.projectId) : '',
    projectName: str(x.projectName, 80),
    agentId: AGENT_ID.test(String(x.agentId || '')) ? String(x.agentId) : '',
    at: x.at || new Date().toISOString(),
  }
  for (const k of Object.keys(out)) if (out[k] === undefined || out[k] === '') delete out[k]
  return out
}
/** the presets map kept in the settings: { [propertyId]: preset }, at most 300 (the newest kept); null removes one */
export function mergePresets(cur = {}, patch = {}) {
  const next = { ...(cur && typeof cur === 'object' ? cur : {}) }
  for (const [id, v] of Object.entries(patch || {})) {
    const key = String(id).slice(0, 40)
    if (!key) continue
    if (v === null) delete next[key]
    else next[key] = cleanPreset(v)
  }
  const entries = Object.entries(next).sort((a, b) => String(b[1]?.at || '').localeCompare(String(a[1]?.at || ''))).slice(0, 300)
  return Object.fromEntries(entries)
}
