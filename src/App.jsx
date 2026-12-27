import { adminToken, adminLogout, checkSession, adminUser } from './adminAuth.js'
import { gaEvent } from './lib/gaEvent.js'
import { mergeServerProps } from './lib/propMerge.js'
import { useState, useEffect, useRef, useCallback, createContext, useContext, useMemo, lazy, Suspense, Component } from 'react'
import { useAdminTheme, ADMIN_DARK_C, ADMIN_LIGHT_C } from './adminTheme.js'
import { isRealEstateArticle } from '../lib/news/classify.js'
import { reloadOnce } from './lib/appVersion.js'
import AccessibilityWidget from './AccessibilityWidget.jsx'
import CookieConsent from './CookieConsent.jsx'
import { SITE_CSS } from '../lib/app-style.js'
import { DEFAULT_STATS } from '../lib/site-stats.js'
import { WA_PATH } from '../lib/side-buttons.js'
import { featured } from '../lib/prop-view.js'
import { Header, Menu, Footer, FootBar, ContactDialog } from './site/Shell.jsx'
import { Hero, LandHub, Services, Process, Ceo, Story, Reviews, News, Faq, About, Contact, Playlist } from './site/Sections.jsx'
import { Properties } from './site/Properties.jsx'
import { PropertyWindow } from './site/PropertyWindow.jsx'
import { Archive } from './site/Archive.jsx'
// PropertyWizard (2k+ lines, admin-only) is lazy-loaded below. Its propertyToWizardData
// helper is dynamically imported at the edit call sites so it never pulls the wizard
// (and its GovMapWidget dependency) into the public bundle.
// NOTE: @supabase/supabase-js is heavy and only used by the admin realtime channel
// below — it is imported dynamically there (not here) so the public bundle stays lean.
// A screen's file that is missing = this tab runs an older deploy: reload into the new one (at most once a minute — the old
// once-per-session flag left the second stale screen of the day broken)
function lazyWithRetry(fn) {
  return lazy(() => fn().catch(err => {
    if (reloadOnce('chunk')) return new Promise(() => {})
    throw err
  }))
}
const LeadsBoard   = lazyWithRetry(() => import('./LeadsBoard.jsx'))
const GreenAPIChat = lazyWithRetry(() => import('./GreenAPIChat.jsx'))
const MetaLeadsTab      = lazyWithRetry(() => import('./MetaLeadsTab.jsx'))
const SupermetricsTab   = lazyWithRetry(() => import('./SupermetricsTab.jsx'))
// On-demand, heavy single-purpose modules — lazy so the public bundle stays lean.
const RealEstateCalc    = lazyWithRetry(() => import('./RealEstateCalc.jsx'))
const GovMapWidget      = lazyWithRetry(() => import('./GovMapWidget.jsx'))

// A callback with a stable identity that always runs the latest version (for props of memoized children)
function useStableFn(fn) {
  const ref = useRef(fn)
  ref.current = fn
  return useCallback((...args) => ref.current(...args), [])
}

// Keeps a failing optional part (e.g. the map chunk on a flaky mobile connection) from taking the
// whole page down with it: the property window stays open and just shows a small notice instead.
class SectionBoundary extends Component {
  constructor(p) { super(p); this.state = { failed: false } }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(e) { console.warn('[section] failed to render:', e && e.message) }
  render() { return this.state.failed ? (this.props.fallback ?? null) : this.props.children }
}
const GlobalCss         = lazyWithRetry(() => import('./GlobalCss.jsx'))
const PropertyWizard    = lazyWithRetry(() => import('./PropertyWizard.jsx'))
import { FaChevronLeft, FaChevronRight, FaRulerCombined, FaCar, FaSwimmingPool, FaBuilding, FaBoxOpen, FaTree, FaSnowflake, FaShieldAlt, FaCouch, FaTools, FaCompass, FaLeaf, FaCalendarAlt, FaSun, FaFileAlt, FaHome, FaMoneyBill, FaSearch, FaBalanceScale, FaHandshake, FaTrophy, FaHardHat, FaLock, FaKey, FaBolt, FaChartLine, FaEye, FaWheelchair, FaFire, FaStore, FaCamera, FaWifi, FaIndustry, FaUtensils, FaDoorOpen, FaUserShield } from 'react-icons/fa'
import { photoUrl } from '../lib/img-url.js'
import HOME from '../content/home.json'
import { homeLegacy } from '../lib/home-content.js'
import { routeForPath, sectionPath, switchLangPath, routeMeta, propertyHead } from '../lib/site-routes.js'
import { notifyPropertiesChanged, pushSnapshot, mirrorProperty } from './siteRebuild.js'
import { externalizeInlinePhotos } from './inlinePhotos.js'
import { pricePerSqm as sqmPrice } from '../lib/price-sqm.js'

// ─── SERVER CONFIG ────────────────────────────────────────────────────────────
// Set VITE_API_URL in Vercel env vars to point at your Render server.
const API_BASE     = (import.meta.env.VITE_API_URL || 'https://afik-hanahal-server.onrender.com').replace(/\/$/, '')
// In production, contacts CRUD goes through Vercel → Supabase (never sleeps).
// In dev, fall back to the Render server so local testing still works.
const CONTACTS_API = import.meta.env.PROD ? '' : API_BASE

// Context captured with every website lead so the admin can see where it came from:
// page + hash, referrer, UTM parameters and device. Stored server-side in contacts.crm_data.origin.
// Campaign parameters of the visit's landing URL (e.g. an ad → /p/<id>?utm_source=facebook) are kept for the whole
// session, so a lead that browses a few properties before leaving details is still credited to that ad.
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid']
try {
  const u0 = new URL(window.location.href), first = {}
  for (const k of UTM_KEYS) if (u0.searchParams.get(k)) first[k] = u0.searchParams.get(k).slice(0, 120)
  if (Object.keys(first).length) sessionStorage.setItem('afik_utm', JSON.stringify(first))
} catch {}
function leadOrigin() {
  try {
    const u = new URL(window.location.href)
    let utm = {}
    for (const k of UTM_KEYS)
      if (u.searchParams.get(k)) utm[k] = u.searchParams.get(k).slice(0, 120)
    if (!Object.keys(utm).length) { try { utm = JSON.parse(sessionStorage.getItem('afik_utm') || '{}') || {} } catch {} }
    const ref = document.referrer && !document.referrer.includes(u.hostname) ? document.referrer.slice(0, 200) : ''
    return { page: (u.pathname + u.hash).slice(0, 160), referrer: ref, utm, device: /Mobi|Android/i.test(navigator.userAgent) ? 'mobile' : 'desktop' }
  } catch { return {} }
}

// Conditional GET for everything the admin panel polls. Remembers the ETag of the last body per URL
// and sends If-None-Match, so an unchanged list costs an empty 304 instead of the whole payload
// (both Render and Vercel bill outbound bytes). Returns { ok, changed, data }.
const _etagCache = new Map()
async function condFetchJson(url, headers = {}, opts = {}) {
  const prev = _etagCache.get(url)
  const r = await fetch(url, { ...opts, headers: { ...headers, ...(prev?.etag ? { 'If-None-Match': prev.etag } : {}) } })
  if (r.status === 304) return prev ? { ok: true, changed: false, data: prev.data } : { ok: false, changed: false, data: null }
  if (!r.ok) { let error = ''; try { const d = await r.json(); error = String(d?.error || d?.message || '') } catch {} return { ok: false, changed: false, data: null, status: r.status, error } }
  const data = await r.json()
  const etag = r.headers.get('etag')
  if (etag) _etagCache.set(url, { etag, data }); else _etagCache.delete(url)
  return { ok: true, changed: true, data }
}

// The admin's full property list (hidden ones included): straight from Render while it answers, otherwise through
// Vercel — /api/properties with the admin token falls back to the Supabase properties table (the source of truth,
// lib/property-store.js). Render sleeps / gets suspended; a publish or a save made meanwhile lives in that table, so
// the panel must never be left with only its old local copy. → the list (array) or throws.
async function fetchAdminProperties({ timeoutMs = 8000, skipRender = false } = {}) {
  const headers = { Authorization: `Bearer ${adminToken()}` }
  if (API_BASE && !skipRender) {
    try {
      const r = await fetch(`${API_BASE}/api/properties`, { headers, signal: AbortSignal.timeout(timeoutMs) })
      if (r.ok) { const d = await r.json(); if (Array.isArray(d) && d.length) return d }
    } catch {}
  }
  const r = await fetch('/api/properties', { headers, signal: AbortSignal.timeout(20000) })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  const d = await r.json()
  if (!Array.isArray(d)) throw new Error('not a list')
  return d
}

// ─── THEME COLOURS ────────────────────────────────────────────────────────────
const DARK_C  = { bg:'#09090F', purple:'#8490D8', green:'#82F67F', cream:'#E8E4D8', card:'#0E0E1C' }
// the public site's windows that still take a palette (privacy, news archive, calculator, cookies): the colours of lib/page-style.js
// a page built with its first screen in the HTML already carries this stylesheet (lib/site-static.js)
const HAS_CSS = typeof document !== 'undefined' && !!document.getElementById('sx-css')
const LIGHT_C = { bg:'#FFFFFF', purple:'#3F4EB0', green:'#1A6818', cream:'#1C2050', card:'#FFFFFF' }
const TR = {
  he: {
    nav: { home:'ראשי', ceo:'המנכ״ל', story:'הסיפור', process:'תהליך', services:'שירותים', testimonials:'לקוחות', properties:'נכסים', news:'מה חדש', faq:'שאלות נפוצות', about:'אודות', contact:'צרו קשר' },
    teamTitle:'הצוות שלנו', teamDesc:'האנשים שמאחורי כל עסקה',
    quickNav:'ניווט מהיר', talkToUs:'דברו איתנו', sendMsg:'שלח הודעה',
    accessibility:'הצהרת נגישות', privacy:'מדיניות פרטיות',
    landTitle:'קרקעות ומגרשים', landForSale:'מגרשים למכירה', landBrokerage:'שיווק ותיווך קרקעות', landInvest:'השקעה בקרקע', landCheck:'בדיקת קרקע לפני קנייה', landRezoning:'שינוי ייעוד ותב"ע', landAgri:'השקעה בקרקע חקלאית', landSharon:'קרקעות בשרון', landHod:'קרקעות בהוד השרון',
    knowledge:'ידע ומדריכים', hubServices:'השירותים שלנו', hubAreas:'אזורי פעילות', hubGuides:'מדריכים', hubGlossary:'מילון מונחים', hubTools:'כלים ומחשבונים', hubFaq:'שאלות ותשובות', hubCompany:'על החברה',
    copyright:'© 2026 אפיק הנחל — ייזום שיווק ותיווך. כל הזכויות שמורות.',
    calcNav:'מחשבון', waTitle:'WhatsApp', sharedLoading:'טוען את הנכס…', mapUnavailable:'המפה לא נטענה כרגע — שאר פרטי הנכס זמינים.',
    hoursLabel: 'שעות פעילות',
    operatingArea: 'אזור פעילות',
    adminProperties: 'ניהול נכסים',
    allProperties: 'הכל',
    regionFilter: 'אזור:',
    typeFilter: 'סוג:',
    allTypes: 'כל הסוגים',
    noProperties: 'לא נמצאו נכסים התואמים את הפילטרים',
    propsUnavailable: 'הנכסים לא נטענו כרגע — נסו שוב בעוד רגע, או כתבו לנו בוואטסאפ ונשלח את הרשימה המלאה.',
    propsRetry: 'נסו שוב',
    sortLabel: 'מיון', sortRecommended: 'מומלץ', sortNewest: 'חדש ביותר', sortPriceAsc: 'מחיר: מהנמוך לגבוה', sortPriceDesc: 'מחיר: מהגבוה לנמוך',
    cityLabel: 'עיר', allCities: 'כל הערים', maxPriceLabel: 'עד מחיר', anyPrice: 'ללא הגבלה', roomsLabel: 'חדרים', roomsAny: 'הכל',
    favorites: 'המועדפים שלי', favAdd: 'שמירה למועדפים', favRemove: 'הסרה מהמועדפים', noFavs: 'עדיין לא שמרתם נכסים. לחצו על הלב בכרטיס נכס כדי לשמור אותו כאן.',
    clearFilters: 'נקה סינון', newBadge: 'חדש', perSqm: 'למ״ר', shareProp: 'שיתוף', linkCopied: 'הקישור הועתק!', shareWa: 'שיתוף ב-WhatsApp', copyLink: 'העתקת קישור',
    showingOf: 'מציג {shown} מתוך {total} נכסים', loadMoreProps: 'הצג עוד נכסים', showAllProps: 'הצג את כל {total} הנכסים', allPropsShown: 'כל {total} הנכסים מוצגים', collapseProps: 'כווץ רשימה', listViewProps: 'לכל {total} הנכסים ברשימה', carouselViewProps: 'חזרה לגלילה', swipeHint: 'החליקו לנכס הבא', nextProp: 'הנכס הבא', prevProp: 'הנכס הקודם', availableCount: '{n} נכסים זמינים',
    haveProperty: 'יש לך קרקע, מגרש או נכס?',
    propertyDesc: 'בין אם שדה חקלאי, מגרש ירושה או נכס שרוצים לשווק, נבחן יחד את הפוטנציאל',
    contactUsBtn: 'פנה אלינו ←',
    newsBadge: 'עדכונים שוטפים',
    newsH2: 'מה חדש בתחום הנדל"ן',
    newsArchiveBtn: 'כתבות ישנות',
    newsDisclaimer: 'כל בוקר מתחלפות שתי כתבות בכתבות חדשות ממקורות שונים · כתבות נדל״ן בלבד · אפיק הנחל אינה אחראית לתוכן הכתבות',
    newsErrorMsg: 'לא ניתן לטעון כתבות כרגע',
    newsErrorSub: 'ייתכן בעיית חיבור — נסה שוב',
    newsRetry: 'נסה שוב',
    footerDesc: 'חברה יזמית מובילה לאיתור, שיווק וליווי עסקאות קרקע בכל רחבי ישראל.',
    phoneLabel: 'טלפון',
    whatsappSend: 'שלח הודעה',
    operatingAreaLabel: 'אזור פעילות',
    sendMessageBtn: 'שלח הודעה',
    switchToEnglish: 'Switch to English',
    switchToHebrew: 'עבור לעברית',
    language: 'שפה',
  },
  en: {
    nav: { home:'Home', ceo:'CEO', story:'Story', process:'Process', services:'Services', testimonials:'Clients', properties:'Properties', news:'News', faq:'FAQ', about:'About', contact:'Contact' },
    teamTitle:'Our Team', teamDesc:'The people behind every deal',
    quickNav:'Quick Navigation', talkToUs:'Talk to Us', sendMsg:'Send Message',
    accessibility:'Accessibility Statement', privacy:'Privacy Policy',
    landTitle:'Land & plots', landForSale:'Plots for sale', landBrokerage:'Land brokerage', landInvest:'Land investment', landCheck:'Land due diligence', landRezoning:'Rezoning & zoning plans', landAgri:'Agricultural land', landSharon:'Land in the Sharon region', landHod:'Land in Hod HaSharon',
    knowledge:'Knowledge & Guides', hubServices:'Our services', hubAreas:'Areas we serve', hubGuides:'Guides', hubGlossary:'Glossary', hubTools:'Tools & calculators', hubFaq:'FAQ', hubCompany:'About the company',
    copyright:'© 2026 Afik Hanahal — Real Estate Marketing. All rights reserved.',
    calcNav:'Calc', waTitle:'WhatsApp', sharedLoading:'Loading the property…', mapUnavailable:'The map could not load right now — all other property details are available.',
    hoursLabel: 'Business Hours',
    operatingArea: 'Service Area',
    adminProperties: 'Manage Properties',
    allProperties: 'All',
    regionFilter: 'Region:',
    typeFilter: 'Type:',
    allTypes: 'All Types',
    noProperties: 'No properties match the selected filters',
    propsUnavailable: 'The listings could not be loaded right now — try again in a moment, or message us on WhatsApp for the full list.',
    propsRetry: 'Try again',
    sortLabel: 'Sort', sortRecommended: 'Recommended', sortNewest: 'Newest', sortPriceAsc: 'Price: low to high', sortPriceDesc: 'Price: high to low',
    cityLabel: 'City', allCities: 'All cities', maxPriceLabel: 'Max price', anyPrice: 'No limit', roomsLabel: 'Rooms', roomsAny: 'Any',
    favorites: 'My favourites', favAdd: 'Save to favourites', favRemove: 'Remove from favourites', noFavs: 'No saved properties yet. Tap the heart on a property card to keep it here.',
    clearFilters: 'Clear filters', newBadge: 'New', perSqm: 'per m²', shareProp: 'Share', linkCopied: 'Link copied!', shareWa: 'Share on WhatsApp', copyLink: 'Copy link',
    showingOf: 'Showing {shown} of {total} properties', loadMoreProps: 'Show more properties', showAllProps: 'Show all {total} properties', allPropsShown: 'All {total} properties are shown', collapseProps: 'Collapse list', listViewProps: 'See all {total} properties as a list', carouselViewProps: 'Back to swipe view', swipeHint: 'Swipe for the next property', nextProp: 'Next property', prevProp: 'Previous property', availableCount: '{n} properties available',
    haveProperty: 'Have land, a plot, or a property?',
    propertyDesc: 'Whether it\'s an agricultural field, an inherited plot, or a property you want to market, let\'s look at the potential together',
    contactUsBtn: 'Contact Us →',
    newsBadge: 'Latest Updates',
    newsH2: "What's New in Real Estate",
    newsArchiveBtn: 'Archive',
    newsDisclaimer: 'Two articles rotate every morning from different outlets · real-estate news only · Afik Hanahal is not responsible for article content',
    newsErrorMsg: 'Unable to load articles right now',
    newsErrorSub: 'Connection issue — please try again',
    newsRetry: 'Retry',
    footerDesc: 'Leading entrepreneurial company for locating, marketing and accompanying real estate transactions across Israel.',
    phoneLabel: 'Phone',
    whatsappSend: 'Send Message',
    operatingAreaLabel: 'Service Area',
    sendMessageBtn: 'Send Message',
    switchToEnglish: 'עברית',
    switchToHebrew: 'English',
    language: 'Language',
  }
}
// Homepage texts, lists and office details live in content/home.json (edited from the admin's content tab)
const HOME_LEGACY = homeLegacy(HOME)
Object.assign(TR.he, HOME_LEGACY.tr.he)
Object.assign(TR.en, HOME_LEGACY.tr.en)
const OFFICE = HOME.office

// ─── CONTENT PREVIEW (admin → "תוכן האתר") ───────────────────────────────────
// /?cms-preview=1 inside the admin's preview frame: the editor posts its draft and the page re-renders with it at once.
// Nothing is saved; no analytics / pixel (index.html), no cookie banner, links don't navigate away.
const CMS_PREVIEW = typeof window !== 'undefined' && window.parent !== window && /[?&]cms-preview=1(&|$)/.test(window.location.search)
// Puts a draft into the module-level content every section reads (TR, the data arrays, OFFICE, HOME) — in place, so
// every reference stays valid; the caller then bumps the context so the sections re-render. → false on a broken draft.
function applyHomeDraft(next) {
  let L
  try { L = homeLegacy(next) } catch { return false }
  const swap = (arr, items) => { arr.splice(0, arr.length, ...items) }
  for (const lang of ['he', 'en']) Object.assign(TR[lang], L.tr[lang])
  swap(PROCESS_STEPS, L.process.map(withIcon))
  swap(SERVICES, L.services.map(withIcon))
  swap(TESTIMONIALS_DATA, L.testimonials)
  swap(FAQS, L.faqs)
  swap(TYPEWRITER_HE, L.typewriter.he)
  swap(TYPEWRITER_EN, L.typewriter.en)
  Object.assign(OFFICE, next.office)
  for (const k of Object.keys(next)) if (k !== 'office') HOME[k] = next[k]
  return true
}
const ThemeCtx = createContext({ C: LIGHT_C, isDark: false, toggleTheme: () => {}, lang: 'he', setLang: () => {}, logoNavSize: 70, setLogoNavSize: () => {} })
const useTheme = () => useContext(ThemeCtx)

// ─── NAV ──────────────────────────────────────────────────────────────────────
// Tiny template helper for TR strings with {placeholders}
const fmtT = (str, vars) => String(str || '').replace(/\{(\w+)\}/g, (_, k) => (vars && vars[k] !== undefined ? vars[k] : ''))

// Static, crawlable content hubs (built by scripts/build-content.mjs) — real links, not scroll anchors
const HUB_LINKS = [['services','hubServices'], ['areas','hubAreas'], ['guides','hubGuides'], ['glossary','hubGlossary'], ['tools','hubTools'], ['faq','hubFaq'], ['company','hubCompany']]
const hubHref = (lang, hub) => (lang === 'en' ? '/en/' : '/') + hub + '/'
// The land pages people search for most, linked straight from every page of the app (the homepage carries the most weight)
const LAND_LINKS = [['services/land-for-sale','landForSale'], ['services/land-brokerage','landBrokerage'], ['services/land-investment','landInvest'], ['guides/land-due-diligence-checklist','landCheck'], ['guides/rezoning-process','landRezoning'], ['guides/agricultural-land-investment','landAgri'], ['areas/sharon-region','landSharon'], ['areas/hod-hasharon','landHod']]

// The tab's title, description and canonical follow the section on its address (lib/site-routes.js routeMeta)
function applyRouteMeta(id, lang) {
  try {
    const m = routeMeta(id, lang)
    document.title = m.title
    document.querySelector('meta[name="description"]')?.setAttribute('content', m.desc)
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', m.canonical)
  } catch { /* never block navigation */ }
}
// A property open on the page: the head is the property's own (canonical /p/<id>, its title), never the section's under it —
// Google reads the head after the JavaScript ran, and a property page that pointed at /properties/ was left out of the index
function applyPropertyMeta(p, lang) {
  try {
    const h = propertyHead(p, lang)
    if (!h) return false
    document.title = h.title
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', h.canonical)
    return true
  } catch { return false }
}
const propInAddress = () => { try { return !!new URLSearchParams(window.location.search).get('p') } catch { return false } }
// Scroll to a section that may not be drawn yet (lazy sections, photos above it still loading): wait for it, then correct twice
// as the page above settles — unless the reader has started scrolling by themselves
function scrollToSection(id, { smooth = false } = {}) {
  let moved = false, tries = 0
  const stop = () => { moved = true }
  const opts = { passive: true, once: true }
  window.addEventListener('wheel', stop, opts); window.addEventListener('touchstart', stop, opts); window.addEventListener('keydown', stop, opts)
  const go = (behavior) => {
    if (moved) return
    const el = document.getElementById(id)
    if (!el) { if (tries++ < 50) setTimeout(() => go(behavior), 100); return }
    el.scrollIntoView({ behavior, block: 'start' })
  }
  go(smooth ? 'smooth' : 'auto')
  setTimeout(() => go('auto'), 900)
  setTimeout(() => { go('auto'); window.removeEventListener('wheel', stop); window.removeEventListener('touchstart', stop); window.removeEventListener('keydown', stop) }, 2200)
}

const NAV_LINKS = [
  { id:'home',       label:'ראשי' },
  { id:'ceo',        label:'המנכ״ל' },
  { id:'story',      label:'הסיפור' },
  { id:'process',    label:'תהליך' },
  { id:'services',      label:'שירותים' },
  { id:'testimonials',  label:'לקוחות' },
  { id:'properties',    label:'נכסים' },
  { id:'news',          label:'מה חדש' },
  { id:'faq',        label:'שאלות נפוצות' },
  { id:'about',      label:'אודות' },
  { id:'contact',    label:'צרו קשר' },
]

// ─── TEAM DATA ────────────────────────────────────────────────────────────────
const TEAM = [
  { name:'ישראל בן יהודה', en_name:'Israel Ben-Yehuda', role:'מייסד ומנכ״ל', en_role:'Founder & CEO', photo:'/img/ceo.webp' },
  { name:'יוסי כהן', en_name:'Yossi Cohen', role:'מנהל עסקאות בכיר', en_role:'Senior Deals Manager', photo:'' },
  { name:'רחל אברהם', en_name:'Rachel Avraham', role:'יועצת נדל״ן', en_role:'Real Estate Advisor', photo:'' },
  { name:'דוד לוי', en_name:'David Levy', role:'מנהל שיווק', en_role:'Marketing Manager', photo:'' },
]

// ─── DATA ─────────────────────────────────────────────────────────────────────
const P = '#8490D8'  // purple accent — static for data arrays
const G = '#82F67F'  // green accent  — static for data arrays
const HOME_ICONS = { FaSearch, FaBalanceScale, FaMoneyBill, FaHandshake, FaFileAlt, FaTrophy, FaChartLine, FaEye, FaHardHat, FaKey }
// icon / accent names → the component and color the sections draw (the names themselves are never rendered)
const withIcon = ({ icon, accent, ...s }) => ({ ...s, Icon: HOME_ICONS[icon] || FaSearch, color: accent === 'green' ? G : P })

const PROCESS_STEPS = HOME_LEGACY.process.map(withIcon)

const SERVICES = HOME_LEGACY.services.map(withIcon)

const DEFAULT_SHARON = [
  { city:'הרצליה',    en_city:'Herzliya',     count:12, type:'נכסים בלעדיים', en_type:'Exclusive Properties' },
  { city:'כפר סבא',   en_city:'Kfar Saba',    count:8,  type:'מגרשים פרטיים', en_type:'Private Plots' },
  { city:'רעננה',     en_city:"Ra'anana",     count:6,  type:'קרקעות יזמיות', en_type:'Entrepreneurial Land' },
  { city:'הוד השרון', en_city:'Hod HaSharon', count:9,  type:'נכסים בלעדיים', en_type:'Exclusive Properties' },
]

// ─── MOVING CONTENT CAN BE PAUSED (IS 5568 · WCAG 2.2.2) ──────────────────────
// One switch for the typewriter, the services ticker, the testimonials carousel and the decorative animations;
// remembered in this browser, and on by itself for people who asked their device for reduced motion
const MOTION_KEY = 'afik_motion_paused'
const motionStore = {
  paused: (() => { try { const v = localStorage.getItem(MOTION_KEY); if (v != null) return v === '1'; return window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false } })(),
  subs: new Set(),
}
if (typeof document !== 'undefined') document.documentElement.classList.toggle('motion-paused', motionStore.paused)
// The accessibility menu's "עצור אנימציות" (html.a11y-noanim) pauses the moving content too — the hero's typing line has
// no pause button of its own (the office asked to remove it), so that menu is its way to stop (IS 5568 · WCAG 2.2.2)
const a11yNoAnim = () => typeof document !== 'undefined' && document.documentElement.classList.contains('a11y-noanim')
if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
  let last = a11yNoAnim()
  new MutationObserver(() => { const now = a11yNoAnim(); if (now !== last) { last = now; motionStore.subs.forEach(f => f(motionStore.paused)) } })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
}
function useMotionPaused() {
  const [p, setP] = useState(motionStore.paused)
  const [, bump] = useState(0)
  useEffect(() => {
    const f = v => { setP(v); bump(n => n + 1) }
    motionStore.subs.add(f); return () => { motionStore.subs.delete(f) }
  }, [])
  return p || a11yNoAnim()
}

const TYPEWRITER_HE = HOME_LEGACY.typewriter.he
const TYPEWRITER_EN = HOME_LEGACY.typewriter.en

// ─── LOGO ─────────────────────────────────────────────────────────────────────
function Logo({ size=52 }) {
  const { isDark, lang } = useTheme()
  return (
    <img src="/logo.svg" alt={lang === 'en' ? 'Afik Hanahal – Real Estate Marketing & Brokerage' : 'אפיק הנחל - ייזום שיווק ותיווך'}
      style={{ height:size, width:'auto', objectFit:'contain', display:'block',
               filter: isDark ? 'none' : 'invert(1)' }}/>
  )
}

// ─── CONTACT MODAL ────────────────────────────────────────────────────────────
const LEADS_STORE    = 'afik_leads_v1'
const LEADS_DELETED  = 'afik_leads_deleted_v1'
const LEADS_TRASH    = 'afik_leads_trash_v1'
const WA_KEY         = 'afik_wa_settings'
const ANALYTICS_KEY  = 'afik_analytics_v2'
// Additional Meta lead-source pages (beyond the main page hardcoded in MetaLeadsTab).
// Shape: [{ id, name, adAccountId, pageId, enabled }]. Read by MetaLeadsTab sync,
// managed in the Settings → "מקורות לידים — Meta" card, synced to cloud as `metaLeadSources`.
const META_LEAD_PAGES_KEY = 'afik_meta_lead_pages'
const WA_DEFAULT_TEMPLATE = `היי {name}, תודה שפניתם לאפיק הנחל.
קיבלנו את הפרטים שהשארתם ונשמח לדבר כמה דקות. מתי נוח שנתקשר?`
const _WA_V4_DEFAULT = `היי {name}, כאן ישראל מאפיק הנחל.
קיבלתי את הפרטים שהשארת ואשמח לדבר כמה דקות.
מתי נוח שאתקשר?`
const _WA_V3_DEFAULT = `שלום {name},
תודה שפנית לאפיק הנחל, קיבלנו את הפרטים שלך.
נשמח לתאם שיחה קצרה. מתי נוח לך שנדבר?

צוות אפיק הנחל`
const _WA_PREV_DEFAULT = `היי {name} 👋
תודה שהשארת פרטים!
ראינו את הפנייה שלך

מתי נוח לך לדבר? נשמח לתאם שיחה

צוות אפיק הנחל`

// One-time migration: if the saved WA template still equals the OLD pre-2026
// default (which said "תודה שפנית לאפיק הנחל" and had no "צוות אפיק הנחל"
// signature), upgrade it to the new WA_DEFAULT_TEMPLATE. Any user-customized
// template is left untouched. Runs once per browser.
const _WA_OLD_DEFAULT = `היי {name} 👋
תודה שפנית לאפיק הנחל!
ראינו את הפנייה שלך

מתי נוח לך לדבר? נשמח לתאם שיחה`
try {
  const _waMigKey = 'afik_wa_template_v5'
  if (!localStorage.getItem(_waMigKey)) {
    const _saved = JSON.parse(localStorage.getItem(WA_KEY) || '{}')
    const _tpl = (_saved.template || '').trim()
    if (!_tpl || [_WA_OLD_DEFAULT, _WA_PREV_DEFAULT, _WA_V3_DEFAULT, _WA_V4_DEFAULT].some(d => _tpl === d.trim())) {
      localStorage.setItem(WA_KEY, JSON.stringify({ ..._saved, template: WA_DEFAULT_TEMPLATE }))
    }
    localStorage.setItem(_waMigKey, '1')
  }
} catch {}

function _getDevice() {
  const ua = navigator.userAgent
  if (/Mobi|Android|iPhone/i.test(ua)) return 'mobile'
  if (/iPad|Tablet/i.test(ua)) return 'tablet'
  return 'desktop'
}
function _getSource(ref) {
  if (!ref) return 'ישיר'
  try {
    const h = new URL(ref).hostname.replace('www.','')
    if (/google/.test(h)) return 'Google'
    if (/facebook|fb\.com/.test(h)) return 'Facebook'
    if (/instagram/.test(h)) return 'Instagram'
    if (/wa\.me|whatsapp/.test(h)) return 'WhatsApp'
    if (/bing/.test(h)) return 'Bing'
    if (/yad2/.test(h)) return 'Yad2'
    return h
  } catch { return 'ישיר' }
}
// ── Meta CAPI ─────────────────────────────────────────────────────────────────
function getCookie(name) {
  try {
    const m = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'))
    return m ? m[2] : ''
  } catch { return '' }
}

function sendCAPI(metaEventName, pii = {}, customData = {}) {
  if (CMS_PREVIEW) return
  const event_id = `${metaEventName}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
  // Server-side — hashes PII, deduplicates via event_id
  fetch(`/api/capi`, {   // Vercel's own CAPI function (never Render — its bandwidth is metered)
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      events: [{
        event_name:  metaEventName,
        event_id,
        url:         window.location.href,
        fbp:         getCookie('_fbp'),
        fbc:         getCookie('_fbc'),
        email:       pii.email  || '',
        phone:       pii.phone  || '',
        name:        pii.name   || '',
        custom_data: customData,
      }]
    })
  }).catch(() => {})

  // Browser Pixel — same event_id lets Meta deduplicate with the CAPI event
  try {
    if (!window.fbq) return
    if (metaEventName === 'Lead')        window.fbq('track', 'Lead', customData, { eventID: event_id })
    else if (metaEventName === 'ViewContent') window.fbq('track', 'ViewContent', customData, { eventID: event_id })
    else if (metaEventName === 'PageView')    window.fbq('track', 'PageView', {}, { eventID: event_id })
    else if (metaEventName === 'Contact')     window.fbq('trackCustom', 'Contact', customData, { eventID: event_id })
  } catch {}
}

function trackEvent(name, props = {}) {
  if (CMS_PREVIEW) return   // the admin's content preview is not a visit
  try {
    const all = JSON.parse(localStorage.getItem(ANALYTICS_KEY) || '[]')
    all.push({ n: name, t: Date.now(), ...props })
    localStorage.setItem(ANALYTICS_KEY, JSON.stringify(all.slice(-3000)))
  } catch {}
  // Google Analytics must never receive personal data (its terms): name / email / phone stay out of the event
  // GA gets its own copy: reserved event names renamed, source / medium / campaign keys moved to site_* (src/lib/gaEvent.js)
  try { if (window.gtag) { const e = gaEvent(name, props); window.gtag('event', e.name, e.params) } } catch {}
  // Meta Pixel + CAPI (deduplication handled inside sendCAPI via event_id)
  if (name === 'contact_form')   sendCAPI('Lead',        { email:props.email, phone:props.phone, name:props.name }, { content_name: props.propTitle || '' })
  if (name === 'property_view')  sendCAPI('ViewContent', {}, { content_name: props.title || '' })
  if (name === 'whatsapp_click') sendCAPI('Contact',     {}, { method: 'whatsapp' })
  if (name === 'phone_click')    sendCAPI('Contact',     {}, { method: 'phone' })
}

function toIntlPhone(phone) {
  const d = (phone || '').replace(/\D/g, '')
  if (!d) return ''
  return d.startsWith('972') ? d : d.startsWith('0') ? '972' + d.slice(1) : d
}

// No secrets here — the Green API token lives only in server env (WA_GREENAPI_TOKEN).
// The lead auto-reply is sent server-side from /api/contacts on lead creation.
const WA_DEFAULTS = { provider:'greenapi', instanceId:'7107558519', apiUrl:'https://7107.api.greenapi.com', enabled:true, delayMin:2 }

// Module-level cloud settings cache — populated at app startup from /api/settings
let _cloudSettings = {}
// ES module imports are read-only bindings — the admin chunk mutates this through the setter
export function setCloudSettings(v) { _cloudSettings = v }

// "Book an intro call" → the booking page (/book, src/BookingPage.jsx); ref = where the click came from (kept on the lead)
/** Saves a lead from the public site: this browser's copy, the office's CRM webhook when set, and the server. → false when it wasn't taken. */
async function sendLead(fields) {
  if (CMS_PREVIEW) return true
  const lead = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), email: '', propTitle: '', propLocation: '', ...fields, origin: leadOrigin(), ts: Date.now() }
  try {
    const all = JSON.parse(localStorage.getItem(LEADS_STORE) || '[]')
    all.unshift(lead)
    localStorage.setItem(LEADS_STORE, JSON.stringify(all.slice(0, 2000)))
  } catch {}
  const post = (url) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(lead), keepalive: true })
  try { const wh = _cloudSettings.crmWebhook || localStorage.getItem('afik_crm_webhook'); if (wh) post(wh).catch(() => {}) } catch {}
  // WhatsApp follow-up is handled server-side in /api/contacts
  try { return (await post(`${CONTACTS_API}/api/contacts`)).ok } catch { return false }
}
const bookHref = (src, lang) => `/book?ref=${encodeURIComponent(src)}${lang === 'en' ? '&lang=en' : ''}`
const bookText = (key, lang) => (lang === 'en' ? HOME.booking?.[key]?.en : HOME.booking?.[key]?.he) || ''

// ─── ADMIN PANEL ──────────────────────────────────────────────────────────────
const CATEGORIES_DATA = {
  he: [
    { id:'projects',    label:'פרוייקטים בשיווק', Icon:FaHardHat, types:['וילה','בנייה רוויה','פרויקט חדש','נכס מסחרי','דיור מוגן','בית פרטי'] },
    { id:'land',        label:'מגרשים וקרקעות',   Icon:FaLeaf,    types:['קרקע חקלאית','מגרש לבנייה','קרקע מסחרית','מגרש פינתי','קרקע יזמית'] },
    { id:'apartments',  label:'דירות למכירה',      Icon:FaHome,    types:['דירה','פנטהאוז','דירת גן','דופלקס','וילה','קוטג׳'] },
    { id:'rentals',     label:'נכסים להשכרה',      Icon:FaKey,     types:['דירה','דירת גן','פנטהאוז','דופלקס','בית פרטי','קוטג׳','משרד','חנות'] },
    { id:'commercial',  label:'נכסים מסחריים',     Icon:FaStore,   types:['משרד','חנות','מסחר ושירותים','מחסן / לוגיסטיקה','מבנה תעשייתי','אולם אירועים','קרקע מסחרית','מתחם מסחרי'] },
  ],
  en: [
    { id:'projects',    label:'Projects for Marketing', Icon:FaHardHat, types:['Villa','Multi-family','New Project','Commercial Property','Senior Living','Private Home'] },
    { id:'land',        label:'Plots & Land',   Icon:FaLeaf,    types:['Agricultural Land','Building Plot','Commercial Land','Corner Plot','Development Land'] },
    { id:'apartments',  label:'Apartments for Sale',      Icon:FaHome,    types:['Apartment','Penthouse','Garden Apartment','Duplex','Villa','Cottage'] },
    { id:'rentals',     label:'Properties for Rent',      Icon:FaKey,     types:['Apartment','Garden Apartment','Penthouse','Duplex','Private Home','Cottage','Office','Store'] },
    { id:'commercial',  label:'Commercial Properties',    Icon:FaStore,   types:['Office','Store','Retail & Services','Warehouse / Logistics','Industrial Building','Event Hall','Commercial Land','Commercial Complex'] },
  ]
}

const CATEGORIES = CATEGORIES_DATA.he
const EMPTY_PROP = {
  category:'land', title:'', location:'', neighborhood:'', street:'', region:'השרון',
  type:'קרקע חקלאית', size:'', dunams:'', rooms:'', floor:'', totalFloors:'',
  gush:'', helka:'',
  parking:false, balcony:false, elevator:false, storage:false,
  pool:false, garden:false, safeRoom:false, airCon:false, tornadoAC:false,
  furnished:false, renovated:false, accessible:false, solarBoiler:false, bars:false,
  kosher:false, unit:false, doorman:false, boiler:false,
  zoning:'', buildingRights:'', buildYear:'', direction:'',
  propertyTax:'', houseCommittee:'',
  condition:'', entryDate:'', parkingCount:'', buildSqm:'', balconySqm:'', plotSqm:'',
  price:'', priceNegotiable:false,
  status:'בשיווק', exclusive:false, images:[], logo:'', description:'',
  landingPageUrl:'', videoUrl:'', videoAutoplay:false, mapsUrl:'',
  published: true,
  // Commercial-specific
  annualRent:'', occupancyRate:'', numUnits:'',
  cameras:false, alarm:false, conferenceRoom:false, kitchenette:false, openSpace:false, loadingDock:false, wifi:false,
  commRoom:false, mamak:false,
}

const ALL_AMENITIES = [
  { key:'elevator',      Icon:FaBuilding,     label:'מעלית' },
  { key:'accessible',    Icon:FaWheelchair,   label:'גישה לנכים' },
  { key:'tornadoAC',     Icon:FaSnowflake,    label:'מזגן טורנדו' },
  { key:'airCon',        Icon:FaSnowflake,    label:'מיזוג' },
  { key:'balcony',       Icon:FaSun,          label:'מרפסת' },
  { key:'storage',       Icon:FaBoxOpen,      label:'מחסן' },
  { key:'parking',       Icon:FaCar,          label:'חניה' },
  { key:'pool',          Icon:FaSwimmingPool, label:'בריכה' },
  { key:'garden',        Icon:FaTree,         label:'גינה' },
  { key:'safeRoom',      Icon:FaShieldAlt,    label:'ממ"ד' },
  { key:'furnished',     Icon:FaCouch,        label:'מרוהט' },
  { key:'renovated',     Icon:FaTools,        label:'משופץ' },
  { key:'solarBoiler',   Icon:FaFire,         label:'דוד שמש' },
  { key:'bars',          Icon:FaLock,         label:'סורגים' },
  { key:'kosher',        Icon:FaUtensils,     label:'מטבח כשר' },
  { key:'unit',          Icon:FaDoorOpen,     label:'יחידת דיור' },
  { key:'doorman',       Icon:FaUserShield,   label:'שוער' },
  { key:'boiler',        Icon:FaBolt,         label:'דוד חשמל' },
  // commercial amenities
  { key:'cameras',       Icon:FaCamera,       label:'מצלמות אבטחה' },
  { key:'alarm',         Icon:FaBolt,         label:'אזעקה' },
  { key:'conferenceRoom',Icon:FaCompass,      label:'חדר ישיבות' },
  { key:'kitchenette',   Icon:FaHome,         label:'מטבחון' },
  { key:'openSpace',     Icon:FaRulerCombined,label:'מרחב פתוח' },
  { key:'loadingDock',   Icon:FaIndustry,     label:'רציף פריקה' },
  { key:'wifi',          Icon:FaWifi,         label:'אינטרנט מהיר' },
  { key:'commRoom',      Icon:FaWifi,         label:'חדר תקשורת' },
  { key:'mamak',         Icon:FaShieldAlt,    label:'ממק' },
]

const CONDITION_OPTIONS = ['','חדש מקבלן','חדש (גרו בנכס)','משופץ','שמור','דרוש שיפוץ']
const ENTRY_OPTIONS     = ['','מיידית','כניסה גמישה','לפי הסכם']

const ADMIN_DRAFT_KEY = 'afik_form_draft'

// ─── ADMIN DASHBOARD — lazy chunk (src/AdminPanel.jsx) ─────────────────────
// Only the login prompt and the team-token hook stay here; the dashboard itself is
// downloaded the first time an authenticated admin opens it.
const AdminPanel = lazyWithRetry(() => import('./AdminPanel.jsx'))
const TEAM_KEY = 'afik_team_v1'

function useTeamToken() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const token = params.get('team_token')
    if (!token) return
    try {
      const team = JSON.parse(localStorage.getItem(TEAM_KEY)||'[]')
      const member = team.find(m => m.token === token)
      if (member) {
        const updated = team.map(m => m.token===token ? { ...m, status:'active', lastLogin:Date.now() } : m)
        localStorage.setItem(TEAM_KEY, JSON.stringify(updated))
        sessionStorage.setItem('afik_team_session', JSON.stringify({ ...member, status:'active' }))
        window.history.replaceState({}, '', window.location.pathname)
      }
    } catch {}
  }, [])
}

// the login screen is its own small chunk (src/AdminLogin.jsx); the password is checked on the server only
const AdminLogin = lazyWithRetry(() => import('./AdminLogin.jsx'))
function PasswordPrompt({ onSuccess, onClose, dashboard, mustChange }) {
  return <Suspense fallback={null}><AdminLogin onSuccess={onSuccess} onClose={onClose} dashboard={dashboard} mustChange={mustChange}/></Suspense>
}

// ─── TESTIMONIALS ─────────────────────────────────────────────────────────────
const TESTIMONIALS_DATA = HOME_LEGACY.testimonials

// ─── NEWS SECTION ─────────────────────────────────────────────────────────────
const ARCHIVE_STORE  = 'afik_archive_v1'
const SLOT_COUNT     = 4

// ── Normalise any article shape (Vercel / Supabase / Render / localStorage) ──
function normalizeArticle(a) {
  const url = a.url || a.link || ''
  const raw = a.publishedAt || a.published_at || a.date || null
  const d = raw ? new Date(raw) : null
  const ok = d && !isNaN(d)
  return { id: a.id || url, title: String(a.title || ''), url, link: a.link || url, image: a.image || '', source: a.source || '',
           publishedAt: ok ? d.toISOString() : null, date: ok ? d : null }
}
const newsKey = a => (a.title || '').replace(/\s+/g, '').slice(0, 30)

// ── Fetch the board. Order of trust, each step only if the previous came back short:
//   /api/news          curated board (+ verified pool) — normally answers in ~100 ms
//   /api/news/archive  every verified stored article — a plain Supabase read, always fast
//   Render (legacy)    last resort
// Everything is re-checked by the shared real-estate classifier so nothing off-topic reaches a card.
// If the server says its stored pool covers few outlets (or is stale), ask it to ingest — once per
// 6 h per browser, fire-and-forget. The daily cron does the same at 08:30; this just doesn't wait for it.
function nudgeIngest(reason) {
  // Disabled: the daily Vercel cron is the only ingest. Letting every browser trigger a full
  // news sweep (45 days of rows read + written in Supabase) every 6 h was pure metered egress.
  if (reason) return
  try {
    const KEY = 'afik_news_warm_ts', last = +(localStorage.getItem(KEY) || 0)
    if (Date.now() - last < 6 * 60 * 60 * 1000) return
    localStorage.setItem(KEY, String(Date.now()))
    console.info('[news] nudging /api/cron/warm:', reason)
    fetch('/api/cron/warm', { keepalive: true, signal: AbortSignal.timeout(60000) }).catch(() => {})
  } catch {}
}

async function fetchFreshArticles() {
  const get = (u, ms) => fetch(u, { signal: AbortSignal.timeout(ms) }).then(r => {
    if (!r.ok) return []
    const outlets = +(r.headers.get('X-News-Outlets') || 0)
    if (u === '/api/news' && outlets > 0 && outlets < 4) nudgeIngest(`only ${outlets} outlets in pool`)
    return r.json()
  }).catch(() => [])
  const clean = list => (Array.isArray(list) ? list : []).filter(a => a?.title && (a.url || a.link)).filter(isRealEstateArticle).map(normalizeArticle)
  const seen = new Set()
  const merge = (acc, more) => [...acc, ...more].filter(a => { const k = newsKey(a); if (seen.has(k)) return false; seen.add(k); return true })

  let list = merge([], clean(await get('/api/news', 20000)))
  if (list.length < SLOT_COUNT) list = merge(list, clean(await get('/api/news/archive', 8000)))
  return list   // (the Render feed is no longer asked from the browser — /api/news already falls back to it, edge-cached)
}

// First SLOT_COUNT cards: images first, and as many different outlets as possible
function pickBoard(list) {
  const withImg = [...list.filter(a => a.image), ...list.filter(a => !a.image)]
  const used = new Set(), board = []
  for (const a of withImg) { const k = (a.source || '').trim(); if (board.length < SLOT_COUNT && !used.has(k)) { board.push(a); used.add(k) } }
  for (const a of withImg) { if (board.length >= SLOT_COUNT) break; if (!board.includes(a)) board.push(a) }
  return board
}

// The server swaps 2 of the 4 cards every morning (/api/cron/rotate). The client just shows the
// board, image-bearing cards first, and caches it for 6h so a visitor sees a stable set.
function useRotatingNews() {
  const [articles, setArticles] = useState([])
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState(false)

  const run = useCallback(async (forceReset = false) => {
    try { await runInner(forceReset) }
    catch (e) { console.error('[news] load failed:', e); setError(true); setLoading(false) }
  }, [])

  async function runInner(forceReset) {
    setLoading(true); setError(false)
    const CACHE_KEY = 'afik_news_board_v11'
    const readCache = () => { try { return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null') } catch { return null } }
    const hydrate = list => (list || []).map(normalizeArticle).filter(isRealEstateArticle).slice(0, SLOT_COUNT)

    if (!forceReset) {
      const c = readCache()
      if (c?.articles?.length >= SLOT_COUNT && Date.now() - c.ts < 6 * 60 * 60 * 1000) {
        const cached = hydrate(c.articles)
        if (cached.length >= SLOT_COUNT) { setArticles(cached); setLoading(false); return }
      }
    }

    const fresh = await fetchFreshArticles()
    if (!fresh.length) {
      const cached = hydrate(readCache()?.articles)
      if (cached.length) { setArticles(cached); setLoading(false); return }
      setError(true); setLoading(false); return
    }

    const board = pickBoard(fresh)
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ articles: board, ts: Date.now() })) } catch {}

    // Local archive of everything seen — the archive modal's offline fallback
    try {
      const arch = JSON.parse(localStorage.getItem(ARCHIVE_STORE) || '[]')
      const seen = new Set(arch.map(newsKey))
      fresh.forEach(a => { const k = newsKey(a); if (!seen.has(k)) { arch.unshift({ ...a, archivedAt: Date.now() }); seen.add(k) } })
      localStorage.setItem(ARCHIVE_STORE, JSON.stringify(arch.slice(0, 200)))
    } catch {}

    const newest = Math.max(0, ...fresh.map(a => a.date ? a.date.getTime() : 0))
    if (newest && Date.now() - newest > 36 * 60 * 60 * 1000) nudgeIngest('newest article is > 36h old')
    setArticles(board); setLoading(false)
  }

  useEffect(() => { run() }, [run])

  return { articles, loading, error, reload: () => run(true) }
}

// Client-side og:image fallback via CORS proxy — fires when server-side image is missing
function useOGImage(articleUrl, hasExistingImage, delayMs) {
  const [ogImage, setOgImage] = useState('')
  useEffect(() => {
    if (hasExistingImage || !articleUrl) return
    let cancelled = false
    const timer = setTimeout(async () => {
      if (cancelled) return
      try {
        const proxy = `https://api.allorigins.win/get?url=${encodeURIComponent(articleUrl)}`
        const r = await fetch(proxy, { signal: AbortSignal.timeout(12000) })
        if (!r.ok || cancelled) return
        const json = await r.json()
        if (cancelled || !json.contents) return
        const html = json.contents
        const m = (
          html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
          html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ||
          html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i)
        )
        if (m?.[1] && !cancelled) {
          setOgImage(m[1].replace(/&amp;/g,'&').replace(/&quot;/g,'"'))
        }
      } catch {}
    }, delayMs)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [articleUrl, hasExistingImage, delayMs])
  return ogImage
}

// ─── Privacy Policy Modal (Amendment 13) ────────────────────────────────────
function PrivacyModal({ onClose }) {
  const scrollRef = useRef(null)

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey) }
  }, [onClose])

  const COMPANY = 'אפיק הנחל יזום שיווק תיווך נדלן בע"מ'
  const COMPANY_EN = 'Afik Hanahal Entrepreneurship Marketing Real Estate Ltd.'
  const REG = '517082038'
  const SITE = 'afikhanahal.co.il'
  const ADDRESS = 'הנגר 24, הוד-השרון, מגדלי Amy — מגדל A'
  const PHONE = '055-9811814'
  const EMAIL = OFFICE.email
  const UPDATE_DATE = '20/05/2026'

  const sectionStyle = { marginBottom: 28 }
  const h2Style = { fontSize: 16, fontWeight: 800, color: '#1a1a2e', marginBottom: 10, marginTop: 0, borderBottom: '2px solid #3F4EB0', paddingBottom: 6, letterSpacing: '.01em' }
  const pStyle = { fontSize: 14, color: '#2c2c3e', lineHeight: 1.9, marginBottom: 10, marginTop: 0 }
  const liStyle = { fontSize: 14, color: '#2c2c3e', lineHeight: 1.8, marginBottom: 6 }
  const strongStyle = { color: '#1a1a2e', fontWeight: 700 }
  const infoBox = { background: '#F0F2FF', border: '1px solid #C8CFF5', borderRadius: 10, padding: '16px 20px', marginTop: 8, marginBottom: 12, fontSize: 14, color: '#2c2c3e', lineHeight: 1.9 }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="תיקון 13 לחוק הגנת הפרטיות"
      onClick={e => e.target === e.currentTarget && onClose()}
      style={{
        position: 'fixed', inset: 0, zIndex: 10500,
        background: 'rgba(0,0,0,.6)',
        backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '16px',
      }}
    >
      <div
        ref={scrollRef}
        style={{
          background: '#fff',
          borderRadius: 16,
          width: '100%',
          maxWidth: 760,
          maxHeight: '92vh',
          overflowY: 'auto',
          boxShadow: '0 32px 80px rgba(0,0,0,.35)',
          direction: 'rtl',
          fontFamily: 'Rubik, Heebo, Arial, sans-serif',
        }}
      >
        {/* Header */}
        <div style={{ background: 'linear-gradient(135deg,#1a1a2e 0%,#2d2d5e 100%)', padding: '28px 32px 24px', position: 'sticky', top: 0, zIndex: 1, borderRadius: '16px 16px 0 0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'rgba(200,207,245,.7)', letterSpacing: '.15em', textTransform: 'uppercase', marginBottom: 6 }}>מסמך משפטי רשמי</div>
              <h1 style={{ fontSize: 22, fontWeight: 900, color: '#fff', margin: 0, lineHeight: 1.2 }}>תיקון 13 לחוק הגנת הפרטיות</h1>
              <div style={{ fontSize: 13, color: 'rgba(200,207,245,.75)', marginTop: 6 }}>מדיניות פרטיות · תאריך עדכון אחרון: {UPDATE_DATE}</div>
            </div>
            <button
              onClick={onClose}
              aria-label="סגור"
              style={{ background: 'rgba(255,255,255,.12)', border: 'none', borderRadius: 8, color: '#fff', width: 36, height: 36, cursor: 'pointer', fontSize: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 2 }}
            >✕</button>
          </div>
          {/* Company ID strip */}
          <div style={{ display: 'flex', gap: 20, marginTop: 18, flexWrap: 'wrap' }}>
            {[
              ['חברה', COMPANY],
              ['ח.פ.', REG],
              ['אתר', SITE],
            ].map(([k, v]) => (
              <div key={k} style={{ background: 'rgba(255,255,255,.09)', borderRadius: 7, padding: '5px 12px', fontSize: 12, color: 'rgba(220,225,255,.9)' }}>
                <span style={{ color: 'rgba(200,207,245,.6)', marginLeft: 6 }}>{k}</span>{v}
              </div>
            ))}
          </div>
        </div>

        {/* Body */}
        <div style={{ padding: '32px 36px 40px' }}>

          {/* מבוא */}
          <div style={sectionStyle}>
            <h2 style={h2Style}>מבוא</h2>
            <p style={pStyle}>
              ברוך הבא לאתר האינטרנט ו/או הפלטפורמה ו/או כלל השירותים המוצעים בהם (להלן: <strong style={strongStyle}>"השירותים הדיגיטליים"</strong>) של <strong style={strongStyle}>{COMPANY}</strong> (להלן: <strong style={strongStyle}>"החברה"</strong>).
            </p>
            <p style={pStyle}>
              החברה מייחסת חשיבות רבה לפרטיות המשתמשים בשירותים הדיגיטליים (להלן: <strong style={strongStyle}>"המשתמשים"</strong> או <strong style={strongStyle}>"אתה"</strong>) ופועלת לשמירת המידע האישי שלך. אנו סבורים כי זכותך להכיר ולהבין כיצד אנו אוספים, מעבדים ומשתמשים במידע המתקבל במהלך שימושך בשירותינו. השימוש שלך בשירותים הדיגיטליים כפוף למדיניות פרטיות זו ולתקנון ותנאי השימוש, המהווים הסכם משפטי מחייב בינך לבין החברה.
            </p>
            <p style={pStyle}>
              מדיניות פרטיות זו מפרטת את סוגי המידע הנאספים אודותיך במסגרת השימוש בשירותים הדיגיטליים, וכן את המטרות והשימושים שאנו עושים במידע זה.
            </p>
            <p style={pStyle}>
              החברה שומרת לעצמה את הזכות להפסיק, באופן מלא או חלקי, זמני או קבוע, את פעילות השירותים הדיגיטליים בכל עת. הפסקת השירותים עלולה להתרחש בין היתר לצורך תחזוקה, שדרוג, תיקון תקלות, או כתוצאה מהפרעות או שיבושים זמניים ברשת התקשורת. המשתמש מוותר בזאת מראש על כל טענה, דרישה או תביעה בקשר להפסקות מסוג זה.
            </p>
            <p style={{ ...pStyle, marginBottom: 0 }}>מדיניות זו כתובה בלשון זכר לשם הנוחות בלבד, אך פונה ומתייחסת באופן שווה לכלל המגדרים.</p>
          </div>

          {/* הסכמה */}
          <div style={sectionStyle}>
            <h2 style={h2Style}>הסכמה</h2>
            <p style={pStyle}>
              בעת הרישום לשירותים הדיגיטליים ו/או השימוש בשירות הנך מביע הסכמתך לתנאי מדיניות פרטיות זו. חלק מהשירותים המוצעים בשירותים הדיגיטליים טעונים מסירת מידע אישי, כגון פרטי תקשורת (שם מלא, טלפון, דוא"ל). חשוב לנו להבהיר כי אינך מחויב לפי דין למסור מידע זה, ומסירתו תלויה ברצונך החופשי והסכמתך לשימוש בשירותים הדיגיטליים.
            </p>
            <p style={{ ...pStyle, marginBottom: 0 }}>
              אנו מזמינים אותך לקרוא בעיון את מדיניות הפרטיות, ואם אינך מסכים לה, עליך לחדול מלעשות שימוש נוסף בשירותים הדיגיטליים.
            </p>
          </div>

          {/* הגדרות */}
          <div style={sectionStyle}>
            <h2 style={h2Style}>הגדרות</h2>
            <ul style={{ paddingRight: 18, margin: 0 }}>
              {[
                ['"חשבון אישי/מנוי מערכת"', 'חשבון משתמש ייעודי שנפתח עבורך לשימוש בשירות.'],
                ['"אתה" או "משתמש"', 'האדם אשר משתמש בשירותים הדיגיטליים בכל דרך שהיא.'],
                ['"מידע אישי"', 'מידע הקשור ו/או עשוי לזהות אדם — שם, כתובת, מספר טלפון או דוא"ל. לא חלה עליך חובה חוקית למסור מידע אישי; המסירה נעשית בהסכמתך בלבד.'],
                ['"פלטפורמה"', `אתר האינטרנט www.${SITE}.`],
                ['"שירותים דיגיטליים"', 'אתר האינטרנט, הפלטפורמה, מענה טלפוני או דיגיטלי ומגוון השירותים המוצעים בהם.'],
                ['"בעל שליטה במאגר מידע"', 'מי שקובע את מטרות עיבוד המידע. לצורך העניין — החברה.'],
                ['"מחזיק"', 'גורם חיצוני המעבד מידע עבור בעל השליטה.'],
                ['"עוגיות (Cookies)"', 'מחרוזת אותיות ומספרים המשמשת לאימות, מעקב ואגירת מידע אודות גולש.'],
                ['"נתוני שימוש"', 'נתונים שנאספים אוטומטית כגון משך ביקור בדף.'],
                ['"מכשיר/התקן"', 'כל רכיב המשמש לגישה לשירות — מחשב, טלפון נייד או טאבלט.'],
                ['"ספק שירות"', 'ישות, חברה, ארגון או אדם המעבד מידע מטעם החברה.'],
              ].map(([term, def]) => (
                <li key={term} style={liStyle}><strong style={strongStyle}>{term}</strong> — {def}</li>
              ))}
            </ul>
          </div>

          {/* מידע שאנו אוספים */}
          <div style={sectionStyle}>
            <h2 style={h2Style}>מידע שאנו אוספים</h2>
            <p style={pStyle}>המידע האישי שנאסף מוגבל לנתונים הדרושים לספק לך חווית שימוש מותאמת אישית. האיסוף מתרחש כאשר אתה:</p>
            <ul style={{ paddingRight: 18, margin: '0 0 14px' }}>
              {['נרשם לחשבון האישי ועושה שימוש בשירותים.', 'יוצר קשר עמנו — דואר אלקטרוני, טלפון, WhatsApp או טופס יצירת קשר.', 'גולש בשירותים הדיגיטליים באופן חופשי.'].map(t => (
                <li key={t} style={liStyle}>{t}</li>
              ))}
            </ul>
            <p style={{ ...pStyle, fontWeight: 700, marginBottom: 6 }}>מידע שנמסר בעת הרישום:</p>
            <ul style={{ paddingRight: 18, margin: '0 0 14px' }}>
              {['שם פרטי ושם משפחה', 'מספר טלפון נייד', 'דואר אלקטרוני', 'שם משתמש', 'כל מידע אחר שתבחר לשתף אותנו בו'].map(t => <li key={t} style={liStyle}>{t}</li>)}
            </ul>
            <p style={{ ...pStyle, fontWeight: 700, marginBottom: 6 }}>מידע שנמסר ביצירת קשר:</p>
            <ul style={{ paddingRight: 18, margin: '0 0 14px' }}>
              {['שם פרטי ושם משפחה', 'מספר הטלפון', 'כתובת הדוא"ל', 'נושא פנייתך', 'תוכן שאלתך / בקשתך'].map(t => <li key={t} style={liStyle}>{t}</li>)}
            </ul>
            <p style={{ ...pStyle, marginBottom: 0 }}>שיחות טלפון עשויות להיות מוקלטות לצורך הכשרת צוות או לאיכות שירות.</p>
          </div>

          {/* מטרות השימוש */}
          <div style={sectionStyle}>
            <h2 style={h2Style}>מטרות השימוש במידע</h2>
            <ul style={{ paddingRight: 18, margin: 0 }}>
              {[
                'מתן השירותים, טיפול בפניות ורישום לחשבון אישי.',
                'שיפור חווית השימוש, מדידת ביצועים ועיבוד מידע סטטיסטי.',
                'מילוי דרישות חוקיות (צו שיפוטי, בקשה ממשלתית וכיו"ב).',
                'זיהוי, מניעה וטיפול בתרמית, בעיות אבטחה או תקלות טכניות.',
                'הגנה בפני פגיעה בזכויות צדדים שלישיים, לרבות קניין רוחני.',
                'דיוור ישיר ויצירת קשר עם המשתמשים.',
              ].map(t => <li key={t} style={liStyle}>{t}</li>)}
            </ul>
          </div>

          {/* מאגרי מידע */}
          <div style={sectionStyle}>
            <h2 style={h2Style}>מאגרי מידע</h2>
            <p style={pStyle}>המידע הנאסף יישמר במאגרי המידע של החברה ובאחריותה. החברה הינה בעלת השליטה במאגר המידע הנאסף עת פתיחת חשבון אישי, גלישה באתר או יצירת קשר.</p>
            <div style={infoBox}>
              <div><strong style={strongStyle}>שם החברה:</strong> {COMPANY}</div>
              <div><strong style={strongStyle}>ח.פ.:</strong> {REG}</div>
              <div><strong style={strongStyle}>כתובת:</strong> {ADDRESS}</div>
              <div><strong style={strongStyle}>טלפון:</strong> {PHONE}</div>
              <div><strong style={strongStyle}>דוא"ל:</strong> <a href={`mailto:${EMAIL}`} style={{ color: '#3F4EB0' }}>{EMAIL}</a></div>
              <div><strong style={strongStyle}>אתר:</strong> <a href={`https://www.${SITE}`} target="_blank" rel="noopener noreferrer" style={{ color: '#3F4EB0' }}>www.{SITE}</a></div>
            </div>
          </div>

          {/* העברת מידע לצדדים שלישיים */}
          <div style={sectionStyle}>
            <h2 style={h2Style}>העברת מידע לצדדים שלישיים</h2>
            <p style={pStyle}>החברה מתחייבת לא להעביר את המידע האישי שלך לגורמים חיצוניים, אלא במקרים הבאים:</p>
            <ul style={{ paddingRight: 18, margin: 0 }}>
              {[
                'על פי דרישת המשתמש ו/או בהסכמתו המפורשת.',
                'ספקי צד ג׳ הנדרשים לתפעול השירות (אירוח, אחסון, ניתוח, סליקה) — אך ורק לצרכים רלוונטיים ובהתאם לדין.',
                'הפרת תנאי השימוש ו/או ניסיון ביצוע פעולות אסורות.',
                'צו שיפוטי המורה למסור מידע.',
                'מחלוקות משפטיות בין הצדדים.',
                'מניעת נזק חמור לרכוש ו/או לגוף החברה, המשתמש או צדדים שלישיים.',
                'העברת פעילות החברה לצד שלישי — בכפוף לקבלת מחויבויות הפרטיות.',
              ].map(t => <li key={t} style={liStyle}>{t}</li>)}
            </ul>
          </div>

          {/* זכות לעיון, תיקון ומחיקה */}
          <div style={sectionStyle}>
            <h2 style={h2Style}>זכות לעיון, תיקון ומחיקת המידע</h2>
            <p style={pStyle}>
              זכות לעיון במידע ותיקונו תינתן בהתאם להוראות חוק הגנת הפרטיות, התשמ"א–1981. הנך זכאי לעיין במידע המוחזק אודותיך, בעצמך או באמצעות בא כוחך שהורשה בכתב, ולבקש לתקן או למחוק מידע שאינו נכון, שלם, ברור או מעודכן.
            </p>
            <p style={pStyle}>
              לצורך כך ניתן לפנות אלינו לכתובת הדוא"ל: <a href={`mailto:${EMAIL}`} style={{ color: '#3F4EB0', fontWeight: 600 }}>{EMAIL}</a>.
            </p>
            <p style={{ ...pStyle, marginBottom: 0 }}>
              כל המידע אודותייך יימחק ממאגר המידע בעת בקשתך לכך, לא יאוחר מ-2 ימי עסקים ממועד פנייתך בכתב.
            </p>
          </div>

          {/* אבטחת מידע */}
          <div style={sectionStyle}>
            <h2 style={h2Style}>אבטחת מידע</h2>
            <p style={pStyle}>
              אנו מיישמים מערכות ונהלים עדכניים ומחמירים לאבטחת מידע. אנו מיישמים נהלי אבטחה כמקובל בתעשייה, על מנת למנוע שימוש לא מורשה במידע. יחד עם זאת, אין בהם בטחון מוחלט, ועל המשתמש לנקוט אמצעי הגנה מתאימים על מכשיר הקצה שלו ולשמור על חיסיון סיסמתו.
            </p>
          </div>

          {/* שימוש בעוגיות */}
          <div style={sectionStyle}>
            <h2 style={h2Style}>שימוש בעוגיות ומשואות רשת</h2>
            <p style={pStyle}>
              אנו משתמשים בעוגיות (Cookies) ומשואות רשת (Web Beacons) לתפעול תקין של השירותים הדיגיטליים. עוגיות "מתמידות" שומרות פרטי התחברות ומידע נוסף לגישה נוחה. עוגיות "זמניות" משמשות לתפעול שוטף, בדיקת תקינות, ניטור ואבטחה — ונמחקות עם סגירת הדפדפן.
            </p>
            <p style={{ ...pStyle, marginBottom: 0 }}>
              ניתן לסרב לקבל עוגיות באמצעות הגדרות הדפדפן, אך הדבר עלול לפגוע בחוויית השימוש.
            </p>
          </div>

          {/* אתרים אחרים */}
          <div style={sectionStyle}>
            <h2 style={h2Style}>אתרים אחרים</h2>
            <p style={{ ...pStyle, marginBottom: 0 }}>
              השירותים הדיגיטליים עשויים להכיל קישורים לאתרים חיצוניים. שימוש באתרים אלה הוא על אחריות המשתמש בלבד, ואנו ממליצים לקרוא את מדיניות הפרטיות של אותם גורמים.
            </p>
          </div>

          {/* דיוור ישיר */}
          <div style={sectionStyle}>
            <h2 style={h2Style}>דיוור ישיר</h2>
            <p style={{ ...pStyle, marginBottom: 0 }}>
              אנו עשויים לשלוח מפעם לפעם מידע שיווקי ופרסומי הקשור לחברה או לשירותיה. מידע זה ישלח אליך רק אם נתת הסכמה מפורשת לכך, ותוכל בכל עת לבטל הסכמתך ולחדול מלקבל הודעות.
            </p>
          </div>

          {/* שינויים במדיניות */}
          <div style={sectionStyle}>
            <h2 style={h2Style}>שינויים במדיניות הפרטיות</h2>
            <p style={{ ...pStyle, marginBottom: 0 }}>
              החברה שומרת על הזכות לשנות מדיניות זו בכל עת. שינויים ייכנסו לתוקף במועד עדכון האחרון המצוין בראש המסמך. המשך השימוש בשירותים לאחר תאריך העדכון מהווה הסכמה לשינויים.
            </p>
          </div>

          {/* יצירת קשר */}
          <div style={{ ...sectionStyle, marginBottom: 0 }}>
            <h2 style={h2Style}>צור קשר</h2>
            <div style={infoBox}>
              <p style={{ margin: '0 0 4px', fontWeight: 700, fontSize: 15, color: '#1a1a2e' }}>{COMPANY}</p>
              <div><strong style={strongStyle}>כתובת:</strong> {ADDRESS}</div>
              <div><strong style={strongStyle}>טלפון:</strong> <a href={`tel:${PHONE.replace(/-/g,'')}`} style={{ color: '#3F4EB0' }}>{PHONE}</a></div>
              <div><strong style={strongStyle}>דוא"ל:</strong> <a href={`mailto:${EMAIL}`} style={{ color: '#3F4EB0' }}>{EMAIL}</a></div>
              <div><strong style={strongStyle}>אתר:</strong> <a href={`https://www.${SITE}`} target="_blank" rel="noopener noreferrer" style={{ color: '#3F4EB0' }}>www.{SITE}</a></div>
            </div>
          </div>

        </div>

        {/* Footer strip */}
        <div style={{ background: '#F7F8FF', borderTop: '1px solid #E0E4F5', padding: '16px 36px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderRadius: '0 0 16px 16px', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ fontSize: 12, color: '#8890B8' }}>© {new Date().getFullYear()} {COMPANY} · ח.פ. {REG}</div>
          <button
            onClick={onClose}
            style={{ padding: '9px 24px', borderRadius: 8, border: 'none', background: '#3F4EB0', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}
          >סגור</button>
        </div>
      </div>
    </div>
  )
}

// ─── FAQ SECTION ─────────────────────────────────────────────────────────────
const FAQS = HOME_LEGACY.faqs

function toMapsEmbed(url) {
  if (!url) return null
  const u = url.trim()

  // Already a proper embed URL — use as-is
  if (u.includes('/maps/embed') || u.includes('output=embed')) return u

  // Short-link URLs (maps.app.goo.gl, goo.gl/maps) redirect server-side and cannot be
  // embedded in an iframe — return null so we fall back to the "Open in Maps" button
  if (u.includes('maps.app.goo.gl') || u.includes('goo.gl/maps')) return null

  // Must be a full google.com/maps URL to proceed
  if (!u.includes('google.com/maps')) return null

  // Extract coordinates from @lat,lng pattern (most reliable)
  const coords = u.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/)
  if (coords) return `https://maps.google.com/maps?q=${coords[1]},${coords[2]}&z=16&output=embed`

  // Extract ?q= query (e.g. /maps?q=TelAviv)
  const qParam = u.match(/[?&]q=([^&]+)/)
  if (qParam) return `https://maps.google.com/maps?q=${qParam[1]}&output=embed`

  // Extract place name from /maps/place/NAME/
  const placeMatch = u.match(/\/maps\/place\/([^/?]+)/)
  if (placeMatch) return `https://maps.google.com/maps?q=${encodeURIComponent(decodeURIComponent(placeMatch[1]))}&output=embed`

  return null
}

// Free image CDN (wsrv.nl) — fetches the source ONCE, caches it on Cloudflare's
// edge, then serves a resized + compressed WebP copy to every visitor. This is
// the single biggest lever on Supabase egress: without it every browser pulls
// every full-resolution photo straight from Supabase Storage on every page view
// (Supabase's own render/image transforms are Pro-plan only). With it, Supabase
// serves each image just once (to the CDN) and the CDN absorbs all the rest.
// Disable or swap the proxy via VITE_IMG_CDN ('' = serve original Supabase URLs).
const IMG_CDN = (import.meta.env.VITE_IMG_CDN ?? 'https://wsrv.nl').replace(/\/$/, '')

// Recover the original source URL from a proxied one (used as an onError fallback
// so images stay visible even if the CDN is ever unreachable).
const SUPA_PUBLIC = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
function unproxyImg(url) {
  if (typeof url === 'string' && IMG_CDN && url.startsWith(`${IMG_CDN}/?url=`)) {
    try { return decodeURIComponent(url.slice(`${IMG_CDN}/?url=`.length).split('&')[0]) } catch {}
  }
  // /media/… → the original Supabase public URL (used if the CDN route ever fails)
  if (typeof url === 'string' && SUPA_PUBLIC) {
    const m = /\/media\/(.+)$/.exec(url)
    if (m) return `${SUPA_PUBLIC}/storage/v1/object/public/${m[1]}`
  }
  return url
}

// <img onError> handler: if a CDN-proxied image fails, retry once with the
// original source before giving up.
function imgFallback(e) {
  const el = e.currentTarget
  if (el.dataset.fellBack) return
  const orig = unproxyImg(el.src)
  if (orig !== el.src) { el.dataset.fellBack = '1'; el.src = orig }
}

// Transform image URL: Cloudinary quality/format optimisation.
// base64 data URLs returned as-is (legacy images uploaded before cloud storage).
// Supabase Storage photos go through the image CDN (wsrv.nl, resized WebP) straight from Supabase — never through
// a Vercel function (the old /media proxy sent every full-size original through Vercel's metered Fast Origin
// Transfer). The rule is shared with the static homepage layer and the landing pages: lib/img-url.js.
function cloudImg(url, width = 1200) {
  if (!url || typeof url !== 'string') return url
  return photoUrl(url, typeof width === 'number' && width >= 100 ? width : 1200, IMG_CDN ? `${IMG_CDN}/?url=` : '')
}

// Small thumbnail — card cover images (saves 60–80 % bandwidth vs full size)
function thumbImg(url) { return cloudImg(url, 600) }

// ── Favourites (persisted per browser) ─────────────────────────────────────
const FAVS_KEY = 'afik_favs'
const loadFavs = () => { try { const a = JSON.parse(localStorage.getItem(FAVS_KEY) || '[]'); return new Set(Array.isArray(a) ? a.map(String) : []) } catch { return new Set() } }
function toggleFav(id) {
  const next = loadFavs(); const key = String(id)
  const on = !next.has(key); on ? next.add(key) : next.delete(key)
  try { localStorage.setItem(FAVS_KEY, JSON.stringify([...next])) } catch {}
  try { window.dispatchEvent(new CustomEvent('afik-favs')) } catch {}
  trackEvent(on ? 'favorite_add' : 'favorite_remove', { id: key })
  return on
}
function useFavs() {
  const [favs, setFavs] = useState(loadFavs)
  useEffect(() => { const h = () => setFavs(loadFavs()); window.addEventListener('afik-favs', h); window.addEventListener('storage', h); return () => { window.removeEventListener('afik-favs', h); window.removeEventListener('storage', h) } }, [])
  return favs
}
// Shareable link for a property: /p/<id> — a rich preview (photo, price, details) for Facebook / WhatsApp / LinkedIn,
// and an instant redirect to /?p=<id>#properties for people (see lib/share-page.js)
const propertyUrl = p => `${window.location.origin}/p/${encodeURIComponent(p.id)}`
// Site order = admin drag order. Properties the office has NOT placed yet (no sortOrder — every
// newly added property) come FIRST, newest first, so a new listing is always visible at the top
// until it is dragged into place. Then the ordered ones by sortOrder.
const propCreatedTs = p => Date.parse(p?.createdAt || '') || (typeof p?.createdAt === 'number' ? p.createdAt : 0) || (Number(p?.id) > 1e12 ? Number(p.id) : 0) || Number(p?.updatedAt) || 0
function sortByOrder(arr) {
  const ordered = [], fresh = []
  for (const p of arr || []) (Number.isFinite(p?.sortOrder) ? ordered : fresh).push(p)
  ordered.sort((a, b) => a.sortOrder - b.sortOrder)
  fresh.sort((a, b) => propCreatedTs(b) - propCreatedTs(a))
  return [...fresh, ...ordered]
}

function getVideoThumbnail(url, thumbnail) {
  if (thumbnail) return thumbnail
  if (!url) return null
  if (url.includes('cloudinary.com') && url.includes('/video/upload/')) {
    return url
      .replace('/video/upload/', '/video/upload/so_0,w_800,q_auto,f_jpg/')
      .replace(/\.(mp4|webm|mov|avi|mkv|ogg)(\?.*)?$/i, '.jpg')
  }
  return null
}

// Return a streaming-optimised Cloudinary video URL (quality auto, format auto)
function optimizeVideoUrl(url) {
  if (!url) return url
  if (url.includes('cloudinary.com') && url.includes('/video/upload/')) {
    return url.replace('/video/upload/', '/video/upload/q_auto,vc_auto/')
  }
  return url
}

// ─── APP ──────────────────────────────────────────────────────────────────────
// A direct visit to /admin-panel(/<tab>) or /dashboard opens the full-screen admin dashboard
// (sidebar layout). Decided once at load: the dashboard rewrites the URL as tabs change, so
// re-checking the path on every render would drop back to the site.
const DASHBOARD_MODE = typeof window !== 'undefined' && /^\/(dashboard|admin-panel)(\/|$)/.test(window.location.pathname)

export default function App() {
  // The public site is light (lib/app-style.js); only the admin has a dark look
  // Admin has its own appearance (dark / light / system), saved separately from the public site's theme
  const adminTheme = useAdminTheme()

  const [properties,   setProperties]   = useState([])
  const [selectedProp, setSelectedProp] = useState(null)
  const [showAdmin,    setShowAdmin]    = useState(false)
  const [showWizard,   setShowWizard]   = useState(false)
  const [wizardKey,    setWizardKey]    = useState(0)
  const [wizardEditData, setWizardEditData] = useState(null)
  const [wizardEditId,   setWizardEditId]   = useState(null)
  const [wizardIntakeId, setWizardIntakeId] = useState(null)   // set when the wizard was opened from a submitted property (repopulate)
  const [adminAuth,    setAdminAuth]    = useState(() => (sessionStorage.getItem('afik_admin_session') === '1' && !!adminToken()))
  const [showPw,       setShowPw]       = useState(false)
  // a session this browser already holds (30 days) logs in by itself — a new tab no longer asks for the password again;
  // one the server no longer accepts (expired, the signing key changed) is dropped, and the login screen shows
  const [mustChangePw, setMustChangePw] = useState(false)
  const [authChecking, setAuthChecking] = useState(() => { try { return !!adminToken() && !new URLSearchParams(location.search).get('login') } catch { return false } })
  useEffect(() => {
    if (!authChecking) return
    let live = true
    checkSession().then(ok => {
      if (!live) return
      if (ok === true && adminUser()?.mustChange) { setMustChangePw(true); setAdminAuth(false) }   // a team member who still has to pick a password
      else if (ok === true) { try { sessionStorage.setItem('afik_admin_session', '1') } catch {}; setAdminAuth(true) }
      else if (ok === false) { adminLogout(); try { sessionStorage.removeItem('afik_admin_session') } catch {}; setAdminAuth(false) }
      setAuthChecking(false)
    })
    return () => { live = false }
  }, []) // eslint-disable-line
  const [contactProp,  setContactProp]  = useState(null)
  const [showContact,  setShowContact]  = useState(false)
  const [showCalc,     setShowCalc]     = useState(false)
  // /privacy (and #privacy) opens the privacy policy at once — a stable address for Google's OAuth consent screen and links
  const [showPrivacy,  setShowPrivacy]  = useState(() => typeof window !== 'undefined' && (window.location.pathname.replace(/\/+$/, '') === '/privacy' || window.location.hash === '#privacy'))
  const [mobileOpen,   setMobileOpen]   = useState(false)
  // Language: ?lang=en (links from the English content pages) → remembered choice → Hebrew
  const [lang,         setLang]         = useState(() => { try { const rt = routeForPath(window.location.pathname); if (rt && !(rt.id === 'home' && rt.lang === 'he')) return rt.lang; const q = new URLSearchParams(window.location.search).get('lang'); if (q === 'en' || q === 'he') return q; return localStorage.getItem('afik_lang') === 'en' ? 'en' : 'he' } catch { return 'he' } })
  useEffect(() => { if (CMS_PREVIEW) return; try { localStorage.setItem('afik_lang', lang) } catch {} }, [lang])
  const [stats,        setStats]        = useState(DEFAULT_STATS)
  const [sharon,       setSharon]       = useState(DEFAULT_SHARON)
  const [govmapToken,  setGovmapToken]  = useState(() => {
    const stored = localStorage.getItem('govmap_token')
    if (stored) return stored
    const def = '402956e5-908c-4797-accd-7c7b19c7803a'
    localStorage.setItem('govmap_token', def)
    return def
  })
  const [logoNavSize,  setLogoNavSizeRaw] = useState(() => Number(localStorage.getItem('logoNavSize')) || 70)
  const setLogoNavSize = (v) => { const n = Math.max(20, Math.min(200, Number(v))); localStorage.setItem('logoNavSize', n); setLogoNavSizeRaw(n) }
  // The admin is always in Hebrew and right-to-left (2026-12-09 — the office: "why are all the templates in English?"): it used
  // to follow the public site's language, so one visit to /en/ (kept in localStorage.afik_lang) turned the whole admin
  // English. A message's language is chosen per message (the templates window's עב / EN, the lead's own language).
  const adminThemeValue = { C: adminTheme.isDark ? ADMIN_DARK_C : ADMIN_LIGHT_C, isDark: adminTheme.isDark, toggleTheme: adminTheme.toggle, lang: 'he', setLang, logoNavSize, setLogoNavSize }
  // contentVer changes only in the admin's preview frame (a new draft), so every section that reads the context re-renders
  const [contentVer, setContentVer] = useState(0)
  const siteThemeValue = useMemo(() => ({ C: LIGHT_C, isDark: false, toggleTheme: () => {}, lang, setLang, contentVer }), [lang, contentVer])

  // Content preview: take the editor's draft / language / theme / section, tell the editor we're ready
  useEffect(() => {
    if (!CMS_PREVIEW) return
    const onMsg = e => {
      const d = e.data
      if (e.origin !== window.location.origin || !d || typeof d !== 'object') return
      if (d.type === 'cms-draft' && d.home) { if (applyHomeDraft(d.home)) setContentVer(v => v + 1) }
      else if (d.type === 'cms-view') {
        if (d.lang === 'he' || d.lang === 'en') setLang(d.lang)
      }
      else if (d.type === 'cms-scroll' && typeof d.section === 'string') {
        const el = document.getElementById(d.section)
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    }
    // a preview never leaves the page or sends anything
    const stopLinks = e => {
      const a = e.target.closest && e.target.closest('a[href]')
      if (a && !a.getAttribute('href').startsWith('#')) e.preventDefault()
    }
    const stopForms = e => e.preventDefault()
    window.addEventListener('message', onMsg)
    document.addEventListener('click', stopLinks, true)
    document.addEventListener('submit', stopForms, true)
    window.parent.postMessage({ type: 'cms-ready' }, window.location.origin)
    return () => { window.removeEventListener('message', onMsg); document.removeEventListener('click', stopLinks, true); document.removeEventListener('submit', stopForms, true) }
  }, [])

  // Always persist govmapToken — guards against the standalone mode missing the wrapper
  useEffect(() => { localStorage.setItem('govmap_token', govmapToken) }, [govmapToken])

  const loaded        = useRef(false)
  const propsLoaded   = useRef(false)  // guard: don't bulk-sync before initial load

  // ── Team token check ──
  useTeamToken()

  // ── Analytics session init + CAPI PageView ──
  useEffect(() => {
    const sid = Date.now().toString(36) + Math.random().toString(36).slice(2, 5)
    trackEvent('session_start', {
      sid,
      ref: document.referrer,
      source: _getSource(document.referrer),
      device: _getDevice(),
      screen: `${window.innerWidth}x${window.innerHeight}`,
    })
    // Server-side PageView for CAPI (browser Pixel PageView already fires via index.html)
    sendCAPI('PageView')
    const onUnload = () => trackEvent('session_end', { sid })
    window.addEventListener('beforeunload', onUnload)
    return () => window.removeEventListener('beforeunload', onUnload)
  }, [])

  // ── /admin-panel URL routing (the modal over the site; a direct visit opens the full dashboard) ──
  useEffect(() => {
    if (DASHBOARD_MODE) return
    if (window.location.pathname.startsWith('/admin-panel')) {
      const alreadyAuth = (sessionStorage.getItem('afik_admin_session') === '1' && !!adminToken())
      if (alreadyAuth) setShowAdmin(true)
      else setShowPw(true)
    }
    const onPop = () => {
      if (!window.location.pathname.startsWith('/admin-panel')) setShowAdmin(false)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, []) // eslint-disable-line

  useEffect(() => {
    if (DASHBOARD_MODE) return
    // A phone gets the full-screen dashboard (sidebar drawer + bottom bar), never the in-site window, whose
    // wrapped tab grid and short panes don't fit a phone screen. The session survives the reload.
    if (showAdmin && adminAuth && window.matchMedia?.('(max-width: 900px)').matches) {
      window.location.replace('/admin-panel' + (window.location.pathname.startsWith('/admin-panel') ? window.location.pathname.slice('/admin-panel'.length) : ''))
      return
    }
    if (showAdmin && adminAuth) {
      if (!window.location.pathname.startsWith('/admin-panel')) history.replaceState({}, '', '/admin-panel')
    } else {
      if (window.location.pathname.startsWith('/admin-panel')) history.replaceState({}, '', '/')
    }
  }, [showAdmin, adminAuth]) // eslint-disable-line

  // ── Load stats/sharon/properties on startup ──
  useEffect(() => {
    // 1. Fast initial state from localStorage (avoids flash of default numbers)
    try {
      const raw = localStorage.getItem('afik_data')
      if (raw) {
        const d = JSON.parse(raw)
        if (d.stats)  setStats(d.stats)
        if (d.sharon) setSharon(d.sharon)
      }
    } catch {}
    loaded.current = true

    // 2. Fetch latest stats + govmap token. Visitors read them through Vercel's edge cache (/api/stats,
    //    10 min); only an admin session goes to Render — Render's free tier has a 5 GB/month bandwidth cap,
    //    so the public site must never call it directly.
    {
      const base = API_BASE || ''
      const adminSession = (() => { try { return (sessionStorage.getItem('afik_admin_session') === '1' && !!adminToken()) } catch { return false } })()
      fetch(adminSession && base ? `${base}/api/stats` : '/api/stats')
        .then(r => r.ok ? r.json() : Promise.reject())
        .then(data => {
          if (data.stats?.length)  setStats(data.stats)
          if (data.sharon?.length) setSharon(data.sharon)
          if (data.govmapToken)    { setGovmapToken(data.govmapToken); localStorage.setItem('govmap_token', data.govmapToken) }
        })
        .catch(() => {})
      // Admin cloud settings (WA, CRM webhook, map defaults): admin sessions only. Visitors don't need
      // them — the CRM webhook for a new lead is sent by /api/contacts on the server.
      if (adminSession && base) fetch(`${base}/api/settings`, { headers: { Authorization: `Bearer ${adminToken()}` } })
        .then(r => r.ok ? r.json() : Promise.reject())
        .then(cfg => { _cloudSettings = cfg })
        .catch(() => {})
    }

    // 3. Fetch properties — show localStorage cache IMMEDIATELY, then silently update from API
    {
      // Paint cached properties on frame-0 — zero network latency
      let hadCache = false
      try {
        const d = JSON.parse(localStorage.getItem('afik_data') || '{}')
        if (d.properties?.length) { setProperties(d.properties); propsLoaded.current = true; hadCache = true }
      } catch {}

      const isAdminSession = (sessionStorage.getItem('afik_admin_session') === '1' && !!adminToken())
      // First visit (e.g. someone opening a shared link): paint the grid from the list published with the
      // last deploy — a static file on the CDN, requested by index.html before the bundle even loaded —
      // instead of skeleton cards while the live API (and a possibly sleeping Render) answers.
      let apiArrived = false
      let early = Promise.resolve(null)
      if (!hadCache && !isAdminSession) {
        // On a shared-property landing page nothing else should compete with the photo: the list comes when idle
        const later = () => new Promise(res => ('requestIdleCallback' in window ? requestIdleCallback(res, { timeout: 2500 }) : setTimeout(res, 1500)))
        early = window.__afikList || (window.__afikLanding ? later() : Promise.resolve()).then(() => fetch('/properties.json', { headers: { Accept: 'application/json' } }).then(r => (r.ok ? r.json() : null)).catch(() => null))
        early.then(list => {
          if (apiArrived || !Array.isArray(list) || !list.length) return
          setProperties(prev => {
            const ids = new Set(list.map(p => String(p.id)))
            return [...list, ...prev.filter(p => !ids.has(String(p.id)))]   // keep a shared property already added
          })
        })
      }
      const headers = isAdminSession ? { Authorization: `Bearer ${adminToken()}` } : {}
      // Public read goes through Vercel's CDN-cached /api/properties (instant, no
      // Render cold-start). Admins read straight from Render: always fresh, and the
      // uncached full list never passes through Vercel's metered function transfer.
      ;(isAdminSession ? fetchAdminProperties() : fetch(`/api/properties`, { headers }).then(r => r.ok ? r.json() : Promise.reject(r.status)))
        .then(data => {
          if (Array.isArray(data) && data.length > 0) {
            apiArrived = true
            if (isAdminSession) pushSnapshot(data, adminToken())   // keeps the public snapshot current (see src/siteRebuild.js)
            setProperties(prev => {
              if (!prev.length || !hadCache) return data  // no local cache (maybe the static list): trust server
              return mergeServerProps(prev, data)
            })
          }
          propsLoaded.current = true
        })
        .catch(() => {
          propsLoaded.current = true
          // Render down: the admin's own copy keeps the public site alive; a visitor with nothing to show is told so
          if (isAdminSession) { try { const d = JSON.parse(localStorage.getItem('afik_data') || '{}'); if (d.properties?.length) pushSnapshot(d.properties, adminToken()) } catch {} }
          else if (!hadCache) early.then(list => { if (!Array.isArray(list) || !list.length) setListUnavailable(true) })
        })
    }
  }, [])

  // ── Save stats/sharon/properties to localStorage as offline backup ──────────
  // Guard with propsLoaded (not loaded) to avoid wiping cached properties
  // before the async initial fetch resolves. Also never cache an empty list
  // (protects against a bug that wipes properties before server fetch resolves).
  useEffect(() => {
    if (!propsLoaded.current) return
    if (properties.length === 0) return  // never overwrite a good cache with nothing
    try { localStorage.setItem('afik_data', JSON.stringify({ stats, sharon, properties })) } catch {}
  }, [stats, sharon, properties])

  // Individual saves now go via PUT /api/properties/:id — no bulk background sync needed.

  // ── Sync stats/sharon to Supabase when admin changes them (debounced 2 s) ──
  useEffect(() => {
    if (!adminAuth || !loaded.current) return
    const base = API_BASE || ''
    const timer = setTimeout(() => {
      fetch(`${base}/api/stats`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` },
        body:    JSON.stringify({ stats, sharon }),
      }).catch(() => {})
    }, 2000)
    return () => clearTimeout(timer)
  }, [stats, sharon])

  // ── Re-fetch all properties (including unpublished) when admin logs in ──────
  useEffect(() => {
    if (!adminAuth) return
    fetchAdminProperties()
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          setProperties(prev => mergeServerProps(prev, data))
        }
        if (Array.isArray(data)) propsLoaded.current = true
      })
      .catch(() => {})
  }, [adminAuth])

  // ── Auto-refresh properties ───────────────────────────────────────────────
  // Admins: every 60s straight from Render (fresh, and not metered by Vercel).
  // Visitors: every 10 minutes from Vercel's edge cache, with an ETag so an unchanged
  // list costs a 304 instead of the whole payload. Both pause while the tab is hidden.
  useEffect(() => {
    const refresh = () => {
      if (typeof document !== 'undefined' && document.hidden) return
      const headers = adminAuth ? { Authorization: `Bearer ${adminToken()}` } : {}
      condFetchJson(adminAuth && API_BASE ? `${API_BASE}/api/properties` : `/api/properties`, headers)
        // Render down → the admin list through Vercel (the properties table)
        .then(res => (res.ok && res.changed ? res.data : res.ok || !adminAuth ? Promise.reject() : fetchAdminProperties({ skipRender: true })))
        .then(data => {
          if (!Array.isArray(data) || !data.length) return
          // Use same merge as initial fetch — never blindly overwrite optimistic updates
          setProperties(prev => mergeServerProps(prev, data))
        })
        .catch(() => {})
    }
    const id = setInterval(refresh, adminAuth ? 120000 : 600000)
    return () => clearInterval(id)
  }, [adminAuth]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Open wizard from admin panel banner ──
  useEffect(() => {
    const h = () => { try { localStorage.removeItem('afik_wizard_draft') } catch {}; setWizardKey(k => k+1); setShowWizard(true) }
    document.addEventListener('afik:openWizard', h)
    return () => document.removeEventListener('afik:openWizard', h)
  }, [])

  // ── Language direction switch ──
  useEffect(() => {
    const isRtl = lang === 'he' || DASHBOARD_MODE || (showAdmin && adminAuth)
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr'
    document.documentElement.lang = isRtl ? 'he' : 'en'
    document.body.style.direction = isRtl ? 'rtl' : 'ltr'
    document.body.style.textAlign = isRtl ? 'right' : 'left'
  }, [lang, showAdmin, adminAuth])

  // ── Section addresses (lib/site-routes.js): /process/, /en/contact/ … — opened directly or by Back / Forward, the page
  // scrolls to that section; an old #hash link (#faq) is moved to its address. The section's title and description go into the
  // tab (a click sets them before pushState, so Analytics' page_view carries the right title).
  useEffect(() => {
    if (CMS_PREVIEW) return
    const NAV_IDS = NAV_LINKS.map(n => n.id)
    const hash = window.location.hash.slice(1)
    if (hash && NAV_IDS.includes(hash)) {
      try { window.history.replaceState(null, '', sectionPath(hash, lang) + window.location.search) } catch {}
    }
    const go = (smooth) => {
      const rt = routeForPath(window.location.pathname)
      if (!rt) return
      if (!propInAddress()) applyRouteMeta(rt.id, rt.lang)   // a property's address keeps the property's head (the effect below)
      if (rt.id === 'home') { if (smooth) window.scrollTo({ top: 0, behavior: 'smooth' }); return }
      scrollToSection(rt.id, { smooth })
    }
    go(false)
    const onPop = () => go(true)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])  // eslint-disable-line react-hooks/exhaustive-deps
  // the language follows the address: switching it moves /process/ ↔ /en/process/ (other pages keep their address)
  useEffect(() => {
    if (CMS_PREVIEW) return
    const rt = routeForPath(window.location.pathname)
    if (!rt || rt.lang === lang) return
    const q = new URLSearchParams(window.location.search); q.delete('lang')
    const qs = q.toString()
    try { window.history.replaceState(null, '', switchLangPath(window.location.pathname, lang) + (qs ? '?' + qs : '') + window.location.hash) } catch {}
    if (!(selectedProp && applyPropertyMeta(selectedProp, lang))) applyRouteMeta(rt.id, lang)
  }, [lang])
  // the head follows the open property, and goes back to the section's when it closes
  const propHead = useRef(false)
  useEffect(() => {
    if (CMS_PREVIEW || DASHBOARD_MODE) return
    if (selectedProp) { propHead.current = applyPropertyMeta(selectedProp, lang); return }
    if (!propHead.current) return
    propHead.current = false
    const rt = routeForPath(window.location.pathname)
    if (rt) applyRouteMeta(rt.id, rt.lang)
  }, [selectedProp, lang])

  const scrollTo    = id => {
    const el = document.getElementById(id)
    if (el) {
      el.scrollIntoView({ behavior:'smooth', block:'start' })
      const path = sectionPath(id, lang)
      if (!CMS_PREVIEW && window.location.pathname !== path) { applyRouteMeta(id, lang); window.history.pushState(null, '', path) }
    }
    setMobileOpen(false)
  }
  // a menu link is a real <a href="/process/"> (crawlable, opens in a new tab with Ctrl / ⌘ / middle click); a plain click scrolls
  const navClick = id => e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault(); scrollTo(id)
  }
  const openContact = (p=null) => { setContactProp(p); setShowContact(true) }
  // Shareable links: /?p=<id> opens that property once the portfolio has loaded
  const deepLinkDone = useRef(false)
  useEffect(() => {
    if (deepLinkDone.current || !properties.length) return
    let id = null
    try { id = new URLSearchParams(window.location.search).get('p') } catch {}
    if (!id) { deepLinkDone.current = true; return }
    const hit = properties.find(x => String(x.id) === String(id) && x.published !== false)
    if (hit) { deepLinkDone.current = true; setSharedLoading(false); setSelectedProp(hit); trackEvent('property_view', { title: hit.title, id: hit.id, category: hit.category, location: hit.location, via: 'link' }) }
  }, [properties])

  // An open property window follows the freshest data: it may have opened from the deploy-time list
  // or the single-property fetch, and the live list (e.g. a price updated since) replaces it here.
  useEffect(() => {
    if (!selectedProp) return
    const fresh = properties.find(p => String(p.id) === String(selectedProp.id))
    if (fresh && fresh !== selectedProp) setSelectedProp(fresh)
  }, [properties])  // eslint-disable-line react-hooks/exhaustive-deps

  // Shared link (/?p=<id>): open the property the moment THAT ONE property arrives — index.html
  // started the request before the bundle even loaded — instead of waiting for the whole list.
  const [listUnavailable, setListUnavailable] = useState(false)   // the live list failed and there is nothing cached to show
  const [sharedLoading, setSharedLoading] = useState(() => { try { return !!new URLSearchParams(window.location.search).get('p') && !DASHBOARD_MODE } catch { return false } })
  useEffect(() => {
    let id = null
    try { id = new URLSearchParams(window.location.search).get('p') } catch {}
    if (!id || DASHBOARD_MODE) return
    const early = window.__afikShared && String(window.__afikShared.id) === String(id) ? window.__afikShared.promise : null
    const pending = early || fetch(`/api/properties?one=${encodeURIComponent(id)}`, { headers: { Accept: 'application/json' } }).then(r => (r.ok ? r.json() : null)).catch(() => null)
    let alive = true
    pending.then(p => {
      if (!alive) return
      if (p && p.id != null && p.published !== false && !deepLinkDone.current) {
        deepLinkDone.current = true
        setProperties(prev => (prev.some(x => String(x.id) === String(p.id)) ? prev : [...prev, p]))
        setSelectedProp(p)
        trackEvent('property_view', { title: p.title, id: p.id, category: p.category, location: p.location, via: 'link' })
      }
      setSharedLoading(false)
    })
    // Instant landing page (/p/<id>): it embedded the property as of the last deploy and is re-checking
    // it live in the background — take the live copy as soon as it's in
    if (early && early.fresh) early.fresh.then(fp => {
      if (!alive || !fp || String(fp.id) !== String(id)) return
      setProperties(prev => (prev.some(x => String(x.id) === String(fp.id)) ? prev.map(x => (String(x.id) === String(fp.id) ? { ...x, ...fp } : x)) : [...prev, fp]))
    })
    const t = setTimeout(() => setSharedLoading(false), 10000)   // never block the site on it
    return () => { alive = false; clearTimeout(t) }
  }, [])  // eslint-disable-line react-hooks/exhaustive-deps

  // Homepage static first screen (lib/home-page.js, written into index.html at deploy time): the hero and the
  // property grid painted from the HTML alone. Once this app has rendered the same screen underneath, fade it out;
  // a reader who had already scrolled down to its property grid lands on the real grid.
  useEffect(() => {
    const pre = document.getElementById('afik-pre-home')
    if (!pre) return
    if (!document.documentElement.hasAttribute('data-pre-home')) { pre.remove(); return }   // not the homepage: drop the hidden markup
    let t
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => {
      const scrolledToGrid = pre.scrollTop > window.innerHeight * 0.6
      pre.classList.add('out')
      if (scrolledToGrid) document.getElementById('properties')?.scrollIntoView({ block: 'start' })
      t = setTimeout(() => { pre.remove(); document.documentElement.removeAttribute('data-pre-home') }, 350)
    }))
    return () => { cancelAnimationFrame(raf); clearTimeout(t) }
  }, [])

  // Instant landing page (/p/<id>, lib/share-page.js renderLanding): its plain-HTML view of the property
  // covers the screen until the app has opened the same property (or has nothing to open), then fades out
  useEffect(() => {
    const pre = document.getElementById('afik-pre')
    if (!pre || (!selectedProp && sharedLoading)) return
    let t
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => { pre.classList.add('out'); t = setTimeout(() => pre.remove(), 320) }))
    return () => { cancelAnimationFrame(raf); clearTimeout(t) }
  }, [selectedProp, sharedLoading])
  const setPropInUrl = (p) => {
    try { const u = new URL(window.location.href); if (p) u.searchParams.set('p', p.id); else u.searchParams.delete('p'); window.history.replaceState(null, '', u.pathname + (u.search || '') + (u.hash || '')) } catch {}
  }
  const openProperty = (p) => {
    setSelectedProp(p)
    setPropInUrl(p)
    if (p) {
      // NOTE: do NOT scroll the page here. The property modal is position:fixed and
      // covers the screen, so scrolling the page to the top is pointless — and it
      // dumped the user at the top/home after they closed a property (felt like a
      // "bounce to home", especially after a stray tap-open while scrolling the grid).
      trackEvent('property_view', { title: p.title, id: p.id, category: p.category, location: p.location })
    }
  }
  // Same identity on every render, so the memoized cards and sections don't re-render with the page
  const openContactStable  = useStableFn(openContact)
  const openPropertyStable = useStableFn(openProperty)
  const navClickStable     = useStableFn(navClick)
  const [showArchive, setShowArchive] = useState(false)
  const openMenu = useCallback(() => setMobileOpen(true), []), closeMenu = useCallback(() => setMobileOpen(false), [])
  const openArchive = useCallback(() => setShowArchive(true), []), openPrivacy = useCallback(() => setShowPrivacy(true), [])
  const openCalc = useStableFn(() => { trackEvent('calc_open', {}); setMobileOpen(false); setShowCalc(true) })
  const openLock = useStableFn(() => (adminAuth ? setShowAdmin(true) : setShowPw(true)))
  // the opening screen's property: the first of the site's order that is still for sale or rent
  const lead = useMemo(() => featured(sortByOrder(properties)), [properties])

  // The property wizard: the site's and the full-screen dashboard's (edit from the property list)
  const wizardEl = showWizard && <Suspense fallback={null}><PropertyWizard
          key={wizardEditId || wizardKey}
          onClose={() => { setShowWizard(false); setWizardEditData(null); setWizardEditId(null); setWizardIntakeId(null) }}
          initialData={wizardEditData}
          editId={wizardEditId}
          govmapToken={govmapToken}
          onPublish={(prop, isDraft) => {
            if (wizardIntakeId) {
              // opened from "נכסים שנקלטו": record the link + status on the intake record
              fetch(`/api/seller-form?action=linked&id=${encodeURIComponent(wizardIntakeId)}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` }, body: JSON.stringify({ propertyId: wizardEditId || prop.id, published: !isDraft }) }).catch(() => {})
              setWizardIntakeId(null)
            }
            let nextProps
            if (wizardEditId) {
              const oldProp = properties.find(x => String(x.id) === String(wizardEditId)) || {}
              const merged = {
                ...oldProp,                                    // keeps what the wizard doesn't edit (sortOrder, exclusive, …)
                ...prop,
                id: wizardEditId,                              // critical: never let wizardToProperty's Date.now() id override
                status: oldProp.status || prop.status,
                createdAt: oldProp.createdAt || prop.createdAt,
                published: isDraft ? false : (prop.published ?? oldProp.published ?? true),
              }
              nextProps = properties.map(x => String(x.id) === String(wizardEditId) ? merged : x)
            } else {
              nextProps = [...properties, prop]
            }
            // Determine the exact property that was added/updated and save only it
            const savedProp = wizardEditId
              ? nextProps.find(x => String(x.id) === String(wizardEditId))
              : nextProps[nextProps.length - 1]
            setProperties(nextProps)
            setWizardEditData(null)
            setWizardEditId(null)
            setShowWizard(false)
            if (!isDraft && prop.published !== false) {
              setTimeout(() => scrollTo('properties'), 350)
            }
            // Save only the affected property — safe, atomic, never touches others
            const base = API_BASE || ''
            if (base && savedProp) {
              const cleanP = externalizeInlinePhotos(savedProp, adminToken())
              // The durable copy (the properties table, through Vercel) — the site reads this one, Render up or not
              cleanP.then(cleanProp => mirrorProperty(cleanProp, adminToken())).then(m => {
                if (!(m && m.ok)) return
                notifyPropertiesChanged(adminToken())
                // a NEW published property gets its marketing drafts written right away (lib/marketing-server.js; nothing is published)
                if (!wizardEditId && !isDraft) fetch('/api/meta/mkt-autogen', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` }, body: JSON.stringify({ id: savedProp.id }), keepalive: true }).catch(() => {})
              })
              cleanP.then(cleanProp => fetch(`${base}/api/properties/${savedProp.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` },
                body: JSON.stringify(cleanProp),
                signal: AbortSignal.timeout(30000),
              }).then(r => r.ok ? r.json() : Promise.reject(r.status))
                .then(body => {
                  console.log('[wizard] saved prop', savedProp.id, '→', body.storage)
                  notifyPropertiesChanged(adminToken())   // snapshot + instant landing pages follow
                  // Re-fetch after confirmed save so UI reflects what the server actually stored
                  return fetchAdminProperties()
                    .then(data => {
                      if (Array.isArray(data) && data.length > 0) {
                        setProperties(prev => mergeServerProps(prev, data))
                      }
                    })
                })
                .catch(e => console.error('[wizard] save error:', e)))
            }
          }}
        /></Suspense>

  // ── Standalone dashboard at /dashboard ──────────────────────────────────────
  if (DASHBOARD_MODE) {
    return (
      <ThemeCtx.Provider value={adminThemeValue}>
        <Suspense fallback={null}>
          <GlobalCss C={DARK_C} isDark/>
          {!adminAuth && authChecking && <div role="status" aria-label="בודקים את הכניסה…" style={{ position:'fixed', inset:0, display:'grid', placeItems:'center', color:'#8A8578', fontFamily:'Rubik, Arial, sans-serif', fontSize:14 }}>בודקים את הכניסה…</div>}
          {!adminAuth && !authChecking && (
            <PasswordPrompt
              dashboard
              mustChange={mustChangePw}
              onSuccess={() => {
                setMustChangePw(false)
                sessionStorage.setItem('afik_admin_session', '1')
                setAdminAuth(true)
              }}
              onClose={() => { window.location.href = '/' }}
            />
          )}
          {wizardEl}
          {adminAuth && (
            <Suspense fallback={null}>
            <AdminPanel
              standalone={true}
              properties={properties}
              setProperties={setProperties}
              stats={stats}
              setStats={setStats}
              sharon={sharon}
              setSharon={setSharon}
              govmapToken={govmapToken}
              setGovmapToken={t => { setGovmapToken(t); localStorage.setItem('govmap_token', t) }}
              onClose={() => {
                sessionStorage.removeItem('afik_admin_session')
                window.location.href = '/'
              }}
              onEditInWizard={async p => {
                const { propertyToWizardData } = await import('./PropertyWizard.jsx')
                setWizardEditData(propertyToWizardData(p))
                setWizardEditId(p.id); setWizardIntakeId(p.intakeId || null)
                setShowWizard(true)
              }}
            />
            </Suspense>
          )}
        </Suspense>
      </ThemeCtx.Provider>
    )
  }

  const adminOpen = showAdmin && adminAuth
  const isEn = lang === 'en'
  return (
    <ThemeCtx.Provider value={siteThemeValue}>
      {!HAS_CSS && <style>{SITE_CSS}</style>}
      {/* the admin's window, the login and the wizard, opened over the site, need the admin's shared CSS */}
      {(adminOpen || showPw || showWizard) && <Suspense fallback={null}><GlobalCss C={LIGHT_C} isDark={false}/></Suspense>}
      <div className="sx" inert={adminOpen || undefined}>
        <a href="#main-content" className="skip">{isEn ? 'Skip to main content' : 'דלג לתוכן הראשי'}</a>
        <Header navClick={navClickStable} setLang={setLang} openMenu={openMenu}/>
        <main id="main-content" tabIndex={-1}>
          <Hero prop={lead} stats={stats} navClick={navClickStable} openCalc={openCalc} onContact={openContactStable} onOpen={openPropertyStable}/>
          <Properties list={properties} unavailable={listUnavailable} onOpen={openPropertyStable} onContact={openContactStable}/>
          <LandHub/>
          <Services onContact={openContactStable}/>
          <Process/>
          <Ceo/>
          <Story sharonData={sharon} onContact={openContactStable}/>
          <Reviews/>
          <News onArchive={openArchive}/>
          <Faq/>
          <About/>
          <Contact/>
          <Playlist/>
        </main>
        <Footer navClick={navClickStable} onPrivacy={openPrivacy} onContact={openContactStable} onLock={openLock}/>
        <FootBar onContact={openContactStable}/>
        {!adminOpen && <aside aria-label={isEn ? 'WhatsApp' : 'וואטסאפ'}><a href={'https://wa.me/' + OFFICE.whatsapp} target="_blank" rel="noopener noreferrer" className="wa-side" aria-label={isEn ? 'Write to us on WhatsApp' : 'כתבו לנו בוואטסאפ'} title="WhatsApp" onClick={() => trackEvent('whatsapp_click', { src: 'float_btn' })}><svg viewBox="0 0 24 24" width="27" height="27" aria-hidden="true"><path d={WA_PATH} fill="currentColor"/></svg></a></aside>}
        {mobileOpen && <Menu onClose={closeMenu} navClick={navClickStable} openCalc={openCalc}/>}
        {sharedLoading && !selectedProp && <div className="h-load" role="status" aria-live="polite"><img src="/img/logo-afik-hanachal.svg" alt="" width="125" height="120"/><p>{TR[lang]?.sharedLoading || TR.he.sharedLoading}</p></div>}
        {selectedProp && <PropertyWindow key={selectedProp.id} prop={selectedProp} properties={properties} onClose={() => { setSelectedProp(null); setPropInUrl(null) }} onContact={openContactStable} onSelect={openPropertyStable} govmapToken={govmapToken}/>}
        {showArchive && <Archive onClose={() => setShowArchive(false)}/>}
        {showContact && <ContactDialog prop={contactProp} onClose={() => setShowContact(false)}/>}
      </div>

      {/* windows older than this design: a reset of their own, the site's typeface */}
      <div className="afm">
        {showPw      && <PasswordPrompt onSuccess={() => { sessionStorage.setItem('afik_admin_session','1'); setAdminAuth(true); setShowPw(false); setShowAdmin(true) }} onClose={() => setShowPw(false)}/>}
        {showCalc    && <Suspense fallback={null}><RealEstateCalc lang={lang} isDark={false} onClose={() => setShowCalc(false)}/></Suspense>}
        {showPrivacy && <PrivacyModal onClose={() => {
          setShowPrivacy(false)
          if (/^\/privacy\/?$/.test(window.location.pathname) || window.location.hash === '#privacy') { try { window.history.replaceState(null, '', '/') } catch {} }
        }}/>}
        {!CMS_PREVIEW && !adminOpen && <CookieConsent C={LIGHT_C} isDark={false} lang={lang} onPrivacy={openPrivacy}/>}
      </div>
      {!adminOpen && <AccessibilityWidget/>}

      {wizardEl}
      {adminOpen && (
        <ThemeCtx.Provider value={adminThemeValue}>
        <Suspense fallback={null}>
        <AdminPanel
          properties={properties} setProperties={setProperties}
          stats={stats} setStats={setStats}
          sharon={sharon} setSharon={setSharon}
          govmapToken={govmapToken} setGovmapToken={setGovmapToken}
          onClose={() => setShowAdmin(false)}
          onEditInWizard={async p => {
            setShowAdmin(false)
            const { propertyToWizardData } = await import('./PropertyWizard.jsx')
            setWizardEditData(propertyToWizardData(p))
            setWizardEditId(p.id); setWizardIntakeId(p.intakeId || null)
            setShowWizard(true)
          }}
        />
        </Suspense>
        </ThemeCtx.Provider>
      )}
    </ThemeCtx.Provider>
  )
}

// Shared with the lazily-loaded admin dashboard (src/AdminPanel.jsx)
export { fetchAdminProperties, TEAM_KEY, LeadsBoard, GreenAPIChat, MetaLeadsTab, SupermetricsTab, PropertyWizard, API_BASE, CONTACTS_API, condFetchJson, DARK_C, useTheme, TEAM, G, Logo, LEADS_STORE, LEADS_DELETED, LEADS_TRASH, ANALYTICS_KEY, META_LEAD_PAGES_KEY, WA_DEFAULT_TEMPLATE, _cloudSettings, CATEGORIES, EMPTY_PROP, CONDITION_OPTIONS, ENTRY_OPTIONS, ADMIN_DRAFT_KEY, toMapsEmbed, imgFallback, thumbImg, sortByOrder,
  // the public site's parts (src/site)
  TR, HOME, OFFICE, SERVICES, PROCESS_STEPS, TESTIMONIALS_DATA, FAQS, TYPEWRITER_HE, TYPEWRITER_EN, NAV_LINKS, HUB_LINKS, LAND_LINKS, LIGHT_C, hubHref, bookHref, bookText, fmtT, useMotionPaused, useRotatingNews, useOGImage, useFavs, toggleFav,
  fetchFreshArticles, normalizeArticle, cloudImg, propertyUrl, getVideoThumbnail, optimizeVideoUrl, sqmPrice, ALL_AMENITIES, GovMapWidget, SectionBoundary, sendLead, trackEvent }
