// What a client's WhatsApp message asks, and which ready answers fit it (the templates window on a phone, 2026-12-30: "make it clear what we are answering").
// Words only, no AI: a message that asks nothing we know offers nothing, and a question without a known answer offers "נבדוק את זה ונחזור".
import { sameProject } from '../../lib/automations-shared.js'

// question id = the property answers' id (lib/property-library.js)
const ASKS = [
  ['sqm', /למטר|למ"ר|per (sqm|meter)/],
  ['flexible', /גמיש|הנחה|מו"מ|משא ומתן|לרדת במחיר|negotia|flexible/],
  ['price', /מחיר|כמה (זה )?(עולה|עולים|מבקשים|רוצים)|מה העלות|בכמה|how much|price/],
  ['available', /רלוונטי|אקטואלי|עדיין (קיים|פנוי|פנויה|למכירה|להשכרה|זמין|זמינה)|(עוד|מה) פנוי|יש עוד|available/],
  ['size', /גודל הדירה|מה הגודל|כמה (מטר|מ"ר|חדרים)|מה השטח|\d+ חדרים|how (big|many rooms)|size/],
  ['floor', /קומה|קומות|floor/],
  ['parking', /חני|parking/],
  ['outdoor', /מרפסת|גינה|חצר|balcony|garden/],
  ['features', /מעלית|ממ"ד|מחסן|מיזוג|elevator|storage/],
  ['entry', /כניסה|להיכנס|אכלוס|איכלוס|מסירה|מתי נכנסים|move.?in/],
  ['condition', /מצב הנכס|מה המצב של ה(דירה|בית|נכס)|משופצ|שיפוץ|condition|renovat/],
  ['directions', /כיוונ|נוף|\bview\b/],
  ['plot', /(גודל|שטח) המגרש|כמה דונם|plot size/],
  ['costs', /ארנונה|ועד בית|building fee/],
  ['zoning', /ייעוד|זכויות בנ|תב"ע|היתר|zoning|permit/],
  ['gush', /גוש|חלקה/],
  ['where', /איפה|כתובת|מיקום|באיזה (רחוב|אזור)|where|address|location/],
  ['photos', /תמונ|סרטו|הדמי|photo|picture|video/],
  ['details', /פרטים|תוכנית|תוכניות|תכנית|תכניות|מידע|details|information|plans/],
  ['visit', /לראות|לבקר|ביקור|סיור|visit|see (it|the)/],
]
const plain = s => String(s || '').replace(/[״“”]/g, '"').replace(/[׳’]/g, "'").toLowerCase()

/** The questions in a message, in the order they were asked */
export function asksOf(text) {
  // "ראיתי את התמונות", "תודה על הפרטים" tell, they don't ask
  const s = plain(text).replace(/(ראיתי|ראינו|קיבלתי|קיבלנו|תודה על|i saw|i got|thanks for)[^.?!,\n]*/g, m => ' '.repeat(m.length)), hits = []
  for (const [id, re] of ASKS) { const m = re.exec(s); if (m) hits.push([m.index, id]) }
  const ids = hits.sort((a, b) => a[0] - b[0]).map(x => x[1])
  return ids.includes('sqm') ? ids.filter(x => x !== 'price') : ids
}

/** The message(s) we are answering: everything they wrote since our last one, else their last message (already answered) */
export function openMessage(msgs) {
  const list = (msgs || []).filter(m => m && (m.direction === 'in' || m.direction === 'out') && m.kind !== 'reactionMessage')
  const lastOut = list.reduce((n, m, i) => (m.direction === 'out' ? i : n), -1)
  const open = list.slice(lastOut + 1)
  const pick = open.length ? open : list.filter(m => m.direction === 'in').slice(-1)
  if (!pick.length) return null
  const texts = pick.map(m => String(m.message || '').trim()).filter(Boolean)
  return { waiting: open.length > 0, text: texts.slice(-4).join('\n'), n: pick.length, at: pick[pick.length - 1].created_at || '' }
}

/** Up to `max` templates of the lead's own project that answer the message */
export function answersFor(text, templates, project, max = 4) {
  const asks = asksOf(text); if (!asks.length || !project) return []
  const own = (templates || []).filter(x => x.project && sameProject(x.project, project)), out = []
  const add = x => { if (x && !out.includes(x)) out.push(x) }
  let missing = false
  for (const id of asks) {
    const ready = own.find(x => x.pid && String(x.id).endsWith(`_${id}`)), ours = own.find(x => !x.pid && asksOf(x.he_title).includes(id))
    add(ready); add(ours); if (!ready && !ours) missing = true
  }
  if (missing) add(own.find(x => x.pid && String(x.id).endsWith('_check')))
  return out.slice(0, max)
}
