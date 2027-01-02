# Afik Hanahal Website — Project Instructions

## Bilingual content rule (MANDATORY)

This site is fully bilingual: Hebrew (`he`) and English (`en`).

**Every Hebrew string added to the codebase must have a matching English translation.** No exceptions.

### Where translations live

| Type of content | How to add it |
|---|---|
| Section headers, labels, short UI text | Add both `he` and `en` keys in the `TR` object at the top of `App.jsx` |
| Data-array items (steps, services, FAQ, testimonials, stats) | Add `en_title`, `en_desc`, `en_q`, `en_a`, `en_label`, `en_quote`, `en_designation` etc. alongside the Hebrew field |
| Component internal text | Read `lang` from `useTheme()` and render `lang === 'en' ? en_value : he_value` |

### Pattern to follow

**TR object:**
```js
const TR = {
  he: {
    myNewKey: 'טקסט בעברית',
  },
  en: {
    myNewKey: 'English text here',
  }
}
```

**Data arrays:**
```js
{ title: 'כותרת עברית', en_title: 'English title',
  desc:  'תיאור בעברית', en_desc:  'English description' }
```

**Component rendering:**
```jsx
const { C, lang } = useTheme()
const t = TR[lang] || TR.he

// for TR keys:
<h2>{t.myNewKey}</h2>

// for data-array items:
<h3>{lang === 'en' && step.en_title ? step.en_title : step.title}</h3>
```

### English quality standard

- Natural, professional real-estate English (not word-for-word literal translation)
- Consistent terminology: "plot" / "land" / "property" / "Tabu registration" / "Sharon region"
- Keep names untranslated: "Afik Hanahal", "Israel Ben-Yehuda"

## Design system

`DESIGN.md` holds the admin's design rules (tokens, shared components, icons, motion, phone layout, a new screen step by step, Figma).
Read it before building or changing an admin screen.
**Impeccable's design check is on (2026-12-17, the office's choice):** `.claude/settings.json` runs the skill's own detector
(`.claude/skills/impeccable/scripts/impeccable hook`, committed, 5 s / 30 s limits, a no-op when the script is missing) after every
Edit / Write of a UI file and once more when the turn ends (the deep pass: side bars on rounded boxes, bounce easing, gradient text,
glow shadows, contrast, design-system drift …); its findings come back as context to fix. Settings: `.impeccable/config.json` (shared);
`config.local.json` and `hook.cache.json` are gitignored. A real finding is fixed, never ignored; a confirmed false positive gets the
narrowest `impeccable hooks ignore-value` with a reason. `impeccable hooks off` turns it off.

## Tech stack

- React (Vite), single-file component `src/App.jsx`
- Theme + language context: `ThemeCtx` (provides `C`, `isDark`, `lang`, `setLang`, `toggleTheme`)
- Language toggle button in the navbar switches between `he` ↔ `en`
- RTL (`dir="rtl"`) when Hebrew, LTR when English — already handled by the `useEffect` on `lang`

## Design skills in `.claude/skills/` (2026-12-17)

Installed at the office's request (`skills-lock.json` pins each one's source and hash; `npx skills@latest update` refreshes them):
**impeccable** (pbakaus/impeccable — design, critique, audit, polish of any interface; its own installer's host `impeccable.style` is
blocked in the cloud, so it came from the GitHub repository, without hooks), **design-taste-frontend** (Leonxlnx/taste-skill — company
landing pages; ~40 MB of stand-in photos and icons), and Emil Kowalski's set (emilkowalski/skills: animate, review-animations,
improve-animations, choreograph, gestures, interrupt-ui, fix-layout-shift, mobile-native, break-ui, apple-design, emil-design-eng …;
`write-swift` / `animate-expo` are for native apps and don't apply here). They are third-party guidance, not rules: **this file wins** —
the brand (the AH indigo, the admin tokens, brand icons, no emoji as UI), Hebrew-first RTL, the bilingual rule, the performance and
bandwidth budgets. A skill's default that contradicts them (e.g. taste-skill's "never violet", stock photos instead of the office's own,
shader effects) is not applied. MCP: Figma is the claude.ai connector (`mcp.figma.com` itself is blocked in the cloud); Playwright is
built into the cloud container (`require('playwright')`), so no Playwright MCP is needed here — on the office's computer
`claude mcp add playwright -- npx @playwright/mcp@latest` adds it.

## Admin access (2026-11-24)

The admin password is checked on the server only (`lib/admin-auth.js`, tested in `lib/admin-auth.test.mjs`); no file in
`src/` holds it. The login screen calls `POST /api/meta/admin-login {password}` and keeps the signed 30-day session it gets
back (`src/adminAuth.js`: `adminToken()`, `localStorage` `afik_admin_token`); every admin request sends it as its Bearer.
Every API accepts a session, `ADMIN_TOKEN` from Vercel (server to server) or the cron's `internalToken()`. Vercel settings:
`ADMIN_PASSWORD` (what people type; while it is unset the old password still works — "setup mode" — and once it is set the
old one is refused everywhere), optional `ADMIN_SESSION_SECRET` (signing key; default the Supabase service key),
`AUTOMATION_KEY` (also a GitHub secret, for `.github/workflows/lead-tick.yml`), `RENDER_ADMIN_TOKEN` (what the Render
backend expects). Never write a password or a token in the code: the repository is public and `src/` reaches every browser.
**The login screen, and getting in when the password fails (2026-12-06 — the office: "it won't let me in, improve the login"):**
`src/AdminLogin.jsx` (its own chunk; `PasswordPrompt` in `App.jsx` wraps it): the AH mark, a password field with show / hide,
Caps Lock and "the keyboard is on Hebrew" said while typing, errors in words (wrong — with the tries left —, too many tries — with
the minutes —, no connection, the server), "הכניסה נשמרת במכשיר הזה ל-30 יום". **The server forgives the usual slips**
(`passwordCandidates()` in `lib/admin-login.js`, tested): spaces before / after, the keyboard left on Hebrew (the same keys in the
English layout, SI-1452: "ךםעןמ" → "login"), Caps Lock (every letter flipped) — each candidate compared in constant time, all always
compared. Rate limit: 10 refused tries in 15 minutes per address (`rateCheck()`), the answer says how long to wait. **"שליחת קישור
כניסה למשרד"** → `POST /api/meta/admin-login-link` → a one-time link `…/admin-panel?login=<24-letter code>` (only its sha256 in
`app_settings.admin_login_links`; 20 minutes, one use, one a minute, 12 a day — `canSendLink()` / `useLink()`) sent to the office's
own WhatsApp line (`notifyTeam`) and Gmail (`GMAIL_USER` / `ADMIN_NOTIFY_EMAIL`) — never to an address a request names; opening it
logs in (`adminLoginWithLink`) and drops the code from the address. **A session already held logs in by itself:** `GET
/api/meta/admin-session` (`checkSession()` in `src/adminAuth.js`) on load — a new tab no longer asks for the password, and a session
the server refuses (expired, the signing key changed) is dropped and the login screen shows (it used to look logged in while every
API answered 401). Every login and link is logged in `app_settings.admin_login_log` (the last 60: time, how, a masked address; refused
tries counted). QA: the scratchpad's `login/qa.cjs` (desktop + iPhone: hints, wrong / right password, the link, a stored / bad session).

**Users and permissions (2026-12-06 — the office: "improve the login"; one password used to let anyone do everything):** every team
member logs in with **their own username + password**; the owner keeps the main password (username left empty) and is always the main
admin. Roles (`lib/admin-roles.js`, tested): **מנהל ראשי** (everything, incl. users) · **מנהל משרד** (everything but users) · **עורך**
(daily work — leads, chats, properties, documents, marketing — no deletes, no system settings) · **צופה** (read only: GET + the reads sent
as POST in `READ_POSTS`). **The server decides, not the screen:** `roleGate()` (`lib/admin-auth.js`) runs at the top of `api/meta.js`,
`api/contacts.js`, `api/properties.js` and `api/seller-form.js` — `actionOf(req)` names the request (`/api/meta/<action>`,
`properties:remove`, `contacts:PATCH`, `seller-form:<action>`), `allowed(role, …)` decides, and a refusal is a 403 `{ code: 'role', error:
<in words> }` (a request with no admin credential passes untouched — the public endpoints decide for themselves). **Sessions carry the
person:** `s1.u-<id>-<role>-<ver>.<exp>.<sig>` (`sessionSub()` / `parseSub()`); `userOfSession()` checks the user against
`app_settings.admin_users` (read with the service key, refreshed every 30 s, `loadUsers()`) — switched off, deleted, or `ver` moved on (a
new password, a reset, a role change) → the session is dead on the next request; if the list can't be read, no team session is trusted
(the owner still gets in). **Passwords:** scrypt with a salt each (`hashPassword()` / `checkPassword()`, the same forgiving candidates as
the main password), never stored or shown in clear; `passwordProblem()`: ≥ 8, letters + digits, not the username, not a common one.
**Invitations, no passwords handed over:** "משתמש חדש" (main admin only) → `POST admin-users-save { op: 'create' }` → an invitation link
(`…/admin-panel?login=<code>`, 72 h, one use, only its hash kept — `addLink(…, { uid })`) sent on WhatsApp to the user's phone
(`inviteMessage()`) and shown once to copy; opening it logs in with `mustChange` → the login screen's **"בחירת סיסמה אישית"** step
(`ChoosePassword` in `src/AdminLogin.jsx`, live rules) → `POST admin-password` → a fresh session. Until then every other request answers
403. `op`: create · update (a role change ends the old sessions) · reset (a new invitation, the old password and sessions die) · disable /
enable · delete. **The screen** "צוות והרשאות" (`src/TeamUsersTab.jsx`, `/admin-panel/team`, main admin only — hidden for the other roles):
the main admin row, every user (name, username, role, last login / waiting for the first one, edit · reset · disable · delete), the
role × permission table, the last logins (`admin_login_log`). It replaced the old browser-only "team" screen (tokens in localStorage that
blocked nothing). The sidebar shows "<name> · <role>" (`afik_admin_user`, from the login / `admin-session`); a 403 for a role shows a
quiet notice ("אין הרשאה…") over any screen (`AdminPanel` wraps `fetch` for that). Not covered: the old Render backend (property PUTs from
the browser go there with the session) checks only its own token — the properties table (what the site shows) is guarded. QA: the
scratchpad's `users/e2e.mjs` (the real `api/meta.js` handler with a fake store: 23 checks — owner, create, invite, choose, login, viewer
403, role change, disable) and `users/qa-ui.cjs` (desktop + iPhone: the login with a username, the choose step, the team screen, a viewer).

## Property intake system (`/newproperty`)

Sellers and landlords fill a Typeform-style questionnaire at `https://www.afikhanahal.co.il/newproperty`
(direct link only, `noindex`, not linked from the site). Everything is stored in Supabase, completely
separate from leads:

| Piece | Where |
|---|---|
| Questionnaire (steps, Hebrew/English text, headline + story generators) | `src/sellerFormSchema.js` |
| Form UI (mobile-first, drafts, uploads, share link) | `src/SellerForm.jsx` |
| Public summary page `/newproperty/<token>` + owner verification | `src/PropertySummary.jsx` |
| API (drafts, uploads, submit, summary, admin, publish) | `api/seller-form.js` |
| Admin tab "נכסים שנקלטו" (property card, media library, publish) | `src/SellerSubmissionsTab.jsx` |
| DB + storage buckets | `server/seller-submissions-migration.sql` |

**One-time setup** (Supabase → SQL editor): run `server/seller-submissions-migration.sql`. It creates the
`seller_submissions` table and two buckets: `seller-uploads` (private: photos, videos, plans, documents,
one folder per property `<sid>/<kind>/…`) and `property-media` (public: photos copied at publish time).
Env vars are listed in `.env.example` (`SUPABASE_URL`, `SUPABASE_SERVICE_KEY` are required).

**Publish with the price or without it (2026-12-06 — the office: "mark very clearly whether the seller wants the property published
with the price or not, in the email and in our system"):** the questionnaire's price section asks `d_show_price` (required, right after
the asking price): **show** (עם המחיר) · **hide** (בלי מחיר — "מחיר בפנייה") · **advise** (עוד לא החלטנו, נשמח להמלצה); rental wording
for a rental. One rule, `pricePublish(answers, overrides)` (`lib/intake-property.js`, tested): `{ v, he, short, tone: green | red | amber |
mute, show, decided }` — the office's `overrides.showPrice` wins; an older form without the question reads "לא נשאל" and keeps the price.
`buildSiteProperty` publishes **price 0 → "מחיר בפנייה"** when the price is hidden (the asking price stays internal), so the site, the
landing pages and the Marketing Center's fact sheet all follow. `publishChecks`: "המוכר ביקש בלי מחיר, אבל באתר יופיע מחיר" (the office
overrode it), "המוכר מבקש המלצה: החליטו…" until decided; no "no price" warning when the seller asked for none. **Where it shows:** the
office's new-intake email has a coloured box right under the headline ("פרסום המחיר" — green / red / amber, what the site will show), the
WhatsApp notice a "📢 פרסום המחיר" line, the list a badge (`PriceBadge`, `price_publish` in the list API), the property card a box
(`PriceBox`) above the key facts, and the review window's section 1 the box with a segmented **עם מחיר / בלי מחיר** (`draft.showPrice`;
the price field is disabled and says "לא יוצג" when hidden; for "advise" nothing is pre-selected). QA: the scratchpad's
`intake/qa-price.cjs` (`PHONE=1`, `SP=advise`).
**Pipeline:** draft → new → review → approved → published → inactive / sold.
**Review → approve → publish (2026-12-06 — the office: "make it clear to the whole team that they are approving and publishing the
property, and that everything shown is approved by them and will be published"):** `src/IntakePublish.jsx`. The property card shows
where it stands (`FlowSteps`: התקבל מהמוכר → בדיקת הפרטים → אישור הצוות → באוויר באתר) and one next step in words (`NextStep`: "נכס
חדש מחכה לבדיקה … שום דבר לא עולה לאתר לפני האישור שלכם" / "הנכס מאושר, ועוד לא באתר" / "הנכס באוויר באתר" / "יש שינויים שעוד לא
באתר" / sold-inactive); the old status dropdown is a small "שינוי סטטוס ידני" row (for sold / inactive) and the header's publish buttons
are gone. **Nothing is published without the window "בדיקה ואישור לפרסום באתר"** (`PublishReview`): on one side the property exactly as
the site will show it (`buildSiteProperty` from `lib/intake-property.js` — the same function the server publishes with, so the
preview is what goes live), on the other five sections, each with "בדקתי" — 1 title & price (+ the price per m² and its basis), 2
location & areas (show the exact address or not, built area, balcony, rooms), 3 the description (editable), 4 the photos (all of
them go up), 5 the contact shown (the office or the seller) — the problems found (`publishChecks()`: stop = no city / title / a
draft; warn = no or few photos, no price, short description, owner not verified, the seller's "don't publish" note), "לא יתפרסם באתר
בשום מקרה" (`NEVER_PUBLISHED`: internal prices, notes, legal details, documents) and a final "בדקתי את כל הפרטים … אני מאשר/ת לפרסם
אותם באתר הציבורי". The publish button opens only when all five are ticked, the final box is ticked and nothing stops it; "אישור בלבד,
לפרסם אחר כך" saves the review without going live. Approving = the edits saved as overrides + status `approved` (PATCH), then
`action=publish {confirmed:true}` (the history note says "אושר אחרי בדיקת כל הפרטים"); the window ends with "הנכס פורסם באתר" and a
link to `/p/<id>`. The list says where each property stands (ממתין לבדיקה · בבדיקה · מאושר · עוד לא באתר · באוויר באתר), its chips
are לבדיקה · מוכנים לפרסום · באתר · הכל · ממתין לאימות · נמכר / לא פעיל, and it opens on "לבדיקה" when something waits. QA: the
scratchpad's `intake/qa.cjs` (`PHONE=1`; the flow, focus while typing, the publish gate, the calls).
**A property edited in the wizard after intake is never published over from here (2026-12-06):** the publish rebuilds the property
from the seller's answers, so for Be'er Ya'akov and Kfar Saba (both edited in the property wizard — price, title, photos) "עדכון באתר"
would have erased the office's edits. The detail GET now returns `site` (the site's copy: `source`, `status`, `published`, `title`,
`price`), `action=publish` answers 409 `edited-in-wizard` when the site's copy has a `source` other than `intake` (unless `force`),
`NextStep` shows "… · מנוהל בעמוד הנכסים" (with the site's sold / rented status) and a link to the properties page instead of the
review button, and "עריכה באשף הנכסים" (which also rebuilds from the answers) is hidden for those. QA: `intake/qa-site.cjs`.
 A new submission notifies
the office (WhatsApp + email) and shows up in the admin panel like a new lead (sidebar badge, toast,
chime). "פרסם באתר" pushes the property into the existing property generator (`PUT /api/properties/:id`
on the Render backend); rentals land in the `rentals` category, sales in `apartments` / `land` /
`commercial`. Marking a published property sold/inactive hides it on the site automatically.

## Homepage content (`content/home.json`) — the CMS source of truth

Every homepage text, list and office detail lives in `content/home.json` (every text is a `{ he, en }` pair): hero (+ typewriter
lines, tags), CEO, story, process steps, services, properties header, testimonials, FAQ, about, office (phone / `tel` /
`whatsapp` / email / facebook / instagram / hours / area) and the playlist. `lib/home-content.js` (tested) holds the rules
(`validateHome` — lengths, list sizes, icons from `HOME_ICONS`, both languages required) and `homeLegacy()` — the shapes the
components already read: `App.jsx` merges its `tr` into `TR.he` / `TR.en` and builds `PROCESS_STEPS` / `SERVICES` /
`TESTIMONIALS_DATA` / `FAQS` / the typewriter from it; inline phone / email / social links use `OFFICE` (= `HOME.office`).
`lib/home-page.js` (static first screen) and `content/site.mjs` (phone, hours, social of the content pages) read the same
file. `scripts/build-content.mjs` fails the build when `validateHome` finds an error. Change homepage copy there, never as a
new literal in `App.jsx`.
**Content editor** (admin "תוכן האתר", `/admin-panel/content`, `src/ContentEditorTab.jsx`; the form layout is
`src/contentEditorSchema.js` — a test fails when a key of `home.json` has no field there): an accordion per area with every
text as Hebrew + English side by side (length counters from `fieldLimit()`), lists with add / duplicate / delete (confirm +
undo) / reorder (drag or arrows) within `listBounds()`, icon and color pickers, and the issues list (`validateHome`, "עבור
לשדה"). The draft autosaves in this browser (`localStorage.afik_cms_home_draft_v1`, with the hash of the version it started
from — a newer live version asks "keep draft / start fresh"); `diffHome()` counts the changes. The live preview is the real
homepage in an iframe, `/?cms-preview=1` (`CMS_PREVIEW` in `App.jsx`): it receives `cms-draft` / `cms-view` (lang, theme) /
`cms-scroll` messages (same origin only), `applyHomeDraft()` writes the draft into the module-level content in place and bumps
`contentVer` in the site context so every section re-renders; in that mode there are no analytics / pixel / CAPI events
(`index.html`, `trackEvent`, `sendCAPI`), no cookie banner, no static first-screen layer, links and forms do nothing, and
reveal-on-scroll items are shown at once. Desktop preview = a 1280 px frame scaled to the pane; phones get one pane at a
time (the preview stays loaded behind the form). Publishing, history and translation are ADMIN-SPEC.md phase 3.

## SEO content engine (`content/` → static pages)

Crawlable bilingual pages are generated at build time (`npm run build` = `vite build && node scripts/build-content.mjs`)
and written into `dist/` **next to** the SPA, so Vercel serves them before the SPA rewrite:

| Content | File | URLs |
|---|---|---|
| Company facts, UI strings, CTA presets | `content/site.mjs` | – |
| Services (money pages) | `content/services.mjs` | `/services/<slug>/`, `/en/services/<slug>/` |
| Local pages | `content/areas.mjs` | `/areas/<slug>/` |
| Guides | `content/guides.mjs` | `/guides/<slug>/` |
| Glossary | `content/glossary.mjs` | `/glossary/<slug>/` |
| Calculators | `content/tools.mjs` | `/tools/<slug>/` |
| Company profile | `content/company.mjs` | `/company/` |

Every page has `he` and `en` objects (both mandatory), JSON-LD (`@graph` sharing `https://afikhanahal.co.il/#org`),
hreflang, OG image, a 3-step lead form posting to `/api/contacts` (source `page_<type>_<intent>`), and a related-links
block. `related.*` slugs are validated: the build **fails on a broken internal link**. `sitemap.xml` and `llms.txt`
are generated from the same data — do not hand-edit them. Purchase-tax brackets live in both `content/tools.mjs`
and `src/RealEstateCalc.jsx`; update both every January.

**The glossary is a magazine (2026-12-27 — the office: "make this page look like a new real-estate magazine, not something dated; it brings a lot of
traffic; everything in colours that suit Afik Hanahal"):** `/glossary/` and its 32 term pages (+ English) have a face of their own; every other content page is unchanged.
Addresses, titles, descriptions, definitions, FAQ, links and JSON-LD are exactly what they were (compared page by page), so the ranking baseline above still holds.
`content/glossary.mjs` = the terms · `content/glossary-magazine.mjs` = the six chapters (the order of a deal), one plain line and the words people type per term, two comparison
tables (plan / rights / permit, the three taxes), short names, all strings · `lib/glossary-art.js` = the drawings: an axonometric engine, a plate per term
(`dist/img/glossary/<slug>.svg`) and the town on the cover, whose nine signs are real links · `lib/glossary-page.js` = HTML, CSS (`.mag`), search, chapter bar ·
`buildGlossary()` in `scripts/build-content.mjs`. **A new term needs** its entry in `glossary.mjs`, a chapter, `TERMS` (he + en) and a plate, or the build fails (`magazineErrors()`).
Colours are the brand's only: periwinkle `#c5ccf6`, indigo `#3f4eb0` / `#2b3585`, ink `#1c2050`, sand and bronze; no rainbow. Type: one family, Heebo (self-hosted variable, OFL; the office's choice, 2026-12-27): 700 headlines, 600 names, 500 labels, 400 text, 350 the quote (`--wd` / `--wt` / `--wq`). `typo()` turns an abbreviation's quote into ״ and leaves quotations alone. Our own properties come in at deploy (`glossaryListings()`:
three on the hub; a penthouse on "פנטהאוז", houses, plots on the land terms; nothing fits = no section). A search with no result offers WhatsApp with the word; GA gets
`glossary_search` with the number of results, never the words. Most readers land on a term, so every term page
has the search too (its index is fetched on first use: `/glossary/index-{he,en}.json`), a contents list (folded on a phone) and the language switch on a phone; the chapter is
a step of the breadcrumbs, never a label above the title. The header carries the office's original logo whole (2026-12-27, the picture the office sent): `public/img/logo-afik-hanachal.svg`, black, 92 px (72 on a phone), never the AH tile. Share pictures: `node scripts/glossary-cover.cjs`. QA: the scratchpad's `glos/qa.cjs` (interaction, 5 widths) and
`glos/audit.cjs` (axe + layout shift: 0 and 0).
**Only the glossary has the new design (2026-12-27 — the office: "put the site back as it was!! I only wanted this one page changed"):** #478 (all content pages) and #479 (homepage, property pages,
listings) were taken down the same day; every page outside `/glossary/` is what it was before #477, compared file by file. **A design request about one page changes that page only; a wider change needs the
office to name the pages.** The glossary keeps what was asked on it: its page (header, phone menu, one-screen lead form, footer, script) is `lib/glossary-shell.js`, its CSS `lib/glossary-style.js` (green `#82f67f` is the break
in the rhythm: the quote band, arrow tiles, letters, labels, the next term, `Z.pop` inside the drawings; under ink text only), the WhatsApp and accessibility buttons on the right edge `lib/side-buttons.js`, whose menu is `src/A11yMenu.jsx` through the Vite entry
`src/a11y-embed.jsx` (`dist/assets/a11y-*.js`). `src/AccessibilityWidget.jsx` stays the rest of the site's. Don't load any of these elsewhere. The withdrawn design is in #478 / #479 if the office ever asks.
## Project page: plot 605 (`landing/605`)

`/605-Havatzelet-HaSharon-Netanya/` (+ `en/`) is a Next.js static export with its source in `landing/605` and the built files committed in
`public/605-Havatzelet-HaSharon-Netanya` (Vercel only copies them). Never edit the built files: change the source, run
`npm run publish-page` in `landing/605`, commit both. Leads post to `/api/contacts` with source `page_project_605`.
**SEO for north Netanya (2026-12-20 — the office: "start marketing and improve the SEO of Havatzelet HaSharon; we want to be first for
buying an apartment around Netanya, Hadera, Even Yehuda…"):** a competitor look that day (web search, not Google's live ranking): Madlan
and Yad2 own every "דירות למכירה ב<city>" query with a URL per city × filter (and Madlan auto-generates pages per plot in the Havatzelet
compound); news sites own the plan / tender queries; "תמ״ל 1071" / "מתחם חבצלת" had almost no commercial page. So: the page's title is
"דירות חדשות בצפון נתניה | מגרש 605, חבצלת השרון", the hero line says north Netanya, and a visible FAQ (`src/components/Faq.tsx`, the
answers built from `src/lib/data.ts` in `src/lib/faq.ts` — a sold apartment or a new estimate changes them) is also the page's `FAQPage`
JSON-LD; the `ApartmentComplex` node says Netanya / the Havatzelet compound. A sourced guide, `/guides/havatzelet-north-netanya-tamal-1071/`
(+ English, `content/guides.mjs`: plan area, the press's unit counts with the caveat that plan documents differ, tender מר/86/2023, what
to check before buying, Plot 605), linked from the Sharon / central areas. No page per town: proximity / drive times to the listed towns
were not verified, and thin town pages would be doorway pages — reach those towns with geo-targeted ads and portal listings. Never call
the project a purchase group (קבוצת רכישה) unless the office confirms it. **AI engines (2026-12-20 — the office: "send and promote it in the AI
search engines too"):** `llms.txt` has a "פרויקטים בשיווק" section with the project (`scripts/build-content.mjs`), the guide is in its guides
list, and the AI-visibility check tracks three north-Netanya questions (`q9`–`q11` in `DEFAULT_AI_QUERIES`, `lib/seo-ai.js`); an office-edited
list gets them once (`addNewDefaults()` in `lib/seo-server.js`, flag `app_settings.seo_ai_added_netanya` — a later deletion sticks). IndexNow
(Bing → ChatGPT search / Copilot, Yandex …) goes out with the SEO agent; Google has no submit API for ordinary pages — Search Console's URL
Inspection → "Request indexing", by hand.
**The page's leads are a project of their own (2026-12-21 — the office: "everyone who leaves details on the new Havatzelet landing page
goes into the CRM, under a new project 'חבצלת השרון גוש 605', with the names updated in WhatsApp and in the system"):** the form posts to
`/api/contacts` (source `page_project_605`, listing title "מגרש 605, חבצלת השרון"), and `lib/source-project.js` (tested) says which leads
belong to which project — `SOURCE_PROJECTS`: the form's `source`, a booking made from the page (`origin.ref`), or the page address in the
lead's origin (Hebrew or `/en/`). A new lead is saved in the project from its first second (`placeInProject()` in `api/contacts.js`:
`crm_data.projectId` / `projectName`, the name "דנה כהן · חבצלת השרון גוש 605" unless WhatsApp leads' `projectInName` is off; the project is
made the first time it is needed — `ensureSourceProjects()`, aliases "מגרש 605, חבצלת השרון" / "מגרש 605" …, so older leads with only the
listing title match it too; a failed read of `lead_projects` writes nothing) and its name goes into the office phone's WhatsApp contacts in
the background (`contactSoon()` → `syncLeadContacts`). Every `auto-tick` / `auto-run` runs `assignSourceProjects()` over the last 72 h
(after the Hebrew names, before the phone's contacts) for any path the form didn't take (a booking, a restore). A lead the office took
out of every project or put in another one by hand is never moved; the automatic passes never rename the project. English messages call
it "Plot 605, Havatzelet HaSharon" (`PROJECTS` in `lib/english-values.js`). Live: the Lead tick workflow's `srcproject` input — `check`
(the page's leads per source / day, in the project, in WhatsApp with it, Meta campaigns naming the plot) and `run` (names the project,
puts every page lead in it, writes their WhatsApp contacts — `force`, the office asked for it — ≤ 25 a call; repeat until `contactsTodo` is
0). A new landing page = one more `SOURCE_PROJECTS` entry.
**The buildings have 9 floors (the office confirmed it on 2026-12-31):** 5 buildings, 9 floors, 132 homes, the same on the page (`FACTS`, the site plan's caption, the FAQ), in the north
Netanya guide, `llms.txt`, the client PDFs and the templates `hav605_01`, `hav605_02`, `hav605_07`. A penthouse on floor 7 of a plan doesn't contradict it; never take the number out.
**The project's name is "חבצלת השרון - מגרש 605" (2026-12-27 — the office asked for it; "חבצלת השרון גוש 605" is an alias):** the same project, renamed, never a
second one: new leads, old campaigns and messages under any of its names join it. `srcproject=run` is what renames — the project, every lead already in it
(`renamePatch()`), its templates, their pictures and its welcome (`renameInTemplates()`), and the phone's contacts; the automatic passes never do.
**A WhatsApp message about the project is a lead in it (2026-12-21 — the office: "a new lead wrote to us about Havatzelet HaSharon; recognise
by yourself that it is a lead interested in the project, save it in WhatsApp and add it as a new lead"):** the page's WhatsApp button sends
"שלום, הגעתי דרך הפרוייקט של חבצלת השרון מגרש 605…". `specForText()` (`lib/source-project.js`, each spec's `phrases`: "חבצלת השרון", "מגרש /
גוש / פרויקט 605", Havatzelet, Plot 605 — "חבצלת" alone is a street in many towns and isn't enough) runs in WhatsApp Lead Intelligence's
`analyzeAndAct()` over the person's own words: the project is that one (`status: 'auto'`, 0.98) and a number that isn't a lead is created
as one in it (unless the office set it aside or Claude is sure it is a supplier; `mode: suggest` = a person approves) — even when Claude is
unsure or down — so the name with the project is saved in the office phone's WhatsApp (tested in `lib/wa-intel-server.test.mjs`). Live:
the Lead tick workflow's `srcproject` = `wa` (the numbers that wrote about it in 10 days: a lead, in the project, in WhatsApp) / `warun`
(reads them again — four a call — and writes the names; repeat until `left` is 0).
**The project's templates, and templates by project (2026-12-21 — the office: "templates for Havatzelet HaSharon with detailed project
information, organised by project so we can pick easily, in plain language"):** eleven bilingual templates `hav605_01`–`hav605_11`, project
"חבצלת השרון גוש 605", written from `landing/605/src/lib/data.ts` / `faq.ts` only (first reply · all the details · prices by type ·
available now · land payments · where · what TAMAL 1071 is · garden apartments and penthouses · after a call · a meeting · no answer;
the first two carry `og.jpg` of the page). The cost estimates, the 8 available five-room apartments and the land-payment stages are
written into the text: **when an apartment is sold or an estimate changes, update `hav605_03`–`hav605_05`, `hav605_08` and `hav605_11`
too** (the Lead tick workflow's `tpladd`, the same ids). **Every templates window has the projects:** `src/lib/templateProjects.js`
(tested — `projectGroups()`, `projectSections()`, `openingView()`, `templateMatches()`): the chats' window (`ChatTemplatePicker` —
"פרויקטים" over the stage categories in its side column, a row of chips on a narrow pane) and the Lead Center / lead card / inbox
quick replies (`LeadConversation`, `.lcv-qprojs`) list every project that has templates (the lead's own first, "של הליד", the count
in a pill), a project shows its templates by the conversation's order, and **the window opens on the lead's project when it has
templates** (else on the stage's category, as before); the header menu has the lead's project right after "מומלצות"; a row outside
its project's view shows the project as a tag; search also matches the project's name; the suggestions strip's button reads "לפי
פרויקט". A template belongs to a project by its `project` field (the templates tab's "פרויקט / קבוצה"). QA: the scratchpad's
`hav/qa.cjs` (the chats' window) and `hav/qa-card.cjs` (the lead card), `W=1440` / `W=390`. **Henrietta Szold 22-24's ten templates (2026-12-21, `hsz22_01`–`hsz22_10`,
project "הנרייטה סאלד 22-24")** from the published property `1779830330799` (semi-detached, 7 rooms, 300 m² on a 380 m² plot, garden, pool,
Tabu, permit, works started, entry January 2028, ₪9,900,000, "2 left"); the first two carry `/img/wa/kurkoos-mini-neighborhood.jpg` —
update them when a house sells or the price changes.

## Project page: Isaacson Medical Center (`landing/isaacson`)

`/Isaacson-Medical-Center-Hod-HaSharon/` (+ `en/`) — built 2026-12-21 from the 605 page's code (the office: "duplicate the Havatzelet
HaSharon landing page for the Isaacson medical center"). Same rules: source in `landing/isaacson`, built files committed in
`public/Isaacson-Medical-Center-Hod-HaSharon` (never edit them), `node scripts/publish.mjs` in `landing/isaacson`, commit both. Leads post
to `/api/contacts` with source `page_project_isaacson` and land in the CRM project "מרכז רפואי איזקסון" (`SOURCE_PROJECTS` in
`lib/source-project.js`). **The project is a proposal, not an approved plan:** the plot (block 6446 parcel 4010, plan 423-0746032) is zoned
public open space and used as a car park; the figures (20 floors, 24,000 sqm, 5 basements, 350 spaces) come from the SHAPE Architects
deck — every page, the FAQ and the footer say so; never present it as approved or invent figures. Sections: the drone film of the plot
(from the office's WhatsApp video), a 3D massing model that turns with the scroll (`src/lib/tower.ts`, rendered offline by
`scripts/render.mjs` → `scripts/pack.mjs render`, frames in `media/orbit/v1`), what a medical center brings (the office's own text), the
junction drawn as an SVG + access (Route 402 / 531 / 4, buses, the two rail stations — sourced, no drive times), the Isaacson family
(sourced from Hebrew Wikipedia and Walla 2008: Tzvi Isaacson's 1920s land north of Petah Tikva, the Margalit mall stake until 2008),
Israel Ben-Yehuda's talk (silent autoplay when on screen, Hebrew / English captions `media/talk-{he,en}.vtt` transcribed with the
ivrit-ai Whisper model and corrected, "sound" button, never a play icon), FAQ (= FAQPage JSON-LD), contact, footer. Font: **Narkiss Asaf**
400 / 700 (Fontef, files the office supplied — the web licence is the office's), self-hosted in `fonts/`; one family, the order comes from
the `t-*` scale in `globals.css`. Pictures: `node scripts/images.mjs <sources>` (the sources: the deck's images and the film's frames).
**2026-12-21, later the same day (the office: sizes, captions, close button, hover on the maps like Havatzelet, a model to play with, no mention of SHAPE):** the page never names the architects' practice (text, FAQ, captions; the logo was painted out of the rendering) and never states the talk's length. The three maps are `MapFigure` (605's component: the plot lights up in blue under the mouse / in the middle of the screen on touch, a "המגרש" pin, a click opens it big; outlines traced in each picture's own pixels in `Location.tsx`). Every full-screen picture closes with the same `.close-x` button (a round ✕ on a phone). The talk's captions are sized from the film's own width (`cqw`), one balanced block, and its buttons sit under the film. **"לסובב את המודל בעצמכם"** (`Play3D.tsx`): the three.js model live in a dialog (drag, pinch, day / evening); three.js is downloaded only on the click. `node scripts/export-glb.mjs` writes `model/isaacson-medical-center.glb` (gitignored, ~15 MB) for Blender. The rendering is a 4x AI enlargement of the deck's 640 px picture (Canva's upscaler); the films are denoised (`nlmeans`) before scaling.
**2026-12-22 (the office: "the model must look like the real place, the mall and the senior residence recognisable"; no cards over the model; not repetitive, investor-ready):** the site was measured again on Google Maps: **the Azrieli (Margalit) mall is the long block on Jabotinsky WEST of the plot, past the "עד 120" senior residence** (tiled-roof wings around a courtyard, a round tower at its south end); north of Jabotinsky, across the road, is a car park and the pyramid-roofed leisure centre — never write that the mall is north of the plot. `tower.ts` base is now x -250..140, z -215..215; the orbit is `media/orbit/v4` (raise the folder's number when the frames change: they are cached for a year). The model's section has no cards: one large figure at a time (4 dunams · 20 floors · 24,000 sqm · 350 spaces, `STEPS` in `Building.tsx`, `.facts` / `.fact-rail`), so the hero carries no figures (they would repeat). The rendering is a full-screen `Break` after the model, the contact section sits over the evening tower, the menu has the rendering faded behind it (`.menu-view`, loaded only when the menu opens), the talk has an enlarge / shrink button (`.talk-size`) and starts by itself (retries on the next scroll or touch), captions carry no commas, palette = one deep teal (the blue-hour picture is hue-shifted in CSS). The GPU of the office PC drops frames on the heavier model: `render.mjs` restarts the browser every 3 frames and `RESUME=1` continues; run it in a loop until 72 frames exist.
**2026-12-22, second round (the office: zoom in on the tower, colours that tell the mall, the residence and the places across the road apart, one palette with no navy, the enlarge bug):** **palette = three brand colours** — forest `#12251e` (deep `#0b1a14`), sage `#9cc3b4` (`#2c6b5b` on light), paper `#eeece6`; the comment on top of `globals.css` is the rule, no blue anywhere (the plot's mark is sage too). **The model was measured again** (2.02 px a metre): south of Jabotinsky, going west from the plot: "Ad 120", the Margalit mall; **north, across the road: a car park, the Sportan country club and restaurants under the white pyramid roof (Jabotinsky 2), tennis courts, the Hadarim high school (Jabotinsky 4)**; two round towers south of the residence. Known places carry one colour per use (`USE` in `tower.ts`), all the rest is neutral on purpose. The orbit (`media/orbit/v5`) starts over the whole neighbourhood with the places named and flies in to the tower: `view()` in `render.mjs` and the easing in `Building.tsx` are the same curve, and the labels follow `src/lib/orbit.json` (`render.mjs spots`; run it again whenever `view()` changes). `LINES=1 node scripts/render.mjs blue` rewrites only `blue.json`. The scroll there is 250 / 280svh. **The talk's full screen:** `.talk-slot` keeps the place on the page, `.talk-frame` goes fixed, `.talk-box` is always 16:9 (upright on an upright phone, edge to edge, captions large under it — the office found the sideways version odd; never rotate it again); never put a Tailwind class on these (a margin and an object-cover utility beat the CSS layer: that was the bug). **Sound:** the talk starts with sound; a browser that forbids it plays silent until the first tap / key anywhere (`touched` in `Talk.tsx`), and a visitor who mutes stays muted. **Nothing is said twice (same day, the office):** the running band after the hero, the lead over the access list, the closing sentence of the value section and the FAQ's directions / family questions were taken out because the page already says them; add a fact in one place only. The type scale is the comment over `.t-display` in `globals.css`. On a phone the hero's "איזקסון" is set as wide as "מרכז רפואי" (`.hero-name`). **Phone, the model's section:** the heading is the first view of the orbit stage (`.build-head`, large, `at === -1` in `Building.tsx`), then the four figures. **The menu** is 605's spinning list (the office asked for it back after a plain list was tried): a dusk grade of the drone frame (`scripts/menu-dusk.py` + `.mjs`) with the lit tower turning in front (`MenuTower.tsx`, `render.mjs menu`, `media/orbit/menu1`). Share pictures: `scripts/og.mjs` → `media/share2-{he,en}.jpg` (new names when they change: WhatsApp keeps a picture by its address). **The rendering** (`media/render.*`): the 640 px picture enlarged, with its glass volumes drawn again on their own lines and the sky cleaned by `scripts/render-fix.py` → `render-fix.mjs` (never run `images.mjs` over `render` again: it would bring the old one back). **Speed:** the sections under the opening are laid out, and every component's scroll effect starts, one small step at a time (`src/lib/later.ts`: wrap a new gsap effect as `useEffect(() => later(() => {…}), [])`); the opening film is AV1 → HEVC → H.264. The name and every section heading are `WeightTitle.tsx` (letters that change weight: mouse, finger, or a passing wave; a new h2 uses it too). On a phone the opening film stands in the upper 66svh, because a 16:9 film stretched over an upright screen shows a third of its width and turns soft.
**2026-12-23 (the office: "in the model the middle part sticks out; in the rendering all the glass is on one line; look at it like an architect"):** the
tower in `tower.ts` was rebuilt to the rendering: every glass volume on ONE footprint (`T`), flush facades, only the two terrace floors step back; an open
ground floor on columns, 3 podium floors, a green terrace floor, 9, a clear terrace floor, 5 = 20; the low wing (`W`) floats on the Jabotinsky side with a
garden on it; a slim stair volume behind. **Every camera now ends over the junction (from the north-east), the rendering's own side**: `view()`, `blue`,
`posters`, `menu` in `render.mjs`, the sun in `stage.ts` and `Play3D.tsx`. `render.mjs close <dir>` = the model next to the rendering, day and night.
Folders: frames `render/d7` → `media/orbit/v7`, menu `render/menu3` → `media/orbit/menu3`. **No dark window, by day or by night** (the office, same day): every pane is `lit` or `soft`. **Films:** the 1024x576 WhatsApp source was enlarged with the
office's own Real-ESRGAN (`realesr-animevideov3`) and mixed 60 / 40 with the real footage (more looks drawn; faces keep the camera's picture); 4K files
(`hero-4k-a`, `hero-4k-h`) go only to screens with the pixels for them (`BIG` in `HeroFilm.tsx`). The details are the enlarger's: the original camera file is still the real upgrade.

## Section addresses (paths) & the sitemap (`lib/site-routes.js`)

(2026-11-18 — the office: "a path for every section you click, so the site is easy to organise and promote, a proper sitemap, more
organic and paid exposure".) The homepage stays one page, and **every section has an address of its own**, Hebrew at the root and
English under `/en/`: `/` · `/en/`, `/properties/`, `/process/`, `/our-services/`, `/reviews/`, `/news/`, `/questions/`, `/ceo/`,
`/our-story/`, `/about/`, `/contact/` (`SECTION_ROUTES`: id = the section's element id, paths, SEO title ≤ 70 + description per
language, sitemap priority — tested in `lib/site-routes.test.mjs`, which also fails on a path that takes a hub's address).
**In the app** (`src/App.jsx`): the menu, the footer and the logos are real `<a href="/process/">` links (crawlable; Ctrl / ⌘ /
middle click opens a tab) and a plain click scrolls + `pushState`s the address (`navClick` → `scrollTo`), with the tab's title,
description and canonical set first (`applyRouteMeta`, so Analytics' page_view per click carries the section's title); opened
directly or by Back / Forward the page scrolls to the section (`scrollToSection`: waits for a lazy section, corrects twice as the page
above settles, stops when the reader scrolls); the address decides the language (`/en/…` = English; `/` keeps `?lang` / the stored
choice, and an English visitor on `/` moves to `/en/`), switching the language moves `/process/` ↔ `/en/process/`
(`switchLangPath`); an old `#faq` link becomes `/questions/`. **At deploy:** `scripts/build-content.mjs` writes
`dist/<path>/index.html` for every section and language — the SPA with that section's own head (`applyRouteHead`: title,
description, canonical, he / en / x-default hreflang, Open Graph, `WebPage` + `BreadcrumbList` JSON-LD, `window.__afikRoute`) and its
own first screen painted from the HTML (`renderHome(…, { route })` in `lib/home-page.js`: the badge, heading and text from
`content/home.json`, "קביעת שיחת היכרות" `/book?ref=section_<id>` and call; one language only); `scripts/build-properties.mjs`
re-renders `/en/`, `/properties/` and `/en/properties/` with the property grid and adds every `/p/<id>` to the sitemap. The instant
property pages now hand over to `/properties/?p=<id>` (`/en/properties/` for `lang=en`). **Canonical rules:** `/our-services/` and
`/questions/` duplicate the static hubs, so their canonical (and hreflang) is `/services/` / `/faq/` and they stay out of the sitemap;
every other section is its own canonical and is listed (`sitemapEntries()`), with its English pair; `/?lang=en` is gone from the
sitemap (`/en/` replaces it). The static pages' "home" link is `/` · `/en/` and their "properties" link `/properties/`.
**The primary host is `https://www.afikhanahal.co.il`** (the bare domain answers 307 → www): `SITE.origin`, `ORIGIN` in
`lib/site-routes.js`, `index.html` (canonical, Open Graph, hreflang, every JSON-LD `@id`), `robots.txt`'s Sitemap line and the share
pages' `#org` all use www — they pointed at the bare domain, so every one of the sitemap's 129 addresses was a redirect. In Vercel →
the project → Domains, the bare domain's redirect should be **308 (permanent)**, not 307. Probe action **`seo`** (live: the apex / www
redirect, robots.txt, the sitemap's size and hosts, every section address's status / title / canonical). QA: the scratchpad's
`routes/qa-routes.cjs` (`PHONE=1` = iPhone 13; build with `routes/fake-props.cjs` + `PROPS_SNAPSHOT=1 SITE_ORIGIN=http://127.0.0.1:4799`).

**A property keeps its own head (2026-11-30 — Search Console: "דף חלופי עם תג קנוני תקין"):** the instant page `/p/<id>` is served
with its own canonical, but its script moves the address to `/properties/?p=<id>` and the app's `applyRouteMeta` then rewrote the
canonical and title to the properties section's — so the page Google rendered pointed at `/properties/` and every property was
dropped as an alternate of the list. Now, while a property is open, the head is the property's: `propertyHead(p, lang)`
(`lib/site-routes.js`, tested against `propertyMeta()`: canonical `/p/<id>`, the landing page's title) → `applyPropertyMeta()` in
`App.jsx` (the mount route effect leaves the head alone when the address has `?p=`; the `[selectedProp, lang]` effect sets it and
gives the section's head back when the window closes). `/properties/?p=<id>` and `/?p=<id>` therefore point at `/p/<id>` too.
**Published property pages are indexable** (`renderLanding`: `index, follow, max-image-preview:large` — they were `noindex, follow`
while listed in the sitemap); the crawler preview of a hidden / missing property stays `X-Robots-Tag: noindex`. Expected alternates
that need no fix: `/our-services/` → `/services/`, `/questions/` → `/faq/`, `/?lang=en` → `/en/`, any address with `utm_*` /
`fbclid`. Probe action **`canon`** (live: for two properties and the addresses around them, the canonical as served and as rendered
by Chromium, title, robots; `ok` = the rendered canonical is the property's own and nothing says noindex). QA: the scratchpad's
`canon/qa-canon.cjs`.
**An address the site doesn't have is never indexed as the homepage (2026-11-30):** Vercel's catch-all rewrite answers any path
with `index.html` (status 200, "index, follow", the home's canonical) — a soft 404. `isAppPath()` (`lib/site-routes.js`, tested)
lists what the SPA really answers (`/`, every section address with or without its slash, `/admin-panel` · `/dashboard`, `/privacy`,
`/accessibility`, `/newproperty` · `/sell`, `/book` · `/booking` · `/meet`, `/s/<code>` · `/sign/<token>`, `/p/<id>`); for anything
else `src/main.jsx` sets `noindex, follow` and drops the canonical (the visitor still sees the homepage). **Since 2026-12-27 an unknown
address is a real 404** (the office asked): the catch-all rewrite to `index.html` in `vercel.json` is one regular expression with the app's own
addresses, and everything that is neither a file nor in it gets `dist/404.html` with status 404 (`scripts/build-content.mjs`: Hebrew, the English page
inside it takes over under `/en/`; noindex, no canonical). **A new SPA route goes into `APP_PATHS`, that expression and the test** (they are compared in
`lib/site-routes.test.mjs`), or the address is a 404. Live: the site probe's `seo` action → `status codes`. Probe `canon` checks `/no-such-page-xyz/` (`ok` = noindex, no canonical). QA: `canon/qa-404.cjs`.

## SEO agent & AI-search visibility (admin "SEO וחשיפה", `/admin-panel/seo`)

(2026-12-05 — the office: "more exposure and more leads from everyone looking for plots and land in Israel; research and build an agent
that improves visibility on Google and every AI engine".) Research notes (competitors, queries, crawler rules) were gathered that day;
the conclusions live in the code below. **Nothing is guessed:** no keyword tool is connected (Supermetrics has no Google Ads account; its
Search Console link is the Kurkoos site only), so volumes read "לא נמדד" until Search Console is connected here.

| Piece | Where |
|---|---|
| Audit rules (pure, tested): `pageFacts()` (title, description, h1s, canonical, robots, hreflang, JSON-LD types, images, words, links, `spa`), `auditPage()` / `auditSite()` → issues P0–P3 with Hebrew + English reason and fix (`RULES`), `robotsAllows()` (the AI search bots in `AI_SEARCH_BOTS` must stay allowed), `siteScore()`, `diffRuns()`, `pageRow()`, `sitemapUrls()` | `lib/seo-audit.js` |
| The agent (GitHub Actions, daily 03:23 UTC; Sundays = weekly): robots / sitemap / llms, every sitemap page, every internal link it finds (4xx / 5xx and soft 404s — `isAppPath()` + the home canonical), the rules, `POST seo-report`, then IndexNow for new / changed addresses (first run: the whole sitemap); weekly also `seo-ai-check` per question and a `seo-gsc` snapshot. Logs counts only. `SITE=<url>` crawls another copy (QA) | `scripts/seo-agent.mjs`, `.github/workflows/seo-agent.yml` |
| API `/api/meta/seo-*` (`seo-report` key / admin · `seo-runs` admin · `seo-ai-check` · `seo-gsc`) — `indexNowList()` tested | `lib/seo-server.js` (routed from `api/meta.js`) |
| Storage: `seo_runs` (kind crawl / ai / gsc; RLS on, service key; pruned to 400 / 2000 / 200; applied 2026-12-05) | `server/seo-migration.sql` |
| Search Console (Search Analytics, `webmasters.readonly`, the GA4 service account — `signJwt` takes a scope now): totals vs the previous period, land queries (`LAND_RE`), near page one (position 8–20), low CTR, top queries / pages; no access → `{ setup }` with the service account's email | `lib/gsc.js` |
| AI visibility: Claude (`claude-opus-5-5`, `web_search_20260318`, effort low, `fallbacks: 'default'`) answers each tracked question like an AI assistant; `readAnswer()` records mentioned / cited / the other cited domains (with dynamic filtering the answer often has no citation indices, so a source the answer names by its address — a URL or a bare domain — counts as cited). ONE engine — the screen says so. Questions: `app_settings.seo_ai_queries` (editable) else `DEFAULT_AI_QUERIES` | `lib/seo-ai.js` |
| Google Analytics for SEO: `seoSpecs()` / `seoSummary()` / `seoReport()` (tested) — organic-search sessions per landing page vs the 28 days before, the search engines, AI-assistant referrers (`AI_SOURCES_RE`: chatgpt, perplexity, gemini, copilot, claude …) and the contacts (`CONVERSION_EVENTS`) from each; `GET /api/meta/seo-ga` (admin, 10-min cache), `POST { snapshot:true }` (the agent, weekly / `MODE=ga`) → `seo_runs` kind `ga`; shown first in the screen's "Google" view (live, else the newest snapshot). Supermetrics' trial ended 2026-06-16, so this is the way to read the property from here | `lib/ga4.js`, `lib/seo-server.js` |
| Keyword map (status live / draft / gap, target page, priority, lead potential) + link and mention opportunities + an outreach draft (never sent without approval) | `src/lib/seoPlan.js` |
| Lead sources: organic search / AI engines / paid / social / referral / direct from `crm_data.origin` (referrer, utm) and the landing page | `src/lib/seoLeads.js` (tested) |
| The screen: overview (score, P0–P1, broken links, response time, drafts, score history, fix-first, AI and Google summary), issues by rule, pages table, changes since the last run, Google, AI visibility (+ edit the questions), keywords, content for approval, links, site inquiries | `src/SeoTab.jsx` |

**robots.txt** (`public/robots.txt`, tested in `lib/seo-audit.test.mjs`): search and AI-answer crawlers (Googlebot, Bingbot, Applebot,
OAI-SearchBot, PerplexityBot, Claude-SearchBot, DuckAssistBot …), user-triggered fetchers (ChatGPT-User, Perplexity-User, Claude-User …)
and link previews in one group; training crawlers (GPTBot, ClaudeBot, CCBot, Google-Extended …) in their own group, allowed (Google-Extended
also decides Gemini answers — keep it allowed); **every named group repeats the private Disallow lines** (a named group ignores `*`).
IndexNow key: `/25588e4fb4230fc5a6c1a9e793bb63d9.txt` (public by design). FAQ rich results stopped showing in Google on 2026-05-07 — the
FAQPage JSON-LD stays (it describes the visible FAQ), but expect no rich result from it; Google ignores llms.txt (kept for other readers).
**Content drafts** (`content/drafts.mjs`): pages written for the land demand — plots for sale (the land listings drawn in the browser from
`/properties.json`), how to check building rights, agricultural vs building land (table), red flags in land-investment offers, ILA tenders vs
private land, what a plot's price is made of. Built at `/drafts/<hub>/<slug>/` with `noindex, nofollow` (+ the `X-Robots-Tag` header in
`vercel.json`, + `Disallow: /drafts/`), never in the sitemap, hubs or llms.txt; `dist/drafts/index.json` lists them for the screen. Links between
drafts use the final addresses and the build points them at the previews. **All six were published on 2026-12-05 with the office's approval** (`/services/land-for-sale/` + five guides; linked from the land brokerage / investment services, the due-diligence / rezoning / agricultural guides, the Sharon / Hod HaSharon / Central Israel areas and the app footer's "מגרשים למכירה"); `DRAFTS` is empty and the build still writes an empty `dist/drafts/index.json`. For the next draft: **publishing one = the office's approval**, then move its object to
`guides.mjs` / `services.mjs` (drop `draft` / `target` / `why`); the build fails if a slug is both published and a draft, and if a published
page links to a draft. **Fixed by the first crawl (2026-12-05):** the static first screen's "נכסים" / "לכל הנכסים" buttons were
`href="[object Object]"` (`${{propsHref}}` in `lib/home-page.js`, test added) and `/accessibility` (the SPA shell with the home canonical)
left the sitemap. The SPA section pages are not judged by HTML word count or their two h1s (the static layer is `aria-hidden`; `#root`'s
fallback h1 is what a screen reader gets). 53 long titles / 68 long descriptions stay P3 until Search Console shows their CTR — never rewrite
ranking titles without that evidence. **First Analytics snapshot (2026-12-05, 28 days):** organic search 51 sessions (56 before), 2 contacts; the Hebrew land money pages got ~0 of them (the English guides and glossary got most); AI assistants 3 sessions → 2 contacts (gemini, chatgpt). So every page of the app now links the land pages straight from the footer (`LAND_LINKS` in `App.jsx`, "קרקעות ומגרשים" / "Land & plots") — the homepage carries the most weight. **Eight more guides (2026-12-06, the office: "add and create more pages for exposure" = approval to publish):** the keyword map's gaps and the landowners' side — `undivided-land-musha` (קרקע במושע), `self-build-plot-checklist` (מגרש לבית פרטי), `buying-a-nahala` (נחלה במושב), `buying-land-in-israel-as-a-foreigner`, `betterment-levy-guide` (היטל השבחה — the 140 מ"ר exemption, 45 days to appeal), `how-to-sell-land`, `tabu-vs-ila-leasehold`, `combination-deal-for-landowners` — Hebrew + English in `content/guides.mjs`, linked from the land services, the Sharon / Hod HaSharon areas, the related glossary terms and guides; `src/lib/seoPlan.js` marks those keywords live. Legal / financial facts were checked against public sources that day (the 2011 Israel Lands Law amendment on foreigners — Israel Lands only, the Bank of Israel's 50% LTV for foreign residents, the consumer-protection disclosure for land not available for building, the levy's 45-day routes) and every page sends the reader to a lawyer / appraiser for their case. New pages' titles ≤ 60 and descriptions ≤ 160 characters.
**"אני מחפש חברה שמתמחה במכירה וקניה של קרקעות ומגרשים" (2027-01-01 — the office: "improve what the AI engines answer to this, go over the competitors, raise our rank"):**
measured that day: we weren't in the answer; Royalty, israel-lands, konekarka, Salor, Karkaland, A.B. Moreno and the land-il portal were, because their pages say the question's own words, and a search for "אפיק הנחל"
was read as the Yarkon stream. So `/services/land-brokerage/` (Google had almost never shown it, so no ranking was at risk) is now the page of that question: title and h1 "חברה … למכירה וקנייה של קרקעות ומגרשים", a facts table,
selling / buying, which kind of land company fits whom (table), how to check a land company, two reviews already on the site, and both questions in the FAQ. `/services/land-for-sale/` stays the page of the listings. The
Organization node (index.html, `orgNode()`) and llms.txt say the specialty and that the name isn't a stream (`disambiguatingDescription`). Tracked weekly: `q12`, `q13` (Search Console showed `q13` being asked as a whole sentence).
Never claim that the office buys land for itself, a number of deals or a licence number it hasn't given. Regulation 19 of the brokers' ethics regulations (in force 9.3.2025) asks for the broker's licence number in
marketing publications.
**The licence and the specialty everywhere (2027-01-01 — the office: "add it in more places; Israel's licence number is 005539"):** `lib/broker.js` holds the number (`LICENCE`, `licenceText()`, `licenceLine()`, `licenceNode()` = the founder's `hasCredential`);
it shows in every footer (app, content pages, glossary, 605, Isaacson), the property window and `/p/<id>`, the company and land pages, llms.txt. The homepage's Google title is "אפיק הנחל | חברה למכירה וקנייה של קרקעות ומגרשים" and its first FAQ is the question itself
(`content/home.json` + the FAQPage in `index.html`, keep the two the same); the H1 stays. Not in the ads' texts yet: `numberCheck()` would call it an invented number. **Building a project page copies the site's media first** (an old local copy deleted six floor plans of 605 in this build; restored).
**Render's monthly $7.25 isn't this site:** the office's Render account pays for another project, `flight-deal-intelligence` (Starter $7 + a disk $0.25, from Render's own mails); this site's server is on the free plan. Only the owner can stop it in Render.
**Google Business Profile:** the one managed from the owner's mailbox is "קבוצת קורקוס - Kurkoos Group" (same address and phone); none in the name of אפיק הנחל was found there or in search.
**Two land guides restored (2026-12-27):** `/guides/hod-hasharon-1202-land/` and `/guides/kfar-saba-ben-yehuda-north-land/` (dated planning status, #326) had been
deleted twice by feature branches squash-merged from an old base (#333, then #357 five minutes after #355 restored them). **Merge `origin/main` into a branch before
merging it, and read the PR's file list: a file the change never touched must not be in it.** **The rest of what #357 dropped is back (2026-12-27):** the guide `raanana-west-land` (+ a section telling it apart from the Israel Land Authority's
"רעננה מערב" plan, 5,535 units, approved March 2023); `content/search-snippets.mjs` (`SEARCH_SNIPPETS['<type>/<slug>/<lang>'] = { title?, desc }` changes only what
Google shows; the build fails on an unknown page or a wrong length; 13 of the 15 keep the titles written that morning, so only their descriptions came back);
the homepage's land section (`content/home.json` `landHub`, `LandHubSection` in `App.jsx`, the static layer, the content editor); `src/lib/gaEvent.js` (GA must never get
`session_start` or a parameter called source / medium / campaign from us: they overwrote every visit's traffic source; renamed `site_visit`, `site_source` …); Friday until 14:00
in the office-hours template and preset; and **full property pages** (`renderLanding(…, { area, related })`: breadcrumbs, facts, features, the whole description, other
properties, links — `lib/listing-links.js`; `hideAddress` keeps the street out; a search engine's renderer keeps this page and doesn't start the app).
Not restored, the office decides: the homepage's land title and H1 ("קרקעות, מגרשים ונדל״ן בשרון ובמרכז").
**A property page carries no homepage text (2026-12-27):** the pattern that emptied `#root` looked for the module script right after it, but Vite moves that script to the head,
so every live `/p/<id>` held the homepage's fallback text and a second h1. The test renders a built-like template too.
**How the site looks in Google (2026-12-06 — the office: "the icon must be much clearer, use our logo; the result's picture must be authentic, not generic"):** the favicon is the office's own AH mark (the logo it sent) rebuilt as a vector with a bold stroke (112 on the logo's 1932 grid, black on white, 8 % margin so Google's round crop never cuts it) — `public/favicon.svg`, `public/favicon.ico` (16 / 32 / 48), `public/img/favicon-{48,96,144}.png`, `icon-192` / `icon-512`, `apple-touch-icon`; `index.html` and the static pages (`scripts/build-content.mjs`) link the ico (48), svg, 96 and 192 (Google wants a multiple of 48 px). The share / result image is the founder's real portrait with the real logo: `public/img/og-home.jpg` (1200×630: logo · portrait in the centre square · name and line) and `og-square.jpg` (1200×1200, the portrait + "אפיק הנחל", for the square thumbnail) — `og:image` / `twitter:image`, `primaryImageOfPage` (an ImageObject, the square one) and `image` [square, wide] on the home's WebPage and the Organization; `content/site.mjs` `ogImage` and the property share fallback (`lib/share-page.js`) use `og-home.jpg`; `og-default.png` (the old dark "AH" card) is no longer referenced. The Organization `logo` is the real logo, `public/img/logo-afik-hanahal.png` (600×600, black on white); `og:site_name` = "אפיק הנחל" like the WebSite node. Rebuild them with the scratchpad's `seoimg/gen.cjs` (the logo's geometry in `seoimg/mark.cjs`). Google re-reads favicons and thumbnails on its own schedule (days to weeks).
**The live listings in the static pages (2026-12-25):** `lib/area-listings.js` (pure, tested; reads files, so build scripts only — never import
it into a function): at deploy `scripts/build-properties.mjs` writes each town's published properties (not sold / rented) into its area page
as plain links with photo and price (`<!--area-listings-->` in `scripts/build-content.mjs`, + `ItemList` JSON-LD; the Sharon and central pages
take the towns without one), the plots into `/services/land-for-sale/` (`#land-now`, the browser still refreshes it), a link from every
`/p/<id>` to its town's page (`renderLanding(…, { area })`), up to 10 photos per property in the sitemap (`image:image`), and an area page's
`lastmod` = its newest listing. No listings = no section. The SEO agent keeps each page's list (`li` in `pageRow()`): a property that joins or leaves is a change, sent to IndexNow.
**Search Console in one click (2026-12-25 — the office asked for Google's Search Console MCP, `searchconsole.googleapis.com/mcp`):** that address
works, but Google said it isn't an official server and will be taken down, so it is not in the repository; everything it reads comes from the
official API. "SEO וחשיפה" → Google → "חיבור Search Console" (`lib/gsc-connect.js`: the calendar's OAuth client and callback, state `.gsc.`, scope
`webmasters.readonly`, token in `app_settings.google_search_console`; disconnecting only forgets it, since revoking would also cut the calendar and
Drive) → `gscReport({ connect })` (`lib/gsc.js`): the site's property from the account's own list, else the service account; `setup.why` =
`no_site` · `expired` · `api_off` (with the link) · `login_error` (a stored login Google refused just now) in words. Nobody logged in = always "חיבור Search Console": the service account's own `api_off` is only `serviceApiOff` (it used to read "החשבון אושר" with "הפעלת ה-API", so the office thought it was connected). How the last login ended is `app_settings.google_search_console_try` (a code, no personal detail). The agent stores a snapshot every day; `MODE=gsc` (the workflow's `mode`) runs only that and logs counts, the state and the last attempt. New: the page behind each query, one query split over several pages, branded or not,
devices, and Google's AI answers (`scope: GENERATIVE_AI`; failed or identical to the whole site = "לא זמין").
**Google's MCP in the admin, "שאלו את גוגל" (2027-01-01, the office asked for it with a guide that is blocked in the cloud):** `/admin-panel/seo?view=ask`, `src/SeoAsk.jsx`: a question in plain words → `POST seo-ask` → `lib/seo-ask.js`
(`claude-sonnet-5-5`, effort low, feature `seo-ask`, ≤ 8 reads in ~50 s; numbers only from what it read) → the answer with the rows behind it. It reads through `lib/gsc-mcp.js`: Google's own address (`query`, `sites_list`, read only) with the office's
existing Search Console login; the MCP fails → the official API answers and the MCP rests 5 minutes (Google never announced it and may remove it, so **nothing may depend on it alone**). The property is set by the server, never by the model. The same
screen shows the three links measured live (`GET seo-mcp`: login · MCP · API). Live check, counts only: the SEO agent workflow with `mode` = `mcp`. QA: the scratchpad's `ask/shot.cjs`.
**The screen, redesigned (2027-01-02, the office's `/hallmark`; replaces the older description of its twelve tabs):** six places (`PLACES` in `src/SeoTab.jsx`): סקירה · סוכן הקידום · שאלו את גוגל · גוגל ו-AI (searches and pages, indexing, AI answers,
keywords) · בדיקת האתר (issues, pages, changes) · תוכן ופניות; the open view is in the address (`?view=`). **The overview** (`src/SeoOverview.jsx`): a question that opens in "שאלו את גוגל", the 28 days of Google search with a line per day (one
measure at a time, never two axes), **"מה כדאי לעשות עכשיו"** (every row counted from the data, hidden at 0, opens its own view), what the visits brought (Analytics) and the site check. Priorities are words (דחוף / חשוב / כדאי / קטן), never P0–P3. The
Google connection is one line under the question and opens by itself, on top, when something is wrong. **The long lists** are one table each, filtered, searched and sorted in place (`src/SeoLists.jsx`: Google's searches and pages, the keyword
map with what Google measured first, the AI answers grouped by mentioned or not + who appears instead); on a phone a row is a block with named numbers. Never stack tables one under another here. QA: the scratchpad's `ask/hm.cjs` (every view at 1440 / 1024 / 390 / 320, light and dark).
**"סוכן הקידום", and every number in words (2027-01-02 — the office: "an agent that promotes the site by itself 24/7 from the data; explain what every number says, so we can decide"):** `/admin-panel/seo?view=pilot` (`src/SeoPilot.jsx`), rules `lib/seo-pilot.js`,
engine `lib/seo-pilot-server.js` (both tested in `lib/seo-pilot.test.mjs`, a whole cycle with a table, pages and a writer in memory), state `app_settings.seo_pilot`, no table. One pass a day (Google's data is daily): the SEO agent workflow after its crawl, else `auto-tick` (`pilotDue()`).
**By itself:** ≤ 2 new Google titles + descriptions a week (pages seen ≥ 100 times and clicked less than half of what their place usually gets) and links from related pages to ≤ 3 pages Google doesn't show. **With approval:** new FAQ answers (`settings.answers: 'auto'` lets them go alone). **Never:** prices, property
pages, sections, the homepage, 605, new pages, paid links, pages of `SEARCH_SNIPPETS` before 2027-01-27 (`HOLD`), and a page whose `dateModified` is under a month old (someone just edited it). Words: Sonnet 5.5, feature `seo-pilot` (automatic, inside the daily cap), from the page's own text; `checkSnippet()` / `checkAnswer()` refuse a number the page doesn't say, a promise, a wrong length or language.
**How it reaches the site:** nothing is committed. `scripts/build-content.mjs` reads the row at every Vercel build (`lib/seo-live.js`; no database = the last deploy's `/seo-live.json`) and `applyLive()` puts it on the pages' data; what doesn't fit is left out, so it never fails a build (`PILOT_LIVE=<file>` tries one). The agent asks for a deploy at most once in 20 hours, a person's approval or undo once in 20 minutes; "live" only when the page itself shows it.
After 30 days `verdict()` compares Google's 28 days before and after: helped · no clear difference · did worse = the old title returns by itself. Every change has "לבטל". Recommendations (`recommend()`: agent / you / a site change) are counted from measured data; a weekly word to the office WhatsApp on Sunday, text only. Live, counts only: the workflow's `mode` = `pilot-dry` / `pilot`.
**Numbers:** `lib/seo-explain.js` (tested) says for each figure what it is, what this value means (and when a change may be chance) and what moves it; `src/SeoFigures.jsx` `Figures` draws it: one explanation is always open under the row, a press on a number opens its own. A new figure on these screens gets a line there, he + en. Nobody can promise first place: the screen says so.
**Indexing, page by page (2026-12-27 — the office: "index every page of the site and add the pages that aren't indexed"):** Google has no API that
adds an ordinary page to its index (the Indexing API is for job ads / live streams), so: `lib/index-status.js` (tested) asks Search Console's URL
Inspection API about every address of the last crawl (`runIndexCheck()`: new ones first, not indexed again after 2 days, indexed after 14; 40 s a pass,
2,000 a day) and hands Google the sitemap weekly (`sitemaps.submit` — why the login's scope is `webmasters`, not read-only); state
`app_settings.seo_index`; `GET / POST seo-index`. The screen's "אינדוקס" tab (`src/SeoIndex.jsx`, `?view=index`): counts (unchecked is never "not
indexed"), "לבקש מגוגל היום" = the 10 most valuable addresses (`worth()`) with a link to that address in Search Console (works before the connection;
remembered as asked for 14 days), every page with its state. The agent runs it daily; `mode` = `index` also sends the whole sitemap to IndexNow.
**"מפת האתר" `/sitemap/` · `/en/sitemap/`** (`scripts/build-content.mjs`, the properties added by `build-properties.mjs`) links to every page and is
linked from every footer; the content pages' footer also links the process / reviews / contact sections (they had one inbound link).
**The first real answer from Google (2026-12-27, the office's Search Console connected):** 198 addresses — 97 indexed, 56 unknown, 20 found and not crawled,
25 held under the bare domain (`moved` — `isMoved()`; the apex answers 308 and the canonicals are www, only the recrawl is missing). The sitemap had
never been handed to Google. **Sitemap dates are true or Google ignores them** (`lib/sitemap-dates.js`, tested): never `TODAY`; a content page = its `updated`,
not before `MOVED` (2026-11-18, the move to www); section pages = `SECTIONS` (bump it when `content/home.json` really changes); a property = its own
time (`dayOf()` reads milliseconds: `Date.parse` on them is NaN, which stamped every property "today"). `mode=index` lists every missing address in its log.
**The searches near page one (2026-12-27 — the office: "improve the 19 searches close to the first page"):** 14 pages got a clearer title, a direct answer to the
exact search (tables, steps, FAQ, both languages) and `updated`: glossary (`t.more` = extra sections, a term's own `updated`), three guides, Ra'anana and Ramat
HaSharon. Checked that day: TAMA 38 expired for good on 18.5.2026, replacement plans approved in Ra'anana, Kfar Saba and others — update `tama-38`, `urban-renewal`
and `raanana` together. Baseline positions (28 days to 25.12): פנטהאוז 10.1 · tabu 12.8 · דמי תיווך 15.6 · בלעדיות 9.5 · דירות ברעננה 8.4 · בתים למכירה ברמת השרון 9.4
· sell property in israel 15.0 · tama 38 11.5. Compare after about a month; don't rewrite these titles again before that. **Reading the queries here:** the log
is public, so `mode=gsc` + `seal=<RSA public key>` prints them sealed (`lib/seal.js`).
**Published 2026-12-27 with the office's approval:** `/areas/netanya/` (`AREA_TOWNS.netanya`: a Netanya listing now appears there and its property page links to it) and
`/guides/documents-to-sell-property/`; `DRAFTS` is empty.
**"מאחורי הקלעים" (2026-12-25 — the office: "more data, so it is easy to understand what happens behind the scenes"):** `/admin-panel/behind`,
`src/BehindTab.jsx` ← `GET /api/meta/ops` (`lib/ops-server.js`, counts only, 45 s cache; rules `lib/ops.js`, tested): what needs a person, today /
yesterday / 7 days, every background job's last run (`JOBS`, each with its own late limit), AI cost against the caps by day and by feature,
Supabase database and files, SEO, the latest events; the home's system card shows the top of it. The jobs without a trace of their own write
`app_settings` `ops_beat:tick | panel | daily` (`beat()`). A read that failed is null → "—" / "לא זמין", never 0. Live check, counts only: the
Lead tick workflow's `connections` = `ops`. QA: the scratchpad's `behind/data.mjs` + `behind/shot.cjs` (`W`, `DARK=1`).
**Setup left to the office:** Search Console → "חיבור Search Console" in the admin (or: the property → Users and permissions → add the GA4
service account's email, Restricted); Bing Webmaster Tools (verify, submit the sitemap); Google Business Profile. QA: the scratchpad's
`seo/serve-and-crawl.mjs` (the agent against a local build, twice — the diff) and `seo/qa-tab.cjs` (the screen, 1440 + iPhone 13, every view).

## WhatsApp automations (admin tab "אוטומציות")

Ready-made WhatsApp messages for every lead, sent through Green API (`WA_GREENAPI_INSTANCE` / `WA_GREENAPI_TOKEN` in Vercel):

| Piece | Where |
|---|---|
| Templates (Hebrew + English), placeholders, quiet hours, reply detection — shared by server and browser | `lib/automations-shared.js` |
| Engine: welcome on new lead, stage-change messages, no-reply sequence, reply intent, re-engagement, send log | `lib/automations.js` |
| API (`/api/meta/auto-*`: config, run, send, skip, optout, test, log, leads, status) | `api/meta.js` → `handleAutomations` |
| Admin tab shell: Today (approvals + upcoming), Rules, Log, System status drawer | `src/AutomationsTab.jsx` (+ `src/AutomationsApi.jsx` for the eager API/prompt) |
| Templates tab (library, full-screen editor with phone preview, starters, safe delete) | `src/TemplateStudio.jsx` |
| Sending hours tab (presets, week editor with 30-min handles) · no-reply timeline | `src/WeekSchedule.jsx` · `src/SequenceBuilder.jsx` |
| Bulk sends (server-side jobs, 3-step wizard, schedule / send now) | `src/CampaignsTab.jsx` |
| UI kit (tokens, buttons, dialogs, popovers, toasts) · WhatsApp formatting | `src/automationsUI.jsx` · `src/waFormat.jsx` |
| DB tables `app_settings`, `automation_log` | `server/automations-migration.sql` |

Every rule has a mode: `off` · `suggest` (waits in the approval queue, sent with one click) · `auto`. Hooks: `api/contacts.js`
POST → `onLeadCreated` (welcome), PATCH with a new `leadStatus` → `onStageChanged`; the admin panel calls `auto-run` every
5 minutes while open, and `api/cron/warm.js` runs it daily. Per-lead state is `contacts.crm_data.auto` (sent / skipped /
optOut / intent / stageAt). Automations only touch leads, replies and stage changes after `config.installedAt`, and a lead
who replied "no thanks" gets nothing more. Leads from the English site (`crm_data.origin.lang = 'en'`) get the English text.
Keep every template bilingual (`he` + `en`, `he_title` + `en_title`).

**Automatic only to a lead nobody wrote to** (2026-11-06, the office's rule): once a person sent the lead a message — on the
office phone, from the chats tab / Lead Center / inbox, a bulk send — the automations send that lead nothing more (welcome, no-reply
steps, stage messages, re-engagement, reply answers); the approval queue may still offer them (a person decides). One rule,
`manualContact({ auto, lastOut, lastPhoneOut })` (`lib/automations-shared.js`, tested in `lib/manual-contact.test.mjs`): a message
written on the phone (`wa_messages.by_api = false`), `auto.manualAt` (stamped by `markManual()` after every panel send —
`chat-send`, `chat-send-files`, `messages`, `lead-welcome`), a successful `auto.log` entry by anyone but `auto` / `cron` / `external`,
or our newest chat message with no automatic send within 3 min of it. Applied in the run loop (`autoSend` and the auto-mode schedule
skip such a lead; `stats.manual` counts them), `onLeadCreated` and the Meta welcome (`welcomeExternalLead` without `force`: a
number we already wrote to in the last 35 days gets no automatic welcome — `chatOutFor()`), and `onStageChanged`. **The
automatic welcome asks when to talk:** `welcome` / `welcome_prop` end with "מתי נוח לכם שנדבר, היום או מחר?" ("When would be a good
time to talk, today or tomorrow?"), so the reply that names a time becomes a follow-up task by itself (`askedForTime()` → the
callback rule). A template the office edited in the database (a project's own welcome) keeps its own wording.
**Kurkoos Group site leads** get it too (2026-11-24): the Kurkoos site (kurkoos-group `server/_lead-welcome.js`) calls
`POST /api/meta/kurkoos-lead {id, name, phone, topic}` for each new form lead it saved; `handleKurkoosLead` checks the shared
token (`KURKOOS_FINANCE_HOOK_TOKEN`, the one the finance WhatsApp forward already uses) and calls `welcomeExternalLead(…, {
source: 'kurkoos', text })` with the wording of `lib/kurkoos-welcome.js` ("…באתר של קבוצת קורקוס לגבי <נושא>. מתי נוח לכם
שנדבר, היום או מחר?"), so the same switch, the same "nobody wrote to them" rule and `automation_log` as `kurkoos:<id>` apply.
**The other way** (2026-12-27, `lib/kurkoos-bridge.js`, tested): whoever writes from a WhatsApp button of the Kurkoos site becomes a
lead on that site's board, with the buttons they tap (`onKurkoosLead` → `POST /api/wa-lead` there); no other chat leaves. The Kurkoos
admin asks for Google reviews through this line: `kurkoos-send` (one text, stored like every message, never to a lead who opted out)
and `kurkoos-replies` (who answered and who wrote "הסר", without the words). Its queue, pace and hours are in kurkoos-group `server/reviews.js`.
The summaries of the Kurkoos academy's lessons go out from this office's Gmail: `kurkoos-mail` (`lib/kurkoos-mail.js`, the account of the lead mails): one
address, a subject "סיכום שיעור N", one real PDF and nothing else. An unclear end is said as `maybe` and is never sent again by itself.
**Meta Lead Ads leads** (`meta_leads`, admin "Lead Center") get the same welcome: the webhook (`/api/meta/webhook`, page
event `leadgen`) and every sync call `welcomeMetaLead` → `Auto.welcomeExternalLead` (tested in `lib/automations-welcome.test.mjs`):
the welcome template and on/off switch, sent from the office WhatsApp through Green API, logged in `automation_log` as
`meta:<id>`, `wa_sent` + the thread row on success (the old path tried the Meta Cloud API number first). Safety net for a missed
webhook: `auto-run` (panel, every 5 min) and `auto-tick` sync the last 6 hours of leads, the daily cron runs a full sync — all
idempotent (an INSERT on `leadgen_id` decides "new"). `GET /api/meta/connect[?account=<ad account>][&fix=1]` (admin) checks the
whole chain without exposing secrets: Meta token, pages, each page's `leadgen` subscription (`fix=1` subscribes it), lead
forms and the newest lead on Meta vs in the table, the ad account and its campaigns, Green API state + number, the welcome
rule. Probe action `connect` / `connect-fix` (workflow input `account`). There is no SMS provider — "message" means WhatsApp.
`?quick=1` (token + the configured pages' subscription only) feeds the admin home tile "לידים מפייסבוק (Meta)" and the daily
cron's `metaWatch` (one WhatsApp to the office a day while the token is dead — a password change killed it silently in June 2026).
The token is `META_SYSTEM_USER_TOKEN` in Vercel (a System User token from business.facebook.com → System users, with the page and
the ad account assigned; scopes `leads_retrieval`, `pages_manage_metadata`, `pages_show_list`, `pages_read_engagement`,
`ads_read`); after replacing it, run `connect-fix` so the page is subscribed to `leadgen`. `fix=1` only touches the office's pages (`META_PAGE_IDS`);
`unsub=<ids>` removes other pages from the app, and the webhook ignores leads from any page that isn't ours. A sync welcomes and
announces only leads ≤ 24 h old; older ones the webhook missed are saved quietly (`savedQuietly`). Probe action `meta-sync`.
Every webhook delivery is recorded in `app_settings` (`meta_webhook_log`: `last`, `count`, last 20 events) and reported by
`/connect` (`webhook`; `?quick=1&green=1` also returns `green` state/number and the `welcome` rule), so a webhook that stopped
arriving is visible. `.github/workflows/lead-tick.yml` calls `auto-tick` every 15 minutes (it was 5 — each run reads the whole lead
list; the webhook and the site's form welcome a lead at once, the tick is the safety net and the no-reply clock; the repo is
public: the log prints counts only), so a lead is welcomed even with the panel closed and the webhook down. The open panel's own
`auto-run` refreshes the approval queue every 15 minutes (was 5).
**Lead Center** (`src/MetaLeadsTab.jsx`, admin "מרכז לידים"): **Polish (2026-12-17 — the office: "keep improving the Lead Center"):** Meta's slug answers read as words everywhere
(`prettyAnswerValue()` turns "4_חדרים" / "3-4_מיליון" into "4 חדרים" / "3-4 מיליון", and `metaFormAnswers()` moves a flipped leading "?" to
the end of the question — tested), so the form card, the details, the history and the emails no longer show underscores; `fmtPhone()` formats
a local number too (it formatted only 972…: "0528017210" → 052-801-7210, landlines 03-700-1234); the lead header's primary action is
**"התקשר 052-801-7210"** (`tel:`), WhatsApp next to it, "כרטיס ליד" a secondary button; on a phone the header is two rows (title + sync / Pipeline
as icons, the numbers one sideways row — the connection pills move to the list). The chats list's stage chip is 28 px on a touch screen
(`.stg-chipbtn`, `STAGE_CSS`). QA: the scratchpad's `lc2/shot.cjs` (`W`, `SEL=1`, `DARK=1`: Meta-lead fixture). connection dots (Meta / WhatsApp / welcome rule), KPIs, a list
grouped by day (campaigns by their short name, a "קיבלו הודעה / טרם נשלחה הודעה" chip; Meta's testing-tool leads hidden by default;
search matches a phone typed any way), an overview (needs attention, leads by campaign, connection health) and a lead page: a bar
(call / chats tab / CRM, status) over **the WhatsApp conversation** (`src/LeadConversation.jsx`, the chats tab's look from
`src/waShared.jsx`): the number's real history (`chat-history`, conditional, every 8 s while visible) merged with the
`meta_messages` log (`mergeConversation()`), drawn like WhatsApp Web (header with the lead's avatar and round icon buttons,
tailed bubbles with the time tucked into the last line, the 59 px header / 62 px footer, WhatsApp's own colors in light and
dark), and a composer whose **quick replies** (⚡, or "/" at the start of the box — WhatsApp Business style: a window above the
composer with search, a section per category, ↑ / ↓ / Enter / Esc, "★ automation" and "sent ✓" badges, ✏️ per row; groups from
`templateOptions()`, rendered for `templateLead()` = the Meta lead, or its CRM copy from the admin's `leads`; עב / EN) fill the
box; a reply-style bar above the box names the template it came from (edited?), with ✏️ and ✕. While nothing was sent the welcome group comes first
and the box **starts with the automation's welcome** (★), the button reads "שלח הודעת פתיחה" and that first send goes
→ `POST /api/meta/lead-welcome {id, text, templateId}` → `welcomeExternalLead(…, { force: true, text, templateId })` (counts as the
welcome: `wa_sent`, `automation_log`, `by: 'manual'`), and a composer → `POST /api/meta/messages` (502 carries `quota`). A refusal
reads as words (`sendErrorText()`; the 466 quota also shows a banner with the upgrade link), never raw JSON. Next to it: welcome
status, details + form answers, notes (save state shown). The selection is an id (`selectedId`), so polls / Realtime keep the open
lead fresh. **Speed:** the lead list is kept for the session (`sessionStorage.afik_lc_leads_v1` with its ETag) and drawn at once, the read only refreshes it; the WhatsApp history of every chat opened in the session (Green's `getChatHistory` takes ~4 s) is kept in `LeadConversation.jsx` (`HIST`, `sessionStorage.afik_lc_hist_v1`, newest 30) so a lead opened again shows its conversation at once (re-checked conditionally in the background), and hovering a list row for 220 ms prefetches it (`prefetchHistory`) — a hovered lead opens in ~0.1 s. **Resizable like an editor** (`src/Splitter.jsx`, axis x / y: pointer capture, only a DOM style changes while dragging,
committed on release; arrows / Shift / Home / End, double-click or Enter resets): the edge between the list and the lead and
between the conversation and the details (`--lc-list` / `--lc-aside`; the lead keeps ≥ 460 px, the chat ≥ 380 px), the header's
bottom edge (one compact row — title, connection pills, KPI chips, sync, Pipeline — dragged up it folds away and the
conversation grows), and the composer's top edge (a taller writing box, `localStorage.afik_lcv_dock_v1`). Sizes are kept in
`localStorage.afik_lc_layout_v1` (`list`, `aside`, `head`); ⤢ in the conversation header puts it on the whole screen (Esc back).
**The admin opens on the Lead Center** (the default tab; `/admin-panel/overview` is the dashboard home). In the in-site modal
this screen folds the title and the row of tabs into one slim bar (a "מסך" dropdown, "כל המסכים ▾", theme, close; ▴ folds the
row back; `localStorage.afik_admin_tabs_open`). A lead whose WhatsApp chat already has our messages (sent from the chats tab, say) is marked
`wa_sent` (`onActivity` → PATCH `{ wa_sent: true }`, the only value the API accepts). **"כרטיס ליד"** (lead bar, and the person icon in the conversation header — still there when the bar is folded) opens the
CRM lead card over the Lead Center (`onOpenCard` → the admin's `ensureCrmCopy` → `LeadCardWithStages` from `LeadsBoard.jsx`,
lazy). **The chat grows:** the edge under the lead bar drags up (the bar folds to 0, `layout.bar`; double-click brings it back),
the layout key is `afik_lc_layout_v2` (list 320 / details 290 by default, so the conversation opens bigger), and the form card
on top of every conversation (`LeadFormCard`, `src/waShared.jsx`) is folded to one line (its answers in short) until opened —
`localStorage.afik_formcard_open`. **Renaming a lead:** a click on the name (list row or lead header) opens an inline editor with "+ הוספת הפרויקט: <short campaign>"
(appends ` · זרובבל 15`, so the chats show where the lead belongs) → `PATCH /api/meta/leads {id, name}` renames `meta_leads`, the CRM
copy (`findMirror`) and resets the chats' name cache; `onLeadRenamed` updates the admin's `leads` at once. **The other way round is the same name too:** a rename on the leads board / lead card (`updateLead` → `PATCH /api/contacts {name}`) writes the `name` column and `crm_data.name` and, for a Meta lead's copy (`crm_data.metaLeadId`), `meta_leads.name`; the open Lead Center updates at once (`afik:lead-renamed` window event, then Realtime). A Lead Center rename also writes the copy's `crm_data.name` (the board reads crm_data over the columns, so an old one used to win). **The project in the name from the leads tab too:** the lead card's name field has "+ הוספת הפרויקט: <project>" / "הסרת שם
הפרויקט" (`leadProject()` = the Meta campaign's short name, else the listing; `toggleProjectInName()` in `src/lib/leadFields.js`,
tested) and the board's bulk bar has "+ הפרויקט בשם" for every selected lead — both go through `updateLead`, so the Lead Center, the
chats and `meta_leads` follow. A name that already carries the project drops the "(campaign)" after it (`leadCampaignTag()`). **The office
phone's WhatsApp contacts follow, both ways** (2026-11-01, `lib/wa-book.js`, tested): every rename (board / lead card →
`PATCH /api/contacts`, the Lead Center → `PATCH /api/meta/leads`, the chats header's `ChatNameEdit` in `src/ChatLeadTools.jsx`
— a click on the name, "+ הוספת הפרויקט", a chat that isn't a lead → `chat-contact-name`) writes the contact with Green's
`editContact` (else `addContact`, `saveInAddressbook`), and `syncBookNames()` (`lib/automations.js`, in `auto-tick` /
`auto-run`, or `POST chat-book-sync`) compares the phone's `getContacts` names with the last ones seen
(`app_settings.wa_book_names`, by the last 9 digits): a name changed on the phone renames the lead (`contacts` name +
`crm_data.name`, `meta_leads`); the first look only records, our own writes update the baseline so they never bounce. **Pipeline stage from the chat:** the lead header's "שלב בפייפליין" menu (`PIPELINE` in `MetaLeadsTab.jsx`,
the office's renamed stage names through `stageLabels`; the menu is a portal with a fixed position (`.lc-stage-menu--float`) — the lead bar is `overflow:hidden` and used to clip it, and the quick-replies window is capped to the conversation's height, `qMax`) moves the lead's CRM copy through `onCrmStage` → the admin's
`updateLeadStatus` (stage log, nurture follow-up, stage automations — the same as dragging on the board); a lead not in the CRM
yet is copied there first (`lead-to-crm`). **The status chips and the pipeline stage are one thing** (2026-11-15 — "נוצר קשר" used to sit next to "לא רלוונטי"; the office:
"if I set the status to נוצר קשר, change the stage by itself, the same for interested / a meeting"): `lib/lead-status-sync.js`
(tested). A chip moves the stage (`stageForStatus()`): חדש → new, נוצר קשר → contacted, נקבעה שיחה → meeting — never backwards
(a lead at מתעניין / במו"מ that already fits the chip stays); "סגור" moves nothing and opens the stage menu (a deal or not
relevant — `needsStagePick()`). A stage moved anywhere — the Lead Center's menu, the board, the lead card, the chats — sets the
chip (`statusForStage()`: contacted · discovery · lost · nurture → נוצר קשר, meeting · negotiating → נקבעה שיחה, won · irrelevant →
סגור) through `PATCH /api/contacts` on the copy's `meta_leads` row (`metaStatus` in the answer). QA: the scratchpad's
`mob/qa-status.cjs` (1440 + 390). A detail pane too narrow for both (and every phone) shows one pane at a time ("שיחה" / "פרטים והערות"); phones get a compact
bar (status as a dropdown, CRM in the details). Pure helpers: `src/lib/leadConversation.js` (tested). **The quick-replies window fills the pane** (2026-11-08 — the office kept scrolling to read the templates): `.lcv-quick` is as tall as the
whole conversation pane above the message box (`qMax` = the pane − the composer, over the chat's header and the form card; it was
capped at 440 px — three templates), every row shows two lines of its message (the selected one up to six), and when the pane is
≥ 720 px wide (`qWide`) the window is two columns: the list (one line per row) and **the whole message of the selected template as
a WhatsApp bubble** (its picture too, ✏️, "הכנסה לתיבה") — `.lcv-qprev`. A dragged composer height (`afik_lcv_dock_v1`) never takes
more than 34 % of the pane. QA: the scratchpad's `tq/qa-tq.cjs` (`WIDE=1` = the lead card's chat tab with the side chat hidden).
**A template in the box is readable (2026-12-17 — the office: "I pick a template and want to see the field clearly"; on a 1387 × 618
laptop the lead card's message box showed one line and pushed its buttons out of the card):** `LeadConversation`'s box grows with its
text up to ~45 % of the pane and a message put in from a template opens at least 4 lines tall; a dragged composer height is a
**minimum**, never a cap (`minHeight`, the Splitter sets it too); the composer's room is measured (`dockCap` = from the top of the
messages to the bottom of the pane, less ~56 px, a ResizeObserver) and inside it the text box shrinks first — the template line and the
buttons row are `flex: none`, so they never leave the card; the template's picture is a small chip in the template line
(`.lcv-imgchip`: thumb, "תמונה מהתבנית", ✕) instead of a row of its own; **"הגדלה"** in the buttons row makes the box ~70 % of the pane
(`bigBox`). The lead card's stage picker is slimmer on a short window (`max-height: 780px`). QA: the scratchpad's `cmp/qa.cjs` (`W` / `H`,
`DOCK=140` = a stored dragged height).
**Booking link button:** both message boxes (`ChatComposer` in the chats, `LeadConversation` in the Lead Center / lead card)
have "קישור לשיחה" (calendar icon): puts "אפשר לבחור כאן שעה נוחה לשיחה קצרה: https://www.afikhanahal.co.il/book?ref=wa" at the
cursor — in the language of what is in the box (`&lang=en` in English), never twice (`src/lib/bookingLink.js`, tested). **History per contact:** the aside's "היסטוריה ופרטים שהשאירו" card (`src/lib/leadHistory.js` `leadHistory()` / `crmLeadFor()`, tested): every Meta inquiry from the same phone with its form answers, the CRM copy's website / booking inquiry, booked calls, stage changes, notes and automatic sends, newest first (8, then "הצג הכל"). **Form card on top of the conversation:** both chat views (the Lead Center's `LeadConversation` and the chats tab) open with "הפרטים שהשאירו במודעה / באתר" — the campaign's short name, form, time, **the name as the lead typed it** ("השם שהשאירו בטופס": `raw_fields` full / first + last name, else `crm_data.originalName` — set on every CRM copy by `contactFromMetaLead()` and back-filled for all existing copies on 2026-10-19; both rename paths also save it before the first rename; also shown as "שם בטופס" in the Lead Center's details and as "השם בטופס" under the name in the lead card) and every answer the lead left (`leadFormCard()` in `src/lib/leadHistory.js`, tested; `LeadFormCard` in `src/waShared.jsx`), like Meta's own inbox.
**Campaigns, the office's way** (2026-11-18 — "let me pick campaigns and merge them, or change them in the Lead Center"): the Lead
Center's "ניהול קמפיינים" window (`src/CampaignManager.jsx` — the ✎ next to the campaign filter, the filter's last row, and "מיזוג ושינוי
שם" on the "לידים לפי קמפיין" card): every campaign as one row by its display name (counts, 30 days, newest lead, the Meta campaigns
inside it, folded), checkboxes → **"מיזוג"** (pick one of the names or type one), ✎ rename (Enter / Esc; "יאוחד עם…" when the name
is taken), ↶ back to Meta's name, ✕ takes one Meta campaign out of a merge, archive (folds the campaign to the end of the filter and the
window — its leads stay everywhere), the funnel filters the list to it; every change at once with "בטל" for 8 s
(`invertCampaignOps()`). Rules in `lib/campaign-groups.js` (tested): `{ names: { raw campaign / form → name }, archived: [name] }`
in `app_settings.lead_campaign_names`, `GET / POST /api/meta/campaign-names { ops }` (`map` raws → name, '' = back; `archive`), each op
safe to repeat; the browser store is `src/lib/campaignNamesStore.js` (optimistic, sessionStorage, re-read on focus after a minute).
`campaignLabel()` is what the Lead Center (list rows, filter, lead header, "+ הוספת הפרויקט", the by-campaign card) and its Pipeline
(`MetaKanban`, `campOf`) show; Meta's own names, the leads board's campaign tag and `{property}` in messages don't change (a lead's
project — "פרויקטים" — decides those). QA: the scratchpad's `camp/qa-camp.cjs` (`PHONE=1` = iPhone 13).
**A campaign's leads emailed to more people** (2026-11-22 — the office: "every lead from the Henrietta Szold campaign goes to this
email too"): `lib/lead-email-routes.js` (tested) — routes `{ id, match, to: [emails], on }` in `app_settings.lead_email_routes` (the
addresses live only there, never in the repository); a new Meta lead whose campaign / form name, or the office's name for the campaign
(`lead_campaign_names`), contains `match` (quotes, dashes, # and case ignored — `normCampaign()`) gets the office's new-lead email
(`sendMetaLeadEmail` in `api/meta.js`, the webhook and the ≤ 24 h sync) with the route's addresses as **Bcc** (`leadEmailExtras()`, read
once a minute; the office's own address is never repeated). `GET / POST /api/meta/lead-email-routes { routes }` (admin), `POST { test:
<route id> }` sends one "[בדיקה]" sample to that route's addresses only. Set 2026-11-22: "הנרייטה סאלד" → one address (any campaign whose
name contains it, the new ones too).
**Every Meta lead is also in the CRM** (`lib/meta-crm.js`, tested): the webhook and every sync copy a new lead into `contacts`
(source `meta`, `crm_data.metaLeadId`, form answers in `message` / `crm_data.formAnswers`, phone as 05X…), so it shows in "לידים" and
in the bulk-send audience. The welcome stays with the Meta pipeline (`crm_data.auto` marks it sent / skipped, the CRM never sends a
second one); a lead saved late (or backfilled) is also marked past the no-reply follow-ups. Test leads, archived leads and leads
without phone or email are not copied. `POST /api/meta/crm-sync` (admin; daily cron; probe action `crm-sync`) copies whatever is
missing; the Lead Center's CRM button calls `POST /api/meta/lead-to-crm {id}`. The admin drops its old browser-only `meta_<id>` copies. **The full sync on opening the panel refreshes the leads this browser already holds** (`syncLeadsFromServer` in `AdminPanel.jsx`; it used to add new leads only, so a server-side rename or state never reached the board until storage was cleared); after that **nothing is polled**: the database announces every change itself (**change bus**, `src/lib/syncBus.js` + `server/sync-bus-migration.sql`: triggers on `contacts` / `meta_leads` / `seller_submissions` → `realtime.send()` on the public Realtime channel `afik-sync` with `{ t: table, id, op }` only — never a name, phone or note) and the open screens fetch just the change: the leads board (debounced 0.8 s), the Lead Center's list (conditional re-read) and the intake badge; a change announced while the window is hidden is fetched when it comes back; a slow 3-minute check runs only while the bus is down (`busUp()`). The fetch is incremental: **new or changed** leads — `contacts.updated_at` (a trigger bumps it on every update; `server/contacts-updated-at-migration.sql`, applied 2026-10-23) → `GET /api/contacts?since=<newest created_at>&changed=<newest updated_at>` (`or=(created_at.gt…,updated_at.gt…)`; cursors `localStorage.afik_leads_since` / `afik_leads_changed`). A note, a rename or a follow-up written on another screen, device or by the server reaches every open screen in about a second; a lead edited on this screen in the last 20 s isn't overwritten by an older server copy (`localEdits`).
**One name everywhere:** **Lead names are saved in Hebrew** (2026-10-24): a Latin name ("Ronen Cohen") is written in Hebrew when the lead
arrives — the Meta webhook and sync (`meta_leads.name`), website forms (`api/contacts.js`) and bookings — by `hebrewFullName()`
(`lib/hebrew-names.js`, tested: ~450 first names, Israeli surnames, then transliteration with final letters; an email, a test
lead or junk stays as typed; a surname typed first is put after the first name — `nameOrder()`: "Bechar Eddie" → "אדי בכר"; a
Hebrew name too, when it is clear — `heNameOrder()`: the first word reads as a surname (a known one or -וביץ / -סקי / -שטיין /
-ברג / -מן / -גר …) and the last is a known first name: "ליבוביץ סופי" → "סופי ליבוביץ" (the typed order stays in
`originalName`; the 3 existing ones were fixed on 2026-10-26); "אידית מאיר" stays — many surnames are first names too). **More first-name spellings (2026-11-06 — "Tamy" came out "טמי"):** the list knows the y / double-letter forms (Tamy · Tammy → תמי,
Ofri → עופרי, Omry → עומרי, Iddo → עידו, Tehila → תהילה, Tova → טובה, Mihal → מיכל, Netta → נטע, Karen → קרן, Suzanne → סוזן …). A new
wrong first name = add it to `MORE_FIRST` in `lib/hebrew-names.js` and to the test "common spellings the list used to miss". Never put a
real lead's surname or full name in the repository (it is public); a surname the list doesn't know is left to Claude's proofread. Every
template greets with `givenName()` (`lib/hebrew-names.js`, tested), so "{name}" is the first name either way. **A name
no list knows is proofread by Claude before it is saved** (2026-10-25, `lib/name-proof.js` `properHebrewName()`, tested: the Meta
webhook, a new lead in the sync, website forms; `claude-opus-5-5`, effort low, structured output, 8 s cap; only a confident,
Hebrew-letters-only answer is taken — anything else keeps the list-based spelling, so a lead is never held up; "Bechar" used to become
"בחר" letter by letter). The name as typed stays in `raw_fields` / `crm_data.originalName`, and an English message greets
with it (`renderTemplate`). The existing leads were converted on 2026-10-24 (164 contacts, 178 Meta leads). **Safety net:** `auto-tick` (every 15 min) and the panel's `auto-run` also convert any lead of the last 72 h still named in Latin, in both tables (`lib/hebrew-lead-names.js` `hebrewizeRecentNames()`, tested — `crm_data.originalName` keeps the typed name). every screen shows the lead's current name from the admin's `leads` (kept fresh by the change bus) over a
copy it got earlier — "היום" in the automations (queue rows and the schedule; a message not edited by hand is re-rendered with the
new name), the automations log, the meetings tab (`BookingAdminTab` gets `leads`, a call shows its lead's name via `leadId`), the
chats (lead name over the WhatsApp name) and the Lead Center (the server renames `meta_leads` too).
**Every lead's Hebrew name in the office phone's WhatsApp (2026-12-06 — the office: "every name that comes in as a lead is saved in
proper Hebrew in WhatsApp too; every lead that writes on WhatsApp is in the system in proper Hebrew; double-check it"):**
`lib/lead-contact-sync.js` (tested in `lib/lead-contact-sync.test.mjs` with a fake database and a fake WhatsApp). A lead from an ad, the
site, a booking or by hand used to get its Hebrew name in the CRM only — the phone's contacts followed only a rename or a WhatsApp-born
lead. Now `auto-tick` / `auto-run` run `hebrewThenWhatsApp()` (`api/meta.js`): first `hebrewizeRecentNames()`, then
`syncLeadContacts()` — every lead created / changed in the last 72 h, one `getContacts` of the phone (`Auto.phoneBook()`), and
`contactPlan()` per lead: **write** (`saveWaContact` → Green `editContact` / `addContact`, read back) when the phone has no name, a Latin
name, a number, the first name alone or a shorter form of this very name; **done** when the phone already holds it; **keep** when the
office saved another name there (a label, another person — never overwritten); **skip** for no phone, a name that isn't proper Hebrew
yet (`properHebrew()`: Hebrew letters, no Latin, not a number, not a test — it waits for the Hebrew pass), the office line, or 3 failed
tries. ≤ 4 writes a run (Green answers ~one call a second). Each lead is stamped `crm_data.waContact { ok, name, at, how: write | book,
saved, synced, error, tries }` (the row read again right before the write, so nothing else in `crm_data` is lost); a renamed lead is
written again. ****With the project, at once (2026-12-18 — the office: "why didn't you save her name in Hebrew with the project's name in WhatsApp?" — a
Meta lead got the welcome at 06:22 and at 10:11 the phone still showed only the number):** the saved name is `contactName()` = "ויקי ·
הנרייטה סאלד 22-24" when the project is known (`contactProject()`: the lead's project by hand or by campaign — `projectOfLead()` —, else a
Meta lead's campaign short name; a site form keeps the name alone; off when WhatsApp leads' `projectInName` is off), the lead's own name in
the CRM is untouched, and a phone that holds the bare name is written again with the project (the office's own labels still stay). A Meta
lead's contact is written right after its CRM copy (`contactNow()` in the webhook and the ≤ 24 h sync — `waitUntil`, ~10 s), not at the
next tick. **The office's own names too, once (2026-12-18 — the office: "do the 130 that weren't updated as well"):** the Lead tick
workflow's `leadcheck` = `force` (`contactsync=run&all=1&force=1`, `contactPlan(…, { force })`): a number whose phone name is the office's
own is written too — a fuller name of the same person (the same first name, more words: "רונן כהן" for the lead "רונן") keeps its words
and gets the project ("רונן כהן · זרובבל 15", `force-fuller`), anything else becomes the lead's name + project; the old phone name stays on
the lead as `crm_data.waContact.prevBook`. The automatic passes never force. Two leads with one phone: only the newest names the contact (`skip.shared` — they overwrote each other every run), and a number that failed 3 times is left alone even when forcing. The other direction** (a number that writes to the office line → a lead in proper Hebrew) is WhatsApp Lead Intelligence
(see below; `mode: auto`). **Live check (counts only):** the Lead tick workflow's `leadcheck` input — `check` (`auto-tick?leadcheck=1` →
`leadCheck()`: the last 14 days' leads — Hebrew / Latin / other, with a phone, in WhatsApp under the same name / another name / missing,
stamped, by source — and every number that wrote to the office line: a lead, or why not — `review` / `ignored` / not read yet; plus the
whole CRM's plan as a dry run), `run` (write the last 72 h now, ≤ 25) and `all` (every lead, ≤ 25 a call — repeat until `todo` is 0). **The
phone's contacts are read once per run and never trusted empty** (`readBook()`: three tries — Green refuses a second `getContacts`
within a second, and an empty list read as "no names" would write over the office's own; an unreadable book stops the pass with
`phone-book-unreadable`). `wa` (`auto-tick?waintel=14`, also `wa-intel-scan { hours }`) has WhatsApp Lead Intelligence read every number
that wrote in the last 14 days and was never read (it ran only on messages after it went live) — ≤ 8 a call, repeat until `todo` is 0.
**The project from the chats header** (2026-11-03): a chat whose number is a CRM lead has the `ProjectChip` (pick, search or
create → `onUpdateLead(id, { projectId, projectName })`); a chat that isn't a lead has "שיוך לפרויקט" (`ChatProjectJoin` in
`src/GreenAPIChat.jsx`) — the same picker, then `POST /api/meta/social-wa-lead { phone, name, projectId, projectName }` saves the
chat as a new lead in that project (its last messages as the first note), and the header turns into the lead's tools once the
change bus brings the lead. `LP_CSS` is exported from `src/LeadProjects.jsx` for screens without the projects bar.
**A chat that isn't a lead, and "לחזור אליהם" in one click** (2026-11-30 — the office: "let me make a lead from someone who
isn't one, and a task to get back to someone with a reminder in one click"): a chat whose number isn't a CRM lead has a slim bar
under the header (`src/ChatAddLead.jsx` `ChatNoLeadBar`): "<name> עוד לא ליד במערכת", **"הוספה כליד"** (an inline form — name,
project (`ProjectSelect`: pick, search or create), stage chips, "לחזור אליהם?" (בלי / one-click times) and a note) and, when the
conversation names one project clearly, "ליד ב<project>" in one click (it replaced the header's "שיוך לפרויקט"). The header's first
tool, on every chat, is **"לחזור אליהם"** (`FollowUpButton quick` in `src/FollowUpTask.jsx`): a grid of times (בעוד שעה · 3 שעות ·
היום 17:00 · מחר 9:00 / 14:00 · יומיים · שבוע, the day and time under each) — one click saves "לחזור ל<first name>" with a WhatsApp
reminder to the office (`QuickFollowUp` → `addFollowUp`), says so and closes; "משימה אחרת, תאריך אחר או בלי תזכורת…" opens the full
composer. On a chat that isn't a lead the same click saves it as a lead with the task. Both go through `POST social-wa-lead {
phone, name, projectId, projectName, leadStatus, note, task }` — `cleanTask()` / `withTask()` in `lib/manual-lead.js` (tested:
`followUp` follows the earliest open task; a Latin name's "לחזור לInas" becomes the Hebrew name's; an existing lead gets the task
added); the row comes back to the screen at once (`onLeadAdded` → the admin's `addServerLead`), so the header turns into the lead's
tools without waiting for the change bus. **The header, tidied:** get back · stage · project · notes · AI · ✓ טופל (the wait in the
tooltip) · the lead card (a round icon — it opens the card over the chats, `reminderCardId`, instead of jumping to the board); the
templates menu left the header (the message box has "תבניות" and the suggestions strip); ‹ › ↻ ✕ are icons with clear titles; on
a desktop the tools scroll sideways when the pane is narrow instead of squeezing the name. The empty message box is right-to-left
(`dir="auto"` read an empty box as LTR, so "הודעה לInas…" came out scrambled; a Latin name now reads "הודעה ל-Inas…"), and the
suggestions strip fades at its end and scrolls with the mouse wheel. QA: `npm run qa:chats` (now with a session token —
`afik_admin_token` — and the one-click check) and the scratchpad's `chats2/qa-nolead.cjs` (desktop + iPhone 13).
**The project a conversation is about** (2026-11-08, `lib/project-chat.js`, tested; the office: "a lead we talked to goes into the
right project"): a project is recognised in a WhatsApp message by its street (the words before its number — "זרובבל 15" →
"זרובבל", quotes / prefixes ב·ל·ה… forgiven, "רמח"ל" = "רמחל") with its number after it, or by the street alone when no other
project shares it and no other number follows ("הנרייטה סאלד" alone is three projects; "זרובבל 7" is another building; a campaign
name like "פיקוח בניה" is never a place). Each message counts a project once — the lead's words 3, a message typed on the office
phone 2, an automatic one 1 — and a project wins only at ≥ 2 points and twice the runner-up (`projectFromChat()`).
`chatProjectDecision()`: a lead put in a project by hand (or taken out, `__none`) is never touched — `manualProject()`: its
`projectId` isn't the one `crm_data.projectChat` set; a lead with no project gets the conversation's; a campaign lead moves only
when its campaign's project has less than half the winner's points ("זרובבל פחות מתאים, יש משהו בבן גוריון 17?"). The patch
(`chatProjectPatch()`): `projectId` / `projectName`, `projectChat { id, at, quote, from }` and a 🔗 note ("שויך לפרויקט … לפי
השיחה בוואטסאפ" / "עבר לפרויקט … (במקום …)"). Server: `assignProjectsFromChats()` (`lib/automations.js`) in `auto-tick` /
`auto-run` after the catch-up — only the numbers with a message since the last look (`app_settings.project_chat_scan { at,
pending }`), ≤ 40 chats a run in ~15 s, the rest next time; it starts only after the first full look (90 days) was run by hand:
`POST /api/meta/auto-project-chat { dry, full, max }` (admin), probe actions `project-chat` (dry) / `project-chat-run` — counts and
project names only. The chats tab: a chat that isn't a lead gets **"לשייך ל<project>?"** next to "שיוך לפרויקט" when its
conversation names one project clearly (`chatProjectHint` in `GreenAPIChat.jsx`; ours count least there — the browser can't tell
a typed message from an automatic one) → saved as a lead in that project (`social-wa-lead`).
**A rename is verified against the phone** (2026-11-03): WhatsApp keeps its own contact list, and the office phone's address book
follows it only while contact sync is on in the WhatsApp app (Settings → Privacy → Contacts). `saveWaContact()` now reads the
number back (`readWaContact()` in `lib/automations.js`: `getContactInfo` `contactName`, else `getContacts`) and returns
`{ ok, saved, synced }`; `GET /api/meta/chat-contact-name?phone=` only reads. `ChatNameEdit` says what the phone holds after every
save ("בוואטסאפ של המשרד: … ✓"), and when WhatsApp didn't take the name shows an amber "⚠ … · איך מתקנים?" (the header keeps its
62 px) that reopens the editor with the sync steps (`wa-name-hint`).
**Stage + AI note from the chat** (2026-11-01, `src/ChatLeadTools.jsx`): the chats tab's header (for a chat whose number is a CRM
lead) has the pipeline stage as a pill menu (`StageMenu` → the admin's `updateLeadStatus`, the same as dragging on the board; the
stage list and its colors are `src/lib/pipelineStages.js` `PIPELINE`, shared with the Lead Center, names through `stageLabels`) and
"סיכום AI" (`AiNoteButton` → `POST /api/meta/chat-summary` → the summary is saved on the lead by itself as a note, kind `wa`,
`summaryNote()` — tested — plus `crm_data.chatSummary`; a small window then offers the suggested stage and "פולו אפ מחר / בעוד N
ימים" (`addFollowUp`, with a WhatsApp reminder) in one click; errors read as words — an out-of-credit Anthropic account included).
**One list of notes everywhere** (`src/lib/leadNotes.js`, tested): the CRM lead's `crm_data.notes`. The Lead Center's notes card (it used to be a free-text field on `meta_leads.notes`, seen nowhere else) adds to that list through `onCrmPatch` → the admin's `updateLead` on the lead's CRM copy (`ensureCrmCopy` makes one first, like the pipeline menu); the old Meta note joins the list once (`meta_note_<id>`). The chats tab's header has "הערות" (`NotesButton`) and "פולו אפ" for the open chat's CRM lead (`onUpdateLead`); "צפה בליד" opens that lead's card (`/admin-panel/leads?lead=<id>`, read by `LeadsBoard`).
**Follow-up tasks with a WhatsApp reminder** (`lib/follow-up.js`, tested; UI `src/FollowUpTask.jsx`): `crm_data.tasks` items `{ kind: 'followup', due (ISO), remind, remindedAt }`; the lead's `followUp` (Israel-local "YYYY-MM-DDTHH:mm") follows the earliest open one (`addFollowUp` / `updateTasks` / `setNextFollowUp`). Written from the lead card (tasks tab "פולו אפ – לחזור אליהם", the header's bell button, the details field "follow-up"), the call summary ("תזכורת בוואטסאפ כשמגיע הזמן", on by default), the Lead Center (header button + aside card) and the chats header. Quick picks (`followUpPresets`: in 1 h / 3 h, today 17:00, tomorrow 9:00 / 14:00, 2 days, a week, a month — Saturday moves to Sunday). **The follow-up box, redesigned** (2026-11-05, `FollowUpComposer` / `FollowUpList` in `src/FollowUpTask.jsx` — the Lead Center's card,
the lead card's tasks tab and every "פולו אפ" popover): labelled fields ("מה לעשות", "מתי לחזור אליהם"), the "when" as quick-pick chips
(בעוד שעה · היום 17:00 · מחר 9:00 / 14:00 · בעוד יומיים · בעוד שבוע — the chosen one filled; the date / time picker under them for
anything else) with a summary line ("יום שישי, 6 בנובמבר, 09:00" + "בעוד 23 שעות"), the WhatsApp reminder as a settings row (icon,
what it does, a switch; green when on), a full-width save that names the time ("קביעת פולו אפ · מחר 09:00"); the list ("פולו אפים
פתוחים N") draws each task with a date tile (weekday · day · month; red when late, green when done), the time + how far it is
("בעוד 3 ימים" / "באיחור 5 שעות"), the reminder tag, a round ✓ and a delete under it (on hover; always on touch). Pure helpers
`dueFromNow()` / `dueParts()` in `lib/follow-up.js` (tested). QA: the scratchpad's `mob/audit.cjs` with `FU=1` (the card at 1366 /
375 px).
**No polling for reminders:** the database's own scheduler (pg_cron, every minute, inside Postgres — no transfer, no function call) counts the due ones (`public.afik_due_reminders()`) and only when there is one calls `POST /api/meta/auto-remind` (pg_net) with the key it keeps in `app_settings.remind_key` (made in the database, never in code or chat; compared in constant time); a reminder refused 3 times gets `remindGaveUp` and stops being due; `afik-cron-cleanup` trims the scheduler's log daily. `remindTasks()` (`lib/automations.js`) reads only the leads with tasks (`crm_data->tasks`), sends each due reminder once to the office number (`TEAM_CHAT`, one of the numbers Green's free plan still allows) — name, task, campaign, phone, when, wa.me and the card link — and marks it (`app_settings.task_reminders` keyed lead · task · due, 3 tries, `remindedAt` on the task); a moved task reminds again, one more than 24 h late is skipped. **Plain tasks remind too** (2026-10-24): the tasks tab takes a date + time (`format="iso"`, the follow-up quick picks) and a
"תזכורת בוואטסאפ" switch (on) → `{ kind: 'task', due (ISO), remind }`; the reminder reads "תזכורת למשימה: <full name>" with the
task, the project (`על:`), what they look for (`מחפשים:` — `leadNeeds()` from the lead card's fields / form answers), the phone,
wa.me and the card link `/admin-panel/leads?lead=<id>`. `public.afik_due_reminders()` counts every task with `remind` (it used to
count follow-ups only) and reads an old Israel-local due in Israel time (`server/sync-bus-migration.sql`).
**A lead's reply that names a time becomes a task by itself** (2026-11-03, `lib/callback-time.js` + `lib/automations.js`
`onIncomingMessage()` / `scanCallbacks()`, tested in `lib/callback-time.test.mjs` / `lib/callback-task.test.mjs`): every incoming
WhatsApp message (the Green webhook, `handleGreenHook`; safety net: `auto-tick` / `auto-run` over the last 3 hours, ids kept in
`app_settings.callback_seen`) is read for a time — "מחר ב4" → tomorrow 16:00, "מחר בבוקר 9:00", "בשעות הצהריים" → 13:00, "אחרי
שלוש", "ב8 בערב", "בעוד שעה", "ביום חמישי בערב", "עכשיו" (Israel time, Saturday → Sunday, a passed hour → the evening or tomorrow;
`parseCallbackTime()` / `detectCallback()`). A clear one (an hour, a day + a time / part of the day, a time + a call word) counts
alone; a weaker one only as an answer to our question about timing (our last message asked "מתי נוח…?" — `askedForTime()`, ≤ 72 h)
or with a call word; refusals ("לא מעוניין", "לא זמין מחר"), "3-4 מיליון", "2 חדרים" and "בוקר טוב" never count. A short unusual
answer to our question ("אחרי שאסיים בעבודה") goes to Claude (`claude-opus-5-5`, effort low, 8 s; only a sure, future answer in
07–22 — `aiDue()`). The lead is found by phone (`findLeadByPhone`, the CRM copy); then a follow-up task `{ kind: 'followup', remind:
true, auto: 'wa', fromMsg, quote }` ("לחזור לזוהר — ביקשו בוואטסאפ: "…"") — one automatic task per lead, a newer time moves it —,
the lead's `followUp`, a 🔗 note, and a WhatsApp notice right away to the office line + the rule's extra numbers ("משימה חדשה: לחזור
ל… מחר 16:00", the quote, project, phone, wa.me, the card link — `callbackNotice()`). At the time: the on-screen card (`TaskAlerts`)
and the WhatsApp reminder (`remindTasks`, which also sends an `auto: 'wa'` task's reminder to the extra numbers). Not for a lead
marked "לא רלוונטי" / "won". The rule is `rules.callback { mode, notifyNow, notify: [numbers], ai }` — the automations "חוקים" card
"כשליד כותב מתי לחזור אליו" (on / off, notice now, Claude, extra numbers, a live tester); the extra numbers live only in the
database config, never in code. The follow-ups screen marks these tasks "נוצר מהוואטסאפ" (the quote in the tooltip).
**A time alone is not a task — Claude reads the conversation first** (2026-11-04): a lead proposing "שלישי ב18:30?" / "או אפילו
ראשון ב18:30" made two "היום 18:30" reminders (a bare weekday before a time wasn't a day, and any explicit hour counted). Now a
message that may name a time (`parseCallbackTime`, or a short answer to our own "מתי נוח…?") goes to `aiTimeAnalysis()`
(`lib/automations.js`: the last 16 messages of the chat, both sides, with Israel times → Claude, `claude-opus-5-5`, effort low,
9 s) → `{ kind: callback | meeting | proposal | question | other, agreed, date, time, title, summary, confidence }` →
`callbackDecision()` (`lib/callback-time.js`, tested): a task only for a callback the lead asked for, or a meeting / call BOTH sides
agreed on (reminded an hour before it, `at` = the meeting); a proposal, a question or a time about something else → nothing
(`skipped: 'analysis: proposal'`); low confidence → nothing. The task's text is Claude's `title`, the task keeps `kindOf`,
`summary`, `at`; the note and the office's notice say "מה הבנו מהשיחה: …" (a meeting reads "נקבעה פגישה: … · תזכורת שעה לפני").
Without Claude (no key / the rule's `ai` off / an error): `strictCallback()` — only a call / get-back word ("תתקשרו מחר ב4") or a
time given as the answer to our question, never a time the lead offers (`PROPOSAL`: a question mark, "או …", "מתאים לכם"). A bare
weekday right before a time is that day now ("שלישי ב18:30" → next Tuesday). The notice goes with `sendText(…, { linkPreview:
false })` (the wa.me link used to make a big "Share on WhatsApp" card). Tests: `lib/callback-ai.test.mjs` (the Claude path,
mocked), `lib/callback-time.test.mjs`, `lib/callback-task.test.mjs`.
**Tagging a person in a note or a task (2026-12-29 — the office: "when I tag someone, he gets a message from Afik Hanahal on the day I chose to get
back to the lead; several reminders, even day after day"):** "@" (or the "@ תיוג" button) in every note and task box — the lead card, the follow-up box, the follow-ups
screen, the Lead Center, the chats' notes, the call summary — opens the people (`MentionPicker` in `src/TagPeople.jsx`; "+ הוספת איש קשר" adds a name and a mobile in
place). A note with a tag shows `TagReminders`: when, "כמה פעמים" (once / 2 / 3 / 5 / 7 days in a row, Saturdays skipped, or any dates, ≤ 14), the message itself, or no reminder.
Rules `lib/tag-people.js` (tested). **Every reminder is a dated task of its own** on the lead (`notify: [ids]`, `notifyNames`, `series`, `n`, `of`, `noteId`; the note keeps `tags`), so
the database's due count, the stage rules, the follow-ups screen and the on-screen card need nothing new; `tagTasks()` makes them, `stopSeries()` stops the rest.
`remindTasks()` sends each one to the office line and to every tagged person (`tagReminderText()`: who to call, the project, the note, the phone; the card link only for a system
user), through Green API; whoever already got it is never written to again, a refusal is tried 3 times, and the task says `notified: sent | failed | gone`. **The phones live only
in `app_settings.tag_people`** (+ system users who have a phone): `GET / POST /api/meta/tag-people` answers masked numbers; from here the list is filled with the Lead tick workflow's
`tagpeople` input (`check` · `test:<first 10 hex of sha256(first name)>` = one sample reminder to that person, with its delivery status · `key` · a list sealed for that key with `lib/seal.js`): the workflow's inputs and log are public. A tagged person who writes to the office line is never
read as a lead (`ourTails()` in `lib/wa-intel-server.js`). QA: the scratchpad's `tag/qa.cjs`, `tag/qa2.cjs` (`ONLY=board|meta`); `lib/tag-remind.test.mjs` runs the engine with a fake WhatsApp.
**On-screen reminders** (2026-10-25, `src/TaskAlerts.jsx`, mounted once in `AdminPanel.jsx`): the same tasks (`remind`, not done,
due, ≤ 12 h late — `screenReminders()` in `lib/follow-up.js`, tested; the WhatsApp having gone out doesn't matter) pop up in the open
admin on any screen: a card at the top centre (amber, red once more than 2 min late — `lateText()`: "באיחור 26 דק׳") with the lead's
face, name, campaign, phone, time and the task, and **התקשר** (`tel:`) · **וואטסאפ** (the chats tab) · **כרטיס ליד** (the lead card
over the current screen, `reminderCardId`) · **בוצע** (`updateTasks`, done + `doneAt`) · **הזכר לי שוב** (10 min / an hour / tomorrow
9:00). It never closes by itself. A chime (`playReminderSound`, louder than a message), an OS notification that stays until clicked
(`reminderNotify`, `requireInteraction`, tag `task-<key>`) and the tab's badge ("⏰ …") while the window is in the background (the
bell's sound / desktop switches apply). What was shown / snoozed / handled is `localStorage.afik_task_alerts_v1`, shared by every
open tab (a reminder handled in one tab leaves the others); checked every 15 s and whenever the leads change.
**Reminders that make sense** (2026-11-02, `lib/follow-up.js` `reminderAllowed()` / `closeForStage()` / `lastTouch()`, tested): a lead
marked "לא רלוונטי" gets no reminder at all and a closed deal ("won") no "get back to them" follow-up (its plain tasks stay) —
moving a lead there closes those tasks (`updateLeadStatus` → `closed`, `closedBy: 'stage:<stage>'`, the lead's `followUp` cleared),
and every path checks the same rule: the WhatsApp reminder (`dueReminders`, `remindTasks` reads `stage`), the screen card and the
database's due count (`afik_due_reminders()`, applied). The on-screen card pops up only for what is due now — at most 2 h late
(`SCREEN_WINDOW_MS`; older ones wait in the follow-ups screen) — and not for a lead someone already called / noted / moved after the
due time.
**Follow-ups screen** (2026-10-25, `src/FollowUpsView.jsx`; **a call list since 2026-11-02**: a "הכי דחוף עכשיו / הבא בתור" card on
top — the oldest late task, else today's next —, rows of when (time, day, and "באיחור 40 דק׳" / "בעוד שעתיים" as a colored pill), who
(face, name → the lead card, phone, project, stage), what to do (the task in bold, "מחפשים:" from `leadNeeds()`, the last note +
"הערה") and big actions: a green "התקשרות" (`tel:`), WhatsApp, "בוצע", "הזזה", delete): the leads board's "פולו אפים" button next to the view switch
(`FollowUpsButton`, today's + late count — red when something is late; a tab on phones) opens a screen of its own (`activeTab
'followups'`; the board's toolbar is hidden there): a CRM task list of every dated task of every lead (`taskAgenda()` +
`agendaBucket()` in `lib/follow-up.js`, tested) grouped late · today · tomorrow · this week · later · done; KPI tiles (a click filters),
ranges (open · late · today · this week · done · all), kinds (all · follow-ups · tasks), search (name / phone / task); kept in
`sessionStorage.afik_fv_range` / `afik_fv_kind`. A row: done / not done (`updateTasks`, the lead's `followUp` follows), when (time +
day · date, "לא בוצע" when late), **the full name — opens the lead card** (`setDetailLead`), the stage, phone (`tel:`) + WhatsApp (the
chats tab), the task (follow-up / task tag), the project, the lead's last note + "הערה" (added to `crm_data.notes` with `addNote()` —
the lead card's notes list), "הזזה" (the date / time picker with the quick picks — `text` prop shows a label instead of the value; the
reminder goes out again at the new time: `remindedAt` cleared) and delete. Past rows are grey, done ones struck through. "משימה
חדשה": pick a lead (name / phone search), follow-up or task, what, when, reminder (on). A container query turns rows into cards
under 1060 px.
**One ordered list (2026-11-04, `src/FollowUpsView.jsx` — replaces the KPI tiles + "להתקשר עכשיו" cards + bucket groups below):**
three sections in this order — **"פתוחות · הבאות בתור"** (open, due now or later, soonest first, always on top, a sticky day
divider before every new day: היום / מחר / יום שלישי · 10.11 / בהמשך), **"עבר הזמן ולא בוצע"** (open and past, most recent first,
red) and **"חזרנו אליהם"** (done, newest first: the time we marked it, "חזרנו · היום" and "נקבע ל…" — so it is clear who we got
back to and when). Above them: a one-row summary (פתוחות · מהן היום · לא בוצעו בזמן · חזרנו אליהם היום · חזרנו השבוע; a click
filters; three tiles on narrow screens), a "הבא בתור" bar (the next open task, its time and a call button) and the toolbar (הכל ·
פתוחות · לא בוצעו בזמן · חזרנו אליהם with counts, follow-ups / tasks, search; `sessionStorage.afik_fv_view`). A task within 10
minutes of its time still counts as open. "הזזה" on a done task reopens it. QA: the scratchpad's `qa-followups.cjs` (desktop +
iPhone). The older paragraph below describes the screen before this.
**Who to call, what was missed** (2026-11-03, the same screen): the status tiles read "לא בוצעו בזמן" (red, filled when > 0) · עוד
היום · מחר · השבוע · בהמשך · בוצעו היום; under them **"להתקשר עכשיו"** — cards for what passed in the last 48 h and wasn't done (the
one waiting longest first) and what is due within two hours, one per lead (`callQueue()` in `lib/follow-up.js`, tested), each with
its status, when it was set for, who, the task and a big green call button, WhatsApp, "בוצע"; nothing waiting → "אין כרגע שיחות
שמחכות · הבא בתור: …". Every row says its status in words (`taskStatus()`: "לא בוצע · עבר לפני 2 שע׳" red, "הזמן עכשיו",
"בעוד 40 דק׳", "בוצע"); missed rows are tinted red under a "עבר הזמן ולא בוצע" banner that says what to do (call, mark done, or
move), rows due within two hours carry an amber bar; the kind chip shows only for a plain "משימה" and for "נוצר מהוואטסאפ".
**Ready-made tasks** (2026-11-01, `lib/task-presets.js`, tested; `src/TaskPresetInput.jsx`): the task boxes — the lead card's
follow-up ("פולו אפ – לחזור אליהם") and tasks fields, and the follow-ups screen's "משימה חדשה" — are a combobox: a click or ▾
opens ~45 common CRM tasks in 8 groups (calls · send on WhatsApp · meetings & viewings · qualifying · financing · deal & signing ·
retention & referrals · housekeeping; follow-ups list calls first), typing filters them (Hebrew or English), ↑ / ↓ / Enter / Esc;
a pick fills the text and, when "when" is still empty, its suggested time (`presetDue()`: days ahead at an Israel hour, never in the
past, Saturday → Sunday). Texts the office typed itself come first ("בשימוש לאחרונה", `localStorage.afik_task_recent_v1`, 8).
**Date / time picker** (`src/DateTimePicker.jsx`): every admin date field (lead card follow-up and task due, call summary, the leads dashboard's custom range, bulk-send scheduling) — quick picks, a month calendar (Sunday first, RTL, today marked, arrows / PageUp / PageDown / Home), time chips 07:00–21:00 + any time typed, formats `date` / `local` / `iso` (Israel time); a bottom sheet on phones. **On a phone (2026-12-16 — the office: "the calendar isn't responsive, you can't read it, let me swipe between months"):** the quick picks were squeezed to 44 px each by the site's global `button { min-width: 44px }` (their text ran over each other) — `.dtp-chip` is `flex-shrink: 0; min-width: max-content`, one row that scrolls sideways with soft edges; a sideways swipe on the days moves a month (in Hebrew a swipe to the right = the next month), with a short slide; the arrows are SVG chevrons (the ‹ › glyphs were mirrored in RTL), 40 px; the sheet has a title and ✕; days 42 px. QA: the scratchpad's `dtp/qa.cjs` (`PHONE=1`). `Popover` (automationsUI) ignores clicks inside the picker's portal, and both call `preventDefault` on Esc so the lead card under them stays open.

**Live WhatsApp engine** (2026-10-25 — a lead's reply used to be missing: Green's incoming journal was off, so `getChatHistory`
had none of their messages): Green API delivers every message and status of the line to `POST /api/meta/green-hook`
(`handleGreenHook`; the key is `app_settings.green_hook_key`, made in the database and handed to Green as `webhookUrlToken`,
compared in constant time — never in code or chat) → `wa_messages` (`server/wa-messages-migration.sql`: id = Green's idMessage,
phone, in / out, type, body, file, quoted, status that only moves forward; RLS on, service key only; parsed by the pure, tested
`lib/green-hook.js` `parseGreenHook()`). The insert / update is announced on the change bus (`afik-sync`, `{t:'wa_messages', id}` —
never the text), and `src/lib/waLive.js` (`onWaLive`, `waLiveUp`; merge helpers in `src/lib/waMerge.js`, tested) fetches only what
is new (`GET /api/meta/chat-updates?since=<cursor>`) and hands it to every open screen: the chats tab (`GreenAPIChat`: the message
lands in its chat, a sent one replaces its optimistic bubble, the chat jumps to the top, a new chat is added), the Lead Center /
lead card (`LeadConversation`) and the admin (sidebar badge + a toast naming the lead outside the chats tab). The 8-second
history polls run only while the bus is down (once a minute otherwise); `chat-history` merges the stored rows over Green's
history (`mergeHistory()`), so a message is never lost even if Green's journal is. **The line's webhook is guarded (2026-11-11):** Green has ONE `webhookUrl` per instance. The Kurkoos finance module
(kurkoos-group `server/finance/whatsapp.js`, "סורקים ניידים") pointed the office line's webhook at itself at 10:47 and answered a
client who wrote to the office with "המספר הזה לא רשום כסורק במערכת הנהלת החשבונות…" (twice, one number); nothing arrived here live
for 1.5 hours (the 15-minute catch-up kept the history whole). Fixed the same day: its auto replies were switched off
(`fin_settings.whatsapp_auto_replies = false` in the Kurkoos database), its code never answers a number that isn't a registered
scanner nor an ordinary text from a registered one (kurkoos-group #390), the webhook was pointed back (`wa-fix`), and **`auto-tick`
now runs `greenSettingsCheck()` on every tick** (it ran only when the chats screen asked `chat-status`): a webhook found elsewhere is
pointed back, the office gets one WhatsApp about it, and the tick's answer carries `hook: ok | fixed | elsewhere | unknown`. After a
fix the report is built from what was set (Green's `getSettings` answer is shared for 30 s and read stale right after). **Never
connect another system to the office line's webhook**; a system that needs the line's incoming messages gets them forwarded from
`handleGreenHook`, or uses a WhatsApp number of its own. **Kurkoos Finance gets every delivery forwarded** (2026-11-11; the two
systems had taken the webhook from each other and receipts stopped arriving there): once the key check passes, `handleGreenHook`
posts Green's body, unchanged, in the background — only a photo or a document, received or sent from the office phone
(`isFinanceFile`; text, statuses and calls stay here, 2026-11-16), marked `X-Kurkoos-Relay: afik` so the finance system never sends it
back — (`waitUntil(forwardGreenHook(req.rawBody))`,
`lib/green-forward.js`, tested) to `KURKOOS_FINANCE_HOOK_URL` (`https://www.kurkoos-group.co.il/api/finance-whatsapp`, https only)
with `Authorization: Bearer <KURKOOS_FINANCE_HOOK_TOKEN>` (= kurkoos-group's `FINANCE_WHATSAPP_WEBHOOK_TOKEN`; never in the address
or a log). Both Vercel variables must be set or nothing is sent; 8 s limit, a failure only logs `[green-hook] forward` and never
touches storing or the answer to Green. The webhook stays pointed here and the four journal flags stay on (finance needs
`incomingWebhook` and `outgoingMessageWebhook`). **Nothing automatic may ever answer a client on the office line except the
automations of this system** (welcome, no-reply, stage messages, document / booking messages).
**As fast as WhatsApp** (2026-10-26):
a chat not opened in this session paints from our own table first (`chat-history {stored:true}` — `wa_messages` only, ~0.1 s)
while Green's full history (~4 s) is read behind it, and every Green read saves what the table missed (`historyToRow()` in
`lib/green-hook.js`, tested → `afik_wa_backfill(rows)`, `server/wa-backfill-migration.sql`: quiet — the change bus isn't told,
`updated_at` = the message's time, so the live feed never re-sends old messages), so the next open of that chat anywhere is
complete at once. Sending: the box clears the moment a text goes and stays open (the next message can go while the first is on
its way — only files and the very first welcome wait; a failure puts the text back), the bubble turns ✓ as soon as Green
accepts it and ✓✓ / blue arrive live; Green's history is re-read after a send only while the live feed is down. **Green's settings are checked by themselves:**
`greenSettingsCheck()` (10-min cache) re-enables the journals (`incomingWebhook`, `outgoingWebhook`, `outgoingMessageWebhook`,
`outgoingAPIMessageWebhook`) and points `webhookUrl` at us when either drifted (at most once an hour); `GET /api/meta/chat-settings`
reports it (`POST {fix:true}` fixes), `chat-status` returns `settings`; probe action `wa-fix`. The chatbot's hook point is
`handleGreenHook` (an incoming row = a question to answer until a person takes over).
**Chat performance pass (2026-11-04, measured live with the probe's `chat-perf` action — before / after in the PR):**
**Functions run in Dublin** (`"regions": ["dub1"]` in `vercel.json`) next to the database (Supabase is AWS eu-west-1, Ireland): they
ran in Washington (`iad1`), and a PostgREST call that takes 0.4 ms in Postgres cost ~330 ms in the function. **Every API answer
carries `Server-Timing`** (`lib/http.js`: `app` = the handler, `db` / `green` / `ai` / `meta` / `render` / `google` / `ext` = time
on each outside service with call counts, from a fetch timer scoped to the request with AsyncLocalStorage; `cold` = a cold start).
**A sent message is stored the moment Green accepts it** (`sendText` → `sentRow()` → `afik_wa_put(row, 'send')`, tested in
`lib/wa-sent-row.test.mjs`) — other screens used to wait ~2 s for Green's own webhook about it. **The webhook answers Green right
after storing** (`handleGreenHook`: one RPC — `afik_wa_put(row, 'hook')` merges Green's description over the sender's row, the
status only moves forward, a repeat delivery is a no-op; a status is `afik_wa_status(id, status)`, one statement instead of a read +
a write; `server/wa-fast-path-migration.sql`, applied) and runs the reply's time analysis in the background (`waitUntil` from
`@vercel/functions`) — Green delivers webhooks one at a time and waits for each answer, and a lead's second message once arrived
124 s late behind Claude's analysis of the first. `sb()` in `api/meta.js` is one client per instance. **The live feed fetches at
once** (`src/lib/waLive.js` — no 200 ms debounce; a burst still costs at most two reads). **Five dead Realtime listeners are gone**
(`postgres_changes` on `chats` / `meta_leads` / `meta_messages` in `AdminPanel`, `GreenAPIChat` (one per open chat + a global one) and
`MetaLeadsTab`): those tables aren't in the Realtime publication, so they never fired — they only opened channels and made the
database poll its WAL (~110 k polls in `pg_stat_statements`). With the bus up, an open chat re-reads Green's history every ~3 min
(was 1) as a safety net. **Rendering:** both conversation views (`GreenAPIChat`, `LeadConversation`) build their bubbles in a
`useMemo` keyed on the conversation (the box's state lives in the same component, and every letter typed rebuilt every bubble — ~190 ms
a key at CPU ×4 with 200 messages, now ~65 ms and no long task), handlers read through a ref (`acts`), and only the newest 60
messages are drawn first (`PAGE_MSGS`) — earlier ones come in pages as the reader scrolls up or presses "הודעות קודמות (N)", the
scroll position kept (`keepScroll` + `useLayoutEffect`; Safari has no scroll anchoring). Render profile: the scratchpad's
`perf/render-prof.cjs` (300 chats, 300 leads, a 200-message chat, CPU ×4).
**Green reads are shared** (`greenFetch` in `api/meta.js`, rules in `lib/green-read.js`, tested): Green allows about one call a
second per method on the line — a second `getChatHistory` / `getStateInstance` / `lastIncomingMessages` within a second answered 429
and cost a 900 ms back-off (`wait` in Server-Timing, 1.8 s in `chat-list`). Identical reads join the one already on its way and reuse
its answer for a few seconds (`GREEN_READ_TTL`: state 15 s, last messages 10 s, a chat's history 3 s, contacts / settings longer);
sends, settings and forwards are never shared, an error is never kept. Server-Timing also shows `wait` (429 back-offs) and
`<service>Body` (reading a response body).
**Unknown chat names are looked up in the background** (`chatNames()` in `api/meta.js`, used by `chat-list` and the inbox's
`social-wa`): up to 4 `getContactInfo` calls one after another, 1.1 s apart, through `waitUntil` — the list answers at once and a name
found shows on the next read. They used to go out 6 at once inside the request (most answered 429, a 900 ms back-off each, ~550 ms
added to every inbox refresh) and a 429 was kept as "no name", so that chat was never asked again.
**A screen back from sleep catches up** (2026-11-07 — the chats on a phone showed Friday night's list on Saturday morning):
a phone freezes a background tab whole and the Realtime socket can come back "joined" with the night's announcements lost.
`src/lib/syncBus.js` now emits `{ t: '*', reconnect: true, resume: true }` when the page is visible again after ≥ 15 s hidden,
restored from the back-forward cache (`pageshow` persisted) or back `online` — every screen that listens to `'*'` refetches
(leads board, Lead Center, inbox, intake), `src/lib/waLive.js` pulls `chat-updates` from its cursor a page (300) at a time until
the end (≤ 6 pages) and the chats tab re-reads `chat-list` at once. **The chat list is one row per number** (`chatRows()` in
`src/lib/waInbox.js`, tested: several CRM leads with one phone — duplicates, test leads — were one row each, all the same chat;
the newest lead names it, the active row is matched by phone too) and **a row never shows an older message than the server's
list** (`rowLast()` / `rowTime()`: the chat-list's latest message of that chat, `glast`, wins over this screen's copy when it is
newer — a stale `chats[]` used to keep yesterday's preview and order even after `chat-list` refreshed).
**Messages written on the office phone are always in the history** (2026-11-01, `server/wa-catchup-migration.sql`, applied):
Green's webhook brings them as `outgoingMessageReceived` (`by_api = false`, ~2 s; 338 in the week before), and `auto-tick` /
`auto-run` also run `catchUpMessages()` (`lib/automations.js`): Green's `lastIncomingMessages` + `lastOutgoingMessages` of the last
3 hours → `afik_wa_catchup(rows)` inserts whatever a missed delivery left out — **announced** on the change bus (unlike the quiet
backfill), so open chats, the waiting list and the alerts get it like a live message. The automations count such a conversation:
`afik_wa_last(days)` (the newest message each way per phone) → `chatClock()` (`lib/automations-shared.js`, tested): the no-reply
step waits from our latest message wherever it was written (phone, panel or an automatic send), a reply Green's journal missed
stops the sequence, and a lead we already wrote to is never offered a "missed welcome".
**Reactions, like WhatsApp** (2026-10-26): a `reactionMessage` used to show as its own bubble with the word "reactionMessage" —
Green's history keeps the emoji in `extendedTextMessage.text` and the target in `quotedMessage.stanzaId`, which `slimGreenMsg`
dropped. Now `slimGreenMsg` (`api/meta.js`) and `rowToGreen()` / `mergeHistory()` (`lib/green-hook.js`; a stored row fills an empty
Green reaction) give `{ typeMessage: 'reactionMessage', textMessage: emoji, reactedTo }`, `normalizeGreenMsg` reads any of those
shapes, and `foldReactions()` (`src/lib/waMerge.js`, tested) puts each side's newest reaction on the message it reacts to (an empty
one takes it back): a small round chip under the bubble's corner in the chats tab (`GreenAPIChat`) and in the Lead Center / lead card
(`LeadConversation`, `.lcv-reacts`), the tooltip naming who reacted; a reaction to a message that isn't loaded shows as a quiet line
("תגובה 👍 · 03:21"). Alerts read "תגובה: 🙏" (`alertText()`).
**Speed of the chats tab and the inbox (2026-11-03):** the chats tab used to open 20 full Green histories + 20 calls to the
sleeping Render server on every visit (`fetchMsgs` per lead), wait for `chat-status` before asking `chat-list`, and the open chat
waited up to 10 s for Render's legacy history before painting Green's. Now: the previews and unread marks of every recent chat
come from **one** `GET chat-updates?since=<21 days>&limit=500` (our own table, ~0.2 s; once per 10 min per session, `seededAt`,
through the same `applyLive()` the live feed uses); `chat-list` is asked at once and its list + ETag live in
`sessionStorage.afik_wa_chatlist_v1`, so the list paints on the next visit and is only re-validated; Render's legacy history is
asked once per contact per session **on the side** (`legacyHist`, merged when it arrives — never waited for); the AdminPanel's
old Render polls for the chats tab (`/api/chats/conversations` / `status` / one chat every 30 s — fed a screen that is
`false && …`) are gone; `foldReactions` is memoized; **the chat list rows are a memo component** (`ChatRow`, `rowEq`; stable
`pickRow` / `doneRow` / `deleteRow` through a ref) — typing in the box no longer re-renders ~300 rows with their faces. The
inbox keeps `social-threads` + `social-wa` in `sessionStorage.afik_inbox_v1` (paints at once, then refreshes), re-reads the
WhatsApp list at most every 5 s and not for a `wa_messages` **UPDATE** (a delivered / read tick changes no row — the bus carries
`op`), and its rows are `InboxRow` (memo). Server: `chat-waiting` and `social-wa` read their `app_settings` row in parallel with
the RPC; `chat-updates` takes `limit` (≤ 600). QA: `npm run qa:chats`, the scratchpad's `qa-inbox.cjs` (cold + cached, memo rows).
**The inbox on a phone + the project chip (2026-11-03):** the conversation header's back button is a `ChevronRight` icon at the
start of the row (the right edge in Hebrew — the old "›" glyph is bidi-mirrored and pointed the wrong way; `html[dir=ltr]` flips
it), the tools row (`.si-tools`: stage, project, follow-up, notes, AI, lead card) is **one horizontal scrolling strip** under 820 px
(no wrap, no spacer, scrollbar hidden), the header never wraps, and `LeadConversation`'s composer buttons (templates · attach ·
booking link) are round icon-only buttons under 520 px (their labels are `<span>`s). **The inbox now loads `LP_CSS`** — it never
did, so the project chip rendered as a bare browser button (the grey block). The chip itself (`.lp-chip`, every screen) is a
hairline pill in the board's design: `--au-pop` background, `--au-line` border, the project's colour as a ringed dot, a small
chevron, `min-height:0` against the site's 44 px button rule; `--md` (the inbox / lead header) is 32 px, `--sm` (cards, table) 24 px.
The inbox's session cache is used only when written in the last 10 minutes (an old list that then re-sorted read as "an older
screen for a second"). `warmTabs()` in `AdminPanel.jsx` imports the heavy screens (inbox, chats, leads board, Lead Center,
documents, automations) while the browser is idle (2 s after mount, not on a data-saver connection), so a tab opens without
waiting for its chunk. **"שלישי שבוע הבא" is a callback** (`lib/callback-time.js`, tested): a bare weekday counts next to "שבוע
הבא / הקרוב" or with a call word ("נדבר שלישי"; never a bare "שני" = two, never "שני חדרים"), and "שבוע הבא" moves a weekday to next
week (Sunday first); "נדבר שבוע הבא" alone → next Sunday 10:00. `CALLBACK_VER` in `lib/automations.js`: a parser change makes the
next `scanCallbacks` re-read the last 3 days once, seen or not (`app_settings.callback_ver`; `onIncomingMessage` takes `maxAgeMs`),
so a reply the old parser missed still becomes a task — Pazit's "בחופשה נדבר שאחזור🙏🏼 שלישי שבוע הבא" (3.11, 20:09) was the case.
**Message alerts** (2026-10-25): only messages that come in raise an alert — a message we send (by hand, a template, an automation, a stage message) never pops a card, a sound or a notification (the old "נשלח ל-…" / "נשלחה הודעה אוטומטית" toasts are gone; a failed send still shows). One place decides how the office hears about an incoming message, `notifyIncoming` in
`AdminPanel.jsx` (fed by the live feed and by the chats tab's fallback polls, deduped by message id; nothing for a message
older than 15 min or for a chat that is on screen in a focused window — `setViewing()` / `isViewing()` in `src/lib/waNotify.js`,
set by `GreenAPIChat` and every `LeadConversation`; that chat only gets a soft sound): a card per chat at the bottom-left
(`.msg-alert`: avatar, name, campaign, time, the message, "לפתיחת השיחה" (opens that exact chat — `setInitialChatLead`) /
"אחר כך"; more messages from the same lead merge into it, "N חדשות" — `mergeAlert()`; it stays while the window is in the
background, 25 s otherwise, paused on hover; "סגירת הכל"), a short WhatsApp-like sound (`playMessageSound`, not the new-lead chime),
an OS notification while the window is in the background (one per chat, tag `wa-<phone>`, a click opens the chat) and the browser
tab (`bumpTab`: "(N)" in the title, a red count on the icon, the title flashing "💬 name: message" until the window is back).
The chats tab's bell (`src/WaNotifySettings.jsx`) sets them (`localStorage.afik_wa_notify_v1`: sound / desktop / in-app card /
leads only), shows the browser's permission (ask / how to unblock) and sends a test alert (`afik:wa-test-alert`); an amber dot on
the bell while desktop notifications are off. **Resizable chats tab** (2026-10-26): the edge between the chat list and the conversation drags (`Splitter` axis x, the list
260–640 px, kept in `localStorage.afik_wa_list_w`; arrows / Home / End, double-click resets to 340; hidden on phones).
**A message's menu, like WhatsApp Web** (2026-11-01, `src/ChatMsgMenu.jsx`): every text bubble in the chats tab and in the Lead
Center / lead card (`LeadConversation`) has a ▾ at its top-left corner on hover (every bubble, ours and theirs; it fades into the bubble's color, `bg`, like WhatsApp Web, and the menu opens from there) (always faintly visible on touch screens): "העתקה" (the
clipboard, with an `execCommand` fallback) and "שמירה כתבנית" — `messageToTemplate()` (`lib/template-edit.js`, tested) turns the
lead's project and first name back into `{property}` / `{name}` (whole words only), and `TemplateQuickEdit` opens in `create` mode:
name (empty = `autoTitle()`: the project · the first words), category (default "אישי"), project (prefilled from `leadProperty()`,
kept on the template as `project`) and "להשתמש בה כהודעת הפתיחה הקבועה של <project>" (`rules.welcome.byProject`), saved as a new
template everywhere (chat, automations, bulk sends).
**Reply, react, forward, several at once** (2026-11-01, same menu; `lib/wa-actions.js`, tested): the menu opens with a row of
quick reactions (`chat-react` → Green `sendReaction`; the same emoji again takes it back, an optimistic chip at once), "השב" (a
quote bar above the box; `chat-send` / `messages` take `quotedMessageId` → `sendText(…, { quotedMessageId })`; with files only the
first one quotes), "העברה" and "בחירת הודעות" (checkboxes on the bubbles, a bar "N נבחרו · העברה", up to 30 messages — `FORWARD_MAX_MSGS`; 10 chats) → `ChatForward`
(`src/ChatForward.jsx`: every chat / lead with search, a typed number too, up to 10 chats → `POST /api/meta/chat-forward
{ from, to, ids }` = Green `forwardMessages` per chat, 0.7 s apart, a result per chat, stops at a 466). The Lead Center / lead
card list the admin's leads through `src/lib/leadsStore.js` (`setSharedLeads` / `useSharedLeads`).
**Property messages with files** (2026-11-01): a template can carry `project` (its property — set when saving a message as a
template, in the chat's quick editor or in the templates tab) and `files` (`[{ url, name, type, size }]`, ≤ 30, `templateFiles()`
in `lib/automations-shared.js`; picked / dropped / pasted in `src/TemplateFilesField.jsx`, uploaded by the browser to
`property-media/templates/…`). "הצעות" puts the lead's property's templates first (with a 📎 count) and has "הודעות נכסים" — every
property's templates grouped by property, "לתיבה" / "שלח". A template with files puts them in the tray (`useAttachments().addRemote`,
already in storage — no upload, no video byte before sending; its picture joins them first, `templateAttachments()`); sent as is
from the chips / menu / window they go after the text (`sendFiles` takes `{ url, name }` items). Automatic sends still carry only
the picture.
**Template names and projects** (2026-11-01, `lib/template-edit.js` `knownProjects()` / `titleIdeas()` / `autoTitle()`, tested): the
templates tab's editor opens with "פרטי התבנית" — the category as colored chips (no native select), "פרויקט / קבוצה" (any name typed,
or a chip of the projects the templates and leads already have) and the name in Hebrew + English with "הצעות לשם" (`<category> ·
<project>`, `<project> · <first words>`, the first words — never a name already taken, a number added); saving without a name takes
the first idea. The library has a "פרויקטים:" filter row and a project / 📎 badge per card; a new template from a project filter
starts in that project. The chat's quick editor has the same chips and ideas.
**"Handled" — off "ממתינים לתשובה" by hand** (2026-11-01, `lib/wa-actions.js` `isHandled` / `withHandled` / `withoutHandled`, tested):
a ✓ on every waiting row in the chats list (on hover; always faint on touch), "✓ טופל · ממתין N" in the open chat's header, and in
the waiting filter "בחירה" → checkboxes, "בחירת הכל", "✓ טופל (N)"; an undo bar "הוסרו N · בטל" for 9 s. `markHandled()` /
`unmarkHandled()` (`src/lib/waWaiting.js`) drop it at once on every screen (board chips, Lead Center, the sidebar count) and save
`POST /api/meta/chat-waiting-done { items: [{ phone, ts }] | undo: [phones] }` → `app_settings.wa_waiting_done` (last 9 digits →
the lead's last message time; 60 days); `chat-waiting` leaves those out and returns `done`. The chat waits again as soon as the lead
writes something newer.
**Links in every chat are clickable** (2026-11-04): `WAText` (`src/waFormat.jsx`) draws every `http(s)://` and `www.` link as a
real `<a target="_blank" rel="noopener noreferrer">` (it used to be a blue `<span>` that did nothing), the click never reaches the
bubble (select mode / the ▾ menu), sentence punctuation after it stays outside (`splitLink()` in `src/lib/waLinks.js`, tested), the
colour is `--wa-link` (`#53BDEB` dark, `#027EB5` light — `ADMIN_THEME_CSS`; the dark phone preview passes `linkColor`). Every chat
renders through it: the chats tab, the Lead Center / lead card / inbox WhatsApp (`LeadConversation`), the inbox's Messenger /
Instagram bubbles and the lead card's read-only "שיחת וואטסאפ" (`LeadChatTab`). QA: the scratchpad's `sp/links-qa.cjs`.
**WhatsApp's own ticks** (`TickMark` in `src/waShared.jsx`): the SVG shapes WhatsApp Web draws — one check = sent, two = delivered,
two in `#53BDEB` = read (or played) — in the chats tab, its list and the Lead Center / lead card; a clock while sending, "!" failed.
**The chat list** has filters "הכל · לא נקראו · ממתינים לתשובה" (counts;
`sessionStorage.afik_wa_filter`), unread rows tinted with a green count, and a chip on every chat whose last word is the lead's
("ממתין 25 דק׳" — green < 10 min ≤ amber < 60 min ≤ red; the waiting filter puts the longest wait first) — pure helpers
`lastOfChat()` / `waitingState()` / `fmtWait()` / `alertText()` / `mergeAlert()` in `src/lib/waInbox.js` (tested).
**"ממתינים לתשובה" everywhere** (2026-11-01): a lead whose WhatsApp chat ends with their message (reactions don't count) is marked
on the leads board — a chip on the pipeline card, after the name in the table and on the phone card ("ממתין 5 דק׳", green < 10 min ≤
amber < 60 min ≤ red; a click opens the chat; the tooltip quotes their message) — and on the Lead Center's list rows (`src/WaitingChip.jsx`);
the board's header has "ממתינים לתשובה N" (shows only them, `onlyWaiting`) and the sidebar's chats item an amber "⏱ N". One source:
`public.afik_wa_waiting(days)` (`server/wa-waiting-migration.sql`, applied 2026-11-01: the newest message per phone in `wa_messages`
is incoming) → `GET /api/meta/chat-waiting` (the office's own number left out) → `src/lib/waWaiting.js` (`useWaiting()` /
`waitingOf()`): read once, then kept fresh by the live feed (`applyWaiting()` in `src/lib/waInbox.js`, tested: a message in marks
the chat, ours clears it) and re-read when the window comes back after a minute.
**Profile pictures** (2026-10-25): every face in the chats list and header, the Lead Center (list, lead header and its Pipeline /
table / drawer — `MetaKanban`), the leads board (pipeline cards, table name column, mobile cards, drawer, call summary, trash list),
the lead card's header and conversation, the automations' "היום" rows, the admin home's recent leads (no zoom there — the row is a
button) and the message alert card shows the person's WhatsApp profile picture over the initials (`src/WaFace.jsx`:
asked for only once on screen — IntersectionObserver; the initials stay when there is none or it fails to load). `src/lib/waAvatars.js`
gathers the asks for 120 ms → `POST /api/meta/chat-avatars {phones}` (≤ 40, Green `getAvatar` 3 at a time within ~18 s; a number
not answered in time is asked again a minute later) and keeps the answers in memory + `localStorage.afik_wa_avatars_v1` until the
link expires. The server caches them in `wa_avatars` (`server/wa-avatars-migration.sql`: phone, url, available, expires_at from
WhatsApp's `oe` link parameter, checked_at; RLS on) — a picture until an hour before its link expires (≤ 3 days), "no picture" for
a day (`lib/wa-avatar.js` `avatarExpiry` / `avatarFresh` / `avatarPhone`, tested). The images load straight from WhatsApp's CDN
(`referrerPolicy="no-referrer"`), never through a function. The probe's `wa` action reports counts only.
**Pictures from every channel** (2026-11-03): a face with no WhatsApp picture shows the person's Messenger / Instagram one —
`chat-avatars` takes `{ phones, social: [thread ids], refresh: [keys] }` and answers `{ avatars, from: { key: whatsapp | messenger |
instagram }, links: { key: profile url } }`: WhatsApp first (as before), then `socialAvatars()` (`api/meta.js`) looks in
`social_threads` for the thread with that phone or with that CRM lead (`lead_id`, through `leadIdsByPhone()`), and for the thread
ids asked for directly (a lead made from a Messenger / Instagram chat, `crm_data.social.threadId` — `leadSocialKey()`); an expired
Meta link (`socialAvatarFresh()`, `avatarExpiry` reads `oe` hex and Messenger's `ext`) or a key the browser reports broken is
re-read from the Graph (`socialProfile`, ≤ 6 per call) and saved back on the thread. `WaFace` takes `lead={lead}` (every board /
card / follow-up / alert / home face passes it) or `social=<thread id>` + `seed` (the inbox's Meta faces go through it too), asks
both keys, prefers the number's picture (`pickFace()`, `lib/wa-avatar.js`, tested), sets `data-face-src`, and the viewer says
where the picture is from ("מסנג׳ר · 050-…"), with "לפרופיל" (Instagram) / "פתיחה בוואטסאפ". Browser cache key `afik_wa_avatars_v2`
(`{ u, s, l, x }`). A Meta lead-ads lead has no Facebook profile to read — its picture comes only from a chat (WhatsApp / Messenger /
Instagram) with the same number.
**A click on a face that has a picture opens it big** (`FaceViewer` in `src/WaFace.jsx`, a portal): the original file WhatsApp keeps
(usually 640×640, its size shown), as big as the screen allows but never more than twice its own size, with the name, the phone,
"פתיחת המקור" (a new tab) and ✕ / Esc / a click outside; the face is a `role="button"` (Enter / Space) and its click never reaches the
row, card or drag under it.
**Green API plan quota (466):** the free / Developer plan answers `466 "Monthly quota has been exceeded"` to every number
outside its few allowed chats while `getStateInstance` still says `authorized` ("connected, but nothing goes out" — every welcome
failed from 2026-10-11 until the plan is upgraded at console.green-api.com). `sendText` (`lib/automations.js`, also used by the
chat page's `chat-send`) remembers it in `app_settings.green_quota` (`greenQuota()` / `parseQuota()` / `quotaPaused()`, tested):
automatic sends pause for an hour after a refusal (then one send probes again), a refusal doesn't use up one of a lead's 3 tries,
and the first successful send clears the flag. `auto-health` and `chat-status` return `quota`; the automations header says
"לא שולח" with an upgrade banner, the WhatsApp page shows "מחובר · השליחה חסומה (מכסה)" + a banner, and a failed send shows
Green's real reason. A 429 (Green's per-second rate limit — the panel asks several things at once) is retried (`greenFetch`).
**Missed welcomes:** a lead whose welcome never went out (`auto.welcomeFailed`, or a Meta lead whose `meta:<id>` welcome failed in
`automation_log`) is offered in "היום" as `welcome:missed` ("הודעת פתיחה שלא נשלחה", `missedWelcome()`, tested) for 21 days, in any
rule mode; sending it counts as the welcome. The no-reply sequence starts only after a message actually reached the lead.
**{property}** in templates = `leadProperty()`: the short campaign name for Meta leads ("זרובבל 15", via `shortCampaign`), the
listing title for website leads. **"היום" layout:** KPI row (sending window · awaiting approval · sent · positive · failed), the
approval queue grouped by kind (missed welcome first, "send all N" per group, stops at the first quota refusal), compact rows
(lead + campaign + local phone + reason · the full message · send / skip / chat), then the schedule. **Renaming from "היום":** a click on a row's name opens an inline editor (Enter / Esc, "+ הוספת הפרויקט: <short campaign>") → the admin's `updateLead(id, { name })` (`onRenameLead`) = the same rename as the board (CRM, `meta_leads`, the chats, the open Lead Center); every row of that lead shows the new name at once and a message not edited by hand is re-rendered with it. **Wording per message:** a
template dropdown above every message (the item's category first, the whole library below — rendered for that lead in the
browser with `renderTemplate`), "נוסח אחר" (next template of the same category), "ערוך הודעה" (free edit), "שחזר נוסח"; the
group header has "נוסח לכל הקבוצה…". The send carries the chosen `templateId`. The built-in library has 77 bilingual templates
(welcome / late-welcome / investor / scheduling variants, follow-ups, visits, after-call, nurture, re-engagement, chat-ready
replies, deal steps; **"מתעניין – אחרי שיחה וחומרים"** (`cat: 'interested'`, 10 `int_*` templates, 2026-10-26): a lead who got the
materials after a good call — did you go over them, is there a direction or not ("גם "לא" זו תשובה טובה"), a call with the
developer, a meeting at our office, which of the two, what is still open, a few days later, who else decides, things are moving,
pick a time; the stage "מתעניין" (`discovery`) recommends them first and its stage message defaults to `int_checkin`; **"נוצר קשר"**
(`cat: 'contacted'`: `after_call`, `send_details` + 4 `ct_*` — the materials as discussed, narrowing down what they need, picking
up the conversation, thanks for the call); **"לא ענה" rewritten** (2026-10-26, every one aims at a call or a meeting, like a
person texting — "רק מוודאים שההודעה שלנו על זרובבל 15 לא נקברה אצלכם. יש מצב ל-5 דקות טלפון מחר?", the plans are ready, we tried
to catch you, phone or WhatsApp, still on the table ("גם 'לא כרגע' זו תשובה טובה"), things are moving, two concrete times, a
weekend opener, the last message without a team signature) + `nr_meeting` (half an hour at our office) and `nr_book` (the
booking link)), **written by people, from the Afik Hanahal page**: always plural — the office is "we" ("ראינו",
"נשמח", "נתקשר") and the lead is addressed in plural ("השארתם", "לכם", "אתכם"), which also keeps the Hebrew gender-neutral; the
message opens with **why we write and what the lead asked about** — the project / listing (`{property}`; `{when}` / `{where}` and what they look for, `{needs}`, live in the longer templates — the welcome stays one short line) — not with the office: "היי רונן, ראינו את הפנייה על זרובבל 15.\nלשלוח תוכניות ומחירים, או שנדבר בטלפון?" (**a project can have a welcome of its own** — `rules.welcome.byProject` `{ "<project's short name>": templateId }`, set in the welcome rule's card ("+ הודעת פתיחה משלו לפרויקט…", the projects the leads came from), matched by `sameProject()` with `leadProperty()`, so a project's picture only ever goes to its own leads; since 2026-10-30 "זרובבל 15" gets "פתיחה – קצר ולעניין - זרובבל 15 (עותק)": "היי {name}, קיבלנו את הפרטים על זרובבל 15. נוח שנתקשר היום?" + the project's picture; any other lead whose project / listing we know — a Meta lead's campaign counts — gets the rule's project welcome, `welcome_prop`, through `welcomeTemplateId()` in `lib/automations-shared.js`: the automatic send, the Lead Center's first text and the missed-welcome queue; it never names the office — the project says who we are). "אפיק הנחל" appears in at most 4 templates (a first message without a project, a late one, the months-later re-engagement, the review request), once, never as the opening words (test "every message is about the lead"); `{property}` / `{needs}` sit inside `[[ … ]]` wherever the sentence reads fine without them, so a lead with no project gets no generic "הנכס"; the lead analysis' suggested message (`lib/lead-analyze.js`) follows the same rules; later ones carry no signature (`{agent}`, default
"צוות אפיק הנחל", only signs the closing / holiday messages, inside `[[ … ]]` so an empty value drops the line); "היי" (or `{greeting}`: `timeGreeting()` = בוקר טוב / צהריים טובים / ערב טוב by the Israel hour, rendered at send
time) instead of "שלום … תודה על פנייתך"; the welcome says what a person would know — `{when}` (`leadWhen()`: היום / אתמול /
ביום שלישי, '' after a week) and `{where}` (`leadWhere()`: במודעה for Meta leads, באתר for website forms) — "ראיתי שהשארת פרטים
אתמול במודעה על זרובבל 15. אפשר להתקשר אליך לכמה דקות?"; 1–3 short lines, one concrete question ("היום אחר הצהריים או מחר
בבוקר?" rather than "מתי נוח?"), everyday words ("סגור", "בא לך", "יש מצב"), commas instead of typographic dashes, sentences
instead of bullet lists; no slashes, no
gendered present-tense or imperatives; no childish emoji. A test fails if singular wording comes back
("ראיתי", "אשמח", "לך", "השארת"… or "I" in English), if 👋 🙂 🙌 🎉 🙏 🔥, "–" or "•", bot
phrases ("נשמח לעמוד לרשות", "פנייתך", "צוות אפיק הנחל", "We would be glad", "Dear "…), a team signature block or a Hebrew text
over 110 characters (a first message: 100), or more than 2 lines, come back — the library was cut down on 2026-10-23 and again on 2026-10-25
(the welcome is one short line + one question: "היי אדי, ראינו את הפנייה על זרובבל 15.\nלשלוח תוכניות ומחירים, או שנדבר בטלפון?"; what the lead looks for
waits for the personal templates). **English messages** (rewritten 2026-10-24 in natural, professional English — "thanks for leaving your details", "Would you
like us to send…", "Tabu registration", "the Sharon region") **never carry a Hebrew word**: `lib/english-values.js` (tested — a test
renders all 77 templates in English for a Hebrew lead and fails on any Hebrew letter) writes the project in English
(`englishProject`: "זרובבל 15 - v2" → "15 Zerubavel Street", from a street / town list — add a new project's street there), the
form answers (`englishValue`: "5 מיליון ומעלה" → "₪5 million+", "3 חדרים" → "3 rooms", "פנטהאוז" → "a penthouse", towns), and
the name (the one typed in the form, else the Hebrew first name in English — `latinFirstName()` — else "Hi there"); a value it
can't write in English is left out (its `[[ … ]]` part drops). **Names:** a Hebrew message writes an English first name in Hebrew
(`lib/hebrew-names.js` `hebrewFirstName`, a list of ~450 Israeli names; "Ronen" → "רונן"); an unknown Latin name is left out
("שלום,") rather than guessed. `renderTemplate` closes the gap an empty placeholder leaves ("שלום ," → "שלום,"). The Lead Center's
quick replies use the same rules and the campaign's short name.
**Files in every chat, like WhatsApp** (2026-10-24): the chats tab (`ChatComposer` / `GreenAPIChat`), the Lead Center and the
lead card (`LeadConversation`) take photos, videos, PDF, Word / Excel and more — several at once (up to 30, 50 MB each — `MAX_FILES`), from
the paperclip ("צירוף"), dragged onto the conversation ("שחררו כאן") or pasted into the box. `src/ChatAttachments.jsx`
(`useAttachments`, `AttachTray` — thumbnails / file icons, size, ✕, per-file status —, `useFileDrop`, `DropOverlay`,
`pasteFiles`) + `src/lib/chatFiles.js` (tested: `acceptFiles`, `fileProblem`, `sendFiles`): every file is uploaded by the
browser straight to Supabase Storage (`wizard-upload-url`, `folder: 'chat'`, kinds image / video / pdf / doc → `property-media/
chat/<month>/…`; photos compressed to ≤ 1600 px JPEG first) — never through a Vercel function, so no 3 MB cap — and sent by URL:
`chat-send` / `messages` take `{ file, fileName }` → `sendText(…, { file, fileName })` → Green's `sendFileByUrl` with the original
name (`mediaFileName()`); the text is the first file's caption, then the rest; a failure keeps the unsent files in the tray. In
the Lead Center the very first message (the welcome) goes as text first, then the files.
**One group, like a WhatsApp album** (2026-11-02): the tray puts photos and videos first (`mediaFirst()`), every file is uploaded
first, 3 at a time (`uploadAll()`), then **one** request sends them back to back — `POST /api/meta/chat-send-files { phone, caption,
items: [{ file, fileName }], quotedMessageId? }` (`fileGroupRequest()` in `lib/wa-actions.js`, tested: https links only, ≤ 30) →
`sendText` per file, the text as the first one's caption, stops at the first failure / 466; near the function's time limit it answers
`partial` and `sendGroupRequest()` (`src/lib/chatFiles.js`, tested) sends the rest. The tray's header says "N קבצים · יישלחו יחד ·
M תמונות וסרטונים כאלבום אחד". **"שמירה לתבנית"** (the tray's header, `src/SaveFilesToTemplate.jsx`): the attached files are
uploaded to `property-media/templates/…` and added to a template the office picks (the lead's project's templates first, search;
`addFilesToTemplate()` in `lib/template-edit.js`, tested: after its own, no link twice, ≤ 30) or open a new template in the quick
editor with them and the box's text — so a property's regular set of photos / price list goes out again in one click.
**"גלריה" — the property gallery in every chat** (2026-11-08, `src/PhotoGalleryPicker.jsx` + the pure, tested `src/lib/photoGallery.js`):
a button next to "צירוף" in both message boxes (`ChatComposer` → `onOpenGallery` in the chats tab; `LeadConversation` — the Lead
Center, the lead card, the inbox's WhatsApp) opens every property that has photos (`galleryProperties()`: https photos only, no
repeats; **the lead's own project first**, marked "הנכס של הליד" — `propertyMatches()` reuses `projectKeys` / `projectsInText` from
`lib/project-chat.js`; then the ones on the site, sold / rented last; search by title / town / street / neighbourhood / gush), a
"נבחרו לאחרונה" row (`localStorage.afik_gallery_recent_v1`, 24, `pushRecent()`), a grid of the property's photos (CDN thumbnails —
`imageThumb`), a click selects (numbered in the order picked, across properties, at most the tray's room = `MAX_FILES` − what is
attached), 🔍 opens the photo big (wsrv 1600 px, ← / →, space selects, Esc closes only it), "בחירת כל ה-N" / "ניקוי", "פתיחת הנכס
באתר", the picks as a strip in the footer (✕ each) and "להוסיף להודעה קישור לנכס" (`picksLinks()`: one "<title>: …/p/<id>" line per
property) → "הוספה להודעה" = the tray's remote files (`addRemote(files, { from: 'gallery' })`, named `<title>-<n>.jpg` by
`photoFileName()`, labelled "מגלריית הנכסים"; nothing is uploaded again — Green fetches each photo by its URL, `greenHosted()` keeps
repeats off Supabase) sent together as one album. The list is the admin's `properties` (`src/lib/propertiesStore.js`
`setSharedProperties` / `useSharedProperties`; a screen without it reads `/api/properties` once). A phone: the list, then the
property's photos with "כל הנכסים" back, 3 columns, the footer full width. QA: the scratchpad's `gal/qa-gal.cjs` (chats tab,
desktop + iPhone) and `tq/qa-gcard.cjs` (the lead card).
**The gallery's own folders + the upload fix (2026-11-11):** every upload had failed since 2026-11-06 with "client.rpc(...).catch is not a
function" — `storageUsage()` in `api/seller-form.js` called `.catch` on a Supabase query, which is a thenable without one (a test in
`lib/supabase-watch.test.mjs` now fails on `.catch(` straight on a query; use `try / catch` or `.then(ok, fail)`). **Folders**
(`lib/gallery-folders.js`, tested; `app_settings.gallery_folders`): the office makes its own folders in the gallery ("+ תיקייה חדשה" —
a property that isn't on the site yet) and adds photos to them **or to an existing property** (a folder with `propertyId`, id
`g_p<property id>`: the extras follow the property's site photos; the site's property is never changed). `GET / POST
/api/meta/gallery-folders { ops }` — `applyFolderOps()`: create · rename · delete · add · remove · cover, each safe to repeat;
≤ 300 folders × 300 photos, https only. Photos are compressed in the browser (≤ 1600 px JPEG, `uploadGalleryPhoto()` =
`uploadImage(file, { folder: 'gallery' })` in `src/lib/templateImage.js`) into `property-media/gallery/<month>/…` (`wizard-upload-url`
takes `folder: 'gallery'`); a photo no folder holds any more is deleted from Storage only when it is a gallery upload and no
template / sent message (`wa_messages.file_url`) points at it (`galleryStoragePaths()`). Browser: `src/lib/galleryStore.js`
(`useGalleryFolders`, `galleryOps` — optimistic, sent one batch at a time in order) and `galleryEntries()` / `imageFilesOnly()` in
`src/lib/photoGallery.js` (tested). **The window, redesigned** (`src/PhotoGalleryPicker.jsx`): the list has "התיקיות שלי" and
"נכסים" with counts; a folder / property takes photos from "העלאת תמונות", the upload tile, a drop on the photos area or on its row
in the list (an overlay says where it lands), or a paste; an uploaded photo is **selected at once**; progress tiles, a reason for a
refused file ("לגלריה אפשר להעלות רק תמונות"); a folder's name is edited in place (✎), a folder / an uploaded photo is deleted with a
confirm (a property's site photos can't be); 4:3 tiles with a numbered check, zoom and delete on hover (always on touch); the
property-link option shows only when a property's photo is picked; phones: the list, then the folder with a one-row action bar.
Drag / paste events are stopped at the window (React events pass through a portal — a dropped file used to land in the chat's tray
behind it too). QA: the scratchpad's `gal/qa-gal2.cjs` (`PHONE=1` = iPhone 13).
**A picture per template** (optional): a template's `image` (an https URL; `templateImage()` / `isImageUrl()` in
`lib/automations-shared.js`) is sent as a WhatsApp image with the text as its caption — `sendText(phone, text, { image })`
(`lib/automations.js`) switches to Green's `sendFileByUrl` (`urlFile`, `fileName` from the URL, `caption`). Every path carries
it: the automatic welcome (`welcomeFor` → `image`), stage / no-reply / re-engagement sends, the approval queue (`suggestions` /
`upcoming` items have `image`; `sendItems` takes `it.image`, else the template's own by `templateId`), bulk jobs, the
templates tab's test send (`auto-test {image}`), the chat (`chat-send {image}`) and the Lead Center (`messages {image}`,
`lead-welcome {image}` — `''` = without it). The picture is picked, dropped or pasted in `src/TemplateImageField.jsx` (the
templates tab's editor and the chat's quick editor), compressed in the browser to ≤ 1280 px JPEG and uploaded through
`wizard-upload-url` with `folder: 'templates'` (`property-media/templates/…`, 1-year cache; `src/lib/templateImage.js`, previews
always through wsrv.nl `imageThumb()`); `withTemplate()` keeps it. The phone preview, the library cards ("עם תמונה"), the "היום"
rows, the ⚡ panel, the header menu and the Lead Center's quick replies show it; a template put in the box brings its picture
as a chip ("תמונה מהתבנית", ✕ = send without it).
**A picture per project on one template (2026-12-09 — the office: "the template about Henrietta Szold goes with this picture, not
Zerubavel's"):** a template keeps `images` { "<project>": https url } and `imageProject` (the project its own `image` belongs to; '' =
every lead). `templateImage(tpl, lead)` (`lib/automations-shared.js`, tested in `lib/template-image.test.mjs`): the lead's project
(`leadProperty()`, `sameProject()`) picks its picture; else the template's own — but only for a lead of `imageProject` (else
`project`) when one is set: a lead of another project gets the text alone, **never another project's picture**; without a lead (the
library, the editor) the template's own. Every send passes the lead: the automatic welcome, stage / no-reply / re-engagement sends, the
approval queue, bulk jobs (per recipient), `sendItems`, the chats' templates window / chips / menu and the Lead Center's quick replies
(`templateOptions`). `withTemplate()` keeps both fields. The editors (`src/TemplateProjectImages.jsx` in the templates tab and the chat's
quick editor — which reads the stored template, never the lead's picked one): "התמונה הראשית נשלחת ל" (every lead / only one project's
leads), "תמונה אחרת לכל פרויקט" (a row per project: the name with the office's projects to pick from, its picture, ✕) and "+ תמונה
לפרויקט". Live: the Lead tick workflow's `tplimg` input (`check[|<id>]` · `set|<id>|<project>|<url>` · `owner|<id>|<project>` ·
`unset|<id>|<project>`; `prop|<text>` = a property's published facts, to write its templates from) and `tpladd` (base64 of `{ templates: [{ id,
cat, project, he_title, en_title, he, en }] }` → written with `withTemplate()`, the same id again = an update). **Golda Meir 5's ten templates
(2026-12-09, `golda5_01`–`golda5_10`, project "גולדה מאיר 5", with the price ₪4,650,000 written in — change them there when the price
changes).** Set the same day: `int_direction` ("מתעניין – יש כיוון או לא?") — Henrietta Szold's leads get
`/img/wa/kurkoos-mini-neighborhood.jpg` (in the repository, served by the site), Zerubavel's picture only Zerubavel's leads. QA: the
scratchpad's `tpi/qa.cjs`.
**The admin is always Hebrew; the message language is per person (2026-12-09 — the office: "why are all the templates in English?
make them Hebrew again, with an option to turn them into English when we talk to an English speaker"):** the admin used to take the
public site's language (`localStorage.afik_lang`), so one visit to `/en/` turned every admin screen English and left-to-right.
Now `adminThemeValue` in `App.jsx` gives the admin `lang: 'he'`, and the page stays `dir="rtl"` in the dashboard and while the in-site
admin is open. The language a message is written in is chosen per person: `leadLang()` reads the office's choice `crm_data.msgLang`
first (then the English site's `origin.lang`, else Hebrew), so the automations follow it too (tested in `lib/lead-lang.test.mjs`).
Every templates window — the chats' window / menu / suggestions, the Lead Center and lead card quick replies — has "עברית | English"
(`useMsgLang()` in `src/lib/msgLang.js`): a switch is remembered for that person — on the CRM lead (`afik:lead-msg-lang` → the admin's
`updateLead(id, { msgLang })`) and, for a chat that isn't a lead, in this browser by phone (`localStorage.afik_msg_lang_v1`); every
open window of the same person follows it.
**Categories in the pipeline's order, opened on the lead's stage** (2026-10-26): `CATEGORIES` (`lib/automations-shared.js`) runs
פתיחה · נוצר קשר · מתעניין · רוצה להתקדם · לא ענה · אישי · עסקה · לא מעוניין · כללי (`short` / `en_short` = the button labels), and
`stageCategory(lead, { hasOut, hasIn })` (tested) says which one fits now: nothing sent → פתיחה; a new lead who got our message and
never answered → לא ענה; new + replied → נוצר קשר; contacted → נוצר קשר; discovery → מתעניין; meeting / negotiating → רוצה להתקדם;
won → עסקה; lost ("ללא מענה") → לא ענה; irrelevant / nurture → לא מעוניין. Every templates window has a button per category (with
counts, wrapped — never a hidden scroll; the stage's button is marked "השלב") and **opens on the stage's category**: the Lead
Center / lead card quick window (`.lcv-qcats`, then "הכל"), the chats tab's window (`ChatTemplatePicker`, chips / side column,
then "מומלץ" and "הכל"); the header menu puts the stage's category right after "מומלץ", then the pipeline's order. The search
always looks through the whole library.
**"קשר אחרון" on the lead card** (2026-10-26): at the end of the card's tab row, a pill with the last time we were in touch —
`lastContact(lead, chat)` / `lastContactText()` (`src/lib/leadFields.js`, tested): the open conversation's newest message
(`LeadConversation` `onActivity` now also reports `lastAt` / `lastDir`), call / meeting / WhatsApp notes and their outcome
("ניסינו להתקשר"), `lastCallAt`, automatic sends and the lead's reply — "קשר אחרון: 26 באוק׳, 11:52 (היום) · שלחנו בוואטסאפ" (always
the date, then how long ago); with no contact at all "קשר אחרון: עוד לא נוצר קשר · הליד נכנס לפני 4 ימים"; green under 3 days, amber
under 7, red after; the full date in the tooltip. A plain note doesn't count as contact. **The card's conversation column drags**
(its inner edge, `Splitter` → `--lc-conv`, 360–1100 px, `localStorage.afik_lead_card_conv_w`; double-click resets to 40 %).
**One template library everywhere** (2026-10-26, `src/lib/autoConfigStore.js`): the admin's `autoCfg` is published to every screen
(`setSharedAutoConfig` / `useSharedAutoConfig`) and any save comes back to it — the automations tab, the chats (window, menu,
"הצעות", quick editor), the Lead Center and the lead card (it used to keep its own copy, read once per session) all show the same
wording at once. The admin re-reads the config when its window is back in focus (≥ 30 s apart), so an edit from another device
arrives too. The automations tab re-syncs whatever is saved (unsaved rule edits stay in the draft) and every save there starts from
the server's current config (`fresh()`), so it never overwrites a template saved from a chat a moment ago. A template change
re-renders the "היום" queue on the server right away (`runAutomations` 1.5 s later), and the server's config cache is 5 s
(`loadConfig`), so the next automatic send uses the new wording.
**Sending in the chat** (messaging UI v2, 2026-10-23 — line icons from `src/uiIcons.jsx` (`Icon`, `CatTile` per template
category), never emoji in the UI chrome): **the message box** is `src/ChatComposer.jsx` (GreenAPIChat keeps the state) — one card
with the "מתבנית · <title>" line (changed → "שמירה בתבנית", ✕ clears the box), the attachment or the template's picture, the
text (grows; Enter sends, Shift+Enter = new line; the placeholder names the lead) and a toolbar: emoji · attach · "תבניות" … a
labelled green "שלח" / "שלח עם תמונה" (icon-only on phones). **"הצעות"** over the empty box (`ChatQuickChips` in
`src/ChatTemplatePicker.jsx`: the 3–4 templates that fit this lead now — the most personal one + the stage's category): a click
puts one in the box, the round button sends it. "כל התבניות" sits first, right after the label (on the right in Hebrew). **The templates window** (`ChatTemplatePicker`): categories (a side column when
≥ 860 px wide, chips otherwise) · the list · a WhatsApp preview of the selected message for this lead (editable in the bubble, its
picture can be left out) with "שלח עכשיו" and "הכנס לתיבה"; it opens on the best message for the lead, ↑ / ↓ move, Enter = to the
box, Ctrl+Enter = send, Esc; narrow screens show the list, then the preview with a back button. The header's "תבניות ▾"
(`ChatTemplateMenu`, hidden on phones — the composer has the button) has "שלח" on the active row. The Lead Center's composer
(`LeadConversation.jsx`) is the same card: template line, picture, full-width text, toolbar with "תבניות" and a labelled send
("שלח הודעת פתיחה" before the first message). Library cards in the templates tab are WhatsApp bubbles (light `#D9FDD3` in the light admin theme — `.au-wa-bub`).
**Personal templates** (category "אישי – לפי הפנייה"): `lib/lead-needs.js` `leadNeeds()` (tested) reads what the lead told us —
the lead card's fields (budget / rooms / area / timeline / dealType / propertyType) over the Meta form answers (matched by the
question's wording) and, for website leads only, the first sentence they typed — into `{needs}` ("4 חדרים, בכפר סבא, בתקציב של
3–4 מיליון"), `{budget}`, `{rooms}`, `{area}`, `{timeline}`, `{purpose}`, `{message}`. A `[[ … ]]` part of a template is kept only
when every placeholder in it is known, so one template works with or without the data; a fallback after a Hebrew prefix drops
its ה ("בנכס", never "בהנכס"). Six templates (`personal_needs` / `_budget` / `_message` / `_investor` / `_timeline` / `_followup`);
in "היום" every row shows "מה ידוע:" and a "✍️ התאמה אישית" button (`bestPersonalTemplateId()`), and the group menu has
"הכי אישי לכל ליד".
**WhatsApp page → ⚡ "תבניות מוכנות"** (`src/ChatTemplatePicker.jsx`): the whole library (77 templates, incl. chat-ready ones —
details, viewing offer / directions / feedback, financing, similar / new listings, price update, busy-now, office hours, owner
valuation, signing steps, contract documents, keys, review / referral requests) rendered for the open chat's lead (the lead row
from `leads`, so names, the campaign's short name and `leadNeeds` all apply), "מומלץ עכשיו" (the most personal template + the
stage's category, the welcome category before anything was sent), category chips, search, a Hebrew / English switch (default
`leadLang`), an editable preview, "שלח עכשיו" (`sendMsg(text)` — the panel stays open, so several go out in a row; the typed draft
and attachment are untouched) or "לעריכה בתיבה". Templates whose distinctive line already appears in the chat are marked "נשלח".
**Editing a template from the chat** (`src/TemplateQuickEdit.jsx`): "✏️ ערוך" on every row of the dropdown and in the ⚡ panel
opens the template itself (placeholders kept, variable chips, a live preview for the open chat's lead, Hebrew / English) →
"שמור במקום התבנית" (replaces it everywhere: chat, automations, bulk sends), "שמור כתבנית חדשה", or "שחזר לנוסח המקורי" for an
edited built-in. Saving re-reads `auto-config` first, writes `config.templates[id]` (`lib/template-edit.js` `withTemplate` /
`withoutOverride`, tested) and hands the new config up (`onAutoConfigSaved` → the admin's `autoCfg`). **From the message box:** a
template put in the box is remembered; once its text changes a bar offers "שמור במקום התבנית" — `untemplate()` aligns the edited
text with the render marked by `renderTemplate(…, { keys: true })` (`\uE000key\uE002value\uE001`) and turns every lead value
that survived the edit back into its placeholder ("אמיר" → `{name}`, "זרובבל 15" → `{property}`), then opens the editor to
confirm.
The chat header has the same library as a dropdown, **"⚡ תבניות ▾"** (`ChatTemplateMenu`, same file, same `useTemplateData`):
search, Hebrew / English, "מומלץ לליד הזה", the personal templates, then every category; a click puts the message in the box
(cursor at the end) to review and send, the row's "שלח" sends it as is; ↑ / ↓ / Enter / Esc; a fixed-position popover clamped
to the window; the footer opens the full ⚡ panel. Both render for `chatLead` (one memoized lead row per open chat).
Probe actions `wa` / `wa-send` check the chat page's own calls (`wa-send` texts the office number).

Scheduled bulk sends are jobs in `app_settings` (`automations_jobs`), rendered at send time. **Paced so WhatsApp doesn't block the
number** (2026-11-01 — it used to send 20 at once, 0.5 s apart): one message per tick for the whole line, then `nextAt` = a random
gap (`gapSec` 45 s / 1 min / 2 min / 5 min ±25 %, `paceGapMs()`), at most `dailyCap` (30 / 60 / 100 / 200) a day (`sentTodayCount()`,
then `nextAt` = the next day's sending window), only in sending hours (`respectQuiet`, now on for "send now" too), a lead who wrote to
us after the job was created is skipped ("ענו לנו בינתיים", `repliedSince()`, `skipReplied`), a 466 quota refusal leaves the
recipient pending and waits an hour; each recipient's lead is read on its own (`getLead`), never the whole list. Pure rules in
`lib/automations-shared.js` (tested, `lib/bulk-pace.test.mjs`; the engine end to end in `lib/bulk-jobs.test.mjs`). **The database
drives it:** pg_cron `afik-bulk-jobs` (every minute, `server/bulk-pace-migration.sql`) counts the due jobs (`public.afik_due_jobs()`:
status scheduled / sending, `at` and `nextAt` passed) and only then calls `auto-jobs-tick` with the database-made `remind_key`, so a
send keeps going with the panel closed and nothing is called at night or after the cap; the open bulk-sends tab nudges every 30 s.
The wizard (`src/CampaignsTab.jsx`): stage chips with counts ("ללא מענה" included), "רק מי שעוד לא ענה לנו" (`states[id].replied`;
a "ענה לנו" badge per row), then "קצב שליחה" (gap, daily cap, an estimate — `paceEstimate()`), the skip-replied switch and the
safety tips; the job card shows the pace, "ההודעה הבאה …", "הגיע למכסה היומית" and how many were skipped because they replied.
**A/B test** (2026-11-01): the wizard's first step is a full-window screen (`Modal xl`) — the template list scrolls on its own
(search, category chips with counts, each row shows its opening words) and the WhatsApp preview stays in view; "A/B טסט: כמה
נוסחים" picks 2–4 versions (A–D tiles, preview tabs per version; editing the text for one send works with one version only).
The recipients are shuffled and dealt out in turn (`abSplit()`), each keeps its `variant`, the job carries `templateIds`, and
the engine sends every recipient its own version (`ruleKey tpl:<version>`). Every job card shows **results** (`AbResults`,
`abResults()`: sent · replied after their message — `lastInboundTs` > the send · positive · opted out / negative · reply rate as
a bar), per version for an A/B; "מוביל" only once every version has ≥ `AB_MIN_SAMPLE` (15) sends, and a note when the gap is
under 5 points. Tested in `lib/bulk-pace.test.mjs` / `lib/bulk-jobs.test.mjs`.
**Files in a bulk send + a real message editor** (2026-11-15, the office: "add files to a bulk send — photos from the gallery, a
presentation — and better editing, files for every lead we pick"): the wizard's first step is three columns on a wide screen
(≥ 1280 px: templates · the text + files · the phone preview, which stays in view while typing; narrower = the preview above the
editor). **"נוסח ההודעה"**: "עריכת הנוסח לשליחה הזו" opens the text (עברית / English) with chips that put `{name}` · `{property}` ·
`{greeting}` · `{when}` · `{needs}` · `{bookingLink}` · `{agent}` · `{phone}` at the cursor, a character count and "חזרה לנוסח
התבנית" (the template itself never changes — `customText` on the job, as before); ‹ › walks the preview through the chosen leads.
**"קבצים ותמונות לכל נמען"** (`job.files`, ≤ 30, https only — `jobFiles()`): a template's own files come in by themselves when it is
picked (until the list is touched), "מגלריית הנכסים" (`PhotoGalleryPicker`; its "property link" option adds the links to the text),
"מקבצי התבניות" (`TemplateFilesPicker` in `src/CampaignsTab.jsx`: every file already on a template — a project's deck, price list,
plans — grouped by template, search, no upload again) and `TemplateFilesField` (pick / drop / paste, reorder, remove; names now
read "מצגת זרובבל 15 · PPTX" — `FileName`, an extension in a Hebrew line used to come out as "pptx.15 …"); the template's picture
has its own switch (`job.image = ''` = without it). What each lead gets is `jobSendSteps(text, { image, files })`
(`lib/automations-shared.js`, tested): the picture carries the text, else the text rides on the first file as its caption (a text
over 1024 characters goes alone first), then every file in order — the preview draws exactly that list (`PhonePreview steps`:
document cards with the type, video tiles, 4 photos or more as WhatsApp's album) with "ייצאו N הודעות לכל ליד"; the "send now"
confirm and the job card say how many files. **The engine** (`processJobs`): one recipient per tick as before, but it gets all its
messages in that tick; `r.step` counts the ones already out, so a tick that runs out of time or a 466 in the middle goes on from there
next time — never the text twice — and a recipient left midway is continued at once (no gap). The first message decides sent /
failed; a file that fails is listed on the recipient ("לא נשלחו: …") and the rest still go. Every file goes through `greenHosted()`,
so a deck sent to 100 leads leaves Supabase about twice. QA: the scratchpad's `bulk/qa-bulk.cjs` (`PHONE=1` = iPhone 13).
**From the leads board:** select leads (cards or table) → "שליחה מרובה בוואטסאפ" in the bulk bar (`afik:bulk-send` window event →
`AdminPanel` `bulkIds` → the automations tab's bulk sends, a new wizard with them already picked — only them are listed until a
filter is used). `auto-tick?key=` (key = `AUTOMATION_KEY`, or the admin token)
lets an external pinger such as cron-job.org run the engine every 5 minutes, so timing is exact even with the panel closed.
Sending hours are `[start, end)` per weekday in 0.5-hour steps (Israel time); welcome, replies and stage messages ignore them.

## WhatsApp Lead Intelligence (admin "לידים מוואטסאפ", `/admin-panel/wa-leads`) — 2026-12-06

The office: "everyone who writes to 055-981-1814 becomes a lead, in the right project, with a proper Hebrew name — and the name is
saved on WhatsApp too". **Every incoming message of the office line is read** — the Green webhook (`handleGreenHook` →
`WaIntel.onIncoming`, in the background with `waitUntil`, next to the callback analysis) and, as a safety net, `auto-tick` (after
`catchUpMessages`: `WaIntel.tick` reads every number with an incoming message in the last 6 hours that wasn't read yet — a missed
webhook, a busy lock; ≤ 6 numbers, 25 s) — and the open panel's `auto-run` (every 15 min) does the same, since GitHub runs the
lead-tick workflow only a few times a day —, plus the screen's "קריאת הודעות עכשיו" (`POST wa-intel-scan`). Groups, statuses, the office
line itself, outgoing messages and reactions are never read (`considerMessage()`).
**Per number** (`lib/wa-intel-server.js` `processPhone`): one worker at a time (`app_settings` row `wai-lock:<last 9>`, taken over
after 2 min; a busy number is marked `pending` and read once more right after); the same message twice = read once (`lastId`);
the last 40 messages of the chat (voice notes transcribed when `OPENAI_API_KEY` / `ELEVENLABS_API_KEY` is set) + the office's
projects (`lead_projects`) and properties (the `properties` table) + the WhatsApp name (`sender_name`) and the phone-book name
(`wa_book_names`) → Claude (`claude-opus-5-5`, effort low, structured `SCHEMA`) → checked by the pure rules of `lib/wa-intel.js`
(tested, `wa-intel.test.mjs`):
- **who it is** (`leadAction()`): already a lead → **update** (never a second lead for one number — `findLeadByPhone` again right
  before the insert); a client / business inquiry with ≥ 60 % → **create** (settings `mode: auto`; `suggest` = a person approves;
  `off`); a supplier / personal / spam it is sure of → **set aside** ("לא לידים", one click makes it a lead); anything doubtful, or
  Claude unavailable → **"לבדיקה"**. A number the office marked "לא ליד" stays out.
- **the name** (`nameDecision()`): standard Hebrew from a self-introduction ("היי, כאן לידור"), a signature, the WhatsApp name or the
  phone book; a word (a surname above all) is kept only when it appears in one of those sources — never invented; a business name is
  not a person's; ≥ 85 % = saved, below = a suggestion; a lead's existing Hebrew name is never replaced by itself
  (`nameConfirmed`); the name as it arrived stays in `crm_data.originalName`.
- **the project** (`projectDecision()`): ≥ 90 % assigned, 70–89 % a suggestion "לבדיקה", below none; the street-name match of
  `lib/project-chat.js` confirms Claude's pick (→ 95 %) or stands in at 75 %; two close candidates are never guessed (both + the
  question to ask the person); a property maps to the project its street names. On an existing lead a project chosen by hand or
  from the ad's campaign is never replaced — another project becomes `crm_data.interests[]`.
- **what they want**: kind, intents (`INTENTS`), topics, summary, wants, open questions, what was already sent, a stated budget,
  the next step, a 0–100 interest score with its reasons (never from writing style or anything personal), and **a draft reply**
  (plural, short, never sent by itself).
**A new lead** (`manualLeadRow` with `channel: 'whatsapp'` → source `whatsapp`): the Hebrew name, the project when sure, the first
message, a 💬 note with the conversation, `crm_data.waIntel` (the whole analysis), `origin.by: 'wa-intel'`, the owner from the
settings (per project / default), a follow-up task in an hour when they asked for a meeting / visit, **no automatic welcome**
(`auto.skipped.welcome` — a person answers). Then **the name goes into the office phone's WhatsApp contacts** (`saveWaContact` →
Green `editContact` / `addContact`, read back with `readWaContact`; `crm_data.waIntel.contactSync { ok, name, saved, at, error }`
— "ok" only when WhatsApp reads the name back; the person's own WhatsApp display name can't be changed by anyone) and the office
line gets one notice ("ליד חדש מהוואטסאפ: …", project, summary, score, next step, the screen's link). An existing lead is updated
(`leadPatch()`), and the office hears when a lead comes back after 30 days or crosses 80.
**The project in the lead's name, only when it is sure (2026-12-06 — the office: "the name per lead by the project, only if you
recognise it"):** setting `projectInName` (on by default) → `nameWithProject(name, project)` (`lib/wa-intel.js`, tested — the same
"<name> · <project>" form as `toggleProjectInName()` in `src/lib/leadFields.js`): a new lead gets "לידור · זרובבל 15" only when the
project was assigned (`status: 'auto'`, ≥ 90 %) — a suggestion never enters the name; an existing lead only when its project is known
(`projectOfLead()`: set by hand, its campaign, an alias); a name that already carries a project, a phone-number name or a Latin name stays
as it is. "שיוך לפרויקט" from the screen (`set-project`) moves the project in the name (another project replaces it, "בלי פרויקט"
takes it out) and renames `meta_leads` and the WhatsApp contact. **The existing leads, once:** settings → "הפרויקט בשם של כל הלידים
הקיימים" → `wa-intel-action { op: 'project-names', dry }` → `projectNames()`: first a preview (how many would change + examples), then
"עדכון N השמות" renames `contacts` (name + `crm_data.name`) and `meta_leads`, and queues the WhatsApp contacts in
`app_settings.wa_name_sync_queue` — `drainNameQueue()` saves a few a run (in `tick`, ~3 every tick) so Green isn't flooded; test leads,
leads with no known project and Latin names are skipped. **The office phone's contact name is the lead's name (2026-12-06 — the office: "make sure the lead's name is correct Hebrew — it
is <the full name saved on the phone>"):** `personBookName()` / `bookNameFix()` (`lib/wa-intel.js`, tested): a full Hebrew name of 2–3
words saved on the office phone for the number (our own " · project" suffix stripped; never a label such as "… לקוחה", a business word
or a project's words) beats a WhatsApp display name, a Latin name and a lead saved under its first name only — `nameDecision` gives it
`source: 'book'`, `status: 'verified'`, and an existing lead is renamed by it when it is **the same person** (same first name, or the lead's
name is empty / Latin / a number); a name the office confirmed by hand (`nameConfirmed`) is never touched. **The existing leads:**
settings → "השמות כפי שנשמרו בטלפון המשרד" → `wa-intel-action { op: 'book-names', dry }` → `bookNamesPass()` (the phone's
`getContacts` now — `phoneBook()` in `lib/automations.js` — over `app_settings.wa_book_names`): a preview, then "תיקון N השמות"
(`contacts` name + `crm_data.name`, the old name kept in `originalName`, `meta_leads`; the project added only when known, and only those
go back to WhatsApp through the queue). Probe actions `book-names` (dry) / `book-names-run`, or the Lead tick workflow's `booknames` input (`dry` / `run` → `auto-tick?booknames=`, with `AUTOMATION_KEY` — the probe's stored `ADMIN_TOKEN` is the old one and answers 401) — counts only. **Photos from the system to any lead:** the person's panel has "תמונות
מהמערכת · <project>" (the gallery, `PhotoGalleryPicker`, opened on the lead's project) — the photos sit as thumbnails over the reply
(✕ each) and "שליחה בוואטסאפ · N תמונות" sends them as one album with the text as the caption (`sendGroupRequest` →
`chat-send-files`); the reply box is always there, also with no AI draft. **Storage, no new table:** `app_settings` `wai:<last 9>` (the latest analysis, status lead / review / ignored, lead id, first / last
message, transcripts), `wai-lock:<last 9>`, `wa_intel_settings` (`cleanSettings()`: mode, thresholds, notify, syncContact, owners,
defaultOwner). **API** (admin): `GET wa-intel` (the list with each lead, counters — `intelStats()`, settings, projects) · `POST
wa-intel-action { phone, op }` (reanalyze · ignore · unignore · make-lead · set-project · set-name (+ WhatsApp) · sync-contact) ·
`POST wa-intel-scan` · `POST wa-intel-settings` (admin / office manager only — `SETTINGS` in `lib/admin-roles.js`).
**The screen** (`src/WaIntelTab.jsx`, the sidebar's "לידים מוואטסאפ" under מכירות ולקוחות): counters (this week, today, waiting for a
decision, high interest, project not sure, waiting for an answer, name not verified — each filters), search, project, filters, the
list (face, name, summary, lead / to check / project? / waiting tags, score, when) and the person's panel: the name (Hebrew, as it
arrived, where from, the WhatsApp save state, edit → "שמירה במערכת ובוואטסאפ", retry with the contact-sync tip), the project
(found / suggested with its certainty and why, alternatives, the question to ask, pick → "אישור ההצעה" / "שמירת השיוך", other
interests), what they want, the score with its reasons, the draft reply (edit, "שליחה בוואטסאפ" after a confirm → `chat-send`, copy,
"ניתוח וניסוח מחדש"), "לשיחה" / "כרטיס הליד", and for a number that isn't a lead "הוספה כליד" / "לא ליד". The office's notice links
`?lead=<id>`. Phones: the list, then the person. Tests: `lib/wa-intel.test.mjs` (11) and `lib/wa-intel-server.test.mjs` (the
engine with an in-memory database: a new number → a lead + WhatsApp name + notice; a double webhook; a second message updates; another
project → interest; a supplier; two close projects; an English name and a WhatsApp that didn't keep it; no name / Claude down; the
tick). QA: the scratchpad's `waintel/qa.cjs` (desktop light / dark + iPhone 13: the screen, `?lead=`, send, project, make-lead,
settings). Not built: routing by load, SLA timers, opening voice / photo files from the screen (they are in the chat).

## Connections (admin "חיבורים", `/admin-panel/connections`) — 2026-12-06

The office: "make sure all our pages are connected; if a permission is missing, clear easy steps with links — plug and play".
`lib/connections.js` (pure, tested): `META_NEEDS` (the scopes per feature — leads, Messenger inbox, Instagram messages, posting to a
page, posting to Instagram), `connectionPlan(facts)` → items (the Meta token, a row per feature's permissions, a row per page the token
reaches — in the inbox, messages / leadgen subscribed, its `tasks`, a linked Instagram —, pages in our lists the token doesn't reach,
WhatsApp (Green), Drive, Calendar, GA4), each `ok | warn | bad | info` with numbered steps and direct links (business.facebook.com
system users / pages / Instagram accounts, Green's console, the screens) and a one-click `action`. `connectionFacts()` in `api/meta.js`
measures it live (`debug_token`, `/me/accounts?fields=tasks,instagram_business_account`, each page's `subscribed_apps`, `greenStatus`,
`Drive.status`, `GCal.status`). API: `GET connections` · `POST connections-token { token }` (checked with Meta — valid and reaching at
least one page — then stored in `app_settings.meta_system_token`, never returned) · `POST connections-page { id, name }` (into the inbox
+ `messages` / `message_echoes` / `messaging_postbacks`, `leadgen` for the leads pages); both writes are main admin / office manager
(`SETTINGS` in `lib/admin-roles.js`). **The Meta token is plug and play:** `loadMetaToken()` (top of the handler, once a minute) makes a
pasted token win over Vercel's `META_SYSTEM_USER_TOKEN` (the page-token cache is dropped) — no redeploy. A Meta token written in `api/meta.js`
(an old, already invalid fallback) was removed on 2026-12-06 — never put a token in the code again (the repository is public); the
live check that day: Vercel's token valid, never expiring, every scope above; WhatsApp, Drive, Calendar, GA4 connected; the second
page (Danielle Wander) has no Instagram linked. The Marketing Center links its missing permissions here and no longer says "חסרה הרשאה"
while the check is still loading. Live check without a browser: the Lead tick workflow's `auto-tick?connections=1` (levels and counts; page
rows without names). QA: the scratchpad's `conn/qa.cjs` (desktop light / dark + iPhone: the plan, one-click page, a bad / good token).

## Inbox — WhatsApp + Messenger + Instagram of every page → leads (admin "תיבת הודעות", `/admin-panel/social`)

(2026-11-03) `src/SocialInboxTab.jsx` + `api/meta.js` `handleSocial` / `storeThreadBatch` / `storeSocialEvents` / `syncSocialStep` /
`waImportStep` + the pure, tested `lib/social-hook.js`; tables `social_threads` / `social_messages` (`server/social-migration.sql`: RLS
on, service key only, `social_threads` announced on the change bus) and `public.afik_wa_threads(lim)` (`server/social-inbox-migration.sql`,
applied: one row per phone of `wa_messages` — the newest message, count, how many of theirs came after our last). **One list for
every channel, newest first, "הכל" open by default**: the office's WhatsApp line (`GET social-wa`: named from the CRM lead / phone
book in proper Hebrew, linked to the lead by the last 9 digits — `leadIdsByPhone()`, 2-min cache) and Messenger / Instagram of
**every page in the inbox** — the leads' pages (`META_PAGE_IDS`, always) + any page switched on in "חשבונות מחוברים"
(`app_settings.social_pages` `[{ id, name, on, ig }]`, `cleanSocialPages` / `inboxPageIds` / `accountLabels`; `POST social-page
{id, name, on}` also subscribes the page to `messages`). The webhook (`/api/meta/webhook`, `object: 'page'` messaging and `object:
'instagram'`) keeps only inbox pages; leads (`leadgen`) still only from `META_PAGE_IDS`. Names show in proper Hebrew (`name_he` =
`hebrewFullName`, the stored name stays as Meta gave it). **Unread is obvious:** a row whose last word is the person's (a Meta
thread's `unread`, a WhatsApp chat's `waiting`) is bold with a green count and an accent bar, "לא נקראו" is a filter (with its count
in green), and the conversation draws a "N הודעות חדשות" line before them (`unreadCount` in `LeadConversation`; `social-thread`
returns the count it just cleared and sends Messenger `mark_seen`); "סימון כלא נקרא" (`social-unread`) makes the row bold again.
The list: search, filters (הכל · לא נקראו · עוד לא ליד · וואטסאפ · מסנג׳ר · אינסטגרם), a chip per page, each row with the channel's
icon on the face and "where" (the page / קו המשרד). **A WhatsApp chat is the real WhatsApp conversation** — `LeadConversation`
(`hideHeader`; the CRM lead or a stand-in for a number that isn't one): reply with a quote, reactions, forward, select several,
save as a template, emoji, templates, files, ticks, live updates. **A Messenger / Instagram chat**: the same ▾ menu on every bubble
(`ChatMsgMenu`: copy, save as a template → `TemplateQuickEdit`, forward → `InboxForward` = the text to up to 10 conversations of any
channel, a typed number too; Instagram also ❤️ — `social-react`, Meta's API knows only "love" and nothing on Messenger), an emoji
grid (`EMOJI` from `ChatComposer`), templates (`ChatTemplateMenu` in the header, `ChatQuickChips` over an empty box, the full
`ChatTemplatePicker` window — rendered for the CRM lead or a stand-in; the text only), a reply box (`social-send`, past 24 h the
`HUMAN_AGENT` tag). Both: the face opens big (`FaceViewer`, exported from `src/WaFace.jsx`, with a profile link), the name links
to the person's profile (`profileLink()`: wa.me · instagram.com/@handle · the chat in Meta Business Suite — Meta never gives a
Messenger profile address); **a click on the name edits it** (`ChatNameEdit` with `onRename`: a WhatsApp chat → the CRM lead's
`updateLead` or `chat-contact-name`; a Meta thread → `social-rename`, which also renames its lead) with "+ הוספת הפרויקט"; **the
lead's tools row** (`.si-tools`, for a chat whose person is a CRM lead): the stage pill menu (`StageMenu`), the **project chip with its
dropdown** (`ProjectChip` — pick, search or create), follow-up, notes, AI summary, "כרטיס הליד"; **"לא ענו לנו"**: a chat whose last
message is ours for over an hour carries "לא ענו · 2 ימים" (row chip + the tools row) and has its own filter; **delete**: the ⋯ menu
deletes a Meta conversation (`social-delete`, its messages with it; the lead stays) or **hides** a WhatsApp chat from the inbox
(`social-wa-hide` → `app_settings.wa_hidden_chats`; the "מוסתרות" filter shows them, "החזרה לתיבה" brings one back), A− / % / A+ and Ctrl / ⌘ + wheel zoom the chat (`--si-z`, `localStorage.afik_inbox_zoom`), the list's
edge drags (`Splitter`, `afik_inbox_list_w`), and **"הוסף כליד"** (name, phone / email, stage, **project / property — pick, search
or create** (`ProjectSelect`), a note → `social-to-lead` / `social-wa-lead` (`manualLeadRow` with `channel: 'whatsapp'` → source
`whatsapp`; a phone already a lead opens that lead), the last 8 messages as the first note). **"חשבונות מחוברים" = the one-stop
shop:** summary pills, the pages in the inbox (picture, Messenger status with "חיבור להודעות", the linked Instagram, how many
conversations, "הסרה מהתיבה"), **"עמודים שאפשר להוסיף"** — every page the System User reaches that isn't in yet, "+ הוספה לתיבה"
(`/me/accounts` in `social-status` → `available`), a 3-step guide with links for a page not listed (Pages → Add / Request access;
System users → afik-api → Assign assets → Full control; רענון), the WhatsApp line, and **the whole history imported in steps** (one
call ~40 s, the browser carries the cursor, progress + stop): `social-sync {cursor}` — every inbox page × Messenger / Instagram,
25 conversations per Graph page × their last 100 messages (`conversationEvents` + `threadRowFrom`, 3 queries per conversation,
names from the participants, a missing name / picture filled later); `social-wa-import {cursor}` — Green `getChats` →
`getChatHistory` 100 per chat → `afik_wa_backfill` (quiet). **Setup on Meta's side (once):** a System User token with
`pages_messaging`, `instagram_basic`, `instagram_manage_messages`, `pages_manage_metadata` (+ the leads scopes) in
`META_SYSTEM_USER_TOKEN`, App Review for the messaging permissions, the Instagram object subscribed to `messages` in the app's
Webhooks, and on the phone Instagram → messages → "Allow access to messages".
**The three messaging screens on a phone** (2026-11-04 — the inbox, the chats, the Lead Center; one design in
`src/mobileMessagingCSS.js` `MOBILE_MSG_CSS`, injected by `AdminPanel` after `ADMIN_THEME_CSS`, every rule scoped with `:root`; desktop
unchanged): **the shell** — the inbox is a full-screen tab now (`FULL_TABS` in `AdminPanel.jsx`; it used to sit in the padded, scrolling
content area, so the page scrolled behind the chat), a full-screen tab ends exactly on the bottom bar (`58px + safe area`, no double
padding), the notices are one line on a phone and hidden over an open conversation (`.admin-main-pane:has(.wa-has-contact, .si-has-conv,
.lc-has-lead)`), the public site's `section { padding: 16px !important }` no longer insets the inbox; **the keyboard** —
`useKeyboardViewport()` follows `visualViewport`: while an input has the focus and the keyboard takes > 140 px, `html.kb-open` +
`--app-h` size the shell to what is left, the bottom bar / top bar / notices step aside and the composer sits on the keyboard (iOS kept
the layout viewport and slid the composer under it); **the bottom bar** — short labels (ראשי · לידים · צ׳אטים · מרכז לידים · נכסים), 19 px
icons, 10.5 px labels, the active screen as a tinted pill, badges on the icon (`.abn-*` in `App.jsx`); **headers** — the chats header is
two rows on a phone (back chevron · face · the full name + phone; then `.wa-head-tools`, one sideways-scrolling strip: templates, ✓ טופל,
project, stage, AI, notes, follow-up, the lead — `display: contents` on desktop), the Lead Center has its own phone bar (`.lc-mbar`:
back · face · name + phone · campaign · when, call and lead-card round buttons; then chat / details, stage, status, follow-up in one
strip; renaming opens a full-width row — input, "+ הוספת הפרויקט", ביטול / שמירה 42 px — and `LeadConversation` gets `hideHeader`, so
the name isn't drawn twice); a tap on a list row's name opens the lead on a phone (it used to start renaming); the inbox header formats
the phone 052-801-7218; **conversations** — bubbles up to 84 % wide, 15 px text, 12 px radius; on a touch screen **press and hold a bubble
opens its menu** (`ChatMsgMenu`: 430 ms, a move or scroll cancels, the menu opens next to the finger, never under it) and the ▾ corner
button is hidden (it covered the first line); a message with no letters (an emoji) keeps the bubble's direction (`.lcv-txt.nb`), so its
time no longer overlaps it; **composers** — the text on top (16 px, so iOS doesn't zoom on focus; 44 px, grows to 132 px), a bar of 38 px
round icon buttons under it (emoji, attach, booking link, templates) and a round 42 px send (the first welcome keeps its words);
`.si-composer` the same; inputs in these screens are 16 px. Scale: icon buttons 40 px (38 in a composer bar), chips 32 px, names 16 px,
body 15 px, secondary 12.5 px. **QA:** the scratchpad's `mob/audit.cjs` (`node audit.cjs [social|chats|meta|all] [width]`; `DESK=1` =
1366 px, `DARK=1`, `RENAME=1`) opens each screen with a long name, a long link and a 140-message chat at 375 / 390 / 402 / 430 px, then
with the keyboard (the viewport 336 px shorter, the composer focused) and reports sideways overflow, buttons off-screen or cropped,
targets under 24 × 28 px, clipped labels and anything covering the composer — all three screens clean at every width.
**The keyboard on an iPhone (2026-11-06):** iOS Safari doesn't shrink the layout viewport for the keyboard — it shrinks and **pans**
the visual one (`visualViewport.offsetTop` > 0), so the shell pinned to `top: 0` slid up behind the address bar (the chat header
vanished) and a black strip opened between the composer and the keyboard. `useKeyboardViewport()` now also sets `--vv-top` =
`offsetTop` and `html.kb-open .admin-shell { top: var(--vv-top) }`, so the shell is exactly the visible area; while typing on a
phone the tools strips (`.wa-head-tools`, `.si-tools`, `.lc-mbar-tools`) step aside and only the name row stays (like WhatsApp).
QA: the scratchpad's `mob/audit.cjs` with `IOSKB=1` fakes iOS's visual viewport (336 px keyboard, panned 230 px) and checks that the
shell starts at the visible top, the header is on screen and the composer ends on the keyboard (`*-ioskb.png` = what the person sees).
**Every window above the keyboard, cards dragged with a long press (2026-11-10 — the office: "on a phone, with the keyboard up, the
buttons of a window can't be reached"):** `useKeyboardViewport()` also sets `--kb-bottom` (the layout viewport under the keyboard) and,
when the field being typed is inside a `[role="dialog"]`, scrolls it to the middle of the window once (`lastField`). While
`html.kb-open` (phones, `App.jsx`) **every `[role="dialog"][aria-modal="true"]`** — the new-lead window, the call summary, the lead card
(`.lc-dialog`: the whole visible area), follow-up / task windows, the templates and documents windows, `Modal` / `Drawer` of
`automationsUI` — is pinned to the visible area (`top: var(--vv-top)`, `max-height: var(--app-h)`), so its own footer stays on screen,
and a bottom sheet (`.dtp-sheet`, `.au-sheet`) sits on the keyboard (`bottom: var(--kb-bottom)`). Windows that scroll as one block got a
**sticky footer** (the new lead / projects `.lp-modal > .lp-form-foot`, the follow-ups' `.fv-modal-foot`, the call summary's buttons;
44 px buttons, the safe-area inset). **Dragging on a phone:** the leads board's pipeline uses `MouseSensor` (a small move) +
`TouchSensor` (`delay: 220, tolerance: 8` — hold a card to drag it, a short vibration where supported) and `.lb-card` is
`touch-action: manipulation` (it was `none`, so a swipe that started on a card couldn't scroll the column). QA: the scratchpad's
`qa-kb-dialogs.cjs` (iPhone 390 px, iOS's panned visual viewport faked: the window, the field and the save button inside the visible
area — new lead, call summary, lead card).
**Never the text fallback, a short address to keep (2026-12-15 — the office sent a screenshot of the plain-text page "אפיק הנחל - ייזום,
שיווק…" with its link list: "make sure this cache and this screen never show again; first login on a phone must be easy; a dedicated link to
bookmark"):** `#root`'s fallback (`main.afik-fallback` in `index.html`) is for crawlers / no-JS only — a head script adds `html.afik-js` and
CSS hides it whenever JavaScript runs. The app's own addresses (`/admin`, `/admin-panel`, `/dashboard`, `/newproperty`, `/sell`, `/book`, `/s`,
`/sign` …, `html.afik-app`) get a loading screen instead (`#afik-boot`: the AH app icon, "טוען…", a thin bar), removed by `src/main.jsx`
right after the first draw (`bootDone`, which also drops a `_v` the recovery added). **Recovery (the boot guard):** a script of the page that
404s (an old cached copy whose `/assets/` file is gone), a page still controlled by a service worker (this site has none — an old one is the
classic stale cache), or no app after 15 s (25 s elsewhere) → the browser's Cache Storage is emptied, any service worker unregistered and
the page loaded fresh once (`?_v=`, at most once a minute — `sessionStorage.afik_boot_retry`); failing again → "הטעינה לוקחת יותר מהרגיל"
with "טעינה מחדש", never an endless reload. **The address to bookmark:** `https://www.afikhanahal.co.il/admin` (also `/office`) → 307 to
`/admin-panel` (`vercel.json` `redirects`); the admin's title is "אפיק הנחל · מערכת ניהול" (the bookmark's / home screen's name), and the
login screen says the address with "העתקה" and the phone's own steps (Safari: Share → Add to Home Screen; Chrome: ⋮ → Add to Home screen;
desktop: Ctrl / ⌘ + D) — `BookmarkHint` in `src/AdminLogin.jsx`. QA: the scratchpad's `boot/qa.cjs` (iPhone 13: no fallback on the admin,
the loading screen, the login, the title; an old copy → fresh once → login, the address clean; always failing → the message, two loads only;
the homepage unchanged).
**A tab never stays on an old deploy (2026-11-10 — "the screen that shows and jumps on entering"):** a tab left open across a deploy
(or restored from memory) kept running the old build; its screens' files were gone, and the SPA rewrite answered them with
`index.html` under `/assets/…` — which `vercel.json` caches for a year (`immutable`), so a missing file stayed broken in that
browser; the old screen showed, a screen failed, the page reloaded and jumped. Now: the rewrite skips `/assets/` (a missing file is a
plain 404), `/admin-panel(/…)` and `/dashboard(/…)` are `no-cache, must-revalidate`, and `src/lib/appVersion.js` (tested) names the
build by its main script (`/assets/index-<hash>.js`): `watchBuild()` (mounted in `AdminPanel`) asks the live HTML (`no-store`) 4 s
after opening, every 10 min, on coming back after ≥ 15 s away, from the back-forward cache and back online; a newer build reloads at
once unless someone is typing or a window is open — then a quiet "יש גרסה חדשה של המערכת" bar with "לרענן עכשיו", and the reload
happens at the next quiet moment (focus leaves the field). `reloadOnce()` = at most one reload a minute (the old `_chunk_reload` flag
allowed one per session, so the second stale screen of the day stayed broken), used by `lazyWithRetry` (`App.jsx`) and the
`vite:preloadError` listener (`main.jsx`). QA: the scratchpad's `qa-build.cjs` (`NEWBUILD=1` = a newer deploy → one reload, no loop;
`MISS=<chunk>` = a missing screen file → at most one reload).
**No flicker while moving between fields on a phone (2026-11-10 — the office: "on mobile everything flickers every time I enter a
field" in the documents wizard):** three causes, all in `useKeyboardViewport()` / the admin CSS: (1) every field focused in a window
was scrolled to the middle with a smooth `scrollIntoView` — a jump on every tap; now `keepInView()` scrolls the window's own scroller
once, instantly and minimally, and only when the field is hidden or within 56 px of the keyboard (room for the button under it; a
sticky footer `.dw-foot` / `.lp-form-foot` / `.fv-modal-foot` / `[data-sticky-foot]` is the limit instead); (2) a pinch zoom shrank
`vv.width` and read as a rotation, so the keyboard was forgotten and the layout flipped — the baseline now follows
`window.innerWidth` and nothing changes while `vv.scale > 1.02`; (3) `window.scrollTo(0, 0)` ran on every pan and fought iOS — now once
when the keyboard opens (never inside a window). The viewport's in-between values while the keyboard animates / iOS pans are waited
out (90 ms), the CSS variables change only by ≥ 3 px, and every admin field is 16 px on a touch screen (`ADMIN_THEME_CSS`,
`pointer: coarse` — iOS zooms in on anything smaller). QA: the scratchpad's `qa-kb-flicker.cjs` (iPhone, the wizard: one layout
switch, no scroll on a visible field, the window stays put, a zoom changes nothing — the old code fails two of them) and
`qa-kb-dialogs.cjs`.
**Back / forward move between admin screens** (2026-11-04): `AdminPanel` listens to `popstate` and sets the screen from the
address (`ADMIN_PATH_TO_TAB`) — Back used to change the address only, so "/admin-panel/social" showed the chats (or whatever was
open). The inbox's and the documents tab's "כרטיס הליד" / "פתיחת הליד" open the lead card over the current screen
(`reminderCardId`) instead of jumping to the leads board (the URL sync dropped the `?lead=` they added). **Pages in the inbox
(2026-11-04):** "אפיק הנחל" (+ Instagram afik.hanahal) and "Danielle Wander" (a Facebook page; no Instagram linked) are in. A
personal Facebook profile can't be connected (Meta's API reads only pages); an Instagram account must be professional and linked
to a page. "Kurkoos Group" isn't reachable by the System User yet: Business settings → Pages → add it to the business (or request
access), then System users → afik-api → Assign assets → that page, full control → the inbox's "חשבונות מחוברים" → "+ הוספה לתיבה".
Probe actions `social` (the pages / Instagram the System User reaches, which are in the inbox, missing scopes — names only) and
`admin-nav` (which screen `/admin-panel/social` lands on, desktop + phone, no screenshots).

## Documents & digital signatures (admin "מסמכים וחתימות", `/admin-panel/documents`; the client's page `/sign/<token>`)

(2026-11-03) The office's brokerage-order form ("טופס הזמנת שירותי תיווך", אפיק הנחל יזום, שיווק, תיווך נדל"ן בע"מ, ח.פ. 517082038)
from a template to a signed PDF in the lead's card — our own DocuSign-like flow, no account for the client.

| Piece | Where |
|---|---|
| Rules + texts (pure, tested): company, the 8 clauses with `{placeholders}`, fee arithmetic (percent / fixed / months of rent, VAT), `AH-<year>-NNNN` numbers, Israeli ID checksum, input cleaning, statuses, `publicView`, the lead's compact entry, every WhatsApp / email text, stats | `lib/documents.js` (+ `.test.mjs`) |
| Hashes (node only): the event chain `sha256(prev \| event)`, file SHA-256, the token hash | `lib/documents-hash.js` |
| The PDF: pdf-lib + Rubik (embedded from `lib/fonts/rubik-*.js`, base64) + the Unicode bidi algorithm (`bidi-js`) per line; the logo PNG `lib/doc-assets/logo-black.js` (rebuild: `node scripts/raster-logo.cjs`); a certificate page on a signed document | `lib/doc-pdf.js` (+ `lib/doc-pdf.test.mjs`, which extracts the text with poppler when present) |
| The Word file (`docx`, bidirectional paragraphs, Rubik, tables, the signature image) | `lib/doc-docx.js` |
| Server: Supabase tables + the private bucket `documents`, settings, sending (WhatsApp through Green, email through the office Gmail with the PDF attached), OTP, signing, copies + office notices, the lead link | `lib/documents-server.js` |
| API `/api/meta/docs-*` (admin) · `/api/meta/sign-*` (public, token in `t`) | `api/meta.js` → `handleDocs` |
| DB: `documents`, `document_events` (hash chain), bucket `documents` (applied 2026-11-03) | `server/documents-migration.sql` |
| Admin tab: tiles, list (search / status / period), the wizard (lead → property → terms & fees → preview → send) with the live A4 preview, the drawer (files, send log, audit chain, resend / fresh link / cancel), settings (VAT, default agent, notify numbers + email, logo, the clause editor) | `src/DocumentsTab.jsx` |
| The A4 sheet in HTML (the wizard's preview and the client's page) | `src/DocPreview.jsx` |
| The client's signing page: the document, zoom, OTP by WhatsApp / email, name + ID, consent, a drawn (or typed) signature, the done screen with the signed copy | `src/SignPage.jsx` (route in `src/main.jsx`, noindex) |
| The lead card's tab "מסמכים וחתימות" (`crm_data.documents[]`, "+ מסמך חדש" → `afik:new-doc` → the wizard on that lead) | `src/LeadDocsTab.jsx` |

**Templates from any document (v2, 2026-11-04):** "תבניות" → "העלאת מסמך חדש": a Word file (mammoth), a PDF with a text layer
(pdf-parse) or a scan / image (Claude's vision through `claudeJson` with content blocks — the office is told to proofread; without
`ANTHROPIC_API_KEY` the text can be pasted) → `POST docs-extract` (the bytes; the file kept under `templates/` in the bucket) →
`lib/doc-extract.js` (tested with our own Word / PDF output) → `textToBlocks()` (headings, numbered clauses, paragraphs) +
`detectFields()` (blanks, ת.ז., phones, emails, dates, percents, prices → suggested standard fields) in `lib/doc-templates.js`
(tested) → `src/TemplateEditor.jsx`: three panes — the fields (the standard ones, `STANDARD_FIELDS`, grouped: client / property /
project / fees / agent / company / document, filled by the CRM; the template's own fields, "+ הוספת שדה": label, key, type —
text / number / date / money / percent / checkbox / select —, required, default, hint), the document (blocks as editable
paragraphs; select text → a field; the suggestions applied in one click; block kind heading / paragraph / clause; add, delete,
reorder) and the settings (name, title, the fixed sections: parties / property / fees / signatures, the chosen field). Saved in
`doc_templates` (`server/documents-v2-migration.sql`); the built-in brokerage order is `brokerageTemplate(clauses)`. A
template's `{KEY}` placeholders (and the legacy `{camelCase}` ones) are filled by `templateValues()` / `renderBlocks()`; every
renderer (PDF, Word, the HTML sheet, the signing page) draws `blocks` + the template's `sections`, so a custom document can
drop the property / fee tables. The wizard: a template step, the client + **project** step (`ProjectSelect`; prefilled from the
lead's project), property / fees only when the template needs them, a "פרטי המסמך" step for the template's own fields (required
ones block the send; the empty standard keys are listed), the live preview, send. `documents` carries `template_id`, the frozen
`template` (at the first send), `project_id` / `project_name`, `agent_name`; `data.fields` holds the own field values. The
server runs without the v2 migration (every read / write falls back to the v1 columns once it sees the missing column —
`v2Ready()`, `status().v2`; the tab shows a hint). The tab has areas: סקירה (tiles + breakdowns by project / agent / type /
month — a row scopes the list), כל המסמכים (filters: status, period, project, agent, type; columns incl. project, agent,
channel, opened), תבניות, הגדרות; `?project=<id>` / the projects manager's "מסמכים וחתימות" button (`afik:project-docs`) open
the tab scoped to a project with its own KPI strip (sent / waiting / signed / completion %). Probe action `docs` checks
`docs-templates` and `docs-drive-status` too.
**Several signers, reminders, Google Drive (v3, 2026-11-04):** the wizard's client step has "חותמים נוספים" (a spouse / partner /
guarantor — `data.signers`, ≤ 3 after the client, `SIGNER_ROLES`); the signing runs **in order**: `data.signing = { current, list:
[{ i, name, phone, email, role, status: waiting | sent | opened | signed, sent_at, signature, signature_path }], reminders, tok,
noRemind }` is made at the first send (`startSigning`), the document's own token / OTP columns always belong to the signer whose
turn it is (`currentSigner`), `publicView` points the OTP at them (`signer: { index, total, name, list }` — the signing page shows
"חותם 2 מתוך 2" and the order), a signature advances the state (`advanceSigning`) and sends a fresh link to the next signer
(`nextSignerWaText` / `nextSignerEmail`, events `partial_signed` + `signer_sent`, the office's "חתמו 1 מתוך 2" WhatsApp, the page says
"החתימה שלכם נקלטה … עובר לחתימת X"); the last signature renders the signed PDF with a box per signer (`signatures` in `renderPdf`,
the certificate page lists every signer) and sends the copy to every signer. The table shows "1/2", the drawer the order. **The
current link is kept encrypted on the document** (`signing.tok`, AES-256-GCM in `lib/documents-hash.js` `encryptToken` /
`decryptToken`, key from `DOC_TOKEN_SECRET` else the service key; the lookup stays by hash), so "שליחה חוזרת" and every reminder
carry the SAME link the client already has (a renewal / expiry makes a new one). **Reminders** (`settings.reminders { enabled,
days: [2, 5], from: 9, to: 20 }`, settings tab "תזכורות והתראות"): `remindUnsigned()` in `auto-tick` / `auto-run` — `reminderDue()`
(tested): the clock starts when THIS signer got the link, one step once, one a day at most, Israel hours, never for a signed /
cancelled / expired / muted document — `reminderWaText` / `reminderEmail`, event `reminder_sent`, `signing.reminders[]`, the send
log; the drawer has "שליחת תזכורת עכשיו" and "בלי תזכורות למסמך הזה" (`POST docs-remind { id, now } | { id, off }`). **Office
notifications per event** (`settings.notifyOn`: opened · partial · signed · expired · failed · reminder — `notifyOffice()` →
`officeEventText()`, the office line + the settings' numbers). `sweepExpired` now notes the lead and tells the office. **Google
Drive** (`lib/google-drive.js`, tested; a sync target only — the database and the private bucket stay the source of truth): the
calendar's Google OAuth client with the `drive.file` scope (the app sees only files it made), the same callback URL
(`booking-oauth-callback` routes a state carrying `.drive.` to `Drive.connect`), the refresh token in `app_settings.google_drive`
(+ the folder-id cache). Every sent PDF and signed PDF is queued (`data.drive = { status: pending | synced | error | failed, want,
files: { original | signed: { id, name, link, folder } }, tries, error }`, `driveQueue()` tries at once with a 9 s cap) and
`driveTick()` (auto-tick / auto-run / "סנכרון עכשיו" = `POST docs-drive-sync { id? }`) uploads what is owed: the tree
`Afik HaNahal / Documents / Projects / <project> / Sent Documents · Signed Documents` (`General/` without a project, `Templates/`
for uploaded template sources), the name `[Project]_[Client]_[Type]_[Date]_[Sent | Signed].pdf` (`driveFileName` /
`driveFolderPath`, tested), a row per upload in `drive_files` (`server/documents-v3-migration.sql` — self-contained, includes v2;
the server works without it), events `drive_synced` / `drive_failed`, the office told on the first and the fifth failure. Settings
tab "Google Drive": connect (`POST docs-drive-connect` → Google's consent page; needs "Google Drive API" enabled in the calendar's
Google Cloud project), disconnect, the switch, the counts (`GET docs-drive-status`), the root folder link; the table has a Drive
column (a cloud: green = in Drive with its link, grey = pending, red = error), the drawer the files and "סנכרון עכשיו". Not yet:
initials per page, an external provider's webhook (nothing pretends to be one), Drive → database (one-way by design).
**The document's look (2026-11-04, PDF · Word · the on-screen sheet, all the same):** clause text justified (`Page.text({ justify })`
spreads the visual line's words; never the last line of a paragraph), phones as 050-123-4567 (`fmtPhone`, also inside the clauses),
a "המתווך" block (name, licence, phone) after the client, the fee table with a top rule, a slim header on later pages (small logo ·
company · document number), a green "נחתם דיגיטלית · date" stamp in the header of a signed document, a faint diagonal "טיוטה" on a
draft, headings and clause titles kept with their first lines, the signature block kept with its heading (`need()` before each).
**Short signing links + the signing page on a phone (2026-11-04):** the link is `https://www.afikhanahal.co.il/s/<code>` — 10
lowercase English letters / digits without look-alikes (`newSignCode()` in `lib/documents-hash.js`, `SIGN_ALPHABET`, ~50 bits;
signing also needs the one-time code), read case-insensitively; the older `/sign/<token>` links still open (`signTokenFromPath()`
in `lib/documents.js`, tested; the route in `src/main.jsx` takes both). The page (`src/SignPage.jsx`) is mobile-first: an intro
card on phones ("שלום <name>, המסמך מחכה לחתימה שלכם", the 3 steps, "מעבר ישיר לחתימה"), the document, then the panel as
numbered steps (code → details → signature) with ✓ as each is done; inputs 16 px (iOS doesn't zoom), buttons ≥ 44 px, the code box
gets the focus with `autocomplete="one-time-code"`, "send again" after a minute, a white signature pad with a baseline and ✕, the
bottom "לחתימה" bar hides once the panel is on screen (IntersectionObserver), safe-area insets. **PDF and Word downloads** in the
header at every stage and on the done screen: `sign-file?kind=original | signed | docx` (`signedFileByToken` renders the Word file,
with the client's signature once signed). The Word file: the logo on the right, the "המתווך" block, a footer with the document and
"עמוד X מתוך Y", headings kept with the next paragraph, the signature row never split. QA: the scratchpad's `qa-sign-mobile.cjs`
(iPhone 13 + a 360 px Android).
**"מסמך מהיר מנכס" — a document from an existing property (2026-11-04, `QuickDoc` in `src/DocumentsTab.jsx`):** the tab's header
button, the property gallery's ⋯ "✍️ מסמך לחתימה על הנכס" (`afik:new-doc { propertyId }` → the admin's `docsPropId`) or
`/admin-panel/documents?property=<id>`. Step 1: the properties as cards (cover, title, place, deal · rooms · size, price; search by
name / town / street / type / gush; "באוויר" or every property; a "שמור" tag on one that has a preset). Step 2: everything fixed is
filled from the record — `propertyToDoc()` (`lib/documents.js`, tested): address (street + number, else the title), town,
description (type, rooms, m², floor, dunams), deal type, price, the property's `/p/<id>` link, gush / helka in the notes; a rental
starts on one month of rent — and only what changes is asked: the client (a lead from the CRM or typed), the fee (percent chips 1 –
3 % or any, months, fixed; the price editable; the fee / VAT / total line), the template's own fields; "פרטי הנכס, פרויקט, תנאים
ותוקף" folds the rest. "לזכור לנכס הזה" (on) saves the template, the fee, the terms, the validity, the project and the client's role
as the property's preset (`settings.presets[propertyId]`, `cleanPreset()` / `mergePresets()` — ≤ 300, the newest kept; `POST
docs-settings { presets: { id: preset | null } }`), so the next document on that property asks for the client only. Live preview,
"שליחה לחתימה" = create + send in one click (the channel follows the client's phone / email until picked by hand — also in the
wizard), "טיוטה", "לאשף המלא" (the wizard opens with everything filled, `init.prefill`), and after sending "מסמך נוסף לאותו נכס".
Phones: one column, the footer stacked. QA: the scratchpad's `qa-quickdoc.cjs`.
**Clause 6 and the signing step (2026-11-04):** the fee clause reads one amount per line — "דמי תיווך של {feeBasis}, בסך {commission}
לפני מע"מ." / "לסכום זה יתווסף מע"מ כדין בשיעור {vatRate}, בסך {vat}." / "סך הכל לתשלום: {total} כולל מע"מ." / "מחיר העסקה לצורך
החישוב: {price} לפני מע"מ." (the percentage once; no amount squeezed in brackets; the Word file breaks the lines too — `lines()` in
`lib/doc-docx.js`). The signing page's step 3 is a tinted "חתמו על המסמך" card: a white pad in a dashed brand frame with a soft
pulse (none with reduced motion), "✍ חתמו כאן · ציירו את החתימה באצבע (או בעכבר) בתוך המסגרת", the line with ✕, "חתימת <name>" and
the date under it, green + "✓ החתימה נקלטה" once drawn, "ניקוי וחתימה מחדש"; the document's own client box is a dashed "✍️ חתמו
כאן" button that scrolls to the pad (`onSignHere` on `DocSheet`), and a "לפני החתימה: קוד אימות · חתימה · אישור" checklist sits over
the button until all three are done.
**Signing without a code, a formal page (2026-11-04):** the personal link is the verification — the signing page has no
one-time code step any more: "פרטי החותם" (name, ID) → "חתימה" (a calm dashed frame, "חתמו כאן", no icon / emoji / ✕ / pulse) →
consent → "אני מאשר/ת וחותם/ת". `submitSignature` checks a code only when one is sent (older pages); otherwise the signature is
`{ method: 'link', via: <the channel the link last went out on — linkChannel() from the send log>, to: masked }`, and the time,
IP, browser and the hash chain are recorded as before. `verifyLabel(sig, long)` (`lib/documents.js`, tested) writes it everywhere
— the PDF box ("אומת באמצעות קישור אישי לוואטסאפ"), the certificate and the Word file ("קישור אישי שנשלח לוואטסאפ 054-***-*491"),
the admin drawer; an older signature still reads "קוד חד-פעמי…". The phone's top card is a plain document header (מסמך לחתימה ·
number, the title, for whom · address · valid until) with no button; the document's client box is a signature line with a quiet
"לחתימה" link; the bottom bar reads "המשך לחתימה". `sign-otp` stays for old links only.
**The broker's signature (2026-11-04):** settings → כללי → "חתימת המתווך" (`AgentSignatureField` in `src/DocumentsTab.jsx`): an
uploaded photo / scan is cleaned in the browser (`cleanSignatureImage()`: the paper goes, the ink keeps its darkness as alpha,
cropped, ≤ 600 px PNG) → `POST docs-agent-signature { name, png }` (admin; `GET` reads it, `{ remove: true }` clears) →
`app_settings.doc_agent_signature` `{ name, png: base64, updatedAt }` (private, never in the repo; only a whole PNG — header + IEND —
is used). When the LAST signer signs, `submitSignature` checks `agentSigns(doc, sig)` (`lib/documents.js`, tested: the document's
broker is that person by name, or names none), copies the image next to the document (`<id>/<number>-agent.png`), writes
`data.agentSignature { name, at, path }` and the `agent_signed` event, and the signed PDF draws it in the "המתווך" box (name ·
licence, "נחתם <time>", the company) plus a "חתימת המתווך" block on the certificate page; the signed Word file has it too
(`agentPng`), and the signing page's done state shows it (`publicView` → `agentSigned`, `sign-file?kind=agent`). A document
signed before the image was set stays without it. The PDF's signature boxes keep each image's proportions and three short lines.
**Signing page as a document, the null-row crash (2026-11-03):** phones get a letterhead header (logo, "אפיק הנחל", "יזום, שיווק ותיווך
נדל"ן" — the Word / PDF buttons left it, they sit as quiet links in the intro under the title: "הורדת עותק: PDF · Word"); desktop
download buttons are quiet text buttons. The sheet's label column wraps (no `nowrap`) with a 16 px gap before the value, so
"מחיר העסקה (לפני מע"מ)" never touches the amount on a phone. **`patchRow(id, patch)`** (`lib/documents-server.js`) is the one
way to update a document and read it back (v1 columns while v2 is missing, downgrade + retry on a missing column, throws instead
of a null row): the public signing path reads with `select('*')`, so it never learnt the v2 columns were missing, the final
`update().select(SAFE)` failed on the live table and the page said "Cannot read properties of null (reading 'data')". The v2 / v3
migration (`server/documents-v3-migration.sql`) is still the proper fix and is not applied yet.
**No blanks in the clauses, the ID / address at signing, a calmer page, a DocuSign-like pad (2026-11-04):** `fillText` keeps a
`[[ … ]]` part only when every placeholder in it is known (`optionalParts()` brackets ", ת.ז. {clientId}" / ", מרחוב
{clientAddress}" in a clause the office wrote without them), so clause 1 reads "אני/אנו הח"מ, רונן כהן, טלפון 050-…" instead of
"ת.ז. ________" — the regulations (תקנות המתווכים במקרקעין (פרטי הזמנה בכתב), תשנ"ז-1997) do require the client's name, address
and ID number, so **the signing page asks for whatever the document lacks** (ID with the checksum, "כתובת מגורים"; both required
for the client signer, optional for a spouse / partner) and `submitSignature` writes them into `data.client`, so the signed
copy's clause 1 and "פרטי הלקוח" carry them (`signature.address` too). PDF: margins 52 / 56, rows 1.48 lh + 6, paragraphs 1.56
lh, clause gap 8, a justified line only when the extra space per gap is ≤ half the font size (a stretched short line read as
holes), signature boxes 96 pt kept with their heading; the Word clauses get `line: 330`, the on-screen sheet 6 px rows and
1.66 line-height. The standard order is 2 pages, 3 signed. **The pad** (`usePen` + `SignaturePad` in `src/SignPage.jsx`): a
3:2 frame (4:3 on phones, ≤ 340 px), a pen whose width follows the hand's speed (1.5–3.4 px, quadratic curves through
midpoints, coalesced pointer events), "ניקוי" inside the frame; on a touch screen (`hover: none`) a tap opens **the pad on the
whole screen** (`.sg-full`: "ביטול" / "אישור החתימה", turn the phone sideways) and the signature then sits in the frame as an
image (`.sg-pad-img`); on a desktop the frame is the pad; a typed signature stays. QA: the scratchpad's `drawSignature()` in
`qa-docs.cjs` / `qa-docs-v3.cjs` / `qa-sign-mobile.cjs` draws through either pad.
**The documents' emails read right-to-left (2026-11-04, `shell` / `rows` / `btn` / `ltr` in `lib/documents.js`):** every cell and
paragraph carries `dir="rtl"` + `text-align:right` of its own (Gmail and Outlook drop `<body>` styles and reset the direction per
block — labels came out on the left, "המסמך החתום מצורף להודעה." began with its full stop), the title is a centred letterhead
(company, title, a short brand rule — centred on every width), the rows are a full-width table with the label on the right and
a hairline under each row, LTR values (phones through `fmtPhone`, emails, document numbers, money) sit in an `ltr()` span so
their order holds, the button is a centred table button, the footer is two lines (the sender, then ח.פ. · phone · email), and
`color-scheme: light` is declared (Gmail's dark mode inverted the card). The fee reads "₪70,800 כולל מע"מ (2% ממחיר העסקה)".
Render check: the scratchpad's `render-mail.mjs` (the office's signed mail, the client's copy, the signing link, at 390 / 720 px).
**Deleting a document for good (2026-11-04):** the drawer's "מחיקה לצמיתות" (every status, a signed one too — the office asked
for it) asks for the document number to be typed, then `POST docs-delete {id}` → `deleteDoc()`: the files in the bucket (the
sent PDF, the signed PDF, every signature image, the broker's), `document_events`, `drive_files`, the row, and the entry in the
lead's `crm_data.documents` with a 🗑 note; Drive copies stay in Drive. "ביטול" stays for unsigned ones (kills the link, keeps the
row). On a phone the tab's tiles are 2 × 2 and the areas row scrolls.
**Signatures big and sound (2026-11-04):** the pad hands up **the ink only** (`usePen.data()` crops the canvas to the strokes'
bounding box + a margin, never narrower than 2:1 or 320 px — a signature in a corner of a big canvas used to scale down to a
scribble); the PDF's signature boxes are 118 pt with ~58 pt of image height (text 7.8 pt, three short lines; paragraphs 1.5 lh,
rows 1.44 lh + 5, clause gap 7, fee rows 18 pt keep the order on two pages); the Word file sizes each image by its own
proportions up to 230 × 92 pt (`sigSize` from `pngInfo`); the on-screen box is 118 px with the image up to 68 px.
**`lib/png-check.js`** (tested): `pngInfo(buf)` walks the chunks (signature, IHDR first, every CRC-32, IEND last) → `{ ok, width,
height, why }`; the broker signature is saved only when sound and ≥ 120 × 40 (a garbled copy — the one a hand-typed SQL insert
left in `app_settings` on 2026-11-03 — is ignored on read and refused on save), and a drawn signature goes through it too.
**A cut-out PNG is a valid broker signature (2026-11-04):** `cleanSignatureImage()` used to look for light paper and answered
"לא נמצאה חתימה בתמונה" to a PNG with a transparent background (the very file the office got back from us), so nothing was ever
saved; now an image that is ≥ 30 % transparent takes its own alpha as the ink. A file the browser can't decode (an iPhone HEIC)
says so and asks for a JPG. QA: the scratchpad's `sp/qa-sig.cjs` (a cut-out PNG and a 1.4 MB scan both reach the API whole).
**Wordings before the signature, the lead finder and the monthly funnel (2026-11-04):** `SIGN_MESSAGES` (`lib/documents.js`,
tested) = 11 half-friendly, half-formal wordings the office picks from a dropdown when sending the link — after a call (the
default), after a meeting / viewing, before a viewing, buyers who liked the property, sellers, rentals, investors, formal and
short, warm and short, "as you asked", and a resend; every one greets the first name only (`firstName`), speaks for the office
in the plural, names the property and the document's title, never the document's number or an emoji; `signMessageLines()` adds
the frame (greeting · body · "הקישור האישי" · `{link}` · validity · the sign-off), `clientWaText` / `clientEmail` render it
(the email = the same paragraphs + the button), `signMessagePreview()` is the editable text (`{link}` stays a token),
`suggestSignMessage(doc, { lead, resend })` picks the fitting one (a seller → "בעלי נכס", a rental → "שכירות", a lead at
"נקבעה פגישה" → after a meeting, "רוצה להתקדם" → buyers who liked it, a resend → "שליחה חוזרת"). The client's signed-copy
texts lost the number too. UI: `SignMessageField` in `src/DocumentsTab.jsx` — the dropdown (the suggestion marked "מומלץ",
the last choice kept in `localStorage.afik_docs_msg_v1`), the hint, the rendered text to edit, "שחזור הנוסח" — in the wizard's
send step, the quick document and the drawer's "שליחה חוזרת" (compact: a link opens the text); `docs-send` takes `messageId`
and `text` (the edited text, `{link}` replaced, appended if removed) next to the old `personal`; the send log keeps `message` +
`title`, the drawer shows it, and the lead's note reads "📄 … נשלח לחתימה בוואטסאפ · נוסח: אחרי שיחת טלפון" (`docNoteText(type,
doc, { message, via })`; a repeat send → "נשלח שוב"). **One lead finder** (`LeadFinder`: name / phone search, the project, the
stage and the phone on every row, ↑ ↓ Enter Esc, `.dw-lead-list`) in the wizard, the quick document, the list's bar ("לפי ליד…"
→ the list scoped to that lead's documents by `lead_id` or phone, a chip with "מסמך חדש לליד" / "כרטיס הליד") and the overview's
"המסמכים של ליד" card. **"נשלחו ונחתמו"** (`FunnelCard`, `docFunnel(list, { months, now })` in `lib/documents.js`, tested): a
month's cohort = the documents first sent in it (Israel time, `docMonthKey`), `signed` = how many of them are signed, `rate`,
`waiting`, `lost` (expired / cancelled / failed), `medianHours` from the send to the signature, `signedIn` = signatures that
landed in the month; periods 3 / 6 / 12 months / since the start (`sessionStorage.afik_docs_fun`) with the previous equal period
for the deltas; a KPI strip (sent · signed · rate · median time · waiting now), thin bars per month (sent = a brand tint,
signed = the brand, direct labels, a legend), and the table — a month row opens the list scoped to that month of sending
(`monthF`). The change bus (`afik_sync_documents`) refreshes the tab on every status change, so a signature shows up by itself.
**The wordings are a library the office edits (2026-11-04):** `SIGN_MESSAGES` entries are `{ id, group: buy | rent | sell |
general, title, hint, body }` — `body` is the message's own one or two lines with `{first}` · `{prop}` ("הנכס ב<כתובת>") ·
`{address}` · `{title}` · `{expires}` (`WORDING_VARS`; `renderWording()` fills them, the frame stays `signMessageLines`'); 20
built-ins now: general (after a call / meeting, as you asked, formal, warm, resend, a new link after the old one expired), buyers
(before a viewing — the regulation's "signed before a property is shown, fees only on a property we showed" —, the short one,
liked the property, before an offer, investors before a tour, investors' representation, a developer's project), renters and
landlords (before a viewing, before the lease, the general rental, landlords) and sellers (the regular, exclusivity).
`suggestSignMessage` → a seller / landlord / renter's own, a lead at "נקבעה פגישה" → after a meeting, "רוצה להתקדם" → before an
offer, a new or contacted buyer → before a viewing. **The office's edits** live in `settings.signMessages` (`app_settings.doc_settings`,
`{ [id]: { title, hint, body, group } | null }` — an entry on a built-in id overrides it, a `w_…` id is the office's own, `null`
restores / removes; `cleanSignMessages()`, tested; `POST docs-settings { signMessages }`), `signMessageList(settings)` is the
library as the office sees it (`edited` / `custom` flags) and every renderer takes `settings` (`clientWaText` / `clientEmail` /
`signMessagePreview` / `signMessage(id, settings)`; `sendDoc` passes its settings into `deliverLink`). UI: the templates area's
**"נוסחי ההודעה לשליחה לחתימה"** (`WordingsLibrary`): a card per wording grouped by audience, rendered for a sample client
(רונן כהן, זרובבל 15), "נערך" / "משלכם" badges, "+ נוסח חדש"; a card opens `WordingEditor` (a modal: name, group chips, the
"when" line, the body with placeholder chips that insert at the cursor, a WhatsApp preview of the whole message, tips, a
singular-wording warning; save, "שחזור לנוסח המקורי" for an edited built-in, "מחיקה" for an own one). The send-step dropdown
is grouped (`<optgroup>` per audience) and reads the same library. **Deleting from the list:** a trash icon on every table row and
phone card (`deleteDoc` in the tab, shared with the drawer): an unsigned document asks for a confirm (the client's link dies), a
signed one asks for its number to be typed; `docs-delete` as before.
**Every document modal can be left, and "מילוי מהיר" (2026-11-04):** `ModalBar` (✕ · the screen's title · a sub-line · a right
slot) sits on top of the wizard (the step's name, "שלב n מתוך N", "שמירת טיוטה" on the right, a progress line on phones), the
quick document (both screens) and nothing else needs the footer's "✕ סגירה" (hidden on phones). On a phone (≤ 760 px) the
wizard is one column with no sideways overflow (`.dw{grid-template-columns:minmax(0,1fr)}`, `.dw-grid` one column, the step
strip hidden for the bar + progress), the footer is one row (חזרה · the eye = preview · הבא / שליחה full width), and **the
preview has a bar of its own** (`PreviewBar`: "חזרה לטופס" + ✕ — `.dw.show-prev` used to hide the form with its footer, leaving no
way back). The desktop step strip hides the labels of the other steps when the column is narrow (a container query). **"מילוי
מהיר: רק מה שמשתנה"** = `QuickDoc` in `manual` mode (the header's "מסמך מהיר" opens on two ways in: a property from the system, or
this; the wizard's template step has the same card → `onQuick(templateId)`): one screen — the deal (address, town, deal type,
price, a description line), the template chips, the client (the lead finder, name, phone, email, ID, role), the fee (mode,
percent chips, the sum) **with the link's validity** (7 / 14 / 30 days or typed — it moved out of the folded section in both
modes), the template's own fields, the wording and the send; "לאשף המלא" keeps everything typed. The quick document's header
button reads "מסמך מהיר". QA: the scratchpad's `qa-docs-phone.cjs` (iPhone 13: the bar, the preview bar, no overflow, a manual
document sent).
**The property picker, the ID / address before sending, a real preview (2026-11-04):** the wizard's property field is
`PropertyFinder` (search by name / town / street, ↑ ↓ Enter, closes on a pick, on Esc, on a click outside or on blur — the old
list stayed open over the form); `useFocusTrap` (`src/automationsUI.jsx`) leaves Esc to an open combobox (`aria-expanded="true"`
on the focused element), so Esc closes the list and never the whole modal. A template frozen on a document rendered `[[ … ]]`
raw: `fillBlockText()` (`lib/doc-templates.js`, tested) now keeps an optional part only when all its placeholders are known and
brackets ", ת.ז. {…}" / ", מרחוב {…}" like `fillText` (no sent PDF was affected — none had a frozen template). **The client's
ID and address are never required to send** (2026-11-04 — the office asked): `ClientLegalBox` ("ת.ז. וכתובת של הלקוח (לא חובה
עכשיו)", "הלקוח ימלא בזמן החתימה", no checkbox) takes them when the office has them; otherwise the client — the buyer / renter /
seller, the document's first signer — gives them with the signature (the signing page asks for whatever is missing, and
`submitSignature` refuses the client signer without them). `clientLegalIssues(client)` (`lib/documents.js`, tested) defaults to
`fillAtSign: true`: only a typed ID that fails the checksum stops a send (`fillAtSign: false` is the old strict check).
**The preview** is
`SheetPreview`: a toolbar (live, the count of blanks still in the document — a click scrolls to the first —, or "✓ אין שדות
ריקים"; zoom − / fit / + 50–130 %; the PDF once there is one), the scaled sheet with its real height (a ResizeObserver — no
empty strip under it) on a light backdrop, and every `______` blank marked in amber (`DocSheet highlight`, the admin's preview
only — never the client's page); the wizard and the quick document fill the modal's height; the footer's eye button shows only
under 1021 px, where the preview is a screen of its own.
**Viewing and downloading the files in the admin (2026-11-04):** `docs-file` needs the admin login, and every admin link to it
was a plain `<a href>` — the browser opened it without the Authorization header and showed `{"error":"Unauthorized"}`. Every
admin screen now goes through `src/DocFileViewer.jsx`: `fetchDocFile(id, kind)` (fetch with the header → a blob URL, cached for
the session), `downloadDocFile()` (the server's file name) and `openDocFile()` (a new tab opened inside the click, then pointed at
the bytes). **`DocFileViewer`** is the preview after signing: the browser's PDF viewer in a large window, "החתום / כפי שנשלח",
PDF · Word · a new tab; a browser without a built-in PDF viewer (`navigator.pdfViewerEnabled === false` — Android Chrome) gets
open / download buttons. It opens from the list (a file icon on every row and phone card), the drawer ("צפייה במסמך החתום" + PDF
as sent / signed PDF / Word downloads) and the lead card's documents tab. Never link `docs-file` with a plain href again. **One
Word file for both sides:** `docxOf()` (`lib/documents-server.js`) serves the office's and the client's `docx`; `renderDocx`
takes `signatures` (every signer's image in its own box, the client box with the client's — it used to take the last signer's —
and a certificate block per signer). The probe's `docs` action downloads the newest signed / sent documents' files live
(whole PDF / whole zip, sizes only) and checks that a request without the login gets 401. QA: the scratchpad's `qa-docfiles.cjs`.
**Rows sit on their own line (2026-11-05):** every label / value row of the PDF (`rows()` in `lib/doc-pdf.js`) is a band between
two hairlines with its text centred in it (it used to hang 2 pt under the line above and float 10 pt over its own); the fee table's
rule / hairlines / shading are centred on its text too. The Word file's table cells have equal 100-twip top / bottom margins,
`VerticalAlign.CENTER` and single spacing; a clause's own line breaks are separate justified paragraphs (`paras()` in
`lib/doc-docx.js` — a justified line ending in a manual break was stretched across the page: clause 6's amounts). The role row
reads "תפקיד בעסקה" (was "בעסקה כ") in the PDF, Word and the on-screen sheet. Check: the scratchpad's `docr/render.mjs` (PDF +
Word → PNG through LibreOffice).
**Several brokers / agents, a signature each (2026-11-04):** settings → כללי → "מתווכים וסוכנים" (`AgentsEditor` in
`src/DocumentsTab.jsx`): a card per agent (name, role, licence, phone, email), one default ("קביעה כברירת מחדל"), "+ מתווך / סוכן
נוסף" (≤ 20), delete, and **each card's own signature** (`AgentSignatureField { agentId }` — uploading a new agent's signature saves
the list first). Stored as `settings.agents` in `app_settings.doc_settings` (`cleanAgents()` / `agentsFromSettings()` /
`defaultAgent()` in `lib/documents.js`, tested — the old single `agent` reads as the one default, id `a_main`; `agent` is still
written = the default, for older readers) and the images as `app_settings.doc_agent_signatures` `{ [agentId]: { name, png,
updatedAt } }` (`getAgentSignatures()` in `lib/documents-server.js`; the old single `doc_agent_signature` belongs to the agent with
its name, else the default — `signatureOwner()` — and moves into the map on the next save; a removed agent's signature is pruned;
a renamed agent keeps his). `docs-agent-signature` GET → `{ signatures, signature }`, POST `{ agentId, png }` / `{ agentId, remove }`.
**On a document:** the wizard's client step and the quick document show "המתווך במסמך" (`AgentPicker`, chips — only with ≥ 2
agents; the default is preselected) → `data.agent` keeps the agent's `id` (`docAgent()`); a property's preset remembers `agentId`.
When the last signer signs, the stamp is **that agent's** signature (`signatureForDoc()`: by id, else by name, the default only
for a document that names no agent — never another agent's). QA: the scratchpad's `qa-agents.cjs`.
**A broker as the client, a fee in shekels, a note on the deal, "טופס חדש" (2026-11-09):** `CLIENT_ROLES` has `broker` ("מתווך" —
a colleague's brokerage order); the fee's "סכום בשקלים" (`FEE_MODES.fixed`) is typed straight into "או סכום בשקלים" under the percent
chips (`FeeShekels` in `src/DocumentsTab.jsx` — typing there switches to the fixed mode, the line under it shows the ≈ share of the
price or "לא צריך מחיר עסקה") and **needs no deal price**: `cleanDocInput` asks for a price only for percent / months, clause 6's
price sentence is `[[ … ]]` (dropped without one) and `feeRows()` / the sheet leave the price row out (`feeShare()` = "1.75% ממחיר
העסקה"). **"הערה לתנאי העסקה"** (`DealNoteField`, the quick document and the wizard's fee step; `cleanNote()`: ≤ 12 lines, ≤ 800
chars, bidi marks out) is `data.note`, drawn after the terms as a framed box with a brand bar in the PDF, the Word file (a shaded
one-cell table) and the on-screen sheet / signing page (`.dsh-note`, `publicView.note`); a property's preset keeps it. The quick
document's bar has **"טופס חדש"** (confirm when something was typed → an empty form, the preview / result cleared; `resetN`
re-applies the property's preset). QA: the scratchpad's `qa-docs-fee.cjs` (iPhone: role, shekels, note in the preview, a send
without a price, the reset).
**A broker as the client turns clauses 5, 6 and 7 around (2026-11-09 — the office: "a broker doesn't pay us, he gets paid from the deal; the
change belongs in clause 6"):** `clauseSet(data, clauses)` (`lib/documents.js`, tested) swaps clause 6 — by its number, else by the
title "דמי התיווך", so the office's edited clauses turn too — for `BROKER_FEE_CLAUSE` ("התשלום למתווך מהעסקה": the client acts as a
broker and pays no fee; he is entitled to {feeBasis} / {commission} + VAT out of the deal, paid by the office against his tax
invoice) whenever `client.role === 'broker'`; every other clause stays. It runs inside `renderClauses()` (PDF, Word, the signing page)
and in the wizard / quick document's `brokerageTemplate(clauseSet(…))` memo keyed on the role, so the preview changes the moment
the role is picked, back and forth, and a reopened document whose role was changed renders the right clause at the next send. The
fee table follows (`feeRows(f, data)`: "התשלום ללקוח (מתווך) לפני מע"מ", "סה"כ לתשלום ללקוח", the heading "התשלום למתווך
מהעסקה"); the send step suggests the wording `broker`. **Clauses 5 and 7 turn too** (the office approved, same day): `BROKER_CLAUSE_5` ("הגורם היעיל":
he is entitled to the clause 6 payment only as an effective cause of a binding agreement) and `BROKER_CLAUSE_7` ("מועד התשלום": paid within
14 days of the office being paid, against his tax invoice) — `clauseSet()` swaps 5 / 6 / 7 by number, else by title (`BROKER_SWAP`).
**Editing a sent document and sending the corrected one (2026-11-09):** the drawer's **"עריכה ותיקון"** on a sent / opened /
expired / failed document nobody signed yet (`canRevise()` in `lib/documents.js`, tested — once any signer signed, cancel and make a
new one) asks first, then `POST docs-reopen {id}` → `reopenDoc()` (`lib/documents-server.js`): the same row and number back to a
**draft** — the token and OTP cleared at once (the old link dies; its hash goes to `data.retired`, so opening it reads "המסמך עודכן
ונשלחה אליכם גרסה מתוקנת…" — `retiredToken()`, 410), the signing state dropped (`reopenData()`: a fresh link and reminder clock at
the next send, `data.revision` + 1, `revisedAt`, Drive's `original` cleared so the corrected PDF goes up), the event `reopened`
(`{ revision, from, hash }` — the PDF the client saw stays in the chain) and a ✏️ note on the lead. The wizard opens on it ("תיקון
מסמך שנשלח · גרסה מתוקנת"); the send step suggests the wording **"גרסה מתוקנת של המסמך"** (`revised` in `SIGN_MESSAGES`,
`suggestSignMessage` when `data.revision > 0`), `sendDoc` renders the corrected PDF over the old path and the lead's note reads
"גרסה מתוקנת של … נשלחה לחתימה". The drawer shows "גרסה: מתוקנת". QA: the scratchpad's `qa-revise.cjs` **From the list too, phones first:** every table row has a ✏️ and every phone card a row of two buttons —
"עריכה ותיקון" (`editDoc()`: a draft opens the wizard, a sent unsigned one is confirmed → `docs-reopen` → the wizard) and "שליחה חוזרת"
(the drawer) — only where `editable()` (draft / failed / `canRevise`). QA: `qa-revise-phone.cjs` (iPhone 13).
**No deal price needed for any fee (2026-11-30 — the office: "let me send documents without a price, it shouldn't be mandatory"):**
`cleanDocInput` no longer asks for the price (it was required for percent / months of rent). `amountKnown(f)` (`lib/documents.js`,
tested: a sum in shekels always, a percent / months only with the price) decides whether amounts are printed: without them
`placeholderValues()` / `templateValues()` (`lib/doc-templates.js`) leave `commission` / `vat` / `total` empty, so clause 6 (and the
broker's clause 6) reads "דמי תיווך של 2% ממחיר העסקה לפני מע"מ. לסכום זה יתווסף מע"מ כדין בשיעור 18%." — the amounts are `[[ … ]]`
parts, and `optionalParts()` / `optionalBlockParts()` bracket ", בסך {commission}" / ", בסך {vat}" / a line with the total in a clause
written without brackets (a frozen one, the office's own); a line left empty is dropped. `feeRows()` without amounts = basis · "לפי מחיר
העסקה בפועל" · VAT %, the sheet (`DocPreview` now draws `feeRows`), PDF and Word follow; `feeSummary()`; the office's / client's signed
texts read "<basis> + מע"מ". UI: every price field says "(לא חובה)", the wizard / quick document's sum line says "בלי מחיר עסקה: במסמך
יופיע … + מע"מ, בלי סכומים", the list shows the percent instead of ₪0. Tests in `lib/documents.test.mjs` (both engines); QA: the
scratchpad's `qa-noprice.cjs` (1440 + 390).
**Undo a correction that wasn't sent (2026-11-30 — a client couldn't open her document: it was sent at 09:04, delivered, then
"עריכה ותיקון" was pressed at 09:06 and nothing was sent again, so her link stayed dead; WhatsApp was not the cause):** `reopenDoc()`
now keeps `data.reopened` = `reopenSnapshot(doc)` (the status, the link's hash and the data before the reopen); while the draft wasn't
sent again and the old link hasn't expired (`canRestore()`), **"ביטול העריכה"** → `POST docs-restore {id}` → `restoreDoc()` puts the
row back exactly as it was (`restoredData()`: the snapshot, the hash taken off `retired`) — the client's own link works again,
nothing is sent, event `restored`, a ↩️ note on the lead. `sendDoc` drops the snapshot (`withoutSnapshot`) once a new link goes out.
The tab shows the state everywhere: a red banner on top ("N מסמכים נפתחו לתיקון ולא נשלחו שוב", with "ביטול העריכה" / "שליחת הגרסה
המתוקנת" per document), "הקישור ללקוח כבוי" next to the row's status, a red line + button on the phone card, and the button in the
drawer. The old link no longer claims a corrected version was sent while it wasn't: `retiredToken()` returns `{ pending }` and the
page reads "המסמך נמצא בעדכון אצלנו ועוד לא נשלח מחדש…". The reopen confirm says the link stops at once and how to undo it.
Tested in `lib/documents.test.mjs`; QA: the scratchpad's `qa-restore.cjs` (1440 + 390).
**The office opening a client's link never counts as "opened" (2026-11-30 — the office: "if I open the document to check it,
don't mark it opened — that's a mistake"):** the signing page (`src/SignPage.jsx`) sends `sign-open` the admin's session (`Authorization`
from `localStorage.afik_admin_token`) and `office=1` when this browser is the office's (that session, or `localStorage.afik_office_device`,
set by `AdminPanel` on every load — it stays after the session ends); `api/meta.js` treats `isAdminReq(req)` or `office=1` as the office
and `openByToken(…, { office: true })` returns the page with `office: true` and records nothing (no status / `opened_at`, no "opened"
event, no note on the lead, no "נפתח" notice to the office). The page shows a quiet "תצוגת משרד · הפתיחה הזו לא נרשמת…" note
(`.sg-office`); signing itself still works (a client may sign on the office's tablet). QA: the scratchpad's `qa-office-open.cjs`.
**Follow-up reminders + the open time (2026-11-10):** the list's "נפתח" column shows when the document was first opened
(`shortWhenHe()` in `lib/documents.js`, tested: "היום 14:32" / "אתמול 09:05" / "08.11 · 14:32", the full time in the tooltip), the
phone card has "נפתח … · נשלח …" (or "עוד לא נפתח"), the drawer a "נפתח" row and each signer's open time. **Ready follow-up
wordings for whoever hasn't signed** — `REMIND_MESSAGES` (10, short and friendly, plural, first name only, no number / emoji, ≤ 5
lines) in `REMIND_GROUPS`: תזכורת ראשונה (תזכורת עדינה · נפתח ועוד לא נחתם · בודקים שהכל ברור · לפני הסיור · הכי קצר) · כעבור
כמה ימים (יודעים שהימים עמוסים · כדי שנוכל להתקדם · להציע שיחה קצרה) · לפני שהקישור פג (הקישור עומד לפוג · אחרונה, בלי לחץ).
Frame = "היי <first>," + the body + the link (`reminderLines` / `reminderWaText` / `reminderEmail` / `reminderPreview`; the greeting
names the signer whose turn it is). `reminderGroup()`: the link expires within 2 days → last, the 2nd reminder on → again;
`suggestReminder()` = the office's pick per group (`settings.reminders.wording`, kept by `cleanReminders`, the settings' "הנוסח של
כל תזכורת") else ours (an opened document → "נפתח ועוד לא נחתם"). The automatic reminders (`remindUnsigned`) use it; the drawer's
"שליחת תזכורת עכשיו" opens `ReminderComposer` (chips by group, "מומלץ", the text to edit, WhatsApp / email / both) → `docs-remind
{ id, now, messageId, text, via }`; the reminder log keeps the wording's name. The office edits / adds wordings in "תבניות" →
"תזכורות למי שעוד לא חתם" (`WordingsLibrary kind="remind"`, `settings.remindMessages`, `cleanRemindMessages`, own ids `wr_…`).
`renderWording` now drops the ה of "הנכס" after an attached ב / ל / כ ("בנכס ב…", never "בהנכס" — the sign wordings had it too).
QA: the scratchpad's `qa-remind.cjs` (`PHONE=1` = iPhone 13).
**No automatic follow-ups to whoever hasn't signed (2026-11-25 — the office: "remove them, we send by hand"):** the automatic
reminders are **off** — `DEFAULT_REMINDERS.enabled = false` and `cleanReminders()` is on only for an explicit `enabled: true`
(`app_settings.doc_settings.reminders.enabled` was set to `false` the same day), so `remindUnsigned()` in `auto-tick` / `auto-run`
answers `skipped: 'off'` and nothing goes to a client by itself. The office's own send stays: the drawer's "שליחת תזכורת עכשיו"
(`docs-remind { now }` = `force`), with the wordings library. The settings switch ("תזכורות והתראות") turns the automatic ones back
on; never default it to on again.
**Duplicating a document (2026-12-15 — the office: "let me duplicate an existing document; then I change the broker's or the seller's
name and other details, and the notes and the description stay part of it"):** "שכפול" on every document — a copy icon on each table
row, a button on each phone card (every status, signed ones too) and "שכפול המסמך" in the drawer → `copyDoc()` opens the wizard on
`duplicateInput(doc)` (`lib/documents.js`, tested) as a **new** document: the client (name split into first / last), the property
(description, notes, units table, price), the fee (mode, percent, months, shekels, land costs), the agent, the logo, the terms, the deal
note, the appendices, the template, the project, the other signers and the template's own fields. Never copied: the number, the status,
the link, the signatures, the signing state, the send log, Drive, revisions / reopen snapshots, the broker's stamp and the lead link (the
new client may be someone else — `docs-create` links the lead by phone / email). The wizard starts on the client step with "עותק של מסמך
AH-…" (a note that says what was copied and that the original doesn't change) and "עותק של AH-…" in its bar; "שמירת טיוטה" / the send
create the new document. QA: the scratchpad's `qadoc/qa-copy.cjs` (`PHONE=1`).
**Short wordings, more brokerage ones, no validity date in the messages (2026-12-15 — the office: "more brokerage templates, very
short personal ones after a call; the link's validity needn't be in the messages"):** `WORDING_GROUPS` starts with `short` ("קצר ואישי
אחרי שיחה", 10 wordings `call_*`) — for these `signMessageLines()` sends only the greeting, the one line and the link (no "הקישור האישי"
line, no "answer here", no team sign-off; ≤ 3 lines, ≤ 200 characters — tested). New brokerage wordings: `referral`, `returning`,
`cosigners`, `buyer_search`, `buyer_second`, `buyer_land`, `buyer_commercial`, `landlord_again`, `seller_valuation`,
`seller_open_house`, `seller_land` (43 in all). The link's last day left every message: the signing WhatsApp / email (its "בתוקף עד" row),
the next signer's and the reminders' email footer — `{expires}` stays a placeholder for a wording that wants it (the "last reminder"
ones), and the signing page still shows it. The email drops the sign-off by value (`SIGN_OFF`), not as the last line. QA: the
scratchpad's `qadoc/qa-words.cjs` (`PHONE=1`).
**Appendices (2026-12-15 — the office: "let me attach appendices to the documents I prepare; a file I upload counts as an appendix"):**
`AnnexesField` (`src/DocAnnexes.jsx`, `ANNEX_CSS`) in the quick document (after the deal note) and the wizard's preview step: "צירוף
נספח" (pick or drop; several at once) → `POST docs-annex-url { name, type, size }` → a signed upload URL into the **private** `documents`
bucket at `annex/<16 hex>/<name>` → the browser PUTs the file (no function carries the bytes). Rules in `lib/documents.js` (tested):
`annexProblem()` (PDF / JPG / PNG, ≤ 15 MB; a Word / Excel file is told to save as PDF, a HEIC to send a JPG), `cleanAnnexes()` (only
`ANNEX_PATH` paths, ≤ `ANNEX_MAX` 10, a title each — `annexTitleFrom()` the file name), `annexLetter()` / `annexLabel()` ("נספח א' –
תוכנית הדירה"), kept as `data.annexes` (`cleanDocInput`), in `publicView` (label / type / size — never the path) and in a property's
preset. Each row: the letter, an editable title, the file, view (`docs-annex?path=`, with the login), move up / down, remove. **In the
document:** a "נספחים" list before the signatures + "הנספחים המצורפים למסמך זה מהווים חלק בלתי נפרד ממנו" (PDF, Word, the sheet / the
signing page — there each one is a button that opens it: `sign-file?kind=annex<i>`), and **the files themselves are merged into every
PDF** after the signatures (`renderPdf(…, { annexes: [{ bytes }] })`, loaded by `annexBytesOf()` in `lib/documents-server.js`): a PDF's
own pages copied as they are, each stamped at the top "נספח א' – … · עמוד 1 מתוך 2 · AH-… · עמוד 3 מתוך 5" (a rotated scan keeps no
stamp), a photo on a page of its own under its title; page numbers count every page. So the PDF that is sent, its hash and the signed
copy carry the appendices. A missing / unreadable appendix stops the preview and the send in words (`annexCheck()`: also ≤ 30 MB
together). The consent reads "קראתי את המסמך ואת נספחיו". The Word file lists them (the files are in the PDF). Deleting a document leaves
the appendix files (a preset may use them). QA: the scratchpad's `qadoc/qa-annex.cjs` (`PHONE=1`) and `annex/render.mjs` (a sample PDF).
**A fee on the land costs (2026-12-14 — the office: "another option in the fee basis: the land costs"):** `FEE_MODES.land` ("אחוז
מעלויות הקרקע", `PCT_MODES` = percent + land) — the percent is taken of `fees.landCost`, never of the price (`computeFees`, tested).
`amountKnown()` needs the land costs; without them the clause and the table read "2% מעלויות הקרקע + מע"מ" with no amounts. Clause 6 and
the broker's clause 6 have a `[[עלויות הקרקע לצורך החישוב: {landCost} לפני מע"מ.]]` line (`{price}` is left empty in this mode, so "מחיר
העסקה לצורך החישוב" drops); `feeRows()` shows "עלויות הקרקע לפני מע"מ"; the template field is `LAND_COST` (`emptyStandardKeys` asks for
it only in this mode, and for `PRICE` only in the others). The wizard and the quick document show the same percent chips and a "עלויות
הקרקע לפני מע"מ (₪, לא חובה)" field in place of the deal price; a property's preset keeps `landCost`. An office-edited clause 6 without
the new line still gets the land costs in the fee table. QA: the scratchpad's `qadoc/qa-land.cjs` (`PHONE=1`).
**Long descriptions, notes and a table of units (2026-12-14 — the office: "more lines and more room in the description and the notes:
a breakdown of the units with their prices, notes about the timetable; a more professional editor"):** the description and the notes
were squeezed into one line and cut at 400 characters (`str()`), so a breakdown came out as one run-on paragraph. Now `cleanLong()`
(`lib/documents.js`, tested) keeps every line — `LONG_LIMITS`: description 4000 characters / 80 lines, notes, terms and the deal note
3000 / 60 (the deal note was 800 / 12). `textLines()` reads a line starting with "-" / "•" as a bullet and "1." / "1)" as a numbered
item; `isLongValue()` (a line break or > 140 characters) draws the value under its label across the whole width — the PDF (`longRow`
in `lib/doc-pdf.js`, page breaks between lines), the Word file (`longPars` in `lib/doc-docx.js`) and the sheet / signing page
(`LongText`, `tr.dsh-long` in `src/DocPreview.jsx`). Clause 2 ("הנכס נשוא ההזמנה: …") takes only the description's first line +
"(כמפורט בפרטי הנכס)" (`clauseDesc()`, also `PROPERTY_DESC` in `lib/doc-templates.js`), never the whole list. **"פירוט נכסים
ומחירים"** = `property.units` (≤ 60 rows of `UNIT_COLS`: unit · type · rooms · floor · direction · area · price, `cleanUnits()`) and
`property.unitsTitle` (default `UNITS_TITLE`), drawn after the property details as a real table (`unitsTable()`: only the columns that
have a value, the price as ₪, bold, on the left; the PDF repeats the header on a new page, the Word header row repeats; on a phone the
table fits the width). **The editor** (`src/DocLongText.jsx`, `LONG_CSS`): `LongTextField` — grows with its text up to ~18 lines, a
toolbar (• רשימה · 1. מספור on the selected lines — `toggleList()` · "חלון גדול" = a full-window editor, Esc closes only it), Enter
continues a list and Enter on an empty item ends it, a counter against the limit; icon-only buttons in a narrow column (a container
query). `UnitsEditor` — "+ הוספת טבלה", rows edited in place (add · duplicate · move · delete), a table pasted from Excel / Google
Sheets into any cell or into "הדבקה מאקסל" (`parseUnitsPaste()`: tabs, "|" or commas; a header row is matched by name in any order),
the count and the price range, the table's title. Used in the wizard's property step, the quick document (typed and from a property)
and for "תנאים נוספים" / "הערה לתנאי העסקה". QA: the scratchpad's `qadoc/qa.cjs` (`PHONE=1`: list keys, growth, numbering, the big
window, paste / duplicate / move, the preview's table and lists, no sideways overflow) and `docl/render.mjs` (PDF + Word → PNG).
**Flow:** `docs-create` cleans the input (`cleanDocInput`), links the CRM lead (the given id, else the newest lead with that phone /
email — never a new lead), numbers the document and writes `created` on the lead. `docs-send {id, via}` makes the private token
(kept only as a hash), freezes the clauses on the row, renders the PDF the client signs (stored, its SHA-256 on the row), and
sends the link by WhatsApp and/or email (PDF attached); the row logs every send. `sign-open?t=` marks `opened`; `sign-otp` sends a
6-digit code (10 min, 5 tries) to the client's WhatsApp or email; `sign-submit` verifies it, stores the signature PNG, writes the
`signed` event, renders the signed PDF with the certificate page (signer, time, IP, user agent, hashes, the whole event chain),
then `afterSigned()` — once (`notified_at`) — emails the client the signed copy, texts them, texts the office line + the settings'
numbers and emails the office (PDF attached), and updates the lead (`crm_data.documents`, a ✅ note). A sent document can't be
edited; cancel kills the link; a signed one is never cancelled. Expired links are swept on every list read. `docs-preview` renders
a draft's PDF without storing anything. **Provider:** the built-in electronic signature (OTP + drawn signature + hash chain); an
external provider (DocuSign / Adobe Sign) would plug in at `sendDoc` / `submitSignature` — nothing pretends to be one. The clause
wording is the office's responsibility (paste the master file's text in "תבניות"; `app_settings.doc_templates`); settings are
`app_settings.doc_settings`. Probe action `docs`. QA: the scratchpad's `qa-docs.cjs` pattern (mocked APIs).

## Booking page (`/book`) — our own Calendly

`https://www.afikhanahal.co.il/book` (also `/booking`, `/meet`; `?lang=en`, `?type=<id>`, `?ref=` / `utm_campaign` is kept
on the lead; noindex) lets clients book calls and meetings in the office Google Calendar (`afik.hanahal@gmail.com`), in the
site's colors (dark `#09090F` / purple `#8490D8`, light `#F5F1E9` / `#3F4EB0`, follows the device theme), Hebrew / English.
Steps: meeting type (skipped when there is one) → month calendar + free times (Israel time) → how to talk (Google Meet / Zoom
/ phone) + name, phone, email (required for video), notes → confirmation (Meet link, add to calendar, WhatsApp to change).

| Piece | Where |
|---|---|
| Rules (pure, tested): default settings (first type "שיחת היכרות", 30 min, Meet / Zoom / phone), office hours Sun–Thu 9–19, Fri 9–14 (= the site's hours in `content/site.mjs`), free slots in Israel time (DST-safe) minus busy time + buffer, min notice, horizon, daily cap, validation, the calendar event | `lib/booking.js` (+ `lib/booking.test.mjs`) |
| Google Calendar through the office's own Google account (OAuth: signed state, refresh token in `app_settings.google_calendar`, freeBusy, events with `conferenceDataVersion=1` + `sendUpdates=all`) | `lib/google-calendar.js` |
| Server flow: settings (`app_settings.booking_config`), slots, a booking, admin list, cancel | `lib/booking-server.js` |
| API `/api/meta/booking-*`: public `config` · `slots` (edge 20 s; `m=` → no-store) · `create` · `manage` · `reschedule` · `cancel-self` · `oauth-callback`; admin `admin` · `settings` · `connect` · `disconnect` · `cancel` · `resend` | `api/meta.js` → `handleBooking` |
| Public page (own chunk) | `src/BookingPage.jsx` (route in `src/main.jsx`) |
| Admin tab "תיאום פגישות" (`/admin-panel/bookings`, Apple-like grouped lists: day switches, time pills, steppers, a save bar): link, KPIs, the calls grouped by day (time column, a status bar, calendar / WhatsApp / email icons with tips, cancelled and past calls folded away), "מסונכרן עם היומן" + ↻ (re-read every minute while visible — the server re-checks every event first), per call: copy the client link, **move** (an inline panel with the free days / times, the call's own time freed, "tell the client" on by default → `booking-move` = `moveByOffice()`; the office isn't alerted about its own move) and **delete** ("delete and tell the client" / "delete quietly" → `booking-cancel {id, notify}`; quiet = Google's `sendUpdates=none`, no WhatsApp / email; a note on the lead either way), resend when WhatsApp failed, **invitees** (the client + extra emails → `booking-guests` = `setGuests()`: the event's attendees are replaced, Google invites the new ones / cancels removed ones, the event is read back and any address Google didn't keep is reported; `guestList()` / `eventAttendees()` in `lib/booking.js`, tested; a note on the lead), "open in Google Calendar" (`htmlLink`); a move is **verified** — the event is read back and the booking says "in the calendar" only when Google shows the new time (`calendar: 'error'` + `calendarError` otherwise, a red calendar icon) — and every action ends with a plain notice of what happened in the calendar; hours, call type, rules, calendar connection, Zoom link | `src/BookingAdminTab.jsx` |

A booking: re-checks the slot against a fresh calendar read (never double-books; every booking is also in
`app_settings.booking_log`, so it works before the calendar is connected — then the office adds it by hand), creates the
event (Meet link + invitation to the client's email), creates / updates the lead in `contacts` (source `booking` =
"קביעת שיחה באתר", stage **new** — an existing lead keeps its stage unless it was lost / irrelevant / nurture —,
`crm_data.booking` / `bookings`, `formAnswers` with the booking's answers, the needs the client wrote parsed by
`notesToNeeds()` (deal / property type / town from `src/data/israelCities.json` / budget / rooms; tested), a 📅 note,
`followUp` = the meeting; the automatic welcome is skipped — the confirmation is the first message), sends the client a
WhatsApp + a formal email confirmation and then alerts the office (WhatsApp `notifyTeam` + email, both saying whether the
client's confirmations went out). Messages and emails are `lib/booking-messages.js` (tested: table-based HTML, no emoji,
time ranges kept LTR in Hebrew). **The client's own page** `/book?m=<id>.<token>` (the private link in every confirmation;
`entry.token`, compared in constant time): every detail of the call, "שינוי מועד" (the calendar with the call's own time
freed — `subtractInterval()`; `booking-reschedule` patches the Google event, updates the lead and tells both sides, max
`MAX_RESCHEDULES`), "ביטול השיחה" (`booking-cancel-self`; `?do=cancel` opens the question), add to Google Calendar, copy /
WhatsApp-to-self the link. After a booking the address becomes this page. **Green API refused** (quota 466): the result
is stored per booking (`entry.wa`), the admin shows it and offers "שליחת האישור שוב" (`booking-resend`), and `auto-tick` /
`auto-run` retry it (`retryConfirmations()`, 3 tries, stops at the first quota refusal). Limits: 2 upcoming bookings per phone, 6 attempts per IP in 10 minutes, a honeypot field.
**The office's own calendar changes win:** `syncCalendar()` / `syncEntry()` (`lib/booking-server.js`, rule `calendarChange()` in
`lib/booking.js`, tested) re-reads every upcoming booking's event (`GCal.getEvent`) when the admin list loads, when the client opens
the private page and before every confirmation retry (auto-tick / auto-run, throttled to 3 minutes): an event deleted or cancelled
in Google Calendar cancels the booking **quietly** (`cancelledBy: 'calendar'`, no WhatsApp, no email, no more retries, `resend`
refuses it; a note on the lead), an event dragged to another time moves it. Google's own reminder email (60 min before) stops by
itself once the event is deleted. **The client declining / removing the invitation in their own calendar** (their attendee row
`responseStatus: 'declined'`, matched by the booking's email — Google keeps the event in the office calendar and would still send
the reminder) cancels the booking too (`cancelledBy: 'guest'`, `calendarChange()` → `{ cancel: true, by: 'guest' }`): the event
is deleted from the office calendar, the office gets a WhatsApp + email ("הלקוח דחה את הזימון ביומן", `officeText` /
`officeEmail('declined')`), the client gets nothing, a note on the lead. **Every cancel verifies the calendar:** `removeEvent()`
deletes the event and reads it back; when it is still there the booking keeps `calendarPending` (+ `calendar: 'error'`,
`calendarError`) and every `syncCalendar()` (auto-tick every 5 min) tries again until the call's time passes; the admin's
delete says so instead of "deleted ✓" and the cancelled row shows "עוד ביומן Google". auto-tick runs `syncCalendar()` through
`retryConfirmations()`.
Templates: `{bookingLink}` (`vars.bookingLink`, `?lang=en` added for English) in `welcome_book` and `book_link`.
**The page itself:** a 48 px logo, a WhatsApp button in the header and a "write to us / call us" card in the side panel, and a
figure there (`photo` in the booking settings, default `/img/booking-portrait-2.webp`, 900×874 — a cut-out portrait with no background,
**edge to edge**: the full width of the side panel and down to its bottom edge (negative margins = the panel's padding, `--side-px` /
`--side-pb`), under the WhatsApp / call buttons, at most 58vh tall; admin "תמונה בעמוד"; never on phones, where it isn't even loaded).
**Time zones (Calendly style):** under the calendar a "אזור זמן" button (the zone + its current time) opens `TzPicker` in
`src/BookingPage.jsx`: search (Hebrew / English / IANA id / GMT offset), zones by region with their current time and offset, a
24 h / AM-PM switch, ↑ ↓ Enter Esc, a bottom sheet on phones. The default is the visitor's device zone (Israel for most), the
choice is kept in `localStorage.afik_bk_tz_v1`; the free times are regrouped by the visitor's own days (`regroupSlots()`), the
chosen time also shows the Israel time ("לונדון · בישראל 09:00"); the office, the calendar and every confirmation stay in Israel
time (`src/lib/bookingTz.js`, tested). **The calendar's look:** rounded-square day cells, free days tinted with a dot, today ringed, the chosen day filled with a soft shadow, the month and the times fade in on change, time buttons as calm cards ("N שעות פנויות" under the day). **Phones (≤ 900 px), every step:** a one-row summary on top (title, length, channel, the chosen time), the step itself (a strip of
days + 3-column time chips for booking and for a move, the month grid one tap away; the details' main button sticks to the bottom
of the screen; the call page's and the move's buttons full-width and stacked), and the WhatsApp / call row at the bottom of the card. **Speed:** `index.html` starts `booking-config` + `booking-slots` (22 days, the URL's `type`) before the bundle
loads (`window.__bk`); `BookingPage` uses them once instead of asking again, so the calendar shows with the first render.
**On the site:** `BookPill` (purple pill: hero, contact form, end of the FAQ), `BookBand` (after the properties grid) and
`BookLink` (property window, mobile menu, footer, sent screen) in `App.jsx`; texts in `content/home.json` → `booking`
(`cta`, `line`, `after`, `bandTitle`, `bandDesc`, `faq`).
**Defaults:** the page is "אפיק הנחל - ייזום שיווק ותיווך"; the first meeting is "שיחת היכרות", 30 minutes, **by phone only** (no
email asked; with a single channel the "how" step is a one-line note) — Meet / Zoom can be added per type in the admin.
**Traffic → meetings:** `BookLink` in `App.jsx` (`/book?ref=<where>`, `trackEvent('booking_click', { src })`) in the hero (under the
CTAs), the contact form and its "sent" screen, the property window (`ref=prop-<id>`), the mobile menu and the footer; the content
pages put "📅 קביעת שיחת היכרות" first in their CTA row (`ref=page_<type>_<slug>`). The texts are `content/home.json` → `booking`
(editable in "תוכן האתר"; `content/site.mjs` `UI.ctaBook` reads the same). `/book` is a known SPA route for the build's link check.
**Setup:** Google Cloud project → enable "Google Calendar API" → OAuth consent screen (External, **In production** — in
"Testing" the access expires after 7 days) → OAuth client ID (Web) with the redirect URI
`https://www.afikhanahal.co.il/api/meta/booking-oauth-callback` → Vercel `GOOGLE_OAUTH_CLIENT_ID` / `GOOGLE_OAUTH_CLIENT_SECRET`
→ redeploy → admin "תיאום פגישות" → "חבר יומן" (log in as afik.hanahal@gmail.com). Never put the client secret or the token in code.

## Admin dashboard, Google Analytics & chat names

A direct visit to `/admin-panel(/<tab>)` (or `/dashboard`) opens the full-screen dashboard (sidebar layout, `AdminPanel standalone`);
the in-site modal is only used when the admin is opened from the site itself. `DASHBOARD_MODE` in `App.jsx` is decided once at load.
**Phones get the dashboard, never the modal:** opening the admin from the site on a screen ≤ 900 px reloads into
`/admin-panel` (the modal's wrapped tab grid and short panes don't fit a phone). The dashboard on a phone: a sidebar drawer
(no shadow while closed — it used to leave a grey band on the screen edge), a bottom bar with the five most used screens
(overview · leads · chats · Lead Center · properties; "באוויר" is the published filter of the property list, not a screen —
`/admin-panel/live` opens the property list), one-line notices, floating buttons (`.lb-fab`) above the bottom bar, and
one pane at a time in the chats (`.wa-has-contact`, the status strip hidden) and in "נכסים שנקלטו" (`.ss-has-sel`, a
"לכל הנכסים" back button). The property wizard is mounted in both modes (`wizardEl` in `App.jsx`), so "ערוך" in the
dashboard opens it (it used to log out); a wizard save merges over the stored property, keeping `sortOrder` and the
quick-form-only fields.
**The admin as an app on a phone (2026-12-05 — the office: "make the system as easy as possible to run on a phone", HubSpot-app
style):** `src/AdminMobileNav.jsx` (`AdminBottomNav`, `MoreSheet`, `OfflineBar`, `useInstallPrompt`, `MOBILE_NAV_CSS` — injected by
`AdminPanel` after `ADMIN_THEME_CSS` / `MOBILE_MSG_CSS`). **The bottom bar** (≤ 640 px) = `BOTTOM_IDS` (ראשי · לידים · צ׳אטים · מרכז
לידים · נכסים) + **"עוד"**: a bottom sheet (`role="dialog"`, focus kept inside, Esc / the backdrop / dragging the handle down closes
it, the focus returns to the button) with quick actions (search = the command palette, light / dark, the site, share link), "התקנת
האפליקציה" (Android / desktop Chrome: the browser's own prompt; iPhone: the Share → Add to Home Screen steps), **every screen** in
the sidebar's groups (`DASH_GROUPS`) as 46 px tiles with their badges, and "יציאה מהמערכת"; "עוד" carries the sum of the badges of
the screens it holds and is marked while one of them is open. **The phone's top bar** is the screen's name + search (the hamburger,
theme, share and close moved into "עוד"; tablets 641–900 px keep them — they have no bottom bar), 54 px + the safe area. **A closed
drawer is `visibility: hidden`** (≤ 900 px) — it used to stay in the Tab order and the screen reader's tree. **Desktop:** the sidebar
folds to 72 px icons (`.asb-fold`, `localStorage.afik_admin_side_mini`; titles / aria-labels on the icons, badges on the corner).
**Loading:** `AdminTabLoader` is a skeleton of a page (header, tiles, cards; `role="status"`, the shimmer stops under
`prefers-reduced-motion`) — every lazy screen uses it (the home and Google Analytics had no fallback; the old loader printed "טוען
טוען …"). **Offline:** `OfflineBar` (amber "אין חיבור לאינטרנט…", then "החיבור חזר" for 3.5 s). **Installable (PWA):**
`public/admin.webmanifest` (id / scope `/admin-panel`, `start_url` `/admin-panel?source=app`, standalone, RTL, shortcuts to the Lead
Center / leads / chats / properties) and `public/img/admin-icon-{180,192,512,maskable-512}.png` (the AH mark on the brand blue; rebuilt
by rendering `logo-mark-black.svg` white on `#3F4EB0`); `src/main.jsx` adds the manifest link, `apple-mobile-web-app-*` /
`mobile-web-app-capable`, the admin's apple-touch-icon, **`viewport-fit=cover`** (without it `env(safe-area-inset-*)` is 0 and the bottom
bar's home-indicator padding did nothing) and keeps `beforeinstallprompt` in `window.__afikInstall` — **only on `/admin-panel` ·
`/dashboard`**, so the public site never becomes an "app"; `theme-color` follows the admin theme. **No service worker** on purpose: no
offline caching of private data, and `watchBuild()` stays the way a tab moves to a new deploy. Touch targets: the intake's status
chips 34 px, notices' ✕ 32 px (≤ 900 px), on a touch screen the switch (`.au-switch`) and the stage-rename pencil get a bigger hit area
and the small project chip is 30 px; long values in Settings wrap. QA: the scratchpad's `mob2/audit.cjs [tabs|all] [widths]` (every
admin screen at 320 / 375 / 390 / 430 / 768 / 1024 / 1440 with fake data: sideways overflow, controls off-screen, targets under
24 × 28 px, page errors; screenshots) and `mob2/nav.cjs` (the bottom bar, the sheet — dialog, every screen, ≥ 40 px, Esc, a tile opens
its screen —, offline / online, the manifest on the admin only, the desktop fold remembered).

| Piece | Where |
|---|---|
| Home page (greeting, KPIs, live system status, pipeline, recent activity) | `src/AdminHome.jsx` |
| Google Analytics traffic dashboard (live panel, KPIs, contacts, chart, insights, channels, campaigns, sources, landing pages, pages + drill-down, devices, geo, heat map, actions) | `src/GA4Tab.jsx` |
| GA4 Data API client (service-account JWT, batch reports, 5-min cache, realtime) | `lib/ga4.js` (+ `lib/ga4.test.mjs`) |
| API: `POST /api/meta/ga4-dash`, `/ga4-property`; legacy `GET /api/meta/ga4?days=…` / `?realtime=1` (home tiles) | `api/meta.js` → `handleGA4Dash` / `handleGA4` |

GA4 needs a service account with Viewer on property `536943897` (Analytics Data API enabled): `GA4_SERVICE_ACCOUNT_JSON`, or
`GA4_CLIENT_EMAIL` + `GA4_PRIVATE_KEY`, or the Korkos site's names `GA_SA_CLIENT_EMAIL` + `GA_SA_PRIVATE_KEY` (the same key works for
both sites once it is a Viewer on each; `normalizePrivateKey` forgives quotes / literal `\n` / a one-line paste). The property id is
`GA4_PROPERTY_ID`, else `app_settings.ga4_property_id` (editable in the tab's "הגדרות חיבור", `POST /api/meta/ga4-property` saves and
tests), else `536943897`. Without credentials the tab shows the setup steps (the Korkos-key way first). Health `env.ga4` says whether
they are set; an auth error shows the configured key's id (`keyId`, from `private_key_id`) to compare with Google Cloud → Keys. **Concurrency:** Google allows ~10 concurrent Data API
requests per property; the dashboard + live panel + home tiles together went over it (429 "Exhausted concurrent requests quota").
`gaPost` (`lib/ga4.js`, tested) sends at most `GA_LIMIT.max` (3) at a time per instance, retries a 429 / 503 after 1.2 / 3 / 6.5 s,
and only then throws `kind: 'quota'`; the dashboard then serves the last good reports (`stale: true`, a note in the tab), and the tab
itself retries a quota error after 10 / 20 / 30 s with a countdown. The key-id note shows only for `kind: 'auth'`. The old Supermetrics route is kept as a fallback only (its trial ended 2026-06-16).
**The traffic dashboard** (`src/GA4Tab.jsx`, the first sub-tab of "אנליטיקס"; built like the Korkos site's) reads
`POST /api/meta/ga4-dash` (`lib/ga4.js` `dash()` / `dashSpecs()` / `previousRange()`, tested; `type`: dashboard · realtime · page ·
test; 5-min cache, realtime 25 s): presets 7 / 30 / 90 days / this month / last month, each vs the previous period of the same
length; a live panel (users in the last 30 min, a per-minute views sparkline, pages now, devices now, today's channels / sources /
totals) with "אל תספור את הביקורים שלי" (`localStorage.afik_no_track` — `index.html` then loads no GTM / GA / Pixel; any page opened with `?notrack=1` sets it, `?notrack=0` clears it; the admin
pages never load them); KPIs with sparklines + a secondary strip; **contacts** = CRM leads in the same Israel days (site vs
Facebook / Instagram, from the admin's `leads`) + GA's `contact_form` / `phone_click` / `whatsapp_click` / `email_click`
(`CONVERSION_EVENTS` — filtered reports, not GA's keyEvents switch); the main chart (metric, day / week / month, previous period,
z-score anomaly dots, tooltip); auto insights; channels / UTM campaigns / source-medium / landing pages / pages (search, sort, CSV,
contact rate, ★ quality; a page row opens a drill-down) / devices + new vs returning / countries & cities / weekday × hour heat map
/ site actions. `trackEvent` never sends name / email / phone to GA (Google's terms).
**Look (shared by both analytics tabs):** `src/analyticsUI.jsx` — `AN_CSS` (full page width, no max-width; a calm Apple-like
scale: 13px body, 20px title, 24px KPI values, semibold not black; hairline separators; segmented controls), `TipLayer` (one
fixed-position tooltip for every `[data-tip]` inside `.an`, clamped to the viewport, never clipped by a scrolling table) and
`Lbl` (a label with a short ⓘ explanation). Every number, column header and section carries a few-word bilingual tip
(`tips` / `colTip` / `sectTip` in `GA4Tab`'s TR). Wide screens put pairs side by side (chart + insights, channels + campaigns,
sources + landing, pages + actions, devices + geo + heat map). "האתר שלנו (הדפדפן הזה)" is `src/SiteLocalTab.jsx` (this
browser's own `ANALYTICS_KEY` events, same look); the old gradient cards and their 2-minute legacy GA device poll are gone.

WhatsApp chat names (`chat-list`): outgoing Green API messages carry no contact name, so names are resolved server-side from
leads (`contacts`), `meta_leads`, the WhatsApp phone book (`getContacts`) and, for a few chats per poll, `getContactInfo` —
all matched by the last 9 digits and cached for 10 minutes. The office's own / notification number is flagged `office` and shown
as "המשרד · התראות מערכת"; a number without any name is shown as 05X-XXX-XXXX.

### Properties page (admin "נכסים", `/admin-panel/properties`) — gallery first

`src/PropertyGallery.jsx`: the page opens on the properties themselves — a compact header (`PropertiesHeader`: title, live /
hidden / total counts, a gallery · "סדר באתר" switch, "טופס מהיר", "עוד ▾" = refresh from the server / sync all / JSON backup,
and the one primary action **"+ נכס חדש" = the property wizard**), a sticky toolbar (search by name / town / street / type /
gush, live · hidden, category, status, sort: site order / recently updated / name / price; kept in `sessionStorage.afik_props_view_v1`,
so coming back from an edit lands on the same view) and the gallery (`auto-fill minmax(250px, 1fr)` — the whole width; 4:3
cover, live / hidden, sold / rented, exclusive and "#position on the site" pills, photo count, category · type, name,
place, specs, price, updated). **A click on a card edits that same record in the wizard** (`editProp` → `onEditInWizard`,
never a copy); per card: the live switch, share (`PropertyShare`), "⋯" (wizard / quick edit, duplicate, to the top of the
site list, sold / rented / back on the market, open on the site, refresh, delete) and a checkbox for the bulk bar (publish /
hide / status / delete). "סדר באתר" shows the old `PropertyManagerList` (drag to reorder, ▲▼). **The quick form is closed by
default**: "טופס מהיר" / "עריכה מהירה" open it in a side window (`QuickFormDrawer`) with every field in sections
(`FormSection`: general, property details, amenities, price & status, description, links / map / videos, photos & logo) —
all open, each can be folded (folded = hidden, never unmounted, so an upload keeps going), "פתיחת / סגירת כל הסעיפים", the save
buttons in a fixed footer; a successful save closes it, Esc / ✕ closes without losing the form.

### Price per m² and the balcony (2026-12-06)

The office: "the price per meter is wrong because there is a balcony; the balcony's size must be in the listing". One rule,
`lib/price-sqm.js` (tested): the price is divided by the **equivalent area** = the built area (`size`, else `buildSqm`) + **half the
balcony** (`balconySqm`, the appraisers' practice — the office chose it): Golda Meir 5, 154 + 18 → 163 m² → ₪28,528 (was ₪30,195).
`sqmBasisText()` says the basis under the number ("לפי 163 מ״ר: 154 בנוי + מחצית המרפסת (18 מ״ר)"), `areaText()` writes "154 מ״ר +
מרפסת 18 מ״ר". The site: the card's spec "מרפסת 18 מ״ר" and its per-m² line, the property window's spec tile "מ״ר מרפסת", the "פרטים
נוספים" rows מרפסת / גינה / גג and the per-m² row with its basis; the share / landing pages' area spec. A property's `size` is the
area **without** the balcony — the wizard (price step: גודל במ״ר (בלי המרפסת) · מ״ר בנוי · מרפסת (מ״ר)) and the quick form
("מרפסת (מ״ר)") take `balconySqm`. Intake (`lib/intake-property.js`, the publish mapping moved there from `api/seller-form.js`, tested):
`balconySqm` / `gardenSqm` / `roofSqm` from `p_area` (the office can override `balconySqm`), the title says "+ מרפסת 18", the entry date
is the seller's answer (6–12 months etc. — it read "לפי הסכם"), street / city spaces are trimmed and a one-word marketing answer
("הכל") stays out of the description. Fixed live the same day: Golda Meir 5 (balcony, title, entry date, description, street), Katzir 16
Be'er Ya'akov (size 127 was 110 built + 17 balcony → size 110, balcony 17), Nesher 9 (street spacing).

**A size typed with the balcony inside it (2026-12-07 — the office: "Golda Meir 5: 154 m² includes the balcony, it isn't on top of it —
154 − 18; fix it in the property, before publishing, Marketplace, Facebook, the site, Yad2 and the intake"):** `lib/area-fix.js`
(tested): `balconyIncludedPatch(p, balcony)` → size = size − balcony, `balconySqm`, `buildSqm` when it equalled the size, the title and the
description's area numbers (`fixAreaText()`: only "154 מ"ר", never 1154 or a price; the balcony said once), `areaIncludedBalcony` = the
old total (so it runs once); `intakeAreaOverrides()` for the intake row (the seller's answers stay as typed; `buildSiteProperty` now takes
`buildSqm` from `overrides.size` too). The live run: the Lead tick workflow's `areafix` input = `<property id>:<balcony>:check|run` →
`auto-tick?areafix=`: the record in the properties table (then the snapshot / static pages — `propertiesChanged`, the WhatsApp catalog and
the Drive folder name follow), the intake row's overrides, every marketing text that still says the old area written again
(`Mkt.generate`, ≤ 2 a call — repeat until `left` is 0) and the angles that say it dropped; Marketplace / Yad2 fields are read from the
record. The intake questionnaire now asks "שטח בנוי (בלי המרפסת)" with the balcony in its own field. **Render's copy follows (2026-12-07 — the site still showed 154 after the fix):** Render keeps the list in memory, the
admin panel reads it, and every admin read stored it as the public snapshot (which `?one=<id>` serves first) — so a fix made in
the table came back as the old copy. Now `areafix` also PUTs the fixed record to Render (`renderPut` in the answer; `render` /
`snapshot` show both copies), stamps `updatedAt`, and the admin read (`api/properties.js` `newerFromTable()`, tested in
`lib/property-overlay.test.mjs`) replaces any Render copy older than the table's (only `id` + `updatedAt` are read each time; a
full row only for a newer one). A server-side fix to a property must set `updatedAt`. **And every browser's own copy (2026-12-07 — the office still saw 154):** the site keeps the list in `localStorage.afik_data` and
merged the server's list over it with `if (data.length < prev.length) return prev` — a browser that once held one more property (since
deleted) kept its whole old copy forever, and a local `updatedAt` stored as an ISO string never compared with the server's milliseconds.
One merge now, `mergeServerProps()` (`src/lib/propMerge.js`, tested): the server's copy wins unless this browser saved the property more
recently, a property only the browser has stays only while it is new (< 10 min), and stamps are read as milliseconds or ISO. The `areafix`
input takes a 4th part, `:touch`, that re-stamps the record (`updatedAt = Date.now()`) and pushes it to Render even when nothing else
changed. The site probe's `propcheck` action (`prop` = the id) shows every public copy of one property (static page, deploy list, live
list, `?one=`).
**The audit of every property on the site (2026-12-06):** two houses had the **plot** as their `size`, so the price per m² was divided
by the plot (Hod HaSharon villa: "380 מ״ר" = the plot, 300 built → ₪33,000 / m², not ₪26,053; Ra'anana: 250 plot, 270 built). A house's
`size` is the built area; the plot is `plotSqm` (the site: a "מ״ר מגרש" tile and "שטח המגרש" row; the wizard's price step and the
quick form's projects fields take it; it never enters the price per m²). A garden's size is `gardenSqm` (shown; not in the price per
m²). Rentals: the property window's transaction type reads "השכרה" (it was always "מכירה"), and the per-m² figure of a rental is "שכירות
למ״ר לחודש" (card: "למ״ר לחודש"). Fixed in the data the same day: the two houses (size, plot, title), the garden apartment (garden 150),
an office title's trailing space, an office whose price was the placeholder "1" (→ price on request). Houses with balconies whose size
nobody recorded (Yehud, Ra'anana, Hod HaSharon villa, Or Yam, Nesher 9) keep the price per **built** m², said under the number ("לפי
N מ״ר בנוי") until the office enters `balconySqm`.

### The property wizard's look (2026-12-06 — the office: "match our system, the light theme, a wider window on desktop")

`src/PropertyWizard.jsx` draws with the admin's tokens: the theme constants (`P`, `TEXT`, `BORDER`, `DARK`, `BG_CARD`, `BG_INNER`)
are `var(--pw-*)`, set on `.pw-root` (`PW_CSS`) from `--au-*` with light fallbacks, so the wizard follows the system's light / dark
theme (every `${P}xx` hex-alpha became `rgba(var(--brand-rgb), a)`; never append a hex alpha to a CSS variable). The frame: a dialog
up to 1240 × 940 px, the 7 steps as a side rail on a desktop (a scrolling strip ≤ 1000 px, numbers only except the current step on a
phone), a thin progress line under the header ("שלב 4 מתוך 7 · מחיר"), the content in one scrolling pane (≤ 960 px wide), and one
footer — חזרה · שמירת טיוטה · המשך / סיום ופרסום (a full-screen sheet on a phone, the primary button first). The old glowing
gradient border is gone; a click outside never closes it. QA: the scratchpad's `wiz/qa.cjs` (1440 light / dark, 1024, iPhone).

### Marketing & Distribution Center (admin → properties → a card's megaphone / ⋯ "שיווק ופרסום") — 2026-12-06

The office: "turn everything we got about a property into ready content for every platform, written like a copywriter, not like AI;
one click to copy / publish, adapted to each platform". `src/MarketingCenter.jsx` (a full window over the properties page; a strip of
platforms on a phone) — **סקירה** (KPIs: platforms with content · published · waiting · manual · last publish; the missing facts that
would improve the content, "השלמה באשף"; a row per platform with its status and how it publishes; **חשבונות מחוברים** — the live
state of each connection), a tab per platform — **Facebook Marketplace · עמוד הפייסבוק · Instagram (פיד / Reels / Stories) · יד2 ·
האתר · WhatsApp (6 kinds of message) · Google Business Profile** — each with its own editor (autosaves; one version per editing
session, `minor`), a preview drawn like the platform, the record's own fields for Marketplace / Yad2 (`marketplaceFields()` /
`yad2Fields()`, a copy button per field), the photos for that platform (suggested by the asset categories — `suggestPhotos()`;
pick, order, the first = main; download as a ZIP), copy buttons (everything / hashtags / contact), "גרסה אחרת", "גרסאות" (restore),
**היסטוריה** (every publish / send / manual mark with its text, photos, time, link, error) and **סגנון כתיבה** (tone, audience, luxury,
the key message, highlights, CTA, words to avoid — `cleanSettings()`).
**Where to find it (2026-12-06 — the office couldn't find it):** every property card in the gallery ends with two labelled buttons,
**"פרסום ושיווק"** (filled, opens the center) and "עריכה באשף" (`.pg-row2`; on a phone "פרסום" / "עריכה"); the ⋯ menu has it too. The
card's footer used to be one row (switch + icons + "עריכה") that overflowed a 250 px card — the edit button was cut and the switch
squeezed by the site's 44 px button rule (`.pg-foot button{min-height:0}` now). The center never crashes on an odd answer: `load()`
checks `property` / `sheet.rows` and shows the error with "ניסיון חוזר". QA: the scratchpad's `pgcard/qa.cjs` (1890 / 1440 / iPhone:
nothing outside the card, the button opens the center) and `mkt/qa.cjs`.
**The writer** (`lib/marketing.js`, tested): `factSheet()` = the only source of facts (deal, kind — `propertyKind()`: private house /
garden / penthouse / new from a contractor / purchase group / plot / project / before permit / resale / commercial —, price, rooms,
areas, floor, parking, amenities, condition, entry, the office's own description; the street only when not hidden) and `missing`;
`SYSTEM` = a senior Hebrew real-estate copywriter: facts only from the list, every number from the list, no clichés (`CLICHES` —
"פנינה", "הזדמנות נדירה", "מיקום מנצח", "גלו את"…), short sentences, plural / neutral, no long dashes, emoji only where asked, one CTA,
each platform in its own voice (`PLATFORM_BRIEF`) and JSON schema (`SCHEMAS`). After writing, `numberCheck()` lists every number that
isn't in the record and `clicheCheck()` the phrases to replace — shown on the tab before publishing. Claude `claude-opus-5-5`, effort
medium, one call per platform (`lib/marketing-server.js` `generate()`; "גרסה אחרת" sends the previous text and asks for a different one).
**Storage:** `app_settings` rows `mkt:<property id>:<platform>` (content, versions ≤ 8, media, status, checks), `mkt:<id>:settings`,
`mkt:<id>:history` (≤ 200) — separate rows so parallel generations never collide; no new table. **API** `/api/meta/mkt-*` (admin):
`mkt-state` · `mkt-accounts` · `mkt-generate` · `mkt-autogen` · `mkt-save` · `mkt-settings` · `mkt-publish` · `mkt-mark` · `mkt-log`.
**More ways to present the property — editorial angles (2026-12-06 — the office: "more variations, as if someone edited and thought
about the information before it goes out"):** every platform tab ends with "עוד דרכים להציג את הנכס" (`Angles` in
`src/MarketingCenter.jsx`): `ANGLES` in `lib/marketing.js` (tested) — הסיפור · המספרים · מה שקונים שואלים · רשימה לסריקה · לקהל הנכון ·
מילה מהמשרד · טיזר קצר — each a deliberate editorial choice on the same facts. `POST mkt-angles { id, platform, mode: new | more | one,
angle }` → `generateAngles()` (`lib/marketing-server.js`; `buildAnglesPrompt()` + `ANGLES_SCHEMA`: per angle a short `label`, **`why`** — the
editor's note on why it fits THIS property —, `audience`, `hook` / `body` / `cta` / `hashtags` in the platform's form, `ANGLE_FORM`), written
to differ from the main text and from each other, cleaned and checked per angle (`cleanAngles()`: known ids, one each, `numberCheck` /
`clicheCheck`), stored as `doc.angles` on the platform's row. A card: the label, the angle and audience tags, "הערת עורך", the warnings,
the text (folded when long), **"לטקסט הראשי"** (`angleToContent()` → the platform's own shape; on Facebook it becomes a new version on
top, the previous ones stay in "גרסאות"), copy, edit (hook / text / CTA → `mkt-save { angles }`), "ניסוח אחר" (that angle again), remove;
"עוד N זוויות" / "הכנה מחדש". QA: the scratchpad's `mkt/qa.cjs` (5 cards, the note, a number warning, use as main, edit — desktop light /
dark + iPhone).
**The publishing agent — "פרסום בעזרת סוכן" (2026-12-06 — the office: "a publishing agent that does real work, not a chatbot; prove every
action, no UI-only simulation"):** the Marketing Center's nav item, the overview's bar and a button in every platform tab (that platform
pre-ticked) open `src/PublishAgent.jsx`. **Setup:** the property (title, on the site, photos, videos), a card per platform — method
(`direct` = an official API this system is connected to: the site, the Facebook page, Instagram, WhatsApp · `manual` = guided completion:
Marketplace and Yad2 have no listing API and their terms forbid automated access to an account, Google Business needs an API approval we
don't have — **no browser automation of a logged-in account, ever**), the account, whether the content exists, the photos, and what stops
it (`readiness()`: no city, no photo for Instagram, numbers not in the record until approved, a disconnected account — never filled in);
mode **אישור לכל פלטפורמה** (assisted: the agent stops before each) or **אישור אחד לכולן** (batch); **מצב בדיקה** (the real accounts,
nothing public); a final confirm naming how many go public. **The engine** (`lib/publish-agent.js` rules + `lib/publish-agent-server.js`,
tested in `lib/publish-agent.test.mjs` with fake platforms): a job `agentjob:<id>` in `app_settings` (`mkt:<pid>:jobs` = the property's
jobs, `agent_jobs_open` = the queue, `publish_agent_settings`), the platforms in the settings' order, each independent: checking (writes
missing content with `mkt-generate`, checks every photo loads) → manual (a package: every field, the text, the photos, the platform's
link; "סימון שפורסם" + an optional link, recorded as manual — never "verified") or awaiting (assisted) → publishing (idempotent: a step
with a result never publishes again, and `find` looks for the same text already on the page / account first — `samePost()`) → verifying
(the post is read back: the page post's text / photos / `is_published`, the Instagram media's caption, the site page answering with its
title, the WhatsApp row in `wa_messages`; the WhatsApp step sends the office line **text only** — a photo sent there was saved by the
phone's WhatsApp into its photo gallery, 2026-12-06) → **done only when verified**, else "נדרש טיפול". A failure stops only its platform
(`onError: 'stop'` in the settings stops all). Every log line is something the server did. Test mode: the page post is created
`published:false` and deleted at once, the Instagram container is never published, the site is only read, WhatsApp goes to the office line;
a test is never recorded as a publication. **The run screen** ("Afik AI Publishing Agent"): progress, a row per platform (status,
account, times, "צפייה בפוסט", the post's id, the verification lines, the error + what to do, approve / approve the numbers / retry —
re-verifies, never re-posts — / skip / manual-done), the log, pause / resume / cancel, "פרסום מחדש כגרסה חדשה" (`again`), the
property's earlier jobs and the agent's settings (order, default ticks, mode, on error — main admin / office manager). The open screen
drives the job (`agent-run`, 40 s a call); `auto-tick` carries it on with the screen closed (`Agent.tick`; a job waiting only for a person
waits, 3 days untouched leaves the queue). API (admin): `GET agent-preview?id=` · `GET / POST agent-settings` · `POST agent-start { id,
platforms, mode, test, siteApplyText, again }` · `GET agent-job?job=` · `POST agent-run { job }` · `POST agent-action { job, platform, op:
approve | approve-warnings | retry | skip | manual-done | pause | resume | cancel, url }` · `GET agent-jobs?id=`. Live proof without a
browser: the Lead tick workflow's `agenttest=1` (`auto-tick?agenttest=1[&pid=]`: a batch test of all 7 on the newest published property →
each platform's status, ids and verification lines; `agenttest=j…` = carry that job on another ≈ 25 s — `auto-tick?agentjob=`). Instagram photos go
up as 1080 squares (`igJpeg`: Instagram refuses anything outside 4:5 – 1.91:1) and the carousel items are made in parallel. QA: the scratchpad's `agent/qa.cjs` (the real engine behind a mock server with fake
platforms — desktop light / dark + iPhone 13: setup, confirm, nothing before approval, publish + verify, a failure, manual done, history,
a test run with cleanup).
**With the price or without it — chosen before publishing (2026-12-06 — the office: "a toggle in publishing and in the agent: the ad
with the price or without it; very important; chosen before publishing"):** `PriceChoice` (`src/PublishAgent.jsx`): "פרסום המחיר" —
**עם מחיר** (the price under it; disabled when the record has none) · **בלי מחיר** ("מחיר בפנייה"); amber until chosen. It sits on top
of the Marketing Center's overview and every platform tab (`.mc-pricebar`), inside its publish window, and in the agent's setup
(preselected from the center's choice). Stored as `showPrice: 'show' | 'hide' | ''` in the property's marketing settings
(`mkt:<id>:settings`, `cleanSettings()`); the rules are `lib/marketing.js` (tested): `priceMode()` (the choice, else no price → without),
`priceInfo()` (`{ mode, chosen, real, suggested, canShow }`), `asAdvertised(p, mode)` (without = price 0 + "מחיר בפנייה" — what the
writer's fact sheet, the Yad2 / Marketplace fields and the previews get), `priceLeak(text, p)` (₪4,400,000 / 4.4 מיליון / 4400000 in a
text that should not carry it) and `checkText()` / `checkContent()` → `checks.price`. `Mkt.state()` recomputes every doc's checks against
the current choice; a platform whose text contradicts it (the price written while "without", "מחיר בפנייה" while "with") shows a red note
with "כתיבה מחדש בלי / עם מחיר", and its publish button stays off. **Nothing goes out without the choice:** `agent-start` needs
`showPrice` (saved to the center's settings, kept on the job, a chip on the run screen, said in the final confirm); `mkt-publish` answers
409 `price-choice` / `price-leak`. **The agent** re-checks the exact text going out and writes a contradicting text again once
(`step.priceRewritten`), never publishing it as is; Yad2 / Marketplace packages carry "בלי מחיר" in the price field. **The site:**
"without" sets the property's price to 0 (the site shows "מחיר בפנייה") and keeps the price privately in `mkt:<id>:price`
(`storeRealPrice()`; it comes back as `_realPrice`, never in the public list), "with" puts it back; verified on the record, and the page
itself as a soft check (the static `/p/<id>` copy follows at the next site build). QA: the scratchpad's `price/qa.cjs` (desktop light /
dark + iPhone 13).
**Sale or rent, said up front (2026-12-08 — the office: "the content must make clear whether it's for sale or for rent, so we don't get
unclear questions later"):** `lib/marketing.js` (tested): `dealOf(p)` (rentals category / "השכרה" → rent), `dealText(text, p)` (the first two
lines say "למכירה" / "להשכרה" — or מכירה / שכירות —, and the other deal's word, "להשכרה" / "למכירה" incl. hashtags, appears nowhere),
`dealCheck(platform, content, p)` per part (Marketplace's ad, each Facebook version, Instagram's post / reel / stories, the site page,
WhatsApp's new / seeker / clients messages, GBP; Yad2 has its own deal field) → `{ missing, wrong }`, carried in `checkContent().deal`,
and `addDeal()` — the instant fix with no AI ("למכירה: " before the hook / title; WhatsApp after the greeting). The writer is told in
`SYSTEM` and in every prompt to write the deal in the first line and never the other one. The screen: a red note in the platform tab
("לא כתוב בפתיחה שהנכס למכירה" + "הוספת 'למכירה' לפתיחה", or the wrong word + "כתיבה מחדש"), a note on the overview with "הוספה בכולן",
the angle cards, and the publish window blocks the button; `mkt-publish` answers 409 `deal`. The agent adds the word when it is missing,
writes a text with the wrong word again once, then stops with "הטקסט נכון, להמשיך" (`approve-deal`, for a real "אפשרות להשכרה של
היחידה"). QA: the scratchpad's `mkt/qa-deal.cjs`.
**The photos of each platform, drag and drop (2026-12-08 — the office: "edit and arrange the photos, accessible, drag and drop"):**
`MediaPicker` in `src/MarketingCenter.jsx` (@dnd-kit, like the leads board): the chosen photos are a numbered grid in the order they go
out — drag with the mouse, hold on a phone (`TouchSensor` 220 ms, a swipe still scrolls), Space + arrows + Space on the keyboard (Hebrew
screen-reader instructions and announcements), or each tile's ‹ › / "לראשית" / ✕ buttons; the first is marked "ראשית". The property's
other photos sit under it ("תמונות נוספות של הנכס"): a click or a drag into the grid adds one (at the place it was dropped), up to the
platform's max (Google / WhatsApp 1, else 20). Every change saves at once (`mkt-save { media }`) and the preview follows; a status line
(`aria-live`) says what happened. QA: the scratchpad's `mkt/qa-dnd.cjs` (desktop light / dark + iPhone 13: buttons, mouse drag, keyboard,
long-press touch drag, add from the pool, remove, nothing off screen).
**Automatic drafts:** a new property published from the wizard calls `mkt-autogen` (all platforms within ~48 s), and `auto-tick`
writes one missing platform a run for published properties added in the last 30 days (`autoGenerate()`). Nothing is ever published by
itself.
**Publishing, honestly:** `mode` per platform — **עמוד הפייסבוק** (`POST /{page}/photos` unpublished + `/{page}/feed` with
`attached_media`; needs `pages_manage_posts` + `pages_read_engagement` on `META_SYSTEM_USER_TOKEN`), **Instagram** (`/{ig}/media` — one
image or a carousel of ≤ 10, JPEG through wsrv — then `/media_publish`, the permalink read back; needs `instagram_content_publish`),
**WhatsApp** (a test to the office line, or one number; a wider send = the bulk-sends tab; the lead is stamped as contacted by a
person), **האתר** (the property's own page: publish / hide, and "עדכון התיאור באתר" after a side-by-side confirm). **Marketplace, Yad2
and Google Business are manual** — no public API for property listings (Google's needs approved API access): the tab says so, opens the
platform, and "סימון כפורסם" records it (with the link) — never shown as published by the system. `mkt-accounts` reads the token's
scopes (`debug_token`), the pages and their Instagram accounts, and `canPublish` per platform; a missing scope is named on the screen,
and the "פרסום עכשיו" button stays off until it exists. QA: the scratchpad's `mkt/qa.cjs` (desktop light / dark + iPhone: overview,
Facebook, Yad2 generate + number warning + autosave + manual mark, Instagram stories, WhatsApp test, history).

**The publishing guard (2026-12-15 — the office: "up to 3 a day per account, an hour apart, one at a time, stop by itself on an error or a
limit, a simulation mode"):** `lib/publish-guard.js` (tested). **Every** page / Instagram post goes through `guarded()`: the ads and "פרסום
עכשיו" (`mktPublishDirect()` wraps `mktPublishRaw()`), and the publishing agent (`agentDeps()` wraps `agentDepsRaw()`'s connectors); a test
fails when a new call publishes around it. One post at a time (a lock row, insert = atomic, freed after 3 min), per account a daily cap
(default 3, 1–10, Israel day) and a gap (≥ 60 min). Meta's permission / token / rate / block codes (`isStop()`) **halt that account** until a
manager resumes on the ads screen, and the office line gets one text. An answer that never came counts and is told as "may be up" —
nothing is ever retried. It fails closed. Simulation checks and logs but answers `code: 'simulation'`, never "published"; live is the default, so the
office's current publishing keeps working. An automatic refresh held by the hour or the cap waits for the next tick. Marketplace / Yad2
marks are recorded and counted (`noteManual()`), never refused: they already happened. Agent **test** runs publish nothing and aren't held.
Storage `app_settings` `publish_guard` / `_log` (400) / `_lock`; `GET / POST ads-guard` (POST managers only); card `GuardCard` in `src/AdsTab.jsx`.

### Marketplace Control Center, stage 1: accounts and inventory (admin "מרקטפלייס", `/admin-panel/marketplace`) — 2026-12-15

The office: "every Facebook account really verified, every ad found and tied to a property, real numbers only". **The ads are read by Claude
Code + Claude in Chrome on the office's computer** (`agent/README.md`, `agent/market-agent.mjs`); Vercel can't open Chrome, so the screen only
asks ("סנכרון עכשיו" waits for the computer). Reading never changes anything on Facebook. Rules `lib/market-sync.js`, engine
`lib/market-sync-server.js` (tested together with the reader's parser in `lib/market-sync.test.mjs`), screen `src/MarketTab.jsx`.

**Storage, `app_settings`, no new table:** `mkl:<account>:<key>` one ad (clicks per day, changes, old titles) · `mka:<account>` · `mkt_sync` ·
`mkt_sync_runs` (60) · `mkt_agent` (token hash, last beat) · `mkt_agent_pair`. **API:** `GET market` · `POST market-action { op: assign | default |
request }` · `POST market-settings { every | pair | unpair }` (managers) · `POST market-agent-pair | -beat | -sync` (the computer's own token, opens
nothing else). **The same ad is one row** (`reconcile()`): Facebook id, else title + date, else a title only one ad has. **Its property**
(`matcher()`): the street (`projectKeys()` of `lib/project-chat.js`), else city + rooms + built area when exactly one property fits; else "לא
משויכת", and a person's choice always wins. No real-estate word = a personal item, left out of the numbers. **Honest numbers:** an account is
"מחובר" only when all six checks were proven in the last 30 hours; a partial read, or a "full" one that lost more than half the ads, marks
nothing as gone and doesn't count as the sync; a number Facebook doesn't show is `null` → "לא זמין". Chats are counts per ad title; names and
messages never leave the computer. Next stage: comparisons and recommendations.

**Stage 2: which ad brought a lead** (2026-12-15, `lib/market-leads.js`, tested in `lib/market-leads.test.mjs`). Two sources only, and the screen
says which: the ad's own link or a person's choice, which wins; otherwise "לא משויך" — never a guess by property, time or words. **The link:**
`/m/<property code>-<ad code>` (`linkOf()`; the ad code is a hash of its row's key, so a new title or property keeps it) → `/p/<id>` with
`utm_content=ad-<code>`, kept on the lead. `parseCode()` in `lib/ads.js` reads both forms, and "מודעות ופרסום" still counts the property as a
whole (`leadsByCode`, `clicksByBase`). The property's general Marketplace link says "from Marketplace", not which ad. **By hand:** lead card →
"מקור במרקטפלייס" (`src/LeadMarketAd.jsx`, `GET market-ads`) → `crm_data.marketAd { ref, title, at } | { none: true }` and `crm_data.qualified`
(yes / no; empty = by the stage: meeting, negotiating, won). **The screen:** leads and link clicks per ad, the leads with how each one was tied;
"לא נמדד" until the link is in the ad (`linkedAt` through `market-action { op: 'linked' }`, or a click on it), and "לא זמין" when the leads
couldn't be read. **Stage 3: numbers per property** (2026-12-15, `lib/market-board.js`, tested in
`lib/market-board.test.mjs`; `src/MarketBoard.jsx`). Facebook shows an ad's clicks, saves and shares for the last 7 / 14 / 30 days only, so those are
the periods; the number on its ads list is the **14-day** one, not since posting — never subtract two readings of it. The reader sends
`stats.txt` → `addPeriods()` → `periods` + `hist` (120 days) on the ad's row. Chats per ad title are kept per day by a hash (`mkt_chat_days`, 60
days): new chats = the difference, only when there is a reading from the period's start. `GET market` → `board { 7, 14, 30 }`: open ads' sums with
how many were read and the oldest reading's time, leads by the day they came in, rates with both numbers (`rate()`). Leads are "לא זמין" until a
link was used or an ad was chosen by hand. **Stage 4: renewing ads** (2026-12-15, `lib/market-refresh.js` ·
`lib/market-refresh-server.js`, tested in `lib/market-refresh.test.mjs`; `src/MarketRefresh.jsx`). A plan per property (`rfp:<id>`: on, every 2–90 days,
hour, start, which ad), a queue (`rfj:<id>`), one job at a time (`refresh_running` is the lock). **Three steps, enforced by the server:** simulation (the
agent looks, never presses) → **one real renewal of one ad a manager chose** → automatic, refused until that one was verified (`tested`). It starts
paused. The agent takes a job (`market-agent-next`), asks again right before the click (`-acting`: paused, sold, a new price → no) and reports
(`-result`): `refreshed` counts only when verified, "not offered" waits for Facebook's date, what may have happened waits for a person and isn't tried
again, a CAPTCHA or a warning pauses everything and tells the office. The daily cap and the hour between two are ours (`lib/publish-guard.js`), and
ads posted today count too. Never renewed: an ad whose price or deal differs from the property, or that no sync saw for 3 days. The schedule means
Facebook's own "Renew" only; it never copies, relists or deletes. **Stage 5: buttons** (2026-12-15, the office: "photos of every property, is the ad
running or not, one button to remove and upload again, several at once, scheduling, everything clear"; `lib/market-now.js`, tested end to end in
`lib/market-now.test.mjs`; `src/MarketAds.jsx`, the screen's first two inner tabs, rebuilt in stage 7). A card per property: the system's photos (Facebook's own
image links are signed and expire), running / in review / not running (`adState()`; not seen for 36 hours → the card says from when it is), and per
ad "הסרה והעלאה מחדש", "חידוש", a link to Facebook; no open ad → "פרסום". `POST market-refresh-now { kind: renew | repost | publish, items, at }`
(**managers only**, up to 30, now or a date and hour) puts `manual` jobs in the same queue: they go first, don't depend on the schedule's mode or
pause, and obey the same cap and hour between two. **A repost takes the old ad down first** (2026-12-24 — the office: "remove the old one and upload a new one, then there is no block"; while the old ad runs Facebook holds the new one back as a duplicate): `-acting` → `-acting { step: 'remove' }` (only after the go-ahead) → the old one is deleted → the new one is published in the same run and checked for duplicates; old gone and new not running is `removed` → "צריך שתבדקו", never a
success. Deleting is never on a repeating schedule. An agent older than version 3 gets renewals only. A verified renewal by hand is also the proof
that opens the automatic schedule. `stopped` ("עצירת הכול", or a warning of Facebook) stops people's requests too; `paused` only the schedule.
`forecast()` estimates the visit: every 5 minutes with the doorbell (`AGENT_HOURS` / `AGENT_EVERY`), else `VISITS` = the daily visits of the app's scheduled task; change them together.
**Stage 6: the cloud's part, and clicks since the ad went up** (2026-12-15). The office asked for an agent in the cloud. Marketplace has no API for a
profile's ads and Claude in Chrome needs the office's own browser, so pressing the buttons stays there (no Facebook session in the cloud). Everything else is
in the cloud: the moment a repost or a new ad is asked for, `prepare()` writes its title, text and photo order (`marketWrite()` in `api/meta.js`, the Marketing
Center's own `fb_market` draft, kept while it matches the record) onto the job as `pack`, shown on the card; `watch()` runs with `auto-tick` every 15
minutes: missing texts, the schedule's new jobs, and one message a day to the office when nobody took a request for 75 minutes. The computer looks at the
queue without AI (stage 7). **Clicks since** (`lib/market-since.js`, tested; `src/MarketSince.jsx`): Facebook
shows 7 / 14 / 30 days only, but while an ad is younger than a period, that period is its whole life: only then are two readings subtracted. `starts` on the ad's row
= posted, then each renewal (Facebook's newer date, or a verified job) → a new count from that date, with the rate before it; a repost is compared with the ad it replaced
(`replacedBy`). Past 30 days: "the last N days", never an invented total. "חלשה" / "טובה" = against the median of our own ads, after 3 days. **The answer for the chat** (`replyOf()`, "העתקת תשובה" on every open ad of
a marketed property): Facebook on a computer shows a link inside an ad's text as plain text (checked 2026-12-15), so a person pastes this answer
in the buyer's chat — the ad's own link, in the ad's language (Hebrew, English, French; `?lang=en` opens the English page), no price. Nothing is
sent to a buyer by the system or the agent. "המחיר באתר שונה" warns when the page the link opens shows another price.
**Stage 7: no credits for looking, and a screen anyone understands** (2026-12-15, the office: "don't check every half hour, don't burn our credits"). **The doorbell**
(`agent/queue-watch.mjs`, registered by `agent/install-watch.ps1` as the Windows task `AfikMarketplaceQueue`): plain Node, every 5 minutes, 08:00-22:00, one small
`market-agent-ready`; with nothing due the server answers before reading properties or ads. Only a due request with Chrome open starts Claude once (`queue-task.md`, a narrow
`--allowedTools`, never a permission bypass). `decide()`: at most 6 starts a day, an hour's rest after one that did nothing, two of those → tomorrow. Claude's command line
needs the person's own one-time sign-in; until then it reports `runner: 'login'`, the screen says so, and the daily visits take the queue. **The screen** (`src/MarketAds.jsx`,
`view` = `ads` | `plan`): four numbers, "מה כדאי לעשות עכשיו" (whole groups, one button each: no ad, another price, weak, two weeks without a renewal, sold), one card = one AD with
its photo, state, clicks since it went up, "העלאה מחדש" and "תזמון"; the photos and the rest open on a click. One dialog for now / a date / a repeating renewal. "לוח זמנים" = what
will happen by day and hour, and what was done. Someone who isn't a manager sees everything and the buttons say why they are closed.
**Stage 8: write an ad, delete an ad, only on a whole sync** (2026-12-15). `syncProblem()` (`lib/market-now.js`): `publish`, `repost` and `remove` need an account that is connected and
whose last read was complete and under 36 hours old; refused when asked, and one already in the queue waits (it isn't cancelled). `remove` = one ad for good: the screen's confirmation
(`sure`), at most 10 a request, also for a sold property, outside the daily cap and the hour between two, agent version 4+. "מודעה חדשה" / "עריכה והעלאה מחדש" (`Write` in
`src/MarketAds.jsx`): `POST market-draft { pid }` returns the cloud's text and publishes nothing; a person changes title, text and the order of photos, and `cleanAd()` puts it on the job as
`pack` with `by` (this property's photos only; the price always from the system). **An ad at ₪1** (`symbolic` on the request and the job → `askPrice: 1` for the agent, version 5+): the office's choice per ad, also for a property with no price in the
system; `withAskLine()` makes the text say "המחיר בפנייה"; an ad at ₪1 (`SYMBOLIC`) is never a price gap. The real price stays the default. **Groups (stage 9)**, `lib/market-groups.js` + `src/MarketGroups.jsx`: a manager marks the Facebook groups a
property may go to (`mkg:<pid>` = { groups, auto, posted }; the account's groups, as the agent read them in Facebook's own "List to more places" window = `mkt_groups`, known by name because the window shows no ids).
Job kind `groups` (agent version 6+): up to `PASS` = 5 groups a pass, one pass a day for the whole account, never inside the hour after an ad went up, and a property rests 30 days in a group; `auto` queues a pass
after every verified repost or publish, which waits until the new ad is read as active. `suggest()` ranks by place, deal and kind of property; names that say "no brokers" can't be chosen, and a group whose rules the agent
read as forbidding is `blocked` for every property. What wasn't verified rests too, so nothing is posted twice on a guess. It is outside the ads' daily cap (`uncapped()`). Don't raise PASS or spread a pass to hide it:
few and relevant is the point. **The autopilot (stage 10)**, `lib/market-pilot.js` (tested) + `src/MarketPilot.jsx`, the office: "like an autopilot that bumps the ads again and again, and every action clear". One row `mkt_pilot`
= { on, every 7 | 10 | 14, relist, pids, at, by }, set by managers through `market-refresh-settings { pilot }`. `pilotPlan()` gives every running ad of the chosen properties a turn, longest wait first, `PER_DAY` = 2, never two ads of one
property on a day, and says why an ad has none; the same function draws the preview before it is switched on. `fly()` (from `tick()`, 08:00-19:00) makes ordinary `manual` jobs marked `pilot`, after people's own requests and under the same cap, gap, sync
check and stop. Facebook's Renew comes first; `repost` only with `relist` (its own confirmation), for an ad of 14+ days that is weak or wasn't offered a renewal, or with another price, and never for one that is `good`. A failure twice in a row, pending, in review or
deleted on request = no turn. Don't shorten the rhythm: high frequency is what Meta calls spam. It took the place of "חידוש קבוע" on the screen (`MarketRefresh.jsx` is gone; its plans still work on the server, and none was in use). Still one open ad a property. Every job carries its `account`; the agent checks Chrome is signed in to it. One computer is paired
at a time and the daily cap is shared, so a second Facebook account needs a Chrome of its own, which isn't built yet.
**Another main photo for a weak ad (stage 11)**, `lib/market-cover.js` (tested), job kind `cover` (agent version 7+), `mkt_pilot.cover`, only through the autopilot and only while a manager ticked it. Inside the
running ad, the agent drags another photo **the ad already has** to the first place in Facebook's edit form (`/marketplace/edit/?listing_id=<lid>`, checked 2026-12-16): no upload, no new ad, the clicks and chats stay. `nextCover()`: advice `weak`, an
ad of 7+ days, once in `COVER_DAYS` = 14; never a `good` ad, never one that Facebook reviews, refused or holds, and never to get a duplicate past a check. `covers` on the ad's row = `{ day, from, to, back, before }`;
`coverResult()` compares clicks a day before with days that lie wholly after the change: 20% fewer → the earlier photo goes back, otherwise it stays; not measured → no further change. It comes before replacing a weak ad,
uses the same cap, gap, sync check and stop, and doesn't move the ad's renewal. `coverLine()` says the result on the ad's window.
**Personal ads can be opened and bumped (2026-12-17 — the office: "let me open personal ads too and bump them"):** the full table's
"פריטים אישיים" rows have "פתיחה" (the ad on Facebook, `adUrl()`) and, on a running ad, "הקפצה" = Facebook's own Renew through the same
queue (`market-refresh-now { kind: 'renew', items: [{ pid: '', ref }] }`, managers only). `personalProblem()` (`lib/market-now.js`, tested in
`lib/market-now.test.mjs`): only `renew` (no relist, repost, delete or schedule for a personal ad), only a running ad seen in the last 3 days,
one open request per ad; it uses the day's cap and the hour between two like any renewal. The office computer gets `personal: true` and the
ad's own facts as `property` (`personalFacts()`: type "פריט אישי", its price — `agent/README.md` says to compare only title, date and price).
The queue and the schedule name it "פריט אישי". QA: the scratchpad's `mrep/qa-personal.cjs` (`PHONE=1`).
**The schedule, clear at a glance (2026-12-20 — the office: "it isn't clear which ads wait in the queue, which succeeded and which failed; I want to schedule new ads every day or two and see when each one last went up and when it goes up next"):** the "לוח זמנים" tab is `src/MarketPlan.jsx` (MarketAds hands it its cards, queue order, `Dialog`, `notes` and `dialogs`). Three counters (waiting in the queue · succeeded · failed or not done, the last 14 days; `outcome()` turns a closed job into ok / bad / cancel), **"כל המודעות"**: one row per ad (or a property on the market with none): when it last went up (`starts()` of `lib/market-since.js`, or a verified publish / repost / renew), its state on Facebook (and how many open ads the property has), its last action with the result and the reason, and what comes next (a decision waiting for the office first, then its place in the queue and when, else the autopilot's day, else "לא מתוזמן" + "תזמון"); then the queue by day (jobs in `approval` in their own group, "מחכה להחלטה שלכם"), and what was done (the last 40, filtered by result, each with its note). **"תזמון סדרה"**: tick properties (the ad that went up longest ago first, one per property), a start day, every 1 / 2 / 3 / 4 / 7 days, an hour, and repost or renew for an ad that exists (publish when there is none) → one `market-refresh-now` per property, each with its own `at`; the server's own rules (`problem()`, the cap, the hour between two, the sync check) still decide, and what was refused is said with its reason. It warns when a property already has two open ads (Facebook blocked such reposts as duplicates on 2026-12-19 and 2026-12-20). Nothing changes on the server side.
**One open ad a property, and the ad editor's photos by drag (2026-12-20 — the office: "let me rearrange the photos and drag them"; Facebook held back reposts of Ramchal 6 and Nesher 9 as duplicates because each property had another open ad):** `problem('repost')` (`lib/market-now.js`, tested) refuses a repost while the property has another open ad (`twinsOf()` — active or pending, rejected included) that isn't already being deleted → `TWIN_WHY`. **"מחיקת הכפולה והעלאה מחדש"** (`Dedupe` in `src/MarketAds.jsx`: on a card / the ad's window when the property has 2+ open ads, a group in "מה כדאי לעשות עכשיו", the schedule tab's row): pick the ad that stays (default the one with the most clicks), the others are listed and confirmed as deleted for good, and "אחרי המחיקה, להעלות מחדש" → `POST market-refresh-now { dedupe: true, pid, keep, drop: [refs ≤ 5], repost, sure, ad, symbolic }` → `dedupe()` (`lib/market-refresh-server.js`): `remove` jobs for the duplicates, then a `repost` of the one that stays with `after` = their ids. The agent takes it only when `afterState()` says go (every deletion done and not `untouched`); while one is open it waits ("ממתינה שהמודעה הכפולה תימחק קודם"), and when one ended any other way (failed, closed by a person) it is cancelled. **"עריכה והעלאה מחדש" on such an ad** shows the same block (`Twins`) and its save needs the deletion confirmed, then sends the same `dedupe` request with the edited text and photos. **The editor's photos** are `src/MarketPhotoOrder.jsx` (@dnd-kit: drag with the mouse, hold on a phone, Space + arrows on the keyboard, or each tile's ‹ › / main / ✕; the property's other photos added by a click, ≤ 10). Changing the order is ordinary editing — never a way past Facebook's duplicate check (the agent's own rules forbid it, and the duplicate is deleted first).
**The photo order everywhere (2026-12-20 — the office: "let me arrange the photos in a new ad too, and in the ads I upload again and
refresh"):** a property has one Marketplace photo order = the Marketing Center's `fb_market` photo choice (`doc.media`). `marketWrite()` (the
cloud's text for every new ad, repost, autopilot job and series) takes it before the category ranking. `POST market-photos { pid, photos }`
(managers, `Renew.setPhotos()`) saves it and moves the photos of the property's waiting publish / repost requests that already have a pack;
`{ pid }` alone reads the order in use (`deps.photosOf`). The screen: "סדר התמונות לנכס" in an ad's window (also while a request is open —
`PhotosDlg`), "סידור התמונות מחדש" in the "העלאה מחדש" window for one ad (the cloud draft + `PhotoOrder`, sent as the job's `ad`), and
"לשמור את הסדר הזה לנכס" (on by default) in both that window and "מודעה חדשה" / "עריכה והעלאה מחדש". Facebook's Renew keeps the ad's own
photos — the renew window says so (changing them = an upload again).
**Rule one: a main photo no other ad has (2026-12-20 — the office: "you must change the main photo and make sure it isn't in any other ad;
that is rule number one before you publish or put in the queue"):** `mainsInUse()` / `freshMain()` (`lib/market-now.js`, tested in
`lib/market-main.test.mjs` and `market-now.test.mjs`): the main photos of every open request in the queue, of the property's ads of the last
`MAIN_DAYS` (60) days, the `covers` of its open ads, and — for an open ad the system never posted — the property's first photo. The first unused
photo moves to the front; none left → refused ("צריך להוסיף לנכס תמונה חדשה"). Applied where an order is set: `ask()` (a person's own ad —
`rotated` in the answer, the screen says so), `prepare()` (the cloud's pack; none free → the request waits in `approval`), `setPhotos()` (waiting
packs), `draft()` (`used`, `photos` already rotated) and once more when the computer takes the job (`next`: a job without a pack gets `order`;
`mainPhoto` is kept on the job). `PhotoOrder` marks "ראשית במודעה אחרת" and offers "להחליף עכשיו". It never replaces the one-open-ad rule
(`TWIN_WHY`): the old ad is still deleted before a new one goes up. The agent (`agent/README.md`) puts exactly `order[0]` first.
**Editing a request in the queue (2026-12-20 — the office: "let me edit every ad, it's a must: the text, the photos"):** "עריכת המודעה" on a
waiting new ad / repost (the ad's card) and "עריכה" in the schedule's queue → `EditJob` (title, text, `PhotoOrder` with `used`, "לשמור את הסדר
לנכס") → `POST market-job-edit { id, ad }` (managers, `Renew.editJob()`, tested): `cleanAd()` + rule one, `editedBy` / `editedAt` on the job;
refused once the computer took it. A request held because no main photo was free ("החלפת תמונות") goes back to the queue once it has one.
**Editing an ad that runs (2026-12-20, the same request):** job kind `edit` (agent version 9+, outside the cap like `price`): "עריכת המודעה" on
a running ad's card and "עריכה בפייסבוק" in its window → `EditLive` (tick what changes: title · text — the whole description is replaced, ₪1
keeps `ASK_LINE` · photos, with `PhotoOrder` and "לשמור את הסדר לנכס") → `market-refresh-now { kind: 'edit', items: [one], edit }` →
`cleanEdit()` (only what really changed; the property's own photos) + rule one against the OTHER ads (`ask()`), refused for an ad that isn't
live or has no `lid`. The computer edits inside Facebook's own form (`agent/README.md` § `edit`) and reports `edited`; `manualDone` writes the
new title and the new main photo (a `covers` entry, `edit: true`) on the ad's row, so rule one knows it.
**The calendar (2026-12-20 — the office: "a calendar where I see when every ad went up and when every future ad is scheduled"):** "לוח זמנים" has "רשימה | לוח שנה" (`localStorage.afik_mk_plan_view`); the calendar is `src/MarketCalendar.jsx`, drawn from what the tab already has (no new API): a month (Sunday first, today marked, ‹ › and "היום") whose days carry chips — an ad that went up (`starts()`: new · renewed), an action that failed, an ad deleted, and, outlined with the expected time, what the queue will do and the autopilot's days; a chip shows the street (the full name in its tooltip); a click opens the ad; the month's counts are filter chips (עלו · חודשו · מתוזמנות · בטייס האוטומטי · נכשלו · נמחקו — a tap hides / shows that kind); today is a filled number on a tinted day, Saturday a tinted column, past plans fade. On a phone (≤ 760 px) the month is a list of day cards (the date on the side, each event with its photo, name, title and a status tag or its time). History is the last 40 closed jobs the server keeps. **Move, see, edit from the calendar (the same day — "let me reschedule, drag inside the calendar, hover or click to see the ad and edit it and change the photos"):** a mouse resting on an event shows the ad (`Peek`: the photo — a waiting request's own first photo and count —, the title and text it will go up with, price, clicks, who asked); a click pins it with its actions (פתיחת המודעה = the ad's window, with its edit and photo order; טקסט ותמונות = `EditJob` for a waiting publish / repost; יום ושעה אחרים; ביטול הבקשה; for a past event תזמון העלאה, or מחיקת הכפולה when the property has two open ads; a pilot day: לקבוע יום אחר); a phone gets it as a bottom sheet. A waiting request is dragged to another day with @dnd-kit (`MouseSensor`, 6 px, so a click still opens the card; a ghost in `DragOverlay`; only today and later accept it) and keeps its hour (a time already past today = now). Both go through `POST market-refresh-action { op: 'job', id, do: 'move', at: { day, hour } }` → `act()` (`lib/market-refresh-server.js`, tested): only a `waiting` request that the computer didn't take, `dueOf()` checks the time, only `due` changes (plus `movedBy` / `movedAt` and a log line) — the cap, the hour between two, the duplicate rule and an `after` deletion still decide when it runs. A toast at the bottom says the new time with "ביטול ההזזה" (moves it back while the old time is still ahead).
**Sorting, the queue and personal items (2026-12-21 — the office: "edit ads from several places; see and filter the newest, the oldest and the most clicked; a section only for personal items; which posts are in the queue and when each goes up"):** "המודעות שלי" sorts by עלו לאחרונה · הוותיקות · הכי הרבה / מעט לחיצות (since the ad last went up — `upOf()` / `clicksOf()` in `src/MarketAds.jsx`: the clicks-since row, else Facebook's 14 days) · per day · what needs care · the queue, and filters by "מתי עלתה" (this week · 1–2 weeks · 2–4 weeks · older · no ad). A snapshot row on top names the newest, the oldest, the most and the fewest clicked running ad (a click opens it; "כל המודעות לפי זה" sorts by it), and every card says "עלתה לפני N ימים". **Edit:** a running ad's card has "עריכת המודעה" (the Facebook edit through the queue); the ad's window, the queue rows ("עריכה" on a waiting publish / repost), the schedule tab and the calendar open it too, and the full table's "פתיחה ועריכה" opens the ad's window in "המודעות שלי" (`focus` prop). **The queue** ("בתור: מה עולה ומתי") lists every request in order (8, then "להציג את כל N") with its date and hour, "בעוד 3 שעות", who asked, and עריכה / ביטול in place. **"פריטים אישיים"** (`src/MarketPersonal.jsx`, its own tab): the account's ads that aren't real estate — counts, search, state / queue filters, sorts, a card each (when it went up, clicks in 14 days, a queued or recent bump), "הקפצה עכשיו" / "הקפצה בתאריך" (`market-refresh-now { kind: 'renew', items: [{ pid: '', ref }], at }` — the same queue and daily cap), "עריכה בפייסבוק" (a link to Facebook's own edit form: the system never edits a personal ad's text or photos) and "זה בעצם נדל"ן של העסק". They stay out of the real-estate numbers and the autopilot.
**Every ad's own photo, and a queue you can read (2026-12-21 — the office: "why don't I see the photos of the personal items; improve how the queued ads look; let me edit every ad and its photo order"):** the sync never kept a photo of a Facebook ad. Now the agent also saves `pics.txt` (`<Boost id>\t<photo address>` from "Your listings", `agent/README.md` step 3; `parsePics()` in `agent/market-agent.mjs`), and `keepPics()` (`lib/market-sync-server.js`, tested in `lib/market-pics.test.mjs`) copies each ad's first photo once into `property-media/market/<account>/<key>-<file>.jpg` (600 px JPEG through wsrv, a year's cache; ≤ 20 a sync): Facebook's addresses are signed and expire in days, so the row keeps `thumb` (ours) and `thumbKey` (the photo's file name, `picKey()` — the same photo is never copied twice) and never the signed address. A sold item has no Boost button and gets no photo. The personal-items cards show it on top (else "התמונה תופיע אחרי הסנכרון הבא"), and a real-estate card whose property has no photo uses it. **The queue** ("בתור: מה עולה ומתי") is one row per request with a large photo, the kind and who asked, the property, the title and the start of the text that will go up, and the photos in their order (+N); "טקסט ותמונות" edits a waiting upload (`EditJob`: title, text, photo order by drag) — every waiting publish / repost, the autopilot's and the schedule's too (the screen used to allow only people's own; `editJob()` on the server always allowed them; also in "לוח זמנים" and the calendar); a renewal row has "עריכת המודעה" (the edit of the running ad, `edit` job) and a personal item "עריכה בפייסבוק". `problem()` (`lib/market-now.js`) lets an `edit` wait beside a `renew` of the same ad (Renew keeps the text and photos); any other second request on one ad is still refused. **"התור לתזמון" — the schedule tab opens on the queue (2026-12-22 — the office: "easy to see which posts wait in the queue; a calendar with dates and drag; an orderly list with filters, editing and changing the photos"):** `src/MarketQueue.jsx` (`queueRows()`): one row per waiting request, grouped by day in run order — decisions waiting for the office first, the autopilot's planned days last (dashed, "עוד לא בתור") — with the photos in the order they go up (`pack.photos`, else the property's), the title and text, the time, "בעוד…", the place in the queue and who asked. Filters (`FilterBar`, `sessionStorage` `afik_mk_filter_v1:queue`): מתי · פעולה · מצב · מי ביקש · עיר + search + sort, and quick chips (הכול · היום · מחר · השבוע · מחכות להחלטה). In the row: "טקסט ותמונות" (`EditJob`), "שינוי מועד" (inline: היום / מחר / מחרתיים / בעוד שבוע, a date and a half-hour → `market-refresh-action { do: 'move' }`, the same as the calendar's drag), "עריכת המודעה" for a renewal of a live ad, "לקבוע יום אחר" for an autopilot day, open, cancel. The view switch is התור לתזמון · לוח שנה · כל המודעות (`localStorage.afik_mk_plan_view2`, default the queue; the old queue section of the list view is gone). The calendar got "רק מה שמתוזמן", a small photo on every scheduled chip, and a side list "בתור לתזמון" (≥ 1181 px beside the month, under it on a laptop, hidden on a phone — the day list is there) whose items drag onto a day like the chips. QA: a sample-data page (`MarketTab` with a mocked `fetch`) at 1009 / 1440 / 375 px. **"מה עולה ומתי", the first tab (2026-12-23 — the office: "easy to understand which properties we publish, which goes up and when; show the photos and our personal items"):** `src/MarketNow.jsx`, rendered by `MarketAds` (`view="now"`) so it uses the same windows; rules in `lib/market-lineup.js` (tested): `lineup()` = one row per PROPERTY (two open ads are one row, dated by the newest running one), `upcoming()` = only what goes up (`publish` / `repost` / `renew`), with the photo it goes up with, `personalItems()` = open first, sold apart. An edit, a price or a deletion never counts as "going up". The same day: the three counters left the schedule tab (the queue says it), the autopilot's offer moved down while it is off, sold personal items fold, and `WhenPicker` replaced the last browser date input. **Next up, a week calendar, the clicks (2026-12-22 — the office: "let me see which posts are next, everything in a calendar to drag with editing of each post, and sort out the statistics and clicks"):** the queue view opens with a "הבא בתור" card (`.mq-next` in `src/MarketQueue.jsx`: the next request — or the one running —, its photo, title, kind, who asked, the time with "בעוד…", "שינוי מועד", and "אחריו:" the next three). The calendar (`src/MarketCalendar.jsx`) has "שבוע | חודש" (`localStorage.afik_mk_cal_mode`, default the week): seven day columns of post cards (photo, time or status, `#pos`, name, title), dragged between days like the chips and opened for edit with a click (the same `Peek`); four columns under 1180 px, the day list on a phone. **"לחיצות"** (`src/MarketClicks.jsx`, top of "נתונים"): how fresh the numbers are — the 14-day clicks come with every read of the list, the per-ad 7 / 30 days, saves and shares only when the agent opens each ad (about weekly: on 2026-12-22 the oldest per-ad read was 6 days old) — with "לקרוא הכול עכשיו" (`market-action { op: 'request' }`), four numbers (14-day clicks of the running ads, average per ad, the account's 7-day insights, the best per day) and every running real-estate ad ranked as a row with a bar (amber when weak), clicks a day since it went up and 30-day saves; a row opens the ad. **Back in the queue, and one "when" picker (2026-12-22 — the office: "let me put the ad and the request back in the queue, move it, and know whether it is already scheduled for a day and hour"; "the calendar must fit our system and look modern"):** a request that stopped midway (`approval` — e.g. the photo upload failed and nothing was published) can be edited and returned to the queue: `editJob()` (`lib/market-refresh-server.js`, tested in `lib/market-now.test.mjs`) takes `requeue` + `sure` (the person checked Facebook: no new ad went up, the old one is still there) and an optional `at { day, hour }`, refuses while the property has another open request or two open ads (`TWIN_WHY`), and resets the request to `waiting` with a log line. The edit window (`EditJob` in `src/MarketAds.jsx`) says where the request stands ("בתור, מתוזמנת ל…" / "לא בתור, נעצרה"), offers "שינוי יום ושעה" (waiting) or "בביקור הבא / ביום ושעה שאבחר" + the check (stopped), and its button names the time; the queue row of a stopped upload reads "עריכה והחזרה לתור". **`src/MarketWhen.jsx` `WhenPicker`** replaces every browser date input of the Marketplace screen (the queue's date change, the edit window, the schedule / repost windows, series scheduling, the calendar card — `compact`): quick days, the admin's `MonthCalendar` (today → 90 days), half-hour chips over the office computer's hours (past ones off today) and one line "תעלה ביום רביעי, 30.12 בשעה 10:00 · בעוד 8 ימים". **Every card has its photo (2026-12-21 — the office: "the personal items still show no photos"):** only ads with a Boost button (18 of 38) got one — sold, pending and out-of-stock cards have none. `pics.txt` is now one line per card in the page's order (`<Boost id or ->`, title, price line, photo) and `attachPics()` (`agent/market-agent.mjs`, tested) ties each to its ad by the Boost id, else the next unused card with the same title and price. A sync copies ≤ 20 photos; the next one copies the rest. The scheduled agent's copies (`~/.claude/scheduled-tasks/afik-marketplace-agent/market-agent.mjs`, `sync-guide.md`) are this folder's `agent/market-agent.mjs` and `agent/README.md` — copy both after changing them.
**A calmer card (2026-12-21 — the office: "improve the whole Marketplace tab's UI / UX, as clear and easy as possible"):** an ad card had up to eight equal buttons; now it has one main action (העלאה מחדש, or יצירת מודעה / מחיקת המודעה), "עריכה" when the ad runs, and **"⋯ עוד"** (`More` in `src/MarketAds.jsx`: a portal menu with a fixed position — cards clip —, opened from the button's edge with a 150 ms ease-out fade and scale from .97 (a fade only under reduced motion), focus on its first item, ↑ ↓ Home End, Esc returns the focus, it follows the page on scroll): תזמון העלאה מחדש · קביעת מחיר · פרסום בקבוצות (with the groups line) · תבניות תשובה · כותרת חדשה · וואטסאפ ביזנס · פתיחה בפייסבוק · כל התמונות והנתונים. A card whose request waits keeps only its job line and "⋯". No bare "?" anywhere: an ad without a clicks number says "עוד אין נתון לחיצות. יופיע אחרי הסנכרון הבא", the "לחיצות חדשות" counter says "עוד אין", the snapshot says "אין עדיין נתון". The second green dot next to the title is gone (the "רצה" badge says it). Buttons never wrap (a card under 300 px drops their icons — a container query). The queue shows the next 3 (then "להציג את כל N"), the tabs carry a count (פריטים אישיים, לידים), and the autopilot card is tighter on a phone.
**One price, and a whole sync (stage 12, 2026-12-16)**, `lib/market-price.js` (tested) + `src/MarketPrice.jsx`, the office: "let me set the price, everything has to be aligned". "קביעת מחיר" on an ad's card → `POST market-price { pid, price, sure }`
(managers; a change over 30% needs `sure`: a digit too few is the usual slip) → `marketPrice()` in `api/meta.js` writes the record, Render's copy, the intake row and the site, and `setPrice()` queues a job of kind `price` (agent version 8+, outside the cap) for every
open ad with another price: the agent changes only the price inside the running ad. ₪1 is never touched, and a price hidden on the site by choice is refused in words. A job that stopped before touching the ad (`untouched()`: mismatch, not found) can only be
closed, never marked as done. **The sync:** `every` = 4 reads the list at each of the agent's three visits, and the statistics and chats once a day (`statsDue()`, `statsAt`; `market-agent-beat` answers `stats`). `build()` compares the running ads with Facebook's own
"<n> active listings": fewer = not a full read. An ad Facebook held back as a duplicate is `rejected`, not running.

**Replies and new titles per ad, a green dot on a running ad (2026-12-16 — the office: "10–15 templates per ad to get back to people with details, each
editable, copyable, with a preview"; "when an ad doesn't work, let me edit only the title and get new options that bring clicks"; "a green circle when the ad
is running"):** rules `lib/market-replies.js` (tested in `lib/market-replies.test.mjs`), screen `src/MarketCopy.jsx` (its own CSS, so the table tab can open it
too). Every property in `GET market` carries `facts` = `adFacts(p)` (deal, kind, city, neighborhood, street only when not hidden, price, rooms, built area,
balcony, garden, plot, floor of floors, parking, entry, condition, amenities). **"תבניות תשובה"** (a button on every ad card in "המודעות שלי", and in the full
table instead of the old one-text copy): 15 templates (`REPLIES`: first reply, every detail, the price, still available, a visit, the phone, where, photos, is
the price flexible, entry, parking and features, no answer, after a visit, no longer available, a broker), Hebrew + English, filled by `replyCtx()` +
`renderReply()` from the record when the window opens (a `[[ … ]]` part drops when a fact is missing; ₪1 by choice never shows a price; a hidden address
never shows; the ad's own tracking link, `?lang=en` in English). The window: the list, a Messenger-style preview, "עריכה לשליחה הזו בלבד", "העתקה", "עריכת
התבנית לכל המודעות" (placeholder chips, live preview with this property, save / restore the original / remove) and "+ תבנית חדשה" — the office's edits in
`app_settings.market_replies` (`GET / POST market-replies { ops }`, `applyReplyOps()`: built-in overrides, own `r_…` ids, ≤ 40). **"כותרת חדשה"**: the title with
a live check (`titleCheck()`: ≤ 100 characters, says "למכירה" / "להשכרה" and not the other, no number the record lacks, no cliché), a Marketplace-style
preview, "רעיונות מהפרטים של הנכס" (`titleIdeas()`: up to 8 from the facts only, each with why it may draw clicks), "עוד רעיונות עם AI" (`POST market-titles { pid,
ref }` → Claude `claude-sonnet-5-5`, effort low, feature `market-titles`, a person's click: the facts, the current title and its clicks, our titles by clicks a day;
`cleanTitles()` drops a title with an invented number or one too long) and "כותרות שעבדו אצלנו" (`workedTitles()`: Facebook's 14-day clicks over the days the ad
is up, ≥ 3 days). The chosen title: **"העלאה מחדש עם הכותרת הזו"** opens the existing repost window (`Write` takes `title`) with the cloud draft's text and photos
— the agent's own repost, nothing new on the office's computer — or "העתקה" and Facebook's own Edit (keeps the ad's clicks, no new place at the top). The card's
title row has a green dot (`.ma-live`) when the ad is running (`adState() === 'live'`). QA: the scratchpad's `mrep/qa.cjs` (`PHONE=1`, `DARK=1`; data from
`mrep/fixture.mjs` through the real engines).

**What goes first, and smart filters on every tab (2026-12-16 — the office: "let me filter and see which ads go up first in the queue; a UI where
it is easy to understand what comes before what, with smart filters in all the tabs"):** rules `lib/market-filter.js` (tested in
`lib/market-filter.test.mjs`), bar `src/MarketFilters.jsx`. **The queue's order** = `queueOrder(jobs, eta)`: what runs now first, then by the
expected time (the server's forecast, else the job's own time), then a person's request before the autopilot before the schedule (the
server's `rank`), then the oldest — numbered from 1. "המודעות שלי" opens with **"התור: מה יתבצע קודם"** (1, 2, 3… with the photo, the action,
the property, "צפוי היום ב-13:15" / "מתבצע עכשיו" and who asked; a click opens the ad; "לוח הזמנים המלא"), every card in the queue carries
"#2 בתור" on its photo, and the status chip "בתור" (or the sort "לפי סדר התור") lists the ads in that order. "לוח זמנים" numbers every line
the same way and says who asked. **One filter bar** (`FilterBar`): a search (every word in any order, quotes / dashes / final letters forgiven
— `matchText()`), a dropdown per field with live counts (each field counted with the others applied, so a choice never shows nothing —
`facets()`), the chosen values as removable pills, "ניקוי כל הסינונים", "מוצגים X מתוך Y" and a sort; kept for the session
(`sessionStorage.afik_mk_filter_v1:<tab>`). Fields: the ads — עיר · עסקה · בתור (the queued action) · ביצועים (weak / ok / good / early / no
numbers / no ad); the schedule — פעולה · מי ביקש · עיר; the numbers — עיר · עסקה · מודעות · קליקים · לידים; the leads — מתי · איך שויך · שלב
· איכות · נכס; the full table — נכס · מצב · קישור מעקב · לידים, with sorts (newest, most / fewest clicks, price, property). On a phone a
dropdown opens as a sheet above the bottom bar. QA: the scratchpad's `mrep/qa-filter.cjs` (`PHONE=1`, `DARK=1`; data from `mrep/fixture.mjs`
with three real queued jobs).

**Every ad goes up again in its turn, with new words and another main photo (stage 13, 2026-12-27 — the office: "every ad is refreshed every few days and goes up again with
different wording and photos; the prices are exactly what we set"):** `mkt_pilot.fresh` ("העלאה מחדש" in the autopilot's window; off until a manager ticks the deletion again)
makes every turn a `repost`, also for an ad that does well; `words` = new wording. **Words:** `lib/market-words.js` (tested) + `freshAd()` in `lib/marketing-server.js` (Sonnet 5.5,
feature `market-words`): the record's facts from another side each time, refused on any number or price the record doesn't have, or on words used before; then `turnWords()`
(no AI). Before this every repost took the same saved `fb_market` text. **Photos:** `pickMain()`: an unused main photo, and when all were used in 60 days the one that waited longest,
never the last one (it used to stop with "add a new photo"). **The price lock:** `pack.price` = the price the words were written with; `lockPrice()` when the computer takes the job.
₪1 survives a republish (`wasSymbolic()`). **Queue:** the pilot's uploads of tomorrow enter today, so a person can edit them; they count on their due day. `settle()` closes the pilot's own
unclear uploads after a later whole sync. **The brake:** `heldBack()`: Facebook held 2 of the ads that went up since the pilot was set → renewals only, and the screen says so. New words
are for readers, never a way past the duplicate check: a held ad waits for a person.
**The words are written before the turn (same day):** `prepare()` also runs when the computer asks for work (every 5 minutes) and after the pilot is saved, soonest first; `numberCheck()` knows the entry date in
a reader's form (kept `2026-09-20`, written 20.09.2026): it read as an invented number, so most properties fell back to the no-AI wording.
**Found on the live queue the same day:** land without rooms or a street is tied to its ad by city + dunams / m² (`matcher()`: an active Hadera ad was "not assigned", so a second one was queued); a town
field that holds the neighbourhood's name counts as a missing town (`missing()`: "אור ים" isn't on Facebook's list and the upload failed there); the sign-in note has the steps and the command (`ConnectSteps`).
**Why nothing went up for three days, and what holds now (2026-12-30 — the office: "go over the code, we haven't uploaded ads for days"):** every upload the doorbell started went silent after the go-ahead, while every upload in a
scheduled visit succeeded; a silent one stayed "approval" for good (no `endedAt`, so `settle()` never matched it), blocked its property, and counted twice against the day's cap. So: **uploads (`UPLOADS`: publish, repost) are handed only to a visit**
(`beat` writes `market_visit`; `BELL` jobs never include them; `forecast()` puts them at `VISITS` only); **every unclear upload is settled after a later whole sync** (`tick()`: on Facebook → done, else back to the queue, cancelled when another upload of the
property waits, failed after `TRIES_MAX` = 2); the queue's clock is `hourly()` (once per 50 minutes, from any tick or from the computer's own question, no longer "the first quarter of an hour"); `aim()` moves a request to the ad that replaced its ad.
Tests `lib/market-stall.test.mjs`. **Live state without a browser:** the Lead tick workflow's `ads` = `market:<RSA public key>` → `health()` sealed (`lib/seal.js`; the log is public). Why the doorbell's run dies midway is unknown: its log is on the office's computer (`~/.afik/queue-watch.log`).
**"המודעות" — one main tab (2026-12-30 — the office: "see clearly which ads are active, which are in the queue, schedule easily, when an ad went up last and when it goes up again"):** it replaces the older descriptions of the first two tabs ("מה עולה ומתי" and the
cards) and of "כל המודעות" in the schedule: they told the same thing three times with three counts. Five tabs, kept in the address (`?view=`): המודעות · לוח זמנים (queue, calendar, series) · פריטים אישיים · ביצועים (numbers / leads / full table) · חיבור והגדרות.
`src/MarketNow.jsx`: one sentence (how many are active, what is next and when) · **the week's board**, 7 days × the three moments a day an upload can really happen (09:15 · 13:15 · 17:15, `moments()`), where a free moment is a button that asks which ad (`PickFor`; days as a list ≤ 1040 px) · **a row
per ad** (`ledger()`): פעילה or not in words with a dot, עלתה לאחרונה, תעלה שוב (a request, the autopilot's day, or why there is none), clicks, one action, "⋯" for the rest; grouped צריך אתכם · עם מועד הבא · פעילות בלי מועד · לא באוויר. `src/MarketSchedule.jsx` = the panel that opens under
the row (repost with its deletion warning or renew, 14 days, the three hours, any other time) and a toast with "ביטול התזמון". Rules in `lib/market-lineup.js` (tested). The windows stay in `src/MarketAds.jsx`. QA: the scratchpad's `mk3/act.mjs` (60 checks, the real engines over a table in memory) and `mk3/shots.mjs`.
**Moved by hand (2026-12-30, the same day, the apple-design pass):** the top of "המודעות" is one panel: three numbers (active · with a next time · waiting for you; a click filters the list) and the next ad with its photo and time. On the board a scheduled ad is **dragged to a free
moment** (@dnd-kit; 6 px with a mouse so a click still opens it, 220 ms with a finger): it stands there at once, `market-refresh-action { do: 'move' }` saves it, a refusal puts it back with the reason, and "ביטול ההזזה" returns it; an autopilot turn that is dragged becomes a request.
Under "עלתה לאחרונה" and "תעלה שוב" a thin line shows how much of the wait is behind us (dashed = no next time). On a phone the scheduling windows are `src/MarketSheet.jsx`: a sheet that follows the finger 1:1, can be caught midway and leaves at the flick's speed, on the small spring of
`src/lib/spring.js` (tested; no animation library). Reduced motion and reduced transparency are honoured. QA: the scratchpad's `mk3/gest.mjs` (31 gesture checks; the drop is decided by the pointer, `pointerWithin`: by overlap, an ad let go on a taken moment slid to its neighbour) with `mk3/act.mjs`.
**Checked against the office's own queue (2026-12-30):** sample data hid six wrong lines, so look at this screen with the live state before calling it done: `mk3/live2.mjs` in the scratchpad draws it from the unsealed `health()`. What it found: "you asked for today, 05:18" about autopilot turns nobody asked for
(`delayWhy()` explains only a time a person chose, and says that uploads go up in the three visits); the computer's note with ids and English on the row (`askWhy()` says it in words, the note is a fold in the ad's window); an upload that waits for a deletion a person must decide on was promised a time and took
a place in the day (`heldBy()`: no time, last, in "צריך אתכם"); one property planned twice after its ad was replaced (`pilotPlan()`); the computer "not active" at night, when it rests until 08:00. **A dead end:** a deletion that didn't find its ad could only be closed, which cancelled the upload behind it.
Now a person who looked answers "היא כבר לא קיימת, להמשיך" (`market-refresh-action { do: 'gone' }`, only for `maybeGone()`; a later read of Facebook brings the ad back if it is there) or "היא עוד קיימת, לבטל".
**Nobody took the uploads (2026-12-30, 09:50):** the 09:15 visit read the ads and took nothing; every request had 0 attempts. Until 27.12 each visit ran `next` a minute before its read; since the doorbell works (its sign-in, 27.12) the visits
don't ask, and the fix above had just closed uploads to the doorbell. Now `beat` and `sync` answer with `queue` (`visitHint()`): an upload is due, take it with `next`; the doorbell's own run never gets it. `market_asked` keeps who asked last and the answer, in `health()` with `visit`.
The visit's own instructions (`SKILL.md`) live only on the office's computer. **A change in who takes the queue needs both sides checked: claims (`claimedAt`) next to the visits' times.**
**Skills (2026-12-27):** `amichaiai/marketplace-skill` (MIT, commit fb61526, 13 skills: `mp-*`, `negotiator`) is in `.claude/skills/`, for **personal items only**. It suggests price drops
and negotiates, so it is never used on a property: `afik-marketplace` holds the office's rules, and the price is changed only by a manager on the screen.

### Ads & refresh — Afik Hanahal Marketplace AI, phase 1 (admin "מודעות ופרסום", `/admin-panel/ads`) — 2026-12-15

The office: "an automatic marketing manager inside the CRM: manage every ad, refresh old ones, rotate photos, measure what brings
inquiries; separate the publishing engine from the intelligence". **No browser agent on a logged-in Facebook / Yad2 account** (Meta's
terms, and the page brings the leads) — Marketplace, Yad2 and Google are refreshed by a person with a ready package. Rules
`lib/ads.js` (tested), engine `lib/ads-server.js` (tested with a fake database in `lib/ads-server.test.mjs`), screen `src/AdsTab.jsx`
(also embedded in the Marketing Center's overview for one property). **An ad = one property on one channel** (`fb_market` · `fb_page` ·
`instagram` · `yad2` · `gbp`; the site and WhatsApp messages are not ads), row `app_settings` `mad:<pid>:<platform>`: every version that
went out (text, photos, link, post id, the price at the time, who, refresh / angle), cycle `refreshDays` (0 · 3 · 5 · 7 · 14), `auto`
(API channels only), status live · due · paused · stop · removed, `prepared` (the next version), `insights` (Meta). **Registration is
automatic:** `Mkt.record()` (every publish / manual mark of the Marketing Center and the publishing agent) → `registerPublish()`; the first
list / tick backfills the existing `mkt:<id>:history` once (`mkt_ads_settings.backfilled`). **Tracking links:** `/m/<code>` (`adCode()` =
the property id in base 36 + the channel's letter; `vercel.json` → `api/properties.js?go=` → 302 to `/p/<id>?utm_source…&utm_content=ad-
<code>`, the click counted after the answer in `adclk:<code>` by day, link previews / bots apart — `isBot()`). The Marketing Center's texts
and the agent's use it on channels with a clickable link (`adLink()`: Marketplace, the page, Google, WhatsApp; not Instagram captions or
Yad2). A lead whose `crm_data.origin.utm.utm_content` is `ad-<code>` counts for that ad (`leadsByCode()`). **Clicks (ours), leads (CRM)
and reach / engagement (Meta: page post insights need `read_insights`, Instagram `instagram_manage_insights` — a missing scope is said on
the ad) are separate numbers, never added.** **Refresh:** `refreshDue()` → the tick (`Ads.tick` in `auto-tick`, also `?ads=tick`) prepares
the next version without AI (`nextMedia()`: another main photo, the set changes, no duplicates; `nextAngle()`: an angle the Marketing
Center already wrote that the ad hasn't used, else the main text) and checks it (`refreshChecks()`: stop = sold / rented / hidden / deleted
property, everything paused, another live ad of the same property + channel; approve = the price changed since the last version) — an
`auto` page / Instagram ad with clean checks goes out by itself (`mktPublishDirect()` in `api/meta.js`, the same code as "פרסום עכשיו"),
anything else becomes "due" and the office gets one **text** notice (`dueNotice()`). A sold / hidden property's live ads become "stop" with
a notice. "ניסוח חדש עם AI" (a person's click) writes new angles with Claude (`marketing-angles`). Actions (`POST ads-action { key | keys,
op: settings · pause · resume · prepare · publish · mark · restore, patch, approve, url }`, `POST ads-remove` — a page post is deleted on
Facebook, elsewhere marked removed; the copy stays in `versions`); `GET ads-list[?id=]`; `GET / POST ads-settings { paused, defaultRefresh,
notify }` (managers). **Global pause** (the screen's "השהיית כל פעולות הסוכן"): the tick does nothing and publish / mark are refused.
**Advice** (`recommendations()`, from the numbers only): stop (sold property, ad still up) · hook (reach ≥ 400, CTR < 1 %) · version (the new
version brings < 60 % of the previous one's clicks a day) · leads (≥ 25 clicks in 30 days, no lead) · quiet (5 days, no click) · refresh (a
manual ad 7 days old with no cycle). Filters: הכל · פעילות · לרענון · לא חודשו שבוע · הקלקות בלי פניות · נכס שנמכר / הוסתר · הוסרו. Live
check (counts only): the Lead tick workflow's `ads` input (`check` / `tick`). Not built (phase 2+): Marketplace / Yad2 performance (no
API), automatic A/B between versions, cost per lead of paid campaigns, natural-language commands. QA: the scratchpad's `ads/qa.cjs`
(`PHONE=1`; fixture from the real engine, `ads/fixture.mjs`).

### The WhatsApp Business catalog (2026-12-07 — the office: "make it easy to put the photos and the details of every new property on the site into our WhatsApp Business catalog")

The office line (055-981-1814, the WhatsApp Business app behind Green API) has a catalog, and Green manages it — measured live
with the Lead tick workflow's `wacat` input (a hidden test item, created, edited and deleted): `createProduct { name, description,
price (₪ as a string; read back ×1000), currency, countryCode, isHidden, retailerId, url, imageUrl }` → `{ productId }` — **one
photo per item** (`images` is refused); `editProduct { productId, … }`; `deleteProduct { productIds: [] }`; `getProducts { chatId,
productLimit }` → the newest 10 + `paging` (`after` is refused, so older items can't be read). Rules `lib/wa-catalog.js` (tested):
`catalogItem()` = the title, the price as the Marketing Center's "עם מחיר / בלי מחיר" choice says (`mkt:<id>:settings.showPrice`;
hidden or 0 → no price and "מחיר בפנייה" in the text), the place (no street when the address is hidden), the facts in one line, the
office's description cut on a sentence, "לפרטים ולתיאום ביקור: 055-981-1814", the link `/p/<id>?utm_source=whatsapp&utm_medium=catalog`
and the main photo as a JPEG through wsrv; `retailerId` = `afik-<id>`; `catalogPlan()` → create / update (`itemHash` changed) /
delete (hidden, sold, rented, deleted) / keep. Engine `lib/wa-catalog-server.js`: state `app_settings.wa_catalog` (`installedAt`,
`items { [id]: { productId, hash, status, error, tries, by, linked } }`, `log`), settings `wa_catalog_settings` (`mode: auto | off`,
`notify`), one worker (`wa_catalog_lock`), ≤ 3 changes a run (WhatsApp throttles catalog changes). **A property that goes live after
`installedAt` (its id is its creation time) is added by itself**; one that was on the site before waits for "הוספה לקטלוג" — the
office had made items by hand in the app, and an item whose link is the property's `/p/<id>` / `?p=<id>` or whose name is the
property's title is `linked`: never edited or deleted from here (the card names the item it matched — `linkedTo` — and "זה לא אותו נכס, להוסיף בכל זאת" makes it ours: `unlinked`). Runs: every `auto-tick` / `auto-run` and right after a property is
saved or an intake is published (`POST wa-catalog-kick`, `kickCatalog()` in `lib/asset-kick.js`). An added item sends the office a
**text** notice (never a photo). API (admin): `GET wa-catalog` (every property with its state: in · stale · linked · pending · offer ·
removed · error · off) · `POST wa-catalog { op: add | remove | settings, ids }`. UI `src/WaCatalogCard.jsx`: the Marketing Center's
overview (this property: state, "הוספה לקטלוג עכשיו" / "עדכון עכשיו" / "הסרה מהקטלוג") and the "חיבורים" screen (counts, "נכס חדש
נכנס לבד / רק בלחיצה", the properties already on the site that aren't in it with "הוספת כל ה-N"); the catalog link is
`https://wa.me/c/972559811814`. Live check: the Lead tick workflow's `wacat` = `check` (counts) / `run`. QA: the scratchpad's
`wcat/qa.cjs` and `mkt/qa-cat.cjs`.
**Copy to the shop, publish as a status (2026-12-20 — the office: "let me upload and publish ads to our WhatsApp Business page; make it
easy to copy all the information into the WhatsApp shop"):** `src/WaBizPack.jsx` — "וואטסאפ ביזנס" on every Marketplace ad card, and "העתקה
לחנות ופרסום כסטטוס" on the catalog card (the Marketing Center, the connections list). Tab **חנות**: the item's state (in the shop → its
`wa.me/p/<productId>/972559811814` link; not yet → "הוספה אוטומטית לחנות"), every field ready to copy (name, price — empty when hidden,
description, link, code) + "העתקת הכל", a preview like the shop, the photos (≤ 10, the app's limit) — one tap downloads one, "שמירת כל
התמונות" opens the phone's share sheet ("שמירת תמונות" → the gallery) or a ZIP on a computer —, and the phone's steps (Green puts one photo on
an item; the rest are added by hand). Tab **פרסום כסטטוס**: the caption (`statusCaption()`: the deal + title, place, facts, price as chosen,
phone, link with `utm_medium=status`; ≤ 1024, editable), a 9:16 preview, "פרסום כסטטוס" after a confirm → `POST wa-catalog { op: 'status',
ids, caption, test }` → `postStatus()` (Green `sendMediaStatus`, the main photo as a 1080×1920 JPEG; seen 24 h by whoever saved the office's
number), "בדיקת חיבור" = the same call to one number that isn't on WhatsApp (Green skips it — checks access, publishes to nobody). Rules in
`lib/wa-catalog.js` (tested): `bizPack()`, `statusProblem()` (a property once in 24 h, 3 property statuses a day; tests and failures don't
count), `statusError()` (403 beta → "ask Green API's support to open the status methods"). History `wa_catalog.statusLog` (≤ 40); `GET
wa-catalog?pack=<id>` → `packView()`.
**Every connection proven the same day** (`agenttest=1`): the Facebook page (an unpublished post with 10 photos, read back and
deleted), Instagram (a 10-photo carousel container processed, never published), the site, WhatsApp (a text to the office line, stored);
Meta token never expiring with every scope, Drive, Calendar and GA4 connected; the second page (Danielle Wander) has no Instagram linked.

### Nothing with a photo to the office's own line (2026-12-07 — the office: "don't save photos in our WhatsApp gallery")

The office phone's WhatsApp saves every photo / file it **receives** into the phone's gallery, so anything the system sent there with
media — the templates tab's test send (`sendTest` → the office line by default, with the template's picture), the Marketing Center's
WhatsApp send, a bulk send or chat send that included the office number — landed in the gallery. One guard at the only send point,
`sendText()` (`lib/automations.js`): `officeSafe()` / `isOfficeLine()` (`lib/wa-actions.js`, tested) turn every send to the office line
(`BUSINESS_NOTIFY_CHATID`, 972559811814) into **text only**, with "(בלי תמונה: לקו של המשרד נשלח רק טקסט…)" (`OFFICE_MEDIA_NOTE`);
`chat-forward` refuses the office line as a target. Notices, reminders and the catalog's notice were always text. Photos that **clients**
send to the office line are saved by the phone itself — that is WhatsApp's own setting on the phone (iPhone: Settings → Chats → "Save to
Photos" off; Android: Settings → Chats → "Media visibility" off). Live check (counts only): the Lead tick workflow's `wacat` = `media`
(`auto-tick?officemedia=1`: the photos / files in the office line's chat in the last 30 days, per day, ours vs the phone's).

### Every paid AI call in the owner's AI control center (2026-12-23)

The kurkoos-group admin (`/admin?tab=ai`) lists what each project pays. `recordAiUsage()` also sends each call there (`lib/ai-control.js`,
tested): `POST https://www.kurkoos-group.co.il/api/ai-control` with `AI_CONTROL_SECRET` (Vercel, the same value as in the kurkoos-group
project; missing = nothing is sent), in the background (`waitUntil`, 5 s, errors swallowed), **numbers only**. **A new `feature` needs a line in
`JOBS`** (feature → `AF-*` id, the registry in the kurkoos-group repository; a test fails without it). Also recorded since then: the WhatsApp
bot (`wa-reply`), voice processing (`voice`, it was `other`), transcription (`transcribe`: OpenAI at its token price, outside the Claude caps;
ElevenLabs reports no usage → `transcribe-unmetered`, cost unknown, never 0) and the texts that pass `api/ai/messages.js` (`property-text`).
Not recorded: browser calls straight to the Render backend (`VITE_API_URL`). `features[f].live` = already sent live; `ai_control_unsent:<day>` =
live calls that failed. `node scripts/ai-control-history.mjs [--dry]` sends total − live + unsent per day and feature under a fixed `dedupe`
key, so it can run any number of times.

### What the Claude API costs us — a meter and a daily cap (2026-12-08 — the office: "make sure you aren't eating our API credits")

The Console said $2.40 left. **Every Claude call is metered** (`lib/ai-usage.js`, tested in `lib/ai-usage.test.mjs`): `claudeJson()` takes
`feature` (what it is for) and `auto` (it runs by itself, no person clicked), records the answer's `usage` priced per model (`PRICES`:
Opus 5.5 $4 / $20, Opus 5 $5 / $25, Sonnet 5.5 $2 / $10, Haiku 5.5 $0.10 / $0.50 per million tokens; thinking counts as output; a web
search $0.01) into `app_settings.ai_usage:<Israel date>` (`{ usd, auto, calls, features: { [feature]: { calls, in, out, searches, usd } } }`);
the lead research and the SEO AI check (the SDK directly, with web search) record theirs with `sumUsage()`. **Caps** (`app_settings.ai_budget`
`{ autoUsd, totalUsd }`, default $1 / $4 a day — `cleanBudget()`): once today's automatic spend reaches `autoUsd` every automatic call answers
`code: 'budget'` until tomorrow (WhatsApp lead reading, the callback-time reading, name proofing, automatic marketing drafts, the weekly SEO
check), and at `totalUsd` every call does (a person's click too); a failed read of the row never blocks. Features: `wa-intel` · `callback-time`
· `name-proof` · `marketing-auto` (auto) and `chat-summary` · `lead-analyze` · `lead-research` · `marketing` · `marketing-angles` ·
`doc-extract` · `asset-classify` (a person's click). API: `GET /api/meta/ai-usage?days=14` (admin) · `POST { autoUsd, totalUsd }` (main
admin / office manager). Live check without a browser: the Lead tick workflow's `aiusage` input = days → `auto-tick?aiusage=` (dollars and
counts only). **Where it went, and what changed the same day:** WhatsApp Lead Intelligence read the whole conversation with Opus on
**every** incoming message — now `analysisDue()` (`lib/wa-intel.js`, tested): a first message at once, then at most every 20 minutes
(`READ_COOLDOWN_MS`; messages meanwhile wait, `pending`, and are read together), at most 6 reads a number a day (`READS_PER_DAY`), never
for a number the office set aside, never for a message with nothing to read (`trivialMessage()`: "תודה", "👍", "אוקי"; a voice note / file is
always read); "ניתוח מחדש" from the screen always runs. The automatic marketing drafts rest 6 hours after a failure (`mkt_auto_pause`) —
a failing platform was tried again on every tick. "העשרה" on the leads board (a web-search research + a briefing per lead, ≈ $0.10–0.30
each) used to start every lead without an analysis at once; it now asks, with the cost, and does the newest 10. The lead analysis and
research moved from `claude-opus-5` to `claude-opus-5-5` (the current Opus, cheaper). **The old Meta Cloud API bot** (`api/whatsapp.js`)
answered every customer with Claude by itself and an unauthenticated POST made it call the API: it is off unless `WA_BOT_ENABLED=true`,
and its Meta token was removed from the code (it stays in the public repository's history — revoke it in Meta if it still works). Never
add a Claude call without `feature`, and mark anything that runs without a person's click `auto: true`. **The automatic reads run on Haiku 5.5** (the office chose it, 2026-12-08; $0.10 / $0.50 per million tokens, ~40× less than
Opus): WhatsApp Lead Intelligence (`MODEL` in `lib/wa-intel-server.js`), the callback-time reading (`aiTimeAnalysis()`) and name proofing
(`properHebrewName()`). **The chat summary, the lead analysis and the Marketplace titles run on Sonnet 5.5** ($2 / $10, half of Opus 5.5), and the old
Meta bot (`api/whatsapp.js`, off unless `WA_BOT_ENABLED=true`) on Haiku 5.5 (the office chose it, 2026-12-27); the rest of what a person clicks stays on Opus 5.5. Haiku has no server-side refusal fallback, so `claudeJson()` sends
`fallbacks` / its beta only to the other models. Live check: the Lead tick input `aiusage=haiku` (one tiny call on Haiku, the way the
automatic reads send it).

### Media & cloud backup (admin "מדיה וגיבוי בענן", `/admin-panel/assets`) — 2026-12-06

The office: "every property's photos, videos and documents saved automatically in our Google Drive, and a way to download them all to
the computer". An **asset** = a property on the site (the `properties` table, published or hidden) or a property from the intake form
(`seller_submissions`, not a draft — the seller's originals in the private bucket). `lib/asset-sync.js` (pure, tested with a fake Drive in
`lib/asset-sync.test.mjs`): `assetFromProperty()` / `assetFromIntake()` (photos numbered in the gallery's order, videos, PDFs, the logo;
inline `data:` photos left out; upload prefixes stripped from names), `assetStatus()` / `fileStatus()` / `syncTotals()`, and
`syncAssets(deps, { budgetMs, only, retryFailed })`: each asset gets **`Afik HaNahal / <address · size> / 01 – Property Images ·
05 – Videos · 06 – Documents · 08 – Other Files`** in the office's Drive (made with its first file; renamed when the property's title
changes); every file is copied **once, in its original bytes** (> 4.5 MB through a resumable session — `Drive.uploadResumable`), keyed
by a hash of its URL / storage path; a copy already in the folder (a run that died before saving) is **adopted, never uploaded twice**
(`Drive.findFile`); a failed file is retried by the next runs up to `MAX_TRIES` (5), then only by "ניסיון חוזר"; a file is "in Drive"
only after Drive answered with its id; a 401 stops the run; **nothing is ever deleted in Drive** (the Drive is the backup). State:
`app_settings.asset_sync` (per asset the folder + each file's Drive id, failures, a log of 300). Wiring: `lib/asset-server.js` (the
`properties` table + the submissions, private files downloaded with the service key, signed URLs for the browser) → `GET
/api/meta/assets`, `POST /api/meta/assets-sync { only, retryFailed }` (admin, ~42 s a call; the screen repeats until `done`), and
**`auto-tick` runs it every 15 minutes** (20 s budget) — so a new property / intake form / added photo reaches Drive by itself. Drive is
the documents module's connection (`lib/google-drive.js`, `drive.file` scope — the app sees only what it made; the refresh token in
`app_settings.google_drive`); connecting needs "Google Drive API" enabled in the calendar's Google Cloud project, then "חיבור Google
Drive" (the screen) or the documents settings. **A Drive API that isn't enabled is named** (2026-12-06): Google answers 403 SERVICE_DISABLED to a valid token — `driveErrorInfo()` (`lib/google-drive.js`, tested) reads it, the connection keeps `error` + `errorLink` (the Cloud page that enables it, with the project's number), the OAuth callback runs `Drive.test()` right after consent (the account + the `Afik HaNahal` folder) and says so with an "הפעלת ה-API" button, and the asset screen shows the two steps, the reason with its link and "בדיקת החיבור" (`POST /api/meta/assets-drive-test`). **Downloads** (`src/lib/mediaDownload.js`, tested — the ZIP checked with `unzip`): the
browser fetches the files itself (no function in between) and builds **one ZIP** (stored, UTF-8 names, `<property>/Images · Videos ·
Documents · Other`, Blob parts — never one big array) or, in Chrome / Edge, **writes straight into a folder the user picks**
(`showDirectoryPicker`, each file streamed to disk); one property or many, everything or one kind; a failed file is listed and the rest
still go. **The screen** (`src/AssetLibraryTab.jsx`): Drive connection pill / connect button, KPIs (assets, files, photos, videos,
documents, in Drive, waiting, failed, last backup), the backup panel ("גיבוי עכשיו" with progress, "ניסיון חוזר לקבצים שנכשלו", the
Assets folder in Drive, "הורדת הכל"), search (property, address, file name), filters (באתר · מטופס הקליטה · לא מגובים · עם שגיאות),
cards / list, select several → one ZIP / a folder / only the photos, and each asset's drawer (photos / videos / documents with each
file's Drive state, single download, "התיקייה בדרייב", "גיבוי הנכס עכשיו", the backup history). **"הורדת כל התמונות"** also sits on
the property wizard's media step and the intake card's media tab (`src/MediaDownloadBar.jsx`). Not built (yet): user roles — the admin
has one login, so every admin can do everything; per-photo categories (interior / exterior / renderings); restoring a deleted property
from Drive by itself (the files are there, by hand). QA: the scratchpad's `assets/qa.cjs` (`CONNECTED=1`, `PHONE=1`, `DARK=1`: the
screen, a real ZIP downloaded and tested, the drawer, the history, the bulk bar, the sync calls). In this sandbox a non-ASCII download
name reads "download" unless Chromium runs with `LANG=C.UTF-8` — a real browser keeps the Hebrew name.

**One folder per approved property, the gallery's photos in it (2026-12-06 — the office: "every property that is approved and goes up
to the system: all its media and videos in our Google Drive under the property's name, everything in one folder"):** `buildAssets()`
(`lib/asset-sync.js`, tested) makes the list: an intake form gets a folder only once approved (`INTAKE_APPROVED`: approved · published ·
sold · inactive; before that `hold` — listed on the screen as "יגובה אחרי האישור", never copied); **an intake published as a property**
(`published_property_id`, or the property's `intakeId`) **joins that property's folder** — the seller's plans / documents always, its
photos / videos only when the property has none of that kind (the site's photos are their copies); **the system gallery's photos**
(`app_settings.gallery_folders`): a property's extra photos join its folder after the site's photos, an office folder of its own (a
property not on the site yet) is an asset `g:<id>` with a folder of its own. A file already copied for another asset (an intake folder
from before it was published) is **moved** into the property's folder (`Drive.move`), never uploaded twice. Live check (counts only): the
Lead tick workflow's `assets` input — `check` (`auto-tick?assets=check` → `assetCheck()`: Drive connected, totals, per source, failure
reasons) / `run` (copy what is missing, ~40 s).
**The backup runs by itself, in minutes, not hours (2026-12-06):** GitHub fires the "every 15 minutes" tick only every few hours and a
run copied ~6 files, so a property waited hours (125 of 131 files were still waiting that day). Now `POST /api/meta/assets-kick`
(`lib/asset-kick.js`, tested: `nextHop()`) answers at once and copies in the background (`waitUntil`, new files started for ≤ 28 s — a video in flight must still fit the function's 60 s, or the
run is cut off and never calls the next one; one run at a time —
`app_settings.asset_sync_lock`), then calls itself again while files are left and the run made progress (≤ 40 hops). It is started by a
saved property (`api/properties.js` `?changed=1`), an approved / published intake (`api/seller-form.js`), a gallery change
(`gallery-folders`), the panel's `auto-run` and every `auto-tick` (instead of the old inline 20 s). First full backup the same day: 131 of 131 files (14 properties + one gallery folder; the seller documents of the published intakes inside their properties folders).
**The asset drawer, fixed (2026-12-06 — the office: "the menu and the tab come out of the window"):** the download menu (`DownloadMenu`)
is a portal with a fixed position measured from its button — its right edge on the button's (RTL), always inside the window, above the
button when there is no room below (it was `position:absolute` with `inset-inline-end:0`, so in RTL it opened past the drawer's edge and
covered the tabs; inside a card it was clipped by the card's `overflow:hidden`). The photo cards no longer cut their footer (the card had
`overflow:hidden`, so the file name and the buttons were squeezed out): the drive state is a badge on the photo, the category select is
full width, the footer reads "בדרייב / ממתין לגיבוי / לא גובה · size". A phone: two columns, full-width action buttons, 16 px selects.
QA: the scratchpad's `assets/drawer.cjs` (`W=1017` / `W=1440` / `PHONE=1`: the menu inside the drawer, nothing past its edges, the card's
parts inside the card).
**Folder names = the address and the size, no "Assets" level (2026-12-07 — the office: "show the property's address and size, short;
the Assets folder is unnecessary"):** `propertyFolderName()` (`lib/asset-sync.js`, tested): "גולדה מאיר 5, הוד השרון · 154 מ״ר" (street,
city — not twice — and `size` / `buildSqm`, else "מגרש N מ״ר" / "N דונם"); no street → "<type>, <city>", else the title; an intake →
"<address, city> · קליטה AH-N"; the gallery's own folder → its name; the same name twice → " (2)" by id (`uniqueFolderNames()`).
`ASSET_ROOT` = `['Afik HaNahal']`: `syncAssets()` moves every folder still under `LEGACY_ROOT` (`Afik HaNahal / Assets`) up
(`st.root`), renames it, and once none is left sends the empty "Assets" folder to Drive's trash (`Drive.trashIfEmpty()` — never
anything with files in it; `state.legacyCleared`). The Documents folder stays as it was.
**Photo categories (2026-12-06):** every photo can be פנים · חוץ · הדמיות · תוכניות · נוף ואוויר · כללי (`PHOTO_CATS` in
`lib/asset-sync.js`, tested) — `app_settings.asset_tags` `{ assetKey: { fileKey: cat } }`, set in the asset drawer per photo, for all
the photos shown, or by **"מיון אוטומטי"** (`POST /api/meta/assets-classify { key, all }` → `classifyAsset()` in `lib/asset-server.js`:
Claude `claude-opus-5-5`, effort low, looks at a 512 px copy of each photo through wsrv, ≤ 40 a call, only the photos without a category
unless `all`); `POST assets-tags { key, tags: { fileKey: cat | null } }` saves by hand. In Drive a photo with a category goes to its own
sub-folder (`02 – Interior` · `03 – Exterior` · `04 – Renderings` · `07 – Plans`; none / כללי = `01 – Property Images`), and a photo
already copied is **moved** when its category changes (`Drive.move` — addParents / removeParents; never copied twice, never deleted;
the copy's `sub` is kept in `asset_sync`). The drawer's chips filter by category (with "בלי קטגוריה"), and a ZIP puts each category in
`Images/Interior` etc. (`entriesForAsset` takes `pick`).

### Deleted properties — the trash (2026-12-06)

Every property delete (the gallery's ⋯ / the bulk bar → `mirrorDelete(id, token, property)` → `POST /api/properties?remove=<id>`)
first copies the whole property — the stored row, else the admin's copy sent with it — into `app_settings.property_trash`
(`lib/property-trash.js`, tested: 180 days, ≤ 80, the newest copy of each id); a failed copy never blocks the delete. Right after a
delete a bar says "הנכס נמחק · **בטל** · נכסים שנמחקו" (15 s); the properties page's "עוד ▾" → **"נכסים שנמחקו (שחזור)"**
(`src/PropertyTrash.jsx`: photo, title, place, price, photos, was it live, when deleted, days left) restores one in a click:
`GET /api/properties?trash=1` · `POST /api/properties?restore=<id>` writes it back into the `properties` table (published as it was),
leaves the trash, and the admin saves it again everywhere (`onPropRestored` → `savePropSilent`: Render and the site). Photos are never
deleted with a property, so a restored property has them all. QA: the scratchpad's `trash/qa.cjs` (desktop + iPhone).

### Contact export (leads board → "ייצוא לאקסל")

`src/ExportDialog.jsx` + `lib/contacts-export.js` (tested) + `lib/xlsx-writer.js` (a dependency-free .xlsx writer: stored zip,
inline strings — nothing is ever evaluated as a formula —, RTL sheet, bold frozen header, auto-filter; tested): which contacts
(only the selected · the list on screen · everyone · one pipeline stage · one campaign), which file — **Excel** (`EXPORT_COLUMNS`:
31 columns with Hebrew headers, picked by the office and remembered in `localStorage.afik_export_cols_v1`; phones as text with
the leading 0 plus a `+972…` column, dates in Israel time, budget as a number; `contacts_export_YYYY-MM-DD.xlsx`) or **a Meta
customer list** (`metaAudienceCsv`: CSV with Meta's identifiers `email, phone (972…), fn, ln, ct, country`, one row per person —
duplicates by phone / email merged, rows with neither left out, people who opted out left out unless ticked; no BOM; cells
that could start a formula are prefixed; `meta_audience_YYYY-MM-DD.csv`) for a Custom Audience and a Lookalike in Ads Manager.
Built in the browser from the loaded leads; nothing is uploaded anywhere. **Settings** (`/admin-panel/settings`) has a sticky
index of its sections (`.crm-settings` / `.crm-set-nav`, each section a `.crm-sec` card with an `id="set-…"` anchor — shared CSS
at the end of `ADMIN_THEME_CSS`). Desktop pages use the whole width (the automations,
bulk sends and the in-site admin window lost their max-widths).

### Image library (admin "תמונות האתר", `/admin-panel/media`)

`src/MediaLibraryTab.jsx`: every image the site shows. **Site design** = `public/img/*` and the root logos, listed at build
time in `dist/site-images.json` (`scripts/build-content.mjs` + `lib/site-images.js` `inventory()`, tested: size and where each
file is referenced — homepage content, website, booking page / emails, share pages, admin). **Property photos** = every
`images[]` URL of every property (thumbnails through the CDN). Per image: download the original; "שינוי גודל והחלפה" — a
canvas editor (width / height with the ratio kept, presets 600 / 1200 / 1600 / 2400 never upscaled — `fitSize()`, WebP / JPEG /
PNG, quality, before / after size), a different file by picking or dropping one, download the result, or replace: a property
photo is uploaded to Supabase Storage (the wizard's signed URL) and the property saved with the new URL in the same place
(`replacePropertyPhoto` in `AdminPanel.jsx`); a design image keeps its name and format and is committed to the repository
(`POST /api/meta/media-replace` → GitHub contents API, `REPLACEABLE` paths only, ≤ 3 MB) so Vercel redeploys in ~2 minutes —
it needs `GITHUB_CONTENT_TOKEN` (fine-grained, this repository, Contents read & write; `media-status` says whether it is set,
the tab shows the setup steps otherwise). `/img/*` is cached for a day (`vercel.json`), so a replaced file reaches returning
visitors within a day.

### Video studio (admin "סטודיו וידאו", `/admin-panel/studio`)

The office edits real-estate videos with **OpenMontage** (github.com/calesthio/OpenMontage, AGPLv3: agentic video production —
Python, FFmpeg, Remotion, optional AI providers) driven by **Claude Code on the office PC** (`C:\Users\HP\Desktop\Downloads\
OpenMontage-main`). It can't run on Vercel and the site never runs or calls it. `src/VideoStudioTab.jsx`: pick properties (live /
all, search) and the look (format 9:16 / 4:5 / 16:9 / all, length, mood, voice, language, real material vs AI "הדמיה", music, a
footage folder, notes, an AI budget) → **the instruction for Claude Code** (`lib/video-brief.js` `buildBrief()`, tested: the
facts only from the record, the property's `?one=` / `/p/` links, its photos inline when it isn't published, batch = one for
approval then the rest), copied with one click; **the production board** (OpenMontage's Backlot, `http://127.0.0.1:4750` on the
same PC — a no-cors ping, only after it answered once so a first visit never triggers the browser's local-network prompt; a frame
or a new tab); **the one-time install** (`/studio/afik-studio-pack.zip` + the PowerShell lines for the chosen folder). The pack's
source is `studio-pack/` — `install-openmontage.ps1` (winget Python / Node / FFmpeg if missing, venv, pip, `npm install` with the
`npx --yes npm install` fallback, `.env` from the example, copies the style + skill, points OpenMontage's `CLAUDE.md` at them),
`styles/afik-hanahal.yaml` (the site's colors, Rubik, Hebrew RTL captions; valid against OpenMontage's
`schemas/styles/playbook.schema.json`), `skills/creative/real-estate-afik.md` (reel structure, truth in every number, "הדמיה" on
generated visuals, phone + `/book` at the end, plural Hebrew) and `README-he.md`. After editing it rebuild the zip:
`cd studio-pack && zip -qr -X ../public/studio/afik-studio-pack.zip README-he.md install-openmontage.ps1 styles skills`.
API keys live only in OpenMontage's `.env` on the PC. Settings: `localStorage.afik_studio_v1`.

### Admin appearance (light / dark / system) & command palette

The admin has its own theme, separate from the public site, saved in `localStorage` (`afik_admin_theme`: `dark` · `light` · `system`).
`src/adminTheme.js` holds the store (`useAdminTheme`), the admin `C` palettes (`ADMIN_DARK_C` / `ADMIN_LIGHT_C`, provided through
`ThemeCtx` by both admin mount points in `App.jsx`) and `ADMIN_THEME_CSS` — CSS variables on `html[data-admin-theme]` that every
admin component uses, portals included. When adding admin UI, never hardcode dark colors: use `T.*` from `automationsUI.jsx`
(now CSS variables), `C.*` from `useTheme()`, or `var(--au-*)`; for tints use `rgba(var(--ink), a)` (text) and
`rgba(var(--ov), a)` (surfaces). Purple has three roles, all ≥ 4.5:1 contrast: `var(--au-brand)` (fills with white text),
`var(--au-brand-text)` / `T.brandText` (purple text) and `rgba(var(--brand-rgb), a)` (tints and lines); `C.purple` is the theme's
balanced purple for code that appends a hex alpha. WhatsApp bubbles and the phone preview stay dark on purpose.
**Full width, every browser** (2026-10-30): every admin screen fills the window — the in-site admin window is full-screen too
(it was 98 % × 94 %, a dark frame around it), the frame reserves no scrollbar gutter (`.admin-shell.admin-scroll
{ scrollbar-gutter: auto }` in `index.html` — it left an empty 10 px strip), the sending-hours editor, the GA setup card and
the performance KPI row (`auto-fit`) lost their caps. Cross-browser rules: screen heights use the class `.admin-vh`
(`100vh`, then `100dvh`), never an inline `'100dvh'` alone (Safari < 15.4 / Firefox < 101 drop it and the layout collapses);
every `backdropFilter` has its `WebkitBackdropFilter` twin (and `backdrop-filter` its `-webkit-` twin in CSS strings —
React and Vite add no prefixes, Safari < 18 needs it); `AbortSignal.timeout` is polyfilled at the top of `src/main.jsx`
(Safari < 16 threw on every admin fetch); scrollbars are styled in `index.html` for both `::-webkit-scrollbar` (Safari) and
`scrollbar-width` / `scrollbar-color` (Firefox, Chrome ≥ 121). Check new JS against Safari 15.4 before using it
(`Object.groupBy`, `Promise.withResolvers`, `toSorted`, `Set` methods need a guard).
**Smart voice input — one mic for the whole admin** (2026-11-02, `src/SmartVoiceInput.jsx` + the service `src/lib/voiceService.js`):
in the chats tab's notes and follow-up, every task box (`TaskPresetInput`), the lead card's note composer and inline note edit,
the call summary (`CallNoteDialog`), the follow-ups screen's notes, the Lead Center's notes, the property description (quick form
and wizard) and the intake property's notes / description. Props: `value` / `onChange` (the target field), `contextType`
(`note` · `call` · `meeting` · `task` · `property`), `recordId`, `lang`, `hint` (names that may be said), `transcriptionMode`,
`inputRef`, `onCreateTasks(items)` (boxes that belong to a lead). **Recording:** a floating panel (no layout shift; on a phone at the
bottom, above the keyboard — `visualViewport`; 44 px buttons) with a timer, a live waveform (AnalyserNode), pause / resume, cancel
and finish; MediaRecorder (webm-opus, Safari mp4-aac, 32 kbps) cut into 2-minute pieces (each a whole file, ≤ 4 MB, transcribed
while you still talk), 15 minutes max. **Transcription** on the server, nothing stored: `POST /api/meta/voice-transcribe?mime=&lang=&hint=`
(raw bytes — the handler now reads every body as bytes; `lib/transcribe.js`, tested: `OPENAI_API_KEY` → gpt-4o-transcribe, else
`ELEVENLABS_API_KEY` → Scribe, Hebrew + a vocabulary hint of towns / projects / trade words / the lead) — `GET voice-status` says which;
without a key the browser's own recognition writes live as before (Chrome / Edge / Safari). One automatic retry; a failed piece keeps
its audio in the tab for "נסו שוב". **AI layer:** `POST /api/meta/voice-process {transcript, mode, contextType, lang, hint}`
(`lib/voice-process.js`, tested; `claude-opus-5-5`, effort low): `exact` (what was said, punctuated, stutters and false starts out),
`smart` (a professional summary that keeps every detail), `call` (titled sections in a fixed order — topic, client, needs, key
details, prices, decisions, open questions, commitments, next steps, follow-up date — only those said), `task` (one line); never
invents, marks what wasn't clear "(לבדיקה)" and lists it; and lists the **tasks that were said** with a due computed from "now" in
Israel time (validated, never in the past). The result goes into the box (still editable; the box's own button saves); the panel
switches modes (cached), "כפי שנאמר", "הקלטה חדשה", never overwrites a manual edit without asking, closes when the box is saved and
cleared; on a phone the result moves to the top. Detected tasks are offered with checkboxes, editable title / time → `voiceTaskItem()`
(`src/lib/dictation.js`, tested: a time = a follow-up with a WhatsApp reminder, a day = 10:00, none = a plain task) → `onCreateTasks`
(the lead's `updateTasks`). If the box closes mid-way (a popover), the session goes on in `VoiceHost` (mounted in `AdminPanel`), which
offers the text to copy. Errors read as words (`dictationError()`: the site blocked in the browser vs the computer blocking the browser — `micErrorCode(e, micPermission())`: Chrome's "Permission denied by system" or a site already granted → `os-blocked` with the Windows / Mac steps; mic in use, offline, failed, too long, format, no
speech). `npm run qa:dictation` (`scripts/qa-dictation.cjs`, Chromium's fake microphone — a real MediaRecorder recording) checks the
whole flow; `lib/voice-route.test.mjs` checks the bytes reach the provider unchanged. Real devices (iPhone Safari, Android Chrome)
still need a check by hand.
**Popovers keep the focus where the user types** (2026-11-02): `Popover` (`src/automationsUI.jsx`) keeps the latest `onClose` in a
ref and runs its listeners / autofocus only when it opens (`[open, anchor]`) — callers pass an inline arrow, and re-running on
every render moved the focus to the first button on every keystroke (the chats tab's "הערות" box took one letter; its selector
also skipped `textarea`). It never refocuses while the focus is already inside, and a click in the task presets list (`.tpi-pop`)
isn't "outside". Never put a callback prop in the deps of an effect that moves focus — use a ref (`PropertyShare` had the same).
**QA of the chats screen:** `npm run build && npm run qa:chats` (`scripts/qa-chats.cjs`, Playwright, every API answered locally):
every header / composer button — notes, follow-up (its "when" starts on tomorrow 9:00, so a typed task saves at once), stage,
AI summary, the templates menu / window / chips, "✓ טופל", emoji, attach, booking link, send, rename, next / previous (disabled
when there is nowhere to go) / refresh / close, the list filters — PASS / FAIL per check, exit 1 on a failure.
**The admin's own visual language (2026-12-05 — the office: "icons that belong to our brand, not generic ones; a more mature palette
tied to the company"):** **Icons** = `src/brandIcons.jsx` — Afik Hanahal's own family drawn after the AH mark (24 grid, 1.6 stroke,
square ends, sharp corners, the mark's horizontal rule as a "ground line" under what stands on land: home, building, plot, charts).
`BIcon name=…` · `bi(name)` (a component with the icon-font shape, for `Icon:` props) · `BrandTile` (a hairline-framed tile, the brand's
way to mark a KPI / section) · `BrandEmpty` · `Glyph icon=…` (a name or one of the old emoji → the brand icon, `EMOJI_ICON`) ·
`IconText text="📄 שכפול"` (a label that started with an emoji → icon + text; `stripLead` for text-only places). The generic libraries
are drawn with it: `src/brandIconAdapters.jsx` exports the Font Awesome (`FaPhone`…, drawn 1.3× — FA glyphs fill their box) and Lucide
(`Phone`…) names the admin used, and every admin file imports the mapped ones from there (channel logos — WhatsApp, Facebook, Messenger,
Instagram, Google, LinkedIn —, spinners, drag grips and the property amenity pictograms stay the originals); `src/uiIcons.jsx` `Icon`
delegates to the brand shape when one exists. **No emoji as interface** (menus, chips, empty states, notices, toasts, buttons) — use a
brand icon; emoji stay only where they are content or text-only: the WhatsApp emoji picker / reactions, message-type previews
("📷 תמונה"), notes and messages written to the database, a tab title / OS notification. New icon = add a shape to `SHAPES` in the same
style (and to the adapters if it replaces a library name). **Palette** (`src/adminTheme.js`): the logo's deep indigo (`--au-brand`
`#2F3A8F` light / `#4B57AE` fill + `#8C96D9` dark), warm paper neutrals from the site's sand (`#F6F4EF` page, `#FBFAF7` sidebar, warm
hairlines `rgba(46,40,32,…)`; dark = deep ink `#0C0D14` with warm text `#ECE8DE`), a bronze accent `--au-accent` (`#80613A` light /
`#C9A66B` dark — the sidebar's group labels and active mark, the "עוד" sheet's headings, sparing highlights) and quiet, earthy status
colours (sage `#2F8A5F`, ochre `#C08A2E`, brick `#B4453F`, slate `#3D6E99`, plum `#7A5FAE`, terracotta `#B8693A`, teal `#3E8E9C`).
Pipeline stages share one categorical scale (`src/lib/pipelineStages.js`, `GROUPS` in `LeadsBoard.jsx`, `STAGES` in
`lib/automations-shared.js` / `AdminHome.jsx`, `STAGE_COLOR` in `AutomationsTab.jsx`). The old neon literals (`#22C55E`, `#E05252`,
`#F5A623`, `#0073EA`, `#8490D8`…) were remapped across the admin files (hex and `rgba()` triplets; the public site, the signing page,
the seller form and the booking page keep the site's own palette). Solid brand fills instead of gradients and glows (the logo tile, the
primary buttons, the add button, avatars). Text tokens pass WCAG AA in both themes (light: text 14.9, brand-text 11.1, amber 5.9, red 6.8,
green 5.2, accent 5.2; dark: 8.5–15.8). Never add a new neon literal or an emoji icon to an admin screen — use the tokens / `T.*` and
`BIcon`. QA: the scratchpad's `mob2/shots.cjs [tabs]` (1440 + 390, light + dark) and `mob2/icons.html` (every icon on one sheet).
**How the admin feels in the hand (2026-12-17 — the office: "a system at the level of Monday / HubSpot, as close to a mobile app as
possible"):** `src/adminFeel.js` `ADMIN_FEEL_CSS`, injected last by `AdminPanel` (every rule inside `:where()`, specificity 0, so a
screen's own class / inline style always wins and nothing positioned with a transform jumps). **Motion tokens:** `--ease-out`
(`cubic-bezier(.23,1,.32,1)`, things that enter), `--ease-in-out`, `--ease-drawer` (`.32,.72,0,1`, sheets and drawers — the "עוד"
sheet, `Drawer` / `Sheet` of `automationsUI`, the date picker's sheet, all 320 ms), and `--tr-fast` / `--tr-ui` = the properties a
control really changes (background, border, colour, shadow, opacity, transform, a knob's width / inset). **Never write `transition:
all`** in the admin (it animated padding and layout; the 65 inline ones are now `var(--tr-fast, all .15s)` / `var(--tr-ui, …)`).
**Press feedback:** every button, tab, menu item, option and `role="button"` scales to 0.97 on `:active` (list rows and cards 0.985 —
`--press`), off with `prefers-reduced-motion`; iOS needs a `touchstart` listener for `:active`, so `hookTouchActive()` adds one passive
listener. **Native touch:** no text selection / callout on a long press of a button or a row, no tap flash, `overscroll-behavior:
contain` on the scroll panes, dialogs and lists (no bounce behind them; none at all in the installed app), tabular numbers in tables and
KPIs. **Hover that moves something** (a card lifting, a photo zooming, an emoji growing) is only for a mouse — `@media (hover:hover) and
(pointer:fine)` — a tap left it stuck on a phone; colour-only hovers stay. Don't animate what is used tens of times a day (tab switches,
the command palette, list navigation). QA: the scratchpad's `mob2/feel.cjs` (1440 + iPhone: tokens, press scale and return, no
selection, explicit transitions, the sheet's curve) and `mob2/audit.cjs all 390,1440`.
**React 19, and the phone screens at HubSpot's level (2026-12-29 — the office: "improve the whole look of the admin, install React 19, everything must fit a phone, really like
HubSpot"):** `react` / `react-dom` 19.3 (React doesn't change a design by itself; every admin screen, the chats and the public listings were checked on it).
**Leads on a phone** = `src/MobileLeads.jsx`: one search field, three views (לידים · פולו אפים · תמונת מצב), one row with the project and the stages ("פעילים" leaves out no answer / not
relevant, "הכול" has everyone), then a flat list, newest first: name, how long ago, stage and project, the last note, waiting / next follow-up, a call button. A swipe or ⋯ opens
WhatsApp · summary · stage · delete (one row at a time; `touch-action: pan-y`, so an up swipe still scrolls); a tap opens the card; 60 rows at a time. It replaced the cards that showed a lead
and a half on a screen, the stage sections and the four stat tiles. **"+" in the phone's top bar on every screen** (`CreateSheet` in `src/AdminMobileNav.jsx`, on the shared
`BottomSheet`): new lead, follow-up or task, document to sign, property; the window's own screen takes the request through `src/lib/createBus.js` (`requestCreate(kind)` /
`useCreate(kind, fn)`). It took the place of the leads screen's floating button. **"מה מחכה לך היום" opens the home** (`src/TodayQueue.jsx`, rule `todayQueue()` in `lib/follow-up.js`,
tested): what passed today, the rest of today, older missed tasks, then who waits for a WhatsApp answer; done and call from the row, a tap opens the card. "Lead Center" reads "מרכז לידים".
**A `<section>` inside the admin gets the public site's padding on a phone: use a div with `role="region"`.** QA: the scratchpad's `ui2/qa.cjs` (`W`, `DARK=1`: real touch swipes).
**The leads screen on a computer is wide (2026-12-29 — the office: "expand the leads screen on desktop too, a wide layout of the leads and the cards, like HubSpot"):** this replaces the older
descriptions of the board's header, folded columns and table below. On the leads screen the side menu is icons by itself (`sideMini` in `AdminPanel.jsx`; opening it there is a choice of its own, `afik_admin_side_leads`).
**Header:** one bar (new lead · view · search · project dropdown · follow-ups), then the ready-made views with counts and the list's tools: כל הלידים · חדשים השבוע · עוד לא טופלו · ממתינים לתשובה · לחזור אליהם היום ·
לא דיברנו שבוע (`src/lib/leadViews.js`, tested in `lib/lead-views.test.mjs`; the last one is hidden until the WhatsApp times are loaded, never counted from notes alone). A view filters the pipeline and the table.
**Pipeline:** the six steps of the sale share the whole width (min 210 px, no sideways scroll from 1440 px), full height, each scrolls alone; partnerships · no answer · not relevant · nurture (`SIDE_STAGES`) wait in a
bar under the board: a count, a place to drop a card, a click opens one as a column. `underPointer()` decides the drop: the bar first (cards scrolled out of a column lie behind it; `closestCorners` picked those). Cards: who, project,
the last word, follow-up, one quiet footer; nothing changes size on hover. **Table:** what decides the next call comes first (+ "לחזור אליהם", "הערה אחרונה"); `grow` columns fill the width; property / location / score / message are
hidden at first and the choice is kept (`leadsHiddenCols`). QA: the scratchpad's `ui2/dq2.cjs` (`W`, `DARK=1`).
**The first screen on a phone is content, not chrome (2026-12-17, the same request, an Impeccable polish pass):** the home's six
metrics are three small tiles a row on a phone (`.ah-k`: no icon tile, the number 22 px, the subline hidden under 380 px; the intro line
`.ah-sub` hidden) and the status tiles are slimmer (`.ah-st`) — the metrics used to fill the whole first screen. The leads board's phone
card has no boxed actions: call · WhatsApp · summary · details are one quiet footer row under a hairline (`.mlc-acts`, 40 px, icon + label
side by side) and a flat avatar. The properties header on a phone is two rows: title + counts, then "נכס חדש" first in one sideways row of
actions; the search is full width and the filters (live / hidden, category, status, sort) one sideways row with a soft edge
(`.pg-filters` — `display: contents` on a desktop, so the desktop toolbar is unchanged). The drag drop of a pipeline card lands with
`--ease-out` (it had a bounce). QA: the scratchpad's `mob2/shots.cjs` (`W=390`) and `mob2/audit.cjs all 390,1440`.
**One primary colour, no generic screens (2026-12-17 — "many screens look generic, not made for a CRM"):** `DESIGN.md` (new) is the
design-system rulebook. The shared `Button`'s `solid` variant was WhatsApp green with near-black text (31 uses: documents, bulk sends,
templates …) — it is the brand fill now (`var(--au-brand)`, white), so every primary action in the CRM is the same indigo; `soft-green`
stays for WhatsApp-send semantics only ("מסמך מהיר" moved to `brand`). "ביצועים ושיווק" (`SupermetricsTab` `KpiCard`) had a pastel colour per
metric — one neutral card per metric now (the number carries the weight). The team screen (`TeamUsersTab`) crashed to the site's error page
when `admin-users` came back without `users` / `log` — both default to `[]`. "תיאום פגישות" shows a skeleton instead of the bare word
"טוען…". No bar down one side of a rounded box (Impeccable's detector: the quick document's note).
**The automations screen (2026-12-17 — "Automations next"):** on a phone the screen starts on the work: the robot tile and the title step
aside (the top bar names the screen), the status pill and the master switch are one row (`.au-head` / `.au-head-ctl`), the four numbers are
one row of small tiles under a slim sending-window line (`.au-kpis` ≤ 640 px), and an approval's wording buttons are one row of three
with short labels (אישי · נוסח אחר · עריכה — `personalizeM` / `otherWordingM` / `editMsgM`; `.au-q-tools` is a grid on a phone). The
message to approve (and its editor) is the theme's WhatsApp bubble, `.au-wa-bub` (WhatsApp's light green in the light admin — it was the
dark bubble in both themes). The rule cards and the reply branches lost the coloured bar down one side (a broken rule gets a full red
border). QA: the scratchpad's `auto/shot.cjs` (`W`, `DARK=1`, `SCROLL=1`, `SUBS=rules,log`: approvals, the schedule, the log, a job).
**The chats screen (2026-12-17 — "Chats screen next"):** the chats follow the admin's light / dark choice (`useAdminTheme()` in
`GreenAPIChat.jsx`) — they kept a switch of their own (`whatsapp_theme_v2`, the moon in the list header), so the chats stayed light in a
dark system; the switch is gone (the theme is set in the top bar or "עוד"). The list is titled "וואטסאפ" (it read "צ'אט ירוק"), its
"מחובר" pill is a button that checks the line again (30 px), and the 48 px status row over the chat (the account's address, "Green API ·
מחובר", ↻) shows only when the line has a problem. Initials use the brand's quiet categorical colours (`avatarBg`: brick, plum, slate,
terracotta, sage, teal, indigo). QA: the scratchpad's `chats3/shot.cjs` (`W`, `DARK=1`: six chats — waiting, unread, a non-lead — and
a conversation) and `npm run qa:chats` (41 PASS).
**The inbox (2026-12-17 — "Inbox next"):** an unread row is said by its bold text, tint and green count — the coloured bar down its side
(`.si-row.is-unread::before`) is gone; the conversation's tools row shows only when it has something (a CRM lead's tools, or "לא ענו") —
for anyone else it was a whole row reading "לחיצה על השם לעריכה"; a message without a readable time never draws an empty day pill
(`metaItems`); on a phone the list's "תיבת הודעות" title steps aside (`.si-h-title` — the top bar names the screen). QA: the scratchpad's
`inbox/shot.cjs` (`W`, `DARK=1`, `PICK=<name>`: four WhatsApp chats, Messenger and Instagram threads, a Messenger conversation).
**The properties gallery on a phone (2026-12-17 — "Properties next"):** one column of list cards (≤ 640 px, `PropertyGallery.jsx`): the
photo (118 px) beside the details, only the live / hidden pill on it, and the actions in one row under them — the live switch, "פרסום",
"עריכה", ⋯ (it was two narrow columns, so the "עודכן" date ran out of the card and the actions took two rows). The page's own "נכסים"
title steps aside on a phone (the top bar names the screen). Desktop unchanged. QA: the scratchpad's `props/shot.cjs properties` (`W`,
`DARK=1`, `OUT`: six properties with photos).
**The documents list (2026-12-17 — "Documents next"):** a document is one line on a computer — the cells don't wrap (the number, the phone
and the type used to break into 3–4 lines, rows ~110 px; now 62 px), the property is cut with "…" (its full text in the tooltip), the table
sits in its own frame that scrolls sideways if it must (`.dt-tablewrap`; it used to spill past the card), and the secondary columns step
aside by width (`DOCS_CSS`): type · agent · created · channel ≤ 2100 px, Drive · signed ≤ 1760, sent ≤ 1500, property · fees ≤ 1300,
project · opened ≤ 1100 — the status, the client and the actions always stay. On a phone the title and its line step aside, the actions
are one sideways row with "יצירת מסמך חדש" first, and the four numbers are one row of small tiles. QA: the scratchpad's
`docs3/shot.cjs` (`LIST=1`, `W`, `DARK=1`: eight documents; prints the table's sideways overflow and row height).
**The home screen (2026-12-17 — "Home screen next"):** the recent leads and the pipeline come right after the numbers; "מצב המערכת" moved
to the end and shows only what needs attention (red / amber tiles) — the systems working normally fold into one line ("פועלים כרגיל:
אוטומציות · האתר", "כל המערכות פועלות כרגיל" when nothing is wrong), and "הצגת הכל" opens every tile (`stAll` in `AdminHome.jsx`). A website
lead's source reads "טופס באתר" (it showed the raw word "website"); the section links ("לכל הלידים", "לניהול נכסים") are 32 px targets.
QA: the scratchpad's `props/shot.cjs overview` (`W`, `DARK=1`, `BOTTOM=1` = the end of the page).
**The intake screen on a phone (2026-12-17 — "Intake screen next"):** a phone opens on the list, with "לבדיקה" chosen when something
waits — the newest submission opens by itself only on a computer, where the list stays beside it (on a phone it hid the list behind the
property card). "הזמנת לקוח" stays on one line. QA: the scratchpad's `intake3/shot.cjs` (`W`, `DARK=1`: five submissions — new, review,
approved, published, a draft).
**Analytics on a phone (2026-12-17 — "Analytics next"):** the "last 30 minutes" panel folds to its head on a phone — the visitors now
and "פירוט" (`LivePanel` in `GA4Tab.jsx`, `.an-live-tog`; a computer opens it as before) — so the period's numbers are on the first
screen (the panel's empty states used to fill it). QA: the scratchpad's `ga/gen.mjs` (a GA-shaped sample answer built from the real
`dashSpecs`) + `ga/shot.cjs` (`W`, `DARK=1`).
**Settings (2026-12-17 — "Settings next"):** every range slider in the admin has a visible track and a brand thumb in both themes
(`ADMIN_THEME_CSS` — the logo-size slider showed only a floating dot); on a phone the section index is one sideways row of chips and the
auto-save bar one slim row (`.crm-save-bar`), so the first setting is on the first screen; the save bar's dot lost its glow.
**Meetings (2026-12-17 — "Bookings next"):** on a phone a call reads as the time beside the name, the phone and the note under it, then
**SEO on a phone (2026-12-17 — "SEO screen next"):** the title and its line step aside on a phone (`.seo-hd` — the top bar names the
screen), the last check and "הרצה עכשיו ב-GitHub" are one row (`.seo-run`), the six numbers are two rows of three small tiles (the
coloured P0 · P1 stay on one line; "/100" reads left-to-right), the tabs fade at their end, and each page of "עמודים" is a compact card —
the address with its status, the title, then description · H1 · words · time in one quiet line (`.pg-tbl`, `data-l` labels); the desktop
table is unchanged. Severity and change colours use the tokens (`--au-red-text` / `--au-amber-text` / `--au-green-text`; there were neon
literals and non-existent `--au-ok` / `--au-bad`). A long service-account address in the Search Console steps wraps whole. QA: the
scratchpad's `seo/shot.cjs` (`W`, `DARK=1`, `VIEWS=בעיות,עמודים,Google`; the crawl fixture `seo/last-run.json`).
**Team and permissions (2026-12-17 — "Team screen next"):** on a phone the title and its line step aside, "משתמש חדש" is full width, each
user is a grid (face · name + username · role) with edit / reset / disable / delete in one sideways row under the name (34 px), the
owner's line drops the Vercel variable's name, the "מה כל תפקיד יכול" table fits all four roles (it cut "עורך" / "צופה" off the screen),
the login log hides the masked address, and the new-user window's buttons stay at its bottom. The "send the invitation now" checkbox is
visible (the admin's input reset had hidden it), loading is a skeleton of rows, and a login kind the screen doesn't know reads "כניסה"
(never the raw word). QA: the scratchpad's `team/shot.cjs` (`W`, `DARK=1`, `FORM=1`).
**Media and backup on a phone (2026-12-17 — "Media screen next"):** the title and its four-line explanation step aside (`.al-intro`), the
Drive pill, "בדיקה" and refresh are one row, the numbers are two rows of three (photos / videos / documents leave the phone — they are in
each property's window), the backup panel's buttons share rows ("ניסיון חוזר"), and the filter chips are one sideways row under the search
(`.al-chiprow`). "גיבוי עכשיו" is the brand fill (it was green), and the select box on a card is the real 26 px square (the site's 44 px
button minimum had stretched it into a grey bar). QA: the scratchpad's `assets/shot.cjs` (`OUT`, `CONNECTED=1`, `PHONE=1`, `DARK=1`).
**The remaining screens, and one screen never takes the admin down (2026-12-17 — "Marketplace next, finish what's left"):** "מודעות ופרסום",
"לידים מוואטסאפ" and "חיבורים" crashed to the site's error page whenever their answer came without a list (`ads` / `totals` / `channels` /
`recommendations`, the guard's `accounts` / `log` / `halted`, `items` / `projects` / `settings`) — each now defaults the shape where it stores
the answer. And every admin screen is wrapped in `TabBoundary` (`AdminPanel.jsx`, keyed by the screen): a screen that fails shows "המסך הזה
לא נטען · ניסיון חוזר" in its place, the rest of the system keeps working. **On a phone** the screen's own title + explanation is marked
`.adm-intro` (hidden ≤ 640 px by `ADMIN_FEEL_CSS` — the top bar names the screen): ads, WhatsApp leads, connections, site images, video studio,
performance, Marketplace. The Marketplace tab strip no longer squeezes its labels into each other (`flex:none`, a fade at its end). Also: the
message-alert card lost its green side stripe and bounce curve, the ads table shows a quiet tile for a property with no photo (was an empty
`<img>`), the counters' save dot has no glow, the studio's length slider is 32 px. QA: `mob2/audit.cjs` on all nine screens (320 / 390 / 1440)
and `mrep/qa-filter.cjs` (`PHONE=1`).
one row of the status icons and the actions (`.bka-m` ≤ 640 px — the time used to overlap the phone, the name was cut, and the phone link
took the site's 44 px); the four numbers are one row of small tiles; a call's status is a small dot by its time (it was a bar down the
row's side); the type reads by its name even when a booking kept only its id ("intro" → "שיחת היכרות"); the iOS green (`#34C759`) of the
switches and dots is the system's green. QA: the scratchpad's `book/data.mjs` + `book/shot.cjs` (`W`, `DARK=1`).
`src/CommandPalette.jsx` — Ctrl/⌘ + K (or the top-bar search) jumps to any screen, lead (opens the chat) or property, and runs actions.

### Lead card & smart lead analysis

Clicking a lead (board card, mobile card, table "open") opens `src/LeadCard.jsx` — a centered card with tabs: details
(contact, needs: deal type / budget / timeline / financing / area, property, management: priority / owner / follow-up / tags),
notes & activity (`crm_data.notes: [{ id, text, ts }]`), tasks (`crm_data.tasks: [{ id, text, due, done }]`) and smart analysis.
Every field saves on its own through `updateLead` → `PATCH /api/contacts` (merged into `crm_data`). **The whole conversation sits in the card:** on a screen ≥ 1100 px the card widens (1640 px) and shows the lead's WhatsApp
chat as a third column — the Lead Center's `LeadConversation` (history, templates, sending through `/api/meta/chat-send`, the
automations config read once per session); "הסתר שיחה" hides it (`localStorage.afik_lead_card_conv`). Narrower screens get it
inside the "שיחת וואטסאפ" tab under the AI summary (`LeadChatTab hideConversation`).
**"שיתופי פעולה" — partners, not clients (2026-12-15, the office: "a stage to tell them apart from regular clients"):** stage id
`partner` (color `#9A4F82`, right after "סגירה") in every stage list — `GROUPS` (board), `PIPELINE` (`src/lib/pipelineStages.js`, the Lead
Center / chats menus), `STAGES` (`lib/automations-shared.js`, `AdminHome.jsx`, `lib/manual-lead.js`), the projects screen, the automations'
stage list, the documents' and WhatsApp-leads' labels, "הוספה כליד" from a chat. A partner gets no client automation: a reply's intent never
moves its stage (`lib/automations.js`), its stage message is off, bulk sends leave it out unless the stage is picked (`CampaignsTab`), the
sales dashboard counts it as an outcome (not in the funnel) and a project's "open" count leaves it out (`lib/projects.js` `CLOSED`); the
status chip reads "נוצר קשר" (`lib/lead-status-sync.js`); the templates open on "אישי"; follow-up reminders work as for anyone. The AI chat
summary may suggest it (`lib/chat-summary.js`: a broker, developer, contractor or supplier working with the office).
**The lead card's header, call first (2026-12-17 — "the lead card next"):** the primary button is "התקשר <052-801-7210>" (`tel:`,
`phoneShown()`), "נתח ליד" a quiet one. On a phone the header is a grid: the face + name (the ✕ keeps `padding-inline-end` on the title row —
it used to reserve the physical right, the avatar's side in RTL, so everything sat off to one side), the stages full width, the other
statuses one sideways row of pills (`.stp-other` under a 620 px container — they were two rows of big buttons), and call · WhatsApp ·
follow-up · analyse in one row of four (38 px). 248 px tall on an iPhone (it was ~410), every stage name on one line from 390 px. QA: the
scratchpad's `mob2/card.cjs` (`W`; prints the header's height and overflow). **The stages look the same everywhere (2026-12-17 — the office: "make sure the stages are identical on desktop and on a phone, improve
how they look, and let me pick and change them in the chats screen"):** `src/StagePicker.jsx` — `stageItems()` (PIPELINE's order, the
office's names), two groups: **תהליך המכירה** (new → contacted → discovery → meeting → negotiating → won, numbered, the steps already
passed with ✓) and **סטטוס אחר** (partnerships, no answer, not relevant, nurture). `StagePicker` = the lead card's header (it replaced the
row of small chips that wrapped on a desktop and scrolled sideways on a phone): 6 columns + one row of chips, and 3 × 2 + 2 × 2 when its own
width is under 620 px (a container query, so a phone and a narrow window show the same grid, every name whole). `StageList` = the same
groups as a menu: the chats header's pill "שלב: <stage> ▾" (`StageMenu` in `src/ChatLeadTools.jsx`; a bottom sheet on a phone), **a stage
chip on every lead's row in the chats list** (`size="chip"`; a click never opens the chat — the portal's clicks are stopped), and **a chat
that isn't a lead** gets "שלב: עוד לא ליד" — picking a stage saves it as a lead in that stage (`createChatLead` → `social-wa-lead`). The
inbox's stage menu is the same component. QA: the scratchpad's `stg/qa.cjs` (`PHONE=1`, `DARK=1`) and `npm run qa:chats`.
**Stages** (`GROUPS` in `src/LeadsBoard.jsx`, `STAGES` in `lib/automations-shared.js` / `src/AdminHome.jsx`): new · contacted ("נוצר קשר" — it read "ניצור קשר" until 2026-12-06; a stored `stageLabels` copy with the old name reads the new one, `fixLabels` in `AdminPanel.jsx`) ·
discovery · **meeting** ("נקבעה פגישה", between discovery and negotiating; its stage message defaults to `meeting_confirm`, off) · negotiating · won · lost · **nurture** ("לחזור בעוד כמה חודשים": moving a lead there sets a follow-up 3 months
out unless a future one exists — `updateLeadStatus`; its automation rule defaults to off) · **irrelevant** ("לא רלוונטי": its board column starts collapsed — a narrow drop strip,
every column can be collapsed and the choice is kept in `localStorage.afik_kanban_collapsed`; leads inside a collapsed column are announced above the board — "N לידים נמצאים בעמודות מקופלות: לא רלוונטי (37)" + "הצגת העמודות" (`.kb-hidden-note`, `KanbanBoard`) — so a project filter never looks like it lost leads; bulk sends leave these leads out
unless the stage is picked). **Call summary** (`CallNoteDialog`, "סיכום" on every board / mobile card, opened through `NoteCtx`):
outcome chips (talked / no answer / call back / not relevant), free text, next follow-up (tomorrow / 2 days / a week / any date) →
a note `{ id, text, ts, kind: 'call', outcome }` in `crm_data.notes` (the list the lead card shows) plus `followUp`, `lastCallAt`,
`noAnswerCount`; "not relevant" moves the lead to that stage, "talked" moves a new lead to contacted. The card shows the last note
and the follow-up (red when overdue).
**Campaign next to the name:** `leadCampaign(lead, lang)` (`src/lib/leadFields.js`, tested) — a short name: the Meta campaign
(else the form) through `shortCampaign()` ("זרובבל 15 - v2 (כוונה גבוהה)" → "זרובבל 15"), "אתר" for every website form, a one-word
label otherwise; `leadCampaignFull()` keeps the whole name for tooltips. Shown in brackets (inside `<bdi>`) after the name on the
board, the table, mobile cards, the call summary and the lead card. **Lead card → "הערות ופעילות"**: a composer (note / call /
meeting / WhatsApp; a call takes an outcome; the draft is kept in `localStorage.afik_lead_note_draft:<id>`) and one **history**
timeline grouped by day (filters: all / notes & calls / system): notes (edit inline, delete with a confirm), stage changes
(`crm_data.stageLog: [{ from, to, at }]`, appended by `updateLeadStatus` in `AdminPanel.jsx`), automatic WhatsApp sends
(`crm_data.auto.sent`), finished tasks, analysis, arrival, and the next follow-up on top (red when overdue). The card's
keyboard/focus effect runs once per open (it used to re-run on every parent render and pull the focus out of the note box
while typing); `EditInput` never overwrites a field that has focus; `save()` resolves to success/failure and shows "השמירה נכשלה".
**Welcome mark** (2026-10-26): every lead on the board shows whether the WhatsApp welcome went out — `WelcomeMark` in
`src/LeadsBoard.jsx` from `welcomeState()` (`src/lib/leadFields.js`, tested: `auto.sent.welcome` / `auto.sent['welcome:missed']` →
a green double check, `auto.welcomeFailed` → an amber "!", else nothing; the tooltip says when): an icon next to the date on a
pipeline card and after the name in the table, "✓✓ נשלחה" next to the stage on a phone card. A Meta lead's CRM copy gets the
welcome from the database: a trigger on `meta_leads.wa_sent` (`server/meta-welcome-crm-migration.sql`, applied 2026-10-26, which
also back-filled 37 copies from `automation_log`) writes `crm_data.auto.sent.welcome` — the copy used to keep the state it had
when it was made, so 13 welcomed leads showed nothing.
**The leads board on a phone (2026-11-04, `MobileLeadCard` / `MobileStatsBar` in `src/LeadsBoard.jsx`):** a slim header
("לידים · N", search, sync — no gradient icon), the project bar without "+ פרויקט חדש" / "ניהול" (`.lp-bar-new` / `.lp-bar-manage`
hidden ≤ 640 px; both live in the "פרויקטים ▾" dropdown), four compact stat tiles in one row, and calm cards: name + campaign,
the chips row (stage, welcome, waiting, project), **one quiet line** — phone (formatted, LTR), property, score, date — instead of a
labelled grid, the last note or the message in a tinted block (2 lines), and **one row of four small actions** (התקשר · WhatsApp ·
סיכום · פרטים, icon over label, 46 px) instead of four big 2 × 2 buttons; no coloured side border. QA: the scratchpad's
`qa-leads-phone.cjs` (iPhone, fake leads, a card screenshot).
**"קשר אחרון בוואטסאפ" — a column of the leads table (2026-11-16, the office: "a column that shows when we were last in touch on
WhatsApp"):** right after the phone (`BUILT_IN_COLS` id `waLast`, type `walast`; hide / show like any built-in column). Each row:
an arrow (↙ they wrote / ↗ we wrote), the time ("היום 13:44" · "אתמול 09:05" · "12.11 · 15:44" · "30.12.25", Israel time; a date
is a `<bdi dir="ltr">`, it read backwards in the RTL cell), "לפני 4 ימים · אנחנו כתבנו", the colour by age (green < 3 days ≤ amber
< 7 ≤ red, like the lead card's "קשר אחרון"), "עוד לא דיברנו" when there is no message in 90 days; a click opens the chat, the
tooltip has the full date. Any message counts — from the office phone, the panel or an automation (`wa_messages`). Source:
`GET /api/meta/chat-last` → `public.afik_wa_last(90)` (the newest message each way per phone; ~200 phones, ~15 KB), read once per
session by `src/lib/waLast.js` (`useWaLast` / `waLastOf`) and kept fresh by the live feed (`applyWaLast()`, no polling; re-read when
the window comes back after 10 minutes); the words are `waLastInfo()` / `agoText()` in `src/lib/waLastFormat.js` (tested). The
"לפני …" texts follow one shared minute clock (`useMinute` in `LeadsBoard.jsx`), not an interval per row. QA: the scratchpad's
`wal/qa-wal.cjs` (light / dark, the click).
**Search finds the lead itself (2026-11-11 — the office: "when I search a lead's name I want the lead to show up, not to go looking
for it among the columns"; `src/lib/leadSearch.js`, tested, + `src/LeadSearchPanel.jsx`):** the board's search used to be a plain
`includes` inside the chosen project only — a name typed without its space, a phone with dashes, a lead of another project or one in
a folded stage all read as "0 everywhere". Now a search looks at **every lead** (the project filter and "ממתינים" are ignored while
it is on; the note says how many matches are outside the chosen project): every word typed must be found, in any order, in the name
(as shown or as typed in the form, `originalName` — "ronen" finds "רונן"), the phone (digits in any format, +972 too), the email or
the project / campaign / listing; "אלרועי" finds "אל רועי" and the other way round (`flat`), quotes / hyphens / final letters don't
matter (`normText`). Ranked: exact name > starts with > a word > inside > without spaces; when nothing matches exactly, **similar
names** (`kind: 'close'`: the same sound — `soundKey()`: א = ע, ט = ת, כ = ק, no vowel letters — or one typo, `oneTypo()`), never
mixed with exact ones. `searchIndex(leads, extraOf)` is built once per list (`useMemo`), `searchLeads(index, q)` → `{ exact, close,
all }`. **Desktop:** a list opens under the search box (`SearchPopover`, a portal — the toolbar scrolls sideways): face, name, phone,
project, stage pill, a WhatsApp button; ↑ ↓ move, Enter opens the lead card (`setDetailLead`), Esc closes the list and a second Esc
clears the search, a click outside closes it. The board keeps only the matches: in the pipeline **the stages that hold a match are
open and the others fold to strips** (`KanbanBoard searching` — the stored fold choice isn't touched), in the table empty stages are
hidden and a folded one opens (`BoardGroup forceOpen`); a note over the board (`SearchNote`) says what was found, and nothing found
is a centred message (`SearchEmpty`) with "הוספה כליד חדש" (the new-lead dialog opens with the typed name or phone —
`NewLeadDialog defaultName / defaultPhone`). **Phone:** the leads themselves as one flat list right under the search box (best match
first; the project bar, the views strip and the stat tiles step aside; the bar is hidden, not unmounted — it carries the project
chip's stylesheet), the field is 16 px. QA: the scratchpad's `ls/qa-search.cjs` (`PHONE=1` = iPhone 13).
**Pipeline design (2026-11-03, a calm Apple-like system — `LB_CSS` in `src/LeadsBoard.jsx`, classes `.kb-col*` / `.lb-c-*`):** the
board is a quiet neutral (`--au-bg`), columns are faint tinted panels with no colored borders (the stage's color is a 9 px dot next to
the title, the count a soft grey pill, the fold arrow shows on hover), cards are white with a 1 px hairline, 14 px radius and a soft
shadow that lifts on hover, chips are quiet grey (the project chip keeps its color), the source is a dot + word, the note sits in a
tinted block, the footer actions and the checkbox appear on hover (always on touch), the collapsed column is a slim grey strip, the
hidden-leads note is a neutral card, "ליד חדש" is `.lb-primary` and the search a tinted pill that lights up on focus; the project bar's
tabs are borderless, the "פרויקטים ▾" button and the summary strip are hairline cards. Never hardcode a color on the board — use the
admin tokens (`--au-*`, `rgba(var(--ov), a)`, `rgba(var(--brand-rgb), a)`); stage colors only as dots / bars.
**The board's header is two rows (2026-12-17 — "the leads board next"):** the title, the count, the view switch, "פולו אפים",
"ממתינים לתשובה" and (at the end) אינטגרציות / אוטומציות in one row; "ליד חדש", the search, the projects selector (`.lb-projslot` — the
`ProjectsBar` moved into the toolbar, which wraps instead of scrolling so its dropdown is never clipped) and the tools in the second. Under
1560 px the tools are icons only (`.lb-tb .l` hidden; title + aria-label keep their names). The board starts ~70 px higher than with the
four rows it had. The follow-ups screen still shows the projects bar in the header (it hides the toolbar). **Leads board look:** the view switch is a segmented control (תמונת מצב · פייפליין · טבלה, line icons); the toolbar is
"ליד חדש", search, then quiet `.lb-tb` buttons (sync, trash, CSV; columns / add column in the table only — the old dead
"סינון" / "מיון" buttons are gone). Pipeline cards are calm (initials avatar, name + phone, campaign / source / intent tags,
the message or property, the last note + follow-up, a footer with the date and icon actions; delete shows on hover) and every
card has a checkbox (`SelCtx`) that feeds the same selection and bulk bar as the table. Checkboxes are `CheckBox` (a real input
drawn as a rounded box — the admin's input reset hid the native ones), 60 px column in the table.
**Leads board tabs:** "תמונת מצב" (`src/LeadsDashboard.jsx`, a manager's dashboard following the dataviz rules — flat cards,
no gradients, one hue ramp for the funnel, blue / orange / aqua for sources): a filter row (period week / month / 3 / 6 months /
year / all / custom range, source, campaign — everything below follows it, compared with the previous equal period); "לידים
שנוצרו" (7 / 30 / 90 / 182 / 365 days, each vs the window before); KPIs (new leads, contact rate, median first response —
first human touch = a note that isn't 🔗 auto, a stage change or a call —, interested+, won / win rate, waiting > 24 h untouched);
the sales funnel (cumulative "reached" counts, step conversion, "now in stage", outcome tiles lost / irrelevant / nurture);
leads over time stacked by source (day / week / month buckets, hover tooltip, table view); campaign performance (rows open the
leads); pipeline health (days since last activity) and follow-ups (overdue / today / 7 days); an arrival heat map (weekday ×
3-hour band); and a drill-down list (sortable; call / WhatsApp / open) for any stage, bucket, follow-up group or campaign. The dashboard always counts the whole lead
list — the board's search box doesn't narrow it (it used to, silently: a search for one name made every number 1); a search
shows a note with "נקה חיפוש". A comparison window that starts before the first lead in the system shows "אין נתונים לתקופה
שלפני" (no fake "+100%"), and growth from zero reads "+N".
Pipeline, Table. **A click on a lead's name in the table opens the lead card** (`.lb-name-link`; ✎ on hover renames in place). The checkbox
column is one 60 px `.lb-selcol` for the header, every stage group's header (its color bar on the edge) and every row, the
checkbox centred in it (the drag handle sits on its edge), 18 px with a 2 px border; table links have `minHeight: 0` (the
global 44 px touch-target rule pushed the phone / email to the top of the row). **Table selection:** the checkbox column is pinned with `insetInlineStart` (RTL-safe — a `left: 0` pin used to
put it under the hover actions), the name column next to it; hover actions sit in a zero-width sticky slot at the inline end;
selected rows are tinted (`SEL_BG`) with an accent bar; Shift+click selects a range; "הצג רק נבחרים" filters the table to the
selection. **Selection & bulk:** every table row has a real
checkbox (controlled by `selectedIds`), each stage group and the header select all; the bar offers select-all, move to a stage,
merge (2 selected) and delete (asks once, leads go to the trash). **Undo & restore** (2026-10-25): a delete removes the row from `contacts`; the
admin keeps the whole lead in this browser's trash (`LEADS_TRASH`). Right after a delete (one or a bulk) a bar at the bottom says
"נמחקו N לידים · **בטל**" for 20 s (Ctrl / ⌘ + Z too; `undoDel` in `AdminPanel.jsx`). Undo and the trash's "שחזר" / "שחזר את כל ה-N"
(the trash is grouped by deletion — `trashBatches()`) go through `restoreLeads(ids)` → `POST /api/contacts?restore=1 { leads }` (admin):
`restoreRow()` (`lib/lead-restore.js`, tested) rebuilds **the same row** — id, `created_at`, stage, notes, tasks, form answers — as an
upsert on id, so a restore is never a new lead (no new-lead email, no WhatsApp welcome, no automations; the old restore re-POSTed it as
a new website lead and lost everything in `crm_data`). It waits for a DELETE still on its way, and a Meta lead's copy that the daily
`crm-sync` already copied again (same `metaLeadId`, new id) isn't restored twice (`existing` in the answer; the old id is dropped). **Merge** (`src/lib/leadMerge.js`, tested — `mergeLeads()` /
`mergeConflicts()`): from two selected rows or by holding a dragged Pipeline card on another card for 0.65 s ("שחרר כדי למזג");
`MergeDialog` picks the lead that stays and the values for conflicting name / phone / email; notes, tasks, tags, form answers,
stage history, the other message and `mergedFrom` are kept, then the other lead goes to the trash (nothing is deleted if the save
fails). Pipeline cards no longer shift while dragging (`NO_SHIFT` — the order in a column isn't saved). Meta form option codes read
as words (`prettyAnswerValue` / `prettyLeadText`: "3r" → "3 חדרים", "b34" → "3–4 מיליון").

**Projects (deals)** (2026-11-03, `lib/projects.js` + `lib/manual-lead.js`, tested; UI `src/LeadProjects.jsx`, list
`src/lib/projectsStore.js`): the properties / projects run in parallel — `{ id: 'p_…', name, color, town, status: active | archived,
aliases }` in `app_settings.lead_projects` (`GET / POST /api/meta/projects`, the server merges by id; deleting needs `removed`). A
lead's project = the one it was put in by hand (`crm_data.projectId` + `projectName`; `__none` = taken out) else the project whose
name / alias matches its campaign short name or listing (`projectOfLead()`; an archived project takes no new ones). `projectName`
is also what `leadProject()` / `leadProperty()` return, so `{property}` in the messages and "+ הוספת הפרויקט" follow it. The leads
board has a **project bar** — a **"פרויקטים ▾" dropdown** with every project in one list (search, ↑ ↓ Enter, "כל הלידים", each
project's town, leads, open and stage bar, "בלי פרויקט", + new, manage — `ProjectsDropdown`), then the 5 busiest as tabs (+N opens
the list); **campaigns become projects by themselves**: a campaign / listing with ≥ 3 leads that no project covers is created once
(`autoProjects()`, tested; the names are kept in `app_settings.lead_projects_auto`, so a deleted one never returns; a Meta copy's
`prop_title` reads as the short campaign name — "זרובבל 15 - v2 (כוונה גבוהה)" → "זרובבל 15"); **merging duplicates** ("ניהול
פרויקטים": "נראה כמו אותו פרויקט — כדאי למזג?" groups by the name without numbers / signs — `duplicateGroups()` —, or tick cards → "מיזוג"):
pick the name that stays or type one; `mergeProjects()` (tested) keeps one project with every merged name / alias as its aliases (new
leads from those campaigns join it by themselves) and `POST /api/meta/projects { …, removed, merge: { from, into } }` moves the leads
put by hand in a merged-away project (`crm_data.projectId` / `projectName`); the choice filters the
pipeline, the table, "תמונת מצב" and the follow-ups, `localStorage.afik_lead_project_filter`, plus a summary strip with the stage
bar); **a colored project chip** on every pipeline card, phone card, the table's "פרויקט" column and the lead card's details — a
click opens a picker (search, "בלי פרויקט", type a new name → create); the bulk bar's "שיוך לפרויקט"; **"ניהול פרויקטים"** (cards
with leads / open / the stage bar, edit name / town / color / campaign names, archive, delete — the leads stay —, and "קמפיינים בלי
פרויקט" → create from one). **"ליד חדש" is saved on the server now** (it used to add a row in this browser only): a dialog — name,
phone / email (one is needed), project (the bar's project by default; `ProjectSelect`: search, or type a new name → created), stage (the column's), where from (phone call / referral /
walk-in / website / Facebook-Instagram / Yad2 / other + details), a first note, "לשלוח הודעת פתיחה" (off) → `POST
/api/contacts?manual=1` (admin) → `manualLeadRow()` (source `manual_<from>`, `crm_data.origin.channel = 'manual'`), no new-lead
email / office WhatsApp, the welcome only when ticked.
**The project field in the lead card (2026-12-06 — the office: "improve the UX of the button with the word project"):** it was a tiny
"+ פרויקט" drawn as a bare browser button (the card never loaded `LP_CSS`). `ProjectChip size="field"` (`src/LeadProjects.jsx`, it now
carries its own stylesheet): a full-width 42 px field like the inputs around it — empty: a dashed field "בחירת פרויקט או נכס — או יצירת
חדש" with a folder icon and a chevron; set: the project's colour dot, its name, "שויך ידנית / לפי הקמפיין · <town>"; the picker opens as
wide as the field (260–440 px). QA: the scratchpad's `lp/qa.cjs`.
**The lead card, resizable and in the same calm design** (2026-11-03): the header is `.lc-head` (a soft avatar, the name 20 px
semibold, the campaign quietly after it, the stages as `.lc-stage` chips — a dot per stage, the current one filled —, quiet
hairline action buttons `.lc-act.quiet` with the channel's color only on the icon, one filled `.lc-act.primary` for the analysis,
`.lc-ib` icon buttons), tabs 14 px with a count pill, sections as hairline cards (16 px radius), 40 px inputs. **Sizing:** the
chat column's edge is a visible grip (`.lc-grip`, `Splitter` x — drag it, double-click resets), the chat's bar (`.lc-rail-bar`) has
width presets צר · חצי · רחב (`setConvWidth` → `--lc-conv`, kept in `afik_lead_card_conv_w2`) and ⤢ **"השיחה על כל הכרטיס"**
(`chatMax` → `.lc-body.chatmax`, one grid column; Esc or the button bring the details back), **"מקור הליד" never shrinks the chat**: it is a one-line summary by default (`afik_lead_card_info_v2`, '1' = open) and opens as a panel floating over the top of the conversation (`.lc-side.is-open`, ✕ / the ⓘ in the chat's bar closes it), so the chat keeps the whole column; the header's ⤢ puts the whole card on the screen (`cardFull`, `afik_lead_card_full`). **Phones** (≤ 640 px): the stages scroll in one row, the actions are a two-column grid with ✕ pinned to the corner, the conversation tab fills the screen (`calc(100dvh - 260px)`), one grid column with `minmax(0,1fr)` so nothing overflows.
**The lead card is wide and always shows the chat** (2026-11-03): up to 1800 × 1080 px; on a screen ≥ 1040 px its side column
holds the lead's source / details on top (a fold line, `localStorage.afik_lead_card_info`) and the whole WhatsApp conversation
under it with the message box (`LeadConversation`), next to every tab — details, notes & activity, tasks… (`afik_lead_card_conv_v2`,
on by default; the column drags, `afik_lead_card_conv_w2`); narrower screens get the conversation under the notes and in the chat
tab. Bigger tabs (48 px, 15 px) and fields (42 px, 14.5 px).
**The chat tab shows everything without scrolling (2026-11-12 — the office: "so we see the row with the templates and everything
needed instead of scrolling every time"):** with the side chat hidden, the tab was the AI summary card and under it a 72vh
conversation box inside a scrolling pane, so the message box's buttons (תבניות · צירוף · גלריה · קישור לשיחה · שלח) were below the
fold. Now the pane is filled exactly (`.lc-main.chatfill` in `src/LeadCard.jsx`, ≥ 981 px: a flex column, no scroll): the AI
summary is **one slim bar** (`LeadChatTab compact`: title, the chips, the summary's first line, "סכם את השיחה" / "הצגת הסיכום" —
opened it takes at most 46 % of the pane and scrolls inside; the choice is kept in `localStorage.afik_lead_chat_sum_open`, a fresh
summary opens by itself) and the conversation takes the rest (`flex: 1`, ≥ 300 px), so the whole composer is always on screen.
Phones (≤ 640 px): the conversation is `100dvh − 322px`, so its message box ends on the screen; the bar keeps only the title, a
line and the button. QA: the scratchpad's `cf/qa-chatfill.cjs` (`WIDE=1` hides the side chat, `W` / `H`, `SUM=1` = a lead with a
summary).
**One templates window on a computer (2026-12-29 — the office: "on desktop everything lies in layers; let it go up the whole height so it is easy to pick a template and see the
message"):** on a short laptop the lead card's window had ~300 px above the message box, so its rows, preview and footer lay on top of each other. From 900 px wide every "תבניות" (chats, inbox, Lead Center,
lead card) opens the same `ChatTemplatePicker` as a window over the whole screen height (`.ctp-win`, a portal, `useDesk()`): projects and stages · the list (two lines a message) · the message as WhatsApp
shows it, editable. A click shows a template, "הכנס לתיבה" / Enter / a double click puts it in the box, "שלח עכשיו" sends that template and returns to the conversation (`send(text, direct)` in
`LeadConversation`: the draft and the tray stay). The older `.lcv-quick` descriptions hold for phones and panes under 900 px only. QA: the scratchpad's `cmp/win.cjs` (`W`, `H`, `DARK=1`, `CHATS=1`).
**The chat tab of the lead card is the whole card on a computer (2026-12-29 — the office: "make the chat bigger on desktop, so we have room"):** from 1040 px, "שיחת וואטסאפ" = `.lc-body.chatview`: the conversation across the card
(also when the side chat is hidden) under one line with the AI summary; an opened summary is a 340 px column beside it (≥ 1200 px), so the chat keeps its height. On the other tabs the chat is 48 % by default and draggable; its ⤢ opens the
chat tab. The header is two rows (`.lc-head.w`: name + actions, then every stage; one row of stages from 1240 px), the chat's own name bar is gone there (`hideHeader`), and the lead's source is a button in the chat's bar. This replaces
`chatMax` and the older descriptions of the card's header. QA: the scratchpad's `cmp/wide.cjs` (`W`, `H`, `SUM=1`, `DARK=1`).
**Ready answers for every property on the site (2026-12-29 — the office: "once a property is published I want ready templates for it, a quick true answer from the information we have, and removing a project must take its templates
out of the chat; everything synchronized"; a chatbot will answer from the same facts later):** `lib/property-library.js` (light, in every chat screen) = 24 questions (`PROPERTY_TEMPLATES`: price, size, floor, parking, entry, where …, he + en) with
placeholders (`{p_price}`, `{p_entryLine}` …); `lib/property-templates.js` (server, tested) reads the values from the record (`propertyVars()`). **A fact the record lacks = no such template, never a guess**; the hidden address and a price
advertised as "בפנייה" stay hidden. `lib/property-templates-server.js` writes `app_settings.property_templates` { items, closed, seen } after every property save / publish / delete (`wa-catalog-kick`), a CRM project change and every tick; a failed or
empty read changes nothing. `loadConfig()` attaches it as `cfg.propertyLib` (`saveConfig()` drops it) and `templateList()` turns it into templates `pt_<property id>_<question>`: category "תשובות לשאלות", shown in the property's project and in the
search only (`pid`; never in the general lists). An edit of one keeps its placeholders, so a new price reaches it; a copy (`pid` on the template) too. The project = a known project with the same street and number, else the property's street.
**Leaving the chats:** hidden / sold / rented / deleted → its answers and its project's hand-written templates (`closed`); "הסרה מהצ'אט" (the templates window, the templates screen; managers) → `cfg.hiddenProjects`; an archived or deleted CRM project
too. Nothing is deleted: the templates screen lists them with "החזרה לצ'אט" (`keptProjects`), and says which facts a property lacks. Automatic messages can't use a template that is out. A hand-written template that says another price than its
property has is marked "לבדוק מחיר" (`priceClash()`; never changed by itself). Live check: the Lead tick workflow's `tplimg` = `props` / `props|run`
(public facts). QA: the scratchpad's `cmp/prop.cjs`.
**"מה המחיר?" of Hankin 41 (2026-12-30 — the office: "exactly 7,500,000 ש״ח, move-in in about a year, and attach the rendering from the site"):** `pt_1779870694263_price` has the office's wording, saved like any edit, with placeholders: `{p_priceNis}`
("7,500,000 ש"ח") and `{p_handover}` ("האכלוס צפוי בעוד כשנה.", `handoverLine()`: counted from the entry date and today, so it never goes stale; both are in the editor's list for every property). A property's own answer keeps its picture for whoever asks (`templateImage()`, `pid`): it used
to be dropped for a chat that isn't a lead in that project. To choose a picture: the site probe's `photos` action (`prop` = the id) puts all its photos on one numbered sheet; `tplimg=prop|<text>` says what the price answer reads like now.
**A project's own opening (2026-12-31 — the office: "the Hankin template isn't updated, it still says the old one"):** the opening was stored and was already the
project's own in `rules.welcome.byProject` (read that live before assuming it isn't); what still said the old thing was a second, ready "תשובה ראשונה" beside it and every answer calling the home "דירת גן". Lead tick's `tpladd` = `{ opening: { "<project>": id }, drop: [pt ids], types: { "<property id>": "דופלקס גן" } }` (`setOpening()`, tested)
sets it, takes the ready answer it replaces out of the lists, and `cfg.propertyTypes` = what the messages call a property when the office says it differently from its record (the site's record isn't touched).
**A phrase of a property's own text, live (2026-12-31 — Hankin 41 is a "דופלקס גן" on its page too):** Lead tick's `tpladd` = `{ property: { id, word, swap: [{ f, from, to }], run } }` → `savePropertyText()` (rules `lib/property-text.js`, tested: each phrase
exactly once or nothing changes; without `run` it only shows). It writes the table, Render's copy and the site; the marketing texts that still say `word` are only listed. "דופלקס גן" is a type in the quick form and the wizard.
**The client chooses the time (2026-12-30 — the office: "always end with "מתי נוח לכם לדבר?", let them decide, they are the clients"):** every answer about a property ends with that line, and no template offers a day or an hour any more ("היום או מחר?", "10:00 או 17:00?" are gone; a visit or a
meeting asks "איזה יום ושעה נוחים לכם?"). The same rule is in the prompts of the draft reply (`lib/wa-intel.js`) and the lead analysis; tested in `lib/property-templates.test.mjs`. The reply detection reads a time only when the client names one. Texts the office wrote are never changed. A value the stored
property library doesn't have yet counts as unknown: right after a deploy run `tplimg=props|run` before using a new `{p_…}` in a live template.
**The office's own and the projects' templates got that ending too (2026-12-30, the office approved):** by a phrase swap on the stored texts, never by sending old texts again (that would drop the office's edits, pictures and files):
Lead tick's `tplimg` = `texts|<public key>` reads every stored wording sealed (`lib/seal.js`), `tpladd` = `{ swap: [{ id, l, from, to }] }` replaces one phrase that is there exactly once (`swapWording()`, tested); the texts as they were are in `app_settings.templates_before_swap`.
**Follow-ups that sound like the person who called (2026-12-29 — the office: "very light, not like AI; like someone who spoke with you on the phone; to the point, clear, not generic"):** "לא ענה" was
rewritten (18), and **"פולו אפ" is a category of its own** (`after`, 15 templates `fu_*`: thoughts, the promised call, talked it over at home, a visit, after it, the price, the mortgage, what holds you back, go on or stop …) for whoever we already spoke
with; the after-call, interested and personal texts too. Every property has its own follow-ups (still on your mind, the price in your range, the entry date, come and see) and shorter answers, and is called the way people say it: `p_name` = "הבית בבן גוריון 17",
"המשרד במבוא קדם 5" (`shortName()`; a hidden address stays hidden). Rules, tested: one concrete question; no claim nobody checked ("יש לא מעט תנועה" is gone); no polite-machine phrases; a sentence never hangs when the project or a detail is unknown.
`officeEdit()`: an old wording of ours that was saved with a change of the picture gives way to the new one (`REPLACED`, hashes); a wording the office wrote is never touched. `tplimg=check` lists those (`edited`).
**The chats on a phone, and one templates window everywhere (2026-12-30 — the office: "fix the whole chats page on mobile, and the templates too"):** replaces the older descriptions of the phone's two-row composer, of `.lcv-quick` (deleted: the Lead
Center / lead card / inbox had a templates window of their own) and of the picker over the composer. **≤ 640 px (`usePhone()`, `src/lib/useMedia.js`):** an open conversation is a screen of its own (the system's top and bottom bars step aside, the back arrow brings them back); the
message box is one row, `src/ChatPlus.jsx`: "+" (files, gallery, booking link, emoji as tiles with words) · the text · "תבניות" · send; a template or a long text gets the whole width with the buttons under it. The return key is a new line on a touch screen, nothing opens the keyboard by
itself, and the newest message stays in view when the keyboard opens (ResizeObserver in both conversations). The suggestions are one line of names, gone while typing. The list starts with the search; "new chat" is next to it. **`ChatTemplatePicker` is always a window** (a portal): on a phone the whole
screen, "לפי פרויקט · לפי שלב · מומלצות", the search and one row of names, then the messages; a tap opens the message to read, edit and send. `TemplateQuickEdit` on a phone: the wording first, save always at the bottom. **What is in the box belongs to its chat:** the text, template, picture and files used to
stay in the box when another chat was opened (ready to go to the wrong person); `DRAFTS` in `GreenAPIChat.jsx` keeps them per phone number for the session, and a failed send returns to its own chat. QA: the scratchpad's `chm/shot.cjs` with `STEPS=./check.cjs` (`W`, `H`, `KB`: iOS's keyboard faked), `lc2/ph.cjs`.
**No jumps when the keyboard opens, and the templates window says what we answer (2026-12-30, the same evening — the office: "the screen still jumps when I open the keyboard; make it much clearer what we are answering"):** the older descriptions of
`useKeyboardViewport` are replaced by `src/lib/useKeyboardViewport.js`. iOS pushes the whole page up for a field under the keyboard and reports the keyboard's height only when it finished rising, so fitting the screen afterwards was two moves on every opening and closing (the header flew 300 px
away and back). Now the height is remembered per phone (`afik_kb_heights_v1`) and a tap fits the screen at once; a chat's own fields (`OWN`) are transparent for the one frame in which Safari decides whether to push. One move, the header never moves; no keyboard within 0.9 s = the screen returns. **A window
that covers the conversation must carry it:** on a phone the picker is headed "תשובה ל<שם>" with the project, their message (everything since our last one, when, and whether it was answered) stays on top and over our reply in the preview, and "עונות על מה ששאלו" comes first: `src/lib/answerMatch.js` (words only,
no AI, tested in `lib/answer-match.test.mjs`) finds the questions in it and the answers of the lead's own project; a question the property has no fact for offers "נבדוק את זה ונחזור", never a guess. QA: `chm/shot.cjs` with `IOS=1` (logs every movement of the header, the newest message and the box) and `STEPS=./ctx.cjs`.
**Not every message ends the same (2026-12-30, night — the office: "don't end them all with 'מתי נוח לכם לדבר?', only one or two opening ones; as human and as real as possible"; this replaces "The client chooses the time" above, except that we still never offer a day or an hour):** the question is only in `welcome` and
`welcome_prop`, and in one opening per project among the stored templates. **An answer says what was asked and stops there: no question at the end** (the office, minutes later: "don't end with needless questions, answer what they ask"; tested); follow-ups keep their one question, it is what they are for. Tested too: no closing line repeats more than 3 times in the library. The prompts of the draft reply and the
lead analysis say the same. **The templates window on a phone:** their message, "שאלו על" with a chip per question (a tap opens its answer; a fact the property lacks says "לא רשום בנכס" — `questionsOf()`), the property in one line, and rows that show the information itself (`gist()`: no greeting, no closing question); the tabs scroll away with the
list, and the message being sent is under theirs as "התשובה שלכם". QA: `chm/shot.cjs` with `ASK="…"` and `STEPS=./ans.cjs`.
**"שמירת תבנית" — the edited message takes the template's place in one click (2026-12-29, the office asked for it):** the button shows in every message box and in the templates window only once a
template's text was edited (`src/SaveTemplateButton.jsx`, `src/lib/useTemplateSave.js`): it re-reads the live config, overwrites that template's wording in the language the box was filled with (picture, files, name,
project and the other language stay) and offers "ביטול" for 14 s. `savedWording()` (`lib/template-edit.js`, tested) turns the message back into a template for everyone: the lead's name (typed by hand and "לרונן"
too) and values become placeholders, and `[[ … ]]` parts this lead didn't have stay. The pencil opens the editor with the edited text, for "save as a new template". Main admin / office manager only.
QA: the scratchpad's `cmp/save.cjs` (`W`, `H`, `CHATS=1`, `DARK=1`, `FAIL=1`).
**Lead card → "שיחת וואטסאפ"** (`src/LeadChatTab.jsx`): the whole WhatsApp conversation with the lead, read-only (`chat-history`,
200 messages, normalized by the pure `lib/chat-format.js` `normalizeChat()` — voice notes / media shown as markers), and an
**AI summary** = `POST /api/meta/chat-summary { lead }` (`lib/chat-summary.js`, tested; Claude `claude-sonnet-5-5`, structured
output, `fallbacks: 'default'`): summary, what the lead wants, topics, what was agreed, open questions, next step, suggested stage
(one click → `onUpdateStatus`), follow-up in N days (one click → `followUp`), temperature, who wrote last ("הליד מחכה לתשובה",
also a "!" on the tab). Stored as `crm_data.chatSummary` (with `msgCount`, so the tab says how many messages arrived since);
"שמור כהערה" adds it to `crm_data.notes` (kind `wa`). Voice notes are counted but not transcribed (Claude reads text, not
audio). The Claude call itself is `lib/claude-json.js` `claudeJson()` (key / admin-key / workspace handling), shared with the lead
analysis.

Analysis = `POST /api/meta/lead-analyze { lead }` (`api/meta.js` → `lib/lead-analyze.js`): builds a dossier (lead + crm_data,
WhatsApp history from Green API, `automation_log`, repeat inquiries in `contacts` / `meta_leads`, the matching listing from the
property catalog), scores it with the pure, tested rules in `lib/lead-intel.js` (0–100 with signed, explained factors, missing
info, next best action) and asks Claude (`claude-opus-5`, structured output, server-side refusal fallback) for a briefing that
may adjust the score by ±15. The result is stored as `lead.enrichment` (`version: 2`, `score100`, `grade`, `factors`, `brief`, plus
the legacy `score` 1–5 / `intent`). Without `ANTHROPIC_API_KEY` in Vercel the endpoint returns the dossier and the panel runs the
briefing through the Render AI proxy, merged with `mergeBrief()`. A key created outside a workspace gets a 400 ("not scoped to a
workspace"): create the key inside a workspace, or set `ANTHROPIC_WORKSPACE_ID` (sent as the `anthropic-workspace-id` header).

**Prospect research (SDR step):** before the briefing the panel calls `POST /api/meta/lead-research { lead }` (`lib/lead-research.js`):
Claude with the web search server tool checks the phone number (Israeli numbering plan: mobile / landline / VoIP, carrier, made-up
digits — `phoneCheck`, tested), the name (`nameQuality`: full / first-only / test-looking), and who the person is from public
sources (LinkedIn / Facebook / Instagram / company site / listings / directories), plus real-estate-professional signals, red flags,
rapport hooks and gentle verification questions. Rules live in `RESEARCH_SYSTEM`: public information only, no sensitive categories,
a match only when two independent signals agree, every claim with its URL (`normalizeResearch` drops the rest). The result is passed
into `lead-analyze` (`research` in the body → `researchText` in the dossier) and stored as `enrichment.research`; the briefing schema
carries `identityCheck`, `rapportHooks`, `openingLine`, `warmUpPlan`. The card shows it as "מי הליד — אימות ומחקר". Each step has
its own time budget (the research loop resumes `pause_turn` up to 4 times within ~48 s, `max_uses: 8` searches).

### Property share links (`/p/<id>`)

Every property has a short share link `https://afikhanahal.co.il/p/<id>` (`vercel.json` rewrite → `api/properties.js?share=<id>`,
rendered by the pure, tested `lib/share-page.js`). Link-preview crawlers (Facebook / Instagram / WhatsApp / LinkedIn / X / Telegram…)
get an HTML page with the property's Open Graph tags (title · place, price · specs, first photo as a 1200×630 JPEG from the image CDN, JSON-LD); people get
an instant 302 to `/?p=<id>#properties`, keeping `utm_*` / `fbclid` / `gclid` / `lang`. Hidden or missing properties get the
generic preview. The site's own share button uses the same link, and the landing UTM is kept for the whole session
(`sessionStorage.afik_utm`) so `crm_data.origin.utm` credits the ad even after browsing.

**Source of truth = the Supabase `properties` table** (`lib/property-store.js`, tested): Render keeps the list in RAM and its own
write to that table has been failing silently since June (properties saved since then lived in Render's memory only and would
vanish on a restart). So the site side fills the table itself: every admin save / delete is mirrored through Vercel
(`POST /api/properties?upsert=1` · `?remove=<id>`, `src/siteRebuild.js` `mirrorProperty` / `mirrorDelete` — while Render is
down that *is* the save), the intake "פרסם באתר" writes the table first (Render best-effort, 8 s), and `feed.reconcile()`
(after every change, daily, at deploy) copies into the table whatever Render or the last snapshot has that it lacks (never
overwrites). Render re-reads the table every 5 minutes, so it follows. Property ids are numeric (`Date.now()`; the key is a
BIGINT — never `intake-…` strings).

**Speed (Render sleeps on the free tier):** the public list (`/api/properties` without a token) comes from `lib/property-feed.js`
(tested): the `properties` table first (published rows, 3 s budget, no Render bandwidth at all; the admin fallback `feed.getAll()`
includes hidden ones), then Render if it answers within 2.5 s, otherwise a snapshot kept in Supabase `app_settings` (key `public_properties`,
rewritten only when the list changed; refreshed by `api/cron/warm.js` too), and as a last resort `dist/properties.json` — the
published list written at deploy time by `scripts/build-properties.mjs` (Vercel builds only; also seeds the snapshot). First-time
visitors paint the grid from that static file (`index.html` starts it as `window.__afikList`) and the live list replaces it; an
open property window always follows the freshest data. So the site never waits on a cold start.
**When Render is down for real (suspended, crashed — `x-render-routing: suspend-by-user`):** the snapshot is all the site has.
`GET /api/properties?health=1` (public, no secrets) says what is being served (`serving`: table / render / snapshot / static / none,
Render's status + routing, snapshot age and size); the admin home shows it as the "שרת הנכסים (Render)" tile (red = no data
anywhere → resume the service on Render). The admin panel offers its own copy of the list with `POST /api/properties?snapshot=1`
(`src/siteRebuild.js` `pushSnapshot`, on every admin load; only published properties): the server stores it only while Render
can't answer for itself (`feed.pushSnapshot`, tested), and every good admin read through Vercel refreshes the snapshot too. The
deploy (`scripts/build-properties.mjs`) falls back to the previous deploy's `properties.json` on the live site, so a build never
erases the static pages. The dev sandbox cannot reach the production domain: measure the live site with the "Site speed probe"
GitHub Action (`scripts/probe-site.mjs` — timings, edge-cache headers, landing-page markers, backend health, a phone-profile
browser visit on the real network and on Fast 3G, screenshots at 1/3/6/10 s in the run's artifact).
`/api/properties?one=<id>` returns a single published property (snapshot first); `index.html` starts that request for
`/?p=<id>` before the bundle loads (`window.__afikShared`) and `App.jsx` opens the property as soon as it arrives, with a
"טוען את הנכס…" overlay meanwhile. Crawlers on `/p/<id>` use the same fast lookup. The map in the property window sits in
its own `SectionBoundary`, so a failed map chunk never takes the page down.

**Instant landing pages (property visible in < 1 s on any phone):** `/p/<id>` is a real HTML page with the property already
drawn (photo, title, price, specs, WhatsApp / call) and its own Open Graph tags, so it paints with no JavaScript; the full site
(same `index.html` + bundle) loads underneath and takes over — `App.jsx` opens the property window with the embedded data
(`window.__afikShared`, `fresh` = the live re-check) and then fades the `#afik-pre` layer out. Rendered by `renderLanding()` in
`lib/share-page.js` (tested): at deploy time for every published property (`dist/p/<id>/index.html`, served by the CDN before
the rewrite) and by `api/properties.js` for newer ones (edge-cached for everyone, `s-maxage=60, swr=1d`). Saving / deleting
a property (admin panel, wizard, "פרסם באתר") calls `POST /api/properties?changed=1` (batched 15 s, `src/siteRebuild.js` →
`lib/site-rebuild.js`, tested): it refreshes the snapshot at once and, when `VERCEL_DEPLOY_HOOK_URL` is set, rebuilds the site
(max once a minute) so the static pages follow.
The landing page is tuned for a slow phone: a responsive photo (`srcset` 480/900/1400 through the image CDN, preloaded
after the viewport meta so the preload and the `<img>` pick the same size), an inline blurred placeholder (`__lqip`, a
24px JPEG fetched at build time; `SKIP_IMAGE_WARM=1` skips the CDN warm-up + placeholders), a lean head (no org JSON-LD,
no `#root` fallback text, no stray preconnects) and **photo-first loading**: the app's JavaScript starts (`afikBoot()`,
inert `afik-modulepreload` links + an `afik/module` placeholder script) only after the photo has arrived or 1.2 s; GTM /
GA4 and the property list download wait until the site is up (`window.__afikLanding`). Inside the property window the
GovMap SDK loads only when the map is within ~800px of the viewport, and the city photos on the homepage only when their
cards are near.

**Homepage static first screen:** `scripts/build-properties.mjs` also writes the hero and the property grid into
`dist/index.html` as a plain-HTML layer (`#afik-pre-home`, `lib/home-page.js` `renderHome()`, tested), so a first-time
visitor sees the real first screen with the HTML (~0.4 s) instead of after the bundle (1.1–2.1 s). Both languages are in
the markup (`data-pre-lang`); an inline script shows the layer only on `/` (never on `/admin-panel`, `/sell`, an old
`/?p=` link). Cards link to the instant pages `/p/<id>` and use the same cover URL as the app's cards (`cardImage()` =
`thumbImg`), so nothing downloads twice. `App.jsx` fades the layer out once it has rendered (a reader who had scrolled the
layer's grid lands on the real `#properties`). The layer's hero / properties texts come from `content/home.json`, the
same source as the app (see "Homepage content"). The landing pages are rendered from the plain template first.

Admin → property list → "שתף" (or ⋯ → "שיתוף ופרסום") opens `src/PropertyShare.jsx`: the link with a live preview, per-channel UTM
links (Facebook, Instagram, WhatsApp, colleagues, Yad2, Google; `utm_campaign=prop-<id>`), a custom UTM builder, ready-made post and
colleague texts (Hebrew / English), one-tap share buttons, a QR code generated in the browser (`qrcode`) and a Facebook debugger link.

**The office's new-lead email** (website forms in `api/contacts.js`, Meta leads in `api/meta.js`) is one shared template, `lib/lead-email.js` (tested): **Calling back first (2026-12-17 — the office: "a clearer button to call the number and get back to them, one font, mobile and
desktop"):** the header is the lead itself (the badge · אפיק הנחל, the name 24 px, "התעניינו ב<project / page>"), then "טלפון לחזרה": the
number 30 px as a `tel:+972…` link (`phoneDisplay()`: 050-685-5656 — it used to open WhatsApp) and two 50 px buttons, "התקשרו ל<first
name>" (brand indigo, `tel:`) and "וואטסאפ" — side by side, stacked full width under 560 px (a `<style>` media query; Gmail keeps it);
then the details rows (email, campaign, source in Hebrew — `PAGE_TYPES`: "עמוד באתר · פרויקט · 605" —, the time as LTR), the form
answers, the message, and an outline "פתיחת הליד במערכת הניהול" (`/admin-panel/leads?lead=<id>` for a website lead — `leadId`). The
admin's palette (indigo `#252E73` / `#2F3A8F`, warm paper `#F1EFEA`). Render check: the scratchpad's `mail-shot.mjs` (1000 + 390). **Meta leads (2026-12-17):** the form answers and the message come right after the call
block, before the details (what to know before calling); a hidden inbox preview line (`preview`: name · phone · project · the first two
answers) so the inbox list already says who and what; the subject is "🔔 ליד חדש ממטא: <name> · <project>"; the button opens the Lead
Center (`openUrl` = `/admin-panel/meta`). **A sample to see the design:** the Lead tick workflow's `leadmail` = `sample:site` · `sample:meta` · `sample:both` → the newest
website / Meta lead's email again, built with the current template, to the office address only (`ADMIN_NOTIFY_EMAIL`, never a campaign's
extra recipients), "[דוגמה לעיצוב]" in the subject; the answer is counts only. a 680 px card, contact details as short rows, then the message in its own full-width block — a form's "question: answer · question: answer" text becomes one line per answer (`messageParts()`), long answers in regular weight; everything the visitor typed is HTML-escaped and `dir="auto"` (an English message reads left-to-right); `page_<type>_<slug>` sources read as "עמוד באתר · …". **One font everywhere** (Gmail / Outlook drop `<body>` styles, so every element carries `font-family` — the heading used to come
out in a serif). **A Meta lead's email says what they asked about and what they filled in:** "התעניינו ב" (the campaign's short
name) and "מה מילאו בשאלון" — every form question with its answer (`metaFormAnswers()` → `cleanAnswers()`: Meta's
"?כמה_חדרים" / "5_מיליון_וצפונה" written as words, `inbox_url` and test values left out); the office's WhatsApp alert (webhook and
sync) lists the same answers.

## Render bandwidth budget (free tier: 5 GB / month — the site was suspended once for exceeding it)

Render meters every byte it sends. Rules that keep it near zero:

- **Render runs on the Free instance (the owner, 2027-01-01: no Render bill).** It was a Starter with a disk, about $7.25 a month. The server writes nothing to disk; photos are in Supabase Storage. It sleeps after 15 idle minutes, so nothing may depend on it being awake: `/api/stats` for visitors reads `site_config` (`lib/site-stats.js`), and the server's settings save reads the saved row before it merges. Never add a ping that keeps it awake, a disk or a paid instance.
- **The public site never calls Render directly.** Visitors get the property list, `/api/stats` (edge-cached 10 min)
  and everything else through Vercel; only an admin session (`sessionStorage.afik_admin_session`) talks to Render.
  The CRM webhook for a new lead is forwarded by `api/contacts.js` (reads `site_config.admin_settings` server-side).
- **Vercel asks Render conditionally.** The snapshot keeps Render's `ETag`; `lib/property-feed.js` sends
  `If-None-Match`, an unchanged list answers `304` with no body. A snapshot must therefore exist: it is stored in
  `app_settings`, or in `site_config` when that table is missing (health `store.table` says which).
- **Server code that needs the catalog uses the feed** (`lib/lead-analyze.js`), never a raw full-list download.
- The admin panel polls Render with `If-None-Match` (`condFetchJson`) and pauses in hidden tabs — keep it that way.
  The WhatsApp chat reads the legacy Render history once per contact per session (`GreenAPIChat.jsx`); its 8-second
  poll asks only Green API through Vercel. Photos never go inline (base64) into a property: the admin uploader falls
  back to the wizard's signed-URL upload to Supabase Storage and otherwise shows an error.
- **Inline photos (automatic):** photos stored inside a property as base64 are the single biggest cause of the overage
  and of slow loads (the live list was 1.9 MB for 10 properties, 17 inline photos). Four layers keep them out:
  1. every admin save (`saveProp` / `savePropSilent` / bulk sync / the wizard) first runs `externalizeInlinePhotos`
     (`src/inlinePhotos.js`): data-URL photos are uploaded through the wizard's signed URL (Supabase Storage, no Render)
     and replaced by their URLs; the wizard's logo is uploaded too;
  2. `POST ?changed=1` (after every save) runs `slimInlinePhotos` (`lib/slim-photos.js`, on top of the tested helpers in
     `lib/inline-images.js`): anything inline left in the `properties` table moves to
     `property-images/inline/<id>/<sha1>.<ext>`, straight through the table, so it works while Render is down;
  3. `api/cron/warm.js` runs the same every day;
  4. the admin home runs it by itself when `health.list.inlineImages > 0` (and `POST ?slim=1` runs it on demand).
  The list the site serves does not always come from that table (it was Render's list / the admin's copy in the
  snapshot, and the table Vercel reads held none of the 17), so the **list itself** is cleaned too: every feed that
  stores a list (`createFeed({ transformList })` in `api/properties.js`, `lib/site-rebuild.js`, the cron, the build)
  runs `slimList` (`lib/slim-photos.js`, tested — content-hashed, HEAD-checked, never uploads twice) before writing,
  `feed.cleanSnapshot()` cleans a snapshot stored before this (hash kept, so Render isn't re-downloaded), and the
  build cleans the deploy-time list and static pages. Render's own database is cleaned by the admin panel: once per
  session it re-saves any property that still has inline photos (upload first, then PUT with URLs).
  The Render server itself (`afik-hanahal-server` repo) should also stop writing base64 — none of this depends on it.
- **Meter:** the feed counts every byte Render sends to Vercel (`render_traffic` in the store, per month) and
  `health` reports it with the list's weight and inline-photo count; the admin home shows both as the "רוחב פס Render"
  tile (warn > 1.5 GB, red > 3.5 GB; warn on a heavy list or inline photos). Render's own number is on
  dashboard.render.com/billing → Included Usage; the meter sees only what goes through Vercel (not the admin panel's
  direct reads), so treat it as a floor.
- Check with the "Site speed probe" action: the "backends" section shows the list size and whether `If-None-Match` gets a 304.

## Supabase egress budget (free plan ~5 GB / month — the project was restricted on 2026-10-18 at 6.26 GB)

While restricted, every Supabase request answers `402` until the quota resets (Nov 6): the property list falls back to
Render / the snapshot / the static `properties.json`, new leads are kept in Vercel Blob (`lib/backup.js`) and still emailed /
WhatsApped to the office, and photos load only where the image CDN already cached them. Upgrading to Pro lifts it at once.
What used the bandwidth (edge logs): **videos** (a 43 MB property video downloaded again and again by our own "Site speed
probe" phone visit, because the property window loaded every video for its thumbnail), **oversized photo originals**
(5.5 MB PNG / 1–12 MB JPEGs that wsrv.nl fetches once per size and edge location) and Meta's crawler. Rules:

- **No video byte before the visitor presses play.** The property window shows a still (the video's thumbnail, else the
  first photo) with a play button; `playIdx` decides when the `<video>` mounts (`preload="auto"` only then). Thumbnails
  never use `<video preload="metadata">`. Other video players use `preload="none"`.
- **Photos are small at the source.** Uploads are compressed in the browser (1600 px JPEG) and sent with
  `cache-control: max-age=31536000`; `lib/shrink-photos.js` (tested) re-encodes any older original over 450 KB in place
  (same path, so every link keeps working; ≤1600 px JPEG through the CDN; 1-year cache) — daily in `api/cron/warm.js`, on
  demand with `POST /api/properties?shrink=1`; photos that don't get smaller are remembered in `app_settings.photo_shrink`.
- **Automated browsers never download media**: `scripts/probe-site.mjs` aborts video requests.
- Keep server reads narrow: never `select=*` on `contacts` / `meta_leads` in a poll; the full lead list (~310 KB) is read only
  by the automation run.
- **Back on the Free plan (2026-11-05, org afikhanahal-creator; the grace period ended that day).** Measured that day: database
  28 MB / 500 MB, Storage ~290 MB / 1 GB, egress ~20 MB a day (≈ 0.65 GB a month, ~13 % of 5 GB) — the REST answers travel gzipped
  (~27 % of their raw size; the biggest is the automation run's full contact list, ~490 KB raw, every 15 min). Guards since:
  **every public file has a one-year cache header** (`recacheStorage()` in `lib/shrink-photos.js`, tested: 119 old files — 84 wizard
  photos on `no-cache`, the videos and PDFs on one hour — re-uploaded in place, same path; daily in the cron ≤ 60 MB, on demand
  `POST /api/properties?recache=1`, probe action `recache`), so Supabase's CDN and the image CDN keep them; **a file that goes out on
  WhatsApp more than once is downloaded from us once** (`greenHosted()` in `lib/automations.js` + the pure `lib/green-host.js`,
  tested: ≥ 2 MB from its first send, ≥ 200 KB from its second, Green's `uploadFile` copy is kept 15 days and renewed after 13,
  the map in `app_settings.green_hosted`; any failure sends the direct URL) — a template picture in a bulk send was one Storage
  download per recipient, a property video would have been GBs; **a daily watch** (`supabaseWatch()` in `api/cron/warm.js`,
  `public.afik_usage()` in `server/usage-watch-migration.sql` (applied), rules `lib/supabase-watch.js`, tested): one WhatsApp a day
  to the office while the database or Storage passes 70 % of the free plan. Egress itself is only on the dashboard
  (supabase.com → the org → Usage). Never upload without `cache-control: max-age=31536000` to a public bucket.
- **Restricted again on 2026-11-06 — by STORAGE, and by the other project.** The quota is per **organization**: this project
  (305 MB) and the Kurkoos one (`kurkoos-cms`, 930 MB — 486 MB of Meta ad captures) shared the org, passed 1.1 GB together and
  every request of both sites answered 402 (the leads, the Lead Center, the automations: `auto-tick` `ok:false` from that night).
  The daily watch saw only this project's 305 MB and stayed quiet. Now: the two projects live in separate organizations (the
  owner moves `kurkoos-cms`: Project Settings → General → Transfer project); `supabaseWatch()` reads both projects (Kurkoos with
  its publishable key through `public.storage_usage()`, sizes only — kurkoos-group `scripts/storage/storage-usage.sql`), labels each
  problem with the project, and a **402 is an alert of its own** (`statusProblem()`); `wizard-upload-url` refuses an upload that
  would push this project past 90% of 1 GB (`uploadAllowed()`, the usage read at most every 10 min, a failed read never blocks)
  and a video is at most 100 MB (was 200 — a long video belongs on YouTube, with a link). Kurkoos keeps its captures small
  (1600px cards, `prune.cjs` for ads that stopped running, `up.cjs` stops at 75%). All in `lib/supabase-watch.js` (tested).
- **Back on 2026-11-06 ~17:15 Israel time** (the org upgraded to Pro, so the projects can be separated: a project can't be moved to a
  free org while its own org is restricted). Nothing was stored from Nov 5 22:44 until then. After an outage: the probe's
  `meta-sync,crm-sync` (3 new Meta leads; crm-sync also copied 68 old Meta leads that had no CRM copy, June–October, marked past the
  follow-ups so nothing is sent to them), and **the "Lead tick" workflow with `catchup=<minutes>`** (`auto-tick?catchup=`, ≤ 1440):
  `catchUpMessages()` over that window first, so every message of the outage — the office phone's included — is in `wa_messages`
  before the run decides who was contacted by hand. Website forms saved to Vercel Blob meanwhile move into Supabase the next time
  the admin loads the leads.
- **The bill (2026-12-06 — the office: "$33.94 a month is too much, cancel Pro"):** the org (`zafdyzlqcnntztxaokxy`) is still on **Pro**
  ($25 + each project's Micro compute, $9.46 × 2 minus the $10 credit = $33.94) and still holds **both** projects — the move of
  `kurkoos-cms` to an org of its own never happened. Measured that day: this project 30 MB database, 308 MB Storage, 0.37 GB egress a
  month; `kurkoos-cms` 172 MB, 705 MB Storage (`engine-media` 550 MB of ad captures), 3.45 GB egress. Together the Storage is ~1,013 MB —
  over the Free plan's 1 GB **per organization** (that is what restricted both sites on 2026-11-06), so downgrading the shared org as it is
  would restrict them again. The free way: **(1)** a new Free organization for Kurkoos → `kurkoos-cms` → Project Settings → General →
  Transfer project → that org; **(2)** this org → Billing → Change subscription plan → **Free**. Each org then has its own 1 GB / 5 GB, and
  the bill is $0. Kurkoos alone sits at ~70 % of Storage and egress: prune `engine-media` (kurkoos-group `prune.cjs`). Billing can only be
  changed by the owner in the dashboard — no tool here changes a plan.
- Measure with the Supabase edge logs (MCP `query_logs`, `source = 'edge_logs'`, sum `response.headers.content_length` by
  `request.path` / `request.cf.asOrganization`) and Usage in the Supabase dashboard.

## Vercel Fast Origin Transfer budget (free tier: 10 GB / month — 75 % was used in the first days of October 2026)

Vercel meters every byte a **function** sends to its edge (static files in `dist/` are a separate, much larger allowance).
Rules that keep it near zero:

- **Photos never go through a function.** `lib/img-url.js` (tested, shared by `src/App.jsx` `cloudImg`/`thumbImg`, the
  static homepage layer `lib/home-page.js` `cardImage` and the landing / share pages `lib/share-page.js`) sends every
  Supabase photo through the image CDN wsrv.nl **straight from Supabase** (`?url=<supabase public url>&w=600|1200&…webp`;
  og:image = 1200×630 JPEG). The old `/media/<bucket>/<path>` proxy (`api/properties.js?img=`) streamed full-size
  originals (100 KB–5 MB each) through a function on every edge miss; it is kept only for old links. Never point
  `<img>`, wsrv or og:image at `/media` again. `.map(cloudImg)` passes the index as the width — always `.map(u => cloudImg(u))`.
- **Every JSON answer is gzipped with an ETag**: `api/meta.js`, `api/seller-form.js`, `api/contacts.js` call
  `compressJson(req, res)` (`lib/http.js`, tested) at the top, so `res.json()` = `sendJson()` (gzip, ETag, empty 304 on
  `If-None-Match`, GET or POST). Other functions use `sendJson` directly.
- **Admin polls are conditional**: `condFetchJson` (contacts, properties), the WhatsApp chat's 8-second `chat-history`
  poll and 30-second `chat-list` poll send `If-None-Match` and get a 304 while nothing changed (`src/GreenAPIChat.jsx`).
  New polls must do the same, pause in hidden tabs, and not be shorter than they need to be.
- Public endpoints are edge-cached (`s-maxage`), including their error answers (`api/stats.js`), so a visitor never
  runs a function per page view.
- **Deployments:** Hobby allows 100 deployments a day (preview + production + deploy hook). Pushes to the `claude/*` work
  branches build no preview (`vercel.json` `git.deploymentEnabled`) — on 2026-10-19 previews were 68 of the 100 and production
  deploys were refused ("Deployment rate limited — retry in 24 hours"); the probe's `rebuild` action redeploys once the
  window frees up.
- **Deployment Storage (Hobby: 10 GB, every kept deployment counts; ~75 % on 2026-10-19 after ~210 previews + ~105 production
  deploys in 30 days).** Hobby is never billed for it: past 10 GB Vercel deletes old unprotected deployments at once and may
  block new deploys until space frees up. Keep the count low: no previews for `claude/*`, one production deploy per merged
  change, and the deploy hook (`lib/site-rebuild.js`, tested) rebuilds only when the published property list's hash differs
  from the last rebuild's, at most once every 2 hours (the daily cron catches a change that waited; the probe's `rebuild` sends
  `force=1`). In the dashboard: project → Settings → Deployment Retention → preview / canceled / errored 1 day, production 1
  week (the current production deployment is always kept).
  **75 % again on 2026-11-02 (team `afik-hanahal-s-projects`, ~4 production deploys a day, nothing deleted).** Two guards since:
  `.github/workflows/vercel-cleanup.yml` (daily, `scripts/vercel-cleanup.mjs` + the tested rules in `lib/vercel-cleanup.js`
  `pickDeletions()`: keep the 5 newest ready production deployments and everything from the last 7 days, previews / errored /
  canceled go after a day, never one still building; counts only in the log) — it needs the `VERCEL_TOKEN` secret (vercel.com →
  Account Settings → Tokens, scope = that team; optional variables `VERCEL_TEAM_ID` / `VERCEL_PROJECT`) and does nothing without it;
  and `ignoreCommand` in `vercel.json` (`scripts/vercel-ignore.sh` — Vercel caps the command at 256 characters; a longer one failed the deploy) skips a deploy for commits that only touch docs / `*.md`, `server/*.sql`, `studio-pack/`,
  tests and the probe / cleanup scripts. Batch small changes into one PR when you can — every merge is a kept deployment.
  **75 % again on 2026-11-16 — the cleanup had never run:** `VERCEL_TOKEN` was never added, and the job answered "nothing to
  do" and passed every day, so not one deployment was deleted. Now the job **fails** while the secret is missing (GitHub tells the
  owner), runs twice a day (`17 3,15 * * *`), cleans **every project the token sees** — this site, `kurkoos-group` and any later
  one share the team's 10 GB (`pickProjects()`; `VERCEL_PROJECT` = a comma list narrows it) — and keeps only the 3 newest ready
  production deployments of each project plus anything younger than a day (`CLEANUP_DEFAULTS`, tested; ~12 deploys a day across
  both sites made 7 days ≈ 84 kept deployments). The token: vercel.com → Account Settings → Tokens → scope
  `afik-hanahal-s-projects`, then this repository → Settings → Secrets and variables → Actions → `VERCEL_TOKEN` (never in chat or
  code). A second net that needs no token: each project → Settings → Deployment Retention (shortest for preview / errored /
  canceled and production).
  **Old projects deleted (2026-12-22 — the office: "clean what isn't relevant so we don't pay for nothing"):** the workflow's `report`
  input listed the team (Hobby, $0) and three projects with no repository and no deployment for 6–7 months — `album-studio`,
  `solaya-chatbot`, `hod-hasharon-6446` — deleted with the office's approval through the `delete_projects` input
  (`DELETE_PROJECTS`, `pickProjectDeletions()` in `lib/vercel-cleanup.js`, tested: exact names only, never a project linked to Git
  or deployed in the last 60 days, never `afik-hanahal` / `kurkoos-group`; with `dry_run` it only says what would go).
- Measure with the "Site speed probe" action, `actions: traffic`: wire size, gzip and the 304 of every API answer, and
  the photo sizes through the CDN. Usage itself: vercel.com → the team → Usage → Fast Origin Transfer.

## GovMap parcel map (`src/GovMapWidget.jsx`)

The property modal and the property wizard show a GovMap map zoomed to the property's gush/helka. The parcel point
is resolved server-side by `GET /api/properties?parcel=<gush>-<helka>` (`lib/parcel-locate.js`, tested), which asks
several GovMap sources in parallel (new-platform parcel WFS, open-data `Parcels_ITM` WFS, the new search autocomplete,
legacy TldSearch) and answers with the first one that finds the parcel, in ITM, Web Mercator and WGS84; hits are cached on
the CDN for a month. The widget starts that lookup on mount (in parallel with the SDK download), caches it per page and in
`localStorage` (`afik_gm_parcel_v1:<gush>-<helka>`), and opens the map directly on the parcel (`center` / `level`) when the point is known. The
widget zooms with `govmap.zoomToXY` (ITM, level 13), verifies the landing through the map's `EXTENT_CHANGE` events
(switching to Web Mercator / level 10 if the SDK didn't move), and always shows a status chip (locating / shown /
not found + "פתח ב-GovMap" + retry) instead of failing silently. The legacy `es.govmap.gov.il/TldSearch` service
alone is no longer relied on.

## Public site: the top bar and the side menu

**The side menu on a phone was a 62px strip (fixed 2026-11-12):** the mobile rules for the top bar were written on the bare `nav`
element (`nav { height: 62px !important; padding: 0 14px !important }`, the safe-area padding, the icon sizes), and the side menu
(`.nav-panel`) is a `<nav>` too since the accessibility pass — so under 768px it opened as a strip with only the logo and ✕ while the
page behind it was blurred. The top bar is now `<nav className="site-nav">` and every such rule is written on `.site-nav`. **Never
style a bare element (`nav`, `section`, `header`…) in the site's global CSS** — the admin, the seller form and the menu share the
page (the same bare rule had been squeezing the admin's bottom bar to 62px without its home-indicator padding; it is 58px + the safe
area now, as its own CSS says). QA: the scratchpad's `menu/qa-menu.cjs` (iPhone 13, a 360px Android, a 768px tablet, desktop: the
menu is as tall as the screen, the links show, a link and ✕ close it).

## The listings, as good as Yad2's, in the site's own design (2026-12-27)

The office: "improve the properties area and the pages so they are no less good than Yad2", after the redesign of the whole site was withdrawn: **the look stays the
site's** (night blue, periwinkle, green, Rubik, and its light theme); only the properties section, the property page and the admin gallery changed. Yad2 itself is blocked in the cloud.
**Rules** (pure, tested): `lib/prop-view.js` (headline = the street, place line, order, `onSite()`, spec table, amenities, monthly payment, listing number, `listingGaps()`),
`lib/price-history.js` (a lowered price is kept by `lib/property-store.js` on save; "ירד ב־…" for 60 days, `hidePriceDrop` turns it off), `lib/listings-map.js` (a drawn map of the
coast: how many listings per town, never an exact place). **Sold / rented leave the list by themselves** unless `showSold`; their `/p/<id>` stays and says so.
**One stylesheet for the app and the HTML drawn before it:** `lib/listings-style.js`, every rule under `.ls` through `lib/scope-css.js` (`.day` = light theme). Classes: `ls-*` section,
`pc` card, `pw-*` property page, `vw` photo viewer, `sh` phone filter sheet. App: `src/listings/` (`Properties.jsx`, `PropertyWindow.jsx`, `ListingsMap.jsx`, `kit.jsx`); it replaced `PropertyCard` and
`PropertyModal` of `App.jsx`. Static: `lib/listings-static.js` (homepage, `/properties/`) and `renderLanding()` in `lib/share-page.js` (`/p/<id>`). **Change a card in both places.**
**The section:** projects strip · kinds with counts · town, type, price, rooms and "סינון נוסף" · removable chips · sort · cards / rows / map · "עדכנו אותי" when something fits
(a lead with what they searched for; the office answers by hand, nothing is sent by itself). **A phone shows large cards that swipe sideways, the next one peeking in** (`Swipe` in `Properties.jsx`; the office, 2026-12-28: "as they were, not in a column"), never rows by default; rows and the map are one tap away, filters and sorting in a sheet, no projects strip. A property opened on the site is a step in the history (`setPropInUrl`), so a phone's Back closes it and returns to the same card. **The page:** photos, a bar that names the property,
key numbers, text, every fact in rows, amenities, map, mortgage, a price card with WhatsApp and call, similar listings. While it is open the list behind has `visibility: hidden`
(its late arrival counted as a layout shift). **Admin:** cards or rows, "חסר: …" per property with a "חסרים פרטים" filter, "נמכרו", the live switch says what the site really shows.
**A photo opened big is always whole, and a price never touches a number (2026-12-31 — the office: "54 million in green, that isn't the price; every photo is cut on a large screen"):** the viewer's stage (`.vw-s`) needs its own
`grid-template: minmax(0,1fr)`, or a photo is drawn at its natural height, past the strip and the screen; on a screen under 480 px high the strip steps aside. In the page's top bar the street ("גולדה מאיר 5") and the price beside it are each in a `<bdi>`: two numbers with
only a space or a margin between them read as one in Hebrew (54,650,000). QA: the scratchpad's `vwr/chk.cjs` (six photo shapes × six screens, the bar read glyph by glyph).
QA: the scratchpad's `lst/` (`flt.cjs` every filter and the page, `var.cjs` widths / light / English / static layers, `axe.cjs`; `DIST=` = another build). Live since #484 (approved from screenshots); live check: the site probe's `homes` action
(cards, the three views, a parcel and a Google map, the sold page).

## Real-estate calculator (`src/RealEstateCalc.jsx`) — the ₪ field and the layout

(2026-11-22 — the office: "improve the calculator on mobile and desktop; there is an unclear bug with the property-price field".)
**Three bugs in the ₪ field** (`MoneyField`): (1) **a second frame inside the field** — the site's global
`:where(a, button, input…):focus-visible { outline … !important }` (`App.jsx`) drew its outline on the `<input>` inside the
wrapper that already has the focus ring, and `input { font-size: 16px !important; border-radius: 8px }` shrank the number; the
calculator's CSS now switches both off for `.rcx .rcx-field input` (the ring is the wrapper's `:focus-within`, 22 px / 20 px on a
phone — never under 16 px, iOS zooms). (2) **the whole form slid under the screen's edge once a price was typed** — a text
`<input>` has a width of its own (20 characters), so when the ✕ appeared the field's min-content passed the phone's width and the
`1fr` grid column grew by 15 px (RTL: off the left edge); the input is `width: 0; flex: 1 1 0` and every grid track is
`minmax(0, 1fr)`. (3) **the caret jumped to the end** on every key (the value is re-formatted with commas) and **Backspace right
after a comma did nothing** — `change()` counts the digits before the caret, `place()` puts it back after the same digit
(`useLayoutEffect`; a microtask when nothing changed), and a deleted comma takes the digit next to it (Delete = the one after).
The field itself: the page's direction — ₪ tile at the start, the number next to it (`dir="ltr"`, right-aligned in Hebrew), ✕ at
the end (keeps the focus; `clearable={false}` while the equity shown is the computed one), Enter closes the keyboard, and the
amount in words next to the label (`Words` / `human()`: "2.45 מיליון ₪" · "₪2.45M" — a missing zero is seen at once). **The equity
field** only visited (focused and left unchanged) goes back to following the percent (`cashSeed`); it used to lock the amount.
**Layout:** quick amounts are always one row of equal chips (`.rcx-chips`; they wrapped to a lone second row); choice cards are
equal columns on a wide screen and full-width rows ≤ 560 px (`.rcx-opts`, `--n`; 2 + 1 uneven cards before); loan + equity sit side
by side on every screen (`.rcx-pair`, `Stat compact`); on a wide screen the window keeps one height (`min(90vh, 740px)` — it grew
and jumped under the mouse when a result appeared) and the tabs are one row (icon beside the label); on a phone the year badge
moves to the kicker line. **The accessibility button** (`#a11y-btn`) docks in the calculator's header next to ✕ while it is open on
a phone (`html.rcx-open`, `.rcx-open-ltr` for English) — floating, it covered the fields' text. **Never rely on an inline
`outline: none` / `font-size` on an `<input>` of the public site** — the global rules are `!important`; override them in a scoped
class. QA: the scratchpad's `calc/qa-calc.cjs` (iPhone 13, a 360 px Android, English, 1440 and 1024 desktop: one frame, caret,
delete on a comma, no element wider than the screen on every tab, one row of chips, equal cards, the equity rules, the
accessibility button, one window height) and `calc/shots.cjs` (`PHONE=1`, `LIGHT=1`, `EN=1`).

## The hero's typing line has no pause button (2026-12-06)

The office asked to remove the small ❚❚ button next to the hero's typing line. The legal way to stop moving content
(IS 5568 · WCAG 2.2.2) is now the accessibility menu: its "עצור אנימציות" (`html.a11y-noanim`) also pauses everything
`useMotionPaused()` drives — the typing line shows its first line, the ticker and carousel stop (a MutationObserver on the
`<html>` class in `src/App.jsx`). The services ticker and the testimonials keep their own `MotionToggle`.

## Public site performance rules (keep scrolling smooth on slow phones)

Measured on a mobile profile (CPU ×4): the homepage used to burn ~40% CPU at rest and scroll at ~12 fps. What fixed it,
and what must not come back:

- **No page-level React state that changes on scroll or on a timer.** The hero parallax moves its blobs through refs
  (`parallaxRefs`, one rAF per frame); the active nav item is a ref (`activeNavRef`) that toggles classes directly; the
  typewriter is its own `<Typewriter>` component (and pauses off-screen). `App` re-rendering re-creates the whole page.
- **Heavy sections and `PropertyCard` are `memo`-ized**, the site `ThemeCtx` value is `useMemo`-ed (`siteThemeValue`) and
  their callbacks are stable (`useStableFn`: `openContactStable`, `openPropertyStable`). Keep new props stable too.
- **Animations: `transform` / `opacity` only** (compositor). No infinite `box-shadow` / `text-shadow` / `background` /
  `filter` animations (the WhatsApp pulse is a `::after` ring, `SectionBadge` is a rotating conic gradient in CSS). No
  `backdrop-filter` on things that scroll in numbers (property cards) or on the opaque navbar. SVG SMIL animations run only
  while visible (`useSvgAnimationsWhenVisible`).
- **framer-motion is not used on the public page** (it stays in `SellerForm`, its own chunk); `qrcode` is admin-only
  (`vendor-qrcode`). Check `dist/index.html`'s preloaded chunks after adding a dependency.
- `.prop-card` has `content-visibility:auto` (off-screen cards aren't laid out / painted).
- **The font is ours, and nothing paints before it (2026-12-06 — the office: "a tenth of a second of an old font that jumps, also when
  arriving from Google").** Rubik came from Google Fonts in a stylesheet loaded after the page (`media=print` + `display=swap`, two more
  servers), and the static first screen (`lib/home-page.js`) and the instant property pages (`lib/share-page.js`) forced the page visible
  at once (`opacity:1!important`) — so a visitor from Google saw the fallback font, then Rubik. Now `public/fonts/rubik-{hebrew,latin,
  latin-ext}.woff2` (the variable font, every weight in one file, 9 / 35 / 19 KB, SIL OFL — `public/fonts/LICENSE-Rubik.txt`; one-year
  `immutable` cache in `vercel.json`) with the `@font-face` rules inline in `index.html` (and `RUBIK_FACES` in
  `scripts/build-content.mjs` for the static pages), the Hebrew and Latin files preloaded, and the reveal waits for
  `document.fonts.load()` of Rubik 400 / 700 / 800 in Hebrew + Latin — never longer than 700 ms (`document.fonts.ready` alone resolved
  before any text was laid out). The static first screen, the landing pages and the content pages wait the same way (the content pages
  got `html{opacity:0}` + `REVEAL_JS`). The Hebrew face is declared **last**: ₪ (U+20AA) is in both the Hebrew and the Latin-ext ranges,
  and the last rule wins — declared first, every page downloaded the Latin-ext file for the ₪ alone. Never load Rubik from Google
  Fonts again. QA: the scratchpad's `font/qa.cjs` (a first visit on Fast 3G / slow 4G: when the page shows, whether Rubik was ready,
  frames in a fallback font — 0 on /, /process/, /services/…, /p/<id>, /en/; build the static layers with `font/fake.cjs` +
  `PROPS_SNAPSHOT=1 SITE_ORIGIN=http://127.0.0.1:4799 RENDER_URL=http://127.0.0.1:4799 SKIP_IMAGE_WARM=1 node scripts/build-properties.mjs`).
