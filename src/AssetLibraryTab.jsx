// ─── ADMIN: "מדיה וגיבוי בענן" — the asset library (/admin-panel/assets) ──────────────────────────────────────────────
// Every property on the site and every property that came in through the intake form, with all its photos, videos and
// documents: where each one stands in the office's Google Drive (lib/asset-sync.js — copied automatically every 15 minutes,
// "סנכרון עכשיו" at once), and downloads to the computer — one property or many, everything or one kind, as one ZIP or
// straight into a folder (src/lib/mediaDownload.js). Nothing here deletes anything: Drive is the backup, never touched back.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { adminToken } from './adminAuth.js'
import { BIcon } from './brandIcons.jsx'
import { imageThumb } from './lib/templateImage.js'
import { entriesForAsset, KIND_GROUPS, downloadZip, saveToFolder, canSaveToFolder, downloadOne, safeName } from './lib/mediaDownload.js'

const H = () => ({ Authorization: `Bearer ${adminToken()}`, 'Content-Type': 'application/json' })
const api = async (path, opts = {}) => {
  const r = await fetch(`/api/meta/${path}`, { ...opts, headers: { ...H(), ...(opts.headers || {}) } })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) { const e = new Error(d.error || `HTTP ${r.status}`); e.code = d.code; throw e }
  return d
}
const fmtBytes = n => !n ? '' : n > 1048576 * 1024 ? `${(n / 1073741824).toFixed(1)} GB` : n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`
const ago = iso => {
  if (!iso) return 'עוד לא'
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (m < 1) return 'עכשיו'; if (m < 60) return `לפני ${m} דק׳`; if (m < 1440) return `לפני ${Math.round(m / 60)} שע׳`
  return new Date(iso).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', timeZone: 'Asia/Jerusalem' })
}
const isImg = u => /\.(jpe?g|png|webp|gif)(\?|$)/i.test(String(u || '').split('?')[0]) || /\/photos\//.test(u || '')
const thumb = (u, w = 360) => (u ? (/supabase\.co\/storage\/v1\/object\/public\//.test(u) ? imageThumb(u, w) : u) : '')
const STATE = {
  synced: { l: 'מגובה בדרייב', c: '#2F8A5F', ic: 'checkCircle' },
  partial: { l: 'בתהליך גיבוי', c: '#C08A2E', ic: 'refresh' },
  pending: { l: 'ממתין לגיבוי', c: '#8E8A80', ic: 'clock' },
  failed: { l: 'יש קבצים שנכשלו', c: '#B4453F', ic: 'alert' },
  empty: { l: 'אין קבצים', c: '#8E8A80', ic: 'image' },
  hold: { l: 'יגובה אחרי האישור', c: '#8E8A80', ic: 'clock' },
}
// where the asset came from, in words (a published intake lives inside its property's folder)
const srcLabel = a => a.source === 'gallery' ? 'גלריית התמונות' : a.source === 'intake' ? `טופס קליטה${a.hold ? ' · ממתין לאישור' : ''}` : a.published ? 'באתר' : 'מוסתר'
const COUNT = (a, kinds) => a.files.filter(f => kinds.includes(f.kind)).length

const AL_CSS = `
.al{direction:rtl;color:var(--au-text);display:flex;flex-direction:column;gap:14px;min-height:0}
.al-head{display:flex;align-items:flex-start;gap:14px;flex-wrap:wrap}
.al-head h2{margin:0;font-size:22px;font-weight:800}
.al-head p{margin:4px 0 0;font-size:13.5px;color:var(--au-text2);max-width:640px;line-height:1.55}
.al-sp{flex:1}
.al-pill{display:inline-flex;align-items:center;gap:7px;height:36px;padding:0 14px;border-radius:999px;font-size:13px;font-weight:700;border:1px solid rgba(var(--ink),.16);background:var(--au-s1);color:var(--au-text2);white-space:nowrap}
.al-pill.ok{border-color:rgba(47,138,95,.45);color:#2F8A5F;background:rgba(47,138,95,.07)}
.al-pill.warn{border-color:rgba(192,138,46,.5);color:var(--au-amber-text,#8A5A12);background:rgba(192,138,46,.08)}
.al-note{display:flex;gap:12px;align-items:flex-start;border:1px solid rgba(192,138,46,.4);background:rgba(192,138,46,.07);border-radius:14px;padding:14px 16px;margin:0 0 16px;font-size:14px;line-height:1.65;color:var(--au-text)}
.al-note ol{margin:6px 0 0;padding-inline-start:20px}
.al-note a{color:var(--au-brand-text);font-weight:600}
.al-pill.bad{border-color:rgba(180,69,63,.45);color:var(--au-red-text);background:rgba(180,69,63,.07)}
.al-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:38px;padding:0 15px;border-radius:10px;font:inherit;font-size:13.5px;font-weight:700;cursor:pointer;border:1px solid rgba(var(--ink),.18);background:var(--au-s1);color:var(--au-text);text-decoration:none;white-space:nowrap;min-height:0}
.al-btn:disabled{opacity:.45;cursor:not-allowed}
.al-btn.pri{background:var(--au-brand);border-color:transparent;color:#fff}
.al-btn.go{background:var(--au-brand);border-color:var(--au-brand);color:#fff}
.al-btn.sm{height:32px;padding:0 11px;font-size:12.5px}
.al-btn.ic{width:36px;padding:0}
.al-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:8px}
.al-kpi{border:1px solid rgba(var(--ink),.1);border-radius:12px;padding:10px 12px;background:var(--au-s1)}
.al-kpi b{display:block;font-size:21px;font-weight:800;line-height:1.1}
.al-kpi span{font-size:12px;color:var(--au-text3)}
.al-kpi.ok b{color:#2F8A5F}.al-kpi.warn b{color:var(--au-amber-text)}.al-kpi.bad b{color:var(--au-red-text)}
.al-panel{border:1px solid rgba(var(--brand-rgb),.22);background:rgba(var(--brand-rgb),.05);border-radius:14px;padding:12px 14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.al-panel .t{flex:1 1 260px;font-size:13.5px;line-height:1.55;color:var(--au-text2)}
.al-panel .t b{color:var(--au-text)}
.al-prog{height:6px;border-radius:4px;background:rgba(var(--ink),.08);overflow:hidden;flex:1 1 100%}
.al-prog i{display:block;height:100%;background:var(--au-brand);transition:width .3s}
.al-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.al-only-m{display:none}
.al-chiprow{display:flex;gap:8px;flex-wrap:wrap;align-items:center;min-width:0}
.al-search{flex:1 1 220px;min-width:0;height:38px;border-radius:10px;border:1px solid rgba(var(--ink),.16);background:var(--au-s1);color:var(--au-text);padding:0 12px;font:inherit;font-size:14px}
.al-chip{height:34px;padding:0 12px;border-radius:999px;border:1px solid rgba(var(--ink),.14);background:transparent;color:var(--au-text2);font:inherit;font-size:12.5px;font-weight:700;cursor:pointer;min-height:0;white-space:nowrap}
.al-chip[aria-pressed="true"]{background:rgba(var(--brand-rgb),.12);border-color:rgba(var(--brand-rgb),.45);color:var(--au-brand-text)}
.al-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}
.al-card{position:relative;border:1px solid rgba(var(--ink),.1);border-radius:14px;background:var(--au-s1);overflow:hidden;display:flex;flex-direction:column;box-shadow:var(--au-card-shadow)}
.al-card.sel{border-color:var(--au-brand);box-shadow:0 0 0 2px rgba(var(--brand-rgb),.25)}
.al-cover{aspect-ratio:16/10;background:rgba(var(--ink),.06);display:flex;align-items:center;justify-content:center;color:var(--au-text3);cursor:pointer;position:relative;border:0;padding:0;width:100%}
.al-cover img{width:100%;height:100%;object-fit:cover;display:block}
.al-src{position:absolute;top:8px;inset-inline-start:8px;font-size:11px;font-weight:700;padding:3px 8px;border-radius:999px;background:rgba(12,13,20,.72);color:#fff}
.al-selbox{position:absolute;top:8px;inset-inline-end:8px;width:26px;height:26px;min-width:0!important;min-height:0!important;border-radius:7px;border:2px solid #fff;background:rgba(12,13,20,.45);display:flex;align-items:center;justify-content:center;color:#fff;cursor:pointer;padding:0;min-height:0}
.al-card.sel .al-selbox{background:var(--au-brand);border-color:var(--au-brand)}
.al-body{padding:10px 12px 12px;display:flex;flex-direction:column;gap:6px;flex:1}
.al-name{font-size:14.5px;font-weight:800;line-height:1.35;cursor:pointer;background:none;border:0;padding:0;text-align:right;color:inherit;font-family:inherit;min-height:0}
.al-sub{font-size:12.5px;color:var(--au-text3);line-height:1.4}
.al-counts{display:flex;gap:10px;font-size:12.5px;color:var(--au-text2);flex-wrap:wrap}
.al-counts span{display:inline-flex;align-items:center;gap:4px}
.al-st{display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:700}
.al-acts{display:flex;gap:6px;margin-top:auto;padding-top:6px;flex-wrap:wrap}
.al-list{display:flex;flex-direction:column;border:1px solid rgba(var(--ink),.1);border-radius:14px;overflow:hidden;background:var(--au-s1)}
.al-row{display:grid;grid-template-columns:28px 64px minmax(0,2fr) minmax(0,1fr) auto;gap:12px;align-items:center;padding:8px 12px;border-top:1px solid rgba(var(--ink),.07)}
.al-row:first-child{border-top:0}
.al-row img,.al-row .ph{width:64px;height:44px;border-radius:8px;object-fit:cover;background:rgba(var(--ink),.06);display:block}
.al-menu{position:fixed;z-index:2600;direction:rtl;width:max-content;min-width:230px;max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);overflow:auto;background:var(--au-pop);border:1px solid rgba(var(--ink),.14);border-radius:12px;box-shadow:var(--au-shadow2);padding:6px;display:flex;flex-direction:column}
.al-menu button{display:flex;align-items:center;gap:10px;padding:10px 12px;min-height:40px;white-space:nowrap;border:0;background:none;border-radius:8px;font:inherit;font-size:13.5px;color:var(--au-text);cursor:pointer;text-align:right;min-height:0}
.al-menu button:hover,.al-menu button:focus-visible{background:rgba(var(--brand-rgb),.1)}
.al-menu small{color:var(--au-text3);margin-inline-start:auto;padding-inline-start:14px;font-size:12px;font-variant-numeric:tabular-nums}
.al-menu button:disabled{opacity:.45;cursor:default}
.al-sel-bar{position:sticky;bottom:0;z-index:5;display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:10px 12px;border-radius:12px;background:var(--au-pop);border:1px solid rgba(var(--brand-rgb),.35);box-shadow:var(--au-shadow2)}
.al-drawer-bg{position:fixed;inset:0;z-index:2400;background:var(--au-overlay);display:flex;justify-content:flex-start}
.al-drawer{width:min(1040px,100vw);height:100%;min-width:0;background:var(--au-bg);display:flex;flex-direction:column;box-shadow:var(--au-shadow3);direction:rtl}
.al-dh{display:flex;gap:14px;align-items:center;padding:14px 20px;border-bottom:1px solid rgba(var(--ink),.1);background:var(--au-s1)}
.al-dh img,.al-dh .ph{width:84px;height:62px;border-radius:10px;object-fit:cover;background:rgba(var(--ink),.06);flex-shrink:0}
.al-dh .tt{font-size:17px;font-weight:800;line-height:1.3;overflow-wrap:anywhere}
.al-dbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding:12px 20px;border-bottom:1px solid rgba(var(--ink),.08);background:var(--au-s1)}
.al-tabs{display:flex;gap:2px;padding:0 20px;border-bottom:1px solid rgba(var(--ink),.1);overflow-x:auto;scrollbar-width:none;background:var(--au-s1);flex-shrink:0}
.al-tabs::-webkit-scrollbar{display:none}
.al-tabs button{height:44px;padding:0 14px;border:0;border-bottom:2px solid transparent;background:none;font:inherit;font-size:13.5px;font-weight:700;color:var(--au-text3);cursor:pointer;white-space:nowrap;min-height:0}
.al-tabs button[aria-selected="true"]{color:var(--au-brand-text);border-bottom-color:var(--au-brand)}
.al-files{flex:1;min-height:0;overflow:auto;padding:16px 20px;display:grid;grid-template-columns:repeat(auto-fill,minmax(176px,1fr));grid-auto-rows:max-content;gap:12px;align-content:start}
.al-file{border:1px solid rgba(var(--ink),.1);border-radius:12px;background:var(--au-s1);display:flex;flex-direction:column;min-width:0;box-shadow:var(--au-card-shadow)}
.al-file>*{flex-shrink:0}
.al-file .pv{position:relative;aspect-ratio:4/3;border-radius:11px 11px 0 0;overflow:hidden;background:rgba(var(--ink),.06);display:flex;align-items:center;justify-content:center;color:var(--au-text3)}
.al-file .pv img{width:100%;height:100%;object-fit:cover;display:block}
.al-file .ds{position:absolute;top:6px;inset-inline-start:6px;display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:999px;background:rgba(255,255,255,.92);box-shadow:0 1px 3px rgba(0,0,0,.18)}
.al-file .nm{font-size:12px;line-height:1.4;padding:8px 10px 0;color:var(--au-text2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.al-cats{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;padding:12px 20px;border-bottom:1px solid rgba(var(--ink),.08);flex-shrink:0}
.al-chips{display:flex;gap:6px;flex-wrap:wrap}
.al-chips button{min-height:32px;padding:0 12px;border-radius:999px;border:1px solid rgba(var(--ink),.14);background:transparent;color:var(--au-text2);font:inherit;font-size:12.5px;font-weight:600;cursor:pointer}
.al-chips button[aria-pressed="true"]{background:var(--au-brand);border-color:var(--au-brand);color:#fff}
.al-cat-acts{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.al-cat-sel{min-width:176px;cursor:pointer}
.al-cat-sel,.al-cat-one{font:inherit;font-size:12.5px;border:1px solid rgba(var(--ink),.14);border-radius:8px;background:var(--au-s1);color:var(--au-text);min-height:32px;padding:0 8px}
.al-cat-one{margin:8px 10px 0;width:calc(100% - 20px);min-height:34px;color:var(--au-text3);cursor:pointer}
.al-cat-one.on{color:var(--au-brand-text);border-color:rgba(var(--brand-rgb),.4);font-weight:600}
.al-file .ft{display:flex;align-items:center;gap:6px;padding:8px 10px 10px;min-height:48px}
.al-log{flex:1;min-height:0;overflow:auto;padding:14px 20px;display:flex;flex-direction:column;gap:6px}
.al-log div{font-size:12.5px;display:flex;gap:8px;align-items:baseline;border-bottom:1px solid rgba(var(--ink),.06);padding-bottom:6px}
.al-empty{padding:40px 16px;text-align:center;color:var(--au-text3);font-size:14px}
.al-toast{position:fixed;bottom:calc(22px + env(safe-area-inset-bottom,0px));left:50%;transform:translateX(-50%);z-index:2600;background:#1B1D2A;color:#F3F0E8;padding:10px 16px;border-radius:10px;font-size:13.5px;max-width:92vw;box-shadow:var(--au-shadow2)}
@media (max-width:640px){
  .al-toast{bottom:calc(74px + env(safe-area-inset-bottom,0px))}
  .al-intro,.al-hide-m,.al-head .al-sp,.al-bar .al-sp{display:none}.al-only-m{display:inline}
  .al-bar{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:8px}.al-bar .al-search{grid-column:1/-1}
  .al-chiprow{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;-webkit-mask-image:linear-gradient(to left,#000 88%,transparent);mask-image:linear-gradient(to left,#000 88%,transparent)}.al-chiprow::-webkit-scrollbar{display:none}.al-chiprow .al-chip{flex:none}
  .al-head{flex-wrap:nowrap;align-items:center;gap:8px}.al-head .al-pill{flex:1 1 auto;min-width:0;height:36px;padding:0 12px;overflow:hidden;text-overflow:ellipsis}
  .al-head .al-btn{flex:none}
  .al-kpis{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.al-kpi{padding:8px 10px;border-radius:11px}.al-kpi b{font-size:17px}.al-kpi b[style]{font-size:13px!important;padding-top:3px!important}.al-kpi span{font-size:11px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .al-panel{gap:8px;padding:10px 12px}.al-panel .t{flex:0 0 100%;font-size:13px}
  .al-panel>.al-btn,.al-panel>a.al-btn{flex:1 1 auto;justify-content:center;padding:0 10px}
  .al-grid{grid-template-columns:minmax(0,1fr)}.al-row{grid-template-columns:28px 56px minmax(0,1fr) auto}.al-row .hide-sm{display:none}
  .al-files{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;padding:12px}.al-search{font-size:16px}
  .al-dh{padding:12px 14px;gap:10px}.al-dh img,.al-dh .ph{width:60px;height:46px}.al-dh .tt{font-size:15.5px}
  .al-dbar,.al-cats{padding:10px 14px}.al-tabs{padding:0 8px}.al-tabs button{padding:0 11px}
  .al-dbar .al-btn{flex:1 1 auto}
  .al-cat-acts{width:100%}.al-cat-acts>*{flex:1 1 auto}
  .al-cat-sel,.al-cat-one{font-size:16px}
  .al-file .nm{padding:6px 8px 0}.al-cat-one{margin:6px 8px 0;width:calc(100% - 16px)}.al-file .ft{padding:6px 8px 8px}
}`

function DownloadMenu({ asset, assets, onRun, onClose, anchor }) {
  const ref = useRef(null)
  useEffect(() => {
    const h = e => { if (ref.current && !ref.current.contains(e.target) && !anchor?.contains(e.target)) onClose() }
    const k = e => { if (e.key === 'Escape') onClose() }
    document.addEventListener('mousedown', h); document.addEventListener('keydown', k)
    ref.current?.querySelector('button')?.focus()
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k) }
  }, [onClose, anchor])
  const list = assets || [asset]
  const n = kinds => list.reduce((s, a) => s + COUNT(a, kinds), 0)
  const items = [
    ['all', 'כל המדיה (ZIP אחד)', n(KIND_GROUPS.all), 'archive'],
    ['images', 'רק תמונות', n(KIND_GROUPS.images), 'image'],
    ['videos', 'רק סרטונים', n(KIND_GROUPS.videos), 'film'],
    ['docs', 'רק מסמכים', n(KIND_GROUPS.docs), 'doc'],
  ]
  // under the button, its right edge on the button's right edge (RTL), always inside the window; above it when there is no room
  const [pos, setPos] = useState({ top: -9999, left: -9999 })
  useLayoutEffect(() => {
    const place = () => {
      const m = ref.current, a = anchor?.getBoundingClientRect?.()
      if (!m || !a) return
      const w = m.offsetWidth, h = m.offsetHeight, W = window.innerWidth, H = window.innerHeight
      let left = a.right - w
      left = Math.max(8, Math.min(left, W - w - 8))
      let top = a.bottom + 6
      if (top + h > H - 8 && a.top - h - 6 > 8) top = a.top - h - 6
      setPos({ top: Math.max(8, top), left })
    }
    place()
    window.addEventListener('resize', place); window.addEventListener('scroll', place, true)
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true) }
  }, [anchor])
  return createPortal(
    <div className="al-menu" ref={ref} role="menu" style={{ top: pos.top, left: pos.left }}>
      {items.map(([k, l, c, ic]) => <button key={k} role="menuitem" disabled={!c} onClick={() => { onClose(); onRun(list, k, 'zip') }}><BIcon name={ic} size={15}/>{l}<small>{c}</small></button>)}
      {canSaveToFolder() && <button role="menuitem" onClick={() => { onClose(); onRun(list, 'all', 'folder') }}><BIcon name="folder" size={15}/>שמירה לתיקייה במחשב<small>{n(KIND_GROUPS.all)}</small></button>}
    </div>, document.body
  )
}

function StatusChip({ s, connected }) {
  const st = !connected && s.state !== 'empty' && s.synced < s.total ? { l: 'Drive לא מחובר', c: '#8E8A80', ic: 'cloud' } : STATE[s.state] || STATE.pending
  return <span className="al-st" style={{ color: st.c }}><BIcon name={st.ic} size={13}/>{st.l}{s.total ? ` · ${s.synced}/${s.total}` : ''}</span>
}

// photo categories (lib/asset-sync.js PHOTO_CATS — the same keys; the Drive sub-folders follow on the next backup)
const CATS = [['interior', 'פנים'], ['exterior', 'חוץ'], ['render', 'הדמיות'], ['plan', 'תוכניות'], ['view', 'נוף ואוויר'], ['other', 'כללי']]
const CAT_LABEL = Object.fromEntries(CATS)
function AssetDrawer({ asset, connected, onClose, onRun, onSyncOne, syncing, log, toast, onTags, onClassify }) {
  const [tab, setTab] = useState('image')
  const [cat, setCat] = useState('all')       // the photos filter: all · <cat> · none
  const [sorting, setSorting] = useState(false)
  const [menu, setMenu] = useState(false)
  const menuBtn = useRef(null)
  useEffect(() => { const k = e => { if (e.key === 'Escape' && !menu) onClose() }; document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k) }, [onClose, menu])
  const tabs = [['image', 'תמונות', ['image']], ['video', 'סרטונים', ['video']], ['doc', 'מסמכים', ['doc', 'plan', 'other']], ['log', 'היסטוריה']]
  const kindFiles = tab === 'log' ? [] : asset.files.filter(f => (tabs.find(t => t[0] === tab)[2]).includes(f.kind))
  const photos = asset.files.filter(f => f.kind === 'image')
  const catCount = k => photos.filter(f => (k === 'none' ? !f.cat : f.cat === k)).length
  const files = tab === 'image' && cat !== 'all' ? kindFiles.filter(f => (cat === 'none' ? !f.cat : f.cat === cat)) : kindFiles
  const autoSort = async all => {
    setSorting(true)
    try { const n = await onClassify(asset, all); toast(n ? `${n} תמונות מוינו לפי קטגוריה` : 'כל התמונות כבר ממוינות') } catch (e) { toast(`המיון נכשל: ${e.message}`) } finally { setSorting(false) }
  }
  const myLog = (log || []).filter(l => l.asset === asset.key)
  return (
    <div className="al-drawer-bg" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="al-drawer" role="dialog" aria-modal="true" aria-label={asset.title}>
        <div className="al-dh">
          {asset.cover ? <img src={thumb(asset.cover, 200)} alt=""/> : <div className="ph"/>}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="tt">{asset.title}</div>
            <div className="al-sub">{[asset.address, asset.type, asset.source === 'intake' ? `טופס קליטה${asset.ref ? ` · ${asset.ref}` : ''}${asset.hold ? ' · יגובה בדרייב אחרי האישור' : ''}` : asset.source === 'gallery' ? 'תיקייה מגלריית התמונות' : `${asset.published ? 'באתר' : 'מוסתר'}${asset.intakeRef ? ` · כולל טופס הקליטה ${asset.intakeRef}` : ''}`].filter(Boolean).join(' · ')}</div>
            <div style={{ marginTop: 6 }}><StatusChip s={asset.status} connected={connected}/></div>
          </div>
          <button className="al-btn ic" onClick={onClose} aria-label="סגירה"><BIcon name="x" size={16}/></button>
        </div>
        <div className="al-dbar">
          <div style={{ display: 'contents' }}>
            <button ref={menuBtn} className="al-btn pri" onClick={() => setMenu(m => !m)} aria-haspopup="menu" aria-expanded={menu}><BIcon name="download" size={15}/>הורדת כל המדיה</button>
            {menu && <DownloadMenu asset={asset} anchor={menuBtn.current} onRun={onRun} onClose={() => setMenu(false)}/>}
          </div>
          {asset.status.link && <a className="al-btn" href={asset.status.link} target="_blank" rel="noreferrer"><BIcon name="external" size={14}/>התיקייה בדרייב</a>}
          {connected && asset.status.synced < asset.status.total && <button className="al-btn" onClick={() => onSyncOne(asset)} disabled={!!syncing}><BIcon name="refresh" size={14}/>{syncing ? 'מגבה…' : 'גיבוי הנכס עכשיו'}</button>}
        </div>
        <div className="al-tabs" role="tablist">
          {tabs.map(([k, l, kinds]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}{kinds ? ` (${COUNT(asset, kinds)})` : myLog.length ? ` (${myLog.length})` : ''}</button>)}
        </div>
        {tab === 'image' && photos.length > 0 && (
          <div className="al-cats">
            <div className="al-chips" role="group" aria-label="קטגוריית תמונות">
              <button aria-pressed={cat === 'all'} onClick={() => setCat('all')}>הכל · {photos.length}</button>
              {CATS.map(([k, l]) => catCount(k) ? <button key={k} aria-pressed={cat === k} onClick={() => setCat(k)}>{l} · {catCount(k)}</button> : null)}
              {catCount('none') > 0 && <button aria-pressed={cat === 'none'} onClick={() => setCat('none')}>בלי קטגוריה · {catCount('none')}</button>}
            </div>
            <div className="al-cat-acts">
              <button className="al-btn sm" onClick={() => autoSort(false)} disabled={sorting || !catCount('none')} title="Claude מסתכל על כל תמונה ומסווג אותה: פנים, חוץ, הדמיה, תוכנית, נוף">{sorting ? 'ממיין…' : `מיון אוטומטי${catCount('none') ? ` (${catCount('none')})` : ''}`}</button>
              {files.length > 0 && <select className="al-cat-sel" value="" aria-label="קטגוריה לכל התמונות המוצגות" onChange={e => { const v = e.target.value; if (!v) return; onTags(asset, Object.fromEntries(files.map(f => [f.key, v === 'clear' ? null : v]))) }}>
                <option value="">{`קטגוריה לכל ה-${files.length}…`}</option>
                {CATS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                <option value="clear">בלי קטגוריה</option>
              </select>}
              {cat !== 'all' && files.length > 0 && <button className="al-btn sm" onClick={() => onRun([asset], 'images', 'zip', f => files.some(x => x.key === f.key))}><BIcon name="download" size={13}/>הורדת {files.length} (ZIP)</button>}
            </div>
          </div>
        )}
        {tab === 'log' ? (
          <div className="al-log">
            {myLog.length ? myLog.map((l, i) => <div key={i}><b style={{ color: l.ok ? '#2F8A5F' : 'var(--au-red-text)' }}>{l.ok ? (l.moved ? 'הועבר לתיקייה' : l.adopted ? 'נמצא בדרייב' : 'גובה לדרייב') : 'נכשל'}</b><span>{l.file || 'תיקיית הנכס'}</span>{l.error && <span style={{ color: 'var(--au-text3)' }}>{l.error}</span>}<span style={{ marginInlineStart: 'auto', color: 'var(--au-text3)', whiteSpace: 'nowrap' }}>{ago(l.at)}</span></div>) : <div className="al-empty">עוד אין פעילות גיבוי לנכס הזה.</div>}
          </div>
        ) : files.length ? (
          <div className="al-files">
            {files.map(f => {
              const d = f.drive || {}
              return (
                <div key={f.key} className="al-file">
                  <div className="pv">{f.kind === 'image' && f.url ? <img src={thumb(f.url, 360)} alt="" loading="lazy"/> : <BIcon name={f.kind === 'video' ? 'film' : 'doc'} size={28}/>}
                    <span className="ds" title={d.state === 'failed' ? `לא גובה: ${d.error || ''}` : d.state === 'synced' ? 'נשמר בדרייב' : 'ממתין לגיבוי'} style={{ color: d.state === 'synced' ? '#2F8A5F' : d.state === 'failed' ? '#B4453F' : '#6B675E' }}><BIcon name={d.state === 'synced' ? 'checkCircle' : d.state === 'failed' ? 'alert' : 'clock'} size={14}/></span>
                  </div>
                  <div className="nm" title={f.name} dir="auto">{f.name}</div>
                  {f.kind === 'image' && <select className={`al-cat-one${f.cat ? ' on' : ''}`} value={f.cat || ''} aria-label={`קטגוריה: ${f.name}`} onChange={e => onTags(asset, { [f.key]: e.target.value || null })}>
                    <option value="">בלי קטגוריה</option>
                    {CATS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>}
                  <div className="ft">
                    <span style={{ fontSize: 11.5, color: d.state === 'failed' ? 'var(--au-red-text)' : 'var(--au-text3)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.state === 'synced' ? 'בדרייב' : d.state === 'failed' ? 'לא גובה' : 'ממתין לגיבוי'}{f.size ? ` · ${fmtBytes(f.size)}` : ''}</span>
                    <span style={{ flex: 1 }}/>
                    {d.link && <a className="al-btn sm ic" href={d.link} target="_blank" rel="noreferrer" title="פתיחה בדרייב" aria-label="פתיחה בדרייב"><BIcon name="external" size={13}/></a>}
                    {f.url && <button className="al-btn sm ic" title="הורדה" aria-label={`הורדת ${f.name}`} onClick={() => downloadOne(f.url, f.name).catch(e => toast(`ההורדה נכשלה: ${e.message}`))}><BIcon name="download" size={13}/></button>}
                  </div>
                </div>
              )
            })}
          </div>
        ) : <div className="al-empty">אין {tabs.find(t => t[0] === tab)[1]} בנכס הזה.</div>}
      </div>
    </div>
  )
}

export default function AssetLibraryTab() {
  const [data, setData] = useState(null)
  const [err, setErr] = useState('')
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('all')
  const [view, setView] = useState(() => { try { return localStorage.getItem('afik_assets_view') || 'grid' } catch { return 'grid' } })
  const [sel, setSel] = useState(() => new Set())
  const [open, setOpen] = useState(null)
  const [menuFor, setMenuFor] = useState('')
  const menuAnchor = useRef({})
  const [sync, setSync] = useState(null)        // { running, uploaded, left, failed, error }
  const [dl, setDl] = useState(null)            // { done, total, label }
  const [toastMsg, setToastMsg] = useState('')
  const toast = useCallback(m => { setToastMsg(m); setTimeout(() => setToastMsg(''), 4200) }, [])

  const load = useCallback(async () => {
    try { setData(await api('assets')); setErr('') } catch (e) { setErr(e.message) }
  }, [])
  useEffect(() => { load() }, [load])
  useEffect(() => { try { localStorage.setItem('afik_assets_view', view) } catch {} }, [view])

  const connected = !!data?.drive?.connected
  const assets = data?.assets || []
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    return assets.filter(a => (filter === 'all' || (filter === 'site' && a.source === 'property') || (filter === 'intake' && a.source === 'intake') || (filter === 'pending' && !a.hold && a.status.synced < a.status.total) || (filter === 'failed' && a.status.failed))
      && (!s || [a.title, a.address, a.type, a.ref, a.id, ...a.files.map(f => f.name)].some(x => String(x || '').toLowerCase().includes(s))))
  }, [assets, q, filter])
  const t = data?.totals || {}
  const openAsset = assets.find(a => a.key === open)

  const connectDrive = async () => {
    try { const d = await api('docs-drive-connect', { method: 'POST', body: '{}' }); window.open(d.url, '_blank', 'noopener'); toast('אחרי האישור בחלון של Google, חזרו לכאן ולחצו "רענון".') }
    catch (e) { toast(e.message) }
  }
  const [testing, setTesting] = useState(false)
  const testDrive = async () => {
    setTesting(true)
    try {
      const r = await api('assets-drive-test', { method: 'POST', body: '{}' })
      if (r.ok) toast(`Google Drive עובד${r.email ? ` (${r.email})` : ''}. התיקייה Afik HaNahal מוכנה.`)
      else toast(r.kind === 'api-off' ? 'ה-Drive API עוד לא מופעל ב-Google Cloud (הקישור להפעלה כאן למעלה)' : `הבדיקה נכשלה: ${r.error}`)
      await load()
    } catch (e) { toast(e.message) } finally { setTesting(false) }
  }
  const runSync = async ({ only = '', retryFailed = false } = {}) => {
    setSync({ running: true, uploaded: 0, left: t.pending, only })
    let uploaded = 0
    try {
      for (let i = 0; i < 40; i++) {
        const r = await api('assets-sync', { method: 'POST', body: JSON.stringify({ only, retryFailed: retryFailed && i === 0 }) })
        uploaded += r.uploaded || 0
        setSync({ running: true, uploaded, left: r.left, failed: r.failedTotal, only })
        if (r.done || r.stopped && !r.uploaded) break
      }
      await load()
      setSync(null); toast(uploaded ? `גובו ${uploaded} קבצים לדרייב` : 'הכל כבר מגובה בדרייב')
    } catch (e) { setSync(null); toast(e.code === 'not-connected' ? 'צריך לחבר קודם את Google Drive' : `הגיבוי נעצר: ${e.message}`); load() }
  }
  const runDownload = async (list, kind, how, pick = null) => {
    const entries = list.flatMap(a => entriesForAsset(a, { kinds: KIND_GROUPS[kind], pick }))
    if (!entries.length) return toast('אין קבצים להורדה')
    const name = list.length === 1 ? safeName(list[0].folderName || list[0].title) : `אפיק הנחל - ${list.length} נכסים`
    setDl({ done: 0, total: entries.length, label: how === 'folder' ? 'שומר לתיקייה' : 'מכין קובץ ZIP' })
    try {
      const onProgress = p => setDl(d => ({ ...d, ...p }))
      const r = how === 'folder' ? await saveToFolder(entries, { onProgress }) : await downloadZip(name, entries, { onProgress })
      toast(r.failed?.length ? `ירדו ${r.files || 0} קבצים · ${r.failed.length} נכשלו (נסו שוב)` : how === 'folder' ? `נשמרו ${r.files} קבצים בתיקייה ${r.folder || ''}` : `ירד קובץ ZIP עם ${r.files} קבצים (${fmtBytes(r.bytes)})`)
    } catch (e) { if (e.name !== 'AbortError') toast(`ההורדה נכשלה: ${e.message}`) }
    finally { setDl(null) }
  }
  // photo categories: saved at once (optimistic), the Drive folders follow on the next backup
  const patchTags = (key, tags) => setData(d => d && ({ ...d, assets: d.assets.map(a => a.key !== key ? a : { ...a, files: a.files.map(f => f.kind !== 'image' ? f : (({ cat, ...rest }) => (tags[f.key] ? { ...rest, cat: tags[f.key] } : rest))(f)) }) }))
  const setTags = async (asset, changes) => {
    const cur = Object.fromEntries(asset.files.filter(f => f.cat).map(f => [f.key, f.cat]))
    const next = { ...cur }; for (const [k, v] of Object.entries(changes)) { if (v) next[k] = v; else delete next[k] }
    patchTags(asset.key, next)
    try { const r = await api('assets-tags', { method: 'POST', body: JSON.stringify({ key: asset.key, tags: changes }) }); patchTags(asset.key, r.tags || {}) }
    catch (e) { patchTags(asset.key, cur); toast(`השמירה נכשלה: ${e.message}`) }
  }
  const classify = async (asset, all) => {
    const r = await api('assets-classify', { method: 'POST', body: JSON.stringify({ key: asset.key, all }) })
    patchTags(asset.key, r.tags || {})
    return r.done || 0
  }
  const toggle = k => setSel(s => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n })
  const selected = assets.filter(a => sel.has(a.key))

  if (err && !data) return <div className="al"><style>{AL_CSS}</style><div className="al-empty">לא הצלחנו לטעון את ספריית המדיה: {err} <button className="al-btn sm" onClick={load}>ניסיון חוזר</button></div></div>
  if (!data) return <div className="al" role="status"><style>{AL_CSS}</style><div className="al-empty">טוען את ספריית המדיה…</div></div>

  return (
    <div className="al">
      <style>{AL_CSS}</style>
      <div className="al-head">
        <div className="al-intro" style={{ minWidth: 0 }}>
          <h2>מדיה וגיבוי בענן</h2>
          <p>כל התמונות, הסרטונים והמסמכים של כל נכס, מכל מקום שבו נקלטו: מהאתר, מטופס הקליטה ומגלריית התמונות. כל נכס שאושר נשמר אוטומטית ב-Google Drive של אפיק הנחל בתיקייה אחת בשם הנכס, וכל נכס אפשר להוריד למחשב בלחיצה.</p>
        </div>
        <span className="al-sp"/>
        {connected && !data.drive.error ? <span className="al-pill ok" title={data.drive.email}><BIcon name="checkCircle" size={14}/>Google Drive מחובר{data.drive.email ? <span className="al-hide-m">{` · ${data.drive.email}`}</span> : null}</span>
          : connected ? <span className="al-pill warn" title={data.drive.email}><BIcon name="alert" size={14}/>Google Drive מחובר, אבל לא עובד</span>
          : <span className="al-pill"><BIcon name="cloud" size={14}/>Google Drive לא מחובר</span>}
        {connected && <button className="al-btn" onClick={testDrive} disabled={testing}><BIcon name="checkCircle" size={14}/>{testing ? 'בודק…' : <><span className="al-hide-m">בדיקת החיבור</span><span className="al-only-m">בדיקה</span></>}</button>}
        {(!connected || /פג|לחבר מחדש/.test(data.drive.error || '')) && <button className="al-btn pri" onClick={connectDrive}><BIcon name="link" size={14}/>{connected ? 'חיבור מחדש' : 'חיבור Google Drive'}</button>}
        <button className="al-btn ic" onClick={load} title="רענון" aria-label="רענון"><BIcon name="refresh" size={15}/></button>
      </div>

      {connected && data.drive.error && (
        <div className="al-note" role="alert"><BIcon name="alert" size={18}/>
          <div><b>הגיבוי ל-Google Drive לא עובד כרגע.</b> {data.drive.error}
            {data.drive.errorLink && <div style={{ marginTop: 8 }}><a href={data.drive.errorLink} target="_blank" rel="noopener noreferrer">הפעלת ה-API ב-Google Cloud ↗</a> · אחרי ההפעלה: "בדיקת החיבור".</div>}
          </div>
        </div>
      )}
      {!connected && (
        <div className="al-note"><BIcon name="cloud" size={18}/>
          <div><b>חיבור Google Drive בשני צעדים:</b>
            <ol>
              <li>ב-Google Cloud (הפרויקט של היומן) להפעיל את <a href="https://console.cloud.google.com/apis/library/drive.googleapis.com" target="_blank" rel="noopener noreferrer">Google Drive API ↗</a> (כפתור Enable). אם כבר מופעל, אפשר לדלג.</li>
              <li>ללחוץ "חיבור Google Drive", להיכנס כ-afik.hanahal@gmail.com ולאשר. בסוף לחזור לכאן וללחוץ "בדיקת החיבור".</li>
            </ol>
          </div>
        </div>
      )}
      <div className="al-kpis">
        <div className="al-kpi"><b>{t.assets || 0}</b><span>נכסים</span></div>
        <div className="al-kpi"><b>{t.files || 0}</b><span>קבצים</span></div>
        <div className="al-kpi al-hide-m"><b>{t.images || 0}</b><span>תמונות</span></div>
        <div className="al-kpi al-hide-m"><b>{t.videos || 0}</b><span>סרטונים</span></div>
        <div className="al-kpi al-hide-m"><b>{t.docs || 0}</b><span>מסמכים</span></div>
        <div className="al-kpi ok"><b>{t.synced || 0}</b><span>מגובים בדרייב</span></div>
        <div className={`al-kpi${t.pending ? ' warn' : ''}`}><b>{t.pending || 0}</b><span>ממתינים לגיבוי</span></div>
        <div className={`al-kpi${t.failed ? ' bad' : ''}`}><b>{t.failed || 0}</b><span>נכשלו</span></div>
        <div className="al-kpi"><b style={{ fontSize: 15, paddingTop: 4 }}>{ago(t.lastRun?.at)}</b><span>גיבוי אחרון</span></div>
      </div>

      <div className="al-panel">
        <div className="t">
          {!connected ? <><b>הגיבוי האוטומטי עוד לא פעיל.</b> חברו את Google Drive של המשרד פעם אחת, ומאותו רגע כל נכס חדש וכל קובץ שמתווסף נשמרים בתיקייה <b>Afik HaNahal</b> (תיקייה לכל נכס, בשם הכתובת והגודל) בלי לעשות כלום (כל 15 דקות, ובלחיצה על "גיבוי עכשיו").</>
            : sync ? <><b>מגבה לדרייב…</b> הועלו {sync.uploaded} קבצים{sync.left != null ? ` · נותרו ${sync.left}` : ''}. אפשר להמשיך לעבוד, לא לסגור את הלשונית.</>
            : t.pending || t.failed ? <><b>{t.pending ? `${t.pending} קבצים ממתינים לגיבוי.` : ''}{t.failed ? ` ${t.failed} נכשלו.` : ''}</b> הגיבוי האוטומטי רץ כל 15 דקות; אפשר גם עכשיו.</>
            : <><b>הכל מגובה.</b> כל נכס שמור בתיקייה משלו ב-Google Drive, לפי סוג הקבצים. הגיבוי לא מוחק אף פעם קובץ מהדרייב.</>}
          {sync && <div className="al-prog" style={{ marginTop: 8 }}><i style={{ width: `${t.files ? Math.round(100 * (t.synced + sync.uploaded) / t.files) : 0}%` }}/></div>}
        </div>
        {connected && <button className="al-btn go" onClick={() => runSync()} disabled={!!sync}><BIcon name="refresh" size={14}/>{sync ? 'מגבה…' : 'גיבוי עכשיו'}</button>}
        {connected && t.failed > 0 && <button className="al-btn" onClick={() => runSync({ retryFailed: true })} disabled={!!sync}><span className="al-hide-m">ניסיון חוזר לקבצים שנכשלו</span><span className="al-only-m">ניסיון חוזר</span></button>}
        {data.drive.assetsRoot && <a className="al-btn" href={data.drive.assetsRoot} target="_blank" rel="noreferrer"><BIcon name="external" size={14}/>פתיחה בדרייב</a>}
        <button className="al-btn" onClick={() => runDownload(assets, 'all', 'zip')} disabled={!!dl || !assets.length} title="ZIP אחד עם תיקייה לכל נכס"><BIcon name="download" size={14}/>הורדת הכל</button>
      </div>

      <div className="al-bar">
        <input className="al-search" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="חיפוש לפי נכס, כתובת או שם קובץ…" aria-label="חיפוש"/>
        <div className="al-chiprow">{[['all', 'הכל', assets.length], ['site', 'באתר', assets.filter(a => a.source === 'property').length], ['intake', 'מטופס הקליטה', assets.filter(a => a.source === 'intake').length], ['pending', 'לא מגובים עדיין', assets.filter(a => !a.hold && a.status.synced < a.status.total).length], ['failed', 'עם שגיאות', assets.filter(a => a.status.failed).length]].map(([k, l, n]) => (
          <button key={k} className="al-chip" aria-pressed={filter === k} onClick={() => setFilter(k)}>{l} · {n}</button>
        ))}</div>
        <span className="al-sp"/>
        <button className="al-btn ic" aria-pressed={view === 'grid'} onClick={() => setView('grid')} title="כרטיסים" aria-label="תצוגת כרטיסים" style={view === 'grid' ? { borderColor: 'var(--au-brand)' } : undefined}><BIcon name="grid" size={15}/></button>
        <button className="al-btn ic" aria-pressed={view === 'list'} onClick={() => setView('list')} title="רשימה" aria-label="תצוגת רשימה" style={view === 'list' ? { borderColor: 'var(--au-brand)' } : undefined}><BIcon name="list" size={15}/></button>
      </div>

      {!shown.length ? <div className="al-empty">{assets.length ? 'אין נכסים שמתאימים לחיפוש.' : 'עוד אין נכסים עם קבצים.'}</div> : view === 'grid' ? (
        <div className="al-grid">
          {shown.map(a => (
            <div key={a.key} className={`al-card${sel.has(a.key) ? ' sel' : ''}`}>
              <button className="al-cover" onClick={() => setOpen(a.key)} aria-label={`פתיחת ${a.title}`}>
                {a.cover ? <img src={thumb(a.cover)} alt="" loading="lazy"/> : <BIcon name="image" size={30}/>}
                <span className="al-src">{srcLabel(a)}</span>
              </button>
              <button className="al-selbox" onClick={() => toggle(a.key)} aria-pressed={sel.has(a.key)} aria-label={`בחירת ${a.title}`}>{sel.has(a.key) && <BIcon name="check" size={14} sw={2.2}/>}</button>
              <div className="al-body">
                <button className="al-name" onClick={() => setOpen(a.key)}>{a.title}</button>
                <div className="al-sub">{[a.address, a.type, a.createdAt ? new Date(a.createdAt).toLocaleDateString('he-IL', { timeZone: 'Asia/Jerusalem' }) : ''].filter(Boolean).join(' · ')}</div>
                <div className="al-counts"><span><BIcon name="image" size={13}/>{COUNT(a, ['image'])}</span><span><BIcon name="film" size={13}/>{COUNT(a, ['video'])}</span><span><BIcon name="doc" size={13}/>{COUNT(a, ['doc', 'plan', 'other'])}</span></div>
                <StatusChip s={a.status} connected={connected}/>
                <div className="al-acts" style={{ position: 'relative' }}>
                  <button ref={el => { menuAnchor.current[a.key] = el }} className="al-btn sm pri" onClick={() => setMenuFor(m => m === a.key ? '' : a.key)} aria-haspopup="menu" aria-expanded={menuFor === a.key} disabled={!!dl}><BIcon name="download" size={13}/>הורדה</button>
                  {menuFor === a.key && <DownloadMenu asset={a} anchor={menuAnchor.current[a.key]} onRun={runDownload} onClose={() => setMenuFor('')}/>}
                  {a.status.link && <a className="al-btn sm" href={a.status.link} target="_blank" rel="noreferrer"><BIcon name="external" size={13}/>בדרייב</a>}
                  <button className="al-btn sm" onClick={() => setOpen(a.key)}>כל הקבצים</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="al-list">
          {shown.map(a => (
            <div key={a.key} className="al-row">
              <input type="checkbox" checked={sel.has(a.key)} onChange={() => toggle(a.key)} aria-label={`בחירת ${a.title}`}/>
              {a.cover ? <img src={thumb(a.cover, 160)} alt="" loading="lazy"/> : <span className="ph"/>}
              <div style={{ minWidth: 0 }}>
                <button className="al-name" onClick={() => setOpen(a.key)} style={{ display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>{a.title}</button>
                <div className="al-sub">{srcLabel(a)} · {COUNT(a, ['image'])} תמונות · {COUNT(a, ['video'])} סרטונים · {COUNT(a, ['doc', 'plan', 'other'])} מסמכים</div>
              </div>
              <div className="hide-sm"><StatusChip s={a.status} connected={connected}/></div>
              <div style={{ display: 'flex', gap: 6, position: 'relative' }}>
                <button ref={el => { menuAnchor.current[a.key] = el }} className="al-btn sm ic" onClick={() => setMenuFor(m => m === a.key ? '' : a.key)} title="הורדה" aria-label={`הורדת ${a.title}`} disabled={!!dl}><BIcon name="download" size={14}/></button>
                {menuFor === a.key && <DownloadMenu asset={a} anchor={menuAnchor.current[a.key]} onRun={runDownload} onClose={() => setMenuFor('')}/>}
                {a.status.link && <a className="al-btn sm ic" href={a.status.link} target="_blank" rel="noreferrer" title="בדרייב" aria-label="פתיחה בדרייב"><BIcon name="external" size={13}/></a>}
              </div>
            </div>
          ))}
        </div>
      )}

      {selected.length > 0 && (
        <div className="al-sel-bar">
          <b>{selected.length} נכסים נבחרו</b>
          <button className="al-btn sm pri" onClick={() => runDownload(selected, 'all', 'zip')} disabled={!!dl}><BIcon name="download" size={13}/>הורדה כ-ZIP אחד</button>
          {canSaveToFolder() && <button className="al-btn sm" onClick={() => runDownload(selected, 'all', 'folder')} disabled={!!dl}><BIcon name="folder" size={13}/>שמירה לתיקייה</button>}
          <button className="al-btn sm" onClick={() => runDownload(selected, 'images', 'zip')} disabled={!!dl}>רק התמונות</button>
          <span className="al-sp"/>
          <button className="al-btn sm" onClick={() => setSel(new Set(shown.map(a => a.key)))}>בחירת כל המוצגים</button>
          <button className="al-btn sm" onClick={() => setSel(new Set())}>ניקוי</button>
        </div>
      )}

      {openAsset && <AssetDrawer asset={openAsset} connected={connected} log={data.log} toast={toast} syncing={sync?.only === openAsset.key} onClose={() => setOpen(null)} onRun={runDownload} onSyncOne={a => runSync({ only: a.key })} onTags={setTags} onClassify={classify}/>}
      {dl && <div className="al-toast" role="status">{dl.label}… {dl.done}/{dl.total}{dl.bytes ? ` · ${fmtBytes(dl.bytes)}` : ''}{dl.failed ? ` · ${dl.failed} נכשלו` : ''}</div>}
      {!dl && toastMsg && <div className="al-toast" role="status">{toastMsg}</div>}
    </div>
  )
}
