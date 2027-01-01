import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { MCP_URL, _reset, cleanRead, findSite, mcpStatus, readResult, readSearch, topRows } from './gsc-mcp.js'
import { askHistory, askSearch } from './seo-ask.js'

beforeEach(_reset)
const SITE = 'sc-domain:afikhanahal.co.il'
const sites = { siteEntry: [{ siteUrl: 'https://other.co.il/', permissionLevel: 'siteOwner' }, { siteUrl: SITE, permissionLevel: 'siteOwner' }] }
const data = { rows: [{ keys: ['מגרשים'], clicks: 3, impressions: 90, ctr: 0.0333, position: 11.26 }, { keys: ['tabu'], clicks: 1, impressions: 400, ctr: 0.0025, position: 14 }] }
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
// google({ mcp: false }) = the MCP address is gone, only the official API answers
const google = ({ mcp = true, api = true } = {}) => {
  const seen = []
  const f = async (url, o = {}) => {
    const body = o.body ? JSON.parse(o.body) : null; seen.push({ url, body, auth: o.headers.Authorization })
    if (url === MCP_URL) {
      if (!mcp) return new Response('<html>404</html>', { status: 404 })
      if (body.method === 'tools/list') return reply({ result: { tools: [{ name: 'query' }, { name: 'sites_list' }] } })
      return reply({ result: { content: [{ type: 'text', text: JSON.stringify(body.params.name === 'sites_list' ? sites : data) }] } })
    }
    if (!api) return reply({ error: { message: 'down' } }, 503)
    return reply(/searchAnalytics/.test(url) ? data : sites)
  }
  return Object.assign(f, { seen })
}
const ask = { startDate: '2026-12-01', endDate: '2026-12-28', dimensions: ['query'] }

test('a tool answer is read, an error is never read as "no rows"', () => {
  assert.deepEqual(readResult({ result: { content: [{ type: 'text', text: '{"rows":[]}' }] } }), { rows: [] })
  assert.deepEqual(readResult({ result: { structuredContent: { rows: [1] }, content: [] } }), { rows: [1] })
  assert.throws(() => readResult({ error: { message: 'no' } }), /no/)
  assert.throws(() => readResult({ result: { isError: true, content: [{ type: 'text', text: 'denied' }] } }), /denied/)
  assert.throws(() => readResult({ result: { content: [{ type: 'text', text: 'oops' }] } }), /JSON/)
})

test('a request is cleaned, and the site can never be named in it', () => {
  const c = cleanRead({ ...ask, siteUrl: 'https://other.co.il/', dimensions: ['query', 'NOPE', 'page'], filters: [{ dimension: 'page', operator: 'contains', expression: '/areas/' }], scope: 'GENERATIVE_AI', rows: 900, orderBy: 'impressions' })
  assert.deepEqual(c.body, { startDate: ask.startDate, endDate: ask.endDate, dimensions: ['QUERY', 'PAGE'], rowLimit: 1000, dimensionFilterGroups: [{ groupType: 'AND', filters: [{ dimension: 'PAGE', operator: 'CONTAINS', expression: '/areas/' }] }], scope: 'GENERATIVE_AI' })
  assert.equal(c.rows, 50)
  assert.ok(cleanRead({ startDate: 'yesterday', endDate: '2026-12-01' }).error)
  assert.ok(cleanRead({ startDate: '2026-12-09', endDate: '2026-12-01' }).error)
  assert.ok(cleanRead({ ...ask, filters: [{ dimension: 'DATE', expression: 'x' }] }).error)
})

test('rows come in the order asked for, days in time order', () => {
  assert.deepEqual(topRows(data.rows, { orderBy: 'impressions', rows: 1, dimensions: ['QUERY'] }), [{ keys: ['tabu'], clicks: 1, impressions: 400, ctr: 0.25, position: 14 }])
  assert.deepEqual(topRows([{ keys: ['2026-12-02'] }, { keys: ['2026-12-01'] }], { dimensions: ['DATE'] }).map(r => r.keys[0]), ['2026-12-01', '2026-12-02'])
})

test('the MCP answers with the office login; when it is gone the official API does, and the MCP is left alone for a while', async () => {
  const on = google()
  assert.deepEqual(await findSite('T', on), { site: SITE, via: 'mcp' })
  const r = await readSearch('T', SITE, ask, on)
  assert.equal(r.via, 'mcp'); assert.equal(r.found, 2)
  assert.equal(on.seen.at(-1).body.params.arguments.siteUrl, SITE); assert.equal(on.seen.at(-1).auth, 'Bearer T')
  const off = google({ mcp: false })
  assert.equal((await readSearch('T', SITE, ask, off)).via, 'api')
  assert.equal((await readSearch('T', SITE, ask, off)).rows.length, 2)
  assert.equal(off.seen.filter(x => x.url === MCP_URL).length, 1)
  await assert.rejects(readSearch('T', SITE, ask, google({ mcp: false, api: false })), /503/)
})

test('the status names each link on its own', async () => {
  assert.equal((await mcpStatus(null)).why, 'start')
  assert.equal((await mcpStatus({ expired: true, email: 'a' })).why, 'expired')
  const ok = await mcpStatus({ token: 'T', email: 'a' }, google())
  assert.deepEqual([ok.mcp.ok, ok.mcp.tools, ok.api.ok, ok.site], [true, ['query', 'sites_list'], true, SITE])
  const s = await mcpStatus({ token: 'T' }, google({ mcp: false }))
  assert.deepEqual([s.connected, s.mcp.ok, s.api.ok, s.site], [true, false, true, SITE])
})

test('a question: Claude reads, a bad read goes back to it as an error, and the answer comes with its rows', async () => {
  const sent = [], turns = [
    { stop_reason: 'tool_use', usage: {}, content: [{ type: 'tool_use', id: 'a', input: ask }, { type: 'tool_use', id: 'b', input: { startDate: 'x' } }] },
    { stop_reason: 'end_turn', usage: {}, content: [{ type: 'text', text: 'התשובה' }] },
  ]
  const createClient = () => ({ beta: { messages: { create: async p => { sent.push(structuredClone(p)); return turns[sent.length - 1] } } } })
  const r = await askSearch({ q: 'מה חדש?', history: [{ q: 'קודם', a: 'תשובה' }], access: async () => ({ token: 'T' }), fetchImpl: google(), createClient })
  assert.deepEqual([r.answer, r.reads.length, r.via, r.site], ['התשובה', 1, 'mcp', SITE])
  assert.deepEqual(sent[0].messages.map(m => m.role), ['user', 'assistant', 'user'])
  const back = sent[1].messages.at(-1).content
  assert.equal(back[0].tool_use_id, 'a'); assert.ok(!back[0].is_error); assert.ok(back[1].is_error)
})

test('a question that can\'t be asked says why, and Claude always gets to answer in the end', async () => {
  const no = (access, q = 'מה חדש?') => askSearch({ q, access: async () => access, fetchImpl: google(), createClient: () => { throw new Error('must not be called') } })
  assert.equal((await no(null)).code, 'start'); assert.equal((await no({ expired: true })).code, 'expired'); assert.equal((await no({ token: 'T' }, ' ')).code, 'empty')
  let n = 0
  const loop = () => ({ beta: { messages: { create: async p => (p.tool_choice?.type === 'none' ? { stop_reason: 'end_turn', content: [{ type: 'text', text: 'די' }] } : { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: `t${++n}`, input: ask }] }) } } })
  assert.equal((await askSearch({ q: 'בלי סוף', access: async () => ({ token: 'T' }), fetchImpl: google(), createClient: loop })).answer, 'די')
  assert.deepEqual(askHistory([{ q: 'a' }, null, { q: 'b', a: 'c' }]).length, 2)
})
