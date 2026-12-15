// The document as an A4 sheet in HTML — the wizard's live preview (admin "מסמכים וחתימות") and what the client reads on the
// signing page (/sign/<token>). One component, one look, fed by a `view` (lib/documents.js publicView(): number, title, client,
// property, fees, agent, logo, terms, clauses, signature). Pure RTL HTML, so it reads right on any phone; the PDF (lib/doc-pdf.js)
// follows the same order and sections.
import { COMPANY, CLIENT_ROLES, DEAL_TYPES, fmtMoney, fmtPct, fmtPhone, todayHe, whenHe, feeRows, amountKnown, isLongValue, textLines, unitsTable, UNITS_TITLE } from '../lib/documents.js'

export const DOC_CSS = `
.dsh{--dsh-ink:#17172B;--dsh-mute:#5E5B6E;--dsh-line:#E6E1D6;--dsh-soft:#F6F3EE;--dsh-brand:#3F4EB0;background:#fff;color:var(--dsh-ink);direction:rtl;font-family:Rubik,Heebo,Arial,sans-serif;width:210mm;max-width:100%;min-height:297mm;box-sizing:border-box;padding:18mm 17mm 20mm;margin:0 auto;box-shadow:0 8px 40px rgba(0,0,0,.14);border-radius:4px;font-size:10.6pt;line-height:1.6;position:relative}
.dsh *{box-sizing:border-box}
.dsh-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;border-bottom:1px solid var(--dsh-line);padding-bottom:10px;margin-bottom:18px}
.dsh-head.c{flex-direction:column;align-items:center;text-align:center}
.dsh-head.l{flex-direction:row-reverse}
.dsh-logo{display:block;object-fit:contain;flex-shrink:0}
.dsh-logo.s{height:42px}.dsh-logo.m{height:60px}.dsh-logo.l{height:84px}
.dsh-co{font-weight:700;font-size:10.5pt}.dsh-co small{display:block;font-weight:400;color:var(--dsh-mute);font-size:8.5pt;margin-top:2px}
.dsh h1{font-size:19pt;font-weight:700;text-align:center;margin:0 0 4px;letter-spacing:-.01em}
.dsh-meta{text-align:center;color:var(--dsh-mute);font-size:9.5pt;margin-bottom:20px}
.dsh h2{font-size:12.5pt;font-weight:700;margin:20px 0 9px;padding-inline-start:10px;border-inline-start:3px solid var(--dsh-brand);line-height:1.25}
.dsh-rows{width:100%;border-collapse:collapse;margin-bottom:6px}
.dsh-rows td{padding:6px 0;border-bottom:1px solid var(--dsh-line);vertical-align:top;font-size:10pt}
.dsh-rows td:first-child{color:var(--dsh-mute);font-weight:600;width:134px;min-width:134px;font-size:9.5pt;padding-inline-end:16px;line-height:1.35}
.dsh-p{margin:0 0 12px;white-space:pre-wrap;text-align:justify;line-height:1.66}.dsh-h{border:none;padding:0;font-size:12.5pt}
.dsh-cl{margin:0 0 14px}.dsh-cl b{display:block;font-size:11pt;margin-bottom:3px}.dsh-cl p{margin:0;padding-inline-start:14px;white-space:pre-wrap;text-align:justify;text-justify:inter-word;line-height:1.66}
.dsh-fees{border-collapse:collapse;width:400px;max-width:100%;margin:4px 0 10px;border-top:1.5px solid var(--dsh-ink)}
.dsh-annex{list-style:none;margin:0 0 4px;padding:0}
.dsh-annex li{padding:5px 0;border-bottom:1px solid #E7E3DC;font-size:10.2pt}
.dsh-annex button{all:unset;cursor:pointer;display:flex;gap:10px;align-items:baseline;justify-content:space-between;width:100%;color:#2F3A8F;font-weight:600}
.dsh-annex button span{font-size:9pt;font-weight:500;color:#5E5C6E;white-space:nowrap}
.dsh-annex button:focus-visible{outline:2px solid #2F3A8F;outline-offset:2px;border-radius:4px}
.dsh-annex-p{margin:4px 0 12px;font-size:9.6pt;color:#5E5C6E}
.dsh-note{margin:12px 0 14px;padding:10px 14px;background:#F6F3EE;border:1px solid #3F4EB0;border-inline-start:4px solid #3F4EB0;border-radius:6px;break-inside:avoid}
.dsh-note b{display:block;color:#3F4EB0;font-size:10.5pt;margin-bottom:4px}
.dsh-note p{margin:0;white-space:pre-wrap;font-size:10pt;line-height:1.6}
.dsh-fees td{padding:5px 8px;border-bottom:1px solid var(--dsh-line);font-size:10pt}
.dsh-fees td:last-child{text-align:left;direction:ltr;font-variant-numeric:tabular-nums}
.dsh-fees tr.t td{background:var(--dsh-soft);font-weight:700;font-size:10.5pt}
.dsh-sig{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:14px}
.dsh-box{border:1px solid var(--dsh-line);border-radius:4px;min-height:118px;padding:10px 12px;position:relative;display:flex;flex-direction:column;justify-content:space-between}
.dsh-box b{color:var(--dsh-mute);font-size:9.5pt}
.dsh-box .ln{border-bottom:1px solid var(--dsh-line);height:34px;margin:8px 10px 6px}
.dsh-box img{max-height:68px;max-width:88%;height:auto;object-fit:contain;align-self:center;margin:4px 0}
.dsh-box small{color:var(--dsh-mute);font-size:8.5pt;display:block;line-height:1.4}
.dsh-foot span{white-space:nowrap}.dsh-foot{flex-wrap:wrap;gap:2px 12px;position:absolute;left:17mm;right:17mm;bottom:9mm;border-top:1px solid var(--dsh-line);padding-top:6px;display:flex;justify-content:space-between;color:var(--dsh-mute);font-size:8pt}
.dsh-draft{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:140px;font-weight:700;color:rgba(23,23,43,.05);transform:rotate(-30deg);pointer-events:none;user-select:none;letter-spacing:.05em}
.dsh-box.ask{border-color:#9AA3D8}
.dsh-ask{display:block;margin:0 auto;border:none;background:none;color:#3F4EB0;font:inherit;font-size:9pt;font-weight:600;padding:2px 6px;cursor:pointer;min-height:0;text-decoration:underline;text-underline-offset:3px}
.dsh-stamp{position:absolute;top:14mm;left:17mm;border:2px solid #128C4A;color:#128C4A;border-radius:6px;padding:3px 10px;font-weight:700;font-size:10pt;transform:rotate(-6deg);background:rgba(255,255,255,.9)}
.dsh-rows tr.dsh-long td,.dsh-rows tr.dsh-long td:first-child{padding:8px 0 9px;color:var(--dsh-ink);font-weight:400;width:auto;min-width:0;font-size:10pt;line-height:1.6}
.dsh-lk{display:block;color:var(--dsh-mute);font-weight:600;font-size:9.5pt;margin-bottom:4px}
.dsh-lt p{margin:0 0 3px;line-height:1.62}.dsh-lt p.gap{height:6px;margin:0}
.dsh-lt p.li,.dsh-lt p.num{position:relative;padding-inline-start:16px}
.dsh-lt p.li::before{content:'•';position:absolute;inset-inline-start:2px;color:var(--dsh-brand);font-weight:700}
.dsh-lt p.num i{position:absolute;inset-inline-start:0;font-style:normal;font-weight:600;color:var(--dsh-mute)}
.dsh-units-wrap{overflow-x:auto;margin:2px 0 10px;-webkit-overflow-scrolling:touch}
.dsh-units{width:100%;border-collapse:collapse;font-size:9.5pt;min-width:420px}
.dsh-units th{background:#ECEDF6;color:var(--dsh-brand);font-weight:700;text-align:right;padding:6px 8px;border-bottom:1.5px solid var(--dsh-brand);white-space:nowrap}
.dsh-units td{padding:6px 8px;border-bottom:1px solid var(--dsh-line);vertical-align:top}
.dsh-units tr:nth-child(even) td{background:var(--dsh-soft)}
.dsh-units td.pr,.dsh-units th.pr{text-align:left;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
@media (max-width:640px){.dsh-units{min-width:0;font-size:12px}.dsh-units th,.dsh-units td{padding:6px 4px}.dsh-units th{white-space:normal;font-size:11px}}
@media (max-width:640px){.dsh{padding:16px 14px 50px;min-height:0;font-size:14px;width:100%;box-shadow:none;border-radius:0}.dsh-sig{grid-template-columns:1fr}.dsh-rows td:first-child{width:96px}.dsh h1{font-size:21px}.dsh-foot{position:static;margin-top:16px}.dsh-head{flex-wrap:wrap}.dsh-logo.m{height:48px}.dsh-logo.l{height:64px}}
@media print{.dsh{box-shadow:none;margin:0;width:auto;min-height:0}}
`
// a long value (several lines, a breakdown, a timetable) takes the row's full width under its label; "-" / "•" lines are bullets
export const LongText = ({ v }) => <div className="dsh-lt">{textLines(v).map((x, i) => x.kind === 'gap' ? <p key={i} className="gap"/> : <p key={i} className={x.kind}>{x.kind === 'num' && <i>{x.mark}</i>}{x.text}</p>)}</div>
const Row = ({ k, v, ltr }) => (v == null || v === '' ? null : !ltr && isLongValue(v) ? <tr className="dsh-long"><td colSpan={2}><span className="dsh-lk">{k}</span><LongText v={v}/></td></tr> : <tr><td>{k}</td><td dir={ltr ? 'ltr' : undefined} style={ltr ? { textAlign: 'right' } : undefined}>{v}</td></tr>)
// "פירוט הנכסים והמחירים" — the units of a project with their prices
export function UnitsTable({ units, title }) {
  const t = unitsTable(units); if (!t.rows.length) return null
  return <><h2>{title || UNITS_TITLE}</h2><div className="dsh-units-wrap"><table className="dsh-units"><thead><tr>{t.head.map(c => <th key={c.k} className={c.k === 'price' ? 'pr' : undefined}>{c.he}</th>)}</tr></thead><tbody>{t.rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j} className={t.head[j].k === 'price' ? 'pr' : undefined}>{v}</td>)}</tr>)}</tbody></table></div></>
}

export default function DocSheet({ view, signatureUrl = '', logoSrc = '/logo-black.svg', className = '', onSignHere = null, agentSignatureUrl = '', highlight = false, onAnnex = null }) {
  if (!view) return null
  // the admin preview marks every blank still to fill (the client's signing page never does)
  const hl = t => highlight && /_{6,}/.test(String(t || '')) ? String(t).split(/(_{6,})/).map((x, i) => i % 2 ? <mark key={i} className="dsh-miss">{x}</mark> : x) : t
  const c = view.client || {}, p = view.property || {}, f = view.fees || {}, a = view.agent || {}, lg = view.logo || {}
  const signed = view.status === 'signed' && view.signature
  const sec = view.sections || { parties: true, property: true, fees: true, signatures: true }
  const blocks = view.blocks || (view.clauses || []).map(c => ({ t: 'clause', n: c.n, title: c.title, text: c.text }))
  const brokerage = !view.sections || view.kind === 'brokerage' || (sec.fees && !!view.clauses)
  const logo = lg.show !== false ? (lg.url || logoSrc) : ''
  const align = lg.align === 'center' ? 'c' : lg.align === 'left' ? 'l' : ''
  return (
    <article className={`dsh ${className}`} lang="he" dir="rtl" aria-label={view.title}>
      {signed && <div className="dsh-stamp">נחתם דיגיטלית · {todayHe(view.signed_at || view.signature.at)}</div>}
      {view.status === 'draft' && <div className="dsh-draft" aria-hidden="true">טיוטה</div>}
      <header className={`dsh-head ${align}`}>
        {logo && <img className={`dsh-logo ${lg.size || 'm'}`} src={logo} alt={COMPANY.short}/>}
        <div className="dsh-co">{COMPANY.name}<small>{COMPANY.idLabel} {COMPANY.id} · {COMPANY.phone} · {COMPANY.email}</small></div>
      </header>
      <h1>{view.title}</h1>
      <div className="dsh-meta">מסמך מס׳ <span dir="ltr">{view.number || 'טיוטה'}</span> · תאריך {todayHe(view.created_at || new Date())}{signed ? <> · נחתם {whenHe(view.signed_at || view.signature.at)}</> : null}</div>
      {sec.parties && <><h2>פרטי הלקוח</h2>
      <table className="dsh-rows"><tbody>
        <Row k="שם מלא" v={c.name}/><Row k="ת.ז." v={c.idNumber} ltr/><Row k="טלפון" v={c.phone ? fmtPhone(c.phone) : c.phoneMasked} ltr/><Row k="אימייל" v={c.email || c.emailMasked} ltr/><Row k="כתובת" v={c.address}/><Row k="תפקיד בעסקה" v={CLIENT_ROLES[c.role]}/><Row k="פרויקט" v={view.project}/>
      </tbody></table>
      {brokerage && (a.name || a.license) ? <><h2>המתווך</h2><table className="dsh-rows"><tbody><Row k="שם" v={a.name}/><Row k="מס׳ רישיון" v={a.license} ltr/><Row k="טלפון" v={fmtPhone(a.phone)} ltr/></tbody></table></> : null}</>}
      {sec.property && <><h2>פרטי הנכס</h2>
      <table className="dsh-rows"><tbody>
        <Row k="כתובת" v={[p.address, p.city].filter(Boolean).join(', ')}/><Row k="תיאור" v={p.desc}/><Row k="סוג הנכס" v={p.type}/><Row k="סוג העסקה" v={DEAL_TYPES[p.dealType]}/><Row k='מחיר העסקה (לפני מע"מ)' v={f.price ? fmtMoney(f.price) : ''} ltr/><Row k="הערות" v={p.notes}/><Row k="קישור לנכס" v={p.link} ltr/>
      </tbody></table><UnitsTable units={p.units} title={p.unitsTitle}/></>}
      {brokerage && blocks.length > 0 && <h2>תנאי ההתקשרות</h2>}
      {blocks.map((b, i) => b.t === 'h' ? <h2 key={i} className="dsh-h">{b.text}</h2> : b.t === 'clause' ? <div className="dsh-cl" key={i}><b>{b.n}. {b.title}</b><p>{hl(b.text)}</p></div> : <p className="dsh-p" key={i}>{hl(b.text)}</p>)}
      {sec.fees && <><h2>{c.role === 'broker' ? 'התשלום למתווך מהעסקה' : 'דמי התיווך'}</h2>
      <table className="dsh-fees"><tbody>
        {feeRows(f, { client: c }).map(([k, v], i, all) => <tr key={i} className={i === all.length - 1 && amountKnown(f) ? 't' : undefined}><td>{k}</td><td dir="rtl" style={{ textAlign: 'left' }}>{v}</td></tr>)}
      </tbody></table>
      {view.terms && <><h2>תנאים נוספים</h2><LongText v={view.terms}/></>}</>}
      {view.note && <div className="dsh-note"><b>הערה לתנאי העסקה</b><p>{view.note}</p></div>}
      {view.annexes?.length > 0 && <><h2>נספחים</h2><ul className="dsh-annex">{view.annexes.map((a, i) => <li key={i}>{onAnnex ? <button type="button" onClick={() => onAnnex(i)}>{a.label}<span>{a.type === 'application/pdf' ? 'PDF' : 'תמונה'} · צפייה</span></button> : <span>{a.label}</span>}</li>)}</ul><p className="dsh-annex-p">הנספחים המצורפים למסמך זה מהווים חלק בלתי נפרד ממנו.</p></>}
      <h2>חתימות</h2>
      <div className="dsh-sig">
        <div className={`dsh-box${onSignHere && !signed ? ' ask' : ''}`}><b>הלקוח</b>{signed && signatureUrl ? <img src={signatureUrl} alt="חתימת הלקוח"/> : onSignHere ? <><div className="ln"/><button type="button" className="dsh-ask" onClick={onSignHere}>לחתימה</button></> : <div className="ln"/>}<small>{signed ? <>{view.signature.name}<br/>נחתם דיגיטלית {whenHe(view.signature.at)}</> : <>{c.name}<br/>שם, חתימה ותאריך</>}</small></div>
        <div className="dsh-box"><b>המתווך</b>{signed && view.agentSigned && agentSignatureUrl ? <img src={agentSignatureUrl} alt="חתימת המתווך"/> : <div className="ln"/>}<small>{(view.agentSigned?.name || a.name) ? `${view.agentSigned?.name || a.name}${a.license ? ` · רישיון ${a.license}` : ''}` : COMPANY.name}<br/>{signed && view.agentSigned ? <>נחתם {new Date(view.agentSigned.at).toLocaleDateString('he-IL', { timeZone: 'Asia/Jerusalem' })} · {COMPANY.name}</> : <>{COMPANY.name} · {COMPANY.idLabel} {COMPANY.id}</>}</small></div>
      </div>
      {(view.signer?.list || []).length > 1 && <div className="dsh-sig">{view.signer.list.slice(1).map((sg, i) => <div key={i} className="dsh-box"><b>{{ spouse: 'בן/בת זוג', partner: 'שותף/ה', guarantor: 'ערב/ה' }[sg.role] || 'חותם נוסף'}</b><div className="ln"/><small>{sg.name}<br/>{sg.status === 'signed' ? `נחתם דיגיטלית ${whenHe(sg.signed_at)}` : 'שם, חתימה ותאריך'}</small></div>)}</div>}
      <footer className="dsh-foot"><span>{view.title} · <span dir="ltr">{view.number || ''}</span></span><span>{COMPANY.short} · {COMPANY.site.replace(/^https?:\/\//, '')}</span></footer>
    </article>
  )
}
