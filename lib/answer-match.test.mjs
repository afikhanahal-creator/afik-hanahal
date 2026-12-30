import test from 'node:test'
import assert from 'node:assert/strict'
import { asksOf, openMessage, answersFor, questionsOf, askName, gist } from '../src/lib/answerMatch.js'

test('the questions of a message, in the order they were asked', () => {
  assert.deepEqual(asksOf('היי, מה המחיר ובאיזו קומה זה?'), ['price', 'floor'])
  assert.deepEqual(asksOf('כמה זה יוצא למ״ר? מה המחיר'), ['sqm'])
  assert.deepEqual(asksOf('אפשר לקבל תוכניות ומחירים?'), ['details', 'price'])
  assert.deepEqual(asksOf('ראיתי את התמונות. מה המחיר, ויש חניה?'), ['price', 'parking'])
  assert.deepEqual(asksOf('איפה זה ויש חנייה?'), ['where', 'parking'])
  assert.deepEqual(asksOf('Is it still available? How much?'), ['available', 'price'])
})
test('a message that asks nothing we know offers nothing', () => {
  for (const s of ['אחרי שלוש', 'תודה על הפרטים', 'קיבלתי את התמונות.', 'תודה רבה', 'ראיתי את מגרש 605', 'כן', '', null]) assert.deepEqual(asksOf(s), [], String(s))
})
test('what we answer: everything since our last message, else their last one', () => {
  const m = (direction, message, at, kind) => ({ direction, message, created_at: at, kind })
  assert.deepEqual(openMessage([m('in', 'ישן', 1), m('out', 'היי', 2), m('in', 'מה המחיר?', 3), m('in', 'ואיפה זה', 4)]), { waiting: true, text: 'מה המחיר?\nואיפה זה', n: 2, at: 4 })
  assert.equal(openMessage([m('in', 'מה המחיר?', 1), m('out', 'שלחנו', 2), m('in', '👍', 3, 'reactionMessage')]).waiting, false)
  assert.equal(openMessage([m('out', 'היי', 1)]), null)
  assert.equal(openMessage([m('in', '', 1)]).text, '')
})
test("only the lead's own project answers; no known answer = we will check", () => {
  const T = [{ id: 'pt_7_price', pid: '7', project: 'רחוב א 1' }, { id: 'pt_7_check', pid: '7', project: 'רחוב א 1' }, { id: 'pt_8_price', pid: '8', project: 'רחוב ב 2' }, { id: 'own_1', project: 'רחוב א 1', he_title: 'המחיר' }]
  assert.deepEqual(answersFor('מה המחיר?', T, 'רחוב א 1').map(x => x.id), ['pt_7_price', 'own_1'])
  assert.deepEqual(answersFor('מה המחיר ויש חניה?', T, 'רחוב א 1').map(x => x.id), ['pt_7_price', 'own_1', 'pt_7_check'])
  assert.deepEqual(questionsOf('מה המחיר ויש חניה?', T, 'רחוב א 1').map(q => [askName(q.id), q.items.length]), [['המחיר', 2], ['חניה', 0]])
  assert.deepEqual(answersFor('מה המחיר?', T, ''), [])
  assert.deepEqual(answersFor('תודה', T, 'רחוב א 1'), [])
})
test('a row says the information: no greeting, no closing question, a link by its name', () => {
  assert.equal(gist('המחיר הוא ₪4,650,000.\nזה בטווח שלכם?'), 'המחיר הוא ₪4,650,000.')
  assert.equal(gist('היי רונן, לגבי הדירה בשקד 5:\nדירה, 5 חדרים.\nהתמונות: https://x.co/p/1\nמה הכי חשוב לכם לדעת?'), 'דירה, 5 חדרים.\nהתמונות: קישור')
  assert.equal(gist('היי רונן, זה עדיין מעניין אתכם?'), 'זה עדיין מעניין אתכם?')
  assert.equal(gist('Hi Dana, the price is ₪2,000,000.\nIs that in your range?', 'en'), 'the price is ₪2,000,000.')
  assert.equal(gist(''), '')
})
