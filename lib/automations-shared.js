// ── WhatsApp automations: shared, pure logic (only the pure src/lib/leadFields.js) ─────────────────────────
// Imported by the server engine (lib/automations.js) AND by the admin panel (src/AutomationsTab.jsx,
// src/GreenAPIChat.jsx), so templates, placeholders, quiet hours and reply detection behave the same
// in the browser preview and in the message that is actually sent.
//
// Every template has a Hebrew text and an English text: a lead who came from the English site
// (crm_data.origin.lang === 'en') gets the English version.

import { shortCampaign } from '../src/lib/leadFields.js'
import { hebrewFirstName, isLatinName, givenName } from './hebrew-names.js'
import { englishProject, englishFirstName, englishTown, hasHebrew } from './english-values.js'
import { leadNeeds } from './lead-needs.js'
import { propertyTemplates, projectOut, PROPERTY_VARS } from './property-library.js'

export const STAGES = ['new', 'contacted', 'discovery', 'meeting', 'negotiating', 'won', 'partner', 'lost', 'irrelevant', 'nurture']

// Placeholders the office can use in any template
export const VARIABLES = [
  { key: 'name',     he: 'שם פרטי',          en: 'First name' },
  { key: 'greeting', he: 'ברכה לפי השעה (בוקר טוב / ערב טוב)', en: 'Greeting by time of day' },
  { key: 'when',     he: 'מתי השאיר פרטים (היום / אתמול / ביום שלישי)', en: 'When they left their details (today / yesterday / on Tuesday)' },
  { key: 'where',    he: 'איפה השאיר פרטים (במודעה / באתר)', en: 'Where they left their details (on our ad / on our website)' },
  { key: 'fullName', he: 'שם מלא',           en: 'Full name' },
  { key: 'property', he: 'הנכס שהתעניין בו', en: 'Property of interest' },
  { key: 'location', he: 'מיקום הנכס',       en: 'Property location' },
  { key: 'agent',    he: 'שם הנציג',         en: 'Agent name' },
  { key: 'phone',    he: 'טלפון המשרד',      en: 'Office phone' },
  { key: 'site',     he: 'אתר',              en: 'Website' },
  { key: 'sellLink', he: 'קישור לטופס נכס',  en: 'Property form link' },
  { key: 'bookingLink', he: 'קישור לקביעת שיחה ביומן', en: 'Link to book a call' },
  // what the lead told us (lib/lead-needs.js) — empty when unknown; wrap a sentence in [[ … ]] to drop it then
  { key: 'needs',    he: 'מה הוא מחפש (חדרים, אזור, תקציב)', en: 'What they look for (rooms, area, budget)' },
  { key: 'budget',   he: 'תקציב',            en: 'Budget' },
  { key: 'rooms',    he: 'חדרים',            en: 'Rooms' },
  { key: 'area',     he: 'אזור מבוקש',       en: 'Preferred area' },
  { key: 'timeline', he: 'מתי מתכנן לעבור',  en: 'When they plan to move' },
  { key: 'purpose',  he: 'מטרה (מגורים / השקעה)', en: 'Purpose (home / investment)' },
  { key: 'message',  he: 'מה שכתב בפנייה',   en: 'What they wrote' },
]

// In the order of the pipeline: the first message, after the first call, interested, moving forward, no reply — then the
// rest. `short` = the label of the category buttons in the template windows.
export const CATEGORIES = [
  { id: 'welcome',    he: 'פתיחה',          short: 'פתיחה',        en: 'First message',  en_short: 'First message', color: '#22C55E', icon: '👋' },
  { id: 'contacted',  he: 'נוצר קשר – אחרי השיחה הראשונה', short: 'נוצר קשר', en: 'Contacted – after the first call', en_short: 'Contacted', color: '#F59E0B', icon: '📞' },
  { id: 'interested', he: 'מתעניין – אחרי שיחה וחומרים', short: 'מתעניין', en: 'Interested – after the call and materials', en_short: 'Interested', color: '#D9730D', icon: '💡' },
  { id: 'progress',   he: 'רוצה להתקדם',    short: 'רוצה להתקדם',  en: 'Moving forward', en_short: 'Moving forward', color: '#0073EA', icon: '🚀' },
  { id: 'followup',   he: 'לא ענה',         short: 'לא ענה',       en: 'No reply',       en_short: 'No reply', color: '#E2445C', icon: '⏰' },
  { id: 'after',      he: 'פולו אפ – אחרי שדיברנו', short: 'פולו אפ',   en: 'Follow-up – after we talked', en_short: 'Follow-up', color: '#B8693A', icon: '🔁' },
  { id: 'answers',    he: 'תשובות לשאלות',  short: 'תשובות',       en: 'Answers',        en_short: 'Answers', color: '#3D6E99', icon: '❓' },
  { id: 'personal',   he: 'אישי – לפי הפנייה', short: 'אישי',      en: 'Personal – from the inquiry', en_short: 'Personal', color: '#3E8E9C', icon: '✍️' },
  { id: 'deal',       he: 'עסקה וסגירה',    short: 'עסקה',         en: 'Deal & closing', en_short: 'Deal', color: '#A25DDC', icon: '🤝' },
  { id: 'closing',    he: 'לא מעוניין',     short: 'לא מעוניין',   en: 'Not interested', en_short: 'Not interested', color: '#8E8A80', icon: '🙏' },
  { id: 'general',    he: 'כללי',           short: 'כללי',         en: 'General',        en_short: 'General', color: '#8490D8', icon: '💬' },
]

// The lead's pipeline stage → the templates that fit it now. Nothing sent yet → the first message; a new lead who got our
// message and never answered → "לא ענה"; the stage "ללא מענה" (lost) → "לא ענה" too, to try once more for a call.
const STAGE_CATEGORY = { new: 'welcome', contacted: 'contacted', discovery: 'interested', meeting: 'progress', negotiating: 'progress', won: 'deal', partner: 'personal', lost: 'followup', irrelevant: 'closing', nurture: 'closing' }
export function stageCategory(lead = {}, { hasOut = true, hasIn = true } = {}) {
  if (!hasOut) return 'welcome'
  const stage = lead?.leadStatus || lead?.crm_data?.leadStatus || lead?.status || 'new'
  if (stage === 'new') return hasIn ? 'contacted' : 'followup'
  return STAGE_CATEGORY[stage] || 'followup'
}

// Built-in library. The office can edit any of them (edits are saved in the settings) or add new ones.
export const DEFAULT_TEMPLATES = [
  { id: 'welcome', cat: 'welcome', he_title: 'פתיחה – ליד חדש', en_title: 'Welcome – new lead',
    he: 'היי {name}, ראינו שהשארתם פרטים[[ על {property}]], אנחנו מאפיק הנחל.\nמתי נוח לכם לדבר?',
    en: 'Hi {name}, thanks for your details[[ about {property}]]. This is Afik Hanahal.\nWhen is a good time for you to talk?' },
  { id: 'welcome_prop', cat: 'welcome', he_title: 'פתיחה – התעניין בנכס', en_title: 'Welcome – asked about a property',
    he: 'היי {name}, ראינו את הפנייה[[ על {property}]].\nמתי נוח לכם לדבר?',
    en: 'Hi {name}, thanks for your inquiry[[ about {property}]].\nWhen is a good time for you to talk?' },
  { id: 'welcome_short', cat: 'welcome', he_title: 'פתיחה – קצר ולעניין', en_title: 'Welcome – short and to the point',
    he: 'היי {name}, קיבלנו את הפרטים[[ על {property}]], תודה.\nנתקשר אליכם בהקדם.',
    en: 'Hi {name}, we\'ve received your details[[ about {property}]], thank you.\nWe\'ll call you soon.' },
  { id: 'welcome_slots', cat: 'welcome', he_title: 'פתיחה – בחירת זמן לשיחה', en_title: 'Welcome – pick a time for a call',
    he: 'היי {name}, קיבלנו את הפנייה[[ על {property}]].\nתכתבו לנו שעה שנוחה לכם, ונתקשר.',
    en: 'Hi {name}, thanks for your inquiry[[ about {property}]].\nSend us an hour that suits you and we\'ll call.' },
  { id: 'welcome_book', cat: 'welcome', he_title: 'פתיחה – עם קישור לקביעת שיחה', en_title: 'Welcome – with a link to book a call',
    he: 'היי {name}, ראינו את הפנייה[[ על {property}]]. אפשר לקבוע כאן שיחה:\n{bookingLink}',
    en: 'Hi {name}, thanks for your inquiry[[ about {property}]]. You can book a call here:\n{bookingLink}' },
  { id: 'welcome_personal', cat: 'welcome', he_title: 'פתיחה – אישי מהנציג', en_title: 'Welcome – a personal note from the agent',
    he: '{greeting} {name}, עברנו על הפרטים שהשארתם[[ על {property}]].\nספרו לנו קצת מה אתם מחפשים.',
    en: '{greeting}[[ {name}]], we went over your details[[ about {property}]].\nTell us a bit about what you\'re looking for.' },
  { id: 'welcome_questions', cat: 'welcome', he_title: 'פתיחה – שאלות היכרות', en_title: 'Welcome – a few qualifying questions',
    he: 'היי {name}, תודה שפניתם[[ לגבי {property}]].\nזה למגורים או להשקעה, ובערך באיזה תקציב?',
    en: 'Hi {name}, thanks for getting in touch[[ about {property}]].\nIs this a home for you or an investment, and roughly what budget do you have in mind?' },
  { id: 'welcome_callnow', cat: 'welcome', he_title: 'פתיחה – זמינים עכשיו', en_title: 'Welcome – available now',
    he: 'היי {name}, ראינו עכשיו את הפרטים שהשארתם[[ על {property}]].\nאנחנו זמינים, להתקשר אליכם?',
    en: 'Hi {name}, we\'ve just seen the details you left[[ about {property}]].\nWe\'re free now, shall we call you?' },
  { id: 'welcome_brochure', cat: 'welcome', he_title: 'פתיחה – שליחת חוברת פרטים', en_title: 'Welcome – send the details pack',
    he: 'היי {name}, ראינו שהתעניינתם ב{property}. הכנו חוברת עם התוכניות והמחירים, לשלוח לכם?',
    en: 'Hi {name}, thanks for your interest in {property}. We have a brochure with the plans and prices, would you like us to send it?' },
  { id: 'welcome_late', cat: 'welcome', he_title: 'פתיחה באיחור – התנצלות על העיכוב', en_title: 'Late welcome – apologising for the delay',
    he: 'היי {name}, סליחה על העיכוב, כאן אפיק הנחל. זה עדיין רלוונטי[[ לגבי {property}]]?',
    en: 'Hi {name}, sorry for the delay, this is Afik Hanahal. Is it still relevant[[ regarding {property}]]?' },
  { id: 'welcome_late_check', cat: 'welcome', he_title: 'פתיחה באיחור – עדיין רלוונטי?', en_title: 'Late welcome – still relevant?',
    he: 'היי {name}, חוזרים אליכם לגבי הפרטים שהשארתם[[ על {property}]]. עדיין רלוונטי?',
    en: 'Hi {name}, following up on the details you left[[ about {property}]]. Is it still relevant for you?' },
  { id: 'welcome_investor', cat: 'welcome', he_title: 'פתיחה – משקיעים וקרקעות', en_title: 'Welcome – investors and land',
    he: 'היי {name}, ראינו שהתעניינתם ב{property}.\nרוצים שנעבור יחד על התכנון והטאבו?',
    en: 'Hi {name}, thanks for your interest in {property}.\nShall we go over the zoning and Tabu registration together?' },
  { id: 'after_hours', cat: 'welcome', he_title: 'מחוץ לשעות הפעילות', en_title: 'Outside office hours',
    he: 'היי {name}, קיבלנו, תודה! נחזור אליכם מחר בבוקר[[ לגבי {property}]].\nדחוף? {phone}',
    en: 'Hi {name}, thank you, we\'ve received your message! We\'ll get back to you tomorrow morning[[ about {property}]].\nIf it\'s urgent: {phone}' },
  { id: 'nr1', cat: 'followup', he_title: 'לא ענה – תזכורת ראשונה', en_title: 'No reply – first nudge',
    he: 'היי {name}, כתבנו לכם[[ על {property}]], לא בטוחים שראיתם.\nזה עדיין מעניין אתכם?',
    en: 'Hi {name}, we wrote to you[[ about {property}]], not sure you saw it.\nIs it still of interest?' },
  { id: 'nr2', cat: 'followup', he_title: 'לא ענה – אתם עדיין בעניין?', en_title: 'No reply – still interested?',
    he: 'היי {name}, אתם עדיין בעניין[[ של {property}]]?\nאם כן, תכתבו שעה ונתקשר.',
    en: 'Hi {name}, are you still interested[[ in {property}]]?\nIf so, send us a time and we\'ll call.' },
  { id: 'nr3', cat: 'followup', he_title: 'לא ענה – הודעה אחרונה', en_title: 'No reply – last message',
    he: 'היי {name}, לא רוצים להציק, אז נעצור כאן[[ עם {property}]].\nאם תרצו לחזור לזה, תכתבו לנו ונמשיך.',
    en: 'Hi {name}, we don\'t want to bother you, so we\'ll stop here[[ with {property}]].\nIf you want to come back to it, just write to us.' },
  { id: 'missed_call', cat: 'followup', he_title: 'ניסינו להתקשר', en_title: 'We tried to call',
    he: 'היי {name}, התקשרנו[[ לגבי {property}]] ולא תפסנו אתכם.\nתחזרו אלינו כשנוח, או שתכתבו כאן.',
    en: 'Hi {name}, we called[[ about {property}]] and missed you.\nCall us back when it suits you, or just write here.' },
  { id: 'nr_short', cat: 'followup', he_title: 'לא ענה – מה אומרים?', en_title: 'No reply – what do you say?',
    he: 'היי {name}, אז מה אומרים[[ על {property}]]?',
    en: 'Hi {name}, so what do you say[[ about {property}]]?' },
  { id: 'nr_channel', cat: 'followup', he_title: 'לא ענה – טלפון או וואטסאפ?', en_title: 'No reply – phone or WhatsApp?',
    he: 'היי {name}, עדיף לכם שנתקשר, או שנכתוב כאן?',
    en: 'Hi {name}, would you rather we call, or write here?' },
  { id: 'nr_relevant', cat: 'followup', he_title: 'לא ענה – כן או לא?', en_title: 'No reply – yes or no?',
    he: 'היי {name}, זה עדיין רלוונטי[[ לגבי {property}]], או שירד מהפרק?\nמספיק כן או לא.',
    en: 'Hi {name}, is this still relevant[[ for {property}]], or is it off the table?\nA yes or no is enough.' },
  { id: 'nr_scarcity', cat: 'followup', he_title: 'לא ענה – כבר מצאתם?', en_title: 'No reply – found something?',
    he: 'היי {name}, מצאתם כבר משהו, או שאתם עדיין מחפשים?',
    en: 'Hi {name}, have you found something already, or are you still looking?' },
  { id: 'nr_times', cat: 'followup', he_title: 'לא ענה – השעה שלכם', en_title: 'No reply – your choice of time',
    he: 'היי {name}, לא רוצים להתקשר בזמן לא טוב[[ לגבי {property}]].\nתכתבו שעה, ונתקשר אז.',
    en: 'Hi {name}, we don\'t want to call at a bad time[[ about {property}]].\nSend us an hour and we\'ll call then.' },
  { id: 'nr_meeting', cat: 'followup', he_title: 'לא ענה – פגישה במשרד', en_title: 'No reply – a meeting at our office',
    he: 'היי {name}, רוצים לבוא אלינו למשרד ולעבור על הכול ביחד?\nזה חצי שעה. איזה יום נוח?',
    en: 'Hi {name}, want to come by our office and go over everything together?\nIt takes half an hour. Which day works?' },
  { id: 'nr_book', cat: 'followup', he_title: 'לא ענה – לבחור זמן לבד', en_title: 'No reply – pick a time yourselves',
    he: 'היי {name}, כדי שלא נתקשר בזמן לא טוב, תבחרו כאן שעה שנוחה לכם:\n{bookingLink}',
    en: 'Hi {name}, so we don\'t call at a bad time, pick an hour that suits you here:\n{bookingLink}' },
  { id: 'positive', cat: 'progress', he_title: 'רוצה להתקדם – תיאום שיחה', en_title: 'Moving forward – book a call',
    he: 'מעולה {name}! רוצים לדבר בטלפון או לבוא לראות?\nתכתבו יום שנוח לכם.',
    en: 'Great {name}! Would you like to talk on the phone or come and see it?\nTell us which day works.' },
  { id: 'book_link', cat: 'progress', he_title: 'קישור לקביעת שיחה ביומן', en_title: 'Link to book a call',
    he: 'אפשר לבחור כאן שעה נוחה לשיחה קצרה, זה לוקח פחות מדקה:\n{bookingLink}',
    en: 'You can choose a time that suits you for a short call here, it takes less than a minute:\n{bookingLink}' },
  { id: 'meeting_confirm', cat: 'progress', he_title: 'אישור פגישה', en_title: 'Meeting confirmation',
    he: 'סגור {name}, נתראה. אם משהו משתנה אפשר לכתוב לנו כאן.',
    en: 'All set[[, {name}]], see you then. If anything changes, just send us a message here.' },
  { id: 'docs', cat: 'progress', he_title: 'מסמכים להמשך', en_title: 'Documents for the next step',
    he: 'היי {name}, כדי להתקדם נצטרך צילום ת"ז ונסח טאבו. אפשר לצלם ולשלוח לכאן.',
    en: 'Hi {name}, to move forward we\'ll need a copy of your ID and a Tabu extract. You can photograph them and send them here.' },
  { id: 'negotiation', cat: 'progress', he_title: 'במו"מ – עדכון', en_title: 'Negotiation – update',
    he: 'היי {name}, דיברנו היום עם הצד השני[[ לגבי {property}]] ויש התקדמות. נעדכן בהמשך.',
    en: 'Hi {name}, we spoke with the other side today[[ about {property}]] and there\'s progress. We\'ll keep you posted.' },
  { id: 'visit_slots', cat: 'progress', he_title: 'תיאום סיור – בחירת זמן', en_title: 'Book a visit – pick a time',
    he: 'מעולה {name}, בואו נקבע סיור[[ ב{property}]].\nאיזה יום ושעה נוחים לכם?',
    en: 'Great[[, {name}]]! Let\'s arrange a visit[[ to {property}]].\nWhich day and time suit you?' },
  { id: 'meeting_reminder', cat: 'progress', he_title: 'תזכורת לפגישה', en_title: 'Meeting reminder',
    he: 'היי {name}, תזכורת שנפגשים היום[[ בעניין {property}]]. נתראה!',
    en: 'Hi {name}, a quick reminder about our meeting today[[ regarding {property}]]. See you soon!' },
  { id: 'after_call', cat: 'contacted', he_title: 'אחרי שיחה – סיכום', en_title: 'After the call – summary',
    he: 'היי {name}, היה נעים לדבר.\nאלה הפרטים[[ על {property}]], כמו שאמרנו.',
    en: 'Hi {name}, good talking to you.\nHere are the details[[ on {property}]], as we said.' },
  { id: 'ct_materials', cat: 'contacted', he_title: 'נוצר קשר – מה שהבטחנו לשלוח', en_title: 'Contacted – what we promised to send',
    he: 'היי {name}, הנה מה שהבטחנו לשלוח[[ על {property}]].\nתציצו ותגידו מה אתם חושבים.',
    en: 'Hi {name}, here\'s what we promised to send[[ on {property}]].\nHave a look and tell us what you think.' },
  { id: 'ct_needs', cat: 'contacted', he_title: 'נוצר קשר – לדייק מה מחפשים', en_title: 'Contacted – narrowing down what you need',
    he: 'היי {name}, כמה חדרים אתם צריכים, ומה התקציב בערך?\nככה נשלח רק מה שמתאים.',
    en: 'Hi {name}, how many rooms do you need, and what\'s the rough budget?\nThat way we only send what fits.' },
  { id: 'ct_continue', cat: 'contacted', he_title: 'נוצר קשר – להמשיך את השיחה', en_title: 'Contacted – picking up the conversation',
    he: 'היי {name}, נשארנו באמצע השיחה.\nלהתקשר אליכם שוב?',
    en: 'Hi {name}, we got cut off mid conversation.\nShall we call you again?' },
  { id: 'ct_thanks', cat: 'contacted', he_title: 'נוצר קשר – תודה על השיחה', en_title: 'Contacted – thanks for the call',
    he: 'היי {name}, תודה על השיחה.\nנזכרתם בעוד שאלה? תכתבו לנו כאן.',
    en: 'Hi {name}, thanks for the call.\nThought of another question? Write to us here.' },
  { id: 'int_checkin', cat: 'interested', he_title: 'מתעניין – ראיתם מה ששלחנו?', en_title: 'Interested – did you see what we sent?',
    he: 'היי {name}, הספקתם לראות מה ששלחנו[[ על {property}]]?\nמה אהבתם, ומה פחות?',
    en: 'Hi {name}, did you get to see what we sent[[ on {property}]]?\nWhat did you like, and what not so much?' },
  { id: 'int_direction', cat: 'interested', he_title: 'מתעניין – יש כיוון או לא?', en_title: 'Interested – is there a direction?',
    he: 'היי {name}, איך אתם עומדים[[ עם {property}]], זה בכיוון או פחות?\nגם אם לא, פשוט תגידו.',
    en: 'Hi {name}, where are you[[ with {property}]], is it going in the right direction?\nIf not, just say so.' },
  { id: 'int_developer', cat: 'interested', he_title: 'מתעניין – שיחה עם היזם', en_title: 'Interested – a call with the developer',
    he: 'היי {name}, רוצים לדבר ישר עם היזם[[ של {property}]]?\nנסדר לכם שיחה קצרה השבוע.',
    en: 'Hi {name}, want to talk directly to the developer[[ of {property}]]?\nWe\'ll set up a short call this week.' },
  { id: 'int_office', cat: 'interested', he_title: 'מתעניין – פגישה במשרד', en_title: 'Interested – a meeting at our office',
    he: 'היי {name}, בואו אלינו למשרד ונעבור על התוכניות ביחד.\nאיזה יום ושעה נוחים לכם?',
    en: 'Hi {name}, come by our office and we\'ll go over the plans together.\nWhich day and time suit you?' },
  { id: 'int_choice', cat: 'interested', he_title: 'מתעניין – שיחה עם היזם או פגישה', en_title: 'Interested – developer call or office meeting',
    he: 'היי {name}, מה עדיף לכם עכשיו: טלפון עם היזם, או לשבת אצלנו במשרד?',
    en: 'Hi {name}, what\'s better for you now: a call with the developer, or sitting down at our office?' },
  { id: 'int_questions', cat: 'interested', he_title: 'מתעניין – נשארו שאלות?', en_title: 'Interested – any questions left?',
    he: 'היי {name}, נשארו שאלות[[ על {property}]]?\nמחיר, תשלומים, מתי נכנסים, הכול אפשר לשאול כאן.',
    en: 'Hi {name}, any questions left[[ about {property}]]?\nPrice, payments, when you can move in, ask us anything here.' },
  { id: 'int_quiet', cat: 'interested', he_title: 'מתעניין – כמה ימים אחרי', en_title: 'Interested – a few days later',
    he: 'היי {name}, שלחנו לכם חומרים לפני כמה ימים[[ על {property}]].\nיצא לכם להסתכל?',
    en: 'Hi {name}, we sent you some material a few days ago[[ on {property}]].\nDid you get to look at it?' },
  { id: 'int_partner', cat: 'interested', he_title: 'מתעניין – מי עוד מחליט איתכם', en_title: 'Interested – who else decides with you',
    he: 'היי {name}, עוד מישהו מחליט איתכם?\nשיצטרף לשיחה, ונענה לכולם ביחד.',
    en: 'Hi {name}, is anyone else deciding with you?\nHave them join the call, and we\'ll answer everyone together.' },
  { id: 'int_movement', cat: 'interested', he_title: 'מתעניין – לשבת על המספרים', en_title: 'Interested – going over the numbers',
    he: 'היי {name}, בואו נעבור יחד על המספרים[[ של {property}]]: מחיר, תשלומים ומה שמסביב.\nבטלפון, או אצלנו במשרד?',
    en: 'Hi {name}, let\'s go over the numbers together[[ for {property}]]: price, payments and the extra costs.\nBy phone, or at our office?' },
  { id: 'int_book', cat: 'interested', he_title: 'מתעניין – לבחור זמן לשיחת המשך', en_title: 'Interested – pick a time for a follow-up call',
    he: 'היי {name}, תבחרו כאן שעה לשיחת המשך, ונתקשר אליכם:\n{bookingLink}',
    en: 'Hi {name}, pick a time here for a follow-up call, and we\'ll call you:\n{bookingLink}' },
  { id: 'closing_polite', cat: 'closing', he_title: 'לא מעוניין – סגירה מכבדת', en_title: 'Not interested – a courteous close',
    he: '[[{name}, ]]תודה שעדכנתם, לא נטריד יותר.\nאם תחפשו משהו בשרון, תכתבו לנו.',
    en: '[[{name}, ]]thanks for letting us know, we won\'t bother you again.\nIf you look for something in the Sharon region, write to us.' },
  { id: 'reengage', cat: 'closing', he_title: 'חזרה ללקוח אחרי תקופה', en_title: 'Re-engage after a while',
    he: 'היי {name}, לפני תקופה השארתם פרטים באפיק הנחל.\nעדיין מחפשים[[ {needs}]], או שכבר הסתדרתם?',
    en: 'Hi {name}, a while ago you left your details with Afik Hanahal.\nAre you still looking[[ for {needs}]], or are you all set?' },
  { id: 'nurture_checkin', cat: 'closing', he_title: 'לחזור בהמשך – בדיקת מצב', en_title: 'Later – checking in',
    he: 'היי {name}, חוזרים אליכם[[ לגבי {property}]], כמו שאמרנו.\nזה עדיין על הפרק?',
    en: 'Hi {name}, getting back to you[[ about {property}]], as we said.\nIs it still on the table?' },
  { id: 'reengage_new', cat: 'closing', he_title: 'חזרה – נכסים חדשים', en_title: 'Re-engage – new listings',
    he: 'היי {name}, נכנסו נכסים שעוד לא פורסמו[[, בכיוון של {needs}]]. לשלוח לכם?',
    en: 'Hi {name}, a few new properties have just come in that haven\'t been advertised yet[[, in line with {needs}]]. Would you like us to send them?' },
  { id: 'won_thanks', cat: 'deal', he_title: 'אחרי סגירה – תודה', en_title: 'After closing – thank you',
    he: 'מזל טוב {name}!! היה תענוג ללוות אתכם.\nאם בא לכם לשתף איך היה, זה עוזר לנו מאוד.',
    en: 'Congratulations[[, {name}]]! It was a pleasure working with you.\nIf you\'d like to share your experience, it would mean a lot to us.' },
  { id: 'personal_needs', cat: 'personal', he_title: 'אישי – לפי מה שהוא מחפש', en_title: 'Personal – what they are looking for',
    he: 'היי {name}, קיבלנו את הפנייה על {property}.[[ כתבתם שאתם מחפשים {needs}.]]\nנבדוק מה מתאים ונחזור אליכם.',
    en: 'Hi {name}, we got your inquiry about {property}.[[ You said you\'re looking for {needs}.]]\nWe\'ll check what fits and get back to you.' },
  { id: 'personal_budget', cat: 'personal', he_title: 'אישי – לפי התקציב', en_title: 'Personal – by budget',
    he: 'היי {name}, לגבי {property}:[[ כתבתם תקציב של {budget}.]]\nיש לכם קצת גמישות בתקציב?',
    en: 'Hi {name}, about {property}:[[ you mentioned a budget of {budget}.]]\nIs there some room in the budget?' },
  { id: 'personal_message', cat: 'personal', he_title: 'אישי – מתייחס למה שכתב', en_title: 'Personal – answers what they wrote',
    he: 'היי {name}, קראנו מה שכתבתם[[: "{message}"]].\nספרו לנו עוד קצת, ונבדוק מה מתאים לכם.',
    en: 'Hi {name}, we read what you wrote[[: "{message}"]].\nTell us a bit more and we\'ll check what fits.' },
  { id: 'personal_investor', cat: 'personal', he_title: 'אישי – משקיע', en_title: 'Personal – investor',
    he: 'היי {name}, לגבי {property}[[, ל{purpose}]]:\nלשלוח לכם מחיר ומצב רישום, או שנדבר?',
    en: 'Hi {name}, about {property}[[, for {purpose}]]:\nShall we send the price and registration status, or talk?' },
  { id: 'personal_timeline', cat: 'personal', he_title: 'אישי – לפי לוח הזמנים', en_title: 'Personal – by timeline',
    he: 'היי {name}, לגבי {property}:[[ כתבתם שאתם רוצים לעבור {timeline}.]]\nזה דחוף, או שיש לכם זמן?',
    en: 'Hi {name}, about {property}:[[ you said you want to move {timeline}.]]\nIs it urgent, or do you have time?' },
  { id: 'personal_followup', cat: 'personal', he_title: 'אישי – מעקב לפי מה שביקש', en_title: 'Personal – follow-up on their request',
    he: 'היי {name}, חזרנו עכשיו לפנייה שלכם[[ על {property}]].\nמה הכי חשוב לכם לדעת?',
    en: 'Hi {name}, we just went back to your inquiry[[ about {property}]].\nWhat matters most for you to know?' },
  { id: 'seller_invite', cat: 'general', he_title: 'בעל נכס – טופס קליטה', en_title: 'Owner – intake form',
    he: 'היי {name}, כדי לשווק את הנכס כמו שצריך, אפשר למלא כאן פרטים ותמונות (כ-5 דקות):\n{sellLink}',
    en: 'Hi {name}, so we can market your property properly, you can add the details and photos here (about 5 minutes):\n{sellLink}' },
  { id: 'holiday', cat: 'general', he_title: 'ברכת חג', en_title: 'Holiday greeting',
    he: 'חג שמח {name}! שנה טובה ושקטה, עם הרבה בריאות.[[\n{agent}]]',
    en: 'Happy holidays[[, {name}]]! Wishing you a calm and healthy year ahead.[[\n{agent}]]' },
  // ── chat-ready replies (the WhatsApp page's template picker) ──
  { id: 'send_details', cat: 'contacted', he_title: 'שליחת פרטי הנכס', en_title: 'Sending the property details',
    he: 'היי {name}, אלה הפרטים[[ על {property}]]: תמונות, מפרט ומחיר.',
    en: 'Hi {name}, here are the details[[ on {property}]]: photos, specs and price.' },
  { id: 'visit_offer', cat: 'progress', he_title: 'הצעה לביקור בנכס', en_title: 'Offering a viewing',
    he: 'היי {name}, רוצים לבוא לראות את {property}?\nתכתבו יום ושעה ונסתדר.',
    en: 'Hi {name}, would you like to come and see {property}?\nSend us a day and time and we\'ll make it work.' },
  { id: 'visit_directions', cat: 'progress', he_title: 'הגעה לביקור – פרטים', en_title: 'Viewing – how to get there',
    he: 'היי {name}, לקראת הביקור[[ ב{property}]]: מצרפים כתובת ומקום מפגש.\nמתעכבים? {phone}',
    en: 'Hi {name}, ahead of the visit[[ to {property}]], here\'s the address and our meeting point.\nRunning late? {phone}' },
  { id: 'after_visit', cat: 'progress', he_title: 'אחרי ביקור – מה התרשמת?', en_title: 'After the viewing – your impression',
    he: 'היי {name}, תודה שבאתם לראות את {property}.\nמה אתם אומרים?',
    en: 'Hi {name}, thanks for coming to see {property}.\nWhat do you think?' },
  { id: 'financing', cat: 'progress', he_title: 'מימון ומשכנתא', en_title: 'Financing and mortgage',
    he: 'היי {name}, כבר בדקתם משכנתא?\nאם לא, כדאי לבדוק לפני שמתקדמים. לחבר אתכם ליועץ?',
    en: 'Hi {name}, have you checked the mortgage yet?\nIf not, it\'s worth doing before moving ahead. Shall we connect you with an adviser?' },
  { id: 'similar_props', cat: 'progress', he_title: 'נכסים דומים שעשויים להתאים', en_title: 'Similar properties that may fit',
    he: 'היי {name}, יש לנו עוד נכסים[[ בכיוון של {needs}]].\nלשלוח לכם?',
    en: 'Hi {name}, we have a few more properties[[ along the lines of {needs}]].\nShall we send them?' },
  { id: 'price_update', cat: 'progress', he_title: 'עדכון מחיר / תנאים', en_title: 'Price or terms update',
    he: 'היי {name}, המחיר והתנאים[[ ב{property}]] השתנו. עדיין מעניין אתכם?',
    en: 'Hi {name}, the price and terms[[ for {property}]] have been updated. Is it still of interest?' },
  { id: 'call_back_later', cat: 'general', he_title: 'לא זמין כרגע – נחזור אליך', en_title: 'Busy right now – will call back',
    he: 'היי {name}, ראינו, תודה! אנחנו בפגישה כרגע, נחזור אליכם עוד היום.',
    en: 'Hi {name}, thanks for your message! We\'re in a meeting right now and will get back to you later today.' },
  { id: 'office_hours', cat: 'general', he_title: 'שעות פעילות ודרכי קשר', en_title: 'Office hours and contact',
    he: 'היי {name}, אנחנו במשרד א׳-ה׳ 9-19, ובשישי עד 14. בוואטסאפ תמיד, ובטלפון: {phone}',
    en: 'Hi {name}, our office is open Sunday to Thursday, 9:00 to 19:00, and Friday until 14:00. You can WhatsApp us anytime or call {phone}.' },
  { id: 'new_listing', cat: 'general', he_title: 'נכס חדש שעשוי להתאים', en_title: 'A new listing that may fit',
    he: 'היי {name}, נכנס היום נכס שישר חשבנו עליכם[[ ({needs})]]. עוד לא פורסם, לשלוח פרטים?',
    en: 'Hi {name}, a property came in today and we immediately thought of you[[ ({needs})]]. It hasn\'t been advertised yet, would you like the details?' },
  { id: 'seller_valuation', cat: 'general', he_title: 'בעל נכס – הערכת שווי', en_title: 'Owner – property valuation',
    he: 'היי {name}, נשמח לתת לכם הערכת שווי אמיתית לפי עסקאות באזור, בלי עלות:\n{sellLink}',
    en: 'Hi {name}, we\'d be happy to give you a realistic valuation based on recent sales in the area, free of charge:\n{sellLink}' },
  { id: 'nr_weekend', cat: 'followup', he_title: 'לא ענה – אחרי סוף השבוע', en_title: 'No reply – after the weekend',
    he: 'שבוע טוב[[ {name}]]! חוזרים אליכם[[ לגבי {property}]].\nיצא לכם לחשוב על זה?',
    en: 'Hi {name}, hope you had a good weekend. Getting back to you[[ about {property}]].\nDid you get to think about it?' },
  { id: 'deal_next_steps', cat: 'deal', he_title: 'לקראת חתימה – הצעדים הבאים', en_title: 'Before signing – next steps',
    he: 'היי {name}, מכאן: נסח טאבו ומסמכים, עורכי דין, ואז חתימה. אנחנו איתכם בכל שלב.',
    en: 'Hi {name}, next: the Tabu extract and documents, the lawyers, then signing. We\'re with you all the way.' },
  { id: 'deal_docs', cat: 'deal', he_title: 'מסמכים לחוזה', en_title: 'Documents for the contract',
    he: 'היי {name}, לחוזה נצטרך צילום ת"ז ופרטי עורך הדין שלכם. אפשר לשלוח לכאן.',
    en: 'Hi {name}, for the contract we\'ll need a copy of your ID and your lawyer\'s details. You can send them here.' },
  { id: 'deal_keys', cat: 'deal', he_title: 'מסירת מפתח', en_title: 'Handing over the keys',
    he: 'מזל טוב {name}!! המפתח[[ ל{property}]] אצלכם. תודה על האמון, ואנחנו כאן גם אחרי.',
    en: 'Congratulations[[, {name}]]! The keys[[ to {property}]] are yours. Thank you for your trust, and we\'re always here if you need us.' },
  { id: 'review_request', cat: 'deal', he_title: 'בקשת חוות דעת', en_title: 'Asking for a review',
    he: 'היי {name}, היה כיף ללוות אתכם! כמה מילים על אפיק הנחל בגוגל יעזרו לנו מאוד. תודה!',
    en: 'Hi {name}, it was a pleasure working with you! A short Google review of Afik Hanahal would help us a great deal. Thank you!' },
  { id: 'referral', cat: 'deal', he_title: 'בקשת המלצה / הפניה', en_title: 'Asking for a referral',
    he: 'היי {name}, מכירים מישהו שמחפש לקנות, למכור או להשכיר בשרון? נשמח לעזור.',
    en: 'Hi {name}, do you know anyone looking to buy, sell or rent in the Sharon region? We\'d be happy to help them.' },
  { id: 'thanks_short', cat: 'general', he_title: 'תודה – קצר', en_title: 'Thank you – short',
    he: 'תודה {name}, קיבלנו! נחזור אליכם עם עדכון.',
    en: 'Thank you[[, {name}]], received! We\'ll get back to you with an update.' },
  // 2026-12-29: more follow-ups, the way someone who already spoke with the lead writes. "after" = after a call or a visit
  { id: 'nr_busy', cat: 'followup', he_title: 'לא ענה – תפסנו אתכם בזמן לא טוב', en_title: 'No reply – bad timing',
    he: 'היי {name}, אולי כתבנו בזמן לא טוב.\nמתי כדאי לחזור אליכם[[ לגבי {property}]]?',
    en: 'Hi {name}, maybe we wrote at a bad time.\nWhen should we get back to you[[ about {property}]]?' },
  { id: 'nr_missed2', cat: 'followup', he_title: 'לא ענה – ניסינו שוב בטלפון', en_title: 'No reply – we called again',
    he: 'היי {name}, ניסינו שוב בטלפון.\nתתקשרו כשנוח, {phone}, או תכתבו שעה ונתקשר אנחנו.',
    en: 'Hi {name}, we tried calling again.\nCall when you can, {phone}, or send us a time and we\'ll call.' },
  { id: 'nr_ask', cat: 'followup', he_title: 'לא ענה – מה חשוב לכם לדעת?', en_title: 'No reply – what do you want to know?',
    he: 'היי {name}, מה הכי חשוב לכם לדעת[[ על {property}]]?\nתכתבו כאן ונענה, גם בלי טלפון.',
    en: 'Hi {name}, what matters most for you to know[[ about {property}]]?\nWrite it here and we\'ll answer, no call needed.' },
  { id: 'nr_got_it', cat: 'followup', he_title: 'לא ענה – הגיע מה ששלחנו?', en_title: 'No reply – did it arrive?',
    he: 'היי {name}, מה ששלחנו[[ על {property}]] הגיע אליכם?\nאם משהו לא נפתח, נשלח שוב.',
    en: 'Hi {name}, did what we sent[[ on {property}]] reach you?\nIf something didn\'t open, we\'ll send it again.' },
  { id: 'nr_visit', cat: 'followup', he_title: 'לא ענה – לבוא לראות', en_title: 'No reply – come and see',
    he: 'היי {name}, רוצים פשוט לבוא לראות[[ את {property}]]?\nתכתבו יום ונסתדר.',
    en: 'Hi {name}, want to just come and see it[[: {property}]]?\nSend us a day and we\'ll make it work.' },
  { id: 'nr_later', cat: 'followup', he_title: 'לא ענה – לא עכשיו?', en_title: 'No reply – not now?',
    he: 'היי {name}, אם עכשיו לא מתאים, תכתבו מתי לחזור אליכם.\nעד אז לא נפריע.',
    en: 'Hi {name}, if now isn\'t a good time, tell us when to get back to you.\nWe won\'t bother you until then.' },
  { id: 'fu_think', cat: 'after', he_title: 'פולו אפ – חשבתם על זה?', en_title: 'Follow-up – any thoughts?',
    he: 'היי {name}, חשבתם על מה שדיברנו[[ לגבי {property}]]?\nמה אתם אומרים?',
    en: 'Hi {name}, have you thought about what we discussed[[ about {property}]]?\nWhat do you say?' },
  { id: 'fu_promised', cat: 'after', he_title: 'פולו אפ – אמרנו שנחזור אליכם', en_title: 'Follow-up – we said we\'d get back',
    he: 'היי {name}, אמרנו שנחזור אליכם[[ לגבי {property}]], אז חזרנו.\nיש לכם דקה לדבר?',
    en: 'Hi {name}, we said we\'d get back to you[[ about {property}]], so here we are.\nDo you have a minute to talk?' },
  { id: 'fu_answer', cat: 'after', he_title: 'פולו אפ – יש תשובה למה ששאלתם', en_title: 'Follow-up – we have your answer',
    he: 'היי {name}, בדקנו מה ששאלתם בטלפון ויש תשובה.\nלהתקשר, או שנכתוב לכם כאן?',
    en: 'Hi {name}, we checked what you asked on the phone and have an answer.\nShall we call, or write it here?' },
  { id: 'fu_sent', cat: 'after', he_title: 'פולו אפ – ראיתם מה ששלחנו?', en_title: 'Follow-up – did you see what we sent?',
    he: 'היי {name}, ראיתם מה ששלחנו אחרי השיחה?\nיש משהו שלא היה ברור?',
    en: 'Hi {name}, did you see what we sent after the call?\nWas anything unclear?' },
  { id: 'fu_home', cat: 'after', he_title: 'פולו אפ – דיברתם על זה בבית?', en_title: 'Follow-up – did you talk it over at home?',
    he: 'היי {name}, יצא לכם לדבר על זה בבית?\nאם עלו שאלות, תכתבו ונענה.',
    en: 'Hi {name}, did you get to talk it over at home?\nIf questions came up, write to us and we\'ll answer.' },
  { id: 'fu_visit', cat: 'after', he_title: 'פולו אפ – לקבוע ביקור', en_title: 'Follow-up – setting a visit',
    he: 'היי {name}, דיברנו שתבואו לראות[[ את {property}]].\nאיזה יום השבוע מסתדר לכם?',
    en: 'Hi {name}, we talked about you coming to see it[[: {property}]].\nWhich day this week works for you?' },
  { id: 'fu_aftervisit', cat: 'after', he_title: 'פולו אפ – אחרי הביקור', en_title: 'Follow-up – after the visit',
    he: 'היי {name}, אחרי שראיתם[[ את {property}]], מה אתם חושבים?\nגם אם משהו הפריע לכם, תגידו.',
    en: 'Hi {name}, now that you\'ve seen it[[: {property}]], what do you think?\nIf something bothered you, tell us too.' },
  { id: 'fu_second', cat: 'after', he_title: 'פולו אפ – לבוא פעם נוספת', en_title: 'Follow-up – a second visit',
    he: 'היי {name}, רוצים לבוא[[ ל{property}]] עוד פעם, אולי עם מישהו נוסף?\nתכתבו מתי נוח.',
    en: 'Hi {name}, want to come again[[ to {property}]], maybe with someone else?\nTell us when works.' },
  { id: 'fu_price', cat: 'after', he_title: 'פולו אפ – המחיר', en_title: 'Follow-up – the price',
    he: 'היי {name}, לגבי המחיר[[ של {property}]]: מה הסכום שמתאים לכם?\nנבדוק אם יש על מה לדבר.',
    en: 'Hi {name}, about the price[[ of {property}]]: what amount works for you?\nWe\'ll check if there\'s something to talk about.' },
  { id: 'fu_mortgage', cat: 'after', he_title: 'פולו אפ – המשכנתא', en_title: 'Follow-up – the mortgage',
    he: 'היי {name}, הספקתם לבדוק את המשכנתא?\nאם נתקעתם במשהו, תגידו.',
    en: 'Hi {name}, did you get to check the mortgage?\nIf you got stuck on something, tell us.' },
  { id: 'fu_stuck', cat: 'after', he_title: 'פולו אפ – מה עוצר אתכם?', en_title: 'Follow-up – what\'s holding you back?',
    he: 'היי {name}, יש משהו שעוצר אתכם[[ עם {property}]]?\nתגידו מה, אולי אפשר לפתור.',
    en: 'Hi {name}, is something holding you back[[ with {property}]]?\nTell us what, maybe it can be solved.' },
  { id: 'fu_yesno', cat: 'after', he_title: 'פולו אפ – ממשיכים או עוצרים?', en_title: 'Follow-up – go on or stop?',
    he: 'היי {name}, ממשיכים[[ עם {property}]] או עוצרים כאן?\nרק שנדע.',
    en: 'Hi {name}, do we go on[[ with {property}]] or stop here?\nJust so we know.' },
  { id: 'fu_other', cat: 'after', he_title: 'פולו אפ – אם זה לא מתאים', en_title: 'Follow-up – if it\'s not the one',
    he: 'היי {name}, אם זה לא בדיוק מה שחיפשתם, מה היה חסר?\nנחפש לפי זה.',
    en: 'Hi {name}, if it\'s not quite what you wanted, what was missing?\nWe\'ll search by that.' },
  { id: 'fu_week', cat: 'after', he_title: 'פולו אפ – לא דיברנו כמה ימים', en_title: 'Follow-up – it\'s been a few days',
    he: 'היי {name}, לא דיברנו כמה ימים.\nמשהו התקדם אצלכם[[ לגבי {property}]]?',
    en: 'Hi {name}, we haven\'t talked for a few days.\nAnything new on your side[[ about {property}]]?' },
  { id: 'fu_month', cat: 'after', he_title: 'פולו אפ – אחרי כמה שבועות', en_title: 'Follow-up – a few weeks later',
    he: 'היי {name}, דיברנו לפני כמה שבועות[[ על {property}]].\nעדיין מחפשים, או שכבר מצאתם?',
    en: 'Hi {name}, we talked a few weeks ago[[ about {property}]].\nStill looking, or did you find something?' },
]

export const DEFAULT_CONFIG = {
  version: 1,
  enabled: true,
  // Automations only act on leads / replies / stage changes that happen after this moment,
  // so switching the system on never messages the whole historical list.
  installedAt: '2026-09-23T00:00:00.000Z',
  vars: { agent: 'צוות אפיק הנחל', en_agent: 'The Afik Hanahal team', phone: '055-981-1814', site: 'https://www.afikhanahal.co.il', sellLink: 'https://www.afikhanahal.co.il/newproperty', bookingLink: 'https://www.afikhanahal.co.il/book' },
  // Scheduled messages (follow-ups, re-engagement) only go out inside these hours, Israel time.
  // Day 0 = Sunday. Saturday is closed.
  quiet: { enabled: true, days: { 0: [9, 20], 1: [9, 20], 2: [9, 20], 3: [9, 20], 4: [9, 20], 5: [9, 13], 6: null } },
  templates: {},           // { [id]: { he, en, he_title, en_title, cat } } overrides + custom templates
  deletedTemplates: [],
  rules: {
    // mode: 'off' | 'suggest' (waits in the approval queue) | 'auto' (sent by the system)
    welcome: { mode: 'auto', templateId: 'welcome', propTemplateId: 'welcome_prop' },
    noReply: { mode: 'suggest', stages: ['new', 'contacted'], steps: [
      { hours: 24, templateId: 'nr1' },
      { hours: 48, templateId: 'nr2' },
      { hours: 96, templateId: 'nr3' },
    ] },
    replies: {
      mode: 'auto',               // detect replies, notify the team, stop follow-ups
      notifyTeam: true,
      negative: ['לא תודה', 'לא מעוניין', 'לא מעוניינת', 'לא רלוונטי', 'כבר לא רלוונטי', 'תסירו', 'הסר', 'הסירו', 'להסיר', 'אל תשלחו', 'תפסיקו', 'כבר קניתי', 'כבר מצאתי', 'סגרתי כבר', 'no thanks', 'not interested', 'stop', 'unsubscribe', 'remove me'],
      positive: ['מעוניין', 'מעוניינת', 'אשמח', 'כן', 'בטח', 'בשמחה', 'רוצה לראות', 'מתי אפשר', 'אפשר לתאם', 'לתאם', 'תתקשרו', 'תתקשר', 'תחזרו אליי', 'להתקדם', 'לקבוע', 'פגישה', 'סיור', 'yes', 'interested', 'call me', 'schedule', 'lets talk', "let's talk"],
      // the price is too high for them (owner, 2027-01-01: "7.5 מיליון יקר לנו"): the lead goes to "לא רלוונטי" with their
      // words as a note on the lead, and nothing is sent to them. Whole words only (" יקר " is not "בעיקר").
      price: ['יקר', 'יקר לנו', 'יקר לי', 'יקר מדי', 'קצת יקר', 'מאוד יקר', 'יקר מאוד', 'יקר בשבילנו', 'יקר בשבילי', 'מעל התקציב', 'מעבר לתקציב', 'מחוץ לתקציב', 'לא בתקציב', 'לא בתקציב שלנו', 'לא בתקציב שלי', 'לא מתאים לתקציב', 'לא מתאים לנו מבחינת מחיר', 'לא בטווח המחיר', 'המחיר גבוה', 'מחיר גבוה', 'גבוה מדי', 'המחיר לא מתאים', 'לא בסכומים האלה', 'too expensive', 'over our budget', 'out of our budget', 'above our budget'],
      priceMoveTo: 'irrelevant',
      negativeMode: 'suggest', negativeTemplateId: 'closing_polite', negativeMoveTo: '',
      positiveMode: 'suggest', positiveTemplateId: 'positive', positiveMoveTo: '',
    },
    stage: {
      contacted:   { mode: 'off',     templateId: 'missed_call' },
      discovery:   { mode: 'off',     templateId: 'int_checkin' },
      meeting:     { mode: 'off',     templateId: 'meeting_confirm' },
      negotiating: { mode: 'off',     templateId: 'negotiation' },
      won:         { mode: 'suggest', templateId: 'won_thanks' },
      lost:        { mode: 'off',     templateId: 'closing_polite' },
      irrelevant:  { mode: 'off',     templateId: 'closing_polite' },
      partner:     { mode: 'off',     templateId: 'personal_needs' },
      nurture:     { mode: 'off',     templateId: 'reengage' },
    },
    reengage: { mode: 'suggest', days: 45, templateId: 'reengage' },
    // a lead's reply names a time ("מחר ב4", "בשעות הצהריים") → a follow-up task at that time with a WhatsApp + on-screen
    // reminder (lib/callback-time.js, lib/automations.js onIncomingMessage); notify = more numbers that get the notice and the
    // reminder besides the office line; ai = Claude reads a reply the rules don't understand
    callback: { mode: 'auto', notifyNow: true, notify: [], ai: true },
  },
}

const isObj = v => v && typeof v === 'object' && !Array.isArray(v)
function deepMerge(base, over) {
  if (!isObj(over)) return base
  const out = { ...base }
  for (const [k, v] of Object.entries(over)) out[k] = isObj(v) && isObj(base[k]) ? deepMerge(base[k], v) : v
  return out
}
export function mergeConfig(saved) {
  return deepMerge(DEFAULT_CONFIG, isObj(saved) ? saved : {})
}

// Full template list: built-ins with the office's edits applied, custom ones, and the ready answers of every property on the site
// (lib/property-library.js: cfg.propertyLib, attached on read, never saved). A project the office took out of the chats, or whose property
// left the site, isn't listed; `{ out: true }` lists those too (the templates tab).
// A wording of ours that was replaced (2026-12-29), by a short hash. The office's change of a built-in template keeps its whole text, so a change of
// the picture alone would hold on to our old wording: a text that is still exactly ours gives way to the new one, a text the office wrote never does.
const REPLACED = {visit_slots:['c3p0ct','c1mv6j'], fu_answer:['e4ro7c','1a4eq0o','ij42sh','clttw1'], fu_promised:['1epfyrk','k24rnl','3ds2az','17jk42a'], welcome_investor:['echbz7','2p6nm','1jdu1xv','vrvotb'], welcome_callnow:['1pu9zdr','13p6sdf','10t2rsx','y2wg9b','tjp07m','1yjy4sm'], welcome_personal:['1dpm7dz','10bs5vb','nwrb0a','1abrac'], welcome_slots:['1d8er7z','1cjwlfw','iv8hqj','5slxiz'], welcome_short:['m57dt3','19jltfj','11tgwjn','487wjw','7oye20','4800qs'], welcome_prop:['1euxf8p','xiyt0h'], welcome:['1t8m6uh','wmmjh2'], nr1:['1in5bj8','1eom3ys','tr2qcg','cc416c','m4kyrw','11763c2','3pv00m','1tze4ka'], nr2:['1rlmklk','dc1ytd','1ej5ur9','1ghce69'], nr3:['mdazxt','g523n4','avvzn6','x5x50k'], missed_call:['ctatw1','1cli48a','1pc4aot','12hq7mw','o9v3n0','1ftx6ia'], nr_short:['17w1v4f','parycm','vc3ky1','1jetqyw'], nr_channel:['1oisl4s','81tk09'], 
  nr_relevant:['65xh84','1a6rgh1','1xskjks','u12bxu'], nr_scarcity:['1ncvv2m','1bc3fe3','fn4j97','1yy3oo'], nr_times:['h4b89','1aq36f2','h80v9h','1py1ijp','14tjbdd','owldv7','lpcr96','1l9dzdy'], nr_meeting:['1f179x6','12nch7k'], nr_book:['87bpdd','963qg4'], nr_weekend:['1bhsneq','1trfjyc','cu9a06','qizsdd','1qciw62','ov7jqa'], 
  after_call:['1e60f95','1i42uqu'], ct_materials:['abyqmk','1pj97kg','1t1p2si','fizmy5','1o8h6a8','1r2bme9','1ffygwe','10h0f88'], ct_needs:['1ys58i','1rky3ay'], ct_continue:['1q50yat','1097a6o','1f9yhdl','1g040bt','ipo0sv','1q798gc'], ct_thanks:['zm7vgr','2kdlot'], send_details:['1fvs5rb','wqrm2','2gnd95','c2z2zo'], 
  int_checkin:['1cz8ctp','1sla7ka','1cs0fyu','achq0h'], int_direction:['5640ww','kk0wcm'], int_developer:['1kcga29','whohao'], int_office:['1cb69zo','oybjip','kbjdwv','6iips'], int_choice:['nxtpbc','fg4vd7'], int_questions:['1eraq7s','1r1zfg4','22x6tz','3kbr9g'], 
  int_quiet:['1nt3rl','bf2mi6'], int_partner:['h2u7u5','rpeb5c'], int_movement:['qk8d9o','tuw6nq','1qkaezk','1059l9p','1danbew','pekm0s','18m95te','5jfgbf'], int_book:['chpqme','4kl94f'], positive:['1hn82jp','m906pm'], visit_offer:['momht4','1bhksnk'], 
  after_visit:['r7nf89','12lf49l'], financing:['1s6hlwi','1414zcl'], similar_props:['1hoyex4','o9unp9'], personal_needs:['79odul','19kdyl3','pjn6yn','1wl3clc','snlrb8','hioaxg','1wrsokl','14evx3s'], personal_budget:['1610ucq','dwi9i','1f607zu','yqpevd','x8m4og','1oyhim'], personal_message:['o6wbpp','9e7mdb','1wtrq9d','1187oa5','1ajifh5','15xp06w'], 
  personal_investor:['hlj383','naavr1'], personal_timeline:['p3rh68','v1qkg8','199gugu','13vdbj6','12fqi','1oovs9c'], personal_followup:['128thzf','14dsc8'], closing_polite:['3d15in','jkac3v'], reengage:['sjh0u8','3qd6ph'], nurture_checkin:['1roo2ge','137a7o4','1ahmjg2','1gptdpz','1if96qa','1hg7y0u']}
export const oldHash = s => { let h = 5381; for (const c of String(s)) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return h.toString(36) }
export function officeEdit(id, over) {
  const was = REPLACED[id]
  if (!over || !was) return over || {}
  if (over.he && !was.includes(oldHash(over.he))) return over   // the office wrote it: its title and its English stay with it
  return Object.fromEntries(Object.entries(over).filter(([k, v]) => !(['he', 'en', 'he_title', 'en_title'].includes(k) && was.includes(oldHash(v)))))
}
export function templateList(cfg, { out = false } = {}) {
  const over = cfg?.templates || {}
  const gone = new Set(cfg?.deletedTemplates || [])
  const base = DEFAULT_TEMPLATES.filter(t => !gone.has(t.id)).map(t => ({ ...t, ...officeEdit(t.id, over[t.id]), builtIn: true }))
  const custom = Object.entries(over).filter(([id]) => !id.startsWith('pt_') && !DEFAULT_TEMPLATES.some(t => t.id === id) && !gone.has(id)).map(([id, t]) => ({ id, cat: 'general', ...t, builtIn: false }))
    // the office's own template made from a property's answer: the same facts, and it leaves with the property
    .map(t => (t.pid ? { ...t, vars: (cfg?.propertyLib?.items || []).find(i => i.pid === String(t.pid))?.vars } : t)).filter(t => !t.pid || t.vars)
  const props = cfg?.propertyLib ? propertyTemplates(cfg.propertyLib, over).filter(t => !gone.has(t.id)) : []
  const all = [...base, ...custom, ...props]
  return out || !(cfg?.propertyLib || cfg?.hiddenProjects?.length) ? all : all.filter(t => !projectOut(cfg, t.project))
}
export function getTemplate(cfg, id) {
  return templateList(cfg).find(t => t.id === id) || null
}

export function intlPhone(raw) {
  const d = String(raw || '').replace(/\D/g, '')
  if (!d) return ''
  if (d.startsWith('972')) return d
  if (d.startsWith('0')) return '972' + d.slice(1)
  return d
}

// Lead language: the office's own choice for this person (crm_data.msgLang — the templates window's "עברית / English",
// 2026-12-09) wins; else the English site stores origin.lang = 'en'; else Hebrew
export function leadLang(lead) {
  const own = lead?.msgLang || lead?.crm_data?.msgLang
  if (own === 'en' || own === 'he') return own
  const l = lead?.crm_data?.origin?.lang || lead?.origin?.lang || lead?.lang || ''
  return String(l).toLowerCase().startsWith('en') ? 'en' : 'he'
}

// What {property} says for a lead. A Meta lead's "property" is its ad campaign (else its lead form), sent by its short
// name: "זרובבל 15 - v2 (כוונה גבוהה)" → "זרובבל 15". A website lead keeps the listing title it asked about.
export function leadProperty(lead = {}) {
  const crm = lead.crm_data && typeof lead.crm_data === 'object' ? lead.crm_data : {}
  // the project the office put the lead in (lib/projects.js) is what the messages talk about
  const pn = String(lead.projectName || crm.projectName || '').trim()
  if (pn) return pn
  const prop = String(lead.prop_title || lead.propTitle || '').trim()
  const camp = [lead.campaignName, lead.campaign_name, crm.campaignName, lead.formName, lead.form_name, crm.formName]
    .map(x => String(x ?? '').trim()).find(Boolean) || ''
  const meta = lead.source === 'meta' || !!crm.metaLeadId || (crm.origin || lead.origin)?.channel === 'meta'
  if (meta || (!prop && camp)) return shortCampaign(prop && prop !== 'Meta' ? prop : camp)
  return prop
}

// A template's picture (an https URL in the template's `image`, uploaded from the template editor), sent as a WhatsApp
// image with the text as its caption. '' = text only
export const isImageUrl = u => typeof u === 'string' && u.length <= 1000 && /^https:\/\/[^\s"'<>]+$/i.test(u.trim())
// A picture per project (2026-12-09 — the office: "the template about Henrietta Szold goes with its own picture, not
// Zerubavel's"): `images` { "<project>": url } gives a lead of that project its own picture, and the template's own `image`
// belongs to `imageProject` (else its `project`) — a lead of any other project gets no picture rather than the wrong one.
// Without a lead (a library card, the editor) the template's own picture.
export function templateImages(tpl) {
  const out = {}
  const m = tpl && tpl.images && typeof tpl.images === 'object' && !Array.isArray(tpl.images) ? tpl.images : {}
  for (const [k, u] of Object.entries(m)) { const p = String(k || '').replace(/\s+/g, ' ').trim().slice(0, 80); if (p && isImageUrl(u) && Object.keys(out).length < 40) out[p] = u.trim() }
  return out
}
export function templateImage(tpl, lead) {
  if (!tpl) return ''
  const own = isImageUrl(tpl.image) ? tpl.image.trim() : ''
  if (lead === undefined || lead === null) return own
  if (tpl.pid) return own   // an answer about one property: its picture is that property's, whoever asked
  const prop = leadProperty(lead)
  if (prop) for (const [p, u] of Object.entries(templateImages(tpl))) if (sameProject(p, prop)) return u
  const owner = String(tpl.imageProject || tpl.project || '').trim()
  return own && owner && !sameProject(owner, prop) ? '' : own
}
// A template's files (a property's brochure, price list, plans, more photos, a video): [{ url, name, type, size }], up to 30
// (WhatsApp's own limit for one send),
// https only. Sent after the text (manual sends from the chats / Lead Center); the picture stays the text's own image.
export const TEMPLATE_FILES_MAX = 30
const lastPart = u => { const x = String(u).split(/[?#]/)[0].split('/').pop() || ''; try { return decodeURIComponent(x) } catch { return x } }
export function templateFiles(tpl) {
  const list = Array.isArray(tpl?.files) ? tpl.files : []
  const out = []
  for (const f of list) {
    const url = typeof f?.url === 'string' ? f.url.trim() : ''
    if (!isImageUrl(url) || out.some(x => x.url === url)) continue
    const name = String(f.name || lastPart(url) || 'file').replace(/[\u0000-\u001f<>"]/g, '').slice(0, 120) || 'file'
    out.push({ url, name, type: String(f.type || '').slice(0, 100), size: Math.max(0, Number(f.size) || 0) })
    if (out.length >= TEMPLATE_FILES_MAX) break
  }
  return out
}

// ── Files in a bulk send (2026-11-15, the office: "add files to a bulk send — photos from the gallery, a presentation — to
// every lead we pick"). `job.files` = the same `{ url, name, type, size }` items as a template's, ≤ 30, https only.
export const JOB_FILES_MAX = TEMPLATE_FILES_MAX
export const jobFiles = job => templateFiles({ files: job?.files }).slice(0, JOB_FILES_MAX)
const CAPTION_MAX = 1024     // WhatsApp's caption limit; a longer text goes as its own message
/**
 * What one bulk recipient gets, in order — the server sends these one by one and the wizard's phone preview draws the same list:
 * a picture (the template's) carries the text as its caption, then every file; without a picture the text rides on the first
 * file as its caption, like the chats' "one group" send (src/lib/chatFiles.js), unless it is too long for a caption.
 * → [{ text, image } | { text, file, fileName, type }]
 */
export function jobSendSteps(text, { image = '', files = [] } = {}) {
  const t = String(text || '').trim() ? String(text) : ''
  const img = isImageUrl(image) ? image.trim() : ''
  const fs = templateFiles({ files }).map(f => ({ text: '', file: f.url, fileName: f.name, type: f.type, size: f.size }))
  if (img || !fs.length || t.length > CAPTION_MAX) return [...(t || img ? [{ text: t, image: img }] : []), ...fs]
  fs[0] = { ...fs[0], text: t }
  return fs
}

// Which welcome a lead gets: the project's own one when the office set one for it (`rules.welcome.byProject`, e.g.
// { "זרובבל 15": "<template with the project's picture>" } — so a project's picture only ever goes to that project's leads),
// else the project / listing one when we know what they asked about (a Meta lead's campaign counts), else the general one
export const sameProject = (a, b) => { const n = x => String(x || '').replace(/\s+/g, ' ').trim().toLowerCase(); return !!n(a) && n(a) === n(b) }
export function welcomeTemplateId(cfg, lead = {}) {
  const r = cfg?.rules?.welcome || {}
  const prop = leadProperty(lead)
  if (prop) for (const [p, id] of Object.entries(r.byProject || {})) if (sameProject(p, prop) && getTemplate(cfg, id)) return id
  const pick = prop && r.propTemplateId && getTemplate(cfg, r.propTemplateId) ? r.propTemplateId : r.templateId
  return pick || 'welcome'
}

// "בוקר טוב" / "צהריים טובים" / "ערב טוב" by the hour in Israel (rendered at send time, so a scheduled message still fits)
export function timeGreeting(lang = 'he', now = new Date()) {
  const h = israelNow(now).hour
  const he = lang !== 'en'
  if (h >= 5 && h < 12) return he ? 'בוקר טוב' : 'Good morning'
  if (h >= 12 && h < 17) return he ? 'צהריים טובים' : 'Good afternoon'
  if (h >= 17 && h < 23) return he ? 'ערב טוב' : 'Good evening'
  return he ? 'היי' : 'Hi'
}

// When the lead left their details, in words a person would use: "היום" / "אתמול" / "ביום שלישי" ('' after a week)
const DAYS = { he: ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'], en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] }
export function leadWhen(lead = {}, lang = 'he', now = new Date()) {
  const raw = lead.created_at || lead.createdAt || lead.ts || lead.crm_data?.createdAt
  const at = typeof raw === 'number' ? raw : Date.parse(raw || '')
  if (!Number.isFinite(at) || at > now.getTime() + 60000) return ''
  const day = d => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(d)
  const days = Math.round((Date.parse(day(now)) - Date.parse(day(new Date(at)))) / 864e5)
  const he = lang !== 'en'
  if (days === 0) return he ? 'היום' : 'today'
  if (days === 1) return he ? 'אתמול' : 'yesterday'
  if (days < 7) { const wd = DAYS[he ? 'he' : 'en'][israelNow(new Date(at)).day]; return he ? `ביום ${wd}` : `on ${wd}` }
  return ''
}
// Where they left them: a Meta lead form ("במודעה") or the website ("באתר"); '' when we don't know
export function leadWhere(lead = {}, lang = 'he') {
  const crm = lead.crm_data && typeof lead.crm_data === 'object' ? lead.crm_data : {}
  const origin = crm.origin || lead.origin || {}
  const src = String(lead.source || '')
  const he = lang !== 'en'
  if (src === 'meta' || crm.metaLeadId || origin.channel === 'meta') return he ? 'במודעה' : 'on our ad'
  if (/^(website|contact_form|page_)/.test(src) || origin.page) return he ? 'באתר' : 'on our website'
  return ''
}

// Fill a template for one lead. Missing values collapse gracefully ("ב{property}" → "בנכס").
// opts.highlight wraps every filled-in value in \uE000…\uE001 (the editor preview underlines them); opts.keys → \uE000key\uE002value\uE001
export function renderTemplate(tpl, lead = {}, cfg = DEFAULT_CONFIG, forceLang, opts = {}) {
  if (!tpl) return ''
  const lang = forceLang || leadLang(lead)
  const text = (lang === 'en' ? (tpl.en || tpl.he) : (tpl.he || tpl.en)) || ''
  let fullName = String(lead.name || '').split(' · ')[0].trim()
  // the name is saved in Hebrew ("רונן כהן"); an English message uses it the way the lead typed it ("Ronen Cohen"), else
  // the Hebrew first name written in English ("Ronen"), else no name at all (lib/english-values.js)
  const typed = String(lead.crm_data?.originalName || lead.originalName || '').trim()
  if (lang === 'en' && hasHebrew(fullName)) fullName = isLatinName(typed) ? typed : englishFirstName(fullName, typed)
  // the first name, also when the surname was typed first ("ליבוביץ סופי" → "סופי", lib/hebrew-names.js givenName)
  let first = givenName(fullName) || ''
  // A Hebrew message never greets "שלום Ronen": a known name is written in Hebrew, an unknown Latin one is left out
  if (lang !== 'en' && isLatinName(first)) {
    const he = hebrewFirstName(first)
    first = he
    fullName = he
  }
  const v = cfg?.vars || {}
  const prop = lang === 'en' ? englishProject(leadProperty(lead)) : leadProperty(lead)   // "זרובבל 15" → "15 Zerubavel Street"
  const need = leadNeeds(lead, lang)
  const values = {
    name: first || (lang === 'en' ? 'there' : ''),
    fullName: fullName || first,
    property: prop || (lang === 'en' ? 'the property' : 'הנכס'),
    location: (lang === 'en' ? englishTown(lead.prop_location || lead.propLocation) : (lead.prop_location || lead.propLocation)) || (lang === 'en' ? 'the Sharon region' : 'השרון'),
    agent: lang === 'en' ? (v.en_agent || v.agent || '') : (v.agent || ''),
    greeting: timeGreeting(lang, opts.now),
    when: leadWhen(lead, lang, opts.now || new Date()),
    where: leadWhere(lead, lang),
    phone: v.phone || '',
    site: v.site || '',
    sellLink: v.sellLink || '',
    bookingLink: (v.bookingLink || 'https://www.afikhanahal.co.il/book') + (lang === 'en' ? '?lang=en' : ''),
    needs: need.needs, budget: need.budget, rooms: need.rooms, area: need.area, timeline: need.timeline, purpose: need.purpose, message: need.message,
  }
  // a property's template: its facts ({p_price} …), read from the record (lib/property-templates.js)
  if (tpl.vars) for (const [k] of PROPERTY_VARS) values[k] = ''   // a value the stored library doesn't have yet = unknown, so its [[ … ]] part drops
  if (tpl.vars) for (const [k, x] of Object.entries(tpl.vars[lang === 'en' ? 'en' : 'he'] || {})) if (k.startsWith('p_')) values[k] = String(x ?? '')
  // [[ … ]] = a part that is kept only when every placeholder in it has a real value (not a fallback like "הנכס")
  const real = { ...values, name: first, fullName, property: prop }
  return hebrewPlaceholders(text)
    .replace(/\[\[([\s\S]*?)\]\]/g, (m, inner) => ([...inner.matchAll(/\{(\w+)\}/g)].every(x => !(x[1] in real) || String(real[x[1]] || '').trim()) ? inner : ''))
    // a fallback after a Hebrew prefix letter drops its ה: "ב{property}" → "בנכס", not "בהנכס"
    .replace(/([בלכ]?)\{(\w+)\}/g, (m, pre, k) => {
      if (!(k in values)) return k.startsWith('p_') ? pre : m   // a property's fact that isn't known is never sent as "{p_price}"
      let val = values[k]
      if (pre && val && val !== real[k] && val.startsWith('ה')) val = val.slice(1)
      // opts.keys also names the placeholder (\uE000key\uE002value\uE001), so an edited text can be turned back into a template
      return pre + (opts.keys && val ? `\uE000${k}\uE002${val}\uE001` : opts.highlight && val ? `\uE000${val}\uE001` : val)
    })
    // an empty placeholder leaves "שלום ," / "העדכון, ." behind: close the gap
    .replace(/[ \t]+([,.!?])/g, '$1').replace(/,([.!?])/g, '$1').replace(/ {2,}/g, ' ').trim()
}

// The office writes the name in Hebrew too ("היי {שם}," — owner, 2027-01-01: two Hankin 41 leads got "{שם}" as typed).
// Those placeholders mean the English ones, with or without spaces inside the braces.
const HE_PLACEHOLDERS = [[/\{\s*שם\s+מלא\s*\}/g, '{fullName}'], [/\{\s*שם(?:\s+פרטי)?\s*\}/g, '{name}'], [/\{\s*(?:נכס|הנכס|פרויקט|הפרויקט)\s*\}/g, '{property}']]
export function hebrewPlaceholders(text) {
  let out = String(text || '')
  for (const [re, to] of HE_PLACEHOLDERS) out = out.replace(re, to)
  return out
}

// Placeholders in a text that the renderer does not know (they would be sent as typed)
export function unknownPlaceholders(text) {
  const known = new Set([...VARIABLES.map(v => v.key), ...PROPERTY_VARS.map(v => v[0])])
  return [...new Set([...String(text || '').matchAll(/\{(\w+)\}/g)].map(m => m[1]).filter(k => !known.has(k)))]
}

// ── Quiet hours (Israel time) ──────────────────────────────────────────────────
export function israelNow(d = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Jerusalem', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
    .formatToParts(d).map(p => [p.type, p.value]))
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday)
  return { day, hour: Number(parts.hour) + Number(parts.minute) / 60 }
}
export function isSendWindow(cfg, d = new Date()) {
  if (!cfg?.quiet?.enabled) return true
  const { day, hour } = israelNow(d)
  const w = cfg.quiet.days?.[day]
  return Array.isArray(w) && hour >= w[0] && hour < w[1]
}

// First moment at or after `from` that is inside the sending hours (null when every day is closed).
// Scans in 15-minute steps for up to 8 days — cheap, and correct across DST changes.
export function nextSendWindow(cfg, from = new Date()) {
  if (!cfg?.quiet?.enabled) return new Date(from)
  const days = cfg.quiet.days || {}
  if (![0, 1, 2, 3, 4, 5, 6].some(d => Array.isArray(days[d]) && days[d][1] > days[d][0])) return null
  let t = new Date(from).getTime()
  if (isSendWindow(cfg, new Date(t))) return new Date(t)
  t = Math.ceil(t / 900000) * 900000
  for (let i = 0; i < 8 * 96; i++, t += 900000) if (isSendWindow(cfg, new Date(t))) return new Date(t)
  return null
}

// 9.5 → "09:30"
export const fmtHour = h => { const hh = Math.floor(h), mm = Math.round((h - hh) * 60); return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}` }

// Today's status and the next `count` sending windows, Israel time
export function nextWindows(cfg, now = new Date(), count = 3) {
  if (!cfg?.quiet?.enabled) return { open: true, unlimited: true, windows: [] }
  const days = cfg.quiet.days || {}
  const { day, hour } = israelNow(now)
  const windows = []
  let open = false, closesAt = null
  for (let i = 0; i < 8 && windows.length < count; i++) {
    const d = (day + i) % 7, w = days[d]
    if (!Array.isArray(w) || !(w[1] > w[0])) continue
    if (i === 0 && hour >= w[1]) continue
    if (i === 0 && hour >= w[0]) { open = true; closesAt = w[1] }
    windows.push({ offset: i, day: d, start: w[0], end: w[1], current: i === 0 && hour >= w[0] })
  }
  return { open, closesAt, windows }
}

// Point every rule that uses template `fromId` at `toId` (used before deleting a template)
export function replaceTemplateRefs(cfg, fromId, toId) {
  const R = cfg.rules || {}
  if (R.welcome?.templateId === fromId) R.welcome.templateId = toId
  if (R.welcome?.propTemplateId === fromId) R.welcome.propTemplateId = toId
  ;(R.noReply?.steps || []).forEach(st => { if (st.templateId === fromId) st.templateId = toId })
  if (R.replies?.positiveTemplateId === fromId) R.replies.positiveTemplateId = toId
  if (R.replies?.negativeTemplateId === fromId) R.replies.negativeTemplateId = toId
  Object.values(R.stage || {}).forEach(r => { if (r?.templateId === fromId) r.templateId = toId })
  if (R.reengage?.templateId === fromId) R.reengage.templateId = toId
  return cfg
}

// Which keyword decided the intent (for the reply tester)
export function matchedKeyword(text, cfg = DEFAULT_CONFIG) {
  const t = norm(text), r = cfg?.rules?.replies || DEFAULT_CONFIG.rules.replies
  for (const list of [r.negative, r.positive]) for (const k of list || []) { const n = norm(k); if (n.trim() && t.includes(n)) return k }
  return null
}

// Where a template is used (so the office sees the impact of editing or deleting it)
export function templateUsage(cfg, id) {
  const R = cfg?.rules || {}
  const out = []
  if (R.welcome?.templateId === id) out.push({ key: 'welcome', rule: 'welcome', mode: R.welcome.mode, he: 'הודעת פתיחה', en: 'Welcome message' })
  if (R.welcome?.propTemplateId === id) out.push({ key: 'welcome_prop', rule: 'welcome', mode: R.welcome.mode, he: 'הודעת פתיחה – התעניין בנכס', en: 'Welcome – asked about a property' })
  ;(R.noReply?.steps || []).forEach((st, i) => { if (st.templateId === id) out.push({ key: `noreply:${i + 1}`, rule: 'noReply', mode: R.noReply.mode, he: `לא ענה – תזכורת ${i + 1}`, en: `No reply – reminder ${i + 1}` }) })
  if (R.replies?.positiveTemplateId === id) out.push({ key: 'reply:positive', rule: 'replies', mode: R.replies.mode === 'off' ? 'off' : R.replies.positiveMode, he: 'רוצה להתקדם', en: 'Wants to move forward' })
  if (R.replies?.negativeTemplateId === id) out.push({ key: 'reply:negative', rule: 'replies', mode: R.replies.mode === 'off' ? 'off' : R.replies.negativeMode, he: 'ענה "לא תודה"', en: 'Replied "no thanks"' })
  Object.entries(R.stage || {}).forEach(([st, r]) => { if (r?.templateId === id) out.push({ key: `stage:${st}`, rule: 'stage', mode: r.mode, he: `שינוי שלב – ${st}`, en: `Stage change – ${st}`, stage: st }) })
  if (R.reengage?.templateId === id) out.push({ key: 'reengage', rule: 'reengage', mode: R.reengage.mode, he: 'חזרה ללקוח', en: 'Re-engagement' })
  return out
}

// ── Reply intent ───────────────────────────────────────────────────────────────
const norm = s => ' ' + String(s || '').toLowerCase().replace(/[^\p{L}\p{N}']+/gu, ' ').replace(/\s+/g, ' ').trim() + ' '
// "לא יקר" / "לא כזה יקר" is the opposite of a price objection: taken out before the price words are looked for
const NOT_EXPENSIVE = / (?:לא|ממש לא|לא כזה|לא נורא|לא מאוד|לא כל כך) יקר(?:ה)? /g
export function classifyReply(text, cfg = DEFAULT_CONFIG) {
  const t = norm(text)
  if (t.trim() === '') return null
  const r = cfg?.rules?.replies || DEFAULT_CONFIG.rules.replies
  const has = list => (list || []).some(k => { const n = norm(k); return n.trim() && t.includes(n) })
  // "יקר לנו, לא תודה" is about the price: it wins over "no thanks". A bare budget ("עד 6 מיליון") is not read as one:
  // it depends on the property, and a wrong guess would close a good lead.
  const tp = t.replace(NOT_EXPENSIVE, ' ')
  if ((r.price || []).some(k => { const n = norm(k); return n.trim() && tp.includes(n) })) return 'price'
  if (has(r.negative)) return 'negative'     // "לא, תודה" wins over "תודה"
  if (has(r.positive)) return 'positive'
  return 'reply'
}

export const RULE_LABELS = {
  welcome:  { he: 'הודעת פתיחה לליד חדש', en: 'Welcome message to a new lead' },
  noreply:  { he: 'מעקב – לא ענה', en: 'Follow-up – no reply' },
  positive: { he: 'ענה בחיוב – רוצה להתקדם', en: 'Positive reply – wants to move forward' },
  negative: { he: 'ענה "לא תודה"', en: 'Replied "no thanks"' },
  stage:    { he: 'שינוי שלב בלוח', en: 'Board stage change' },
  reengage: { he: 'חזרה ללקוח אחרי תקופה', en: 'Re-engagement after a while' },
  manual:   { he: 'שליחה ידנית', en: 'Manual send' },
  test:     { he: 'הודעת בדיקה', en: 'Test message' },
}
export function ruleKind(ruleKey) {
  return String(ruleKey || '').split(':')[0]
}

// ── Paced bulk sends (2026-11-01) ─────────────────────────────────────────────
// A bulk send through Green API is a WhatsApp Web session: bursts to people who never saved the number are what gets a
// line blocked. So a job sends ONE message at a time with a randomised gap (±25 %), at most `dailyCap` a day, only inside
// the sending hours, and skips anyone who wrote to us since the job was created. The database's scheduler (pg_cron) calls
// auto-jobs-tick every minute only while a job is due (public.afik_due_jobs()), so it runs with the panel closed.
export const PACE_GAPS = [45, 60, 120, 300]          // seconds between two messages
export const PACE_CAPS = [30, 60, 100, 200]          // messages a day
export const DEFAULT_PACE = { gapSec: 60, dailyCap: 60 }
export function jobPace(job = {}) {
  const g = Number(job.gapSec), c = Number(job.dailyCap)
  return {
    gapSec: Number.isFinite(g) && g > 0 ? Math.min(1800, Math.max(30, Math.round(g))) : DEFAULT_PACE.gapSec,
    dailyCap: Number.isFinite(c) && c > 0 ? Math.min(500, Math.max(5, Math.round(c))) : DEFAULT_PACE.dailyCap,
  }
}
export function paceGapMs(gapSec, rnd = Math.random) {
  return Math.round(Math.max(30, gapSec) * 1000 * (0.75 + rnd() * 0.5))
}
export function israelDay(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(d))
}
// The first instant of the next Israel day (DST-safe: walks forward in 15-minute steps)
export function nextIsraelMidnight(d = new Date()) {
  const today = israelDay(d)
  let t = Math.ceil(new Date(d).getTime() / 900000) * 900000
  while (israelDay(t) === today) t += 900000
  return new Date(t)
}
export function sentTodayCount(job = {}, now = new Date()) {
  const day = israelDay(now)
  return (job.recipients || []).filter(r => r.status === 'sent' && r.at && israelDay(r.at) === day).length
}
// Did the lead write to us after the job was created? (crm_data.auto.lastInboundTs, set by the reply detection)
export function repliedSince(lead, sinceIso) {
  const last = Number(lead?.crm_data?.auto?.lastInboundTs || 0)
  const since = new Date(sinceIso || 0).getTime()
  return last > 0 && since > 0 && last > since
}
// A rough finish estimate for the wizard and the job card (sending hours not counted)
export function paceEstimate(remaining, pace = DEFAULT_PACE, sentToday = 0) {
  const { gapSec, dailyCap } = jobPace(pace)
  const n = Math.max(0, remaining | 0)
  const todayLeft = Math.max(0, dailyCap - sentToday)
  if (n <= todayLeft) return { days: n ? 1 : 0, minutes: Math.ceil((n * gapSec) / 60) }
  return { days: 1 + Math.ceil((n - todayLeft) / dailyCap), minutes: Math.ceil((todayLeft * gapSec) / 60) }
}

// ── A/B test in a bulk send (2026-11-01) ───────────────────────────────────────
// A job may carry `templateIds` (2–4 versions): the recipients are shuffled and dealt out in turn, so every version gets the
// same number of leads at random, and each recipient keeps its `variant`. The results compare who wrote back after their
// message (crm_data.auto.lastInboundTs > the send time), positive replies and opt-outs, per version.
export const AB_MAX = 4
export const AB_MIN_SAMPLE = 15
export function abSplit(recipients = [], variants = [], rnd = Math.random) {
  if (!variants || variants.length < 2) return recipients.map(r => ({ ...r }))
  const a = recipients.map(r => ({ ...r }))
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a.map((r, i) => ({ ...r, variant: variants[i % variants.length] }))
}
export function jobVariants(job = {}) {
  return Array.isArray(job.templateIds) && job.templateIds.length > 1 ? job.templateIds : [job.templateId].filter(Boolean)
}
// states: { [leadId]: { lastInboundTs, intent, optOut } } (the automations tab's auto-leads)
export function abResults(job = {}, states = {}) {
  const ids = jobVariants(job)
  const rows = ids.map(id => ({ id, sent: 0, replied: 0, positive: 0, optOut: 0, rate: 0 }))
  const byId = new Map(rows.map(r => [r.id, r]))
  for (const r of job.recipients || []) {
    if (r.status !== 'sent') continue
    const row = byId.get(r.variant || job.templateId) || rows[0]
    if (!row) continue
    row.sent++
    const s = r.leadId != null ? states[String(r.leadId)] : null
    const at = new Date(r.at || job.at || 0).getTime()
    if (s && Number(s.lastInboundTs) > at) {
      row.replied++
      if (s.intent === 'positive') row.positive++
      if (s.optOut || s.intent === 'negative') row.optOut++
    }
  }
  rows.forEach(r => { r.rate = r.sent ? r.replied / r.sent : 0 })
  const ready = rows.length > 1 && rows.every(r => r.sent >= AB_MIN_SAMPLE)
  const sorted = [...rows].sort((a, b) => b.rate - a.rate || b.positive - a.positive)
  const leader = rows.length > 1 && sorted[0].sent && sorted[0].rate > (sorted[1]?.rate || 0) ? sorted[0].id : null
  const close = leader ? sorted[0].rate - sorted[1].rate < 0.05 : false
  return { rows, ready, leader, close }
}

// A person already wrote to this lead (2026-11-06 — the office's rule): automatic messages go only to a lead who got nothing
// from us; once a message was sent by hand — on the office phone, from the chats tab / Lead Center / inbox, a bulk send — the
// automations send nothing more to that lead (the approval queue may still offer it: a person decides there). Read from:
//  · `lastPhoneOut`: the newest message written on the office phone itself (wa_messages.by_api = false, afik_wa_last);
//  · `auto.manualAt`: stamped by the panel's own sends (chat-send, messages, chat-send-files, the Lead Center's first message);
//  · `auto.log`: a successful send by anyone but the automations ('manual', 'bulk', …);
//  · `lastOut`: our newest message in the chat that no automatic send explains (none within AUTO_MATCH_MS of it).
// → { manual, at, why } — `at` = when the manual contact was seen (0 when unknown).
export const AUTO_BY = new Set(['auto', 'cron', 'external'])
export const AUTO_MATCH_MS = 3 * 60e3
export function manualContact({ auto = {}, lastOut = 0, lastPhoneOut = 0 } = {}) {
  const t = v => { const n = typeof v === 'number' ? v : Date.parse(v || ''); return Number.isFinite(n) ? n : 0 }
  const phoneOut = t(lastPhoneOut)
  if (phoneOut) return { manual: true, at: phoneOut, why: 'phone' }
  const marked = t(auto.manualAt)
  if (marked) return { manual: true, at: marked, why: 'panel' }
  const log = Array.isArray(auto.log) ? auto.log : []
  const byHand = log.find(e => e && e.ok && e.by && !AUTO_BY.has(String(e.by)))
  if (byHand) return { manual: true, at: t(byHand.at), why: String(byHand.by) }
  const out = t(lastOut)
  if (!out) return { manual: false, at: 0, why: '' }
  const autoTimes = [...Object.values(auto.sent || {}).map(t), ...log.filter(e => e && e.ok && AUTO_BY.has(String(e.by))).map(e => t(e.at))].filter(Boolean)
  if (autoTimes.some(a => Math.abs(a - out) <= AUTO_MATCH_MS)) return { manual: false, at: 0, why: '' }
  return { manual: true, at: out, why: 'chat' }
}

// The no-reply clock, with what the WhatsApp chat itself shows (wa_messages → afik_wa_last): a message written on the office
// phone or by hand from the panel counts as ours — the next "no reply" step waits from it — and a reply the lead wrote after
// they came in stops the sequence even if Green's journal missed it. → { reached, prev, replied }
export function chatClock({ prev = 0, lastOut = 0, lastIn = 0, created = 0, installed = 0, reached = false } = {}) {
  const out = Number(lastOut) || 0, inn = Number(lastIn) || 0
  return {
    reached: !!reached || out > created,
    prev: Math.max(Number(prev) || 0, out > created ? out : 0),
    replied: inn > Math.max(created, installed),
  }
}
