import test from 'node:test'
import assert from 'node:assert/strict'
import { properHebrew, contactPlan, contactStamp, syncLeadContacts, leadCheck, contactProject, contactName } from './lead-contact-sync.js'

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
  assert.deepEqual(contactPlan(lead), { act: 'write', why: 'new', name: 'רונן כהן' })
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

test('the contact carries the lead\'s project: a Meta campaign or a project chosen by hand; a site form keeps the name alone', async () => {
  const projects = [{ id: 'p_h', name: 'הנרייטה סאלד 22-24', color: '', town: '', status: 'active', aliases: [] }]
  const meta = { name: 'ויקי', phone: '0536069941', source: 'meta', prop_title: 'הנרייטה סאלד 22-24 - v2 (כוונה גבוהה)', crm_data: { metaLeadId: 'm1', campaignName: 'הנרייטה סאלד 22-24 - v2 (כוונה גבוהה)' } }
  const byHand = { name: 'רונן כהן', phone: '0541111111', crm_data: { projectId: 'p_h', projectName: 'הנרייטה סאלד 22-24' } }
  const site = { name: 'מיכל לוי', phone: '0543333333', source: 'website', crm_data: {} }
  assert.equal(contactProject(byHand, projects), 'הנרייטה סאלד 22-24')
  assert.equal(contactName(byHand, 'הנרייטה סאלד 22-24'), 'רונן כהן · הנרייטה סאלד 22-24')
  assert.equal(contactProject(site, projects), '')
  assert.equal(contactName({ name: 'דנה · זרובבל 15' }, 'הנרייטה סאלד 22-24'), 'דנה · זרובבל 15')   // a name that already says its project stays
  // the phone holds the bare name (or nothing) → written again with the project; then done
  const p1 = contactPlan(byHand, { bookName: 'רונן כהן', project: 'הנרייטה סאלד 22-24' })
  assert.deepEqual([p1.act, p1.name], ['write', 'רונן כהן · הנרייטה סאלד 22-24'])
  assert.equal(contactPlan(byHand, { bookName: 'רונן כהן · הנרייטה סאלד 22-24', project: 'הנרייטה סאלד 22-24' }).act, 'done')
  // the office's own label for the number is still never overwritten
  assert.equal(contactPlan(byHand, { bookName: 'רונן מהבנק', project: 'הנרייטה סאלד 22-24' }).act, 'keep')
  // the pass: Meta lead + a lead in a project by hand get the project; switched off → the name alone
  const db = fakeDb([{ id: 1, ...meta }, { id: 2, ...byHand }, { id: 3, ...site }])
  const writes = [], book = new Map([['999999999', { name: 'מישהו' }]])
  const deps = { phoneBook: async () => book, saveWaContact: async (p, n) => { writes.push(n); return { ok: true, saved: n, synced: true } }, officeTails: [], projects: async () => projects }
  await syncLeadContacts(db, deps, { all: true })
  assert.ok(writes.includes('רונן כהן · הנרייטה סאלד 22-24'))
  assert.ok(writes.includes('מיכל לוי'))
  assert.ok(writes.some(n => n.startsWith('ויקי · ')), writes.join(' | '))
  const db2 = fakeDb([{ id: 2, ...byHand }]), w2 = []
  await syncLeadContacts(db2, { ...deps, saveWaContact: async (p, n) => { w2.push(n); return { ok: true, saved: n } }, projectInName: async () => false }, { all: true })
  assert.deepEqual(w2, ['רונן כהן'])
})

test('force: the office\'s own names are updated too — a fuller name of the same person keeps its surname, the old name is kept', async () => {
  const lead = { name: 'רונן', phone: '0541111111', crm_data: { projectId: 'p1', projectName: 'זרובבל 15' } }
  assert.equal(contactPlan(lead, { bookName: 'רונן כהן', project: 'זרובבל 15' }).act, 'keep')
  const f = contactPlan(lead, { bookName: 'רונן כהן', project: 'זרובבל 15', force: true })
  assert.deepEqual([f.act, f.why, f.name, f.prev], ['write', 'force-fuller', 'רונן כהן · זרובבל 15', 'רונן כהן'])
  const g = contactPlan(lead, { bookName: 'יוסי רואה חשבון', project: 'זרובבל 15', force: true })
  assert.deepEqual([g.act, g.why, g.name], ['write', 'force', 'רונן · זרובבל 15'])
  assert.equal(contactPlan(lead, { bookName: 'רונן כהן · זרובבל 15', project: 'זרובבל 15', force: true }).act, 'done')
  const db = fakeDb([{ id: 1, ...lead }, { id: 2, name: 'מיכל לוי', phone: '0542222222', crm_data: {} }])
  const book = new Map([['541111111', { name: 'רונן כהן' }], ['542222222', { name: 'המנעולן' }]])
  const writes = []
  const deps = { phoneBook: async () => book, saveWaContact: async (p, n) => { writes.push(n); return { ok: true, saved: n } }, officeTails: [], projects: async () => [{ id: 'p1', name: 'זרובבל 15', color: '', town: '', status: 'active', aliases: [] }] }
  const r = await syncLeadContacts(db, deps, { all: true, force: true })
  assert.deepEqual(writes.sort(), ['מיכל לוי', 'רונן כהן · זרובבל 15'].sort())
  assert.equal(r.forced + r.fuller, 2)
  const row = db.rows ? db.rows.find(x => x.id === 2) : null
  if (row) assert.equal(row.crm_data.waContact.prevBook, 'המנעולן')
})

test('two leads with one phone: only the newest names the contact (they used to overwrite each other every run)', async () => {
  const db = fakeDb([
    { id: 1, name: 'דנה לוי', phone: '0541111111', created_at: '2026-10-01T10:00:00Z', crm_data: {} },
    { id: 2, name: 'דנה כהן', phone: '+972541111111', created_at: '2026-12-01T10:00:00Z', crm_data: {} },
  ])
  const writes = [], book = new Map([['999999999', { name: 'מישהו' }]])
  const deps = { phoneBook: async () => book, saveWaContact: async (p, n) => { writes.push(n); book.set('541111111', { name: n }); return { ok: true, saved: n } }, officeTails: [] }
  const r = await syncLeadContacts(db, deps, { all: true, force: true })
  assert.deepEqual(writes, ['דנה כהן'])
  assert.equal(r.skip.shared, 1)
  writes.length = 0
  await syncLeadContacts(db, deps, { all: true, force: true })
  assert.deepEqual(writes, [])
  // a number that failed 3 times is left alone even when forcing
  const gone = { name: 'רון', phone: '0549999999', crm_data: { waContact: { ok: false, name: 'רון', tries: 3 } } }
  assert.equal(contactPlan(gone, { bookName: 'מישהו אחר', force: true }).why, 'gave-up')
})
