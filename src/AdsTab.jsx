// Afik Hanahal Marketplace AI — "מודעות ופרסום" (/admin-panel/ads): every ad of every property on every channel, its refresh cycle,
// the next version ready for approval, and what each ad brings (clicks on our tracking link · leads in the CRM · Meta's reach) —
// each its own number, never added together. Rules: lib/ads.js · server: lib/ads-server.js (/api/meta/ads-*).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { adminToken } from './adminAuth.js'
import { BIcon } from './brandIcons.jsx'
import { FILTERS, STATUS, REFRESH_DAYS, AD_CHANNELS, nextRefreshAt } from '../lib/ads.js'
import { downloadZip, safeName } from './lib/mediaDownload.js'

const H = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` })
async function api(action, body) {
  const r = await fetch(`/api/meta/${action}`, body ? { method: 'POST', headers: H(), body: JSON.stringify(body) } : { headers: H() })
  const d = await r.json().catch(() => ({}))
  if (!r.ok && !d.code) throw new Error(d.error || `שגיאה ${r.status}`)
  return d
}
const fmt = n => (n == null ? '—' : Number(n).toLocaleString('he-IL'))
const when = t => { try { return new Date(t).toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) } catch { return '' } }
const day = t => { try { return new Date(t).toLocaleDateString('he-IL', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'numeric' }) } catch { return '' } }
const ago = d => (d <= 0 ? 'היום' : d === 1 ? 'אתמול' : `לפני ${d} ימים`)
const thumb = u => (u ? `https://wsrv.nl/?url=${encodeURIComponent(u)}&w=160&h=120&fit=cover&output=webp` : '')
const cycleHe = d => (d ? `כל ${d} ימים` : 'ידני')

const CSS = `
.ads{display:flex;flex-direction:column;gap:16px;color:var(--au-text);font-size:14px}
.ads-head{display:flex;align-items:flex-start;gap:12px;flex-wrap:wrap}
.ads-head h2{margin:0;font-size:21px;font-weight:700}.ads-head p{margin:4px 0 0;color:var(--au-text2);font-size:13.5px;line-height:1.55;max-width:760px}
.ads-head .sp{flex:1}
.ads-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:38px;padding:0 14px;border-radius:10px;border:1px solid var(--au-line,rgba(46,40,32,.12));background:var(--au-card,#fff);color:var(--au-text);font:inherit;font-size:13.5px;font-weight:600;cursor:pointer;text-decoration:none;white-space:nowrap}
.ads-btn:hover{background:rgba(var(--ov,46,40,32),.04)}.ads-btn:disabled{opacity:.5;cursor:default}
.ads-btn.pri{background:var(--au-brand,#2F3A8F);border-color:var(--au-brand,#2F3A8F);color:#fff}.ads-btn.pri:hover{filter:brightness(1.06)}
.ads-btn.warn{border-color:rgba(192,138,46,.45);color:var(--au-amber-text,#8A5A12);background:rgba(192,138,46,.08)}
.ads-btn.red{color:var(--au-red-text,#9E3A33)}.ads-btn.sm{min-height:32px;padding:0 10px;font-size:12.5px}
.ads-paused{display:flex;align-items:center;gap:10px;padding:12px 14px;border-radius:12px;background:rgba(192,138,46,.1);border:1px solid rgba(192,138,46,.35);color:var(--au-amber-text,#8A5A12);font-weight:600}
.ads-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
.ads-kpi{border:1px solid var(--au-line,rgba(46,40,32,.1));border-radius:14px;background:var(--au-card,#fff);padding:12px 14px}
.ads-kpi span{display:block;font-size:12.5px;color:var(--au-text2)}.ads-kpi b{display:block;font-size:24px;font-weight:700;margin-top:4px}.ads-kpi i{display:block;font-style:normal;font-size:11.5px;color:var(--au-text3,var(--au-text2));margin-top:2px}
.ads-card{border:1px solid var(--au-line,rgba(46,40,32,.1));border-radius:14px;background:var(--au-card,#fff)}
.ads-card-h{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid var(--au-line,rgba(46,40,32,.08));font-weight:700}
.ads-rec{display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid var(--au-line,rgba(46,40,32,.06));font-size:13.5px;line-height:1.55}
.ads-rec:last-child{border-bottom:0}.ads-rec p{flex:1;margin:0}
.ads-dot{width:8px;height:8px;border-radius:50%;flex:none}.ads-dot.high{background:#B4453F}.ads-dot.mid{background:#C08A2E}.ads-dot.low{background:#3D6E99}
.ads-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.ads-chip{min-height:32px;padding:0 12px;border-radius:999px;border:1px solid var(--au-line,rgba(46,40,32,.12));background:var(--au-card,#fff);color:var(--au-text);font:inherit;font-size:13px;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.ads-chip.on{background:var(--au-brand,#2F3A8F);border-color:var(--au-brand,#2F3A8F);color:#fff}.ads-chip small{opacity:.75}
.ads-search{min-height:36px;border:1px solid var(--au-line,rgba(46,40,32,.12));border-radius:10px;padding:0 12px;font:inherit;font-size:14px;background:var(--au-card,#fff);color:var(--au-text);min-width:180px}
.ads-sel{min-height:36px;border:1px solid var(--au-line,rgba(46,40,32,.12));border-radius:10px;padding:0 10px;font:inherit;font-size:13.5px;background:var(--au-card,#fff);color:var(--au-text)}
.ads-tbl{width:100%;border-collapse:collapse}
.ads-tbl th{font-size:12px;font-weight:600;color:var(--au-text2);text-align:start;padding:10px 10px;border-bottom:1px solid var(--au-line,rgba(46,40,32,.1));white-space:nowrap}
.ads-tbl td{padding:10px;border-bottom:1px solid var(--au-line,rgba(46,40,32,.06));vertical-align:middle}
.ads-tbl tr.row{cursor:pointer}.ads-tbl tr.row:hover td{background:rgba(var(--ov,46,40,32),.025)}.ads-tbl tr.sel td{background:rgba(var(--brand-rgb,47,58,143),.06)}
.ads-prop{display:flex;align-items:center;gap:10px;min-width:0}.ads-prop img,.ads-noimg{width:52px;height:40px;border-radius:8px;object-fit:cover;background:rgba(var(--ov,46,40,32),.06);flex:none;display:block}
.ads-prop b{display:block;font-size:13.5px;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ads-prop span{font-size:12px;color:var(--au-text2)}
.ads-pill{font-size:12px;font-weight:700;padding:3px 10px;border-radius:999px;white-space:nowrap;display:inline-block}
.ads-pill.green{background:rgba(47,138,95,.12);color:var(--au-green-text,#2A7A52)}.ads-pill.amber{background:rgba(192,138,46,.14);color:var(--au-amber-text,#8A5A12)}
.ads-pill.red{background:rgba(180,69,63,.12);color:var(--au-red-text,#9E3A33)}.ads-pill.mute{background:rgba(var(--ov,46,40,32),.06);color:var(--au-text2)}
.ads-num{font-variant-numeric:tabular-nums;white-space:nowrap}.ads-muted{color:var(--au-text2);font-size:12.5px}
.ads-cb{width:18px;height:18px;accent-color:var(--au-brand,#2F3A8F)}
.ads-bulk{position:sticky;bottom:12px;z-index:5;display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 12px;border-radius:14px;background:var(--au-card,#fff);border:1px solid var(--au-line,rgba(46,40,32,.14));box-shadow:0 8px 28px rgba(0,0,0,.12)}
.ads-empty{padding:40px 16px;text-align:center;color:var(--au-text2);line-height:1.7}
.ads-cards{display:none}
.ads-mcard{padding:12px 14px;border-bottom:1px solid var(--au-line,rgba(46,40,32,.08));display:flex;flex-direction:column;gap:8px}
.ads-mrow{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12.5px;color:var(--au-text2)}
@media (max-width:820px){.ads-tblwrap{display:none}.ads-cards{display:block}.ads-search{flex:1;min-width:0}.ads-kpi b{font-size:20px}}
/* drawer */
.ads-ov{position:fixed;inset:0;z-index:1200;background:rgba(10,10,20,.38);display:flex;justify-content:flex-start}
.ads-dr{width:min(620px,100vw);height:100%;background:var(--au-bg,#F6F4EF);color:var(--au-text,#1F1E2B);font-size:14px;display:flex;flex-direction:column;box-shadow:0 0 40px rgba(0,0,0,.2)}
.ads-dr-h{display:flex;align-items:center;gap:10px;padding:14px 16px;background:var(--au-card,#fff);border-bottom:1px solid var(--au-line,rgba(46,40,32,.1))}
.ads-dr-h b{font-size:16px;display:block}.ads-dr-h span{font-size:12.5px;color:var(--au-text2)}
.ads-x{width:36px;height:36px;border-radius:10px;border:0;background:transparent;color:var(--au-text);cursor:pointer;display:grid;place-items:center;flex:none}
.ads-dr-b{flex:1;overflow:auto;padding:14px 16px;display:flex;flex-direction:column;gap:14px}
.ads-sec{background:var(--au-card,#fff);border:1px solid var(--au-line,rgba(46,40,32,.1));border-radius:14px;padding:14px}
.ads-sec h4{margin:0 0 10px;font-size:14px}
.ads-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.ads-stat{background:rgba(var(--ov,46,40,32),.035);border-radius:10px;padding:8px 10px}.ads-stat span{font-size:11.5px;color:var(--au-text2);display:block}.ads-stat b{font-size:18px}
.ads-text{white-space:pre-wrap;font-size:13.5px;line-height:1.6;background:rgba(var(--ov,46,40,32),.035);border-radius:10px;padding:10px 12px;max-height:260px;overflow:auto;unicode-bidi:plaintext}
.ads-photos{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px}.ads-photos img{width:84px;height:64px;border-radius:8px;object-fit:cover;flex:none}
.ads-photos img:first-child{outline:2px solid var(--au-brand,#2F3A8F);outline-offset:1px}
.ads-check{font-size:13px;line-height:1.55;padding:8px 10px;border-radius:10px;margin-top:8px}.ads-check.stop{background:rgba(180,69,63,.1);color:var(--au-red-text,#9E3A33)}.ads-check.approve{background:rgba(192,138,46,.12);color:var(--au-amber-text,#8A5A12)}.ads-check.ok{background:rgba(47,138,95,.1);color:var(--au-green-text,#2A7A52)}
.ads-row2{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.ads-ver{display:grid;grid-template-columns:auto 1fr auto;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--au-line,rgba(46,40,32,.06));font-size:13px}.ads-ver:last-child{border-bottom:0}
.ads-input{min-height:38px;border:1px solid var(--au-line,rgba(46,40,32,.14));border-radius:10px;padding:0 10px;font:inherit;font-size:14px;background:var(--au-card,#fff);color:var(--au-text);flex:1;min-width:0}
.ads-sw{display:flex;align-items:center;gap:10px;font-size:13.5px;margin-top:10px}
.ads-msg{font-size:13px;padding:8px 12px;border-radius:10px;background:rgba(var(--brand-rgb,47,58,143),.08);color:var(--au-brand-text,#2A3383)}
.ads-msg.err{background:rgba(180,69,63,.1);color:var(--au-red-text,#9E3A33)}
@media (max-width:640px){.ads-dr{width:100vw}.ads-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.ads-btn{min-height:42px}.ads-input,.ads-search,.ads-sel{font-size:16px}}
`

function Pill({ ad }) {
  const s = STATUS[ad.status] || STATUS.live
  return <span className={`ads-pill ${s.tone}`}>{ad.status === 'stop' && ad.stopWhy ? `לעצור: ${ad.stopWhy.replace(/^הנכס /, '')}` : s.he}</span>
}

export default function AdsTab({ propertyId = '', onOpenMarketing }) {
  const [data, setData] = useState(null), [err, setErr] = useState('')
  const [filter, setFilter] = useState('all'), [chan, setChan] = useState(''), [q, setQ] = useState('')
  const [sel, setSel] = useState(() => new Set()), [open, setOpen] = useState(null), [busy, setBusy] = useState(''), [note, setNote] = useState(null)
  const load = useCallback(async () => {
    try { const d = await api(`ads-list${propertyId ? `?id=${propertyId}` : ''}`); setData({ ...(d || {}), ads: Array.isArray(d?.ads) ? d.ads : [], settings: d?.settings || {}, totals: d?.totals || {}, channels: d?.channels || {}, recommendations: Array.isArray(d?.recommendations) ? d.recommendations : [] }); setErr('') } catch (e) { setErr(e.message) }
  }, [propertyId])
  useEffect(() => { load() }, [load])
  const flash = (text, bad = false) => { setNote({ text, bad }); clearTimeout(flash.t); flash.t = setTimeout(() => setNote(null), 6000) }
  const rows = useMemo(() => {
    if (!data) return []
    const f = FILTERS[filter] || FILTERS.all, s = q.trim()
    return data.ads.filter(a => f.test({ ad: a, m: a.m, property: a.property })).filter(a => !chan || a.platform === chan)
      .filter(a => !s || `${a.title} ${a.property?.title || ''} ${a.property?.city || ''}`.includes(s))
      .sort((a, b) => (b.status === 'due') - (a.status === 'due') || (b.status === 'stop') - (a.status === 'stop') || String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')))
  }, [data, filter, chan, q])
  const counts = useMemo(() => Object.fromEntries(Object.entries(FILTERS).map(([k, f]) => [k, (data?.ads || []).filter(a => f.test({ ad: a, m: a.m, property: a.property })).length])), [data])
  const openAd = data && open ? data.ads.find(a => a.key === open) : null
  const replace = ad => setData(d => (d ? { ...d, ads: d.ads.map(a => (a.key === ad.key ? { ...a, ...ad } : a)) } : d))

  const act = async (key, op, extra = {}) => {
    setBusy(`${key}:${op}`)
    try {
      const r = await api(op === 'remove' ? 'ads-remove' : 'ads-action', { key, op, ...extra })
      if (!r.ok) { flash(r.error || 'הפעולה לא הצליחה', true); return r }
      if (op === 'publish') flash('הגרסה החדשה פורסמה ונקלטה במודעה')
      else if (op === 'mark') flash('נרשם: המודעה פורסמה מחדש')
      else if (op === 'remove') flash((r.done || []).join(' ') || 'המודעה הוסרה')
      await load()
      return r
    } catch (e) { flash(e.message, true); return { ok: false } } finally { setBusy('') }
  }
  const bulk = async (op, patch = {}) => {
    const keys = [...sel]
    if (!keys.length) return
    if (op === 'remove' && !window.confirm(`להסיר ${keys.length} מודעות? פוסט בעמוד הפייסבוק יימחק מפייסבוק; בשאר הערוצים צריך להוריד גם שם.`)) return
    setBusy('bulk')
    try {
      const r = await api(op === 'remove' ? 'ads-remove' : 'ads-action', { keys, op, patch })
      const bad = (r.results || []).filter(x => !x.ok)
      flash(bad.length ? `${keys.length - bad.length} מתוך ${keys.length} הצליחו. ${bad[0].error}` : `בוצע ב-${keys.length} מודעות`, !!bad.length)
      setSel(new Set()); await load()
    } catch (e) { flash(e.message, true) } finally { setBusy('') }
  }
  const setPaused = async paused => {
    setBusy('pause')
    try { const r = await api('ads-settings', { settings: { paused } }); setData(d => ({ ...d, settings: r.settings })); flash(paused ? 'כל פעולות הסוכן הושהו' : 'הסוכן חזר לפעול') } catch (e) { flash(e.message, true) } finally { setBusy('') }
  }
  const setDefault = async v => { try { const r = await api('ads-settings', { settings: { defaultRefresh: Number(v) } }); setData(d => ({ ...d, settings: r.settings })) } catch (e) { flash(e.message, true) } }
  const toggle = key => setSel(s => { const n = new Set(s); n.has(key) ? n.delete(key) : n.add(key); return n })

  if (err && !data) return <div className="ads"><style>{CSS}</style><div className="ads-card ads-empty">{err}<br/><button className="ads-btn" onClick={load} style={{ marginTop: 10 }}>ניסיון חוזר</button></div></div>
  if (!data) return <div className="ads"><style>{CSS}</style><div className="ads-card ads-empty">טוען את המודעות…</div></div>
  const t = data.totals, st = data.settings
  return (
    <div className="ads" dir="rtl">
      <style>{CSS}</style>
      {!propertyId && <div className="ads-head">
        <div className="adm-intro"><h2>מודעות ופרסום</h2><p>כל המודעות של כל הנכסים, בכל הערוצים: מתי עלו, מתי לרענן, והכי חשוב — מה הן מביאות. הקלקות נספרות בקישור המעקב של כל מודעה, פניות לפי הלידים במערכת, וחשיפה מהנתונים של Meta (עמוד הפייסבוק ואינסטגרם).</p></div>
        <span className="sp"/>
        <label className="ads-muted" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>רענון למודעה חדשה
          <select className="ads-sel" value={st.defaultRefresh} onChange={e => setDefault(e.target.value)}>{REFRESH_DAYS.map(d => <option key={d} value={d}>{cycleHe(d)}</option>)}</select></label>
        <button className={`ads-btn ${st.paused ? 'pri' : 'warn'}`} disabled={busy === 'pause'} onClick={() => setPaused(!st.paused)}><BIcon name={st.paused ? 'play' : 'pause'} size={15}/>{st.paused ? 'החזרת הסוכן לפעולה' : 'השהיית כל פעולות הסוכן'}</button>
      </div>}
      {st.paused && <div className="ads-paused"><BIcon name="pause" size={16}/>הסוכן מושהה: אין רענון, אין פרסום ואין הודעות, עד שמחזירים אותו לפעולה.</div>}
      {note && <div className={`ads-msg${note.bad ? ' err' : ''}`} role="status">{note.text}</div>}

      {!propertyId && <GuardCard/>}

      <div className="ads-kpis">
        <div className="ads-kpi"><span>מודעות פעילות</span><b>{fmt(t.live)}</b><i>{t.due ? `${t.due} ממתינות לרענון` : 'אין מודעות שממתינות'}</i></div>
        <div className="ads-kpi"><span>הקלקות על הקישור · 30 יום</span><b>{fmt(t.clicks30)}</b><i>מקישורי המעקב שלנו</i></div>
        <div className="ads-kpi"><span>פניות מהמודעות</span><b>{fmt(t.leads)}</b><i>לידים שנכנסו מקישור של מודעה</i></div>
        <div className="ads-kpi"><span>פניות מתוך הקלקות</span><b>{t.conv == null ? '—' : `${t.conv}%`}</b><i>רק מודעות עם קישור מעקב</i></div>
        <div className="ads-kpi"><span>נחשפו (Meta)</span><b>{t.reachAds ? fmt(t.reach) : '—'}</b><i>{t.reachAds ? `${t.reachAds} פוסטים בעמוד ובאינסטגרם` : 'עוד אין נתוני חשיפה'}</i></div>
        {!!t.stop && <div className="ads-kpi"><span>לעצור</span><b style={{ color: 'var(--au-red-text,#9E3A33)' }}>{t.stop}</b><i>נכס שנמכר או הוסתר</i></div>}
      </div>

      {!!data.recommendations.length && (
        <div className="ads-card">
          <div className="ads-card-h"><BIcon name="idea" size={16}/>מה הסוכן ממליץ<span className="ads-muted" style={{ fontWeight: 400 }}>· לפי הנתונים בלבד</span></div>
          {data.recommendations.slice(0, 8).map((r, i) => (
            <div className="ads-rec" key={i}><span className={`ads-dot ${r.level}`}/><p>{r.he}</p>
              <button className="ads-btn sm" onClick={() => setOpen(r.key)}>{r.op === 'remove' ? 'להסרה' : r.op === 'prepare' ? 'הכנת גרסה' : 'פתיחה'}</button></div>
          ))}
        </div>
      )}

      <div className="ads-bar">
        {Object.entries(FILTERS).map(([k, f]) => (counts[k] || k === 'all') ? <button key={k} className={`ads-chip${filter === k ? ' on' : ''}`} onClick={() => setFilter(k)}>{f.he}<small>{counts[k]}</small></button> : null)}
        <span style={{ flex: 1 }}/>
        <select className="ads-sel" value={chan} onChange={e => setChan(e.target.value)} aria-label="ערוץ"><option value="">כל הערוצים</option>{Object.entries(data.channels).map(([k, c]) => <option key={k} value={k}>{c.short}</option>)}</select>
        {!propertyId && <input className="ads-search" placeholder="חיפוש נכס…" value={q} onChange={e => setQ(e.target.value)} aria-label="חיפוש נכס"/>}
      </div>

      <div className="ads-card">
        {!rows.length ? <div className="ads-empty">{data.ads.length ? 'אין מודעות בסינון הזה.' : <>עוד אין מודעות במעקב.<br/>כל פרסום ממרכז השיווק (פרסום ושיווק בכרטיס הנכס) או מסוכן הפרסום נכנס לכאן לבד, כולל סימון "פורסם" ב-Marketplace וביד2.</>}</div> : <>
          <div className="ads-tblwrap">
            <table className="ads-tbl">
              <thead><tr><th style={{ width: 34 }}><input type="checkbox" className="ads-cb" aria-label="בחירת הכל" checked={rows.length > 0 && rows.every(r => sel.has(r.key))} onChange={e => setSel(e.target.checked ? new Set(rows.map(r => r.key)) : new Set())}/></th>
                <th>נכס</th><th>ערוץ</th><th>סטטוס</th><th>עלתה</th><th>רענון</th><th title="הקלקות על קישור המעקב ב-30 הימים האחרונים">הקלקות</th><th title="לידים שנכנסו מהקישור של המודעה">פניות</th><th title="מהנתונים של Meta">חשיפה</th><th/></tr></thead>
              <tbody>{rows.map(a => (
                <tr key={a.key} className={`row${sel.has(a.key) ? ' sel' : ''}`} onClick={() => setOpen(a.key)}>
                  <td onClick={e => e.stopPropagation()}><input type="checkbox" className="ads-cb" aria-label={`בחירת ${a.title}`} checked={sel.has(a.key)} onChange={() => toggle(a.key)}/></td>
                  <td><div className="ads-prop">{a.property?.image ? <img src={thumb(a.property.image)} alt=""/> : <span className="ads-noimg" aria-hidden="true"/>}<div style={{ minWidth: 0 }}><b>{a.title || a.property?.title || a.pid}</b><span>{a.property?.city || ''}</span></div></div></td>
                  <td>{AD_CHANNELS[a.platform]?.short}</td>
                  <td><Pill ad={a}/></td>
                  <td className="ads-num">{a.publishedAt ? ago(a.m.age) : '—'}</td>
                  <td className="ads-num">{cycleHe(a.refreshDays)}{a.refreshDays && a.status === 'live' ? <div className="ads-muted">{day(nextRefreshAt(a))}</div> : null}</td>
                  <td className="ads-num">{a.m.tracked ? fmt(a.m.clicks.d30) : <span className="ads-muted" title={a.m.linkMissing ? 'הגרסה שבאוויר פורסמה בלי קישור המעקב. ברענון הבא הוא ייכנס.' : 'בערוץ הזה אין קישור לחיץ'}>{a.m.linkMissing ? 'מהרענון הבא' : 'אין קישור'}</span>}</td>
                  <td className="ads-num">{fmt(a.m.leads.total)}</td>
                  <td className="ads-num">{a.m.reach == null ? '—' : fmt(a.m.reach)}</td>
                  <td onClick={e => e.stopPropagation()}>{a.status === 'due' ? <button className="ads-btn sm pri" onClick={() => setOpen(a.key)}>לרענון</button> : a.status === 'stop' ? <button className="ads-btn sm red" onClick={() => setOpen(a.key)}>להסרה</button> : null}</td>
                </tr>))}</tbody>
            </table>
          </div>
          <div className="ads-cards">{rows.map(a => (
            <div key={a.key} className="ads-mcard" onClick={() => setOpen(a.key)} role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter') setOpen(a.key) }}>
              <div className="ads-prop"><input type="checkbox" className="ads-cb" aria-label={`בחירת ${a.title}`} checked={sel.has(a.key)} onClick={e => e.stopPropagation()} onChange={() => toggle(a.key)}/>{a.property?.image ? <img src={thumb(a.property.image)} alt=""/> : null}<div style={{ minWidth: 0, flex: 1 }}><b>{a.title || a.pid}</b><span>{AD_CHANNELS[a.platform]?.short} · {a.publishedAt ? ago(a.m.age) : ''}</span></div><Pill ad={a}/></div>
              <div className="ads-mrow"><span>רענון: {cycleHe(a.refreshDays)}</span>·<span>הקלקות: {a.m.tracked ? fmt(a.m.clicks.d30) : '—'}</span>·<span>פניות: {fmt(a.m.leads.total)}</span>{a.m.reach != null && <>·<span>חשיפה: {fmt(a.m.reach)}</span></>}</div>
            </div>))}</div>
        </>}
      </div>

      {sel.size > 0 && (
        <div className="ads-bulk" role="region" aria-label="פעולה על כמה מודעות">
          <b>{sel.size} נבחרו</b>
          <select className="ads-sel" defaultValue="" onChange={e => { if (e.target.value !== '') bulk('settings', { refreshDays: Number(e.target.value) }); e.target.value = '' }} aria-label="מחזור רענון"><option value="" disabled>מחזור רענון…</option>{REFRESH_DAYS.map(d => <option key={d} value={d}>{cycleHe(d)}</option>)}</select>
          <button className="ads-btn sm" disabled={busy === 'bulk'} onClick={() => bulk('prepare')}><BIcon name="refresh" size={14}/>הכנת גרסה חדשה</button>
          <button className="ads-btn sm" disabled={busy === 'bulk'} onClick={() => bulk('pause')}><BIcon name="pause" size={14}/>השהיה</button>
          <button className="ads-btn sm" disabled={busy === 'bulk'} onClick={() => bulk('resume')}><BIcon name="play" size={14}/>חידוש</button>
          <button className="ads-btn sm red" disabled={busy === 'bulk'} onClick={() => bulk('remove')}><BIcon name="trash" size={14}/>הסרה</button>
          <span style={{ flex: 1 }}/><button className="ads-btn sm" onClick={() => setSel(new Set())}>ביטול בחירה</button>
        </div>
      )}
      {openAd && <AdDrawer ad={openAd} busy={busy} paused={st.paused} onClose={() => setOpen(null)} onAct={act} onChanged={replace} onOpenMarketing={onOpenMarketing}/>}
    </div>
  )
}

// the publishing limits (lib/publish-guard.js): where every account stands today, what is stopped, and the managers' settings
const RESULT_HE = { published: 'פורסם', manual: 'סומן ידנית', failed: 'נכשל', unknown: 'לא ידוע אם עלה', simulated: 'סימולציה' }
function GuardCard() {
  const [g, setG] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const fixG = d => ({ ...(d || {}), accounts: Array.isArray(d?.accounts) ? d.accounts : [], log: Array.isArray(d?.log) ? d.log : [], settings: { ...(d?.settings || {}), halted: d?.settings?.halted || {} } })
  useEffect(() => { api('ads-guard').then(d => setG(fixG(d)), e => setErr(e.message)) }, [])
  const save = async body => { setBusy(true); try { setG(fixG(await api('ads-guard', body))); setErr('') } catch (e) { setErr(e.message) } finally { setBusy(false) } }
  const hm = iso => new Date(iso).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' })
  if (!g) return err ? <div className="ads-msg err" role="alert">מגבלות הפרסום לא נטענו: {err}</div> : null
  const s = g.settings, halted = Object.entries(s.halted)
  return (
    <div className="ads-card">
      <div className="ads-card-h"><BIcon name="shield" size={16}/>מגבלות פרסום{s.mode === 'simulation' && <span className="ads-pill" style={{ background: 'rgba(192,138,46,.14)', color: 'var(--au-amber-text,#8A5A12)' }}>סימולציה: שום דבר לא מתפרסם</span>}</div>
      <div style={{ padding: '10px 16px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {err && <div className="ads-msg err" role="alert">{err}</div>}
        {halted.map(([id, h]) => <div className="ads-msg err" role="alert" key={id}><b>הפרסום ב-<bdi>{h.name || id}</bdi> נעצר:</b> {h.reason} <button className="ads-btn sm" disabled={busy} onClick={() => { if (window.confirm('בדקתם בחשבון שאין הגבלה פתוחה, ואפשר להמשיך לפרסם?')) save({ resume: id }) }}>בדקתי, להמשיך</button></div>)}
        <div className="ads-bar">{g.accounts.map(a => <span key={a.account} className="ads-muted"><b><bdi>{a.name}</bdi></b>: {a.used}/{a.cap} היום{!s.halted[a.account] && a.nextAt && a.left ? ` · הבא מ-${hm(a.nextAt)}` : ''}{a.manual && a.used > a.cap ? ' · מעל המכסה' : ''}</span>)}</div>
        <div className="ads-bar">
          <label className="ads-muted">פרסומים ביום לחשבון <select className="ads-sel" value={s.dailyCap} disabled={busy} onChange={e => save({ dailyCap: Number(e.target.value) })}>{[1, 2, 3, 4, 5, 6, 8, 10].concat([1, 2, 3, 4, 5, 6, 8, 10].includes(s.dailyCap) ? [] : [s.dailyCap]).map(n => <option key={n}>{n}</option>)}</select></label>
          <label className="ads-muted">מרווח <select className="ads-sel" value={s.gapMin} disabled={busy} onChange={e => save({ gapMin: Number(e.target.value) })}>{[...new Set([60, 90, 120, 180, 240, s.gapMin])].map(n => <option key={n} value={n}>{n} דקות</option>)}</select></label>
          <label className="ads-sw"><input type="checkbox" className="ads-cb" checked={s.mode === 'simulation'} disabled={busy} onChange={e => { if (e.target.checked || window.confirm('לכבות את הסימולציה? מעכשיו פרסומים יעלו באמת.')) save({ mode: e.target.checked ? 'simulation' : 'live' }) }}/>סימולציה</label>
        </div>
        {!!g.log.length && <details><summary className="ads-muted" style={{ cursor: 'pointer' }}>יומן הפרסומים האחרונים</summary>{g.log.map((e, i) => <div key={i} className="ads-muted" style={{ padding: '5px 0', overflowWrap: 'anywhere' }}>{new Date(e.at).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' })} · {AD_CHANNELS[e.platform]?.short || e.platform} · {RESULT_HE[e.result] || e.result}{e.by ? ` · ${e.by}` : ''}{e.error ? ` · ${e.error}` : ''}</div>)}</details>}
      </div>
    </div>
  )
}

function AdDrawer({ ad, busy, paused, onClose, onAct, onChanged, onOpenMarketing }) {
  const ch = AD_CHANNELS[ad.platform] || {}
  const [url, setUrl] = useState(''), [copied, setCopied] = useState('')
  const ref = useRef(null)
  useEffect(() => { const k = e => { if (e.key === 'Escape') onClose() }; window.addEventListener('keydown', k); ref.current?.focus(); return () => window.removeEventListener('keydown', k) }, [onClose])
  const p = ad.prepared, m = ad.m, b = op => busy === `${ad.key}:${op}`
  const copy = async (text, what) => { try { await navigator.clipboard.writeText(text); setCopied(what); setTimeout(() => setCopied(''), 2000) } catch {} }
  const settings = async patch => { const r = await onAct(ad.key, 'settings', { patch }); if (r?.ad) onChanged(r.ad) }
  const publish = async () => {
    const r = await onAct(ad.key, 'publish')
    if (r?.code === 'approve' && window.confirm(`${r.error}\n\nלפרסם בכל זאת?`)) await onAct(ad.key, 'publish', { approve: true })
  }
  const mark = async () => {
    const r = await onAct(ad.key, 'mark', { url })
    if (r?.code === 'approve' && window.confirm(`${r.error}\n\nלסמן בכל זאת?`)) await onAct(ad.key, 'mark', { url, approve: true })
    setUrl('')
  }
  const zip = () => downloadZip(safeName(`${ad.title || 'נכס'} - ${ch.short}`), (p?.media || []).map((u, i) => ({ path: `${String(i + 1).padStart(2, '0')}.jpg`, url: u })))
  const last = ad.versions[ad.versions.length - 1]
  return createPortal(
    <div className="ads-ov" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <style>{CSS}</style>
      <div className="ads-dr" role="dialog" aria-modal="true" aria-label={`${ad.title} · ${ch.short}`} dir="rtl" tabIndex={-1} ref={ref}>
        <div className="ads-dr-h">
          <div style={{ flex: 1, minWidth: 0 }}><b>{ad.title || ad.pid}</b><span>{ch.he} · <Pill ad={ad}/></span></div>
          {onOpenMarketing && <button className="ads-btn sm" onClick={() => onOpenMarketing(ad.pid)}><BIcon name="megaphone" size={14}/>מרכז השיווק</button>}
          <button className="ads-x" onClick={onClose} aria-label="סגירה"><BIcon name="x" size={18}/></button>
        </div>
        <div className="ads-dr-b">
          {ad.status === 'stop' && <div className="ads-check stop">{ad.stopWhy || 'הנכס כבר לא בשיווק'}, והמודעה עוד באוויר{ch.api ? '' : ` ב${ch.short}`}. {ad.platform === 'fb_page' ? 'הסרה כאן מוחקת את הפוסט מהעמוד.' : `צריך להוריד אותה ב${ch.short}, ואז לסמן כאן "הוסרה".`}</div>}
          <div className="ads-sec">
            <h4>מה המודעה מביאה</h4>
            <div className="ads-stats">
              <div className="ads-stat"><span>הקלקות · 30 יום</span><b>{m.tracked ? fmt(m.clicks.d30) : '—'}</b></div>
              <div className="ads-stat"><span>פניות (לידים)</span><b>{fmt(m.leads.total)}</b></div>
              <div className="ads-stat"><span>נחשפו (Meta)</span><b>{m.reach == null ? '—' : fmt(m.reach)}</b></div>
              <div className="ads-stat"><span>תגובות ולייקים</span><b>{m.engagement == null ? '—' : fmt(m.engagement)}</b></div>
            </div>
            <p className="ads-muted" style={{ margin: '10px 0 0', lineHeight: 1.6 }}>
              {m.linkMissing ? <>הגרסה שבאוויר פורסמה לפני שהיו קישורי מעקב, אז ההקלקות שלה לא נספרות. מהרענון הבא הקישור נכנס לבד{ad.trackUrl ? <> · <button className="ads-btn sm" onClick={() => copy(ad.trackUrl, 'link')}><BIcon name="copy" size={13}/>{copied === 'link' ? 'הועתק' : 'העתקת הקישור'}</button></> : null}</> : m.tracked ? <>הקלקות נספרות בקישור המעקב של המודעה{ad.trackUrl ? <> · <button className="ads-btn sm" onClick={() => copy(ad.trackUrl, 'link')}><BIcon name="copy" size={13}/>{copied === 'link' ? 'הועתק' : 'העתקת הקישור'}</button></> : null}</> : `ב${ch.short} אין קישור לחיץ, אז אין ספירת הקלקות.`}
              {ad.insights?.error ? <><br/>{ad.insights.error}</> : null}
            </p>
          </div>

          <div className="ads-sec">
            <h4>רענון</h4>
            <div className="ads-bar">{REFRESH_DAYS.map(d => <button key={d} className={`ads-chip${(ad.refreshDays || 0) === d ? ' on' : ''}`} onClick={() => settings({ refreshDays: d })}>{cycleHe(d)}</button>)}</div>
            {ad.refreshDays && ad.status === 'live' ? <p className="ads-muted" style={{ margin: '8px 0 0' }}>הרענון הבא: {day(nextRefreshAt(ad))}. הגרסה החדשה תוכן מראש ותחכה לאישור.</p> : null}
            {ch.api && <label className="ads-sw"><input type="checkbox" className="ads-cb" checked={!!ad.auto} onChange={e => settings({ auto: e.target.checked })}/>לפרסם את הרענון לבד כשאין שום בעיה (בלי לחכות לאישור)</label>}
            <div className="ads-row2">{ad.status === 'paused' ? <button className="ads-btn sm" onClick={() => onAct(ad.key, 'resume')}><BIcon name="play" size={14}/>חידוש המודעה</button> : ad.status !== 'removed' ? <button className="ads-btn sm" onClick={() => onAct(ad.key, 'pause')}><BIcon name="pause" size={14}/>השהיית המודעה</button> : null}</div>
          </div>

          {ad.status !== 'removed' && <div className="ads-sec">
            <h4>הגרסה הבאה</h4>
            {!p ? <>
              <p className="ads-muted" style={{ margin: '0 0 10px', lineHeight: 1.6 }}>הסוכן מכין גרסה אחרת של אותה מודעה: תמונה ראשית אחרת וסט תמונות שונה, וזווית כתיבה שעוד לא שימשה (מהזוויות שנכתבו במרכז השיווק). הפרטים של הנכס נשארים כמו שהם.</p>
              <div className="ads-row2"><button className="ads-btn pri" disabled={b('prepare')} onClick={() => onAct(ad.key, 'prepare')}><BIcon name="refresh" size={15}/>{b('prepare') ? 'מכין…' : 'הכנת גרסה חדשה'}</button>
                <button className="ads-btn" disabled={b('prepare')} onClick={() => onAct(ad.key, 'prepare', { patch: { ai: true } })} title="כותב זוויות חדשות עם Claude — לוקח כדקה ועולה מעט"><BIcon name="spark" size={15}/>ניסוח חדש עם AI</button></div>
            </> : <>
              {p.angleLabel && <p className="ads-muted" style={{ margin: '0 0 6px' }}>זווית: {p.angleLabel}</p>}
              <div className="ads-text">{p.text || 'אין טקסט'}</div>
              {!!p.media?.length && <div className="ads-photos" style={{ marginTop: 8 }}>{p.media.map(u => <img key={u} src={thumb(u)} alt=""/>)}</div>}
              {p.checks?.stop?.map(s => <div key={s} className="ads-check stop">{s}</div>)}
              {p.checks?.approve?.map(s => <div key={s} className="ads-check approve">{s} · צריך אישור לפני פרסום</div>)}
              {p.checks?.ok && <div className="ads-check ok">הכל נבדק: הנכס בשיווק, אין כפילות, המחיר לא השתנה.</div>}
              <div className="ads-row2">
                {ch.api ? <button className="ads-btn pri" disabled={paused || b('publish') || !!p.checks?.stop?.length} onClick={publish}><BIcon name="send" size={15}/>{b('publish') ? 'מפרסם…' : `פרסום ב${ch.short}`}</button>
                  : <>
                    <button className="ads-btn" onClick={() => copy(p.text, 'text')}><BIcon name="copy" size={14}/>{copied === 'text' ? 'הועתק' : 'העתקת הטקסט'}</button>
                    {!!p.media?.length && <button className="ads-btn" onClick={zip}><BIcon name="download" size={14}/>הורדת התמונות</button>}
                  </>}
                <button className="ads-btn" disabled={b('prepare')} onClick={() => onAct(ad.key, 'prepare')}><BIcon name="refresh" size={14}/>גרסה אחרת</button>
              </div>
              {!ch.api && <>
                <p className="ads-muted" style={{ margin: '12px 0 6px', lineHeight: 1.6 }}>מפרסמים מחדש ב{ch.short} מהטלפון (מוחקים את הישנה ומעלים את זו), ומסמנים כאן. אפשר להדביק את הקישור למודעה החדשה.</p>
                <div style={{ display: 'flex', gap: 8 }}><input className="ads-input" dir="ltr" placeholder="https://… (לא חובה)" value={url} onChange={e => setUrl(e.target.value)} aria-label="קישור למודעה החדשה"/>
                  <button className="ads-btn pri" disabled={paused || b('mark') || !!p.checks?.stop?.length} onClick={mark}><BIcon name="check" size={15}/>פרסמתי מחדש</button></div>
              </>}
            </>}
          </div>}

          <div className="ads-sec">
            <h4>גרסאות ({ad.versions.length})</h4>
            {[...ad.versions].reverse().map((v, i) => { const vm = m.versions[ad.versions.length - 1 - i] || {}; return (
              <div className="ads-ver" key={v.at + i}>
                {v.media?.[0] ? <img src={thumb(v.media[0])} alt="" style={{ width: 56, height: 42, borderRadius: 8, objectFit: 'cover' }}/> : <span/>}
                <div style={{ minWidth: 0 }}><b>{when(v.at)}</b>{v.refresh ? ' · רענון' : ''}{i === 0 && ad.status !== 'removed' ? ' · הנוכחית' : ''}<div className="ads-muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{(v.text || '').split('\n')[0]}</div></div>
                <div className="ads-muted ads-num" style={{ textAlign: 'end' }}>{m.tracked ? `${fmt(vm.clicks)} הקלקות` : ''}<br/>{fmt(vm.leads)} פניות{vm.days ? ` · ${vm.days} ימים` : ''}</div>
              </div>) })}
            {last?.url && <a className="ads-btn sm" style={{ marginTop: 10 }} href={last.url} target="_blank" rel="noopener noreferrer"><BIcon name="external" size={13}/>המודעה ב{ch.short}</a>}
          </div>

          <div className="ads-row2">
            {(ad.status === 'removed' || ad.status === 'stop') && <button className="ads-btn" onClick={() => onAct(ad.key, 'restore')}><BIcon name="undo" size={14}/>{ad.status === 'stop' ? 'הנכס בשיווק, המודעה נשארת' : 'סימון שהמודעה שוב באוויר'}</button>}
            {ad.status === 'removed' ? null
              : <button className="ads-btn red" disabled={b('remove')} onClick={() => { if (window.confirm(ad.platform === 'fb_page' ? 'למחוק את הפוסט מעמוד הפייסבוק? עותק שלו נשמר כאן.' : `לסמן שהמודעה הוסרה? צריך להוריד אותה גם ב${ch.short}.`)) onAct(ad.key, 'remove') }}><BIcon name="trash" size={14}/>{ad.platform === 'fb_page' ? 'מחיקת הפוסט מהעמוד' : 'סימון שהוסרה'}</button>}
          </div>
        </div>
      </div>
    </div>, document.body)
}
