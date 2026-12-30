// "מרקטפלייס" → "לוח זמנים" → "לוח שנה" (2026-12-20 — the office: "a calendar where I see when every ad went up and when every future ad is
// scheduled, a much easier picture to organise everything"). A month: every day with what happened on it (an ad went up — new or renewed —, an
// action that failed, an ad deleted) and what will happen (the queue at its expected time, the autopilot's days). A click opens the ad. On a phone
// the month is a list of the days that have something. Nothing here asks the server for more: it draws what the schedule tab already has.
// Then (the same day — "let me reschedule, drag inside the calendar, hover or click to see the ad, edit it and change the photos"): a
// mouse resting on an event shows the ad (photo, title, text, time); a click pins that card with its actions (open the ad, edit the text and
// photos of a waiting request, another day and hour, cancel); a waiting request is dragged to another day and keeps its hour
// (`market-refresh-action { op: 'job', do: 'move' }` — only its earliest time changes; the cap and the rest of the queue's rules still decide).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { DndContext, DragOverlay, MouseSensor, useSensor, useSensors, useDraggable, useDroppable, pointerWithin } from '@dnd-kit/core'
import { BIcon } from './brandIcons.jsx'
import { KIND } from '../lib/market-now.js'
import { dayWord } from './MarketPilot.jsx'
import WhenPicker from './MarketWhen.jsx'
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
.mcal-mode{display:inline-flex;padding:3px;border-radius:11px;background:rgba(var(--ov),.06);gap:2px;margin-inline-end:8px}.mcal-mode button{border:0;border-radius:8px;padding:6px 14px;background:transparent;color:var(--au-text2);font:inherit;font-size:13px;font-weight:600;cursor:pointer;min-height:0}.mcal-mode button[aria-pressed=true]{background:var(--au-s1);color:var(--au-text);box-shadow:0 1px 3px rgba(0,0,0,.1)}
.mcal-week{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px}
.mcal-wd7{display:flex;flex-direction:column;gap:8px;min-height:340px;padding:8px;border:1px solid var(--au-line);border-radius:14px;background:var(--au-s1);transition:var(--tr-fast,background .15s,border-color .15s)}
.mcal-wd7.past{background:rgba(var(--ov),.025)}.mcal-wd7.today{border-color:rgba(var(--brand-rgb),.55);box-shadow:inset 0 0 0 1px rgba(var(--brand-rgb),.3)}.mcal-wd7.drop{border-color:var(--au-brand);background:rgba(var(--brand-rgb),.07)}
.mcal-wh{display:flex;align-items:baseline;gap:6px;padding:2px 2px 6px;border-bottom:1px solid var(--au-line)}.mcal-wh span{font-size:12.5px;color:var(--au-text2);font-weight:600}.mcal-wh b{font-size:20px;font-weight:700;font-variant-numeric:tabular-nums}.mcal-wd7.today .mcal-wh b{color:var(--au-brand-text)}.mcal-wh small{margin-inline-start:auto;font-size:11.5px;font-weight:700;background:rgba(var(--ov),.07);border-radius:99px;padding:1px 7px;color:var(--au-text2)}
.mcal-wempty{margin:auto 0;text-align:center;font-size:12px;color:var(--au-text3)}.mcal-week.dragon .mcal-wd7:not(.past) .mcal-wempty{color:var(--au-brand-text)}
.mcal-wc{display:flex;flex-direction:column;gap:4px;width:100%;padding:0 0 8px;border:1px solid var(--au-line);border-radius:12px;background:var(--au-bg);font:inherit;text-align:right;color:var(--au-text);cursor:pointer;overflow:hidden;transition:var(--tr-fast,border-color .15s,box-shadow .15s)}
.mcal-wc.grab{cursor:grab}.mcal-wc.dragging{opacity:.35}.mcal-wc.moving{opacity:.6}.mcal-wc.plan{border-color:rgba(var(--brand-rgb),.35)}.mcal-wc.red{border-color:rgba(180,69,63,.35)}
@media(hover:hover) and (pointer:fine){.mcal-wc:hover{border-color:rgba(var(--brand-rgb),.55);box-shadow:0 4px 14px rgba(0,0,0,.08)}}
.mcal-wc img,.mcal-wc .ph{width:100%;aspect-ratio:16/10;object-fit:cover;display:block;background:rgba(var(--ov),.06)}
.mcal-wc .wt{display:flex;align-items:center;gap:6px;padding:0 8px}.mcal-wc .wt em{font-style:normal;font-size:11.5px;font-weight:700;color:var(--au-brand-text)}
.mcal-wc>b{padding:0 8px;font-size:13px;line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mcal-wc>small{padding:0 8px;font-size:11.5px;color:var(--au-text2);line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
@media(max-width:1180px){.mcal-week{grid-template-columns:repeat(4,minmax(0,1fr))}}
@media(max-width:760px){.mcal-week{display:none}.mcal-mode{display:none}}

.mcal-wrap{display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:14px;align-items:start}
.mcal-side{position:sticky;top:12px;display:flex;flex-direction:column;gap:6px;max-height:calc(100vh - 140px);overflow:auto;padding:12px;border:1px solid var(--au-line);border-radius:16px;background:var(--au-s1)}
.mcal-side h4{margin:0;font-size:15px;font-weight:700;display:flex;align-items:center;gap:8px}.mcal-side h4 b{font-size:12px;background:var(--au-brand);color:#fff;border-radius:999px;padding:1px 8px}
.mcal-side>p{margin:0 0 4px;font-size:12.5px;color:var(--au-text2)}.mcal-side h5{margin:8px 0 2px;font-size:12.5px;font-weight:700;color:var(--au-text2)}.mcal-sempty{color:var(--au-text3)!important}
.mcal-si{display:grid;grid-template-columns:48px minmax(0,1fr) auto;gap:8px;align-items:center;width:100%;padding:6px;border:1px solid var(--au-line);border-radius:10px;background:var(--au-bg);font:inherit;text-align:right;cursor:pointer;color:var(--au-text)}
.mcal-si.grab{cursor:grab}.mcal-si.dragging{opacity:.4}.mcal-si img,.mcal-si .ph{width:48px;height:36px;border-radius:6px;object-fit:cover;background:rgba(var(--ov),.06)}
.mcal-si .t{min-width:0;display:flex;flex-direction:column}.mcal-si b{font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mcal-si small{font-size:11.5px;color:var(--au-text2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mcal-si time{font-size:12.5px;font-weight:700;font-variant-numeric:tabular-nums}
@media(hover:hover) and (pointer:fine){.mcal-si:hover{border-color:rgba(var(--brand-rgb),.4)}}
.mcal-th{width:16px;height:16px;border-radius:4px;object-fit:cover;flex:none}.mcal-f.only{font-weight:700}
@media(max-width:1180px){.mcal-wrap{grid-template-columns:minmax(0,1fr)}.mcal-side{position:static;max-height:none}}
@media(max-width:760px){.mcal-side{display:none}}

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
.mcal-ev.grab{cursor:grab;touch-action:manipulation}.mcal-ghost{cursor:grabbing;box-shadow:0 10px 28px rgba(0,0,0,.22);width:auto;max-width:220px;background:var(--au-s1)!important}.mcal-ev.moving{opacity:.5}.mcal-ev.dragging{opacity:.35}
.mcal-day.drop{background:rgba(var(--brand-rgb),.1);box-shadow:inset 0 0 0 2px var(--au-brand)}.mcal-grid.dragon .mcal-day.past{cursor:not-allowed}
.mcal-msg{display:flex;gap:10px;align-items:center;flex-wrap:wrap;border:1px solid var(--au-line);border-radius:12px;background:var(--au-pop,var(--au-s1));padding:9px 14px;font-size:13.5px}
.mcal-toast{position:fixed;z-index:1250;bottom:24px;left:50%;transform:translateX(-50%);width:min(560px,calc(100vw - 24px));box-shadow:0 12px 32px rgba(0,0,0,.18)}
@media(max-width:640px){.mcal-toast{bottom:calc(70px + env(safe-area-inset-bottom))}}.mcal-msg.red{border-color:rgba(180,69,63,.4);color:var(--au-red-text)}
.mcal-msg button{border:0;background:none;color:var(--au-brand-text);font:inherit;font-weight:700;cursor:pointer;padding:4px 6px;min-height:30px}
.mcal-peek{position:fixed;z-index:1300;width:340px;max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);overflow:auto;background:var(--au-pop,var(--au-s1));color:var(--au-text);border:1px solid var(--au-line2);border-radius:16px;box-shadow:0 18px 48px rgba(0,0,0,.22);overflow:hidden;animation:mcal-in .16s var(--ease-out,ease-out)}
.mcal-peek.hover{pointer-events:none}.mcal-peek:focus{outline:none}
@keyframes mcal-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
.mcal-pimg{position:relative;aspect-ratio:16/9;background:rgba(var(--ov),.07)}.mcal-pimg img{width:100%;height:100%;object-fit:cover;display:block}
.mcal-pimg span{position:absolute;inset-inline-start:10px;bottom:10px;background:rgba(0,0,0,.62);color:#fff;font-size:12px;font-weight:600;border-radius:999px;padding:3px 9px}
.mcal-pbody{padding:12px 14px 14px;display:flex;flex-direction:column;gap:6px}
.mcal-pwhen{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:12.5px;color:var(--au-text2)}
.mcal-pbody h4{margin:0;font-size:15px;font-weight:700;line-height:1.35}.mcal-pbody .t{font-size:13.5px;font-weight:600;line-height:1.4}
.mcal-pbody p{margin:0;font-size:12.5px;color:var(--au-text2);line-height:1.55;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;white-space:pre-line}
.mcal-pfacts{display:flex;gap:6px 12px;flex-wrap:wrap;font-size:12.5px;color:var(--au-text2)}.mcal-pfacts b{color:var(--au-text);font-variant-numeric:tabular-nums}
.mcal-pacts{display:flex;flex-wrap:wrap;gap:6px;padding-top:6px;border-top:1px solid var(--au-line);margin-top:4px}
.mcal-pacts button{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--au-line2);background:transparent;color:var(--au-text);border-radius:10px;min-height:36px;padding:0 11px;font:inherit;font-size:13px;font-weight:600;cursor:pointer}
.mcal-pacts button.pri{background:var(--au-brand);border-color:transparent;color:#fff}.mcal-pacts button.danger{color:var(--au-red-text)}.mcal-pacts button:disabled{opacity:.5;cursor:default}
.mcal-pmove{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;padding-top:6px}.mcal-peek:has(.mcal-pmove){overflow:auto;width:380px}
.mcal-pmove label{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--au-text2);font-weight:600}
.mcal-pmove input,.mcal-pmove select{min-height:38px;border:1px solid var(--au-line2);border-radius:9px;background:var(--au-s1);color:var(--au-text);font:inherit;font-size:14px;padding:0 8px;width:100%}
.mcal-pmove .row{grid-column:1/-1;display:flex;gap:6px}
.mcal-hint{font-size:12px;color:var(--au-text3)}
.mcal-pclose{position:absolute;top:8px;inset-inline-end:8px;width:32px;height:32px;border-radius:50%;border:0;background:rgba(0,0,0,.55);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;z-index:1}
.mcal-scrim{position:fixed;inset:0;z-index:1299;background:rgba(0,0,0,.28)}
@media(min-width:761px){.mcal-scrim{background:transparent}}
@media(max-width:760px){.mcal-peek:not(.hover){left:0!important;right:0;top:auto!important;bottom:0;width:auto;max-width:none;border-radius:18px 18px 0 0;max-height:86vh;overflow:auto;padding-bottom:env(safe-area-inset-bottom)}.mcal-peek.hover{display:none}.mcal-pacts button{min-height:42px}}
@media(prefers-reduced-motion:reduce){.mcal-peek{animation:none}}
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
    if (at) out.push({ day: dayKey(at), at, kind: 'queue', plan: true, c, job: j, title: KIND[j.kind] || 'חידוש', name: name(p) || 'פריט אישי', short: p ? short(p) : 'פריט אישי', img: j.pack?.photos?.[0] || p?.image, running: x.running, pos: x.pos })
  }
  for (const r of pilot) if (r.day && !r.job && !r.why) { const p = P(r.pid), c = cards.find(z => z.p.id === r.pid && (!r.ref || z.ref === r.ref)); out.push({ day: r.day, kind: 'pilot', plan: true, c, title: pilotWhat[r.kind], name: name(p), short: short(p), img: p?.image }) }
  return out.sort((a, b) => a.day.localeCompare(b.day) || String(a.at || '').localeCompare(String(b.at || '')))
}

const israelNow = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, ...TZ })
const hhmm = iso => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, ...TZ })
const plusDays = (k, n) => dayKey(Date.parse(`${k}T12:00:00Z`) + n * 864e5)
const money = n => (n > 1 ? `₪${Number(n).toLocaleString('he-IL')}` : n === 1 ? '₪1 (המחיר בפנייה)' : '')
/** a request that still waits, and nothing has started on it: it may move to another day */
const movable = e => e.kind === 'queue' && e.job?.status === 'waiting' && !e.running && !e.job.acting && !e.job.test
/** the time it goes at: today, a time that already passed becomes "now" (the next visit of the computer) */
const atFor = (day, job, today) => { const t = hhmm(job.due); return { day, hour: day === today && t < israelNow() ? israelNow() : t } }

/** one event in a day: dragged with the mouse when it is a waiting request (a small move first, so a click still opens its card) */
function Chip({ e, id, can, cls, label, onEnter, onLeave, onPick, children }) {
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id, data: { e }, disabled: !can })
  return <button type="button" ref={setNodeRef} {...(can ? listeners : {})} {...(can ? { 'aria-roledescription': 'אירוע שאפשר לגרור' } : {})} aria-describedby={attributes['aria-describedby']}
    className={`${cls}${can ? ' grab' : ''}${isDragging ? ' dragging' : ''}`} aria-label={label} aria-haspopup="dialog"
    onMouseEnter={x => onEnter(x.currentTarget)} onMouseLeave={onLeave} onClick={x => onPick(x.currentTarget)}>{children}</button>
}
/** a day the request can be dropped on: today and later */
function Cell({ k, can, cls, children, ...rest }) {
  const { setNodeRef, isOver } = useDroppable({ id: k, disabled: !can })
  return <div ref={setNodeRef} role="gridcell" className={`${cls}${isOver ? ' drop' : ''}`} {...rest}>{children}</div>
}

/** the ad behind an event: what a resting mouse shows, and — pinned by a click — what can be done with it */
function Peek({ e, pos, pinned, can, busy, today, twins = 0, onClose, onOpen, onEdit, onCancel, onDate, onDedupe, onMove }) {
  const ref = useRef(null), j = e.job, pack = j?.pack, l = e.c?.l, p = e.c?.p
  const photos = pack?.photos?.length ? pack.photos : j?.edit?.photos?.length ? j.edit.photos : [], img = photos[0] || e.img
  const [moving, setMoving] = useState(false), [day, setDay] = useState(e.day < today ? today : e.day), [hour, setHour] = useState(j?.due ? hhmm(j.due) : '10:00'), [err, setErr] = useState('')
  useEffect(() => { if (pinned) ref.current?.focus() }, [pinned])
  // the card is as tall as its content: once drawn it is kept inside the window (above the event when there is no room under it)
  const [fit, setFit] = useState(null)
  useLayoutEffect(() => { const el = ref.current; if (!el || !pos) return; const h = el.offsetHeight, t = pos.top + h > window.innerHeight - 8 ? Math.max(8, (pos.above ?? window.innerHeight) - 8 - h) : pos.top; setFit(t + h > window.innerHeight - 8 ? 8 : t) }, [pos, pinned, moving, err])
  const when = e.kind === 'queue' ? (e.running ? 'מתבצעת עכשיו' : `${dayWord(e.day)} ב-${clock(e.at)}`) : e.kind === 'pilot' ? `${dayWord(e.day)}, לפי הטייס האוטומטי` : `${dayWord(e.day)}${e.at ? ` ב-${clock(e.at)}` : ''}`
  const title = pack?.title || j?.edit?.title || l?.title || (e.kind === 'queue' ? '' : e.title)
  const text = pack?.text || j?.edit?.text || ''
  const save = async () => { setErr(''); const r = await onMove(e, { day, hour }); if (r?.error) setErr(r.error); else onClose() }
  const style = pos ? { top: fit ?? pos.top, left: pos.left } : undefined
  return <div ref={ref} className={`mcal-peek${pinned ? '' : ' hover'}`} style={style} role={pinned ? 'dialog' : 'tooltip'} aria-label={`${EV[e.kind].he}: ${e.name}`} tabIndex={-1}
    onKeyDown={x => { if (x.key === 'Escape') { x.stopPropagation(); onClose() } }}>
    <div className="mcal-pimg">{img ? <img src={pic(img, 680, 382)} alt=""/> : null}{photos.length > 1 && <span>{photos.length} תמונות</span>}
      {pinned && <button type="button" className="mcal-pclose" onClick={onClose} aria-label="סגירה"><BIcon name="x" size={16}/></button>}</div>
    <div className="mcal-pbody">
      <div className="mcal-pwhen"><span className={`mcal-tag ${EV[e.kind].tone}`}>{e.kind === 'queue' ? (KIND[j?.kind] || 'בתור') : EV[e.kind].he}</span><span>{when}</span></div>
      <h4>{e.name}</h4>
      {title && <div className="t" dir="auto">{title}</div>}
      {text && <p dir="auto">{text}</p>}
      {e.kind === 'failed' && j?.note && <p>{j.note}</p>}
      {(l || p) && <div className="mcal-pfacts">{money(pack ? (j.symbolic ? 1 : p?.price) : l?.price ?? p?.price) && <span>מחיר <b>{money(pack ? (j.symbolic ? 1 : p?.price) : l?.price ?? p?.price)}</b></span>}{l && l.clicks != null && <span>קליקים <b>{l.clicks}</b></span>}{j?.by && e.kind === 'queue' && <span>ביקש: {j.by}</span>}</div>}
      {!pinned && movable(e) && can && <div className="mcal-hint">לחיצה לפעולות · גרירה ליום אחר מזיזה אותה</div>}
      {!pinned && !movable(e) && <div className="mcal-hint">לחיצה לפעולות</div>}
      {pinned && <>
        <div className="mcal-pacts">
          {e.c && <button type="button" className={movable(e) ? '' : 'pri'} onClick={() => { onClose(); onOpen(e.c.id) }}><BIcon name="eye" size={15}/> פתיחת המודעה</button>}
          {movable(e) && ['publish', 'repost'].includes(j.kind) && onEdit && <button type="button" disabled={busy} onClick={() => { onClose(); onEdit(j) }}><BIcon name="pencil" size={15}/> טקסט ותמונות</button>}
          {movable(e) && can && <button type="button" className={moving ? '' : 'pri'} aria-expanded={moving} onClick={() => setMoving(!moving)}><BIcon name="calendar" size={15}/> יום ושעה אחרים</button>}
          {movable(e) && can && <button type="button" className="danger" disabled={busy} onClick={() => { onClose(); onCancel(j) }}>ביטול הבקשה</button>}
          {!movable(e) && e.kind !== 'queue' && e.c && !e.c.own && e.c.p?.onMarket && twins > 1 && onDedupe && can && <button type="button" onClick={() => { onClose(); onDedupe(e.c) }}><BIcon name="trash" size={15}/> מחיקת הכפולה והעלאה מחדש</button>}
          {!movable(e) && e.kind !== 'queue' && e.c && !e.c.own && e.c.p?.onMarket && twins < 2 && onDate && can && <button type="button" onClick={() => { onClose(); onDate(e.c) }}><BIcon name="calendar" size={15}/> {e.kind === 'pilot' ? 'לקבוע יום אחר' : 'תזמון העלאה'}</button>}
        </div>
        {e.kind === 'pilot' && <div className="mcal-hint">את היום הזה בחר הטייס האוטומטי. כדי לקבוע אחר, מתזמנים את המודעה בעצמכם.</div>}
        {moving && <div className="mcal-pmove">
          <WhenPicker compact day={day} hour={hour} onChange={x => { setDay(x.day); setHour(x.hour) }}/>
          <div className="row"><button type="button" className="mk-btn pri" disabled={busy || !day} onClick={save}>{busy ? 'שומר…' : 'שמירת המועד'}</button><button type="button" className="mk-btn" onClick={() => setMoving(false)}>חזרה</button></div>
          <div className="mcal-hint" style={{ gridColumn: '1/-1' }}>זה המועד המוקדם ביותר. הפעולה רצה כשמחשב המשרד דולק ו-Chrome פתוח, עד 3 ביום ובהפרש של שעה.</div>
        </div>}
        {err && <div className="mcal-msg red" role="alert">{err}</div>}
      </>}
    </div>
  </div>
}

export default function MarketCalendar({ cards, closed, order, pilot = [], P, name, onOpen, onEdit, onCancel, onDate, onDedupe, onMove, can = false, busy = false }) {
  const today = dayKey(Date.now()), [month, setMonth] = useState(today.slice(0, 7)), [open, setOpen] = useState(''), [hide, setHide] = useState([])
  const [drag, setDrag] = useState(null), [moved, setMoved] = useState({}), [msg, setMsg] = useState(null)
  const [mode, setModeRaw] = useState(() => { try { return localStorage.getItem('afik_mk_cal_mode') || 'week' } catch { return 'week' } }), setMode = v => { setModeRaw(v); try { localStorage.setItem('afik_mk_cal_mode', v) } catch {} }
  const sunday = k => plusDays(k, -new Date(`${k}T12:00:00Z`).getUTCDay())
  const [week, setWeek] = useState(() => sunday(dayKey(Date.now())))
  const [peek, setPeek] = useState(null), timer = useRef(0), back = useRef(null)
  const events = useMemo(() => eventsOf({ cards, closed, order, pilot, P, name }).map(e => (e.job && moved[e.job.id] ? { ...e, day: moved[e.job.id].day, moving: true } : e)), [cards, closed, order, pilot, P, name, moved])
  const shown = events.filter(e => !hide.includes(e.kind))
  const byDay = useMemo(() => { const m = {}; for (const e of shown) (m[e.day] ||= []).push(e); return m }, [shown])
  const [y, mo] = month.split('-').map(Number), first = new Date(Date.UTC(y, mo - 1, 1)), lead = first.getUTCDay(), len = new Date(Date.UTC(y, mo, 0)).getUTCDate()
  const cells = Array.from({ length: Math.ceil((lead + len) / 7) * 7 }, (_, i) => new Date(Date.UTC(y, mo - 1, 1 + i - lead)).toISOString().slice(0, 10))
  const go = d => { const t = new Date(Date.UTC(y, mo - 1 + d, 1)); setMonth(t.toISOString().slice(0, 7)); setOpen(''); setPeek(null) }
  const title = first.toLocaleDateString('he-IL', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  const days7 = Array.from({ length: 7 }, (_, i) => plusDays(week, i))
  const dm = k => new Date(`${k}T12:00:00Z`).toLocaleDateString('he-IL', { day: 'numeric', month: 'long', timeZone: 'UTC' })
  const weekTitle = `${Number(days7[0].slice(8))}–${dm(days7[6])} ${days7[6].slice(0, 4)}`
  const inMonth = events.filter(e => e.day.startsWith(month)), count = k => inMonth.filter(e => e.kind === k).length
  const word = e => (e.kind === 'queue' && e.running ? 'מתבצעת עכשיו' : EV[e.kind].he)
  const tip = e => `${word(e)}: ${e.name}${e.at && e.plan ? ` · ${clock(e.at)}` : ''}${e.title ? ` · ${e.title}` : ''}`
  const canMove = e => can && !!onMove && movable(e) && !e.moving
  const keyOf = e => `${e.kind}${e.c?.id || ''}${e.job?.id || ''}${e.day}`

  // where the card goes: under the event, else above it; always inside the window
  const place = el => { const r = el.getBoundingClientRect(), w = Math.min(340, window.innerWidth - 16), h = 400
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2)), below = r.bottom + 8 + h < window.innerHeight
    return { left, top: below ? r.bottom + 8 : Math.max(8, r.top - 8 - h), above: r.top } }
  const hoverOn = (e, el) => { if (drag || peek?.pinned || !matchMedia('(hover: hover) and (pointer: fine)').matches) return; clearTimeout(timer.current); timer.current = setTimeout(() => setPeek({ e, pos: place(el), pinned: false }), 300) }
  const hoverOff = () => { clearTimeout(timer.current); setPeek(x => (x && !x.pinned ? null : x)) }
  const pin = (e, el) => { clearTimeout(timer.current); back.current = el; setPeek({ e, pos: place(el), pinned: true }) }
  const close = () => { setPeek(null); back.current?.focus?.() }
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(null), msg.red ? 14000 : 10000); return () => clearTimeout(t) }, [msg])

  const move = async (e, at) => {
    const was = e.job.due, wasAt = { day: dayKey(was), hour: hhmm(was) }
    setMoved(m => ({ ...m, [e.job.id]: { day: at.day } })); setMsg(null)
    const r = await onMove(e.job, at)
    setMoved(m => { const n = { ...m }; delete n[e.job.id]; return n })
    if (r?.error) { setMsg({ red: true, text: `לא הוזזה: ${r.error}` }); return r }
    setMsg({ text: `המועד עודכן: ${KIND[e.job.kind] || 'בקשה'} של ${e.short}, ${dayWord(at.day)} ב-${at.hour}.`, undo: Date.parse(was) > Date.now() + 5 * 60e3 ? { e: { ...e, job: { ...e.job, due: r?.due || e.job.due } }, at: wasAt } : null })
    return r
  }
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }))
  const dragStart = ({ active }) => { clearTimeout(timer.current); setPeek(null); setDrag(active.data.current.e) }
  const dragEnd = ({ active, over }) => { const e = active.data.current.e, k = over?.id; setDrag(null); if (!k || k < today || k === e.day) return; move(e, atFor(k, e.job, today)) }

  const chip = e => <Chip key={keyOf(e)} id={keyOf(e)} e={e} can={canMove(e)} cls={`mcal-ev ${EV[e.kind].tone}${e.plan ? ' plan' : ''}${e.moving ? ' moving' : ''}`} label={`${tip(e)}${canMove(e) ? '. אפשר לגרור ליום אחר' : ''}`}
    onEnter={el => hoverOn(e, el)} onLeave={hoverOff} onPick={el => pin(e, el)}>{e.plan && e.img ? <img className="mcal-th" src={pic(e.img, 40, 40)} alt=""/> : <span className={`mcal-dot ${EV[e.kind].tone}`}/>}{e.plan && e.at && <time>{clock(e.at)}</time>}<span>{e.short}</span></Chip>
  const phoneDays = Object.keys(byDay).filter(k => k.startsWith(month)).sort()
  const onlyPlan = KINDS.every(k => ['queue', 'pilot'].includes(k) ? !hide.includes(k) : hide.includes(k))
  const side = events.filter(e => e.plan && e.day >= today)
  const flip = k => setHide(hide.includes(k) ? hide.filter(x => x !== k) : [...hide, k])
  return <div className="mcal"><style>{CAL_CSS}</style>
    <div className="mcal-top">
      <div className="mcal-mon">
        <div className="mcal-mode" role="group" aria-label="תצוגה"><button type="button" aria-pressed={mode === 'week'} onClick={() => setMode('week')}>שבוע</button><button type="button" aria-pressed={mode === 'month'} onClick={() => setMode('month')}>חודש</button></div>
        <button type="button" className="mcal-nav" onClick={() => (mode === 'week' ? setWeek(plusDays(week, -7)) : go(-1))} aria-label={mode === 'week' ? 'השבוע הקודם' : 'החודש הקודם'}><BIcon name="chevronRight" size={18}/></button>
        <h3 aria-live="polite">{mode === 'week' ? weekTitle : title}</h3>
        <button type="button" className="mcal-nav" onClick={() => (mode === 'week' ? setWeek(plusDays(week, 7)) : go(1))} aria-label={mode === 'week' ? 'השבוע הבא' : 'החודש הבא'}><BIcon name="chevronLeft" size={18}/></button>
        <button type="button" className="mcal-today" disabled={mode === 'week' ? week === sunday(today) : month === today.slice(0, 7)} onClick={() => { setMonth(today.slice(0, 7)); setWeek(sunday(today)); setOpen('') }}>היום</button>
      </div>
      <div className="mcal-filt" role="group" aria-label="מה להציג"><button type="button" className="mcal-f only" aria-pressed={onlyPlan} onClick={() => setHide(onlyPlan ? [] : KINDS.filter(k => !['queue', 'pilot'].includes(k)))}><BIcon name="clock" size={13}/>רק מה שמתוזמן</button>{KINDS.map(k => <button type="button" key={k} className="mcal-f" aria-pressed={!hide.includes(k)} onClick={() => flip(k)} title={hide.includes(k) ? 'להציג' : 'להסתיר'}>
        <span className={`mcal-dot ${EV[k].tone}`}/>{EV[k].many}<b>{count(k)}</b></button>)}</div>
    </div>
    {msg && <div className={`mcal-msg mcal-toast${msg.red ? ' red' : ''}`} role="status"><span style={{ flex: 1 }}>{msg.text}</span>
      {msg.undo && <button type="button" disabled={busy} onClick={() => move(msg.undo.e, msg.undo.at)}>ביטול ההזזה</button>}<button type="button" onClick={() => setMsg(null)} aria-label="סגירת ההודעה">✕</button></div>}
    <DndContext sensors={sensors} collisionDetection={pointerWithin} onDragStart={dragStart} onDragEnd={dragEnd} onDragCancel={() => setDrag(null)} accessibility={{ announcements: { onDragStart: () => 'הבקשה הורמה', onDragOver: ({ over }) => (over ? `מעל ${Number(String(over.id).slice(8))} בחודש` : ''), onDragEnd: ({ over }) => (over ? `הועברה ל-${Number(String(over.id).slice(8))} בחודש` : 'לא הוזזה'), onDragCancel: () => 'לא הוזזה' } }}>
    <div className="mcal-wrap">{mode === 'week' ? <div className={`mcal-week${drag ? ' dragon' : ''}`} role="grid" aria-label={`לוח שבועי, ${weekTitle}`}>
      {days7.map((k, i) => { const list = (byDay[k] || []), dt = new Date(`${k}T12:00:00Z`)
        return <Cell key={k} k={k} can={!!drag && k >= today && k !== drag.day} cls={`mcal-wd7${k === today ? ' today' : ''}${k < today ? ' past' : ''}${i === 6 ? ' sat' : ''}`} aria-label={`${dt.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}${list.length ? `, ${list.length} אירועים` : ''}`}>
          <div className="mcal-wh"><span>{dt.toLocaleDateString('he-IL', { weekday: 'short', timeZone: 'UTC' })}</span><b>{dt.getUTCDate()}</b>{!!list.length && <small>{list.length}</small>}</div>
          {!list.length && <p className="mcal-wempty">{k < today ? '' : drag ? 'שחררו כאן' : 'אין כלום'}</p>}
          {list.map(e => <Chip key={keyOf(e)} id={`w:${keyOf(e)}`} e={e} can={canMove(e)} cls={`mcal-wc ${EV[e.kind].tone}${e.plan ? ' plan' : ''}${e.moving ? ' moving' : ''}`} label={`${tip(e)}${canMove(e) ? '. אפשר לגרור ליום אחר' : ''}`} onEnter={el => hoverOn(e, el)} onLeave={hoverOff} onPick={el => pin(e, el)}>
            {e.img ? <img src={pic(e.img, 240, 150)} alt="" loading="lazy"/> : <span className="ph"/>}
            <span className="wt"><span className={`mcal-tag ${EV[e.kind].tone}`}>{e.plan && e.at ? clock(e.at) : word(e)}</span>{e.pos && <em>#{e.pos}</em>}</span>
            <b>{e.name}</b>{e.title && <small dir="auto">{e.title}</small>}
          </Chip>)}
        </Cell> })}
    </div> : <div className={`mcal-grid${drag ? ' dragon' : ''}`} role="grid" aria-label={`לוח שנה, ${title}`}>
      {WEEK.map(w => <div className="mcal-wd" role="columnheader" key={w}>{w}</div>)}
      {cells.map((k, i) => { const list = byDay[k] || [], many = list.length > 4 && open !== k, n = Number(k.slice(8))
        return <Cell key={k} k={k} can={!!drag && k >= today && k !== drag.day} cls={`mcal-day${k.startsWith(month) ? '' : ' out'}${k === today ? ' today' : ''}${k < today ? ' past' : ''}${list.length ? ' has' : ''}${i % 7 === 6 ? ' sat' : ''}`} aria-label={`${n}${k === today ? ', היום' : ''}${list.length ? `, ${list.length} אירועים` : ''}`}>
          <div className="mcal-n"><b>{n}</b></div>
          {(many ? list.slice(0, 3) : list).map(chip)}
          {many && <button type="button" className="mcal-more" onClick={() => setOpen(k)}>+ עוד {list.length - 3}</button>}
        </Cell> })}
    </div>}
    <aside className="mcal-side" aria-label="ממתינות בתור"><h4>בתור לתזמון <b>{side.length}</b></h4><p>גוררים מכאן ליום בלוח, או לוחצים לפעולות</p>
      {!side.length && <p className="mcal-sempty">אין שום דבר מתוזמן.</p>}
      {side.map((e, i) => { const k = `side:${keyOf(e)}`, dk = side[i - 1]?.day !== e.day
        return <div key={k}>{dk && <h5>{dayWord(e.day)}</h5>}<Chip id={k} e={e} can={canMove(e)} cls={`mcal-si${e.moving ? ' moving' : ''}`} label={`${tip(e)}${canMove(e) ? '. אפשר לגרור ליום אחר' : ''}`} onEnter={el => hoverOn(e, el)} onLeave={hoverOff} onPick={el => pin(e, el)}>
          {e.img ? <img src={pic(e.img, 96, 72)} alt="" loading="lazy"/> : <span className="ph"/>}<span className="t"><b>{e.name}</b><small>{e.kind === 'pilot' ? 'טייס אוטומטי, עוד לא בתור' : `${e.title}${e.pos ? ` · #${e.pos}` : ''}`}</small></span><time>{e.running ? 'עכשיו' : e.at ? clock(e.at) : ''}</time></Chip></div> })}
    </aside></div>
    <DragOverlay dropAnimation={null}>{drag && <div className={`mcal-ev mcal-ghost ${EV[drag.kind].tone} plan`}><span className={`mcal-dot ${EV[drag.kind].tone}`}/>{drag.at && <time>{clock(drag.at)}</time>}<span>{drag.short}</span></div>}</DragOverlay>
    </DndContext>
    <div className="mcal-list">{!phoneDays.length && <div className="mcal-empty">אין מה להציג בחודש הזה.</div>}
      {phoneDays.map(k => { const dt = new Date(`${k}T12:00:00Z`); return <div className={`mcal-ld${k === today ? ' today' : ''}${k < today ? ' past' : ''}`} key={k} aria-label={dt.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}>
        <div className="mcal-date"><b>{dt.getUTCDate()}</b><span>{k === today ? 'היום' : dt.toLocaleDateString('he-IL', { weekday: 'short', timeZone: 'UTC' })}</span></div>
        <div>{byDay[k].map(e => <button type="button" key={keyOf(e)} className="mcal-row" aria-haspopup="dialog" onClick={x => pin(e, x.currentTarget)}>
          {e.img ? <img src={pic(e.img, 88, 66)} alt="" loading="lazy"/> : <span className="ph"/>}
          <span style={{ minWidth: 0 }}><b>{e.name}</b>{e.title && <small dir="auto">{e.title}</small>}</span>
          <span className={`mcal-tag ${EV[e.kind].tone}`}>{e.plan && e.at ? clock(e.at) : word(e)}</span>
        </button>)}</div></div> })}</div>
    <p className="mcal-foot"><BIcon name="info" size={14}/> מעבר עם העכבר מציג את המודעה, לחיצה פותחת את הפעולות, ובקשה שמחכה בתור אפשר לגרור ליום אחר. מה שעלה מופיע לפי התאריך שפייסבוק מציגה. מה שמתוזמן מופיע בשעה הצפויה, ומתבצע כשמחשב המשרד דולק ו-Chrome פתוח.</p>
    {peek && createPortal(<>{peek.pinned && <div className="mcal-scrim" onClick={close}/>}
      <Peek key={keyOf(peek.e)} e={peek.e} pos={peek.pos} pinned={peek.pinned} can={can && !!onMove} busy={busy} today={today} twins={peek.e.c ? cards.filter(x => x.l && x.p.id === peek.e.c.p.id && ['active', 'pending'].includes(x.l.status)).length : 0} onDedupe={onDedupe} onClose={close} onOpen={onOpen} onEdit={onEdit} onCancel={onCancel} onDate={onDate} onMove={(e, at) => move(e, at)}/></>, document.body)}
  </div>
}
