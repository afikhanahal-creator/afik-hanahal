// Admin-only appearance: dark · light · system. Independent of the public site's theme and saved per browser.
// Colors are CSS variables so every admin component (and portals: dialogs, popovers, toasts) switches at once.
import { useSyncExternalStore, useCallback } from 'react'

const KEY = 'afik_admin_theme'
const listeners = new Set()
const mq = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null

function readPref() {
  try { const v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' || v === 'system' ? v : 'dark' } catch { return 'dark' }
}
let pref = typeof window !== 'undefined' ? readPref() : 'dark'
const resolve = p => (p === 'system' ? (mq?.matches ? 'light' : 'dark') : p)
let resolved = resolve(pref)

function apply() {
  resolved = resolve(pref)
  if (typeof document !== 'undefined') document.documentElement.setAttribute('data-admin-theme', resolved)
  listeners.forEach(l => l())
}
if (typeof window !== 'undefined') {
  apply()
  mq?.addEventListener?.('change', () => { if (pref === 'system') apply() })
  window.addEventListener('storage', e => { if (e.key === KEY) { pref = readPref(); apply() } })
}

export function setAdminThemePref(p) {
  pref = p
  try { localStorage.setItem(KEY, p) } catch {}
  apply()
}
const subscribe = l => { listeners.add(l); return () => listeners.delete(l) }
const snap = () => `${pref}|${resolved}`

export function useAdminTheme() {
  const s = useSyncExternalStore(subscribe, snap, () => 'dark|dark')
  const [p, r] = s.split('|')
  const toggle = useCallback(() => setAdminThemePref(r === 'dark' ? 'light' : 'dark'), [r])
  return { pref: p, theme: r, isDark: r === 'dark', setPref: setAdminThemePref, toggle }
}

// Theme-context colors (`C`) for the admin — Afik Hanahal's own palette (2026-12-05): the logo's deep indigo, the site's warm
// sand / paper neutrals (#F5F1E9), a muted bronze accent and quiet, earthy status colours instead of neon.
export const ADMIN_DARK_C  = { bg: '#0C0D14', purple: '#8C96D9', green: '#74C69A', cream: '#ECE8DE', card: '#12131C' }
export const ADMIN_LIGHT_C = { bg: '#F6F4EF', purple: '#2F3A8F', green: '#2A7A52', cream: '#1B1E33', card: '#FFFFFF' }

// --ink / --ov are "r,g,b" triplets for rgba(var(--ink), a) — text tints and surface overlays.
// --au-accent is the brand's bronze (the sand of the site), used sparingly: section labels, the active mark, the logo tile.
export const ADMIN_THEME_CSS = `
:root, html[data-admin-theme="dark"] {
  color-scheme: dark;
  --wa-link: #53BDEB;
  --ink: 236,232,222; --ov: 255,250,240; --shade: 0,0,0; --brand-rgb: 140,150,217; --au-brand: #4B57AE; --au-brand-deep: #3D4795;
  --au-accent: #C9A66B; --au-accent-rgb: 201,166,107;
  --au-bg: #0C0D14; --au-page: #0A0B11; --au-sidebar: linear-gradient(180deg,#0F1018 0%,#0B0C12 100%); --au-topbar: rgba(12,13,20,.88);
  --au-card: rgba(255,250,240,.03); --au-card-grad: linear-gradient(180deg,rgba(255,250,240,.035),rgba(255,250,240,.015)); --au-card-shadow: none;
  --au-s1: rgba(255,250,240,.03); --au-s1-line: rgba(236,232,222,.09);
  --au-s2: #14151F; --au-s2-line: rgba(236,232,222,.12);
  --au-s3: rgba(255,250,240,.04); --au-s3-line: rgba(236,232,222,.12);
  --au-line: rgba(236,232,222,.09); --au-line2: rgba(236,232,222,.16); --au-divider: rgba(236,232,222,.06);
  --au-text: #ECE8DE; --au-text2: rgba(236,232,222,.74); --au-text3: rgba(236,232,222,.58); --au-text-dis: rgba(236,232,222,.34);
  --au-brand-soft: rgba(var(--brand-rgb),.15); --au-brand-text: #B9C0F0; --au-amber-text: #E3B566; --au-red-text: #EE9A92; --au-green-text: #74C69A;
  --au-pop: #14151F; --au-tooltip: #191A25; --au-overlay: rgba(4,4,8,.62);
  --au-shadow2: 0 24px 70px rgba(0,0,0,.6); --au-shadow3: 0 12px 32px rgba(0,0,0,.45);
  --au-skel: rgba(255,250,240,.06); --au-skel-hi: rgba(255,250,240,.1);
  --au-seg-active: rgba(var(--brand-rgb),.2);
  --au-sticky: rgba(12,13,20,.94); --au-input: rgba(0,0,0,.25); --au-card-solid: #12131C; --au-pane: #0F1019;
  --mk-bg: #0E0F16; --mk-card: #171822; --mk-card-hov: #1E1F2B; --mk-surf: #13141D; --mk-surf-hov: #1C1D29; --mk-border: #2A2A33; --mk-border-l: #1F2029; --mk-text: #ECE8DE; --mk-sub: #A39E92; --mk-dim: #5E5A52; --mk-popup: #12131B;
}
html[data-admin-theme="light"] {
  color-scheme: light;
  --wa-link: #027EB5;
  --ink: 27,30,51; --ov: 46,40,32; --shade: 30,26,20; --brand-rgb: 47,58,143; --au-brand: #2F3A8F; --au-brand-deep: #252E73;
  --au-accent: #80613A; --au-accent-rgb: 128,97,58;
  --au-bg: #F6F4EF; --au-page: #F6F4EF; --au-sidebar: #FBFAF7; --au-topbar: rgba(251,250,247,.9);
  --au-card: #FFFFFF; --au-card-grad: #FFFFFF; --au-card-shadow: 0 1px 2px rgba(40,32,20,.05), 0 2px 10px rgba(40,32,20,.04);
  --au-s1: #FFFFFF; --au-s1-line: rgba(46,40,32,.1);
  --au-s2: #FFFFFF; --au-s2-line: rgba(46,40,32,.14);
  --au-s3: #F9F7F2; --au-s3-line: rgba(46,40,32,.14);
  --au-line: rgba(46,40,32,.1); --au-line2: rgba(46,40,32,.17); --au-divider: rgba(46,40,32,.07);
  --au-text: #1B1E33; --au-text2: rgba(27,30,51,.74); --au-text3: rgba(27,30,51,.58); --au-text-dis: rgba(27,30,51,.36);
  --au-brand-soft: rgba(47,58,143,.09); --au-brand-text: #2A3383; --au-amber-text: #8A5A12; --au-red-text: #9E3A33; --au-green-text: #2A7A52;
  --au-pop: #FFFFFF; --au-tooltip: #FFFFFF; --au-overlay: rgba(27,24,20,.34);
  --au-shadow2: 0 24px 60px rgba(40,32,20,.16); --au-shadow3: 0 12px 32px rgba(40,32,20,.12);
  --au-skel: rgba(46,40,32,.06); --au-skel-hi: rgba(46,40,32,.11);
  --au-seg-active: #FFFFFF;
  --au-sticky: rgba(246,244,239,.94); --au-input: #FFFFFF; --au-card-solid: #FFFFFF; --au-pane: #EFECE5;
  --mk-bg: #F6F4EF; --mk-card: #FFFFFF; --mk-card-hov: #FAF8F4; --mk-surf: #EFECE5; --mk-surf-hov: #E8E4DB; --mk-border: #E0DBD0; --mk-border-l: #EAE6DD; --mk-text: #1B1E33; --mk-sub: #6A665E; --mk-dim: #A39E92; --mk-popup: #FFFFFF;
}
/* Every browser: full-screen height (100vh first — browsers without dvh, Safari < 15.4 / Firefox < 101, keep it) */
.admin-vh { height: 100vh; height: 100dvh; }
/* Apple-like text rendering (macOS Safari / Chrome / Firefox) */
.admin-shell { -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; text-rendering: optimizeLegibility; -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
/* Safari draws its own search-field chrome and rounded inputs; keep ours */
.admin-shell input[type="search"] { -webkit-appearance: none; appearance: none; }
.admin-shell input[type="search"]::-webkit-search-decoration, .admin-shell input[type="search"]::-webkit-search-cancel-button { -webkit-appearance: none; }
/* Keyboard focus is always visible, never for a mouse click */
.admin-shell button:focus-visible, .admin-shell a:focus-visible, .admin-shell [role="button"]:focus-visible, .admin-shell [role="tab"]:focus-visible { outline: 2px solid var(--au-brand); outline-offset: 2px; }
html[data-admin-theme] .admin-shell { transition: background-color .25s ease, color .25s ease; }
/* Board cards: focus ring for keyboard users only */
.lb-card:focus:not(:focus-visible) { outline: none; }
.lb-card:focus-visible { outline: 2px solid var(--au-brand); outline-offset: 2px; }
@keyframes au-in { from { opacity: 0; transform: translateY(6px) } to { opacity: 1; transform: none } }
.admin-cmdk-btn:hover { border-color: rgba(var(--brand-rgb),.45) !important; color: var(--au-text2) !important; }
@media (max-width: 1250px) { .admin-cmdk-btn { min-width: 0 !important; } .admin-cmdk-btn span, .admin-cmdk-btn kbd { display: none; } }
@media (prefers-reduced-motion: reduce) { html[data-admin-theme] .admin-shell { transition: none; } }
/* iPhone / iPad zoom the page in when a field with text under 16px gets the focus — every tap on a field zoomed, shifted
   the visible area and made the window jump. On touch screens every admin field is 16px (no zoom, ever). */
@media (pointer: coarse) {
  html[data-admin-theme] input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="file"]),
  html[data-admin-theme] textarea, html[data-admin-theme] select, html[data-admin-theme] [contenteditable="true"] { font-size: 16px !important; }
}
/* CRM 2.0 — shared page pieces: a section card, the settings layout with a sticky index */
.crm-sec { background: var(--au-card-solid, var(--au-s2)); border: 1px solid var(--au-s2-line); border-radius: 16px; padding: 22px; scroll-margin-top: 12px; box-shadow: var(--au-card-shadow); }
.crm-anchor { scroll-margin-top: 12px; }
.crm-settings { display: grid; grid-template-columns: 230px minmax(0, 1fr); gap: 24px; align-items: start; }
.crm-set-nav { position: sticky; top: 0; z-index: 2; display: flex; flex-direction: column; gap: 2px; padding: 12px; border: 1px solid var(--au-s2-line); border-radius: 16px; background: var(--au-card-solid, var(--au-s2)); box-shadow: var(--au-card-shadow); }
.crm-set-nav-h { font-size: 12px; font-weight: 700; color: var(--au-text3); padding: 4px 10px 8px; letter-spacing: .02em; }
.crm-set-nav a { padding: 9px 10px; border-radius: 9px; color: var(--au-text2); text-decoration: none; font-size: 13px; font-weight: 600; }
.crm-set-nav a:hover { background: rgba(var(--brand-rgb), .08); color: var(--au-text); }
.crm-set-nav a:focus-visible { outline: 2px solid var(--au-brand); outline-offset: 1px; }
@media (max-width: 1000px) { .crm-settings { grid-template-columns: 1fr; } .crm-set-nav { position: static; flex-direction: row; flex-wrap: wrap; } .crm-set-nav-h { width: 100%; } }
/* phones: the index is one sideways row of chips, the save bar one slim row — the first setting is on the first screen */
@media (max-width: 640px) {
  .crm-set-nav { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; padding: 6px; gap: 4px; border-radius: 12px; }
  .crm-set-nav::-webkit-scrollbar { display: none; }
  .crm-set-nav-h { display: none; }
  .crm-set-nav a { flex: none; white-space: nowrap; padding: 8px 12px; background: rgba(var(--ov), .04); border-radius: 999px; }
  .crm-save-bar { padding: 8px 12px !important; gap: 8px !important; flex-wrap: nowrap !important; }
  .crm-save-bar > div { flex: 1 1 auto !important; } .crm-save-sub { display: none; }
  .crm-save-bar button { padding: 7px 12px !important; white-space: nowrap; }
}
/* a range slider has a visible track and thumb in both themes (the site's global input rules left only the thumb) */
html[data-admin-theme] input[type="range"] { -webkit-appearance: none; appearance: none; height: 22px; background: transparent; }
html[data-admin-theme] input[type="range"]::-webkit-slider-runnable-track { height: 6px; border-radius: 999px; background: rgba(var(--ov), .14); }
html[data-admin-theme] input[type="range"]::-moz-range-track { height: 6px; border-radius: 999px; background: rgba(var(--ov), .14); }
html[data-admin-theme] input[type="range"]::-webkit-slider-thumb { -webkit-appearance: none; width: 20px; height: 20px; margin-top: -7px; border-radius: 50%; background: var(--au-brand); border: 3px solid var(--au-card-solid, #fff); box-shadow: 0 1px 4px rgba(0,0,0,.25); }
html[data-admin-theme] input[type="range"]::-moz-range-thumb { width: 16px; height: 16px; border-radius: 50%; background: var(--au-brand); border: 3px solid var(--au-card-solid, #fff); box-shadow: 0 1px 4px rgba(0,0,0,.25); }
html[data-admin-theme] input[type="range"]:focus-visible { outline: 2px solid var(--au-brand); outline-offset: 4px; border-radius: 6px; }
`
