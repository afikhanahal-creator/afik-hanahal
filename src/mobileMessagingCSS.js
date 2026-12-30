// One phone design for the three messaging screens — the inbox (SocialInboxTab), the chats (GreenAPIChat + ChatComposer)
// and the Lead Center (MetaLeadsTab + LeadConversation, also the inbox's WhatsApp view and the lead card's chat).
// Injected once by AdminPanel after the components' own styles exist in the DOM order, so every rule here is scoped with
// :root (one more class of specificity) and !important only where the component sets the value inline.
//
// The scale (2026-11-04):
//   touch targets   icon buttons 40 px (36 px inside a composer bar), primary buttons 40 px, chips 32 px
//   icons           20 px in bars, 18 px in chips, stroke ≈ 2
//   radii           bubbles 12 px (tail corner 4 px), cards / composer 22 px, chips and pills 999 px
//   type            names 16 px / 600, body 15 px, secondary 12.5 px, meta 11 px; inputs 16 px (iOS zooms below 16)
//   spacing         4 · 8 · 12 · 16
//   header          one row of who (back · face · name + phone), then one sideways-scrolling row of tools
//   composer        one row: "+" (files, gallery, booking link, emoji), the text, "תבניות", a round send (src/ChatPlus.jsx)
export const MOBILE_MSG_CSS = `
/* ── Touch screens: press-and-hold opens a bubble's menu (ChatMsgMenu), so the ▾ corner button never covers the text ── */
@media (hover: none) {
  :root .wa-bubble .wa-bub-btn, :root .lcv-b .wa-bub-btn, :root .si-bub .wa-bub-btn { display: none !important; }
  :root .wa-del-btn { display: none !important; }   /* it shows on hover only: on a phone it was an invisible delete button at the end of the row */
  :root .wa-bubble, :root .lcv-b, :root .si-bub { -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }
  :root .wa-bubble a, :root .lcv-b a, :root .si-bub a { -webkit-touch-callout: default; }
}

@media (max-width: 760px) {
  /* ── Chats tab: the header — who on the first row, the tools on a second, sideways-scrolling row ── */
  :root .wa-root .wa-chathead { height: auto !important; min-height: 56px; flex-wrap: wrap !important; overflow: visible !important; padding: 6px 8px 0 !important; gap: 4px 10px !important; align-content: flex-start; }
  :root .wa-root .wa-cname { min-width: 0 !important; flex: 1 1 0 !important; }
  :root .wa-root .wa-cname > div:first-child { font-size: 16px !important; line-height: 1.3; }
  :root .wa-root .wa-cname > div:last-child { font-size: 12.5px !important; }
  :root .wa-root .wa-head-tools { order: 9; flex: 0 0 calc(100% + 16px); margin: 2px -8px 0; display: flex; align-items: center; gap: 8px; overflow-x: auto; overscroll-behavior-x: contain; -webkit-overflow-scrolling: touch; scrollbar-width: none; padding: 6px 12px 8px; border-top: 1px solid rgba(var(--ov), .07); }
  :root .wa-root .wa-head-tools::-webkit-scrollbar { display: none; }
  :root .wa-root .wa-head-tools > *, :root .wa-root .wa-head-tools > span > * { flex: none; }
  :root .wa-root .wa-head-tools button { min-height: 32px; }
  :root .wa-root .wa-head-tools .lp-chip { max-width: none; }
  /* bubbles: wide like the WhatsApp app, one radius, comfortable text */
  :root .wa-root .wa-msgs { padding: 10px 12px !important; }
  :root .wa-root .wa-bubble { max-width: 84% !important; min-width: 72px !important; font-size: 15px !important; line-height: 1.45 !important; border-radius: 12px !important; }
}
/* desktop: the tools are one row next to the name — when the pane is narrow it scrolls sideways instead of squeezing the name */
@media (min-width: 761px) {
  :root .wa-head-tools { display: flex; align-items: center; gap: 6px; flex: 0 1 auto; min-width: 0; overflow-x: auto; overflow-y: hidden; scrollbar-width: none; padding: 4px 2px; }
  :root .wa-head-tools::-webkit-scrollbar { display: none; }
  :root .wa-head-tools > * { flex: none; }
}
/* ── iPhone / Android, keyboard open (html.kb-open, useKeyboardViewport): only the name row stays above the conversation — the
   tools strips (project, stage, AI, follow-up…) step aside while typing, like WhatsApp, so a 375 px phone keeps room for the
   messages (about 330 px are left above the keyboard) ── */
@media (max-width: 760px) {
  :root.kb-open .wa-root .wa-head-tools, :root.kb-open .si-tools, :root.kb-open .lc-mbar-tools { display: none !important; }
  :root.kb-open .wa-root .wa-chathead { padding-bottom: 6px !important; }
  :root.kb-open .ctp-chipsrow, :root.kb-open .si-chips { display: none !important; }
  :root.kb-open .ccm { padding-bottom: 6px; }
  :root.kb-open .ccm textarea, :root.kb-open .cpl .lcv-in { max-height: 116px !important; }
}

/* ── A phone with an open conversation: the system's top bar and bottom bar step aside (like WhatsApp), the back arrow brings the list and
   them back. The header and the message box keep clear of the notch and of the home indicator ── */
@media (max-width: 640px) {
  :root .admin-shell:has(.wa-has-contact, .si-has-conv, .lc-has-lead) :is(.admin-mobile-topbar, .admin-bottom-nav) { display: none !important; }
  :root .admin-shell:has(.wa-has-contact, .si-has-conv, .lc-has-lead) .admin-content.admin-content-full { padding-bottom: 0 !important; padding-top: env(safe-area-inset-top, 0px) !important; }
}

@media (max-width: 640px) {
  /* ── The message box: one row (src/ChatPlus.jsx) — chats and the shared conversation ── */
  :root .ccm { padding: 6px 6px calc(6px + env(safe-area-inset-bottom, 0px)); }
  :root .ccm-card, :root .lcv-card { border-radius: 22px; }
  :root .ccm-card:focus-within, :root .lcv-card:focus-within { box-shadow: none; }
  :root .ccm textarea, :root .cpl .lcv-in { font-size: 16px; line-height: 22px; padding: 11px 16px; min-height: 44px !important; max-height: 34dvh !important; }
  :root .cpl-card:has(.ico) textarea { padding-inline-end: 4px; }
  :root .ccm-strip { padding: 6px 8px 6px 12px; }
  :root .ccm-emoji { grid-template-columns: repeat(auto-fill, minmax(44px, 1fr)); }
  :root .ccm-emoji button { height: 44px; font-size: 24px; }

  /* ── The shared conversation (LeadConversation): Lead Center, the inbox's WhatsApp, the lead card ── */
  :root .lcv-b { max-width: 84% !important; font-size: 15px; line-height: 20px; border-radius: 12px; }
  :root .lcv-b.tail.out { border-top-right-radius: 4px; } :root .lcv-b.tail.in { border-top-left-radius: 4px; }
  :root .lcv-tpl { padding: 6px 12px 6px 8px; }

  /* ── The template's own editor (TemplateQuickEdit): the whole screen, above the keyboard while it is open ── */
  :root.kb-open .tqe[role=dialog][aria-modal=true] { top: var(--vv-top, 0px) !important; left: 0 !important; right: 0 !important; height: var(--app-h, 100dvh) !important; max-height: none !important; }
  :root .tqe [data-sticky-foot] button { min-height: 42px !important; }
  :root .tqe .tqe-main { flex: 1 1 auto; font-size: 15px !important; background: #00805F !important; }
  :root .tqe textarea { min-height: 150px; }
  :root.kb-open .tqe [data-sticky-foot] { padding-block: 6px !important; flex-wrap: nowrap !important; }
  :root.kb-open .tqe [data-sticky-foot] > :nth-child(n+3) { display: none !important; }

  /* small close / done buttons get a finger-sized target */
  :root .admin-shell .admin-notice > button:last-child { min-width: 36px !important; min-height: 36px !important; }
  :root .wa-root .wa-done-btn { width: 34px; height: 34px; font-size: 15px; }
  /* ── The chat list: the top bar already names the screen, so the list starts with the search; the line's state shows only when it is not connected ── */
  :root .wa-root .wa-listhead.is-ok { display: none !important; }
  :root .wa-root .wa-listsearch { padding: 10px 12px !important; border-bottom: none !important; }
  :root .wa-root .wa-listsearch > div { min-height: 44px; border-radius: 22px !important; padding: 0 16px !important; }
  :root .wa-root .wa-listsearch input { height: 44px; }
  :root .wa-root .wa-cname button { min-height: 28px !important; }
  :root .wa-root .wa-newchat-m { display: inline-flex !important; }
  :root .wa-root .wa-listtabs { padding: 0 12px 10px !important; scrollbar-width: none; }
  :root .wa-root .wa-listtabs button { min-height: 36px !important; padding: 0 14px !important; font-size: 14px !important; }
  :root .wa-root .wa-row { padding: 12px !important; }
  /* the form's answers: one short line until opened */
  :root .lfc[data-open="false"] .lfc-sub { display: none !important; }
  /* ── Lead Center list header: the KPIs a little smaller, the search box iOS-sized ── */
  :root .lc .lc-head-in { gap: 8px 10px; }
  :root .lc .lc-kpi { padding: 6px 10px; } :root .lc .lc-kpi b { font-size: 16px; }
  :root .lc .lc-tab { min-height: 34px; font-size: 13px; }

  /* ── Inbox (SocialInboxTab) ── */
  :root .si .si-conv { padding-left: 0 !important; padding-right: 0 !important; }   /* the public site's section { padding: 16px !important } */
  :root .si-conv-head { min-height: 56px; padding: 6px 8px !important; gap: 8px !important; }
  :root .si-who-name { font-size: 16px; }
  :root .si-who small { font-size: 12.5px; }
  :root .si-conv-head .si-icon { width: 40px; height: 40px; border: none; border-radius: 50%; }
  :root .si-tools { padding: 6px 12px 8px !important; }
  :root .si-bub { max-width: 84%; font-size: 15px; border-radius: 12px; }
  :root .si-msgs { padding: 12px 10px; }
  :root .si-composer { padding: 6px 8px 8px; gap: 6px; align-items: flex-end; }
  :root .si-composer textarea { font-size: 16px; line-height: 22px; min-height: 44px; max-height: 132px; border-radius: 22px; padding: 10px 14px; resize: none; }
  :root .si-composer .si-tplbtn, :root .si-composer .si-iconb { width: 40px; height: 44px; padding: 0; border: none; border-radius: 50%; justify-content: center; }
  :root .si-composer .si-send { width: 44px; height: 44px; padding: 0; border-radius: 50%; justify-content: center; font-size: 0; gap: 0; }
  :root .si-composer .si-send svg { width: 19px; height: 19px; }
  :root .si-search input, :root .lc .lc-input, :root .wa-root input[type=text], :root .wa-root input[type=search], :root .wa-root input:not([type]) { font-size: 16px; }
  :root .si-filters { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; margin-inline: -14px; padding-inline: 14px; }
  :root .si-filters::-webkit-scrollbar, :root .si-pages::-webkit-scrollbar { display: none; }
  :root .si-filters button { flex: none; height: 32px; }
  :root .si-pages { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; margin-inline: -14px; padding-inline: 14px; }
  :root .si-pages button { height: 30px; }
  :root .si-row { padding: 10px 8px; }
  :root .si-top > .si-muted:not(.si-small) { display: none; }   /* the screen's long description — the filters say it */
}
`
