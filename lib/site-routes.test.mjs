import test from 'node:test'
import assert from 'node:assert/strict'
import { SECTION_ROUTES, sectionPath, routeForPath, switchLangPath, canonicalOf, sitemapEntries, applyRouteHead, routeMeta, ORIGIN } from './site-routes.js'
import { readFileSync } from 'node:fs'

test('the primary host is www (the bare domain redirects to it)', () => {
  assert.equal(ORIGIN, 'https://www.afikhanahal.co.il')
})

test('every section has both languages, unique addresses, a title ≤ 70 and a description ≤ 170', () => {
  const seen = new Set()
  for (const r of SECTION_ROUTES) {
    for (const l of ['he', 'en']) {
      assert.ok(r.path[l].startsWith('/') && r.path[l].endsWith('/'), r.id)
      assert.ok(!seen.has(r.path[l]), 'duplicate ' + r.path[l]); seen.add(r.path[l])
      assert.ok(r.title[l] && r.title[l].length <= 70, `${r.id} ${l} title ${r.title[l]?.length}`)
      assert.ok(r.desc[l] && r.desc[l].length >= 50 && r.desc[l].length <= 170, `${r.id} ${l} desc ${r.desc[l]?.length}`)
      if (l === 'en') { assert.ok(r.path.en.startsWith('/en/')); assert.ok(!/[֐-׿]/.test(r.title.en + r.desc.en), r.id + ' English has Hebrew') }
    }
  }
})

test('the section ids are the ones the homepage has', () => {
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
  for (const r of SECTION_ROUTES) assert.ok(app.includes(`id="${r.id}"`) || app.includes(`id:'${r.id}'`), r.id)
})

test('no section address takes a static hub\'s address', () => {
  for (const r of SECTION_ROUTES) for (const l of ['he', 'en']) assert.ok(!/^\/(en\/)?(services|areas|guides|glossary|tools|faq|company|p|api|assets|book|s|sign)\//.test(r.path[l]), r.path[l])
})

test('the address bar → the section and language, with or without the last slash, ignoring the query', () => {
  assert.deepEqual(routeForPath('/process'), { id: 'process', lang: 'he' })
  assert.deepEqual(routeForPath('/process/'), { id: 'process', lang: 'he' })
  assert.deepEqual(routeForPath('/en/contact?utm_source=fb'), { id: 'contact', lang: 'en' })
  assert.deepEqual(routeForPath('/'), { id: 'home', lang: 'he' })
  assert.deepEqual(routeForPath('/en'), { id: 'home', lang: 'en' })
  assert.equal(routeForPath('/services/land-brokerage/'), null)
  assert.equal(routeForPath('/admin-panel'), null)
  assert.equal(sectionPath('properties', 'en'), '/en/properties/')
  assert.equal(sectionPath('nope', 'he'), '/')
  assert.equal(switchLangPath('/process/', 'en'), '/en/process/')
  assert.equal(switchLangPath('/en/about', 'he'), '/about/')
  assert.equal(switchLangPath('/privacy', 'en'), '/en/')
})

test('services / faq point at their hub; the sitemap lists only pages that are their own canonical', () => {
  const svc = SECTION_ROUTES.find(r => r.id === 'services')
  assert.equal(canonicalOf(svc, 'he'), ORIGIN + '/services/')
  assert.equal(canonicalOf(svc, 'en'), ORIGIN + '/en/services/')
  const sm = sitemapEntries('2026-11-18')
  assert.ok(sm.every(e => e.he.startsWith(ORIGIN + '/') && e.en.startsWith(ORIGIN + '/en/')))
  assert.ok(!sm.some(e => /our-services|questions/.test(e.he)))
  assert.ok(sm.some(e => e.he === ORIGIN + '/properties/'))
})

const TPL = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="UTF-8"><title>old</title><meta name="description" content="old" /><meta property="og:title" content="old" /><meta property="og:url" content="https://www.afikhanahal.co.il/" /><link rel="canonical" href="https://www.afikhanahal.co.il/" />
<link rel="alternate" hreflang="he" href="https://www.afikhanahal.co.il/" /><link rel="alternate" hreflang="x-default" href="https://www.afikhanahal.co.il/" /></head><body><div id="root"></div></body></html>`

test('a section page\'s head: its own title, description, canonical, hreflang pair, breadcrumb and the route for the app', () => {
  const r = SECTION_ROUTES.find(x => x.id === 'process')
  const h = applyRouteHead(TPL, r, 'he')
  assert.match(h, /<title>תהליך הליווי/)
  assert.match(h, /<link rel="canonical" href="https:\/\/www\.afikhanahal\.co\.il\/process\/" \/>/)
  assert.match(h, /hreflang="en" href="https:\/\/www\.afikhanahal\.co\.il\/en\/process\/"/)
  assert.equal((h.match(/hreflang=/g) || []).length, 3, 'old hreflang links replaced, not added to')
  assert.match(h, /"BreadcrumbList"/)
  assert.match(h, /window\.__afikRoute=\{"id":"process","lang":"he"\}/)
  assert.match(h, /<html lang="he" dir="rtl">/)
  const en = applyRouteHead(TPL, r, 'en')
  assert.match(en, /<html lang="en" dir="ltr">/)
  assert.match(en, /<meta property="og:url" content="https:\/\/www\.afikhanahal\.co\.il\/en\/process\/" \/>/)
  const faq = applyRouteHead(TPL, SECTION_ROUTES.find(x => x.id === 'faq'), 'he')
  assert.match(faq, /rel="canonical" href="https:\/\/www\.afikhanahal\.co\.il\/faq\/"/)
  assert.ok(!/<\/script>\s*<\/script>/.test(h))
})

test('routeMeta is what the app writes into the tab when the section changes', () => {
  const m = routeMeta('contact', 'en')
  assert.equal(m.path, '/en/contact/')
  assert.match(m.title, /Contact/)
  assert.equal(routeMeta('zzz', 'he').path, '/')
})

test('a property open on the page keeps its own head: canonical /p/<id> and the instant page\'s title', async () => {
  const { propertyHead, ORIGIN } = await import('./site-routes.js')
  assert.deepEqual(propertyHead({ id: 1730000000000, title: 'דירת 4 חדרים', location: 'הוד השרון', neighborhood: 'מגדיאל' }),
    { canonical: `${ORIGIN}/p/1730000000000`, title: 'דירת 4 חדרים | הוד השרון, מגדיאל | אפיק הנחל' })
  assert.equal(propertyHead({ id: 'a b', title: '' }, 'en').canonical, `${ORIGIN}/p/a%20b`)
  assert.equal(propertyHead({ id: 5 }, 'en').title, 'Property for sale | אפיק הנחל')
  assert.equal(propertyHead({ title: 'x' }), null)
  assert.equal(propertyHead(null), null)
  // the same title the instant page is served with (lib/share-page.js), so the head does not change when the app takes over
  const { propertyMeta } = await import('./share-page.js')
  const p = { id: 7, title: 'מגרש', location: 'כפר סבא' }
  assert.equal(propertyHead(p).title, `${propertyMeta(p, { origin: ORIGIN }).title} | אפיק הנחל`)
  assert.equal(propertyHead(p).canonical, propertyMeta(p, { origin: ORIGIN }).url)
})

test('isAppPath: the app own addresses vs a typo that should not be indexed as the homepage', async () => {
  const { isAppPath, SECTION_ROUTES } = await import('./site-routes.js')
  for (const r of SECTION_ROUTES) for (const l of ['he', 'en']) {
    assert.ok(isAppPath(r.path[l]), r.path[l])
    assert.ok(isAppPath(r.path[l].replace(/\/$/, '')), r.path[l] + ' without its slash')
  }
  for (const p of ['/', '/index.html', '/admin-panel', '/admin-panel/', '/admin-panel/leads', '/dashboard', '/privacy', '/privacy/',
    '/accessibility', '/newproperty', '/sell', '/newproperty/abcdefghijklmnop1234', '/book', '/book/', '/booking', '/meet',
    '/s/abcdefgh23', '/sign/abcdefghij_-12', '/p/1791968837258', '/p/1791968837258/some-slug'])
    assert.ok(isAppPath(p), p)
  for (const p of ['/no-such-page-xyz/', '/servcies', '/en/no-such', '/admin', '/p', '/s/', '/s/short', '/wp-login.php', '/properties/x/'])
    assert.ok(!isAppPath(p), p)
})

// vercel.json lists the addresses that get the app; everything else that is not a file is a real 404 (dist/404.html). The two lists must
// stay one: a path the app answers but Vercel doesn't would 404 a signing link, the other way round is a soft 404 again.
test('vercel.json: the app gets exactly the addresses isAppPath knows, any other path is a 404', async () => {
  const { readFileSync } = await import('node:fs')
  const { isAppPath } = await import('./site-routes.js')
  const { rewrites } = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'))
  const app = rewrites.filter(r => r.destination === '/index.html')
  assert.equal(app.length, 1)
  const re = new RegExp('^' + app[0].source + '$')
  const yes = ['/admin-panel', '/admin-panel/', '/admin-panel/leads', '/admin-panel/seo', '/dashboard', '/dashboard/x', '/privacy', '/privacy/', '/accessibility', '/newproperty', '/newproperty/',
    '/newproperty/abcdefghijklmnop1234', '/newproperty/abcdefghijklmnop1234/', '/sell', '/seller-form', '/book', '/book/', '/booking', '/meet', '/s/abcdefgh23', '/s/abcdefgh23/', '/sign/abcdefghij_-12']
  const no = ['/no-such-page/', '/guides/no-such-guide/', '/en/no-such', '/admin-panelx', '/books', '/s/', '/s/short', '/wp-login.php', '/properties/x/', '/assets/old.js', '/newproperty/short', '/sitemap2.xml']
  for (const p of yes) { assert.ok(re.test(p), p); assert.ok(isAppPath(p), p) }
  for (const p of no) { assert.ok(!re.test(p), p); assert.ok(!isAppPath(p), p) }
})
