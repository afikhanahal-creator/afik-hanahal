import { createHash } from 'crypto'
import { adminKeyOk, roleGate } from '../lib/admin-auth.js'
// Vercel serverless — proxies property GET to Render backend
import { sendJson } from '../lib/http.js'
import { isPreviewBot, renderSharePage, renderLanding, targetUrl } from '../lib/share-page.js'
import { resolveParcel, govmapParcelUrl } from '../lib/parcel-locate.js'
import { createFeed } from '../lib/property-feed.js'
import { propertiesChanged } from '../lib/site-rebuild.js'
import { kickAssetSync, kickCatalog } from '../lib/asset-kick.js'
import { waitUntil } from '@vercel/functions'
import { slimInlinePhotos, slimList } from '../lib/slim-photos.js'
import { shrinkStoragePhotos, recacheStorage } from '../lib/shrink-photos.js'
import { createTrash, trashFind, trashRemove, trashView } from '../lib/property-trash.js'
import { goTarget } from '../lib/ads.js'
import { countClickRest } from '../lib/ads-server.js'
const RENDER = process.env.RENDER_URL || 'https://afik-hanahal-server.onrender.com'
const SUPA_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''

// ── /media/<bucket>/<path> → image from Supabase public storage, cached on Vercel's CDN ──────
// Supabase's free tier meters every image byte a browser pulls (5 GB/month), and a listing site
// burns through that in days. Vercel's edge caches this response for a year per region, so each
// photo leaves Supabase once and every later visitor is served from the CDN.
const SUPA_URL = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
const IMG_PATH_RE = /^[\w\-./%()~!,+ \u0590-\u05FF]{3,400}$/
// Public list: the properties table first, then Render (within 2.5 s), then the Supabase snapshot (lib/property-feed.js)
// Every list the feed stores has its inline (base64) photos moved to Storage first (lib/slim-photos.js slimList)
const slimTransform = list => slimList(list, { supaUrl: SUPA_URL, supaKey: SUPA_KEY }).then(r => r.list)
const feed = createFeed({ renderUrl: RENDER, supaUrl: SUPA_URL, supaKey: SUPA_KEY, transformList: slimTransform })
// Last resort for the feed: the list published with the last deploy (scripts/build-properties.mjs)
const staticListUrl = req => `${String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim()}://${String(req.headers['x-forwarded-host'] || req.headers.host || 'www.afikhanahal.co.il').split(',')[0].trim()}/properties.json`
async function serveImage(req, res, rawPath) {
  const path = String(rawPath || '').replace(/^\/+/, '')
  if (!SUPA_URL || !IMG_PATH_RE.test(path) || path.includes('..')) return res.status(400).send('bad path')
  try {
    const r = await fetch(`${SUPA_URL}/storage/v1/object/public/${path.split('/').map(seg => encodeURIComponent(decodeURIComponent(seg))).join('/')}`, { signal: AbortSignal.timeout(20000) })
    if (!r.ok) { res.setHeader('Cache-Control', 'public, max-age=60'); return res.status(r.status === 404 ? 404 : 502).send('not found') }
    const type = r.headers.get('content-type') || ''
    if (!/^(image|video)\//.test(type)) { res.setHeader('Cache-Control', 'public, max-age=60'); return res.status(415).send('not media') }
    const buf = Buffer.from(await r.arrayBuffer())
    if (buf.length > 4400000) return res.redirect(302, `${SUPA_URL}/storage/v1/object/public/${path}`)  // above the function response cap: let the browser fetch it directly
    res.setHeader('Content-Type', type)
    res.setHeader('Content-Length', String(buf.length))
    res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, immutable')
    res.setHeader('Access-Control-Allow-Origin', '*')
    return res.status(200).send(buf)
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store')
    return res.status(502).send('upstream error')
  }
}

// The deployed index.html (with this deploy's asset hashes) as the landing page template, cached briefly
let templateCache = null
async function siteTemplate(origin) {
  if (templateCache && Date.now() - templateCache.at < 300000) return templateCache.html
  try {
    const r = await fetch(`${origin}/index.html`, { signal: AbortSignal.timeout(3000) })
    const html = r.ok ? await r.text() : ''
    if (html.includes('<div id="root">')) { templateCache = { at: Date.now(), html }; return html }
  } catch {}
  return templateCache ? templateCache.html : null
}

// ── /p/<id> → property share link (rich preview for social crawlers, instant redirect for people) ──
async function serveShare(req, res) {
  const id = String(req.query.share || '').trim().slice(0, 80)
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'www.afikhanahal.co.il').split(',')[0].trim()
  const origin = `${String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim()}://${host}`
  const lang = req.query.lang === 'en' ? 'en' : 'he'
  if (!id) { res.setHeader('Cache-Control', 'no-store'); return res.redirect(302, '/#properties') }
  const target = targetUrl(id, req.query)
  // Crawlers give up after a few seconds: the snapshot answers at once, the live list only if needed
  let prop = null
  try { prop = (await feed.getOne(id, { staticUrl: staticListUrl(req), fast: true })).property } catch {}
  // Found → the instant landing page (the property in plain HTML + the full site underneath). It is the
  // same for crawlers and people, so the edge caches it. (Properties that existed at the last deploy are
  // served as static files from dist/p/<id>/ and never reach this function.)
  if (prop) {
    const template = await siteTemplate(origin)
    if (template) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8')
      res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=86400')
      return res.status(200).send(renderLanding(template, prop, { origin, lang }))
    }
  }
  res.setHeader('Cache-Control', 'no-store')          // the response depends on who asks (crawler vs person)
  if (!isPreviewBot(req.headers['user-agent'])) return res.redirect(302, target)
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('X-Robots-Tag', 'noindex')
  if (!prop) return res.status(200).send(renderSharePage({ id, title: lang === 'en' ? 'Afik Hanahal properties' : 'הנכסים של אפיק הנחל' }, { origin, lang, target: '/#properties' }))
  return res.status(200).send(renderSharePage(prop, { origin, lang, target }))
}

// ── /api/properties?parcel=<gush>-<helka> → the parcel's map point for the GovMap widget ─────────────
// Resolved server-side from several GovMap sources (see lib/parcel-locate.js). Parcels don't move, so a
// hit is cached on the CDN for a month; a miss only briefly, so a GovMap outage heals by itself.
const parcelCache = new Map()
async function serveParcel(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  const [gush, helka] = String(req.query.parcel || '').split(/[-_/,\s]+/)
  const key = `${parseInt(gush, 10)}-${parseInt(helka, 10)}`
  let r = parcelCache.get(key)
  if (!r || Date.now() - r.at > (r.data.ok ? 864e5 : 6e4)) {
    r = { at: Date.now(), data: await resolveParcel(gush, helka) }
    if (r.data.error !== 'bad_input') parcelCache.set(key, r)
    if (parcelCache.size > 500) parcelCache.delete(parcelCache.keys().next().value)
  }
  const data = { ...r.data, govmapUrl: r.data.error === 'bad_input' ? null : govmapParcelUrl(parseInt(gush, 10), parseInt(helka, 10)) }
  if (!data.ok) console.warn('[parcel]', key, JSON.stringify(data.tried))
  res.setHeader('Cache-Control', data.ok ? 'public, s-maxage=2592000, stale-while-revalidate=86400' : 'public, s-maxage=60')
  return sendJson(req, res, data, data.error === 'bad_input' ? 400 : 200)
}

// ── POST /api/properties?changed=1 (admin) → a property was saved / removed: refresh the snapshot now and
// rebuild the instant landing pages (lib/site-rebuild.js: only when the published list changed, ≤ once / 2 h; ?force=1
// = the probe's manual rebuild). The admin panel calls it 15 s after the last save.
async function serveChanged(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  const key = (req.headers.authorization || '').replace(/^Bearer\s+/i, '') || String(req.query.key || '')   // ?key= for sendBeacon on tab close
  if (!adminKeyOk(key)) return res.status(401).json({ error: 'unauthorized' })
  // A save may have carried a photo inline (an old client, the Render server's own fallback): move it out first,
  // then refresh the snapshot / rebuild as usual (the rebuild is throttled, so this never doubles it)
  const slim = await slimInlinePhotos({ supaUrl: SUPA_URL, supaKey: SUPA_KEY, budgetMs: 8000, onDone: list => feed.pushSnapshot(list) }).catch(e => ({ error: e.message }))
  await feed.cleanSnapshot().catch(() => {})
  const out = await propertiesChanged({ renderUrl: RENDER, supaUrl: SUPA_URL, supaKey: SUPA_KEY, force: req.query.force === '1' })
  waitUntil(kickAssetSync(req.headers.host))   // a saved property's photos / videos → its folder in Google Drive (lib/asset-kick.js)
  waitUntil(kickCatalog(req.headers.host))   // a property that went live / changed → the WhatsApp Business catalog (lib/wa-catalog-server.js)
  return res.status(200).json({ ...out, slim: { uploaded: slim.uploaded || 0, remaining: slim.remaining || 0, error: slim.error } })
}

// ── GET /api/properties?health=1 → where the public list comes from right now (no secrets): Render up /
// asleep / suspended, snapshot age and size, deploy-time list. Read by the admin home and scripts/probe-site.mjs.
async function serveHealth(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Access-Control-Allow-Origin', '*')
  const h = await feed.health({ staticUrl: staticListUrl(req) })
  // Which optional integrations this deployment can see (presence only — never values)
  // The key's type (from its public prefix) and a short fingerprint, so a probe can tell whether a rotated key reached
  // this deployment — never the key itself
  const ak = String(process.env.ANTHROPIC_API_KEY || '').trim()
  const anthropicKey = ak ? { type: /^sk-ant-admin/.test(ak) ? 'admin' : /^sk-ant-oat/.test(ak) ? 'oauth' : /^sk-ant-api/.test(ak) ? 'api' : 'unknown', fp: createHash('sha256').update(ak).digest('hex').slice(0, 8), trimmed: ak !== String(process.env.ANTHROPIC_API_KEY) } : null
  const env = { anthropic: !!process.env.ANTHROPIC_API_KEY, anthropicKey, anthropicWorkspace: !!process.env.ANTHROPIC_WORKSPACE_ID, deployHook: !!process.env.VERCEL_DEPLOY_HOOK_URL, ga4: !!(process.env.GA4_SERVICE_ACCOUNT_JSON || process.env.GOOGLE_SERVICE_ACCOUNT_JSON || ((process.env.GA4_CLIENT_EMAIL || process.env.GA_SA_CLIENT_EMAIL) && (process.env.GA4_PRIVATE_KEY || process.env.GA_SA_PRIVATE_KEY))), greenApi: !!(process.env.WA_GREENAPI_INSTANCE && process.env.WA_GREENAPI_TOKEN) }
  return res.status(200).json({ ...h, env, at: new Date().toISOString() })
}

// ── POST /api/properties?snapshot=1 (admin) { list } → the admin panel's copy of the property list, kept as the
// public snapshot when Render can't answer for itself (suspended / down) — so the site, the shared links and
// the next deploy still have every property. While Render answers, its own list is stored instead.
async function serveSnapshotPush(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  const key = (req.headers.authorization || '').replace(/^Bearer\s+/i, '') || String(req.query.key || '')
  if (!adminKeyOk(key)) return res.status(401).json({ error: 'unauthorized' })
  let body = req.body
  if (typeof body === 'string') { try { body = JSON.parse(body) } catch { body = null } }
  const list = body && Array.isArray(body.list) ? body.list : Array.isArray(body) ? body : null
  if (!list) return res.status(400).json({ error: 'expected { list: [...] }' })
  const out = await feed.pushSnapshot(list)
  return res.status(200).json(out)
}

// ── POST /api/properties?slim=1 (admin) → move photos stored inline (base64) into Supabase Storage now
// (lib/slim-photos.js). It also runs by itself after every save, daily, and from the admin panel.
const slimDone = async list => ({ snapshot: await feed.pushSnapshot(list).catch(e => ({ error: e.message })), rebuild: await propertiesChanged({ renderUrl: RENDER, supaUrl: SUPA_URL, supaKey: SUPA_KEY }).catch(e => ({ error: e.message })) })
async function serveSlim(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  const key = (req.headers.authorization || '').replace(/^Bearer\s+/i, '') || String(req.query.key || '')
  if (!adminKeyOk(key)) return res.status(401).json({ error: 'unauthorized' })
  const report = await slimInlinePhotos({ supaUrl: SUPA_URL, supaKey: SUPA_KEY, budgetMs: Number(req.query.budget) || 12000, maxPhotos: Number(req.query.max) || 12, onDone: slimDone })
  // The list the site actually serves (the stored snapshot — Render's list, or the admin's copy): cleaned too
  report.snapshotClean = await feed.cleanSnapshot().catch(e => ({ changed: false, reason: e.message }))
  if (report.snapshotClean.changed) report.rebuild = await propertiesChanged({ renderUrl: RENDER, supaUrl: SUPA_URL, supaKey: SUPA_KEY }).catch(e => ({ error: e.message }))
  return res.status(report.error && !report.snapshotClean.changed ? 502 : 200).json(report)
}

// ── POST /api/properties?shrink=1 (admin) → oversized photo originals in Storage re-encoded in place (lib/shrink-photos.js)
async function serveShrink(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  const key = (req.headers.authorization || '').replace(/^Bearer\s+/i, '') || String(req.query.key || '')
  if (!adminKeyOk(key)) return res.status(401).json({ error: 'unauthorized' })
  const report = await shrinkStoragePhotos({ supaUrl: SUPA_URL, supaKey: SUPA_KEY, budgetMs: Number(req.query.budget) || 20000, maxPhotos: Number(req.query.max) || 8 })
  return res.status(200).json(report)
}

// ── POST /api/properties?recache=1 (admin) → public files without a long cache header written back with one (lib/shrink-photos.js)
async function serveRecache(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  const key = (req.headers.authorization || '').replace(/^Bearer\s+/i, '') || String(req.query.key || '')
  if (!adminKeyOk(key)) return res.status(401).json({ error: 'unauthorized' })
  const report = await recacheStorage({ supaUrl: SUPA_URL, supaKey: SUPA_KEY, budgetMs: Math.min(Number(req.query.budget) || 22000, 24000), maxBytes: Math.min(Number(req.query.mb) || 120, 300) * 1e6 })
  return res.status(200).json(report)
}

// ── POST /api/properties?upsert=1 (admin) { ...property } | { list: [...] } → written into the properties table
// (lib/property-store.js): the durable copy the site reads. The admin panel calls it after every save (Render's own
// write to that table fails silently) and instead of Render while Render is down. The snapshot follows at once.
async function serveUpsert(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  const key = (req.headers.authorization || '').replace(/^Bearer\s+/i, '') || String(req.query.key || '')
  if (!adminKeyOk(key)) return res.status(401).json({ error: 'unauthorized' })
  let body = req.body
  if (typeof body === 'string') { try { body = JSON.parse(body) } catch { body = null } }
  const list = body && Array.isArray(body.list) ? body.list : body && typeof body === 'object' && body.id != null ? [body] : null
  if (!list) return res.status(400).json({ error: 'expected a property or { list: [...] }' })
  const clean = await slimList(list, { supaUrl: SUPA_URL, supaKey: SUPA_KEY, budgetMs: 10000 }).then(r => r.list).catch(() => list)   // never store a photo inline
  const out = await feed.store.upsertMany(clean).catch(e => ({ saved: [], errors: [e.message] }))
  feed.invalidate()
  const refreshed = out.saved.length ? await feed.getList().then(r => ({ source: r.source, count: r.list.length }), e => ({ error: e.message })) : null
  return res.status(out.saved.length ? 200 : 502).json({ ok: out.saved.length > 0, ...out, storage: 'supabase', list: refreshed })
}
// ── POST /api/properties?remove=<id> (admin) → the property leaves the properties table (and so the site)
async function serveRemove(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  const key = (req.headers.authorization || '').replace(/^Bearer\s+/i, '') || String(req.query.key || '')
  if (!adminKeyOk(key)) return res.status(401).json({ error: 'unauthorized' })
  try {
    // the whole property goes to the trash first (lib/property-trash.js): the stored row, else the admin's copy sent with
    // the request — a failed copy never blocks the delete, but it is reported
    let body = req.body
    if (typeof body === 'string') { try { body = JSON.parse(body) } catch { body = null } }
    let kept = false
    try {
      const stored = await feed.store.one(req.query.remove).catch(() => null)
      const prop = stored || (body && body.property && String(body.property.id) === String(req.query.remove) ? body.property : null)
      if (prop) { await trash.add(prop, { by: 'admin' }); kept = true }
    } catch (e) { console.warn('[properties] trash:', e.message) }
    const r = await feed.store.remove(req.query.remove)
    feed.invalidate()
    const refreshed = await feed.getList().then(x => ({ source: x.source, count: x.list.length }), e => ({ error: e.message }))
    return res.status(200).json({ ok: true, ...r, trash: kept, list: refreshed })
  } catch (e) { return res.status(/positive integer/.test(e.message) ? 400 : 502).json({ ok: false, error: e.message }) }
}

const trash = createTrash({ supaUrl: SUPA_URL, supaKey: SUPA_KEY })
// ── GET /api/properties?trash=1 (admin) → { items } the deleted properties (newest first, 180 days)
// ── POST /api/properties?restore=<id> (admin) → the property back in the properties table, out of the trash
async function serveTrash(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  const key = (req.headers.authorization || '').replace(/^Bearer\s+/i, '') || String(req.query.key || '')
  if (!adminKeyOk(key)) return res.status(401).json({ error: 'unauthorized' })
  try {
    if (req.query.restore !== undefined) {
      if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
      const list = await trash.read()
      const hit = trashFind(list, req.query.restore)
      if (!hit) return res.status(404).json({ ok: false, error: 'not in the trash' })
      const property = { ...hit.property, restoredAt: new Date().toISOString() }
      await feed.store.upsert(property)
      await trash.put(trashRemove(list, req.query.restore))
      feed.invalidate()
      return res.status(200).json({ ok: true, property })
    }
    return sendJson(req, res, { items: trashView(await trash.read()) })
  } catch (e) { return res.status(502).json({ ok: false, error: e.message }) }
}

// ── /api/properties?one=<id> → a single published property (the page a share link opens) ─────────
// A few KB instead of the whole list, so a colleague opening a shared link sees the property at once.
async function serveOne(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  const id = String(req.query.one || '').trim().slice(0, 80)
  if (!id) return res.status(400).json({ error: 'missing id' })
  try {
    const { source, property } = await feed.getOne(id, { staticUrl: staticListUrl(req) })
    res.setHeader('X-Feed-Source', source)
    if (!property) { res.setHeader('Cache-Control', 'public, s-maxage=30'); return res.status(404).json({ error: 'not found' }) }
    res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=86400')
    return sendJson(req, res, property)
  } catch (e) {
    return res.status(502).json({ error: e.message })
  }
}

// Render's list with each property replaced by the table's copy when the table's is newer (updatedAt). Only the
// stamps are read on every admin load (a few bytes a row); a full row only for a property that really is newer.
async function tableUpdatedAt() {
  if (!SUPA_URL || !SUPA_KEY) return null
  try {
    const r = await fetch(`${SUPA_URL}/rest/v1/properties?select=id,u:data->>updatedAt`, { headers: { apikey: SUPA_KEY, Authorization: `Bearer ${SUPA_KEY}` }, signal: AbortSignal.timeout(3000) })
    return r.ok ? await r.json() : null
  } catch { return null }
}
export async function newerFromTable(list, stamps, readOne = id => feed.store.one(id)) {
  if (!Array.isArray(stamps) || !stamps.length) return list
  // updatedAt is stored either as an ISO string or as milliseconds (Date.now() from the admin)
  const t = v => { const n = Number(v); return Number.isFinite(n) && n > 1e11 ? n : Date.parse(v || '') || 0 }
  const at = new Map(stamps.map(x => [String(x.id), t(x.u)]))
  const newer = list.filter(p => p && (at.get(String(p.id)) || 0) > t(p.updatedAt)).slice(0, 20)
  if (!newer.length) return list
  const rows = new Map()
  await Promise.all(newer.map(p => readOne(p.id).then(row => { if (row) rows.set(String(p.id), row) }, () => {})))
  return list.map(p => rows.get(String(p && p.id)) || p)
}

export default async function handler(req, res) {
  if (await roleGate(req, res)) return   // the person's role (lib/admin-roles.js)
  if (req.query && req.query.img !== undefined) return serveImage(req, res, req.query.img)
  if (req.query && req.query.share !== undefined) return serveShare(req, res)
  // an ad's tracking link /m/<code> (vercel.json): straight on to the property's page with the ad's UTM; the click is counted after
  // the answer (a link preview / crawler apart) — lib/ads.js
  if (req.query && req.query.go !== undefined) {
    const code = String(req.query.go || '').slice(0, 30)
    res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Robots-Tag', 'noindex')
    waitUntil(countClickRest({ supaUrl: SUPA_URL, supaKey: SUPA_KEY }, code, req.headers['user-agent'] || '').catch(() => null))
    return res.redirect(302, goTarget(code, undefined, String(req.query.lang || '')))
  }
  if (req.query && req.query.parcel !== undefined) return serveParcel(req, res)
  if (req.query && req.query.one !== undefined) return serveOne(req, res)
  if (req.query && req.query.changed !== undefined) return serveChanged(req, res)
  if (req.query && req.query.health !== undefined) return serveHealth(req, res)
  if (req.query && req.query.snapshot !== undefined) return serveSnapshotPush(req, res)
  if (req.query && req.query.slim !== undefined) return serveSlim(req, res)
  if (req.query && req.query.shrink !== undefined) return serveShrink(req, res)
  if (req.query && req.query.recache !== undefined) return serveRecache(req, res)
  if (req.query && req.query.upsert !== undefined) return serveUpsert(req, res)
  if (req.query && req.query.remove !== undefined) return serveRemove(req, res)
  if (req.query && (req.query.trash !== undefined || req.query.restore !== undefined)) return serveTrash(req, res)
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization')
  if (req.method === 'OPTIONS') return res.status(200).end()

  const authHeader = req.headers.authorization || ''
  const isAdmin    = !!authHeader   // admins send a Bearer token

  // Public read: never left hanging on a sleeping Render (see lib/property-feed.js). CDN-cached;
  // a snapshot answer is cached briefly so the edge picks up the live list once Render is awake.
  if (!isAdmin) {
    try {
      const r = await feed.getList({ staticUrl: staticListUrl(req) })
      res.setHeader('X-Feed-Source', r.source)
      res.setHeader('Cache-Control', r.source === 'table' ? 'public, s-maxage=120, stale-while-revalidate=86400' : r.source === 'render' ? 'public, s-maxage=300, stale-while-revalidate=86400' : 'public, s-maxage=30, stale-while-revalidate=86400')
      return sendJson(req, res, r.list)
    } catch (e) {
      console.error('[properties vercel] public GET error:', e.message)
      return res.status(502).json({ error: e.message })
    }
  }

  const tableStamps = tableUpdatedAt()
  try {
    const r = await fetch(`${RENDER}/api/properties`, {
      headers: { Authorization: authHeader },
      signal:  AbortSignal.timeout(13000),
    })
    if (r.ok) {
      const body = await r.text()
      let data = JSON.parse(body)
      // The properties table is the source of truth: a property fixed there more recently than Render's copy (a server-side
      // fix, Render's memory not refreshed yet) wins — else the old copy reaches the admin, its next save and the snapshot
      if (Array.isArray(data)) data = await newerFromTable(data, await tableStamps)
      // Admin reads always bypass the cache so edits show at once — and every good admin read also keeps the
      // public snapshot current (the admin panel is the one client that talks to Render all day).
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate')
      if (Array.isArray(data)) await feed.saveSnapshot(data.filter(p => p && p.published !== false)).catch(() => {})
      return sendJson(req, res, data)
    }
    // Render down (suspended / crashed): the admin gets the properties table (hidden ones included), else the last known list
    const all = await feed.getAll().catch(() => null)
    if (all) { res.setHeader('X-Feed-Source', 'table'); res.setHeader('Cache-Control', 'no-store'); return sendJson(req, res, all) }
    const fb = await feed.getList({ staticUrl: staticListUrl(req) }).catch(() => null)
    if (fb) { res.setHeader('X-Feed-Source', fb.source); res.setHeader('Cache-Control', 'no-store'); return sendJson(req, res, fb.list) }
    console.warn('[properties vercel] Render returned', r.status)
    return res.status(r.status).json({ error: 'Backend error' })
  } catch (e) {
    // Render unreachable / timed out: the properties table (every property, hidden ones included)
    const all = await feed.getAll().catch(() => null)
    if (all) { res.setHeader('X-Feed-Source', 'table'); res.setHeader('Cache-Control', 'no-store'); return sendJson(req, res, all) }
    console.error('[properties vercel] GET error:', e.message)
    return res.status(502).json({ error: e.message })
  }
}
