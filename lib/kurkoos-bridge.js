// Between the office's WhatsApp line and the Kurkoos Group site (owner, 2026-12-27). Tested in lib/kurkoos-bridge.test.mjs.
//   1. Someone who writes from a WhatsApp button of the Kurkoos site becomes a lead on that site's board (POST /api/wa-lead
//      there), and the buttons they tap are added to it. Only those messages leave: every other chat stays here.
//   2. The Kurkoos admin asks for Google reviews from this line: /api/meta/kurkoos-send sends one text (it is stored like
//      every message, so it and the answer show in the chats), /api/meta/kurkoos-replies says who answered.
// Auth both ways: the token the two sites already share (KURKOOS_FINANCE_HOOK_TOKEN), never in the address.
import { isKurkoosSiteOpener, kurkoosAnswer, kurkoosIdOf, KURKOOS_START, KURKOOS_MORE, KURKOOS_NEXT } from './kurkoos-welcome.js'

const OFFICE = '972559811814', DAY = 24 * 3600e3
const LABELS = [...KURKOOS_START.buttons, ...KURKOOS_MORE.buttons, ...Object.values(KURKOOS_NEXT).flatMap(q => q.buttons || [])]

export function bridgeTarget(env = process.env) {
  const token = String(env.KURKOOS_FINANCE_HOOK_TOKEN || '').trim()
  let u
  try { u = new URL(String(env.KURKOOS_FINANCE_HOOK_URL || 'https://www.kurkoos-group.co.il/api/finance-whatsapp').trim()) } catch { return null }
  return token && u.protocol === 'https:' && !u.username ? { url: `${u.origin}/api/wa-lead`, token } : null
}

/** What this message tells the Kurkoos board: a new inquiry, a choice they tapped, or nothing */
export function leadEvent(row, button, now = Date.now()) {
  if (!row || row.direction !== 'in' || row.phone === OFFICE || !/^\d{10,15}$/.test(String(row.phone || ''))) return null
  const at = Date.parse(row.ts || '') || now
  if (now - at > DAY) return null
  const base = { id: String(row.id || '').slice(0, 120), phone: row.phone, name: String(row.sender_name || '').replace(/^~\s*/, '').slice(0, 120), at: new Date(at).toISOString() }
  if (button) {
    const id = button.poll ? kurkoosIdOf(button.text) : button.id
    if (!kurkoosAnswer(id)) return null
    return { ...base, kind: 'choice', text: String(LABELS.find(b => b.id === id)?.text || button.text || '').slice(0, 80) }
  }
  return isKurkoosSiteOpener(row.body) ? { ...base, kind: 'open', text: String(row.body).slice(0, 1000) } : null
}

export async function onKurkoosLead(row, button, { env = process.env, fetchImpl = fetch, now = Date.now(), wait = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
  const event = leadEvent(row, button, now)
  if (!event) return { skipped: 'not a Kurkoos inquiry' }
  const to = bridgeTarget(env)
  if (!to) return { skipped: 'not configured' }
  let error = ''
  // the board knows the message id, so a second try can never make a second lead
  for (let i = 0; i < 3; i++) {
    if (i) await wait(1500 * i)
    try {
      const r = await fetchImpl(to.url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${to.token}` }, body: JSON.stringify(event), redirect: 'error', signal: AbortSignal.timeout(9000) })
      if (r.ok) return { ok: true }
      error = `HTTP ${r.status}`
      if (r.status < 500) break
    } catch (e) { error = String(e?.name === 'TimeoutError' ? 'timeout' : e?.message || e).split(to.token).join('***') }
  }
  return { ok: false, error }
}

/** Did they ask to stop */
export const wantsOut = text => /(^|\s)(הסר|להסיר|תסירו|הסירו|stop|unsubscribe)(\s|[.!,]|$)|(אל|לא) (תשלחו|לשלוח|תפנו|מעוניי?נ|מעוניין)|תורידו אותי|תפסיקו/i.test(String(text || ''))
/** Who wrote to the line since their time: { phone: { at, out } }. The words themselves stay here */
export function repliesOf(rows, since = {}) {
  const out = {}
  for (const m of rows || []) {
    if (!(Date.parse(m.ts) > Date.parse(since[m.phone] || 0))) continue
    const cur = out[m.phone]
    out[m.phone] = { at: cur && cur.at > m.ts ? cur.at : m.ts, out: !!cur?.out || wantsOut(m.body) }
  }
  return out
}
/** A text the Kurkoos admin may send from the line: signed by the group (without the "הסר" line since 2026-12-27) */
export const mayText = text => { const t = String(text || ''); return t.length > 20 && t.length <= 1600 && /קורקוס|אפיק הנחל/.test(t) }
/** The send ended without a clear answer: the message may be out (sendText's words for it) */
export const unclear = error => /לא ענה בזמן|timeout|aborted|fetch failed|socket|ECONN|terminated/i.test(String(error || ''))
