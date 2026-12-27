// The shared CSS of the admin, the login and the property wizard when they open (the public site has its own: lib/app-style.js).
// Lazy: a visitor never downloads it.
const makeGlobal = (C, isDark) => `
  :root {
    --c-purple:${C.purple}; --c-bg:${C.bg}; --c-card:${C.card};
    --c-cream:${C.cream};   --c-green:${C.green};
  }
  *, *::before, *::after { box-sizing:border-box; margin:0; padding:0; }
  /* the booking pill: a solid purple gradient with a soft glow and a light sweep every few seconds (transform only) */
  .book-pill { position:relative; overflow:hidden; isolation:isolate; display:inline-flex; align-items:center; gap:11px; padding:8px 22px 8px 8px; border-radius:999px; background:linear-gradient(135deg, #6672D6 0%, #4A58C2 55%, #3A47A8 100%); border:1px solid ${isDark ? 'rgba(195,202,244,.45)' : 'rgba(255,255,255,.35)'}; color:#FFFFFF !important; font-size:16px; font-weight:800; line-height:1.35; text-decoration:none; box-shadow:0 10px 28px ${isDark ? 'rgba(102,114,214,.42)' : 'rgba(63,78,176,.32)'}, inset 0 1px 0 rgba(255,255,255,.22); transition:transform .2s ease, box-shadow .2s ease; }
  [dir=ltr] .book-pill { padding:8px 8px 8px 22px; }
  .book-pill::after { content:''; position:absolute; z-index:-1; top:0; bottom:0; left:0; width:38%; background:linear-gradient(100deg, transparent, rgba(255,255,255,.32), transparent); transform:translateX(-120%) skewX(-18deg); animation:bpShine 5s ease-in-out 1.2s infinite; pointer-events:none; }
  @keyframes bpShine { 0% { transform:translateX(-120%) skewX(-18deg); } 28%, 100% { transform:translateX(330%) skewX(-18deg); } }
  .book-pill .bp-ic { width:34px; height:34px; border-radius:50%; display:inline-flex; align-items:center; justify-content:center; background:#FFFFFF; color:#3F4EB0; flex-shrink:0; box-shadow:0 2px 6px rgba(20,24,70,.25); }
  .book-pill .bp-go { opacity:.9; transition:transform .2s ease; }
  .book-pill:hover { transform:translateY(-2px); box-shadow:0 14px 34px ${isDark ? 'rgba(102,114,214,.55)' : 'rgba(63,78,176,.42)'}, inset 0 1px 0 rgba(255,255,255,.22); }
  .book-pill:hover .bp-go { transform:translateX(${'-3px'}); }
  [dir=ltr] .book-pill:hover .bp-go { transform:translateX(3px); }
  .book-pill.sm { font-size:14.5px; padding-block:6px; }
  .book-pill.sm .bp-ic { width:30px; height:30px; }
  @media (prefers-reduced-motion: reduce) { .book-pill::after { animation:none; display:none; } }
  .book-band { max-width:1040px; margin:56px auto 0; padding:28px 32px; border-radius:20px; border:1px solid ${isDark ? 'rgba(132,144,216,.28)' : 'rgba(63,78,176,.22)'}; background:${isDark ? 'linear-gradient(135deg, rgba(132,144,216,.12), rgba(132,144,216,.04))' : 'linear-gradient(135deg, rgba(63,78,176,.07), rgba(63,78,176,.02))'}; display:flex; align-items:center; justify-content:space-between; gap:24px; flex-wrap:wrap; }
  .land-hub { padding:clamp(56px,8vw,96px) clamp(16px,4vw,48px); }
  .land-hub-in { max-width:1120px; margin:0 auto; }
  .land-hub-head { text-align:center; margin-bottom:36px; }
  .land-hub-badge { display:inline-block; font-size:12px; font-weight:700; letter-spacing:.12em; color:${C.purple}; border:1px solid ${C.purple}55; border-radius:999px; padding:6px 14px; margin-bottom:14px; }
  .land-hub h2 { margin:0 0 12px; font-size:clamp(26px,3.6vw,40px); font-weight:800; color:${C.cream}; line-height:1.2; }
  .land-hub-head p { margin:0 auto; max-width:680px; font-size:16px; line-height:1.75; color:${C.cream}B3; }
  .land-hub-cols { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:20px; }
  .land-hub-col { border:1px solid ${isDark ? 'rgba(132,144,216,.22)' : 'rgba(63,78,176,.18)'}; border-radius:18px; padding:22px 22px 14px; background:${isDark ? 'rgba(132,144,216,.05)' : 'rgba(63,78,176,.03)'}; }
  .land-hub-col h3 { margin:0 0 10px; font-size:17px; font-weight:800; color:${C.cream}; }
  .land-hub-col ul { list-style:none; margin:0; padding:0; }
  .land-hub-col li + li { border-top:1px solid ${isDark ? 'rgba(232,228,216,.08)' : 'rgba(30,28,24,.08)'}; }
  .land-hub-col a { display:flex; align-items:center; justify-content:space-between; gap:10px; padding:11px 0; color:${C.cream}D9; text-decoration:none; font-size:15px; transition:color .2s; }
  .land-hub-col a:hover, .land-hub-col a:focus-visible { color:${C.purple}; }
  .land-hub-col a span[aria-hidden] { opacity:.5; }
  @media (max-width:860px) { .land-hub-cols { grid-template-columns:minmax(0,1fr); } }
  .book-band h3 { margin:0 0 6px; font-size:clamp(19px,2.2vw,24px); font-weight:800; color:${C.cream}; }
  .book-band p { margin:0; font-size:15px; line-height:1.7; color:${C.cream}B3; max-width:560px; }
  .book-solid { display:inline-flex; align-items:center; gap:9px; padding:14px 26px; border-radius:999px; background:${C.purple}; color:${C.bg} !important; font-size:16px; font-weight:800; text-decoration:none; white-space:nowrap; transition:transform .2s ease, filter .2s ease; }
  .book-solid:hover { transform:translateY(-1px); filter:brightness(1.07); }
  .book-pill > span:nth-child(2) { text-wrap:balance; }
  @media (max-width:640px) { .book-band { padding:22px 20px; margin-top:40px; } .book-solid { width:100%; justify-content:center; } .book-pill:not(.sm) { width:100%; max-width:440px; font-size:15.5px; text-align:start; } .book-pill:not(.sm) > span:nth-child(2) { flex:1; } .book-pill:not(.sm) .bp-q, .book-pill:not(.sm) .bp-a { display:block; } .book-pill:not(.sm) .bp-q { font-size:12.5px; font-weight:600; opacity:.85; } }
  .sr-only { position:absolute !important; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip:rect(0,0,0,0); white-space:nowrap; border:0; }
  /* Keyboard focus is always visible (IS 5568 · WCAG 2.4.7) — every control, whatever its own styles */
  :where(a, button, select, input, textarea, summary, iframe, [tabindex]):focus-visible { outline:3px solid ${isDark ? '#A9B3EE' : '#2F3C9E'} !important; outline-offset:2px !important; }
  main:focus, #main-content:focus { outline:none; }
  iframe:focus { outline:3px solid ${isDark ? '#A9B3EE' : '#2F3C9E'} !important; outline-offset:2px; }
  /* "עצירת תנועה" (WCAG 2.2.2): every animation on the page holds still */
  html.motion-paused *, html.motion-paused *::before, html.motion-paused *::after { animation-play-state:paused !important; }
  .motion-btn { display:inline-flex; align-items:center; justify-content:center; gap:6px; min-width:32px; height:32px; padding:0 10px; border-radius:999px; border:1px solid ${C.purple}55; background:${C.bg}CC; color:${C.cream}; font:inherit; font-size:12px; font-weight:700; cursor:pointer; vertical-align:middle; }
  .motion-btn:hover { border-color:${C.purple}; }
  html { scroll-behavior:smooth; font-size:16px; -webkit-text-size-adjust:100%; }
  body { background:${C.bg}; color:${C.cream}; font-family:'Rubik','Heebo','Segoe UI',sans-serif; direction:rtl; text-align:right; overflow-x:hidden; font-size:15px; line-height:1.6; -webkit-overflow-scrolling:touch; overscroll-behavior:auto; }
  * { scroll-behavior:smooth; }
  @media (prefers-reduced-motion: no-preference) {
    html { scroll-behavior:smooth; }
  }
  /* ── Global scrollbars ── */
  ::-webkit-scrollbar { width:6px; height:6px; }
  ::-webkit-scrollbar-track { background:transparent; }
  ::-webkit-scrollbar-thumb { background:${C.purple}44; border-radius:4px; }
  ::-webkit-scrollbar-thumb:hover { background:${C.purple}88; }
  ::-webkit-scrollbar-corner { background:transparent; }

  /* ── Admin panel always-dark surfaces ── */
  .admin-board-dark { background:#0D1117 !important; color:#E2E8F8 !important; }
  .admin-board-dark ::-webkit-scrollbar-thumb { background:rgba(100,120,200,.35) !important; }
  .admin-board-dark ::-webkit-scrollbar-thumb:hover { background:rgba(100,120,200,.6) !important; }

  /* ── Kanban board horizontal scroll ── */
  .kanban-board-scroll {
    overflow-x: auto !important;
    overflow-y: hidden !important;
    scrollbar-width: thin;
    scrollbar-color: rgba(100,120,200,.3) transparent;
    -webkit-overflow-scrolling: touch;
  }
  .kanban-board-scroll::-webkit-scrollbar { height: 7px; }
  .kanban-board-scroll::-webkit-scrollbar-thumb { background: rgba(100,120,200,.3); border-radius: 4px; }
  .kanban-board-scroll::-webkit-scrollbar-track { background: transparent; }

  /* ── Kanban column vertical scroll ── */
  .kanban-col-scroll {
    overflow-y: auto !important;
    scrollbar-width: thin;
    scrollbar-color: rgba(100,120,200,.2) transparent;
    -webkit-overflow-scrolling: touch;
  }
  .kanban-col-scroll::-webkit-scrollbar { width: 4px; }
  .kanban-col-scroll::-webkit-scrollbar-thumb { background: rgba(100,120,200,.25); border-radius: 3px; }

  /* ── Table horizontal scroll ── */
  .leads-table-scroll {
    overflow-x: auto !important;
    overflow-y: auto !important;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: thin;
    scrollbar-color: rgba(100,120,200,.25) transparent;
  }

  /* ── Core animations ── */
  @keyframes fadeUp      { from{opacity:0;transform:translateY(32px)} to{opacity:1;transform:translateY(0)} }
  @keyframes float       { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-12px)} }
  @keyframes pulse       { 0%,100%{opacity:.6} 50%{opacity:1} }

  @keyframes blob1       { 0%,100%{transform:translate(0,0) scale(1)} 33%{transform:translate(30px,-30px) scale(1.05)} 66%{transform:translate(-20px,20px) scale(.95)} }
  @keyframes blob2       { 0%,100%{transform:translate(0,0) scale(1)} 33%{transform:translate(-40px,20px) scale(1.08)} 66%{transform:translate(20px,-15px) scale(.92)} }
  @keyframes blob3       { 0%,100%{transform:translate(0,0) scale(1)} 50%{transform:translate(15px,-25px) scale(1.03)} }
  @keyframes scrollBounce{ 0%,100%{transform:translateX(-50%) translateY(0)} 50%{transform:translateX(-50%) translateY(-8px)} }
  @keyframes glowPulse   { 0%,100%{box-shadow:${isDark ? `0 0 20px ${C.purple}33` : `0 2px 8px ${C.purple}22`}} 50%{box-shadow:${isDark ? `0 0 44px ${C.purple}77` : `0 4px 16px ${C.purple}44`}} }
  @keyframes counterGlow { 0%,100%{text-shadow:${isDark ? `0 0 24px ${C.green}77,0 0 48px ${C.green}33` : 'none'}} 50%{text-shadow:${isDark ? `0 0 36px ${C.green}CC,0 0 72px ${C.green}66` : 'none'}} }
  @keyframes ambientPulse{ 0%,100%{opacity:1} 50%{opacity:.75} }
  @keyframes shimmer { 0%{background-position:200% 0} 100%{background-position:-200% 0} }
  .prop-carousel::-webkit-scrollbar { display:none }
  .prop-carousel { scrollbar-width:none; -ms-overflow-style:none }
  .svc-carousel::-webkit-scrollbar { display:none }
  .svc-carousel { scrollbar-width:none; -ms-overflow-style:none }
  .svc-marquee:hover > div { animation-play-state:paused !important }
  @media (prefers-reduced-motion: reduce) { .svc-marquee > div { animation:none !important } }

  /* ── UI/UX Pro Max: Kinetic Typography ── */
  @keyframes letterReveal {
    0%   { opacity:0; transform:translateY(20px) rotateZ(3deg); }
    70%  { transform:translateY(-2px) rotateZ(-0.5deg); }
    100% { opacity:1; transform:translateY(0) rotateZ(0deg); }
  }

  /* ── UI/UX Pro Max: Gradient flow ── */
  @keyframes gradientFlow {
    0%,100% { background-position:0% 50%; }
    50%     { background-position:100% 50%; }
  }

  /* ── UI/UX Pro Max: Card entrance with spring ── */
  @keyframes cardIn {
    0%   { opacity:0; transform:translateY(44px) scale(.93); }
    65%  { transform:translateY(-7px) scale(1.025); }
    100% { opacity:1; transform:translateY(0) scale(1); }
  }
  @keyframes cardFloat {
    0%,100% { transform:translateY(0px); }
    50%     { transform:translateY(-10px); }
  }

  /* ── Marquee ── */
  @keyframes marquee {
    from { transform:translateX(0); }
    to   { transform:translateX(-50%); }
  }

  /* ── Icon rotation ── */
  @keyframes iconSpin {
    0%,100% { transform:scale(1) rotate(0deg); }
    50%     { transform:scale(1.12) rotate(8deg); }
  }

  /* ── Hero ── */
  .hero-title {
    font-size:clamp(36px,6vw,76px); font-weight:800; line-height:1.1; margin-bottom:24px;
    color:${C.cream};
    animation:fadeUp .9s cubic-bezier(0.16,1,0.3,1) .3s forwards; opacity:0;
    letter-spacing:-.02em;
  }
  .fade-up-1 { animation:fadeUp .9s cubic-bezier(0.16,1,0.3,1) .1s forwards; opacity:0; }
  .fade-up-2 { animation:fadeUp .9s cubic-bezier(0.16,1,0.3,1) .5s forwards; opacity:0; }
  .fade-up-3 { animation:fadeUp .9s cubic-bezier(0.16,1,0.3,1) .6s forwards; opacity:0; }
  .fade-up-4 { animation:fadeUp .9s cubic-bezier(0.16,1,0.3,1) .7s forwards; opacity:0; }

  /* ── Cards — flat editorial surfaces ── */
  .glass-card {
    background:${C.card};
    border:1px solid ${C.purple}22;
    border-radius:12px;
    position:relative; overflow:hidden;
    box-shadow:${isDark ? '0 4px 24px rgba(0,0,0,.18)' : '0 2px 12px rgba(0,0,0,.06), 0 1px 3px rgba(0,0,0,.04)'};
    transition:border-color .3s cubic-bezier(0.16,1,0.3,1), box-shadow .3s cubic-bezier(0.16,1,0.3,1), transform .3s cubic-bezier(0.16,1,0.3,1);
    will-change:transform;
  }
  .glass-card:hover {
    border-color:${C.purple}55;
    transform:translateY(-4px);
    box-shadow:${isDark ? '0 20px 40px rgba(0,0,0,.22)' : '0 8px 28px rgba(0,0,0,.10), 0 2px 8px rgba(0,0,0,.06)'};
  }

  /* ── Service cards ── */
  .svc-card {
    background:${C.card};
    border:1px solid ${C.purple}22;
    border-radius:12px;
    position:relative; overflow:hidden;
    box-shadow:${isDark ? '0 4px 24px rgba(0,0,0,.18)' : '0 2px 12px rgba(0,0,0,.06), 0 1px 3px rgba(0,0,0,.04)'};
    transition:border-color .3s cubic-bezier(0.16,1,0.3,1), box-shadow .3s cubic-bezier(0.16,1,0.3,1), transform .3s cubic-bezier(0.16,1,0.3,1);
  }
  .svc-card:hover {
    border-color:${C.purple}55;
    transform:translateY(-4px);
    box-shadow:${isDark ? '0 20px 40px rgba(0,0,0,.22)' : '0 8px 28px rgba(0,0,0,.10), 0 2px 8px rgba(0,0,0,.06)'};
  }

  /* ── Nav buttons ── */
  .nav-btn { padding:8px 14px; border-radius:0; border:none; background:transparent; color:${C.cream}99; font-size:13px; font-weight:500; letter-spacing:.04em; cursor:pointer; font-family:inherit; transition:color .2s; position:relative; }
  .nav-btn::after { content:''; position:absolute; bottom:2px; left:14px; right:14px; height:1.5px; background:${C.purple}; border-radius:1px; transform:scaleX(0); transform-origin:center; transition:transform .28s cubic-bezier(.16,1,.3,1); }
  .nav-btn:hover::after, .nav-btn.active::after { transform:scaleX(1); }
  .nav-btn:hover { color:${C.cream}; }
  .nav-btn.active { color:${C.purple}; }

  /* ── Filter buttons ── */
  .filter-btn { padding:9px 20px; border-radius:0; font-size:13px; letter-spacing:.04em; cursor:pointer; font-family:inherit; transition:all .15s; border:1px solid ${C.purple}33; background:transparent; color:${C.cream}88; }
  .filter-btn:hover { border-color:${C.purple}66; color:${C.cream}; }
  .filter-btn.active-type   { border-color:${C.purple}; background:${C.purple}20; color:${C.purple}; }
  .filter-btn.active-region { border-color:${C.purple}; background:${C.purple}20; color:${C.purple}; }

  /* ── Action buttons ── */
  .primary-btn {
    padding:16px 38px;
    background:${C.cream}; color:${C.bg};
    border:none; border-radius:0; font-size:13px; font-weight:600;
    letter-spacing:.08em; text-transform:uppercase;
    cursor:pointer; font-family:inherit;
    transition:transform .3s cubic-bezier(0.16,1,0.3,1), box-shadow .3s cubic-bezier(0.16,1,0.3,1), background .15s;
  }
  .primary-btn:hover {
    transform:translateY(-2px);
    background:${C.purple}; color:#fff;
    box-shadow:0 20px 40px rgba(132,144,216,.2);
  }
  .outline-btn {
    padding:15px 36px; background:transparent;
    border:1px solid ${C.purple}55;
    border-radius:0; color:${C.cream}; font-size:12px; font-weight:600;
    letter-spacing:.08em; text-transform:uppercase;
    cursor:pointer; font-family:inherit;
    transition:border-color .15s, transform .3s cubic-bezier(0.16,1,0.3,1), background .15s;
  }
  .outline-btn:hover { border-color:${C.purple}; background:${C.purple}18; transform:translateY(-2px); }

  /* ── Counter ── */
  .tc-wrap { display:inline-flex; align-items:baseline; gap:2px; }
  .tc-num  { font-family:monospace; font-weight:700; color:${C.green}; line-height:1; text-shadow:${isDark ? `0 0 24px ${C.green}88, 0 0 48px ${C.green}44` : 'none'};  }
  .tc-sfx  { color:${C.green}; font-weight:700; text-shadow:${isDark ? `0 0 16px ${C.green}77` : 'none'}; }

  /* ── Section reveals ── */
  .story-reveal { opacity:0; transform:translateY(28px); transition:opacity .6s,transform .6s; }
  .story-reveal.visible { opacity:1; transform:translateY(0); }

  /* ── City cards ── */
  .city-card-wrap { perspective: 1000px; }
  .city-card-accent { transition: width 0.35s ease; }

  /* ── WhatsApp float ── */
  .wa-float {
    position:fixed; bottom:22px; right:22px; width:56px; height:56px;
    background:#25D366; border-radius:50%; display:flex; align-items:center; justify-content:center;
    box-shadow:0 4px 20px rgba(37,211,102,.65), 0 0 0 0 rgba(37,211,102,.4); z-index:9992;
    transition:transform .25s cubic-bezier(.2,.8,.4,1), box-shadow .25s, opacity .25s;
    text-decoration:none; opacity:1;
  }
  /* The pulse is a ring that scales + fades (GPU only). Animating box-shadow repainted the page ~60×/s. */
  .wa-float::after { content:''; position:absolute; inset:0; border-radius:50%; border:2px solid rgba(37,211,102,.6);
    animation: wa-ring 2.8s ease-out infinite; will-change:transform,opacity; pointer-events:none; }
  @keyframes wa-ring { 0% { transform:scale(1); opacity:.75 } 70%,100% { transform:scale(1.55); opacity:0 } }
  .wa-float:hover::after { animation:none; opacity:0; }
  @keyframes wa-pulse {
    0%,100% { box-shadow:0 4px 20px rgba(37,211,102,.65), 0 0 0 0 rgba(37,211,102,.4); }
    50%      { box-shadow:0 6px 28px rgba(37,211,102,.85), 0 0 0 10px rgba(37,211,102,.0); }
  }
  .wa-float:hover { transform:scale(1.12) translateY(-3px); box-shadow:0 10px 40px rgba(37,211,102,.9), 0 0 28px rgba(37,211,102,.5); animation:none; }

  /* ── Back to top ── */
  .back-to-top {
    position:fixed; bottom:148px; right:22px; width:40px; height:40px;
    border-radius:50%; background:rgba(132,144,216,.32); border:1px solid rgba(132,144,216,.28);
    color:rgba(255,255,255,.85); font-size:17px; line-height:1; cursor:pointer; z-index:9991;
    display:flex; align-items:center; justify-content:center;
    box-shadow:0 2px 12px rgba(132,144,216,.2); -webkit-backdrop-filter:blur(8px); backdrop-filter:blur(8px);
    transition:opacity .25s, transform .25s, background .2s; opacity:0; pointer-events:none;
  }
  .back-to-top.visible { opacity:1; pointer-events:auto; }
  .back-to-top:hover { background:rgba(132,144,216,.72); transform:translateY(-3px); }
  @media(max-width:600px) { .back-to-top { bottom:136px; right:14px; width:40px; height:40px; font-size:17px; } }
  @supports(padding:max(0px)) { .back-to-top { right:max(14px,env(safe-area-inset-right)) !important; bottom:max(148px,calc(140px + env(safe-area-inset-bottom))) !important; } }

  /* ── Hamburger — animated SVG toggle ── */
  .hamburger-btn {
    display:flex; align-items:center; justify-content:center;
    width:92px; height:92px;
    cursor:pointer; background:transparent;
    border:none; border-radius:0;
    color:${C.cream}CC; transition:color .2s, opacity .2s;
    flex-shrink:0; padding:0;
  }
  .hamburger-btn:hover { color:${C.cream}; opacity:.85; }
  .hamburger-btn.open  { color:${C.purple}; }
  .mobile-logo-nav{display:none}
  @media(max-width:600px){.desktop-logo-nav{display:none!important;}.mobile-logo-nav{display:flex;align-items:center;margin-inline-end:auto;margin-inline-start:2px}
    /* room for the logo: slightly smaller icons, tighter gaps (Facebook / Instagram stay, as the mobile design wants) */
    .site-nav > div { gap:4px !important; }
    .site-nav .nav-icon-btn { width:40px !important; height:40px !important; min-width:40px !important; min-height:40px !important; }
    .site-nav div .social-btn.facebook, .site-nav div .social-btn.instagram { width:32px !important; height:32px !important; min-width:32px !important; min-height:32px !important; }
    .mobile-logo-nav img { height:36px !important; }}
  @media(max-width:380px){ nav div .social-btn.facebook, nav div .social-btn.instagram { display:none !important; } }

  /* ── Nav icon buttons (GABAY style) ── */
  .nav-icon-btn {
    width:47px; height:47px; border-radius:50%;
    display:inline-flex; align-items:center; justify-content:center;
    border:1.5px solid ${C.purple}${isDark ? '28' : '44'}; color:${isDark ? C.cream + '99' : C.cream};
    text-decoration:none; background:transparent;
    cursor:pointer; transition:all .22s; flex-shrink:0;
  }
  .nav-icon-btn:hover { border-color:${C.purple}; background:${C.purple}18; color:${C.cream}; transform:translateY(-1px); }
  .nav-lang-btn {
    display:inline-flex; align-items:center; gap:6px;
    padding:7px 14px; border-radius:22px;
    border:1.5px solid ${C.purple}${isDark ? '28' : '44'}; background:transparent;
    color:${isDark ? C.cream + '99' : C.cream}; cursor:pointer; font-family:inherit;
    font-size:12px; font-weight:800; letter-spacing:.07em; transition:all .22s;
  }
  .nav-lang-btn:hover { border-color:${C.purple}; background:${C.purple}18; color:${C.cream}; transform:translateY(-1px); }

  /* ── Nav side panel ── */
  @keyframes panelSlideIn { from { transform:translateX(100%); opacity:0; } to { transform:translateX(0); opacity:1; } }
  @keyframes overlayFadeIn { from { opacity:0 } to { opacity:1 } }
  .nav-overlay {
    position:fixed; inset:0; background:rgba(0,0,0,.55);
    -webkit-backdrop-filter:blur(4px); backdrop-filter:blur(4px); z-index:150;
    animation:overlayFadeIn .2s ease forwards;
  }
  .nav-panel {
    position:fixed; top:0; right:0; bottom:0; width:min(320px,85vw);
    background:${isDark ? 'rgba(11,11,26,0.92)' : C.card};
    backdrop-filter:${isDark ? 'blur(6px)' : 'none'}; -webkit-backdrop-filter:${isDark ? 'blur(6px)' : 'none'};
    border-left:1px solid ${C.purple}${isDark ? '33' : '22'};
    box-shadow:${isDark ? '-12px 0 64px rgba(0,0,0,.6)' : '-4px 0 32px rgba(0,0,0,.12), -1px 0 4px rgba(0,0,0,.06)'};
    z-index:160; display:flex; flex-direction:column;
    animation:panelSlideIn .3s cubic-bezier(.22,.68,0,1.2) forwards;
    padding:0 0 32px; overflow:hidden;
  }
  .nav-panel-header {
    display:flex; align-items:center; justify-content:space-between;
    padding:18px 20px; border-bottom:1px solid ${C.purple}22;
    background:${isDark ? 'transparent' : C.bg};
  }
  .nav-panel-close {
    background:${isDark ? 'rgba(255,255,255,.07)' : C.purple + '10'}; border:1px solid ${C.purple}33;
    border-radius:8px; width:36px; height:36px; cursor:pointer;
    display:flex; align-items:center; justify-content:center;
    color:${C.cream}; font-size:18px; transition:background .2s;
  }
  .nav-panel-close:hover { background:${isDark ? 'rgba(255,255,255,.14)' : C.purple + '1E'}; }
  .nav-panel-links { flex:1; overflow-y:auto; padding:12px 16px; display:flex; flex-direction:column; gap:4px; }
  .nav-panel-item {
    display:flex; align-items:center; justify-content:flex-start; gap:10px;
    width:100%; padding:14px 16px;
    background:transparent; border:none; border-radius:12px;
    color:${isDark ? C.cream + 'CC' : C.cream + 'DD'}; font-size:16px; font-weight:500; font-family:inherit;
    cursor:pointer; transition:background .2s, color .2s;
    letter-spacing:.3px;
  }
  .nav-panel-item:hover { background:${C.purple}${isDark ? '14' : '0E'}; color:${C.cream}; }
  .nav-panel-item.active { background:${C.purple}${isDark ? '20' : '12'}; color:${C.purple}; }
  .nav-panel-links:hover .nav-panel-item.active { background:transparent; color:${C.cream}CC; }
  .nav-panel-links:hover .nav-panel-item:hover  { background:${C.purple}14; color:${C.cream}; }
  .nav-item-bar {
    display:inline-block; height:8px; width:0; border-radius:5px;
    background:linear-gradient(90deg, ${C.purple}CC 0%, ${C.purple} 50%, ${C.purple}99 100%);
    border:1px solid ${C.purple}88;
    box-shadow:0 2px 8px ${C.purple}99, 0 0 16px ${C.purple}44;
    transition:width .2s cubic-bezier(.4,0,.2,1), opacity .18s;
    opacity:0; flex-shrink:0;
  }
  .nav-panel-item.active .nav-item-bar { width:24px; opacity:1; }
  .nav-panel-item:hover .nav-item-bar  { width:24px; opacity:1; }
  .nav-panel-links:hover .nav-panel-item.active .nav-item-bar { width:0; opacity:0; }
  .nav-panel-links:hover .nav-panel-item:hover .nav-item-bar  { width:24px; opacity:1; }
  .nav-panel-phone {
    margin:16px 16px 0; padding:14px 16px; border-radius:0;
    background:${C.cream}; color:${C.bg};
    text-decoration:none; font-size:12px; font-weight:600;
    letter-spacing:.08em; text-transform:uppercase;
    text-align:center; display:block; transition:background .15s;
  }
  .nav-panel-phone:hover { background:${C.purple}; color:#fff; }

  /* ── Responsive ── */
  @media(max-width:768px) {
    .about-grid  { grid-template-columns:1fr !important; }
    .footer-grid { grid-template-columns:1fr !important; }
    .story-grid  { grid-template-columns:1fr !important; }
    .story-grid p { text-align:center !important; }
    .story-grid blockquote { text-align:center !important; border-right:none !important; padding-right:0 !important; }
    .story-btns { justify-content:center !important; }
    .svc-bento   { grid-template-columns:1fr !important; }
    .svc-bento > * { grid-column:span 1 !important; }
    .nav-phone       { display:none !important; }
    .nav-social-hide { display:none !important; }
    /* Contact cards on the "פנה אלינו עכשיו" panel (phones): compact, equal-height rows,
       icon at the start, label + value stacked and start-aligned — one tidy column */
    .contact-panel { padding:22px 16px 18px !important; }
    .contact-panel h3 { font-size:18px !important; margin-bottom:14px !important; }
    .contact-panel-list { gap:8px !important; }
    .contact-card-row { justify-content:flex-start !important; gap:12px !important; padding:10px 12px !important; border-radius:12px !important; min-height:62px; }
    .contact-card-icon { width:38px !important; height:38px !important; box-shadow:none !important; }
    .contact-card-icon svg { width:15px !important; height:15px !important; }
    .contact-card-text { flex:1 1 auto !important; text-align:right !important; min-width:0; }
    .contact-card-text > div { text-align:right !important; }
    .contact-card-text > div:first-child { font-size:10px !important; margin-bottom:1px !important; letter-spacing:.06em !important; }
    .contact-card-text > div:last-child { font-size:16px !important; line-height:1.25 !important; }
    .contact-card-row.is-info { background:transparent !important; border-color:transparent !important; min-height:0; padding:6px 12px 0 !important; }
    .contact-card-row.is-info .contact-card-icon { width:30px !important; height:30px !important; }
    .contact-card-row.is-info .contact-card-text > div:last-child { font-size:13px !important; font-weight:600 !important; }
    .contact-card-cta { padding:13px 0 !important; font-size:15px !important; margin-top:6px !important; border-radius:12px !important; }
    .testi-card-wrap { flex-direction:column !important; min-height:0 !important; }
    .testi-txt-col   { order:1 !important; padding:12px 14px 8px !important; gap:5px !important; justify-content:flex-start !important; }
    .testi-img-col   { order:2 !important; width:100% !important; height:clamp(180px,30vh,300px) !important; background:#06040f !important; border-top:1px solid rgba(132,144,216,.15) !important; }
    .testi-img-col img { object-fit:contain !important; object-position:center center !important; }
    .testi-dots { display:none !important; }
    .placeholder-grid { grid-template-columns:1fr !important; }
    .prop-form-grid   { grid-template-columns:1fr !important; }
    .prop-chk-grid    { grid-template-columns:repeat(2,1fr) !important; }
    .prop-img-grid    { grid-template-columns:repeat(auto-fill,minmax(90px,1fr)) !important; }
  }
  @media(max-width:720px) {
    .placeholder-grid { grid-template-columns:repeat(2,minmax(0,1fr)) !important; }
  }

  /* ── Social neon buttons ── */
  .social-btn {
    width:47px; height:47px; border-radius:50%;
    display:inline-flex; align-items:center; justify-content:center;
    background:rgba(255,255,255,.04);
    border:1.5px solid rgba(255,255,255,.13);
    cursor:pointer; transition:all .25s cubic-bezier(.2,.8,.4,1);
    text-decoration:none; color:inherit; flex-shrink:0;
  }
  .social-btn:hover { transform:scale(1.12) translateY(-2px); }
  .social-btn.email     { color:#FF3CAC; }
  .social-btn.email:hover     { border-color:#FF3CAC; box-shadow:0 0 18px #FF3CAC88, 0 0 40px #FF3CAC44; background:rgba(255,60,172,.1); }
  .social-btn.facebook  { color:#1877F2; }
  .social-btn.facebook:hover  { border-color:#1877F2; box-shadow:0 0 18px #1877F288, 0 0 40px #1877F244; background:rgba(24,119,242,.1); }
  .social-btn.instagram { color:#E1306C; }
  .social-btn.instagram:hover { border-color:#E1306C; box-shadow:0 0 18px #E1306C88, 0 0 40px #E1306C44; background:rgba(225,48,108,.1); }

  /* ── Property detail modal ── */
  /* ── CEO Section ── */
  .ceo-grid { display:grid; grid-template-columns:320px 1fr; gap:56px; align-items:start; }
  @media(max-width:860px) { .ceo-grid { grid-template-columns:1fr; gap:32px; } }
  .ceo-photo-col { position:sticky; top:88px; }
  @media(max-width:860px) { .ceo-photo-col { position:static; max-width:300px; margin:0 auto; width:100%; } }

  @keyframes gallery-fade { from { opacity:0 } to { opacity:1 } }
  @keyframes field-border-glow {
    0%,100% { box-shadow: 0 0 0 2px rgba(132,144,216,.22), 0 0 8px rgba(132,144,216,.08) }
    50%      { box-shadow: 0 0 0 3px rgba(130,246,127,.28), 0 0 16px rgba(130,246,127,.12) }
  }
  .contact-input:focus {
    border-color: rgba(132,144,216,.75) !important;
    outline: none !important;
    animation: field-border-glow 2.4s ease infinite !important;
  }
  .prop-gallery-main { position:relative; width:100%; height:clamp(300px,58vw,580px); background:#000; overflow:hidden; }
  .prop-gallery-thumb-strip { display:flex; gap:7px; padding:10px 16px; background:#07070F; overflow-x:auto; border-bottom:1px solid rgba(132,144,216,.07); scrollbar-width:thin; scrollbar-color:rgba(132,144,216,.25) transparent; }
  .prop-thumb-btn { position:relative; flex-shrink:0; width:90px !important; height:62px !important; min-width:90px !important; min-height:62px !important; padding:0 !important; border-radius:8px; overflow:hidden; cursor:pointer; background:#111128; transition:border-color .2s, opacity .2s, transform .15s; }
  .prop-thumb-btn:hover { opacity:1 !important; transform:scale(1.05); }
  .prop-thumb-btn img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; display:block; }
  .prop-thumb-btn .thumb-fallback { position:absolute; inset:0; width:100%; height:100%; display:flex; align-items:center; justify-content:center; flex-direction:column; gap:4px; background:#111128; color:rgba(132,144,216,.5); font-size:20px; }
  /* ── Testimonials: slide-in on change + word reveal (CSS; transform/opacity only) ── */
  .testi-in { animation-name:testiIn; animation-timing-function:cubic-bezier(.4,0,.2,1); animation-fill-mode:both; }
  @keyframes testiIn { from { opacity:0; transform:translateX(var(--testi-x, 40px)) } to { opacity:1; transform:none } }
  .testi-word { animation:testiWord .18s ease both; }
  @keyframes testiWord { from { opacity:0; transform:translateY(4px) } to { opacity:1; transform:none } }
  @media (prefers-reduced-motion: reduce) { .testi-in, .testi-word { animation:none; } }
  /* ── Section badge (see SectionBadge) ── */
  .sb { position:relative; display:inline-flex; align-items:center; justify-content:center; border-radius:9999px; padding:1px;
        background:rgba(6,6,16,.72); margin-bottom:18px; cursor:default; user-select:none; contain:paint; }  /* paint containment clips the glow (and keeps layout-shift accounting at 0) */
  .sb-glow { position:absolute; left:50%; top:50%; width:112%; aspect-ratio:1; z-index:0; pointer-events:none;
             background:conic-gradient(from 0deg, transparent 0 60%, rgba(255,255,255,.62) 75%, transparent 90% 100%);
             transform:translate(-50%,-50%); animation:sbSpin var(--sb-t, 7.2s) linear infinite; will-change:transform; }
  .sb-hi { position:absolute; inset:0; z-index:0; border-radius:9999px; background:radial-gradient(75% 181% at 50% 50%, var(--sb-c) 0%, transparent 100%);
           opacity:0; transition:opacity .2s; }
  .sb:hover .sb-hi { opacity:.8; }
  .sb-fill { position:absolute; inset:1.5px; z-index:1; border-radius:9999px; background:rgba(6,6,16,.9); }
  ${isDark ? '' : '.sb { background:rgba(255,255,255,.7) } .sb-fill { background:rgba(253,252,248,.96) }'}
  /* Hebrew is never letter-spaced wide (it breaks word shapes); a touch larger to stay readable */
  html[lang="he"] .sb-text { letter-spacing:1.2px; font-size:12px; }
  .sb-text { position:relative; z-index:2; border-radius:9999px; padding:6px 18px; font-size:11px; font-weight:700; letter-spacing:4px;
             text-transform:uppercase; color:var(--sb-c); line-height:1.2; white-space:nowrap; }
  @keyframes sbSpin { from { transform:translate(-50%,-50%) rotate(0deg) } to { transform:translate(-50%,-50%) rotate(360deg) } }
  @media (prefers-reduced-motion: reduce) { .sb-glow { animation:none; } }
  .prop-card { content-visibility:auto; contain-intrinsic-size:auto 300px auto 460px; background:var(--c-card); border:1px solid rgba(132,144,216,.1); border-radius:16px; overflow:hidden; display:flex; flex-direction:column; cursor:pointer; transition:transform .3s cubic-bezier(.16,1,.3,1), box-shadow .3s, border-color .25s; }
  @media (hover: hover) { .prop-card:hover { transform:translateY(-6px); box-shadow:0 28px 64px rgba(0,0,0,.32), 0 0 0 1px rgba(132,144,216,.22); border-color:rgba(132,144,216,.3); } }
  .prop-card-img { position:relative; padding-bottom:67%; background:linear-gradient(135deg,rgba(132,144,216,.1),rgba(9,9,15,.5)); flex-shrink:0; overflow:hidden; }
  .prop-card-body { padding:16px 18px 18px; display:flex; flex-direction:column; flex:1; }
  .prop-card-price { font-size:21px; font-weight:900; line-height:1.1; }
  .prop-card-cta { padding:8px 13px; border-radius:8px; font-size:12px; font-weight:700; display:flex; align-items:center; gap:5px; white-space:nowrap; transition:all .2s; border:1px solid; cursor:pointer; font-family:inherit; }
  .mortgage-inline-grid { display:grid; grid-template-columns:1fr 1fr; direction:rtl; }
  @media(max-width:640px) {
    .mortgage-inline-grid { grid-template-columns:1fr !important; }
    .mortgage-result-col  { border-left:none !important; border-bottom:1px solid rgba(255,255,255,.08) !important; padding:16px 16px 14px !important; }
    .mortgage-controls-col { padding:16px 16px 18px !important; gap:14px !important; }
    .mortgage-monthly-num  { font-size:30px !important; }
    .mortgage-cta-btn      { padding:11px !important; font-size:13px !important; margin-top:12px !important; }
  }
  @media(max-width:480px) {
    .mortgage-monthly-num  { font-size:26px !important; }
    .mortgage-cta-btn      { padding:10px !important; font-size:12px !important; }
  }
  .prop-detail-body { display:grid; grid-template-columns:1fr 320px; align-items:start; direction:rtl; }
  @media(max-width:900px) { .prop-detail-body { grid-template-columns:1fr; } }
  .prop-detail-sidebar { border-right:1px solid rgba(132,144,216,.08); position:sticky; top:52px; max-height:calc(100dvh - 52px); overflow-y:auto; }
  @media(max-width:900px) { .prop-detail-sidebar { order:-1; border-right:none; border-bottom:1px solid rgba(132,144,216,.08); position:static; padding-top:20px !important; padding-bottom:20px !important; } }
  .prop-extra-table { border:1px solid rgba(255,255,255,.1); border-radius:12px; overflow:hidden; direction:rtl; }
  .prop-extra-row { display:flex; justify-content:space-between; align-items:center; padding:15px 22px; font-size:14px; border-bottom:1px solid rgba(255,255,255,.06); direction:rtl; }
  .prop-extra-row:last-child { border-bottom:none; }
  .prop-extra-row:nth-child(odd)  { background:rgba(255,255,255,.04); }
  .prop-extra-row:nth-child(even) { background:rgba(255,255,255,.02); }
  .prop-amenity-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(140px,1fr)); gap:8px; direction:rtl; }
  .prop-amenity-item { display:flex; align-items:center; gap:10px; padding:12px 16px; border-radius:9px; font-size:14px; font-weight:600; }
  .prop-amenity-on  { background:rgba(255,255,255,.07); border:1px solid rgba(255,255,255,.18); color:#E8E4D8; }
  .prop-amenity-off { display:none; }

  /* ── Mobile-first enhancements (≤600px) ── */
  @media(max-width:600px) {
    /* Prevent horizontal overflow */
    body { overflow-x:hidden; }

    /* Buttons: stack full-width & reduce padding */
    .primary-btn { padding:14px 20px; font-size:14px; width:100%; text-align:center; }
    .outline-btn  { padding:12px 18px; font-size:14px; width:100%; text-align:center; }

    /* Hero: tighten spacing */
    .hero-title { font-size:clamp(28px,9vw,44px) !important; letter-spacing:-.01em; margin-bottom:16px; }

    /* Property cards — full width */
    .placeholder-grid { grid-template-columns:1fr !important; }

    /* Fix: 2-col placeholder at 720px was overriding 1-col at 768px on narrow phones */
    .placeholder-grid { grid-template-columns:1fr !important; }

    /* Testimonial improvements on mobile */
    .testi-txt-col { padding:12px 14px 8px !important; gap:5px !important; }
    .testi-img-col { height:clamp(180px,30vh,300px) !important; width:100% !important; aspect-ratio:unset !important; }

    /* Story feature cards — stack */
    .story-grid { gap:24px !important; }

    /* About section grid gap */
    .about-grid { gap:32px !important; }

    /* Footer columns */
    .footer-grid { gap:28px !important; }

    /* Section padding reduction */
    section { padding-left:16px !important; padding-right:16px !important; }

    /* PropertyModal header title truncation */
    .prop-modal-title { max-width:44% !important; font-size:11px !important; }

    /* Amenity grid: 2 cols on phone */
    .prop-amenity-grid { grid-template-columns:repeat(2,1fr) !important; }

    /* property detail table rows */
    .prop-extra-row { padding:12px 14px !important; font-size:13px !important; }

    /* Filter buttons bar: allow scroll */
    .filter-btn { padding:8px 14px; font-size:12px; }

    /* Gallery thumb strip scroll */
    .prop-gallery-thumb-strip { gap:4px; padding:8px 10px; }

    /* Hero CTA group: stack vertically */
    .hero-cta-group { flex-direction:column; align-items:stretch; gap:12px; }
    .hero-calc-btn { justify-content:center; width:100%; font-size:12px !important; padding:12px 16px !important; }

    /* WhatsApp float — stay accessible above mobile navigation */
    .wa-float { bottom:16px; right:16px; width:52px; height:52px; }

    /* Nav panel full width on very small screens */
    .nav-panel { width:min(300px,92vw); }
  }

  /* ── Tablet tweaks (601-900px) ── */
  @media(min-width:601px) and (max-width:900px) {
    .primary-btn { padding:14px 28px; }
    .outline-btn  { padding:13px 24px; }
  }

  /* ── Desktop font accessibility (+10% on small text) ── */
  @media(min-width:601px) {
    /* Nav links */
    .nav-btn { font-size:14px; }
    /* Filter / category tabs */
    .filter-btn { font-size:14px; }
    /* Primary / outline CTA */
    .primary-btn { font-size:14px; }
    .outline-btn  { font-size:13px; }
    /* Nav panel items */
    .nav-panel-item { font-size:17px; }
    /* Service card description text */
    .svc-card p { font-size:15.5px !important; line-height:1.95; }
    /* Glass card / about section p */
    .glass-card p { font-size:16px !important; }
    /* FAQ question text */
    .faq-q-text { font-size:16px !important; }
    /* Property card title */
    .prop-card-title { font-size:19px !important; }
    /* Footer text */
    footer p, footer div, footer button { font-size:15px; }
    /* Story paragraphs */
    .story-grid p { font-size:16px !important; line-height:2; }
  }

  /* ═══════════════════════════════════════════════════
  /* ═══════════════════════════════════════════════════════════════
     MOBILE UX PRO — שיפור מקיף לחוויית מובייל
  ════════════════════════════════════════════════════════════════ */
  html { scroll-behavior: smooth; }
  html, body { overflow-x: hidden; max-width: 100vw; -webkit-tap-highlight-color: transparent; touch-action: manipulation; -webkit-overflow-scrolling: touch; }
  * { max-width: 100%; box-sizing: border-box; }
  input, select, textarea { font-size: 16px !important; -webkit-appearance: none; border-radius: 8px; }
  button, a, [role="button"] { min-height: 44px; min-width: 44px; }
  @media(max-width:768px) {
    /* the top bar only (.site-nav): a bare "nav" here also caught the side menu, which is a <nav> too, and cut it to a 62px strip */
    .site-nav { padding: 0 14px !important; height: 62px !important; }
    .hamburger-btn { width: 48px !important; height: 62px !important; }
    .site-nav .social-btn.email { display: none !important; }
    .site-nav .social-btn.facebook, .site-nav .social-btn.instagram { display: inline-flex !important; width: 36px !important; height: 36px !important; min-width: 36px !important; min-height: 36px !important; font-size: 14px !important; }
    .site-nav > div > div[style*="width:1"] { display: none !important; }
    .nav-lang-text { display: none !important; }
    .nav-lang-btn { padding: 5px 8px !important; font-size: 10px !important; gap: 4px !important; }
    #home { padding: 72px 18px 52px !important; min-height: 100svh !important; }
    .hero-title { font-size: clamp(28px, 8.5vw, 44px) !important; line-height: 1.15 !important; margin-bottom: 14px !important; }
    .hero-cta-group { flex-direction: column !important; align-items: stretch !important; gap: 10px !important; width: 100% !important; }
    .primary-btn { width: 100% !important; text-align: center !important; padding: 16px 20px !important; font-size: 14px !important; border-radius: 10px !important; }
    .outline-btn { width: 100% !important; text-align: center !important; padding: 14px 18px !important; border-radius: 10px !important; }
    .hero-calc-btn { width: 100% !important; justify-content: center !important; padding: 14px 18px !important; border-radius: 10px !important; }
    div[style*="minmax(160px"] { grid-template-columns: repeat(2, 1fr) !important; }
    div[style*="minmax(160px"] > div { padding: 22px 12px !important; }
    .about-grid { grid-template-columns: 1fr !important; gap: 24px !important; }
    .about-grid .glass-card { padding: 22px 18px !important; }
    .story-grid { grid-template-columns: 1fr !important; gap: 32px !important; }
    .ceo-grid { grid-template-columns: 1fr !important; gap: 24px !important; }
    .ceo-photo-col { position: static !important; max-width: 240px !important; margin: 0 auto !important; }
    #properties { padding: 36px 14px !important; }
    #properties [style*="auto-fill"][style*="320px"] { grid-template-columns: 1fr !important; }
    .placeholder-grid { grid-template-columns: 1fr !important; }
    #properties button[style*="padding:14px 28px"] { padding: 11px 14px !important; font-size: 12px !important; }
    .footer-grid { grid-template-columns: 1fr !important; gap: 0 !important; }
    .testi-txt-col p[style*="fontSize:17"] { font-size: 12px !important; line-height: 1.45 !important; }
    .testi-txt-col div[style*="fontSize:20"] { font-size: 14px !important; font-weight: 700 !important; }
    .testi-txt-col div[style*="fontSize:13"] { font-size: 11px !important; margin-top: 1px !important; }
    .testi-txt-col div[style*="fontSize:12"] { font-size: 10px !important; }
    .testi-txt-col span[style*="fontSize:22"] { font-size: 13px !important; }
    .testi-txt-col div[style*="gap:4"] { gap: 2px !important; }
    .testi-txt-col div[style*="gap:22"] { gap: 5px !important; }
    .testi-txt-col div[style*="gap:16"] { gap: 5px !important; }
    .testi-txt-col div[style*="gap:12"] { gap: 6px !important; margin-top: 0 !important; }
    #testimonials { padding: 24px 14px !important; }
    #testimonials [style*="marginBottom:48"] { margin-bottom: 16px !important; }
    #testimonials h2 { font-size: 20px !important; margin-bottom: 4px !important; }
    #testimonials p[style*="maxWidth:480"] { display: none !important; }
    .footer-col { padding: 20px 0 !important; border-bottom: 1px solid rgba(132,144,216,.12) !important; }
    .footer-col:last-child { border-bottom: none !important; padding-bottom: 8px !important; }
    footer [style*="maxWidth:1100"] { padding: 28px 18px 16px !important; }
    footer a[href^="tel"] { font-size: 22px !important; }
    footer button[style*="fit-content"] { width: 100% !important; }
    footer h3[style*="fontSize:30"] { font-size: 20px !important; margin-bottom: 14px !important; }
    .footer-nav-links { display: grid !important; grid-template-columns: repeat(2,1fr) !important; gap: 10px 8px !important; }
    .footer-nav-links button { font-size: 14px !important; padding: 6px 0 !important; }
    .footer-hours { display: flex !important; gap: 16px !important; flex-wrap: wrap !important; }
    .footer-social { margin-bottom: 14px !important; }
    .footer-bottom { flex-wrap: wrap !important; gap: 10px 0 !important; padding-top: 16px !important; }
    .footer-bottom-links { order: 0 !important; flex: 1 1 100% !important; justify-content: center !important; }
    .footer-bottom-copyright { order: 1 !important; flex: 1 1 100% !important; text-align: center !important; white-space: normal !important; overflow: visible !important; padding: 0 !important; }
    .footer-bottom-actions { order: 2 !important; flex: 1 1 100% !important; justify-content: center !important; }
    .footer-col { text-align: center !important; }
    .footer-logo-wrap { display: flex !important; justify-content: center !important; }
    .footer-col .footer-social { justify-content: center !important; }
    .footer-col .footer-hours { justify-content: center !important; }
    footer a[href^="tel"] { justify-content: center !important; }
    footer a[href^="https://wa.me"] { justify-content: center !important; }
    footer a[href^="mailto"] { justify-content: center !important; }
    footer button[style*="fit-content"] { width: 100% !important; justify-content: center !important; }
    footer .footer-nav-links button { text-align: center !important; }
    .story-btns a[href^="tel"] { justify-content: center !important; width: 100% !important; }
    #process a[href^="tel"] { justify-content: center !important; }
    .prop-detail-body { grid-template-columns: 1fr !important; }
    .prop-detail-sidebar { position: static !important; max-height: none !important; border-right: none !important; border-bottom: 1px solid rgba(132,144,216,.1) !important; }
    .prop-gallery-main { height: clamp(210px, 52vw, 320px) !important; }
    .prop-amenity-grid { grid-template-columns: repeat(2, 1fr) !important; }
    .svc-bento { grid-template-columns: 1fr !important; }
    .svc-bento > * { grid-column: span 1 !important; }
    .testi-card-wrap { flex-direction: column !important; min-height: 0 !important; }
    .testi-txt-col { order: 1 !important; padding: 12px 14px 8px !important; gap: 5px !important; justify-content: flex-start !important; }
    .testi-img-col { order: 2 !important; width: 100% !important; height: clamp(180px,30vh,300px) !important; background: #06040f !important; border-top: 1px solid rgba(132,144,216,.15) !important; }
    .testi-img-col img { object-fit: contain !important; object-position: center center !important; }
    .testi-txt-col > div[style*="fontSize:72"] { font-size: 26px !important; line-height: 1 !important; margin-bottom: 0 !important; }
    .testi-dots { display: none !important; }
    .nav-panel { width: min(300px, 90vw) !important; }
    .nav-panel-item { padding: 13px 14px !important; font-size: 15px !important; }
    section { padding-left: 16px !important; padding-right: 16px !important; }
    #process .glass-card[style*="padding:36px 40px"] { padding: 20px 18px !important; gap: 16px !important; flex-direction: column !important; }
    #story .story-reveal .glass-card[style*="padding:36px 40px"] { padding: 20px 16px !important; }
  }
  @media(max-width:480px) {
    .hero-title { font-size: clamp(26px, 8vw, 36px) !important; }
    .glass-card[style*="padding:36px 40px"] { padding: 18px 16px !important; }
    .glass-card [style*="auto-fit"][style*="minmax(200px"] { grid-template-columns: repeat(2, 1fr) !important; gap: 18px !important; }
    footer [style*="justifyContent:space-between"][style*="flexWrap"] { flex-direction: column !important; align-items: flex-start !important; gap: 10px !important; }
  }
  @media(max-width:600px) {
    .wa-float { bottom: 18px !important; right: 14px !important; width: 52px !important; height: 52px !important; }
    button[aria-label*="מצב"], button[aria-label*="עבור"] { bottom: 80px !important; left: 14px !important; }
  }
  @media(min-width:601px) and (max-width:900px) {
    .primary-btn { padding: 15px 30px !important; }
    .outline-btn { padding: 14px 26px !important; }
    #properties [style*="auto-fill"][style*="320px"] { grid-template-columns: repeat(2, 1fr) !important; }
    .about-grid { grid-template-columns: 1fr !important; gap: 32px !important; }
    .story-grid { grid-template-columns: 1fr !important; }
    .ceo-grid { grid-template-columns: 1fr !important; }
    .footer-grid { grid-template-columns: repeat(2, 1fr) !important; }
  }
  .nav-panel-links, .prop-gallery-thumb-strip { -webkit-overflow-scrolling: touch !important; scrollbar-width: none !important; }
  .nav-panel-links::-webkit-scrollbar, .prop-gallery-thumb-strip::-webkit-scrollbar { display: none !important; }
  @media(hover:none) {
    .glass-card:hover, .primary-btn:hover, .outline-btn:hover, .svc-card:hover, .social-btn:hover, .wa-float:hover { transform: none !important; }
  }
  @supports(padding: max(0px)) {
    .site-nav { padding-right: max(14px, env(safe-area-inset-right)) !important; padding-left: max(14px, env(safe-area-inset-left)) !important; }
    footer { padding-bottom: max(24px, env(safe-area-inset-bottom)) !important; }
    .wa-float { right: max(14px, env(safe-area-inset-right)) !important; bottom: max(18px, env(safe-area-inset-bottom)) !important; }
  }

  @media(min-width:769px) {
    .testi-card-wrap { min-height: 500px; }
    .testi-card-outer { background: transparent !important; border-color: transparent !important; box-shadow: none !important; -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }
    .testi-dots { display: none !important; }
  }

  /* ─── Admin Panel — Mobile ─────────────────────────────────── */
  .admin-sidebar { transition: transform .25s cubic-bezier(.4,0,.2,1); }
  .admin-nav-item:not([aria-current]):hover { background: rgba(var(--brand-rgb, 132,144,216),.08) !important; color: var(--au-text) !important; }
  .admin-nav-item:focus-visible, .admin-foot-btn:focus-visible { outline: 2px solid #8490D8; outline-offset: 1px; }
  .admin-foot-btn:hover { filter: brightness(1.3); }
  .admin-mobile-topbar { display: none; }
  .admin-mobile-overlay { display: none; }
  @media (max-width: 900px) {
    .admin-sidebar {
      position: fixed !important;
      top: 0; right: 0; bottom: 0;
      z-index: 1050 !important;
      transform: translateX(110%);
      width: min(280px, 88vw) !important;
      box-shadow: none !important;                 /* a shadow on the closed drawer leaked a grey band along the screen edge */
    }
    .admin-sidebar.open { transform: translateX(0) !important; box-shadow: -12px 0 60px rgba(0,0,0,.5) !important; }
    .admin-mobile-overlay { display: block !important; position: fixed; inset: 0; background: var(--au-overlay, rgba(0,0,0,.6)); z-index: 1049; -webkit-backdrop-filter: blur(3px); backdrop-filter: blur(3px); }
    .admin-mobile-topbar {
      display: flex !important;
      height: 56px; padding: 0 16px;
      border-bottom: 1px solid rgba(132,144,216,.08);
      align-items: center; justify-content: space-between;
      background: var(--au-topbar, rgba(7,7,15,.95)); flex-shrink: 0; -webkit-backdrop-filter: blur(16px); backdrop-filter: blur(16px);
      direction: rtl; position: sticky; top: 0; z-index: 20;
    }
    .admin-desktop-topbar { display: none !important; }
    .admin-shell .admin-notice { margin: 8px 10px 0 !important; padding: 6px 10px !important; }
    .admin-shell .admin-notice .admin-notice-detail { display: none !important; }
    .admin-main-pane { height: 100dvh !important; }
    .admin-content { padding: 16px 14px 28px !important; }
    .admin-tabs-bar { padding: 0 12px !important; overflow-x: auto !important; flex-wrap: nowrap !important; gap: 2px !important; }
    .admin-form-grid { grid-template-columns: 1fr !important; }
    .admin-prop-list-actions { flex-wrap: wrap !important; gap: 6px !important; }
    .admin-pm-row { flex-wrap: wrap !important; }
    .admin-pm-order { flex-direction: row !important; width: 100% !important; justify-content: space-between !important; gap: 10px !important; padding: 6px 12px !important; border-inline-end: none !important; border-bottom: 1px solid rgba(var(--brand-rgb, 132,144,216),.12); }
    .admin-pm-order > div:last-child { display: flex !important; gap: 6px !important; }
    .admin-pm-actions { width: 100% !important; justify-content: flex-start !important; border-top: 1px solid rgba(var(--brand-rgb, 132,144,216),.12); }
    .admin-overview-grid { grid-template-columns: repeat(2,1fr) !important; }
    .admin-overview-bottom { grid-template-columns: 1fr !important; }
  }
  @media (max-width: 480px) {
    .admin-overview-grid { grid-template-columns: 1fr !important; }
    .admin-mobile-topbar { height: 52px; padding: 0 12px; }
  }

  /* ── Admin bottom nav (standalone mobile) ── */
  .admin-bottom-nav {
    display: none;
    position: fixed; bottom: 0; left: 0; right: 0; z-index: 100;
    background: var(--au-topbar, rgba(7,7,15,.97)); -webkit-backdrop-filter: blur(16px); backdrop-filter: blur(16px);
    border-top: 1px solid rgba(var(--ov, 255,255,255), .08);
    height: calc(58px + env(safe-area-inset-bottom, 0px)); padding: 0 4px env(safe-area-inset-bottom, 0px);
  }
  .abn-item { flex: 1 1 0; min-width: 0; min-height: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px;
    border: none; background: transparent; color: rgba(var(--ink, 240,235,224), .5); cursor: pointer; font-family: inherit; padding: 6px 2px 5px; -webkit-tap-highlight-color: transparent; }
  .abn-ico { position: relative; display: inline-flex; align-items: center; justify-content: center; width: 52px; height: 28px; border-radius: 14px; transition: background .18s, color .18s; }
  .abn-lbl { font-size: 10.5px; font-weight: 500; line-height: 1.15; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; letter-spacing: 0; }
  .abn-item[aria-current="page"] { color: var(--au-brand-text, #8490D8); }
  .abn-item[aria-current="page"] .abn-ico { background: rgba(var(--brand-rgb, 132,144,216), .16); }
  .abn-item[aria-current="page"] .abn-lbl { font-weight: 700; }
  .abn-item:focus-visible { outline: none; } .abn-item:focus-visible .abn-ico { box-shadow: 0 0 0 2px var(--au-brand, #8490D8); }
  .abn-badge { position: absolute; top: -3px; inset-inline-end: 6px; min-width: 17px; height: 17px; padding: 0 4px; box-sizing: border-box; border-radius: 9px;
    background: var(--au-brand, #3F4EB0); color: #fff; font-size: 10px; font-weight: 700; line-height: 17px; text-align: center; box-shadow: 0 0 0 2px var(--au-topbar, #fff); }
  .abn-badge.is-wa { background: #2F8A5F; }
  @media (max-width: 640px) {
    .admin-bottom-nav { display: flex; }
    /* floating buttons sit above the bottom bar (58px + the phone's home-indicator area) */
    .admin-shell .lb-fab { bottom: calc(70px + env(safe-area-inset-bottom, 0px)) !important; }
    .admin-content { padding-bottom: calc(72px + env(safe-area-inset-bottom, 0px)) !important; }
    /* a full-screen screen (chats, inbox, Lead Center…) ends exactly on the bar: the composer sits right above it */
    .admin-content.admin-content-full { padding-bottom: calc(58px + env(safe-area-inset-bottom, 0px)) !important; }
    .admin-tabs-bar { display: none !important; }
    /* Phone: the admin modal becomes a full-screen app – every tab gets the whole width */
    .admin-shell { padding: 0 !important; }
    .admin-panel-modal { padding: 12px 10px 0 !important; border-radius: 0 !important; border: none !important; height: 100dvh !important; max-width: 100vw !important; }
    .admin-content { padding-left: 6px !important; padding-right: 6px !important; }
    .admin-content.admin-content-full { padding-left: 0 !important; padding-right: 0 !important; padding-top: 0 !important; }
  }
  /* Phones, keyboard open (useKeyboardViewport in AdminPanel): the shell is as tall as what is left above the keyboard,
     the bottom bar and the notices step aside, the composer sits right on the keyboard */
  @media (max-width: 900px) {
    html.kb-open .admin-main-pane { height: var(--app-h, 100dvh) !important; }
    html.kb-open .admin-shell { top: var(--vv-top, 0px) !important; bottom: auto !important; height: var(--app-h, 100dvh) !important; }
    html.kb-open, html.kb-open body { overscroll-behavior: none; }
    html.kb-open .admin-bottom-nav, html.kb-open .admin-shell .admin-notice, html.kb-open .admin-shell .lb-fab { display: none !important; }
    html.kb-open .admin-content, html.kb-open .admin-content.admin-content-full { padding-bottom: 0 !important; }
    html.kb-open .admin-mobile-topbar { display: none !important; }
    /* every window (lead card, new lead, call summary, follow-up, templates, documents…) fits the space above the keyboard:
       iOS keeps fixed overlays on the layout viewport, so a centred dialog's buttons and the field being typed sat behind the
       keyboard. The dialog moves to the visible area (its own footer stays in view), a bottom sheet sits on the keyboard. */
    html.kb-open [role="dialog"][aria-modal="true"] { position: fixed !important; top: calc(var(--vv-top, 0px) + 6px) !important; bottom: auto !important; left: 6px !important; right: 6px !important; width: auto !important; max-width: none !important; margin: 0 !important; max-height: calc(var(--app-h, 100dvh) - 12px) !important; transform: none !important; }
    html.kb-open .lc-dialog[role="dialog"][aria-modal="true"] { left: 0 !important; right: 0 !important; top: var(--vv-top, 0px) !important; max-height: var(--app-h, 100dvh) !important; }
    html.kb-open .dtp-sheet, html.kb-open .au-sheet { bottom: var(--kb-bottom, 0px) !important; max-height: calc(var(--app-h, 100dvh) - 12px) !important; }
    /* notices: one line on a phone, and none at all over an open conversation */
    .admin-shell .admin-notice { flex-wrap: nowrap !important; border-radius: 10px !important; font-size: 12px !important; gap: 8px !important; }
    .admin-shell .admin-notice > span:not(:first-child), .admin-shell .admin-notice > div { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .admin-shell .admin-notice > div * { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .admin-shell .admin-notice > span:first-child { width: 22px !important; height: 22px !important; }
    .admin-main-pane:has(.wa-has-contact, .si-has-conv, .lc-has-lead) .admin-notice { display: none !important; }
  }

  /* ── Scrollbar on right for admin panel (ltr outer = scrollbar right, content restored via > *) ── */
  .admin-content { direction: ltr !important; position: relative; -webkit-overflow-scrolling: touch !important; overscroll-behavior: contain; }
  .admin-content > * { direction: rtl; }
  /* Full-screen tabs (chats, leads board, Meta) use the whole phone width — no side/top gutter */
  @media (max-width: 900px) {
    .admin-content.admin-content-full { padding-top: 0 !important; padding-left: 0 !important; padding-right: 0 !important; }
  }
  .admin-panel-modal { direction: ltr !important; }
  .admin-panel-modal > * { direction: rtl; }

  /* ── Leads + analytics KPI grids responsive ── */
  .admin-leads-kpi, .admin-analytics-kpi { grid-template-columns: repeat(4,1fr); }
  .admin-leads-layout { flex-direction: row; }
  .admin-leads-detail { width: 260px; flex-shrink: 0; position: sticky; top: 80px; }
  @media (max-width: 900px) {
    .admin-leads-kpi, .admin-analytics-kpi { grid-template-columns: repeat(2,1fr) !important; }
    .admin-leads-layout { flex-direction: column !important; }
    .admin-leads-detail { width: 100% !important; position: static !important; }
  }
  @media (max-width: 480px) {
    .admin-leads-kpi, .admin-analytics-kpi { grid-template-columns: repeat(2,1fr) !important; }
  }
  /* ── Category filter row ── */
  .admin-cat-filter { display: flex; gap: 6px; overflow-x: auto; flex-wrap: nowrap; }
  .admin-cat-filter::-webkit-scrollbar { display: none; }
  /* ── Property list thumbnail ── */
  @media (max-width: 640px) {
    .admin-prop-thumb { width: 90px !important; height: 80px !important; }
  }

  /* ── UI/UX Pro Max: prefers-reduced-motion ── */
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.1ms !important;
    }
  }
`

export default function GlobalCss({ C, isDark }) { return <style>{makeGlobal(C, isDark)}</style> }
