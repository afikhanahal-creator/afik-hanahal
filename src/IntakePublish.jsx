// ─── "נכסים שנקלטו" → review, approve, publish ───────────────────────────────
// The office (2026-12-06): "make it easy for the whole team to understand that they are approving and publishing the
// property on the site, and that every detail shown is approved by them and will be published".
//   • FlowSteps — where the property is: received → review → approved → on the site
//   • NextStep  — one card with the one next action, in words
//   • PublishReview — the window that opens before anything goes live: on one side the property exactly as the site will
//     show it (lib/intake-property.js `buildSiteProperty`, the same function the server publishes with), on the other a
//     checklist the person ticks section by section (title & price, location & areas, description, photos, contact),
//     the problems found (`publishChecks`), what is never published, and a final "I checked and approve" box. Only then
//     the publish button works. Every edit made there is saved as the office's overrides before publishing.
import { useEffect, useMemo, useState } from 'react'
import { Modal, T } from './automationsUI.jsx'
import { BIcon } from './brandIcons.jsx'
import { buildSiteProperty, publishChecks, canPublishNow, NEVER_PUBLISHED, pricePublish } from '../lib/intake-property.js'
import { pricePerSqm, sqmBasisText } from '../lib/price-sqm.js'

const fmtILS = n => (Number(n) > 0 ? `₪${Number(n).toLocaleString('he-IL')}` : '')
const digits = v => String(v ?? '').replace(/[^\d]/g, '')

export const IP_CSS = `
.ip-pp{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:800;border-radius:999px;padding:3px 10px;white-space:nowrap;border:1px solid}
.ip-pp.green{color:#2F8A5F;background:rgba(47,138,95,.1);border-color:rgba(47,138,95,.4)}
.ip-pp.red{color:#B4453F;background:rgba(180,69,63,.09);border-color:rgba(180,69,63,.4)}
.ip-pp.amber{color:#8A6114;background:rgba(192,138,46,.12);border-color:rgba(192,138,46,.45)}
.ip-pp.mute{color:var(--au-text3);background:rgba(var(--ov),.05);border-color:rgba(var(--ink),.14)}
html[data-admin-theme=dark] .ip-pp.amber{color:#E2B864}
.ip-ppbox{display:flex;gap:12px;align-items:flex-start;border-radius:12px;padding:12px 14px;border:2px solid;margin:2px 0 12px}
.ip-ppbox.green{border-color:rgba(47,138,95,.55);background:rgba(47,138,95,.07)}
.ip-ppbox.red{border-color:rgba(180,69,63,.55);background:rgba(180,69,63,.06)}
.ip-ppbox.amber{border-color:rgba(192,138,46,.6);background:rgba(192,138,46,.08)}
.ip-ppbox.mute{border-color:rgba(var(--ink),.16);background:rgba(var(--ov),.04)}
.ip-ppbox small{display:block;font-size:11px;font-weight:800;letter-spacing:.06em;color:var(--au-text3)}
.ip-ppbox b{display:block;font-size:15.5px;color:var(--au-text);margin-top:1px}
.ip-ppbox p{margin:3px 0 0;font-size:12.5px;color:var(--au-text2);line-height:1.5}
.ip-seg{display:inline-flex;border:1px solid rgba(var(--ink),.18);border-radius:10px;overflow:hidden;margin-top:8px}
.ip-seg button{border:0;background:transparent;color:var(--au-text2);font:inherit;font-size:13px;font-weight:700;padding:8px 14px;cursor:pointer;min-height:0}
.ip-seg button+button{border-inline-start:1px solid rgba(var(--ink),.18)}
.ip-seg button[aria-pressed="true"]{background:var(--au-brand);color:#fff}
.ip-flow{display:flex;align-items:stretch;gap:0;margin:16px 0 0;counter-reset:ip}
.ip-step{flex:1;min-width:0;display:flex;align-items:center;gap:8px;padding:10px 12px;position:relative;font-size:12.5px;color:var(--au-text3);border-top:3px solid rgba(var(--ink),.1)}
.ip-step b{font-weight:700;color:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ip-step i{flex:0 0 24px;height:24px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-style:normal;font-size:12px;font-weight:800;border:1.5px solid rgba(var(--ink),.22);color:var(--au-text3);background:var(--au-s1)}
.ip-step.done{color:var(--au-text2);border-top-color:#2F8A5F}
.ip-step.done i{background:#2F8A5F;border-color:#2F8A5F;color:#fff}
.ip-step.now{color:var(--au-text);border-top-color:var(--au-brand)}
.ip-step.now i{border-color:var(--au-brand);color:var(--au-brand-text);box-shadow:0 0 0 4px rgba(var(--brand-rgb),.14)}
.ip-next{margin-top:14px;border-radius:14px;padding:16px 18px;display:flex;gap:14px;align-items:center;flex-wrap:wrap;border:1px solid rgba(var(--brand-rgb),.28);background:rgba(var(--brand-rgb),.07)}
.ip-next.live{border-color:rgba(47,138,95,.4);background:rgba(47,138,95,.08)}
.ip-next.warn{border-color:rgba(192,138,46,.45);background:rgba(192,138,46,.08)}
.ip-next.off{border-color:rgba(var(--ink),.16);background:rgba(var(--ov),.03)}
.ip-next-ic{flex:0 0 44px;height:44px;border-radius:12px;display:flex;align-items:center;justify-content:center;background:var(--au-s1);border:1px solid rgba(var(--ink),.1);color:var(--au-brand-text)}
.ip-next.live .ip-next-ic{color:#2F8A5F}.ip-next.warn .ip-next-ic{color:#9A6B1E}
.ip-next-t{flex:1 1 260px;min-width:0}
.ip-next-t h3{margin:0;font-size:16px;font-weight:800;color:var(--au-text)}
.ip-next-t p{margin:4px 0 0;font-size:13px;line-height:1.55;color:var(--au-text2)}
.ip-next-a{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.ip-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:42px;padding:0 18px;border-radius:10px;font:inherit;font-size:14px;font-weight:700;cursor:pointer;border:1px solid transparent;text-decoration:none;white-space:nowrap;min-height:0}
.ip-btn:disabled{opacity:.45;cursor:not-allowed}
.ip-btn.pri{background:var(--au-brand);color:#fff}
.ip-btn.go{background:#2F8A5F;color:#fff}
.ip-btn.sec{background:var(--au-s1);border-color:rgba(var(--ink),.18);color:var(--au-text)}
.ip-btn.warn{background:transparent;border-color:rgba(192,138,46,.5);color:var(--au-amber-text)}
.ip-btn.sm{height:34px;padding:0 12px;font-size:12.5px}
.ip-rev{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.08fr);gap:20px;align-items:start}
.ip-col-h{font-size:12px;font-weight:800;letter-spacing:.06em;color:var(--au-text3);margin:0 0 10px;display:flex;align-items:center;gap:6px}
.ip-site{position:sticky;top:0;border-radius:16px;overflow:hidden;background:#0E0F17;color:#EDE9DF;border:1px solid rgba(var(--ink),.12);box-shadow:var(--au-card-shadow)}
.ip-site-img{aspect-ratio:4/3;background:#1A1C29;display:flex;align-items:center;justify-content:center;color:rgba(237,233,223,.5);font-size:13px;position:relative}
.ip-site-img img{width:100%;height:100%;object-fit:cover;display:block}
.ip-site-cnt{position:absolute;bottom:10px;inset-inline-start:10px;background:rgba(0,0,0,.6);color:#fff;font-size:11.5px;font-weight:700;border-radius:20px;padding:3px 10px}
.ip-site-b{padding:14px 16px 16px}
.ip-site-cat{font-size:11px;font-weight:700;letter-spacing:.08em;color:#9AA2E6}
.ip-site-title{font-size:17px;font-weight:800;margin:4px 0 4px;line-height:1.35}
.ip-site-loc{font-size:13px;color:rgba(237,233,223,.7)}
.ip-site-price{font-size:22px;font-weight:800;margin:10px 0 2px}
.ip-site-ppsqm{font-size:11.5px;color:rgba(237,233,223,.6)}
.ip-site-specs{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}
.ip-site-specs span{font-size:12px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1);border-radius:8px;padding:4px 9px}
.ip-site-desc{font-size:13px;line-height:1.65;color:rgba(237,233,223,.85);white-space:pre-line;max-height:150px;overflow:auto}
.ip-site-contact{margin-top:12px;padding-top:10px;border-top:1px solid rgba(255,255,255,.1);font-size:12.5px;color:rgba(237,233,223,.75)}
.ip-strip{display:flex;gap:6px;overflow-x:auto;padding:8px 0 2px}
.ip-strip img{width:64px;height:48px;object-fit:cover;border-radius:6px;flex:0 0 auto;border:1px solid rgba(var(--ink),.12)}
.ip-sec{border:1px solid rgba(var(--ink),.12);border-radius:14px;padding:12px 14px;margin-bottom:10px;background:var(--au-s1)}
.ip-sec.ok{border-color:rgba(47,138,95,.45);background:rgba(47,138,95,.05)}
.ip-sec-h{display:flex;align-items:center;gap:10px}
.ip-sec-h h4{margin:0;font-size:14px;font-weight:800;flex:1;color:var(--au-text)}
.ip-check{display:inline-flex;align-items:center;gap:8px;font-size:13px;font-weight:700;cursor:pointer;color:var(--au-text2);user-select:none;padding:6px 10px;border-radius:9px;border:1px solid rgba(var(--ink),.16);background:var(--au-s1);min-height:0}
.ip-check input,.ip-final input{-webkit-appearance:none!important;appearance:none!important;width:20px!important;height:20px!important;min-height:0!important;padding:0!important;margin:0;flex:0 0 auto;border-radius:6px!important;border:2px solid rgba(var(--ink),.45)!important;background:var(--au-bg)!important;cursor:pointer;display:inline-grid;place-content:center;font-size:0!important}
.ip-check input:checked,.ip-final input:checked{background:#2F8A5F!important;border-color:#2F8A5F!important}
.ip-check input:checked::after,.ip-final input:checked::after{content:"";width:10px;height:6px;border:solid #fff;border-width:0 0 2.5px 2.5px;transform:translateY(-1px) rotate(-45deg)}
.ip-check input:focus-visible,.ip-final input:focus-visible{outline:2px solid var(--au-brand);outline-offset:2px}
.ip-sec.ok .ip-check{border-color:rgba(47,138,95,.5);color:#2F8A5F}
.ip-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-top:10px}
.ip-f label{display:block;font-size:11.5px;font-weight:700;color:var(--au-text3);margin-bottom:4px}
.ip-f input,.ip-f textarea,.ip-f select{width:100%;box-sizing:border-box;padding:9px 11px;border-radius:9px;border:1px solid rgba(var(--ink),.18);background:var(--au-bg);color:var(--au-text);font:inherit;font-size:14px;min-height:0}
.ip-f textarea{resize:vertical;line-height:1.6}
.ip-f small{display:block;font-size:11.5px;color:var(--au-text3);margin-top:4px;line-height:1.45}
.ip-ro{font-size:13px;color:var(--au-text2);margin-top:8px;line-height:1.6}
.ip-ro b{color:var(--au-text)}
.ip-issue{display:flex;gap:8px;align-items:flex-start;font-size:13px;line-height:1.5;padding:8px 10px;border-radius:9px;margin-bottom:6px}
.ip-issue.stop{background:rgba(180,69,63,.1);color:var(--au-red-text);border:1px solid rgba(180,69,63,.35)}
.ip-issue.warn{background:rgba(192,138,46,.1);color:var(--au-amber-text);border:1px solid rgba(192,138,46,.35)}
.ip-never{font-size:12.5px;color:var(--au-text2);border:1px dashed rgba(var(--ink),.22);border-radius:12px;padding:10px 12px;margin:10px 0}
.ip-never ul{margin:6px 0 0;padding-inline-start:18px}
.ip-final{display:flex;gap:10px;align-items:flex-start;padding:14px;border-radius:14px;border:1.5px solid rgba(var(--brand-rgb),.45);background:rgba(var(--brand-rgb),.07);cursor:pointer;font-size:14px;line-height:1.55;color:var(--au-text);font-weight:600}
.ip-final input{margin-top:2px}
.ip-final.on{border-color:#2F8A5F;background:rgba(47,138,95,.08)}
.ip-foot{display:flex;align-items:center;gap:10px;flex-wrap:wrap;width:100%}
.ip-foot-c{font-size:12.5px;color:var(--au-text3);margin-inline-end:auto}
.ip-done{text-align:center;padding:30px 10px}
.ip-done-ic{width:64px;height:64px;border-radius:50%;background:rgba(47,138,95,.14);color:#2F8A5F;display:inline-flex;align-items:center;justify-content:center;margin-bottom:12px}
@media (max-width:900px){.ip-rev{grid-template-columns:minmax(0,1fr)}.ip-site{position:static}}
@media (max-width:640px){.ip-flow{flex-wrap:wrap}.ip-step{flex:1 1 50%}.ip-step b{font-size:12px}.ip-next-a{width:100%}.ip-next-a .ip-btn{flex:1 1 auto}.ip-foot{gap:8px}.ip-foot .ip-btn{flex:1 1 40%;height:40px;padding:0 10px;font-size:13px}.ip-foot .ip-btn.go{flex:1 1 100%;height:46px;font-size:14.5px;order:3}.ip-foot-c{flex:1 1 100%;font-size:12px}}
`

// ── where the property is ──
const STEPS = [
  { id: 'received', l: 'התקבל מהמוכר' },
  { id: 'review', l: 'בדיקת הפרטים' },
  { id: 'approved', l: 'אישור הצוות' },
  { id: 'live', l: 'באוויר באתר' },
]
const doneCount = s => ({ draft: 0, new: 1, review: 1, approved: 3, published: 4, inactive: 3, sold: 3 }[s] ?? 1)
export function FlowSteps({ status }) {
  const done = doneCount(status)
  return (
    <ol className="ip-flow" aria-label="שלבי הפרסום" style={{ listStyle: 'none', padding: 0 }}>
      {STEPS.map((s, i) => {
        const cls = i < done ? 'done' : i === done ? 'now' : ''
        return (
          <li key={s.id} className={`ip-step ${cls}`} aria-current={i === done ? 'step' : undefined}>
            <i aria-hidden>{i < done ? <BIcon name="check" size={13} sw={2.2}/> : i + 1}</i><b>{s.l}</b>
          </li>
        )
      })}
    </ol>
  )
}

// ── the one next action, in words ──
export function NextStep({ detail, stale, busy, onReview, onUnpublish, onMarkReview }) {
  if (!detail || detail.backup || !detail.submitted_at) return null
  const s = detail.status
  const live = detail.published_property_id ? `/p/${detail.published_property_id}` : ''
  // edited in the property wizard after intake: updates happen there, never from here (the server refuses too)
  if (detail.site && detail.site.source && detail.site.source !== 'intake') {
    const soldOnSite = /נמכר|הושכר/.test(detail.site.status || '')
    return (
      <div className={`ip-next ${detail.site.published ? 'live' : 'off'}`}>
        <div className="ip-next-ic"><BIcon name="building" size={22}/></div>
        <div className="ip-next-t">
          <h3>{detail.site.published ? (soldOnSite ? `באתר, מסומן "${detail.site.status}"` : 'הנכס באוויר באתר') : 'הנכס לא מוצג באתר'}{' · מנוהל בעמוד הנכסים'}</h3>
          <p>אחרי הקליטה הנכס נערך באשף הנכסים (מחיר, תיאור או תמונות). כדי לא למחוק את השינויים האלה, מעדכנים אותו בעמוד הנכסים ולא מכאן.</p>
        </div>
        <div className="ip-next-a">
          <a className="ip-btn sec" href="/admin-panel/properties"><BIcon name="building" size={15}/>לעמוד הנכסים</a>
          {live && detail.site.published && <a className="ip-btn sec" href={live} target="_blank" rel="noreferrer"><BIcon name="external" size={14}/>צפייה באתר</a>}
        </div>
      </div>
    )
  }
  if (s === 'published') return (
    <div className={`ip-next ${stale ? 'warn' : 'live'}`}>
      <div className="ip-next-ic"><BIcon name={stale ? 'alert' : 'globe'} size={22}/></div>
      <div className="ip-next-t">
        <h3>{stale ? 'יש שינויים שעוד לא באתר' : 'הנכס באוויר באתר'}</h3>
        <p>{stale ? 'שיניתם פרטים, תמונות או מחיר. הם יופיעו באתר רק אחרי שתבדקו ותעדכנו.' : 'כל מה שאושר מופיע עכשיו בעמוד הנכסים. כל שינוי כאן יעלה לאתר רק אחרי אישור נוסף.'}</p>
      </div>
      <div className="ip-next-a">
        <button type="button" className={`ip-btn ${stale ? 'go' : 'sec'}`} onClick={onReview} disabled={!!busy}><BIcon name="globe" size={15}/>{stale ? 'בדיקה ועדכון באתר' : 'עדכון הנכס באתר'}</button>
        {live && <a className="ip-btn sec" href={live} target="_blank" rel="noreferrer"><BIcon name="external" size={14}/>צפייה באתר</a>}
        <button type="button" className="ip-btn warn sm" onClick={onUnpublish} disabled={!!busy}><BIcon name="eyeOff" size={14}/>{busy === 'unpublish' ? 'מסיר…' : 'הסרה מהאתר'}</button>
      </div>
    </div>
  )
  if (s === 'approved') return (
    <div className="ip-next">
      <div className="ip-next-ic"><BIcon name="checkCircle" size={22}/></div>
      <div className="ip-next-t"><h3>הנכס מאושר, ועוד לא באתר</h3><p>{detail.published_property_id ? 'הנכס הוסר מהאתר. אפשר לבדוק שוב ולהחזיר אותו.' : 'השלב האחרון: עוברים על התצוגה המקדימה ומפרסמים. הנכס יופיע באתר מיד.'}</p></div>
      <div className="ip-next-a"><button type="button" className="ip-btn go" onClick={onReview} disabled={!!busy}><BIcon name="globe" size={15}/>{detail.published_property_id ? 'בדיקה והחזרה לאתר' : 'בדיקה אחרונה ופרסום באתר'}</button></div>
    </div>
  )
  if (s === 'inactive' || s === 'sold') return (
    <div className="ip-next off">
      <div className="ip-next-ic"><BIcon name="eyeOff" size={22}/></div>
      <div className="ip-next-t"><h3>{s === 'sold' ? (detail.purpose === 'rental' ? 'הושכר. לא מוצג באתר' : 'נמכר. לא מוצג באתר') : 'לא פעיל. לא מוצג באתר'}</h3><p>הרשומה, התמונות וההיסטוריה נשמרים. אם הנכס חוזר לשיווק, בודקים שוב ומפרסמים.</p></div>
      <div className="ip-next-a"><button type="button" className="ip-btn sec" onClick={onReview} disabled={!!busy}><BIcon name="globe" size={15}/>בדיקה ופרסום מחדש</button></div>
    </div>
  )
  return (
    <div className="ip-next">
      <div className="ip-next-ic"><BIcon name="eye" size={22}/></div>
      <div className="ip-next-t">
        <h3>{s === 'review' ? 'הנכס בבדיקה' : 'נכס חדש מחכה לבדיקה'}</h3>
        <p>עוברים על הפרטים, התמונות והמחיר בתצוגה של האתר, מתקנים מה שצריך ומאשרים. <b>שום דבר לא עולה לאתר לפני האישור שלכם.</b></p>
      </div>
      <div className="ip-next-a">
        <button type="button" className="ip-btn pri" onClick={onReview} disabled={!!busy}><BIcon name="eye" size={15}/>בדיקה ואישור לפרסום</button>
        {s === 'new' && <button type="button" className="ip-btn sec sm" onClick={onMarkReview} disabled={!!busy}>סימון: בבדיקה</button>}
      </div>
    </div>
  )
}

// ── the property as the site will show it ──
function SitePreview({ prop, photos }) {
  const ppsqm = pricePerSqm(prop, { anyCategory: true }).value
  const specs = [
    prop.rooms && `${prop.rooms} חד׳`,
    prop.size && `${prop.size} מ״ר`,
    Number(prop.balconySqm) > 0 && `מרפסת ${prop.balconySqm} מ״ר`,
    Number(prop.gardenSqm) > 0 && `גינה ${prop.gardenSqm} מ״ר`,
    prop.floor !== '' && prop.floor != null && `קומה ${prop.floor}${prop.totalFloors ? ` מתוך ${prop.totalFloors}` : ''}`,
    prop.parkingCount && `${prop.parkingCount} חניות`,
    prop.entryDate && `כניסה: ${prop.entryDate}`,
  ].filter(Boolean)
  const CAT = { apartments: 'דירות למכירה', rentals: 'נכסים להשכרה', land: 'מגרשים וקרקעות', commercial: 'נכסים מסחריים', projects: 'פרויקטים' }
  return (
    <div>
      <div className="ip-col-h"><BIcon name="globe" size={13}/>כך הנכס ייראה באתר</div>
      <div className="ip-site">
        <div className="ip-site-img">{photos[0] ? <img src={photos[0]} alt=""/> : 'אין תמונה'}{photos.length > 0 && <span className="ip-site-cnt">{photos.length} תמונות</span>}</div>
        <div className="ip-site-b">
          <div className="ip-site-cat">{CAT[prop.category] || prop.category}</div>
          <div className="ip-site-title">{prop.title || 'בלי כותרת'}</div>
          <div className="ip-site-loc">{[prop.street || 'הכתובת המדויקת מוסתרת', prop.neighborhood, prop.location].filter(Boolean).join(', ')}</div>
          <div className="ip-site-price">{prop.price ? prop.priceDisplay : 'מחיר בפנייה'}</div>
          {ppsqm > 0 && <div className="ip-site-ppsqm">₪{ppsqm.toLocaleString('he-IL')} למ״ר · {sqmBasisText(prop)}</div>}
          {specs.length > 0 && <div className="ip-site-specs">{specs.map(x => <span key={x}>{x}</span>)}</div>}
          <div className="ip-site-desc">{prop.description || 'אין תיאור'}</div>
          <div className="ip-site-contact">איש קשר באתר: <b>{prop.contactName}</b> · <span dir="ltr">{prop.contactPhone}</span></div>
        </div>
      </div>
      {photos.length > 1 && <div className="ip-strip" aria-label="התמונות שיעלו לאתר">{photos.slice(0, 30).map((u, i) => <img key={i} src={u} alt="" loading="lazy"/>)}</div>}
    </div>
  )
}

const SECTIONS = ['head', 'place', 'desc', 'photos', 'contact']
// outside the window component, so its inputs keep the focus while typing
function Sec({ id, title, ok, onTick, children }) {
  return (
    <section className={`ip-sec${ok ? ' ok' : ''}`}>
      <div className="ip-sec-h"><h4>{title}</h4>
        <label className="ip-check"><input type="checkbox" checked={!!ok} onChange={() => onTick(id)}/>{ok ? 'נבדק' : 'בדקתי'}</label>
      </div>
      {children}
    </section>
  )
}

// The seller's "publish with the price or without it?" — a badge for lists, a box for cards (lib/intake-property.js pricePublish)
export function PriceBadge({ pp, rental }) {
  if (!pp) return null
  const words = { show: rental ? 'שכירות: לפרסם' : 'מחיר: לפרסם', hide: 'בלי מחיר', advise: 'מחיר: מבקש המלצה', '': 'מחיר: לא נשאל' }[pp.v]
  return <span className={`ip-pp ${pp.tone}`} title={pp.he}><BIcon name={pp.v === 'hide' ? 'eyeOff' : pp.v === 'show' ? 'eye' : 'question'} size={12}/>{words}</span>
}
export function PriceBox({ answers, overrides, rental, children }) {
  const pp = pricePublish(answers || {}, overrides || {})
  const title = { show: rental ? 'המוכר ביקש לפרסם עם דמי השכירות' : 'המוכר ביקש לפרסם עם המחיר', hide: rental ? 'המוכר ביקש לפרסם בלי דמי השכירות' : 'המוכר ביקש לפרסם בלי מחיר', advise: 'המוכר עוד לא החליט ומבקש המלצה שלנו', '': 'המוכר לא נשאל (טופס ישן)' }[pp.v]
  const now = pp.show ? `באתר וברשתות יופיע ${rental ? 'שכר הדירה' : 'המחיר'}` : 'באתר וברשתות יופיע "מחיר בפנייה"'
  return (
    <div className={`ip-ppbox ${pp.tone}`}>
      <BIcon name={pp.v === 'hide' ? 'eyeOff' : pp.v === 'show' ? 'eye' : 'question'} size={20}/>
      <div style={{ flex: 1, minWidth: 0 }}>
        <small>פרסום המחיר</small>
        <b>{title}</b>
        <p>{now}{pp.decided ? ' · לפי ההחלטה שלכם' : ''}{pp.v === '' ? ' · כדאי לשאול את המוכר' : ''}</p>
        {children}
      </div>
    </div>
  )
}

export function PublishReview({ open, onClose, detail, ov, onSubmit }) {
  const [draft, setDraft] = useState({})
  const [ok, setOk] = useState({})
  const [agree, setAgree] = useState(false)
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [done, setDone] = useState(null)
  const [wasLive, setWasLive] = useState(false)   // the property is refreshed after publishing: keep the words of the moment it opened
  useEffect(() => { if (open) { setDraft({ ...(ov || {}) }); setOk({}); setAgree(false); setBusy(''); setErr(''); setDone(null); setWasLive(detail?.status === 'published') } }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const photos = useMemo(() => (detail?.files || []).filter(f => f.kind === 'photos' && f.url).map(f => f.url), [detail])
  const a = detail?.answers || {}
  const prop = useMemo(() => detail ? buildSiteProperty({ ...detail, overrides: draft }, { images: photos, videos: [] }) : null, [detail, draft, photos])
  const checks = useMemo(() => (detail && prop ? publishChecks({ ...detail, overrides: draft }, prop) : []), [detail, prop, draft])
  if (!detail || !prop) return null
  const set = (k, v) => setDraft(d => { const n = { ...d }; if (v === '' || v === undefined) delete n[k]; else n[k] = v; return n })
  const tick = k => setOk(o => ({ ...o, [k]: !o[k] }))
  const ticked = SECTIONS.filter(k => ok[k]).length
  const blocked = !canPublishNow(checks)
  const ready = ticked === SECTIONS.length && agree && !blocked
  const isLive = open && done ? wasLive : detail.status === 'published'
  const sellerShowAddr = !!a.c_privacy?.showAddress, sellerShowPhone = !!a.c_privacy?.publishPhone
  const run = async publish => {
    setBusy(publish ? 'publish' : 'approve'); setErr('')
    try { const r = await onSubmit({ overrides: draft, publish }); setDone({ publish, propertyId: r?.propertyId || detail.published_property_id, images: r?.images }) }
    catch (e) { setErr(e.message || 'משהו השתבש') }
    finally { setBusy('') }
  }
  const footer = done ? (
    <div className="ip-foot"><span className="ip-foot-c"/>
      <button type="button" className="ip-btn sec" onClick={onClose}>סגירה</button>
    </div>
  ) : (
    <div className="ip-foot">
      <span className="ip-foot-c">{blocked ? 'יש פרט שחייב תיקון לפני פרסום' : `נבדקו ${ticked} מתוך ${SECTIONS.length} חלקים${agree ? ' · אושר' : ''}`}</span>
      <button type="button" className="ip-btn sec" onClick={onClose} disabled={!!busy}>ביטול</button>
      {!isLive && <button type="button" className="ip-btn sec" onClick={() => run(false)} disabled={!!busy || ticked < SECTIONS.length || !agree} title="שומר את הבדיקה והתיקונים, בלי להעלות לאתר">{busy === 'approve' ? 'שומר…' : 'אישור בלבד, לפרסם אחר כך'}</button>}
      <button type="button" className="ip-btn go" onClick={() => run(true)} disabled={!ready || !!busy}><BIcon name="globe" size={15}/>{busy === 'publish' ? (isLive ? 'מעדכן…' : 'מפרסם…') : isLive ? 'אישור ועדכון באתר' : 'אישור ופרסום באתר'}</button>
    </div>
  )
  return (
    <Modal open={open} onClose={busy ? () => {} : onClose} full dir="rtl" label="בדיקה ואישור לפרסום"
      title={<span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span>{isLive ? 'עדכון הנכס באתר' : 'בדיקה ואישור לפרסום באתר'}</span><span style={{ fontSize: 12.5, fontWeight: 500, color: T.text3 }}>תיק <span dir="ltr">{detail.ref}</span> · {detail.contact_name}</span></span>}
      footer={footer}>
      <style>{IP_CSS}</style>
      {done ? (
        <div className="ip-done" role="status">
          <div className="ip-done-ic"><BIcon name="check" size={30} sw={2.2}/></div>
          <h3 style={{ margin: '0 0 6px', fontSize: 20 }}>{done.publish ? (wasLive ? 'הנכס עודכן באתר' : 'הנכס פורסם באתר') : 'הנכס אושר'}</h3>
          <p style={{ margin: '0 0 16px', color: T.text2, fontSize: 14 }}>{done.publish ? `הפרטים שבדקתם מופיעים עכשיו בעמוד הנכסים${done.images ? ` עם ${done.images} תמונות` : ''}.` : 'הבדיקה נשמרה. אפשר לפרסם בכל רגע מכרטיס הנכס.'}</p>
          {done.publish && done.propertyId && <a className="ip-btn go" href={`/p/${done.propertyId}`} target="_blank" rel="noreferrer"><BIcon name="external" size={14}/>צפייה בנכס באתר</a>}
        </div>
      ) : (
        <>
          <p style={{ margin: '0 0 14px', fontSize: 14, lineHeight: 1.6, color: T.text2 }}>
            כל מה שמופיע בתצוגה ייצא <b style={{ color: T.text }}>לאתר הציבורי</b> של אפיק הנחל, וכל אחד יוכל לראות אותו. עברו על כל חלק, תקנו מה שצריך וסמנו "בדקתי". <b style={{ color: T.text }}>הפרסום נפתח רק אחרי שכל החלקים נבדקו ואישרתם בסוף.</b>
          </p>
          <div className="ip-rev">
            <SitePreview prop={prop} photos={photos}/>
            <div>
              <div className="ip-col-h"><BIcon name="checkCircle" size={13}/>מה צריך לבדוק</div>
              {checks.length > 0 && <div style={{ marginBottom: 10 }}>{checks.map(c => <div key={c.id} className={`ip-issue ${c.level}`}><BIcon name={c.level === 'stop' ? 'xCircle' : 'alert'} size={15}/><span>{c.he}</span></div>)}</div>}
              <Sec id="head" ok={ok.head} onTick={tick} title="1. כותרת ומחיר">
                <PriceBox answers={a} overrides={draft} rental={detail.purpose === 'rental'}>
                  <div className="ip-seg" role="group" aria-label="פרסום המחיר באתר וברשתות">
                    <button type="button" aria-pressed={(pricePublish(a, draft).decided || pricePublish(a, draft).v !== 'advise') && pricePublish(a, draft).show} onClick={() => set('showPrice', true)}>עם מחיר</button>
                    <button type="button" aria-pressed={(pricePublish(a, draft).decided || pricePublish(a, draft).v !== 'advise') && !pricePublish(a, draft).show} onClick={() => set('showPrice', false)}>בלי מחיר ("מחיר בפנייה")</button>
                  </div>
                </PriceBox>
                <div className="ip-grid">
                  <div className="ip-f" style={{ gridColumn: '1 / -1' }}><label htmlFor="ip-title">כותרת באתר</label><input id="ip-title" value={draft.title ?? ''} placeholder={buildSiteProperty({ ...detail, overrides: { ...draft, title: '' } }, { images: [], videos: [] }).title} onChange={e => set('title', e.target.value)}/><small>ריק = הכותרת שמוצגת למטה בתצוגה</small></div>
                  <div className="ip-f"><label htmlFor="ip-price">{detail.purpose === 'rental' ? 'שכירות חודשית (₪)' : 'מחיר באתר (₪)'}</label><input id="ip-price" inputMode="numeric" dir="ltr" style={{ textAlign: 'right' }} value={draft.price ?? ''} placeholder={digits(a.d_ask)} disabled={!pricePublish(a, draft).show} onChange={e => set('price', digits(e.target.value))}/><small>{pricePublish(a, draft).show ? <>המוכר ביקש {fmtILS(a.d_ask) || '—'}</> : <>לא יוצג. נשאר אצלנו: {fmtILS(a.d_ask) || '—'}</>}</small></div>
                  <div className="ip-f"><label>מחיר למ״ר באתר</label><div className="ip-ro" style={{ marginTop: 0 }}><b>{pricePerSqm(prop, { anyCategory: true }).value ? `₪${pricePerSqm(prop, { anyCategory: true }).value.toLocaleString('he-IL')}` : '—'}</b><br/><span style={{ fontSize: 12 }}>{sqmBasisText(prop)}</span></div></div>
                </div>
              </Sec>
              <Sec id="place" ok={ok.place} onTick={tick} title="2. מיקום ושטחים">
                <div className="ip-ro">עיר: <b>{prop.location || '—'}</b>{prop.neighborhood ? <> · שכונה: <b>{prop.neighborhood}</b></> : null} · כתובת: <b>{[a.p_address?.street, a.p_address?.number].filter(Boolean).join(' ').trim() || '—'}</b></div>
                <div className="ip-grid">
                  <div className="ip-f"><label htmlFor="ip-addr">כתובת מדויקת באתר</label><select id="ip-addr" value={draft.showAddress === undefined ? '' : draft.showAddress ? '1' : '0'} onChange={e => set('showAddress', e.target.value === '' ? undefined : e.target.value === '1')}><option value="">כמו שהמוכר ביקש ({sellerShowAddr ? 'להציג' : 'להסתיר'})</option><option value="1">להציג רחוב ומספר</option><option value="0">להסתיר, רק עיר</option></select></div>
                  <div className="ip-f"><label htmlFor="ip-size">שטח בנוי (מ״ר)</label><input id="ip-size" inputMode="decimal" value={draft.size ?? ''} placeholder={String(a.p_area?.built || '')} onChange={e => set('size', e.target.value.replace(/[^\d.]/g, ''))}/></div>
                  <div className="ip-f"><label htmlFor="ip-balc">מרפסת (מ״ר)</label><input id="ip-balc" inputMode="decimal" value={draft.balconySqm ?? ''} placeholder={String(a.p_area?.balcony || '0')} onChange={e => set('balconySqm', e.target.value.replace(/[^\d.]/g, ''))}/><small>מוצגת במודעה ונספרת בחצי במחיר למ״ר</small></div>
                  <div className="ip-f"><label htmlFor="ip-rooms">חדרים</label><input id="ip-rooms" value={draft.rooms ?? ''} placeholder={String(prop.rooms || '')} onChange={e => set('rooms', e.target.value)}/></div>
                </div>
              </Sec>
              <Sec id="desc" ok={ok.desc} onTick={tick} title="3. תיאור הנכס">
                <div className="ip-f" style={{ marginTop: 10 }}><label htmlFor="ip-desc">התיאור באתר</label><textarea id="ip-desc" rows={6} value={draft.description ?? prop.description ?? ''} onChange={e => set('description', e.target.value)}/><small>נבנה ממה שהמוכר כתב. כדאי לקרוא, לתקן ניסוח ולוודא שאין בו פרט פרטי.</small></div>
              </Sec>
              <Sec id="photos" ok={ok.photos} onTick={tick} title={`4. תמונות (${photos.length})`}>
                <div className="ip-ro">{photos.length ? `כל ${photos.length} התמונות שבתיק יעלו לאתר, לפי הסדר. תמונה שלא מתאימה מוחקים בלשונית "מדיה" לפני הפרסום.` : 'אין תמונות בתיק. הנכס יופיע בלי תמונה. מוסיפים בלשונית "מדיה".'}</div>
              </Sec>
              <Sec id="contact" ok={ok.contact} onTick={tick} title="5. איש הקשר באתר">
                <div className="ip-grid">
                  <div className="ip-f"><label htmlFor="ip-phone">מי מופיע כאיש קשר</label><select id="ip-phone" value={draft.showPhone === undefined ? '' : draft.showPhone ? '1' : '0'} onChange={e => set('showPhone', e.target.value === '' ? undefined : e.target.value === '1')}><option value="">כמו שהמוכר ביקש ({sellerShowPhone ? 'הטלפון שלו' : 'המשרד'})</option><option value="0">המשרד: אפיק הנחל</option><option value="1">הטלפון של המוכר</option></select></div>
                </div>
                <div className="ip-ro">יוצג באתר: <b>{prop.contactName}</b> · <span dir="ltr">{prop.contactPhone}</span></div>
              </Sec>
              <div className="ip-never"><b>לא יתפרסם באתר בשום מקרה:</b><ul>{NEVER_PUBLISHED.map(x => <li key={x.he}>{x.he}</li>)}</ul></div>
              <label className={`ip-final${agree ? ' on' : ''}`}>
                <input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)}/>
                <span>בדקתי את כל הפרטים שבתצוגה, והם נכונים. אני מאשר/ת {isLive ? 'לעדכן אותם' : 'לפרסם אותם'} באתר הציבורי של אפיק הנחל.</span>
              </label>
              {err && <div className="ip-issue stop" style={{ marginTop: 10 }}><BIcon name="xCircle" size={15}/><span>{err}</span></div>}
            </div>
          </div>
        </>
      )}
    </Modal>
  )
}
