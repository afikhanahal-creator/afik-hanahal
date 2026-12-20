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

// ── The copy-and-publish package for WhatsApp Business (2026-12-20 — the office: "let me upload and publish ads to our
// WhatsApp Business page; make it easy to copy all the information into the WhatsApp shop") ──
// Green puts ONE photo on a catalog item; the app takes up to 10, so the office adds the rest by hand: every field ready to
// copy, every photo ready to save to the phone. And a property can go out as a WhatsApp status (Green sendMediaStatus) —
// the photo with a caption, seen by everyone who saved the office's number.
export const STATUS_CAPTION_MAX = 1024
export const APP_PHOTOS_MAX = 10
export const BIZ_NUMBER = '972559811814'
export const priceText = (p = {}, showPrice = true) => {
  const n = num(p.price)
  if (!showPrice || !n) return 'מחיר בפנייה'
  return isRent(p) ? `₪${fmt(n)} לחודש` : `₪${fmt(n)}`
}
/** a product's own link in WhatsApp (opens the item in the office's shop) */
export const productLink = productId => (/^\d{5,25}$/.test(String(productId || '')) ? `https://wa.me/p/${productId}/${BIZ_NUMBER}` : '')

/** the status caption: the deal and the title, the place, the facts, the price, the link — ≤ 1024 characters */
export function statusCaption(p = {}, { showPrice = true, origin = ORIGIN } = {}) {
  const deal = isRent(p) ? 'להשכרה' : 'למכירה'
  const title = txt(p.title)
  const head = new RegExp(deal).test(title) ? title : `${deal}: ${title}`
  const url = p.id != null ? `${origin}/p/${p.id}?utm_source=whatsapp&utm_medium=status` : origin
  const text = [[head, placeLine(p), factsLine(p), priceText(p, showPrice)].filter(Boolean).join('\n'), `לפרטים: ${OFFICE_PHONE}\n${url}`].join('\n\n')
  return text.length <= STATUS_CAPTION_MAX ? text : cutText(text, STATUS_CAPTION_MAX)
}

/** everything the office copies into the WhatsApp shop, field by field, plus the status */
export function bizPack(p = {}, { showPrice = true, origin = ORIGIN, productId = '' } = {}) {
  const item = catalogItem(p, { showPrice, origin })
  const photos = catalogImages(p, APP_PHOTOS_MAX)
  const fields = [
    { key: 'name', he: 'שם הפריט', value: item.name },
    { key: 'price', he: 'מחיר', value: item.price ? String(Math.round(num(item.price))) : '', note: item.price ? priceText(p, true) : 'בלי מחיר: להשאיר ריק. בתיאור כתוב "מחיר בפנייה".' },
    { key: 'description', he: 'תיאור', value: item.description },
    { key: 'url', he: 'קישור לאתר', value: item.url },
    { key: 'code', he: 'קוד פריט', value: item.retailerId },
  ]
  const all = [item.name, item.price ? priceText(p, true) : 'מחיר בפנייה', '', item.description, '', item.url].join('\n').replace(/\n{3,}/g, '\n\n')
  return { id: String(p.id ?? ''), item, fields, all, photos, statusCaption: statusCaption(p, { showPrice, origin }), productLink: productLink(productId), shopLink: `https://wa.me/c/${BIZ_NUMBER}` }
}

/** the status rules: a property at most once in 24 h, at most 3 property statuses a day (the office's own contacts see each one) */
export const STATUS_GAP_MS = 24 * 3600e3
export const STATUS_PER_DAY = 3
export function statusProblem(log = [], id, now = Date.now()) {
  const recent = (log || []).filter(x => x?.ok && !x.test && now - (x.at || 0) < 24 * 3600e3)
  const mine = recent.find(x => String(x.id) === String(id))
  if (mine) return `הנכס כבר פורסם כסטטוס ב-24 השעות האחרונות. אפשר שוב אחרי ${new Date(mine.at + STATUS_GAP_MS).toLocaleTimeString('he-IL', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })}.`
  if (recent.length >= STATUS_PER_DAY) return `כבר פורסמו ${STATUS_PER_DAY} סטטוסים של נכסים ב-24 השעות האחרונות. יותר מזה נראה כמו ספאם לאנשי הקשר.`
  return ''
}
/** Green's status answer → words */
export function statusError(status, body = '') {
  const b = String(body || '')
  if (status === 403 && /beta|status/i.test(b)) return { code: 'beta', he: 'הסטטוסים ב-Green API פתוחים רק אחרי בקשה. צריך לכתוב לתמיכה של Green API ולבקש גישה ל-"status methods" לחשבון של המשרד.' }
  if (status === 466) return { code: 'quota', he: 'המכסה של Green API נגמרה לחודש: צריך לשדרג את המסלול.' }
  if (status === 401 || status === 403) return { code: 'auth', he: 'Green API לא מאשר את הפעולה (המפתח או המסלול).' }
  return { code: 'error', he: `וואטסאפ סירב (${status || 'אין חיבור'})${b ? `: ${b.slice(0, 160)}` : ''}` }
}
