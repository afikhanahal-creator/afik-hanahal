// "לידים מוואטסאפ" — WhatsApp Lead Intelligence (lib/wa-intel.js · lib/wa-intel-server.js). Every number that wrote to the office
// line: who it is, the lead it became (or why not), the project (sure / to check / two options), the Hebrew name and whether it is
// saved on the phone's WhatsApp, what they want, an interest score with its reasons, and a draft reply the office edits and sends.
// Nothing here is sent by itself.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { adminToken } from './adminAuth.js'
import { BIcon } from './brandIcons.jsx'
import WaFace from './WaFace.jsx'
import PhotoGalleryPicker from './PhotoGalleryPicker.jsx'
import { sendGroupRequest } from './lib/chatFiles.js'
import { imageThumb } from './lib/templateImage.js'

const H = () => ({ Authorization: `Bearer ${adminToken()}`, 'Content-Type': 'application/json' })
async function api(path, body) {
  const r = await fetch(`/api/meta/${path}`, body ? { method: 'POST', headers: H(), body: JSON.stringify(body) } : { headers: H() })
  const d = await r.json().catch(() => ({}))
  if (!r.ok || d.error) throw new Error(d.error || `שגיאה ${r.status}`)
  return d
}
const KIND = { client: 'פנייה של לקוח', business: 'פנייה עסקית / מתווך', supplier: 'ספק או נותן שירות', personal: 'אישי / לא עסקי', spam: 'ספאם', unclear: 'לא ברור עדיין' }
const INTENT = { buy: 'רכישה', details: 'פרטים', price: 'מחיר', plans: 'תוכניות', media: 'תמונות', meeting: 'פגישה', visit: 'לראות את הנכס', developer: 'על היזם', timeline: 'מועדים', invest: 'השקעה', sell: 'מוכר נכס', rent: 'שכירות', partnership: 'שיתוף פעולה', supplier: 'ספק', other: 'אחר' }
const STAGE = { new: 'חדש', contacted: 'נוצר קשר', discovery: 'מתעניין', meeting: 'נקבעה פגישה', negotiating: 'במו״מ', won: 'נסגר', partner: 'שיתופי פעולה', lost: 'ללא מענה', nurture: 'לחזור בהמשך', irrelevant: 'לא רלוונטי' }
const fmtPhone = p => { const d = String(p || '').replace(/\D/g, ''); const l = d.startsWith('972') ? '0' + d.slice(3) : d; return l.length === 10 ? `${l.slice(0, 3)}-${l.slice(3, 6)}-${l.slice(6)}` : l }
const ago = iso => { if (!iso) return ''; const m = Math.round((Date.now() - Date.parse(iso)) / 60000); if (m < 1) return 'עכשיו'; if (m < 60) return `לפני ${m} דק׳`; if (m < 1440) return `לפני ${Math.round(m / 60)} שע׳`; return new Date(iso).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', timeZone: 'Asia/Jerusalem' }) }
const pct = v => `${Math.round((Number(v) || 0) * 100)}%`
const bandColor = b => (b === 'hot' ? '#B4453F' : b === 'warm' ? '#C08A2E' : '#6B675E')

const CSS = `
.wi{direction:rtl;color:var(--au-text);display:flex;flex-direction:column;gap:14px;min-height:0}
.wi-head{display:flex;gap:12px;align-items:flex-start;flex-wrap:wrap}
.wi-head h2{margin:0;font-size:22px;font-weight:800}
.wi-head p{margin:4px 0 0;font-size:13.5px;color:var(--au-text2);max-width:720px;line-height:1.55}
.wi-sp{flex:1}
.wi-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:38px;padding:0 14px;border-radius:10px;font:inherit;font-size:13.5px;font-weight:700;cursor:pointer;border:1px solid rgba(var(--ink),.18);background:var(--au-s1);color:var(--au-text);white-space:nowrap;min-height:0;text-decoration:none}
.wi-btn:disabled{opacity:.45;cursor:not-allowed}
.wi-btn.pri{background:var(--au-brand);border-color:transparent;color:#fff}
.wi-btn.go{background:#2F8A5F;border-color:transparent;color:#fff}
.wi-btn.sm{height:32px;padding:0 11px;font-size:12.5px}
.wi-btn.ghost{background:transparent}
.wi-pill{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 12px;border-radius:999px;font-size:12.5px;font-weight:700;border:1px solid rgba(var(--ink),.14);background:var(--au-s1);color:var(--au-text2);white-space:nowrap}
.wi-pill.ok{color:#2F8A5F;border-color:rgba(47,138,95,.4)}
.wi-pill.warn{color:var(--au-amber-text,#8A5A12);border-color:rgba(192,138,46,.45)}
.wi-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(128px,1fr));gap:8px}
.wi-kpi{border:1px solid rgba(var(--ink),.1);border-radius:12px;padding:10px 12px;background:var(--au-s1);text-align:right;cursor:pointer;font:inherit;color:inherit;min-height:0}
.wi-kpi b{display:block;font-size:21px;font-weight:800;line-height:1.1}
.wi-kpi span{font-size:12px;color:var(--au-text3)}
.wi-kpi[aria-pressed="true"]{border-color:var(--au-brand);box-shadow:0 0 0 2px rgba(var(--brand-rgb),.18)}
.wi-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.wi-search{flex:1 1 220px;min-width:0;height:38px;border-radius:10px;border:1px solid rgba(var(--ink),.16);background:var(--au-s1);color:var(--au-text);padding:0 12px;font:inherit;font-size:14px}
.wi-sel{height:38px;border-radius:10px;border:1px solid rgba(var(--ink),.16);background:var(--au-s1);color:var(--au-text);padding:0 10px;font:inherit;font-size:13.5px;max-width:220px}
.wi-chip{height:32px;padding:0 12px;border-radius:999px;border:1px solid rgba(var(--ink),.14);background:transparent;color:var(--au-text2);font:inherit;font-size:12.5px;font-weight:700;cursor:pointer;min-height:0;white-space:nowrap}
.wi-chip[aria-pressed="true"]{background:rgba(var(--brand-rgb),.12);border-color:rgba(var(--brand-rgb),.45);color:var(--au-brand-text)}
.wi-main{display:grid;grid-template-columns:minmax(300px,400px) minmax(0,1fr);gap:14px;align-items:start;min-height:0}
.wi-list{border:1px solid rgba(var(--ink),.1);border-radius:14px;background:var(--au-s1);overflow:hidden;max-height:calc(100vh - 330px);overflow-y:auto}
.wi-row{display:grid;grid-template-columns:40px minmax(0,1fr) auto;gap:10px;align-items:center;padding:10px 12px;border:0;border-top:1px solid rgba(var(--ink),.07);background:transparent;width:100%;text-align:right;cursor:pointer;font:inherit;color:inherit;min-height:0}
.wi-row:first-child{border-top:0}
.wi-row:hover{background:rgba(var(--ov),.04)}
.wi-row[aria-current="true"]{background:rgba(var(--brand-rgb),.08);box-shadow:inset -3px 0 0 var(--au-brand)}
.wi-nm{font-size:14.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wi-sub{font-size:12px;color:var(--au-text3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wi-tags{display:flex;gap:5px;flex-wrap:wrap;margin-top:4px}
.wi-tag{font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:rgba(var(--ov),.07);color:var(--au-text2);white-space:nowrap}
.wi-tag.brand{background:rgba(var(--brand-rgb),.1);color:var(--au-brand-text)}
.wi-tag.amber{background:rgba(192,138,46,.13);color:var(--au-amber-text,#8A5A12)}
.wi-tag.green{background:rgba(47,138,95,.12);color:#2F8A5F}
.wi-tag.red{background:rgba(180,69,63,.11);color:var(--au-red-text,#9A3A35)}
.wi-score{font-size:12px;font-weight:800;font-variant-numeric:tabular-nums}
.wi-det{border:1px solid rgba(var(--ink),.1);border-radius:14px;background:var(--au-s1);display:flex;flex-direction:column;min-width:0}
.wi-dh{display:flex;gap:12px;align-items:center;padding:14px 16px;border-bottom:1px solid rgba(var(--ink),.08);flex-wrap:wrap}
.wi-dh .t{font-size:18px;font-weight:800}
.wi-sec{padding:14px 16px;border-top:1px solid rgba(var(--ink),.07);display:flex;flex-direction:column;gap:8px}
.wi-sec:first-of-type{border-top:0}
.wi-sec h3{margin:0;font-size:13px;font-weight:800;color:var(--au-text2);display:flex;align-items:center;gap:6px}
.wi-kv{display:grid;grid-template-columns:120px minmax(0,1fr);gap:4px 12px;font-size:13.5px;line-height:1.5}
.wi-kv dt{color:var(--au-text3)}
.wi-kv dd{margin:0}
.wi-in{height:38px;border-radius:9px;border:1px solid rgba(var(--ink),.16);background:var(--au-bg);color:var(--au-text);padding:0 10px;font:inherit;font-size:14px;min-width:0}
.wi-ta{width:100%;min-height:96px;border-radius:10px;border:1px solid rgba(var(--ink),.16);background:var(--au-bg);color:var(--au-text);padding:10px 12px;font:inherit;font-size:14.5px;line-height:1.6;resize:vertical;box-sizing:border-box}
.wi-meter{height:8px;border-radius:5px;background:rgba(var(--ink),.08);overflow:hidden}
.wi-meter i{display:block;height:100%}
.wi-note{font-size:12.5px;color:var(--au-text3);line-height:1.5}
.wi-empty{padding:40px 16px;text-align:center;color:var(--au-text3);font-size:14px}
.wi-toast{position:fixed;bottom:calc(22px + env(safe-area-inset-bottom,0px));left:50%;transform:translateX(-50%);z-index:2600;background:#1B1D2A;color:#F3F0E8;padding:10px 16px;border-radius:10px;font-size:13.5px;max-width:92vw}
.wi-set{border:1px solid rgba(var(--brand-rgb),.25);background:rgba(var(--brand-rgb),.04);border-radius:14px;padding:14px 16px;display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px}
.wi-set label{display:flex;flex-direction:column;gap:5px;font-size:12.5px;font-weight:700;color:var(--au-text2)}
.wi-back{display:none}
.wi-pics{display:flex;gap:8px;flex-wrap:wrap}
.wi-pic{position:relative;width:76px;height:58px;border-radius:9px;overflow:hidden;background:rgba(var(--ink),.06);border:1px solid rgba(var(--ink),.1)}
.wi-pic img{width:100%;height:100%;object-fit:cover;display:block}
.wi-pic button{position:absolute;top:3px;inset-inline-start:3px;width:22px;height:22px;border-radius:999px;border:0;background:rgba(12,13,20,.7);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;min-height:0}
.wi-pass{display:flex;flex-direction:column;gap:8px;grid-column:1 / -1;border-top:1px solid rgba(var(--ink),.08);padding-top:12px}
@media (max-width:900px){
  .wi-main{grid-template-columns:minmax(0,1fr)}
  .wi.has-sel .wi-list{display:none}
  .wi:not(.has-sel) .wi-det{display:none}
  .wi-back{display:inline-flex}
  .wi-list{max-height:none}
  .wi-kpis{grid-template-columns:repeat(3,minmax(0,1fr))}.wi-kpi b{font-size:17px}
  .wi-search,.wi-in,.wi-ta,.wi-sel{font-size:16px}
  .wi-kv{grid-template-columns:96px minmax(0,1fr)}
}
@media (max-width:640px){.wi-toast{bottom:calc(74px + env(safe-area-inset-bottom,0px))}}`

const FILTERS = [['all', 'הכל'], ['new', 'לידים חדשים'], ['review', 'לבדיקה'], ['hot', 'עניין גבוה'], ['noproj', 'בלי פרויקט ודאי'], ['waiting', 'ממתינים לתשובה'], ['ignored', 'לא לידים']]

export default function WaIntelTab({ onOpenChat, onOpenLead }) {
  const [data, setData] = useState(null)
  const [err, setErr] = useState('')
  const [sel, setSel] = useState('')
  const initLead = useRef((() => { try { return new URLSearchParams(location.search).get('lead') || '' } catch { return '' } })())
  const [filter, setFilter] = useState('all')
  const [q, setQ] = useState('')
  const [proj, setProj] = useState('')
  const [busy, setBusy] = useState('')
  const [toast, setToast] = useState('')
  const [showSet, setShowSet] = useState(false)
  const say = m => { setToast(m); setTimeout(() => setToast(''), 4200) }
  const load = useCallback(async () => { try { const d = await api('wa-intel'); setData({ ...(d || {}), items: Array.isArray(d?.items) ? d.items : [], projects: Array.isArray(d?.projects) ? d.projects : [], settings: d?.settings || {}, stats: d?.stats || {} }); setErr('') } catch (e) { setErr(e.message) } }, [])
  useEffect(() => { load(); const t = setInterval(() => { if (!document.hidden) load() }, 60000); return () => clearInterval(t) }, [load])
  // ?lead=<id> (the office's notice links here) opens that lead
  useEffect(() => {
    if (!data) return
    const id = initLead.current
    if (id) { initLead.current = ''; const it = data.items.find(i => String(i.leadId) === id); if (it) setSel(it.key) }
  }, [data])

  const items = data?.items || []
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase(), digits = q.replace(/\D/g, '')
    return items.filter(it => {
      const r = it.rec || {}
      if (filter === 'ignored') { if (it.status !== 'ignored') return false } else if (it.status === 'ignored') return false
      if (filter === 'new' && !(it.leadId && Date.now() - Date.parse(it.firstAt || 0) < 7 * 864e5)) return false
      if (filter === 'review' && it.status !== 'review') return false
      if (filter === 'hot' && r.band !== 'hot') return false
      if (filter === 'noproj' && r.project?.status === 'auto') return false
      if (filter === 'waiting' && !it.waiting) return false
      if (proj && (it.lead?.projectId || r.project?.id) !== proj) return false
      if (!s) return true
      const hay = [it.lead?.name, r.name?.value, it.waName, r.summary, r.project?.name].join(' ').toLowerCase()
      return hay.includes(s) || (digits.length >= 3 && String(it.phone || '').includes(digits))
    })
  }, [items, filter, q, proj])
  const cur = items.find(i => i.key === sel) || null
  const st = data?.stats || {}

  const run = async (label, body, done) => {
    setBusy(label)
    try { const r = await api('wa-intel-action', body); await load(); if (done) say(typeof done === 'function' ? done(r) : done); return r }
    catch (e) { say(e.message) } finally { setBusy('') }
  }
  const scan = async () => { setBusy('scan'); try { const r = await api('wa-intel-scan', { max: 12 }); await load(); say(r.todo ? `נקראו ${r.done} שיחות${r.created ? ` · ${r.created} לידים חדשים` : ''}` : 'אין הודעות חדשות שלא נקראו') } catch (e) { say(e.message) } finally { setBusy('') } }

  if (err && !data) return <div className="wi"><style>{CSS}</style><div className="wi-empty">לא הצלחנו לטעון: {err} <button className="wi-btn sm" onClick={load}>ניסיון חוזר</button></div></div>
  if (!data) return <div className="wi" role="status"><style>{CSS}</style><div className="wi-empty">טוען את הלידים מהוואטסאפ…</div></div>

  const kpi = (k, n, l) => <button className="wi-kpi" aria-pressed={filter === k} onClick={() => setFilter(filter === k ? 'all' : k)}><b>{n || 0}</b><span>{l}</span></button>
  return (
    <div className={`wi${cur ? ' has-sel' : ''}`}>
      <style>{CSS}</style>
      <div className="wi-head">
        <div className="adm-intro">
          <h2>לידים מוואטסאפ</h2>
          <p>כל מי שכותב לקו של המשרד (055-981-1814) נקרא כאן: מי זה, לאיזה פרויקט פנה, השם שלו בעברית, מה הוא רוצה והצעה לתשובה. פנייה של לקוח נשמרת כליד מיד; ספקים ושיחות אישיות לא. שום הודעה לא נשלחת ללקוח בלי שתלחצו.</p>
        </div>
        <span className="wi-sp"/>
        <span className={`wi-pill ${data.ai ? 'ok' : 'warn'}`}><BIcon name={data.ai ? 'checkCircle' : 'alert'} size={14}/>{data.ai ? 'ניתוח AI פעיל' : 'חסר מפתח AI'}</span>
        <span className={`wi-pill ${data.settings.mode === 'auto' ? 'ok' : 'warn'}`}>{data.settings.mode === 'auto' ? 'לידים נוצרים אוטומטית' : data.settings.mode === 'suggest' ? 'כל ליד מחכה לאישור' : 'כבוי'}</span>
        <button className="wi-btn" onClick={scan} disabled={!!busy}><BIcon name="refresh" size={14}/>{busy === 'scan' ? 'קורא…' : 'קריאת הודעות עכשיו'}</button>
        <button className="wi-btn ghost" onClick={() => setShowSet(v => !v)} aria-expanded={showSet}><BIcon name="sliders" size={14}/>הגדרות</button>
      </div>

      {showSet && <Settings data={data} onSaved={async s => { try { await api('wa-intel-settings', { settings: s }); await load(); say('ההגדרות נשמרו') } catch (e) { say(e.message) } }}/>}

      <div className="wi-kpis">
        {kpi('new', st.week, 'לידים חדשים השבוע')}
        <button className="wi-kpi" aria-pressed="false" onClick={() => setFilter('new')}><b>{st.today || 0}</b><span>היום</span></button>
        {kpi('review', st.review, 'מחכים להחלטה')}
        {kpi('hot', st.hot, 'עניין גבוה')}
        {kpi('noproj', (st.noProject || 0) + (st.projectSuggested || 0), 'פרויקט לא ודאי')}
        {kpi('waiting', st.waiting, 'ממתינים לתשובה')}
        <button className="wi-kpi" aria-pressed="false" onClick={() => setFilter('all')}><b>{st.nameUnverified || 0}</b><span>שם לא מאומת</span></button>
      </div>

      <div className="wi-bar">
        <input className="wi-search" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="חיפוש לפי שם, טלפון או נושא…" aria-label="חיפוש"/>
        <select className="wi-sel" value={proj} onChange={e => setProj(e.target.value)} aria-label="פרויקט">
          <option value="">כל הפרויקטים</option>
          {data.projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        {FILTERS.map(([k, l]) => <button key={k} className="wi-chip" aria-pressed={filter === k} onClick={() => setFilter(k)}>{l}</button>)}
      </div>

      <div className="wi-main">
        <div className="wi-list" role="list">
          {!shown.length ? <div className="wi-empty">{items.length ? 'אין שיחות שמתאימות לסינון.' : 'עוד לא נקראו שיחות. ההודעה הבאה שתגיע לקו תופיע כאן תוך שניות.'}</div> : shown.map(it => <Row key={it.key} it={it} active={it.key === sel} onPick={() => setSel(it.key)}/>)}
        </div>
        <div className="wi-det">
          {cur ? <Detail key={cur.key + (cur.analyzedAt || '')} it={cur} projects={data.projects} busy={busy} run={run} say={say} onBack={() => setSel('')} onOpenChat={onOpenChat} onOpenLead={onOpenLead}/> : <div className="wi-empty">בחרו שיחה מהרשימה.</div>}
        </div>
      </div>
      {toast && <div className="wi-toast" role="status">{toast}</div>}
    </div>
  )
}

function Row({ it, active, onPick }) {
  const r = it.rec || {}, l = it.lead
  const name = l?.name || r.name?.value || it.waName || fmtPhone(it.phone)
  const pj = r.project || {}
  return (
    <button className="wi-row" role="listitem" aria-current={active} onClick={onPick}>
      <WaFace phone={it.phone} name={name} size={40} zoom={false}/>
      <div style={{ minWidth: 0 }}>
        <div className="wi-nm">{name}</div>
        <div className="wi-sub">{r.summary || fmtPhone(it.phone)}</div>
        <div className="wi-tags">
          {it.status === 'review' && <span className="wi-tag amber">לבדיקה</span>}
          {it.status === 'ignored' && <span className="wi-tag">לא ליד</span>}
          {l && Date.now() - Date.parse(it.firstAt || 0) < 864e5 && <span className="wi-tag green">ליד חדש</span>}
          {(l?.projectName || pj.name) && <span className={`wi-tag ${pj.status === 'suggested' && !l?.projectId ? 'amber' : 'brand'}`}>{l?.projectName || pj.name}{pj.status === 'suggested' && !l?.projectId ? '?' : ''}</span>}
          {it.waiting && <span className="wi-tag red">ממתין לתשובה</span>}
        </div>
      </div>
      <div style={{ textAlign: 'left' }}>
        <div className="wi-score" style={{ color: bandColor(r.band) }}>{r.score ?? '–'}</div>
        <div className="wi-sub">{ago(it.lastAt)}</div>
      </div>
    </button>
  )
}

function Detail({ it, projects, busy, run, say, onBack, onOpenChat, onOpenLead }) {
  const r = it.rec || {}, l = it.lead, nm = r.name || {}, pj = r.project || {}
  const [name, setName] = useState(l?.name || nm.value || '')
  const [reply, setReply] = useState(r.reply || '')
  const [pick, setPick] = useState(l?.projectId && l.projectId !== '__none' ? l.projectId : pj.id || '')
  const [pics, setPics] = useState([])            // photos from the system's gallery, sent with the reply as one album
  const [gal, setGal] = useState(false)
  const [sending, setSending] = useState(false)
  const projName = l?.projectName || (pj.status === 'auto' || pj.status === 'confirmed' ? pj.name : '') || ''
  const sync = l?.contactSync
  const phone = it.phone
  const send = async () => {
    const text = reply.trim()
    if (!text && !pics.length) return
    if (!confirm(`לשלוח ל${l?.name || fmtPhone(phone)} בוואטסאפ?${pics.length ? `\n${pics.length} תמונות` : ''}\n\n${text}`)) return
    setSending(true)
    try {
      if (pics.length) {
        // the photos go as one album, the text as the first photo's caption (the chats' own path: chat-send-files)
        const r = await sendGroupRequest(phone, pics.map(f => ({ file: f.url, fileName: f.name })), text)
        if (!r.ok) throw new Error(r.error || 'השליחה נכשלה')
      } else {
        const res = await fetch('/api/meta/chat-send', { method: 'POST', headers: H(), body: JSON.stringify({ phone, message: text }) })
        const d = await res.json().catch(() => ({}))
        if (!res.ok || d.ok === false || d.error) throw new Error(d.error || `שגיאה ${res.status}`)
      }
      say(pics.length ? `נשלחו ${pics.length} תמונות${text ? ' עם ההודעה' : ''}` : 'ההודעה נשלחה')
      setPics([])
    } catch (e) { say(`השליחה נכשלה: ${e.message}`) } finally { setSending(false) }
  }
  const photosRow = (
    <>
      {pics.length > 0 && <div className="wi-pics">{pics.map((f, i) => <div key={f.url} className="wi-pic"><img src={imageThumb(f.url, 200)} alt=""/><button onClick={() => setPics(p => p.filter((_, j) => j !== i))} aria-label="הסרת התמונה"><BIcon name="x" size={12}/></button></div>)}</div>}
      <PhotoGalleryPicker open={gal} onClose={() => setGal(false)} room={30 - pics.length} project={projName} leadName={l?.name || nm.value || ''}
        onAdd={(files, links) => { setPics(p => [...p, ...files.filter(f => !p.some(x => x.url === f.url))].slice(0, 30)); if (links) setReply(r => (r ? `${r}\n\n${links}` : links)); setGal(false) }}/>
    </>
  )
  return (
    <>
      <div className="wi-dh">
        <button className="wi-btn sm ghost wi-back" onClick={onBack} aria-label="חזרה לרשימה"><BIcon name="chevronRight" size={16}/></button>
        <WaFace phone={phone} name={l?.name || nm.value} size={48}/>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="t">{l?.name || nm.value || 'ללא שם'}</div>
          <div className="wi-sub" style={{ whiteSpace: 'normal' }}>
            <span dir="ltr">{fmtPhone(phone)}</span> · {l?.projectName || (pj.name ? `${pj.name}${pj.status === 'suggested' ? ' (לבדיקה)' : ''}` : 'בלי פרויקט')} · עניין {r.score ?? '–'}/100{l?.owner ? ` · אחראי: ${l.owner}` : ''}{l ? ` · ${STAGE[l.stage] || l.stage}` : ''}
          </div>
        </div>
        <button className="wi-btn sm" onClick={() => onOpenChat?.({ phone, name: l?.name || nm.value, leadId: l?.id })}><BIcon name="chat" size={14}/>לשיחה</button>
        {l && <button className="wi-btn sm" onClick={() => onOpenLead?.(l.id)}><BIcon name="person" size={14}/>כרטיס הליד</button>}
      </div>

      {r.aiError && <div className="wi-sec"><div className="wi-note" style={{ color: 'var(--au-red-text)' }}>הניתוח לא רץ: {r.aiError}</div></div>}

      {!l && (
        <div className="wi-sec" style={{ background: 'rgba(192,138,46,.06)' }}>
          <h3><BIcon name="question" size={15}/>{it.status === 'ignored' ? 'סומן כלא ליד' : 'עוד לא ליד — מחכה להחלטה שלכם'}</h3>
          <div className="wi-note">{KIND[r.kind] || 'לא ברור'} · ודאות {pct(r.kindConfidence)}{r.summary ? ` · ${r.summary}` : ''}</div>
          <div className="wi-bar">
            <button className="wi-btn sm pri" disabled={!!busy} onClick={() => run('make', { phone, op: 'make-lead', name: name.trim(), projectId: pick || '', projectName: projects.find(p => p.id === pick)?.name || '' }, 'נשמר כליד')}><BIcon name="personPlus" size={14}/>הוספה כליד</button>
            {it.status === 'ignored'
              ? <button className="wi-btn sm" disabled={!!busy} onClick={() => run('un', { phone, op: 'unignore' }, 'הוחזר לבדיקה')}>החזרה לבדיקה</button>
              : <button className="wi-btn sm" disabled={!!busy} onClick={() => run('ig', { phone, op: 'ignore' }, 'סומן כלא ליד. הודעות נוספות ממנו לא ייצרו ליד')}>לא ליד (ספק / אישי)</button>}
          </div>
        </div>
      )}

      <div className="wi-sec">
        <h3><BIcon name="person" size={15}/>השם</h3>
        <dl className="wi-kv">
          <dt>בעברית</dt><dd>{nm.value || '—'} {nm.status === 'auto' || nm.status === 'verified' || l?.nameConfirmed ? <span className="wi-tag green">מאומת</span> : nm.value ? <span className="wi-tag amber">הצעה · {pct(nm.confidence)}</span> : null}</dd>
          <dt>כפי שהגיע</dt><dd dir="auto">{l?.originalName || nm.original || it.waName || '—'}</dd>
          {nm.why && <><dt>מאיפה</dt><dd>{nm.why}</dd></>}
          {l && <><dt>בוואטסאפ של המשרד</dt><dd>{sync ? (sync.ok ? <span style={{ color: '#2F8A5F' }}>נשמר: {sync.saved || sync.name} ✓ · {ago(sync.at)}</span> : <span style={{ color: 'var(--au-red-text)' }}>לא נשמר: {sync.error}</span>) : 'עוד לא נשמר'}</dd></>}
        </dl>
        <div className="wi-bar">
          <input className="wi-in" style={{ flex: '1 1 200px' }} value={name} onChange={e => setName(e.target.value)} placeholder="שם מלא בעברית" aria-label="שם"/>
          {l && <button className="wi-btn sm pri" disabled={!!busy || !name.trim()} onClick={() => run('name', { phone, op: 'set-name', name: name.trim(), sync: true }, res => res.contactSync?.ok ? 'השם נשמר במערכת ובוואטסאפ של המשרד' : `השם נשמר במערכת. בוואטסאפ: ${res.contactSync?.error || 'לא נשמר'}`)}>שמירה במערכת ובוואטסאפ</button>}
          {l && sync && !sync.ok && <button className="wi-btn sm" disabled={!!busy} onClick={() => run('sync', { phone, op: 'sync-contact' }, res => (res.contactSync?.ok ? 'נשמר בוואטסאפ' : `לא נשמר: ${res.contactSync?.error}`))}>ניסיון חוזר בוואטסאפ</button>}
        </div>
        {l && sync && !sync.ok && <div className="wi-note">אם השם לא נשמר: בטלפון של המשרד, וואטסאפ ← הגדרות ← פרטיות ← אנשי קשר — סנכרון אנשי הקשר צריך להיות פעיל.</div>}
      </div>

      <div className="wi-sec">
        <h3><BIcon name="building" size={15}/>הפרויקט</h3>
        {pj.name || pj.propertyTitle ? (
          <div className="wi-note" style={{ color: 'var(--au-text)' }}>
            {pj.status === 'auto' || pj.status === 'confirmed' ? 'זוהה' : 'הצעה'}: <b>{pj.name || pj.propertyTitle}</b> · ודאות {pct(pj.confidence)}{pj.why ? ` · ${pj.why}` : ''}
          </div>
        ) : <div className="wi-note">לא זוהה פרויקט ודאי.</div>}
        {pj.alternatives?.length > 0 && <div className="wi-note">אפשרויות נוספות: {pj.alternatives.map(a => `${a.name} (${pct(a.confidence)})`).join(' · ')}</div>}
        {pj.question && <div className="wi-note">שאלה לבירור: <b style={{ color: 'var(--au-text)' }}>{pj.question}</b></div>}
        {l?.interests?.length > 0 && <div className="wi-note">מתעניין גם ב: {l.interests.map(i => i.name).join(' · ')}</div>}
        {l && (
          <div className="wi-bar">
            <select className="wi-sel" value={pick} onChange={e => setPick(e.target.value)} aria-label="שיוך לפרויקט">
              <option value="">בלי פרויקט</option>
              {projects.map(p => <option key={p.id} value={p.id}>{p.name}{p.id === pj.id ? ' (הצעת ה-AI)' : ''}</option>)}
            </select>
            <button className="wi-btn sm pri" disabled={!!busy} onClick={() => run('proj', { phone, op: 'set-project', projectId: pick }, 'הפרויקט עודכן')}>{pick && pick === pj.id && pj.status === 'suggested' ? 'אישור ההצעה' : 'שמירת השיוך'}</button>
          </div>
        )}
      </div>

      <div className="wi-sec">
        <h3><BIcon name="target" size={15}/>מה הם רוצים</h3>
        <div style={{ fontSize: 14.5, lineHeight: 1.6 }}>{r.summary || '—'}</div>
        <div className="wi-tags">{(r.intents || []).map(i => <span key={i} className="wi-tag brand">{INTENT[i] || i}</span>)}{(r.topics || []).map(t => <span key={t} className="wi-tag">{t}</span>)}</div>
        <dl className="wi-kv">
          {r.wants && <><dt>ביקשו</dt><dd>{r.wants}</dd></>}
          {r.open?.length > 0 && <><dt>עוד לא נענה</dt><dd>{r.open.join(' · ')}</dd></>}
          {r.sent?.length > 0 && <><dt>כבר נשלח להם</dt><dd>{r.sent.join(' · ')}</dd></>}
          {r.budget && <><dt>תקציב שמסרו</dt><dd>{r.budget}</dd></>}
          {r.next && <><dt>הצעד הבא</dt><dd><b>{r.next}</b></dd></>}
          <dt>סוג הפנייה</dt><dd>{KIND[r.kind] || '—'} · ודאות {pct(r.kindConfidence)}</dd>
        </dl>
      </div>

      <div className="wi-sec">
        <h3><BIcon name="trend" size={15}/>רמת עניין · {r.score ?? 0}/100 · {r.label || ''}</h3>
        <div className="wi-meter"><i style={{ width: `${r.score || 0}%`, background: bandColor(r.band) }}/></div>
        {r.reasons?.length > 0 && <ul style={{ margin: 0, paddingInlineStart: 18, fontSize: 13, color: 'var(--au-text2)', lineHeight: 1.6 }}>{r.reasons.map(x => <li key={x}>{x}</li>)}</ul>}
        <div className="wi-note">הציון הוא המלצה לפי מה שנכתב בשיחה בלבד, לא תחליף לשיקול הדעת שלכם.</div>
      </div>

      <div className="wi-sec">
        <h3><BIcon name="send" size={15}/>{r.reply ? 'הצעת תשובה' : 'הודעה ותמונות'}</h3>
          <textarea className="wi-ta" value={reply} onChange={e => setReply(e.target.value)} aria-label="טיוטת תשובה" placeholder={r.reply ? '' : 'אפשר לכתוב כאן הודעה, או לשלוח רק תמונות'}/>
          {photosRow}
          <div className="wi-bar">
            <button className="wi-btn sm go" onClick={send} disabled={sending || (!reply.trim() && !pics.length)}><BIcon name="send" size={14}/>{sending ? 'שולח…' : pics.length ? `שליחה בוואטסאפ · ${pics.length} תמונות` : 'שליחה בוואטסאפ'}</button>
            <button className="wi-btn sm" onClick={() => setGal(true)}><BIcon name="image" size={14}/>תמונות מהמערכת{projName ? ` · ${projName}` : ''}</button>
            <button className="wi-btn sm" onClick={() => { navigator.clipboard?.writeText(reply).then(() => say('הועתק'), () => say('ההעתקה נכשלה')) }}><BIcon name="copy" size={14}/>העתקה</button>
            <button className="wi-btn sm" disabled={!!busy} onClick={() => run('re', { phone, op: 'reanalyze' }, 'נקרא מחדש')}><BIcon name="refresh" size={14}/>{busy === 're' ? 'קורא…' : 'ניתוח וניסוח מחדש'}</button>
          </div>
      </div>
      <div className="wi-sec"><div className="wi-note">נקרא {ago(it.analyzedAt)} · הודעה אחרונה {ago(it.lastAt)} · פנייה ראשונה {it.firstAt ? new Date(it.firstAt).toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}</div></div>
    </>
  )
}

function Settings({ data, onSaved }) {
  const [s, setS] = useState(data.settings)
  const set = (k, v) => setS(x => ({ ...x, [k]: v }))
  return (
    <div className="wi-set">
      <label>מה קורה כשלקוח חדש כותב
        <select className="wi-sel" style={{ maxWidth: 'none' }} value={s.mode} onChange={e => set('mode', e.target.value)}>
          <option value="auto">נוצר ליד מיד (מומלץ)</option>
          <option value="suggest">מחכה לאישור שלכם</option>
          <option value="off">כבוי</option>
        </select>
      </label>
      <label>שיוך אוטומטי לפרויקט מוודאות של
        <select className="wi-sel" style={{ maxWidth: 'none' }} value={s.autoProject} onChange={e => set('autoProject', +e.target.value)}>
          {[0.8, 0.85, 0.9, 0.95].map(v => <option key={v} value={v}>{Math.round(v * 100)}%</option>)}
        </select>
      </label>
      <label>אחראי על לידים בלי פרויקט
        <input className="wi-in" value={s.defaultOwner || ''} onChange={e => set('defaultOwner', e.target.value)} placeholder="שם איש הצוות"/>
      </label>
      <label style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><input type="checkbox" checked={s.notify} onChange={e => set('notify', e.target.checked)}/>הודעה לקו המשרד על כל ליד חדש</label>
      <label style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><input type="checkbox" checked={s.syncContact} onChange={e => set('syncContact', e.target.checked)}/>לשמור את השם בעברית גם באנשי הקשר של הוואטסאפ</label>
      <label style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><input type="checkbox" checked={s.projectInName !== false} onChange={e => set('projectInName', e.target.checked)}/>להוסיף את הפרויקט לשם הליד ("לידור · זרובבל 15") — רק כשהפרויקט ודאי</label>
      <BookNamesPass/>
      <ProjectNamesPass/>
      <div style={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', gap: 6 }}>
        <b style={{ fontSize: 12.5, color: 'var(--au-text2)' }}>אחראי לכל פרויקט (לא חובה)</b>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(220px,1fr))', gap: 8 }}>
          {data.projects.map(p => <label key={p.id} style={{ fontWeight: 600 }}>{p.name}<input className="wi-in" value={s.owners?.[p.id] || ''} onChange={e => set('owners', { ...(s.owners || {}), [p.id]: e.target.value })} placeholder="שם איש הצוות"/></label>)}
        </div>
      </div>
      <div style={{ gridColumn: '1 / -1' }}><button className="wi-btn pri" onClick={() => onSaved(s)}>שמירת ההגדרות</button></div>
    </div>
  )
}

// "הפרויקט בשם של כל הליד": a preview first (how many, examples), then the change — the CRM at once, the WhatsApp contacts a few a minute
function ProjectNamesPass() {
  const [st, setSt] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const run = async dry => {
    setBusy(true); setErr('')
    try { const r = await api('wa-intel-action', { op: 'project-names', dry }); setSt({ ...r, dry }) } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  return (
    <div className="wi-pass">
      <b style={{ fontSize: 13.5 }}>הפרויקט בשם של כל הלידים הקיימים</b>
      <span className="wi-note">ליד שהפרויקט שלו ידוע (שויך ביד, לפי הקמפיין או בוודאות מהשיחה) יקבל את שם הפרויקט אחרי השם. שם שכבר כולל פרויקט, שם באנגלית או ליד בלי פרויקט — לא משתנים. השמות יתעדכנו גם בוואטסאפ של המשרד, כמה בכל דקה.</span>
      {!st && <div><button className="wi-btn sm" disabled={busy} onClick={() => run(true)}>{busy ? 'בודק…' : 'בדיקה: כמה לידים ישתנו?'}</button></div>}
      {st?.dry && (
        <>
          <span className="wi-note" style={{ color: 'var(--au-text)' }}>{st.change ? `${st.change} לידים יקבלו את שם הפרויקט (מתוך ${st.withProject} עם פרויקט ידוע).` : 'כל הלידים עם פרויקט ידוע כבר כוללים אותו בשם.'}</span>
          {st.samples?.length > 0 && <ul style={{ margin: 0, paddingInlineStart: 18, fontSize: 13, lineHeight: 1.7 }}>{st.samples.map(x => <li key={x.from}>{x.from} ← <b>{x.to}</b></li>)}</ul>}
          {st.change > 0 && <div className="wi-bar"><button className="wi-btn sm pri" disabled={busy} onClick={() => run(false)}>{busy ? 'מעדכן…' : `עדכון ${st.change} השמות`}</button><button className="wi-btn sm ghost" onClick={() => setSt(null)}>ביטול</button></div>}
        </>
      )}
      {st && !st.dry && <span className="wi-note" style={{ color: '#2F8A5F' }}>עודכנו {st.renamed} שמות. בוואטסאפ: {st.synced} נשמרו עכשיו{st.queued ? `, ${st.queued} יישמרו בדקות הקרובות` : ''}.</span>}
      {err && <span className="wi-note" style={{ color: 'var(--au-red-text)' }}>{err}</span>}
    </div>
  )
}

// "השמות כפי שנשמרו בטלפון המשרד": a lead saved under a first name / in English / misspelled gets the full Hebrew name the office
// phone holds for the same number (only the same person — same first name). Preview first.
function BookNamesPass() {
  const [st, setSt] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const run = async dry => {
    setBusy(true); setErr('')
    try { const r = await api('wa-intel-action', { op: 'book-names', dry }); setSt({ ...r, dry }) } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  return (
    <div className="wi-pass">
      <b style={{ fontSize: 13.5 }}>השמות כפי שנשמרו בטלפון המשרד</b>
      <span className="wi-note">ליד שנשמר בשם פרטי בלבד, באנגלית או עם שם משפחה שגוי, יקבל את השם המלא בעברית שבאנשי הקשר בטלפון המשרד, רק כשמדובר באותו אדם (אותו שם פרטי). שם שאישרתם ביד לא משתנה. הפרויקט יתווסף לשם רק כשהוא ידוע.</span>
      {!st && <div><button className="wi-btn sm" disabled={busy} onClick={() => run(true)}>{busy ? 'בודק…' : 'בדיקה: כמה שמות יתוקנו?'}</button></div>}
      {st?.dry && (
        <>
          <span className="wi-note" style={{ color: 'var(--au-text)' }}>{st.change ? `${st.change} שמות יתוקנו לפי טלפון המשרד${st.withProject ? ` (${st.withProject} מהם עם הפרויקט)` : ''}.` : 'כל השמות כבר תואמים את טלפון המשרד.'}</span>
          {st.samples?.length > 0 && <ul style={{ margin: 0, paddingInlineStart: 18, fontSize: 13, lineHeight: 1.7 }}>{st.samples.map(x => <li key={x.from + x.to}>{x.from || '(בלי שם)'} ← <b>{x.to}</b></li>)}</ul>}
          {st.change > 0 && <div className="wi-bar"><button className="wi-btn sm pri" disabled={busy} onClick={() => run(false)}>{busy ? 'מעדכן…' : `תיקון ${st.change} השמות`}</button><button className="wi-btn sm ghost" onClick={() => setSt(null)}>ביטול</button></div>}
        </>
      )}
      {st && !st.dry && <span className="wi-note" style={{ color: '#2F8A5F' }}>תוקנו {st.renamed} שמות.</span>}
      {err && <span className="wi-note" style={{ color: 'var(--au-red-text)' }}>{err}</span>}
    </div>
  )
}
