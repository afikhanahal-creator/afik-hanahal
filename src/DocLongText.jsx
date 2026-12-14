// The document editor's long texts and the units table (2026-12-14 — the office: "more lines and more room in the description and
// the notes; documents with a breakdown of the units and their prices, notes about the timetable; a more professional editor").
//   LongTextField — a text box that grows with its text (up to ~18 lines, then scrolls), a small toolbar (bulleted list,
//     numbered list, a bigger editing window), Enter continues a list, and a counter against the limit the server keeps
//     (LONG_LIMITS in lib/documents.js). Every line the office types stays a line in the PDF, the Word file and the signing page.
//   UnitsEditor — "פירוט הנכסים והמחירים": a table of units (unit · type · rooms · floor · direction · area · price) that goes into
//     the document as a real table; rows added, duplicated, moved and removed, a whole table pasted from Excel / Google Sheets.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { UNIT_COLS, UNITS_TITLE, parseUnitsPaste, cleanUnits, fmtMoney } from '../lib/documents.js'
import { BIcon } from './brandIcons.jsx'

export const LONG_CSS = `
.ltf{display:flex;flex-direction:column;gap:5px;container-type:inline-size}
.ltf-foot>span:last-child{white-space:nowrap}
@container (max-width:470px){.ltf-hint{display:none}.ltf-foot{justify-content:flex-end}.ltf-tb .l{display:none}.ltf-tb{padding:0 8px}}
.ltf-bar{display:flex;align-items:center;gap:4px;flex-wrap:wrap}
.ltf-bar b{font-size:12.5px;font-weight:600;color:var(--au-sub);margin-inline-end:auto}
.ltf-tb{display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 9px;border-radius:7px;border:1px solid var(--au-line);background:var(--au-pop);color:var(--au-text);font:inherit;font-size:12px;cursor:pointer;min-height:0}
.ltf-tb:hover{border-color:rgba(var(--brand-rgb),.45);color:var(--au-brand-text)}
.ltf-tb:focus-visible{outline:2px solid var(--au-brand);outline-offset:1px}
.ltf textarea.dt-input,.ltf-big textarea{resize:vertical;line-height:1.62;font-size:14px;padding:10px 12px;overflow-y:auto}
.ltf-foot{display:flex;justify-content:space-between;gap:8px;font-size:11.5px;color:var(--au-sub)}
.ltf-foot .warn{color:var(--au-amber,#C08A2E);font-weight:600}
.ltf-hint{font-size:11.5px;color:var(--au-sub);line-height:1.45}
.ltf-ov{position:fixed;inset:0;z-index:5000;background:rgba(10,12,20,.45);display:flex;align-items:center;justify-content:center;padding:20px}
.ltf-big{color:var(--au-text);width:min(980px,100%);height:min(86vh,900px);background:var(--au-pop);border:1px solid var(--au-line);border-radius:14px;box-shadow:0 24px 80px rgba(0,0,0,.3);display:flex;flex-direction:column;overflow:hidden}
.ltf-big header{display:flex;align-items:center;gap:8px;padding:12px 16px;border-bottom:1px solid var(--au-line)}
.ltf-big header b{font-size:15px;margin-inline-end:auto}
.ltf-big textarea:focus,.ltf-big textarea:focus-visible{outline:none!important;box-shadow:none!important}
.ltf-big header b{color:var(--au-text)}
.ltf-big textarea{flex:1;border:none;outline:none;background:var(--au-input);color:var(--au-text);font:inherit;font-size:15px;padding:16px 18px;resize:none}
.ltf-big footer{display:flex;align-items:center;gap:10px;padding:10px 16px;border-top:1px solid var(--au-line);font-size:12px;color:var(--au-sub)}
.ltf-big footer .sp{margin-inline-end:auto}
.ltf-done{height:36px;padding:0 18px;border-radius:9px;border:none;background:var(--au-brand);color:#fff;font:inherit;font-weight:600;cursor:pointer;min-height:0}
.ue{border:1px solid var(--au-line);border-radius:12px;background:var(--au-pop);overflow:hidden}
.ue-h{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 12px;border-bottom:1px solid var(--au-line);background:rgba(var(--ov),.025)}
.ue-h .t{display:flex;flex-direction:column;margin-inline-end:auto;min-width:180px;flex:1}
.ue-h .t b{font-size:13.5px}.ue-h .t small{font-size:11.5px;color:var(--au-sub)}
.ue-title{height:32px;border:1px solid var(--au-line);border-radius:8px;background:var(--au-input);color:var(--au-text);font:inherit;font-size:13px;padding:0 10px;margin-top:6px;max-width:340px;min-height:0}
.ue-scroll{overflow-x:auto}
.ue-t{width:100%;border-collapse:collapse;min-width:760px}
.ue-t th{font-size:11.5px;font-weight:600;color:var(--au-sub);text-align:right;padding:7px 6px;border-bottom:1px solid var(--au-line);white-space:nowrap}
.ue-t td{padding:4px 4px;border-bottom:1px solid var(--au-line);vertical-align:middle}
.ue-t tr:last-child td{border-bottom:none}
.ue-t input{width:100%;height:32px;border:1px solid transparent;border-radius:7px;background:transparent;color:var(--au-text);font:inherit;font-size:13px;padding:0 7px;min-height:0}
.ue-t input:hover{border-color:var(--au-line)}
.ue-t input:focus{border-color:rgba(var(--brand-rgb),.6);background:var(--au-input);outline:none}
.ue-t input.pr{text-align:left;direction:ltr;font-variant-numeric:tabular-nums;font-weight:600}
.ue-t .n{width:26px;text-align:center;font-size:11.5px;color:var(--au-sub)}
.ue-t .acts{white-space:nowrap;width:1%}
.ue-ib{width:28px;height:28px;display:inline-flex;align-items:center;justify-content:center;border-radius:7px;border:none;background:transparent;color:var(--au-sub);cursor:pointer;min-height:0}
.ue-ib:hover{background:rgba(var(--ov),.06);color:var(--au-text)}
.ue-ib.del:hover{color:var(--au-red,#B4453F)}
.ue-ib:disabled{opacity:.3;cursor:default}
.ue-f{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:9px 12px;border-top:1px solid var(--au-line);font-size:12px;color:var(--au-sub)}
.ue-f .sp{margin-inline-end:auto}
.ue-paste{padding:10px 12px;border-top:1px solid var(--au-line);display:flex;flex-direction:column;gap:6px}
.ue-paste textarea{min-height:110px;font-family:inherit;font-size:13px}
.ue-empty{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:12px;border:1px dashed rgba(var(--brand-rgb),.35);border-radius:12px;background:rgba(var(--brand-rgb),.03)}
.ue-empty div{flex:1;min-width:200px}.ue-empty b{display:block;font-size:13.5px}.ue-empty small{font-size:12px;color:var(--au-sub)}
@media (max-width:640px){.ltf-big{height:100%;border-radius:0}.ltf-ov{padding:0}.ue-title{max-width:none;width:100%}}
`

const LIST_RE = /^(\s*)([-•*–·]|\d{1,3}[.)])\s+/
/** toggle a list marker on every selected line: all have it → removed, else added ("- " or "1. ", "2. "…) */
function toggleList(text, start, end, kind) {
  const before = text.lastIndexOf('\n', start - 1) + 1
  let after = text.indexOf('\n', Math.max(end - 1, start)); if (after < 0) after = text.length
  const block = text.slice(before, after).split('\n')
  const is = l => (kind === 'num' ? /^\s*\d{1,3}[.)]\s+/ : /^\s*[-•*–·]\s+/).test(l)
  const all = block.filter(l => l.trim()).every(is)
  let n = 0
  const out = block.map(l => {
    if (!l.trim()) return l
    const bare = l.replace(LIST_RE, '')
    if (all) return bare
    n += 1
    return kind === 'num' ? `${n}. ${bare}` : `- ${bare}`
  }).join('\n')
  return { text: text.slice(0, before) + out + text.slice(after), start: before, end: before + out.length }
}

function useAutoGrow(ref, value, { min = 4, max = 18 } = {}) {
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return
    const lh = parseFloat(getComputedStyle(el).lineHeight) || 22
    el.style.height = 'auto'
    const pad = 22, h = Math.min(Math.max(el.scrollHeight, lh * min + pad), lh * max + pad)
    el.style.height = `${h}px`
  }, [ref, value, min, max])
}

function Tools({ onList, onBig, big }) {
  return <>
    <button type="button" className="ltf-tb" onMouseDown={e => e.preventDefault()} onClick={() => onList('li')} aria-label="רשימת תבליטים" title="רשימת תבליטים: כל שורה מסומנת תופיע במסמך עם •"><span aria-hidden>•</span><span className="l"> רשימה</span></button>
    <button type="button" className="ltf-tb" onMouseDown={e => e.preventDefault()} onClick={() => onList('num')} aria-label="רשימה ממוספרת" title="רשימה ממוספרת: 1. 2. 3."><span aria-hidden>1.</span><span className="l"> מספור</span></button>
    {!big && <button type="button" className="ltf-tb" onClick={onBig} aria-label="עריכה בחלון גדול" title="עריכה בחלון גדול"><BIcon name="zoomIn" size={13}/><span className="l"> חלון גדול</span></button>}
  </>
}

/** Enter at the end of a list line continues the list; Enter on an empty list line ends it */
function listEnter(e, value, onChange, el) {
  if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent?.isComposing) return
  const pos = el.selectionStart; if (pos !== el.selectionEnd) return
  const ls = value.lastIndexOf('\n', pos - 1) + 1
  const line = value.slice(ls, pos)
  const m = line.match(/^(\s*)([-•*–·]|(\d{1,3})([.)]))\s+(.*)$/)
  if (!m) return
  e.preventDefault()
  if (!m[5].trim()) { const next = value.slice(0, ls) + value.slice(pos); onChange(next); requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = ls }); return }
  const marker = m[3] ? `${Number(m[3]) + 1}${m[4]} ` : `${m[2]} `
  const ins = `\n${m[1]}${marker}`
  onChange(value.slice(0, pos) + ins + value.slice(pos))
  requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = pos + ins.length })
}

export function LongTextField({ label, value = '', onChange, limit = { chars: 3000, lines: 60 }, placeholder = '', hint = '', minRows = 4 }) {
  const ref = useRef(null), bigRef = useRef(null)
  const [big, setBig] = useState(false)
  useAutoGrow(ref, value, { min: minRows, max: 18 })
  const v = String(value || '')
  const lines = v ? v.split('\n').length : 0
  const near = v.length > limit.chars * 0.9 || lines > limit.lines * 0.9
  const list = (kind, el) => {
    if (!el) return
    const r = toggleList(v, el.selectionStart, el.selectionEnd, kind)
    onChange(r.text)
    requestAnimationFrame(() => { el.focus(); el.selectionStart = r.start; el.selectionEnd = r.end })
  }
  useEffect(() => {
    if (!big) return
    const k = e => { if (e.key === 'Escape') { e.stopPropagation(); setBig(false) } }
    window.addEventListener('keydown', k, true)
    requestAnimationFrame(() => bigRef.current?.focus())
    return () => window.removeEventListener('keydown', k, true)
  }, [big])
  const counter = <span className={near ? 'warn' : undefined}>{v.length.toLocaleString('he-IL')} / {limit.chars.toLocaleString('he-IL')} תווים · {lines} שורות</span>
  return (
    <div className="ltf">
      <div className="ltf-bar"><b>{label}</b><Tools onList={k => list(k, ref.current)} onBig={() => setBig(true)}/></div>
      <textarea ref={ref} className="dt-input" value={v} aria-label={label} placeholder={placeholder} maxLength={limit.chars}
        onChange={e => onChange(e.target.value)} onKeyDown={e => listEnter(e, v, onChange, e.currentTarget)}/>
      <div className="ltf-foot"><span className="ltf-hint">{hint || 'כל שורה נשמרת כשורה במסמך · שורה שמתחילה ב-"-" היא תבליט'}</span>{counter}</div>
      {big && createPortal(
        <div className="ltf-ov" onMouseDown={e => { if (e.target === e.currentTarget) setBig(false) }}>
          <div className="ltf-big" role="dialog" aria-modal="true" aria-label={label} dir="rtl">
            <header><b>{label}</b><Tools big onList={k => list(k, bigRef.current)}/><button type="button" className="ue-ib" onClick={() => setBig(false)} aria-label="סגירה"><BIcon name="x" size={16}/></button></header>
            <textarea ref={bigRef} value={v} aria-label={label} placeholder={placeholder} maxLength={limit.chars}
              onChange={e => onChange(e.target.value)} onKeyDown={e => listEnter(e, v, onChange, e.currentTarget)}/>
            <footer><span className="sp">כל שורה נשמרת כשורה במסמך · Enter ממשיך רשימה · Esc סוגר</span>{counter}<button type="button" className="ltf-done" onClick={() => setBig(false)}>סיום</button></footer>
          </div>
        </div>, document.body)}
    </div>
  )
}

const emptyUnit = () => Object.fromEntries(UNIT_COLS.map(c => [c.k, '']))
const PH = { name: 'נכס 1 · בניין 1', type: 'דירה', rooms: '3', floor: '6', dir: 'דרום מזרח', area: '92', price: '2,450,000' }

export function UnitsEditor({ units = [], title = '', onChange, onTitle }) {
  const [paste, setPaste] = useState(false)
  const [pasteText, setPasteText] = useState('')
  const [open, setOpen] = useState(units.length > 0)
  const rows = units.length ? units : []
  const set = (i, k, v) => onChange(rows.map((u, j) => (j === i ? { ...u, [k]: v } : u)))
  const add = (at = rows.length, u = emptyUnit()) => { const n = [...rows]; n.splice(at, 0, u); onChange(n) }
  const del = i => onChange(rows.filter((_, j) => j !== i))
  const move = (i, d) => { const j = i + d; if (j < 0 || j >= rows.length) return; const n = [...rows]; [n[i], n[j]] = [n[j], n[i]]; onChange(n) }
  const pasteInto = (i, e) => {
    const t = e.clipboardData?.getData('text') || ''
    if (!/[\t\n]/.test(t.trim())) return
    const got = parseUnitsPaste(t); if (!got.length) return
    e.preventDefault()
    const n = [...rows]; n.splice(i, 1, ...got); onChange(n)
  }
  const applyPaste = (replace) => { const got = parseUnitsPaste(pasteText); if (!got.length) return; onChange(replace ? got : [...cleanUnits(rows), ...got]); setPaste(false); setPasteText('') }
  const prices = cleanUnits(rows).map(u => u.price).filter(Boolean)
  if (!open && !rows.length) {
    return (
      <div className="ue-empty">
        <BIcon name="table" size={20}/>
        <div><b>פירוט נכסים ומחירים</b><small>טבלה במסמך: יחידה, סוג, חדרים, קומה, כיוון, שטח ומחיר — לפרויקט עם כמה נכסים</small></div>
        <button type="button" className="ltf-tb" onClick={() => { setOpen(true); add(0) }}>+ הוספת טבלה</button>
        <button type="button" className="ltf-tb" onClick={() => { setOpen(true); setPaste(true) }}>הדבקה מאקסל</button>
      </div>
    )
  }
  return (
    <div className="ue">
      <div className="ue-h">
        <div className="t"><b>פירוט נכסים ומחירים</b><small>תופיע במסמך כטבלה, אחרי פרטי הנכס · עמודה ריקה לא תופיע</small>
          <input className="ue-title" value={title} placeholder={UNITS_TITLE} aria-label="כותרת הטבלה במסמך" onChange={e => onTitle(e.target.value)}/></div>
        <button type="button" className="ltf-tb" onClick={() => setPaste(p => !p)}>הדבקה מאקסל</button>
        <button type="button" className="ltf-tb" onClick={() => { if (!rows.length || confirm('להסיר את טבלת הנכסים מהמסמך?')) { onChange([]); setOpen(false) } }}>הסרת הטבלה</button>
      </div>
      {paste && <div className="ue-paste">
        <small className="ltf-hint">העתיקו שורות מאקסל או מ-Google Sheets (אפשר עם שורת כותרות: נכס, סוג, חדרים, קומה, כיוון, שטח, מחיר) והדביקו כאן</small>
        <textarea className="dt-input" value={pasteText} onChange={e => setPasteText(e.target.value)} aria-label="הדבקת טבלה" placeholder={'נכס 1\tדירה\t3\t6\tדרום מזרח\t92\t2450000'}/>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className="ltf-tb" disabled={!pasteText.trim()} onClick={() => applyPaste(false)}>הוספה לטבלה ({parseUnitsPaste(pasteText).length})</button>
          {rows.length > 0 && <button type="button" className="ltf-tb" disabled={!pasteText.trim()} onClick={() => applyPaste(true)}>החלפת הטבלה</button>}
          <button type="button" className="ltf-tb" onClick={() => { setPaste(false); setPasteText('') }}>ביטול</button>
        </div>
      </div>}
      {rows.length > 0 && <div className="ue-scroll"><table className="ue-t">
        <thead><tr><th className="n">#</th>{UNIT_COLS.map(c => <th key={c.k}>{c.he}{c.k === 'price' ? ' (₪)' : ''}</th>)}<th aria-label="פעולות"/></tr></thead>
        <tbody>{rows.map((u, i) => (
          <tr key={i}>
            <td className="n">{i + 1}</td>
            {UNIT_COLS.map(c => <td key={c.k} style={{ width: `${c.w * 11}%` }}>
              <input className={c.k === 'price' ? 'pr' : undefined} value={u[c.k] ?? ''} placeholder={i === 0 ? PH[c.k] : ''} aria-label={`${c.he}, שורה ${i + 1}`}
                inputMode={['rooms', 'floor', 'area', 'price'].includes(c.k) ? 'decimal' : undefined}
                onChange={e => set(i, c.k, e.target.value)} onPaste={e => pasteInto(i, e)}
                onBlur={c.k === 'price' ? e => { const n = Number(String(e.target.value).replace(/[^\d.]/g, '')); if (n > 0) set(i, 'price', n.toLocaleString('en-US')) } : undefined}/>
            </td>)}
            <td className="acts">
              <button type="button" className="ue-ib" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`הזזת שורה ${i + 1} למעלה`} title="למעלה"><BIcon name="arrowUp" size={14}/></button>
              <button type="button" className="ue-ib" disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label={`הזזת שורה ${i + 1} למטה`} title="למטה"><BIcon name="arrowDown" size={14}/></button>
              <button type="button" className="ue-ib" onClick={() => add(i + 1, { ...u })} aria-label={`שכפול שורה ${i + 1}`} title="שכפול"><BIcon name="copy" size={14}/></button>
              <button type="button" className="ue-ib del" onClick={() => del(i)} aria-label={`מחיקת שורה ${i + 1}`} title="מחיקה"><BIcon name="trash" size={14}/></button>
            </td>
          </tr>))}
        </tbody>
      </table></div>}
      <div className="ue-f">
        <button type="button" className="ltf-tb" onClick={() => add()}>+ שורה</button>
        <span className="sp"/>
        <span>{cleanUnits(rows).length} נכסים{prices.length ? ` · ${prices.length > 1 ? `${fmtMoney(Math.min(...prices))} – ${fmtMoney(Math.max(...prices))}` : fmtMoney(prices[0])}` : ''}</span>
      </div>
    </div>
  )
}
