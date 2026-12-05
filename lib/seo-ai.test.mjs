import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readAnswer, cleanQueries, aiCheck, DEFAULT_AI_QUERIES } from './seo-ai.js'

test('readAnswer: named, cited, the other cited domains, search results we appeared in', () => {
  const r = readAnswer([
    { type: 'server_tool_use', name: 'web_search' },
    { type: 'web_search_tool_result', content: [{ url: 'https://www.afikhanahal.co.il/areas/hod-hasharon/', title: 'הוד השרון' }, { url: 'https://www.yad2.co.il/realestate/land', title: 'יד2' }] },
    { type: 'text', text: 'אפשר לפנות לאפיק הנחל בהוד השרון ', citations: [{ url: 'https://www.yad2.co.il/realestate/land', title: 'יד2' }] },
    { type: 'text', text: 'או לחפש ביד2.', citations: [{ url: 'https://www.nadlancenter.co.il/x', title: 'מרכז הנדל"ן' }] },
  ])
  assert.equal(r.mentioned, true)
  assert.equal(r.cited, false)            // our page was found by the search but not cited in the answer
  assert.equal(r.inResults, true)
  assert.deepEqual(r.competitors, ['yad2.co.il', 'nadlancenter.co.il'])
  const c = readAnswer([{ type: 'text', text: 'See Afik Hanahal.', citations: [{ url: 'https://www.afikhanahal.co.il/guides/land-due-diligence-checklist/' }] }])
  assert.equal(c.cited, true)
  assert.deepEqual(c.ourUrls, ['https://www.afikhanahal.co.il/guides/land-due-diligence-checklist/'])
  assert.equal(readAnswer([{ type: 'text', text: 'אין' }]).mentioned, false)
})

test('readAnswer: an answer without citation indices (dynamic filtering) — a source it names by its address counts as cited', () => {
  const r = readAnswer([
    { type: 'web_search_tool_result', content: [{ url: 'https://www.nadlan-basharon.co.il/lots', title: 'x' }, { url: 'https://www.afikhanahal.co.il/services/land-sales/', title: 'אפיק הנחל' }] },
    { type: 'text', text: 'יש כמה מקומות: **כאן נדל"ן** (nadlan-basharon.co.il), ויד2 בכתובת https://www.yad2.co.il/realestate/land.' },
  ])
  assert.deepEqual(r.competitors.sort(), ['nadlan-basharon.co.il', 'yad2.co.il'])
  assert.equal(r.cited, false); assert.equal(r.inResults, true)
  assert.equal(readAnswer([{ type: 'text', text: 'מומלץ לבדוק באתר afikhanahal.co.il של אפיק הנחל.' }]).cited, true)
  assert.deepEqual(readAnswer([{ type: 'text', text: 'גרסה 2.5 ו-3.4 מיליון ₪, קובץ report.pdf' }]).competitors, [])
})

test('cleanQueries: trims, drops empties, unique ids, at most 20', () => {
  const q = cleanQueries([{ id: 'a', q: '  שאלה   ראשונה ' }, { id: 'a', q: 'שאלה שנייה' }, { q: 'x' }, { id: 'bad id!', q: 'שאלה שלישית' }])
  assert.deepEqual(q, [{ id: 'a', q: 'שאלה ראשונה' }, { id: 'ax', q: 'שאלה שנייה' }, { id: 'q3', q: 'שאלה שלישית' }])
  assert.equal(cleanQueries(Array.from({ length: 30 }, (_, i) => ({ q: `שאלה מספר ${i}` }))).length, 20)
  assert.equal(cleanQueries(DEFAULT_AI_QUERIES).length, DEFAULT_AI_QUERIES.length)
})

test('aiCheck: the request (web search, effort low, fallbacks) and the answer read back', async () => {
  let sent
  const fake = { beta: { messages: { stream: p => { sent = p; return { finalMessage: async () => ({ stop_reason: 'end_turn', model: 'claude-opus-5-5', content: [{ type: 'server_tool_use' }, { type: 'text', text: 'אפיק הנחל', citations: [{ url: 'https://www.afikhanahal.co.il/' }] }] }) } } } } }
  const r = await aiCheck('מי משווק מגרשים בשרון?', { createClient: () => fake })
  assert.equal(sent.tools[0].type, 'web_search_20260318')
  assert.equal(sent.output_config.effort, 'low')
  assert.equal(sent.fallbacks, 'default')
  assert.equal(r.mentioned, true); assert.equal(r.cited, true); assert.equal(r.searches, 1)
  const none = await aiCheck('x', {})
  if (!process.env.ANTHROPIC_API_KEY) assert.equal(none.code, 'no_key')
})
