// The WhatsApp intelligence end to end, with an in-memory database (the supabase-js calls it makes) and Claude / Green API
// mocked: a new number becomes a lead in the right project with its Hebrew name saved on the phone's WhatsApp; an existing lead is
// updated (never a second lead); a second project becomes an interest; a supplier is set aside; a double webhook is read once; a
// failed WhatsApp rename is reported as failed; two close projects are never guessed.
import test from 'node:test'
import assert from 'node:assert/strict'
import { processPhone, onIncoming, tick, list, act, projectNames, bookNamesPass, nameCheck, __setDeps } from './wa-intel-server.js'

function fakeDb(init = {}) {
  const T = { app_settings: [], contacts: [], wa_messages: [], ...structuredClone(init) }
  let nextId = 1000
  const pk = t => (t === 'app_settings' ? 'key' : 'id')
  function q(table) {
    const st = { filters: [], order: null, limit: null, op: 'select', payload: null, single: false, maybe: false, sel: false }
    const rows = () => T[table].filter(r => st.filters.every(f => f(r)))
    const exec = () => {
      if (st.op === 'insert') {
        const list = [].concat(st.payload).map(r => ({ ...r }))
        for (const r of list) {
          if (table === 'app_settings' && T[table].some(x => x.key === r.key)) return { data: null, error: { message: 'duplicate key', code: '23505' } }
          if (table === 'contacts' && r.id == null) r.id = nextId++
          T[table].push(r)
        }
        return { data: st.single ? list[0] : list, error: null }
      }
      if (st.op === 'upsert') { for (const r of [].concat(st.payload)) { const i = T[table].findIndex(x => x[pk(table)] === r[pk(table)]); if (i >= 0) T[table][i] = { ...T[table][i], ...r }; else T[table].push({ ...r }) } return { data: null, error: null } }
      if (st.op === 'update') { const hit = rows(); for (const r of hit) Object.assign(r, structuredClone(st.payload)); return { data: st.single ? hit[0] || null : hit, error: null } }
      if (st.op === 'delete') { T[table] = T[table].filter(r => !st.filters.every(f => f(r))); return { data: null, error: null } }
      let out = rows().map(r => structuredClone(r))
      if (st.order) out.sort((a, b) => (a[st.order.c] > b[st.order.c] ? 1 : -1) * (st.order.asc ? 1 : -1))
      if (st.limit) out = out.slice(0, st.limit)
      if (st.range) out = out.slice(st.range[0], st.range[1] + 1)
      if (st.single || st.maybe) return { data: out[0] || null, error: null }
      return { data: out, error: null }
    }
    const b = {
      select() { st.sel = true; return b }, eq(c, v) { st.filters.push(r => String(r[c]) === String(v)); return b }, neq(c, v) { st.filters.push(r => r[c] !== v); return b },
      gt(c, v) { st.filters.push(r => r[c] > v); return b }, in(c, v) { st.filters.push(r => v.map(String).includes(String(r[c]))); return b },
      like(c, v) { const re = new RegExp('^' + v.replace(/%/g, '.*') + '$'); st.filters.push(r => re.test(r[c])); return b },
      order(c, o = {}) { st.order = { c, asc: o.ascending !== false }; return b }, limit(n) { st.limit = n; return b }, range(a, z) { st.range = [a, z]; return b },
      single() { st.single = true; return b }, maybeSingle() { st.maybe = true; return b },
      insert(p) { st.op = 'insert'; st.payload = p; return b }, upsert(p) { st.op = 'upsert'; st.payload = p; return b },
      update(p) { st.op = 'update'; st.payload = p; return b }, delete() { st.op = 'delete'; return b },
      then(res, rej) { try { return Promise.resolve(exec()).then(res, rej) } catch (e) { return rej ? rej(e) : Promise.reject(e) } },
    }
    return b
  }
  return { T, from: q, rpc: async () => ({ data: [] }) }
}

const PROJECTS = [
  { id: 'p_zrb15', name: 'זרובבל 15', town: 'רעננה', aliases: [], status: 'active', color: '#3B82F6' },
  { id: 'p_hen22', name: 'הנרייטה סאלד 22-24', town: 'הוד השרון', aliases: [], status: 'active', color: '#16A34A' },
  { id: 'p_hen9', name: 'הנרייטה סאלד 9', town: 'הוד השרון', aliases: [], status: 'active', color: '#D97706' },
]
const msg = (id, phone, body, extra = {}) => ({ id, phone, direction: 'in', type: 'textMessage', body, sender_name: extra.sender_name ?? 'Lidor', ts: extra.ts || new Date().toISOString(), by_api: null, ...extra })

function setup({ answer, contacts = [], messages = [], contactOk = true, book = {} } = {}) {
  const db = fakeDb({ app_settings: [{ key: 'lead_projects', value: PROJECTS }], contacts, wa_messages: messages })
  const calls = { claude: 0, notify: [], save: [] }
  __setDeps({
    claudeJson: async () => { calls.claude++; return typeof answer === 'function' ? answer(calls.claude) : { data: answer } },
    findLeadByPhone: async p => { const t = String(p).slice(-9); return db.T.contacts.find(c => String(c.phone || '').replace(/\D/g, '').slice(-9) === t) || null },
    saveWaContact: async (phone, name) => { calls.save.push([phone, name]); return contactOk ? { ok: true, saved: name, synced: true } : { ok: true, saved: '', synced: false } },
    notifyTeam: async text => { calls.notify.push(text); return { ok: true } },
    getSetting: async k => ({ value: k === 'wa_book_names' ? book : {} }),
    phoneBook: async () => new Map(Object.entries(book).map(([k, name]) => [k, { name }])),
    voiceProvider: () => '', properties: async () => [{ id: 1764, title: 'קרקע חקלאית בדרום חדרה', location: 'חדרה' }],
  })
  return { db, calls }
}
const client = (kind, extra = {}) => ({
  kind, kind_confidence: 0.92,
  name: { first_he: 'לידור', last_he: '', person: true, source: 'self', confidence: 0.92 },
  project: { project_id: 'p_zrb15', property_id: '', confidence: 0.94, why: 'כתב זרובבל 15', alternatives: [], question: '' },
  intents: ['price', 'details'], topics: ['מחיר'], summary: 'שואל על המחיר בזרובבל 15', wants: 'מחיר', open: ['מה המחיר'], sent: [],
  score: 72, reasons: ['ביקש מחיר'], next: 'לשלוח מחירון', reply: 'היי לידור, נשמח לשלוח מחירון לזרובבל 15. מתי נוח לדבר?', budget: '', ...extra,
})

test('a new number writing about a project becomes a lead in it, with its Hebrew name saved on WhatsApp and the office told', async () => {
  const { db, calls } = setup({ answer: client('client'), messages: [msg('m1', '972547557259', 'היי, כאן לידור. כמה עולה הדירה בזרובבל 15?')] })
  const r = await onIncoming(db, db.T.wa_messages[0])
  assert.equal(r.action, 'create')
  const lead = db.T.contacts[0]
  assert.equal(lead.name, 'לידור · זרובבל 15', 'the sure project goes into the name')
  assert.equal(lead.crm_data.name, 'לידור · זרובבל 15')
  assert.equal(lead.phone, '0547557259')
  assert.equal(lead.source, 'whatsapp')
  assert.equal(lead.crm_data.projectId, 'p_zrb15')
  assert.equal(lead.crm_data.originalName, 'Lidor')
  assert.ok(lead.crm_data.auto.skipped.welcome, 'no automatic welcome: a person answers')
  assert.equal(lead.crm_data.waIntel.contactSync.ok, true)
  assert.deepEqual(calls.save[0], ['0547557259', 'לידור · זרובבל 15'])
  assert.match(calls.notify[0], /ליד חדש מהוואטסאפ: לידור/)
  const item = db.T.app_settings.find(x => x.key === 'wai:547557259').value
  assert.equal(item.status, 'lead')
  assert.equal(db.T.app_settings.some(x => x.key.startsWith('wai-lock:')), false, 'the lock is released')
})

test('the same webhook twice is read once; a new message from the same number updates the same lead', async () => {
  const { db, calls } = setup({ answer: client('client'), messages: [msg('m1', '972547557259', 'כמה עולה בזרובבל 15?')] })
  await onIncoming(db, db.T.wa_messages[0])
  const again = await onIncoming(db, db.T.wa_messages[0])
  assert.equal(again.skipped, 'already read')
  assert.equal(calls.claude, 1)
  db.T.wa_messages.push(msg('m2', '972547557259', 'ואפשר גם תוכניות?', { ts: new Date(Date.now() + 1000).toISOString() }))
  // a second message right away waits (one paid read every 20 minutes at most); the tick reads it once the time passed
  const soon = await onIncoming(db, db.T.wa_messages[1])
  assert.equal(soon.skipped, 'cooldown')
  assert.equal(calls.claude, 1)
  const row = db.T.app_settings.find(x => x.key === 'wai:547557259')
  assert.equal(row.value.pending, true)
  row.value.analyzedAt = new Date(Date.now() - 21 * 60e3).toISOString()
  const r = await onIncoming(db, db.T.wa_messages[1])
  assert.equal(r.action, 'update')
  assert.equal(calls.claude, 2)
  assert.equal(db.T.contacts.length, 1, 'never a second lead for one number')
  // "תודה" alone is never a paid read
  row.value.analyzedAt = new Date(Date.now() - 60 * 60e3).toISOString()
  db.T.wa_messages.push(msg('m3', '972547557259', 'תודה רבה 🙏', { ts: new Date(Date.now() + 2000).toISOString() }))
  const thanks = await onIncoming(db, db.T.wa_messages[2])
  assert.equal(thanks.skipped, 'nothing-to-read')
  assert.equal(calls.claude, 2)
})

test('an existing lead asking about another project: the first project stays, the new one is an interest; its Hebrew name is not replaced', async () => {
  const lead = { id: 7, name: 'רונית לוי', phone: '0521112233', source: 'meta', crm_data: { projectId: 'p_hen9', projectName: 'הנרייטה סאלד 9', leadStatus: 'contacted' } }
  const { db } = setup({ answer: client('client', { name: { first_he: 'רוני', last_he: '', person: true, source: 'whatsapp', confidence: 0.9 } }), contacts: [lead], messages: [msg('m1', '972521112233', 'ומה עם זרובבל 15?', { sender_name: 'Roni' })] })
  const r = await processPhone(db, '972521112233')
  assert.equal(r.action, 'update')
  const c = db.T.contacts[0]
  assert.equal(c.name, 'רונית לוי · הנרייטה סאלד 9', 'her own Hebrew name stays; her known project is added to it')
  assert.equal(c.crm_data.projectId, 'p_hen9')
  assert.equal(c.crm_data.interests[0].projectId, 'p_zrb15')
})

test('a supplier is set aside (no lead); the office can still make it a lead in one click', async () => {
  const { db, calls } = setup({ answer: client('supplier', { kind_confidence: 0.9, reply: '' }), messages: [msg('m1', '972501234567', 'שלום, אני מציע שירותי צילום רחפן לנכסים', { sender_name: 'Drone Pro' })] })
  const r = await processPhone(db, '972501234567')
  assert.equal(r.action, 'ignore')
  assert.equal(db.T.contacts.length, 0)
  assert.equal(calls.notify.length, 0)
  const m = await act(db, { phone: '972501234567', op: 'make-lead', name: 'דרון פרו' })
  assert.ok(m.leadId)
  assert.equal(db.T.contacts.length, 1)
  assert.equal(db.T.contacts[0].crm_data.nameConfirmed, true)
})

test('two close projects are never guessed: no project is set, the suggestion and the question wait for a person', async () => {
  const { db } = setup({ answer: client('client', { project: { project_id: 'p_hen22', property_id: '', confidence: 0.86, why: 'הנרייטה סאלד', alternatives: [{ id: 'p_hen9', confidence: 0.84 }], question: 'באיזה בניין בהנרייטה סאלד?' } }), messages: [msg('m1', '972549998877', 'אשמח לפרטים על הנרייטה סאלד')] })
  await processPhone(db, '972549998877')
  const c = db.T.contacts[0]
  assert.equal(c.crm_data.projectId, undefined)
  assert.equal(c.crm_data.waIntel.project.status, 'suggested')
  assert.match(c.crm_data.waIntel.project.question, /בניין/)
})

test('an English-named lead gets a Hebrew name; a WhatsApp that did not keep the name is reported as not saved', async () => {
  const { db } = setup({ contactOk: false, answer: client('client', { name: { first_he: 'דניאל', last_he: 'מזרחי', person: true, source: 'whatsapp', confidence: 0.93 } }), messages: [msg('m1', '972541112222', 'Hi, interested in Zerubavel 15', { sender_name: 'Daniel Mizrahi' })] })
  await processPhone(db, '972541112222')
  const c = db.T.contacts[0]
  assert.equal(c.name, 'דניאל מזרחי · זרובבל 15')
  assert.equal(c.crm_data.originalName, 'Daniel Mizrahi')
  assert.equal(c.crm_data.waIntel.contactSync.ok, false)
  assert.match(c.crm_data.waIntel.contactSync.error, /לא שמר/)
})

test('no name anywhere → no invented one; Claude down → the number waits for a person, nothing is created', async () => {
  const { db } = setup({ answer: client('client', { name: { first_he: 'משה', last_he: 'כהן', person: true, source: 'none', confidence: 0.5 } }), messages: [msg('m1', '972543334444', 'כמה עולה?', { sender_name: '' })] })
  await processPhone(db, '972543334444')
  assert.equal(db.T.contacts[0].name, null)
  const s2 = setup({ answer: () => ({ error: 'down', code: 'api' }), messages: [msg('m1', '972545556666', 'שלום')] })
  const r = await processPhone(s2.db, '972545556666')
  assert.equal(r.action, 'review')
  assert.equal(s2.db.T.contacts.length, 0)
})

test('the 605 page\'s WhatsApp message is a lead in that project, even when Claude is unsure or down', async () => {
  const P605 = { id: 'p_hav605', name: 'חבצלת השרון גוש 605', town: 'נתניה', aliases: ['מגרש 605, חבצלת השרון', 'מגרש 605'], status: 'active', color: '#9333EA' }
  const text = 'שלום, הגעתי דרך הפרוייקט של חבצלת השרון מגרש 605, אני מעוניין לקבל עוד פרטים.'
  const s1 = setup({ answer: () => ({ error: 'down', code: 'api' }), messages: [msg('m1', '972541112222', text, { sender_name: 'Ronen Cohen' })] })
  s1.db.T.app_settings[0].value = [...PROJECTS, P605]
  const r = await processPhone(s1.db, '972541112222')
  assert.equal(r.action, 'create')
  const lead = s1.db.T.contacts[0]
  assert.equal(lead.crm_data.projectId, 'p_hav605')
  assert.match(lead.name, / · חבצלת השרון גוש 605$/)
  assert.ok(s1.calls.save.length, 'saved in the office phone\'s WhatsApp')
  // Claude unsure about the kind and picking no project: still a lead in the project
  const s2 = setup({ answer: client('unclear', { kind_confidence: 0.3, project: { project_id: '', confidence: 0.2, alternatives: [] } }), messages: [msg('m1', '972541113333', text)] })
  s2.db.T.app_settings[0].value = [...PROJECTS, P605]
  await processPhone(s2.db, '972541113333')
  assert.equal(s2.db.T.contacts[0].crm_data.projectId, 'p_hav605')
  // "חבצלת" alone is a street in many towns: not enough
  const s3 = setup({ answer: () => ({ error: 'down', code: 'api' }), messages: [msg('m1', '972541114444', 'יש משהו ברחוב חבצלת?')] })
  s3.db.T.app_settings[0].value = [...PROJECTS, P605]
  assert.equal((await processPhone(s3.db, '972541114444')).action, 'review')
})

test('the office line itself and outgoing messages are never read; the tick reads what the webhook missed; the list counts', async () => {
  const { db, calls } = setup({ answer: client('client'), messages: [msg('o1', '972559811814', 'הודעה לעצמי'), { ...msg('x1', '972547000000', 'שלחנו'), direction: 'out' }, msg('m1', '972547557259', 'זרובבל 15?')] })
  assert.equal((await onIncoming(db, db.T.wa_messages[0])).skipped, 'not considered')
  assert.equal((await onIncoming(db, db.T.wa_messages[1])).skipped, 'not considered')
  const t = await tick(db)
  assert.equal(t.created, 1)
  assert.equal(calls.claude, 1)
  const l = await list(db)
  assert.equal(l.stats.total, 1)
  assert.equal(l.items[0].lead.name, 'לידור · זרובבל 15')
})

test('a suggested project (not sure) never goes into the name; the office confirming it renames the lead and the WhatsApp contact', async () => {
  const { db, calls } = setup({ answer: client('client', { project: { project_id: 'p_zrb15', property_id: '', confidence: 0.8, why: '', alternatives: [], question: '' } }), messages: [msg('m1', '972547000001', 'פרטים בבקשה', { sender_name: 'Lidor' })] })
  await processPhone(db, '972547000001')
  assert.equal(db.T.contacts[0].name, 'לידור')
  await act(db, { phone: '972547000001', op: 'set-project', projectId: 'p_zrb15' })
  assert.equal(db.T.contacts[0].name, 'לידור · זרובבל 15')
  assert.equal(db.T.contacts[0].crm_data.projectId, 'p_zrb15')
  assert.deepEqual(calls.save.at(-1), ['0547000001', 'לידור · זרובבל 15'])
  await act(db, { phone: '972547000001', op: 'set-project', projectId: 'p_hen9' })
  assert.equal(db.T.contacts[0].name, 'לידור · הנרייטה סאלד 9', 'another project replaces the old one in the name')
  await act(db, { phone: '972547000001', op: 'set-project', projectId: '' })
  assert.equal(db.T.contacts[0].name, 'לידור', 'out of every project → the name loses it')
})

test('the one-time pass: every lead with a known project gets it in its name; nothing else changes; the WhatsApp contacts follow', async () => {
  const contacts = [
    { id: 1, name: 'רונן כהן', phone: '0521000001', source: 'meta', crm_data: { projectId: 'p_zrb15', projectName: 'זרובבל 15' } },
    { id: 2, name: 'מיכל', phone: '0521000002', source: 'website', crm_data: {} },                                  // no project → left alone
    { id: 3, name: 'דנה · הנרייטה סאלד 9', phone: '0521000003', crm_data: { projectId: 'p_zrb15', projectName: 'זרובבל 15' } },  // carries another
    { id: 4, name: 'Ronen', phone: '0521000004', crm_data: { projectId: 'p_zrb15' } },                                // Latin → left alone
    { id: 5, name: 'אבי', phone: '0521000005', crm_data: { projectId: 'p_hen9', projectName: 'הנרייטה סאלד 9', metaLeadId: 'm5' } },
  ]
  const { db, calls } = setup({ answer: client('client'), contacts })
  db.T.meta_leads = [{ id: 'm5', name: 'אבי' }]
  const dry = await projectNames(db, { dry: true })
  assert.equal(dry.change, 2)
  assert.equal(db.T.contacts[0].name, 'רונן כהן', 'a dry run changes nothing')
  const r = await projectNames(db, { dry: false })
  assert.equal(r.renamed, 2)
  assert.equal(db.T.contacts.find(c => c.id === 1).name, 'רונן כהן · זרובבל 15')
  assert.equal(db.T.contacts.find(c => c.id === 2).name, 'מיכל')
  assert.equal(db.T.contacts.find(c => c.id === 3).name, 'דנה · הנרייטה סאלד 9')
  assert.equal(db.T.contacts.find(c => c.id === 4).name, 'Ronen')
  assert.equal(db.T.meta_leads[0].name, 'אבי · הנרייטה סאלד 9')
  assert.equal(calls.save.length, 2)
  assert.equal(r.queued, 0)
})

test('the office phone\'s full Hebrew contact name fixes a lead saved under the first name only (with its project)', async () => {
  const lead = { id: 501, name: 'מיכל', phone: '0541112233', source: 'whatsapp', crm_data: { name: 'מיכל', projectId: 'p_zrb15', projectName: 'זרובבל 15' } }
  const { db, calls } = setup({ answer: client('client', { name: { first_he: 'מיכל', last_he: '', person: true, source: 'whatsapp', confidence: 0.8 } }), contacts: [lead], messages: [msg('m1', '972541112233', 'הקובץ לא נפתח', { sender_name: 'Michal' })], book: { 541112233: 'מיכל רוזנבלום' } })
  const r = await onIncoming(db, db.T.wa_messages[0])
  assert.equal(r.action, 'update')
  assert.equal(db.T.contacts[0].name, 'מיכל רוזנבלום · זרובבל 15')
  assert.equal(db.T.contacts[0].crm_data.originalName, 'מיכל')
  assert.equal(r.rec.name.source, 'book')
  assert.deepEqual(calls.save.at(-1), ['0541112233', 'מיכל רוזנבלום · זרובבל 15'])
})

test('the one-time book pass: same person only, labels and hand-confirmed names untouched, counts first', async () => {
  const contacts = [
    { id: 1, name: 'מיכל', phone: '0541112233', crm_data: { projectId: 'p_zrb15', projectName: 'זרובבל 15' } },
    { id: 2, name: 'Dana Levi', phone: '0542223344', crm_data: {} },
    { id: 3, name: 'רונית', phone: '0543334455', crm_data: {} },                       // the book says another person
    { id: 4, name: 'אבי', phone: '0544445566', crm_data: {} },                         // a label, not a name
    { id: 5, name: 'יוסי', phone: '0545556677', crm_data: { nameConfirmed: true } },  // set by hand
    { id: 6, name: 'נועה כהן · זרובבל 15', phone: '0546667788', crm_data: {} },        // already right
  ]
  const book = { 541112233: 'מיכל רוזנבלום', 542223344: 'דנה לוי', 543334455: 'שרה כהן', 544445566: 'אבי לקוח', 545556677: 'יוסי מזרחי', 546667788: 'נועה כהן' }
  const { db } = setup({ contacts, book })
  const dry = await bookNamesPass(db, { dry: true })
  assert.equal(dry.change, 2)
  assert.equal(db.T.contacts[0].name, 'מיכל', 'a dry run writes nothing')
  const r = await bookNamesPass(db, { dry: false })
  assert.equal(r.renamed, 2)
  assert.equal(db.T.contacts[0].name, 'מיכל רוזנבלום · זרובבל 15')
  assert.equal(db.T.contacts[1].name, 'דנה לוי')
  assert.equal(db.T.contacts[1].crm_data.originalName, 'Dana Levi')
  assert.deepEqual(db.T.contacts.slice(2).map(c => c.name), ['רונית', 'אבי', 'יוסי', 'נועה כהן · זרובבל 15'])
})

test('namecheck + make: a person the office named, not a lead yet, becomes a lead under the phone\'s name', async () => {
  const crypto = await import('node:crypto')
  const hash = crypto.createHash('sha256').update('מיכל רוזנבלום').digest('hex')
  const { db } = setup({ answer: client('unclear', { kind_confidence: 0.4, name: { first_he: '', person: true, confidence: 0 }, project: { project_id: '', confidence: 0, alternatives: [] } }), messages: [msg('m1', '972541112233', 'לא נפתח', { sender_name: '' })], book: { 541112233: 'מיכל רוזנבלום' } })
  db.T.app_settings.push({ key: 'wa_book_names', value: { 541112233: 'מיכל רוזנבלום' } })
  const before = await nameCheck(db, hash)
  assert.deepEqual([before.book, before.exact, before.firstOnly], [1, 0, 0])
  const r = await nameCheck(db, hash, { make: true })
  assert.equal(r.made[0].lead, true)
  assert.equal(r.made[0].nameOk, true)
  assert.equal(db.T.contacts.length, 1)
  assert.equal(db.T.contacts[0].name, 'מיכל רוזנבלום')
  assert.equal(db.T.contacts[0].crm_data.nameConfirmed, true)
})
