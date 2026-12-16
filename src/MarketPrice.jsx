// "מרקטפלייס": the one price of a property (stage 12; rules lib/market-price.js, server setPrice in lib/market-refresh-server.js). What the system says and
// what every ad says are shown side by side; the price that is chosen goes to the system, to the site and to the ads that show another one.
import { useState } from 'react'
import { checkPrice, readPrice, priceAds } from '../lib/market-price.js'
import { isOpen } from '../lib/market-sync.js'

const money = n => (n ? `₪${Number(n).toLocaleString('he-IL')}` : 'אין מחיר')
const day = d => (d ? d.split('-').reverse().map(Number).slice(0, 2).join('.') : '')
export const PRICE_CSS = `
.mpx-in{display:flex;align-items:center;gap:8px}.mpx-in .mk-in{flex:1;min-width:0;font-size:20px;font-weight:700;min-height:48px}
.mpx-list{border:1px solid var(--au-line);border-radius:12px;overflow:hidden}.mpx-list>div{display:flex;gap:12px;align-items:baseline;padding:9px 12px;border-top:1px solid var(--au-line)}.mpx-list>div:first-child{border-top:0}.mpx-list span{flex:1;min-width:0;overflow-wrap:anywhere}.mpx-list b{white-space:nowrap;font-variant-numeric:tabular-nums}.mpx-list b.no{color:var(--au-amber,#8a6114)}`

export default function MarketPrice({ p, listings, busy, err, onGo, onClose }) {
  const ads = listings.filter(l => l.pid === String(p.id) && isOpen(l)), found = [...new Set([p.price, ...ads.map(l => l.price)].filter(n => n > 1))]
  const [v, setV] = useState(p.price ? Number(p.price).toLocaleString('en-US') : ''), [sure, setSure] = useState(false)
  const n = readPrice(v), chk = checkPrice(p, n, { sure: true }), big = !chk.error && !!checkPrice(p, n).sure, next = chk.price ? priceAds({ ...p, price: n }, ads) : []
  const set = t => { const d = String(t).replace(/\D/g, '').slice(0, 10); setV(d ? Number(d).toLocaleString('en-US') : ''); setSure(false) }
  const same = n === p.price
  return <div className="ma-det-price" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
    <label className="ma-l">המחיר הנכון<span className="mpx-in"><input className="mk-in" dir="ltr" style={{ textAlign: 'right' }} inputMode="numeric" autoComplete="off" required value={v} onChange={e => set(e.target.value)}/><b>₪</b></span></label>
    {found.length > 1 && <div className="ma-l">או בחירה מהמחירים שמופיעים היום<div className="ma-when" role="group" aria-label="מחירים קיימים">{found.map(x => <button type="button" key={x} aria-pressed={x === n} onClick={() => set(x)}><b>{money(x)}</b><span>{[x === p.price && 'במערכת', ads.some(l => l.price === x) && (ads.filter(l => l.price === x).length === 1 ? 'במודעה אחת' : `ב-${ads.filter(l => l.price === x).length} מודעות`)].filter(Boolean).join(' · ')}</span></button>)}</div></div>}
    <div className="ma-l">מה מופיע עכשיו<div className="mpx-list"><div><span>במערכת ובאתר</span><b className={chk.price && !same ? 'no' : ''}>{money(p.price)}</b></div>{ads.map(l => <div key={`${l.account}${l.key}`}><span className="mk-mute"><bdi>{l.title}</bdi> · {day(l.listedAt)}</span><b className={next.includes(l) ? 'no' : ''}>{l.price === 1 ? '₪1 (בחירה שלכם)' : money(l.price)}</b></div>)}</div></div>
    {!!chk.price && <p>{same && !next.length ? 'המחיר כבר זהה במערכת ובכל המודעות.' : <>{!same && <>המחיר במערכת ובאתר ישתנה מיד ל-<b>{money(n)}</b>. </>}{next.length ? <>{next.length === 1 ? 'מודעה אחת תתעדכן' : `${next.length} מודעות יתעדכנו`} בפייסבוק בכניסה הקרובה של הסוכן. הלחיצות והשיחות נשארות.</> : 'אין מודעות שצריך לעדכן.'}</>}</p>}
    {big && !same && <label className="ma-sure"><input type="checkbox" required checked={sure} onChange={e => setSure(e.target.checked)}/> השינוי גדול: מ-{money(p.price)} ל-{money(n)}. בדקתי, וזה המחיר הנכון</label>}
    {!!v && chk.error && <div className="mk-note red" role="alert">{chk.error}</div>}
    {err && <div className="mk-note red" role="alert">{err}</div>}
    <div className="mk-row"><button type="button" className="mk-btn pri" disabled={busy || !chk.price || (big && !sure) || (same && !next.length)} onClick={() => onGo({ pid: p.id, price: n, sure })}>{busy ? 'שומר…' : 'קביעת המחיר'}</button><button type="button" className="mk-btn" onClick={onClose}>חזרה</button></div>
  </div>
}
