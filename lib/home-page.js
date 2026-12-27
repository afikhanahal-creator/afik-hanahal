// Static first screen for the homepage: written into dist/index.html at deploy time (scripts/build-properties.mjs).
// The site is a React app that needs ~180 KB of JavaScript before it can draw anything, so a first-time visitor
// on a phone looked at a plain-text fallback for 1.5–2.6 s. This layer paints the real first screen — the hero
// (badge, headline, tagline, CTAs) and the property grid — from the HTML alone, in the site's own look, and the
// app fades it out once it has rendered the same screen underneath (App.jsx). Cards link to the instant property
// pages (/p/<id>), so they work before any JavaScript arrives. Shown only on "/" (see the inline script).
import { photoUrl } from './img-url.js'
import { esc } from './share-page.js'
import { readFileSync } from 'fs'

// Hero + properties header come from the same source as the app (content/home.json, edited in the admin)
const HOME = JSON.parse(readFileSync(new URL('../content/home.json', import.meta.url), 'utf8'))
const heroText = lang => ({
  badge: HOME.hero.badge[lang], h1a: HOME.hero.line1[lang], h1b: HOME.hero.line2[lang], tag: HOME.hero.typewriter[0]?.[lang] || '',
  desc: HOME.hero.desc[lang], cta1: HOME.hero.cta1[lang], cta2: HOME.hero.cta2[lang],
  propsBadge: HOME.properties.badge[lang], propsH2: HOME.properties.title[lang], propsDesc: HOME.properties.desc[lang],
})

const L = {
  he: {
    ...heroText('he'),
    available: n => `${n} נכסים זמינים כעת`, details: 'לפרטים', more: 'לכל הנכסים', noImg: 'אין תמונה', loading: 'טוענים את האתר…',
    price: 'מחיר בפנייה', month: '/ לחודש', mil: 'מיל׳ ₪', k: 'אלף ₪', rooms: 'חד׳', sqm: 'מ"ר', dunam: 'דונם', floor: 'קומה',
    cats: { projects: 'פרוייקטים בשיווק', land: 'מגרשים וקרקעות', apartments: 'דירות למכירה', rentals: 'נכסים להשכרה', commercial: 'נכסים מסחריים' },
  },
  en: {
    ...heroText('en'),
    available: n => `${n} properties available now`, details: 'Details', more: 'All properties', noImg: 'No photo', loading: 'Loading the site…',
    price: 'Price on request', month: '/ month', mil: 'M ₪', k: 'K ₪', rooms: 'rooms', sqm: 'm²', dunam: 'dunam', floor: 'floor',
    cats: { projects: 'Projects', land: 'Plots & land', apartments: 'Apartments for sale', rentals: 'For rent', commercial: 'Commercial' },
  },
}

// The same cover-image URL the app's cards use (thumbImg → photoUrl 600, lib/img-url.js), so the browser reuses the download
export function cardImage(url) {
  const u = String(url || '')
  if (!u || u.startsWith('data:') || u.startsWith('blob:')) return ''
  const out = photoUrl(u, 600)
  return /^(https?:)?\/\//.test(out) || out.startsWith('/') ? out : ''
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

export function cardPrice(p, t) {
  const raw = String(p.price || '').trim()
  const d0 = raw.replace(/[^\d]/g, '')
  if (!raw || (d0 && Number(d0) < 100)) return t.price   // ₪0 / ₪1 = a placeholder, not a price
  const n = Number(raw.replace(/[^\d]/g, ''))
  const rental = p.txType === 'rent' || p.status === 'הושכר' || p.status === 'להשכרה'
  const base = n >= 1000000 ? `${(n / 1000000).toFixed(2).replace(/\.?0+$/, '')} ${t.mil}` : n >= 1000 ? `${Math.round(n / 1000).toLocaleString('en-US')} ${t.k}` : `₪${raw}`
  return rental ? `${base} ${t.month}` : base
}

const specsOf = (p, t) => [
  p.rooms && `${p.rooms} ${t.rooms}`, p.size && `${p.size} ${t.sqm}`, p.dunams && `${p.dunams} ${t.dunam}`, p.floor && `${t.floor} ${p.floor}`,
].filter(Boolean).slice(0, 4)

const both = (he, en) => `<span class="l-he">${he}</span><span class="l-en">${en}</span>`

const CSS = `
#afik-pre-home{display:none}
html[data-pre-home] #afik-pre-home{display:block}
#afik-pre-home{position:fixed;inset:0;z-index:2147483000;overflow-y:auto;-webkit-overflow-scrolling:touch;background:#09090F;color:#E8E4D8;font-family:Rubik,Heebo,system-ui,-apple-system,"Segoe UI",Arial,sans-serif;transition:opacity .3s ease}
#afik-pre-home.out{opacity:0;pointer-events:none}
#afik-pre-home .ph-nav{position:sticky;top:0;height:82px;display:flex;align-items:center;justify-content:center;background:linear-gradient(90deg,rgba(6,5,14,.98),rgba(10,8,22,.97),rgba(6,5,14,.98));border-bottom:1px solid rgba(132,144,216,.09);z-index:2}
#afik-pre-home .ph-nav img{height:56px;width:auto;display:block}
#afik-pre-home .ph-hero{min-height:100vh;min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:90px 24px 72px;text-align:center;position:relative;overflow:hidden;box-sizing:border-box}
#afik-pre-home .ph-glow{position:absolute;pointer-events:none;border-radius:50%}
#afik-pre-home .ph-inner{max-width:860px;margin:0 auto;position:relative}
#afik-pre-home .ph-badge{display:inline-block;border-radius:9999px;padding:7px 19px;font-size:11px;font-weight:700;letter-spacing:4px;text-transform:uppercase;color:#8490D8;background:rgba(6,6,16,.9);border:1px solid rgba(132,144,216,.35);margin-bottom:24px;white-space:nowrap}
#afik-pre-home h1{font-size:clamp(36px,6vw,76px);font-weight:800;line-height:1.1;margin:0 0 24px;color:#E8E4D8;letter-spacing:-.02em}
#afik-pre-home .ph-tag{font-size:clamp(18px,3vw,26px);font-weight:600;color:#82F67F;margin-bottom:20px;min-height:40px;letter-spacing:.3px}
#afik-pre-home .ph-tag i{display:inline-block;width:2px;height:1em;background:#82F67F;vertical-align:-.15em;margin-inline-start:4px;animation:phBlink 1s ease infinite}
#afik-pre-home .ph-desc{font-size:clamp(14px,2vw,18px);color:rgba(232,228,216,.73);line-height:1.9;max-width:660px;margin:0 auto 40px}
#afik-pre-home .ph-cta{display:flex;gap:16px;justify-content:center;flex-wrap:wrap;margin-bottom:48px}
#afik-pre-home .ph-cta a{display:inline-flex;align-items:center;justify-content:center;padding:16px 38px;font-size:13px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;text-decoration:none;min-height:48px;box-sizing:border-box}
#afik-pre-home .ph-p{background:#E8E4D8;color:#09090F}
#afik-pre-home .ph-o{background:transparent;color:#E8E4D8;border:1.5px solid rgba(232,228,216,.35)}
#afik-pre-home .ph-props{padding:48px 24px;max-width:1280px;margin:0 auto}
#afik-pre-home .ph-head{text-align:center;margin-bottom:36px}
#afik-pre-home h2{font-size:clamp(28px,4vw,52px);font-weight:900;color:#E8E4D8;margin:0 0 14px}
#afik-pre-home .ph-sub{font-size:15px;color:rgba(232,228,216,.47);max-width:520px;margin:0 auto;line-height:1.8}
#afik-pre-home .ph-count{display:inline-flex;align-items:center;gap:8px;margin-top:16px;background:rgba(132,144,216,.08);border:1px solid rgba(132,144,216,.19);border-radius:20px;padding:6px 16px;font-size:13px;color:rgba(232,228,216,.73);font-weight:600}
#afik-pre-home .ph-count b{width:7px;height:7px;border-radius:50%;background:#82F67F;box-shadow:0 0 8px #82F67F}
#afik-pre-home .ph-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:22px}
#afik-pre-home .ph-card{background:#0E0E1C;border:1px solid rgba(132,144,216,.1);border-radius:16px;overflow:hidden;display:flex;flex-direction:column;text-decoration:none;color:inherit}
#afik-pre-home .ph-img{position:relative;padding-bottom:67%;background:linear-gradient(135deg,rgba(132,144,216,.1),rgba(9,9,15,.5));overflow:hidden}
#afik-pre-home .ph-img img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#afik-pre-home .ph-img .ph-cat{position:absolute;bottom:12px;left:10px;display:flex;gap:5px}
#afik-pre-home .ph-cat span{border-radius:5px;padding:4px 10px;font-size:10px;font-weight:700}
#afik-pre-home .ph-cat .c{background:#8490D8;color:#fff}
#afik-pre-home .ph-cat .t{background:rgba(0,0,0,.72);color:rgba(255,255,255,.88);font-weight:600}
#afik-pre-home .ph-noimg{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:9px;letter-spacing:.1em;text-transform:uppercase;color:rgba(232,228,216,.19);font-weight:700}
#afik-pre-home .ph-body{padding:16px 18px 18px;display:flex;flex-direction:column;flex:1}
#afik-pre-home h3{font-size:17px;font-weight:800;color:#E8E4D8;line-height:1.3;margin:0 0 5px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
#afik-pre-home .ph-loc{font-size:12px;color:rgba(232,228,216,.33);margin-bottom:10px}
#afik-pre-home .ph-specs{display:flex;flex-wrap:wrap;gap:3px 8px;margin-bottom:12px;padding-top:8px;border-top:1px solid rgba(132,144,216,.08)}
#afik-pre-home .ph-specs span{font-size:11px;color:rgba(232,228,216,.6);background:rgba(132,144,216,.06);border-radius:4px;padding:3px 8px}
#afik-pre-home .ph-price{margin-top:auto;padding-top:12px;border-top:1px solid rgba(132,144,216,.08);display:flex;align-items:center;justify-content:space-between;gap:8px}
#afik-pre-home .ph-price strong{font-size:21px;font-weight:900;line-height:1.1;color:#E8E4D8}
#afik-pre-home .ph-price em{font-style:normal;padding:8px 13px;border-radius:8px;font-size:12px;font-weight:700;border:1px solid rgba(132,144,216,.27);background:rgba(132,144,216,.09);color:#8490D8;white-space:nowrap}
#afik-pre-home .ph-more{display:block;text-align:center;margin:28px auto 0;color:#8490D8;font-size:14px;font-weight:700}
#afik-pre-home .ph-load{display:flex;align-items:center;justify-content:center;gap:10px;padding:26px 0 40px;font-size:13px;color:rgba(232,228,216,.5)}
#afik-pre-home .ph-spin{width:14px;height:14px;border-radius:50%;border:2px solid rgba(132,144,216,.3);border-top-color:#8490D8;animation:phSpin .8s linear infinite}
@keyframes phSpin{to{transform:rotate(360deg)}}
@keyframes phBlink{0%,100%{opacity:.6}50%{opacity:1}}
@media (max-width:600px){#afik-pre-home .ph-cta{flex-direction:column;align-items:stretch;gap:12px}#afik-pre-home .ph-grid{grid-template-columns:1fr;gap:18px}#afik-pre-home h1{font-size:clamp(28px,8.5vw,44px);line-height:1.15;margin-bottom:14px}#afik-pre-home .ph-badge{letter-spacing:2px;font-size:10px;white-space:normal}#afik-pre-home .ph-props{padding:32px 16px}}
#afik-pre-home .ph-hub{max-width:1120px;margin:0 auto;text-align:center}#afik-pre-home .ph-hub h2{font-size:clamp(24px,3.4vw,38px);font-weight:800;margin:14px 0 10px;color:#E8E4D8}#afik-pre-home .ph-hubcols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin-top:28px;text-align:start}#afik-pre-home .ph-hubcol{border:1px solid rgba(132,144,216,.22);border-radius:18px;padding:20px}#afik-pre-home .ph-hubcol h3{margin:0 0 8px;font-size:16px;color:#E8E4D8}#afik-pre-home .ph-hubcol ul{list-style:none;margin:0;padding:0}#afik-pre-home .ph-hubcol a{display:block;padding:9px 0;color:rgba(232,228,216,.8);text-decoration:none;font-size:15px}@media (max-width:860px){#afik-pre-home .ph-hubcols{grid-template-columns:1fr}}
html[data-pre-lang=en] #afik-pre-home .l-he,html:not([data-pre-lang=en]) #afik-pre-home .l-en{display:none}
html[data-pre-lang=en] #afik-pre-home{direction:ltr}
#afik-pre-home .ph-sec{min-height:72vh;min-height:72dvh;display:flex;align-items:center;justify-content:center;padding:90px 24px 56px;text-align:center;box-sizing:border-box}
#afik-pre-home .ph-sec h1{font-size:clamp(30px,5vw,58px)}
#afik-pre-home .ph-crumb{font-size:13px;color:rgba(232,228,216,.5);margin-bottom:18px}#afik-pre-home .ph-crumb a{color:#8490D8;text-decoration:none}
@media (prefers-reduced-motion:reduce){#afik-pre-home,#afik-pre-home .ph-spin,#afik-pre-home .ph-tag i{transition:none;animation:none}}`

function card(p, lang) {
  const t = L[lang]
  const img = cardImage((p.images || []).find(i => typeof i === 'string' && i.length > 4))
  const cat = t.cats[p.category] || t.cats.land
  const specs = specsOf(p, t)
  return `<a class="ph-card" href="/p/${encodeURIComponent(String(p.id))}">
      <div class="ph-img">${img ? `<img src="${esc(img)}" alt="${esc(p.title || '')}" loading="lazy" decoding="async">` : `<div class="ph-noimg">${esc(t.noImg)}</div>`}
        <div class="ph-cat"><span class="c">${esc(cat)}</span>${p.type ? `<span class="t">${esc(p.type)}</span>` : ''}</div></div>
      <div class="ph-body"><h3>${esc(p.title || '')}</h3><div class="ph-loc">${esc([p.location, p.neighborhood].filter(Boolean).join(' · ') || '—')}</div>
        ${specs.length ? `<div class="ph-specs">${specs.map(s => `<span>${esc(s)}</span>`).join('')}</div>` : ''}
        <div class="ph-price"><strong>${esc(cardPrice(p, t))}</strong><em>${esc(t.details)}</em></div></div></a>`
}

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
 * homepage's hero + grid for home / properties, otherwise the section's badge, heading, text and the main actions; the language is
 * the address's.
 */
export function renderHome(template, properties, { maxCards = 9, route = null } = {}) {
  const list = siteOrder((properties || []).filter(p => p && p.published !== false))
  const shown = list.slice(0, maxCards)
  const n = list.length
  // a section address has one language: only its text and its grid in the markup (the homepage carries both)
  const B = route ? (he, en) => (route.lang === 'en' ? en : he) : both
  const grid = lang => `<div class="ph-grid l-${lang}">${shown.map(p => card(p, lang)).join('')}</div>`
  const head = `
    <style>${CSS}</style>
    <script>
    (function(){try{
      // the static first screen belongs to the homepage only (not /admin-panel, /sell, an old /?p= link, the admin's preview…)
      var P=${JSON.stringify(route ? route.path : '/')},n=location.pathname;if(n.slice(-1)!=='/')n+='/';
      if(n!==P||/[?&](p|cms-preview)=/.test(location.search))return;
      document.documentElement.setAttribute('data-pre-home','1');
      ${route ? (route.lang === 'en' ? "document.documentElement.setAttribute('data-pre-lang','en');" : '') : `var q=new URLSearchParams(location.search).get('lang'),s='';try{s=localStorage.getItem('afik_lang')}catch(e){}
      if(q==='en'||(q!=='he'&&s==='en'))document.documentElement.setAttribute('data-pre-lang','en');`}
    }catch(e){}})();
    </script>`
  const propsHref = route ? (route.lang === 'en' ? '/en/properties/' : '/properties/') : '/properties/'
  const hero = `
      <section class="ph-hero">
        <span class="ph-glow" style="top:20%;right:-8%;width:620px;height:620px;background:radial-gradient(circle,rgba(132,144,216,.1),transparent 70%)"></span>
        <span class="ph-glow" style="bottom:10%;left:-8%;width:520px;height:520px;background:radial-gradient(circle,rgba(130,246,127,.08),transparent 70%)"></span>
        <div class="ph-inner">
          <div><span class="ph-badge">${B(esc(L.he.badge), esc(L.en.badge))}</span></div>
          <h1>${B(`${esc(L.he.h1a)}<br>${esc(L.he.h1b)}`, `${esc(L.en.h1a)}<br>${esc(L.en.h1b)}`)}</h1>
          <div class="ph-tag">${B(esc(L.he.tag), esc(L.en.tag))}<i></i></div>
          <p class="ph-desc">${B(esc(L.he.desc), esc(L.en.desc))}</p>
          <div class="ph-cta"><a class="ph-p" href="${propsHref}">${B(esc(L.he.cta1), esc(L.en.cta1))}</a><a class="ph-o" href="tel:+972559811814">${B(esc(L.he.cta2), esc(L.en.cta2))}</a></div>
        </div>
      </section>
`
  const props = `
      <section class="ph-props" id="ph-properties">
        <div class="ph-head">
          <span class="ph-badge">${B(esc(L.he.propsBadge), esc(L.en.propsBadge))}</span>
          <h2>${B(esc(L.he.propsH2), esc(L.en.propsH2))}</h2>
          <p class="ph-sub">${B(esc(L.he.propsDesc), esc(L.en.propsDesc))}</p>
          ${n ? `<div class="ph-count"><b></b>${B(esc(L.he.available(n)), esc(L.en.available(n)))}</div>` : ''}
        </div>
        ${route ? grid(route.lang === 'en' ? 'en' : 'he') : grid('he') + grid('en')}
        ${n > shown.length ? `<a class="ph-more" href="${propsHref}">${B(esc(L.he.more), esc(L.en.more))} (${n})</a>` : ''}
        <div class="ph-load" role="status"><span class="ph-spin"></span>${B(esc(L.he.loading), esc(L.en.loading))}</div>
      </section>
`
  const id = route ? route.id : 'home'
  let main
  // the land hub (content/home.json → landHub): plain links to the area / service / guide pages, so a crawler that never runs
  // the app (Bing, AI search bots) still follows the homepage to them
  const hub = HOME.landHub && Array.isArray(HOME.landHub.links) && HOME.landHub.links.length ? (() => {
    const H = HOME.landHub, pre = l => (l === 'en' ? '/en/' : '/')
    const col = (l, g, title) => { const ls = H.links.filter(x => x.group === g); return ls.length ? `<div class="ph-hubcol"><h3>${esc(title[l])}</h3><ul>${ls.map(x => `<li><a href="${pre(l)}${esc(x.path)}/">${esc(x.label[l])}</a></li>`).join('')}</ul></div>` : '' }
    const block = l => `<div class="ph-hub l-${l}"><span class="ph-badge">${esc(H.badge[l])}</span><h2>${esc(H.title[l])}</h2><p class="ph-sub">${esc(H.desc[l])}</p><div class="ph-hubcols">${col(l, 'area', H.areasTitle)}${col(l, 'service', H.servicesTitle)}${col(l, 'guide', H.guidesTitle)}</div></div>`
    return `
      <section class="ph-props ph-hubsec">
        ${route ? block(route.lang === 'en' ? 'en' : 'he') : block('he') + block('en')}
      </section>
`
  })() : ''
  if (id === 'home') main = hero + props + hub
  else if (id === 'properties') main = props
  else {
    const l = route.lang === 'en' ? 'en' : 'he'
    const u = SEC_UI[l]
    const tx = (SECTION_TEXT[id] || (() => ({})))(l)
    const h = tx.h || String(route.title || '').split(' | ')[0]
    const p = tx.p || route.desc || ''
    main = `
      <section class="ph-sec">
        <div class="ph-inner">
          <div class="ph-crumb"><a href="${l === 'en' ? '/en/' : '/'}">${esc(u.home)}</a> › ${esc(String(route.title || '').split(' | ')[0])}</div>
          ${tx.badge ? `<div><span class="ph-badge">${esc(tx.badge)}</span></div>` : ''}
          <h1>${esc(h)}</h1>
          ${p ? `<p class="ph-desc">${esc(p)}</p>` : ''}
          <div class="ph-cta"><a class="ph-p" href="/book?ref=section_${esc(id)}${l === 'en' ? '&amp;lang=en' : ''}">${esc(u.book)}</a><a class="ph-o" href="tel:+972559811814">${esc(u.call)}</a></div>
          <div class="ph-load" role="status"><span class="ph-spin"></span>${esc(L[l].loading)}</div>
        </div>
      </section>`
  }
  const body = `
    <div id="afik-pre-home" aria-hidden="true">
      <div class="ph-nav"><img src="/logo.svg" alt="" decoding="async"></div>${main}
    </div>`
  let html = String(template)
  html = /<meta name="viewport"[^>]*>/i.test(html) ? html.replace(/(<meta name="viewport"[^>]*>)/i, `$1${head}`) : html.replace(/(<meta charset="[^"]*"\s*\/?>)/i, `$1${head}`)
  html = html.replace(/<body([^>]*)>/i, `<body$1>${body}`)
  return html
}
