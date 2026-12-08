import test from 'node:test'
import assert from 'node:assert/strict'
import { costUsd, addToDay, budgetBlock, cleanBudget, sumUsage, ilDay } from './ai-usage.js'
import { analysisDue, trivialMessage, READ_COOLDOWN_MS, READS_PER_DAY } from './wa-intel.js'

test('cost per model, thinking counted as output, web searches and cache priced', () => {
  assert.equal(costUsd('claude-opus-5-5', { input_tokens: 1e6, output_tokens: 0 }), 4)
  assert.equal(costUsd('claude-opus-5-5', { input_tokens: 0, output_tokens: 1e6 }), 20)
  assert.equal(costUsd('claude-haiku-5-5', { input_tokens: 1e6, output_tokens: 1e6 }), 0.6)
  assert.equal(costUsd('claude-opus-5', { input_tokens: 1e6 }), 5)
  assert.equal(Math.round(costUsd('claude-opus-5-5', { server_tool_use: { web_search_requests: 3 } }) * 100) / 100, 0.03)
  assert.equal(costUsd('claude-opus-5-5', { cache_read_input_tokens: 1e6 }), 0.4)
  assert.equal(costUsd('unknown-model', { input_tokens: 1e6 }), 4, 'an unknown model is priced like Opus')
})

test('a day adds up per feature; automatic spend counted apart', () => {
  let d = addToDay({}, { feature: 'wa-intel', auto: true, usage: { input_tokens: 5000, output_tokens: 1000 }, model: 'claude-opus-5-5' })
  d = addToDay(d, { feature: 'chat-summary', usage: { input_tokens: 2000, output_tokens: 500 }, model: 'claude-opus-5-5' })
  assert.equal(d.calls, 2)
  assert.equal(d.features['wa-intel'].calls, 1)
  assert.equal(d.auto, 0.04)
  assert.equal(d.usd, 0.058)
  const s = sumUsage([{ input_tokens: 10, output_tokens: 2, server_tool_use: { web_search_requests: 1 } }, { input_tokens: 5 }, null])
  assert.deepEqual([s.input_tokens, s.output_tokens, s.server_tool_use.web_search_requests], [15, 2, 1])
  assert.match(ilDay(Date.parse('2026-12-07T23:30:00Z')), /^2026-12-08$/, 'the Israel date, not UTC')
})

test('the caps: automatic calls stop at the automatic cap, everything at the total cap', () => {
  const b = { autoUsd: 1, totalUsd: 4 }
  assert.equal(budgetBlock({ usd: 0.5, auto: 0.5 }, b, { auto: true }), '')
  assert.equal(budgetBlock({ usd: 1.2, auto: 1 }, b, { auto: true }), 'auto')
  assert.equal(budgetBlock({ usd: 1.2, auto: 1 }, b, { auto: false }), '', 'a person can still click')
  assert.equal(budgetBlock({ usd: 4 }, b), 'total')
  assert.deepEqual(cleanBudget({ autoUsd: '-3', totalUsd: 'x' }), { autoUsd: 1, totalUsd: 4 })
  assert.deepEqual(cleanBudget({ autoUsd: 2.5, totalUsd: 10 }), { autoUsd: 2.5, totalUsd: 10 })
})

test('WhatsApp reading: first message at once, then once per cooldown, never for "תודה", capped per day', () => {
  const now = Date.parse('2026-12-08T10:00:00Z')
  const msg = body => ({ type: 'textMessage', body })
  assert.equal(analysisDue(null, [msg('היי')], { now }).run, true)
  const recent = { analyzedAt: new Date(now - 5 * 60e3).toISOString() }
  assert.deepEqual(analysisDue(recent, [msg('ומה המחיר?')], { now }), { run: false, why: 'cooldown', pending: true })
  assert.equal(analysisDue(recent, [msg('ומה המחיר?')], { now, reason: 'office' }).run, true, 'the office pressing "read again" always runs')
  const old = { analyzedAt: new Date(now - READ_COOLDOWN_MS - 1000).toISOString() }
  assert.equal(analysisDue(old, [msg('ומה המחיר?')], { now }).run, true)
  assert.equal(analysisDue(old, [msg('תודה רבה 🙏'), msg('👍')], { now }).why, 'nothing-to-read')
  assert.equal(analysisDue({ ...old, status: 'ignored', ignoredBy: 'office' }, [msg('מבצע!')], { now }).why, 'set-aside')
  assert.equal(analysisDue({ ...old, reads: { day: '2026-12-08', n: READS_PER_DAY } }, [msg('עוד שאלה')], { now }).why, 'daily-limit')
  assert.equal(trivialMessage({ type: 'audioMessage', body: '' }), false, 'a voice note is always read')
  assert.equal(trivialMessage(msg('אוקי')), true)
  assert.equal(trivialMessage(msg('אוקי, אז מתי אפשר לראות?')), false)
})
