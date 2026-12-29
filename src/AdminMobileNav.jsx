// The admin as an app on a phone: the bottom bar (the five screens used most + "עוד"), the "עוד" sheet (every screen of the
// system by group, the quick actions, installing the app), the offline bar and the install prompt. Pure UI — the screens,
// badges and actions come from AdminPanel. Bilingual (he / en), RTL, the admin theme's tokens only.
import { useEffect, useRef, useState, useCallback } from 'react'
import { BIcon, bi } from './brandIcons.jsx'

const TR = {
  he: { more: 'עוד', allScreens: 'כל המסכים', close: 'סגירה', search: 'חיפוש', light: 'מצב בהיר', dark: 'מצב כהה', site: 'לאתר', share: 'שיתוף', copied: 'הועתק',
    logout: 'יציאה מהמערכת', install: 'התקנת האפליקציה', installHint: 'פותחים את המערכת מהמסך הראשי, במסך מלא, כמו אפליקציה',
    iosTitle: 'התקנה באייפון', iosSteps: 'באייפון: לחצו על כפתור השיתוף (ריבוע עם חץ) בתחתית Safari, ואז "הוספה למסך הבית".',
    installed: 'פתוח כאפליקציה', quick: 'פעולות מהירות', nav: 'ניווט ראשי', offline: 'אין חיבור לאינטרנט. מה שעל המסך עלול להיות ישן, ושינויים יישמרו רק כשהחיבור יחזור.',
    online: 'החיבור חזר', waiting: 'ממתינים לתשובה' },
  en: { more: 'More', allScreens: 'All screens', close: 'Close', search: 'Search', light: 'Light mode', dark: 'Dark mode', site: 'Website', share: 'Share', copied: 'Copied',
    logout: 'Log out', install: 'Install the app', installHint: 'Open the system from your home screen, full screen, like an app',
    iosTitle: 'Install on iPhone', iosSteps: 'On iPhone: tap the Share button (a square with an arrow) at the bottom of Safari, then "Add to Home Screen".',
    installed: 'Running as an app', quick: 'Quick actions', nav: 'Main navigation', offline: 'No internet connection. What you see may be out of date, and changes are saved only once the connection is back.',
    online: 'Back online', waiting: 'waiting for a reply' },
}
const tr = lang => TR[lang] || TR.he

export const BOTTOM_IDS = ['overview', 'leads', 'chats', 'meta', 'props']
const SHORT = { he: { overview: 'ראשי', leads: 'לידים', chats: 'צ׳אטים', meta: 'מרכז לידים', props: 'נכסים' }, en: { overview: 'Home', leads: 'Leads', chats: 'Chats', meta: 'Lead Center', props: 'Properties' } }

// ── installed / installable ────────────────────────────────────────────────────────────────────────────────────────────────
export const isStandalone = () => { try { return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true } catch { return false } }
const isIOS = () => { try { return /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) } catch { return false } }
// main.jsx keeps the browser's install event (it fires once, early) in window.__afikInstall and tells us with 'afik:installable'
export function useInstallPrompt() {
  const [ev, setEv] = useState(() => (typeof window !== 'undefined' && window.__afikInstall) || null)
  const [done, setDone] = useState(isStandalone)
  useEffect(() => {
    const on = () => setEv(window.__afikInstall || null)
    const inst = () => { setDone(true); setEv(null) }
    window.addEventListener('afik:installable', on); window.addEventListener('appinstalled', inst)
    return () => { window.removeEventListener('afik:installable', on); window.removeEventListener('appinstalled', inst) }
  }, [])
  const install = useCallback(async () => {
    if (!ev) return false
    try { ev.prompt(); const r = await ev.userChoice; window.__afikInstall = null; setEv(null); return r?.outcome === 'accepted' } catch { return false }
  }, [ev])
  return { canInstall: !!ev && !done, installed: done, ios: !done && !ev && isIOS(), install }
}

// ── online / offline ───────────────────────────────────────────────────────────────────────────────────────────────────────
export function OfflineBar({ lang }) {
  const t = tr(lang)
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine !== false)
  const [back, setBack] = useState(false)
  useEffect(() => {
    let tm
    const up = () => { setOnline(true); setBack(true); clearTimeout(tm); tm = setTimeout(() => setBack(false), 3500) }
    const down = () => { setOnline(false); setBack(false) }
    window.addEventListener('online', up); window.addEventListener('offline', down)
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); clearTimeout(tm) }
  }, [])
  if (online && !back) return null
  return (
    <div role="status" aria-live="polite" className={`amn-offline${online ? ' is-back' : ''}`}>
      {online ? <BIcon name="check" size={15}/> : <BIcon name="wifiOff" size={15}/>}
      <span>{online ? t.online : t.offline}</span>
    </div>
  )
}

// ── the bottom bar ─────────────────────────────────────────────────────────────────────────────────────────────────────────
export function AdminBottomNav({ tabs, tab, onTab, onMore, moreOpen, moreBadge, lang }) {
  const t = tr(lang); const short = SHORT[lang] || SHORT.he
  const inMore = !BOTTOM_IDS.includes(tab) && !(tab === 'live')
  return (
    <nav className="admin-bottom-nav" aria-label={t.nav}>
      {BOTTOM_IDS.map(id => tabs.find(x => x.id === id)).filter(Boolean).map(item => (
        <button key={item.id} type="button" className="abn-item" onClick={() => onTab(item.id)} aria-current={tab === item.id && !moreOpen ? 'page' : undefined}
          aria-label={item.badge ? `${item.label} · ${item.badge}` : item.label}>
          <span className="abn-ico"><item.Icon size={21}/>{!!item.badge && <span className={`abn-badge${item.id === 'chats' ? ' is-wa' : ''}`}>{item.badge > 99 ? '99+' : item.badge}</span>}</span>
          <span className="abn-lbl">{short[item.id] || item.label}</span>
        </button>
      ))}
      <button type="button" className="abn-item" onClick={onMore} aria-haspopup="dialog" aria-expanded={moreOpen ? 'true' : 'false'}
        aria-current={(inMore || moreOpen) ? 'page' : undefined} aria-label={moreBadge ? `${t.more} · ${moreBadge}` : t.more}>
        <span className="abn-ico"><BIcon name="grid" size={20}/>{!!moreBadge && <span className="abn-badge">{moreBadge > 99 ? '99+' : moreBadge}</span>}</span>
        <span className="abn-lbl">{t.more}</span>
      </button>
    </nav>
  )
}

// ── a sheet from the bottom of a phone: focus stays inside, Esc / a tap outside closes, the focus goes back ─────────────────
export function BottomSheet({ open, onClose, label, lang, children }) {
  const ref = useRef(null), back = useRef(null), shut = useRef(onClose); shut.current = onClose
  useEffect(() => {
    if (!open) return
    back.current = document.activeElement; ref.current?.querySelector('button')?.focus({ preventScroll: true })
    const key = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); shut.current() }
      if (e.key !== 'Tab') return
      const f = [...ref.current.querySelectorAll('button')], i = f.indexOf(document.activeElement)
      e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length]?.focus()
    }
    document.addEventListener('keydown', key, true)
    return () => { document.removeEventListener('keydown', key, true); try { back.current?.focus?.({ preventScroll: true }) } catch { /* it left the page */ } }
  }, [open])
  if (!open) return null
  return (
    <div className="amn-root" role="presentation">
      <div className="amn-backdrop" onClick={onClose} aria-hidden="true"/>
      <div ref={ref} className="amn-sheet amn-new" role="dialog" aria-modal="true" aria-label={label}>
        <span className="amn-handle" aria-hidden="true"/>
        {children}
        <button type="button" className="amn-new-x" onClick={onClose}>{lang === 'en' ? 'Cancel' : 'ביטול'}</button>
      </div>
    </div>
  )
}
// "חדש +": what a phone can start from any screen (the top bar's + button)
export function CreateSheet({ open, onClose, items, lang }) {
  return (
    <BottomSheet open={open} onClose={onClose} lang={lang} label={lang === 'en' ? 'Create' : 'יצירה חדשה'}>
      <ul>{items.map(x => <li key={x.k}><button type="button" onClick={() => { onClose(); x.run() }}><span><BIcon name={x.icon} size={20}/></span><b>{x.label}<small>{x.sub}</small></b></button></li>)}</ul>
    </BottomSheet>
  )
}

// ── the "עוד" sheet ────────────────────────────────────────────────────────────────────────────────────────────────────────
export function MoreSheet({ open, onClose, tabs, groups, tab, onTab, lang, isDark, onToggleTheme, onSearch, onShare, shareCopied, onLogout }) {
  const t = tr(lang)
  const ref = useRef(null)
  const back = useRef(null)
  const drag = useRef(null)
  const [dy, setDy] = useState(0)
  const [iosHelp, setIosHelp] = useState(false)
  const inst = useInstallPrompt()
  useEffect(() => {
    if (!open) { setDy(0); setIosHelp(false); return }
    back.current = document.activeElement
    const el = ref.current
    const first = el?.querySelector('[data-autofocus]') || el?.querySelector('button')
    first?.focus({ preventScroll: true })
    const key = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); return }
      if (e.key !== 'Tab' || !el) return
      const f = [...el.querySelectorAll('button, a[href]')].filter(x => !x.disabled && x.offsetParent !== null)
      if (!f.length) return
      const a = f[0], z = f[f.length - 1]
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus() } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus() }
    }
    document.addEventListener('keydown', key, true)
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', key, true); document.body.style.overflow = prev; try { back.current?.focus?.({ preventScroll: true }) } catch {} }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps -- onClose is read when a key is pressed; re-running would move the focus
  if (!open) return null
  const go = id => { onTab(id); onClose() }
  // pull the sheet down by its handle / header to close it, like a native sheet
  const down = e => { drag.current = { y: e.clientY, id: e.pointerId }; try { e.currentTarget.setPointerCapture(e.pointerId) } catch {} }
  const move = e => { if (!drag.current) return; setDy(Math.max(0, e.clientY - drag.current.y)) }
  const up = () => { if (!drag.current) return; const d = dy; drag.current = null; if (d > 90) onClose(); else setDy(0) }
  const quick = [
    { k: 'search', Icon: bi('search'), label: t.search, run: () => { onClose(); setTimeout(onSearch, 60) } },
    { k: 'theme', Icon: isDark ? bi('sun') : bi('moon'), label: isDark ? t.light : t.dark, run: onToggleTheme },
    { k: 'site', Icon: bi('globe'), label: t.site, run: () => window.open('/', '_blank', 'noopener') },
    { k: 'share', Icon: shareCopied ? bi('check') : bi('share'), label: shareCopied ? t.copied : t.share, run: onShare, on: shareCopied },
  ]
  return (
    <div className="amn-root" role="presentation">
      <div className="amn-backdrop" onClick={onClose} aria-hidden="true"/>
      <div ref={ref} className="amn-sheet" role="dialog" aria-modal="true" aria-labelledby="amn-title" style={dy ? { transform: `translateY(${dy}px)`, transition: 'none' } : undefined}>
        <div className="amn-grab" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <span className="amn-handle" aria-hidden="true"/>
          <div className="amn-head">
            <h2 id="amn-title">{t.allScreens}</h2>
            <button type="button" className="amn-x" onClick={onClose} aria-label={t.close}><BIcon name="x" size={17}/></button>
          </div>
        </div>
        <div className="amn-body">
          <div className="amn-quick" role="group" aria-label={t.quick}>
            {quick.map(q => (
              <button key={q.k} type="button" className={`amn-q${q.on ? ' is-on' : ''}`} onClick={q.run}>
                <q.Icon size={20}/><span>{q.label}</span>
              </button>
            ))}
          </div>
          {(inst.canInstall || inst.ios) && (
            <div className="amn-install">
              <span className="amn-install-ico" aria-hidden="true"><BIcon name="download" size={18}/></span>
              <div className="amn-install-txt">
                <b>{inst.ios ? t.iosTitle : t.install}</b>
                <span>{inst.ios && iosHelp ? t.iosSteps : t.installHint}</span>
              </div>
              {inst.canInstall
                ? <button type="button" className="amn-install-btn" onClick={() => inst.install()}>{t.install}</button>
                : !iosHelp && <button type="button" className="amn-install-btn" onClick={() => setIosHelp(true)}>{lang === 'en' ? 'How' : 'איך?'}</button>}
            </div>
          )}
          {groups.map(g => {
            const items = g.ids.map(id => tabs.find(x => x.id === id)).filter(Boolean)
            if (!items.length) return null
            return (
              <section key={g.id} className="amn-group" aria-labelledby={`amn-g-${g.id}`}>
                <h3 id={`amn-g-${g.id}`}>{lang === 'en' ? g.enTitle || g.en : g.he}</h3>
                <div className="amn-grid">
                  {items.map(item => {
                    const active = item.id === tab
                    return (
                      <button key={item.id} type="button" className={`amn-tile${active ? ' is-active' : ''}`} aria-current={active ? 'page' : undefined} onClick={() => go(item.id)}
                        aria-label={[item.label, item.badge ? String(item.badge) : '', item.waiting ? `${item.waiting} ${t.waiting}` : ''].filter(Boolean).join(' · ')}>
                        <span className={`amn-tile-ico${item.live ? ' is-live' : ''}`}><item.Icon size={22}/>
                          {!!item.badge && <span className={`amn-badge${item.id === 'chats' ? ' is-wa' : item.live ? ' is-live' : ''}`}>{item.badge > 99 ? '99+' : item.badge}</span>}
                        </span>
                        <span className="amn-tile-lbl">{item.label}</span>
                      </button>
                    )
                  })}
                </div>
              </section>
            )
          })}
          <button type="button" className="amn-logout" onClick={() => { onClose(); onLogout() }}><BIcon name="logout" size={17}/>{t.logout}</button>
          {inst.installed && <div className="amn-foot">{t.installed}</div>}
        </div>
      </div>
    </div>
  )
}

// Styles of the shell on a phone and of the sheet. Injected by AdminPanel after ADMIN_THEME_CSS / MOBILE_MSG_CSS.
export const MOBILE_NAV_CSS = `
/* ── the "עוד" sheet ── */
.amn-new { padding: 8px 14px calc(14px + env(safe-area-inset-bottom, 0px)); }
.amn-new .amn-handle { display: block; margin: 0 auto 8px; }
.amn-new ul { list-style: none; margin: 0; padding: 0; }
.amn-new li + li { border-top: 1px solid var(--au-line); }
.amn-new li button { width: 100%; min-height: 62px; display: flex; align-items: center; gap: 14px; padding: 8px 4px; border: none; background: none; color: var(--au-text); font: inherit; text-align: start; cursor: pointer; }
.amn-new li span { flex: none; width: 42px; height: 42px; border-radius: 12px; display: inline-flex; align-items: center; justify-content: center; color: var(--au-brand-text); background: rgba(var(--brand-rgb), .1); }
.amn-new li b { font-size: 16px; font-weight: 600; }
.amn-new li small { display: block; font-size: 13px; font-weight: 400; color: var(--au-text2); margin-top: 1px; }
.amn-new-t { margin: 4px 4px 8px; font-size: 17px; font-weight: 700; color: var(--au-text); }
.amn-new { overflow-y: auto; overscroll-behavior: contain; }
.amn-new-x { flex: none; width: 100%; height: 46px; margin-top: 8px; border: 1px solid var(--au-line2, var(--au-line)); border-radius: 12px; background: none; color: var(--au-text); font: inherit; font-size: 15px; font-weight: 600; cursor: pointer; }
.amt-btn.amt-new { background: var(--au-brand) !important; color: #fff !important; }
@media (min-width: 641px) { .amt-new { display: none !important; } }
.amn-root { position: fixed; inset: 0; z-index: 1300; direction: rtl; font-family: Rubik, sans-serif; }
html[dir="ltr"] .amn-root { direction: ltr; }
.amn-backdrop { position: absolute; inset: 0; background: var(--au-overlay, rgba(0,0,0,.5)); animation: amn-fade .18s ease-out; }
.amn-sheet { position: absolute; left: 0; right: 0; bottom: 0; max-height: min(88dvh, 760px); display: flex; flex-direction: column;
  background: var(--au-pop, var(--au-card, #fff)); color: var(--au-text); border-radius: 20px 20px 0 0; box-shadow: 0 -10px 40px rgba(0,0,0,.22);
  padding-bottom: env(safe-area-inset-bottom, 0px); animation: amn-up .32s var(--ease-drawer, cubic-bezier(.32,.72,0,1)); transition: transform .3s var(--ease-drawer, ease); overscroll-behavior: contain; }
@media (min-width: 641px) { .amn-sheet { left: 50%; right: auto; width: min(560px, 100vw); transform: translateX(-50%); bottom: 16px; border-radius: 20px; } }
.amn-grab { touch-action: none; cursor: grab; flex-shrink: 0; padding: 8px 16px 4px; }
.amn-handle { display: block; width: 38px; height: 5px; border-radius: 3px; background: rgba(var(--ink), .18); margin: 0 auto 8px; }
.amn-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.amn-head h2 { margin: 0; font-size: 18px; font-weight: 700; color: var(--au-text); letter-spacing: -.01em; }
.amn-x { width: 40px; height: 40px; min-height: 0; min-width: 0; border-radius: 20px; border: none; background: rgba(var(--ov), .07); color: rgba(var(--ink), .7);
  display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
.amn-body { overflow-y: auto; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; padding: 6px 16px 16px; }
.amn-quick { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin: 4px 0 12px; }
.amn-q { min-height: 62px; min-width: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; border-radius: 14px;
  border: 1px solid var(--au-line, rgba(var(--ov), .1)); background: rgba(var(--ov), .025); color: var(--au-text); font-family: inherit; font-size: 12px; font-weight: 600; cursor: pointer; padding: 6px 4px; }
.amn-q svg { color: var(--au-brand-text); }
.amn-q { background: var(--au-card-solid, transparent); }
.amn-q span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.amn-q.is-on, .amn-q.is-on svg { color: var(--au-green-text); border-color: rgba(47,138,95,.4); }
.amn-install { display: flex; align-items: center; gap: 12px; padding: 12px; border-radius: 14px; background: rgba(var(--brand-rgb), .08); border: 1px solid rgba(var(--brand-rgb), .2); margin-bottom: 14px; }
.amn-install-ico { width: 36px; height: 36px; border-radius: 10px; background: var(--au-brand); color: #fff; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
.amn-install-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; font-size: 12.5px; color: rgba(var(--ink), .7); line-height: 1.45; }
.amn-install-txt b { font-size: 14px; color: var(--au-text); font-weight: 700; }
.amn-install-btn { min-height: 40px; padding: 0 14px; border-radius: 10px; border: none; background: var(--au-brand); color: #fff; font-family: inherit; font-size: 13px; font-weight: 600; cursor: pointer; flex-shrink: 0; white-space: nowrap; }
.amn-group { margin-bottom: 14px; }
.amn-group h3 { margin: 0 2px 8px; font-size: 12px; font-weight: 700; color: var(--au-accent); letter-spacing: .04em; }
.amn-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
@media (min-width: 420px) { .amn-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
.amn-tile { min-height: 84px; min-width: 0; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; gap: 7px; padding: 10px 4px 8px;
  border-radius: 14px; border: 1px solid transparent; background: transparent; color: var(--au-text); font-family: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.amn-tile:active { background: rgba(var(--ov), .06); }
.amn-tile.is-active { background: rgba(var(--brand-rgb), .07); border-color: rgba(var(--brand-rgb), .22); }
.amn-tile.is-active .amn-tile-ico { background: var(--au-brand); border-color: var(--au-brand); color: #fff; }
.amn-tile-ico { position: relative; width: 48px; height: 48px; border-radius: 14px; display: inline-flex; align-items: center; justify-content: center;
  background: var(--au-card-solid, transparent); border: 1px solid var(--au-line2); color: var(--au-brand-text); flex-shrink: 0; }
.amn-tile-ico.is-live { color: var(--au-green-text); }
.amn-tile-lbl { font-size: 12.5px; font-weight: 600; line-height: 1.25; text-align: center; max-width: 100%; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; word-break: break-word; }
.amn-badge { position: absolute; top: -5px; inset-inline-end: -6px; min-width: 19px; height: 19px; padding: 0 5px; box-sizing: border-box; border-radius: 10px;
  background: #B4453F; color: #fff; font-size: 10.5px; font-weight: 700; line-height: 19px; text-align: center; box-shadow: 0 0 0 2px var(--au-pop, #fff); font-variant-numeric: tabular-nums; }
.amn-badge.is-wa, .amn-badge.is-live { background: #2F8A5F; }
.amn-logout { width: 100%; min-height: 48px; display: flex; align-items: center; justify-content: center; gap: 8px; border-radius: 14px; border: 1px solid rgba(180,69,63,.25);
  background: rgba(180,69,63,.05); color: var(--au-red-text, #9E3A33); font-family: inherit; font-size: 14px; font-weight: 600; cursor: pointer; margin-top: 4px; }
.amn-foot { text-align: center; font-size: 11.5px; color: rgba(var(--ink), .45); margin-top: 10px; }
.amn-q:focus-visible, .amn-tile:focus-visible, .amn-x:focus-visible, .amn-logout:focus-visible, .amn-install-btn:focus-visible { outline: 2px solid var(--au-brand); outline-offset: 2px; }
@keyframes amn-up { from { transform: translateY(100%) } to { transform: none } }
@media (min-width: 641px) { @keyframes amn-up { from { opacity: 0; transform: translate(-50%, 24px) } to { opacity: 1; transform: translateX(-50%) } } .amn-sheet[style] { transform: translateX(-50%) !important; } }
@keyframes amn-fade { from { opacity: 0 } to { opacity: 1 } }
@media (prefers-reduced-motion: reduce) { .amn-sheet, .amn-backdrop { animation: none !important; } }

/* ── offline / back online ── */
.amn-offline { display: flex; align-items: center; gap: 8px; margin: 10px 28px 0; padding: 8px 12px; border-radius: 10px; font-size: 12.5px; font-weight: 600; line-height: 1.45;
  background: rgba(192,138,46,.1); border: 1px solid rgba(192,138,46,.32); color: var(--au-amber-text, #8A5A12); flex-shrink: 0; direction: rtl; }
html[dir="ltr"] .amn-offline { direction: ltr; }
.amn-offline.is-back { background: rgba(47,138,95,.1); border-color: rgba(47,138,95,.3); color: var(--au-green-text); }
@media (max-width: 900px) { .amn-offline { margin: 8px 10px 0; font-size: 12px; } }

/* ── the phone's top bar: the screen's name and search; everything else lives in "עוד" ── */
.amt-title { display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1; }
.amt-title b { font-size: 15px; font-weight: 700; color: var(--au-text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.amt-logo { width: 30px; height: 30px; border-radius: 9px; display: none; align-items: center; justify-content: center; background: var(--au-brand); flex-shrink: 0; }
.amt-logo img { height: 16px; }
.amt-btn { width: 40px; height: 40px; min-height: 0; min-width: 0; border-radius: 12px; border: none; background: rgba(var(--ov), .06); color: rgba(var(--ink), .75);
  display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; }
.amt-btn:focus-visible { outline: 2px solid var(--au-brand); outline-offset: 1px; }
@media (max-width: 640px) {
  .admin-mobile-topbar { height: calc(54px + env(safe-area-inset-top, 0px)) !important; padding: env(safe-area-inset-top, 0px) 12px 0 !important; gap: 10px; }
  .admin-mobile-topbar .amt-tablet { display: none !important; }
  .amt-logo { display: inline-flex; }
}
/* the side menu is a drawer under 900px: while closed it is out of the keyboard's and the screen reader's way too */
@media (max-width: 900px) {
  .admin-sidebar:not(.open) { visibility: hidden; transition: transform .25s cubic-bezier(.4,0,.2,1), visibility 0s linear .25s; }
  .admin-sidebar.open { visibility: visible; }
}
/* the shell keeps clear of a notch in landscape (viewport-fit=cover is set for the admin only, in main.jsx) */
@media (max-width: 900px) {
  html .admin-shell.admin-scroll { padding-left: env(safe-area-inset-left, 0px) !important; padding-right: env(safe-area-inset-right, 0px) !important; }
}
/* every notice's buttons are a real target (the ✕ was 17 × 16 px) */
.admin-shell .admin-notice > button { min-width: 28px !important; min-height: 28px !important; }
/* notices on a phone / tablet: compact, with a close button big enough for a finger */
@media (max-width: 900px) {
  .admin-shell .admin-notice > button { min-height: 32px !important; height: 32px; min-width: 32px !important; padding: 0 6px !important; }
}
@media (max-width: 640px) {
  .admin-shell .admin-notice { min-height: 0 !important; margin: 6px 10px 0 !important; padding: 5px 6px 5px 10px !important; }
  .admin-shell .admin-notice > span:first-child { width: 24px !important; height: 24px !important; }
}
/* touch screens: small controls get a bigger target without changing their look */
@media (pointer: coarse) {
  .au-switch::before { content: ''; position: absolute; inset: -10px -6px; }
  html .lp-chip.lp-chip--sm { height: 30px; font-size: 12px; }
  .lb-stage-edit { min-width: 32px !important; min-height: 32px !important; opacity: .6 !important; }
}

/* ── desktop: the sidebar folds to icons ── */
.asb-fold { display: none; }
@media (min-width: 901px) {
  .asb-fold { display: inline-flex; width: 30px; height: 30px; min-height: 0; min-width: 0; border-radius: 8px; border: 1px solid var(--au-line, rgba(var(--ov), .1)); background: transparent;
    color: rgba(var(--ink), .55); align-items: center; justify-content: center; cursor: pointer; margin-inline-start: auto; flex-shrink: 0; font-size: 14px; line-height: 1; }
  .asb-fold:hover { color: var(--au-text); background: rgba(var(--ov), .05); }
  .asb-fold:focus-visible { outline: 2px solid var(--au-brand); outline-offset: 1px; }
  .admin-sidebar.mini { width: 72px !important; }
  .admin-sidebar.mini .asb-brand { flex-direction: column; padding: 16px 8px 10px !important; gap: 10px !important; }
  .admin-sidebar.mini .asb-brand-text, .admin-sidebar.mini .asb-label, .admin-sidebar.mini .asb-wait, .admin-sidebar.mini .asb-account-text { display: none !important; }
  .admin-sidebar.mini .asb-fold { margin: 0; }
  .admin-sidebar.mini nav { padding: 4px 8px 12px !important; }
  .admin-sidebar.mini .asb-group-title { font-size: 0 !important; padding: 6px 0 !important; border-top: 1px solid var(--au-line, rgba(var(--ov), .08)); margin: 4px 8px; }
  .admin-sidebar.mini .asb-group:first-child .asb-group-title { border-top: none; }
  .admin-sidebar.mini .admin-nav-item { justify-content: center; padding: 0 !important; height: 44px !important; position: relative; box-shadow: none !important; }
  .admin-sidebar.mini .admin-nav-item > span:first-child { width: 36px !important; height: 36px !important; border-radius: 10px !important; }
  .admin-sidebar.mini .asb-badge { position: absolute; top: 2px; inset-inline-end: 4px; min-width: 16px !important; height: 16px !important; font-size: 9.5px !important; padding: 0 4px !important; }
  .admin-sidebar.mini .asb-account { justify-content: center; padding: 6px 0 10px !important; }
  .admin-sidebar.mini .asb-foot-grid { grid-template-columns: 1fr !important; }
  .admin-sidebar.mini .admin-foot-btn { height: 40px !important; font-size: 0 !important; gap: 0 !important; }
  .admin-sidebar.mini .admin-foot-btn svg { width: 14px; height: 14px; }
}
`
