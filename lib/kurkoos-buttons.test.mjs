import test from 'node:test'
import assert from 'node:assert/strict'
// The Kurkoos site's WhatsApp opener: a reply with buttons, one question after a tap, a thank-you; and what happens when
// Green refuses the buttons, does not answer, repeats a notice, or a person of the office wrote in between.
process.env.WA_GREENAPI_INSTANCE = '7105000001'; process.env.WA_GREENAPI_TOKEN = 'test-token'
process.env.SUPABASE_URL = 'https://supa.test'; process.env.SUPABASE_SERVICE_KEY = 'k'
let settings = {}, lastOut = null, buttons = 'ok', sent = [], stored = [], notices = 'yes'
globalThis.fetch = async (url, o = {}) => {
  const u = decodeURIComponent(String(url)), body = o.body ? JSON.parse(o.body) : null
  const res = (b, status = 200) => ({ ok: status < 300, status, text: async () => JSON.stringify(b), json: async () => b })
  const key = /\/app_settings\?key=eq\.([a-z_]+)/.exec(u)?.[1]
  if (key) return res(settings[key] !== undefined ? [{ value: settings[key] }] : [])
  if (u.includes('/app_settings?on_conflict')) { settings[body.key] = body.value; return res('', 201) }
  if (u.includes('/wa_messages?phone=')) return res(lastOut ? [lastOut] : [])
  if (u.includes('/rpc/afik_wa_put')) { stored.push(body.r); if (body.r.direction === 'out') lastOut = { body: body.r.body, ts: body.r.ts }; return res(1) }
  if (u.includes('/sendInteractiveButtonsReply/')) {
    if (buttons === 'timeout') throw Object.assign(new Error('timeout'), { name: 'TimeoutError' })
    if (body.buttons.length > 3 && buttons !== 'five') return res({ message: 'buttons: max 3' }, 400)
    if (buttons === 'refused' || (buttons === 'second refused' && sent.length)) return res({ message: 'forbidden' }, 403)
    sent.push({ kind: 'buttons', ...body }); return res({ idMessage: 'B' + sent.length })
  }
  if (u.includes('/getSettings/')) return res({ pollMessageWebhook: notices })
  if (u.includes('/setSettings/')) { assert.deepEqual(body, { pollMessageWebhook: 'yes' }); notices = 'yes'; return res({ saveSettings: true }) }
  if (u.includes('/sendPoll/')) { sent.push({ kind: 'poll', ...body }); return res({ idMessage: 'P' + sent.length }) }
  if (u.includes('/sendMessage/')) { sent.push({ kind: 'text', ...body }); return res({ idMessage: 'T' + sent.length }) }
  return res([])
}
const Auto = await import('./automations.js')
const { parseGreenHook, messageParts, mergeHistory, historyToRow } = await import('./green-hook.js')
const { KURKOOS_START, KURKOOS_MORE, KURKOOS_NEXT, kurkoosAnswer, kurkoosStart } = await import('./kurkoos-welcome.js')
const reset = () => { settings = {}; lastOut = null; buttons = 'ok'; sent = []; stored = []; notices = 'yes' }
const opener = (id = 'M1') => ({ id, phone: '972521234567', direction: 'in', type: 'textMessage', body: 'שלום, הגעתי דרך האתר של קבוצת קורקוס וברצוני ליצור קשר.', sender_name: 'יואב כהן', ts: new Date().toISOString() })
const hook = (id, text, n, ios) => parseGreenHook({ typeWebhook: 'incomingMessageReceived', idMessage: 'TAP' + n, timestamp: Math.floor(Date.now() / 1000), senderData: { chatId: '972521234567@c.us', senderName: 'יואב' },
  messageData: ios ? { typeMessage: 'interactiveButtonsResponse', interactiveButtonsResponse: { stanzaId: 'B1', selectedIndex: 0, selectedId: id, selectedDisplayText: text } }
    : { typeMessage: 'templateButtonsReplyMessage', templateButtonReplyMessage: { stanzaId: 'B1', selectedIndex: 0, selectedId: id, selectedDisplayText: text } } })
const tap = (...a) => { const ev = hook(...a); return Auto.onKurkoosButton(ev.row, ev.button) }

test('WhatsApp limits: at most 3 buttons of 25 characters, all ids different, no dash as punctuation', () => {
  const all = [KURKOOS_START, KURKOOS_MORE, ...Object.values(KURKOOS_NEXT)], ids = all.flatMap(q => q.buttons.map(b => b.id))
  for (const q of all) { assert.ok(q.buttons.length <= 3); for (const b of q.buttons) assert.ok([...b.text].length <= 25, b.text); assert.ok(!/[-–—]/.test(q.body)) }
  assert.equal(new Set(ids).size, ids.length)
  for (const id of ids) assert.ok(kurkoosAnswer(id), id)
  for (const id of ['', 'x', 'constructor', '__proto__', null]) assert.equal(kurkoosAnswer(id), null)
  assert.ok(kurkoosStart({ name: '~Melanie Cohen' }).body.startsWith('היי Melanie, תודה'))
})
test('the whole way: buttons, a question, a thank-you; both notice formats', async () => {
  reset()
  assert.deepEqual(await Auto.onKurkoosSiteOpener(opener()), { ok: true, buttons: true })
  assert.equal(sent[0].chatId, '972521234567@c.us'); assert.ok(sent[0].body.startsWith('היי יואב,')); assert.deepEqual(sent[0].buttons[0], { buttonId: 'kk:build', buttonText: 'לבנות בית על המגרש שלי' })
  assert.deepEqual(sent[1].buttons.map(b => b.buttonText), ['מגרשים וקרקעות', 'משהו אחר']); assert.ok(stored[0].body.includes('▫️ פיקוח בנייה')); assert.equal(stored[0].type, 'interactiveButtonsReply')
  assert.ok((await tap('kk:build', 'לבנות בית על המגרש שלי', 1, true)).ok); assert.equal(sent[2].body, 'מעולה. באיזה שלב אתם?')
  assert.ok((await tap('kk:build:plans', 'יש תוכניות או היתר', 2, false)).ok); assert.equal(sent[3].kind, 'text'); assert.ok(sent[3].message.startsWith('תודה, קיבלנו'))
  assert.equal(sent.length, 4)
})
test('a repeated notice or a second tap sends nothing', async () => {
  reset(); await Auto.onKurkoosSiteOpener(opener()); await tap('kk:watch', 'פיקוח בנייה', 1)
  assert.equal((await tap('kk:watch', 'פיקוח בנייה', 1)).skipped, 'seen'); assert.equal((await Auto.onKurkoosSiteOpener(opener())).skipped, 'seen'); assert.equal(sent.length, 3)
})
test('a person of the office wrote: the flow stops', async () => {
  reset(); await Auto.onKurkoosSiteOpener(opener()); lastOut = { body: 'היי יואב, במה נוכל לעזור?', ts: new Date().toISOString() }
  assert.equal((await tap('kk:buy', 'לקנות בית או מגרש', 1)).skipped, 'the office took over'); assert.equal(sent.length, 2)
})
test('Green refuses the buttons: the numbered text goes out; no answer in time: nothing is sent twice', async () => {
  reset(); buttons = 'refused'; assert.deepEqual(await Auto.onKurkoosSiteOpener(opener()), { ok: true }); assert.equal(sent.length, 1); assert.ok(sent[0].message.includes('2. פיקוח בנייה'))
  reset(); buttons = 'timeout'; assert.equal((await Auto.onKurkoosSiteOpener(opener())).ok, false); assert.equal(sent.length, 0)
})
test('KURKOOS_SITE_BUTTONS=off keeps the text, KURKOOS_SITE_REPLY=off stops all; an old tap and a foreign button do nothing', async () => {
  reset(); process.env.KURKOOS_SITE_BUTTONS = 'off'; await Auto.onKurkoosSiteOpener(opener()); assert.equal(sent[0].kind, 'text'); delete process.env.KURKOOS_SITE_BUTTONS
  reset(); process.env.KURKOOS_SITE_REPLY = 'off'; assert.equal((await tap('kk:buy', 'x', 1)).skipped, 'off'); delete process.env.KURKOOS_SITE_REPLY
  const ev = hook('kk:buy', 'x', 3); assert.equal((await Auto.onKurkoosButton({ ...ev.row, ts: '2026-01-01T00:00:00Z' }, ev.button)).skipped, 'old'); assert.equal((await tap('other', 'x', 4)).skipped, 'not our button'); assert.equal(sent.length, 0)
})
test('the office sees words: a tap, and a message with buttons, in the table and in the chat', () => {
  const ev = hook('kk:buy', 'לקנות בית או מגרש', 1, true); assert.equal(ev.row.body, 'לקנות בית או מגרש'); assert.equal(ev.row.button, undefined)
  const md = { typeMessage: 'interactiveButtonsReply', interactiveButtonsReply: { contentText: 'שאלה', footerText: 'שורה', buttons: [{ buttonText: 'א' }, { buttonText: 'ב' }] } }
  assert.equal(messageParts(md).body, 'שאלה\n\n▫️ א\n▫️ ב\n\nשורה')
  const g = { idMessage: 'B1', type: 'outgoing', typeMessage: 'interactiveButtonsReply', timestamp: 1 }
  assert.equal(mergeHistory([g], [{ id: 'B1', phone: '972521234567', direction: 'out', type: 'interactiveButtonsReply', body: 'שאלה', status: 'read', ts: '2026-12-25T10:00:00Z' }])[0].textMessage, 'שאלה')
  assert.equal(historyToRow(g, '972521234567').body, null)
  assert.equal(parseGreenHook({ typeWebhook: 'incomingMessageReceived', idMessage: 'x', senderData: { chatId: '972521234567@c.us' }, messageData: { typeMessage: 'textMessage', textMessageData: { textMessage: 'היי' } } }).button, undefined)
})
const vote = (text, n, on, chosen = true) => { const ev = parseGreenHook({ typeWebhook: 'incomingMessageReceived', idMessage: 'V' + n, timestamp: Math.floor(Date.now() / 1000), senderData: { chatId: '972521234567@c.us', senderName: 'יואב' }, messageData: { typeMessage: 'pollUpdateMessage', pollMessageData: { stanzaId: on, name: 'x', votes: [{ optionName: 'אחר', optionVoters: [] }, { optionName: text, optionVoters: chosen ? ['972521234567@c.us'] : [] }] } } }); return Auto.onKurkoosButton(ev.row, ev.button) }
const testWord = (id, body = 'בדיקת כפתורים') => Auto.onKurkoosSiteOpener({ ...opener(id), body })
test('the test word: five in one message, also when the office wrote today; customers get it only after a tap came back', async () => {
  reset(); buttons = 'five'; lastOut = { body: 'שלום יואב', ts: new Date().toISOString() }
  assert.deepEqual(await testWord('A'), { ok: true, way: 'buttons' }); assert.equal(sent.length, 1); assert.equal(sent[0].buttons.length, 5)
  lastOut = null; await Auto.onKurkoosSiteOpener(opener('B')); assert.equal(sent.length, 3); assert.equal(sent[1].buttons.length, 3)
  const ev = hook('kk:plot', 'מגרשים וקרקעות', 1); assert.ok((await Auto.onKurkoosButton(ev.row, { ...ev.button, on: 'OLD' })).ok); assert.equal(settings.kurkoos_one_message.way, undefined)
  await testWord('C'); const id = settings.kurkoos_one_message.trying.id
  assert.ok((await Auto.onKurkoosButton(ev.row, { ...ev.button, on: id })).ok); assert.equal(settings.kurkoos_one_message.way, 'buttons')
  sent = []; lastOut = null; assert.deepEqual(await Auto.onKurkoosSiteOpener(opener('D')), { ok: true, one: 'buttons' }); assert.equal(sent.length, 1); assert.equal(sent[0].buttons.length, 5)
  buttons = 'ok'; sent = []; lastOut = null; assert.deepEqual(await Auto.onKurkoosSiteOpener(opener('E')), { ok: true, buttons: true }); assert.equal(sent.length, 2)
  assert.equal((await testWord('F', 'עשיתי בדיקת כפתורים באתר')).skipped, 'not the site opener')
})
test('Green refuses five buttons: a poll, whose notices are switched on first; the choice gets its question', async () => {
  reset(); notices = 'no'; assert.equal((await testWord('A')).notices, 'turned on'); assert.equal(sent.length, 1); assert.equal(sent[0].kind, 'text')
  assert.ok((await testWord('B', 'בדיקת בחירה')).ok); const p = sent[1]; assert.equal(p.kind, 'poll'); assert.equal(p.options.length, 5); assert.ok(p.message.length <= 255); assert.equal(p.multipleAnswers, false)
  const id = settings.kurkoos_one_message.trying.id
  assert.equal((await vote('פיקוח בנייה', 0, id, false)).skipped, 'not a tap')
  assert.ok((await vote('פיקוח בנייה', 1, id)).ok); assert.equal(sent[2].body, 'בשמחה. באיזה שלב הבנייה?'); assert.equal(settings.kurkoos_one_message.way, 'poll')
  assert.equal((await vote('סתם', 2, id)).skipped, 'not our button')
  sent = []; lastOut = null; assert.deepEqual(await Auto.onKurkoosSiteOpener(opener('C')), { ok: true, one: 'poll' }); assert.equal(sent.length, 1)
  assert.equal(messageParts({ typeMessage: 'pollMessage', pollMessageData: { name: 'ש', options: [{ optionName: 'א' }] } }).body, 'ש\n\n▫️ א')
})
test('the second message: "something else" asks for words, plots get a question; refused alone, its choices go as text', async () => {
  reset(); await Auto.onKurkoosSiteOpener(opener()); assert.ok((await tap('kk:other', 'משהו אחר', 1)).ok); assert.ok(sent[2].message.startsWith('בשמחה. כתבו לנו'))
  assert.ok((await tap('kk:plot', 'מגרשים וקרקעות', 2)).ok); assert.equal(sent[3].buttons.length, 3)
  reset(); buttons = 'second refused'; await Auto.onKurkoosSiteOpener(opener()); assert.deepEqual(sent.map(x => x.kind), ['buttons', 'text']); assert.equal(sent[1].message, KURKOOS_MORE.text)
  buttons = 'ok'; assert.ok((await tap('kk:home', 'x', 3)).ok)
})
test('someone who comes back another day is answered again on a button they tapped before', async () => {
  reset(); await Auto.onKurkoosSiteOpener(opener('D1')); assert.ok((await tap('kk:watch', 'פיקוח בנייה', 1)).ok); assert.equal((await tap('kk:watch', 'פיקוח בנייה', 1)).skipped, 'seen')
  lastOut = { ...lastOut, ts: '2026-01-01T00:00:00Z' }; assert.ok((await Auto.onKurkoosSiteOpener(opener('D2'))).buttons); assert.ok((await tap('kk:watch', 'פיקוח בנייה', 2)).ok)
})
