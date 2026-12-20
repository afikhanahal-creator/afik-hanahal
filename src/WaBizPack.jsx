// WhatsApp Business for one property (2026-12-20 — the office: "let me upload and publish ads to our WhatsApp Business page;
// make it easy to copy all the information into the WhatsApp shop").
// Two tabs: "חנות" — every field of the catalog item ready to copy (name, price, description, link, code), the photos ready to
// save to the phone (share sheet on a phone, a ZIP on a computer), the item's state and "add automatically" (Green puts one
// photo on an item, the app takes 10 — so the rest are added by hand); "סטטוס" — the property as a WhatsApp status (Green
// sendMediaStatus): the main photo with an editable caption, a test that publishes to nobody, a confirm before the real one.
// Rules: lib/wa-catalog.js (bizPack, statusCaption, statusProblem); server: lib/wa-catalog-server.js (packView, postStatus).
import { useEffect, useRef, useState } from 'react'
import { FaWhatsapp } from 'react-icons/fa'
import { adminToken } from './adminAuth.js'
import { BIcon } from './brandIcons.jsx'
import { downloadZip, downloadOne, safeName } from './lib/mediaDownload.js'

const H = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` })
async function call(url, body) {
  const r = await fetch(url, body ? { method: 'POST', headers: H(), body: JSON.stringify(body) } : { headers: H() })
  const d = await r.json().catch(() => ({}))
  if (!r.ok && !d.view) throw new Error(d.error || `שגיאה ${r.status}`)
  return { ...d, httpOk: r.ok }
}
async function copyText(t) { try { await navigator.clipboard.writeText(t); return true } catch { return false } }
const small = u => u.replace(/&w=1200&h=1200&fit=inside&output=jpg&q=82$/, '&w=360&h=360&fit=cover&output=webp')
const when = t => { try { return new Date(t).toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) } catch { return '' } }
const touch = () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches

const CSS = `
.wbp{direction:rtl;border:1px solid var(--au-line2);border-radius:18px;background:var(--au-pop);color:var(--au-text);padding:0;width:min(1080px,calc(100vw - 20px));max-height:calc(100dvh - 24px);margin:auto;overflow:hidden}
.wbp::backdrop{background:rgba(8,10,14,.6)}.wbp button{font-family:inherit}
.wbp-in{display:flex;flex-direction:column;height:min(800px,calc(100dvh - 26px))}
.wbp-head{display:flex;align-items:center;gap:12px;padding:14px 18px;border-bottom:1px solid var(--au-line)}
.wbp-head h3{margin:0;font-size:17px}.wbp-head p{margin:2px 0 0;font-size:12.5px;color:var(--au-text2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wbp-ic{width:38px;height:38px;border-radius:11px;display:grid;place-items:center;background:rgba(37,211,102,.12);flex:none}
.wbp-x{width:40px;height:40px;border:0;border-radius:50%;background:rgba(var(--ov),.07);color:var(--au-text);cursor:pointer;display:grid;place-items:center;flex:none}
.wbp-tabs{display:inline-flex;gap:2px;padding:3px;border-radius:11px;background:rgba(var(--ov),.06);flex:none}
.wbp-tabs button{min-height:34px;padding:0 14px;border:0;border-radius:9px;background:transparent;color:var(--au-text2);font-size:13.5px;font-weight:600;cursor:pointer}
.wbp-tabs button[aria-pressed=true]{background:var(--au-card,var(--au-s1));color:var(--au-text);box-shadow:0 1px 2px rgba(0,0,0,.08)}
.wbp-body{flex:1;min-height:0;overflow:auto;padding:16px 18px;display:grid;grid-template-columns:minmax(0,1.15fr) minmax(280px,.85fr);gap:18px;align-items:start}
.wbp-col{display:flex;flex-direction:column;gap:12px;min-width:0}
.wbp-card{border:1px solid var(--au-line);border-radius:14px;background:var(--au-s1);padding:14px}
.wbp-card h4{margin:0 0 8px;font-size:14.5px;display:flex;align-items:center;gap:8px}
.wbp-steps{margin:0;padding-inline-start:20px;font-size:13.5px;line-height:1.75;color:var(--au-text)}
.wbp-f{border:1px solid var(--au-line);border-radius:12px;background:var(--au-s1);padding:10px 12px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;align-items:start}
.wbp-f b{font-size:12.5px;color:var(--au-text2);font-weight:600}.wbp-f .v{grid-column:1;font-size:14px;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere;unicode-bidi:plaintext;max-height:150px;overflow:auto}
.wbp-f .v.mute{color:var(--au-text3,var(--au-text2))}.wbp-f small{grid-column:1;font-size:12px;color:var(--au-text2)}
.wbp-f .wbp-btn{grid-column:2;grid-row:1 / span 3;align-self:center}
.wbp-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:38px;padding:0 14px;border-radius:10px;border:1px solid var(--au-line2);background:var(--au-card,var(--au-s1));color:var(--au-text);font-size:13.5px;font-weight:600;cursor:pointer;text-decoration:none;white-space:nowrap}
.wbp-btn.pri{background:var(--au-brand);border-color:transparent;color:#fff}.wbp-btn.done{color:var(--au-green-text,#2A7A52);border-color:rgba(47,138,95,.4)}
.wbp-btn:disabled{opacity:.5;cursor:not-allowed}.wbp-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.wbp-prod{border:1px solid var(--au-line);border-radius:14px;overflow:hidden;background:var(--au-card,var(--au-s1))}
.wbp-prod img{display:block;width:100%;aspect-ratio:1;object-fit:cover;background:rgba(var(--ov),.06)}
.wbp-prod div{padding:10px 12px}.wbp-prod b{display:block;font-size:15px}.wbp-prod span{display:block;font-size:14px;margin-top:2px}.wbp-prod p{margin:6px 0 0;font-size:12.5px;color:var(--au-text2);white-space:pre-wrap;max-height:84px;overflow:hidden;unicode-bidi:plaintext}
.wbp-pics{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
.wbp-pic{position:relative;border:0;padding:0;border-radius:9px;overflow:hidden;cursor:pointer;background:rgba(var(--ov),.06);aspect-ratio:1}
.wbp-pic img{width:100%;height:100%;object-fit:cover;display:block}.wbp-pic span{position:absolute;inset-block-start:4px;inset-inline-start:4px;min-width:20px;height:20px;border-radius:999px;background:rgba(0,0,0,.6);color:#fff;font-size:11px;font-weight:700;display:grid;place-items:center;padding:0 5px}
.wbp-pic.main::after{content:"ראשית";position:absolute;inset-block-end:4px;inset-inline-end:4px;font-size:10.5px;font-weight:700;background:#25D366;color:#073;border-radius:6px;padding:1px 6px}
.wbp-pill{font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px;white-space:nowrap}
.wbp-pill.green{background:rgba(47,138,95,.12);color:var(--au-green-text,#2A7A52)}.wbp-pill.mute{background:rgba(var(--ov),.06);color:var(--au-text2)}
.wbp-msg{font-size:13px;line-height:1.55}.wbp-msg.bad{color:var(--au-red-text,#9E3A33)}.wbp-msg.ok{color:var(--au-green-text,#2A7A52)}
.wbp-note{font-size:12.5px;color:var(--au-text2);line-height:1.6}
.wbp-status{position:relative;width:min(300px,100%);aspect-ratio:9/16;margin:0 auto;border-radius:20px;overflow:hidden;background:#111}
.wbp-status img{width:100%;height:100%;object-fit:contain;display:block}
.wbp-status p{position:absolute;inset-inline:0;inset-block-end:0;margin:0;padding:24px 14px 14px;background:linear-gradient(transparent,rgba(0,0,0,.78) 30%);color:#fff;font-size:12.5px;line-height:1.5;white-space:pre-wrap;max-height:58%;overflow:hidden;unicode-bidi:plaintext}
.wbp-bar{position:absolute;inset-block-start:8px;inset-inline:10px;height:3px;border-radius:2px;background:rgba(255,255,255,.55)}
.wbp-ta{width:100%;box-sizing:border-box;border:1px solid var(--au-line2);border-radius:12px;background:var(--au-card,var(--au-s1));color:var(--au-text);padding:10px 12px;font:inherit;font-size:14.5px;line-height:1.55;resize:vertical;min-height:190px;unicode-bidi:plaintext}
.wbp-count{font-size:12px;color:var(--au-text2)}
.wbp-log{display:flex;flex-direction:column;gap:4px;font-size:12.5px}
@media (max-width:820px){.wbp-body{grid-template-columns:minmax(0,1fr);padding:12px}.wbp-head{flex-wrap:wrap;padding:12px}.wbp-head .wbp-tabs{order:3;width:100%}.wbp-head .wbp-tabs button{flex:1}
.wbp-pics{grid-template-columns:repeat(4,minmax(0,1fr))}.wbp-ta{font-size:16px}.wbp-row .wbp-btn{flex:1 1 auto;min-height:44px}.wbp-side{order:-1}}
`

function CopyBtn({ text, label = 'העתקה', pri }) {
  const [ok, setOk] = useState(null)
  return <button className={`wbp-btn${pri ? ' pri' : ''}${ok ? ' done' : ''}`} disabled={!text} onClick={async () => { const r = await copyText(text); setOk(r); setTimeout(() => setOk(null), 1600) }}>
    <BIcon name={ok ? 'check' : 'copy'} size={15}/>{ok ? 'הועתק' : ok === false ? 'נחסם בדפדפן' : label}</button>
}

export default function WaBizPack({ pid, title = '', onClose }) {
  const ref = useRef(null)
  const [v, setV] = useState(null), [err, setErr] = useState(''), [tab, setTab] = useState('shop'), [busy, setBusy] = useState(''), [msg, setMsg] = useState(null), [cap, setCap] = useState(null), [prog, setProg] = useState('')
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); return () => d?.close() }, [])
  const load = () => call(`/api/meta/wa-catalog?pack=${encodeURIComponent(pid)}`).then(d => { setV(d); setErr('') }).catch(e => setErr(e.message))
  useEffect(() => { load() }, [pid])   // eslint-disable-line react-hooks/exhaustive-deps
  const pk = v?.pack
  const caption = cap ?? pk?.statusCaption ?? ''
  const name = v?.title || title

  const savePhotos = async () => {
    if (!pk?.photos.length) return
    setBusy('photos'); setMsg(null)
    try {
      if (touch() && navigator.canShare) {   // a phone: the share sheet ("שמירת תמונות" / WhatsApp) — the photos land in the gallery
        setProg('מכינים את התמונות…')
        const files = await Promise.all(pk.photos.map(async (u, i) => new File([await (await fetch(u)).blob()], `${safeName(name, 'property')}-${i + 1}.jpg`, { type: 'image/jpeg' })))
        if (navigator.canShare({ files })) { await navigator.share({ files }); setMsg({ ok: true, t: 'בחלון השיתוף: "שמירת תמונות" שומר אותן בגלריה, ומשם בוחרים אותן בקטלוג.' }); return }
      }
      const r = await downloadZip(`${name} - WhatsApp`, pk.photos.map((u, i) => ({ path: `${i + 1}.jpg`, url: u })), { onProgress: x => setProg(`מורידים ${x.done} מתוך ${x.total}…`) })
      setMsg(r.ok ? { ok: true, t: `ירד קובץ ZIP עם ${r.files} תמונות.${r.failed.length ? ` ${r.failed.length} לא ירדו.` : ''}` } : { ok: false, t: 'התמונות לא ירדו. נסו שוב.' })
    } catch (e) { if (e?.name !== 'AbortError') setMsg({ ok: false, t: e.message }) } finally { setBusy(''); setProg('') }
  }
  const addAuto = async () => {
    setBusy('add'); setMsg(null)
    try {
      const r = await call('/api/meta/wa-catalog', { op: 'add', ids: [pid] })
      const bad = (r.ran || []).find(x => !x.ok)
      setMsg(r.skipped === 'busy' ? { ok: false, t: 'החנות מתעדכנת ממש עכשיו ברקע. נסו שוב בעוד דקה.' } : bad ? { ok: false, t: bad.error } : { ok: true, t: 'הנכס נכנס לחנות עם התמונה הראשית. את שאר התמונות מוסיפים בטלפון (הוראות למטה).' })
      await load()
    } catch (e) { setMsg({ ok: false, t: e.message }) } finally { setBusy('') }
  }
  const status = async test => {
    if (!test && !window.confirm(`לפרסם את "${name}" כסטטוס בוואטסאפ של המשרד?\nכל מי ששמר את המספר 055-981-1814 יראה אותו 24 שעות. אי אפשר לפרסם אותו נכס שוב עד מחר.`)) return
    setBusy(test ? 'test' : 'status'); setMsg(null)
    try {
      const r = await call('/api/meta/wa-catalog', { op: 'status', ids: [pid], caption, test })
      if (r.view) setV(r.view)
      setMsg(r.ok ? { ok: true, t: test ? 'החיבור תקין: Green API מאפשר לפרסם סטטוסים. הבדיקה לא פורסמה לאף אחד.' : 'הסטטוס פורסם בוואטסאפ של המשרד.' } : { ok: false, t: r.error })
    } catch (e) { setMsg({ ok: false, t: e.message }) } finally { setBusy('') }
  }

  const inShop = !!pk?.productLink || v?.catalog?.linked
  const Msg = msg && <div className={`wbp-msg ${msg.ok ? 'ok' : 'bad'}`} role="status">{msg.t}</div>
  return <dialog ref={ref} className="wbp" aria-label={`וואטסאפ ביזנס: ${name}`} onCancel={e => { e.preventDefault(); onClose() }} onClick={e => e.target === ref.current && onClose()}>
    <style>{CSS}</style>
    <div className="wbp-in">
      <div className="wbp-head">
        <span className="wbp-ic"><FaWhatsapp size={21} color="#25D366"/></span>
        <div style={{ flex: 1, minWidth: 0 }}><h3>וואטסאפ ביזנס</h3><p>{name}</p></div>
        <div className="wbp-tabs" role="group" aria-label="מה עושים">
          <button aria-pressed={tab === 'shop'} onClick={() => { setTab('shop'); setMsg(null) }}>חנות (קטלוג)</button>
          <button aria-pressed={tab === 'status'} onClick={() => { setTab('status'); setMsg(null) }}>פרסום כסטטוס</button>
        </div>
        <button className="wbp-x" onClick={onClose} aria-label="סגירה"><BIcon name="x" size={18}/></button>
      </div>
      {err ? <div className="wbp-body"><div className="wbp-msg bad">לא הצלחנו לקרוא את הנכס: {err}</div></div>
        : !pk ? <div className="wbp-body"><div className="wbp-note">מכינים את הפרטים…</div></div>
        : tab === 'shop' ? <div className="wbp-body">
          <div className="wbp-col">
            <div className="wbp-card">
              <h4>{inShop ? <span className="wbp-pill green">כבר בחנות</span> : <span className="wbp-pill mute">עוד לא בחנות</span>}<span style={{ flex: 1 }}/>{pk.productLink && <a className="wbp-btn" href={pk.productLink} target="_blank" rel="noopener noreferrer"><BIcon name="external" size={14}/>הפריט בחנות</a>}</h4>
              {inShop
                ? <p className="wbp-note" style={{ margin: 0 }}>{v.catalog.linked ? 'בחנות יש פריט שהוספתם ידנית לנכס הזה.' : 'המערכת הכניסה את הנכס לחנות עם התמונה הראשית.'} כדי להוסיף את שאר התמונות: בטלפון פותחים את הפריט בקטלוג, עריכה, ולוחצים על + ליד התמונות.</p>
                : <><p className="wbp-note" style={{ margin: '0 0 10px' }}>אפשר להכניס את הנכס לחנות אוטומטית (עם התמונה הראשית), או להוסיף אותו בטלפון ולהעתיק מכאן כל שדה.</p>
                  <div className="wbp-row"><button className="wbp-btn pri" disabled={!!busy} onClick={addAuto}><BIcon name="plus" size={15}/>{busy === 'add' ? 'מוסיפים…' : 'הוספה אוטומטית לחנות'}</button><a className="wbp-btn" href={pk.shopLink} target="_blank" rel="noopener noreferrer"><BIcon name="external" size={14}/>החנות שלנו</a></div></>}
            </div>
            <div className="wbp-row"><h4 style={{ margin: 0, fontSize: 14.5, flex: 1 }}>הפרטים להעתקה</h4><CopyBtn text={pk.all} label="העתקת הכל" pri/></div>
            {pk.fields.map(f => <div className="wbp-f" key={f.key}>
              <b>{f.he}</b>
              <div className={`v${f.value ? '' : ' mute'}`} dir="auto">{f.value || 'להשאיר ריק'}</div>
              {f.note && <small>{f.note}</small>}
              <CopyBtn text={f.value}/>
            </div>)}
            <div className="wbp-card"><h4><BIcon name="phone" size={16}/>איך מוסיפים פריט בטלפון</h4>
              <ol className="wbp-steps"><li>שומרים את התמונות לטלפון (הכפתור "שמירת כל התמונות").</li><li>WhatsApp Business ← כלים לעסק ← קטלוג ← הוספת פריט חדש.</li><li>מוסיפים עד 10 תמונות מהגלריה, התמונה הראשית ראשונה.</li><li>מעתיקים מכאן שם, מחיר, תיאור, קישור וקוד פריט, ושומרים.</li></ol>
            </div>
          </div>
          <div className="wbp-col wbp-side">
            <div className="wbp-prod">{pk.photos[0] && <img src={small(pk.photos[0]).replace('w=360&h=360', 'w=640&h=640')} alt=""/>}<div><b dir="auto">{pk.item.name}</b><span>{pk.item.price ? `₪${Number(pk.item.price).toLocaleString('en-US')}` : 'מחיר בפנייה'}</span><p dir="auto">{pk.item.description}</p></div></div>
            <div className="wbp-card">
              <h4>התמונות ({pk.photos.length}{pk.photos.length >= 10 ? ', המקסימום בחנות' : ''})</h4>
              {pk.photos.length ? <div className="wbp-pics">{pk.photos.map((u, i) => <button key={u} className={`wbp-pic${i === 0 ? ' main' : ''}`} title="הורדת התמונה" aria-label={`הורדת תמונה ${i + 1}`} onClick={() => downloadOne(u, `${safeName(name, 'property')}-${i + 1}.jpg`).catch(() => setMsg({ ok: false, t: 'התמונה לא ירדה.' }))}><img src={small(u)} alt="" loading="lazy"/><span>{i + 1}</span></button>)}</div> : <p className="wbp-note">אין לנכס תמונות.</p>}
              <div className="wbp-row" style={{ marginTop: 10 }}><button className="wbp-btn pri" disabled={!!busy || !pk.photos.length} onClick={savePhotos}><BIcon name="download" size={15}/>{busy === 'photos' ? prog || 'מכינים…' : 'שמירת כל התמונות'}</button></div>
              <p className="wbp-note" style={{ margin: '8px 0 0' }}>בטלפון נפתח חלון שיתוף: "שמירת תמונות" שומר אותן בגלריה. במחשב יורד קובץ ZIP.</p>
            </div>
            {Msg}
          </div>
        </div>
        : <div className="wbp-body">
          <div className="wbp-col">
            <div className="wbp-card"><h4>הטקסט של הסטטוס</h4>
              <textarea className="wbp-ta" dir="auto" value={caption} maxLength={1024} onChange={e => setCap(e.target.value)} aria-label="הטקסט של הסטטוס"/>
              <div className="wbp-row" style={{ marginTop: 8 }}><span className="wbp-count">{caption.length} / 1024</span><span style={{ flex: 1 }}/>{cap != null && <button className="wbp-btn" onClick={() => setCap(null)}>חזרה לטקסט המקורי</button>}<CopyBtn text={caption}/></div>
            </div>
            {v.statusWhy && <div className="wbp-msg bad">{v.statusWhy}</div>}
            <div className="wbp-row">
              <button className="wbp-btn pri" disabled={!!busy || !!v.statusWhy || !v.published || !pk.photos.length || !caption.trim()} onClick={() => status(false)}><FaWhatsapp size={16}/>{busy === 'status' ? 'מפרסמים…' : 'פרסום כסטטוס'}</button>
              <button className="wbp-btn" disabled={!!busy} onClick={() => status(true)}>{busy === 'test' ? 'בודקים…' : 'בדיקת חיבור (בלי לפרסם)'}</button>
            </div>
            {!v.published && <div className="wbp-msg bad">הנכס לא מפורסם באתר, ולכן אי אפשר לפרסם אותו כסטטוס.</div>}
            {Msg}
            <p className="wbp-note" style={{ margin: 0 }}>הסטטוס עולה מהוואטסאפ של המשרד עם התמונה הראשית, ונשאר 24 שעות. רואים אותו רק אנשים ששמרו את המספר 055-981-1814. כדי לא להיראות כמו ספאם: כל נכס פעם ביום לכל היותר, ועד 3 נכסים ביום.</p>
            <p className="wbp-note" style={{ margin: 0 }}>אפשר גם ידנית: לשמור את התמונה (בלשונית "חנות"), להעתיק את הטקסט, ובטלפון: עדכונים ← סטטוס ← הוספה.</p>
            {!!v.statusLog?.length && <div className="wbp-card"><h4>פרסומים קודמים של הנכס</h4><div className="wbp-log">{v.statusLog.map(x => <div key={x.at}>{when(x.at)} · {x.test ? 'בדיקה' : 'סטטוס'} · {x.ok ? <span style={{ color: 'var(--au-green-text,#2A7A52)' }}>הצליח</span> : <span style={{ color: 'var(--au-red-text,#9E3A33)' }}>נכשל{x.error ? `: ${x.error}` : ''}</span>}</div>)}</div></div>}
          </div>
          <div className="wbp-col wbp-side">
            <div className="wbp-status" aria-label="תצוגה מקדימה של הסטטוס"><span className="wbp-bar"/>{pk.photos[0] && <img src={pk.photos[0]} alt=""/>}<p dir="auto">{caption}</p></div>
          </div>
        </div>}
    </div>
  </dialog>
}
