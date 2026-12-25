import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { CONTROL_URL, JOBS, jobOf, liveEvent, sendEvents, historyEvents } from './ai-control.js'
import { addToDay, recordAiUsage, usageReport } from './ai-usage.js'
import { transcribeAudio } from './transcribe.js'
import { processVoice } from './voice-process.js'

const ID = /^[A-Z0-9][A-Z0-9_-]{2,63}$/   // what the receiving side accepts
const reply = (body, status = 200) => ({ ok: status < 400, status, json: async () => body })
const usage = { input_tokens: 1000, output_tokens: 100, cache_read_input_tokens: 500 }

test('every feature named in the code has a job id', () => {
  const src = ['lib', 'api', 'api/ai'].flatMap(d => readdirSync(d).filter(f => f.endsWith('.js')).map(f => readFileSync(`${d}/${f}`, 'utf8'))).join('\n')
  const used = [...src.matchAll(/feature: (?:auto \? )?'([a-z-]+)'(?: : '([a-z-]+)')?/g)].flatMap(m => [m[1], m[2]]).filter(Boolean)
  assert.ok(used.length > 12)
  for (const f of used) assert.ok(Object.hasOwn(JOBS, f), `no job id for "${f}"`)
  for (const id of Object.values(JOBS)) assert.match(id, ID)
  assert.equal(jobOf('wa-reply'), 'AF-WA-REPLY')
  assert.equal(jobOf('transcribe-unmetered'), 'AF-TRANSCRIBE')
  assert.equal(jobOf('constructor'), 'AF-CONSTRUCTOR')
  assert.match(jobOf('a new thing'), ID)
})

test('a live event carries numbers only; unknown usage stays unknown', () => {
  const e = liveEvent({ feature: 'chat-summary', model: 'claude-opus-5-5', usage: { ...usage, secret_text: 'שלום', output_tokens_details: { x: 'y' } }, at: 0 })
  assert.deepEqual(e, { job: 'AF-CHAT-SUMMARY', provider: 'anthropic', model: 'claude-opus-5-5', feature: 'chat-summary', calls: 1, source: 'afik', at: '1970-01-01T00:00:00.000Z', usage })
  const x = liveEvent({ feature: 'transcribe', provider: 'elevenlabs', model: 'scribe_v1', usage: null, usd: 0 })
  assert.equal('usage' in x, false); assert.equal('cost_usd' in x, false)
})

test('no secret: nothing is sent; a bad endpoint never throws', async () => {
  let n = 0
  assert.equal(await sendEvents([{}], { secret: '', fetchImpl: async () => { n++ } }), 'off')
  assert.equal(n, 0)
  const go = fetchImpl => sendEvents([{}], { secret: 's', fetchImpl, timeoutMs: 30 })
  assert.equal(await go(async () => { throw new Error('down') }), 'failed')
  assert.equal(await go(async () => reply({}, 401)), 'failed')
  assert.equal(await go(async () => reply({ inserted: 0 })), 'failed')
  assert.equal(await go(async () => reply({ inserted: 1 })), 'sent')
  const keep = setTimeout(() => {}, 1000)   // AbortSignal.timeout alone does not hold the process
  assert.equal(await go((_u, o) => new Promise((_, no) => o.signal.addEventListener('abort', () => no(o.signal.reason)))), 'unknown')
  clearTimeout(keep)
})

test('OpenAI speech is priced from its tokens and stays out of the Claude caps', () => {
  const d = addToDay({}, { feature: 'transcribe', provider: 'openai', model: 'gpt-4o-transcribe', usage: { input_tokens: 1e6, output_tokens: 1e6 } })
  assert.equal(d.features.transcribe.usd, 12.5)
  assert.deepEqual([d.usd, d.auto, d.calls], [0, 0, 0])
})

test('history = stored − sent live + live calls that failed; unknown cost is left out, not 0', () => {
  const c = { feature: 'wa-intel', usage: { input_tokens: 1000, output_tokens: 100 }, model: 'claude-opus-5-5' }
  let day = addToDay(addToDay(addToDay({}, c), { ...c, live: true }), { ...c, live: true })
  day = addToDay(day, { feature: 'chat-summary', usage: c.usage, model: c.model, live: true })
  day = addToDay(day, { feature: 'transcribe', provider: 'elevenlabs', model: 'scribe_v1', usage: null })
  const days = [{ day: '2026-12-20', features: day.features, unsent: addToDay({}, c).features }]
  const ev = historyEvents(days)
  assert.equal(ev.length, 2, 'a feature sent whole live is not sent again')
  assert.deepEqual([ev[0].calls, ev[0].usage, ev[0].cost_usd, ev[0].dedupe], [2, { input_tokens: 2000, output_tokens: 200 }, 0.012, 'afik:2026-12-20:wa-intel'])
  assert.deepEqual([ev[1].job, ev[1].provider, ev[1].calls, 'cost_usd' in ev[1], 'usage' in ev[1]], ['AF-TRANSCRIBE', 'elevenlabs', 1, false, false])
  assert.deepEqual(historyEvents(days), ev, 'running twice sends the same keys')
  const now = Date.parse('2026-12-20T03:00:00Z')
  assert.equal(historyEvents(days, { now })[0].at, new Date(now).toISOString(), 'never in the future')
})

// recordAiUsage end to end, with a fake Supabase and a fake control center
async function withWorld({ secret, control }, fn) {
  const rows = {}, sent = [], real = globalThis.fetch, saved = { ...process.env }
  Object.assign(process.env, { SUPABASE_URL: 'https://db.test', SUPABASE_SERVICE_KEY: 'k' })
  if (secret) process.env.AI_CONTROL_SECRET = secret; else delete process.env.AI_CONTROL_SECRET
  globalThis.fetch = async (url, o = {}) => {
    if (url === CONTROL_URL) { sent.push({ auth: o.headers.Authorization, ...JSON.parse(o.body) }); return control() }
    if (o.method === 'POST') { const b = JSON.parse(o.body); rows[b.key] = b.value; return reply(null) }
    const q = decodeURIComponent(url)
    const like = q.match(/key=like\.([^*]+)\*/)?.[1]
    return reply(Object.entries(rows).filter(([k]) => (like ? k.startsWith(like) : q.includes(k))).map(([key, value]) => ({ key, value })))
  }
  try { await fn({ rows, sent, settle: () => new Promise(r => setTimeout(r, 30)) }) } finally {
    globalThis.fetch = real
    for (const k of ['SUPABASE_URL', 'SUPABASE_SERVICE_KEY', 'AI_CONTROL_SECRET']) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k] }
  }
}
const call = { feature: 'wa-reply', usage, model: 'claude-haiku-4-5-20251001' }

test('recording: sent live with the secret, stored and marked; nothing sent without it', async () => {
  await withWorld({ secret: 's3', control: () => reply({ inserted: 1 }) }, async ({ sent, settle }) => {
    await recordAiUsage(call); await settle()
    assert.equal(sent.length, 1)
    assert.equal(sent[0].auth, 'Bearer s3'); assert.equal(sent[0].action, 'ingest')
    assert.equal(sent[0].events[0].job, 'AF-WA-REPLY')
    assert.deepEqual(historyEvents((await usageReport(7)).days), [])
  })
  await withWorld({ secret: '', control: () => assert.fail('must not send') }, async ({ rows, sent, settle }) => {
    await recordAiUsage(call); await settle()
    assert.equal(sent.length, 0)
    assert.equal(Object.values(rows)[0].features['wa-reply'].calls, 1)
    assert.equal(historyEvents((await usageReport(7)).days)[0].calls, 1)
  })
})

test('a failing or hanging control center: the call is still stored, at once, and the history sends it later', async () => {
  await withWorld({ secret: 's', control: () => { throw new Error('down') } }, async ({ rows, settle }) => {
    await recordAiUsage(call); await settle()
    assert.ok(Object.keys(rows).some(k => k.startsWith('ai_control_unsent:')))
    assert.equal(historyEvents((await usageReport(7)).days)[0].calls, 1)
  })
  let release
  await withWorld({ secret: 's', control: () => new Promise(r => { release = () => r(reply({ inserted: 1 })) }) }, async ({ rows, settle }) => {
    await recordAiUsage(call)   // returns although the control center has not answered
    assert.equal(Object.values(rows)[0].features['wa-reply'].calls, 1)
    release(); await settle()
  })
})

test('transcription and voice processing are recorded', async () => {
  const got = []
  const opts = { record: async x => { got.push(x) }, fetchImpl: async () => reply({ text: 'שלום', usage: { type: 'tokens', input_tokens: 30, output_tokens: 5 } }) }
  await transcribeAudio(Buffer.from('a'), { mime: 'audio/webm' }, { ...opts, env: { OPENAI_API_KEY: 'k' } })
  assert.deepEqual([got[0].feature, got[0].provider, got[0].model, got[0].usage.input_tokens], ['transcribe', 'openai', 'gpt-4o-transcribe', 30])
  await transcribeAudio(Buffer.from('a'), { mime: 'audio/webm' }, { ...opts, env: { OPENAI_API_KEY: 'k' }, fetchImpl: async () => reply({}, 500) })
  assert.equal(got.length, 1, 'a refused call is not billed')
  let asked
  await processVoice({ transcript: 'שלום' }, { ask: async x => { asked = x; return { error: 'x' } } })
  assert.equal(asked.feature, 'voice')
})
