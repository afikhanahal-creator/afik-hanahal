// The office's asset library in Google Drive (2026-12-06 — the office: "every property's photos, videos and documents saved
// automatically in our Drive, and a way to download them all").
//
// An ASSET is a property on the site (the `properties` table, published or hidden) or a property that came in through the
// intake form (`seller_submissions`, not a draft). Each one gets its own folder, made when its first file is synced:
//   Afik HaNahal / <address · size> / 01 – Property Images · 05 – Videos · 06 – Documents · 08 – Other Files
// Drive is a SYNC TARGET, never the source of truth: the database and Supabase Storage keep everything; the sync copies the
// original bytes (no resizing) once, and NEVER deletes anything in Drive (a photo removed from a property stays in its
// folder — the Drive is the backup). What was copied is kept in `app_settings.asset_sync` (per asset: the folder and, per
// file, Drive's id), so a file is uploaded once (idempotent by the file's own key = a hash of its URL / storage path), a file
// that failed is retried by the next run (up to MAX_TRIES, then only by "retry failed"), and a file is shown as "in Drive"
// only after Drive answered with its id. Runs: auto-tick (every 15 min, a time budget), "סנכרון עכשיו" (the screen loops
// until done), and right after a property is saved. Pure parts are tested in lib/asset-sync.test.mjs (with a fake Drive).

export const ASSET_ROOT = ['Afik HaNahal']
// until 2026-12-07 the folders sat one level deeper (the office: "the Assets folder is unnecessary") — moved out by syncAssets
export const LEGACY_ROOT = ['Afik HaNahal', 'Assets']
const ROOT_KEY = ASSET_ROOT.join('/')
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
// The folder's name says where and how big (2026-12-07 — the office: "the property's address and its size, short and to the
// point"): "גולדה מאיר 5, הוד השרון · 154 מ״ר"; no street → "<type>, <city>" (else the title); a plot → its area / dunams.
const num = v => { const n = Number(String(v ?? '').replace(/[^\d.]/g, '')); return Number.isFinite(n) && n > 0 ? n : 0 }
const fmtN = n => (Number.isInteger(n) ? n : Math.round(n * 10) / 10).toLocaleString('en-US')
const isLand = p => /קרקע|מגרש|חקלא|land|plot/i.test(`${p.type || ''} ${p.category || ''}`)
export function sizeLabel(p = {}) {
  const built = num(p.size) || num(p.buildSqm)
  if (built && isLand(p) && built >= 1000) return `${fmtN(Math.round(built / 100) / 10)} דונם`   // a plot reads in dunams
  if (built) return `${fmtN(built)} מ״ר`
  if (num(p.plotSqm)) return `מגרש ${fmtN(num(p.plotSqm))} מ״ר`
  if (num(p.dunams)) return `${fmtN(num(p.dunams))} דונם`
  return ''
}
const heQuote = v => String(v ?? '').replace(/(\p{Script=Hebrew})"(?=\p{Script=Hebrew})/gu, '$1״').replace(/(\p{Script=Hebrew})'(?=\s|$)/gu, '$1׳')
export function propertyFolderName(p = {}) {
  const street = clean(heQuote(p.street)).replace(/\s+0$/, ''), city = clean(heQuote(p.location || p.city))
  const place = street ? [street, street.includes(city) ? '' : city].filter(Boolean).join(', ')
    : (clean(p.type) && city ? `${clean(p.type)}, ${city}` : clean(p.title).slice(0, 60) || city || 'נכס')
  return [place, sizeLabel(p)].filter(Boolean).join(' · ').slice(0, 110)
}
/** two assets with the same name get " (2)", " (3)" — by id, so a name never jumps between them */
export function uniqueFolderNames(list) {
  const groups = new Map()
  for (const a of list) { const k = a.folderName; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(a) }
  for (const g of groups.values()) if (g.length > 1) g.sort((x, y) => String(x.id).localeCompare(String(y.id), 'en', { numeric: true })).forEach((a, i) => { if (i) a.folderName = `${a.folderName} (${i + 1})` })
  return list
}
/** "<title> · <id>" — the gallery's own folders and older names (renamed in Drive when the name changes) */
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
    key: `p:${p.id}`, source: 'property', id: String(p.id), title, folderName: propertyFolderName({ ...p, title }),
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
    key: `i:${row.id}`, source: 'intake', id: String(row.id), ref: row.ref || '', title, folderName: [[clean(row.address), clean(row.city)].filter(Boolean).join(', ') || title, `קליטה ${row.ref || row.id}`].join(' · ').slice(0, 110),
    address: [clean(row.address), clean(row.city)].filter(Boolean).join(', '), type: clean(row.property_type_label), category: row.purpose === 'rental' ? 'rentals' : '',
    status: row.status || '', published: row.status === 'published', createdAt: row.submitted_at, by: clean(row.contact_name) || 'המוכר',
    cover: '', files,
  }
}

// One folder per property, everything in it (2026-12-06 — the office: "every property that is approved and goes up to the system:
// all its media and videos in our Google Drive, under the property's name, everything in one folder"):
//  · an intake form becomes a folder only once the team approved it (INTAKE_APPROVED); before that it waits (`hold`)
//  · an intake that was published as a property (its row's `published_property_id`, or the property's `intakeId`) joins that
//    property's folder — the seller's plans / documents always, its photos / videos only when the property has none of that kind
//    (the site's photos are the copies made from them at publish), so nothing is there twice
//  · the system gallery's photos (lib/gallery-folders.js): a property's extra photos join its folder after the site's photos,
//    a folder of the office's own (a property not on the site yet) is a folder of its own (`g:<id>`)
export const INTAKE_APPROVED = ['approved', 'published', 'sold', 'inactive']
export function assetFromGalleryFolder(folder) {
  if (!folder || !folder.id || folder.propertyId) return null
  const files = []
  ;(folder.photos || []).forEach((ph, i) => {
    const url = urlOf(ph)
    if (!httpsOnly(url)) return
    files.push({ key: fileKey(url), url, kind: 'image', sub: SUBS.image, name: `${pad(i + 1)} - ${clean(ph && ph.name) || baseName(url)}`, gallery: true })
  })
  const title = clean(folder.name) || 'תיקייה מהגלריה'
  return {
    key: `g:${folder.id}`, source: 'gallery', id: String(folder.id), title, folderName: title.slice(0, 110),
    address: '', type: '', category: '', status: '', published: false, createdAt: folder.createdAt || null, by: 'גלריית התמונות',
    cover: files[0] ? files[0].url : '', files,
  }
}
export function buildAssets({ properties = [], intakes = [], folders = [], headlineOf = () => '' } = {}) {
  const props = (Array.isArray(properties) ? properties : []).map(assetFromProperty).filter(Boolean)
  const byId = new Map(props.map(a => [a.id, a]))
  const extra = []
  for (const f of Array.isArray(folders) ? folders : []) {
    if (!f) continue
    const pa = f.propertyId ? byId.get(String(f.propertyId)) : null
    if (f.propertyId) {
      if (!pa) continue   // the property is gone: its extra photos stay in the gallery, not in a folder of their own
      const have = new Set(pa.files.map(x => x.url).filter(Boolean))
      let n = pa.files.filter(x => x.kind === 'image').length
      for (const ph of f.photos || []) {
        const url = urlOf(ph)
        if (!httpsOnly(url) || have.has(url)) continue
        have.add(url)
        pa.files.push({ key: fileKey(url), url, kind: 'image', sub: SUBS.image, name: `${pad(++n)} - ${clean(ph && ph.name) || baseName(url)}`, gallery: true })
      }
      continue
    }
    const ga = assetFromGalleryFolder(f)
    if (ga) extra.push(ga)
  }
  const linked = new Map((Array.isArray(properties) ? properties : []).filter(p => p && p.intakeId != null && p.id != null).map(p => [String(p.intakeId), String(p.id)]))
  for (const r of Array.isArray(intakes) ? intakes : []) {
    const ia = assetFromIntake(r, { headline: headlineOf(r) || '' })
    if (!ia) continue
    const pid = r.published_property_id != null && byId.has(String(r.published_property_id)) ? String(r.published_property_id) : linked.get(String(r.id))
    const pa = pid ? byId.get(pid) : null
    if (pa) {
      const kinds = new Set(pa.files.map(x => x.kind))
      for (const f of ia.files) {
        if ((f.kind === 'image' || f.kind === 'video') && kinds.has(f.kind)) continue
        pa.files.push({ ...f, fromIntake: true })
      }
      pa.intakeId = ia.id; pa.intakeRef = ia.ref
      continue
    }
    if (!INTAKE_APPROVED.includes(String(r.status || ''))) ia.hold = true
    extra.push(ia)
  }
  return uniqueFolderNames([...props, ...extra].filter(a => a.files.length))
}

/** where an asset stands in Drive */
export function assetStatus(asset, state) {
  const st = (state && state.assets && state.assets[asset.key]) || {}
  const done = st.files || {}, failed = st.failed || {}
  let synced = 0, bad = 0, pending = 0
  for (const f of asset.files) { if (done[f.key]) synced++; else if (failed[f.key]) bad++; else pending++ }
  const total = asset.files.length
  const label = !total ? 'empty' : synced === total ? 'synced' : asset.hold ? 'hold' : bad ? 'failed' : synced ? 'partial' : 'pending'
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
  const t = { assets: assets.length, files: 0, images: 0, videos: 0, docs: 0, bytes: 0, synced: 0, pending: 0, failed: 0, held: 0, lastRun: (state && state.lastRun) || null }
  for (const a of assets) {
    const s = assetStatus(a, state)
    t.files += s.total; t.synced += s.synced
    if (a.hold) t.held += s.pending + s.failed   // an intake waiting for approval: not "missing" from Drive yet
    else { t.pending += s.pending; t.failed += s.failed }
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
  // a file already copied for ANOTHER asset that no longer holds it (an intake that joined its property's folder) is moved
  // into this asset's folder, never uploaded a second time
  const holds = new Map(all.map(a => [a.key, new Set(a.files.map(f => f.key))]))
  const elsewhere = new Map()
  for (const [k, st0] of Object.entries(state.assets)) for (const [fk, rec] of Object.entries((st0 && st0.files) || {})) {
    if (rec && rec.id && !(holds.get(k) && holds.get(k).has(fk))) elsewhere.set(fk, k)
  }
  for (const a of assets) {
    if (stopped) break
    if (a.hold) continue   // an intake waiting for the team's approval gets its folder once approved
    const st = (state.assets[a.key] = state.assets[a.key] || { files: {}, failed: {} })
    st.files = st.files || {}; st.failed = st.failed || {}
    const atags = tags[a.key] || {}
    const want = f => subFor(f, atags[f.key])
    const todo = a.files.filter(f => !st.files[f.key] && (retryFailed || !st.failed[f.key] || st.failed[f.key].tries < MAX_TRIES))
    // a photo whose category changed after it was copied: moved to its new sub-folder (needs drive.move)
    const moves = deps.drive.move ? a.files.filter(f => st.files[f.key] && st.files[f.key].id && (st.files[f.key].sub || f.sub) !== want(f)) : []
    // a folder still under the old "Assets" level moves up to Afik HaNahal (the files and their ids stay)
    if (st.folderId && st.root !== ROOT_KEY && deps.drive.move) {
      try {
        await deps.drive.move(st.folderId, await deps.drive.ensureFolderPath(ASSET_ROOT), await deps.drive.ensureFolderPath(LEGACY_ROOT))
        st.root = ROOT_KEY; dirty++
      } catch (e) {
        if (e && e.status === 401) { stopped = true; break }
        if (e && e.status === 404) { st.folderId = ''; st.root = ROOT_KEY; dirty++ }   // gone by hand: made again where it belongs
      }
    }
    // a renamed property: its Drive folder follows (the files and their ids stay)
    if (st.folderId && st.folderName && st.folderName !== a.folderName) {
      try { await deps.drive.rename(st.folderId, a.folderName); st.folderName = a.folderName; dirty++ } catch {}
    }
    if (!todo.length && !moves.length) continue
    let folderId = st.folderId
    const subIds = {}
    try {
      folderId = await deps.drive.ensureFolderPath([...ASSET_ROOT, a.folderName])
      st.folderId = folderId; st.folderName = a.folderName; st.root = ROOT_KEY; st.link = deps.drive.folderLink(folderId); st.title = a.title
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
      const fromKey = elsewhere.get(f.key)
      const from = fromKey && state.assets[fromKey]
      const prev = from && from.files && from.files[f.key]
      if (prev && prev.id && deps.drive.move && from.folderName) {
        try {
          const to = want(f)
          const oldParent = await deps.drive.ensureFolderPath([...(from.root === ROOT_KEY ? ASSET_ROOT : LEGACY_ROOT), from.folderName, prev.sub || f.sub])
          await deps.drive.move(prev.id, await subId(to), oldParent)
          st.files[f.key] = { ...prev, sub: to, at: new Date(now()).toISOString() }
          delete from.files[f.key]; elsewhere.delete(f.key); delete st.failed[f.key]
          moved++; dirty++
          log.push({ at: new Date(now()).toISOString(), asset: a.key, file: prev.name || f.name, ok: true, moved: to, from: fromKey })
          if (dirty >= 5) await save()
          continue
        } catch (e) {
          if (e && e.status === 401) { stopped = true; break }
          if (!(e && e.status === 404)) { log.push({ at: new Date(now()).toISOString(), asset: a.key, file: f.name, ok: false, error: errText(e) }); continue }
          delete from.files[f.key]; elsewhere.delete(f.key)   // gone from Drive by hand: copy it again below
        }
      }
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
  // the old "Assets" level: folders of assets no longer listed move up too, then the empty "Assets" folder goes to the trash
  if (!stopped && !only && deps.drive.move) {
    const keys = new Set(all.map(a => a.key))
    for (const [k, st] of Object.entries(state.assets)) {
      if (keys.has(k) || !st || !st.folderId || st.root === ROOT_KEY) continue
      try { await deps.drive.move(st.folderId, await deps.drive.ensureFolderPath(ASSET_ROOT), await deps.drive.ensureFolderPath(LEGACY_ROOT)); st.root = ROOT_KEY } catch (e) { if (e && e.status === 404) st.root = ROOT_KEY }
    }
    const legacyLeft = Object.values(state.assets).some(st => st && st.folderId && st.root !== ROOT_KEY)
    if (!legacyLeft && !state.legacyCleared && deps.drive.trashIfEmpty) {
      try { state.legacyCleared = await deps.drive.trashIfEmpty(LEGACY_ROOT) } catch { /* next run */ }
    }
  }
  const totals = syncTotals(all, state)
  state.lastRun = { at: new Date(now()).toISOString(), uploaded, moved, failed: failedNow, pending: totals.pending, ms: now() - t0 }
  await save()
  // done = nothing in scope is left that a next run would try (a file that failed MAX_TRIES times waits for "retry failed")
  const left = assets.filter(a => !a.hold).reduce((n, a) => { const st = state.assets[a.key] || {}; return n + a.files.filter(f => !(st.files || {})[f.key] && (!(st.failed || {})[f.key] || st.failed[f.key].tries < MAX_TRIES)).length }, 0)
  return { ok: true, uploaded, moved, failed: failedNow, pending: totals.pending, failedTotal: totals.failed, left, done: !stopped && left === 0, stopped }
}
