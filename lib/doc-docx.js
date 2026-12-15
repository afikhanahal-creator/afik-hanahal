// The Word (.docx) version of a document — the same content as the PDF (lib/doc-pdf.js), editable in Microsoft Word: every
// paragraph is right-to-left (bidirectional) with Rubik / Arial, label-value tables for the parties and the property, the
// eight clauses, the fee table and the signature boxes (the drawn signature as an image once signed). Built with the `docx`
// package; the logo is the same PNG the PDF uses. Tested in lib/doc-pdf.test.mjs (the zip is opened and its XML checked).
import { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, ImageRun, AlignmentType, BorderStyle, WidthType, ShadingType, Footer, PageNumber, VerticalAlign } from 'docx'
import LOGO_PNG, { LOGO_W, LOGO_H } from './doc-assets/logo-black.js'
import { pngInfo } from './png-check.js'
import { COMPANY, DOC_TYPES, CLIENT_ROLES, DEAL_TYPES, computeFees, renderClauses, fmtMoney, fmtPct, todayHe, whenHe , fmtPhone, verifyLabel, feeRows as feeTable, cleanNote, isLongValue, textLines, unitsTable, UNITS_TITLE , cleanAnnexes, annexLabel, ANNEX_PART } from './documents.js'
import { templateOf, docBlocks } from './doc-templates.js'

const FONT = 'Rubik'
const run = (text, o = {}) => new TextRun({ text: String(text ?? ''), font: { name: FONT, hint: 'cs' }, rightToLeft: true, size: o.size || 21, bold: !!o.bold, color: o.color || '17172B', ...(o.break ? { break: 1 } : {}) })
const lines = (text, o = {}) => String(text ?? '').split('\n').map((l, i) => run(l, { ...o, ...(i ? { break: true } : {}) }))   // a clause's own line breaks
const par = (children, o = {}) => new Paragraph({ bidirectional: true, alignment: o.align || AlignmentType.RIGHT, keepNext: !!o.keepNext, spacing: { after: o.after ?? 120, line: o.line || 300 }, children: Array.isArray(children) ? children : [children], ...(o.heading ? { heading: o.heading } : {}) })
// a text with its own line breaks → one justified paragraph per line (Word stretches a justified line that ends in a manual
// break across the whole width — clause 6's amount lines came out with huge gaps); only the last one keeps the space after it
const paras = (text, { after = 160, line } = {}) => { const ls = String(text ?? '').split('\n'); return ls.map((l, i) => par(run(l), { after: i === ls.length - 1 ? after : 40, line, align: AlignmentType.BOTH })) }
const NOB = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }
const LINEB = { style: BorderStyle.SINGLE, size: 4, color: 'DCD8CE' }
const cell = (children, { width, shade, borders } = {}) => new TableCell({ children: Array.isArray(children) ? children : [children], width: width ? { size: width, type: WidthType.PERCENTAGE } : undefined, margins: { top: 100, bottom: 100, left: 100, right: 100 }, verticalAlign: VerticalAlign.CENTER, borders: borders || { top: NOB, left: NOB, right: NOB, bottom: LINEB }, ...(shade ? { shading: { type: ShadingType.CLEAR, fill: shade, color: 'auto' } } : {}) })
// a long value (a breakdown, a timetable) keeps its lines: one paragraph each, "-" / "•" lines as bullets, "1." keeps its number
const longPars = v => { const ls = textLines(v).filter((x, i, a) => !(x.kind === 'gap' && (i === 0 || i === a.length - 1))); return ls.map((x, i) => (x.kind === 'gap' ? par(run(''), { after: 0, line: 160 }) : par(x.mark ? [run(`${x.mark} `, { bold: true, color: x.kind === 'li' ? '3F4EB0' : '5E5B6E' }), run(x.text)] : run(x.text), { after: i === ls.length - 1 ? 0 : 40, line: 276 }))) }
const rowsTable = pairs => new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, visuallyRightToLeft: true, rows: pairs.filter(([, v]) => v != null && v !== '').map(([k, v]) => new TableRow({ cantSplit: !isLongValue(v), children: [cell(par(run(k, { bold: true, color: '5E5B6E', size: 19 }), { after: 0, line: 240 }), { width: 24 }), cell(isLongValue(v) ? longPars(v) : par(run(v), { after: 0, line: 240 }), { width: 76 })] })) })
// "פירוט הנכסים והמחירים": the header shaded and repeated on every page, a hairline under every row
const unitsDocx = units => {
  const t = unitsTable(units); if (!t.rows.length) return null
  const total = t.head.reduce((a, c) => a + c.w, 0), w = c => Math.round((c.w / total) * 100)
  const head = new TableRow({ tableHeader: true, cantSplit: true, children: t.head.map(c => cell(par(run(c.he, { bold: true, color: '3F4EB0', size: 18 }), { after: 0, line: 240 }), { width: w(c), shade: 'ECEDF6', borders: { top: NOB, left: NOB, right: NOB, bottom: { style: BorderStyle.SINGLE, size: 8, color: '3F4EB0' } } })) })
  const rows = t.rows.map((r, ri) => new TableRow({ cantSplit: true, children: r.map((v, i) => cell(par(run(v, { size: 19, bold: t.head[i].k === 'price' }), { after: 0, line: 240, ...(t.head[i].k === 'price' ? { align: AlignmentType.LEFT } : {}) }), { width: w(t.head[i]), ...(ri % 2 ? { shade: 'F6F3EE' } : {}) })) }))
  return new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, visuallyRightToLeft: true, rows: [head, ...rows] })
}

/** renderDocx(doc, { clauses, signaturePng, logoBytes }) → Buffer */
/** a signature image sized by its own proportions, up to 230 × 92 pt */
const sigSize = png => { const i = pngInfo(png); const r = i.ok ? i.width / i.height : 2.5; const k = Math.min(230 / r, 92); return { width: Math.round(k * r), height: Math.round(k) } }
/** signatures = [{ png, signer, name, idNumber, at, method, via, to }] — every signer who signed (the client is signer 0); a
 *  document with one signer may pass only signaturePng (its meta from doc.signature) */
export async function renderDocx(doc, { clauses = null, template = null, signaturePng = null, signatures = [], logoBytes = null, agentPng = null } = {}) {
  const d = doc.data || {}
  const tp = templateOf(doc, template, clauses)
  const sec = tp.sections
  const blocks = tp.kind === 'brokerage' && !doc.template && !template ? renderClauses(d, clauses, { date: doc.created_at ? new Date(doc.created_at) : new Date() }).map(x => ({ t: 'clause', n: x.n, title: x.title, text: x.text })) : docBlocks(tp, doc)
  const c = d.client || {}, pr = d.property || {}, f = computeFees(d.fees || {}), ag = d.agent || {}, lg = d.logo?.url || d.logo?.show === false ? d.logo : { ...tp.logo, ...(d.logo || {}) }
  const title = d.title || tp.title || DOC_TYPES.brokerage.name
  const kids = []
  if (lg.show !== false) {
    const bytes = logoBytes || Buffer.from(LOGO_PNG, 'base64')
    const h = lg.size === 's' ? 56 : lg.size === 'l' ? 112 : 80
    const w = Math.round(h * (logoBytes ? 1 : LOGO_W / LOGO_H))
    kids.push(new Paragraph({ alignment: lg.align === 'left' ? AlignmentType.LEFT : lg.align === 'center' ? AlignmentType.CENTER : AlignmentType.RIGHT, bidirectional: false, spacing: { after: 60 }, children: [new ImageRun({ type: 'png', data: bytes, transformation: { width: w, height: h } })] }))
  }
  kids.push(par(run(COMPANY.name, { bold: true, size: 20 }), { after: 0 }))
  kids.push(par(run(`${COMPANY.idLabel} ${COMPANY.id} · ${COMPANY.phone} · ${COMPANY.email}`, { size: 17, color: '5E5B6E' }), { after: 240 }))
  kids.push(par(run(title, { bold: true, size: 36 }), { align: AlignmentType.CENTER, after: 60 }))
  kids.push(par(run(`מסמך מס׳ ${doc.number || '—'} · תאריך ${todayHe(doc.created_at || new Date())}${doc.status === 'signed' ? ` · נחתם ${whenHe(doc.signed_at)}` : ''}`, { size: 18, color: '5E5B6E' }), { align: AlignmentType.CENTER, after: 280 }))
  const h2 = t => par(run(t, { bold: true, size: 25, color: '3F4EB0' }), { after: 100, keepNext: true })
  if (sec.parties) { kids.push(h2('פרטי הלקוח')); kids.push(rowsTable([['שם מלא', c.name], ['ת.ז.', c.idNumber], ['טלפון', fmtPhone(c.phone)], ['אימייל', c.email], ['כתובת', c.address], ['תפקיד בעסקה', CLIENT_ROLES[c.role]], ['פרויקט', doc.project_name || d.projectName]])); kids.push(par(run(''), { after: 120 }))
    if (tp.kind === 'brokerage' && (ag.name || ag.license)) { kids.push(h2('המתווך')); kids.push(rowsTable([['שם', ag.name], ['מס׳ רישיון', ag.license], ['טלפון', fmtPhone(ag.phone)]])); kids.push(par(run(''), { after: 120 })) } }
  if (sec.property) { kids.push(h2('פרטי הנכס')); kids.push(rowsTable([['כתובת', [pr.address, pr.city].filter(Boolean).join(', ')], ['תיאור', pr.desc], ['סוג הנכס', pr.type], ['סוג העסקה', DEAL_TYPES[pr.dealType]], ['מחיר העסקה (לפני מע"מ)', f.price ? fmtMoney(f.price) : ''], ['הערות', pr.notes], ['קישור לנכס', pr.link]])); kids.push(par(run(''), { after: 120 }))
    const ut = unitsDocx(pr.units); if (ut) { kids.push(h2(pr.unitsTitle || UNITS_TITLE)); kids.push(ut); kids.push(par(run(''), { after: 120 })) } }
  if (blocks.length && tp.kind === 'brokerage') kids.push(h2('תנאי ההתקשרות'))
  for (const b of blocks) {
    if (b.t === 'h') { kids.push(par(run(b.text, { bold: true, size: 25 }), { after: 100 })); continue }
    if (b.t === 'clause') { kids.push(par(run(`${b.n}. ${b.title}`, { bold: true, size: 22 }), { after: 40, keepNext: true })); kids.push(...paras(b.text, { after: 220, line: 330 })); continue }
    kids.push(...paras(b.text, { after: 160 }))
  }
  if (sec.fees) {
  kids.push(h2(d.client?.role === 'broker' ? 'התשלום למתווך מהעסקה' : 'דמי התיווך'))
  const feeRows = feeTable(f, d)
  kids.push(new Table({ width: { size: 70, type: WidthType.PERCENTAGE }, visuallyRightToLeft: true, rows: feeRows.map(([k, v], i) => { const last = i === feeRows.length - 1; return new TableRow({ children: [cell(par(run(k, { bold: last }), { after: 0, line: 240 }), { width: 55, shade: last ? 'F6F3EE' : undefined }), cell(par(run(v, { bold: last }), { after: 0, line: 240, align: AlignmentType.LEFT }), { width: 45, shade: last ? 'F6F3EE' : undefined })] }) }) }))
  kids.push(par(run(''), { after: 120 }))
  if (d.terms) { kids.push(h2('תנאים נוספים')); kids.push(...longPars(d.terms)); kids.push(par(run(''), { after: 120 })) }
  }
  // "הערה לתנאי העסקה" — a framed, shaded one-cell table (the same box as the PDF)
  const note = cleanNote(d.note)
  if (note) {
    const BOX = { style: BorderStyle.SINGLE, size: 6, color: '3F4EB0' }
    kids.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, visuallyRightToLeft: true, rows: [new TableRow({ children: [
      cell([par(run('הערה לתנאי העסקה', { bold: true, color: '3F4EB0', size: 22 }), { after: 60, line: 260 }), ...note.split('\n').map((l, i, a) => par(run(l), { after: i === a.length - 1 ? 0 : 40, line: 300 }))],
        { shade: 'F6F3EE', borders: { top: BOX, bottom: BOX, left: BOX, right: { style: BorderStyle.SINGLE, size: 24, color: '3F4EB0' } } })] })] }))
    kids.push(par(run(''), { after: 160 }))
  }
  const annexList = cleanAnnexes(d.annexes)
  if (annexList.length) {
    kids.push(h2('נספחים'))
    annexList.forEach((a, i) => kids.push(par(run(annexLabel(a, i)), { after: 40 })))
    kids.push(par(run(`${ANNEX_PART} הנספחים עצמם מצורפים לקובץ ה-PDF של המסמך.`, { color: '5E5C6E', size: 19 }), { after: 160 }))
  }
  kids.push(h2('חתימות'))
  const signed = doc.status === 'signed'
  const sigs = (signatures || []).filter(x => x?.png).map(x => ({ ...x, signer: x.signer ?? 0 }))
  if (!sigs.some(x => x.signer === 0) && signaturePng) sigs.push({ ...(doc.signature || {}), png: signaturePng, signer: 0 })
  const sigOf = i => sigs.find(x => x.signer === i) || null
  const own = sigOf(0)
  const sg = own || doc.signature || {}
  const boxB = { top: LINEB, bottom: LINEB, left: LINEB, right: LINEB }
  const more = (doc.data?.signing?.list || []).filter(s => s.i > 0)
  const clientBox = [par(run(more.length ? 'הלקוח' : 'הלקוח', { bold: true, color: '5E5B6E', size: 19 }), { after: 120 })]
  if (signed && own) clientBox.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 80 }, children: [new ImageRun({ type: 'png', data: own.png, transformation: sigSize(own.png) })] }))
  else clientBox.push(par(run('_____________________________', { color: 'B9B5AA' }), { after: 80 }))
  clientBox.push(par(run(doc.status === 'signed' ? `${sg.name || c.name}${sg.idNumber ? ` · ת.ז. ${sg.idNumber}` : ''}` : c.name || '', { size: 18 }), { after: 0 }))
  clientBox.push(par(run(doc.status === 'signed' ? `נחתם דיגיטלית ${whenHe(sg.at || doc.signed_at)}` : 'שם, חתימה ותאריך', { size: 17, color: '5E5B6E' }), { after: 0 }))
  const as = doc.status === 'signed' && agentPng ? doc.data?.agentSignature : null
  const agentBox = [par(run('המתווך', { bold: true, color: '5E5B6E', size: 19 }), { after: 120 }),
    as ? new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 80 }, children: [new ImageRun({ type: 'png', data: agentPng, transformation: sigSize(agentPng) })] }) : par(run('_____________________________', { color: 'B9B5AA' }), { after: 80 }),
    par(run((as?.name || ag.name) ? `${as?.name || ag.name}${ag.license ? ` · רישיון ${ag.license}` : ''}` : COMPANY.name, { size: 18 }), { after: 0 }),
    par(run(as ? `נחתם ${whenHe(as.at)} · ${COMPANY.name}` : COMPANY.name, { size: 17, color: '5E5B6E' }), { after: 0 })]
  kids.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, visuallyRightToLeft: true, rows: [new TableRow({ cantSplit: true, children: [cell(clientBox, { width: 50, borders: boxB }), cell(agentBox, { width: 50, borders: boxB })] })] }))
  for (const s of more) {   // more signers (a spouse, a partner, a guarantor): a box each
    const g = s.signature || sigOf(s.i) || {}, img = sigOf(s.i)
    kids.push(par(run(''), { after: 80 }))
    kids.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, visuallyRightToLeft: true, rows: [new TableRow({ children: [cell([par(run({ spouse: 'בן/בת זוג', partner: 'שותף/ה', guarantor: 'ערב/ה' }[s.role] || 'חותם נוסף', { bold: true, color: '5E5B6E', size: 19 }), { after: 120 }), s.status === 'signed' && img ? new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 80 }, children: [new ImageRun({ type: 'png', data: img.png, transformation: sigSize(img.png) })] }) : par(run('_____________________________', { color: 'B9B5AA' }), { after: 80 }), par(run(s.status === 'signed' ? `${g.name || s.name}${g.idNumber ? ` · ת.ז. ${g.idNumber}` : ''}` : s.name || '', { size: 18 }), { after: 0 }), par(run(s.status === 'signed' ? `נחתם דיגיטלית ${whenHe(g.at)}` : 'שם, חתימה ותאריך', { size: 17, color: '5E5B6E' }), { after: 0 })], { width: 50, borders: boxB }), cell([par(run(''))], { width: 50, borders: {} })] })] }))
  }
  if (doc.status === 'signed') {
    kids.push(par(run(''), { after: 200 }))
    kids.push(h2('אישור חתימה דיגיטלית'))
    const who = more.length && sigs.length > 1 ? [...sigs].sort((a, b) => a.signer - b.signer) : [sg]
    who.forEach((x, k) => {
      if (who.length > 1) kids.push(par(run(`${k === 0 ? 'הלקוח' : ({ spouse: 'בן/בת זוג', partner: 'שותף/ה', guarantor: 'ערב/ה' }[x.role] || 'חותם נוסף')}: ${x.name || ''}`, { bold: true, size: 20 }), { after: 60, keepNext: true }))
      kids.push(rowsTable([...(k === 0 ? [['מספר מסמך', doc.number]] : []), ['שם החותם', x.name], ['ת.ז.', x.idNumber], ['מועד החתימה', whenHe(x.at || doc.signed_at)], ['אמצעי אימות', verifyLabel(x, true)], ['כתובת IP', x.ip], ['דפדפן', x.ua]]))
      if (k < who.length - 1) kids.push(par(run(''), { after: 120 }))
    })
  }
  const docx = new Document({
    creator: 'Afik Hanahal CRM', title: `${title} ${doc.number || ''}`.trim(), description: title,
    styles: { default: { document: { run: { font: FONT, size: 21, rightToLeft: true }, paragraph: { bidirectional: true } } } },
    sections: [{ properties: { page: { margin: { top: 1000, bottom: 1000, left: 1100, right: 1100 } } }, children: kids,
      footers: { default: new Footer({ children: [new Paragraph({ bidirectional: true, alignment: AlignmentType.CENTER, children: [
        new TextRun({ text: `${title} · ${doc.number || ''}${doc.status === 'signed' ? ' · נחתם דיגיטלית' : ''} · עמוד `, font: { name: FONT, hint: 'cs' }, rightToLeft: true, size: 16, color: '8A8798' }),
        new TextRun({ children: [PageNumber.CURRENT], size: 16, color: '8A8798', font: { name: FONT } }),
        new TextRun({ text: ' מתוך ', font: { name: FONT, hint: 'cs' }, rightToLeft: true, size: 16, color: '8A8798' }),
        new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: '8A8798', font: { name: FONT } }),
      ] })] }) } }],
  })
  return Packer.toBuffer(docx)
}
