import { BIcon, Glyph, IconText } from './brandIcons.jsx'
import { adminToken } from './adminAuth.js'
// The Lead Center's conversation with one lead, in the chats tab's WhatsApp look (src/waShared.jsx): the real WhatsApp
// history of the lead's number (POST /api/meta/chat-history, conditional, re-read every 8 s while visible) merged with the
// Lead Center's own log (meta_messages), and a composer with the template library as one dropdown (rendered for this
// lead; welcome wordings first while nothing was sent — the box then starts with the automation's welcome and the first
// send counts as the welcome). The composer's height is dragged like an editor's panel (src/Splitter.jsx). Sends go
// through the parent (POST /api/meta/messages or /api/meta/lead-welcome), so the Lead Center keeps marking who got a message.
import { useState, useEffect, useRef, useMemo, useCallback, useLayoutEffect } from 'react'
import { WAText } from './waFormat.jsx'
import { DARK, LIGHT, DOODLE_DARK, DOODLE_LIGHT, normalizeGreenMsg, TickMark, LeadFormCard } from './waShared.jsx'
import { leadFormCard } from './lib/leadHistory.js'
import TemplateQuickEdit from './TemplateQuickEdit.jsx'
import { SaveTemplateButton, SaveTemplateNote } from './SaveTemplateButton.jsx'
import { useTemplateSave } from './lib/useTemplateSave.js'
import SaveFilesToTemplate from './SaveFilesToTemplate.jsx'
import { FORWARD_MAX_MSGS } from '../lib/wa-actions.js'
import Splitter, { SPLITTER_CSS } from './Splitter.jsx'
import { CATEGORIES, getTemplate, mergeConfig, stageCategory, leadProperty, renderTemplate } from '../lib/automations-shared.js'
import { projectGroups, projectSections, openingView, projectView, viewProject, templateMatches } from './lib/templateProjects.js'
import { messageToTemplate, savedWording } from '../lib/template-edit.js'
import ChatMsgMenu from './ChatMsgMenu.jsx'
import ChatForward from './ChatForward.jsx'
import { useSharedLeads } from './lib/leadsStore.js'
import { mergeConversation, templateOptions, sendErrorText } from './lib/leadConversation.js'
import { imageThumb } from './lib/templateImage.js'
import { Icon, CatTile } from './uiIcons.jsx'
import { useMsgLang } from './lib/msgLang.js'
import { insertBooking } from './lib/bookingLink.js'
import { useAttachments, useFileDrop, pasteFiles, DropOverlay, AttachTray } from './ChatAttachments.jsx'
import { CHAT_ACCEPT, sendFiles, sendGroupRequest, templateAttachments } from './lib/chatFiles.js'
import { onWaLive, waLiveUp, mergeLive } from './lib/waLive.js'
import { foldReactions } from './lib/waMerge.js'
import { setViewing } from './lib/waNotify.js'
import WaFace from './WaFace.jsx'
import ChatTemplatePicker, { useDesk } from './ChatTemplatePicker.jsx'
import PhotoGalleryPicker from './PhotoGalleryPicker.jsx'
import { MAX_FILES } from './lib/chatFiles.js'

const AUTH = { Authorization: `Bearer ${adminToken()}` }
const intl = raw => { const d = String(raw || '').replace(/\D/g, ''); return !d ? '' : d.startsWith('972') ? d : d.startsWith('0') ? '972' + d.slice(1) : d }
const DOCK_KEY = 'afik_lcv_dock_v1'

// The WhatsApp history of the chats opened in this session (Green's getChatHistory takes ~4 s): a lead opened again shows
// its conversation at once and is re-checked in the background (conditional: an unchanged chat answers an empty 304).
// Hovering a lead in the list prefetches it (prefetchHistory). Kept in sessionStorage, newest 30 chats.
const HIST_KEY = 'afik_lc_hist_v1', HIST_MAX = 30
const HIST = new Map(), inflight = new Map()
try { for (const [k, v] of Object.entries(JSON.parse(sessionStorage.getItem(HIST_KEY) || '{}'))) if (v?.list) HIST.set(k, v) } catch {}
let saveT = null
const saveHist = () => {
  clearTimeout(saveT)
  saveT = setTimeout(() => {
    try {
      const keep = [...HIST.entries()].sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).slice(0, HIST_MAX)
      sessionStorage.setItem(HIST_KEY, JSON.stringify(Object.fromEntries(keep)))
    } catch {}
  }, 400)
}
async function fetchHistory(phone) {
  if (inflight.has(phone)) return inflight.get(phone)
  const p = (async () => {
    const prev = HIST.get(phone)
    const r = await fetch('/api/meta/chat-history', { method: 'POST', headers: { 'Content-Type': 'application/json', ...AUTH, ...(prev?.etag ? { 'If-None-Match': prev.etag } : {}) }, body: JSON.stringify({ phone, count: 100 }), signal: AbortSignal.timeout(20000) })
    if (r.status === 304 && prev) { prev.at = Date.now(); saveHist(); return prev.list }
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    const data = await r.json()
    const list = (Array.isArray(data) ? data : []).map(normalizeGreenMsg).sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
    HIST.set(phone, { etag: r.headers.get('etag') || '', list, at: Date.now() }); saveHist()
    return list
  })().finally(() => inflight.delete(phone))
  inflight.set(phone, p)
  return p
}
// What our own table holds for the chat (POST chat-history {stored:true}, ~0.1 s): a chat not opened in this session paints
// at once, like WhatsApp, while Green's full history (~4 s) is read behind it
async function fetchStored(phone) {
  const r = await fetch('/api/meta/chat-history', { method: 'POST', headers: { 'Content-Type': 'application/json', ...AUTH }, body: JSON.stringify({ phone, count: 100, stored: true }), signal: AbortSignal.timeout(8000) })
  if (!r.ok) return []
  const data = await r.json().catch(() => [])
  return (Array.isArray(data) ? data : []).map(normalizeGreenMsg).sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
}
/** Warm a lead's conversation before it is opened (the list's hover); a chat read in the last minute is left alone */
export function prefetchHistory(rawPhone) {
  const phone = intl(rawPhone)
  if (!phone || Date.now() - (HIST.get(phone)?.at || 0) < 60000) return
  fetchHistory(phone).catch(() => {})
}

const TR = {
  he: {
    title: 'שיחת וואטסאפ', from: n => `מהוואטסאפ של המשרד${n ? ` · ${n}` : ''}`, refresh: 'רענון השיחה', card: 'כרטיס ליד — עדכון פרטים', gallery: 'גלריה', galleryTip: 'גלריית הנכסים: לבחור תמונות של נכסים מהאתר ולשלוח אותן', attach: 'צירוף', attachTip: 'צירוף קבצים: תמונות, סרטונים, PDF, Word, Excel (אפשר גם לגרור לכאן או להדביק)', book: 'קישור לשיחה', bookTip: 'הוספת קישור לעמוד קביעת השיחה עם אפיק הנחל', openChats: 'בצ׳אטים',
    loading: 'טוען את השיחה…', empty: 'עוד אין הודעות בשיחה הזו', emptyFirst: 'הודעת הפתיחה מוכנה למטה. אפשר לבחור נוסח אחר מהרשימה ולערוך לפני השליחה',
    histErr: 'לא הצלחנו לקרוא את ההיסטוריה מוואטסאפ, מוצגות ההודעות שנשלחו מכאן', retry: 'נסו שוב',
    quota: 'השליחה חסומה: המכסה החודשית של Green API נגמרה. אפשר לקרוא שיחות, אבל הודעות לא יוצאות עד שמשדרגים את התוכנית.', upgrade: 'לשדרוג',
    placeholder: 'כתבו הודעה…', send: 'שלח', sendWelcome: 'שלח הודעת פתיחה', sending: 'שולח…', noPhone: 'לליד הזה אין מספר טלפון, אי אפשר לשלוח הודעה',
    pick: 'בחירת תבנית…', editTpl: 'עריכת התבנית עצמה (לכל הלידים)', sent: 'נשלח', auto: 'באוטומציה', firstNote: 'הודעה ראשונה · תיחשב כהודעת הפתיחה',
    maximize: 'הגדלת השיחה למסך מלא', restore: 'חזרה לתצוגה הרגילה (Esc)', resizeDock: 'גררו למעלה או למטה לשינוי גודל תיבת הכתיבה (לחיצה כפולה מחזירה)',
    enterHint: 'Enter לשליחה · Shift+Enter לשורה חדשה', clear: 'ניקוי',
    templatesBtn: 'תבניות', quick: 'תשובות מוכנות', quickTip: 'תשובות מוכנות (או / בתחילת ההודעה)', search: 'חיפוש תבנית…', none: 'לא נמצאו תבניות',
    imgTitle: 'תמונה מהתבנית', imgHint: 'הטקסט יופיע מתחתיה', imgRemove: 'שליחה בלי התמונה',
    fromTpl: 'מתבנית', edited: 'נערך', editShort: 'עריכת התבנית', clearTip: 'ניקוי ההודעה', langHe: 'עברית', langEn: 'English',
    quickHint: '↑ ↓ לבחירה · Enter להכנסה · Esc לסגירה', count: n => `${n} תבניות`, lineOf: n => `קו המשרד ${n}`,
  },
  en: {
    title: 'WhatsApp conversation', from: n => `From the office WhatsApp${n ? ` · ${n}` : ''}`, refresh: 'Refresh the conversation', card: 'Lead card — update details', gallery: 'Gallery', galleryTip: 'Property gallery: pick photos of the properties on the site and send them', attach: 'Attach', attachTip: 'Attach files: photos, videos, PDF, Word, Excel (you can also drag them here or paste)', book: 'Booking link', bookTip: 'Add the link to book a call with Afik Hanahal', openChats: 'In chats',
    loading: 'Loading the conversation…', empty: 'No messages in this conversation yet', emptyFirst: 'The welcome message is ready below. Pick another wording from the list and edit it before sending',
    histErr: 'Couldn\'t read the WhatsApp history, showing the messages sent from here', retry: 'Try again',
    quota: 'Sending is blocked: the Green API monthly quota is used up. Conversations can be read, but nothing goes out until the plan is upgraded.', upgrade: 'Upgrade',
    placeholder: 'Write a message…', send: 'Send', sendWelcome: 'Send the welcome', sending: 'Sending…', noPhone: 'This lead has no phone number, nothing can be sent',
    pick: 'Pick a template…', editTpl: 'Edit the template itself (for every lead)', sent: 'sent', auto: 'automation', firstNote: 'First message · counts as the welcome',
    maximize: 'Expand the conversation', restore: 'Back to the normal view (Esc)', resizeDock: 'Drag up or down to resize the message box (double-click resets)',
    enterHint: 'Enter to send · Shift+Enter for a new line', clear: 'Clear',
    templatesBtn: 'Templates', quick: 'Quick replies', quickTip: 'Quick replies (or / at the start of a message)', search: 'Search templates…', none: 'No templates found',
    imgTitle: 'Picture from the template', imgHint: 'The text goes under it', imgRemove: 'Send without the picture',
    fromTpl: 'From template', edited: 'edited', editShort: 'Edit the template', clearTip: 'Clear the message', langHe: 'עברית', langEn: 'English',
    quickHint: '↑ ↓ to choose · Enter to insert · Esc to close', count: n => `${n} templates`, lineOf: n => `Office line ${n}`,
  },
}

// One read of the line's state per minute, shared by every lead opened in that time
let statusCache = { at: 0, data: null, p: null }
function useLineStatus() {
  const [st, setSt] = useState(statusCache.data)
  useEffect(() => {
    if (statusCache.data && Date.now() - statusCache.at < 60000) { setSt(statusCache.data); return }
    statusCache.p = statusCache.p || fetch('/api/meta/chat-status', { headers: AUTH, signal: AbortSignal.timeout(12000) })
      .then(r => r.json()).catch(() => ({ state: 'error' }))
      .then(d => { statusCache = { at: Date.now(), data: d, p: null }; return d })
    let live = true
    statusCache.p.then(d => { if (live) setSt(d) })
    return () => { live = false }
  }, [])
  return [st, d => { statusCache = { at: Date.now(), data: d, p: null }; setSt(d) }]
}

const fmtTime = ds => { try { return new Date(ds).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) } catch { return '' } }
function fmtDay(ds, lang) {
  const d = new Date(ds), tod = new Date(); tod.setHours(0, 0, 0, 0)
  const dm = new Date(d); dm.setHours(0, 0, 0, 0)
  const diff = Math.round((tod - dm) / 864e5)
  if (diff === 0) return lang === 'en' ? 'Today' : 'היום'
  if (diff === 1) return lang === 'en' ? 'Yesterday' : 'אתמול'
  return d.toLocaleDateString(lang === 'en' ? 'en-GB' : 'he-IL', { day: '2-digit', month: '2-digit', year: 'numeric' })
}
const readDock = () => { try { const v = Number(localStorage.getItem(DOCK_KEY)); return v > 0 ? v : null } catch { return null } }
const localPhone = p => { const d = String(p || '').replace(/\D/g, ''); const l = d.startsWith('972') ? '0' + d.slice(3) : d; return l.length === 10 ? `${l.slice(0, 3)}-${l.slice(3, 6)}-${l.slice(6)}` : l }
const initials = name => String(name || '').trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || '?'
// WhatsApp Web's own icon shapes (24px, currentColor)
const I = {
  refresh: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg>,
  expand: <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>,
  shrink: <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/></svg>,
  open: <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>,
  bolt: <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12z"/></svg>,
  pencil: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/></svg>,
  close: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>,
  send: <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M2 21l21-9L2 3v7l15 2-15 2z"/></svg>,
  search: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>,
}

const PAGE_MSGS = 60

export default function LeadConversation({ lead, tplLead, lang = 'he', isDark = true, localMsgs = [], needsWelcome = false, autoConfig = null, onAutoConfigSaved, onSend, onSendWelcome, onOpenChats, officePhone = '', compact = false, onActivity, maximized = false, onToggleMaximize, onOpenCard, unreadCount = 0, hideHeader = false }) {
  const t = TR[lang] || TR.he
  const WA = isDark ? DARK : LIGHT
  const formCard = useMemo(() => leadFormCard(lead, lang), [lead, lang])
  const phone = intl(lead?.phone)
  // this conversation is on screen: no alert card for its own messages (src/lib/waNotify.js)
  const viewKey = useRef('lc-' + Math.random().toString(36).slice(2))
  useEffect(() => { setViewing(viewKey.current, phone); return () => setViewing(viewKey.current, '') }, [phone])
  const [line, setLine] = useLineStatus()
  const quota = line?.quota?.blocked
  const [green, setGreen] = useState([])
  const [histState, setHistState] = useState('loading')   // loading | ok | error
  const [pending, setPending] = useState([])
  const [input, setInput] = useState('')
  const [tplId, setTplId] = useState('')                 // the template the box started from
  const [img, setImg] = useState('')                     // its picture (sent with the text as its caption; ✕ leaves it out)
  const att = useAttachments(lang)                       // files attached to the next message (src/ChatAttachments.jsx)
  const fileRef = useRef(null)
  const addFiles = list => { if (att.add(list)) { setImg(''); setTimeout(() => inputRef.current?.focus(), 30) } }
  const drop = useFileDrop(addFiles)
  const [tplLang, setTplLang] = useMsgLang(tplLead)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [cfgLocal, setCfgLocal] = useState(null)
  const [editTpl, setEditTpl] = useState(null)
  const [gallery, setGallery] = useState(false)          // the property photo gallery (src/PhotoGalleryPicker.jsx)
  const [saveFiles, setSaveFiles] = useState(false)   // "שמירה לתבנית" from the files tray (SaveFilesToTemplate)
  const [replyTo, setReplyTo] = useState(null)           // the message this one answers { id, text, isOut } (WhatsApp's quote)
  const [selMode, setSelMode] = useState(false)          // picking messages to forward
  const [selIds, setSelIds] = useState([])               // [{ id, text }]
  const [fwd, setFwd] = useState(null)                   // the forward window: [{ id, text }]
  const allLeads = useSharedLeads()
  const [dock, setDock] = useState(readDock)              // the composer's dragged height (null = fits its text)
  const [bigBox, setBigBox] = useState(false)             // "הגדלה": the text box takes most of the pane, to read / edit a long message
  const [quick, setQuick] = useState(false)               // the quick-replies window (⚡ or "/" at the start of the box)
  const desk = useDesk()                                  // a computer: the one templates window of every chat (ChatTemplatePicker), not this pane's
  const [qMax, setQMax] = useState(null)                  // its height: the whole conversation above the box (it was capped at 440 px — 3 templates)
  const [qWide, setQWide] = useState(false)               // wide enough for the list + the whole message next to it
  const [qq, setQq] = useState('')
  const [qActive, setQActive] = useState(0)
  const cfg = cfgLocal || autoConfig
  useEffect(() => { setCfgLocal(null) }, [autoConfig])
  const [shownN, setShownN] = useState(PAGE_MSGS), keepScroll = useRef(null)
  useEffect(() => { setShownN(PAGE_MSGS) }, [phone])   // another chat opens on its newest messages
  const rootRef = useRef(null), scrollRef = useRef(null), inputRef = useRef(null), dockRef = useRef(null), qListRef = useRef(null), qBtnRef = useRef(null)
  useLayoutEffect(() => {
    if (!quick || desk) return undefined
    // the whole pane above the message box — over the chat's header and the form card too (they come back on close)
    const fit = () => { const r = rootRef.current?.clientHeight || 0, d = dockRef.current?.offsetHeight || 0; setQMax(r ? Math.max(240, r - d - 12) : null); setQWide((rootRef.current?.clientWidth || 0) >= 720) }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [quick, desk])
  // the message box's room: everything from the top of the messages to the bottom of the pane, less ~3 lines of messages, so the
  // composer (its template line, picture, text and buttons) always fits — the text box shrinks first, never the buttons
  const [dockCap, setDockCap] = useState(null)
  useLayoutEffect(() => {
    const root = rootRef.current; if (!root || typeof ResizeObserver === 'undefined') return undefined
    const fit = () => {
      const sc = scrollRef.current; if (!sc) return
      const cap = Math.round(root.getBoundingClientRect().bottom - sc.getBoundingClientRect().top - 56)
      setDockCap(c => (Math.abs((c || 0) - cap) > 2 ? Math.max(150, cap) : c))
    }
    fit()
    const ro = new ResizeObserver(fit); ro.observe(root)
    return () => ro.disconnect()
  }, [])
  const nearBottom = useRef(true), inserted = useRef(''), prefilled = useRef(false)

  // ── the WhatsApp history (conditional: an unchanged chat answers an empty 304) ──
  const phoneRef = useRef(phone)
  phoneRef.current = phone
  const load = useCallback(async (quiet = false) => {
    if (!phone) { setHistState('ok'); return }
    const mine = () => phoneRef.current === phone   // another lead opened meanwhile: its answer isn't this chat's
    if (!quiet) setHistState(s => (s === 'ok' ? s : 'loading'))
    let full = false
    // not in this session's cache: our own table first (the chat shows in a blink), Green's full history replaces it
    if (!quiet && !HIST.has(phone)) {
      fetchStored(phone).then(list => {
        if (full || !list.length || !mine()) return
        setGreen(g => (g.length ? g : list)); setHistState('ok')
      }).catch(() => {})
    }
    try { const list = await fetchHistory(phone); full = true; if (mine()) { setGreen(list); setHistState('ok') } }
    catch { full = true; if (mine()) setHistState(s => (s === 'ok' ? s : 'error')) }
  }, [phone])
  useEffect(() => {
    // a chat seen in this session shows at once; the read below only refreshes it
    const cached = phone ? HIST.get(phone) : null
    setGreen(cached?.list || []); setPending([]); setError(''); setInput(''); setTplId(''); setImg(''); setHistState(cached ? 'ok' : 'loading')
    nearBottom.current = true; inserted.current = ''; prefilled.current = false
    load(!!cached)
    // live: Green delivers every message to us and the bus announces it (src/lib/waLive.js) — a reply shows in about a
    // second; the history is re-read every 8 s only while the bus is down, otherwise once a minute as a safety net
    const iv = setInterval(() => { if (!document.hidden && !waLiveUp()) load(true) }, 8000)
    const slow = setInterval(() => { if (!document.hidden && waLiveUp()) load(true) }, 180000)   // a safety net only: messages arrive live
    const off = onWaLive(items => {
      const mine = items.filter(m => m.phone === phone)
      if (!mine.length) return
      setGreen(g => {
        const next = mergeLive(g, mine, normalizeGreenMsg)
        if (next !== g) { const h = HIST.get(phone); if (h) { h.list = next; h.at = Date.now(); saveHist() } }
        return next
      })
      setHistState('ok')
    })
    return () => { clearInterval(iv); clearInterval(slow); off() }
  }, [load])

  const msgs = useMemo(() => mergeConversation(green, localMsgs, pending), [green, localMsgs, pending])
  const hasOut = msgs.some(m => m.direction === 'out' && !String(m.id).startsWith('opt-'))
  const first = !!phone && needsWelcome && !hasOut && histState !== 'loading'
  const firstOutAt = msgs.find(m => m.direction === 'out' && !String(m.id).startsWith('opt-'))?.created_at || null
  const onActivityRef = useRef(onActivity)
  useEffect(() => { onActivityRef.current = onActivity }, [onActivity])
  // the newest real message (not a reaction, not one still on its way) — the lead card's "קשר אחרון"
  const lastMsg = useMemo(() => { for (let i = msgs.length - 1; i >= 0; i--) { const m = msgs[i]; if (m.kind !== 'reactionMessage' && !String(m.id).startsWith('opt-')) return m } return null }, [msgs])
  const lastAt = lastMsg?.created_at || null, lastDir = lastMsg?.direction || null
  useEffect(() => { if (histState === 'ok') onActivityRef.current?.({ hasOut, firstOutAt, lastAt, lastDir }) }, [histState, hasOut, firstOutAt, lastAt, lastDir])

  // ── the template dropdown (rendered for this lead) ──
  const outTexts = useMemo(() => msgs.filter(m => m.direction === 'out').map(m => m.message), [msgs])
  const groups = useMemo(() => templateOptions(cfg, tplLead, tplLang, { outTexts, first, categories: CATEGORIES }), [cfg, tplLead, tplLang, outTexts, first])
  const byId = useMemo(() => Object.fromEntries(groups.flatMap(g => g.items).map(x => [x.id, x])), [groups])
  const byIdRef = useRef(byId); byIdRef.current = byId
  // "שמירת תבנית": the edited text in the box takes the template's place, one click, with undo
  const tplSave = useTemplateSave({ lang, onSaved: next => { setCfgLocal(next); onAutoConfigSaved?.(next) } })
  const clearTplSave = tplSave.clear
  useEffect(() => { clearTplSave() }, [phone, clearTplSave])
  const beforeSave = useRef(null)
  const boxLang = useRef(tplLang)   // the language the text in the box was put in with
  const markedOf = tpl => renderTemplate(tpl, tplLead || {}, cfg || undefined, boxLang.current, { keys: true })
  const saveTemplate = async () => {
    const text = input, id = tplId, prev = inserted.current
    const ok = await tplSave.save({ id, tplLang: boxLang.current, text, marked: markedOf(curTpl), lead: tplLead })
    if (ok) { beforeSave.current = { id, prev }; inserted.current = text }   // the box is the template's wording now, not "edited"
  }
  const undoTemplate = async () => {
    const b = beforeSave.current
    if (await tplSave.undo() && b && b.id === tplIdRef.current) inserted.current = b.prev
  }
  const tplIdRef = useRef(tplId); tplIdRef.current = tplId
  const tplLangRef = useRef(tplLang); tplLangRef.current = tplLang
  const putText = useCallback((text, id, image = '') => {
    // a template with files (a property's brochure, plans, photos) puts them in the tray, its picture first
    const extra = templateAttachments({ image, files: byIdRef.current[id]?.files })
    if (extra.length) att.addRemote(extra)
    setInput(text); setTplId(id || ''); setImg(extra.length ? '' : (image || '')); inserted.current = text; boxLang.current = tplLangRef.current
    setTimeout(() => { const el = inputRef.current; if (el) { el.focus(); el.setSelectionRange(text.length, text.length) } }, 30)
  }, [])
  // nothing sent yet: the box starts with the automation's welcome (once per lead; an emptied box stays empty)
  useEffect(() => {
    if (!first || prefilled.current || input) return
    const def = groups[0]?.items.find(x => x.isDefault) || groups[0]?.items[0]
    if (def) { prefilled.current = true; const extra = templateAttachments(def); if (extra.length) att.addRemote(extra); setInput(def.text); setTplId(def.id); setImg(extra.length ? '' : (def.image || '')); inserted.current = def.text; boxLang.current = tplLang }
  }, [first, groups, input])
  // switching the language re-renders a wording that wasn't edited
  useEffect(() => {
    if (tplId && byId[tplId] && input === inserted.current && input !== byId[tplId].text) { setInput(byId[tplId].text); inserted.current = byId[tplId].text; boxLang.current = tplLang }
  }, [tplLang]) // eslint-disable-line react-hooks/exhaustive-deps

  // keep the newest message in view (unless the reader scrolled up)
  useLayoutEffect(() => { const el = scrollRef.current; if (el && nearBottom.current) el.scrollTop = el.scrollHeight }, [msgs.length, histState, dock])
  const onScroll = () => {
    const el = scrollRef.current
    if (!el) return
    nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
    if (el.scrollTop < 120 && !keepScroll.current && msgs.length > shownN) acts.current.showEarlier()
  }

  // ── sending ──
  // `direct` = a template sent straight from the templates window ({ id, image, files }): the box and its tray stay as they are
  const send = async (text, direct = null) => {
    const msg = String(text || '').trim()
    const image = direct ? direct.image || '' : img
    if (direct ? direct.files?.length : att.items.length) return sendWithFiles(msg, direct)
    if ((!msg && !image) || busy || !phone) return false
    const id = `opt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    const asWelcome = first
    // like WhatsApp: the next message can go while this one is on its way — only the welcome (it decides "first") waits
    if (asWelcome) setBusy(true)
    setError(''); nearBottom.current = true
    setPending(p => [...p, { id, direction: 'out', message: image ? `📷 ${msg}`.trim() : msg, created_at: new Date().toISOString(), status: 'sending' }])
    const quoted = asWelcome || direct ? null : replyTo
    if (quoted) setReplyTo(null)
    const r = asWelcome ? await onSendWelcome?.(msg, (direct ? direct.id : tplId) || 'manual', { image }) : await onSend?.(msg, { image, ...(quoted ? { quotedMessageId: quoted.id } : {}) })
    if (!r?.ok && quoted) setReplyTo(cur => cur || quoted)
    if (asWelcome) setBusy(false)
    if (r?.ok) {
      // ✓ at once; the real bubble (✓✓, blue) arrives live through green-hook → waLive and takes this one's place.
      // Green's history is re-read only while the live feed is down.
      setPending(p => p.map(m => (m.id === id ? { ...m, status: 'sent' } : m)))
      if (line?.quota) setLine({ ...line, quota: null })   // a message went out: the plan isn't blocking any more
      if (!waLiveUp()) setTimeout(() => load(true), 1500)
      return true
    }
    setPending(p => p.filter(m => m.id !== id))
    if (r?.quota) setLine({ ...(line || {}), quota: { blocked: true, at: new Date().toISOString() } })
    setError(sendErrorText(r || {}, lang))
    return false
  }
  // files, like WhatsApp: the text goes as the first file's caption (the very first message — the welcome — goes as text
  // first, so it still counts as the welcome), then the rest; each file is a bubble of its own
  const sendWithFiles = async (msg, direct = null) => {
    if (busy || !phone) return false
    const files = direct ? direct.files : att.files, tray = !direct
    setBusy(true); setError(''); nearBottom.current = true
    const ids = files.map((f, i) => `opt-${Date.now()}-${i}`)
    const firstText = first && msg
    setPending(p => [...p, ...(firstText ? [{ id: `${ids[0]}-t`, direction: 'out', message: msg, created_at: new Date().toISOString(), status: 'sending' }] : []),
      ...files.map((f, i) => ({ id: ids[i], direction: 'out', message: `📎 ${f.name}${i === 0 && msg && !firstText ? `\n${msg}` : ''}`, created_at: new Date().toISOString(), status: 'sending' }))])
    if (firstText) {
      const w = await onSendWelcome?.(msg, (direct ? direct.id : tplId) || 'manual', {})
      if (!w?.ok) { setBusy(false); setPending(p => p.filter(m => !String(m.id).startsWith(ids[0].slice(0, -2)))); if (w?.quota) setLine({ ...(line || {}), quota: { blocked: true, at: new Date().toISOString() } }); setError(sendErrorText(w || {}, lang)); return false }
    }
    const q = !firstText && tray && replyTo ? replyTo.id : ''   // a reply quotes the first file
    if (q) setReplyTo(null)
    // all uploaded first (3 at a time), then one request sends them back to back — the photos land as one album
    const r = await sendFiles(files, firstText ? '' : msg, null, (i, st) => {
      if (tray) att.setStatus(i, st)
      if (st === 'sent') setPending(p => p.map(m => (m.id === ids[i] ? { ...m, status: 'sent' } : m)))
    }, { sendGroup: (items, caption) => sendGroupRequest(phone, items, caption, { quotedMessageId: q || undefined }) })
    setBusy(false)
    if (r.ok) { if (tray) att.clear(); if (line?.quota) setLine({ ...line, quota: null }); if (!waLiveUp()) setTimeout(() => load(true), 2500); return true }
    // what went out stays; the rest stays in the tray to try again
    setPending(p => p.filter(m => !ids.slice(r.sent).includes(m.id)))
    if (tray) {
      files.slice(0, r.sent).forEach((f, i) => att.remove(att.items[i].id))
      att.items.slice(r.sent).forEach((x, k) => att.setStatus(r.sent + k, ''))
    }
    if (r.quota) setLine({ ...(line || {}), quota: { blocked: true, at: new Date().toISOString() } })
    setError(sendErrorText(r, lang))
    return false
  }
  // ── reply / forward / react / select, like WhatsApp (src/ChatMsgMenu.jsx, src/ChatForward.jsx) ──
  const msgRef = m => ({ id: m.id, isOut: m.direction === 'out', text: String(m.message || '').trim() || (m.media?.name ? `📎 ${m.media.name}` : (lang === 'en' ? 'Attachment' : 'קובץ מצורף')) })
  const toggleSel = m => setSelIds(cur => cur.some(x => x.id === m.id) ? cur.filter(x => x.id !== m.id) : cur.length >= FORWARD_MAX_MSGS ? cur : [...cur, msgRef(m)])
  useEffect(() => { setReplyTo(null); setSelMode(false); setSelIds([]) }, [phone])
  const reactTo = async (m, emoji) => {
    if (!phone || !m?.id) return
    const id = `opt-r-${Date.now()}`
    setPending(p => [...p, { id, kind: 'reactionMessage', direction: 'out', message: emoji, reactedTo: m.id, created_at: new Date().toISOString(), status: 'sent' }])
    const r = await fetch('/api/meta/chat-react', { method: 'POST', headers: { 'Content-Type': 'application/json', get Authorization() { return `Bearer ${adminToken()}` } }, body: JSON.stringify({ phone, id: m.id, reaction: emoji }), signal: AbortSignal.timeout(20000) }).catch(() => null)
    if (!r?.ok) {
      const d = await r?.json().catch(() => ({})) || {}
      setPending(p => p.filter(x => x.id !== id))
      setError(sendErrorText({ error: d.error || (lang === 'en' ? 'The reaction was not sent' : 'התגובה לא נשלחה'), quota: d.quota }, lang))
    }
  }

  // the booking page link at the cursor, in the language of what is in the box (else the template language)
  const addBooking = () => {
    const el = inputRef.current
    const r = insertBooking(input, el?.selectionStart ?? input.length, el?.selectionEnd, tplLang, cfg?.vars?.bookingLink)
    setInput(r.text)
    setTimeout(() => { const x = inputRef.current; if (x) { x.focus(); x.setSelectionRange(r.cursor, r.cursor) } }, 20)
  }
  // the box clears the moment a text goes (like WhatsApp) and gets it back only if the send failed and nothing new was typed;
  // files and the welcome keep the box until they went out
  const submit = async () => {
    if (att.items.length || first) { if (await send(input)) { setInput(''); setTplId(''); setImg(''); inserted.current = '' } return }
    const was = { input, tplId, img }
    const p = send(input)
    if (!was.input.trim() && !was.img) return
    setInput(''); setTplId(''); setImg(''); inserted.current = ''
    if (!(await p)) { setInput(cur => cur || was.input); setTplId(cur => cur || was.tplId); setImg(cur => cur || was.img) }
  }

  // the box grows with its text while the composer has no dragged height
  useLayoutEffect(() => {
    const el = inputRef.current; if (!el) return
    // the whole message stays readable: the box grows with its text up to ~45 % of the pane (70 % with "הגדלה"), and a
    // message put in from a template opens at least 4 lines tall — a dragged composer height is a minimum, never a cap
    // (2026-12-17: a template with its picture left one line of text and pushed the buttons out of the card)
    const paneH = rootRef.current?.getBoundingClientRect().height || 600
    const max = Math.max(96, Math.round(paneH * (bigBox ? 0.7 : 0.45)))
    const long = tplId || input.length > 70 || input.includes('\n')
    el.style.height = 'auto'
    el.style.height = Math.min(max, Math.max(long ? 92 : 44, el.scrollHeight + 2)) + 'px'
    el.style.maxHeight = max + 'px'
  }, [input, dock, bigBox, tplId])

  // ── quick replies (WhatsApp Business style): search, sections, keyboard ──
  const qText = qq.trim().toLowerCase()
  // a button per category, in the pipeline's order; the window opens on the lead's stage ("מתעניין" → its templates,
  // a lead who never answered → "לא ענה"); the search looks through all of them
  const hasIn = msgs.some(m => m.direction === 'in')
  const stageCat = stageCategory(tplLead || {}, { hasOut, hasIn })
  const [qCat, setQCat] = useState('')
  // the ready answers of a property (pid) show in its project and in the search, never in the general categories
  const general = useMemo(() => groups.map(g => ({ ...g, items: g.items.filter(x => !x.pid) })).filter(g => g.items.length), [groups])
  const qCats = useMemo(() => general.map(g => ({ id: g.id, n: g.items.length, c: CATEGORIES.find(c => c.id === g.id) })), [general])
  // the projects that have templates (the lead's own first); the window opens on the lead's project when it has any
  const leadProj = leadProperty(tplLead || {})
  const qProjects = useMemo(() => projectGroups(groups.flatMap(g => g.items), leadProj), [groups, leadProj])
  const curCat = qCat || openingView({ groups: qProjects, stageCat, hasStage: qCats.some(c => c.id === stageCat) })
  const curProj = viewProject(curCat)
  const qSections = useMemo(() => {
    if (!qText && curProj) return projectSections(groups.flatMap(g => g.items), curProj, CATEGORIES, lang)
    if (!qText) return curCat === 'all' ? general : general.filter(g => g.id === curCat).map(g => ({ ...g, label: '' }))
    const hits = groups.flatMap(g => g.items).filter(x => templateMatches(x, qText))
    return hits.length ? [{ id: 'q', label: '', items: hits }] : []
  }, [groups, general, qText, curCat, curProj, lang])
  const qFlat = useMemo(() => qSections.flatMap(g => g.items), [qSections])
  useEffect(() => { setQActive(0); if (qListRef.current) qListRef.current.scrollTop = 0 }, [qText, tplLang, quick, curCat])
  useEffect(() => { qListRef.current?.querySelector(`[data-qi="${qActive}"]`)?.scrollIntoView({ block: 'nearest' }) }, [qActive])
  const openQuick = (q = '') => { setQq(q); setQCat(''); setQuick(true) }
  const closeQuick = (focusBox = true) => { setQuick(false); setQq(''); if (focusBox) setTimeout(() => inputRef.current?.focus(), 0) }
  const pickQuick = x => { if (!x) return; setQuick(false); setQq(''); putText(x.text, x.id, x.image) }
  const qKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); closeQuick() }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setQActive(i => Math.min(qFlat.length - 1, i + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setQActive(i => Math.max(0, i - 1)) }
    else if (e.key === 'Enter') { e.preventDefault(); pickQuick(qFlat[qActive]) }
  }
  useEffect(() => {
    if (!quick || desk) return
    const down = e => { if (!e.target.closest?.('.lcv-quick') && !qBtnRef.current?.contains(e.target)) setQuick(false) }
    window.addEventListener('mousedown', down)
    return () => window.removeEventListener('mousedown', down)
  }, [quick, desk])

  // ── messages (WhatsApp Web: a tail on the first bubble of a run, the time tucked into the last line) ──
  // Built only when the conversation changes (typing in the box — its state lives here — used to rebuild every bubble on every
  // letter), the newest PAGE_MSGS first and earlier ones in pages as the reader scrolls up. Handlers come through a ref.
  const acts = useRef({})
  const showEarlier = () => {
    const el = scrollRef.current
    if (el) keepScroll.current = { h: el.scrollHeight, top: el.scrollTop }
    setShownN(n => n + PAGE_MSGS * 2)
  }
  acts.current = { toggleSel, reactTo, msgRef, tplLead, showEarlier }
  useLayoutEffect(() => {
    const k = keepScroll.current, el = scrollRef.current
    if (!k || !el) return
    keepScroll.current = null
    el.scrollTop = el.scrollHeight - k.h + k.top
  }, [shownN])
  const leadName = lead?.name || ''
  const items = useMemo(() => {
    const items = []
    let lastDay = ''
    const all = foldReactions(msgs)   // reactions drawn on the message they react to, like WhatsApp
    const hidden = Math.max(0, all.length - shownN)
    const view = hidden ? all.slice(hidden) : all
    if (hidden) items.push(<div key="earlier" className="lcv-day" style={{ position: 'static' }}><button type="button" onClick={() => acts.current.showEarlier()} style={{ border: 'none', background: 'none', color: 'inherit', font: 'inherit', fontWeight: 600, cursor: 'pointer', padding: 0, minHeight: 0 }}>{lang === 'en' ? `Earlier messages (${hidden})` : `הודעות קודמות (${hidden})`}</button></div>)
    // "הודעות חדשות" line before the last `unreadCount` incoming messages (the inbox passes how many are waiting for us)
    let unreadFrom = -1
    if (unreadCount > 0) { let left = unreadCount; for (let k = view.length - 1; k >= 0 && left > 0; k--) if (view[k].direction !== 'out' && !view[k].orphan) { unreadFrom = k; left-- } }
    view.forEach((m, i) => {
      if (i === unreadFrom) items.push(<div key="unread" className="lcv-day lcv-new"><span>{lang === 'en' ? `${unreadCount} new message${unreadCount === 1 ? '' : 's'}` : (unreadCount === 1 ? 'הודעה חדשה' : `${unreadCount} הודעות חדשות`)}</span></div>)
      const day = new Date(m.created_at).toDateString()
      if (day !== lastDay) {
        lastDay = day
        items.push(<div key={`d-${day}`} className="lcv-day"><span>{fmtDay(m.created_at, lang)}</span></div>)
      }
      const out = m.direction === 'out'
      const prev = view[i - 1], next = view[i + 1]
      const firstOfRun = !prev || prev.direction !== m.direction || new Date(prev.created_at).toDateString() !== day || Math.abs(new Date(m.created_at) - new Date(prev.created_at)) > 60000
      const lastOfRun = !next || next.direction !== m.direction || Math.abs(new Date(next.created_at) - new Date(m.created_at)) > 60000
      const sending = String(m.id).startsWith('opt-') && m.status === 'sending'
      if (m.orphan) {
        items.push(<div key={m.id || i} className={`lcv-row ${out ? 'out' : 'in'}`} style={{ marginTop: 4 }}><span className="lcv-react-line">{out ? (lang === 'en' ? 'You reacted' : 'הגבתם') : (lang === 'en' ? 'Reaction' : 'תגובה')} <b>{m.message}</b> · {fmtTime(m.created_at)}</span></div>)
        return
      }
      const reacts = m.reactions || []
      const selectable = selMode && !String(m.id).startsWith('opt-') && !String(m.id).startsWith('log-')
      const selOn = selectable && selIds.some(x => x.id === m.id)
      items.push(
        <div key={m.id || i} className={`lcv-row ${out ? 'out' : 'in'}${selectable ? ' sel' : ''}${selOn ? ' on' : ''}`} style={{ marginTop: firstOfRun ? 8 : 2, marginBottom: (lastOfRun ? 2 : 0) + (reacts.length ? 16 : 0) }}
          {...(selectable ? { role: 'checkbox', 'aria-checked': selOn, tabIndex: 0, onClick: () => acts.current.toggleSel(m), onKeyDown: e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); acts.current.toggleSel(m) } } } : {})}>
          {selectable && <span className="lcv-selbox" aria-hidden="true">{selOn ? '✓' : ''}</span>}
          <div className={`lcv-b wa-bubble ${out ? 'out' : 'in'}${firstOfRun ? ' tail' : ''}`} style={{ opacity: sending ? .7 : 1, position: 'relative' }}>
            {!String(m.id).startsWith('opt-') && !selMode && <ChatMsgMenu text={m.message} isOut={out} WA={WA} lang={lang} bg={out ? WA.bubbleOut : WA.bubbleIn}
              {...(String(m.id).startsWith('log-') ? {} : {
                myReaction: reacts.find(r => r.dir === 'out')?.emoji || '',
                onReact: emo => acts.current.reactTo(m, emo),
                onReply: () => { setReplyTo(acts.current.msgRef(m)); setTimeout(() => inputRef.current?.focus(), 30) },
                onForward: () => setFwd([acts.current.msgRef(m)]),
                onSelect: () => { setSelMode(true); setSelIds([acts.current.msgRef(m)]) },
              })}
              onSaveTemplate={text => {
              const he = /[\u0590-\u05FF]/.test(text), body = messageToTemplate(text, acts.current.tplLead || {})
              setEditTpl({ tpl: { cat: 'personal', he: '', en: '', he_title: '', en_title: '', project: leadProperty(acts.current.tplLead || {}) || '' }, initial: he ? { he: body, en: '' } : { he: '', en: body }, lang: he ? 'he' : 'en', create: true })
            }}/>}
            {m.quoted && <div className="lcv-quote" style={{ borderInlineStartColor: m.quoted.out ? WA.green : '#53BDEB' }}>{m.quoted.text}</div>}
            {m.media && (m.kind === 'imageMessage' || m.kind === 'stickerMessage') && (m.media.url || m.media.thumb) && (
              <a href={m.media.url || undefined} target="_blank" rel="noreferrer" style={{ display: 'block', margin: '-3px -4px 4px' }}>
                <img src={m.media.url || m.media.thumb} alt="" loading="lazy" style={{ display: 'block', maxWidth: 280, width: '100%', borderRadius: 6 }}/>
              </a>
            )}
            {m.media?.url && m.kind === 'audioMessage' && <audio src={m.media.url} controls preload="none" style={{ display: 'block', width: 240, maxWidth: '100%', height: 34, margin: '2px 0 4px' }}/>}
            {m.media?.url && (m.kind === 'documentMessage' || m.kind === 'videoMessage') && <a href={m.media.url} target="_blank" rel="noreferrer" className="lcv-file"><BIcon name={m.kind === 'videoMessage' ? 'film' : 'doc'} size={15} style={{ display:'inline-block', verticalAlign:'-3px', marginInlineEnd:5 }}/>{m.media.name || (lang === 'en' ? 'Open' : 'פתיחה')}</a>}
            {m.location?.latitude && <a href={`https://maps.google.com/?q=${m.location.latitude},${m.location.longitude}`} target="_blank" rel="noreferrer" className="lcv-file"><BIcon name="pin" size={15} style={{ display:'inline-block', verticalAlign:'-3px', marginInlineEnd:5 }}/>{m.location.nameLocation || m.location.address || (lang === 'en' ? 'Location' : 'מיקום')}</a>}
            <div className={`lcv-txt${/\p{L}/u.test(m.message || '') ? '' : ' nb'}`}>{m.message ? <WAText text={m.message}/> : null}<span className={`lcv-sp${out ? ' o' : ''}`} aria-hidden="true"/></div>
            <span className="lcv-meta">
              <span>{fmtTime(m.created_at)}</span>
              {out && <TickMark status={sending ? 'sending' : (m.status || 'sent')} WA={WA} size={14}/>}
            </span>
            {reacts.length > 0 && (
              <span className={`lcv-reacts ${out ? 'o' : 'i'}`} aria-label={`${lang === 'en' ? 'Reactions' : 'תגובות'}: ${reacts.map(r => r.emoji).join(' ')}`}
                title={reacts.map(r => `${r.dir === 'out' ? (lang === 'en' ? 'You' : 'אתם') : (leadName || (lang === 'en' ? 'Contact' : 'איש קשר'))}: ${r.emoji}`).join('\n')}>
                {reacts.map(r => <span key={r.dir}>{r.emoji}</span>)}{reacts.length > 1 && <em>{reacts.length}</em>}
              </span>
            )}
          </div>
        </div>
      )
    })
    return items
  }, [msgs, unreadCount, lang, selMode, selIds, isDark, leadName, shownN]) // eslint-disable-line react-hooks/exhaustive-deps

  const dockMax = () => Math.max(140, (rootRef.current?.getBoundingClientRect().height || 600) - 180)
  const curTpl = tplId ? getTemplate(mergeConfig(cfg || {}), tplId) : null
  const tplEdited = !!(curTpl && input.trim() && input.trim() !== String(inserted.current || '').trim())
  const tplTitle = tplId && byId[tplId] ? byId[tplId].title : ''
  const canSend = !busy && (!!input.trim() || !!img || att.items.length > 0)
  const name = lead?.name || localPhone(lead?.phone) || ''
  const panel = isDark ? '#202C33' : '#F0F2F5'
  const icon = isDark ? '#AEBAC1' : '#54656F'
  const teal = isDark ? '#00A884' : '#008069'

  let qi = -1
  return (
    <div ref={rootRef} className="lcv" dir={lang === 'en' ? 'ltr' : 'rtl'} {...(phone ? drop.bind : {})} style={{ position: 'relative', display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, background: isDark ? '#0B141A' : '#EFEAE2', borderRadius: 'inherit', overflow: 'hidden' }}>
      <DropOverlay show={drop.dragging} lang={lang} WA={WA}/>
      <style>{SPLITTER_CSS + `
        .lcv{font-family:"Segoe UI",Helvetica,Rubik,Heebo,Arial,sans-serif;-webkit-font-smoothing:antialiased}
        .lcv button,.lcv input,.lcv textarea{font-family:inherit;min-height:0}
        .lcv :focus-visible{outline:2px solid ${WA.green};outline-offset:2px}
        .lcv-ib{width:40px;height:40px;border-radius:50%;border:none;background:transparent;color:${icon};display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;transition:background .15s}
        .lcv-ib:hover:not(:disabled){background:${isDark ? 'rgba(255,255,255,.08)' : 'rgba(11,20,26,.06)'}}
        .lcv-ib[aria-pressed=true],.lcv-ib[aria-expanded=true]{background:${isDark ? 'rgba(255,255,255,.1)' : 'rgba(11,20,26,.08)'};color:${teal}}
        .lcv-ib:disabled{opacity:.4;cursor:default}
        .lcv-day{display:flex;justify-content:center;margin:12px 0 6px;position:sticky;top:6px;z-index:2}
        .lcv-day.lcv-new span{background:#D9FDD3;color:#111B21;font-weight:600}
        html[data-admin-theme=dark] .lcv-day.lcv-new span{background:#005C4B;color:#E9EDEF}
        .lcv-day span{font-size:12.5px;color:${isDark ? '#8696A0' : '#54656F'};background:${isDark ? '#182229' : '#FFFFFF'};border-radius:7.5px;padding:5px 12px 6px;box-shadow:0 1px .5px rgba(11,20,26,.13);text-transform:none}
        .lcv-row{display:flex;padding:0 6%;direction:ltr}
        .lcv-row.out{justify-content:flex-end}
        .lcv-b{position:relative;direction:rtl;max-width:min(65%,560px);padding:6px 7px 8px 9px;border-radius:7.5px;font-size:14.2px;line-height:19px;color:${WA.bodyText};box-shadow:0 1px .5px rgba(11,20,26,.13);word-wrap:break-word;overflow-wrap:anywhere}
        .lcv-reacts{position:absolute;bottom:-17px;display:inline-flex;align-items:center;gap:1px;height:24px;padding:1px 6px;border-radius:12px;background:${isDark ? '#202C33' : '#FFFFFF'};border:1px solid ${isDark ? '#0B141A' : '#E9EDEF'};box-shadow:0 1px 3px rgba(11,20,26,.18);font-size:15px;line-height:1;direction:ltr;user-select:none}
        .lcv-reacts.o{right:10px}.lcv-reacts.i{left:10px}
        .lcv-reacts em{font-style:normal;font-size:11.5px;color:${WA.subText};margin-inline-start:3px}
        .lcv-react-line{font-size:12.5px;color:${WA.subText};background:${isDark ? 'rgba(255,255,255,.06)' : 'rgba(255,255,255,.85)'};border-radius:12px;padding:3px 10px;box-shadow:0 1px .5px rgba(0,0,0,.12)}
        .lcv-react-line b{font-size:16px;font-weight:400}
        .lcv-b.out{background:${isDark ? '#005C4B' : '#D9FDD3'}}
        .lcv-b.in{background:${isDark ? '#202C33' : '#FFFFFF'}}
        .lcv-b.tail.out{border-top-right-radius:0}
        .lcv-b.tail.in{border-top-left-radius:0}
        .lcv-b.tail::before{content:'';position:absolute;top:0;width:0;height:0;border-top:10px solid}
        .lcv-b.tail.out::before{right:-8px;border-top-color:${isDark ? '#005C4B' : '#D9FDD3'};border-right:8px solid transparent}
        .lcv-b.tail.in::before{left:-8px;border-top-color:${isDark ? '#202C33' : '#FFFFFF'};border-left:8px solid transparent}
        .lcv-txt{unicode-bidi:plaintext;text-align:right;white-space:pre-wrap}
        .lcv-txt.nb{unicode-bidi:normal}   /* no letters (an emoji, a number): keep the bubble's direction, so the time's spacer sits next to the time */
        .wa-bubble .wa-bub-btn{opacity:0;transition:opacity .12s}.wa-bubble:hover .wa-bub-btn,.wa-bub-btn[aria-expanded="true"],.wa-bub-btn:focus-visible{opacity:1}@media (hover:none){.wa-bubble .wa-bub-btn{opacity:.55}}.wa-bub-item:hover{background:rgba(127,127,127,.12)!important}
        .lcv-sp{display:inline-block;width:46px;height:1px;vertical-align:middle}
        .lcv-sp.o{width:66px}
        .lcv-meta{position:absolute;bottom:4px;left:7px;display:flex;align-items:center;gap:3px;direction:ltr;font-size:11px;color:${isDark ? 'rgba(233,237,239,.6)' : '#667781'};line-height:15px}
        .lcv-quote{border-inline-start:4px solid;background:${isDark ? 'rgba(0,0,0,.2)' : 'rgba(11,20,26,.05)'};border-radius:7.5px;padding:5px 9px;margin:-2px -4px 6px;font-size:13px;color:${WA.subText}}
        .lcv-file{display:block;font-size:13.5px;color:${teal};font-weight:600;margin-bottom:4px}
        .lcv-card{display:flex;flex-direction:column;background:${isDark ? '#2A3942' : '#FFFFFF'};border:1px solid ${isDark ? 'rgba(255,255,255,.08)' : 'rgba(11,20,26,.10)'};border-radius:14px;overflow:hidden;box-shadow:0 1px 2px rgba(11,20,26,.06);transition:border-color .15s,box-shadow .15s}
        .lcv-card:focus-within{border-color:${WA.green};box-shadow:0 0 0 3px rgba(0,168,132,.14)}
        .lcv-in{display:block;width:100%;resize:none;box-sizing:border-box;min-height:44px;padding:12px 14px 4px;border:none;background:transparent;color:${WA.bodyText};font-size:15px;line-height:20px;outline:none;unicode-bidi:plaintext}
        .lcv-in:focus,.lcv-in:focus-visible{outline:none!important;box-shadow:none!important}
        .lcv-in::placeholder{color:${isDark ? '#8696A0' : '#667781'}}
        .lcv-bar{display:flex;align-items:center;gap:6px;padding:4px 6px 6px;flex:none}
        .lcv-tplbtn{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 11px;border-radius:999px;border:1px solid ${isDark ? 'rgba(255,255,255,.12)' : 'rgba(11,20,26,.12)'};background:transparent;color:${WA.bodyText};font:inherit;font-size:12.5px;font-weight:600;cursor:pointer;flex:none;transition:border-color .15s,color .15s}
        .lcv-tplbtn:hover,.lcv-tplbtn[aria-expanded=true]{border-color:${WA.green};color:${WA.green}}
        .lcv-hint{margin-inline-start:auto;font-size:11.5px;color:${WA.subText};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
        .lcv-send{display:inline-flex;align-items:center;gap:8px;height:38px;padding:0 18px;border-radius:999px;border:none;background:${WA.green};color:#fff;font:inherit;font-size:13.5px;font-weight:700;white-space:nowrap;flex:none;cursor:pointer;box-shadow:0 2px 6px rgba(0,168,132,.32);transition:background .15s,opacity .15s}
        .lcv-send:disabled{opacity:.45;cursor:default;box-shadow:none}
        .lcv-reply{display:flex;align-items:center;gap:8px;padding:8px 8px 0}
        .lcv-row.sel{cursor:pointer;position:relative;padding-inline-start:40px;border-radius:6px}
        .lcv-row.sel.on{background:rgba(0,168,132,.14)}
        .lcv-selbox{position:absolute;inset-inline-start:10px;top:50%;transform:translateY(-50%);width:20px;height:20px;border-radius:5px;border:2px solid ${WA.subText};display:flex;align-items:center;justify-content:center;color:#fff;font-size:13px;font-weight:800}
        .lcv-row.sel.on .lcv-selbox{background:${WA.green};border-color:${WA.green}}
        .wa-bub-emo{transition:transform .12s}@media (hover:hover) and (pointer:fine){.wa-bub-emo:hover{transform:scale(1.22)}}
        .lcv-send:hover:not(:disabled){background:#019574}
        .lcv-send:focus-visible,.lcv-tplbtn:focus-visible{outline:2px solid ${WA.green};outline-offset:2px}
        @media (max-width:520px){.lcv-hint{display:none}.lcv-send{margin-inline-start:auto;padding:0 16px}.lcv-tplbtn{width:38px;height:38px;padding:0;justify-content:center;gap:0}.lcv-tplbtn span{display:none}.lcv-tplbtn svg{width:17px;height:17px}}
        .lcv-tpl{flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:6px 8px 6px 12px;border-bottom:1px solid ${isDark ? 'rgba(255,255,255,.07)' : 'rgba(11,20,26,.07)'};background:${isDark ? 'rgba(255,255,255,.03)' : '#F7F8FA'};font-size:12.5px;color:${WA.subText};min-width:0}
        .lcv-tpl b{color:${WA.bodyText};font-weight:600}
        [dir=rtl] .lcv-tpl{padding:6px 12px 6px 8px}
        .lcv-tpl b{color:${teal};font-weight:600}
        .lcv-seg{display:inline-flex;background:${isDark ? 'rgba(255,255,255,.06)' : 'rgba(11,20,26,.05)'};border-radius:999px;padding:2px;flex-shrink:0}
        .lcv-seg button{border:none;background:transparent;color:${WA.subText};font-size:12px;font-weight:600;border-radius:999px;padding:3px 10px;cursor:pointer}
        .lcv-seg button[aria-pressed=true]{background:${isDark ? '#2A3942' : '#FFFFFF'};color:${WA.bodyText};box-shadow:0 1px 2px rgba(11,20,26,.15)}
        .lcv-imgchip{flex:none;display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 4px 0 6px;border-radius:999px;background:${isDark ? 'rgba(255,255,255,.07)' : 'rgba(11,20,26,.06)'};color:${WA.bodyText};font-size:12px;font-weight:600;white-space:nowrap}
        .lcv-imgchip img{width:22px;height:22px;border-radius:50%;object-fit:cover}
        .lcv-imgchip button{all:unset;cursor:pointer;width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;border-radius:50%;opacity:.7}
        .lcv-imgchip button:hover{opacity:1;background:rgba(0,0,0,.08)}
        .lcv-imgchip button svg{width:12px;height:12px}
        @media (max-width:520px){.lcv-imgchip{font-size:0;gap:2px}}
        .lcv-img{flex:none;display:flex;align-items:center;gap:8px;margin:6px 8px 0;padding:3px 6px;border-radius:9px;font-size:12.5px;line-height:1.35;background:${isDark ? 'rgba(255,255,255,.05)' : 'rgba(11,20,26,.04)'};color:${WA.bodyText}}
        .lcv-img>img{border-radius:7px;object-fit:cover;flex:none}
        .lcv-quick{position:absolute;z-index:30;inset-inline:10px;bottom:calc(100% + 6px);max-height:70vh;display:flex;flex-direction:column;background:${isDark ? '#233138' : '#FFFFFF'};border-radius:10px;box-shadow:0 2px 5px rgba(11,20,26,.26),0 2px 10px rgba(11,20,26,.16);overflow:hidden;animation:lcvIn .14s ease-out}
        @keyframes lcvIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
        @media (prefers-reduced-motion:reduce){.lcv-quick{animation:none}}
        .lcv-qhead{display:flex;align-items:center;gap:8px;padding:10px 12px 8px;border-bottom:1px solid ${isDark ? 'rgba(134,150,160,.15)' : '#E9EDEF'}}
        .lcv-qsearch{flex:1;display:flex;align-items:center;gap:8px;background:${isDark ? '#202C33' : '#F0F2F5'};border-radius:8px;padding:0 12px;height:36px;color:${icon}}
        .lcv-qsearch input{flex:1;border:none;background:transparent;color:${WA.bodyText};font-size:14px;outline:none;min-width:0}
        .lcv-qcats{display:flex;flex-wrap:wrap;gap:5px;padding:7px 12px;border-bottom:1px solid ${isDark ? 'rgba(134,150,160,.15)' : '#E9EDEF'};scrollbar-width:thin;flex:none}
        .lcv-qcat{flex:none;display:inline-flex;align-items:center;gap:6px;height:27px;padding:0 10px;border-radius:999px;border:1px solid ${isDark ? 'rgba(134,150,160,.3)' : '#D1D7DB'};background:transparent;color:${WA.bodyText};font:inherit;font-size:12.5px;font-weight:500;cursor:pointer;min-height:0;min-width:0;white-space:nowrap;transition:background .12s,border-color .12s}
        .lcv-qcat:hover{border-color:${teal}}
        .lcv-qcat:focus-visible{outline:2px solid ${teal};outline-offset:2px}
        .lcv-qcat i{width:7px;height:7px;border-radius:50%;flex:none}
        .lcv-qlbl{flex:none;display:inline-flex;align-items:center;height:27px;font-size:11.5px;font-weight:700;color:${WA.subText}}
        .lcv-qprojs{padding-bottom:6px}
        .lcv-qcat .pn{display:inline-flex;align-items:center;justify-content:center;min-width:19px;height:17px;padding:0 5px;border-radius:999px;font-size:11px;font-weight:600;background:${isDark ? 'rgba(134,150,160,.18)' : '#F0F2F5'};color:inherit}
        .lcv-qcat[aria-pressed=true] .pn{background:rgba(255,255,255,.25)}
        .lcv-qcat .n{font-size:11.5px;opacity:.7}
        .lcv-qcat .st{font-size:10.5px;font-weight:600;padding:0 6px;border-radius:999px;line-height:16px;background:rgba(255,255,255,.25)}
        .lcv-qcat[aria-pressed=false] .st{background:${teal}1F;color:${teal}}
        .lcv-qbody{flex:1;min-height:0;display:flex}
        .lcv-qlist{overflow-y:auto;flex:1;min-width:0;min-height:0;padding-bottom:6px}
        .lcv-qprev{flex:1.15;min-width:0;display:flex;flex-direction:column;border-inline-start:1px solid ${isDark ? 'rgba(134,150,160,.15)' : '#E9EDEF'};background:${isDark ? '#0B141A' : '#EFEAE2'}}
        .lcv-qprev-h{display:flex;align-items:center;gap:8px;padding:10px 14px;font-size:13px;font-weight:600;color:${WA.bodyText};background:${isDark ? '#202C33' : '#F7F8FA'}}
        .lcv-qprev-h span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .lcv-qprev-b{flex:1;min-height:0;overflow-y:auto;padding:14px 16px}
        .lcv-qbubble{max-width:100%;background:${isDark ? '#005C4B' : '#D9FDD3'};color:${WA.bodyText};border-radius:8px 0 8px 8px;padding:8px 10px 9px;font-size:14.2px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere;box-shadow:0 1px .5px rgba(11,20,26,.13)}
        .lcv-qbubble img{display:block;width:100%;max-height:200px;object-fit:cover;border-radius:6px;margin-bottom:6px}
        .lcv-qprev-f{display:flex;gap:8px;padding:10px 14px;border-top:1px solid ${isDark ? 'rgba(134,150,160,.15)' : '#E9EDEF'};background:${isDark ? '#202C33' : '#F7F8FA'}}
        .lcv-qput{flex:1;height:38px;border:none;border-radius:999px;background:${teal};color:#fff;font:inherit;font-size:14px;font-weight:600;cursor:pointer;min-height:0}
        .lcv-qput:focus-visible{outline:2px solid ${teal};outline-offset:2px}
        .lcv-qsec{position:sticky;top:0;z-index:1;background:${isDark ? '#233138' : '#FFFFFF'};padding:12px 16px 6px;font-size:13px;font-weight:500;color:${teal}}
        .lcv-qi{display:flex;align-items:center;gap:10px;padding:8px 14px;cursor:pointer}
        .lcv-qi[aria-selected=true]{background:${isDark ? '#2A3942' : '#F5F6F6'}}
        .lcv-qi .t{display:flex;align-items:center;gap:6px;font-size:14.5px;color:${WA.bodyText};min-width:0}
        .lcv-qi .t span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .lcv-qi .p{font-size:13px;line-height:1.45;color:${WA.subText};overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;white-space:normal;margin-top:2px}
        .lcv-quick:not(.wide) .lcv-qi[aria-selected=true] .p{-webkit-line-clamp:6}
        .lcv-quick.wide .lcv-qi .p{-webkit-line-clamp:1}
        .lcv-quick.wide .lcv-qi>.lcv-ib{display:none}
        .lcv-badge{flex:none;font-size:11px;font-weight:600;border-radius:999px;padding:1px 8px;line-height:16px}
        .lcv-qfoot{display:flex;align-items:center;gap:8px;padding:5px 14px;border-top:1px solid ${isDark ? 'rgba(134,150,160,.15)' : '#E9EDEF'};font-size:12px;color:${WA.subText}}
      `}</style>

      {/* header: avatar, name, the office line; round icon buttons (the inbox draws its own: hideHeader) */}
      {!hideHeader && <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 12, height: compact ? 54 : 59, padding: '0 10px 0 16px', background: panel, borderInlineStart: 'none', boxShadow: `0 1px 0 ${isDark ? 'rgba(134,150,160,.15)' : '#E9EDEF'}`, zIndex: 3 }}>
        <WaFace phone={lead?.phone} lead={lead} name={name} size={40} lang={lang}>
          <div aria-hidden="true" style={{ width: 40, height: 40, borderRadius: '50%', flexShrink: 0, background: isDark ? '#6A7175' : '#DFE5E7', color: isDark ? '#E9EDEF' : '#54656F', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, fontWeight: 600 }}>{initials(lead?.name)}</div>
        </WaFace>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 16, color: WA.bodyText, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}><bdi>{name || t.title}</bdi></div>
          <div style={{ fontSize: 13, color: WA.subText, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {lead?.phone && <span dir="ltr">{localPhone(lead.phone)}</span>}{!compact && <>{lead?.phone ? ' · ' : ''}{t.from(officePhone)}</>}
          </div>
        </div>
        {onOpenCard && <button type="button" className="lcv-ib" onClick={onOpenCard} aria-label={t.card} title={t.card}><Icon name="personal" size={20} sw={1.8}/></button>}
        <button type="button" className="lcv-ib" onClick={() => load()} aria-label={t.refresh} title={t.refresh}>{I.refresh}</button>
        {onToggleMaximize && <button type="button" className="lcv-ib" onClick={onToggleMaximize} aria-pressed={maximized} aria-label={maximized ? t.restore : t.maximize} title={maximized ? t.restore : t.maximize}>{maximized ? I.shrink : I.expand}</button>}
        {onOpenChats && phone && !compact && <button type="button" className="lcv-ib" onClick={onOpenChats} aria-label={t.openChats} title={t.openChats}>{I.open}</button>}
      </div>}

      {quota && (
        <div role="alert" style={{ flexShrink: 0, display: 'flex', gap: 12, alignItems: 'center', padding: '10px 16px', background: isDark ? '#2B2717' : '#FFF8E1', color: isDark ? '#F5D27A' : '#7A5300', fontSize: 13, lineHeight: 1.45 }}>
          <span style={{ flex: 1 }}>{t.quota}</span>
          <a href="https://console.green-api.com" target="_blank" rel="noreferrer" style={{ flexShrink: 0, textDecoration: 'none', color: '#fff', background: teal, borderRadius: 999, padding: '6px 14px', fontWeight: 600, fontSize: 12.5 }}>{t.upgrade}</a>
        </div>
      )}

      {/* messages */}
      <div ref={scrollRef} onScroll={onScroll} style={{ flex: 1, minHeight: 80, overflowY: 'auto', overscrollBehavior: 'contain', padding: '6px 0 12px', backgroundImage: isDark ? DOODLE_DARK : DOODLE_LIGHT }}>
        <LeadFormCard card={formCard} WA={WA} isDark={isDark} lang={lang}/>
        {histState === 'error' && <div className="lcv-day" style={{ position: 'static' }}><span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>{t.histErr}<button type="button" onClick={() => load()} style={{ border: 'none', background: 'none', color: teal, fontWeight: 600, cursor: 'pointer', fontSize: 12.5 }}>{t.retry}</button></span></div>}
        {histState === 'loading' && !msgs.length && <div className="lcv-day" style={{ position: 'static', marginTop: 30 }}><span>{t.loading}</span></div>}
        {histState !== 'loading' && !msgs.length && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '28px 16px 12px' }}>
            <div style={{ maxWidth: 440, textAlign: 'center', background: isDark ? '#182229' : '#FFEECD', color: isDark ? '#FFD279' : '#54656F', borderRadius: 7.5, padding: '8px 14px', fontSize: 12.5, lineHeight: 1.5, boxShadow: '0 1px .5px rgba(11,20,26,.13)' }}>
              <div style={{ fontWeight: 600 }}>{phone ? t.empty : t.noPhone}</div>
              {first && <div style={{ marginTop: 3 }}>{t.emptyFirst}</div>}
            </div>
          </div>
        )}
        {items}
      </div>

      {/* composer: drag its top edge to make it taller or shorter */}
      {phone && (
        <Splitter axis="y" grows={-1} min={64} max={dockMax} label={t.resizeDock}
          get={() => dockRef.current?.getBoundingClientRect().height || 120}
          apply={v => { if (dockRef.current) dockRef.current.style.minHeight = `${v}px` }}
          commit={v => { setDock(v); try { localStorage.setItem(DOCK_KEY, String(v)) } catch {} }}
          reset={() => { if (dockRef.current) dockRef.current.style.minHeight = ''; setDock(null); try { localStorage.removeItem(DOCK_KEY) } catch {} }}/>
      )}
      <div ref={dockRef} style={{ position: 'relative', flexShrink: 0, minHeight: dock ? `min(${dock}px, 60%)` : undefined, maxHeight: dockCap || 'calc(100% - 92px)', display: 'flex', flexDirection: 'column', background: panel, padding: '8px 10px 10px' }}>
        {quick && phone && desk && (
          <ChatTemplatePicker WA={WA} lang={lang} lead={tplLead} msgs={msgs} autoConfig={cfg} initialQuery={qq}
            autoId={first ? groups[0]?.items.find(x => x.isDefault)?.id || '' : ''}
            onSend={(text, o) => send(text, o)} onInsert={(text, tpl) => { setQuick(false); setQq(''); putText(text, tpl.id, tpl.image) }}
            onEdit={(x, initial, l, fromChat) => { const tpl = getTemplate(mergeConfig(cfg || {}), x.id); if (tpl) setEditTpl({ tpl, initial, lang: l, fromChat }) }}
            onSaved={next => { setCfgLocal(next); onAutoConfigSaved?.(next) }}
            onClose={() => closeQuick()}/>
        )}
        {quick && phone && !desk && (
          <div className={`lcv-quick${qWide ? ' wide' : ''}`} role="dialog" aria-label={t.quick} onKeyDown={qKey} style={qMax ? { maxHeight: qMax, height: qMax } : undefined}>
            <div className="lcv-qhead">
              <label className="lcv-qsearch">{I.search}<input autoFocus value={qq} onChange={e => setQq(e.target.value)} placeholder={t.search} aria-label={t.search} aria-controls="lcv-qlist" aria-activedescendant={qFlat[qActive] ? `lcv-q-${qFlat[qActive].id}` : undefined}/></label>
              <div className="lcv-seg" role="group" aria-label="language">
                {['he', 'en'].map(l => <button key={l} type="button" aria-pressed={tplLang === l} title={'ההודעה תיכתב בשפה הזו · נשמר לאדם הזה, גם לאוטומציות'} onClick={() => setTplLang(l)}>{l === 'he' ? 'עברית' : 'English'}</button>)}
              </div>
              <button type="button" className="lcv-ib" style={{ width: 34, height: 34 }} onClick={() => closeQuick()} aria-label={lang === 'en' ? 'Close' : 'סגירה'}>{I.close}</button>
            </div>
            {qProjects.length > 0 && (
              <div className="lcv-qcats lcv-qprojs" role="group" aria-label={lang === 'en' ? 'Projects' : 'פרויקטים'}>
                <span className="lcv-qlbl">{lang === 'en' ? 'Projects' : 'פרויקטים'}</span>
                {qProjects.map(g => {
                  const id = projectView(g.name), on = !qText && curCat === id
                  return (
                    <button key={id} type="button" className="lcv-qcat" aria-pressed={on} onClick={() => { setQCat(id); setQq('') }}
                      title={lang === 'en' ? `Every template of ${g.name}` : `כל התבניות של ${g.name}`}
                      style={on ? { background: teal, borderColor: teal, color: '#fff' } : undefined}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 11l9-7 9 7v9H3z"/><path d="M9 20v-6h6v6"/></svg>
                      <bdi>{g.name}</bdi><span className="pn">{g.n}</span>
                      {g.mine && <span className="st">{lang === 'en' ? 'lead\'s' : 'של הליד'}</span>}
                    </button>
                  )
                })}
              </div>
            )}
            <div className="lcv-qcats" role="group" aria-label={lang === 'en' ? 'Categories' : 'קטגוריות'}>
              {[...qCats, { id: 'all', n: qCats.reduce((a, c) => a + c.n, 0) }].map(c => {
                const on = !qText && curCat === c.id
                const label = c.id === 'all' ? (lang === 'en' ? 'All' : 'הכל') : c.c ? (lang === 'en' ? c.c.en_short : c.c.short) : c.id
                return (
                  <button key={c.id} type="button" className="lcv-qcat" aria-pressed={on} onClick={() => { setQCat(c.id); setQq('') }}
                    title={c.id === stageCat ? (lang === 'en' ? 'Fits the lead\'s stage' : 'מתאים לשלב של הליד') : undefined}
                    style={on ? { background: c.c?.color || teal, borderColor: c.c?.color || teal, color: '#fff' } : undefined}>
                    {c.c && <i style={{ background: on ? '#fff' : c.c.color }}/>}{label}<span className="n">{c.n}</span>
                    {c.id === stageCat && <span className="st">{lang === 'en' ? 'stage' : 'השלב'}</span>}
                  </button>
                )
              })}
            </div>
            <div className="lcv-qbody">
            <div className="lcv-qlist" id="lcv-qlist" role="listbox" ref={qListRef} aria-label={t.quick}>
              {!qFlat.length && <div style={{ padding: 22, textAlign: 'center', color: WA.subText, fontSize: 13.5 }}>{t.none}</div>}
              {qSections.map(g => (
                <div key={g.id} role="group" aria-label={g.label || undefined}>
                  {g.label && <div className="lcv-qsec">{g.label}</div>}
                  {g.items.map(x => {
                    qi += 1
                    const idx = qi
                    return (
                      <div key={g.id + x.id} id={`lcv-q-${x.id}`} data-qi={idx} role="option" aria-selected={idx === qActive} className="lcv-qi"
                        onMouseEnter={() => setQActive(idx)} onMouseDown={e => e.preventDefault()} onClick={() => pickQuick(x)}>
                        {x.image ? <img src={imageThumb(x.image, 80)} alt="" width={36} height={36} style={{ flex: 'none', borderRadius: 9, objectFit: 'cover' }}/> : <CatTile cat={x.cat} color={CATEGORIES.find(c => c.id === x.cat)?.color} size={36}/>}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="t"><span>{x.title}</span>
                            {x.isDefault && first && <span className="lcv-badge" style={{ color: teal, background: teal + '1F', display: 'inline-flex', alignItems: 'center', gap: 3 }}><Icon name="star" size={10} sw={2.4}/>{t.auto}</span>}
                            {x.sent && <span className="lcv-badge" style={{ color: WA.subText, background: isDark ? 'rgba(255,255,255,.07)' : 'rgba(11,20,26,.06)' }}>{t.sent} ✓</span>}
                          </div>
                          <div className="p">{x.text.replace(/\n+/g, ' · ')}</div>
                        </div>
                        <button type="button" className="lcv-ib" style={{ width: 32, height: 32, visibility: idx === qActive ? 'visible' : 'hidden' }} aria-label={`${t.editTpl}: ${x.title}`} title={t.editTpl}
                          onClick={e => { e.stopPropagation(); const tpl = getTemplate(mergeConfig(cfg || {}), x.id); if (tpl) { setQuick(false); setEditTpl({ tpl, initial: null, lang: tplLang, fromChat: false }) } }}>{I.pencil}</button>
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
            {/* wide: the whole message of the template under the pointer / arrows, as it will look in WhatsApp */}
            {qWide && qFlat[qActive] && (() => { const x = qFlat[qActive]; return (
              <div className="lcv-qprev" aria-live="polite">
                <div className="lcv-qprev-h"><span>{x.title}</span>
                  <button type="button" className="lcv-ib" style={{ width: 32, height: 32 }} aria-label={`${t.editTpl}: ${x.title}`} title={t.editTpl}
                    onClick={() => { const tpl = getTemplate(mergeConfig(cfg || {}), x.id); if (tpl) { setQuick(false); setEditTpl({ tpl, initial: null, lang: tplLang, fromChat: false }) } }}>{I.pencil}</button>
                </div>
                <div className="lcv-qprev-b"><div className="lcv-qbubble">{x.image && <img src={imageThumb(x.image, 600)} alt=""/>}<WAText text={x.text}/></div></div>
                <div className="lcv-qprev-f"><button type="button" className="lcv-qput" onMouseDown={e => e.preventDefault()} onClick={() => pickQuick(x)}>{lang === 'en' ? 'Put in the box' : 'הכנסה לתיבה'}</button></div>
              </div>
            ) })()}
            </div>
            <div className="lcv-qfoot"><span>{t.count(qFlat.length)}</span>{qWide && <span style={{ marginInlineStart: 'auto' }}>{t.quickHint}</span>}</div>
          </div>
        )}

        <SaveTemplateNote lang={lang} state={tplSave.state} onUndo={undoTemplate} color={teal} errorColor={isDark ? '#F15C6D' : '#C2283E'} style={{ margin: '0 6px 6px' }}/>
        {error && <div role="alert" style={{ fontSize: 13, color: isDark ? '#F15C6D' : '#C2283E', fontWeight: 500, margin: '0 4px 6px', lineHeight: 1.45 }}>{error}</div>}
        {phone && selMode ? (
          <div className="lcv-card" role="toolbar" aria-label={lang === 'en' ? 'Selected messages' : 'הודעות שנבחרו'} style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 10, padding: '10px 12px' }}>
            <button type="button" className="lcv-ib" onClick={() => { setSelMode(false); setSelIds([]) }} aria-label={lang === 'en' ? 'Cancel' : 'ביטול'}>{I.close}</button>
            <b style={{ flex: 1, fontSize: 13.5 }}>{lang === 'en' ? `${selIds.length} selected` : `${selIds.length} נבחרו`}<span style={{ fontWeight: 400, fontSize: 12, color: WA.subText, marginInlineStart: 8 }}>{lang === 'en' ? `up to ${FORWARD_MAX_MSGS}` : `עד ${FORWARD_MAX_MSGS}`}</span></b>
            <button type="button" className="lcv-send is-label" disabled={!selIds.length} onClick={() => { const order = new Map(msgs.map((x, k) => [x.id, k])); setFwd([...selIds].sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))) }}>{lang === 'en' ? 'Forward' : 'העברה'}</button>
          </div>
        ) : phone ? (
          <div className="lcv-card" style={{ flex: dock || bigBox ? '1 1 auto' : '0 1 auto', minHeight: 0 }}>
            {replyTo && (
              <div className="lcv-reply">
                <div style={{ flex: 1, minWidth: 0, borderInlineStart: `4px solid ${replyTo.isOut ? WA.green : '#53BDEB'}`, background: isDark ? 'rgba(0,0,0,.22)' : 'rgba(0,0,0,.05)', borderRadius: 7, padding: '5px 10px' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: replyTo.isOut ? WA.green : '#53BDEB' }}>{replyTo.isOut ? (lang === 'en' ? 'You' : 'אתם') : (lead?.name || (lang === 'en' ? 'Contact' : 'איש קשר'))}</div>
                  <div dir="auto" style={{ fontSize: 12.5, color: WA.subText, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{replyTo.text}</div>
                </div>
                <button type="button" className="lcv-ib" style={{ width: 30, height: 30 }} onClick={() => setReplyTo(null)} aria-label={lang === 'en' ? 'Cancel the reply' : 'ביטול התשובה'}>{I.close}</button>
              </div>
            )}
            {(tplTitle || first) && (
              <div className="lcv-tpl">
                <Icon name="file" size={14}/>
                <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {tplTitle ? <>{t.fromTpl} · <b>{tplTitle}</b>{tplEdited ? ` · ${t.edited}` : ''}</> : null}
                  {first && <>{tplTitle ? ' · ' : ''}<b style={{ color: teal }}>{t.firstNote}</b></>}
                </span>
                {!tplEdited && <div className="lcv-seg" role="group" aria-label="language">
                  {['he', 'en'].map(l => <button key={l} type="button" aria-pressed={tplLang === l} title={'ההודעה תיכתב בשפה הזו · נשמר לאדם הזה, גם לאוטומציות'} onClick={() => setTplLang(l)}>{l === 'he' ? 'עברית' : 'English'}</button>)}
                </div>}
                {tplEdited && <SaveTemplateButton lang={lang} busy={tplSave.state.phase === 'saving'} onClick={saveTemplate} color={teal}/>}
                {img && (
                  <span className="lcv-imgchip" title={t.imgHint}>
                    <img src={imageThumb(img, 48)} alt="" width={22} height={22}/>{t.imgTitle}
                    <button type="button" onClick={() => setImg('')} aria-label={t.imgRemove} title={t.imgRemove}>{I.close}</button>
                  </span>
                )}
                {curTpl && <button type="button" className="lcv-ib" style={{ width: 30, height: 30 }} onClick={() => setEditTpl({ tpl: curTpl, initial: tplEdited ? { [boxLang.current]: savedWording(curTpl, boxLang.current, input, markedOf(curTpl), tplLead || {}) } : null, lang: tplEdited ? boxLang.current : tplLang, fromChat: tplEdited })} aria-label={t.editTpl} title={t.editTpl}>{I.pencil}</button>}
                {input && <button type="button" className="lcv-ib" style={{ width: 30, height: 30 }} onClick={() => { setInput(''); setTplId(''); setImg(''); inserted.current = ''; inputRef.current?.focus() }} aria-label={t.clearTip} title={t.clearTip}>{I.close}</button>}
              </div>
            )}
            {img && !(tplTitle || first) && (
              <div className="lcv-img">
                <img src={imageThumb(img, 64)} alt="" width={30} height={30}/>
                <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><b>{t.imgTitle}</b> <span style={{ color: WA.subText }}>· {t.imgHint}</span></span>
                <button type="button" className="lcv-ib" style={{ width: 28, height: 28 }} onClick={() => setImg('')} aria-label={t.imgRemove} title={t.imgRemove}>{I.close}</button>
              </div>
            )}
            <AttachTray items={att.items} onRemove={att.remove} lang={lang} WA={WA} isDark={isDark} notice={att.notice} onDismissNotice={() => att.setNotice('')} onSaveToTemplate={() => setSaveFiles(true)}/>
            <input ref={fileRef} type="file" multiple accept={CHAT_ACCEPT} hidden onChange={e => { addFiles(e.target.files); e.target.value = '' }}/>
            <textarea ref={inputRef} className="lcv-in" value={input} rows={1} placeholder={t.placeholder} aria-label={t.placeholder} title={t.enterHint} onPaste={pasteFiles(addFiles)}
              onChange={e => {
                const v = e.target.value
                setInput(v); if (!v.trim()) setTplId('')
                // "/" at the start opens the quick replies, the rest filters them
                if (/^\/\S*$/.test(v)) openQuick(v.slice(1)); else if (quick && v.startsWith('/') === false && qq) closeQuick(false)
              }}
              onKeyDown={e => {
                if (quick && /^\//.test(input) && ['ArrowDown', 'ArrowUp', 'Enter', 'Escape'].includes(e.key)) {
                  if (e.key === 'Enter') { e.preventDefault(); const x = qFlat[qActive]; if (x) pickQuick(x); return }
                  if (e.key === 'Escape') { e.preventDefault(); closeQuick(); return }
                  e.preventDefault(); setQActive(i => e.key === 'ArrowDown' ? Math.min(qFlat.length - 1, i + 1) : Math.max(0, i - 1)); return
                }
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && !matchMedia('(hover: none)').matches) { e.preventDefault(); submit() }
              }}
              dir={tplLang === 'en' && tplId ? 'ltr' : undefined}
              style={{ flex: dock || bigBox ? '1 1 auto' : '0 1 auto', minHeight: 44 }}/>
            <div className="lcv-bar">
              <button ref={qBtnRef} type="button" className="lcv-tplbtn" aria-expanded={quick} aria-haspopup="dialog" title={t.quickTip}
                onClick={() => (quick ? closeQuick() : openQuick())}><Icon name="file" size={15}/><span>{t.templatesBtn}</span></button>
              <button type="button" className="lcv-tplbtn" title={t.attachTip} aria-label={t.attachTip} onClick={() => fileRef.current?.click()}><Icon name="paperclip" size={15}/><span>{t.attach}</span></button>
              <button type="button" className="lcv-tplbtn" title={t.galleryTip} aria-label={t.galleryTip} onClick={() => setGallery(true)}><Icon name="image" size={15}/><span>{t.gallery}</span></button>
              <button type="button" className="lcv-tplbtn" title={t.bookTip} aria-label={t.book} onClick={addBooking}><Icon name="calendar" size={15}/><span>{t.book}</span></button>
              <button type="button" className="lcv-tplbtn" aria-pressed={bigBox} title={bigBox ? (lang === 'en' ? 'Smaller box' : 'הקטנת התיבה') : (lang === 'en' ? 'A bigger box, to read and edit the whole message' : 'הגדלת התיבה: לראות ולערוך את כל ההודעה')}
                aria-label={bigBox ? (lang === 'en' ? 'Smaller box' : 'הקטנת התיבה') : (lang === 'en' ? 'Bigger box' : 'הגדלת התיבה')}
                onClick={() => { setBigBox(v => !v); setTimeout(() => inputRef.current?.focus(), 20) }} style={bigBox ? { borderColor: WA.green, color: WA.green } : undefined}>
                <Icon name={bigBox ? 'minimize' : 'maximize'} size={15}/><span>{bigBox ? (lang === 'en' ? 'Smaller' : 'הקטנה') : (lang === 'en' ? 'Bigger' : 'הגדלה')}</span></button>
              <span className="lcv-hint">{t.enterHint}</span>
              <button type="button" className={`lcv-send${first ? ' is-first' : ''}`} onClick={submit} disabled={!canSend} aria-label={first ? t.sendWelcome : t.send}>
                {busy ? t.sending : <>{att.items.length && !first ? (lang === 'en' ? (att.items.length === 1 ? 'Send file' : `Send ${att.items.length} files`) : (att.items.length === 1 ? 'שלח קובץ' : `שלח ${att.items.length} קבצים`)) : first ? t.sendWelcome : t.send}<Icon name="send" size={16} flip={lang !== 'en'}/></>}
              </button>
            </div>
          </div>
        ) : <div style={{ fontSize: 13, color: WA.subText, textAlign: 'center', padding: 8 }}>{t.noPhone}</div>}
      </div>

      {fwd && <ChatForward WA={WA} lang={lang} messages={fwd} fromPhone={phone} authHeader={{ get Authorization() { return `Bearer ${adminToken()}` } }}
        contacts={allLeads.filter(l => l.phone).sort((a, b) => new Date(b.updated_at || b.createdAt || b.created_at || 0) - new Date(a.updated_at || a.createdAt || a.created_at || 0)).map(l => ({ phone: l.phone, name: l.name || '' }))}
        onClose={() => setFwd(null)} onDone={() => { setSelMode(false); setSelIds([]) }}/>}
      {gallery && <PhotoGalleryPicker open lang={lang} onClose={() => setGallery(false)} room={MAX_FILES - att.items.length}
        project={leadProperty(tplLead || lead || {}) || ''} leadName={name || ''}
        onAdd={(files, links) => { att.addRemote(files, { from: 'gallery' }); if (links) setInput(cur => (cur.trim() ? `${cur.trimEnd()}\n\n` : '') + links); setTimeout(() => inputRef.current?.focus(), 30) }}/>}
      {saveFiles && att.items.length > 0 && (
        <SaveFilesToTemplate WA={WA} lang={lang} items={att.items} text={input} autoConfig={cfg} project={leadProperty(tplLead || lead || {}) || ''}
          onClose={() => setSaveFiles(false)} onSaved={next => { setCfgLocal(next); onAutoConfigSaved?.(next) }}
          onNewTemplate={x => { setSaveFiles(false); setEditTpl(x) }}/>
      )}
      {editTpl && (
        <TemplateQuickEdit WA={WA} lang={lang} lead={tplLead} tpl={editTpl.tpl} initial={editTpl.initial} initialLang={editTpl.lang} fromChat={editTpl.fromChat} create={!!editTpl.create}
          autoConfig={cfg} onClose={() => setEditTpl(null)} onSaved={next => { setCfgLocal(next); onAutoConfigSaved?.(next) }}/>
      )}
    </div>
  )
}
