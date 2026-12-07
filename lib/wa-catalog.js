// The office line's WhatsApp Business catalog, kept in step with the site (2026-12-07 — the office: "make it easy to put the
// photos and the details of every new property on the site into our WhatsApp Business catalog").
//
// Pure rules (tested in lib/wa-catalog.test.mjs). The line is the WhatsApp Business app behind Green API
// (createProduct / editProduct / deleteProduct / getProducts); the server side is lib/wa-catalog-server.js.
//
// One item per property on the site, keyed `afik-<property id>` (retailerId): the title, the price as the site shows it
// (hidden → no price, "מחיר בפנייה" in the description), the facts in one line, the office's own description (cut on a
// sentence), the link to the property's page and up to 10 photos as JPEG through the image CDN. An item is written again
// only when what it would say changed (`itemHash`); a property that leaves the site (hidden, sold, rented, deleted) leaves
// the catalog. Nothing here invents a fact: every value comes from the property record.
import { createHash } from 'node:crypto'
import { supabaseSource } from './img-url.js'

export const MAX_IMAGES = 10
export const NAME_MAX = 120
export const DESC_MAX = 1200
export const OFFICE_PHONE = '055-981-1814'
export const ORIGIN = 'https://www.afikhanahal.co.il'

const txt = v => String(v ?? '').replace(/\s+/g, ' ').trim()
const num = v => { const n = Number(String(v ?? '').replace(/[^\d.]/g, '')); return Number.isFinite(n) && n > 0 ? n : 0 }
const fmt = n => Math.round(n).toLocaleString('en-US')
const isRent = p => p.category === 'rentals' || /השכרה|שכירות|rent/i.test(`${p.dealType || ''} ${p.transactionType || ''}`)

/** a property the catalog should carry: published, not sold / rented, with a title and a photo */
export function belongsInCatalog(p = {}) {
  if (!p || p.published === false) return false
  if (/sold|rented|נמכר|הושכר/i.test(`${p.status || ''}`)) return false
  return !!txt(p.title) && catalogImages(p).length > 0
}

/** the photos as JPEG through wsrv (WhatsApp takes JPEG / PNG by URL), originals first, never inline data */
export function catalogImages(p = {}, max = MAX_IMAGES) {
  const seen = new Set()
  const out = []
  for (const raw of Array.isArray(p.images) ? p.images : []) {
    const u = typeof raw === 'string' ? raw : raw?.url
    if (!u || !/^https:\/\//.test(u)) continue
    const src = supabaseSource(u) || u.split('#')[0]
    if (seen.has(src)) continue
    seen.add(src)
    out.push(`https://wsrv.nl/?url=${encodeURIComponent(src)}&w=1200&h=1200&fit=inside&output=jpg&q=82`)
    if (out.length >= max) break
  }
  return out
}

/** cut a text at the last sentence end before `max` (else the last space) */
export function cutText(t, max) {
  const s = String(t || '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim()
  if (s.length <= max) return s
  const part = s.slice(0, max)
  const end = Math.max(part.lastIndexOf('. '), part.lastIndexOf('.\n'), part.lastIndexOf('! '), part.lastIndexOf('?'))
  if (end > max * 0.5) return part.slice(0, end + 1).trim()
  const sp = part.lastIndexOf(' ')
  return `${part.slice(0, sp > 0 ? sp : max).trim()}…`
}

/** the facts in one short line: "4 חדרים · 120 מ״ר · מרפסת 12 מ״ר · קומה 3 מתוך 8 · חניה" */
export function factsLine(p = {}) {
  const parts = []
  if (num(p.rooms)) parts.push(`${num(p.rooms)} חדרים`)
  const size = num(p.size) || num(p.buildSqm)
  if (size) parts.push(`${fmt(size)} מ״ר`)
  if (num(p.balconySqm)) parts.push(`מרפסת ${fmt(num(p.balconySqm))} מ״ר`)
  if (num(p.gardenSqm)) parts.push(`גינה ${fmt(num(p.gardenSqm))} מ״ר`)
  if (num(p.plotSqm)) parts.push(`מגרש ${fmt(num(p.plotSqm))} מ״ר`)
  else if (num(p.dunams)) parts.push(`${num(p.dunams)} דונם`)
  const floor = txt(p.floor)
  if (floor) parts.push(txt(p.totalFloors) ? `קומה ${floor} מתוך ${txt(p.totalFloors)}` : `קומה ${floor}`)
  const park = num(p.parkingCount)
  if (park) parts.push(park > 1 ? `${park} חניות` : 'חניה')
  else if (p.parking === true) parts.push('חניה')
  if (p.elevator === true) parts.push('מעלית')
  if (p.mamad === true || p.safeRoom === true) parts.push('ממ״ד')
  return parts.join(' · ')
}

/** the place: "נווה נאמן, הוד השרון" (the street only when the address isn't hidden) */
export function placeLine(p = {}) {
  const street = p.hideAddress ? '' : txt(p.street)
  return [street, txt(p.neighborhood), txt(p.location || p.city)].filter(Boolean).join(', ')
}

/** what the catalog item says → { retailerId, name, description, price, currency, countryCode, url, images, isHidden } */
export function catalogItem(p = {}, { showPrice = true, origin = ORIGIN } = {}) {
  const price = num(p.price)
  const withPrice = showPrice && price > 0
  const rent = isRent(p)
  const lines = []
  const place = placeLine(p)
  if (place) lines.push(place)
  const facts = factsLine(p)
  if (facts) lines.push(facts)
  if (!withPrice) lines.push('מחיר בפנייה')
  else if (rent) lines.push(`₪${fmt(price)} לחודש`)
  const own = txt(p.description) ? cutText(String(p.description), 700) : ''
  if (own) lines.push('', own)
  lines.push('', `לפרטים ולתיאום ביקור: ${OFFICE_PHONE}`)
  const url = p.id != null ? `${origin}/p/${p.id}?utm_source=whatsapp&utm_medium=catalog&utm_campaign=prop-${p.id}` : origin
  return {
    retailerId: `afik-${p.id}`,
    name: cutText(txt(p.title), NAME_MAX).replace(/…$/, ''),
    description: cutText(lines.join('\n'), DESC_MAX),
    price: withPrice ? String(Math.round(price)) : '',
    currency: 'ILS',
    countryCode: 'IL',
    url,
    images: catalogImages(p),
    isHidden: false,
  }
}

/** a short hash of what the item says — written again only when it changes */
export const itemHash = item => createHash('sha256').update(JSON.stringify([item.name, item.description, item.price, item.url, item.images, item.isHidden])).digest('hex').slice(0, 16)

/**
 * What to do with every property → [{ id, op: create | update | delete | keep | skip, why }].
 * state = { [propertyId]: { productId, hash, ... } } (app_settings.wa_catalog.items).
 * priceOf(p) → true / false (show the price?) — the marketing choice, else the site's own price.
 */
export function catalogPlan(properties = [], state = {}, { priceOf = () => true, origin = ORIGIN } = {}) {
  const plan = []
  const seen = new Set()
  for (const p of properties) {
    if (p?.id == null) continue
    const id = String(p.id)
    seen.add(id)
    const have = state[id]
    if (!belongsInCatalog(p)) {
      if (have?.productId) plan.push({ id, op: 'delete', why: p.published === false ? 'hidden' : 'sold' })
      else plan.push({ id, op: 'skip', why: !txt(p.title) ? 'no-title' : catalogImages(p).length ? 'off-site' : 'no-photo' })
      continue
    }
    const item = catalogItem(p, { showPrice: priceOf(p) !== false, origin })
    const hash = itemHash(item)
    if (!have?.productId) plan.push({ id, op: 'create', item, hash })
    else if (have.hash !== hash) plan.push({ id, op: 'update', item, hash, productId: have.productId })
    else plan.push({ id, op: 'keep' })
  }
  for (const [id, have] of Object.entries(state)) if (!seen.has(id) && have?.productId) plan.push({ id, op: 'delete', why: 'deleted' })
  return plan
}

/** the order of work: new properties first, then changes, then removals */
const OP_ORDER = { create: 0, update: 1, delete: 2 }
export const workOf = plan => plan.filter(x => x.op in OP_ORDER).sort((a, b) => OP_ORDER[a.op] - OP_ORDER[b.op])

/** counts for the screen / the probe */
export function catalogTotals(plan = []) {
  const t = { inCatalog: 0, create: 0, update: 0, delete: 0, skip: 0 }
  for (const x of plan) {
    if (x.op === 'keep') t.inCatalog++
    else if (x.op in t) t[x.op]++
  }
  return t
}

export const DEFAULT_SETTINGS = { mode: 'auto', notify: true }
export function cleanSettings(s = {}) {
  return { mode: ['auto', 'off'].includes(s?.mode) ? s.mode : 'auto', notify: s?.notify !== false }
}

/** Green's answer → a reason in words (the ones that need the office's hand) */
export function catalogError(status, body = '') {
  const b = String(body || '')
  if (/business account/i.test(b)) return { code: 'not-business', he: 'הקו של המשרד צריך להיות חשבון WhatsApp Business כדי לנהל קטלוג.' }
  if (/catalog/i.test(b) && /(not found|no catalog|create)/i.test(b)) return { code: 'no-catalog', he: 'אין עדיין קטלוג בוואטסאפ של המשרד. בטלפון: הגדרות העסק → קטלוג → הוספת פריט ראשון (אפשר למחוק אותו אחר כך).' }
  if (status === 466) return { code: 'quota', he: 'המכסה של Green API נגמרה לחודש — צריך לשדרג את המסלול.' }
  if (status === 429) return { code: 'rate', he: 'וואטסאפ מגביל זמנית שינויים בקטלוג. ננסה שוב בעוד כמה דקות.' }
  if (status === 401 || status === 403) return { code: 'auth', he: 'Green API לא מאשר את הפעולה (המפתח או המסלול).' }
  return { code: 'error', he: `וואטסאפ סירב (${status || 'אין חיבור'})${b ? `: ${b.slice(0, 160)}` : ''}` }
}
