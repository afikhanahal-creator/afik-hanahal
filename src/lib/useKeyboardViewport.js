// The phone's keyboard (html.kb-open, --app-h = the visible height, --vv-top = how far iOS panned, --kb-bottom = the part under the keyboard; the CSS is in
// App.jsx / mobileMessagingCSS.js). iOS Safari doesn't shrink the page for the keyboard: it pushes the whole page up until the field shows, and says how tall
// the keyboard is only when its animation ends. Fitting the screen after that was two moves on every opening (the header flew away and came back,
// 2026-12-30). So the screen is fitted once, before the keyboard comes up:
//   · its height is remembered per phone and orientation (HEIGHTS), and a tap on a field uses it at once — the field is already above the keyboard;
//   · a chat's own fields are transparent for the one frame in which Safari decides whether to push the page (it doesn't push for a field it can't see);
//   · if no keyboard comes (a hardware one), the screen returns by itself.
import { useEffect } from 'react'
import { isTouch } from './useMedia.js'

const KEY = 'afik_kb_heights_v1', MIN_KB = 140, WAIT = 900
const readHeights = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {} } catch { return {} } }
const typed = el => !!el && !el.readOnly && !el.disabled && el.inputMode !== 'none' && (el.tagName === 'TEXTAREA' || el.isContentEditable || (el.tagName === 'INPUT' && /^(text|search|tel|email|number|password|url|)$/i.test(el.type)))
const editable = el => !!el && (el.tagName === 'SELECT' || typed(el) || (el.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|range|file|color)$/i.test(el.type)))
const OWN = '.ccm, .cpl, .si-composer, .ctp-win, .tqe'   // screens that fit themselves above the keyboard: Safari must not push the page for them

export function useKeyboardViewport(on) {
  useEffect(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null
    if (!on || !vv) return undefined
    const root = document.documentElement, heights = readHeights()
    // the baseline is taken by the LAYOUT width (window.innerWidth): a pinch zoom shrinks vv.width and used to read as a rotation,
    // so the keyboard was "forgotten" and the layout flipped back and forth while typing
    let full = vv.height, w = window.innerWidth, raf = 0, settle = 0, check = 0, lastField = null, open = false, guess = 0, tap = null
    const vars = { '--app-h': '', '--vv-top': '', '--kb-bottom': '' }
    const setVar = (k, px) => { const v = `${px}px`; if (vars[k] === v) return; const old = parseFloat(vars[k]); if (Number.isFinite(old) && Math.abs(old - px) < 3) return; vars[k] = v; root.style.setProperty(k, v) }
    const key = () => `${Math.round(w)}x${Math.round(full)}`
    // the shell follows the visible area: top = how far iOS panned, height = what is left above the keyboard
    const show = (h, top) => {
      setVar('--app-h', Math.round(h)); setVar('--vv-top', Math.max(0, Math.round(top))); setVar('--kb-bottom', Math.max(0, Math.round(window.innerHeight - top - h)))
      if (!open) root.classList.add('kb-open')
      open = true
      // a window (lead card, new lead, call summary, task…) now fits above the keyboard: bring the field into its view — only when it is really hidden,
      // at once, never a smooth scroll that iOS fights
      const el = document.activeElement
      if (el !== lastField && el?.closest?.('[role="dialog"]')) { lastField = el; keepInView(el, h, top); setTimeout(() => { if (document.activeElement === el && open) keepInView(el, vv.height, vv.offsetTop) }, 320) }
    }
    const hide = () => {
      guess = 0; clearTimeout(check); lastField = null
      if (!open) return
      open = false; root.classList.remove('kb-open')
      for (const k of Object.keys(vars)) { vars[k] = ''; root.style.removeProperty(k) }
    }
    const apply = () => {
      raf = 0
      if (vv.scale > 1.02) return   // the person zoomed in: leave everything as it is
      if (Math.abs(window.innerWidth - w) > 40) { w = window.innerWidth; full = vv.height; guess = 0 }   // rotated: a new baseline
      const field = editable(document.activeElement)
      if (!field) full = Math.max(full, vv.height)
      if (field && full - vv.height > MIN_KB) {
        guess = 0; clearTimeout(check)
        // once, when the keyboard opens — doing it on every pan fought iOS's own scroll and made the window flicker
        if (!open && window.scrollY && !document.activeElement?.closest?.('[role="dialog"]')) window.scrollTo(0, 0)
        const k = key(), h = Math.round(vv.height); if (heights[k] !== h) { heights[k] = h; try { localStorage.setItem(KEY, JSON.stringify(heights)) } catch {} }
        show(vv.height, vv.offsetTop)
      } else if (!(guess && field)) hide()   // fitted ahead of the keyboard: wait for it
    }
    // one instant, minimal scroll of the window's own scroller, and only when the field is hidden or too close to the keyboard —
    // the room under it is for the button that usually follows a field (the lead card's "שמור"); a sticky footer bar is the limit
    const keepInView = (el, h, pan) => {
      let sc = el.parentElement
      while (sc && !(sc.scrollHeight > sc.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement
      const foot = el.closest('[role="dialog"]')?.querySelector('.dw-foot, .lp-form-foot, .fv-modal-foot, [data-sticky-foot]')
      const r = el.getBoundingClientRect()
      const top = Math.max(pan, sc ? sc.getBoundingClientRect().top : 0) + 8
      let bottom = Math.min(pan + h, sc ? sc.getBoundingClientRect().bottom : 1e9)
      if (foot) bottom = Math.min(bottom, foot.getBoundingClientRect().top)
      const room = foot ? 8 : 56
      const delta = r.top < top ? r.top - top : r.bottom + room > bottom ? Math.min(r.bottom + room - bottom, r.top - top) : 0
      if (Math.abs(delta) > 2) { if (sc) sc.scrollTop += delta; else el.scrollIntoView({ block: 'nearest', behavior: 'auto' }) }
    }
    const later = () => { if (!raf) raf = requestAnimationFrame(apply) }
    // while the keyboard animates / iOS pans to a field, the viewport reports a stream of in-between values: wait until it is still
    const calm = () => { clearTimeout(settle); settle = setTimeout(later, open ? 90 : 0) }
    const down = e => { tap = { el: e.target, at: Date.now() } }
    const focus = e => {
      const el = e.target
      if (!open && typed(el) && isTouch() && vv.scale <= 1.02) {
        if (el.closest(OWN)) { el.style.opacity = '0'; requestAnimationFrame(() => { el.style.opacity = '' }) }
        const h = heights[key()], mine = tap && Date.now() - tap.at < WAIT && (tap.el === el || tap.el.closest?.('label')?.contains(el))
        if (h && mine) { guess = h; show(h, 0); clearTimeout(check); check = setTimeout(() => { if (guess) { guess = 0; apply() } }, WAIT); return }
      }
      later()
    }
    const out = () => setTimeout(() => { if (!editable(document.activeElement)) hide(); later() }, 20)
    vv.addEventListener('resize', calm); vv.addEventListener('scroll', calm)
    document.addEventListener('pointerdown', down, true); document.addEventListener('focusin', focus); document.addEventListener('focusout', out)
    return () => {
      vv.removeEventListener('resize', calm); vv.removeEventListener('scroll', calm)
      document.removeEventListener('pointerdown', down, true); document.removeEventListener('focusin', focus); document.removeEventListener('focusout', out)
      clearTimeout(settle); if (raf) cancelAnimationFrame(raf); hide()
    }
  }, [on])
}
