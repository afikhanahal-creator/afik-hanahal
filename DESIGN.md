# Afik Hanahal CRM: design system rules

This file has the rules for building and changing any screen of the admin (`/admin-panel`), including screens that come from a Figma design
(Figma MCP). The public site (`src/App.jsx`, the content pages) keeps its own palette and is out of scope here. `CLAUDE.md` holds the
product rules, and they win over this file.

**Mode: Operate.** People here are doing a task: calling a lead, answering a chat, publishing a property. Every screen should be easy to
scan, consistent with the rest of the system, and calm. Patterns users already know (Monday, HubSpot, WhatsApp, iOS) are welcome.
Decoration is not.

## 1. Colors (tokens)

All tokens are CSS custom properties on `html[data-admin-theme="dark" | "light"]`, defined in `src/adminTheme.js` (`ADMIN_THEME_CSS`).
They switch the whole admin, portals included, when the theme changes (`useAdminTheme()`: dark · light · system, `localStorage.afik_admin_theme`).

| Role | Token | Light | Dark |
|---|---|---|---|
| Page / app background | `--au-bg`, `--au-page` | `#F6F4EF` (warm paper) | `#0C0D14` (ink) |
| Card | `--au-card` (+ `--au-card-shadow`) | `#FFFFFF` + a 2-step soft shadow | a 3 % warm overlay, no shadow |
| Surfaces | `--au-s1` · `--au-s2` (popover / input) · `--au-s3` (inset) and their `-line` | white · white · `#F9F7F2` | overlays · `#14151F` |
| Hairlines | `--au-line`, `--au-line2`, `--au-divider` | warm `rgba(46,40,32,.07–.17)` | `rgba(236,232,222,.06–.16)` |
| Text | `--au-text` · `--au-text2` (74 %) · `--au-text3` (58 %) · `--au-text-dis` | `#1B1E33` | `#ECE8DE` |
| Brand (fills, white text on it) | `--au-brand` | `#2F3A8F` (the AH indigo) | `#4B57AE` |
| Brand as text | `--au-brand-text` | `#2A3383` | `#B9C0F0` |
| Brand tints / lines | `rgba(var(--brand-rgb), a)`, `--au-brand-soft` | | |
| Accent (sparingly: section labels, the active mark) | `--au-accent` | bronze `#80613A` | `#C9A66B` |
| Status text | `--au-green-text` · `--au-amber-text` · `--au-red-text` | `#2A7A52` · `#8A5A12` · `#9E3A33` | `#74C69A` · `#E3B566` · `#EE9A92` |
| Overlays / elevation | `--au-overlay`, `--au-shadow2` (dialogs), `--au-shadow3` (popovers) | | |
| Tints for text / surfaces | `rgba(var(--ink), a)` · `rgba(var(--ov), a)` | | |

In JS, use `T` from `src/automationsUI.jsx`, which mirrors these as `var(...)` strings (`T.text`, `T.s2Line`, `T.brandText`,
`T.amberText` …), or `C` from `useTheme()`. Status fills (dots, bars) come from one earthy scale: sage `#2F8A5F`, ochre `#C08A2E`, brick
`#B4453F`, slate `#3D6E99`, plum `#7A5FAE`, terracotta `#B8693A`, teal `#3E8E9C`. Pipeline stages share it (`src/lib/pipelineStages.js`).

**Never** hardcode a neon literal (`#22C55E`, `#0073EA` …) or append a hex alpha to a CSS variable. Text tokens pass WCAG AA in both
themes; keep it that way.

**Motion** lives in `src/adminFeel.js` (`ADMIN_FEEL_CSS`, injected last, specificity 0):

```css
--ease-out: cubic-bezier(.23,1,.32,1);      /* things that enter */
--ease-drawer: cubic-bezier(.32,.72,0,1);   /* sheets and drawers, 320 ms */
--tr-fast / --tr-ui                         /* colour, border, shadow, opacity, transform: never `transition: all` */
```

Every button / tab / option scales to 0.97 on press (rows 0.985). Hover effects that move something are wrapped in
`@media (hover:hover) and (pointer:fine)`. Respect `prefers-reduced-motion`.

## Typography

Rubik (self-hosted, `public/fonts/`), one family for everything. Fixed scale: page title 22 px (20 on a phone), section 15–16 px
semibold, body 13–14 px, meta 11.5–12.5 px, KPI numbers 22–28 px with `font-variant-numeric: tabular-nums`. Weights 500 / 600 / 700, and 800
only for the greeting. On a touch screen, inputs are 16 px (so iOS doesn't zoom).

**Shape:** cards 14–16 px radius, controls 10 px, chips and pills 999 px. Use either a border or a shadow, not a 1 px border under a big
soft shadow.

## 2. Components (`src/automationsUI.jsx`, use these before writing a new one)

`Button` (variant `primary` · `ghost` · `danger`), `IconButton`, `Toggle`, `ModeSwitch`, `FilterChip`, `Badge`, `StatusPill`, `StatTile`,
`Card`, `SectionHead`, `Field` + `inputStyle`, `Modal`, `Drawer`, `Popover` (a bottom sheet on a phone) / `MenuButton` / `MenuItem`, `ConfirmProvider` /
`useConfirm`, `SaveBar`, `useToasts`, `EmptyState`, `Skeleton`, `InlineError`, `ProgressBar`, `CopyField`, `PhonePreview`.

```jsx
import { T, Button, Card, SectionHead, FilterChip, EmptyState } from './automationsUI.jsx'
<Card><SectionHead title="פולו אפים" count={n} right={<Button variant="primary" onClick={add}>משימה חדשה</Button>}/>…</Card>
```

Shared pieces you will need on CRM screens:
- **Stages:** `StagePicker` / `StageList` (`src/StagePicker.jsx`).
- **Projects:** `ProjectChip` / `ProjectSelect` (`src/LeadProjects.jsx`).
- **Faces:** `WaFace` (`src/WaFace.jsx`).
- **Dates:** `DateTimePicker` (`src/DateTimePicker.jsx`).
- **Resizable panes:** `Splitter` (`src/Splitter.jsx`).
- **Filter bar:** `FilterBar` (`src/MarketFilters.jsx`).
- **Chat:** the conversation (`src/LeadConversation.jsx`) and the composer (`src/ChatComposer.jsx`).

The architecture is one React function component per screen (one file per screen under `src/`, named after it and ending in `Tab.jsx`, e.g. `src/DocumentsTab.jsx`), lazy-loaded by `src/AdminPanel.jsx`
(`lazyWithRetry`). Each screen injects its own scoped CSS string through a `<style>` tag, prefixed per screen (`.lb-` leads board, `.lc-`
Lead Center, `.wa-` chats, `.pg-` properties, `.ma-` Marketplace …). Pure logic lives in `src/lib/*.js` and `lib/*.js` with `node:test`
tests next to it. There is no Storybook: the QA scripts in the scratchpad (Playwright, fake data, 390 + 1440, light + dark) serve as
the visual reference.

## 3. Stack

React 18 + Vite 5, plain JavaScript (no TypeScript). Styling is inline style objects with tokens, plus a scoped CSS string per screen (no
CSS modules, no Tailwind in the admin). Libraries: `@dnd-kit` (drag), `framer-motion` (the seller form only), `lucide-react` /
`react-icons` (only through the brand adapters, see section 5). Builds and tests: `npm run build` (Vite, then the static content
builder) and `npm test` (`node --test`).

## 4. Assets

- **Repository images:** `public/img/` (served at `/img/…`, 1-day cache), indexed by `lib/site-images.js`.
- **User uploads:** Supabase Storage `property-media` (public, one-year cache). Photos are compressed in the browser to ≤ 1600 px JPEG
  before upload.
- **Displaying photos:** always through the image CDN wsrv.nl (`lib/img-url.js`, `imageThumb()`), never through a Vercel function.
  Never put base64 in a record.
- **Fonts:** `public/fonts/rubik-*.woff2`.

## 5. Icons

The brand icon family is in `src/brandIcons.jsx`: a 24 grid, 1.6 stroke, square ends, and a "ground line" under things that stand on land.

```jsx
import { BIcon, BrandTile, BrandEmpty, bi } from './brandIcons.jsx'
<BIcon name="building" size={18}/>           // inline
<BrandTile name="people" tone="var(--au-brand-text)"/>   // a framed KPI / section mark
Icon={bi('calendar')}                        // where a component expects an icon component
```

`src/brandIconAdapters.jsx` maps the Font Awesome / Lucide names the code already used to brand shapes. Import those names from the
adapter, never from the library. Names are short and lowercase (`people`, `chat`, `doc`, `funnel`, `megaphone` …): see
`BRAND_ICON_NAMES`. No emoji as interface. A new icon is a new entry in `SHAPES`, in the same style.

## 6. Layout and responsive

- **Shell:** a sidebar (folds to 72 px), a top bar, and a main pane (`.admin-main-pane`). Full-screen tabs (`FULL_TABS`) fill it.
- **Phone (≤ 640 px):**
  - The bottom bar (ראשי · לידים · צ׳אטים · מרכז לידים · נכסים · עוד) and a compact header with the screen name and search.
  - One pane at a time.
  - Floating action buttons (`.lb-fab`) sit above the bottom bar.
- **Breakpoints:** 640 (phone), 900 (drawer sidebar), 1000–1280 (two columns to one).
- **Responsive by structure,** not fluid type. Prefer container queries for components that live in panes of varying width.

Phone rules:
- **Fit:** nothing wider than the screen, targets ≥ 40 px.
- **First screen:** content must show on the first screen, before chrome. Fold toolbars into one sideways-scrolling row with a soft
  edge.
- **Bottom sheets** instead of popovers.
- **Keyboard:** the keyboard never covers a window's buttons (`useKeyboardViewport`).
- **Overflow:** overlays escape their container (portal / `position: fixed`).

## 7. A new screen, step by step

1. Use the tokens and `T`, never literals. Light and dark.
2. Build from the shared components. Add a new one to `automationsUI.jsx` only if it will be reused.
3. Bilingual: every string `he` + `en`, Hebrew RTL first (logical properties: `insetInlineStart`, `marginInlineEnd`).
4. Cover every state: loading (skeleton), empty (`BrandEmpty` that explains what to do), error (words plus a retry), disabled, focus.
5. Phone first: check at 390 and 1440, light and dark (the Playwright audit and screenshot scripts kept in the session scratchpad).
6. From Figma: map the design's colours, type and spacing to these tokens. Never copy its hex values or its icons; draw them with `BIcon`.
