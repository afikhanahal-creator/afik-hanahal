// Marketing & Distribution Center (2026-12-06): one property → ready content for every platform, written by Claude as a
// copywriter from the record's own facts (lib/marketing.js), edited here, copied in one click, published where an approved API
// exists (the office's Facebook page, Instagram, WhatsApp), and a copy-ready package where it doesn't (Marketplace, Yad2,
// Google Business). Nothing goes out without a person pressing the button; every publish / send / manual mark is in the history.
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { FaFacebook, FaInstagram, FaWhatsapp, FaGoogle } from 'react-icons/fa'
import { adminToken } from './adminAuth.js'
import { BIcon } from './brandIcons.jsx'
import { PLATFORMS, STATUS, OFFICE, fullText, yad2Fields, marketplaceFields, overview as countOverview, suggestPhotos, FB_STYLE_HE, WA_KIND_HE, STYLE_OPTIONS, AUDIENCE_OPTIONS, ANGLES, angleOf, angleText, angleToContent, asAdvertised, priceInfo, dealCheck, dealText, addDeal } from '../lib/marketing.js'
import { downloadZip, safeName } from './lib/mediaDownload.js'
import { fileKey } from '../lib/asset-sync.js'
import PublishAgent, { PA_CSS, PriceChoice } from './PublishAgent.jsx'
import WaCatalogCard from './WaCatalogCard.jsx'
import { adLink } from '../lib/ads.js'
const AdsTab = lazy(() => import('./AdsTab.jsx'))
import { DndContext, DragOverlay, closestCenter, useSensor, useSensors, MouseSensor, TouchSensor, KeyboardSensor, useDraggable, useDroppable } from '@dnd-kit/core'
import { SortableContext, rectSortingStrategy, sortableKeyboardCoordinates, useSortable, arrayMove } from '@dnd-kit/sortable'
import { CSS as DndCSS } from '@dnd-kit/utilities'

const api = async (path, opts = {}) => {
  const r = await fetch(`/api/meta/${path}`, { ...opts, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}`, ...(opts.headers || {}) } })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) { const e = new Error(d.error || `HTTP ${r.status}`); e.code = d.code; throw e }
  return d
}
const thumb = (u, w = 360) => `https://wsrv.nl/?url=${encodeURIComponent(u)}&w=${w}&h=${Math.round(w * 0.75)}&fit=cover&output=webp`
const copyText = async t => { try { await navigator.clipboard.writeText(t); return true } catch { try { const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); document.execCommand('copy'); a.remove(); return true } catch { return false } } }
const when = iso => { try { return new Date(iso).toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) } catch { return '' } }
const PIcon = ({ id, size = 16 }) => id === 'fb_market' || id === 'fb_page' ? <FaFacebook size={size} color="#1877F2"/> : id === 'instagram' ? <FaInstagram size={size} color="#C13584"/>
  : id === 'whatsapp' ? <FaWhatsapp size={size} color="#25D366"/> : id === 'gbp' ? <FaGoogle size={size} color="#4285F4"/> : id === 'yad2' ? <span className="mc-y2" style={{ fontSize: size * 0.62 }}>יד2</span>
  : id === 'site' ? <BIcon name="globe" size={size}/> : <BIcon name={id} size={size}/>

// ── the editable fields of each platform's content (path → label, rows; list = one item a line) ──
const FIELDS = {
  fb_market: [['title', 'כותרת', 1], ['description', 'תיאור', 9]],
  yad2: [['title', 'כותרת', 1], ['description', 'תיאור חופשי', 8]],
  site: [['headline', 'כותרת שיווקית', 1], ['lead', 'פתיחה', 3], ['description', 'תיאור מלא', 10], ['highlights', 'יתרונות (שורה לכל אחד)', 5, 'list'], ['seoTitle', 'כותרת לגוגל', 1], ['seoDescription', 'תיאור לגוגל', 2]],
  gbp: [['title', 'כותרת', 1], ['text', 'טקסט הפוסט', 8]],
}
const fbFields = i => [[`versions.${i}.hook`, 'שורת פתיחה', 2], [`versions.${i}.body`, 'גוף הפוסט', 8], [`versions.${i}.highlights`, 'יתרונות (שורה לכל אחד)', 4, 'list'], [`versions.${i}.cta`, 'הנעה לפעולה', 2], [`versions.${i}.hashtags`, 'האשטגים (מופרדים ברווח)', 2, 'tags']]
const IG_FIELDS = { feed: [['feed.hook', 'שורה ראשונה', 2], ['feed.caption', 'כיתוב', 9], ['feed.hashtags', 'האשטגים', 2, 'tags']],
  reel: [['reel.idea', 'רעיון לסרטון', 2], ['reel.hook', 'Hook — 2 השניות הראשונות', 2], ['reel.voiceover', 'תסריט קריינות', 6], ['reel.onScreen', 'טקסטים על המסך (שורה לכל אחד)', 5, 'list'], ['reel.caption', 'כיתוב', 5], ['reel.hashtags', 'האשטגים', 2, 'tags']] }
const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o)
const setPath = (o, p, v) => { const c = structuredClone(o || {}); const ks = p.split('.'); let t = c; ks.slice(0, -1).forEach((k, i) => { if (t[k] == null) t[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; t = t[k] }); t[ks.at(-1)] = v; return c }
const toField = (v, kind) => (kind === 'list' ? (v || []).join('\n') : kind === 'tags' ? (v || []).map(t => `#${String(t).replace(/^#+/, '')}`).join(' ') : v || '')
const fromField = (s, kind) => (kind === 'list' ? s.split('\n').map(x => x.trim()).filter(Boolean) : kind === 'tags' ? s.split(/[\s,]+/).map(x => x.replace(/^#+/, '').trim()).filter(Boolean) : s)

export default function MarketingCenter({ propertyId, onClose, onApplySite, onPublishSite, onHideSite, onEditProperty }) {
  const [st, setSt] = useState(null)
  const [err, setErr] = useState('')
  const [acc, setAcc] = useState(null)
  const [tab, setTab] = useState('overview')
  const [agentPick, setAgentPick] = useState(null)   // the platforms the agent opens with (null = the settings' defaults)
  const openAgent = useCallback((platforms = null) => { setAgentPick(platforms); setTab('agent') }, [])
  const [busy, setBusy] = useState({})          // { [platform]: 'gen' | 'pub' }
  const [toast, setToast] = useState('')
  const toastT = useRef(null)
  const say = useCallback(m => { setToast(m); clearTimeout(toastT.current); toastT.current = setTimeout(() => setToast(''), 4200) }, [])
  const load = useCallback(async () => {
    try {
      const r = await api(`mkt-state?id=${encodeURIComponent(propertyId)}`)
      // an answer without the property's details (an old server, a refusal) must never take the page down
      if (!r?.property || !Array.isArray(r?.sheet?.rows)) throw new Error(r?.error || 'השרת לא החזיר את פרטי הנכס')
      setSt({ docs: {}, history: [], ...r, sheet: { images: [], ...r.sheet } }); setErr('')
    } catch (e) { setErr(e.message) }
  }, [propertyId])
  useEffect(() => { load(); api('mkt-accounts').then(setAcc).catch(() => setAcc({ error: true })) }, [load])
  useEffect(() => { const k = e => { if (e.key === 'Escape' && !document.querySelector('.mc-dlg2')) onClose() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [onClose])

  const setDoc = (platform, doc) => setSt(s => ({ ...s, docs: { ...s.docs, [platform]: doc }, overview: countOverview({ ...s.docs, [platform]: doc }) }))
  const generate = async (platform, fresh = false) => {
    setBusy(b => ({ ...b, [platform]: 'gen' }))
    try { const r = await api('mkt-generate', { method: 'POST', body: JSON.stringify({ id: propertyId, platform, fresh }) }); setDoc(platform, r.doc) }
    catch (e) { say(`${PLATFORMS.find(p => p.id === platform)?.he}: ${e.message}`) }
    finally { setBusy(b => { const n = { ...b }; delete n[platform]; return n }) }
  }
  const generateAll = () => Promise.all(PLATFORMS.filter(p => !st.docs[p.id]?.content).map(p => generate(p.id)))
  const record = entry => setSt(s => ({ ...s, history: [entry, ...(s.history || [])] }))
  // with the price or without it — saved on the property's marketing settings; the checks come back recomputed
  const [priceBusy, setPriceBusy] = useState(false)
  const setPrice = async v => {
    setPriceBusy(true)
    try { await api('mkt-settings', { method: 'POST', body: JSON.stringify({ id: propertyId, settings: { ...(st.settings || {}), showPrice: v } }) }); await load(); say(v === 'hide' ? 'נבחר: בלי מחיר. כל הטקסטים ייבדקו שהמחיר לא מופיע בהם.' : 'נבחר: עם מחיר.') }
    catch (e) { say(e.message) } finally { setPriceBusy(false) }
  }

  if (err && !st) return <Shell onClose={onClose}><div className="mc-empty">לא הצלחנו לטעון את הנכס: {err} <button className="mc-btn" onClick={load}>ניסיון חוזר</button></div></Shell>
  if (!st) return <Shell onClose={onClose}><div className="mc-empty" role="status">טוען את מרכז השיווק…</div></Shell>
  const p = st.property, sheet = st.sheet
  const price = sheet.rows.find(r => r.key === 'price')?.value || ''
  const pinfo = st.price || priceInfo(st.settings || {}, p)
  const conflicts = priceConflicts(st, pinfo)
  const dealIssues = PLATFORMS.filter(x => st.docs?.[x.id]?.content && dealCheck(x.id, st.docs[x.id].content, p).missing.length > 0).map(x => x.id)
  const fixDealAll = async () => {
    for (const id of dealIssues) {
      try { const r = await api('mkt-save', { method: 'POST', body: JSON.stringify({ id: p.id, platform: id, patch: { content: addDeal(id, st.docs[id].content, p) } }) }); setDoc(id, r.doc) } catch {}
    }
    say(`נוסף "${dealCheck('site', {}, p).he}" לפתיחה ב-${dealIssues.length} פלטפורמות`)
  }
  const showBar = tab === 'overview' || PLATFORMS.some(pl => pl.id === tab)
  return (
    <Shell onClose={onClose} head={
      <div className="mc-hd">
        {sheet.images[0] ? <img src={thumb(sheet.images[0], 160)} alt=""/> : <div className="mc-hd-ph"><BIcon name="home" size={22}/></div>}
        <div style={{ minWidth: 0 }}>
          <div className="mc-hd-t">{p.title || 'נכס'}</div>
          <div className="mc-hd-s">{[p.street, p.location].filter(Boolean).join(', ')}{price ? ` · ${price}` : ''} · {sheet.published ? 'באוויר באתר' : 'מוסתר באתר'}</div>
        </div>
      </div>}>
      <nav className="mc-nav" aria-label="פלטפורמות">
        <button className={tab === 'overview' ? 'on' : ''} onClick={() => setTab('overview')}><BIcon name="grid" size={16}/><span>סקירה</span></button>
        <button className={`pa-nav${tab === 'agent' ? ' on' : ''}`} onClick={() => openAgent(null)}><BIcon name="robot" size={16}/><span>פרסום בעזרת סוכן</span></button>
        {PLATFORMS.map(pl => { const d = st.docs[pl.id] || {}; const stt = busy[pl.id] === 'gen' ? 'generating' : d.status || (d.content ? 'draft' : 'none')
          return <button key={pl.id} className={tab === pl.id ? 'on' : ''} onClick={() => setTab(pl.id)}><PIcon id={pl.id}/><span>{pl.short}</span><i className={`mc-dot ${STATUS[stt]?.tone}`} title={STATUS[stt]?.he}/></button> })}
        <button className={tab === 'history' ? 'on' : ''} onClick={() => setTab('history')}><BIcon name="clock" size={16}/><span>היסטוריה{st.history?.length ? ` (${st.history.length})` : ''}</span></button>
        <button className={tab === 'settings' ? 'on' : ''} onClick={() => setTab('settings')}><BIcon name="sliders" size={16}/><span>סגנון כתיבה</span></button>
      </nav>
      <div className="mc-main">
        {showBar && (
          <div className="mc-pricebar">
            <PriceChoice info={pinfo} value={pinfo.chosen} onChange={setPrice} busy={priceBusy} compact/>
            {tab === 'overview' && dealIssues.length > 0 && (
              <div className="mc-note bad mc-deal" style={{ margin: '8px 0 0' }}>
                <BIcon name="alert" size={15}/>
                <div>לא כתוב בפתיחה שהנכס {dealCheck('site', {}, p).he} ב: {dealIssues.map(id => PLATFORMS.find(x => x.id === id)?.he).join(', ')}. <button className="mc-btn sm" onClick={fixDealAll}>הוספה בכולן</button></div>
              </div>
            )}
            {tab === 'overview' && conflicts.length > 0 && (
              <div className="mc-note bad" style={{ margin: '8px 0 0' }}>
                {pinfo.mode === 'hide' ? 'המחיר עדיין כתוב בטקסט של' : 'כתוב "מחיר בפנייה" בטקסט של'} {conflicts.map(id => PLATFORMS.find(x => x.id === id)?.he).join(', ')}.
                {st.ai && <> <button className="mc-btn sm" onClick={() => Promise.all(conflicts.map(id => generate(id)))} disabled={Object.values(busy).includes('gen')}><BIcon name="refresh" size={13}/>{Object.values(busy).includes('gen') ? 'כותבים…' : `כתיבה מחדש ${pinfo.mode === 'hide' ? 'בלי' : 'עם'} מחיר`}</button></>}
              </div>
            )}
          </div>
        )}
        {tab === 'overview' && <Overview st={st} acc={acc} busy={busy} onOpen={setTab} onGenerateAll={generateAll} onEditProperty={onEditProperty} onAgent={() => openAgent(null)}/>}
        {tab === 'agent' && <PublishAgent key={(agentPick || []).join(',')} propertyId={propertyId} preselect={agentPick} kit={AGENT_KIT} say={say} onChanged={load} onOpenTab={setTab}/>}
        {tab === 'history' && <History list={st.history || []}/>}
        {tab === 'settings' && <Settings st={st} onSaved={s => { setSt(x => ({ ...x, settings: s })); say('ההגדרות נשמרו. "יצירה מחדש" בכל פלטפורמה תכתוב לפיהן.') }}/>}
        {PLATFORMS.some(pl => pl.id === tab) && (
          <Platform key={tab} pl={PLATFORMS.find(x => x.id === tab)} st={st} acc={acc} busy={busy[tab]} say={say}
            pinfo={pinfo} conflict={conflicts.includes(tab)} onPickPrice={setPrice} onAgent={() => openAgent([tab])} onGenerate={fresh => generate(tab, fresh)} onDoc={d => setDoc(tab, d)} onRecord={record}
            onApplySite={onApplySite} onPublishSite={() => { onPublishSite?.(); say('הנכס עולה לאתר…'); setTimeout(load, 3000) }} onHideSite={() => { onHideSite?.(); say('הנכס מוסתר מהאתר…'); setTimeout(load, 3000) }}/>
        )}
      </div>
      {toast && <div className="mc-toast" role="status">{toast}</div>}
    </Shell>
  )
}

function Shell({ children, onClose, head }) {
  return createPortal(
    <div className="mc-root" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <style>{CSS + PA_CSS}</style>
      <div className="mc-dlg" role="dialog" aria-modal="true" aria-label="שיווק ופרסום">
        <div className="mc-top">
          <div className="mc-top-l"><span className="mc-kicker">שיווק ופרסום</span>{head}</div>
          <button className="mc-x" onClick={onClose} aria-label="סגירה"><BIcon name="x" size={16}/></button>
        </div>
        <div className="mc-body">{children}</div>
      </div>
    </div>, document.body)
}

function Overview({ st, acc, busy, onOpen, onGenerateAll, onEditProperty, onAgent }) {
  const o = st.overview, sheet = st.sheet
  const missingDocs = PLATFORMS.filter(p => !st.docs[p.id]?.content).length
  const anyBusy = Object.values(busy).includes('gen')
  return (
    <div className="mc-pad">
      <div className="mc-agent-bar">
        <span className="pa-badge"><BIcon name="robot" size={18}/></span>
        <div style={{ flex: 1, minWidth: 0 }}><b>פרסום בעזרת סוכן</b><div className="mc-sub">הסוכן מכין, מפרסם בכל הפלטפורמות שתבחרו, מאמת שהפוסט באמת עלה ומדווח — אחרי האישור שלכם.</div></div>
        <button className="mc-btn pri" onClick={onAgent}><BIcon name="robot" size={15}/>פרסום בעזרת סוכן</button>
      </div>
      <div className="mc-kpis">
        <div><b>{PLATFORMS.length - o.none}</b><span>פלטפורמות עם תוכן</span></div>
        <div className="g"><b>{o.published}</b><span>פורסמו בפועל</span></div>
        <div className="a"><b>{o.approval}</b><span>ממתינות לאישור</span></div>
        <div className="a"><b>{o.manual}</b><span>דורשות פרסום ידני</span></div>
        <div><b style={{ fontSize: 15 }}>{o.last ? when(o.last) : 'עוד לא'}</b><span>פרסום אחרון</span></div>
      </div>
      {!st.ai && <div className="mc-note bad">הכתיבה האוטומטית צריכה את <b>ANTHROPIC_API_KEY</b> ב-Vercel. עד אז אפשר לכתוב ולערוך ידנית בכל פלטפורמה.</div>}
      {sheet.missing.length > 0 && (
        <div className="mc-note">
          <b>חסרים בנכס פרטים שהיו משפרים את התוכן:</b> {sheet.missing.join(' · ')}. התוכן לא ממציא אותם.
          {onEditProperty && <> <button className="mc-link" onClick={onEditProperty}>השלמה באשף</button></>}
        </div>
      )}
      <div className="mc-row" style={{ justifyContent: 'space-between' }}>
        <h3 className="mc-h">איפה הנכס עומד</h3>
        {missingDocs > 0 && st.ai && <button className="mc-btn pri" onClick={onGenerateAll} disabled={anyBusy}><BIcon name="spark" size={15}/>{anyBusy ? 'כותבים…' : `יצירת כל הטיוטות (${missingDocs})`}</button>}
      </div>
      <div className="mc-table" role="table">
        {PLATFORMS.map(pl => {
          const d = st.docs[pl.id] || {}
          const stt = busy[pl.id] === 'gen' ? 'generating' : d.status || (d.content ? (pl.mode === 'manual' ? 'manual' : 'draft') : 'none')
          const direct = acc?.canPublish?.[pl.id]
          return (
            <button key={pl.id} className="mc-tr" role="row" onClick={() => onOpen(pl.id)}>
              <span className="mc-td pl"><PIcon id={pl.id} size={18}/> {pl.he}</span>
              <span className="mc-td"><span className={`mc-pill ${STATUS[stt].tone}`}>{STATUS[stt].he}</span></span>
              <span className="mc-td mute">{pl.mode === 'native' ? 'עמוד הנכס באתר' : pl.mode === 'manual' ? 'העתקה + פתיחה בפלטפורמה' : !acc ? 'בודקים חיבור…' : direct ? 'פרסום ישיר מכאן' : 'פרסום ישיר (צריך חיבור)'}</span>
              <span className="mc-td mute">{d.publishedAt ? `פורסם ${when(d.publishedAt)}` : d.updatedAt ? `עודכן ${when(d.updatedAt)}` : ''}</span>
              <span className="mc-td end"><BIcon name="chevronLeft" size={15}/></span>
            </button>
          )
        })}
      </div>
      <div style={{ marginBottom: 18 }}><WaCatalogCard propertyId={st.property?.id}/></div>
      <div style={{ marginBottom: 18 }}><h3 style={{ margin: '0 0 10px', fontSize: 15 }}>המודעות של הנכס ומה הן מביאות</h3><Suspense fallback={null}><AdsTab propertyId={String(st.property?.id || '')}/></Suspense></div>
      <Accounts acc={acc}/>
    </div>
  )
}

function Accounts({ acc }) {
  if (!acc) return <div className="mc-note">בודקים את החשבונות המחוברים (עד חצי דקה)…</div>
  if (acc.error) return <div className="mc-note bad">לא הצלחנו לבדוק את החשבונות המחוברים.</div>
  const m = acc.meta || {}
  const rows = [
    ['fb_page', 'עמוד הפייסבוק', m.pages?.filter(p => !p.error).map(p => p.name).join(', ') || 'אין עמוד מחובר', acc.canPublish?.fb_page, m.missing?.fb_page],
    ['instagram', 'Instagram עסקי', m.instagram?.map(i => `@${i.username}`).join(', ') || 'אין חשבון מקושר לעמוד', acc.canPublish?.instagram, m.missing?.instagram],
    ['whatsapp', 'WhatsApp (Green API)', acc.whatsapp?.configured ? 'הקו של המשרד' : 'לא מוגדר', acc.canPublish?.whatsapp, []],
    ['site', 'אתר אפיק הנחל', 'מחובר (המערכת עצמה)', true, []],
    ['gbp', 'Google Business Profile', 'לא מחובר — דורש אישור גישה ל-API מ-Google', false, []],
    ['yad2', 'יד2', 'אין API ציבורי לפרסום', false, []],
    ['fb_market', 'Facebook Marketplace', 'אין API לפרסום נדל"ן', false, []],
  ]
  return (
    <div className="mc-acc">
      <h3 className="mc-h">חשבונות מחוברים</h3>
      {rows.map(([id, name, who, ok, miss]) => (
        <div key={id} className="mc-acc-r">
          <PIcon id={id} size={18}/>
          <div style={{ flex: 1, minWidth: 0 }}><b>{name}</b><div className="mc-sub">{who}</div>
            {miss?.length > 0 && <div className="mc-sub bad">חסרה הרשאה לפרסום: {miss.join(', ')}. <a href="/admin-panel/connections" target="_blank" rel="noopener" style={{ fontWeight: 700, color: 'var(--au-brand-text)' }}>איך מחברים, שלב אחרי שלב</a></div>}</div>
          <span className={`mc-pill ${ok ? 'green' : id === 'gbp' || id === 'yad2' || id === 'fb_market' ? 'mute' : 'amber'}`}>{ok ? 'פרסום ישיר' : id === 'gbp' || id === 'yad2' || id === 'fb_market' ? 'ידני' : 'לא מוכן'}</span>
        </div>
      ))}
      <div className="mc-sub" style={{ marginTop: 8 }}><a href="/admin-panel/connections" target="_blank" rel="noopener" style={{ fontWeight: 700, color: 'var(--au-brand-text)' }}>כל החיבורים והשלבים לחיבור במסך "חיבורים"</a> · הטוקנים נשמרים רק בשרת (Vercel / מסד הנתונים), אף פעם לא בדפדפן. לא מבקשים כאן סיסמאות.</div>
    </div>
  )
}

function Platform({ pl, st, acc, busy, say, pinfo, conflict, onPickPrice, onAgent, onGenerate, onDoc, onRecord, onApplySite, onPublishSite, onHideSite }) {
  const doc = st.docs[pl.id] || {}
  const sheet = st.sheet, p = st.property
  const [content, setContent] = useState(doc.content || null)
  const [variant, setVariant] = useState(pl.id === 'fb_page' ? (doc.variant ?? 0) : pl.id === 'instagram' ? 'feed' : pl.id === 'whatsapp' ? 'new' : 0)
  const [saving, setSaving] = useState('')
  const [media, setMedia] = useState(() => doc.media?.length ? doc.media : suggestPhotos(sheet.images, photoCats(st.photoTags, sheet.images), pl.id))
  const [pubOpen, setPubOpen] = useState(false)
  const timer = useRef(null)
  useEffect(() => { setContent(doc.content || null) }, [doc.content])
  const link = sheet.published ? adLink(sheet.link, pl.id, p.id) : ''   // the ad's tracking link where a link can be clicked (lib/ads.js)
  const text = content ? fullText(pl.id, content, { variant, link }) : ''
  const deal = content ? dealCheck(pl.id, content, p) : null
  const fixDeal = async () => {
    const next = addDeal(pl.id, content, p)
    setContent(next); clearTimeout(timer.current)
    try { const r = await api('mkt-save', { method: 'POST', body: JSON.stringify({ id: p.id, platform: pl.id, patch: { content: next } }) }); onDoc(r.doc); say(`נוסף "${deal.he}" לפתיחה`) } catch (e) { say(`השמירה נכשלה: ${e.message}`) }
  }

  const edit = (path, value) => {
    const next = setPath(content, path, value)
    setContent(next); setSaving('…')
    clearTimeout(timer.current)
    timer.current = setTimeout(async () => {
      try { const r = await api('mkt-save', { method: 'POST', body: JSON.stringify({ id: p.id, platform: pl.id, patch: { content: next, minor: true } }) }); onDoc(r.doc); setSaving('נשמר') }
      catch (e) { setSaving(''); say(`השמירה נכשלה: ${e.message}`) }
    }, 900)
  }
  const saveMedia = async list => { setMedia(list); try { const r = await api('mkt-save', { method: 'POST', body: JSON.stringify({ id: p.id, platform: pl.id, patch: { media: list } }) }); onDoc(r.doc) } catch {} }
  const copy = async (t, what) => say((await copyText(t)) ? `${what} הועתק` : 'ההעתקה נכשלה')
  const dlImages = async () => {
    if (!media.length) return say('לא נבחרו תמונות')
    say(`מכינים ZIP עם ${media.length} תמונות…`)
    try { await downloadZip(safeName(`${p.title || 'נכס'} - ${pl.short}`), media.map((u, i) => ({ path: `${String(i + 1).padStart(2, '0')}.${(/\.(png|webp|jpe?g)(\?|$)/i.exec(u)?.[1] || 'jpg').toLowerCase()}`, url: u }))) }
    catch (e) { say(`ההורדה נכשלה: ${e.message}`) }
  }
  const markPublished = async () => {
    const url = window.prompt('קישור למודעה שפורסמה (לא חובה):', '') ?? null
    if (url === null) return
    try { const r = await api('mkt-mark', { method: 'POST', body: JSON.stringify({ id: p.id, platform: pl.id, url, text }) }); onRecord(r.entry); onDoc({ ...doc, content, status: 'published', publishedAt: r.entry.at, liveUrl: url }); say('סומן כפורסם') } catch (e) { say(e.message) }
  }
  const useAngle = async a => {
    const next = angleToContent(pl.id, a, content || {})
    setContent(next)
    if (pl.id === 'fb_page') setVariant(0)
    if (pl.id === 'instagram') setVariant('feed')
    if (pl.id === 'whatsapp') setVariant('new')
    try { const r = await api('mkt-save', { method: 'POST', body: JSON.stringify({ id: p.id, platform: pl.id, patch: { content: next, ...(pl.id === 'fb_page' ? { variant: 0 } : {}) } }) }); onDoc(r.doc); say(`"${a.label}" הוא עכשיו הטקסט הראשי (הקודם נשמר בגרסאות)`); window.scrollTo?.({ top: 0, behavior: 'smooth' }) }
    catch (e) { say(`השמירה נכשלה: ${e.message}`) }
  }
  const fields = pl.id === 'fb_page' ? fbFields(variant) : pl.id === 'instagram' ? (IG_FIELDS[variant] || []) : FIELDS[pl.id] || []
  const checks = doc.checks || {}
  const direct = acc?.canPublish?.[pl.id]

  return (
    <div className="mc-pf">
      <div className="mc-pf-head">
        <div className="mc-row" style={{ gap: 10, minWidth: 0 }}>
          <PIcon id={pl.id} size={22}/>
          <div style={{ minWidth: 0 }}>
            <div className="mc-pf-t">{pl.he}</div>
            <div className="mc-sub">{pl.mode === 'native' ? 'עמוד הנכס באתר אפיק הנחל' : direct ? 'אפשר לפרסם ישירות מכאן' : pl.mode === 'manual' ? 'פרסום ידני: מעתיקים ומדביקים בפלטפורמה' : 'פרסום ישיר כשהחיבור יאושר; עד אז מעתיקים'}{saving ? ` · ${saving}` : ''}</div>
          </div>
        </div>
        <div className="mc-row">
          <button className="mc-btn" onClick={onAgent} title="הסוכן מכין, מפרסם ומאמת את הפלטפורמה הזו"><BIcon name="robot" size={15}/>פרסום בעזרת סוכן</button>
          {content && st.ai && <button className="mc-btn" onClick={() => onGenerate(true)} disabled={!!busy}><BIcon name="refresh" size={14}/>{busy === 'gen' ? 'כותבים…' : 'גרסה אחרת'}</button>}
          {doc.versions?.length > 0 && <Versions doc={doc} onRestore={async i => { const r = await api('mkt-save', { method: 'POST', body: JSON.stringify({ id: p.id, platform: pl.id, patch: { restore: i } }) }); onDoc(r.doc); say('הגרסה שוחזרה') }}/>}
        </div>
      </div>
      {pl.why && <div className="mc-note">{pl.why}</div>}
      {!content ? (
        <div className="mc-gen">
          <PIcon id={pl.id} size={34}/>
          <p>עוד אין תוכן ל{pl.he}. הכתיבה מתבססת רק על פרטי הנכס ({sheet.rows.length} פרטים, {sheet.images.length} תמונות).</p>
          {st.ai ? <button className="mc-btn pri" onClick={() => onGenerate(false)} disabled={!!busy}><BIcon name="spark" size={15}/>{busy === 'gen' ? 'כותבים… (עד דקה)' : `כתיבת תוכן ל${pl.short}`}</button>
            : <button className="mc-btn" onClick={() => { const empty = { fb_market: { title: '', description: '' }, yad2: { title: '', description: '' }, site: { headline: '', lead: '', description: '', highlights: [], seoTitle: '', seoDescription: '' }, gbp: { title: '', text: '', cta: 'LEARN_MORE' }, fb_page: { versions: [{ style: 'direct', hook: '', body: '', highlights: [], cta: '', hashtags: [] }] }, instagram: { feed: { hook: '', caption: '', hashtags: [] }, reel: { idea: '', hook: '', voiceover: '', onScreen: [], caption: '', hashtags: [] }, stories: [] }, whatsapp: { messages: [{ kind: 'new', text: '' }] } }[pl.id]; setContent(empty) }}>כתיבה ידנית</button>}
          {doc.error && <div className="mc-note bad">{doc.error}</div>}
        </div>
      ) : (
        <>
          {conflict && (
            <div className="mc-note bad">
              <b>{pinfo.mode === 'hide' ? `בחרתם לפרסם בלי מחיר, אבל המחיר כתוב בטקסט${checks.price?.length ? ` (${checks.price.join(', ')})` : ''}.` : 'בחרתם לפרסם עם מחיר, אבל בטקסט כתוב "מחיר בפנייה".'}</b> אפשר לתקן ביד, או{st.ai ? <> <button className="mc-btn sm" onClick={() => onGenerate(false)} disabled={!!busy}>{busy === 'gen' ? 'כותבים…' : `לכתוב מחדש ${pinfo.mode === 'hide' ? 'בלי' : 'עם'} מחיר`}</button></> : ' לכתוב מחדש'}. עד אז אי אפשר לפרסם מכאן.
            </div>
          )}
          {deal && !deal.ok && (
            <div className="mc-note bad mc-deal" role="alert">
              <BIcon name="alert" size={15}/>
              <div>
                {deal.missing.length > 0 && <div><b>לא כתוב בפתיחה שהנכס {deal.he}</b> ({deal.missing.join(', ')}). כך לא יגיעו שאלות לא ברורות. <button className="mc-btn sm" onClick={fixDeal}>הוספת "{deal.he}" לפתיחה</button></div>}
                {deal.wrong.length > 0 && <div><b>בטקסט כתוב "{deal.wrong.join('", "')}", אבל הנכס {deal.he}.</b> תקנו ביד{st.ai ? <>, או <button className="mc-btn sm" onClick={() => onGenerate(false)} disabled={!!busy}>{busy === 'gen' ? 'כותבים…' : 'כתיבה מחדש'}</button></> : ''}.</div>}
              </div>
            </div>
          )}
          {(checks.numbers?.length > 0 || checks.cliches?.length > 0) && (
            <div className="mc-note bad">
              {checks.numbers?.length > 0 && <div><b>מספרים שלא מופיעים בפרטי הנכס:</b> {checks.numbers.join(', ')} — בדקו לפני פרסום.</div>}
              {checks.cliches?.length > 0 && <div><b>ביטויים שעדיף להחליף:</b> {checks.cliches.join(', ')}</div>}
            </div>
          )}
          {pl.id === 'fb_page' && <Seg value={variant} onChange={v => { setVariant(v); api('mkt-save', { method: 'POST', body: JSON.stringify({ id: p.id, platform: pl.id, patch: { variant: v } }) }).catch(() => {}) }} options={(content.versions || []).map((v, i) => [i, FB_STYLE_HE[v.style] || `גרסה ${i + 1}`])}/>}
          {pl.id === 'instagram' && <Seg value={variant} onChange={setVariant} options={[['feed', 'פוסט בפיד'], ['reel', 'Reels'], ['stories', 'Stories']]}/>}
          {pl.id === 'whatsapp' && <Seg value={variant} onChange={setVariant} options={(content.messages || []).filter(m => m.text).map(m => [m.kind, WA_KIND_HE[m.kind] || m.kind])}/>}
          <div className="mc-split">
            <div className="mc-edit">
              {(pl.id === 'fb_market' || pl.id === 'yad2') && <FieldTable rows={pl.id === 'yad2' ? yad2Fields(asAdvertised(p, pinfo.mode)) : marketplaceFields(asAdvertised(p, pinfo.mode))} onCopy={copy}/>}
              {pl.id === 'whatsapp' ? (
                <Field label="ההודעה" rows={8} value={(content.messages || []).find(m => m.kind === variant)?.text || ''} onChange={v => edit('messages', (content.messages || []).map(m => (m.kind === variant ? { ...m, text: v } : m)))} onCopy={t => copy(t.replace(/\{link\}/g, link), 'ההודעה')}/>
              ) : pl.id === 'instagram' && variant === 'stories' ? (
                (content.stories || []).map((s, i) => <Field key={i} label={`שקופית ${i + 1} · תמונה: ${s.photo || 'כללי'}`} rows={2} value={s.text} onChange={v => edit(`stories.${i}.text`, v)} onCopy={t => copy(t, 'הטקסט')}/>)
              ) : fields.map(([path, label, rows, kind]) => (
                <Field key={path} label={label} rows={rows} value={toField(getPath(content, path), kind)} onChange={v => edit(path, fromField(v, kind))} onCopy={t => copy(t, label)}/>
              ))}
            </div>
            <div className="mc-prev">
              <Preview pl={pl.id} content={content} variant={variant} text={text} media={media} p={asAdvertised(p, pinfo.mode)} link={link}/>
            </div>
          </div>
          <MediaPicker images={sheet.images} media={media} onChange={saveMedia} max={{ gbp: 1, whatsapp: 1 }[pl.id] || 20}/>
          <div className="mc-actions">
            <button className="mc-btn pri" onClick={() => copy(text + (pl.id === 'fb_market' ? `\n\n${OFFICE.name} · ${OFFICE.phone}` : ''), 'כל התוכן')}><BIcon name="copy" size={15}/>העתקת כל התוכן</button>
            {pl.id === 'fb_page' || pl.id === 'instagram' ? <button className="mc-btn" onClick={() => copy(toField(pl.id === 'fb_page' ? content.versions?.[variant]?.hashtags : content[variant === 'reel' ? 'reel' : 'feed']?.hashtags, 'tags'), 'ההאשטגים')}>האשטגים</button> : null}
            <button className="mc-btn" onClick={() => copy(`${OFFICE.name} · ${OFFICE.phone}${link ? `\n${link}` : ''}`, 'פרטי הקשר')}>פרטי קשר</button>
            <button className="mc-btn" onClick={dlImages}><BIcon name="download" size={14}/>הורדת {media.length} תמונות</button>
            <span style={{ flex: 1 }}/>
            {pl.open && <a className="mc-btn" href={pl.open} target="_blank" rel="noopener noreferrer"><BIcon name="external" size={14}/>פתיחת {pl.short}</a>}
            {pl.mode === 'manual' && <button className="mc-btn" onClick={markPublished}><BIcon name="checkCircle" size={14}/>סימון כפורסם</button>}
            {(pl.id === 'fb_page' || pl.id === 'instagram') && <button className="mc-btn go" onClick={() => setPubOpen(true)} disabled={!direct} title={direct ? '' : 'חסרה הרשאה — ראו "חשבונות מחוברים" בסקירה'}><BIcon name="send" size={14}/>פרסום עכשיו</button>}
            {(pl.id === 'fb_page' || pl.id === 'instagram') && !direct && <button className="mc-btn" onClick={markPublished}>פרסמתי ידנית</button>}
            {pl.id === 'whatsapp' && <button className="mc-btn go" onClick={() => setPubOpen(true)}><BIcon name="send" size={14}/>שליחה</button>}
            {pl.id === 'site' && <SiteActions p={p} content={content} sheet={sheet} onApplySite={onApplySite} onPublishSite={onPublishSite} onHideSite={onHideSite} onRecord={onRecord} say={say}/>}
          </div>
          <Angles pl={pl} p={p} doc={doc} ai={st.ai} link={link} say={say} onDoc={onDoc} onUse={useAngle}/>
          {doc.liveUrl && <div className="mc-sub" style={{ marginTop: 8 }}>הפרסום החי: <a href={doc.liveUrl} target="_blank" rel="noopener noreferrer">{doc.liveUrl}</a></div>}
        </>
      )}
      {pubOpen && <PublishDialog pl={pl} p={p} text={text} media={media} acc={acc} pinfo={pinfo} conflict={conflict} onPickPrice={onPickPrice} onClose={() => setPubOpen(false)} say={say}
        onDone={(entry, ok, url) => { onRecord(entry); if (ok && entry.action !== 'test') onDoc({ ...doc, content, status: 'published', publishedAt: entry.at, liveUrl: url || doc.liveUrl }) }}/>}
    </div>
  )
}
const photoCats = (tags, images) => { const out = {}; for (const u of images) { const c = tags?.[fileKey(u)]; if (c) out[u] = c } return out }

// "עוד דרכים להציג את הנכס" — editorial angles (lib/marketing.js ANGLES): the same facts told from another side, each with an
// editor's note on why it fits this property; copy one, make it the main text, ask for another wording, or remove it.
function Angles({ pl, p, doc, ai, link, say, onDoc, onUse }) {
  const items = doc.angles?.items || []
  const [busy, setBusy] = useState('')
  const [open, setOpen] = useState({})
  const [editing, setEditing] = useState('')
  const [draft, setDraft] = useState(null)
  const left = ANGLES.filter(a => !items.some(x => x.angle === a.id))
  const run = async (mode, angle = '') => {
    setBusy(angle || mode)
    try { const r = await api('mkt-angles', { method: 'POST', body: JSON.stringify({ id: p.id, platform: pl.id, mode, angle }) }); onDoc(r.doc); if (r.note) say(r.note) }
    catch (e) { say(`הכתיבה נכשלה: ${e.message}`) } finally { setBusy('') }
  }
  const saveItems = async list => { try { const r = await api('mkt-save', { method: 'POST', body: JSON.stringify({ id: p.id, platform: pl.id, patch: { angles: list } }) }); onDoc(r.doc) } catch (e) { say(`השמירה נכשלה: ${e.message}`) } }
  const copy = async a => say((await copyText(angleText(a, { link }))) ? `"${a.label}" הועתק` : 'ההעתקה נכשלה')
  return (
    <section className="mc-ang" aria-label="עוד דרכים להציג את הנכס">
      <div className="mc-row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h3 className="mc-h" style={{ margin: '0 0 2px' }}>עוד דרכים להציג את הנכס</h3>
          <div className="mc-sub">כל זווית היא החלטת עריכה: אותן עובדות, מצד אחר, עם הסבר למה היא מתאימה לנכס הזה. בוחרים, עורכים, מעתיקים — או הופכים לטקסט הראשי.</div>
        </div>
        {items.length > 0 && ai && (
          <div className="mc-row">
            {left.length > 0 && <button className="mc-btn" onClick={() => run('more')} disabled={!!busy}><BIcon name="plus" size={14}/>{busy === 'more' ? 'כותבים…' : `עוד ${left.length} זוויות`}</button>}
            <button className="mc-btn" onClick={() => run('new')} disabled={!!busy}><BIcon name="refresh" size={14}/>{busy === 'new' ? 'כותבים…' : 'הכנה מחדש'}</button>
          </div>
        )}
      </div>
      {!items.length && (
        <div className="mc-ang-empty">
          <div className="mc-ang-list">{ANGLES.map(a => <span key={a.id} className="mc-ang-tag" title={a.hint}>{a.he}</span>)}</div>
          {ai ? <button className="mc-btn pri" onClick={() => run('new')} disabled={!!busy}><BIcon name="spark" size={15}/>{busy ? 'העורך כותב… (עד דקה)' : `הכנת 5 זוויות ל${pl.short}`}</button>
            : <div className="mc-sub">כתיבה אוטומטית צריכה את ANTHROPIC_API_KEY ב-Vercel.</div>}
        </div>
      )}
      {items.length > 0 && (
        <div className="mc-ang-grid">
          {items.map(a => {
            const t = angleText(a, { link }), long = t.length > 420, isOpen = open[a.angle]
            const ed = editing === a.angle
            return (
              <article key={a.angle} className="mc-ang-card">
                <div className="mc-row" style={{ gap: 6, flexWrap: 'wrap' }}>
                  <b className="mc-ang-t">{a.label}</b>
                  <span className="mc-ang-tag">{angleOf(a.angle)?.he}</span>
                  {a.audience && <span className="mc-ang-tag aud">{a.audience}</span>}
                </div>
                {a.why && <div className="mc-ang-why"><BIcon name="idea" size={13}/><span><b>הערת עורך:</b> {a.why}</span></div>}
                {a.checks?.deal && !a.checks.deal.ok && <div className="mc-ang-warn">{a.checks.deal.wrong?.length ? `כתוב "${a.checks.deal.wrong.join('", "')}", אבל הנכס ${a.checks.deal.he}.` : `לא כתוב בפתיחה שהנכס ${a.checks.deal.he}.`}</div>}
                {(a.checks?.numbers?.length > 0 || a.checks?.cliches?.length > 0) && <div className="mc-ang-warn">{a.checks.numbers?.length > 0 && <>מספרים שלא בפרטי הנכס: {a.checks.numbers.join(', ')}. </>}{a.checks.cliches?.length > 0 && <>לשקול להחליף: {a.checks.cliches.join(', ')}</>}</div>}
                {ed ? (
                  <div className="mc-ang-ed">
                    <label>שורת פתיחה<input value={draft.hook} onChange={e => setDraft({ ...draft, hook: e.target.value })}/></label>
                    <label>הטקסט<textarea rows={8} value={draft.body} onChange={e => setDraft({ ...draft, body: e.target.value })}/></label>
                    <label>הנעה לפעולה<input value={draft.cta} onChange={e => setDraft({ ...draft, cta: e.target.value })}/></label>
                    <div className="mc-row"><button className="mc-btn pri" onClick={() => { saveItems(items.map(x => (x.angle === a.angle ? { ...x, ...draft } : x))); setEditing('') }}>שמירה</button><button className="mc-btn" onClick={() => setEditing('')}>ביטול</button></div>
                  </div>
                ) : (
                  <div className={`mc-ang-text${long && !isOpen ? ' clip' : ''}`} dir="auto">{t}</div>
                )}
                {!ed && long && <button className="mc-link" onClick={() => setOpen(o => ({ ...o, [a.angle]: !isOpen }))}>{isOpen ? 'פחות' : 'הצגת הכל'}</button>}
                {!ed && (
                  <div className="mc-ang-acts">
                    <button className="mc-btn sm pri" onClick={() => onUse(a)}><BIcon name="checkCircle" size={13}/>לטקסט הראשי</button>
                    <button className="mc-btn sm" onClick={() => copy(a)}><BIcon name="copy" size={13}/>העתקה</button>
                    <button className="mc-btn sm" onClick={() => { setDraft({ hook: a.hook, body: a.body, cta: a.cta }); setEditing(a.angle) }}><BIcon name="pencil" size={13}/>עריכה</button>
                    {ai && <button className="mc-btn sm" onClick={() => run('one', a.angle)} disabled={!!busy}><BIcon name="refresh" size={13}/>{busy === a.angle ? 'כותבים…' : 'ניסוח אחר'}</button>}
                    <button className="mc-btn sm ghost" aria-label={`הסרת ${a.label}`} title="הסרה" onClick={() => saveItems(items.filter(x => x.angle !== a.angle))}><BIcon name="x" size={13}/></button>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
function Seg({ value, onChange, options }) {
  if (!options.length) return null
  return <div className="mc-seg" role="tablist">{options.map(([v, l]) => <button key={v} role="tab" aria-selected={value === v} onClick={() => onChange(v)}>{l}</button>)}</div>
}
function Field({ label, rows, value, onChange, onCopy }) {
  return (
    <label className="mc-field">
      <span className="mc-field-h"><span>{label}</span><span className="mc-count">{String(value || '').length} תווים</span>
        <button type="button" className="mc-mini" onClick={e => { e.preventDefault(); onCopy(value) }}><BIcon name="copy" size={12}/>העתקה</button></span>
      {rows <= 1 ? <input value={value} onChange={e => onChange(e.target.value)} dir="auto"/> : <textarea rows={rows} value={value} onChange={e => onChange(e.target.value)} dir="auto"/>}
    </label>
  )
}
function FieldTable({ rows, onCopy }) {
  return (
    <div className="mc-ft">
      <div className="mc-field-h"><span>השדות בטופס (מהנתונים של הנכס)</span></div>
      {rows.map(([k, v]) => <div key={k} className="mc-ft-r"><span>{k}</span><b dir="auto">{v}</b><button className="mc-mini" onClick={() => onCopy(v, k)} aria-label={`העתקת ${k}`}><BIcon name="copy" size={12}/></button></div>)}
    </div>
  )
}
function Versions({ doc, onRestore }) {
  const [open, setOpen] = useState(false)
  return (
    <span style={{ position: 'relative' }}>
      <button className="mc-btn" onClick={() => setOpen(o => !o)} aria-expanded={open}><BIcon name="undo" size={14}/>גרסאות ({doc.versions.length})</button>
      {open && <div className="mc-menu" role="menu">{doc.versions.map((v, i) => <button key={i} role="menuitem" onClick={() => { setOpen(false); onRestore(i) }}>{when(v.at)} · {v.by === 'ai' ? 'נכתב אוטומטית' : 'נערך ידנית'}</button>)}</div>}
    </span>
  )
}
// The photos of one platform, in the order they go out (2026-12-08 — the office: "edit and arrange the photos, accessible,
// drag and drop"): the chosen photos are a sortable grid (drag with the mouse, hold on a phone, Space + arrows on the keyboard,
// or the ‹ › buttons), the first is the main one; the property's other photos sit under it — a click or a drag into the grid
// adds one. Every change is saved at once (onChange → mkt-save) and the preview follows the same order.
const DND_SAY = {
  draggable: 'להזזת תמונה: רווח כדי להרים, חיצים כדי להזיז, רווח כדי להניח, Escape לביטול.',
}
function photoNo(media, id) { const i = media.indexOf(String(id)); return i >= 0 ? i + 1 : 0 }
function SortPhoto({ u, i, n, onMove, onMain, onRemove }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: u })
  return (
    <li ref={setNodeRef} className={`mc-sp${i === 0 ? ' main' : ''}${isDragging ? ' drag' : ''}`} style={{ transform: DndCSS.Transform.toString(transform), transition }}>
      <div className="mc-sp-img" {...attributes} {...listeners} aria-roledescription="תמונה שאפשר להזיז" aria-label={`תמונה ${i + 1} מתוך ${n}${i === 0 ? ', התמונה הראשית' : ''}. ${DND_SAY.draggable}`}>
        <img src={thumb(u, 260)} alt="" loading="lazy" draggable={false}/>
        <b className="mc-sp-no">{i + 1}</b>
        {i === 0 && <span className="mc-sp-tag"><BIcon name="star" size={11}/>ראשית</span>}
        <span className="mc-sp-grip" aria-hidden="true"><BIcon name="grid" size={13}/></span>
      </div>
      <div className="mc-sp-bar">
        <button type="button" onClick={() => onMove(i, i - 1)} disabled={i === 0} aria-label={`הקדמת תמונה ${i + 1}`} title="מקום אחד קדימה"><BIcon name="chevronRight" size={14}/></button>
        {i > 0
          ? <button type="button" className="txt" onClick={() => onMain(i)} aria-label={`תמונה ${i + 1} תהיה הראשית`} title="לתמונה הראשית"><BIcon name="star" size={13}/>לראשית</button>
          : <span className="mc-sp-first" aria-hidden="true"/>}
        <button type="button" onClick={() => onMove(i, i + 1)} disabled={i === n - 1} aria-label={`הזזת תמונה ${i + 1} אחורה`} title="מקום אחד אחורה"><BIcon name="chevronLeft" size={14}/></button>
        <button type="button" className="rm" onClick={() => onRemove(i)} aria-label={`הוצאת תמונה ${i + 1} מהפרסום`} title="להוציא מהפרסום"><BIcon name="x" size={13}/></button>
      </div>
    </li>
  )
}
function PoolPhoto({ u, full, onAdd }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `pool:${u}`, disabled: full })
  return (
    <li ref={setNodeRef} className={`mc-pp${isDragging ? ' drag' : ''}`}>
      <button type="button" {...attributes} {...listeners} onClick={() => !full && onAdd(u)} disabled={full} aria-label={full ? 'הגעתם למספר התמונות המרבי' : 'הוספת התמונה לפרסום'} title={full ? 'הגעתם למקסימום' : 'הוספה לפרסום (או גררו למעלה)'}>
        <img src={thumb(u, 200)} alt="" loading="lazy" draggable={false}/>
        {!full && <span className="mc-pp-add"><BIcon name="plus" size={14}/></span>}
      </button>
    </li>
  )
}
function SelectedZone({ children, empty }) {
  const { setNodeRef, isOver } = useDroppable({ id: 'mc-sel-zone' })
  return <ol ref={setNodeRef} className={`mc-sgrid${isOver ? ' over' : ''}${empty ? ' empty' : ''}`}>{children}</ol>
}
function MediaPicker({ images: all, media, onChange, max }) {
  const images = useMemo(() => [...new Set(all || [])], [all])   // one photo once: the order list is keyed by its URL
  const [live, setLive] = useState('')
  const [dragId, setDragId] = useState(null)
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),   // phones: hold a photo to drag it, a swipe still scrolls
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }))
  if (!images.length) return <div className="mc-note">אין לנכס תמונות. מוסיפים אותן באשף (שלב "מדיה").</div>
  const chosen = media.filter(u => images.includes(u))
  const pool = images.filter(u => !chosen.includes(u))
  const full = chosen.length >= max
  const set = (list, msg) => { onChange(list); if (msg) setLive(msg) }
  const move = (from, to) => { if (to < 0 || to >= chosen.length || from === to) return; set(arrayMove(chosen, from, to), `תמונה הועברה למקום ${to + 1} מתוך ${chosen.length}`) }
  const main = i => set([chosen[i], ...chosen.filter((_, k) => k !== i)], 'התמונה היא עכשיו הראשית')
  const remove = i => set(chosen.filter((_, k) => k !== i), `התמונה הוצאה מהפרסום · נשארו ${chosen.length - 1}`)
  const add = (u, at = chosen.length) => { if (full || chosen.includes(u)) return; const next = [...chosen]; next.splice(at, 0, u); set(next, `התמונה נוספה במקום ${at + 1}`) }
  const onEnd = ({ active, over }) => {
    setDragId(null)
    if (!over) return
    const a = String(active.id), o = String(over.id)
    if (a.startsWith('pool:')) { const u = a.slice(5); const at = o === 'mc-sel-zone' ? chosen.length : chosen.indexOf(o); if (at >= 0 || o === 'mc-sel-zone') add(u, at < 0 ? chosen.length : at); return }
    const from = chosen.indexOf(a), to = chosen.indexOf(o)
    if (from >= 0 && to >= 0) move(from, to)
  }
  const announcements = {
    onDragStart: ({ active }) => String(active.id).startsWith('pool:') ? 'הרמתם תמונה מהתמונות הנוספות' : `הרמתם את תמונה ${photoNo(chosen, active.id)}`,
    onDragOver: ({ active, over }) => over ? (String(over.id) === 'mc-sel-zone' ? 'מעל התמונות לפרסום' : `מעל מקום ${photoNo(chosen, over.id)}`) : 'מחוץ לרשימה',
    onDragEnd: ({ over }) => over ? 'התמונה הונחה' : 'ההזזה בוטלה',
    onDragCancel: () => 'ההזזה בוטלה',
  }
  const dragUrl = dragId ? (String(dragId).startsWith('pool:') ? String(dragId).slice(5) : String(dragId)) : null
  return (
    <div className="mc-media">
      <div className="mc-field-h"><span>תמונות לפלטפורמה הזו <span className="mc-count">{chosen.length} מתוך {Math.min(max, images.length)} · גררו לשינוי הסדר · הראשונה = תמונה ראשית</span></span>
        {max > 1 && <button type="button" className="mc-mini" onClick={() => set(images.slice(0, max), 'כל התמונות נבחרו, בסדר של האתר')}>כל התמונות</button>}
        <button type="button" className="mc-mini" onClick={() => set([], 'כל התמונות הוצאו')} disabled={!chosen.length}>ניקוי</button></div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} accessibility={{ announcements, screenReaderInstructions: DND_SAY }}
        onDragStart={e => setDragId(e.active.id)} onDragCancel={() => setDragId(null)} onDragEnd={onEnd}>
        <SortableContext items={chosen} strategy={rectSortingStrategy}>
          <SelectedZone empty={!chosen.length}>
            {chosen.length ? chosen.map((u, i) => <SortPhoto key={u} u={u} i={i} n={chosen.length} onMove={move} onMain={main} onRemove={remove}/>)
              : <li className="mc-sgrid-empty">לא נבחרו תמונות. לחצו על תמונה למטה, או גררו אותה לכאן.</li>}
          </SelectedZone>
        </SortableContext>
        {pool.length > 0 && <>
          <div className="mc-pool-h">תמונות נוספות של הנכס ({pool.length}){full ? ` · הגעתם למקסימום (${max}) — הוציאו תמונה כדי להוסיף אחרת` : ' · לחיצה או גרירה למעלה מוסיפה'}</div>
          <ul className="mc-pool">{pool.map(u => <PoolPhoto key={u} u={u} full={full} onAdd={add}/>)}</ul>
        </>}
        {createPortal(<DragOverlay dropAnimation={null}>{dragUrl ? <div className="mc-sp-ghost"><img src={thumb(dragUrl, 260)} alt=""/></div> : null}</DragOverlay>, document.body)}
      </DndContext>
      <div className="mc-sr" role="status" aria-live="polite">{live}</div>
    </div>
  )
}
function Preview({ pl, content, variant, text, media, p, link }) {
  const img = media[0]
  if (pl === 'whatsapp') return <div className="mc-wa"><div className="mc-wa-b">{img && <img src={thumb(img, 480)} alt=""/>}<div style={{ whiteSpace: 'pre-wrap' }} dir="auto">{text}</div><span className="mc-wa-t">12:00 ✓✓</span></div></div>
  if (pl === 'instagram') {
    if (variant === 'stories') return <div className="mc-stories">{(content.stories || []).map((s, i) => <div key={i} className="mc-story"><img src={media[i] ? thumb(media[i], 300) : img ? thumb(img, 300) : ''} alt=""/><span>{s.text}</span></div>)}</div>
    if (variant === 'reel') { const r = content.reel || {}; return <div className="mc-card"><div className="mc-reel">{img && <img src={thumb(img, 400)} alt=""/>}<span>{r.hook}</span></div><div className="mc-card-t"><b>תסריט:</b> {r.voiceover}</div></div> }
    return <div className="mc-card"><div className="mc-card-h"><span className="mc-av">AH</span><b>afik.hanahal</b></div>{img && <img className="mc-card-img sq" src={thumb(img, 600)} alt=""/>}<div className="mc-card-t" dir="auto">{text}</div></div>
  }
  if (pl === 'fb_page') return <div className="mc-card"><div className="mc-card-h"><span className="mc-av">AH</span><div><b>אפיק הנחל</b><div className="mc-sub">עכשיו · 🌐</div></div></div><div className="mc-card-t" dir="auto">{text}</div>{media.length > 0 && <div className={`mc-grid g${Math.min(media.length, 4)}`}>{media.slice(0, 4).map(u => <img key={u} src={thumb(u, 400)} alt=""/>)}</div>}</div>
  if (pl === 'fb_market' || pl === 'yad2') return <div className="mc-card">{img && <img className="mc-card-img" src={thumb(img, 600)} alt=""/>}<div className="mc-card-t"><b style={{ fontSize: 16 }}>{content.title}</b><div className="mc-price">{p.price ? `₪${Number(p.price).toLocaleString('he-IL')}` : 'מחיר בפנייה'}</div><div className="mc-sub">{[p.neighborhood, p.location].filter(Boolean).join(', ')}</div><div style={{ whiteSpace: 'pre-wrap', marginTop: 8 }} dir="auto">{content.description}</div></div></div>
  if (pl === 'gbp') return <div className="mc-card">{img && <img className="mc-card-img" src={thumb(img, 600)} alt=""/>}<div className="mc-card-t"><b>{content.title}</b><div style={{ whiteSpace: 'pre-wrap', marginTop: 6 }}>{content.text}</div><span className="mc-gbtn">{content.cta === 'CALL' ? 'התקשרו' : 'מידע נוסף'}</span></div></div>
  if (pl === 'site') return <div className="mc-card"><div className="mc-sub" style={{ padding: '8px 12px' }}>{link || 'afikhanahal.co.il/p/…'}</div>{img && <img className="mc-card-img" src={thumb(img, 600)} alt=""/>}<div className="mc-card-t"><b style={{ fontSize: 17 }}>{content.headline}</b><p>{content.lead}</p><ul>{(content.highlights || []).map(h => <li key={h}>{h}</li>)}</ul></div><div className="mc-serp"><span className="t">{content.seoTitle}</span><span className="d">{content.seoDescription}</span></div></div>
  return null
}

function SiteActions({ p, content, sheet, onApplySite, onPublishSite, onHideSite, onRecord, say }) {
  const [confirm, setConfirm] = useState(false)
  const apply = async () => {
    setConfirm(false)
    const description = [content.lead, content.description].filter(Boolean).join('\n\n')
    try {
      await onApplySite?.({ description })
      const r = await api('mkt-log', { method: 'POST', body: JSON.stringify({ id: p.id, platform: 'site', action: 'apply', status: 'published', text: description, url: sheet.link }) })
      onRecord(r.entry); say('התיאור עודכן בעמוד הנכס באתר')
    } catch (e) { say(`העדכון נכשל: ${e.message}`) }
  }
  return (
    <>
      <a className="mc-btn" href={sheet.link} target="_blank" rel="noopener noreferrer"><BIcon name="external" size={14}/>העמוד באתר</a>
      {sheet.published ? <button className="mc-btn" onClick={() => onHideSite?.()}>הסתרה מהאתר</button> : <button className="mc-btn" onClick={() => onPublishSite?.()}>פרסום באתר</button>}
      <button className="mc-btn go" onClick={() => setConfirm(true)}><BIcon name="checkCircle" size={14}/>עדכון התיאור באתר</button>
      {confirm && (
        <div className="mc-dlg2-bg" onMouseDown={e => { if (e.target === e.currentTarget) setConfirm(false) }}>
          <div className="mc-dlg2" role="dialog" aria-modal="true" aria-label="עדכון התיאור באתר">
            <h3 className="mc-h">להחליף את התיאור בעמוד הנכס?</h3>
            <div className="mc-cmp"><div><span className="mc-sub">עכשיו באתר</span><p dir="auto">{p.description || '(ריק)'}</p></div><div><span className="mc-sub">החדש</span><p dir="auto">{[content.lead, content.description].filter(Boolean).join('\n\n')}</p></div></div>
            <div className="mc-sub">התיאור הקודם לא נמחק: אפשר לחזור אליו מהגרסאות של האשף / מההיסטוריה כאן.</div>
            <div className="mc-row" style={{ justifyContent: 'flex-end', marginTop: 12 }}><button className="mc-btn" onClick={() => setConfirm(false)}>ביטול</button><button className="mc-btn go" onClick={apply}>כן, לעדכן</button></div>
          </div>
        </div>
      )}
    </>
  )
}

function PublishDialog({ pl, p, text, media, acc, pinfo, conflict, onPickPrice, onClose, onDone, say }) {
  const [body, setBody] = useState(text)
  const [to, setTo] = useState('')
  const [busy, setBusy] = useState(false)
  const [res, setRes] = useState(null)
  const wa = pl.id === 'whatsapp'
  const send = async (extra = {}) => {
    setBusy(true); setRes(null)
    try {
      const r = await api('mkt-publish', { method: 'POST', body: JSON.stringify({ id: p.id, platform: pl.id, text: body, media: wa ? media.slice(0, 1) : media.slice(0, 10), ...extra }) })
      setRes({ ok: true, url: r.url, msg: wa ? (extra.test ? 'הודעת הבדיקה נשלחה לקו של המשרד' : 'ההודעה נשלחה') : `פורסם${r.page ? ` בעמוד ${r.page}` : r.account ? ` ב-@${r.account}` : ''}` })
      onDone({ at: new Date().toISOString(), platform: pl.id, action: extra.test ? 'test' : wa ? 'send' : 'publish', status: wa ? 'sent' : 'published', text: body, url: r.url || '' }, true, r.url)
    } catch (e) {
      setRes({ ok: false, msg: e.message })
      onDone({ at: new Date().toISOString(), platform: pl.id, action: 'publish', status: 'failed', text: body, error: e.message }, false)
    } finally { setBusy(false) }
  }
  const page = acc?.meta?.pages?.find(x => !x.error)
  const dl = dealText(String(body || '').replace(/https?:\/\/\S+/g, ''), p, { anywhere: wa })
  const dealBad = !dl.ok || dl.wrong.length > 0
  return (
    <div className="mc-dlg2-bg" onMouseDown={e => { if (e.target === e.currentTarget && !busy) onClose() }}>
      <div className="mc-dlg2" role="dialog" aria-modal="true" aria-label={`פרסום ב${pl.he}`}>
        <h3 className="mc-h">{wa ? 'שליחה בוואטסאפ' : `פרסום ב${pl.he}`}</h3>
        <div className="mc-sub">{wa ? 'קודם הודעת בדיקה לקו של המשרד, ואז למספר. הפצה רחבה = לשונית "שליחות מרובות" באוטומציות.' : pl.id === 'fb_page' ? `יפורסם עכשיו בעמוד ${page?.name || ''}, עם ${media.length} תמונות.` : `יפורסם עכשיו ב-@${acc?.meta?.instagram?.[0]?.username || ''}, ${media.length > 1 ? `קרוסלה של ${Math.min(media.length, 10)} תמונות` : 'תמונה אחת'}.`}</div>
        <div style={{ margin: '10px 0' }}><PriceChoice info={pinfo} value={pinfo?.chosen} onChange={onPickPrice} compact/></div>
        {conflict && <div className="mc-note bad">{pinfo?.mode === 'hide' ? 'המחיר כתוב בטקסט, ובחרתם בלי מחיר' : 'בטקסט כתוב "מחיר בפנייה", ובחרתם עם מחיר'} — סגרו את החלון ותקנו את הטקסט קודם.</div>}
        {dealBad && <div className="mc-note bad">{dl.wrong.length ? `בטקסט כתוב "${dl.wrong.join('", "')}", אבל הנכס ${dl.he}.` : `כתבו בפתיחה שהנכס ${dl.he}, כדי שלא יגיעו שאלות לא ברורות.`}</div>}
        <textarea className="mc-ta" rows={10} value={body} onChange={e => setBody(e.target.value)} dir="auto"/>
        {wa && <input className="mc-in" placeholder="מספר טלפון (05X…)" value={to} onChange={e => setTo(e.target.value)} inputMode="tel" dir="ltr"/>}
        {res && <div className={`mc-note ${res.ok ? 'ok' : 'bad'}`}>{res.msg}{res.url && <> · <a href={res.url} target="_blank" rel="noopener noreferrer">לפרסום החי</a></>}</div>}
        <div className="mc-row" style={{ justifyContent: 'flex-end', marginTop: 12 }}>
          <button className="mc-btn" onClick={onClose} disabled={busy}>{res?.ok ? 'סגירה' : 'ביטול'}</button>
          {wa ? <>
            <button className="mc-btn" onClick={() => send({ test: true })} disabled={busy}>{busy ? 'שולח…' : 'הודעת בדיקה למשרד'}</button>
            <button className="mc-btn go" onClick={() => send({ to })} disabled={busy || !pinfo?.chosen || conflict || dealBad || to.replace(/\D/g, '').length < 9}>שליחה למספר</button>
          </> : !res?.ok && <button className="mc-btn go" onClick={() => send()} disabled={busy || !pinfo?.chosen || conflict || dealBad} title={!pinfo?.chosen ? 'בחרו קודם עם מחיר או בלי מחיר' : ''}>{busy ? 'מפרסם…' : 'כן, לפרסם עכשיו'}</button>}
        </div>
      </div>
    </div>
  )
}

function History({ list }) {
  if (!list.length) return <div className="mc-pad"><div className="mc-empty">עוד אין פרסומים לנכס הזה. כל פרסום, שליחה או סימון ידני יופיעו כאן.</div></div>
  const label = { published: 'פורסם', failed: 'נכשל', 'manual-published': 'פורסם ידנית', sent: 'נשלח', note: 'עודכן' }
  return (
    <div className="mc-pad">
      <h3 className="mc-h">היסטוריית פרסומים</h3>
      <div className="mc-hist">{list.map(h => (
        <details key={h.id} className="mc-hi">
          <summary><PIcon id={h.platform}/><b>{PLATFORMS.find(x => x.id === h.platform)?.he || h.platform}</b>
            <span className={`mc-pill ${h.status === 'failed' ? 'red' : h.status === 'manual-published' ? 'amber' : 'green'}`}>{h.action === 'test' ? 'בדיקה' : label[h.status] || h.status}</span>
            <span className="mc-sub">{when(h.at)}{h.media?.length ? ` · ${h.media.length} תמונות` : ''}</span>
            {h.url && <a href={h.url} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}>לפרסום</a>}</summary>
          {h.error && <div className="mc-note bad">{h.error}</div>}
          <pre dir="auto">{h.text}</pre>
          <button className="mc-mini" onClick={() => copyText(h.text)}><BIcon name="copy" size={12}/>העתקה לשימוש חוזר</button>
        </details>
      ))}</div>
    </div>
  )
}

function Settings({ st, onSaved }) {
  const [s, setS] = useState(st.settings)
  const [busy, setBusy] = useState(false)
  const set = (k, v) => setS(x => ({ ...x, [k]: v }))
  const save = async () => { setBusy(true); try { const r = await api('mkt-settings', { method: 'POST', body: JSON.stringify({ id: st.property.id, settings: { ...s, showPrice: st.settings?.showPrice || '' } }) }); onSaved(r.settings) } finally { setBusy(false) } }
  return (
    <div className="mc-pad" style={{ maxWidth: 760 }}>
      <h3 className="mc-h">איך לכתוב על הנכס הזה</h3>
      <div className="mc-sub" style={{ marginBottom: 12 }}>ההנחיות האלה נכנסות לכל כתיבה של הנכס. העובדות תמיד מגיעות רק מפרטי הנכס.</div>
      <div className="mc-lbl">טון</div><Seg value={s.style} onChange={v => set('style', v)} options={STYLE_OPTIONS}/>
      <div className="mc-lbl">קהל יעד</div><Seg value={s.audience} onChange={v => set('audience', v)} options={[['', 'לפי סוג הנכס'], ...AUDIENCE_OPTIONS]}/>
      <div className="mc-lbl">רמת יוקרה</div><Seg value={s.luxury} onChange={v => set('luxury', v)} options={[[1, 'פשוט ונגיש'], [2, 'מקצועי'], [3, 'יוקרתי']]}/>
      {[['message', 'המסר המרכזי', 'למשל: הכניסה מיידית והמחיר מתחת לשוק'], ['highlights', 'יתרונות שחשוב להדגיש', 'למשל: מרפסת 18 מ"ר, יחידת הורים'], ['cta', 'הנעה לפעולה', 'למשל: תיאום סיור עוד השבוע'], ['avoid', 'מילים להימנע מהן', 'מופרדות בפסיק']].map(([k, l, ph]) => (
        <label key={k} className="mc-field"><span className="mc-field-h"><span>{l}</span></span><input value={s[k]} placeholder={ph} onChange={e => set(k, e.target.value)}/></label>
      ))}
      <button className="mc-btn pri" onClick={save} disabled={busy}>{busy ? 'שומר…' : 'שמירה'}</button>
    </div>
  )
}

/** the platforms whose text contradicts the price choice (the price written while "without", or "מחיר בפנייה" while "with") */
function priceConflicts(st, pinfo) {
  return PLATFORMS.map(pl => pl.id).filter(id => {
    const d = st.docs?.[id]
    if (!d?.content || id === 'site') return false
    if (pinfo.mode === 'hide') return (d.checks?.price || []).length > 0
    return /מחיר בפנייה/.test(fullText(id, d.content, {}))
  })
}
const AGENT_KIT = { api, PIcon, when, copyText, Seg }
const CSS = `
.mc-pricebar{padding:14px 24px 0}
@media (max-width:640px){.mc-pricebar{padding:12px 14px 0}}
.mc-agent-bar{display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:12px 14px;margin-bottom:14px;border:1px solid rgba(var(--brand-rgb,47,58,143),.22);background:rgba(var(--brand-rgb,47,58,143),.05);border-radius:14px;font-size:14px}
.mc-root{position:fixed;inset:0;z-index:2600;display:flex;align-items:center;justify-content:center;padding:16px;direction:rtl;background:var(--au-overlay,rgba(27,24,20,.34));font-family:Rubik,Heebo,sans-serif;color:var(--au-text,#1B1E33)}
.mc-dlg{width:min(1500px,100%);height:min(960px,calc(100dvh - 32px));display:flex;flex-direction:column;background:var(--au-s2,#fff);border:1px solid var(--au-s2-line,rgba(46,40,32,.14));border-radius:18px;box-shadow:var(--au-shadow2,0 24px 60px rgba(40,32,20,.16));overflow:hidden}
.mc-top{display:flex;align-items:center;gap:12px;padding:12px 18px;border-bottom:1px solid var(--au-line,rgba(46,40,32,.1))}
.mc-top-l{flex:1;min-width:0}
.mc-kicker{font-size:11.5px;font-weight:700;letter-spacing:.04em;color:var(--au-accent,#80613A)}
.mc-hd{display:flex;gap:12px;align-items:center;margin-top:4px}
.mc-hd img,.mc-hd-ph{width:56px;height:42px;border-radius:8px;object-fit:cover;background:rgba(var(--ov,46,40,32),.06);display:grid;place-items:center;flex:0 0 auto}
.mc-hd-t{font-size:17px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mc-hd-s,.mc-sub{font-size:12.8px;color:var(--au-text3,rgba(27,30,51,.58));line-height:1.55}
.mc-sub.bad{color:var(--au-red-text,#9E3A33)}
.mc-x{width:40px;height:40px;border-radius:10px;border:1px solid var(--au-line2,rgba(46,40,32,.17));background:transparent;color:inherit;cursor:pointer;display:grid;place-items:center;min-height:0}
.mc-body{flex:1;min-height:0;display:grid;grid-template-columns:210px minmax(0,1fr)}
.mc-nav{display:flex;flex-direction:column;gap:2px;padding:12px 10px;background:var(--au-bg,#F6F4EF);border-inline-end:1px solid var(--au-line,rgba(46,40,32,.1));overflow:auto}
.mc-nav button{display:flex;align-items:center;gap:10px;min-height:42px;padding:0 12px;border:0;border-radius:10px;background:transparent;color:var(--au-text2,rgba(27,30,51,.74));font:inherit;font-size:14px;cursor:pointer;text-align:start}
.mc-nav button span{flex:1}
.mc-nav button:hover{background:rgba(var(--ov,46,40,32),.05)}
.mc-nav button.on{background:var(--au-s2,#fff);color:var(--au-text,#1B1E33);font-weight:700;box-shadow:0 0 0 1px var(--au-line,rgba(46,40,32,.1))}
.mc-y2{display:inline-grid;place-items:center;min-width:22px;height:18px;padding:0 3px;border-radius:5px;background:#FF7100;color:#fff;font-weight:800;line-height:1}
.mc-dot{width:8px;height:8px;border-radius:50%;background:rgba(var(--ink,27,30,51),.2);flex:0 0 auto}
.mc-dot.brand{background:var(--au-brand,#2F3A8F)}.mc-dot.green{background:#2F8A5F}.mc-dot.amber{background:#C08A2E}.mc-dot.red{background:#B4453F}
.mc-main{min-height:0;overflow:auto}
.mc-pad{padding:20px 24px 30px}
.mc-empty{padding:60px 20px;text-align:center;color:var(--au-text3);font-size:14.5px;line-height:1.7}
.mc-kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin-bottom:16px}
.mc-kpis>div{border:1px solid var(--au-line,rgba(46,40,32,.1));border-radius:12px;padding:12px 14px;background:var(--au-s1,#fff)}
.mc-kpis b{display:block;font-size:22px;font-weight:700}.mc-kpis span{font-size:12.5px;color:var(--au-text3)}
.mc-kpis .g b{color:var(--au-green-text,#2A7A52)}.mc-kpis .a b{color:var(--au-amber-text,#8A5A12)}
.mc-note{border:1px solid rgba(192,138,46,.35);background:rgba(192,138,46,.07);border-radius:11px;padding:10px 14px;margin:0 0 12px;font-size:13.5px;line-height:1.6}
.mc-note.bad{border-color:rgba(180,69,63,.35);background:rgba(180,69,63,.06)}
.mc-note.ok{border-color:rgba(47,138,95,.35);background:rgba(47,138,95,.07)}
.mc-note a{color:var(--au-brand-text,#2A3383)}
.mc-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.mc-h{font-size:15.5px;font-weight:700;margin:6px 0 10px}
.mc-ang{margin-top:22px;padding-top:18px;border-top:1px solid var(--au-line,rgba(46,40,32,.12))}
.mc-ang-empty{display:flex;flex-direction:column;align-items:flex-start;gap:12px;margin-top:12px;padding:16px;border:1px dashed var(--au-line2,rgba(46,40,32,.2));border-radius:14px}
.mc-ang-list{display:flex;flex-wrap:wrap;gap:6px}
.mc-ang-tag{display:inline-flex;align-items:center;font-size:11.5px;font-weight:700;padding:3px 9px;border-radius:999px;background:rgba(var(--brand-rgb,47,58,143),.08);color:var(--au-brand-text,#2F3A8F);white-space:nowrap}
.mc-ang-tag.aud{background:rgba(var(--ov,0,0,0),.05);color:var(--au-text2,#555)}
.mc-ang-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr));gap:12px;margin-top:14px}
.mc-ang-card{display:flex;flex-direction:column;gap:9px;border:1px solid var(--au-line,rgba(46,40,32,.14));border-radius:14px;padding:14px;background:var(--au-card,#fff);min-width:0}
.mc-ang-t{font-size:15px}
.mc-ang-why{display:flex;gap:7px;align-items:flex-start;font-size:12.8px;line-height:1.55;color:var(--au-text2,#555);background:rgba(var(--ov,0,0,0),.035);border-radius:9px;padding:8px 10px}
.mc-ang-why svg{flex:none;margin-top:3px;color:var(--au-accent,#80613A)}
.mc-ang-warn{font-size:12.3px;color:#8A6114;background:rgba(192,138,46,.09);border-radius:8px;padding:6px 9px}
.mc-ang-text{white-space:pre-wrap;font-size:14px;line-height:1.65;color:var(--au-text,#1B1E33);overflow-wrap:anywhere}
.mc-ang-text.clip{max-height:11.5em;overflow:hidden;-webkit-mask-image:linear-gradient(#000 70%,transparent);mask-image:linear-gradient(#000 70%,transparent)}
.mc-ang-acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:auto}
.mc-btn.sm{min-height:32px;padding:0 10px;font-size:12.5px}
.mc-btn.ghost{border-color:transparent}
.mc-ang-ed{display:flex;flex-direction:column;gap:8px}
.mc-ang-ed label{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:700;color:var(--au-text3,#777)}
.mc-ang-ed input,.mc-ang-ed textarea{font:inherit;font-size:14px;font-weight:400;border:1px solid var(--au-line2,rgba(46,40,32,.2));border-radius:9px;padding:8px 10px;background:var(--au-bg,#fff);color:var(--au-text,#1B1E33);min-height:0}
html[data-admin-theme=dark] .mc-ang-warn{color:#E2B864}
.mc-btn{display:inline-flex;align-items:center;gap:7px;min-height:38px;padding:0 14px;border-radius:10px;border:1px solid var(--au-line2,rgba(46,40,32,.17));background:transparent;color:var(--au-text,#1B1E33);font:inherit;font-size:13.5px;font-weight:600;cursor:pointer;text-decoration:none;white-space:nowrap}
.mc-btn:hover{background:rgba(var(--ov,46,40,32),.05)}
.mc-btn.pri{background:var(--au-brand,#2F3A8F);border-color:var(--au-brand,#2F3A8F);color:#fff}
.mc-btn.go{background:#2F8A5F;border-color:#2F8A5F;color:#fff}
.mc-btn[disabled]{opacity:.5;cursor:default}
.mc-mini:disabled{opacity:.4;cursor:default}
.mc-link,.mc-mini{background:none;border:0;color:var(--au-brand-text,#2A3383);font:inherit;font-size:12.5px;cursor:pointer;display:inline-flex;align-items:center;gap:4px;min-height:0;padding:2px 4px}
.mc-link{text-decoration:underline;font-size:13.5px}
.mc-table{border:1px solid var(--au-line,rgba(46,40,32,.1));border-radius:12px;overflow:hidden;margin-bottom:18px}
.mc-tr{display:grid;grid-template-columns:minmax(170px,1.3fr) 150px minmax(0,1.4fr) 150px 30px;align-items:center;gap:10px;width:100%;min-height:52px;padding:0 14px;border:0;border-bottom:1px solid var(--au-divider,rgba(46,40,32,.07));background:var(--au-s1,#fff);color:inherit;font:inherit;font-size:13.5px;text-align:start;cursor:pointer}
.mc-tr:last-child{border-bottom:0}.mc-tr:hover{background:rgba(var(--ov,46,40,32),.03)}
.mc-td.pl{display:flex;align-items:center;gap:9px;font-weight:600}.mc-td.mute{color:var(--au-text3)}.mc-td.end{color:var(--au-text3)}
.mc-pill{display:inline-flex;align-items:center;min-height:24px;padding:0 10px;border-radius:999px;font-size:12px;font-weight:600;white-space:nowrap;background:rgba(var(--ink,27,30,51),.06);color:var(--au-text2)}
.mc-pill.brand{background:rgba(var(--brand-rgb,47,58,143),.1);color:var(--au-brand-text,#2A3383)}.mc-pill.green{background:rgba(47,138,95,.1);color:var(--au-green-text,#2A7A52)}
.mc-pill.amber{background:rgba(192,138,46,.12);color:var(--au-amber-text,#8A5A12)}.mc-pill.red{background:rgba(180,69,63,.1);color:var(--au-red-text,#9E3A33)}
.mc-acc{border:1px solid var(--au-line,rgba(46,40,32,.1));border-radius:12px;padding:12px 16px 14px;background:var(--au-s1,#fff)}
.mc-acc-r{display:flex;gap:12px;align-items:center;padding:9px 0;border-bottom:1px solid var(--au-divider,rgba(46,40,32,.07))}.mc-acc-r:last-of-type{border-bottom:0}
.mc-pf{padding:16px 22px 28px}
.mc-pf-head{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px}
.mc-pf-t{font-size:17px;font-weight:700}
.mc-gen{display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;padding:48px 16px;border:1px dashed var(--au-line2);border-radius:14px}
.mc-gen p{max-width:460px;color:var(--au-text2);line-height:1.6;margin:0}
.mc-seg{display:inline-flex;gap:2px;padding:3px;border-radius:11px;background:rgba(var(--ink,27,30,51),.06);margin:0 0 12px;flex-wrap:wrap}
.mc-seg button{min-height:34px;padding:0 13px;border:0;border-radius:9px;background:transparent;color:var(--au-text2);font:inherit;font-size:13px;font-weight:600;cursor:pointer}
.mc-seg button[aria-selected="true"]{background:var(--au-s2,#fff);color:var(--au-text);box-shadow:0 1px 2px rgba(40,32,20,.1)}
.mc-split{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(300px,.85fr);gap:18px;align-items:start}
.mc-field{display:block;margin-bottom:12px}
.mc-field-h{display:flex;align-items:center;gap:8px;font-size:12.8px;font-weight:600;color:var(--au-text2);margin-bottom:5px}
.mc-field-h>span:first-child{flex:1}.mc-count{font-weight:400;color:var(--au-text3);font-size:11.5px}
.mc-field input,.mc-field textarea,.mc-ta,.mc-in{width:100%;box-sizing:border-box;border:1px solid var(--au-line2,rgba(46,40,32,.17));border-radius:10px;background:var(--au-input,#fff);color:var(--au-text);font:inherit;font-size:14.5px;line-height:1.6;padding:9px 12px;resize:vertical}
.mc-field input:focus,.mc-field textarea:focus,.mc-ta:focus,.mc-in:focus{outline:none;border-color:var(--au-brand,#2F3A8F);box-shadow:0 0 0 3px rgba(var(--brand-rgb,47,58,143),.15)}
.mc-in{margin-top:10px}
.mc-ft{border:1px solid var(--au-line);border-radius:11px;padding:10px 12px;margin-bottom:14px;background:var(--au-s3,#F9F7F2)}
.mc-ft-r{display:grid;grid-template-columns:130px minmax(0,1fr) auto;gap:8px;align-items:center;padding:5px 0;font-size:13.5px;border-bottom:1px solid var(--au-divider)}.mc-ft-r:last-child{border-bottom:0}
.mc-ft-r span{color:var(--au-text3)}.mc-ft-r b{font-weight:600}
.mc-prev{position:sticky;top:0}
.mc-card{border:1px solid var(--au-line);border-radius:12px;background:#fff;color:#1c1e21;overflow:hidden;font-size:14px;line-height:1.55}
.mc-card-h{display:flex;gap:9px;align-items:center;padding:10px 12px}
.mc-av{width:34px;height:34px;border-radius:50%;background:#2F3A8F;color:#fff;display:grid;place-items:center;font-size:12px;font-weight:700}
.mc-card-t{padding:10px 12px 12px;white-space:pre-wrap}
.mc-card-img{width:100%;aspect-ratio:4/3;object-fit:cover;display:block}.mc-card-img.sq{aspect-ratio:1/1}
.mc-card .mc-sub{color:#65676b}
.mc-price{font-weight:700;font-size:15px;margin-top:2px}
.mc-grid{display:grid;gap:2px}.mc-grid img{width:100%;height:100%;object-fit:cover;aspect-ratio:1/1}
.mc-grid.g1{grid-template-columns:1fr}.mc-grid.g1 img{aspect-ratio:4/3}.mc-grid.g2,.mc-grid.g4{grid-template-columns:1fr 1fr}.mc-grid.g3{grid-template-columns:2fr 1fr}
.mc-wa{background:#EFEAE2;border-radius:12px;padding:14px;min-height:200px}
.mc-wa-b{background:#D9FDD3;border-radius:10px 0 10px 10px;padding:6px 8px 4px;max-width:88%;margin-inline-start:auto;font-size:14px;line-height:1.5;color:#111b21;position:relative}
.mc-wa-b img{width:100%;border-radius:7px;margin-bottom:6px}
.mc-wa-t{display:block;text-align:left;font-size:11px;color:#667781}
.mc-stories{display:flex;gap:8px;overflow:auto;padding-bottom:4px}
.mc-story{position:relative;flex:0 0 120px;aspect-ratio:9/16;border-radius:10px;overflow:hidden;background:#222}
.mc-story img{width:100%;height:100%;object-fit:cover;opacity:.75}
.mc-story span{position:absolute;inset-inline:8px;bottom:12px;color:#fff;font-weight:700;font-size:12.5px;line-height:1.35;text-shadow:0 1px 4px rgba(0,0,0,.6)}
.mc-reel{position:relative;aspect-ratio:9/16;max-height:360px;margin:0 auto;background:#111}
.mc-reel img{width:100%;height:100%;object-fit:cover;opacity:.8}
.mc-reel span{position:absolute;inset-inline:14px;top:40%;color:#fff;font-weight:800;font-size:17px;text-align:center;text-shadow:0 2px 6px rgba(0,0,0,.6)}
.mc-gbtn{display:inline-block;margin-top:10px;color:#1a73e8;font-weight:600}
.mc-serp{border-top:1px solid #eee;padding:10px 12px}.mc-serp .t{display:block;color:#1a0dab;font-size:16px}.mc-serp .d{display:block;color:#4d5156;font-size:13px}
.mc-media{margin-top:16px}
.mc-deal{display:flex;gap:8px;align-items:flex-start}.mc-deal>svg{flex:none;margin-top:2px}.mc-deal .mc-btn{margin-inline-start:4px}
.mc-sgrid{list-style:none;margin:0;padding:8px;display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;border:1px dashed transparent;border-radius:14px;background:rgba(var(--ov),.03);transition:border-color .15s,background .15s}
.mc-sgrid.over{border-color:var(--au-brand,#2F3A8F);background:rgba(var(--brand-rgb),.06)}
.mc-sgrid.empty{border-color:var(--au-line);grid-template-columns:1fr}
.mc-sgrid-empty{padding:22px 12px;text-align:center;color:var(--au-text3);font-size:13px}
.mc-sp{display:flex;flex-direction:column;gap:4px;min-width:0;border-radius:12px;background:var(--au-pop,#fff);border:1px solid var(--au-line);padding:4px;box-shadow:0 1px 2px rgba(0,0,0,.04)}
.mc-sp.main{border-color:var(--au-brand,#2F3A8F);box-shadow:0 0 0 1px var(--au-brand,#2F3A8F)}
.mc-sp.drag{opacity:.35}
.mc-sp-img{position:relative;aspect-ratio:4/3;border-radius:9px;overflow:hidden;cursor:grab;touch-action:manipulation;background:rgba(var(--ov),.06);-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.mc-sp-img:active{cursor:grabbing}
.mc-sp-img:focus-visible{outline:2px solid var(--au-brand,#2F3A8F);outline-offset:2px}
.mc-sp-img img{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}
.mc-sp-no{position:absolute;top:6px;inset-inline-start:6px;min-width:24px;height:24px;padding:0 6px;border-radius:12px;background:var(--au-brand,#2F3A8F);color:#fff;font-size:12.5px;display:grid;place-items:center}
.mc-sp-tag{position:absolute;bottom:6px;inset-inline-start:6px;display:inline-flex;align-items:center;gap:3px;padding:2px 7px;border-radius:9px;background:rgba(12,13,20,.72);color:#fff;font-size:11px;font-weight:600}
.mc-sp-grip{position:absolute;top:6px;inset-inline-end:6px;width:24px;height:24px;border-radius:7px;background:rgba(12,13,20,.55);color:#fff;display:grid;place-items:center;opacity:.85}
.mc-sp-bar{display:flex;align-items:center;gap:2px}
.mc-sp-bar button{min-height:0;height:30px;min-width:30px;padding:0 6px;border:0;border-radius:8px;background:none;color:var(--au-text2);display:inline-flex;align-items:center;justify-content:center;gap:3px;font:inherit;font-size:11.5px;cursor:pointer}
.mc-sp-bar button:hover:not(:disabled){background:rgba(var(--ov),.07);color:var(--au-text)}
.mc-sp-bar button:disabled{opacity:.3;cursor:default}
.mc-sp-bar button:focus-visible{outline:2px solid var(--au-brand,#2F3A8F);outline-offset:1px}
.mc-sp-bar .txt{flex:1;color:var(--au-brand-text,#2A3383)}
.mc-sp-bar .rm:hover:not(:disabled){color:var(--au-red,#B4453F)}
.mc-sp-first{flex:1}
.mc-sp-ghost{width:150px;aspect-ratio:4/3;border-radius:10px;overflow:hidden;box-shadow:0 12px 30px rgba(0,0,0,.28);transform:rotate(-2deg);cursor:grabbing}
.mc-sp-ghost img{width:100%;height:100%;object-fit:cover}
.mc-pool-h{margin:12px 0 6px;font-size:12.5px;color:var(--au-text3)}
.mc-pool{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px}
.mc-pp button{position:relative;display:block;width:100%;aspect-ratio:4/3;border-radius:9px;overflow:hidden;border:1px solid var(--au-line);padding:0;background:rgba(var(--ov),.06);cursor:pointer;min-height:0;touch-action:manipulation;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.mc-pp button:disabled{cursor:not-allowed}
.mc-pp button:disabled img{opacity:.35}
.mc-pp button:focus-visible{outline:2px solid var(--au-brand,#2F3A8F);outline-offset:2px}
.mc-pp img{width:100%;height:100%;object-fit:cover;opacity:.7;pointer-events:none;display:block}
.mc-pp button:hover:not(:disabled) img{opacity:1}
.mc-pp.drag{opacity:.35}
.mc-pp-add{position:absolute;bottom:6px;inset-inline-end:6px;width:24px;height:24px;border-radius:50%;background:var(--au-brand,#2F3A8F);color:#fff;display:grid;place-items:center}
.mc-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
@media (max-width:640px){.mc-sgrid{grid-template-columns:repeat(2,minmax(0,1fr));padding:6px;gap:8px}.mc-sp-bar button{height:36px;min-width:36px}.mc-pool{grid-template-columns:repeat(3,minmax(0,1fr))}}
.mc-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:16px;padding-top:14px;border-top:1px solid var(--au-line)}
.mc-menu{position:absolute;top:calc(100% + 4px);inset-inline-end:0;z-index:5;min-width:230px;background:var(--au-pop,#fff);border:1px solid var(--au-line2);border-radius:10px;box-shadow:var(--au-shadow3);padding:4px}
.mc-menu button{display:block;width:100%;text-align:start;border:0;background:none;font:inherit;font-size:13px;padding:8px 10px;border-radius:7px;cursor:pointer;color:var(--au-text)}.mc-menu button:hover{background:rgba(var(--ov),.06)}
.mc-dlg2-bg{position:fixed;inset:0;z-index:2700;background:var(--au-overlay,rgba(27,24,20,.34));display:flex;align-items:center;justify-content:center;padding:16px}
.mc-dlg2{width:min(720px,100%);max-height:calc(100dvh - 32px);overflow:auto;background:var(--au-s2,#fff);border:1px solid var(--au-s2-line);border-radius:16px;padding:18px 20px;box-shadow:var(--au-shadow2)}
.mc-cmp{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:8px 0}.mc-cmp p{white-space:pre-wrap;font-size:13.5px;line-height:1.6;border:1px solid var(--au-line);border-radius:10px;padding:10px;max-height:260px;overflow:auto;margin:4px 0 0}
.mc-hist{display:flex;flex-direction:column;gap:8px}
.mc-hi{border:1px solid var(--au-line);border-radius:11px;background:var(--au-s1,#fff);padding:0 12px}
.mc-hi summary{display:flex;align-items:center;gap:9px;min-height:46px;cursor:pointer;flex-wrap:wrap}
.mc-hi summary a{margin-inline-start:auto;color:var(--au-brand-text);font-size:13px}
.mc-hi pre{white-space:pre-wrap;font:inherit;font-size:13px;line-height:1.6;background:var(--au-s3,#F9F7F2);border-radius:9px;padding:10px;margin:4px 0 8px}
.mc-lbl{font-size:12.8px;font-weight:600;color:var(--au-text2);margin:6px 0 5px}
.mc-toast{position:fixed;bottom:calc(24px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);z-index:2800;background:#1B1D2A;color:#F3F0E8;padding:10px 16px;border-radius:11px;font-size:14px;box-shadow:0 12px 30px rgba(0,0,0,.3)}
@media (max-width:1100px){.mc-split{grid-template-columns:minmax(0,1fr)}.mc-prev{position:static}.mc-kpis{grid-template-columns:repeat(3,minmax(0,1fr))}.mc-tr{grid-template-columns:minmax(150px,1fr) 140px 30px}.mc-tr .mc-td.mute{display:none}}
@media (max-width:760px){
  .mc-root{padding:0}.mc-dlg{height:100%;height:100dvh;width:100%;border-radius:0;border:0}
  .mc-body{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}
  .mc-nav{flex-direction:row;overflow-x:auto;padding:8px;border-inline-end:0;border-bottom:1px solid var(--au-line);scrollbar-width:none}
  .mc-nav button{flex:0 0 auto;min-height:38px;padding:0 10px;font-size:13px}.mc-nav button span{flex:0 0 auto}
  .mc-pad,.mc-pf{padding:14px 14px 24px}.mc-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}
  .mc-cmp{grid-template-columns:1fr}.mc-actions .mc-btn{flex:1 1 auto;justify-content:center}
  .mc-field input,.mc-field textarea{font-size:16px}
}
`
