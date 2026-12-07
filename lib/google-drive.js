// Google Drive for the documents module — a SYNC TARGET only (the database and the private bucket stay the source of truth):
// every sent PDF, every signed PDF and every uploaded template is also filed in the office's own Drive, in a fixed tree
//   Afik HaNahal / Documents / Projects / <project> / { Sent Documents, Signed Documents }   (General/ for a document without a project)
//   Afik HaNahal / Documents / Templates · Archived
// The same Google OAuth client as the calendar (GOOGLE_OAUTH_CLIENT_ID / _SECRET, the booking callback URL) with the
// `drive.file` scope — the app sees only the files it created, nothing else in the Drive. The refresh token is kept in
// app_settings.google_drive (service role only), never in code or in the browser. Enable "Google Drive API" in the same
// Google Cloud project before connecting.
import { getSetting, putSetting } from './automations.js'
import { sign, tokenCall, emailOf, REDIRECT_URI, oauthReady } from './google-calendar.js'

const KEY = 'google_drive'
const SCOPES = ['https://www.googleapis.com/auth/drive.file', 'openid', 'email']
const API = 'https://www.googleapis.com'
// Google answers 403 when the "Google Drive API" isn't enabled in the OAuth client's Cloud project (the calendar's) —
// the token works, every call fails. → { kind: 'api-off', link } (the page that enables it, with the project's number),
// { kind: 'auth' } for a refused / expired token, else { kind: 'other' }. Pure, tested.
export function driveErrorInfo(status, body = {}) {
  const e = body?.error || {}
  const text = `${e.message || ''} ${JSON.stringify(e.details || e.errors || [])}`
  if (status === 403 && /SERVICE_DISABLED|accessNotConfigured|has not been used in project|is disabled/i.test(text)) {
    const m = /(https:\/\/console\.(?:developers|cloud)\.google\.com\/apis\/[^\s"']+)/.exec(text)
    const proj = /project[^\d]{0,12}(\d{5,})/i.exec(text)
    const link = m ? m[1] : `https://console.cloud.google.com/apis/library/drive.googleapis.com${proj ? `?project=${proj[1]}` : ''}`
    return { kind: 'api-off', link }
  }
  if (status === 401 || e.status === 'UNAUTHENTICATED') return { kind: 'auth' }
  return { kind: 'other' }
}
export const API_OFF_TEXT = 'ה-Google Drive API לא מופעל בפרויקט של Google. לחצו "הפעלת ה-API", אשרו (Enable), וחזרו לכאן ללחוץ "בדיקת החיבור".'
export const FOLDER_MIME = 'application/vnd.google-apps.folder'

// ── OAuth (the state carries ".drive." so the shared callback knows whose code it is) ──────────────────────────────
export const makeState = (now = Date.now()) => `${now}.drive.${sign(`drive.${now}`)}`
export const isDriveState = s => /^\d+\.drive\./.test(String(s || ''))
export function stateValid(state, now = Date.now()) {
  const [t, kind, sig] = String(state || '').split('.')
  if (kind !== 'drive' || !t || !sig || sig !== sign(`drive.${t}`)) return false
  return now - Number(t) < 20 * 60e3
}
export function authUrl() {
  const q = new URLSearchParams({
    client_id: process.env.GOOGLE_OAUTH_CLIENT_ID || '', redirect_uri: REDIRECT_URI(), response_type: 'code', scope: SCOPES.join(' '),
    access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', state: makeState(), login_hint: 'afik.hanahal@gmail.com',
  })
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`
}
export async function connect(code) {
  const d = await tokenCall({ code, grant_type: 'authorization_code', redirect_uri: REDIRECT_URI() })
  const prev = (await getSetting(KEY)).value || {}
  const refresh = d.refresh_token || prev.refresh_token
  if (!refresh) throw new Error('Google לא החזיר הרשאה קבועה. נסו שוב (הסירו את הגישה בחשבון גוגל ואז חברו מחדש).')
  if (!/drive\.file/.test(d.scope || '')) throw new Error('ההרשאה ל-Google Drive לא אושרה. חברו שוב ואשרו את הגישה לקבצים.')
  const email = emailOf(d.id_token) || prev.email || ''
  await putSetting(KEY, { refresh_token: refresh, email, scope: d.scope || '', connectedAt: new Date().toISOString(), error: null, folders: {} })
  cache = { token: d.access_token, exp: Date.now() + (d.expires_in || 3000) * 1000 - 60e3 }
  return { email }
}
export async function disconnect() {
  const s = (await getSetting(KEY)).value
  if (s?.refresh_token) fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(s.refresh_token)}`, { method: 'POST', signal: AbortSignal.timeout(5000) }).catch(() => {})
  await putSetting(KEY, null)
  cache = null
}
/** → { connected, email, connectedAt, error, oauthReady, root } — never the token */
export async function status() {
  const s = (await getSetting(KEY)).value
  return { connected: !!s?.refresh_token, email: s?.email || '', connectedAt: s?.connectedAt || null, error: s?.error || null, errorLink: s?.errorLink || '', oauthReady: oauthReady(), root: s?.rootLink || '' }
}
export async function connected() { return !!((await getSetting(KEY)).value?.refresh_token) }

let cache = null
async function accessToken() {
  if (cache && cache.exp > Date.now()) return cache.token
  const s = (await getSetting(KEY)).value
  if (!s?.refresh_token) return null
  try {
    const d = await tokenCall({ refresh_token: s.refresh_token, grant_type: 'refresh_token' })
    cache = { token: d.access_token, exp: Date.now() + (d.expires_in || 3000) * 1000 - 60e3 }
    if (s.error) putSetting(KEY, { ...s, error: null }).catch(() => {})
    return cache.token
  } catch (e) {
    if (e.code === 'invalid_grant') await putSetting(KEY, { ...s, error: 'החיבור ל-Google Drive פג. צריך לחבר מחדש.' }).catch(() => {})
    throw e
  }
}
async function gd(path, opts = {}) {
  const token = await accessToken()
  if (!token) throw new Error('Google Drive לא מחובר')
  const r = await fetch(`${API}${path}`, { ...opts, headers: { Authorization: `Bearer ${token}`, ...(opts.headers || {}) }, signal: AbortSignal.timeout(opts.timeout || 15000) })
  if (r.status === 204) return {}
  const d = await r.json().catch(() => ({}))
  if (!r.ok) {
    const info = driveErrorInfo(r.status, d)
    const e = new Error(info.kind === 'api-off' ? API_OFF_TEXT : `Google Drive ${r.status}: ${d.error?.message || ''}`.trim())
    e.status = r.status; e.kind = info.kind; e.link = info.link || ''
    if (info.kind === 'api-off') markError(API_OFF_TEXT, info.link)
    throw e
  }
  return d
}
// keep the reason (and the page that fixes it) on the connection, so every screen can say it
async function markError(error, link = '') {
  try { const s = (await getSetting(KEY)).value; if (s?.refresh_token && (s.error !== error || s.errorLink !== link)) await putSetting(KEY, { ...s, error, errorLink: link }) } catch {}
}
/** a live check: the account, and the Afik HaNahal folder made / found → { ok, email, root } · { ok:false, error, link } */
export async function test() {
  try {
    const about = await gd('/drive/v3/about?fields=user(emailAddress)')
    const root = await ensureFolderPath(['Afik HaNahal'])
    const s = (await getSetting(KEY)).value
    if (s && (s.error || s.errorLink)) await putSetting(KEY, { ...s, error: null, errorLink: '' })
    return { ok: true, email: about?.user?.emailAddress || '', root: folderLink(root) }
  } catch (e) { return { ok: false, error: e.message, link: e.link || '', kind: e.kind || 'other' } }
}
const q = s => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")

// ── folders ────────────────────────────────────────────────────────────────────────────────────────────────
async function findFolder(name, parentId) {
  const d = await gd(`/drive/v3/files?${new URLSearchParams({ q: `name = '${q(name)}' and mimeType = '${FOLDER_MIME}' and '${parentId || 'root'}' in parents and trashed = false`, fields: 'files(id,name,webViewLink)', pageSize: '5', spaces: 'drive' })}`)
  return d.files?.[0] || null
}
async function createFolder(name, parentId) {
  return gd('/drive/v3/files?fields=id,name,webViewLink', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, mimeType: FOLDER_MIME, ...(parentId ? { parents: [parentId] } : {}) }) })
}
/** the folder for a path (made when missing); ids cached in the setting (a deleted folder is re-made on the next miss) */
export async function ensureFolderPath(parts, { fresh = false } = {}) {
  const s = (await getSetting(KEY)).value || {}
  const folders = { ...(s.folders || {}) }
  let parentId = '', changed = false
  for (let i = 0; i < parts.length; i++) {
    const key = parts.slice(0, i + 1).join('/')
    let id = fresh ? '' : folders[key]
    if (id) { try { await gd(`/drive/v3/files/${id}?fields=id,trashed`).then(f => { if (f.trashed) id = '' }) } catch { id = '' } }
    if (!id) {
      const f = (await findFolder(parts[i], parentId)) || (await createFolder(parts[i], parentId))
      id = f.id; folders[key] = id; changed = true
      if (i === 1 && parts[1] === 'Documents' && f.webViewLink) s.rootLink = f.webViewLink   // the documents' root only (lib/asset-sync.js keeps its own)
    }
    parentId = id
  }
  if (changed) await putSetting(KEY, { ...s, folders }).catch(() => {})
  return parentId
}

/** a folder of ours that is empty goes to Drive's trash (the old "Assets" level) → 'trashed' | 'gone' | 'not-empty' — never made */
export async function trashIfEmpty(parts) {
  let parentId = ''
  for (const name of parts) { const f = await findFolder(name, parentId); if (!f) return 'gone'; parentId = f.id }
  const d = await gd(`/drive/v3/files?${new URLSearchParams({ q: `'${parentId}' in parents and trashed = false`, fields: 'files(id)', pageSize: '1', spaces: 'drive' })}`)
  if (d.files?.length) return 'not-empty'
  await gd(`/drive/v3/files/${parentId}?fields=id,trashed`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: true }) })
  const s = (await getSetting(KEY)).value || {}
  const folders = { ...(s.folders || {}) }; delete folders[parts.join('/')]
  await putSetting(KEY, { ...s, folders }).catch(() => {})
  return 'trashed'
}

// ── files ──────────────────────────────────────────────────────────────────────────────────────────────────
/** the multipart body Drive's upload endpoint takes: JSON metadata + the bytes */
export function multipartBody(meta, bytes, mime, boundary = 'afik_doc_boundary') {
  const head = Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${boundary}\r\nContent-Type: ${mime}\r\n\r\n`, 'utf8')
  const tail = Buffer.from(`\r\n--${boundary}--`, 'utf8')
  return { body: Buffer.concat([head, Buffer.from(bytes), tail]), type: `multipart/related; boundary=${boundary}` }
}
/** upload a file (a new one in `parentId`, or a new version of `fileId` — Drive keeps the revisions) → { id, name, webViewLink, md5Checksum } */
export async function upload({ name, parentId, bytes, mime = 'application/pdf', fileId = '' }) {
  const meta = fileId ? { name } : { name, parents: [parentId] }
  const { body, type } = multipartBody(meta, bytes, mime)
  const fields = 'fields=id,name,webViewLink,md5Checksum,size'
  return gd(fileId ? `/upload/drive/v3/files/${fileId}?uploadType=multipart&${fields}` : `/upload/drive/v3/files?uploadType=multipart&${fields}`, { method: fileId ? 'PATCH' : 'POST', headers: { 'Content-Type': type, 'Content-Length': String(body.length) }, body, timeout: 40000 })
}
/** a file moves to another folder (a photo whose category changed) — nothing is copied or deleted */
export async function move(id, addParent, removeParent) {
  return gd(`/drive/v3/files/${id}?addParents=${encodeURIComponent(addParent)}${removeParent ? `&removeParents=${encodeURIComponent(removeParent)}` : ''}&fields=id,parents`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{}' })
}
export async function fileInfo(id) { return gd(`/drive/v3/files/${id}?fields=id,name,webViewLink,trashed,parents,md5Checksum,size,modifiedTime`) }
export async function rename(id, name) { return gd(`/drive/v3/files/${id}?fields=id,name`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) }) }

/** a file with this exact name in a folder (the asset sync adopts it instead of uploading a second copy) → { id, name, size, webViewLink } | null */
export async function findFile(name, parentId) {
  const d = await gd(`/drive/v3/files?${new URLSearchParams({ q: `name = '${q(name)}' and '${parentId}' in parents and trashed = false and mimeType != '${FOLDER_MIME}'`, fields: 'files(id,name,size,webViewLink)', pageSize: '3', spaces: 'drive' })}`)
  return d.files?.[0] || null
}
/** a large file (> ~5 MB: Drive's multipart limit) through a resumable session — one PUT of the whole body, the original bytes kept */
export async function uploadResumable({ name, parentId, bytes, mime = 'application/octet-stream' }) {
  const token = await accessToken()
  if (!token) throw new Error('Google Drive לא מחובר')
  const init = await fetch(`${API}/upload/drive/v3/files?uploadType=resumable&fields=id,name,webViewLink,size`, {
    method: 'POST', signal: AbortSignal.timeout(15000),
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': mime, 'X-Upload-Content-Length': String(bytes.length) },
    body: JSON.stringify({ name, parents: [parentId] }),
  })
  const loc = init.headers.get('location')
  if (!init.ok || !loc) { const d = await init.json().catch(() => ({})); const e = new Error(`Google Drive ${init.status}: ${d.error?.message || 'resumable session'}`); e.status = init.status; throw e }
  const put = await fetch(loc, { method: 'PUT', headers: { 'Content-Type': mime, 'Content-Length': String(bytes.length) }, body: bytes, signal: AbortSignal.timeout(50000) })
  const d = await put.json().catch(() => ({}))
  if (!put.ok) { const e = new Error(`Google Drive ${put.status}: ${d.error?.message || 'upload'}`); e.status = put.status; throw e }
  return d
}
export const folderLink = id => (id ? `https://drive.google.com/drive/folders/${id}` : '')
