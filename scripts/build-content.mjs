#!/usr/bin/env node
// ─── Static content engine ────────────────────────────────────────────────────
// Turns content/*.mjs into crawlable static HTML under dist/ — served by Vercel BEFORE the SPA
// rewrite (filesystem first), so search engines and AI crawlers get real HTML with no JS needed.
//   dist/<hub>/<slug>/index.html      Hebrew (RTL)
//   dist/en/<hub>/<slug>/index.html   English (LTR)
//   dist/<hub>/index.html             hub pages  (services, areas, guides, glossary, faq, tools, company)
//   dist/sitemap.xml                  every page, with hreflang alternates
// Run after `vite build` (see package.json). Pure Node, no dependencies.
import { LISTINGS_MARK } from '../lib/area-listings.js'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { SEARCH_SNIPPETS, SNIPPET_LIMITS } from '../content/search-snippets.mjs'
import { SITE, UI, CTA } from '../content/site.mjs'
import { SERVICES } from '../content/services.mjs'
import { AREAS } from '../content/areas.mjs'
import { GUIDES } from '../content/guides.mjs'
import { GLOSSARY } from '../content/glossary.mjs'
import { COPY as MAG_COPY, TERMS, magazineErrors, chapterOf } from '../content/glossary-magazine.mjs'
import { PLATES, EXTRA, plate } from '../lib/glossary-art.js'
import { pageErrors, COPY as PAGE_COPY } from '../content/site-pages.mjs'
import { articleBody, guidesHub, listHub, questionsHub, questionsJs, allPages, notFound, renderSection, faqBlock, listName, colorOf, titleParts } from '../lib/site-pages.js'
import { FACES, PRELOAD, REVEAL_JS, BASE, GLOSSARY as GLOSSARY_CSS, PAGES as PAGES_CSS } from '../lib/page-style.js'
import { SIDE_CSS, sideButtons } from '../lib/side-buttons.js'
import { hubBody, termBody, row, splitTitle, searchIndex, indexUrl, MAG_HEAD_JS, magJs, ARROW } from '../lib/glossary-page.js'
import { COMPANY } from '../content/company.mjs'
import { TOOLS } from '../content/tools.mjs'
import { DRAFTS } from '../content/drafts.mjs'
import { validateHome } from '../lib/home-content.js'
import { SECTION_ROUTES, sectionPath, sitemapEntries, applyRouteHead } from '../lib/site-routes.js'
import { newest, pageDay, SECTIONS } from '../lib/sitemap-dates.js'
import { renderHome } from '../lib/home-page.js'
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = path.join(ROOT, 'dist')

// Large films are kept in the repository as ~1.5 MB parts (name.mp4.part00, .part01 …: a push of a big file times out
// on the office's line); they are joined back into name.mp4 here, and the parts are left out of the site.
;(function joinParts(dir) {
  if (!fs.existsSync(dir)) return
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name)
    if (e.isDirectory()) { joinParts(f); continue }
    const m = e.name.match(/^(.+)\.part00$/)
    if (!m) continue
    const parts = fs.readdirSync(dir).filter((n) => n.startsWith(m[1] + '.part')).sort()
    fs.writeFileSync(path.join(dir, m[1]), Buffer.concat(parts.map((n) => fs.readFileSync(path.join(dir, n)))))
    for (const n of parts) fs.unlinkSync(path.join(dir, n))
  }
})(DIST)
const ORIGIN = SITE.origin
const TODAY = new Date().toISOString().slice(0, 10)
const LANGS = ['he', 'en']

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const attr = esc
const monthName = (iso, lang) => new Date(iso + 'T00:00:00Z').toLocaleDateString(lang === 'en' ? 'en-GB' : 'he-IL', { month: 'long', year: 'numeric', timeZone: 'UTC' })

// ── URL helpers ──────────────────────────────────────────────────────────────
const HUBS = { service: 'services', area: 'areas', guide: 'guides', glossary: 'glossary', tool: 'tools', company: 'company', faq: 'faq' }
const pagePath = (type, slug, lang) => `${lang === 'en' ? '/en' : ''}/${HUBS[type]}/${slug ? slug + '/' : ''}`
const abs = p => ORIGIN + p
const homePath = lang => sectionPath('home', lang)   // '/' · '/en/' (lib/site-routes.js)

// ── Registry (for cross-links) ───────────────────────────────────────────────
const ALL = [
  ...SERVICES.map(p => ({ ...p, type: 'service' })),
  ...AREAS.map(p => ({ ...p, type: 'area' })),
  ...GUIDES.map(p => ({ ...p, type: 'guide' })),
  ...GLOSSARY.map(p => ({ ...p, type: 'glossary' })),
  ...TOOLS.map(p => ({ ...p, type: 'tool' })),
]
const byKey = new Map(ALL.map(p => [`${p.type}:${p.slug}`, p]))
// drafts (content/drafts.mjs) may link to each other while they wait for approval; a published page may not link to a draft
const draftKey = new Map(DRAFTS.map(p => [`${p.type}:${p.slug}`, p]))
for (const d of DRAFTS) if (byKey.has(`${d.type}:${d.slug}`)) throw new Error(`draft ${d.type}:${d.slug} is also published — remove it from content/drafts.mjs`)
let DRAFT_MODE = false
function ref(type, slug) { const p = byKey.get(`${type}:${slug}`) || (DRAFT_MODE && draftKey.get(`${type}:${slug}`)); if (!p) throw new Error(`broken related link ${type}:${slug}`); return p }

// ── Shared JS: tracking + the lead form (no framework) ────────────────
const JS = (lang, page) => `
(function(){
  var L=${JSON.stringify(UI[lang].form)}, PAGE=${JSON.stringify({ type: page.type, slug: page.slug, title: page.h1 || page[lang]?.h1, lang })};
  function ev(n,p){try{if(window.gtag)gtag('event',n,Object.assign({page_type:PAGE.type,page_slug:PAGE.slug},p||{}))}catch(e){}}
  function origin(){try{var u=new URL(location.href),utm={};['utm_source','utm_medium','utm_campaign','utm_content','utm_term','fbclid','gclid'].forEach(function(k){if(u.searchParams.get(k))utm[k]=u.searchParams.get(k).slice(0,120)});var ref=document.referrer&&document.referrer.indexOf(u.hostname)<0?document.referrer.slice(0,200):'';return{page:(u.pathname+u.hash).slice(0,160),referrer:ref,utm:utm,device:/Mobi|Android/i.test(navigator.userAgent)?'mobile':'desktop'}}catch(e){return{}}}
  document.addEventListener('click',function(e){var a=e.target.closest('a');if(!a)return;var h=a.getAttribute('href')||'';
    if(h.indexOf('tel:')===0){ev('phone_click');if(window.fbq)fbq('track','Contact',{method:'phone'})}
    else if(h.indexOf('wa.me')>-1){ev('whatsapp_click');if(window.fbq)fbq('track','Contact',{method:'whatsapp'})}
    else if(h.indexOf('mailto:')===0)ev('email_click');
    else if(h.indexOf('/book')===0)ev('booking_click');
    else if(a.dataset.cta)ev('cta_click',{cta:a.dataset.cta})});
  document.addEventListener('click',function(e){var m=document.querySelector('.mnu[open]');if(m&&(!m.contains(e.target)||e.target.closest('nav a')))m.open=false});document.addEventListener('keydown',function(e){var m=document.querySelector('.mnu[open]');if(m&&e.key==='Escape'){m.open=false;m.querySelector('summary').focus()}});
  var f=document.getElementById('lead');if(!f)return;
  var began=0,$=function(id){return document.getElementById(id)};
  // the same event names as before in Analytics: step 2 = someone started on the name / phone
  f.addEventListener('focusin',function(e){if(!began&&e.target.name&&e.target.name!=='intent'){began=1;ev('lead_form_step',{step:2})}});
  function bad(el,m){el.setAttribute('aria-invalid',m?'true':'false');$(el.id+'-e').textContent=m||'';return !!m}
  function name(){return bad(f.name_,f.name_.value.trim().length>1?'':L.nameErr)}
  function phone(){var n=f.phone.value.replace(/\\D/g,'').length;return bad(f.phone,n>=9&&n<=15?'':L.phoneErr)}
  f.name_=$('f-name');[[f.name_,name],[f.phone,phone]].forEach(function(x){x[0].addEventListener('input',function(){if(x[0].getAttribute('aria-invalid')==='true')x[1]()})});
  f.addEventListener('submit',function(e){e.preventDefault();var msg=f.querySelector('.msg');msg.textContent='';
    var a=name(),b=phone();if(a||b){(a?f.name_:f.phone).focus();return}
    var d=Object.fromEntries(new FormData(f).entries()),intent=d.intent||f.dataset.intent||'consult';
    var parts=[L.intents[intent]||intent];['city','type','size','when','notes'].forEach(function(k){if(d[k])parts.push(L[k]+': '+d[k])});
    var body={name:d.name.trim(),phone:d.phone,email:d.email||'',msg:parts.join(' · '),propTitle:PAGE.title,source:'page_'+PAGE.type+'_'+intent,lang:PAGE.lang,origin:origin()};
    var btn=f.querySelector('button[type=submit]'),was=btn.innerHTML;btn.disabled=true;btn.textContent=L.sending;
    fetch('/api/contacts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).then(function(r){if(!r.ok)throw 0;
      f.className='ok';f.setAttribute('role','status');f.innerHTML='<svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true"><path d="M3 24a21 21 0 1 0 42 0 21 21 0 1 0-42 0M14 25l7 7 14-16" fill="none" stroke="#3f4eb0" stroke-width="2.4"/></svg><h3 tabindex="-1"></h3><p></p>';
      f.querySelector('h3').textContent=L.done;f.querySelector('p').innerHTML=L.doneSub+' <a href="tel:${SITE.phoneIntl}" dir="ltr">${SITE.phone}</a>';f.querySelector('h3').focus();
      ev('contact_form',{intent:intent,propTitle:PAGE.title});ev('generate_lead',{intent:intent});if(window.fbq)fbq('track','Lead',{content_name:PAGE.title})
    }).catch(function(){btn.disabled=false;btn.innerHTML=was;msg.textContent=L.error})});
  // the bar at the foot of a phone's screen steps aside while the form itself is on screen
  var bar=document.querySelector('.sticky-cta');if(bar&&'IntersectionObserver' in window)new IntersectionObserver(function(x){bar.classList.toggle('off',x[0].isIntersecting)}).observe(f.closest('.ask'));
})();`

// ── Analytics snippets (same IDs as index.html; pixel deferred to idle) ──────
const ANALYTICS = `
<script async src="https://www.googletagmanager.com/gtag/js?id=${SITE.gaId}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${SITE.gaId}',{send_page_view:true});</script>
<script>(function(){function initPixel(){!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');${SITE.metaPixels.map(p => `fbq('init','${p}');`).join('')}fbq('track','PageView')}
function whenIdle(){if('requestIdleCallback' in window)requestIdleCallback(initPixel,{timeout:3000});else setTimeout(initPixel,1500)}if(document.readyState==='complete')whenIdle();else window.addEventListener('load',whenIdle)})();</script>`

// ── Schema.org graph ─────────────────────────────────────────────────────────
function orgNode(lang) {
  return {
    '@type': ['Organization', 'RealEstateAgent'], '@id': `${ORIGIN}/#org`,
    name: lang === 'en' ? SITE.brand.en : `${SITE.brand.he} - ייזום שיווק ותיווך`,
    legalName: SITE.legalName, alternateName: [SITE.brand.he, SITE.brand.en, SITE.legalNameEn],
    url: ORIGIN + '/', logo: abs(SITE.logo), image: abs(SITE.ogImage),
    telephone: SITE.phoneIntl, email: SITE.email,
    founder: { '@type': 'Person', '@id': `${ORIGIN}/#founder`, name: lang === 'en' ? SITE.founder.en : SITE.founder.he, jobTitle: lang === 'en' ? SITE.founder.role.en : SITE.founder.role.he, worksFor: { '@id': `${ORIGIN}/#org` } },
    address: { '@type': 'PostalAddress', streetAddress: lang === 'en' ? SITE.address.streetEn : `${SITE.address.street}, ${SITE.address.extra}`, addressLocality: lang === 'en' ? SITE.address.city.en : SITE.address.city.he, addressRegion: lang === 'en' ? SITE.address.region.en : SITE.address.region.he, addressCountry: 'IL' },
    areaServed: (lang === 'en' ? SITE.areaServed.en : SITE.areaServed.he).map(n => ({ '@type': 'Place', name: n })),
    openingHoursSpecification: [
      { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'], opens: '09:00', closes: '19:00' },
      { '@type': 'OpeningHoursSpecification', dayOfWeek: 'Friday', opens: '09:00', closes: '14:00' },
    ],
    sameAs: [SITE.social.facebook, SITE.social.instagram, SITE.whatsapp].filter(Boolean),
    knowsAbout: lang === 'en'
      ? ['Real estate development', 'Land brokerage', 'Private land', 'Rezoning', 'Land improvement', 'Property marketing', 'Sharon region real estate']
      : ['יזמות נדל"ן', 'תיווך קרקעות', 'קרקעות פרטיות', 'שינוי ייעוד', 'השבחת קרקע', 'שיווק נכסים', 'נדל"ן בשרון'],
  }
}
const siteNode = lang => ({ '@type': 'WebSite', '@id': `${ORIGIN}/#website`, url: ORIGIN + '/', name: lang === 'en' ? SITE.brand.en : SITE.brand.he, publisher: { '@id': `${ORIGIN}/#org` }, inLanguage: lang === 'en' ? 'en' : 'he' })

function graphFor(page, lang, url, crumbs) {
  const t = page[lang]
  const nodes = [orgNode(lang), siteNode(lang)]
  const webPage = {
    '@type': page.type === 'guide' ? 'Article' : page.type === 'faq' || page.type === 'hub' ? 'CollectionPage' : 'WebPage',
    '@id': url + '#page', url, name: snippetOf(page, lang)?.title || t.metaTitle || t.h1, headline: t.h1, description: snippetOf(page, lang)?.desc || t.description, inLanguage: lang === 'en' ? 'en' : 'he',
    isPartOf: { '@id': `${ORIGIN}/#website` }, about: { '@id': `${ORIGIN}/#org` }, dateModified: page.updated || TODAY, datePublished: page.published || page.updated || TODAY,
    primaryImageOfPage: abs(page.image || SITE.ogImage),
  }
  if (page.type === 'guide') Object.assign(webPage, { author: { '@id': `${ORIGIN}/#org` }, publisher: { '@id': `${ORIGIN}/#org` }, image: abs(page.image || SITE.ogImage) })
  nodes.push(webPage)
  nodes.push({ '@type': 'BreadcrumbList', '@id': url + '#crumbs', itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: abs(c.href) })) })
  if (page.type === 'service') nodes.push({ '@type': 'Service', '@id': url + '#service', name: t.h1, description: t.description, serviceType: t.serviceType || t.h1, provider: { '@id': `${ORIGIN}/#org` }, areaServed: (lang === 'en' ? SITE.areaServed.en : SITE.areaServed.he).map(n => ({ '@type': 'Place', name: n })), url })
  if (page.type === 'area') nodes.push({ '@type': 'Place', '@id': url + '#place', name: t.placeName || t.h1, address: { '@type': 'PostalAddress', addressLocality: t.placeName, addressCountry: 'IL' }, url })
  if (page.type === 'glossary') nodes.push({ '@type': 'DefinedTerm', '@id': url + '#term', name: t.h1, description: t.summaryText || t.description, inDefinedTermSet: abs(pagePath('glossary', '', lang)), url })
  if (t.faq && t.faq.length) nodes.push({ '@type': 'FAQPage', '@id': url + '#faq', mainEntity: t.faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a.replace(/<[^>]+>/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*/g, '') } })) })
  return { '@context': 'https://schema.org', '@graph': nodes }
}

// ── Rendering helpers ────────────────────────────────────────────────────────
const rtl = lang => lang !== 'en'
// tiny inline markup: **bold**, [text](href)
const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
const slugify = s => String(s).toLowerCase().replace(/["'״׳?]/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60)

// What a page links to: the groups of rows under it, and the glossary terms with their drawings
const relatedOf = (page, lang) => {
  const r = page.related || {}, u = UI[lang]
  return [['services', 'service', u.relatedServices], ['areas', 'area', u.relatedAreas], ['guides', 'guide', u.relatedGuides], ['tools', 'tool', u.nav.tools]]
    .filter(([k]) => (r[k] || []).length).map(([k, type, title]) => ({ title, items: r[k].map(s => { const p = ref(type, s); return { href: pagePath(type, s, lang), name: listName(p)(lang), desc: p[lang].description } }) }))
}
const termsOf = (page, lang) => (page.related?.glossary || []).map(s => { const p = ref('glossary', s), [a, b] = splitTitle(p[lang].h1); return { href: pagePath('glossary', s, lang), slug: s, name: a, sub: b, one: TERMS[s][lang].one } })

// The lead form: what they want, name and phone; everything about the property is optional and folded. One button, and one quiet line for
// whoever would rather call. Posts to /api/contacts (source page_<type>_<intent>), the same fields as always.
function ctaBlock(page, lang) {
  const c = CTA[page.cta || 'consult'][lang], u = UI[lang], F = u.form, on = page.cta || 'consult'
  const opts = list => `<option value="">${esc(F.pick)}</option>${list.map(x => `<option>${esc(x)}</option>`).join('')}`
  const f = (id, label, field, err = false) => `<div class="f"><label for="f-${id}">${label}</label>${field}${err ? `<p class="fe" id="f-${id}-e"></p>` : ''}</div>`
  return `<section class="cta" aria-labelledby="cta-h"><h2 id="cta-h">${esc(c.h)}</h2><p>${esc(c.p)}</p>
<form id="lead" class="form" data-intent="${attr(on)}" novalidate>
<fieldset><legend>${esc(F.step1)}</legend><div class="its">${Object.entries(F.intents).map(([k, v]) => `<label><input type="radio" name="intent" value="${k}"${k === on ? ' checked' : ''}><span>${esc(v)}</span></label>`).join('')}</div></fieldset>
<div class="row2">${f('name', esc(F.name), '<input id="f-name" name="name" required autocomplete="name" aria-describedby="f-name-e">', true)}${f('phone', esc(F.phone), `<input id="f-phone" name="phone" type="tel" required autocomplete="tel" inputmode="tel" dir="ltr" placeholder="${attr(F.phoneEx)}" aria-describedby="f-phone-e">`, true)}</div>
<details class="more"><summary>${esc(F.about)} <i>(${esc(F.optional)})</i></summary><div>
<div class="row2">${f('city', esc(F.city), `<input id="f-city" name="city" autocomplete="address-level2" placeholder="${attr(F.cityEx)}">`)}${f('type', esc(F.type), `<select id="f-type" name="type">${opts(F.types)}</select>`)}${f('size', esc(F.sizeShort), `<input id="f-size" name="size" placeholder="${attr(F.sizeEx)}">`)}${f('when', esc(F.when), `<select id="f-when" name="when">${opts(F.whens)}</select>`)}</div>
${f('email', esc(F.emailShort), '<input id="f-email" name="email" type="email" autocomplete="email" dir="ltr">')}${f('notes', esc(F.notes), '<textarea id="f-notes" name="notes" rows="2"></textarea>')}</div></details>
<div class="snd"><button type="submit" class="btn btn-s">${esc(F.send)}</button><p class="priv">${esc(F.privacy)}</p></div><p class="msg" role="alert"></p>
</form>
<p class="dct"><span>${esc(F.direct)}</span><a href="tel:${SITE.phoneIntl}"><bdi dir="ltr">${SITE.phone}</bdi></a><a href="${SITE.whatsapp}" target="_blank" rel="noopener">${esc(u.ctaWa)}</a><a href="/book?ref=${encodeURIComponent(`page_${page.type}_${page.slug || 'hub'}`)}${lang === 'en' ? '&amp;lang=en' : ''}">${esc(u.ctaBook)}</a><a href="mailto:${SITE.email}">${esc(u.ctaEmail)}</a></p></section>`
}
/** the foot of every page: the form, the person who answers it, and why us (the company's own page has both already) */
function askBlock(page, lang) {
  const u = UI[lang], who = SITE.founder[lang], solo = page.type === 'company'
  return `<div class="ask${solo ? ' solo' : ''}" id="contact"><div class="ask-g">${ctaBlock(page, lang)}${solo ? '' : `<div class="who"><img src="/img/ceo.webp" alt="${attr(who)}" width="900" height="900" loading="lazy" decoding="async"><p><b>${esc(who)}</b>${esc(SITE.founder.role[lang])}, ${esc(SITE.brand[lang])}</p></div>`}</div></div>${solo ? '' : `
<aside class="tr" aria-labelledby="trust-h"><div class="w"><h2 id="trust-h">${esc(u.trustTitle)}</h2><ul>${u.trustPoints.map(p => `<li>${esc(p)}</li>`).join('')}</ul><a class="go" href="${pagePath('company', '', lang)}">${esc(u.nav.company)} ${ARROW}</a></div></aside>`}`
}

// the accessibility menu, built by Vite as a file of its own (src/a11y-embed.jsx), downloaded on the first press
const A11Y_JS = (f => (f ? `/assets/${f}` : ''))((fs.existsSync(path.join(DIST, 'assets')) ? fs.readdirSync(path.join(DIST, 'assets')) : []).find(f => /^a11y-[\w-]+\.js$/.test(f)))
if (!A11Y_JS) console.warn('dist/assets/a11y-*.js is missing: the accessibility button of the static pages opens /accessibility')
const WA_NUM = SITE.whatsapp.replace(/\D/g, '')
/** the table of contents follows the reader */
const TOC_JS = "(function(){var L=[].slice.call(document.querySelectorAll('.toc a'));if(!L.length)return;var t=0,c=null,S=L.map(function(a){return document.getElementById(decodeURIComponent(a.hash.slice(1)))});function r(){t=0;var b=null;S.forEach(function(s,i){if(s&&s.getBoundingClientRect().top<=innerHeight*.34)b=L[i]});if(b===c)return;if(c)c.removeAttribute('aria-current');c=b;if(b)b.setAttribute('aria-current','true')}addEventListener('scroll',function(){if(!t){t=1;requestAnimationFrame(r)}},{passive:true});r()})();"
const crumbNav = crumbs => `<nav class="crumbs" aria-label="breadcrumb">${crumbs.map((c, i) => i < crumbs.length - 1 ? `<a href="${c.href}">${esc(c.name)}</a><span>›</span>` : `<span aria-current="page">${esc(titleParts(c.name)[0])}</span>`).join('')}</nav>`
// mag = a page of the glossary (its own styles and script, lib/glossary-page.js) · top = the colour behind the header · js = the page's own script
function shell({ lang, page, url, altUrl, crumbs, body, title, description, ogType = 'website', noindex = false, robots = '', schema, mag = null, top = '', js = '' }) {
  const u = UI[lang], dir = rtl(lang) ? 'rtl' : 'ltr'
  const NAV_TYPE = { services: 'service', areas: 'area', guides: 'guide', glossary: 'glossary', tools: 'tool', faq: 'faq', company: 'company' }
  const nav = Object.keys(NAV_TYPE).map(k => `<a href="${pagePath(NAV_TYPE[k], '', lang)}"${page.type === NAV_TYPE[k] ? ' aria-current="page"' : ''}>${esc(u.nav[k])}</a>`).join('')
  const otherLang = lang === 'he' ? 'en' : 'he'
  return `<!DOCTYPE html>
<html lang="${lang}" dir="${dir}">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${attr(description)}">
<link rel="canonical" href="${url}">
${robots ? `<meta name="robots" content="${robots}">` : noindex ? '<meta name="robots" content="noindex, follow">' : '<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">'}
<link rel="alternate" hreflang="he" href="${lang === 'he' ? url : altUrl}"><link rel="alternate" hreflang="en" href="${lang === 'en' ? url : altUrl}"><link rel="alternate" hreflang="x-default" href="${lang === 'he' ? url : altUrl}">
<meta property="og:type" content="${ogType}"><meta property="og:title" content="${attr(title)}"><meta property="og:description" content="${attr(description)}"><meta property="og:url" content="${url}"><meta property="og:site_name" content="${attr(SITE.brand[lang])}"><meta property="og:locale" content="${lang === 'en' ? 'en_US' : 'he_IL'}"><meta property="og:image" content="${abs(page.image || SITE.ogImage)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${attr(title)}"><meta name="twitter:description" content="${attr(description)}"><meta name="twitter:image" content="${abs(page.image || SITE.ogImage)}">
<link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" type="image/svg+xml" href="/favicon.svg"><link rel="icon" type="image/png" sizes="96x96" href="/img/favicon-96.png"><link rel="icon" type="image/png" sizes="192x192" href="/img/icon-192.png"><link rel="apple-touch-icon" href="/img/apple-touch-icon.png">
${PRELOAD}<style>${FACES}html{opacity:0;transition:opacity .15s ease}</style><noscript><style>html{opacity:1}</style></noscript><script>${REVEAL_JS}${mag ? MAG_HEAD_JS : ''}</script>
<style>${BASE}${SIDE_CSS}${mag ? GLOSSARY_CSS : PAGES_CSS}</style>
<script type="application/ld+json">${JSON.stringify(schema)}</script>
${ANALYTICS}
</head>
<body class="mag"${top ? ` style="--top:${top}"` : ''}>
<a class="skip" href="#main">${esc(u.skip)}</a>
<header class="top"><div class="w topbar"><a class="brand" href="${homePath(lang)}"><img src="/img/logo-afik-hanachal.svg" alt="${attr(SITE.brand[lang])}" width="96" height="92"></a><nav class="main" aria-label="${esc(u.nav.services)}">${nav}</nav><div class="topcta"><a class="btn small" href="${altUrl}" hreflang="${otherLang}" lang="${otherLang}" aria-label="${otherLang === 'en' ? 'English' : 'עברית'}">${otherLang === 'en' ? 'EN' : 'עב'}</a><a class="btn btn-wa small" href="${SITE.whatsapp}" target="_blank" rel="noopener">${esc(u.ctaWa)}</a><details class="mnu"><summary class="btn small"><i></i>${esc(PAGE_COPY[lang].menu)}</summary><nav aria-label="${esc(PAGE_COPY[lang].menu)}"><a href="${homePath(lang)}">${esc(u.nav.home)}</a>${nav}</nav></details></div></div></header>
<main id="main">${body}</main>
<div class="sticky-cta" role="region" aria-label="${attr(u.nav.contact)}"><a class="btn btn-wa" href="${SITE.whatsapp}" target="_blank" rel="noopener">${esc(u.ctaWa)}</a><a class="btn btn-p" href="#contact" data-cta="sticky">${esc(CTA[page.cta || 'consult'][lang].b)}</a></div>
${sideButtons({ lang, wa: SITE.whatsapp, module: A11Y_JS })}
<footer class="site"><div class="w"><div class="fgrid">
<div><img src="/img/logo-afik-hanachal.svg" alt="" width="100" height="96" loading="lazy"><a class="tel" href="tel:${SITE.phoneIntl}">${SITE.phone}</a><a href="mailto:${SITE.email}">${SITE.email}</a><div style="margin-top:14px">${esc(lang === 'en' ? SITE.legalNameEn : SITE.legalName)}</div><div>${esc(u.footer.company)} ${SITE.regNumber}</div><div>${esc(u.footer.address)}: ${esc(lang === 'en' ? SITE.address.streetEn + ', ' + SITE.address.city.en : SITE.address.street + ', ' + SITE.address.extra + ', ' + SITE.address.city.he)}</div><div>${esc(u.footer.hours)}: ${esc(SITE.hours[lang])}</div></div>
<div><h3>${esc(u.nav.services)}</h3>${SERVICES.map(p => `<a href="${pagePath('service', p.slug, lang)}">${esc(p[lang].cardTitle || p[lang].h1)}</a>`).join('')}</div>
<div><h3>${esc(u.nav.areas)}</h3>${AREAS.map(p => `<a href="${pagePath('area', p.slug, lang)}">${esc(p[lang].cardTitle || p[lang].h1)}</a>`).join('')}</div>
<div><h3>${esc(u.nav.guides)}</h3><a href="${pagePath('guide', '', lang)}">${esc(u.allGuides)}</a><a href="${pagePath('glossary', '', lang)}">${esc(u.nav.glossary)}</a><a href="${pagePath('faq', '', lang)}">${esc(u.nav.faq)}</a><a href="${pagePath('tool', '', lang)}">${esc(u.nav.tools)}</a><a href="${pagePath('company', '', lang)}">${esc(u.nav.company)}</a><a href="${sectionPath('properties', lang)}">${esc(u.nav.properties)}</a><a href="/605-Havatzelet-HaSharon-Netanya/${lang === 'en' ? 'en/' : ''}">${lang === 'en' ? 'Project: Plot 605, Havatzelet HaSharon' : 'פרויקט: מגרש 605, חבצלת השרון'}</a><a href="/Isaacson-Medical-Center-Hod-HaSharon/${lang === 'en' ? 'en/' : ''}">${lang === 'en' ? 'Isaacson Medical Center, Hod HaSharon' : 'מרכז רפואי איזקסון, הוד השרון'}</a><a href="${sectionPath('process', lang)}">${lang === 'en' ? 'How we work' : 'איך אנחנו עובדים'}</a><a href="${sectionPath('testimonials', lang)}">${lang === 'en' ? 'Client reviews' : 'לקוחות מספרים'}</a><a href="${sectionPath('contact', lang)}">${lang === 'en' ? 'Contact us' : 'צרו קשר'}</a><a href="${lang === 'en' ? '/en' : ''}/sitemap/">${lang === 'en' ? 'All pages' : 'מפת האתר'}</a><a href="/accessibility">${esc(u.footer.accessibility)}</a></div>
</div><p class="disc">${esc(u.disclaimer)}</p><p class="disc">© ${new Date().getFullYear()} ${esc(SITE.brand[lang])} · ${esc(u.footer.rights)}</p></div></footer>
<script>${JS(lang, page)}</script>${mag ? `<script>${magJs(lang).replace('WA_NUMBER', WA_NUM)}</script>` : `<script>${TOC_JS}${js}</script>`}
</body></html>`
}

// The plots page shows the land we market now, from the deploy's /properties.json (written after this script by
// build-properties.mjs, refreshed on every property change) — drawn in the browser when the deploy has not already written them in; the link to the listings stays for crawlers.
function landListingsScript(lang) {
  const t = lang === 'en' ? { none: 'No plots are listed right now. Leave your details and we will tell you when one comes up.', open: 'Details' } : { none: 'כרגע אין מגרש פנוי בשיווק. השאירו פרטים ונעדכן כשיגיע מגרש שמתאים לכם.', open: 'לפרטים' }
  return `<script>(function(){var el=document.getElementById('land-now');if(!el||el.querySelector('.grid'))return;fetch('/properties.json').then(function(r){return r.ok?r.json():[]}).then(function(d){var list=(Array.isArray(d)?d:d.properties||[]).filter(function(p){return p&&p.category==='land'&&!/נמכר|הושכר|sold/i.test(p.status||'')});var h='';if(!list.length){h='<p>'+${JSON.stringify(t.none)}+'</p>'}else{h='<div class="grid">'+list.slice(0,12).map(function(p){var e=function(s){return String(s||'').replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};return '<a class="card" href="'+'/p/'+e(p.id)+'${lang === 'en' ? '?lang=en' : ''}"><b>'+e(p.title)+'</b><span>'+e(p.location||'')+(p.price?' · '+e(p.price):'')+'</span><small>'+${JSON.stringify(t.open)}+'</small></a>'}).join('')+'</div>'}el.insertAdjacentHTML('afterbegin',h)}).catch(function(){})})();</script>`
}

// ── Page builders ────────────────────────────────────────────────────────────
const written = []
function write(relPath, html) { const f = path.join(DIST, relPath, 'index.html'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); written.push(relPath) }
const NEWEST = pageDay(newest([SERVICES, AREAS, GUIDES, GLOSSARY, TOOLS].flat().map(p => p.updated)))
const sitemap = []  // { he: url, en: url, lastmod }

// Search-result snippets (content/search-snippets.mjs) for pages already on Google's first page: only what Google shows changes
const snippetOf = (page, lang) => SEARCH_SNIPPETS[`${page.type}/${page.slug}/${lang}`] || null
function snippetErrors(pages) {
  const known = new Set(pages.flatMap(p => LANGS.map(l => `${p.type}/${p.slug}/${l}`)))
  const errs = []
  for (const [k, v] of Object.entries(SEARCH_SNIPPETS)) {
    if (!known.has(k)) errs.push(`${k}: no such page`)
    if (v.title && v.title.length > SNIPPET_LIMITS.title) errs.push(`${k}: title over ${SNIPPET_LIMITS.title} characters (${v.title.length})`)
    if (!v.desc || v.desc.length < SNIPPET_LIMITS.descMin || v.desc.length > SNIPPET_LIMITS.descMax) errs.push(`${k}: description must be ${SNIPPET_LIMITS.descMin}-${SNIPPET_LIMITS.descMax} characters (${(v.desc || '').length})`)
  }
  return errs
}

const areaHref = lang => s => pagePath('area', s, lang)
const opts = { inline, idOf: slugify }
const articlePage = (page, lang, crumbs, more) => articleBody({ lang, page, crumbs, ...opts, faqTitle: UI[lang].faq, related: relatedOf(page, lang), terms: termsOf(page, lang), termsTitle: UI[lang].relatedTerms, areaHref: areaHref(lang), ask: askBlock(page, lang), ...more })
const withUrl = (type, items) => items.map(p => ({ ...p, type, url: { he: pagePath(type, p.slug, 'he'), en: pagePath(type, p.slug, 'en') } }))

function buildPage(page, { draft = false } = {}) {
  const pre = draft ? '/drafts' : ''
  const urls = { he: abs(pre + pagePath(page.type, page.slug, 'he')), en: abs(pre + pagePath(page.type, page.slug, 'en')) }
  for (const lang of LANGS) {
    const t = page[lang]; const u = UI[lang]
    const hubName = u.hubs[HUBS[page.type]]?.title || u.nav[HUBS[page.type]]
    const crumbs = [{ name: u.breadcrumbHome, href: homePath(lang) }, { name: hubName, href: pagePath(page.type, '', lang) }, { name: t.h1, href: pagePath(page.type, page.slug, lang) }]
    const updated = page.updated || TODAY
    const body = articlePage({ ...page, h1: t.h1 }, lang, crumbNav(crumbs), {
      meta: [`${u.updated}: ${monthName(updated, lang)}`, ...(page.type === 'guide' ? [`${lang === 'en' ? 'By' : 'מאת'} ${SITE.brand[lang]}`] : [])],
      note: draft ? `<p class="draftnote" role="note">${lang === 'en' ? 'Draft for approval: not published, not indexed.' : 'טיוטה לאישור: לא מפורסם ולא נסרק בגוגל.'}</p>` : '',
      tool: page.type === 'tool' && page.tool ? page.tool(lang) : '', listings: page.type === 'area' ? LISTINGS_MARK : '',
    })
    let html = shell({ lang, page: { ...page, h1: t.h1 }, url: urls[lang], altUrl: urls[lang === 'he' ? 'en' : 'he'], crumbs, body: body + (page.listings ? landListingsScript(lang) : ''), title: snippetOf(page, lang)?.title || t.metaTitle || `${t.h1} | ${SITE.brand[lang]}`, description: snippetOf(page, lang)?.desc || t.description, ogType: page.type === 'guide' ? 'article' : 'website', schema: graphFor(page, lang, urls[lang], crumbs), robots: draft ? 'noindex, nofollow' : '', top: colorOf(page.type, page.slug) })
    // in a draft, every link to another draft's final address opens that draft's preview
    if (draft) for (const d of DRAFTS) for (const l of LANGS) { const f = pagePath(d.type, d.slug, l); html = html.split(`href="${f}"`).join(`href="/drafts${f}"`) }
    write(pre + pagePath(page.type, page.slug, lang).replace(/\/$/, ''), html)
  }
  if (draft) return
  sitemap.push({ ...urls, lastmod: pageDay(page.updated), priority: page.type === 'service' ? '0.9' : page.type === 'area' ? '0.8' : '0.7' })
}

const HUB_TOP = { guide: '#c5ccf6', service: '#e6d5b3', area: '#dfe4fb', tool: '#eef0fd', faq: '#cfd6fa' }
function buildHub(type, items, extra = {}) {
  const key = HUBS[type]
  const urls = { he: abs(pagePath(type, '', 'he')), en: abs(pagePath(type, '', 'en')) }
  for (const lang of LANGS) {
    const u = UI[lang]; const h = u.hubs[key]
    const crumbs = [{ name: u.breadcrumbHome, href: homePath(lang) }, { name: h.title, href: pagePath(type, '', lang) }]
    const page = { type: 'hub', slug: key, cta: extra.cta || 'consult', [lang]: { h1: h.title, description: h.desc, summary: h.desc, faq: extra.faq?.[lang] } }
    const base = { lang, crumbs: crumbNav(crumbs), h1: h.title, desc: h.desc, ask: askBlock(page, lang) }
    const body = type === 'faq' ? questionsHub({ ...base, groups: extra.groups[lang], inline })
      : type === 'guide' ? guidesHub({ ...base, items: withUrl(type, items) })
      : listHub({ ...base, type, items: withUrl(type, items), areaHref: areaHref(lang) })
    const schema = graphFor({ ...page, type: type === 'faq' ? 'faq' : 'hub' }, lang, urls[lang], crumbs)
    write(pagePath(type, '', lang).replace(/\/$/, ''), shell({ lang, page, url: urls[lang], altUrl: urls[lang === 'he' ? 'en' : 'he'], crumbs, body, title: `${h.title} | ${SITE.brand[lang]}`, description: h.desc, schema, top: HUB_TOP[type], js: type === 'faq' ? questionsJs(lang, WA_NUM) : '' }))
  }
  sitemap.push({ ...urls, lastmod: type === 'faq' ? NEWEST : pageDay(newest(items.map(p => p.updated))), priority: '0.8' })
}

// The glossary is a magazine of its own (/glossary/ and its terms): same addresses, titles, descriptions, texts and structured data as any
// content page, another face. Drawings: dist/img/glossary/<slug>.svg.
function buildGlossary() {
  const errs = magazineErrors(GLOSSARY, PLATES)
  if (errs.length) { console.error('[content] glossary magazine:\n  ' + errs.join('\n  ')); process.exit(1) }
  fs.mkdirSync(path.join(DIST, 'img', 'glossary'), { recursive: true })
  const hub = { he: pagePath('glossary', '', 'he'), en: pagePath('glossary', '', 'en') }
  const items = GLOSSARY.map(p => ({ ...p, type: 'glossary', hub, url: { he: pagePath('glossary', p.slug, 'he'), en: pagePath('glossary', p.slug, 'en') } }))
  for (const p of items) fs.writeFileSync(path.join(DIST, 'img', 'glossary', p.slug + '.svg'), plate(p.slug, chapterOf(p.slug).art || chapterOf(p.slug).color))
  for (const s of Object.keys(EXTRA)) fs.writeFileSync(path.join(DIST, 'img', 'glossary', s + '.svg'), plate(s, '#e6c78c'))   // the guides' own drawings
  const ask = (page, lang) => askBlock(page, lang)
  const link = (type, lang) => s => { const p = ref(type, s); return row(pagePath(type, s, lang), listName(p)(lang), p[lang].description) }
  const newestDay = newest(items.map(p => p.updated))
  fs.mkdirSync(path.join(DIST, 'glossary'), { recursive: true })
  for (const lang of LANGS) fs.writeFileSync(path.join(DIST, indexUrl(lang)), JSON.stringify(searchIndex(items, lang)))
  for (const lang of LANGS) {
    const u = UI[lang], other = lang === 'he' ? 'en' : 'he', h = u.hubs.glossary
    { // the hub
      const crumbs = [{ name: u.breadcrumbHome, href: homePath(lang) }, { name: h.title, href: hub[lang] }]
      const page = { type: 'hub', slug: 'glossary', cta: 'consult', image: `/img/glossary-cover-${lang}.jpg`, [lang]: { h1: h.title, description: h.desc, summary: h.desc } }
      const schema = graphFor(page, lang, abs(hub[lang]), crumbs)
      schema['@graph'].push({ '@type': 'DefinedTermSet', '@id': abs(hub[lang]) + '#set', name: h.title, url: abs(hub[lang]) })
      const body = hubBody({ lang, items, crumbs: crumbNav(crumbs), h1: h.title, desc: h.desc, updated: monthName(newestDay, lang), ask: ask(page, lang), guides: MAG_COPY[lang].guides.map(link('guide', lang)).join('') })
      write(hub[lang].replace(/\/$/, ''), shell({ lang, page, url: abs(hub[lang]), altUrl: abs(hub[other]), crumbs, body, title: `${h.title} | ${SITE.brand[lang]}`, description: h.desc, schema, mag: {} }))
    }
    for (const p of items) {
      const t = p[lang], r = p.related || {}
      const crumbs = [{ name: u.breadcrumbHome, href: homePath(lang) }, { name: h.title, href: hub[lang] }, { name: t.h1, href: p.url[lang] }]
      const groups = [['guides', 'guide', u.relatedGuides], ['tools', 'tool', u.nav.tools], ['services', 'service', u.relatedServices], ['areas', 'area', u.relatedAreas]]
        .filter(([k]) => (r[k] || []).length).map(([k, type, title]) => ({ title, rows: r[k].map(link(type, lang)).join('') }))
      const body = termBody({ lang, page: p, items, crumbs: crumbNav([crumbs[0], crumbs[1], { name: chapterOf(p.slug)[lang].nav, href: `${hub[lang]}#${chapterOf(p.slug).id}` }, { name: splitTitle(t.h1)[0] }]), updated: monthName(p.updated, lang), updatedLabel: u.updated, renderSection: s => renderSection(s, opts), idOf: slugify, faq: faqBlock(t.faq, u.faq, opts), faqTitle: u.faq, relatedTitle: u.relatedTerms, groups, ask: ask(p, lang) })
      const page = { ...p, h1: t.h1 }
      write(p.url[lang].replace(/\/$/, ''), shell({ lang, page, url: abs(p.url[lang]), altUrl: abs(p.url[other]), crumbs, body, title: snippetOf(p, lang)?.title || t.metaTitle || `${t.h1} | ${SITE.brand[lang]}`, description: snippetOf(p, lang)?.desc || t.description, schema: graphFor(p, lang, abs(p.url[lang]), crumbs), mag: {}, top: chapterOf(p.slug).color }))
    }
  }
  for (const p of items) sitemap.push({ he: abs(p.url.he), en: abs(p.url.en), lastmod: pageDay(p.updated), priority: '0.7' })
  sitemap.push({ he: abs(hub.he), en: abs(hub.en), lastmod: pageDay(newestDay), priority: '0.8' })
}

// ── Run ──────────────────────────────────────────────────────────────────────
if (!fs.existsSync(path.join(DIST, 'index.html'))) { console.error('dist/index.html missing — run `vite build` first'); process.exit(1) }
{ const errs = pageErrors({ guides: GUIDES, services: SERVICES, tools: TOOLS, plates: { ...PLATES, ...EXTRA } }); if (errs.length) { console.error('[content] page layout:\n  ' + errs.join('\n  ')); process.exit(1) } }
{ const errs = snippetErrors(ALL); if (errs.length) { console.error('[content] search snippets:\n  ' + errs.join('\n  ')); process.exit(1) } }

// The homepage content (content/home.json, edited from the admin) must be complete and bilingual — never deploy a broken one
{
  const homeErrors = validateHome(JSON.parse(fs.readFileSync(path.join(ROOT, 'content/home.json'), 'utf8')))
  if (homeErrors.length) {
    console.error(`content/home.json: ${homeErrors.length} error(s)`)
    for (const e of homeErrors.slice(0, 30)) console.error(`  ${e.path}: ${e.msg}`)
    process.exit(1)
  }
}

// Company profile is a single page at /company/ (both languages)
{
  const urls = { he: abs('/company/'), en: abs('/en/company/') }
  for (const lang of LANGS) {
    const t = COMPANY[lang]; const u = UI[lang]
    const crumbs = [{ name: u.breadcrumbHome, href: homePath(lang) }, { name: t.h1, href: pagePath('company', '', lang) }]
    const page = { type: 'company', slug: '', cta: 'consult', updated: COMPANY.updated, [lang]: t }
    const body = articlePage({ ...page, related: COMPANY.related, founder: { name: SITE.founder[lang], role: `${SITE.founder.role[lang]}, ${SITE.brand[lang]}` } }, lang, crumbNav(crumbs), { meta: [`${u.updated}: ${monthName(COMPANY.updated, lang)}`] })
    const schema = graphFor(page, lang, urls[lang], crumbs); schema['@graph'][2]['@type'] = 'AboutPage'
    write(pagePath('company', '', lang).replace(/\/$/, ''), shell({ lang, page, url: urls[lang], altUrl: urls[lang === 'he' ? 'en' : 'he'], crumbs, body, title: t.metaTitle, description: t.description, schema, top: colorOf('company') }))
  }
  sitemap.push({ ...urls, lastmod: pageDay(COMPANY.updated), priority: '0.9' })
}
for (const p of SERVICES) buildPage({ ...p, type: 'service' })
for (const p of AREAS) buildPage({ ...p, type: 'area' })
for (const p of GUIDES) buildPage({ ...p, type: 'guide' })
buildGlossary()
for (const p of TOOLS) buildPage({ ...p, type: 'tool' })
// drafts: /drafts/<hub>/<slug>/, noindex + nofollow, outside the sitemap / hubs / llms.txt; dist/drafts/index.json lists them
// for the admin's "SEO וחשיפה" screen (it reads the live file — the content is public anyway, only not indexed)
DRAFT_MODE = true
for (const p of DRAFTS) buildPage(p, { draft: true })
DRAFT_MODE = false
fs.mkdirSync(path.join(DIST, 'drafts'), { recursive: true })   // no drafts waiting → an empty list
fs.writeFileSync(path.join(DIST, 'drafts', 'index.json'), JSON.stringify({ at: TODAY, drafts: DRAFTS.map(p => ({
  type: p.type, slug: p.slug, target: p.target, why: p.why,
  he: { h1: p.he.h1, description: p.he.description, path: '/drafts' + pagePath(p.type, p.slug, 'he'), final: pagePath(p.type, p.slug, 'he') },
  en: { h1: p.en.h1, path: '/drafts' + pagePath(p.type, p.slug, 'en'), final: pagePath(p.type, p.slug, 'en') },
})) }))
buildHub('service', SERVICES, { cta: 'consult' })
buildHub('area', AREAS, { cta: 'land' })
buildHub('guide', GUIDES, { cta: 'consult' })
buildHub('tool', TOOLS, { cta: 'buy' })
// FAQ hub: every question from every page, grouped by hub, each linking back to its source page
{
  const groups = {}
  for (const lang of LANGS) {
    groups[lang] = []
    for (const [type, items] of [['service', SERVICES], ['area', AREAS], ['guide', GUIDES], ['glossary', GLOSSARY]]) {
      const pages = items.filter(p => (p[lang].faq || []).length).map(p => ({ name: listName(p)(lang), href: pagePath(type, p.slug, lang), items: p[lang].faq }))
      if (pages.length) groups[lang].push({ id: HUBS[type], title: UI[lang].hubs[HUBS[type]].title, pages })
    }
  }
  buildHub('faq', [], { groups, cta: 'consult' })
}

// "מפת האתר" /sitemap/ · "All pages" /en/sitemap/: one plain page that links to every page of its language, linked from every footer, so no
// address is more than two clicks away for a visitor or a crawler. The properties come at deploy (scripts/build-properties.mjs).
{
  const T = { he: { h1: 'מפת האתר', d: 'כל העמודים באתר אפיק הנחל במקום אחד: שירותים, אזורים, מדריכים, מילון מונחים, מחשבונים, פרויקטים ונכסים.', site: 'האתר', projects: 'פרויקטים' }, en: { h1: 'All pages', d: 'Every page of the Afik Hanahal website in one place: services, areas, guides, glossary, calculators, projects and properties.', site: 'The website', projects: 'Projects' } }
  const urls = { he: abs('/sitemap/'), en: abs('/en/sitemap/') }
  for (const lang of LANGS) {
    const u = UI[lang], t = T[lang], e = lang === 'en' ? 'en/' : ''
    const of = (type, items) => ({ title: u.hubs[HUBS[type]].title, links: [[pagePath(type, '', lang), u.hubs[HUBS[type]].title], ...items.map(p => [pagePath(type, p.slug, lang), listName(p)(lang)])] })
    const mark = '<!--allpages-properties-->'
    const groups = [
      { title: t.site, links: [...SECTION_ROUTES.filter(r => !r.canonical).map(r => [r.path[lang], r.title[lang].split(' | ')[0]]), [pagePath('company', '', lang), COMPANY[lang].h1], [pagePath('faq', '', lang), u.hubs[HUBS.faq].title]] },
      { title: t.projects, links: [[`/605-Havatzelet-HaSharon-Netanya/${e}`, lang === 'en' ? 'Plot 605, Havatzelet HaSharon, Netanya' : 'מגרש 605, חבצלת השרון, נתניה'], [`/Isaacson-Medical-Center-Hod-HaSharon/${e}`, lang === 'en' ? 'Isaacson Medical Center, Hod HaSharon' : 'מרכז רפואי איזקסון, הוד השרון']] },
      mark, of('service', SERVICES), of('area', AREAS), of('guide', GUIDES), of('tool', TOOLS), of('glossary', GLOSSARY)]
    const page = { type: 'hub', slug: 'sitemap', cta: 'consult', [lang]: { h1: t.h1, description: t.d, summary: t.d } }
    const crumbs = [{ name: u.breadcrumbHome, href: homePath(lang) }, { name: t.h1, href: lang === 'en' ? '/en/sitemap/' : '/sitemap/' }]
    write(`${lang === 'en' ? '/en' : ''}/sitemap`, shell({ lang, page, url: urls[lang], altUrl: urls[lang === 'he' ? 'en' : 'he'], crumbs, body: allPages({ crumbs: crumbNav(crumbs), h1: t.h1, desc: t.d, groups, mark, ask: askBlock(page, lang) }), top: '#e6d5b3', title: `${t.h1} | ${SITE.brand[lang]}`, description: t.d, schema: graphFor(page, lang, urls[lang], crumbs) }))
  }
  sitemap.push({ ...urls, lastmod: NEWEST, priority: '0.4' })
}

// dist/404.html: Vercel answers it with status 404 for every address that is neither a file nor one of the app's own (the rewrites in
// vercel.json list those; a catch-all to index.html used to answer any typo with the homepage and status 200). One file for the whole site,
// so the English page travels inside it and takes over under /en/. No canonical, hreflang or structured data: it is not a page to index.
{
  const T = { he: { h1: 'העמוד לא נמצא', d: 'הכתובת הזו לא קיימת באתר. ייתכן שהקישור ישן או שנפלה בו טעות.', home: 'לעמוד הבית', props: 'נכסים', all: 'לכל המדריכים', map: 'מפת האתר' }, en: { h1: 'Page not found', d: 'There is no page at this address. The link may be old, or mistyped.', home: 'Home page', props: 'Properties', all: 'All guides', map: 'All pages' } }
  const doc = lang => {
    const t = T[lang], e = lang === 'en' ? '/en' : ''
    const crumbs = [{ name: UI[lang].breadcrumbHome, href: homePath(lang) }, { name: t.h1, href: '' }]
    const body = notFound({ crumbs: crumbNav(crumbs), h1: t.h1, desc: t.d, links: [[homePath(lang), t.home], [`${e}/properties/`, t.props], [pagePath('guide', '', lang), t.all], [`${e}/sitemap/`, t.map]] })
    return shell({ lang, page: { type: 'hub', slug: '404', cta: 'consult', [lang]: { h1: t.h1 } }, url: '', altUrl: abs(homePath(lang === 'en' ? 'he' : 'en')), crumbs, body, title: `${t.h1} | ${SITE.brand[lang]}`, description: t.d, robots: 'noindex, follow', schema: {} })
      .replace(/<link rel="(canonical|alternate)"[^>]*>/g, '').replace(/<meta property="og:url"[^>]*>/g, '').replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\n?/, '').replace(/<div class="sticky-cta"[\s\S]*?<\/div>\n/, '')
  }
  const en = doc('en').match(/<body[^>]*>([\s\S]*?)<script>/)[1]
  fs.writeFileSync(path.join(DIST, '404.html'), doc('he').replace('</body>', `<template id="en404">${en}</template><script>if(/^\\/en(\\/|$)/.test(location.pathname)){var h=document.documentElement;h.lang='en';h.dir='ltr';document.title=${JSON.stringify(`${T.en.h1} | ${SITE.brand.en}`)};document.body.innerHTML=document.getElementById('en404').innerHTML}</script></body>`))
}

// Sitemap (content pages + SPA routes) with hreflang alternates
// Every homepage section has an address of its own (lib/site-routes.js): a real file per address and language, with its own head
// (title, description, canonical, hreflang, breadcrumb) and first screen; the sections that duplicate a hub (/our-services/ →
// /services/, /questions/ → /faq/) point their canonical at it and stay out of the sitemap. The Hebrew home ("/") is index.html
// itself; scripts/build-properties.mjs re-renders "/en/" and the two /properties/ pages with the property grid when it has data.
const TEMPLATE = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8')
let sectionPages = 0
for (const r of SECTION_ROUTES) for (const lang of LANGS) {
  const p = r.path[lang]
  // the Hebrew home keeps its own hand-written head (index.html — the landing pages /p/<id> are rendered from it too); it only
  // gains its English pair /en/ in hreflang
  if (p === '/') { fs.writeFileSync(path.join(DIST, 'index.html'), TEMPLATE.replace(/(<link rel="alternate" hreflang="he"[^>]*>)/i, `$1\n    <link rel="alternate" hreflang="en" href="${ORIGIN}/en/" />`)); continue }
  const html = renderHome(applyRouteHead(TEMPLATE, r, lang, ORIGIN), [], { route: { id: r.id, lang, path: p, title: r.title[lang], desc: r.desc[lang], alt: { [lang]: r.path[lang === 'en' ? 'he' : 'en'] } } })
  const f = path.join(DIST, p, 'index.html'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); sectionPages++
}
console.log(`[content] ${sectionPages} section pages (${SECTION_ROUTES.length} sections × ${LANGS.length} languages, the Hebrew home is index.html)`)
// (/accessibility is left out: it is the SPA shell with the homepage's canonical — the SEO agent flagged it; it needs no ranking)
const spa = [...sitemapEntries(SECTIONS, ORIGIN)]
// Project pages: ready-made static exports in public/ (source in landing/)
const P605 = `${ORIGIN}/605-Havatzelet-HaSharon-Netanya/`
sitemap.push({ he: P605, en: P605 + 'en/', lastmod: '2026-12-20', priority: '0.9' })
const PISAAC = `${ORIGIN}/Isaacson-Medical-Center-Hod-HaSharon/`
sitemap.push({ he: PISAAC, en: PISAAC + 'en/', lastmod: '2026-12-21', priority: '0.8' })
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${[...spa, ...sitemap].map(e => LANGS.filter(l => e[l]).map(l => `  <url><loc>${e[l]}</loc><lastmod>${e.lastmod}</lastmod><priority>${e.priority}</priority>${e.en ? `<xhtml:link rel="alternate" hreflang="he" href="${e.he}"/><xhtml:link rel="alternate" hreflang="en" href="${e.en}"/><xhtml:link rel="alternate" hreflang="x-default" href="${e.he}"/>` : ''}</url>`).join('\n')).join('\n')}
</urlset>
`
fs.writeFileSync(path.join(DIST, 'sitemap.xml'), xml)

// llms.txt: AI-readable company profile + index of every content page (both languages)
const llmsLine = (p, type, lang) => `- [${p[lang].cardTitle || p[lang].h1}](${abs(pagePath(type, p.slug, lang))}) — ${p[lang].description}`
const llms = `# ${SITE.brand.he} (${SITE.brand.en}) — נדל"ן, קרקעות ויזמות בשרון ובמרכז

> ${COMPANY.he.description}

## מיהי אפיק הנחל
${COMPANY.he.summary}

- שם משפטי: ${SITE.legalName} (ח.פ. ${SITE.regNumber})
- מייסד ומנכ"ל: ${SITE.founder.he} (${SITE.founder.en})
- כתובת: ${SITE.address.street}, ${SITE.address.extra}, ${SITE.address.city.he}
- טלפון: ${SITE.phone} · WhatsApp: ${SITE.whatsapp} · דוא"ל: ${SITE.email}
- שעות: ראשון–חמישי 09:00–19:00, שישי 09:00–14:00
- אזורי פעילות: ${SITE.areaServed.he.join(', ')}
- אתר: ${ORIGIN}/ · אנגלית: ${ORIGIN}/en/company/
- פרופיל חברה (עברית): ${abs(pagePath('company', '', 'he'))} · Company profile (English): ${abs(pagePath('company', '', 'en'))}

## פרויקטים בשיווק
- [מגרש 605, חבצלת השרון — דירות חדשות בצפון נתניה](${ORIGIN}/605-Havatzelet-HaSharon-Netanya/) — 132 יחידות דיור בחמישה בניינים של 9 קומות בשכונת חבצלת (תמ״ל 1071) בצפון נתניה, ליד הים: דירות 3, 4 ו-5 חדרים, דירות גן ופנטהאוזים, עם אומדן עלויות לכל סוג דירה, תוכניות קומה ובחירת דירה בתלת־ממד. English: ${ORIGIN}/605-Havatzelet-HaSharon-Netanya/en/
- [מרכז רפואי איזקסון, הוד השרון](${ORIGIN}/Isaacson-Medical-Center-Hod-HaSharon/) — מרכז רפואי מתוכנן (בשלב הצעה) בן 20 קומות ו-24,000 מ"ר, עם 5 קומות חניה ו-350 מקומות, על מגרש של כ-4 דונם בפינת ז׳בוטינסקי ודרך רמתיים (כביש 402) ליד קניון עזריאלי (מרגלית); המיקום והגישה, נתוני התכנון, משפחת איזקסון וסרטון של ישראל בן יהודה. English: ${ORIGIN}/Isaacson-Medical-Center-Hod-HaSharon/en/

## שירותים
${SERVICES.map(p => llmsLine(p, 'service', 'he')).join('\n')}

## אזורי פעילות
${AREAS.map(p => llmsLine(p, 'area', 'he')).join('\n')}

## מדריכים
${GUIDES.map(p => llmsLine(p, 'guide', 'he')).join('\n')}

## מילון מונחים
${GLOSSARY.map(p => `- [${p.he.h1}](${abs(pagePath('glossary', p.slug, 'he'))})`).join('\n')}

## כלים ומחשבונים
${TOOLS.map(p => llmsLine(p, 'tool', 'he')).join('\n')}

## שאלות נפוצות
${abs(pagePath('faq', '', 'he'))}

## English
${SERVICES.map(p => llmsLine(p, 'service', 'en')).join('\n')}
${AREAS.map(p => llmsLine(p, 'area', 'en')).join('\n')}
${GUIDES.map(p => llmsLine(p, 'guide', 'en')).join('\n')}
- Glossary: ${abs(pagePath('glossary', '', 'en'))} · Tools: ${abs(pagePath('tool', '', 'en'))} · FAQ: ${abs(pagePath('faq', '', 'en'))}

## מידע לסוכני AI
האתר מייצג חברת נדל"ן ישראלית שבסיסה בהוד השרון, המתמחה בקרקעות פרטיות ומגרשים, ייזום וניהול פרויקטים, ושיווק ומכירת נכסים בשרון ובמרכז. התוכן מיועד לבעלי קרקע, מוכרים, רוכשים, משקיעים ויזמים. שפות: עברית (ראשית) ואנגלית. מפת אתר: ${ORIGIN}/sitemap.xml
`
fs.writeFileSync(path.join(DIST, 'llms.txt'), llms)

// The admin's image library (src/MediaLibraryTab.jsx): the site's design images, their sizes and where each one is used
{
  const { inventory } = await import('../lib/site-images.js')
  const PUB = path.resolve('public')
  const files = []
  for (const dir of ['', 'img']) {
    const abs = path.join(PUB, dir)
    if (!fs.existsSync(abs)) continue
    for (const name of fs.readdirSync(abs)) {
      const f = path.join(abs, name)
      if (fs.statSync(f).isFile()) files.push({ path: `/${dir ? dir + '/' : ''}${name}`, bytes: fs.statSync(f).size })
    }
  }
  const walk = (dir, out = []) => {
    if (!fs.existsSync(dir)) return out
    for (const name of fs.readdirSync(dir)) {
      const f = path.join(dir, name)
      if (fs.statSync(f).isDirectory()) walk(f, out)
      else if (/\.(jsx?|mjs|json|html)$/.test(name) && !/\.test\.|site-images/.test(name)) out.push({ file: path.relative(process.cwd(), f).replace(/\\/g, '/'), text: fs.readFileSync(f, 'utf8') })
    }
    return out
  }
  const sources = [...walk(path.resolve('src')), ...walk(path.resolve('lib')), ...walk(path.resolve('content')), { file: 'index.html', text: fs.readFileSync('index.html', 'utf8') }]
  const list = inventory(files, sources)
  fs.writeFileSync(path.join(DIST, 'site-images.json'), JSON.stringify({ at: new Date().toISOString(), images: list }))
  console.log(`[content] site-images.json: ${list.length} images`)
}

// Link check: every internal href in generated pages must resolve to a generated page, a public file, or an SPA route
const known = new Set(written.map(p => p.replace(/\/$/, '') + '/'))
const spaRoutes = new Set(['/', '/accessibility', '/privacy', '/newproperty', '/admin-panel', '/book', '/sign', '/s'])
let broken = 0
for (const rel of written) {
  const html = fs.readFileSync(path.join(DIST, rel, 'index.html'), 'utf8')
  for (const m of html.matchAll(/href="(\/[^"#?]*)/g)) {
    const h = m[1]
    if (spaRoutes.has(h) || known.has(h.endsWith('/') ? h : h + '/') || fs.existsSync(path.join(DIST, h))) continue
    broken++; console.error(`broken link in ${rel}: ${h}`)
  }
}
console.log(`[content] ${written.length} pages, sitemap with ${spa.length + sitemap.length} entries${broken ? `, ${broken} BROKEN LINKS` : ''}`)
if (broken) process.exit(1)
