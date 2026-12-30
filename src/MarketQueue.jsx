// "מרקטפלייס" → "לוח זמנים" → "התור" (2026-12-22 — the office: "make it easy to see and understand which posts wait in the queue; a calendar
// where I change dates and drag; an orderly list with filters, editing and changing the photos"). One row per request that waits, by day: its
// photos in the order they go up, the title and text, when (and how long until), who asked, and the actions right in the row — the text and
// photos of an upload, another day and hour (the same `market-refresh-action { do: 'move' }` the calendar's drag uses), editing a live ad,
// cancel. Requests waiting for a decision come first; the autopilot's planned days come last, marked as not in the queue yet.
import { useMemo, useState } from 'react'
import { BIcon } from './brandIcons.jsx'
import FilterBar, { useStoredFilter } from './MarketFilters.jsx'
import { KIND, askWhy } from '../lib/market-now.js'
import { QUEUE_LABELS, SOURCE_LABELS, jobSource, normText } from '../lib/market-filter.js'
import { pilotWhat } from '../lib/market-pilot.js'
import { dayWord } from './MarketPilot.jsx'
import WhenPicker, { HOURS, firstSlot } from './MarketWhen.jsx'

const TZ = { timeZone: 'Asia/Jerusalem' }
const dayKey = t => new Intl.DateTimeFormat('en-CA', TZ).format(new Date(t))
const plus = (k, n) => dayKey(Date.parse(`${k}T12:00:00Z`) + n * 864e5)
const clock = iso => new Date(iso).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', ...TZ })
const hhmm = iso => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, ...TZ })
const ours = u => /wsrv|property-media\/market\//.test(u)
const pic = (u, w, h) => (ours(u) ? u : `https://wsrv.nl/?url=${encodeURIComponent(u)}&w=${w}&h=${h}&fit=cover&output=webp`)
const inHow = iso => { const m = Math.round((Date.parse(iso) - Date.now()) / 6e4); return !(m > 2) ? 'עכשיו' : m < 60 ? `בעוד ${m} דק׳` : m < 36 * 60 ? `בעוד ${Math.round(m / 60)} שעות` : `בעוד ${Math.round(m / 1440)} ימים` }
const dateLong = k => new Date(`${k}T12:00:00Z`).toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'numeric', timeZone: 'UTC' })

const STATUS = { running: { he: 'מתבצעת עכשיו', tone: 'amber' }, waiting: { he: 'ממתינה בתור', tone: 'brand' }, approval: { he: 'מחכה להחלטה שלכם', tone: 'amber' }, pilot: { he: 'מתוכנן, עוד לא בתור', tone: 'mute' } }
const WHEN = { now: 'עכשיו', today: 'היום', tomorrow: 'מחר', week: 'השבוע', later: 'בהמשך', wait: 'ממתין למחשב' }
const FIELDS = [
  { key: 'when', label: 'מתי', of: r => r.bucket, labels: WHEN, order: Object.keys(WHEN) },
  { key: 'kind', label: 'פעולה', of: r => r.kind, labels: { ...QUEUE_LABELS, ...KIND } },
  { key: 'status', label: 'מצב', of: r => r.status, labels: Object.fromEntries(Object.entries(STATUS).map(([k, v]) => [k, v.he])), order: Object.keys(STATUS) },
  { key: 'source', label: 'מי ביקש', of: r => r.source, labels: { ...SOURCE_LABELS, pilot: 'הטייס האוטומטי' } },
  { key: 'city', label: 'עיר', of: r => r.p?.city || (r.p ? '' : 'פריט אישי') },
]
const SORTS = [['order', 'לפי הסדר שבו יתבצעו'], ['asked', 'מה שהתבקש לאחרונה קודם'], ['name', 'לפי שם הנכס']]

export const QUEUE_CSS = `
.mq-next{display:grid;grid-template-columns:200px minmax(0,1fr) 170px;gap:18px;align-items:center;padding:16px;border-radius:18px;border:1.5px solid rgba(var(--brand-rgb),.45);background:linear-gradient(0deg,rgba(var(--brand-rgb),.05),rgba(var(--brand-rgb),.05)),var(--au-s1)}
.mq-nph{width:200px;height:150px;border:0;padding:0;border-radius:14px;overflow:hidden;cursor:pointer;background:rgba(var(--ov),.06);display:flex;align-items:center;justify-content:center;color:var(--au-text3)}.mq-nph img{width:100%;height:100%;object-fit:cover}
.mq-nb{min-width:0;display:flex;flex-direction:column;gap:6px}.mq-nb h4{margin:0;font-size:19px;font-weight:700}.mq-nb p{margin:0}
.mq-after{font-size:13px;color:var(--au-text2)}.mq-nw{display:flex;flex-direction:column;gap:3px;align-items:flex-start}.mq-nw b{font-size:30px;font-weight:700;font-variant-numeric:tabular-nums}.mq-nw span{font-size:14px;color:var(--au-text2)}.mq-nw small{font-size:12.5px;color:var(--au-text3);margin-bottom:6px}
@media(max-width:760px){.mq-next{grid-template-columns:110px minmax(0,1fr);gap:10px 12px;padding:12px}.mq-nph{width:110px;height:82px}.mq-nw{grid-column:1/-1;flex-direction:row;align-items:baseline;gap:8px;flex-wrap:wrap}.mq-nw b{font-size:22px}.mq-nb h4{font-size:16px}}
.mq{display:flex;flex-direction:column;gap:14px}
.mq-sum{display:flex;gap:8px;flex-wrap:wrap}.mq-sum button{display:flex;align-items:baseline;gap:8px;min-height:44px;padding:8px 14px;border-radius:14px;border:1px solid var(--au-line2);background:var(--au-s1);color:var(--au-text);font:inherit;cursor:pointer;transition:var(--tr-fast,background .15s,border-color .15s)}
.mq-sum button b{font-size:22px;font-weight:700;font-variant-numeric:tabular-nums}.mq-sum button span{font-size:13.5px;color:var(--au-text2)}.mq-sum button[aria-pressed=true]{border-color:var(--au-brand);background:rgba(var(--brand-rgb),.08)}
.mq-sum button.amber b{color:var(--au-amber-text)}
.mq-day{display:flex;flex-direction:column;gap:10px}.mq-dh{position:sticky;top:0;z-index:2;display:flex;align-items:baseline;gap:10px;padding:8px 2px;background:var(--au-bg);border-bottom:1px solid var(--au-line)}
.mq-dh h4{margin:0;font-size:16px;font-weight:700;color:var(--au-text)}.mq-dh small{color:var(--au-text2);font-size:13px}
.mq-row{display:grid;grid-template-columns:168px minmax(0,1fr) 150px;gap:16px;padding:14px;border:1px solid var(--au-line2);border-radius:16px;background:var(--au-s1);align-items:start}
.mq-row.run{border-color:rgba(192,138,46,.55);background:rgba(192,138,46,.05)}.mq-row.look{border-color:rgba(192,138,46,.55)}.mq-row.plan{background:transparent;border-style:dashed}
.mq-ph{position:relative;width:168px;height:126px;border-radius:12px;overflow:hidden;background:rgba(var(--ov),.06);border:0;padding:0;cursor:pointer;display:flex;align-items:center;justify-content:center;color:var(--au-text3)}
.mq-ph img{width:100%;height:100%;object-fit:cover;display:block}.mq-ph em{position:absolute;bottom:6px;inset-inline-start:6px;font-style:normal;font-size:11.5px;font-weight:600;background:rgba(0,0,0,.62);color:#fff;border-radius:999px;padding:2px 8px}
.mq-ph .pos{position:absolute;top:6px;inset-inline-start:6px;font-size:12px;font-weight:700;background:var(--au-brand);color:#fff;border-radius:999px;padding:2px 9px}
.mq-b{min-width:0;display:flex;flex-direction:column;gap:6px}.mq-tags{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.mq-tag{display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:600;border-radius:999px;padding:3px 9px;background:rgba(var(--ov),.06);color:var(--au-text2)}
.mq-tag.brand{background:rgba(var(--brand-rgb),.1);color:var(--au-brand-text)}.mq-tag.amber{background:rgba(192,138,46,.14);color:var(--au-amber-text)}
.mq-b h5{margin:0;font-size:15.5px;font-weight:700;color:var(--au-text)}.mq-tt{font-size:14px;font-weight:600;color:var(--au-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mq-tx{font-size:13.5px;color:var(--au-text2);line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;white-space:pre-line}
.mq-strip{display:flex;gap:5px;flex-wrap:wrap;align-items:center}.mq-strip img{width:46px;height:34px;object-fit:cover;border-radius:6px;border:1px solid var(--au-line)}.mq-strip small{font-size:12px;color:var(--au-text2)}
.mq-kind{display:flex;gap:2px 14px;flex-wrap:wrap;align-items:center;font-size:13.5px;color:var(--au-text2)}.mq-kind b{font-weight:600;color:var(--au-text)}.mq-w b.ask{font-size:16px;color:var(--au-amber-text)}
.mq-acts{display:flex;gap:6px;flex-wrap:wrap;margin-top:4px}
.mq-w{display:flex;flex-direction:column;gap:2px;text-align:start}.mq-w b{font-size:22px;font-weight:700;font-variant-numeric:tabular-nums;color:var(--au-text)}.mq-w span{font-size:13px;color:var(--au-text2)}.mq-w small{font-size:12px;color:var(--au-text3)}
.mq-move{grid-column:1/-1;display:flex;flex-direction:column;gap:10px}.mq-mv-acts{display:flex;gap:8px;flex-wrap:wrap}
.mq-move .quick button[aria-pressed=true]{border-color:var(--au-brand);background:rgba(var(--brand-rgb),.1);color:var(--au-brand-text)}
.mq-move label{display:flex;flex-direction:column;gap:4px;font-size:12.5px;font-weight:600;color:var(--au-text2)}.mq-move .quick{display:flex;gap:6px;flex-wrap:wrap}
.mq-move p{flex:1 1 100%;margin:0;font-size:12.5px;color:var(--au-text2)}.mq-move p.err{color:var(--au-red-text)}
.mq-empty{padding:28px 16px;text-align:center;color:var(--au-text2);border:1px dashed var(--au-line2);border-radius:16px}
@media(max-width:760px){.mq-row{grid-template-columns:96px minmax(0,1fr);gap:10px 12px;padding:12px}.mq-ph{width:96px;height:72px}.mq-w{grid-column:2;grid-row:1;align-self:center;gap:1px}.mq-w b{font-size:17px}
.mq-b{grid-column:1/-1;grid-row:2}.mq-acts .mk-btn{flex:1 1 auto;min-height:42px}.mq-tt{white-space:normal}.mq-move input,.mq-move select{font-size:16px}.mq-sum{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;padding:3px;margin:-3px}.mq-sum::-webkit-scrollbar{display:none}.mq-sum button{flex:none}.mq-sum button b{font-size:18px}}
`

/** every request that waits, the ones waiting for a person and the autopilot's plan, as rows with what the screen needs */
export function queueRows({ order, jobs, pilot, cards, d, name }) {
  const today = dayKey(Date.now()), P = id => d.properties.find(p => p.id === id)
  const cardOf = j => cards.find(k => [k.own, k.grp].some(y => y?.id === j.id)) || cards.find(k => k.p.id === j.pid && k.ref === j.ref) || cards.find(k => k.p.id === j.pid)
  const bucketOf = (at, running) => { if (running) return 'now'; if (!at) return 'wait'; const k = dayKey(at); return k <= today ? 'today' : k === plus(today, 1) ? 'tomorrow' : k <= plus(today, 6) ? 'week' : 'later' }
  const row = (j, x, status) => {
    const p = P(j.pid), c = cardOf(j), l = c?.l || d.listings.find(z => `${z.account}:${z.key}` === j.ref), upload = ['publish', 'repost'].includes(j.kind)
    const photos = upload && j.pack?.photos?.length ? j.pack.photos : p?.images?.length ? p.images : p?.image ? [p.image] : l?.thumb ? [l.thumb] : []
    const at = x?.running ? null : x?.at || null
    return { id: j.id, j, x, c, p, l, status, kind: j.kind, source: jobSource(j), upload, photos, own: upload && !!j.pack?.photos?.length,
      title: upload ? j.pack?.title || '' : j.pid ? l?.title || j.title || '' : '', text: upload ? j.pack?.text || '' : '', at, bucket: status === 'approval' ? 'now' : bucketOf(at, x?.running),
      name: name(p) || (j.pid ? 'נכס שהוסר' : l?.title || j.title || 'פריט אישי'), asked: j.createdAt || '', by: j.by || '' }
  }
  const out = order.map(x => row(x.job, x, x.running ? 'running' : 'waiting'))
  for (const j of jobs.filter(j => j.status === 'approval')) out.unshift(row(j, null, 'approval'))
  for (const r of pilot.filter(r => r.day && !r.job && !r.why)) {
    const p = P(r.pid), c = cards.find(k => k.p.id === r.pid && (!r.ref || k.ref === r.ref)) || cards.find(k => k.p.id === r.pid)
    out.push({ id: `pilot:${r.pid}:${r.ref || ''}`, j: null, x: null, c, p, l: c?.l, status: 'pilot', kind: r.kind, source: 'pilot', upload: false, photos: p?.images?.length ? p.images : p?.image ? [p.image] : [],
      title: r.title || c?.l?.title || '', text: '', at: null, day: r.day, bucket: r.day <= today ? 'today' : r.day === plus(today, 1) ? 'tomorrow' : r.day <= plus(today, 6) ? 'week' : 'later', name: name(p), asked: '' })
  }
  return out
}

function Move({ r, busy, onMove, onClose }) {
  const cur = r.j.due && Date.parse(r.j.due) > Date.now() ? { day: dayKey(r.j.due), hour: hhmm(r.j.due) } : firstSlot()
  const [at, setAt] = useState(HOURS.includes(cur.hour) ? cur : { ...cur, hour: firstSlot().hour }), [err, setErr] = useState(''), [go, setGo] = useState(false)
  const save = async () => { setGo(true); setErr(''); const x = await onMove(r.j, at); setGo(false); if (x?.error) setErr(x.error); else onClose() }
  return <div className="mq-move" role="group" aria-label={`מועד חדש: ${r.name}`}>
    <WhenPicker day={at.day} hour={at.hour} onChange={setAt} note="הבקשה לא תתבצע לפני המועד הזה. המכסה היומית והשעה בין פעולות עדיין קובעות, וזה קורה כשמחשב המשרד דולק."/>
    <div className="mq-mv-acts"><button type="button" className="mk-btn pri" disabled={busy || go} onClick={save}>{go ? 'שומר…' : 'שמירת המועד'}</button><button type="button" className="mk-btn" onClick={onClose}>ביטול</button></div>
    {err && <p className="err" role="alert">{err}</p>}
  </div>
}

export default function MarketQueue({ order, jobs, pilot, cards, d, name, can, busy, lock, onOpen, onEdit, onEditLive, liveWhy, onCancel, onDate, api, refresh }) {
  const [f, setF] = useStoredFilter('queue', FIELDS, ['sort'], { sort: 'order' })
  const [moving, setMoving] = useState(''), [said, setSaid] = useState('')
  const all = useMemo(() => queueRows({ order, jobs, pilot, cards, d, name }), [order, jobs, pilot, cards, d, name])
  const text = r => [r.name, r.title, r.text, r.p?.city, r.p?.street, QUEUE_LABELS[r.kind] || KIND[r.kind]].join(' ')
  const shown = useMemo(() => {
    const q = normText(f.q || ''), list = all.filter(r => FIELDS.every(fd => !f[fd.key]?.length || f[fd.key].includes(String(fd.of(r)))) && (!q || q.split(' ').every(w => normText(text(r)).includes(w))))
    if (f.sort === 'asked') return [...list].sort((a, b) => String(b.asked).localeCompare(String(a.asked)))
    if (f.sort === 'name') return [...list].sort((a, b) => a.name.localeCompare(b.name, 'he'))
    return list
  }, [all, f])
  const n = k => all.filter(r => r.bucket === k).length, look = all.filter(r => r.status === 'approval').length
  const pickBucket = k => setF({ ...f, when: f.when?.length === 1 && f.when[0] === k ? [] : [k] })
  const move = async (j, at) => { try { await api('market-refresh-action', { op: 'job', id: j.id, do: 'move', at }); await refresh(); setSaid(`המועד עודכן: ${dayWord(at.day)} ב-${at.hour}.`); return {} } catch (e) { return { error: e.message } } }

  // grouped by day in the order they will run; a person's decision first, the autopilot's days last
  const groups = useMemo(() => {
    if (f.sort && f.sort !== 'order') return [{ k: 'all', title: 'כל הבקשות', list: shown }]
    const m = new Map()
    for (const r of shown) { const k = r.status === 'approval' || r.x?.held ? 'look' : r.x?.running ? 'now' : r.at ? dayKey(r.at) : r.day ? r.day : 'wait'; if (!m.has(k)) m.set(k, []); m.get(k).push(r) }
    const rank = k => (k === 'look' ? 0 : k === 'now' ? 1 : k === 'wait' ? 3 : 2)
    return [...m].sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b)).map(([k, list]) => ({ k, list, title: k === 'look' ? 'מחכה להחלטה שלכם' : k === 'now' ? 'מתבצע עכשיו' : k === 'wait' ? 'ממתין למחשב במשרד' : /\d/.test(dayWord(k)) ? dayWord(k) : `${dayWord(k)} · ${dateLong(k)}` }))
  }, [shown, f.sort])

  const rowEl = r => {
    const wait = r.j?.status === 'waiting' && !r.x?.running, st = STATUS[r.status], live = r.c?.state === 'live'
    const editable = can && r.upload && onEdit && (wait || (r.status === 'approval' && r.j?.manual)), liveEdit = can && wait && !r.upload && live && r.kind !== 'edit' && onEditLive
    return <article key={r.id} id={`mq-${r.id}`} className={`mq-row${r.status === 'running' ? ' run' : r.status === 'approval' ? ' look' : r.status === 'pilot' ? ' plan' : ''}`} aria-label={`${QUEUE_LABELS[r.kind] || KIND[r.kind] || ''}: ${r.name}`}>
      <button type="button" className="mq-ph" onClick={() => (editable ? onEdit(r.j) : r.c && onOpen(r.c.id))} aria-label={editable ? `הטקסט והתמונות: ${r.name}` : `כל הפרטים: ${r.name}`}>
        {r.photos[0] ? <img src={pic(r.photos[0], 336, 252)} alt="" loading="lazy"/> : <BIcon name="image" size={24}/>}
        {r.x && !r.x.running && <span className="pos">#{r.x.pos}</span>}{r.photos.length > 1 && <em>{r.photos.length} תמונות</em>}</button>
      <div className="mq-b">
        <h5>{r.name}</h5>
        <span className="mq-kind"><b>{QUEUE_LABELS[r.kind] || KIND[r.kind] || pilotWhat[r.kind] || 'פעולה'}</b>{r.status === 'running' && <span className="mq-tag amber">{st.he}</span>}<span>{r.by ? `ביקש: ${r.by.length > 22 ? `${r.by.slice(0, 22)}…` : r.by}` : SOURCE_LABELS[r.source] || 'הטייס האוטומטי'}</span>{!r.p && !r.j?.pid && r.j && <span>פריט אישי</span>}{r.l?.price === 1 && <span>מוצגת ב-₪1</span>}</span>
        {r.title ? <span className="mq-tt" dir="auto" title={r.title}>{r.title}</span> : r.upload && r.status !== 'approval' && <span className="mq-tx">{(r.j.packTries || 0) < 3 ? 'הטקסט נכתב עכשיו בענן' : 'הסוכן יכתוב את הטקסט מפרטי הנכס'}</span>}
        {r.text && <span className="mq-tx" dir="auto">{r.text}</span>}
        {r.status === 'approval' && <span className="mq-tx">{askWhy(r.j)}</span>}
        {r.kind === 'renew' && <span className="mq-tx">חידוש של פייסבוק משאיר את הטקסט והתמונות כמו שהם.</span>}
        {r.photos.length > 1 && <span className="mq-strip" aria-label={r.own ? `${r.photos.length} תמונות יעלו בסדר הזה` : `${r.photos.length} תמונות לנכס`}>{r.photos.slice(1, 7).map((u, i) => <img key={u + i} src={pic(u, 92, 68)} alt="" loading="lazy"/>)}{r.photos.length > 7 && <small>+{r.photos.length - 7}</small>}{!r.own && r.upload && <small>הסדר הסופי ייקבע כשהטקסט ייכתב</small>}</span>}
        <div className="mq-acts">
          {editable && <button type="button" className="mk-btn sm pri" disabled={busy} onClick={() => onEdit(r.j)}><BIcon name="image" size={14}/> {r.status === 'approval' ? 'עריכה והחזרה לתור' : 'טקסט ותמונות'}</button>}
          {can && wait && <button type="button" className="mk-btn sm" aria-expanded={moving === r.id} disabled={busy} onClick={() => setMoving(moving === r.id ? '' : r.id)}><BIcon name="calendar" size={14}/> שינוי מועד</button>}
          {liveEdit && <button type="button" className="mk-btn sm" disabled={busy || !!liveWhy?.(r.c)} title={liveWhy?.(r.c) || ''} onClick={() => onEditLive(r.c)}><BIcon name="pencil" size={14}/> עריכת המודעה</button>}
          {r.status === 'pilot' && can && r.c && onDate && <button type="button" className="mk-btn sm" disabled={busy} title={lock} onClick={() => onDate(r.c)}><BIcon name="calendar" size={14}/> לקבוע יום אחר</button>}
          {r.c && <button type="button" className="mk-btn sm" onClick={() => onOpen(r.c.id)}>{r.status === 'approval' ? 'לבדיקה' : 'פתיחת המודעה'}</button>}
          {can && wait && <button type="button" className="mk-btn sm" disabled={busy} onClick={() => onCancel(r.j)}>ביטול</button>}
        </div>
      </div>
      <div className="mq-w">{r.status === 'running' ? <><b>עכשיו</b><span>בדפדפן במשרד</span></> : r.status === 'approval' ? <b className="ask">מחכה לכם</b> : r.x?.held ? <><b className="ask">מחכה לכם</b><span>תצא אחרי שתבדקו את המודעה הכפולה</span></> : r.at ? <><b>{clock(r.at)}</b><span>{dayWord(dayKey(r.at))}</span><small>{inHow(r.at)}</small></> : r.day ? <><b>{dayWord(r.day)}</b><span>הטייס יכניס לתור</span></> : <><b>ממתין</b><span>למחשב במשרד</span></>}
        </div>
      {moving === r.id && <Move r={r} busy={busy} onMove={move} onClose={() => setMoving('')}/>}
    </article>
  }

  const nexts = all.filter(r => r.x).sort((a, b) => Number(!!b.x.running) - Number(!!a.x.running) || a.x.pos - b.x.pos), nx = nexts[0]
  return <div className="mq"><style>{QUEUE_CSS}</style>
    {nx && <div role="region" className="mq-next" aria-label="הבא בתור">
      <button type="button" className="mq-nph" onClick={() => (nx.upload && can && onEdit && nx.j.status === 'waiting' ? onEdit(nx.j) : nx.c && onOpen(nx.c.id))}>{nx.photos[0] ? <img src={pic(nx.photos[0], 480, 360)} alt=""/> : <BIcon name="image" size={28}/>}</button>
      <div className="mq-nb">
        <h4>{nx.x.running ? 'מתבצע עכשיו' : 'הבא בתור'}: {nx.name}</h4>{nx.title && <p className="mq-tt" dir="auto">{nx.title}</p>}
        <div className="mq-tags"><span className="mq-tag brand">{QUEUE_LABELS[nx.kind] || KIND[nx.kind]}</span><span className="mq-tag">{SOURCE_LABELS[nx.source]}</span>{nx.photos.length > 1 && <span className="mq-tag">{nx.photos.length} תמונות</span>}</div>
        {nexts.length > 1 && <p className="mq-after"><b>אחריו:</b> {nexts.slice(1, 4).map(r => `${r.name}${r.at ? ` (${dayWord(dayKey(r.at))} ${clock(r.at)})` : ''}`).join(' · ')}{nexts.length > 4 ? ` ועוד ${nexts.length - 4}` : ''}</p>}</div>
      <div className="mq-nw">{nx.x.running ? <><b>עכשיו</b><span>בדפדפן במשרד</span></> : nx.at ? <><b>{clock(nx.at)}</b><span>{dayWord(dayKey(nx.at))}</span><small>{inHow(nx.at)}</small></> : <><b>ממתין</b><span>למחשב במשרד</span></>}
        {nx.j.status === 'waiting' && !nx.x.running && can && <button type="button" className="mk-btn sm" onClick={() => { setMoving(nx.id); setTimeout(() => document.getElementById(`mq-${nx.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60) }}><BIcon name="calendar" size={14}/> שינוי מועד</button>}</div>
    </div>}
    <div className="mq-sum" role="group" aria-label="סינון מהיר">
      <button type="button" aria-pressed={!f.when?.length && !f.status?.length} onClick={() => setF({ ...f, when: [], status: [] })}><b>{all.length}</b><span>הכול</span></button>
      <button type="button" aria-pressed={f.when?.length === 1 && f.when[0] === 'today'} onClick={() => pickBucket('today')}><b>{n('today') + n('now')}</b><span>היום</span></button>
      <button type="button" aria-pressed={f.when?.length === 1 && f.when[0] === 'tomorrow'} onClick={() => pickBucket('tomorrow')}><b>{n('tomorrow')}</b><span>מחר</span></button>
      <button type="button" aria-pressed={f.when?.length === 1 && f.when[0] === 'week'} onClick={() => pickBucket('week')}><b>{n('week')}</b><span>השבוע</span></button>
      {!!look && <button type="button" className="amber" aria-pressed={f.status?.length === 1 && f.status[0] === 'approval'} onClick={() => setF({ ...f, when: [], status: f.status?.[0] === 'approval' ? [] : ['approval'] })}><b>{look}</b><span>מחכות להחלטה שלכם</span></button>}
    </div>
    <FilterBar items={all} fields={FIELDS} f={f} setF={setF} text={text} placeholder="חיפוש לפי נכס, רחוב או כותרת" sorts={SORTS} shown={shown.length} total={all.length} noun="בקשות"/>
    <div aria-live="polite">{said && <div className="ma-job green"><BIcon name="check" size={16}/><span>{said}</span><button className="mk-btn sm" onClick={() => setSaid('')}>סגירה</button></div>}</div>
    {!all.length && <p className="mq-empty">אין שום דבר בתור. "תזמון" בכרטיס של מודעה, או "תזמון סדרה" למעלה, מכניסים לכאן.</p>}
    {!!all.length && !shown.length && <p className="mq-empty">אין בקשות שמתאימות לסינון. <button type="button" className="mk-btn sm" onClick={() => setF({ q: '', sort: f.sort })}>להציג הכול</button></p>}
    {groups.map(g => <div role="region" key={g.k} className="mq-day" aria-label={g.title}><div className="mq-dh"><h4>{g.title}</h4><small>{g.list.length === 1 ? 'פעולה אחת' : `${g.list.length} פעולות`}</small></div>{g.list.map(rowEl)}</div>)}
  </div>
}
