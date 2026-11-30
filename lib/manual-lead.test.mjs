import { test } from 'node:test'
import assert from 'node:assert/strict'
import { manualLeadRow, localPhone, cleanTask, withTask } from './manual-lead.js'

test('a lead added by hand: phone or email, its project, stage, first note and source', () => {
  const now = 1_800_000_000_000
  const r = manualLeadRow({ name: 'Ronen Cohen', phone: '+972 52-123-4567', projectId: 'p_zr15', projectName: 'זרובבל 15', leadStatus: 'contacted', source: 'referral', sourceDetail: 'דנה מהבניין', note: 'מחפש 4 חדרים' }, 'רונן כהן', now)
  assert.equal(r.row.name, 'רונן כהן'); assert.equal(r.row.phone, '0521234567'); assert.equal(r.row.source, 'manual_referral')
  assert.equal(r.row.prop_title, 'זרובבל 15')
  assert.equal(r.row.crm_data.projectId, 'p_zr15'); assert.equal(r.row.crm_data.leadStatus, 'contacted')
  assert.equal(r.row.crm_data.originalName, 'Ronen Cohen')
  assert.equal(r.row.crm_data.notes[0].text, 'מחפש 4 חדרים')
  assert.deepEqual(r.row.crm_data.origin, { channel: 'manual', by: 'office', detail: 'דנה מהבניין' })
  assert.ok(manualLeadRow({ name: 'x' }).error)
  assert.ok(manualLeadRow({ phone: '123' }).error)
  assert.ok(manualLeadRow({ email: 'nope' }).error)
  assert.equal(manualLeadRow({ email: 'A@B.co' }).row.email, 'a@b.co')
  assert.equal(manualLeadRow({ phone: '0501234567', projectId: 'bad id' }).row.crm_data.projectId, undefined)
  assert.equal(manualLeadRow({ phone: '0501234567', leadStatus: 'weird' }).row.crm_data.leadStatus, 'new')
  assert.equal(localPhone('521234567'), '0521234567')
})

test('a lead from a chat can carry its "get back to them" task (with the follow-up date)', () => {
  const now = Date.parse('2026-11-30T08:00:00Z')
  const due = '2026-12-01T07:00:00.000Z'
  const r = manualLeadRow({ phone: '0521234567', channel: 'whatsapp', task: { id: 'abc123', text: 'לחזור לרונן', due, remind: true } }, 'רונן', now)
  const t = r.row.crm_data.tasks[0]
  assert.deepEqual(t, { id: 'abc123', text: 'לחזור לרונן', due, done: false, createdAt: now, kind: 'followup', remind: true, by: 'chat' })
  assert.equal(r.row.crm_data.followUp, '2026-12-01T09:00')
  assert.equal(r.row.source, 'whatsapp')
  // a Latin name typed on the screen: the task follows the Hebrew name the lead is saved under
  assert.equal(manualLeadRow({ name: 'Inas Haddad', phone: '0541112233', task: { text: 'לחזור לInas', due } }, 'אינאס חדאד', now).row.crm_data.tasks[0].text, 'לחזור לאינאס')
  assert.equal(manualLeadRow({ name: 'Inas', phone: '0541112233', task: { text: 'להתקשר בערב', due } }, 'אינאס', now).row.crm_data.tasks[0].text, 'להתקשר בערב')
  // a bad task is left out, the lead is still saved
  assert.equal(manualLeadRow({ phone: '0521234567', task: { text: '', due } }).row.crm_data.tasks, undefined)
  assert.equal(manualLeadRow({ phone: '0521234567', task: { text: 'x', due: 'soon' } }).row.crm_data.tasks, undefined)
  assert.equal(cleanTask({ text: 'x', due, remind: false }, now).remind, false)
  assert.equal(cleanTask({ text: 'x', due, id: 'bad id!' }, now).id, `t${now.toString(36)}`)
})

test('a task added to an existing lead keeps its tasks and moves followUp to the earliest open one', () => {
  const later = { id: 't1', text: 'a', due: '2026-12-05T07:00:00.000Z', done: false, kind: 'followup', remind: true }
  const sooner = { id: 't2', text: 'b', due: '2026-12-01T07:00:00.000Z', done: false, kind: 'followup', remind: true }
  const c = withTask({ leadStatus: 'contacted', tasks: [later], followUp: '2026-12-05T09:00' }, sooner)
  assert.equal(c.leadStatus, 'contacted')
  assert.deepEqual(c.tasks.map(t => t.id), ['t1', 't2'])
  assert.equal(c.followUp, '2026-12-01T09:00')
  assert.equal(withTask(null, sooner).tasks.length, 1)
})
