import { adminToken, adminUser } from './adminAuth.js'
// ─── ADMIN DASHBOARD ─────────────────────────────────────────────────────────
// Split out of App.jsx so public visitors never download or parse it (~4,500 lines).
// App.jsx loads it on demand: const AdminPanel = lazyWithRetry(() => import('./AdminPanel.jsx'))
// Shared constants / helpers still live in App.jsx and are imported back from there — that is a
// dynamic→static cycle, which is safe: by the time this chunk evaluates, App.jsx already has.
import { MOBILE_MSG_CSS } from './mobileMessagingCSS.js'
import { useWaiting } from './lib/waWaiting.js'
import { externalizeInlinePhotos } from './inlinePhotos.js'
import { onSync, busUp, debounce } from './lib/syncBus.js'
import { setSharedAutoConfig, onSharedAutoConfig } from './lib/autoConfigStore.js'
import { setSharedLeads } from './lib/leadsStore.js'
import { setSharedProperties } from './lib/propertiesStore.js'
import { Component, useState, useEffect, useRef, useCallback, useMemo, lazy, Suspense } from 'react'
import { LAYERS_DEF as GM_LAYERS, BG_OPTIONS as GM_BG_OPTIONS, LAYER_CATS_DEF as GM_LAYER_CATS } from './govmapLayers.js'
import { FaFileSignature } from './brandIconAdapters.jsx'
import { FaFacebookF, FaInstagram, FaBed, FaLeaf, FaWhatsapp, FaBalanceScale, FaHeart, FaMobileAlt, FaTabletAlt, FaThumbsUp, FaCrown, FaMousePointer, FaDollarSign } from 'react-icons/fa'
import { FaSun, FaMoon, FaPlus, FaEnvelope, FaRulerCombined, FaBuilding, FaTools, FaMapMarkerAlt, FaPhone, FaCalendarAlt, FaTimes, FaFileAlt, FaHome, FaSearch, FaHandshake, FaLock, FaKey, FaGlobe, FaBolt, FaChartLine, FaEye, FaPlay, FaFire, FaShareAlt, FaCamera, FaUser, FaUsers, FaDesktop, FaRobot, FaExclamationTriangle, FaChartBar, FaImage, FaPencilAlt, FaVideo, FaLink, FaCheckCircle, FaTrash, FaClipboardList } from './brandIconAdapters.jsx'
// Seller intake submissions (from the public /sell form) — lazy, admin-only
const SellerSubmissionsTab = lazy(() => import('./SellerSubmissionsTab.jsx'))
const BookingAdminTab = lazy(() => import('./BookingAdminTab.jsx'))
const MediaLibraryTab = lazy(() => import('./MediaLibraryTab.jsx'))
const AssetLibraryTab = lazy(() => import('./AssetLibraryTab.jsx'))
const WaIntelTab = lazy(() => import('./WaIntelTab.jsx'))
const AdsTab = lazy(() => import('./AdsTab.jsx'))
const MarketTab = lazy(() => import('./MarketTab.jsx'))
const ConnectionsTab = lazy(() => import('./ConnectionsTab.jsx'))
const PropertyTrash = lazy(() => import('./PropertyTrash.jsx'))
const MarketingCenter = lazy(() => import('./MarketingCenter.jsx'))
const TeamUsersTab = lazy(() => import('./TeamUsersTab.jsx'))
const SeoTab = lazy(() => import('./SeoTab.jsx'))
const BehindTab = lazy(() => import('./BehindTab.jsx'))
import SmartVoiceInput, { VoiceHost } from './SmartVoiceInput.jsx'
const VideoStudioTab = lazy(() => import('./VideoStudioTab.jsx'))
const SocialInboxTab = lazy(() => import('./SocialInboxTab.jsx'))
const DocumentsTab = lazy(() => import('./DocumentsTab.jsx'))
const ContentEditorTab = lazy(() => import('./ContentEditorTab.jsx'))
const AutomationsTab = lazy(() => import('./AutomationsTab.jsx'))
const GA4Tab = lazy(() => import('./GA4Tab.jsx'))
const SiteLocalTab = lazy(() => import('./SiteLocalTab.jsx'))
const AdminHome = lazy(() => import('./AdminHome.jsx'))
const LeadCardLazy = lazy(() => import('./LeadsBoard.jsx').then(m => ({ default: m.LeadCardWithStages })))
const PropertyShare = lazy(() => import('./PropertyShare.jsx'))
// the screens the office opens most are fetched while the admin is idle (not on a saver connection), so a tab opens at once
function warmTabs() {
  try { if (navigator.connection?.saveData) return } catch {}
  const go = () => { for (const f of [() => import('./SocialInboxTab.jsx'), () => import('./GreenAPIChat.jsx'), () => import('./LeadsBoard.jsx'), () => import('./MetaLeadsTab.jsx'), () => import('./DocumentsTab.jsx'), () => import('./AutomationsTab.jsx')]) f().catch(() => {}) }
  if ('requestIdleCallback' in window) window.requestIdleCallback(go, { timeout: 6000 }); else setTimeout(go, 2500)
}
import PropertyGallery, { PropertiesHeader, QuickFormDrawer, FormSection } from './PropertyGallery.jsx'
import { autoApi, StageSendPrompt } from './AutomationsApi.jsx'
import { useAdminTheme, ADMIN_THEME_CSS } from './adminTheme.js'
import { ADMIN_FEEL_CSS, hookTouchActive } from './adminFeel.js'
import { requestCreate } from './lib/createBus.js'
import { AdminBottomNav, CreateSheet, MoreSheet, OfflineBar, MOBILE_NAV_CSS, BOTTOM_IDS } from './AdminMobileNav.jsx'
import { bi, BIcon, Glyph, IconText, stripLead, BrandEmpty, BRAND_ICON_CSS } from './brandIcons.jsx'
import { mergeBrief } from '../lib/lead-intel.js'
import { onSite } from '../lib/prop-view.js'
import { withPriceHistory } from '../lib/price-history.js'
import CommandPalette, { useCommandHotkey } from './CommandPalette.jsx'
import { onWaLive } from './lib/waLive.js'
import { watchBuild, reloadOnce } from './lib/appVersion.js'
import { notifyPrefs, isViewing, playMessageSound, desktopNotify, bumpTab } from './lib/waNotify.js'
import { alertText, mergeAlert } from './lib/waInbox.js'
import { leadCampaign } from './lib/leadFields.js'
import WaFace from './WaFace.jsx'
import TaskAlerts from './TaskAlerts.jsx'
import { closeForStage, updateTasks } from '../lib/follow-up.js'
import { notifyPropertiesChanged, mirrorProperty, mirrorProperties, mirrorDelete } from './siteRebuild.js'
import { fetchAdminProperties, LeadsBoard, GreenAPIChat, MetaLeadsTab, SupermetricsTab, PropertyWizard, API_BASE, CONTACTS_API, condFetchJson, DARK_C, useTheme, TEAM, G, Logo, LEADS_STORE, LEADS_DELETED, LEADS_TRASH, ANALYTICS_KEY, META_LEAD_PAGES_KEY, WA_DEFAULT_TEMPLATE, _cloudSettings, CATEGORIES, EMPTY_PROP, CONDITION_OPTIONS, ENTRY_OPTIONS, ADMIN_DRAFT_KEY, toMapsEmbed, imgFallback, thumbImg, sortByOrder, TEAM_KEY, setCloudSettings } from './App.jsx'

// Tab ↔ URL deep-link mapping (module-level so both AdminPanel and main app can use it)
const ADMIN_TAB_TO_PATH = { overview:'overview', props:'properties', leads:'leads', sellers:'properties-intake', bookings:'bookings', docs:'documents', media:'media', assets:'assets', waleads:'wa-leads', ads:'ads', market:'marketplace', connections:'connections', seo:'seo', behind:'behind', studio:'studio', content:'content', chats:'chats', social:'social', automations:'automations', meta:'lead-center', analytics:'analytics', supermetrics:'performance', team:'team', settings:'settings', counters:'counters', live:'live' }
const ADMIN_PATH_TO_TAB = Object.fromEntries(Object.entries(ADMIN_TAB_TO_PATH).map(([k,v])=>[v,k]))
// Screens that own the whole content area (their own scrolling, a pinned composer) — no page padding / page scroll around them
const FULL_TABS = new Set(['chats', 'leads', 'meta', 'content', 'social'])
// short labels for the phone's bottom bar (the drawer and the top bar keep the full names)
// Phones: the soft keyboard. The shell follows the visual viewport (iOS keeps the layout viewport and slides the page
// under the keyboard, so a 100dvh shell put the composer behind it), and while typing the bottom bar steps aside.
function useKeyboardViewport(on) {
  useEffect(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null
    if (!on || !vv) return
    const root = document.documentElement
    // the baseline is taken by the LAYOUT width (window.innerWidth): a pinch zoom shrinks vv.width and used to read as a rotation,
    // so the keyboard was "forgotten" and the layout flipped back and forth while typing
    let full = vv.height, w = window.innerWidth, raf = 0, settle = 0, lastField = null, open = false
    const vars = { '--app-h': '', '--vv-top': '', '--kb-bottom': '' }
    const setVar = (k, px) => { const v = `${px}px`; if (vars[k] === v) return; const old = parseFloat(vars[k]); if (Number.isFinite(old) && Math.abs(old - px) < 3) return; vars[k] = v; root.style.setProperty(k, v) }
    const clearVars = () => { for (const k of Object.keys(vars)) { vars[k] = ''; root.style.removeProperty(k) } }
    const editable = el => !!el && (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || (el.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|range|file|color)$/i.test(el.type)) || el.isContentEditable)
    const apply = () => {
      raf = 0
      if (vv.scale > 1.02) return   // the person zoomed in: leave everything as it is
      if (Math.abs(window.innerWidth - w) > 40) { w = window.innerWidth; full = vv.height }   // rotated: a new baseline
      if (!editable(document.activeElement)) full = Math.max(full, vv.height)
      const kb = editable(document.activeElement) && full - vv.height > 140
      if (kb !== open) root.classList.toggle('kb-open', kb)
      // iOS Safari doesn't shrink the layout viewport for the keyboard: it pans the visual one (vv.offsetTop), so a shell pinned
      // to top:0 slid up behind the address bar (the header vanished) and left a black strip between the composer and the
      // keyboard. The shell follows the visible area: top = offsetTop, height = what is left above the keyboard.
      if (kb) {
        setVar('--app-h', Math.round(vv.height)); setVar('--vv-top', Math.max(0, Math.round(vv.offsetTop)))
        setVar('--kb-bottom', Math.max(0, Math.round(window.innerHeight - vv.offsetTop - vv.height)))
        // once, when the keyboard opens — doing it on every pan fought iOS's own scroll and made the window flicker
        if (!open && window.scrollY && !document.activeElement?.closest?.('[role="dialog"]')) window.scrollTo(0, 0)
        // a window (lead card, new lead, call summary, task…) now fits above the keyboard: bring the field into its view — only
        // when it is really hidden (a field just tapped is on screen already), at once, never a smooth scroll that iOS fights
        const el = document.activeElement
        if (el !== lastField && el?.closest?.('[role="dialog"]')) {
          lastField = el
          setTimeout(() => { try { if (document.activeElement === el) keepInView(el) } catch {} }, 160)
        }
      } else { lastField = null; clearVars() }
      open = kb
    }
    // one instant, minimal scroll of the window's own scroller, and only when the field is hidden or too close to the keyboard —
    // the room under it is for the button that usually follows a field (the lead card's "שמור"); a sticky footer bar is the limit
    const keepInView = el => {
      let sc = el.parentElement
      while (sc && !(sc.scrollHeight > sc.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement
      const dlg = el.closest('[role="dialog"]')
      const foot = dlg?.querySelector('.dw-foot, .lp-form-foot, .fv-modal-foot, [data-sticky-foot]')
      const r = el.getBoundingClientRect()
      const top = Math.max(vv.offsetTop, sc ? sc.getBoundingClientRect().top : 0) + 8
      let bottom = Math.min(vv.offsetTop + vv.height, sc ? sc.getBoundingClientRect().bottom : 1e9)
      if (foot) bottom = Math.min(bottom, foot.getBoundingClientRect().top)
      const room = foot ? 8 : 56
      const delta = r.top < top ? r.top - top : r.bottom + room > bottom ? Math.min(r.bottom + room - bottom, r.top - top) : 0
      if (Math.abs(delta) > 2) { if (sc) sc.scrollTop += delta; else el.scrollIntoView({ block: 'nearest', behavior: 'auto' }) }
    }
    const later = () => { if (!raf) raf = requestAnimationFrame(apply) }
    // while the keyboard animates / iOS pans to a field, the viewport reports a stream of in-between values: wait until it is still
    const calm = () => { clearTimeout(settle); settle = setTimeout(later, open ? 90 : 0) }
    vv.addEventListener('resize', calm); vv.addEventListener('scroll', calm)
    const out = () => setTimeout(later, 120)
    document.addEventListener('focusin', later); document.addEventListener('focusout', out)
    return () => { vv.removeEventListener('resize', calm); vv.removeEventListener('scroll', calm); document.removeEventListener('focusin', later); document.removeEventListener('focusout', out); clearTimeout(settle); root.classList.remove('kb-open'); clearVars(); if (raf) cancelAnimationFrame(raf) }
  }, [on])
}

// ─── LOGO UPLOAD (single image, compressed) ──────────────────────────────────
function LogoUpload({ logo, onChange }) {
  const { C } = useTheme()
  const [loading, setLoading] = useState(false)

  const compress = file => new Promise(res => {
    const reader = new FileReader()
    reader.onload = e => {
      const img = new Image()
      img.onload = () => {
        const MAX = 400
        let w = img.width, h = img.height
        if (w > MAX) { h = Math.round(h * MAX / w); w = MAX }
        const cv = document.createElement('canvas')
        cv.width = w; cv.height = h
        cv.getContext('2d').drawImage(img, 0, 0, w, h)
        res(cv.toDataURL('image/png', 0.9))
      }
      img.src = e.target.result
    }
    reader.readAsDataURL(file)
  })

  const onFile = async e => {
    const file = e.target.files?.[0]
    if (!file || !file.type.startsWith('image/')) return
    setLoading(true)
    const compressed = await compress(file)
    onChange(compressed)
    setLoading(false)
    e.target.value = ''
  }

  return (
    <div style={{ display:'flex', alignItems:'center', gap:16 }}>
      {logo ? (
        <div style={{ position:'relative', flexShrink:0 }}>
          <img src={logo} alt="לוגו" style={{ width:80, height:80, objectFit:'contain', background:'rgba(var(--ov),.06)', borderRadius:12, border:`1px solid ${C.purple}33`, padding:6 }}/>
          <button onClick={() => onChange('')}
            style={{ position:'absolute', top:-8, right:-8, width:22, height:22, borderRadius:'50%', background:'#B4453F', border:'none', color:'#fff', fontSize:12, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', lineHeight:1 }}>×</button>
        </div>
      ) : (
        <div style={{ width:80, height:80, borderRadius:12, border:`2px dashed ${C.purple}44`, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, background:'rgba(var(--ov),.02)' }}>
          <FaImage size={20} style={{ opacity:.25, color:C.purple }}/>
        </div>
      )}
      <div>
        <label style={{ display:'inline-flex', alignItems:'center', gap:8, padding:'9px 16px', background:`${C.purple}18`, border:`1px solid ${C.purple}44`, borderRadius:8, color:C.purple, fontSize:12, fontWeight:700, cursor:'pointer', fontFamily:'inherit', transition:'var(--tr-fast, all .15s)' }}
          onMouseEnter={e=>e.currentTarget.style.background=`${C.purple}30`}
          onMouseLeave={e=>e.currentTarget.style.background=`${C.purple}18`}>
          <input type="file" accept="image/*" onChange={onFile} style={{ display:'none' }}/>
          {loading ? 'מעבד...' : logo ? 'החלף לוגו' : 'העלה לוגו'}
        </label>
        <div style={{ fontSize:10, color:`${C.cream}44`, marginTop:5 }}>PNG/SVG שקוף · מומלץ</div>
      </div>
    </div>
  )
}

// ─── IMAGE UPLOAD (drag & drop + reorder) ────────────────────────────────────
function ImageUpload({ images, onChange }) {
  const [dragOver, setDragOver] = useState(false)
  const [dragIdx, setDragIdx]   = useState(null)
  const [overIdx, setOverIdx]   = useState(null)
  const [loading, setLoading]   = useState(false)
  const [uploadError, setUploadError] = useState(false)

  const compress = file => new Promise(res => {
    const reader = new FileReader()
    reader.onload = e => {
      const img = new Image()
      img.onload = () => {
        const MAX = 1600
        let w = img.width, h = img.height
        if (w > MAX) { h = Math.round(h * MAX / w); w = MAX }
        const cv = document.createElement('canvas')
        cv.width = w; cv.height = h
        cv.getContext('2d').drawImage(img, 0, 0, w, h)
        res(cv.toDataURL('image/jpeg', 0.8))
      }
      img.onerror = () => res(null)
      img.src = e.target.result
    }
    reader.readAsDataURL(file)
  })

  // Persist a photo optimally: upload the compressed copy to Supabase Storage and
  // keep only the short URL on the property. Storing base64 inline bloats the DB
  // row and every /api/properties payload (slower admin load + more egress). Falls
  // back to inline base64 only if the upload endpoint is unavailable, so saving
  // never breaks.
  const persist = async file => {
    const dataUrl = await compress(file)
    if (!dataUrl) return null
    if (API_BASE) {
      try {
        const blob = await (await fetch(dataUrl)).blob()
        const fd = new FormData()
        fd.append('file', new File([blob], 'photo.jpg', { type: 'image/jpeg' }))
        const r = await fetch(`${API_BASE}/api/upload/image`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${adminToken()}` },
          body: fd,
        })
        if (r.ok) {
          const data = await r.json().catch(() => null)
          if (data?.url) return data.url
        }
      } catch {}
    }
    // Render unavailable: upload straight to Supabase Storage through a signed URL (the same route the
    // property wizard uses). Never inline base64 — one inlined photo bloats every property-list response.
    try {
      const blob = await (await fetch(dataUrl)).blob()
      const meta = await fetch('/api/seller-form?action=wizard-upload-url', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` },
        body: JSON.stringify({ name: 'photo.jpg', type: 'image/jpeg', size: blob.size, kind: 'image' }) }).then(r => (r.ok ? r.json() : null)).catch(() => null)
      if (meta?.signedUrl && meta?.url) {
        const put = await fetch(meta.signedUrl, { method: 'PUT', headers: { 'Content-Type': 'image/jpeg', 'x-upsert': 'true', 'cache-control': 'max-age=31536000' }, body: blob })
        if (put.ok) return meta.url
      }
    } catch {}
    setUploadError(true)
    return null
  }

  const MAX_IMAGES = 20
  const addFiles = async files => {
    const remaining = Math.max(0, MAX_IMAGES - images.length)
    const allowed = Array.from(files).filter(f => f.type.startsWith('image/')).slice(0, remaining)
    if (!allowed.length) return
    setLoading(true)
    setUploadError(false)
    const results = (await Promise.all(allowed.map(persist))).filter(Boolean)
    onChange([...images, ...results])
    setLoading(false)
  }

  const onInputChange = async e => { await addFiles(e.target.files); e.target.value = '' }

  const onDropZone = async e => {
    e.preventDefault(); setDragOver(false)
    await addFiles(e.dataTransfer.files)
  }

  const remove = i => onChange(images.filter((_, j) => j !== i))
  const setMain = i => onChange([images[i], ...images.filter((_, j) => j !== i)])

  // Drag-to-reorder handlers
  const onDragStart = (e, i) => { setDragIdx(i); e.dataTransfer.effectAllowed = 'move' }
  const onDragEnter = (e, i) => { e.preventDefault(); setOverIdx(i) }
  const onDragOver  = e => { e.preventDefault(); e.dataTransfer.dropEffect = 'move' }
  const onDragEnd   = () => {
    if (dragIdx !== null && overIdx !== null && dragIdx !== overIdx) {
      const arr = [...images]
      const [item] = arr.splice(dragIdx, 1)
      arr.splice(overIdx, 0, item)
      onChange(arr)
    }
    setDragIdx(null); setOverIdx(null)
  }

  const cell = { position:'relative', aspectRatio:'4/3', borderRadius:10, overflow:'hidden', background:'rgba(var(--ov),.05)', userSelect:'none' }

  return (
    <div>
      {/* Drop zone */}
      {images.length < MAX_IMAGES && (
      <div
        onDrop={onDropZone}
        onDragOver={e => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        style={{
          border: `2px dashed ${dragOver ? 'rgba(var(--brand-rgb),.8)' : 'rgba(var(--brand-rgb),.3)'}`,
          borderRadius: 10,
          padding: '14px 16px',
          background: dragOver ? 'rgba(var(--brand-rgb),.08)' : 'rgba(var(--ov),.02)',
          textAlign: 'center',
          marginBottom: 10,
          transition: 'var(--tr-ui, all .2s)',
          cursor: 'pointer',
        }}
        onClick={() => document.getElementById('img-upload-input').click()}
      >
        <input id="img-upload-input" type="file" accept="image/*" multiple onChange={onInputChange} style={{ display:'none' }}/>
        {loading ? (
          <div style={{ fontSize:12, color:'rgba(var(--ink),.5)', letterSpacing:'.04em' }}>מעבד תמונות...</div>
        ) : (
          <>
            <FaImage size={20} style={{ marginBottom:4, opacity:.3, color:'rgba(var(--ink),.6)' }}/>
            <div style={{ fontSize:12, color:'rgba(var(--ink),.6)', fontWeight:600 }}>גרור תמונות לכאן או לחץ לבחירה</div>
            <div style={{ fontSize:10, color:'rgba(var(--ink),.3)', marginTop:3 }}>עד {MAX_IMAGES - images.length} תמונות נוספות · JPEG/PNG/WEBP</div>
            {uploadError && <div style={{ fontSize:12, color:'#B4453F', fontWeight:700, marginTop:8 }}>העלאת התמונה נכשלה — בדקו את החיבור ונסו שוב (התמונה לא נשמרה)</div>}
          </>
        )}
      </div>
      )}

      {/* Thumbnails — draggable to reorder */}
      {images.length > 0 && (
        <div className="prop-img-grid" style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:8, marginBottom:6 }}>
          {images.map((src, i) => (
            <div key={i}
              draggable
              onDragStart={e => onDragStart(e, i)}
              onDragEnter={e => onDragEnter(e, i)}
              onDragOver={onDragOver}
              onDragEnd={onDragEnd}
              style={{
                ...cell,
                outline: overIdx === i && dragIdx !== i ? '2px solid rgba(var(--brand-rgb),.8)' : '2px solid transparent',
                opacity: dragIdx === i ? 0.45 : 1,
                cursor: 'grab',
                transition: 'opacity .15s, outline .15s',
              }}
            >
              <img src={src} style={{ width:'100%', height:'100%', objectFit:'cover', pointerEvents:'none' }} alt=""/>
              {i===0 && <div style={{ position:'absolute', bottom:0, right:0, left:0, background:'rgba(0,0,0,.65)', color:'#74C69A', fontSize:9, textAlign:'center', padding:'2px 0', fontWeight:700, letterSpacing:'.05em' }}>ראשית</div>}
              <div style={{ position:'absolute', top:3, right:3, display:'flex', gap:3 }}>
                {i!==0 && (
                  <button onClick={() => setMain(i)}
                    style={{ background:'rgba(0,0,0,.82)', border:'none', borderRadius:3, padding:'2px 6px', color:'#74C69A', cursor:'pointer', fontSize:8, fontWeight:700 }}>
                    ראשית
                  </button>
                )}
                <button onClick={() => remove(i)}
                  style={{ background:'rgba(180,0,0,.88)', border:'none', borderRadius:3, width:18, height:18, color:'white', cursor:'pointer', fontSize:13, lineHeight:1, display:'flex', alignItems:'center', justifyContent:'center' }}>
                  ×
                </button>
              </div>
              {/* Drag handle indicator */}
              <div style={{ position:'absolute', bottom:3, left:3, opacity:.4, pointerEvents:'none', fontSize:10 }}>⠿</div>
            </div>
          ))}
        </div>
      )}
      <div style={{ fontSize:10, color:'rgba(var(--ink),.3)', letterSpacing:'.03em' }}>
        גרור תמונות לשינוי סדר · תמונה ראשונה = תמונה ראשית
      </div>
    </div>
  )
}

// ─── PLATFORM SECTION ────────────────────────────────────────────────────────
const PLATFORM_CFG = {
  ga4: {
    name:'Google Analytics 4', color:'#FF6B35', Icon:FaChartBar,
    id:'G-X1S3XX7TRV',
    url:'https://analytics.google.com/analytics/web/#/p/reports/realtime/overview',
    desc:'דוח בזמן אמת, מקורות תנועה, קהלים ומשפכי המרה',
    metrics:[
      { label:'משתמשים פעילים כרגע',  Icon:FaUser,        note:'זמן אמת' },
      { label:'ביקורים ב-30 יום',      Icon:FaCalendarAlt, note:'חודש אחרון' },
      { label:'שיעור המרה',            Icon:FaBalanceScale, note:'יעד: יצירת קשר' },
      { label:'זמן ממוצע בדף',         Icon:FaEye,         note:'שניות' },
    ],
    deepLinks:[
      { label:'סקירה כללית',     path:'#/p/reports/realtime/overview' },
      { label:'רכישת משתמשים',  path:'#/p/reports/acquisition/acquisition-overview' },
      { label:'ביצועי דפים',    path:'#/p/reports/engagement/pages-and-screens' },
      { label:'אירועים',        path:'#/p/reports/engagement/events' },
    ],
  },
  meta: {
    name:'Meta Business Suite', color:'#1877F2', Icon:FaFacebookF,
    id:'Pixels: 1311196023271539 + 1341264237748951',
    url:'https://business.facebook.com/latest/home',
    desc:'ניהול קמפיינים, קהלי ריטרגטינג, ביצועי פרסומות',
    metrics:[
      { label:'הגעה של פוסטים',  Icon:FaEye,          note:'7 ימים' },
      { label:'קליקים על פרסומות', Icon:FaMousePointer, note:'אחרון' },
      { label:'עלות לקליק',      Icon:FaDollarSign,   note:'CPC' },
      { label:'המרות Pixel',     Icon:FaBolt,         note:'Lead + ViewContent' },
    ],
    deepLinks:[
      { label:'לוח בקרה',        path:'latest/home' },
      { label:'ניהול פרסומות',   path:'adsmanager/manage/ads' },
      { label:'Events Manager',  path:'events_manager' },
      { label:'קהלים',           path:'audience' },
    ],
  },
  instagram: {
    name:'Instagram Insights', color:'#E1306C', Icon:FaInstagram,
    id:'@afik.hanahal',
    url:'https://www.instagram.com/afik.hanahal/',
    desc:'ביצועי פוסטים, סטוריז, ריץ׳ ואינטראקציות',
    metrics:[
      { label:'עוקבים',           Icon:FaUsers,      note:'סה"כ' },
      { label:'הגעה שבועית',      Icon:FaEye,        note:'7 ימים' },
      { label:'אינטראקציות',      Icon:FaHeart,      note:'לייקים + תגובות' },
      { label:'לחיצות על פרופיל', Icon:FaLink,       note:'7 ימים' },
    ],
    deepLinks:[
      { label:'פרופיל',    path:'' },
      { label:'Reels',    path:'reels/' },
      { label:'תגיות',    path:'tagged/' },
    ],
  },
  logrocket: {
    name:'LogRocket Sessions', color:'#764ABC', Icon:FaVideo,
    id:'tkrebw/afik-hanahal',
    url:'https://app.logrocket.com/tkrebw/afik-hanahal',
    desc:'הקלטות מסך של משתמשים, מפות חום, שגיאות ו-network',
    metrics:[
      { label:'סשנים מוקלטים',  Icon:FaPlay,  note:'כל הזמן' },
      { label:'משתמשים ייחודיים',Icon:FaUser,  note:'30 ימים' },
      { label:'שגיאות JS',       Icon:FaTimes, note:'ב-7 ימים' },
      { label:'בקשות רשת',      Icon:FaGlobe, note:'ממוצע לסשן' },
    ],
    deepLinks:[
      { label:'סשנים',         path:'sessions' },
      { label:'שגיאות',        path:'errors' },
      { label:'Network',       path:'network' },
      { label:'ניתוח משתמשים', path:'users' },
    ],
  },
}

// ─── META GRAPH API LIVE PANEL ────────────────────────────────────────────────
const META_TOKEN_KEY = 'afik_meta_graph_token'
const META_APP_ID    = '2790974851265479'
// No token in the code: this file reaches every visitor's browser. The office pastes its own token (kept in this
// browser only, localStorage) — 2026-11-24, after the old ones were found public in the repository.
const META_TOKEN_DEFAULT = ''

function MetaGraphLive({ tab }) {
  const { C, isDark } = useTheme()
  const cardBg = isDark ? 'rgba(var(--ov),.03)' : 'rgba(0,0,0,.02)'

  const [token, setToken]           = useState(() => localStorage.getItem(META_TOKEN_KEY) || META_TOKEN_DEFAULT)
  const [tokenInput, setTokenInput] = useState('')
  const [editToken, setEditToken]   = useState(false)
  const [pages, setPages]           = useState([])
  const [pageData, setPageData]     = useState(null)
  const [igData, setIgData]         = useState(null)
  const [waPhones, setWaPhones]     = useState([])
  const [loading, setLoading]       = useState(false)
  const [error, setError]           = useState('')
  const [queryPath, setQueryPath]   = useState('/me?fields=id,name')
  const [queryResult, setQueryResult] = useState(null)
  const [querying, setQuerying]     = useState(false)
  const [tokenExpiry, setTokenExpiry] = useState(null)

  // ── Graph API helper ──────────────────────────────────────────────────
  const graph = async (path) => {
    const sep = path.includes('?') ? '&' : '?'
    const url = `https://graph.facebook.com/v25.0${path.startsWith('/') ? '' : '/'}${path}${sep}access_token=${token}`
    const r = await fetch(url)
    const d = await r.json()
    if (d.error) throw new Error(`${d.error.message} (${d.error.code})`)
    return d
  }

  // ── Check token validity ──────────────────────────────────────────────
  const checkToken = async (tk) => {
    try {
      const url = `https://graph.facebook.com/debug_token?input_token=${tk}&access_token=${tk}`
      const r = await fetch(url)
      const d = await r.json()
      if (d.data?.expires_at) setTokenExpiry(d.data.expires_at * 1000)
    } catch {}
  }

  // ── Load Meta data ────────────────────────────────────────────────────
  const loadData = async () => {
    if (!token) return
    setLoading(true)
    setError('')
    setPageData(null)
    setIgData(null)
    setWaPhones([])
    try {
      // Pages
      const accs = await graph('/me/accounts?fields=id,name,fan_count,followers_count,category,picture.type(small)')
      setPages(accs.data || [])
      const pg = accs.data?.[0]
      if (pg) {
        // Page detail + connected IG
        const pd = await graph(`/${pg.id}?fields=name,fan_count,followers_count,about,website,category,instagram_business_account,phone`)
        setPageData({ ...pg, ...pd })
        // Instagram
        if (pd.instagram_business_account?.id) {
          try {
            const ig = await graph(`/${pd.instagram_business_account.id}?fields=username,biography,followers_count,follows_count,media_count,profile_picture_url,website`)
            setIgData(ig)
          } catch {}
        }
        // WhatsApp phone numbers
        try {
          const wa = await graph(`/${META_APP_ID}/subscribed_apps?access_token=${token}`)
          setWaPhones(wa.data || [])
        } catch {}
      }
      await checkToken(token)
    } catch (e) { setError(e.message) }
    setLoading(false)
  }

  useEffect(() => { loadData() }, [token])
  // this browser is the office's: opening a client's signing link here never marks the document "opened" (SignPage → sign-open)
  useEffect(() => { try { localStorage.setItem('afik_office_device', '1') } catch {} }, [])
  useEffect(() => { hookTouchActive() }, [])

  const saveToken = () => {
    const t = tokenInput.trim()
    if (!t) return
    localStorage.setItem(META_TOKEN_KEY, t)
    setToken(t)
    setEditToken(false)
    setTokenInput('')
  }

  const runQuery = async () => {
    setQuerying(true)
    setQueryResult(null)
    try {
      const r = await graph(queryPath)
      setQueryResult(r)
    } catch (e) {
      setQueryResult({ error: e.message })
    }
    setQuerying(false)
  }

  const isExpired = tokenExpiry && tokenExpiry < Date.now()
  const expiresIn = tokenExpiry ? Math.max(0, Math.round((tokenExpiry - Date.now()) / 60000)) : null
  const expiryColor = !tokenExpiry ? C.purple : isExpired ? '#B4453F' : expiresIn < 60 ? '#B8693A' : '#2F8A5F'
  const expiryLabel = !tokenExpiry ? 'בדיקה...' : isExpired ? 'פג תוקף — עדכן טוקן' : expiresIn > 1440 ? `תקף — ${Math.round(expiresIn/1440)} ימים` : expiresIn > 60 ? `${Math.round(expiresIn/60)} שעות` : `${expiresIn} דקות`

  const inp = { width:'100%', padding:'9px 12px', background:'rgba(var(--ov),.05)', border:`1px solid ${C.purple}33`, borderRadius:8, color:C.cream, fontSize:13, fontFamily:'monospace', outline:'none', direction:'ltr', boxSizing:'border-box' }

  // ── Preset queries ────────────────────────────────────────────────────
  const PRESETS = [
    { label:'פרטי המשתמש',   path:'/me?fields=id,name,email' },
    { label:'עמודי הפייסבוק', path:'/me/accounts?fields=id,name,fan_count,followers_count,category' },
    ...(pageData?.id ? [
      { label:'סטטיסטיקת עמוד', path:`/${pageData.id}?fields=name,fan_count,followers_count,about` },
      { label:'פוסטים אחרונים', path:`/${pageData.id}/posts?fields=message,created_time,likes.summary(true),comments.summary(true)&limit=5` },
      { label:'Insights ייחודי',  path:`/${pageData.id}/insights?metric=page_impressions_unique,page_reach&period=week` },
    ] : []),
    ...(igData?.id ? [
      { label:'Instagram פרופיל', path:`/${igData.id}?fields=username,followers_count,media_count,biography` },
      { label:'IG מדיה אחרונה',   path:`/${igData.id}/media?fields=id,caption,media_type,timestamp,like_count,comments_count&limit=5` },
    ] : []),
    { label:'WA Phone Numbers', path:`/${META_APP_ID}/subscribed_apps` },
  ]

  // ── Render ────────────────────────────────────────────────────────────
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:14 }}>

      {/* Token bar */}
      <div style={{ display:'flex', alignItems:'center', gap:10, background:'rgba(var(--ov),.03)', border:`1px solid ${expiryColor}33`, borderRadius:12, padding:'12px 16px' }}>
        <div style={{ width:10, height:10, borderRadius:'50%', background:expiryColor, boxShadow:`0 0 8px ${expiryColor}`, flexShrink:0 }}/>
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ fontSize:11, fontWeight:700, color:expiryColor }}>Graph API Token — {expiryLabel}</div>
          <div style={{ fontSize:10, color:`${C.cream}44`, fontFamily:'monospace', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', marginTop:2 }}>{token.slice(0,28)}•••</div>
        </div>
        <button onClick={() => { setEditToken(v => !v); setTokenInput('') }}
          style={{ padding:'6px 14px', background:`${C.purple}18`, border:`1px solid ${C.purple}44`, borderRadius:7, color:C.purple, fontSize:11, fontWeight:700, cursor:'pointer', fontFamily:'inherit', flexShrink:0 }}>
          {editToken ? 'ביטול' : 'עדכן טוקן'}
        </button>
        <button onClick={loadData} disabled={loading}
          style={{ padding:'6px 12px', background:'rgba(47,138,95,.1)', border:'1px solid rgba(47,138,95,.25)', borderRadius:7, color:'#2F8A5F', fontSize:11, fontWeight:700, cursor:'pointer', fontFamily:'inherit', flexShrink:0, opacity:loading?.5:1 }}>
          {loading ? '⟳' : '↺ רענן'}
        </button>
      </div>

      {/* Token edit */}
      {editToken && (
        <div style={{ background:'rgba(var(--ov),.03)', border:`1px solid ${C.purple}22`, borderRadius:12, padding:14, display:'flex', flexDirection:'column', gap:8 }}>
          <div style={{ fontSize:11, color:`${C.cream}66`, fontWeight:600 }}>הדבק User Access Token חדש מ-<a href="https://developers.facebook.com/tools/explorer/" target="_blank" rel="noopener noreferrer" style={{ color:C.purple }}>Graph API Explorer</a></div>
          <div style={{ display:'flex', gap:8 }}>
            <input type="password" value={tokenInput} onChange={e => setTokenInput(e.target.value)} placeholder="EAAn..." style={{ ...inp, flex:1 }}/>
            <button onClick={saveToken} style={{ padding:'9px 18px', background:C.purple, border:'none', borderRadius:8, color:'#fff', fontWeight:700, fontSize:12, cursor:'pointer', fontFamily:'inherit', flexShrink:0 }}>שמור</button>
          </div>
          <div style={{ fontSize:10, color:`${C.cream}33` }}>הטוקן נשמר מקומית בדפדפן בלבד · לטוקן לטווח ארוך: הרחב ל-60 ימים ב-Graph API Explorer</div>
        </div>
      )}

      {error && (
        <div style={{ background:'rgba(180,69,63,.1)', border:'1px solid rgba(180,69,63,.3)', borderRadius:10, padding:'10px 14px', fontSize:12, color:'#B4453F' }}>
          {error}
        </div>
      )}

      {/* ── FACEBOOK PAGE DATA ─────────────────────────── */}
      {tab === 'meta' && (
        <>
          {loading && <div style={{ textAlign:'center', padding:28, color:`${C.cream}44`, fontSize:13 }}>טוען נתונים מ-Facebook...</div>}
          {pageData && (
            <>
              {/* Page header */}
              <div style={{ display:'flex', alignItems:'center', gap:14, background:'rgba(24,119,242,.08)', border:'1px solid rgba(24,119,242,.25)', borderRadius:14, padding:'16px 18px' }}>
                {pageData.picture?.data?.url && <img src={pageData.picture.data.url} alt="" style={{ width:52, height:52, borderRadius:'50%', border:'2px solid rgba(24,119,242,.4)' }}/>}
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:18, fontWeight:900, color:C.cream }}>{pageData.name}</div>
                  <div style={{ fontSize:12, color:`${C.cream}66`, marginTop:2 }}>{pageData.category}</div>
                  {pageData.about && <div style={{ fontSize:11, color:`${C.cream}50`, marginTop:4, lineHeight:1.5 }}>{pageData.about.slice(0,120)}{pageData.about.length>120?'...':''}</div>}
                </div>
                <a href={`https://www.facebook.com/${pageData.id}`} target="_blank" rel="noopener noreferrer"
                  style={{ padding:'9px 18px', background:'#1877F2', border:'none', borderRadius:9, color:'#fff', fontSize:12, fontWeight:700, textDecoration:'none', flexShrink:0 }}>
                  פתח עמוד ↗
                </a>
              </div>

              {/* Page metrics */}
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(150px,1fr))', gap:10 }}>
                {[
                  { Icon:FaThumbsUp, label:'לייקים לעמוד',    value: (pageData.fan_count||0).toLocaleString('he-IL'),       color:'#B4453F' },
                  { Icon:FaUsers,    label:'עוקבים',           value: (pageData.followers_count||0).toLocaleString('he-IL'), color:'#1877F2' },
                  { Icon:FaRobot,    label:'WA Bot',           value: 'פעיל',   color:'#25D366' },
                  { Icon:FaInstagram,label:'Instagram',        value: igData ? 'מחובר' : 'לא מחובר', color: igData ? '#E1306C' : `${C.cream}33` },
                ].map((m,i) => (
                  <div key={i} style={{ background:cardBg, border:`1px solid ${m.color}28`, borderRadius:12, padding:'14px 12px', textAlign:'center' }}>
                    <div style={{ marginBottom:8, display:'flex', alignItems:'center', justifyContent:'center' }}>
                      <m.Icon size={18} style={{ color:m.color }}/>
                    </div>
                    <div style={{ fontSize:22, fontWeight:900, color:m.color, lineHeight:1 }}>{m.value}</div>
                    <div style={{ fontSize:11, color:`${C.cream}77`, marginTop:5, fontWeight:700 }}>{m.label}</div>
                  </div>
                ))}
              </div>

              {/* Pages list */}
              {pages.length > 1 && (
                <div style={{ background:cardBg, border:'1px solid rgba(24,119,242,.15)', borderRadius:12, padding:'14px 16px' }}>
                  <div style={{ fontSize:11, fontWeight:700, color:`${C.cream}55`, marginBottom:10 }}>עמודים מנוהלים ({pages.length})</div>
                  <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
                    {pages.map((p,i) => (
                      <div key={i} style={{ display:'flex', alignItems:'center', gap:10, fontSize:12 }}>
                        <div style={{ width:8, height:8, borderRadius:'50%', background:'#1877F2', flexShrink:0 }}/>
                        <span style={{ color:C.cream, fontWeight:600 }}>{p.name}</span>
                        <span style={{ color:`${C.cream}44` }}>· {p.category} · {(p.followers_count||0).toLocaleString()} עוקבים</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
          {!loading && !pageData && !error && (
            <div style={{ textAlign:'center', padding:28, color:`${C.cream}44`, fontSize:12 }}>לא נמצאו עמודים מנוהלים תחת המשתמש הזה</div>
          )}
        </>
      )}

      {/* ── INSTAGRAM DATA ─────────────────────────────── */}
      {tab === 'instagram' && (
        <>
          {loading && <div style={{ textAlign:'center', padding:28, color:`${C.cream}44`, fontSize:13 }}>טוען נתונים מ-Instagram...</div>}
          {igData && (
            <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
              {/* IG Profile header */}
              <div style={{ display:'flex', alignItems:'center', gap:14, background:'rgba(225,48,108,.08)', border:'1px solid rgba(225,48,108,.25)', borderRadius:14, padding:'16px 18px' }}>
                {igData.profile_picture_url && <img src={igData.profile_picture_url} alt="" style={{ width:56, height:56, borderRadius:'50%', border:'2px solid rgba(225,48,108,.4)' }}/>}
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:17, fontWeight:900, color:C.cream }}>@{igData.username}</div>
                  {igData.biography && <div style={{ fontSize:11, color:`${C.cream}66`, marginTop:4, lineHeight:1.5 }}>{igData.biography.slice(0,100)}</div>}
                  {igData.website && <div style={{ fontSize:11, color:'#E1306C', marginTop:3 }}>{igData.website}</div>}
                </div>
                <a href={`https://www.instagram.com/${igData.username}/`} target="_blank" rel="noopener noreferrer"
                  style={{ padding:'9px 18px', background:'linear-gradient(135deg,#833ab4,#fd1d1d,#fcb045)', border:'none', borderRadius:9, color:'#fff', fontSize:12, fontWeight:700, textDecoration:'none', flexShrink:0 }}>
                  פתח פרופיל ↗
                </a>
              </div>

              {/* IG Metrics */}
              <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:10 }}>
                {[
                  { Icon:FaUsers,  label:'עוקבים',  value:(igData.followers_count||0).toLocaleString('he-IL'),  color:'#E1306C' },
                  { Icon:FaCamera, label:'פוסטים',   value:(igData.media_count||0).toLocaleString('he-IL'),      color:'#833ab4' },
                  { Icon:FaEye,    label:'עוקב אחרי',value:(igData.follows_count||0).toLocaleString('he-IL'),    color:'#fcb045' },
                ].map((m,i) => (
                  <div key={i} style={{ background:cardBg, border:`1px solid ${m.color}28`, borderRadius:12, padding:'16px 12px', textAlign:'center' }}>
                    <div style={{ marginBottom:8, display:'flex', alignItems:'center', justifyContent:'center' }}>
                      <m.Icon size={20} style={{ color:m.color }}/>
                    </div>
                    <div style={{ fontSize:26, fontWeight:900, color:m.color, lineHeight:1 }}>{m.value}</div>
                    <div style={{ fontSize:11, color:`${C.cream}77`, marginTop:5, fontWeight:700 }}>{m.label}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {!loading && !igData && !error && (
            <div style={{ background:'rgba(225,48,108,.07)', border:'1px solid rgba(225,48,108,.2)', borderRadius:12, padding:'16px 18px', fontSize:12, color:`${C.cream}77` }}>
              לא נמצא חשבון Instagram Business מחובר לעמוד הפייסבוק.<br/>
              <span style={{ fontSize:11, color:`${C.cream}44`, marginTop:4, display:'block' }}>חבר את @afik.hanahal דרך Facebook Business Settings → Instagram Accounts</span>
            </div>
          )}
        </>
      )}

      {/* ── GRAPH API EXPLORER ──────────────────────────── */}
      <div style={{ background:cardBg, border:`1px solid ${C.purple}20`, borderRadius:14, overflow:'hidden' }}>
        <div style={{ padding:'12px 16px 10px', borderBottom:`1px solid ${C.purple}15`, display:'flex', alignItems:'center', gap:8 }}>
          <FaSearch size={11} style={{ color:C.purple, opacity:.7 }}/>
          <span style={{ fontSize:12, fontWeight:800, color:C.cream }}>Graph API Explorer</span>
          <span style={{ fontSize:10, color:`${C.cream}33`, marginRight:'auto' }}>v25.0</span>
        </div>
        <div style={{ padding:14, display:'flex', flexDirection:'column', gap:10 }}>
          {/* Preset buttons */}
          <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
            {PRESETS.map((p,i) => (
              <button key={i} onClick={() => setQueryPath(p.path)}
                style={{ padding:'5px 11px', background:'rgba(var(--ov),.04)', border:`1px solid ${C.purple}25`, borderRadius:6, color:`${C.cream}80`, fontSize:10, fontWeight:600, cursor:'pointer', fontFamily:'inherit', transition:'var(--tr-fast, all .15s)' }}
                onMouseEnter={e=>{ e.currentTarget.style.background=`${C.purple}18`; e.currentTarget.style.color=C.purple }}
                onMouseLeave={e=>{ e.currentTarget.style.background='rgba(var(--ov),.04)'; e.currentTarget.style.color=`${C.cream}80` }}>
                {p.label}
              </button>
            ))}
          </div>
          {/* Query input */}
          <div style={{ display:'flex', gap:8 }}>
            <div style={{ flex:1, display:'flex', alignItems:'center', background:'rgba(var(--ov),.04)', border:`1px solid ${C.purple}30`, borderRadius:8, overflow:'hidden' }}>
              <span style={{ padding:'0 10px', fontSize:11, color:`${C.cream}44`, whiteSpace:'nowrap', borderRight:`1px solid ${C.purple}20` }}>GET graph.facebook.com/v25.0</span>
              <input value={queryPath} onChange={e => setQueryPath(e.target.value)}
                onKeyDown={e => { if (e.key==='Enter') runQuery() }}
                style={{ flex:1, padding:'9px 10px', background:'transparent', border:'none', color:C.cream, fontSize:12, fontFamily:'monospace', outline:'none' }}/>
            </div>
            <button onClick={runQuery} disabled={querying}
              style={{ padding:'9px 18px', background:C.purple, border:'none', borderRadius:8, color:'#fff', fontWeight:700, fontSize:12, cursor:'pointer', fontFamily:'inherit', opacity:querying?.6:1, flexShrink:0 }}>
              {querying ? '⟳' : 'Submit'}
            </button>
          </div>
          {/* Result */}
          {queryResult && (
            <div style={{ maxHeight:280, overflowY:'auto', background:'rgba(0,0,0,.4)', borderRadius:8, padding:'10px 12px' }}>
              {queryResult.error ? (
                <div style={{ color:'#B4453F', fontSize:12 }}>{queryResult.error}</div>
              ) : (
                <pre style={{ margin:0, fontSize:11, color:'#2F8A5F', fontFamily:'monospace', whiteSpace:'pre-wrap', wordBreak:'break-all', lineHeight:1.6 }}>
                  {JSON.stringify(queryResult, null, 2)}
                </pre>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function PlatformSection({ tab, C, isDark }) {
  const cfg = PLATFORM_CFG[tab]
  if (!cfg) return null
  const cardBg = isDark ? 'rgba(var(--ov),.03)' : 'rgba(0,0,0,.03)'

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:16 }}>

      {/* Platform header */}
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'18px 20px', background:`${cfg.color}10`, border:`1px solid ${cfg.color}33`, borderRadius:16 }}>
        <div style={{ display:'flex', alignItems:'center', gap:14 }}>
          <div style={{ width:48, height:48, borderRadius:12, background:`${cfg.color}22`, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
            <cfg.Icon size={22} style={{ color:cfg.color }}/>
          </div>
          <div>
            <div style={{ fontSize:17, fontWeight:900, color:C.cream }}>{cfg.name}</div>
            <div style={{ fontSize:12, color:`${C.cream}66`, marginTop:3 }}>{cfg.id}</div>
            <div style={{ fontSize:12, color:`${C.cream}88`, marginTop:4, lineHeight:1.5 }}>{cfg.desc}</div>
          </div>
        </div>
        <a href={cfg.url} target="_blank" rel="noopener noreferrer"
          style={{ display:'flex', alignItems:'center', gap:7, padding:'10px 20px', background:cfg.color, border:'none', borderRadius:10, color:'#fff', fontSize:13, fontWeight:700, textDecoration:'none', transition:'opacity .2s', flexShrink:0 }}
          onMouseEnter={e=>e.currentTarget.style.opacity='.85'}
          onMouseLeave={e=>e.currentTarget.style.opacity='1'}>
          פתח לוח בקרה ↗
        </a>
      </div>

      {/* Live metrics placeholder */}
      <div className="admin-analytics-kpi" style={{ display:'grid', gap:10 }}>
        {cfg.metrics.map((m,i) => (
          <div key={i} style={{ background:cardBg, border:`1px solid ${cfg.color}22`, borderRadius:12, padding:'14px 12px', textAlign:'center' }}>
            <div style={{ marginBottom:8, display:'flex', alignItems:'center', justifyContent:'center' }}>
              <m.Icon size={16} style={{ color:cfg.color, opacity:.7 }}/>
            </div>
            <div style={{ fontSize:22, fontWeight:900, color:cfg.color, lineHeight:1 }}>—</div>
            <div style={{ fontSize:11, color:`${C.cream}77`, marginTop:5, fontWeight:700 }}>{m.label}</div>
            <div style={{ fontSize:10, color:`${C.cream}33`, marginTop:2 }}>{m.note}</div>
          </div>
        ))}
      </div>

      {/* Connect notice */}
      <div style={{ background:`${cfg.color}08`, border:`1px solid ${cfg.color}28`, borderRadius:12, padding:'14px 18px', display:'flex', alignItems:'flex-start', gap:12 }}>
        <FaKey size={16} style={{ color:cfg.color, opacity:.7, flexShrink:0, marginTop:2 }}/>
        <div>
          <div style={{ fontSize:13, fontWeight:700, color:C.cream, marginBottom:4 }}>חיבור API לנתונים חיים</div>
          <div style={{ fontSize:12, color:`${C.cream}66`, lineHeight:1.7 }}>
            כדי להציג נתונים חיים ישירות כאן, נדרש חיבור API של {cfg.name}.
            לחץ על "פתח לוח בקרה" כדי לצפות בנתונים המלאים במערכת המקורית.
          </div>
        </div>
      </div>

      {/* Quick deep-links */}
      <div>
        <div style={{ fontSize:12, fontWeight:700, color:`${C.cream}66`, marginBottom:10, letterSpacing:'.05em', textTransform:'uppercase' }}>קיצורי דרך</div>
        <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
          {cfg.deepLinks.map((dl,i) => (
            <a key={i} href={`${cfg.url.replace(/\/[^/]*$/, '/')}${dl.path}`} target="_blank" rel="noopener noreferrer"
              style={{ padding:'8px 16px', background:cardBg, border:`1px solid ${cfg.color}30`, borderRadius:8, color:C.cream, fontSize:12, fontWeight:600, textDecoration:'none', transition:'var(--tr-ui, all .2s)' }}
              onMouseEnter={e=>{ e.currentTarget.style.background=`${cfg.color}18`; e.currentTarget.style.borderColor=`${cfg.color}66` }}
              onMouseLeave={e=>{ e.currentTarget.style.background=cardBg; e.currentTarget.style.borderColor=`${cfg.color}30` }}>
              {dl.label} ↗
            </a>
          ))}
        </div>
      </div>
    </div>
  )
}

// ─── META MARKETING API ──────────────────────────────────────────────────────
const META_BUSINESS_ID = '13184732626344484'

function MetaMarketingLive() {
  const { C, isDark } = useTheme()
  const cardBg = isDark ? 'rgba(var(--ov),.03)' : 'rgba(0,0,0,.02)'
  const [token]         = useState(() => localStorage.getItem(META_TOKEN_KEY) || META_TOKEN_DEFAULT)
  const [accounts, setAccounts] = useState([])
  const [insights, setInsights] = useState(null)
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState('')
  const [selAccount, setSelAccount] = useState(null)

  const load = async () => {
    setLoading(true); setError('')
    try {
      const r = await fetch(`https://graph.facebook.com/v25.0/${META_BUSINESS_ID}/owned_ad_accounts?fields=id,name,account_status,currency,spend_cap,amount_spent&access_token=${token}`)
      const d = await r.json()
      if (d.error) { setError(d.error.message); setLoading(false); return }
      const list = d.data || []
      setAccounts(list)
      if (list.length > 0) {
        const acc = list[0]
        setSelAccount(acc)
        await loadInsights(acc.id)
      }
    } catch (e) { setError(e.message) }
    setLoading(false)
  }

  const loadInsights = async (accountId) => {
    try {
      const r = await fetch(`https://graph.facebook.com/v25.0/${accountId}/insights?fields=spend,impressions,clicks,cpc,ctr,reach,conversions&date_preset=last_30d&access_token=${token}`)
      const d = await r.json()
      if (d.data?.[0]) setInsights(d.data[0])
    } catch {}
  }

  useEffect(() => { load() }, [])

  const fmt = (n, prefix='') => n ? `${prefix}${Number(n).toLocaleString('he-IL', { maximumFractionDigits:2 })}` : '—'

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
      {/* Header */}
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'14px 18px', background:'rgba(24,119,242,.08)', border:'1px solid rgba(24,119,242,.25)', borderRadius:14 }}>
        <div style={{ display:'flex', alignItems:'center', gap:12 }}>
          <FaFacebookF size={20} style={{ color:'#1877F2' }}/>
          <div>
            <div style={{ fontSize:15, fontWeight:800, color:C.cream }}>Meta Marketing API</div>
            <div style={{ fontSize:11, color:`${C.cream}55` }}>Business ID: {META_BUSINESS_ID}</div>
          </div>
        </div>
        <button onClick={load} disabled={loading}
          style={{ padding:'7px 16px', background:'rgba(24,119,242,.15)', border:'1px solid rgba(24,119,242,.35)', borderRadius:8, color:'#1877F2', fontWeight:700, fontSize:12, cursor:'pointer', fontFamily:'inherit', opacity:loading?.5:1 }}>
          {loading ? '...' : '↺ רענן'}
        </button>
      </div>

      {error && <div style={{ background:'rgba(180,69,63,.1)', border:'1px solid rgba(180,69,63,.3)', borderRadius:10, padding:'10px 14px', fontSize:12, color:'#B4453F' }}>{error}</div>}

      {/* Ad Accounts */}
      {accounts.length > 0 && (
        <div style={{ background:cardBg, border:`1px solid ${C.purple}20`, borderRadius:14, padding:'14px 16px' }}>
          <div style={{ fontSize:12, fontWeight:700, color:`${C.cream}66`, marginBottom:10, letterSpacing:'.05em', textTransform:'uppercase' }}>חשבונות פרסום ({accounts.length})</div>
          <div style={{ display:'flex', flexDirection:'column', gap:7 }}>
            {accounts.map((acc,i) => (
              <div key={i} onClick={() => { setSelAccount(acc); loadInsights(acc.id) }}
                style={{ display:'flex', alignItems:'center', gap:10, padding:'9px 12px', background:selAccount?.id===acc.id?`${C.purple}14`:'rgba(var(--ov),.02)', border:`1px solid ${selAccount?.id===acc.id?C.purple+'44':C.purple+'12'}`, borderRadius:9, cursor:'pointer' }}>
                <div style={{ width:8, height:8, borderRadius:'50%', background:acc.account_status===1?'#2F8A5F':'#B4453F', flexShrink:0 }}/>
                <span style={{ fontSize:13, fontWeight:600, color:C.cream, flex:1 }}>{acc.name}</span>
                <span style={{ fontSize:11, color:`${C.cream}44`, fontFamily:'monospace' }}>{acc.id}</span>
                {acc.amount_spent && <span style={{ fontSize:11, color:'#C9A54A', fontWeight:700 }}>${fmt(Number(acc.amount_spent)/100)}</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Insights */}
      {insights && (
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(160px,1fr))', gap:10 }}>
          {[
            { label:'הוצאה (30 יום)', value:`$${fmt(insights.spend)}`, color:'#C9A54A', Icon:FaDollarSign },
            { label:'חשיפות',          value:fmt(insights.impressions), color:'#1877F2', Icon:FaEye },
            { label:'קליקים',          value:fmt(insights.clicks),      color:C.purple,  Icon:FaMousePointer },
            { label:'עלות לקליק',      value:`$${fmt(insights.cpc)}`,   color:'#B4453F', Icon:FaChartLine },
            { label:'CTR',             value:`${fmt(insights.ctr)}%`,   color:'#2F8A5F', Icon:FaBolt },
            { label:'הגעה',            value:fmt(insights.reach),       color:'#833ab4', Icon:FaUsers },
          ].map((m,i) => (
            <div key={i} style={{ background:cardBg, border:`1px solid ${m.color}28`, borderRadius:12, padding:'14px 12px', textAlign:'center' }}>
              <div style={{ marginBottom:7, display:'flex', alignItems:'center', justifyContent:'center' }}>
                <m.Icon size={15} style={{ color:m.color }}/>
              </div>
              <div style={{ fontSize:20, fontWeight:900, color:m.color, lineHeight:1 }}>{m.value}</div>
              <div style={{ fontSize:11, color:`${C.cream}55`, marginTop:5, fontWeight:700 }}>{m.label}</div>
            </div>
          ))}
        </div>
      )}

      {!loading && accounts.length === 0 && !error && (
        <div style={{ textAlign:'center', padding:32, color:`${C.cream}44`, fontSize:12 }}>
          לא נמצאו חשבונות פרסום עבור Business ID זה<br/>
          <span style={{ fontSize:11, color:`${C.cream}33` }}>ודא שהטוקן כולל הרשאת ads_read</span>
        </div>
      )}

      {/* Quick link */}
      <a href="https://adsmanager.facebook.com" target="_blank" rel="noopener noreferrer"
        style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:8, padding:'11px', background:'rgba(24,119,242,.08)', border:'1px solid rgba(24,119,242,.22)', borderRadius:10, color:'#1877F2', fontWeight:700, fontSize:13, textDecoration:'none' }}>
        פתח Meta Ads Manager ↗
      </a>
    </div>
  )
}

// ─── ANALYTICS DASHBOARD ─────────────────────────────────────────────────────
function AnalyticsDashboard({ leads }) {
  const { C, isDark, lang } = useTheme()
  const en = lang === 'en'
  const [analyticsTab, setAnalyticsTab] = useState('ga4')   // Google Analytics first: the real traffic of every visitor
  const atBtn = (id, label) => (
    <button key={id} onClick={() => setAnalyticsTab(id)} aria-pressed={analyticsTab===id}
      style={{ display:'flex', alignItems:'center', gap:6, flexShrink:0, whiteSpace:'nowrap', padding:'9px 14px', border:'none', borderBottom:`2px solid ${analyticsTab===id?'var(--au-brand)':'transparent'}`, marginBottom:-1, background:'transparent', color:analyticsTab===id?'var(--au-text)':'var(--au-text3)', fontFamily:'inherit', cursor:'pointer', fontSize:12.5, fontWeight:analyticsTab===id?600:500, whiteSpace:'nowrap', transition:'color .15s, border-color .15s' }}>
      {label}
    </button>
  )
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:16, width:'100%', minWidth:0 }}>
      {/* ── Platform sub-tabs ── */}
      <div role="tablist" style={{ display:'flex', gap:0, borderBottom:'1px solid var(--au-line)', overflowX:'auto', scrollbarWidth:'none' }}>
        {atBtn('ga4',       'Google Analytics')}
        {atBtn('site',      en ? 'Our site (this browser)' : 'האתר שלנו (הדפדפן הזה)')}
        {atBtn('meta',      'Meta / Facebook')}
        {atBtn('instagram', 'Instagram')}
        {atBtn('logrocket', 'LogRocket')}
        {atBtn('marketing', 'Meta Ads')}
      </div>
      {(analyticsTab === 'meta' || analyticsTab === 'instagram')
        ? <MetaGraphLive tab={analyticsTab}/>
        : analyticsTab === 'marketing'
        ? <MetaMarketingLive/>
        : analyticsTab === 'ga4'
        ? <Suspense fallback={<AdminTabLoader label="טוען את Google Analytics…"/>}><GA4Tab token={adminToken()} lang={lang} leads={leads}/></Suspense>
        : analyticsTab === 'site'
        ? <Suspense fallback={<AdminTabLoader label="טוען את נתוני האתר…"/>}><SiteLocalTab storageKey={ANALYTICS_KEY} lang={lang} leads={leads}/></Suspense>
        : <PlatformSection tab={analyticsTab} C={C} isDark={isDark}/>}
    </div>
  )
}

// ─── TEAM PERMISSIONS ────────────────────────────────────────────────────────
const TEAM_ROLES = {
  admin:  { label:'מנהל',    color:'#B4453F', desc:'גישה מלאה לכל הפונקציות' },
  editor: { label:'עורך',   color:'#C9A54A', desc:'יכול לערוך נכסים ולראות לידים' },
  viewer: { label:'צופה',   color:'#4C8FAE', desc:'צפייה בלבד — אין עריכה' },
}
function genToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(24))).map(b => b.toString(16).padStart(2,'0')).join('')
}
function TeamTab({ C, isDark }) {
  const [team, setTeam]     = useState(() => { try { return JSON.parse(localStorage.getItem(TEAM_KEY)||'[]') } catch { return [] } })
  const [form, setForm]     = useState({ name:'', email:'', role:'editor' })
  const [copied, setCopied] = useState(null)
  const [err, setErr]       = useState('')

  const save = (next) => { setTeam(next); localStorage.setItem(TEAM_KEY, JSON.stringify(next)) }
  const add = () => {
    setErr('')
    if (!form.name.trim()) return setErr('נא להזין שם')
    if (!form.email.includes('@')) return setErr('כתובת אימייל לא תקינה')
    if (team.find(m => m.email === form.email.toLowerCase())) return setErr('חבר צוות זה כבר קיים')
    const member = {
      id: genToken().slice(0,12),
      name: form.name.trim(),
      email: form.email.toLowerCase().trim(),
      role: form.role,
      status: 'pending',
      token: genToken(),
      invitedAt: Date.now(),
      lastLogin: null,
    }
    save([...team, member])
    setForm({ name:'', email:'', role:'editor' })
  }
  const revoke = (id) => { if (window.confirm('להסיר חבר צוות זה?')) save(team.filter(m => m.id !== id)) }
  const changeRole = (id, role) => save(team.map(m => m.id === id ? { ...m, role } : m))
  const regenerate = (id) => save(team.map(m => m.id === id ? { ...m, token: genToken(), status: 'pending' } : m))
  const getInviteLink = (member) => `${window.location.origin}/dashboard?team_token=${member.token}`
  const copyLink = (member) => {
    navigator.clipboard.writeText(getInviteLink(member)).then(() => { setCopied(member.id); setTimeout(() => setCopied(null), 2500) })
  }

  const inp = { width:'100%', padding:'10px 14px', background:'rgba(var(--ov),.05)', border:`1px solid ${C.purple}33`, borderRadius:8, color:C.cream, fontSize:13, fontFamily:'inherit', outline:'none', direction:'rtl', boxSizing:'border-box' }

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:20 }}>

      {/* ── Header info ── */}
      <div style={{ background:`${C.purple}0C`, border:`1px solid ${C.purple}28`, borderRadius:14, padding:'16px 18px', display:'flex', gap:14, alignItems:'flex-start' }}>
        <FaLock size={22} style={{ color:C.purple, flexShrink:0 }}/>
        <div>
          <div style={{ fontSize:14, fontWeight:800, color:C.cream, marginBottom:4 }}>ניהול הרשאות צוות</div>
          <div style={{ fontSize:12, color:`${C.cream}77`, lineHeight:1.7 }}>
            הזמן חברי צוות לפי תפקיד. כל חבר מקבל קישור ייחודי עם טוקן מאובטח.
            ניתן להסיר ולחדש הרשאות בכל עת. הנתונים מאוחסנים באופן מאובטח בדפדפן.
          </div>
        </div>
      </div>

      {/* ── Invite form ── */}
      <div style={{ background:'rgba(var(--ov),.03)', border:`1px solid ${C.purple}22`, borderRadius:14, padding:'18px 20px' }}>
        <div style={{ fontSize:13, fontWeight:800, color:C.cream, marginBottom:14 }}>הזמנת חבר צוות חדש</div>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12, marginBottom:12 }}>
          <div>
            <label style={{ fontSize:11, color:`${C.cream}66`, display:'block', marginBottom:5, fontWeight:700 }}>שם מלא</label>
            <input value={form.name} onChange={e => setForm(f=>({...f,name:e.target.value}))} placeholder="ישראל ישראלי" style={inp}/>
          </div>
          <div>
            <label style={{ fontSize:11, color:`${C.cream}66`, display:'block', marginBottom:5, fontWeight:700 }}>כתובת אימייל</label>
            <input type="email" value={form.email} onChange={e => setForm(f=>({...f,email:e.target.value}))} placeholder="user@example.com" style={{ ...inp, direction:'ltr' }}/>
          </div>
        </div>
        <div style={{ marginBottom:14 }}>
          <label style={{ fontSize:11, color:`${C.cream}66`, display:'block', marginBottom:8, fontWeight:700 }}>תפקיד והרשאות</label>
          <div style={{ display:'flex', gap:8 }}>
            {Object.entries(TEAM_ROLES).map(([key,r]) => (
              <button key={key} onClick={() => setForm(f=>({...f,role:key}))}
                style={{ flex:1, padding:'10px 8px', border:`1.5px solid ${form.role===key?r.color:C.purple+'22'}`, borderRadius:9, background:form.role===key?`${r.color}18`:'transparent', color:form.role===key?r.color:`${C.cream}55`, fontFamily:'inherit', cursor:'pointer', fontSize:11, fontWeight:700, transition:'var(--tr-fast, all .15s)', textAlign:'center' }}>
                <div style={{ marginBottom:5, display:'flex', alignItems:'center', justifyContent:'center' }}>
                  {key==='admin'?<FaCrown size={13}/>:key==='editor'?<FaPencilAlt size={13}/>:<FaEye size={13}/>}
                </div>
                {r.label}
                <div style={{ fontSize:9, color:form.role===key?r.color:`${C.cream}33`, marginTop:2, fontWeight:500, lineHeight:1.3 }}>{r.desc}</div>
              </button>
            ))}
          </div>
        </div>
        {err && <div style={{ fontSize:12, color:'#B4453F', marginBottom:10, fontWeight:600 }}>{err}</div>}
        <button onClick={add}
          style={{ padding:'11px 28px', background:C.purple, border:'none', borderRadius:9, color:'#fff', fontSize:13, fontWeight:800, cursor:'pointer', fontFamily:'inherit', transition:'background .15s' }}
          onMouseEnter={e=>e.currentTarget.style.background='#6b77c4'}
          onMouseLeave={e=>e.currentTarget.style.background=C.purple}>
          שלח הזמנה →
        </button>
        <div style={{ marginTop:10, fontSize:11, color:`${C.cream}40`, lineHeight:1.7 }}>
          * הזמנה מייצרת קישור ייחודי לשיתוף ידני. ניתן לשלוח בווצאפ, אימייל, או כל ערוץ אחר.
          <br/>* לחיבור אמיתי עם אימייל / Google — יש לחבר שירות SMTP או Google Workspace.
        </div>
      </div>

      {/* ── Team list ── */}
      <div style={{ background:'rgba(var(--ov),.03)', border:`1px solid ${C.purple}22`, borderRadius:14, padding:'18px 20px' }}>
        <div style={{ fontSize:13, fontWeight:800, color:C.cream, marginBottom:14 }}>
          חברי הצוות ({team.length})
        </div>

        {team.length === 0 ? (
          <div style={{ textAlign:'center', padding:'32px 0', color:`${C.cream}30`, fontSize:13 }}>
            אין חברי צוות עדיין — הזמן את הראשון ↑
          </div>
        ) : (
          <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
            {team.map(m => {
              const role = TEAM_ROLES[m.role] || TEAM_ROLES.viewer
              const initials = m.name.split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase()
              return (
                <div key={m.id} style={{ display:'flex', alignItems:'center', gap:12, padding:'12px 14px', background:'rgba(var(--ov),.03)', borderRadius:10, border:`1px solid ${C.purple}15` }}>
                  {/* Avatar */}
                  <div style={{ width:40, height:40, borderRadius:'50%', background:`${role.color}22`, border:`2px solid ${role.color}55`, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, fontSize:14, fontWeight:800, color:role.color }}>
                    {initials}
                  </div>
                  {/* Info */}
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                      <span style={{ fontSize:14, fontWeight:700, color:C.cream }}>{m.name}</span>
                      <span style={{ fontSize:10, fontWeight:700, color:role.color, background:`${role.color}18`, padding:'2px 8px', borderRadius:20, border:`1px solid ${role.color}30` }}>{role.label}</span>
                      <span style={{ fontSize:10, color:m.status==='active'?C.green:`${C.cream}44`, fontWeight:600 }}>
                        {m.status==='active'?'פעיל':'ממתין'}
                      </span>
                    </div>
                    <div style={{ fontSize:11, color:`${C.cream}55`, marginTop:2, direction:'ltr' }}>{m.email}</div>
                    <div style={{ fontSize:10, color:`${C.cream}33`, marginTop:2 }}>
                      הוזמן {new Date(m.invitedAt).toLocaleDateString('he-IL')}
                      {m.lastLogin && ` · כניסה אחרונה: ${new Date(m.lastLogin).toLocaleDateString('he-IL')}`}
                    </div>
                  </div>
                  {/* Actions */}
                  <div style={{ display:'flex', gap:6, flexShrink:0 }}>
                    <select value={m.role} onChange={e => changeRole(m.id, e.target.value)}
                      style={{ padding:'5px 8px', background:'rgba(var(--ov),.06)', border:`1px solid ${C.purple}33`, borderRadius:6, color:`${C.cream}BB`, fontSize:11, fontFamily:'inherit', cursor:'pointer', outline:'none' }}>
                      {Object.entries(TEAM_ROLES).map(([k,r]) => <option key={k} value={k}>{r.label}</option>)}
                    </select>
                    <button onClick={() => copyLink(m)}
                      style={{ padding:'5px 10px', background:copied===m.id?`${C.green}22`:`${C.purple}14`, border:`1px solid ${copied===m.id?C.green:C.purple+'33'}`, borderRadius:6, color:copied===m.id?C.green:C.purple, fontSize:11, fontWeight:700, cursor:'pointer', fontFamily:'inherit', transition:'var(--tr-ui, all .2s)', whiteSpace:'nowrap' }}>
                      {copied===m.id?'הועתק':'קישור'}
                    </button>
                    <button onClick={() => regenerate(m.id)} title="חדש טוקן"
                      style={{ padding:'5px 8px', background:'rgba(201,165,74,.1)', border:'1px solid rgba(201,165,74,.25)', borderRadius:6, color:'#C9A54A', fontSize:11, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>
                      ↻
                    </button>
                    <button onClick={() => revoke(m.id)}
                      style={{ padding:'5px 8px', background:'rgba(180,69,63,.08)', border:'1px solid rgba(180,69,63,.22)', borderRadius:6, color:'#B4453F', fontSize:11, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>
                      ✕
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* ── Security info ── */}
      <div style={{ background:'rgba(var(--ov),.02)', border:`1px solid ${C.purple}15`, borderRadius:12, padding:'14px 18px' }}>
        <div style={{ fontSize:12, fontWeight:700, color:`${C.cream}77`, marginBottom:8 }}>אבטחה וזכויות גישה</div>
        <div style={{ display:'flex', flexDirection:'column', gap:5 }}>
          {[
            'כל חבר צוות מקבל טוקן ייחודי של 48 תווים — לא ניתן לנחש',
            'ניתן לבטל גישה בכל עת על ידי מחיקה או חידוש הטוקן',
            'גישת מנהל (Owner) — רק לבעל האתר עם הסיסמה הראשית',
            'לאינטגרציה עם Google Workspace / SMTP — יש לפנות לצוות הפיתוח',
          ].map((t,i) => (
            <div key={i} style={{ display:'flex', gap:8, fontSize:11, color:`${C.cream}55` }}>
              <span style={{ color:C.green, flexShrink:0 }}>✓</span> {t}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ─── TEAM TOKEN CHECK ─────────────────────────────────────────────────────────
// A screen still loading: the shape of a page (a header, a row of tiles, cards) instead of a spinner, so nothing jumps when
// the screen arrives. The label is for screen readers. The shimmer stops for people who asked for less motion.
function AdminTabLoader({ label = 'טוען...' }) {
  const bar = (w, h, r = 8, mt = 0) => <div className="atl-sk" style={{ width:w, height:h, borderRadius:r, marginTop:mt }}/>
  return (
    <div role="status" aria-live="polite" style={{ flex:1, minHeight:300, display:'flex', flexDirection:'column', gap:14, padding:'4px 0' }}>
      <style>{`.atl-sk{background:linear-gradient(90deg,rgba(var(--ov),.05) 0%,rgba(var(--ov),.11) 50%,rgba(var(--ov),.05) 100%);background-size:200% 100%;animation:atl-sh 1.3s ease-in-out infinite}
        @keyframes atl-sh{0%{background-position:100% 0}100%{background-position:-100% 0}}
        @media (prefers-reduced-motion: reduce){.atl-sk{animation:none}}
        .atl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px}`}</style>
      <span style={{ position:'absolute', width:1, height:1, overflow:'hidden', clip:'rect(0 0 0 0)', whiteSpace:'nowrap' }}>{label.startsWith('טוען') ? label : `טוען ${label}`}</span>
      {bar('38%', 22, 8)}
      {bar('62%', 12, 6)}
      <div className="atl-grid">{[0,1,2,3].map(i => <div key={i} className="atl-sk" style={{ height:84, borderRadius:14 }}/>)}</div>
      {[0,1,2].map(i => <div key={i} className="atl-sk" style={{ height:96, borderRadius:14 }}/>)}
    </div>
  )
}

// ─── PROPERTY MANAGER LIST (admin → ניהול נכסים) ─────────────────────────────
// One row per property: site position + drag handle + ▲▼, thumbnail, details, price,
// then three clear controls — visibility switch, status segmented control, "ערוך" —
// and a "⋯" menu for the rarer actions (duplicate, refresh, delete). Multi-select
// enables bulk publish / hide / status / delete. Drag-and-drop shows a live drop line
// and saves only the rows whose position changed.
const PM_STATUS = [
  { id:'בשיווק', label:'בשיווק', color:'#2F8A5F' },
  { id:'נמכר',   label:'נמכר',   color:'#B4453F' },
  { id:'הושכר',  label:'הושכר',  color:'#B8693A' },
]
function PropertyManagerList({ C, list, publishedList, draftList, listTab, setListTab, listCat, setListCat,
  onMove, onStep, onTop, publish, unpublish, setStatus, dup, del, onEdit, refreshOne, bulkPatch, bulkDelete, note }) {
  const [search, setSearch]     = useState('')
  const [selected, setSelected] = useState(() => new Set())
  const [menuId, setMenuId]     = useState(null)
  const [shareProp, setShareProp] = useState(null)   // property whose share & promote window is open
  const { lang: uiLang } = useTheme()
  const [drag, setDrag]         = useState({ id:null, overId:null, place:'before' })
  const posOf = useMemo(() => { const m = new Map(); publishedList.forEach((p, i) => m.set(String(p.id), i + 1)); return m }, [publishedList])

  const q = search.trim().toLowerCase()
  const rows = q ? list.filter(p => [p.title, p.location, p.neighborhood, p.type, p.id].filter(Boolean).some(v => String(v).toLowerCase().includes(q))) : list
  const ids = rows.map(p => String(p.id))
  const allSel = ids.length > 0 && ids.every(id => selected.has(id))
  const toggleSel = id => setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })
  const clearSel = () => setSelected(new Set())
  const selIds = [...selected].filter(id => ids.includes(id))

  useEffect(() => {
    if (menuId === null) return
    const close = e => { if (!e.target.closest?.('[data-pm-menu]')) setMenuId(null) }
    document.addEventListener('mousedown', close); return () => document.removeEventListener('mousedown', close)
  }, [menuId])

  const btn = (extra = {}) => ({ padding:'7px 12px', borderRadius:8, border:'1px solid rgba(var(--brand-rgb),.25)', background:'rgba(var(--ov),.04)', color:`${C.cream}CC`, cursor:'pointer', fontSize:12, fontFamily:'inherit', fontWeight:700, whiteSpace:'nowrap', display:'inline-flex', alignItems:'center', gap:6, transition:'var(--tr-fast, all .15s)', ...extra })
  const iconBtn = (title, extra = {}) => ({ title, 'aria-label':title, style:{ width:28, height:22, minWidth:0, minHeight:0, borderRadius:6, border:'1px solid rgba(var(--brand-rgb),.22)', background:'rgba(var(--ov),.04)', color:`${C.cream}AA`, cursor:'pointer', fontSize:10, display:'flex', alignItems:'center', justifyContent:'center', fontFamily:'inherit', padding:0, ...extra } })

  // ── drag & drop with a live drop line ──
  const onDragOverRow = (e, p) => {
    e.preventDefault()
    if (!drag.id || String(p.id) === String(drag.id)) return
    const r = e.currentTarget.getBoundingClientRect()
    const place = e.clientY < r.top + r.height / 2 ? 'before' : 'after'
    if (drag.overId !== String(p.id) || drag.place !== place) setDrag(d => ({ ...d, overId:String(p.id), place }))
  }
  const onDropRow = (e, p) => { e.preventDefault(); if (drag.id && String(p.id) !== String(drag.id)) onMove(drag.id, p.id, drag.place); setDrag({ id:null, overId:null, place:'before' }) }

  return (
    <div className="admin-pm">
      {shareProp && <Suspense fallback={null}><PropertyShare prop={shareProp} lang={uiLang} onClose={() => setShareProp(null)}/></Suspense>}
      {/* Toolbar: tabs · search · category chips */}
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12, flexWrap:'wrap', gap:10 }}>
        <div style={{ display:'flex', gap:4, background:'rgba(var(--ov),.04)', borderRadius:10, padding:4 }}>
          {[['published', `באוויר (${publishedList.length})`, C.green], ['draft', `מוסתרים / טיוטות (${draftList.length})`, '#C9A54A']].map(([id, label, color]) => (
            <button key={id} onClick={() => { setListTab(id); clearSel() }}
              style={{ display:'flex', alignItems:'center', gap:7, padding:'8px 16px', border:'none', borderRadius:7, background:listTab===id?color+'22':'transparent', color:listTab===id?color:`${C.cream}55`, cursor:'pointer', fontSize:12, fontFamily:'inherit', fontWeight:800, transition:'var(--tr-fast, all .15s)' }}>
              {listTab===id && <span style={{ width:6, height:6, borderRadius:'50%', background:color, display:'inline-block' }}/>}{label}
            </button>
          ))}
        </div>
        <div style={{ position:'relative', flex:'1 1 220px', maxWidth:340 }}>
          <FaSearch size={11} style={{ position:'absolute', insetInlineStart:12, top:'50%', transform:'translateY(-50%)', color:`${C.cream}44` }}/>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="חיפוש לפי כותרת, עיר, סוג…"
            style={{ width:'100%', padding:'9px 34px 9px 12px', background:'rgba(var(--ov),.05)', border:`1px solid ${search ? C.purple : 'rgba(var(--brand-rgb),.25)'}`, borderRadius:9, color:C.cream, fontSize:12, fontFamily:'inherit', outline:'none', boxSizing:'border-box' }}/>
        </div>
        <div className="admin-cat-filter">
          {[{id:'all',label:'הכל',Icon:null},...CATEGORIES].map(({id,label,Icon:CIcon}) => (
            <button key={id} onClick={() => setListCat(id)} style={{ padding:'5px 10px', border:`1px solid ${listCat===id?C.purple:'rgba(var(--brand-rgb),.2)'}`, borderRadius:6, background:listCat===id?`${C.purple}22`:'transparent', color:listCat===id?C.purple:`${C.cream}70`, cursor:'pointer', fontSize:11, fontFamily:'inherit', fontWeight:600, whiteSpace:'nowrap', display:'flex', alignItems:'center', gap:5 }}>
              {CIcon && <CIcon size={10}/>} {label}
            </button>
          ))}
        </div>
      </div>

      {/* Hint + select-all + saved note */}
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:10, marginBottom:10, flexWrap:'wrap' }}>
        <label style={{ display:'flex', alignItems:'center', gap:8, fontSize:12, color:`${C.cream}80`, cursor:'pointer' }}>
          <input type="checkbox" checked={allSel} onChange={() => setSelected(allSel ? new Set() : new Set(ids))} style={{ accentColor:C.purple, width:16, height:16, appearance:'auto', WebkitAppearance:'checkbox', borderRadius:4 }}/>
          בחר הכל ({rows.length})
        </label>
        <span style={{ fontSize:11, color: note ? C.green : `${C.cream}50`, fontWeight: note ? 700 : 500, transition:'color .2s' }}>
          {note || (listTab==='published' ? '⠿ גררו שורה, או השתמשו בחיצים ▲▼ כדי לקבוע את הסדר באתר. נכס חדש נכנס אוטומטית לראש הרשימה עד שתזיזו אותו.' : 'נכסים מוסתרים לא מוצגים באתר. "פרסם" מחזיר אותם לאוויר.')}
        </span>
      </div>

      {/* Bulk action bar */}
      {selIds.length > 0 && (
        <div style={{ position:'sticky', top:0, zIndex:5, display:'flex', alignItems:'center', gap:8, flexWrap:'wrap', padding:'10px 14px', marginBottom:10, background:'rgba(19,19,42,.96)', border:`1px solid ${C.purple}55`, borderRadius:12, boxShadow:`0 10px 30px rgba(0,0,0,.35)`, backdropFilter:'blur(8px)', WebkitBackdropFilter:'blur(8px)' }}>
          <span style={{ fontSize:13, fontWeight:800, color:C.purple, marginInlineEnd:6 }}>נבחרו {selIds.length}</span>
          {listTab==='draft'
            ? <button onClick={() => { bulkPatch(selIds, { published:true }); clearSel() }} style={btn({ background:`${C.green}18`, borderColor:`${C.green}55`, color:C.green })}><IconText text="▶ פרסם באתר" size={14}/></button>
            : <button onClick={() => { bulkPatch(selIds, { published:false }); clearSel() }} style={btn({ background:'rgba(201,165,74,.1)', borderColor:'rgba(201,165,74,.4)', color:'#C9A54A' })}><IconText text="⏸ הסתר מהאתר" size={14}/></button>}
          <button onClick={() => { bulkPatch(selIds, { status:'נמכר' }); clearSel() }} style={btn({ color:'#B4453F', borderColor:'rgba(180,69,63,.35)' })}>סמן נמכר</button>
          <button onClick={() => { bulkPatch(selIds, { status:'הושכר' }); clearSel() }} style={btn({ color:'#B8693A', borderColor:'rgba(184,105,58,.35)' })}>סמן הושכר</button>
          <button onClick={() => { bulkPatch(selIds, { status:'בשיווק' }); clearSel() }} style={btn({ color:C.green, borderColor:`${C.green}44` })}>החזר לשיווק</button>
          <span style={{ flex:1 }}/>
          <button onClick={() => { bulkDelete(selIds); clearSel() }} style={btn({ color:'#B4453F', borderColor:'rgba(180,69,63,.45)', background:'rgba(180,69,63,.08)' })}><FaTrash size={10}/> מחק</button>
          <button onClick={clearSel} style={btn({ color:`${C.cream}88` })}>בטל בחירה</button>
        </div>
      )}

      {rows.length === 0 && <div style={{ textAlign:'center', padding:'32px 0', color:`${C.cream}40`, fontSize:13 }}>{q ? 'לא נמצאו נכסים לחיפוש הזה.' : listTab==='draft' ? 'אין נכסים מוסתרים או טיוטות.' : 'אין נכסים באוויר.'}</div>}

      <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
        {rows.map((p, idx) => {
          const id = String(p.id)
          const live = p.published !== false
          const cat = CATEGORIES.find(c => c.id === p.category) || CATEGORIES[1]
          const price = p.price ? `₪${Number(String(p.price).replace(/[^\d]/g,'')).toLocaleString('he-IL')}` : 'מחיר בפנייה'
          const status = ['נמכר','הושכר'].includes(p.status) ? p.status : 'בשיווק'
          const pos = posOf.get(id)
          const isDragging = drag.id === id
          const over = drag.overId === id ? drag.place : null
          const accent = live ? C.green : '#C9A54A'
          return (
            <div key={p.id} className="admin-pm-row"
              draggable
              onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', id) } catch {} setDrag({ id, overId:null, place:'before' }) }}
              onDragEnd={() => setDrag({ id:null, overId:null, place:'before' })}
              onDragOver={e => onDragOverRow(e, p)}
              onDrop={e => onDropRow(e, p)}
              style={{ display:'flex', alignItems:'stretch', background: selected.has(id) ? `${C.purple}12` : live ? 'rgba(47,138,95,.035)' : 'rgba(var(--ov),.035)', borderRadius:14, border:`1.5px solid ${selected.has(id) ? C.purple+'66' : accent+'2A'}`, overflow:'visible', position:'relative', opacity: isDragging ? .35 : 1, transition:'opacity .15s, border-color .15s, box-shadow .15s', cursor: drag.id ? 'grabbing' : 'default',
                boxShadow: over === 'before' ? `0 -3px 0 0 ${C.purple}` : over === 'after' ? `0 3px 0 0 ${C.purple}` : 'none' }}>
              {/* Select + position + order controls */}
              <div className="admin-pm-order" style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:6, padding:'8px 6px', borderInlineEnd:`1px solid ${accent}22`, background:`${accent}0C`, flexShrink:0, width:76 }}>
                <input type="checkbox" checked={selected.has(id)} onChange={() => toggleSel(id)} aria-label="בחר נכס" style={{ accentColor:C.purple, width:16, height:16, appearance:'auto', WebkitAppearance:'checkbox', borderRadius:4, cursor:'pointer' }}/>
                <div title={live ? 'מיקום בעמוד הנכסים באתר' : 'לא מוצג באתר'} style={{ minWidth:30, textAlign:'center', padding:'2px 6px', borderRadius:7, background: live ? `${C.purple}22` : 'rgba(201,165,74,.15)', color: live ? C.purple : '#C9A54A', fontSize:12, fontWeight:900, fontFamily:'monospace' }}>{live && pos ? `#${pos}` : '—'}</div>
                <div title="גרור לשינוי הסדר" style={{ cursor:'grab', color:`${accent}99`, fontSize:16, lineHeight:1, userSelect:'none', letterSpacing:-2 }}>⠿</div>
                <div style={{ display:'flex', gap:3 }}>
                  <button {...iconBtn('העלה בסדר', { opacity: idx === 0 ? .35 : 1 })} disabled={idx === 0} onClick={() => onStep(p.id, -1)}>▲</button>
                  <button {...iconBtn('הורד בסדר', { opacity: idx === rows.length - 1 ? .35 : 1 })} disabled={idx === rows.length - 1} onClick={() => onStep(p.id, +1)}>▼</button>
                </div>
              </div>
              {/* Thumbnail */}
              <div className="admin-prop-thumb" style={{ position:'relative', flexShrink:0, width:132, minHeight:104, alignSelf:'stretch', background:`${C.purple}10` }}>
                {p.images?.[0]
                  ? <img src={thumbImg(p.images[0])} onError={imgFallback} style={{ position:'absolute', inset:0, width:'100%', height:'100%', objectFit:'cover', display:'block' }} alt="" loading="lazy" decoding="async"/>
                  : <div style={{ position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center', color:'var(--au-brand-text)' }}><cat.Icon size={28}/></div>}
                <div style={{ position:'absolute', top:6, insetInlineStart:6, background: live ? `${C.green}DD` : 'rgba(201,165,74,.92)', borderRadius:5, padding:'2px 7px', fontSize:9, fontWeight:900, color:'#000', letterSpacing:'.05em' }}>{live ? '● LIVE' : 'מוסתר'}</div>
                {(p.images?.length || 0) > 1 && <div style={{ position:'absolute', bottom:6, insetInlineEnd:6, background:'rgba(0,0,0,.6)', borderRadius:5, padding:'1px 6px', fontSize:9, color:'#fff', fontWeight:700, display:'flex', alignItems:'center', gap:3 }}><BIcon name="camera" size={10}/>{p.images.length}</div>}
              </div>
              {/* Info */}
              <div style={{ flex:1, minWidth:0, padding:'10px 14px', display:'flex', flexDirection:'column', gap:5, justifyContent:'center' }}>
                <div style={{ display:'flex', alignItems:'center', gap:8, flexWrap:'wrap' }}>
                  <span style={{ fontWeight:800, fontSize:15, color:C.cream, lineHeight:1.25 }}>{p.title || 'ללא כותרת'}</span>
                  {p.exclusive && <span style={{ fontSize:10, background:`${C.green}18`, color:C.green, border:`1px solid ${C.green}35`, borderRadius:5, padding:'1px 7px', fontWeight:700 }}>✦ בלעדי</span>}
                  <span style={{ background:`${C.purple}22`, color:C.purple, borderRadius:5, padding:'1px 8px', fontSize:10, fontWeight:700 }}>{cat.label}</span>
                  {p.type && <span style={{ background:'rgba(var(--ov),.06)', color:`${C.cream}70`, borderRadius:5, padding:'1px 8px', fontSize:10 }}>{p.type}</span>}
                </div>
                <div style={{ display:'flex', gap:12, flexWrap:'wrap', fontSize:12, color:`${C.cream}75` }}>
                  {p.location && <span style={{ display:'flex', alignItems:'center', gap:4 }}><FaMapMarkerAlt size={10} style={{ color:C.purple }}/>{p.location}{p.neighborhood ? ' · '+p.neighborhood : ''}</span>}
                  {p.rooms && <span style={{ display:'flex', alignItems:'center', gap:4 }}><FaBed size={10} style={{ color:C.purple }}/>{p.rooms} חד'</span>}
                  {p.size && <span style={{ display:'flex', alignItems:'center', gap:4 }}><FaRulerCombined size={10} style={{ color:C.purple }}/>{p.size} מ"ר</span>}
                  {p.floor && <span style={{ display:'flex', alignItems:'center', gap:4 }}><FaBuilding size={10} style={{ color:C.purple }}/>קומה {p.floor}{p.totalFloors?'/'+p.totalFloors:''}</span>}
                  {p.dunams && <span style={{ display:'flex', alignItems:'center', gap:4 }}><FaLeaf size={10} style={{ color:C.purple }}/>{p.dunams} דונם</span>}
                </div>
                <div style={{ display:'flex', alignItems:'center', gap:10, flexWrap:'wrap' }}>
                  <span style={{ fontSize:15, fontWeight:900, color: p.price ? C.cream : `${C.cream}66` }}>{price}</span>
                  {p.updatedAt && <span style={{ fontSize:10, color:`${C.cream}40` }}>עודכן {new Date(p.updatedAt).toLocaleDateString('he-IL')}</span>}
                </div>
              </div>
              {/* Controls */}
              <div className="admin-pm-actions" style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 12px', flexShrink:0, flexWrap:'wrap', justifyContent:'flex-end' }}>
                {/* Visibility switch */}
                <button onClick={() => live ? unpublish(p.id) : publish(p.id)} title={live ? 'לחיצה תסתיר את הנכס מהאתר' : 'לחיצה תפרסם את הנכס באתר'}
                  style={{ display:'inline-flex', alignItems:'center', gap:8, padding:'6px 10px 6px 6px', borderRadius:20, border:`1px solid ${live ? C.green+'55' : 'rgba(201,165,74,.45)'}`, background: live ? `${C.green}14` : 'rgba(201,165,74,.1)', color: live ? C.green : '#C9A54A', cursor:'pointer', fontSize:12, fontWeight:800, fontFamily:'inherit' }}>
                  <span style={{ width:34, height:18, borderRadius:10, background: live ? C.green : 'rgba(201,165,74,.35)', position:'relative', transition:'background .2s', flexShrink:0 }}>
                    <span style={{ position:'absolute', top:2, insetInlineStart: live ? 18 : 2, width:14, height:14, borderRadius:'50%', background:'#fff', transition:'var(--tr-ui, all .2s)' }}/>
                  </span>
                  {live ? 'באוויר' : 'מוסתר'}
                </button>
                {/* Status segmented */}
                <div role="group" aria-label="סטטוס" style={{ display:'inline-flex', background:'rgba(var(--ov),.05)', border:'1px solid rgba(var(--brand-rgb),.2)', borderRadius:9, padding:3, gap:2 }}>
                  {PM_STATUS.map(s => {
                    const on = status === s.id
                    return <button key={s.id} onClick={() => !on && setStatus(p.id, s.id)} style={{ padding:'5px 10px', borderRadius:7, border:'none', background: on ? s.color : 'transparent', color: on ? '#0b0b12' : `${C.cream}80`, cursor: on ? 'default' : 'pointer', fontSize:11, fontWeight:800, fontFamily:'inherit', transition:'var(--tr-fast, all .15s)' }}>{s.label}</button>
                  })}
                </div>
                {/* Edit */}
                {/* Share & promote */}
                <button onClick={() => setShareProp(p)} title={live ? 'קישור לשיתוף, למודעות ולקולגות' : 'הנכס מוסתר – פרסמו אותו כדי שהקישור יעבוד'}
                  style={btn({ padding:'8px 14px', borderColor:'rgba(var(--brand-rgb),.4)', color:'var(--au-brand-text)', background:'rgba(var(--brand-rgb),.08)' })}><FaShareAlt size={10}/> שתף</button>
                <button onClick={() => onEdit(p)} style={btn({ background:C.purple, borderColor:C.purple, color:'#fff', padding:'8px 16px' })}><FaPencilAlt size={10}/> ערוך</button>
                {/* More menu */}
                <div data-pm-menu style={{ position:'relative' }}>
                  <button onClick={() => setMenuId(menuId === id ? null : id)} aria-haspopup="menu" aria-expanded={menuId === id} title="פעולות נוספות" style={btn({ padding:'8px 10px', fontSize:14, lineHeight:1 })}>⋯</button>
                  {menuId === id && (
                    <div role="menu" style={{ position:'absolute', top:'calc(100% + 6px)', insetInlineEnd:0, zIndex:20, minWidth:190, background:'var(--au-pop)', border:`1px solid ${C.purple}44`, borderRadius:12, boxShadow:'0 16px 40px rgba(0,0,0,.5)', padding:6, display:'flex', flexDirection:'column', gap:2 }}>
                      {[
                        ...(idx > 0 ? [['⤒ העבר לראש הרשימה', () => onTop(p.id)]] : []),
                        ['📄 שכפל נכס', () => dup(p.id)],
                        ['↻ רענן מהשרת', () => refreshOne(p)],
                        ['📣 שיתוף ופרסום', () => setShareProp(p)],
                        ['🔗 פתח את הנכס באתר', () => window.open(`/p/${encodeURIComponent(p.id)}`, '_blank')],
                      ].map(([label, fn]) => (
                        <button key={label} role="menuitem" onClick={() => { setMenuId(null); fn() }} style={{ textAlign:'start', padding:'9px 12px', borderRadius:8, border:'none', background:'transparent', color:C.cream, fontSize:12, fontFamily:'inherit', cursor:'pointer', fontWeight:600 }}
                          onMouseEnter={e => e.currentTarget.style.background=`${C.purple}22`} onMouseLeave={e => e.currentTarget.style.background='transparent'}><IconText text={label} size={15}/></button>
                      ))}
                      <div style={{ height:1, background:'rgba(var(--ov),.08)', margin:'4px 6px' }}/>
                      <button role="menuitem" onClick={() => { setMenuId(null); del(p.id) }} style={{ textAlign:'start', padding:'9px 12px', borderRadius:8, border:'none', background:'transparent', color:'#B4453F', fontSize:12, fontFamily:'inherit', cursor:'pointer', fontWeight:700 }}
                        onMouseEnter={e => e.currentTarget.style.background='rgba(180,69,63,.14)'} onMouseLeave={e => e.currentTarget.style.background='transparent'}><IconText text="🗑 מחק נכס" size={15}/></button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}


// ─── Appearance switch (light / dark / follow the device) ─────────────────────
function AdminThemeSwitch({ lang, compact }) {
  const { pref, setPref } = useAdminTheme()
  const opts = [['light', bi('sun'), 'בהיר', 'Light'], ['dark', bi('moon'), 'כהה', 'Dark'], ['system', bi('monitor'), 'אוטומטי', 'Auto']]
  return (
    <div role="radiogroup" aria-label={lang === 'en' ? 'Appearance' : 'מראה המערכת'} style={{ display:'inline-flex', padding:3, gap:2, borderRadius:10, background:'rgba(var(--ov),.05)', border:'1px solid var(--au-line)', flexShrink:0 }}>
      {opts.map(([id, Ic, he, en]) => {
        const on = pref === id
        return (
          <button key={id} type="button" role="radio" aria-checked={on} title={lang === 'en' ? en : he} aria-label={lang === 'en' ? en : he} onClick={() => setPref(id)}
            style={{ height:28, padding: compact ? '0 9px' : '0 10px', borderRadius:8, border:'none', background: on ? 'var(--au-seg-active)' : 'transparent', boxShadow: on ? '0 1px 3px rgba(var(--shade),.18)' : 'none', color: on ? 'var(--au-text)' : 'var(--au-text3)', display:'inline-flex', alignItems:'center', gap:6, fontSize:12, fontWeight:700, cursor:'pointer', fontFamily:'inherit', minHeight:0, minWidth:0, transition:'background .15s,color .15s' }}>
            <Ic size={14}/>{!compact && <span>{lang === 'en' ? en : he}</span>}
          </button>
        )
      })}
    </div>
  )
}

// One screen failing (an odd answer from the server) shows a calm notice in its place — never the whole site's error page.
class TabBoundary extends Component {
  constructor(p) { super(p); this.state = { err: null } }
  static getDerivedStateFromError(err) { return { err } }
  componentDidCatch(err) { try { console.error('[admin screen]', this.props.name, err) } catch {} }
  render() {
    if (!this.state.err) return this.props.children
    return (
      <div role="alert" style={{ margin: '40px auto', maxWidth: 440, textAlign: 'center', padding: '28px 22px', border: '1px solid var(--au-line)', borderRadius: 14, background: 'var(--au-card)', color: 'var(--au-text)' }}>
        <div style={{ fontSize: 17, fontWeight: 700, marginBottom: 6 }}>המסך הזה לא נטען</div>
        <div style={{ fontSize: 13.5, color: 'var(--au-text3)', lineHeight: 1.6, marginBottom: 16 }}>שאר המערכת עובדת כרגיל. אפשר לנסות שוב, או לעבור למסך אחר.</div>
        <button type="button" onClick={() => this.setState({ err: null })} style={{ minHeight: 40, padding: '0 18px', borderRadius: 10, border: 'none', background: 'var(--au-brand)', color: '#fff', font: 'inherit', fontWeight: 600, cursor: 'pointer' }}>ניסיון חוזר</button>
      </div>
    )
  }
}

function AdminPanel({ properties, setProperties, stats, setStats, sharon, setSharon, govmapToken, setGovmapToken, onClose, onEditInWizard, standalone = false }) {
  // the logged-in person (src/adminAuth.js), and a plain notice when the server refuses an action for their role (403 code 'role')
  const [me, setMe] = useState(() => adminUser())
  const [roleMsg, setRoleMsg] = useState('')
  useEffect(() => {
    const onUser = e => setMe(e.detail || adminUser())
    window.addEventListener('afik:admin-user', onUser)
    const orig = window.fetch
    let t = null
    window.fetch = async (...args) => {
      const r = await orig(...args)
      // background calls the panel makes by itself (the automation run, sync) stay quiet; only what a person pressed gets the notice
      if (r.status === 403 && !/\/api\/meta\/(auto-run|auto-tick|assets-sync|mkt-autogen|chat-avatars|social-sync|crm-sync)/.test(String(args[0]?.url || args[0] || ''))) r.clone().json().then(j => { if (j?.code === 'role') { setRoleMsg(j.error || 'אין לכם הרשאה לפעולה הזו'); clearTimeout(t); t = setTimeout(() => setRoleMsg(''), 6000) } }).catch(() => {})
      return r
    }
    return () => { window.removeEventListener('afik:admin-user', onUser); window.fetch = orig; clearTimeout(t) }
  }, [])
  // Admin appearance (dark / light / system) comes from the admin theme context — see src/adminTheme.js
  const { lang, logoNavSize, setLogoNavSize, C, isDark } = useTheme()
  const adminTheme = useAdminTheme()
  useKeyboardViewport(true)
  // the phone's status bar / the installed app's title bar take the admin theme's page colour
  useEffect(() => {
    if (!standalone) return
    let m = document.querySelector('meta[name="theme-color"]')
    if (!m) { m = document.createElement('meta'); m.name = 'theme-color'; document.head.appendChild(m) }
    m.content = adminTheme.isDark ? '#07070F' : '#F4F5F9'
  }, [standalone, adminTheme.isDark])
  const [cmdOpen, setCmdOpen] = useState(false)
  useCommandHotkey(setCmdOpen)
  const initForm = () => {
    try { const d = JSON.parse(localStorage.getItem(ADMIN_DRAFT_KEY)); if (d) return { ...EMPTY_PROP, ...d } } catch {}
    return EMPTY_PROP
  }
  const [form, setForm]   = useState(initForm)
  const [editId, setEditId] = useState(null)
  const [err, setErr]     = useState('')
  const [tab, setTab]     = useState(() => {
    const seg = window.location.pathname.replace(/^\/admin-panel\/?/, '')
    // The Lead Center is the first screen (the admin's default); /admin-panel/overview is the dashboard home
    const t = ADMIN_PATH_TO_TAB[seg] || 'meta'
    if (t === 'live') return 'props'                         // "באוויר" = the published filter of the property list
    return t === 'overview' && !standalone ? 'meta' : t      // the modal has no overview page
  })
  const [adminNavOpen, setAdminNavOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)   // the phone's "+": new lead / task / document / property
  // desktop: the sidebar folds to icons (kept in this browser)
  const [sideMiniAll, setSideMini] = useState(() => { try { return localStorage.getItem('afik_admin_side_mini') === '1' } catch { return false } })
  // The leads board gets the whole width: there the menu is icons unless it was opened there (a choice of its own, remembered)
  const [sideLeads, setSideLeads] = useState(() => { try { return localStorage.getItem('afik_admin_side_leads') === '1' } catch { return false } })
  const sideMini = tab === 'leads' ? !sideLeads : sideMiniAll
  const toggleSideMini = () => tab === 'leads' ? setSideLeads(v => { try { localStorage.setItem('afik_admin_side_leads', v ? '0' : '1') } catch {}; return !v }) : setSideMini(v => { try { localStorage.setItem('afik_admin_side_mini', v ? '0' : '1') } catch {}; return !v })
  useEffect(() => { const x = setTimeout(warmTabs, 2000); return () => clearTimeout(x) }, [])
  // In the modal, the Lead Center gets the whole height: the title and the row of tabs fold into one slim bar with a
  // screen dropdown ("כל המסכים" opens the full row again; the choice is kept)
  const [tabsOpen, setTabsOpen] = useState(() => { try { return localStorage.getItem('afik_admin_tabs_open') === '1' } catch { return false } })
  const setTabsOpenSaved = v => { setTabsOpen(v); try { localStorage.setItem('afik_admin_tabs_open', v ? '1' : '0') } catch {} }

  // Sync URL when tab changes (deep-link routing)
  useEffect(() => {
    const seg = ADMIN_TAB_TO_PATH[tab] ?? ''
    const target = '/admin-panel' + (seg ? '/' + seg : '')
    if (window.location.pathname !== target) history.pushState({}, '', target)
  }, [tab])
  // Back / forward (and a phone's back gesture) move between screens: the address changed, so the screen follows it —
  // it used to stay on the screen it was (the address read "תיבת הודעות" over the chats, say)
  useEffect(() => {
    const onPop = () => {
      const path = window.location.pathname
      if (!path.startsWith('/admin-panel')) return
      const t = ADMIN_PATH_TO_TAB[path.replace(/^\/admin-panel\/?/, '').split('/')[0]] || 'meta'
      setTab(t === 'live' ? 'props' : (t === 'overview' && !standalone ? 'meta' : t))
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [standalone])
  const [listTab, setListTab] = useState('published')
  const propListRef = useRef(null)
  const [listCat, setListCat] = useState('all')
  const autoSaveTimer    = useRef(null)
  const [saved, setSaved]   = useState(false)
  const [propSyncing,    setPropSyncing]    = useState(false)
  const [propSyncError,  setPropSyncError]  = useState('')
  const [propSyncedAt,   setPropSyncedAt]   = useState(null)
  const [supabaseWarning, setSupabaseWarning] = useState('')
  // a newer deploy while this tab was open: switch to it at a quiet moment (a stale tab used to show the old screen, then jump)
  const [newBuild, setNewBuild] = useState(false)
  useEffect(() => watchBuild({ onStale: () => setNewBuild(true) }), [])

  const [tokenSaved, setTokenSaved]         = useState(false)
  const [settingsAllSaved, setSettingsAllSaved] = useState(false)
  const tokenSaveTimer   = useRef(null)
  const settingsSaveTimer = useRef(null)

  function saveAllSettings() {
    // Explicitly flush all settings to localStorage
    localStorage.setItem('govmap_token', govmapToken)
    localStorage.setItem('logoNavSize',  String(logoNavSize))
    localStorage.setItem('govmap_default_layers', JSON.stringify(gmLayers))
    localStorage.setItem('govmap_default_bg', gmBg)
    setSettingsAllSaved(true)
    clearTimeout(settingsSaveTimer.current)
    settingsSaveTimer.current = setTimeout(() => setSettingsAllSaved(false), 3000)
  }

  // GovMap management panel state
  const [gmTab,    setGmTab]    = useState('map')   // 'map' | 'layers' | 'bg'
  const [gmLayers, setGmLayers] = useState(() => {
    const d = _cloudSettings.gmLayers
    if (d && typeof d === 'object') return Object.fromEntries(GM_LAYERS.map(l => [l.id, d[l.id] ?? l.on]))
    return Object.fromEntries(GM_LAYERS.map(l => [l.id, l.on]))
  })
  const [gmBg,    setGmBg]    = useState(() => localStorage.getItem('govmap_default_bg') || '0')
  const [gmSaved, setGmSaved] = useState(false)
  const [tokenDraft,   setTokenDraft]   = useState(govmapToken)
  const [tokenSaving,  setTokenSaving]  = useState(false)
  const [tokenError,   setTokenError]   = useState('')
  // Sync tokenDraft if govmapToken arrives from API after AdminPanel is already open
  useEffect(() => { if (govmapToken && !tokenDraft) setTokenDraft(govmapToken) }, [govmapToken])
  function saveGmDefaults() {
    const base = API_BASE || ''
    fetch(`${base}/api/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` },
      body: JSON.stringify({ gmLayers, gmBg }),
    }).then(() => { setCloudSettings({ ..._cloudSettings, gmLayers, gmBg }) }).catch(() => {})
    setGmSaved(true); setTimeout(() => setGmSaved(false), 2000)
  }
  // Load cloud settings on mount and sync local state
  useEffect(() => {
    const base = API_BASE || ''
    fetch(`${base}/api/settings`, { headers: { Authorization: `Bearer ${adminToken()}` } })
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(cfg => {
        setCloudSettings(cfg)
        if (cfg.gmLayers && typeof cfg.gmLayers === 'object')
          setGmLayers(Object.fromEntries(GM_LAYERS.map(l => [l.id, cfg.gmLayers[l.id] ?? l.on])))
        if (cfg.gmBg) setGmBg(cfg.gmBg)
        if (cfg.waSettings) setWaSt(s => ({ ...s, ...cfg.waSettings }))
        if (typeof cfg.crmWebhook === 'string') setCrmWebhook(cfg.crmWebhook)
        // Mirror cloud Meta lead-source pages into localStorage so MetaLeadsTab's
        // sync picks them up on this device too (cross-device source of truth = cloud).
        if (Array.isArray(cfg.metaLeadSources))
          try { localStorage.setItem(META_LEAD_PAGES_KEY, JSON.stringify(cfg.metaLeadSources)) } catch {}
      })
      .catch(() => {})
  }, [])

  // Check Supabase health on first open so admin knows if data is at risk
  useEffect(() => {
    const base = API_BASE || ''
    fetch(`${base}/api/properties/status`, {
      headers: { Authorization: `Bearer ${adminToken()}` },
      signal: AbortSignal.timeout(12000),
    })
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(s => {
        if (!s.supabaseConfigured) {
          setSupabaseWarning('⚠ Supabase לא מוגדר — חסרים SUPABASE_URL / SUPABASE_SERVICE_KEY ב-Render. כנס ל-Render → Environment ← הוסף את המשתנים.')
        } else if (!s.supabaseReachable) {
          const err = s.supabaseError ? ` (${s.supabaseError})` : ''
          if (/egress|quota|restricted|402|payment/i.test(s.supabaseError || '')) setSupabaseWarning('⚠ Supabase חסם את הפרויקט: נגמרה מכסת התעבורה החודשית (5GB בחינם). הטופס, הפאנל והתמונות לא יעבדו עד שדרוג. כנס ל-supabase.com → Organization → Billing → Upgrade to Pro (השירות חוזר תוך דקות), או המתן לאיפוס החודשי.')
          else setSupabaseWarning(`⚠ Supabase לא נגיש${err}. אם הפרויקט מושהה: supabase.com ← הפרויקט ← "Restore Project". אם נגמרה המכסה החודשית: שדרוג ל-Pro, או המתנה לחידוש המכסה.`)
        }
      })
      .catch(() => {})
  }, [])

  // Viewport-width tracking was removed when the responsive KPI grid switched
  // to CSS media-queries; the lingering listener was calling a setter that no
  // longer exists, crashing the page render. Intentionally empty.

  // Auto-save while editing an existing property (3 s debounce, silent — no spinner)
  useEffect(() => {
    if (editId === null) return
    clearTimeout(autoSaveTimer.current)
    autoSaveTimer.current = setTimeout(() => {
      if (form.title?.trim() && form.location?.trim()) {
        savePropSilent({ ...form, id: editId, updatedAt: Date.now() })
      }
    }, 3000)
    return () => clearTimeout(autoSaveTimer.current)
  }, [form, editId]) // eslint-disable-line react-hooks/exhaustive-deps

  const [countersSaved,  setCountersSaved]  = useState(false)
  const [countersSaving, setCountersSaving] = useState(false)
  const [countersError,  setCountersError]  = useState('')
  const [countersSavedAt, setCountersSavedAt] = useState(null)

  const saveCounters = async () => {
    setCountersSaving(true)
    setCountersError('')
    try {
      const base = API_BASE || ''
      const r = await fetch(`${base}/api/stats`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` },
        body:    JSON.stringify({ stats, sharon }),
      })
      if (!r.ok) {
        const err = await r.text().catch(() => r.status)
        throw new Error(err)
      }
      setCountersSaved(true)
      setCountersSavedAt(new Date())
      setTimeout(() => setCountersSaved(false), 3500)
    } catch (e) {
      setCountersError('שגיאה בשמירה: ' + (e.message || 'בעיית תקשורת'))
      setTimeout(() => setCountersError(''), 6000)
    } finally {
      setCountersSaving(false)
    }
  }
  const [leads, setLeads]           = useState(() => { try { return JSON.parse(localStorage.getItem(LEADS_STORE) || '[]') } catch { return [] } })
  const [trashedLeads, setTrashedLeads] = useState(() => { try { return JSON.parse(localStorage.getItem(LEADS_TRASH) || '[]') } catch { return [] } })
  const [crmWebhook, setCrmWebhook] = useState(() => localStorage.getItem('afik_crm_webhook') || '')
  const [webhookSaved, setWebhookSaved] = useState(false)
  const [waSt, setWaSt] = useState(() => ({ provider:'greenapi', delayMin:2, template:WA_DEFAULT_TEMPLATE, instanceId:'7107558519', apiUrl:'https://7107.api.greenapi.com', token:'', enabled:true, ...(_cloudSettings.waSettings || {}) }))
  const [waSaved, setWaSaved] = useState(false)
  const [waTesting, setWaTesting] = useState(false)
  const [waTestResult, setWaTestResult] = useState('')
  const [emailTesting, setEmailTesting] = useState(false)
  const [emailTestResult, setEmailTestResult] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState('')
  const [wizardOpen, setWizardOpen] = useState(false)
  const [wizardSeed, setWizardSeed] = useState(null)   // { data, editId, intakeId } when opened from a submitted property (repopulate)
  const openWizardFromIntake = async (property, intakeId) => {
    if (!standalone && onEditInWizard) { onClose?.(); return onEditInWizard({ ...property, intakeId }) }   // modal mode: the site owns the wizard
    const { propertyToWizardData } = await import('./PropertyWizard.jsx')
    setWizardSeed({ data: propertyToWizardData(property), editId: property.id, intakeId })
    setWizardOpen(true)
  }
  const [shareCopied, setShareCopied] = useState(false)
  const [leadsSyncing, setLeadsSyncing] = useState(false)
  const [chats, setChats] = useState({})
  const [chatsUnread, setChatsUnread] = useState(0)   // total unread WhatsApp msgs (for tab badge)
  const waiting = useWaiting()                         // chats whose last word is the lead's (src/lib/waWaiting.js)
  const [metaNewLeads, setMetaNewLeads] = useState(0) // unseen new Meta leads (for tab badge)
  const [intakeStats, setIntakeStats] = useState(null) // /newproperty submissions: counts + latest (for tab badge + "new property" alert)
  const intakeSeenRef = useRef(null)                  // latest submitted_at we have already alerted on
  const appLoadRef = useRef(Date.now())               // baseline so old history isn't flagged
  const chatsRef = useRef({})                         // latest chats for on-demand recompute
  const [chatInput, setChatInput] = useState('')
  const [chatSending, setChatSending] = useState(false)
  const [chatContact, setChatContact] = useState(null)
  const [initialChatLead, setInitialChatLead] = useState(null)
  // ── WhatsApp automations: config + periodic run (the panel is the scheduler while it is open) ──
  const [autoCfg, setAutoCfg]         = useState(null)    // { config, storage, greenConfigured }
  // The leads board's "שליחה מרובה בוואטסאפ": the selected leads open the bulk-send wizard (paced, see lib/automations-shared.js)
  const [bulkIds, setBulkIds] = useState(null)
  useEffect(() => {
    const h = e => { const ids = (e.detail?.ids || []).map(String); if (ids.length) { setBulkIds(ids); setTab('automations') } }
    window.addEventListener('afik:bulk-send', h)
    return () => window.removeEventListener('afik:bulk-send', h)
  }, [])
  // A templates window switched a person's message language (src/lib/msgLang.js): saved on the CRM lead as msgLang, so
  // every screen and the automations write to them in that language (a chat that isn't a lead keeps it in the browser)
  const msgLangRef = useRef(null)
  useEffect(() => {
    const h = e => {
      const { id, lang } = e.detail || {}
      const cur = msgLangRef.current; if (!cur || (lang !== 'he' && lang !== 'en')) return
      const l = cur.leads.find(x => String(x.id) === String(id))
      if (l && (l.msgLang || l.crm_data?.msgLang || '') !== lang) cur.updateLead(l.id, { msgLang: lang })
    }
    window.addEventListener('afik:lead-msg-lang', h)
    return () => window.removeEventListener('afik:lead-msg-lang', h)
  }, [])
  const [cardLeadId, setCardLeadId]   = useState(null)    // the lead card opened over the Lead Center
  // "מסמכים וחתימות": the lead card's "+ מסמך חדש" (and /admin-panel/documents?lead=<id>) open the wizard on that lead
  // "מסמך לחתימה" on a property (the gallery's ⋯ menu, /admin-panel/documents?property=<id>) opens the quick document on it
  const [docsPropId, setDocsPropId] = useState(() => { try { return /\/admin-panel\/documents/.test(window.location.pathname) ? String(new URL(window.location.href).searchParams.get('property') || '') : '' } catch { return '' } })
  const [docsLeadId, setDocsLeadId] = useState(() => { try { return new URL(window.location.href).searchParams.get('lead') && /\/admin-panel\/documents/.test(window.location.pathname) ? String(new URL(window.location.href).searchParams.get('lead')) : '' } catch { return '' } })
  useEffect(() => {
    const h = e => { const id = e.detail?.leadId, pid = e.detail?.propertyId; if (pid) { setDocsPropId(String(pid) + '#' + Date.now()); setTab('docs') } else if (id) { setDocsLeadId(String(id) + '#' + Date.now()); setTab('docs') } }
    window.addEventListener('afik:new-doc', h)
    return () => window.removeEventListener('afik:new-doc', h)
  }, [])
  const [docsProject, setDocsProject] = useState(() => { try { return /\/admin-panel\/documents/.test(window.location.pathname) ? String(new URL(window.location.href).searchParams.get('project') || '') : '' } catch { return '' } })
  useEffect(() => {
    const h = e => { const id = e.detail?.projectId; if (id) { setDocsProject(String(id) + '#' + Date.now()); setTab('docs') } }
    window.addEventListener('afik:project-docs', h)
    return () => window.removeEventListener('afik:project-docs', h)
  }, [])
  const [reminderCardId, setReminderCardId] = useState(null)   // the lead card opened from a reminder (any screen)
  const cardFallback = useRef(null)
  const [autoRun, setAutoRun]         = useState(null)    // last run: suggestions, sent, moves…
  const [autoRunning, setAutoRunning] = useState(false)
  const [stagePrompt, setStagePrompt] = useState(null)
  const autoRunBusy = useRef(false)
  const cfgReadAt = useRef(0)
  const loadAutoCfg = useCallback(() => { cfgReadAt.current = Date.now(); return autoApi.get('auto-config').then(setAutoCfg).catch(() => {}) }, [])
  // one template library for every screen (src/lib/autoConfigStore.js): what this admin holds is published, and a save made
  // anywhere (the lead card's conversation, the chat's quick editor) comes back here, so the automations tab and the chats
  // follow; an edit made on another device arrives when this window is back in focus (at most every 30 s)
  useEffect(() => { if (autoCfg?.config) setSharedAutoConfig(autoCfg.config) }, [autoCfg])
  useEffect(() => { setSharedLeads(leads) }, [leads])
  useEffect(() => { window.addEventListener('afik:property-templates', loadAutoCfg); return () => window.removeEventListener('afik:property-templates', loadAutoCfg) }, [loadAutoCfg])   // a saved property → its answers in the chats
  useEffect(() => { setSharedProperties(properties) }, [properties])   // the chat's photo gallery (src/PhotoGalleryPicker.jsx)
  useEffect(() => onSharedAutoConfig(c => setAutoCfg(a => (a?.config === c ? a : { ...(a || {}), config: c, storage: 'ok' }))), [])
  useEffect(() => {
    const back = () => { if (!document.hidden && Date.now() - cfgReadAt.current > 30000) loadAutoCfg() }
    document.addEventListener('visibilitychange', back); window.addEventListener('focus', back)
    return () => { document.removeEventListener('visibilitychange', back); window.removeEventListener('focus', back) }
  }, [loadAutoCfg])
  const runAutomations = useCallback(async () => {
    if (autoRunBusy.current) return
    autoRunBusy.current = true; setAutoRunning(true)
    try {
      const r = await autoApi.post('auto-run', {})
      setAutoRun(prev => {
        const before = new Set((prev?.suggestions || []).map(x => x.id))
        const fresh = (r.suggestions || []).filter(x => !before.has(x.id))
        if (prev && fresh.length) addToast('🤖 הודעות חדשות ממתינות לאישור', fresh.slice(0, 3).map(x => x.name || x.phone).join(', '), 'automations', '🤖')
        return r
      })
      // messages we sent (automatic or by hand) raise no alert — only incoming ones and failures do
      // Stage moves decided by reply detection ("לא תודה" → …): mirror them on the local board once
      if (r.moves?.length) {
        let applied = {}; try { applied = JSON.parse(localStorage.getItem('afik_auto_moves') || '{}') } catch {}
        const todo = r.moves.filter(m => !applied[`${m.leadId}:${m.at}`])
        if (todo.length) {
          setLeads(prev => { const next = prev.map(l => { const m = todo.find(x => String(x.leadId) === String(l.id)); return m ? { ...l, leadStatus: m.stage } : l }); try { localStorage.setItem(LEADS_STORE, JSON.stringify(next)) } catch {} return next })
          todo.forEach(m => { applied[`${m.leadId}:${m.at}`] = 1 })
          try { localStorage.setItem('afik_auto_moves', JSON.stringify(applied)) } catch {}
        }
      }
    } catch (e) { console.warn('[automations] run failed:', e.message) }
    finally { autoRunBusy.current = false; setAutoRunning(false) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // a template edited anywhere (the automations tab, a chat, the lead card, another device): the approval queue ("היום") is
  // rendered again on the server with the new wording right away, instead of at the next 15-minute run
  const tplSig = useRef(''), rerunT = useRef(null)
  useEffect(() => {
    const c = autoCfg?.config
    if (!c) return
    const sig = JSON.stringify([c.templates || {}, c.deletedTemplates || []])
    if (tplSig.current && sig !== tplSig.current) { clearTimeout(rerunT.current); rerunT.current = setTimeout(runAutomations, 1500) }
    tplSig.current = sig
  }, [autoCfg, runAutomations])
  useEffect(() => {
    loadAutoCfg()
    const first = setTimeout(runAutomations, 6000)
    // the server's own tick runs the engine too; the open panel refreshes its approval queue every 15 minutes (it was 5)
    const iv = setInterval(() => { if (!document.hidden) runAutomations() }, 15 * 60 * 1000)
    return () => { clearTimeout(first); clearInterval(iv) }
  }, [loadAutoCfg, runAutomations])
  const [chatSearch, setChatSearch] = useState('')
  const [chatStatus, setChatStatus]   = useState(null)  // 'authorized'|'notAuthorized'|'error'
  const [newChatOpen, setNewChatOpen] = useState(false)
  const [newChatPhone, setNewChatPhone] = useState('')
  const chatPollRef = useRef(null)
  const chatScrollRef = useRef(null)
  const [selectedLead, setSelectedLead] = useState(null)
  const [leadSearch, setLeadSearch] = useState('')
  const [collapsedGroups, setCollapsedGroups] = useState({})
  const [draggedLeadId, setDraggedLeadId] = useState(null)
  const [dragOverStatus, setDragOverStatus] = useState(null)
  const [editingCell, setEditingCell] = useState(null)
  const [editValue, setEditValue] = useState('')
  const [showIntegrations, setShowIntegrations] = useState(false)
  const [intTab, setIntTab] = useState('webhook')
  const [statusPopup, setStatusPopup] = useState(null) // { id, x, y, width }
  const [colOrder, setColOrder] = useState(() => {
    try { return JSON.parse(localStorage.getItem('leadsColOrder')) || ['name','phone','email','property','date','ai','status'] }
    catch { return ['name','phone','email','property','date','ai','status'] }
  })
  const [colWidths, setColWidths] = useState(() => {
    try { return JSON.parse(localStorage.getItem('leadsColWidths')) || {} }
    catch { return {} }
  })
  const [dragColId, setDragColId] = useState(null)
  const [dragOverColId, setDragOverColId] = useState(null)
  // Pipeline stage names chosen by the office: saved in this browser AND in the shared cloud settings,
  // so every computer / phone shows the same names.
  // "ניצור קשר" was the old default name of the contacted stage — a copy saved with it reads "נוצר קשר" (the office, 2026-12-06)
  const fixLabels = l => { if (!l || typeof l !== 'object') return {}; const c = l.contacted; return c && /ניצור\s*קשר/.test(c.label || '') ? { ...l, contacted: { ...c, label: 'נוצר קשר' } } : l }
  const [stageLabels, setStageLabels] = useState(() => { try { return fixLabels(JSON.parse(localStorage.getItem('afik_stage_labels') || 'null') || _cloudSettings?.stageLabels || {}) } catch { return {} } })
  useEffect(() => { if (_cloudSettings?.stageLabels && typeof _cloudSettings.stageLabels === 'object') setStageLabels(fixLabels(_cloudSettings.stageLabels)) }, [_cloudSettings?.stageLabels]) // eslint-disable-line
  const renameStage = (id, name) => {
    const key = lang === 'en' ? 'en' : 'label'
    setStageLabels(prev => {
      const next = { ...prev, [id]: { ...(prev[id] || {}), [key]: name } }
      if (!name) delete next[id][key]
      try { localStorage.setItem('afik_stage_labels', JSON.stringify(next)) } catch {}
      fetch(`${API_BASE || ''}/api/settings`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` }, body: JSON.stringify({ stageLabels: next }) })
        .then(r => { if (r.ok) setCloudSettings({ ..._cloudSettings, stageLabels: next }) }).catch(() => {})
      return next
    })
  }
  const [customCols, setCustomCols] = useState(() => {
    try { return JSON.parse(localStorage.getItem('leadsCustomCols')) || [] }
    catch { return [] }
  })
  const [addColOpen, setAddColOpen] = useState(false)
  const [addColName, setAddColName] = useState('')
  const resizingColRef = useRef(null)
  const resizeStartXRef = useRef(0)
  const resizeStartWRef = useRef(0)
  const pendingDeletes  = useRef(new Set()) // IDs deleted locally, awaiting server confirmation
  const deleteReqs      = useRef({})        // id → the DELETE request (a restore waits for it)
  const [undoDel, setUndoDel] = useState(null) // the last deletion: { ids, names, done: 0 · 1 restoring · 2 restored · 3 failed }
  const undoTimer       = useRef(null)

  // ── Push notification system ────────────────────────────────────────────────
  const [toasts, setToasts]           = useState([])
  const [notifPerm, setNotifPerm]     = useState(() =>
    'Notification' in window ? Notification.permission : 'unsupported'
  )
  const [notifBannerDismissed, setNotifBannerDismissedRaw] = useState(() => { try { return Number(localStorage.getItem('admin_notif_banner_dismissed') || 0) > Date.now() - 14 * 864e5 } catch { return false } })
  const setNotifBannerDismissed = v => { setNotifBannerDismissedRaw(v); try { if (v) localStorage.setItem('admin_notif_banner_dismissed', String(Date.now())) } catch {} }
  const toastIdRef = useRef(0)

  const requestNotifPermission = useCallback(async () => {
    if (!('Notification' in window)) return
    const result = await Notification.requestPermission()
    setNotifPerm(result)
  }, [])

  const showBrowserNotification = useCallback((title, body, onClick) => {
    if (!('Notification' in window) || Notification.permission !== 'granted') return
    // Fire the OS notification regardless of tab focus — when Afik is *inside* the
    // admin tab on a different monitor (or windowed) the in-app toast still fires
    // but the OS banner is what actually catches the eye.
    const n = new Notification(title, { body, icon: '/favicon.ico', tag: 'afik-new-lead', renotify: true })
    if (onClick) n.onclick = () => { window.focus(); onClick(); n.close() }
  }, [])

  // Single short chime via WebAudio — no asset to host, no autoplay block.
  // Lazily allocated AudioContext so the first user gesture is what unlocks it.
  const audioCtxRef = useRef(null)
  const playLeadChime = useCallback(() => {
    try {
      if (!audioCtxRef.current) {
        const Ctx = window.AudioContext || window.webkitAudioContext
        if (!Ctx) return
        audioCtxRef.current = new Ctx()
      }
      const ctx = audioCtxRef.current
      if (ctx.state === 'suspended') ctx.resume().catch(() => {})
      const now = ctx.currentTime
      const tones = [880, 1320] // A5 → E6 — ascending two-note chime
      tones.forEach((freq, i) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.value = freq
        gain.gain.setValueAtTime(0.0001, now + i * 0.12)
        gain.gain.exponentialRampToValueAtTime(0.18, now + i * 0.12 + 0.02)
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.12 + 0.32)
        osc.connect(gain).connect(ctx.destination)
        osc.start(now + i * 0.12)
        osc.stop(now + i * 0.12 + 0.34)
      })
    } catch {}
  }, [])

  // Document.title alerter — appends "(N) " when there's pending leads/messages
  // even when the admin tab is in the foreground but on a different monitor.
  const titleBaseRef = useRef(document.title)
  const titleCountRef = useRef(0)
  const bumpTitle = useCallback(() => {
    titleCountRef.current += 1
    document.title = `(${titleCountRef.current}) 🔔 ${titleBaseRef.current}`
  }, [])
  useEffect(() => {
    const reset = () => {
      titleCountRef.current = 0
      document.title = titleBaseRef.current
    }
    window.addEventListener('focus', reset)
    return () => window.removeEventListener('focus', reset)
  }, [])

  // New property from /newproperty → same treatment as a new lead: sidebar badge, toast, chime, OS notification.
  useEffect(() => {
    let stop = false
    const poll = async () => {
      try {
        const r = await fetch('/api/seller-form?action=stats', { headers: { Authorization: `Bearer ${adminToken()}` }, signal: AbortSignal.timeout(10000) })
        const d = await r.json().catch(() => null)
        if (stop || !r.ok || !d?.ok) return
        setIntakeStats(d)
        const latest = d.latest?.[0]
        if (latest?.submitted_at) {
          if (intakeSeenRef.current === null) intakeSeenRef.current = latest.submitted_at   // baseline on first load
          else if (latest.submitted_at > intakeSeenRef.current) {
            const prevSeen = intakeSeenRef.current
            intakeSeenRef.current = latest.submitted_at
            const fresh = (d.latest || []).filter(x => x.submitted_at > prevSeen).slice(0, 3)
            ;(fresh.length ? fresh : [latest]).forEach(x => addToast(`נכס חדש נקלט ${x.purpose === 'rental' ? 'להשכרה' : 'למכירה'}`, `${x.name || ''}${x.type ? ' · ' + x.type : ''}${x.city ? ' · ' + x.city : ''}${x.price ? ' · ₪' + Number(x.price).toLocaleString('he-IL') : ''} · תיק ${x.ref}`, 'sellers', '🏠', 9000))
          }
        }
      } catch {}
    }
    poll()
    // a new intake property is announced by the database (src/lib/syncBus.js); the 3-minute check runs only while that is down
    const soon = debounce(poll, 1500)
    const off = onSync(m => { if (m.t === 'seller_submissions' || m.t === '*') soon() })
    const t = setInterval(() => { if (!busUp() && !document.hidden) poll() }, 180000)
    const onFocus = () => { if (!busUp()) poll() }
    window.addEventListener('focus', onFocus)
    return () => { stop = true; off(); clearInterval(t); window.removeEventListener('focus', onFocus) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const addToast = useCallback((title, body, targetTab, icon = '🔔', durationMs = 6000) => {
    const id = ++toastIdRef.current
    setToasts(prev => [...prev, { id, title, body, targetTab, icon }])
    const timer = setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), durationMs)
    showBrowserNotification(title, body, targetTab ? () => setTab(targetTab) : undefined)
    playLeadChime()
    if (!document.hasFocus()) bumpTitle()
    return () => clearTimeout(timer)
  }, [showBrowserNotification, playLeadChime, bumpTitle]) // eslint-disable-line react-hooks/exhaustive-deps

  const startColResize = (e, colId, defaultW) => {
    e.preventDefault(); e.stopPropagation()
    resizingColRef.current = colId
    resizeStartXRef.current = e.clientX
    resizeStartWRef.current = colWidths[colId] ? parseInt(colWidths[colId]) : defaultW
    const onMove = (mv) => {
      if (!resizingColRef.current) return
      const newW = Math.max(50, resizeStartWRef.current + mv.clientX - resizeStartXRef.current)
      setColWidths(prev => ({ ...prev, [resizingColRef.current]: newW }))
    }
    const onUp = () => {
      setColWidths(prev => { localStorage.setItem('leadsColWidths', JSON.stringify(prev)); return prev })
      resizingColRef.current = null
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
  }

  const leadsFullSynced = useRef(false)
  const localEdits = useRef({})   // lead id → when it was last edited on this screen (see syncLeadsFromServer)
  const [leadsSyncError, setLeadsSyncError] = useState('')
  const syncLeadsFromServer = () => {
    if (leadsSyncing) return
    setLeadsSyncing(true)
    // First sync after opening the panel is a FULL sync (the newest 500 leads): a cursor saved in
    // this browser can be ahead of what the browser actually holds (cleared storage, quota), and an
    // incremental-only sync would then never bring those leads back. Later polls are incremental.
    let since = '', changed = ''
    try { since = leadsFullSynced.current ? (localStorage.getItem('afik_leads_since') || '') : '' } catch {}
    // `changed` = the newest updated_at seen: later polls also bring the leads edited elsewhere (a note, a rename, a
    // follow-up task written on another screen, device or by the server), not only the new ones
    try { changed = since ? (localStorage.getItem('afik_leads_changed') || '') : '' } catch {}
    condFetchJson(`${CONTACTS_API}/api/contacts${since ? `?since=${encodeURIComponent(since)}${changed ? `&changed=${encodeURIComponent(changed)}` : ''}` : ''}`, { Authorization: `Bearer ${adminToken()}` })
      .then(res => {
        if (!res.ok) { setLeadsSyncError(`${res.status === 503 ? 'השרת לא הצליח לקרוא לידים מ-Supabase' : `סנכרון הלידים נכשל (${res.status || 'שגיאת רשת'})`}. הרשימה עלולה להיות חסרה.${res.error ? ` פרטי השגיאה: ${String(res.error).slice(0, 220)}` : ''}`); return Promise.reject() }
        setLeadsSyncError(''); leadsFullSynced.current = true
        return res.changed ? res.data : Promise.reject()
      })
      .then(serverLeads => {
        if (!Array.isArray(serverLeads)) return
        const newest = serverLeads.map(s => s.created_at).filter(Boolean).sort().pop()
        if (newest && newest > since) { try { localStorage.setItem('afik_leads_since', newest) } catch {} }
        const newestChange = serverLeads.map(s => s.updated_at).filter(Boolean).sort((a, b) => Date.parse(a) - Date.parse(b)).pop()
        if (newestChange && (!changed || Date.parse(newestChange) > Date.parse(changed))) { try { localStorage.setItem('afik_leads_changed', newestChange) } catch {} }
        const deletedIds = new Set(
          JSON.parse(localStorage.getItem(LEADS_DELETED) || '[]').map(String)
        )
        setLeads(prev => {
          // A lead that was saved to the backup store ("bk:…") and later moved into Supabase comes back
          // with crm_data.backup_id — drop the local backup copy so the lead is not shown twice.
          const restoredFrom = new Set(serverLeads.map(s => s.crm_data?.backup_id).filter(Boolean).map(String))
          if (restoredFrom.size) prev = prev.filter(l => !restoredFrom.has(String(l.id)))
          // A Meta lead the server copied into the CRM (crm_data.metaLeadId) replaces the old browser-only
          // "meta_<id>" copy made by the Lead Center's "save to CRM" button
          const mirroredMeta = new Set(serverLeads.map(s => s.crm_data?.metaLeadId).filter(Boolean).map(id => 'meta_' + id))
          const before = prev.length
          if (mirroredMeta.size) prev = prev.filter(l => !mirroredMeta.has(String(l.id)))
          let dropped = prev.length !== before
          const localById = new Map(prev.map(l => [String(l.id), l]))
          const fromServer = s => ({
              id:           String(s.id),
              name:         s.name         || '',
              phone:        s.phone        || '',
              email:        s.email        || '',
              msg:          s.message      || s.msg || '',
              propTitle:    s.prop_title   || s.propTitle   || '',
              propLocation: s.prop_location|| s.propLocation|| '',
              source:       s.source       || 'website',
              ts:           new Date(s.created_at || Date.now()).getTime(),
              ...(s.updated_at ? { updatedAt: Date.parse(s.updated_at) } : {}),
              ...(s.crm_data || {}),   // restore leadStatus, enrichment, notes, tags
            })
          // The full sync (on opening the panel) also refreshes the leads this browser already holds: a rename in the
          // Lead Center, the automations' state or a fix made on the server reach the board (it used to add new leads only)
          // Later polls refresh the leads edited since (`changed`) the same way — except one edited here in the last
          // 20 s, whose own save may still be on its way (the server copy could be older than what the screen shows)
          {
            const byId = new Map(serverLeads.map(s => [String(s.id), s]))
            let refreshed = false
            const editedHere = id => Date.now() - (localEdits.current[String(id)] || 0) < 20000
            prev = prev.map(l => { const s = byId.get(String(l.id)); if (!s || (since && editedHere(l.id))) return l; refreshed = true; return { ...l, ...fromServer(s), id: l.id } })
            if (refreshed) dropped = true
          }
          // Pull in leads that exist on server but not locally (and weren't deleted)
          const newOnes = serverLeads.filter(s => !localById.has(String(s.id)) && !deletedIds.has(String(s.id))).map(fromServer)
          if (newOnes.length === 0) { if (restoredFrom.size || dropped) { try { localStorage.setItem(LEADS_STORE, JSON.stringify(prev)) } catch {} } return prev }
          const merged = [...newOnes, ...prev].sort((a, b) => b.ts - a.ts)
          try { localStorage.setItem(LEADS_STORE, JSON.stringify(merged)) } catch {}
          return merged
        })
      })
      .catch(() => {})
      .finally(() => setLeadsSyncing(false))
  }

  // Sync on admin mount, then only when something changed: the database announces every change to a lead (src/lib/syncBus.js —
  // a note, a rename, a task written on another screen, device or by the server) and only the changed leads are fetched.
  // No timer while the bus is up; a slow 3-minute check only while it is down. Also at once when the window comes back.
  const syncLeadsRef = useRef(syncLeadsFromServer)
  syncLeadsRef.current = syncLeadsFromServer
  useEffect(() => {
    syncLeadsRef.current()
    const soon = debounce(() => { if (!document.hidden) syncLeadsRef.current() }, 800)
    let missed = false   // a change announced while the window was hidden is fetched when it comes back
    const off = onSync(m => {
      if (m.t !== 'contacts' && m.t !== '*') return
      if (document.hidden) { missed = true; return }
      soon()
    })
    const iv = setInterval(() => { if (!busUp() && !document.hidden) syncLeadsRef.current() }, 180000)
    let last = Date.now()
    const back = () => { if (!document.hidden && (missed || !busUp()) && Date.now() - last > 5000) { missed = false; last = Date.now(); syncLeadsRef.current() } }
    document.addEventListener('visibilitychange', back); window.addEventListener('focus', back)
    return () => { off(); clearInterval(iv); document.removeEventListener('visibilitychange', back); window.removeEventListener('focus', back) }
  }, [])

  // ── WhatsApp CRM helpers ──────────────────────────────────────────────────
  const intlPhoneFmt = p => {
    const d = (p || '').replace(/\D/g, '')
    if (!d) return ''
    if (d.startsWith('972')) return d
    if (d.startsWith('0'))   return '972' + d.slice(1)
    return d
  }

  const fetchChats = useCallback(async (phone) => {
    if (!phone || !API_BASE) return
    const p = intlPhoneFmt(phone)
    if (!p) return
    try {
      const res = await condFetchJson(`${API_BASE}/api/chats/${p}`, { Authorization: `Bearer ${adminToken()}` })
      if (res.ok && res.changed) setChats(prev => ({ ...prev, [p]: res.data }))
    } catch {}
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const fetchChatStatus = useCallback(async () => {
    if (!API_BASE) return
    try {
      const r = await fetch(`${API_BASE}/api/chats/status`, { headers: { Authorization: `Bearer ${adminToken()}` }, signal: AbortSignal.timeout(8000) })
      if (r.ok) { const d = await r.json(); setChatStatus(d.state || null) }
    } catch {}
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const fetchAllChats = useCallback(async () => {
    if (!API_BASE) return
    try {
      const res = await condFetchJson(`${API_BASE}/api/chats/conversations`, { Authorization: `Bearer ${adminToken()}` }, { signal: AbortSignal.timeout(10000) })
      if (!res.ok || !res.changed) return
      const convs = res.data
      if (!Array.isArray(convs)) return
      setChats(prev => {
        const next = { ...prev }
        for (const conv of convs) {
          const p = (conv.phone || '').replace(/\D/g, '')
          if (!p) continue
          const normalised = p.startsWith('972') ? p : p.startsWith('0') ? '972' + p.slice(1) : p
          if (!next[normalised] || next[normalised].length === 0) {
            next[normalised] = [{ id: 'conv-' + normalised, phone: normalised, message: conv.lastMessage || '', direction: conv.lastDirection || 'in', created_at: conv.lastAt || new Date().toISOString() }]
          }
        }
        return next
      })
    } catch {}
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Count unread WhatsApp messages for the tab badge. Mirrors GreenAPIChat:
  // unread = incoming msgs newer than the last time that chat was opened
  // (tracked in the shared `wa_last_read` localStorage map). Chats never opened
  // are baselined to app load so old history isn't flagged.
  const recomputeChatsUnread = useCallback((chatsObj) => {
    let lastRead = {}
    try { lastRead = JSON.parse(localStorage.getItem('wa_last_read') || '{}') } catch {}
    let n = 0
    for (const p in chatsObj) {
      const base = lastRead[p] ? new Date(lastRead[p]).getTime() : appLoadRef.current
      for (const m of (chatsObj[p] || [])) {
        if (m.direction === 'in' && new Date(m.created_at).getTime() > base) n++
      }
    }
    setChatsUnread(n)
  }, [])

  // Recompute whenever the conversation store changes
  useEffect(() => { chatsRef.current = chats; recomputeChatsUnread(chats) }, [chats, recomputeChatsUnread])

  // Called by GreenAPIChat when a chat is opened/marked read → drop the badge
  const handleChatsRead = useCallback(() => recomputeChatsUnread(chatsRef.current), [recomputeChatsUnread])

  // Clear Meta new-leads badge whenever the Lead Center tab is active
  useEffect(() => { if (tab === 'meta') setMetaNewLeads(0) }, [tab])

  // (a Realtime listener on the legacy `chats` table used to sit here: that table isn't in the Realtime publication, so it
  //  never fired — it only kept a channel open and the database polling its WAL. Messages arrive through src/lib/waLive.js.)

  // ── Incoming WhatsApp messages: one alert system for the whole admin (src/lib/waNotify.js, src/lib/waInbox.js) ──
  // Live (src/lib/waLive.js) a lead's reply reaches the admin in about a second wherever it is open: the sidebar badge counts
  // it and, unless that very chat is on screen, it gets a card (one per chat — "3 new messages" — with "open chat"), a short
  // sound, an OS notification while the window is in the background and the count + a red dot on the browser tab.
  const liveCtx = useRef({ tab, leads, lang })
  liveCtx.current = { tab, leads, lang }
  const [msgAlerts, setMsgAlerts] = useState([])
  const alertTimers = useRef({})
  const seenMsgIds = useRef(new Set())
  const closeAlert = useCallback(phone => {
    clearTimeout(alertTimers.current[phone]); delete alertTimers.current[phone]
    setMsgAlerts(l => l.filter(x => x.phone !== phone))
  }, [])
  const holdAlert = useCallback((phone, ms) => {
    clearTimeout(alertTimers.current[phone])
    if (ms) alertTimers.current[phone] = setTimeout(() => closeAlert(phone), ms)
  }, [closeAlert])
  const openChatFromAlert = useCallback(a => {
    closeAlert(a.phone)
    if (a.phone === 'test') return
    setInitialChatLead({ id: a.leadId || `wa:${a.phone}`, name: a.name, phone: a.phone })
    setTab('chats')
  }, [closeAlert]) // eslint-disable-line react-hooks/exhaustive-deps
  const notifyIncoming = useCallback(({ id, phone, text, senderName, ts }) => {
    if (!phone) return
    const key = String(id || `${phone}:${text}`)
    if (seenMsgIds.current.has(key)) return
    seenMsgIds.current.add(key)
    if (ts && Date.now() - ts > 15 * 60e3) return            // an old message caught up after a reconnect: no alarm
    const prefs = notifyPrefs()
    const { leads: ls, lang: lg } = liveCtx.current
    const k = String(phone).replace(/\D/g, '').slice(-9)
    const lead = (ls || []).find(l => String(l.phone || '').replace(/\D/g, '').slice(-9) === k)
    if (prefs.leadsOnly && !lead) return
    if (isViewing(phone)) { if (prefs.sound) playMessageSound({ soft: true }); return }
    const name = (lead?.name || '').trim() || (senderName || '').trim() || ('0' + k)
    const campaign = lead ? leadCampaign(lead, lg) : ''
    const away = document.hidden || !document.hasFocus()
    if (prefs.sound) playMessageSound()
    if (prefs.toast) {
      setMsgAlerts(l => mergeAlert(l, { id: key, ids: [key], phone: String(phone).replace(/\D/g, ''), leadId: lead ? String(lead.id) : '', name, campaign, text, at: ts || Date.now() }).slice(-4))
      holdAlert(String(phone).replace(/\D/g, ''), away ? 0 : 25000)   // in the background it waits for you
    }
    if (away) {
      bumpTab(`${name}: ${text}`)
      if (prefs.desktop) desktopNotify({ phone, title: campaign ? `${name} · ${campaign}` : name, body: text,
        onClick: () => openChatFromAlert({ phone: String(phone).replace(/\D/g, ''), leadId: lead ? String(lead.id) : '', name }) })
    }
  }, [holdAlert, openChatFromAlert])
  // the bell's "send a test alert" (src/WaNotifySettings.jsx): the same card as a real message, never to a real chat
  useEffect(() => {
    const onTest = e => {
      const { name, text } = e.detail || {}
      setMsgAlerts(l => mergeAlert(l.filter(x => x.phone !== 'test'), { id: 'test-' + Date.now(), ids: ['test-' + Date.now()], phone: 'test', name, campaign: '', text, at: Date.now() }).slice(-4))
      holdAlert('test', 12000)
    }
    window.addEventListener('afik:wa-test-alert', onTest)
    return () => window.removeEventListener('afik:wa-test-alert', onTest)
  }, [holdAlert])
  useEffect(() => onWaLive(items => {
    const inc = items.filter(it => it.type === 'incoming' && it.idMessage && it.phone)
    if (!inc.length) return
    setChats(prev => {
      let next = prev
      for (const it of inc) {
        const p = intlPhoneFmt(it.phone)
        const have = next[p] || []
        if (have.some(m => String(m.id) === it.idMessage)) continue
        const m = { id: it.idMessage, phone: p, direction: 'in', message: it.textMessage || it.caption || '', created_at: new Date((it.timestamp || 0) * 1000).toISOString() }
        next = { ...next, [p]: [...have, m].sort((a, b) => new Date(a.created_at) - new Date(b.created_at)) }
      }
      return next
    })
    for (const it of inc) notifyIncoming({ id: it.idMessage, phone: it.phone, text: alertText(it, liveCtx.current.lang), senderName: it.senderName, ts: (it.timestamp || 0) * 1000 })
  }), []) // eslint-disable-line react-hooks/exhaustive-deps

  const sendChatMsg = async (lead) => {
    const msg = chatInput.trim()
    if (!msg || chatSending) return
    if (!API_BASE) { alert('שגיאה: VITE_API_URL לא מוגדר ב-Vercel'); return }
    const p = intlPhoneFmt(lead.phone)
    if (!p) { alert('מספר טלפון לא תקין'); return }
    setChatSending(true)
    try {
      const r = await fetch(`${API_BASE}/api/chats/send`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` },
        body:    JSON.stringify({ phone: p, message: msg }),
        signal: AbortSignal.timeout(15000),
      })
      const text = await r.text()
      let data
      try { data = JSON.parse(text) } catch { data = { error: `שגיאת שרת: ${text.slice(0, 120)}` } }
      if (r.ok) { setChatInput(''); fetchChats(lead.phone) }
      else       alert('שגיאה בשליחה: ' + (data.error || 'שגיאה לא ידועה'))
    } catch (e) {
      if (e.name === 'TimeoutError') alert('timeout — הבקשה לקחה יותר מדי זמן')
      else alert('שגיאה בשליחה: ' + e.message)
    } finally {
      setChatSending(false)
    }
  }

  const LEAD_STATUS = {
    new:         { label: 'ליד חדש',   en: 'New Lead',    color: C.purple },
    contacted:   { label: 'נוצר קשר', en: 'Contacted',   color: '#579BFC' },
    discovery:   { label: 'גילוי',     en: 'Discovery',   color: '#7A5FAE' },
    meeting:     { label: 'נקבעה פגישה', en: 'Meeting set', color: '#4B57AE' },
    negotiating: { label: 'במו"מ',     en: 'Negotiating', color: '#FDBC64' },
    won:         { label: '✓ סגירה',   en: 'Won',         color: '#2F8A5F' },
    lost:        { label: 'ללא מענה',  en: 'Lost',        color: '#8E8A80' },
  }

  const updateLeadStatus = (lead, status) => {
    const from = lead.leadStatus || 'new'
    // Every stage change is kept on the lead (crm_data.stageLog) — the lead card's history shows it
    const prevLog = Array.isArray(lead.stageLog) ? lead.stageLog : []
    const stageLog = from === status ? prevLog : [...prevLog, { from, to: status, at: Date.now() }].slice(-50)
    // "Nurture": a lead to come back to in a few months — without a future follow-up it gets one in 3 months (10:00)
    const extra = {}
    if (status === 'nurture' && !(Date.parse(lead.followUp || '') > Date.now())) {
      const d = new Date(); d.setMonth(d.getMonth() + 3); d.setHours(10, 0, 0, 0)
      extra.followUp = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
    }
    // The server runs the stage automations on this PATCH: it either sent a message already, or
    // has one ready for approval → offer it right here instead of making the team look for it.
    // "לא רלוונטי" closes the lead's open follow-ups and tasks, a closed deal its follow-ups — no reminder for them any more
    const closed = from === status ? null : closeForStage(lead, status)
    const p0 = updateLead(lead.id, { leadStatus: status, stageLog, ...extra, ...(closed || {}) })
    if (p0 && typeof p0.then === 'function') p0.then(d => {
      const a = d?.automation
      if (a?.sent) return   // a message we sent raises no alert
      if (a?.suggest) setStagePrompt({ lead, stage: status, ...a })
      else if (a && a.ok === false && a.error) addToast('⚠ הודעת השלב לא נשלחה', a.error, 'automations', '⚠')
    })
    const p = intlPhoneFmt(lead.phone)
    if (p && API_BASE) {
      fetch(`${API_BASE}/api/chats/status`, {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` },
        body:    JSON.stringify({ phone: p, status }),
      }).catch(() => {})
    }
  }

  const handleColDrop = (overId) => {
    if (!dragColId || dragColId === overId) return
    setColOrder(prev => {
      const next = [...prev]
      const fromIdx = next.indexOf(dragColId)
      const toIdx = next.indexOf(overId)
      if (fromIdx < 0 || toIdx < 0) return prev
      next.splice(fromIdx, 1)
      next.splice(toIdx, 0, dragColId)
      localStorage.setItem('leadsColOrder', JSON.stringify(next))
      return next
    })
    setDragColId(null); setDragOverColId(null)
  }

  // Poll chats when a lead is selected
  useEffect(() => {
    if (chatPollRef.current) { clearInterval(chatPollRef.current); chatPollRef.current = null }
    const phone = selectedLead?.phone
    if (!phone) return
    fetchChats(phone)
    // Skip polling while the tab is in the background — admins keep the dashboard
    // open for hours, and a hidden tab hammering the API is pure wasted egress.
    chatPollRef.current = setInterval(() => { if (!document.hidden) fetchChats(phone) }, 30000)   // Realtime delivers new messages; this is a safety net
    return () => { if (chatPollRef.current) clearInterval(chatPollRef.current) }
  }, [selectedLead?.id, fetchChats])




  // (the Render polls of the old chat screen — conversations / status / one chat every 30 s — are gone, 2026-11-03: that screen is
  // `false && …`, and each visit to the chats tab woke the sleeping Render server for nothing. GreenAPIChat talks to Green through Vercel.)

    // Auto-scroll chat to bottom when new messages arrive
  useEffect(() => {
    if (chatScrollRef.current) chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight
  }, [chats])

  const copyDashLink = () => {
    const url = `${window.location.origin}/dashboard`
    navigator.clipboard?.writeText(url).then(() => {
      setShareCopied(true)
      setTimeout(() => setShareCopied(false), 2400)
    }).catch(() => {
      try { const el = document.createElement('textarea'); el.value = url; document.body.appendChild(el); el.select(); document.execCommand('copy'); document.body.removeChild(el); setShareCopied(true); setTimeout(() => setShareCopied(false), 2400) } catch {}
    })
  }

  const CLAUDE_KEY = import.meta.env.VITE_ANTHROPIC_API_KEY

  const rewriteWithAI = async () => {
    setAiLoading(true); setAiError('')
    try {
      const catLabel = CATEGORIES.find(c => c.id === form.category)?.label || form.category
      const prompt = `אתה מומחה שיווק נדל"ן. כתוב תיאור שיווקי מקצועי ומשכנע לנכס הבא בעברית. \\nפרטים: סוג: ${catLabel} | שם: ${form.title || 'לא צוין'} | מיקום: ${[form.location,form.neighborhood].filter(Boolean).join(', ')||'לא צוין'} | מחיר: ${form.price ? '₪'+Number(form.price).toLocaleString('he-IL') : 'לא צוין'} | חדרים: ${form.rooms||'לא צוין'} | שטח: ${form.size ? form.size+' מ"ר' : form.dunams ? form.dunams+' דונם' : 'לא צוין'} | תיאור נוכחי: ${form.description || '(אין)'}\\nדרישות: 3-4 משפטים, שפה שיווקית מקצועית, הדגש יתרונות ייחודיים, אל תשתמש בביטויים כלליים. החזר רק את התיאור ללא הסברים.`
      const res = await fetch(`${API_BASE}/api/ai/messages`, {
        method: 'POST',
        headers: {
          'Content-Type':      'application/json',
          'Authorization':     `Bearer ${adminToken()}`,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-haiku-4-5-20251001',
          max_tokens: 600,
          messages: [{ role: 'user', content: prompt }],
        }),
      })
      if (!res.ok) { const err = await res.text(); throw new Error(err) }
      const data = await res.json()
      const text = data.content?.[0]?.text?.trim()
      if (text) setForm(f => ({ ...f, description: text }))
      else throw new Error('תגובה ריקה מה-AI')
    } catch (e) {
      setAiError('שגיאה: ' + (e.message || 'לא ניתן לתקשר עם ה-AI'))
    } finally {
      setAiLoading(false)
    }
  }

  const saveWA = () => {
    const base = API_BASE || ''
    fetch(`${base}/api/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` },
      body: JSON.stringify({ waSettings: waSt }),
    }).then(() => { setCloudSettings({ ..._cloudSettings, waSettings: waSt }) }).catch(() => {})
    setWaSaved(true); setTimeout(() => setWaSaved(false), 2500)
  }
  const testWA = async () => {
    setWaTesting(true); setWaTestResult('')
    // Server-side send — the Green API token lives in Vercel env (WA_GREENAPI_TOKEN)
    try {
      const r = await fetch(`/api/contacts?action=test-wa`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` },
        body: JSON.stringify({ phone: '0559811814' }),
        signal: AbortSignal.timeout(20000),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok || !j.ok) console.error('[test-wa]', j.error)
      setWaTestResult(r.ok && j.ok ? 'ok' : 'err')
    } catch (e) {
      console.error('[test-wa] fetch failed:', e.message)
      setWaTestResult('err')
    }
    setWaTesting(false); setTimeout(() => setWaTestResult(''), 4000)
  }

  const testEmail = async () => {
    setEmailTesting(true); setEmailTestResult('')
    try {
      const r = await fetch(`/api/contacts?action=test-email`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken()}` },
        signal: AbortSignal.timeout(20000),
      })
      const j = await r.json()
      setEmailTestResult(j.ok ? 'ok' : 'err')
      if (!j.ok) console.error('[test-email]', j.error)
    } catch (e) { setEmailTestResult('err'); console.error('[test-email]', e.message) }
    finally { setEmailTesting(false); setTimeout(() => setEmailTestResult(''), 5000) }
  }

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.type==='checkbox' ? e.target.checked : e.target.value }))
  const setImg = imgs => setForm(f => ({ ...f, images:imgs }))

  useEffect(() => {
    try { localStorage.setItem(ADMIN_DRAFT_KEY, JSON.stringify(form)) } catch {}
  }, [form])

  const inp = { width:'100%', padding:'9px 12px', background: C.card, border:`1px solid ${C.purple}44`, borderRadius:6, color:C.cream, fontSize:13, fontFamily:'inherit', outline:'none', direction:'rtl', marginBottom:10, boxSizing:'border-box', colorScheme: 'dark' }
  const chk = (k, label) => (
    <label style={{ display:'flex', alignItems:'center', gap:6, cursor:'pointer', fontSize:12, color:`${C.cream}CC` }}>
      <input type="checkbox" checked={!!form[k]} onChange={set(k)} style={{ accentColor:C.purple }}/>
      {label}
    </label>
  )

  const catObj = CATEGORIES.find(c => c.id === form.category) || CATEGORIES[1]

  const changeCategory = cat => {
    const newType = CATEGORIES.find(c => c.id === cat)?.types[0] || ''
    setForm(f => ({ ...EMPTY_PROP, ...f, category:cat, type:newType, images:f.images }))
  }

  // ── Individual property save — PUT /api/properties/:id ────────────────────
  // Safe: only touches the ONE property being saved. Other properties untouched.
  // Retries up to 3 extra times (1 s → 2 s → 4 s) to survive Render cold-starts.
  // Every save is also written to the properties table through Vercel (mirrorProperty): that is the copy the
  // site reads, and while Render is down it is the save itself (Render picks it up when it is back).
  // a lowered price remembers what it was ("ירד ב־…" on the site, lib/price-history.js; the table does the same for every other way of saving)
  const withDrop = prop => {
    const p = withPriceHistory(properties.find(x => String(x.id) === String(prop.id)), prop)
    if (p.priceWas !== prop.priceWas) setProperties(prev => prev.map(x => (String(x.id) === String(p.id) ? { ...x, priceWas: p.priceWas, priceDropAt: p.priceDropAt } : x)))
    return p
  }
  const saveProp = async (rawProp) => {
    setPropSyncing(true)
    setPropSyncError('')
    const prop = await externalizeInlinePhotos(withDrop(rawProp), adminToken())   // never store a photo inline (src/inlinePhotos.js)
    const base = API_BASE || ''
    const mirrored = mirrorProperty(prop, adminToken())
    let lastErr = null, renderOk = false, memoryOnly = false
    for (let attempt = 0; attempt < 4 && !renderOk; attempt++) {
      if (attempt > 0) await new Promise(r => setTimeout(r, 1000 * Math.pow(2, attempt - 1)))
      try {
        const r = await fetch(`${base}/api/properties/${prop.id}`, {
          method:  'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` },
          body:    JSON.stringify(prop),
          signal:  AbortSignal.timeout(15000),
        })
        if (!r.ok) throw new Error(await r.text().catch(() => String(r.status)))
        const body = await r.json().catch(() => ({}))
        renderOk = true
        memoryOnly = body.storage === 'memory'
      } catch (e) {
        lastErr = e
        if (/Service Suspended|suspend/i.test(String(e?.message))) break   // Render is off — no point retrying
      }
    }
    const m = await mirrored
    const saved = renderOk || !!(m && m.ok)
    if (saved) {
      setPropSyncedAt(new Date())
      if (!renderOk) setPropSyncError('נשמר באתר (Supabase). שרת Render לא זמין כרגע — יתעדכן מהמסד כשיחזור')
      else if (memoryOnly && !(m && m.ok)) setPropSyncError('⚠ נשמר ב-RAM בלבד — Supabase לא זמין! הנתונים יאבדו אם השרת יתחיל מחדש')
      else setPropSyncError('')
      if (!renderOk) setTimeout(() => setPropSyncError(''), 12000)
      notifyPropertiesChanged(adminToken())   // snapshot + instant landing pages follow
      setPropSyncing(false)
      return
    }
    setPropSyncError('שגיאת סנכרון: ' + (lastErr?.message || (m && m.errors && m.errors[0]) || 'בעיית תקשורת') + ' — נסה שוב')
    setTimeout(() => setPropSyncError(''), 12000)
    setPropSyncing(false)
  }

  // Render's own database may still hold photos inline (base64): once per session, re-save those properties —
  // savePropSilent uploads the photos first (src/inlinePhotos.js), so Render stores plain URLs from then on.
  // While Render is down the saves simply fail and are retried next session.
  useEffect(() => {
    if (!properties?.length) return
    try { if (sessionStorage.getItem('afik_inline_resave') === '1') return } catch {}
    const dirty = properties.filter(p => (p.images || []).some(u => String(u).startsWith('data:')) || String(p.logo || '').startsWith('data:'))
    if (!dirty.length) return
    try { sessionStorage.setItem('afik_inline_resave', '1') } catch {}
    ;(async () => {
      for (const p of dirty) {
        const clean = await externalizeInlinePhotos(p, adminToken())
        if (clean === p) continue
        setProperties(prev => prev.map(x => (String(x.id) === String(p.id) ? { ...x, images: clean.images, logo: clean.logo } : x)))
        await savePropSilent(clean)
      }
    })()
  }, [properties?.length])   // eslint-disable-line react-hooks/exhaustive-deps

  // Silent background save for reorder and auto-save (no spinner, 3 retries)
  const savePropSilent = async (rawProp) => {
    const base = API_BASE || ''
    const prop = await externalizeInlinePhotos(withDrop(rawProp), adminToken())
    const mirrored = mirrorProperty(prop, adminToken())   // the durable copy (properties table) — the site reads this one
    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt > 0) await new Promise(r => setTimeout(r, 1000 * Math.pow(2, attempt - 1)))
      try {
        const r = await fetch(`${base}/api/properties/${prop.id}`, {
          method:  'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` },
          body:    JSON.stringify(prop),
          signal:  AbortSignal.timeout(15000),
        })
        if (r.ok) { setPropSyncedAt(new Date()); notifyPropertiesChanged(adminToken()); return }
      } catch {}
    }
    const m = await mirrored
    if (m && m.ok) { setPropSyncedAt(new Date()); notifyPropertiesChanged(adminToken()) }
  }

  // Image library: one photo of a property replaced by a new upload (same place in the gallery), then saved
  const replacePropertyPhoto = async (propId, oldUrl, newUrl) => {
    const p = properties.find(x => String(x.id) === String(propId))
    if (!p) return
    const next = { ...p, images: (p.images || []).map(u => (u === oldUrl ? newUrl : u)), ...(p.logo === oldUrl ? { logo: newUrl } : {}), updatedAt: new Date().toISOString() }
    setProperties(list => list.map(x => (String(x.id) === String(propId) ? next : x)))
    await savePropSilent(next)
  }

  // ── Individual property delete — DELETE /api/properties/:id ───────────────
  const deleteProp = async (id) => {
    const base = API_BASE || ''
    const copy = properties.find(x => String(x.id) === String(id)) || null
    const mirrored = mirrorDelete(id, adminToken(), copy)   // the properties table (what the site shows) — Render or not; the copy goes to the trash
    try {
      await fetch(`${base}/api/properties/${id}`, {
        method:  'DELETE',
        headers: { Authorization: `Bearer ${adminToken()}` },
        signal:  AbortSignal.timeout(10000),
      })
    } catch {}
    await mirrored
    notifyPropertiesChanged(adminToken())
  }

  // ── Bulk sync — used for reorder and manual "sync all" button ─────────────
  const syncProps = async (nextProps) => {
    setPropSyncing(true)
    setPropSyncError('')
    const base = API_BASE || ''
    const clean = await Promise.all(nextProps.map(p => externalizeInlinePhotos(p, adminToken())))
    const mirrored = mirrorProperties(clean, adminToken())   // the properties table (what the site shows) — Render or not
    try {
      const r = await fetch(`${base}/api/properties/bulk`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` },
        body:    JSON.stringify(clean),
        signal:  AbortSignal.timeout(20000),
      })
      if (!r.ok) throw new Error(await r.text().catch(() => String(r.status)))
      const body = await r.json().catch(() => ({}))
      const m = await mirrored
      if (body.storage === 'memory' && !(m && m.ok)) {
        setPropSyncError('⚠ נשמר ב-RAM בלבד — Supabase לא זמין! הנתונים יאבדו אם השרת יתחיל מחדש')
      } else {
        setPropSyncedAt(new Date())
        notifyPropertiesChanged(adminToken())
      }
    } catch (e) {
      const m = await mirrored
      if (m && m.ok) { setPropSyncedAt(new Date()); notifyPropertiesChanged(adminToken()); setPropSyncError('נשמר באתר (Supabase). שרת Render לא זמין כרגע — יתעדכן מהמסד כשיחזור') }
      else setPropSyncError('שגיאת סנכרון: ' + (e.message || 'בעיית תקשורת'))
      setTimeout(() => setPropSyncError(''), 8000)
    } finally {
      setPropSyncing(false)
    }
  }

  // ── Export all properties as JSON backup ───────────────────────────────────
  const exportProps = async () => {
    const base = API_BASE || ''
    try {
      const r = await fetch(`${base}/api/properties/export`, {
        headers: { Authorization: `Bearer ${adminToken()}` },
        signal: AbortSignal.timeout(15000),
      })
      if (!r.ok) throw new Error(r.status)
      const blob = await r.blob()
      const url  = URL.createObjectURL(blob)
      const a    = document.createElement('a')
      a.href     = url
      a.download = `properties-backup-${new Date().toISOString().slice(0,10)}.json`
      a.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      // Fallback: build JSON from local state
      const json = JSON.stringify({ exportedAt: new Date().toISOString(), count: properties.length, properties }, null, 2)
      const blob = new Blob([json], { type: 'application/json' })
      const url  = URL.createObjectURL(blob)
      const a    = document.createElement('a')
      a.href     = url
      a.download = `properties-backup-${new Date().toISOString().slice(0,10)}.json`
      a.click()
      URL.revokeObjectURL(url)
    }
  }

  const save = async (publish) => {
    if (!form.title.trim() || !form.location.trim()) { setErr('שם הנכס ועיר הם שדות חובה'); return }
    setErr('')
    const prop = { ...form, published: publish, updatedAt: Date.now() }
    if (editId !== null) {
      const saved = { ...prop, id: editId }
      setProperties(prev => prev.map(x => x.id===editId ? saved : x))
      setEditId(null)
      await saveProp(saved)
    } else {
      const newProp = { ...prop, id: Date.now() }
      setProperties(prev => [...prev, newProp])
      await saveProp(newProp)
    }
    localStorage.removeItem(ADMIN_DRAFT_KEY)
    setForm(EMPTY_PROP)
    setQuickOpen(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }
  const publish = id => {
    const updated = { ...properties.find(x => x.id===id), published:true, updatedAt: Date.now() }
    setProperties(prev => prev.map(x => x.id===id ? updated : x))
    saveProp(updated)
  }
  const unpublish = id => {
    const updated = { ...properties.find(x => x.id===id), published:false, updatedAt: Date.now() }
    setProperties(prev => prev.map(x => x.id===id ? updated : x))
    saveProp(updated)
  }
  const setStatus = (id, status) => {
    const updated = { ...properties.find(x => x.id===id), status }
    setProperties(prev => prev.map(x => x.id===id ? updated : x))
    saveProp(updated)
  }
  const startEdit = p => { setForm({...EMPTY_PROP, ...p}); setEditId(p.id); setTab('props') }
  // a click on a property = edit that same record in the wizard (the full-screen dashboard keeps running — onClose there = log out)
  const editProp = p => { if (onEditInWizard) { if (!standalone) onClose?.(); onEditInWizard(p) } else startEdit(p) }
  const [propView, setPropView] = useState(() => { try { return sessionStorage.getItem('afik_props_mode') || 'gallery' } catch { return 'gallery' } })
  const [quickOpen, setQuickOpen] = useState(false)
  // deleted properties go to the trash (lib/property-trash.js) — "בטל" right after, or "נכסים שנמחקו" for 180 days
  const [mktId, setMktId] = useState(null)   // the Marketing & Distribution Center (src/MarketingCenter.jsx) for one property
  const [trashOpen, setTrashOpen] = useState(false)
  const [undoDelProps, setUndoDelProps] = useState(null)   // { ids, at }
  const undoDelTimer = useRef(null)
  const offerUndoDel = ids => { setUndoDelProps({ ids: ids.map(String), at: Date.now() }); clearTimeout(undoDelTimer.current); undoDelTimer.current = setTimeout(() => setUndoDelProps(null), 15000) }
  const onPropRestored = p => {
    if (!p || p.id == null) return
    const { restoredAt, ...clean } = p
    setProperties(prev => prev.some(x => String(x.id) === String(clean.id)) ? prev : [...prev, clean])
    savePropSilent(clean)   // Render follows too (the table already has it)
  }
  const undoPropDelete = async () => {
    const ids = undoDelProps?.ids || []
    setUndoDelProps(null)
    const { restoreProperty } = await import('./PropertyTrash.jsx')
    let back = 0
    for (const id of ids) { try { onPropRestored(await restoreProperty(id)); back++ } catch {} }
    flashNote(back ? `✓ ${back} נכסים הוחזרו` : 'השחזור נכשל — נסו מ"נכסים שנמחקו"')
  }
  const del = id => {
    if (!window.confirm('למחוק נכס זה? אפשר יהיה לשחזר אותו מ"נכסים שנמחקו".')) return
    setProperties(prev => prev.filter(x => x.id !== id))
    deleteProp(id)
    offerUndoDel([id])
  }

  const dup = id => {
    const src = properties.find(x => String(x.id) === String(id))
    if (!src) return
    const copy = { ...src, id: Date.now(), title: src.title + ' (עותק)', published: false, createdAt: new Date().toISOString() }
    setProperties(prev => [...prev, copy])
    saveProp(copy)
  }

  // ── Ordering (the site sorts by sortOrder; see sortByOrder in App.jsx) ─────
  // Re-number the whole ordered list and save only the rows whose position changed.
  const [orderNote, setOrderNote] = useState('')
  const orderNoteTimer = useRef(null)
  const flashNote = msg => { setOrderNote(msg); clearTimeout(orderNoteTimer.current); orderNoteTimer.current = setTimeout(() => setOrderNote(''), 2500) }
  const commitOrder = (nextOrdered, label = 'הסדר נשמר') => {
    const withOrder = nextOrdered.map((p, i) => ({ ...p, sortOrder: i }))
    const before = new Map(properties.map(p => [String(p.id), p.sortOrder]))
    const changed = withOrder.filter(p => before.get(String(p.id)) !== p.sortOrder)
    setProperties(withOrder)
    changed.forEach(p => savePropSilent({ ...p, updatedAt: Date.now() }))
    flashNote(`✓ ${label} (${changed.length} נכסים עודכנו)`)
  }
  const orderedProps = sortByOrder(properties)
  // Drop `fromId` before/after `toId`
  const moveProp = (fromId, toId, place = 'before') => {
    const next = [...orderedProps]
    const fi = next.findIndex(x => String(x.id) === String(fromId))
    if (fi < 0) return
    const [moved] = next.splice(fi, 1)
    let ti = next.findIndex(x => String(x.id) === String(toId))
    if (ti < 0) return
    if (place === 'after') ti += 1
    next.splice(ti, 0, moved)
    commitOrder(next)
  }
  // ▲ / ▼ within the same visibility group (published or hidden), so the site position moves by exactly one
  const stepProp = (id, dir) => {
    const me = orderedProps.find(x => String(x.id) === String(id)); if (!me) return
    const group = orderedProps.filter(x => (x.published !== false) === (me.published !== false))
    const gi = group.findIndex(x => String(x.id) === String(id))
    const neighbour = group[gi + dir]; if (!neighbour) return
    moveProp(id, neighbour.id, dir < 0 ? 'before' : 'after')
  }
  const topProp = id => {
    const next = [...orderedProps]
    const fi = next.findIndex(x => String(x.id) === String(id)); if (fi <= 0) return
    const [moved] = next.splice(fi, 1); next.unshift(moved)
    commitOrder(next, 'הנכס הועבר לראש')
  }
  // Bulk actions from the multi-select bar
  const bulkPatch = (ids, patch) => {
    const set = new Set(ids.map(String))
    const stamp = Date.now()
    const updated = properties.filter(p => set.has(String(p.id))).map(p => ({ ...p, ...patch, updatedAt: stamp }))
    setProperties(prev => prev.map(p => set.has(String(p.id)) ? { ...p, ...patch, updatedAt: stamp } : p))
    updated.forEach(p => savePropSilent(p))
    flashNote(`✓ ${updated.length} נכסים עודכנו`)
  }
  const bulkDelete = ids => {
    if (!ids.length || !window.confirm(`למחוק ${ids.length} נכסים? אפשר יהיה לשחזר אותם מ"נכסים שנמחקו".`)) return
    const set = new Set(ids.map(String))
    setProperties(prev => prev.filter(p => !set.has(String(p.id))))
    ids.forEach(id => deleteProp(id))
    offerUndoDel(ids)
  }
  const refreshOneFromServer = async p => {
    try {
      const all = await fetchAdminProperties()
      const fresh = Array.isArray(all) ? all.find(x => String(x.id)===String(p.id)) : null
      if (!fresh) { alert('הנכס לא נמצא בשרת — השרת אולי הופעל מחדש.\nהנתונים המקומיים שמורים.'); return }
      const localProp = properties.find(x => String(x.id)===String(p.id))
      const localNewer = (localProp?.updatedAt || 0) > (fresh.updatedAt || 0)
      const msg = localNewer
        ? `⚠️ אזהרה: הנתונים בשרת ישנים יותר מהנתונים המקומיים!\n\nאם תאשר — הנתונים המקומיים העדכניים שלך יוחלפו בנתוני השרת הישנים.\n\nהאם להמשיך בכל זאת?`
        : `רענן את "${p.title}" מהשרת?\n\nהנתונים המקומיים יוחלפו בנתוני השרת.`
      if (!window.confirm(msg)) return
      setProperties(prev => prev.map(x => String(x.id)===String(p.id) ? { ...x, ...fresh } : x))
      flashNote('✓ הנכס רוענן מהשרת')
    } catch(e) { alert('שגיאת רענון: ' + e.message) }
  }

  const tabBtn = (id, label, badge) => {
    const isAlert = id === 'meta'
    return (
      <button onClick={() => setTab(id)} style={{ padding:'10px 20px', border:'none', background:tab===id?`${C.purple}30`:'transparent', color:tab===id?C.purple:`${C.cream}65`, fontFamily:'inherit', cursor:'pointer', fontWeight:700, fontSize:14, borderRadius:9, transition:'var(--tr-fast, all .15s)', display:'flex', alignItems:'center', gap:7, boxShadow: tab===id ? `0 2px 10px ${C.purple}22` : 'none' }}>
        {label}
        {!!badge && <span style={{ background: isAlert ? '#B4453F' : C.green, color: isAlert ? '#fff' : '#0C0D14', borderRadius:20, padding:'2px 8px', fontSize:11, fontWeight:900, lineHeight:1.6 }}>{badge}</span>}
      </button>
    )
  }

  // A lead the server just made or updated (the chats tab's "הוספה כליד" / "לחזור אליהם" → social-wa-lead): into the list at
  // once, in the same shape the sync gives (the change bus brings the same row a moment later)
  const addServerLead = s => {
    if (!s?.id) return
    const lead = { id: String(s.id), name: s.name || '', phone: s.phone || '', email: s.email || '', msg: s.message || '', propTitle: s.prop_title || '',
      propLocation: s.prop_location || '', source: s.source || 'whatsapp', ts: new Date(s.created_at || Date.now()).getTime(), ...(s.crm_data || {}) }
    setLeads(prev => {
      const has = prev.some(l => String(l.id) === lead.id)
      const next = has ? prev.map(l => (String(l.id) === lead.id ? { ...l, ...lead, id: l.id } : l)) : [lead, ...prev]
      try { localStorage.setItem(LEADS_STORE, JSON.stringify(next)) } catch {}
      return next
    })
  }

  // A Meta lead's CRM copy (the server makes one for every Meta lead; this makes sure it exists now)
  const ensureCrmCopy = async (metaLead, crmLead) => {
    if (crmLead) return crmLead
    const r = await fetch('/api/meta/lead-to-crm', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` }, body: JSON.stringify({ id: metaLead.id }) })
    const d = await r.json().catch(() => ({}))
    if (!r.ok || !d.id) throw new Error(d.error || d.skipped || `HTTP ${r.status}`)
    const target = { id: String(d.id), name: metaLead.name, phone: metaLead.phone, leadStatus: 'new', stageLog: [], metaLeadId: String(metaLead.id), crm_data: { metaLeadId: String(metaLead.id) } }
    setLeads(prev => (prev.some(l => String(l.id) === String(d.id)) ? prev : [target, ...prev]))
    return target
  }

  const updateLead = (id, patch) => {
    localEdits.current[String(id)] = Date.now()
    // a rename of a Meta lead's CRM copy shows in the Lead Center at once (the server renames its row too)
    if (typeof patch?.name === 'string' && patch.name.trim()) {
      const cur = leads.find(l => l.id === id)
      const metaLeadId = cur && (cur.metaLeadId || cur.crm_data?.metaLeadId)
      if (metaLeadId) window.dispatchEvent(new CustomEvent('afik:lead-renamed', { detail: { metaLeadId: String(metaLeadId), name: patch.name.replace(/\s+/g, ' ').trim() } }))
    }
    setLeads(prev => {
      const next = prev.map(l => l.id === id ? { ...l, ...patch } : l)
      try { localStorage.setItem(LEADS_STORE, JSON.stringify(next)) } catch {}
      return next
    })
    return fetch(`${CONTACTS_API}/api/contacts?id=${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` },
      body: JSON.stringify(patch),
    }).then(r => r.json()).catch(() => null)
  }
  msgLangRef.current = { leads, updateLead }

  // Smart lead analysis: the server gathers the whole dossier (message, form answers, WhatsApp history,
  // automations, repeat inquiries, the listing) → transparent rule score + Claude briefing (lib/lead-analyze.js).
  // Without ANTHROPIC_API_KEY on Vercel the server returns the prepared dossier and the briefing runs
  // through the existing Render AI proxy instead.
  const enrichLead = async (lead) => {
    if (lead.enrichment?.status === 'enriching') return
    const prevEnrichment = lead.enrichment || null
    const setStage = stage => setLeads(prev => prev.map(l => l.id === lead.id ? { ...l, enrichment: { ...(l.enrichment || {}), status: 'enriching', stage } } : l))
    setStage('research')
    const { enrichment: _e, ...clean } = lead
    try {
      // Step 1 — who is this person: phone + name + public profiles (lib/lead-research.js, web search). Its own time
      // budget; a failure here never blocks the briefing, it is just reported inside it.
      let research = null
      try {
        const rr = await fetch('/api/meta/lead-research', {
          method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` },
          body: JSON.stringify({ lead: clean }), signal: AbortSignal.timeout(65000),
        })
        research = await rr.json().catch(() => null)
        if (!rr.ok) research = { error: research?.error || `HTTP ${rr.status}` }
      } catch (e) { research = { error: e.name === 'TimeoutError' ? 'research timed out' : e.message } }
      // Step 2 — the briefing, with the research in the dossier
      setStage('brief')
      const r = await fetch('/api/meta/lead-analyze', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` },
        body: JSON.stringify({ lead: clean, research }), signal: AbortSignal.timeout(70000),
      })
      let a = await r.json().catch(() => ({}))
      if (!r.ok || a.error) throw new Error(a.error || `HTTP ${r.status}`)
      if (a.proxy && API_BASE) {
        const ask = async (model, structured) => {
          const res = await fetch(`${API_BASE}/api/ai/messages`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}`, 'anthropic-version': '2023-06-01' },
            body: JSON.stringify({
              model, max_tokens: 8000, system: a.proxy.system,
              messages: [{ role: 'user', content: structured ? a.proxy.user : `${a.proxy.user}\n\nReturn ONLY one JSON object (no markdown) with exactly these keys: ${Object.keys(a.proxy.schema.properties).join(', ')}.` }],
              ...(structured ? { output_config: { format: { type: 'json_schema', schema: a.proxy.schema } } } : {}),
            }),
            signal: AbortSignal.timeout(60000),
          })
          if (!res.ok) throw new Error(`AI proxy ${res.status}`)
          const d = await res.json()
          if (d.stop_reason === 'refusal') throw new Error('refusal')
          const raw = (d.content || []).filter(b => b.type === 'text').map(b => b.text).join('').trim()
          return JSON.parse(raw.startsWith('{') ? raw : raw.match(/\{[\s\S]*\}/)?.[0] || '{}')
        }
        let brief = null
        // The proxy has always run the previous model; keep it as the second attempt so analysis never regresses
        try { brief = await ask('claude-opus-5', true) } catch { try { brief = await ask('claude-haiku-4-5-20251001', false) } catch {} }
        if (brief && brief.summary) a = mergeBrief(a.rules, brief, { context: a.context, model: 'proxy' })
      }
      const { rules: _r, proxy: _p, ...enrichment } = a
      updateLead(lead.id, { enrichment })
    } catch (e) {
      updateLead(lead.id, { enrichment: { ...(prevEnrichment || {}), status: prevEnrichment?.version === 2 ? 'done' : 'error', error: e.message } })
    }
  }

  // Analyze every lead that has no up-to-date analysis — two at a time, so the AI isn't flooded
  // Each analysis = a web-search research + a Claude briefing (≈ $0.10–0.30). "העשרה" used to start it for EVERY lead without an
  // analysis at once (hundreds); now it asks first and does the newest 10 at most per click.
  const enrichAllLeads = async () => {
    const all = leads.filter(l => l.enrichment?.version !== 2 && l.enrichment?.status !== 'enriching')
      .sort((a, b) => (Date.parse(b.created_at || b.createdAt || 0) || 0) - (Date.parse(a.created_at || a.createdAt || 0) || 0))
    if (!all.length) return
    const n = Math.min(10, all.length)
    if (!window.confirm(`ניתוח חכם ל-${n} הלידים החדשים ביותר שעוד לא נותחו${all.length > n ? ` (מתוך ${all.length})` : ''}?\nכל ניתוח עולה בערך 0.10–0.30$ בקרדיטים של Claude.`)) return
    const queue = all.slice(0, n)
    const worker = async () => { while (queue.length) await enrichLead(queue.shift()) }
    await Promise.all([worker(), worker()])
  }

  const deleteLead = id => {
    const lead = leads.find(l => l.id === id)
    const next = leads.filter(l => l.id !== id)
    setLeads(next)
    if (selectedLead?.id === id) setSelectedLead(null)
    try { localStorage.setItem(LEADS_STORE, JSON.stringify(next)) } catch {}
    // Track deleted ID to block re-sync from server
    try {
      const deleted = new Set(JSON.parse(localStorage.getItem(LEADS_DELETED) || '[]'))
      deleted.add(String(id))
      localStorage.setItem(LEADS_DELETED, JSON.stringify([...deleted]))
    } catch {}
    // Save full lead to trash for restore
    if (lead) {
      try {
        const trash = JSON.parse(localStorage.getItem(LEADS_TRASH) || '[]')
        trash.unshift({ ...lead, deletedAt: Date.now() })
        localStorage.setItem(LEADS_TRASH, JSON.stringify(trash.slice(0, 200)))
        setTrashedLeads(trash.slice(0, 200))
      } catch {}
    }
    deleteReqs.current[String(id)] = fetch(`${CONTACTS_API}/api/contacts?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken()}` },
    }).catch(() => {})
    // "בטל": every lead deleted while the bar is up joins the same batch (a bulk delete = one undo)
    if (lead) {
      setUndoDel(u => ({ ids: [...(u && !u.done ? u.ids : []), String(id)], names: [...(u && !u.done ? u.names : []), lead.name || lead.phone || ''], done: 0, at: Date.now() }))
      clearTimeout(undoTimer.current)
      undoTimer.current = setTimeout(() => setUndoDel(null), 20000)
    }
  }
  const clearLeads = () => {
    if (!window.confirm('למחוק את כל הלידים לצמיתות?')) return
    try {
      const deleted = new Set(JSON.parse(localStorage.getItem(LEADS_DELETED) || '[]'))
      leads.forEach(l => deleted.add(String(l.id)))
      localStorage.setItem(LEADS_DELETED, JSON.stringify([...deleted]))
    } catch {}
    // Move all to trash
    try {
      const existing = JSON.parse(localStorage.getItem(LEADS_TRASH) || '[]')
      const now = Date.now()
      const newTrash = [...leads.map(l => ({ ...l, deletedAt: now })), ...existing].slice(0, 200)
      localStorage.setItem(LEADS_TRASH, JSON.stringify(newTrash))
      setTrashedLeads(newTrash)
    } catch {}
    setLeads([])
    setSelectedLead(null)
    try { localStorage.setItem(LEADS_STORE, '[]') } catch {}
    if (API_BASE) fetch(`${API_BASE}/api/contacts`, {
      method: 'DELETE', headers: { Authorization: `Bearer ${adminToken()}` },
    }).then(r => {
      if (r.ok) {
        pendingDeletes.current.clear()
        try { localStorage.setItem(LEADS_DELETED, '[]') } catch {}
      }
    })
      .catch(() => {})
  }
  // Restore = the very same lead again (id, stage, notes, tasks, form answers — lib/lead-restore.js, POST ?restore=1): never a
  // new lead, so no new-lead email, WhatsApp welcome or automations (it used to re-POST the lead as a new website lead)
  const restoreLeads = async ids => {
    const want = new Set((ids || []).map(String))
    let trash = []
    try { trash = JSON.parse(localStorage.getItem(LEADS_TRASH) || '[]') } catch {}
    const items = trash.filter(l => want.has(String(l.id)))
    if (!items.length) return { ok: false, count: 0 }
    const rest = trash.filter(l => !want.has(String(l.id)))
    try { localStorage.setItem(LEADS_TRASH, JSON.stringify(rest)) } catch {}
    setTrashedLeads(rest)
    try {
      const deleted = new Set(JSON.parse(localStorage.getItem(LEADS_DELETED) || '[]').map(String))
      want.forEach(id => deleted.delete(id))
      localStorage.setItem(LEADS_DELETED, JSON.stringify([...deleted]))
    } catch {}
    // eslint-disable-next-line no-unused-vars
    const clean = items.map(({ deletedAt, ...l }) => l)
    setLeads(prev => {
      const next = [...clean, ...prev.filter(l => !want.has(String(l.id)))].sort((a, b) => (b.ts || 0) - (a.ts || 0))
      try { localStorage.setItem(LEADS_STORE, JSON.stringify(next)) } catch {}
      return next
    })
    // a delete still on its way would remove the row again after the restore
    await Promise.all([...want].map(id => deleteReqs.current[id]).filter(Boolean))
    try {
      const r = await fetch(`${CONTACTS_API}/api/contacts?restore=1`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` },
        body: JSON.stringify({ leads: clean }),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d.error || r.status)
      // already copied back by the Meta sync under a new id: drop the old one here (the new copy comes with the next sync)
      const gone = new Set((d.existing || []).map(x => String(x.id)))
      if (gone.size) {
        setLeads(prev => { const next = prev.filter(l => !gone.has(String(l.id))); try { localStorage.setItem(LEADS_STORE, JSON.stringify(next)) } catch {} return next })
        syncLeadsFromServer?.()
      }
      return { ok: true, count: clean.length }
    } catch (e) {
      addToast('⚠ השחזור לא נשמר בשרת', 'הלידים חזרו למסך, אבל השמירה בשרת נכשלה. נסו "סנכרון" ושחזור שוב מהאשפה.', 'leads', '⚠', 9000)
      return { ok: false, count: clean.length, error: String(e?.message || e) }
    }
  }
  const restoreLead = id => restoreLeads([id])
  const undoDelete = async () => {
    const u = undoDel
    if (!u || u.done) return
    clearTimeout(undoTimer.current)
    setUndoDel({ ...u, done: 1 })
    const r = await restoreLeads(u.ids)
    setUndoDel({ ...u, done: r.ok ? 2 : 3 })
    undoTimer.current = setTimeout(() => setUndoDel(null), 4000)
  }
  useEffect(() => {
    if (!undoDel || undoDel.done) return
    const onKey = e => {
      const tag = (e.target?.tagName || '').toLowerCase()
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && tag !== 'input' && tag !== 'textarea' && !e.target?.isContentEditable) { e.preventDefault(); undoDelete() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }) // eslint-disable-line react-hooks/exhaustive-deps
  const permanentDeleteLead = id => {
    try {
      const trash = JSON.parse(localStorage.getItem(LEADS_TRASH) || '[]')
      const newTrash = trash.filter(l => String(l.id) !== String(id))
      localStorage.setItem(LEADS_TRASH, JSON.stringify(newTrash))
      setTrashedLeads(newTrash)
    } catch {}
  }
  const exportCSV = () => {
    const header = ['תאריך','שם','טלפון','אימייל','הודעה','נכס','מיקום נכס','מקור','ציון','כוונה','גיל משוער','עיר משוערת','תקציב משוער','השכלה','מקצוע','חברה','תפקיד','LinkedIn חיפוש','LinkedIn ישיר','Facebook','Google','נקודות שיחה','ניתוח AI','תגיות']
    const rows = leads.map(l => {
      const en = l.enrichment || {}
      return [
        new Date(l.ts).toLocaleString('he-IL'),
        l.name || '', l.phone || '', l.email || '',
        (l.msg || '').replace(/"/g, '""'),
        l.propTitle || '', l.propLocation || '', l.source || '',
        en.score || '', en.intent || '',
        en.estimatedAge || '', en.estimatedCity || '', en.estimatedBudget || '',
        en.education || '', en.profession || '',
        en.company || '', en.role || '',
        en.linkedin || '', en.linkedinDirect || '', en.facebook || '', en.google || '',
        (en.talkingPoints || []).join(' | '),
        (en.notes || '').replace(/"/g, '""'),
        (en.tags || []).join(', '),
      ]
    })
    const csv = [header, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n')
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' })
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `leads-${new Date().toISOString().slice(0,10)}.csv` })
    a.click(); URL.revokeObjectURL(a.href)
  }

  const catBtn = (id, label, CatIcon) => (
    <button onClick={() => changeCategory(id)} style={{ flex:1, padding:'10px 8px', border:`1px solid ${form.category===id?C.purple:'rgba(var(--brand-rgb),.2)'}`, borderRadius:8, background:form.category===id?`${C.purple}20`:'transparent', color:form.category===id?C.purple:`${C.cream}80`, fontFamily:'inherit', cursor:'pointer', fontSize:11, fontWeight:600, transition:'var(--tr-fast, all .15s)', textAlign:'center' }}>
      <div style={{ marginBottom:4, display:'flex', justifyContent:'center' }}><CatIcon size={16}/></div>
      {label}
    </button>
  )

  const publishedList = orderedProps.filter(p => p.published !== false)
  const siteList = orderedProps.filter(onSite)   // what a visitor sees: published, without the sold and rented ones
  const draftList     = orderedProps.filter(p => p.published === false)
  const baseList = listTab==='published' ? publishedList : draftList
  const filteredList = listCat==='all' ? baseList : baseList.filter(p => p.category===listCat)

  const goToLiveProps = () => {
    setTab('props')
    setListTab('published')
    setTimeout(() => propListRef.current?.scrollIntoView({ behavior:'smooth', block:'start' }), 120)
  }

  // who is logged in (lib/admin-roles.js): the users screen is the main admin's only; the server refuses what a role may not do
  const isMainAdmin = !me || me.role === 'admin'
  const ROLE_HE = { admin: 'מנהל ראשי', manager: 'מנהל משרד', editor: 'עורך', viewer: 'צופה' }
  const meLabel = me && !me.owner ? `${me.name} · ${ROLE_HE[me.role] || ''}` : (lang === 'en' ? 'Main admin' : 'מנהל ראשי')
  const DASH_TABS = [
    { id:'overview', Icon:bi('home'),        label:'סקירה כללית' },
    { id:'meta',     Icon:bi('funnel'),   label: lang === 'en' ? 'Lead Center' : 'מרכז לידים', badge: metaNewLeads || undefined },
    { id:'waleads',  Icon:bi('spark'),    label:'לידים מוואטסאפ' },
    { id:'live',     Icon:bi('live'), label:'באוויר',      badge: siteList.length, live:true },
    { id:'props',    Icon:bi('building'),    label:'ניהול נכסים' },
    { id:'ads',      Icon:bi('megaphone'),   label:'מודעות ופרסום' },
    { id:'market',   Icon:bi('tag'),         label:'מרקטפלייס' },
    { id:'leads',    Icon:bi('people'),   label:'לידים',       badge: leads.length },
    { id:'sellers',  Icon:bi('intake'), label:'נכסים שנקלטו', badge: intakeStats?.new || undefined },
    { id:'bookings', Icon:bi('calendar'), label:'תיאום פגישות' },
    { id:'docs',     Icon:bi('sign'), label:'ניהול מסמכים' },
    { id:'content',  Icon:bi('layout'),     label:'תוכן האתר' },
    { id:'media',    Icon:bi('image'),       label:'תמונות האתר' },
    { id:'assets',   Icon:bi('cloud'),       label:'מדיה וגיבוי בענן' },
    { id:'studio',   Icon:bi('film'),       label:'סטודיו וידאו' },
    { id:'chats',    Icon:bi('chat'),    label:'צ\'אטים',     badge: chatsUnread, waiting: waiting.count },
    { id:'social',   Icon:bi('inbox'),   label:'תיבת הודעות' },
    { id:'automations', Icon:bi('flow'),    label:'אוטומציות',   badge: autoRun?.suggestions?.length || undefined },
    { id:'analytics',    Icon:bi('bars'),   label:'אנליטיקס' },
    { id:'seo',          Icon:bi('seo'),      label:'SEO וחשיפה' },
    { id:'behind',       Icon:bi('monitor'),  label:'מאחורי הקלעים' },
    { id:'supermetrics', Icon:bi('gauge'),   label:'ביצועים' },
    ...(isMainAdmin ? [{ id:'team',         Icon:bi('key'),         label:'צוות והרשאות' }] : []),
    { id:'connections', Icon:bi('link'),  label:'חיבורים' },
    { id:'counters', Icon:bi('hash'),label:'מונים' },
    { id:'settings', Icon:bi('sliders'),       label:'הגדרות' },
  ]
  const slimBar = !standalone && tab === 'meta' && !tabsOpen
  const DASH_GROUPS = [
    { id:'main',  he:'ראשי',            en:'MAIN',        ids:['overview','live','props','ads','market','sellers','assets','content','media','studio'] },
    { id:'sales', he:'מכירות ולקוחות',  en:'SALES',       ids:['leads','meta','waleads','bookings','docs','chats','social','automations'] },
    { id:'data',  he:'נתונים וביצועים', en:'INSIGHTS',    ids:['behind','analytics','seo','supermetrics'] },
    { id:'admin', he:'ניהול',           en:'ADMIN',       ids: isMainAdmin ? ['team','connections','counters','settings'] : ['connections','counters','settings'] },
  ]
  const TAB_LABELS = { behind:'מאחורי הקלעים', ads:'מודעות ופרסום', market:'מרקטפלייס', connections:'חיבורים', waleads:'לידים מוואטסאפ', docs:'ניהול מסמכים', overview:'סקירה כללית', live:'נכסים באוויר', props:'ניהול נכסים', leads:'לידים', sellers:'נכסים שנקלטו', bookings:'תיאום פגישות', media:'תמונות האתר', studio:'סטודיו וידאו', content:'תוכן האתר', chats:'שיחות WhatsApp', social:'תיבת הודעות (וואטסאפ, מסנג׳ר, אינסטגרם)', automations:'אוטומציות וואטסאפ', meta:'מרכז מטא', analytics:'אנליטיקס', supermetrics:'ביצועים', team:'צוות והרשאות', counters:'מונים', settings:'הגדרות' }

  return (
    <div className="admin-shell admin-scroll" style={standalone
      ? { position:'fixed', inset:0, zIndex:1000, display:'flex', background:'var(--au-page)', color:'var(--au-text)', direction:'rtl', fontFamily:'Rubik, sans-serif' }
      : { position:'fixed', inset:0, background:'var(--au-page)', zIndex:1000, display:'flex', alignItems:'stretch', justifyContent:'center', padding:0, overflow:'hidden', overscrollBehavior:'contain' }}>
      <style>{ADMIN_THEME_CSS + MOBILE_MSG_CSS + MOBILE_NAV_CSS + BRAND_ICON_CSS + ADMIN_FEEL_CSS}</style>
      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} lang={lang}
        tabs={DASH_TABS.filter(x => standalone || x.id !== 'overview')} leads={leads} properties={properties}
        actions={[
          { id:'new-prop', Icon:FaPlus, label: lang === 'en' ? 'New property (wizard)' : 'נכס חדש (אשף)', run: () => { if (standalone) { try { localStorage.removeItem('afik_wizard_draft') } catch {}; setWizardOpen(true) } else { onClose(); setTimeout(() => document.dispatchEvent(new CustomEvent('afik:openWizard')), 100) } } },
          { id:'theme', Icon: adminTheme.isDark ? FaSun : FaMoon, label: adminTheme.isDark ? (lang === 'en' ? 'Switch to light mode' : 'מעבר למצב בהיר') : (lang === 'en' ? 'Switch to dark mode' : 'מעבר למצב כהה'), run: adminTheme.toggle },
          { id:'site', Icon:FaGlobe, label: lang === 'en' ? 'Open the website' : 'פתח את האתר', run: () => window.open('/', '_blank') },
          { id:'share', Icon:FaShareAlt, label: lang === 'en' ? 'Copy link to the system' : 'העתק קישור למערכת', run: copyDashLink },
        ]}
        onTab={id => { if (id === 'live') goToLiveProps(); else setTab(id); setAdminNavOpen(false) }}
        onLead={lead => { setInitialChatLead(lead); setTab('chats') }}
        onProperty={p => startEdit(p)}/>

      {/* ── MOBILE SIDEBAR OVERLAY — standalone only ──────────────────── */}
      {standalone && adminNavOpen && (
        <div className="admin-mobile-overlay" onClick={() => setAdminNavOpen(false)}/>
      )}

      {/* ── SIDEBAR — standalone only ─────────────────────────────────── */}
      {standalone && (
        <aside className={`admin-sidebar admin-vh${adminNavOpen ? ' open' : ''}${sideMini ? ' mini' : ''}`} style={{ width:248, background:'var(--au-sidebar)', borderLeft:'1px solid var(--au-line)', display:'flex', flexDirection:'column', flexShrink:0 }}>
          {/* Brand */}
          <div className="asb-brand" style={{ padding:'20px 18px 16px', display:'flex', alignItems:'center', gap:12 }}>
            <div style={{ width:40, height:40, borderRadius:11, background:'var(--au-brand)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
              <img src="/logo.svg" alt="" style={{ height:21 }} onError={e => { e.currentTarget.style.display='none' }}/>
            </div>
            <div className="asb-brand-text" style={{ minWidth:0 }}>
              <div style={{ fontSize:14, fontWeight:800, color:'var(--au-text)', letterSpacing:'-.005em' }}>{lang === 'en' ? 'Afik Hanahal' : 'אפיק הנחל'}</div>
              <div style={{ display:'flex', alignItems:'center', gap:6, marginTop:2 }}>
                <span style={{ width:6, height:6, borderRadius:'50%', background:'#2F8A5F' }}/>
                <span style={{ fontSize:11, color:'rgba(var(--ink),.5)', fontWeight:600 }}>{lang === 'en' ? 'Management system' : 'מערכת ניהול'}</span>
              </div>
            </div>
            <button type="button" className="asb-fold" onClick={toggleSideMini} aria-pressed={sideMini}
              aria-label={sideMini ? (lang === 'en' ? 'Expand the menu' : 'הרחבת התפריט') : (lang === 'en' ? 'Collapse the menu to icons' : 'קיפול התפריט לסמלים')}
              title={sideMini ? (lang === 'en' ? 'Expand the menu' : 'הרחבת התפריט') : (lang === 'en' ? 'Collapse the menu' : 'קיפול התפריט')}><BIcon name={sideMini ? 'chevronLeft' : 'chevronRight'} size={15}/></button>
          </div>
          {/* Nav */}
          <nav aria-label={lang === 'en' ? 'Admin sections' : 'אזורי המערכת'} style={{ flex:1, overflowY:'auto', padding:'4px 12px 12px' }}>
            {DASH_GROUPS.map(g => (
              <div key={g.id} className="asb-group" style={{ marginBottom:10 }}>
                <div className="asb-group-title" style={{ fontSize:10.5, fontWeight:800, color:'var(--au-accent)', letterSpacing:'.06em', padding:'10px 10px 6px' }}>{lang === 'en' ? g.en : g.he}</div>
                {DASH_TABS.filter(item => g.ids.includes(item.id)).map(item => {
                  const isLive = item.id === 'live'
                  const isActive = isLive ? (tab==='props' && listTab==='published') : tab===item.id
                  const accent = isLive ? '#2F8A5F' : C.purple
                  return (
                    <button key={item.id} className="admin-nav-item" aria-current={isActive ? 'page' : undefined} title={sideMini ? item.label : undefined} aria-label={sideMini ? [item.label, item.badge ? String(item.badge) : ''].filter(Boolean).join(' · ') : undefined} onClick={() => { if (isLive) { goToLiveProps() } else { setTab(item.id) }; setAdminNavOpen(false) }}
                      style={{ width:'100%', display:'flex', alignItems:'center', gap:11, height:38, padding:'0 10px', border:'none', borderRadius:10, background: isActive ? 'rgba(var(--brand-rgb),.09)' : 'transparent', boxShadow: isActive ? 'inset -2px 0 0 var(--au-accent)' : 'none', color: isActive ? 'var(--au-text)' : 'rgba(var(--ink),.64)', cursor:'pointer', fontFamily:'inherit', fontSize:13, fontWeight: isActive ? 650 : 500, marginBottom:2, textAlign:'start', transition:'background .15s,color .15s', minHeight:0 }}>
                      <span style={{ width:26, height:26, borderRadius:8, display:'inline-flex', alignItems:'center', justifyContent:'center', flexShrink:0, background:'transparent', color: isActive ? (isLive ? accent : 'var(--au-brand-text)') : 'rgba(var(--ink),.52)' }}><item.Icon size={18}/></span>
                      <span className="asb-label" style={{ flex:1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{item.label}</span>
                      {!!item.waiting && <span className="asb-wait" title={`${item.waiting} ממתינים לתשובה`} aria-label={`${item.waiting} ממתינים לתשובה`} style={{ minWidth:20, height:20, padding:'0 6px', borderRadius:10, display:'inline-flex', alignItems:'center', justifyContent:'center', fontSize:10.5, fontWeight:800, fontVariantNumeric:'tabular-nums', background:'rgba(185,129,40,.18)', color:'var(--au-amber-text)' }}><BIcon name="waiting" size={11} style={{ marginInlineEnd:3 }}/>{item.waiting}</span>}
                      {!!item.badge && <span className="asb-badge" style={{ minWidth:20, height:20, padding:'0 6px', borderRadius:10, display:'inline-flex', alignItems:'center', justifyContent:'center', fontSize:10.5, fontWeight:800, fontVariantNumeric:'tabular-nums', background: isLive ? 'rgba(47,138,95,.16)' : item.id==='chats' ? '#2F8A5F' : item.id==='meta' || item.id==='automations' ? '#B4453F' : 'rgba(var(--brand-rgb),.14)', color: isLive ? 'var(--au-green-text)' : item.id==='chats' ? '#fff' : item.id==='meta' || item.id==='automations' ? '#fff' : 'var(--au-brand-text)' }}>{item.badge}</span>}
                    </button>
                  )
                })}
              </div>
            ))}
          </nav>
          {/* Footer — account + quick actions */}
          <div style={{ padding:'12px 12px 16px', borderTop:'1px solid rgba(var(--brand-rgb),.08)' }}>
            <div className="asb-account" style={{ display:'flex', alignItems:'center', gap:10, padding:'8px 8px 10px' }}>
              <div style={{ width:34, height:34, borderRadius:'50%', background:'var(--au-brand)', display:'flex', alignItems:'center', justifyContent:'center', color:'#fff', fontSize:12, fontWeight:800, flexShrink:0 }}>AH</div>
              <div className="asb-account-text" style={{ flex:1, minWidth:0 }}>
                <div style={{ fontSize:12.5, fontWeight:700, color:'var(--au-text)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{meLabel}</div>
                <div style={{ fontSize:11, color:'rgba(var(--ink),.42)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>afikhanahal.co.il</div>
              </div>
            </div>
            <div className="asb-foot-grid" style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:6 }}>
              {[
                { key:'site', Icon:bi('globe'), label: lang === 'en' ? 'Site' : 'לאתר', onClick: () => window.open('/', '_blank') },
                { key:'share', Icon: shareCopied ? bi('check') : bi('share'), label: shareCopied ? (lang === 'en' ? 'Copied' : 'הועתק') : (lang === 'en' ? 'Share' : 'שתף'), onClick: copyDashLink, on: shareCopied },
                { key:'out', Icon:bi('logout'), label: lang === 'en' ? 'Log out' : 'יציאה', onClick: onClose, danger: true },
              ].map(b => (
                <button key={b.key} onClick={b.onClick} className="admin-foot-btn" title={b.label} aria-label={b.label}
                  style={{ height:52, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:5, borderRadius:10, border:`1px solid ${b.on ? 'rgba(47,138,95,.4)' : b.danger ? 'rgba(180,69,63,.22)' : 'rgba(var(--brand-rgb),.16)'}`, background: b.on ? 'rgba(47,138,95,.1)' : b.danger ? 'rgba(180,69,63,.06)' : 'rgba(var(--ov),.02)', color: b.on ? '#2F8A5F' : b.danger ? 'rgba(240,138,138,.85)' : 'rgba(var(--ink),.62)', cursor:'pointer', fontFamily:'inherit', fontSize:11, fontWeight:700, transition:'var(--tr-fast, all .15s)', minHeight:0, minWidth:0, padding:0 }}>
                  <b.Icon size={16}/>{b.label}
                </button>
              ))}
            </div>
          </div>
        </aside>
      )}

      {/* ── MAIN PANE ─────────────────────────────────────────────────── */}
      <div className={`admin-main-pane admin-vh${standalone ? '' : ' admin-panel-modal'}`} style={standalone
        ? { flex:1, display:'flex', flexDirection:'column', overflow:'hidden' }
        // The in-site window fills the whole screen too (it used to be 94% of the height, 98% of the width)
        : { background:C.card, padding: (tab==='chats'||tab==='leads'||tab==='meta'||tab==='content') ? 0 : '22px 28px 0', width:'100%', maxWidth:'100vw', overflow:'hidden', direction:'rtl', display:'flex', flexDirection:'column' }}>

        {/* ── MOBILE TOP BAR — inside main pane ──────────────────────── */}
        {standalone && (
          <div className="admin-mobile-topbar">
            {/* tablets (641–900 px) open the side menu; phones have "עוד" in the bottom bar instead */}
            <button type="button" className="amt-btn amt-tablet" onClick={() => setAdminNavOpen(v => !v)} aria-label={lang === 'en' ? 'Menu' : 'תפריט'} aria-expanded={adminNavOpen ? 'true' : 'false'}
              style={{ flexDirection:'column', gap:4 }}>
              <span style={{ width:16, height:1.5, background:'currentColor', borderRadius:1 }}/>
              <span style={{ width:16, height:1.5, background:'currentColor', borderRadius:1 }}/>
              <span style={{ width:16, height:1.5, background:'currentColor', borderRadius:1 }}/>
            </button>
            <div className="amt-title">
              <span className="amt-logo" aria-hidden="true"><img src="/logo.svg" alt=""/></span>
              <b role="heading" aria-level={1}>{DASH_TABS.find(t => t.id === tab)?.label || (lang === 'en' ? 'Admin' : 'ניהול')}</b>
              {saved && <span style={{ fontSize:10.5, color:'#2B7D56', fontWeight:700, background:'rgba(47,138,95,.12)', padding:'2px 8px', borderRadius:10, flexShrink:0 }}>{lang === 'en' ? 'Saved' : 'נשמר'}</span>}
            </div>
            <div style={{ display:'flex', alignItems:'center', gap:6 }}>
              <button type="button" className="amt-btn amt-new" onClick={() => setCreateOpen(true)} aria-haspopup="dialog" aria-expanded={createOpen} aria-label={lang === 'en' ? 'Create' : 'יצירה חדשה'}><BIcon name="plus" size={20}/></button>
              <button type="button" className="amt-btn" onClick={() => setCmdOpen(true)} aria-label={lang === 'en' ? 'Quick search' : 'חיפוש מהיר'} title={lang === 'en' ? 'Quick search' : 'חיפוש מהיר'}>
                <BIcon name="search" size={18}/>
              </button>
              <button type="button" className="amt-btn amt-tablet" onClick={adminTheme.toggle} aria-label={adminTheme.isDark ? (lang === 'en' ? 'Light mode' : 'מצב בהיר') : (lang === 'en' ? 'Dark mode' : 'מצב כהה')} title={adminTheme.isDark ? (lang === 'en' ? 'Light mode' : 'מצב בהיר') : (lang === 'en' ? 'Dark mode' : 'מצב כהה')}>
                {adminTheme.isDark ? <BIcon name="sun" size={18}/> : <BIcon name="moon" size={18}/>}
              </button>
              <button type="button" className="amt-btn amt-tablet" onClick={copyDashLink} aria-label={lang === 'en' ? 'Copy a link to the system' : 'שיתוף קישור למערכת'} title={lang === 'en' ? 'Copy a link to the system' : 'שיתוף קישור למערכת'}
                style={shareCopied ? { color:'#2B7D56', background:'rgba(47,138,95,.12)' } : undefined}>
                {shareCopied ? <BIcon name="check" size={18}/> : <BIcon name="share" size={18}/>}
              </button>
              <button type="button" className="amt-btn amt-tablet" onClick={onClose} aria-label={lang === 'en' ? 'Log out' : 'יציאה'} title={lang === 'en' ? 'Log out' : 'יציאה'} style={{ color:'var(--au-red-text)', background:'rgba(180,69,63,.08)' }}>
                <BIcon name="logout" size={18}/>
              </button>
            </div>
          </div>
        )}

        {/* Standalone desktop top-bar */}
        {standalone && (
          <div className="admin-desktop-topbar" style={{ height:64, borderBottom:'1px solid rgba(var(--brand-rgb),.09)', display:'flex', alignItems:'center', justifyContent:'space-between', padding:'0 28px', flexShrink:0, background:'var(--au-topbar)', backdropFilter:'blur(20px)', WebkitBackdropFilter:'blur(20px)', direction:'rtl' }}>
            <div style={{ display:'flex', alignItems:'center', gap:10 }}>
              <div style={{ display:'flex', flexDirection:'column', gap:1 }}>
                <h2 style={{ fontSize:16, fontWeight:800, color:'var(--au-text)', margin:0, letterSpacing:'-.005em' }}>{TAB_LABELS[tab] || ''}</h2>
                <span style={{ fontSize:11.5, color:'rgba(var(--ink),.42)' }}>{new Date().toLocaleDateString(lang === 'en' ? 'en-GB' : 'he-IL', { weekday:'long', day:'numeric', month:'long' })}</span>
              </div>
              {saved && <span style={{ fontSize:11, color:'#2F8A5F', fontWeight:700, background:'rgba(47,138,95,.1)', padding:'3px 10px', borderRadius:20, border:'1px solid rgba(47,138,95,.2)' }}>✓ נשמר</span>}
              <div style={{ width:1, height:18, background:'rgba(var(--brand-rgb),.15)', flexShrink:0, marginRight:2 }}/>
              <button
                onClick={() => { setTab('meta'); setMetaNewLeads(0) }}
                style={{ display:'flex', alignItems:'center', gap:7, padding:'6px 14px', background: tab==='meta' ? 'rgba(var(--brand-rgb),.22)' : 'rgba(var(--brand-rgb),.08)', border:`1px solid ${tab==='meta' ? 'rgba(var(--brand-rgb),.5)' : 'rgba(var(--brand-rgb),.2)'}`, borderRadius:20, color: 'var(--au-brand-text)', cursor:'pointer', fontFamily:'inherit', fontSize:12, fontWeight:700, transition:'var(--tr-fast, all .18s)', position:'relative' }}
                onMouseEnter={e=>{ e.currentTarget.style.background='rgba(var(--brand-rgb),.18)'; e.currentTarget.style.borderColor='rgba(var(--brand-rgb),.45)'; e.currentTarget.style.color='var(--au-brand-text)' }}
                onMouseLeave={e=>{ if(tab!=='meta'){ e.currentTarget.style.background='rgba(var(--brand-rgb),.08)'; e.currentTarget.style.borderColor='rgba(var(--brand-rgb),.2)'; e.currentTarget.style.color='rgba(var(--brand-rgb),.7)' }}}>
                <BIcon name="funnel" size={15}/>
                <span>{lang === 'en' ? 'Lead Center' : 'מרכז לידים'}</span>
                {metaNewLeads > 0 && (
                  <span style={{ background:'#B4453F', color:'#fff', borderRadius:10, padding:'1px 6px', fontSize:10, fontWeight:900, lineHeight:1.6, minWidth:18, textAlign:'center' }}>{metaNewLeads}</span>
                )}
              </button>
            </div>
            <div style={{ display:'flex', alignItems:'center', gap:10 }}>
              <button onClick={() => setCmdOpen(true)} aria-label={lang === 'en' ? 'Quick search' : 'חיפוש מהיר'} className="admin-cmdk-btn"
                style={{ display:'flex', alignItems:'center', gap:10, height:36, padding:'0 12px', minWidth:240, borderRadius:10, border:'1px solid var(--au-line)', background:'rgba(var(--ov),.04)', color:'var(--au-text3)', cursor:'pointer', fontFamily:'inherit', fontSize:12.5, minHeight:0 }}>
                <BIcon name="search" size={15}/><span style={{ flex:1, textAlign:'start' }}>{lang === 'en' ? 'Search or jump to…' : 'חיפוש או מעבר מהיר…'}</span>
                <kbd dir="ltr" style={{ fontSize:10.5, fontFamily:'inherit', border:'1px solid var(--au-line2)', borderRadius:5, padding:'1px 5px', color:'var(--au-text3)' }}>Ctrl K</kbd>
              </button>
              <AdminThemeSwitch lang={lang}/>
              <div style={{ display:'flex', alignItems:'center', gap:7, background:'rgba(var(--brand-rgb),.08)', border:'1px solid rgba(var(--brand-rgb),.16)', borderRadius:24, padding:'6px 13px 6px 9px' }}>
                <div style={{ width:26, height:26, borderRadius:'50%', background:`${C.purple}25`, border:`1.5px solid ${C.purple}44`, display:'flex', alignItems:'center', justifyContent:'center' }}>
                  <BIcon name="lock" size={14} style={{ color:'var(--au-brand-text)' }}/>
                </div>
                <span style={{ fontSize:12, color:'rgba(var(--ink),.62)', fontWeight:600 }}>{meLabel}</span>
              </div>
            </div>
          </div>
        )}

        {/* Modal header */}
        {slimBar && (
          <div style={{ display:'flex', alignItems:'center', gap:8, padding:'10px 12px', borderBottom:`1px solid ${C.purple}22`, flexShrink:0, flexWrap:'wrap' }}>
            <label htmlFor="admin-screen" style={{ fontSize:12, fontWeight:700, color:`${C.cream}88` }}>{lang === 'en' ? 'Screen' : 'מסך'}</label>
            <select id="admin-screen" value={tab} onChange={e => { const v = e.target.value; if (v === 'live') goToLiveProps(); else setTab(v) }}
              style={{ height:34, borderRadius:9, border:`1px solid ${C.purple}44`, background:'rgba(var(--ov),.05)', color:C.cream, fontFamily:'inherit', fontSize:13, fontWeight:700, padding:'0 10px', cursor:'pointer' }}>
              {DASH_TABS.filter(x => x.id !== 'overview').map(x => <option key={x.id} value={x.id}>{x.label}{x.badge ? ` (${x.badge})` : ''}</option>)}
            </select>
            <button onClick={() => setTabsOpenSaved(true)} style={{ height:34, padding:'0 12px', borderRadius:9, border:`1px solid ${C.purple}33`, background:'transparent', color:`${C.cream}AA`, fontFamily:'inherit', fontSize:12.5, fontWeight:700, cursor:'pointer' }}>{lang === 'en' ? 'All screens ▾' : 'כל המסכים ▾'}</button>
            <span style={{ flex:1 }}/>
            <AdminThemeSwitch lang={lang} compact/>
            <button onClick={onClose} aria-label={lang === 'en' ? 'Close' : 'סגירה'} style={{ background:'rgba(var(--ov),.07)', border:`1px solid rgba(var(--brand-rgb),.25)`, borderRadius:10, width:36, height:36, color:`${C.cream}80`, cursor:'pointer', fontSize:18, lineHeight:1 }}>×</button>
          </div>
        )}
        {!standalone && !slimBar && (
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16, paddingBottom:14, borderBottom:`1px solid ${C.purple}22`, flexShrink:0 }}>
            <div style={{ display:'flex', alignItems:'center', gap:12 }}>
              <div style={{ width:42, height:42, borderRadius:12, background:`${C.purple}22`, border:`1.5px solid ${C.purple}44`, display:'flex', alignItems:'center', justifyContent:'center' }}>
                <FaLock size={16} style={{ color:C.purple }}/>
              </div>
              <div>
                <h2 style={{ fontSize:20, fontWeight:900, color:C.cream, margin:0, letterSpacing:'.01em' }}>מערכת ניהול נכסים</h2>
                <div style={{ fontSize:12, color:`${C.cream}55`, marginTop:2 }}>אפיק הנחל — לשימוש פנימי בלבד</div>
              </div>
              {saved && <span style={{ fontSize:12, color:C.green, fontWeight:700, background:`${C.green}15`, padding:'4px 12px', borderRadius:20, border:`1px solid ${C.green}30` }}>✓ נשמר בהצלחה</span>}
            </div>
            <div style={{ display:'flex', alignItems:'center', gap:10 }}>
            <AdminThemeSwitch lang={lang} compact/>
            <button onClick={onClose} style={{ background:'rgba(var(--ov),.07)', border:`1px solid rgba(var(--brand-rgb),.25)`, borderRadius:10, width:38, height:38, color:`${C.cream}80`, cursor:'pointer', fontSize:18, lineHeight:1, display:'flex', alignItems:'center', justifyContent:'center', transition:'var(--tr-ui, all .2s)' }}
              onMouseEnter={e=>{ e.currentTarget.style.background='rgba(180,69,63,.2)'; e.currentTarget.style.borderColor='#B4453F'; e.currentTarget.style.color='#B4453F' }}
              onMouseLeave={e=>{ e.currentTarget.style.background='rgba(var(--ov),.07)'; e.currentTarget.style.borderColor='rgba(var(--brand-rgb),.25)'; e.currentTarget.style.color=`${C.cream}80` }}>×</button>
            </div>
          </div>
        )}

        <OfflineBar lang={lang}/>

        {newBuild && (
          <div role="status" className="admin-notice" style={{ background:'rgba(var(--brand-rgb),.07)', border:'1px solid rgba(var(--brand-rgb),.25)', borderRadius:12, padding:'8px 14px', margin: standalone ? '14px 28px 0' : '0 0 14px', display:'flex', alignItems:'center', gap:10, direction:'rtl', flexShrink:0 }}>
            <span style={{ fontSize:12.5, color:'var(--au-brand-text)', fontWeight:600, lineHeight:1.5, flex:1, minWidth:0 }}>יש גרסה חדשה של המערכת. היא תיטען לבד כשתסיימו את מה שאתם עושים.</span>
            <button type="button" onClick={() => { if (!reloadOnce('build-click', 0)) location.reload() }} style={{ background:'var(--au-brand)', color:'#fff', border:'none', borderRadius:8, padding:'6px 12px', fontSize:12.5, fontWeight:600, cursor:'pointer', minHeight:0 }}>לרענן עכשיו</button>
          </div>
        )}

        {/* Supabase health warning banner */}
        {supabaseWarning && (
          <div role="alert" className="admin-notice" style={{ background:'linear-gradient(90deg,rgba(180,69,63,.1),rgba(180,69,63,.04))', border:'1px solid rgba(180,69,63,.28)', borderRadius:12, padding:'10px 14px', margin: standalone ? '14px 28px 0' : '0 0 14px', display:'flex', alignItems:'center', gap:10, direction:'rtl', flexShrink:0 }}>
            <span style={{ width:28, height:28, borderRadius:8, background:'rgba(180,69,63,.16)', display:'inline-flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}><BIcon name="alert" size={15} style={{ color:'var(--au-red-text)' }}/></span>
            <span style={{ fontSize:12.5, color:'var(--au-red-text)', fontWeight:600, lineHeight:1.5, flex:1, minWidth:0 }}>{supabaseWarning.replace(/^⚠\s*/, '')}</span>
            <button onClick={() => setSupabaseWarning('')} aria-label="סגור" style={{ background:'none', border:'none', color:'var(--au-red-text)', cursor:'pointer', fontSize:16, lineHeight:1, padding:'0 4px', minHeight:0, minWidth:0 }}>×</button>
          </div>
        )}

        {/* Push notification permission banner */}
        {!notifBannerDismissed && notifPerm === 'default' && (
          <div className="admin-notice" style={{ background:'rgba(var(--ov),.025)', border:'1px solid rgba(var(--brand-rgb),.16)', borderRadius:12, padding:'9px 14px', margin: standalone ? '14px 28px 0' : '0 0 14px', display:'flex', alignItems:'center', gap:10, direction:'rtl', flexWrap:'wrap', flexShrink:0 }}>
            <span style={{ width:28, height:28, borderRadius:8, background:'rgba(201,165,74,.14)', display:'inline-flex', alignItems:'center', justifyContent:'center', flexShrink:0, color:'var(--au-accent)' }}><BIcon name="bell" size={15}/></span>
            <div style={{ flex:1, minWidth:0, fontSize:12.5, color:'rgba(var(--ink),.78)' }}>
              <b style={{ color:'var(--au-text)' }}>{lang === 'en' ? 'Turn on push notifications' : 'הפעלת התראות דחיפה'}</b>
              <span style={{ color:'rgba(var(--ink),.5)' }}> · {lang === 'en' ? 'get an alert for every new lead and message' : 'קבלו התראה על כל ליד והודעה חדשים'}</span>
            </div>
            <button onClick={requestNotifPermission}
              style={{ background:'rgba(201,165,74,.14)', border:'1px solid rgba(201,165,74,.4)', borderRadius:8, height:30, padding:'0 12px', color:'var(--au-amber-text)', cursor:'pointer', fontFamily:'inherit', fontSize:12, fontWeight:700, flexShrink:0, whiteSpace:'nowrap', transition:'background .15s', minHeight:0 }}
              onMouseEnter={e=>{ e.currentTarget.style.background='rgba(201,165,74,.26)' }}
              onMouseLeave={e=>{ e.currentTarget.style.background='rgba(201,165,74,.14)' }}>
              {lang === 'en' ? 'Allow' : 'אישור'}
            </button>
            <button onClick={() => setNotifBannerDismissed(true)} aria-label={lang === 'en' ? 'Dismiss' : 'סגור'} style={{ background:'none', border:'none', color:'rgba(var(--ink),.4)', cursor:'pointer', fontSize:16, lineHeight:1, padding:'0 4px', flexShrink:0, minHeight:0, minWidth:0 }}>×</button>
          </div>
        )}
        {!notifBannerDismissed && notifPerm === 'denied' && (
          <div className="admin-notice" style={{ background:'rgba(156,163,175,.07)', border:'1px solid rgba(156,163,175,.25)', borderRadius:12, padding:'7px 14px', margin: standalone ? '14px 28px 0' : '0 0 14px', display:'flex', alignItems:'center', gap:10, direction:'rtl', flexWrap:'wrap', flexShrink:0 }}>
            <BIcon name="bellOff" size={16} style={{ color:'var(--au-text3)' }}/>
            <div style={{ flex:1, minWidth:0, display:'flex', gap:8, alignItems:'baseline', flexWrap:'wrap' }}>
              <div style={{ fontSize:12.5, fontWeight:700, color:'rgba(var(--ink),.7)' }}>{lang === 'en' ? 'Notifications are blocked in this browser' : 'התראות חסומות בדפדפן'}</div>
              <div className="admin-notice-detail" style={{ fontSize:11.5, color:'rgba(var(--ink),.55)' }}>{lang === 'en' ? 'To allow them: browser settings → Site settings → Notifications → allow this site' : 'כדי לאפשר: הגדרות הדפדפן ← הגדרות אתר ← התראות ← לאפשר לאתר הזה'}</div>
            </div>
            <button onClick={() => setNotifBannerDismissed(true)} aria-label={lang === 'en' ? 'Dismiss' : 'סגירה'} style={{ background:'none', border:'none', color:'rgba(156,163,175,.45)', cursor:'pointer', fontSize:16, lineHeight:1, padding:'0 4px', flexShrink:0 }}>×</button>
          </div>
        )}

        {/* Modal tabs */}
        {!standalone && !slimBar && (
          <div style={{ display:'flex', gap:4, marginBottom:12, background:'rgba(var(--ov),.04)', borderRadius:10, padding:4, flexWrap:'wrap', flexShrink:0 }}>
            {tab === 'meta' && <button onClick={() => setTabsOpenSaved(false)} title={lang === 'en' ? 'Fold the tabs into one bar' : 'קיפול הטאבים לשורה אחת'} style={{ padding:'10px 12px', border:'none', background:'transparent', color:`${C.cream}88`, fontFamily:'inherit', fontSize:13, fontWeight:700, cursor:'pointer', borderRadius:8 }}>▴</button>}
            {tabBtn('meta', lang === 'en' ? 'Lead Center' : 'מרכז לידים', metaNewLeads || undefined)}
            {tabBtn('props', 'ניהול נכסים')}
            <button onClick={goToLiveProps}
              style={{ padding:'10px 16px', border:'none', background: tab==='props' && listTab==='published' ? 'rgba(47,138,95,.2)' : 'transparent', color: tab==='props' && listTab==='published' ? '#2F8A5F' : 'rgba(var(--ink),.65)', fontFamily:'inherit', cursor:'pointer', fontWeight:700, fontSize:14, borderRadius:9, transition:'var(--tr-fast, all .15s)', display:'flex', alignItems:'center', gap:6 }}>
              <span style={{ width:6, height:6, borderRadius:'50%', background:'#2F8A5F', boxShadow:'0 0 6px rgba(47,138,95,.8)', animation:'pulse 2s infinite', display:'inline-block' }}/>
              באוויר
              <span style={{ background:'rgba(47,138,95,.2)', color:'#2F8A5F', borderRadius:20, padding:'2px 7px', fontSize:11, fontWeight:900, lineHeight:1.6 }}>{siteList.length}</span>
            </button>
            {tabBtn('leads', 'לידים', leads.length)}
            {tabBtn('sellers', 'נכסים שנקלטו', intakeStats?.new || undefined)}
            {tabBtn('bookings', 'תיאום פגישות')}
            {tabBtn('docs', 'ניהול מסמכים')}
            {tabBtn('content', 'תוכן האתר')}
            {tabBtn('media', 'תמונות האתר')}
            {tabBtn('assets', 'מדיה וגיבוי בענן')}
            {tabBtn('waleads', 'לידים מוואטסאפ')}
            {tabBtn('ads', 'מודעות ופרסום')}
            {tabBtn('market', 'מרקטפלייס')}
            {tabBtn('connections', 'חיבורים')}
            {tabBtn('seo', 'SEO וחשיפה')}
            {tabBtn('behind', 'מאחורי הקלעים')}
            {tabBtn('studio', 'סטודיו וידאו')}
            {tabBtn('chats', 'צ\'אטים')}
            {tabBtn('social', 'תיבת הודעות')}
            {tabBtn('automations', 'אוטומציות', autoRun?.suggestions?.length || undefined)}
            {tabBtn('analytics', 'אנליטיקס')}
            {tabBtn('supermetrics', 'ביצועים')}
            {isMainAdmin && tabBtn('team', 'צוות והרשאות')}
            {tabBtn('counters', 'מונים')}
            {tabBtn('settings', 'הגדרות')}
          </div>
        )}

        {/* ── Scrollable content ─────────────────────────────────────── */}
        <div className={`admin-content${FULL_TABS.has(tab) ? ' admin-content-full' : ''}`} style={FULL_TABS.has(tab) ? { flex:1, minHeight:0, overflow:'hidden', position:'relative', display:'flex', flexDirection:'column', ...(tab === 'social' ? { padding: standalone ? '22px 26px 32px' : '0 0 14px' } : null) } : { flex:1, minHeight:0, overflowY:'auto', WebkitOverflowScrolling:'touch', overscrollBehavior:'contain', scrollBehavior:'smooth', padding:'22px 26px 32px', direction:'rtl' }}>
        <TabBoundary key={tab} name={tab}>

        {/* Overview tab — standalone only */}
        {tab==='overview' && standalone && (
          <Suspense fallback={<AdminTabLoader label="טוען את מסך הבית…"/>}>
            <AdminHome properties={properties} leads={leads} setTab={setTab} autoCfg={autoCfg} chatsUnread={chatsUnread} intakeNew={intakeStats?.new || 0}
              token={adminToken()} lang={lang} thumbImg={thumbImg} imgFallback={imgFallback}
              onNewProperty={() => { try { localStorage.removeItem('afik_wizard_draft') } catch {}; setWizardOpen(true) }}
              onOpenLead={l => setReminderCardId(String(l.id))} onUpdateLead={updateLead} onOpenChat={l => { setInitialChatLead(l); setTab('chats') }}/>
          </Suspense>
        )}

        {tab==='props' && (
          <>
            {/* Gallery-first: the header, then the properties at once; the quick form opens in a side window (PropertyGallery.jsx) */}
            <PropertiesHeader total={properties.length} live={siteList.length} done={publishedList.length - siteList.length} hidden={draftList.length}
              view={propView} setView={v => { setPropView(v); try { sessionStorage.setItem('afik_props_mode', v) } catch {} }}
              syncing={propSyncing}
              onNew={() => {
                if (standalone) { try { localStorage.removeItem('afik_wizard_draft') } catch {}; setWizardOpen(true) }
                else { onClose(); setTimeout(() => document.dispatchEvent(new CustomEvent('afik:openWizard')), 100) }
              }}
              onQuickNew={() => { setEditId(null); setQuickOpen(true) }}
              onSyncAll={() => { if (!window.confirm('לסנכרן את כל הנכסים לשרת עכשיו?')) return; syncProps(properties) }}
              onRefresh={() => { fetchAdminProperties().then(data => { if (Array.isArray(data) && data.length > 0) setProperties(data) }).catch(() => {}) }}
              onBackup={exportProps} onTrash={() => setTrashOpen(true)}/>
            {mktId && <Suspense fallback={null}><MarketingCenter propertyId={mktId} onClose={() => setMktId(null)}
              onApplySite={async patch => { const cur = properties.find(x => String(x.id) === mktId); if (!cur) throw new Error('הנכס לא נמצא ברשימה'); const next = { ...cur, ...patch, updatedAt: new Date().toISOString() }; setProperties(list => list.map(x => (String(x.id) === mktId ? next : x))); await savePropSilent(next) }}
              onPublishSite={() => publish(isNaN(+mktId) ? mktId : +mktId)} onHideSite={() => unpublish(isNaN(+mktId) ? mktId : +mktId)}
              onEditProperty={() => { const cur = properties.find(x => String(x.id) === mktId); if (cur) { setMktId(null); editProp(cur) } }}/></Suspense>}
            {trashOpen && <Suspense fallback={null}><PropertyTrash open onClose={() => setTrashOpen(false)} onRestored={p => { onPropRestored(p); flashNote(`✓ "${p.title || 'הנכס'}" הוחזר`) }} existingIds={new Set(properties.map(p => String(p.id)))}/></Suspense>}
            {undoDelProps && (
              <div role="status" style={{ position:'fixed', insetInline:0, bottom:'calc(76px + env(safe-area-inset-bottom))', zIndex:2400, display:'flex', justifyContent:'center', pointerEvents:'none', padding:'0 12px' }}>
                <div style={{ pointerEvents:'auto', display:'flex', alignItems:'center', gap:14, background:'#1B1D2A', color:'#F3F0E8', borderRadius:12, padding:'10px 12px 10px 16px', boxShadow:'0 12px 32px rgba(0,0,0,.3)', fontSize:14 }}>
                  <span>{undoDelProps.ids.length === 1 ? 'הנכס נמחק' : `נמחקו ${undoDelProps.ids.length} נכסים`}</span>
                  <button onClick={undoPropDelete} style={{ minHeight:34, padding:'0 14px', borderRadius:9, border:'1px solid rgba(255,255,255,.3)', background:'transparent', color:'#fff', fontWeight:600, fontFamily:'inherit', cursor:'pointer' }}>בטל</button>
                  <button onClick={() => { setUndoDelProps(null); setTrashOpen(true) }} style={{ minHeight:34, padding:'0 6px', border:0, background:'transparent', color:'#C9CEF2', fontFamily:'inherit', cursor:'pointer', textDecoration:'underline' }}>נכסים שנמחקו</button>
                </div>
              </div>
            )}

            <QuickFormDrawer open={quickOpen || editId !== null} title={editId !== null ? `עריכה מהירה · ${form.title || 'נכס'}` : 'נכס חדש · טופס מהיר'}
              onClose={() => { setQuickOpen(false); if (editId !== null) { setEditId(null); setForm(EMPTY_PROP); try { localStorage.removeItem(ADMIN_DRAFT_KEY) } catch {} } }}
              footer={<>
              {err && <div style={{ color:'#B4453F', fontSize:12, marginBottom:10 }}>{err}</div>}

              <div style={{ display:'flex', gap:10, flexWrap:'wrap' }}>
                <button onClick={() => save(false)} disabled={propSyncing} style={{ padding:'12px 18px', background:'rgba(var(--ov),.07)', border:`1px solid ${C.purple}33`, borderRadius:6, color:`${C.cream}BB`, fontSize:13, fontWeight:600, cursor: propSyncing ? 'not-allowed' : 'pointer', fontFamily:'inherit', transition:'var(--tr-fast, all .15s)', opacity: propSyncing ? .6 : 1 }}
                  onMouseEnter={e => { if (!propSyncing) e.currentTarget.style.borderColor=C.purple }}
                  onMouseLeave={e => { if (!propSyncing) e.currentTarget.style.borderColor=`${C.purple}33` }}>
                  שמור כטיוטה
                </button>
                <button onClick={() => save(true)} disabled={propSyncing} style={{ flex:1, padding:'12px', background: propSyncing ? `${C.purple}88` : C.purple, border:'none', borderRadius:6, color:'#fff', fontSize:13, fontWeight:700, cursor: propSyncing ? 'not-allowed' : 'pointer', fontFamily:'inherit', transition:'background .15s' }}
                  onMouseEnter={e => { if (!propSyncing) e.currentTarget.style.background='#6b77c4' }}
                  onMouseLeave={e => { if (!propSyncing) e.currentTarget.style.background=C.purple }}>
                  {propSyncing ? 'שומר...' : editId ? 'עדכן ופרסם' : 'פרסם לאוויר'}
                </button>
                {editId && <button onClick={() => { setEditId(null); setForm(EMPTY_PROP); localStorage.removeItem(ADMIN_DRAFT_KEY) }} style={{ padding:'12px 18px', background:'transparent', border:`1px solid ${C.purple}33`, borderRadius:6, color:`${C.cream}AA`, cursor:'pointer', fontFamily:'inherit', fontSize:13 }}>ביטול</button>}
              </div>
              {propSyncError && <div style={{ fontSize:11, color:'#B4453F', marginTop:8, display:'flex', alignItems:'center', gap:5 }}><BIcon name="alert" size={14}/>{String(propSyncError).replace(/^⚠\s*/, '')}</div>}
              {propSyncedAt && !propSyncing && !propSyncError && <div style={{ fontSize:11, color:C.green, marginTop:8, display:'flex', alignItems:'center', gap:5 }}>✓ סונכרן בהצלחה בשעה {propSyncedAt.toLocaleTimeString('he-IL',{hour:'2-digit',minute:'2-digit'})}</div>}
                          </>}>

              <FormSection id="general" title="פרטים כלליים">
              {/* Category selector */}
              <div style={{ marginBottom:16 }}>
                <div style={{ fontSize:11, color:`${C.cream}70`, marginBottom:8, fontWeight:600, letterSpacing:'.04em', textTransform:'uppercase' }}>קטגוריה</div>
                <div style={{ display:'flex', gap:8 }}>
                  {CATEGORIES.map(c => catBtn(c.id, c.label, c.Icon))}
                </div>
              </div>

              {/* Base fields */}
              <div className="admin-form-grid" style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0 14px' }}>
                <div style={{ gridColumn:'1/-1' }}>
                  <label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>שם הנכס *</label>
                  <input placeholder="שם הנכס" value={form.title} onChange={set('title')} style={inp}/>
                </div>
                {[['location','עיר *','עיר / יישוב'],['neighborhood','שכונה','שכונה (אופציונלי)'],['street','רחוב','רחוב ומספר']].map(([k,l,ph]) => (
                  <div key={k}>
                    <label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>{l}</label>
                    <input placeholder={ph} value={form[k]} onChange={set(k)} style={inp}/>
                  </div>
                ))}
                <div>
                  <label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>סוג נכס</label>
                  <select value={form.type} onChange={set('type')} style={inp}>
                    {catObj.types.map(t => <option key={t}>{t}</option>)}
                  </select>
                </div>
              </div>

              </FormSection>

              <FormSection id="specs" title="מאפייני הנכס">
              {/* Category-specific fields */}
              <div className="admin-form-grid" style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0 14px' }}>
                {['apartments','rentals'].includes(form.category) && <>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>חדרים</label><input placeholder="3.5" value={form.rooms} onChange={set('rooms')} style={inp}/></div>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>שטח מ"ר (בלי מרפסת)</label><input placeholder="120" value={form.size} onChange={set('size')} style={inp}/></div>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>מ"ר בנוי</label><input placeholder="100" value={form.buildSqm} onChange={set('buildSqm')} style={inp}/></div>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>מרפסת (מ"ר)</label><input placeholder="12" inputMode="decimal" value={form.balconySqm || ''} onChange={set('balconySqm')} style={inp} title='מופיע במודעה ונספר בחצי במחיר למ"ר'/></div>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>קומה</label><input placeholder="4" value={form.floor} onChange={set('floor')} style={inp}/></div>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>קומות בבניין</label><input placeholder="12" value={form.totalFloors} onChange={set('totalFloors')} style={inp}/></div>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>מספר חניות</label><input placeholder="1" value={form.parkingCount} onChange={set('parkingCount')} style={inp}/></div>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>שנת בנייה</label><input placeholder="2018" value={form.buildYear} onChange={set('buildYear')} style={inp}/></div>
                  <div>
                    <label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>כיוון</label>
                    <select value={form.direction} onChange={set('direction')} style={inp}>
                      {['','מזרח','מערב','צפון','דרום','מזרח-צפון','מערב-דרום'].map(d => <option key={d} value={d}>{d || 'לא צוין'}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>מצב הנכס</label>
                    <select value={form.condition} onChange={set('condition')} style={inp}>
                      {CONDITION_OPTIONS.map(c => <option key={c} value={c}>{c || 'לא צוין'}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>תאריך כניסה</label>
                    <select value={form.entryDate} onChange={set('entryDate')} style={inp}>
                      {ENTRY_OPTIONS.map(e => <option key={e} value={e}>{e || 'לא צוין'}</option>)}
                    </select>
                  </div>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>ארנונה ₪/חודש</label><input placeholder="450" value={form.propertyTax} onChange={set('propertyTax')} style={inp}/></div>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>ועד בית ₪/חודש</label><input placeholder="200" value={form.houseCommittee} onChange={set('houseCommittee')} style={inp}/></div>
                </>}
                {form.category === 'land' && <>
                  <div>
                    <label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>גוש (GovMap)</label>
                    <input placeholder="40095" value={form.gush} onChange={set('gush')} style={{ ...inp, direction:'ltr' }}/>
                  </div>
                  <div>
                    <label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>חלקה (GovMap)</label>
                    <input placeholder="13" value={form.helka} onChange={set('helka')} style={{ ...inp, direction:'ltr' }}/>
                  </div>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>דונם</label><input placeholder="2.5" value={form.dunams} onChange={set('dunams')} style={inp}/></div>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>שטח מ"ר</label><input placeholder="2500" value={form.size} onChange={set('size')} style={inp}/></div>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>ייעוד</label><input placeholder="מגורים / חקלאי / מסחרי" value={form.zoning} onChange={set('zoning')} style={inp}/></div>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>זכויות בנייה</label><input placeholder="25% / 6 קומות" value={form.buildingRights} onChange={set('buildingRights')} style={inp}/></div>
                </>}
                {form.category === 'projects' && <>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>שטח בנוי מ"ר</label><input placeholder="350" value={form.size} onChange={set('size')} style={inp} title='השטח הבנוי, בלי המגרש והמרפסות (לחישוב מחיר למ"ר)'/></div>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>שטח המגרש (מ"ר)</label><input placeholder="500" inputMode="decimal" value={form.plotSqm || ''} onChange={set('plotSqm')} style={inp}/></div>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>מרפסות (מ"ר)</label><input placeholder="20" inputMode="decimal" value={form.balconySqm || ''} onChange={set('balconySqm')} style={inp} title='מופיע במודעה ונספר בחצי במחיר למ"ר'/></div>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>קומות</label><input placeholder="3" value={form.totalFloors} onChange={set('totalFloors')} style={inp}/></div>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>ייעוד</label><input placeholder="מגורים / מסחרי" value={form.zoning} onChange={set('zoning')} style={inp}/></div>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>זכויות בנייה</label><input placeholder={'40% / 1200 מ"ר'} value={form.buildingRights} onChange={set('buildingRights')} style={inp}/></div>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>שנת בנייה / צפי</label><input placeholder="2026" value={form.buildYear} onChange={set('buildYear')} style={inp}/></div>
                  <div>
                    <label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>כיוון</label>
                    <select value={form.direction} onChange={set('direction')} style={inp}>
                      {['','מזרח','מערב','צפון','דרום','מזרח-צפון','מערב-דרום'].map(d => <option key={d} value={d}>{d || 'לא צוין'}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>תאריך כניסה</label>
                    <select value={form.entryDate} onChange={set('entryDate')} style={inp}>
                      {ENTRY_OPTIONS.map(e => <option key={e} value={e}>{e || 'לא צוין'}</option>)}
                    </select>
                  </div>
                </>}
                {form.category === 'commercial' && <>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>שטח מ"ר</label><input placeholder='150' value={form.size} onChange={set('size')} style={inp}/></div>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>קומה</label><input placeholder='2' value={form.floor} onChange={set('floor')} style={inp}/></div>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>קומות בבניין</label><input placeholder='8' value={form.totalFloors} onChange={set('totalFloors')} style={inp}/></div>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>מספר חניות</label><input placeholder='2' value={form.parkingCount} onChange={set('parkingCount')} style={inp}/></div>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>שנת בנייה</label><input placeholder='2010' value={form.buildYear} onChange={set('buildYear')} style={inp}/></div>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>שכ"ד שנתי ₪</label><input placeholder='120000' value={form.annualRent} onChange={set('annualRent')} style={inp}/></div>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>תפוסה (%)</label><input placeholder='100' value={form.occupancyRate} onChange={set('occupancyRate')} style={inp}/></div>
                  <div><label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>ייעוד</label><input placeholder='משרד / מסחר / תעשייה' value={form.zoning} onChange={set('zoning')} style={inp}/></div>
                  <div>
                    <label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>תאריך כניסה</label>
                    <select value={form.entryDate} onChange={set('entryDate')} style={inp}>
                      {ENTRY_OPTIONS.map(e => <option key={e} value={e}>{e || 'לא צוין'}</option>)}
                    </select>
                  </div>
                </>}
              </div>

              </FormSection>

              <FormSection id="amenities" title="מתקנים ותוספות">
              {/* Amenities */}
              {form.category !== 'land' && (
                <div style={{ marginBottom:14 }}>
                  <div style={{ fontSize:10, color:`${C.cream}55`, marginBottom:8, fontWeight:700, letterSpacing:'.05em', textTransform:'uppercase' }}>מה יש בנכס</div>
                  <div className="prop-chk-grid" style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(130px,1fr))', gap:8, padding:'10px 12px', background:'rgba(var(--ov),.02)', borderRadius:8, border:`1px solid ${C.purple}15` }}>
                    {chk('elevator','מעלית')} {chk('accessible','גישה לנכים')}
                    {chk('tornadoAC','מזגן טורנדו')} {chk('airCon','מיזוג')}
                    {chk('balcony','מרפסת')} {chk('storage','מחסן')}
                    {chk('parking','חניה')} {chk('pool','בריכה')}
                    {chk('garden','גינה')} {chk('safeRoom','ממ"ד')}
                    {chk('solarBoiler','דוד שמש')} {chk('bars','סורגים')}
                    {form.category === 'commercial' && <>
                      {chk('cameras','מצלמות אבטחה')} {chk('alarm','אזעקה')}
                      {chk('conferenceRoom','חדר ישיבות')} {chk('kitchenette','מטבחון')}
                      {chk('openSpace','מרחב פתוח')} {chk('loadingDock','רציף פריקה')}
                      {chk('wifi','אינטרנט מהיר')}
                      {chk('commRoom','חדר תקשורת')} {chk('mamak','ממק')}
                    </>}
                    {['apartments','rentals'].includes(form.category) && <>{chk('furnished','מרוהט')} {chk('renovated','משופץ')}</>}
                  </div>
                </div>
              )}

              </FormSection>

              <FormSection id="price" title="מחיר וסטטוס">
              {/* Price + status */}
              <div className="admin-form-grid" style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0 14px' }}>
                <div>
                  <label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>מחיר (₪)</label>
                  <input placeholder="3500000" value={form.price} onChange={set('price')} style={inp}/>
                </div>
                <div>
                  <label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>סטטוס</label>
                  <select value={form.status} onChange={set('status')} style={inp}>
                    {['בשיווק','זמין','בבדיקה','נמכר','הושכר'].map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>
              </div>
              <div style={{ display:'flex', gap:20, marginBottom:14, paddingTop:4 }}>
                {chk('exclusive','בלעדיות')} {chk('priceNegotiable','מחיר גמיש')} {chk('hidePriceDrop','לא להציג באתר שהמחיר ירד')} {['נמכר','הושכר'].includes(form.status) && chk('showSold', `להציג באתר עם תווית ״${form.status}״`)}
              </div>

              </FormSection>

              <FormSection id="desc" title="תיאור שיווקי">
              {/* Description */}
              <div style={{ marginBottom:14 }}>
                <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:4 }}>
                  <label style={{ fontSize:11, color:`${C.cream}70`, fontWeight:600 }}>תיאור הנכס</label>
                  <span style={{ display:'inline-flex', alignItems:'center', gap:8 }}>
                  <SmartVoiceInput value={form.description || ''} onChange={v => setForm(f => ({ ...f, description: v }))} contextType="property" lang={lang} size="sm" hint={[form.title, form.location].filter(Boolean).join(', ')}/>
                  <button onClick={rewriteWithAI} disabled={aiLoading}
                    style={{ display:'flex', alignItems:'center', gap:5, padding:'4px 12px', background: aiLoading ? 'rgba(var(--brand-rgb),.2)' : `${C.purple}22`, border:`1px solid ${C.purple}55`, borderRadius:6, color:C.purple, fontSize:10, fontWeight:700, cursor: aiLoading ? 'not-allowed' : 'pointer', fontFamily:'inherit', transition:'var(--tr-fast, all .15s)', letterSpacing:'.03em' }}
                    onMouseEnter={e => { if (!aiLoading) e.currentTarget.style.background = `${C.purple}38` }}
                    onMouseLeave={e => { if (!aiLoading) e.currentTarget.style.background = `${C.purple}22` }}>
                    {aiLoading ? '✦ מייצר...' : '✦ שכתוב עם AI'}
                  </button>
                  </span>
                </div>
                <textarea rows={4} value={form.description} onChange={set('description')} style={{ ...inp, resize:'vertical', marginBottom:0 }} placeholder="תיאור מלא של הנכס, יתרונות, מאפיינים..."/>
                {aiError && <div style={{ color:'#B4453F', fontSize:11, marginTop:4 }}>{aiError}</div>}
              </div>

              </FormSection>

              <FormSection id="links" title="קישורים, מפה וסרטונים">
              {/* Links row */}
              <div className="admin-form-grid" style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0 14px', marginBottom:0 }}>
                <div style={{ marginBottom:14 }}>
                  <label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>לינק לדף נחיתה</label>
                  <input placeholder="https://..." value={form.landingPageUrl||''} onChange={set('landingPageUrl')} style={inp}/>
                </div>
                <div style={{ marginBottom:14 }}>
                  <label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>לינק גוגל מאפ</label>
                  <input placeholder="https://maps.google.com/..." value={form.mapsUrl||''} onChange={set('mapsUrl')} style={inp}/>
                  {form.mapsUrl && toMapsEmbed(form.mapsUrl) && (
                    <div style={{ marginTop:8, borderRadius:8, overflow:'hidden', height:160, border:'1px solid rgba(var(--brand-rgb),.2)' }}>
                      <iframe src={toMapsEmbed(form.mapsUrl)} width="100%" height="100%" style={{ border:'none', display:'block' }} allowFullScreen loading="lazy" referrerPolicy="no-referrer-when-downgrade" title="מיקום הנכס"/>
                    </div>
                  )}
                </div>
                <div style={{ marginBottom:14, gridColumn:'1/-1' }}>
                  <label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:4, fontWeight:600 }}>לינק סרטון (YouTube / Cloudinary)</label>
                  <input placeholder="https://www.youtube.com/watch?v=... או https://res.cloudinary.com/..." value={form.videoUrl||''} onChange={set('videoUrl')} style={inp}/>
                  <label style={{ display:'flex', alignItems:'center', gap:8, marginTop:8, cursor:'pointer', userSelect:'none' }}>
                    <input type="checkbox" checked={form.videoAutoplay||false} onChange={set('videoAutoplay')} style={{ width:14, height:14, cursor:'pointer', accentColor:C.purple }}/>
                    <span style={{ fontSize:11, color:`${C.cream}70`, fontWeight:600 }}>השמעה אוטומטית ללא כפתור פליי (Autoplay)</span>
                  </label>
                </div>
              </div>

              </FormSection>

              <FormSection id="media" title="תמונות ולוגו">
              {/* Images */}
              <div style={{ marginBottom:14 }}>
                <label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:8, fontWeight:600 }}>תמונות</label>
                <ImageUpload images={form.images} onChange={setImg}/>
              </div>

              {/* Project Logo */}
              <div style={{ marginBottom:14, background:'rgba(var(--brand-rgb),.06)', border:`1px solid ${C.purple}20`, borderRadius:10, padding:'14px 16px' }}>
                <label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:10, fontWeight:600 }}>
                  לוגו הפרויקט <span style={{ color:`${C.cream}44`, fontWeight:400 }}>— יוצג מתחת לגלריית התמונות</span>
                </label>
                <LogoUpload logo={form.logo || ''} onChange={v => setForm(f => ({ ...f, logo: v }))}/>
              </div>

              </FormSection>

            </QuickFormDrawer>

            {/* The properties: a gallery (a click opens the property for editing), or the site-order list (drag to reorder) */}
            <div ref={propListRef}>
              {propView === 'gallery' ? (
                <PropertyGallery list={orderedProps} siteList={siteList} categories={CATEGORIES} statuses={PM_STATUS}
                  thumbImg={thumbImg} imgFallback={imgFallback} lang={lang}
                  onEdit={editProp} onQuickEdit={startEdit}
                  publish={publish} unpublish={unpublish} setStatus={setStatus} dup={dup} del={del} onTop={topProp}
                  refreshOne={refreshOneFromServer} bulkPatch={bulkPatch} bulkDelete={bulkDelete} onMarketing={p => setMktId(String(p.id))}
                  onNew={() => { if (standalone) { try { localStorage.removeItem('afik_wizard_draft') } catch {}; setWizardOpen(true) } else { onClose(); setTimeout(() => document.dispatchEvent(new CustomEvent('afik:openWizard')), 100) } }}/>
              ) : (
              <PropertyManagerList C={C} list={filteredList} publishedList={publishedList} draftList={draftList}
                listTab={listTab} setListTab={setListTab} listCat={listCat} setListCat={setListCat}
                onMove={moveProp} onStep={stepProp} onTop={topProp}
                publish={publish} unpublish={unpublish} setStatus={setStatus} dup={dup} del={del}
                onEdit={editProp}
                refreshOne={refreshOneFromServer} bulkPatch={bulkPatch} bulkDelete={bulkDelete} note={orderNote}/>
              )}
            </div>
          </>
        )}

        {tab==='analytics' && <AnalyticsDashboard leads={leads}/>}
        {tab==='supermetrics' && (
          <Suspense fallback={<AdminTabLoader label="טוען ביצועים…"/>}>
            <SupermetricsTab C={C} lang={lang}/>
          </Suspense>
        )}
        {tab==='sellers' && (
          <div style={{ height:'100%', minHeight:'calc(100vh - 180px)' }}>
            <Suspense fallback={<AdminTabLoader label="טוען נכסים שנקלטו…"/>}>
              <SellerSubmissionsTab C={C} onOpenWizard={openWizardFromIntake} onChanged={() => { fetch('/api/seller-form?action=stats', { headers: { Authorization: `Bearer ${adminToken()}` } }).then(r => r.json()).then(d => d?.ok && setIntakeStats(d)).catch(() => {}) }}/>
            </Suspense>
          </div>
        )}
        {tab==='seo' && (
          <Suspense fallback={<AdminTabLoader label="טוען את מסך ה-SEO…"/>}>
            <SeoTab lang={lang} leads={leads}/>
          </Suspense>
        )}
        {tab==='behind' && (
          <Suspense fallback={<AdminTabLoader label="טוען את מה שקורה מאחורי הקלעים…"/>}>
            <BehindTab lang={lang} leads={leads} setTab={setTab}/>
          </Suspense>
        )}
        {tab==='connections' && (
          <Suspense fallback={<AdminTabLoader label="בודקים את החיבורים…"/>}>
            <ConnectionsTab/>
          </Suspense>
        )}
        {tab==='market' && <Suspense fallback={<AdminTabLoader label="טוען את המרקטפלייס…"/>}><MarketTab/></Suspense>}
        {tab==='ads' && (
          <Suspense fallback={<AdminTabLoader label="טוען את המודעות…"/>}>
            <AdsTab onOpenMarketing={id => setMktId(String(id))}/>
            {mktId && <MarketingCenter propertyId={mktId} onClose={() => setMktId(null)}
              onApplySite={async patch => { const cur = properties.find(x => String(x.id) === mktId); if (!cur) throw new Error('הנכס לא נמצא ברשימה'); const next = { ...cur, ...patch, updatedAt: new Date().toISOString() }; setProperties(list => list.map(x => (String(x.id) === mktId ? next : x))); await savePropSilent(next) }}
              onPublishSite={() => publish(isNaN(+mktId) ? mktId : +mktId)} onHideSite={() => unpublish(isNaN(+mktId) ? mktId : +mktId)}
              onEditProperty={() => { const cur = properties.find(x => String(x.id) === mktId); if (cur) { setMktId(null); editProp(cur) } }}/>}
          </Suspense>
        )}
        {tab==='waleads' && (
          <Suspense fallback={<AdminTabLoader label="טוען את הלידים מהוואטסאפ…"/>}>
            <WaIntelTab onOpenChat={c => { setInitialChatLead({ id: c.leadId || `wa:${c.phone}`, name: c.name, phone: c.phone }); setTab('chats') }} onOpenLead={id => { if (leads.some(x => String(x.id) === String(id))) setReminderCardId(String(id)); else window.open(`/admin-panel/leads?lead=${encodeURIComponent(id)}`, '_blank') }}/>
          </Suspense>
        )}
        {tab==='assets' && (
          <Suspense fallback={<AdminTabLoader label="טוען את ספריית המדיה…"/>}>
            <AssetLibraryTab/>
          </Suspense>
        )}
        {tab==='media' && (
          <Suspense fallback={<AdminTabLoader label="טוען את תמונות האתר…"/>}>
            <MediaLibraryTab lang={lang} properties={properties} onReplacePropertyPhoto={replacePropertyPhoto}/>
          </Suspense>
        )}
        {tab==='social' && (
          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
            <Suspense fallback={<AdminTabLoader label="טוען את תיבת ההודעות…"/>}>
              <SocialInboxTab lang={lang} onUpdateLead={updateLead} onUpdateStatus={updateLeadStatus} stageLabels={stageLabels} onOpenChat={c => { setInitialChatLead({ id: c.leadId || `wa:${c.phone}`, name: c.name, phone: c.phone }); setTab('chats') }} onOpenLead={id => { if (leads.some(x => String(x.id) === String(id))) setReminderCardId(String(id)); else window.open(`/admin-panel/leads?lead=${encodeURIComponent(id)}`, '_blank') }}/>
            </Suspense>
          </div>
        )}
        {tab==='studio' && (
          <Suspense fallback={<AdminTabLoader label="טוען את סטודיו הווידאו…"/>}>
            <VideoStudioTab lang={lang} properties={properties}/>
          </Suspense>
        )}
        {tab==='bookings' && (
          <Suspense fallback={<AdminTabLoader label="טוען תיאום פגישות…"/>}>
            <BookingAdminTab lang={lang} leads={leads}/>
          </Suspense>
        )}
        {tab==='docs' && (
          <Suspense fallback={<AdminTabLoader label="טוען מסמכים וחתימות…"/>}>
            <DocumentsTab lang={lang} leads={leads} properties={orderedProps} standalone={standalone} initialLeadId={docsLeadId.split('#')[0]} initialProject={docsProject.split('#')[0]} initialPropertyId={docsPropId.split('#')[0]} key={docsLeadId + '|' + docsProject + '|' + docsPropId}
              onOpenLead={id => { if (leads.some(x => String(x.id) === String(id))) setReminderCardId(String(id)); else window.open(`/admin-panel/leads?lead=${encodeURIComponent(id)}`, '_blank') }}/>
          </Suspense>
        )}
        {tab==='content' && (
          <Suspense fallback={<AdminTabLoader label="טוען את עורך התוכן…"/>}>
            <ContentEditorTab lang={lang}/>
          </Suspense>
        )}
        {tab==='team' && (isMainAdmin ? <Suspense fallback={<AdminTabLoader label="טוען את הצוות…"/>}><TeamUsersTab/></Suspense> : <div style={{ padding:40, textAlign:'center', color:'var(--au-text3)' }}>ניהול המשתמשים פתוח רק למנהל הראשי.</div>)}

        {tab==='counters' && (
          <>
            {/* ── Header bar with sync status ── */}
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:24, padding:'14px 18px', background:'rgba(var(--brand-rgb),.06)', borderRadius:12, border:'1px solid rgba(var(--brand-rgb),.12)' }}>
              <div>
                <div style={{ fontSize:15, fontWeight:800, color:C.cream, marginBottom:3 }}>נתוני האתר — עריכה חיה</div>
                <div style={{ fontSize:11, color:`${C.cream}44`, display:'flex', alignItems:'center', gap:6 }}>
                  <span style={{ width:6, height:6, borderRadius:'50%', background: countersSaving ? '#C9A54A' : countersSaved ? '#2F8A5F' : countersError ? '#B4453F' : `${C.purple}88`, display:'inline-block', transition:'var(--tr-ui, all .3s)' }}/>
                  {countersSaving && 'שומר...'}
                  {!countersSaving && countersSaved && `נשמר ב-${countersSavedAt?.toLocaleTimeString('he-IL',{hour:'2-digit',minute:'2-digit'})}`}
                  {!countersSaving && !countersSaved && !countersError && (countersSavedAt ? `עודכן לאחרונה ${countersSavedAt.toLocaleTimeString('he-IL',{hour:'2-digit',minute:'2-digit'})}` : 'שמור כדי לסנכרן עם Supabase + Render')}
                  {countersError && <span style={{ color:'#B4453F' }}>{countersError}</span>}
                </div>
              </div>
              <button onClick={saveCounters} disabled={countersSaving}
                style={{ padding:'10px 26px', background: countersSaved ? 'rgba(47,138,95,.15)' : C.purple, border: countersSaved ? '1px solid rgba(47,138,95,.4)' : 'none', borderRadius:9, color: countersSaved ? '#2F8A5F' : '#fff', fontWeight:700, fontSize:13, cursor: countersSaving ? 'not-allowed' : 'pointer', fontFamily:'inherit', transition:'var(--tr-ui, all .25s)', display:'flex', alignItems:'center', gap:8, opacity: countersSaving ? .7 : 1, boxShadow: countersSaved ? 'none' : `0 4px 18px ${C.purple}44`, whiteSpace:'nowrap' }}>
                {countersSaving ? 'שומר...' : countersSaved ? 'נשמר' : 'שמור שינויים'}
              </button>
            </div>

            {/* ── Main stats ── */}
            <div style={{ marginBottom:28 }}>
              <div style={{ fontSize:11, fontWeight:700, color:C.purple, letterSpacing:'2px', textTransform:'uppercase', marginBottom:14, opacity:.8 }}>מונים ראשיים — מוצגים בדף הבית</div>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
                {stats.map((s, i) => (
                  <div key={s.key} style={{ background:'rgba(var(--ov),.03)', borderRadius:12, padding:'16px 18px', border:`1px solid ${C.purple}18`, transition:'border-color .2s' }}
                    onFocus={e => e.currentTarget.style.borderColor=`${C.purple}44`}
                    onBlur={e => e.currentTarget.style.borderColor=`${C.purple}18`}>
                    {/* Preview badge */}
                    <div style={{ fontSize:22, fontWeight:900, color:C.green, fontFamily:'monospace', marginBottom:4, lineHeight:1 }}>
                      {s.value.toLocaleString()}{s.suffix}
                    </div>
                    <div style={{ fontSize:11, color:`${C.cream}55`, marginBottom:12, fontWeight:500 }}>{s.label}</div>
                    <div style={{ display:'flex', gap:8 }}>
                      <div style={{ flex:2 }}>
                        <div style={{ fontSize:10, color:`${C.cream}44`, marginBottom:4, fontWeight:600 }}>ערך</div>
                        <input type="number" value={s.value}
                          onChange={e => setStats(prev => prev.map((x,j) => j===i ? {...x,value:Number(e.target.value)} : x))}
                          style={{ width:'100%', padding:'9px 10px', background:'rgba(var(--ov),.06)', border:`1px solid ${C.green}33`, borderRadius:7, color:C.green, fontSize:15, fontWeight:800, fontFamily:'monospace', outline:'none', textAlign:'center', boxSizing:'border-box' }}/>
                      </div>
                      <div style={{ flex:3 }}>
                        <div style={{ fontSize:10, color:`${C.cream}44`, marginBottom:4, fontWeight:600 }}>תווית</div>
                        <input type="text" value={s.label}
                          onChange={e => setStats(prev => prev.map((x,j) => j===i ? {...x,label:e.target.value} : x))}
                          style={{ width:'100%', padding:'9px 10px', background:'rgba(var(--ov),.06)', border:`1px solid ${C.purple}22`, borderRadius:7, color:`${C.cream}CC`, fontSize:12, fontFamily:'inherit', outline:'none', textAlign:'right', boxSizing:'border-box' }}/>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* ── Sharon cities ── */}
            <div style={{ marginBottom:20 }}>
              <div style={{ fontSize:11, fontWeight:700, color:C.purple, letterSpacing:'2px', textTransform:'uppercase', marginBottom:14, opacity:.8 }}>בלעדיות בשרון — מוצג בסקשן הסיפור</div>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
                {sharon.map((s, i) => (
                  <div key={s.city} style={{ background:'rgba(var(--ov),.03)', borderRadius:12, padding:'16px 18px', border:`1px solid ${C.purple}18` }}>
                    <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:12 }}>
                      <div style={{ width:7, height:7, borderRadius:'50%', background:C.green, opacity:.7 }}/>
                      <span style={{ fontSize:13, color:C.cream, fontWeight:800 }}>{s.city}</span>
                      <span style={{ marginRight:'auto', fontSize:20, fontWeight:900, color:C.green, fontFamily:'monospace' }}>{s.count}</span>
                    </div>
                    <div style={{ display:'flex', gap:8 }}>
                      <div style={{ flex:1 }}>
                        <div style={{ fontSize:10, color:`${C.cream}44`, marginBottom:4, fontWeight:600 }}>כמות</div>
                        <input type="number" value={s.count}
                          onChange={e => setSharon(prev => prev.map((x,j) => j===i ? {...x,count:Number(e.target.value)} : x))}
                          style={{ width:'100%', padding:'8px 10px', background:'rgba(var(--ov),.06)', border:`1px solid ${C.green}33`, borderRadius:7, color:C.green, fontSize:15, fontWeight:800, fontFamily:'monospace', outline:'none', textAlign:'center', boxSizing:'border-box' }}/>
                      </div>
                      <div style={{ flex:2 }}>
                        <div style={{ fontSize:10, color:`${C.cream}44`, marginBottom:4, fontWeight:600 }}>תווית</div>
                        <input type="text" value={s.type}
                          onChange={e => setSharon(prev => prev.map((x,j) => j===i ? {...x,type:e.target.value} : x))}
                          style={{ width:'100%', padding:'8px 10px', background:'rgba(var(--ov),.06)', border:`1px solid ${C.purple}22`, borderRadius:7, color:`${C.cream}CC`, fontSize:12, fontFamily:'inherit', outline:'none', textAlign:'right', boxSizing:'border-box' }}/>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* ── Info banner ── */}
            <div style={{ padding:'12px 16px', background:`${C.purple}08`, border:`1px solid ${C.purple}18`, borderRadius:10, display:'flex', gap:10, alignItems:'flex-start' }}>
              <FaChartBar size={13} style={{ color:C.purple, marginTop:2, flexShrink:0 }}/>
              <div style={{ fontSize:12, color:`${C.cream}66`, lineHeight:1.7 }}>
                שמירה שולחת את הנתונים ל-<strong style={{ color:C.purple }}>Render + Supabase</strong> ומעדכנת את האתר מיד. שינויים בשדות נשמרים גם אוטומטית תוך 2 שניות (auto-save).
              </div>
            </div>
          </>
        )}

        {tab==='leads' && (
          <div className="admin-board-dark" style={{ position:'absolute', inset:0, overflow:'hidden' }}>
            {leadsSyncError && (
              <div role="alert" style={{ position:'absolute', top:10, left:'50%', transform:'translateX(-50%)', zIndex:30, display:'flex', alignItems:'center', gap:10, padding:'9px 14px', borderRadius:10, background:'rgba(180,69,63,.14)', border:'1px solid rgba(180,69,63,.5)', color:'#FF9A9A', fontSize:12.5, fontWeight:600, boxShadow:'0 8px 24px rgba(0,0,0,.35)', maxWidth:'92%' }}>
                <BIcon name="alert" size={15}/>{leadsSyncError}
                <button onClick={() => { leadsFullSynced.current = false; syncLeadsFromServer() }} style={{ padding:'5px 10px', borderRadius:7, border:'1px solid rgba(180,69,63,.5)', background:'rgba(180,69,63,.18)', color:'#FFB3B3', cursor:'pointer', fontFamily:'inherit', fontSize:12, fontWeight:700, minHeight:0 }}>נסה שוב</button>
              </div>
            )}
            <Suspense fallback={<AdminTabLoader label="לידים" />}>
              <LeadsBoard
                leads={leads}
                updateLead={updateLead}
                updateLeadStatus={updateLeadStatus}
                deleteLead={deleteLead}
                addLead={lead => setLeads(prev => { const next = [...prev, lead]; try { localStorage.setItem(LEADS_STORE, JSON.stringify(next)) } catch {} return next })}
                colOrder={colOrder} setColOrder={setColOrder}
                customCols={customCols} setCustomCols={setCustomCols}
                stageLabels={stageLabels} onRenameStage={renameStage}
                onOpenAutomations={() => setTab('automations')} autoPending={autoRun?.suggestions?.length || 0}
                colWidths={colWidths} setColWidths={setColWidths}
                exportCSV={exportCSV}
                syncLeads={syncLeadsFromServer}
                enrichAll={enrichAllLeads}
                enrichLead={enrichLead}
                clearLeads={clearLeads}
                trashedLeads={trashedLeads}
                restoreLead={restoreLead}
                restoreLeads={restoreLeads}
                permanentDeleteLead={permanentDeleteLead}
                leadsSyncing={leadsSyncing}
                isDark={isDark}
                lang={lang}
                onOpenChat={lead => { setInitialChatLead(lead); setTab('chats') }}
              />
            </Suspense>
          </div>
        )}

        {tab==='chats' && (
          <Suspense fallback={<AdminTabLoader label="צ'אטים" />}>
            <GreenAPIChat
              leads={leads}
              lang={lang}
              initialContact={initialChatLead}
              // the lead's card over the chats (the conversation stays where it was, like the inbox)
              onOpenLead={lead => setReminderCardId(String(lead.id))}
              onUpdateLead={updateLead}
              onUpdateStatus={updateLeadStatus}
              stageLabels={stageLabels}
              onLeadAdded={addServerLead}
              onDeleteLead={id => deleteLead(id)}
              onNewMessage={({ contactName, message, phone, id, ts }) => notifyIncoming({ id, phone, text: message || '📎', senderName: contactName, ts })}
              onReadChange={handleChatsRead}
              autoConfig={autoCfg?.config || null}
              onAutoConfigSaved={cfg => setAutoCfg(c => ({ ...(c || {}), config: cfg, storage: 'ok' }))}
            />
          </Suspense>
        )}

        {tab==='automations' && (
          <Suspense fallback={<AdminTabLoader label="טוען אוטומציות…" />}>
            <AutomationsTab C={C} lang={lang} leads={leads} stageLabels={stageLabels}
              config={autoCfg} onConfigSaved={cfg => { setAutoCfg(c => ({ ...(c || {}), config: cfg, storage: 'ok' })); runAutomations() }}
              runResult={autoRun} onRun={runAutomations} running={autoRunning}
              onOpenChat={lead => { setInitialChatLead(lead); setTab('chats') }}
              onRenameLead={(id, name) => updateLead(id, { name })}
              bulkIds={bulkIds} onBulkConsumed={() => setBulkIds(null)}/>
          </Suspense>
        )}

        {tab==='meta' && (
          <Suspense fallback={<AdminTabLoader label="מרכז מטא" />}>
            <MetaLeadsTab C={C} lang={lang} isDark={isDark}
              onNewLead={({ name, campaign }) => {
                if (tab !== 'meta') setMetaNewLeads(v => v + 1)
                addToast(
                  lang === 'en' ? 'New Meta Lead!' : 'ליד חדש ממטא!',
                  (name || (lang === 'en' ? 'Unknown' : 'לא ידוע')) + (campaign ? ' • ' + campaign : ''),
                  'meta', '🎯'
                )
              }}
              onNewMetaMessage={({ leadName, message }) => addToast(
                lang === 'en' ? `Message from ${leadName}` : `הודעה מ-${leadName}`,
                message, 'meta', '💬'
              )}
              stageLabels={stageLabels}
              onCrmStage={async (metaLead, crmLead, stage) => {
                // the Lead Center's pipeline menu: the same move as the leads board (stage log, nurture follow-up,
                // stage automations); a lead not in the CRM yet is copied there first
                updateLeadStatus(await ensureCrmCopy(metaLead, crmLead), stage)
              }}
              onCrmPatch={async (metaLead, crmLead, patch) => {
                // notes and follow-ups written in the Lead Center go to the CRM copy, through the same updateLead as the
                // lead card — so the board, the card and the chats show them at once
                const target = await ensureCrmCopy(metaLead, crmLead)
                const r = await updateLead(target.id, patch)
                return r !== null && r?.ok !== false
              }}
              onLeadRenamed={(metaLead, name) => {
                // the server renamed the CRM copy too; show it now instead of after the next sync
                setLeads(prev => {
                  const next = prev.map(l => (String(l.metaLeadId || l.crm_data?.metaLeadId || '') === String(metaLead.id) ? { ...l, name } : l))
                  try { localStorage.setItem(LEADS_STORE, JSON.stringify(next)) } catch {}
                  return next
                })
              }}
              onSaveToCRM={metaLead => {
                // Every Meta lead is copied into the CRM by the server (lib/meta-crm.js); the button makes sure
                // this one is there now and opens the leads tab, which pulls it in with the next sync
                if (metaLead?.id) {
                  fetch('/api/meta/lead-to-crm', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` }, body: JSON.stringify({ id: metaLead.id }) })
                    .then(r => r.json().catch(() => ({})).then(d => {
                      if (!r.ok || !d.id) addToast(lang === 'en' ? 'Could not add to the CRM' : 'ההוספה ל-CRM נכשלה', d.error || d.skipped || `HTTP ${r.status}`, 'meta', '⚠️')
                    }))
                    .catch(() => {})
                    .finally(() => { leadsFullSynced.current = false; setTimeout(syncLeadsFromServer, 300) })
                }
                setTab('leads')
              }}
              onOpenChat={metaLead => {
                setInitialChatLead({ id: 'meta_' + metaLead.id, name: metaLead.name || '', phone: metaLead.phone || '', email: metaLead.email || '' })
                setTab('chats')
              }}
              crmLeads={leads}
              autoConfig={autoCfg?.config || null}
              onAutoConfigSaved={cfg => setAutoCfg(c => ({ ...(c || {}), config: cfg, storage: 'ok' }))}
              onOpenCard={async (metaLead, crmLead) => {
                // "כרטיס ליד": the CRM lead card over the Lead Center (a lead not in the CRM yet is copied there first)
                const target = await ensureCrmCopy(metaLead, crmLead)
                setCardLeadId(String(target.id)); cardFallback.current = target
              }}
            />
            {cardLeadId && (
              <LeadCardLazy key={cardLeadId} lead={leads.find(l => String(l.id) === cardLeadId) || cardFallback.current}
                onClose={() => setCardLeadId(null)} onUpdate={updateLead} onUpdateStatus={updateLeadStatus} onEnrich={enrichLead}
                onOpenChat={lead => { setCardLeadId(null); setInitialChatLead(lead); setTab('chats') }} lang={lang} stageLabels={stageLabels}/>
            )}
          </Suspense>
        )}

        {false && (() => {
          const sl = chatSearch.toLowerCase()
          const contactList = leads
            .filter(l => l.phone)
            .filter(l => !chatSearch || (l.name||'').toLowerCase().includes(sl) || (l.phone||'').includes(chatSearch))
            .sort((a,b) => {
              const pa = intlPhoneFmt(a.phone), pb = intlPhoneFmt(b.phone)
              const la = chats[pa]?.[chats[pa].length-1]?.created_at || 0
              const lb = chats[pb]?.[chats[pb].length-1]?.created_at || 0
              return new Date(lb) - new Date(la)
            })
          const chatIdx = contactList.findIndex(l => l.id === chatContact?.id)
          const navToContact = t => { setChatContact(t); fetchChats(t.phone) }
          const avatarBg = name => { const colors=['#D9626E','#AA7DE0','#3A8FC7','#E08C3A','#3BAF7E','#C2497E','#5C8AE0']; return colors[(name?.charCodeAt(0)||65)%colors.length] }
          const chatPhone = chatContact ? intlPhoneFmt(chatContact.phone) : null
          const msgs = chatPhone ? (chats[chatPhone]||[]) : []

          const fmtMsgDate = ds => {
            const d = new Date(ds), tod = new Date(); tod.setHours(0,0,0,0)
            const yes = new Date(tod); yes.setDate(yes.getDate()-1)
            const md = new Date(d); md.setHours(0,0,0,0)
            if (md.getTime()===tod.getTime()) return lang==='en'?'TODAY':'היום'
            if (md.getTime()===yes.getTime()) return lang==='en'?'YESTERDAY':'אתמול'
            return d.toLocaleDateString('he-IL',{day:'numeric',month:'numeric',year:'2-digit'})
          }
          const fmtTime = ds => new Date(ds).toLocaleTimeString('he-IL',{hour:'2-digit',minute:'2-digit'})
          const fmtSidebarTime = ds => {
            const d = new Date(ds), tod = new Date(); tod.setHours(0,0,0,0)
            const md = new Date(d); md.setHours(0,0,0,0)
            return md.getTime()===tod.getTime() ? fmtTime(ds) : d.toLocaleDateString('he-IL',{day:'numeric',month:'numeric'})
          }

          const WA = { bg:'#0B141A', sidebar:'#111B21', header:'#202C33', divider:'#2A3942', incoming:'#1F2C33', outgoing:'#005C4B', text:'#E9EDEF', sub:'#8696A0', tick:'#53BDEB' }

          const startNewChat = () => {
            const raw = newChatPhone.trim()
            if (!raw) return
            const p = (raw.replace(/D/g,'').startsWith('972') ? raw.replace(/D/g,'') : '972' + raw.replace(/D/g,'').replace(/^0/,''))
            if (!p || p.length < 11) { alert('מספר לא תקין'); return }
            setNewChatOpen(false); setNewChatPhone('')
            const fake = { id:'new-'+p, name: p, phone: p }
            setChatContact(fake); fetchChats(p)
          }

          const statusColor = chatStatus==='authorized'?'#2F8A5F':chatStatus==='notAuthorized'?'#B8693A':chatStatus==='error'?'#B4453F':'#8696A0'
          const statusLabel = chatStatus==='authorized'?'מחובר':chatStatus==='notAuthorized'?'לא מורשה':chatStatus==='error'?'שגיאה':chatStatus==='notConfigured'?'לא מוגדר':'...'

          return (
            <>
            {newChatOpen && (
              <div style={{ position:'fixed', inset:0, zIndex:10000, background:'rgba(0,0,0,.7)', display:'flex', alignItems:'center', justifyContent:'center' }}
                onClick={e => e.target===e.currentTarget && setNewChatOpen(false)}>
                <div style={{ background:WA.header, borderRadius:12, padding:28, width:340, direction:'rtl', boxShadow:'0 20px 60px rgba(0,0,0,.6)' }}>
                  <div style={{ fontSize:16, fontWeight:700, color:WA.text, marginBottom:18 }}>שיחה חדשה</div>
                  <div style={{ fontSize:12, color:WA.sub, marginBottom:10 }}>הכנס מספר טלפון</div>
                  <input autoFocus value={newChatPhone} onChange={e=>setNewChatPhone(e.target.value)}
                    onKeyDown={e=>e.key==='Enter'&&startNewChat()}
                    placeholder="05XXXXXXXX"
                    style={{ width:'100%', padding:'11px 14px', background:WA.sidebar, border:'none', borderRadius:8, color:WA.text, fontSize:14, fontFamily:'inherit', outline:'none', direction:'ltr', marginBottom:16, boxSizing:'border-box' }}/>
                  <div style={{ display:'flex', gap:10 }}>
                    <button onClick={startNewChat} style={{ flex:1, padding:'11px 0', background:'#00A884', border:'none', borderRadius:8, color:'#fff', fontSize:14, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>התחל שיחה</button>
                    <button onClick={()=>setNewChatOpen(false)} style={{ flex:1, padding:'11px 0', background:WA.sidebar, border:'none', borderRadius:8, color:WA.sub, fontSize:14, cursor:'pointer', fontFamily:'inherit' }}>ביטול</button>
                  </div>
                </div>
              </div>
            )}
            <div style={{ background:'#1A2329', borderBottom:`1px solid ${WA.divider}`, padding:'6px 20px', display:'flex', alignItems:'center', gap:10, flexShrink:0, direction:'rtl', fontSize:12 }}>
              <span style={{ width:8, height:8, borderRadius:'50%', background:statusColor, boxShadow:`0 0 6px ${statusColor}99`, display:'inline-block', flexShrink:0 }}/>
              <span style={{ color:'rgba(233,237,239,.6)', fontWeight:500 }}>Green API {statusLabel}</span>
              <span style={{ color:'rgba(233,237,239,.28)', marginRight:'auto' }}>afik.hanahal@gmail.com</span>
            </div>
            <div style={{ display:'flex', flex:1, height:0, minHeight:0, direction:'rtl', overflow:'hidden' }}>

              {/* ── SIDEBAR ────────────────────────────────────────── */}
              <div style={{ width:330, flexShrink:0, display:'flex', flexDirection:'column', background:WA.sidebar, borderLeft:`1px solid ${WA.divider}` }}>

                {/* Sidebar top bar */}
                <div style={{ padding:'10px 16px', background:WA.header, display:'flex', alignItems:'center', gap:10, flexShrink:0 }}>
                  <div style={{ width:40, height:40, borderRadius:'50%', background:'#3A4B54', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                    <FaWhatsapp size={20} style={{ color:'#aebac1' }}/>
                  </div>
                  <div style={{ flex:1, fontWeight:600, fontSize:16, color:WA.text }}>{lang==='en'?'WhatsApp':'WhatsApp'}</div>
                  <button onClick={()=>{ setNewChatOpen(true); setNewChatPhone('') }} title='שיחה חדשה'
                    style={{ width:34, height:34, borderRadius:8, background:'transparent', border:`1px solid ${WA.sub}44`, color:WA.sub, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', fontSize:20, fontWeight:300, transition:'var(--tr-fast, all .15s)', marginLeft:4 }}
                    onMouseEnter={e=>{ e.currentTarget.style.background='#374045'; e.currentTarget.style.color='#fff' }} onMouseLeave={e=>{ e.currentTarget.style.background='transparent'; e.currentTarget.style.color=WA.sub }}>+</button>
                  <button onClick={()=>chatContact&&fetchChats(chatContact.phone)} title={lang==='en'?'Refresh':'רענן'}
                    style={{ width:34, height:34, borderRadius:'50%', background:'transparent', border:'none', color:WA.sub, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', fontSize:18, transition:'background .15s' }}
                    onMouseEnter={e=>e.currentTarget.style.background='#374045'} onMouseLeave={e=>e.currentTarget.style.background='transparent'}>⟳</button>
                </div>

                {/* Search */}
                <div style={{ padding:'8px 10px', background:WA.sidebar, borderBottom:`1px solid ${WA.divider}` }}>
                  <div style={{ position:'relative', display:'flex', alignItems:'center' }}>
                    <span style={{ position:'absolute', right:12, color:WA.sub, pointerEvents:'none', lineHeight:1 }}><BIcon name="search" size={15}/></span>
                    <input value={chatSearch} onChange={e=>setChatSearch(e.target.value)}
                      placeholder={lang==='en'?'Search or start new chat':'חיפוש'}
                      style={{ width:'100%', padding:'9px 38px 9px 14px', background:WA.header, border:'none', borderRadius:9, color:WA.text, fontSize:13, fontFamily:'inherit', outline:'none', boxSizing:'border-box', direction:'rtl' }}/>
                  </div>
                </div>

                {/* Contact list */}
                <div style={{ flex:1, overflowY:'auto' }}>
                  {contactList.length===0 && (
                    <div style={{ padding:28, textAlign:'center', color:WA.sub, fontSize:13, direction:'rtl' }}>
                      {leads.filter(l=>l.phone).length===0
                        ? (lang==='en'?'No leads with phone numbers yet':'אין לידים עם מספר טלפון')
                        : (lang==='en'?'No results':'אין תוצאות')}
                    </div>
                  )}
                  {contactList.map(lead => {
                    const p = intlPhoneFmt(lead.phone)
                    const leadMsgs = chats[p]||[]
                    const lastMsg = leadMsgs[leadMsgs.length-1]
                    const isActive = chatContact?.id===lead.id
                    return (
                      <div key={lead.id}
                        onClick={()=>{ setChatContact(lead); fetchChats(lead.phone) }}
                        style={{ padding:'12px 16px', display:'flex', gap:13, cursor:'pointer', background:isActive?'#2A3942':'transparent', borderBottom:`1px solid ${WA.divider}`, transition:'background .12s', alignItems:'center' }}
                        onMouseEnter={e=>{ if(!isActive) e.currentTarget.style.background='#182229' }}
                        onMouseLeave={e=>{ if(!isActive) e.currentTarget.style.background='transparent' }}>
                        <div style={{ width:48, height:48, borderRadius:'50%', background:avatarBg(lead.name), display:'flex', alignItems:'center', justifyContent:'center', fontSize:20, fontWeight:700, color:'#fff', flexShrink:0 }}>
                          {(lead.name||lead.phone||'?')[0].toUpperCase()}
                        </div>
                        <div style={{ flex:1, minWidth:0, direction:'rtl' }}>
                          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'baseline', marginBottom:3 }}>
                            <div style={{ fontWeight:600, fontSize:15, color:WA.text, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', flex:1 }}>{lead.name||lead.phone}</div>
                            {lastMsg && <div style={{ fontSize:11, color:WA.sub, flexShrink:0, marginRight:10 }}>{fmtSidebarTime(lastMsg.created_at)}</div>}
                          </div>
                          <div style={{ display:'flex', alignItems:'center', gap:4 }}>
                            {lastMsg?.direction==='out' && <span style={{ color:WA.tick, fontSize:13, flexShrink:0, lineHeight:1 }}>✓✓</span>}
                            <div style={{ fontSize:13, color:WA.sub, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>
                              {lastMsg ? lastMsg.message : lead.phone}
                            </div>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* ── CHAT AREA ──────────────────────────────────────── */}
              <div style={{ flex:1, display:'flex', flexDirection:'column', minWidth:0, background:WA.bg }}>
                {chatContact ? (
                  <>
                    {/* Chat header */}
                    <div style={{ padding:'10px 18px', background:WA.header, display:'flex', alignItems:'center', gap:13, flexShrink:0, borderBottom:`1px solid ${WA.divider}` }}>
                      <div style={{ width:42, height:42, borderRadius:'50%', background:avatarBg(chatContact.name), display:'flex', alignItems:'center', justifyContent:'center', fontWeight:700, fontSize:17, color:'#fff', flexShrink:0 }}>
                        {(chatContact.name||chatContact.phone||'?')[0].toUpperCase()}
                      </div>
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ fontWeight:600, fontSize:15, color:WA.text, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{chatContact.name||chatContact.phone}</div>
                        <div style={{ fontSize:12, color:WA.sub, direction:'ltr' }}>{chatContact.phone}</div>
                      </div>
                      <div style={{ display:'flex', gap:2, flexShrink:0 }}>
                        <button onClick={()=>chatIdx>0&&navToContact(contactList[chatIdx-1])} title="ליד קודם"
                          disabled={chatIdx<=0}
                          style={{ width:32, height:32, borderRadius:'50%', background:'transparent', border:'none', color:chatIdx<=0?WA.divider:WA.sub, cursor:chatIdx<=0?'default':'pointer', display:'flex', alignItems:'center', justifyContent:'center', fontSize:17, transition:'background .15s' }}
                          onMouseEnter={e=>{ if(chatIdx>0) e.currentTarget.style.background='#374045' }} onMouseLeave={e=>e.currentTarget.style.background='transparent'}>‹</button>
                        <button onClick={()=>chatIdx<contactList.length-1&&navToContact(contactList[chatIdx+1])} title="ליד הבא"
                          disabled={chatIdx>=contactList.length-1}
                          style={{ width:32, height:32, borderRadius:'50%', background:'transparent', border:'none', color:chatIdx>=contactList.length-1?WA.divider:WA.sub, cursor:chatIdx>=contactList.length-1?'default':'pointer', display:'flex', alignItems:'center', justifyContent:'center', fontSize:17, transition:'background .15s' }}
                          onMouseEnter={e=>{ if(chatIdx<contactList.length-1) e.currentTarget.style.background='#374045' }} onMouseLeave={e=>e.currentTarget.style.background='transparent'}>›</button>
                        {chatContact.phone && (
                          <a href={`tel:${chatContact.phone}`} title={lang==='en'?'Call':'התקשר'}
                            style={{ width:36, height:36, borderRadius:'50%', background:'transparent', color:WA.sub, display:'flex', alignItems:'center', justifyContent:'center', textDecoration:'none', transition:'background .15s' }}
                            onMouseEnter={e=>e.currentTarget.style.background='#374045'} onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
                            <FaPhone size={15}/>
                          </a>
                        )}
                        {chatContact.phone && (
                          <a href={`https://wa.me/${intlPhoneFmt(chatContact.phone)}`} target="_blank" rel="noopener noreferrer" title="WhatsApp Web"
                            style={{ width:36, height:36, borderRadius:'50%', background:'transparent', color:WA.sub, display:'flex', alignItems:'center', justifyContent:'center', textDecoration:'none', transition:'background .15s' }}
                            onMouseEnter={e=>e.currentTarget.style.background='#374045'} onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
                            <FaWhatsapp size={17}/>
                          </a>
                        )}
                        <button onClick={()=>fetchChats(chatContact.phone)} title={lang==='en'?'Refresh':'רענן'}
                          style={{ width:36, height:36, borderRadius:'50%', background:'transparent', border:'none', color:WA.sub, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', fontSize:19, transition:'background .15s' }}
                          onMouseEnter={e=>e.currentTarget.style.background='#374045'} onMouseLeave={e=>e.currentTarget.style.background='transparent'}>⟳</button>
                        <button onClick={()=>setChatContact(null)} title={lang==='en'?'Close':'סגור'}
                          style={{ width:36, height:36, borderRadius:'50%', background:'transparent', border:'none', color:WA.sub, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', fontSize:15, transition:'background .15s' }}
                          onMouseEnter={e=>e.currentTarget.style.background='#374045'} onMouseLeave={e=>e.currentTarget.style.background='transparent'}>✕</button>
                      </div>
                    </div>

                    {/* Messages area */}
                    <div ref={chatScrollRef} style={{ flex:1, overflowY:'auto', padding:'16px 8%', display:'flex', flexDirection:'column', gap:2, backgroundColor:WA.bg, backgroundImage:`url("data:image/svg+xml,%3Csvg width='80' height='80' viewBox='0 0 80 80' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%23ffffff' fill-opacity='0.015' fill-rule='evenodd'%3E%3Cpath d='M50 50c0-5.523 4.477-10 10-10s10 4.477 10 10-4.477 10-10 10c0 5.523-4.477 10-10 10s-10-4.477-10-10 4.477-10 10-10zM10 10c0-5.523 4.477-10 10-10s10 4.477 10 10-4.477 10-10 10c0 5.523-4.477 10-10 10S0 25.523 0 20s4.477-10 10-10zm10 0c5.523 0 10 4.477 10 10h10c0-5.523 4.477-10 10-10V0H20v10z'/%3E%3C/g%3E%3C/svg%3E")` }}>
                      {msgs.length===0 ? (
                        <div style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center', flexDirection:'column', gap:12, color:WA.sub, minHeight:200 }}>
                          <FaWhatsapp size={52} style={{ opacity:.18, color:'#25D366' }}/>
                          <div style={{ fontSize:14, textAlign:'center', direction:'rtl' }}>{lang==='en'?'No messages yet':'אין הודעות עדיין'}</div>
                        </div>
                      ) : (() => {
                        const items = []
                        msgs.forEach((msg,i) => {
                          const isOut = msg.direction==='out'
                          const showDate = i===0 || new Date(msg.created_at).toDateString()!==new Date(msgs[i-1]?.created_at).toDateString()
                          if (showDate) items.push(
                            <div key={`d-${i}`} style={{ display:'flex', justifyContent:'center', margin:'12px 0 8px' }}>
                              <span style={{ fontSize:11.5, color:WA.text, background:'#1F2C33', borderRadius:8, padding:'5px 16px', boxShadow:'0 1px 3px rgba(0,0,0,.35)', fontWeight:500, letterSpacing:.2 }}>
                                {fmtMsgDate(msg.created_at)}
                              </span>
                            </div>
                          )
                          items.push(
                            <div key={msg.id||i} style={{ display:'flex', justifyContent:isOut?'flex-end':'flex-start', marginBottom:1 }}>
                              <div style={{ maxWidth:'65%', minWidth:80, padding:'7px 12px 22px 12px', borderRadius:isOut?'8px 8px 2px 8px':'8px 8px 8px 2px', background:isOut?WA.outgoing:WA.incoming, color:WA.text, fontSize:14.5, lineHeight:1.55, wordBreak:'break-word', boxShadow:'0 1px 2px rgba(0,0,0,.3)', position:'relative' }}>
                                <div style={{ direction:'rtl' }}>{msg.message}</div>
                                <div style={{ position:'absolute', bottom:5, left:10, display:'flex', alignItems:'center', gap:3, direction:'ltr', whiteSpace:'nowrap' }}>
                                  <span style={{ fontSize:11, color:'rgba(233,237,239,.55)' }}>{fmtTime(msg.created_at)}</span>
                                  {isOut && <span style={{ fontSize:15, color:WA.tick, lineHeight:1 }}>✓✓</span>}
                                </div>
                              </div>
                            </div>
                          )
                        })
                        return items
                      })()}
                    </div>

                    {/* Input bar */}
                    <div style={{ padding:'8px 14px', background:WA.header, display:'flex', gap:10, alignItems:'center', flexShrink:0, borderTop:`1px solid ${WA.divider}` }}>
                      <input
                        value={chatInput} onChange={e=>setChatInput(e.target.value)}
                        onKeyDown={e=>{ if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendChatMsg(chatContact)} }}
                        placeholder={lang==='en'?'Type a message':'הקלד הודעה'}
                        disabled={chatSending}
                        style={{ flex:1, padding:'11px 18px', background:'#2A3942', border:'none', borderRadius:24, color:WA.text, fontSize:14, fontFamily:'inherit', outline:'none', direction:'rtl' }}/>
                      <button
                        onClick={()=>sendChatMsg(chatContact)} disabled={chatSending||!chatInput.trim()}
                        style={{ width:46, height:46, borderRadius:'50%', background:chatSending||!chatInput.trim()?'#2A3942':'#00A884', border:'none', color:'#fff', cursor:chatSending||!chatInput.trim()?'not-allowed':'pointer', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, transition:'var(--tr-fast, all .15s)', fontSize:20 }}>
                        {chatSending ? <span style={{ fontSize:13, fontWeight:700 }}>···</span> : <BIcon name="send" size={18} style={{ transform:'scaleX(-1)' }}/>}
                      </button>
                    </div>
                  </>
                ) : (
                  <div style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center', flexDirection:'column', gap:18, color:WA.sub }}>
                    <FaWhatsapp size={88} style={{ opacity:.12, color:'#25D366' }}/>
                    <div style={{ fontSize:22, fontWeight:300, color:'#aebac1', letterSpacing:.5 }}>WhatsApp Web</div>
                    <div style={{ fontSize:13, color:WA.sub, maxWidth:300, textAlign:'center', lineHeight:1.7, direction:'rtl' }}>
                      {lang==='en'
                        ? 'Select a contact to view conversation history and send messages'
                        : 'בחר איש קשר מהרשימה לצפייה בהיסטוריית השיחה ולשליחת הודעות'}
                    </div>
                    <div style={{ width:300, height:1, background:WA.divider, marginTop:6 }}/>
                    <div style={{ fontSize:12, color:WA.sub, display:'flex', alignItems:'center', gap:6 }}>
                      <BIcon name="lock" size={15}/>
                      <span>{lang==='en'?'Messages sent via Green API':'הודעות נשלחות דרך Green API'}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
            </>
          )
        })()}

        {tab==='settings' && (
          <div className="crm-settings">
          <nav className="crm-set-nav" aria-label="סעיפי ההגדרות">
            <div className="crm-set-nav-h">הגדרות</div>
            {[['logo', 'לוגו האתר'], ['govmap', 'מפתח GovMap'], ['email', 'התראות במייל'], ['whatsapp', 'וואטסאפ ללידים'], ['webhook', 'Webhook ל-CRM'], ['metabot', 'בוט וואטסאפ של Meta'], ['metasources', 'חשבונות Meta ומקורות לידים'], ['pixel', 'פיקסל Meta'], ['layers', 'שכבות ומפות GovMap']].map(([id, label]) => (
              <a key={id} href={`#set-${id}`} onClick={e => { e.preventDefault(); document.getElementById(`set-${id}`)?.scrollIntoView({ behavior:'smooth', block:'start' }) }}>{label}</a>
            ))}
          </nav>
          <div style={{ display:'flex', flexDirection:'column', gap:20, minWidth:0 }}>

            {/* ── Settings header with auto-save indicator + save button ── */}
            <div className="crm-save-bar" style={{ display:'flex', alignItems:'center', gap:12, padding:'12px 18px', background:`${C.green}0D`, border:`1px solid ${C.green}28`, borderRadius:12, direction:'rtl', flexWrap:'wrap' }}>
              <span style={{ width:8, height:8, borderRadius:'50%', background:C.green, flexShrink:0 }}/>
              <div style={{ flex:'1 1 220px', minWidth:0 }}>
                <span style={{ fontSize:13, color:C.green, fontWeight:700 }}>שמירה אוטומטית פעילה</span>
                <span className="crm-save-sub" style={{ fontSize:12, color:`${C.cream}99`, marginRight:8 }}>— כל שינוי נשמר מיידית לדפדפן</span>
              </div>
              <button onClick={saveAllSettings}
                style={{ display:'flex', alignItems:'center', gap:7, padding:'8px 20px', background: settingsAllSaved ? `${C.green}22` : `${C.purple}22`, border:`1px solid ${settingsAllSaved ? C.green : `${C.purple}55`}`, borderRadius:9, color: settingsAllSaved ? C.green : C.purple, fontWeight:700, fontSize:13, cursor:'pointer', fontFamily:'inherit', transition:'var(--tr-ui, all .25s)', flexShrink:0 }}>
                {settingsAllSaved ? '✓ כל ההגדרות נשמרו' : <IconText text="💾 שמור הכל" size={15}/>}
              </button>
              <button onClick={onClose}
                style={{ display:'flex', alignItems:'center', gap:6, padding:'8px 16px', background:'rgba(180,69,63,.08)', border:'1px solid rgba(180,69,63,.28)', borderRadius:9, color:'rgba(180,69,63,.8)', fontWeight:700, fontSize:13, cursor:'pointer', fontFamily:'inherit', transition:'var(--tr-ui, all .2s)', flexShrink:0 }}
                onMouseEnter={e=>{ e.currentTarget.style.background='rgba(180,69,63,.2)'; e.currentTarget.style.borderColor='#B4453F'; e.currentTarget.style.color='#B4453F' }}
                onMouseLeave={e=>{ e.currentTarget.style.background='rgba(180,69,63,.08)'; e.currentTarget.style.borderColor='rgba(180,69,63,.28)'; e.currentTarget.style.color='rgba(180,69,63,.8)' }}>
                <FaTimes size={11}/> יציאה
              </button>
            </div>

            {/* ── Logo Size ── */}
            <div className="crm-sec" id="set-logo">
              <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:16 }}>
                <BIcon name="image" size={20} style={{ color:'var(--au-brand-text)' }}/>
                <div>
                  <h3 style={{ fontSize:14, fontWeight:700, color:C.purple, margin:0 }}>{lang==='en'?'Logo Size':'גודל לוגו'}</h3>
                  <div style={{ fontSize:11, color:`${C.cream}55`, marginTop:3 }}>{lang==='en'?'Adjust the navbar logo size':'שנה את גודל הלוגו בסרגל הניווט'}</div>
                </div>
              </div>
              <div style={{ display:'flex', alignItems:'center', gap:20, flexWrap:'wrap' }}>
                {/* Live preview */}
                <div style={{ background:'var(--au-card-solid)', borderRadius:10, padding:'12px 24px', display:'flex', alignItems:'center', justifyContent:'center', border:`1px solid ${C.purple}22`, minWidth:160 }}>
                  <Logo size={logoNavSize}/>
                </div>
                {/* Controls */}
                <div style={{ flex:1, minWidth:200 }}>
                  <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:10 }}>
                    <label style={{ fontSize:11, color:`${C.cream}70`, fontWeight:600, whiteSpace:'nowrap' }}>{lang==='en'?'Size (px):':'גודל (px):'}</label>
                    <input type="number" min={20} max={200} value={logoNavSize}
                      onChange={e => setLogoNavSize(e.target.value)}
                      style={{ width:70, padding:'5px 8px', background:'rgba(var(--ov),.06)', border:`1px solid ${C.purple}33`, borderRadius:7, color:C.cream, fontSize:13, fontFamily:'inherit', outline:'none', textAlign:'center', direction:'ltr' }}/>
                    <span style={{ fontSize:10, color:`${C.cream}40` }}>px</span>
                  </div>
                  <input type="range" min={20} max={200} value={logoNavSize}
                    onChange={e => setLogoNavSize(e.target.value)}
                    style={{ width:'100%', accentColor:C.purple, cursor:'pointer' }}/>
                  <div style={{ display:'flex', justifyContent:'space-between', fontSize:9, color:`${C.cream}30`, marginTop:2 }}>
                    <span>20px</span><span style={{ color:C.purple }}>{logoNavSize}px</span><span>200px</span>
                  </div>
                  <div style={{ display:'flex', gap:6, marginTop:10, flexWrap:'wrap' }}>
                    {[40,55,70,90,110].map(s => (
                      <button key={s} onClick={() => setLogoNavSize(s)}
                        style={{ padding:'4px 10px', borderRadius:6, border:`1px solid ${logoNavSize===s?C.purple:`${C.purple}22`}`, background:logoNavSize===s?`${C.purple}22`:'transparent', color:logoNavSize===s?C.purple:`${C.cream}55`, fontSize:11, fontWeight:logoNavSize===s?700:400, cursor:'pointer', fontFamily:'inherit' }}>
                        {s}px
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* GovMap API Token */}
            <div className="crm-sec" id="set-govmap">
              <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:16 }}>
                <FaMapMarkerAlt size={18} style={{ color:C.purple }}/>
                <div>
                  <h3 style={{ fontSize:14, fontWeight:700, color:C.purple, margin:0 }}>מפתח API של GovMap</h3>
                  <div style={{ fontSize:11, color:`${C.cream}55`, marginTop:3 }}>נדרש להצגת מפות גוש/חלקה בדפי הנכסים</div>
                </div>
              </div>
              <label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:6, fontWeight:600 }}>מפתח API (Token)</label>
              <input
                type="text"
                value={govmapToken}
                onChange={e => {
                  setGovmapToken(e.target.value)
                  clearTimeout(tokenSaveTimer.current)
                  tokenSaveTimer.current = setTimeout(() => {
                    setTokenSaved(true)
                    setSettingsAllSaved(true)
                    setTimeout(() => { setTokenSaved(false); setSettingsAllSaved(false) }, 2500)
                  }, 500)
                }}
                placeholder="הדבק כאן את מפתח ה-API שקיבלת מ-GovMap"
                style={{ ...inp, direction:'ltr', fontFamily:'monospace', fontSize:12, marginBottom:10, border:`1px solid ${tokenSaved ? C.green : `${C.purple}33`}`, transition:'border-color .3s' }}
              />
              <div style={{ display:'flex', gap:8, alignItems:'center', marginBottom:12, flexWrap:'wrap' }}>
                <button
                  onClick={() => { saveAllSettings(); setTokenSaved(true); setTimeout(() => setTokenSaved(false), 2500) }}
                  style={{ padding:'7px 18px', background: tokenSaved ? `${C.green}22` : `${C.purple}22`, border:`1px solid ${tokenSaved ? C.green : `${C.purple}44`}`, borderRadius:8, color: tokenSaved ? C.green : C.purple, fontWeight:700, fontSize:12, cursor:'pointer', fontFamily:'inherit', transition:'var(--tr-ui, all .25s)', display:'flex', alignItems:'center', gap:6 }}>
                  {tokenSaved ? '✓ נשמר' : <IconText text="💾 שמור מפתח" size={15}/>}
                </button>
                <span style={{ fontSize:11, color:`${C.cream}44`, display:'flex', alignItems:'center', gap:5 }}>
                  <span style={{ width:7, height:7, borderRadius:'50%', background: C.green, display:'inline-block', flexShrink:0 }}/>
                  שמירה אוטומטית פעילה
                </span>
                {govmapToken && (
                  <button onClick={() => { setGovmapToken(''); setTokenSaved(false) }} style={{ background:'none', border:'none', color:`${C.cream}44`, cursor:'pointer', fontSize:11, textDecoration:'underline', fontFamily:'inherit', marginRight:'auto' }}>נקה מפתח</button>
                )}
              </div>
              <div style={{ background:`${C.purple}08`, border:`1px solid ${C.purple}22`, borderRadius:8, padding:'12px 14px', fontSize:12, color:`${C.cream}77`, lineHeight:1.8, direction:'rtl' }}>
                <strong style={{ color:C.purple }}>כיצד לקבל מפתח API:</strong><br/>
                1. כנס לאתר <a href="https://www.govmap.gov.il" target="_blank" rel="noopener noreferrer" style={{ color:C.purple }}>govmap.gov.il</a><br/>
                2. פנה לצוות GovMap בבקשה לרישום דומיין ומפתח API<br/>
                3. הזן כאן את המפתח שתקבל<br/>
                <span style={{ color:`${C.cream}44`, fontSize:11 }}>* המפתח נשמר אוטומטית בדפדפן ולא יועלה לשום שרת</span>
              </div>
              {govmapToken && (
                <div style={{ display:'flex', alignItems:'center', gap:8, marginTop:10, fontSize:12 }}>
                  <span style={{ color:C.green, fontWeight:700 }}>✓ מפתח מוגדר</span>
                </div>
              )}
            </div>

            {/* ── Email Notifications ── */}
            <div className="crm-sec" id="set-email">
              <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:16 }}>
                <FaEnvelope size={18} style={{ color:'#EA4335' }}/>
                <div>
                  <h3 style={{ fontSize:14, fontWeight:700, color:C.purple, margin:0 }}>התראות אימייל — ליד חדש</h3>
                  <div style={{ fontSize:11, color:`${C.cream}55`, marginTop:3 }}>
                    נשלח אוטומטית אל <strong style={{ color:C.cream }}>afik.hanahal@gmail.com</strong> בכל פנייה חדשה
                  </div>
                </div>
              </div>

              <div style={{ background:`${C.purple}08`, border:`1px solid ${C.purple}22`, borderRadius:8, padding:'12px 14px', fontSize:12, color:`${C.cream}77`, lineHeight:1.9, direction:'rtl', marginBottom:14 }}>
                <strong style={{ color:C.purple }}>הגדרה נדרשת ב-Vercel (env vars):</strong><br/>
                1. כנס ל-<strong style={{ color:C.cream }}>vercel.com → הפרוייקט שלך → Settings → Environment Variables</strong><br/>
                2. הוסף: <code style={{ background:'rgba(0,0,0,.3)', borderRadius:4, padding:'1px 6px', fontFamily:'monospace', fontSize:11, color:'#EA4335' }}>GMAIL_USER</code> = <code style={{ fontFamily:'monospace', fontSize:11 }}>afik.hanahal@gmail.com</code><br/>
                3. הוסף: <code style={{ background:'rgba(0,0,0,.3)', borderRadius:4, padding:'1px 6px', fontFamily:'monospace', fontSize:11, color:'#EA4335' }}>GMAIL_APP_PASSWORD</code> = סיסמת אפליקציה (16 תווים מ-Google)<br/>
                4. לקבל סיסמת אפליקציה: <strong style={{ color:C.cream }}>Google Account → Security → 2-Step Verification → App Passwords</strong><br/>
                <span style={{ color:`${C.cream}44`, fontSize:11 }}>* לאחר הוספת env vars ב-Vercel — הפרוייקט יעלה מחדש אוטומטית. הכישלון הקודם היה כי ה-vars היו רק ב-Render.</span>
              </div>

              <div style={{ display:'flex', gap:8, alignItems:'center', flexWrap:'wrap' }}>
                <button onClick={testEmail} disabled={emailTesting}
                  style={{ padding:'9px 20px', background:'rgba(234,67,53,.1)', border:'1px solid rgba(234,67,53,.3)', borderRadius:8, color:'#EA4335', fontWeight:700, fontSize:12, cursor:emailTesting?'not-allowed':'pointer', fontFamily:'inherit' }}>
                  <IconText text={emailTesting ? '⟳ שולח...' : '✉ שלח אימייל בדיקה'} size={15}/>
                </button>
                {emailTestResult === 'ok'  && <span style={{ fontSize:12, color:C.green, fontWeight:700 }}>✓ אימייל בדיקה נשלח ל-afik.hanahal@gmail.com</span>}
                {emailTestResult === 'err' && <span style={{ fontSize:12, color:'#B4453F', fontWeight:700 }}>✕ שגיאה — בדוק GMAIL_USER ו-GMAIL_APP_PASSWORD ב-Vercel env vars</span>}
              </div>
            </div>

            {/* WhatsApp Automation */}
            <div className="crm-sec" id="set-whatsapp">
              <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:16 }}>
                <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                  <FaWhatsapp size={18} style={{ color:'#25D366' }}/>
                  <div>
                    <h3 style={{ fontSize:14, fontWeight:700, color:C.purple, margin:0 }}>WhatsApp אוטומציה</h3>
                    <div style={{ fontSize:11, color:`${C.cream}55`, marginTop:3 }}>שלח הודעה אוטומטית לכל ליד אחרי X דקות</div>
                  </div>
                </div>
                <label style={{ display:'flex', alignItems:'center', gap:8, cursor:'pointer' }}>
                  <span style={{ fontSize:12, color:`${C.cream}66`, fontWeight:600 }}>{waSt.enabled ? 'פעיל' : 'כבוי'}</span>
                  <div
                    onClick={() => setWaSt(s => ({ ...s, enabled: !s.enabled }))}
                    style={{ width:44, height:24, borderRadius:12, background: waSt.enabled ? C.green : 'rgba(var(--ov),.12)', cursor:'pointer', position:'relative', transition:'background .2s', flexShrink:0 }}>
                    <div style={{ position:'absolute', top:3, width:18, height:18, borderRadius:'50%', background:'#fff', left: waSt.enabled ? 23 : 3, transition:'left .2s', boxShadow:'0 1px 4px rgba(0,0,0,.4)' }}/>
                  </div>
                </label>
              </div>

              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12, marginBottom:12 }}>
                {/* Provider */}
                <div>
                  <label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:5, fontWeight:600 }}>ספק שירות</label>
                  <select value={waSt.provider || 'greenapi'} onChange={e => setWaSt(s => ({ ...s, provider: e.target.value }))}
                    style={{ ...inp, marginBottom:0, cursor:'pointer' }}>
                    <option value="greenapi">Green API (מומלץ)</option>
                    <option value="ultramsg">UltraMsg</option>
                  </select>
                </div>
                {/* Delay */}
                <div>
                  <label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:5, fontWeight:600 }}>עיכוב לפני שליחה (דקות)</label>
                  <input type="number" min="1" max="60" value={waSt.delayMin || 2}
                    onChange={e => setWaSt(s => ({ ...s, delayMin: Number(e.target.value) }))}
                    style={{ ...inp, marginBottom:0 }}/>
                </div>
                {/* Instance ID */}
                <div>
                  <label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:5, fontWeight:600 }}>
                    {waSt.provider === 'ultramsg' ? 'Instance ID' : 'idInstance'}
                  </label>
                  <input type="text" value={waSt.instanceId || ''} placeholder="7107558519"
                    onChange={e => setWaSt(s => ({ ...s, instanceId: e.target.value }))}
                    style={{ ...inp, marginBottom:0, direction:'ltr', fontFamily:'monospace', fontSize:12 }}/>
                </div>
                {/* Token */}
                <div>
                  <label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:5, fontWeight:600 }}>
                    {waSt.provider === 'ultramsg' ? 'Token' : 'apiTokenInstance'}
                    <span style={{ color:`${C.cream}44`, fontWeight:400, marginRight:6 }}>— חובה</span>
                  </label>
                  <input type="password" value={waSt.token || ''} placeholder="הדבק את apiTokenInstance מ-Green API"
                    onChange={e => setWaSt(s => ({ ...s, token: e.target.value }))}
                    style={{ ...inp, marginBottom:0, direction:'ltr', fontFamily:'monospace', fontSize:12, borderColor: waSt.token ? `${C.purple}44` : 'rgba(201,165,74,.6)' }}/>
                </div>
                {/* API URL — shown only for Green API */}
                {waSt.provider !== 'ultramsg' && (
                  <div style={{ gridColumn:'1/-1' }}>
                    <label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:5, fontWeight:600 }}>
                      apiUrl <span style={{ color:`${C.cream}44`, fontWeight:400 }}>— כתובת ה-API של ה-Instance שלך</span>
                    </label>
                    <input type="text" value={waSt.apiUrl || ''} placeholder="https://7107.api.greenapi.com"
                      onChange={e => setWaSt(s => ({ ...s, apiUrl: e.target.value }))}
                      style={{ ...inp, marginBottom:0, direction:'ltr', fontFamily:'monospace', fontSize:12 }}/>
                  </div>
                )}
              </div>

              {/* Message template */}
              <div style={{ marginBottom:12 }}>
                <label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:5, fontWeight:600 }}>
                  תוכן ההודעה <span style={{ color:`${C.cream}44`, fontWeight:400 }}>— השתמש ב-{'{name}'} לשם הלקוח</span>
                </label>
                <textarea rows={4} value={waSt.template || WA_DEFAULT_TEMPLATE}
                  onChange={e => setWaSt(s => ({ ...s, template: e.target.value }))}
                  style={{ ...inp, resize:'vertical', marginBottom:0, fontSize:13, lineHeight:1.7 }}/>
              </div>

              {/* Actions */}
              <div style={{ display:'flex', gap:8, alignItems:'center' }}>
                <button onClick={saveWA}
                  style={{ padding:'9px 20px', background:`${C.purple}22`, border:`1px solid ${C.purple}44`, borderRadius:8, color: waSaved ? C.green : C.purple, fontWeight:700, fontSize:12, cursor:'pointer', fontFamily:'inherit' }}>
                  {waSaved ? '✓ נשמר' : 'שמור הגדרות'}
                </button>
                <button onClick={testWA} disabled={waTesting}
                  style={{ padding:'9px 20px', background:'rgba(130,246,127,.1)', border:'1px solid rgba(130,246,127,.3)', borderRadius:8, color: C.green, fontWeight:700, fontSize:12, cursor:'pointer', fontFamily:'inherit', opacity: waTesting ? .45 : 1 }}>
                  {waTesting ? 'שולח...' : 'שלח בדיקה ל-0559811814'}
                </button>
                {waTestResult === 'ok'  && <span style={{ fontSize:12, color:C.green, fontWeight:700 }}>✓ הודעת בדיקה נשלחה!</span>}
                {waTestResult === 'err' && <span style={{ fontSize:12, color:'#B4453F', fontWeight:700 }}>✕ שגיאה — בדוק Instance ID ו-Token</span>}
              </div>

              {/* Instructions */}
              <div style={{ background:`${C.green}08`, border:`1px solid ${C.green}33`, borderRadius:8, padding:'12px 14px', fontSize:12, color:`${C.cream}88`, lineHeight:1.9, direction:'rtl', marginTop:14 }}>
                <strong style={{ color:C.green }}>Instance מחובר — Instance 7107558519</strong><br/>
                פעולה אחת נותרה: <strong style={{ color:'rgba(201,165,74,.9)' }}>הדבק את apiTokenInstance</strong> בשדה הטוקן למעלה ←<br/>
                בלוח Green API ← לחץ ליד apiTokenInstance ← העתק ← הדבק ← שמור ← הפעל<br/>
                <span style={{ color:`${C.cream}44`, fontSize:11 }}>* ההודעה תישלח {waSt.delayMin || 2} דקות אחרי שהלקוח ימלא את הטופס, כל עוד הדפדפן פתוח</span>
              </div>
            </div>

            {/* CRM Webhook */}
            <div className="crm-sec" id="set-webhook">
              <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:16 }}>
                <FaLink size={16} style={{ color:C.purple }}/>
                <div>
                  <h3 style={{ fontSize:14, fontWeight:700, color:C.purple, margin:0 }}>חיבור CRM — Webhook</h3>
                  <div style={{ fontSize:11, color:`${C.cream}55`, marginTop:3 }}>כל ליד חדש יישלח אוטומטית ל-Zapier / Make.com / HubSpot ועוד</div>
                </div>
              </div>
              <label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:6, fontWeight:600 }}>כתובת Webhook</label>
              <div style={{ display:'flex', gap:8 }}>
                <input
                  type="url"
                  value={crmWebhook}
                  onChange={e => { setCrmWebhook(e.target.value); setWebhookSaved(false) }}
                  placeholder="https://hooks.zapier.com/hooks/catch/..."
                  style={{ ...inp, flex:1, direction:'ltr', fontFamily:'monospace', fontSize:12, marginBottom:0 }}
                />
                <button
                  onClick={() => {
                    const base = API_BASE || ''
                    fetch(`${base}/api/settings`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` },
                      body: JSON.stringify({ crmWebhook }),
                    }).then(() => { setCloudSettings({ ..._cloudSettings, crmWebhook }) }).catch(() => {})
                    setWebhookSaved(true); setTimeout(()=>setWebhookSaved(false), 2500)
                  }}
                  style={{ padding:'9px 18px', background:`${C.purple}22`, border:`1px solid ${C.purple}44`, borderRadius:6, color:C.purple, fontWeight:700, fontSize:12, cursor:'pointer', fontFamily:'inherit', whiteSpace:'nowrap', flexShrink:0 }}>
                  {webhookSaved ? '✓ נשמר' : 'שמור'}
                </button>
              </div>
              <div style={{ background:`${C.purple}08`, border:`1px solid ${C.purple}22`, borderRadius:8, padding:'12px 14px', fontSize:12, color:`${C.cream}77`, lineHeight:1.8, direction:'rtl', marginTop:12 }}>
                <strong style={{ color:C.purple }}>דוגמאות לחיבור:</strong><br/>
                · <strong>Zapier</strong> — צור Zap עם Trigger "Webhooks by Zapier" ← הדבק את ה-URL כאן<br/>
                · <strong>Make.com</strong> — צור Scenario עם "Webhooks" Module ← הדבק את ה-URL כאן<br/>
                · <strong>HubSpot / Monday</strong> — השתמש ב-Zapier/Make כגשר לסנכרון ישיר<br/>
                <span style={{ color:`${C.cream}44`, fontSize:11 }}>* הנתונים נשלחים כ-JSON: name, phone, email, msg, propTitle, ts</span>
              </div>
              {crmWebhook && (
                <div style={{ display:'flex', alignItems:'center', gap:8, marginTop:10, fontSize:12 }}>
                  <span style={{ color:C.green, fontWeight:700 }}>✓ Webhook מוגדר</span>
                  <button onClick={() => {
                    setCrmWebhook('')
                    const base = API_BASE || ''
                    fetch(`${base}/api/settings`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` },
                      body: JSON.stringify({ crmWebhook: '' }),
                    }).then(() => { setCloudSettings({ ..._cloudSettings, crmWebhook: '' }) }).catch(() => {})
                  }} style={{ background:'none', border:'none', color:`${C.cream}55`, cursor:'pointer', fontSize:11, textDecoration:'underline', fontFamily:'inherit' }}>נקה</button>
                </div>
              )}
            </div>

            {/* ── Meta WhatsApp Business API Bot ─────────────────────────── */}
            <div id="set-metabot" className="crm-anchor"><MetaWABotCard C={C} isDark={isDark}/></div>

            {/* ── Meta Accounts → Lead Sources ───────────────────────────── */}
            <div id="set-metasources" className="crm-anchor"><MetaLeadSourcesCard C={C}/></div>

            {/* ── Meta Pixel ─────────────────────────────────────────────────── */}
            <div className="crm-sec" id="set-pixel">
              <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:16 }}>
                <div style={{ width:32, height:32, borderRadius:8, background:'rgba(24,119,242,.15)', display:'flex', alignItems:'center', justifyContent:'center' }}>
                  <FaFacebookF size={14} style={{ color:'#1877F2' }}/>
                </div>
                <div>
                  <h3 style={{ fontSize:14, fontWeight:700, color:C.purple, margin:0 }}>Meta Pixel — פיקסלי מעקב</h3>
                  <div style={{ fontSize:11, color:`${C.cream}55`, marginTop:3 }}>שני פיקסלים פעילים באתר — עוקבים אחרי ביקורים, לידים ואירועי המרה (Pixel + CAPI)</div>
                </div>
              </div>

              {/* Status cards — both pixels fire on every event (Pixel + Conversions API) */}
              {[
                { id:'1311196023271539', name:'הפיקסל של אפיק הנחל' },
                { id:'1341264237748951', name:'פיקסל קודם (legacy)' },
              ].map(px => (
                <div key={px.id} style={{ display:'flex', alignItems:'center', gap:12, padding:'12px 16px', background:'rgba(47,138,95,.06)', border:'1px solid rgba(47,138,95,.25)', borderRadius:10, marginBottom:10 }}>
                  <div style={{ width:10, height:10, borderRadius:'50%', background:'#2F8A5F', boxShadow:'0 0 8px #2F8A5F', flexShrink:0 }}/>
                  <div style={{ flex:1, minWidth:0 }}>
                    <span style={{ fontSize:13, color:'#2F8A5F', fontWeight:700 }}>פעיל</span>
                    <span style={{ fontSize:12, color:`${C.cream}44`, marginRight:8 }}>— {px.name}</span>
                  </div>
                  <code style={{ fontSize:12, color:'#1877F2', background:'rgba(24,119,242,.1)', padding:'3px 10px', borderRadius:6, fontFamily:'monospace', border:'1px solid rgba(24,119,242,.2)' }}>
                    {px.id}
                  </code>
                </div>
              ))}
              <div style={{ height:4 }}/>

              {/* Events tracked */}
              <div style={{ fontSize:11, color:`${C.cream}66`, marginBottom:12, fontWeight:700 }}>אירועים שנמדדים:</div>
              <div style={{ display:'flex', gap:8, flexWrap:'wrap', marginBottom:16 }}>
                {[
                  { label:'PageView',    color:'#7C87D6', desc:'כל ביקור בדף' },
                  { label:'Lead',        color:'#2F8A5F', desc:'מילוי טופס ליד' },
                  { label:'ViewContent', color:'#B8693A', desc:'צפייה בנכס' },
                  { label:'Contact',     color:'#46769F', desc:'יצירת קשר' },
                ].map(ev => (
                  <div key={ev.label} style={{ display:'flex', alignItems:'center', gap:6, padding:'6px 12px', background:`${ev.color}12`, border:`1px solid ${ev.color}30`, borderRadius:8 }}>
                    <div style={{ width:7, height:7, borderRadius:'50%', background:ev.color, flexShrink:0 }}/>
                    <span style={{ fontSize:11, fontWeight:700, color:ev.color }}>{ev.label}</span>
                    <span style={{ fontSize:10, color:`${C.cream}44` }}>— {ev.desc}</span>
                  </div>
                ))}
              </div>

              {/* UTM tip */}
              <div style={{ background:'rgba(24,119,242,.06)', border:'1px solid rgba(24,119,242,.2)', borderRadius:8, padding:'12px 14px', fontSize:12, color:`${C.cream}88`, lineHeight:1.8, direction:'rtl' }}>
                <strong style={{ color:'#1877F2' }}>טיפ — URL קמפיין עם UTM:</strong><br/>
                בקמפיין ב-Meta Ads Manager, הגדר Destination URL:
                <code style={{ display:'block', marginTop:6, padding:'8px 10px', background:'rgba(0,0,0,.25)', borderRadius:6, fontFamily:'monospace', fontSize:11, color:'var(--au-brand-text)', wordBreak:'break-all', direction:'ltr' }}>
                  https://www.afikhanahal.co.il/?utm_source=facebook&utm_medium=paid&utm_campaign=<span style={{ color:'#2F8A5F' }}>שם_קמפיין</span>
                </code>
              </div>

              {/* Open Events Manager */}
              <a href="https://business.facebook.com/events_manager" target="_blank" rel="noopener noreferrer"
                style={{ display:'inline-flex', alignItems:'center', gap:7, marginTop:14, padding:'8px 16px', background:'rgba(24,119,242,.1)', border:'1px solid rgba(24,119,242,.3)', borderRadius:8, color:'#1877F2', fontSize:12, fontWeight:700, textDecoration:'none', transition:'var(--tr-fast, all .15s)' }}
                onMouseEnter={e=>{ e.currentTarget.style.background='rgba(24,119,242,.2)' }}
                onMouseLeave={e=>{ e.currentTarget.style.background='rgba(24,119,242,.1)' }}>
                <FaFacebookF size={11}/>
                פתח Meta Events Manager
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>
                </svg>
              </a>
            </div>

            <div id="set-layers" className="crm-anchor"/>
            {/* GovMap Management Panel */}
            {govmapToken ? (
              <div style={{ background:'rgba(var(--ov),.02)', borderRadius:12, border:`1px solid ${C.purple}22`, overflow:'hidden' }}>
                {/* Tab bar — map tab removed (not relevant in settings) */}
                <div style={{ display:'flex', borderBottom:`1px solid ${C.purple}22` }}>
                  {[
                    { id:'layers', icon:'layout',  label:'ניהול שכבות'     },
                    { id:'bg',     icon:'map',  label:'ניהול מפות רקע'  },
                  ].map(t => (
                    <button key={t.id} onClick={() => setGmTab(t.id)}
                      style={{ flex:1, padding:'12px 8px', background: gmTab===t.id ? `${C.purple}22` : 'transparent',
                        border:'none', borderBottom: gmTab===t.id ? `2px solid ${C.purple}` : '2px solid transparent',
                        color: gmTab===t.id ? C.purple : `${C.cream}66`, fontWeight:700, fontSize:12,
                        cursor:'pointer', fontFamily:'inherit', display:'flex', alignItems:'center', justifyContent:'center', gap:5, transition:'var(--tr-fast, all .15s)' }}>
                      <Glyph icon={t.icon} size={15}/>{t.label}
                    </button>
                  ))}
                </div>

                {/* Tab: ניהול שכבות */}
                {gmTab === 'layers' && (
                  <div style={{ padding:20 }}>
                    <div style={{ fontSize:12, color:`${C.cream}66`, marginBottom:16, lineHeight:1.7 }}>
                      בחר אילו שכבות יוצגו כברירת מחדל בכל מפות הנכסים באתר. המבקרים יוכלו לשנות זאת בעצמם בכל מפה.
                    </div>
                    {GM_LAYER_CATS.map(cat => (
                      <div key={cat} style={{ marginBottom:16 }}>
                        <div style={{ fontSize:10, fontWeight:800, color:`${C.cream}44`, letterSpacing:'.08em', textTransform:'uppercase', marginBottom:8, paddingBottom:4, borderBottom:`1px solid ${C.purple}18` }}>{cat}</div>
                        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
                          {GM_LAYERS.filter(l => l.cat === cat).map(l => (
                            <label key={l.id} style={{ display:'flex', alignItems:'center', gap:10, cursor:'pointer', padding:'8px 12px', background: gmLayers[l.id] ? `${C.purple}15` : 'rgba(var(--ov),.03)', borderRadius:8, border:`1px solid ${gmLayers[l.id] ? C.purple+'44' : C.purple+'15'}`, transition:'var(--tr-fast, all .15s)' }}>
                              <div style={{ width:16, height:16, borderRadius:4, border:`2px solid ${gmLayers[l.id] ? l.color : `${C.cream}28`}`, background: gmLayers[l.id] ? l.color : 'transparent', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, transition:'var(--tr-fast, all .15s)' }}>
                                {gmLayers[l.id] && <span style={{ color:'#fff', fontSize:10, fontWeight:900, lineHeight:1 }}>✓</span>}
                              </div>
                              <input type="checkbox" checked={!!gmLayers[l.id]}
                                onChange={() => setGmLayers(p => ({ ...p, [l.id]: !p[l.id] }))}
                                style={{ display:'none' }} />
                              <span style={{ fontSize:12, color:C.cream, fontWeight:gmLayers[l.id] ? 700 : 400, display:'flex', alignItems:'center', gap:6 }}>
                                <span style={{ width:8, height:8, borderRadius:2, background:l.color, flexShrink:0 }}/>
                                {l.label}
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>
                    ))}
                    <button onClick={saveGmDefaults}
                      style={{ padding:'10px 24px', background: gmSaved ? `${C.green}22` : `${C.purple}22`, border:`1px solid ${gmSaved ? C.green+'44' : C.purple+'44'}`, borderRadius:8, color: gmSaved ? C.green : C.purple, fontWeight:700, fontSize:13, cursor:'pointer', fontFamily:'inherit', transition:'var(--tr-ui, all .2s)', marginTop:4 }}>
                      {gmSaved ? '✓ נשמר!' : 'שמור ברירות מחדל'}
                    </button>
                  </div>
                )}

                {/* Tab: ניהול מפות רקע */}
                {gmTab === 'bg' && (
                  <div style={{ padding:20 }}>
                    <div style={{ fontSize:12, color:`${C.cream}66`, marginBottom:16, lineHeight:1.7 }}>
                      בחר את רקע המפה שיוצג כברירת מחדל לכל הנכסים. המבקרים יוכלו לשנות זאת בעצמם.
                    </div>
                    <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
                      {GM_BG_OPTIONS.map(opt => (
                        <label key={opt.v} style={{ display:'flex', alignItems:'center', gap:12, cursor:'pointer', padding:'12px 16px', background: gmBg===opt.v ? `${C.purple}18` : 'rgba(var(--ov),.03)', borderRadius:10, border:`1px solid ${gmBg===opt.v ? C.purple+'55' : C.purple+'15'}`, transition:'var(--tr-fast, all .15s)' }}>
                          <div style={{ width:18, height:18, borderRadius:'50%', border:`2px solid ${gmBg===opt.v ? C.purple : `${C.cream}33`}`, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                            {gmBg===opt.v && <div style={{ width:9, height:9, borderRadius:'50%', background:C.purple }}/>}
                          </div>
                          <input type="radio" name="gmBg" value={opt.v} checked={gmBg===opt.v}
                            onChange={() => { setGmBg(opt.v) }}
                            style={{ display:'none' }} />
                          <div>
                            <div style={{ fontSize:13, fontWeight:700, color:C.cream }}>{opt.label}</div>
                            <div style={{ fontSize:11, color:`${C.cream}55` }}>{{ '2':'תצלום אוויר + רחובות', '1':'תצלום לוויין בלבד', '0':'מפת רחובות ומבנים', '9':'גבהים ושטחים', '3':'אינפרא-אדום' }[opt.v]}</div>
                          </div>
                        </label>
                      ))}
                    </div>
                    <button onClick={saveGmDefaults}
                      style={{ padding:'10px 24px', background: gmSaved ? `${C.green}22` : `${C.purple}22`, border:`1px solid ${gmSaved ? C.green+'44' : C.purple+'44'}`, borderRadius:8, color: gmSaved ? C.green : C.purple, fontWeight:700, fontSize:13, cursor:'pointer', fontFamily:'inherit', transition:'var(--tr-ui, all .2s)', marginTop:16 }}>
                      {gmSaved ? '✓ נשמר!' : 'שמור ברירת מחדל'}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div style={{ background:'rgba(var(--ov),.02)', borderRadius:12, padding:20, border:`1px solid ${C.purple}15`, textAlign:'center', color:`${C.cream}55`, fontSize:13 }}>
                הגדר מפתח API של GovMap למעלה כדי לנהל שכבות ומפות רקע
              </div>
            )}
          </div>
          </div>
        )}
        </TabBoundary>
        </div>

        {/* ── Wizard overlay — standalone mode only ───────────────────── */}
        {standalone && wizardOpen && (
          <div style={{ position:'fixed', inset:0, zIndex:2000, background:'rgba(0,0,0,.97)', backdropFilter:'blur(4px)', WebkitBackdropFilter:'blur(4px)' }}>
            <Suspense fallback={null}>
              <PropertyWizard
                key={wizardSeed?.editId || 'new'}
                initialData={wizardSeed?.data || undefined}
                editId={wizardSeed?.editId || undefined}
                onClose={() => { setWizardOpen(false); setWizardSeed(null) }}
                onPublish={(prop, isDraft) => {
                  setProperties(prev => prev.some(p => p.id === prop.id) ? prev.map(p => p.id === prop.id ? prop : p) : [...prev, prop])
                  saveProp(prop)
                  if (wizardSeed?.intakeId) {
                    // keep the intake record in sync with what the wizard just did
                    fetch(`/api/seller-form?action=linked&id=${encodeURIComponent(wizardSeed.intakeId)}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` }, body: JSON.stringify({ propertyId: prop.id, published: !isDraft }) })
                      .then(() => fetch('/api/seller-form?action=stats', { headers: { Authorization: `Bearer ${adminToken()}` } }).then(r => r.json()).then(d => d?.ok && setIntakeStats(d)))
                      .catch(() => {})
                  }
                  setWizardOpen(false); setWizardSeed(null)
                  setTab('props')
                }}
              />
            </Suspense>
          </div>
        )}

      </div>

      {/* ── "בטל" after deleting leads: brings back the same leads (restoreLeads), Ctrl/⌘+Z too, 20 s ── */}
      {undoDel && (
        <div className="undo-bar" role="status" aria-live="polite" dir={lang === 'en' ? 'ltr' : 'rtl'}>
          <span className="undo-txt">
            {undoDel.done === 1 ? (lang === 'en' ? 'Restoring…' : 'משחזר…')
              : undoDel.done === 2 ? (lang === 'en' ? `${undoDel.ids.length} restored` : (undoDel.ids.length === 1 ? `✓ ${undoDel.names[0] || 'הליד'} שוחזר` : `✓ ${undoDel.ids.length} לידים שוחזרו`))
              : undoDel.done === 3 ? (lang === 'en' ? 'Restore failed — try the trash' : 'השחזור נכשל, נסו שוב מהאשפה')
              : (lang === 'en' ? (undoDel.ids.length === 1 ? `Deleted ${undoDel.names[0] || 'a lead'}` : `${undoDel.ids.length} leads deleted`)
                : (undoDel.ids.length === 1 ? <>נמחק: <bdi>{undoDel.names[0] || 'ליד'}</bdi></> : `נמחקו ${undoDel.ids.length} לידים`))}
          </span>
          {!undoDel.done && <button type="button" className="undo-btn" onClick={undoDelete} title="Ctrl+Z">{lang === 'en' ? 'Undo' : 'בטל'}</button>}
          <button type="button" className="undo-x" aria-label={lang === 'en' ? 'Close' : 'סגירה'} onClick={() => { clearTimeout(undoTimer.current); setUndoDel(null) }}>✕</button>
          <style>{`.undo-bar{position:fixed;bottom:28px;left:50%;transform:translateX(-50%);z-index:99990;display:flex;align-items:center;gap:12px;background:#1F2433;color:#fff;border-radius:12px;padding:10px 12px 10px 18px;box-shadow:0 12px 36px rgba(0,0,0,.35);font:500 14px Rubik,sans-serif;max-width:calc(100vw - 24px);animation:undoIn .22s ease}
            [dir=rtl].undo-bar{padding:10px 18px 10px 12px}
            @keyframes undoIn{from{opacity:0;transform:translate(-50%,10px)}to{opacity:1;transform:translate(-50%,0)}}
            .undo-txt{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
            .undo-btn{border:none;background:#7C87D6;color:#0D1020;border-radius:8px;padding:6px 16px;font:700 14px Rubik,sans-serif;cursor:pointer;min-height:0}
            .undo-btn:hover{background:#9AA5E6}
            .undo-x{border:none;background:none;color:rgba(255,255,255,.6);cursor:pointer;font-size:13px;padding:4px;min-height:0}
            @media (max-width:900px){.undo-bar{bottom:calc(84px + env(safe-area-inset-bottom,0px))}}
            @media (prefers-reduced-motion:reduce){.undo-bar{animation:none}}`}</style>
        </div>
      )}
      {/* ── Follow-up / task reminders: a card at the top that waits to be handled (src/TaskAlerts.jsx) ── */}
      <VoiceHost lang={lang}/>
      {roleMsg && <div role="alert" style={{ position:'fixed', insetInline:0, bottom:'calc(84px + env(safe-area-inset-bottom))', zIndex:3000, display:'flex', justifyContent:'center', pointerEvents:'none', padding:'0 12px' }}><div style={{ pointerEvents:'auto', background:'#1B1D2A', color:'#F3F0E8', borderRadius:12, padding:'11px 16px', fontSize:14, boxShadow:'0 12px 30px rgba(0,0,0,.3)', display:'flex', gap:10, alignItems:'center' }}><BIcon name="lock" size={15}/>{roleMsg}<button onClick={() => setRoleMsg('')} aria-label="סגירה" style={{ border:0, background:'none', color:'#C9CEF2', cursor:'pointer', minHeight:0 }}>✕</button></div></div>}
      <TaskAlerts leads={leads} lang={lang}
        onDone={(lead, taskId) => updateLead(lead.id, updateTasks(lead, (lead.tasks || []).map(x => (x.id === taskId ? { ...x, done: true, doneAt: Date.now() } : x))))}
        onOpenChat={lead => { setReminderCardId(null); setInitialChatLead(lead); setTab('chats') }}
        onOpenCard={lead => setReminderCardId(String(lead.id))}/>
      {reminderCardId && leads.some(l => String(l.id) === reminderCardId) && (
        <Suspense fallback={null}>
          <LeadCardLazy key={'rem-' + reminderCardId} lead={leads.find(l => String(l.id) === reminderCardId)}
            onClose={() => setReminderCardId(null)} onUpdate={updateLead} onUpdateStatus={updateLeadStatus} onEnrich={enrichLead}
            onOpenChat={lead => { setReminderCardId(null); setInitialChatLead(lead); setTab('chats') }} lang={lang} stageLabels={stageLabels}/>
        </Suspense>
      )}
      {/* ── Incoming WhatsApp messages: one card per chat, newest at the bottom (notifyIncoming) ── */}
      {msgAlerts.length > 0 && (
        <div className="msg-alerts" role="log" aria-live="polite" aria-label={lang === 'en' ? 'New messages' : 'הודעות חדשות'}>
          {msgAlerts.length > 1 && (
            <button type="button" className="msg-alerts-clear" onClick={() => msgAlerts.forEach(a => closeAlert(a.phone))}>
              {lang === 'en' ? `Dismiss all (${msgAlerts.length})` : `סגירת הכל (${msgAlerts.length})`}
            </button>
          )}
          {msgAlerts.map(a => (
            <div key={a.id} className="msg-alert" dir="rtl"
              onMouseEnter={() => holdAlert(a.phone, 0)} onMouseLeave={() => holdAlert(a.phone, 12000)}>
              <div className="msg-alert-av" aria-hidden="true">
                <WaFace phone={a.phone === 'test' ? '' : a.phone} name={a.name} size={42} lang={lang}><span className="msg-alert-ini">{String(a.name || '?').trim().charAt(0)}</span></WaFace>
                <span className="msg-alert-wa"/>
              </div>
              <div className="msg-alert-body">
                <div className="msg-alert-top">
                  <bdi className="msg-alert-name">{a.name}</bdi>
                  {a.campaign && <span className="msg-alert-camp">{a.campaign}</span>}
                  <span className="msg-alert-time">{new Date(a.at).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' })}</span>
                </div>
                <div className="msg-alert-text" dir="auto">{a.text}</div>
                <div className="msg-alert-actions">
                  <button type="button" className="msg-alert-open" onClick={() => openChatFromAlert(a)}>
                    {lang === 'en' ? 'Open chat' : 'לפתיחת השיחה'}
                    {a.count > 1 && <span className="msg-alert-count">{lang === 'en' ? `${a.count} new` : `${a.count} חדשות`}</span>}
                  </button>
                  <button type="button" className="msg-alert-later" onClick={() => closeAlert(a.phone)}>{lang === 'en' ? 'Later' : 'אחר כך'}</button>
                </div>
              </div>
              <button type="button" className="msg-alert-x" aria-label={lang === 'en' ? 'Close' : 'סגירה'} onClick={() => closeAlert(a.phone)}>✕</button>
            </div>
          ))}
        </div>
      )}
      <style>{`
        .msg-alerts{position:fixed;bottom:112px;left:20px;z-index:99998;display:flex;flex-direction:column;align-items:stretch;gap:10px;width:min(380px,calc(100vw - 32px));font-family:Rubik,sans-serif}
        .msg-alerts-clear{align-self:flex-start;border:1px solid var(--au-line);background:var(--au-pop);color:var(--au-text2);border-radius:999px;padding:5px 12px;font:600 12px Rubik,sans-serif;cursor:pointer;box-shadow:var(--au-shadow2)}
        .msg-alert{position:relative;display:flex;gap:12px;align-items:flex-start;background:var(--au-pop);color:var(--au-text);border:1px solid var(--au-line);border-radius:14px;padding:12px 14px 12px 12px;box-shadow:var(--au-shadow3);animation:msgAlertIn .28s var(--ease-out, cubic-bezier(.23,1,.32,1))}
        @keyframes msgAlertIn{from{opacity:0;transform:translateY(14px) scale(.98)}to{opacity:1;transform:none}}
        .msg-alert-av{position:relative;flex-shrink:0;width:42px;height:42px;border-radius:50%;background:#25D366;color:#fff;font-weight:700;font-size:18px}
        .msg-alert-ini{width:42px;height:42px;display:flex;align-items:center;justify-content:center}
        .msg-alert-wa{position:absolute;bottom:-2px;inset-inline-start:-2px;width:14px;height:14px;border-radius:50%;background:#B04A45;border:2px solid var(--au-pop);animation:msgAlertDot 1.6s ease-in-out infinite}
        @keyframes msgAlertDot{50%{transform:scale(.7)}}
        .msg-alert-body{flex:1;min-width:0}
        .msg-alert-top{display:flex;align-items:baseline;gap:6px;min-width:0;padding-inline-end:24px}
        .msg-alert-name{font-weight:700;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
        .msg-alert-camp{flex-shrink:0;font-size:11.5px;font-weight:600;color:var(--au-brand-text);background:rgba(var(--brand-rgb),.1);border-radius:6px;padding:1px 6px}
        .msg-alert-time{margin-inline-start:auto;flex-shrink:0;font-size:11.5px;color:var(--au-text3)}
        .msg-alert-text{margin-top:4px;font-size:13.5px;line-height:1.45;color:var(--au-text);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;word-break:break-word}
        .msg-alert-actions{display:flex;gap:8px;margin-top:10px}
        .msg-alert-open{display:inline-flex;align-items:center;gap:8px;min-height:36px;border:none;background:#1DA851;color:#fff;border-radius:9px;padding:7px 14px;font:700 13px Rubik,sans-serif;cursor:pointer}
        .msg-alert-open:hover{background:#178F45}
        .msg-alert-count{background:rgba(255,255,255,.22);border-radius:999px;padding:1px 7px;font-size:11.5px}
        .msg-alert-later{min-height:36px;border:1px solid var(--au-line);background:transparent;color:var(--au-text2);border-radius:9px;padding:7px 12px;font:600 13px Rubik,sans-serif;cursor:pointer}
        .msg-alert-x{position:absolute;top:8px;inset-inline-end:8px;border:none;background:none;color:var(--au-text3);cursor:pointer;font-size:13px;line-height:1;padding:4px;min-height:0}
        @media (max-width:900px){.msg-alerts{left:16px;right:16px;width:auto;bottom:calc(76px + env(safe-area-inset-bottom,0px))}}
        @media (prefers-reduced-motion:reduce){.msg-alert,.msg-alert-wa{animation:none}}
      `}</style>

      {/* ── Push notification toasts — bottom-right ──────────────────── */}
      <style>{`@keyframes toastIn{from{opacity:0;transform:translateX(24px)}to{opacity:1;transform:translateX(0)}}`}</style>
      <div style={{ position:'fixed', bottom:24, right:24, zIndex:99999, display:'flex', flexDirection:'column-reverse', gap:10, pointerEvents:'none', maxWidth:340 }}>
        {toasts.map(toast => (
          <div key={toast.id}
            onClick={() => { setToasts(prev => prev.filter(t => t.id !== toast.id)); if (toast.targetTab) setTab(toast.targetTab) }}
            style={{ pointerEvents:'auto', background:'#1F2C33', border:'1px solid rgba(var(--brand-rgb),.35)', borderRadius:12, padding:'12px 14px 12px 16px', boxShadow:'0 6px 24px rgba(0,0,0,.55)', cursor:toast.targetTab?'pointer':'default', fontFamily:'Rubik,sans-serif', display:'flex', gap:10, alignItems:'flex-start', animation:'toastIn .25s ease', direction:'rtl' }}>
            <div style={{ flexShrink:0, lineHeight:1, color:'var(--au-brand-text)' }}><Glyph icon={toast.icon || 'bell'} size={22}/></div>
            <div style={{ flex:1, minWidth:0 }}>
              <div style={{ fontSize:13, fontWeight:700, color:'#E9EDEF', marginBottom:3, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{stripLead(toast.title)}</div>
              <div style={{ fontSize:12, color:'#8696A0', lineHeight:1.45, overflow:'hidden', display:'-webkit-box', WebkitLineClamp:2, WebkitBoxOrient:'vertical' }}>{toast.body}</div>
              {toast.targetTab && <div style={{ fontSize:11, color:C.purple, marginTop:4, fontWeight:600 }}>{lang==='en'?'Click to open →':'לחץ לפתיחה ←'}</div>}
            </div>
            <button onClick={e => { e.stopPropagation(); setToasts(prev => prev.filter(t => t.id !== toast.id)) }}
              style={{ background:'none', border:'none', color:'#8696A0', cursor:'pointer', fontSize:15, padding:0, lineHeight:1, flexShrink:0, marginTop:1 }}>✕</button>
          </div>
        ))}
      </div>

      {stagePrompt && <StageSendPrompt lang={lang} prompt={{ ...stagePrompt, stageName: stageLabels?.[stagePrompt.stage]?.label }} onClose={() => setStagePrompt(null)} onSent={() => runAutomations()}/>}

      {/* ── Phone: the bottom bar (the five screens used most + "עוד") and the "עוד" sheet with every screen ── */}
      {standalone && (
        <AdminBottomNav tabs={DASH_TABS} tab={tab === 'props' && listTab === 'published' ? 'props' : tab} lang={lang} moreOpen={moreOpen}
          onTab={id => { setMoreOpen(false); setTab(id) }} onMore={() => setMoreOpen(v => !v)}
          moreBadge={DASH_TABS.filter(x => !BOTTOM_IDS.includes(x.id) && !x.live && x.id !== 'leads').reduce((n, x) => n + (Number(x.badge) || 0), 0)}/>
      )}
      {standalone && (
        <CreateSheet open={createOpen} onClose={() => setCreateOpen(false)} lang={lang} items={[
          { k: 'lead', icon: 'people', label: lang === 'en' ? 'New lead' : 'ליד חדש', sub: lang === 'en' ? 'Name, phone and project' : 'שם, טלפון ופרויקט', run: () => { setTab('leads'); requestCreate('lead') } },
          { k: 'task', icon: 'bell', label: lang === 'en' ? 'Follow-up or task' : 'פולו אפ או משימה', sub: lang === 'en' ? 'With a WhatsApp reminder' : 'עם תזכורת בוואטסאפ', run: () => { setTab('leads'); requestCreate('task') } },
          { k: 'doc', icon: 'doc', label: lang === 'en' ? 'Document to sign' : 'מסמך לחתימה', sub: lang === 'en' ? 'Sent to the client on WhatsApp or by email' : 'נשלח ללקוח בוואטסאפ או במייל', run: () => { setTab('docs'); requestCreate('doc') } },
          { k: 'prop', icon: 'building', label: lang === 'en' ? 'New property' : 'נכס חדש', sub: lang === 'en' ? 'Opens the property wizard' : 'פותח את אשף הנכסים', run: () => { try { localStorage.removeItem('afik_wizard_draft') } catch { /* private mode */ } setWizardOpen(true) } },
        ]}/>
      )}
      {standalone && (
        <MoreSheet open={moreOpen} onClose={() => setMoreOpen(false)} tabs={DASH_TABS} groups={DASH_GROUPS} tab={tab === 'props' && listTab === 'published' ? 'live' : tab}
          onTab={id => { if (id === 'live') goToLiveProps(); else setTab(id) }} lang={lang} isDark={adminTheme.isDark} onToggleTheme={adminTheme.toggle}
          onSearch={() => setCmdOpen(true)} onShare={copyDashLink} shareCopied={shareCopied} onLogout={onClose}/>
      )}
    </div>
  )
}

// ─── META WHATSAPP BOT SETTINGS CARD ─────────────────────────────────────────
const META_WA_KEY = 'afik_meta_wa'
const META_WA_DEFAULT_PROMPT = `אתה עוזר מכירות ושירות לקוחות של חברת "אפיק הנחל". ענה בעברית, בסגנון חם ומקצועי. תמיד הצע ללקוח להשאיר פרטים לחזרה. טלפון לייעוץ: 055-981-1814`

function MetaWABotCard({ C, isDark }) {
  const [cfg, setCfg] = useState(() => {
    try { return { enabled: true, prompt: META_WA_DEFAULT_PROMPT, ...JSON.parse(localStorage.getItem(META_WA_KEY) || '{}') } }
    catch { return { enabled: true, prompt: META_WA_DEFAULT_PROMPT } }
  })
  const [saved, setSaved] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testRes, setTestRes] = useState(null)
  const PHONE_NUMBER_ID = '1160230953835065'
  // the token is not in the code any more (it reached every visitor's browser); the test uses the one pasted above, if any
  const WA_TOKEN = (typeof localStorage !== 'undefined' && localStorage.getItem('afik_meta_graph_token')) || ''
  const WEBHOOK_URL = 'https://www.afikhanahal.co.il/api/whatsapp'

  function save() {
    localStorage.setItem(META_WA_KEY, JSON.stringify(cfg))
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  async function sendTestMessage() {
    setTesting(true)
    setTestRes(null)
    try {
      const resp = await fetch(`https://graph.facebook.com/v25.0/${PHONE_NUMBER_ID}/messages`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${WA_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: '972559811814',
          type: 'template',
          template: { name: 'hello_world', language: { code: 'en_US' } },
        }),
      })
      const data = await resp.json()
      setTestRes(resp.ok ? 'ok' : `err:${data?.error?.message || resp.status}`)
    } catch (e) {
      setTestRes(`err:${e.message}`)
    }
    setTesting(false)
  }

  const inp = { width:'100%', padding:'10px 12px', background:'rgba(var(--ov),.05)', border:`1px solid ${C.purple}33`, borderRadius:8, color:C.cream, fontSize:13, fontFamily:'inherit', outline:'none', boxSizing:'border-box', marginBottom:10 }

  return (
    <div style={{ background:'rgba(var(--ov),.03)', borderRadius:12, padding:20 }}>
      {/* Header */}
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:16 }}>
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          <FaRobot size={18} style={{ color:'#25D366' }}/>
          <div>
            <h3 style={{ fontSize:14, fontWeight:700, color:C.purple, margin:0 }}>WhatsApp Bot — Meta Business API</h3>
            <div style={{ fontSize:11, color:`${C.cream}55`, marginTop:3 }}>בוט AI שעונה ללקוחות אוטומטית דרך ה-API הרשמי של Meta</div>
          </div>
        </div>
        <label style={{ display:'flex', alignItems:'center', gap:8, cursor:'pointer' }}>
          <span style={{ fontSize:12, color:`${C.cream}66`, fontWeight:600 }}>{cfg.enabled ? 'פעיל' : 'כבוי'}</span>
          <div onClick={() => setCfg(s => ({ ...s, enabled: !s.enabled }))}
            style={{ width:44, height:24, borderRadius:12, background: cfg.enabled ? C.green : 'rgba(var(--ov),.12)', cursor:'pointer', position:'relative', transition:'background .2s', flexShrink:0 }}>
            <div style={{ position:'absolute', top:3, width:18, height:18, borderRadius:'50%', background:'#fff', left: cfg.enabled ? 23 : 3, transition:'left .2s', boxShadow:'0 1px 4px rgba(0,0,0,.4)' }}/>
          </div>
        </label>
      </div>

      {/* Credentials block */}
      <div style={{ background:`${C.purple}0A`, border:`1px solid ${C.purple}22`, borderRadius:8, padding:'12px 14px', marginBottom:14, fontSize:12, color:`${C.cream}99`, lineHeight:2 }}>
        <div style={{ display:'grid', gridTemplateColumns:'auto minmax(0,1fr)', gap:'0 12px', alignItems:'center', overflowWrap:'anywhere' }}>
          <span style={{ color:`${C.cream}55`, fontWeight:600 }}>Phone Number ID</span>
          <span style={{ fontFamily:'monospace', color:C.green }}>{PHONE_NUMBER_ID}</span>
          <span style={{ color:`${C.cream}55`, fontWeight:600 }}>WABA ID</span>
          <span style={{ fontFamily:'monospace', color:C.green }}>809619412006618</span>
          <span style={{ color:`${C.cream}55`, fontWeight:600 }}>Webhook URL</span>
          <span style={{ fontFamily:'monospace', color:C.purple, fontSize:11 }}>{WEBHOOK_URL}</span>
          <span style={{ color:`${C.cream}55`, fontWeight:600 }}>Verify Token</span>
          <span style={{ fontFamily:'monospace', color:'#C9A54A' }}>(הערך של WA_VERIFY_TOKEN ב-Vercel)</span>
        </div>
      </div>

      {/* System prompt */}
      <div style={{ marginBottom:12 }}>
        <label style={{ fontSize:11, color:`${C.cream}70`, display:'block', marginBottom:5, fontWeight:600 }}>System Prompt — הנחיות לבוט</label>
        <textarea rows={5} value={cfg.prompt}
          onChange={e => setCfg(s => ({ ...s, prompt: e.target.value }))}
          style={{ ...inp, resize:'vertical', marginBottom:0, fontSize:12, lineHeight:1.7 }}/>
      </div>

      {/* Actions */}
      <div style={{ display:'flex', gap:8, alignItems:'center', flexWrap:'wrap' }}>
        <button onClick={save}
          style={{ padding:'9px 20px', background:`${C.purple}22`, border:`1px solid ${C.purple}44`, borderRadius:8, color: saved ? C.green : C.purple, fontWeight:700, fontSize:12, cursor:'pointer', fontFamily:'inherit' }}>
          {saved ? '✓ נשמר' : 'שמור הגדרות'}
        </button>
        <button onClick={sendTestMessage} disabled={testing}
          style={{ padding:'9px 20px', background:'rgba(130,246,127,.1)', border:'1px solid rgba(130,246,127,.3)', borderRadius:8, color:C.green, fontWeight:700, fontSize:12, cursor:'pointer', fontFamily:'inherit', opacity: testing ? .6 : 1 }}>
          {testing ? 'שולח...' : 'שלח הודעת בדיקה ל-0559811814'}
        </button>
        {testRes === 'ok' && <span style={{ fontSize:12, color:C.green, fontWeight:700 }}>✓ נשלח בהצלחה!</span>}
        {testRes && testRes.startsWith('err:') && <span style={{ fontSize:12, color:'#B4453F', fontWeight:700 }}>✕ {testRes.slice(4)}</span>}
      </div>

      {/* Setup instructions */}
      <div style={{ background:`rgba(37,211,102,.07)`, border:`1px solid rgba(37,211,102,.25)`, borderRadius:8, padding:'12px 14px', fontSize:12, color:`${C.cream}88`, lineHeight:1.9, direction:'rtl', marginTop:14 }}>
        <strong style={{ color:C.green }}>הגדרת ה-Webhook במרכז Meta:</strong><br/>
        1. כנס ל-<strong style={{ color:'#1877F2' }}>Meta for Developers → WhatsApp → Configuration</strong><br/>
        2. הגדר Webhook URL: <span style={{ fontFamily:'monospace', color:C.purple }}>{WEBHOOK_URL}</span><br/>
        3. הגדר Verify Token: <span style={{ fontFamily:'monospace', color:'#C9A54A' }}>(הערך של WA_VERIFY_TOKEN ב-Vercel)</span><br/>
        4. הפעל Subscribe על: <strong>messages</strong><br/>
        5. פרוס לאויר דרך Vercel — הבוט יתחיל לענות אוטומטית ✓<br/>
        <span style={{ color:`${C.cream}44`, fontSize:11 }}>* Google Tag Manager (GTM-MZZ8QR8V) כבר מוטמע ופועל</span>
      </div>
    </div>
  )
}

// ─── META LEAD SOURCES (ad accounts → lead pages) ─────────────────────────────
// The Lead Center pulls leads PER FACEBOOK PAGE (api/meta.js → /{pageId}/leadgen_forms).
// An ad account runs the campaigns, but the leads are collected on a Page. This card
// lets the admin register additional ad-account → page mappings; each enabled pageId
// is added to MetaLeadsTab's sync loop (alongside the hardcoded main page).
const META_MAIN_PAGE_ID = '591701444021114'

function MetaLeadSourcesCard({ C }) {
  const { lang } = useTheme()
  const en = lang === 'en'
  const [sources, setSources] = useState(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(META_LEAD_PAGES_KEY) || 'null')
      if (Array.isArray(raw) && raw.length) return raw
    } catch {}
    // Seed with the אפיק הנחל ad account + its lead page (afik.hanahal, 999391656594390 —
    // the page the campaigns and the site are connected to).
    return [{ id: 'src_afik_main', name: 'אפיק הנחל', adAccountId: '1130143728423686', pageId: '999391656594390', enabled: true }]
  })
  const [saved, setSaved] = useState(false)

  const update = (id, patch) => setSources(prev => prev.map(s => s.id === id ? { ...s, ...patch } : s))
  const remove = (id) => setSources(prev => prev.filter(s => s.id !== id))
  const add = () => setSources(prev => [...prev, { id: 'src_' + Date.now(), name: '', adAccountId: '', pageId: '', enabled: true }])

  const save = () => {
    const clean = sources.filter(s => s.name || s.adAccountId || s.pageId)
    try { localStorage.setItem(META_LEAD_PAGES_KEY, JSON.stringify(clean)) } catch {}
    const base = API_BASE || ''
    fetch(`${base}/api/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` },
      body: JSON.stringify({ metaLeadSources: clean }),
    }).then(() => { setCloudSettings({ ..._cloudSettings, metaLeadSources: clean }) }).catch(() => {})
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  const inp = { width:'100%', padding:'9px 12px', background:'rgba(var(--ov),.05)', border:`1px solid ${C.purple}33`, borderRadius:8, color:C.cream, fontSize:13, fontFamily:'inherit', outline:'none', boxSizing:'border-box' }
  const lbl = { fontSize:10, color:`${C.cream}66`, display:'block', marginBottom:4, fontWeight:600 }

  return (
    <div style={{ background:'rgba(var(--ov),.03)', borderRadius:12, padding:20 }}>
      {/* Header */}
      <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:16 }}>
        <div style={{ width:32, height:32, borderRadius:8, background:'rgba(24,119,242,.15)', display:'flex', alignItems:'center', justifyContent:'center' }}>
          <FaFacebookF size={14} style={{ color:'#1877F2' }}/>
        </div>
        <div>
          <h3 style={{ fontSize:14, fontWeight:700, color:C.purple, margin:0 }}>{en ? 'Meta Accounts — Lead Sources' : 'חשבונות Meta — מקורות לידים'}</h3>
          <div style={{ fontSize:11, color:`${C.cream}55`, marginTop:3 }}>{en ? 'Ad accounts whose Lead Ads feed into the Lead Center' : 'חשבונות פרסום שהלידים שלהם מוזרמים למרכז הלידים'}</div>
        </div>
      </div>

      {/* Main connected page (read-only) */}
      <div style={{ display:'flex', alignItems:'center', gap:12, padding:'11px 14px', background:'rgba(47,138,95,.06)', border:'1px solid rgba(47,138,95,.25)', borderRadius:10, marginBottom:14 }}>
        <div style={{ width:9, height:9, borderRadius:'50%', background:'#2F8A5F', boxShadow:'0 0 8px #2F8A5F', flexShrink:0 }}/>
        <div style={{ flex:1, minWidth:0 }}>
          <span style={{ fontSize:13, color:'#2F8A5F', fontWeight:700 }}>{en ? 'Main page connected' : 'דף ראשי מחובר'}</span>
          <span style={{ fontSize:12, color:`${C.cream}44`, marginRight:8 }}>— {en ? 'always synced' : 'מסונכרן תמיד'}</span>
        </div>
        <code style={{ fontSize:12, color:'#1877F2', background:'rgba(24,119,242,.1)', padding:'3px 10px', borderRadius:6, fontFamily:'monospace', border:'1px solid rgba(24,119,242,.2)' }}>
          {META_MAIN_PAGE_ID}
        </code>
      </div>

      {/* Additional sources */}
      {sources.map(s => (
        <div key={s.id} style={{ border:`1px solid ${C.purple}22`, borderRadius:10, padding:14, marginBottom:12, background:'rgba(var(--ov),.02)' }}>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:10 }}>
            <label style={{ display:'flex', alignItems:'center', gap:8, cursor:'pointer' }}>
              <div onClick={() => update(s.id, { enabled: !s.enabled })}
                style={{ width:40, height:22, borderRadius:11, background: s.enabled ? C.green : 'rgba(var(--ov),.12)', cursor:'pointer', position:'relative', transition:'background .2s', flexShrink:0 }}>
                <div style={{ position:'absolute', top:3, width:16, height:16, borderRadius:'50%', background:'#fff', left: s.enabled ? 21 : 3, transition:'left .2s', boxShadow:'0 1px 4px rgba(0,0,0,.4)' }}/>
              </div>
              <span style={{ fontSize:12, color:`${C.cream}88`, fontWeight:600 }}>{s.enabled ? (en ? 'Active' : 'פעיל') : (en ? 'Disabled' : 'כבוי')}</span>
            </label>
            <button onClick={() => remove(s.id)} style={{ background:'none', border:'none', color:'rgba(180,69,63,.7)', cursor:'pointer', fontSize:12, fontFamily:'inherit', display:'flex', alignItems:'center', gap:5 }}>
              <FaTrash size={11}/> {en ? 'Remove' : 'הסר'}
            </button>
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
            <div>
              <label style={lbl}>{en ? 'Account name' : 'שם החשבון'}</label>
              <input type="text" value={s.name} onChange={e => update(s.id, { name: e.target.value })}
                placeholder={en ? 'e.g. Afik Hanahal' : 'לדוגמה: אפיק הנחל'} style={inp}/>
            </div>
            <div>
              <label style={lbl}>{en ? 'Ad account ID' : 'מזהה חשבון פרסום (Ad Account ID)'}</label>
              <input type="text" value={s.adAccountId} onChange={e => update(s.id, { adAccountId: e.target.value })}
                placeholder="1130143728423686" style={{ ...inp, direction:'ltr', fontFamily:'monospace', fontSize:12 }}/>
            </div>
            <div style={{ gridColumn:'1/-1' }}>
              <label style={lbl}>
                {en ? 'Facebook Page ID — required for lead sync' : 'מזהה דף פייסבוק (Page ID) — חובה לסנכרון לידים'}
              </label>
              <input type="text" value={s.pageId} onChange={e => update(s.id, { pageId: e.target.value })}
                placeholder={en ? 'The page the campaigns collect leads on' : 'הדף שעליו הקמפיינים אוספים לידים'}
                style={{ ...inp, direction:'ltr', fontFamily:'monospace', fontSize:12, borderColor: s.pageId ? `${C.purple}33` : 'rgba(201,165,74,.6)' }}/>
            </div>
          </div>
        </div>
      ))}

      {/* Actions */}
      <div style={{ display:'flex', gap:8, alignItems:'center', flexWrap:'wrap', marginTop:4 }}>
        <button onClick={save}
          style={{ padding:'9px 20px', background:`${C.purple}22`, border:`1px solid ${C.purple}44`, borderRadius:8, color: saved ? C.green : C.purple, fontWeight:700, fontSize:12, cursor:'pointer', fontFamily:'inherit' }}>
          {saved ? (en ? '✓ Saved' : '✓ נשמר') : (en ? 'Save accounts' : 'שמור חשבונות')}
        </button>
        <button onClick={add}
          style={{ padding:'9px 16px', background:'transparent', border:`1px dashed ${C.purple}55`, borderRadius:8, color:C.purple, fontWeight:700, fontSize:12, cursor:'pointer', fontFamily:'inherit' }}>
          + {en ? 'Add account' : 'הוסף חשבון'}
        </button>
      </div>

      {/* How to find the Page ID */}
      <div style={{ background:'rgba(24,119,242,.06)', border:'1px solid rgba(24,119,242,.2)', borderRadius:8, padding:'12px 14px', fontSize:12, color:`${C.cream}88`, lineHeight:1.9, direction:'rtl', marginTop:14 }}>
        <strong style={{ color:'#1877F2' }}>{en ? 'How to find the Page ID:' : 'איך מוצאים את ה-Page ID:'}</strong><br/>
        {en ? (
          <>1. Open the Facebook Page → <strong style={{ color:C.cream }}>Settings → About / Page transparency</strong><br/>
          2. Copy the numeric <strong style={{ color:C.cream }}>Page ID</strong> shown there<br/>
          3. Paste it above and press “Save accounts”</>
        ) : (
          <>1. כנס לדף הפייסבוק של הקמפיין → <strong style={{ color:C.cream }}>הגדרות → פרטים / שקיפות הדף</strong><br/>
          2. העתק את ה-<strong style={{ color:C.cream }}>Page ID</strong> המספרי שמופיע שם<br/>
          3. הדבק אותו למעלה ולחץ "שמור חשבונות"</>
        )}
        <br/>
        <span style={{ color:`${C.cream}55`, fontSize:11 }}>
          {en
            ? '* If this account’s campaigns use the main page above, leads already flow — no Page ID needed.'
            : '* אם הקמפיינים של החשבון הזה רצים על הדף הראשי שלמעלה — הלידים כבר זורמים ואין צורך ב-Page ID.'}
        </span>
      </div>
    </div>
  )
}

// ─── PASSWORD PROMPT ──────────────────────────────────────────────────────────

export default AdminPanel
