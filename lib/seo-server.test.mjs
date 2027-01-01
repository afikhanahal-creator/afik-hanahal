import { test } from 'node:test'
import assert from 'node:assert/strict'
import { handleSeo, indexNowList } from './seo-server.js'

// a tiny stand-in for the Supabase query builder: seo_runs rows in memory
function fakeDb() {
  const rows = []; let id = 0
  const q = (table) => {
    const st = { table, filters: [], order: null, limit: null, single: false, range: null }
    const run = () => {
      let r = rows.filter(x => x.table === table && st.filters.every(([k, v, op]) => op === 'lte' ? x[k] <= v : x[k] === v))
      if (st.order) r = [...r].sort((a, b) => b.id - a.id)
      if (st.range) r = r.slice(st.range[0], st.range[1] + 1)
      if (st.limit) r = r.slice(0, st.limit)
      return { data: st.single ? r[0] || null : r, error: null }
    }
    const b = {
      select: () => b, eq: (k, v) => { st.filters.push([k, v]); return b }, lte: (k, v) => { st.filters.push([k, v, 'lte']); return b },
      order: () => { st.order = 1; return b }, limit: n => { st.limit = n; return b }, range: (a, z) => { st.range = [a, z]; return b },
      maybeSingle: () => { st.single = true; return b },
      insert: obj => { rows.push({ table, id: ++id, ...obj }); return Promise.resolve({ error: null }) },
      upsert: obj => { rows.push({ table, id: ++id, ...obj }); return Promise.resolve({ error: null }) },
      delete: () => { const d = { eq: (k, v) => { st.filters.push([k, v]); return d }, lte: (k, v) => { st.filters.push([k, v, 'lte']); const keep = run().data; for (const x of keep) rows.splice(rows.indexOf(x), 1); return Promise.resolve({ error: null }) } }; return d },
      then: (ok, fail) => Promise.resolve(run()).then(ok, fail),
    }
    return b
  }
  return { rows, from: q }
}
const resOf = () => { const r = { code: 0, body: null, status(c) { r.code = c; return r }, json(b) { r.body = b; return r } }; return r }
const page = (u, t, o = {}) => ({ u, s: 200, sm: true, t, d: 'd', r: 'index, follow', ...o })

test('seo-report: the first run sends every indexable address to IndexNow, the next only what changed', async () => {
  const client = fakeDb()
  const deps = { client, isAdmin: () => false, keyOk: k => k === 'K' }
  const call = async (body, key = 'K') => { const r = resOf(); await handleSeo({ method: 'POST', headers: { authorization: `Bearer ${key}` }, body, query: {} }, r, 'seo-report', deps); return r }
  assert.equal((await call({ kind: 'crawl', pages: [] }, 'wrong')).code, 401)
  // an empty key reaches the server as the bare word "Bearer" (fetch trims the space) — it is an empty key, not the key "Bearer"
  let seen
  await handleSeo({ method: 'POST', headers: { authorization: 'Bearer' }, body: { kind: 'crawl', pages: [] }, query: {} }, resOf(), 'seo-report', { ...deps, keyOk: k => { seen = k; return false } })
  assert.equal(seen, undefined)
  const a = await call({ kind: 'crawl', summary: { score: 90 }, pages: [page('/a', 'A'), page('/b', 'B'), page('/c', 'C', { r: 'noindex' })], issues: [] })
  assert.equal(a.code, 200)
  assert.deepEqual(a.body.indexNow.sort(), ['/a', '/b'])
  const b = await call({ kind: 'crawl', summary: { score: 92 }, pages: [page('/a', 'A2'), page('/b', 'B'), page('/d', 'D')], issues: [{ code: 'thin', url: '/d' }] })
  assert.deepEqual(b.body.indexNow.sort(), ['/a', '/d'])
  assert.equal(b.body.newIssues, 1)
  const stored = client.rows.filter(r => r.table === 'seo_runs')
  assert.equal(stored.length, 2)
  assert.equal(stored[1].summary.changes, 3)   // /a's title, /d new, /c gone
})

test('seo-runs is for the admin only; seo-ai-check lists the questions to the agent', async () => {
  const client = fakeDb()
  const r1 = resOf(); await handleSeo({ method: 'GET', headers: {}, body: {}, query: {} }, r1, 'seo-runs', { client, isAdmin: () => false, keyOk: () => true })
  assert.equal(r1.code, 401)
  const r2 = resOf(); await handleSeo({ method: 'GET', headers: {}, body: {}, query: {} }, r2, 'seo-runs', { client, isAdmin: () => true, keyOk: () => false })
  assert.equal(r2.code, 200); assert.equal(r2.body.latest, null); assert.ok(r2.body.questions.length >= 5)
  const r3 = resOf(); await handleSeo({ method: 'POST', headers: { authorization: 'Bearer K' }, body: { list: true }, query: {} }, r3, 'seo-ai-check', { client, isAdmin: () => false, keyOk: k => k === 'K' })
  assert.ok(r3.body.questions.every(q => q.id && q.q))
  // saving the list needs the admin
  const r4 = resOf(); await handleSeo({ method: 'POST', headers: { authorization: 'Bearer K' }, body: { queries: [{ q: 'שאלה חדשה' }] }, query: {} }, r4, 'seo-ai-check', { client, isAdmin: () => false, keyOk: k => k === 'K' })
  assert.equal(r4.code, 401)
})

test('seo-ai-check: without an admin session a question asked in the last 6 days is not asked again (each one costs a Claude call)', async () => {
  const client = fakeDb()
  client.rows.push({ table: 'seo_runs', id: 1, kind: 'ai', at: new Date(Date.now() - 864e5).toISOString(), summary: { id: 'q1', mentioned: true, cited: false } })
  const r = resOf()
  await handleSeo({ method: 'POST', headers: { authorization: 'Bearer K' }, body: { id: 'q1' }, query: {} }, r, 'seo-ai-check', { client, isAdmin: () => false, keyOk: k => k === 'K' })
  assert.equal(r.body.skipped, 'recent'); assert.equal(r.body.mentioned, true)
})

test('indexNowList keeps only indexable sitemap pages', () => {
  assert.deepEqual(indexNowList({ first: false, changes: [{ kind: 'title', url: '/x' }, { kind: 'gone', url: '/y' }, { kind: 'robots', url: '/x' }] }, [page('/x', 'X')]), ['/x'])
})

test('seo-ga: the agent stores a weekly Analytics snapshot; reading it live is for the admin', async () => {
  const client = fakeDb()
  const sum = { range: {}, organic: { sessions: 5 }, aiTotal: { sessions: 1 }, landing: [{ path: '/' }] }
  const deps = { client, isAdmin: () => false, keyOk: k => k === 'K', seoReportImpl: async () => ({ configured: true, property: '1', ...sum }) }
  const r = resOf(); await handleSeo({ method: 'POST', headers: { authorization: 'Bearer K' }, body: { snapshot: true }, query: {} }, r, 'seo-ga', deps)
  assert.equal(r.body.ok, true); assert.equal(r.body.landing, 1)
  const row = client.rows.find(x => x.kind === 'ga')
  assert.equal(row.summary.organic.sessions, 5); assert.equal(row.summary.property, undefined)
  const r2 = resOf(); await handleSeo({ method: 'GET', headers: {}, body: {}, query: {} }, r2, 'seo-ga', deps)
  assert.equal(r2.code, 401)
  const r3 = resOf(); await handleSeo({ method: 'POST', headers: { authorization: 'Bearer K' }, body: { snapshot: true }, query: {} }, r3, 'seo-ga', { ...deps, seoReportImpl: async () => ({ configured: false }) })
  assert.equal(r3.body.configured, false); assert.equal(client.rows.filter(x => x.kind === 'ga').length, 1)
})

test('seo-mcp and seo-ask: closed without a login; the agent\'s key may only run the fixed test question', async () => {
  const call = async (path, o, deps) => { const r = resOf(); await handleSeo({ method: 'POST', headers: { authorization: 'Bearer K' }, body: {}, query: {}, ...o }, r, path, { client: fakeDb(), isAdmin: () => false, keyOk: () => false, ...deps }); return r.code }
  assert.equal(await call('seo-mcp', { method: 'GET' }), 401)
  assert.equal(await call('seo-ask', { body: { q: 'מה חדש?' } }), 401)
  assert.equal(await call('seo-ask', { body: { q: 'מה חדש?' } }, { keyOk: () => true }), 401)
  assert.equal(await call('seo-ask', { method: 'GET' }, { isAdmin: () => true }), 405)
})
