// Build step (Vercel only): publish the property list as a static file next to the SPA.
//   dist/properties.json — the published properties at deploy time, served by Vercel's CDN
// A first-time visitor paints the property grid from it immediately (App.jsx), and the server falls
// back to it when Render is asleep and there is no Supabase snapshot yet (lib/property-feed.js).
// Also seeds that Supabase snapshot. Never fails the build: without data it just writes nothing.
//
// Runs when VERCEL is set (or PROPS_SNAPSHOT=1); local builds skip it so they stay fast offline.
import { writeFileSync, mkdirSync } from 'fs'
import { createFeed } from '../lib/property-feed.js'
import { renderLanding, landingImageUrls, lqipUrl, propertyMeta } from '../lib/share-page.js'
import { renderHome } from '../lib/home-page.js'
import { SECTION_ROUTES, applyRouteHead } from '../lib/site-routes.js'
import { slimList } from '../lib/slim-photos.js'
import { listingsFor, landListings, listingCards, areaSection, areaSlugFor, placeName, sitemapImages, glossaryListings, LISTINGS_MARK, LAND_MARK, GLOSSARY_MARK } from '../lib/area-listings.js'
import { GLOSSARY } from '../content/glossary.mjs'
import { listingsSection } from '../lib/glossary-page.js'
import { dayOf, newest, raiseLastmod, MOVED } from '../lib/sitemap-dates.js'
import { AREAS } from '../content/areas.mjs'
import { readFileSync } from 'fs'

if (!process.env.VERCEL && process.env.PROPS_SNAPSHOT !== '1') {
  console.log('[build-properties] skipped (not a Vercel build — set PROPS_SNAPSHOT=1 to run)')
  process.exit(0)
}

const RENDER = (process.env.RENDER_URL || 'https://afik-hanahal-server.onrender.com').replace(/\/$/, '')
const SUPA_URL = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
const SUPA_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''

const ORIGIN = (process.env.SITE_ORIGIN || 'https://www.afikhanahal.co.il').replace(/\/$/, '')
// Render's free tier can take up to a minute to wake: long budget, one retry. Render down altogether (suspended,
// crashed) → the Supabase snapshot → the list the PREVIOUS deploy published (still live on the site), so a
// deploy never erases the static pages just because the backend is out.
// Inline (base64) photos are moved to Storage before anything is written (lib/slim-photos.js)
const feed = createFeed({ renderUrl: RENDER, supaUrl: SUPA_URL, supaKey: SUPA_KEY, renderBudgetMs: 70000, renderTimeoutMs: 70000, transformList: list => slimList(list, { supaUrl: SUPA_URL, supaKey: SUPA_KEY }).then(r => r.list) })
let result = null
const t0 = Date.now()
for (let attempt = 1; attempt <= 2 && !result; attempt++) {
  try { result = await feed.getList({ staticUrl: `${ORIGIN}/properties.json` }) }
  catch (e) {
    console.warn(`[build-properties] attempt ${attempt} failed after ${Math.round((Date.now() - t0) / 1000)}s: ${e.message}`)
    if (Date.now() - t0 > 20000) break          // a slow failure won't get better — don't hold up the deploy
    await new Promise(r => setTimeout(r, 3000))  // a fast failure (502 while Render spins up) is worth one retry
  }
}

if (!result || !Array.isArray(result.list) || !result.list.length) {
  console.warn('[build-properties] no property data — dist/properties.json not written (the site falls back to the live API)')
  process.exit(0)
}

// The list as fetched may still carry inline photos (the static fallback, a snapshot from before the cleaner)
if (SUPA_URL && SUPA_KEY) { try { const sl = await slimList(result.list, { supaUrl: SUPA_URL, supaKey: SUPA_KEY, budgetMs: 60000 }); result.list = sl.list; if (sl.uploaded || sl.reused) console.log(`[build-properties] inline photos → Storage: ${sl.uploaded} uploaded, ${sl.reused} already there, ${sl.remaining} left`) } catch (e) { console.warn(`[build-properties] inline photo move skipped: ${e.message}`) } }
const published = result.list.filter(p => p && p.published !== false).map(p => ({ ...p }))
const body = JSON.stringify(published)
mkdirSync('dist', { recursive: true })
writeFileSync('dist/properties.json', body)
const kb = Math.round(Buffer.byteLength(body) / 1024)
const inlineImages = published.reduce((n, p) => n + (p.images || []).filter(i => String(i).startsWith('data:')).length, 0)
console.log(`[build-properties] dist/properties.json: ${published.length} published properties, ${kb} KB (source: ${result.source}${result.at ? ', snapshot of ' + result.at : ''})`)
// One instant landing page per property: /p/<id> is served straight from the CDN (see renderLanding)

// Photos: warm every size the landing pages use on the image CDN (the first request for a size makes
// wsrv fetch and resize the original — 1-3 s the first visitor would otherwise wait), and fetch a 24px
// version of each to inline as a blurred placeholder. Best-effort: a few at a time, capped, never fatal.
async function prepareImages(list) {
  if (process.env.SKIP_IMAGE_WARM === '1') return { warmed: 0, lqip: 0 }
  const jobs = []
  for (const p of list) {
    const img = propertyMeta(p, { origin: ORIGIN }).source
    if (!img) continue
    jobs.push(async () => {
      for (const u of landingImageUrls(p, ORIGIN)) {
        try {
          const r = await fetch(u, { signal: AbortSignal.timeout(12000) })
          if (r.ok && u === lqipUrl(img)) {
            const buf = Buffer.from(await r.arrayBuffer())
            if (buf.length > 0 && buf.length < 4000) p.__lqip = `data:image/jpeg;base64,${buf.toString('base64')}`
          } else await r.arrayBuffer().catch(() => {})
        } catch {}
      }
    })
  }
  let i = 0, done = 0
  const t0 = Date.now()
  const worker = async () => { while (i < jobs.length && Date.now() - t0 < 90000) { const j = jobs[i++]; await j(); done++ } }
  await Promise.all([1, 2, 3, 4].map(worker))
  return { warmed: done, lqip: list.filter(p => p.__lqip).length, ms: Date.now() - t0 }
}
const imgStats = await prepareImages(published)
console.log(`[build-properties] image CDN warmed for ${imgStats.warmed} properties, ${imgStats.lqip} placeholders${imgStats.ms ? ` (${Math.round(imgStats.ms / 1000)}s)` : ''}`)

const areaOf = p => { const a = AREAS.find(x => x.slug === areaSlugFor(p)); return a ? { slug: a.slug, he: placeName(a.slug, 'he', a.he.placeName), en: a.en.placeName } : null }
let pages = 0
try {
  const template = readFileSync('dist/index.html', 'utf8')
  for (const p of published) {
    const id = String(p.id)
    if (!/^[\w-]{1,80}$/.test(id)) continue
    mkdirSync(`dist/p/${id}`, { recursive: true })
    writeFileSync(`dist/p/${id}/index.html`, renderLanding(template, p, { origin: ORIGIN, area: areaOf(p), related: published }))
    pages++
  }
} catch (e) { console.warn(`[build-properties] landing pages skipped: ${e.message}`) }
console.log(`[build-properties] ${pages} instant landing pages in dist/p/`)
// The section addresses that show properties (lib/site-routes.js): /en/ and /properties/ · /en/properties/ get the grid too
// (scripts/build-content.mjs wrote them without data). Rendered from the plain template, like the landing pages.
try {
  const base = readFileSync('dist/index.html', 'utf8')   // still the plain template here (the home layer is written next)
  let n = 0
  for (const r of SECTION_ROUTES) for (const lang of ['he', 'en']) {
    const p = r.path[lang]
    if (p === '/' || !(r.id === 'home' || r.id === 'properties')) continue
    mkdirSync(`dist${p}`, { recursive: true })
    writeFileSync(`dist${p}index.html`, renderHome(applyRouteHead(base, r, lang, ORIGIN), published, { route: { id: r.id, lang, path: p, title: r.title[lang], desc: r.desc[lang], alt: { [lang]: r.path[lang === 'en' ? 'he' : 'en'] } } }))
    n++
  }
  console.log(`[build-properties] ${n} section pages re-rendered with the property grid`)
} catch (e) { console.warn(`[build-properties] section pages with properties skipped: ${e.message}`) }
// The homepage's static first screen (hero + property grid), written into index.html itself — after the landing
// pages, which must be rendered from the plain template (they carry their own layer)
try {
  const template = readFileSync('dist/index.html', 'utf8')
  if (!template.includes('id="afik-pre-home"')) writeFileSync('dist/index.html', renderHome(template, published))
  console.log('[build-properties] static first screen written into dist/index.html')
} catch (e) { console.warn(`[build-properties] static first screen skipped: ${e.message}`) }
// Our own properties inside the glossary: three on the hub, and the ones that fit on a term's page (a penthouse on "penthouse")
try {
  let n = 0
  for (const lang of ['he', 'en']) for (const slug of ['', ...GLOSSARY.map(t => t.slug)]) {
    const f = `dist${lang === 'en' ? '/en' : ''}/glossary/${slug ? slug + '/' : ''}index.html`, html = readFileSync(f, 'utf8'), kind = html.match(GLOSSARY_MARK)?.[1]
    if (!kind) continue
    const cards = listingCards(glossaryListings(published, kind), lang)
    writeFileSync(f, html.replace(GLOSSARY_MARK, () => listingsSection(cards, { lang })))
    if (cards) n++
  }
  console.log(`[build-properties] our properties in ${n} glossary pages`)
} catch (e) { console.warn(`[build-properties] glossary listings skipped: ${e.message}`) }
// The live listings of each town, as plain HTML links, into its area page; the plots into the land page (lib/area-listings.js).
const areaDays = {}
try {
  let n = 0
  for (const a of AREAS) {
    const list = listingsFor(a.slug, published)
    if (!list.length) continue
    for (const lang of ['he', 'en']) {
      const f = `dist${lang === 'en' ? '/en' : ''}/areas/${a.slug}/index.html`
      const html = readFileSync(f, 'utf8')
      if (!html.includes(LISTINGS_MARK)) continue
      writeFileSync(f, html.replace(LISTINGS_MARK, () => areaSection(list, { place: placeName(a.slug, lang, a[lang].placeName), lang, origin: ORIGIN })))
      n++
    }
    areaDays[a.slug] = Math.max(...list.map(p => Number(p.updatedAt) || Date.parse(p.updatedAt || p.createdAt || '') || 0))
  }
  const plots = landListings(published)
  if (plots.length) for (const lang of ['he', 'en']) {
    const f = `dist${lang === 'en' ? '/en' : ''}/services/land-for-sale/index.html`
    writeFileSync(f, readFileSync(f, 'utf8').replace(LAND_MARK, (_, at) => `<div id="land-now"${at}><div class="grid">${listingCards(plots, lang)}</div></div>`))
  }
  console.log(`[build-properties] live listings written into ${n} area pages, ${plots.length} plots into the land page`)
} catch (e) { console.warn(`[build-properties] area listings skipped: ${e.message}`) }
// … and every property into "מפת האתר" (/sitemap/, /en/sitemap/)
try {
  const live = published.filter(p => /^[\w-]{1,80}$/.test(String(p.id)) && String(p.title || '').trim())
  if (live.length) for (const lang of ['he', 'en']) {
    const f = `dist${lang === 'en' ? '/en' : ''}/sitemap/index.html`, esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    const li = live.map(p => `<li><a href="/p/${encodeURIComponent(String(p.id))}${lang === 'en' ? '?lang=en' : ''}">${esc(propertyMeta(p, { origin: ORIGIN, lang }).title)}</a></li>`).join('')
    writeFileSync(f, readFileSync(f, 'utf8').replace('<!--allpages-properties-->', () => `<section><h2>${lang === 'en' ? 'Properties' : 'נכסים'}</h2><ul class="allpages">${li}</ul></section>`))
  }
} catch (e) { console.warn(`[build-properties] the all-pages list skipped: ${e.message}`) }
// Every instant property page (/p/<id>) goes into the sitemap (scripts/build-content.mjs wrote the rest)
try {
  let sm = readFileSync('dist/sitemap.xml', 'utf8')
  const day = p => dayOf(p.updatedAt, p.createdAt, p.id) || MOVED
  const urls = published.filter(p => /^[\w-]{1,80}$/.test(String(p.id))).map(p => `  <url><loc>${ORIGIN}/p/${encodeURIComponent(String(p.id))}</loc><lastmod>${day(p)}</lastmod><priority>0.8</priority>${sitemapImages(p)}</url>`)
  // an area page really changed when one of its listings did
  sm = sm.replace(/<url>(?:(?!<\/url>)[\s\S])*?\/areas\/([a-z-]+)\/(?:(?!<\/url>)[\s\S])*?<\/url>/g, (block, slug) => (areaDays[slug] ? block.replace(/<lastmod>([\d-]+)<\/lastmod>/, (m, d) => { const n = new Date(areaDays[slug]).toISOString().slice(0, 10); return `<lastmod>${n > d ? n : d}</lastmod>` }) : block))
  // the pages that show every property: the homes, the properties section, the all-pages map
  const everyProperty = new Set(['/', '/en/', '/properties/', '/en/properties/', '/sitemap/', '/en/sitemap/'].map(p => ORIGIN + p))
  sm = raiseLastmod(sm, newest(published.map(day)), loc => everyProperty.has(loc))
  if (urls.length && !sm.includes(`${ORIGIN}/p/`)) writeFileSync('dist/sitemap.xml', sm.replace('</urlset>', urls.join('\n') + '\n</urlset>'))
  console.log(`[build-properties] sitemap: ${urls.length} property pages added`)
} catch (e) { console.warn(`[build-properties] sitemap property pages skipped: ${e.message}`) }
if (inlineImages) console.warn(`[build-properties] ${inlineImages} photos are stored inline (base64) — re-uploading them makes the list much lighter`)
process.exit(0)   // don't wait on Render requests that are still open
