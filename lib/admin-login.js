// Logging in to the admin (2026-12-06 — the office: "for some reason it won't let me in, improve the login").
// Pure rules, tested in lib/admin-login.test.mjs; the server side is handleAdminLogin in api/meta.js.
//
//  • What a person types is forgiven the usual slips: spaces before / after, the keyboard left on Hebrew (the same keys
//    in the English layout: "ךםעןמ" → "login"), Caps Lock (every letter's case flipped). Each is one more candidate
//    compared in constant time — never a weaker comparison.
//  • A login link to the office's own phone / email, for a password that is lost or refused: a random one-time code
//    (only its hash is kept), 20 minutes, one use. Anyone may ask for one, but it only ever goes to the office's own
//    WhatsApp line and Gmail, never to an address the request names.

// the standard Israeli keyboard (SI-1452): the Hebrew letter → the English key under it
const HE_KEYS = {
  'ש': 'a', 'נ': 'b', 'ב': 'c', 'ג': 'd', 'ק': 'e', 'כ': 'f', 'ע': 'g', 'י': 'h', 'ן': 'i', 'ח': 'j', 'ל': 'k', 'ך': 'l',
  'צ': 'm', 'מ': 'n', 'ם': 'o', 'פ': 'p', '/': 'q', 'ר': 'r', 'ד': 's', 'א': 't', 'ו': 'u', 'ה': 'v', "'": 'w', 'ס': 'x',
  'ט': 'y', 'ז': 'z', 'ף': ';', ',': "'", 'ת': ',', 'ץ': '.', '.': '/',
}
const HE_RE = /[א-ת]/
export const hasHebrew = s => HE_RE.test(String(s || ''))

/** "ךםעןמ123" → "login123": what the same keys type in the English layout (only for a text with Hebrew letters in it) */
export function heToEn(s) {
  const t = String(s || '')
  if (!hasHebrew(t)) return t
  return [...t].map(ch => HE_KEYS[ch] ?? ch).join('')
}
/** Caps Lock: every letter's case flipped */
export const swapCase = s => [...String(s || '')].map(c => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase())).join('')

/** every reading of what was typed, the exact one first, no repeats, at most 6 */
export function passwordCandidates(pw) {
  const raw = String(pw ?? '')
  if (!raw) return []
  const t = raw.trim()
  const out = [raw, t]
  if (hasHebrew(t)) out.push(heToEn(t))
  for (const x of [...out]) if (/[a-zA-Z]/.test(x)) out.push(swapCase(x))
  return [...new Set(out.filter(Boolean))].slice(0, 6)
}

/** what the person typed, said back in words when the server refused it (never the password itself) */
export function typingHints(pw, { caps = false } = {}) {
  const s = String(pw || ''), hints = []
  if (hasHebrew(s)) hints.push('hebrew')
  if (caps) hints.push('caps')
  if (s !== s.trim()) hints.push('spaces')
  return hints
}

// ── rate limit: 10 tries per 15 minutes per address ─────────────────────────────────────────────────────────────
export const LOGIN_LIMIT = { tries: 10, windowMs: 15 * 60e3 }
/** → { ok, left, waitMs } and the record to keep; `fail` counts a refused try */
export function rateCheck(rec, now = Date.now(), { fail = false } = {}) {
  let r = rec && now - rec.at < LOGIN_LIMIT.windowMs ? { ...rec } : { n: 0, at: now }
  if (fail) r = { ...r, n: r.n + 1 }
  const left = Math.max(0, LOGIN_LIMIT.tries - r.n)
  return { ok: left > 0, left, waitMs: left > 0 ? 0 : Math.max(0, r.at + LOGIN_LIMIT.windowMs - now), rec: r }
}

// ── one-time login links ───────────────────────────────────────────────────────────────────────────────────────
export const LINK_MINUTES = 20
export const LINK_GAP_MS = 60e3          // one link a minute
export const LINK_DAY_MAX = 12           // and at most 12 a day
const ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789'
/** a random code from bytes (crypto.randomBytes in the server): 24 letters / digits without look-alikes, ~118 bits */
export function codeFromBytes(bytes) {
  return [...bytes].slice(0, 24).map(b => ALPHA[b % ALPHA.length]).join('')
}
export const cleanCode = c => String(c || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 40)

/** the stored list, without what expired more than a day ago */
export function pruneLinks(list, now = Date.now()) {
  return (Array.isArray(list) ? list : []).filter(x => x && typeof x.h === 'string' && x.exp > now - 86400e3).slice(-40)
}
/** may a new link be sent now? → { ok, why } */
export function canSendLink(list, now = Date.now()) {
  const l = pruneLinks(list, now).filter(x => !x.invite)
  const last = l.reduce((m, x) => Math.max(m, x.at || 0), 0)
  if (now - last < LINK_GAP_MS) return { ok: false, why: 'wait', waitMs: LINK_GAP_MS - (now - last) }
  if (l.filter(x => now - (x.at || 0) < 86400e3).length >= LINK_DAY_MAX) return { ok: false, why: 'day' }
  return { ok: true }
}
/** add a new link's hash → the list to store */
export function addLink(list, hash, now = Date.now(), by = '', { uid = '', minutes = LINK_MINUTES } = {}) {
  return [...pruneLinks(list, now), { h: hash, at: now, exp: now + minutes * 60e3, used: 0, by: String(by).slice(0, 40), ...(uid ? { uid: String(uid).slice(0, 16), invite: 1 } : {}) }]
}
export const INVITE_HOURS = 72
/** use a link (by its code's hash): valid = known, not used, not expired → { ok, why, list } */
export function useLink(list, hash, now = Date.now()) {
  const l = pruneLinks(list, now)
  const i = l.findIndex(x => x.h === hash)
  if (i < 0) return { ok: false, why: 'unknown', list: l }
  if (l[i].used) return { ok: false, why: 'used', list: l }
  if (l[i].exp < now) return { ok: false, why: 'expired', list: l }
  const next = l.slice(); next[i] = { ...l[i], used: now }
  return { ok: true, list: next, uid: l[i].uid || '' }
}

/** the WhatsApp text to the office */
export function linkMessage(url, { minutes = LINK_MINUTES, ip = '' } = {}) {
  return [
    'קישור כניסה למערכת הניהול של אפיק הנחל',
    '',
    url,
    '',
    `הקישור פותח את המערכת פעם אחת ותקף ל-${minutes} דקות.`,
    'אם לא ביקשתם אותו, אל תפתחו אותו ואל תעבירו אותו לאיש.' + (ip ? `\n(הבקשה נשלחה מכתובת ${ip})` : ''),
  ].join('\n')
}
export function linkEmail(url, { minutes = LINK_MINUTES } = {}) {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
  const f = 'font-family:Rubik,Arial,Helvetica,sans-serif'
  return {
    subject: 'קישור כניסה למערכת הניהול – אפיק הנחל',
    text: linkMessage(url, { minutes }),
    html: `<div dir="rtl" style="${f};background:#F6F4EF;padding:24px"><table role="presentation" width="100%" style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #E6E1D6;border-radius:14px"><tr><td dir="rtl" style="${f};padding:28px;text-align:right;direction:rtl;color:#1B1D2A">
<div style="${f};font-size:18px;font-weight:700;margin:0 0 10px">קישור כניסה למערכת הניהול</div>
<p dir="rtl" style="${f};margin:0 0 18px;line-height:1.7;font-size:15px">ביקשתם להיכנס למערכת בלי סיסמה. הכפתור פותח את המערכת פעם אחת ותקף ל-${minutes} דקות.</p>
<table role="presentation" align="center"><tr><td style="background:#2F3A8F;border-radius:10px"><a href="${esc(url)}" style="${f};display:inline-block;padding:12px 28px;color:#fff;font-weight:700;text-decoration:none;font-size:15px">כניסה למערכת</a></td></tr></table>
<p dir="rtl" style="${f};margin:18px 0 0;line-height:1.6;font-size:13px;color:#6B6658">אם לא ביקשתם את הקישור, אל תפתחו אותו ואל תעבירו אותו לאיש.</p>
</td></tr></table></div>`,
  }
}

/** the WhatsApp text of an invitation to a team member */
export function inviteMessage(url, name = '', { hours = INVITE_HOURS } = {}) {
  return [`היי${name ? ` ${String(name).split(' ')[0]}` : ''}, נפתח לכם חשבון במערכת הניהול של אפיק הנחל.`, '', 'הקישור הזה מכניס אתכם פעם אחת, ושם בוחרים סיסמה אישית:', url, '',
    `הקישור תקף ל-${hours} שעות. מעכשיו נכנסים בכתובת https://www.afikhanahal.co.il/admin-panel עם שם המשתמש והסיסמה שבחרתם.`].join('\n')
}
