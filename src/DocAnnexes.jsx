// Appendices of a document (2026-12-15 — the office: "let me attach appendices to the documents I prepare; a file I upload counts as
// an appendix"). A PDF or a photo is uploaded by the browser straight into the private `documents` bucket (POST docs-annex-url → a
// signed upload URL → PUT), and the form keeps { id, title, path, name, type, size }. The server merges every appendix into the PDF the
// client signs (lib/doc-pdf.js) — the list here is exactly what the document will carry: נספח א', ב', ג'… in this order.
import { useRef, useState } from 'react'
import { adminToken } from './adminAuth.js'
import { BIcon } from './brandIcons.jsx'
import { ANNEX_MAX, annexLetter, annexProblem, annexTitleFrom } from '../lib/documents.js'

const kb = n => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)
const kindOf = a => (a.type === 'application/pdf' ? 'PDF' : 'תמונה')
const rid = () => Math.random().toString(36).slice(2, 10)

async function uploadAnnex(file) {
  const meta = await fetch('/api/meta/docs-annex-url', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` },
    body: JSON.stringify({ name: file.name, type: file.type, size: file.size }),
  }).then(r => r.json().catch(() => ({}))).catch(() => ({}))
  if (!meta?.signedUrl || !meta?.path) throw new Error(meta?.error || 'ההעלאה נכשלה — נסו שוב')
  const type = file.type || (/\.pdf$/i.test(file.name) ? 'application/pdf' : /\.png$/i.test(file.name) ? 'image/png' : 'image/jpeg')
  const put = await fetch(meta.signedUrl, { method: 'PUT', headers: { 'Content-Type': type }, body: file }).catch(() => null)
  if (!put?.ok) throw new Error('ההעלאה נכשלה — בדקו את החיבור ונסו שוב')
  return { id: rid(), path: meta.path, name: file.name, type, size: file.size, title: annexTitleFrom(file.name) || 'נספח' }
}

/** open one appendix in a new tab (the request carries the admin's login, so a plain link would answer 401) */
export async function openAnnex(path) {
  const w = window.open('', '_blank')
  try {
    const r = await fetch(`/api/meta/docs-annex?path=${encodeURIComponent(path)}`, { headers: { Authorization: `Bearer ${adminToken()}` } })
    if (!r.ok) throw new Error()
    const url = URL.createObjectURL(await r.blob())
    if (w) w.location.href = url; else window.open(url, '_blank')
  } catch { if (w) w.close(); alert('הנספח לא נפתח — נסו שוב') }
}

export default function AnnexesField({ value = [], onChange }) {
  const list = Array.isArray(value) ? value : []
  const [busy, setBusy] = useState([])        // [{ key, name }]
  const [errors, setErrors] = useState([])    // [string]
  const [over, setOver] = useState(false)
  const input = useRef(null)
  const latest = useRef(list); latest.current = list

  const add = async files => {
    const arr = [...(files || [])]
    if (!arr.length) return
    const room = ANNEX_MAX - latest.current.length - busy.length
    const errs = []
    if (arr.length > room) errs.push(`אפשר לצרף עד ${ANNEX_MAX} נספחים — ${room > 0 ? `נוספו ${room} הראשונים` : 'הרשימה מלאה'}`)
    const ok = arr.slice(0, Math.max(0, room)).filter(f => { const why = annexProblem(f); if (why) errs.push(`${f.name}: ${why}`); return !why })
    setErrors(errs)
    for (const f of ok) {
      const key = rid()
      setBusy(b => [...b, { key, name: f.name }])
      try { const a = await uploadAnnex(f); onChange([...latest.current, a]) }
      catch (e) { setErrors(x => [...x, `${f.name}: ${e.message}`]) }
      finally { setBusy(b => b.filter(x => x.key !== key)) }
    }
  }
  const patch = (i, p) => onChange(list.map((a, k) => (k === i ? { ...a, ...p } : a)))
  const move = (i, d) => { const j = i + d; if (j < 0 || j >= list.length) return; const n = [...list]; [n[i], n[j]] = [n[j], n[i]]; onChange(n) }
  const remove = i => onChange(list.filter((_, k) => k !== i))

  return (
    <section className={`dax${over ? ' over' : ''}`} aria-label="נספחים"
      onDragOver={e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); setOver(true) } }}
      onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false) }}
      onDrop={e => { e.preventDefault(); e.stopPropagation(); setOver(false); add(e.dataTransfer?.files) }}>
      <div className="dax-h">
        <b>נספחים</b>
        <small>קובץ PDF או תמונה שמצורפים למסמך כנספח א', ב'… — נכנסים לקובץ שהלקוח חותם עליו, ומופיעים לו בדף החתימה</small>
      </div>
      {list.length > 0 && <ol className="dax-list">
        {list.map((a, i) => (
          <li key={a.id || a.path} className="dax-row">
            <span className="dax-l" aria-hidden="true">{annexLetter(i)}</span>
            <div className="dax-main">
              <input className="dt-input dax-title" value={a.title || ''} maxLength={120} aria-label={`שם נספח ${annexLetter(i)}`} placeholder="שם הנספח, למשל: תוכנית הדירה"
                onChange={e => patch(i, { title: e.target.value })}/>
              <small className="dax-meta"><BIcon name={a.type === 'application/pdf' ? 'doc' : 'image'} size={13}/> <bdi dir="ltr">{a.name}</bdi> · {kindOf(a)}{a.size ? ` · ${kb(a.size)}` : ''}</small>
            </div>
            <div className="dax-acts">
              <button type="button" className="dax-ib" onClick={() => openAnnex(a.path)} title="צפייה בנספח" aria-label={`צפייה בנספח ${annexLetter(i)}`}><BIcon name="eye" size={16}/></button>
              <button type="button" className="dax-ib" onClick={() => move(i, -1)} disabled={i === 0} title="להזיז למעלה" aria-label={`להזיז את נספח ${annexLetter(i)} למעלה`}><BIcon name="arrowUp" size={16}/></button>
              <button type="button" className="dax-ib" onClick={() => move(i, 1)} disabled={i === list.length - 1} title="להזיז למטה" aria-label={`להזיז את נספח ${annexLetter(i)} למטה`}><BIcon name="arrowDown" size={16}/></button>
              <button type="button" className="dax-ib danger" onClick={() => remove(i)} title="הסרת הנספח" aria-label={`הסרת נספח ${annexLetter(i)}`}><BIcon name="trash" size={16}/></button>
            </div>
          </li>
        ))}
      </ol>}
      {busy.map(b => <div key={b.key} className="dax-busy" role="status"><span className="dax-spin" aria-hidden="true"/>מעלה <bdi>{b.name}</bdi>…</div>)}
      {errors.length > 0 && <ul className="dax-err" role="alert">{errors.map((e, i) => <li key={i}>{e}</li>)}</ul>}
      {list.length + busy.length < ANNEX_MAX && <button type="button" className="dax-add" onClick={() => input.current?.click()}>
        <BIcon name="upload" size={18}/><span><b>{list.length ? 'צירוף נספח נוסף' : 'צירוף נספח'}</b><small>PDF · JPG · PNG · עד 15 MB · אפשר גם לגרור לכאן</small></span>
      </button>}
      <input ref={input} type="file" hidden multiple accept="application/pdf,.pdf,image/jpeg,image/png,.jpg,.jpeg,.png" onChange={e => { add(e.target.files); e.target.value = '' }}/>
    </section>
  )
}

export const ANNEX_CSS = `
.dax{border:1px solid var(--au-line);border-radius:14px;padding:12px 14px;background:var(--au-card,var(--au-pop));display:flex;flex-direction:column;gap:10px;transition:border-color .15s,background .15s}
.dax.over{border-color:var(--au-brand);border-style:dashed;background:rgba(var(--brand-rgb),.05)}
.dax-h{display:flex;flex-direction:column;gap:2px}
.dax-h b{font-size:14px;color:var(--au-text)}
.dax-h small{font-size:12.5px;color:var(--au-text3);line-height:1.5}
.dax-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.dax-row{display:flex;align-items:center;gap:10px;padding:8px 10px;border:1px solid var(--au-line);border-radius:12px;background:var(--au-bg)}
.dax-l{flex:none;width:32px;height:32px;border-radius:9px;display:grid;place-items:center;font-weight:700;font-size:14px;color:var(--au-brand-text);background:rgba(var(--brand-rgb),.1)}
.dax-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.dax-title{height:36px !important;font-size:14px}
.dax-meta{font-size:12px;color:var(--au-text3);display:flex;align-items:center;gap:4px;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.dax-meta bdi{overflow:hidden;text-overflow:ellipsis}
.dax-acts{flex:none;display:flex;gap:2px}
.dax-ib{all:unset;cursor:pointer;width:34px;height:34px;min-height:0 !important;border-radius:9px;display:grid;place-items:center;color:var(--au-text2)}
.dax-ib:hover:not(:disabled){background:rgba(var(--ov),.07);color:var(--au-text)}
.dax-ib:disabled{opacity:.3;cursor:default}
.dax-ib.danger:hover{color:var(--au-red,#B4453F);background:rgba(180,69,63,.08)}
.dax-ib:focus-visible{outline:2px solid var(--au-brand);outline-offset:1px}
.dax-add{all:unset;cursor:pointer;display:flex;align-items:center;gap:10px;padding:12px 14px;min-height:0 !important;border:1.5px dashed rgba(var(--brand-rgb),.4);border-radius:12px;color:var(--au-brand-text)}
.dax-add:hover{background:rgba(var(--brand-rgb),.05);border-color:var(--au-brand)}
.dax-add:focus-visible{outline:2px solid var(--au-brand);outline-offset:2px}
.dax-add span{display:flex;flex-direction:column;gap:1px}
.dax-add b{font-size:14px}
.dax-add small{font-size:12px;color:var(--au-text3)}
.dax-busy{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--au-text2)}
.dax-spin{width:14px;height:14px;border-radius:50%;border:2px solid rgba(var(--brand-rgb),.25);border-top-color:var(--au-brand);animation:daxspin .8s linear infinite}
@keyframes daxspin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.dax-spin{animation:none}}
.dax-err{margin:0;padding:8px 12px;list-style:none;border-radius:10px;background:rgba(180,69,63,.08);color:var(--au-red,#B4453F);font-size:12.5px;line-height:1.55}
@media (max-width:640px){
  .dax{padding:12px}
  .dax-row{flex-wrap:wrap}
  .dax-main{flex:1 1 calc(100% - 46px)}
  .dax-acts{width:100%;justify-content:flex-end;border-top:1px solid var(--au-line);padding-top:6px}
  .dax-ib{width:40px;height:40px}
  .dax-title{font-size:16px !important}
}
`
