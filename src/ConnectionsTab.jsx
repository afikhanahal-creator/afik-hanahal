// "חיבורים" (/admin-panel/connections): every outside connection the system depends on, checked live, and for whatever is missing the
// steps with direct links and a one-click action (the plan is lib/connections.js; the server's facts in api/meta.js connectionFacts).
// The office: "make sure all our pages are connected; if a permission is missing, clear easy steps with links — plug and play".
import { useCallback, useEffect, useState } from 'react'
import { adminToken } from './adminAuth.js'
import { BIcon } from './brandIcons.jsx'
import WaCatalogCard from './WaCatalogCard.jsx'

const H = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` })
async function api(path, body) {
  const r = await fetch(`/api/meta/${path}`, body ? { method: 'POST', headers: H(), body: JSON.stringify(body) } : { headers: H() })
  const d = await r.json().catch(() => ({}))
  if (!r.ok || d.error) throw new Error(d.error || `שגיאה ${r.status}`)
  return d
}
const GROUPS = [['meta', 'פייסבוק ואינסטגרם (Meta)'], ['pages', 'העמודים'], ['whatsapp', 'וואטסאפ'], ['google', 'Google']]
const PILL = { ok: ['מחובר', 'green'], warn: ['חסר משהו', 'amber'], bad: ['לא מחובר', 'red'], info: ['איך מוסיפים', 'mute'] }

const CSS = `
.cx{display:flex;flex-direction:column;gap:16px;max-width:1100px}
.cx-h{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap}
.cx-h h2{margin:0;font-size:22px;font-weight:700;color:var(--au-text)}
.cx-h p{margin:4px 0 0;color:var(--au-text2);font-size:14px;line-height:1.6;max-width:720px}
.cx-sum{display:flex;gap:8px;flex-wrap:wrap}
.cx-chip{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;font-size:13px;font-weight:600;background:rgba(var(--ov),.05);color:var(--au-text)}
.cx-chip.green{background:rgba(47,138,95,.12);color:var(--au-green-text,#2F8A5F)}.cx-chip.amber{background:rgba(192,138,46,.14);color:var(--au-amber-text,#8A6114)}.cx-chip.red{background:rgba(180,69,63,.12);color:var(--au-red-text,#B4453F)}
.cx-sec{background:var(--au-card);border:1px solid var(--au-line);border-radius:16px;overflow:hidden}
.cx-sec h3{margin:0;padding:14px 18px;font-size:14px;font-weight:700;color:var(--au-accent,var(--au-text2));border-bottom:1px solid var(--au-line)}
.cx-it{padding:14px 18px;border-bottom:1px solid var(--au-line)}.cx-it:last-child{border-bottom:0}
.cx-row{display:flex;align-items:center;gap:12px;min-height:40px}
.cx-dot{width:10px;height:10px;border-radius:50%;flex:none}.cx-dot.ok{background:#2F8A5F}.cx-dot.warn{background:#C08A2E}.cx-dot.bad{background:#B4453F}.cx-dot.info{background:rgba(var(--ov),.25)}
.cx-t{flex:1;min-width:0}.cx-t b{font-size:15px;color:var(--au-text)}.cx-t div{font-size:13px;color:var(--au-text2);margin-top:2px;line-height:1.5;overflow-wrap:anywhere}
.cx-pill{font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px;white-space:nowrap}
.cx-pill.green{background:rgba(47,138,95,.12);color:#2F8A5F}.cx-pill.amber{background:rgba(192,138,46,.14);color:#8A6114}.cx-pill.red{background:rgba(180,69,63,.12);color:#B4453F}.cx-pill.mute{background:rgba(var(--ov),.06);color:var(--au-text2)}
html[data-admin-theme=dark] .cx-pill.amber,html[data-admin-theme=dark] .cx-chip.amber{color:#E2B864}
.cx-steps{margin:12px 0 0;padding:12px 14px 12px 14px;background:rgba(var(--ov),.035);border-radius:12px;display:flex;flex-direction:column;gap:10px;counter-reset:st;list-style:none}
.cx-steps li{display:flex;gap:10px;align-items:flex-start;font-size:14px;line-height:1.6;color:var(--au-text)}
.cx-steps li::before{counter-increment:st;content:counter(st);flex:none;width:24px;height:24px;border-radius:50%;background:var(--au-brand);color:#fff;font-size:12.5px;font-weight:700;display:grid;place-items:center;margin-top:1px}
.cx-steps li.sc{padding-inline-start:34px}.cx-steps li.sc::before{display:none}
.cx-a{display:inline-flex;align-items:center;gap:4px;margin-inline-start:6px;font-weight:700;color:var(--au-brand-text);text-decoration:none;white-space:nowrap}.cx-a:hover{text-decoration:underline}
.cx-scopes{display:flex;flex-wrap:wrap;gap:6px}
.cx-scope{font:600 12.5px/1 ui-monospace,Menlo,monospace;direction:ltr;padding:6px 8px;border-radius:8px;background:var(--au-card);border:1px solid var(--au-line);color:var(--au-text)}
.cx-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:38px;padding:0 14px;border-radius:10px;border:1px solid var(--au-line);background:var(--au-card);color:var(--au-text);font:inherit;font-size:14px;font-weight:600;cursor:pointer}
.cx-btn.pri{background:var(--au-brand);border-color:var(--au-brand);color:#fff}.cx-btn:disabled{opacity:.55;cursor:default}
.cx-tok{margin-top:12px;display:flex;gap:8px;flex-wrap:wrap}
.cx-tok input{flex:1;min-width:220px;min-height:40px;border-radius:10px;border:1px solid var(--au-line);background:var(--au-pop,var(--au-card));color:var(--au-text);padding:0 12px;font:500 14px/1 ui-monospace,Menlo,monospace;direction:ltr}
.cx-msg{font-size:13.5px;margin-top:8px;line-height:1.5}.cx-msg.ok{color:#2F8A5F}.cx-msg.bad{color:#B4453F}
.cx-note{font-size:13px;color:var(--au-text2);line-height:1.6}
@media (max-width:640px){.cx-it{padding:12px 14px}.cx-row{flex-wrap:wrap;row-gap:8px}.cx-t{flex:1 1 calc(100% - 110px)}.cx-pill{order:-1;margin-inline-start:auto}.cx-dot{order:-2}.cx-row .cx-btn{flex:1 1 auto}.cx-tok input{font-size:16px}.cx-h h2{font-size:20px}.cx-steps li.sc{padding-inline-start:0}}
`

function TokenBox({ onSaved }) {
  const [v, setV] = useState(''), [busy, setBusy] = useState(false), [msg, setMsg] = useState(null)
  const save = async () => {
    setBusy(true); setMsg(null)
    try {
      const r = await api('connections-token', { token: v })
      setV('')
      setMsg({ ok: true, text: `הטוקן נשמר ומחובר ל-${r.pages} עמודים.${r.missing?.length ? ` עדיין חסרות הרשאות: ${r.missing.join(', ')}` : ' כל ההרשאות קיימות.'}` })
      onSaved()
    } catch (e) { setMsg({ ok: false, text: e.message }) } finally { setBusy(false) }
  }
  return (
    <>
      <div className="cx-tok">
        <input type="password" autoComplete="off" spellCheck={false} value={v} onChange={e => setV(e.target.value)} placeholder="טוקן חדש של Meta (EAA…)" aria-label="טוקן חדש של Meta"/>
        <button className="cx-btn pri" disabled={busy || !v.trim()} onClick={save}>{busy ? 'בודקים…' : 'בדיקה ושמירה'}</button>
      </div>
      {msg && <div className={`cx-msg ${msg.ok ? 'ok' : 'bad'}`}>{msg.text}</div>}
      <div className="cx-note" style={{ marginTop: 6 }}>הטוקן נבדק מול Meta ונשמר בשרת בלבד. הוא לא מוצג שוב ולא נשמר בדפדפן.</div>
    </>
  )
}

function Item({ it, onAction, busy, tokenOpen, setTokenOpen, reload }) {
  const [open, setOpen] = useState(it.level === 'bad')
  const pill = PILL[it.level] || PILL.info
  const hasSteps = !!it.steps?.length
  return (
    <div className="cx-it">
      <div className="cx-row">
        <span className={`cx-dot ${it.level}`} aria-hidden="true"/>
        <div className="cx-t"><b>{it.title}</b><div>{it.summary}</div></div>
        {it.action === 'page-on' && <button className="cx-btn pri" disabled={busy === it.id} onClick={() => onAction(it)}>{busy === it.id ? 'מחברים…' : 'חיבור בלחיצה'}</button>}
        {hasSteps && <button className="cx-btn" aria-expanded={open} onClick={() => setOpen(o => !o)}>{open ? 'הסתרת השלבים' : 'איך מחברים'}</button>}
        <span className={`cx-pill ${pill[1]}`}>{pill[0]}</span>
      </div>
      {hasSteps && open && (
        <>
          <ol className="cx-steps">
            {it.steps.map((s, i) => s.scopes
              ? <li key={i} className="sc"><div className="cx-scopes">{s.scopes.map(x => <code key={x} className="cx-scope">{x}</code>)}</div></li>
              : <li key={i}><span>{s.text}{s.link && <a className="cx-a" href={s.link} target={s.link.startsWith('/') ? undefined : '_blank'} rel="noopener noreferrer">{s.label || 'פתיחה'} <BIcon name="external" size={13}/></a>}</span></li>)}
          </ol>
          {it.action === 'token' && (tokenOpen === it.id || tokenOpen === true) && <TokenBox onSaved={reload}/>}
          {it.action === 'token' && tokenOpen !== it.id && tokenOpen !== true && <div style={{ marginTop: 10 }}><button className="cx-btn pri" onClick={() => setTokenOpen(it.id)}><BIcon name="key" size={15}/>הדבקת טוקן חדש</button></div>}
        </>
      )}
    </div>
  )
}

export default function ConnectionsTab() {
  const [data, setData] = useState(null), [err, setErr] = useState(''), [loading, setLoading] = useState(false), [busy, setBusy] = useState(''), [tokenOpen, setTokenOpen] = useState(null), [note, setNote] = useState('')
  const load = useCallback(async () => {
    setLoading(true); setErr('')
    try { const d = await api('connections'); setData({ ...(d || {}), items: Array.isArray(d?.items) ? d.items : [] }) } catch (e) { setErr(e.message) } finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])
  const onAction = async it => {
    setBusy(it.id); setNote('')
    try { await api('connections-page', { id: it.pageId, name: it.name || it.title }); setNote(`${it.title} חובר.`); await load() } catch (e) { setNote(`${it.title}: ${e.message}`) } finally { setBusy('') }
  }
  const c = data?.counts || {}
  return (
    <div className="cx" dir="rtl">
      <style>{CSS}</style>
      <div className="cx-h">
        <div className="adm-intro">
          <h2>חיבורים</h2>
          <p>כל מה שהמערכת מחוברת אליו: עמודי הפייסבוק, אינסטגרם, הוואטסאפ של המשרד ו-Google. מה שחסר מופיע עם שלבים ולינקים ישירים, ואת רוב הדברים מחברים כאן בלחיצה.</p>
        </div>
        <button className="cx-btn" onClick={load} disabled={loading}><BIcon name="refresh" size={15}/>{loading ? 'בודקים…' : 'בדיקה מחדש'}</button>
      </div>
      {data && <div className="cx-sum"><span className="cx-chip green">{c.ok || 0} מחוברים</span>{c.warn > 0 && <span className="cx-chip amber">{c.warn} חסר משהו</span>}{c.bad > 0 && <span className="cx-chip red">{c.bad} לא מחוברים</span>}</div>}
      {note && <div className="cx-note" role="status">{note}</div>}
      {err && <div className="cx-msg bad">לא הצלחנו לבדוק: {err}</div>}
      {!data && !err && <div className="cx-note">בודקים את כל החיבורים מול פייסבוק, וואטסאפ ו-Google…</div>}
      {data && GROUPS.map(([g, title]) => {
        const items = data.items.filter(i => i.group === g)
        if (!items.length) return null
        return (
          <section key={g} className="cx-sec">
            <h3>{title}</h3>
            {items.map(it => <Item key={it.id} it={it} onAction={onAction} busy={busy} tokenOpen={tokenOpen} setTokenOpen={setTokenOpen} reload={load}/>)}
          </section>
        )
      })}
      {data && <WaCatalogCard/>}
    </div>
  )
}
