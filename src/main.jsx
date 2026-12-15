import { StrictMode, Component, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import AccessibilityPage from './AccessibilityPage.jsx'
import { reloadOnce } from './lib/appVersion.js'
import { isAppPath } from '../lib/site-routes.js'

// Older browsers (Safari < 16, iOS 15): every admin fetch uses AbortSignal.timeout — give it to them
if (typeof AbortSignal !== 'undefined' && !AbortSignal.timeout) {
  AbortSignal.timeout = ms => { const c = new AbortController(); setTimeout(() => c.abort(new DOMException('The operation timed out.', 'TimeoutError')), ms); return c.signal }
}

// The admin can be installed as an app (its own addresses only — the public site is a website, not an app): the manifest,
// the phone's "app" meta tags, viewport-fit=cover (so env(safe-area-inset-*) works for the bottom bar on an iPhone) and the
// browser's install event, kept for the "עוד" sheet's "התקנת האפליקציה". No service worker: nothing is cached offline.
if (/^\/(admin-panel|dashboard)(\/|$)/.test(location.pathname)) {
  try {
    const head = document.head
    const add = (tag, attrs) => { const el = document.createElement(tag); for (const k in attrs) el.setAttribute(k, attrs[k]); head.appendChild(el) }
    add('link', { rel: 'manifest', href: '/admin.webmanifest' })
    add('meta', { name: 'mobile-web-app-capable', content: 'yes' })
    add('meta', { name: 'apple-mobile-web-app-capable', content: 'yes' })
    add('meta', { name: 'apple-mobile-web-app-title', content: 'אפיק הנחל' })
    document.title = 'אפיק הנחל · מערכת ניהול'   // the bookmark's / home screen's name (the site's long SEO title otherwise)
    add('meta', { name: 'apple-mobile-web-app-status-bar-style', content: 'default' })
    const touch = head.querySelector('link[rel="apple-touch-icon"]'); if (touch) touch.href = '/img/admin-icon-180.png'
    const vp = head.querySelector('meta[name="viewport"]'); if (vp && !/viewport-fit/.test(vp.content)) vp.content += ', viewport-fit=cover'
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); window.__afikInstall = e; window.dispatchEvent(new Event('afik:installable')) })
    const sa = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
    if (sa) document.documentElement.classList.add('is-standalone')
  } catch {}
}

// A preloaded file of an older deploy is gone (a tab left open across a deploy): load the new build instead of failing
window.addEventListener('vite:preloadError', e => { if (reloadOnce('preload')) e.preventDefault() })

// LogRocket (session recording) is heavy — ~18KB gzip plus significant main-thread
// instrumentation at init. Load and start it lazily, off the critical path, so it
// never delays first paint or interactivity. Dynamic import() also splits it into
// its own chunk that the initial page never has to download.
function startLogRocketWhenIdle() {
  const begin = () => import('logrocket')
    .then(({ default: LogRocket }) => { try { LogRocket.init('tkrebw/afik-hanahal') } catch {} })
    .catch(() => {})
  if ('requestIdleCallback' in window) requestIdleCallback(begin, { timeout: 4000 })
  else setTimeout(begin, 2500)
}
if (document.readyState === 'complete') startLogRocketWhenIdle()
else window.addEventListener('load', startLogRocketWhenIdle)

// Prefetch the heavy GovMap SDK (~786KB) during idle time, so when a visitor opens
// a property the parcel map appears almost instantly (it's already cached) instead
// of waiting on the download. Low priority — never competes with the initial load.
function prefetchGovMapSdk() {
  const begin = () => {
    if (document.querySelector('link[data-gm-prefetch]')) return
    const l = document.createElement('link')
    l.rel = 'prefetch'; l.as = 'script'
    l.href = 'https://www.govmap.gov.il/govmap/api/govmap.api.js'
    l.setAttribute('data-gm-prefetch', '1')
    document.head.appendChild(l)
  }
  if ('requestIdleCallback' in window) requestIdleCallback(begin, { timeout: 9000 })
  else setTimeout(begin, 6000)
}
if (document.readyState === 'complete') prefetchGovMapSdk()
else window.addEventListener('load', prefetchGovMapSdk)

class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null } }
  static getDerivedStateFromError(error) { return { error } }
  render() {
    if (this.state.error) {
      return (
        <div style={{ background:'#09090F', color:'#E8E4D8', minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', flexDirection:'column', gap:16, padding:24, fontFamily:'monospace', direction:'rtl' }}>
          <div style={{ fontSize:22, fontWeight:700, color:'#E05252' }}>שגיאה בטעינת האתר</div>
          <pre style={{ background:'rgba(255,255,255,.05)', borderRadius:8, padding:'16px 20px', fontSize:13, color:'#E05252', maxWidth:700, overflowX:'auto', whiteSpace:'pre-wrap', wordBreak:'break-all' }}>{String(this.state.error)}</pre>
          <button onClick={() => this.setState({ error: null })} style={{ padding:'10px 24px', background:'#8490D8', border:'none', borderRadius:6, color:'#fff', fontSize:14, cursor:'pointer' }}>נסה שוב</button>
        </div>
      )
    }
    return this.props.children
  }
}

const cleanPath = window.location.pathname.replace(/\/$/, '')
const isAccessibilityPage = cleanPath === '/accessibility'
// Property intake (Typeform-style) — direct link only, its own chunk, never loaded by the main site.
//   /newproperty            the intake form (also /sell, /seller-form)
//   /newproperty/<token>    public, shareable summary of a submitted property (noindex)
const isSellerForm = ['/newproperty', '/sell', '/seller-form'].includes(cleanPath)
const summaryToken = (cleanPath.match(/^\/newproperty\/([A-Za-z0-9]{16,64})$/) || [])[1] || null
const SellerForm = lazy(() => import('./SellerForm.jsx'))
// Booking page (our own Calendly) — /book, also /booking and /meet; its own chunk
const isBooking = ['/book', '/booking', '/meet'].includes(cleanPath)
const BookingPage = lazy(() => import('./BookingPage.jsx'))
const PropertySummary = lazy(() => import('./PropertySummary.jsx'))
// The client's signing page (admin "מסמכים וחתימות") — /sign/<token>, its own chunk, noindex
const signToken = (cleanPath.match(/^\/(?:s|sign)\/([A-Za-z0-9_-]{8,64})\/?$/) || [])[1] || null
const SignPage = lazy(() => import('./SignPage.jsx'))
if (isSellerForm || summaryToken || isBooking || signToken) {
  // Private pages: override the site-wide "index, follow" meta and drop the home-page canonical
  let m = document.querySelector('meta[name="robots"]')
  if (!m) { m = document.createElement('meta'); m.name = 'robots'; document.head.appendChild(m) }
  m.content = 'noindex, nofollow'
  document.querySelector('link[rel="canonical"]')?.remove()
} else if (!isAppPath(window.location.pathname)) {
  // An address the site doesn't have (a typo, an old link) still shows the homepage, but is never indexed as it — it used to
  // answer "index, follow" with the home's canonical, a soft 404 in Search Console (lib/site-routes.js isAppPath).
  let m = document.querySelector('meta[name="robots"]')
  if (!m) { m = document.createElement('meta'); m.name = 'robots'; document.head.appendChild(m) }
  m.content = 'noindex, follow'
  document.querySelector('link[rel="canonical"]')?.remove()
}

// the boot screen (index.html) leaves once the app is drawn; the "_v" a fresh reload added is taken off the address
const bootDone = () => {
  try { document.getElementById('afik-boot')?.remove(); document.documentElement.classList.remove('afik-app'); sessionStorage.removeItem('afik_boot_retry') } catch {}
  try { const u = new URL(location.href); if (u.searchParams.has('_v')) { u.searchParams.delete('_v'); history.replaceState(history.state, '', u.pathname + (u.search || '') + u.hash) } } catch {}
}
requestAnimationFrame(() => requestAnimationFrame(bootDone))
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      {signToken
        ? <Suspense fallback={<div style={{ minHeight: '100vh', background: '#EFEBE3' }}/>}><SignPage /></Suspense>
        : summaryToken
        ? <Suspense fallback={<div style={{ minHeight: '100vh', background: '#EFEFF1' }}/>}><PropertySummary token={summaryToken} /></Suspense>
        : isBooking
        ? <Suspense fallback={<div style={{ minHeight: '100vh', background: '#09090F' }}/>}><BookingPage /></Suspense>
        : isSellerForm
          ? <Suspense fallback={<div style={{ minHeight: '100vh', background: '#EFEFF1' }}/>}><SellerForm /></Suspense>
          : isAccessibilityPage ? <AccessibilityPage /> : <App />}
    </ErrorBoundary>
  </StrictMode>,
)
