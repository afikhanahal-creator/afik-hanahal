import { BIcon, Glyph, IconText, BrandEmpty } from './brandIcons.jsx'
import { StagePicker } from './StagePicker.jsx'
import { adminToken } from './adminAuth.js'
// Lead card — opens in the middle of the screen from the leads board / table.
// Edit everything about a lead (details, needs, management), keep notes and tasks, and read the smart analysis.
// Every change saves on its own (onUpdate → PATCH /api/contacts → crm_data).
import { useState, useEffect, useRef, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { FaFileSignature } from './brandIconAdapters.jsx'
import { LeadDocsTab } from './LeadDocsTab.jsx'
import { FaWhatsapp, FaChartPie, FaExpand, FaCompress } from 'react-icons/fa'
import { FaTimes, FaPhone, FaEnvelope, FaMagic, FaUser, FaStickyNote, FaTasks, FaCheck, FaTrash, FaCopy, FaPlus, FaClock, FaBullseye, FaExclamationTriangle, FaLightbulb, FaQuestionCircle, FaComments, FaShieldAlt, FaSyncAlt, FaMapMarkerAlt, FaBuilding, FaCalendarAlt, FaTag, FaFlag, FaArrowUp, FaArrowDown, FaInfoCircle, FaUserCheck, FaExternalLinkAlt, FaSearch, FaHandshake, FaEdit } from './brandIconAdapters.jsx'
import { T } from './automationsUI.jsx'
import { sourceLabel, sourceColor, originLines, leadCampaign, leadCampaignTag, leadCampaignFull, leadProject, toggleProjectInName, lastContact, lastContactText } from './lib/leadFields.js'
import LeadChatTab from './LeadChatTab.jsx'
import LeadMarketAd from './LeadMarketAd.jsx'
import LeadConversation from './LeadConversation.jsx'
import { ProjectChip } from './LeadProjects.jsx'
import { useProjects } from './lib/projectsStore.js'
import Splitter, { SPLITTER_CSS } from './Splitter.jsx'
import { useSharedAutoConfig, getSharedAutoConfig, setSharedAutoConfig } from './lib/autoConfigStore.js'
import { useAdminTheme } from './adminTheme.js'
import { autoApi } from './AutomationsApi.jsx'
import DateTimePicker from './DateTimePicker.jsx'
import { FollowUpComposer, FollowUpList, FollowUpButton } from './FollowUpTask.jsx'
import { followUpPresets, setNextFollowUp, dueIso, describeDue, updateTasks } from '../lib/follow-up.js'
import WaFace from './WaFace.jsx'
import TaskPresetInput, { rememberTaskText } from './TaskPresetInput.jsx'
import SmartVoiceInput from './SmartVoiceInput.jsx'
import { MentionPicker, MentionText, TagButton, TagChips, TagReminders, countText, useNoteTags, useTagged } from './TagPeople.jsx'
import { hasPast, tagTasks, withoutTags } from '../lib/tag-people.js'

const TR = {
  he: {
    addProject: p => `+ הוספת הפרויקט: ${p}`, removeProject: 'הסרת שם הפרויקט', projectTip: 'השם מתעדכן גם במרכז הלידים ובצ׳אטים', convShow: 'הצג שיחה', convHide: 'הסתר שיחה', convTip: 'כל ההתכתבות בוואטסאפ עם הליד, לצד הפרטים',
    lastContact: 'קשר אחרון', convResize: 'גרירה לשינוי רוחב השיחה (לחיצה כפולה מחזירה)', sideResize: 'גרירה לשינוי גובה פרטי המקור', chatMax: 'השיחה על כל הכרטיס', chatRestore: 'חזרה לפרטים', cardFull: 'מסך מלא', cardRestore: 'הקטנת הכרטיס', chatW: { narrow: 'צר', half: 'חצי', wide: 'רחב' }, chatWTip: 'רוחב השיחה',
    tabs: { details: 'פרטים ועריכה', notes: 'הערות ופעילות', chat: 'שיחת וואטסאפ', tasks: 'משימות', docs: 'מסמכים וחתימות', analysis: 'ניתוח חכם' },
    call: 'התקשר', wa: 'וואטסאפ', email: 'מייל', analyze: 'נתח ליד', reanalyze: 'נתח מחדש', analyzing: 'מנתח…', close: 'סגירה', saved: 'נשמר', saving: 'שומר…', saveFailed: 'השמירה נכשלה — בדקו חיבור ונסו שוב',
    sec: { contact: 'פרטי קשר', need: 'מה הלקוח מחפש', prop: 'הנכס שהתעניין בו', msg: 'ההודעה של הלקוח', manage: 'ניהול הליד', source: 'מקור הליד' },
    f: { name: 'שם מלא', phone: 'טלפון', email: 'אימייל', contactTime: 'זמן נוח ליצירת קשר', dealType: 'סוג עסקה', propertyType: 'סוג נכס', area: 'אזור / יישוב', rooms: 'חדרים', budget: 'תקציב (₪)', timeline: 'לוח זמנים', financing: 'מימון', propTitle: 'נכס', propLocation: 'מיקום הנכס', msg: 'הודעה', priority: 'עדיפות', owner: 'אחראי', followUp: 'מעקב הבא', tags: 'תגיות', tagPh: 'הוסף תגית ו-Enter' },
    opt: {
      dealType: { '': '—', buy: 'קנייה', sell: 'מכירה', rent: 'השכרה', invest: 'השקעה' },
      timeline: { '': '—', now: 'מיידי', soon: 'בחודשים הקרובים', year: 'עד שנה', later: 'לא דחוף' },
      financing: { '': '—', cash: 'מזומן / הון עצמי', approved: 'משכנתא – יש אישור עקרוני', mortgage: 'משכנתא – צריך ליווי', unknown: 'לא ידוע' },
      priority: { '': '—', low: 'נמוכה', normal: 'רגילה', high: 'גבוהה', urgent: 'דחופה' },
    },
    campaign: 'קמפיין', form: 'טופס', answers: 'תשובות מהטופס', created: 'נכנס', none: '—',
    evCreated: 'הליד נכנס למערכת', evAnalyzed: s => `ניתוח: ציון ${s}`,
    history: 'היסטוריה', newEntry: 'תיעוד חדש', kinds: { note: 'הערה', call: 'שיחה', meeting: 'פגישה', wa: 'וואטסאפ' },
    kindPh: { note: 'מה חשוב לזכור על הליד? (Ctrl+Enter לשמירה)', call: 'מה עלה בשיחה — מה מחפש, תקציב, אזור, מה הצעד הבא… (Ctrl+Enter לשמירה)', meeting: 'סיכום הפגישה — מה הוצג, איך הגיב, מה סוכם… (Ctrl+Enter לשמירה)', wa: 'מה נכתב בוואטסאפ / מה סוכם… (Ctrl+Enter לשמירה)' },
    outcome: 'איך הסתיימה השיחה?', outcomes: { answered: 'דיברנו', no_answer: 'לא ענה', callback: 'ביקש שנחזור', not_relevant: 'לא רלוונטי' },
    save: 'שמור', cancel: 'ביטול', edit: 'עריכה', del: 'מחיקה', delQ: 'למחוק את הרשומה?', yes: 'כן, למחוק', no: 'לא', edited: 'נערך',
    draftKept: 'הטיוטה נשמרת אוטומטית', filters: { all: 'הכול', notes: 'הערות ושיחות', system: 'מערכת' },
    upcoming: 'מעקב מתוכנן', overdueFu: 'מעקב באיחור', dayToday: 'היום', dayYesterday: 'אתמול', emptyHistory: 'עוד אין היסטוריה. כל הערה, שיחה ושינוי שלב יופיעו כאן.',
    evStage: (a, b) => `שלב: ${a} ← ${b}`, evTaskDone: 'משימה הושלמה', evAuto: { welcome: 'הודעת פתיחה נשלחה בוואטסאפ', noreply: n => `הודעת מעקב ${n} נשלחה בוואטסאפ`, stage: 'הודעת שלב נשלחה בוואטסאפ', reengage: 'הודעת חזרה נשלחה בוואטסאפ', reply: 'מענה אוטומטי נשלח בוואטסאפ', other: 'הודעה אוטומטית נשלחה' },
    via: 'דרך', moveTo: s => `הליד יעבור לשלב "${s}"`,
    fuTitle: 'פולו אפ – לחזור אליהם', fuSub: 'בחרו מתי לחזור לליד. כשמגיע הזמן נשלחת תזכורת בוואטסאפ למספר המשרד, עם השם, הטלפון וקישור לכרטיס.', taskPh: 'משימה חדשה (למשל: לשלוח תשריט)', taskRemind: 'תזכורת בוואטסאפ', taskRemindTip: 'כשמגיע הזמן נשלחת למשרד הודעה עם שם הליד, הטלפון, המשימה וקישור לכרטיס', taskRemindOn: 'תישלח תזכורת בוואטסאפ', taskReminded: 'התזכורת נשלחה', due: 'עד', addTask: 'הוסף', noTasks: 'אין משימות פתוחות', overdue: 'באיחור', today: 'היום', done: 'הושלמו',
    gradeName: { hot: 'חם', warm: 'פושר', cool: 'קריר', cold: 'קר' }, rules: 'ציון כללים', aiAdj: 'תיקון AI', conf: { high: 'ביטחון גבוה', medium: 'ביטחון בינוני', low: 'ביטחון נמוך' },
    noAnalysis: 'עוד לא נותח', noAnalysisSub: 'הניתוח אוסף את כל מה שידוע על הליד – ההודעה, תשובות הטופס, השיחה בוואטסאפ, אוטומציות, פניות חוזרות והנכס שהתעניין בו – ומחשב ציון שקוף עם תדריך לשיחה.',
    brief: 'תדריך לשיחה', next: 'הצעד הבא', msgSuggest: 'הודעה מוצעת', copy: 'העתק', copied: 'הועתק', openChat: 'פתח שיחה',
    why: 'למה הציון הזה', groups: { contact: 'זמינות', intent: 'כוונה ובהירות', engage: 'מעורבות', source: 'מקור והיסטוריה', stage: 'שלב וטריות', fit: 'התאמה לנכס' },
    ask: 'שאלות לשיחה', points: 'נקודות לשיחה', objections: 'התנגדויות צפויות', risks: 'סיכונים', needs: 'צרכים', persona: 'מי הלקוח', motivation: 'מוטיבציה', bestTime: 'זמן מומלץ ליצירת קשר',
    signals: { budget: 'תקציב', dealType: 'עסקה', timeline: 'זמנים', financing: 'מימון', inbound: 'הודעות ממנו', repeats: 'פניות חוזרות', listing: 'מחיר הנכס' },
    tl: { now: 'מיידי', soon: 'חודשים', later: 'לא דחוף' }, fin: { cash: 'מזומן', mortgage: 'משכנתא' }, dt: { buy: 'קנייה', sell: 'מכירה', rent: 'השכרה', invest: 'השקעה' },
    aiOff: 'מוצג ניתוח מבוסס כללים. תדריך ה-AI לא זמין כרגע:', researching: 'מחפש מידע על הליד…', briefing: 'כותב תדריך…',
    who: 'מי הליד — אימות ומחקר', verdict: { confirmed: 'זהות מאומתת', likely: 'זהות סבירה', unverified: 'זהות לא אומתה', mismatch: 'אי-התאמה בפרטים' }, dataQ: { rich: 'נמצא מידע רב', some: 'נמצא מידע חלקי', thin: 'נמצא מעט', none: 'לא נמצא מידע ציבורי' },
    searches: n => `${n} חיפושים`, phoneTypes: { mobile: 'נייד', landline: 'קווי', voip: 'קו 07 (VoIP)', foreign: 'מספר זר', invalid: 'מספר לא תקין', service: 'מספר שירות', missing: 'אין מספר' }, nameQ: { full: 'שם מלא', 'first-only': 'שם פרטי בלבד', suspicious: 'שם חשוד', missing: 'אין שם' },
    identityCheck: 'מה אומת', matchedBy: 'התאמה לפי', toConfirm: 'מה יאשר את הזהות', profiles: 'פרופילים ומקורות ציבוריים', professional: 'עיסוק', rePro: 'איש נדל״ן', publicOwner: 'המספר מופיע ציבורית אצל', hooks: 'נקודות לחימום השיחה', verify: 'שאלות לאימות עדין', flags: 'דגלים אדומים', sources: 'מקורות', opener: 'משפט פתיחה', warmup: 'תוכנית חימום', researchOff: 'המחקר לא רץ:', noResearch: 'טרם נערך מחקר על הליד — לחצו "נתח מחדש".', aiFix: { workspace: 'מפתח ה-API לא משויך ל-Workspace. צרו מפתח חדש בתוך Workspace (console.anthropic.com → Workspaces → Default → API keys), החליפו את ANTHROPIC_API_KEY ב-Vercel ופרסו מחדש.', admin_key: 'הוכנס מפתח Admin (sk-ant-admin…), שלא יכול לנתח. צרו מפתח API רגיל בתוך Workspace, החליפו ב-Vercel ופרסו מחדש.', auth: 'מפתח ה-API לא תקין. העתיקו אותו מחדש ל-Vercel ופרסו מחדש.', no_key: 'לא הוגדר מפתח ANTHROPIC_API_KEY ב-Vercel.' }, analyzedAt: t => `נותח ${t}`, legacy: 'ניתוח קודם (גרסה ישנה) – לחצו "נתח מחדש" לניתוח המדויק החדש',
  },
  en: {
    addProject: p => `+ Add the project: ${p}`, removeProject: 'Remove the project name', projectTip: 'The name updates in the Lead Center and the chats too', convShow: 'Show chat', convHide: 'Hide chat', convTip: 'The whole WhatsApp conversation with the lead, next to the details',
    lastContact: 'Last contact', convResize: 'Drag to resize the conversation (double-click resets)', sideResize: 'Drag to resize the source details', chatMax: 'Chat on the whole card', chatRestore: 'Back to the details', cardFull: 'Full screen', cardRestore: 'Shrink the card', chatW: { narrow: 'Narrow', half: 'Half', wide: 'Wide' }, chatWTip: 'Chat width',
    tabs: { details: 'Details', notes: 'Notes & activity', chat: 'WhatsApp chat', tasks: 'Tasks', docs: 'Documents & signatures', analysis: 'Smart analysis' },
    call: 'Call', wa: 'WhatsApp', email: 'Email', analyze: 'Analyze lead', reanalyze: 'Re-analyze', analyzing: 'Analyzing…', close: 'Close', saved: 'Saved', saving: 'Saving…', saveFailed: 'Not saved — check the connection and try again',
    sec: { contact: 'Contact details', need: 'What they are looking for', prop: 'Property of interest', msg: 'Their message', manage: 'Lead management', source: 'Lead source' },
    f: { name: 'Full name', phone: 'Phone', email: 'Email', contactTime: 'Best time to reach', dealType: 'Deal type', propertyType: 'Property type', area: 'Area / town', rooms: 'Rooms', budget: 'Budget (₪)', timeline: 'Timeline', financing: 'Financing', propTitle: 'Property', propLocation: 'Property location', msg: 'Message', priority: 'Priority', owner: 'Owner', followUp: 'Next follow-up', tags: 'Tags', tagPh: 'Add a tag and press Enter' },
    opt: {
      dealType: { '': '—', buy: 'Buy', sell: 'Sell', rent: 'Rent', invest: 'Invest' },
      timeline: { '': '—', now: 'Immediately', soon: 'In the coming months', year: 'Within a year', later: 'No rush' },
      financing: { '': '—', cash: 'Cash / equity', approved: 'Mortgage – pre-approved', mortgage: 'Mortgage – needs guidance', unknown: 'Unknown' },
      priority: { '': '—', low: 'Low', normal: 'Normal', high: 'High', urgent: 'Urgent' },
    },
    campaign: 'Campaign', form: 'Form', answers: 'Form answers', created: 'Created', none: '—',
    evCreated: 'Lead came in', evAnalyzed: s => `Analysis: score ${s}`,
    history: 'History', newEntry: 'New entry', kinds: { note: 'Note', call: 'Call', meeting: 'Meeting', wa: 'WhatsApp' },
    kindPh: { note: 'What should we remember about this lead? (Ctrl+Enter saves)', call: 'What came up in the call — what they want, budget, area, next step… (Ctrl+Enter saves)', meeting: 'Meeting summary — what was shown, how they reacted, what was agreed… (Ctrl+Enter saves)', wa: 'What was said on WhatsApp / agreed… (Ctrl+Enter saves)' },
    outcome: 'How did the call end?', outcomes: { answered: 'We talked', no_answer: 'No answer', callback: 'Call back', not_relevant: 'Not relevant' },
    save: 'Save', cancel: 'Cancel', edit: 'Edit', del: 'Delete', delQ: 'Delete this entry?', yes: 'Yes, delete', no: 'No', edited: 'edited',
    draftKept: 'Your draft is kept automatically', filters: { all: 'All', notes: 'Notes & calls', system: 'System' },
    upcoming: 'Follow-up scheduled', overdueFu: 'Follow-up overdue', dayToday: 'Today', dayYesterday: 'Yesterday', emptyHistory: 'No history yet. Every note, call and stage change shows up here.',
    evStage: (a, b) => `Stage: ${a} → ${b}`, evTaskDone: 'Task completed', evAuto: { welcome: 'Welcome message sent on WhatsApp', noreply: n => `Follow-up ${n} sent on WhatsApp`, stage: 'Stage message sent on WhatsApp', reengage: 'Re-engagement message sent on WhatsApp', reply: 'Automatic reply sent on WhatsApp', other: 'Automatic message sent' },
    via: 'via', moveTo: s => `The lead moves to “${s}”`,
    fuTitle: 'Follow-up – get back to them', fuSub: 'Pick when to get back to the lead. When it is due, the office number gets a WhatsApp reminder with the name, phone and a link to the card.', taskPh: 'New task (e.g. send the site plan)', taskRemind: 'WhatsApp reminder', taskRemindTip: 'When it is due, the office gets a message with the lead name, phone, the task and a link to the card', taskRemindOn: 'A WhatsApp reminder will be sent', taskReminded: 'Reminder sent', due: 'Due', addTask: 'Add', noTasks: 'No open tasks', overdue: 'Overdue', today: 'Today', done: 'Done',
    gradeName: { hot: 'Hot', warm: 'Warm', cool: 'Cool', cold: 'Cold' }, rules: 'Rule score', aiAdj: 'AI adjustment', conf: { high: 'High confidence', medium: 'Medium confidence', low: 'Low confidence' },
    noAnalysis: 'Not analyzed yet', noAnalysisSub: 'The analysis gathers everything we know – the message, form answers, the WhatsApp conversation, automations, repeat inquiries and the listing – and computes a transparent score with a call briefing.',
    brief: 'Call briefing', next: 'Next step', msgSuggest: 'Suggested message', copy: 'Copy', copied: 'Copied', openChat: 'Open chat',
    why: 'Why this score', groups: { contact: 'Reachability', intent: 'Intent & clarity', engage: 'Engagement', source: 'Source & history', stage: 'Stage & freshness', fit: 'Property fit' },
    ask: 'Questions to ask', points: 'Talking points', objections: 'Likely objections', risks: 'Risks', needs: 'Needs', persona: 'Who they are', motivation: 'Motivation', bestTime: 'Best time to reach',
    signals: { budget: 'Budget', dealType: 'Deal', timeline: 'Timeline', financing: 'Financing', inbound: 'Their messages', repeats: 'Repeat inquiries', listing: 'Listing price' },
    tl: { now: 'Now', soon: 'Months', later: 'No rush' }, fin: { cash: 'Cash', mortgage: 'Mortgage' }, dt: { buy: 'Buy', sell: 'Sell', rent: 'Rent', invest: 'Invest' },
    aiOff: 'Showing the rule-based analysis. The AI briefing is unavailable:', researching: 'Researching the lead…', briefing: 'Writing the briefing…',
    who: 'Who the lead is — verification & research', verdict: { confirmed: 'Identity confirmed', likely: 'Identity likely', unverified: 'Identity not verified', mismatch: 'Details do not match' }, dataQ: { rich: 'Rich public data', some: 'Some public data', thin: 'Little found', none: 'No public data found' },
    searches: n => `${n} searches`, phoneTypes: { mobile: 'Mobile', landline: 'Landline', voip: '07x line (VoIP)', foreign: 'Foreign number', invalid: 'Invalid number', service: 'Service number', missing: 'No number' }, nameQ: { full: 'Full name', 'first-only': 'First name only', suspicious: 'Suspicious name', missing: 'No name' },
    identityCheck: 'What was verified', matchedBy: 'Matched by', toConfirm: 'What would confirm it', profiles: 'Public profiles & sources', professional: 'Occupation', rePro: 'Real-estate professional', publicOwner: 'Number publicly listed under', hooks: 'Rapport hooks', verify: 'Gentle verification questions', flags: 'Red flags', sources: 'Sources', opener: 'Opening line', warmup: 'Warm-up plan', researchOff: 'Research did not run:', noResearch: 'No research yet — click "Re-analyze".', aiFix: { workspace: 'The API key is not tied to a workspace. Create a new key inside a workspace (console.anthropic.com → Workspaces → Default → API keys), replace ANTHROPIC_API_KEY in Vercel and redeploy.', admin_key: 'An Admin key (sk-ant-admin…) was entered; it cannot run the analysis. Create a regular API key inside a workspace, replace it in Vercel and redeploy.', auth: 'The API key is invalid. Copy it into Vercel again and redeploy.', no_key: 'ANTHROPIC_API_KEY is not set in Vercel.' }, analyzedAt: t => `Analyzed ${t}`, legacy: 'Older analysis – press "Re-analyze" for the new, more accurate one',
  },
}
const GRADE_COLOR = { hot: '#B9463F', warm: '#B98128', cool: '#6C93BF', cold: '#94A3B8' }
// the conversation column's width (dragged), kept in this browser
const CONV_W_KEY = 'afik_lead_card_conv_w2', CONV_W = [400, 1200]

const CSS = `
  .lc *{box-sizing:border-box}
  .lc button{min-height:0;min-width:0}
  .lc-body{display:grid;grid-template-columns:minmax(0,1fr) 320px;flex:1;min-height:0}
  .lc-body.conv{grid-template-columns:minmax(0,1fr) var(--lc-conv,minmax(460px,48%));transition:grid-template-columns .18s ease}
  /* the chat tab on a computer: the conversation takes the whole card, under one slim line with the AI summary */
  .lc-body.chatview{display:flex;flex-direction:column}
  .lc-body.chatview .lc-main{flex:0 1 auto;max-height:46%;min-height:0;display:flex;flex-direction:column;padding:8px 14px!important;border-bottom:1px solid var(--au-line)}
  .lc-body.chatview .lct-root{min-height:0}
  .lc-body.chatview .lct-sum{box-shadow:none!important;border:none!important;background:transparent!important;border-radius:0!important;padding:1px 2px!important}
  .lc-body.chatview .lc-rail{flex:1 1 0;min-height:300px;border-inline-start:none}
  /* the summary opened: a column beside the conversation, so the chat keeps its whole height */
  @media (min-width:1200px){
    .lc-body.chatview:has(.lct-root.open){flex-direction:row}
    .lc-body.chatview:has(.lct-root.open) .lc-main{flex:0 0 340px;max-height:none;border-bottom:none;border-inline-end:1px solid var(--au-line)}
    .lc-body.chatview:has(.lct-root.open) .lct-sum>header{flex-wrap:wrap!important}
  }
  /* ── a calm, Apple-like frame: hairlines, one accent, quiet buttons ── */
  .lc-head{padding:14px 20px 12px;border-bottom:1px solid var(--au-line);display:flex;align-items:center;gap:14px;flex-wrap:wrap}
  /* a computer: the name and the actions on one line, every stage under them across the whole card */
  .lc-head.w{padding:10px 20px;gap:8px 12px}
  .lc-head.w .lc-hmain{display:contents}
  .lc-head.w .lc-act{height:36px;min-height:0!important}
  .lc-head.w .lc-htitle{flex:1 1 200px;min-width:0}
  .lc-head.w .stp{order:9;flex:1 0 100%;margin-top:0;gap:6px}
  .lc-head.w .stp-btn{min-height:32px;padding:4px 10px}
  .lc-head.w .stp-other .stp-btn{min-height:28px;padding:2px 10px}
  @media (min-width:1240px){
    .lc-head.w .stp{flex-direction:row;align-items:center;gap:14px}
    .lc-head.w .stp-flow{flex:1 1 auto;min-width:0}
    .lc-head.w .stp-other{flex:none;flex-wrap:nowrap}
  }
  .lc-avatar{width:50px;height:50px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:19px;font-weight:700;flex-shrink:0}
  .lc-name{margin:0;font-size:20px;font-weight:600;letter-spacing:-.02em;color:var(--au-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;display:inline-flex;align-items:baseline;gap:8px}
  .lc-camp{font-size:13.5px;font-weight:500;color:var(--au-text3)}
  .lc-grade{display:inline-flex;align-items:center;gap:6px;height:24px;padding:0 10px;border-radius:8px;font-size:12px;font-weight:700;font-variant-numeric:tabular-nums}
  .lc-stages{display:flex;gap:4px;margin-top:8px;flex-wrap:wrap}
  .lc-stage{height:26px;padding:0 10px;border-radius:8px;border:1px solid transparent;background:transparent;color:var(--au-text2);font-size:11.5px;font-weight:500;cursor:pointer;font-family:inherit;display:inline-flex;align-items:center;gap:6px;transition:background .12s,color .12s}
  .lc-stage i{width:7px;height:7px;border-radius:50%;background:var(--sc);opacity:.75}
  .lc-stage:hover{background:rgba(var(--ov),.06);color:var(--au-text)}
  .lc-stage[aria-checked=true]{background:var(--sc);color:#fff;font-weight:600;cursor:default}
  .lc-stage[aria-checked=true] i{background:#fff;opacity:.9}
  .lc-ib{width:34px;height:34px;border-radius:9px;border:1px solid rgba(var(--ov),.1);background:transparent;color:var(--au-text2);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:background .12s,color .12s}
  .lc-ib:hover{background:rgba(var(--ov),.06);color:var(--au-text)}
  .lc-ib[aria-pressed=true]{background:rgba(var(--brand-rgb),.1);color:var(--au-brand-text);border-color:rgba(var(--brand-rgb),.35)}
  .lc-ib.sm{width:28px;height:28px;border-radius:8px}
  .lc-act.quiet{background:transparent;color:var(--au-text);border:1px solid rgba(var(--ov),.1);font-weight:600}
  .lc-act.quiet:hover{background:rgba(var(--ov),.05);filter:none}
  .lc-act.quiet.on{background:rgba(37,211,102,.1);border-color:rgba(37,211,102,.3)}
  .lc-act.primary{background:var(--au-brand);color:#fff;border:none;box-shadow:0 1px 2px rgba(20,30,80,.12)}
  .lc-act .lc-num{font-weight:500;opacity:.85;font-variant-numeric:tabular-nums}
  .lc-tabs{display:flex;gap:2px;padding:0 14px;border-bottom:1px solid var(--au-line);overflow-x:auto;flex-shrink:0;scrollbar-width:none}
  .lc-tabs::-webkit-scrollbar{display:none}
  .lc-tab{color:var(--au-text3);border-bottom-color:transparent;transition:color .12s}
  .lc-tab:hover{color:var(--au-text)}
  .lc-tab[aria-selected=true]{color:var(--au-text);border-bottom-color:var(--au-brand)}
  .lc-tab-n{min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:rgba(var(--ov),.08);color:var(--au-text2);font-size:10.5px;font-weight:600;display:inline-flex;align-items:center;justify-content:center}
  .lc-tab[aria-selected=true] .lc-tab-n{background:rgba(var(--brand-rgb),.12);color:var(--au-brand-text)}
  .lc-rail-bar{display:flex;align-items:center;gap:8px;height:40px;padding:0 10px 0 12px;border-bottom:1px solid var(--au-line);flex:none;background:var(--au-s2,transparent)}
  .lc-rail-t{flex:none;display:inline-flex;align-items:center;gap:7px;font-size:12.5px;font-weight:600;color:var(--au-text2)}
  .lc-seg{display:inline-flex;gap:1px;padding:2px;border-radius:8px;background:rgba(var(--ov),.06)}
  .lc-seg button{height:24px;padding:0 9px;border:none;border-radius:6px;background:transparent;color:var(--au-text2);font:inherit;font-size:11.5px;font-weight:600;cursor:pointer}
  .lc-seg button:hover{background:var(--au-card,#fff);color:var(--au-text);box-shadow:0 1px 2px rgba(0,0,0,.08)}
  .lc-grip::after{opacity:.55!important}
  .lc-grip:hover::after,.lc-grip.on::after{opacity:1!important}
  .lc .lc-tab{font-size:14px;font-weight:600;height:46px;padding:0 16px}
  .lc .lc-in{height:40px;font-size:14px;border-color:rgba(var(--ov),.12)}
  .lc .lc-in:focus{box-shadow:0 0 0 3px rgba(var(--brand-rgb),.14)}
  /* the side column on a wide screen: the lead's source / details on top (folds), the whole WhatsApp conversation under it */
  .lc-rail{position:relative;min-height:0;min-width:0;display:flex;flex-direction:column;border-inline-start:1px solid var(--au-line);background:rgba(var(--ov),.015)}
  .lc-rail-stack{position:relative;flex:1;min-height:0;display:flex;flex-direction:column}
  .lc-rail .lc-side{border-inline-start:none!important;flex:none;border-bottom:1px solid var(--au-line)}
  /* open: a panel floating over the top of the chat — the conversation keeps its whole height underneath */
  .lc-rail .lc-side.is-open{position:absolute;top:0;inset-inline:0;z-index:9;max-height:min(66%,560px);background:var(--au-card)!important;box-shadow:0 20px 48px rgba(0,0,0,.18);border-radius:0 0 16px 16px;border:1px solid var(--au-line);border-top:none}
  .lc-rail .lc-side.is-open .lc-side-fold{position:sticky;top:-16px;margin:-16px -16px 0;padding:12px 16px;background:var(--au-card);z-index:1}
  .lc-src-btn{flex:1 1 0;min-width:0;height:28px;display:inline-flex;align-items:center;gap:6px;padding:0 8px;border:none;border-radius:8px;background:none;color:var(--au-text3);font:inherit;font-size:12.5px;cursor:pointer;text-align:start}
  .lc-src-btn span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .lc-src-btn svg{flex:none}
  .lc-src-btn:hover,.lc-src-btn.on{background:rgba(var(--ov),.05);color:var(--au-text)}
  .lc-rail-conv{flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}
  .lc-side-fold{display:flex;align-items:center;gap:8px;width:100%;border:none;background:none;padding:0;cursor:pointer;font:inherit;font-size:12.5px;font-weight:800;color:var(--au-text3);text-align:start}
  .lc-side-fold .sum{flex:1;min-width:0;font-weight:500;color:var(--au-text2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .lcd-proj{margin-top:6px;border:1px dashed rgba(var(--brand-rgb),.45);background:rgba(var(--brand-rgb),.06);color:var(--au-brand-text);border-radius:999px;padding:3px 11px;font:inherit;font-size:12px;font-weight:700;cursor:pointer}
  .lcd-proj:hover{background:rgba(var(--brand-rgb),.12)}
  .lc-conv{position:relative;min-height:0;min-width:0;display:flex;flex-direction:column;overflow:hidden;border-inline-start:1px solid var(--au-line)}
  .lc-conv-tab{height:max(460px,72vh);border-radius:14px;overflow:hidden;border:1px solid var(--au-line);margin-top:14px}
  .lc-main.chatfill>.lct-root>.lct-sum{box-shadow:none}
  .lc-main.chatfill>.lc-conv-tab{margin-top:10px}
  @media (max-width:640px){.lc-main.chatfill>.lc-conv-tab{height:calc(100dvh - 322px)!important;min-height:340px!important}}
  @media (min-width:981px){
    .lc-main.chatfill{display:flex;flex-direction:column;padding:12px!important}
    .lc-main.chatfill>.lct-root{flex:0 1 auto;min-height:0;max-height:46%}
    .lc-main.chatfill>.lct-root.open{min-height:130px}
    .lc-main.chatfill>.lc-conv-tab{flex:1 1 0;height:auto;min-height:300px}
  }
  .lc-grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
  .lc-grid3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
  .lc-in{width:100%;height:42px;padding:0 12px;border-radius:10px;border:1px solid var(--au-s3-line);background:var(--au-input);color:var(--au-text);font-family:inherit;font-size:14.5px;outline:none;transition:border-color .15s,box-shadow .15s}
  .lc-in:focus{border-color:var(--au-brand);box-shadow:0 0 0 3px rgba(var(--brand-rgb),.2)}
  textarea.lc-in{height:auto;padding:9px 11px;line-height:1.55;resize:vertical}
  select.lc-in{appearance:auto}
  .lc-tab{height:48px;padding:0 18px;border:none;background:none;cursor:pointer;font-family:inherit;font-size:15px;font-weight:700;display:inline-flex;align-items:center;gap:7px;border-bottom:2px solid transparent;white-space:nowrap}
  .lc-last{margin-inline-start:auto;align-self:center;flex:none;display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 11px;border-radius:999px;font-size:12.5px;white-space:nowrap;border:1px solid transparent}
  .lc-last .k{color:var(--au-text2)}
  .lc-tab{flex:none}
  @media (max-width:640px){.lc-last .h,.lc-last .k{display:none}}
  .lc-last b{font-weight:700}
  .lc-last .h{color:var(--au-text2)}
  .lc-last--ok{background:rgba(59,143,102,.10);color:#0E8A57;border-color:rgba(59,143,102,.28)}
  .lc-last--warn{background:rgba(192,138,46,.12);color:#A66300;border-color:rgba(192,138,46,.34)}
  .lc-last--old{background:rgba(180,72,90,.10);color:#C2283E;border-color:rgba(180,72,90,.3)}
  html[data-admin-theme=dark] .lc-last--ok{color:#3DDC97}
  html[data-admin-theme=dark] .lc-last--warn{color:#FDBA4D}
  html[data-admin-theme=dark] .lc-last--old{color:#F87287}
  .lcd-row:hover{background:rgba(var(--ov),.04)}
  .lc-hist-act{opacity:.55;transition:opacity .15s}.lc-hist:hover .lc-hist-act,.lc-hist-act:focus-within{opacity:1}
  .lc-hist-act button:hover{background:rgba(var(--ov),.08)!important;color:var(--au-text)!important}
  @media (hover:none){.lc-hist-act{opacity:1}}
  .lc-act{height:34px;padding:0 12px;border-radius:9px;display:inline-flex;align-items:center;gap:7px;font-size:12.5px;font-weight:600;cursor:pointer;font-family:inherit;text-decoration:none;white-space:nowrap;transition:filter .15s,background .12s}
  .lc-act:hover{filter:brightness(1.1)}
  @keyframes lc-in{from{opacity:0;transform:translateY(10px) scale(.985)}to{opacity:1;transform:none}}
  @keyframes lc-spin{to{transform:rotate(360deg)}}
  @media (max-width:980px){.lc-body{grid-template-columns:minmax(0,1fr);overflow-y:auto}.lc-side{border-inline-start:none!important;border-top:1px solid var(--au-line)}.lc-main{overflow:visible!important;min-width:0}.lc-conv-tab{min-width:0;max-width:100%}}
  @media (max-width:640px){.lc-grid2,.lc-grid3{grid-template-columns:1fr}.lc-hide-m{display:none!important}.lc-head{padding:12px 14px 10px;gap:8px 10px;position:relative;display:grid!important;grid-template-columns:auto minmax(0,1fr);align-items:center}.lc-htitle{padding-inline-end:46px}.lc-head .lc-act{min-height:0;height:38px}.lc-hmain{display:contents}.lc-hmain>.stp{grid-column:1/-1;margin-top:2px}.lc-num{display:none}.lc-head>div.lc-hacts{grid-column:1/-1;display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;width:100%}.lc-head>div.lc-hacts>.lc-act{width:100%;justify-content:center;padding:0 4px;gap:5px}.lc-head>div.lc-hacts>*{min-width:0}.lc-head>div.lc-hacts>.lc-ib:last-child{position:absolute;top:12px;inset-inline-end:12px}.lc-name{font-size:18px}.lc-act{height:32px;padding:0 10px;font-size:12px}.lc-tabs{padding:0 6px}.lc .lc-tab{padding:0 11px;font-size:13px;height:42px}.lc-main{padding:12px!important}.lc-conv-tab{height:calc(100dvh - 260px);min-height:380px;margin-top:10px}}
  @media (max-width:640px){.lcd{padding:0!important}.lc-dialog{border-radius:0!important;height:100%!important;border:none!important}}
  @media (prefers-reduced-motion:reduce){.lc-dialog{animation:none!important}}
`
const initials = n => [...String(n || '?').trim()][0] || '?'
const AVATARS = ['#B4485A', '#6E79C4', '#2F8A5F', '#B98A3E', '#7A5FAE', '#3D6E99', '#B8693A', '#3E8E9C']
const avatarBg = n => AVATARS[(String(n || '').charCodeAt(0) || 0) % AVATARS.length]
const fmtWhen = (ts, lang) => { try { return new Date(ts).toLocaleString(lang === 'en' ? 'en-GB' : 'he-IL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) } catch { return '' } }
const uid = () => Math.random().toString(36).slice(2, 10)
const asNotes = n => (Array.isArray(n) ? n : typeof n === 'string' && n.trim() ? [{ id: 'legacy', text: n, ts: 0 }] : [])
const shekel = n => (Number(n) ? `₪${Number(n).toLocaleString('he-IL')}` : '')

// ── small pieces ───────────────────────────────────────────────────────────────
function Section({ title, icon: Ic, children, right }) {
  return (
    <section style={{ background: T.card, border: '1px solid rgba(var(--ov),.08)', borderRadius: 16, padding: 18, boxShadow: '0 1px 2px rgba(20,30,80,.03)' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
        {Ic && <Ic size={12} style={{ color: T.brandText, opacity: .9 }}/>}
        <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600, letterSpacing: '-.01em', color: T.text, flex: 1 }}>{title}</h3>
        {right}
      </header>
      {children}
    </section>
  )
}
function Field({ label, children }) {
  return <label style={{ display: 'flex', flexDirection: 'column', gap: 5, minWidth: 0 }}><span style={{ fontSize: 12, fontWeight: 500, color: T.text3 }}>{label}</span>{children}</label>
}
// Text / number / date input that saves on blur (and Enter for single-line)
function EditInput({ value, onSave, type = 'text', multiline, rows = 3, placeholder, dir }) {
  const [v, setV] = useState(value ?? '')
  const focused = useRef(false)
  // a refresh of the lead from the server never overwrites what is being typed right now
  useEffect(() => { if (!focused.current) setV(value ?? '') }, [value])
  const commit = () => { focused.current = false; const nv = type === 'number' ? (v === '' ? '' : Number(String(v).replace(/[^\d.]/g, ''))) : v; if (String(nv ?? '') !== String(value ?? '')) onSave(nv) }
  const common = { className: 'lc-in', value: v, placeholder, dir, onChange: e => setV(e.target.value), onFocus: () => { focused.current = true }, onBlur: commit }
  return multiline
    ? <textarea {...common} rows={rows}/>
    : <input {...common} type={type === 'number' ? 'text' : type} inputMode={type === 'number' ? 'numeric' : undefined} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }}/>
}
function EditSelect({ value, options, onSave }) {
  return <select className="lc-in" value={value || ''} onChange={e => onSave(e.target.value)}>{Object.entries(options).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
}
function Chip({ children, color = '#5C67B8', onRemove }) {
  return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 26, padding: '0 10px', borderRadius: 20, background: `${color}1c`, color: T.text, fontSize: 12, fontWeight: 700, border: `1px solid ${color}40` }}>{children}{onRemove && <button type="button" onClick={onRemove} aria-label="×" style={{ background: 'none', border: 'none', color: T.text3, cursor: 'pointer', padding: 0, display: 'inline-flex' }}><FaTimes size={9}/></button>}</span>
}
function ListBlock({ title, icon: Ic, items, color = T.brandText }) {
  if (!items?.length) return null
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12.5, fontWeight: 800, color: T.text2, marginBottom: 8 }}><Ic size={11} style={{ color }}/>{title}</div>
      <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}>
        {items.map((x, i) => <li key={i} style={{ display: 'flex', gap: 8, fontSize: 13, lineHeight: 1.55, color: T.text }}><span style={{ color, flexShrink: 0 }}>•</span><span>{x}</span></li>)}
      </ul>
    </div>
  )
}
function ScoreRing({ score, grade, size = 96 }) {
  const c = GRADE_COLOR[grade] || GRADE_COLOR.cold, r = (size - 10) / 2, len = 2 * Math.PI * r
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(var(--ov),.08)" strokeWidth="8"/>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={c} strokeWidth="8" strokeLinecap="round" strokeDasharray={`${(score / 100) * len} ${len}`} style={{ transition: 'stroke-dasharray .6s' }}/>
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }}>
        <b style={{ fontSize: size / 3.4, color: T.text, fontVariantNumeric: 'tabular-nums', lineHeight: 1 }}>{score}</b>
        <span style={{ fontSize: 10.5, color: T.text3 }}>/100</span>
      </div>
    </div>
  )
}

// ── main ───────────────────────────────────────────────────────────────────────
const WIDE_Q = '(min-width: 1040px)'
const CONV_KEY = 'afik_lead_card_conv_v2'
// the automations config (the template library for the composer): the admin's shared copy (src/lib/autoConfigStore.js), so an
// edit in "אוטומציות" or from any chat shows here at once; read here only when the card opens before the admin has it
let cfgP = null
const loadCfg = () => (cfgP ||= autoApi.get('auto-config').then(d => { if (d?.config) setSharedAutoConfig(d.config); return d?.config || null }).catch(() => { cfgP = null; return null }))
// a message from the card's conversation goes out like the chats tab's (Green API through /api/meta/chat-send)
const sendWa = async (phone, text, opts = {}) => {
  try {
    const r = await fetch('/api/meta/chat-send', { method: 'POST', headers: { 'Content-Type': 'application/json', get Authorization() { return `Bearer ${adminToken()}` } }, body: JSON.stringify({ phone, message: text, ...(opts.image ? { image: opts.image } : {}), ...(opts.quotedMessageId ? { quotedMessageId: opts.quotedMessageId } : {}), ...(opts.file ? { file: opts.file, fileName: opts.fileName || '' } : {}) }) })
    const d = await r.json().catch(() => ({}))
    return r.ok && d.ok ? { ok: true } : { ok: false, error: d.error || `HTTP ${r.status}`, quota: !!d.quota }
  } catch (e) { return { ok: false, error: e.message } }
}

// 0528017210 / 972528017210 → 052-801-7210 (the number as people read it)
function phoneShown(p) {
  const d = String(p || '').replace(/\D/g, ''), l = d.startsWith('972') ? '0' + d.slice(3) : d
  if (/^0[57]\d{8}$/.test(l)) return `${l.slice(0, 3)}-${l.slice(3, 6)}-${l.slice(6)}`
  if (/^0[2-9]\d{7}$/.test(l)) return `${l.slice(0, 2)}-${l.slice(2, 5)}-${l.slice(5)}`
  return String(p || '')
}

export default function LeadCard({ lead, onClose, onUpdate, onUpdateStatus, onEnrich, onOpenChat, lang = 'he', stages = [], initialTab = 'details' }) {
  const t = TR[lang] || TR.he
  const dir = lang === 'en' ? 'ltr' : 'rtl'
  const [tab, setTab] = useState(initialTab)
  const bodyRef = useRef(null)
  const [convW] = useState(() => { try { const v = Number(localStorage.getItem(CONV_W_KEY)); return v >= CONV_W[0] && v <= CONV_W[1] ? v : 0 } catch { return 0 } })
  const [chatLast, setChatLast] = useState(null)       // the open conversation's newest message { at, dir }
  const [cardFull, setCardFull] = useState(() => { try { return localStorage.getItem('afik_lead_card_full') === '1' } catch { return false } })
  const toggleCardFull = () => setCardFull(v => { try { localStorage.setItem('afik_lead_card_full', v ? '0' : '1') } catch {} return !v })
  const setConvWidth = v => { bodyRef.current?.style.setProperty('--lc-conv', `${v}px`); try { localStorage.setItem(CONV_W_KEY, String(v)) } catch {} }
  useEffect(() => { setChatLast(null) }, [lead.id])
  const { isDark } = useAdminTheme()
  // the whole WhatsApp conversation sits next to the details on a wide screen (hidden by choice, remembered)
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(WIDE_Q).matches)
  useEffect(() => { const m = window.matchMedia?.(WIDE_Q); if (!m) return; const f = () => setWide(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  const [convOn, setConvOn] = useState(() => { try { return localStorage.getItem(CONV_KEY) !== '0' } catch { return true } })
  const toggleConv = () => setConvOn(v => { try { localStorage.setItem(CONV_KEY, v ? '0' : '1') } catch {} return !v })
  const chatView = tab === 'chat' && wide && !!lead.phone      // the chat tab on a computer: the conversation on the whole card
  const showConv = wide && !!lead.phone && (convOn || chatView)
  const cfg = useSharedAutoConfig()
  useEffect(() => { if (lead.phone && !getSharedAutoConfig()) loadCfg() }, [lead.phone])
  const [saveState, setSaveState] = useState('')
  const [copied, setCopied] = useState(false)
  const dialogRef = useRef(null)
  const saveTimer = useRef(null)

  // Runs once per open. It used to depend on onClose — a new inline function on every parent render (polls, saves,
  // syncs) — so it re-ran while typing and pulled the focus out of the note box mid-word.
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  useEffect(() => {
    const onKey = e => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      // Esc inside a text field leaves the field first; a second Esc closes the card
      const a = document.activeElement
      if (a && dialogRef.current?.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) { a.blur(); dialogRef.current?.focus(); return }
      onCloseRef.current()
    }
    window.addEventListener('keydown', onKey)
    const prev = document.activeElement
    dialogRef.current?.focus()
    return () => { window.removeEventListener('keydown', onKey); prev?.focus?.() }
  }, [])

  // → Promise<boolean>: false when the server did not take it (updateLead answers null on a network error)
  const projects = useProjects()
  const [infoFolded, setInfoFolded] = useState(() => { try { return localStorage.getItem('afik_lead_card_info_v2') !== '1' } catch { return true } })
  const foldInfo = () => setInfoFolded(v => { try { localStorage.setItem('afik_lead_card_info_v2', v ? '1' : '0') } catch {} return !v })
  const save = patch => {
    setSaveState('saving')
    return Promise.resolve(onUpdate(lead.id, patch)).then(r => r !== null && r?.ok !== false, () => false).then(ok => {
      setSaveState(ok ? 'saved' : 'error'); clearTimeout(saveTimer.current); saveTimer.current = setTimeout(() => setSaveState(''), ok ? 1600 : 6000)
      return ok
    })
  }
  const set = key => v => save({ [key]: v })

  const en = lead.enrichment || {}
  const isV2 = en.version === 2
  const enriching = en.status === 'enriching'
  const stage = stages.find(s => s.id === (lead.leadStatus || 'new')) || stages[0] || { id: 'new', label: 'ליד חדש', en: 'New', color: '#3D6E99' }
  const notes = asNotes(lead.notes)
  const tasks = Array.isArray(lead.tasks) ? lead.tasks : []
  const openTasks = tasks.filter(x => !x.done).length
  const src = lead.source || (String(lead.id).startsWith('meta_') ? 'meta' : 'website')
  const campaign = leadCampaignTag(lead, lang)
  const campaignFull = leadCampaignFull(lead, lang)
  const stageName = id => { const g = stages.find(x => x.id === id); return g ? (lang === 'en' ? g.en : g.label) : (id || '') }

  // "+ הוספת הפרויקט": the project after the name ("סוזנה · זרובבל 15"), the same rename as everywhere (CRM, Lead Center, chats)
  const project = leadProject(lead)
  const projToggle = toggleProjectInName(lead.name, project)
  const projectBtn = project && lead.name ? (
    <button type="button" className="lcd-proj" onClick={() => save({ name: projToggle.next })} title={t.projectTip}>
      {projToggle.has ? t.removeProject : t.addProject(project)}
    </button>
  ) : null

  const copyMsg = async text => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch {} }

  const header = (
    <div className={`lc-head${wide ? ' w' : ''}`}>
      <WaFace phone={lead.phone} lead={lead} name={lead.name} size={wide ? 42 : 50} lang={lang}>
      <span className="lc-avatar" style={{ ...(wide ? { width: 42, height: 42, fontSize: 16 } : {}), background: `${avatarBg(lead.name)}1C`, color: avatarBg(lead.name) }}>{initials(lead.name)}</span>
      </WaFace>
      <div className="lc-hmain" style={{ flex: '1 1 220px', minWidth: 0 }}>
        <div className="lc-htitle" style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <h2 id="lc-title" className="lc-name">
            {lead.name || t.none}
            {campaign && <span className="lc-camp" title={`${t.campaign}: ${campaignFull}`}><bdi>{campaign}</bdi></span>}
          </h2>
          {isV2 && <span className="lc-grade" title={t.why} style={{ background: `${GRADE_COLOR[en.grade]}16`, color: GRADE_COLOR[en.grade] }}>{en.score100} · {t.gradeName[en.grade]}</span>}
          {saveState && <span role="status" style={{ fontSize: 11.5, color: saveState === 'saved' ? T.green : saveState === 'error' ? '#B9463F' : T.text3, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 5 }}>{saveState === 'saved' && <FaCheck size={9}/>}{saveState === 'saved' ? t.saved : saveState === 'error' ? t.saveFailed : t.saving}</span>}
        </div>
        <StagePicker current={stage.id} stages={stages} lang={lang} onPick={id => (onUpdateStatus ? onUpdateStatus(lead, id) : save({ leadStatus: id }))}/>
      </div>
      <div className="lc-hacts" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {/* calling back is the main thing to do with a lead: the primary button, with the number on it */}
        {lead.phone && <a className="lc-act primary" href={`tel:${lead.phone}`}><FaPhone size={11}/>{t.call}<bdi dir="ltr" className="lc-num">{phoneShown(lead.phone)}</bdi></a>}
        {lead.phone && onOpenChat && <button type="button" className="lc-act quiet" onClick={() => { onOpenChat(lead); onClose() }}><FaWhatsapp size={13} style={{ color: '#25D366' }}/>{t.wa}</button>}
        <FollowUpButton lead={lead} lang={lang} onSave={save}/>
        {lead.email && <a className="lc-act quiet lc-hide-m" href={`mailto:${lead.email}`}><FaEnvelope size={11} style={{ color: '#B4485A' }}/>{t.email}</a>}
        {onEnrich && <button type="button" className="lc-act quiet" disabled={enriching} onClick={() => { onEnrich(lead); setTab('analysis') }} style={{ opacity: enriching ? .7 : 1 }}>
          {enriching ? <FaSyncAlt size={11} style={{ animation: 'lc-spin 1s linear infinite' }}/> : <FaMagic size={11}/>}{enriching ? t.analyzing : isV2 ? t.reanalyze : t.analyze}</button>}
        {wide && lead.phone && !chatView && <button type="button" className={`lc-act quiet${convOn ? ' on' : ''}`} aria-pressed={convOn} title={t.convTip} onClick={toggleConv}><FaComments size={12}/>{convOn ? t.convHide : t.convShow}</button>}
        {wide && <button type="button" className="lc-ib" onClick={toggleCardFull} aria-pressed={cardFull} title={cardFull ? t.cardRestore : t.cardFull} aria-label={cardFull ? t.cardRestore : t.cardFull}>{cardFull ? <FaCompress size={12}/> : <FaExpand size={12}/>}</button>}
        <button type="button" className="lc-ib" onClick={onClose} aria-label={t.close}><FaTimes size={13}/></button>
      </div>
    </div>
  )

  // "קשר אחרון": the newest touch — the open conversation's last message, calls, meetings, WhatsApp notes, automatic sends
  const lastTouch = useMemo(() => lastContactText(lastContact(lead, chatLast), lang, Date.now(), lead.ts || lead.created_at), [lead, chatLast, lang])
  const tabs = [['details', FaUser, t.tabs.details], ['notes', FaStickyNote, t.tabs.notes, notes.length || null], ['chat', FaWhatsapp, t.tabs.chat, lead.chatSummary?.lastWord === 'lead' ? '!' : null], ['tasks', FaTasks, t.tabs.tasks, openTasks || null], ['docs', FaFileSignature, t.tabs.docs, (lead.documents || []).length || null], ['analysis', FaChartPie, t.tabs.analysis]]
  const tabBar = (
    <div role="tablist" className="lc-tabs">
      {tabs.map(([id, Ic, label, badge]) => (
        <button key={id} type="button" role="tab" aria-selected={tab === id} className="lc-tab" onClick={() => setTab(id)}>
          <Ic size={11}/>{label}{badge ? <span className="lc-tab-n">{badge}</span> : null}
        </button>
      ))}
      {lastTouch && (
        <span className={`lc-last lc-last--${lastTouch.level}`} title={lastTouch.full ? `${t.lastContact}: ${lastTouch.full}` : undefined} role="status">
          <FaClock size={11}/><span className="k">{t.lastContact}:</span>
          {lastTouch.none ? <b>{lastTouch.when}</b> : <><b>{lastTouch.date}</b><span className="h">({lastTouch.ago})</span></>}
          {lastTouch.how && <span className="h">· {lastTouch.how}</span>}
        </span>
      )}
    </div>
  )

  // ── Details tab ───────────────────────────────────────────────────────────
  const [tagDraft, setTagDraft] = useState('')
  const tags = Array.isArray(lead.tags) ? lead.tags : []
  const details = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Section title={t.sec.contact} icon={FaUser}>
        <div className="lc-grid2">
          <Field label={t.f.name}><EditInput value={lead.name} onSave={set('name')}/>{projectBtn}{lead.originalName && lead.originalName !== lead.name && <div style={{ fontSize: 12, color: 'var(--au-text3)', marginTop: 4 }}>{lang === 'en' ? 'Name on the form' : 'השם בטופס'}: <b style={{ color: 'var(--au-text2)' }}><bdi>{lead.originalName}</bdi></b></div>}</Field>
          <Field label={t.f.phone}><EditInput value={lead.phone} onSave={set('phone')} dir="ltr"/></Field>
          <Field label={lang === 'en' ? 'Project' : 'פרויקט'}><ProjectChip lead={lead} projects={projects} lang={lang} size="field" onAssign={patch => save(patch)}/></Field>
          <Field label={t.f.email}><EditInput value={lead.email} onSave={set('email')} type="email" dir="ltr"/></Field>
          <Field label={t.f.contactTime}><EditInput value={lead.contactTime} onSave={set('contactTime')} placeholder={lang === 'en' ? 'e.g. mornings, after 17:00' : 'למשל: בבקרים, אחרי 17:00'}/></Field>
        </div>
      </Section>
      <Section title={t.sec.need} icon={FaBullseye}>
        <div className="lc-grid3">
          <Field label={t.f.dealType}><EditSelect value={lead.dealType} options={t.opt.dealType} onSave={set('dealType')}/></Field>
          <Field label={t.f.propertyType}><EditInput value={lead.propertyType} onSave={set('propertyType')} placeholder={lang === 'en' ? 'Plot, apartment, house…' : 'מגרש, דירה, בית…'}/></Field>
          <Field label={t.f.area}><EditInput value={lead.area} onSave={set('area')} placeholder={lang === 'en' ? 'Hod Hasharon, Tel Mond…' : 'הוד השרון, תל מונד…'}/></Field>
          <Field label={t.f.budget}><EditInput value={lead.budget} onSave={set('budget')} type="number" dir="ltr" placeholder="2,500,000"/></Field>
          <Field label={t.f.timeline}><EditSelect value={lead.timeline} options={t.opt.timeline} onSave={set('timeline')}/></Field>
          <Field label={t.f.financing}><EditSelect value={lead.financing} options={t.opt.financing} onSave={set('financing')}/></Field>
          <Field label={t.f.rooms}><EditInput value={lead.rooms} onSave={set('rooms')} dir="ltr"/></Field>
        </div>
      </Section>
      <Section title={t.sec.prop} icon={FaBuilding}>
        <div className="lc-grid2">
          <Field label={t.f.propTitle}><EditInput value={lead.propTitle} onSave={set('propTitle')}/></Field>
          <Field label={t.f.propLocation}><EditInput value={lead.propLocation} onSave={set('propLocation')}/></Field>
        </div>
      </Section>
      <Section title="מקור במרקטפלייס" icon={FaBullseye}><LeadMarketAd lead={lead} onSave={save}/></Section>
      <Section title={t.sec.msg} icon={FaComments}>
        <EditInput value={lead.msg} onSave={set('msg')} multiline rows={4}/>
      </Section>
      <Section title={t.sec.manage} icon={FaFlag}>
        <div className="lc-grid3">
          <Field label={t.f.priority}><EditSelect value={lead.priority} options={t.opt.priority} onSave={set('priority')}/></Field>
          <Field label={t.f.owner}><EditInput value={lead.owner} onSave={set('owner')}/></Field>
          <Field label={t.f.followUp}><DateTimePicker value={lead.followUp || ''} onChange={v => save(setNextFollowUp(lead, v))} format="local" lang={lang} presets={followUpPresets(Date.now(), lang)} label={t.f.followUp} style={{ width: '100%' }}/></Field>
        </div>
        <div style={{ marginTop: 12 }}>
          <Field label={t.f.tags}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              {tags.map(g => <Chip key={g} onRemove={() => save({ tags: tags.filter(x => x !== g) })}>{g}</Chip>)}
              <input className="lc-in" style={{ width: 200, height: 30 }} value={tagDraft} placeholder={t.f.tagPh} onChange={e => setTagDraft(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && tagDraft.trim()) { e.preventDefault(); if (!tags.includes(tagDraft.trim())) save({ tags: [...tags, tagDraft.trim()] }); setTagDraft('') } }}/>
            </div>
          </Field>
        </div>
      </Section>
    </div>
  )

  // ── Notes & history tab ───────────────────────────────────────────────────
  // One composer (note / call / meeting / WhatsApp, a call also gets its outcome) and one timeline of everything that
  // happened to the lead: notes, calls, stage changes, automatic WhatsApp messages, analysis, finished tasks.
  const draftKey = `afik_lead_note_draft:${lead.id}`
  const [noteDraft, setNoteDraftRaw] = useState(() => { try { return localStorage.getItem(draftKey) || '' } catch { return '' } })
  const setNoteDraft = v => { setNoteDraftRaw(v); try { v ? localStorage.setItem(draftKey, v) : localStorage.removeItem(draftKey) } catch {} }
  const [noteKind, setNoteKind] = useState('note')
  const [outcome, setOutcome] = useState('')
  const [histFilter, setHistFilter] = useState('all')
  const [editId, setEditId] = useState(null), [editText, setEditText] = useState('')
  const [delId, setDelId] = useState(null)
  const noteRef = useRef(null)
  const grow = el => { if (el) { el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 320)}px` } }
  useEffect(() => { grow(noteRef.current) }, [noteDraft, tab])
  const OUTCOME = { answered: { icon: '✅', glyph: 'phoneOk', color: '#2F8A5F' }, no_answer: { icon: '📵', glyph: 'phoneOff', color: '#B98128' }, callback: { icon: '🔁', glyph: 'phoneBack', color: '#4A7FB0' }, not_relevant: { icon: '🚫', glyph: 'ban', color: '#94A3B8' } }
  const KIND = { note: { Ic: FaStickyNote, color: '#7A5FAE' }, call: { Ic: FaPhone, color: '#4A7FB0' }, meeting: { Ic: FaHandshake, color: '#2F8A5F' }, wa: { Ic: FaWhatsapp, color: '#25D366' } }
  const noteTags = useNoteTags(noteDraft, lang)
  const canAdd = !!(noteDraft.trim() || (noteKind === 'call' && outcome)) && !noteTags.blocked
  const addNote = () => {
    if (!canAdd) return
    const oc = noteKind === 'call' && outcome ? OUTCOME[outcome] : null
    // the outcome goes into the text too, so the board card's "last note" reads the same
    const text = [oc ? `${oc.icon} ${t.outcomes[outcome]}` : '', noteDraft.trim()].filter(Boolean).join(' · ')
    const note = { id: uid(), text, ts: Date.now(), kind: noteKind, ...(oc ? { outcome } : {}) }
    const patch = { notes: [...notes.filter(n => n.id !== 'legacy' || n.text), note] }
    if (noteKind === 'call') patch.lastCallAt = note.ts
    if (outcome === 'no_answer') patch.noAnswerCount = (Number(lead.noAnswerCount) || 0) + 1
    const cur = lead.leadStatus || 'new'
    const move = noteKind !== 'call' ? '' : outcome === 'not_relevant' && cur !== 'irrelevant' && stages.some(x => x.id === 'irrelevant') ? 'irrelevant'
      : outcome === 'answered' && cur === 'new' && stages.some(x => x.id === 'contacted') ? 'contacted' : ''
    // one PATCH after the other: the server merges each into crm_data, two at once could drop the note
    save(noteTags.apply(lead, patch, note)).then(ok => { if (ok && move) onUpdateStatus ? onUpdateStatus(lead, move) : ok && move && save({ leadStatus: move }) })
    setNoteDraft(''); setOutcome(''); noteTags.reset()
    setTimeout(() => noteRef.current?.focus(), 0)
  }
  const saveEdit = n => { const text = editText.trim(); if (text && text !== n.text) save({ notes: notes.map(x => (x === n ? { ...x, id: x.id && x.id !== 'legacy' ? x.id : uid(), ts: x.ts || Date.now(), text, editedAt: Date.now() } : x)) }); setEditId(null) }

  const events = useMemo(() => {
    const ev = []
    notes.forEach((n, i) => {
      if (!n.text) return
      const kind = KIND[n.kind] ? n.kind : 'note'
      const oc = OUTCOME[n.outcome]
      // an old note without a date (a plain-text note from before) is shown at the lead's arrival, without a time
      ev.push({ key: `n${n.id || i}`, nk: n.id || `i${i}`, ts: n.ts || lead.ts || 1, undated: !n.ts, group: 'notes', note: n, kind, Ic: KIND[kind].Ic, color: oc ? oc.color : KIND[kind].color, title: t.kinds[kind] })
    })
    ;(Array.isArray(lead.stageLog) ? lead.stageLog : []).forEach((x, i) => x?.at && ev.push({ key: `s${i}`, ts: Number(x.at) || Date.parse(x.at), group: 'system', Ic: FaFlag, color: (stages.find(g => g.id === x.to) || {}).color || T.brandText, title: t.evStage(stageName(x.from || 'new'), stageName(x.to)) }))
    const sent = (lead.auto && lead.auto.sent) || {}
    Object.entries(sent).forEach(([k, at]) => {
      const ts = Date.parse(at) || Number(at); if (!ts) return
      const base = k.split(':')[0], n = k.split(':')[1]
      const title = base === 'noreply' ? t.evAuto.noreply(n) : (typeof t.evAuto[base] === 'string' ? t.evAuto[base] : t.evAuto.other)
      ev.push({ key: `a${k}`, ts, group: 'system', Ic: FaWhatsapp, color: '#25D366', title })
    })
    tasks.forEach(x => x.done && x.doneAt && ev.push({ key: `t${x.id}`, ts: x.doneAt, group: 'system', Ic: FaCheck, color: '#2F8A5F', title: t.evTaskDone, body: x.text }))
    if (isV2 && en.enrichedAt) ev.push({ key: 'an', ts: Date.parse(en.enrichedAt) || en.enrichedAt, group: 'system', Ic: FaChartPie, color: GRADE_COLOR[en.grade] || T.brandText, title: t.evAnalyzed(en.score100) })
    if (lead.ts) ev.push({ key: 'c', ts: lead.ts, group: 'system', Ic: FaUserCheck, color: sourceColor(src), title: t.evCreated, body: [sourceLabel(src, lang), campaignFull !== sourceLabel(src, lang) && !/^(אתר|Website)$/.test(campaignFull) ? campaignFull : ''].filter(Boolean).join(' · ') })
    return ev.filter(e => e.ts).sort((a, b) => b.ts - a.ts)
  }, [lead, notes, tasks, en.enrichedAt, en.score100, isV2, t, lang, campaignFull]) // eslint-disable-line
  const shown = events.filter(e => histFilter === 'all' || e.group === histFilter)
  const dayLabel = ts => {
    const d = new Date(ts), s = new Date(); s.setHours(0, 0, 0, 0)
    const diff = Math.round((s - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5)
    return diff === 0 ? t.dayToday : diff === 1 ? t.dayYesterday : d.toLocaleDateString(lang === 'en' ? 'en-GB' : 'he-IL', { weekday: 'long', day: 'numeric', month: 'long' })
  }
  const timeOf = ts => new Date(ts).toLocaleTimeString(lang === 'en' ? 'en-GB' : 'he-IL', { hour: '2-digit', minute: '2-digit' })
  const fuTs = lead.followUp ? Date.parse(lead.followUp) : 0
  const pill = (on, color) => ({ display: 'inline-flex', alignItems: 'center', gap: 6, height: 30, padding: '0 12px', borderRadius: 20, border: `1px solid ${on ? color : T.s1Line}`, background: on ? `${color}1f` : 'transparent', color: on ? color : T.text2, fontSize: 12.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' })

  let lastDay = ''
  const notesTab = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Section title={t.newEntry} icon={FaPlus} right={noteDraft ? <span style={{ fontSize: 11, color: T.text3 }}>{t.draftKept}</span> : null}>
        <div role="radiogroup" aria-label={t.newEntry} style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
          {Object.entries(KIND).map(([k, { Ic, color }]) => (
            <button key={k} type="button" role="radio" aria-checked={noteKind === k} onClick={() => { setNoteKind(k); if (k !== 'call') setOutcome(''); noteRef.current?.focus() }} style={pill(noteKind === k, color)}><Ic size={11}/>{t.kinds[k]}</button>
          ))}
        </div>
        {noteKind === 'call' && (
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: T.text3, marginBottom: 6 }}>{t.outcome}</div>
            <div role="radiogroup" aria-label={t.outcome} style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {Object.entries(OUTCOME).map(([k, o]) => <button key={k} type="button" role="radio" aria-checked={outcome === k} onClick={() => setOutcome(v => (v === k ? '' : k))} style={pill(outcome === k, o.color)}><BIcon name={o.glyph} size={15}/>{t.outcomes[k]}</button>)}
            </div>
          </div>
        )}
        <textarea ref={noteRef} className="lc-in" rows={3} value={noteDraft} placeholder={t.kindPh[noteKind]} aria-label={t.kindPh[noteKind]}
          onChange={e => { setNoteDraft(e.target.value); grow(e.target) }} onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); addNote() } }}
          style={{ minHeight: 84, fontSize: 14 }}/>
        <MentionPicker inputRef={noteRef} value={noteDraft} onChange={setNoteDraft} lang={lang}/>
        <TagReminders lead={lead} text={noteDraft} tagged={noteTags.tagged} dues={noteTags.dues} onDues={noteTags.setDues} lang={lang}/>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 11.5, color: T.text3 }}>
            {noteKind === 'call' && outcome === 'not_relevant' && (lead.leadStatus || 'new') !== 'irrelevant' ? t.moveTo(stageName('irrelevant')) : noteKind === 'call' && outcome === 'answered' && (lead.leadStatus || 'new') === 'new' ? t.moveTo(stageName('contacted')) : ''}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginInlineStart: 'auto' }}>
          <SmartVoiceInput value={noteDraft} onChange={v => { setNoteDraft(v); if (noteRef.current) setTimeout(() => grow(noteRef.current), 0) }} contextType={noteKind === 'call' || noteKind === 'meeting' ? noteKind : 'note'} recordId={lead.id} lang={lang} inputRef={noteRef} hint={[lead?.name, lead?.campaignName].filter(Boolean).join(', ')}
            onCreateTasks={items => Promise.resolve(save(updateTasks(lead, [...tasks, ...items]))).then(x => x !== false)}/>
          <TagButton inputRef={noteRef} value={noteDraft} onChange={setNoteDraft} lang={lang}/>
          <button type="button" className="lc-act" disabled={!canAdd} onClick={addNote} style={{ background: canAdd ? 'var(--au-brand)' : 'rgba(var(--ov),.06)', color: canAdd ? '#fff' : T.text3, border: 'none', cursor: canAdd ? 'pointer' : 'default' }}><FaPlus size={10}/>{t.save}{countText(noteTags.count, lang)}</button>
          </span>
        </div>
      </Section>

      <Section title={t.history} icon={FaClock} right={
        <div role="tablist" style={{ display: 'flex', gap: 4 }}>
          {Object.entries(t.filters).map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={histFilter === k} onClick={() => setHistFilter(k)} style={{ height: 26, padding: '0 10px', borderRadius: 20, border: 'none', background: histFilter === k ? T.brandSoft : 'transparent', color: histFilter === k ? T.brandText : T.text3, fontSize: 11.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>{l}</button>)}
        </div>}>
        {fuTs > 0 && (() => { const late = fuTs < Date.now(), c = late ? '#B9463F' : '#A9741F'; return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 10, background: late ? 'rgba(185,70,63,.08)' : 'rgba(185,129,40,.1)', border: `1px solid ${late ? 'rgba(185,70,63,.3)' : 'rgba(185,129,40,.3)'}`, marginBottom: 12 }}>
            <FaCalendarAlt size={12} style={{ color: c }}/>
            <span style={{ fontSize: 13, fontWeight: 700, color: late ? c : T.text }}>{late ? t.overdueFu : t.upcoming}: {fmtWhen(fuTs, lang)}</span>
          </div>) })()}
        {!shown.length && <div style={{ fontSize: 13, color: T.text3, textAlign: 'center', padding: '18px 0' }}>{t.emptyHistory}</div>}
        <ol style={{ listStyle: 'none', margin: 0, padding: 0, position: 'relative' }}>
          {shown.map(e => {
            const day = dayLabel(e.ts), head = day !== lastDay
            lastDay = day
            const n = e.note
            return (
              <li key={e.key}>
                {head && <div style={{ fontSize: 11.5, fontWeight: 800, color: T.text3, margin: '10px 0 8px', paddingInlineStart: 40 }}>{day}</div>}
                <div className="lc-hist" style={{ display: 'flex', gap: 12, position: 'relative', paddingBottom: 12 }}>
                  <span aria-hidden style={{ position: 'absolute', insetInlineStart: 14, top: 30, bottom: 0, width: 2, background: T.divider }}/>
                  <span style={{ width: 30, height: 30, borderRadius: '50%', background: `${e.color}1f`, color: e.color, border: `1px solid ${e.color}55`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, zIndex: 1 }}><e.Ic size={11}/></span>
                  <div style={{ flex: 1, minWidth: 0, ...(n ? { background: T.card, border: `1px solid ${T.s1Line}`, borderRadius: 12, padding: '10px 12px' } : { paddingTop: 5 }) }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: n ? 12 : 13, fontWeight: n ? 800 : 600, color: n ? e.color : T.text }}>{e.title}</span>
                      {!e.undated && <span style={{ fontSize: 11.5, color: T.text3 }}>{timeOf(e.ts)}{n?.editedAt ? ` · ${t.edited}` : ''}</span>}
                      {n && editId !== e.nk && delId !== e.nk && (
                        <span className="lc-hist-act" style={{ marginInlineStart: 'auto', display: 'inline-flex', gap: 2 }}>
                          <button type="button" aria-label={t.edit} title={t.edit} onClick={() => { setEditId(e.nk); setEditText(n.text) }} style={{ background: 'none', border: 'none', color: T.text3, cursor: 'pointer', padding: 5, borderRadius: 6 }}><FaEdit size={11}/></button>
                          <button type="button" aria-label={t.del} title={t.del} onClick={() => setDelId(e.nk)} style={{ background: 'none', border: 'none', color: T.text3, cursor: 'pointer', padding: 5, borderRadius: 6 }}><FaTrash size={11}/></button>
                        </span>
                      )}
                    </div>
                    {n && editId === e.nk ? (
                      <div style={{ marginTop: 8 }}>
                        <textarea autoFocus className="lc-in" value={editText} onChange={ev => { setEditText(ev.target.value); grow(ev.target) }} ref={grow}
                          onKeyDown={ev => { if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); saveEdit(n) } if (ev.key === 'Escape') { ev.preventDefault(); setEditId(null) } }} style={{ fontSize: 13.5 }}/>
                        <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', alignItems: 'center', marginTop: 6 }}>
                          <SmartVoiceInput value={editText} onChange={setEditText} contextType="note" recordId={lead.id} lang={lang} size="sm" style={{ marginInlineEnd: 'auto' }}/>
                          <button type="button" className="lc-act" onClick={() => setEditId(null)} style={{ background: 'transparent', color: T.text2, border: `1px solid ${T.s1Line}` }}>{t.cancel}</button>
                          <button type="button" className="lc-act" onClick={() => saveEdit(n)} style={{ background: 'var(--au-brand)', color: '#fff', border: 'none' }}><FaCheck size={10}/>{t.save}</button>
                        </div>
                      </div>
                    ) : n ? (
                      <div style={{ fontSize: 13.5, color: T.text, whiteSpace: 'pre-wrap', lineHeight: 1.6, wordBreak: 'break-word', marginTop: 4 }}><MentionText text={n.text} names={n.tags}/></div>
                    ) : e.body ? <div style={{ fontSize: 12.5, color: T.text2, marginTop: 2, wordBreak: 'break-word' }}>{e.body}</div> : null}
                    {n && delId === e.nk && (
                      <div role="alertdialog" aria-label={t.delQ} style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 12.5, fontWeight: 700, color: '#B9463F' }}>{t.delQ}</span>
                        <button type="button" className="lc-act" onClick={() => { save({ notes: notes.filter(x => x !== n) }); setDelId(null) }} style={{ height: 28, background: '#B9463F', color: '#fff', border: 'none' }}>{t.yes}</button>
                        <button type="button" className="lc-act" onClick={() => setDelId(null)} style={{ height: 28, background: 'transparent', color: T.text2, border: `1px solid ${T.s1Line}` }}>{t.no}</button>
                      </div>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      </Section>
    </div>
  )

  // ── Tasks tab ─────────────────────────────────────────────────────────────
  const [taskDraft, setTaskDraft] = useState(''), [taskDue, setTaskDue] = useState(''), [taskRemind, setTaskRemind] = useState(true)
  // a task with a time sends the office a WhatsApp reminder when it is due (lib/follow-up.js reminderText, like a follow-up)
  const taskTags = useTagged(taskDraft)
  const taskPast = !!taskDue && taskTags.length > 0 && hasPast([taskDue])
  const addTask = () => {
    const text = taskDraft.trim(); if (!text || taskPast) return
    const due = dueIso(taskDue)
    rememberTaskText(withoutTags(text, taskTags))
    if (due && taskTags.length) save(tagTasks(lead, { text, people: taskTags, dues: [due], kind: 'task', remind: taskRemind }).patch)
    else save({ tasks: [...tasks, { id: uid(), text, due, done: false, createdAt: Date.now(), kind: 'task', remind: !!due && taskRemind }] }); setTaskDraft(''); setTaskDue('')
  }
  const plainTasks = tasks.filter(x => x.kind !== 'followup' || x.done)   // open follow-ups have their own list above
  const dueTone = d => { if (!d) return null; const x = Date.parse(d), s = new Date(); s.setHours(0, 0, 0, 0); if (x < s.getTime()) return ['#B9463F', t.overdue]; if (x < s.getTime() + 864e5) return ['#B98128', t.today]; return [T.text3, new Date(x).toLocaleDateString(lang === 'en' ? 'en-GB' : 'he-IL', { day: 'numeric', month: 'short' })] }
  const taskRow = x => {
    const tone = dueTone(x.due)
    return (
      <div key={x.id} className="lcd-row" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 10px', borderRadius: 10 }}>
        <button type="button" role="checkbox" aria-checked={!!x.done} onClick={() => save({ tasks: tasks.map(y => (y.id === x.id ? { ...y, done: !y.done, doneAt: !y.done ? Date.now() : null } : y)) })}
          style={{ width: 20, height: 20, borderRadius: 6, border: `2px solid ${x.done ? '#2F8A5F' : T.s3Line}`, background: x.done ? '#2F8A5F' : 'transparent', color: '#fff', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{x.done && <FaCheck size={9}/>}</button>
        <span style={{ flex: 1, minWidth: 0, fontSize: 13.5, color: x.done ? T.text3 : T.text, textDecoration: x.done ? 'line-through' : 'none' }}>{x.text} <TagChips task={x} lang={lang}/></span>
        {tone && !x.done && <span title={x.due ? describeDue(x.due, { lang }) : undefined} style={{ fontSize: 11.5, fontWeight: 700, color: tone[0], whiteSpace: 'nowrap' }}>{tone[1]}{/T\d/.test(String(x.due)) ? ` · ${new Date(x.due).toLocaleTimeString(lang === 'en' ? 'en-GB' : 'he-IL', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' })}` : ''}</span>}
        {!x.done && x.remind && <span title={x.remindedAt ? t.taskReminded : t.taskRemindOn} style={{ display: 'inline-flex', color: x.remindedAt ? T.green : '#2F8A5F' }}><FaWhatsapp size={12}/></span>}
        <button type="button" aria-label="delete" onClick={() => save({ tasks: tasks.filter(y => y.id !== x.id) })} style={{ background: 'none', border: 'none', color: T.text3, cursor: 'pointer', padding: 4 }}><FaTrash size={11}/></button>
      </div>
    )
  }
  const tasksTab = (
    <>
    <Section title={t.fuTitle} icon={FaClock}>
      <p style={{ margin: '0 0 12px', fontSize: 12.5, color: T.text2, lineHeight: 1.6 }}>{t.fuSub}</p>
      <FollowUpComposer lead={lead} lang={lang} onSave={save}/>
      <div style={{ marginTop: 12 }}><FollowUpList lead={lead} lang={lang} onSave={save}/></div>
    </Section>
    <Section title={t.tabs.tasks} icon={FaTasks}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <TaskPresetInput style={{ flex: '1 1 240px' }} value={taskDraft} placeholder={t.taskPh} onChange={setTaskDraft} onEnter={addTask} lang={lang}
          onPick={(p, d) => { if (!taskDue && d) setTaskDue(d) }}/>
        <DateTimePicker value={taskDue} onChange={setTaskDue} format="iso" lang={lang} label={t.due} placeholder={t.due} presets={followUpPresets(Date.now(), lang)}/>
        <label className="fu-bell" title={t.taskRemindTip} style={{ opacity: taskDue ? 1 : .55 }}>
          <input type="checkbox" checked={taskRemind} onChange={e => setTaskRemind(e.target.checked)}/>
          <span className="fu-sw" aria-hidden="true"/>
          <FaWhatsapp size={12} style={{ color: '#2F8A5F' }}/>{t.taskRemind}
        </label>
        <button type="button" className="lc-act" onClick={addTask} disabled={!taskDraft.trim()} style={{ background: taskDraft.trim() ? 'var(--au-brand)' : 'rgba(var(--ov),.06)', color: taskDraft.trim() ? '#fff' : T.text3, border: 'none', height: 38 }}><FaPlus size={10}/>{t.addTask}</button>
      </div>
      {taskTags.length > 0 && <div role="status" style={{ marginTop: 8, fontSize: 12.5, color: taskPast ? T.red : T.text2 }}>{lang === 'en'
        ? (taskPast ? 'That time has passed. Pick a later one.' : !taskDue ? `Pick a date so ${taskTags.map(p => p.name).join(', ')} gets a reminder` : !taskRemind ? 'The reminder is off, nothing will be sent' : `${taskTags.map(p => p.name).join(', ')}: WhatsApp reminder ${describeDue(taskDue, { lang })}`)
        : (taskPast ? 'השעה שנבחרה כבר עברה. בחרו שעה מאוחרת יותר.' : !taskDue ? `בחרו תאריך, כדי שתישלח תזכורת ל${taskTags.map(p => p.name).join(', ')}` : !taskRemind ? 'התזכורת כבויה, לא תישלח הודעה' : `תזכורת בוואטסאפ תגיע ל${taskTags.map(p => p.name).join(', ')} ${describeDue(taskDue, { lang })}`)}</div>}
      <div style={{ marginTop: 12 }}>
        {!plainTasks.filter(x => !x.done).length && <div style={{ fontSize: 13, color: T.text3, textAlign: 'center', padding: '14px 0' }}>{t.noTasks}</div>}
        {plainTasks.filter(x => !x.done).sort((a, b) => (Date.parse(a.due) || 9e15) - (Date.parse(b.due) || 9e15)).map(taskRow)}
        {plainTasks.some(x => x.done) && <>
          <div style={{ fontSize: 11.5, fontWeight: 800, color: T.text3, margin: '12px 10px 4px' }}>{t.done}</div>
          {plainTasks.filter(x => x.done).map(taskRow)}
        </>}
      </div>
    </Section>
    </>
  )

  // ── Analysis tab ──────────────────────────────────────────────────────────
  const b = en.brief || {}
  const rs = en.research || null   // prospect research (lib/lead-research.js): identity, phone, profiles, flags, hooks
  const sig = en.signals || {}
  const factorGroups = useMemo(() => {
    const g = {}
    for (const f of en.factors || []) (g[f.group] = g[f.group] || []).push(f)
    return Object.entries(g)
  }, [en.factors])
  const nextText = b.nextBestAction || (en.next ? (lang === 'en' ? en.next.en : en.next.he) : '')
  const askList = [...(b.questionsToAsk || []), ...((en.missing || []).map(m => (lang === 'en' ? m.en : m.he)))].filter((x, i, a) => a.indexOf(x) === i).slice(0, 6)
  const analysis = !isV2 ? (
    <Section title={t.tabs.analysis} icon={FaChartPie}>
      <div style={{ textAlign: 'center', padding: '22px 10px' }}>
        <span style={{ width: 56, height: 56, borderRadius: '50%', background: T.brandSoft, color: T.brandText, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><FaMagic size={20}/></span>
        <h3 style={{ margin: '12px 0 6px', fontSize: 16, color: T.text }}>{en.status === 'done' ? t.legacy : t.noAnalysis}</h3>
        <p style={{ margin: '0 auto 16px', maxWidth: 520, fontSize: 13, lineHeight: 1.6, color: T.text2 }}>{t.noAnalysisSub}</p>
        {en.notes && <p style={{ margin: '0 auto 16px', maxWidth: 560, fontSize: 13, lineHeight: 1.6, color: T.text, background: 'rgba(var(--ov),.03)', borderRadius: 10, padding: 12, textAlign: 'start' }}>{en.notes}</p>}
        {onEnrich && <button type="button" className="lc-act" disabled={enriching} onClick={() => onEnrich(lead)} style={{ background: 'var(--au-brand)', color: '#fff', border: 'none', height: 40, padding: '0 18px', fontSize: 13.5 }}>
          {enriching ? <FaSyncAlt size={12} style={{ animation: 'lc-spin 1s linear infinite' }}/> : <FaMagic size={12}/>}{enriching ? (en.stage === 'research' ? t.researching : en.stage === 'brief' ? t.briefing : t.analyzing) : t.analyze}</button>}
      </div>
    </Section>
  ) : (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, opacity: enriching ? .6 : 1, transition: 'opacity .2s' }}>
      <Section title={t.tabs.analysis} icon={FaChartPie} right={<span style={{ fontSize: 11.5, color: T.text3 }}>{t.analyzedAt(fmtWhen(en.enrichedAt, lang))}</span>}>
        <div style={{ display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
          <ScoreRing score={en.score100} grade={en.grade}/>
          <div style={{ flex: '1 1 260px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 18, fontWeight: 800, color: GRADE_COLOR[en.grade] }}>{t.gradeName[en.grade]}</span>
              <span style={{ fontSize: 12, color: T.text3 }}>{t.rules} {en.ruleScore}{en.adjustment ? ` · ${t.aiAdj} ${en.adjustment > 0 ? '+' : ''}${en.adjustment}` : ''}</span>
              {b.confidence && <span style={{ fontSize: 11.5, fontWeight: 700, color: T.text2, background: 'rgba(var(--ov),.05)', borderRadius: 20, padding: '2px 9px' }}>{t.conf[b.confidence]}</span>}
            </div>
            {(b.summary || en.scoreReason) && <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.65, color: T.text }}>{b.summary || en.scoreReason}</p>}
            {b.scoreAdjustmentReason && en.adjustment !== 0 && <div style={{ fontSize: 12, color: T.text3 }}>{t.aiAdj}: {b.scoreAdjustmentReason}</div>}
          </div>
        </div>
        {en.aiError && (
          <div role="status" style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginTop: 12, padding: '9px 12px', borderRadius: 10, background: 'rgba(185,129,40,.1)', border: '1px solid rgba(185,129,40,.3)', fontSize: 12.5, color: T.amberText }}>
            <FaInfoCircle size={12} style={{ flexShrink: 0, marginTop: 2 }}/><span>{t.aiOff} {(en.aiCode && t.aiFix?.[en.aiCode]) || en.aiError}</span>
          </div>
        )}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
          {[
            [t.signals.budget, sig.budget ? shekel(sig.budget) : (b.budgetRange && b.budgetRange)],
            [t.signals.dealType, t.dt[sig.dealType] || (b.dealType && t.dt[b.dealType])],
            [t.signals.timeline, t.tl[sig.timeline]],
            [t.signals.financing, t.fin[sig.financing]],
            [t.signals.inbound, sig.inbound || null],
            [t.signals.repeats, sig.repeats || null],
            [t.signals.listing, sig.listingPrice ? shekel(sig.listingPrice) : null],
          ].filter(x => x[1]).map(([k, v]) => (
            <span key={k} style={{ display: 'inline-flex', gap: 6, alignItems: 'baseline', padding: '6px 10px', borderRadius: 10, background: 'rgba(var(--ov),.04)', border: `1px solid ${T.divider}`, fontSize: 12 }}><span style={{ color: T.text3 }}>{k}</span><b style={{ color: T.text }}>{v}</b></span>
          ))}
        </div>
      </Section>

      {nextText && (
        <Section title={t.next} icon={FaBullseye}>
          <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: T.text, lineHeight: 1.55 }}>{nextText}</p>
          {(b.openingLine || rs?.opener) && <div style={{ marginTop: 8, fontSize: 13, color: T.text, lineHeight: 1.55 }}><span style={{ fontSize: 12, fontWeight: 800, color: T.text3 }}>{t.opener}: </span><span dir="auto">“{b.openingLine || rs.opener}”</span></div>}
          {b.warmUpPlan?.length > 0 && (
            <ol style={{ margin: '10px 0 0', paddingInlineStart: 20, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {b.warmUpPlan.map((x, i) => <li key={i} style={{ fontSize: 13, color: T.text, lineHeight: 1.5 }}>{x}</li>)}
            </ol>
          )}
          {(b.bestTimeToContact || en.bestHour != null) && <div style={{ fontSize: 12.5, color: T.text3, marginTop: 6, display: 'flex', alignItems: 'center', gap: 6 }}><FaClock size={10}/>{t.bestTime}: {b.bestTimeToContact || `${String(en.bestHour).padStart(2, '0')}:00`}</div>}
          {b.suggestedMessage && (
            <div style={{ marginTop: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: T.text2, marginBottom: 6 }}>{t.msgSuggest}</div>
              <div dir="auto" style={{ background: '#DCF8C6', color: '#111B21', borderRadius: '12px 12px 4px 12px', padding: '10px 12px', fontSize: 13.5, lineHeight: 1.55, whiteSpace: 'pre-wrap', maxWidth: 520 }}>{b.suggestedMessage}</div>
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <button type="button" className="lc-act" onClick={() => copyMsg(b.suggestedMessage)} style={{ background: 'rgba(var(--ov),.05)', color: T.text2, border: `1px solid ${T.s1Line}` }}><FaCopy size={10}/>{copied ? t.copied : t.copy}</button>
                {onOpenChat && lead.phone && <button type="button" className="lc-act" onClick={() => { copyMsg(b.suggestedMessage); onOpenChat(lead); onClose() }} style={{ background: 'rgba(37,211,102,.12)', color: '#2F8A5F', border: '1px solid rgba(37,211,102,.35)' }}><FaWhatsapp size={12}/>{t.openChat}</button>}
              </div>
            </div>
          )}
        </Section>
      )}

      {(rs || en.version === 2) && (
        <Section title={t.who} icon={FaUserCheck} right={rs && !rs.error ? <span style={{ fontSize: 11.5, color: T.text3 }}>{t.dataQ[rs.dataQuality] || ''}{rs.searches ? ` · ${t.searches(rs.searches)}` : ''}</span> : null}>
          {!rs ? <p style={{ margin: 0, fontSize: 13, color: T.text3 }}>{t.noResearch}</p> : rs.error ? (
            <div role="status" style={{ display: 'flex', gap: 8, alignItems: 'flex-start', padding: '9px 12px', borderRadius: 10, background: 'rgba(185,129,40,.1)', border: '1px solid rgba(185,129,40,.3)', fontSize: 12.5, color: T.amberText }}><FaInfoCircle size={12} style={{ flexShrink: 0, marginTop: 2 }}/><span>{t.researchOff} {(rs.code && t.aiFix?.[rs.code]) || rs.error}</span></div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                {(() => { const v = rs.identity?.verdict || 'unverified'; const col = v === 'confirmed' ? '#2F8A5F' : v === 'likely' ? '#6C93BF' : v === 'mismatch' ? '#B9463F' : '#B98128'; return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 11px', borderRadius: 20, fontSize: 12.5, fontWeight: 800, color: col, background: `${col}1f`, border: `1px solid ${col}55` }}><FaUserCheck size={11}/>{t.verdict[v]}{rs.identity?.confidence ? ` · ${t.conf[rs.identity.confidence]}` : ''}</span> })()}
                {rs.phoneCheck && <span title={(rs.phoneCheck.notes || []).join(' · ')} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 10px', borderRadius: 20, fontSize: 12, color: rs.phoneCheck.valid && rs.phoneCheck.type === 'mobile' && !(rs.phoneCheck.notes || []).length ? T.text2 : '#B98128', background: 'rgba(var(--ov),.05)', border: `1px solid ${T.divider}` }}><FaPhone size={10}/>{t.phoneTypes[rs.phoneCheck.type] || rs.phoneCheck.type}{rs.phoneCheck.carrier ? ` · ${rs.phoneCheck.carrier}` : rs.phoneCheck.area ? ` · ${rs.phoneCheck.area}` : ''}{(rs.phoneCheck.notes || []).some(n => /made up/.test(n)) ? ' · ⚠' : ''}</span>}
                {rs.nameCheck && rs.nameCheck.quality !== 'full' && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 10px', borderRadius: 20, fontSize: 12, color: '#B98128', background: 'rgba(var(--ov),.05)', border: `1px solid ${T.divider}` }}><FaUser size={10}/>{t.nameQ[rs.nameCheck.quality] || rs.nameCheck.quality}</span>}
                {rs.realEstate?.isProfessional && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 10px', borderRadius: 20, fontSize: 12, fontWeight: 700, color: '#B9463F', background: 'rgba(185,70,63,.1)', border: '1px solid rgba(185,70,63,.35)' }}><FaBuilding size={10}/>{t.rePro}{rs.realEstate.kind ? ` · ${rs.realEstate.kind}` : ''}</span>}
              </div>
              {(rs.identity?.who || b.identityCheck) && <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.65, color: T.text }}>{b.identityCheck || rs.identity.who}</p>}
              {b.identityCheck && rs.identity?.who && rs.identity.who !== b.identityCheck && <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: T.text2 }}>{rs.identity.who}</p>}
              {(rs.professional?.occupation || rs.professional?.company) && <div style={{ fontSize: 13, color: T.text }}><span style={{ fontSize: 12, fontWeight: 800, color: T.text3 }}>{t.professional}: </span>{[rs.professional.occupation, rs.professional.role, rs.professional.company, rs.professional.location].filter(Boolean).join(' · ')}{rs.professional.sourceUrl && <a href={rs.professional.sourceUrl} target="_blank" rel="noopener noreferrer" style={{ marginInlineStart: 6, color: T.brandText }}><FaExternalLinkAlt size={10}/></a>}</div>}
              {rs.phone?.publicOwner && <div style={{ fontSize: 13, color: T.text }}><span style={{ fontSize: 12, fontWeight: 800, color: T.text3 }}>{t.publicOwner}: </span>{rs.phone.publicOwner}</div>}
              {(rs.identity?.matchedBy?.length > 0 || rs.identity?.toConfirm?.length > 0) && (
                <div className="lc-grid2">
                  {rs.identity.matchedBy?.length > 0 && <div><div style={{ fontSize: 12, fontWeight: 800, color: T.text3, marginBottom: 4 }}>{t.matchedBy}</div><div style={{ fontSize: 13, color: T.text, lineHeight: 1.5 }}>{rs.identity.matchedBy.join(' · ')}</div></div>}
                  {rs.identity.toConfirm?.length > 0 && <div><div style={{ fontSize: 12, fontWeight: 800, color: T.text3, marginBottom: 4 }}>{t.toConfirm}</div><div style={{ fontSize: 13, color: T.text, lineHeight: 1.5 }}>{rs.identity.toConfirm.join(' · ')}</div></div>}
                </div>
              )}
              {rs.profiles?.length > 0 && (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12.5, fontWeight: 800, color: T.text2, marginBottom: 8 }}><FaSearch size={11} style={{ color: T.brandText }}/>{t.profiles}</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {rs.profiles.map((pr, i) => (
                      <a key={i} href={pr.url} target="_blank" rel="noopener noreferrer" style={{ display: 'flex', gap: 8, alignItems: 'baseline', fontSize: 13, color: T.text, textDecoration: 'none', padding: '6px 10px', borderRadius: 8, background: 'rgba(var(--ov),.04)', border: `1px solid ${T.divider}` }}>
                        <span style={{ fontSize: 11, fontWeight: 800, color: T.brandText, textTransform: 'uppercase', flexShrink: 0 }}>{pr.network}</span>
                        <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pr.title || pr.url}{pr.note ? <span style={{ color: T.text3 }}> — {pr.note}</span> : null}</span>
                        <span style={{ fontSize: 11, color: T.text3, flexShrink: 0 }}>{t.conf[pr.confidence]}</span>
                        <FaExternalLinkAlt size={10} style={{ color: T.text3, flexShrink: 0 }}/>
                      </a>
                    ))}
                  </div>
                </div>
              )}
              <ListBlock title={t.flags} icon={FaExclamationTriangle} items={rs.redFlags} color="#B9463F"/>
              <ListBlock title={t.hooks} icon={FaHandshake} items={b.rapportHooks?.length ? b.rapportHooks : rs.hooks} color="#2F8A5F"/>
              <ListBlock title={t.verify} icon={FaQuestionCircle} items={rs.verifyQuestions} color="#6C93BF"/>
              {rs.sources?.length > 0 && <div style={{ fontSize: 11.5, color: T.text3, display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}><span style={{ fontWeight: 800 }}>{t.sources}:</span>{rs.sources.slice(0, 6).map((sc, i) => <a key={i} href={sc.url} target="_blank" rel="noopener noreferrer" style={{ color: T.brandText, textDecoration: 'none' }}>{sc.title || new URL(sc.url).hostname}</a>)}</div>}
            </div>
          )}
        </Section>
      )}

      <Section title={t.why} icon={FaChartPie}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {factorGroups.map(([g, list]) => {
            const sum = list.reduce((n, f) => n + f.points, 0)
            return (
              <div key={g}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 800, color: T.text2, flex: 1 }}>{t.groups[g] || g}</span>
                  <span style={{ fontSize: 12, fontWeight: 800, color: sum >= 0 ? '#2F8A5F' : '#B9463F', fontVariantNumeric: 'tabular-nums' }}>{sum > 0 ? '+' : ''}{sum}</span>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {list.map(f => (
                    <span key={f.key} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 9px', borderRadius: 8, fontSize: 12, background: f.points > 0 ? 'rgba(47,138,95,.1)' : 'rgba(185,70,63,.1)', color: T.text, border: `1px solid ${f.points > 0 ? 'rgba(47,138,95,.25)' : 'rgba(185,70,63,.25)'}` }}>
                      {f.points > 0 ? <FaArrowUp size={8} style={{ color: '#2F8A5F' }}/> : <FaArrowDown size={8} style={{ color: '#B9463F' }}/>}{lang === 'en' ? f.en : f.he}<b style={{ fontVariantNumeric: 'tabular-nums', color: f.points > 0 ? '#2B7D56' : '#A63D37' }}>{f.points > 0 ? '+' : ''}{f.points}</b>
                    </span>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </Section>

      {(b.persona || b.motivation || askList.length || b.talkingPoints?.length || b.objections?.length || b.risks?.length || b.keyNeeds?.length) && (
        <Section title={t.brief} icon={FaLightbulb}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {(b.persona || b.motivation) && (
              <div className="lc-grid2">
                {b.persona && <div><div style={{ fontSize: 12, fontWeight: 800, color: T.text3, marginBottom: 4 }}>{t.persona}</div><div style={{ fontSize: 13, color: T.text, lineHeight: 1.55 }}>{b.persona}</div></div>}
                {b.motivation && <div><div style={{ fontSize: 12, fontWeight: 800, color: T.text3, marginBottom: 4 }}>{t.motivation}</div><div style={{ fontSize: 13, color: T.text, lineHeight: 1.55 }}>{b.motivation}</div></div>}
              </div>
            )}
            <ListBlock title={t.ask} icon={FaQuestionCircle} items={askList} color="#6C93BF"/>
            <ListBlock title={t.points} icon={FaComments} items={b.talkingPoints} color="var(--au-brand-text)"/>
            <ListBlock title={t.needs} icon={FaBullseye} items={b.keyNeeds} color="#2F8A5F"/>
            <ListBlock title={t.objections} icon={FaShieldAlt} items={b.objections} color="#B98128"/>
            <ListBlock title={t.risks} icon={FaExclamationTriangle} items={b.risks} color="#B9463F"/>
          </div>
        </Section>
      )}
    </div>
  )

  // ── Side column: at-a-glance ──────────────────────────────────────────────
  // rail = the wide card's side column, over the conversation: a fold line ("מקור הליד · Meta · זרובבל 15") keeps the chat big
  const sideSum = [sourceLabel(src, lang), lead.campaignName || lead.formName, fmtWhen(lead.ts, lang)].filter(Boolean).join(' · ')
  const sideEl = rail => (
    <aside className={`lc-side${rail ? ' is-open' : ''}`} style={{ borderInlineStart: `1px solid ${T.line}`, padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14, background: 'rgba(var(--ov),.015)' }}>
      {rail && <button type="button" className="lc-side-fold" onClick={foldInfo} aria-expanded={!infoFolded}>{t.sec.source}{infoFolded && <span className="sum">{sideSum}</span>}<span aria-hidden="true">{infoFolded ? '▾' : '✕'}</span></button>}
      {(!rail || !infoFolded) && <>
      {isV2 && (
        <button type="button" onClick={() => setTab('analysis')} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: 12, borderRadius: 12, border: `1px solid ${T.s1Line}`, background: T.card, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'start', color: T.text }}>
          <ScoreRing score={en.score100} grade={en.grade} size={58}/>
          <span style={{ minWidth: 0 }}>
            <span style={{ display: 'block', fontSize: 14, fontWeight: 800, color: GRADE_COLOR[en.grade] }}>{t.gradeName[en.grade]}</span>
            <span style={{ display: 'block', fontSize: 12, color: T.text2, lineHeight: 1.45 }}>{nextText.slice(0, 90)}</span>
          </span>
        </button>
      )}
      <div>
        {!rail && <div style={{ fontSize: 12, fontWeight: 800, color: T.text3, marginBottom: 8 }}>{t.sec.source}</div>}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <Chip color={sourceColor(src)}>{sourceLabel(src, lang)}</Chip>
        </div>
        {lead.campaignName && <div style={{ fontSize: 12.5, color: T.text2, marginTop: 8 }}>{t.campaign}: <b style={{ color: T.text }}>{lead.campaignName}</b></div>}
        {lead.formName && <div style={{ fontSize: 12.5, color: T.text2, marginTop: 4 }}>{t.form}: <b style={{ color: T.text }}>{lead.formName}</b></div>}
        {Array.isArray(lead.formAnswers) && lead.formAnswers.length > 0 && (
          <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: T.text3 }}>{t.answers}</div>
            {lead.formAnswers.map((x, i) => <div key={i} style={{ fontSize: 12.5, color: T.text, lineHeight: 1.5 }}><span style={{ color: T.text3 }}>{x.q}:</span> {x.a}</div>)}
          </div>
        )}
        {originLines(lead.origin, lang).length > 0 && (
          <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 3 }}>
            {originLines(lead.origin, lang).map((x, i) => <div key={i} dir="ltr" style={{ fontSize: 11.5, color: T.text3, wordBreak: 'break-all', textAlign: dir === 'rtl' ? 'right' : 'left' }}><span style={{ color: T.text2 }}>{x.q}:</span> {x.a}</div>)}
          </div>
        )}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5, color: T.text2 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><FaCalendarAlt size={10}/>{t.created}: {fmtWhen(lead.ts, lang)}</span>
        {lead.followUp && <span style={{ display: 'flex', alignItems: 'center', gap: 8, color: Date.parse(lead.followUp) < Date.now() ? '#B9463F' : T.text2 }}><FaClock size={10}/>{t.f.followUp}: {fmtWhen(Date.parse(lead.followUp), lang)}</span>}
        {(lead.area || lead.propLocation) && <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><FaMapMarkerAlt size={10}/>{lead.area || lead.propLocation}</span>}
        {lead.budget ? <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><FaBullseye size={10}/>{shekel(lead.budget)}</span> : null}
        {!!openTasks && <button type="button" onClick={() => setTab('tasks')} style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'none', border: 'none', padding: 0, color: T.brandText, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12.5, fontWeight: 700 }}><FaTasks size={10}/>{openTasks} {t.tabs.tasks}</button>}
        {tags.length > 0 && <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}><FaTag size={10}/>{tags.map(g => <Chip key={g}>{g}</Chip>)}</span>}
      </div>
      </>}
    </aside>
  )

  const conversation = lead.phone ? (
    <LeadConversation key={lead.id} lead={lead} tplLead={lead} lang={lang} isDark={isDark} autoConfig={cfg}
      onAutoConfigSaved={setSharedAutoConfig} onSend={(text, opts) => sendWa(lead.phone, text, opts)}
      hideHeader={showConv}
      onOpenChats={onOpenChat ? () => { onOpenChat(lead); onClose() } : undefined}
      onActivity={a => setChatLast(a.lastAt ? { at: a.lastAt, dir: a.lastDir } : null)}/>
  ) : null

  return createPortal(
    <div className="lc lcd" dir={dir} onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}
      style={{ position: 'fixed', inset: 0, zIndex: 2400, background: 'var(--au-overlay)', backdropFilter: 'blur(3px)', WebkitBackdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: cardFull ? 8 : 'min(3vh,24px) 12px' }}>
      <style>{CSS + SPLITTER_CSS}</style>
      <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="lc-title" className="lc-dialog"
        style={{ width: cardFull ? '100%' : showConv ? 'min(1800px,100%)' : 'min(1280px,100%)', height: cardFull ? '100%' : showConv ? 'min(1080px,100%)' : 'min(940px,100%)', background: T.s2, border: `1px solid ${T.s2Line}`, borderRadius: cardFull ? 14 : 20, boxShadow: T.shadow2, color: T.text, display: 'flex', flexDirection: 'column', overflow: 'hidden', outline: 'none', animation: 'lc-in .22s cubic-bezier(.2,.8,.2,1) both', transition: 'width .18s ease, height .18s ease, border-radius .18s ease' }}>
        <div style={{ height: 3, background: stage.color, flexShrink: 0, opacity: .9 }}/>
        {header}
        {tabBar}
        <div ref={bodyRef} className={`lc-body${chatView ? ' chatview' : showConv ? ' conv' : ''}`} style={convW && showConv ? { '--lc-conv': `${convW}px` } : undefined}>
          {/* the chat tab with the conversation inside it: the pane is filled exactly — a slim summary bar, then the conversation
              with its message box and buttons always on screen (it used to be a 72vh box under the summary: scroll to reach them) */}
          <div className={`lc-main${tab === 'chat' && !showConv && lead.phone ? ' chatfill' : ''}`} style={{ overflowY: 'auto', padding: 16, background: T.bg }}>
            {tab === 'details' ? details : tab === 'notes' ? <>{notesTab}{!showConv && lead.phone && <div className="lc-conv-tab">{conversation}</div>}</> : tab === 'chat' ? <><LeadChatTab lead={lead} lang={lang} stages={stages} save={save} onUpdateStatus={onUpdateStatus} onOpenChat={onOpenChat} onClose={onClose} hideConversation={!!lead.phone} compact={!!lead.phone}/>{!showConv && lead.phone && <div className="lc-conv-tab">{conversation}</div>}</> : tab === 'tasks' ? tasksTab : tab === 'docs' ? <LeadDocsTab lead={lead} lang={lang}/> : analysis}
          </div>
          {!showConv && sideEl(false)}
          {showConv && <section className="lc-rail" aria-label={t.tabs.chat}>
            {/* drag the conversation's edge: a wider or narrower chat (kept per browser; double-click resets) */}
            {!chatView && <Splitter axis="x" grows={dir === 'rtl' ? 1 : -1} min={CONV_W[0]} label={t.convResize} className="lc-grip"
              style={{ position: 'absolute', top: 0, bottom: 0, insetInlineStart: -7, width: 14, margin: 0, zIndex: 8 }}
              max={() => Math.min(CONV_W[1], (bodyRef.current?.getBoundingClientRect().width || 1400) - 520)}
              get={() => bodyRef.current?.querySelector('.lc-rail')?.getBoundingClientRect().width || 640}
              apply={v => bodyRef.current?.style.setProperty('--lc-conv', `${v}px`)}
              commit={v => { try { localStorage.setItem(CONV_W_KEY, String(v)) } catch {} }}
              reset={() => { bodyRef.current?.style.removeProperty('--lc-conv'); try { localStorage.removeItem(CONV_W_KEY) } catch {} }}/>}
            <div className="lc-rail-bar">
              <span className="lc-rail-t"><FaWhatsapp size={12} style={{ color: '#25D366' }}/>{t.tabs.chat}</span>
              <button type="button" className={`lc-src-btn${!infoFolded ? ' on' : ''}`} onClick={foldInfo} aria-expanded={!infoFolded} title={t.sec.source}><FaInfoCircle size={12}/><span>{t.sec.source} · {sideSum}</span></button>
              {!chatView && <span className="lc-seg" role="group" aria-label={t.chatWTip} title={t.chatWTip}>
                {[['narrow', 460], ['half', Math.round(((bodyRef.current?.getBoundingClientRect().width || 1400) - 16) / 2)], ['wide', 900]].map(([k, w]) => (
                  <button key={k} type="button" onClick={() => setConvWidth(w)}>{t.chatW[k]}</button>
                ))}
              </span>}
              <button type="button" className="lc-ib sm" onClick={() => setTab(chatView ? 'details' : 'chat')} title={chatView ? t.chatRestore : t.chatMax} aria-label={chatView ? t.chatRestore : t.chatMax}>{chatView ? <FaCompress size={11}/> : <FaExpand size={11}/>}</button>
            </div>
            <div className="lc-rail-stack">
              {!infoFolded && sideEl(true)}
              <div className="lc-rail-conv">{conversation}</div>
            </div>
          </section>}
        </div>
      </div>
    </div>,
    document.body,
  )
}
