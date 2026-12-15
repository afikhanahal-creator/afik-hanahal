// "מרקטפלייס" → "חידוש מודעות" (stage 4; rules lib/market-refresh.js, server lib/market-refresh-server.js): which properties' ads are renewed and
// how often, the queue the local agent works through, what waits for a person, and the way to the automatic schedule: simulation → one real
// renewal of one ad → automatic. Nothing here presses anything on Facebook; the agent does, on the office's computer.
import { useCallback, useEffect, useState } from 'react'
import { JOB_STATUS, MODE, FREQ, EVERY_MIN, EVERY_MAX } from '../lib/market-refresh.js'

const at = iso => (iso ? new Date(iso).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' }) : '')
const day = d => (d ? d.split('-').reverse().join('.') : '')
const CSS = `
.mr-steps{display:flex;gap:8px;flex-wrap:wrap}.mr-step{flex:1 1 200px;border:1px solid var(--au-line);border-radius:12px;padding:10px 13px;font-size:13px;line-height:1.5;color:var(--au-text2)}.mr-step b{display:block;font-size:14px;color:var(--au-text)}.mr-step.on{border-color:var(--au-brand);box-shadow:inset 0 0 0 1px var(--au-brand)}.mr-step.ok b::after{content:' ✓';color:var(--au-green-text,#2F8A5F)}
.mr-row{border-top:1px solid var(--au-line);padding:12px 0;display:grid;grid-template-columns:auto minmax(0,1.3fr) minmax(0,2fr);gap:10px 14px;align-items:start}.mr-row:first-of-type{border-top:0}.mr-f{display:flex;gap:8px 12px;flex-wrap:wrap;align-items:end}.mr-f label{display:flex;flex-direction:column;gap:3px;font-size:12px;color:var(--au-text2);min-width:0}.mr-f .wide{flex:1 1 220px}.mr-f .wide select{width:100%}
.mr-on{display:inline-flex;gap:7px;align-items:center;font-size:13.5px;font-weight:600;min-height:32px;cursor:pointer}.mr-pick{align-self:start}
@media(max-width:760px){.mr-row{grid-template-columns:auto minmax(0,1fr)}.mr-row>.mr-f{grid-column:1/-1}}
`
function Every({ value, disabled, onPick }) {
  const [own, setOwn] = useState(!FREQ.includes(value)), [v, setV] = useState(value)
  return <label>כל כמה ימים<span style={{ display: 'flex', gap: 6 }}><select className="mk-in" disabled={disabled} value={own ? 'own' : value} onChange={e => { if (e.target.value === 'own') { setOwn(true); setV(value) } else { setOwn(false); onPick(Number(e.target.value)) } }}>{FREQ.map(n => <option key={n} value={n}>{n} ימים</option>)}<option value="own">אחר</option></select>
    {own && <input className="mk-in" type="number" min={EVERY_MIN} max={EVERY_MAX} style={{ width: 74 }} value={v} disabled={disabled} aria-label="מספר ימים" onChange={e => setV(e.target.value)} onBlur={() => Number(v) !== value && onPick(Number(v))} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}/>}</span></label>
}

export default function MarketRefresh({ api, properties, name, agent }) {
  const [d, setD] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [pick, setPick] = useState([]), [bulk, setBulk] = useState(7), [all, setAll] = useState(false)
  const load = useCallback(async () => { try { const x = await api('market-refresh'); setD({ ...x, jobs: x.jobs.filter(j => !j.manual) }); setErr('') } catch (e) { setErr(e.message) } }, [api])
  useEffect(() => { load() }, [load])
  const run = async (path, body) => { setBusy(true); setErr(''); let e1 = ''; try { await api(path, body) } catch (e) { e1 = e.message } await load(); if (e1) setErr(e1); setBusy(false) }
  const plan = (pid, patch) => run('market-refresh-action', { op: 'plan', pid, patch }), set = b => run('market-refresh-settings', b), prop = Object.fromEntries(properties.map(p => [p.id, p])), title = pid => name(prop[pid]) || pid
  if (!d) return <section className="mk-card"><h3>חידוש מודעות</h3>{err ? <div className="mk-note red" role="alert">{err} <button className="mk-btn" onClick={load}>ניסיון חוזר</button></div> : <p role="status">טוען את התזמונים…</p>}</section>
  const s = d.settings, l = d.limits, on = d.rows.filter(r => r.enabled), rows = all ? d.rows : d.rows.filter(r => r.enabled || r.ads.length), simOk = d.jobs.some(j => j.status === 'simulated'), wait = d.jobs.filter(j => j.status === 'approval'), queue = d.jobs.filter(j => ['waiting', 'running'].includes(j.status)), past = d.jobs.filter(j => !['waiting', 'running', 'approval'].includes(j.status))
  const test = r => { if (window.confirm(`בדיקה אמיתית אחת: הסוכן ילחץ על "Renew" של פייסבוק במודעה של ${title(r.pid)}, ויאמת את התוצאה. אי אפשר לבטל חידוש אחרי שבוצע. להמשיך?`)) set({ test: r.pid }) }
  return <section className="mk-card"><style>{CSS}</style>
    <div className="mk-row"><h3>חידוש מודעות</h3><span className={`mk-tag ${s.paused ? 'amber' : 'green'}`}>{s.paused ? 'מושהה' : MODE[s.mode]}</span><span className="mk-sp"/>
      {s.paused ? <button className="mk-btn pri" disabled={busy || !on.length} onClick={() => set({ paused: false })}>{s.mode === 'live' ? 'המשך החידוש האוטומטי' : 'הפעלת הדמיה'}</button> : <button className="mk-btn" disabled={busy} onClick={() => set({ paused: true })}>השהיית החידוש האוטומטי</button>}</div>
    {err && <div className="mk-note red" role="alert">{err}</div>}
    {s.paused && s.reason && <p className="mk-mute">{s.reason}</p>}
    <div className="mr-steps">
      <div className={`mr-step${s.mode === 'simulation' ? ' on' : ''}${simOk || s.tested ? ' ok' : ''}`}><b>1. הדמיה</b>הסוכן פותח כל מודעה, משווה לנכס ובודק אם פייסבוק מציעה חידוש. הוא לא לוחץ.</div>
      <div className={`mr-step${s.mode === 'test' ? ' on' : ''}${s.tested ? ' ok' : ''}`}><b>2. בדיקה אמיתית אחת</b>{s.tested ? `הצליחה ב-${at(s.tested.at)}, ${title(s.tested.pid)}` : 'חידוש אחד של מודעה אחת שבוחרים למטה, ואימות.'}</div>
      <div className={`mr-step${s.mode === 'live' ? ' on' : ''}`}><b>3. חידוש אוטומטי</b>{s.mode === 'live' ? <button className="mk-btn sm" disabled={busy} onClick={() => set({ mode: 'simulation' })}>חזרה להדמיה</button> : <button className="mk-btn sm" disabled={busy || !s.tested} onClick={() => { if (window.confirm(`מכאן הסוכן יחדש לבד את המודעות של ${on.length} נכסים, לפי התדירות שנבחרה. להפעיל?`)) set({ mode: 'live', paused: false }) }}>{s.tested ? 'הפעלה' : 'נפתח אחרי בדיקה שהצליחה'}</button>}</div>
    </div>
    <p className="mk-mute">היום: {l.used} מתוך {l.cap} פרסומים וחידושים{l.nextAt ? `, הבא אחרי ${at(l.nextAt)}` : ''}. אלה מגבלות פנימיות שלנו, לא של פייסבוק. {agent?.online ? 'המחשב פעיל.' : 'המחשב לא פעיל עכשיו, והתור מחכה לו.'} תדירות היא יעד: פייסבוק קובעת מתי אפשר לחדש מודעה.</p>

    {!!wait.length && <div className="mk-note"><b>מחכה להחלטה שלך</b>{wait.map(j => <div className="mk-item" key={j.id}><div><b>{title(j.pid)}{j.sim ? ' (הדמיה)' : ''}</b><p className="mk-mute"><bdi>{j.title}</bdi></p><p>{j.note || 'החידוש אולי בוצע, אבל לא אומת. בדקו במודעה בפייסבוק'}</p></div><div className="mk-row">{!j.sim && ['refreshed', 'unknown'].includes(j.outcome) && <button className="mk-btn pri" disabled={busy} onClick={() => run('market-refresh-action', { op: 'job', id: j.id, do: 'happened' })}>בדקתי, החידוש בוצע</button>}<button className="mk-btn" disabled={busy} onClick={() => run('market-refresh-action', { op: 'job', id: j.id, do: 'close' })}>טופל, לסגור</button></div></div>)}</div>}

    <div className="mk-row"><label className="mr-on"><input type="checkbox" checked={!!rows.length && pick.length === rows.length} onChange={e => setPick(e.target.checked ? rows.map(r => r.pid) : [])}/> בחירת הכול</label>
      {!!pick.length && <><span className="mk-mute">{pick.length} נבחרו</span><select className="mk-in" value={bulk} onChange={e => setBulk(Number(e.target.value))} aria-label="תדירות לנבחרים">{FREQ.map(n => <option key={n} value={n}>כל {n} ימים</option>)}</select><button className="mk-btn" disabled={busy} onClick={() => run('market-refresh-action', { op: 'plan', pids: pick, patch: { enabled: true, every: bulk } }).then(() => setPick([]))}>הפעלה לנבחרים</button><button className="mk-btn" disabled={busy} onClick={() => run('market-refresh-action', { op: 'plan', pids: pick, patch: { enabled: false } }).then(() => setPick([]))}>כיבוי לנבחרים</button></>}
      <span className="mk-sp"/>{d.rows.length !== d.rows.filter(r => r.enabled || r.ads.length).length && <button className="mk-btn sm" onClick={() => { setAll(!all); setPick([]) }}>{all ? 'רק נכסים עם מודעה' : 'הצגת כל הנכסים'}</button>}</div>
    <div>{rows.map(r => <div className="mr-row" key={r.pid}>
      <input type="checkbox" className="mr-pick" checked={pick.includes(r.pid)} aria-label={`בחירת ${title(r.pid)}`} onChange={e => setPick(e.target.checked ? [...pick, r.pid] : pick.filter(x => x !== r.pid))}/>
      <div><b>{title(r.pid)}</b><label className="mr-on" style={{ display: 'flex' }}><input type="checkbox" checked={r.enabled} disabled={busy} onChange={e => plan(r.pid, { enabled: e.target.checked })}/> בתזמון</label>
        <p className="mk-mute">{r.job ? `במשימה: ${JOB_STATUS[r.job].he}` : r.why ? <span className="mk-tag amber" style={{ whiteSpace: 'normal' }}>{r.why}</span> : !r.enabled ? 'לא בתזמון' : `הבא: ${at(r.nextAt)}`}</p>{r.note && r.note !== r.why && <p className="mk-mute">{r.note}</p>}{r.lastAt && <p className="mk-mute">חודשה לאחרונה: {at(r.lastAt)}</p>}</div>
      <div className="mr-f">
        <label className="wide">איזו מודעה<select className="mk-in" disabled={busy || !r.ads.length} value={r.ref} onChange={e => plan(r.pid, { ref: e.target.value })}><option value="">{r.ads.length ? 'החדשה ביותר שתקינה' : 'אין מודעה פעילה'}</option>{r.ref && !r.ads.some(a => a.ref === r.ref) && <option value={r.ref}>המודעה שנבחרה כבר לא פעילה</option>}{r.ads.map(a => <option key={a.ref} value={a.ref}>{`${a.title.slice(0, 55)} · ${day(a.listedAt)} · ${a.clicks ?? '?'} קליקים${a.problem ? ` · ${a.problem}` : ''}`}</option>)}</select></label>
        {r.enabled && <><Every key={r.every} value={r.every} disabled={busy} onPick={n => plan(r.pid, { every: n })}/>
          <label>שעה<input className="mk-in" type="time" defaultValue={r.hour} key={r.hour} disabled={busy} onBlur={e => e.target.value !== r.hour && plan(r.pid, { hour: e.target.value })}/></label>
          <label>החל מ<input className="mk-in" type="date" defaultValue={r.startAt} key={r.startAt} disabled={busy} onBlur={e => e.target.value && e.target.value !== r.startAt && plan(r.pid, { startAt: e.target.value })}/></label></>}
        {!s.tested && s.mode !== 'test' && <button className="mk-btn sm" disabled={busy || !!r.why || !l.left} title={r.why || (!l.left ? l.reason : '')} onClick={() => test(r)}>בדיקה אמיתית על הנכס הזה</button>}
      </div></div>)}{!rows.length && <p className="mk-mute">אין נכסים עם מודעה פעילה משויכת.</p>}</div>

    {!!queue.length && <div><b>התור</b>{queue.map(j => <div className="mk-item" key={j.id}><div><b>{title(j.pid)}</b><p className="mk-mute"><bdi>{j.title}</bdi> · {j.test ? 'בדיקה אמיתית' : j.sim ? 'הדמיה' : 'חידוש'}, מועד {at(j.due)}</p></div><div className="mk-row"><span className={`mk-tag ${JOB_STATUS[j.status].tone}`}>{JOB_STATUS[j.status].he}</span>{j.status === 'waiting' && <button className="mk-btn sm" disabled={busy} onClick={() => run('market-refresh-action', { op: 'job', id: j.id, do: 'cancel' })}>ביטול</button>}</div></div>)}</div>}
    {!!past.length && <details><summary style={{ cursor: 'pointer', fontWeight: 700 }}>היסטוריה ({past.length})</summary>{past.map(j => <p key={j.id} className="mk-mute"><span className={`mk-tag ${JOB_STATUS[j.status].tone}`}>{JOB_STATUS[j.status].he}</span> {at(j.endedAt)} · {title(j.pid)}{j.sim ? ' (הדמיה)' : j.test ? ' (בדיקה)' : ''}{j.note ? ` · ${j.note}` : ''}{j.decision ? ` · ${j.decision}` : ''}</p>)}</details>}
  </section>
}
