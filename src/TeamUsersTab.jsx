// "צוות והרשאות" — users and permissions (2026-12-06). Every team member logs in with their own username and password; the
// role decides what the server lets them do (lib/admin-roles.js, checked on every request — not just hidden buttons).
// Only the main admin sees this screen. A new user gets an invitation link (72 h, one use; on WhatsApp to their phone and to copy)
// and picks their own password at the first login — no password is ever shown here or sent.
import { useCallback, useEffect, useState } from 'react'
import { adminToken } from './adminAuth.js'
import { BIcon } from './brandIcons.jsx'
import { ROLES, ROLE_IDS } from '../lib/admin-roles.js'

const api = async (path, body) => {
  const r = await fetch(`/api/meta/${path}`, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` }, ...(body ? { body: JSON.stringify(body) } : {}), cache: 'no-store' })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`)
  return d
}
const when = iso => { if (!iso) return 'עוד לא נכנסו'; try { return new Date(iso).toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'numeric', year: '2-digit', hour: '2-digit', minute: '2-digit' }) } catch { return '' } }
const TONE = { admin: 'red', manager: 'brand', editor: 'amber', viewer: 'mute' }
const CAN = [
  ['לידים, צ׳אטים, מרכז הלידים — צפייה', ['admin', 'manager', 'editor', 'viewer']],
  ['שליחת הודעות, עריכת לידים ונכסים, מסמכים, שיווק', ['admin', 'manager', 'editor']],
  ['מחיקות (לידים, נכסים, מסמכים, שיחות)', ['admin', 'manager']],
  ['הגדרות מערכת (אוטומציות, חיבורים, יומן, Drive)', ['admin', 'manager']],
  ['ניהול משתמשים והרשאות', ['admin']],
]
const LOG_HE = { password: 'כניסה בסיסמה ראשית', user: 'כניסה', link: 'כניסה בקישור למשרד', invite: 'כניסה בהזמנה', 'link-sent': 'נשלח קישור כניסה למשרד',
  'password-changed': 'בחר סיסמה', 'user-created': 'נוצר משתמש', 'user-update': 'עודכן משתמש', 'user-reset': 'אופסה סיסמה', 'user-invite': 'נשלחה הזמנה',
  'user-disable': 'הושבת', 'user-enable': 'הופעל', 'user-deleted': 'נמחק' }

export default function TeamUsersTab() {
  const [data, setData] = useState(null)
  const [err, setErr] = useState('')
  const [form, setForm] = useState(null)        // null · { id?, name, username, role, phone, email, send }
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState(null)        // { text, url }
  const load = useCallback(() => api('admin-users').then(d => { setData({ ...(d || {}), users: Array.isArray(d?.users) ? d.users : [], log: Array.isArray(d?.log) ? d.log : [] }); setErr('') }, e => setErr(e.message)), [])
  useEffect(() => { load() }, [load])

  const save = async () => {
    setBusy(true)
    try {
      const op = form.id ? 'update' : 'create'
      const r = await api('admin-users-save', { op, id: form.id, user: form, send: !!form.send })
      setForm(null)
      if (r.invite) setNote({ text: r.invite.sent ? `המשתמש נוצר והזמנה נשלחה בוואטסאפ ל-${form.phone}. אפשר גם להעתיק את הקישור:` : 'המשתמש נוצר. זה קישור ההזמנה (תקף 72 שעות, לכניסה אחת):', url: r.invite.url })
      else setNote({ text: 'השינוי נשמר.' })
      load()
    } catch (e) { setNote({ text: e.message, bad: true }) } finally { setBusy(false) }
  }
  const act = async (u, op, confirmText) => {
    if (confirmText && !window.confirm(confirmText)) return
    try {
      const r = await api('admin-users-save', { op, id: u.id, send: op === 'invite' || op === 'reset' ? !!u.phone : false })
      setNote(r.invite ? { text: r.invite.sent ? `נשלח קישור חדש בוואטסאפ ל-${u.name}, והכניסות הקודמות נותקו. אפשר גם להעתיק:` : `קישור כניסה חדש ל-${u.name} (הכניסות הקודמות נותקו):`, url: r.invite.url } : { text: op === 'delete' ? 'המשתמש נמחק.' : 'עודכן.' })
      load()
    } catch (e) { setNote({ text: e.message, bad: true }) }
  }
  const copy = async t => { try { await navigator.clipboard.writeText(t); setNote(n => n && { ...n, copied: true }) } catch {} }

  if (err && !data) return <div className="tu"><style>{CSS}</style><div className="tu-empty">{err}</div></div>
  if (!data) return <div className="tu" role="status" aria-label="טוען"><style>{CSS}</style><div className="tu-list">{[0, 1, 2].map(i => <div key={i} className="tu-row"><div className="tu-av tu-skel"/><div className="tu-main"><span className="tu-skel" style={{ width: '40%', height: 13 }}/><span className="tu-skel" style={{ width: '60%', height: 11, marginTop: 6 }}/></div></div>)}</div></div>
  return (
    <div className="tu">
      <style>{CSS}</style>
      <div className="tu-head">
        <div className="tu-intro"><h2>צוות והרשאות</h2><p>לכל אחד שם משתמש וסיסמה משלו, ותפקיד שקובע מה מותר לו. השרת בודק את ההרשאה בכל פעולה.</p></div>
        <button className="tu-btn pri" onClick={() => setForm({ name: '', username: '', role: 'editor', phone: '', email: '', send: true })}><BIcon name="personPlus" size={16}/>משתמש חדש</button>
      </div>
      {note && <div className={`tu-note${note.bad ? ' bad' : ''}`} role="status">{note.text}{note.url && <div className="tu-link"><code dir="ltr">{note.url}</code><button className="tu-btn sm" onClick={() => copy(note.url)}>{note.copied ? 'הועתק ✓' : 'העתקה'}</button></div>}<button className="tu-x" onClick={() => setNote(null)} aria-label="סגירה">✕</button></div>}

      <div className="tu-list">
        <div className="tu-row owner">
          <div className="tu-av">AH</div>
          <div className="tu-main"><b>מנהל ראשי</b><span className="tu-sub">נכנס בסיסמה הראשית<span className="tu-hide-m"> (ADMIN_PASSWORD ב-Vercel)</span> · תמיד מנהל ראשי</span></div>
          <span className="tu-pill red">{ROLES.admin.he}</span>
        </div>
        {data.users.map(u => (
          <div key={u.id} className={`tu-row${u.active ? '' : ' off'}`}>
            <div className="tu-av">{(u.name || '?').trim().slice(0, 1)}</div>
            <div className="tu-main">
              <b>{u.name}</b>
              <span className="tu-sub"><span dir="ltr">{u.username}</span> · {u.active ? (u.mustChange ? 'ממתין לכניסה ראשונה' : `כניסה אחרונה: ${when(u.lastLogin)}`) : 'מושבת'}</span>
            </div>
            <span className={`tu-pill ${TONE[u.role]}`}>{ROLES[u.role]?.he}</span>
            <div className="tu-acts">
              <button className="tu-btn sm" onClick={() => setForm({ ...u, send: false })}>עריכה</button>
              <button className="tu-btn sm" onClick={() => act(u, 'reset', `לאפס את הסיסמה של ${u.name}? כל הכניסות הפתוחות ינותקו, ויישלח קישור לבחירת סיסמה חדשה.`)}>איפוס סיסמה</button>
              {u.active ? <button className="tu-btn sm" onClick={() => act(u, 'disable', `להשבית את ${u.name}? הכניסה תנותק מיד, ולא יהיה אפשר להיכנס עד להפעלה מחדש.`)}>השבתה</button>
                : <button className="tu-btn sm" onClick={() => act(u, 'enable')}>הפעלה</button>}
              <button className="tu-btn sm danger" onClick={() => act(u, 'delete', `למחוק את המשתמש ${u.name} לצמיתות?`)} aria-label={`מחיקת ${u.name}`}><BIcon name="trash" size={14}/></button>
            </div>
          </div>
        ))}
        {!data.users.length && <div className="tu-empty" style={{ padding: 24 }}>עוד אין משתמשי צוות. "משתמש חדש" יוצר אחד ושולח לו הזמנה.</div>}
      </div>

      <h3 className="tu-h">מה כל תפקיד יכול</h3>
      <div className="tu-matrix" role="table">
        <div className="tu-mr head" role="row"><span role="columnheader"/>{ROLE_IDS.map(r => <span key={r} role="columnheader">{ROLES[r].he}</span>)}</div>
        {CAN.map(([t, who]) => <div key={t} className="tu-mr" role="row"><span role="rowheader">{t}</span>{ROLE_IDS.map(r => <span key={r} className={who.includes(r) ? 'y' : 'n'}>{who.includes(r) ? '✓' : '—'}</span>)}</div>)}
      </div>

      <h3 className="tu-h">כניסות אחרונות</h3>
      <div className="tu-log">
        {(data.log || []).map((l, i) => <div key={i}><span className={l.ok ? 'ok' : 'bad'}>{l.ok ? (LOG_HE[l.via] || 'כניסה') : 'ניסיון כניסה שנכשל'}</span><span dir="ltr">{l.user || ''}</span><span className="tu-sub">{l.ip || ''}</span><span className="tu-sub" style={{ marginInlineStart: 'auto' }}>{when(l.at)}</span></div>)}
        {!(data.log || []).length && <div className="tu-sub">אין עדיין רישום.</div>}
      </div>

      {form && (
        <div className="tu-bg" onMouseDown={e => { if (e.target === e.currentTarget && !busy) setForm(null) }}>
          <div className="tu-dlg" role="dialog" aria-modal="true" aria-label={form.id ? 'עריכת משתמש' : 'משתמש חדש'}>
            <h3 className="tu-h" style={{ marginTop: 0 }}>{form.id ? `עריכה · ${form.name}` : 'משתמש חדש'}</h3>
            <label className="tu-f"><span>שם מלא</span><input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} autoFocus/></label>
            <label className="tu-f"><span>שם משתמש (באנגלית, לכניסה)</span><input dir="ltr" value={form.username} onChange={e => setForm({ ...form, username: e.target.value.toLowerCase().replace(/\s+/g, '.') })} placeholder="dana"/></label>
            <div className="tu-f"><span>תפקיד</span>
              <div className="tu-roles">{ROLE_IDS.map(r => (
                <button key={r} type="button" className={form.role === r ? 'on' : ''} onClick={() => setForm({ ...form, role: r })} aria-pressed={form.role === r}><b>{ROLES[r].he}</b><span>{ROLES[r].desc}</span></button>
              ))}</div>
            </div>
            <label className="tu-f"><span>טלפון (לשליחת ההזמנה בוואטסאפ)</span><input dir="ltr" inputMode="tel" value={form.phone || ''} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="05X-XXXXXXX"/></label>
            <label className="tu-f"><span>מייל (לא חובה)</span><input dir="ltr" type="email" value={form.email || ''} onChange={e => setForm({ ...form, email: e.target.value })}/></label>
            {!form.id && <label className="tu-chk"><input type="checkbox" checked={!!form.send} onChange={e => setForm({ ...form, send: e.target.checked })} disabled={!form.phone}/> לשלוח את קישור ההזמנה בוואטסאפ עכשיו</label>}
            {form.id && form.role !== data.users.find(x => x.id === form.id)?.role && <div className="tu-note">שינוי תפקיד מנתק את הכניסות הפתוחות של המשתמש. הכניסה הבאה היא עם אותה סיסמה.</div>}
            <div className="tu-row2"><button className="tu-btn" onClick={() => setForm(null)} disabled={busy}>ביטול</button><button className="tu-btn pri" onClick={save} disabled={busy}>{busy ? 'שומר…' : form.id ? 'שמירה' : 'יצירה ושליחת הזמנה'}</button></div>
          </div>
        </div>
      )}
    </div>
  )
}

const CSS = `
.tu{padding:4px 0 30px;color:var(--au-text);font-family:Rubik,Heebo,sans-serif}
.tu-head{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap;margin-bottom:16px}
.tu-head h2{margin:0;font-size:20px;font-weight:700}.tu-head p{margin:4px 0 0;color:var(--au-text3);font-size:13.5px;line-height:1.6;max-width:640px}
.tu-btn{display:inline-flex;align-items:center;gap:7px;min-height:40px;padding:0 16px;border-radius:10px;border:1px solid var(--au-line2);background:transparent;color:var(--au-text);font:inherit;font-size:14px;font-weight:600;cursor:pointer;white-space:nowrap}
.tu-btn.pri{background:var(--au-brand);border-color:var(--au-brand);color:#fff}
.tu-btn.sm{min-height:32px;padding:0 10px;font-size:12.8px;font-weight:500}
.tu-btn.danger{color:var(--au-red-text)}
.tu-btn[disabled]{opacity:.55;cursor:default}
.tu-note{position:relative;border:1px solid rgba(47,138,95,.35);background:rgba(47,138,95,.07);border-radius:12px;padding:12px 40px 12px 14px;margin-bottom:14px;font-size:14px;line-height:1.6}
.tu-note.bad{border-color:rgba(180,69,63,.35);background:rgba(180,69,63,.06)}
.tu-link{display:flex;gap:8px;align-items:center;margin-top:8px;flex-wrap:wrap}.tu-link code{background:var(--au-s1);border:1px solid var(--au-line);border-radius:8px;padding:6px 10px;font-size:12.5px;word-break:break-all}
.tu-x{position:absolute;top:8px;inset-inline-end:8px;border:0;background:none;color:var(--au-text3);cursor:pointer;font-size:14px;min-height:0}
.tu-list{border:1px solid var(--au-line);border-radius:14px;overflow:hidden;background:var(--au-s1)}
.tu-row{display:flex;align-items:center;gap:12px;padding:12px 14px;border-bottom:1px solid var(--au-divider);flex-wrap:wrap}.tu-row:last-child{border-bottom:0}
.tu-row.off{opacity:.55}.tu-row.owner{background:rgba(var(--brand-rgb),.04)}
.tu-av{width:38px;height:38px;border-radius:50%;background:var(--au-brand);color:#fff;display:grid;place-items:center;font-weight:700;font-size:14px;flex:0 0 auto}
.tu-main{flex:1;min-width:160px;display:flex;flex-direction:column}.tu-main b{font-size:15px;font-weight:600}
.tu-sub{font-size:12.8px;color:var(--au-text3)}
.tu-pill{display:inline-flex;min-height:24px;align-items:center;padding:0 10px;border-radius:999px;font-size:12px;font-weight:600;white-space:nowrap}
.tu-pill.red{background:rgba(180,69,63,.1);color:var(--au-red-text)}.tu-pill.brand{background:rgba(var(--brand-rgb),.1);color:var(--au-brand-text)}
.tu-pill.amber{background:rgba(192,138,46,.12);color:var(--au-amber-text)}.tu-pill.mute{background:rgba(var(--ink),.07);color:var(--au-text2)}
.tu-acts{display:flex;gap:6px;flex-wrap:wrap}
.tu-h{font-size:15.5px;font-weight:700;margin:24px 0 10px}
.tu-matrix{border:1px solid var(--au-line);border-radius:12px;overflow:auto;background:var(--au-s1)}
.tu-mr{display:grid;grid-template-columns:minmax(200px,2fr) repeat(4,minmax(70px,1fr));align-items:center;border-bottom:1px solid var(--au-divider);font-size:13.5px;min-width:520px}.tu-mr:last-child{border-bottom:0}
.tu-mr>span{padding:10px 12px}.tu-mr.head{font-weight:600;color:var(--au-text2);font-size:12.8px}.tu-mr .y{color:var(--au-green-text);font-weight:700;text-align:center}.tu-mr .n{color:var(--au-text3);text-align:center}
.tu-mr.head>span:not(:first-child){text-align:center}
.tu-log{border:1px solid var(--au-line);border-radius:12px;background:var(--au-s1);padding:6px 12px;max-height:340px;overflow:auto}
.tu-log>div{display:flex;gap:10px;align-items:center;padding:7px 0;border-bottom:1px solid var(--au-divider);font-size:13px;flex-wrap:wrap}.tu-log>div:last-child{border-bottom:0}
.tu-log .ok{color:var(--au-green-text);font-weight:600}.tu-log .bad{color:var(--au-red-text);font-weight:600}
.tu-empty{padding:40px;text-align:center;color:var(--au-text3)}
.tu-bg{position:fixed;inset:0;z-index:2600;background:var(--au-overlay);display:flex;align-items:center;justify-content:center;padding:16px}
.tu-dlg{width:min(560px,100%);max-height:calc(100dvh - 32px);overflow:auto;background:var(--au-s2);border:1px solid var(--au-s2-line);border-radius:16px;padding:20px;box-shadow:var(--au-shadow2)}
.tu-f{display:block;margin-bottom:12px}.tu-f>span{display:block;font-size:12.8px;font-weight:600;color:var(--au-text2);margin-bottom:5px}
.tu-f input{width:100%;box-sizing:border-box;min-height:42px;border:1px solid var(--au-line2);border-radius:10px;background:var(--au-input);color:var(--au-text);font:inherit;font-size:15px;padding:0 12px}
.tu-roles{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.tu-roles button{display:flex;flex-direction:column;align-items:flex-start;gap:3px;text-align:start;padding:10px 12px;border-radius:11px;border:1.5px solid var(--au-line2);background:transparent;color:var(--au-text);font:inherit;cursor:pointer;min-height:0}
.tu-roles button b{font-size:14px}.tu-roles button span{font-size:12px;color:var(--au-text3);line-height:1.45}
.tu-roles button.on{border-color:var(--au-brand);background:rgba(var(--brand-rgb),.07)}
.tu-chk{display:flex;gap:8px;align-items:center;font-size:13.5px;margin:4px 0 12px}
.tu-chk input{appearance:auto;-webkit-appearance:checkbox;width:18px;height:18px;margin:0;flex:none;accent-color:var(--au-brand)}
.tu-skel{display:block;border-radius:6px;background:var(--au-skel)}.tu-av.tu-skel{background:var(--au-skel)}
.tu-row2{display:flex;justify-content:flex-end;gap:8px;margin-top:8px}
@media (max-width:640px){
.tu-intro,.tu-hide-m{display:none}.tu-head{margin-bottom:12px}.tu-head .tu-btn.pri{width:100%;justify-content:center}
.tu-row{display:grid;grid-template-columns:38px minmax(0,1fr) auto;gap:4px 12px;padding:12px}
.tu-row .tu-av{grid-row:1/span 2;align-self:start}.tu-main{min-width:0}.tu-main b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tu-acts{grid-column:2/-1;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;gap:6px;margin-top:6px}.tu-acts::-webkit-scrollbar{display:none}
.tu-acts .tu-btn.sm{min-height:34px!important;height:34px;padding:0 11px;flex:none}
.tu-matrix{overflow:visible}.tu-mr{min-width:0;grid-template-columns:minmax(0,1fr) repeat(4,46px);font-size:13px}
.tu-mr>span{padding:9px 6px}.tu-mr>span:first-child{padding-inline-start:12px}
.tu-mr.head>span{font-size:11px;line-height:1.25;padding:8px 2px}
.tu-log>div>span:nth-child(3){display:none}
.tu-roles{grid-template-columns:1fr}.tu-f input{font-size:16px}
.tu-dlg{padding:16px}.tu-row2{position:sticky;bottom:-16px;background:var(--au-s2);padding:10px 0 4px;margin-bottom:-4px}.tu-row2 .tu-btn{flex:1;justify-content:center}}
`
