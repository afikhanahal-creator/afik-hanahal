// "מרקטפלייס" → the properties board and one property's dashboard (stage 3; rules lib/market-board.js). Every number shows its source and
// when it was read; what nobody read says "לא זמין", a sum over some of the ads says how many, and a rate always shows both its numbers.
import { useState } from 'react'
import { LISTING_STATUS } from '../lib/market-sync.js'
import { PERIODS, SOURCE, sortBoard, adNumber, clicksLine } from '../lib/market-board.js'
import FilterBar, { useStoredFilter } from './MarketFilters.jsx'
import { filterItems, DEAL_LABELS } from '../lib/market-filter.js'

const YN = (yes, no) => ({ yes, no, na: 'לא זמין' })
const boardFields = prop => [
  { key: 'city', label: 'עיר', of: r => prop[r.pid]?.city || '' },
  { key: 'deal', label: 'עסקה', of: r => (prop[r.pid]?.rent ? 'rent' : 'sale'), labels: DEAL_LABELS, order: ['sale', 'rent'] },
  { key: 'ads', label: 'מודעות', of: r => (r.open ? 'yes' : 'no'), labels: YN('עם מודעה פתוחה', 'בלי מודעה פתוחה'), order: ['yes', 'no'] },
  { key: 'clicks', label: 'קליקים', of: r => (r.m.clicks?.v == null ? 'na' : r.m.clicks.v > 0 ? 'yes' : 'no'), labels: YN('היו קליקים', 'אפס קליקים'), order: ['yes', 'no', 'na'] },
  { key: 'leads', label: 'לידים', of: r => (r.m.leads?.v == null ? 'na' : r.m.leads.v > 0 ? 'yes' : 'no'), labels: YN('הביא לידים', 'בלי לידים'), order: ['yes', 'no', 'na'] },
]

const NA = 'לא זמין'
const at = iso => (!iso ? '' : iso.length === 10 ? iso.slice(5).split('-').reverse().map(Number).join('.') : new Date(iso).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' }))
const day = d => (d ? d.split('-').reverse().join('.') : '')
const COLS = [['open', 'מודעות פתוחות'], ['clicks', 'קליקים'], ['saves', 'שמירות'], ['shares', 'שיתופים'], ['chats', 'שיחות חדשות'], ['linkClicks', 'כניסות מהקישור'], ['leads', 'לידים'], ['qualified', 'איכותיים']]
/** why a number is missing, or what it covers */
function why(key, x) {
  if (key === 'chats') return x.v != null ? '' : x.total == null ? 'עוד לא נספרו שיחות' : `נאסף מ-${at(x.since)}, עוד אין קריאה מתחילת התקופה`
  if (x.v == null) return key === 'leads' || key === 'qualified' ? 'עוד אין קישור מעקב בשימוש או ליד שנבחרה לו מודעה' : x.of ? 'עוד לא נקרא מפייסבוק לתקופה הזו' : 'אין מודעה פתוחה'
  return [x.got < x.of && `${x.got} מתוך ${x.of} מודעות`, x.stale && 'לא עודכן ביומיים האחרונים'].filter(Boolean).join(', ')
}
const Num = ({ k, x }) => <span title={[SOURCE[k], x.at && at(x.at), why(k, x)].filter(Boolean).join(' · ')}>{x.v ?? <span className="mk-mute">{NA}</span>}{x.v != null && (x.got < x.of || x.stale) && <span className="mk-star" aria-label={why(k, x)}>*</span>}</span>

const CSS = `
.mb-seg{display:inline-flex;border:1px solid var(--au-line2);border-radius:10px;overflow:hidden}.mb-seg button{border:0;background:transparent;color:var(--au-text);font:inherit;font-size:13px;font-weight:600;padding:0 13px;min-height:36px;cursor:pointer}.mb-seg button[aria-pressed=true]{background:var(--au-brand);color:#fff}
.mb-th{border:0;background:none;font:inherit;color:inherit;font-weight:600;cursor:pointer;padding:0;text-align:right;min-height:28px}.mb-open{border:0;background:none;font:inherit;color:var(--au-text);font-weight:700;cursor:pointer;text-align:right;padding:0;min-height:32px;text-decoration:underline;text-underline-offset:3px;overflow-wrap:anywhere}
.mk-star{color:var(--au-amber-text,#8A5A12);font-weight:700;margin-inline-start:2px}.mb-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px}.mb-cell{border:1px solid var(--au-line);border-radius:12px;padding:11px 13px;min-width:0}.mb-cell b{display:block;font-size:22px;font-weight:700;font-variant-numeric:tabular-nums}.mb-cell b.na{font-size:15px;color:var(--au-text2);line-height:29px}.mb-cell small{display:block;font-size:12px;line-height:1.5;color:var(--au-text2)}.mb-cell small.w{color:var(--au-amber-text,#8A5A12)}
.mb-back{align-self:flex-start}.mb-line{width:100%;height:150px;display:block}.mb-line text{font-size:11px;fill:var(--au-text2)}
`
function Line({ points }) {
  const W = 640, H = 150, max = Math.max(...points.map(p => p.v), 1), x = i => W - 30 - (i / (points.length - 1)) * (W - 60), y = v => H - 28 - (v / max) * (H - 56)   // right to left, like the page
  return <svg className="mb-line" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={points.map(p => `${at(p.day)}: ${p.v}`).join(', ')}>
    <line x1="20" x2={W - 20} y1={H - 28} y2={H - 28} stroke="var(--au-line2)"/><polyline fill="none" stroke="var(--au-brand)" strokeWidth="2" points={points.map((p, i) => `${x(i)},${y(p.v)}`).join(' ')}/>
    {points.map((p, i) => { const show = i === 0 || i === points.length - 1 || points.length <= 8; return <g key={p.day}><circle cx={x(i)} cy={y(p.v)} r="3.5" fill="var(--au-brand)"><title>{`${at(p.day)}: ${p.v}`}</title></circle>{show && <><text x={x(i)} y={y(p.v) - 9} textAnchor="middle">{p.v}</text><text x={x(i)} y={H - 10} textAnchor="middle">{at(p.day)}</text></>}</g> })}</svg>
}
const LABEL = { clicks: 'קליקים על המודעות', saves: 'שמירות', shares: 'שיתופים', chats: 'שיחות חדשות', linkClicks: 'כניסות מקישור המעקב', leads: 'לידים', qualified: 'לידים איכותיים' }
const RATES = [['linkToLead', 'מכניסה בקישור לליד', 'לידים מהקישור', 'כניסות'], ['leadToGood', 'מליד לליד איכותי', 'איכותיים', 'לידים'], ['clickToSave', 'מקליק לשמירה', 'שמירות', 'קליקים']]

function Property({ r, p, name, ads, days, people, onBack }) {
  const line = clicksLine(ads.filter(l => ['active', 'pending'].includes(l.status))), changes = ads.flatMap(l => (l.changes || []).map(c => ({ ...c, ad: l.title }))).sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 12)
  const money = n => (n == null ? NA : `₪${Number(n).toLocaleString('he-IL')}`)
  return <>
    <button className="mk-btn mb-back" onClick={onBack}>חזרה לכל הנכסים</button>
    <div><h3 style={{ fontSize: 18 }}>{name}</h3><p className="mk-mute">{[money(p?.price || null), p?.status, `${r.open} מודעות פתוחות`, r.since && `הוותיקה מ-${day(r.since)}`].filter(Boolean).join(' · ')} · {days} הימים האחרונים</p></div>
    <div className="mb-grid">{Object.keys(LABEL).map(k => { const x = r.m[k], w = why(k, x); return <div className="mb-cell" key={k}><span className="mk-mute">{LABEL[k]}</span><b className={x.v == null ? 'na' : ''}>{x.v ?? NA}</b>{w && <small className={x.v == null ? '' : 'w'}>{w}</small>}{k === 'chats' && x.total != null && <small>{x.total} בסך הכול בתיבה</small>}<small>{SOURCE[k]}{x.at ? `, ${at(x.at)}` : ''}</small></div> })}</div>
    <div className="mb-grid">{RATES.map(([k, he, a, b]) => { const x = r.rates[k]; return <div className="mb-cell" key={k}><span className="mk-mute">{he}</span><b className={x ? '' : 'na'}>{x ? `${x.pct}%` : NA}</b><small>{x ? `${x.part} ${a} מתוך ${x.whole} ${b}${x.whole < 30 ? '. מעט נתונים, לא להסיק מזה' : ''}` : 'אין מספיק נתונים לחישוב'}</small></div> })}</div>
    <div><b>קליקים לאורך זמן</b><p className="mk-mute">כל נקודה היא מספר הקליקים ב-14 הימים שלפני אותו יום, כפי שפייסבוק הציגה.</p>{line.length >= 2 ? <Line points={line.slice(-60)}/> : <p className="mk-mute">הגרף יופיע אחרי שתי קריאות בימים שונים.</p>}</div>
    <div><b>המודעות של הנכס</b>{!ads.length ? <p className="mk-mute">אין מודעה משויכת לנכס.</p> : <div className="mk-wrap"><table className="mk-tbl" style={{ minWidth: 640 }}><thead><tr><th>מודעה</th><th>מצב</th><th>פורסמה</th><th>קליקים</th><th>שמירות</th><th>שיתופים</th></tr></thead><tbody>{ads.map(l => <tr key={l.key}><td><b dir="auto" style={{ display: 'block', textAlign: 'right' }}>{l.title}</b><span className="mk-mute">{money(l.price)}</span></td><td>{LISTING_STATUS[l.status]}</td><td className="mk-num">{day(l.listedAt) || NA}</td>{['clicks', 'saves', 'shares'].map(k => { const x = adNumber(l, k, days); return <td key={k} className="mk-num">{x ? x.v : <span className="mk-mute">{NA}</span>}{x && <div className="mk-mute">{at(x.at)}</div>}</td> })}</tr>)}</tbody></table></div>}</div>
    {!!people.length && <div><b>הלידים של הנכס ממרקטפלייס</b>{people.map(x => <p key={x.id}><a href={`/admin-panel/leads?lead=${encodeURIComponent(x.id)}`} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit' }}><bdi>{x.name || 'ליד בלי שם'}</bdi></a> <span className="mk-mute">{at(x.at)}{x.good ? ', איכותי' : ''}</span></p>)}</div>}
    {!!changes.length && <div><b>שינויים במודעות</b>{changes.map((c, i) => <p key={i} className="mk-mute">{at(c.at)} · <bdi>{c.ad.slice(0, 50)}</bdi> · {[c.price && `מחיר: ${money(c.price[0])} ל-${money(c.price[1])}`, c.status && `מצב: ${LISTING_STATUS[c.status[0]] || ''} ל${LISTING_STATUS[c.status[1]]}`, c.title && 'הכותרת שונתה'].filter(Boolean).join(', ')}</p>)}</div>}
  </>
}

export default function MarketBoard({ d, name }) {
  const [days, setDays] = useState(7), [sort, setSort] = useState(['clicks', -1]), [pid, setPid] = useState(''), [f, setF] = useStoredFilter('board', boardFields({}))
  const prop = Object.fromEntries(d.properties.map(p => [p.id, p])), all = d.board?.[days] || [], fields = boardFields(prop), rowText = r => `${name(prop[r.pid])} ${prop[r.pid]?.title || ''}`, rows = filterItems(all, fields, f, rowText), one = all.find(r => r.pid === pid)
  const adsOf = id => d.listings.filter(l => l.pid === id && l.status !== 'gone')
  const refs = id => new Set(d.listings.filter(l => l.pid === id).map(l => `${l.account}:${l.key}`))
  const seg = <div className="mb-seg" role="group" aria-label="תקופה">{PERIODS.map(n => <button key={n} aria-pressed={days === n} onClick={() => setDays(n)}>{n} ימים</button>)}</div>
  return <section className="mk-card"><style>{CSS}</style>
    <div className="mk-row"><h3>ביצועים לפי נכס</h3><span className="mk-sp"/>{seg}</div>
    {one ? <Property r={one} p={prop[pid]} name={name(prop[pid])} ads={adsOf(pid)} days={days} people={(d.leads?.people || []).filter(x => refs(pid).has(x.ref) || (!x.ref && x.pid === pid)).filter(x => Date.parse(x.at) >= Date.parse(d.at) - days * 864e5)} onBack={() => setPid('')}/> : <>
      <FilterBar items={all} fields={fields} f={f} setF={setF} text={rowText} placeholder="חיפוש נכס" shown={rows.length} total={all.length} noun="נכסים"/>
      <p className="mk-mute">לחיצה על נכס פותחת את כל הנתונים שלו. כוכבית: הנתון חלקי או לא עדכני, והסבר מופיע בריחוף ובדף הנכס.</p>
      <div className="mk-wrap"><table className="mk-tbl"><thead><tr><th>נכס</th>{COLS.map(([k, he]) => <th key={k} aria-sort={sort[0] === k ? (sort[1] < 0 ? 'descending' : 'ascending') : undefined}><button className="mb-th" onClick={() => setSort(sort[0] === k ? [k, -sort[1]] : [k, -1])}>{he}{sort[0] === k ? (sort[1] < 0 ? ' ↓' : ' ↑') : ''}</button></th>)}</tr></thead>
        <tbody>{sortBoard(rows, ...sort).map(r => <tr key={r.pid}><td><button className="mb-open" onClick={() => setPid(r.pid)}>{name(prop[r.pid])}</button></td><td className="mk-num">{r.open}</td>{COLS.slice(1).map(([k]) => <td key={k} className="mk-num"><Num k={k} x={r.m[k]}/></td>)}</tr>)}</tbody></table></div>
      {!rows.length && <p className="mk-mute">אין נכסים שמתאימים לסינון.</p>}
      <p className="mk-mute">קליקים, שמירות ושיתופים: סטטיסטיקת המודעה בפייסבוק, רק של מודעות פתוחות. פייסבוק לא מציגה חשיפות ולחיצות על יצירת קשר. מודעות שלא שויכו לנכס לא נכללות כאן.</p></>}
  </section>
}
