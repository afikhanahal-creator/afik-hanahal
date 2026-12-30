// "מרקטפלייס": scheduling in place (2026-12-30 — the office: "let me schedule easily"). Opens under the ad's own row, not in a window: what will happen,
// which day, and which of the day's three moments. A moment somebody already took says whose it is, so nothing is refused after the fact, and the
// button says the exact day and hour. The same panel moves a request that already waits. Rules: lib/market-lineup.js (daysAhead, moments).
import { useState } from 'react'
import { BIcon } from './brandIcons.jsx'
import WhenPicker, { firstSlot } from './MarketWhen.jsx'
import { dayWord } from './MarketPilot.jsx'
import { moments, freeMoments } from '../lib/market-lineup.js'

export const SCHEDULE_CSS = `
.msc{display:flex;flex-direction:column;gap:16px;padding:16px 18px 18px;border-top:1px solid var(--au-line);background:rgba(var(--brand-rgb),.045)}
.msc-l{display:flex;flex-direction:column;gap:8px;min-width:0}.msc-l>span{font-size:13px;font-weight:600;color:var(--au-text2)}
.msc-k{display:flex;gap:8px;flex-wrap:wrap}.msc-k button{flex:1 1 220px;max-width:380px;text-align:right;padding:10px 14px;border:1px solid var(--au-line2);border-radius:12px;background:var(--au-pop);color:var(--au-text);font:inherit;cursor:pointer}.msc-k b{display:block;font-size:14.5px}.msc-k small{display:block;margin-top:2px;font-size:12.5px;line-height:1.45;color:var(--au-text2)}
.msc button[aria-pressed=true]{border-color:var(--au-brand);background:var(--au-brand);color:#fff}.msc button[aria-pressed=true] small{color:inherit}
.msc button:disabled{opacity:.55;cursor:not-allowed}.msc button:focus-visible{outline:2px solid var(--au-brand);outline-offset:2px}
.msc-d{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(76px,1fr);gap:6px;overflow-x:auto;padding:3px;margin:-3px;scrollbar-width:thin}
.msc-d button{display:flex;flex-direction:column;align-items:center;gap:1px;padding:8px 4px;min-height:62px;border:1px solid var(--au-line2);border-radius:12px;background:var(--au-pop);color:var(--au-text);font:inherit;cursor:pointer}.msc-d b{font-size:14.5px;font-variant-numeric:tabular-nums;white-space:nowrap}.msc-d small{font-size:12px;color:var(--au-text2);white-space:nowrap}
.msc-m{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;max-width:640px}.msc-m button{display:flex;flex-direction:column;gap:1px;align-items:flex-start;text-align:right;min-height:58px;padding:9px 12px;border:1px solid var(--au-line2);border-radius:12px;background:var(--au-pop);color:var(--au-text);font:inherit;cursor:pointer;min-width:0}.msc-m b{font-size:16px;font-variant-numeric:tabular-nums}.msc-m small{font-size:12.5px;color:var(--au-text2);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.msc-w{margin:0;font-size:13.5px;line-height:1.55;color:var(--au-text);max-width:72ch}.msc-w.red{color:var(--au-red-text)}
.msc-a{display:flex;gap:10px;flex-wrap:wrap;align-items:center}.msc-a .mk-btn{min-height:44px;padding:0 18px;font-size:14.5px}
@media(max-width:640px){.msc{padding:14px 12px 16px}.msc-k button{flex:1 1 100%;max-width:none}.msc-m small{white-space:normal}.msc-a .pri{flex:1 1 100%}.msc-a .mk-btn{flex:1 1 auto}}
`
const WD = k => new Date(`${k}T12:00:00Z`).toLocaleDateString('he-IL', { weekday: 'short', timeZone: 'UTC' })
const short = k => k.split('-').reverse().map(Number).slice(0, 2).join('.')
const on = k => `ל${dayWord(k)}`

/** kinds = [{ k, he, sub, why, warn, go }] (one or two); job = the request that is moved; nameOf(item) = whose a taken moment is */
export default function MarketSchedule({ kinds = [], days, job = null, start = null, busy, nameOf, onGo, onClose }) {
  const free = freeMoments(days), ok = kinds.filter(k => !k.why), [kind, setKind] = useState(ok[0]?.k || '')
  const [pick, setPick] = useState(() => start || free[0] || null), [far, setFar] = useState(!free.length ? firstSlot() : null), [day, setDay] = useState(pick?.day || days[0]?.day)
  const [err, setErr] = useState(''), [go, setGo] = useState(false)
  const k = kinds.find(x => x.k === kind), ms = moments(days.find(d => d.day === day) || days[0]), at = far || (pick && { day: pick.day, hour: pick.due }), shown = far ? far.hour : pick?.at
  const toDay = d => { setDay(d.day); const m = moments(d).find(x => x.free); setPick(m || null) }
  const save = async () => { setGo(true); setErr(''); const r = await onGo(kind, at); if (r?.error) { setErr(r.error); setGo(false) } }
  return <div className="msc" role="group" aria-label={job ? 'שינוי מועד' : 'תזמון'}>
    {!job && kinds.length > 1 && <div className="msc-l"><span>איך היא עולה שוב?</span><div className="msc-k" role="group" aria-label="איך היא עולה שוב">{kinds.map(x => <button type="button" key={x.k} aria-pressed={kind === x.k} disabled={!!x.why} onClick={() => setKind(x.k)}><b>{x.he}</b><small>{x.why || x.sub}</small></button>)}</div></div>}
    {k?.warn && <p className="msc-w red"><b>{k.warn}</b></p>}
    {!far && <>
      <div className="msc-l"><span>באיזה יום?</span><div className="msc-d" role="group" aria-label="יום">{days.map(d => { const f = moments(d).filter(m => m.free).length, w = dayWord(d.day); return <button type="button" key={d.day} aria-pressed={day === d.day} disabled={!f} onClick={() => toDay(d)}><b>{['היום', 'מחר'].includes(w) ? w : `${WD(d.day)} ${short(d.day)}`}</b><small>{f ? (f === 1 ? 'מועד פנוי אחד' : `${f} פנויים`) : 'מלא'}</small></button> })}</div></div>
      <div className="msc-l"><span>באיזו שעה?</span><div className="msc-m" role="group" aria-label="שעה">{ms.map(m => <button type="button" key={m.at} aria-pressed={pick?.day === m.day && pick?.at === m.at} disabled={!m.free} onClick={() => setPick(m)}><b>{m.at}</b><small>{m.free ? 'פנוי' : m.past && !m.items.length ? 'כבר עבר' : m.items.length ? nameOf(m.items[0]) : 'היום מלא'}</small></button>)}</div></div></>}
    {far && <WhenPicker day={far.day} hour={far.hour} onChange={setFar}/>}
    <p className="msc-w">המחשב במשרד מבצע את זה, ולכן הוא צריך להיות דלוק עם Chrome פתוח.{!job && k?.k !== 'renew' ? ' את הטקסט והתמונות אפשר לערוך אחרי התזמון.' : ''}</p>
    {err && <div className="mk-note red" role="alert">{err}</div>}
    <div className="msc-a"><button type="button" className="mk-btn pri" disabled={busy || go || !at || (!job && !kind)} onClick={save}><BIcon name="calendar" size={16}/> {go ? 'שומר…' : at ? `${job ? 'להעביר' : k?.go || 'לתזמן'} ${on(at.day)}, ${shown}` : 'בוחרים מועד'}</button>
      <button type="button" className="mk-btn" onClick={onClose}>ביטול</button>
      <button type="button" className="ma-more" onClick={() => setFar(far ? null : firstSlot())}>{far && free.length ? 'חזרה למועדים הקרובים' : far ? '' : 'תאריך או שעה אחרים'}</button></div>
  </div>
}
