// Marketplace Control Center, stage 12 — one price for a property, everywhere (pure rules, tested in lib/market-price.test.mjs). A manager sets it on the
// "מרקטפלייס" screen: the property's record changes (the system and the site), and every open ad with another price gets a job of kind `price`, in which
// the agent changes only the price inside the running ad, so its clicks and chats stay. ₪1 is the office's choice and is never touched.
import { SYMBOLIC, isOpen, priceOf } from './market-sync.js'

export const PRICE_MIN = 100, PRICE_MAX = 500e6, BIG_CHANGE = 0.3
const he = n => Number(n).toLocaleString('en-US')
/** "8,260,000" · "₪8260000" · 8260000 → a number, or 0 */
export const readPrice = v => { const t = String(v ?? '').replace(/[₪,\s]/g, ''); return /^\d+$/.test(t) ? Number(t) : 0 }
/** → { price } or { error, sure }. A digit too few or too many is the usual slip, so a big change has to be confirmed (`sure`). */
export function checkPrice(p, value, { sure = false } = {}) {
  const price = readPrice(value), was = priceOf(p)
  if (price < PRICE_MIN || price > PRICE_MAX) return { error: 'המחיר לא תקין' }
  if (was && Math.abs(price - was) / was > BIG_CHANGE && !sure) return { error: `המחיר במערכת הוא ₪${he(was)}, והחדש הוא ₪${he(price)}. אשרו שזה המחיר הנכון`, sure: true }
  return { price }
}
/** the old price inside a text → the new one; only the whole, written-out number */
export const priceText = (text, was, price) => (text && was >= 1e4 ? String(text).replace(new RegExp(`(^|[^\\d,.])(?:${he(was)}|${was})(?![\\d]|,\\d)`, 'g'), (_, a) => a + he(price)) : text)
/** the record with the new price; a price per metre that was saved by hand would be wrong now, and the screens count it themselves */
export function withPrice(p, price, now = Date.now()) {
  const was = priceOf(p), o = { ...p, price, priceDisplay: `₪${he(price)}${p.txType === 'rent' ? ' לחודש' : ''}`, updatedAt: now }
  for (const k of ['title', 'en_title', 'description', 'en_description']) if (typeof p[k] === 'string') o[k] = priceText(p[k], was, price)
  for (const k of ['pricePerSqm', 'pricePerMeter']) if (Number(p[k])) o[k] = 0
  return o
}
/** may this ad's price be changed to the system's? → '' or why not */
export function priceProblem(p, ad) {
  if (!isOpen(ad)) return 'המודעה כבר סגורה'
  if (ad.price === SYMBOLIC) return 'המודעה עולה ב-₪1 לפי הבחירה שלכם'
  return !priceOf(p) ? 'אין מחיר במערכת' : ad.price === priceOf(p) ? 'המחיר במודעה כבר נכון' : ''
}
/** the property's open ads that show another price */
export const priceAds = (p, listings = []) => listings.filter(l => l.pid === String(p.id) && l.kind !== 'personal' && !priceProblem(p, l))
