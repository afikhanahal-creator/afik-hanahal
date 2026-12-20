// The office line's WhatsApp Business catalog (2026-12-07): every property on the site gets an item — the title, the price as
// chosen in the Marketing Center, the facts, the description, the main photo and the link to its page (lib/wa-catalog.js).
// A property that goes live after the catalog was switched on is added by itself; older ones wait for "הוספה לקטלוג".
// Two shapes: `propertyId` = one property (the Marketing Center's overview), none = all of them (the connections screen).
import { useCallback, useEffect, useState } from 'react'
import { FaWhatsapp } from 'react-icons/fa'
import { adminToken } from './adminAuth.js'
import { BIcon } from './brandIcons.jsx'
import WaBizPack from './WaBizPack.jsx'

const H = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` })
async function api(body) {
  const r = await fetch('/api/meta/wa-catalog', body ? { method: 'POST', headers: H(), body: JSON.stringify(body) } : { headers: H() })
  const d = await r.json().catch(() => ({}))
  if (!r.ok || d.error) throw new Error(d.error || `שגיאה ${r.status}`)
  return d
}
export const CATALOG_LINK = 'https://wa.me/c/972559811814'
const STATE = {
  in: ['בקטלוג', 'green'], stale: ['בקטלוג · יתעדכן', 'amber'], linked: ['בקטלוג (נוסף ידנית באפליקציה)', 'green'], pending: ['ייכנס לקטלוג בדקות הקרובות', 'brand'],
  offer: ['עוד לא בקטלוג', 'mute'], removed: ['הוסר מהקטלוג', 'mute'], error: ['לא נכנס', 'red'], off: ['לא מתאים לקטלוג', 'mute'],
}
const when = t => { try { return new Date(t).toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) } catch { return '' } }
const thumb = u => (u ? u.replace(/&w=1200&h=1200&fit=inside&output=jpg&q=82$/, '&w=160&h=120&fit=cover&output=webp') : '')

const CSS = `
.wcat{border:1px solid var(--au-line,rgba(46,40,32,.1));border-radius:14px;background:var(--au-card,var(--au-s1,#fff));overflow:hidden}
.wcat-h{display:flex;align-items:center;gap:12px;padding:14px 16px;border-bottom:1px solid var(--au-line,rgba(46,40,32,.08))}
.wcat-h b{font-size:15px;color:var(--au-text)}.wcat-sub{font-size:13px;color:var(--au-text2);line-height:1.55;margin-top:2px}
.wcat-ic{width:36px;height:36px;border-radius:10px;display:grid;place-items:center;background:rgba(37,211,102,.12);flex:none}
.wcat-b{padding:14px 16px;display:flex;flex-direction:column;gap:12px}
.wcat-row{display:flex;align-items:center;gap:12px;min-height:44px}
.wcat-img{width:64px;height:48px;border-radius:8px;object-fit:cover;background:rgba(var(--ov,46,40,32),.06);flex:none}
.wcat-t{flex:1;min-width:0}.wcat-t b{display:block;font-size:14px;color:var(--au-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.wcat-t span{font-size:12.5px;color:var(--au-text2)}
.wcat-pill{font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px;white-space:nowrap}
.wcat-pill.green{background:rgba(47,138,95,.12);color:var(--au-green-text,#2A7A52)}.wcat-pill.amber{background:rgba(192,138,46,.14);color:var(--au-amber-text,#8A5A12)}
.wcat-pill.red{background:rgba(180,69,63,.12);color:var(--au-red-text,#9E3A33)}.wcat-pill.mute{background:rgba(var(--ov,46,40,32),.06);color:var(--au-text2)}
.wcat-pill.brand{background:rgba(var(--brand-rgb,47,58,143),.1);color:var(--au-brand-text,#2A3383)}
.wcat-btns{display:flex;gap:8px;flex-wrap:wrap}
.wcat-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:38px;padding:0 14px;border-radius:10px;border:1px solid var(--au-line,rgba(46,40,32,.12));background:var(--au-card,#fff);color:var(--au-text);font:inherit;font-size:13.5px;font-weight:600;cursor:pointer;text-decoration:none}
.wcat-btn.pri{background:var(--au-brand,#2F3A8F);border-color:var(--au-brand,#2F3A8F);color:#fff}.wcat-btn:disabled{opacity:.55;cursor:default}
.wcat-msg{font-size:13px;line-height:1.55}.wcat-msg.bad{color:var(--au-red-text,#9E3A33)}.wcat-msg.ok{color:var(--au-green-text,#2A7A52)}
.wcat-link{background:none;border:0;padding:0;min-height:0;font:inherit;font-weight:700;color:var(--au-brand-text,#2A3383);text-decoration:underline;cursor:pointer}
.wcat-note{font-size:12.5px;color:var(--au-text3,var(--au-text2));line-height:1.6}
.wcat-list{display:flex;flex-direction:column;border:1px solid var(--au-line,rgba(46,40,32,.08));border-radius:12px;overflow:hidden}
.wcat-list .wcat-row{padding:6px 12px;border-bottom:1px solid var(--au-line,rgba(46,40,32,.06))}.wcat-list .wcat-row:last-child{border-bottom:0}
.wcat-sw{display:inline-flex;gap:2px;padding:3px;border-radius:10px;background:rgba(var(--ov,46,40,32),.06)}
.wcat-sw button{min-height:32px;padding:0 12px;border:0;border-radius:8px;background:transparent;color:var(--au-text2);font:inherit;font-size:13px;font-weight:600;cursor:pointer}
.wcat-sw button[aria-pressed=true]{background:var(--au-card,#fff);color:var(--au-text);box-shadow:0 1px 2px rgba(0,0,0,.08)}
.wcat-kpis{display:flex;gap:8px;flex-wrap:wrap}.wcat-kpis span{font-size:12.5px;font-weight:600;padding:5px 10px;border-radius:999px;background:rgba(var(--ov,46,40,32),.05);color:var(--au-text)}
@media (max-width:640px){.wcat-row{flex-wrap:wrap}.wcat-btns .wcat-btn{flex:1 1 auto}.wcat-t b{white-space:normal}}
`

export default function WaCatalogCard({ propertyId = '' }) {
  const [v, setV] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(''), [msg, setMsg] = useState(null), [pack, setPack] = useState(null)
  const load = useCallback(() => api().then(d => { setV({ rows: [], settings: { mode: 'auto' }, log: [], ...d }); setErr('') }).catch(e => setErr(e.message)), [])
  useEffect(() => { load() }, [load])
  const act = async (op, ids, label) => {
    setBusy(op + (ids?.[0] || '')); setMsg(null)
    try {
      const r = await api({ op, ids })
      if (r.view) setV({ rows: [], settings: { mode: 'auto' }, log: [], ...r.view })
      const bad = (r.ran || []).filter(x => !x.ok)
      if (r.skipped === 'busy') setMsg({ ok: false, t: 'הקטלוג מתעדכן ממש עכשיו ברקע. נסו שוב בעוד דקה.' })
      else setMsg(bad.length ? { ok: false, t: bad[0].error } : { ok: true, t: label })
    } catch (e) { setMsg({ ok: false, t: e.message }) } finally { setBusy('') }
  }
  const setMode = async mode => { setBusy('mode'); try { setV(await api({ op: 'settings', settings: { mode } })) } catch (e) { setMsg({ ok: false, t: e.message }) } finally { setBusy('') } }
  const head = (
    <div className="wcat-h">
      <span className="wcat-ic"><FaWhatsapp size={20} color="#25D366"/></span>
      <div style={{ flex: 1, minWidth: 0 }}><b>הקטלוג בוואטסאפ העסקי</b><div className="wcat-sub">כל נכס שעולה לאתר נכנס לקטלוג של הקו 055-981-1814: הכותרת, המחיר כפי שבחרתם, הפרטים, התמונה הראשית והקישור לעמוד הנכס.</div></div>
      <a className="wcat-btn" href={CATALOG_LINK} target="_blank" rel="noopener noreferrer"><BIcon name="external" size={14}/>הקטלוג</a>
    </div>
  )
  if (err) return <div className="wcat"><style>{CSS}</style>{head}<div className="wcat-b"><div className="wcat-msg bad">לא הצלחנו לקרוא את הקטלוג: {err}</div></div></div>
  if (!v) return <div className="wcat"><style>{CSS}</style>{head}<div className="wcat-b"><div className="wcat-note">בודקים את הקטלוג…</div></div></div>
  const Msg = msg && <div className={`wcat-msg ${msg.ok ? 'ok' : 'bad'}`} role="status">{msg.t}</div>

  if (propertyId) {
    const row = v.rows.find(r => r.id === String(propertyId))
    if (!row) return null
    const [label, tone] = STATE[row.status] || STATE.off
    const canAdd = ['offer', 'removed', 'error', 'pending'].includes(row.status)
    return (
      <div className="wcat"><style>{CSS}</style>{head}
        <div className="wcat-b">
          <div className="wcat-row">
            {row.image && <img className="wcat-img" src={thumb(row.image)} alt=""/>}
            <div className="wcat-t"><b>{row.title}</b><span>{row.status === 'off' ? row.why : row.price === false ? 'בלי מחיר ("מחיר בפנייה")' : row.price ? 'עם מחיר' : ''}{row.at ? ` · ${when(row.at)}` : ''}</span></div>
            <span className={`wcat-pill ${tone}`}>{label}</span>
          </div>
          {row.status === 'error' && <div className="wcat-msg bad">{row.error}</div>}
          {row.status === 'linked' && <div className="wcat-note">בקטלוג יש פריט שהוספתם ידנית באפליקציה{row.linkedTo ? <>: <b>"{row.linkedTo}"</b></> : ''}. המערכת לא משנה ולא מוחקת אותו. <button className="wcat-link" disabled={!!busy} onClick={() => { if (window.confirm('זה לא אותו נכס? המערכת תוסיף לקטלוג פריט נפרד לנכס הזה.')) act('add', [row.id], 'הנכס נוסף לקטלוג כפריט נפרד.') }}>זה לא אותו נכס, להוסיף בכל זאת</button></div>}
          {row.status === 'stale' && <div className="wcat-note">הפרטים באתר השתנו. הפריט בקטלוג יתעדכן לבד תוך כמה דקות, או עכשיו בלחיצה.</div>}
          <div className="wcat-btns">
            {canAdd && <button className="wcat-btn pri" disabled={!!busy} onClick={() => act('add', [row.id], 'הנכס נוסף לקטלוג בוואטסאפ.')}><BIcon name="plus" size={14}/>{busy ? 'מוסיפים…' : row.status === 'error' ? 'ניסיון חוזר' : 'הוספה לקטלוג עכשיו'}</button>}
            {row.status === 'stale' && <button className="wcat-btn pri" disabled={!!busy} onClick={() => act('add', [row.id], 'הפריט בקטלוג עודכן.')}><BIcon name="refresh" size={14}/>עדכון עכשיו</button>}
            <button className="wcat-btn" onClick={() => setPack({ id: row.id, title: row.title })}><BIcon name="copy" size={14}/>העתקה לחנות ופרסום כסטטוס</button>
            {(row.status === 'in' || row.status === 'stale') && <button className="wcat-btn" disabled={!!busy} onClick={() => { if (window.confirm('להסיר את הנכס מהקטלוג בוואטסאפ? הוא לא ייכנס שוב עד שתוסיפו אותו.')) act('remove', [row.id], 'הנכס הוסר מהקטלוג.') }}><BIcon name="trash" size={14}/>הסרה מהקטלוג</button>}
          </div>
          {Msg}
          <div className="wcat-note">בקטלוג נכנסת התמונה הראשית של הנכס (Green API מעלה תמונה אחת לכל פריט). את שאר התמונות מוסיפים בטלפון: "העתקה לחנות" שומר אותן ומעתיק כל שדה. נכס שנמכר, הושכר או הוסתר מהאתר יוצא מהקטלוג לבד.</div>
          {pack && <WaBizPack pid={pack.id} title={pack.title} onClose={() => { setPack(null); load() }}/>}
        </div>
      </div>
    )
  }

  const by = s => v.rows.filter(r => r.status === s)
  const inCat = by('in').length + by('stale').length + by('linked').length
  const offers = by('offer'), errors = by('error'), pending = by('pending')
  return (
    <div className="wcat"><style>{CSS}</style>{head}
      <div className="wcat-b">
        <div className="wcat-row" style={{ flexWrap: 'wrap' }}>
          <div className="wcat-kpis">
            <span>{inCat} בקטלוג</span>{pending.length > 0 && <span>{pending.length} בדרך</span>}{offers.length > 0 && <span>{offers.length} עוד לא בקטלוג</span>}{errors.length > 0 && <span style={{ color: 'var(--au-red-text,#9E3A33)' }}>{errors.length} לא נכנסו</span>}
          </div>
          <div style={{ flex: 1 }}/>
          <div className="wcat-sw" role="group" aria-label="נכסים חדשים">
            <button aria-pressed={v.settings.mode === 'auto'} disabled={busy === 'mode'} onClick={() => setMode('auto')}>נכס חדש נכנס לבד</button>
            <button aria-pressed={v.settings.mode === 'off'} disabled={busy === 'mode'} onClick={() => setMode('off')}>רק בלחיצה</button>
          </div>
        </div>
        {v.catalog?.error && <div className="wcat-msg bad">{v.catalog.error}</div>}
        {errors.length > 0 && <div className="wcat-msg bad">{errors[0].title}: {errors[0].error}</div>}
        {offers.length > 0 && <>
          <div className="wcat-row"><div className="wcat-t"><b>נכסים שכבר באתר ועוד לא בקטלוג</b><span>נכנסים רק באישור שלכם, כדי לא לשכפל פריטים שהוספתם ידנית באפליקציה.</span></div>
            <button className="wcat-btn pri" disabled={!!busy} onClick={() => act('add', offers.map(r => r.id), `נוספו ${offers.length} נכסים לקטלוג.`)}><BIcon name="plus" size={14}/>{busy === `add${offers[0].id}` ? 'מוסיפים…' : `הוספת כל ה-${offers.length}`}</button></div>
          <div className="wcat-list">
            {offers.map(r => (
              <div key={r.id} className="wcat-row">
                {r.image && <img className="wcat-img" src={thumb(r.image)} alt="" loading="lazy"/>}
                <div className="wcat-t"><b>{r.title}</b><span>{r.city}{r.price === false ? ' · בלי מחיר' : ''}</span></div>
                <button className="wcat-btn" onClick={() => setPack({ id: r.id, title: r.title })} aria-label={`העתקה לחנות: ${r.title}`}><BIcon name="copy" size={14}/></button>
                <button className="wcat-btn" disabled={!!busy} onClick={() => act('add', [r.id], `${r.title} נוסף לקטלוג.`)}>{busy === `add${r.id}` ? 'מוסיפים…' : 'הוספה'}</button>
              </div>
            ))}
          </div>
        </>}
        {Msg}
        {by('linked').length > 0 && <details className="wcat-note"><summary style={{ cursor: 'pointer', fontWeight: 600 }}>{by('linked').length} נכסים כבר בקטלוג כפריטים שהוספתם ידנית</summary>{by('linked').map(r => <div key={r.id}>{r.title}{r.linkedTo ? ` ← "${r.linkedTo}"` : ''}</div>)}</details>}
        {v.log?.length > 0 && <div className="wcat-note">אחרון: {v.log[0].op === 'create' ? 'נוסף' : v.log[0].op === 'update' ? 'עודכן' : 'הוסר'} "{v.log[0].name}" · {when(v.log[0].at)}{v.log[0].ok ? '' : ' (נכשל)'}</div>}
        {pack && <WaBizPack pid={pack.id} title={pack.title} onClose={() => { setPack(null); load() }}/>}
        <div className="wcat-note">המחיר בכל פריט הולך לפי הבחירה "עם מחיר / בלי מחיר" במרכז השיווק של הנכס. כשנכס עולה לאתר נשלחת למשרד הודעת טקסט קצרה, בלי תמונות.</div>
      </div>
    </div>
  )
}
