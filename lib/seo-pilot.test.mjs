import test from 'node:test'
import assert from 'node:assert/strict'
import * as P from './seo-pilot.js'
import { runPilot, pilotAct, pilotView, KEY } from './seo-pilot-server.js'
import { liveForBuild } from './seo-live.js'

const U = 'https://www.afikhanahal.co.il', NOW = Date.parse('2027-03-01T04:00:00Z'), DAY = 864e5
const q = (key, page, impressions, clicks, position, more = {}) => ({ key, page: U + page, impressions, clicks, position, ctr: clicks / impressions * 100, ...more })
const gsc = {
  totals: { clicks: 90, impressions: 18973, position: 28.4 }, prevTotals: {},
  queries: [q('building supervisor', '/en/glossary/supervisor/', 300, 1, 8, { prevPosition: 8 }), q('בדיקת קרקע חקלאית', '/guides/land-due-diligence-checklist/', 40, 0, 14), q('אפיק הנחל', '/guides/how-to-sell-land/', 90, 20, 6), q('דירות', '/', 90, 0, 12), q('מס שבח', '/glossary/capital-gains-tax/', 60, 0, 19, { prevPosition: 11 })],
  pages: [{ key: U + '/en/glossary/supervisor/', impressions: 300, clicks: 1, position: 8 }, { key: 'https://afikhanahal.co.il/en/glossary/supervisor/', impressions: 24, clicks: 0, position: 8 }, { key: U + '/guides/land-due-diligence-checklist/', impressions: 391, clicks: 2, position: 47 }, { key: U + '/', impressions: 500, clicks: 1, position: 3 }],
}
const crawl = [['/guides/land-due-diligence-checklist/', 'בדיקת קרקע לפני שמוכרים או קונים'], ['/guides/how-to-sell-land/', 'איך מוכרים קרקע'], ['/en/glossary/supervisor/', 'Building supervisor']].map(([u, t]) => ({ u: U + u, t, h1: t }))

test('page keys: content pages only, both hosts and languages', () => {
  assert.equal(P.pageKey(U + '/en/guides/how-to-sell-land/'), 'guide/how-to-sell-land/en'); assert.equal(P.pageKey('https://afikhanahal.co.il/glossary/tabu/'), 'glossary/tabu/he')
  for (const u of ['/', '/guides/', '/p/1', '/properties/', '/605-Havatzelet-HaSharon-Netanya/']) assert.equal(P.pageKey(U + u), '')
  assert.equal(P.keyPath('service/land-for-sale/en'), '/en/services/land-for-sale/')
})
test('targets: what is seen and not clicked, never the homepage, our own name, or a page that rests', () => {
  const t = P.snippetTargets(gsc, [], NOW); assert.deepEqual(t.map(x => x.key), ['glossary/supervisor/en']); assert.equal(t[0].impressions, 324)
  const mine = [{ kind: 'links', key: 'glossary/supervisor/en', status: 'live', at: new Date(NOW - 5 * DAY).toISOString(), text: { from: [] } }]
  assert.equal(P.snippetTargets(gsc, mine, NOW).length, 1)   // a link to it doesn't stop a title
  assert.equal(P.snippetTargets(gsc, [{ ...mine[0], kind: 'snippet' }], NOW).length, 0)
  assert.equal(P.snippetTargets(gsc, [], NOW, { 'glossary/supervisor/en': '2027-04-01' }).length, 0)
  const a = P.answerTargets(gsc, { crawl, now: NOW }).map(x => x.query); assert.ok(a.includes('בדיקת קרקע חקלאית')); assert.ok(!a.includes('אפיק הנחל') && !a.includes('דירות'))
  const l = P.linkTargets(gsc, { crawl, index: [{ u: U + '/guides/how-to-sell-land/', g: 'unknown' }], now: NOW }); assert.equal(l[0].key, 'guide/how-to-sell-land/he'); assert.deepEqual(l[0].from, ['guide/land-due-diligence-checklist/he'])
})
test('the checks: no invented number, no promise, lengths, language, the search in the title', () => {
  const ok = { title: 'בדיקת קרקע חקלאית: מה בודקים לפני שקונים', desc: 'רשימת הבדיקות לפני קנייה של קרקע: הבעלות, הייעוד, התוכניות והחובות, ומי עושה כל בדיקה. כולל השאלות לעורך הדין.' }, o = { lang: 'he', source: 'קרקע חקלאית 45 ימים', query: 'בדיקת קרקע חקלאית' }
  assert.deepEqual(P.checkSnippet(ok, o), [])
  assert.match(P.checkSnippet({ ...ok, desc: ok.desc + ' תוך 30 יום.' }, o).join(), /30/); assert.deepEqual(P.checkSnippet({ ...ok, desc: ok.desc + ' תוך 45 ימים.' }, o), [])
  assert.match(P.checkSnippet({ ...ok, title: 'הכי טוב: בדיקת קרקע חקלאית בישראל' }, o).join(), /ניסוח/); assert.match(P.checkSnippet({ ...ok, title: 'Agricultural land checks in Israel' }, o).join(), /השפה/); assert.match(P.checkSnippet({ ...ok, title: 'מה כדאי לדעת לפני שקונים נכס' }, o).join(), /החיפוש/)
  const a = 'הבדיקה מתחילה בנסח הטאבו ובייעוד הקרקע, וממשיכה בתוכניות שחלות עליה. לפני חתימה עורך הדין בודק את הבעלות ואת החובות.'
  assert.deepEqual(P.checkAnswer({ q: 'איך בודקים קרקע חקלאית לפני קנייה?', a }, { lang: 'he', source: '', faq: ['מה זה טאבו?'] }), []); assert.match(P.checkAnswer({ q: 'מה זה טאבו?', a }, { lang: 'he', faq: ['מה זה טאבו?'] }).join(), /כבר/); assert.ok(P.checkAnswer({ q: 'איך בודקים קרקע חקלאית?', a: a + ' <b>' }, { lang: 'he' }).length)
})
test('the verdict: helped, did worse, or an honest "no clear difference"', () => {
  const b = { clicks: 2, impressions: 400, position: 8 }
  assert.equal(P.verdict('snippet', b, { clicks: 9, impressions: 400, position: 8 }).status, 'worked'); assert.equal(P.verdict('snippet', b, { clicks: 3, impressions: 420, position: 8 }).status, 'same')
  assert.equal(P.verdict('snippet', { clicks: 8, impressions: 400, position: 8 }, { clicks: 1, impressions: 400, position: 8 }).status, 'reverted'); assert.equal(P.verdict('snippet', b, { clicks: 0, impressions: 300, position: 17 }).status, 'reverted'); assert.equal(P.verdict('snippet', b, { clicks: 0, impressions: 20, position: 8 }).few, true)
  assert.equal(P.verdict('links', null, { clicks: 0, impressions: 30, position: 40 }).status, 'worked'); assert.equal(P.verdict('answer', b, b).status, 'same')
})
test('the build: the newest title wins, answers and links are added once, nonsense is left out', () => {
  const at = n => new Date(NOW + n).toISOString(), sn = (t, n, status = 'live') => ({ kind: 'snippet', key: 'guide/a/he', status, at: at(n), text: { title: t, desc: 'ת'.repeat(90) } })
  const live = P.liveFile([sn('ישן', 1), sn('חדש', 2), sn('בוטל', 3, 'undone'), { kind: 'answer', key: 'guide/a/he', status: 'queued', at: at(1), text: { q: 'שאלה?', a: 'תשובה' } }, { kind: 'links', key: 'guide/b/he', status: 'live', at: at(1), text: { from: ['guide/a/he', 'glossary/t/he'] } }])
  assert.equal(live.snippets['guide/a/he'].title, 'חדש')
  const pages = [{ type: 'guide', slug: 'a', updated: '2026-01-01', he: { faq: [] }, en: {}, related: { guides: ['c'] } }, { type: 'guide', slug: 'b', he: {}, en: {} }, { type: 'glossary', slug: 't', he: {}, en: {} }]
  const d = P.applyLive(pages, { ...live, faq: { ...live.faq, 'guide/none/he': [{ q: 'x', a: 'y' }] } })
  assert.deepEqual([Object.keys(d.snippets).length, d.faq, d.links], [1, 1, 2]); assert.deepEqual(pages[0].related.guides, ['c', 'b']); assert.equal(pages[0].updated, '2027-03-01'); assert.deepEqual(P.applyLive([], null || {}).links, 0)
})
test('recommendations: the best first, done ones rest, every number from the data', () => {
  const ai = [1, 2].map(i => ({ summary: { id: `q${i}`, q: 'מה בודקים לפני שקונים קרקע', mentioned: false, competitors: ['x.co.il'] } }))
  const o = { gsc, crawl, index: { counts: { checked: 200, in: 101, total: 204 } }, ai, links: [{ site: 'B144', why: 'a', action: 'b', pr: 'P3' }], keywords: [{ kw: 'z', status: 'gap', pr: 'P2' }], issues: [{ code: 'x', sev: 'P0' }], now: NOW }
  const r = P.recommend(o), ids = r.map(x => x.id); assert.equal(ids[0], 'issue:x'); for (const i of ['index', 'ai:x.co.il', 'link:B144', 'gap:z', 'fall:מס שבח']) assert.ok(ids.includes(i), i)
  assert.match(r.find(x => x.id === 'index').he.t, /99/); assert.ok(!P.recommend({ ...o, marks: { index: { as: 'done', at: new Date(NOW - DAY).toISOString() } } }).some(x => x.id === 'index'))
})

// ── the whole pass, with a table in memory, pages in memory and a writer that answers ───────────────────────────────
const html = (t, faq = [], links = '') => `<html><head><title>${t}</title><meta name="description" content="old"></head><body><article><h1>${t}</h1><p>קרקע חקלאית building supervisor text 45</p>${links}${faq.map(x => `<details><summary>${x}</summary><div>a</div></details>`).join('')}</article></body></html>`
function world() {
  const settings = {}, hooks = [], pages = {}
  const client = { from: t => { let key = '', kind = ''; const b = { select: () => b, eq: (k, v) => { if (k === 'key') key = v; else kind = v; return b }, order: () => b, limit: async () => ({ data: kind === 'crawl' ? [{ pages: crawl, issues: [] }] : [] }), maybeSingle: async () => ({ data: settings[key] ? { value: structuredClone(settings[key]) } : null }), upsert: async r => { settings[r.key] = structuredClone(r.value); return {} } }; return b } }
  const fetchImpl = async (u, o) => { if (o?.method === 'POST') { hooks.push(u); return { ok: true } } const p = new URL(u).pathname; return { ok: true, text: async () => pages[p] || html(p) } }
  const ask = async ({ schema }) => ({ data: schema.properties.ideas ? { ideas: [{ title: 'לבקש ביקורות', why: 'יש 99999 הופעות', do: 'לשלוח קישור', who: 'you' }, { title: 'לבקש ביקורות מלקוחות', why: 'הופעות בלי לחיצות', do: 'לשלוח ללקוחות קישור', who: 'you' }] } : schema.properties.question ? { skip: false, reason: '', question: 'איך בודקים קרקע חקלאית לפני קנייה?', answer: 'הבדיקה מתחילה בנסח הטאבו ובייעוד הקרקע, וממשיכה בתוכניות שחלות עליה. לפני חתימה עורך הדין בודק את הבעלות ואת החובות.' } : { title: 'Building supervisor in Israel: what the job covers', description: 'What a building supervisor checks on site, who hires one, and the questions to ask before you sign. A plain guide in English.', why: 'הכותרת מתחילה במה שמחפשים' } })
  const run = (now, more = {}) => runPilot({ client, gscReport: async () => gsc, hook: 'https://hook', fetchImpl, ask, now, notify: null, ...more })
  return { settings, hooks, pages, client, fetchImpl, run, st: () => settings[KEY] }
}
test('a pass: a title goes out by itself, an answer waits, the site is asked to rebuild once, then it is checked and measured', async () => {
  const w = world(); w.settings.seo_index = { urls: { [U + '/guides/how-to-sell-land/']: { g: 'unknown' } } }
  const dry = await w.run(NOW, { dry: true }); assert.equal(w.st(), undefined); assert.ok(dry.snippet.length)
  const r = await w.run(NOW); assert.deepEqual([r.did.snippet, r.did.answer, r.did.links, r.did.ideas, r.deploy], [1, 1, 1, 1, 'sent'], JSON.stringify(r))
  const by = k => w.st().items.find(i => i.kind === k); assert.equal(by('snippet').status, 'queued'); assert.equal(by('answer').status, 'waiting'); assert.equal(by('snippet').was.title, '/en/glossary/supervisor/')
  await w.run(NOW + DAY); assert.equal(by('snippet').status, 'queued', 'not on the page yet, so not "live"'); { const k = w.st().items.map(i => i.kind + i.key); assert.equal(new Set(k).size, k.length, 'nothing twice') }
  w.pages['/en/glossary/supervisor/'] = html(by('snippet').text.title); await w.run(NOW + 2 * DAY); assert.equal(by('snippet').status, 'live')
  const act = await pilotAct(w.client, { op: 'approve', id: by('answer').id, text: { q: 'איך בודקים קרקע חקלאית?' } }, { who: 'דנה', hook: 'https://hook', fetchImpl: w.fetchImpl, now: NOW + 2 * DAY + 2 * 3600e3 }); assert.equal(act.ok, true); assert.equal(by('answer').text.q, 'איך בודקים קרקע חקלאית?'); assert.equal(act.deploy, 'sent')
  assert.ok((await pilotAct(w.client, { op: 'approve', id: by('answer').id })).error)
  await w.run(NOW + 33 * DAY); assert.equal(by('snippet').status, 'same')
  const u = await pilotAct(w.client, { op: 'undo', id: by('snippet').id }, { hook: '', now: NOW + 34 * DAY }); assert.equal(u.ok, true); assert.equal(by('snippet').status, 'undone'); assert.deepEqual(P.liveFile(w.st().items).snippets, {})
  const v = await pilotView(w.client, NOW); assert.ok(v.recs.length && v.history.length && v.log.length)
})
test('switched off it only recommends; without Google it says why; a text that fails the checks is never published', async () => {
  const w = world(); await pilotAct(w.client, { op: 'settings', settings: { on: false } }); const r = await w.run(NOW); assert.equal(r.off, true); assert.equal(w.st().items.length, 0); assert.ok(w.st().recs.length)
  const x = world(); assert.equal((await x.run(NOW, { gscReport: async () => ({ setup: { why: 'expired' } }) })).why, 'expired')
  const y = world(); await y.run(NOW, { ask: async ({ schema }) => ({ data: schema.properties.title ? { title: 'The best building supervisor in Israel, guaranteed', description: 'x'.repeat(100), why: '' } : { skip: true, reason: 'כבר כתוב', question: '', answer: '', ideas: [] } }) })
  assert.ok(y.st().items.filter(i => i.kind !== 'links').every(i => i.status === 'dismissed')); assert.deepEqual(P.liveFile(y.st().items.filter(i => i.kind !== 'links')), { snippets: {}, faq: {}, links: {} })
})
test('a page a person edited this month is left alone', async () => {
  const w = world(); w.pages['/en/glossary/supervisor/'] = html('Building supervisor') + '<script type="application/ld+json">{"dateModified":"2027-02-20"}</script>'; const r = await w.run(NOW); assert.equal(r.did.snippet, 0, JSON.stringify(r.did)); assert.ok(!w.st().items.some(i => i.key === 'glossary/supervisor/en'))
})
test('a slow answer from Vercel still counts as asked; a refusal does not', async () => {
  for (const [err, want] of [[Object.assign(new Error('x'), { name: 'TimeoutError' }), 'sent'], [new Error('down'), 'hook down']]) { const w = world(), f = async (u, o) => { if (o?.method === 'POST') throw err; return w.fetchImpl(u, o) }; const r = await w.run(NOW, { fetchImpl: f }); assert.equal(r.deploy, want); assert.equal(w.st().items.some(i => i.dirty), want !== 'sent') }
})
test('the build falls back to what the last deploy showed', async () => {
  const last = { snippets: { a: 1 } }; const r = await liveForBuild({ url: 'https://db', key: 'k', fetchImpl: async u => (u.startsWith('https://db') ? { ok: false } : { ok: true, headers: new Map([['content-type', 'application/json']]), json: async () => last }) }); assert.deepEqual(r, { from: 'last deploy', live: last })
})
