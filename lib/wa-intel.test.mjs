import test from 'node:test'
import assert from 'node:assert/strict'
import { personBookName, bookNameFix, nameWithProject, considerMessage, nameDecision, projectDecision, leadAction, intelRecord, leadPatch, scoreBand, cleanSettings, catalog, conversationText, noticeText, intelStats, DEFAULT_SETTINGS } from './wa-intel.js'

const projects = [
  { id: 'p_zrb15', name: 'זרובבל 15', town: 'רעננה', aliases: [], status: 'active' },
  { id: 'p_hen22', name: 'הנרייטה סאלד 22-24', town: 'הוד השרון', aliases: [], status: 'active' },
  { id: 'p_hen9', name: 'הנרייטה סאלד 9', town: 'הוד השרון', aliases: [], status: 'active' },
]
const properties = [{ id: '1764', title: 'קרקע חקלאית בדרום חדרה', location: 'חדרה', street: '' }, { id: '1765', title: 'בית בזרובבל 15', location: 'רעננה', street: 'זרובבל 15' }]

test('only incoming private messages, never the office line or a reaction', () => {
  assert.equal(considerMessage({ direction: 'out', phone: '972547557259' }), 'not incoming')
  assert.equal(considerMessage({ direction: 'in', phone: '972559811814' }, { officeTails: ['559811814'] }), 'the office line')
  assert.equal(considerMessage({ direction: 'in', phone: '972547557259', type: 'reactionMessage' }), 'a reaction')
  assert.equal(considerMessage({ direction: 'in', phone: '972547557259', type: 'textMessage' }), '')
})

test('the name: a self-introduction wins, a surname nobody wrote is dropped', () => {
  const a = { name: { first_he: 'לידור', last_he: 'כהן', person: true, source: 'self', confidence: 0.92 } }
  const d = nameDecision(a, { waName: '', convoIn: 'היי, כאן לידור. לגבי הקרקע בחדרה' })
  assert.equal(d.value, 'לידור')
  assert.equal(d.last, '')
  assert.equal(d.status, 'auto')
})

test('the name: an English WhatsApp name becomes proper Hebrew, the original is kept', () => {
  const a = { name: { first_he: 'יוסי', last_he: 'כהן', person: true, source: 'whatsapp', confidence: 0.9 } }
  const d = nameDecision(a, { waName: 'Yossi Cohen' })
  assert.equal(d.value, 'יוסי כהן')
  assert.equal(d.original, 'Yossi Cohen')
  assert.equal(d.status, 'auto')
})

test('the name: low confidence is only a suggestion, a business is not a person, a confirmed name stays', () => {
  assert.equal(nameDecision({ name: { first_he: 'משה', last_he: '', person: true, source: 'whatsapp', confidence: 0.6 } }, { waName: 'MOSHE' }).status, 'suggested')
  assert.equal(nameDecision({ name: { first_he: 'אלפא', last_he: '', person: false, source: 'whatsapp', confidence: 0.9 } }, { waName: 'Alpha Build' }).status, 'none')
  assert.equal(nameDecision({ name: { first_he: 'רוני', last_he: '', person: true, source: 'self', confidence: 1 } }, { crmName: 'רונית לוי', crmConfirmed: true }).value, 'רונית לוי')
})

test('the name: no answer from Claude → the lists spell the WhatsApp name, as a suggestion', () => {
  const d = nameDecision(null, { waName: 'Daniel Mizrahi' })
  assert.equal(d.status, 'suggested')
  assert.match(d.value, /^דניאל/)
  assert.equal(nameDecision(null, { waName: '' }).status, 'none')
})

test('the project: ≥ 90 % assigned, 70–89 suggested, below none', () => {
  const pd = c => projectDecision({ project: { project_id: 'p_zrb15', property_id: '', confidence: c, alternatives: [], question: '', why: '' } }, { projects, properties })
  assert.equal(pd(0.95).status, 'auto')
  assert.equal(pd(0.8).status, 'suggested')
  assert.equal(pd(0.5).status, 'none')
})

test('the project: the street in their words confirms it; two close ones are never guessed', () => {
  const d = projectDecision({ project: { project_id: 'p_zrb15', property_id: '', confidence: 0.8, alternatives: [], question: '', why: '' } }, { projects, properties, convoIn: 'מתעניין בזרובבל 15' })
  assert.equal(d.status, 'auto')
  const two = projectDecision({ project: { project_id: 'p_hen22', property_id: '', confidence: 0.9, alternatives: [{ id: 'p_hen9', confidence: 0.85 }], question: 'באיזה בניין בהנרייטה סאלד מדובר?', why: '' } }, { projects, properties, convoIn: 'הנרייטה סאלד' })
  assert.equal(two.status, 'suggested')
  assert.equal(two.alternatives[0].id, 'p_hen9')
  assert.match(two.question, /הנרייטה/)
})

test('the project: a property maps to the project its street names; an unknown id is ignored', () => {
  const d = projectDecision({ project: { project_id: '', property_id: '1765', confidence: 0.93, alternatives: [], question: '', why: '' } }, { projects, properties })
  assert.equal(d.id, 'p_zrb15')
  assert.equal(d.propertyId, '1765')
  assert.equal(projectDecision({ project: { project_id: 'p_nope', property_id: '', confidence: 0.99, alternatives: [], question: '', why: '' } }, { projects, properties }).status, 'none')
})

test('what to do: an existing number is updated, a client is created, a supplier is set aside, a doubt waits for a person', () => {
  const S = DEFAULT_SETTINGS
  assert.equal(leadAction({ kind: 'client', kind_confidence: 0.9 }, { lead: { id: 1 }, settings: S }), 'update')
  assert.equal(leadAction({ kind: 'client', kind_confidence: 0.9 }, { settings: S }), 'create')
  assert.equal(leadAction({ kind: 'client', kind_confidence: 0.9 }, { settings: { ...S, mode: 'suggest' } }), 'review')
  assert.equal(leadAction({ kind: 'supplier', kind_confidence: 0.9 }, { settings: S }), 'ignore')
  assert.equal(leadAction({ kind: 'client', kind_confidence: 0.4 }, { settings: S }), 'review')
  assert.equal(leadAction({ kind: 'client', kind_confidence: 0.99 }, { ignored: true, settings: S }), 'ignore')
})

test('the lead patch: a sure project on a lead without one; another project becomes an interest; a manual removal stays', () => {
  const rec = intelRecord({ kind: 'client', kind_confidence: 0.9, score: 85, summary: 'שואל על המחיר' }, { name: { value: 'לידור', status: 'auto', original: 'Lidor' }, project: { id: 'p_zrb15', name: 'זרובבל 15', status: 'auto' } })
  const a = leadPatch({}, rec)
  assert.equal(a.projectId, 'p_zrb15')
  assert.equal(a.name, 'לידור')
  assert.equal(a.originalName, 'Lidor')
  const b = leadPatch({ projectId: 'p_hen9', projectName: 'הנרייטה סאלד 9' }, rec)
  assert.equal(b.projectId, 'p_hen9')
  assert.equal(b.interests[0].projectId, 'p_zrb15')
  assert.equal(leadPatch({}, rec, { currentProjectId: 'p_hen22' }).projectId, undefined)
  assert.equal(leadPatch({ projectId: '__none' }, rec).projectId, '__none')
  assert.equal(leadPatch({}, rec, { nameConfirmed: true }).name, undefined)
})

test('score bands, settings bounds, the catalog, the conversation, the notice and the counters', () => {
  assert.equal(scoreBand(85).band, 'hot'); assert.equal(scoreBand(60).band, 'warm'); assert.equal(scoreBand(10).band, 'cold')
  assert.equal(cleanSettings({ mode: 'x', autoProject: 3 }).mode, 'auto')
  assert.equal(cleanSettings({ autoProject: 3 }).autoProject, 1)
  const cat = catalog(projects, [{ id: 1, title: 'דירה', price: 2500000, category: 'apartments', published: true }])
  assert.equal(cat.properties[0].price, '₪2,500,000')
  const convo = conversationText([{ direction: 'in', body: 'היי', ts: '2026-12-06T10:00:00Z', type: 'textMessage' }, { direction: 'out', by_api: false, body: 'שלום', ts: '2026-12-06T10:05:00Z' }, { direction: 'in', type: 'reactionMessage', body: '👍' }])
  assert.match(convo, /הפונה: היי/); assert.match(convo, /המשרד: שלום/); assert.doesNotMatch(convo, /👍/)
  const rec = intelRecord({ kind: 'client', score: 90, summary: 'מחיר', next: 'לשלוח מחירון' }, { project: { status: 'suggested', name: 'זרובבל 15' }, name: { status: 'auto' } })
  const n = noticeText({ lead: { id: 5, name: 'לידור', phone: '0547557259' }, rec })
  assert.match(n, /ליד חדש מהוואטסאפ: לידור/); assert.match(n, /לבדיקה/); assert.match(n, /wa-leads\?lead=5/)
  const st = intelStats([{ leadId: 1, firstAt: new Date().toISOString(), rec }, { status: 'review', rec: {} }, { status: 'ignored', rec: {} }])
  assert.equal(st.total, 1); assert.equal(st.today, 1); assert.equal(st.review, 1); assert.equal(st.ignored, 1); assert.equal(st.hot, 1); assert.equal(st.projectSuggested, 1)
})

test('the project in the name: only a known project, never a phone number or the project alone; another project stays unless replaced', () => {
  assert.equal(nameWithProject('לידור', 'זרובבל 15'), 'לידור · זרובבל 15')
  assert.equal(nameWithProject('לידור · זרובבל 15', 'זרובבל 15'), 'לידור · זרובבל 15')
  assert.equal(nameWithProject('לידור · הנרייטה 9', 'זרובבל 15'), 'לידור · הנרייטה 9')
  assert.equal(nameWithProject('לידור · הנרייטה 9', 'זרובבל 15', { replace: true }), 'לידור · זרובבל 15')
  assert.equal(nameWithProject('054-755-7259', 'זרובבל 15'), '054-755-7259')
  assert.equal(nameWithProject('', 'זרובבל 15'), '')
  assert.equal(nameWithProject('לידור', ''), 'לידור')
})

test('the office phone\'s contact name: a person\'s full Hebrew name only, the same person only', () => {
  assert.equal(personBookName('מיכל רוזנבלום'), 'מיכל רוזנבלום')
  assert.equal(personBookName('מיכל רוזנבלום · זרובבל 15'), 'מיכל רוזנבלום', 'our own project suffix is not part of the name')
  assert.equal(personBookName('מיכל'), '', 'a first name alone adds nothing')
  assert.equal(personBookName('מיכל לקוחה'), '')
  assert.equal(personBookName('Michal Rosen'), '')
  assert.equal(personBookName('מיכל זרובבל', { avoid: ['זרובבל', '15'] }), '', 'never a project\'s words')
  assert.equal(bookNameFix('מיכל', 'מיכל רוזנבלום'), 'מיכל רוזנבלום')
  assert.equal(bookNameFix('Michal R', 'מיכל רוזנבלום'), 'מיכל רוזנבלום')
  assert.equal(bookNameFix('מיכל רוזנבלום · זרובבל 15', 'מיכל רוזנבלום'), '', 'already right')
  assert.equal(bookNameFix('רונית', 'שרה כהן'), '', 'another first name = maybe another person')
  assert.equal(bookNameFix('מיכל', 'מיכל רוזנבלום', { confirmed: true }), '')
  const d = nameDecision({ name: { first_he: 'מיכל', last_he: '', person: true, confidence: 0.7 } }, { bookName: 'מיכל רוזנבלום', crmName: 'מיכל', crmConfirmed: true })
  assert.equal(d.value, 'מיכל רוזנבלום'); assert.equal(d.status, 'verified'); assert.equal(d.source, 'book')
  const h = nameDecision({ name: { first_he: 'מיכל', confidence: 0.7 } }, { bookName: 'מיכל רוזנבלום', crmName: 'מיכל ר', crmConfirmed: true, handConfirmed: true })
  assert.equal(h.value, 'מיכל ר', 'a name the office confirmed by hand wins')
})
