// Small shared parts of the listings (src/listings/*): the icons, the dialog behaviour, the stylesheet and the theme.
import { useEffect, useRef } from 'react'
import { useTheme, OFFICE } from '../App.jsx'
import { LISTINGS_CSS } from '../../lib/listings-style.js'

export const Ar = () => <svg className="ar" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M4 10h12M11 5l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.6"/></svg>
export const X = () => <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" fill="none" stroke="currentColor" strokeWidth="1.7"/></svg>
export const Heart = ({ on }) => <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><path d="M12 20.3S3.5 15.4 3.5 9.2A4.7 4.7 0 0 1 12 6.6a4.7 4.7 0 0 1 8.5 2.6c0 6.2-8.5 11.1-8.5 11.1z" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7"/></svg>
export const Pin = () => <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M10 18s6-5.6 6-10a6 6 0 1 0-12 0c0 4.4 6 10 6 10zM10 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" fill="none" stroke="currentColor" strokeWidth="1.5"/></svg>
export const Camera = () => <svg viewBox="0 0 20 20" width="13" height="13" aria-hidden="true"><path d="M2.5 6h3.2l1.4-2h5.8l1.4 2h3.2v10h-15zM10 13.6a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6z" fill="none" stroke="currentColor" strokeWidth="1.7"/></svg>
export const Tune = () => <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M3 6h7M14 6h3M3 14h3M10 14h7M12 8.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4zM8 16.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z" fill="none" stroke="currentColor" strokeWidth="1.6"/></svg>
/** the stylesheet once: a static layer (lib/home-page.js, lib/share-page.js) may have brought it already */
if (typeof document !== 'undefined' && !document.getElementById('ls-css')) { const el = document.createElement('style'); el.id = 'ls-css'; el.textContent = LISTINGS_CSS; document.head.appendChild(el) }
/** everything of the listings lives in here: .ls is the stylesheet's scope, .day the site's light theme */
export function Ls({ children, as: As = 'div', ...rest }) { const { isDark } = useTheme(); return <As {...rest} className="ls"><div className={isDark ? undefined : 'day'}>{children}</div></As> }
export const useT = () => { const { lang } = useTheme(); return { lang, en: lang === 'en', tx: (he, en) => (lang === 'en' ? en : he) } }
export const waHref = text => `https://wa.me/${OFFICE.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ''}`

/** Keeps the focus inside an open window, closes on Esc, gives the focus back, holds the page behind still. */
export function useDialog(onClose, { active = true } = {}) {
  const ref = useRef(null), close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    if (!active) return
    const el = ref.current, was = document.activeElement
    const items = () => [...(el?.querySelectorAll('a[href],button:not([disabled]),input,select,textarea,summary,iframe,[tabindex="0"]') || [])].filter(x => x.offsetParent !== null || x === document.activeElement)
    if (el && !el.contains(document.activeElement)) (el.querySelector('[data-first]') || el).focus({ preventScroll: true })
    const key = e => {
      if (!el || !el.isConnected) return
      const top = [...document.querySelectorAll('[aria-modal=true]')].pop()
      if (top && top !== el) return   // another window is open on top of this one
      if (e.key === 'Escape') { e.preventDefault(); close.current() }
      if (e.key !== 'Tab') return
      const f = items(); if (!f.length) return
      const a = document.activeElement
      if (!el.contains(a)) { e.preventDefault(); f[0].focus() }
      else if (e.shiftKey && (a === f[0] || a === el)) { e.preventDefault(); f[f.length - 1].focus() }
      else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus() }
    }
    const n = +(document.body.dataset.dlg || 0) + 1
    document.body.dataset.dlg = n; document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('keydown', key)
      const m = +(document.body.dataset.dlg || 1) - 1
      document.body.dataset.dlg = m; if (m <= 0) document.body.style.overflow = ''
      if (was && was.focus && was.isConnected) was.focus({ preventScroll: true })
    }
  }, [active])
  return ref
}
