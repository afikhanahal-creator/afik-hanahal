import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { renderHome, cardImage, siteOrder } from './home-page.js'

const tpl = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
const props = [
  { id: 'a1', title: 'מגרש בתל מונד', location: 'תל מונד', category: 'land', type: 'מגרש', dunams: '1.2', price: '2,500,000', images: ['https://abc.supabase.co/storage/v1/object/public/property-media/a1/1.jpg?x=1'], published: true, sortOrder: 2 },
  { id: 'a2', title: 'דירה בהוד השרון', location: 'הוד השרון', neighborhood: 'רמת הדר', category: 'apartments', rooms: '4', size: '110', floor: '3', price: '3,150,000', published: true, sortOrder: 1 },
  { id: 'a3', title: 'חדש בלי מיון', category: 'rentals', txType: 'rent', price: '6,500', createdAt: '2026-09-20T00:00:00Z', published: true },
  { id: 'h1', title: 'מוסתר', published: false },
]

test('card helpers match the app', () => {
  // Straight from Supabase through the image CDN (never the /media function proxy), same string as the app's thumbImg
  assert.equal(cardImage(props[0].images[0]), 'https://wsrv.nl/?url=https%3A%2F%2Fabc.supabase.co%2Fstorage%2Fv1%2Fobject%2Fpublic%2Fproperty-media%2Fa1%2F1.jpg&w=600&q=72&output=webp&we')
  assert.equal(cardImage('https://res.cloudinary.com/x/image/upload/v1/a.jpg'), 'https://res.cloudinary.com/x/image/upload/w_600,q_auto:good,f_auto/v1/a.jpg')
  assert.equal(cardImage('data:image/png;base64,x'), '')
  assert.deepEqual(siteOrder(props).map(p => p.id), ['a3', 'h1', 'a2', 'a1'])
})

test('static first screen: hero + grid in both languages, cards link to the instant pages', () => {
  const html = renderHome(tpl, props, { maxCards: 2 })
  assert.ok(html.includes('<div id="afik-pre-home"'))
  assert.ok(html.indexOf('<div id="afik-pre-home"') < html.indexOf('<div id="root">'), 'the layer sits before the app root')
  assert.ok(html.includes('הבית הבא שלכם') && html.includes('Your Next Home'), 'both languages present')
  assert.ok(html.includes('הכל<i>3</i>') && html.includes('All<i>3</i>'), 'hidden property not counted')
  assert.equal((html.match(/<article class="pc"/g) || []).length, 4, '2 cards × 2 languages')
  assert.ok(html.includes('<h3><a href="/p/a3"') && html.includes('<h3><a href="/p/a2"') && !html.includes('<h3><a href="/p/a1"'), 'site order, capped')
  assert.ok(html.includes('src="/media/property-media/a1/1.jpg"') === false, 'a1 is beyond the cap')
  assert.ok(html.includes('<span>4 חדרים</span><span>קומה 3</span><span>110 מ״ר</span>') && html.includes('3,150,000 ₪') && html.includes('₪6,500 / month'), 'facts and prices read as in the app')
  assert.match(html, /class="h-feat l-he" href="\/p\/a1"/, 'the opening shows the first property that has a photo')
  assert.ok(html.includes('<style id="sx-css">'), "the site's stylesheet, once: the app doesn't add its own")
  assert.ok(html.includes('(3)</a>'), 'the "all properties" link shows the total')
  assert.ok(html.includes('var P="/"') && html.includes("if(n!==P||/[?&](p|cms-preview)=/.test(location.search))return;"), 'homepage only, never in the admin preview')
  // the layer waits for Rubik like the app (index.html's reveal) — it used to force the page visible in the fallback font
  assert.ok(!html.includes('html[data-pre-home]{opacity:1!important}'))
  // the SPA is intact
  assert.ok(html.includes('<div id="root">') && /<script type="module"[^>]*src="\/src\/main\.jsx"/.test(html))
  assert.ok(html.indexOf('<meta name="viewport"') < html.indexOf('#afik-pre-home{display:none}'))
})

test('static first screen: no properties → no grid, still a hero', () => {
  const html = renderHome(tpl, [])
  assert.ok(html.includes('<div id="afik-pre-home"') && !html.includes('class="pc"') && !html.includes('class="h-tabs'))
})

test('a section address paints its own first screen, in its own language, only on that address', async () => {
  const { SECTION_ROUTES } = await import('./site-routes.js')
  const tpl = '<html><head><meta name="viewport" content="width=device-width"></head><body><div id="root"></div></body></html>'
  const r = SECTION_ROUTES.find(x => x.id === 'about')
  const he = renderHome(tpl, [], { route: { id: r.id, lang: 'he', path: r.path.he, title: r.title.he, desc: r.desc.he } })
  assert.ok(he.includes('var P="/about/"'), 'only on /about/')
  assert.ok(he.includes('class="ph-sec"') && !he.includes('class="h-hero"') && !he.includes('id="ph-properties"'), 'the section, not the hero / grid')
  assert.ok(he.includes('/book?ref=section_about'), 'the booking link names the section')
  const en = renderHome(tpl, [], { route: { id: r.id, lang: 'en', path: r.path.en, title: r.title.en, desc: r.desc.en } })
  assert.ok(en.includes("setAttribute('data-pre-lang','en')") && en.includes('var en=1') && en.includes('href="/en/"') && !/[\u0590-\u05FF]/.test(en.slice(en.indexOf('<section class="ph-sec"'), en.indexOf('class="ldg"'))), 'English address, English text')
  const props = renderHome(tpl, [{ id: 7, title: 'מגרש', published: true }], { route: { id: 'properties', lang: 'he', path: '/properties/', title: 't', desc: 'd' } })
  assert.ok(props.includes('id="ph-properties"') && !props.includes('class="h-hero"') && props.includes('href="/p/7"'), '/properties/ = the grid')
})

test('static first screen: every link is a real address (the hero button was href="[object Object]" — found by the SEO agent)', () => {
  for (const html of [renderHome(tpl, props, { maxCards: 1 }), renderHome(tpl, props, { maxCards: 1, route: { id: 'properties', lang: 'en' } })]) {
    assert.ok(!html.includes('[object'), 'no object stringified into the page')
  }
  assert.match(renderHome(tpl, props, { maxCards: 1 }), /class="btn btn-g l-he" href="\/properties\/"/)
})

test('static first screen: the land hub links the area / service / guide pages in both languages', () => {
  const html = renderHome(tpl, props, { maxCards: 2 })
  assert.ok(html.includes('href="/areas/hod-hasharon/"'), 'Hebrew area link')
  assert.ok(html.includes('href="/en/areas/hod-hasharon/"'), 'English area link')
  assert.ok(html.includes('href="/services/land-for-sale/"') && html.includes('href="/guides/hod-hasharon-1202-land/"'))
  const en = renderHome(tpl, props, { route: { id: 'home', lang: 'en', path: '/en/', title: 't', desc: 'd' } })
  assert.ok(en.includes('href="/en/areas/kfar-saba/"') && !en.includes('href="/areas/kfar-saba/"'), 'one language on /en/')
})

test('a sold listing leaves the page (unless the office shows it), two projects make the strip', () => {
  const x = [{ id: 1, category: 'projects', type: 'פרויקט חדש', title: 'א', images: ['https://x/1.jpg'] }, { id: 2, category: 'projects', type: 'פרויקט חדש', title: 'ב', images: ['https://x/2.jpg'] }, { id: 3, title: 'ג', status: 'נמכר' }, { id: 4, title: 'ד', status: 'הושכר', showSold: true }]
  const html = renderHome(tpl, x)
  assert.ok(!html.includes('/p/3"') && html.includes('/p/4"') && html.includes('הכל<i>3</i>'))
  assert.equal((html.match(/class="h-prj /g) || []).length, 2, 'one a language')
  assert.ok(!renderHome(tpl, x.slice(1)).includes('class="h-prj '))
})
