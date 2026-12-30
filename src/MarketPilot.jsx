// "מרקטפלייס" → the autopilot (stage 10; rules lib/market-pilot.js) and "מה עושה כל כפתור". One switch; before it is turned on the manager sees exactly
// which ads get a turn and when, and after it the page says what comes next, what was done and what still needs a person.
import { useMemo, useState } from 'react'
import { BIcon } from './brandIcons.jsx'
import { EVERY, PER_DAY, RELIST_DAYS, HELD_MAX, DEFAULT_PILOT, pilotPlan, pilotWhat } from '../lib/market-pilot.js'
import { COVER_DAYS } from '../lib/market-cover.js'

export const PILOT_CSS = `
.mp{border:1px solid var(--au-line);border-radius:18px;background:var(--au-s1);padding:20px 22px;display:flex;flex-direction:column;gap:16px}.mp.on{border-color:rgba(47,138,95,.55)}.mp-h{display:flex;gap:12px 20px;align-items:center;flex-wrap:wrap}.mp-h>div:first-child{flex:1 1 320px;min-width:0}.mp h3{font-size:20px;display:flex;align-items:center}.mp-h p{color:var(--au-text2);font-size:14px;margin-top:4px;max-width:68ch}
.mp .mk-btn.big{min-height:48px;padding:0 22px;font-size:15.5px}.mp-n{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;border-top:1px solid var(--au-line);padding-top:14px}.mp-n b{display:block;font-size:26px;line-height:1.15;font-variant-numeric:tabular-nums}.mp-n span{font-size:13px;color:var(--au-text2)}
.mp-next{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px}.mp-next>div{display:flex;gap:11px;align-items:center;min-width:0}.mp-next img{width:64px;height:48px;object-fit:cover;border-radius:9px;flex:none}.mp-next span{min-width:0;font-size:13px;color:var(--au-text2)}.mp-next b{display:block;font-size:14px;color:var(--au-text)}
.mp details summary{cursor:pointer;font-weight:600;font-size:13.5px;min-height:32px}.mp details p{font-size:13.5px;padding:5px 0;overflow-wrap:anywhere}
.mp-list{border:1px solid var(--au-line);border-radius:14px;max-height:min(320px,40dvh);overflow:auto;padding:0 12px}.mp-list label{display:flex;gap:12px;align-items:center;min-height:56px;padding:8px 2px;border-top:1px solid var(--au-line);cursor:pointer}.mp-list label:first-child{border-top:0}.ma-dlg .mp-list input,.ma-dlg .mp-yes input{width:20px;height:20px;flex:none}.mp-list span{flex:1;min-width:0}.mp-list b{display:block;font-size:14.5px}.mp-list small{font-size:12.5px;color:var(--au-text2)}
.mp-yes{display:flex;gap:12px;align-items:flex-start;cursor:pointer;font-size:14.5px;line-height:1.5}.mp-yes small{display:block;font-size:13px;color:var(--au-text2)}
.mp-g{display:flex;flex-direction:column}.mp-g>div{display:grid;grid-template-columns:minmax(120px,170px) minmax(0,1fr) auto;gap:4px 16px;align-items:baseline;border-top:1px solid var(--au-line);padding:12px 0}.mp-g>div:first-child{border-top:0}.mp-g b{font-size:14.5px}.mp-g .mk-tag{justify-self:start}.mp-g p{font-size:13.5px;line-height:1.55}
@media(max-width:640px){.mp{padding:14px 16px;gap:12px}.mp h3{font-size:17px}.mp-h p{font-size:13px}.mp .mk-btn.big{flex:1 1 100%}.mp-h .mk-row .mk-btn{flex:1 1 0}.mp-n{gap:8px;padding-top:10px}.mp-n b{font-size:17px}.mp-n span{font-size:12px;line-height:1.35;display:block}.mp-g>div{grid-template-columns:minmax(0,1fr) auto}.mp-g p{grid-column:1/-1}}`

const TZ = { timeZone: 'Asia/Jerusalem' }, key = t => new Intl.DateTimeFormat('en-CA', TZ).format(new Date(t))
/** "היום" · "מחר" · "יום ה׳, 18.12" */
export const dayWord = d => (d === key(Date.now()) ? 'היום' : d === key(Date.now() + 864e5) ? 'מחר' : new Date(`${d}T12:00:00Z`).toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'numeric', ...TZ }))
const img = u => `https://wsrv.nl/?url=${encodeURIComponent(u)}&w=128&h=96&fit=cover&output=webp`
const byDay = (a, b) => (a.job ? '' : a.day).localeCompare(b.job ? '' : b.day)
/** one ad's place in the pilot, for its card */
export const pilotLine = r => (!r ? '' : r.why ? `הטייס מדלג: ${r.why}` : r.job ? '' : r.day ? `הטייס: ${pilotWhat[r.kind]}, ${dayWord(r.day)}` : '')

export default function MarketPilot({ rf, d, name, can, lock, busy, onEdit, onOff, onPlan }) {
  const p = rf.pilot, prop = id => d.properties.find(x => x.id === id), sum = k => { const v = (d.board?.[7] || []).map(r => r.m[k]?.v).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) : null }
  if (!p.on) return <div className="mp"><div className="mp-h"><div><h3>טייס אוטומטי למודעות</h3><p>מפעילים פעם אחת, והסוכן מרענן כל מודעה בתורה, שוב ושוב. מודעה עם תאריך חדש זוכה בדרך כלל ליותר חשיפה ממודעה ותיקה. לפני ההפעלה תראו בדיוק אילו מודעות ומתי.</p></div><button className="mk-btn pri big" title={lock} disabled={busy || !can} onClick={onEdit}>הפעלת הטייס האוטומטי</button></div></div>
  const next = p.rows.filter(r => r.job || r.day).sort(byDay), no = p.rows.filter(r => r.why), stop = rf.settings.stopped
  return <div className={`mp${stop ? '' : ' on'}`}>
    <div className="mp-h"><div><h3><span className={`ma-dot ${stop ? 'red' : 'green'}`}/>{stop ? 'הטייס האוטומטי עצור' : 'הטייס האוטומטי פועל'}</h3><p>כל מודעה מקבלת תור פעם ב-{p.every} ימים, עד {PER_DAY} ביום. {p.fresh ? `בכל תור המודעה עולה מחדש עם ${p.words === false ? '' : 'ניסוח חדש ו'}תמונה ראשית אחרת. המחיר תמיד מהמערכת.` : p.relist ? 'מודעה שהחידוש לא עוזר לה מוחלפת בחדשה.' : 'בלי למחוק מודעות.'}{p.cover && ' מודעה חלשה מקבלת תמונה ראשית אחרת.'}</p></div>
      <div className="mk-row"><button className="mk-btn" title={lock} disabled={busy || !can} onClick={onEdit}>שינוי</button><button className="mk-btn" title={lock} disabled={busy || !can} onClick={onOff}>כיבוי</button></div></div>
    {!!p.held && <div className="mk-note red" role="status">פייסבוק חסמה {p.held} מודעות שעלו לאחרונה. הטייס הפסיק להעלות מחדש, ובינתיים רק מחדש מודעות קיימות. בדקו את החסומות בפייסבוק.</div>}
    {!!next.length && <div className="mp-next">{next.slice(0, 3).map(r => <div key={r.pid + r.ref}>{prop(r.pid)?.image && <img src={img(prop(r.pid).image)} alt="" loading="lazy"/>}<span><b>{name(prop(r.pid))}</b>{r.job ? 'בתור עכשיו' : dayWord(r.day)}: {pilotWhat[r.kind]}</span></div>)}</div>}
    <div className="mp-n">{[[p.done, 'מודעות רועננו ב-7 ימים'], [sum('clicks'), 'לחיצות ב-7 ימים'], [sum('chats'), "שיחות חדשות בצ'אט, 7 ימים"]].map(([v, t]) => <div key={t}><b>{v ?? 'לא נמדד'}</b><span>{t}</span></div>)}</div>
    <div className="mk-row"><a className="mk-btn" style={{ textDecoration: 'none' }} href="https://www.facebook.com/marketplace/inbox/" target="_blank" rel="noopener noreferrer"><BIcon name="chat" size={16}/> לענות לפונים בפייסבוק</a>{next.length > 3 && <button className="ma-more" onClick={onPlan}>כל {next.length} התורים</button>}<span className="mk-mute" style={{ flex: '1 1 220px' }}>הפניות מגיעות לצ'אט של פייסבוק. הסוכן לא עונה לקונים.</span></div>
    {!!no.length && <details><summary>{no.length === 1 ? 'מודעה אחת לא מקבלת תור' : `${no.length} מודעות לא מקבלות תור`}</summary>{no.map(r => <p key={r.pid + r.ref}><b>{name(prop(r.pid))}</b>{r.title && <> · <bdi>{r.title}</bdi></>}: {r.why}</p>)}</details>}
  </div>
}

/** what the pilot will do, seen before it is turned on */
export function PilotForm({ rf, d, props, name, busy, err, onClose, onGo }) {
  const p = rf.pilot, all = d.properties.filter(x => x.onMarket), adsOf = id => d.listings.filter(l => l.pid === id && l.status === 'active' && l.kind !== 'personal')
  // first time: what has a running ad and a price; a property without an ad is a person's choice
  const [pids, setPids] = useState(p.on || p.at ? p.pids.filter(id => all.some(x => x.id === id)) : all.filter(x => adsOf(x.id).length && x.price).map(x => x.id))
  const [every, setEvery] = useState(p.every), [fresh, setFresh] = useState(!!p.fresh), [words, setWords] = useState(p.words !== false), [relist, setRelist] = useState(p.relist && !p.fresh), [sure, setSure] = useState(false), [cover, setCover] = useState(p.at ? !!p.cover : true)
  const rows = useMemo(() => pilotPlan({ pilot: { ...DEFAULT_PILOT, on: true, every, fresh, words, relist: fresh || relist, cover: cover && !fresh, pids, at: new Date().toISOString() }, properties: Object.values(props), listings: d.listings, jobs: rf.jobs.filter(j => !j.pilot || j.status !== 'waiting'), advice: Object.fromEntries((d.since || []).map(x => [x.ref, x.advice])) }), [pids, every, fresh, words, relist, cover, d, rf, props])
  const turns = rows.filter(r => r.day).sort(byDay), no = rows.filter(r => r.why), flip = id => setPids(pids.includes(id) ? pids.filter(x => x !== id) : [...pids, id])
  return <>
    <div className="ma-l">אילו נכסים?<div className="mp-list">{all.map(x => { const n = adsOf(x.id).length, held = d.listings.some(l => l.pid === x.id && l.status === 'pending'); return <label key={x.id}><input type="checkbox" checked={pids.includes(x.id)} onChange={() => flip(x.id)}/><span><b>{name(x)}</b><small>{n ? (n === 1 ? 'מודעה אחת' : `${n} מודעות`) : held ? 'המודעה מסומנת בהמתנה, אז הטייס לא נוגע בה' : x.price ? 'אין מודעה. הטייס יפרסם אחת' : 'אין מודעה, וחסר מחיר במערכת'}</small></span></label> })}</div></div>
    <div className="ma-l">כל כמה זמן כל מודעה?<div className="ma-when" role="group" aria-label="קצב">{EVERY.map(n => <button type="button" key={n} aria-pressed={every === n} onClick={() => setEvery(n)}><b>כל {n} ימים</b><span>{n === 5 ? 'הכי הרבה חשיפה' : n === 7 ? 'מומלץ' : n === 14 ? 'הכי רגוע' : 'באמצע'}</span></button>)}</div><span>לא מציעים קצב מהיר יותר: חזרה צפופה על אותה מודעה נחשבת ספאם בפייסבוק ומסכנת את החשבון.</span></div>
    <div className="ma-l">מה קורה בכל תור?<div className="ma-when" role="group" aria-label="סוג הרענון">
      <button type="button" aria-pressed={fresh} onClick={() => { setFresh(true); setSure(false) }}><b>העלאה מחדש</b><span>מודעה חדשה, עם תמונה ראשית אחרת</span></button>
      <button type="button" aria-pressed={!fresh} onClick={() => { setFresh(false); setSure(false) }}><b>חידוש בלבד</b><span>אותה מודעה, עם הלחיצות והשיחות שלה</span></button></div>
      <span>{fresh ? `ההעלאה נכנסת לתור יום לפני, כדי שתוכלו לשנות טקסט ותמונות. אם פייסבוק תחסום ${HELD_MAX} מודעות חדשות, הטייס יעבור לחידוש בלבד.` : 'הסוכן לוחץ על "Renew", כפתור החידוש של פייסבוק.'} המחיר תמיד מהמערכת, והטייס לא משנה אותו.</span></div>
    {fresh && <label className="mp-yes"><input type="checkbox" checked={words} onChange={e => setWords(e.target.checked)}/><span>ניסוח חדש בכל העלאה<small>אותן עובדות ואותו מחיר, בכותרת ובסדר אחרים. בלי הסימון עולה הטקסט השמור של הנכס.</small></span></label>}
    {!fresh && <label className="mp-yes"><input type="checkbox" checked={cover} onChange={e => setCover(e.target.checked)}/><span>להחליף תמונה ראשית במודעה חלשה<small>בתוך המודעה הקיימת: תמונה אחרת שכבר נמצאת בה עוברת למקום הראשון. הלחיצות והשיחות נשארות. לכל היותר פעם ב-{COVER_DAYS} יום לכל מודעה. אם יש פחות לחיצות, התמונה הקודמת חוזרת. מודעה שמצליחה לא משתנה.</small></span></label>}
    {!fresh && <label className="mp-yes"><input type="checkbox" checked={relist} onChange={e => { setRelist(e.target.checked); setSure(false) }}/><span>להחליף מודעה שהחידוש לא עוזר לה<small>מודעה בת {RELIST_DAYS} יום ויותר שחלשה מהשאר או שפייסבוק לא מציעה לחדש, או מודעה עם מחיר לא מעודכן: מוחקים את הישנה ומיד מעלים חדשה. מודעה שמצליחה יותר מהשאר לא מוחלפת.</small></span></label>}
    {(fresh || relist) && <label className="mp-yes mk-note red"><input type="checkbox" required checked={sure} onChange={e => setSure(e.target.checked)}/><span>אני מאשר/ת לטייס למחוק את המודעה הישנה בכל החלפה, בלי לשאול שוב, ורק אז להעלות את החדשה. הלחיצות והקישור של המודעה הישנה לא חוזרים.</span></label>}
    {!!pids.length && <div className="ma-l">מה יקרה{!!turns.length && `: ${turns.length === 1 ? 'תור אחד' : `${turns.length} תורים`} בסבב הראשון`}<div className="ma-list">{turns.map(r => <p key={r.pid + r.ref}><b>{dayWord(r.day)}</b>: {name(d.properties.find(x => x.id === r.pid))}, {pilotWhat[r.kind]}{r.title && <><br/><bdi className="mk-mute">{r.title}</bdi></>}</p>)}{no.map(r => <p key={`n${r.pid}${r.ref}`} className="mk-mute">בלי תור: {name(d.properties.find(x => x.id === r.pid))}. {r.why}</p>)}</div></div>}
    <p className="mk-mute">מחשב המשרד צריך להיות דולק ו-Chrome פתוח. פייסבוק קובעת אם לאשר כל חידוש, והטייס לא מבטיח כמות פניות. באזהרה ממנה הכול נעצר ואתם מקבלים הודעה.</p>
    {err && <div className="mk-note red" role="alert">{err}</div>}
    <div className="mk-row"><button type="button" className="mk-btn pri" disabled={busy || !pids.length || ((fresh || relist) && !sure)} onClick={() => onGo({ on: true, every, fresh, words, relist: fresh || relist, cover: cover && !fresh, pids, sure })}>{busy ? 'שומר…' : p.on ? 'שמירה' : 'הפעלת הטייס'}</button><button type="button" className="mk-btn" onClick={onClose}>חזרה</button></div>
  </>
}

const GUIDE = [
  ['טייס אוטומטי', 'מרענן את המודעות שבחרתם לפי תור, שוב ושוב, עד שמכבים אותו.', 'מוחק רק אם אישרתם'],
  ['העלאה מחדש', 'הישנה נמחקת, ומיד עולה מודעה חדשה עם תאריך של היום, ניסוח אחר ותמונה ראשית אחרת. המחיר מהמערכת.', 'מוחק את הישנה'],
  ['חידוש בלי מחיקה', 'לוחץ על "Renew" של פייסבוק. אותה מודעה, עם הלחיצות והשיחות שלה.', ''],
  ['תמונה ראשית אחרת', 'הטייס מעביר תמונה אחרת למקום הראשון במודעה חלשה, ומשווה לחיצות לפני ואחרי.', ''],
  ['תזמון', 'העלאה מחדש ביום ובשעה שתבחרו, פעם אחת.', 'מוחק את הישנה'],
  ['מודעה חדשה', 'כותבים מודעה לנכס שאין לו, רואים אותה לפני, והסוכן מפרסם.', ''],
  ['פרסום בקבוצות', 'משתף מודעה קיימת בקבוצות שסימנתם, עד 5 ביום.', ''],
  ['מחיקת המודעה', 'מוריד את המודעה מפייסבוק לתמיד. הנכס במערכת נשאר.', 'מוחק'],
  ['עדכון נתונים', 'מבקש מהסוכן לקרוא שוב את המודעות והלחיצות. לא משנה כלום בפייסבוק.', ''],
  ['עצירת הכול', 'שום פעולה לא מתבצעת, גם לא של הטייס, עד שלוחצים "להמשיך לעבוד".', ''],
]
export const Guide = () => <><p className="mk-mute">כל לחיצה נכנסת לתור. הסוכן מבצע אותה ב-Chrome של המשרד, עד 3 מודעות ביום, ובודק שהיא הצליחה. עד שהפעולה מתחילה אפשר לבטל.</p><div className="mp-g">{GUIDE.map(([t, x, del]) => <div key={t}><b>{t}</b><p>{x}</p>{del ? <span className="mk-tag red">{del}</span> : <span className="mk-tag">לא מוחק</span>}</div>)}</div></>
