// "מרקטפלייס" — Marketplace Control Center, stage 1 (/admin-panel/marketplace): the Facebook accounts and their last real check, the last
// sync and whether it was full, the ads nobody tied to a property, the properties without an ad, and every ad that was found.
// Rules: lib/market-sync.js · server: lib/market-sync-server.js. A number that isn't available says so — it is never shown as 0.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { adminToken } from './adminAuth.js'
import { BIcon } from './brandIcons.jsx'
import { ACCOUNT_STATUS, CHECKS, LISTING_STATUS, HOW, isOpen } from '../lib/market-sync.js'

async function api(path, body) {
  const headers = { Authorization: `Bearer ${adminToken()}`, 'Content-Type': 'application/json' }
  const r = await fetch(`/api/meta/${path}`, body ? { method: 'POST', headers, body: JSON.stringify(body) } : { headers })
  const d = await r.json().catch(() => ({}))
  if (!r.ok || d.error) throw new Error(d.error || `שגיאה ${r.status}`)
  return d
}
const at = iso => (iso ? new Date(iso).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' }) : '')
const day = d => (d ? d.split('-').reverse().join('.') : '')
const money = n => (n == null ? 'לא זמין' : `₪${Number(n).toLocaleString('he-IL')}`)
const thumb = u => (u ? `https://wsrv.nl/?url=${encodeURIComponent(u)}&w=120&h=90&fit=cover&output=webp` : '')
const TYPE = { profile: 'פרופיל אישי', page: 'עמוד עסקי' }

const CSS = `
.mk{direction:rtl;display:flex;flex-direction:column;gap:16px;color:var(--au-text);font-size:14px}.mk h2{margin:0;font-size:21px;font-weight:700}.mk h3{margin:0;font-size:15px;font-weight:700}.mk p{margin:0;line-height:1.55}
.mk-mute{color:var(--au-text2);font-size:13px}.mk-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.mk-sp{flex:1}
.mk-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:38px;padding:0 14px;border-radius:10px;border:1px solid var(--au-line2);background:var(--au-s1);color:var(--au-text);font:inherit;font-size:13.5px;font-weight:600;cursor:pointer}
.mk-btn:disabled{opacity:.5;cursor:not-allowed}.mk-btn.pri{background:var(--au-brand);border-color:transparent;color:#fff}.mk-btn:focus-visible,.mk-in:focus-visible{outline:2px solid var(--au-brand);outline-offset:2px}
.mk-card{border:1px solid var(--au-line);border-radius:14px;background:var(--au-s1);padding:14px 16px;display:flex;flex-direction:column;gap:11px;min-width:0}
.mk-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px}.mk-kpi{border:1px solid var(--au-line);border-radius:12px;background:var(--au-s1);padding:11px 13px}.mk-kpi b{display:block;font-size:23px;font-weight:700;font-variant-numeric:tabular-nums}.mk-kpi span{font-size:12.5px;color:var(--au-text2)}
.mk-tag{display:inline-block;font-size:12px;font-weight:700;padding:3px 10px;border-radius:999px;white-space:nowrap;background:rgba(var(--ov),.08);color:var(--au-text2)}.mk-tag.green{background:rgba(47,138,95,.14);color:var(--au-green-text,#2F8A5F)}.mk-tag.amber{background:rgba(192,138,46,.15);color:var(--au-amber-text,#8A5A12)}.mk-tag.red{background:rgba(180,69,63,.13);color:var(--au-red-text,#9A3A35)}
.mk-note{border-radius:12px;padding:11px 14px;border:1px solid rgba(192,138,46,.4);background:rgba(192,138,46,.09);line-height:1.55}.mk-note.red{border-color:rgba(180,69,63,.45);background:rgba(180,69,63,.08)}
.mk-in{min-height:38px;border-radius:10px;border:1px solid var(--au-line2);background:var(--au-s2,var(--au-s1));color:var(--au-text);padding:0 10px;font:inherit;font-size:14px;max-width:100%}
.mk-checks{display:flex;gap:6px 14px;flex-wrap:wrap;font-size:13px}.mk-checks .no{color:var(--au-red-text,#9A3A35);font-weight:700}.mk-checks .un{color:var(--au-text3)}
.mk-item{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;padding:11px 0;border-top:1px solid var(--au-line)}.mk-item:first-of-type{border-top:0}.mk-item b,.mk-tbl b{overflow-wrap:anywhere}
.mk-wrap{overflow-x:auto}.mk-tbl{width:100%;border-collapse:collapse;min-width:820px}.mk-tbl th{font-size:12.5px;text-align:right;color:var(--au-text2);font-weight:600;padding:8px}.mk-tbl td{padding:10px 8px;border-top:1px solid var(--au-line);vertical-align:middle}.mk-num{font-variant-numeric:tabular-nums;white-space:nowrap}
.mk-prop{display:flex;gap:9px;align-items:center}.mk-prop img{width:46px;height:36px;border-radius:7px;object-fit:cover;flex:none}.mk-code{direction:ltr;text-align:left;font-family:ui-monospace,monospace;font-size:13px;padding:10px 12px;border-radius:10px;border:1px solid var(--au-line2);overflow-wrap:anywhere;user-select:all}
@media(max-width:640px){.mk-item{grid-template-columns:minmax(0,1fr)}.mk-in{font-size:16px}.mk-item .mk-in{width:100%}}
`

export default function MarketTab() {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState('')
  const [code, setCode] = useState('')
  const [show, setShow] = useState('open')
  const [acc, setAcc] = useState('')
  const [q, setQ] = useState('')
  const load = useCallback(async () => { try { setD(await api('market')); setErr('') } catch (e) { setErr(e.message) } }, [])
  useEffect(() => { load() }, [load])
  const run = async (key, fn) => { setBusy(key); setErr(''); try { await fn(); await load() } catch (e) { setErr(e.message) } finally { setBusy('') } }
  const action = (key, body) => run(key, () => api('market-action', body))
  const prop = useMemo(() => Object.fromEntries((d?.properties || []).map(p => [p.id, p])), [d])
  const name = p => (p ? [p.street, p.city].filter(Boolean).join(', ') || p.title : '')
  const rows = useMemo(() => (d?.listings || []).filter(l => (show === 'all' || (show === 'open' ? isOpen(l) && l.kind !== 'personal' : show === 'closed' ? !isOpen(l) && l.kind !== 'personal' : l.kind === 'personal')) && (!acc || l.account === acc) && (!q.trim() || `${l.title} ${name(prop[l.pid])}`.includes(q.trim()))), [d, show, acc, q, prop]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!d) return <div className="mk"><style>{CSS}</style>{err ? <div className="mk-note red" role="alert">{err} <button className="mk-btn" onClick={load}>ניסיון חוזר</button></div> : <p role="status">טוען את המודעות והחשבונות…</p>}</div>
  const r = d.report, last = d.runs[0], full = d.runs.find(x => x.complete), s = d.settings
  const loose = d.listings.filter(l => r.unassigned.includes(l.key))
  const accName = id => d.accounts.find(a => a.id === id)?.name || id

  return (
    <div className="mk">
      <style>{CSS}</style>
      <div className="mk-row">
        <div style={{ flex: '1 1 340px' }}><h2>מרקטפלייס</h2><p className="mk-mute">כל המודעות שנמצאו בחשבונות הפייסבוק, ולאיזה נכס כל אחת שייכת. הקריאה נעשית ב-Chrome במחשב המשרד, רק כשהוא פתוח.</p></div>
        <button className="mk-btn pri" disabled={!!busy || !d.agent.paired || d.due === 'requested'} onClick={() => action('request', { op: 'request' })}><BIcon name="refresh" size={15}/>{d.due === 'requested' ? 'הסנכרון ממתין למחשב' : 'סנכרון עכשיו'}</button>
      </div>
      {err && <div className="mk-note red" role="alert">{err}</div>}
      {d.due === 'requested' && <div className="mk-note">הבקשה נשמרה. הסוכן יסנכרן בבדיקה הבאה שלו, כשהמחשב, אפליקציית Claude ו-Chrome פתוחים. המערכת לא יכולה לפתוח אותם מרחוק.</div>}
      {last && !last.ok && <div className="mk-note red" role="alert"><b>הסנכרון האחרון נכשל</b> ({at(last.at)}): {last.note}</div>}
      {last?.ok && last.partial && <div className="mk-note" role="alert"><b>הסנכרון האחרון היה חלקי</b> ({at(last.at)}): {last.note || 'הרשימה לא נקראה עד הסוף'}. מודעות שלא נקראו לא סומנו כחסרות.</div>}

      {!d.runs.length ? <div className="mk-note">עוד לא בוצע סנכרון, ולכן אין כאן נתונים. {d.agent.paired ? 'המחשב מחובר. לחצו "סנכרון עכשיו".' : 'מתחילים בחיבור המחשב, למטה.'}</div> : <div className="mk-kpis">
        <div className="mk-kpi"><b>{r.verified}/{r.accounts}</b><span>חשבונות מאומתים</span></div>
        <div className="mk-kpi"><b>{r.found - r.personal}</b><span>מודעות נדל"ן שנמצאו</span></div>
        <div className="mk-kpi"><b>{r.live}</b><span>מהן פעילות</span></div>
        <div className="mk-kpi"><b>{r.properties}</b><span>נכסים עם מודעה</span></div>
        <div className="mk-kpi"><b>{r.without.length}</b><span>נכסים בשיווק בלי מודעה</span></div>
        <div className="mk-kpi"><b>{r.unassigned.length}</b><span>מודעות לא משויכות</span></div>
      </div>}

      <section className="mk-card"><h3>חשבונות וערוצי פרסום</h3>
        {!d.accounts.length && <p className="mk-mute">עוד לא אומת אף חשבון.</p>}
        {d.accounts.map(a => <div key={a.id} className="mk-item"><div>
          <div className="mk-row"><b><bdi>{a.name}</bdi></b><span className={`mk-tag ${ACCOUNT_STATUS[a.shown].tone}`}>{ACCOUNT_STATUS[a.shown].he}</span>{a.isDefault && <span className="mk-tag">ברירת מחדל לפרסום</span>}</div>
          <p className="mk-mute">{TYPE[a.type]} · {a.listings} מודעות · {a.properties} נכסים · נבדק {at(a.checkedAt)}</p>
          <div className="mk-checks">{CHECKS.map(([k, he]) => <span key={k} className={a.checks?.[k] === true ? '' : a.checks?.[k] === false ? 'no' : 'un'}>{a.checks?.[k] === true ? '✓' : a.checks?.[k] === false ? '✕' : '?'} {he}</span>)}</div>
          {a.note && a.shown !== 'connected' && <p className="mk-mute">{a.note}</p>}
          {a.insights && <p className="mk-mute">כל החשבון, {a.insights.days} ימים אחרונים: {a.insights.clicks ?? 'לא זמין'} קליקים, {a.insights.saves ?? 'לא זמין'} שמירות, {a.insights.shares ?? 'לא זמין'} שיתופים (פייסבוק, {at(a.insights.at)}). כולל פריטים אישיים.</p>}
        </div>{!a.isDefault && <button className="mk-btn" disabled={!!busy} onClick={() => action('default', { op: 'default', account: a.id })}>קביעה כברירת מחדל</button>}</div>)}
        <div className="mk-item"><div><b>המחשב המקומי</b><p className="mk-mute">{!d.agent.paired ? 'לא מחובר' : d.agent.online ? `פעיל, נראה ${at(d.agent.at)}` : d.agent.at ? `לא פעיל עכשיו, נראה לאחרונה ${at(d.agent.at)}` : 'חובר, עוד לא דיווח'}</p></div>
          <div className="mk-row"><button className="mk-btn" disabled={!!busy} onClick={() => { if (!d.agent.paired || window.confirm('לחבר מחשב במקום הנוכחי? המחשב הקודם יתנתק אחרי החיבור החדש.')) run('pair', async () => setCode((await api('market-settings', { pair: true })).code)) }}>{d.agent.paired ? 'חיבור מחשב אחר' : 'חיבור מחשב'}</button>
            {d.agent.paired && <button className="mk-btn" disabled={!!busy} onClick={() => { if (window.confirm('לנתק את המחשב? הסנכרון ייעצר עד חיבור מחדש.')) run('unpair', () => api('market-settings', { unpair: true })) }}>ניתוק</button>}</div></div>
        {code && <div className="mk-note"><p>הקוד תקף ל-10 דקות ולשימוש אחד. מריצים במחשב המשרד, בתיקיית הסוכן:</p><div className="mk-code">node market-agent.mjs pair {code}</div><button className="mk-btn" style={{ marginTop: 8 }} onClick={() => { setCode(''); load() }}>סיימתי</button></div>}
        <label className="mk-row mk-mute">תדירות הסנכרון <select className="mk-in" value={s.every} disabled={!!busy} onChange={e => run('every', () => api('market-settings', { every: Number(e.target.value) }))}><option value={24}>פעם ביום</option><option value={12}>כל 12 שעות</option><option value={0}>ידני בלבד</option></select></label>
      </section>

      {!!loose.length && <section className="mk-card"><h3>מודעות לא משויכות ({loose.length})</h3><p className="mk-mute">לא נמצא נכס אחד שמתאים בוודאות. השיוך שתבחרו נשמר גם בסנכרונים הבאים.</p>
        {loose.map(l => <div className="mk-item" key={`${l.account}:${l.key}`}><div><b dir="auto" style={{ display: 'block', textAlign: 'right' }}>{l.title}</b><p className="mk-mute">{money(l.price)} · {LISTING_STATUS[l.status]} · {day(l.listedAt)}{l.rental ? ' · מפורסמת כהשכרה' : ''}</p></div><Assign l={l} properties={d.properties} name={name} busy={!!busy} onPick={b => action('assign', { op: 'assign', account: l.account, key: l.key, ...b })}/></div>)}</section>}

      {!!d.runs.length && !!r.without.length && <section className="mk-card"><h3>נכסים בשיווק בלי מודעה פעילה</h3>{!full && <p className="mk-mute">עוד לא היה סנכרון מלא, אז ייתכן שלחלק מהם יש מודעה שלא נקראה.</p>}
        {r.without.map(w => <div className="mk-item" key={w.pid}><div className="mk-prop">{prop[w.pid]?.image && <img src={thumb(prop[w.pid].image)} alt=""/>}<div><b>{name(prop[w.pid])}</b>{!!w.missing.length && <p className="mk-mute">אי אפשר לפרסם עדיין, חסר: {w.missing.join(', ')}</p>}</div></div></div>)}</section>}

      {!!(r.duplicates.length || r.priceGaps.length || r.offMarket.length) && <section className="mk-card"><h3>לבדיקה</h3>
        {r.offMarket.map(k => { const l = d.listings.find(x => x.key === k); return <p key={`o${k}`}><span className="mk-tag red">לא בשיווק</span> <bdi>{l.title}</bdi>: הנכס כבר לא בשיווק, והמודעה עוד פתוחה</p> })}
        {r.priceGaps.map(k => { const l = d.listings.find(x => x.key === k); return <p key={`p${k}`}><span className="mk-tag amber">מחיר שונה</span> <bdi>{l.title}</bdi>: במודעה {money(l.price)}, במערכת {money(prop[l.pid]?.price)}</p> })}
        {r.duplicates.map(x => <p key={`d${x.pid}`}><span className="mk-tag">כמה מודעות</span> {name(prop[x.pid])}: {x.n} מודעות פתוחות</p>)}</section>}

      {!!d.listings.length && <section className="mk-card">
        <div className="mk-row"><h3>כל המודעות</h3><span className="mk-sp"/>
          <select className="mk-in" value={show} onChange={e => setShow(e.target.value)} aria-label="אילו מודעות"><option value="open">נדל"ן, פתוחות</option><option value="closed">נדל"ן, סגורות</option><option value="personal">פריטים אישיים</option><option value="all">הכול</option></select>
          {d.accounts.length > 1 && <select className="mk-in" value={acc} onChange={e => setAcc(e.target.value)} aria-label="חשבון"><option value="">כל החשבונות</option>{d.accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select>}
          <input className="mk-in" placeholder="חיפוש…" value={q} onChange={e => setQ(e.target.value)} aria-label="חיפוש מודעה"/></div>
        <div className="mk-wrap"><table className="mk-tbl"><thead><tr><th>מודעה</th><th>נכס</th><th>מחיר</th><th>מצב</th><th>פורסמה</th><th title="פייסבוק: כמה פעמים נצפה דף המודעה">קליקים</th></tr></thead>
          <tbody>{rows.map(l => <tr key={`${l.account}:${l.key}`}>
            <td><b dir="auto" style={{ display: 'block', textAlign: 'right' }}>{l.title}</b>{d.accounts.length > 1 && <div className="mk-mute">{accName(l.account)}</div>}</td>
            <td>{l.pid ? <>{name(prop[l.pid])}<div className="mk-mute">{HOW[l.how]}</div></> : <span className="mk-mute">{l.kind === 'personal' ? 'לא של העסק' : 'לא משויכת'}</span>}{l.how === 'person' ? <button className="mk-btn" style={{ minHeight: 30, padding: '0 9px', fontSize: 12.5 }} disabled={!!busy} onClick={() => action('assign', { op: 'assign', account: l.account, key: l.key })}>ביטול השיוך</button> : l.kind === 'personal' && <button className="mk-btn" style={{ minHeight: 30, padding: '0 9px', fontSize: 12.5 }} disabled={!!busy} onClick={() => action('assign', { op: 'assign', account: l.account, key: l.key, kind: 'unassigned' })}>זה של העסק</button>}</td>
            <td className="mk-num">{money(l.price)}</td><td><span className={`mk-tag ${l.status === 'active' ? 'green' : l.status === 'pending' ? 'amber' : ''}`}>{LISTING_STATUS[l.status]}</span></td><td className="mk-num">{day(l.listedAt) || 'לא זמין'}</td>
            <td className="mk-num">{l.clicks ?? 'לא זמין'}<div className="mk-mute">{at(l.seenAt)}</div></td></tr>)}</tbody></table></div>
        {!rows.length && <p className="mk-mute">אין מודעות בסינון הזה.</p>}
        <p className="mk-mute">הקליקים נקראו מפייסבוק, שמגדירה אותם כצפיות בדף המודעה. חשיפות לא מוצגות בפייסבוק למודעה.{s.chats ? ` שיחות: ${s.chats.total} נספרו ב-${at(s.chats.at)}${s.chats.complete ? '' : ' (ספירה חלקית)'}, בלי שמות ובלי תוכן.` : ''}</p>
      </section>}

      {!!d.runs.length && <section className="mk-card"><h3>היסטוריית סנכרונים</h3>{d.runs.map((x, i) => <p key={i} className="mk-mute"><span className={`mk-tag ${!x.ok ? 'red' : x.complete ? 'green' : 'amber'}`}>{!x.ok ? 'נכשל' : x.complete ? 'מלא' : 'חלקי'}</span> {at(x.at)}{x.ok ? ` · נקראו ${x.read}${x.skipped ? `, לא נקראו ${x.skipped}` : ''} · חדשות ${x.added} · השתנו ${x.changed} · נעלמו ${x.gone}` : ''}{x.note ? ` · ${x.note}` : ''}</p>)}</section>}
    </div>
  )
}

function Assign({ l, properties, name, busy, onPick }) {
  const first = l.options || []
  const list = [...properties].sort((a, b) => Number(first.includes(b.id)) - Number(first.includes(a.id)))
  return <select className="mk-in" defaultValue="" disabled={busy} aria-label={`שיוך ${l.title}`} onChange={e => { const v = e.target.value; if (v) onPick(v === 'x' ? { kind: 'personal' } : { pid: v }) }}><option value="">שיוך לנכס…</option>{list.map(p => <option key={p.id} value={p.id}>{name(p)}{p.onMarket ? '' : ` (${p.status})`}</option>)}<option value="x">לא של העסק</option></select>
}
