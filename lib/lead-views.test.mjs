import test from 'node:test'
import assert from 'node:assert/strict'
import { leadViews, dueByTonight, goneQuiet, touched, LEAD_VIEWS } from '../src/lib/leadViews.js'

const now = Date.parse('2026-12-29T10:00:00Z')            // 12:00 in Israel
const H = 3600e3, D = 24 * H
const task = (h, x = {}) => ({ id: 't', kind: 'followup', due: new Date(now + h * H).toISOString(), done: false, ...x })
const ids = xs => xs.map(l => l.id).join()

test('today = everything due until midnight in Israel, late ones too, done and closed ones not', () => {
  assert.ok(dueByTonight({ tasks: [task(-50)] }, now))
  assert.ok(dueByTonight({ tasks: [task(11.5)] }, now), '23:30 is still today')
  assert.ok(!dueByTonight({ tasks: [task(12.5)] }, now), '00:30 is tomorrow')
  assert.ok(!dueByTonight({ tasks: [task(-1, { done: true })] }, now))
  assert.ok(!dueByTonight({ leadStatus: 'irrelevant', tasks: [task(-1)] }, now))
  assert.ok(dueByTonight({ followUp: '2026-12-29T17:00' }, now), 'a follow-up date with no task counts')
})

test('touched: a person did something; a system note is not a person', () => {
  assert.ok(!touched({ notes: [{ ts: now, text: '🔗 שויך לפרויקט' }] }))
  assert.ok(touched({ notes: [{ ts: now, text: 'שיחה טובה' }] }))
  assert.ok(touched({ stageLog: [{ at: now }] }) && touched({ lastCallAt: now }) && !touched({}))
})

test('quiet: a week without contact, unless WhatsApp or a planned follow-up says otherwise', () => {
  const l = { leadStatus: 'discovery', ts: now - 20 * D, notes: [{ ts: now - 9 * D, text: 'x' }] }
  assert.ok(goneQuiet(l, null, now))
  assert.ok(!goneQuiet(l, { in: 0, out: now - 2 * D }, now), 'we wrote two days ago')
  assert.ok(!goneQuiet({ ...l, tasks: [task(48)] }, null, now), 'a follow-up is planned')
  assert.ok(!goneQuiet({ ...l, leadStatus: 'won' }, null, now) && !goneQuiet({ ...l, leadStatus: 'new' }, null, now))
})

test('the views keep the order and are honest when WhatsApp times are missing', () => {
  const leads = [{ id: 'a', ts: now - H, phone: '1' }, { id: 'b', ts: now - 30 * D, leadStatus: 'contacted', phone: '2' }, { id: 'c', ts: now - 2 * D, leadStatus: 'won' }]
  const v = leadViews(leads, { waiting: p => p === '2', now })
  assert.equal(ids(v.all), 'a,b,c'); assert.equal(ids(v.week), 'a,c'); assert.equal(ids(v.untouched), 'a'); assert.equal(ids(v.waiting), 'b')
  assert.equal(v.quiet, null)
  assert.equal(ids(leadViews(leads, { wa: () => null, now }).quiet), 'b')
  for (const x of LEAD_VIEWS) assert.ok(x.he && x.en && x.id in v)
})
