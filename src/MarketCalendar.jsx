// "מרקטפלייס" → "לוח זמנים" → "לוח שנה" (2026-12-20 — the office: "a calendar where I see when every ad went up and when every future ad is
// scheduled, a much easier picture to organise everything"). A month: every day with what happened on it (an ad went up — new or renewed —, an
// action that failed, an ad deleted) and what will happen (the queue at its expected time, the autopilot's days). A click opens the ad. On a phone
// the month is a list of the days that have something. Nothing here asks the server for more: it draws what the schedule tab already has.
import { useMemo, useState } from 'react'
import { BIcon } from './brandIcons.jsx'
import { KIND } from '../lib/market-now.js'
import { starts } from '../lib/market-since.js'
import { pilotWhat } from '../lib/market-pilot.js'

const TZ = { timeZone: 'Asia/Jerusalem' }
const dayKey = t => new Intl.DateTimeFormat('en-CA', TZ).format(new Date(t))
const clock = iso => new Date(iso).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', ...TZ })
const pic = (u, w, h) => `https://wsrv.nl/?url=${encodeURIComponent(u)}&w=${w}&h=${h}&fit=cover&output=webp`
const WEEK = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳']
// one look per kind of event: a past fact, or a plan
export const EV = {
  up: { he: 'עלתה', many: 'עלו', tone: 'green', icon: 'upload' }, renew: { he: 'חודשה', many: 'חודשו', tone: 'teal', icon: 'refresh' },
  queue: { he: 'מתוזמנת', many: 'מתוזמנות', tone: 'brand', icon: 'clock' }, pilot: { he: 'טייס אוטומטי', many: 'בטייס האוטומטי', tone: 'brand', icon: 'calendar' },
  failed: { he: 'נכשלה', many: 'נכשלו', tone: 'red', icon: 'alert' }, removed: { he: 'נמחקה', many: 'נמחקו', tone: 'mute', icon: 'trash' },
}
const KINDS = Object.keys(EV)

export const CAL_CSS = `
.mcal{display:flex;flex-direction:column;gap:14px}
.mcal-top{display:flex;gap:12px 18px;align-items:center;flex-wrap:wrap;border:1px solid var(--au-line);border-radius:16px;background:var(--au-s1);padding:12px 14px}
.mcal-mon{display:flex;align-items:center;gap:4px}.mcal-mon h3{font-size:19px;font-weight:700;min-width:150px;text-align:center;letter-spacing:-.01em}
.mcal-nav{width:36px;height:36px;border-radius:10px;border:0;background:rgba(var(--ov),.06);color:var(--au-text);cursor:pointer;display:flex;align-items:center;justify-content:center}
.mcal-today{border:1px solid var(--au-line2);background:transparent;color:var(--au-text);border-radius:10px;min-height:36px;padding:0 12px;font:inherit;font-size:13px;font-weight:600;cursor:pointer}.mcal-today:disabled{opacity:.45;cursor:default}
.mcal-filt{display:flex;gap:6px;flex-wrap:wrap;margin-inline-start:auto}
.mcal-f{display:inline-flex;align-items:center;gap:7px;border:1px solid var(--au-line2);background:transparent;color:var(--au-text);border-radius:999px;min-height:34px;padding:0 12px;font:inherit;font-size:13px;font-weight:600;cursor:pointer}
.mcal-f b{font-variant-numeric:tabular-nums;font-weight:700}.mcal-f[aria-pressed=false]{color:var(--au-text3);border-style:dashed}.mcal-f[aria-pressed=false] .mcal-dot{opacity:.35}
.mcal-dot{width:8px;height:8px;border-radius:50%;flex:none;background:var(--au-text3)}.mcal-dot.green{background:#2F8A5F}.mcal-dot.teal{background:#3E8E9C}.mcal-dot.red{background:#B4453F}.mcal-dot.brand{background:var(--au-brand)}.mcal-dot.mute{background:var(--au-text3)}
.mcal-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));border:1px solid var(--au-line);border-radius:16px;overflow:hidden;background:var(--au-s1)}
.mcal-wd{font-size:12px;font-weight:600;color:var(--au-text3);padding:10px 10px 8px;text-align:right}
.mcal-day{min-height:112px;border-top:1px solid var(--au-line);border-inline-start:1px solid var(--au-line);padding:7px 6px 8px;display:flex;flex-direction:column;gap:3px;min-width:0}
.mcal-day:nth-child(7n+8){border-inline-start:0}.mcal-day.sat{background:rgba(var(--ov),.025)}.mcal-day.out{background:rgba(var(--ov),.04)}.mcal-day.out>*{opacity:.45}
.mcal-n{display:flex;align-items:center;justify-content:flex-start;height:24px;margin-bottom:2px}.mcal-n b{font-size:13px;font-weight:600;font-variant-numeric:tabular-nums;min-width:24px;height:24px;display:inline-flex;align-items:center;justify-content:center;border-radius:12px;color:var(--au-text2)}
.mcal-day.has .mcal-n b{color:var(--au-text);font-weight:700}.mcal-day.today .mcal-n b{background:var(--au-brand);color:#fff}.mcal-day.today{background:rgba(var(--brand-rgb),.05)}
.mcal-ev{display:flex;align-items:center;gap:6px;width:100%;border:0;border-radius:7px;padding:4px 7px;font:inherit;font-size:12px;line-height:1.3;text-align:right;cursor:pointer;color:var(--au-text);background:rgba(var(--ov),.055);min-width:0;min-height:24px}
.mcal-ev>span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}.mcal-ev time{font-weight:700;font-variant-numeric:tabular-nums;flex:none}
.mcal-ev.green{background:rgba(47,138,95,.12)}.mcal-ev.teal{background:rgba(62,142,156,.13)}.mcal-ev.red{background:rgba(180,69,63,.11)}.mcal-ev.mute{color:var(--au-text2)}
.mcal-ev.plan{background:rgba(var(--brand-rgb),.07);box-shadow:inset 0 0 0 1px rgba(var(--brand-rgb),.3)}.mcal-day.past .mcal-ev.plan{opacity:.55}
.mcal-more{border:0;background:none;color:var(--au-brand-text);font:inherit;font-size:12px;font-weight:600;cursor:pointer;text-align:right;padding:2px 7px;min-height:22px}
.mcal-list{display:flex;flex-direction:column;gap:10px}
.mcal-ld{display:grid;grid-template-columns:48px minmax(0,1fr);gap:12px;border:1px solid var(--au-line);border-radius:14px;background:var(--au-s1);padding:10px 12px}
.mcal-date{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding-top:2px}.mcal-date b{font-size:22px;line-height:1;font-weight:700;font-variant-numeric:tabular-nums}.mcal-date span{font-size:11.5px;color:var(--au-text2);margin-top:3px}
.mcal-ld.today{border-color:var(--au-brand)}.mcal-ld.today .mcal-date b{color:var(--au-brand-text)}.mcal-ld.past{opacity:.8}
.mcal-row{display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:10px;align-items:center;width:100%;border:0;background:none;padding:6px 0;color:var(--au-text);text-align:right;cursor:pointer;font:inherit;border-top:1px solid var(--au-line)}.mcal-row:first-child{border-top:0}
.mcal-row img,.mcal-row .ph{width:44px;height:33px;border-radius:7px;object-fit:cover;background:rgba(var(--ov),.07)}.mcal-row b{display:block;font-size:13.5px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mcal-row small{display:block;font-size:12px;color:var(--au-text2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mcal-tag{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:700;border-radius:999px;padding:3px 9px;white-space:nowrap;background:rgba(var(--ov),.06);color:var(--au-text2)}.mcal-tag.green{background:rgba(47,138,95,.13);color:var(--au-green-text)}.mcal-tag.teal{background:rgba(62,142,156,.14);color:var(--au-text)}.mcal-tag.red{background:rgba(180,69,63,.12);color:var(--au-red-text)}.mcal-tag.brand{background:rgba(var(--brand-rgb),.12);color:var(--au-brand-text)}
.mcal-empty{border:1px dashed var(--au-line2);border-radius:14px;padding:22px;text-align:center;color:var(--au-text2);font-size:13.5px}
.mcal-foot{font-size:12.5px;color:var(--au-text3);display:flex;gap:6px;align-items:flex-start}
@media(max-width:760px){.mcal-grid{display:none}.mcal-top{padding:10px}.mcal-mon{flex:1;justify-content:space-between}.mcal-mon h3{min-width:0;font-size:17px}.mcal-filt{margin:0;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;width:100%;-webkit-mask-image:linear-gradient(to left,#000 88%,transparent);mask-image:linear-gradient(to left,#000 88%,transparent)}.mcal-filt::-webkit-scrollbar{display:none}.mcal-f{flex:none}}
@media(min-width:761px){.mcal-list{display:none}}
`

/** every event of the schedule: { day, at?, kind, plan, c?, job?, title, name, img } */
function eventsOf({ cards, closed, order, pilot, P, name }) {
  const out = [], seen = new Set(), short = p => p?.street || name(p)
  for (const c of cards) if (c.l) for (const s of starts(c.l)) {
    const k = `${c.ref}|${s.day}`; if (seen.has(k)) continue; seen.add(k)
    out.push({ day: s.day, kind: s.kind === 'renew' ? 'renew' : 'up', plan: false, c, title: c.l.title, name: name(c.p), short: short(c.p), img: c.p.image })
  }
  for (const j of closed) {
    const p = P(j.pid), c = cards.find(x => x.ref === j.ref) || cards.find(x => x.p.id === j.pid)
    const bad = j.status === 'failed' || (j.status === 'done' && ['mismatch', 'not-found'].includes(j.outcome) && !j.acting)
    if (j.kind === 'remove' && j.status === 'done' && !bad) out.push({ day: dayKey(j.endedAt), at: j.endedAt, kind: 'removed', plan: false, c, job: j, title: j.title, name: name(p), short: short(p), img: p?.image })
    else if (bad && j.kind !== 'groups') out.push({ day: dayKey(j.endedAt), at: j.endedAt, kind: 'failed', plan: false, c, job: j, title: `${KIND[j.kind] || 'פעולה'}${j.note ? `: ${j.note}` : ''}`, name: name(p), short: short(p), img: p?.image })
  }
  for (const x of order) {
    const j = x.job, p = P(j.pid), c = cards.find(z => z.own?.id === j.id || z.grp?.id === j.id) || cards.find(z => z.p.id === j.pid), at = x.running ? new Date().toISOString() : x.at || j.due
    if (at) out.push({ day: dayKey(at), at, kind: 'queue', plan: true, c, job: j, title: KIND[j.kind] || 'חידוש', name: name(p) || 'פריט אישי', short: p ? short(p) : 'פריט אישי', img: p?.image, running: x.running })
  }
  for (const r of pilot) if (r.day && !r.job && !r.why) { const p = P(r.pid), c = cards.find(z => z.p.id === r.pid && (!r.ref || z.ref === r.ref)); out.push({ day: r.day, kind: 'pilot', plan: true, c, title: pilotWhat[r.kind], name: name(p), short: short(p), img: p?.image }) }
  return out.sort((a, b) => a.day.localeCompare(b.day) || String(a.at || '').localeCompare(String(b.at || '')))
}

export default function MarketCalendar({ cards, closed, order, pilot = [], P, name, onOpen }) {
  const today = dayKey(Date.now()), [month, setMonth] = useState(today.slice(0, 7)), [open, setOpen] = useState(''), [hide, setHide] = useState([])
  const events = useMemo(() => eventsOf({ cards, closed, order, pilot, P, name }), [cards, closed, order, pilot, P, name])
  const shown = events.filter(e => !hide.includes(e.kind))
  const byDay = useMemo(() => { const m = {}; for (const e of shown) (m[e.day] ||= []).push(e); return m }, [shown])
  const [y, mo] = month.split('-').map(Number), first = new Date(Date.UTC(y, mo - 1, 1)), lead = first.getUTCDay(), len = new Date(Date.UTC(y, mo, 0)).getUTCDate()
  const cells = Array.from({ length: Math.ceil((lead + len) / 7) * 7 }, (_, i) => new Date(Date.UTC(y, mo - 1, 1 + i - lead)).toISOString().slice(0, 10))
  const go = d => { const t = new Date(Date.UTC(y, mo - 1 + d, 1)); setMonth(t.toISOString().slice(0, 7)); setOpen('') }
  const title = first.toLocaleDateString('he-IL', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  const inMonth = events.filter(e => e.day.startsWith(month)), count = k => inMonth.filter(e => e.kind === k).length
  const click = e => { if (e.c) onOpen(e.c.id) }
  const word = e => (e.kind === 'queue' && e.running ? 'מתבצעת עכשיו' : EV[e.kind].he)
  const tip = e => `${word(e)}: ${e.name}${e.at && e.plan ? ` · ${clock(e.at)}` : ''}${e.title ? ` · ${e.title}` : ''}`
  const chip = e => <button type="button" key={`${e.kind}${e.c?.id || ''}${e.job?.id || ''}${e.day}`} className={`mcal-ev ${EV[e.kind].tone}${e.plan ? ' plan' : ''}`} title={tip(e)} aria-label={tip(e)} onClick={() => click(e)}>
    <span className={`mcal-dot ${EV[e.kind].tone}`}/>{e.plan && e.at && <time>{clock(e.at)}</time>}<span>{e.short}</span></button>
  const phoneDays = Object.keys(byDay).filter(k => k.startsWith(month)).sort()
  const flip = k => setHide(hide.includes(k) ? hide.filter(x => x !== k) : [...hide, k])
  return <div className="mcal"><style>{CAL_CSS}</style>
    <div className="mcal-top">
      <div className="mcal-mon">
        <button type="button" className="mcal-nav" onClick={() => go(-1)} aria-label="החודש הקודם"><BIcon name="chevronRight" size={18}/></button>
        <h3 aria-live="polite">{title}</h3>
        <button type="button" className="mcal-nav" onClick={() => go(1)} aria-label="החודש הבא"><BIcon name="chevronLeft" size={18}/></button>
        <button type="button" className="mcal-today" disabled={month === today.slice(0, 7)} onClick={() => { setMonth(today.slice(0, 7)); setOpen('') }}>היום</button>
      </div>
      <div className="mcal-filt" role="group" aria-label="מה להציג">{KINDS.map(k => <button type="button" key={k} className="mcal-f" aria-pressed={!hide.includes(k)} onClick={() => flip(k)} title={hide.includes(k) ? 'להציג' : 'להסתיר'}>
        <span className={`mcal-dot ${EV[k].tone}`}/>{EV[k].many}<b>{count(k)}</b></button>)}</div>
    </div>
    <div className="mcal-grid" role="grid" aria-label={`לוח שנה, ${title}`}>
      {WEEK.map(w => <div className="mcal-wd" role="columnheader" key={w}>{w}</div>)}
      {cells.map((k, i) => { const list = byDay[k] || [], many = list.length > 4 && open !== k, n = Number(k.slice(8))
        return <div role="gridcell" key={k} className={`mcal-day${k.startsWith(month) ? '' : ' out'}${k === today ? ' today' : ''}${k < today ? ' past' : ''}${list.length ? ' has' : ''}${i % 7 === 6 ? ' sat' : ''}`} aria-label={`${n}${k === today ? ', היום' : ''}${list.length ? `, ${list.length} אירועים` : ''}`}>
          <div className="mcal-n"><b>{n}</b></div>
          {(many ? list.slice(0, 3) : list).map(chip)}
          {many && <button type="button" className="mcal-more" onClick={() => setOpen(k)}>+ עוד {list.length - 3}</button>}
        </div> })}
    </div>
    <div className="mcal-list">{!phoneDays.length && <div className="mcal-empty">אין מה להציג בחודש הזה.</div>}
      {phoneDays.map(k => { const dt = new Date(`${k}T12:00:00Z`); return <div className={`mcal-ld${k === today ? ' today' : ''}${k < today ? ' past' : ''}`} key={k} aria-label={dt.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}>
        <div className="mcal-date"><b>{dt.getUTCDate()}</b><span>{k === today ? 'היום' : dt.toLocaleDateString('he-IL', { weekday: 'short', timeZone: 'UTC' })}</span></div>
        <div>{byDay[k].map(e => <button type="button" key={`${e.kind}${e.c?.id || ''}${e.job?.id || ''}`} className="mcal-row" onClick={() => click(e)}>
          {e.img ? <img src={pic(e.img, 88, 66)} alt="" loading="lazy"/> : <span className="ph"/>}
          <span style={{ minWidth: 0 }}><b>{e.name}</b>{e.title && <small dir="auto">{e.title}</small>}</span>
          <span className={`mcal-tag ${EV[e.kind].tone}`}>{e.plan && e.at ? clock(e.at) : word(e)}</span>
        </button>)}</div></div> })}</div>
    <p className="mcal-foot"><BIcon name="info" size={14}/> מה שעלה מופיע לפי התאריך שפייסבוק מציגה. מה שמתוזמן מופיע בשעה הצפויה, ומתבצע כשמחשב המשרד דולק ו-Chrome פתוח.</p>
  </div>
}
