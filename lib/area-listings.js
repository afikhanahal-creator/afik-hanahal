// The properties we market now, written into the static pages at deploy time (scripts/build-properties.mjs): every area page
// (/areas/<slug>/ · /en/…) shows the live listings of its city as real HTML links to /p/<id>, and the land page shows the plots —
// so a crawler that runs no JavaScript sees them, the city pages say something no other site can (our own inventory), and every
// property page gets links from a page about its city. Nothing is invented: no listing in a city = no section at all.
// Pure, tested in area-listings.test.mjs.
import { esc, formatPrice, propertyMeta } from './share-page.js'
import { cardImage, siteOrder } from './home-page.js'

/** content/areas.mjs slug → the towns whose listings it shows; a region page takes all of its towns */
const SHARON = ['הוד השרון', 'כפר סבא', 'רעננה', 'הרצליה', 'רמת השרון', 'נתניה', 'אבן יהודה', 'כפר יונה', 'תל מונד', 'קדימה צורן', 'פרדסיה', 'נורדיה', 'אביחיל', 'צור יצחק', 'כוכב יאיר', 'כפר מונש', 'בצרה', 'בני ציון']
const CENTRAL = ['באר יעקב', 'יהוד', 'יהוד מונוסון', 'פתח תקווה', 'פתח תקוה', 'ראש העין', 'תל אביב', 'תל אביב יפו', 'רמת גן', 'גבעתיים', 'ראשון לציון', 'רחובות', 'נס ציונה', 'לוד', 'רמלה', 'מודיעין', 'שוהם', 'אור יהודה', 'קרית אונו', 'קריית אונו', 'גבעת שמואל', 'חולון', 'בת ים', 'יבנה', 'גדרה', 'אור ים', 'אור עקיבא']
  .filter(c => c !== 'אור עקיבא' && c !== 'אור ים')   // the coast north of Netanya is not Central Israel
export const AREA_TOWNS = {
  'hod-hasharon': ['הוד השרון'], 'kfar-saba': ['כפר סבא'], raanana: ['רעננה'], herzliya: ['הרצליה'], 'ramat-hasharon': ['רמת השרון'],
  netanya: ['נתניה'],
  'sharon-region': SHARON, 'central-israel': CENTRAL,
}
/** the place after Hebrew's attached ב ("בשרון", never "בהשרון"); a town keeps its own ה (הוד השרון, הרצליה) */
export const placeName = (slug, lang, name) => (lang === 'en' ? name : { 'sharon-region': 'שרון', 'central-israel': 'מרכז הארץ' }[slug] || name)
const norm = s => String(s || '').replace(/["'״׳`]/g, '').replace(/[-–—,/|]+/g, ' ').replace(/\s+/g, ' ').trim()
/** the town of a property, from its location field ("הוד השרון, גני צבי" → הוד השרון); '' when it names none of ours */
export function townOf(p) {
  const loc = ` ${norm(p?.location)} `
  if (loc.trim() === '') return ''
  const all = [...new Set(Object.values(AREA_TOWNS).flat())].sort((a, b) => b.length - a.length)
  return all.find(c => loc.includes(` ${norm(c)} `)) || ''
}
/** the narrowest area page about a property's town ('' = none) — the property page links there */
export function areaSlugFor(p) {
  const town = townOf(p)
  if (!town) return ''
  return Object.keys(AREA_TOWNS).filter(k => AREA_TOWNS[k].includes(town)).sort((a, b) => AREA_TOWNS[a].length - AREA_TOWNS[b].length)[0] || ''
}
const gone = p => /נמכר|הושכר|sold|rented/i.test(p?.status || '')
const okId = p => /^[\w-]{1,80}$/.test(String(p?.id ?? ''))
export const onMarket = list => siteOrder((list || []).filter(p => p && p.published !== false && okId(p) && String(p.title || '').trim() && !gone(p)))
export function listingsFor(slug, list) {
  const towns = AREA_TOWNS[slug]
  return towns ? onMarket(list).filter(p => towns.includes(townOf(p))) : []
}
export const landListings = list => onMarket(list).filter(p => p.category === 'land')

const T = {
  he: { h: place => `נכסים שאנחנו משווקים עכשיו ב${place}`, p: 'הרשימה מתעדכנת מהמערכת שלנו. לחיצה על נכס פותחת את כל הפרטים והתמונות.', price: 'מחיר בפנייה', more: 'לפרטים', all: 'לכל הנכסים', rent: 'להשכרה', sale: 'למכירה', month: 'לחודש' },
  en: { h: place => `Properties we are marketing now in ${place}`, p: 'The list comes from our own system. Open a property for its full details and photos.', price: 'Price on request', more: 'Details', all: 'All properties', rent: 'For rent', sale: 'For sale', month: 'a month' },
}
const isRent = p => p.category === 'rentals' || p.txType === 'rent' || /להשכרה/.test(p.status || '')

export function listingCards(list, lang = 'he') {
  const t = T[lang] || T.he
  return list.map(p => {
    const m = propertyMeta(p, { origin: '', lang })
    const img = cardImage((p.images || [])[0])
    const price = formatPrice(p.price, lang)
    const alt = [m.title, m.specs[0]].filter(Boolean).join(' · ')
    return `<a class="card listing" href="/p/${encodeURIComponent(String(p.id))}${lang === 'en' ? '?lang=en' : ''}">${img ? `<img src="${esc(img)}" alt="${esc(alt)}" width="600" height="400" loading="lazy" decoding="async">` : ''}<b>${esc(String(p.title).trim())}</b><span>${esc([/למכירה|להשכרה|for sale|for rent/i.test(m.specs[0] || '') ? '' : isRent(p) ? t.rent : t.sale, m.place, ...m.specs].filter(Boolean).join(' · '))}</span><small>${esc(price ? (isRent(p) ? `${price} ${t.month}` : price) : t.price)} · ${esc(t.more)} ${lang === 'en' ? '→' : '←'}</small></a>`
  }).join('')
}
const json = o => JSON.stringify(o).replace(/</g, '\\u003c')
export function itemListLd(list, { origin, name }) {
  return { '@context': 'https://schema.org', '@type': 'ItemList', name, numberOfItems: list.length, itemListElement: list.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${origin}/p/${encodeURIComponent(String(p.id))}`, name: String(p.title).trim() })) }
}
/** the whole section of an area page, '' when nothing is on the market there */
export function areaSection(list, { place, lang = 'he', origin }) {
  if (!list.length) return ''
  const t = T[lang] || T.he, h = t.h(place), shown = list.slice(0, 12)
  return `<section class="listings" aria-labelledby="listings-h"><h2 id="listings-h">${esc(h)}</h2><p>${esc(t.p)}</p><div class="grid">${listingCards(shown, lang)}</div><p><a href="${lang === 'en' ? '/en/properties/' : '/properties/'}">${esc(t.all)}</a></p><script type="application/ld+json">${json(itemListLd(shown, { origin, name: h }))}</script></section>`
}
export const LISTINGS_MARK = '<!--area-listings-->'
/** our own properties that belong on a glossary page (lib/glossary-page.js puts the mark, content/glossary-magazine.mjs says which) */
const KIND = { penthouse: p => /פנטהאוז|penthouse/i.test(`${p.type || ''} ${p.title || ''}`), house: p => /בית פרטי|וילה|קוטג|דו.?משפחתי|צמוד קרקע|villa|cottage/i.test(`${p.type || ''} ${p.title || ''}`), land: p => p.category === 'land' }
export function glossaryListings(list, kind) {
  const on = onMarket(list).filter(p => (p.images || []).some(u => /^https:\/\//.test(u)))
  if (kind !== 'hub') return on.filter(KIND[kind] || (() => false)).slice(0, 3)
  const seen = new Set(), first = on.filter(p => { const k = p.type || p.category; if (seen.has(k)) return false; seen.add(k); return true })   // three different kinds of home before a second of any
  return [...first, ...on.filter(p => !first.includes(p))].slice(0, 3)
}
export const GLOSSARY_MARK = /<!--glossary-listings:(\w+)-->/
export const LAND_MARK = /<div id="land-now"([^>]*)>[\s\S]*?<\/div>/

const xml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
/** <image:image> rows of a property for the sitemap (≤ 10 https photos, at the size the page shows) */
export function sitemapImages(p) {
  return [...new Set((p.images || []).map(u => cardImage(u)).filter(u => /^https:\/\//.test(u)))].slice(0, 10).map(u => `<image:image><image:loc>${xml(u)}</image:loc></image:image>`).join('')
}
