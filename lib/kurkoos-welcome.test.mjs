import { test } from 'node:test'
import assert from 'node:assert/strict'
import { kurkoosWelcomeText } from './kurkoos-welcome.js'

test('first name and topic, ends with the time question', () => {
  const t = kurkoosWelcomeText({ name: 'Mark Moas', topic: 'פיקוח פרויקטים' })
  assert.equal(t, 'היי Mark, ראינו שהשארתם פרטים באתר של קבוצת קורקוס לגבי פיקוח פרויקטים.\nמתי נוח לכם שנדבר, היום או מחר?')
})
test('no name and no topic', () => {
  assert.equal(kurkoosWelcomeText({}), 'היי, ראינו שהשארתם פרטים באתר של קבוצת קורקוס.\nמתי נוח לכם שנדבר, היום או מחר?')
})
test('Hebrew name, project topic, no control characters or links pass through', () => {
  const t = kurkoosWelcomeText({ name: 'שחר כהן', topic: 'הנרייטה סאלד 22-24\nhttp://x' })
  assert.ok(t.startsWith('היי שחר, ראינו'))
  assert.ok(!t.includes('http'))
  assert.ok(!/[\u0000-\u0009\u000b-\u001f]/.test(t))
  assert.ok(t.endsWith('מתי נוח לכם שנדבר, היום או מחר?'))
})
test('a name made of symbols is dropped', () => {
  assert.ok(kurkoosWelcomeText({ name: '<script>' }).startsWith('היי script,') || kurkoosWelcomeText({ name: '<script>' }).startsWith('היי,'))
})

import { isKurkoosSiteOpener, kurkoosSiteReplyText } from './kurkoos-welcome.js'
test('the Kurkoos site button text is recognised', () => {
  assert.ok(isKurkoosSiteOpener('שלום, הגעתי דרך האתר של קבוצת קורקוס וברצוני ליצור קשר.'))
  assert.ok(isKurkoosSiteOpener('היי ראיתי באתר של קורקוס'))
  assert.ok(isKurkoosSiteOpener('\u200fשלום, הגעתי דרך האתר של קבוצת קורקוס'))
})
test('other messages are not', () => {
  assert.ok(!isKurkoosSiteOpener('שלום, הגעתי דרך האתר של אפיק הנחל'))
  assert.ok(!isKurkoosSiteOpener('מתי נוח לדבר?'))
  assert.ok(!isKurkoosSiteOpener(''))
})
test('the reply: first name, the question, no dashes as punctuation', () => {
  const t = kurkoosSiteReplyText({ name: '~Melanie Cohen' })
  assert.ok(t.startsWith('היי Melanie, תודה שפניתם לקבוצת קורקוס'))
  assert.ok(t.includes('פיקוח בנייה'))
  assert.ok(!/\s[-–—]\s/.test(t))
  assert.ok(kurkoosSiteReplyText({}).startsWith('היי, תודה'))
})

test('a topic sent as JSON or a vague choice never reaches the message (owner, 2026-12-22)', () => {
  const plain = 'היי אדי, ראינו שהשארתם פרטים באתר של קבוצת קורקוס.\nמתי נוח לכם שנדבר, היום או מחר?'
  assert.equal(kurkoosWelcomeText({ name: 'אדי', topic: '{"en":"Other","he":"אחר"}' }), plain)
  assert.equal(kurkoosWelcomeText({ name: 'אדי', topic: { he: 'אחר', en: 'Other' } }), plain)
  assert.equal(kurkoosWelcomeText({ name: 'אדי', topic: 'Other' }), plain)
  assert.ok(kurkoosWelcomeText({ name: 'אדי', topic: '{"he":"פיקוח פרויקטים","en":"Supervision"}' }).includes('לגבי פיקוח פרויקטים.'))
  assert.ok(!/[{}"]/.test(kurkoosWelcomeText({ topic: '{"he":"x"' })))
})
