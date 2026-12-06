// Internal links between the listings and the content pages (2026-12-06 — Search Console: every /p/<id>, /properties/
// and /contact/ "crawled, not indexed"; the office: "more exposure for land, plots and brokerage").
// A listing page links its city page, the service that fits it and the other listings in the same city;
// the city pages (/areas/<slug>/), the Sharon / Central Israel hubs and the land-for-sale service list the
// listings they cover. Pure (no I/O) — used by lib/share-page.js and scripts/build-properties.mjs.
import { esc } from './share-page.js'

// The city a listing is in (its `location`, typed by the office) → the area page that covers it
const CITY_AREAS = [
  [/הוד[\s-]*השרון|hod[\s-]*hasharon/i, 'hod-hasharon'],
  [/כפר[\s-]*סבא|kfar[\s-]*saba/i, 'kfar-saba'],
  [/רעננה|ra'?anana/i, 'raanana'],
  [/הרצליה|herzliya/i, 'herzliya'],
  [/רמת[\s-]*השרון|ramat[\s-]*hasharon/i, 'ramat-hasharon'],
]
const AREA_NAMES = {
  'hod-hasharon': { he: 'הוד השרון', en: 'Hod Hasharon' },
  'kfar-saba': { he: 'כפר סבא', en: 'Kfar Saba' },
  raanana: { he: 'רעננה', en: "Ra'anana" },
  herzliya: { he: 'הרצליה', en: 'Herzliya' },
  'ramat-hasharon': { he: 'רמת השרון', en: 'Ramat Hasharon' },
  'sharon-region': { he: 'השרון', en: 'the Sharon region' },
  'central-israel': { he: 'המרכז', en: 'Central Israel' },
}
export const cityKey = s => String(s || '').replace(/\s+/g, ' ').trim()
export function cityAreaSlug(location) {
  const s = cityKey(location)
  for (const [re, slug] of CITY_AREAS) if (re.test(s)) return slug
  return ''
}
export const areaName = (slug, lang = 'he') => AREA_NAMES[slug]?.[lang === 'en' ? 'en' : 'he'] || ''

export const isClosed = p => /נמכר|הושכר|sold|rented/i.test(String(p?.status || ''))
const isRental = p => p?.txType === 'rent' || p?.category === 'rentals' || /השכר|rent/i.test(String(p?.status || ''))
const validId = p => /^[\w-]{1,80}$/.test(String(p?.id ?? ''))

// Which listings a content page lists: a city page its city, the Sharon hub the Sharon, Central Israel everything,
// the land-for-sale service the plots and land. Available ones only (sold / rented stay on their own pages).
export function listingsFor(list, page) {
  const open = (list || []).filter(p => p && p.published !== false && validId(p) && !isClosed(p))
  if (page === 'land-for-sale') return open.filter(p => p.category === 'land')
  if (page === 'central-israel') return open
  if (page === 'sharon-region') return open.filter(p => /שרון|sharon/i.test(String(p.region || '')) || cityAreaSlug(p.location))
  return open.filter(p => cityAreaSlug(p.location) === page)
}

// The other listings a listing page links: same city first, then same category, then the rest; never itself
export function relatedListings(list, p, max = 6) {
  const id = String(p?.id)
  const city = cityKey(p?.location)
  const pool = (list || []).filter(x => x && x.published !== false && validId(x) && String(x.id) !== id && !isClosed(x))
  const score = x => (cityKey(x.location) === city ? 2 : 0) + (x.category === p?.category ? 1 : 0)
  return pool.map((x, i) => [x, score(x), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).slice(0, max).map(r => r[0])
}

// The content pages that fit a listing (for its "related" links): its city page, the region hub, the service
export function listingPages(p, lang = 'he') {
  const en = lang === 'en'
  const pre = en ? '/en' : ''
  const out = []
  const slug = cityAreaSlug(p?.location)
  if (slug) out.push({ href: `${pre}/areas/${slug}/`, label: en ? `Real estate and land in ${areaName(slug, 'en')}` : `נדל"ן וקרקעות ב${areaName(slug)}` })
  else if (/שרון|sharon/i.test(String(p?.region || ''))) out.push({ href: `${pre}/areas/sharon-region/`, label: en ? 'Real estate in the Sharon region' : 'נדל"ן וקרקעות בשרון' })
  else out.push({ href: `${pre}/areas/central-israel/`, label: en ? 'Real estate in Central Israel' : 'נדל"ן וקרקעות במרכז' })
  if (p?.category === 'land') {
    out.push({ href: `${pre}/services/land-for-sale/`, label: en ? 'Plots and land for sale' : 'מגרשים וקרקעות למכירה' })
    out.push({ href: `${pre}/guides/land-due-diligence-checklist/`, label: en ? 'What to check before buying land' : 'מה בודקים לפני שקונים קרקע' })
  } else if (isRental(p)) {
    out.push({ href: `${pre}/services/rent-your-property/`, label: en ? 'Renting out a property' : 'השכרת נכסים' })
  } else {
    out.push({ href: `${pre}/services/sell-your-property/`, label: en ? 'Selling a property with us' : 'מכירת נכס איתנו' })
  }
  out.push({ href: en ? '/en/properties/' : '/properties/', label: en ? 'All our properties' : 'כל הנכסים שלנו' })
  return out
}

const LBL = {
  he: { inCity: c => `נכסים זמינים כעת ב${c}`, land: 'מגרשים וקרקעות שאנחנו משווקים כעת', all: 'נכסים שאנחנו משווקים כעת', price: 'מחיר בפנייה', more: 'לכל הנכסים' },
  en: { inCity: c => `Properties available now in ${c}`, land: 'Plots and land we are marketing now', all: 'Properties we are marketing now', price: 'Price on request', more: 'All properties' },
}
const shortPrice = p => {
  const raw = String(p?.priceDisplay || p?.price || '').trim()
  const d = raw.replace(/[^\d]/g, '')
  if (!raw || (d && Number(d) < 100)) return ''
  return /^\d+$/.test(raw) ? `₪${Number(raw).toLocaleString('en-US')}` : raw
}

// The block a content page gets: a heading and cards in the content pages' own look (.grid / .card of build-content.mjs)
export function listingsBlock(listings, page, lang = 'he') {
  if (!listings?.length) return ''
  const t = LBL[lang === 'en' ? 'en' : 'he']
  const h = page === 'land-for-sale' ? t.land : AREA_NAMES[page] && !/region|israel/.test(page) ? t.inCity(areaName(page, lang)) : t.all
  const cards = listings.slice(0, 12).map(p => {
    const sub = [shortPrice(p) || t.price, [p.neighborhood, cityKey(p.location)].filter(Boolean).join(', '), p.type].filter(Boolean).join(' · ')
    return `<a class="card" href="/p/${encodeURIComponent(String(p.id))}"><b>${esc(String(p.title || '').trim())}</b><span>${esc(sub)}</span></a>`
  }).join('')
  return `<section class="listings" aria-labelledby="listings-h"><h2 id="listings-h">${esc(h)}</h2><div class="grid">${cards}</div>${listings.length > 12 ? `<p><a href="${lang === 'en' ? '/en/properties/' : '/properties/'}">${esc(t.more)} (${listings.length})</a></p>` : ''}</section>\n`
}

// Puts the block into a built content page: before its "related" heading, else at the end of the article.
// Idempotent (a page that already has the block is left alone).
export function injectListings(html, block) {
  const s = String(html || '')
  if (!block || s.includes('class="listings"')) return s
  const rel = s.search(/<h2>(?:שירותים קשורים|אזורים|מדריכים קשורים|כלים|מונחים קשורים|Related services|Areas|Related guides|Tools|Related terms)<\/h2>/)
  if (rel >= 0) return s.slice(0, rel) + block + s.slice(rel)
  return s.includes('</article>') ? s.replace('</article>', `${block}</article>`) : s
}
