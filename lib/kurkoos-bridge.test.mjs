import test from 'node:test'
import assert from 'node:assert/strict'
import { bridgeTarget, leadEvent, mayText, onKurkoosLead, repliesOf, unclear } from './kurkoos-bridge.js'
import { KURKOOS_START, KURKOOS_NEXT } from './kurkoos-welcome.js'

const now = Date.parse('2026-12-27T10:00:00Z')
const row = (x = {}) => ({ id: 'M1', phone: '972501112233', direction: 'in', type: 'textMessage', sender_name: '~ דנה', body: 'שלום, הגעתי דרך האתר של קבוצת קורקוס וברצוני ליצור קשר.', ts: '2026-12-27T09:59:00Z', ...x })
const env = { KURKOOS_FINANCE_HOOK_TOKEN: 'tok-SECRET' }

test('only an inquiry from the Kurkoos site leaves, never another chat, the office or an old message', () => {
  assert.deepEqual(leadEvent(row(), null, now), { id: 'M1', phone: '972501112233', name: 'דנה', at: '2026-12-27T09:59:00.000Z', kind: 'open', text: row().body })
  assert.equal(leadEvent(row({ body: 'שלום, אשמח לשמוע על וילות (הגעתי דרך האתר של קבוצת קורקוס)' }), null, now).kind, 'open')
  for (const x of [{ body: 'היי, מה שלומך?' }, { body: 'בדיקת כפתורים' }, { direction: 'out' }, { phone: '972559811814' }, { ts: '2026-12-25T09:00:00Z' }]) assert.equal(leadEvent(row(x), null, now), null)
})
test('a tap on our buttons is a choice, any other button is not', () => {
  const b = KURKOOS_START.buttons[0]
  assert.equal(leadEvent(row({ body: b.text }), { id: b.id, text: b.text }, now).text, b.text)
  assert.equal(leadEvent(row({ body: b.text }), { poll: true, text: b.text }, now)?.kind, 'choice')
  const last = Object.values(KURKOOS_NEXT)[0].buttons[0]; assert.equal(leadEvent(row(), { id: last.id, text: last.text }, now).text, last.text)
  assert.equal(leadEvent(row(), { id: 'other', text: 'x' }, now), null)
})
test('the call: https with the token in the header, tried again on a server error, never told in an error', async () => {
  const calls = []; let n = 0
  const f = async (url, o) => { calls.push([url, o]); return ++n < 2 ? { ok: false, status: 502 } : { ok: true, status: 200 } }
  assert.deepEqual(await onKurkoosLead(row(), null, { env, fetchImpl: f, now, wait: () => {} }), { ok: true })
  assert.equal(calls.length, 2); assert.equal(calls[0][0], 'https://www.kurkoos-group.co.il/api/wa-lead'); assert.equal(calls[0][1].headers.Authorization, 'Bearer tok-SECRET'); assert.ok(!calls[0][0].includes('SECRET'))
  const r = await onKurkoosLead(row(), null, { env, now, wait: () => {}, fetchImpl: async () => { throw new Error('bad tok-SECRET') } }); assert.equal(r.ok, false); assert.ok(!r.error.includes('SECRET'))
  let m = 0; await onKurkoosLead(row(), null, { env, now, wait: () => {}, fetchImpl: async () => { m++; return { ok: false, status: 401 } } }); assert.equal(m, 1)
  assert.equal((await onKurkoosLead(row(), null, { env: {}, now })).skipped, 'not configured'); assert.equal(bridgeTarget({ ...env, KURKOOS_FINANCE_HOOK_URL: 'http://x.co' }), null)
})
test('who answered, and who asked to stop, without the words', () => {
  const since = { a: '2026-12-27T08:00:00Z', b: '2026-12-27T08:00:00Z' }
  const r = repliesOf([{ phone: 'a', body: 'כתבתי!', ts: '2026-12-27T09:00:00Z' }, { phone: 'a', body: 'הסר', ts: '2026-12-27T08:30:00Z' }, { phone: 'b', body: 'הסר', ts: '2026-12-27T07:00:00Z' }], since)
  assert.deepEqual(r, { a: { at: '2026-12-27T09:00:00Z', out: true } })
})
test('what may be sent, and an unclear end', () => {
  assert.ok(mayText('היי דנה, נשמח לביקורת. תודה, קבוצת קורקוס\n\nלא מתאים? כתבו "הסר" ולא נפנה שוב.')); assert.ok(!mayText('הודעה חופשית לכל אחד מהמערכת של קורקוס')); assert.ok(!mayText(''))
  assert.ok(unclear('Green API לא ענה בזמן')); assert.ok(!unclear('Green API 400: bad'))
})
