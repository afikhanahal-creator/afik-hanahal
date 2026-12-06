import test from 'node:test'
import assert from 'node:assert/strict'
import { properHebrew, contactPlan, contactStamp, syncLeadContacts, leadCheck } from './lead-contact-sync.js'

test('a name fit for the phone is proper Hebrew: no Latin, not a phone number, not a test', () => {
  assert.ok(properHebrew('רונן כהן'))
  assert.ok(properHebrew('רונן · זרובבל 15'))
  assert.ok(!properHebrew('Ronen Cohen'))
  assert.ok(!properHebrew('רונן Cohen'))
  assert.ok(!properHebrew('054-1234567'))
  assert.ok(!properHebrew('ליד בדיקה'))
  assert.ok(!properHebrew(''))
})

test('the plan: new → write, already in the phone → done, the office\'s other name → keep, a worse form → replace', () => {
  const lead = { name: 'רונן כהן', phone: '0541234567', crm_data: {} }
  assert.deepEqual(contactPlan(lead), { act: 'write', why: 'new' })
  assert.equal(contactPlan(lead, { bookName: 'רונן כהן' }).act, 'done')
  assert.equal(contactPlan({ ...lead, crm_data: { waContact: { ok: true, name: 'רונן כהן' } } }).act, 'done')
  assert.equal(contactPlan(lead, { bookName: 'יוסי רואה חשבון' }).act, 'keep', 'another name the office saved is never overwritten')
  assert.equal(contactPlan(lead, { bookName: 'רונן הקבלן' }).act, 'keep', 'the same first name with the office\'s label stays')
  assert.equal(contactPlan(lead, { bookName: 'Ronen' }).act, 'write', 'a Latin name is replaced')
  assert.equal(contactPlan(lead, { bookName: 'רונן' }).act, 'write', 'the first name alone is replaced by the full one')
  assert.equal(contactPlan({ ...lead, name: 'רונן כהן · זרובבל 15' }, { bookName: 'רונן כהן' }).act, 'write', 'the project added')
  assert.equal(contactPlan({ ...lead, name: 'Ronen' }).why, 'not-hebrew')
  assert.equal(contactPlan({ ...lead, phone: '' }).why, 'no-phone')
  assert.equal(contactPlan(lead, { officeTails: ['541234567'] }).why, 'office')
  assert.equal(contactPlan({ ...lead, crm_data: { waContact: { ok: false, name: 'רונן כהן', tries: 3 } } }).why, 'gave-up')
  assert.equal(contactPlan({ ...lead, crm_data: { waContact: { ok: true, name: 'רונן' } } }).act, 'write', 'a renamed lead is written again')
  assert.equal(contactStamp({ name: 'רונן כהן', tries: 1 }, 'רונן כהן', { ok: false, error: 'x' }).tries, 2)
})

function fakeDb(rows) {
  const tbl = { contacts: rows.map(r => structuredClone(r)), wa_messages: [], app_settings: [] }
  const q = (name) => {
    let list = tbl[name], one = false
    const api = {
      select() { return api }, range() { return api }, gte() { return api }, gt() { return api }, limit() { return api }, not() { return api }, in() { return api },
      eq(k, v) { list = list.filter(r => r[k] === v); return api },
      maybeSingle() { one = true; return api },
      update(patch) { return { eq: (k, v) => { for (const r of tbl[name]) if (r[k] === v) Object.assign(r, patch); return Promise.resolve({ error: null }) } } },
      then(ok) { return Promise.resolve({ data: one ? (list[0] || null) : list, error: null }).then(ok) },
    }
    return api
  }
  return { from: q, tbl }
}

test('the pass writes each new Hebrew name once, keeps the office\'s other names, stamps the lead; a second run writes nothing', async () => {
  const db = fakeDb([
    { id: 1, name: 'רונן כהן', phone: '0541111111', crm_data: { notes: [1] } },
    { id: 2, name: 'Dana Levi', phone: '0542222222', crm_data: {} },
    { id: 3, name: 'מיכל לוי', phone: '0543333333', crm_data: {} },
    { id: 4, name: 'אבי בן דוד', phone: '0544444444', crm_data: {} },
  ])
  const writes = []
  const book = new Map([['543333333', { name: 'מיכל לוי' }], ['544444444', { name: 'אבי הקבלן מהשכונה' }]])
  const deps = { phoneBook: async () => book, saveWaContact: async (p, n) => { writes.push([p, n]); book.set(p.slice(-9), { name: n }); return { ok: true, saved: n, synced: true } }, officeTails: [] }
  const r = await syncLeadContacts(db, deps, { all: true })
  assert.deepEqual(writes, [['0541111111', 'רונן כהן']])
  assert.equal(r.written, 1); assert.equal(r.keep, 1); assert.equal(r.skip['not-hebrew'], 1); assert.equal(r.done, 1)
  const ronen = db.tbl.contacts.find(x => x.id === 1)
  assert.equal(ronen.crm_data.waContact.ok, true); assert.equal(ronen.crm_data.waContact.name, 'רונן כהן')
  assert.deepEqual(ronen.crm_data.notes, [1], 'the rest of crm_data stays')
  assert.equal(db.tbl.contacts.find(x => x.id === 3).crm_data.waContact.how, 'book', 'already in the phone → stamped, not written')
  const again = await syncLeadContacts(db, deps, { all: true })
  assert.equal(again.written, 0)
  assert.equal(writes.length, 1)
  // a failure is stamped and tried again later, up to 3 times
  const db2 = fakeDb([{ id: 9, name: 'שירה', phone: '0549999999', crm_data: {} }])
  const deps2 = { ...deps, phoneBook: async () => new Map([['500000000', { name: 'אחר' }]]), saveWaContact: async () => ({ ok: false, error: 'Green API 466' }) }
  for (let i = 0; i < 4; i++) await syncLeadContacts(db2, deps2, { all: true })
  assert.equal(db2.tbl.contacts[0].crm_data.waContact.tries, 3)
  assert.equal((await syncLeadContacts(db2, deps2, { all: true, dry: true })).skip['gave-up'], 1)
})

test('an unreadable phone book stops the pass — nothing is written blind', async () => {
  const db = fakeDb([{ id: 1, name: 'רונן כהן', phone: '0541111111', crm_data: {} }])
  let writes = 0, reads = 0
  const r = await syncLeadContacts(db, { bookWait: 1, phoneBook: async () => { reads++; return new Map() }, saveWaContact: async () => { writes++; return { ok: true } } }, { all: true })
  assert.equal(r.error, 'phone-book-unreadable')
  assert.equal(writes, 0)
  assert.equal(reads, 3, 'read three times before giving up')
})
