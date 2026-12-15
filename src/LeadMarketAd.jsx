// Lead card → "מקור במרקטפלייס": which Marketplace ad brought this lead, and how we know (lib/market-leads.js). The ad's tracking link
// fills it by itself; a person's choice wins; with neither it stays "לא משויך" — nothing is guessed. Saved on the lead as `marketAd`.
import { useEffect, useState } from 'react'
import { adminToken } from './adminAuth.js'
import { LISTING_STATUS } from '../lib/market-sync.js'
import { sourceOf, isQualified, LEAD_HOW } from '../lib/market-leads.js'

let cache = null   // { at, p } — one read for every card opened in five minutes
function readAds() {
  if (cache && Date.now() - cache.at < 300e3) return cache.p
  const p = fetch('/api/meta/market-ads', { headers: { Authorization: `Bearer ${adminToken()}` } }).then(async r => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || `שגיאה ${r.status}`); return d.ads || [] })
  cache = { at: Date.now(), p }
  p.catch(() => { cache = null })
  return p
}
const day = d => (d ? d.split('-').reverse().join('.') : '')

export default function LeadMarketAd({ lead, onSave }) {
  const [ads, setAds] = useState(null), [err, setErr] = useState('')
  useEffect(() => { let on = true; readAds().then(a => on && setAds(a), e => on && setErr(e.message)); return () => { on = false } }, [])
  const s = sourceOf({ ...lead, crm_data: undefined }, ads || []), auto = sourceOf({ ...lead, marketAd: null, crm_data: undefined }, ads || [])
  const ad = (ads || []).find(a => a.ref === s.ref), autoAd = (ads || []).find(a => a.ref === auto.ref)
  const label = a => [a.property || 'לא משויכת לנכס', a.title.slice(0, 60), day(a.listedAt), LISTING_STATUS[a.status]].filter(Boolean).join(' · ')
  const pick = v => onSave({ marketAd: v === '' ? null : v === 'none' ? { none: true, at: Date.now() } : { ref: v, title: (ads.find(a => a.ref === v)?.title || '').slice(0, 120), at: Date.now() } })
  const mark = lead.marketAd, hint = { fontSize: 12, color: 'var(--au-text3)', marginTop: 4, lineHeight: 1.5 }
  return (
    <div className="lc-grid2">
      <label style={{ display: 'block', minWidth: 0 }}><span className="lc-lbl" style={{ display: 'block', fontSize: 12, marginBottom: 5, color: 'var(--au-text2)' }}>מודעה במרקטפלייס</span>
        <select className="lc-in" disabled={!ads} value={mark?.none ? 'none' : mark?.ref || ''} onChange={e => pick(e.target.value)}>
          <option value="">{autoAd ? `אוטומטי: ${label(autoAd)}` : 'לא משויך'}</option>
          {mark?.ref && ads && !ad && <option value={mark.ref}>{mark.title || 'מודעה שכבר לא ברשימה'}</option>}
          {(ads || []).map(a => <option key={a.ref} value={a.ref}>{label(a)}</option>)}
          <option value="none">לא הגיע ממודעה במרקטפלייס</option>
        </select>
        <div style={hint} role={err ? 'alert' : undefined}>{err ? `רשימת המודעות לא נטענה: ${err}` : !ads ? 'טוען את המודעות…' : s.ref || s.how === 'none' ? LEAD_HOW[s.how] : s.market ? 'הגיע ממרקטפלייס, אבל לא ידוע מאיזו מודעה' : 'אין מקור ודאי. אם הליד אמר מאיזו מודעה הגיע, בוחרים אותה כאן.'}</div>
      </label>
      <label style={{ display: 'block', minWidth: 0 }}><span className="lc-lbl" style={{ display: 'block', fontSize: 12, marginBottom: 5, color: 'var(--au-text2)' }}>ליד איכותי</span>
        <select className="lc-in" value={lead.qualified === 'yes' || lead.qualified === 'no' ? lead.qualified : ''} onChange={e => onSave({ qualified: e.target.value })}>
          <option value="">{`לפי השלב: ${isQualified({ ...lead, qualified: '', crm_data: undefined }) ? 'כן' : 'עוד לא'}`}</option><option value="yes">כן</option><option value="no">לא</option>
        </select>
        <div style={hint}>לפי השלב: נקבעה פגישה, משא ומתן או סגירה.</div>
      </label>
    </div>
  )
}
