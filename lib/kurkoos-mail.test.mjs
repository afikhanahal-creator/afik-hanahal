import test from 'node:test'
import assert from 'node:assert/strict'
import { letterOf, sendLetter } from './kurkoos-mail.js'

const env = { GMAIL_USER: 'office@x.test', GMAIL_APP_PASSWORD: 'ab cd' }, pdf = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(300, 65)]).toString('base64')
const b = (x = {}) => ({ to: 'noa@x.test', name: 'נועה', subject: 'סיכום שיעור 3: משא ומתן', text: 'שלום', html: '<p>שלום</p>', file: pdf, fileName: 'שיעור 3, משא ומתן.pdf', ...x })

test('only one summary of a lesson, to one address, with a real PDF', () => {
  const m = letterOf(b(), 'office@x.test').mail
  assert.equal(m.to.address, 'noa@x.test'); assert.equal(m.from.address, 'office@x.test'); assert.equal(m.attachments[0].filename, 'שיעור 3, משא ומתן.pdf')
  for (const x of [{ to: 'a@x.test, b@x.test' }, { to: 'a@x.test\r\nBcc: b@x.test' }, { to: '' }, { subject: 'מבצע!' }, { subject: '' }, { file: '' }, { file: Buffer.alloc(400, 65).toString('base64') }, { text: '' }, { html: null }]) assert.ok(letterOf(b(x), 'office@x.test').error, JSON.stringify(x))
  assert.ok(!/[\r\n]/.test(letterOf(b({ subject: 'סיכום שיעור 3: א\r\nBcc: z@x.test' }), 'u').mail.subject))
})
test('a clear refusal may be tried again, an unclear end never', async () => {
  const go = (e) => sendLetter(b(), { env, transport: { sendMail: async () => { if (e) throw e } } }), err = (x) => Object.assign(new Error('x'), x)
  assert.deepEqual(await go(), { ok: true, from: 'office@x.test' }); assert.deepEqual(await go(err({ code: 'EAUTH' })), { ok: false, maybe: false, error: 'auth' })
  assert.equal((await go(err({ code: 'ETIMEDOUT', command: 'CONN' }))).maybe, false); assert.equal((await go(err({ code: 'ETIMEDOUT', command: 'DATA' }))).maybe, true); assert.equal((await go(err({ code: 'ESOCKET' }))).maybe, true)
})
test('asking says from which mail, and nothing goes out without the account', async () => {
  let sent = 0; const transport = { sendMail: async () => { sent++ } }
  assert.deepEqual(await sendLetter({ check: true }, { env, transport }), { ok: true, from: 'office@x.test' }); assert.equal((await sendLetter(b(), { env: {}, transport })).error, 'not configured'); assert.equal(sent, 0)
})
