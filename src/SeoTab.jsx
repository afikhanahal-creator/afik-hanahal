// Admin "SEO וחשיפה" (/admin-panel/seo): what the SEO agent found on the live site (scripts/seo-agent.mjs, daily on GitHub
// Actions → seo_runs), Google Search Console (lib/gsc.js, once the service account is added to the property), what an AI answer
// engine says about our questions (lib/seo-ai.js — Claude + web search, weekly), the keyword map and link opportunities
// (src/lib/seoPlan.js), the content drafts waiting for approval (/drafts/index.json) and where the site's leads came from
// (src/lib/seoLeads.js). Every number on it is measured; what isn't connected says so and how to connect it.
import { useEffect, useMemo, useRef, useState } from 'react'
import { adminToken } from './adminAuth.js'
import { RULES } from '../lib/seo-audit.js'
import SeoIndex from './SeoIndex.jsx'
import SeoAsk from './SeoAsk.jsx'
import SeoOverview, { OVERVIEW_CSS } from './SeoOverview.jsx'
import { BIcon } from './brandIcons.jsx'
import { KEYWORDS, LINKS, OUTREACH_DRAFT } from './lib/seoPlan.js'
import { leadSourceStats, CHANNEL_HE } from './lib/seoLeads.js'

const ORIGIN = 'https://www.afikhanahal.co.il'
const WORKFLOW = 'https://github.com/afikhanahal-creator/afik-hanahal/actions/workflows/seo-agent.yml'
const TXT = {
  he: {
    title: 'SEO וחשיפה', sub: 'איך מוצאים אתכם בגוגל ובמנועי ה-AI, ומה כדאי לשפר',
    main: { overview: 'סקירה', ask: 'שאלו את גוגל', google: 'גוגל ו-AI', site: 'בדיקת האתר', grow: 'תוכן ופניות' },
    tabs: { overview: 'סקירה', ask: 'שאלו את גוגל', issues: 'בעיות', pages: 'עמודים', index: 'אינדוקס', changes: 'שינויים', gsc: 'חיפושים ועמודים', ai: 'תשובות ב-AI', kw: 'מילות מפתח', content: 'תוכן לאישור', links: 'קישורים', leads: 'פניות מהאתר' },
    lastRun: 'בדיקה אחרונה', never: 'הסוכן עוד לא רץ', runNow: 'הרצה ב-GitHub', sev: { P0: 'דחוף', P1: 'חשוב', P2: 'כדאי', P3: 'קטן' }, prio: { P0: 'ראשונה', P1: 'גבוהה', P2: 'בינונית', P3: 'נמוכה' }, score: 'ציון האתר', pages: 'עמודים שנבדקו', broken: 'קישורים שבורים', avg: 'זמן תגובה ממוצע',
    history: 'הציון לאורך זמן', top: 'מה לתקן קודם', noIssues: 'לא נמצאו בעיות', drafts: 'עמודים מחכים לאישור', ai: 'נראות ב-AI (בדיקה אחרונה)', mentioned: 'הוזכרנו', cited: 'האתר צוטט', of: 'מתוך',
    issueCount: n => `${n} עמודים`, fix: 'מה עושים', search: 'חיפוש כתובת או כותרת…', status: 'סטטוס', ttl: 'כותרת', desc: 'תיאור', words: 'מילים', ms: 'זמן', schema: 'נתונים מובנים',
    noChanges: 'אין שינויים מהבדיקה הקודמת', first: 'זו הבדיקה הראשונה — השינויים יופיעו מהבדיקה הבאה', newIssues: 'בעיות חדשות', fixed: 'תוקנו',
    kinds: { new_page: 'עמוד חדש', gone: 'עמוד ירד', status: 'סטטוס', title: 'כותרת', description: 'תיאור', canonical: 'קנוני', robots: 'הרשאות סריקה', h1: 'כותרת ראשית', listings: 'נכסים בעמוד' },
    gscWhy: { start: 'בלחיצה אחת מתחברים עם חשבון Google שבו האתר רשום ב-Search Console, ומאשרים. אחרי זה יופיעו כאן החיפושים, הקליקים והמיקומים האמיתיים.', no_site: 'החשבון מחובר, אבל האתר לא רשום בו ב-Search Console. התחברו עם החשבון הנכון:', expired: 'Google ביטל את החיבור הקודם. צריך להתחבר שוב:', api_off: 'החשבון אושר, אבל ה-Search Console API לא מופעל בפרויקט של Google. פותחים את הדף, לוחצים Enable, וחוזרים לכאן.', login_error: 'יש חיבור שמור, אבל Google לא אישר אותו כרגע. בדקו שוב בעוד דקה, ואם זה חוזר התחברו מחדש.' },
    gscConnect: 'חיבור Search Console', gscEnable: 'הפעלת ה-API', gscAgain: 'בדיקה חוזרת', gscHow: 'אם Google מציג "האפליקציה לא אומתה": Advanced ואז Go to afikhanahal. זו האפליקציה של המשרד עצמו, אותה אחת של היומן ושל Drive.', gscNoOauth: 'חסרים ב-Vercel פרטי ההתחברות של Google (GOOGLE_OAUTH_CLIENT_ID).', gscFrom: 'מחובר דרך', gscService: 'מחובר דרך חשבון השירות', gscOff: 'ניתוק', gscOffAsk: 'לנתק את Search Console? הנתונים יפסיקו להתעדכן.',
    gAi: 'הופעות בתשובות ה-AI של Google', gAiNone: 'לא זמין: Google עוד לא נתן נתוני AI לאתר הזה.', gWho: 'מי מחפש ובמה', gKeys: { BRANDED: 'חיפשו את השם שלנו', NON_BRANDED: 'חיפשו בלי השם שלנו', DESKTOP: 'מחשב', MOBILE: 'טלפון', TABLET: 'טאבלט' }, gRow: (c, i) => `${c} קליקים, ${i} הופעות`, na: 'לא זמין', gSplit: 'חיפוש אחד, כמה עמודים שלנו (מתחרים זה בזה)',
    gscSetup: 'Search Console עוד לא מחובר', gscSteps: ['ב-Search Console: הנכס של האתר ← הגדרות ← משתמשים והרשאות ← הוספת משתמש.', 'להוסיף את הכתובת הזו בהרשאה "מוגבלת" (קריאה):', 'לחזור לכאן ולרענן. מאותו רגע הנתונים מתעדכנים כאן, והסוכן שומר תמונת מצב כל יום.'], gscNoCred: 'חסרים פרטי חשבון השירות של Google ב-Vercel (אותו חשבון של Analytics).',
    clicks: 'קליקים', impr: 'הופעות', ctr: 'שיעור הקלקה', pos: 'מיקום ממוצע', vsPrev: 'מול התקופה הקודמת', land: 'חיפושים על מגרשים וקרקעות', nearTop: 'קרובים לעמוד הראשון (מיקום 8–20)', lowCtr: 'הרבה הופעות, מעט קליקים', query: 'חיפוש', page: 'עמוד', topQ: 'החיפושים המובילים', topP: 'העמודים המובילים',
    aiNote: 'הבדיקה: Claude עם חיפוש באינטרנט עונה על כל שאלה כמו עוזר AI, ואנחנו רושמים אם הזכיר את אפיק הנחל ואם ציטט את האתר. זה מנוע אחד — לא ChatGPT, Perplexity או Gemini — והתמונה בהם יכולה להיות שונה.',
    aiQ: 'שאלה', aiWho: 'מי צוטט במקומנו', aiNone: 'עוד אין תוצאות — הסוכן שואל פעם בשבוע (יום ראשון).', aiEdit: 'עריכת השאלות', aiSave: 'שמירה', aiAnswer: 'התשובה', aiLines: 'שאלה בכל שורה',
    kwNote: 'נפח חיפוש לא נמדד: לא מחובר כלי מילות מפתח (Google Ads Keyword Planner).', kwOff: 'אחרי חיבור Search Console יופיעו כאן ההופעות והמיקום האמיתיים.', kw: 'ביטוי', intent: 'כוונה', target: 'עמוד יעד', pr: 'עדיפות', conv: 'פוטנציאל פניות', measured: 'Search Console',
    st: { live: 'קיים', draft: 'טיוטה', gap: 'חסר' }, notMeasured: 'לא נמדד',
    contentNote: 'העמודים האלה כתובים ומחכים לאישור. הם פתוחים לצפייה אבל לא נסרקים בגוגל ולא מופיעים במפת האתר. לפרסום — כתבו לנו איזה עמוד מאשרים.', preview: 'צפייה', previewEn: 'English', targetQ: 'חיפוש יעד', why: 'למה',
    linksNote: 'הזדמנויות לקישורים ולאזכורים מהמחקר. שום דבר לא נשלח — פנייה יוצאת רק אחרי אישור שלכם.', site: 'אתר', kind: 'סוג', action: 'מה לעשות', outreach: 'טיוטת פנייה', copy: 'העתקה', copied: 'הועתק',
    leadsNote: 'מאיפה הגיעו הפניות מטופסי האתר ב-90 הימים האחרונים, לפי הדף שממנו הגיעו (referrer) ופרמטרי הקמפיין.', channel: 'ערוץ', n: 'פניות', landing: 'עמודי נחיתה שהביאו פניות', fromSearch: 'מחיפוש', fromAi: 'מ-AI', all: 'הכל',
    ga: 'מחיפוש אורגני ומעוזרי AI (Google Analytics)', gaNote: d => `${d} הימים האחרונים מול התקופה שלפניהם. "פניות" = טופס, לחיצה על טלפון, וואטסאפ או מייל.`, gaNone: 'עוד אין נתוני Analytics — הסוכן שומר תמונת מצב כל שבוע.',
    orgSessions: 'כניסות מחיפוש אורגני', orgContacts: 'פניות מחיפוש אורגני', aiSessions: 'כניסות מעוזרי AI', aiContacts: 'פניות מעוזרי AI', before: 'לפני',
    gaLanding: 'עמודי נחיתה מחיפוש אורגני', gaAi: 'מאיזה עוזר AI הגיעו', gaAiLanding: 'לאן הגיעו מ-AI', gaEngines: 'מנועי חיפוש', gaChannels: 'כל הערוצים', sessions: 'כניסות', contacts: 'פניות', er: 'מעורבות', src: 'מקור', change: 'שינוי',
    loading: 'טוען…', err: 'לא הצלחנו לטעון', noTable: 'טבלת seo_runs עוד לא קיימת במסד הנתונים.',
  },
  en: {
    title: 'SEO & visibility', sub: 'How people find you on Google and AI engines, and what to improve',
    main: { overview: 'Overview', ask: 'Ask Google', google: 'Google and AI', site: 'Site check', grow: 'Content and inquiries' },
    tabs: { overview: 'Overview', ask: 'Ask Google', issues: 'Issues', pages: 'Pages', index: 'Indexing', changes: 'Changes', gsc: 'Searches and pages', ai: 'AI answers', kw: 'Keywords', content: 'For approval', links: 'Links', leads: 'Site inquiries' },
    lastRun: 'Last check', never: 'The agent has not run yet', runNow: 'Run on GitHub', sev: { P0: 'Urgent', P1: 'Important', P2: 'Worth doing', P3: 'Small' }, prio: { P0: 'First', P1: 'High', P2: 'Medium', P3: 'Low' }, score: 'Site score', pages: 'Pages checked', broken: 'Broken links', avg: 'Average response',
    history: 'Score over time', top: 'Fix first', noIssues: 'No issues found', drafts: 'Pages waiting for approval', ai: 'AI visibility (latest)', mentioned: 'Mentioned', cited: 'Site cited', of: 'of',
    issueCount: n => `${n} pages`, fix: 'What to do', search: 'Search an address or title…', status: 'Status', ttl: 'Title', desc: 'Description', words: 'Words', ms: 'Time', schema: 'Structured data',
    noChanges: 'No changes since the previous check', first: 'This is the first check — changes appear from the next one', newIssues: 'New issues', fixed: 'Fixed',
    kinds: { new_page: 'New page', gone: 'Page gone', status: 'Status', title: 'Title', description: 'Description', canonical: 'Canonical', robots: 'Robots', h1: 'Main heading', listings: 'Listed properties' },
    gscWhy: { start: 'One click: sign in with the Google account that owns the site in Search Console and approve. The real queries, clicks and positions then appear here.', no_site: 'The account is connected, but the site is not in its Search Console. Sign in with the right account:', expired: 'Google ended the previous connection. Please connect again:', api_off: 'The account is approved, but the Search Console API is off in the Google project. Open the page, press Enable, and come back.', login_error: 'A sign-in is stored, but Google did not accept it just now. Check again in a minute; if it repeats, connect again.' },
    gscConnect: 'Connect Search Console', gscEnable: 'Enable the API', gscAgain: 'Check again', gscHow: 'If Google says the app isn\'t verified: Advanced, then Go to afikhanahal. It is the office\'s own app, the one the calendar and Drive use.', gscNoOauth: 'The Google sign-in details are missing in Vercel (GOOGLE_OAUTH_CLIENT_ID).', gscFrom: 'Connected as', gscService: 'Connected through the service account', gscOff: 'Disconnect', gscOffAsk: 'Disconnect Search Console? The data will stop updating.',
    gAi: 'Shown in Google\'s AI answers', gAiNone: 'Not available: Google has no AI data for this site yet.', gWho: 'Who searches, and how', gKeys: { BRANDED: 'Searched our name', NON_BRANDED: 'Searched without our name', DESKTOP: 'Computer', MOBILE: 'Phone', TABLET: 'Tablet' }, gRow: (c, i) => `${c} clicks, ${i} impressions`, na: 'Not available', gSplit: 'One query, several of our pages (competing with each other)',
    gscSetup: 'Search Console is not connected yet', gscSteps: ['In Search Console: the site\'s property → Settings → Users and permissions → Add user.', 'Add this address with "Restricted" (read) permission:', 'Come back and refresh. From then on the data updates here, and the agent stores a snapshot every day.'], gscNoCred: 'The Google service account details are missing in Vercel (the same account as Analytics).',
    clicks: 'Clicks', impr: 'Impressions', ctr: 'CTR', pos: 'Avg position', vsPrev: 'vs the previous period', land: 'Searches about plots and land', nearTop: 'Close to page one (position 8–20)', lowCtr: 'Many impressions, few clicks', query: 'Query', page: 'Page', topQ: 'Top queries', topP: 'Top pages',
    aiNote: 'The check: Claude with web search answers each question like an AI assistant, and we record whether it named Afik Hanahal and whether it cited the site. It is one engine — not ChatGPT, Perplexity or Gemini — whose answers may differ.',
    aiQ: 'Question', aiWho: 'Cited instead of us', aiNone: 'No results yet — the agent asks once a week (Sunday).', aiEdit: 'Edit the questions', aiSave: 'Save', aiAnswer: 'The answer', aiLines: 'One question per line',
    kwNote: 'Search volume is not measured: no keyword tool (Google Ads Keyword Planner) is connected.', kwOff: 'Once Search Console is connected, real impressions and positions appear here.', kw: 'Keyword', intent: 'Intent', target: 'Target page', pr: 'Priority', conv: 'Lead potential', measured: 'Search Console',
    st: { live: 'Live', draft: 'Draft', gap: 'Missing' }, notMeasured: 'not measured',
    contentNote: 'These pages are written and wait for approval. They can be viewed but are not crawled by Google and not in the sitemap. To publish — tell us which page you approve.', preview: 'View', previewEn: 'English', targetQ: 'Target search', why: 'Why',
    linksNote: 'Link and mention opportunities from the research. Nothing was sent — outreach happens only after your approval.', site: 'Site', kind: 'Type', action: 'What to do', outreach: 'Outreach draft', copy: 'Copy', copied: 'Copied',
    leadsNote: 'Where the website form inquiries of the last 90 days came from, by referring page and campaign parameters.', channel: 'Channel', n: 'Inquiries', landing: 'Landing pages that brought inquiries', fromSearch: 'Search', fromAi: 'AI', all: 'All',
    ga: 'From organic search and AI assistants (Google Analytics)', gaNote: d => `The last ${d} days vs the period before. "Contacts" = a form, a phone, WhatsApp or email click.`, gaNone: 'No Analytics data yet — the agent stores a snapshot every week.',
    orgSessions: 'Organic search sessions', orgContacts: 'Organic search contacts', aiSessions: 'AI-assistant sessions', aiContacts: 'AI-assistant contacts', before: 'before',
    gaLanding: 'Organic landing pages', gaAi: 'Which AI assistant sent them', gaAiLanding: 'Where AI visitors landed', gaEngines: 'Search engines', gaChannels: 'All channels', sessions: 'Sessions', contacts: 'Contacts', er: 'Engaged', src: 'Source', change: 'Change',
    loading: 'Loading…', err: 'Could not load', noTable: 'The seo_runs table does not exist in the database yet.',
  },
}
const INTENT_EN = { 'מסחרי': 'Commercial', 'מסחרי-מקומי': 'Local commercial', 'מידע': 'Informational', 'מותג': 'Brand', commercial: 'Commercial', informational: 'Informational' }
const CONV_EN = { 'גבוה': 'High', 'בינוני': 'Medium', 'נמוך': 'Low' }
const CHANNEL_EN = { organic: 'Organic search', ai: 'AI engines', paid: 'Paid', social: 'Social', referral: 'Referral', direct: 'Direct', other: 'Other' }
const H = () => ({ Authorization: `Bearer ${adminToken()}` })
const api = (path, opts = {}) => fetch(`/api/meta/${path}`, { ...opts, headers: { 'Content-Type': 'application/json', ...H(), ...(opts.headers || {}) } }).then(async r => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`); return d })
const rel = u => String(u || '').replace(ORIGIN, '') || '/'
const when = (iso, lang) => iso ? new Date(iso).toLocaleString(lang === 'en' ? 'en-GB' : 'he-IL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' }) : ''
const fmt = n => (n == null ? '—' : Number(n).toLocaleString('he-IL'))
const SEV_C = { P0: 'var(--au-red-text)', P1: 'var(--au-amber-text)', P2: 'var(--au-brand-text)', P3: 'var(--au-text3)' }

// Hallmark, app screen (redesign, full, 2027-01-02): one question on top, one surface per region, counts that open the view they belong to
const CSS = `
.seo{display:flex;flex-direction:column;gap:16px;color:var(--au-text);font-size:14px}
.seo h2{font-size:20px;font-weight:700;margin:0}.seo h3{font-size:15px;font-weight:700;margin:0 0 10px}
.seo .sub{color:var(--au-text3);font-size:13px;margin-top:2px}
.seo .bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between}
.seo .tabs{display:flex;gap:4px 22px;overflow-x:auto;scrollbar-width:none;border-bottom:1px solid var(--au-line)}.seo .tabs::-webkit-scrollbar{display:none}
.seo .tabs button{flex:none;min-height:0;height:44px;padding:0 2px;border:0;border-bottom:2px solid transparent;border-radius:0;background:none;color:var(--au-text2);font:inherit;font-size:15px;font-weight:600;cursor:pointer;white-space:nowrap}
.seo .tabs button[aria-selected=true]{color:var(--au-text);border-bottom-color:var(--au-brand-text)}
.seo .tabs button:focus-visible,.seo .seg button:focus-visible,.seo .btn:focus-visible,.seo summary:focus-visible{outline:2px solid var(--au-brand);outline-offset:-2px;border-radius:8px}
@media(hover:hover){.seo .tabs button:hover,.seo .seg button:hover{color:var(--au-text)}}
.seo .seg{align-self:flex-start;max-width:100%;box-sizing:border-box;display:flex;gap:4px;overflow-x:auto;scrollbar-width:none;padding:3px;border-radius:12px;background:rgba(var(--ov),.05);border:1px solid var(--au-line)}
.seo .seg::-webkit-scrollbar{display:none}
.seo .seg button{flex:none;min-height:0;height:32px;padding:0 12px;border-radius:9px;border:none;background:transparent;color:var(--au-text2);font:inherit;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap}
.seo .seg button:is([aria-pressed=true],[aria-selected=true]){background:var(--au-pop);color:var(--au-text);box-shadow:0 1px 3px rgba(0,0,0,.12)}
.seo .seg .n{margin-inline-start:6px;font-size:12px;font-weight:500;color:var(--au-text3);font-variant-numeric:tabular-nums}
.seo .card{background:var(--au-pop);border:1px solid var(--au-line);border-radius:16px;padding:20px;min-width:0}
.seo .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px}
.seo .kpis{display:flex;flex-wrap:wrap;gap:16px 36px;background:var(--au-pop);border:1px solid var(--au-line);border-radius:16px;padding:18px 20px}.seo .card .kpis{background:none;border:0;padding:0}
.seo .kpi{min-width:0}
.seo .kpi b{display:block;font-size:24px;line-height:1.25;font-weight:700;font-variant-numeric:tabular-nums}.seo .kpi span{font-size:13px;color:var(--au-text2)}
.seo .kpi small{display:block;font-size:12.5px;color:var(--au-text3);margin-top:2px}
.seo table{width:100%;border-collapse:collapse;font-size:13.5px}.seo th{text-align:start;font-weight:600;color:var(--au-text3);font-size:12.5px;padding:8px;border-bottom:1px solid var(--au-line2);white-space:nowrap}
.seo td{padding:10px 8px;border-bottom:1px solid rgba(var(--ov),.06);vertical-align:top}.seo td.num{font-feature-settings:'tnum';white-space:nowrap}
.seo .tw{overflow-x:auto}
.seo .chip{display:inline-flex;align-items:center;gap:5px;height:24px;padding:0 9px;border-radius:8px;font-size:12.5px;font-weight:600;background:rgba(var(--ov),.07);color:var(--au-text2);white-space:nowrap}
.seo .chip.ok{background:rgba(47,138,95,.14);color:var(--au-green-text)}.seo .chip.bad{background:rgba(180,69,63,.12);color:var(--au-red-text)}.seo .chip.draft{background:rgba(192,138,46,.16);color:var(--au-amber-text)}
.seo .dot{width:8px;height:8px;border-radius:50%;display:inline-block;flex:none}
.seo .issue{display:flex;flex-direction:column;gap:4px;padding:4px 0;border-bottom:1px solid rgba(var(--ov),.06)}
.seo .issue summary{min-height:40px;cursor:pointer;display:flex;gap:8px;align-items:center;list-style:none}.seo .issue summary::-webkit-details-marker{display:none}
.seo .issue .fix{font-size:13.5px;line-height:1.6;max-width:75ch;color:var(--au-text2)}.seo .issue ul{margin:6px 0 0;padding-inline-start:18px;font-size:13.5px;line-height:1.7;color:var(--au-text2)}
.seo .note{font-size:13.5px;color:var(--au-text2);background:rgba(var(--brand-rgb),.06);border-radius:10px;padding:12px 14px;line-height:1.6}
.seo .btn{min-height:0;height:34px;padding:0 14px;border-radius:10px;border:1px solid var(--au-line);background:var(--au-pop);color:var(--au-text);font:inherit;font-size:13px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:6px;text-decoration:none}
.seo .gsc-from{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px;font-size:12.5px}
.seo .gsc-line{display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid var(--au-line);font-size:13.5px}.seo .gsc-line>*{min-width:0;overflow-wrap:anywhere}.seo .gsc-line .num{flex:none;font-variant-numeric:tabular-nums}
.seo .gsc-line a,.seo .gsc-pg{min-height:0;min-width:0}.seo .gsc-pg{display:block;font-size:12px;color:var(--au-text3);margin-top:2px;overflow-wrap:anywhere}
.seo .btn.pri{background:var(--au-brand);border-color:var(--au-brand);color:#fff}.seo .btn:disabled{opacity:.55;cursor:not-allowed}
.seo .seo-q{font-size:13px;line-height:1.6;max-width:78ch;margin:0 0 14px;color:var(--au-text2)}
.seo input.q,.seo textarea{width:100%;box-sizing:border-box;border-radius:10px;border:1px solid var(--au-line);background:var(--au-pop);color:var(--au-text);font:inherit;font-size:14px;padding:8px 12px}
.seo a{color:var(--au-brand-text)}.seo code{font-size:12px;background:rgba(var(--ov),.07);padding:2px 6px;border-radius:6px;direction:ltr;unicode-bidi:isolate;display:inline-block;max-width:100%;overflow-wrap:anywhere;vertical-align:bottom}
.seo .muted{color:var(--au-text3)}.seo .ltr{direction:ltr;unicode-bidi:isolate}
.seo .seo-run{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
@media (max-width:640px){
.seo{gap:12px}.seo .seo-hd{display:none}.seo .bar.solo{display:none}
.seo .bar{flex-wrap:nowrap;gap:8px}.seo .seo-run{flex:1;flex-wrap:nowrap;justify-content:space-between}
.seo .seo-run .muted{font-size:12px!important;min-width:0}.seo .seo-run .btn{height:32px;padding:0 10px;font-size:12.5px;flex:none}
.seo .seg{-webkit-mask-image:linear-gradient(to left,#000 88%,transparent);mask-image:linear-gradient(to left,#000 88%,transparent)}
.seo .seg button{height:34px;padding:0 11px;font-size:13px}.seo .tabs{gap:4px 20px;margin-top:-4px;-webkit-mask-image:linear-gradient(to left,#000 90%,transparent);mask-image:linear-gradient(to left,#000 90%,transparent)}.seo[dir=ltr] .tabs{-webkit-mask-image:linear-gradient(to right,#000 90%,transparent);mask-image:linear-gradient(to right,#000 90%,transparent)}
.seo .kpis{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;padding:14px}.seo .kpi b{font-size:22px}
.seo .pg-tbl thead{display:none}.seo .pg-tbl tr{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;padding:10px 0;border-bottom:1px solid rgba(var(--ov),.06)}
.seo .pg-tbl td{padding:0;border:0}.seo .pg-tbl td:first-child{flex:1 1 0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.seo .pg-tbl td:nth-child(3){flex:0 0 100%;font-weight:600;font-size:13.5px}.seo .pg-tbl td:nth-child(3) .muted{display:none}
.seo .pg-tbl td[data-l]{font-size:12.5px;color:var(--au-text3)}.seo .pg-tbl td[data-l]::before{content:attr(data-l) ': '}
.seo .pg-tbl td:last-child{display:none}
.seo .card{padding:16px}.seo input.q,.seo textarea{font-size:16px}
.seo[dir=ltr] .seg{-webkit-mask-image:linear-gradient(to right,#000 88%,transparent);mask-image:linear-gradient(to right,#000 88%,transparent)}}
${OVERVIEW_CSS}`

function GaTable({ t, title, rows, k, link }) {
  if (!rows?.length) return null
  const has = f => rows.some(r => r[f] != null)
  return (
    <div style={{ marginBottom: 16, minWidth: 0 }}><h3>{title}</h3><div className="tw"><table><thead><tr>
      <th>{k === 'path' ? t.page : t.src}</th><th>{t.sessions}</th>{has('prevSessions') && <th>{t.before}</th>}{has('contacts') && <th>{t.contacts}</th>}{has('er') && <th>{t.er}</th>}
    </tr></thead><tbody>
      {rows.slice(0, 40).map(r => { const d = r.prevSessions != null ? r.sessions - r.prevSessions : null; return <tr key={r[k]}>
        <td>{link ? <a className="ltr" href={`${ORIGIN}${r[k]}`} target="_blank" rel="noopener noreferrer">{r[k] || '/'}</a> : <span className="ltr">{r[k]}</span>}</td>
        <td className="num">{fmt(r.sessions)}{d ? <span style={{ color: d > 0 ? 'var(--au-green-text)' : 'var(--au-red-text)', fontSize: 11.5 }}> {d > 0 ? '+' : ''}{d}</span> : null}</td>
        {has('prevSessions') && <td className="num muted">{fmt(r.prevSessions)}</td>}
        {has('contacts') && <td className="num">{r.contacts ? <b>{fmt(r.contacts)}</b> : '—'}</td>}
        {has('er') && <td className="num">{r.er != null ? `${r.er}%` : '—'}</td>}
      </tr> })}
    </tbody></table></div></div>
  )
}

// five places; the last three hold several views
const PLACES = [['overview', ['overview']], ['ask', ['ask']], ['google', ['gsc', 'index', 'ai', 'kw']], ['site', ['issues', 'pages', 'changes']], ['grow', ['content', 'links', 'leads']]]
const groupOf = v => PLACES.find(([, l]) => l.includes(v))

export default function SeoTab({ lang = 'he', leads = [] }) {
  const t = TXT[lang === 'en' ? 'en' : 'he']
  const en = lang === 'en'
  const [view, setView] = useState(() => { const v = /[?&]view=(\w+)\b/.exec(window.location.search); if (v && groupOf(v[1])) return v[1]; try { const k = sessionStorage.getItem('afik_seo_view'); return groupOf(k) ? k : 'overview' } catch { return 'overview' } })
  const [data, setData] = useState(null), [err, setErr] = useState('')
  const gscPost = what => api(`seo-gsc-${what}`, { method: 'POST', body: '{}' })
  const [gscBusy, setGscBusy] = useState(false)
  const [gsc, setGsc] = useState(null), [drafts, setDrafts] = useState(null), [gaLive, setGaLive] = useState(null)
  const [q, setQ] = useState(''), [copied, setCopied] = useState(false), [editQ, setEditQ] = useState(null)
  const [index, setIndex] = useState(null), [asked, setAsked] = useState(null)
  const tabsRef = useRef(null)
  useEffect(() => {
    try { sessionStorage.setItem('afik_seo_view', view) } catch {}
    try { const u = new URL(window.location.href); u.searchParams.set('view', view); window.history.replaceState(window.history.state, '', u.pathname + u.search + u.hash) } catch {}
    for (const el of tabsRef.current?.parentElement?.querySelectorAll('[role=tab][aria-selected=true]') || []) { const b = el.parentElement, d = el.getBoundingClientRect(), r = b.getBoundingClientRect(); if (d.left < r.left || d.right > r.right) b.scrollLeft += d.left + d.width / 2 - r.left - r.width / 2 }
  }, [view])
  useEffect(() => {
    api('seo-runs').then(setData, e => setErr(e.message))
    fetch('/drafts/index.json', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).then(d => setDrafts(d?.drafts || []), () => setDrafts([]))
  }, [])
  useEffect(() => { if ((view === 'gsc' || view === 'kw' || view === 'overview') && !gsc) api('seo-gsc').then(setGsc, e => setGsc({ error: e.message })) }, [view, gsc])
  useEffect(() => { if ((view === 'gsc' || view === 'overview') && !gaLive) api('seo-ga').then(setGaLive, e => setGaLive({ error: e.message })) }, [view, gaLive])
  useEffect(() => { if (view === 'overview' && !index) api('seo-index').then(setIndex, () => setIndex({})) }, [view, index])
  // the live read when it works, else the agent's newest weekly snapshot
  const ga = gaLive?.configured ? gaLive : data?.ga?.[0]?.summary || null

  const latest = data?.latest, S = latest?.summary || {}
  const issues = latest?.issues || []
  const groups = useMemo(() => {
    const m = new Map()
    for (const i of issues) { const g = m.get(i.code) || { code: i.code, sev: i.sev, items: [] }; g.items.push(i); m.set(i.code, g) }
    return [...m.values()].sort((a, b) => a.sev.localeCompare(b.sev) || b.items.length - a.items.length)
  }, [issues])
  const aiLatest = useMemo(() => {
    const m = new Map()
    for (const r of data?.ai || []) if (!m.has(r.summary?.id)) m.set(r.summary?.id, r)
    return (data?.questions || []).map(qq => ({ ...qq, run: m.get(qq.id) || null }))
  }, [data])
  const leadStats = useMemo(() => leadSourceStats(leads), [leads])
  const gscQ = useMemo(() => new Map((gsc?.queries || []).map(r => [r.key, r])), [gsc])
  const pages = useMemo(() => (latest?.pages || []).filter(p => !q || (p.u + ' ' + p.t).toLowerCase().includes(q.toLowerCase())), [latest, q])

  const count = { issues: issues.length, pages: (latest?.pages || []).length, changes: latest?.changes?.changes?.length, content: drafts?.length }
  const place = groupOf(view) || PLACES[0]
  const rule = c => RULES[c] || { he: c, fix: '', en: c, fixEn: '' }
  const aiDone = aiLatest.filter(x => x.run)

  return (
    <div className="seo" dir={en ? 'ltr' : 'rtl'}>
      <style>{CSS}</style>
      <div className={place[0] === 'site' ? 'bar' : 'bar solo'}>
        <div className="seo-hd"><h2>{t.title}</h2><div className="sub">{t.sub}</div></div>
        {place[0] === 'site' && <div className="seo-run">
          <span className="muted" style={{ fontSize: 13 }}>{t.lastRun}: {latest ? when(latest.at, lang) : t.never}</span>
          <a className="btn" href={WORKFLOW} target="_blank" rel="noopener noreferrer"><BIcon name="external" size={15}/>{t.runNow}</a>
        </div>}
      </div>
      <div className="tabs" role="tablist" aria-label={t.title} ref={tabsRef}>{PLACES.map(([id, l]) => <button key={id} type="button" role="tab" aria-selected={place[0] === id} onClick={() => place[0] !== id && setView(l[0])}>{t.main[id]}</button>)}</div>
      {place[1].length > 1 && <div className="seg" role="tablist" aria-label={t.main[place[0]]}>{place[1].map(id => <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => setView(id)}>{t.tabs[id]}{count[id] ? <span className="n">{count[id]}</span> : null}</button>)}</div>}
      {err && <div className="note" role="alert">{t.err}: {err}</div>}
      {data?.missingTable && <div className="note">{t.noTable}</div>}
      {!data && !err && place[0] === 'site' && <div className="card" role="status" aria-label={t.loading}>{[70, 55, 62, 48].map(w => <span key={w} className="sk" style={{ height: 18, width: `${w}%`, margin: '12px 0' }}/>)}</div>}

      {view === 'overview' && <SeoOverview lang={lang} latest={latest} history={data?.history || []} groups={groups} gsc={gsc} ga={ga} gaReady={!!gaLive && !!(data || err)} index={index} drafts={drafts} ai={aiDone} at={latest ? `${t.lastRun}: ${when(latest.at, lang)}` : ''} go={setView} onAsk={q => { setAsked(q); setView('ask') }}/>}

      {data && view === 'issues' && <div className="card">
        {!groups.length ? <div className="muted">{latest ? t.noIssues : t.never}</div> : groups.map(g => (
          <details key={g.code} className="issue">
            <summary><span className="chip" style={{ color: SEV_C[g.sev] }}>{t.sev[g.sev] || g.sev}</span><b style={{ flex: 1 }}>{en ? rule(g.code).en : rule(g.code).he}</b><span className="muted">{t.issueCount(g.items.length)}</span></summary>
            <div className="fix"><b>{t.fix}:</b> {en ? rule(g.code).fixEn : rule(g.code).fix}</div>
            <ul>{g.items.slice(0, 60).map((i, k) => <li key={k}><a className="ltr" href={i.url.startsWith('http') ? i.url : ORIGIN + i.url} target="_blank" rel="noopener noreferrer">{rel(i.url)}</a>{i.detail ? <span className="muted">: {i.detail}</span> : null}</li>)}</ul>
          </details>))}
      </div>}

      {data && view === 'pages' && <div className="card">
        <input className="q" type="search" placeholder={t.search} value={q} onChange={e => setQ(e.target.value)} aria-label={t.search} style={{ marginBottom: 10 }}/>
        <div className="tw"><table className="pg-tbl"><thead><tr><th>URL</th><th>{t.status}</th><th>{t.ttl}</th><th>{t.desc}</th><th>H1</th><th>{t.words}</th><th>{t.ms}</th><th>{t.schema}</th></tr></thead>
          <tbody>{pages.slice(0, 400).map(p => <tr key={p.u}>
            <td><a className="ltr" href={p.u} target="_blank" rel="noopener noreferrer">{rel(p.u)}</a></td>
            <td><span className={`chip ${p.s === 200 ? 'ok' : 'bad'}`}>{p.s || '—'}</span>{/noindex/.test(p.r) ? <span className="chip bad">noindex</span> : null}</td>
            <td>{p.t}<div className="muted" style={{ fontSize: 11.5 }}>{p.t.length}</div></td>
            <td className="num" data-l={t.desc}>{p.d ? p.d.length : <span className="chip bad">0</span>}</td>
            <td data-l="H1">{p.h1n === 1 ? '✓' : <span className="chip bad">{p.h1n}</span>}</td>
            <td className="num" data-l={t.words}>{fmt(p.w)}</td><td className="num" data-l={t.ms}><bdi dir="ltr">{p.ms} ms</bdi></td>
            <td style={{ fontSize: 11.5 }} className="muted">{(p.sc || []).slice(0, 4).join(', ')}</td>
          </tr>)}</tbody></table></div>
      </div>}

      {view === 'ask' && <SeoAsk lang={lang} api={api} first={asked} onFirst={() => setAsked(null)}/>}

      {view === 'index' && <SeoIndex lang={lang} api={api} onConnect={() => setView('gsc')}/>}

      {data && view === 'changes' && <div className="card">
        {latest?.changes?.first ? <div className="muted">{t.first}</div> : !(latest?.changes?.changes || []).length && !(latest?.changes?.newIssues || []).length ? <div className="muted">{t.noChanges}</div> : <>
          {(latest.changes.changes || []).map((c, k) => <div key={k} style={{ padding: '6px 0', borderBottom: '1px solid rgba(var(--ov),.06)' }}><span className="chip">{t.kinds[c.kind] || c.kind}</span> <a className="ltr" href={c.url} target="_blank" rel="noopener noreferrer">{rel(c.url)}</a>{c.from !== undefined || c.to !== undefined ? <div className="muted" style={{ fontSize: 12.5 }}>{String(c.from ?? '')} → {String(c.to ?? '')}</div> : null}</div>)}
          <h3 style={{ marginTop: 14 }}>{t.newIssues}: {latest.changes.newIssues?.length || 0}, {t.fixed}: {latest.changes.fixed?.length || 0}</h3>
        </>}
      </div>}

      {view === 'gsc' && <div className="card" style={{ marginBottom: 14 }}>
        <h3>{t.ga}</h3>
        {!ga ? <div className="muted">{gaLive || data ? t.gaNone : t.loading}</div> : <>
          <div className="muted" style={{ fontSize: 12.5, marginBottom: 10 }}>{t.gaNote(28)} <bdi dir="ltr">{ga.range?.start} – {ga.range?.end}</bdi></div>
          <div className="kpis" style={{ marginBottom: 14 }}>
            <div className="kpi"><span>{t.orgSessions}</span><b>{fmt(ga.organic?.sessions)}</b><small>{t.before}: {fmt(ga.organic?.prevSessions)}</small></div>
            <div className="kpi"><span>{t.orgContacts}</span><b>{fmt(ga.organic?.contacts)}</b></div>
            <div className="kpi"><span>{t.aiSessions}</span><b>{fmt(ga.aiTotal?.sessions)}</b><small>{t.before}: {fmt(ga.aiTotal?.prevSessions)}</small></div>
            <div className="kpi"><span>{t.aiContacts}</span><b>{fmt(ga.aiTotal?.contacts)}</b></div>
          </div>
          <GaTable t={t} title={t.gaLanding} rows={ga.landing} k="path" link/>
          <div className="grid">
            <GaTable t={t} title={t.gaAi} rows={ga.ai} k="source"/>
            <GaTable t={t} title={t.gaAiLanding} rows={ga.aiLanding} k="path" link/>
            <GaTable t={t} title={t.gaEngines} rows={ga.engines} k="source"/>
          </div>
          <GaTable t={t} title={t.gaChannels} rows={ga.channels} k="channel"/>
        </>}
      </div>}

      {view === 'gsc' && <div className="card">
        {!gsc ? <div className="muted">{t.loading}</div> : gsc.setup ? <>
          <h3>{t.gscSetup}</h3>
          <p className="muted" style={{ margin: '0 0 12px', lineHeight: 1.7 }}>{t.gscWhy[gsc.setup.why] || t.gscWhy.start}{gsc.setup.account ? <> <bdi dir="ltr">{gsc.setup.account}</bdi></> : null}</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {gsc.setup.why === 'api_off' && <a className="btn pri" href={gsc.setup.link} target="_blank" rel="noopener noreferrer">{t.gscEnable}</a>}
            <button type="button" className={`btn ${gsc.setup.why === 'api_off' ? '' : 'pri'}`} disabled={gscBusy || gsc.setup.oauthReady === false} onClick={() => { setGscBusy(true); gscPost('connect').then(d => { window.location.href = d.url }, e => { setErr(e.message); setGscBusy(false) }) }}>{gscBusy ? t.loading : t.gscConnect}</button>
            {(gsc.setup.why === 'api_off' || gsc.setup.why === 'login_error') && <button type="button" className="btn" onClick={() => setGsc(null)}>{t.gscAgain}</button>}
          </div>
          <p className="muted" style={{ margin: '12px 0 0', fontSize: 12.5, lineHeight: 1.7 }}>{gsc.setup.oauthReady === false ? t.gscNoOauth : t.gscHow}</p>
        </> : gsc.error ? <div className="note" role="alert">{gsc.error}</div> : <>
          <div className="gsc-from"><span className="muted">{gsc.via === 'account' ? <>{t.gscFrom} <bdi dir="ltr">{gsc.account}</bdi></> : t.gscService}, <bdi dir="ltr">{gsc.range?.startDate} – {gsc.range?.endDate}</bdi></span>
            {gsc.via === 'account' && <button type="button" className="btn" onClick={() => { if (window.confirm(t.gscOffAsk)) gscPost('disconnect').then(() => setGsc(null), e => setErr(e.message)) }}>{t.gscOff}</button>}</div>
          <div className="kpis" style={{ marginBottom: 14 }}>
            {[['clicks', t.clicks], ['impressions', t.impr], ['ctr', t.ctr], ['position', t.pos]].map(([k, l]) => <div key={k} className="kpi"><span>{l}</span><b>{k === 'ctr' ? `${gsc.totals[k]}%` : fmt(gsc.totals[k])}</b><small>{t.vsPrev}: {k === 'ctr' ? `${gsc.prevTotals[k]}%` : fmt(gsc.prevTotals[k])}</small></div>)}
          </div>
          <div className="grid" style={{ marginBottom: 16 }}>
            <div><h3>{t.gAi}</h3>{gsc.ai ? <><div className="kpis"><div className="kpi"><span>{t.clicks}</span><b>{fmt(gsc.ai.clicks)}</b></div><div className="kpi"><span>{t.impr}</span><b>{fmt(gsc.ai.impressions)}</b></div></div>
              {(gsc.ai.pages || []).slice(0, 6).map(r => <div key={r.key} className="gsc-line"><a className="ltr" href={r.key} target="_blank" rel="noopener noreferrer">{rel(r.key)}</a><span className="num">{fmt(r.impressions)} {t.impr}</span></div>)}</> : <div className="muted">{t.gAiNone}</div>}</div>
            <div><h3>{t.gWho}</h3>{gsc.brand || gsc.devices ? [...(gsc.brand || []), ...(gsc.devices || [])].map(r => <div key={r.key} className="gsc-line"><span>{t.gKeys[r.key.toUpperCase()] || r.key}</span><span className="num">{t.gRow(fmt(r.clicks), fmt(r.impressions))}</span></div>) : <div className="muted">{t.na}</div>}</div>
          </div>
          {(gsc.split || []).length ? <div style={{ marginBottom: 16 }}><h3>{t.gSplit}</h3>{gsc.split.slice(0, 8).map(x => <div key={x.key} className="gsc-line"><b>{x.key}</b><span className="ltr">{x.pages.slice(0, 3).map(p => rel(p.page)).join(', ')}</span></div>)}</div> : null}
          {[['land', t.land], ['nearTop', t.nearTop], ['lowCtr', t.lowCtr], ['queries', t.topQ]].map(([k, l]) => (gsc[k] || []).length ? <div key={k} style={{ marginBottom: 16 }}><h3>{l}</h3><div className="tw"><table><thead><tr><th>{t.query}</th><th>{t.clicks}</th><th>{t.impr}</th><th>{t.ctr}</th><th>{t.pos}</th></tr></thead><tbody>
            {gsc[k].slice(0, 25).map(r => <tr key={r.key}><td>{r.key}{r.page ? <a className="ltr gsc-pg" href={r.page} target="_blank" rel="noopener noreferrer">{rel(r.page)}</a> : null}</td><td className="num">{fmt(r.clicks)}</td><td className="num">{fmt(r.impressions)}</td><td className="num">{r.ctr}%</td><td className="num">{r.position}{r.prevPosition != null ? <span className="muted"> ({r.prevPosition})</span> : null}</td></tr>)}
          </tbody></table></div></div> : null)}
          {(gsc.pages || []).length ? <><h3>{t.topP}</h3><div className="tw"><table><thead><tr><th>{t.page}</th><th>{t.clicks}</th><th>{t.impr}</th><th>{t.pos}</th></tr></thead><tbody>
            {gsc.pages.slice(0, 25).map(r => <tr key={r.key}><td><a className="ltr" href={r.key} target="_blank" rel="noopener noreferrer">{rel(r.key)}</a></td><td className="num">{fmt(r.clicks)}</td><td className="num">{fmt(r.impressions)}</td><td className="num">{r.position}</td></tr>)}
          </tbody></table></div></> : null}
        </>}
      </div>}

      {data && view === 'ai' && <div className="card">
        <p className="seo-q">{t.aiNote}</p>
        {aiLatest.map(x => { const s = x.run?.summary; return (
          <details key={x.id} className="issue">
            <summary><b style={{ flex: 1 }}>{x.q}</b>{!s ? <span className="chip">—</span> : <>
              <span className={`chip ${s.mentioned ? 'ok' : 'bad'}`}>{t.mentioned}: {s.mentioned ? '✓' : '✕'}</span>
              <span className={`chip ${s.cited ? 'ok' : 'bad'}`}>{t.cited}: {s.cited ? '✓' : '✕'}</span></>}</summary>
            {s ? <>
              <div className="muted" style={{ fontSize: 12 }}>{when(x.run.at, lang)}</div>
              {(s.competitors || []).length ? <div className="fix"><b>{t.aiWho}:</b> <span className="ltr">{s.competitors.join(', ')}</span></div> : null}
              {s.answer ? <div className="fix" style={{ whiteSpace: 'pre-wrap' }}><b>{t.aiAnswer}:</b> {s.answer}</div> : null}
            </> : <div className="muted">{t.aiNone}</div>}
          </details>) })}
        <div style={{ marginTop: 12 }}>
          {editQ == null ? <button type="button" className="btn" onClick={() => setEditQ((data.questions || []).map(x => x.q).join('\n'))}>{t.aiEdit}</button> : <>
            <label className="muted" style={{ fontSize: 12.5 }}>{t.aiLines}</label>
            <textarea rows={8} value={editQ} onChange={e => setEditQ(e.target.value)}/>
            <button type="button" className="btn pri" style={{ marginTop: 8 }} onClick={() => api('seo-ai-check', { method: 'POST', body: JSON.stringify({ queries: editQ.split('\n').map((qq, i) => ({ id: `q${i + 1}`, q: qq })) }) }).then(d => { setData(v => ({ ...v, questions: d.questions })); setEditQ(null) }, e => setErr(e.message))}>{t.aiSave}</button>
          </>}
        </div>
      </div>}

      {view === 'kw' && <div className="card">
        <p className="seo-q">{t.kwNote}{gsc && !gsc.totals ? ` ${t.kwOff}` : ''}</p>
        <div className="tw"><table><thead><tr><th>{t.kw}</th><th>{t.intent}</th><th>{t.target}</th><th>{t.status}</th><th>{t.pr}</th><th>{t.conv}</th><th>{t.measured}</th></tr></thead><tbody>
          {KEYWORDS.map(k => { const g = gscQ.get(k.kw); return <tr key={k.kw}>
            <td><b>{k.kw}</b>{k.note ? <div className="muted" style={{ fontSize: 11.5 }}>{en ? k.noteEn : k.note}</div> : null}</td><td>{en ? INTENT_EN[k.intent] || k.intent : k.intent}</td>
            <td>{k.url ? <a className="ltr" href={k.status === 'draft' ? '/drafts' + k.url : k.url} target="_blank" rel="noopener noreferrer">{k.url}</a> : '—'}</td>
            <td><span className={`chip ${k.status === 'live' ? 'ok' : k.status === 'draft' ? 'draft' : 'bad'}`}>{t.st[k.status]}</span></td>
            <td>{t.prio[k.pr] || k.pr}</td><td>{en ? CONV_EN[k.conv] || k.conv : k.conv}</td>
            <td className="num">{g ? `${fmt(g.impressions)}, ${g.position}` : <span className="muted">{t.notMeasured}</span>}</td>
          </tr> })}
        </tbody></table></div>
      </div>}

      {view === 'content' && <div className="card">
        <p className="seo-q">{t.contentNote}</p>
        {!drafts ? <div className="muted">{t.loading}</div> : drafts.map(d => <div key={d.slug} className="issue">
          <b>{en ? d.en.h1 : d.he.h1}</b>
          <div className="fix"><b>{t.targetQ}:</b> {en ? d.target?.en : d.target?.he}</div>
          {!en && <div className="fix"><b>{t.why}:</b> {d.why}</div>}
          <div style={{ display: 'flex', gap: 8, marginTop: 6 }}><a className="btn" href={d.he.path} target="_blank" rel="noopener noreferrer"><BIcon name="external" size={15}/>{t.preview}</a><a className="btn" href={d.en.path} target="_blank" rel="noopener noreferrer"><BIcon name="external" size={15}/>{t.previewEn}</a></div>
        </div>)}
      </div>}

      {view === 'links' && <div className="card">
        <p className="seo-q">{t.linksNote}</p>
        <div className="tw"><table><thead><tr><th>{t.site}</th><th>{t.kind}</th><th>{t.why}</th><th>{t.action}</th><th>{t.pr}</th></tr></thead><tbody>
          {LINKS.map(l => <tr key={l.site}><td><b>{l.site}</b></td><td>{en ? l.en.kind : l.kind}</td><td>{en ? l.en.why : l.why}</td><td>{en ? l.en.action : l.action}</td><td>{t.prio[l.pr] || l.pr}</td></tr>)}
        </tbody></table></div>
        <h3 style={{ marginTop: 16 }}>{t.outreach}</h3>
        <textarea readOnly rows={7} value={en ? OUTREACH_DRAFT.en : OUTREACH_DRAFT.he}/>
        <button type="button" className="btn" style={{ marginTop: 8 }} onClick={() => navigator.clipboard?.writeText(en ? OUTREACH_DRAFT.en : OUTREACH_DRAFT.he).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) })}>{copied ? t.copied : t.copy}</button>
      </div>}

      {view === 'leads' && <div className="card">
        <p className="seo-q">{t.leadsNote}</p>
        <div className="kpis" style={{ marginBottom: 14 }}>
          <div className="kpi"><span>{t.all}</span><b>{fmt(leadStats.total)}</b></div>
          {Object.entries(leadStats.byChannel).sort((a, b) => b[1] - a[1]).map(([c, n]) => <div key={c} className="kpi"><span>{en ? CHANNEL_EN[c] : CHANNEL_HE[c]}</span><b>{fmt(n)}</b></div>)}
        </div>
        <h3>{t.landing}</h3>
        <div className="tw"><table><thead><tr><th>{t.page}</th><th>{t.n}</th><th>{t.fromSearch}</th><th>{t.fromAi}</th></tr></thead><tbody>
          {leadStats.landing.map(r => <tr key={r.page}><td className="ltr">{r.page}</td><td className="num">{r.n}</td><td className="num">{r.organic}</td><td className="num">{r.ai}</td></tr>)}
        </tbody></table></div>
      </div>}
    </div>
  )
}
