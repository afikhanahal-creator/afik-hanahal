// "נכסים שנמחקו" — the properties trash (lib/property-trash.js): every deleted property, kept 180 days, back in one click.
// GET /api/properties?trash=1 · POST /api/properties?restore=<id>; the admin then saves the restored property everywhere
// (onRestored → the property list, Render and the site).
import { useEffect, useState } from 'react'
import { Modal } from './automationsUI.jsx'
import { BIcon } from './brandIcons.jsx'
import { adminToken } from './adminAuth.js'

const CSS = `
.ptr-list{display:flex;flex-direction:column;gap:10px;padding:14px 16px 18px;overflow:auto}
.ptr-row{display:grid;grid-template-columns:72px minmax(0,1fr) auto;gap:12px;align-items:center;border:1px solid var(--au-line);border-radius:12px;padding:10px;background:var(--au-s1)}
.ptr-img{width:72px;height:54px;border-radius:8px;object-fit:cover;background:rgba(var(--ov),.06);display:grid;place-items:center;color:var(--au-text3)}
.ptr-t{font-weight:600;font-size:14.5px;line-height:1.35;overflow-wrap:anywhere}
.ptr-s{font-size:12.5px;color:var(--au-text3);margin-top:3px;line-height:1.5}
.ptr-btn{min-height:38px;padding:0 14px;border-radius:10px;border:1px solid rgba(var(--brand-rgb),.4);background:transparent;color:var(--au-brand-text);font:inherit;font-weight:600;font-size:13.5px;cursor:pointer;white-space:nowrap}
.ptr-btn[disabled]{opacity:.55;cursor:default}
.ptr-empty{padding:40px 20px;text-align:center;color:var(--au-text3);font-size:14px;line-height:1.7}
.ptr-note{padding:12px 16px 0;font-size:13px;color:var(--au-text2);line-height:1.6}
@media (max-width:560px){.ptr-row{grid-template-columns:56px minmax(0,1fr)}.ptr-img{width:56px;height:44px}.ptr-row .ptr-btn{grid-column:1/-1;width:100%}}
`
const fmtDate = iso => { try { return new Date(iso).toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'numeric', year: '2-digit', hour: '2-digit', minute: '2-digit' }) } catch { return '' } }
const fmtPrice = n => (n > 0 ? `₪${Number(n).toLocaleString('he-IL')}` : '')

export async function restoreProperty(id) {
  const r = await fetch(`/api/properties?restore=${encodeURIComponent(id)}`, { method: 'POST', headers: { Authorization: `Bearer ${adminToken()}` }, signal: AbortSignal.timeout(20000) })
  const j = await r.json().catch(() => ({}))
  if (!r.ok || !j.ok) throw new Error(j.error === 'not in the trash' ? 'הנכס כבר לא בסל המחזור' : j.error || `HTTP ${r.status}`)
  return j.property
}

export default function PropertyTrash({ open, onClose, onRestored, existingIds }) {
  const [items, setItems] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState('')
  const load = () => {
    setErr('')
    fetch('/api/properties?trash=1', { headers: { Authorization: `Bearer ${adminToken()}` }, cache: 'no-store' })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(d => setItems(d.items || []), e => setErr(e.message))
  }
  useEffect(() => { if (open) { setItems(null); load() } }, [open])
  const restore = async it => {
    setBusy(String(it.id))
    try {
      const p = await restoreProperty(it.id)
      setItems(list => (list || []).filter(x => String(x.id) !== String(it.id)))
      onRestored?.(p)
    } catch (e) { setErr(`השחזור נכשל: ${e.message}`) } finally { setBusy('') }
  }
  return (
    <Modal open={open} onClose={onClose} title="נכסים שנמחקו" width={640}>
      <style>{CSS}</style>
      <div className="ptr-note">כל נכס שנמחק נשמר כאן 180 יום, עם כל הפרטים והתמונות. "שחזור" מחזיר אותו לרשימת הנכסים ולאתר בדיוק כמו שהיה (גם אם היה מוסתר).</div>
      {err && <div className="ptr-note" role="alert" style={{ color: 'var(--au-red-text)' }}>{err} <button className="ptr-btn" style={{ minHeight: 30 }} onClick={load}>ניסיון חוזר</button></div>}
      {items === null && !err && <div className="ptr-empty" role="status">טוען…</div>}
      {items && !items.length && <div className="ptr-empty">אין נכסים שנמחקו.<br/>מעכשיו כל נכס שיימחק יישמר כאן לשחזור.</div>}
      {items && items.length > 0 && (
        <div className="ptr-list">
          {items.map(it => {
            const exists = existingIds?.has(String(it.id))
            return (
              <div className="ptr-row" key={it.id}>
                {it.image ? <img className="ptr-img" src={`https://wsrv.nl/?url=${encodeURIComponent(it.image)}&w=160&h=120&fit=cover&output=webp`} alt="" loading="lazy" referrerPolicy="no-referrer"/>
                  : <div className="ptr-img"><BIcon name="home" size={20}/></div>}
                <div style={{ minWidth: 0 }}>
                  <div className="ptr-t">{it.title}</div>
                  <div className="ptr-s">{[it.street, it.city].filter(Boolean).join(', ')}{fmtPrice(it.price) ? ` · ${fmtPrice(it.price)}` : ''} · {it.photos} תמונות · {it.published ? 'היה באתר' : 'היה מוסתר'}</div>
                  <div className="ptr-s">נמחק {fmtDate(it.at)} · יישמר עוד {it.daysLeft} ימים</div>
                </div>
                <button className="ptr-btn" disabled={!!busy || exists} onClick={() => restore(it)}>{busy === String(it.id) ? 'משחזר…' : exists ? 'כבר ברשימה' : 'שחזור'}</button>
              </div>
            )
          })}
        </div>
      )}
    </Modal>
  )
}
