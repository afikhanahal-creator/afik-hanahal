// "מרקטפלייס" → "לוח זמנים" (2026-12-20, the office: "it isn't clear which ads wait in the queue, which succeeded and which failed; I want to schedule
// new ads every day or two and see every ad clearly: when it last went up and when it will go up next"). Four parts, top to bottom:
// three counters (waiting · succeeded · failed), every ad in one table (last up · last action and its result · next), the queue by day, and
// what was done with every result and its reason. "תזמון סדרה" spreads several properties over days: one request per property, each on its own day.
import { useMemo, useState } from 'react'
import { BIcon } from './brandIcons.jsx'
import { JOB_STATUS, OPEN } from '../lib/market-refresh.js'
import { KIND, STATE, AGENT_HOURS, untouched } from '../lib/market-now.js'
import { starts } from '../lib/market-since.js'
import { SOURCE_LABELS, jobSource } from '../lib/market-filter.js'
import { dayWord } from './MarketPilot.jsx'
import { pilotWhat } from '../lib/market-pilot.js'
import MarketCalendar from './MarketCalendar.jsx'

const TZ = { timeZone: 'Asia/Jerusalem' }
const dayKey = t => new Intl.DateTimeFormat('en-CA', TZ).format(new Date(t))
const pic = (u, w, h) => `https://wsrv.nl/?url=${encodeURIComponent(u)}&w=${w}&h=${h}&fit=cover&output=webp`
const hh = h => `${String(h).padStart(2, '0')}:00`
const clock = iso => new Date(iso).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', ...TZ })
const short = k => (k ? k.split('-').reverse().map(Number).slice(0, 2).join('.') : '')
/** "היום" · "אתמול" · "לפני 5 ימים" from a YYYY-MM-DD day */
const ago = k => { const n = Math.round((Date.parse(`${dayKey(Date.now())}T12:00:00Z`) - Date.parse(`${k}T12:00:00Z`)) / 864e5); return n <= 0 ? 'היום' : n === 1 ? 'אתמול' : `לפני ${n} ימים` }
/** "היום ב-13:00" · "מחר ב-09:00" · "יום שלישי, 22.12 ב-10:00" */
const when = iso => (iso ? `${dayWord(dayKey(iso))} ב-${clock(iso)}` : '')
const plus = (k, n) => dayKey(Date.parse(`${k}T12:00:00Z`) + n * 864e5)

/** a closed job in one of three words: succeeded, didn't, or cancelled by a person */
export function outcome(j) {
  if (j.status === 'cancelled') return { key: 'cancel', he: j.decision === 'נסגרה אחרי בדיקה' ? 'נסגרה אחרי בדיקה' : 'בוטלה', tone: 'mute' }
  if (['done', 'simulated'].includes(j.status) && !untouched(j)) return { key: 'ok', he: j.status === 'simulated' ? 'הדמיה תקינה' : 'הצליחה', tone: 'green' }
  if (j.status === 'approval') return { key: 'bad', he: untouched(j) ? 'לא בוצעה' : 'מחכה לבדיקה שלכם', tone: 'amber' }
  if (j.status === 'deferred') return { key: 'bad', he: JOB_STATUS.deferred.he, tone: 'amber' }
  return { key: 'bad', he: untouched(j) ? 'לא בוצעה' : 'נכשלה', tone: 'red' }
}
const UP = new Set(['publish', 'repost', 'renew'])

export const PLAN_CSS = `
.mpl{display:flex;flex-direction:column;gap:18px}
.mpl-head{display:flex;gap:10px 14px;flex-wrap:wrap;align-items:center}.mpl-head h3{font-size:17px;flex:1 1 220px}
.mpl-sum{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.mpl-sum button{display:flex;flex-direction:column;align-items:stretch;text-align:right;border:1px solid var(--au-line);border-radius:16px;background:var(--au-s1);color:var(--au-text);padding:14px 16px;cursor:pointer;font:inherit;min-width:0}
.mpl-sum button[aria-pressed=true]{border-color:var(--au-brand);box-shadow:inset 0 0 0 1px var(--au-brand)}
.mpl-sum b{font-size:30px;line-height:1.1;font-weight:700;font-variant-numeric:tabular-nums;display:flex;align-items:center;gap:9px}.mpl-sum strong{font-size:14px;font-weight:600;margin-top:4px}.mpl-sum small{font-size:12.5px;color:var(--au-text2);margin-top:2px}
.mpl-sum i{width:11px;height:11px;border-radius:50%;flex:none;background:var(--au-brand)}.mpl-sum i.green{background:#2F8A5F}.mpl-sum i.red{background:#B4453F}
.mpl-box{border:1px solid var(--au-line);border-radius:16px;background:var(--au-s1);padding:6px 18px 10px}.mpl-box>h3{padding:12px 0 4px;font-size:16px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}.mpl-box>h3 small{font-size:12.5px;font-weight:400;color:var(--au-text2)}
.mpl-th,.mpl-tr{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,.8fr) minmax(0,1.1fr) minmax(0,1.2fr) minmax(150px,1fr);gap:12px;align-items:center}
.mpl-th{font-size:12px;color:var(--au-text2);font-weight:600;padding:8px 0}
.mpl-tr{border-top:1px solid var(--au-line);padding:11px 0}.mpl-tr>div{min-width:0}.mpl-tr .lbl{display:none}
.mpl-ad{display:flex;gap:10px;align-items:center;border:0;background:none;padding:0;color:var(--au-text);text-align:right;cursor:pointer;font:inherit;min-width:0;width:100%}
.mpl-ad img,.mpl-ad .ph{width:60px;height:45px;border-radius:8px;object-fit:cover;flex:none;background:rgba(var(--ov),.07)}.mpl-ad span{min-width:0}.mpl-ad b{display:block;font-size:14px}.mpl-ad small{display:block;font-size:12.5px;color:var(--au-text2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mpl-v b{display:block;font-size:14px;font-weight:600}.mpl-v small{display:block;font-size:12.5px;color:var(--au-text2);line-height:1.45}.mpl-v .mk-tag{margin-bottom:3px}
.mpl-next{display:flex;flex-direction:column;align-items:flex-start;gap:5px}.mpl-next .mk-btn{min-height:34px}
.mpl-day{border-top:1px solid var(--au-line);padding:10px 0 4px}.mpl-day>h4{margin:0 0 4px;font-size:14px;font-weight:700}
.mpl-job{display:grid;grid-template-columns:64px 56px minmax(0,1fr) auto;gap:8px 12px;align-items:center;padding:8px 0}.mpl-job>b{font-size:15px;font-variant-numeric:tabular-nums}.mpl-job img,.mpl-job .ph{width:56px;height:42px;border-radius:8px;object-fit:cover;background:rgba(var(--ov),.07)}
.mpl-job strong{display:block;font-size:14px;font-weight:600}.mpl-job p{font-size:12.5px;color:var(--au-text2);line-height:1.5;margin:2px 0 0;overflow-wrap:anywhere}.mpl-job .acts{display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end}
.mpl-tabs{display:flex;gap:6px;flex-wrap:wrap}.mpl-tabs button{border:1px solid var(--au-line2);background:transparent;color:var(--au-text);border-radius:999px;font:inherit;font-size:13px;font-weight:600;min-height:34px;padding:0 13px;cursor:pointer}.mpl-tabs button[aria-pressed=true]{background:var(--au-brand);border-color:transparent;color:#fff}
.mpl-empty{padding:14px 0;color:var(--au-text2);font-size:13.5px}
.mpl-pick{display:flex;flex-direction:column;max-height:290px;overflow:auto;border:1px solid var(--au-line);border-radius:12px;padding:0 12px}
.mpl-pick label{display:grid;grid-template-columns:22px 52px minmax(0,1fr);gap:10px;align-items:center;padding:8px 0;border-top:1px solid var(--au-line);cursor:pointer;font-size:13.5px}.mpl-pick label:first-child{border-top:0}.mpl-pick img,.mpl-pick .ph{width:52px;height:39px;border-radius:7px;object-fit:cover;background:rgba(var(--ov),.07)}.mpl-pick small{display:block;color:var(--au-text2);font-size:12.5px}.mpl-pick label[aria-disabled=true]{cursor:not-allowed;opacity:.6}
.mpl-prev{display:flex;flex-direction:column;border:1px solid var(--au-line);border-radius:12px;padding:2px 12px;font-size:13.5px}.mpl-prev div{display:grid;grid-template-columns:190px minmax(0,1fr);gap:10px;padding:7px 0;border-top:1px solid var(--au-line)}.mpl-prev div:first-child{border-top:0}.mpl-prev b{font-variant-numeric:tabular-nums}
@media(max-width:860px){.mpl-th{display:none}.mpl-tr{grid-template-columns:1fr 1fr;gap:10px 14px;padding:14px 0}.mpl-tr>div:first-child{grid-column:1/-1}.mpl-tr .lbl{display:block;font-size:11.5px;color:var(--au-text3);font-weight:600;margin-bottom:2px}.mpl-next{grid-column:1/-1}.mpl-next .mk-btn{min-height:42px}}
@media(max-width:640px){.mpl-sum{grid-template-columns:1fr 1fr 1fr;gap:8px}.mpl-sum button{padding:11px 12px}.mpl-sum b{font-size:24px}.mpl-sum small{display:none}.mpl-job{grid-template-columns:56px minmax(0,1fr)}.mpl-job img,.mpl-job .ph{display:none}.mpl-job .acts{grid-column:1/-1;justify-content:flex-start}.mpl-prev div{grid-template-columns:1fr}.mpl-box{padding:4px 14px 8px}}
`

/** several properties, one a day (or every two days …): each gets its own request on its own day; the queue keeps the day's cap and the hour between two */
function Series({ Dialog, list, whyOf, busy, err, onClose, onGo }) {
  const [start, setStart] = useState(plus(dayKey(Date.now()), 1)), [every, setEvery] = useState(2), [hour, setHour] = useState(10), [what, setWhat] = useState('repost')
  const rows = list.map(c => { const kind = c.l ? what : 'publish', why = whyOf(kind, c); return { c, kind, why } })
  // one ad a property is ticked at first (the one that went up longest ago, the list's order): a second ad of a property is chosen on purpose
  const [on, setOn] = useState(() => { const seen = new Set(); return rows.filter(r => !r.why && !seen.has(r.c.p.id) && seen.add(r.c.p.id)).map(r => r.c.id) })
  const chosen = rows.filter(r => on.includes(r.c.id) && !r.why), plan = chosen.map((r, i) => ({ ...r, day: plus(start, i * every) }))
  return <Dialog wide title="תזמון סדרה של מודעות" onClose={onClose} onSubmit={() => onGo(plan, hh(hour))}>
    <p className="mk-mute">בוחרים נכסים, וכל אחד עולה ביום משלו. הסדר הוא מהמודעה שעלתה הכי מזמן. אפשר לבטל כל אחת מהן עד שהיא מתחילה.</p>
    <div className="ma-f">
      <label>מתחילים ב<input className="mk-in" type="date" required min={dayKey(Date.now())} value={start} onChange={e => setStart(e.target.value)}/></label>
      <label>כל כמה ימים<select className="mk-in" value={every} onChange={e => setEvery(Number(e.target.value))}>{[1, 2, 3, 4, 7].map(n => <option key={n} value={n}>{n === 1 ? 'כל יום' : n === 2 ? 'כל יומיים' : `כל ${n} ימים`}</option>)}</select></label>
      <label>בשעה<select className="mk-in" value={hour} onChange={e => setHour(Number(e.target.value))}>{AGENT_HOURS.map(x => <option key={x} value={x}>{hh(x)}</option>)}</select></label>
      <label>במודעה שכבר קיימת<select className="mk-in" value={what} onChange={e => setWhat(e.target.value)}><option value="repost">הסרה והעלאה מחדש</option><option value="renew">חידוש בלי מחיקה</option></select></label>
    </div>
    <div className="mpl-pick" role="group" aria-label="נכסים">{rows.map(({ c, kind, why }) => <label key={c.id} aria-disabled={!!why}>
      <input type="checkbox" disabled={!!why} checked={!why && on.includes(c.id)} onChange={e => setOn(e.target.checked ? [...on, c.id] : on.filter(x => x !== c.id))}/>
      {c.p.image ? <img src={pic(c.p.image, 104, 78)} alt="" loading="lazy"/> : <span className="ph"/>}
      <span><b>{c.name}</b><small>{why ? `לא אפשרי: ${why}` : `${KIND[kind]}${c.up ? ` · עלתה לאחרונה ${ago(c.up.day)}` : ''}${c.twins > 1 ? ` · לנכס יש ${c.twins} מודעות פתוחות, ופייסבוק עלולה לחסום את החדשה ככפולה` : ''}`}</small></span></label>)}</div>
    {!!plan.length && <><b>כך זה ייראה</b><div className="mpl-prev">{plan.map(r => <div key={r.c.id}><b>{dayWord(r.day)} ב-{hh(hour)}</b><span>{KIND[r.kind]}: {r.c.name}</span></div>)}</div></>}
    {what === 'repost' && plan.some(r => r.kind === 'repost') && <div className="mk-note red">בהסרה והעלאה מחדש המודעה הישנה נמחקת אחרי שהחדשה נראתה בפייסבוק. אי אפשר לשחזר אותה.</div>}
    <p className="mk-mute">השעה היא הזמן המוקדם ביותר. הפעולה מתבצעת כשמחשב המשרד דולק ו-Chrome פתוח, עד 3 ביום ובהפרש של שעה לפחות.</p>
    {err && <div className="mk-note red" role="alert">{err}</div>}
    <div className="mk-row"><button className="mk-btn pri" disabled={busy || !plan.length}>{busy ? 'שומר…' : plan.length === 1 ? 'לתזמן מודעה אחת' : `לתזמן ${plan.length} מודעות`}</button><button type="button" className="mk-btn" onClick={onClose}>חזרה</button></div>
  </Dialog>
}

export default function MarketPlan({ rf, d, cards, order, name, busy, can, off, lock, Dialog, whyOf, onOpen, onCancel, onEdit, onDate, onDedupe, api, refresh, notes, dialogs }) {
  const [layout, setLayoutRaw] = useState(() => { try { return localStorage.getItem('afik_mk_plan_view') || 'list' } catch { return 'list' } }), setLayout = v => { setLayoutRaw(v); try { localStorage.setItem('afik_mk_plan_view', v) } catch {} }
  const [show, setShow] = useState('all'), [series, setSeries] = useState(false), [sErr, setSErr] = useState(''), [sBusy, setSBusy] = useState(false), [said, setSaid] = useState('')
  const jobs = useMemo(() => (rf.jobs || []).filter(j => !j.sim), [rf])
  const P = id => d.properties.find(p => p.id === id)
  const closed = useMemo(() => jobs.filter(j => j.endedAt && !OPEN.has(j.status)).sort((a, b) => b.endedAt.localeCompare(a.endedAt)), [jobs])
  const recent = closed.filter(j => Date.now() - Date.parse(j.endedAt) < 14 * 864e5), okN = recent.filter(j => outcome(j).key === 'ok').length, badN = recent.filter(j => outcome(j).key === 'bad').length
  const eta = new Map(order.map(x => [x.job.id, x]))

  // every ad (or a property on the market with none): when it last went up, its last action, and what comes next
  const rows = useMemo(() => cards.filter(c => c.l || c.p.onMarket).map(c => {
    const s = c.l ? starts(c.l) : [], st = s[s.length - 1]
    const done = closed.filter(j => j.pid === c.p.id && UP.has(j.kind) && outcome(j).key === 'ok' && (!c.l || !j.ref || j.ref === c.ref || j.kind !== 'renew')).map(j => ({ day: dayKey(j.endedAt), kind: j.kind }))
    const up = [st && { day: st.day, kind: st.kind === 'renew' ? 'renew' : 'new' }, ...done].filter(Boolean).sort((a, b) => b.day.localeCompare(a.day))[0] || null
    // this ad's own action; a repost that made this very ad (its new title); a publish of the property
    const last = closed.find(j => j.pid === c.p.id && j.kind !== 'groups' && (!j.ref || !c.l || j.ref === c.ref || (j.after?.title && j.after.title === c.l.title))) || null
    const q = [c.own, c.grp].filter(Boolean).map(j => eta.get(j.id)).filter(Boolean).sort((a, b) => a.pos - b.pos)[0] || null
    const pr = rf.pilot.on ? rf.pilot.rows.find(r => r.pid === c.p.id && (!r.ref || r.ref === c.ref) && r.day && !r.why) : null
    const twins = d.listings.filter(l => l.pid === c.p.id && ['active', 'pending'].includes(l.status)).length
    return { ...c, name: name(c.p), up, last, q, pr, twins }
  }).sort((a, b) => Number(b.own?.status === 'approval') - Number(a.own?.status === 'approval') || Number(!!b.q) - Number(!!a.q) || (a.q?.pos ?? 0) - (b.q?.pos ?? 0) || (a.up?.day || '0').localeCompare(b.up?.day || '0')), [cards, closed, rf, d.listings, name])

  const goSeries = async (plan, hour) => {
    setSBusy(true); setSErr('')
    const made = [], refused = []
    try {
      for (const r of plan) {
        try {
          const x = await api('market-refresh-now', { kind: r.kind, items: [{ pid: r.c.p.id, ref: r.c.l ? r.c.ref : '' }], at: { day: r.day, hour }, symbolic: r.c.l?.price === 1 || !r.c.p.price })
          if (x.made?.length) made.push(r); else refused.push(`${r.c.name}: ${x.refused?.[0]?.why || 'לא נכנסה'}`)
        } catch (e) { refused.push(`${r.c.name}: ${e.message}`) }
      }
      await refresh()
      if (!made.length) { setSErr(refused.join(' · ') || 'שום מודעה לא נכנסה לתור'); return }
      setSeries(false)
      setSaid(`${made.length === 1 ? 'מודעה אחת תוזמנה' : `${made.length} מודעות תוזמנו`}, מ${dayWord(made[0].day)} עד ${dayWord(made[made.length - 1].day)}.${refused.length ? ` לא נכנסו: ${refused.join(' · ')}` : ''}`)
    } finally { setSBusy(false) }
  }

  const ad = (c, img) => <button type="button" className="mpl-ad" onClick={() => onOpen(c.id)} aria-label={`כל הפרטים: ${c.name}`}>{img ? <img src={pic(img, 120, 90)} alt="" loading="lazy"/> : <span className="ph"/>}<span><b>{c.name}</b><small dir="auto">{c.l?.title || 'אין מודעה במרקטפלייס'}</small></span></button>
  const lastCell = j => { if (!j) return <small>עוד לא בוצעה פעולה</small>; const o = outcome(j); return <><span className={`mk-tag ${o.tone === 'mute' ? '' : o.tone}`}>{o.he}</span><b>{KIND[j.kind] || 'חידוש'}</b><small>{when(j.endedAt)}{o.key === 'bad' && j.note ? ` · ${j.note.length > 90 ? `${j.note.slice(0, 90)}…` : j.note}` : ''}</small></> }
  const nextCell = c => {
    const look = [c.own, c.grp].find(j => j?.status === 'approval')
    if (look) return <><span className="mk-tag amber">מחכה להחלטה שלכם</span><b>{KIND[look.kind]}</b><small>הסוכן לא הצליח לסיים. פתחו את המודעה כדי להחליט</small><button className="mk-btn sm" onClick={() => onOpen(c.id)}>לבדיקה</button></>
    if (c.q) return <><span className={`mk-tag ${c.q.running ? 'amber' : ''}`}>{c.q.running ? 'מתבצעת עכשיו' : `#${c.q.pos} בתור`}</span><b>{KIND[c.q.job.kind]}</b><small>{c.q.running ? 'בדפדפן במשרד' : c.q.at ? when(c.q.at) : 'ממתינה למחשב'}</small></>
    if (c.pr) return <><span className="mk-tag">הטייס האוטומטי</span><b>{pilotWhat[c.pr.kind]}</b><small>{dayWord(c.pr.day)}</small></>
    return <small>לא מתוזמן</small>
  }
  const look = jobs.filter(j => j.status === 'approval')
  const todayN = order.filter(x => x.running || (x.at && dayKey(x.at) === dayKey(Date.now()))).length
  const days = {}
  for (const x of order) { const k = x.running ? 'now' : x.at ? dayKey(x.at) : 'wait'; (days[k] ||= []).push(x) }
  const dayTitle = k => ({ now: 'מתבצע עכשיו', wait: 'ממתין למחשב' })[k] || dayWord(k)
  const dayOrder = Object.keys(days).sort((a, b) => Number(b === 'now') - Number(a === 'now') || a.localeCompare(b))
  const hist = closed.filter(j => show === 'all' || outcome(j).key === show)

  return <div className="ma mpl"><style>{PLAN_CSS}</style>{notes}
    <div aria-live="polite">{said && <div className="ma-job green"><BIcon name="check" size={16}/><span>{said}</span><button className="mk-btn sm" onClick={() => setSaid('')}>סגירה</button></div>}</div>
    <div className="mpl-head"><h3>מה בתור, מה הצליח ומה הבא</h3>
      <div className="mpl-tabs" role="group" aria-label="תצוגה"><button type="button" aria-pressed={layout === 'list'} onClick={() => setLayout('list')}>רשימה</button><button type="button" aria-pressed={layout === 'cal'} onClick={() => setLayout('cal')}><BIcon name="calendar" size={14}/> לוח שנה</button></div>
      <button className="mk-btn pri" title={lock} disabled={off} onClick={() => { setSErr(''); setSeries(true) }}><BIcon name="calendar" size={16}/> תזמון סדרה: מודעה כל יום או יומיים</button></div>

    <div className="mpl-sum">
      <button type="button" onClick={() => document.getElementById('mpl-queue')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}><b><i/>{order.length}</b><strong>ממתינות בתור</strong><small>{look.length ? `ועוד ${look.length === 1 ? 'אחת מחכה' : `${look.length} מחכות`} להחלטה שלכם` : order.length ? `${todayN} מהן היום` : 'שום דבר לא ממתין'}</small></button>
      <button type="button" aria-pressed={show === 'ok'} onClick={() => { setShow(show === 'ok' ? 'all' : 'ok'); document.getElementById('mpl-hist')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}><b><i className="green"/>{okN}</b><strong>הצליחו</strong><small>ב-14 הימים האחרונים</small></button>
      <button type="button" aria-pressed={show === 'bad'} onClick={() => { setShow(show === 'bad' ? 'all' : 'bad'); document.getElementById('mpl-hist')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}><b><i className="red"/>{badN}</b><strong>נכשלו או לא בוצעו</strong><small>ב-14 הימים האחרונים, עם הסיבה</small></button>
    </div>

    {layout === 'cal' && <MarketCalendar cards={cards} closed={closed} order={order} pilot={rf.pilot.on ? rf.pilot.rows : []} P={P} name={name} onOpen={onOpen} onEdit={onEdit} onCancel={onCancel} onDate={onDate} onDedupe={onDedupe} can={can && !off} busy={busy}
      onMove={async (j, at) => { try { const r = await api('market-refresh-action', { op: 'job', id: j.id, do: 'move', at }); await refresh(); return r } catch (e) { return { error: e.message } } }}/>}
    {layout === 'list' && <>
    <section className="mpl-box" aria-label="כל המודעות"><h3>כל המודעות <small>{rows.length} · מה שמחכה להחלטה ומה שבתור קודם, אחר כך מי שעלתה הכי מזמן</small></h3>
      <div className="mpl-th" aria-hidden="true"><span>מודעה</span><span>עלתה לאחרונה</span><span>מצב בפייסבוק</span><span>הפעולה האחרונה</span><span>הפעולה הבאה</span></div>
      {rows.map(c => <div className="mpl-tr" key={c.id}>
        <div>{ad(c, c.p.image)}</div>
        <div className="mpl-v"><span className="lbl">עלתה לאחרונה</span>{c.up ? <><b>{short(c.up.day)}</b><small>{ago(c.up.day)} · {c.up.kind === 'renew' ? 'חידוש' : c.up.kind === 'new' ? 'מודעה חדשה' : KIND[c.up.kind]}</small></> : <small>{c.l ? 'לא ידוע' : 'אין מודעה'}</small>}</div>
        <div className="mpl-v"><span className="lbl">מצב בפייסבוק</span><span className={`mk-tag ${STATE[c.state].tone === 'mute' ? '' : STATE[c.state].tone}`}>{STATE[c.state].he}</span>{c.twins > 1 && <small>{c.twins} מודעות פתוחות לנכס</small>}</div>
        <div className="mpl-v"><span className="lbl">הפעולה האחרונה</span>{lastCell(c.last)}</div>
        <div className="mpl-v mpl-next"><span className="lbl">הפעולה הבאה</span>{nextCell(c)}
          {!c.q && !c.own && c.twins > 1 && c.p.onMarket && <button className="mk-btn sm" title={lock} disabled={off} onClick={() => onDedupe(c)}><BIcon name="copy" size={14}/> מחיקת הכפולה</button>}
          {!c.q && !c.own && !(c.twins > 1 && c.p.onMarket) && <button className="mk-btn sm" title={lock} disabled={off || !!whyOf(c.l ? 'repost' : 'publish', c)} onClick={() => onDate(c)}><BIcon name="calendar" size={14}/> תזמון</button>}
          {c.q && c.q.job.status === 'waiting' && <button className="mk-btn sm" disabled={busy || !can} title={lock} onClick={() => onCancel(c.q.job)}>ביטול</button>}</div>
      </div>)}
      {!rows.length && <p className="mpl-empty">אין נכסים בשיווק ואין מודעות פתוחות.</p>}
    </section>

    <section className="mpl-box" id="mpl-queue" aria-label="התור"><h3>בתור <small>{order.length ? 'לפי הסדר שבו יתבצעו. השעות הן הערכה' : ''}</small></h3>
      {!!look.length && <div className="mpl-day"><h4>מחכה להחלטה שלכם</h4>{look.map(j => { const p = P(j.pid), c = cards.find(z => [z.own, z.grp].some(x => x?.id === j.id)) || cards.find(z => z.p.id === j.pid); return <div className="mpl-job" key={j.id}>
        <b><BIcon name="alert" size={16}/></b>{p?.image ? <img src={pic(p.image, 112, 84)} alt="" loading="lazy"/> : <span className="ph"/>}
        <div style={{ minWidth: 0 }}><strong>{KIND[j.kind] || 'חידוש'}: {name(p) || 'פריט אישי'}</strong><p>{j.note || 'הסוכן לא הצליח לאמת את התוצאה בפייסבוק.'}</p></div>
        <span className="acts"><span className="mk-tag amber">מחכה להחלטה</span>{onEdit && ['publish', 'repost'].includes(j.kind) && /תמונה/.test(j.note || '') && <button className="mk-btn sm" disabled={busy} onClick={() => onEdit(j)}><BIcon name="image" size={14}/> החלפת תמונות</button>}{c && <button className="mk-btn sm" onClick={() => onOpen(c.id)}>לבדיקה</button>}</span></div> })}</div>}
      {!order.length && !look.length && <p className="mpl-empty">אין פעולות בתור. "תזמון" בשורה של מודעה, או "תזמון סדרה" למעלה, מכניסים לכאן.</p>}
      {dayOrder.map(k => <div className="mpl-day" key={k}><h4>{dayTitle(k)}</h4>{days[k].map(x => { const j = x.job, p = P(j.pid); return <div className="mpl-job" key={j.id}>
        <b>{x.running ? <BIcon name="refresh" size={16}/> : x.at && k !== 'look' ? clock(x.at) : `#${x.pos}`}</b>
        {p?.image ? <img src={pic(p.image, 112, 84)} alt="" loading="lazy"/> : <span className="ph"/>}
        <div style={{ minWidth: 0 }}><strong>{KIND[j.kind] || 'חידוש'}: {name(p) || (j.pid ? 'נכס שהוסר' : `פריט אישי · ${j.title || ''}`)}</strong><p>מקום {x.pos} בתור · {SOURCE_LABELS[jobSource(j)]}</p></div>
        <span className="acts"><span className={`mk-tag ${x.running ? 'amber' : ''}`}>{x.running ? 'מתבצעת' : 'ממתינה'}</span>
          {j.status === 'waiting' && onEdit && ['publish', 'repost'].includes(j.kind) && j.manual && <button className="mk-btn sm" disabled={busy} onClick={() => onEdit(j)}><BIcon name="pencil" size={14}/> עריכה</button>}
          {j.status === 'waiting' && <button className="mk-btn sm" disabled={busy || !can} title={lock} onClick={() => onCancel(j)}>ביטול</button>}
</span>
      </div> })}</div>)}
      {rf.pilot.on && [...new Set(rf.pilot.rows.map(r => !r.job && !r.why && r.day).filter(Boolean))].sort().map(k => <div className="mpl-day" key={`p${k}`}><h4>{dayWord(k)}, מתוכנן בטייס האוטומטי</h4>{rf.pilot.rows.filter(r => r.day === k && !r.job && !r.why).map(r => { const p = P(r.pid); return <div className="mpl-job" key={r.pid + r.ref}><b/>{p?.image ? <img src={pic(p.image, 112, 84)} alt="" loading="lazy"/> : <span className="ph"/>}<div style={{ minWidth: 0 }}><strong>{pilotWhat[r.kind]}: {name(p)}</strong>{r.title && <p><bdi>{r.title}</bdi></p>}</div><span className="acts"><span className="mk-tag">עוד לא בתור</span></span></div> })}</div>)}
    </section>

    </>}
    <section className="mpl-box" id="mpl-hist" aria-label="מה בוצע"><h3>מה בוצע <small>{closed.length} הפעולות האחרונות, עם התוצאה והסיבה</small></h3>
      <div className="mpl-tabs" role="group" aria-label="סינון לפי תוצאה">{[['all', 'הכול', closed.length], ['ok', 'הצליחו', closed.filter(j => outcome(j).key === 'ok').length], ['bad', 'נכשלו או לא בוצעו', closed.filter(j => outcome(j).key === 'bad').length], ['cancel', 'בוטלו', closed.filter(j => outcome(j).key === 'cancel').length]].map(([k, he, n]) => <button key={k} aria-pressed={show === k} onClick={() => setShow(k)}>{he} <b>{n}</b></button>)}</div>
      {!hist.length && <p className="mpl-empty">אין פעולות כאלה.</p>}
      {hist.map(j => { const p = P(j.pid), o = outcome(j); return <div className="mpl-job" key={j.id}>
        <b style={{ fontSize: 13.5 }}>{short(dayKey(j.endedAt))}<br/><small className="mk-mute">{clock(j.endedAt)}</small></b>
        {p?.image ? <img src={pic(p.image, 112, 84)} alt="" loading="lazy"/> : <span className="ph"/>}
        <div style={{ minWidth: 0 }}><strong>{KIND[j.kind] || 'חידוש'}: {name(p) || (j.pid ? 'נכס שהוסר' : `פריט אישי · ${j.title || ''}`)}</strong>{(j.note || j.decision) && <p>{j.note || j.decision}</p>}</div>
        <span className="acts"><span className={`mk-tag ${o.tone === 'mute' ? '' : o.tone}`}>{o.he}</span></span>
      </div> })}
    </section>

    {series && <Series Dialog={Dialog} list={rows.filter(c => c.p.onMarket && !c.q && !c.own)} whyOf={whyOf} busy={sBusy} err={sErr} onClose={() => setSeries(false)} onGo={goSeries}/>}
    {dialogs}
  </div>
}
