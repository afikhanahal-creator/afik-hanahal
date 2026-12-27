// The bodies of the content pages outside the glossary: articles (guides, services, areas, calculators, the company), the hubs, the
// questions, every page. Built by scripts/build-content.mjs, which hands in the shared pieces (crumbs, lead form). Texts come from
// content/*.mjs; what opens a page and how the guides are grouped from content/site-pages.mjs; the look from lib/page-style.js.
import { GUIDE_GROUPS, ART, TOWN_PHOTO, COPY, groupOf } from '../content/site-pages.mjs'
import { areaMap, TOWNS } from './area-map.js'
import { typo, ARROW, ground, row, plateUrl, labelled } from './glossary-page.js'

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
export const pagePlate = plateUrl
/** "איך מוכרים נכס — המדריך המלא" → ['איך מוכרים נכס', ' — ', 'המדריך המלא']: the name large, the rest under it, nothing lost */
export function titleParts(h1) {
  const m = String(h1).match(/^(.{4,}?)(\s+[—–]\s+|:\s+)(.+)$/)
  return m ? [m[1], m[2], m[3]] : [String(h1), '', '']
}
const cap = s => s.charAt(0).toUpperCase() + s.slice(1)
export function heading(h1) {
  const [a, sep, b] = titleParts(h1), cls = a.length > 34 ? 'l' : a.length > 17 ? 'm' : ''
  return `<h1${cls ? ` class="${cls}"` : ''}>${esc(a)}${b ? `<span class="sr">${esc(sep)}</span><small>${esc(cap(b))}</small>` : ''}</h1>`
}
/** a page's name inside a list: one line, a colon instead of a dash */
export const listName = p => lang => { const t = p[lang], n = t.cardTitle || t.h1, [a, sep, b] = titleParts(n); return b && /[—–]/.test(sep) && !/: /.test(b) ? `${a}: ${b}` : n }

/* ── running text ───────────────────────────────────────────────────────────── */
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

/* ── pictures ───────────────────────────────────────────────────────────────── */
const mapOf = (id, lang, href, title = '') => areaMap(id, { lang, href, copy: COPY[lang], title })
const plateImg = (slug, { eager = false, alt = '' } = {}) => `<img src="${pagePlate(slug)}" alt="${esc(alt)}" width="480" height="360" ${eager ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'}>`
const noLinks = () => ''
/** the picture of a page inside a list (a link of its own already surrounds it) */
const thumb = (type, slug, lang) => { const a = ART[type][slug]; return a.map ? `<span class="pl mp" aria-hidden="true">${mapOf(a.map, lang, noLinks)}</span>` : `<span class="pl">${plateImg(a.plate)}</span>` }

/* ── an article ─────────────────────────────────────────────────────────────── */
const TYPE_COLOR = { service: '#e6d5b3', area: '#dfe4fb', tool: '#c5ccf6', company: '#dfc598' }
export const colorOf = (type, slug) => (type === 'guide' && groupOf(slug)?.color) || TYPE_COLOR[type] || '#c5ccf6'

export function articleBody({ lang, page, crumbs, meta, note = '', inline, idOf, faqTitle, related, terms, termsTitle, tool = '', listings = '', areaHref, ask }) {
  const t = page[lang], c = COPY[lang], art = page.type === 'area' ? { map: page.slug } : page.type === 'company' ? { founder: 1 } : ART[page.type][page.slug] || { plate: 'tabu' }
  const opts = { inline, idOf }
  const picture = art.map ? mapOf(art.map, lang, areaHref, c.map) : art.founder ? `<figure><img src="/img/ceo.webp" alt="${esc(page.founder.name)}" width="900" height="900" fetchpriority="high"><figcaption><b>${esc(page.founder.name)}</b>${esc(page.founder.role)}</figcaption></figure>` : plateImg(art.plate, { eager: true })
  const photo = page.type === 'area' && TOWN_PHOTO[page.slug]
  const secs = t.sections || []
  const toc = [...secs.filter(s => s.h2).map(s => [idOf(s.h2), s.h2.replace(/^(?:שלב|Step|Stage) (\d+)\s*[—–:-]\s*/, '$1. ')]), ...(t.faq?.length ? [['faq-h', faqTitle]] : [])]
  const links = toc.map(([id, n]) => `<a href="#${esc(id)}">${esc(n)}</a>`).join('')
  const n = terms.length
  return `${typo(`<article style="${ground(colorOf(page.type, page.slug))}"><header class="cov${art.map ? ' am' : art.founder ? ' co' : ''}"><div class="w cov-g"><div class="cov-t">${crumbs}${note}${heading(t.h1)}<p class="st">${inline(t.summary)}</p><p class="mt">${meta.map(x => `<span>${esc(x)}</span>`).join('')}</p></div><div class="cov-p">${picture}</div></div></header>
<div class="w rd"><div class="toc"><nav aria-label="${esc(c.inThis)}"><b>${esc(c.inThis)}</b>${links}</nav></div>
<div class="col">${toc.length > 3 ? `<details class="tocm"><summary>${esc(c.inThis)}</summary><nav aria-label="${esc(c.inThis)}">${links}</nav></details>` : ''}`)}${tool}${typo(`${photo ? `<figure class="shot"><img src="${photo[0]}" alt="${esc(c.view(TOWNS[page.slug][lang]))}" width="${photo[1]}" height="${photo[2]}" loading="lazy" decoding="async"></figure>` : ''}${secs.map(s => `<section>${renderSection(s, opts)}</section>`).join('\n')}
${faqBlock(t.faq, faqTitle, opts)}</div></div></article>`)}
${listings}
${typo(`${n ? `<section class="rel" style="${ground(colorOf(page.type, page.slug))}"><div class="w"><h2>${esc(termsTitle)}</h2><ul class="ens ${n === 4 ? 'q4' : `n${Math.min(n, n > 5 ? 3 : n)}`}">${terms.map(x => `<li class="en"><a href="${x.href}"><span class="pl"><img src="${plateUrl(x.slug)}" alt="" width="480" height="360" loading="lazy" decoding="async"></span><span class="tx"><h3><span>${esc(x.name)}</span></h3>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}<span class="one">${esc(x.one)}</span></span></a></li>`).join('')}</ul></div></section>` : ''}
${related.length ? `<section class="dp"><div class="w dp-g">${related.map(g => `<div><h2>${esc(g.title)}</h2><ul class="rows">${g.items.map(i => row(i.href, i.name, i.desc)).join('')}</ul></div>`).join('')}</div></section>` : ''}
${ask}`)}`
}

/* ── hubs ───────────────────────────────────────────────────────────────────── */
const cover = ({ color, crumbs, h1, desc, side = '', cls = '', more = '' }) => `<header class="cov ${cls}" style="${ground(color)}"><div class="w cov-g"><div class="cov-t">${crumbs}${heading(h1)}<p class="st">${esc(desc)}</p>${more}</div><div class="cov-p">${side}</div></div></header>`

export function guidesHub({ lang, items, crumbs, h1, desc, ask }) {
  const c = COPY[lang], by = Object.fromEntries(items.map(p => [p.slug, p]))
  const contents = `<ul class="cts">${GUIDE_GROUPS.map(g => `<li><a href="#${g.id}"><span><b>${esc(g[lang].title)}</b><span>${esc(c.guides(g.slugs.length))}</span></span>${ART.guide[g.lead].map ? `<span class="pl">${plateImg('vatmal')}</span>` : thumb('guide', g.lead, lang)}</a></li>`).join('')}</ul>`
  const group = g => {
    const lead = by[g.lead], a = ART.guide[g.lead], rest = g.slugs.filter(s => s !== g.lead), [n1, , n2] = titleParts(lead[lang].h1), n = rest.length
    return `<section class="gg" id="${g.id}" style="${ground(g.color)}" aria-labelledby="h-${g.id}"><div class="w"><header class="gg-h"><h2 id="h-${g.id}">${esc(g[lang].title)}</h2><p>${esc(g[lang].p)}</p></header>
<a class="lead1${a.map ? ' mp' : ''}" href="${lead.url[lang]}">${thumb('guide', g.lead, lang)}<span class="tx"><h3>${esc(n1)}</h3>${n2 ? `<small>${esc(cap(n2))}</small>` : ''}<span class="d">${esc(lead[lang].description)}</span><span class="go">${esc(c.fullPage)} ${ARROW}</span></span></a>
<ul class="ens ${n === 4 ? 'q4' : n % 3 === 1 && n > 4 ? 'n10' : n === 5 ? 'n5' : 'n3'}">${rest.map(s => { const [x, , y] = titleParts(by[s][lang].h1); return `<li class="en"><a href="${by[s].url[lang]}">${thumb('guide', s, lang)}<span class="tx"><h3><span>${esc(x)}</span></h3>${y ? `<span class="one">${esc(cap(y))}</span>` : ''}</span></a></li>` }).join('')}</ul></div></section>`
  }
  return typo(`<article>${cover({ color: '#c5ccf6', crumbs, h1, desc, cls: 'ct', side: contents })}${GUIDE_GROUPS.map(group).join('\n')}</article>${ask}`)
}

export function listHub({ lang, type, items, crumbs, h1, desc, ask, areaHref }) {
  const c = COPY[lang], color = colorOf(type)
  if (type === 'tool') return typo(`<article>${cover({ color: '#eef0fd', crumbs, h1, desc, cls: 'bare' })}<section class="lst" style="padding-top:56px"><div class="w tls">${items.map(p => `<a href="${p.url[lang]}"><span class="pl">${plateImg(ART.tool[p.slug].plate)}</span><h2>${esc(titleParts(p[lang].h1)[0])}</h2><p>${esc(p[lang].description)}</p><span class="go">${esc(c.openTool)} ${ARROW}</span></a>`).join('')}</div></section></article>${ask}`)
  const pic = p => (type === 'area' ? '' : `<span class="pl">${plateImg(ART.service[p.slug].plate)}</span>`)
  const side = type === 'area' ? mapOf('hub', lang, areaHref, c.map) : plateImg('boutique-project', { eager: true })
  return typo(`<article>${cover({ color, crumbs, h1, desc, cls: type === 'area' ? 'am hubmap' : '', side })}<section class="lst"><div class="w"><ul class="svc${type === 'area' ? ' np' : ''}" style="${ground(type === 'area' ? '#dfe4fb' : '#f3ead9')}">${items.map(p => `<li><a href="${p.url[lang]}">${pic(p)}<h2>${esc(p[lang].cardTitle || p[lang].h1)}</h2><p>${esc(p[lang].description)}</p>${ARROW}</a></li>`).join('')}</ul></div></section></article>${ask}`)
}

/** every question of the site: by subject, under the page it comes from, with a filter */
export function questionsHub({ lang, groups, crumbs, h1, desc, inline, ask }) {
  const c = COPY[lang], total = groups.reduce((n, g) => n + g.pages.reduce((m, p) => m + p.items.length, 0), 0)
  const more = `<div class="qf" hidden><label for="qf">${esc(c.find)}</label><input id="qf" type="search" autocomplete="off" enterkeyhint="search" placeholder="${esc(c.findHint)}"><p role="status" aria-live="polite">${esc(c.qa(total))}</p></div>`
  return typo(`<article>${cover({ color: '#cfd6fa', crumbs, h1, desc, more, side: plateImg('memorandum-of-understanding', { eager: true }) })}
<nav class="chs" aria-label="${esc(h1)}"><div class="w">${groups.map(g => `<a href="#${g.id}">${esc(g.title)}</a>`).join('')}</div></nav>
<div class="w qs">${groups.map(g => `<section class="qg" id="${g.id}"><h2>${esc(g.title)}</h2>${g.pages.map(p => `<div class="qp"><h3><a href="${p.href}">${esc(p.name)}</a><a class="go" href="${p.href}" aria-label="${esc(`${c.fullPage}: ${p.name}`)}">${esc(c.fullPage)} ${ARROW}</a></h3><div class="faq">${p.items.map(f => `<details><summary>${esc(f.q)}</summary><div class="a">${inline(f.a)}</div></details>`).join('')}</div></div>`).join('')}</section>`).join('')}</div></article>${ask}`)
}
export const questionsJs = (lang, wa) => {
  const c = COPY[lang]
  return `(function(){var box=document.querySelector('.qf'),i=document.getElementById('qf');if(!i)return;box.hidden=false;var st=box.querySelector('p'),all=st.textContent,D=[].slice.call(document.querySelectorAll('.qs details')),P=[].slice.call(document.querySelectorAll('.qp')),G=[].slice.call(document.querySelectorAll('.qg'));
function n(s){return s.toLowerCase().replace(/["'״׳]/g,'').replace(/[-–—(),.:?/]+/g,' ').replace(/ך/g,'כ').replace(/ם/g,'מ').replace(/ן/g,'נ').replace(/ף/g,'פ').replace(/ץ/g,'צ')}
var T=D.map(function(d){return n(d.textContent)+' '+n(d.closest('.qp').querySelector('h3').textContent)});
function run(){var q=n(i.value).trim(),w=q?q.split(/\\s+/):[],k=0;D.forEach(function(d,j){var ok=w.every(function(x){return T[j].indexOf(x)>-1});d.hidden=!ok;if(ok)k++;if(!q)d.open=false});
P.concat(G).forEach(function(p){p.hidden=!p.querySelector('details:not([hidden])')});
if(!q){st.textContent=all;return}if(k){st.textContent=k===1?${JSON.stringify(c.found(1))}:${JSON.stringify(c.found('#'))}.replace('#',k)}else{st.textContent=${JSON.stringify(c.none + ' ')};var a=document.createElement('a');a.href='https://wa.me/${wa}?text='+encodeURIComponent(${JSON.stringify(c.noneText)}+i.value);a.target='_blank';a.rel='noopener';a.textContent=${JSON.stringify(c.noneAsk)};st.appendChild(a)}}
i.addEventListener('input',run);i.addEventListener('keydown',function(e){if(e.key==='Escape'){i.value='';run()}if(e.key==='Enter'){e.preventDefault();var f=document.querySelector('.qs details:not([hidden]) summary');if(f)f.focus()}});
var L=[].slice.call(document.querySelectorAll('.chs a')),t=0,cur=null;function spy(){t=0;var b=null;L.forEach(function(a){var s=document.getElementById(a.hash.slice(1));if(s&&!s.hidden&&s.getBoundingClientRect().top<=innerHeight*.34)b=a});if(b===cur)return;if(cur)cur.removeAttribute('aria-current');cur=b;if(b)b.setAttribute('aria-current','true')}
addEventListener('scroll',function(){if(!t){t=1;requestAnimationFrame(spy)}},{passive:true})})();`
}

export function allPages({ crumbs, h1, desc, groups, mark, ask }) {
  return typo(`<article>${cover({ color: '#e6d5b3', crumbs, h1, desc, cls: 'pg', side: plateImg('gush-helka', { eager: true }) })}<div class="w apl">${groups.map(g => (g === mark ? mark : `<section><h2>${esc(g.title)}</h2><ul class="allpages">${g.links.map(([href, name]) => `<li><a href="${href}">${esc(name)}</a></li>`).join('')}</ul></section>`)).join('\n')}</div></article>${ask}`)
}
export const notFound = ({ crumbs, h1, desc, links }) => typo(`<article>${cover({ color: '#c5ccf6', crumbs, h1, desc, more: `<div class="lnk">${links.map(([href, name], i) => `<a class="btn${i ? '' : ' btn-p'}" href="${href}">${esc(name)}</a>`).join('')}</div>`, side: plateImg('musha', { eager: true }) })}</article>`)
