// What a property's own page (/p/<id>) links to: the page about its town, the service and guide that fit it, and other
// properties we market (2026-12-06 — Search Console: every /p/<id> "crawled, not indexed"; restored 2026-12-27).
// Pure (no I/O): lib/share-page.js is also used inside a function. Which town belongs to which area page is decided in
// lib/area-listings.js (build only); its answer arrives here as `area` = { slug, he, en }.
const key = s => String(s || '').replace(/\s+/g, ' ').trim()
const closed = p => /נמכר|הושכר|sold|rented/i.test(String(p?.status || ''))
const rental = p => p?.txType === 'rent' || p?.category === 'rentals' || /השכר|rent/i.test(String(p?.status || ''))
const okId = p => /^[\w-]{1,80}$/.test(String(p?.id ?? ''))

/** other properties: the same town first, then the same category; never itself, a sold / rented or a hidden one */
export function relatedListings(list, p, max = 6) {
  const id = String(p?.id), town = key(p?.location)
  return (list || [])
    .filter(x => x && x.published !== false && okId(x) && String(x.id) !== id && !closed(x) && key(x.title))
    .map((x, i) => [x, (town && key(x.location) === town ? 2 : 0) + (x.category === p?.category ? 1 : 0), i])
    .sort((a, b) => b[1] - a[1] || a[2] - b[2]).slice(0, max).map(r => r[0])
}

/** the content pages that fit a property, in the page's language */
export function listingPages(p, lang = 'he', area = null) {
  const en = lang === 'en', pre = en ? '/en' : ''
  const out = []
  if (area?.slug) out.push({ href: `${pre}/areas/${area.slug}/`, label: en ? `Real estate and land in ${area.en}` : `נדל"ן וקרקעות ב${area.he}` })
  if (p?.category === 'land') {
    out.push({ href: `${pre}/services/land-for-sale/`, label: en ? 'Plots and land for sale' : 'מגרשים וקרקעות למכירה' })
    out.push({ href: `${pre}/guides/land-due-diligence-checklist/`, label: en ? 'What to check before buying land' : 'מה בודקים לפני שקונים קרקע' })
  } else if (rental(p)) out.push({ href: `${pre}/services/rent-your-property/`, label: en ? 'Renting out a property' : 'השכרת נכסים' })
  else out.push({ href: `${pre}/services/sell-your-property/`, label: en ? 'Selling a property with us' : 'מכירת נכס איתנו' })
  out.push({ href: `${pre}/properties/`, label: en ? 'All our properties' : 'כל הנכסים שלנו' })
  return out
}
