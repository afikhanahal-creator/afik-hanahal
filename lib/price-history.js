// "המחיר ירד": what the last price of a listing was. Written by the properties table itself on every save (lib/property-store.js), so
// every way of changing a price is covered (the wizard, the quick form, Marketplace's one price, a server fix), and shown on the site for
// 60 days (lib/prop-view.js priceDrop). Only a real drop between two published prices counts. Pure, tested.
const num = v => { const n = Math.round(Number(String(v ?? '').replace(/[^\d.]/g, ''))); return Number.isFinite(n) && n >= 100 ? n : 0 }
export const DROP_DAYS = 60
const DAY = 86400000
export const dropActive = (p, now = Date.now()) => num(p?.priceWas) > num(p?.price) && num(p?.price) > 0 && now - (Number(p?.priceDropAt) || 0) < DROP_DAYS * DAY

/** prev = the stored record, next = the one being saved → next, with priceWas / priceDropAt as they should be */
export function withPriceHistory(prev, next, now = Date.now()) {
  if (!next) return next
  const { priceWas: _w, priceDropAt: _a, ...rest } = next
  if (!prev) return rest
  const a = num(prev.price), b = num(next.price)
  // a price taken off the site, or a rental that became a sale: the old number says nothing about the new one
  if (!a || !b || String(prev.txType || '') !== String(next.txType || '')) return rest
  if (a === b) return prev.priceWas ? { ...rest, priceWas: prev.priceWas, priceDropAt: prev.priceDropAt } : rest
  const was = dropActive(prev, now) ? num(prev.priceWas) : a   // two drops in a row are told as one, from the first price
  // a price raised back, or a jump of more than 40% (a digit too few or too many put right), is not a drop
  if (b >= was || b < was * 0.6) return rest
  return { ...rest, priceWas: was, priceDropAt: now }
}
