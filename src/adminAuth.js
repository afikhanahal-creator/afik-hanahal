// The admin session, from POST /api/meta/admin-login (lib/admin-auth.js). The password is checked on the server and never
// lives in the site's code: the browser keeps only the signed session it got back (30 days), in localStorage.
const KEY = 'afik_admin_token'

export function adminToken() {
  try { return localStorage.getItem(KEY) || '' } catch { return '' }
}

// { Authorization } with the session read at the moment of the request (works with spread and as a headers object)
export const AUTH_HEADER = { get Authorization() { return `Bearer ${adminToken()}` } }

// → { ok, setup } · { ok:false, error: 'wrong' (left = tries left) | 'too_many' (waitMin) | 'server' | 'network' }
async function login(body) {
  try {
    const r = await fetch('/api/meta/admin-login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) })
    const j = await r.json().catch(() => ({}))
    if (r.status === 429) return { ok: false, error: 'too_many', waitMin: j.waitMin || 15 }
    if (r.status === 410) return { ok: false, error: 'link', why: j.why || 'unknown' }
    if (r.status === 401) return { ok: false, error: 'wrong', left: Number.isFinite(j.left) ? j.left : null }
    if (!r.ok || !j.ok || !j.token) return { ok: false, error: 'server', status: r.status }
    try { localStorage.setItem(KEY, j.token) } catch {}
    return { ok: true, setup: !!j.setup }
  } catch { return { ok: false, error: 'network' } }
}
export const adminLogin = password => login({ password: String(password || '') })
export const adminLoginWithLink = code => login({ link: String(code || '') })

// a one-time login link to the office's own WhatsApp line + email → { ok, whatsapp, email, minutes } · { ok:false, error, waitSec }
export async function requestLoginLink() {
  try {
    const r = await fetch('/api/meta/admin-login-link', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(30000) })
    const j = await r.json().catch(() => ({}))
    if (r.ok && j.ok) return { ok: true, whatsapp: !!j.whatsapp, email: !!j.email, minutes: j.minutes || 20 }
    return { ok: false, error: j.error === 'wait' ? 'wait' : r.status === 429 ? (j.error === 'day' ? 'day' : 'too_many') : 'not_sent', waitSec: j.waitSec || 0, waitMin: j.waitMin || 0 }
  } catch { return { ok: false, error: 'network' } }
}

// is the session this browser holds still valid? → true / false / null (couldn't ask: offline)
export async function checkSession() {
  const t = adminToken()
  if (!t) return false
  try {
    const r = await fetch('/api/meta/admin-session', { headers: { Authorization: `Bearer ${t}` }, cache: 'no-store', signal: AbortSignal.timeout(8000) })
    if (!r.ok) return null
    const j = await r.json().catch(() => null)
    return j?.ok === true ? true : j?.ok === false ? false : null
  } catch { return null }
}

export function adminLogout() {
  try { localStorage.removeItem(KEY) } catch {}
}
