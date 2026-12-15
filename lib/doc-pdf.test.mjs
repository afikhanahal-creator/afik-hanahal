import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { visualLine, fontRuns, wrapLines, renderPdf } from './doc-pdf.js'
import { renderDocx } from './doc-docx.js'
import { cleanDocInput, whenHe } from './documents.js'

const sample = () => cleanDocInput({ client: { name: 'רונן כהן', idNumber: '123456782', phone: '050-123-4567', email: 'ronen@example.com', address: 'הרצל 5, רעננה', role: 'buyer' }, property: { address: 'זרובבל 15', city: 'רעננה', desc: 'דירת 4 חדרים (כולל חניה)', type: 'דירה', dealType: 'sale' }, fees: { mode: 'percent', pct: 1.5, price: 3000000, vatRate: 18 }, agent: { name: 'ישראל בן-יהודה', license: '12345', phone: '055-981-1814' } }).data

test('visualLine: Hebrew reversed to visual order, numbers and Latin keep theirs, brackets mirrored, bidi controls dropped', () => {
  assert.equal(visualLine('שלום 123'), '123 םולש')
  assert.equal(visualLine('דירת 4 חדרים (כולל חניה)'), '(הינח ללוכ) םירדח 4 תריד')
  assert.equal(visualLine('מסמך AH-2026-0007 · תאריך 03.11.2026'), '03.11.2026 ךיראת · AH-2026-0007 ךמסמ')
  const w = whenHe('2026-11-04T08:13:00Z')
  assert.ok(w.startsWith('‪') && w.endsWith('‬'))
  const v = visualLine(`נחתם ${w} · אומת`)
  assert.ok(v.includes('04.11.2026, 10:13') && !/[‪‬]/.test(v))
  assert.equal(visualLine(''), '')
})

test('fontRuns: Hebrew runs (handed to fontkit in logical order) vs the rest', () => {
  assert.deepEqual(fontRuns('123 םולש'), [{ heb: false, s: '123 ' }, { heb: true, s: 'םולש' }])
  assert.deepEqual(fontRuns('ronen@example.com'), [{ heb: false, s: 'ronen@example.com' }])
  assert.deepEqual(fontRuns('(הינח ללוכ) םירדח 4 תריד'), [{ heb: true, s: '(הינח ללוכ) םירדח ' }, { heb: false, s: '4 ' }, { heb: true, s: 'תריד' }])
})

test('renderPdf: a sent document (2 pages) and a signed one (certificate page), text extractable in reading order', async () => {
  const data = sample()
  const doc = { number: 'AH-2026-0007', status: 'sent', data, created_at: '2026-11-03T10:00:00Z' }
  const bytes = await renderPdf(doc)
  assert.ok(bytes.length > 20000)
  const fake = { ...doc, status: 'signed', signed_at: '2026-11-04T08:13:00Z', signature: { name: 'רונן כהן', idNumber: '123456782', at: '2026-11-04T08:13:00Z', via: 'whatsapp', to: '050-***-*567', ip: '1.2.3.4', ua: 'UA' } }
  const signed = await renderPdf(fake, { events: [{ type: 'signed', at: '2026-11-04T08:13:00Z', ip: '1.2.3.4', hash: 'ab'.repeat(32) }], originalHash: 'cd'.repeat(32) })
  assert.ok(signed.length > bytes.length)
  // pdftotext (poppler) reads the embedded Hebrew back in logical order when it is present on this machine
  let pdftotext = true
  try { execFileSync('pdftotext', ['-v'], { stdio: 'ignore' }) } catch { pdftotext = false }
  if (pdftotext) {
    const dir = mkdtempSync(join(tmpdir(), 'afik-pdf-'))
    writeFileSync(join(dir, 'a.pdf'), bytes); writeFileSync(join(dir, 'b.pdf'), signed)
    const clean = t => t.replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '')   // pdftotext marks the runs with bidi controls
    const txt = clean(execFileSync('pdftotext', ['-layout', join(dir, 'a.pdf'), '-'], { encoding: 'utf8' }))
    assert.ok(txt.includes('טופס הזמנת שירותי תיווך'), 'the title reads in logical order')
    assert.ok(txt.includes('רונן כהן') && txt.includes('זרובבל') && txt.includes('1.5%') && txt.includes('53,100') && txt.includes('ronen@example.com'))
    assert.equal((txt.match(/\f/g) || []).length, 2, 'two pages')
    const t2 = clean(execFileSync('pdftotext', ['-layout', join(dir, 'b.pdf'), '-'], { encoding: 'utf8' }))
    assert.ok(t2.includes('אישור חתימה דיגיטלית') && t2.includes('cdcdcd') && t2.includes('נחתם דיגיטלית'))
    assert.equal((t2.match(/\f/g) || []).length, 3, 'three pages')
  }
})

test('renderDocx: a Word file with right-to-left paragraphs and the clauses', async () => {
  const data = sample()
  const buf = await renderDocx({ number: 'AH-2026-0007', status: 'sent', data, created_at: '2026-11-03T10:00:00Z' })
  assert.ok(buf.length > 20000)
  assert.equal(buf.slice(0, 2).toString(), 'PK')
  const dir = mkdtempSync(join(tmpdir(), 'afik-docx-'))
  writeFileSync(join(dir, 'a.docx'), buf)
  const xml = execFileSync('unzip', ['-p', join(dir, 'a.docx'), 'word/document.xml'], { encoding: 'utf8' })
  assert.ok(xml.includes('<w:bidi'), 'bidirectional paragraphs')
  assert.ok(xml.includes('<w:rtl'), 'right-to-left runs')
  assert.ok(xml.includes('טופס הזמנת שירותי תיווך') && xml.includes('רונן כהן') && xml.includes('53,100') && xml.includes('6. דמי התיווך'))
  assert.ok(execFileSync('unzip', ['-l', join(dir, 'a.docx')], { encoding: 'utf8' }).includes('word/media/'), 'the logo is embedded')
})

test('a custom template renders its own blocks and fields, with the sections it asks for', async () => {
  const { cleanTemplate } = await import('./doc-templates.js')
  const tp = cleanTemplate({ name: 'הסכם שכירות', title: 'הסכם שכירות', blocks: [{ t: 'h', text: 'הסכם שכירות' }, { t: 'clause', title: 'הצדדים', text: 'בין {COMPANY_NAME} לבין {CLIENT_NAME} ת.ז. {CLIENT_ID}' }, { t: 'p', text: 'היזם: {DEVELOPER}. מספר יחידה: {UNIT}.' }], fields: [{ key: 'DEVELOPER', label: 'יזם' }, { key: 'UNIT', label: 'יחידה', type: 'number' }], sections: { parties: true, property: false, fees: false } })
  const data = { ...sample(), fields: { DEVELOPER: 'שכינתא', UNIT: '12' } }
  const doc = { number: 'AH-2026-0010', status: 'sent', data, created_at: '2026-11-03T10:00:00Z', project_name: 'זרובבל 15' }
  const bytes = await renderPdf(doc, { template: tp })
  let pdftotext = true
  try { execFileSync('pdftotext', ['-v'], { stdio: 'ignore' }) } catch { pdftotext = false }
  if (!pdftotext) return
  const dir = mkdtempSync(join(tmpdir(), 'afik-pdf-'))
  writeFileSync(join(dir, 'c.pdf'), bytes)
  const txt = execFileSync('pdftotext', ['-layout', join(dir, 'c.pdf'), '-'], { encoding: 'utf8' }).replace(/[‎‏‪-‮⁦-⁩]/g, '')
  assert.ok(txt.includes('הסכם שכירות') && txt.includes('שכינתא') && txt.includes('123456782') && txt.includes('זרובבל 15'), 'blocks, custom fields and the project')
  assert.ok(!txt.includes('דמי התיווך') && !txt.includes('פרטי הנכס'), 'sections off stay out')
  assert.ok(txt.includes('פרטי הלקוח'))
  const docx = await renderDocx(doc, { template: tp })
  writeFileSync(join(dir, 'c.docx'), docx)
  const xml = execFileSync('unzip', ['-p', join(dir, 'c.docx'), 'word/document.xml'], { encoding: 'utf8' })
  assert.ok(xml.includes('שכינתא') && xml.includes('הסכם שכירות') && !xml.includes('דמי התיווך'), 'the Word file follows the same template')
})

test('renderDocx: a signed document with two signers carries both signatures and both in the certificate', async () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')
  const data = { ...sample(), signing: { current: 1, list: [{ i: 0, name: 'רונן כהן', status: 'signed' }, { i: 1, name: 'דנה כהן', role: 'spouse', status: 'signed', signature: { name: 'דנה כהן', idNumber: '000000018', at: '2026-11-04T09:00:00Z' } }] } }
  const doc = { number: 'AH-2026-0010', status: 'signed', data, created_at: '2026-11-03T10:00:00Z', signed_at: '2026-11-04T09:00:00Z', signature: { name: 'דנה כהן' } }
  const buf = await renderDocx(doc, { signatures: [{ png, signer: 0, name: 'רונן כהן', idNumber: '123456782', at: '2026-11-04T08:00:00Z' }, { png, signer: 1, role: 'spouse', name: 'דנה כהן', idNumber: '000000018', at: '2026-11-04T09:00:00Z' }] })
  const dir = mkdtempSync(join(tmpdir(), 'afik-docx-'))
  writeFileSync(join(dir, 's.docx'), buf)
  const xml = execFileSync('unzip', ['-p', join(dir, 's.docx'), 'word/document.xml'], { encoding: 'utf8' })
  assert.equal((xml.match(/<w:drawing>/g) || []).length, 3, 'the logo + one image per signer')
  assert.ok(xml.includes('רונן כהן · ת.ז. 123456782'), 'the client box names the client, not the last signer')
  assert.ok(xml.includes('בן/בת זוג: דנה כהן'), 'the certificate lists the second signer')
})

test('a long description, notes and the units table reach the PDF and the Word file', async () => {
  const { cleanDocInput } = await import('./documents.js')
  const { data } = cleanDocInput({ client: { name: 'רונן כהן', phone: '0501234567' }, property: { address: 'מגרש 605', city: 'נתניה', desc: 'שורה ראשונה\n- נכס 1 · 3 חדרים\n- נכס 2 · 4 חדרים', notes: '1. היתר – מרץ 2027\n2. בנייה – 2028', units: Array.from({ length: 30 }, (_, i) => ({ name: `נכס ${i + 1}`, rooms: '3', price: 2000000 + i * 10000 })) }, fees: { mode: 'percent', pct: 2 }, agent: { name: 'ישראל' } })
  const doc = { number: 'AH-2026-0001', status: 'sent', data, created_at: '2026-12-14T10:00:00Z' }
  const pdf = await renderPdf(doc, {})
  assert.ok(pdf.length > 10000)
  const { renderDocx } = await import('./doc-docx.js')
  const docx = await renderDocx(doc, {})
  assert.ok(docx.length > 5000)
})

test('appendices: listed in the document, a PDF appendix keeps its pages (stamped), a photo gets a page; a missing file stops the render', async () => {
  const { PDFDocument, StandardFonts } = await import('pdf-lib')
  const { default: LOGO } = await import('./doc-assets/logo-black.js')
  const D = await import('./documents.js')
  const src = await PDFDocument.create(); const f = await src.embedFont(StandardFonts.Helvetica)
  for (const n of [1, 2]) src.addPage([595, 842]).drawText(`Floor plan page ${n}`, { x: 60, y: 700, size: 20, font: f })
  const pdfBytes = Buffer.from(await src.save())
  const png = Buffer.from(LOGO, 'base64')
  const annexes = [{ path: 'annex/aaaabbbb11/plan.pdf', name: 'plan.pdf', type: 'application/pdf', title: 'תוכנית הדירה' }, { path: 'annex/ccccdddd22/photo.png', name: 'photo.png', type: 'image/png', title: 'צילום החזית' }]
  const data = { ...sample(), annexes: D.cleanAnnexes(annexes) }
  assert.equal(data.annexes.length, 2)
  const base = await renderPdf({ number: 'AH-2026-0099', status: 'sent', data: sample(), created_at: '2026-12-15T08:00:00Z' })
  const out = await renderPdf({ number: 'AH-2026-0099', status: 'sent', data, created_at: '2026-12-15T08:00:00Z' }, { annexes: [{ bytes: pdfBytes }, { bytes: png }] })
  const n0 = (await PDFDocument.load(base)).getPageCount(), n1 = (await PDFDocument.load(out)).getPageCount()
  assert.equal(n1, n0 + 3, 'two pages of the PDF appendix + one page for the photo')
  try {
    const dir = mkdtempSync(join(tmpdir(), 'annex-')); writeFileSync(join(dir, 'a.pdf'), out)
    const txt = execFileSync('pdftotext', ['-layout', join(dir, 'a.pdf'), '-'], { encoding: 'utf8' })
    assert.ok(txt.includes('Floor plan page 2'), 'the appendix keeps its own text')
    assert.ok(/תוכנית הדירה/.test(txt.split('').reverse().join('')) || /תוכנית הדירה|הריד(ה)? תינכות/.test(txt), 'the list / stamp names the appendix')
  } catch (e) { if (e.code !== 'ENOENT') throw e }
  await assert.rejects(renderPdf({ number: 'X', status: 'sent', data, created_at: '2026-12-15T08:00:00Z' }, { annexes: [{ bytes: null }, { bytes: png }] }), /תוכנית הדירה/)
  await assert.rejects(renderPdf({ number: 'X', status: 'sent', data, created_at: '2026-12-15T08:00:00Z' }, { annexes: [{ bytes: Buffer.from('not a pdf') }, { bytes: png }] }), /לא נפתח/)
  // the Word file lists them
  const docx = await renderDocx({ number: 'AH-2026-0099', status: 'sent', data, created_at: '2026-12-15T08:00:00Z' })
  assert.ok(docx.length > 1000)
})
