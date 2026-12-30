// The summary of a lesson that the Kurkoos academy sends to a student goes out from this office's Gmail (owner, 2026-12-30: "connected to the
// mail of Afik Hanahal and sent from there"). The same account and app password that already send the lead mails. Tested in lib/kurkoos-mail.test.mjs.
//   POST /api/meta/kurkoos-mail with the token the two sites share: { check: true } → { ok, from } · { to, name, subject, text, html, file, fileName } → { ok }
// It is a narrow door: one address, a summary of a lesson by its subject, and one real PDF. Nothing else can be sent through it.
const MAIL = /^[^\s@<>",;:()[\]\\]+@[^\s@<>",;:()[\]\\]+\.[^\s@<>",;:()[\]\\]{2,}$/, MAX = 3e6
export const mailReady = (env = process.env) => ({ user: String(env.GMAIL_USER || '').trim().toLowerCase(), pass: String(env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '') })

/** The letter as nodemailer takes it, or what is wrong with it */
export function letterOf(b, user) {
  const one = (v, n) => String(v || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, n), to = one(b?.to, 200), subject = one(b?.subject, 200)
  if (!MAIL.test(to)) return { error: 'bad address' }
  if (!/^סיכום שיעור \d{1,3}: ./.test(subject)) return { error: 'not a summary' }
  if (typeof b.html !== 'string' || typeof b.text !== 'string' || b.html.length > 200_000 || !b.text.trim()) return { error: 'bad letter' }
  const file = Buffer.from(String(b.file || ''), 'base64')
  if (file.length < 100 || file.length > MAX || file.subarray(0, 5).toString() !== '%PDF-') return { error: 'bad file' }
  return { mail: { from: { name: 'Kurkoos Academy', address: user }, to: { name: one(b.name, 80), address: to }, subject, text: b.text.slice(0, 20_000), html: b.html, attachments: [{ filename: one(b.fileName, 120).replace(/[\\/:*?"<>|]/g, '') || 'lesson.pdf', content: file, contentType: 'application/pdf' }] } }
}
/** Sends once. `maybe` when the end was not clear: the letter may be out, and the caller never sends it again by itself */
export async function sendLetter(b, { env = process.env, transport } = {}) {
  const { user, pass } = mailReady(env)
  if (!user || !pass) return { ok: false, error: 'not configured' }
  if (b?.check) return { ok: true, from: user }
  const { mail, error } = letterOf(b, user)
  if (error) return { ok: false, bad: true, error }
  try {
    const t = transport || (await import('nodemailer')).default.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user, pass }, connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 20_000 })
    await t.sendMail(mail)
    return { ok: true, from: user }
  } catch (e) {
    // refused before the letter was given (sign-in, no connection, the address) is a clear no; anything later is not
    const clear = ['EAUTH', 'EENVELOPE', 'ECONNECTION', 'EDNS'].includes(e?.code) || (e?.code === 'ETIMEDOUT' && e?.command === 'CONN') || (e?.responseCode >= 400)
    return { ok: false, maybe: !clear, error: e?.code === 'EAUTH' ? 'auth' : e?.code === 'EENVELOPE' ? 'address' : 'failed' }
  }
}
