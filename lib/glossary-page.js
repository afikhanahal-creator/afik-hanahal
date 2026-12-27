// The glossary as a magazine: the hub (/glossary/) and the 32 term pages. HTML, CSS and a small script, all written at build time
// by scripts/build-content.mjs, which hands in the shared pieces (lead form, FAQ, links). The drawings come from
// lib/glossary-art.js, the words from content/glossary.mjs (the terms) and content/glossary-magazine.mjs (chapters, lines, comparisons).
import { CHAPTERS, TERMS, COMPARE, COPY, SHORT, LISTING_KIND, chapterOf } from '../content/glossary-magazine.mjs'
import { cover, tone } from './glossary-art.js'

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
/** Hebrew typography for running text: an abbreviation's quote sits before its last letter (תב"ע → תב״ע; כ"פנטהאוז" is a quotation and stays), and a spaced hyphen → an en dash. Titles, meta and JSON-LD stay as typed. */
export const typo = html => html.replace(/([א-ת])(?:&quot;|")(?=[א-ת](?![א-ת]))/g, '$1״').replace(/ - /g, ' – ')
/** "טאבו (לשכת רישום המקרקעין)" → ["טאבו", "לשכת רישום המקרקעין"] */
export function splitTitle(h1) { const m = String(h1).match(/^(.+?)\s*\((.+)\)$/); return m ? [m[1], m[2]] : [String(h1), ''] }
const shortName = (p, lang) => SHORT[lang][p.slug] || splitTitle(p[lang].h1)[0]
export const plateUrl = slug => `/img/glossary/${slug}.svg`
export const indexUrl = lang => `/glossary/index-${lang}.json`
export const listingsMark = kind => `<!--glossary-listings:${kind}-->`

const ARROW = '<svg class="ar" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M4 10h12M11 5l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>'
const LENS = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13M15.4 15.4 20.5 20.5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>'
const ground = c => `--c:${c};--c2:${tone(c, 0.62)};--c3:${tone(c, 0.82)}`

function entry(p, lang, { h = 'h3', big = false } = {}) {
  const [a, b] = splitTitle(p[lang].h1)
  return `<li class="en${big ? ' big' : ''}"><a href="${p.url[lang]}"><span class="pl"><img src="${plateUrl(p.slug)}" alt="" width="480" height="360" loading="lazy" decoding="async"></span><span class="tx"><${h}>${esc(a)}</${h}>${b ? `<small>${esc(b)}</small>` : ''}<span class="one">${esc(TERMS[p.slug][lang].one)}</span></span></a></li>`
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
const labelled = html => html.replace(/<table><thead><tr>([\s\S]*?)<\/tr><\/thead><tbody>([\s\S]*?)<\/tbody><\/table>/g, (m, head, body) => {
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

/* ── styles ────────────────────────────────────────────────────────────────── */
export const MAG_FACES = `@font-face{font-family:'Noto Serif Hebrew';font-style:normal;font-weight:100 900;font-display:swap;src:url(/fonts/noto-serif-hebrew-latin.woff2) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}@font-face{font-family:'Noto Serif Hebrew';font-style:normal;font-weight:100 900;font-display:swap;src:url(/fonts/noto-serif-hebrew-hebrew.woff2) format('woff2');unicode-range:U+0307-0308,U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F}`
export const MAG_PRELOAD = '<link rel="preload" href="/fonts/noto-serif-hebrew-hebrew.woff2" as="font" type="font/woff2" crossorigin>'
export const MAG_CSS = `
.mag{--bg:#fff;--bg2:#fff;--card:#fff;--cream:#1c2050;--muted:#50546f;--dim:#666a86;--purple:#3f4eb0;--line:rgba(28,32,80,.18);--ink:#1c2050;--serif:'Noto Serif Hebrew','Frank Ruhl Libre',Georgia,serif;--out:cubic-bezier(.23,1,.32,1);--cover:#c5ccf6;background:#fff;color:var(--ink);line-height:1.6}
.mag article p,.mag article ul,.mag article ol{color:inherit}.mag a{color:inherit}.mag a:hover{color:inherit}.mag main{padding:0}.mag ::selection{background:#3f4eb0;color:#fff}.ask ::selection{background:#c5ccf6;color:#1c2050}.mag input,.mag textarea{caret-color:#3f4eb0}.ask input,.ask textarea{caret-color:#c5ccf6}html{scrollbar-color:#8b95dc #fff;-webkit-tap-highlight-color:transparent}.mag .w{max-width:1320px;margin:0 auto;padding:0 40px}
.mag :focus-visible{outline:3px solid #3f4eb0;outline-offset:3px;border-radius:2px}.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);margin:0}
.mag h1,.mag h2,.mag h3,.mag h4{font-family:var(--serif);color:var(--ink);text-wrap:balance}
.mag .ar{flex:none;transition:transform .2s var(--out)}[dir=rtl] .mag .ar{transform:scaleX(-1)}
.mag header.top{position:relative;background:var(--top,var(--cover));backdrop-filter:none;border:0}.mag header.top .wrap{max-width:1320px;padding:18px 40px 6px;height:auto}.mag .brand img{width:auto;height:92px;border-radius:0}
.mag .brand,.mag nav.main a{color:var(--ink)}.mag nav.main a:hover,.mag nav.main a[aria-current]{background:none;color:var(--ink);text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:7px}
.mag .topcta .btn-o{border-color:var(--ink);color:var(--ink)}.mag .btn{border-radius:4px;transition:transform .16s var(--out),background-color .16s ease}.mag .btn:hover{transform:none}.mag .btn:active{transform:scale(.97)}
.mag .btn-wa{background:#3f4eb0;color:#fff}.mag .btn-wa:hover{color:#fff;background:#2f3a8f}
.mag .crumbs{color:var(--ink);margin:0 0 26px;opacity:.85}.mag .crumbs a{color:inherit}
.mag .mt{display:flex;gap:18px;flex-wrap:wrap;font-size:14px;margin:22px 0 0;color:var(--ink);opacity:.8;font-variant-numeric:tabular-nums}
.mag .go{display:inline-flex;align-items:center;gap:8px;font-weight:600;font-size:16px;text-decoration:none;border-bottom:1.5px solid var(--ink);padding-bottom:2px}
.pl{display:block;overflow:hidden}.pl img{display:block;width:100%;height:auto;transition:transform .5s var(--out)}
/* cover */
.cov{background:var(--cover);overflow-x:clip}.cov.hub{position:relative;z-index:41}.cov-g{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:24px;align-items:center}
.cov.hub .cov-g{min-height:min(800px,calc(100svh - 118px));padding-block:20px 44px}
.cov h1{font-weight:300;font-size:clamp(54px,6.7vw,96px);line-height:.98;letter-spacing:-.025em;margin:0 0 22px}
.cov .st{font-size:clamp(18px,1.5vw,21px);line-height:1.55;margin:0;max-width:34em;color:var(--ink)}
.find{scroll-margin-top:14px;position:relative;margin-top:30px;max-width:500px}.find label{display:block;font-weight:600;font-size:15px;margin-bottom:8px}
.fbox{position:relative}.mag .find input{width:100%;height:62px;border:2px solid var(--ink);border-radius:4px;background:#fff;color:var(--ink);font:400 18px Rubik,Arial,sans-serif;padding-inline:20px 56px;-webkit-appearance:none;appearance:none}
.mag .find input{text-overflow:ellipsis}.find input::placeholder{color:#5f6382;opacity:1}.mag .find input:focus{outline:3px solid #3f4eb0;outline-offset:2px}.find input::-webkit-search-cancel-button{display:none}
.fi{position:absolute;inset-inline-end:18px;top:20px;pointer-events:none}
.hits{position:absolute;inset-inline:0;top:calc(100% + 6px);background:#fff;border:2px solid var(--ink);border-radius:4px;z-index:20;max-height:min(430px,56vh);overflow:auto;overscroll-behavior:contain;text-align:start}
.hits a{display:grid;grid-template-columns:64px minmax(0,1fr);gap:14px;align-items:center;padding:8px 14px;text-decoration:none;border-bottom:1px solid var(--line)}.hits a:last-child{border:0}.hits a[aria-selected=true]{background:#e9ebfb}
.hits img{width:64px;height:48px;object-fit:contain}.hits b{display:block;font-size:17px;line-height:1.3}.hits span span{display:block;font-size:14px;color:var(--muted);line-height:1.4}.hits .no{padding:18px 18px 20px;margin:0}.hits .no a{display:inline;padding:0;border:0;font-weight:600;text-decoration:underline;text-underline-offset:4px}
.tw{position:relative;margin-inline-end:-40px}.tw-i{position:relative}.town{display:block;width:100%;height:100%;overflow:visible}.town .o{transition:opacity .2s ease}.tw-i.on .o{opacity:.22}.tw-i.on .o.hit{opacity:1}
.tw-c{margin:6px 0 0;text-align:center;font-size:14px;opacity:.8}
.sp{position:absolute;transform:translate(-50%,-100%);padding-bottom:16px;text-decoration:none;z-index:2;display:block}.sp::after{content:'';position:absolute;bottom:0;left:calc(50% - 1px);width:2px;height:16px;background:var(--ink)}
.sg{display:block;background:#fff;border:1.5px solid var(--ink);border-radius:3px;padding:5px 11px;font-size:14px;font-weight:600;line-height:1.35;white-space:nowrap;transition:background-color .15s ease,color .15s ease,transform .16s var(--out)}.sp:active .sg{transform:scale(.97)}
.tip{position:absolute;top:calc(100% - 10px);left:50%;width:224px;margin-left:-112px;background:var(--ink);color:#fff;font-size:14px;line-height:1.45;padding:10px 14px;border-radius:3px;opacity:0;transform:scale(.97);transform-origin:50% 0;pointer-events:none;transition:opacity .14s ease,transform .16s var(--out)}
.sp:focus-visible{z-index:5}.sp:focus-visible .sg{background:var(--ink);color:#fff}.sp:focus-visible .tip{opacity:1;transform:none}
@media(hover:hover) and (pointer:fine){.sp:hover{z-index:5}.sp:hover .sg{background:var(--ink);color:#fff}.sp:hover .tip{opacity:1;transform:none}.mag a:hover .ar{transform:translateX(5px)}[dir=rtl] .mag a:hover .ar{transform:scaleX(-1) translateX(5px)}.en a:hover .pl img,.lead1:hover .pl img,.cmp-c:hover .pl img,.pn a:hover .pl img{transform:translateY(-5px)}.en a:hover h3,.lead1:hover h3,.az dt a:hover,.rows a:hover b,.cmp h4 a:hover{text-decoration:underline;text-decoration-thickness:1.5px;text-underline-offset:6px}.adv a:hover img{transform:scale(1.02)}}
.js .town .o{opacity:0}.js.go .town .o{animation:rise .52s var(--out) both;animation-delay:calc(var(--i)*7ms)}.js .sp{opacity:0}.js.go .sp{animation:fade .3s ease .95s both}.js.done .town .o{animation:none;opacity:1}.js.done .tw-i.on .o{opacity:.22}.js.done .tw-i.on .o.hit{opacity:1}
@keyframes rise{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}@keyframes fade{from{opacity:0}to{opacity:1}}
/* chapters bar */
.chs{position:sticky;top:0;z-index:40;background:#fff;border-block:1.5px solid var(--ink)}.chs .w{display:flex;overflow-x:auto;scrollbar-width:none;gap:0}.chs .w::-webkit-scrollbar{display:none}
.chs a{flex:1 0 auto;text-align:center;padding:15px 18px 13px;font-size:15px;font-weight:500;text-decoration:none;white-space:nowrap;box-shadow:inset 0 0 0 0 var(--c);transition:background-color .15s ease}.chs a+a{border-inline-start:1px solid var(--line)}.chs a[aria-current]{background:var(--c)}
@media(hover:hover) and (pointer:fine){.chs a:hover{background:color-mix(in srgb,var(--c) 45%,#fff)}}
/* chapters */
.ch{padding:84px 0 42px;scroll-margin-top:52px}.ch-h{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,5fr);gap:32px;align-items:end;margin-bottom:38px}.ch-h h2{font-weight:300;font-size:clamp(42px,5.4vw,80px);line-height:1.02;letter-spacing:-.02em;margin:0}.ch-h p{margin:0 0 8px;font-size:19px;line-height:1.55;max-width:32em}
.lead1{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,5fr);text-decoration:none;background:var(--c)}.lead1 .pl{background:var(--c);padding:34px 28px}.lead1 .tx{padding:44px 44px 44px 40px;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:12px}[dir=ltr] .lead1 .tx{padding:44px 40px 44px 44px}
.ch.flip .lead1 .pl{order:2}.lead1 h3{font-weight:400;font-size:clamp(34px,3.6vw,54px);line-height:1.08;margin:0}.lead1 small{font-size:16px;margin-top:-6px}.lead1 .one{font-size:21px;line-height:1.45;font-weight:500}.lead1 .d{font-size:16.5px;line-height:1.65}.lead1 .go{margin-top:10px}
.ens{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0 36px}.ch .ens{margin-top:44px}.ens.n2,.ens.n4{grid-template-columns:repeat(2,minmax(0,1fr))}.ens.n1{grid-template-columns:minmax(0,1fr)}.ens.n5{grid-template-columns:repeat(6,minmax(0,1fr))}.n5 .en{grid-column:span 2}.n5 .en:nth-child(n+4){grid-column:span 3}
.en{border-top:1.5px solid var(--ink);padding:0 0 38px}.en a{display:block;text-decoration:none;height:100%}.en .pl{background:var(--c3);margin:0;padding:14px 18px}.n5 .en:nth-child(n+4) .pl,.n2 .pl,.n4 .pl{padding:10px 17%}.en .tx{display:block;padding-top:16px}.en h3{font-weight:500;font-size:27px;line-height:1.18;margin:0}.en small{display:block;font-size:14px;color:var(--muted);margin-top:3px}.en .one{display:block;font-size:17px;line-height:1.5;margin-top:7px;color:#33365a;max-width:30em}
.en a:active,.lead1:active{opacity:.85}
.n1 .en a{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:36px;align-items:center}
/* comparisons */
.cmp{background:var(--c)}.cmp-h{padding:44px 40px 8px;display:grid;grid-template-columns:minmax(0,7fr) minmax(0,5fr);gap:32px;align-items:end}.cmp-h h3{font-weight:400;font-size:clamp(28px,3vw,44px);line-height:1.1;margin:0}.cmp-h p{margin:0;font-size:17px}
.cmp-g{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}.cmp-c{padding:20px 40px 40px}.cmp-c+.cmp-c{border-inline-start:1.5px solid var(--ink)}.cmp-g{border-top:1.5px solid var(--ink);margin-top:30px}
.cmp h4{font-weight:500;font-size:28px;line-height:1.15;margin:12px 0 16px}.cmp h4 a{text-decoration:none}.cmp dl{margin:0}.cmp dl div{border-top:1px solid rgba(28,32,80,.4);padding:10px 0 11px}.cmp dt{font-size:14px}.cmp dd{margin:0;font-size:17.5px;font-weight:500;line-height:1.4}
/* pull quote, project, listings */
.pq{background:#3f4eb0}.pq blockquote{margin:0;padding:110px 0;max-width:20em;font-family:var(--serif);font-weight:300;font-size:clamp(32px,4.6vw,66px);line-height:1.2;color:#fff;letter-spacing:-.01em}.pq p{margin:0;text-wrap:balance}.pq footer{font:400 17px Rubik,Arial,sans-serif;letter-spacing:0;margin-top:30px;color:#dfe4fd}.pq footer a{text-underline-offset:5px}
.adv a{position:relative;display:block;overflow:hidden;text-decoration:none;color:#fff!important}.adv img{display:block;width:100%;height:min(720px,82vh);object-fit:cover;object-position:50% 62%;transition:transform .9s var(--out)}.adv a::after{content:'';position:absolute;inset:0;background:linear-gradient(to top,rgba(20,17,45,.86),rgba(20,17,45,.42) 42%,rgba(20,17,45,0) 72%)}
.adv-t{position:absolute;z-index:1;bottom:0;inset-inline:0;max-width:1320px;margin:0 auto;padding:0 40px 52px;display:grid;grid-template-columns:minmax(0,6fr) minmax(0,5fr);gap:6px 48px;align-items:end}.mag .adv h2{color:#fff;font-weight:300;font-size:clamp(36px,5vw,74px);line-height:1.04;margin:0}.adv .p{font-size:18px;line-height:1.55}.adv .go{border-color:#fff;justify-self:start;grid-column:2}.adv .cr{position:absolute;z-index:1;top:16px;inset-inline-end:40px;font-size:13px;background:rgba(20,17,45,.6);padding:3px 9px;border-radius:3px}
.ls{padding:84px 0 40px}.ls header{display:flex;align-items:baseline;gap:12px 28px;flex-wrap:wrap;margin-bottom:28px}.ls header p{margin:0;font-size:18px;flex:1}.ls h2,.dp h2,.rel h2{font-weight:300;font-size:clamp(32px,3.6vw,52px);line-height:1.08;margin:0}
.lsg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:32px}.mag .card.listing{background:none;border:0;border-radius:0;padding:0;color:var(--ink)}.mag .card.listing:hover{transform:none}.mag .card.listing img{border-radius:0;margin:0 0 14px;background:#eceef6;aspect-ratio:4/3}.mag .card.listing b{font:500 23px/1.25 var(--serif)}.mag .card.listing span{color:var(--muted);font-size:15.5px}.mag .card.listing small{color:var(--ink);font-size:17px}@media(min-width:821px){.lsg:has(>:only-child){grid-template-columns:minmax(0,1fr)}.mag .lsg>.card:only-child{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);grid-template-rows:1fr auto auto 1fr;column-gap:44px}.lsg>.card:only-child img{grid-row:1/5;margin:0}.lsg>.card:only-child b{grid-row:1;align-self:end;font-size:34px!important;margin-bottom:8px}.lsg>.card:only-child span,.lsg>.card:only-child small{grid-column:2}}
/* a–z */
.az{padding:88px 0 70px;scroll-margin-top:52px}.az header{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin-bottom:34px}.az h2{font-weight:300;font-size:clamp(42px,5.4vw,80px);line-height:1.02;margin:0}.az header p{margin:0;font-size:18px}.az nav{display:flex;flex-wrap:wrap;gap:6px;margin-top:18px}.az nav a{min-width:44px;height:44px;display:grid;place-items:center;border:1.5px solid var(--ink);border-radius:3px;font:500 21px var(--serif);text-decoration:none;transition:background-color .15s ease,transform .16s var(--out)}.az nav a:active{transform:scale(.95)}@media(hover:hover) and (pointer:fine){.az nav a:hover{background:var(--cover)}}
.cols{columns:2;column-gap:64px}.cols section{display:grid;grid-template-columns:64px minmax(0,1fr);border-top:1.5px solid var(--ink);scroll-margin-top:70px;padding:14px 0 12px}.lt{font:300 54px/1 var(--serif)}.cols dl{margin:0}.cols dl div{break-inside:avoid;padding:4px 0 18px}.cols dt{font-size:19px;font-weight:600;line-height:1.35}.cols dt a{text-decoration:none}.cols dd{margin:4px 0 0;font-size:15.5px;line-height:1.6;color:var(--muted)}
/* further reading */
.dp{padding:64px 0 76px}.dp-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,400px),1fr));gap:48px 64px}.dp-g h2{font-size:clamp(28px,2.6vw,38px)}.rows{list-style:none;margin:20px 0 0;padding:0}.rows a{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 24px;align-items:center;padding:19px 0;border-top:1.5px solid var(--ink);text-decoration:none}.rows li:last-child a{border-bottom:1.5px solid var(--ink)}.rows b{font-size:20px;font-weight:600;line-height:1.35}.rows span{grid-column:1;font-size:16px;color:var(--muted);line-height:1.5}.rows .ar{grid-column:2;grid-row:1/3}
/* term page */
.mag .cov.term{background:var(--c)}.cov.term .cov-g{padding-block:14px 56px;min-height:480px;gap:40px;grid-template-columns:minmax(0,7fr) minmax(0,5fr)}.cov.term h1{font-size:clamp(52px,6.7vw,96px);font-weight:300;margin-bottom:20px}.cov.term h1.long{font-size:clamp(40px,5vw,76px)}.cov.term h1 small{display:block;font:400 clamp(18px,1.7vw,24px)/1.35 Rubik,Arial,sans-serif;letter-spacing:0;margin-top:12px}.cov.term .st{font-size:clamp(18.5px,1.6vw,22px)}.cov-p img{display:block;width:100%;height:auto}
.rd{display:grid;grid-template-columns:250px minmax(0,720px);gap:88px;padding-block:64px 40px!important}.toc nav{position:sticky;top:28px;font-size:15.5px;line-height:1.4}.toc b{display:block;margin-bottom:8px}.toc a{display:block;text-decoration:none;padding:9px 0;border-top:1px solid var(--line);color:var(--muted);transition:color .15s ease}.toc a:hover{color:var(--ink)}.toc a[aria-current]{color:var(--ink);font-weight:600}.tocm{display:none;border-block:1.5px solid var(--ink);margin-bottom:36px}.tocm summary{cursor:pointer;list-style:none;font-weight:600;font-size:17px;padding:13px 0;display:flex;justify-content:space-between;align-items:center}.tocm summary::-webkit-details-marker{display:none}.tocm summary::after{content:'';width:9px;height:9px;border:solid var(--ink);border-width:0 2px 2px 0;transform:rotate(45deg) translate(-3px,-3px);margin-inline-end:4px;transition:transform .18s var(--out)}.tocm[open] summary::after{transform:rotate(225deg)}.mag .col .tocm a{display:block;padding:11px 0;border-top:1px solid var(--line);font-size:16.5px;line-height:1.4;text-decoration:none}
.mag .col{font-size:18.5px;line-height:1.75}.mag article .col p,.mag article .col ul,.mag article .col ol,.mag article .col li{color:#2a2d50}.mag article .col h2{font-size:clamp(28px,2.7vw,38px);font-weight:500;line-height:1.2;margin:56px 0 16px;scroll-margin-top:24px}.mag .col a{text-decoration:underline;text-underline-offset:4px;text-decoration-color:#3f4eb0;text-decoration-thickness:1.5px}
.mag article .open h2{font:600 16px Rubik,Arial,sans-serif;margin:0 0 8px}.mag article .open p{font-family:var(--serif);font-size:clamp(23px,2.1vw,29px);line-height:1.5;color:var(--ink);font-weight:400;margin:0}
.case{background:var(--c2);padding:30px 34px 32px;margin:52px 0 8px}.mag article .case h2{font:600 16px Rubik,Arial,sans-serif;margin:0 0 10px}.mag article .case p{font-family:var(--serif);font-size:22px;line-height:1.6;color:var(--ink);margin:0}.case p+p{margin-top:12px!important}
.why ul{list-style:none;padding:0!important}.mag article .why li{border-top:1px solid var(--line);padding:14px 0;margin:0;color:var(--ink)!important;font-weight:500}.col ol{list-style:none;counter-reset:n;padding:0!important}.col ol li{counter-increment:n;position:relative;padding:14px 0;padding-inline-start:52px;margin:0;border-top:1px solid var(--line)}.col ol li::before{content:counter(n);position:absolute;inset-inline-start:0;top:8px;font:300 32px/1.3 var(--serif)}
.mag table{display:table;font-size:16.5px;line-height:1.5;margin:18px 0 8px;border-top:1.5px solid var(--ink)}.mag th{background:var(--c2);color:var(--ink);font-weight:600;padding:12px 14px}.mag thead td{background:var(--c2)}.mag td{padding:13px 14px;color:#2a2d50}.mag td:first-child{font-weight:600;color:var(--ink)}
.mag .faq{margin-top:56px}.mag .faq details{border:0;border-top:1.5px solid var(--ink);border-radius:0;padding:0;margin:0;background:none}.mag .faq details:last-child{border-bottom:1.5px solid var(--ink)}.mag .faq summary{font-size:20px;font-weight:600;line-height:1.4;padding:18px 0;align-items:center}.mag .faq summary::after{content:'';flex:none;width:16px;height:16px;background:linear-gradient(var(--ink),var(--ink)) 50%/16px 2px no-repeat,linear-gradient(var(--ink),var(--ink)) 50%/2px 16px no-repeat}.mag .faq details[open] summary::after{content:'';background-size:16px 2px,0 0}.mag .faq .a{color:#2a2d50;padding:0 0 22px;max-width:62ch}
.rel{background:var(--c3);padding:70px 0 34px}.rel-h{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,5fr);gap:20px 48px;align-items:end}.rel-h .find{margin:0;max-width:none}.rel .ens{margin-top:36px}.rel .en .pl{background:#fff}
.pn{display:grid;grid-template-columns:1fr 1fr;border-top:1.5px solid var(--ink)}.pn a{display:grid;grid-template-columns:170px minmax(0,1fr);gap:20px;align-items:center;padding:22px 40px;background:var(--c);text-decoration:none}.pn a+a{border-inline-start:1.5px solid var(--ink)}.pn small{display:block;font-size:15px}.pn b{font:400 clamp(22px,2.2vw,32px)/1.2 var(--serif)}
/* ask us: the shared lead form on ink */
.ask{--cream:#fff;--muted:#c3c6dd;--dim:#a4a8c6;--purple:#c5ccf6;--green:#c5ccf6;--line:rgba(255,255,255,.26);background:#2b3585;color:#fff;scroll-margin-top:40px}.ask .w{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,5fr);gap:64px;align-items:stretch}
.mag .ask section.cta{background:none;border:0;border-radius:0;margin:0;padding:84px 0;align-self:center}.mag .ask section.cta h2{color:#fff;font-weight:300;font-size:clamp(34px,4vw,58px);line-height:1.08;margin-bottom:12px}.mag .ask section.cta p{font-size:18px}.ask .intents{grid-template-columns:repeat(3,minmax(0,1fr))}.ask .intents button{border-radius:4px;min-height:52px;transition:transform .16s var(--out),background-color .15s ease}.ask .intents button:active{transform:scale(.97)}.ask .intents button[aria-pressed=true]{background:rgba(197,204,246,.2);border-color:#c5ccf6}.ask .form label{font-size:15px}.ask .form input,.ask .form select,.ask .form textarea{border-radius:4px}.ask .form select option{color:#111}.ask .btn-p,.ask .btn-g{background:#c5ccf6;color:var(--ink)}.ask .btn-p:hover,.ask .btn-g:hover{color:var(--ink);background:#dfe3fb}.ask .btn-o{border-color:rgba(255,255,255,.5);color:#fff}.ask .btn-wa{background:#fff;color:var(--ink)}.ask .btn-wa:hover{color:var(--ink);background:#e9ebfb}.ask :focus-visible{outline-color:#c5ccf6!important}.ask .form .err{color:#ffb4a8}.ask .progress i{background:#c5ccf6}
.who2{position:relative;display:flex;flex-direction:column;justify-content:flex-end}.who2 ul{list-style:none;margin:84px 0 24px;padding:0;font-size:16.5px;line-height:1.5}.who2 li{border-top:1px solid var(--line);padding:11px 0}.who2 img{display:block;width:100%;height:auto;margin-top:auto;background:#3f4eb0}
.mag footer.site{background:#1c2050;border:0;margin:0;color:#b9bcd4}.mag footer.site .wrap{max-width:1320px;padding:20px 40px 0}.mag footer.site h3{color:#fff;font-family:Rubik,Arial,sans-serif}.mag footer.site a{color:#b9bcd4}.mag footer.site a:hover{color:#fff}.mag footer.site .disc{color:#9a9ebc}
.mag .sticky-cta{background:#fff;border-top:1.5px solid var(--ink)}.mag .sticky-cta .btn-p{background:var(--cover);color:var(--ink)}
@media(max-width:1100px){.rd{grid-template-columns:minmax(0,720px);gap:0}.toc{display:none}.tocm{display:block}.cmp-c{padding-inline:24px}.cmp-h{padding-inline:24px}.sg{font-size:13px;padding:4px 9px}}
@media(max-width:820px){.mag header.top .wrap{padding-block:14px 4px}.mag .brand img{height:72px}.mag .w,.mag header.top .wrap,.mag footer.site .wrap{padding-inline:20px}.mag .crumbs{margin-bottom:16px}.mag .topcta .btn-o{display:inline-flex}
.cov-g,.cov.term .cov-g{grid-template-columns:minmax(0,1fr);gap:0;min-height:0}.cov.hub .cov-g{padding-block:6px 26px;min-height:0}.cov h1{font-size:clamp(54px,16.4vw,84px);margin-bottom:14px}.find{margin-top:22px;max-width:none}.mag .find input{height:56px;font-size:16.5px;padding-inline-start:16px}.fi{top:17px}.cov.hub .mt{display:none}
.tw{margin:34px -20px 0}.tw-i{margin-inline:-7%}.sp{padding-bottom:11px}.sp::after{height:11px}.sg{font-size:12.5px;padding:4px 8px}.tip{display:none}.s-exclusivity,.s-local-committee,.s-pinui-binui{display:none}.tw-c{margin-top:0}.s-boutique-project{transform:translate(-74%,-100%)}.s-boutique-project::after{left:74%}.s-agricultural-land{transform:translate(-38%,-100%)}.s-agricultural-land::after{left:38%}
.chs a{padding:13px 16px 12px}.chs .w{padding-inline:0}
.ch{padding:58px 0 34px}.ch-h{grid-template-columns:minmax(0,1fr);gap:12px;margin-bottom:24px}.ch-h p{font-size:17.5px;margin:0}
.lead1{grid-template-columns:minmax(0,1fr);margin-inline:-20px}.lead1 .pl{padding:18px 20px 0}.ch.flip .lead1 .pl{order:0}.lead1 .tx,[dir=ltr] .lead1 .tx{padding:14px 20px 30px;gap:9px}.lead1 .one{font-size:19px}.lead1 .d{display:none}
.ens,.ens.n2,.ens.n4,.ens.n5{grid-template-columns:minmax(0,1fr)}.ch .ens{margin-top:26px}.n5 .en,.n5 .en:nth-child(n+4){grid-column:auto}.en,.n1 .en{padding:0;border-top:1.5px solid var(--ink)}.en a,.n1 .en a{display:grid;grid-template-columns:124px minmax(0,1fr);gap:16px;align-items:center;padding:14px 0}.en .pl,.n5 .en:nth-child(n+4) .pl,.n2 .pl,.n4 .pl{padding:6px}.en .tx{padding:0}.en h3{font-size:22px}.en .one{font-size:16px;margin-top:4px;line-height:1.42}.en small{font-size:13.5px}
.cmp{margin-inline:-20px}.cmp-h{grid-template-columns:minmax(0,1fr);gap:8px;padding:28px 20px 0}.cmp-g{grid-template-columns:minmax(0,1fr);margin-top:20px}.cmp-c{padding:6px 20px 24px}.cmp-c+.cmp-c{border-inline-start:0;border-top:1.5px solid var(--ink)}.cmp-c .pl{width:64%;margin:0 auto}.cmp h4{margin:2px 0 10px}.cmp dl div{display:grid;grid-template-columns:104px minmax(0,1fr);gap:12px;align-items:baseline}
.pq blockquote{padding:72px 0}.adv img{height:78svh;object-position:62% 50%}.adv-t{grid-template-columns:minmax(0,1fr);padding:0 20px 34px;gap:10px}.adv .go{grid-column:1}.adv .cr{inset-inline-end:20px}
.ls{padding:58px 0 24px}.lsg{grid-template-columns:minmax(0,1fr);gap:30px}.az{padding:58px 0 40px}.cols{columns:1}.cols dd{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.cols dl div{padding-bottom:14px}.cols section{grid-template-columns:46px minmax(0,1fr)}.lt{font-size:40px}
.dp{padding:44px 0 54px}.cov.term .cov-g{padding-block:4px 20px}.cov.term h1{font-size:clamp(50px,15vw,80px)}.cov.term h1.long{font-size:clamp(36px,10.6vw,56px)}.cov-p{max-width:440px;margin:6px auto 0;width:100%}.rd{padding-block:40px 24px!important}.mag .col{font-size:17.5px}.mag article .col h2{margin-top:44px}.case{margin-inline:-20px;padding:26px 20px 28px}.mag article .case p{font-size:20px}
.tb table,.tb tbody,.tb tr,.tb td{display:block}.tb thead{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.mag .tb table{border:0;margin-top:10px}.mag .tb tr{border-top:1.5px solid var(--ink);padding:12px 0 14px}.mag .tb td{border:0;padding:3px 0}.mag .tb td:first-child{font-size:18px}.mag .tb td:empty{display:none}.tb td[data-l]:not([data-l=""])::before{content:attr(data-l) ': ';color:var(--dim);font-weight:400}
.rel{padding:46px 0 18px}.rel-h{grid-template-columns:minmax(0,1fr)}.pn{grid-template-columns:minmax(0,1fr)}.pn .pv{display:none}.pn a{grid-template-columns:120px minmax(0,1fr);padding:16px 20px}.pn a+a{border:0}
.ask .w{grid-template-columns:minmax(0,1fr);gap:0}.mag .ask section.cta{padding:56px 0 40px}.ask .intents{grid-template-columns:repeat(2,minmax(0,1fr))}.who2 ul{margin:0 0 18px}.who2 img{max-width:420px;margin-inline:auto}.mag main{padding-bottom:0}.mag footer.site{padding-bottom:104px}}
@media(prefers-reduced-motion:reduce){.mag *{transition-duration:.01ms!important}.js.go .town .o{animation:fade .3s ease both}html{scroll-behavior:auto}}
@media(prefers-contrast:more){.mag{--muted:#1c2050;--dim:#1c2050}}
`.trim()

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
function go(){R.classList.add('go');setTimeout(function(){R.classList.add('done')},1700)}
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
