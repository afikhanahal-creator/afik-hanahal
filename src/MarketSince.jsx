// "מרקטפלייס" → clicks since the ad got its newest date (stage 6, rules lib/market-since.js): a line on every ad's card, and the table in "ביצועים".
import { useState } from 'react'
import { ADVICE } from '../lib/market-since.js'

const d = x => (x ? x.split('-').reverse().map(Number).slice(0, 2).join('.') : '')
const UP = { new: 'עלתה', renew: 'חודשה' }
const span = b => (b.from === b.to ? d(b.to) : `${d(b.from)} עד ${d(b.to)}`)
const days = n => (n === 1 ? 'יום אחד' : `${n} ימים`)
const fresh = n => (n === 1 ? 'לחיצה חדשה אחת' : n ? `${n} לחיצות חדשות` : 'בלי לחיצות חדשות')
export const SINCE_CSS = `
.ms{display:flex;gap:8px 18px;flex-wrap:wrap;align-items:flex-end;border-radius:10px;background:rgba(var(--ov),.04);padding:9px 12px}.ms-n b{display:block;font-size:20px;line-height:1.2}.ms-n span{font-size:12.5px;color:var(--au-text2)}
.ms-bars{display:flex;gap:2px;align-items:flex-end;height:44px;flex:0 1 auto;max-width:100%}.ms-bars button{display:flex;align-items:flex-end;width:13px;height:44px;border:0;padding:0;background:none;cursor:default;border-bottom:1px solid var(--au-line2)}.ms-bars i{display:block;width:100%;background:var(--au-brand);border-radius:4px 4px 0 0}.ms-bars button:hover i,.ms-bars button:focus i{filter:brightness(1.25)}
.ms-tip{font-size:12.5px;color:var(--au-text2);flex-basis:100%;min-height:18px}
`
/** each bar is what was new between two readings; the text under it says which days, also for a finger or a keyboard */
export function Bars({ bars, quiet = false }) {
  const [on, setOn] = useState(null), list = bars.slice(-30), max = Math.max(1, ...list.map(b => b.v)), b = list[on]
  if (list.length < 2) return null
  return <><div className="ms-bars" onMouseLeave={() => setOn(null)}>{list.map((x, i) => <button type="button" key={x.to} aria-label={`${span(x)}: ${fresh(x.v)}`} onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)} onClick={() => setOn(i)} title={`${span(x)}: ${fresh(x.v)}`}><i style={{ height: `${x.v ? Math.max(6, (x.v / max) * 100) : 0}%` }}/></button>)}</div>
    {!quiet && <span className="ms-tip">{b ? `${span(b)}: ${fresh(b.v)}` : 'כל עמודה: הלחיצות החדשות בין שתי קריאות. מימין לשמאל, מהישן לחדש.'}</span>}</>
}
const change = s => (s.before && s.perDay != null ? `לפני ${s.kind === 'renew' ? 'החידוש' : 'ההעלאה מחדש'}: ${s.before.perDay} ביום` : '')

/** on the ad's card */
export function Since({ row }) {
  const s = row?.s
  if (!s) return null
  const head = `${UP[s.kind]} ב-${d(s.day)}`
  if (s.total == null && !s.recent) return <p className="mk-mute">{head}. {s.knownOn ? `הלחיצות מאז יהיו ידועות מ-${d(s.knownOn)}.` : 'הלחיצות עוד לא נקראו מפייסבוק.'}</p>
  return <div className="ms">
    <div className="ms-n"><b>{s.total ?? s.recent.v}</b><span>{s.total != null ? `לחיצות מאז ש${UP[s.kind]} ב-${d(s.day)}` : `לחיצות ב-${s.recent.days} הימים האחרונים`}</span></div>
    <div className="ms-n"><b>{s.perDay}</b><span>בממוצע ליום</span></div>
    {s.last && s.bars.length > 1 && <div className="ms-n"><b>{s.last.v}</b><span>חדשות, {span(s.last)}</span></div>}
    <Bars bars={s.bars}/>
    {change(s) && <span className="ms-tip">{change(s)}</span>}
  </div>
}

/** "ביצועים": every open ad, the best first or the weakest first */
export function SinceTable({ rows, name, prop }) {
  const [weak, setWeak] = useState(false)
  const list = [...rows].filter(r => r.s).sort((a, b) => (a.s.perDay == null) - (b.s.perDay == null) || (weak ? a.s.perDay - b.s.perDay : b.s.perDay - a.s.perDay))
  return <section className="mk-card"><style>{SINCE_CSS}</style>
    <div className="mk-row"><h3>לחיצות מאז שהמודעה עלתה</h3><span className="mk-sp"/><button className="mk-btn sm" onClick={() => setWeak(!weak)}>{weak ? 'החזקות קודם' : 'החלשות קודם'}</button></div>
    <p className="mk-mute">הספירה מתחילה מהתאריך החדש של המודעה, גם אחרי חידוש או העלאה מחדש. המספרים נקראים מפייסבוק פעם ביום. אחרי 30 יום פייסבוק מציגה רק את 30 הימים האחרונים.</p>
    {!list.length ? <p className="mk-mute">אין מודעות פתוחות.</p> : <div className="mk-wrap"><table className="mk-tbl" style={{ minWidth: 900 }}>
      <thead><tr><th>מודעה</th><th>עלתה</th><th>ימים באוויר</th><th>לחיצות מאז</th><th>ליום</th><th>חדשות בקריאה האחרונה</th><th>לפני הרענון, ליום</th><th>מצב</th></tr></thead>
      <tbody>{list.map(({ ref, pid, title, s, advice }) => { const a = ADVICE[advice]; return <tr key={ref}>
        <td><b>{name(prop[pid])}</b><br/><bdi className="mk-mute">{title}</bdi></td><td>{d(s.day)}{s.kind === 'renew' && <><br/><span className="mk-mute">חידוש</span></>}</td><td>{days(s.age + 1)}</td>
        <td>{s.total ?? (s.recent ? <>{s.recent.v}<br/><span className="mk-mute">ב-{s.recent.days} ימים אחרונים</span></> : <span className="mk-mute">{s.knownOn ? `ידוע מ-${d(s.knownOn)}` : 'לא נקרא'}</span>)}</td>
        <td><b>{s.perDay ?? ''}</b></td><td>{s.last ? <>{s.last.v}<br/><span className="mk-mute">{span(s.last)}</span></> : ''}</td><td>{s.before ? s.before.perDay : ''}</td>
        <td><span className={`mk-tag ${a.tone}`}>{a.he}</span>{a.tip && <><br/><span className="mk-mute">{a.tip}</span></>}</td></tr> })}</tbody></table></div>}
    <p className="mk-mute">"חלשה" או "טובה" הן לעומת שאר המודעות שלנו, לפי ממוצע לחיצות ליום.</p>
  </section>
}
