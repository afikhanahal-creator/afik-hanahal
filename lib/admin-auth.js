// Admin access, checked on the server (2026-11-24).
//
// Until now the admin password was written in the site's own code: in the login screen and in about thirty admin files,
// so it reached every visitor's browser, and every API compared the Bearer header with that same word. Now:
//   • The browser holds no password. The login screen sends what the person typed to POST /api/meta/admin-login, and gets
//     back a signed session (30 days), which every admin request sends as its Bearer.
//   • Every API accepts: a valid session; ADMIN_TOKEN from Vercel (server to server, the Render backend); and the
//     internal token the site's own cron uses (internalToken()).
//   • ADMIN_PASSWORD in Vercel is the password people type. While it is NOT set ("setup mode") the old password still
//     works, so nothing breaks on the day of the deploy. Once it is set, the old password is refused everywhere.
// Signing key: ADMIN_SESSION_SECRET, else the Supabase service key (a server secret that is always set).
// Tested in lib/admin-auth.test.mjs.
import crypto from 'crypto'
import { passwordCandidates } from './admin-login.js'
import { parseSub, allowed, actionOf } from './admin-roles.js'

// The old password is not in the code in any form. Until the switchover its sha256 sits in the database (app_settings
// "admin_legacy_sha256", RLS, read with the service key only), loaded once per instance. Delete that row, or set
// ADMIN_PASSWORD, and the old password is refused.
let legacyHash = null, legacyAt = 0, legacyP = null
export function loadLegacy() {
  if (legacyHash !== null && Date.now() - legacyAt < 10 * 60e3) return Promise.resolve(legacyHash)
  if (legacyP) return legacyP
  const url = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
  const key = String(process.env.SUPABASE_SERVICE_KEY || '')
  if (!url || !key) { legacyHash = ''; legacyAt = Date.now(); return Promise.resolve('') }
  legacyP = fetch(`${url}/rest/v1/app_settings?key=eq.admin_legacy_sha256&select=value`, { headers: { apikey: key, Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(4000) })
    .then(r => (r.ok ? r.json() : []))
    .then(rows => { const v = rows?.[0]?.value; legacyHash = typeof v === 'string' && /^[0-9a-f]{64}$/.test(v) ? v : ''; legacyAt = Date.now(); return legacyHash })
    .catch(() => { legacyHash = legacyHash || ''; legacyAt = Date.now(); return legacyHash })
    .finally(() => { legacyP = null })
  return legacyP
}
export function __setLegacyHashForTests(h) { legacyHash = h; legacyAt = Date.now() }
const SESSION_DAYS = 30

const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex')
const eq = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b))
  return x.length === y.length && crypto.timingSafeEqual(x, y)
}
const secret = () => String(process.env.ADMIN_SESSION_SECRET || process.env.SUPABASE_SERVICE_KEY || '').trim()
const b64u = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const sign = (payload) => b64u(crypto.createHmac('sha256', secret()).update(payload).digest())

export const setupMode = () => !String(process.env.ADMIN_PASSWORD || '').trim()
export const isLegacy = (s) => !!s && !!legacyHash && eq(sha256(s), legacyHash)

/* the password a person typed → true when it may log in */
// what was typed is forgiven the usual slips (spaces, the keyboard left on Hebrew, Caps Lock — passwordCandidates() in
// lib/admin-login.js); every candidate is compared in constant time and all of them are always compared
export async function passwordOk(pw) {
  const cands = passwordCandidates(pw)
  if (!cands.length) return false
  const want = String(process.env.ADMIN_PASSWORD || '').trim()
  if (want) return cands.map(c => eq(c, want)).some(Boolean)
  await loadLegacy()
  return cands.map(c => isLegacy(c)).some(Boolean)
}

/* a signed session: "s1.<sub>.<exp>.<sig>" */
export function makeSession(sub = 'admin', days = SESSION_DAYS) {
  if (!secret()) return ''
  const exp = Math.floor(Date.now() / 1000) + days * 86400
  const body = `s1.${String(sub).replace(/[^\w-]/g, '').slice(0, 32) || 'admin'}.${exp}`
  return `${body}.${sign(body)}`
}
/** a valid session's name ("admin", "server", "u-…") or '' */
export function sessionSubOf(tok) {
  const t = String(tok || '')
  const m = /^(s1\.([\w-]{1,32})\.(\d{10}))\.([\w-]{20,})$/.exec(t)
  if (!m || !secret()) return ''
  if (+m[3] < Date.now() / 1000) return ''
  return eq(sign(m[1]), m[4]) ? m[2] : ''
}
export function sessionOk(tok) {
  const sub = sessionSubOf(tok)
  if (!sub) return false
  const who = parseSub(sub)
  if (!who) return false
  return !!userOfSession(who)
}

// ── team users (app_settings.admin_users, lib/admin-roles.js) — loaded once per instance, refreshed every 30 s ──────────
// A session of a user who was switched off, deleted, or whose `ver` moved on (a new password, a new role) is refused.
let usersCache = null, usersAt = 0, usersP = null
export function loadUsers(force = false) {
  if (!force && usersCache && Date.now() - usersAt < 30e3) return Promise.resolve(usersCache)
  if (usersP) return usersP
  const url = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
  const key = String(process.env.SUPABASE_SERVICE_KEY || '')
  if (!url || !key) { usersCache = usersCache || []; usersAt = Date.now(); return Promise.resolve(usersCache) }
  usersP = fetch(`${url}/rest/v1/app_settings?key=eq.admin_users&select=value`, { headers: { apikey: key, Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(4000) })
    .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then(rows => { const v = rows?.[0]?.value; usersCache = Array.isArray(v) ? v : []; usersAt = Date.now(); return usersCache })
    .catch(() => { usersAt = Date.now() - 20e3; usersCache = usersCache || null; return usersCache })
    .finally(() => { usersP = null })
  return usersP
}
export function __setUsersForTests(list) { usersCache = list; usersAt = Date.now() }
export const cachedUsers = () => usersCache || []
/** the session's person → { id, name, role, owner, mustChange } | null */
export function userOfSession(who) {
  if (!who) return null
  if (who.owner) return { id: 'owner', name: 'מנהל ראשי', role: 'admin', owner: true }
  if (who.server) return { id: 'server', name: 'מערכת', role: 'admin', server: true }
  if (usersCache === null) return null                                  // the list couldn't be read: no team session is trusted
  const u = usersCache.find(x => x && String(x.id) === who.id)
  if (!u || u.active === false || (Number(u.ver) || 0) % 100000 !== who.ver) return null
  return { id: u.id, name: u.name, role: u.role, username: u.username, mustChange: !!u.mustChange }
}

// ── passwords of team users: scrypt, a salt each, compared in constant time ─────────────────────────────────────────────
export function hashPassword(pw) {
  const salt = crypto.randomBytes(16)
  const h = crypto.scryptSync(String(pw), salt, 32, { N: 16384, r: 8, p: 1 })
  return `s1$${salt.toString('base64')}$${h.toString('base64')}`
}
export function checkPassword(pw, stored) {
  const m = /^s1\$([^$]+)\$([^$]+)$/.exec(String(stored || ''))
  if (!m) return false
  const salt = Buffer.from(m[1], 'base64'), want = Buffer.from(m[2], 'base64')
  return passwordCandidates(pw).map(c => { const h = crypto.scryptSync(c, salt, 32, { N: 16384, r: 8, p: 1 }); return h.length === want.length && crypto.timingSafeEqual(h, want) }).some(Boolean)
}

/* the token the site's own cron sends to its own APIs (no expiry, never leaves the server) */
export function internalToken() {
  if (!secret()) return ''
  const body = 's1.server.9999999999'
  return `${body}.${sign(body)}`
}

/** who a credential belongs to → { id, name, role, owner?, server? } | null */
export function whoOfKey(key) {
  const k = String(key || '').trim()
  if (!k) return null
  const sub = sessionSubOf(k)
  if (sub) return userOfSession(parseSub(sub))
  const envTok = String(process.env.ADMIN_TOKEN || '').trim()
  if (envTok && eq(k, envTok) && (setupMode() || !isLegacy(envTok))) return { id: 'server', name: 'מערכת', role: 'admin', server: true }
  if (setupMode() && isLegacy(k)) return { id: 'owner', name: 'מנהל ראשי', role: 'admin', owner: true }
  return null
}
/* any credential an admin API accepts (the role is checked per request by gate()) */
export function adminKeyOk(key) { return !!whoOfKey(key) }
export const bearerOf = (req) => String(req?.headers?.authorization || '').replace(/^Bearer\s+/i, '').trim()
/** the request's person (Bearer, else ?key=) → { who, action, ok, why } — `ok` = this role may do this request */
export function gate(req, key = null) {
  const who = whoOfKey(key ?? bearerOf(req))
  if (!who) return { who: null, ok: false, why: '' }
  const action = actionOf(req)
  const a = allowed(who.role, { method: String(req?.method || 'GET').toUpperCase(), action, mustChange: !!who.mustChange })
  return { who, action, ok: a.ok, why: a.why || '' }
}
/** an admin request whose role may do it */
export const isAdminReq = (req) => { const g = gate(req); return !!g.who && g.ok }

// warm the cache, so a server-to-server call that still sends the old token works from the first request
if (setupMode()) loadLegacy()
loadUsers()

/* the Bearer this server sends to the old Render backend, which still checks its own copy of the token */
export const renderToken = () => String(process.env.RENDER_ADMIN_TOKEN || process.env.ADMIN_TOKEN || '').trim()

/** at the top of every API: load the team list, then refuse (403, in words) a logged-in person whose role may not do this
 *  request. A request with no admin credential passes through untouched (public endpoints decide for themselves). → true = answered */
export async function roleGate(req, res) {
  const key = bearerOf(req) || String(req?.query?.key || '')
  if (!key) return false
  if (sessionSubOf(key).startsWith('u-')) await loadUsers()
  const g = gate(req, key)
  if (g.who && !g.ok) { res.status(403).json({ ok: false, error: g.why || 'אין הרשאה לפעולה הזו', code: 'role', role: g.who.role }); return true }
  return false
}
