// The asset library's server side (lib/asset-sync.js has the rules): which assets exist, their files and where each one
// stands in Google Drive, and the sync runner wired to Supabase (the source of truth) and Drive (lib/google-drive.js).
// API (routed from api/meta.js, admin only):
//   GET  /api/meta/assets               → { drive, assets: [{ …asset, status, files: [{ …file, url, drive }] }], totals, log }
//   POST /api/meta/assets-sync { only, retryFailed } → one budgeted run (the screen calls it again until `done`)
// The background run is `assetTick()` (auto-tick, every 15 minutes, a 20 s budget); "סנכרון עכשיו" runs it at once.
import { assetFromProperty, assetFromIntake, assetStatus, fileStatus, syncAssets, syncTotals, mimeOf, ASSET_ROOT } from './asset-sync.js'
const ASSET_ROOT_PATH = ASSET_ROOT.join('/')
import * as Drive from './google-drive.js'
import { getSetting, putSetting } from './automations.js'
import { createStore } from './property-store.js'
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
    const { data } = await client.from('seller_submissions').select('id,ref,status,purpose,contact_name,city,address,property_type,files,answers,submitted_at').neq('status', 'draft').not('submitted_at', 'is', null).order('submitted_at', { ascending: false }).limit(300)
    rows = data || []
  }
  return [
    ...(Array.isArray(props) ? props : []).map(assetFromProperty),
    ...rows.map(r => assetFromIntake(r, { headline: headline(r.answers || {}, 'he') })),
  ].filter(a => a && a.files.length)
}

const getState = async () => (await getSetting(KEY).catch(() => ({ value: null }))).value || {}
const putState = s => putSetting(KEY, s)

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
const driveDeps = { ensureFolderPath: Drive.ensureFolderPath, upload: Drive.upload, uploadResumable: Drive.uploadResumable, findFile: Drive.findFile, rename: Drive.rename, folderLink: Drive.folderLink }

/** one budgeted run (nothing when Drive isn't connected) */
export async function runSync(client, opts = {}) {
  if (!(await Drive.connected().catch(() => false))) return { ok: false, skipped: 'not-connected' }
  return syncAssets({ listAssets: () => listAssets(client), getState, putState, download: downloader(client), drive: driveDeps }, opts)
}
export const assetTick = (client, budgetMs = 20000) => runSync(client, { budgetMs })

/** the screen: every asset with its files, their Drive status, and a download URL each (private ones signed for an hour) */
export async function assetsView(client) {
  const [assets, state, drive] = await Promise.all([listAssets(client), getState(), Drive.status().catch(() => ({ connected: false }))])
  const paths = assets.flatMap(a => a.files.filter(f => f.path).map(f => f.path))
  const signed = {}
  if (client && paths.length) {
    for (let i = 0; i < paths.length; i += 100) {
      const { data } = await client.storage.from(PRIVATE_BUCKET).createSignedUrls(paths.slice(i, i + 100), 3600).catch(() => ({ data: [] }))
      for (const s of data || []) if (s.signedUrl) signed[s.path] = s.signedUrl
    }
  }
  const out = assets.map(a => {
    const files = a.files.map(f => ({ ...f, url: f.url || signed[f.path] || '', drive: fileStatus(a, f, state) }))
    const cover = a.cover || (files.find(f => f.kind === 'image' && f.url) || {}).url || ''
    return { ...a, cover, files, status: assetStatus(a, state) }
  })
  // the Assets root's link (its id is cached by ensureFolderPath under the path key)
  const folders = ((await getSetting('google_drive').catch(() => ({ value: null }))).value || {}).folders || {}
  const rootId = folders[ASSET_ROOT_PATH]
  return { drive: { ...drive, assetsRoot: rootId ? Drive.folderLink(rootId) : '' }, assets: out, totals: syncTotals(assets, state), log: (state.log || []).slice(-60).reverse() }
}
