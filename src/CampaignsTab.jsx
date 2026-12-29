// Bulk sends (spec §3.6): job list + 3-step wizard (message → recipients → when). Sending runs on the
// server (lib/automations.js jobs), paced: one message at a time with a random gap and a daily cap, so WhatsApp doesn't block the
// number. The database's scheduler calls the server every minute while a job is due; this tab only nudges it every 30 s.
import { useState, useMemo, useEffect, useRef, useCallback } from 'react'
import { FaChevronUp } from 'react-icons/fa'
import { FaBullhorn, FaPlus, FaCalendarAlt, FaUsers, FaPaperPlane, FaMoon, FaCheck, FaTimes, FaSearch, FaEllipsisV, FaCopy, FaBan, FaPen, FaRedo, FaEye, FaChevronDown, FaInfoCircle, FaExclamationTriangle, FaArrowLeft, FaArrowRight } from './brandIconAdapters.jsx'
import { T, Button, IconButton, Card, Badge, FilterChip, EmptyState, Skeleton, Modal, MenuButton, MenuItem, ProgressBar, PhonePreview, ModeSwitch, Field, inputStyle, useConfirm } from './automationsUI.jsx'
import { STAGES, renderTemplate, leadLang, intlPhone, isSendWindow, nextSendWindow, CATEGORIES, templateImage, templateFiles, jobSendSteps, jobFiles, JOB_FILES_MAX, VARIABLES, abSplit, abResults, AB_MAX, AB_MIN_SAMPLE, PACE_GAPS, PACE_CAPS, DEFAULT_PACE, jobPace, paceEstimate, sentTodayCount } from '../lib/automations-shared.js'
import { autoApi } from './AutomationsApi.jsx'
import DateTimePicker from './DateTimePicker.jsx'
import { CatTile, Icon } from './uiIcons.jsx'
import TemplateFilesField, { FileName } from './TemplateFilesField.jsx'
import PhotoGalleryPicker from './PhotoGalleryPicker.jsx'
import { fileKind } from './lib/chatFiles.js'
import { imageThumb } from './lib/templateImage.js'

const TR = {
  he: {
    segScheduled: 'מתוזמנות', segSending: 'בשליחה', segDone: 'הסתיימו', newSend: 'שליחה חדשה', wizTitle: 'שליחה מרובה חדשה', wizEdit: 'עריכת שליחה מתוזמנת',
    emptyT: 'עוד לא יצאו שליחות מרובות', emptyB: 'שלחו תבנית אחת לקבוצת לידים – עכשיו או בזמן שתבחרו. כל הודעה מותאמת אישית בשם הליד.',
    step1: 'הודעה', step2: 'נמענים', step3: 'מתי לשלוח', stepOf: i => `שלב ${i} מתוך 3`,
    chooseTpl: 'בחרו תבנית', search: 'חיפוש תבנית', editOnce: 'ערוך נוסח לשליחה הזו בלבד', previewFor: n => `תצוגה עבור ${n}`,
    fStage: 'שלב בלוח', fJoined: 'הצטרפו ב־', fLang: 'שפה', fAny: 'הכל', fDays: n => `${n} ימים אחרונים`, fHe: 'עברית', fEn: 'אנגלית', skipGot: 'דלג על מי שכבר קיבל את התבנית', optoutLocked: 'מי שביקש להפסיק לא ייכלל',
    leadSearch: 'חיפוש לפי שם, טלפון או נכס', selectedN: n => `נבחרו ${n} לידים`, excluded: (n, a, b) => `${n} לא ייכללו: ${a} ביקשו להפסיק · ${b} בלי טלפון תקין`, filters: k => `סינון (${k})`, selectAll: 'בחר הכל', clear: 'נקה', optedOut: 'ביקש להפסיק', noPhone: 'אין טלפון', gotIt: 'כבר קיבל',
    whenNow: 'שלח עכשיו', whenNowSub: 'ההודעות יוצאות מיד, בהדרגה', whenSched: 'תזמן לשליחה', whenSchedSub: 'בחרו תאריך ושעה', date: 'תאריך', time: 'שעה',
    qHour: 'בעוד שעה', qTomorrow: 'מחר ב-10:00', qSunday: 'יום א׳ ב-10:00', inHoursOnly: 'רק בתוך שעות השליחה', outsideWarn: w => `השעה שבחרת מחוץ לשעות השליחה. השליחה תתחיל ${w}.`,
    pacing: 'ההודעות יוצאות בהדרגה כדי שוואטסאפ לא יחסום את המספר.', precision: 'בלי פינג חיצוני, שליחה מתוזמנת עלולה לחכות עד שמישהו יפתח את הפאנל.', setupPrecise: 'הגדר תזמון מדויק',
    optoutNote: 'מי שיבקש להפסיק עד מועד השליחה יוסר אוטומטית.', next: 'הבא', nextN: n => `הבא (${n})`, back: 'חזרה',
    ctaNow: n => `שלח עכשיו ל-${n} לידים`, ctaSched: (n, w) => `תזמן ל-${n} לידים · ${w}`, ctaUpdate: 'עדכון השליחה',
    confirmNow: n => `לשלוח עכשיו ${n} הודעות וואטסאפ?`, confirmBtn: 'שלח', cancel: 'ביטול', scheduledToast: w => `השליחה תוזמנה ל${w}`, startedToast: n => `השליחה ל-${n} לידים התחילה`, updated: 'השליחה עודכנה', pastTime: 'בחרו זמן עתידי',
    stScheduled: 'מתוזמנת', stSending: 'בשליחה', stPaused: t => `מושהית עד ${t}`, stDone: 'הסתיימה', stDoneErr: 'הסתיימה עם שגיאות', stCancelled: 'בוטלה', stFailed: 'נכשלה',
    progress: (a, n) => `נשלחו ${a} מתוך ${n}`, failedN: f => `${f} נכשלו`, removedN: n => `${n} הוסרו כי ביקשו להפסיק`, recipients: n => `${n} נמענים`,
    aEdit: 'ערוך', aCancel: 'בטל שליחה', aStop: 'עצור', aDup: 'שכפל', aView: 'צפה בנמענים', aRetry: 'נסה שוב לנכשלות', more: 'אפשרויות',
    cancelT: 'לבטל את השליחה המתוזמנת?', cancelB: n => `${n} לידים לא יקבלו את ההודעה.`, keep: 'השאר', stopT: 'לעצור את השליחה?', stopB: (a, b) => `${a} כבר נשלחו. ${b} הנותרים לא יקבלו את ההודעה.`,
    leaveT: 'לצאת בלי לשמור?', leaveB: 'השליחה לא תישמר.', keepEditing: 'המשך לערוך', leave: 'צא', today: 'היום', tomorrow: 'מחר', at: 'ב-', error: 'שגיאה',
    rSent: 'נשלח', rFailed: 'נכשל', rSkipped: 'דולג', rPending: 'ממתין', summary: (n, tp) => `${n} נמענים · ${tp}`, heTab: 'עברית', enTab: 'English',
    noReply: 'רק מי שעוד לא ענה לנו', noReplyHint: 'לידים שלא כתבו לנו אף פעם בוואטסאפ', replied: 'ענה לנו',
    paceT: 'קצב שליחה', paceGap: 'הודעה כל', paceCap: 'עד ביום', gapL: s => s < 60 ? `${s} שנ׳` : s === 60 ? 'דקה' : `${s / 60} דק׳`, recommended: 'מומלץ',
    skipReplied: 'לדלג על מי שענה לנו מאז שהשליחה נוצרה', eta: (n, e) => e.days > 1 ? `${n} הודעות · כ-${e.days} ימים` : `${n} הודעות · כ-${e.minutes < 60 ? `${e.minutes} דקות` : `${Math.round(e.minutes / 6) / 10} שעות`}`,
    safeT: 'כדי שוואטסאפ לא יחסום את המספר', safe1: 'הודעה אחת בכל פעם, עם רווח משתנה, ורק בשעות השליחה', safe2: 'הודעה קצרה ואישית עם השם, ובלי קישור בהודעה הראשונה', safe3: 'ממספר חדש: לא יותר מ-60 ביום בשבועות הראשונים', safe4: 'מי שענה או ביקש להפסיק לא יקבל עוד הודעה',
    abMode: 'A/B טסט: כמה נוסחים', abHint: n => `בחרו עד ${n} נוסחים. הנמענים מתחלקים ביניהם באקראי ובמספרים שווים, ובכרטיס השליחה רואים איזה נוסח הביא הכי הרבה תשובות.`,
    abPicked: (n, m) => `נבחרו ${n} מתוך ${m}`, abSplitLine: (n, k) => `${n} נמענים · כ-${Math.ceil(n / Math.max(1, k))} לכל נוסח`, abOneEdit: 'עריכת נוסח לשליחה אחת זמינה רק עם נוסח אחד',
    allCats: 'הכל', abT: 'תוצאות A/B', resT: 'תוצאות', colSent: 'נשלחו', colReplied: 'ענו', colPos: 'חיוביות', colOut: 'ביקשו להפסיק', colRate: 'שיעור תשובה',
    leading: 'מוביל', tooEarly: n => `מוקדם לקבוע מנצח: צריך לפחות ${n} הודעות לכל נוסח`, winnerNote: 'ההבדל קטן, כדאי לחכות לעוד תשובות',
    paceLine: (g, c) => `הודעה כל ~${g} · עד ${c} ביום`, nextMsg: w => `ההודעה הבאה ${w}`, capWait: 'הגיע למכסה היומית, ממשיך מחר', skippedReplied: n => `${n} דולגו כי ענו לנו`,
    msgT: 'נוסח ההודעה', msgEdit: 'עריכת הנוסח לשליחה הזו', msgEdited: 'נערך לשליחה הזו', msgReset: 'חזרה לנוסח התבנית', msgVars: 'הוספת פרטים אישיים:', msgChars: n => `${n} תווים`,
    msgHint: 'התבנית עצמה לא משתנה. כל ליד מקבל את הנוסח עם השם והפרויקט שלו.', previewOf: (i, n) => `${i} מתוך ${n}`, prevLead: 'הליד הקודם', nextLead: 'הליד הבא',
    filesT: 'קבצים ותמונות לכל נמען', filesHint: 'כל ליד שבחרתם יקבל אותם אחרי ההודעה, לפי הסדר. אפשר מצגת, חוברת, מחירון, תוכניות, תמונות או סרטון.',
    fromGallery: 'מגלריית הנכסים', fromTpls: 'מקבצי התבניות', tplImage: 'התמונה של התבנית', tplImageOn: 'נשלחת עם ההודעה', tplImageOff: 'לא תישלח',
    tplFilesIn: n => `צורפו ${n} הקבצים של התבנית`, filesN: n => n === 1 ? 'קובץ אחד' : `${n} קבצים`, libT: 'קבצים מהתבניות', libEmpty: 'עוד אין תבניות עם קבצים. אפשר להעלות כאן קבצים חדשים, או להוסיף קבצים לתבנית בלשונית התבניות.',
    libAdd: n => n ? `הוספה (${n})` : 'הוספה', libSearch: 'חיפוש לפי שם קובץ או תבנית', perLead: n => `ייצאו ${n} הודעות לכל ליד`, confirmFiles: n => `כל ליד יקבל גם ${n === 1 ? 'קובץ אחד' : `${n} קבצים`}.`,
    vShort: { name: 'שם', property: 'פרויקט', greeting: 'ברכה', when: 'מתי פנו', needs: 'מה מחפשים', bookingLink: 'קישור לשיחה', agent: 'נציג', phone: 'טלפון המשרד' },
  },
  en: {
    segScheduled: 'Scheduled', segSending: 'Sending', segDone: 'Finished', newSend: 'New bulk send', wizTitle: 'New bulk send', wizEdit: 'Edit scheduled send',
    emptyT: 'No bulk sends yet', emptyB: "Send one template to a group of leads – now or at a time you choose. Every message is personalised with the lead's name.",
    step1: 'Message', step2: 'Recipients', step3: 'When', stepOf: i => `Step ${i} of 3`,
    chooseTpl: 'Choose a template', search: 'Search templates', editOnce: 'Edit the text for this send only', previewFor: n => `Preview for ${n}`,
    fStage: 'Board stage', fJoined: 'Joined in', fLang: 'Language', fAny: 'Any', fDays: n => `Last ${n} days`, fHe: 'Hebrew', fEn: 'English', skipGot: 'Skip leads who already got this template', optoutLocked: 'Leads who opted out are always excluded',
    leadSearch: 'Search by name, phone or property', selectedN: n => `${n} leads selected`, excluded: (n, a, b) => `${n} excluded: ${a} opted out · ${b} no valid phone`, filters: k => `Filters (${k})`, selectAll: 'Select all', clear: 'Clear', optedOut: 'Opted out', noPhone: 'No phone', gotIt: 'Already got it',
    whenNow: 'Send now', whenNowSub: 'Messages go out right away, gradually', whenSched: 'Schedule', whenSchedSub: 'Pick a date and time', date: 'Date', time: 'Time',
    qHour: 'In an hour', qTomorrow: 'Tomorrow 10:00', qSunday: 'Sunday 10:00', inHoursOnly: 'Only within sending hours', outsideWarn: w => `That time is outside sending hours. Sending will start ${w}.`,
    pacing: "Messages go out gradually so WhatsApp doesn't block the number.", precision: 'Without an external ping, a scheduled send may wait until someone opens the panel.', setupPrecise: 'Set up precise timing',
    optoutNote: 'Anyone who opts out before then is removed automatically.', next: 'Next', nextN: n => `Next (${n})`, back: 'Back',
    ctaNow: n => `Send to ${n} leads now`, ctaSched: (n, w) => `Schedule for ${n} leads · ${w}`, ctaUpdate: 'Update send',
    confirmNow: n => `Send ${n} WhatsApp messages now?`, confirmBtn: 'Send', cancel: 'Cancel', scheduledToast: w => `Scheduled for ${w}`, startedToast: n => `Sending to ${n} leads has started`, updated: 'Send updated', pastTime: 'Choose a future time',
    stScheduled: 'Scheduled', stSending: 'Sending', stPaused: t => `Paused until ${t}`, stDone: 'Completed', stDoneErr: 'Completed with errors', stCancelled: 'Cancelled', stFailed: 'Failed',
    progress: (a, n) => `${a} of ${n} sent`, failedN: f => `${f} failed`, removedN: n => `${n} removed after opting out`, recipients: n => `${n} recipients`,
    aEdit: 'Edit', aCancel: 'Cancel send', aStop: 'Stop', aDup: 'Duplicate', aView: 'View recipients', aRetry: 'Retry failed', more: 'Options',
    cancelT: 'Cancel this scheduled send?', cancelB: n => `${n} leads won't receive the message.`, keep: 'Keep it', stopT: 'Stop sending?', stopB: (a, b) => `${a} already sent. The remaining ${b} won't get it.`,
    leaveT: 'Leave without saving?', leaveB: "The send won't be saved.", keepEditing: 'Keep editing', leave: 'Leave', today: 'today', tomorrow: 'tomorrow', at: 'at', error: 'Error',
    rSent: 'Sent', rFailed: 'Failed', rSkipped: 'Skipped', rPending: 'Pending', summary: (n, tp) => `${n} recipients · ${tp}`, heTab: 'עברית', enTab: 'English',
    noReply: "Only leads who haven't replied", noReplyHint: 'Leads who never wrote to us on WhatsApp', replied: 'Replied',
    paceT: 'Sending pace', paceGap: 'One message every', paceCap: 'Up to a day', gapL: s => s < 60 ? `${s} s` : s === 60 ? 'minute' : `${s / 60} min`, recommended: 'recommended',
    skipReplied: 'Skip leads who replied after this send was created', eta: (n, e) => e.days > 1 ? `${n} messages · about ${e.days} days` : `${n} messages · about ${e.minutes < 60 ? `${e.minutes} minutes` : `${Math.round(e.minutes / 6) / 10} hours`}`,
    safeT: "So WhatsApp doesn't block the number", safe1: 'One message at a time, with a varying gap, only in sending hours', safe2: 'A short, personal message with the name, no link in the first message', safe3: 'From a new number: no more than 60 a day in the first weeks', safe4: 'Anyone who replied or opted out gets nothing more',
    abMode: 'A/B test: several versions', abHint: n => `Pick up to ${n} versions. Recipients are split between them at random, in equal numbers, and the send's card shows which version got the most replies.`,
    abPicked: (n, m) => `${n} of ${m} picked`, abSplitLine: (n, k) => `${n} recipients · about ${Math.ceil(n / Math.max(1, k))} per version`, abOneEdit: 'Editing the text for one send works with a single version only',
    allCats: 'All', abT: 'A/B results', resT: 'Results', colSent: 'Sent', colReplied: 'Replied', colPos: 'Positive', colOut: 'Opted out', colRate: 'Reply rate',
    leading: 'Leading', tooEarly: n => `Too early to call a winner: at least ${n} messages per version are needed`, winnerNote: 'The gap is small, wait for more replies',
    paceLine: (g, c) => `One every ~${g} · up to ${c} a day`, nextMsg: w => `Next message ${w}`, capWait: "Daily cap reached, continues tomorrow", skippedReplied: n => `${n} skipped because they replied`,
    msgT: 'Message text', msgEdit: 'Edit the text for this send', msgEdited: 'Edited for this send', msgReset: 'Back to the template text', msgVars: 'Add personal details:', msgChars: n => `${n} characters`,
    msgHint: "The template itself doesn't change. Every lead gets the text with their own name and project.", previewOf: (i, n) => `${i} of ${n}`, prevLead: 'Previous lead', nextLead: 'Next lead',
    filesT: 'Files and photos for every recipient', filesHint: 'Every lead you pick gets them after the message, in this order: a presentation, brochure, price list, plans, photos or a video.',
    fromGallery: 'From the property gallery', fromTpls: "From templates' files", tplImage: "The template's picture", tplImageOn: 'Sent with the message', tplImageOff: "Won't be sent",
    tplFilesIn: n => `The template's ${n} files were added`, filesN: n => n === 1 ? '1 file' : `${n} files`, libT: "Templates' files", libEmpty: 'No template has files yet. Upload new files here, or add files to a template in the Templates tab.',
    libAdd: n => n ? `Add (${n})` : 'Add', libSearch: 'Search by file or template name', perLead: n => `${n} messages per lead`, confirmFiles: n => `Every lead also gets ${n === 1 ? '1 file' : `${n} files`}.`,
    vShort: { name: 'Name', property: 'Project', greeting: 'Greeting', when: 'When they asked', needs: 'What they look for', bookingLink: 'Booking link', agent: 'Agent', phone: 'Office phone' },
  },
}
const pad2 = n => String(n).padStart(2, '0')
const dateStr = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
const timeStr = d => `${pad2(d.getHours())}:${pad2(Math.floor(d.getMinutes() / 30) * 30)}`
const asLead = l => ({ id: l.id, name: l.name, phone: l.phone, prop_title: l.propTitle || l.prop_title, prop_location: l.propLocation || l.prop_location, crm_data: { origin: l.origin || l.crm_data?.origin || {} } })
export function whenText(d, t, isEn) {
  const x = new Date(d), k = x.toDateString()
  const time = x.toLocaleTimeString(isEn ? 'en-GB' : 'he-IL', { hour: '2-digit', minute: '2-digit' })
  if (k === new Date().toDateString()) return `${t.today} ${t.at}${isEn ? ' ' : ''}${time}`
  if (k === new Date(Date.now() + 864e5).toDateString()) return `${t.tomorrow} ${t.at}${isEn ? ' ' : ''}${time}`
  return `${x.toLocaleDateString(isEn ? 'en-GB' : 'he-IL', { weekday: 'long', day: 'numeric', month: 'numeric' })} ${t.at}${isEn ? ' ' : ''}${time}`
}
export function jobState(j, cfg) {
  const total = j.recipients?.length || 0
  const sent = (j.recipients || []).filter(r => r.status === 'sent').length
  const failed = (j.recipients || []).filter(r => r.status === 'failed').length
  const skipped = (j.recipients || []).filter(r => r.status === 'skipped').length
  const due = new Date(j.at).getTime() <= Date.now()
  const paused = ['scheduled', 'sending'].includes(j.status) && due && j.respectQuiet !== false && !isSendWindow(cfg)
  const status = j.status === 'done' ? (failed ? 'doneErr' : 'done') : paused ? 'paused' : j.status
  const pace = jobPace(j), nextAt = j.nextAt ? new Date(j.nextAt) : null
  const capped = ['scheduled', 'sending'].includes(j.status) && sentTodayCount(j) >= pace.dailyCap
  const repliedSkips = (j.recipients || []).filter(r => r.status === 'skipped' && /ענו לנו/.test(r.error || '')).length
  return { total, sent, failed, skipped, status, done: sent + failed + skipped, pace, nextAt, capped, repliedSkips }
}

export default function CampaignsTab({ lang = 'he', cfg, tpls, leads, states = {}, stageName, jobs, loadJobs, jobsLoading, toast, onOpenSystem, pingActive, openEditId, clearOpenEdit, preselect, clearPreselect }) {
  const t = TR[lang] || TR.he
  const isEn = lang === 'en'
  const confirm = useConfirm()
  const [seg, setSeg] = useState('scheduled')
  const [wizard, setWizard] = useState(null)      // { job? } or { dup: job }
  const [viewJob, setViewJob] = useState(null)
  const segOf = j => ['scheduled'].includes(j.status) ? 'scheduled' : j.status === 'sending' ? 'sending' : 'done'
  const counts = { scheduled: jobs.filter(j => segOf(j) === 'scheduled').length, sending: jobs.filter(j => segOf(j) === 'sending').length, done: jobs.filter(j => segOf(j) === 'done').length }
  useEffect(() => { if (counts.sending && !counts.scheduled) setSeg('sending') }, [counts.sending]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (openEditId) { const j = jobs.find(x => x.id === openEditId); if (j) setWizard({ job: j }); clearOpenEdit?.() } }, [openEditId, jobs]) // eslint-disable-line react-hooks/exhaustive-deps
  // leads selected on the board ("שליחה מרובה בוואטסאפ") open a new send with them already picked
  useEffect(() => { if (preselect?.length) { setWizard({ preselect }); clearPreselect?.() } }, [preselect]) // eslint-disable-line react-hooks/exhaustive-deps
  // keep a running send moving while this tab is open
  const active = jobs.some(j => j.status === 'sending' || (j.status === 'scheduled' && new Date(j.at).getTime() <= Date.now() && (j.respectQuiet === false || isSendWindow(cfg))))
  const busy = useRef(false)
  useEffect(() => {
    if (!active) return
    const iv = setInterval(async () => {
      if (busy.current || document.hidden) return
      busy.current = true
      try { await autoApi.post('auto-jobs-tick', {}); await loadJobs() } catch {} finally { busy.current = false }
    }, 30000)
    return () => clearInterval(iv)
  }, [active, loadJobs])
  const list = jobs.filter(j => segOf(j) === seg).sort((a, b) => seg === 'done' ? new Date(b.updatedAt || b.at) - new Date(a.updatedAt || a.at) : new Date(a.at) - new Date(b.at))
  const tplTitle = id => { const x = tpls.find(y => y.id === id); return x ? (isEn ? x.en_title || x.he_title : x.he_title) : id }

  const act = async (j, what) => {
    const st = jobState(j, cfg)
    try {
      if (what === 'cancel') { if (!await confirm({ title: t.cancelT, body: t.cancelB(st.total - st.done), confirmLabel: t.aCancel, cancelLabel: t.keep, tone: 'danger' })) return; await autoApi.post('auto-job-cancel', { id: j.id }) }
      if (what === 'stop') { if (!await confirm({ title: t.stopT, body: t.stopB(st.sent, st.total - st.done), confirmLabel: t.aStop, cancelLabel: t.keep, tone: 'danger' })) return; await autoApi.post('auto-job-cancel', { id: j.id }) }
      if (what === 'retry') { await autoApi.post('auto-job-retry', { id: j.id }); await autoApi.post('auto-jobs-tick', {}).catch(() => {}) }
      await loadJobs()
    } catch (e) { toast(`${t.error}: ${e.message}`, { tone: 'error' }) }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <ModeSwitch value={seg} onChange={setSeg} modes={['scheduled', 'sending', 'done']} icons={{}} colors={{ scheduled: T.brand, sending: T.amber, done: T.green }}
          labels={{ scheduled: `${t.segScheduled} · ${counts.scheduled}`, sending: `${t.segSending} · ${counts.sending}`, done: `${t.segDone} · ${counts.done}` }} label={t.newSend}/>
        <div style={{ flex: 1 }}/>
        <Button variant="solid" icon={<FaPlus size={11}/>} onClick={() => setWizard({})}>{t.newSend}</Button>
      </div>
      {jobsLoading && !jobs.length ? [0, 1, 2].map(i => <Skeleton key={i} h={96} r={14}/>) :
        !list.length ? <Card><EmptyState icon={FaBullhorn} title={t.emptyT} body={t.emptyB} action={<Button variant="solid" icon={<FaPlus size={11}/>} onClick={() => setWizard({})}>{t.newSend}</Button>}/></Card> :
        list.map(j => {
          const st = jobState(j, cfg)
          const nw = st.status === 'paused' ? nextSendWindow(cfg) : null
          const badge = { scheduled: [t.stScheduled, T.brand], sending: [t.stSending, T.amber], paused: [t.stPaused(nw ? whenText(nw, t, isEn) : '—'), T.amber], done: [t.stDone, T.green], doneErr: [t.stDoneErr, T.red], cancelled: [t.stCancelled, T.grey], failed: [t.stFailed, T.red] }[st.status] || [st.status, T.grey]
          const enCount = (j.recipients || []).filter(r => leadLang(leads.find(l => String(l.id) === String(r.leadId)) || {}) === 'en').length
          return (
            <Card key={j.id} pad={14} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span style={{ width: 32, height: 32, borderRadius: 10, background: T.brandSoft, color: T.brandText, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><FaBullhorn size={13}/></span>
                <b style={{ fontSize: 14, fontWeight: 700, flex: 1, minWidth: 140 }}>{j.name || tplTitle(j.templateId)}</b>
                <Badge color={badge[1]} textColor={badge[1] === T.amber ? T.amberText : badge[1] === T.red ? T.redText : undefined}>{st.status === 'paused' && <FaMoon size={9}/>}{badge[0]}</Badge>
              </div>
              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 12.5, color: T.text2 }}>
                <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><FaCalendarAlt size={11}/>{whenText(j.at, t, isEn)}</span>
                <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><FaUsers size={11}/>{t.recipients(st.total)}</span>
                <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>{t.paceLine(t.gapL(st.pace.gapSec), st.pace.dailyCap)}</span>
                {['scheduled', 'sending'].includes(j.status) && st.capped && <span style={{ color: T.amberText, fontWeight: 700 }}>{t.capWait}</span>}
                {['scheduled', 'sending'].includes(j.status) && !st.capped && st.nextAt && st.nextAt > Date.now() && st.status !== 'paused' && <span>{t.nextMsg(whenText(st.nextAt, t, isEn))}</span>}
                {st.repliedSkips > 0 && <span style={{ color: T.greenText || T.green }}>{t.skippedReplied(st.repliedSkips)}</span>}
                <span>HE {st.total - enCount} · EN {enCount}</span>
                {j.customText && <span style={{ color: T.amberText }}>✎</span>}
                {jobFiles(j).length > 0 && <span style={{ display: 'inline-flex', gap: 5, alignItems: 'center' }}><Icon name="paperclip" size={12}/>{t.filesN(jobFiles(j).length)}</span>}
              </div>
              {(st.done > 0 || j.status === 'sending') && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <ProgressBar done={st.sent} failed={st.failed} total={st.total} label={t.progress(st.sent, st.total)}/>
                  <div style={{ fontSize: 11.5, color: T.text3, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <span>{t.progress(st.sent, st.total)}</span>{!!st.failed && <span style={{ color: T.redText }}>{t.failedN(st.failed)}</span>}{!!st.skipped && <span>{t.removedN(st.skipped)}</span>}
                  </div>
                </div>
              )}
              {st.sent > 0 && <AbResults job={j} states={states} tpls={tpls} t={t} isEn={isEn}/>}
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                {j.status === 'scheduled' && <Button size="sm" variant="brand" icon={<FaPen size={9}/>} onClick={() => setWizard({ job: j })}>{t.aEdit}</Button>}
                {st.status === 'doneErr' && <Button size="sm" variant="soft-green" icon={<FaRedo size={9}/>} onClick={() => act(j, 'retry')}>{t.aRetry}</Button>}
                {j.status === 'scheduled' && <Button size="sm" variant="danger" icon={<FaBan size={9}/>} onClick={() => act(j, 'cancel')}>{t.aCancel}</Button>}
                {j.status === 'sending' && <Button size="sm" variant="danger" icon={<FaBan size={9}/>} onClick={() => act(j, 'stop')}>{t.aStop}</Button>}
                {j.status !== 'scheduled' && <Button size="sm" icon={<FaEye size={10}/>} onClick={() => setViewJob(j)}>{t.aView}</Button>}
                {j.status !== 'sending' && <Button size="sm" icon={<FaCopy size={10}/>} onClick={() => setWizard({ dup: j })}>{t.aDup}</Button>}
              </div>
            </Card>
          )
        })}

      {wizard && <Wizard t={t} lang={lang} cfg={cfg} tpls={tpls} leads={leads} states={states} stageName={stageName} init={wizard} pingActive={pingActive} onOpenSystem={onOpenSystem} toast={toast}
        onClose={() => setWizard(null)} onDone={async kind => { setWizard(null); setSeg(kind === 'now' ? 'sending' : 'scheduled'); await loadJobs() }}/>}
      {viewJob && (
        <Modal open onClose={() => setViewJob(null)} title={`${t.aView} · ${viewJob.name || tplTitle(viewJob.templateId)}`} width={560} dir={isEn ? 'ltr' : 'rtl'}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {(viewJob.recipients || []).map((r, i) => {
              const [lbl, c] = r.status === 'sent' ? [t.rSent, T.green] : r.status === 'failed' ? [t.rFailed, T.red] : r.status === 'skipped' ? [t.rSkipped, T.grey] : [t.rPending, T.brand]
              return (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 40, borderBottom: `1px solid ${T.divider}`, fontSize: 13 }}>
                  <b style={{ flex: 1 }}>{r.name || '—'}</b><bdi dir="ltr" style={{ color: T.text3, fontSize: 12 }}>…{String(r.phone || '').slice(-4)}</bdi>
                  <Badge color={c} textColor={c === T.red ? T.redText : undefined} title={r.error || undefined}>{lbl}</Badge>
                </div>
              )
            })}
          </div>
        </Modal>
      )}
    </div>
  )
}

// ── Wizard ─────────────────────────────────────────────────────────────────────
// Who wrote back after their message, per version (A/B) or for the single version — abResults() in lib/automations-shared.js
function AbResults({ job, states, tpls, t, isEn }) {
  const { rows, ready, leader, close } = abResults(job, states)
  const ab = rows.length > 1
  const title = id => { const x = tpls.find(y => y.id === id); return x ? (isEn ? x.en_title || x.he_title : x.he_title) : id }
  const pct = v => `${Math.round(v * 100)}%`
  const max = Math.max(0.0001, ...rows.map(r => r.rate))
  return (
    <div style={{ border: `1px solid ${T.line}`, borderRadius: 12, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <b style={{ fontSize: 13 }}>{ab ? t.abT : t.resT}</b>
      <div role="table" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div role="row" className="au-hide-m" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.6fr) repeat(4, minmax(56px,.5fr)) minmax(120px,1fr)', gap: 10, fontSize: 11.5, color: T.text3, fontWeight: 700 }}>
          <span role="columnheader"/>{[t.colSent, t.colReplied, t.colPos, t.colOut, t.colRate].map(h => <span key={h} role="columnheader">{h}</span>)}
        </div>
        {rows.map((r, i) => {
          const lead = ab && r.id === leader
          return (
            <div role="row" key={r.id} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.6fr) repeat(4, minmax(56px,.5fr)) minmax(120px,1fr)', gap: 10, alignItems: 'center', fontSize: 13, fontVariantNumeric: 'tabular-nums' }}>
              <span role="cell" style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                {ab && <span style={{ width: 22, height: 22, borderRadius: 6, flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 800, background: lead ? T.brand : T.s3, color: lead ? '#fff' : T.text2 }}>{'ABCD'[i]}</span>}
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 700 }}>{title(r.id)}</span>
                {lead && ready && <Badge color={T.green}>{t.leading}</Badge>}
              </span>
              <span role="cell">{r.sent}</span><span role="cell">{r.replied}</span><span role="cell">{r.positive}</span><span role="cell">{r.optOut}</span>
              <span role="cell" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span aria-hidden="true" style={{ flex: 1, height: 8, borderRadius: 4, background: T.s3, overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: `${(r.rate / max) * 100}%`, borderRadius: 4, background: lead ? T.brand : 'rgba(var(--brand-rgb),.45)' }}/></span>
                <b style={{ minWidth: 36, textAlign: 'end' }}>{pct(r.rate)}</b>
              </span>
            </div>
          )
        })}
      </div>
      {ab && <div style={{ fontSize: 12, color: T.text3 }}>{!ready ? t.tooEarly(AB_MIN_SAMPLE) : close ? t.winnerNote : ''}</div>}
    </div>
  )
}

function Wizard({ t, lang, cfg, tpls, leads, states, stageName, init, pingActive, onOpenSystem, toast, onClose, onDone }) {
  const isEn = lang === 'en'
  const dir = isEn ? 'ltr' : 'rtl'
  const confirm = useConfirm()
  const base = init.job || init.dup || null
  const editing = !!init.job
  const [step, setStep] = useState(editing ? 3 : 1)
  const [variants, setVariants] = useState(() => base?.templateIds?.length > 1 ? base.templateIds : base?.templateId ? [base.templateId] : [])
  const [abMode, setAbMode] = useState(base?.templateIds?.length > 1)
  const [pv, setPv] = useState(0)                 // which version the preview shows
  const [cat, setCat] = useState('all')
  const tplId = variants[0] || ''
  const setTplId = id => { setVariants([id]); setPv(0) }
  const toggleVariant = id => setVariants(v => {
    if (v.includes(id)) { const n = v.filter(x => x !== id); setPv(i => Math.min(i, Math.max(0, n.length - 1))); return n }
    if (v.length >= AB_MAX) return v
    setPv(v.length); return [...v, id]
  })
  const [tq, setTq] = useState('')
  const [custom, setCustom] = useState(!!base?.customText)
  const [ct, setCt] = useState(base?.customText || null)
  const [ctTab, setCtTab] = useState('he')
  const [stages, setStages] = useState(new Set())
  const [days, setDays] = useState(0)
  const [lng, setLng] = useState('all')
  const [skipGot, setSkipGot] = useState(!base)
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(() => new Set(init.preselect ? init.preselect.map(String) : (base?.recipients || []).map(r => String(r.leadId || r.phone))))
  const [touched, setTouched] = useState(!!base || !!init.preselect?.length)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [touchedFilters, setTouchedFilters] = useState(false)   // a board selection shows only those leads until a filter is used
  const [when, setWhen] = useState(editing ? 'later' : 'now')
  const d0 = new Date(editing ? base.at : Date.now() + 3600e3)
  const [date, setDate] = useState(dateStr(d0))
  const [time, setTime] = useState(timeStr(d0))
  const [inHours, setInHours] = useState(base ? base.respectQuiet !== false : true)
  const [gapSec, setGapSec] = useState(jobPace(base || {}).gapSec)
  const [dailyCap, setDailyCap] = useState(jobPace(base || {}).dailyCap)
  const [skipReplied, setSkipReplied] = useState(base ? base.skipReplied !== false : true)
  const [noReply, setNoReply] = useState(false)
  const [busy, setBusy] = useState(false)
  // files for every recipient (job.files) — the template's own come in by themselves until the office changes the list
  const [files, setFilesRaw] = useState(() => jobFiles(base || {}))
  const [filesTouched, setFilesTouched] = useState(!!base)
  const [filesNote, setFilesNote] = useState('')
  const setFiles = list => { setFilesTouched(true); setFilesNote(''); setFilesRaw(templateFiles({ files: list }).slice(0, JOB_FILES_MAX)) }
  const [noImage, setNoImage] = useState(base?.image === '')
  const [gallery, setGallery] = useState(false)
  const [lib, setLib] = useState(false)
  const [pIdx, setPIdx] = useState(0)
  const areaRef = useRef(null)
  const pickTemplate = x => {
    if (filesTouched) return
    const own = templateFiles(x)
    setFilesRaw(own); setFilesNote(own.length ? t.tplFilesIn(own.length) : '')
  }
  const tpl = tpls.find(x => x.id === tplId)
  const effTpl = tpl && custom && ct ? { ...tpl, he: ct.he || tpl.he, en: ct.en || ct.he || tpl.en } : tpl

  const rows = useMemo(() => leads.map(l => {
    const s = states[String(l.id)], phone = intlPhone(l.phone)
    return { l, id: String(l.id), phone, lang: leadLang(l), stage: l.leadStatus || 'new', optOut: !!s?.optOut, replied: !!s?.replied, noPhone: !phone || phone.length < 11, got: variants.some(id => !!s?.sent?.[`tpl:${id}`]) }
  }), [leads, states, variants])
  const preIds = init.preselect ? new Set(init.preselect.map(String)) : null
  const filtered = rows.filter(r => (preIds && !touchedFilters ? preIds.has(r.id) : stages.size ? stages.has(r.stage) : !['irrelevant', 'partner'].includes(r.stage)) && (!noReply || !r.replied) && (!days || !r.l.ts || Date.now() - r.l.ts <= days * 864e5) && (lng === 'all' || r.lang === lng)
    && (!q || `${r.l.name || ''} ${r.l.phone || ''} ${r.l.propTitle || ''}`.toLowerCase().includes(q.toLowerCase())))
  const eligible = filtered.filter(r => !r.optOut && !r.noPhone && !(skipGot && r.got))
  useEffect(() => { if (!touched) setSel(new Set(eligible.map(r => r.id))) }, [stages, days, lng, skipGot, q, tplId, noReply]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (stages.size || days || lng !== 'all' || noReply) setTouchedFilters(true) }, [stages, days, lng, noReply])
  const chosen = eligible.filter(r => sel.has(r.id))
  const exOpt = filtered.filter(r => r.optOut).length, exPhone = filtered.filter(r => r.noPhone && !r.optOut).length
  const stageCount = s => rows.filter(r => r.stage === s).length
  const firstLead = chosen[0]?.l
  const at = new Date(`${date}T${time}`)
  const atOk = when === 'now' || (at.getTime() > Date.now() - 60000)
  const startAt = when === 'later' && inHours ? nextSendWindow(cfg, at) : null
  const outside = when === 'later' && inHours && startAt && Math.abs(startAt - at) > 60000
  const dirty = !!(tplId || sel.size) && !editing

  const tryClose = async () => { if (dirty && !await confirm({ title: t.leaveT, body: t.leaveB, confirmLabel: t.leave, cancelLabel: t.keepEditing, tone: 'danger' })) return; onClose() }
  const quick = k => {
    const d = new Date()
    if (k === 'hour') d.setTime(d.getTime() + 3600e3)
    if (k === 'tmr') { d.setDate(d.getDate() + 1); d.setHours(10, 0, 0, 0) }
    if (k === 'sun') { d.setDate(d.getDate() + ((7 - d.getDay()) % 7 || 7)); d.setHours(10, 0, 0, 0) }
    setDate(dateStr(d)); setTime(timeStr(d)); setWhen('later')
  }
  const submit = async () => {
    if (!tpl || !chosen.length) return
    if (when === 'later' && !atOk) { toast(t.pastTime, { tone: 'warn' }); return }
    const job = {
      id: editing ? base.id : undefined, templateId: tpl.id,
      name: variants.length > 1 ? `A/B · ${variants.map(id => { const x = tpls.find(y => y.id === id); return x ? (isEn ? x.en_title || x.he_title : x.he_title) : id }).join(' / ')}`.slice(0, 80) : (isEn ? tpl.en_title || tpl.he_title : tpl.he_title),
      templateIds: variants.length > 1 ? variants : undefined,
      at: when === 'now' ? new Date().toISOString() : at.toISOString(), respectQuiet: inHours, gapSec, dailyCap, skipReplied,
      customText: variants.length === 1 && custom && ct && (ct.he || ct.en) ? ct : null,
      files, image: variants.length === 1 && noImage ? '' : undefined,
      recipients: abSplit(chosen.map(r => ({ leadId: r.id, phone: r.phone, name: r.l.name })), variants),
    }
    if (when === 'now' && !await confirm({ title: t.confirmNow(chosen.length), body: files.length ? `${t.confirmFiles(files.length)} ${t.pacing}` : t.pacing, confirmLabel: t.confirmBtn, cancelLabel: t.cancel })) return
    setBusy(true)
    try {
      await autoApi.post('auto-job', { job })
      if (when === 'now') { autoApi.post('auto-jobs-tick', {}).catch(() => {}); toast(t.startedToast(chosen.length)) }
      else toast(editing ? t.updated : t.scheduledToast(whenText(at, t, isEn)))
      await onDone(when)
    } catch (e) { toast(`${t.error}: ${e.message}`, { tone: 'error' }) } finally { setBusy(false) }
  }

  const Stepper = (
    <ol aria-label={t.stepOf(step)} style={{ display: 'flex', alignItems: 'center', gap: 8, listStyle: 'none', margin: 0, padding: 0 }} className="au-hide-m">
      {[t.step1, t.step2, t.step3].map((lbl, i) => {
        const n = i + 1, done = n < step, cur = n === step
        return (
          <li key={n} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {i > 0 && <span aria-hidden style={{ width: 24, height: 1, background: T.line2 }}/>}
            <button type="button" disabled={!done} onClick={() => done && setStep(n)} aria-current={cur ? 'step' : undefined}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', padding: 0, color: cur ? T.text : done ? T.text2 : T.text3, fontFamily: 'inherit', fontSize: 12.5, fontWeight: 700, cursor: done ? 'pointer' : 'default', minHeight: 0, minWidth: 0 }}>
              <span style={{ width: 24, height: 24, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 800, background: done ? T.green : cur ? T.brand : 'transparent', color: done || cur ? T.bg : T.text3, border: done || cur ? 'none' : `1px solid ${T.line2}` }}>{done ? <FaCheck size={10}/> : n}</span>{lbl}
            </button>
          </li>
        )
      })}
    </ol>
  )
  const tplsFiltered = tpls.filter(x => !tq || `${x.he_title} ${x.en_title} ${x.he}`.toLowerCase().includes(tq.toLowerCase()))
  const primary = step === 1 ? <Button variant="solid" disabled={!tpl || (abMode && variants.length < 2)} onClick={() => setStep(2)} icon={isEn ? <FaArrowRight size={10}/> : <FaArrowLeft size={10}/>}>{t.next}</Button>
    : step === 2 ? <Button variant="solid" disabled={!chosen.length} onClick={() => setStep(3)} icon={isEn ? <FaArrowRight size={10}/> : <FaArrowLeft size={10}/>}>{t.nextN(chosen.length)}</Button>
    : <Button variant="solid" loading={busy} disabled={!tpl || !chosen.length || !atOk} onClick={submit} icon={when === 'now' ? <FaPaperPlane size={11}/> : <FaCalendarAlt size={11}/>}>{editing ? t.ctaUpdate : when === 'now' ? t.ctaNow(chosen.length) : t.ctaSched(chosen.length, whenText(startAt || at, t, isEn))}</Button>

  return (
    <Modal open onClose={tryClose} xl closeOnBackdrop={false} dir={dir} label={editing ? t.wizEdit : t.wizTitle}>
      <div className="au" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '0 16px', height: 60, borderBottom: `1px solid ${T.line}`, flexShrink: 0 }}>
          <IconButton icon={<FaTimes/>} label="✕" size={36} onClick={tryClose}/>
          <b style={{ fontSize: 16, fontWeight: 800 }}>{editing ? t.wizEdit : t.wizTitle}</b>
          <div style={{ flex: 1 }}/>{Stepper}<span className="au-only-m" style={{ fontSize: 12, color: T.text3 }}>{t.stepOf(step)} · {[t.step1, t.step2, t.step3][step - 1]}</span>
        </div>

        <div className={step === 1 ? 'au-wiz-body' : undefined} style={{ flex: 1, overflow: step === 1 ? 'hidden' : 'auto', padding: 16, minHeight: 0 }}>
          {step === 1 && (
            <div className="au-wiz">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
                <div style={{ position: 'sticky', top: 0, zIndex: 1, background: T.s2, display: 'flex', flexDirection: 'column', gap: 8, paddingBottom: 6 }}>
                  <div style={{ position: 'relative' }}>
                    <FaSearch size={12} style={{ position: 'absolute', top: 12, insetInlineStart: 12, color: T.text3 }}/>
                    <input value={tq} onChange={e => setTq(e.target.value)} placeholder={t.search} aria-label={t.search} style={{ ...inputStyle, height: 36, paddingInlineStart: 32 }} data-autofocus/>
                  </div>
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    <FilterChip selected={cat === 'all'} count={tpls.length} onClick={() => setCat('all')}>{t.allCats}</FilterChip>
                    {CATEGORIES.map(c => { const n = tpls.filter(x => x.cat === c.id && !x.pid).length; return n ? <FilterChip key={c.id} selected={cat === c.id} count={n} onClick={() => setCat(c.id)}>{isEn ? c.en_short || c.en : c.short || c.he}</FilterChip> : null })}
                  </div>
                  <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, fontWeight: 700, cursor: 'pointer', padding: '8px 10px', borderRadius: 10, background: abMode ? T.brandSoft : T.s1, border: `1px solid ${abMode ? T.brand : T.s1Line}` }}>
                    <input type="checkbox" checked={abMode} onChange={e => { const on = e.target.checked; setAbMode(on); if (!on) { setVariants(v => v.slice(0, 1)); setPv(0) } else { setCustom(false) } }} style={{ appearance: 'auto', width: 18, height: 18, minHeight: 0 }}/>
                    {t.abMode}{abMode && <span style={{ fontWeight: 600, color: T.text3, marginInlineStart: 'auto' }}>{t.abPicked(variants.length, AB_MAX)}</span>}
                  </label>
                  {abMode && <div style={{ fontSize: 12, color: T.text3 }}>{t.abHint(AB_MAX)}</div>}
                </div>
                <div role="listbox" aria-label={t.chooseTpl} aria-multiselectable={abMode || undefined} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {tplsFiltered.filter(x => (tq || !x.pid || x.id === tplId) && (cat === 'all' || x.cat === cat)).map(x => {
                    const vi = variants.indexOf(x.id), on = vi >= 0, c = CATEGORIES.find(k => k.id === x.cat) || CATEGORIES[5]
                    const full = abMode && !on && variants.length >= AB_MAX
                    return (
                      <button key={x.id} type="button" role="option" aria-selected={on} disabled={full} onClick={() => { if (abMode) toggleVariant(x.id); else { setTplId(x.id); pickTemplate(x) } setCt(null); setCustom(false) }} onMouseEnter={() => { if (on) setPv(vi) }} className={on ? undefined : 'au-hov'}
                        style={{ minHeight: 48, display: 'flex', alignItems: 'center', gap: 10, padding: '0 12px', borderRadius: 9, border: 'none', borderInlineStart: `3px solid ${on ? T.brand : 'transparent'}`, background: on ? T.brandSoft : 'transparent', color: T.text, fontFamily: 'inherit', textAlign: 'start', cursor: full ? 'not-allowed' : 'pointer', opacity: full ? .45 : 1 }}>
                        {abMode ? <span aria-hidden="true" style={{ width: 26, height: 26, borderRadius: 7, flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12.5, fontWeight: 800, background: on ? T.brand : 'transparent', color: on ? '#fff' : T.text3, border: on ? 'none' : `1.5px solid ${T.line2}` }}>{on ? 'ABCD'[vi] : ''}</span>
                          : <CatTile cat={c.id} color={c.color} size={26} radius={7}/>}
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <span style={{ display: 'block', fontSize: 13.5, fontWeight: 700 }}>{isEn ? x.en_title || x.he_title : x.he_title}</span>
                          <span style={{ display: 'block', fontSize: 12, color: T.text3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{String((isEn ? x.en : x.he) || '').replace(/\[\[|\]\]/g, '').replace(/\n/g, ' ')}</span>
                        </span>
                        <Badge color={c.color}>{isEn ? c.en_short || c.en : c.short || c.he}</Badge>
                      </button>
                    )
                  })}
                </div>
              </div>
              <div className="au-wiz-side">
                {tpl ? (() => {
                  const vt = tpls.find(x => x.id === variants[Math.min(pv, variants.length - 1)]) || tpl
                  const showTpl = variants.length === 1 ? effTpl : vt
                  const many = chosen.length > 1, idx = Math.min(pIdx, Math.max(0, chosen.length - 1))
                  const sample = chosen[idx]?.l || { name: isEn ? 'Dana' : 'דנה' }
                  const pl = custom && variants.length === 1 ? ctTab : chosen[idx] ? leadLang(sample) : 'he'
                  const img = variants.length === 1 && noImage ? '' : templateImage(showTpl, asLead(sample))
                  const steps = jobSendSteps(renderTemplate(showTpl, asLead(sample), cfg, custom && variants.length === 1 ? ctTab : undefined), { image: img, files })
                  const tImg = variants.length === 1 ? templateImage(tpl) : ''
                  const insertVar = key => {
                    const el = areaRef.current, cur = ct?.[ctTab] || ''
                    const a = el ? el.selectionStart : cur.length, b = el ? el.selectionEnd : cur.length
                    setCt(c => ({ ...c, [ctTab]: `${cur.slice(0, a)}{${key}}${cur.slice(b)}` }))
                    setTimeout(() => { if (el) { el.focus(); el.setSelectionRange(a + key.length + 2, a + key.length + 2) } }, 0)
                  }
                  return <>
                    <div className="au-wiz-prev">
                    {variants.length > 1 && (
                      <div role="tablist" aria-label={t.abT} style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        {variants.map((id, i) => { const x = tpls.find(y => y.id === id); return (
                          <FilterChip key={id} selected={i === pv} onClick={() => setPv(i)}><b>{'ABCD'[i]}</b>&nbsp;{x ? (isEn ? x.en_title || x.he_title : x.he_title) : id}</FilterChip>
                        ) })}
                      </div>
                    )}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: T.text3 }}>
                      <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.previewFor(sample.name || '—')}{variants.length > 1 ? ` · ${'ABCD'[pv]}` : ''}{many ? ` · ${t.previewOf(idx + 1, chosen.length)}` : ''}</span>
                      {many && <>
                        <IconButton icon={<Icon name={isEn ? 'chevronLeft' : 'chevronRight'} size={15}/>} label={t.prevLead} size={28} disabled={idx === 0} onClick={() => setPIdx(idx - 1)}/>
                        <IconButton icon={<Icon name={isEn ? 'chevronRight' : 'chevronLeft'} size={15}/>} label={t.nextLead} size={28} disabled={idx >= chosen.length - 1} onClick={() => setPIdx(idx + 1)}/>
                      </>}
                    </div>
                    <PhonePreview steps={steps} lang={pl} fill/>
                    {steps.length > 1 && <div style={{ fontSize: 12, color: T.text3, textAlign: 'center' }}>{t.perLead(steps.length)}</div>}
                    </div>
                    <div className="au-wiz-edit">

                    <section className="au-bk" aria-label={t.msgT}>
                      <div className="au-bk-h">
                        <Icon name="pencil" size={15}/><b>{t.msgT}</b>
                        {custom && variants.length === 1 && <Badge color={T.amber} textColor={T.amberText}>{t.msgEdited}</Badge>}
                        <span style={{ flex: 1 }}/>
                        {variants.length === 1 && (custom
                          ? <Button size="sm" icon={<Icon name="undo" size={13}/>} onClick={() => { setCustom(false); setCt(null) }}>{t.msgReset}</Button>
                          : <Button size="sm" variant="brand" icon={<Icon name="pencil" size={13}/>} onClick={() => { setCustom(true); if (!ct) setCt({ he: tpl.he || '', en: tpl.en || '' }); setTimeout(() => areaRef.current?.focus(), 30) }}>{t.msgEdit}</Button>)}
                      </div>
                      {variants.length > 1 ? <div style={{ fontSize: 12.5, color: T.text3 }}>{t.abOneEdit}</div> : custom && ct ? (
                        <div className="au-in" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                          <div role="tablist" style={{ display: 'flex', gap: 4 }}>{['he', 'en'].map(l => <FilterChip key={l} selected={ctTab === l} onClick={() => setCtTab(l)}>{l === 'he' ? t.heTab : t.enTab}</FilterChip>)}</div>
                          <textarea ref={areaRef} value={ct[ctTab] || ''} onChange={e => setCt(c => ({ ...c, [ctTab]: e.target.value }))} dir={ctTab === 'he' ? 'rtl' : 'ltr'} lang={ctTab} rows={6} aria-label={t.msgT}
                            style={{ ...inputStyle, height: 'auto', minHeight: 132, padding: '10px 12px', lineHeight: 1.6, resize: 'vertical', fontSize: 14 }}/>
                          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
                            <span style={{ fontSize: 12, color: T.text3, marginInlineEnd: 2 }}>{t.msgVars}</span>
                            {Object.keys(t.vShort).map(k => { const v = VARIABLES.find(x => x.key === k); return v && <button key={k} type="button" className="au-var" title={isEn ? v.en : v.he} onClick={() => insertVar(k)}>{t.vShort[k]}</button> })}
                            <span style={{ flex: 1 }}/><span style={{ fontSize: 11.5, color: T.text3, fontVariantNumeric: 'tabular-nums' }}>{t.msgChars((ct[ctTab] || '').length)}</span>
                          </div>
                          <div style={{ fontSize: 12, color: T.text3 }}>{t.msgHint}</div>
                        </div>
                      ) : <div style={{ fontSize: 12.5, color: T.text3 }}>{t.msgHint}</div>}
                    </section>

                    <section className="au-bk" aria-label={t.filesT}>
                      <div className="au-bk-h"><Icon name="paperclip" size={15}/><b>{t.filesT}</b>{files.length > 0 && <Badge color={T.brand}>{t.filesN(files.length)}</Badge>}</div>
                      <div style={{ fontSize: 12, color: T.text3, lineHeight: 1.55 }}>{t.filesHint}</div>
                      {tImg && (
                        <label className="au-bk-row">
                          <img src={imageThumb(tImg, 80)} alt="" width={36} height={36} style={{ borderRadius: 7, objectFit: 'cover', flex: 'none' }}/>
                          <span style={{ flex: 1, minWidth: 0 }}><b style={{ display: 'block', fontSize: 13 }}>{t.tplImage}</b><span style={{ fontSize: 12, color: T.text3 }}>{noImage ? t.tplImageOff : t.tplImageOn}</span></span>
                          <input type="checkbox" checked={!noImage} onChange={e => setNoImage(!e.target.checked)} aria-label={t.tplImage} style={{ appearance: 'auto', width: 18, height: 18, minHeight: 0 }}/>
                        </label>
                      )}
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <Button size="sm" icon={<Icon name="image" size={14}/>} disabled={files.length >= JOB_FILES_MAX} onClick={() => setGallery(true)}>{t.fromGallery}</Button>
                        <Button size="sm" icon={<Icon name="folder" size={14}/>} disabled={files.length >= JOB_FILES_MAX} onClick={() => setLib(true)}>{t.fromTpls}</Button>
                      </div>
                      {filesNote && <div style={{ fontSize: 12, color: T.greenText || T.green }}>{filesNote}</div>}
                      <TemplateFilesField value={files} onChange={setFiles} lang={lang}/>
                    </section>
                    </div>
                  </>
                })() : <EmptyState compact icon={FaBullhorn} title={t.chooseTpl}/>}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="au-wiz2">
              <div>
                <button type="button" className="au-only-m" onClick={() => setFiltersOpen(o => !o)} aria-expanded={filtersOpen} style={{ width: '100%', minHeight: 44, alignItems: 'center', justifyContent: 'space-between', padding: '0 12px', borderRadius: 9, border: `1px solid ${T.line2}`, background: T.s1, color: T.text, fontFamily: 'inherit', fontWeight: 700, marginBottom: 10 }}>
                  {t.filters(stages.size + (days ? 1 : 0) + (lng !== 'all' ? 1 : 0))}{filtersOpen ? <FaChevronUp size={11}/> : <FaChevronDown size={11}/>}
                </button>
                <div className={filtersOpen ? undefined : 'au-hide-m'} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <Field label={t.fStage}><div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>{STAGES.map(s => <FilterChip key={s} selected={stages.has(s)} count={stageCount(s)} onClick={() => { setTouched(false); setStages(x => { const n = new Set(x); n.has(s) ? n.delete(s) : n.add(s); return n }) }}>{stageName(s)}</FilterChip>)}</div></Field>
                  <label title={t.noReplyHint} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, cursor: 'pointer', fontWeight: 700 }}><input type="checkbox" checked={noReply} onChange={e => { setTouched(false); setNoReply(e.target.checked) }} style={{ appearance: 'auto', width: 18, height: 18, minHeight: 0 }}/>{t.noReply} <span style={{ fontWeight: 400, color: T.text3 }}>({rows.filter(r => !r.replied && !r.optOut && !r.noPhone).length})</span></label>
                  <Field label={t.fJoined}><div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>{[7, 30, 90, 0].map(d => <FilterChip key={d} selected={days === d} onClick={() => { setTouched(false); setDays(d) }}>{d ? t.fDays(d) : t.fAny}</FilterChip>)}</div></Field>
                  <Field label={t.fLang}><div style={{ display: 'flex', gap: 5 }}>{[['all', t.fAny], ['he', t.fHe], ['en', t.fEn]].map(([k, l]) => <FilterChip key={k} selected={lng === k} onClick={() => { setTouched(false); setLng(k) }}>{l}</FilterChip>)}</div></Field>
                  <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, cursor: 'pointer' }}><input type="checkbox" checked={skipGot} onChange={e => { setTouched(false); setSkipGot(e.target.checked) }} style={{ appearance: 'auto', width: 18, height: 18, minHeight: 0 }}/>{t.skipGot}</label>
                  <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, color: T.text3 }}><input type="checkbox" checked disabled style={{ appearance: 'auto', width: 18, height: 18, minHeight: 0 }}/>{t.optoutLocked}</label>
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
                <div style={{ position: 'relative' }}>
                  <FaSearch size={12} style={{ position: 'absolute', top: 12, insetInlineStart: 12, color: T.text3 }}/>
                  <input value={q} onChange={e => setQ(e.target.value)} placeholder={t.leadSearch} aria-label={t.leadSearch} style={{ ...inputStyle, height: 36, paddingInlineStart: 32 }}/>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <b style={{ fontSize: 13, flex: 1 }} aria-live="polite">{t.selectedN(chosen.length)}</b>
                  <Button size="sm" onClick={() => { setTouched(true); setSel(new Set(eligible.map(r => r.id))) }}>{t.selectAll}</Button>
                  <Button size="sm" onClick={() => { setTouched(true); setSel(new Set()) }}>{t.clear}</Button>
                </div>
                {(exOpt + exPhone) > 0 && <div style={{ fontSize: 12, color: T.amberText, display: 'flex', gap: 6, alignItems: 'center' }}><FaExclamationTriangle size={11}/>{t.excluded(exOpt + exPhone, exOpt, exPhone)}</div>}
                <div style={{ border: `1px solid ${T.line}`, borderRadius: 12, overflow: 'auto', maxHeight: 'min(460px, 55dvh)' }}>
                  {filtered.map(r => {
                    const dis = r.optOut || r.noPhone || (skipGot && r.got)
                    const why = r.optOut ? t.optedOut : r.noPhone ? t.noPhone : skipGot && r.got ? t.gotIt : ''
                    return (
                      <label key={r.id} className="au-hov" style={{ minHeight: 44, display: 'flex', alignItems: 'center', gap: 10, padding: '0 12px', borderBottom: `1px solid ${T.divider}`, cursor: dis ? 'not-allowed' : 'pointer', opacity: dis ? .45 : 1 }}>
                        <input type="checkbox" disabled={dis} checked={!dis && sel.has(r.id)} onChange={() => { setTouched(true); setSel(s => { const n = new Set(s); n.has(r.id) ? n.delete(r.id) : n.add(r.id); return n }) }} style={{ appearance: 'auto', width: 18, height: 18, minHeight: 0, flexShrink: 0 }}/>
                        <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><b style={{ fontSize: 13.5 }}>{r.l.name || '—'}</b>{r.l.propTitle && <span style={{ color: T.text3, fontSize: 12 }}> · {r.l.propTitle}</span>}</span>
                        <Badge color={T.grey} textColor={T.text2}>{stageName(r.stage)}</Badge>
                        {r.replied && <Badge color={T.green}>{t.replied}</Badge>}
                        {r.lang === 'en' && <Badge color={T.brand}>EN</Badge>}
                        {why ? <span style={{ fontSize: 11, color: T.redText, whiteSpace: 'nowrap' }}>{why}</span> : <bdi dir="ltr" style={{ fontSize: 11.5, color: T.text3, fontVariantNumeric: 'tabular-nums' }}>…{r.phone.slice(-4)}</bdi>}
                      </label>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 760 }}>
              <div role="radiogroup" aria-label={t.step3} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
                {[['now', FaPaperPlane, t.whenNow, t.whenNowSub], ['later', FaCalendarAlt, t.whenSched, t.whenSchedSub]].map(([k, Ic, l, sub]) => (
                  <button key={k} type="button" role="radio" aria-checked={when === k} disabled={editing && k === 'now'} onClick={() => setWhen(k)}
                    style={{ minHeight: 64, padding: '10px 14px', borderRadius: 12, border: `1px solid ${when === k ? T.brand : T.s1Line}`, background: when === k ? T.brandSoft : T.s1, color: T.text, fontFamily: 'inherit', display: 'flex', gap: 12, alignItems: 'center', textAlign: 'start', cursor: 'pointer', opacity: editing && k === 'now' ? .4 : 1 }}>
                    <Ic size={16} color={when === k ? T.brand : T.text3}/><span><b style={{ fontSize: 14, display: 'block' }}>{l}</b><span style={{ fontSize: 12, color: T.text3 }}>{sub}</span></span>
                  </button>
                ))}
              </div>
              {when === 'later' && (
                <div className="au-in" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <Field label={`${t.date} · ${t.time}`} htmlFor="au-date">
                      <DateTimePicker id="au-date" value={date ? `${date}T${time || '10:00'}` : ''} format="local" lang={lang} min={dateStr(new Date())} clearable={false} label={t.date} style={{ minWidth: 260 }}
                        onChange={v => { if (!v) return; setDate(v.slice(0, 10)); setTime(v.slice(11, 16)) }}/>
                    </Field>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <FilterChip onClick={() => quick('hour')}>{t.qHour}</FilterChip><FilterChip onClick={() => quick('tmr')}>{t.qTomorrow}</FilterChip><FilterChip onClick={() => quick('sun')}>{t.qSunday}</FilterChip>
                  </div>
                  {!atOk && <div style={{ fontSize: 12.5, color: T.redText }}>{t.pastTime}</div>}
                  {outside && <div style={{ fontSize: 12.5, color: T.amberText, display: 'flex', gap: 6, alignItems: 'flex-start' }}><FaMoon size={11} style={{ marginTop: 3 }}/>{t.outsideWarn(whenText(startAt, t, isEn))}</div>}
                  {!pingActive && <div style={{ fontSize: 12.5, color: T.brandText, background: T.brandSoft, borderRadius: 9, padding: '8px 10px', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><FaInfoCircle/>{t.precision}<Button size="sm" variant="brand" onClick={onOpenSystem}>{t.setupPrecise}</Button></div>}
                </div>
              )}
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, cursor: 'pointer' }}><input type="checkbox" checked={inHours} onChange={e => setInHours(e.target.checked)} style={{ appearance: 'auto', width: 18, height: 18, minHeight: 0 }}/>{t.inHoursOnly}</label>
              {when === 'now' && inHours && !isSendWindow(cfg) && nextSendWindow(cfg) && <div style={{ fontSize: 12.5, color: T.amberText, display: 'flex', gap: 6, alignItems: 'flex-start' }}><FaMoon size={11} style={{ marginTop: 3 }}/>{t.outsideWarn(whenText(nextSendWindow(cfg), t, isEn))}</div>}
              <div style={{ border: `1px solid ${T.s1Line}`, borderRadius: 12, padding: 14, display: 'flex', flexDirection: 'column', gap: 12, background: T.s1 }}>
                <b style={{ fontSize: 14 }}>{t.paceT}</b>
                <Field label={t.paceGap}><div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>{PACE_GAPS.map(g => <FilterChip key={g} selected={gapSec === g} onClick={() => setGapSec(g)}>{t.gapL(g)}{g === DEFAULT_PACE.gapSec ? ` · ${t.recommended}` : ''}</FilterChip>)}</div></Field>
                <Field label={t.paceCap}><div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>{PACE_CAPS.map(c => <FilterChip key={c} selected={dailyCap === c} onClick={() => setDailyCap(c)}>{c}{c === DEFAULT_PACE.dailyCap ? ` · ${t.recommended}` : ''}</FilterChip>)}</div></Field>
                <div aria-live="polite" style={{ fontSize: 13, fontWeight: 700, color: T.text2 }}>{t.eta(chosen.length, paceEstimate(chosen.length, { gapSec, dailyCap }))}{variants.length > 1 ? ` · ${t.abSplitLine(chosen.length, variants.length)}` : ''}</div>
                <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, cursor: 'pointer' }}><input type="checkbox" checked={skipReplied} onChange={e => setSkipReplied(e.target.checked)} style={{ appearance: 'auto', width: 18, height: 18, minHeight: 0 }}/>{t.skipReplied}</label>
              </div>
              <div style={{ fontSize: 12.5, color: T.text2, background: T.brandSoft, borderRadius: 10, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                <b style={{ color: T.brandText, display: 'flex', gap: 6, alignItems: 'center' }}><FaInfoCircle/>{t.safeT}</b>
                <span>· {t.safe1}</span><span>· {t.safe2}</span><span>· {t.safe3}</span><span>· {t.safe4}</span>
              </div>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 16px calc(10px + env(safe-area-inset-bottom))', minHeight: 64, borderTop: `1px solid ${T.line}`, background: 'rgba(0,0,0,.18)', flexWrap: 'wrap' }}>
          {tpl && <span className="au-hide-m" style={{ fontSize: 12, fontWeight: 700, color: T.text2, padding: '4px 10px', borderRadius: 20, background: T.s3 }}>{t.summary(chosen.length, isEn ? tpl.en_title || tpl.he_title : tpl.he_title)}{files.length ? ` · ${t.filesN(files.length)}` : ''}</span>}
          <div style={{ flex: 1 }}/>
          {step > 1 && !(editing && step === 3 && false) && <Button onClick={() => setStep(s => s - 1)}>{t.back}</Button>}
          {primary}
        </div>
      </div>
      {gallery && <PhotoGalleryPicker open lang={lang} room={JOB_FILES_MAX - files.length} onClose={() => setGallery(false)}
        onAdd={(fs, links) => {
          setFiles([...files, ...fs])
          if (links && variants.length === 1 && tpl) { setCustom(true); setCt(c => { const cur = c || { he: tpl.he || '', en: tpl.en || '' }; return { ...cur, [ctTab]: `${(cur[ctTab] || '').trimEnd()}\n\n${links}` } }) }
          setGallery(false)
        }}/>}
      {lib && <TemplateFilesPicker t={t} isEn={isEn} tpls={tpls} have={files} room={JOB_FILES_MAX - files.length} onClose={() => setLib(false)} onAdd={fs => { setFiles([...files, ...fs]); setLib(false) }}/>}
    </Modal>
  )
}

// Files the office already uploaded to templates (a project's presentation, price list, plans…), grouped by template — a
// click adds them to the send without uploading them again
function TemplateFilesPicker({ t, isEn, tpls, have, room, onClose, onAdd }) {
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState([])
  const haveSet = new Set(have.map(f => f.url))
  const groups = tpls.map(x => ({ id: x.id, title: (isEn ? x.en_title || x.he_title : x.he_title) || x.id, project: x.project || '', files: templateFiles(x) }))
    .filter(g => g.files.length)
    .map(g => ({ ...g, files: g.files.filter(f => !q || `${f.name} ${g.title} ${g.project}`.toLowerCase().includes(q.toLowerCase())) }))
    .filter(g => g.files.length)
  const toggle = f => setPicked(p => p.some(x => x.url === f.url) ? p.filter(x => x.url !== f.url) : p.length >= room ? p : [...p, f])
  return (
    <Modal open onClose={onClose} title={t.libT} width={600} dir={isEn ? 'ltr' : 'rtl'}
      footer={<><Button onClick={onClose}>{t.cancel}</Button><Button variant="solid" disabled={!picked.length} onClick={() => onAdd(picked)}>{t.libAdd(picked.length)}</Button></>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ position: 'relative' }}>
          <FaSearch size={12} style={{ position: 'absolute', top: 12, insetInlineStart: 12, color: T.text3 }}/>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder={t.libSearch} aria-label={t.libSearch} style={{ ...inputStyle, height: 36, paddingInlineStart: 32 }} data-autofocus/>
        </div>
        {!groups.length ? <div style={{ fontSize: 13, color: T.text3, padding: '18px 4px', lineHeight: 1.6 }}>{t.libEmpty}</div> : groups.map(g => (
          <div key={g.id} style={{ border: `1px solid ${T.line}`, borderRadius: 12, overflow: 'hidden' }}>
            <div style={{ padding: '8px 12px', fontSize: 12.5, fontWeight: 700, color: T.text2, background: T.s1 }}>{g.title}{g.project ? <span style={{ fontWeight: 500, color: T.text3 }}> · {g.project}</span> : null}</div>
            {g.files.map(f => {
              const on = picked.some(x => x.url === f.url), dup = haveSet.has(f.url), kind = fileKind(f)
              return (
                <label key={f.url} className="au-lib-row" style={{ opacity: dup ? .5 : 1, cursor: dup ? 'default' : 'pointer' }}>
                  <input type="checkbox" checked={on || dup} disabled={dup} onChange={() => toggle(f)} style={{ appearance: 'auto', width: 18, height: 18, minHeight: 0, flex: 'none' }}/>
                  {kind === 'image' ? <img src={imageThumb(f.url, 80)} alt="" width={34} height={34} style={{ borderRadius: 7, objectFit: 'cover', flex: 'none' }}/>
                    : <span aria-hidden="true" style={{ width: 34, height: 34, borderRadius: 7, flex: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: T.s3, color: T.text2 }}><Icon name={kind === 'video' ? 'video' : 'file'} size={16}/></span>}
                  <span dir="auto" style={{ flex: 1, minWidth: 0, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><FileName name={f.name}/></span>
                </label>
              )
            })}
          </div>
        ))}
      </div>
    </Modal>
  )
}
