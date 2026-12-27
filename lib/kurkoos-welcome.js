// The welcome a Kurkoos Group site lead gets from the office WhatsApp (api/meta.js handleKurkoosLead). Tested in
// lib/kurkoos-welcome.test.mjs. It ends with the time question, like the office's own welcome templates.
// The topic as words a person would write. A form choice can arrive as { he, en } or as that object written out as JSON
// text; a vague choice ("אחר", "Other", "כללי") is no topic, and the message leaves "לגבי ..." out (owner, 2026-12-22: a
// welcome went out with {"en":"Other","he":"אחר"} in it).
const VAGUE = /^(?:אחר|אחרת|כללי|לא בטוח|other|general|none|-)$/i
export function topicWords(raw) {
  let v = raw
  if (typeof v === 'string' && /^\s*[{[]/.test(v)) { try { v = JSON.parse(v) } catch { v = '' } }
  if (Array.isArray(v)) v = v[0]
  if (v && typeof v === 'object') v = v.he || v.en || ''
  v = String(v || '').replace(/[\u0000-\u001f]/g, ' ').replace(/\b(?:https?:\/\/|www\.)\S+/gi, '').replace(/[{}\[\]"]/g, '').replace(/\s+/g, ' ').trim()
  return VAGUE.test(v) ? '' : v.slice(0, 60)
}
export function kurkoosWelcomeText({ name = '', topic = '' } = {}) {
  const first = String(name || '').trim().split(/\s+/)[0].replace(/[^\p{L}\p{M}'׳"-]/gu, '').slice(0, 30)
  const about = topicWords(topic)
  return `היי${first ? ` ${first}` : ''}, ראינו שהשארתם פרטים באתר של קבוצת קורקוס${about ? ` לגבי ${about}` : ''}.\nמתי נוח לכם שנדבר, היום או מחר?`
}

// ── A message that starts from the Kurkoos site's WhatsApp button (owner, 2026-12-20) ──────────────────────────────────
// The button opens the office chat with "שלום, הגעתי דרך האתר של קבוצת קורקוס וברצוני ליצור קשר." (kurkoos-group
// src/i18n/he.js waOpener). The person wrote first; the office line answers once with a short question about what they
// need, so whoever picks up the chat already knows. Sent by lib/automations.js onKurkoosSiteOpener.
const normHe = (s) => String(s || '').replace(/[\u200e\u200f\u202a-\u202e]/g, '').replace(/[״"׳']/g, '').replace(/\s+/g, ' ').trim()
export function isKurkoosSiteOpener(text) {
  const t = normHe(text)
  if (!t || t.length > 300) return false
  return /(?:באתר|מהאתר|דרך האתר)\s+של\s+(?:קבוצת\s+)?קורקוס/.test(t) || /kurkoos-group\.co\.il/i.test(t)
}
/** The owner's test, alone in the message, from any phone and any number of times (2026-12-25): "בדיקת כפתורים" sends the
 *  five choices in one message with buttons, or as a poll when Green refuses; "בדיקת בחירה" goes straight to the poll */
export const kurkoosTest = text => (/^בדיקת (כפתורים|בחירה)[.!]?$/.exec(normHe(text)) || [])[1] || ''
export function kurkoosSiteReplyText({ name = '' } = {}) {
  const first = String(name || '').trim().split(/\s+/)[0].replace(/^~/, '').replace(/[^\p{L}\p{M}'׳-]/gu, '').slice(0, 30)
  return [
    `היי${first ? ` ${first}` : ''}, תודה שפניתם לקבוצת קורקוס 🙂`,
    'כדי שנוכל לעזור בדיוק במה שצריך, במה מדובר?',
    '',
    '1. בניית בית פרטי או וילה על המגרש שלכם',
    '2. פיקוח בנייה',
    '3. רכישת בית באחד הפרויקטים שלנו',
    '4. מגרשים וקרקעות',
    '5. משהו אחר',
    '',
    'אפשר לענות במספר או במילים, ונחזור אליכם בהקדם.',
  ].join('\n')
}

// ── The same reply with buttons (owner, 2026-12-25: "like the big companies") ──────────────────────────────────────────
// Green API sendInteractiveButtonsReply (beta): at most 3 buttons of 25 characters, each can be tapped once. Two taps at
// most: what they need → one question about it → a thank-you the office continues from. Writing in words always works, and
// when Green refuses the buttons the numbered text above is sent instead (lib/automations.js onKurkoosSiteOpener).
const B = (id, text) => ({ id: `kk:${id}`, text })
export const KURKOOS_START = {
  body: 'במה נוכל לעזור?',
  buttons: [B('build', 'לבנות בית על המגרש שלי'), B('watch', 'פיקוח בנייה'), B('home', 'לקנות בית בפרויקט שלכם')],
}
// WhatsApp allows 3 buttons in a message, so the other two choices follow at once in a second one (owner, 2026-12-25)
export const KURKOOS_MORE = {
  body: 'אפשרויות נוספות:',
  footer: 'אפשר גם פשוט לכתוב לנו כאן',
  buttons: [B('plot', 'מגרשים וקרקעות'), B('other', 'משהו אחר')],
  text: 'מגרשים וקרקעות, או משהו אחר? פשוט כתבו לנו כאן.',   // when Green refuses only this one
}
export const KURKOOS_NEXT = {
  'kk:build': { body: 'מעולה. באיזה שלב אתם?', buttons: [B('build:start', 'רק מתחילים לתכנן'), B('build:plans', 'יש תוכניות או היתר'), B('build:plot', 'עדיין מחפשים מגרש')] },
  'kk:home': { body: 'בשמחה. מתי תרצו לעבור?', buttons: [B('home:soon', 'בהקדם'), B('home:year', 'בשנה הקרובה'), B('home:look', 'רק מתעניינים')] },
  'kk:plot': { body: 'בשמחה. במה מדובר?', buttons: [B('plot:build', 'מחפשים מגרש לבית'), B('plot:invest', 'מחפשים להשקעה'), B('plot:sell', 'יש לנו מגרש למכירה')] },
  // the first version's button, still on the phones of whoever got it
  'kk:buy': { body: 'בשמחה. מה אתם מחפשים?', buttons: [B('buy:home', 'בית בפרויקט שלכם'), B('buy:plot', 'מגרש לבנייה'), B('buy:open', 'עוד לא החלטנו')] },
  'kk:watch': { body: 'בשמחה. באיזה שלב הבנייה?', buttons: [B('watch:before', 'לפני תחילת הבנייה'), B('watch:during', 'באמצע הבנייה'), B('watch:end', 'לקראת מסירה')] },
}
const LAST = Object.values(KURKOOS_NEXT).flatMap(q => q.buttons)
const THANKS = 'תודה, קיבלנו. נחזור אליכם בהקדם.'
const OTHER = 'בשמחה. כתבו לנו כאן במה מדובר, ונחזור אליכם בהקדם.'
const firstName = name => String(name || '').trim().split(/\s+/)[0].replace(/^~/, '').replace(/[^\p{L}\p{M}'׳-]/gu, '').slice(0, 30)

export function kurkoosStart({ name = '' } = {}) {
  const first = firstName(name)
  return { ...KURKOOS_START, body: `היי${first ? ` ${first}` : ''}, תודה שפניתם לקבוצת קורקוס 🙂\n${KURKOOS_START.body}` }
}
/** All five choices in one message (owner, 2026-12-25: "all the buttons together") */
export const kurkoosOne = ({ name = '' } = {}) => ({ body: kurkoosStart({ name }).body, footer: KURKOOS_MORE.footer, buttons: [...KURKOOS_START.buttons, ...KURKOOS_MORE.buttons] })
/** A choice in a WhatsApp poll comes back as its words, without an id */
export const kurkoosIdOf = text => [...KURKOOS_START.buttons, ...KURKOOS_MORE.buttons].find(b => b.text === String(text || '').trim())?.id || ''
/** A tapped button → what to send: { body, buttons } (the next question), { text } (the end), or null (not our button) */
export function kurkoosAnswer(buttonId) {
  const id = String(buttonId || '')
  if (Object.hasOwn(KURKOOS_NEXT, id)) return { ...KURKOOS_NEXT[id], footer: 'אפשר גם לענות במילים' }
  if (id === 'kk:other') return { text: OTHER }
  if (LAST.some(b => b.id === id)) return { text: `${THANKS}\nאם תרצו, כתבו לנו כאן איפה הנכס ומה חשוב לכם, וכך נגיע מוכנים לשיחה.` }
  return null
}
/** Was this message sent by the flow above? A person of the office who wrote since has taken over, and the flow stops */
export const isKurkoosFlowText = text => {
  const t = String(text || '')
  return [THANKS, OTHER, KURKOOS_MORE.text].some(x => t.startsWith(x)) || (t.includes('▫️') && [KURKOOS_START, KURKOOS_MORE, ...Object.values(KURKOOS_NEXT)].some(q => t.includes(q.body)))
}
