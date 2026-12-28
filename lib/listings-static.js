// The listings in plain HTML, for the two layers that are on screen before the app is: the homepage's first screen (lib/home-page.js) and a
// property's own page (lib/share-page.js). Same markup and classes as src/listings, so nothing jumps when the app takes over.
// Pure: no files, no network (share-page.js also runs in a function).
import { photoUrl } from './img-url.js'
import { LISTINGS_STYLE } from './listings-style.js'
import { cardOf, isDone, isNew, photosOf, projectStrip } from './prop-view.js'

export { LISTINGS_STYLE }
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
export const AR = '<svg class="ar" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M4 10h12M11 5l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>'
const HEART = '<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><path d="M12 20.3S3.5 15.4 3.5 9.2A4.7 4.7 0 0 1 12 6.6a4.7 4.7 0 0 1 8.5 2.6c0 6.2-8.5 11.1-8.5 11.1z" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>'
const CAMERA = '<svg viewBox="0 0 20 20" width="13" height="13" aria-hidden="true"><path d="M2.5 6h3.2l1.4-2h5.8l1.4 2h3.2v10h-15zM10 13.6a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6z" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>'
/** both languages in one page: the address doesn't say which */
export const both = (he, en) => `<span class="l-he">${he}</span><span class="l-en">${en}</span>`

/** the cover's address, the same the app asks for (thumbImg), so the browser reuses the download */
export function cardImage(url) {
  const u = String(url || '')
  if (!u || u.startsWith('data:') || u.startsWith('blob:')) return ''
  const out = photoUrl(u, 600)
  return /^(https?:)?\/\//.test(out) || out.startsWith('/') ? out : ''
}
const href = (p, lang) => `/p/${encodeURIComponent(String(p.id))}${lang === 'en' ? '?lang=en' : ''}`
const spans = a => a.map(x => `<span>${esc(x)}</span>`).join('')
/** src/listings/Properties.jsx Card */
export function staticCard(p, lang) {
  const pics = photosOf(p), img = cardImage(pics[0]), c = cardOf(p, lang), nw = isNew(p)
  return `<article class="pc${isDone(p) ? ' done' : ''}"><div class="pc-i">${img ? `<img src="${esc(img)}" alt="" loading="lazy" decoding="async">` : `<span class="pc-n">${lang === 'en' ? 'Photos coming soon' : 'תמונות בקרוב'}</span>`}<div class="pc-f">${c.flags.map((f, i) => `<span${nw && !i ? ' class="nw"' : ''}>${esc(f)}</span>`).join('')}</div>${pics.length > 1 ? `<span class="pc-c">${CAMERA}<bdi>${pics.length}</bdi></span>` : ''}</div>` +
    `<div class="pc-t"><h3><a href="${esc(href(p, lang))}">${esc(c.head)}</a></h3><p class="l">${esc(c.sub)}</p><p class="x">${spans(c.facts)}</p>${c.tags.length ? `<p class="q">${spans(c.tags)}</p>` : ''}<div class="pc-r"><strong>${esc(c.price)}</strong>${c.drop ? `<em>${esc(c.drop)}</em>` : ''}${c.sqm ? `<span>${esc(c.sqm)}</span>` : ''}<i class="pc-g">${lang === 'en' ? 'Details' : 'לפרטים'}</i></div></div><span class="pc-b pc-h">${HEART}</span></article>`
}
/** src/listings/Properties.jsx Strip */
export function staticStrip(list, lang) {
  const a = projectStrip(list)
  return a.length ? `<div class="ls-prj"><h3>${lang === 'en' ? 'Projects on the market' : 'פרויקטים בשיווק'}</h3><ul>${a.map(p => { const c = cardOf(p, lang); return `<li><a href="${esc(href(p, lang))}"><img src="${esc(cardImage(photosOf(p)[0]))}" alt="" loading="lazy" decoding="async"><b>${esc(c.head)}</b><span>${esc(c.sub)}</span><strong>${esc(c.price)}</strong></a></li>` }).join('')}</ul></div>` : ''
}
/** the grid as the app opens it: cards, swiped sideways on a phone (no view chosen yet) */
export const staticGrid = (list, lang) => `<div class="ls-grid" data-v="auto">${list.map(p => staticCard(p, lang)).join('')}</div>`
