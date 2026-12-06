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
    setAdminUser(j.user || null)
    return { ok: true, setup: !!j.setup, user: j.user || null, mustChange: !!j.user?.mustChange }
  } catch { return { ok: false, error: 'network' } }
}
export const adminLogin = (password, username = '') => login({ password: String(password || ''), ...(String(username || '').trim() ? { username: String(username).trim() } : {}) })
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

// who is logged in on this browser (name, role) — what the server said at the last login / session check
const USER_KEY = 'afik_admin_user'
export function adminUser() { try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null') } catch { return null } }
export function setAdminUser(u) { try { if (u) localStorage.setItem(USER_KEY, JSON.stringify(u)); else localStorage.removeItem(USER_KEY) } catch {} ; try { window.dispatchEvent(new CustomEvent('afik:admin-user', { detail: u })) } catch {} }
// a team member picks their own password → { ok } | { ok:false, error }
export async function changePassword(password, current = '') {
  try {
    const r = await fetch('/api/meta/admin-password', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` }, body: JSON.stringify({ password, current }), signal: AbortSignal.timeout(20000) })
    const j = await r.json().catch(() => ({}))
    if (!r.ok || !j.ok) return { ok: false, error: j.error || `HTTP ${r.status}`, code: j.code }
    try { localStorage.setItem(KEY, j.token) } catch {}
    setAdminUser(j.user || null)
    return { ok: true }
  } catch { return { ok: false, error: 'אין חיבור לשרת' } }
}

// is the session this browser holds still valid? → true / false / null (couldn't ask: offline)
export async function checkSession() {
  const t = adminToken()
  if (!t) return false
  try {
    const r = await fetch('/api/meta/admin-session', { headers: { Authorization: `Bearer ${t}` }, cache: 'no-store', signal: AbortSignal.timeout(8000) })
    if (!r.ok) return null
    const j = await r.json().catch(() => null)
    if (j?.ok === true && j.user) setAdminUser(j.user)
    return j?.ok === true ? true : j?.ok === false ? false : null
  } catch { return null }
}

export function adminLogout() {
  try { localStorage.removeItem(KEY); localStorage.removeItem(USER_KEY) } catch {}
}
