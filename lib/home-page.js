// Static first screen for the homepage: written into dist/index.html at deploy time (scripts/build-properties.mjs).
// The site is a React app that needs its JavaScript before it can draw anything, so a first-time visitor on a phone looked at a
// plain-text fallback for 1.5–2.6 s. This layer paints the real first screen — the header, the opening and the listings — from the HTML
// alone, with the app's own markup, classes and stylesheet (lib/site-static.js, lib/app-style.js), and the app fades it out once it has
// rendered the same screen underneath (App.jsx). Cards link to the instant property pages (/p/<id>), so they work before any JavaScript
// arrives. Shown only on "/" (see the inline script) and, for a section's own address, on that address.
import { photoUrl } from './img-url.js'
import { DEFAULT_STATS } from './site-stats.js'
import { AR, SITE_STYLE, both, cardImage, esc, layerCss, propHref, staticCard, staticHeader, staticStrip } from './site-static.js'
import { CATS, factLine, featured, onSite, photosOf, placeText, priceText } from './prop-view.js'
import { readFileSync } from 'fs'
export { cardImage }

// The opening + properties header come from the same source as the app (content/home.json, edited in the admin)
const HOME = JSON.parse(readFileSync(new URL('../content/home.json', import.meta.url), 'utf8'))
const L = {
  he: { more: 'לכל הנכסים', loading: 'טוענים את האתר…', all: 'הכל', stats: 'אפיק הנחל במספרים' },
  en: { more: 'All properties', loading: 'Loading the site…', all: 'All', stats: 'Afik Hanahal in numbers' },
}

// Site order = the admin's drag order; properties not placed yet (no sortOrder) come first, newest first
const createdTs = p => Date.parse(p?.createdAt || '') || (typeof p?.createdAt === 'number' ? p.createdAt : 0)
export function siteOrder(list) {
  const ordered = [], fresh = []
  for (const p of list || []) (Number.isFinite(p?.sortOrder) ? ordered : fresh).push(p)
  ordered.sort((a, b) => a.sortOrder - b.sortOrder)
  fresh.sort((a, b) => createdTs(b) - createdTs(a))
  return [...fresh, ...ordered]
}

const CSS = `
#afik-pre-home{display:none}
html[data-pre-home] #afik-pre-home{display:block}
${layerCss('afik-pre-home')}
.sx .ph-sec{background:var(--c);min-height:calc(100vh - 116px);min-height:calc(100svh - 116px)}.sx .ph-sec .w{padding-block:36px 96px}@media(max-width:820px){.sx .ph-sec{min-height:calc(100vh - 86px);min-height:calc(100svh - 86px)}}.sx .ph-sec h1{font-weight:400;font-size:clamp(38px,5.6vw,84px);line-height:1.05;letter-spacing:-.025em;max-width:15em;text-wrap:balance}.sx .ph-sec .st{font-size:19px;line-height:1.6;margin-top:22px;max-width:34em}`

const head2 = (lines, badge, desc, l) => `<div class="h-hd l-${l}"><h2>${lines.filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('')}</h2><div><p>${badge ? `<b>${esc(badge)}. </b>` : ''}${esc(desc)}</p></div></div>`

// What each section shows on its own address before the app arrives: its badge and heading from content/home.json
const SECTION_TEXT = {
  ceo: l => ({ badge: HOME.ceo?.badge?.[l], h: HOME.ceo?.title?.[l] }),
  story: l => ({ badge: HOME.story?.badge?.[l], h: [HOME.story?.line1?.[l], HOME.story?.line2?.[l]].filter(Boolean).join(' '), p: HOME.story?.desc?.[l] }),
  process: l => ({ badge: HOME.process?.badge?.[l], h: HOME.process?.title?.[l], p: HOME.process?.desc?.[l] }),
  services: l => ({ badge: HOME.services?.badge?.[l], h: [HOME.services?.line1?.[l], HOME.services?.line2?.[l]].filter(Boolean).join(' '), p: HOME.services?.desc?.[l] }),
  testimonials: l => ({ badge: HOME.testimonials?.badge?.[l], h: HOME.testimonials?.title?.[l], p: HOME.testimonials?.desc?.[l] }),
  faq: l => ({ badge: HOME.faq?.badge?.[l], h: HOME.faq?.title?.[l], p: HOME.faq?.desc?.[l] }),
  about: l => ({ badge: HOME.about?.badge?.[l], h: HOME.about?.title?.[l], p: HOME.about?.desc?.[l] }),
}
const SEC_UI = {
  he: { home: 'ראשי', book: 'קביעת שיחת היכרות', call: 'התקשרו', props: 'לכל הנכסים' },
  en: { home: 'Home', book: 'Book an intro call', call: 'Call us', props: 'All properties' },
}

/**
 * renderHome(template, properties, { route }) — without a route: the homepage ("/", both languages, the language from ?lang /
 * the stored choice). With a route ({ id, lang, path, title, desc } of lib/site-routes.js): that section's own address — the
 * homepage's opening + listings for home / properties, otherwise the section's heading, text and the main actions; the language is
 * the address's.
 */
export function renderHome(template, properties, { maxCards = 12, route = null } = {}) {
  const list = siteOrder((properties || []).filter(onSite))
  const shown = list.slice(0, maxCards)
  const n = list.length
  // a section address has one language: only its text and its cards in the markup (the homepage carries both)
  const langs = route ? [route.lang === 'en' ? 'en' : 'he'] : ['he', 'en']
  const B = route ? (he, en) => (route.lang === 'en' ? en : he) : both
  const T = f => B(f('he'), f('en'))
  const head = `
    ${SITE_STYLE}
    <style>${CSS}</style>
    <script>
    (function(){try{
      // the static first screen belongs to the homepage only (not /admin-panel, /sell, an old /?p= link, the admin's preview…)
      var P=${JSON.stringify(route ? route.path : '/')},n=location.pathname;if(n.slice(-1)!=='/')n+='/';
      if(n!==P||/[?&](p|cms-preview)=/.test(location.search))return;
      var D=document.documentElement;D.setAttribute('data-pre-home','1');
      ${route ? (route.lang === 'en' ? "var en=1;" : 'var en=0;') : `var q=new URLSearchParams(location.search).get('lang'),s='';try{s=localStorage.getItem('afik_lang')}catch(e){}
      var en=q==='en'||(q!=='he'&&s==='en');`}
      if(en){D.setAttribute('data-pre-lang','en');D.lang='en';D.dir='ltr'}
    }catch(e){}})();
    </script>`
  const props = l => (l === 'en' ? '/en/properties/' : '/properties/')
  const top = featured(list)
  const feat = l => `<a class="h-feat l-${l}" href="${esc(propHref(top, l))}"><img src="${esc(photoUrl(photosOf(top)[0], 1200))}" alt="" fetchpriority="high"><span class="h-cap"><b>${esc(top.title || '')}</b><span>${esc([placeText(top, l), ...factLine(top, l, 2)].filter(Boolean).join(' · '))}</span><strong>${esc(priceText(top, l))}</strong>${AR}</span></a>`
  const words = l => { const [lead, ...rest] = String(HOME.hero.desc[l] || '').split(' | '); return rest.length ? `<b>${esc(lead)}.</b> ${esc(rest.join(' '))}` : esc(lead) }
  const hero = `
      <section class="h-hero">
        <div class="h-hero-w"><div class="w h-hero-g"><div class="h-hero-t">
          <h1>${T(l => `<span>${esc(HOME.hero.line1[l])}</span> <span>${esc(HOME.hero.line2[l])}</span>`)}</h1>
          <p class="h-rot">${langs.map(l => `<span class="on l-${l}">${esc(HOME.hero.badge[l])}</span>`).join('')}</p>
          <p class="st">${T(words)}</p>
          <div class="h-cta">${langs.map(l => `<a class="btn btn-g l-${l}" href="${props(l)}">${esc(HOME.hero.cta1[l])}${AR}</a><a class="btn l-${l}" href="tel:+972559811814">${esc(HOME.hero.cta2[l])}</a>`).join('')}</div>
          <div class="h-lnk">${langs.map(l => `<a class="go l-${l}" href="/book?ref=hero${l === 'en' ? '&amp;lang=en' : ''}">${esc(HOME.booking.cta[l])}</a>`).join('')}</div>
        </div></div>${top ? langs.map(feat).join('') : '<div class="h-feat"><img src="/img/hod-hasharon.webp" alt=""></div>'}</div>
        <div class="h-stw">${langs.map(l => `<dl class="w h-st l-${l}" aria-label="${L[l].stats}">${DEFAULT_STATS.map(s => `<div><dt>${esc(l === 'en' ? s.en_label : s.label)}</dt><dd>${s.value.toLocaleString('en-US')}${esc(s.suffix)}</dd></div>`).join('')}</dl>`).join('')}</div>
      </section>
`
  const tabs = l => `<div class="h-tabs l-${l}">${[[L[l].all, n], ...Object.entries(CATS).map(([k, v]) => [v[l], list.filter(p => p.category === k).length]).filter(x => x[1])].map(([t, c], i) => `<button type="button" tabindex="-1" aria-pressed="${!i}">${esc(t)}<i>${c}</i></button>`).join('')}</div>`
  const listing = `
      <section class="h-sec" id="ph-properties"><div class="w">
        ${langs.map(l => head2([HOME.properties.title[l]], HOME.properties.badge[l], HOME.properties.desc[l], l)).join('')}
        ${n ? langs.map(l => staticStrip(list, l) + tabs(l)).join('') : ''}
        ${n ? `<div class="h-fil" style="min-height:46px"></div><div class="h-tol"><p class="h-cnt">${T(l => (l === 'en' ? `${n} properties` : `${n} נכסים`))}</p></div>` : ''}
        ${n ? langs.map(l => `<div class="h-grid l-${l}">${shown.map(p => staticCard(p, l)).join('')}</div>`).join('') : ''}
        ${n > shown.length ? `<div class="h-more">${langs.map(l => `<a class="btn l-${l}" href="${props(l)}">${esc(L[l].more)} (${n})</a>`).join('')}</div>` : ''}
        <p class="ldg" role="status">${T(l => esc(L[l].loading))}</p>
      </div></section>
`
  const id = route ? route.id : 'home'
  let main
  // the land hub (content/home.json → landHub): plain links to the area / service / guide pages, so a crawler that never runs
  // the app (Bing, AI search bots) still follows the homepage to them
  const H = HOME.landHub
  const col = (l, g, title) => { const ls = H.links.filter(x => x.group === g); return ls.length ? `<nav aria-label="${esc(title[l])}"><h3>${esc(title[l])}</h3><ul>${ls.map(x => `<li><a href="${l === 'en' ? '/en/' : '/'}${esc(x.path)}/">${esc(x.label[l])}${AR}</a></li>`).join('')}</ul></nav>` : '' }
  const hub = Array.isArray(H?.links) && H.links.length ? `
      <section class="h-sec"><div class="w">
        ${langs.map(l => `${head2([H.title[l]], H.badge[l], H.desc[l], l)}<div class="h-cols l-${l}">${col(l, 'area', H.areasTitle)}${col(l, 'service', H.servicesTitle)}${col(l, 'guide', H.guidesTitle)}</div>`).join('')}
      </div></section>
` : ''
  if (id === 'home') main = hero + listing + hub
  else if (id === 'properties') main = listing
  else {
    const l = langs[0], u = SEC_UI[l], tx = (SECTION_TEXT[id] || (() => ({})))(l), name = String(route.title || '').split(' | ')[0]
    main = `
      <section class="ph-sec"><div class="w">
        <nav class="crumbs" aria-label="breadcrumb"><a href="${l === 'en' ? '/en/' : '/'}">${esc(u.home)}</a><span>/</span>${esc(name)}</nav>
        <h1>${esc(tx.h || name)}</h1>
        ${tx.p || route.desc ? `<p class="st">${tx.badge ? `<b>${esc(tx.badge)}.</b> ` : ''}${esc(tx.p || route.desc)}</p>` : ''}
        <div class="h-cta"><a class="btn btn-g" href="/book?ref=section_${esc(id)}${l === 'en' ? '&amp;lang=en' : ''}">${esc(u.book)}${AR}</a><a class="btn" href="tel:+972559811814">${esc(u.call)}</a></div>
        <p class="ldg" role="status">${esc(L[l].loading)}</p>
      </div></section>`
  }
  const body = `
    <div id="afik-pre-home" class="sx" aria-hidden="true">
      ${staticHeader(langs, { other: route?.alt || {} })}${main}
    </div>`
  let html = String(template)
  // (functions, not strings: a "$" in a property's text would be read as a replacement pattern)
  const at = /<meta name="viewport"[^>]*>/i.test(html) ? /<meta name="viewport"[^>]*>/i : /<meta charset="[^"]*"\s*\/?>/i
  html = html.replace(at, m => m + head).replace(/<body[^>]*>/i, m => m + body)
  return html
}
