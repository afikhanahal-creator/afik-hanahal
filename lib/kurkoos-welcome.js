// The welcome a Kurkoos Group site lead gets from the office WhatsApp (api/meta.js handleKurkoosLead). Tested in
// lib/kurkoos-welcome.test.mjs. It ends with the time question, like the office's own welcome templates.
export function kurkoosWelcomeText({ name = '', topic = '' } = {}) {
  const first = String(name || '').trim().split(/\s+/)[0].replace(/[^\p{L}\p{M}'׳"-]/gu, '').slice(0, 30)
  const about = String(topic || '').replace(/[\u0000-\u001f]/g, ' ').replace(/\b(?:https?:\/\/|www\.)\S+/gi, '').replace(/\s+/g, ' ').trim().slice(0, 60)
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
