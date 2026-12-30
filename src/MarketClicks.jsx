// "מרקטפלייס" → "נתונים" → "לחיצות" (2026-12-22 — the office: "sort out seeing the statistics and the clicks"). On top of the stats tab:
// how fresh the numbers are (the 14-day clicks come with every read of the list; the per-ad 7 / 14 / 30 days, saves and shares are read
// when the agent opens each ad, about once a week) with "לקרוא הכול עכשיו", four numbers, and every running real-estate ad as one ranked
// row: its photo, the clicks of Facebook's last 14 days as a bar, clicks a day since it went up, saves / shares when known. A click opens the ad.
import { useMemo, useState } from 'react'
import { BIcon } from './brandIcons.jsx'

const TZ = { timeZone: 'Asia/Jerusalem' }
const pic = (u, w, h) => (/wsrv|property-media\/market\//.test(u) ? u : `https://wsrv.nl/?url=${encodeURIComponent(u)}&w=${w}&h=${h}&fit=cover&output=webp`)
const at = iso => (iso ? new Date(iso).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', ...TZ }) : '')
const ago = iso => { if (!iso) return ''; const h = (Date.now() - Date.parse(iso)) / 3600e3; return h < 1 ? 'לפני פחות משעה' : h < 24 ? `לפני ${Math.round(h)} שעות` : `לפני ${Math.round(h / 24)} ימים` }
const one = n => (Number.isFinite(n) ? (Math.round(n * 10) / 10).toLocaleString('he-IL') : '')
const SORTS = [['clicks', 'הכי הרבה לחיצות'], ['perDay', 'הכי הרבה ליום'], ['weak', 'החלשות קודם'], ['new', 'עלו לאחרונה']]

export const CLICKS_CSS = `
.mc{display:flex;flex-direction:column;gap:14px}
.mc-fresh{display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:12px 14px;border-radius:14px;background:rgba(var(--brand-rgb),.06);font-size:13.5px;color:var(--au-text)}
.mc-fresh>div{flex:1;min-width:240px;display:flex;flex-direction:column;gap:3px}.mc-fresh small{color:var(--au-text2);font-size:12.5px}.mc-fresh.old{background:rgba(192,138,46,.1)}
.mc-k{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.mc-k>div{padding:14px 16px;border:1px solid var(--au-line2);border-radius:14px;background:var(--au-s1);display:flex;flex-direction:column;gap:2px;min-width:0}
.mc-k b{font-size:26px;font-weight:700;font-variant-numeric:tabular-nums;color:var(--au-text)}.mc-k span{font-size:13px;color:var(--au-text2)}.mc-k small{font-size:12px;color:var(--au-text3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mc-bar{display:flex;align-items:center;gap:10px}.mc-bar h4{margin:0;font-size:16px;flex:1}
.mc-list{display:flex;flex-direction:column;gap:6px}
.mc-row{display:grid;grid-template-columns:26px 72px minmax(0,1fr) minmax(140px,30%) 110px;gap:12px;align-items:center;width:100%;padding:8px 10px;border:1px solid var(--au-line);border-radius:12px;background:var(--au-s1);font:inherit;text-align:right;color:var(--au-text);cursor:pointer;transition:var(--tr-fast,border-color .15s,background .15s)}
@media(hover:hover) and (pointer:fine){.mc-row:hover{border-color:rgba(var(--brand-rgb),.45);background:rgba(var(--brand-rgb),.03)}}
.mc-n{font-size:13px;font-weight:700;color:var(--au-text3);text-align:center;font-variant-numeric:tabular-nums}
.mc-row img,.mc-row .ph{width:72px;height:54px;border-radius:8px;object-fit:cover;background:rgba(var(--ov),.06);display:block}
.mc-t{min-width:0;display:flex;flex-direction:column;gap:2px}.mc-t b{font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mc-t small{font-size:12.5px;color:var(--au-text2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mc-g{display:flex;flex-direction:column;gap:4px;min-width:0}.mc-track{display:block;height:10px;border-radius:99px;background:rgba(var(--ov),.07);overflow:hidden}.mc-fill{display:block;height:100%;border-radius:99px;background:var(--au-brand)}.mc-fill.weak{background:var(--au-amber,#C08A2E)}
.mc-g span{font-size:12px;color:var(--au-text2)}
.mc-v{display:flex;flex-direction:column;align-items:flex-start;gap:1px}.mc-v b{font-size:20px;font-weight:700;font-variant-numeric:tabular-nums}.mc-v span{font-size:12px;color:var(--au-text2)}
@media(max-width:760px){.mc-k{grid-template-columns:1fr 1fr}.mc-k b{font-size:22px}.mc-row{grid-template-columns:56px minmax(0,1fr) auto;gap:6px 10px}.mc-n{display:none}.mc-row img,.mc-row .ph{width:56px;height:42px}.mc-g{grid-column:1/-1;grid-row:2}.mc-v{grid-column:3;grid-row:1}.mc-v b{font-size:17px}}
`

/** d = the market answer; since = d.since (clicks since it went up); onOpen(listing) opens the ad */
export default function MarketClicks({ d, name, api, onOpen }) {
  const [sort, setSort] = useState('clicks'), [asked, setAsked] = useState(false), [err, setErr] = useState('')
  const prop = useMemo(() => Object.fromEntries(d.properties.map(p => [p.id, p])), [d])
  const sinceOf = useMemo(() => new Map((d.since || []).map(r => [r.ref, r])), [d])
  const rows = useMemo(() => d.listings.filter(l => l.kind !== 'personal' && l.status === 'active').map(l => {
    const ref = `${l.account}:${l.key}`, s = sinceOf.get(ref)?.s, p = prop[l.pid], p30 = l.periods?.[30]
    return { l, ref, p, name: p ? name(p) : 'לא משויכת', clicks: l.clicks ?? null, perDay: s?.perDay ?? null, days: s?.days ?? null, up: s?.day || l.listedAt || '', advice: sinceOf.get(ref)?.advice || '', saves: p30?.saves ?? null, shares: p30?.shares ?? null, statsAt: l.periods?.[14]?.at || null, img: p?.image || l.thumb || '' }
  }), [d, sinceOf, prop, name])
  const sorted = useMemo(() => {
    const v = x => x ?? -1
    if (sort === 'perDay') return [...rows].sort((a, b) => v(b.perDay) - v(a.perDay))
    if (sort === 'weak') return [...rows].sort((a, b) => v(a.clicks) - v(b.clicks))
    if (sort === 'new') return [...rows].sort((a, b) => String(b.up).localeCompare(String(a.up)))
    return [...rows].sort((a, b) => v(b.clicks) - v(a.clicks))
  }, [rows, sort])
  const max = Math.max(1, ...rows.map(r => r.clicks || 0)), total = rows.reduce((n, r) => n + (r.clicks || 0), 0)
  const listAt = d.listings.map(l => l.seenAt).filter(Boolean).sort().at(-1) || null
  const statsAt = rows.map(r => r.statsAt).filter(Boolean).sort()
  const oldStats = statsAt[0] || null, newStats = statsAt.at(-1) || null, stale = !oldStats || Date.now() - Date.parse(oldStats) > 7 * 864e5
  const best = [...rows].filter(r => r.perDay != null).sort((a, b) => b.perDay - a.perDay)[0]
  const insights = d.accounts?.find(a => a.insights)?.insights || null
  const ask = async () => { setErr(''); try { await api('market-action', { op: 'request' }); setAsked(true) } catch (e) { setErr(e.message) } }

  return <div role="region" className="mk-card mc" aria-label="לחיצות"><style>{CLICKS_CSS}</style>
    <div className={`mc-fresh${stale ? ' old' : ''}`}><BIcon name={stale ? 'alert' : 'info'} size={18}/>
      <div><span><b>לחיצות ב-14 הימים האחרונים:</b> נקראות עם רשימת המודעות{listAt ? `, עודכנו ${ago(listAt)} (${at(listAt)})` : ''}.</span>
        <small>פירוט 7 / 30 יום, שמירות ושיתופים נקרא כשהסוכן פותח כל מודעה, בערך פעם בשבוע{newStats ? `. הקריאה האחרונה ${ago(newStats)}` : '. עוד לא נקרא'}{oldStats && oldStats !== newStats ? `, הישנה ביותר ${ago(oldStats)}` : ''}.</small></div>
      <button type="button" className="mk-btn sm" disabled={asked || d.due === 'requested' || !d.agent?.paired} onClick={ask}><BIcon name="refresh" size={14}/> {asked || d.due === 'requested' ? 'ביקשנו, יתעדכן בביקור הבא' : 'לקרוא הכול עכשיו'}</button>
      {err && <small role="alert" style={{ color: 'var(--au-red-text)' }}>{err}</small>}
    </div>
    <div className="mc-k">
      <div><b>{total.toLocaleString('he-IL')}</b><span>לחיצות ב-14 יום</span><small>ב-{rows.length} מודעות רצות</small></div>
      <div><b>{rows.length ? one(total / rows.length) : '0'}</b><span>ממוצע למודעה</span><small>ב-14 יום</small></div>
      <div><b>{insights?.clicks != null ? insights.clicks.toLocaleString('he-IL') : 'לא זמין'}</b><span>כל החשבון ב-7 ימים</span><small>{insights ? `${insights.saves ?? 0} שמירות · ${insights.shares ?? 0} שיתופים` : 'מדף התובנות של פייסבוק'}</small></div>
      <div><b>{best ? one(best.perDay) : '—'}</b><span>הכי הרבה ליום</span><small title={best?.name}>{best ? best.name : 'אין עדיין מספיק נתונים'}</small></div>
    </div>
    <div className="mc-bar"><h4>כל מודעה רצה, לפי לחיצות</h4><select className="mk-in" value={sort} onChange={e => setSort(e.target.value)} aria-label="סדר">{SORTS.map(([k, he]) => <option key={k} value={k}>{he}</option>)}</select></div>
    {!rows.length && <p className="mk-mute">אין כרגע מודעות נדל"ן רצות.</p>}
    <div className="mc-list">{sorted.map((r, i) => <button type="button" key={r.ref} className="mc-row" onClick={() => onOpen(r.l)} aria-label={`${r.name}: ${r.clicks ?? 'לא ידוע'} לחיצות ב-14 יום`}>
      <span className="mc-n">{i + 1}</span>
      {r.img ? <img src={pic(r.img, 144, 108)} alt="" loading="lazy"/> : <span className="ph"/>}
      <span className="mc-t"><b>{r.name}</b><small dir="auto">{r.l.title}</small></span>
      <span className="mc-g"><span className="mc-track"><span className={`mc-fill${r.advice === 'weak' ? ' weak' : ''}`} style={{ width: `${r.clicks ? Math.max(3, (r.clicks / max) * 100) : 0}%` }}/></span>
        <span>{r.perDay != null ? `${one(r.perDay)} ליום מאז שעלתה` : 'עוד אין קצב ליום'}{r.days ? ` · ${r.days === 1 ? 'יום אחד' : `${r.days} ימים`} באוויר` : ''}{r.saves != null ? ` · ${r.saves} שמירות ב-30 יום` : ''}{r.advice === 'weak' ? ' · חלשה מהשאר' : r.advice === 'good' ? ' · טובה מהשאר' : ''}</span></span>
      <span className="mc-v"><b>{r.clicks ?? '—'}</b><span>לחיצות ב-14 יום</span></span>
    </button>)}</div>
  </div>
}
