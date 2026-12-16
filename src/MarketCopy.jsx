// "מרקטפלייס" → per ad: "תבניות תשובה" (15 ready answers for a buyer who wrote in Facebook's chat, each filled from the property's record and the
// ad's own tracking link; copy, edit this copy, or edit the template for every ad) and "כותרת חדשה" (title ideas for an ad that doesn't work:
// from the record, from Claude on a click, and our own titles by clicks a day; the chosen title goes out by a repost the person confirms, or is
// copied and pasted in Facebook's own "Edit"). Rules: lib/market-replies.js.
import { useEffect, useMemo, useRef, useState } from 'react'
import { BIcon } from './brandIcons.jsx'
import { replyList, replyCtx, renderReply, PLACEHOLDERS, titleIdeas, titleCheck, workedTitles, factsToProp, TITLE_MAX } from '../lib/market-replies.js'
import { langOf } from '../lib/market-leads.js'

export const COPY_CSS = `
.mr-dlg{direction:rtl;border:1px solid var(--au-line2);border-radius:18px;background:var(--au-pop);color:var(--au-text);padding:0;width:min(1040px,calc(100vw - 20px));max-height:calc(100dvh - 24px);margin:auto;overflow:hidden}
.mr-dlg::backdrop{background:rgba(8,10,14,.6)}.mr-dlg button{font-family:inherit}
.mr-in{display:flex;flex-direction:column;height:min(760px,calc(100dvh - 26px))}
.mr-head{display:flex;align-items:center;gap:10px;padding:14px 18px;border-bottom:1px solid var(--au-line)}.mr-head h3{margin:0;font-size:18px;flex:1;min-width:0}.mr-head p{margin:2px 0 0;font-size:12.5px;color:var(--au-text2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mr-x{width:40px;height:40px;border:0;border-radius:50%;background:rgba(var(--ov),.07);color:var(--au-text);cursor:pointer;display:flex;align-items:center;justify-content:center;flex:none}
.mr-seg{display:inline-flex;border:1px solid var(--au-line2);border-radius:10px;overflow:hidden;flex:none}.mr-seg button{border:0;background:transparent;color:var(--au-text);font-size:13px;font-weight:600;min-height:34px;padding:0 12px;cursor:pointer}.mr-seg button[aria-pressed=true]{background:var(--au-brand);color:#fff}
.mr-body{flex:1;min-height:0;display:grid;grid-template-columns:minmax(240px,320px) minmax(0,1fr)}
.mr-list{overflow:auto;border-inline-end:1px solid var(--au-line);padding:8px}.mr-item{display:block;width:100%;text-align:right;border:0;background:transparent;color:var(--au-text);border-radius:12px;padding:10px 12px;cursor:pointer;line-height:1.4}
.mr-item:hover{background:rgba(var(--ov),.05)}.mr-item[aria-current=true]{background:rgba(var(--brand-rgb),.12)}.mr-item b{display:flex;gap:6px;align-items:center;font-size:14px}.mr-item small{display:block;font-size:12px;color:var(--au-text2);margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mr-tag{font-size:11px;font-weight:700;border-radius:999px;padding:1px 8px;background:rgba(var(--ov),.08);color:var(--au-text2)}
.mr-new{width:100%;margin-top:6px;border:1px dashed var(--au-line2);border-radius:12px;background:transparent;color:var(--au-brand-text);font-weight:600;font-size:13.5px;min-height:40px;cursor:pointer}
.mr-main{overflow:auto;padding:16px 20px;display:flex;flex-direction:column;gap:12px;min-width:0}
.mr-chat{background:rgba(var(--ov),.05);border-radius:16px;padding:16px;display:flex;flex-direction:column;align-items:flex-start;gap:6px}.mr-chat small{font-size:11.5px;color:var(--au-text2)}
.mr-bub{max-width:min(440px,100%);background:#0A7CFF;color:#fff;border-radius:18px;border-end-end-radius:6px;padding:9px 14px;white-space:pre-wrap;font-size:14.5px;line-height:1.5;overflow-wrap:anywhere;unicode-bidi:plaintext}
.mr-ta{width:100%;box-sizing:border-box;border:1px solid var(--au-line2);border-radius:12px;background:var(--au-s1);color:var(--au-text);padding:10px 12px;font:inherit;font-size:14.5px;line-height:1.55;resize:vertical;min-height:150px;unicode-bidi:plaintext}
.mr-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.mr-sp{flex:1}
.mr-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:40px;padding:0 14px;border-radius:10px;border:1px solid var(--au-line2);background:var(--au-s1);color:var(--au-text);font-size:13.5px;font-weight:600;cursor:pointer}
.mr-btn.pri{background:var(--au-brand);border-color:transparent;color:#fff}.mr-btn:disabled{opacity:.5;cursor:not-allowed}.mr-btn.sm{min-height:32px;padding:0 10px;font-size:12.5px}.mr-btn.ok{background:#2F8A5F;border-color:transparent;color:#fff}
.mr-chips{display:flex;gap:6px;flex-wrap:wrap}.mr-chips button{border:1px solid var(--au-line2);background:transparent;color:var(--au-text);border-radius:999px;font-size:12px;min-height:30px;padding:0 10px;cursor:pointer}
.mr-l{display:flex;flex-direction:column;gap:5px;font-size:12.5px;color:var(--au-text2)}.mr-l input{border:1px solid var(--au-line2);border-radius:10px;background:var(--au-s1);color:var(--au-text);font:inherit;font-size:14.5px;min-height:42px;padding:0 12px}
.mr-note{border-radius:12px;padding:10px 13px;font-size:13px;line-height:1.55;background:rgba(var(--brand-rgb),.08)}.mr-note.amber{background:rgba(192,138,46,.13)}.mr-note.red{background:rgba(180,69,63,.11)}
.mr-mute{font-size:12.5px;color:var(--au-text2)}
.mr-tsec{display:flex;flex-direction:column;gap:6px}.mr-tsec h4{margin:4px 0 0;font-size:14px}.mr-topt{display:flex;gap:10px;align-items:center;border:1px solid var(--au-line);border-radius:12px;padding:10px 12px;background:var(--au-s1)}
.mr-topt>div{flex:1;min-width:0}.mr-topt b{display:block;font-size:14.5px;font-weight:600;unicode-bidi:plaintext;overflow-wrap:anywhere}.mr-topt small{display:block;font-size:12px;color:var(--au-text2);margin-top:2px;line-height:1.45}.mr-topt[aria-current=true]{border-color:var(--au-brand);box-shadow:0 0 0 1px var(--au-brand)}
.mr-fb{border:1px solid var(--au-line);border-radius:12px;overflow:hidden;max-width:300px;background:var(--au-s1)}.mr-fb img{display:block;width:100%;aspect-ratio:1;object-fit:cover}.mr-fb div{padding:8px 10px}.mr-fb b{display:block;font-size:15px}.mr-fb span{display:block;font-size:14px;line-height:1.35;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;unicode-bidi:plaintext}
.mr-tgrid{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:18px;align-items:start}
.mr-back{display:none}
@media(max-width:760px){.mr-dlg{width:100vw;max-width:100vw;max-height:100dvh;height:100dvh;border-radius:0;border:0}.mr-in{height:100dvh}.mr-body{grid-template-columns:minmax(0,1fr)}
.mr-body.sel .mr-list{display:none}.mr-body:not(.sel) .mr-main{display:none}.mr-list{border:0}.mr-back{display:inline-flex}.mr-tgrid{grid-template-columns:minmax(0,1fr)}.mr-fb{max-width:none}
.mr-ta,.mr-l input{font-size:16px}.mr-head h3{font-size:16px}.mr-seg button{padding:0 9px}.mr-main .mr-row .mr-btn{flex:1 1 auto;min-height:44px}.mr-head{padding:10px 12px}}
`

function Dialog({ label, children, onClose }) {
  const r = useRef(null)
  useEffect(() => { const d = r.current; if (d && !d.open) d.showModal(); return () => d?.close() }, [])
  return <dialog ref={r} className="mr-dlg" aria-label={label} onCancel={e => { e.preventDefault(); onClose() }} onClick={e => e.target === r.current && onClose()}><style>{COPY_CSS}</style><div className="mr-in">{children}</div></dialog>
}
async function copyText(text) { try { await navigator.clipboard.writeText(text); return true } catch { return false } }
const pic = (u, w, h) => `https://wsrv.nl/?url=${encodeURIComponent(u)}&w=${w}&h=${h}&fit=cover&output=webp`

/** the 15 reply templates of one ad */
export function RepliesDialog({ l, p, api, canEdit = true, onClose }) {
  const [edits, setEdits] = useState(null), [err, setErr] = useState(''), [lang, setLang] = useState(langOf(l?.title) === 'he' ? 'he' : 'en'), [sel, setSel] = useState(''), [open, setOpen] = useState(false)
  const [draft, setDraft] = useState({}), [mode, setMode] = useState('use'), [tpl, setTpl] = useState(null), [busy, setBusy] = useState(false), [said, setSaid] = useState('')
  useEffect(() => { api('market-replies').then(r => setEdits(r.edits || {}), e => { setErr(e.message); setEdits({}) }) }, [api])
  const list = useMemo(() => (edits ? replyList(edits) : []), [edits])
  const ctx = useMemo(() => replyCtx(p?.facts || {}, { lang, link: l?.link || '', symbolic: l?.price === 1 }), [p, l, lang])
  const cur = list.find(r => r.id === sel) || list[0], key = cur ? `${cur.id}:${lang}` : '', base = cur ? renderReply(cur[lang] || cur.he, ctx) : ''
  const text = draft[key] ?? base
  const pickOne = id => { setSel(id); setOpen(true); setMode('use'); setSaid('') }
  const doCopy = async () => setSaid((await copyText(text)) ? 'הועתק. מדביקים בצ\'אט של פייסבוק.' : 'ההעתקה נחסמה בדפדפן. אפשר לסמן את הטקסט ולהעתיק.')
  const startEdit = (r = cur) => { setTpl(r ? { id: r.id, title: r.title, en_title: r.en_title || '', he: r.he, en: r.en || '', builtin: !r.custom } : { id: `r_${Date.now().toString(36).slice(-8)}`, title: '', en_title: '', he: '', en: '', builtin: false, fresh: true }); setMode('edit'); setOpen(true); setSaid('') }
  const save = async ops => {
    setBusy(true); setErr('')
    try { const r = await api('market-replies', { ops }); setEdits(r.edits || {}); return true } catch (e) { setErr(e.message); return false } finally { setBusy(false) }
  }
  const area = useRef(null)
  const put = k => { const el = area.current, f = lang === 'en' ? 'en' : 'he', v = tpl[f], a = el?.selectionStart ?? v.length, b = el?.selectionEnd ?? v.length; setTpl({ ...tpl, [f]: `${v.slice(0, a)}{${k}}${v.slice(b)}` }); requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(a + k.length + 2, a + k.length + 2) }) }
  return <Dialog label="תבניות תשובה" onClose={onClose}>
    <div className="mr-head">
      {open && <button className="mr-x mr-back" onClick={() => setOpen(false)} aria-label="לכל התבניות"><BIcon name="chevronRight" size={18}/></button>}
      <div style={{ flex: 1, minWidth: 0 }}><h3>תבניות תשובה{list.length ? ` (${list.length})` : ''}</h3><p><bdi>{l?.title}</bdi></p></div>
      <div className="mr-seg" role="group" aria-label="שפת התשובה"><button aria-pressed={lang === 'he'} onClick={() => setLang('he')}>עברית</button><button aria-pressed={lang === 'en'} onClick={() => setLang('en')}>English</button></div>
      <button className="mr-x" onClick={onClose} aria-label="סגירה"><BIcon name="x" size={18}/></button>
    </div>
    {!edits ? <p className="mr-main" role="status">טוען את התבניות…</p> : <div className={`mr-body${open ? ' sel' : ''}`}>
      <nav className="mr-list" aria-label="התבניות">{list.map(r => <button key={r.id} className="mr-item" aria-current={cur?.id === r.id} onClick={() => pickOne(r.id)}>
        <b>{lang === 'en' && r.en_title ? r.en_title : r.title}{r.edited && <span className="mr-tag">נערכה</span>}{r.custom && <span className="mr-tag">שלכם</span>}</b>
        <small>{r.when || renderReply(r[lang] || r.he, ctx).split('\n')[0]}</small></button>)}
        {canEdit && <button className="mr-new" onClick={() => startEdit(null)}>+ תבנית חדשה</button>}
      </nav>
      <div className="mr-main">
        {err && <div className="mr-note red" role="alert">{err}</div>}
        {!l?.link && <div className="mr-note amber">למודעה עוד אין קישור מעקב, כי היא לא משויכת לנכס. התשובות ייצאו בלי קישור.</div>}
        {mode === 'use' && cur && <>
          <div className="mr-row"><h3 style={{ margin: 0, fontSize: 17 }}>{lang === 'en' && cur.en_title ? cur.en_title : cur.title}</h3>{cur.when && <span className="mr-mute">מתי: {cur.when}</span>}</div>
          <div className="mr-chat" aria-label="תצוגה מקדימה"><small>כך זה ייראה בצ'אט של פייסבוק</small><div className="mr-bub" dir="auto">{text}</div></div>
          <label className="mr-l">עריכה לשליחה הזו בלבד<textarea className="mr-ta" dir="auto" rows={5} value={text} onChange={e => setDraft({ ...draft, [key]: e.target.value })}/></label>
          <div className="mr-row"><button className="mr-btn pri" onClick={doCopy}><BIcon name="copy" size={16}/> העתקה</button>
            {draft[key] != null && draft[key] !== base && <button className="mr-btn" onClick={() => { const n = { ...draft }; delete n[key]; setDraft(n) }}>חזרה לנוסח התבנית</button>}
            <span className="mr-sp"/>{canEdit && <button className="mr-btn" onClick={() => startEdit()}><BIcon name="pencil" size={15}/> עריכת התבנית לכל המודעות</button>}</div>
          {said && <p className="mr-mute" role="status">{said}</p>}
          <p className="mr-mute">הפרטים נלקחים מהנכס במערכת ברגע הפתיחה{l?.price === 1 ? ', והמחיר לא נכתב כי במודעה מופיע ₪1' : ''}. הקישור הוא קישור המעקב של המודעה, כך שרואים כמה לחצו וכמה הפכו ללידים.</p>
        </>}
        {mode === 'edit' && tpl && <>
          <h3 style={{ margin: 0, fontSize: 17 }}>{tpl.fresh ? 'תבנית חדשה' : 'עריכת התבנית'}</h3>
          <p className="mr-mute">השינוי נשמר לכל המודעות. מה שבסוגריים מסולסלים מתמלא לבד מהנכס, ושורה בתוך [[ … ]] נשמטת כשחסר בה פרט.</p>
          <label className="mr-l">שם התבנית<input dir="auto" maxLength={80} value={lang === 'en' ? tpl.en_title : tpl.title} onChange={e => setTpl({ ...tpl, [lang === 'en' ? 'en_title' : 'title']: e.target.value })}/></label>
          <div className="mr-chips" aria-label="הוספת פרט">{PLACEHOLDERS.map(([k, n]) => <button key={k} type="button" onClick={() => put(k)}>{n}</button>)}</div>
          <label className="mr-l">{lang === 'en' ? 'הנוסח באנגלית' : 'הנוסח בעברית'}<textarea ref={area} className="mr-ta" dir="auto" rows={8} value={lang === 'en' ? tpl.en : tpl.he} onChange={e => setTpl({ ...tpl, [lang === 'en' ? 'en' : 'he']: e.target.value })}/></label>
          <div className="mr-chat"><small>תצוגה מקדימה עם הנכס הזה</small><div className="mr-bub" dir="auto">{renderReply(lang === 'en' ? tpl.en : tpl.he, ctx) || '…'}</div></div>
          <div className="mr-row">
            <button className="mr-btn pri" disabled={busy || !(tpl.title.trim() && (tpl.he.trim() || tpl.en.trim()))} onClick={async () => { if (await save([{ id: tpl.id, title: tpl.title, en_title: tpl.en_title, he: tpl.he, en: tpl.en }])) { setSel(tpl.id); setDraft({}); setMode('use'); setSaid('התבנית נשמרה לכל המודעות.') } }}>{busy ? 'שומר…' : 'שמירה'}</button>
            <button className="mr-btn" onClick={() => setMode('use')}>ביטול</button><span className="mr-sp"/>
            {tpl.builtin && list.find(r => r.id === tpl.id)?.edited && <button className="mr-btn" disabled={busy} onClick={async () => { if (await save([{ id: tpl.id, reset: true }])) { setMode('use'); setDraft({}); setSaid('הוחזר הנוסח המקורי.') } }}>שחזור לנוסח המקורי</button>}
            {!tpl.fresh && <button className="mr-btn" disabled={busy} onClick={async () => { if (window.confirm('להסיר את התבנית מכל המודעות?') && await save([{ id: tpl.id, remove: true }])) { setSel(''); setMode('use'); setSaid('התבנית הוסרה.') } }}>הסרה</button>}
          </div>
        </>}
      </div>
    </div>}
  </Dialog>
}

/** new title ideas for one ad; the chosen one is copied, or goes out by a repost the person confirms */
export function TitlesDialog({ l, p, listings = [], api, adHref = '', canRepost = false, onRepost, onClose }) {
  const f = p?.facts || {}, prop = useMemo(() => factsToProp(f), [f]), sym = l?.price === 1
  const [title, setTitle] = useState(l?.title || ''), [ai, setAi] = useState(null), [aiBusy, setAiBusy] = useState(false), [err, setErr] = useState(''), [said, setSaid] = useState('')
  const ideas = useMemo(() => titleIdeas(f, { symbolic: sym }), [f, sym]), worked = useMemo(() => workedTitles(listings).slice(0, 6), [listings])
  const warn = title.trim() ? titleCheck(title, prop, f) : [], mine = worked.find(x => x.title === l?.title)
  const askAi = async () => { setAiBusy(true); setErr(''); try { const r = await api('market-titles', { pid: p.id, ref: `${l.account}:${l.key}` }); setAi(r.titles || []) } catch (e) { setErr(e.message) } finally { setAiBusy(false) } }
  const Opt = ({ t, sub }) => <div className="mr-topt" aria-current={title === t}><div><b dir="auto">{t}</b>{sub && <small>{sub}</small>}</div><button className="mr-btn sm" onClick={() => { setTitle(t); setSaid('') }}>{title === t ? 'נבחרה' : 'לבחור'}</button></div>
  return <Dialog label="כותרת חדשה למודעה" onClose={onClose}>
    <div className="mr-head"><div style={{ flex: 1, minWidth: 0 }}><h3>כותרת חדשה למודעה</h3><p>עכשיו: <bdi>{l?.title}</bdi>{mine ? ` · ${mine.perDay} לחיצות ביום` : l?.clicks != null ? ` · ${l.clicks} לחיצות ב-14 ימים` : ''}</p></div><button className="mr-x" onClick={onClose} aria-label="סגירה"><BIcon name="x" size={18}/></button></div>
    <div className="mr-main">
      <div className="mr-tgrid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
          <label className="mr-l">הכותרת החדשה<input dir="auto" maxLength={TITLE_MAX + 20} value={title} onChange={e => { setTitle(e.target.value); setSaid('') }}/></label>
          <p className="mr-mute"><bdi>{title.length}</bdi> / {TITLE_MAX} תווים. פייסבוק מציגה בערך 40 תווים ראשונים ברשימה, אז המילים החשובות בהתחלה.</p>
          {warn.length > 0 && <div className="mr-note amber" role="status">לבדוק: {warn.join(' · ')}</div>}
          <div className="mr-row">
            <button className="mr-btn pri" disabled={!canRepost || !title.trim() || title.length > TITLE_MAX || title === l?.title} title={canRepost ? '' : 'פתוח למנהלים, כשהמודעה פעילה ומשויכת לנכס'} onClick={() => onRepost(title)}><BIcon name="upload" size={16}/> העלאה מחדש עם הכותרת הזו</button>
            <button className="mr-btn" disabled={!title.trim()} onClick={async () => setSaid((await copyText(title)) ? 'הועתקה.' : 'ההעתקה נחסמה בדפדפן.')}><BIcon name="copy" size={16}/> העתקה</button>
            {adHref && <a className="mr-btn" style={{ textDecoration: 'none' }} href={adHref} target="_blank" rel="noopener noreferrer"><BIcon name="external" size={15}/> המודעה בפייסבוק</a>}
          </div>
          {said && <p className="mr-mute" role="status">{said}</p>}
          <p className="mr-mute">שתי דרכים: <b>העלאה מחדש</b> מעלה את המודעה כחדשה עם הכותרת הזו (אחרי אישור, עם אותו תיאור ואותן תמונות), והיא חוזרת לראש הרשימות בפייסבוק. או <b>רק להחליף את הכותרת</b>: מעתיקים, פותחים את המודעה בפייסבוק ← עריכה ← מדביקים ושומרים. כך נשמרות הלחיצות של המודעה, אבל היא לא עולה לראש הרשימה.</p>
        </div>
        <div><p className="mr-mute" style={{ marginBottom: 6 }}>כך זה ייראה ברשימה</p><div className="mr-fb">{p?.image && <img src={pic(p.image, 400, 400)} alt=""/>}<div><b>{sym ? '₪1' : f.price ? `₪${Number(f.price).toLocaleString('he-IL')}` : ''}</b><span dir="auto">{title || l?.title}</span></div></div></div>
      </div>
      {err && <div className="mr-note red" role="alert">{err}</div>}
      <section className="mr-tsec"><h4>רעיונות מהפרטים של הנכס</h4><p className="mr-mute">רק עובדות שיש במערכת. ליד כל אחת: למה היא יכולה להביא יותר לחיצות.</p>{ideas.map(x => <Opt key={x.title} t={x.title} sub={x.why}/>)}</section>
      <section className="mr-tsec"><div className="mr-row"><h4 style={{ flex: 1 }}>עוד רעיונות עם AI</h4>{ai == null && <button className="mr-btn" disabled={aiBusy} onClick={askAi}>{aiBusy ? 'כותב…' : 'לכתוב 8 כותרות'}</button>}{ai != null && <button className="mr-btn sm" disabled={aiBusy} onClick={askAi}>{aiBusy ? 'כותב…' : 'עוד סבב'}</button>}</div>
        {ai == null ? <p className="mr-mute">Claude מקבל את פרטי הנכס, את הכותרת הנוכחית עם הלחיצות שלה ואת הכותרות שעבדו אצלנו, וכותב 8 כותרות מזוויות שונות. כל כותרת נבדקת מול הנכס.</p>
          : ai.length ? ai.map(x => <Opt key={x.title} t={x.title} sub={[x.angle, x.why, x.warn?.length && `לבדוק: ${x.warn.join(', ')}`].filter(Boolean).join(' · ')}/>) : <p className="mr-mute">לא חזרו כותרות שעוברות את הבדיקה. אפשר לנסות שוב.</p>}</section>
      {worked.length > 0 && <section className="mr-tsec"><h4>כותרות שעבדו אצלנו</h4><p className="mr-mute">המודעות שלנו לפי לחיצות ביום, מהמספרים של פייסבוק. כדאי ללמוד מהמבנה שלהן, לא להעתיק כותרת של נכס אחר.</p>
        {worked.map(x => <div className="mr-topt" key={x.title + x.pid}><div><b dir="auto">{x.title}</b><small>{x.perDay} לחיצות ביום · {x.clicks} ב-{x.days} ימים{x.title === l?.title ? ' · המודעה הזו' : ''}</small></div></div>)}</section>}
    </div>
  </Dialog>
}
