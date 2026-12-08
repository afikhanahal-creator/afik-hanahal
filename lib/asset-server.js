// The asset library's server side (lib/asset-sync.js has the rules): which assets exist, their files and where each one
// stands in Google Drive, and the sync runner wired to Supabase (the source of truth) and Drive (lib/google-drive.js).
// API (routed from api/meta.js, admin only):
//   GET  /api/meta/assets               → { drive, assets: [{ …asset, status, files: [{ …file, url, drive }] }], totals, log }
//   POST /api/meta/assets-sync { only, retryFailed } → one budgeted run (the screen calls it again until `done`)
// The background run is `assetTick()` (auto-tick, every 15 minutes, a 20 s budget); "סנכרון עכשיו" runs it at once.
import { buildAssets, assetStatus, fileStatus, syncAssets, syncTotals, mimeOf, ASSET_ROOT, PHOTO_CATS, applyTags, isCat } from './asset-sync.js'
import { claudeJson } from './claude-json.js'
const ASSET_ROOT_PATH = ASSET_ROOT.join('/')
import * as Drive from './google-drive.js'
import { getSetting, putSetting } from './automations.js'
import { createStore } from './property-store.js'
import { cleanFolders } from './gallery-folders.js'
import { headline } from '../src/sellerFormSchema.js'

const KEY = 'asset_sync'
const SUPA_URL = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
const SUPA_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''
const PRIVATE_BUCKET = 'seller-uploads'
let _store = null
const store = () => (_store ||= createStore({ supaUrl: SUPA_URL, supaKey: SUPA_KEY, timeoutMs: 8000 }))

async function listAssets(client) {
  const props = await store().list({ timeout: 8000 }).catch(() => [])
  let rows = []
  if (client) {
    const { data } = await client.from('seller_submissions').select('id,ref,status,purpose,contact_name,city,address,property_type,files,answers,submitted_at,published_property_id').neq('status', 'draft').not('submitted_at', 'is', null).order('submitted_at', { ascending: false }).limit(300)
    rows = data || []
  }
  // the system gallery's folders (lib/gallery-folders.js): a property's extra photos and the office's own folders
  const folders = cleanFolders((await getSetting('gallery_folders').catch(() => ({ value: null }))).value || [])
  return buildAssets({ properties: Array.isArray(props) ? props : [], intakes: rows, folders, headlineOf: r => headline(r.answers || {}, 'he') })
}

const getState = async () => (await getSetting(KEY).catch(() => ({ value: null }))).value || {}
const putState = s => putSetting(KEY, s)
const TAGS = 'asset_tags'
const getTags = async () => (await getSetting(TAGS).catch(() => ({ value: null }))).value || {}
/** POST assets-tags { key, tags: { fileKey: cat | null } } → the asset's tags */
export async function setTags(key, changes) {
  const next = applyTags(await getTags(), String(key || '').slice(0, 60), changes)
  await putSetting(TAGS, next)
  return next[key] || {}
}

function downloader(client) {
  return async f => {
    if (f.path) {
      const { data, error } = await client.storage.from(PRIVATE_BUCKET).download(f.path)
      if (error || !data) throw new Error(error?.message || 'הקובץ לא נמצא באחסון')
      return { bytes: Buffer.from(await data.arrayBuffer()), mime: data.type || mimeOf(f.name) }
    }
    const r = await fetch(f.url, { signal: AbortSignal.timeout(40000) })
    if (!r.ok) throw new Error(`הורדה מהאחסון נכשלה (${r.status})`)
    return { bytes: Buffer.from(await r.arrayBuffer()), mime: r.headers.get('content-type') || mimeOf(f.name) }
  }
}
const driveDeps = { trashIfEmpty: Drive.trashIfEmpty, move: Drive.move, ensureFolderPath: Drive.ensureFolderPath, upload: Drive.upload, uploadResumable: Drive.uploadResumable, findFile: Drive.findFile, rename: Drive.rename, folderLink: Drive.folderLink }

/** one budgeted run (nothing when Drive isn't connected) */
export async function runSync(client, opts = {}) {
  if (!(await Drive.connected().catch(() => false))) return { ok: false, skipped: 'not-connected' }
  return syncAssets({ listAssets: () => listAssets(client), getState, putState, getTags, download: downloader(client), drive: driveDeps }, opts)
}
export const assetTick = (client, budgetMs = 20000) => runSync(client, { budgetMs })
/** a live check without names (the Lead tick workflow's `assets` input): what is in Drive, what waits, why something failed */
export async function assetCheck(client, { run = false, budgetMs = 40000 } = {}) {
  const ran = run ? await runSync(client, { budgetMs }).catch(e => ({ error: e.message })) : null
  const [assets, state, drive] = await Promise.all([listAssets(client), getState(), Drive.status().catch(e => ({ connected: false, error: e.message }))])
  const by = {}, reasons = {}
  for (const a of assets) {
    const s = assetStatus(a, state)
    const k = a.source + (a.hold ? ':hold' : '')
    const b = (by[k] ||= { assets: 0, files: 0, synced: 0, pending: 0, failed: 0, gallery: 0, fromIntake: 0, folderDone: 0 })
    b.assets++; b.files += s.total; b.synced += s.synced; b.pending += s.pending; b.failed += s.failed
    b.gallery += a.files.filter(f => f.gallery).length; b.fromIntake += a.files.filter(f => f.fromIntake).length
    if (s.total && s.synced === s.total) b.folderDone++
    const st = (state.assets || {})[a.key] || {}
    for (const f of Object.values(st.failed || {})) { const r = String(f.error || '').replace(/\d+/g, '#').slice(0, 60); reasons[r] = (reasons[r] || 0) + 1 }
  }
  // the folders as they stand in Drive (names = public addresses and sizes): under "Afik HaNahal" or still under the old "Assets"
  const folders = Object.values(state.assets || {}).filter(st => st && st.folderId).map(st => `${st.root === ASSET_ROOT_PATH ? '' : 'Assets / '}${st.folderName || ''}`)
  return { drive: { connected: !!drive.connected, error: drive.error || '' }, totals: syncTotals(assets, state), by, reasons, lastRun: state.lastRun || null, ran, folders, legacy: state.legacyCleared || '' }
}

/** the screen: every asset with its files, their Drive status, and a download URL each (private ones signed for an hour) */
export async function assetsView(client) {
  const [assets, state, drive, tags] = await Promise.all([listAssets(client), getState(), Drive.status().catch(() => ({ connected: false })), getTags()])
  const paths = assets.flatMap(a => a.files.filter(f => f.path).map(f => f.path))
  const signed = {}
  if (client && paths.length) {
    for (let i = 0; i < paths.length; i += 100) {
      const { data } = await client.storage.from(PRIVATE_BUCKET).createSignedUrls(paths.slice(i, i + 100), 3600).catch(() => ({ data: [] }))
      for (const s of data || []) if (s.signedUrl) signed[s.path] = s.signedUrl
    }
  }
  const out = assets.map(a => {
    const t = tags[a.key] || {}
    const files = a.files.map(f => ({ ...f, url: f.url || signed[f.path] || '', drive: fileStatus(a, f, state), ...(f.kind === 'image' && t[f.key] ? { cat: t[f.key] } : {}) }))
    const cover = a.cover || (files.find(f => f.kind === 'image' && f.url) || {}).url || ''
    return { ...a, cover, files, status: assetStatus(a, state) }
  })
  // the root's link (Afik HaNahal) (its id is cached by ensureFolderPath under the path key)
  const folders = ((await getSetting('google_drive').catch(() => ({ value: null }))).value || {}).folders || {}
  const rootId = folders[ASSET_ROOT_PATH]
  return { drive: { ...drive, assetsRoot: rootId ? Drive.folderLink(rootId) : '' }, assets: out, totals: syncTotals(assets, state), log: (state.log || []).slice(-60).reverse() }
}

// "מיון אוטומטי": Claude looks at each photo of one asset (a 512 px copy through the image CDN) and names its category.
// Only the photos without a category, unless `all`; the result is saved as the asset's tags. → { tags, done, skipped }
const CLASSIFY_SYSTEM = `You sort real-estate listing photos for an Israeli brokerage. For each numbered photo answer one category:
interior (inside a home / office: rooms, kitchen, bathroom, balcony seen from inside), exterior (the building, facade, entrance, yard, garden,
pool, street, parking, a balcony or roof terrace seen as an outdoor space), render (a computer rendering / visualization, not a real photo),
plan (a floor plan, site plan, map, document or drawing), view (the view from the property, a landscape or an aerial / drone shot),
other (logos, people, text slides, anything else). Answer every index exactly once.`
export async function classifyAsset(client, key, { all = false } = {}) {
  const view = await assetsView(client)
  const a = view.assets.find(x => x.key === key)
  if (!a) return { error: 'not found' }
  const photos = a.files.filter(f => f.kind === 'image' && f.url && (all || !f.cat)).slice(0, 40)
  if (!photos.length) return { tags: (await getTags())[key] || {}, done: 0, skipped: 'nothing to sort' }
  const thumb = u => `https://wsrv.nl/?url=${encodeURIComponent(u)}&w=512&h=512&fit=inside&output=jpg&q=70`
  const content = []
  photos.forEach((f, i) => { content.push({ type: 'text', text: `Photo ${i}:` }); content.push({ type: 'image', source: { type: 'url', url: thumb(f.url) } }) })
  content.push({ type: 'text', text: `Classify photos 0–${photos.length - 1}.` })
  const schema = { type: 'object', additionalProperties: false, required: ['photos'], properties: { photos: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['i', 'cat'], properties: { i: { type: 'integer' }, cat: { type: 'string', enum: Object.keys(PHOTO_CATS) } } } } } }
  const r = await claudeJson({ system: CLASSIFY_SYSTEM, user: content, schema, model: 'claude-opus-5-5', effort: 'low', maxTokens: 4000, timeout: 50000, feature: 'asset-classify' })
  if (r.error) return { error: r.error, code: r.code }
  const changes = {}
  for (const x of r.data.photos || []) if (photos[x.i] && isCat(x.cat)) changes[photos[x.i].key] = x.cat
  return { tags: await setTags(key, changes), done: Object.keys(changes).length }
}
