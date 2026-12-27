// The public site's parts in plain HTML: the header, a property card, the stylesheet once per page. Used by the two layers that are on
// screen before the app is (the homepage's first screen, lib/home-page.js; a property's own page, lib/share-page.js), with the markup and
// classes of src/site, so nothing moves when the app takes over. Pure: no files, no network (share-page.js also runs in a function).
import { SITE_CSS } from './app-style.js'
import { photoUrl } from './img-url.js'
import { cardOf, isDone, photosOf, priceText, projectStrip } from './prop-view.js'

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
/** the stylesheet of the whole public site, once: App.jsx doesn't add its own when the page already has it */
export const SITE_STYLE = `<style id="sx-css">${SITE_CSS}</style>`
/** what a layer needs of its own: the box over the page, one language at a time */
export const layerCss = id => `#${id}{position:fixed;inset:0;z-index:2147483000;overflow-y:auto;-webkit-overflow-scrolling:touch;background:#fff;transition:opacity .25s ease}#${id}.out{opacity:0;pointer-events:none}` +
  `html[data-pre-lang=en] #${id} .l-he,html:not([data-pre-lang=en]) #${id} .l-en{display:none}` +
  `.sx .ldg{display:flex;align-items:center;gap:12px;padding:30px 0 44px;font-size:16px;color:var(--muted)}.sx .ldg::before{content:'';width:36px;height:5px;background:var(--grn);animation:skp .7s ease-in-out infinite alternate}` +
  `@media(prefers-reduced-motion:reduce){#${id}{transition:none}.sx .ldg::before{animation:none}}`
export const AR = '<svg class="ar" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M4 10h12M11 5l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>'
const HEART = '<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><path d="M12 20.3S3.5 15.4 3.5 9.2A4.7 4.7 0 0 1 12 6.6a4.7 4.7 0 0 1 8.5 2.6c0 6.2-8.5 11.1-8.5 11.1z" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>'
/** both languages in one page (the address doesn't say which), or one */
export const both = (he, en) => `<span class="l-he">${he}</span><span class="l-en">${en}</span>`

const NAV = {
  he: [['properties', 'נכסים'], ['services', 'השירותים שלנו'], ['areas', 'אזורי פעילות'], ['guides', 'מדריכים'], ['glossary', 'מילון מונחים'], ['company', 'על החברה']],
  en: [['properties', 'Properties'], ['services', 'Our services'], ['areas', 'Areas we serve'], ['guides', 'Guides'], ['glossary', 'Glossary'], ['company', 'About the company']],
}
export const base = lang => (lang === 'en' ? '/en/' : '/')
/** langs = the languages of the page; one = only that one's markup */
export function staticHeader(langs = ['he', 'en'], { other = {} } = {}) {
  const nav = l => `<nav class="main l-${l}" aria-label="${l === 'en' ? 'Main' : 'ראשי'}">${NAV[l].map(([p, t]) => `<a href="${base(l)}${p}/">${esc(t)}</a>`).join('')}</nav>`
  const tools = l => { const en = l === 'en', o = en ? 'he' : 'en'
    return `<div class="topcta l-${l}"><a class="btn small" lang="${o}" aria-label="${en ? 'עברית' : 'English'}" href="${esc(other[l] || (en ? '/?lang=he' : '/en/'))}">${en ? 'עב' : 'EN'}</a><a href="https://wa.me/972559811814" class="btn btn-wa small">${en ? 'WhatsApp' : 'וואטסאפ'}</a><a class="btn small h-mb" aria-label="${en ? 'Menu' : 'תפריט'}" href="${base(l)}sitemap/"><i></i><span>${en ? 'Menu' : 'תפריט'}</span></a></div>` }
  return `<header class="top"><div class="w topbar"><a class="brand" href="${langs.length === 1 ? base(langs[0]) : '/'}"><img src="/img/logo-afik-hanachal.svg" alt="אפיק הנחל, Afik Hanahal" width="96" height="92"></a>${langs.map(nav).join('')}${langs.map(tools).join('')}</div></header>`
}

/** the cover's address, the same the app asks for (thumbImg), so the browser reuses the download */
export function cardImage(url) {
  const u = String(url || '')
  if (!u || u.startsWith('data:') || u.startsWith('blob:')) return ''
  const out = photoUrl(u, 600)
  return /^(https?:)?\/\//.test(out) || out.startsWith('/') ? out : ''
}
export const propHref = (p, lang) => `/p/${encodeURIComponent(String(p.id))}${lang === 'en' ? '?lang=en' : ''}`
/** src/site/Properties.jsx Card */
export function staticCard(p, lang) {
  const img = cardImage(photosOf(p)[0]), c = cardOf(p, lang)
  return `<article class="pc${isDone(p) ? ' done' : ''}"><div class="pc-i">${img ? `<img src="${esc(img)}" alt="" loading="lazy" decoding="async">` : `<span class="pc-n">${lang === 'en' ? 'Photos coming soon' : 'תמונות בקרוב'}</span>`}<div class="pc-f">${c.flags.map(f => `<span>${esc(f)}</span>`).join('')}</div></div>` +
    `<div class="pc-t"><h3><a href="${esc(propHref(p, lang))}">${esc(c.head)}</a></h3><p class="l">${esc(c.sub)}</p><p class="x">${c.facts.map(f => `<span>${esc(f)}</span>`).join('')}</p>${c.tags.length ? `<p class="q">${c.tags.map(f => `<span>${esc(f)}</span>`).join('')}</p>` : ''}<div class="pc-r"><strong>${esc(c.price)}</strong>${c.drop ? `<em>${esc(c.drop)}</em>` : ''}${c.sqm ? `<span>${esc(c.sqm)}</span>` : ''}</div></div><span class="pc-b pc-h">${HEART}</span></article>`
}
/** src/site/Properties.jsx Strip */
export const STRIP = { he: 'פרויקטים בשיווק', en: 'Projects on the market' }
export function staticStrip(list, lang) {
  const a = projectStrip(list)
  return a.length ? `<div class="h-prj l-${lang}"><h3>${STRIP[lang]}</h3><ul>${a.map(p => { const c = cardOf(p, lang); return `<li><a href="${esc(propHref(p, lang))}"><img src="${esc(cardImage(photosOf(p)[0]))}" alt="" loading="lazy" decoding="async"><b>${esc(c.head)}</b><span>${esc(c.sub)}</span><strong>${esc(priceText(p, lang))}</strong></a></li>` }).join('')}</ul></div>` : ''
}
