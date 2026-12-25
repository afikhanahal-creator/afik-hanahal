// "מרקטפלייס": when a request goes up (2026-12-22 — the office: "the calendar has to fit our system and look modern", the browser's own date
// input looked foreign). Quick days, the admin's own month calendar (`MonthCalendar` of DateTimePicker.jsx) and the hours the office computer
// works in as chips, with one line that says exactly when it will go up. Used by the queue's "שינוי מועד" and the ad's edit window.
import { BIcon } from './brandIcons.jsx'
import { MonthCalendar } from './DateTimePicker.jsx'
import { AGENT_HOURS } from '../lib/market-now.js'
import { dayWord } from './MarketPilot.jsx'

const TZ = { timeZone: 'Asia/Jerusalem' }
export const ilDay = t => new Intl.DateTimeFormat('en-CA', TZ).format(new Date(t))
export const ilHour = t => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, ...TZ })
const plus = (k, n) => ilDay(Date.parse(`${k}T12:00:00Z`) + n * 864e5)
export const HOURS = AGENT_HOURS.flatMap(h => [`${String(h).padStart(2, '0')}:00`, `${String(h).padStart(2, '0')}:30`])
/** the next free half hour today, else tomorrow morning */
export function firstSlot(now = Date.now()) {
  const d = ilDay(now), h = ilHour(now), next = HOURS.find(x => x > h)
  return next ? { day: d, hour: next } : { day: plus(d, 1), hour: HOURS[0] }
}
const inDays = k => { const n = Math.round((Date.parse(`${k}T12:00:00Z`) - Date.parse(`${ilDay(Date.now())}T12:00:00Z`)) / 864e5); return n <= 1 ? '' : ` · בעוד ${n} ימים` }

export const WHEN_CSS = `
.mw{display:grid;grid-template-columns:minmax(260px,320px) minmax(0,1fr);gap:16px;padding:14px;border:1px solid var(--au-line2);border-radius:16px;background:var(--au-s1)}
.mw-q{grid-column:1/-1;display:flex;gap:6px;flex-wrap:wrap}
.mw-c{height:34px;padding:0 14px;border-radius:999px;border:1px solid var(--au-line2);background:transparent;color:var(--au-text);font:inherit;font-size:13px;font-weight:600;cursor:pointer;min-height:0;min-width:0;transition:var(--tr-fast,background .15s,border-color .15s)}
.mw-c[aria-pressed=true]{background:var(--au-brand);border-color:var(--au-brand);color:#fff}
@media(hover:hover) and (pointer:fine){.mw-c:not([aria-pressed=true]):not(:disabled):hover{border-color:rgba(var(--brand-rgb),.5);background:rgba(var(--brand-rgb),.06)}}
.mw .dtp-cal{width:100%}.mw .dtp-day{min-width:0;max-width:100%}.mw .dtp-grid{grid-template-columns:repeat(7,minmax(0,1fr))}.mw-cal{min-width:0;align-self:start;border:1px solid var(--au-line);border-radius:14px;padding:8px;background:var(--au-bg)}
.mw-h{display:flex;flex-direction:column;gap:8px;min-width:0}.mw-h>span{font-size:12.5px;font-weight:700;color:var(--au-text2)}
.mw-hs{display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:6px}
.mw-hs .mw-c{height:36px;padding:0;font-variant-numeric:tabular-nums}.mw-hs .mw-c:disabled{opacity:.35;cursor:default}
.mw-sum{grid-column:1/-1;display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;background:rgba(var(--brand-rgb),.07);color:var(--au-text);font-size:14px}
.mw-sum b{font-weight:700}.mw-sum small{color:var(--au-text2);font-size:12.5px}

.mw.compact{grid-template-columns:minmax(0,1fr);padding:10px;gap:10px}.mw.compact .mw-hs{grid-template-columns:repeat(4,minmax(0,1fr))}.mw.compact .mw-c{height:32px}
@media(max-width:760px){.mw{grid-template-columns:minmax(0,1fr);padding:12px}.mw-hs{grid-template-columns:repeat(4,minmax(0,1fr))}.mw-c{height:38px}}
`

/** day "YYYY-MM-DD", hour "HH:MM" */
export default function WhenPicker({ day, hour, onChange, note, compact = false }) {
  const today = ilDay(Date.now()), now = ilHour(Date.now()), max = plus(today, 89)
  const quick = [[today, 'היום'], [plus(today, 1), 'מחר'], [plus(today, 2), 'מחרתיים'], [plus(today, 7), 'בעוד שבוע']]
  const set = (d, h = hour) => onChange({ day: d, hour: d === today && h <= now ? HOURS.find(x => x > now) || h : h })
  return <div className={`mw${compact ? ' compact' : ''}`} role="group" aria-label="מתי לעלות"><style>{WHEN_CSS}</style>
    <div className="mw-q">{quick.map(([k, he]) => <button type="button" key={k} className="mw-c" aria-pressed={day === k} disabled={k === today && !HOURS.some(x => x > now)} onClick={() => set(k)}>{he}</button>)}</div>
    <div className="mw-cal"><MonthCalendar value={day} min={today} max={max} onPick={k => set(k)}/></div>
    <div className="mw-h"><span>שעה</span><div className="mw-hs">{HOURS.map(h => <button type="button" key={h} className="mw-c" aria-pressed={hour === h} disabled={day === today && h <= now} onClick={() => onChange({ day, hour: h })}>{h}</button>)}</div></div>
    <div className="mw-sum" aria-live="polite"><BIcon name="calendar" size={16}/><span><b>תעלה {/^יום/.test(dayWord(day)) ? 'ב' : ''}{dayWord(day)} בשעה {hour}</b><small>{inDays(day)}</small>{note && <><br/><small>{note}</small></>}</span></div>
  </div>
}
