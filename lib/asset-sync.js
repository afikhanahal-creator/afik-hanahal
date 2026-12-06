// The office's asset library in Google Drive (2026-12-06 — the office: "every property's photos, videos and documents saved
// automatically in our Drive, and a way to download them all").
//
// An ASSET is a property on the site (the `properties` table, published or hidden) or a property that came in through the
// intake form (`seller_submissions`, not a draft). Each one gets its own folder, made when its first file is synced:
//   Afik HaNahal / Assets / <name · id> / 01 – Property Images · 05 – Videos · 06 – Documents · 08 – Other Files
// Drive is a SYNC TARGET, never the source of truth: the database and Supabase Storage keep everything; the sync copies the
// original bytes (no resizing) once, and NEVER deletes anything in Drive (a photo removed from a property stays in its
// folder — the Drive is the backup). What was copied is kept in `app_settings.asset_sync` (per asset: the folder and, per
// file, Drive's id), so a file is uploaded once (idempotent by the file's own key = a hash of its URL / storage path), a file
// that failed is retried by the next run (up to MAX_TRIES, then only by "retry failed"), and a file is shown as "in Drive"
// only after Drive answered with its id. Runs: auto-tick (every 15 min, a time budget), "סנכרון עכשיו" (the screen loops
// until done), and right after a property is saved. Pure parts are tested in lib/asset-sync.test.mjs (with a fake Drive).

export const ASSET_ROOT = ['Afik HaNahal', 'Assets']
export const SUBS = { image: '01 – Property Images', video: '05 – Videos', doc: '06 – Documents', plan: '06 – Documents', other: '08 – Other Files' }
// Photo categories (2026-12-06 — the office: "sort the photos: interior, exterior, renderings"). A photo's category lives in
// app_settings.asset_tags ({ assetKey: { fileKey: cat } }, set on the screen by hand or by "מיון אוטומטי" — Claude looks at
// each photo); in Drive it decides the sub-folder, and a photo already copied is MOVED when its category changes (never
// copied twice, never deleted). A photo with no category stays in "01 – Property Images".
export const PHOTO_CATS = {
  interior: { he: 'פנים', en: 'Interior', sub: '02 – Interior', zip: 'Interior' },
  exterior: { he: 'חוץ', en: 'Exterior', sub: '03 – Exterior', zip: 'Exterior' },
  render: { he: 'הדמיות', en: 'Renderings', sub: '04 – Renderings', zip: 'Renderings' },
  plan: { he: 'תוכניות', en: 'Floor plans', sub: '07 – Plans', zip: 'Plans' },
  view: { he: 'נוף ומבט מהאוויר', en: 'Views & aerial', sub: '03 – Exterior', zip: 'Exterior' },
  other: { he: 'כללי', en: 'General', sub: '01 – Property Images', zip: 'Images' },
}
export const isCat = c => Object.prototype.hasOwnProperty.call(PHOTO_CATS, c)
/** the Drive sub-folder a file belongs in, by its category */
export const subFor = (f, cat) => (f.kind === 'image' && isCat(cat) ? PHOTO_CATS[cat].sub : f.sub)
/** tags after a change: { fileKey: cat | null } merged in (null / unknown removes) */
export function applyTags(all, assetKey, changes) {
  const next = { ...(all && typeof all === 'object' ? all : {}) }
  const cur = { ...(next[assetKey] || {}) }
  for (const [k, v] of Object.entries(changes || {})) { if (!/^[\w-]{1,40}$/.test(k)) continue; if (isCat(v)) cur[k] = v; else delete cur[k] }
  if (Object.keys(cur).length) next[assetKey] = cur; else delete next[assetKey]
  return next
}
export const KIND_LABEL = { image: 'תמונה', video: 'סרטון', doc: 'מסמך', plan: 'תוכנית', other: 'קובץ' }
export const MAX_TRIES = 5
export const RESUMABLE_OVER = 4.5 * 1024 * 1024   // Drive's multipart upload takes ≤ 5 MB
const LOG_MAX = 300

// a short, stable key for a file — FNV-1a twice (browser-safe; collisions don't matter at a few thousand files)
export function fileKey(s) {
  let a = 0x811c9dc5, b = 0x01000193 ^ 0x5bd1e995
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193) >>> 0; b = Math.imul(b ^ c, 0x5bd1e995) >>> 0 }
  return a.toString(36) + b.toString(36)
}
const clean = v => String(v ?? '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim()
const extOf = s => { const m = /\.([a-z0-9]{2,5})$/i.exec(String(s || '').split('?')[0]); return m ? m[1].toLowerCase() : '' }
/** the file's own name from a URL / path, without our upload prefixes ("1796380085566-FGL-39603.jpg" → "39603.jpg") */
export function baseName(urlOrPath) {
  let b = String(urlOrPath || '').split('?')[0].split('#')[0].split('/').pop() || ''
  try { b = decodeURIComponent(b) } catch {}
  b = b.replace(/^\d{10,}[-_]/, '').replace(/^[A-Z0-9]{3}-(?=\S)/, '')
  return clean(b) || 'file'
}
/** "<title> · <id>" — the asset's folder (renamed in Drive when the title changes) */
export function folderName(title, id) {
  const t = clean(title).slice(0, 90)
  return t ? `${t} · ${id}` : String(id)
}
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', heic: 'image/heic', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', m4v: 'video/x-m4v', pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', svg: 'image/svg+xml' }
export const mimeOf = name => MIME[extOf(name)] || 'application/octet-stream'
const pad = (n, w = 2) => String(n).padStart(w, '0')
const urlOf = v => (typeof v === 'string' ? v : v && typeof v === 'object' ? (v.url || v.src || '') : '')
const httpsOnly = u => /^https:\/\//i.test(u)

/** a site property → an asset (photos in their site order, numbered, so the folder reads like the gallery) */
export function assetFromProperty(p) {
  if (!p || p.id == null) return null
  const files = []
  const add = (url, kind, i, name) => {
    if (!httpsOnly(url)) return
    const base = name ? clean(name) : baseName(url)
    files.push({ key: fileKey(url), url, kind, sub: SUBS[kind], name: kind === 'image' ? `${pad(i + 1)} - ${base}` : base })
  }
  ;(p.images || []).map(urlOf).forEach((u, i) => add(u, 'image', i))
  ;(Array.isArray(p.videos) ? p.videos : []).map(urlOf).forEach((u, i) => add(u, 'video', i))
  if (p.videoUrl && !files.some(f => f.url === p.videoUrl) && /supabase\.co\/storage/.test(p.videoUrl)) add(p.videoUrl, 'video', 0)
  ;(Array.isArray(p.pdfs) ? p.pdfs : []).forEach((d, i) => add(urlOf(d), 'doc', i, d && d.name))
  if (httpsOnly(urlOf(p.logo))) add(urlOf(p.logo), 'other', 0, `logo.${extOf(urlOf(p.logo)) || 'png'}`)
  const title = clean(p.title) || [p.type, p.location].filter(Boolean).join(' ') || 'נכס'
  return {
    key: `p:${p.id}`, source: 'property', id: String(p.id), title, folderName: folderName(title, p.id),
    address: [clean(p.street), clean(p.location)].filter(Boolean).join(', '), type: clean(p.type), category: p.category || '',
    status: clean(p.status) || '', published: p.published !== false, createdAt: p.createdAt || null, by: p.source === 'intake' ? 'טופס קליטה' : 'צוות',
    cover: urlOf((p.images || [])[0]) || '', files,
  }
}
const INTAKE_KIND = { photos: 'image', videos: 'video', plan: 'plan', docs: 'doc' }
/** an intake submission → an asset (the seller's originals in the private bucket, read by path) */
export function assetFromIntake(row, { headline = '' } = {}) {
  if (!row || row.id == null || !row.submitted_at) return null
  const files = []
  const n = {}
  for (const f of Array.isArray(row.files) ? row.files : []) {
    if (!f || !f.path) continue
    const kind = INTAKE_KIND[f.kind] || 'other'
    n[kind] = (n[kind] || 0) + 1
    const base = clean(f.name) || baseName(f.path)
    files.push({ key: fileKey(`s:${f.path}`), path: f.path, kind, sub: SUBS[kind], size: Number(f.size) || 0, name: kind === 'image' ? `${pad(n[kind])} - ${base}` : base })
  }
  const title = clean(headline) || clean(row.property_type_label) || 'נכס מטופס הקליטה'
  return {
    key: `i:${row.id}`, source: 'intake', id: String(row.id), ref: row.ref || '', title, folderName: folderName(`${row.ref || 'קליטה'} ${title}`, row.id),
    address: [clean(row.address), clean(row.city)].filter(Boolean).join(', '), type: clean(row.property_type_label), category: row.purpose === 'rental' ? 'rentals' : '',
    status: row.status || '', published: row.status === 'published', createdAt: row.submitted_at, by: clean(row.contact_name) || 'המוכר',
    cover: '', files,
  }
}

/** where an asset stands in Drive */
export function assetStatus(asset, state) {
  const st = (state && state.assets && state.assets[asset.key]) || {}
  const done = st.files || {}, failed = st.failed || {}
  let synced = 0, bad = 0, pending = 0
  for (const f of asset.files) { if (done[f.key]) synced++; else if (failed[f.key]) bad++; else pending++ }
  const total = asset.files.length
  const label = !total ? 'empty' : synced === total ? 'synced' : bad ? 'failed' : synced ? 'partial' : 'pending'
  return { total, synced, failed: bad, pending, state: label, link: st.link || '', syncedAt: st.syncedAt || null }
}
/** one file's place in Drive */
export function fileStatus(asset, file, state) {
  const st = (state && state.assets && state.assets[asset.key]) || {}
  const d = st.files && st.files[file.key]
  if (d) return { state: 'synced', id: d.id, link: d.link || (d.id ? `https://drive.google.com/file/d/${d.id}/view` : ''), at: d.at }
  const f = st.failed && st.failed[file.key]
  if (f) return { state: 'failed', error: f.error, tries: f.tries, at: f.at }
  return { state: 'pending' }
}
/** the totals the screen's control panel shows */
export function syncTotals(assets, state) {
  const t = { assets: assets.length, files: 0, images: 0, videos: 0, docs: 0, bytes: 0, synced: 0, pending: 0, failed: 0, lastRun: (state && state.lastRun) || null }
  for (const a of assets) {
    const s = assetStatus(a, state)
    t.files += s.total; t.synced += s.synced; t.pending += s.pending; t.failed += s.failed
    for (const f of a.files) { if (f.kind === 'image') t.images++; else if (f.kind === 'video') t.videos++; else t.docs++; t.bytes += Number(f.size) || 0 }
  }
  return t
}

const errText = e => String((e && e.message) || e || 'error').slice(0, 200)
/**
 * Copy what is missing. deps: { listAssets(), getState(), putState(state), download(file) → { bytes, mime },
 * drive: { ensureFolderPath(parts) → id, upload({ name, parentId, bytes, mime }), uploadResumable(…), findFile(name, parentId), rename(id, name), folderLink(id) } }
 * opts: { budgetMs, only (asset key), retryFailed, now() }
 */
export async function syncAssets(deps, { budgetMs = 25000, only = '', retryFailed = false, now = Date.now } = {}) {
  const t0 = now()
  const state = (await deps.getState()) || {}
  state.assets = state.assets || {}
  const log = Array.isArray(state.log) ? state.log : []
  const tags = (deps.getTags ? await deps.getTags().catch(() => ({})) : {}) || {}
  const all = (await deps.listAssets()).filter(Boolean)
  const assets = only ? all.filter(a => a.key === only) : all
  let uploaded = 0, failedNow = 0, dirty = 0, stopped = false, moved = 0
  const save = async () => { state.log = log.slice(-LOG_MAX); await deps.putState(state); dirty = 0 }
  for (const a of assets) {
    if (stopped) break
    const st = (state.assets[a.key] = state.assets[a.key] || { files: {}, failed: {} })
    st.files = st.files || {}; st.failed = st.failed || {}
    const atags = tags[a.key] || {}
    const want = f => subFor(f, atags[f.key])
    const todo = a.files.filter(f => !st.files[f.key] && (retryFailed || !st.failed[f.key] || st.failed[f.key].tries < MAX_TRIES))
    // a photo whose category changed after it was copied: moved to its new sub-folder (needs drive.move)
    const moves = deps.drive.move ? a.files.filter(f => st.files[f.key] && st.files[f.key].id && (st.files[f.key].sub || f.sub) !== want(f)) : []
    // a renamed property: its Drive folder follows (the files and their ids stay)
    if (st.folderId && st.folderName && st.folderName !== a.folderName) {
      try { await deps.drive.rename(st.folderId, a.folderName); st.folderName = a.folderName; dirty++ } catch {}
    }
    if (!todo.length && !moves.length) continue
    let folderId = st.folderId
    const subIds = {}
    try {
      folderId = await deps.drive.ensureFolderPath([...ASSET_ROOT, a.folderName])
      st.folderId = folderId; st.folderName = a.folderName; st.link = deps.drive.folderLink(folderId); st.title = a.title
    } catch (e) {
      log.push({ at: new Date(now()).toISOString(), asset: a.key, ok: false, error: errText(e) })
      if (e && (e.status === 401 || /לא מחובר/.test(e.message || ''))) { stopped = true; break }
      continue
    }
    const subId = async sub => subIds[sub] || (subIds[sub] = await deps.drive.ensureFolderPath([...ASSET_ROOT, a.folderName, sub]))
    for (const f of moves) {
      if (now() - t0 > budgetMs) { stopped = true; break }
      const d = st.files[f.key], from = d.sub || f.sub, to = want(f)
      try {
        await deps.drive.move(d.id, await subId(to), await subId(from))
        st.files[f.key] = { ...d, sub: to }; moved++; dirty++
        log.push({ at: new Date(now()).toISOString(), asset: a.key, file: d.name || f.name, ok: true, moved: to })
      } catch (e) {
        log.push({ at: new Date(now()).toISOString(), asset: a.key, file: d.name || f.name, ok: false, error: errText(e) })
        if (e && e.status === 404) { st.files[f.key] = { ...d, sub: to }; dirty++ }   // gone from Drive by hand: don't try again
        if (e && e.status === 401) { stopped = true; break }
      }
    }
    for (const f of todo) {
      if (stopped || now() - t0 > budgetMs) { stopped = true; break }
      try {
        const sub = want(f)
        const parentId = await subId(sub)
        // a copy left by a run that died before saving its state is adopted, not uploaded twice
        const existing = await deps.drive.findFile(f.name, parentId).catch(() => null)
        let r = existing
        if (!r) {
          const { bytes, mime } = await deps.download(f)
          if (!bytes || !bytes.length) throw new Error('הקובץ ריק או לא נמצא באחסון')
          const args = { name: f.name, parentId, bytes, mime: mime || mimeOf(f.name) }
          r = bytes.length > RESUMABLE_OVER ? await deps.drive.uploadResumable(args) : await deps.drive.upload(args)
        }
        if (!r || !r.id) throw new Error('Google Drive לא החזיר מזהה לקובץ')
        st.files[f.key] = { id: r.id, name: f.name, size: Number(r.size) || f.size || 0, kind: f.kind, sub, at: new Date(now()).toISOString() }
        delete st.failed[f.key]
        uploaded++; dirty++
        log.push({ at: new Date(now()).toISOString(), asset: a.key, file: f.name, ok: true, adopted: !!existing || undefined })
      } catch (e) {
        const prev = st.failed[f.key] || { tries: 0 }
        st.failed[f.key] = { tries: (retryFailed ? 0 : prev.tries) + 1, error: errText(e), at: new Date(now()).toISOString(), name: f.name }
        failedNow++; dirty++
        log.push({ at: new Date(now()).toISOString(), asset: a.key, file: f.name, ok: false, error: errText(e) })
        if (e && e.status === 401) { stopped = true; break }
      }
      if (dirty >= 5) await save()
    }
    if (!todo.some(f => !st.files[f.key])) st.syncedAt = new Date(now()).toISOString()
  }
  const totals = syncTotals(all, state)
  state.lastRun = { at: new Date(now()).toISOString(), uploaded, moved, failed: failedNow, pending: totals.pending, ms: now() - t0 }
  await save()
  // done = nothing in scope is left that a next run would try (a file that failed MAX_TRIES times waits for "retry failed")
  const left = assets.reduce((n, a) => { const st = state.assets[a.key] || {}; return n + a.files.filter(f => !(st.files || {})[f.key] && (!(st.failed || {})[f.key] || st.failed[f.key].tries < MAX_TRIES)).length }, 0)
  return { ok: true, uploaded, moved, failed: failedNow, pending: totals.pending, failedTotal: totals.failed, left, done: !stopped && left === 0, stopped }
}
