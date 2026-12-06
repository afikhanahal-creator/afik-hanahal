// Price per m² of a property, counting the balcony at half — the appraisers' "equivalent area" (שטח אקוויוולנטי).
// 2026-12-06, the office: "the price per meter is wrong because there is a balcony; the balcony's size must be in the
// listing" → 154 m² built + an 18 m² balcony = 163 m² → ₪4,650,000 / 163 = ₪28,528 (it was ₪30,195 on 154).
// Shared by the site (cards, the property window), the wizard, the quick form and the share pages. Tested in
// lib/price-sqm.test.mjs.
export const BALCONY_FACTOR = 0.5
const n = v => { const x = Number(String(v ?? '').replace(/[^\d.]/g, '')); return Number.isFinite(x) && x > 0 ? x : 0 }
export const priceNumber = p => n(String(p?.price ?? '').replace(/,/g, ''))
// The built area (size first — it is what the site shows as "מ״ר"), the balcony and the area the price is divided by
export function sqmBasis(p = {}) {
  const built = n(p.size) || n(p.buildSqm)
  const balcony = n(p.balconySqm)
  const area = built ? Math.round((built + balcony * BALCONY_FACTOR) * 10) / 10 : 0
  return { built, balcony, area }
}
const PER_SQM_CATS = ['apartments', 'rentals', 'commercial', 'projects']
// { value, area, built, balcony } — value 0 when there is no price / no area, or for land (priced by dunam)
export function pricePerSqm(p = {}, { anyCategory = false } = {}) {
  const b = sqmBasis(p), price = priceNumber(p)
  const ok = price > 0 && b.area > 0 && (anyCategory || !p.category || PER_SQM_CATS.includes(p.category))
  return { ...b, value: ok ? Math.round(price / b.area) : 0 }
}
// "לפי 163 מ״ר: 154 בנוי + מחצית המרפסת (18 מ״ר)" — said wherever the number is shown
export function sqmBasisText(p = {}, lang = 'he') {
  const { built, balcony, area } = sqmBasis(p)
  if (!built) return ''
  if (!balcony) return lang === 'en' ? `Per built m² (${built} m²)` : `לפי ${built} מ״ר בנוי`
  return lang === 'en'
    ? `Per ${area} m²: ${built} built + half the ${balcony} m² balcony`
    : `לפי ${area} מ״ר: ${built} בנוי + מחצית המרפסת (${balcony} מ״ר)`
}
// "154 מ״ר + מרפסת 18 מ״ר" — the area line of a listing
export function areaText(p = {}, lang = 'he') {
  const { built, balcony } = sqmBasis(p)
  if (!built) return ''
  if (lang === 'en') return balcony ? `${built} m² + ${balcony} m² balcony` : `${built} m²`
  return balcony ? `${built} מ״ר + מרפסת ${balcony} מ״ר` : `${built} מ״ר`
}
