// Users and permissions for the admin (2026-12-06 — the office: "improve the login"; before this one password let anyone do
// everything). Pure rules, shared by the server (lib/admin-auth.js checks every request) and the screen
// (src/TeamUsersTab.jsx shows what each role may do). Tested in lib/admin-roles.test.mjs.
//
// Who logs in:
//   • the owner — the main password (ADMIN_PASSWORD in Vercel, or the old one in setup mode) → role admin, user "owner";
//   • a team member — their own username + password (app_settings.admin_users, the password kept only as a scrypt hash) → their role.
// A session carries the user and the role in its signed name (s1.u-<id>-<role>-<ver>.<exp>.<sig>); raising a user's `ver`
// (a new password, a role change, switching them off) ends their old sessions on the next request.

export const ROLES = {
  admin: { he: 'מנהל ראשי', desc: 'הכל, כולל ניהול המשתמשים וההגדרות', rank: 4 },
  manager: { he: 'מנהל משרד', desc: 'הכל חוץ מניהול המשתמשים', rank: 3 },
  editor: { he: 'עורך', desc: 'עבודה יומיומית: לידים, צ׳אטים, נכסים, מסמכים ושיווק. בלי מחיקות ובלי הגדרות מערכת', rank: 2 },
  viewer: { he: 'צופה', desc: 'צפייה בלבד, בלי שום שינוי ובלי שליחת הודעות', rank: 1 },
}
export const ROLE_IDS = Object.keys(ROLES)
const SHORT = { admin: 'ad', manager: 'mg', editor: 'ed', viewer: 'vw' }
const LONG = Object.fromEntries(Object.entries(SHORT).map(([k, v]) => [v, k]))

/** the session's name: "u-<id>-<role short>-<ver>" (≤ 32 [\w-]) — "admin" is the owner */
export function sessionSub(user) {
  if (!user) return 'admin'
  return `u-${String(user.id).replace(/[^a-z0-9]/gi, '').slice(0, 12)}-${SHORT[user.role] || 'vw'}-${Math.max(0, Number(user.ver) || 0) % 100000}`
}
/** the session's name back → { owner } | { id, role, ver } | null */
export function parseSub(sub) {
  const s = String(sub || '')
  if (s === 'admin') return { owner: true, id: 'owner', role: 'admin', ver: 0 }
  if (s === 'server') return { server: true, id: 'server', role: 'admin', ver: 0 }
  const m = /^u-([a-z0-9]{1,12})-([a-z]{2})-(\d{1,5})$/i.exec(s)
  if (!m || !LONG[m[2]]) return null
  return { id: m[1], role: LONG[m[2]], ver: Number(m[3]) }
}

// ── what each role may do ──────────────────────────────────────────────────────────────────────────────────────────
// An "action" is where a request goes: the /api/meta/<action> name, or "<api>:<op>" for the other APIs
// ("contacts:GET", "properties:remove", …). Reads are GET; a few reads are POSTs (they send a body) and are listed.
export const READ_POSTS = new Set(['admin-session', 'chat-history', 'chat-avatars', 'ga4-dash', 'ga4-property-test', 'seo-ga', 'docs-preview', 'lead-research-preview',
  'chat-status', 'mkt-accounts', 'mkt-state', 'ads-list', 'assets', 'chat-updates', 'chat-waiting', 'chat-last', 'social-threads', 'social-wa', 'social-thread', 'chat-list'])
// destructive: an editor may not
const DESTRUCTIVE = /(^|[-:])(delete|remove|purge|trash|disconnect|wipe|unsub)([-:]|$)|social-wa-hide|chat-delete/
// system settings and users: an editor may not; users: only the main admin
const SETTINGS = new Set(['auto-config', 'agent-settings', 'connections-token', 'connections-page', 'docs-settings', 'booking-settings', 'booking-connect', 'booking-disconnect', 'docs-drive-connect', 'docs-drive-disconnect', 'seo-gsc-connect', 'seo-gsc-disconnect', 'seo-pilot', 'seo-pilot-action',
  'lead-email-routes', 'media-replace', 'ga4-property', 'social-page', 'connect', 'wa-fix', 'chat-settings', 'docs-agent-signature', 'seo-ai-queries', 'auto-project-chat',
  'ads-settings', 'market-settings', 'market-refresh-settings', 'market-refresh-now', 'market-price', 'market-photos', 'market-job-edit', 'ads-guard', 'properties:snapshot', 'properties:shrink', 'properties:recache', 'properties:slim', 'wa-intel-settings', 'ai-usage'])
const USERS = /^admin-users/

/** may this role do this? → { ok, why } (why = words for the screen) */
// a person may always do these for themselves (log in, see who they are, pick their own password)
export const SELF = new Set(['admin-login', 'admin-login-link', 'admin-session', 'admin-password'])
export function allowed(role, { method = 'GET', action = '', mustChange = false } = {}) {
  const r = ROLES[role] ? role : 'viewer'
  const a = String(action || '')
  if (SELF.has(a)) return { ok: true }
  if (mustChange) return { ok: false, why: 'צריך קודם לבחור סיסמה אישית' }
  const read = method === 'GET' || method === 'HEAD' || method === 'OPTIONS' || READ_POSTS.has(a)
  if (USERS.test(a) && !(read && a === 'admin-users-me')) {
    if (r === 'admin') return { ok: true }
    return { ok: false, why: 'ניהול המשתמשים פתוח רק למנהל הראשי' }
  }
  if (r === 'admin' || r === 'manager') return { ok: true }
  if (read) return { ok: true }
  if (r === 'viewer') return { ok: false, why: 'למשתמש צופה אין הרשאה לשנות או לשלוח' }
  // editor
  if (method === 'DELETE' || DESTRUCTIVE.test(a)) return { ok: false, why: 'מחיקה פתוחה למנהלים בלבד' }
  if (SETTINGS.has(a)) return { ok: false, why: 'הגדרות המערכת פתוחות למנהלים בלבד' }
  return { ok: true }
}

/** the action of a request, from its URL: /api/meta/<x> → x · /api/properties?remove=1 → properties:remove · /api/contacts → contacts:<METHOD> */
export function actionOf(req) {
  const q = req?.query || {}
  if (q._path) return String(q._path).replace(/^\/+/, '')
  let u
  try { u = new URL(req?.url || '/', 'http://x') } catch { return '' }
  const m = /^\/api\/([a-z-]+)(?:\/([a-z0-9-]+))?/i.exec(u.pathname)
  if (!m) return ''
  if (m[1] === 'meta') return m[2] || ''
  if (m[1] === 'seller-form') return `seller-form:${String(u.searchParams.get('action') || q.action || req?.method || 'GET')}`
  const ops = ['remove', 'restore', 'upsert', 'changed', 'snapshot', 'slim', 'shrink', 'recache', 'trash', 'restore']
  const op = ops.find(k => u.searchParams.has(k))
  return `${m[1]}:${op || req?.method || 'GET'}`
}

// ── the stored users ────────────────────────────────────────────────────────────────────────────────────────────────
export const MAX_USERS = 40
export const cleanUsername = s => String(s || '').trim().toLowerCase().replace(/\s+/g, '.').replace(/[^a-z0-9._@-]/g, '').slice(0, 40)
export function cleanUserInput(u = {}, { existing = [], id = '' } = {}) {
  const errors = []
  const name = String(u.name || '').replace(/\s+/g, ' ').trim().slice(0, 60)
  const username = cleanUsername(u.username)
  const role = ROLES[u.role] ? u.role : 'editor'
  if (!name) errors.push('חסר שם')
  if (username.length < 3) errors.push('שם המשתמש קצר מדי (לפחות 3 תווים, באנגלית)')
  if (existing.some(x => x.username === username && x.id !== id)) errors.push('שם המשתמש תפוס')
  const phone = String(u.phone || '').replace(/[^\d+]/g, '').slice(0, 16)
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(u.email || '').trim()) ? String(u.email).trim().toLowerCase().slice(0, 80) : ''
  return { errors, value: { name, username, role, phone, email } }
}
/** a new password must be a real one */
export function passwordProblem(pw, { username = '' } = {}) {
  const p = String(pw || '')
  if (p.length < 8) return 'לפחות 8 תווים'
  if (!/[a-zA-Zא-ת]/.test(p) || !/\d/.test(p)) return 'אותיות וגם ספרות'
  if (username && p.toLowerCase().includes(username.toLowerCase())) return 'בלי שם המשתמש בתוך הסיסמה'
  if (/^(12345678|password|afikhanahal|qwerty)/i.test(p)) return 'סיסמה נפוצה מדי'
  return ''
}
/** a temporary password to hand over (the user picks their own at the first login): 3 words-ish + digits, no look-alikes */
export function tempPassword(bytes) {
  const A = 'abcdefghjkmnpqrstuvwxyz', D = '23456789'
  const b = [...bytes]
  const part = (n, s) => Array.from({ length: n }, (_, i) => s[b[(i + n * 3) % b.length] % s.length]).join('')
  return `${part(4, A)}-${part(4, A)}-${part(3, D)}${part(1, A).toUpperCase()}`
}
/** what the screen may see of a user (never the hash) */
export const publicUser = u => (u ? { id: u.id, name: u.name, username: u.username, role: u.role, phone: u.phone || '', email: u.email || '', active: u.active !== false,
  mustChange: !!u.mustChange, createdAt: u.createdAt || null, lastLogin: u.lastLogin || null, lastIp: u.lastIp || '' } : null)
