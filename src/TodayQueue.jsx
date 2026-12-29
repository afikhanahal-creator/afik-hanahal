// "מה מחכה לך היום", the first thing on the admin's home: tasks that passed or are due today and people waiting for an answer on
// WhatsApp, each with what to do and a call in one tap. Rule: todayQueue() in lib/follow-up.js. Admin tokens only.
import { useEffect, useMemo, useState } from 'react'
import WaFace from './WaFace.jsx'
import { BIcon } from './brandIcons.jsx'
import { todayQueue, describeDue, defaultFollowUpText, updateTasks } from '../lib/follow-up.js'
import { useWaiting } from './lib/waWaiting.js'
import { shortAgo } from './MobileLeads.jsx'
import { leadProject } from './lib/leadFields.js'

const L = (lang, he, en) => (lang === 'en' ? en : he)
const tail9 = p => String(p || '').replace(/\D/g, '').slice(-9)
const CSS = `
.tq{background:var(--au-card-solid,var(--au-pop));border:1px solid var(--au-line);border-radius:16px;overflow:hidden}
.tq-h{display:flex;align-items:center;gap:8px 12px;flex-wrap:wrap;padding:16px 18px 12px}
.tq-h h2{margin:0;font-size:17px;font-weight:700;color:var(--au-text);flex:1 1 170px}
.tq-c{display:flex;gap:6px;flex-wrap:wrap}
.tq-c button{min-width:0;min-height:0;height:34px;padding:0 12px;border-radius:999px;border:1px solid var(--au-line2,var(--au-line));background:none;color:var(--au-text2);font:inherit;font-size:13px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
.tq-c button:hover{border-color:rgba(var(--brand-rgb),.45);color:var(--au-text)}
.tq-c b{font-size:14px;font-weight:700;color:var(--au-text);font-feature-settings:'tnum'}
.tq-c .late,.tq-c .late b{color:var(--au-red-text)}
.tq ul{list-style:none;margin:0;padding:0}
.tq li{display:flex;align-items:center;gap:12px;padding:10px 18px;border-top:1px solid var(--au-line);min-height:64px;box-sizing:border-box}
.tq-o{flex:1;min-width:0;min-height:44px;padding:0;border:none;background:none;color:inherit;font:inherit;text-align:start;cursor:pointer;display:flex;flex-direction:column;justify-content:center;gap:2px}
.tq-o b{font-size:15px;font-weight:600;color:var(--au-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}
.tq-o b small{font-size:12.5px;font-weight:400;color:var(--au-text3);margin-inline-start:6px}
.tq-o span{font-size:13px;line-height:1.4;color:var(--au-text2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}
.tq-o em{font-style:normal;font-weight:600;color:var(--au-amber-text)}.tq-o em.late{color:var(--au-red-text)}.tq-o em.wa{color:var(--au-green-text)}
.tq-f{width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:600;background:rgba(var(--brand-rgb),.12);color:var(--au-brand-text)}
.tq-a{flex:none;min-width:0;min-height:0;width:42px;height:42px;padding:0;border-radius:50%;border:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;color:var(--au-brand-text);background:rgba(var(--brand-rgb),.1)}
.tq-a.ok{background:none;border:1.5px solid var(--au-line2,var(--au-line));color:var(--au-text3)}
.tq-a.ok:hover{border-color:#2F8A5F;color:var(--au-green-text)}
.tq-a.wa{color:var(--au-green-text);background:rgba(47,138,95,.12)}
.tq-n{padding:4px 18px 18px;font-size:14px;line-height:1.55;color:var(--au-text2)}
@media (max-width:640px){.tq-h{padding:14px 14px 10px}.tq li{padding:9px 14px;gap:9px}.tq-o span{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.tq-o b small{display:none}.tq-n{padding:0 14px 16px}}
`
export default function TodayQueue({ leads, lang = 'he', onOpen, onChat, onUpdate, onFollowUps, onChats, max = 5 }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 60e3); return () => clearInterval(t) }, [])
  const q = useMemo(() => todayQueue(leads, now), [leads, now])
  const waiting = useWaiting()
  const people = useMemo(() => {
    const by = new Map(); for (const l of leads) { const k = tail9(l.phone); if (k.length === 9 && !by.has(k)) by.set(k, l) }
    return [...waiting.map.values()].map(w => ({ w, lead: by.get(tail9(w.phone)) })).filter(x => x.lead).sort((a, b) => a.w.ts - b.w.ts)
  }, [waiting, leads])
  // tasks first; the longest-waiting people always keep at least two of the rows
  const wn = Math.min(people.length, Math.max(2, max - q.items.length)), items = q.items.slice(0, max - Math.min(wn, 2)), busy = new Set(items.map(x => String(x.lead.id)))
  const wait = people.filter(x => !busy.has(String(x.lead.id))).slice(0, Math.max(0, max - items.length))
  const done = x => onUpdate(x.lead.id, updateTasks(x.lead, x.lead.tasks.map(t => (t.id === x.task.id ? { ...t, done: true, doneAt: Date.now() } : t))))
  const face = l => <WaFace phone={l.phone} lead={l} name={l.name} size={40} lang={lang} zoom={false}><span className="tq-f">{String(l.name || '?').trim().charAt(0)}</span></WaFace>
  const who = l => <b><bdi>{l.name || L(lang, 'ליד בלי שם', 'No name')}</bdi>{leadProject(l) && <small><bdi>{leadProject(l)}</bdi></small>}</b>
  return (
    <div className="tq" role="region" aria-label={L(lang, 'מה מחכה לך היום', 'Waiting for you today')}>
      <style>{CSS}</style>
      <header className="tq-h">
        <h2>{L(lang, 'מה מחכה לך היום', 'Waiting for you today')}</h2>
        <div className="tq-c">
          {q.late > 0 && <button type="button" className="late" onClick={onFollowUps}><b>{q.late}</b>{L(lang, 'לא בוצעו בזמן', 'missed')}</button>}
          {q.today > 0 && <button type="button" onClick={onFollowUps}><b>{q.today}</b>{L(lang, 'להמשך היום', 'later today')}</button>}
          {people.length > 0 && <button type="button" onClick={onChats}><b>{people.length}</b>{L(lang, 'מחכים לתשובה', 'waiting for a reply')}</button>}
        </div>
      </header>
      {!items.length && !wait.length && <div className="tq-n">{q.late ? L(lang, 'להיום אין משימות. יש משימות ישנות שלא סומנו כבוצעו.', 'Nothing for today. Some older tasks were never marked done.') : L(lang, 'אין משימות פתוחות להיום ואף אחד לא מחכה לתשובה.', 'No open tasks for today and nobody is waiting for a reply.')}</div>}
      <ul>
        {items.map(x => (
          <li key={x.key}>{face(x.lead)}
            <button type="button" className="tq-o" onClick={() => onOpen(x.lead)}>{who(x.lead)}<span><em className={x.past ? 'late' : ''}>{describeDue(x.task.due, { now, lang })}</em> · {x.task.text || defaultFollowUpText(x.lead, lang)}</span></button>
            <button type="button" className="tq-a ok" onClick={() => done(x)} aria-label={L(lang, `סימון כבוצע: ${x.lead.name || ''}`, `Mark done: ${x.lead.name || ''}`)} title={L(lang, 'סימון כבוצע', 'Mark done')}><BIcon name="check" size={18}/></button>
            {x.lead.phone && <a className="tq-a" href={`tel:${x.lead.phone}`} aria-label={L(lang, `התקשרות ל${x.lead.name || ''}`, `Call ${x.lead.name || ''}`)}><BIcon name="phone" size={18}/></a>}
          </li>
        ))}
        {wait.map(({ w, lead }) => (
          <li key={`w${lead.id}`}>{face(lead)}
            <button type="button" className="tq-o" onClick={() => onOpen(lead)}>{who(lead)}<span><em className="wa">{L(lang, 'מחכה לתשובה', 'Waiting')}</em> · {shortAgo(w.ts, now, lang)}{w.text ? ` · ${w.text}` : ''}</span></button>
            <button type="button" className="tq-a wa" onClick={() => onChat(lead)} aria-label={L(lang, `תשובה בוואטסאפ ל${lead.name || ''}`, `Reply to ${lead.name || ''}`)}><BIcon name="chat" size={18}/></button>
          </li>
        ))}
      </ul>
    </div>
  )
}
