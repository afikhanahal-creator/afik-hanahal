import test from 'node:test'
import assert from 'node:assert/strict'
import { israelLocal, fromIsraelLocal, dueIso, describeDue, followUpPresets, addFollowUp, updateTasks, nextFollowUp, dueReminders, reminderKey, reminderText, screenReminders, nextReminderAt, lateText, taskAgenda, agendaBucket } from './follow-up.js'

test('Israel wall clock both ways, across daylight saving', () => {
  assert.equal(fromIsraelLocal('2026-10-20', '09:00'), '2026-10-20T06:00:00.000Z')   // summer, UTC+3
  assert.equal(fromIsraelLocal('2026-11-03', '09:00'), '2026-11-03T07:00:00.000Z')   // winter, UTC+2
  assert.equal(israelLocal('2026-11-03T07:00:00.000Z'), '2026-11-03T09:00')
  assert.equal(dueIso('2026-10-20T09:00'), '2026-10-20T06:00:00.000Z')                // the board's old local value
  assert.equal(dueIso('2026-10-20'), '2026-10-20T06:00:00.000Z')                      // a date alone = 09:00
  assert.equal(dueIso('2026-10-20T06:00:00.000Z'), '2026-10-20T06:00:00.000Z')
  assert.equal(dueIso(''), '')
})

test('when, in words', () => {
  const now = Date.parse('2026-10-20T10:00:00Z')   // Tuesday 13:00 in Israel
  assert.equal(describeDue('2026-10-20T13:00:00Z', { now }), 'היום 16:00')
  assert.equal(describeDue('2026-10-21T07:00:00Z', { now }), 'מחר 10:00')
  assert.equal(describeDue('2026-10-23T07:00:00Z', { now }), 'יום שישי 10:00')
  assert.equal(describeDue('2026-11-10T08:00:00Z', { now }), '10.11 10:00')
  assert.equal(describeDue('2026-10-21T07:00:00Z', { now, lang: 'en' }), 'Tomorrow 10:00')
})

test('quick picks skip Saturday and today 17:00 only while it is early', () => {
  const fri = Date.parse('2026-10-23T07:00:00Z')   // Friday 10:00
  const p = followUpPresets(fri)
  assert.equal(p.find(x => x.id === 'tom9').at, fromIsraelLocal('2026-10-25', '09:00'))   // Saturday → Sunday
  assert.ok(p.some(x => x.id === 'today17'))
  assert.ok(!followUpPresets(Date.parse('2026-10-20T15:00:00Z')).some(x => x.id === 'today17'))   // 18:00 already
  assert.equal(p[0].label, 'בעוד שעה')
})

test('a follow-up task moves the lead follow-up date and stays in step', () => {
  const lead = { id: 7, name: 'דנה כהן', tasks: [{ id: 'a', text: 'לשלוח מסמכים', due: '', done: false }] }
  const { task, patch } = addFollowUp(lead, { due: '2026-10-22T07:00:00.000Z', now: 1 })
  assert.equal(task.text, 'לחזור לדנה')
  assert.equal(task.kind, 'followup'); assert.equal(task.remind, true)
  assert.equal(patch.tasks.length, 2)
  assert.equal(patch.followUp, '2026-10-22T10:00')
  const second = addFollowUp({ ...lead, tasks: patch.tasks }, { text: 'שיחה שנייה', due: '2026-10-21T07:00:00.000Z' })
  assert.equal(second.patch.followUp, '2026-10-21T10:00')   // the earliest open one
  const done = second.patch.tasks.map(t => (t.id === second.task.id ? { ...t, done: true } : t))
  assert.deepEqual(updateTasks({ tasks: second.patch.tasks }, done), { tasks: done, followUp: '2026-10-22T10:00' })
  assert.deepEqual(updateTasks({ tasks: done }, []), { tasks: [], followUp: '' })
  assert.deepEqual(updateTasks({ tasks: [] }, [{ id: 'x', text: 'y', done: false }]), { tasks: [{ id: 'x', text: 'y', done: false }] })   // a plain task leaves followUp alone
  assert.equal(nextFollowUp([]), '')
  assert.equal(addFollowUp(lead, { due: '' }), null)
})

test('which reminders go out: due, not done, not sent, not too late', () => {
  const now = Date.parse('2026-10-20T10:00:00Z')
  const t = (id, due, extra = {}) => ({ id, text: 'x', due, done: false, remind: true, kind: 'followup', createdAt: Date.parse('2026-10-19T00:00:00Z'), ...extra })
  const rows = [{ id: 1, name: 'א', phone: '0501234567', tasks: [
    t('due', '2026-10-20T09:55:00Z'), t('later', '2026-10-20T11:00:00Z'), t('done', '2026-10-20T09:00:00Z', { done: true }),
    t('quiet', '2026-10-20T09:00:00Z', { remind: false }), t('old', '2026-10-18T09:00:00Z'), t('sent', '2026-10-20T08:00:00Z', { remindedAt: 'x' }),
    t('past', '2026-10-20T09:00:00Z', { createdAt: Date.parse('2026-10-20T09:30:00Z') }), t('failed', '2026-10-20T09:30:00Z'), t('given', '2026-10-20T09:40:00Z'),
  ] }]
  const failed = rows[0].tasks.find(x => x.id === 'failed'), given = rows[0].tasks.find(x => x.id === 'given')
  const sent = { [reminderKey(1, failed)]: { tries: 1 }, [reminderKey(1, given)]: { tries: 3 } }
  assert.deepEqual(dueReminders(rows, sent, now).map(x => x.task.id), ['failed', 'due'])
  assert.deepEqual(dueReminders(rows, { ...sent, [reminderKey(1, failed)]: { ok: true, tries: 1 } }, now).map(x => x.task.id), ['due'])
  // moving the task gives it a new key, so the moved reminder goes out again
  assert.notEqual(reminderKey(1, t('a', '2026-10-20T09:00:00Z')), reminderKey(1, t('a', '2026-10-21T09:00:00Z')))
})

test('the reminder text: name, task, phone, when, links', () => {
  const now = Date.parse('2026-10-20T10:00:00Z')
  const s = reminderText({ id: 42, name: 'יוגב קידר', phone: '0543049491', campaign: 'זרובבל 15' }, { text: 'לשלוח הצעת מחיר', due: '2026-10-20T10:00:00Z' }, { now })
  assert.match(s, /^\*תזכורת: לחזור ליוגב קידר\*/)
  assert.match(s, /לשלוח הצעת מחיר/)
  assert.match(s, /על: זרובבל 15/)
  assert.match(s, /טלפון: 054-304-9491/)
  assert.match(s, /נקבע להיום 13:00/)
  assert.match(s, /https:\/\/wa\.me\/972543049491/)
  assert.match(s, /admin-panel\/leads\?lead=42/)
  assert.ok(!reminderText({ id: 1, name: 'דנה' }, { text: 'לחזור לדנה', due: '2026-10-20T10:00:00Z' }, { now }).includes('\nלחזור לדנה'))   // the default text isn't repeated
})

test('moving the next follow-up from the details field', async () => {
  const { setNextFollowUp } = await import('./follow-up.js')
  const a = setNextFollowUp({ name: 'רון', tasks: [] }, '2026-10-22T07:00:00.000Z')
  assert.equal(a.tasks.length, 1); assert.equal(a.tasks[0].remind, true); assert.equal(a.followUp, '2026-10-22T10:00')
  const moved = setNextFollowUp({ tasks: [{ ...a.tasks[0], remindedAt: 'x' }] }, '2026-10-23T07:00')
  assert.equal(moved.tasks.length, 1); assert.equal(moved.tasks[0].due, '2026-10-23T04:00:00.000Z'); assert.equal(moved.tasks[0].remindedAt, null)
  const plain = { id: 'p', text: 'מסמכים', done: false }
  assert.deepEqual(setNextFollowUp({ tasks: [plain, ...moved.tasks] }, ''), { tasks: [plain], followUp: '' })
})

test('a plain task reminds too, with what the lead looks for and the card link', () => {
  const now = Date.parse('2026-10-20T10:05:00Z')
  const lead = { id: 7, name: 'דנה בן כחיל', phone: '0586622442', campaign: 'זרובבל 15', needs: '3 חדרים, בתקציב של 3–4 מיליון', tasks: [{ id: 't1', text: 'לשלוח תשריט', due: '2026-10-20T10:00:00Z', kind: 'task', remind: true, createdAt: now - 864e5 }] }
  assert.deepEqual(dueReminders([lead], {}, now).map(x => x.task.id), ['t1'])
  const s = reminderText(lead, lead.tasks[0], { now })
  assert.match(s, /^\*תזכורת למשימה: דנה בן כחיל\*/)
  assert.match(s, /משימה: לשלוח תשריט/)
  assert.match(s, /על: זרובבל 15/)
  assert.match(s, /מחפשים: 3 חדרים/)
  assert.match(s, /טלפון: 058-662-2442/)
  assert.match(s, /admin-panel\/leads\?lead=7/)
})

test('on-screen reminders: due, not done, not seen, snoozed ones come back', () => {
  const now = Date.parse('2026-10-25T12:00:00Z')
  const t = (id, mins, extra = {}) => ({ id, text: 'x', due: new Date(now + mins * 60e3).toISOString(), remind: true, kind: 'followup', ...extra })
  const rows = [{ id: 7, name: 'דנה', tasks: [t('a', -5), t('b', 10), t('c', -3, { done: true }), t('d', -2, { remind: false }), t('e', -13 * 60), t('f', -1, { remindedAt: 1 })] }]
  assert.deepEqual(screenReminders(rows, {}, now).map(x => x.task.id), ['a', 'f'])   // the WhatsApp having gone out doesn't matter
  const ka = reminderKey(7, rows[0].tasks[0])
  assert.deepEqual(screenReminders(rows, { [ka]: { at: now } }, now).map(x => x.task.id), ['f'])
  assert.deepEqual(screenReminders(rows, { [ka]: { at: now, snooze: now + 60e3 } }, now).map(x => x.task.id), ['f'])
  assert.deepEqual(screenReminders(rows, { [ka]: { at: now, snooze: now - 1 } }, now).map(x => x.task.id), ['a', 'f'])
  assert.equal(nextReminderAt(rows, { [ka]: { snooze: now + 60e3 } }, now), now + 60e3)
  assert.equal(nextReminderAt(rows, {}, now), now + 10 * 60e3)
  assert.equal(lateText(now - 30e3, now), 'עכשיו')
  assert.equal(lateText(now - 25 * 60e3, now), 'באיחור 25 דק׳')
  assert.equal(lateText(now - 125 * 60e3, now), 'באיחור שעתיים')
})

test('the follow-ups column: upcoming first, then the past (newest first)', () => {
  const now = Date.parse('2026-10-25T12:00:00Z')
  const at = m => new Date(now + m * 60e3).toISOString()
  const rows = [
    { id: 1, tasks: [{ id: 'a', due: at(60), kind: 'followup' }, { id: 'b', due: at(-60), kind: 'task', done: true }, { id: 'n', text: 'no date' }] },
    { id: 2, tasks: [{ id: 'c', due: at(10), kind: 'followup' }, { id: 'd', due: at(-10), kind: 'followup' }] },
  ]
  const a = taskAgenda(rows, { now })
  assert.deepEqual(a.upcoming.map(x => x.task.id), ['c', 'a'])
  assert.deepEqual(a.past.map(x => x.task.id), ['d', 'b'])
  assert.deepEqual(a.overdue.map(x => x.task.id), ['d'])
  assert.deepEqual(taskAgenda(rows, { now, kind: 'followup' }).past.map(x => x.task.id), ['d'])
})

test('the follow-ups page groups: late, today, tomorrow, this week, later, done', () => {
  const now = Date.parse('2026-10-25T09:00:00Z')   // 12:00 in Israel
  const h = x => now + x * 3600e3
  assert.equal(agendaBucket(h(-1), false, now), 'late')
  assert.equal(agendaBucket(h(-1), true, now), 'done')
  assert.equal(agendaBucket(h(5), true, now), 'done')
  assert.equal(agendaBucket(h(5), false, now), 'today')
  assert.equal(agendaBucket(h(24), false, now), 'tomorrow')
  assert.equal(agendaBucket(h(24 * 5), false, now), 'week')
  assert.equal(agendaBucket(h(24 * 9), false, now), 'later')
})

test('reminders that make sense: none for an irrelevant lead, no follow-up call for a won deal, nothing old or already handled', async () => {
  const { reminderAllowed, closeForStage, screenReminders, dueReminders, lastTouch } = await import('./follow-up.js')
  const now = Date.parse('2026-11-02T12:10:00Z')
  const fu = { id: 'f1', kind: 'followup', text: 'לחזור', due: '2026-11-02T12:00:00.000Z', remind: true, createdAt: now - 864e5 }
  const task = { id: 't1', kind: 'task', text: 'לגבות עמלה', due: '2026-11-02T12:00:00.000Z', remind: true, createdAt: now - 864e5 }
  assert.equal(reminderAllowed({ leadStatus: 'irrelevant' }, task), false)
  assert.equal(reminderAllowed({ stage: 'won' }, fu), false)
  assert.equal(reminderAllowed({ stage: 'won' }, task), true)
  assert.equal(reminderAllowed({ crm_data: { leadStatus: 'contacted' } }, fu), true)
  // moving to "לא רלוונטי" closes both, to "won" only the follow-up
  const lead = { id: 1, tasks: [fu, task], followUp: '2026-11-02T14:00' }
  const p = closeForStage(lead, 'irrelevant', now)
  assert.equal(p.tasks.every(t => t.done && t.closedBy === 'stage:irrelevant'), true)
  assert.equal(p.followUp, '')
  const w = closeForStage(lead, 'won', now)
  assert.deepEqual(w.tasks.map(t => !!t.done), [true, false])
  assert.equal(closeForStage(lead, 'contacted', now), null)
  // the WhatsApp and the screen skip an irrelevant lead
  assert.equal(dueReminders([{ id: 1, stage: 'irrelevant', tasks: [fu] }], {}, now).length, 0)
  assert.equal(dueReminders([{ id: 1, stage: 'contacted', tasks: [fu] }], {}, now).length, 1)
  assert.equal(screenReminders([{ id: 1, leadStatus: 'irrelevant', tasks: [fu] }], {}, now).length, 0)
  // more than 2 h late → not a pop-up any more (it waits in the follow-ups screen)
  assert.equal(screenReminders([{ id: 1, tasks: [{ ...fu, due: '2026-11-02T09:00:00.000Z' }] }], {}, now).length, 0)
  // someone touched the lead after the due time (a call, a note, a stage change) → no pop-up
  assert.equal(screenReminders([{ id: 1, tasks: [fu], notes: [{ text: 'דיברנו', ts: now - 5 * 60e3 }] }], {}, now).length, 0)
  assert.equal(screenReminders([{ id: 1, tasks: [fu], notes: [{ text: 'ישן', ts: now - 864e5 }] }], {}, now).length, 1)
  assert.equal(lastTouch({ stageLog: [{ at: 5 }], lastCallAt: 9 }), 9)
})

test('who to call now: missed (≤ 48 h, the longest waiting first), then the next two hours; one per lead', async () => {
  const { callQueue, taskStatus } = await import('./follow-up.js')
  const now = Date.parse('2026-11-03T10:00:00+02:00')
  const H = 3600e3
  const it = (id, leadId, dueOff, extra = {}) => ({ key: id, lead: { id: leadId, phone: '0501234567' }, task: { id }, due: now + dueOff, done: false, ...extra })
  const items = [
    it('a', 1, -3 * H), it('b', 2, -1 * H), it('c', 3, -72 * H),           // c: missed too long ago → not in the strip
    it('d', 4, 30 * 60e3), it('e', 5, 5 * H), it('f', 6, 60 * 60e3, { done: true }),
    it('g', 1, 20 * 60e3),                                                  // same lead as a → only once
    { ...it('h', 7, -2 * H), lead: { id: 7, phone: '' } },                  // nobody to call
    it('i', 8, 5 * 60e3),                                                   // due in 5 minutes = now
  ]
  assert.deepEqual(callQueue(items, now).map(x => x.key), ['a', 'b', 'i', 'd'])
  assert.deepEqual(callQueue(items, now, { max: 2 }).map(x => x.key), ['a', 'b'])
  assert.equal(taskStatus(items[0], now), 'late')
  assert.equal(taskStatus(items[8], now), 'now')
  assert.equal(taskStatus(items[3], now), 'soon')
  assert.equal(taskStatus(items[4], now), 'later')
  assert.equal(taskStatus(items[5], now), 'done')
})

test('dueFromNow: words for how far a due time is', async () => {
  const { dueFromNow } = await import('./follow-up.js')
  const now = Date.parse('2026-11-05T10:00:00Z')
  const at = ms => new Date(now + ms).toISOString()
  assert.equal(dueFromNow(at(5 * 60e3), now), 'עכשיו')
  assert.equal(dueFromNow(at(40 * 60e3), now), 'בעוד 40 דק׳')
  assert.equal(dueFromNow(at(2 * 3600e3), now), 'בעוד שעתיים')
  assert.equal(dueFromNow(at(3 * 864e5), now), 'בעוד 3 ימים')
  assert.equal(dueFromNow(at(2 * 864e5), now), 'בעוד יומיים')
  assert.equal(dueFromNow(at(7 * 864e5), now), 'בעוד שבוע')
  assert.equal(dueFromNow(at(-3 * 3600e3), now), 'באיחור 3 שעות')
  assert.equal(dueFromNow(at(-2 * 864e5), now), 'באיחור יומיים')
  assert.equal(dueFromNow(at(30 * 864e5), now), 'בעוד חודש')
  assert.equal(dueFromNow(at(2 * 3600e3), now, 'en'), 'in 2 hours')
  assert.equal(dueFromNow('', now), '')
})

test('dueParts: a date tile and a full line in Israel time', async () => {
  const { dueParts } = await import('./follow-up.js')
  const p = dueParts('2026-11-06T07:00:00Z')   // Friday 09:00 in Israel (winter, UTC+2)
  assert.deepEqual(p, { day: 6, wd: 'ו׳', mon: 'נוב׳', time: '09:00', full: 'יום שישי, 6 בנובמבר' })
  assert.equal(dueParts('2026-05-03T07:00:00Z').mon, 'מאי')
  assert.equal(dueParts('2026-11-06T07:00:00Z', 'en').full, 'Friday, Nov 6')
  assert.equal(dueParts(''), null)
})

test('today: what passed today first, then the rest of today, then older missed ones; no reminder for a lead marked not relevant', async () => {
  const { todayQueue } = await import('./follow-up.js')
  const now = Date.parse('2026-12-29T10:00:00Z'), at = h => new Date(now + h * 3600e3).toISOString(), T = (id, h, x) => ({ id, kind: 'followup', due: at(h), ...x })
  const q = todayQueue([
    { id: 1, tasks: [T('a', 3), T('b', -1), T('done', -2, { done: true })] },
    { id: 2, tasks: [T('c', -2), T('old', -48), T('ancient', -24 * 30), T('tomorrow', 24)] },
    { id: 3, leadStatus: 'irrelevant', tasks: [T('no', -1)] },
  ], now)
  assert.deepEqual(q.items.map(x => x.task.id), ['c', 'b', 'a', 'old'])
  assert.deepEqual([q.late, q.today], [4, 1])
})
