import test from 'node:test'
import assert from 'node:assert/strict'
import { tagPhone, maskTagPhone, cleanPeople, applyPeopleOp, mergePeople, publicPeople, mentionAt, matchPeople, insertMention, taggedIn, withoutTags, mentionParts,
  nextDay, seriesDates, runOf, withFirst, hasPast, cleanDues, tagTasks, stopSeries, seriesLeft, tagReminderText } from './tag-people.js'
import { dueReminders } from './follow-up.js'

const P = [{ id: 'p_dana', name: 'דנה', phone: '972500000001' }, { id: 'p_gil1', name: 'גיל לוי', phone: '972500000002' }, { id: 'p_gil2', name: 'גיל כהן', phone: '972500000003' }]
const NOW = Date.parse('2026-12-29T10:00:00Z')   // a Tuesday

test('phones: any way of typing a mobile; a landline or half a number is refused', () => {
  for (const v of ['0500000001', '050-000-0001', '972500000001', '+972 50 000 0001', '9720500000001', '500000001']) assert.equal(tagPhone(v), '972500000001', v)
  for (const v of ['', '05000', '03-7001234', 'abc', '12345678901']) assert.equal(tagPhone(v), '', v)
  assert.equal(tagPhone('+1 415 555 0100'), '14155550100')
  assert.equal(maskTagPhone('972500000001'), '050-•••-0001')
})
test('the list: add, edit without retyping the phone, no name or number twice, remove', () => {
  let r = applyPeopleOp([], { op: 'save', name: ' דנה ', phone: '050-000-0001' })
  assert.equal(r.person.phone, '972500000001'); assert.match(r.person.id, /^p_/)
  const list = r.people
  assert.match(applyPeopleOp(list, { op: 'save', name: 'דנה', phone: '0500000009' }).error, /כבר ברשימה/)
  assert.match(applyPeopleOp(list, { op: 'save', name: 'רון', phone: '0500000001' }).error, /כבר שמור אצל דנה/)
  assert.match(applyPeopleOp(list, { op: 'save', name: 'רון', phone: '123' }).error, /לא תקין/)
  assert.match(applyPeopleOp(list, { op: 'save', name: '', phone: '0500000002' }).error, /שם/)
  r = applyPeopleOp(list, { op: 'save', id: list[0].id, name: 'דנה לוי' })
  assert.deepEqual(r.people, [{ id: list[0].id, name: 'דנה לוי', phone: '972500000001' }])
  assert.deepEqual(applyPeopleOp(list, { op: 'remove', id: list[0].id }).people, [])
  assert.equal(cleanPeople([...P, P[0]]).length, 3)
})
test('system users with a phone join the list; the browser never gets a whole number', () => {
  const m = mergePeople(P, [{ id: 'ab1', name: 'נועה', phone: '0500000009' }, { id: 'ab2', name: 'דנה ר', phone: '0500000001' }, { id: 'x', name: 'בלי טלפון' }, { id: 'y', name: 'כבוי', phone: '0500000010', active: false }])
  assert.deepEqual(m.map(p => p.id), ['p_dana', 'p_gil1', 'p_gil2', 'u:ab1'])
  assert.equal(m[0].user, 'ab2')
  assert.doesNotMatch(JSON.stringify(publicPeople(m)), /50000000|user/)
})
test('"@" under the caret: a query while typing, never in an email or after two words', () => {
  assert.deepEqual(mentionAt('לחזור @', 7), { start: 6, query: '' })
  assert.deepEqual(mentionAt('@דנ', 3), { start: 0, query: 'דנ' })
  assert.deepEqual(mentionAt('@גיל לו', 7), { start: 0, query: 'גיל לו' })
  assert.equal(mentionAt('a@b.co', 4), null)
  assert.equal(mentionAt('@דנה לחזור אליה', 15), null)
  assert.equal(mentionAt('@דנה\nעוד', 8), null)
  assert.equal(mentionAt('בלי', 3), null)
  assert.deepEqual(matchPeople(P, 'גי').map(p => p.id), ['p_gil1', 'p_gil2'])
  assert.deepEqual(matchPeople(P, 'כהן').map(p => p.id), ['p_gil2'])
  assert.deepEqual(insertMention('לדבר @דנ מחר', { start: 5 }, 8, 'דנה'), { text: 'לדבר @דנה מחר', caret: 10 })
})
test('who is tagged: the full name, a first name only when one person has it, each once, in order', () => {
  assert.deepEqual(taggedIn('@גיל כהן ו-@דנה, ושוב @דנה', P).map(p => p.id), ['p_gil2'].concat('p_dana'))
  assert.deepEqual(taggedIn('@גיל לחזור', P), [])
  assert.deepEqual(taggedIn('@גיל לחזור', P.slice(0, 2)).map(p => p.id), ['p_gil1'])
  assert.deepEqual(taggedIn('@דנהל', P), [])
  assert.deepEqual(taggedIn('mail@דנה', P), [])
  assert.equal(withoutTags('@דנה, לחזור אליה לגבי המחיר', P), 'לחזור אליה לגבי המחיר')
  assert.equal(withoutTags('לחזור אליה @גיל לוי', P), 'לחזור אליה')
  assert.deepEqual(mentionParts('היי @דנה מחר', ['דנה']), [{ t: 'היי ' }, { t: '@דנה', tag: true }, { t: ' מחר' }])
})
test('day after day at the same hour, Saturday skipped, also over the clock change', () => {
  assert.deepEqual(seriesDates('2026-12-31T07:00:00.000Z', 4), ['2026-12-31T07:00:00.000Z', '2027-01-01T07:00:00.000Z', '2027-01-03T07:00:00.000Z', '2027-01-04T07:00:00.000Z'])
  assert.equal(nextDay('2027-03-25T07:00:00.000Z'), '2027-03-26T06:00:00.000Z')   // summer time starts: still 9:00 in Israel
  assert.equal(seriesDates('2026-12-31T07:00:00.000Z', 99).length, 14)
  const three = seriesDates('2026-12-29T14:00:00.000Z', 3)
  assert.equal(runOf(three), 3); assert.equal(runOf([three[0], three[2]]), 0); assert.equal(runOf([three[0]]), 1); assert.equal(runOf([]), 0)
  assert.deepEqual(withFirst(three, '2026-12-30T07:00:00.000Z'), seriesDates('2026-12-30T07:00:00.000Z', 3))
  assert.deepEqual(withFirst([three[0], three[2]], '2026-12-30T07:00:00.000Z'), ['2026-12-30T07:00:00.000Z', three[2]])
  assert.equal(hasPast(three, NOW), false); assert.equal(hasPast(three, Date.parse('2026-12-29T14:05:00Z')), true)
  assert.deepEqual(cleanDues(['2027-01-02T07:00:30.000Z', '', '2027-01-01T07:00:00.000Z', '2027-01-02T07:00:00.000Z']), ['2027-01-01T07:00:00.000Z', '2027-01-02T07:00:00.000Z'])
})
test('a task per date on the lead, due like any reminder; the series stops together', () => {
  const lead = { id: 5, name: 'רונית כהן', tasks: [{ id: 'old', kind: 'followup', due: '2027-02-01T07:00:00.000Z', done: false }] }
  const r = tagTasks(lead, { text: '@דנה לחזור אליה לגבי המחיר', people: [P[0]], dues: seriesDates('2026-12-30T07:00:00.000Z', 3), noteId: 'n1', now: NOW })
  assert.equal(r.tasks.length, 3)
  assert.deepEqual(r.tasks.map(t => [t.text, t.kind, t.remind, t.n, t.of, t.notify[0]]), [1, 2, 3].map(n => ['לחזור אליה לגבי המחיר', 'followup', true, n, 3, 'p_dana']))
  assert.equal(r.patch.tasks.length, 4); assert.equal(r.patch.followUp, '2026-12-30T09:00')
  const after = { ...lead, ...r.patch }
  assert.equal(dueReminders([after], {}, Date.parse('2026-12-30T07:00:20Z')).length, 1)
  assert.equal(seriesLeft(after.tasks, r.tasks[0]).length, 3)
  const stop = stopSeries(after, r.tasks[0].series, NOW)
  assert.deepEqual(stop.tasks.map(t => t.done), [false, true, true, true]); assert.equal(stop.followUp, '2027-02-01T09:00')
  const plain = tagTasks(lead, { text: '', dues: ['2026-12-30T07:00:00.000Z'], now: NOW }).tasks[0]
  assert.equal(plain.text, 'לחזור לרונית'); assert.ok(!('notify' in plain) && !('series' in plain))
  assert.equal(tagTasks(lead, { text: 'x', people: P, dues: [] }), null)
})
test('the message says who, what they are connected to, the note and the phone; the card link only for a system user', () => {
  const lead = { id: 5, name: 'רונית כהן', phone: '0521234567', campaign: 'קמפיין', projectName: 'זרובבל 15', needs: '4 חדרים' }
  const task = { text: 'לחזור אליה לגבי המחיר', due: '2026-12-29T14:00:00.000Z', kind: 'followup', n: 2, of: 3 }
  const s = tagReminderText(lead, task, { name: 'גיל לוי' }, { now: NOW })
  assert.equal(s, ['היי גיל, תזכורת מאפיק הנחל:', '*לחזור לרונית כהן*\nקשור ל: זרובבל 15', '*ההערה:* לחזור אליה לגבי המחיר\n*מחפשים:* 4 חדרים', '*טלפון לחזרה:*\n+972 52-123-4567',
    '*לכתוב בוואטסאפ:*\nhttps://wa.me/972521234567', 'נקבע להיום 16:00 · תזכורת 2 מתוך 3'].join('\n\n'))
  const land = tagReminderText({ ...lead, phone: '09-7441234' }, task, { name: 'גיל' }, { now: NOW })
  assert.ok(land.includes('+97297441234') && !land.includes('wa.me'), 'a landline has no WhatsApp link')
  assert.match(tagReminderText(lead, task, { name: 'גיל', user: 'a1' }, { now: NOW }), /כרטיס הליד:\*\n.*lead=5$/)
  assert.doesNotMatch(tagReminderText({ name: 'רונית' }, { ...task, text: 'לחזור לרונית' }, { name: 'גיל' }, { now: NOW }), /ההערה|קשור|טלפון|undefined/)
})
