// "מרקטפלייס" → "פריטים אישיים": the account's ads that aren't the office's real estate (furniture, a car, things for sale).
// They never enter the real-estate numbers. What the system can do for them is Facebook's own Renew ("הקפצה"), now or on a date, through the
// same queue and daily limit (lib/market-now.js personalProblem). Their text and photos are edited in Facebook itself, from the link here.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { BIcon } from './brandIcons.jsx'
import { adminUser } from './adminAuth.js'
import FilterBar, { useStoredFilter } from './MarketFilters.jsx'
import { filterItems } from '../lib/market-filter.js'
import { isOpen } from '../lib/market-sync.js'
import { JOB_STATUS, OPEN } from '../lib/market-refresh.js'
import { adUrl, problem } from '../lib/market-now.js'
import WhenPicker, { firstSlot } from './MarketWhen.jsx'
import { adRef } from '../lib/market-leads.js'

const TZ = { timeZone: 'Asia/Jerusalem' }
const dayKey = t => new Intl.DateTimeFormat('en-CA', TZ).format(new Date(t))
const day = d => (d ? d.split('-').reverse().map(Number).slice(0, 2).join('.') : '')
const money = n => (n ? `₪${Number(n).toLocaleString('he-IL')}` : 'בלי מחיר')
const ago = dk => { if (!dk) return ''; const n = Math.max(0, Math.round((Date.parse(dayKey(Date.now())) - Date.parse(dk)) / 864e5)); return n === 0 ? 'היום' : n === 1 ? 'אתמול' : `לפני ${n} ימים` }
function when(iso) {
  if (!iso) return ''
  const k = dayKey(iso), t = new Date(iso), h = t.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', ...TZ })
  const near = { [dayKey(Date.now())]: 'היום', [dayKey(Date.now() + 864e5)]: 'מחר', [dayKey(Date.now() - 864e5)]: 'אתמול' }[k]
  return `${near || t.toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', ...TZ })} ב-${h}`
}
const editUrl = l => (l.lid ? `https://www.facebook.com/marketplace/edit/?listing_id=${encodeURIComponent(l.lid)}` : '')
const stateOf = l => (l.status === 'active' ? 'live' : l.status === 'pending' ? 'pending' : isOpen(l) ? 'open' : 'closed')
const STATE = { live: { he: 'רצה', tone: 'green' }, pending: { he: 'בהמתנה', tone: 'amber' }, open: { he: 'פתוחה', tone: '' }, closed: { he: 'סגורה', tone: '' } }
const FIELDS = [
  { key: 'state', label: 'מצב', of: stateOf, labels: Object.fromEntries(Object.entries(STATE).map(([k, v]) => [k, v.he])), order: ['live', 'pending', 'open', 'closed'] },
  { key: 'queue', label: 'בתור', of: l => (l.job ? 'yes' : 'no'), labels: { yes: 'בתור להקפצה', no: 'לא בתור' }, order: ['yes', 'no'] },
]
const SORTS = [['new', 'עלו לאחרונה קודם'], ['old', 'הוותיקות קודם'], ['clicks', 'הכי הרבה לחיצות'], ['few', 'הכי מעט לחיצות'], ['price', 'המחיר הגבוה קודם']]
const BY = {
  new: (a, b) => String(b.listedAt || '').localeCompare(String(a.listedAt || '')), old: (a, b) => String(a.listedAt || '9').localeCompare(String(b.listedAt || '9')),
  clicks: (a, b) => (b.clicks ?? -1) - (a.clicks ?? -1), few: (a, b) => (a.clicks ?? 1e9) - (b.clicks ?? 1e9), price: (a, b) => (b.price ?? -1) - (a.price ?? -1),
}

const CSS = `
.mp{display:flex;flex-direction:column;gap:16px}.mp button{font-family:inherit}
.mp-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.mp-kpi{border:1px solid var(--au-line);border-radius:16px;background:var(--au-s1);padding:14px 16px}.mp-kpi b{display:block;font-size:28px;line-height:1.1;font-weight:700;font-variant-numeric:tabular-nums}.mp-kpi span{font-size:13px;color:var(--au-text2)}
.mp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:14px}
.mp-card{display:flex;flex-direction:column;gap:10px;border:1px solid var(--au-line);border-radius:18px;background:var(--au-s1);padding:14px 16px;min-width:0}.mp-sold[open]>summary svg{transform:rotate(180deg)}.mp-sold>summary{display:inline-flex;align-items:center;gap:7px;min-height:44px;cursor:pointer;font-size:14.5px;font-weight:600}.mp-sold .mp-grid{margin-top:8px}.mp-more summary{cursor:pointer;color:var(--au-brand-text);font-weight:600;min-height:28px}
.mp-head{display:grid;grid-template-columns:52px minmax(0,1fr);gap:12px;align-items:center}.mp-ic{width:52px;height:52px;border-radius:14px;background:rgba(var(--brand-rgb),.1);color:var(--au-brand-text);display:flex;align-items:center;justify-content:center}
.mp-head.ph{grid-template-columns:minmax(0,1fr)}.mp-photo{position:relative;display:block;width:calc(100% + 32px);max-width:none;box-sizing:border-box;margin:-14px -16px 0;aspect-ratio:4/3;border-radius:18px 18px 0 0;overflow:hidden;background:rgba(var(--ov),.06)}.mp-photo img{width:100%;height:100%;object-fit:cover;display:block}.mp-photo .mk-tag{position:absolute;top:10px;right:10px;background:var(--au-s1);box-shadow:0 1px 3px rgba(0,0,0,.18)}
.mp-nopic{font-size:12px;color:var(--au-text2);margin:2px 0 0}
.mp-head h3{margin:0;font-size:15.5px;line-height:1.35;overflow-wrap:anywhere}.mp-head p{margin:2px 0 0;font-size:13px;color:var(--au-text2)}
.mp-facts{display:grid;grid-template-columns:1fr 1fr;gap:8px}.mp-facts div{border-radius:10px;background:rgba(var(--ov),.04);padding:7px 10px;min-width:0}.mp-facts b{display:block;font-size:17px;font-variant-numeric:tabular-nums}.mp-facts span{font-size:12px;color:var(--au-text2)}
.mp-job{display:flex;gap:8px;flex-wrap:wrap;align-items:center;border-radius:10px;padding:8px 11px;background:rgba(var(--brand-rgb),.09);font-size:13px;line-height:1.5}.mp-job>span{flex:1 1 150px;min-width:0}.mp-job.green{background:rgba(47,138,95,.12)}.mp-job.red{background:rgba(180,69,63,.11)}.mp-job.amber{background:rgba(192,138,46,.13)}
.mp-btns{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:auto}.mp-btns .mk-btn{min-height:40px;padding:0 6px;font-size:13px;white-space:nowrap;text-decoration:none}.mp-btns .mk-btn svg{display:none!important}.mp-btns .full{grid-column:1/-1}
.mp-date{display:flex;gap:8px;flex-wrap:wrap}.mp-date .mw{flex:1 1 100%;min-width:0;padding:0;border:0;background:none}.mp-date .mw-cal{padding:6px;min-width:0;overflow:hidden}
.mp-home{border:0;background:none;color:var(--au-text2);font-size:12.5px;text-decoration:underline;text-underline-offset:3px;cursor:pointer;padding:0;align-self:flex-start;min-height:28px}
@media(max-width:760px){.mp-kpis{grid-template-columns:1fr 1fr}.mp-kpi b{font-size:24px}}
`

export default function MarketPersonal({ api, d, reload }) {
  const [rf, setRf] = useState(null), [busy, setBusy] = useState(''), [err, setErr] = useState(''), [said, setSaid] = useState(''), [date, setDate] = useState(null), [slot, setSlot] = useState(firstSlot)
  const [f, setF] = useStoredFilter('personal', FIELDS, ['sort'], { sort: 'new' })
  const load = useCallback(async () => { try { setRf(await api('market-refresh')) } catch (e) { setErr(e.message) } }, [api])
  useEffect(() => { load() }, [load])
  const role = adminUser()?.role, can = !role || role === 'admin' || role === 'manager'
  const jobs = useMemo(() => (rf?.jobs || []).filter(j => !j.sim), [rf])
  const items = useMemo(() => (d.listings || []).filter(l => l.kind === 'personal' && l.status !== 'gone').map(l => {
    const ref = adRef(l), mine = jobs.filter(j => j.ref === ref)
    const job = mine.find(j => OPEN.has(j.status)), last = mine.filter(j => j.endedAt && !OPEN.has(j.status) && j.status !== 'cancelled').sort((a, b) => b.endedAt.localeCompare(a.endedAt))[0]
    return { ...l, ref, job, last: last && Date.now() - Date.parse(last.endedAt) < 5 * 864e5 ? last : null }
  }), [d.listings, jobs])
  const text = l => `${l.title} ${l.city || ''}`
  const rows = filterItems(items, FIELDS, f, text).sort(BY[f.sort] || BY.new)
  const live = items.filter(l => l.status === 'active'), queued = items.filter(l => l.job)
  const why = l => (!can ? 'פתוח למנהלים בלבד' : rf?.settings?.stopped ? 'הכול עצור עכשיו' : problem('renew', null, l, { listings: d.listings, jobs }))
  const go = async (key, fn, ok) => { setBusy(key); setErr(''); setSaid(''); try { const r = await fn(); if (r?.refused?.length && !r?.made?.length) throw new Error(r.refused[0].why); setSaid(ok); setDate(null); await Promise.all([load(), reload()]) } catch (e) { setErr(e.message) } finally { setBusy('') } }
  const bump = (l, at = null) => go(`b:${l.ref}`, () => api('market-refresh-now', { kind: 'renew', items: [{ pid: '', ref: l.ref }], at }), at ? `ההקפצה של "${l.title.slice(0, 50)}" תוזמנה ל-${day(at.day)} ב-${at.hour}.` : `"${l.title.slice(0, 50)}" נכנסה לתור להקפצה. המחשב במשרד יקפיץ אותה בביקור הבא.`)
  const cancel = l => go(`c:${l.ref}`, () => api('market-refresh-action', { op: 'job', id: l.job.id, do: 'cancel' }), 'ההקפצה בוטלה.')
  const toBiz = l => { if (window.confirm(`להעביר את "${l.title}" למודעות הנדל"ן? אחר כך משייכים אותה לנכס.`)) go(`a:${l.ref}`, () => api('market-action', { op: 'assign', account: l.account, key: l.key, kind: 'unassigned' }), 'המודעה הועברה למודעות הנדל"ן, תחת "מודעות לא משויכות".') }
  const jobLine = l => {
    const j = l.job
    if (j) return j.status === 'running' ? <div className="mp-job amber" role="status"><BIcon name="refresh" size={15}/><span><b>מקפיץ עכשיו</b> בדפדפן במשרד.</span></div>
      : j.status === 'approval' ? <div className="mp-job amber" role="alert"><BIcon name="alert" size={15}/><span><b>צריך שתבדקו:</b> {j.note}</span></div>
      : <div className="mp-job"><BIcon name="clock" size={15}/><span><b>בתור להקפצה.</b> {Date.parse(j.due) > Date.now() + 6e4 ? `תוזמנה ל${/^\d/.test(when(j.due)) ? '-' : ''}${when(j.due)}.` : rf?.eta?.[j.id] ? `צפוי ${when(rf.eta[j.id])}.` : 'ממתין למחשב.'}</span>{can && <button className="mk-btn sm" disabled={!!busy} onClick={() => cancel(l)}>ביטול</button>}</div>
    if (l.last) { const s = JOB_STATUS[l.last.status] || { he: l.last.status, tone: '' }; return <div className={`mp-job ${s.tone}`}><BIcon name={s.tone === 'green' ? 'check' : 'info'} size={15}/><span><b>הקפצה: {s.he}</b> {when(l.last.endedAt)}{l.last.note && <details className="mp-more"><summary>מה קרה</summary>{l.last.note}</details>}</span></div> }
    return null
  }

  const card = l => { const st = STATE[stateOf(l)], w = why(l), open = date === l.ref; return <article key={l.ref} className={`mp-card${stateOf(l) === 'closed' ? ' closed' : ''}`} aria-label={l.title}>
      {l.thumb && <a className="mp-photo" href={adUrl(l)} target="_blank" rel="noopener noreferrer" aria-label={`פתיחת המודעה בפייסבוק: ${l.title}`}><img src={l.thumb} alt="" loading="lazy"/><span className={`mk-tag ${st.tone}`}>{st.he}</span></a>}
      <div className={`mp-head${l.thumb ? ' ph' : ''}`}>{!l.thumb && <span className="mp-ic"><BIcon name="tag" size={24}/></span>}<div><h3 dir="auto" style={{ textAlign: 'right' }}>{l.title}</h3><p>{money(l.price)}{!l.thumb && <> · <span className={`mk-tag ${st.tone}`}>{st.he}</span></>}</p>{!l.thumb && isOpen(l) && <p className="mp-nopic">התמונה תופיע אחרי הסנכרון הבא</p>}</div></div>
      <div className="mp-facts"><div><b>{ago(l.listedAt) || 'לא ידוע'}</b><span>עלתה{l.listedAt ? ` (${day(l.listedAt)})` : ''}</span></div><div><b>{l.clicks ?? 'עוד אין'}</b><span>לחיצות, 14 ימים</span></div></div>
      {jobLine(l)}
      {open && <div className="mp-date"><WhenPicker compact day={slot.day} hour={slot.hour} onChange={setSlot}/>
        <button type="button" className="mk-btn sm pri" disabled={!!busy} onClick={() => bump(l, slot)}>תזמון ההקפצה</button><button type="button" className="mk-btn sm" onClick={() => setDate(null)}>חזרה</button></div>}
      <div className="mp-btns">
        {l.status === 'active' && !l.job && <><button className="mk-btn pri" title={w} disabled={!!busy || !!w} onClick={() => bump(l)}><BIcon name="refresh" size={15}/> {busy === `b:${l.ref}` ? 'שולח…' : 'הקפצה עכשיו'}</button><button className="mk-btn" title={w} disabled={!!busy || !!w} onClick={() => { setSlot(firstSlot()); setDate(open ? null : l.ref) }}><BIcon name="calendar" size={15}/> הקפצה בתאריך</button></>}
        {editUrl(l) && isOpen(l) && <a className="mk-btn" href={editUrl(l)} target="_blank" rel="noopener noreferrer"><BIcon name="pencil" size={15}/> עריכה בפייסבוק</a>}
        <a className={`mk-btn${editUrl(l) && isOpen(l) ? '' : ' full'}`} href={adUrl(l)} target="_blank" rel="noopener noreferrer"><BIcon name="external" size={15}/> {l.lid ? 'פתיחה בפייסבוק' : 'חיפוש בפייסבוק'}</a>
      </div>
      {l.status === 'active' && !l.job && w && <p className="mk-mute">{w}</p>}
      {can && <button className="mp-home" disabled={!!busy} onClick={() => toBiz(l)}>זה בעצם נדל"ן של העסק</button>}
    </article> }

  if (!d.runs?.length) return <div className="mk-note">עוד לא בוצע סנכרון, ולכן אין כאן פריטים.</div>
  return <div className="mp"><style>{CSS}</style>
    <p className="mk-mute">מודעות בחשבון שהן לא נדל"ן: רהיטים, רכב, חפצים. הן לא נכנסות לנתוני הנדל"ן ולא לטייס האוטומטי. מכאן אפשר להקפיץ אותן (החידוש של פייסבוק), עכשיו או בתאריך, בתוך המגבלה היומית של {rf?.limits?.cap ?? 3} פעולות. את הטקסט והתמונות עורכים בפייסבוק עצמו, דרך "עריכה בפייסבוק".</p>
    <div className="mp-kpis">
      <div className="mp-kpi"><b>{live.length}</b><span>רצות עכשיו, מתוך {items.length}</span></div>
      <div className="mp-kpi"><b>{live.some(l => l.clicks != null) ? live.reduce((a, l) => a + (l.clicks || 0), 0) : 'עוד אין'}</b><span>לחיצות ב-14 הימים האחרונים</span></div>
      <div className="mp-kpi"><b>{queued.length}</b><span>בתור להקפצה</span></div>
      <div className="mp-kpi"><b>{rf ? `${rf.limits?.left ?? '?'}/${rf.limits?.cap ?? '?'}` : '…'}</b><span>פעולות שנשארו היום (משותף עם הנדל"ן)</span></div>
    </div>
    {err && <div className="mk-note red" role="alert">{err}</div>}
    <div aria-live="polite">{said && <div className="mp-job green"><BIcon name="check" size={15}/><span>{said}</span></div>}</div>
    <FilterBar items={items} fields={FIELDS} f={f} setF={setF} text={text} placeholder="חיפוש לפי שם הפריט" sorts={SORTS} shown={rows.length} total={items.length} noun="פריטים"/>
    {!items.length && <div className="mk-card"><p>אין כרגע פריטים אישיים בחשבון. מודעה שאינה נדל"ן מופיעה כאן אחרי הסנכרון הבא.</p></div>}
    <div className="mp-grid">{rows.filter(l => stateOf(l) !== 'closed').map(card)}</div>
    {rows.some(l => stateOf(l) === 'closed') && <details className="mp-sold" open={!rows.some(l => stateOf(l) !== 'closed')}><summary><BIcon name="chevronDown" size={16}/> כבר נמכרו או נסגרו ({rows.filter(l => stateOf(l) === 'closed').length})</summary><div className="mp-grid">{rows.filter(l => stateOf(l) === 'closed').map(card)}</div></details>}
    {!!items.length && !rows.length && <p className="mk-mute">אין פריטים שמתאימים לסינון.</p>}
    <p className="mk-mute">הלחיצות הן הצפיות בדף המודעה ב-14 הימים האחרונים, כפי שפייסבוק מציגה.</p>
  </div>
}
