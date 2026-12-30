// "מרקטפלייס": one filter bar for every tab — a search, a dropdown per field with live counts, the chosen values as pills, a sort and
// "X מתוך Y". Rules: lib/market-filter.js. The choice is kept per tab for the session.
import { useEffect, useRef, useState } from 'react'
import { BIcon } from './brandIcons.jsx'
import { facets, activeChips, activeCount, toggle, cleanFilter } from '../lib/market-filter.js'

export const FILTER_CSS = `
.mf{display:flex;flex-direction:column;gap:8px}.mf-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.mf-sp{flex:1}
.mf-search{position:relative;flex:1 1 220px;max-width:340px;min-width:0}.mf-search input{width:100%;box-sizing:border-box;padding-inline-start:34px}.mf-search svg{position:absolute;inset-inline-start:10px;top:50%;transform:translateY(-50%);color:var(--au-text3);pointer-events:none}
.mf-dds{display:contents}.mf-dd{position:relative}.mf-btn{display:inline-flex;align-items:center;gap:6px;min-height:38px;padding:0 12px;border-radius:999px;border:1px solid var(--au-line2);background:var(--au-s1);color:var(--au-text);font:inherit;font-size:13.5px;font-weight:600;cursor:pointer;white-space:nowrap}
.mf-btn[aria-expanded=true],.mf-btn.on{border-color:var(--au-brand);background:rgba(var(--brand-rgb),.09);color:var(--au-brand-text)}.mf-btn b{font-size:11.5px;background:var(--au-brand);color:#fff;border-radius:999px;padding:1px 7px}
.mf-pop{position:absolute;top:calc(100% + 6px);inset-inline-start:0;z-index:30;min-width:220px;max-width:min(320px,calc(100vw - 32px));max-height:320px;overflow:auto;background:var(--au-pop);border:1px solid var(--au-line2);border-radius:14px;box-shadow:0 12px 32px rgba(0,0,0,.22);padding:6px}
.mf-pop label{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:10px;cursor:pointer;font-size:14px;color:var(--au-text)}.mf-pop label:hover{background:rgba(var(--ov),.05)}.mf-pop input{width:18px;height:18px;flex:none;accent-color:var(--au-brand)}
.mf-pop label span{flex:1;min-width:0}.mf-pop label small{color:var(--au-text3);font-variant-numeric:tabular-nums}.mf-pop label.zero{opacity:.55}.mf-pop .mf-clr{display:block;width:100%;text-align:right;border:0;border-top:1px solid var(--au-line);background:none;color:var(--au-brand-text);font:inherit;font-size:13px;font-weight:600;padding:9px 10px 5px;margin-top:4px;cursor:pointer}
.mf-sort{min-height:38px}.mf-chips{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.mf-chip{display:inline-flex;align-items:center;gap:6px;border:0;border-radius:999px;background:rgba(var(--brand-rgb),.1);color:var(--au-text);font:inherit;font-size:12.5px;padding:4px 6px 4px 10px;cursor:pointer;min-height:30px}
.mf-chip i{font-style:normal;color:var(--au-text2)}.mf-chip svg{opacity:.7}.mf-reset{border:0;background:none;color:var(--au-brand-text);font:inherit;font-size:13px;font-weight:600;cursor:pointer;text-decoration:underline;text-underline-offset:3px;min-height:30px}
.mf-count{font-size:12.5px;color:var(--au-text2);white-space:nowrap}
@media(max-width:760px){.mf-dds{display:flex;gap:6px;flex:1 1 100%;min-width:0;overflow-x:auto;scrollbar-width:none;padding:3px;margin:-3px}.mf-dds::-webkit-scrollbar{display:none}.mf-dd{flex:none}.mf-search{max-width:none;flex:1 1 100%}.mf-search input{font-size:16px}.mf-row{gap:6px}.mf-pop{position:fixed;inset-inline:12px;top:auto;bottom:calc(70px + env(safe-area-inset-bottom,0px));z-index:1200;max-width:none;max-height:55vh;box-shadow:0 -6px 32px rgba(0,0,0,.3)}}
`

/** the filter of one tab, kept for the session */
export function useStoredFilter(key, fields, extra = [], init = {}) {
  const k = `afik_mk_filter_v1:${key}`
  const [f, setF] = useState(() => { try { const raw = JSON.parse(sessionStorage.getItem(k) || 'null'); return raw ? { ...init, ...cleanFilter(raw, fields, extra) } : { q: '', ...init } } catch { return { q: '', ...init } } })
  useEffect(() => { try { sessionStorage.setItem(k, JSON.stringify(f)) } catch { /* private mode */ } }, [k, f])
  return [f, setF]
}

function Drop({ fc, onToggle, onClear }) {
  const [open, setOpen] = useState(false), ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const out = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }, esc = e => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false) } }
    document.addEventListener('pointerdown', out); document.addEventListener('keydown', esc, true)
    return () => { document.removeEventListener('pointerdown', out); document.removeEventListener('keydown', esc, true) }
  }, [open])
  const n = fc.chosen.length
  return <div className="mf-dd" ref={ref}>
    <button type="button" className={`mf-btn${n ? ' on' : ''}`} aria-expanded={open} aria-haspopup="true" onClick={() => setOpen(!open)}>{fc.label}{n ? <b>{n}</b> : null}<BIcon name="chevronDown" size={14}/></button>
    {open && <div className="mf-pop" role="group" aria-label={fc.label}>
      {fc.options.map(o => <label key={o.value} className={o.n || o.on ? '' : 'zero'}><input type="checkbox" checked={o.on} onChange={() => onToggle(fc.key, o.value)}/><span>{o.label}</span><small>{o.n}</small></label>)}
      {n > 0 && <button type="button" className="mf-clr" onClick={() => { onClear(fc.key); setOpen(false) }}>ניקוי {fc.label}</button>}
    </div>}
  </div>
}

/**
 * items + fields (lib/market-filter.js) → the bar. `text(item)` = what the search looks in. `sorts` = [[key, label]] with `f.sort`.
 * `shown` / `total` say how many are shown. `lead` = anything to put first in the row (e.g. status tabs).
 */
export default function FilterBar({ items, fields, f, setF, text, placeholder = 'חיפוש…', sorts, shown, total, lead, noun = 'פריטים' }) {
  const fcs = facets(items, fields, f, text), chips = activeChips(fields, f), any = activeCount(fields, f) > 0
  return <div className="mf"><style>{FILTER_CSS}</style>
    {lead}
    <div className="mf-row">
      <div className="mf-search"><BIcon name="search" size={16}/><input className="mk-in" type="search" placeholder={placeholder} value={f.q || ''} onChange={e => setF({ ...f, q: e.target.value })} aria-label={placeholder}/></div>
      <div className="mf-dds">{fcs.map(fc => <Drop key={fc.key} fc={fc} onToggle={(k, v) => setF(toggle(f, k, v))} onClear={k => setF({ ...f, [k]: [] })}/>)}</div>
      <span className="mf-sp"/>
      {sorts && <select className="mk-in mf-sort" value={f.sort || sorts[0][0]} onChange={e => setF({ ...f, sort: e.target.value })} aria-label="סדר">{sorts.map(([k, he]) => <option key={k} value={k}>{he}</option>)}</select>}
    </div>
    {(any || shown != null) && <div className="mf-chips" aria-live="polite">
      {shown != null && <span className="mf-count">{shown === total ? `${total} ${noun}` : `מוצגים ${shown} מתוך ${total}`}</span>}
      {chips.map(c => <button key={`${c.key}:${c.value}`} type="button" className="mf-chip" onClick={() => setF(toggle(f, c.key, c.value))} aria-label={`הסרת הסינון ${c.field}: ${c.label}`}><i>{c.field}:</i> {c.label}<BIcon name="x" size={13}/></button>)}
      {String(f.q || '').trim() && <button type="button" className="mf-chip" onClick={() => setF({ ...f, q: '' })} aria-label="ניקוי החיפוש"><i>חיפוש:</i> {f.q}<BIcon name="x" size={13}/></button>}
      {any && <button type="button" className="mf-reset" onClick={() => setF({ q: '', ...(f.sort ? { sort: f.sort } : {}) })}>ניקוי כל הסינונים</button>}
    </div>}
  </div>
}
