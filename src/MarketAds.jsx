// "מרקטפלייס" → "המודעות שלי" and "לוח זמנים" (stages 5–7; rules lib/market-now.js, server lib/market-refresh-server.js). One card = one ad: its photo, is it
// running, the clicks since it went up, and two buttons. A button puts a request in the queue; Claude in the office's Chrome does it. The page always
// says what is worth doing now, what is waiting and when it will happen, so nobody has to know how it works inside.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { BIcon } from './brandIcons.jsx'
import { adminUser } from './adminAuth.js'
import { ACCOUNT_STATUS, isOpen } from '../lib/market-sync.js'
import { JOB_STATUS, OPEN } from '../lib/market-refresh.js'
import { Since, SINCE_CSS } from './MarketSince.jsx'
import MarketPilot, { Guide, PilotForm, PILOT_CSS, pilotLine, dayWord } from './MarketPilot.jsx'
import WhenPicker, { HOURS, firstSlot, ilDay, ilHour } from './MarketWhen.jsx'
import { coverLine } from '../lib/market-cover.js'
import { filterItems } from '../lib/market-filter.js'
import MarketGroups, { GROUPS_CSS, groupsLine } from './MarketGroups.jsx'
import { RepliesDialog, TitlesDialog } from './MarketCopy.jsx'
import WaBizPack from './WaBizPack.jsx'
import { FaWhatsapp } from 'react-icons/fa'
import MarketPrice, { PRICE_CSS } from './MarketPrice.jsx'
import MarketPlan from './MarketPlan.jsx'
import MarketNow from './MarketNow.jsx'
import PhotoOrder from './MarketPhotoOrder.jsx'
import FilterBar, { useStoredFilter } from './MarketFilters.jsx'
import { queueOrder, DEAL_LABELS, PERF_LABELS, PERF_ORDER, QUEUE_LABELS, QUEUE_ORDER } from '../lib/market-filter.js'
import { ledger, daysAhead, upcoming, delayWhy } from '../lib/market-lineup.js'
import { KIND, STATE, AGENT_HOURS, askWhy, maybeGone, adState, adUrl, problem, forecast, withAskLine, ASK_LINE, untouched, twinsOf, TWIN_WHY } from '../lib/market-now.js'

const TZ = { timeZone: 'Asia/Jerusalem' }
const dayKey = t => new Intl.DateTimeFormat('en-CA', TZ).format(new Date(t))
/** "היום ב-13:00" · "מחר ב-09:00" · "18.12 ב-13:00" */
function when(iso) {
  if (!iso) return ''
  const k = dayKey(iso), t = new Date(iso), h = t.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', ...TZ })
  const near = { [dayKey(Date.now())]: 'היום', [dayKey(Date.now() + 864e5)]: 'מחר', [dayKey(Date.now() - 864e5)]: 'אתמול' }[k]
  return `${near || t.toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', ...TZ })} ב-${h}`
}
const day = d => (d ? d.split('-').reverse().map(Number).slice(0, 2).join('.') : '')
const money = n => (n ? `₪${Number(n).toLocaleString('he-IL')}` : 'בלי מחיר')
const pic = (u, w, h) => `https://wsrv.nl/?url=${encodeURIComponent(u)}&w=${w}&h=${h}&fit=cover&output=webp`
const refOf = l => `${l.account}:${l.key}`
const hh = h => `${String(h).padStart(2, '0')}:00`
const ads = n => (n === 1 ? 'מודעה אחת' : `${n} מודעות`)
/** the day the ad last went up (its newest start: posted, renewed or uploaded again), and its clicks since then */
export const upOf = c => c.row?.s?.day || c.l?.listedAt || ''
export const clicksOf = c => c.row?.s?.total ?? c.row?.s?.recent?.v ?? c.l?.clicks ?? null
export const daysAgo = dk => (dk ? Math.max(0, Math.round((Date.parse(dayKey(Date.now())) - Date.parse(dk)) / 864e5)) : null)
export const agoText = dk => { const n = daysAgo(dk); return n == null ? '' : n === 0 ? 'היום' : n === 1 ? 'אתמול' : `לפני ${n} ימים` }
/** "בעוד 40 דק׳" · "בעוד 3 שעות" · "בעוד 2 ימים" */
const AGE_LABELS = { w: 'עלתה השבוע', two: 'לפני 1–2 שבועות', m: 'לפני 2–4 שבועות', old: 'לפני יותר מחודש', noad: 'אין מודעה' }
const ageOf = c => { if (!c.l) return 'noad'; const n = daysAgo(upOf(c)); return n == null ? 'old' : n < 7 ? 'w' : n < 14 ? 'two' : n < 30 ? 'm' : 'old' }

const CSS = `
.ma{display:flex;flex-direction:column;gap:18px;padding-bottom:80px}.ma button{font-family:inherit}
.ma-dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--au-text3);margin-inline-end:7px;flex:none}.ma-dot.green{background:#2F8A5F}.ma-dot.amber{background:#C08A2E}.ma-dot.red{background:#B4453F}
.ma>[aria-live]:empty{margin-top:-18px}
.ma-tabs{display:flex;gap:6px;flex-wrap:wrap}.ma-tabs button{border:1px solid var(--au-line2);background:transparent;color:var(--au-text);border-radius:999px;font-size:13.5px;font-weight:600;min-height:38px;padding:0 14px;cursor:pointer}.ma-tabs button[aria-pressed=true]{background:var(--au-brand);border-color:transparent;color:#fff}.ma-tabs button b{margin-inline-start:6px;font-variant-numeric:tabular-nums}
.ma-morebtn{padding:0!important;width:42px;min-width:42px}
.ma-job.amber.ask>span{flex:1 1 calc(100% - 34px)!important;min-width:0}.ma-job.ask>.mk-btn{min-height:42px;flex:1 1 auto}.ma-menu{position:fixed;max-height:calc(100dvh - 16px);overflow-y:auto;overscroll-behavior:contain;z-index:1200;box-sizing:border-box;direction:rtl;background:var(--au-pop,var(--au-s1));border:1px solid var(--au-line2);border-radius:14px;box-shadow:0 12px 32px rgba(0,0,0,.16),0 2px 6px rgba(0,0,0,.08);padding:6px;display:flex;flex-direction:column;transform-origin:top left;animation:ma-menu-in 150ms cubic-bezier(.23,1,.32,1)}.ma-menu.up{transform-origin:bottom left}
.ma-menu button{display:flex;gap:10px;align-items:center;text-align:right;border:0;background:none;color:var(--au-text);font:inherit;font-size:14px;padding:9px 10px;border-radius:9px;cursor:pointer;min-height:44px}.ma-menu button:hover,.ma-menu button:focus-visible{background:rgba(var(--ov),.06);outline:none}.ma-menu button:disabled{opacity:.45;cursor:not-allowed}
.ma-menu b{display:block;font-weight:600}.ma-menu small{display:block;font-size:12px;color:var(--au-text2);margin-top:1px}.ma-mi{flex:none;width:30px;height:30px;border-radius:8px;background:rgba(var(--ov),.06);display:flex;align-items:center;justify-content:center;color:var(--au-text2)}
@keyframes ma-menu-in{from{opacity:0;transform:scale(.97) translateY(-4px)}}.ma-menu.up{animation-name:ma-menu-up}@keyframes ma-menu-up{from{opacity:0;transform:scale(.97) translateY(4px)}}
@media(prefers-reduced-motion:reduce){.ma-menu,.ma-menu.up{animation:ma-fade 120ms ease}@keyframes ma-fade{from{opacity:0}}}
.ma-btns{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) 42px;gap:8px;margin-top:auto}.ma-btns.one{grid-template-columns:minmax(0,1fr) 42px}.ma-btns .mk-btn{white-space:nowrap}@container (max-width:300px){.ma-btns .mk-btn:not(.ma-morebtn) svg{display:none}.ma-btns .mk-btn{padding:0 6px}}.ma-btns.solo{grid-template-columns:42px;justify-content:end}.ma-btns .mk-btn{min-height:42px;padding:0 8px}.ma-btns .full{grid-column:1/-1}.ma-more{border:0;background:none;color:var(--au-brand-text);font-size:13px;font-weight:600;cursor:pointer;padding:0;min-height:30px;text-decoration:underline;text-underline-offset:3px}
.ma-job{display:flex;gap:8px 10px;flex-wrap:wrap;align-items:center;border-radius:10px;padding:9px 12px;background:rgba(var(--brand-rgb),.09);font-size:13.5px;line-height:1.5}.ma-job>span:not(.mk-sp){flex:1 1 160px;min-width:0}.ma-job.amber{background:rgba(192,138,46,.13)}.ma-job.green{background:rgba(47,138,95,.12)}.ma-job.red{background:rgba(180,69,63,.11)}
.ma-pack{flex-basis:100%;border-top:1px solid var(--au-line);padding-top:8px}.ma-pack summary{cursor:pointer;font-weight:700}.ma-pack b{display:block;margin:8px 0 4px}.ma-pack p{white-space:pre-line}.ma-packpics{display:flex;gap:4px;flex-wrap:wrap;margin-top:8px}.ma-packpics img{width:72px;height:54px;object-fit:cover;border-radius:6px}
.ma-pick{position:sticky;bottom:12px;z-index:5;display:flex;gap:8px 10px;flex-wrap:wrap;align-items:center;background:var(--au-pop);border:1px solid var(--au-brand);border-radius:16px;padding:12px 16px;box-shadow:0 8px 28px rgba(0,0,0,.25)}
.ma-dlg{direction:rtl;border:1px solid var(--au-line2);border-radius:18px;background:var(--au-pop);color:var(--au-text);padding:0;width:min(580px,calc(100vw - 20px));max-height:calc(100dvh - 24px);margin:auto}.ma-dlg.wide{width:min(900px,calc(100vw - 20px))}.ma-dlg::backdrop{background:rgba(8,10,14,.6)}
.ma-dlg form{display:flex;flex-direction:column;gap:15px;padding:18px 22px 22px;margin:0}.ma-dh{display:flex;align-items:center;gap:10px}.ma-dh h3{font-size:19px;flex:1}.ma-x{width:40px;height:40px;border:0;border-radius:50%;background:rgba(var(--ov),.07);color:var(--au-text);cursor:pointer;display:flex;align-items:center;justify-content:center}
.ma-list{max-height:170px;overflow:auto;border:1px solid var(--au-line);border-radius:12px;padding:2px 12px}.ma-list p{padding:8px 0;border-top:1px solid var(--au-line);font-size:13.5px;overflow-wrap:anywhere}.ma-list p:first-child{border-top:0}
.ma-when{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}.ma-when button{text-align:right;border:1px solid var(--au-line2);border-radius:14px;background:transparent;color:var(--au-text);padding:13px 14px;cursor:pointer;line-height:1.45}.ma-when button:disabled{opacity:.5;cursor:not-allowed}.ma-when button[aria-pressed=true]{border-color:var(--au-brand);box-shadow:inset 0 0 0 1px var(--au-brand);background:rgba(var(--brand-rgb),.09)}.ma-when b{display:block;font-size:15px}.ma-when span{font-size:12.5px;color:var(--au-text2)}
.ma-dlg ol{margin:0;padding-inline-start:20px;line-height:1.7;font-size:13.5px}.ma-f{display:flex;gap:12px;flex-wrap:wrap}.ma-f label{display:flex;flex-direction:column;gap:4px;font-size:12.5px;color:var(--au-text2)}
.ma-det{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:20px;align-items:start}.ma-det>div{display:flex;flex-direction:column;gap:12px;min-width:0}.ma-pics{border-radius:14px;overflow:hidden;background:rgba(var(--ov),.05)}.ma-main{position:relative;aspect-ratio:4/3}.ma-main img{width:100%;height:100%;object-fit:cover;display:block}.ma-nopic{display:flex;align-items:center;justify-content:center;height:100%;color:var(--au-text2);font-size:13px}
.ma-nav{position:absolute;top:50%;transform:translateY(-50%);width:40px;height:40px;border-radius:50%;border:0;background:rgba(15,18,24,.62);color:#fff;font-size:22px;line-height:1;cursor:pointer}.ma-nav.r{right:8px}.ma-nav.l{left:8px}.ma-count{position:absolute;bottom:8px;left:8px;background:rgba(15,18,24,.68);color:#fff;border-radius:999px;font-size:12px;padding:2px 9px;direction:ltr}
.ma-strip{display:grid;grid-template-columns:repeat(5,1fr);gap:3px;padding:3px}.ma-strip button{border:0;padding:0;background:none;cursor:pointer;aspect-ratio:4/3;border-radius:5px;overflow:hidden;opacity:.72}.ma-strip button[aria-current=true]{opacity:1;box-shadow:0 0 0 2px var(--au-brand)}.ma-strip img{width:100%;height:100%;object-fit:cover;display:block}
.ma .mk-btn.ma-del,.ma-dlg .mk-btn.ma-del{background:#B4453F;border-color:transparent;color:#fff}.ma-sure{display:flex;gap:10px;align-items:center;font-size:14.5px;font-weight:600;min-height:44px;cursor:pointer}.ma-sure input{width:20px;height:20px;flex:none}
.ma-status{display:flex;gap:12px;align-items:flex-start;padding:12px 14px;border-radius:14px;background:rgba(var(--brand-rgb),.07);color:var(--au-text)}.ma-status.amber{background:rgba(192,138,46,.12)}.ma-status{flex-wrap:wrap}.ma-status>div{flex:1 1 200px;min-width:0;display:flex;flex-direction:column;gap:3px}.ma-status b{font-size:14px}.ma-status small{font-size:13px;color:var(--au-text2)}.ma-status>svg{flex:none;margin-top:2px}
.ma-seg{display:inline-flex;padding:3px;border-radius:12px;background:rgba(var(--ov),.06);gap:3px;flex-wrap:wrap}.ma-seg button{border:0;border-radius:9px;padding:8px 14px;background:transparent;color:var(--au-text2);font:inherit;font-size:13.5px;font-weight:600;cursor:pointer;min-height:0}.ma-seg button[aria-pressed=true]{background:var(--au-s1);color:var(--au-text);box-shadow:0 1px 3px rgba(0,0,0,.1)}
.ma-check{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border-radius:12px;border:1px solid rgba(192,138,46,.45);background:rgba(192,138,46,.06);font-size:14px;color:var(--au-text);cursor:pointer}.ma-check input{width:20px;height:20px;flex:none;accent-color:var(--au-brand);margin-top:1px}
.ma-l{display:flex;flex-direction:column;gap:6px;font-size:13px;color:var(--au-text2)}.ma-l textarea{padding:10px;line-height:1.55;resize:vertical;min-height:150px}
@media(max-width:760px){.ma-det{grid-template-columns:minmax(0,1fr)}.ma-pick .mk-btn{flex:1 1 auto;min-height:44px}.ma-pick .mk-sp{display:none}.ma-dlg form{padding:14px 16px 18px}}
`

function Photos({ list, name }) {
  const [i, setI] = useState(0), n = list.length, go = d => setI((i + d + n) % n)
  return <div className="ma-pics">
    <div className="ma-main">{!n ? <div className="ma-nopic">אין תמונות במערכת</div> : <>
      <img src={pic(list[i], 520, 390)} alt={`${name}, תמונה ${i + 1} מתוך ${n}`} loading="lazy"/>
      {n > 1 && <><button type="button" className="ma-nav r" onClick={() => go(-1)} aria-label="התמונה הקודמת">›</button><button type="button" className="ma-nav l" onClick={() => go(1)} aria-label="התמונה הבאה">‹</button><span className="ma-count">{i + 1} / {n}</span></>}</>}</div>
    {n > 1 && <div className="ma-strip">{list.slice(0, 10).map((u, k) => <button type="button" key={u} aria-current={k === i} aria-label={`תמונה ${k + 1}`} onClick={() => setI(k)}><img src={pic(u, 100, 75)} alt="" loading="lazy"/></button>)}</div>}
  </div>
}

/** where a request stands, in one line */
const says = j => (untouched(j) && j.status === 'done' ? { he: 'לא בוצעה', tone: 'amber' } : JOB_STATUS[j.status])
function Job({ j, eta, stopped, busy, onDo, onEdit }) {
  const what = KIND[j.kind] || 'חידוש אוטומטי'
  if (j.status === 'waiting') {
    const later = Date.parse(j.due) > Date.now() + 6e4
    return <div className="ma-job"><BIcon name="clock" size={16}/><span><b>{what}: בתור.</b> {stopped ? 'הכול עצור עכשיו.' : later ? `תוזמן ל${when(j.due)}.` : eta ? `צפוי ${when(eta)}, אם המחשב ו-Chrome פתוחים.` : 'ממתין למחשב.'}</span><button className="mk-btn sm" disabled={busy} onClick={() => onDo(j, 'cancel')}>ביטול</button>{onEdit && ['publish', 'repost'].includes(j.kind) && <button className="mk-btn sm" disabled={busy} onClick={() => onEdit(j)}><BIcon name="pencil" size={14}/> עריכת המודעה</button>}{['publish', 'repost'].includes(j.kind) && (j.pack ? <details className="ma-pack"><summary>המודעה החדשה מוכנה. לצפייה</summary><b dir="auto">{j.pack.title}</b><p dir="auto">{j.pack.text}</p>{!!j.pack.photos.length && <div className="ma-packpics">{j.pack.photos.map((u, i) => <img key={u} src={pic(u, 120, 90)} alt={`תמונה ${i + 1}`} loading="lazy"/>)}</div>}{!!j.pack.warn?.length && <p>לבדוק מול הנכס: {j.pack.warn.join(', ')}</p>}</details> : <span className="mk-mute">{(j.packTries || 0) < 3 ? 'הטקסט נכתב עכשיו בענן.' : 'הטקסט לא נכתב בענן. הסוכן יכתוב אותו מפרטי הנכס.'}</span>)}</div>
  }
  if (j.status === 'running') return <div className="ma-job amber" role="status"><BIcon name="refresh" size={16}/><span><b>{what}: מתבצע עכשיו</b> בדפדפן במשרד.</span></div>
  if (j.status === 'approval') return <div className="ma-job amber ask" role="alert"><BIcon name="alert" size={16}/><span><b>{what}: צריך שתבדקו.</b> {askWhy(j)}{maybeGone(j) && <> פתחו את המודעות שלכם בפייסבוק ובדקו אם היא עוד שם.</>}{j.note && j.note !== askWhy(j) && <details className="ma-pack"><summary>מה המחשב רשם</summary><span dir="auto">{j.note}</span></details>}</span>{maybeGone(j) && <button className="mk-btn sm pri" disabled={busy} onClick={() => onDo(j, 'gone')}>היא כבר לא קיימת, להמשיך</button>}{!untouched(j) && <button className="mk-btn sm" disabled={busy} onClick={() => onDo(j, 'happened')}>בדקתי, הכול בוצע</button>}<button className="mk-btn sm" disabled={busy} onClick={() => onDo(j, 'close')}>{maybeGone(j) ? 'היא עוד קיימת, לבטל' : untouched(j) ? 'הבנתי, לסגור' : 'לא בוצע, לסגור'}</button>{onEdit && ['publish', 'repost'].includes(j.kind) && /תמונה/.test(j.note || '') && <button className="mk-btn sm" disabled={busy} onClick={() => onEdit(j)}><BIcon name="image" size={14}/> החלפת תמונות</button>}</div>
  const s = says(j)
  return <div className={`ma-job ${s.tone}`}><BIcon name={s.tone === 'green' ? 'check' : 'info'} size={16}/><span><b>{what}: {s.he}</b> {when(j.endedAt)}{j.note ? `. ${j.note}` : ''}</span></div>
}

function Dialog({ title, onClose, children, onSubmit = () => {}, wide }) {
  const r = useRef(null)
  useEffect(() => { const d = r.current; if (d && !d.open) d.showModal(); return () => d?.close() }, [])
  return <dialog ref={r} className={`ma-dlg${wide ? ' wide' : ''}`} aria-label={title} onCancel={e => { e.preventDefault(); onClose() }} onClick={e => e.target === r.current && onClose()}><form onSubmit={e => { e.preventDefault(); onSubmit() }}><div className="ma-dh"><h3>{title}</h3><button type="button" className="ma-x" onClick={onClose} aria-label="סגירה"><BIcon name="x" size={18}/></button></div>{children}</form></dialog>
}

/** the price the ad shows: the system's, or ₪1 with "price on request" in the text */
function PriceChoice({ real, on, set }) {
  return <div className="ma-l">איזה מחיר יופיע במודעה?<div className="ma-when" role="group" aria-label="המחיר במודעה">
    <button type="button" disabled={!real} aria-pressed={!on} onClick={() => set(false)}><b>{real || 'המחיר האמיתי'}</b><span>{real ? 'המחיר מהמערכת' : 'אין מחיר במערכת'}</span></button>
    <button type="button" aria-pressed={on} onClick={() => set(true)}><b>₪1</b><span>בתיאור ייכתב "{ASK_LINE}"</span></button></div>
    {on && <span>שימו לב: פייסבוק מבקשת מחיר אמיתי, ועלולה להסיר מודעה עם ₪1.</span>}</div>
}

const ABOUT = {
  repost: { title: 'הסרה והעלאה מחדש', go: 'להסיר ולהעלות מחדש', steps: ['הסוכן מפרסם מודעה חדשה עם התמונות והפרטים מהמערכת.', 'הוא בודק בפייסבוק שהחדשה עלתה.', 'רק אז הוא מוחק את הישנה.'], warn: 'אי אפשר לשחזר מודעה שנמחקה. הקליקים, השמירות והקבוצות שלה לא עוברים לחדשה.' },
  renew: { title: 'חידוש מודעה', go: 'לחדש', steps: ['הסוכן לוחץ על "Renew" של פייסבוק.', 'המודעה, הקליקים והשיחות נשארים.', 'התמונות נשארות בסדר שלהן בפייסבוק. כדי לשנות את הסדר: "העלאה מחדש" עם סידור התמונות.'], warn: 'פייסבוק קובעת מתי אפשר לחדש. אם עוד אי אפשר, זה יופיע על המודעה.' },
  remove: { title: 'מחיקת מודעה', go: 'למחוק לצמיתות', steps: ['הסוכן פותח בפייסבוק בדיוק את המודעה הזו.', 'הוא מוחק אותה, ובודק שהיא ירדה.'], warn: 'אי אפשר לשחזר מודעה שנמחקה, כולל הלחיצות והשמירות שלה. הנכס במערכת לא נמחק.' },
  publish: { title: 'פרסום במרקטפלייס', go: 'לפרסם', steps: ['הסוכן מפרסם מודעה עם התמונות והפרטים מהמערכת.', 'הוא בודק בפייסבוק שהיא עלתה.'], warn: '' },
}

const LOGIN_CMD = `$c = Get-ChildItem "$env:APPDATA\\Claude\\claude-code" -Recurse -Filter claude.exe | Sort-Object LastWriteTime -Descending | Select-Object -First 1; & $c.FullName auth login`
/** the one-time sign-in on the office's computer; the app and the browser being signed in isn't enough, the queue runs Claude's command line */
function ConnectSteps() {
  const [done, setDone] = useState('')
  const copy = async () => { try { await navigator.clipboard.writeText(LOGIN_CMD); setDone('הועתק') } catch { setDone('ההעתקה נחסמה. סמנו את הפקודה והעתיקו') } }
  return <details style={{ marginTop: 6 }}><summary style={{ cursor: 'pointer', fontWeight: 600, minHeight: 32 }}>איך מתחברים</summary>
    <ol style={{ margin: '4px 0 8px', paddingInlineStart: 20, lineHeight: 1.7 }}><li>במחשב המשרד פותחים PowerShell.</li><li>מדביקים את הפקודה, לוחצים Enter ומאשרים בדפדפן שנפתח.</li><li>תוך 5 דקות ההודעה הזו נעלמת. התחברות לאפליקציה או ל-Chrome לא מספיקה.</li></ol>
    <code dir="ltr" style={{ display: 'block', overflowX: 'auto', whiteSpace: 'pre', fontSize: 12.5, padding: '8px 10px', border: '1px solid var(--au-line)', borderRadius: 8, textAlign: 'left' }}>{LOGIN_CMD}</code>
    <div className="mk-row" style={{ marginTop: 8 }}><button type="button" className="mk-btn sm" onClick={copy}>העתקת הפקודה</button><span aria-live="polite">{done}</span></div></details>
}
/** one request, or many: now or on a date. Again and again is the autopilot's work (MarketPilot.jsx) */
function Ask({ kind, items: all, rf, api, busy, err, start = 'now', onClose, onGo }) {
  const a = ABOUT[kind], [at, setAt] = useState(start), [d, setD] = useState(dayKey(Date.now() + 864e5)), [h, setH] = useState(hh(AGENT_HOURS[1])), [out, setOut] = useState([]), [sure, setSure] = useState(false), del = kind === 'remove', priced = ['publish', 'repost'].includes(kind), [sym, setSym] = useState(priced && all.every(x => x.sym || !x.price)), idOf = x => `${x.pid}${x.ref}`, items = all.filter(x => !out.includes(idOf(x))).map(x => (priced && !sym ? { ...x, why: x.whyReal } : x))
  const good = items.filter(x => !x.why), bad = items.filter(x => x.why), due = new Date().toISOString()
  // the same estimate the server gives, with these requests at the end of the line
  const line = [...rf.jobs.filter(j => j.status === 'waiting' && !j.sim).sort((x, y) => x.due.localeCompare(y.due)), ...good.map((x, i) => ({ id: `new${i}`, kind, status: 'waiting', due }))]
  const f = forecast(line, { ...rf.limits, fast: rf.fast }), first = f.new0, last = f[`new${good.length - 1}`]
  // one ad going up again: its photos can be put in another order first (the cloud's draft text goes with them)
  const one = priced && good.length === 1 ? good[0] : null, [ord, setOrd] = useState(null), [ordErr, setOrdErr] = useState(''), [keep, setKeep] = useState(true)
  const arrange = () => { setOrdErr(''); setOrd({ loading: true }); api('market-draft', { pid: one.pid }).then(r => setOrd({ t: r }), e => { setOrd(null); setOrdErr(e.message) }) }
  const adOf = () => (one && ord?.t ? { title: ord.t.title, text: sym ? withAskLine(ord.t.text) : ord.t.text, photos: ord.t.photos } : null)
  return <Dialog title={`${a.title}${good.length > 1 ? `: ${ads(good.length)}` : ''}`} onClose={onClose} onSubmit={() => { const ad = adOf(); if (ad && keep) api('market-photos', { pid: one.pid, photos: ad.photos }).catch(() => null); onGo(good, at === 'date' ? { day: d, hour: h } : null, priced && sym, ad) }}>
    <div className="ma-when" role="group" aria-label="מתי">
      <button type="button" aria-pressed={at === 'now'} onClick={() => setAt('now')}><b>עכשיו</b><span>{first ? `צפוי ${when(first)}${good.length > 1 && last ? `, האחרונה ${when(last)}` : ''}` : 'ברגע שהמחשב פנוי'}</span></button>
      <button type="button" aria-pressed={at === 'date'} onClick={() => setAt('date')}><b>בתאריך שאבחר</b><span>פעם אחת, ביום ובשעה שתקבעו</span></button></div>
    {at !== 'now' && <WhenPicker day={d} hour={h} onChange={x => { setD(x.day); setH(x.hour) }}/>}
    {priced && <PriceChoice real={all.some(x => x.price) ? (all.length === 1 ? money(all[0].price) : 'המחיר האמיתי') : ''} on={sym} set={setSym}/>}
    {!!good.length && <div className="ma-list">{good.map(x => <p key={idOf(x)}>{good.length > 1 && <button type="button" className="ma-more" style={{ float: 'left' }} aria-label={`להוציא מהרשימה: ${x.name}`} onClick={() => setOut([...out, idOf(x)])}>להוציא</button>}<b>{x.name}</b>{x.title && <><br/><bdi className="mk-mute">{x.title}</bdi></>}{kind === 'repost' && x.pending && <><br/>המודעה מסומנת "בהמתנה". החדשה תעלה כמודעה פעילה.</>}</p>)}</div>}
    {one && !ord && <div className="ma-l">סדר התמונות במודעה<div className="mk-row"><button type="button" className="mk-btn sm" onClick={arrange}><BIcon name="image" size={14}/> סידור התמונות מחדש</button><span className="mk-mute">בלי זה, התמונות יעלו בסדר שבמערכת.</span></div>{ordErr && <span className="mk-note red">{ordErr}</span>}</div>}
    {one && ord?.loading && <p role="status">טוען את התמונות…</p>}
    {one && ord?.t && <><PhotoOrder photos={ord.t.photos} all={ord.t.all} used={ord.t.used} onChange={photos => setOrd({ t: { ...ord.t, photos } })}/><div className="mk-row"><span className="mk-mute" style={{ flex: 1 }}>התמונה הראשונה היא הראשית. התיאור והכותרת נכתבים מפרטי הנכס.</span><button type="button" className="mk-btn sm" onClick={() => setOrd(null)}>בלי שינוי בסדר</button></div><KeepOrder keep={keep} setKeep={setKeep}/></>}
    {!!bad.length && <div className="mk-note"><b>{bad.length === 1 ? 'אחת לא מתאימה ולא תיכלל:' : `${bad.length} לא מתאימות ולא ייכללו:`}</b>{bad.map(x => <p key={`${x.pid}${x.ref}`}>{x.name}: {x.why}</p>)}</div>}
    {!!good.length && (<>
      <ol>{a.steps.map(s => <li key={s}>{s}</li>)}</ol>{a.warn && <div className={`mk-note${kind === 'repost' || del ? ' red' : ''}`}>{a.warn}</div>}</>)}
    {del && !!good.length && <label className="ma-sure"><input type="checkbox" required checked={sure} onChange={e => setSure(e.target.checked)}/> אני מאשר/ת למחוק {good.length === 1 ? 'את המודעה' : `${good.length} מודעות`} לצמיתות</label>}
    {!del && <p className="mk-mute">המגבלה שלנו היא {rf.limits.cap} פעולות ביום, עם שעה לפחות ביניהן, כדי לא להעמיס על החשבון בפייסבוק.</p>}
    {err && <div className="mk-note red" role="alert">{err}</div>}
    <div className="mk-row">{!!good.length && <button className={`mk-btn ${del ? 'ma-del' : 'pri'}`} disabled={busy || (del && !sure) || !!ord?.loading || (!!ord?.t && !ord.t.photos.length)}>{busy ? 'שומר…' : at === 'date' ? (del ? 'תזמון המחיקה' : 'תזמון') : a.go}</button>}<button type="button" className="mk-btn" onClick={onClose}>חזרה</button></div>
  </Dialog>
}

/** keep the order for the property: every ad after this one (a new one, a repost, the autopilot, a series) takes it */
const KeepOrder = ({ keep, setKeep }) => <label className="ma-sure"><input type="checkbox" checked={keep} onChange={e => setKeep(e.target.checked)}/> לשמור את הסדר הזה לנכס, לכל פרסום והעלאה מחדש הבאים (גם של הטייס האוטומטי)</label>

/** an ad that runs on Facebook, edited in place by the computer: the same ad, its clicks and chats stay (kind 'edit') */
/** "עוד": the card's secondary actions in one menu, so a card shows one main action. A portal with a fixed position (cards clip), keyboard and Esc */
function More({ items, label }) {
  const [open, setOpen] = useState(false), [pos, setPos] = useState(null), btn = useRef(null), menu = useRef(null)
  const list = items.filter(Boolean)
  const place = useCallback(() => {
    const r = btn.current?.getBoundingClientRect(); if (!r) return
    const h = menu.current?.offsetHeight || 300, w = Math.min(280, innerWidth - 16)
    const up = r.bottom + h + 8 > innerHeight && r.top - h - 8 > 0
    setPos({ top: up ? r.top - h - 6 : Math.max(8, Math.min(r.bottom + 6, innerHeight - h - 8)), left: Math.max(8, Math.min(r.left, innerWidth - w - 8)), w, up })
  }, [])
  useLayoutEffect(() => { if (open) place(); else setPos(null) }, [open, place])
  // the first item takes the focus once the menu stands in its place
  useEffect(() => { if (open && pos) menu.current?.querySelector('button:not(:disabled)')?.focus({ preventScroll: true }) }, [open, !!pos])
  useEffect(() => {
    if (!open) return
    const out = e => { if (!menu.current?.contains(e.target) && !btn.current?.contains(e.target)) setOpen(false) }
    const key = e => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); btn.current?.focus() } }
    const close = () => setOpen(false)
    document.addEventListener('pointerdown', out); document.addEventListener('keydown', key, true); addEventListener('resize', close); addEventListener('scroll', place, true)
    return () => { document.removeEventListener('pointerdown', out); document.removeEventListener('keydown', key, true); removeEventListener('resize', close); removeEventListener('scroll', place, true) }
  }, [open, place])
  const arrows = e => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
    e.preventDefault()
    const b = [...menu.current.querySelectorAll('button:not(:disabled)')], i = b.indexOf(document.activeElement)
    const n = e.key === 'Home' ? 0 : e.key === 'End' ? b.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + b.length) % b.length
    b[n]?.focus()
  }
  if (!list.length) return null
  return <>
    <button ref={btn} type="button" className="mk-btn ma-morebtn" aria-haspopup="menu" aria-expanded={open} aria-label={label} title="עוד פעולות" onClick={() => setOpen(!open)}><BIcon name="moreH" size={18}/></button>
    {open && createPortal(<div ref={menu} role="menu" className={`ma-menu${pos?.up ? ' up' : ''}`} style={pos ? { top: pos.top, left: pos.left, width: pos.w } : { visibility: 'hidden', top: 0, left: 0 }} onKeyDown={arrows}>
      {list.map(x => <button key={x.label} type="button" role="menuitem" disabled={x.disabled} title={x.title || ''} onClick={() => { setOpen(false); x.onClick() }}>
        <span className="ma-mi">{x.icon}</span><span><b>{x.label}</b>{x.sub && <small>{x.sub}</small>}</span></button>)}
    </div>, document.body)}
  </>
}

function EditLive({ c, api, busy, err, name, onClose, onGo }) {
  const [t, setT] = useState(null), [bad, setBad] = useState(''), [parts, setParts] = useState({ title: false, text: true, photos: true }), [keep, setKeep] = useState(true)
  useEffect(() => {
    let on = true
    Promise.all([api('market-photos', { pid: c.p.id, ref: c.ref }), api('market-draft', { pid: c.p.id })]).then(([ph, dr]) => on && setT({ title: c.l.title || '', text: dr.text || '', photos: ph.photos || [], all: ph.all || [], used: ph.used || [] }), e => on && setBad(e.message))
    return () => { on = false }
  }, [api, c])
  const tick = k => setParts({ ...parts, [k]: !parts[k] })
  const edit = t && { ...(parts.title ? { title: t.title } : {}), ...(parts.text ? { text: t.text } : {}), ...(parts.photos ? { photos: t.photos } : {}) }
  return <Dialog wide title={`עריכת המודעה בפייסבוק: ${name}`} onClose={onClose} onSubmit={() => { if (keep && parts.photos) api('market-photos', { pid: c.p.id, photos: t.photos }).catch(() => null); onGo(edit) }}>
    <p className="mk-mute">המחשב במשרד יפתח את המודעה בעריכה של פייסבוק וישנה רק מה שסימנתם. זו אותה מודעה: התאריך, הלחיצות והשיחות נשארים, והמחיר והעיר לא משתנים.</p>
    <div className="ma-when" role="group" aria-label="מה לשנות">{[['title', 'כותרת'], ['text', 'תיאור'], ['photos', 'תמונות']].map(([k, he]) => <button key={k} type="button" aria-pressed={parts[k]} onClick={() => tick(k)}><b>{parts[k] ? '✓ ' : ''}{he}</b><span>{parts[k] ? 'ישתנה' : 'נשאר כמו שהוא'}</span></button>)}</div>
    {!t && !bad && <p role="status">טוען את המודעה…</p>}
    {t && <>
      {parts.title && <label className="ma-l">כותרת<input className="mk-in" dir="auto" required minLength={10} maxLength={100} value={t.title} onChange={e => setT({ ...t, title: e.target.value })}/></label>}
      {parts.text && <label className="ma-l">תיאור (יחליף את כל התיאור שבמודעה)<textarea className="mk-in" dir="auto" required minLength={20} maxLength={3000} rows={9} value={t.text} onChange={e => setT({ ...t, text: e.target.value })}/></label>}
      {parts.photos && <><PhotoOrder photos={t.photos} all={t.all} used={t.used} onChange={photos => setT({ ...t, photos })}/><KeepOrder keep={keep} setKeep={setKeep}/></>}
      {c.l.price === 1 && parts.text && <p className="mk-mute">המודעה ב-₪1, והשורה "{ASK_LINE}" תישאר בתיאור.</p>}</>}
    {(bad || err) && <div className="mk-note red" role="alert">{bad || err}</div>}
    <div className="mk-row">{t && <button className="mk-btn pri" disabled={busy || !Object.keys(edit).length || (parts.photos && !t.photos.length)}>{busy ? 'שומר…' : 'לעריכה בפייסבוק'}</button>}<button type="button" className="mk-btn" onClick={onClose}>חזרה</button></div>
  </Dialog>
}

/** a request that waits in the queue, edited before it goes up: title, text, photos (market-job-edit) */
const dayWordOf = k => { const w = dayWord(k); return ['היום', 'מחר'].includes(w) ? w : `ל${w}` }
function EditJob({ j, p, name, api, busy, onClose, onSaved }) {
  const [t, setT] = useState(null), [bad, setBad] = useState(''), [saving, setSaving] = useState(false), [keep, setKeep] = useState(true)
  // when it goes up (2026-12-22): a waiting request says its day and hour and can move; a stopped one goes back to the queue after a person checked Facebook
  const stopped = j.status === 'approval', future = j.due && Date.parse(j.due) > Date.now() + 60e3
  const [timeOpen, setTimeOpen] = useState(stopped), [at, setAt] = useState(() => (future && HOURS.includes(ilHour(j.due)) ? { day: ilDay(j.due), hour: ilHour(j.due) } : firstSlot()))
  const [sure, setSure] = useState(false), [now, setNow] = useState(!future)
  useEffect(() => {
    let on = true
    Promise.all([api('market-photos', { pid: j.pid }), j.pack ? null : api('market-draft', { pid: j.pid })]).then(([ph, dr]) => {
      if (!on) return
      const src = j.pack || dr || {}
      setT({ title: src.title || '', text: src.text || '', photos: (src.photos?.length ? src.photos : ph.photos) || [], all: ph.all || [], used: ph.used || [] })
    }, e => on && setBad(e.message))
    return () => { on = false }
  }, [api, j])
  const save = async () => {
    setSaving(true); setBad('')
    try {
      const r = await api('market-job-edit', { id: j.id, ad: { title: t.title, text: t.text, photos: t.photos }, ...(timeOpen && !(stopped && now) ? { at } : {}), ...(stopped ? { requeue: true, sure } : {}) })
      if (keep) await api('market-photos', { pid: j.pid, photos: t.photos }).catch(() => null)
      onSaved(r)
    } catch (e) { setBad(e.message) } finally { setSaving(false) }
  }
  return <Dialog wide title={`עריכת המודעה: ${name}`} onClose={onClose} onSubmit={save}>
    <div className={`ma-status ${stopped ? 'amber' : ''}`}><BIcon name={stopped ? 'alert' : 'clock'} size={18}/><div>
      {stopped ? <><b>{KIND[j.kind]}: לא בתור. היא נעצרה ומחכה להחלטה שלכם.</b><small>{j.note || 'הסוכן לא הצליח לסיים.'}</small></>
        : <><b>{KIND[j.kind]}: בתור{future ? `, מתוזמנת ל${when(j.due)}` : ', תתבצע בביקור הבא של המחשב במשרד'}.</b><small>אפשר לערוך עד שהמחשב מתחיל לבצע. מה שתשמרו כאן יעלה לפייסבוק כמו שהוא.</small></>}
    </div>{!stopped && <button type="button" className="mk-btn sm" aria-expanded={timeOpen} onClick={() => setTimeOpen(!timeOpen)}><BIcon name="calendar" size={14}/> {timeOpen ? 'בלי לשנות מועד' : 'שינוי יום ושעה'}</button>}</div>
    {stopped && <div className="ma-l" role="group" aria-label="מתי להחזיר לתור"><div className="ma-seg"><button type="button" aria-pressed={now} onClick={() => setNow(true)}>בביקור הבא של המחשב</button><button type="button" aria-pressed={!now} onClick={() => setNow(false)}>ביום ושעה שאבחר</button></div></div>}
    {timeOpen && !(stopped && now) && <WhenPicker day={at.day} hour={at.hour} onChange={setAt} note="לא לפני המועד הזה. המכסה היומית והשעה בין פעולות עדיין קובעות, וזה קורה כשמחשב המשרד דולק."/>}
    {!t && !bad && <p role="status">טוען את המודעה…</p>}
    {t && <>
      <label className="ma-l">כותרת<input className="mk-in" dir="auto" required minLength={10} maxLength={100} value={t.title} onChange={e => setT({ ...t, title: e.target.value })}/></label>
      <label className="ma-l">תיאור<textarea className="mk-in" dir="auto" required minLength={20} maxLength={3000} rows={9} value={t.text} onChange={e => setT({ ...t, text: e.target.value })}/></label>
      <PhotoOrder photos={t.photos} all={t.all} used={t.used} onChange={photos => setT({ ...t, photos })}/>
      <KeepOrder keep={keep} setKeep={setKeep}/>
      {j.symbolic && <p className="mk-mute">המודעה עולה ב-₪1, והשורה "{ASK_LINE}" תישאר בתיאור.</p>}
      <p className="mk-mute">המחיר, העיר והפרטים נלקחים מהמערכת. אם הכותרת לא כוללת את הרחוב, הוא יתווסף בסופה.</p></>}
    {stopped && t && <label className="ma-check"><input type="checkbox" checked={sure} onChange={e => setSure(e.target.checked)}/><span>בדקתי בפייסבוק: לא עלתה מודעה חדשה לנכס{j.kind === 'repost' ? ', והמודעה הישנה עדיין שם' : ''}. אפשר להחזיר לתור.</span></label>}
    {bad && <div className="mk-note red" role="alert">{bad}</div>}
    <div className="mk-row">{t && <button className="mk-btn pri" disabled={busy || saving || !t.photos.length || (stopped && !sure)}>{saving ? 'שומר…' : stopped ? (now ? 'שמירה והחזרה לתור' : `שמירה ותזמון ${dayWordOf(at.day)} ב-${at.hour}`) : timeOpen ? `שמירה ותזמון ${dayWordOf(at.day)} ב-${at.hour}` : 'שמירת המודעה'}</button>}<button type="button" className="mk-btn" onClick={onClose}>חזרה</button></div>
  </Dialog>
}

/** the property's photo order on Marketplace, without uploading anything now */
function PhotosDlg({ p, name, api, busy, onClose, onSaved }) {
  const [t, setT] = useState(null), [bad, setBad] = useState(''), [saving, setSaving] = useState(false)
  useEffect(() => { let on = true; api('market-photos', { pid: p.id }).then(r => on && setT(r), e => on && setBad(e.message)); return () => { on = false } }, [api, p.id])
  const save = async () => { setSaving(true); setBad(''); try { const r = await api('market-photos', { pid: p.id, photos: t.photos }); onSaved(r) } catch (e) { setBad(e.message) } finally { setSaving(false) } }
  return <Dialog wide title={`סדר התמונות במרקטפלייס: ${name}`} onClose={onClose} onSubmit={save}>
    <p className="mk-mute">הסדר נשמר לנכס. כל מודעה חדשה, העלאה מחדש, הטייס האוטומטי והתזמונים יעלו את התמונות בסדר הזה, ומודעות של הנכס שממתינות בתור יתעדכנו עכשיו. מודעה שכבר רצה בפייסבוק לא משתנה עד שתעלה מחדש.</p>
    {!t && !bad && <p role="status">טוען את התמונות…</p>}
    {t && <PhotoOrder photos={t.photos} all={t.all} used={t.used} onChange={photos => setT({ ...t, photos })}/>}
    {bad && <div className="mk-note red" role="alert">{bad}</div>}
    <div className="mk-row">{t && <button className="mk-btn pri" disabled={busy || saving || !t.photos.length}>{saving ? 'שומר…' : 'שמירת הסדר'}</button>}<button type="button" className="mk-btn" onClick={onClose}>חזרה</button></div>
  </Dialog>
}

/** a new ad, or the new text of one that goes up again: the cloud writes a draft, a person changes what they want, and only then it enters the queue */
function Write({ kind, pid: first, refId, sym: was, title: newTitle = '', twins = [], choices, rf, api, busy, err, onClose, onGo }) {
  const [keep, setKeep] = useState(true), [pid, setPid] = useState(first || ''), [t, setT] = useState(null), [bad, setBad] = useState(''), [load, setLoad] = useState(false), [date, setDate] = useState(false), [d, setD] = useState(dayKey(Date.now() + 864e5)), [h, setH] = useState(hh(AGENT_HOURS[1])), [acc, setAcc] = useState(rf.account), [sym, setSym] = useState(false), [sure, setSure] = useState(false)
  useEffect(() => {
    if (!pid) return
    let on = true
    setT(null); setBad(''); setLoad(true)
    api('market-draft', { pid }).then(r => { if (!on) return; const one = was || !r.price; setSym(one); const t0 = newTitle ? { ...r, title: newTitle } : r; setT(one && t0.text ? { ...t0, text: withAskLine(t0.text) } : t0) }, e => on && setBad(e.message)).finally(() => on && setLoad(false))
    return () => { on = false }
  }, [api, pid, was, newTitle])
  const price = one => { setSym(one); setT({ ...t, text: one ? withAskLine(t.text) : t.text.split('\n').filter(x => x.trim() !== ASK_LINE).join('\n') }) }
  const ok = choices.filter(c => !c.why), no = choices.filter(c => c.why)
  return <Dialog wide title={kind === 'publish' ? 'מודעה חדשה' : 'עריכה והעלאה מחדש'} onClose={onClose} onSubmit={() => (keep && api('market-photos', { pid, photos: t.photos }).catch(() => null), onGo)([{ pid, ref: refId || '' }], date ? { day: d, hour: h } : null, { title: t.title, text: t.text, photos: t.photos }, acc, sym, kind === 'repost' && twins.length ? twins.map(l => `${l.account}:${l.key}`) : null)}>
    {!first && <label className="ma-l">לאיזה נכס?<select className="mk-in" required value={pid} onChange={e => setPid(e.target.value)}><option value="">בחירת נכס…</option>{ok.map(c => <option key={c.pid} value={c.pid}>{c.name}</option>)}{!!no.length && <optgroup label="אי אפשר לפרסם עכשיו">{no.map(c => <option key={c.pid} disabled value={c.pid}>{c.name}: {c.why}</option>)}</optgroup>}</select></label>}
    {!first && !ok.length && <div className="mk-note">אין כרגע נכס פנוי: לכל נכס בשיווק כבר יש מודעה, או שחסר לו פרט כמו תמונות. ברשימה כתוב מה חסר, ומשלימים ב"ניהול נכסים". כדי לשנות מודעה קיימת פותחים אותה ולוחצים "עריכה והעלאה מחדש".</div>}
    {load && <p role="status">כותב טיוטה מפרטי הנכס. זה יכול לקחת עד דקה…</p>}
    {bad && <div className="mk-note red" role="alert">{bad}</div>}
    {t && <>
      {t.note && <div className="mk-note">{t.note}</div>}{newTitle && <div className="mk-note">הכותרת החדשה כבר בפנים. התיאור והתמונות נכתבו מהנכס, ואפשר לשנות גם אותם.</div>}
      <label className="ma-l">כותרת<input className="mk-in" dir="auto" required minLength={10} maxLength={100} value={t.title} onChange={e => setT({ ...t, title: e.target.value })}/></label>
      <label className="ma-l">תיאור<textarea className="mk-in" dir="auto" required minLength={20} maxLength={3000} rows={9} value={t.text} onChange={e => setT({ ...t, text: e.target.value })}/></label>
      {!!t.warn.length && <div className="mk-note">לבדוק מול הנכס: {t.warn.join(', ')}</div>}
      <PhotoOrder photos={t.photos} all={t.all} used={t.used} onChange={photos => setT({ ...t, photos })}/>
      <KeepOrder keep={keep} setKeep={setKeep}/>
      <PriceChoice real={t.price ? money(t.price) : ''} on={sym} set={price}/>
      <p className="mk-mute">אם הכותרת לא כוללת את הרחוב, הוא יתווסף בסופה.</p>
      {kind === 'repost' && <div className="mk-note red">{ABOUT.repost.warn} הישנה נמחקת קודם, ומיד אחריה עולה החדשה (כך פייסבוק לא חוסמת אותה ככפולה).</div>}
      {kind === 'repost' && !!twins.length && <Twins twins={twins} sure={sure} setSure={setSure}/>}
      <div className="ma-when" role="group" aria-label="מתי"><button type="button" aria-pressed={!date} onClick={() => setDate(false)}><b>עכשיו</b><span>כשיגיע התור שלה</span></button><button type="button" aria-pressed={date} onClick={() => setDate(true)}><b>בתאריך שאבחר</b><span>ביום ובשעה שתקבעו</span></button></div>
      {date && <WhenPicker day={d} hour={h} onChange={x => { setD(x.day); setH(x.hour) }}/>}
      {kind === 'publish' && rf.accounts.length > 1 && <label className="ma-l">באיזה חשבון?<select className="mk-in" value={acc} onChange={e => setAcc(e.target.value)}>{rf.accounts.map(a => <option key={a.id} value={a.id} disabled={!!a.why}>{a.name}{a.why ? `: ${a.why}` : ''}</option>)}</select></label>}
    </>}
    {err && <div className="mk-note red" role="alert">{err}</div>}
    <div className="mk-row">{t && <button className="mk-btn pri" disabled={busy || !t.photos.length || (kind === 'repost' && !!twins.length && !sure)}>{busy ? 'שומר…' : date ? 'תזמון' : kind === 'publish' ? 'לפרסם' : ABOUT.repost.go}</button>}<button type="button" className="mk-btn" onClick={onClose}>חזרה</button></div>
  </Dialog>
}

const adLine = l => `${money(l.price)} · עלתה ב-${day(l.listedAt)} · ${l.clicks ?? '?'} לחיצות${l.rejected ? ' · פייסבוק חסמה' : ''}`
/** the property's other open ads, which go before the new one: Facebook holds a second ad of the same property back as a duplicate */
function Twins({ twins, sure, setSure }) {
  return <div className="mk-note red" role="group" aria-label="מודעות כפולות שיימחקו קודם">
    <b>{twins.length === 1 ? 'לנכס יש עוד מודעה פתוחה. היא תימחק קודם' : `לנכס יש עוד ${twins.length} מודעות פתוחות. הן יימחקו קודם`}</b>, ורק אחרי שהמחיקה בוצעה ונבדקה תעלה המודעה החדשה. אם המחיקה לא תצליח, ההעלאה תבוטל, כדי שפייסבוק לא תחסום אותה ככפולה.
    <div className="ma-list" style={{ marginTop: 8, background: 'var(--au-s1)' }}>{twins.map(l => <p key={l.key}><bdi>{l.title}</bdi><br/><span className="mk-mute">{adLine(l)}</span></p>)}</div>
    <label className="ma-sure"><input type="checkbox" checked={sure} onChange={e => setSure(e.target.checked)}/> אני מאשר/ת למחוק {twins.length === 1 ? 'אותה' : 'אותן'} לצמיתות. אי אפשר לשחזר, כולל הלחיצות שלהן</label>
  </div>
}

/** "delete the duplicate and upload again": which ad stays, the rest are deleted for good, then (optionally) the one that stays goes up again */
function Dedupe({ p, ads, start, busy, err, name, onClose, onGo, onEdit }) {
  const best = [...ads].sort((a, b) => (b.clicks ?? -1) - (a.clicks ?? -1))[0]
  const [keep, setKeep] = useState(best?.key || start || ''), [up, setUp] = useState(true), [sure, setSure] = useState(false)
  const drop = ads.filter(l => l.key !== keep), kept = ads.find(l => l.key === keep)
  return <Dialog wide title={`מודעה אחת לנכס: ${name(p)}`} onClose={onClose} onSubmit={() => onGo({ keep: kept, drop, up })}>
    <p>לנכס יש {ads.length} מודעות פתוחות עם אותן תמונות. פייסבוק חוסמת מודעה חדשה של נכס שכבר יש לו מודעה, ולכן קודם מוחקים את הכפולות. בוחרים איזו מודעה נשארת:</p>
    <div className="ma-when" role="radiogroup" aria-label="איזו מודעה נשארת">{ads.map(l => <button type="button" role="radio" key={l.key} aria-checked={keep === l.key} aria-pressed={keep === l.key} onClick={() => { setKeep(l.key); setSure(false) }}>
      <b><bdi>{l.title}</bdi></b><span>{adLine(l)}{l.key === best?.key ? ' · הכי הרבה לחיצות' : ''}</span></button>)}</div>
    <label className="ma-sure"><input type="checkbox" checked={up} onChange={e => setUp(e.target.checked)}/> אחרי המחיקה, להעלות מחדש את המודעה שנשארת</label>
    {up && <p className="mk-mute">ההעלאה מחכה שהמחיקה תבוצע ותיבדק. אם המחיקה לא תצליח, ההעלאה מתבטלת. רוצים לשנות כותרת, טקסט או סדר תמונות? <button type="button" className="ma-more" onClick={() => onEdit(kept)}>עריכה והעלאה מחדש</button></p>}
    <div className="mk-note red"><b>{drop.length === 1 ? 'תימחק לצמיתות:' : `יימחקו לצמיתות ${drop.length} מודעות:`}</b>{drop.map(l => <p key={l.key}><bdi>{l.title}</bdi> · {adLine(l)}</p>)}</div>
    <label className="ma-sure"><input type="checkbox" required checked={sure} onChange={e => setSure(e.target.checked)}/> אני מאשר/ת למחוק {drop.length === 1 ? 'את המודעה' : `${drop.length} מודעות`} לצמיתות</label>
    {err && <div className="mk-note red" role="alert">{err}</div>}
    <div className="mk-row"><button className="mk-btn ma-del" disabled={busy || !sure || !drop.length}>{busy ? 'שומר…' : up ? 'למחוק ולהעלות מחדש' : 'למחוק'}</button><button type="button" className="mk-btn" onClick={onClose}>חזרה</button></div>
  </Dialog>
}

const FILTERS = [['all', 'הכול'], ['live', 'פעילות'], ['next', 'עם מועד הבא'], ['off', 'לא באוויר'], ['care', 'צריך אתכם']]
const qKinds = c => { const k = [c.own, c.grp].filter(j => j && ['waiting', 'running'].includes(j.status)).map(j => j.kind); return k.length ? k : ['none'] }
const AD_FIELDS = [
  { key: 'city', label: 'עיר', of: c => c.p.city },
  { key: 'deal', label: 'עסקה', of: c => (c.p.rent ? 'rent' : 'sale'), labels: DEAL_LABELS, order: ['sale', 'rent'] },
  { key: 'queue', label: 'בתור', of: qKinds, labels: QUEUE_LABELS, order: QUEUE_ORDER },
  { key: 'perf', label: 'ביצועים', of: c => (!c.l ? 'noad' : c.row?.advice || 'none'), labels: { ...PERF_LABELS, noad: 'אין מודעה' }, order: [...PERF_ORDER, 'noad'] },
  { key: 'age', label: 'מתי עלתה', of: ageOf, labels: AGE_LABELS, order: ['w', 'two', 'm', 'old', 'noad'] },
]
const SORTS = [['auto', 'לפי המועד הבא'], ['old', 'עלו מזמן קודם'], ['new', 'עלו לאחרונה קודם'], ['clicks', 'הכי הרבה לחיצות'], ['few', 'הכי מעט לחיצות'], ['strong', 'הכי הרבה לחיצות ביום'], ['weak', 'הכי מעט לחיצות ביום']]

export default function MarketAds({ api, d, name, reload, view = 'ads', onSettings, onView, focus = '', onFocused = () => {} }) {
  const [rf, setRf] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [show, setShow] = useState('all')
  const [f, setF] = useStoredFilter('ads', AD_FIELDS, ['sort'], { sort: 'auto' })
  const [copyDlg, setCopyDlg] = useState(null), [pick, setPick] = useState([]), [dlg, setDlg] = useState(null), [dErr, setDErr] = useState(''), [said, setSaid] = useState(''), [det, setDet] = useState('')
  const load = useCallback(async () => { try { setRf(await api('market-refresh')); setErr('') } catch (e) { setErr(e.message) } }, [api])
  useEffect(() => { load(); const t = setInterval(() => { if (!document.hidden) load() }, 60e3); return () => clearInterval(t) }, [load])
  const run = async (path, body, { dialog = false, ok = '' } = {}) => {
    setBusy(true); setErr(''); setDErr(''); setSaid('')
    try {
      const r = await api(path, body)
      setSaid(typeof ok === 'function' ? ok(r) : ok)
      if (dialog) { setDlg(null); setPick([]); setDet('') }
      await Promise.all([load(), reload()])
    } catch (e) { (dialog ? setDErr : setErr)(e.message) } finally { setBusy(false) }
  }
  // the rules see the property the way the server does
  const props = useMemo(() => Object.fromEntries(d.properties.map(p => [p.id, { ...p, location: p.city, txType: p.rent ? 'rent' : 'sale', published: p.onMarket || !/בשיווק/.test(p.status) }])), [d.properties])
  const cards = useMemo(() => {
    const jobs = (rf?.jobs || []).filter(j => !j.sim), since = Object.fromEntries((d.since || []).map(x => [x.ref, x])), out = []
    for (const p of d.properties) {
      const open = d.listings.filter(l => l.pid === p.id && isOpen(l)), mine = jobs.filter(j => j.pid === p.id), act = mine.filter(j => OPEN.has(j.status) && j.kind !== 'groups'), grp = mine.find(j => j.kind === 'groups' && OPEN.has(j.status)), sent = mine.filter(j => j.kind === 'groups' && j.endedAt && ['done', 'failed'].includes(j.status) && Date.now() - Date.parse(j.endedAt) < 3 * 864e5).sort((a, b) => b.endedAt.localeCompare(a.endedAt))[0]
      const last = mine.filter(j => j.kind !== 'groups' && j.endedAt && !OPEN.has(j.status) && j.status !== 'cancelled' && Date.now() - Date.parse(j.endedAt) < 3 * 864e5).sort((a, b) => b.endedAt.localeCompare(a.endedAt))[0]
      if (!p.onMarket && !open.length) continue
      const used = new Set()
      open.forEach((l, i) => {
        const ref = refOf(l), state = adState(l), row = since[ref], own = act.find(j => j.ref === ref); used.add(own?.id)
        const warn = [!p.onMarket && 'הנכס כבר לא בשיווק. כדאי למחוק את המודעה.', d.report.priceGaps.includes(l.key) && `המחיר לא אחיד: במודעה ${money(l.price)}, ובמערכת ${money(p.price)}.`, state === 'rejected' && 'פייסבוק חסמה את המודעה.'].filter(Boolean)
        out.push({ id: ref, p, l, ref, state, row, own, last: last?.ref === ref || (last && !i && !open.some(x => refOf(x) === last.ref)) ? last : null, warn, grp: grp && (grp.ref === ref || (!i && !open.some(x => refOf(x) === grp.ref))) ? grp : null, sent: !i ? sent : null, of: open.length, i: i + 1 })
      })
      const loose = act.find(j => !used.has(j.id))
      if (!open.length) out.push({ id: `p${p.id}`, p, l: null, ref: '', state: 'none', own: loose, last, warn: [], of: 0, i: 0 })
    }
    return out
  }, [d, rf])
  // opened from the full table: the ad's window, with every edit button
  useEffect(() => { if (!focus || !rf) return; const c = cards.find(x => x.ref === focus || x.id === focus); if (c) setDet(c.id); onFocused() }, [focus, rf, cards, onFocused])
  if (!rf) return <div className="mk-card">{err ? <div className="mk-note red" role="alert">{err} <button className="mk-btn" onClick={load}>ניסיון חוזר</button></div> : <p role="status">טוען את המודעות…</p>}</div>

  const role = adminUser()?.role, can = !role || role === 'admin' || role === 'manager', lock = can ? '' : 'פתוח למנהלים בלבד'
  const s = rf.settings, acc = d.accounts.find(a => a.isDefault) || d.accounts[0], st = acc ? ACCOUNT_STATUS[acc.shown] : null, full = d.runs.find(x => x.complete), jobs = rf.jobs.filter(j => !j.sim)
  const off = busy || s.stopped || !can
  const gate = id => (rf.accounts.find(a => a.id === (id || rf.account)) || { why: 'החשבון בפייסבוק לא מחובר' }).why, held = gate('')
  const can1 = (kind, c, symbolic) => problem(kind, props[c.p.id], c.l, { listings: d.listings, jobs, symbolic }) || (kind === 'renew' ? '' : gate(c.l?.account))
  // `why` allows an ad at ₪1; `whyReal` is for the system's price
  const item = (kind, c) => ({ price: c.p.price, sym: c.l?.price === 1, pid: c.p.id, ref: c.ref, name: name(c.p), title: c.l?.title || '', clicks: c.l?.clicks, active: c.l?.status === 'active' && c.p.onMarket, pending: c.l?.status === 'pending', why: can1(kind, c, true), whyReal: can1(kind, c, false) })
  const open = (kind, list, start = 'now') => { setDErr(''); setDet(''); setDlg({ kind, start, items: list.map(c => item(kind, c)) }) }
  const editJob = j => { setDErr(''); setDet(''); setDlg({ editJob: j }) }
  const editLive = c => { setDErr(''); setDet(''); setCopyDlg(null); setDlg({ editLive: c }) }
  const jobDo = (j, what) => run('market-refresh-action', { op: 'job', id: j.id, do: what }, { ok: what === 'cancel' ? 'הבקשה בוטלה.' : 'נרשם.' })
  const gone = r => `${r.removed?.length === 1 ? 'המחיקה של הכפולה נכנסה לתור' : `${r.removed?.length || 0} מחיקות נכנסו לתור`}.${r.reposted?.length ? ' ההעלאה מחדש תתבצע רק אחרי שהמחיקה תיבדק.' : ''}${r.refused?.length ? ` לא נכנס: ${r.refused.map(x => x.why).join(', ')}.` : ''}`
  const went = kind => r => `${r.made.length === 1 ? 'הבקשה נכנסה' : `${r.made.length} בקשות נכנסו`} לתור: ${KIND[kind]}.${r.refused.length ? ` ${r.refused.length} לא נכנסו: ${r.refused.map(x => x.why).join(', ')}.` : ''}${r.rotated?.length ? ' התמונה הראשית הוחלפה, כי היא כבר ראשית במודעה אחרת.' : ''}`
  const perDay = c => c.row?.s?.perDay ?? null, order = queueOrder(jobs, rf.eta), adText = c => `${name(c.p)} ${c.p.title} ${c.l?.title || ''}`
  const ORDER = { weak: (a, b) => (perDay(a) ?? 1e9) - (perDay(b) ?? 1e9), strong: (a, b) => (perDay(b) ?? -1) - (perDay(a) ?? -1), old: (a, b) => (upOf(a) || '9').localeCompare(upOf(b) || '9'), new: (a, b) => upOf(b).localeCompare(upOf(a)),
    clicks: (a, b) => (clicksOf(b) ?? -1) - (clicksOf(a) ?? -1), few: (a, b) => (clicksOf(a) ?? 1e9) - (clicksOf(b) ?? 1e9) }
  const chosen = cards.filter(c => pick.includes(c.ref)), fresh = cards.map(c => c.row?.s?.last?.v).filter(v => v != null), live = cards.filter(c => c.state === 'live').length

  const turn = c => (rf.pilot.on ? pilotLine(rf.pilot.rows.find(r => r.pid === c.p.id && r.ref === c.ref)) : ''), special = k => { setDErr(''); setDet(''); setDlg({ [k]: true }) }
  // what is worth doing now: whole groups, each with one button
  const free = c => !c.own, ok = kind => c => free(c) && !item(kind, c).why, gap = cards.filter(c => c.l && d.report.priceGaps.includes(c.l.key) && c.own?.kind !== 'price')
  const none = cards.filter(c => !c.l).filter(ok('publish')), weak = cards.filter(c => c.row?.advice === 'weak' && !turn(c).startsWith('הטייס:') && !gap.includes(c)).filter(ok('repost')), sold = cards.filter(c => c.l && !c.p.onMarket).filter(ok('remove')), look = cards.filter(c => c.own?.status === 'approval' || c.grp?.status === 'approval')
  const bare = [...new Map(cards.filter(c => c.l?.status === 'active' && c.p.onMarket && rf.groups.list.length && !rf.grants[c.p.id]?.groups.length).map(c => [c.p.id, c])).values()]
  const twinsList = [...new Map(cards.filter(c => c.l && c.p.onMarket && !c.own && twinsOf(c.p.id, d.listings).length > 1).map(c => [c.p.id, c])).values()]
  const n = (list, one, many) => (list.length === 1 ? one : `${list.length} ${many}`)
  const todo = [
    look.length && { list: look, t: n(look, 'פעולה אחת מחכה לבדיקה שלכם', 'פעולות מחכות לבדיקה שלכם'), why: 'הסוכן לא הצליח לאמת את התוצאה בפייסבוק.', b: 'לבדיקה', go: () => setDet(look[0].id), free: true },
    none.length && { list: none, t: n(none, 'נכס אחד בשיווק בלי מודעה', 'נכסים בשיווק בלי מודעה'), why: 'אף אחד לא רואה אותם במרקטפלייס.', b: 'לפרסם', go: () => open('publish', none) },
    gap.length && { list: gap, t: n(gap, 'מודעה אחת עם מחיר שונה מהמערכת', 'מודעות עם מחיר שונה מהמערכת'), why: 'קובעים מחיר אחד, והוא מתעדכן במערכת, באתר ובמודעות.', b: 'לקבוע מחיר', go: () => setCost(gap[0]) },
    weak.length && { list: weak, t: n(weak, 'מודעה אחת חלשה מהשאר', 'מודעות חלשות מהשאר'), why: 'מקבלות פחות מחצי מהלחיצות של מודעה רגילה שלנו.', b: 'להעלות מחדש', go: () => open('repost', weak) },
    bare.length && { list: bare, t: n(bare, 'מודעה אחת בלי קבוצות', 'נכסים עם מודעה שעוד לא נבחרו להם קבוצות'), why: 'פרסום בקבוצות נדל"ן באזור מביא עוד צופים לאותה מודעה.', b: 'לבחור קבוצות', go: () => openGroups(bare[0]) },
    twinsList.length && { list: twinsList, t: n(twinsList, 'נכס אחד עם כמה מודעות פתוחות', 'נכסים עם כמה מודעות פתוחות'), why: 'פייסבוק חוסמת העלאה מחדש כשיש לנכס עוד מודעה. משאירים מודעה אחת לכל נכס.', b: 'לסדר', go: () => dedupe(twinsList[0]) },
    sold.length && { list: sold, t: n(sold, 'מודעה אחת של נכס שכבר לא בשיווק', 'מודעות של נכסים שכבר לא בשיווק'), why: 'קונים עדיין רואים אותן. כדאי להוריד.', b: 'למחוק', go: () => open('remove', sold) },
  ].filter(Boolean)
  const cur = cards.find(c => c.id === det), cardsOf = [...new Map(cards.filter(c => c.p.onMarket).map(c => [c.p.id, c])).values()]
  // the property's other open ads (a repost waits for their deletion: one ad a property)
  const twinsFor = c => (c?.l ? twinsOf(c.p.id, d.listings).filter(l => refOf(l) !== c.ref) : [])
  const write = (kind, c, title = '') => { setDErr(''); setDet(''); setCopyDlg(null); setDlg({ write: true, kind, pid: c?.p.id || '', refId: c?.ref || '', sym: c?.l?.price === 1, title, twins: kind === 'repost' ? twinsFor(c) : [] }) }
  const dedupe = c => { setDErr(''); setDet(''); setCopyDlg(null); setDlg({ dedupe: true, c }) }
  const twinNote = c => { const n = c.l && c.p.onMarket ? twinsOf(c.p.id, d.listings).length : 0; return n > 1 && !c.own && <div className="ma-job red"><BIcon name="copy" size={16}/><span><b>לנכס יש {n} מודעות פתוחות.</b> פייסבוק חוסמת העלאה מחדש ככפולה. משאירים אחת.</span><button type="button" className="mk-btn sm" title={lock} disabled={off} onClick={() => dedupe(c)}>מחיקת הכפולה והעלאה מחדש</button></div> }
  const setCost = c => { setDErr(''); setDet(''); setDlg({ price: true, c }) }, costBtn = c => can && c.p.onMarket && <button type="button" className="ma-more" style={{ minHeight: 0 }} disabled={busy} onClick={() => setCost(c)} aria-label={`קביעת מחיר: ${name(c.p)}`}>קביעת מחיר</button>
  const openGroups = c => { setDErr(''); setDet(''); setDlg({ groups: true, c }) }
  // a property has one choice of groups, so it is shown once: on its first ad
  const groupsOf = c => c.l?.status === 'active' && c.p.onMarket && c.i === 1 && <>{c.grp ? <Job j={c.grp} eta={rf.eta?.[c.grp.id]} stopped={s.stopped} busy={busy} onDo={jobDo} onEdit={can ? editJob : null}/> : c.sent && <Job j={c.sent}/>}</>
  // the card's own actions: one main action (+ edit when the ad runs) and "עוד" for the rest
  const moreOf = (c, j = null) => [
    j && can && j.status === 'waiting' && ['publish', 'repost'].includes(j.kind) && { icon: <BIcon name="image" size={16}/>, label: 'טקסט ותמונות', sub: 'של המודעה שתעלה', disabled: busy, onClick: () => editJob(j) },
    j && can && j.status === 'waiting' && { icon: <BIcon name="x" size={16}/>, label: 'ביטול המועד', sub: 'המודעה הקיימת נשארת', disabled: busy, onClick: () => jobDo(j, 'cancel') },
    c.l && c.p.onMarket && !c.own && !twinOnly(c) && { icon: <BIcon name="upload" size={16}/>, label: 'העלאה מחדש בהקדם', sub: 'במועד הפנוי הבא', disabled: off || !!item('repost', c).why, title: item('repost', c).why || lock, onClick: () => open('repost', [c]) },
    c.state === 'live' && c.p.onMarket && { icon: <BIcon name="pencil" size={16}/>, label: 'עריכת המודעה בפייסבוק', sub: 'כותרת, תיאור ותמונות', disabled: off || !!item('edit', c).why, title: item('edit', c).why || lock, onClick: () => editLive(c) },
    can && c.p.onMarket && { icon: <BIcon name="tag" size={16}/>, label: 'קביעת מחיר', sub: 'במערכת, באתר ובמודעות', onClick: () => setCost(c) },
    c.l?.status === 'active' && c.p.onMarket && c.i === 1 && { icon: <BIcon name="people" size={16}/>, label: 'פרסום בקבוצות', sub: c.grp ? 'כבר בתור' : groupsLine(rf.grants[c.p.id]), disabled: busy || !can, title: lock, onClick: () => openGroups(c) },
    c.l && c.p.facts && { icon: <BIcon name="chat" size={16}/>, label: 'תבניות תשובה', sub: 'לענות לפונים עם פרטי הנכס', onClick: () => setCopyDlg({ kind: 'replies', c }) },
    c.l && c.p.facts && { icon: <BIcon name="pencil" size={16}/>, label: 'כותרת חדשה', sub: 'רעיונות לכותרת שמביאה לחיצות', onClick: () => setCopyDlg({ kind: 'titles', c }) },
    c.p.id && { icon: <FaWhatsapp size={16} color="#25D366"/>, label: 'וואטסאפ ביזנס', sub: 'לחנות ולסטטוס', onClick: () => setCopyDlg({ kind: 'wa', c }) },
    c.l && { icon: <BIcon name="external" size={16}/>, label: 'פתיחה בפייסבוק', onClick: () => window.open(adUrl(c.l), '_blank', 'noopener') },
    { icon: <BIcon name="image" size={16}/>, label: 'כל התמונות והנתונים', onClick: () => setDet(c.id) },
    c.l && c.p.onMarket && !c.own && { icon: <BIcon name="trash" size={16}/>, label: 'מחיקת המודעה', sub: 'לתמיד', disabled: off || !!item('remove', c).why, title: item('remove', c).why || lock, onClick: () => open('remove', [c]) },
  ]
  const more = c => <More items={moreOf(c)} label={`עוד פעולות: ${name(c.p)}`}/>
  const buttons = c => c.l && !c.p.onMarket ? <div className="ma-btns one"><button className="mk-btn" title={lock} disabled={off || !!item('remove', c).why} onClick={() => open('remove', [c])}><BIcon name="trash" size={16}/> מחיקת המודעה</button>{more(c)}</div> : !c.l ? <div className="ma-btns one"><button className="mk-btn pri" title={lock} disabled={off || !!item('publish', c).why} onClick={() => write('publish', c)}><BIcon name="upload" size={16}/> יצירת מודעה</button>{more(c)}</div>
    : <div className={`ma-btns${c.state === 'live' ? '' : ' one'}`}><button className="mk-btn pri" title={lock} disabled={off || (!!item('repost', c).why && !twinOnly(c))} onClick={() => (twinOnly(c) ? dedupe(c) : open('repost', [c]))}><BIcon name="upload" size={16}/> העלאה מחדש</button>{c.state === 'live' && <button className="mk-btn" title={item('edit', c).why || lock} disabled={off || !!item('edit', c).why} onClick={() => editLive(c)}><BIcon name="pencil" size={16}/> עריכה</button>}{more(c)}</div>
  const whyNot = c => { const w = item(c.l ? 'repost' : 'publish', c).why; return w && !twinOnly(c) && !c.warn.some(x => x.startsWith('הנכס')) ? `${c.l ? 'אי אפשר להעלות מחדש' : 'אי אפשר לפרסם'}: ${w}` : '' }
  // the only thing in the way is the property's other open ad: the buttons go through "delete the duplicate first"
  const twinOnly = c => !!c.l && item('repost', c).why === TWIN_WHY

  const notes = <>
    {s.stopped && <div className="mk-note red" role="alert"><b>הכול עצור.</b> {s.stopReason}. שום פעולה לא מתבצעת. {can && <button className="mk-btn sm" disabled={busy} onClick={() => run('market-refresh-settings', { stopped: false }, { ok: 'ממשיכים לעבוד.' })}>להמשיך לעבוד</button>}</div>}
    {!s.stopped && d.agent.paired && rf.runner === 'login' && <div className="mk-note"><b>פעולות יתבצעו רק בכניסות הקבועות, בערך ב-09:00, 13:00 ו-17:00.</b> כדי שיתבצעו תוך דקות צריך להתחבר פעם אחת ל-Claude במחשב המשרד.<ConnectSteps/></div>}
    {!s.stopped && held && <div className="mk-note" role="alert"><b>פרסום ומחיקה סגורים כרגע.</b> {held}. זה נפתח לבד אחרי סנכרון מלא.</div>}
    {err && <div className="mk-note red" role="alert">{err}</div>}
    <div aria-live="polite">{said && <div className="ma-job green"><BIcon name="check" size={16}/><span>{said}</span></div>}</div></>
  const dialogs = <>
    {cur && <Dialog wide title={name(cur.p)} onClose={() => setDet('')}><div className="ma-det">
      <div><Photos list={cur.p.images?.length ? cur.p.images : cur.p.image ? [cur.p.image] : []} name={name(cur.p)}/><p className="mk-mute">התמונות מהמערכת. אלה התמונות שיעלו במודעה חדשה.</p><div className="mk-row">{can && cur.p.onMarket && <button type="button" className="mk-btn sm" onClick={() => { setDet(''); setDlg({ photos: true, c: cur }) }}><BIcon name="image" size={14}/> סדר התמונות לנכס</button>}{!cur.own && cur.p.onMarket && cur.l && <button type="button" className="mk-btn sm" disabled={off || (!!item('repost', cur).why && !twinOnly(cur))} onClick={() => write('repost', cur)}><BIcon name="upload" size={14}/> סידור והעלאה מחדש</button>}</div></div>
      <div><div className="mk-row"><span className={`mk-tag ${STATE[cur.state].tone}`}>{STATE[cur.state].he}</span><span className="mk-mute">{[cur.p.type, cur.p.rooms && `${cur.p.rooms} חדרים`, cur.p.size && `${cur.p.size} מ"ר`, cur.p.rent ? 'להשכרה' : 'למכירה', money(cur.p.price)].filter(Boolean).join(' · ')}</span>{costBtn(cur)}</div>
        {cur.l && <><b dir="auto" style={{ textAlign: 'right', overflowWrap: 'anywhere' }}>{cur.l.title}</b><p className="mk-mute">במודעה: {money(cur.l.price)} · נבדקה בפייסבוק {when(cur.l.seenAt)}</p></>}
        {cur.warn.map(t => <div className="ma-job amber" key={t}><BIcon name="alert" size={16}/><span>{t}</span></div>)}
        {twinNote(cur)}
        <Since row={cur.row}/>
        {cur.l && coverLine(cur.l) && <p>{coverLine(cur.l)}</p>}
        {cur.own ? <Job j={cur.own} eta={rf.eta?.[cur.own.id]} stopped={s.stopped} busy={busy} onDo={jobDo} onEdit={can ? editJob : null}/> : <>{cur.last && <Job j={cur.last}/>}{buttons(cur)}{whyNot(cur) && <p className="mk-mute">{whyNot(cur)}</p>}</>}
        {turn(cur) && <p className="mk-mute">{turn(cur)}</p>}
        {groupsOf(cur)}
        {cur.l && <div className="mk-row">{!cur.own && cur.l.status === 'active' && <button type="button" className="mk-btn sm" disabled={off || !!item('renew', cur).why} onClick={() => open('renew', [cur])}><BIcon name="refresh" size={14}/> חידוש בלי מחיקה</button>}{!cur.own && cur.p.onMarket && <button type="button" className="mk-btn sm" disabled={off || (!!item('repost', cur).why && !twinOnly(cur))} onClick={() => write('repost', cur)}><BIcon name="pencil" size={14}/> עריכה והעלאה מחדש</button>}{!cur.own && cur.p.onMarket && <button type="button" className="mk-btn sm" disabled={off || !!item('remove', cur).why} onClick={() => open('remove', [cur])}><BIcon name="trash" size={14}/> מחיקת המודעה</button>}<a className="mk-btn sm" style={{ textDecoration: 'none' }} href={adUrl(cur.l)} target="_blank" rel="noopener noreferrer"><BIcon name="external" size={14}/> {cur.l.lid ? 'פתיחה בפייסבוק' : 'חיפוש בפייסבוק'}</a></div>}
      </div></div></Dialog>}
    {copyDlg?.kind === 'replies' && <RepliesDialog l={copyDlg.c.l} p={copyDlg.c.p} api={api} onClose={() => setCopyDlg(null)}/>}
    {copyDlg?.kind === 'wa' && <WaBizPack pid={copyDlg.c.p.id} title={name(copyDlg.c.p)} onClose={() => setCopyDlg(null)}/>}
    {copyDlg?.kind === 'titles' && <TitlesDialog l={copyDlg.c.l} p={copyDlg.c.p} listings={d.listings} api={api} adHref={adUrl(copyDlg.c.l)} canRepost={can && !off && copyDlg.c.p.onMarket && !copyDlg.c.own && !item('repost', copyDlg.c).why} onRepost={t => write('repost', copyDlg.c, t)} onClose={() => setCopyDlg(null)}/>}
    {dlg?.write && <Write {...dlg} rf={rf} api={api} busy={busy} err={dErr} choices={cardsOf.map(c => ({ pid: c.p.id, name: name(c.p), why: item('publish', c).why }))} onClose={() => setDlg(null)}
      onGo={(items, at, ad, account, symbolic, drop) => run('market-refresh-now', drop ? { dedupe: true, pid: items[0].pid, keep: items[0].ref, drop, repost: true, sure: true, at, ad, symbolic } : { kind: dlg.kind, items, at, ad, symbolic, ...(dlg.kind === 'publish' ? { account } : {}) }, { dialog: true, ok: drop ? gone : went(dlg.kind) })}/>}
    {dlg?.dedupe && <Dedupe p={dlg.c.p} ads={twinsOf(dlg.c.p.id, d.listings)} start={dlg.c.l?.key} busy={busy} err={dErr} name={name} onClose={() => setDlg(null)}
      onEdit={l => { const c = cards.find(x => x.ref === refOf(l)); if (c) write('repost', c) }}
      onGo={({ keep, drop, up }) => run('market-refresh-now', { dedupe: true, pid: dlg.c.p.id, keep: refOf(keep), drop: drop.map(refOf), repost: up, sure: true, symbolic: keep.price === 1 }, { dialog: true, ok: gone })}/>}
    {dlg?.groups && <Dialog wide title={`פרסום בקבוצות: ${name(dlg.c.p)}`} onClose={() => setDlg(null)}><MarketGroups p={props[dlg.c.p.id]} grant={rf.grants[dlg.c.p.id]} groups={rf.groups} left={rf.limits.groupsLeft} low={dlg.c.l?.price === 1} waiting={dlg.c.grp && dlg.c.grp.status !== 'approval'} busy={busy} err={dErr} onClose={() => setDlg(null)}
      onSave={b => run('market-refresh-now', { kind: 'groups', pid: dlg.c.p.id, ref: dlg.c.ref, ...b }, { dialog: true, ok: r => (r.made.length ? 'הקבוצות נשמרו, והפרסום בהן נכנס לתור.' : 'הקבוצות נשמרו.') })}/></Dialog>}
    {dlg?.editLive && <EditLive c={dlg.editLive} api={api} busy={busy} err={dErr} name={name(dlg.editLive.p)} onClose={() => setDlg(null)}
      onGo={edit => run('market-refresh-now', { kind: 'edit', items: [{ pid: dlg.editLive.p.id, ref: dlg.editLive.ref }], edit }, { dialog: true, ok: r => `העריכה נכנסה לתור. המחשב יערוך את המודעה בפייסבוק.${r.rotated?.length ? ' התמונה הראשית הוחלפה, כי היא כבר ראשית במודעה אחרת.' : ''}` })}/>}
    {dlg?.editJob && <EditJob j={dlg.editJob} name={name(d.properties.find(z => z.id === dlg.editJob.pid))} api={api} busy={busy} onClose={() => setDlg(null)} onSaved={r => { setDlg(null); setSaid(`המודעה נשמרה ותעלה כך.${r.rotated ? ' התמונה הראשית הוחלפה, כי היא כבר ראשית במודעה אחרת.' : ''}`); load(); reload() }}/>}
    {dlg?.photos && <PhotosDlg p={dlg.c.p} name={name(dlg.c.p)} api={api} busy={busy} onClose={() => setDlg(null)} onSaved={r => { setDlg(null); setSaid(`סדר התמונות נשמר לנכס.${r.updated ? ` ${r.updated === 1 ? 'בקשה אחת בתור עודכנה' : `${r.updated} בקשות בתור עודכנו`}.` : ''}`); reload() }}/>}
    {dlg?.price && <Dialog title={`קביעת מחיר: ${name(dlg.c.p)}`} onClose={() => setDlg(null)}><MarketPrice p={dlg.c.p} listings={d.listings} busy={busy} err={dErr} onClose={() => setDlg(null)}
      onGo={b => run('market-price', b, { dialog: true, ok: r => `${r.changed ? `המחיר במערכת ובאתר עודכן ל-${money(r.price)}.` : 'המחיר במערכת נשאר.'}${r.made.length ? ` ${r.made.length === 1 ? 'מודעה אחת נכנסה' : `${r.made.length} מודעות נכנסו`} לתור לעדכון מחיר בפייסבוק.` : ''}${r.refused.length ? ` ${r.refused.length} לא נכנסו לתור: ${[...new Set(r.refused.map(x => x.why))].join(', ')}.` : ''}` })}/></Dialog>}
    {dlg?.items && <Ask key={`${dlg.kind}${dlg.start}`} {...dlg} rf={rf} api={api} busy={busy} err={dErr} onClose={() => setDlg(null)}
      onGo={(good, at, symbolic, ad) => run('market-refresh-now', { kind: dlg.kind, items: good.map(({ pid, ref }) => ({ pid, ref })), at, symbolic: !!symbolic, ...(ad ? { ad } : {}), ...(dlg.kind === 'remove' ? { sure: true } : {}) }, { dialog: true, ok: went(dlg.kind) })}/>}
    {dlg?.pilot && <Dialog wide title="הטייס האוטומטי" onClose={() => setDlg(null)}><PilotForm rf={rf} d={d} props={props} name={name} busy={busy} err={dErr} onClose={() => setDlg(null)} onGo={pilot => run('market-refresh-settings', { pilot }, { dialog: true, ok: 'הטייס האוטומטי פועל.' })}/></Dialog>}
    {dlg?.guide && <Dialog wide title="מה עושה כל כפתור" onClose={() => setDlg(null)}><Guide/></Dialog>}</>

  if (view === 'plan') return <><style>{CSS + SINCE_CSS + GROUPS_CSS + PILOT_CSS + PRICE_CSS}</style><MarketPlan rf={rf} d={d} cards={cards} order={order} name={name} busy={busy} can={can} off={off} lock={lock} Dialog={Dialog} api={api}
    whyOf={(kind, c) => item(kind, c).why} onOpen={setDet} onCancel={j => jobDo(j, 'cancel')} onEdit={can ? editJob : null} onDate={c => open(c.l ? 'repost' : 'publish', [c], 'date')} onDedupe={c => dedupe(c)} onEditLive={can ? editLive : null} liveWhy={c => item('edit', c).why} refresh={() => Promise.all([load(), reload()])} notes={notes} dialogs={dialogs}/></>

  // ── "המודעות": the week's board and one row per ad (src/MarketNow.jsx) ──
  const total = ledger({ cards, order, jobs: rf.jobs, pilot: rf.pilot.on ? rf.pilot.rows : [], upOf }), has = { all: () => true, live: r => r.c.state === 'live', next: r => r.group === 'next', off: r => !r.live, care: r => r.group === 'care' }
  const base = total.filter(has[show] || has.all), fitted = new Set(filterItems(base.map(r => r.c), AD_FIELDS, f, adText).map(c => c.id)), sorted = SORTS.some(x => x[0] === f.sort) && f.sort !== 'auto' ? f.sort : ''
  const rows = base.filter(r => fitted.has(r.id)); if (sorted) rows.sort((a, b) => ORDER[sorted](a.c, b.c))
  const span = { order, pilot: rf.pilot.on ? rf.pilot.rows : [], properties: d.properties, listings: d.listings, cap: rf.limits.cap, usedToday: rf.limits.used }, plan14 = daysAhead({ ...span, days: 14 }).days, up = upcoming({ order, properties: d.properties, listings: d.listings })[0]
  const planned = total.find(r => r.next.type === 'pilot'), upNext = up || (planned && { p: planned.c.p, l: planned.c.l, at: null, day: planned.next.day })
  const symOf = c => c.l?.price === 1 || !c.p.price, whyOf = (kind, c) => { const x = item(kind, c); return ['publish', 'repost'].includes(kind) && !symOf(c) ? x.whyReal : x.why }
  const kindsOf = c => (!c.l ? [{ k: 'publish', he: 'מודעה חדשה', sub: 'הטקסט נכתב מפרטי הנכס', why: whyOf('publish', c), go: 'לתזמן' }] : [
    { k: 'repost', he: 'העלאה מחדש', sub: 'מודעה חדשה, עם תאריך חדש, טקסט אחר ותמונה ראשית אחרת', why: whyOf('repost', c), warn: 'המודעה הקיימת נמחקת לפני שהחדשה עולה, עם הלחיצות והשמירות שלה. אי אפשר לשחזר אותה.', go: 'לתזמן העלאה מחדש' },
    { k: 'renew', he: 'חידוש', sub: 'אותה מודעה חוזרת לראש הרשימה. פייסבוק קובעת מתי זה אפשרי', why: whyOf('renew', c), go: 'לתזמן חידוש' }])
  const quiet = async (path, body) => { setBusy(true); setErr(''); setSaid(''); try { const r = await api(path, body); if (r.refused?.length && !r.made?.length) return { error: r.refused[0].why }; await Promise.all([load(), reload()]); return r } catch (e) { return { error: e.message } } finally { setBusy(false) } }
  const openItem = x => { if (typeof x === 'string') return setDet(x); const c = cards.find(k => [k.own, k.grp].some(y => y && y.id === x.job?.id)) || cards.find(k => k.p.id === x.p?.id && (!x.ref || k.ref === x.ref)) || cards.find(k => k.p.id === x.p?.id); if (c) setDet(c.id); else onView('personal') }
  const extraOf = c => { const bad = c.last && !c.own && ['failed', 'deferred'].includes(c.last.status) ? <Job j={c.last}/> : null, twins = c.i === 1 ? twinNote(c) : null; return bad || twins ? <>{twins}{bad}</> : null }
  const pilotTurns = rf.pilot.rows.filter(r => r.day && !r.why && !r.job), pilotCard = <MarketPilot rf={rf} d={d} name={name} can={can} lock={lock} busy={busy} onEdit={() => special('pilot')} onOff={() => run('market-refresh-settings', { pilot: { on: false } }, { ok: 'הטייס האוטומטי כובה. מה שחיכה בתור שלו בוטל.' })} onPlan={() => onView('plan')}/>
  const pilotBar = <details className="ml-tip"><summary><span className={`ma-dot ${rf.pilot.on && !s.stopped ? 'green' : ''}`} style={{ margin: 0 }}/>{rf.pilot.on ? (s.stopped ? 'הטייס האוטומטי עצור' : 'הטייס האוטומטי פועל') : 'הטייס האוטומטי כבוי'}<small>{rf.pilot.on ? `כל מודעה פעם ב-${rf.pilot.every} ימים${pilotTurns.length ? `, ${pilotTurns.length === 1 ? 'עוד תור אחד' : `עוד ${pilotTurns.length} תורים`} מתוכננים` : ''}` : 'אפשר לתת לו להעלות את המודעות בתורות, לבד'}</small><BIcon name="chevronDown" size={17}/></summary>{pilotCard}</details>
  const hourNow = Number(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', timeZone: 'Asia/Jerusalem' }).slice(0, 2)), resting = hourNow < AGENT_HOURS[0] || hourNow > AGENT_HOURS.at(-1)   // at night it isn't meant to answer
  const sys = <div className="ml-sys">
    <span><span className={`ma-dot ${st?.tone || 'red'}`}/><b>{acc ? <bdi>{acc.name}</bdi> : 'אין חשבון'}</b> {st ? st.he : 'צריך לחבר'}</span>
    <span><span className={`ma-dot ${!d.agent.paired ? 'red' : d.agent.online ? 'green' : resting ? '' : 'amber'}`}/><b>מחשב המשרד</b> {!d.agent.paired ? <button type="button" className="ma-more" onClick={onSettings}>לא מחובר. לחיבור</button> : !d.agent.online ? (resting ? `בהפסקה עד ${String(AGENT_HOURS[0]).padStart(2, '0')}:00` : `לא פעיל מאז ${when(d.agent.at)}`) : d.agent.chrome === 'closed' ? 'פעיל, אבל Chrome סגור' : 'פעיל'}</span>
    <span>{full ? `הנתונים מפייסבוק: ${when(full.at)}` : 'עוד לא נקרא מפייסבוק'}{d.due === 'requested' ? '. קריאה חדשה בביקור הבא' : ''}</span>
    {!!fresh.length && <span>{fresh.reduce((a, b) => a + b, 0)} לחיצות חדשות מאז הקריאה הקודמת</span>}
    <button type="button" className="ma-more" disabled={busy || !d.agent.paired || d.due === 'requested'} onClick={() => run('market-action', { op: 'request' }, { ok: 'הבקשה נשמרה. הנתונים יתעדכנו בכניסה הקבועה הבאה של הסוכן.' })}>עדכון הנתונים</button>
    {!s.stopped && can && <button type="button" className="ma-more" disabled={busy} onClick={() => run('market-refresh-settings', { stopped: true }, { ok: 'הכול נעצר. שום פעולה לא תתבצע עד שתמשיכו.' })}>עצירת הכול</button>}
    <button type="button" className="ma-more" onClick={() => special('guide')}>מה עושה כל כפתור?</button></div>
  const picked = !!chosen.length && <div className="ma-pick" role="region" aria-label="פעולות על המסומנות"><b>{chosen.length === 1 ? 'מודעה אחת מסומנת' : `${chosen.length} מודעות מסומנות`}</b>
    <button className="mk-btn sm" onClick={() => setPick([...new Set([...pick, ...rows.filter(r => r.c.l).map(r => r.c.ref)])])}>סימון כל המוצגות</button><button className="mk-btn sm" onClick={() => setPick([])}>ניקוי</button><span className="mk-sp"/>
    <button className="mk-btn pri" title={lock} disabled={off} onClick={() => open('repost', chosen, 'date')}><BIcon name="calendar" size={16}/> תזמון</button><button className="mk-btn" title={lock} disabled={off} onClick={() => open('repost', chosen)}><BIcon name="upload" size={16}/> העלאה מחדש</button><button className="mk-btn" title={lock} disabled={off} onClick={() => open('remove', chosen)}><BIcon name="trash" size={16}/> מחיקה</button></div>
  return <><style>{CSS + SINCE_CSS + GROUPS_CSS + PILOT_CSS + PRICE_CSS}</style>
    <MarketNow rows={rows} total={total} groupBy={!sorted} week={plan14.slice(0, 7)} days={plan14} nameOf={c => name(c?.p)} upNext={upNext} stopped={s.stopped} onAir={live} counts={{ next: total.filter(has.next).length, care: total.filter(has.care).length }} onShow={k => { setShow(k); setF({ q: '', sort: f.sort }) }} can={can} off={off} busy={busy} lock={lock} kindsOf={kindsOf}
      whyDelay={n => (n.x ? delayWhy(n.x, { order, cap: rf.limits.cap, usedToday: rf.limits.used }) : '')} warnOf={c => c.warn} extraOf={extraOf} clicksOf={clicksOf} pick={pick} setPick={setPick} twinOnly={twinOnly}
      onOpen={openItem} onNew={() => write('publish')} onWrite={c => write('publish', c)} onRemove={c => open('remove', [c])} onDedupe={dedupe} onPlan={() => { try { localStorage.setItem('afik_mk_plan_view2', 'cal') } catch { /* private mode */ } onView('plan') }}
      onSchedule={(c, kind, at) => quiet('market-refresh-now', { kind, items: [{ pid: c.p.id, ref: c.ref }], at, symbolic: kind !== 'renew' && symOf(c) })} onMove={(j, at) => quiet('market-refresh-action', { op: 'job', id: j.id, do: 'move', at })} onCancel={id => quiet('market-refresh-action', { op: 'job', id, do: 'cancel' })}
      more={(c, j) => <More items={moreOf(c, j)} label={`עוד פעולות: ${name(c.p)}`}/>} Dialog={Dialog} sys={sys} notes={<>{notes}{!can && <div className="mk-note">אתם יכולים לראות את כל הנתונים. פרסום, תזמון ומחיקה פתוחים למנהלים.</div>}</>} todo={todo.filter(x => !x.free)} pilotBar={pilotBar}
      filters={<FilterBar items={base.map(r => r.c)} fields={AD_FIELDS} f={{ ...f, sort: sorted || 'auto' }} setF={setF} text={adText} placeholder="חיפוש לפי רחוב, עיר או כותרת" sorts={SORTS} shown={rows.length} total={base.length} noun="מודעות"
        lead={<div className="ma-tabs" role="group" aria-label="אילו מודעות">{FILTERS.map(([k, he]) => { const n = total.filter(has[k]).length; return (n > 0 || k === 'all' || show === k) && <button type="button" key={k} aria-pressed={show === k} onClick={() => setShow(k)}>{he}<b>{n}</b></button> })}</div>}/>}
      empty={total.length ? <>אין מודעות שמתאימות לסינון הזה.<br/><button type="button" className="mk-btn" onClick={() => { setShow('all'); setF({ q: '', sort: f.sort }) }}>להציג את כולן</button></> : 'עוד אין מודעות. נכס מופיע כאן אחרי שמפרסמים אותו באתר, ואז לוחצים "יצירת מודעה".'} dialogs={<>{picked}{dialogs}</>}/></>
}
