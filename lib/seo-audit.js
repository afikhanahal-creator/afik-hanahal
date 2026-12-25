// The SEO agent's rules (pure; tested in seo-audit.test.mjs). The agent (scripts/seo-agent.mjs, GitHub Actions — it reaches
// the live site, the sandbox doesn't) fetches every sitemap address and the internal links it finds, turns each page into
// `pageFacts()`, and this file decides what is wrong (`auditSite()`: P0 critical / indexing … P3 polish, every issue with the
// reason in Hebrew and what to do), scores the site and compares a run with the one before (`diffRuns()`). Nothing here
// guesses: a fact is what the HTML says, an issue is a rule that failed on that fact.

const decode = s => String(s || '')
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/\s+/g, ' ').trim()
const attrOf = (tag, name) => { const m = new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i').exec(tag); return m ? decode(m[2] ?? m[3]) : '' }
const tagsOf = (html, name) => String(html || '').match(new RegExp(`<${name}\\b[^>]*>`, 'gi')) || []

/** The address as the site means it: https, www host, no hash, no tracking parameters, a trailing slash kept as given */
export function normUrl(u, base = 'https://www.afikhanahal.co.il') {
  try {
    const x = new URL(u, base)
    x.hash = ''
    for (const k of [...x.searchParams.keys()]) if (/^(utm_|fbclid|gclid|ref$)/i.test(k)) x.searchParams.delete(k)
    return x.toString()
  } catch { return '' }
}
const sameSite = (u, origin) => { try { return new URL(u).host.replace(/^www\./, '') === new URL(origin).host.replace(/^www\./, '') } catch { return false } }

/** What a page says about itself — title, description, h1s, canonical, robots, hreflang, JSON-LD types, images, words, links */
export function pageFacts(html, url, origin = 'https://www.afikhanahal.co.il') {
  const h = String(html || '')
  const head = h.slice(0, (h.search(/<\/head>/i) + 1) || 200000)
  const title = decode((/<title[^>]*>([\s\S]*?)<\/title>/i.exec(head) || [])[1])
  const metas = tagsOf(head, 'meta')
  const meta = n => { const t = metas.find(m => attrOf(m, 'name').toLowerCase() === n || attrOf(m, 'property').toLowerCase() === n); return t ? attrOf(t, 'content') : '' }
  const links = tagsOf(head, 'link')
  const canonical = (links.find(l => attrOf(l, 'rel').toLowerCase() === 'canonical') || '') && attrOf(links.find(l => attrOf(l, 'rel').toLowerCase() === 'canonical'), 'href')
  const hreflang = {}
  for (const l of links) if (attrOf(l, 'rel').toLowerCase() === 'alternate' && attrOf(l, 'hreflang')) hreflang[attrOf(l, 'hreflang').toLowerCase()] = attrOf(l, 'href')
  const htmlTag = (/<html\b[^>]*>/i.exec(h) || [''])[0]
  // body text without scripts / styles / the hidden language twin of the static first screen
  const body = h.slice(head.length).replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
  const h1s = (body.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/gi) || []).map(x => decode(x.replace(/<[^>]+>/g, ' '))).filter(Boolean)
  const text = decode(body.replace(/<[^>]+>/g, ' '))
  const words = text ? text.split(' ').filter(w => /[\p{L}\p{N}]/u.test(w)).length : 0
  const imgs = tagsOf(body, 'img')
  const imgNoAlt = imgs.filter(t => !/\balt\s*=/i.test(t)).length
  const schemaTypes = new Set()
  for (const m of h.matchAll(/<script[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const walk = o => { if (!o || typeof o !== 'object') return; if (Array.isArray(o)) return o.forEach(walk); const t = o['@type']; (Array.isArray(t) ? t : t ? [t] : []).forEach(x => schemaTypes.add(String(x))); Object.values(o).forEach(walk) }
      walk(JSON.parse(m[1]))
    } catch { schemaTypes.add('(invalid JSON-LD)') }
  }
  const out = new Set()
  for (const a of tagsOf(body, 'a')) {
    const href = attrOf(a, 'href')
    if (!href || /^(mailto:|tel:|javascript:|#|whatsapp:)/i.test(href)) continue
    const n = normUrl(href, url)
    if (n && sameSite(n, origin) && !/\/(api|admin-panel|dashboard)(\/|$)/.test(new URL(n).pathname)) out.add(n)
  }
  // the live properties a town page lists (lib/area-listings.js): one in or out is a real change of the page
  const listings = [...h.matchAll(/class="card listing" href="\/p\/([^"?]+)/g)].map(m => m[1]).sort()
  return {
    listings,
    url, title, description: meta('description'), h1s, canonical: canonical ? normUrl(canonical, url) : '', robots: meta('robots').toLowerCase(),
    hreflang, lang: attrOf(htmlTag, 'lang'), ogImage: meta('og:image'), ogTitle: meta('og:title'),
    schemaTypes: [...schemaTypes].sort(), imgs: imgs.length, imgNoAlt, words, links: [...out],
    // the SPA shell: its content is drawn by JavaScript (Google renders it; this crawler reads the HTML only)
    spa: /<div id="root"/.test(h),
  }
}

export const SEV = { P0: 'P0', P1: 'P1', P2: 'P2', P3: 'P3' }
const WEIGHT = { P0: 12, P1: 4, P2: 1.5, P3: 0.4 }
// Hebrew explanation + the fix, per rule (the admin's "SEO" screen shows them as written)
export const RULES = {
  http_error: { sev: 'P0', he: 'העמוד מחזיר שגיאה', fix: 'לתקן את העמוד או להפנות (301) לכתובת נכונה, ולהוציא אותו ממפת האתר', en: 'The page returns an error', fixEn: 'Fix the page or 301-redirect it to the right address, and remove it from the sitemap' },
  noindex_in_sitemap: { sev: 'P0', he: 'עמוד במפת האתר מסומן "noindex" — גוגל לא יכניס אותו לאינדקס', fix: 'להסיר את noindex, או להוציא את העמוד ממפת האתר', en: 'A sitemap page says "noindex" — Google will not index it', fixEn: 'Remove noindex, or take the page out of the sitemap' },
  no_title: { sev: 'P0', he: 'אין כותרת (title)', fix: 'להוסיף כותרת ייחודית עם מילת המפתח הראשית', en: 'No title', fixEn: 'Add a unique title with the main keyword' },
  sitemap_redirect: { sev: 'P1', he: 'כתובת במפת האתר מפנה לכתובת אחרת', fix: 'לרשום במפת האתר את הכתובת הסופית', en: 'A sitemap address redirects elsewhere', fixEn: 'List the final address in the sitemap' },
  no_canonical: { sev: 'P1', he: 'אין תגית קנונית', fix: 'להוסיף <link rel="canonical"> לכתובת של העמוד עצמו', en: 'No canonical tag', fixEn: 'Add <link rel="canonical"> to the page\'s own address' },
  canonical_elsewhere: { sev: 'P1', he: 'הקנונית מצביעה לכתובת אחרת, וגוגל יתעלם מהעמוד הזה', fix: 'קנונית לעמוד עצמו, או להוציא אותו ממפת האתר אם הוא כפילות', en: 'The canonical points elsewhere, so Google ignores this page', fixEn: 'Point it at the page itself, or drop the page from the sitemap if it is a duplicate' },
  no_description: { sev: 'P1', he: 'אין תיאור (meta description)', fix: 'לכתוב תיאור של 120–155 תווים שמזמין לחיצה', en: 'No meta description', fixEn: 'Write a 120–155 character description that invites the click' },
  no_h1: { sev: 'P1', he: 'אין כותרת H1', fix: 'כותרת H1 אחת שאומרת על מה העמוד', en: 'No H1 heading', fixEn: 'One H1 that says what the page is about' },
  broken_link: { sev: 'P1', he: 'קישור פנימי שבור', fix: 'לתקן את הקישור או להפנות את הכתובת הישנה', en: 'Broken internal link', fixEn: 'Fix the link or redirect the old address' },
  title_dup: { sev: 'P2', he: 'אותה כותרת בכמה עמודים', fix: 'כותרת ייחודית לכל עמוד', en: 'The same title on several pages', fixEn: 'A unique title per page' },
  desc_dup: { sev: 'P2', he: 'אותו תיאור בכמה עמודים', fix: 'תיאור ייחודי לכל עמוד', en: 'The same description on several pages', fixEn: 'A unique description per page' },
  multi_h1: { sev: 'P2', he: 'יותר מכותרת H1 אחת', fix: 'H1 אחת; השאר H2', en: 'More than one H1', fixEn: 'One H1; the rest H2' },
  thin: { sev: 'P2', he: 'מעט תוכן בעמוד', fix: 'להרחיב: תשובה ישירה, הסבר, שאלות נפוצות, קישורים פנימיים', en: 'Little content on the page', fixEn: 'Expand: a direct answer, explanation, FAQ, internal links' },
  slow: { sev: 'P2', he: 'העמוד איטי לענות', fix: 'לבדוק מטמון (cache) ואת זמן השרת', en: 'The page answers slowly', fixEn: 'Check caching and server time' },
  no_schema: { sev: 'P2', he: 'אין נתונים מובנים (JSON-LD)', fix: 'להוסיף Organization / WebPage / BreadcrumbList לפי סוג העמוד', en: 'No structured data (JSON-LD)', fixEn: 'Add Organization / WebPage / BreadcrumbList by page type' },
  bad_schema: { sev: 'P2', he: 'JSON-LD לא תקין', fix: 'לתקן את ה-JSON ולבדוק ב-Rich Results Test', en: 'Invalid JSON-LD', fixEn: 'Fix the JSON and check it in the Rich Results Test' },
  title_short: { sev: 'P3', he: 'כותרת קצרה מדי', fix: 'להאריך ל-30–60 תווים עם מילת המפתח והמותג', en: 'Title too short', fixEn: 'Lengthen to 30–60 characters with the keyword and brand' },
  title_long: { sev: 'P3', he: 'כותרת ארוכה מדי — תיחתך בגוגל', fix: 'לקצר ל-60 תווים בערך', en: 'Title too long — Google cuts it', fixEn: 'Shorten to about 60 characters' },
  desc_short: { sev: 'P3', he: 'תיאור קצר מדי', fix: 'להאריך ל-120–155 תווים', en: 'Description too short', fixEn: 'Lengthen to 120–155 characters' },
  desc_long: { sev: 'P3', he: 'תיאור ארוך מדי — ייחתך', fix: 'לקצר ל-155 תווים בערך', en: 'Description too long — it gets cut', fixEn: 'Shorten to about 155 characters' },
  img_alt: { sev: 'P3', he: 'תמונות בלי טקסט חלופי (alt)', fix: 'alt קצר שמתאר את התמונה', en: 'Images without alt text', fixEn: 'A short alt that describes the image' },
  no_hreflang: { sev: 'P3', he: 'אין קישור לגרסה בשפה השנייה (hreflang)', fix: 'hreflang he / en / x-default', en: 'No link to the other language (hreflang)', fixEn: 'hreflang he / en / x-default' },
  no_og_image: { sev: 'P3', he: 'אין תמונת שיתוף (og:image)', fix: 'להוסיף תמונה 1200×630', en: 'No share image (og:image)', fixEn: 'Add a 1200×630 image' },
  robots_missing_sitemap: { sev: 'P1', he: 'robots.txt לא מפנה למפת האתר', fix: 'להוסיף שורת Sitemap', en: 'robots.txt does not point to the sitemap', fixEn: 'Add a Sitemap line' },
  robots_blocks_ai: { sev: 'P1', he: 'robots.txt חוסם זחלן חיפוש של מנוע AI', fix: 'לאפשר OAI-SearchBot / PerplexityBot / Claude-SearchBot / Bingbot', en: 'robots.txt blocks an AI search crawler', fixEn: 'Allow OAI-SearchBot / PerplexityBot / Claude-SearchBot / Bingbot' },
  sitemap_failed: { sev: 'P0', he: 'מפת האתר לא נטענה', fix: 'לבדוק את /sitemap.xml', en: 'The sitemap did not load', fixEn: 'Check /sitemap.xml' },
  llms_missing: { sev: 'P3', he: 'אין llms.txt', fix: 'לבנות מחדש (scripts/build-content.mjs)', en: 'No llms.txt', fixEn: 'Rebuild it (scripts/build-content.mjs)' },
}

// addresses whose canonical is meant to point elsewhere (CLAUDE.md "Canonical rules")
const ALT_OK = [/\/our-services\/?$/, /\/questions\/?$/, /[?&]lang=en/, /[?&](utm_|fbclid|gclid)/]
const isPropertyPage = u => /\/p\/\d+\/?$/.test(new URL(u, 'https://x').pathname)
const sameUrl = (a, b) => String(a).replace(/\/$/, '') === String(b).replace(/\/$/, '')

/** The issues of one fetched page: { url, status, finalUrl, ms, inSitemap, facts } */
export function auditPage(p) {
  const out = []
  const add = (code, extra = '') => out.push({ code, url: p.url, sev: RULES[code].sev, ...(extra ? { detail: String(extra).slice(0, 200) } : {}) })
  if (!p.status || p.status >= 400) { add('http_error', p.status ? `HTTP ${p.status}` : p.error || 'no answer'); return out }
  if (p.inSitemap && p.finalUrl && !sameUrl(normUrl(p.finalUrl), normUrl(p.url))) add('sitemap_redirect', p.finalUrl)
  const f = p.facts || {}
  if (!f.title) add('no_title')
  else if (f.title.length < 20) add('title_short', f.title)
  else if (f.title.length > 65) add('title_long', `${f.title.length} תווים`)
  if (p.inSitemap && /noindex/.test(f.robots || '')) add('noindex_in_sitemap')
  if (!f.canonical) add('no_canonical')
  else if (p.inSitemap && !sameUrl(f.canonical, normUrl(p.finalUrl || p.url)) && !ALT_OK.some(r => r.test(p.url))) add('canonical_elsewhere', f.canonical)
  if (!f.description) add('no_description')
  else if (f.description.length < 70) add('desc_short', `${f.description.length} תווים`)
  else if (f.description.length > 165) add('desc_long', `${f.description.length} תווים`)
  if (!(f.h1s || []).length) add('no_h1')
  // the SPA pages carry two h1s by design (the static first screen, aria-hidden, + #root's fallback for screen readers)
  else if (f.h1s.length > 1 && !f.spa) add('multi_h1', f.h1s.slice(0, 3).join(' | '))
  if (!isPropertyPage(p.url) && !f.spa && (f.words || 0) < 250) add('thin', `${f.words || 0} מילים`)
  if ((p.ms || 0) > 2500) add('slow', `${p.ms} ms`)
  if (!(f.schemaTypes || []).length) add('no_schema')
  else if (f.schemaTypes.includes('(invalid JSON-LD)')) add('bad_schema')
  if (f.imgNoAlt > 0) add('img_alt', `${f.imgNoAlt} תמונות`)
  if (p.inSitemap && !(f.hreflang && (f.hreflang.he || f.hreflang.en))) add('no_hreflang')
  if (!f.ogImage) add('no_og_image')
  return out
}

/** The AI search / answer crawlers whose blocking would hide the site from AI answers */
export const AI_SEARCH_BOTS = ['Googlebot', 'Bingbot', 'OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'Claude-SearchBot', 'Claude-User', 'DuckAssistBot']
/** Does robots.txt let `bot` fetch `/`? (the group naming it, else "*"; "Disallow: /" with no "Allow: /" = blocked) */
export function robotsAllows(txt, bot) {
  const groups = []; let cur = null, lastUA = false
  for (const raw of String(txt || '').split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim(); if (!line) continue
    const [k, ...rest] = line.split(':'); const key = k.trim().toLowerCase(), val = rest.join(':').trim()
    if (key === 'user-agent') { if (!lastUA || !cur) { cur = { agents: [], rules: [] }; groups.push(cur) } cur.agents.push(val.toLowerCase()); lastUA = true; continue }
    lastUA = false
    if (cur && (key === 'allow' || key === 'disallow')) cur.rules.push({ allow: key === 'allow', path: val })
  }
  const g = groups.find(x => x.agents.includes(bot.toLowerCase())) || groups.find(x => x.agents.includes('*'))
  if (!g) return true
  const hits = g.rules.filter(r => r.path && '/'.startsWith(r.path) || r.path === '/')
  if (!hits.length) return true
  hits.sort((a, b) => b.path.length - a.path.length || (b.allow ? 1 : -1))
  return hits[0].allow
}

/** The whole site: pages + robots / sitemap / llms facts → { issues, counts, score } */
export function auditSite({ pages = [], robots = '', sitemapOk = true, llmsOk = true, brokenLinks = [] } = {}) {
  const issues = []
  if (!sitemapOk) issues.push({ code: 'sitemap_failed', url: '/sitemap.xml', sev: 'P0' })
  if (robots && !/^\s*sitemap\s*:/im.test(robots)) issues.push({ code: 'robots_missing_sitemap', url: '/robots.txt', sev: 'P1' })
  for (const b of AI_SEARCH_BOTS) if (robots && !robotsAllows(robots, b)) issues.push({ code: 'robots_blocks_ai', url: '/robots.txt', sev: 'P1', detail: b })
  if (!llmsOk) issues.push({ code: 'llms_missing', url: '/llms.txt', sev: 'P3' })
  for (const p of pages) issues.push(...auditPage(p))
  for (const b of brokenLinks) issues.push({ code: 'broken_link', url: b.url, sev: 'P1', detail: `${b.status || 'שגיאה'} · מופיע ב-${(b.from || []).slice(0, 3).join(', ')}` })
  // duplicates among the indexable pages of the sitemap
  const ok = pages.filter(p => p.inSitemap && p.status < 400 && p.facts && !/noindex/.test(p.facts.robots || ''))
  for (const [field, code] of [['title', 'title_dup'], ['description', 'desc_dup']]) {
    const by = new Map()
    for (const p of ok) { const v = (p.facts[field] || '').trim(); if (v) by.set(v, [...(by.get(v) || []), p.url]) }
    for (const [v, urls] of by) if (urls.length > 1) for (const u of urls) issues.push({ code, url: u, sev: RULES[code].sev, detail: `${urls.length} עמודים: "${v.slice(0, 80)}"` })
  }
  const counts = { P0: 0, P1: 0, P2: 0, P3: 0 }
  for (const i of issues) counts[i.sev]++
  return { issues, counts, score: siteScore(issues, Math.max(1, pages.length)) }
}

/** 0–100: every issue costs its weight, averaged per page so a bigger site isn't punished for its size */
export function siteScore(issues, pageCount = 1) {
  const site = issues.filter(i => /^\/[a-z]+\.(txt|xml)$/.test(i.url)).reduce((s, i) => s + WEIGHT[i.sev] * 2, 0)
  const perPage = issues.filter(i => !/^\/[a-z]+\.(txt|xml)$/.test(i.url)).reduce((s, i) => s + WEIGHT[i.sev], 0) / pageCount
  return Math.max(0, Math.min(100, Math.round(100 - site - perPage * 6)))
}

/** The compact row stored per page (what the admin's pages table and the next run's diff read) */
export function pageRow(p) {
  const f = p.facts || {}
  return { ...(f.listings?.length ? { li: f.listings.join(' ') } : {}), u: p.url, s: p.status || 0, ms: p.ms || 0, sm: !!p.inSitemap, t: f.title || '', d: f.description || '', h1: (f.h1s || [])[0] || '', h1n: (f.h1s || []).length,
    c: f.canonical || '', r: f.robots || '', w: f.words || 0, sc: f.schemaTypes || [], lang: f.lang || '', alt: f.imgNoAlt || 0 }
}

/** What changed since the run before: pages new / gone, status, title, description, canonical, robots, and issues new / fixed */
export function diffRuns(prev, cur) {
  const changes = []
  if (!prev) return { first: true, changes, newIssues: [], fixed: [] }
  const before = new Map((prev.pages || []).map(r => [r.u, r])), after = new Map((cur.pages || []).map(r => [r.u, r]))
  for (const [u, r] of after) {
    const o = before.get(u)
    if (!o) { if (r.sm) changes.push({ kind: 'new_page', url: u, to: r.t }); continue }
    if (o.s !== r.s) changes.push({ kind: 'status', url: u, from: o.s, to: r.s })
    for (const [k, kind] of [['t', 'title'], ['d', 'description'], ['c', 'canonical'], ['r', 'robots'], ['h1', 'h1'], ['li', 'listings']]) if ((o[k] || '') !== (r[k] || '')) changes.push({ kind, url: u, from: o[k] || '', to: r[k] || '' })
  }
  for (const [u, o] of before) if (!after.has(u) && o.sm) changes.push({ kind: 'gone', url: u, from: o.t })
  const key = i => `${i.code}|${i.url}`
  const was = new Set((prev.issues || []).map(key)), now = new Set((cur.issues || []).map(key))
  return { first: false, changes: changes.slice(0, 300), newIssues: (cur.issues || []).filter(i => !was.has(key(i))), fixed: (prev.issues || []).filter(i => !now.has(key(i))) }
}

/** Sitemap XML → the addresses in it */
export function sitemapUrls(xml) {
  return [...String(xml || '').matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map(m => decode(m[1]))
}
