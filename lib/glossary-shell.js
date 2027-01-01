// The page around the glossary's own text: header, menu, side buttons, lead form, footer and script. For /glossary/ and its terms only; the
// other content pages have theirs in scripts/build-content.mjs. build-content hands in its addresses and texts (glossaryShell).
import { licenceLine } from './broker.js'
import { ARROW, MAG_HEAD_JS, magJs, labelled } from './glossary-page.js'
import { FACES, PRELOAD, REVEAL_JS, BASE, GLOSSARY } from './glossary-style.js'
import { SIDE_CSS, sideButtons } from './side-buttons.js'

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const attr = esc
// the form's own words, on top of the shared ones (UI.form)
const FORM = {
  he: { about: 'להוסיף פרטים על הנכס', optional: 'לא חובה', pick: 'בחרו', cityEx: 'למשל: הוד השרון', sizeEx: 'למשל: 120 מ"ר', phoneEx: '050-000-0000', nameErr: 'כתבו שם, כדי שנדע אל מי לחזור.', phoneErr: 'מספר הטלפון לא שלם. למשל: 050-000-0000', direct: 'מעדיפים לדבר עכשיו?', sizeShort: 'שטח', emailShort: 'אימייל' },
  en: { about: 'Add details about the property', optional: 'optional', pick: 'Choose', cityEx: 'For example: Hod Hasharon', sizeEx: 'For example: 120 sqm', phoneEx: '050-000-0000', nameErr: 'Please add your name, so we know who to call.', phoneErr: 'This phone number is not complete. For example: 050-000-0000', direct: 'Prefer to talk now?', sizeShort: 'Size', emailShort: 'Email' },
}
const MENU = { he: 'תפריט', en: 'Menu' }
/** "איך מוכרים נכס — המדריך המלא" → ['איך מוכרים נכס', ' — ', 'המדריך המלא']: the name large, the rest under it, nothing lost */
export function titleParts(h1) {
  const m = String(h1).match(/^(.{4,}?)(\s+[—–]\s+|:\s+)(.+)$/)
  return m ? [m[1], m[2], m[3]] : [String(h1), '', '']
}
const cap = s => s.charAt(0).toUpperCase() + s.slice(1)
/** a page's name inside a list: one line, a colon instead of a dash */
export const listName = p => lang => { const t = p[lang], n = t.cardTitle || t.h1, [a, sep, b] = titleParts(n); return b && /[—–]/.test(sep) && !/: /.test(b) ? `${a}: ${b}` : n }

const TERM = /^\*\*(.+?)(?:\*\*\s*(?:[—–:-]\s*|(?=\())|:\*\*\s*)([\s\S]+)$/, BOLD = /^\*\*(.+?)\*\*:?\s+(\S[\s\S]*)$/
/** One section: its heading, paragraphs, lists and table. A list whose lines are "**term** — explanation" becomes two columns; a heading that counts ("שלב 2 — …") shows its number. */
export function renderSection(s, { inline, idOf }) {
  let out = ''
  if (s.h2) {
    const m = s.h2.match(/^(שלב|Step|Stage) (\d+)(\s*[—–:-]\s*)(.+)$/)
    out += m ? `<h2 class="stp" id="${esc(idOf(s.h2))}"><span class="n"><span class="sr">${m[1]} </span>${m[2]}<span class="sr">${esc(m[3])}</span></span><span>${esc(cap(m[4]))}</span></h2>` : `<h2 id="${esc(idOf(s.h2))}">${esc(s.h2)}</h2>`
  }
  if (s.h3) out += `<h3>${esc(s.h3)}</h3>`
  for (const p of s.paras || []) out += `<p>${inline(p)}</p>`
  if (s.bullets) {
    const strict = s.bullets.filter(b => TERM.test(b)).length, t = s.bullets.map(b => b.match(TERM) || b.match(BOLD))
    out += t.length > 1 && t.every(Boolean) && strict / t.length > 0.6 ? `<ul class="defs">${t.map(m => `<li><b>${inline(m[1])}</b><span>${inline(cap(m[2]))}</span></li>`).join('')}</ul>` : `<ul>${s.bullets.map(b => `<li>${inline(b)}</li>`).join('')}</ul>`
  }
  if (s.steps) out += `<ol>${s.steps.map(b => { const m = b.match(TERM); return `<li><span>${m ? `<b>${inline(m[1])}</b>${inline(cap(m[2]))}` : inline(b)}</span></li>` }).join('')}</ol>`
  if (s.table) out += labelled(`<table><thead><tr>${s.table.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${s.table.rows.map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`)
  if (s.html) out += s.html
  for (const sub of s.subs || []) out += renderSection(sub, { inline, idOf })
  return out
}
export function faqBlock(list, title, { inline }) {
  if (!list || !list.length) return ''
  return `<section class="faq" aria-labelledby="faq-h"><h2 id="faq-h">${esc(title)}</h2>${list.map(f => `<details><summary>${esc(f.q)}</summary><div class="a">${inline(f.a)}</div></details>`).join('')}</section>`
}


/** a11y = the address of the accessibility menu's file (Vite entry src/a11y-embed.jsx) */
export function glossaryShell({ SITE, UI, CTA, SERVICES, AREAS, pagePath, homePath, sectionPath, abs, rtl, analytics: ANALYTICS, a11y = '' }) {
const JS = (lang, page) => `
(function(){
  var L=${JSON.stringify({ ...UI[lang].form, ...FORM[lang] })}, PAGE=${JSON.stringify({ type: page.type, slug: page.slug, title: page.h1 || page[lang]?.h1, lang })};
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

// The lead form: what they want, name and phone; everything about the property is optional and folded. One button, and one quiet line for
// whoever would rather call. Posts to /api/contacts (source page_<type>_<intent>), the same fields as always.
function ctaBlock(page, lang) {
  const c = CTA[page.cta || 'consult'][lang], u = UI[lang], F = { ...u.form, ...FORM[lang] }, on = page.cta || 'consult'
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
/** the foot of the page: the form, the person who answers it, and why us */
function askBlock(page, lang) {
  const u = UI[lang], who = SITE.founder[lang]
  return `<div class="ask" id="contact"><div class="ask-g">${ctaBlock(page, lang)}<div class="who"><img src="/img/ceo.webp" alt="${attr(who)}" width="900" height="900" loading="lazy" decoding="async"><p><b>${esc(who)}</b>${esc(SITE.founder.role[lang])}, ${esc(SITE.brand[lang])}</p></div></div></div>
<aside class="tr" aria-labelledby="trust-h"><div class="w"><h2 id="trust-h">${esc(u.trustTitle)}</h2><ul>${u.trustPoints.map(p => `<li>${esc(p)}</li>`).join('')}</ul><a class="go" href="${pagePath('company', '', lang)}">${esc(u.nav.company)} ${ARROW}</a></div></aside>`
}

const WA_NUM = SITE.whatsapp.replace(/\D/g, '')
const crumbNav = crumbs => `<nav class="crumbs" aria-label="breadcrumb">${crumbs.map((c, i) => i < crumbs.length - 1 ? `<a href="${c.href}">${esc(c.name)}</a><span>›</span>` : `<span aria-current="page">${esc(titleParts(c.name)[0])}</span>`).join('')}</nav>`
function shell({ lang, page, url, altUrl, crumbs, body, title, description, ogType = 'website', noindex = false, robots = '', schema, top = '' }) {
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
${PRELOAD}<style>${FACES}html{opacity:0;transition:opacity .15s ease}</style><noscript><style>html{opacity:1}</style></noscript><script>${REVEAL_JS}${MAG_HEAD_JS}</script>
<style>${BASE}${SIDE_CSS}${GLOSSARY}</style>
<script type="application/ld+json">${JSON.stringify(schema)}</script>
${ANALYTICS}
</head>
<body class="mag"${top ? ` style="--top:${top}"` : ''}>
<a class="skip" href="#main">${esc(u.skip)}</a>
<header class="top"><div class="w topbar"><a class="brand" href="${homePath(lang)}"><img src="/img/logo-afik-hanachal.svg" alt="${attr(SITE.brand[lang])}" width="96" height="92"></a><nav class="main" aria-label="${esc(u.nav.services)}">${nav}</nav><div class="topcta"><a class="btn small" href="${altUrl}" hreflang="${otherLang}" lang="${otherLang}" aria-label="${otherLang === 'en' ? 'English' : 'עברית'}">${otherLang === 'en' ? 'EN' : 'עב'}</a><a class="btn btn-wa small" href="${SITE.whatsapp}" target="_blank" rel="noopener">${esc(u.ctaWa)}</a><details class="mnu"><summary class="btn small"><i></i>${esc(MENU[lang])}</summary><nav aria-label="${esc(MENU[lang])}"><a href="${homePath(lang)}">${esc(u.nav.home)}</a>${nav}</nav></details></div></div></header>
<main id="main">${body}</main>
<div class="sticky-cta" role="region" aria-label="${attr(u.nav.contact)}"><a class="btn btn-wa" href="${SITE.whatsapp}" target="_blank" rel="noopener">${esc(u.ctaWa)}</a><a class="btn btn-p" href="#contact" data-cta="sticky">${esc(CTA[page.cta || 'consult'][lang].b)}</a></div>
${sideButtons({ lang, wa: SITE.whatsapp, module: a11y })}
<footer class="site"><div class="w"><div class="fgrid">
<div><img src="/img/logo-afik-hanachal.svg" alt="" width="100" height="96" loading="lazy"><a class="tel" href="tel:${SITE.phoneIntl}">${SITE.phone}</a><a href="mailto:${SITE.email}">${SITE.email}</a><div style="margin-top:14px">${esc(lang === 'en' ? SITE.legalNameEn : SITE.legalName)}</div><div>${esc(u.footer.company)} ${SITE.regNumber}</div><div>${esc(licenceLine(lang))}</div><div>${esc(u.footer.spec)}</div><div>${esc(u.footer.address)}: ${esc(lang === 'en' ? SITE.address.streetEn + ', ' + SITE.address.city.en : SITE.address.street + ', ' + SITE.address.extra + ', ' + SITE.address.city.he)}</div><div>${esc(u.footer.hours)}: ${esc(SITE.hours[lang])}</div></div>
<div><h3>${esc(u.nav.services)}</h3>${SERVICES.map(p => `<a href="${pagePath('service', p.slug, lang)}">${esc(p[lang].cardTitle || p[lang].h1)}</a>`).join('')}</div>
<div><h3>${esc(u.nav.areas)}</h3>${AREAS.map(p => `<a href="${pagePath('area', p.slug, lang)}">${esc(p[lang].cardTitle || p[lang].h1)}</a>`).join('')}</div>
<div><h3>${esc(u.nav.guides)}</h3><a href="${pagePath('guide', '', lang)}">${esc(u.allGuides)}</a><a href="${pagePath('glossary', '', lang)}">${esc(u.nav.glossary)}</a><a href="${pagePath('faq', '', lang)}">${esc(u.nav.faq)}</a><a href="${pagePath('tool', '', lang)}">${esc(u.nav.tools)}</a><a href="${pagePath('company', '', lang)}">${esc(u.nav.company)}</a><a href="${sectionPath('properties', lang)}">${esc(u.nav.properties)}</a><a href="/605-Havatzelet-HaSharon-Netanya/${lang === 'en' ? 'en/' : ''}">${lang === 'en' ? 'Project: Plot 605, Havatzelet HaSharon' : 'פרויקט: מגרש 605, חבצלת השרון'}</a><a href="/Isaacson-Medical-Center-Hod-HaSharon/${lang === 'en' ? 'en/' : ''}">${lang === 'en' ? 'Isaacson Medical Center, Hod HaSharon' : 'מרכז רפואי איזקסון, הוד השרון'}</a><a href="${sectionPath('process', lang)}">${lang === 'en' ? 'How we work' : 'איך אנחנו עובדים'}</a><a href="${sectionPath('testimonials', lang)}">${lang === 'en' ? 'Client reviews' : 'לקוחות מספרים'}</a><a href="${sectionPath('contact', lang)}">${lang === 'en' ? 'Contact us' : 'צרו קשר'}</a><a href="${lang === 'en' ? '/en' : ''}/sitemap/">${lang === 'en' ? 'All pages' : 'מפת האתר'}</a><a href="/accessibility">${esc(u.footer.accessibility)}</a></div>
</div><p class="disc">${esc(u.disclaimer)}</p><p class="disc">© ${new Date().getFullYear()} ${esc(SITE.brand[lang])} · ${esc(u.footer.rights)}</p></div></footer>
<script>${JS(lang, page)}</script><script>${magJs(lang).replace('WA_NUMBER', WA_NUM)}</script>
</body></html>`
}

  return { shell, askBlock, crumbNav }
}
