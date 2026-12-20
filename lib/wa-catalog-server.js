// The office line's WhatsApp Business catalog ← the site's properties (rules: lib/wa-catalog.js). Green API, measured live on
// 2026-12-07 (auto-tick?wacat=probe): createProduct { name, description, price (₪, a string; read back ×1000), currency,
// countryCode, isHidden, retailerId, url, imageUrl (ONE photo — `images` is refused) } → { productId }; editProduct
// { productId, …the same } → { edited }; deleteProduct { productIds: [] } → { deleted }; getProducts { chatId, productLimit }
// → { products (first 10), paging }; getProduct { chatId, productId }.
//
// State: app_settings `wa_catalog` = { installedAt, items: { [property id]: { productId, hash, at, name, status: ok | error,
// error, tries, by: auto | admin, linked } }, log: [≤ 80], lastRun }. Settings: `wa_catalog_settings` (mode auto | off).
// A property added to the site after `installedAt` goes into the catalog by itself; one that was there before waits for a click
// ("הוספה לקטלוג") — the office already made some items by hand in the app, and a match (the same title / its /p/<id> link) is
// `linked`: never edited or deleted from here. One worker at a time (`wa_catalog_lock`), ≤ `max` changes a run (WhatsApp limits
// catalog changes that come too fast).
import { getSetting, putSetting, sendText } from './automations.js'
import { catalogPlan, catalogItem, itemHash, workOf, catalogTotals, cleanSettings, catalogError, belongsInCatalog } from './wa-catalog.js'

const STATE = 'wa_catalog'
const SETTINGS = 'wa_catalog_settings'
const LOCK = 'wa_catalog_lock'
const MAX_TRIES = 4
const LOG_MAX = 80

const GREEN_INSTANCE = process.env.WA_GREENAPI_INSTANCE || ''
const GREEN_TOKEN = process.env.WA_GREENAPI_TOKEN || ''
const GREEN_BASE = (() => { const r = String(GREEN_INSTANCE).slice(0, 4); return r ? `https://${r}.api.greenapi.com` : 'https://api.green-api.com' })()
export const OFFICE_CHAT = `${String(process.env.BUSINESS_NOTIFY_CHATID || '972559811814').replace(/\D/g, '')}@c.us`

/** one Green call → { status, j, msg } (never throws) */
export async function green(method, body) {
  if (!GREEN_INSTANCE || !GREEN_TOKEN) return { status: 0, j: null, msg: 'Green API לא מוגדר' }
  try {
    let r = await fetch(`${GREEN_BASE}/waInstance${GREEN_INSTANCE}/${method}/${GREEN_TOKEN}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) })
    if (r.status === 429) { await new Promise(ok => setTimeout(ok, 1500)); r = await fetch(`${GREEN_BASE}/waInstance${GREEN_INSTANCE}/${method}/${GREEN_TOKEN}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) }) }
    const t = await r.text()
    let j = null
    try { j = JSON.parse(t) } catch {}
    return { status: r.status, j, msg: r.status === 200 ? '' : String(j?.message || t).slice(0, 300) }
  } catch (e) { return { status: 0, j: null, msg: e.message } }
}

/** Green's create / edit body from an item (no price → the field is left out) */
export function greenBody(item) {
  const b = { name: item.name, description: item.description, currency: item.currency, countryCode: item.countryCode, isHidden: !!item.isHidden, retailerId: item.retailerId, url: item.url, imageUrl: item.images[0] }
  if (item.price) b.price = item.price
  return b
}

export const getState = async () => { const v = (await getSetting(STATE).catch(() => ({ value: null }))).value; return v && typeof v === 'object' ? { items: {}, log: [], ...v } : { items: {}, log: [] } }
export const putState = s => putSetting(STATE, { ...s, log: (s.log || []).slice(-LOG_MAX) })
export const getSettings = async () => cleanSettings((await getSetting(SETTINGS).catch(() => ({ value: null }))).value || {})
export const putSettings = s => putSetting(SETTINGS, cleanSettings(s))

/** the marketing choice per property: show / hide the price (mkt:<id>:settings.showPrice) */
async function priceChoices(client) {
  const out = {}
  try {
    const { data } = await client.from('app_settings').select('key,value').like('key', 'mkt:%:settings')
    for (const r of data || []) { const id = String(r.key).split(':')[1]; if (r.value?.showPrice) out[id] = r.value.showPrice }
  } catch {}
  return out
}

const norm = s => String(s || '').replace(/["'״׳`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLowerCase()
/** an item the office made in the app that is this property: its /p/<id> or ?p=<id> link, or the same title */
export function matchLinked(p, products = []) {
  const id = String(p.id)
  const title = norm(p.title)
  return products.find(x => {
    if (String(x.retailer_id || '').startsWith('afik-')) return false
    const u = String(x.url || '')
    if (new RegExp(`(?:/p/|[?&]p=)${id}(?:\\D|$)`).test(u)) return true
    if (title && norm(x.name) === title) return true
    // "דירת 4 חדרים למכירה | באר יעקב, קציר 16": the property's street with its number in the item's name
    const street = norm(p.street)
    return !!(street && /\d/.test(street) && street.length >= 4 && ` ${norm(x.name)} `.includes(` ${street} `))
  }) || null
}

async function lock(on) {
  if (!on) return putSetting(LOCK, { at: 0 }).catch(() => null)
  const cur = (await getSetting(LOCK).catch(() => ({ value: null }))).value
  if (cur?.at && Date.now() - cur.at < 90e3) return false
  await putSetting(LOCK, { at: Date.now() }).catch(() => null)
  return true
}

/**
 * One run. deps = { properties() → every property (published or not), client (supabase-js), green?, notify? }.
 * opts: { budgetMs, max, add: [ids] (the office's click: add these now, even when older than installedAt), remove: [ids],
 *         dry } → { ok, ran: [{ id, op, ok, error }], totals, offers, skipped }
 */
export async function syncCatalog(deps, { budgetMs = 15000, max = 3, add = [], remove = [], dry = false, now = Date.now() } = {}) {
  const t0 = Date.now()
  const g = deps.green || green
  const settings = await getSettings()
  const state = await getState()
  if (!state.installedAt) { state.installedAt = now; if (!dry) await putState(state) }
  const props = (await deps.properties()) || []
  const choices = deps.client ? await priceChoices(deps.client) : {}
  const addSet = new Set(add.map(String))
  const removeSet = new Set(remove.map(String))
  // "not the same property": the office adds one we had matched to its own item → ours from now on
  for (const id of addSet) if (state.items[id]?.linked) state.items[id] = { unlinked: true, at: now }

  // the office's own items: link them once (first page of the catalog — the newest ones)
  if (!state.linkedAt || addSet.size || now - state.linkedAt > 6 * 3600e3) {
    const r = await g('getProducts', { chatId: OFFICE_CHAT, productLimit: 100 })
    const products = r.j?.products || []
    if (r.status === 200) {
      for (const p of props) {
        const id = String(p.id)
        if (state.items[id]?.productId || state.items[id]?.unlinked) continue
        const m = matchLinked(p, products)
        if (m) state.items[id] = { productId: String(m.id), linked: true, name: m.name || '', at: now, status: 'ok' }
      }
      state.linkedAt = now
      state.catalog = { count: products.length, more: !!r.j?.paging?.after, at: now }
    } else state.catalog = { error: catalogError(r.status, r.msg).he, at: now }
  }

  // linked items are the office's: never part of the plan
  const ours = Object.fromEntries(Object.entries(state.items).filter(([, v]) => !v.linked))
  const plan = catalogPlan(props, ours, { priceOf: p => choices[String(p.id)] !== 'hide' })
  const linkedIds = new Set(Object.entries(state.items).filter(([, v]) => v.linked).map(([k]) => k))
  const visible = plan.filter(x => !linkedIds.has(x.id))
  const isNew = id => Number(id) > Number(state.installedAt || 0)
  const offers = visible.filter(x => x.op === 'create' && !isNew(x.id) && !addSet.has(x.id) && !state.items[x.id]?.want && !state.items[x.id]?.was).map(x => x.id)
  let work = workOf(visible).filter(x => !(x.op === 'create' && offers.includes(x.id)))
  for (const id of removeSet) { const v = state.items[id]; if (v?.productId && !v.linked && !work.some(w => w.id === id && w.op === 'delete')) work.unshift({ id, op: 'delete', why: 'admin' }) }
  if (settings.mode === 'off') work = work.filter(x => addSet.has(x.id) || removeSet.has(x.id))
  // a removed one stays out until it is added again
  work = work.filter(x => !(x.op !== 'delete' && state.items[x.id]?.removed && !addSet.has(x.id)))
  work = work.filter(x => (state.items[x.id]?.tries || 0) < MAX_TRIES || addSet.has(x.id) || removeSet.has(x.id))
  const totals = { ...catalogTotals(visible), linked: linkedIds.size, offers: offers.length }
  if (dry) return { ok: true, dry: true, totals, offers, work: work.map(x => ({ id: x.id, op: x.op })), catalog: state.catalog }
  if (!(await lock(true))) return { ok: true, skipped: 'busy', totals, offers }

  const ran = []
  const byId = new Map(props.map(p => [String(p.id), p]))
  try {
    for (const w of work) {
      if (ran.length >= max || Date.now() - t0 > budgetMs) break
      const cur = state.items[w.id] || {}
      let r
      if (w.op === 'create') {
        r = await g('createProduct', greenBody(w.item))
        if (r.status === 200 && r.j?.productId) state.items[w.id] = { productId: String(r.j.productId), hash: w.hash, at: now, name: w.item.name, status: 'ok', by: addSet.has(w.id) ? 'admin' : 'auto', price: !!w.item.price }
      } else if (w.op === 'update') {
        r = await g('editProduct', { productId: cur.productId, ...greenBody(w.item) })
        if (r.status === 404 || /not found/i.test(r.msg)) {   // deleted in the app → write it again
          r = await g('createProduct', greenBody(w.item))
          if (r.status === 200 && r.j?.productId) state.items[w.id] = { ...cur, productId: String(r.j.productId), hash: w.hash, at: now, name: w.item.name, status: 'ok', error: '', tries: 0, price: !!w.item.price }
        } else if (r.status === 200) state.items[w.id] = { ...cur, hash: w.hash, at: now, name: w.item.name, status: 'ok', error: '', tries: 0, price: !!w.item.price }
      } else {
        r = await g('deleteProduct', { productIds: [cur.productId] })
        if (r.status === 200 || r.status === 404 || /not found/i.test(r.msg)) state.items[w.id] = removeSet.has(w.id) ? { removed: true, at: now, name: cur.name || '', status: 'removed' } : { was: true, at: now, name: cur.name || '', status: 'out' }   // off the site: back in by itself when it returns
      }
      const ok = r.status === 200 || (w.op === 'delete' && (r.status === 404 || /not found/i.test(r.msg)))
      if (!ok) {
        const err = catalogError(r.status, r.msg)
        state.items[w.id] = { ...cur, status: 'error', error: err.he, code: err.code, tries: (cur.tries || 0) + 1, at: now }
        if (w.op === 'create' && addSet.has(w.id)) state.items[w.id].want = true
      }
      const p = byId.get(w.id)
      state.log = [...(state.log || []), { at: now, id: w.id, op: w.op, ok, by: addSet.has(w.id) || removeSet.has(w.id) ? 'admin' : 'auto', name: (p?.title || cur.name || '').slice(0, 80), error: ok ? '' : state.items[w.id]?.error || '' }]
      ran.push({ id: w.id, op: w.op, ok, error: ok ? '' : state.items[w.id]?.error })
      if (ok && w.op === 'create' && !addSet.has(w.id) && settings.notify && deps.notify) await deps.notify(`נוסף לקטלוג הוואטסאפ העסקי: ${w.item.name}\n${w.item.url.split('?')[0]}`).catch(() => null)
      if (!ok && ['not-business', 'no-catalog', 'quota', 'auth', 'rate'].includes(state.items[w.id]?.code)) break   // the same answer for every item
      await new Promise(ok2 => setTimeout(ok2, 1200))
    }
    state.lastRun = { at: now, ran: ran.length, failed: ran.filter(x => !x.ok).length }
    await putState(state)
  } finally { await lock(false) }
  const left = work.length - ran.length
  return { ok: true, ran, totals, offers, left }
}

/** the screen: every property with its catalog state */
export async function catalogView(deps) {
  const [settings, state, props] = await Promise.all([getSettings(), getState(), deps.properties()])
  const choices = deps.client ? await priceChoices(deps.client) : {}
  const rows = (props || []).filter(p => p?.id != null).map(p => {
    const id = String(p.id)
    const v = state.items[id] || {}
    const on = belongsInCatalog(p)
    const item = on ? catalogItem(p, { showPrice: choices[id] !== 'hide' }) : null
    const stale = !!(item && v.productId && !v.linked && v.hash !== itemHash(item))
    const st = v.linked ? 'linked' : v.status === 'error' ? 'error' : v.productId ? (stale ? 'stale' : 'in') : v.removed ? 'removed' : on ? (Number(id) > Number(state.installedAt || Date.now()) || v.was || v.want ? 'pending' : 'offer') : 'off'
    return { id, title: p.title || '', city: p.location || p.city || '', published: p.published !== false, status: st, productId: v.productId || '', linkedTo: v.linked ? v.name || '' : '', error: v.error || '', at: v.at || 0, by: v.by || '', price: item ? !!item.price : null, image: item?.images?.[0] || '', why: on ? '' : (p.published === false ? 'לא באתר' : /sold|rented/i.test(p.status || '') ? 'נמכר / הושכר' : 'בלי תמונה') }
  })
  return { settings, rows, installedAt: state.installedAt || 0, lastRun: state.lastRun || null, catalog: state.catalog || null, log: (state.log || []).slice(-30).reverse(), configured: !!(GREEN_INSTANCE && GREEN_TOKEN) }
}

/** a text notice to the office line (never a photo — it would land in the phone's gallery) */
export const notifyOffice = text => sendText(OFFICE_CHAT.replace('@c.us', ''), text, { linkPreview: false })

// ── The copy package and WhatsApp statuses (2026-12-20) ──
// GET wa-catalog?pack=<id> → bizPack (lib/wa-catalog.js) with the property's catalog state; POST { op: 'status', ids: [id],
// caption, test } → Green sendMediaStatus: the property's main photo with the caption, seen by the office's contacts. A test
// goes to one number that isn't on WhatsApp (Green skips it), so it checks access and publishes to nobody. History in
// `wa_catalog.statusLog` (≤ 40); one property once a day and three a day at most (statusProblem).
import { bizPack, statusProblem, statusError, STATUS_CAPTION_MAX } from './wa-catalog.js'
const STATUS_TEST_TO = ['972500000001@c.us']

export async function packView(deps, id) {
  const [state, props] = await Promise.all([getState(), deps.properties()])
  const p = (props || []).find(x => String(x.id) === String(id))
  if (!p) return null
  const choices = deps.client ? await priceChoices(deps.client) : {}
  const v = state.items[String(p.id)] || {}
  const pack = bizPack(p, { showPrice: choices[String(p.id)] !== 'hide', productId: v.productId || '' })
  const log = (state.statusLog || []).filter(x => String(x.id) === String(p.id)).slice(-5).reverse()
  return { pack, title: p.title || '', published: p.published !== false, statusLog: log, statusWhy: statusProblem(state.statusLog || [], p.id), catalog: { productId: v.productId || '', linked: !!v.linked, status: v.status || '' } }
}

export async function postStatus(deps, id, { caption = '', test = false, now = Date.now() } = {}) {
  const g = deps.green || green
  const view = await packView(deps, id)
  if (!view) return { ok: false, error: 'הנכס לא נמצא.' }
  if (!view.published) return { ok: false, error: 'הנכס לא מפורסם באתר. אפשר לפרסם סטטוס רק לנכס שבאתר.' }
  const photo = view.pack.photos[0]
  if (!photo) return { ok: false, error: 'אין לנכס תמונה.' }
  const state = await getState()
  if (!test) { const why = statusProblem(state.statusLog || [], id, now); if (why) return { ok: false, error: why, code: 'limit' } }
  const text = String(caption || view.pack.statusCaption).replace(/\r/g, '').trim().slice(0, STATUS_CAPTION_MAX)
  const body = { urlFile: photo.replace(/&w=1200&h=1200&fit=inside/, '&w=1080&h=1920&fit=inside'), fileName: `afik-${id}.jpg`, caption: text }
  if (test) body.participants = STATUS_TEST_TO
  const r = await g('sendMediaStatus', body)
  const ok = r.status === 200 && !!r.j?.idMessage
  const err = ok ? null : statusError(r.status, r.msg)
  state.statusLog = [...(state.statusLog || []), { at: now, id: String(id), ok, test: !!test, name: view.title.slice(0, 80), idMessage: r.j?.idMessage || '', error: err?.he || '', code: err?.code || '' }].slice(-40)
  await putState(state)
  return ok ? { ok: true, test: !!test, idMessage: r.j.idMessage } : { ok: false, error: err.he, code: err.code }
}
