// How the admin FEELS in the hand — one layer for every screen, injected last by AdminPanel.
// (2026-12-17 — the office: "a system at the level of Monday / HubSpot, as close to a mobile app as possible".)
//
// Everything here is wrapped in :where(), so its specificity is 0: any class or inline style of a screen that sets the
// same property wins, and nothing that a screen positions with a transform (translateX(-50%), a drag) ever jumps.
//
//   · motion tokens — strong ease-out for things that enter, an iOS drawer curve for sheets, and --tr-fast / --tr-ui:
//     the properties a control really changes (colour, border, shadow, opacity, transform, a knob's position), so no
//     control animates its padding / height / layout any more (they used `transition: all`).
//   · press feedback — every button, tab and role=button scales a hair on press (0.97; list rows and cards 0.985), so
//     the interface answers the finger at once. Off with prefers-reduced-motion.
//   · native touch — no text selection or callout on a long press of a button, no grey tap flash, scroll areas keep
//     their scroll to themselves (no page bounce / pull-to-refresh behind a list), numbers in tables don't jitter.
export const ADMIN_FEEL_CSS = `
/* the screen's own title + explanation repeat the phone's top bar — a phone starts on the work (2026-12-17) */
@media (max-width: 640px) { :where(html[data-admin-theme]) .adm-intro { display: none !important } }

:where(html[data-admin-theme]) {
  --ease-out: cubic-bezier(.23, 1, .32, 1);
  --ease-in-out: cubic-bezier(.77, 0, .175, 1);
  --ease-drawer: cubic-bezier(.32, .72, 0, 1);
  --tr-fast: background-color .15s ease, border-color .15s ease, color .15s ease, box-shadow .15s ease, opacity .15s ease,
    transform .16s var(--ease-out), width .2s var(--ease-out), inset-inline-start .2s var(--ease-out);
  --tr-ui: background-color .2s ease, border-color .2s ease, color .2s ease, box-shadow .2s ease, opacity .2s ease,
    transform .2s var(--ease-out), width .25s var(--ease-out), inset-inline-start .2s var(--ease-out);
}

/* Press feedback */
:where(html[data-admin-theme]) :where(button, [role="button"], [role="tab"], [role="menuitem"], [role="option"], summary) {
  transition: transform .16s var(--ease-out);
}
:where(html[data-admin-theme]) :where(button, [role="button"], [role="tab"], [role="menuitem"], [role="option"], summary):where(:not(:disabled):not([aria-disabled="true"])):active {
  transform: scale(var(--press, .97));
}
:where(html[data-admin-theme]) :where(.wa-row, .lc-row, .si-row, .lb-card, .pg-card, .ma-card, .fv-row, .wai-row, .au-row, [role="option"], [role="menuitem"]) {
  --press: .985;
}

/* Native touch */
:where(html[data-admin-theme]) :where(button, [role="button"], [role="tab"], [role="menuitem"], .abn-item, .asb-item, .wa-row, .lc-row, .si-row) {
  -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent;
}
:where(html[data-admin-theme]) :where(.admin-scroll, .admin-main-pane, [role="dialog"], [role="listbox"], [role="menu"]) {
  overscroll-behavior: contain;
}
@media (display-mode: standalone) { :where(html[data-admin-theme]) body { overscroll-behavior-y: none; } }
:where(html[data-admin-theme]) :where(table, .au-kpis, [class*="kpi"], [class*="-num"], [class*="-count"]) {
  font-variant-numeric: tabular-nums;
}

@media (prefers-reduced-motion: reduce) {
  :where(html[data-admin-theme]) :where(button, [role="button"], [role="tab"], [role="menuitem"], [role="option"], summary):active { transform: none; }
}
`

// iOS Safari applies :active on a touch only when a touchstart listener exists — one passive listener for the page.
let touchHooked = false
export function hookTouchActive() {
  if (touchHooked || typeof document === 'undefined') return
  touchHooked = true
  document.addEventListener('touchstart', () => {}, { passive: true })
}
