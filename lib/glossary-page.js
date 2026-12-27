// The glossary as a magazine: the hub (/glossary/) and the 32 term pages. HTML, CSS and a small script, all written at build time
// by scripts/build-content.mjs, which hands in the shared pieces (lead form, FAQ, links). The drawings come from
// lib/glossary-art.js, the words from content/glossary.mjs (the terms) and content/glossary-magazine.mjs (chapters, lines, comparisons).
import { CHAPTERS, TERMS, COMPARE, COPY, SHORT, LISTING_KIND, chapterOf } from '../content/glossary-magazine.mjs'
import { cover, tone } from './glossary-art.js'

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
/** Hebrew typography for running text: an abbreviation's quote sits before its last letter (תב"ע → תב״ע; כ"פנטהאוז" is a quotation and stays), and a spaced hyphen or a long dash → an en dash. Titles, meta and JSON-LD stay as typed. */
export const typo = html => html.replace(/([א-ת])(?:&quot;|")(?=[א-ת](?![א-ת]))/g, '$1״').replace(/ [-—] /g, ' – ')
/** "טאבו (לשכת רישום המקרקעין)" → ["טאבו", "לשכת רישום המקרקעין"] */
export function splitTitle(h1) { const m = String(h1).match(/^(.+?)\s*\((.+)\)$/); return m ? [m[1], m[2]] : [String(h1), ''] }
const shortName = (p, lang) => SHORT[lang][p.slug] || splitTitle(p[lang].h1)[0]
export const plateUrl = slug => `/img/glossary/${slug}.svg`
export const indexUrl = lang => `/glossary/index-${lang}.json`
export const listingsMark = kind => `<!--glossary-listings:${kind}-->`

export const ARROW = '<svg class="ar" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M4 10h12M11 5l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>'
const LENS = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13M15.4 15.4 20.5 20.5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>'
export const ground = c => `--c:${c};--c2:${tone(c, 0.62)};--c3:${tone(c, 0.82)}`

function entry(p, lang, { h = 'h3', big = false } = {}) {
  const [a, b] = splitTitle(p[lang].h1)
  return `<li class="en${big ? ' big' : ''}"><a href="${p.url[lang]}"><span class="pl"><img src="${plateUrl(p.slug)}" alt="" width="480" height="360" loading="lazy" decoding="async"></span><span class="tx"><${h}><span>${esc(a)}</span></${h}>${b ? `<small>${esc(b)}</small>` : ''}<span class="one">${esc(TERMS[p.slug][lang].one)}</span></span></a></li>`
}

function compareBlock(id, T, lang) {
  const c = COMPARE[id], t = c[lang]
  return `<div class="cmp"><div class="cmp-h"><h3>${esc(t.title)}</h3><p>${esc(t.p)}</p></div><div class="cmp-g">${c.slugs.map((s, i) => `<section class="cmp-c"><a class="pl" href="${T[s].url[lang]}" tabindex="-1" aria-hidden="true"><img src="${plateUrl(s)}" alt="" width="480" height="360" loading="lazy" decoding="async"></a><h4><a href="${T[s].url[lang]}">${esc(splitTitle(T[s][lang].h1)[0])}</a></h4><dl>${t.rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v[i])}</dd></div>`).join('')}</dl></section>`).join('')}</div></div>`
}

/** alphabetical, the way a dictionary is read: quotes don't count, and the letter is the term's own first letter */
const bare = s => String(s).replace(/["'״׳]/g, '')
export function byLetter(list, lang) {
  const col = new Intl.Collator(lang === 'en' ? 'en' : 'he'), out = new Map()
  for (const p of list.slice().sort((a, b) => col.compare(bare(a[lang].h1), bare(b[lang].h1)))) {
    const l = bare(p[lang].h1)[0].toUpperCase()
    out.set(l, [...(out.get(l) || []), p])
  }
  return [...out]
}

/** what the search box looks through: name, the long name, the plain line and the words people type */
export const searchIndex = (list, lang) => list.map(p => { const [a, b] = splitTitle(p[lang].h1); return { u: p.url[lang], n: typo(a), s: b, o: TERMS[p.slug][lang].one, k: [TERMS[p.slug][lang].find, p[lang === 'he' ? 'en' : 'he'].h1, p.slug.replace(/-/g, ' ')].join(', '), i: p.slug } })

function searchBox(lang, { label, action = '#az', src = '' } = {}) {
  const t = COPY[lang], id = 'q'
  return `<form class="find" role="search" action="${action}"${src ? ` data-src="${src}"` : ''}><label for="${id}">${esc(label || t.search)}</label><div class="fbox"><input id="${id}" type="search" name="q" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" placeholder="${esc(t.searchHint)}" role="combobox" aria-expanded="false" aria-controls="hits" aria-autocomplete="list"><span class="fi">${LENS}</span></div><div class="hits" id="hits" role="listbox" aria-label="${esc(t.search)}" hidden></div><p class="sr" role="status" aria-live="polite"></p></form>`
}

export function hubBody({ lang, items, crumbs, h1, desc, updated, ask, guides }) {
  const t = COPY[lang], T = Object.fromEntries(items.map(p => [p.slug, p])), c = cover()
  const chapter = ch => {
    const x = ch[lang], lead = T[ch.lead]
    const inBlock = ch.compare ? COMPARE[ch.compare].slugs : [ch.lead]
    const rest = ch.slugs.filter(s => !inBlock.includes(s))
    const [la, lb] = splitTitle(lead[lang].h1)
    const top = ch.compare ? compareBlock(ch.compare, T, lang)
      : `<a class="lead1" href="${lead.url[lang]}"><span class="pl"><img src="${plateUrl(ch.lead)}" alt="" width="480" height="360" loading="lazy" decoding="async"></span><span class="tx"><h3>${esc(la)}</h3>${lb ? `<small>${esc(lb)}</small>` : ''}<span class="one">${esc(TERMS[ch.lead][lang].one)}</span><span class="d">${esc(lead[lang].description)}</span><span class="go">${esc(t.full)} ${ARROW}</span></span></a>`
    return `<section class="ch${ch.flip ? ' flip' : ''}" id="${ch.id}" style="${ground(ch.color)}" aria-labelledby="h-${ch.id}"><div class="w"><header class="ch-h"><h2 id="h-${ch.id}">${esc(x.title)}</h2><p>${esc(x.intro)}</p></header>${top}<ul class="ens n${rest.length}">${rest.map(s => entry(T[s], lang)).join('')}</ul></div></section>`
  }
  const q = t.quote, Q = T[q.slug]
  const quote = `<aside class="pq"><div class="w"><blockquote><p>${esc(q.text)}</p><footer>${esc(t.quoteFrom)} <a href="${Q.url[lang]}">${esc(splitTitle(Q[lang].h1)[0])}</a></footer></blockquote></div></aside>`
  const pr = t.p605, base = '/605-Havatzelet-HaSharon-Netanya/', m = base + 'media/dusk-west'
  const project = `<aside class="adv" aria-labelledby="p605-h"><a href="${base}${lang === 'en' ? 'en/' : ''}"><picture><source type="image/avif" media="(max-width:820px)" srcset="${m}-p.avif"><img src="${m}-l.webp" alt="${esc(pr.alt)}" width="1280" height="853" loading="lazy" decoding="async"></picture><span class="adv-t"><h2 id="p605-h">${esc(pr.h)}</h2><span class="p">${esc(pr.p)}</span><span class="go">${esc(pr.a)} ${ARROW}</span></span><span class="cr">${esc(pr.credit)}</span></a></aside>`
  const groups = byLetter(items, lang)
  const az = `<section class="az" id="az" aria-labelledby="az-h"><div class="w"><header><h2 id="az-h">${esc(t.az)}</h2><p>${esc(t.azP)}</p><nav aria-label="${esc(t.letters)}">${groups.map(([l], i) => `<a href="#l${i}">${esc(l)}</a>`).join('')}</nav></header><div class="cols">${groups.map(([l, ps], i) => `<section id="l${i}" aria-label="${esc(l)}"><b class="lt" aria-hidden="true">${esc(l)}</b><dl>${ps.map(p => `<div><dt><a href="${p.url[lang]}">${esc(p[lang].h1)}</a></dt><dd>${esc(p[lang].description)}</dd></div>`).join('')}</dl></section>`).join('')}</div></div></section>`
  const [ch1, ch2, ch3, ch4, ch5, ch6] = CHAPTERS.map(chapter)
  return typo(`<section class="cov hub"><div class="w cov-g"><div class="cov-t">${crumbs}<h1>${esc(h1)}</h1><p class="st">${esc(desc)}</p>${searchBox(lang)}<p class="mt"><span>${esc(t.count(items.length))}</span><span>${esc(t.updated)} ${esc(updated)}</span></p></div>
<div class="tw"><div class="tw-i" style="aspect-ratio:${c.ratio}">${c.svg}<nav aria-label="${esc(t.town)}">${c.spots.map(s => `<a class="sp s-${s.slug}" data-t="${s.slug}" href="${T[s.slug].url[lang]}" style="left:${s.x}%;top:${s.y}%"><span class="sg">${esc(shortName(T[s.slug], lang))}</span><span class="tip">${esc(TERMS[s.slug][lang].one)}</span></a>`).join('')}</nav></div><p class="tw-c">${esc(t.town)}</p></div></div></section>
<nav class="chs" aria-label="${esc(t.chapters)}"><div class="w">${CHAPTERS.map(ch => `<a href="#${ch.id}" style="--c:${ch.color}">${esc(ch[lang].nav)}</a>`).join('')}<a href="#az" style="--c:#e9e6de">${esc(t.az)}</a></div></nav>
${ch1}${ch2}${quote}${ch3}${ch4}${ch5}${project}${ch6}
${listingsMark('hub')}
${az}
<section class="dp"><div class="w"><h2>${esc(t.guidesH)}</h2><ul class="rows">${guides}</ul></div></section>
${ask}`) + `<script type="application/json" id="gix">${JSON.stringify(searchIndex(items, lang)).replace(/</g, '\\u003c')}</script>`
}

const EXAMPLE = /^(דוגמה מהשטח|Example from the field)$/, WHY = /^(למה זה חשוב בעסקה|Why it matters in a deal)$/, SHORTLY = /^(בקצרה|In short)$/
/** tables carry their column names on every cell, so a phone can show each row as a small list */
export const labelled = html => html.replace(/<table><thead><tr>([\s\S]*?)<\/tr><\/thead><tbody>([\s\S]*?)<\/tbody><\/table>/g, (m, head, body) => {
  const hs = [...head.matchAll(/<th>([\s\S]*?)<\/th>/g)].map(x => x[1].replace(/<[^>]+>/g, ''))
  return `<div class="tb c${hs.length}"><table><thead><tr>${head.replace('<th></th>', '<td></td>')}</tr></thead><tbody>${body.replace(/<tr>([\s\S]*?)<\/tr>/g, (r, cells) => { let i = 0; return `<tr>${cells.replace(/<td>/g, () => { const l = hs[i++]; return i === 1 ? '<td>' : `<td data-l="${l}">` })}</tr>` })}</tbody></table></div>`
})

export function termBody({ lang, page, items, crumbs, updated, updatedLabel, renderSection, idOf, faq, faqTitle, relatedTitle, groups, ask }) {
  const t = COPY[lang], x = page[lang], T = Object.fromEntries(items.map(p => [p.slug, p])), ch = chapterOf(page.slug), i = ch.slugs.indexOf(page.slug)
  const [a, b] = splitTitle(x.h1)
  const secs = x.sections.map(s => ({ s, cls: SHORTLY.test(s.h2) ? 'open' : EXAMPLE.test(s.h2) ? 'case' : WHY.test(s.h2) ? 'why' : 'sec' }))
  const toc = [...x.sections.filter(s => s.h2 && !SHORTLY.test(s.h2)).map(s => [idOf(s.h2), s.h2]), ...(faq ? [['faq-h', faqTitle]] : [])]
  const flat = CHAPTERS.flatMap(c => c.slugs), at = flat.indexOf(page.slug), next = T[flat[(at + 1) % flat.length]], prev = T[flat[(at + flat.length - 1) % flat.length]]
  const rel = [...new Set([...(page.related?.glossary || []), ...ch.slugs])].filter(s => s !== page.slug)
  const shown = rel.slice(0, Math.max(3, Math.min(6, (page.related?.glossary || []).length > 3 ? 6 : 3)))
  const kind = LISTING_KIND[page.slug]
  const step = (p, label, cls) => `<a class="${cls}" href="${p.url[lang]}" style="${ground(chapterOf(p.slug).color)}"><span class="pl"><img src="${plateUrl(p.slug)}" alt="" width="480" height="360" loading="lazy" decoding="async"></span><span><small>${esc(label)}</small><b>${esc(splitTitle(p[lang].h1)[0])}</b></span></a>`
  return typo(`<article style="${ground(ch.color)}"><header class="cov term"><div class="w cov-g"><div class="cov-t">${crumbs}<h1 class="${a.length > 18 ? 'long' : ''}">${esc(a)}${b ? ` <small>(${esc(b)})</small>` : ''}</h1><p class="st">${esc(x.summary)}</p><p class="mt"><span>${esc(updatedLabel)}: ${esc(updated)}</span></p></div><div class="cov-p"><img src="${plateUrl(page.slug)}" alt="${esc(a + ': ' + TERMS[page.slug][lang].one)}" width="480" height="360" fetchpriority="high"></div></div></header>
<div class="w rd"><div class="toc"><nav aria-label="${esc(t.toc)}"><b>${esc(t.toc)}</b>${toc.map(([id, n]) => `<a href="#${esc(id)}">${esc(n)}</a>`).join('')}</nav></div>
<div class="col">${toc.length > 3 ? `<details class="tocm"><summary>${esc(t.toc)}</summary><nav aria-label="${esc(t.toc)}">${toc.map(([id, n]) => `<a href="#${esc(id)}">${esc(n)}</a>`).join('')}</nav></details>` : ''}${secs.map(({ s, cls }) => `<section class="${cls}">${labelled(renderSection(s))}</section>`).join('')}${faq}</div></div></article>
${kind ? listingsMark(kind) : ''}
<section class="rel" style="${ground(ch.color)}"><div class="w"><div class="rel-h"><h2>${esc(relatedTitle)}</h2>${searchBox(lang, { label: t.other, action: page.hub[lang] + '#az', src: indexUrl(lang) })}</div><ul class="ens n3">${shown.map(s => entry(T[s], lang)).join('')}</ul></div></section>
${groups.length ? `<section class="dp"><div class="w dp-g">${groups.map(g => `<div><h2>${esc(g.title)}</h2><ul class="rows">${g.rows}</ul></div>`).join('')}</div></section>` : ''}
<nav class="pn" aria-label="${esc(t.next)}">${step(prev, t.prev, 'pv')}${step(next, t.next, 'nx')}</nav>
${ask}`)
}

export const row = (href, title, desc) => `<li><a href="${href}"><b>${esc(title)}</b><span>${esc(desc)}</span>${ARROW}</a></li>`

/** the section of our own properties, put in the marks at deploy (scripts/build-properties.mjs); '' = nothing fits, nothing shown */
export function listingsSection(cards, { lang, title }) {
  if (!cards) return ''
  const t = COPY[lang]
  return typo(`<section class="ls"><div class="w"><header><h2>${esc(title || t.listH)}</h2><p>${esc(t.listP)}</p><a class="go" href="${lang === 'en' ? '/en/properties/' : '/properties/'}">${esc(t.listAll)} ${ARROW}</a></header><div class="lsg">${cards}</div></div></section>`)
}

/* ── behaviour: the search, the town, where the reader stands ─────────────── */
export const MAG_HEAD_JS = "document.documentElement.classList.add('js')"
/** one spelling for the search: no quotes, no dashes, final letters as regular ones (the same function runs in the browser) */
export function norm(s) { return String(s).toLowerCase().replace(/["'״׳`]/g, '').replace(/[-–—(),.:/]+/g, ' ').replace(/ך/g, 'כ').replace(/ם/g, 'מ').replace(/ן/g, 'נ').replace(/ף/g, 'פ').replace(/ץ/g, 'צ').replace(/\s+/g, ' ').trim() }
/** best first: the name itself, the start of the name, a word of it, what people call it, then the line under it; every word typed must be found */
export function find(ix, q) {
  const s = norm(q); if (!s) return []
  const ws = s.split(' ')
  return ix.map(t => {
    const n = norm(t.n), a = norm(t.n + ' ' + (t.s || '')), k = norm(t.k), all = a + ' ' + k + ' ' + norm(t.o)
    if (!ws.every(w => all.includes(w))) return null
    return { t, r: n === s ? 0 : n.startsWith(s) ? 1 : a.includes(s) ? 2 : k.split(' ').join(' ').includes(s) ? 3 : 4 }
  }).filter(Boolean).sort((x, y) => x.r - y.r).map(x => x.t)
}
export const magJs = lang => {
  const t = COPY[lang]
  return `(function(){var R=document.documentElement;
function go(){R.classList.add('in');setTimeout(function(){R.classList.add('done')},1700)}
if(document.fonts&&document.fonts.ready){var g=0,once=function(){if(!g){g=1;requestAnimationFrame(go)}};document.fonts.ready.then(once);setTimeout(once,750)}else go();
var tw=document.querySelector('.tw-i');if(tw){var on=function(e){var a=e.target.closest('.sp');if(!a)return;tw.querySelectorAll('.hit').forEach(function(x){x.classList.remove('hit')});tw.querySelectorAll('.o[data-t="'+a.dataset.t+'"]').forEach(function(x){x.classList.add('hit')});tw.classList.add('on')},off=function(){tw.classList.remove('on')};
if(matchMedia('(hover:hover) and (pointer:fine)').matches){tw.addEventListener('mouseover',on);tw.addEventListener('mouseout',function(e){if(!e.relatedTarget||!e.relatedTarget.closest||!e.relatedTarget.closest('.sp'))off()})}tw.addEventListener('focusin',function(e){if(e.target.matches(':focus-visible'))on(e)});tw.addEventListener('focusout',off)}
function spy(links){if(!links.length||!('IntersectionObserver' in window))return;var m=new Map();links.forEach(function(a){var s=document.getElementById(decodeURIComponent(a.hash.slice(1)));if(s)m.set(s,a)});var cur=null;function set(a){if(a===cur)return;if(cur)cur.removeAttribute('aria-current');cur=a;if(a){a.setAttribute('aria-current','true');var b=a.parentNode;if(b.scrollWidth>b.clientWidth+4){var r=a.getBoundingClientRect(),p=b.getBoundingClientRect();b.scrollBy({left:r.left+r.width/2-p.left-p.width/2,behavior:'auto'})}}}
var tick=0;function read(){tick=0;var y=innerHeight*.34,best=null;m.forEach(function(a,s){if(s.getBoundingClientRect().top<=y)best=a});set(best)}addEventListener('scroll',function(){if(!tick){tick=1;requestAnimationFrame(read)}},{passive:true});read()}
spy([].slice.call(document.querySelectorAll('.chs a')));spy([].slice.call(document.querySelectorAll('.toc a')));
var f=document.querySelector('.find'),d=document.getElementById('gix');if(!f||!d&&!f.dataset.src)return;
var ix=d?JSON.parse(d.textContent):null,asked=0,i=f.querySelector('input'),h=f.querySelector('.hits'),live=f.querySelector('[role=status]'),sel=-1,res=[],tm=0;
${norm.toString()}
${find.toString()}
function el(n,c,x){var e=document.createElement(n);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function close(){h.hidden=true;i.setAttribute('aria-expanded','false');i.removeAttribute('aria-activedescendant');sel=-1}
function mark(n){var a=h.querySelectorAll('a[role=option]');if(!a.length)return;sel=(n+a.length)%a.length;a.forEach(function(x,j){x.setAttribute('aria-selected',j===sel)});i.setAttribute('aria-activedescendant',a[sel].id);a[sel].scrollIntoView({block:'nearest'})}
function load(){if(ix||asked)return;asked=1;fetch(f.dataset.src).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){ix=j;if(document.activeElement===i&&i.value.trim())draw()}).catch(function(){asked=0})}
function draw(){if(!ix)return load();var q=i.value.trim();h.textContent='';h.setAttribute('role','listbox');if(!q){live.textContent='';return close()}res=find(ix,q);
if(!res.length){h.removeAttribute('role');var p=el('p','no',${JSON.stringify(t.none + ' ')}),a=el('a','',${JSON.stringify(t.noneAsk)});a.href='https://wa.me/'+${JSON.stringify('WA_NUMBER')}+'?text='+encodeURIComponent(${JSON.stringify(t.noneText)}+q);a.target='_blank';a.rel='noopener';p.appendChild(a);h.appendChild(p);live.textContent=${JSON.stringify(t.none)}}
else{res.slice(0,8).forEach(function(t,j){var a=el('a');a.href=t.u;a.id='hit'+j;a.setAttribute('role','option');a.setAttribute('aria-selected','false');a.tabIndex=-1;var m=el('img');m.src='/img/glossary/'+t.i+'.svg';m.alt='';m.width=64;m.height=48;a.appendChild(m);var s=el('span');s.appendChild(el('b','',t.n));s.appendChild(el('span','',t.o));a.appendChild(s);h.appendChild(a)});live.textContent=res.length===1?${JSON.stringify(t.results(1))}:${JSON.stringify(t.results('#'))}.replace('#',res.length)}
h.hidden=false;h.scrollTop=0;i.setAttribute('aria-expanded','true');sel=-1;clearTimeout(tm);tm=setTimeout(function(){try{if(window.gtag)gtag('event','glossary_search',{results:res.length})}catch(e){}},1200)}
i.addEventListener('input',draw);i.addEventListener('pointerenter',load);i.addEventListener('focus',function(){load();if(i.value.trim())draw();if(innerWidth<=820)setTimeout(function(){f.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})},60)});
i.addEventListener('keydown',function(e){if(e.key==='ArrowDown'){e.preventDefault();if(h.hidden)draw();mark(sel+1)}else if(e.key==='ArrowUp'){e.preventDefault();mark(sel<0?-1:sel-1)}else if(e.key==='Escape'){if(!h.hidden){e.preventDefault();close()}else i.value=''}});
f.addEventListener('submit',function(e){var a=h.querySelectorAll('a[role=option]');if(ix&&i.value.trim()){e.preventDefault();if(h.hidden){draw();a=h.querySelectorAll('a[role=option]')}if(a.length)a[Math.max(0,sel)].click()}});
document.addEventListener('pointerdown',function(e){if(!f.contains(e.target))close()});f.addEventListener('focusout',function(e){if(e.relatedTarget&&!f.contains(e.relatedTarget))close()});
})();`
}
