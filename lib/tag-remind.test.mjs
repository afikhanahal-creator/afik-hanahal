import test from 'node:test'
import assert from 'node:assert/strict'

// A due reminder with tagged people, end to end through remindTasks() with a fake database and a fake WhatsApp: the office line and every
// tagged person get it once, a refusal is tried again only for whoever didn't get it, and the task says who did.
process.env.WA_GREENAPI_INSTANCE = '7105000001'
process.env.WA_GREENAPI_TOKEN = 'test-token'
process.env.SUPABASE_URL = 'https://supa.test'
process.env.SUPABASE_SERVICE_KEY = 'k'
const NOW = Date.parse('2026-12-30T07:00:20Z')
const settings = { tag_people: [{ id: 'p_dana', name: 'דנה', phone: '0500000001' }, { id: 'p_gil1', name: 'גיל לוי', phone: '0500000002' }], admin_users: [] }
let refuse = new Set(), down = false, sends = []
const task = { id: 't1', kind: 'followup', text: 'לחזור אליה לגבי המחיר', due: '2026-12-30T07:00:00.000Z', remind: true, done: false, createdAt: 1, notify: ['p_dana', 'p_gil1', 'p_old'], notifyNames: ['דנה', 'גיל לוי', 'עוזב'], series: 's1', n: 1, of: 2 }
const fresh = () => ({ id: 501, name: 'רונית כהן', phone: '0521234567', crm_data: { projectName: 'זרובבל 15', campaignName: 'קמפיין אחר', tasks: [{ ...task }, { ...task, id: 't2', n: 2, due: '2026-12-31T07:00:00.000Z' }] } })
let lead = fresh()
globalThis.fetch = async (url, opts = {}) => {
  const u = decodeURIComponent(String(url)), body = opts.body ? JSON.parse(opts.body) : null
  const res = (b, status = 200) => ({ ok: status < 300, status, headers: { get: () => null }, text: async () => JSON.stringify(b), json: async () => b })
  const key = /\/app_settings\?key=(?:eq\.|in\.\()([a-z_]+)/.exec(u)?.[1]
  if (key === 'tag_people' && down) return res('', 500)
  if (key) return res(settings[key] !== undefined ? [{ value: settings[key], updated_at: 'x' }] : [])
  if (u.includes('/app_settings?on_conflict')) { settings[body.key] = body.value; return res('', 201) }
  if (u.includes('/contacts?select=')) return res([{ id: lead.id, name: lead.name, phone: lead.phone, tasks: lead.crm_data.tasks, campaign: lead.crm_data.campaignName, projectName: lead.crm_data.projectName }])
  if (u.includes('/contacts?id=eq.') && opts.method === 'PATCH') { lead = { ...lead, crm_data: body.crm_data }; return res('', 204) }
  if (u.includes('/contacts?id=eq.')) return res([lead])
  if (u.includes('/sendMessage/')) { const p = body.chatId.replace('@c.us', ''); if (refuse.has(p)) return res({ message: 'no' }, 400); sends.push({ p, text: body.message }); return res({ idMessage: 'N' + sends.length }) }
  return res([])
}
const { remindTasks } = await import('./automations.js')
const reset = () => { lead = fresh(); sends = []; refuse = new Set(); down = false; delete settings.task_reminders; for (const k of Object.keys(settings)) if (/remind/.test(k)) delete settings[k] }

test('the office line and everyone tagged get it once; the next day waits for its own hour', async () => {
  reset()
  assert.equal((await remindTasks({ now: NOW })).tagged, 2)
  assert.deepEqual(sends.map(s => s.p), ['972559811814', '972500000001', '972500000002'])
  assert.match(sends[0].text, /^\*תזכורת: לחזור לרונית כהן\*[\s\S]*על: זרובבל 15[\s\S]*תזכורת 1 מתוך 2[\s\S]*נשלח גם לדנה, גיל לוי/)
  assert.match(sends[1].text, /^היי דנה, תזכורת מאפיק הנחל:\n\n\*לחזור לרונית כהן\*\nקשור ל: זרובבל 15\n\n\*ההערה:\* לחזור אליה לגבי המחיר\n/)
  const [a, b] = lead.crm_data.tasks
  assert.ok(a.remindedAt); assert.deepEqual(a.notified, { p_dana: 'sent', p_gil1: 'sent', p_old: 'gone' }); assert.ok(!b.remindedAt)
  assert.equal((await remindTasks({ now: NOW + 60e3 })).due, 0); assert.equal(sends.length, 3)
  await remindTasks({ now: Date.parse('2026-12-31T07:00:10Z') })
  assert.equal(sends.length, 6)
})
test('one refusal: only that person is tried again, and after three tries the task says so', async () => {
  reset(); refuse.add('972500000002')
  await remindTasks({ now: NOW }); assert.ok(!lead.crm_data.tasks[0].remindedAt)
  await remindTasks({ now: NOW + 60e3 }); await remindTasks({ now: NOW + 120e3 })
  assert.deepEqual(sends.map(s => s.p), ['972559811814', '972500000001'])
  assert.deepEqual(lead.crm_data.tasks[0].notified, { p_dana: 'sent', p_gil1: 'failed', p_old: 'gone' })
  assert.ok(lead.crm_data.tasks[0].remindedAt)
})
test('the people list cannot be read: the office gets it now, the people a minute later', async () => {
  reset(); down = true
  await remindTasks({ now: NOW }); assert.deepEqual(sends.map(s => s.p), ['972559811814'])
  down = false
  await remindTasks({ now: NOW + 60e3 }); assert.deepEqual(sends.map(s => s.p), ['972559811814', '972500000001', '972500000002'])
})
