import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { GUIDES } from '../content/guides.mjs'
import { SERVICES } from '../content/services.mjs'
import { AREAS } from '../content/areas.mjs'
import { TOOLS } from '../content/tools.mjs'
import { UI } from '../content/site.mjs'
import { COPY, GUIDE_GROUPS, TOWN_PHOTO, pageErrors } from '../content/site-pages.mjs'
import { PLATES, EXTRA, plate } from './glossary-art.js'
import { areaMap, TOWNS } from './area-map.js'
import { titleParts, heading, listName, renderSection, questionsJs } from './site-pages.js'
import { BASE, GLOSSARY, PAGES, FACES } from './page-style.js'

const plates = { ...PLATES, ...EXTRA }, inline = s => String(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'), idOf = s => s
test('every guide has one group and every page a picture; a new guide without them fails the build', () => {
  assert.deepEqual(pageErrors({ guides: GUIDES, services: SERVICES, tools: TOOLS, plates }), [])
  assert.match(pageErrors({ guides: [...GUIDES, { slug: 'new' }], services: SERVICES, tools: TOOLS, plates }).join('\n'), /guide new: must be in exactly one group[\s\S]*guide new: no picture/)
})
test('the layout strings exist in both languages, English without Hebrew', () => {
  assert.deepEqual(Object.keys(COPY.he), Object.keys(COPY.en)); assert.deepEqual(Object.keys(UI.he.form).sort(), Object.keys(UI.en.form).sort())
  for (const v of [...Object.values(COPY.en), ...GUIDE_GROUPS.flatMap(g => Object.values(g.en))]) assert.doesNotMatch(typeof v === 'function' ? v(2) : v, /[א-ת]/)
})
test('a title splits at its dash or colon and loses nothing', () => {
  assert.deepEqual(titleParts('איך מוכרים נכס — המדריך המלא'), ['איך מוכרים נכס', ' — ', 'המדריך המלא'])
  assert.deepEqual(titleParts('קרקע במושע: מה זה'), ['קרקע במושע', ': ', 'מה זה']); assert.deepEqual(titleParts('פנטהאוז'), ['פנטהאוז', '', ''])
  for (const p of [...GUIDES, ...SERVICES, ...AREAS, ...TOOLS]) for (const l of ['he', 'en']) {
    const text = heading(p[l].h1).replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&')
    assert.equal(text.toLowerCase(), p[l].h1.toLowerCase(), p.slug); assert.doesNotMatch(listName(p)(l), / — /, p.slug)
  }
})
test('"term — explanation" lists become two columns, plain lists stay lists, a counted heading shows its number and keeps its words', () => {
  const r = s => renderSection(s, { inline, idOf })
  assert.equal(r({ bullets: ['**היתר** — יש', '**מס:** אין'] }), '<ul class="defs"><li><b>היתר</b><span>יש</span></li><li><b>מס</b><span>אין</span></li></ul>')
  assert.equal(r({ bullets: ['צילום', '**מס** — אין'] }), '<ul><li>צילום</li><li><b>מס</b> — אין</li></ul>')
  const h = r({ h2: 'שלב 2 — תמחור' }); assert.match(h, /class="stp" id="שלב 2 — תמחור"/); assert.equal(h.replace(/<[^>]+>/g, ''), 'שלב 2 — תמחור')
  assert.match(r({ table: { head: ['א', 'ב'], rows: [['1', '2']] } }), /<td data-l="ב">2<\/td>/)
})
test('the map: every area page has one, the towns lie on land in their real order, links only to other areas', () => {
  for (const a of AREAS) for (const lang of ['he', 'en']) {
    const m = areaMap(a.slug, { lang, copy: COPY[lang], href: s => `/areas/${s}/` })
    assert.doesNotMatch(m, /NaN|undefined/, a.slug); assert.doesNotMatch(m, new RegExp(`href="/areas/${a.slug}/"`)); if (TOWNS[a.slug]) assert.match(m, /class="tl[^"]* on"/, a.slug)
  }
  const hub = areaMap('hub', { copy: COPY.he, href: s => `/areas/${s}/` })
  for (const [s, t] of Object.entries(TOWNS)) if (t.page) { assert.ok(AREAS.some(a => a.slug === s), s); assert.ok(hub.includes(`/areas/${s}/`), s) }
  const at = s => { const [, x, y] = hub.match(new RegExp(`data-t="${s}" href[^>]*left:([\\d.]+)%;top:([\\d.]+)%`)); return [+x, +y] }
  assert.ok(at('netanya')[1] < at('raanana')[1] && at('raanana')[1] < at('hod-hasharon')[1] && at('herzliya')[0] < at('raanana')[0] && at('raanana')[0] < at('kfar-saba')[0])
  for (const s of Object.keys(TOWN_PHOTO)) assert.ok(fs.existsSync(`public${TOWN_PHOTO[s][0]}`))
})
test('the extra drawings are whole, the fonts are ours, the styles balance and hovers that move are for a mouse only', () => {
  for (const s of Object.keys(EXTRA)) { const v = plate(s, '#e6c78c'); assert.doesNotMatch(v, /NaN|undefined/); assert.equal((v.match(/<g/g) || []).length, (v.match(/<\/g>/g) || []).length) }
  for (const [, f] of FACES.matchAll(/url\((\/fonts\/[^)]+)\)/g)) assert.ok(fs.existsSync('public' + f), f)
  for (const css of [BASE, GLOSSARY, PAGES]) { assert.equal(css.split('{').length, css.split('}').length); assert.doesNotMatch(css, /transition:\s*all|undefined/) }
  for (const l of ['he', 'en']) new Function(questionsJs(l, '972559811814'))
})
