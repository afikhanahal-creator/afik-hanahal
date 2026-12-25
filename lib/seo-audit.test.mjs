import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'fs'
import { pageFacts, auditPage, auditSite, robotsAllows, diffRuns, pageRow, sitemapUrls, normUrl, siteScore, AI_SEARCH_BOTS } from './seo-audit.js'

const O = 'https://www.afikhanahal.co.il'
const page = ({ title = 'מגרשים למכירה בשרון | אפיק הנחל', desc = 'מגרשים וקרקעות למכירה בשרון ובמרכז: בדיקת זכויות, ייעוד וליווי עד הטאבו. שיחת ייעוץ ללא עלות עם צוות אפיק הנחל.', h1 = '<h1>מגרשים למכירה</h1>', canon = `${O}/guides/x/`, robots = 'index, follow', words = 400, extra = '' } = {}) => `<!DOCTYPE html><html lang="he" dir="rtl"><head>
<title>${title}</title><meta name="description" content="${desc}"><link rel="canonical" href="${canon}"><meta name="robots" content="${robots}">
<link rel="alternate" hreflang="he" href="${O}/guides/x/"><link rel="alternate" hreflang="en" href="${O}/en/guides/x/"><meta property="og:image" content="${O}/img/og.png">
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":["Organization","RealEstateAgent"]},{"@type":"Article"},{"@type":"BreadcrumbList"}]}</script></head>
<body>${h1}<p>${'מילה '.repeat(words)}</p><img src="a.jpg" alt="x"><img src="b.jpg">
<a href="/guides/y/?utm_source=fb#top">y</a><a href="https://wa.me/972">wa</a><a href="tel:09">t</a><a href="https://other.com/">o</a><a href="/admin-panel">a</a>${extra}<script>var x='<h1>no</h1>'</script></body></html>`

test('pageFacts reads the head, the h1s, words, schema types, images and the internal links only', () => {
  const f = pageFacts(page(), `${O}/guides/x/`)
  assert.equal(f.title, 'מגרשים למכירה בשרון | אפיק הנחל')
  assert.equal(f.canonical, `${O}/guides/x/`)
  assert.deepEqual(f.h1s, ['מגרשים למכירה'])
  assert.ok(f.words >= 400)
  assert.deepEqual(f.schemaTypes, ['Article', 'BreadcrumbList', 'Organization', 'RealEstateAgent'])
  assert.equal(f.imgNoAlt, 1)
  assert.deepEqual(f.links, [`${O}/guides/y/`])           // utm and hash dropped; other hosts, wa.me, tel and the admin left out
  assert.equal(f.hreflang.en, `${O}/en/guides/x/`)
  assert.equal(f.lang, 'he')
})

test('a healthy page has only the polish it really lacks', () => {
  const facts = pageFacts(page(), `${O}/guides/x/`)
  const codes = auditPage({ url: `${O}/guides/x/`, status: 200, finalUrl: `${O}/guides/x/`, ms: 300, inSitemap: true, facts }).map(i => i.code)
  assert.deepEqual(codes, ['img_alt'])
})

test('indexing problems are P0 / P1', () => {
  const url = `${O}/guides/x/`
  const run = (o, p = {}) => auditPage({ url, status: 200, finalUrl: url, ms: 200, inSitemap: true, facts: pageFacts(page(o), url), ...p })
  assert.ok(run({ robots: 'noindex, follow' }).some(i => i.code === 'noindex_in_sitemap' && i.sev === 'P0'))
  assert.ok(run({ canon: `${O}/guides/` }).some(i => i.code === 'canonical_elsewhere' && i.sev === 'P1'))
  assert.ok(run({ h1: '' }).some(i => i.code === 'no_h1'))
  assert.ok(run({ h1: '<h1>a</h1><h1>b</h1>' }).some(i => i.code === 'multi_h1'))
  assert.ok(run({ words: 30 }).some(i => i.code === 'thin'))
  assert.ok(run({ title: 'קצר' }).some(i => i.code === 'title_short'))
  assert.ok(run({}, { finalUrl: `${O}/guides/z/` }).some(i => i.code === 'sitemap_redirect'))
  assert.deepEqual(auditPage({ url, status: 404, inSitemap: true }).map(i => [i.code, i.sev]), [['http_error', 'P0']])
  // known alternates keep their canonical elsewhere without an issue
  const q = `${O}/questions/`
  assert.ok(!auditPage({ url: q, status: 200, finalUrl: q, ms: 1, inSitemap: true, facts: pageFacts(page({ canon: `${O}/faq/` }), q) }).some(i => i.code === 'canonical_elsewhere'))
  // a property page is short by nature
  const pp = `${O}/p/1780225588968`
  assert.ok(!auditPage({ url: pp, status: 200, finalUrl: pp, ms: 1, inSitemap: true, facts: pageFacts(page({ canon: pp, words: 40 }), pp) }).some(i => i.code === 'thin'))
})

test('the SPA shell (content drawn by JavaScript) is not judged by its HTML word count or its two h1s', () => {
  const u = `${O}/process/`
  const f = pageFacts(page({ canon: u, words: 40, h1: '<h1>a</h1><h1>b</h1>', extra: '<div id="root"></div>' }), u)
  assert.equal(f.spa, true)
  const codes = auditPage({ url: u, status: 200, finalUrl: u, ms: 1, inSitemap: true, facts: f }).map(i => i.code)
  assert.ok(!codes.includes('thin') && !codes.includes('multi_h1'))
})

test('robots.txt: the site’s own file lets every AI search crawler in and keeps the private paths closed', () => {
  const txt = readFileSync(new URL('../public/robots.txt', import.meta.url), 'utf8')
  for (const b of AI_SEARCH_BOTS) assert.equal(robotsAllows(txt, b), true, b)
  for (const b of ['GPTBot', 'ClaudeBot', 'Google-Extended', 'SomeNewBot']) assert.equal(robotsAllows(txt, b), true, b)
  // every named group repeats the private paths (a named group ignores "*")
  const groups = txt.split(/\n\s*\n/).filter(g => /User-agent:/i.test(g))
  for (const g of groups) for (const p of ['/admin-panel', '/api/', '/newproperty', '/drafts/']) assert.ok(g.includes(`Disallow: ${p}`), `${p} in ${g.slice(0, 60)}`)
  assert.match(txt, /^Sitemap: https:\/\/www\.afikhanahal\.co\.il\/sitemap\.xml$/m)
  assert.equal(robotsAllows('User-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nAllow: /', 'GPTBot'), false)
  assert.equal(robotsAllows('User-agent: *\nDisallow: /', 'OAI-SearchBot'), false)
  assert.equal(robotsAllows('User-agent: *\nDisallow: /api/', 'OAI-SearchBot'), true)
})

test('auditSite: duplicates across indexable pages, broken links, robots blocking an AI bot, a score', () => {
  const mk = (u, o) => ({ url: u, status: 200, finalUrl: u, ms: 100, inSitemap: true, facts: pageFacts(page({ canon: u, ...o }), u) })
  const r = auditSite({ pages: [mk(`${O}/a/`), mk(`${O}/b/`)], robots: 'User-agent: PerplexityBot\nDisallow: /\n\nUser-agent: *\nAllow: /\nSitemap: x', brokenLinks: [{ url: `${O}/old/`, status: 404, from: [`${O}/a/`] }] })
  const codes = r.issues.map(i => i.code)
  assert.equal(codes.filter(c => c === 'title_dup').length, 2)
  assert.ok(codes.includes('broken_link'))
  assert.ok(r.issues.some(i => i.code === 'robots_blocks_ai' && i.detail === 'PerplexityBot'))
  assert.ok(r.score > 0 && r.score < 100)
  assert.equal(siteScore([], 10), 100)
  assert.ok(siteScore([{ sev: 'P0', url: '/sitemap.xml' }], 10) < siteScore([{ sev: 'P3', url: `${O}/a/` }], 10))
})

test('diffRuns: new / gone pages, a changed title or status, issues new and fixed', () => {
  const a = { pages: [{ u: '/x', s: 200, sm: true, t: 'A', d: 'd' }, { u: '/gone', s: 200, sm: true, t: 'G' }], issues: [{ code: 'thin', url: '/x' }] }
  const b = { pages: [{ u: '/x', s: 200, sm: true, t: 'B', d: 'd' }, { u: '/new', s: 200, sm: true, t: 'N' }], issues: [{ code: 'no_h1', url: '/new' }] }
  const d = diffRuns(a, b)
  assert.deepEqual(d.changes.map(c => c.kind).sort(), ['gone', 'new_page', 'title'])
  assert.deepEqual(d.newIssues.map(i => i.code), ['no_h1'])
  assert.deepEqual(d.fixed.map(i => i.code), ['thin'])
  assert.equal(diffRuns(null, b).first, true)
})

test('helpers: sitemap addresses, normUrl, the stored row', () => {
  assert.deepEqual(sitemapUrls('<urlset><url><loc>https://a/x</loc></url><url><loc> https://a/y?a=1&amp;b=2 </loc></url></urlset>'), ['https://a/x', 'https://a/y?a=1&b=2'])
  assert.equal(normUrl('/p/1?fbclid=1&lang=en#x'), `${O}/p/1?lang=en`)
  const row = pageRow({ url: '/x', status: 200, ms: 5, inSitemap: true, facts: { title: 't', h1s: ['h'], schemaTypes: ['A'], words: 9 } })
  assert.deepEqual([row.t, row.h1, row.w, row.sm], ['t', 'h', 9, true])
})

test('a property that joins or leaves a town page is a change of that page', () => {
  const page = ids => pageRow({ url: 'https://x/areas/a/', status: 200, inSitemap: true, facts: pageFacts(`<head><title>t</title></head>${ids.map(i => `<a class="card listing" href="/p/${i}?lang=en">x</a>`).join('')}`, 'https://x/areas/a/') })
  assert.equal(page([]).li, undefined)
  assert.equal(page([2, 1]).li, '1 2')
  assert.deepEqual(diffRuns({ pages: [page([1])], issues: [] }, { pages: [page([1, 2])], issues: [] }).changes.map(c => c.kind), ['listings'])
  assert.equal(diffRuns({ pages: [page([1, 2])], issues: [] }, { pages: [page([2, 1])], issues: [] }).changes.length, 0)
})
