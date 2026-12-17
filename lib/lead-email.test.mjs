import test from 'node:test'
import assert from 'node:assert/strict'
import { buildLeadEmailHtml, messageParts, sourceText } from './lead-email.js'

const MSG = 'I own land · City / area: Hof HaSharon · Property type: Plot · Size (sqm / dunam): 1390 sqm · Anything we should know?: I live in Canada. We want to sell it.'

test('a form message becomes one line per answer', () => {
  const p = messageParts(MSG)
  assert.equal(p.length, 5)
  assert.deepEqual(p[0], { a: 'I own land' })
  assert.deepEqual(p[1], { q: 'City / area', a: 'Hof HaSharon' })
  assert.deepEqual(p[4], { q: 'Anything we should know?', a: 'I live in Canada. We want to sell it.' })
  assert.deepEqual(messageParts('שלום, מחפשים דירה'), [{ a: 'שלום, מחפשים דירה' }])
  assert.deepEqual(messageParts(''), [])
})

test('the email escapes what the visitor typed and reads English left-to-right', () => {
  const html = buildLeadEmailHtml({ name: 'Molly <b>', phone: '0501234567', email: 'm@x.com', message: MSG, propTitle: 'Land', source: 'page_service_land', ts: '19.10.2026, 23:33' })
  assert.ok(!html.includes('<b>') && html.includes('Molly &lt;b&gt;'))
  assert.ok(html.includes('dir="auto"'))
  assert.ok(html.includes('https://wa.me/972501234567'))
  assert.ok(html.includes('>Hof HaSharon<'))
  assert.equal(sourceText('page_service_land'), 'עמוד באתר · שירות · land')
  assert.equal(sourceText('page_project_605'), 'עמוד באתר · פרויקט · 605')
  assert.ok(!buildLeadEmailHtml({ name: 'x' }).includes('ההודעה'))   // no message, no empty block
})

test('the Meta lead email: one font everywhere, what they asked about and every form answer', async () => {
  const { buildLeadEmailHtml, cleanAnswers } = await import('./lead-email.js')
  const answers = [{ q: '?כמה_חדרים_את/ה_מחפש/ת', a: '3_חדרים' }, { q: 'inbox url', a: 'https://business.facebook.com/latest/1' }, { q: '?מה_התקציב_שלך', a: '5_מיליון_וצפונה' }]
  assert.deepEqual(cleanAnswers(answers), [{ q: 'כמה חדרים את/ה מחפש/ת', a: '3 חדרים' }, { q: 'מה התקציב שלך', a: '5 מיליון וצפונה' }])
  const html = buildLeadEmailHtml({ name: 'מיכל נומרק', phone: '0502076394', campaign: 'זרובבל 15 - v2', interest: 'זרובבל 15', answers, badge: 'ליד חדש ממטא' })
  assert.match(html, /התעניינו ב/); assert.match(html, /מה מילאו בשאלון/); assert.match(html, /5 מיליון וצפונה/)
  assert.doesNotMatch(html, /business\.facebook/)
  assert.equal((html.match(/style="/g) || []).length, (html.match(/style="font-family:Arial/g) || []).length)
})

test('calling back is the first thing: a big tel: number and a call button, WhatsApp beside it, the date reads left-to-right', async () => {
  const { buildLeadEmailHtml, phoneDisplay } = await import('./lead-email.js')
  assert.equal(phoneDisplay('0506855656'), '050-685-5656'); assert.equal(phoneDisplay('037001234'), '03-700-1234')
  const html = buildLeadEmailHtml({ name: 'שלומי קורקוס', phone: '0506855656', email: 's@x.com', propTitle: 'מגרש 605', source: 'page_project_605', ts: '17.12.2026, 10:41', leadId: 'L9' })
  assert.match(html, /href="tel:\+972506855656"[^>]*>050-685-5656</)
  assert.match(html, /התקשרו לשלומי/)
  assert.match(html, /href="https:\/\/wa\.me\/972506855656"[^>]*>וואטסאפ</)
  assert.match(html, /dir="ltr"[^>]*>17\.12\.2026, 10:41</)
  assert.match(html, /admin-panel\/leads\?lead=L9/)
  assert.match(html, /התעניינו ב<span[^>]*>מגרש 605</)
  assert.doesNotMatch(buildLeadEmailHtml({ name: 'x' }), /טלפון לחזרה/)   // no phone, no call block
})

test('the Meta email: the answers before the details, the Lead Center link, an inbox preview line', async () => {
  const { buildLeadEmailHtml } = await import('./lead-email.js')
  const html = buildLeadEmailHtml({ name: 'מיכל נומרק', phone: '0502076394', campaign: 'זרובבל 15 - v2', interest: 'זרובבל 15', answers: [{ q: 'כמה חדרים', a: '3 חדרים' }], ts: '17.12.2026, 11:02', openUrl: 'https://www.afikhanahal.co.il/admin-panel/meta' })
  assert.ok(html.indexOf('מה מילאו בשאלון') < html.indexOf('קמפיין'))
  assert.match(html, /href="https:\/\/www\.afikhanahal\.co\.il\/admin-panel\/meta"/)
  assert.match(html, /display:none[^>]*>מיכל נומרק · 050-207-6394 · זרובבל 15 · 3 חדרים</)
})
