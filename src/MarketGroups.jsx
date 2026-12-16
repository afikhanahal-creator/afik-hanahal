// "מרקטפלייס" → an ad → "פרסום בקבוצות" (stage 9; rules lib/market-groups.js). A manager marks the Facebook groups this property may go to. The agent
// posts only in those, through Facebook's own window, a few at a time. The fitting groups come first, and nothing is marked without being saved here.
import { useMemo, useState } from 'react'
import { PASS, REST_DAYS, CHOOSE_MAX, suggest, nextPass, restsUntil, noBrokers } from '../lib/market-groups.js'

export const GROUPS_CSS = `
.mg-list{border:1px solid var(--au-line);border-radius:14px;max-height:min(340px,42dvh);overflow:auto;padding:0 12px}.mg-list label{display:flex;gap:12px;align-items:center;min-height:52px;padding:7px 2px;border-top:1px solid var(--au-line);cursor:pointer}.mg-list label:first-child{border-top:0}.mg-list label.no{opacity:.6;cursor:not-allowed}
.mk .mg-list input,.ma-dlg .mg-list input,.ma-dlg .mg-auto input{width:20px;height:20px;flex:none}.mg-list span{flex:1;min-width:0}.mg-list b{display:block;font-size:14.5px;font-weight:600;overflow-wrap:anywhere}.mg-list small{font-size:12.5px;color:var(--au-text2)}
.mg-auto{display:flex;gap:12px;align-items:center;min-height:44px;cursor:pointer;font-size:14.5px}.mg-auto small{display:block;font-size:12.5px;color:var(--au-text2)}
.mg-head{display:flex;gap:8px 14px;align-items:center;flex-wrap:wrap}.mg-head .mk-in{flex:1 1 200px}`

const size = n => (n >= 1000 ? `${(n / 1000).toLocaleString('he-IL', { maximumFractionDigits: 1 })} אלף חברים` : n ? `${n} חברים` : '')
const dm = t => new Date(t).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', timeZone: 'Asia/Jerusalem' })

/** what is chosen for a property, in one line */
export const groupsLine = (grant, n = grant?.groups?.length || 0) => {
  if (!n) return 'עוד לא נבחרו קבוצות'
  const last = Object.values(grant.posted || {}).sort().pop()
  return `${n === 1 ? 'קבוצה אחת אושרה' : `${n} קבוצות אושרו`}${last ? `, פורסם לאחרונה ב-${dm(last)}` : ''}${grant.auto ? '. גם אחרי העלאה מחדש' : ''}`
}

export default function MarketGroups({ p, grant, groups, left, low, waiting, busy, err, onSave, onClose }) {
  const fits = useMemo(() => suggest(groups.list, p), [groups.list, p]), saved = grant?.groups || []
  const [pick, setPick] = useState(() => saved.filter(id => groups.list.some(g => g.id === id))), [auto, setAuto] = useState(grant ? grant.auto : true), [every, setEvery] = useState(false), [q, setQ] = useState('')
  if (!groups.list.length) return <><div className="mk-note">רשימת הקבוצות של החשבון עוד לא נקראה מפייסבוק.</div><div><button type="button" className="mk-btn" onClick={onClose}>סגירה</button></div></>
  const ids = new Set([...saved, ...fits.map(g => g.id)]), words = q.trim().toLowerCase()
  const show = groups.list.filter(g => (words ? g.name.toLowerCase().includes(words) : every || ids.has(g.id))).sort((a, b) => Number(saved.includes(b.id)) - Number(saved.includes(a.id)) || (fits.indexOf(a) + 1 || 1e3) - (fits.indexOf(b) + 1 || 1e3))
  const why = g => (g.blocked ? `כללי הקבוצה: ${g.blocked}` : noBrokers(g.name) ? 'הקבוצה לא מיועדת למתווכים' : g.twin ? 'יש שתי קבוצות בשם הזה, ואי אפשר להבדיל ביניהן' : '')
  const flip = id => setPick(pick.includes(id) ? pick.filter(x => x !== id) : pick.length < CHOOSE_MAX ? [...pick, id] : pick)
  const now = nextPass(groups.list, { ...grant, groups: pick }), go = post => onSave({ groups: pick, auto, post })
  return <>
    <p className="mk-mute">הסוכן יפרסם את המודעה רק בקבוצות שתסמנו, דרך הכפתור של פייסבוק: עד {PASS} קבוצות בכל פעם, ופעם אחת ביום לכל החשבון. הנכס לא חוזר לאותה קבוצה במשך {REST_DAYS} יום.</p>
    <div className="mg-head"><b>{pick.length ? `נבחרו ${pick.length} מתוך עד ${CHOOSE_MAX}` : 'עוד לא נבחרו קבוצות'}</b>
      {!pick.length && fits.length > 0 && <button type="button" className="mk-btn sm" onClick={() => setPick(fits.filter(g => !why(g)).slice(0, PASS).map(g => g.id))}>לסמן את {Math.min(PASS, fits.length)} המתאימות ביותר</button>}
      {!!pick.length && <button type="button" className="mk-btn sm" onClick={() => setPick([])}>ניקוי</button>}
      <input className="mk-in" type="search" placeholder="חיפוש קבוצה" aria-label="חיפוש קבוצה" value={q} onChange={e => setQ(e.target.value)}/></div>
    <div className="mg-list" role="group" aria-label="קבוצות">{show.map(g => { const no = why(g), rest = restsUntil(grant, g.id), on = pick.includes(g.id); return <label key={g.id} className={no && !on ? 'no' : ''}><input type="checkbox" checked={on} disabled={(!!no || pick.length >= CHOOSE_MAX) && !on} onChange={() => flip(g.id)}/><span><b dir="auto" style={{ textAlign: 'right' }}>{g.name}</b><small>{[size(g.members), g.private ? 'קבוצה פרטית' : 'קבוצה ציבורית', no, rest > Date.now() && `הנכס פורסם כאן. אפשר שוב מ-${dm(rest)}`].filter(Boolean).join(' · ')}</small></span></label> })}
      {!show.length && <p style={{ padding: '14px 0' }}>{words ? 'אין קבוצה בשם הזה.' : 'לא מצאנו קבוצות שמתאימות לנכס. אפשר לבחור מכל הקבוצות.'}</p>}</div>
    {!words && <div><button type="button" className="ma-more" onClick={() => setEvery(!every)}>{every ? 'להציג רק את המתאימות לנכס' : `להציג את כל ${groups.list.length} הקבוצות של החשבון`}</button></div>}
    <label className="mg-auto"><input type="checkbox" checked={auto} onChange={e => setAuto(e.target.checked)}/><span><b>לפרסם בקבוצות גם אחרי כל העלאה מחדש</b><small>בכל פעם יוצאות הקבוצות הבאות בתור מאלה שסימנתם.</small></span></label>
    {low && <div className="mk-note">המודעה במחיר ‎₪1. הסוכן ידלג על קבוצות שדורשות מחיר אמיתי.</div>}
    <p className="mk-mute">הסוכן קורא את כללי הקבוצה לפני הפרסום הראשון, ומדלג אם אסור לפרסם בה. באזהרה מפייסבוק הכול נעצר.</p>
    {waiting && <div className="mk-note">פרסום בקבוצות של הנכס כבר מחכה בתור. שינוי שתשמרו כאן יחול עליו.</div>}
    {err && <div className="mk-note red" role="alert">{err}</div>}
    <div className="mk-row">{!waiting && <button type="button" className="mk-btn pri" disabled={busy || !now.length} onClick={() => go(true)}>{busy ? 'שומר…' : now.length ? `לפרסם ${left ? '' : 'מחר '}ב${now.length === 1 ? 'קבוצה אחת' : `-${now.length} קבוצות`}` : 'לפרסם'}</button>}
      <button type="button" className={`mk-btn${waiting ? ' pri' : ''}`} disabled={busy || (!pick.length && !saved.length)} onClick={() => go(false)}>{waiting ? 'שמירה' : 'רק לשמור את הבחירה'}</button><button type="button" className="mk-btn" onClick={onClose}>חזרה</button></div>
    {!!pick.length && !now.length && <p className="mk-mute">הנכס פורסם בכל הקבוצות שסימנתם ב-{REST_DAYS} הימים האחרונים. אפשר לסמן קבוצות נוספות.</p>}
  </>
}
