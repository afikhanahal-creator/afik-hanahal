// "מרקטפלייס" → "המודעות", the main tab (2026-12-30 — the office: "see clearly which ads are active, which wait in the queue, schedule easily, and
// understand when an ad went up last and when it goes up again"). It took the place of two tabs that told the same thing in three lists with
// three different counts. Top to bottom: one line that says what is on and what is next; the board of the coming week, three moments a day,
// where a free moment is a button; and one row per ad: active or not, went up, goes up again, one action. Rules: lib/market-lineup.js. The windows
// it opens and everything a row's "⋯" does are MarketAds', which renders this view.
import { useEffect, useMemo, useRef, useState } from 'react'
import { DndContext, DragOverlay, MouseSensor, TouchSensor, useSensor, useSensors, useDraggable, useDroppable, pointerWithin, defaultDropAnimationSideEffects } from '@dnd-kit/core'
import { BIcon } from './brandIcons.jsx'
import { STATE, KIND, askWhy } from '../lib/market-now.js'
import { LEDGER_GROUPS, moments } from '../lib/market-lineup.js'
import { dayWord } from './MarketPilot.jsx'
import MarketSchedule, { SCHEDULE_CSS } from './MarketSchedule.jsx'
import MarketSheet from './MarketSheet.jsx'

const TZ = { timeZone: 'Asia/Jerusalem' }
const dayKey = t => new Intl.DateTimeFormat('en-CA', TZ).format(new Date(t))
const clock = iso => new Date(iso).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', ...TZ })
const short = k => (k ? k.split('-').reverse().map(Number).slice(0, 2).join('.') : '')
const daysOld = k => Math.max(0, Math.round((Date.parse(dayKey(Date.now())) - Date.parse(k)) / 864e5))
const ago = k => { const n = daysOld(k); return n === 0 ? 'היום' : n === 1 ? 'אתמול' : `לפני ${n} ימים` }
const inHow = iso => { const m = Math.round((Date.parse(iso) - Date.now()) / 6e4); return m < 3 ? 'עכשיו' : m < 60 ? `בעוד ${m} דקות` : m < 36 * 60 ? `בעוד ${Math.round(m / 60)} שעות` : `בעוד ${Math.round(m / 1440)} ימים` }
const soon = iso => dayKey(iso) === dayKey(Date.now())   // 'in 36 hours' next to 'tomorrow, 17:15' says one thing twice
const pic = (u, w, h) => (/wsrv|property-media\/market\//.test(u) ? u : `https://wsrv.nl/?url=${encodeURIComponent(u)}&w=${w}&h=${h}&fit=cover&output=webp`)
export const UP_WORD = { publish: 'מודעה חדשה', repost: 'העלאה מחדש', renew: 'חידוש' }
const PILL = { live: 'פעילה', review: 'בבדיקה', rejected: 'נחסמה', pending: 'בהמתנה', sold: 'נסגרה', out: 'אזלה', gone: 'הוסרה', none: 'אין מודעה' }
const WD = k => new Date(`${k}T12:00:00Z`).toLocaleDateString('he-IL', { weekday: 'long', timeZone: 'UTC' })

export const NOW_CSS = `/* Hallmark v2.0.0 · app screen · system: DESIGN.md (locked) · shape: status line, week board, ledger · waive: 26b (press and disabled states come from the admin's own button layer) */
.ml{display:flex;flex-direction:column;gap:26px;padding-bottom:80px}.ml button,.ml summary{font-family:inherit}.ml h3{margin:0;font-size:17px;font-weight:700}
.ml :is(button,summary,a,input):focus-visible{outline:2px solid var(--au-brand);outline-offset:2px}
.ml-top{display:flex;flex-direction:column;gap:14px}.ml-hero{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:stretch;border-radius:20px;background:var(--au-s1);border:1px solid var(--au-line)}
.ml-hero>*{min-width:0}.ml-n3{display:flex;padding:8px}.ml-n3 button{display:flex;flex-direction:column;justify-content:center;gap:1px;min-width:104px;padding:10px 16px;border:0;border-radius:14px;background:none;color:var(--au-text);text-align:right;cursor:pointer;transition:background-color .15s}
.ml-n3 b{font-size:38px;line-height:1.05;font-weight:700;letter-spacing:-.02em;font-variant-numeric:tabular-nums}.ml-n3 span{font-size:13.5px;color:var(--au-text2);white-space:nowrap}.ml-n3 .on b{color:var(--au-green-text)}.ml-n3 .care b{color:var(--au-amber-text)}
.ml-nx{display:grid;grid-template-columns:112px minmax(0,1fr) auto;gap:16px;align-items:center;padding:12px 18px;border:0;border-inline:1px solid var(--au-line);background:none;color:var(--au-text);text-align:right;cursor:pointer;font:inherit}.ml-nx img,.ml-nx .ph{display:block;width:112px;height:84px;border-radius:12px;object-fit:cover;background:rgba(var(--ov),.07)}
.ml-nx b{display:block;font-size:17.5px;line-height:1.3;font-weight:700;letter-spacing:-.01em;overflow-wrap:anywhere}.ml-nx span span{display:block;font-size:13.5px;line-height:1.5;color:var(--au-text2)}.ml-nx .t{text-align:left}.ml-nx .t b{font-size:26px;letter-spacing:-.02em;font-variant-numeric:tabular-nums;white-space:nowrap}
.ml-hero>.mk-btn{align-self:center;margin:0 18px;min-height:44px}.ml-hero p{margin:0;align-self:center;padding:14px 20px;border-inline:1px solid var(--au-line);font-size:15.5px;line-height:1.5}
.ml-sys{display:flex;gap:4px 22px;flex-wrap:wrap;align-items:center;font-size:13px;color:var(--au-text2)}.ml-sys b{font-weight:600;color:var(--au-text)}.ml-sys .ma-more{font-size:13px}
.ml-bh{display:flex;gap:6px 16px;align-items:baseline;flex-wrap:wrap;margin-bottom:12px}.ml-bh p{margin:0;font-size:13.5px;color:var(--au-text2)}.ml-bh .ma-more{margin-inline-start:auto}
.ml-b{display:grid;grid-template-columns:104px repeat(7,minmax(0,1fr));border:1px solid var(--au-line);border-radius:16px;overflow:hidden;background:var(--au-s1)}
.ml-b>*{border-inline-start:1px solid var(--au-line);border-top:1px solid var(--au-line);min-width:0}.ml-b>:nth-child(8n+1){border-inline-start:0}.ml-b>:nth-child(-n+8){border-top:0}
.ml-bd{padding:10px 10px 9px;font-size:13px;color:var(--au-text2)}.ml-bd b{display:block;font-size:14.5px;color:var(--au-text)}.ml-bd.now{background:rgba(var(--brand-rgb),.08)}
.ml-bm{padding:12px;font-size:12.5px;color:var(--au-text2)}.ml-bm b{display:block;font-size:15px;color:var(--au-text);font-variant-numeric:tabular-nums}
.ml-c{display:flex;flex-direction:column;gap:6px;padding:6px;min-height:104px}
.ml-c .free{flex:1;display:flex;align-items:center;justify-content:center;gap:5px;border:1px dashed var(--au-line2);border-radius:10px;background:none;color:var(--au-text2);font-size:13px;font-weight:600;cursor:pointer;transition:background-color .15s,color .15s,border-color .15s}.ml-c .none{margin:auto;font-size:12.5px;color:var(--au-text2)}
.ml-it{display:flex;flex-direction:column;gap:4px;width:100%;padding:0 0 6px;border:1px solid var(--au-line2);border-radius:10px;overflow:hidden;background:var(--au-pop);color:var(--au-text);text-align:right;cursor:pointer}.ml-it img,.ml-it .ph{display:block;width:100%;aspect-ratio:16/8;object-fit:cover;background:rgba(var(--ov),.07)}
.ml-it b{padding:0 7px;font-size:12.5px;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.ml-it small{padding:0 7px;font-size:12px;color:var(--au-text2)}.ml-it.plan{border-style:dashed;background:transparent}.ml-it.run{border-color:#C08A2E}
.ml-it.can{cursor:grab;touch-action:manipulation}.ml-it.away{opacity:.28}.ml-it.lift{cursor:grabbing;height:auto;border-style:solid;background:var(--au-pop);box-shadow:0 14px 34px rgba(0,0,0,.26);transform:scale(1.04);transition:transform .18s var(--ease-out),box-shadow .18s var(--ease-out)}@starting-style{.ml-it.lift{transform:scale(1);box-shadow:none}}
.ml-c.ok{background:rgba(var(--brand-rgb),.06)}.ml-c.over{background:rgba(var(--brand-rgb),.2);box-shadow:inset 0 0 0 2px var(--au-brand)}.ml-c .drop{flex:1;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:600;color:var(--au-brand-text)}.ml-b.drag .ml-c:not(.ok) .none,.ml-b.drag .ml-c:not(.ok) .free{visibility:hidden}
.ml-cy{display:grid;grid-column:span 2;grid-template-columns:minmax(0,1fr) minmax(0,1.45fr);column-gap:16px;row-gap:9px;min-width:0}@supports(grid-template-columns:subgrid){.ml-cy{grid-template-columns:subgrid}}
.ml-tk{grid-column:1/-1;position:relative;height:4px;border-radius:9px;background:rgba(var(--ov),.1)}.ml-tk i{position:absolute;inset:0;border-radius:9px;background:var(--au-brand);transform-origin:right}.ml-tk.open{background:none;border-top:2px dashed var(--au-line2);height:0;border-radius:0}
.ml-all{display:flex;flex-direction:column;gap:12px}.ml-all>.mf{display:contents}.ml-all .ma-tabs{position:sticky;top:0;z-index:6;margin-inline:-8px;padding:8px;border-radius:14px;background:var(--au-bg)}@supports((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.ml-all .ma-tabs{background:color-mix(in srgb,var(--au-bg) 72%,transparent);-webkit-backdrop-filter:blur(18px) saturate(170%);backdrop-filter:blur(18px) saturate(170%)}}
@media(prefers-reduced-transparency:reduce){.ml-all .ma-tabs{background:var(--au-bg);-webkit-backdrop-filter:none;backdrop-filter:none}}
.ml-w>.msc{transition:opacity .2s var(--ease-out),transform .2s var(--ease-out)}@starting-style{.ml-w>.msc{opacity:0;transform:translateY(-8px)}}.ml-toast{transition:opacity .25s var(--ease-out),transform .25s var(--ease-out)}@starting-style{.ml-toast{opacity:0;transform:translateY(16px)}}
@media(hover:hover) and (pointer:fine){.ml-n3 button:hover,.ml-nx:hover{background:rgba(var(--ov),.035)}.ml-c .free:hover{background:rgba(var(--brand-rgb),.09);border-color:var(--au-brand);color:var(--au-brand-text)}.ml-it:hover{border-color:var(--au-brand)}.ml-r:hover{background:rgba(var(--ov),.025)}.ml-n:hover b{text-decoration:underline;text-underline-offset:3px}}
.ml-tip{border:1px solid var(--au-line);border-radius:14px;background:var(--au-s1);padding:2px 16px}.ml-tip>summary{display:flex;gap:10px;align-items:center;min-height:46px;cursor:pointer;font-size:14.5px;font-weight:600;color:var(--au-text);list-style:none}.ml-tip>summary::-webkit-details-marker{display:none}.ml-tip>summary svg{margin-inline-start:auto;color:var(--au-text2)}.ml-tip[open]>summary>svg:last-child{transform:rotate(180deg)}.ml-tip>summary small{font-weight:400;font-size:13px;color:var(--au-text2);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ml-td{display:flex;gap:10px 16px;align-items:center;border-top:1px solid var(--au-line);padding:11px 0}.ml-td>span{flex:1 1 220px;min-width:0}.ml-td b{display:block;font-size:14.5px}.ml-td small{font-size:13px;color:var(--au-text2)}
.ml-tip .mp{border:0!important;border-radius:0;padding:4px 0 16px;border-top:1px solid var(--au-line)!important}
.ml-list{border:1px solid var(--au-line);border-radius:16px;background:var(--au-s1);overflow:clip}
.ml-g{display:flex;gap:10px;align-items:baseline;padding:18px 18px 8px;border-top:1px solid var(--au-line)}.ml-list>div:first-child .ml-g{border-top:0}.ml-g h4{margin:0;font-size:15.5px;font-weight:700}.ml-g span{font-size:13px;color:var(--au-text2)}
.ml-r,.ml-h{display:grid;grid-template-columns:22px 92px minmax(0,1.7fr) 128px minmax(0,1fr) minmax(0,1.45fr) 66px 172px;gap:16px;align-items:center;padding:12px 18px}.ml-r{border-top:1px solid var(--au-line)}.ml-g+.ml-w .ml-r{border-top:0}
.ml-h{padding-block:10px;font-size:13px;font-weight:600;color:var(--au-text2);background:rgba(var(--ov),.03)}.ml-w.new .ml-r{background:rgba(47,138,95,.1)}.ml-w.open{box-shadow:inset 0 0 0 1px rgba(var(--brand-rgb),.4)}
.ml-ph{display:block;width:92px;height:69px;padding:0;border:0;border-radius:10px;overflow:hidden;background:rgba(var(--ov),.07);color:var(--au-text2);cursor:pointer}.ml-ph img{display:block;width:100%;height:100%;object-fit:cover}.ml-r.off .ml-ph img{filter:grayscale(.8);opacity:.75}
.ml-n{display:flex;flex-direction:column;gap:2px;min-width:0;border:0;background:none;padding:0;text-align:right;color:var(--au-text);cursor:pointer}.ml-n b{font-size:15px;line-height:1.35;overflow-wrap:anywhere}.ml-n span,.ml-n small{font-size:13px;line-height:1.45;color:var(--au-text2)}.ml-n small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}.ml-n .bad{color:var(--au-red-text);font-weight:600}
.ml-s{display:inline-flex;align-items:center;gap:7px;justify-self:start;padding:5px 11px;border-radius:999px;font-size:13px;font-weight:700;background:rgba(var(--ov),.07);color:var(--au-text2)}.ml-s i{flex:none;width:10px;height:10px;border-radius:50%;background:var(--au-text2)}.ml-s.on{background:rgba(47,138,95,.14);color:var(--au-green-text)}.ml-s.on i{background:#2F8A5F}.ml-s.amber{background:rgba(192,138,46,.15);color:var(--au-amber-text)}.ml-s.amber i{background:#C08A2E}.ml-s.red{background:rgba(180,69,63,.12);color:var(--au-red-text)}.ml-s.red i{background:#B4453F}
.ml-v{display:flex;flex-direction:column;gap:2px;min-width:0;font-size:14px;color:var(--au-text)}.ml-v b{font-size:15px;font-weight:700;font-variant-numeric:tabular-nums}.ml-v small{font-size:13px;line-height:1.45;color:var(--au-text2)}.ml-v .day{display:block;font-weight:400}.ml-v .lbl{display:none}.ml-v .no{color:var(--au-text2)}.ml-v .ask{color:var(--au-amber-text)}
.ml-v.num b{font-size:16px}.ml-act{display:flex;gap:8px;justify-content:flex-end}.ml-act .mk-btn:not(.ma-morebtn){flex:1 1 auto;min-height:40px;padding:0 12px;white-space:nowrap}
.ml-more{grid-column:2/-1;margin:0;font-size:13.5px;line-height:1.5;color:var(--au-text)}.ml-more .ma-job{margin:0}
.ml-empty{margin:0;padding:26px 18px;font-size:14.5px;line-height:1.6;color:var(--au-text2)}.ml-empty .mk-btn{margin-top:10px}
.ml-toast{position:fixed;z-index:60;inset-inline:16px;bottom:22px;margin-inline:auto;width:fit-content;max-width:min(560px,calc(100vw - 32px));display:flex;gap:8px 16px;align-items:center;flex-wrap:wrap;padding:11px 18px;border-radius:14px;background:#1B1E33;color:#F3F0E8;font-size:14.5px;line-height:1.5;box-shadow:0 10px 30px rgba(0,0,0,.28)}.ml-toast button{border:0;background:none;color:#B9C0F0;font-size:14.5px;font-weight:700;cursor:pointer;min-height:36px;padding:0 4px;text-decoration:underline;text-underline-offset:3px}
.ml-pick{list-style:none;margin:0;padding:0;border:1px solid var(--au-line);border-radius:14px;max-height:min(420px,46dvh);overflow:auto}.ml-pick li+li{border-top:1px solid var(--au-line)}.ml-pick button{display:grid;grid-template-columns:64px minmax(0,1fr);gap:12px;align-items:center;width:100%;padding:9px 12px;border:0;background:none;color:var(--au-text);text-align:right;font:inherit;cursor:pointer}.ml-pick button[aria-pressed=true]{background:rgba(var(--brand-rgb),.12);box-shadow:inset 0 0 0 2px var(--au-brand)}.ml-pick img,.ml-pick .ph{display:block;width:64px;height:48px;border-radius:8px;object-fit:cover;background:rgba(var(--ov),.07)}.ml-pick b{display:block;font-size:14.5px}.ml-pick small{font-size:13px;color:var(--au-text2)}
.ml-ag{display:none}
@media(max-width:1320px){.ml-nx{grid-template-columns:84px minmax(0,1fr) auto;gap:12px;padding-inline:14px}.ml-nx img,.ml-nx .ph{width:84px;height:63px}.ml-n3 button{min-width:84px;padding-inline:12px}.ml-n3 b{font-size:32px}.ml-cy{column-gap:12px;grid-template-columns:minmax(0,1fr) minmax(0,1.35fr)}@supports(grid-template-columns:subgrid){.ml-cy{grid-template-columns:subgrid}}.ml-r,.ml-h{grid-template-columns:22px 76px minmax(0,1.6fr) 118px minmax(0,1fr) minmax(0,1.35fr) 152px;gap:12px;padding-inline:14px}.ml-ph{width:76px;height:57px}.ml-v.num,.ml-h .num{display:none}.ml-b{grid-template-columns:84px repeat(7,minmax(0,1fr))}.ml-it small{display:none}}
@media(max-width:1040px){.ml-dragtip{display:none}.ml-hero{grid-template-columns:minmax(0,1fr) auto}.ml-hero .ml-nx,.ml-hero p{grid-column:1/-1;grid-row:2;border-inline:0;border-top:1px solid var(--au-line);border-radius:0 0 20px 20px}.ml-b{display:none}.ml-r .ml-cy{grid-column:1/-1;grid-template-columns:minmax(0,1fr);row-gap:8px}.ml-tk{margin:3px 0 4px}.ml-ag{display:block;border:1px solid var(--au-line);border-radius:14px;background:var(--au-s1);padding:0 14px}
.ml-ad{display:grid;grid-template-columns:92px minmax(0,1fr);gap:4px 12px;padding:12px 0;border-top:1px solid var(--au-line)}.ml-ad:first-child{border-top:0}.ml-ad>div:first-child b{display:block;font-size:14.5px}.ml-ad>div:first-child span{font-size:12.5px;color:var(--au-text2)}.ml-ad>div:last-child{display:flex;flex-direction:column;gap:7px}
.ml-ai{display:grid;grid-template-columns:44px 56px minmax(0,1fr);gap:10px;align-items:center;width:100%;min-height:46px;border:0;background:none;padding:0;color:var(--au-text);text-align:right;cursor:pointer}.ml-ai>b{font-size:14px;font-variant-numeric:tabular-nums}.ml-ai img,.ml-ai .ph{display:block;width:56px;height:42px;border-radius:8px;object-fit:cover;background:rgba(var(--ov),.07)}.ml-ai span b{display:block;font-size:14px}.ml-ai span small{font-size:12.5px;color:var(--au-text2)}
.ml-af{display:flex;gap:6px;flex-wrap:wrap}.ml-af button{min-height:40px;padding:0 12px;border:1px dashed var(--au-line2);border-radius:10px;background:none;color:var(--au-brand-text);font-size:13px;font-weight:600;cursor:pointer}
.ml-h{display:none}.ml-r{grid-template-columns:22px 92px minmax(0,1fr);gap:10px 12px;padding:14px}.ml-ph{width:92px;height:69px}.ml-r .ml-s{grid-column:3}.ml-r .ml-n{grid-column:3}.ml-r .ml-ph{grid-row:1/3;grid-column:2;align-self:start}.ml-r .ml-ck{grid-row:1/3}
.ml-r .ml-v:not(.num){display:grid;grid-template-columns:118px minmax(0,1fr);gap:0 12px}.ml-v .day{display:inline;font-weight:400;font-size:13px}.ml-v .lbl{display:block;grid-row:1/6;font-size:13.5px;color:var(--au-text2)}.ml-v>:not(.lbl){grid-column:2}.ml-act{grid-column:1/-1}.ml-act .mk-btn{min-height:44px!important}.ml-more{grid-column:1/-1}}
@media(max-width:640px){.ml-pick{max-height:min(300px,32dvh)}.ml{gap:22px}.ml .ma-tabs{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.ml .ma-tabs::-webkit-scrollbar{display:none}.ml .ma-tabs button{flex:none}.ml-ad{grid-template-columns:minmax(0,1fr)}.ml-ad>div:first-child{display:flex;gap:8px;align-items:baseline}.ml-list .ml-r{gap:8px 12px}.ml-all .ma-tabs{margin-inline:-6px;padding-inline:6px}.ml-hero{grid-template-columns:minmax(0,1fr)}.ml-n3 button{flex:1;min-width:0;padding:8px 10px}.ml-n3 b{font-size:32px}.ml-nx{padding:12px 14px}.ml-nx b{font-size:16px}.ml-nx .t b{font-size:21px}.ml-hero>.mk-btn{grid-row:3;margin:0 14px 14px;min-height:46px}.ml-td{flex-wrap:wrap}.ml-td .mk-btn{flex:1 1 100%;min-height:44px}.ml-toast{bottom:calc(74px + env(safe-area-inset-bottom))}.ml-tip>summary small{display:none}}
@media(prefers-reduced-motion:reduce){.ml *{transition:none!important}.ml-it.lift{transform:none}}
`

// the board's pieces: a scheduled ad that can be picked up, and a moment it can be let go on. The mouse needs 6 px, so a click still opens the ad; a finger holds
function Item({ id, x, can, className = '', children, ...o }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id, data: { x }, disabled: !can })
  return <button type="button" ref={setNodeRef} {...listeners} {...o} className={`${className}${can ? ' can' : ''}${isDragging ? ' away' : ''}`}>{children}</button>
}
function Moment({ id, ok, children }) {
  const { setNodeRef, isOver } = useDroppable({ id, disabled: !ok })
  return <div ref={setNodeRef} data-moment={id} className={`ml-c${ok ? ' ok' : ''}${ok && isOver ? ' over' : ''}`}>{children}</div>
}
const useNarrow = () => { const q = '(max-width:640px)', [n, setN] = useState(() => matchMedia(q).matches); useEffect(() => { const m = matchMedia(q), f = () => setN(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, []); return n }
const itemId = x => (x.job ? `j:${x.job.id}` : `p:${x.p?.id}:${x.ref || ''}`)
const DROP = { duration: 240, easing: 'cubic-bezier(.23,1,.32,1)', sideEffects: defaultDropAnimationSideEffects({ styles: { active: { opacity: '0' } } }) }

/** an ad for a free moment of the board: the ones that can go up, the one that went up longest ago first */
function PickFor({ Dialog, handle, slot, rows, nameOf, kindsOf, busy, onGo, onClose }) {
  const list = rows.map(r => ({ r, kinds: kindsOf(r.c).filter(k => !k.why) })).filter(x => x.kinds.length && x.r.next.type !== 'job')
  const [id, setId] = useState(''), [kind, setKind] = useState(''), [err, setErr] = useState(''), [go, setGo] = useState(false), x = list.find(z => z.r.id === id), k = x?.kinds.find(z => z.k === kind) || x?.kinds[0]
  const when = `${dayWord(slot.day)}, ${slot.at}`
  const save = async () => { if (!x) return; setGo(true); setErr(''); const r = await onGo(x.r.c, k.k, { day: slot.day, hour: slot.due }); if (r?.error) { setErr(r.error); setGo(false) } }
  return <Dialog handle={handle} title={`מה להעלות ${/^יום/.test(when) ? 'ב' : ''}${when}?`} onClose={onClose} onSubmit={save}>
    {!list.length ? <p>אין כרגע מודעה פנויה: לכולן כבר יש מועד, או שמשהו חוסם אותן. הסיבה כתובה בשורה של כל מודעה.</p>
      : <ul className="ml-pick">{list.map(({ r }) => <li key={r.id}><button type="button" aria-pressed={id === r.id} onClick={() => { setId(r.id); setKind('') }}>{r.c.p.image ? <img src={pic(r.c.p.image, 128, 96)} alt="" loading="lazy"/> : <span className="ph"/>}<span><b>{nameOf(r.c)}</b><small>{r.up ? `עלתה ${ago(r.up)}` : 'עוד אין לה מודעה'}{r.next.type === 'pilot' ? `, בטייס האוטומטי ל${dayWord(r.next.day)}` : ''}</small></span></button></li>)}</ul>}
    {x && x.kinds.length > 1 && <div className="msc-l"><span>איך היא עולה שוב?</span><div className="msc-k msc" style={{ padding: 0, border: 0, background: 'none', flexDirection: 'row' }}>{x.kinds.map(z => <button type="button" key={z.k} aria-pressed={k.k === z.k} onClick={() => setKind(z.k)}><b>{z.he}</b><small>{z.sub}</small></button>)}</div></div>}
    {k?.warn && <p className="msc-w red"><b>{k.warn}</b></p>}
    {err && <div className="mk-note red" role="alert">{err}</div>}
    <div className="mk-row">{!!list.length && <button className="mk-btn pri" disabled={busy || go || !x}>{go ? 'שומר…' : x ? `${k.go} ל${when}` : 'בוחרים מודעה'}</button>}<button type="button" className="mk-btn" onClick={() => (handle?.current ? handle.current.close() : onClose())}>ביטול</button></div>
  </Dialog>
}

export default function MarketNow({ rows, groupBy, total, week, days, nameOf, upNext, stopped, onAir, counts, onShow, can, off, busy, lock, kindsOf, whyDelay, warnOf, extraOf, clicksOf, pick, setPick, onOpen, onNew, onWrite, onRemove, onDedupe, twinOnly, onSchedule, onMove, onCancel, onPlan, more, Dialog, sys, notes, todo, pilotBar, filters, empty, dialogs }) {
  const [open, setOpen] = useState(''), [slot, setSlot] = useState(null), [toast, setToast] = useState(null)
  const narrow = useNarrow(), sheet = useRef(null), [drag, setDrag] = useState(null), [moved, setMoved] = useState(null), calm = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }))
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 14000); return () => clearTimeout(t) }, [toast])
  const itemName = x => nameOf({ p: x.p }) || x.l?.title || x.job?.title || 'פריט אישי'
  const at = n => (n.running ? 'עולה עכשיו' : n.type === 'pilot' ? dayWord(n.day) : n.at ? `${dayWord(dayKey(n.at))}, ${clock(n.at)}` : stopped ? 'הכול עצור' : 'ממתינה למחשב')
  const shut = () => { if (sheet.current) sheet.current.close(); else { setOpen(''); setSlot(null) } }
  // where a request stands now, so a move can be taken back (a moment that already passed can't)
  const placeOf = id => { for (const d of days) for (const m of moments(d)) if (!m.past && m.items.some(x => x.job?.id === id)) return { day: m.day, hour: m.due }; return null }
  const say = (text, c, undo, undoHe) => setToast({ text, c, undo, undoHe })
  const lands = when => `${/^יום/.test(dayWord(when.day)) ? 'ב' : ''}${dayWord(when.day)}`
  const schedule = async (c, kind, when) => { const r = await onSchedule(c, kind, when); if (!r.error) { shut(); say(`${nameOf(c)}: ${UP_WORD[kind]} ${lands(when)}`, c.id, r.made?.length ? async () => { for (const id of r.made) await onCancel(id) } : null, 'ביטול התזמון') } return r }
  const move = async (job, when, title, c) => { const was = placeOf(job.id), r = await onMove(job, when); if (!r.error) { shut(); say(`${title}: עבר ל${dayWord(when.day)}`, c, was && (was.day !== when.day || was.hour !== when.hour) ? () => move(job, was, title, c) : null, 'ביטול ההזזה') } return r }
  const undo = async () => { const t = toast; setToast(null); await t.undo() }
  const cardOf = x => total.find(r => String(r.c.p.id) === String(x.p?.id) && (!x.ref || r.c.ref === x.ref))?.c
  const canDrag = x => can && !off && !stopped && !busy && !moved && (x.type === 'job' ? x.job.status === 'waiting' && !x.running : !!cardOf(x) && kindsOf(cardOf(x)).some(k => k.k === x.kind && !k.why))
  const takes = (x, m) => !!x && !m.past && !m.items.length && (m.free || x.from === m.day)

  const itemEl = (x, mo) => { const n = itemName(x); return <Item key={itemId(x)} id={itemId(x)} x={x} can={canDrag(x)} className={`ml-it${x.type === 'job' ? x.running ? ' run' : '' : ' plan'}`} onClick={() => onOpen(x)} aria-label={`${n}: ${UP_WORD[x.kind]}${canDrag(x) ? '. אפשר לגרור למועד אחר' : ''}`}>{x.photo ? <img src={pic(x.photo, 240, 120)} alt="" loading="lazy"/> : <span className="ph"/>}<b>{n}</b><small>{x.running ? 'עולה עכשיו' : x.type === 'job' ? `${UP_WORD[x.kind]}${x.at && clock(x.at) !== mo ? `, ${clock(x.at)}` : ''}` : 'הטייס האוטומטי'}</small></Item> }
  // a dropped ad stands in its new moment at once, while the server saves it
  const wk = useMemo(() => week.map(d => { const ms = moments(d).map(m => ({ ...m, items: m.items.map(x => ({ ...x, from: d.day })) })); return { ...d, ms } }).map(d => (moved ? { ...d, ms: d.ms.map(m => { const items = m.items.filter(x => itemId(x) !== moved.id), here = m.day === moved.day && m.at === moved.at; return here ? { ...m, items: [...items, { ...moved.x, at: null, from: d.day }], free: false } : { ...m, items } }) } : d)), [week, moved]), anyWeek = week.some(d => d.items.length)
  const drop = async ({ active, over }) => {
    const x = active.data.current?.x; setDrag(null); if (!x || !over) return
    const [day, at] = String(over.id).split('|'), m = wk.find(d => d.day === day)?.ms.find(z => z.at === at); if (!m || !takes(x, m)) return
    const when = { day, hour: m.due }, c = cardOf(x); setMoved({ id: active.id, x, day, at })
    const r = x.type === 'job' ? await move(x.job, when, itemName(x), c?.id) : await schedule(c, x.kind, when)
    setMoved(null); if (r?.error) say(`לא הוזזה: ${r.error}`, c?.id)
  }

  const nextCell = r => { const n = r.next, c = r.c
    if (n.type === 'ask') return <><b className="ask">מחכה להחלטה שלכם</b><small>{askWhy(n.job)}</small></>
    if (n.held) return <><b className="ask">מחכה למודעה הכפולה</b><small>{UP_WORD[n.job.kind]} תצא אחרי שתבדקו את המודעה הישנה.</small></>
    if (n.type === 'job') return <><b>{at(n)}</b><small>{n.goesUp ? UP_WORD[n.job.kind] : KIND[n.job.kind]}{!n.running && n.at && soon(n.at) ? `, ${inHow(n.at)}` : ''}</small>{whyDelay(n) && <small className="ask">ביקשתם {dayWord(dayKey(n.job.due))}, {clock(n.job.due)}. {whyDelay(n)}.</small>}</>
    if (n.type === 'pilot') return <><b>{at(n)}</b><small>{UP_WORD[n.kind] || 'תמונה ראשית אחרת'}, בטייס האוטומטי</small></>
    return <><span className="no">{c.p.onMarket ? 'אין מועד' : 'הנכס לא בשיווק'}</span>{n.skip && c.p.onMarket && <small>{n.skip}</small>}</> }
  const action = r => { const n = r.next, c = r.c, name = nameOf(c), toggle = () => setOpen(open === r.id ? '' : r.id)
    if (n.type === 'ask') return <button type="button" className="mk-btn pri" onClick={() => onOpen(c.id)} aria-label={`לבדיקה: ${name}`}>לבדיקה</button>
    if (n.held) return <button type="button" className="mk-btn" onClick={() => onOpen(total.find(x => x.next.job?.id === n.held.id)?.id || c.id)} aria-label={`לבדיקה: ${name}, המודעה הכפולה`}>לבדיקה</button>
    if (n.type === 'job') return n.running || n.job.status !== 'waiting' || !n.goesUp ? <button type="button" className="mk-btn" onClick={() => onOpen(c.id)}>פרטים</button> : <button type="button" className="mk-btn" title={lock} disabled={off} aria-expanded={open === r.id} onClick={toggle} aria-label={`שינוי מועד: ${name}`}>שינוי מועד</button>
    if (c.l && !c.p.onMarket) return <button type="button" className="mk-btn" title={lock} disabled={off} onClick={() => onRemove(c)} aria-label={`מחיקת המודעה: ${name}`}>מחיקת המודעה</button>
    if (!c.l) { const w = kindsOf(c)[0]?.why; return <button type="button" className="mk-btn pri" title={w || lock} disabled={off || !!w} onClick={() => onWrite(c)} aria-label={`יצירת מודעה: ${name}`}>יצירת מודעה</button> }
    if (twinOnly(c)) return <button type="button" className="mk-btn" title={lock} disabled={off} onClick={() => onDedupe(c)} aria-label={`מחיקת הכפולה: ${name}`}>מחיקת הכפולה</button>
    const ks = kindsOf(c), no = ks.every(k => k.why)
    return <button type="button" className="mk-btn" title={no ? ks[0].why : lock} disabled={off || no} aria-expanded={open === r.id} onClick={toggle} aria-label={`תזמון: ${name}`}><BIcon name="calendar" size={16}/> {n.type === 'pilot' ? 'מועד אחר' : 'תזמון'}</button> }

  const panel = r => { const c = r.c, job = r.next.type === 'job' ? r.next.job : null; return <MarketSchedule kinds={kindsOf(c)} job={job} days={days} busy={busy} nameOf={itemName} onClose={shut} onGo={(kind, when) => (job ? move(job, when, nameOf(c), c.id) : schedule(c, kind, when))}/> }
  // from the day it went up to the day it goes up again: how much of the wait is behind us
  const track = r => { const n = r.next, to = n.type === 'job' && n.goesUp ? (n.running ? Date.now() : Date.parse(n.at || 0)) : n.type === 'pilot' ? Date.parse(`${n.day}T12:00:00Z`) : 0
    if (!r.c.l || !r.up || n.type === 'ask' || n.held) return null
    if (!to) return <span className="ml-tk open" aria-hidden="true"/>
    const a = Date.parse(`${r.up}T09:00:00Z`), f = Math.max(0.03, Math.min(1, (Date.now() - a) / Math.max(1, to - a))); return <span className="ml-tk" aria-hidden="true"><i style={{ transform: `scaleX(${f.toFixed(3)})` }}/></span> }

  const rowEl = r => { const { c } = r, { p, l } = c, st = STATE[c.state] || STATE.none, on = c.state === 'live', name = nameOf(c), img = p.image || l?.thumb, bad = warnOf(c), x = extraOf(c), v = clicksOf(c), job = r.next.type === 'job' ? r.next.job : null
    const why = r.next.type === 'none' && l && p.onMarket && !twinOnly(c) && kindsOf(c).every(k => k.why) ? kindsOf(c)[0].why : r.next.type === 'none' && !l ? kindsOf(c)[0]?.why : ''
    return <article key={r.id} className={`ml-w${open === r.id ? ' open' : ''}${toast?.c === r.id ? ' new' : ''}`} aria-label={`${name}${c.of > 1 ? `, מודעה ${c.i}` : ''}`}><div className={`ml-r${r.live ? '' : ' off'}`}>
      <span className="ml-ck">{l && <input type="checkbox" checked={pick.includes(c.ref)} aria-label={`סימון: ${name}, ${l.title}`} onChange={e => setPick(e.target.checked ? [...pick, c.ref] : pick.filter(z => z !== c.ref))}/>}</span>
      <button type="button" className="ml-ph" onClick={() => onOpen(c.id)} aria-label={`כל הפרטים והתמונות: ${name}`}>{img ? <img src={pic(img, 184, 138)} alt="" loading="lazy"/> : <BIcon name="image" size={22}/>}</button>
      <button type="button" className="ml-n" onClick={() => onOpen(c.id)}><b>{name}</b><span>{[p.rent ? 'להשכרה' : 'למכירה', p.type, p.price > 1 ? `₪${Number(p.price).toLocaleString('he-IL')}` : ''].filter(Boolean).join(', ')}{c.of > 1 ? `, מודעה ${c.i} מתוך ${c.of}` : ''}</span>{l && <small dir="auto">{l.title}</small>}{bad.map(t => <span key={t} className="bad">{t}</span>)}</button>
      <span className={`ml-s ${on ? 'on' : c.state === 'none' ? 'mute' : st.tone}`}><i/>{PILL[c.state] || PILL.none}</span>
      <div className="ml-cy"><div className="ml-v"><span className="lbl">עלתה לאחרונה</span>{r.up ? <b>{ago(r.up)} <small className="day">{short(r.up)}</small></b> : <span className="no">{l ? 'לא ידוע' : 'עוד לא עלתה'}</span>}</div>
      <div className="ml-v"><span className="lbl">תעלה שוב</span>{nextCell(r)}</div>{track(r)}</div>
      <div className="ml-v num">{v == null ? <span className="no">אין</span> : <b>{v}</b>}</div>
      <div className="ml-act">{action(r)}{more(c, job)}</div>
      {(x || why) && <div className="ml-more">{x}{why && <p style={{ margin: 0 }}>אי אפשר להעלות כרגע: {why}</p>}</div>}
    </div>{open === r.id && !narrow && panel(r)}</article> }

  const groups = groupBy ? Object.entries(LEDGER_GROUPS).map(([k, he]) => ({ k, he, list: rows.filter(r => r.group === k) })).filter(g => g.list.length) : [{ k: 'all', he: '', list: rows }]
  return <div className="ml"><style>{NOW_CSS + SCHEDULE_CSS}</style>
    <div className="ml-top"><div className="ml-hero">
      <div className="ml-n3" role="group" aria-label="מצב המודעות">{[['live', onAir, onAir === 1 ? 'פעילה עכשיו' : 'פעילות עכשיו', 'on'], ['next', counts.next, 'עם מועד הבא', ''], ...(counts.care ? [['care', counts.care, counts.care === 1 ? 'צריכה אתכם' : 'צריכות אתכם', 'care']] : [])].map(([k, n, he, cls]) => <button type="button" key={k} className={cls} onClick={() => { onShow(k); setTimeout(() => document.getElementById('ml-all')?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }), 30) }}><b>{n}</b><span>{he}</span></button>)}</div>
      {stopped ? <p><b>הכול עצור.</b> שום דבר לא יעלה עד שתמשיכו.</p> : upNext ? <button type="button" className="ml-nx" onClick={() => onOpen(upNext)}>{upNext.photo || upNext.p?.image ? <img src={pic(upNext.photo || upNext.p.image, 224, 168)} alt=""/> : <span className="ph"/>}<span><b>{itemName(upNext)}</b><span>{upNext.running ? 'עולה ברגע זה' : 'הבאה בתור'}{upNext.kind || upNext.job ? `, ${UP_WORD[upNext.kind || upNext.job.kind]}` : ''}</span></span>
        <span className="t"><b>{upNext.running ? 'עכשיו' : upNext.at ? clock(upNext.at) : dayWord(upNext.day)}</b><span>{upNext.running ? 'במחשב המשרד' : upNext.at ? `${dayWord(dayKey(upNext.at))}${soon(upNext.at) ? `, ${inHow(upNext.at)}` : ''}` : 'בטייס האוטומטי'}</span></span></button> : <p>אין מודעה בתור. לוחצים על מועד פנוי בלוח כדי לבחור מה יעלה.</p>}
      <button type="button" className="mk-btn pri" title={lock} disabled={off} onClick={onNew}><BIcon name="plus" size={16}/> מודעה חדשה</button></div>
      {sys}{notes}{pilotBar}</div>

    <div role="region" aria-labelledby="ml-week"><div className="ml-bh"><h3 id="ml-week">השבוע הקרוב</h3><p>{can ? <>עד שלוש העלאות ביום. לוחצים על מועד פנוי כדי לבחור מה יעלה בו<span className="ml-dragtip">, או גוררים מודעה למועד אחר</span>.</> : 'עד שלוש העלאות ביום.'}</p><button type="button" className="ma-more" onClick={onPlan}>לוח שנה מלא</button></div>
      <DndContext sensors={sensors} collisionDetection={pointerWithin} onDragStart={({ active }) => setDrag(active.data.current.x)} onDragCancel={() => setDrag(null)} onDragEnd={drop} accessibility={{ announcements: { onDragStart: () => 'המודעה הורמה', onDragOver: ({ over }) => (over ? `מעל ${dayWord(String(over.id).split('|')[0])}, ${String(over.id).split('|')[1]}` : ''), onDragEnd: ({ over }) => (over ? 'המודעה הועברה' : 'המודעה חזרה למקומה'), onDragCancel: () => 'המודעה חזרה למקומה' } }}>
      <div className={`ml-b${drag ? ' drag' : ''}`}><div className="ml-bd"/>{wk.map((d, i) => <div key={d.day} className={`ml-bd${i ? '' : ' now'}`}><b>{i ? WD(d.day).replace('יום ', '') : 'היום'}</b>{short(d.day)}</div>)}
        {[0, 1, 2].map(k => [<div key={`m${k}`} className="ml-bm"><b>{wk[0].ms[k].at}</b>{wk[0].ms[k].he}</div>, ...wk.map(d => { const m = d.ms[k]; return <Moment key={d.day + k} id={`${d.day}|${m.at}`} ok={!!drag && takes(drag, m)}>{m.items.map(x => itemEl(x, m.at))}{!m.items.length && (drag && takes(drag, m) ? <span className="drop">לשחרר כאן</span> : m.free && can && !stopped ? <button type="button" className="free" disabled={off} onClick={() => setSlot(m)} aria-label={`מועד פנוי: ${dayWord(d.day)}, ${m.at}. בחירת מודעה`}><BIcon name="plus" size={14}/> פנוי</button> : <span className="none">{m.past ? 'עבר' : m.free ? 'פנוי' : 'מלא'}</span>)}</Moment> })])}</div>
      <DragOverlay dropAnimation={calm ? null : DROP}>{drag && <div className="ml-it lift">{drag.photo ? <img src={pic(drag.photo, 240, 120)} alt=""/> : <span className="ph"/>}<b>{itemName(drag)}</b><small>{UP_WORD[drag.kind]}</small></div>}</DragOverlay></DndContext>
      <div className="ml-ag">{wk.filter((d, i) => i < 2 || d.items.length).map(d => { const f = d.ms.filter(m => m.free); return <div className="ml-ad" key={d.day}><div><b>{['היום', 'מחר'].includes(dayWord(d.day)) ? dayWord(d.day) : WD(d.day)}</b><span>{short(d.day)}</span></div><div>
        {d.ms.flatMap(m => m.items.map((x, i) => <button type="button" className="ml-ai" key={(x.job?.id || x.p?.id) + m.at + i} onClick={() => onOpen(x)}><b>{x.at ? clock(x.at) : m.at}</b>{x.photo ? <img src={pic(x.photo, 112, 84)} alt="" loading="lazy"/> : <span className="ph"/>}<span><b>{itemName(x)}</b><small>{x.running ? 'עולה עכשיו' : x.type === 'job' ? UP_WORD[x.kind] : 'הטייס האוטומטי'}</small></span></button>))}
        {can && !stopped && !!f.length && <div className="ml-af">{f.map(m => <button type="button" key={m.at} disabled={off} onClick={() => setSlot(m)} aria-label={`מועד פנוי: ${dayWord(d.day)}, ${m.at}. בחירת מודעה`}>{m.at} פנוי</button>)}</div>}{!d.items.length && !f.length && <span style={{ fontSize: 13.5 }}>אין עוד מועדים היום</span>}</div></div> })}{!anyWeek && <p className="ml-empty" style={{ padding: '4px 0 14px' }}>שום דבר לא מתוזמן לשבוע הקרוב.</p>}</div>
    </div>

    {!!todo.length && <details className="ml-tip"><summary>{todo.length === 1 ? 'הצעה אחת לשיפור' : `${todo.length} הצעות לשיפור`}<small>{todo.map(x => x.t).join(', ')}</small><BIcon name="chevronDown" size={17}/></summary>{todo.map(x => <div className="ml-td" key={x.t}><span><b>{x.t}</b><small>{x.why}</small></span><button type="button" className="mk-btn" title={x.free ? '' : lock} disabled={!x.free && off} onClick={x.go}>{x.b}</button></div>)}</details>}

    <div role="region" className="ml-all" aria-labelledby="ml-all"><h3 id="ml-all">כל המודעות</h3>{filters}
      {!rows.length ? <div className="ml-list"><div className="ml-empty">{empty}</div></div> : <div className="ml-list">
        <div className="ml-h" aria-hidden="true"><span/><span/><span>מודעה</span><span>מצב בפייסבוק</span><span>עלתה לאחרונה</span><span>תעלה שוב</span><span className="num">לחיצות</span><span/></div>
        {groups.map(g => <div key={g.k}>{g.he && <div className="ml-g"><h4>{g.he}</h4><span>{g.list.length === 1 ? 'מודעה אחת' : `${g.list.length} מודעות`}</span></div>}{g.list.map(rowEl)}</div>)}</div>}</div>

    {open && narrow && (() => { const r = rows.find(z => z.id === open); return r && <MarketSheet handle={sheet} title={nameOf(r.c)} onClose={() => setOpen('')}>{panel(r)}</MarketSheet> })()}
    {slot && <PickFor Dialog={narrow ? MarketSheet : Dialog} handle={narrow ? sheet : undefined} slot={slot} rows={total} nameOf={nameOf} kindsOf={kindsOf} busy={busy} onClose={() => setSlot(null)} onGo={schedule}/>}
    <div aria-live="polite">{toast && <div className="ml-toast" role="status"><span>{toast.text}</span>{toast.undo && <button type="button" onClick={undo}>{toast.undoHe}</button>}</div>}</div>
    {dialogs}
  </div>
}
