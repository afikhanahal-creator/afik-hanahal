import { BIcon, Glyph, IconText } from './brandIcons.jsx'
import { adminToken } from './adminAuth.js'
/**
 * GreenAPIChat — WhatsApp-Web / Green API Console replica
 * Dark/Light theme · RTL Hebrew · Isolated scroll · Sticky input
 */
import { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo, memo } from 'react'
import { useAdminTheme } from './adminTheme.js'
import { WAText } from './waFormat.jsx'
import { isTouch } from './lib/useMedia.js'
import { Icon as UIcon } from './uiIcons.jsx'
import ChatTemplatePicker, { ChatQuickChips } from './ChatTemplatePicker.jsx'
import ChatComposer from './ChatComposer.jsx'
import { useAttachments, useFileDrop, DropOverlay } from './ChatAttachments.jsx'
import { CHAT_ACCEPT, sendFiles, sendGroupRequest, mediaFirst, templateAttachments, fileKind, MAX_FILES } from './lib/chatFiles.js'
import { imageThumb } from './lib/templateImage.js'
import TemplateQuickEdit from './TemplateQuickEdit.jsx'
import SaveFilesToTemplate from './SaveFilesToTemplate.jsx'
import { FORWARD_MAX_MSGS } from '../lib/wa-actions.js'
import { renderTemplate, leadLang as leadLangOf, leadProperty } from '../lib/automations-shared.js'
import { useMsgLang } from './lib/msgLang.js'
import { messageToTemplate, savedWording } from '../lib/template-edit.js'
import ChatMsgMenu from './ChatMsgMenu.jsx'
import ChatForward from './ChatForward.jsx'
import { useTemplateSave } from './lib/useTemplateSave.js'
import { DARK, LIGHT, DOODLE_DARK, DOODLE_LIGHT, normalizeGreenMsg, TickMark, LeadFormCard } from './waShared.jsx'
import { foldReactions } from './lib/waMerge.js'
import { NotesButton, FollowUpButton } from './FollowUpTask.jsx'
import { StageMenu, AiNoteButton, ChatNameEdit } from './ChatLeadTools.jsx'
import { leadProject } from './lib/leadFields.js'
import { useProjects } from './lib/projectsStore.js'
import { ProjectChip, LP_CSS } from './LeadProjects.jsx'
import ChatNoLeadBar, { createChatLead } from './ChatAddLead.jsx'
import { leadFormCard } from './lib/leadHistory.js'
import { onWaLive, waLiveUp, mergeLive } from './lib/waLive.js'
import { setViewing, desktopPermission } from './lib/waNotify.js'
import { lastOfChat, waitingState, fmtWait, chatRows, rowLast, rowTime } from './lib/waInbox.js'
import { onSync } from './lib/syncBus.js'
import { projectFromChat } from '../lib/project-chat.js'
import PhotoGalleryPicker from './PhotoGalleryPicker.jsx'
import { useWaiting, markHandled, unmarkHandled, handledAt } from './lib/waWaiting.js'
import WaNotifySettings from './WaNotifySettings.jsx'
import WaFace from './WaFace.jsx'
import Splitter, { SPLITTER_CSS } from './Splitter.jsx'

// ─── Config ───────────────────────────────────────────────────────────────────
const API_BASE      = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
const ACCOUNT_EMAIL = 'afik.hanahal@gmail.com'

// All Green API traffic is proxied through the server (/api/meta/chat-*), which
// holds the apiToken in WA_GREENAPI_TOKEN. The token is never shipped to the browser.
const CHAT_API     = '/api/meta'
const AUTH_HEADER  = { Authorization: `Bearer ${adminToken()}` }
const QUOTA_MSG    = 'המכסה החודשית של Green API נגמרה: הקו מחובר, אבל התוכנית החינמית מאפשרת לכתוב רק למספרים בודדים בחודש.\nכדי לשלוח לכולם: console.green-api.com ← ה-Instance ← שינוי תוכנית (Business).'
const GREEN_CONSOLE = 'https://console.green-api.com'

// ─── History cache (localStorage) ─────────────────────────────────────────────
const HIST_KEY = 'wa_hist_v1'
// the chat list (chat-list) and its ETag survive a tab switch: the list paints at once on the next visit and is only re-validated
const LIST_KEY = 'afik_wa_chatlist_v1'
let listEtag = ''
const readListCache = () => { try { const v = JSON.parse(sessionStorage.getItem(LIST_KEY) || 'null'); if (Array.isArray(v?.list)) { listEtag = v.etag || ''; return v.list } } catch {} return [] }
const writeListCache = (list, etag) => { try { sessionStorage.setItem(LIST_KEY, JSON.stringify({ list: list.slice(0, 400), etag })) } catch {} }
// the legacy history on Render, per contact, for the session (asked once, on the side — never waited for)
const legacyHist = new Map()
let seededAt = 0
const byTime = (a, b) => new Date(a.created_at) - new Date(b.created_at)
const HIST_CHATS = 30, HIST_MSGS = 80
function persistHistory(all) {
  try {
    const entries = Object.entries(all)
      .map(([p, list]) => [p, (list || []).filter(m => m && !String(m.id || '').startsWith('opt-')).slice(-HIST_MSGS).map(({ file, ...m }) => (m.media?.thumb ? { ...m, media: { ...m.media, thumb: null } } : m))])   // no base64 thumbnails in storage
      .filter(([, list]) => list.length)
      .sort((a, b) => new Date(b[1][b[1].length - 1].created_at) - new Date(a[1][a[1].length - 1].created_at))
      .slice(0, HIST_CHATS)
    localStorage.setItem(HIST_KEY, JSON.stringify(Object.fromEntries(entries)))
  } catch { /* quota: history cache is best-effort */ }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function intlPhone(raw) {
  if (!raw) return ''
  const d = raw.replace(/\D/g, '')
  if (!d) return ''
  if (d.startsWith('972')) return d
  if (d.startsWith('0'))   return '972' + d.slice(1)
  return d
}

const tail9 = p => String(p || '').replace(/\D/g, '').slice(-9)
// 972541234567 → 054-123-4567 (how Israelis read a number); anything else stays as-is
function fmtLocal(raw) {
  const p = intlPhone(raw)
  if (/^972\d{9}$/.test(p)) { const l = '0' + p.slice(3); return `${l.slice(0, 3)}-${l.slice(3, 6)}-${l.slice(6)}` }
  return raw || ''
}
const OFFICE_LABEL = { he: 'המשרד · התראות מערכת', en: 'Office · system alerts' }
function nameOf(c, lang = 'he') {
  if (!c) return ''
  if (c.name && !/^\+?\d[\d\s-]*$/.test(c.name)) return c.name
  if (c.office || c.self) return OFFICE_LABEL[lang] || OFFICE_LABEL.he
  return fmtLocal(c.phone || c.name)
}
const hasName = c => !!(c && ((c.name && !/^\+?\d[\d\s-]*$/.test(c.name)) || c.office || c.self))

function avatarBg(name) {
  const C = ['#B4453F','#7A5FAE','#3D6E99','#B8693A','#2F8A5F','#3E8E9C','#4B57AE']
  return C[(name?.charCodeAt(0) || 65) % C.length]
}

function fmtTime(ds) {
  try { return new Date(ds).toLocaleTimeString('he-IL', { hour:'2-digit', minute:'2-digit' }) }
  catch { return '' }
}

function fmtDate(ds) {
  const d   = new Date(ds)
  const tod = new Date(); tod.setHours(0,0,0,0)
  const yes = new Date(tod); yes.setDate(tod.getDate()-1)
  const dm  = new Date(d);  dm.setHours(0,0,0,0)
  if (dm.getTime() === tod.getTime()) return 'היום'
  if (dm.getTime() === yes.getTime()) return 'אתמול'
  return d.toLocaleDateString('he-IL', { day:'2-digit', month:'2-digit', year:'numeric' })
}

function fmtRowTime(ds) {
  const d   = new Date(ds)
  const tod = new Date(); tod.setHours(0,0,0,0)
  const dm  = new Date(d); dm.setHours(0,0,0,0)
  return dm.getTime() === tod.getTime()
    ? fmtTime(ds)
    : d.toLocaleDateString('he-IL', { day:'2-digit', month:'2-digit', year:'2-digit' })
}

// ─── SVG icon helpers ─────────────────────────────────────────────────────────
const Icon = ({ path, size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d={path}/>
  </svg>
)

const ICONS = {
  chat:      'M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z',
  status:    'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z',
  phone:     'M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02L6.6 10.8z',
  contacts:  'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z',
  settings:  'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z',
  send:      'M2.01 21L23 12 2.01 3 2 10l15 2-15 2z',
  mic:       'M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z',
  paperclip: 'M16.5 6v11.5c0 2.21-1.79 4-4 4s-4-1.79-4-4V5c0-1.38 1.12-2.5 2.5-2.5s2.5 1.12 2.5 2.5v10.5c0 .55-.45 1-1 1s-1-.45-1-1V6H10v9.5c0 1.38 1.12 2.5 2.5 2.5s2.5-1.12 2.5-2.5V5c0-2.21-1.79-4-4-4S7 2.79 7 5v12.5c0 3.04 2.46 5.5 5.5 5.5s5.5-2.46 5.5-5.5V6h-1.5z',
  bell:      'M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z',
  search:    'M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
  lock:      'M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z',
  sun:       'M12 7c-2.76 0-5 2.24-5 5s2.24 5 5 5 5-2.24 5-5-2.24-5-5-5zM2 13h2c.55 0 1-.45 1-1s-.45-1-1-1H2c-.55 0-1 .45-1 1s.45 1 1 1zm18 0h2c.55 0 1-.45 1-1s-.45-1-1-1h-2c-.55 0-1 .45-1 1s.45 1 1 1zM11 2v2c0 .55.45 1 1 1s1-.45 1-1V2c0-.55-.45-1-1-1s-1 .45-1 1zm0 18v2c0 .55.45 1 1 1s1-.45 1-1v-2c0-.55-.45-1-1-1s-1 .45-1 1zM5.99 4.58c-.39-.39-1.03-.39-1.41 0-.39.39-.39 1.03 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0s.39-1.03 0-1.41L5.99 4.58zm12.37 12.37c-.39-.39-1.03-.39-1.41 0-.39.39-.39 1.03 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0 .39-.39.39-1.03 0-1.41l-1.06-1.06zm1.06-12.37l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0l1.06-1.06c.39-.39.39-1.03 0-1.41s-1.03-.39-1.41 0zM7.05 18.36l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0l1.06-1.06c.39-.39.39-1.03 0-1.41s-1.03-.39-1.41 0z',
  moon:      'M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9 9-4.03 9-9c0-.46-.04-.92-.1-1.36-.98 1.37-2.58 2.26-4.4 2.26-2.98 0-5.4-2.42-5.4-5.4 0-1.81.89-3.42 2.26-4.4-.44-.06-.9-.1-1.36-.1z',
  trash:     'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
}

// ─── Delivery-status ticks ────────────────────────────────────────────────────
// sending → clock · sent → ✓ · delivered → ✓✓ gray · read → ✓✓ blue · failed → !
// Initial on a colour for named contacts; a neutral person glyph for bare numbers
function Avatar({ c, size = 40, lang }) {
  const named = hasName(c)
  const label = nameOf(c, lang)
  const office = c?.office || c?.self
  const bg = office ? '#7C87D6' : named ? avatarBg(label) : '#8696A0'
  // the person's WhatsApp profile picture (src/WaFace.jsx) over the initials, like WhatsApp itself
  return (
    <WaFace phone={c?.phone} name={label} size={size} lang={lang}>
    <div aria-hidden style={{ width:size, height:size, borderRadius:'50%', background:bg, display:'flex', alignItems:'center', justifyContent:'center', fontSize:Math.round(size * .4), fontWeight:700, color:'#fff', flexShrink:0, userSelect:'none', overflow:'hidden' }}>
      {office ? <svg width={size*.46} height={size*.46} viewBox="0 0 24 24" fill="currentColor"><path d="M12 22a2.5 2.5 0 0 0 2.45-2h-4.9A2.5 2.5 0 0 0 12 22Zm7-6V11a7 7 0 0 0-5.5-6.84V3.5a1.5 1.5 0 0 0-3 0v.66A7 7 0 0 0 5 11v5l-2 2v1h18v-1l-2-2Z"/></svg>
        : named ? [...label.trim()][0]?.toUpperCase()
        : <svg width={size*.56} height={size*.56} viewBox="0 0 24 24" fill="currentColor"><path d="M12 12a5 5 0 1 0-5-5 5 5 0 0 0 5 5Zm0 2c-4.42 0-8 2.24-8 5v1h16v-1c0-2.76-3.58-5-8-5Z"/></svg>}
    </div>
    </WaFace>
  )
}


// ─── Component ────────────────────────────────────────────────────────────────
// One row of the chat list. A memo component: typing in the message box, the 30-second clock or a live message in another
// chat used to re-render all ~300 rows (each with a WaFace and its observer); now a row re-renders only when its own facts change.
const rowEq = (a, b) => a.lead === b.lead && a.lastMsg === b.lastMsg && a.isActive === b.isActive && a.isRowLoading === b.isRowLoading && a.unread === b.unread && a.stageLabels === b.stageLabels && !!a.onStage === !!b.onStage
  && a.wait.waiting === b.wait.waiting && a.wait.level === b.wait.level && a.wait.mins === b.wait.mins && a.wait.handled === b.wait.handled
  && a.selMode === b.selMode && a.selChecked === b.selChecked && a.WA === b.WA && a.isDark === b.isDark && a.lang === b.lang && a.canDelete === b.canDelete
const ChatRow = memo(function ChatRow({ lead, lastMsg, isActive, isRowLoading, unread, wait, selMode, selChecked, WA, isDark, lang, canDelete, onPick, onDone, onDelete, onStage, stageLabels }) {
              const rowBg    = isActive ? WA.selectedRow : unread ? (isDark ? 'rgba(37,211,102,.07)' : 'rgba(37,211,102,.06)') : WA.panelBg
              return (
                <div
                  className="wa-row"
                  onClick={() => onPick(lead)}
                  style={{ padding:'12px 14px', display:'flex', gap:12, cursor:'pointer', background: rowBg, borderBottom:`1px solid ${WA.border}`, transition:'background .1s', alignItems:'center', direction:'rtl', position:'relative' }}
                  onMouseEnter={e => {
                    if (!isActive) e.currentTarget.style.background = WA.hoverRow
                    const btn = e.currentTarget.querySelector('.wa-del-btn')
                    if (btn) btn.style.opacity = '1'
                  }}
                  onMouseLeave={e => {
                    if (!isActive) e.currentTarget.style.background = rowBg
                    const btn = e.currentTarget.querySelector('.wa-del-btn')
                    if (btn) btn.style.opacity = '0'
                  }}>
                  {isActive && <div style={{ position:'absolute', right:0, top:0, bottom:0, width:3, background: WA.green, borderRadius:'0 2px 2px 0' }}/>}
                  {selMode && <input type="checkbox" readOnly checked={selChecked} aria-label={`בחירה: ${nameOf(lead, lang)}`} tabIndex={-1}
                    style={{ appearance:'auto', width:18, height:18, minHeight:0, flexShrink:0, margin:0, accentColor: WA.green, pointerEvents:'none' }}/>}
                  <Avatar c={lead} size={49} lang={lang}/>
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'baseline', marginBottom:3, gap:8 }}>
                      <span style={{ fontWeight: unread?700:600, fontSize:15, color: WA.bodyText, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', flex:1 }}>
                        {nameOf(lead, lang)}
                        {lead.waOnly && !lead.office && !lead.self && <span style={{ marginInlineStart:6, fontSize:10.5, fontWeight:600, color: WA.subText, border:`1px solid ${WA.border}`, borderRadius:6, padding:'0 5px', verticalAlign:'middle' }}>{lang === 'en' ? 'not a lead' : 'לא ליד'}</span>}
                      </span>
                      {/* the lead's stage, changeable right here (the same grouped list as the lead card) */}
                      {onStage && !lead.waOnly && !lead.office && !lead.self && !selMode && (
                        <StageMenu size="chip" lead={lead} lang={lang} stageLabels={stageLabels} WA={WA} onChange={st => onStage(lead, st)}/>
                      )}
                      {lastMsg && (
                        <span style={{ fontSize:11, color: unread ? WA.green : WA.subText, fontWeight: unread?700:400, flexShrink:0, whiteSpace:'nowrap' }}>
                          {fmtRowTime(lastMsg.created_at)}
                        </span>
                      )}
                    </div>
                    <div style={{ display:'flex', alignItems:'center', gap:4 }}>
                      {isRowLoading && <div className="wa-row-spinner"/>}
                      {!isRowLoading && lastMsg?.direction==='out' && <TickMark status={lastMsg.status || 'sent'} WA={WA}/>}
                      <span style={{ fontSize:13, color: unread ? WA.bodyText : WA.subText, fontWeight: unread?600:400, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', flex:1 }}>
                        {isRowLoading ? <span style={{ opacity:.5 }}>טוען...</span> : lastMsg ? lastMsg.message : (lead.lastText || (hasName(lead) ? fmtLocal(lead.phone) : ''))}
                      </span>
                      {wait.waiting && (
                        <span title="הליד כתב אחרון ומחכה לתשובה" style={{ flexShrink:0, fontSize:11, fontWeight:700, lineHeight:1, padding:'3px 7px', borderRadius:999, whiteSpace:'nowrap',
                          color: wait.level === 'late' ? '#fff' : wait.level === 'warn' ? (isDark ? '#D4AE55' : '#92400E') : (isDark ? '#25D366' : '#0B6B3A'),
                          background: wait.level === 'late' ? '#A63D37' : wait.level === 'warn' ? (isDark ? 'rgba(212,174,85,.16)' : '#FEF3C7') : (isDark ? 'rgba(37,211,102,.14)' : '#DCFCE7') }}>
                          {fmtWait(wait.mins)}
                        </span>
                      )}
                      {wait.waiting && !selMode && (
                        <button type="button" className="wa-done-btn" title="טופל — להוריד מ״ממתינים לתשובה״ (יחזור אם יכתבו שוב)" aria-label={`טופל: ${nameOf(lead, lang)}`}
                          onClick={e => { e.stopPropagation(); onDone(lead) }}>✓</button>
                      )}
                      {unread > 0 && (
                        <span style={{ background: '#1DA851', color:'#fff', fontSize:11, fontWeight:700, minWidth:18, height:18, borderRadius:9, padding:'0 5px', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, lineHeight:1 }}>
                          {unread > 99 ? '99+' : unread}
                        </span>
                      )}
                    </div>
                  </div>
                  {/* Delete button — hover-reveal */}
                  {canDelete && (
                    <button className="wa-del-btn"
                      onClick={e => onDelete(e, lead)}
                      style={{ opacity:0, transition:'opacity .15s', width:28, height:28, borderRadius:'50%', border:'none', background: WA.delBtn, color:'#B4453F', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', fontSize:15, flexShrink:0 }}
                      title="מחק איש קשר">✕</button>
                  )}
                </div>
              )
}, rowEq)

const PAGE_MSGS = 60
const DRAFTS = new Map()   // phone → what was typed and not sent (this session)

export default function GreenAPIChat({ leads = [], lang = 'he', initialContact = null, onOpenLead, onUpdateLead, onUpdateStatus, stageLabels = {}, onDeleteLead, onNewMessage, onSentMessage, onReadChange, autoConfig = null, onAutoConfigSaved, onLeadAdded }) {

  // ── Theme ─────────────────────────────────────────────────────────────────
  // the chats follow the admin's own light / dark choice (src/adminTheme.js) — they used to keep a switch of their own
  const { isDark } = useAdminTheme()
  const WA     = isDark ? DARK  : LIGHT
  const DOODLE = isDark ? DOODLE_DARK : DOODLE_LIGHT


  // ── State ─────────────────────────────────────────────────────────────────
  // History survives tab switches and reloads: the last messages of recent chats are kept in this
  // browser and shown instantly, then refreshed from Green API in the background.
  const [chats,         setChats]        = useState(() => { try { return JSON.parse(localStorage.getItem(HIST_KEY) || '{}') } catch { return {} } })
  const [contact,       setContact]      = useState(initialContact)
  const [search,        setSearch]       = useState('')
  const [input,         setInput]        = useState('')
  const [sending,       setSending]      = useState(false)
  const [loading,       setLoading]      = useState(false)
  const [fetchError,    setFetchError]   = useState(null)
  const [status,        setStatus]       = useState(null)
  const [loadingPhones, setLoadingPhones] = useState(() => new Set())
  const [newChatOpen,   setNewChat]      = useState(false)
  const [newPhone,      setNewPhone]     = useState('')
  const [activeNav,     setActiveNav]    = useState('chats')
  // the list's filter: all · unread · waiting for our answer (the last word is the lead's) — kept for the session
  const [listFilter,    setListFilterRaw] = useState(() => { try { return sessionStorage.getItem('afik_wa_filter') || 'all' } catch { return 'all' } })
  const setListFilter = v => { setListFilterRaw(v); try { sessionStorage.setItem('afik_wa_filter', v) } catch {} }
  const [now,           setNow]          = useState(Date.now())   // ticks every 30 s, so "waiting 12 min" stays true
  useEffect(() => { const iv = setInterval(() => { if (!document.hidden) setNow(Date.now()) }, 30000); return () => clearInterval(iv) }, [])
  const [emoji,         setEmoji]        = useState(false)
  const att = useAttachments(lang)       // files attached to the next message (several, like WhatsApp: src/ChatAttachments.jsx)
  const addFiles = list => { if (att.add(list)) { setTplImg(null); setTimeout(() => inputRef.current?.focus(), 30) } }
  const drop = useFileDrop(addFiles)
  const [tplImg,        setTplImg]       = useState(null)   // a template's picture riding with the text in the box { url, title }
  const [statusMissing, setStatusMissing] = useState([])
  const [quota,         setQuota]        = useState(null)   // Green API plan blocked (466): connected, but sends are refused
  const [greenChats,    setGreenChats]   = useState(() => readListCache())   // recent WhatsApp chats from Green API (not only leads)
  const [lightbox,      setLightbox]     = useState(null)
  const [quickOpen,     setQuickOpen]    = useState(false)
  const [gallery,       setGallery]      = useState(false)   // the property photo gallery (src/PhotoGalleryPicker.jsx)
  // Templates edited from the chat: the saved config (until the parent's copy catches up), the template being edited,
  // and the template last put in the message box (to offer "save in place of the template" once its text changed)
  const [cfgLocal,      setCfgLocal]     = useState(null)
  const [editTpl,       setEditTpl]      = useState(null)    // { tpl, initial, lang, fromChat }
  const [saveFiles,     setSaveFiles]    = useState(false)   // "שמירה לתבנית" from the files tray (SaveFilesToTemplate)
  const [inserted,      setInserted]     = useState(null)    // { tpl, lang, text, marked }
  const [replyTo,       setReplyTo]      = useState(null)    // the message this one answers { id, text, isOut } (WhatsApp's quote)
  const [selMode,       setSelMode]      = useState(false)   // picking messages to forward (checkboxes on every bubble)
  const [selIds,        setSelIds]       = useState([])      // [{ id, text }] in the chat's order
  const [fwd,           setFwd]          = useState(null)    // the forward window: [{ id, text }]
  const [tplSaved,      setTplSaved]     = useState('')

  // Per-conversation read tracking (persisted) → drives unread badges
  const [lastRead, setLastRead] = useState(() => {
    try { return JSON.parse(localStorage.getItem('wa_last_read') || '{}') } catch { return {} }
  })


  // delete flow
  const [deleteConfirm, setDeleteConfirm] = useState(null)  // lead object to confirm
  const [deletingId,    setDeletingId]    = useState(null)  // id hidden during undo window
  const [pendingDelete, setPendingDelete] = useState(null)  // { lead, timer }

  const chatsRef          = useRef(chats)
  // the chat list's width: drag the edge between the list and the conversation (or arrows / Home / End; double-click resets)
  const LIST_W = [260, 640], LIST_DEFAULT = 340
  const listPaneRef = useRef(null)
  const [listW, setListW] = useState(() => { try { const v = Number(localStorage.getItem('afik_wa_list_w')); return v >= LIST_W[0] && v <= LIST_W[1] ? v : LIST_DEFAULT } catch { return LIST_DEFAULT } })
  const saveListW = v => { setListW(v); try { localStorage.setItem('afik_wa_list_w', String(v)) } catch {} }
  useEffect(() => {
    chatsRef.current = chats
    const id = setTimeout(() => persistHistory(chats), 800)   // debounced: polls update often
    return () => clearTimeout(id)
  }, [chats])
  const scrollRef         = useRef(null)
  const pollRef           = useRef(null)
  const pollTick          = useRef(0)   // while the live bus is up the open chat is re-read once a minute only (8 s × 8)
  const inputRef          = useRef(null)
  const isNearBottom      = useRef(true)
  // The newest PAGE_MSGS messages are drawn first (a 200-message chat cost ~0.7 s of main thread to open on a slow phone);
  // earlier ones come in pages as the reader scrolls up (or presses "הודעות קודמות"), the scroll position kept.
  const [shownN, setShownN] = useState(PAGE_MSGS)
  const keepScroll        = useRef(null)
  const prevMsgCount      = useRef(0)
  const fileRef           = useRef(null)
  const notifiedMsgIdsRef = useRef(new Set())
  const pageLoadTimeRef   = useRef(Date.now())
  const onNewMessageRef   = useRef(onNewMessage)
  const onSentMessageRef  = useRef(onSentMessage)
  const onReadChangeRef   = useRef(onReadChange)
  const leadsRef          = useRef(leads)
  useEffect(() => { onNewMessageRef.current  = onNewMessage  }, [onNewMessage])
  useEffect(() => { onSentMessageRef.current = onSentMessage }, [onSentMessage])
  useEffect(() => { onReadChangeRef.current  = onReadChange  }, [onReadChange])
  useEffect(() => { leadsRef.current = leads }, [leads])
  const greenChatsRef     = useRef([])
  useEffect(() => { greenChatsRef.current = greenChats }, [greenChats])
  const nameForPhone = p => {
    const k = tail9(p)
    const lead = leadsRef.current.find(l => tail9(l.phone) === k)
    const g = greenChatsRef.current.find(c => tail9(c.phone) === k)
    return nameOf({ ...(g || {}), name: (lead?.name || '').trim() || g?.name || '', phone: p }, lang)
  }

  // ── Delete handlers ───────────────────────────────────────────────────────
  const handleDeleteClick = (e, lead) => {
    e.stopPropagation()
    setDeleteConfirm(lead)
  }

  const confirmDeleteLead = () => {
    const lead = deleteConfirm
    setDeleteConfirm(null)
    if (contact?.id === lead.id) setContact(null)
    setDeletingId(lead.id)

    // Actually delete after 5s (undo window)
    const timer = setTimeout(() => {
      onDeleteLead?.(lead.id)
      setDeletingId(null)
      setPendingDelete(null)
    }, 5000)

    setPendingDelete({ lead, timer })
  }

  const undoDelete = () => {
    if (pendingDelete) {
      clearTimeout(pendingDelete.timer)
      setDeletingId(null)
      setPendingDelete(null)
    }
  }

  // cleanup undo timer on unmount
  useEffect(() => () => { if (pendingDelete) clearTimeout(pendingDelete.timer) }, []) // eslint-disable-line

  // ── API calls ────────────────────────────────────────────────────────────
  // Conditional polls: the open chat is re-read every 8 s, and Vercel meters every byte a function sends
  // (Fast Origin Transfer). The server answers 304 with no body while the chat hasn't changed.
  const greenEtagRef = useRef({})   // phone → { etag, normalized }
  const fetchGreenHistory = useCallback(async (phone) => {
    const p = intlPhone(phone)
    if (!p) return []
    try {
      const prev = greenEtagRef.current[p]
      const r = await fetch(`${CHAT_API}/chat-history`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', ...AUTH_HEADER, ...(prev?.etag ? { 'If-None-Match': prev.etag } : {}) },
        body:    JSON.stringify({ phone: p, count: 100 }),
        signal:  AbortSignal.timeout(20000),
      })
      if (r.status === 304 && prev) return prev.normalized
      if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(d.error || `Green API ${r.status}`) }
      const data = await r.json()
      const etag = r.headers.get('etag')
      if (!Array.isArray(data)) return []
      const normalized = data
        .map(normalizeGreenMsg)
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
      if (etag) greenEtagRef.current[p] = { etag, normalized }
      return normalized
    } catch (e) { throw new Error(e.name === 'TimeoutError' ? 'Green API לא ענה בזמן — נסו שוב' : e.message) }
  }, [])

  const fetchStoredHistory = async p => {
    const r = await fetch(`${CHAT_API}/chat-history`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...AUTH_HEADER }, body: JSON.stringify({ phone: p, count: 100, stored: true }), signal: AbortSignal.timeout(8000) })
    if (!r.ok) return []
    const data = await r.json().catch(() => [])
    return (Array.isArray(data) ? data : []).map(normalizeGreenMsg).sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
  }

  // The legacy history on the Render backend (its own `chats` table) is read ONCE per contact per session:
  // new rows there arrive through the Supabase Realtime channel below, and Render's bandwidth is metered —
  // the 8-second poll used to download up to 300 rows from it every time. The poll only asks Green API (Vercel).
  const fetchMsgs = useCallback(async (phone, opts = {}) => {
    const p = intlPhone(phone)
    if (!p) return
    const hasCache = (chatsRef.current[p] || []).length > 0
    if (opts.showLoader && !hasCache) { setLoading(true); setFetchError(null) }
    setLoadingPhones(prev => { const s = new Set(prev); s.add(p); return s })
    // a chat not on screen yet paints at once from our own table (~0.1 s), like WhatsApp; Green's full history (~4 s) follows
    let full = false
    if (!hasCache && opts.showLoader) {
      fetchStoredHistory(p).then(list => {
        if (full || !list.length) return
        setChats(prev => ((prev[p] || []).length ? prev : { ...prev, [p]: list }))
        list.forEach(m => { if (m.id) notifiedMsgIdsRef.current.add(m.id) })
        setLoading(false)
      }).catch(() => {})
    }

    try {
      // The legacy history on Render (asleep most of the day — the open chat used to wait up to 10 s for it) is asked once per
      // contact per session, on the side: Green's answer paints at once, Render's rows join it when (if) they arrive.
      if (API_BASE && !legacyHist.has(p)) {
        legacyHist.set(p, [])
        fetch(`${API_BASE}/api/chats/${p}`, { headers: { Authorization: `Bearer ${adminToken()}` }, signal: AbortSignal.timeout(12000) })
          .then(r => (r.ok ? r.json() : [])).then(rows => {
            if (!Array.isArray(rows) || !rows.length) return
            legacyHist.set(p, rows)
            setChats(prev => { const keep = new Map((prev[p] || []).map(m => [m.id, m])); rows.forEach(m => { if (m.id && !keep.has(m.id)) keep.set(m.id, m) }); return { ...prev, [p]: [...keep.values()].sort(byTime) } })
          }).catch(() => {})
      }
      let fromGreen = [], greenErr = null
      try { const g = await fetchGreenHistory(phone); fromGreen = Array.isArray(g) ? g : [] } catch (e) { greenErr = e?.message || 'failed' }
      full = true
      const fromBackend = legacyHist.get(p) || []

      const byId = new Map()
      fromBackend.forEach(m => m.id && byId.set(m.id, m))
      fromGreen.forEach(m   => m.id && byId.set(m.id, m))

      const merged = [...byId.values()]
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))

      setFetchError(greenErr || null)
      setChats(prev => {
        const existing = prev[p] || []
        // A failed load must never erase what is already on screen
        if (greenErr && !fromGreen.length) {
          if (!fromBackend.length) return prev
          const keep = new Map(existing.map(m => [m.id, m])); fromBackend.forEach(m => m.id && keep.set(m.id, m))
          return { ...prev, [p]: [...keep.values()].sort((a, b) => new Date(a.created_at) - new Date(b.created_at)) }
        }
        const optimistics = existing.filter(m => m.id && String(m.id).startsWith('opt-'))
        if (optimistics.length > 0) {
          const confirmedOut = new Set(merged.filter(m => m.direction === 'out').map(m => m.message))
          const unconfirmed = optimistics.filter(m => !confirmedOut.has(m.message))
          if (unconfirmed.length > 0) {
            const all = [...merged, ...unconfirmed]
              .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
            return { ...prev, [p]: all }
          }
        }
        return { ...prev, [p]: merged }
      })

      // Detect new incoming messages and notify; mark all IDs as seen
      const threshold = pageLoadTimeRef.current
      const newIncoming = merged.filter(m =>
        m.direction === 'in' &&
        m.id &&
        !notifiedMsgIdsRef.current.has(m.id) &&
        new Date(m.created_at).getTime() > threshold
      )
      merged.forEach(m => { if (m.id) notifiedMsgIdsRef.current.add(m.id) })
      if (newIncoming.length > 0 && onNewMessageRef.current) {
        const contactName = nameForPhone(p)
        const latest = newIncoming[newIncoming.length - 1]
        onNewMessageRef.current({ contactName, message: latest.message, phone: p, id: latest.id, ts: Date.parse(latest.created_at) })
      }
    } finally {
      setLoading(false)
      setLoadingPhones(prev => { const s = new Set(prev); s.delete(p); return s })
    }
  }, [fetchGreenHistory])

  // → { ok, error?, quota? } — the server passes Green API's real reason through (466 = the plan's monthly quota)
  const sendViaGreenAPI = useCallback(async (p, msg, image = '', file = null, quotedMessageId = '') => {
    const r = await fetch(`${CHAT_API}/chat-send`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', ...AUTH_HEADER },
      body:    JSON.stringify({ phone: p, message: msg, ...(image ? { image } : {}), ...(file?.file ? { file: file.file, fileName: file.fileName || '' } : {}), ...(quotedMessageId ? { quotedMessageId } : {}) }),
      signal:  AbortSignal.timeout(file ? 60000 : 30000),
    })
    const d = await r.json().catch(() => ({}))
    if (d.quota) setQuota(q => q || { blocked: true, at: new Date().toISOString() })
    else if (r.ok) setQuota(null)
    return { ok: r.ok, error: d.error || (r.ok ? '' : `HTTP ${r.status}`), quota: !!d.quota, idMessage: d.idMessage || null }
  }, [])


  const fetchStatus = useCallback(async () => {
    try {
      const r = await fetch(`${CHAT_API}/chat-status`, { headers: AUTH_HEADER, signal: AbortSignal.timeout(12000) })
      const d = await r.json().catch(() => ({}))
      if (r.ok || (d.state && d.state !== 'error')) { setStatus(d.state || 'error'); setStatusMissing(d.missing || []); setQuota(d.quota || null); return }
      // a passing hiccup (Green API's rate limit, a cold start) doesn't turn a connected line into "error"
      if (d.state === 'error') { setStatus(s => (s === 'authorized' ? s : 'error')); return }
    } catch {}
    // Fallback to the Render backend if the Vercel proxy is unreachable (e.g. local dev)
    if (!API_BASE) { setStatus('notConfigured'); return }
    try {
      const r = await fetch(`${API_BASE}/api/chats/status`, { headers: AUTH_HEADER, signal: AbortSignal.timeout(8000) })
      if (r.ok) { const d = await r.json(); setStatus(d.state || null) }
      else setStatus('error')
    } catch { setStatus('error') }
  }, [])

  // Mark a conversation as read up to "now" (clears its unread badge)
  const markRead = useCallback((phone) => {
    const p = intlPhone(phone)
    if (!p) return
    setLastRead(prev => {
      const next = { ...prev, [p]: new Date().toISOString() }
      try { localStorage.setItem('wa_last_read', JSON.stringify(next)) } catch {}
      return next
    })
    onReadChangeRef.current?.()
  }, [])

  // ── Effects ──────────────────────────────────────────────────────────────
  useEffect(() => { fetchStatus() }, [fetchStatus])
  const fetchGreenChats = useCallback(async () => {
    try {
      const prev = listEtag
      const r = await fetch(`${CHAT_API}/chat-list?days=30`, { headers: { ...AUTH_HEADER, ...(prev ? { 'If-None-Match': prev } : {}) }, signal: AbortSignal.timeout(25000) })
      if (r.status === 304 || !r.ok) return   // 304: nothing new since the last poll
      const d = await r.json()
      listEtag = r.headers.get('etag') || ''
      if (Array.isArray(d)) { setGreenChats(d); writeListCache(d, listEtag) }
    } catch {}
  }, [])
  useEffect(() => { fetchGreenChats() }, [fetchGreenChats])   // together with chat-status, not after it (it used to wait for the status)
  // back from sleep (a phone's background tab) or a dropped connection: the list is read again at once — the live feed
  // brings the messages themselves (src/lib/syncBus.js 'resume')
  useEffect(() => onSync(m => { if (m.t === '*') fetchGreenChats() }), [fetchGreenChats])
  useEffect(() => {
    if (status !== 'authorized') return
    let n = 0
    const iv = setInterval(() => { if (!document.hidden && (!waLiveUp() || ++n % 4 === 0)) fetchGreenChats() }, 30000)   // live: names / order refresh every 2 min
    return () => clearInterval(iv)
  }, [status, fetchGreenChats])
  useEffect(() => {
    if (!contact?.phone || status !== 'authorized') return
    fetch(`${CHAT_API}/chat-read`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...AUTH_HEADER }, body: JSON.stringify({ phone: intlPhone(contact.phone) }) }).catch(() => {})
  }, [contact?.phone, status])

  useEffect(() => {
    if (initialContact) {
      setContact(initialContact)
      fetchMsgs(initialContact.phone, { showLoader: true })
    }
  }, [initialContact?.id]) // eslint-disable-line

  useEffect(() => {
    if (pollRef.current) clearInterval(pollRef.current)
    if (!contact?.phone) return
    prevMsgCount.current = 0
    isNearBottom.current = true
    setShownN(PAGE_MSGS)
    fetchMsgs(contact.phone, { showLoader: true })

    const p = intlPhone(contact.phone)

    // New messages arrive live through the change bus (src/lib/waLive.js → applyLive). The open chat re-reads Green's history
    // every 8 s only while the bus is down, otherwise every ~3 min as a safety net (a webhook Green dropped is also caught by
    // catchUpMessages in auto-tick). The Realtime listener on the legacy `chats` table that sat here never fired (the table
    // isn't in the Realtime publication) — it only opened a channel per chat and made the database poll its WAL.
    pollRef.current = setInterval(() => { if (!document.hidden && (!waLiveUp() || ++pollTick.current % 24 === 0)) fetchMsgs(contact.phone) }, 8000)
    return () => clearInterval(pollRef.current)
  }, [contact?.id, fetchMsgs])

  // Coming back to the tab/window: refresh the open chat right away instead of waiting for the next poll
  useEffect(() => {
    const onVis = () => { if (!document.hidden && contact?.phone) fetchMsgs(contact.phone) }
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('focus', onVis)
    return () => { document.removeEventListener('visibilitychange', onVis); window.removeEventListener('focus', onVis) }
  }, [contact?.phone, fetchMsgs])


  // Live WhatsApp (src/lib/waLive.js): every message / status Green API delivers to /api/meta/green-hook reaches every chat
  // here in about a second — no poll. A sent message replaces its optimistic bubble; an incoming one lifts its
  // chat to the top (the alert itself — card, sound, OS notification — is the admin's, src/AdminPanel.jsx notifyIncoming) of the list (a chat that wasn't in the list yet is added).
  const applyLive = useCallback(items => {
    const byPhone = new Map()
    for (const it of items) { const p = intlPhone(it.phone); if (p) byPhone.set(p, [...(byPhone.get(p) || []), it]) }
    setChats(prev => {
      let next = prev
      for (const [p, list] of byPhone) {
        const have = prev[p] || []
        const outTexts = new Set(list.filter(x => x.type === 'outgoing').map(x => (x.textMessage || x.caption || '').trim()).filter(Boolean))
        const base = outTexts.size ? have.filter(m => !(String(m.id).startsWith('opt-') && outTexts.has(String(m.message || '').trim()))) : have
        const merged = mergeLive(base, list, normalizeGreenMsg)
        if (merged !== have) next = { ...next, [p]: merged }
      }
      return next
    })
    for (const [p, list] of byPhone) {
      for (const it of list) {
        if (it.type !== 'incoming' || !it.idMessage || notifiedMsgIdsRef.current.has(it.idMessage)) continue
        notifiedMsgIdsRef.current.add(it.idMessage)   // the admin alerts it (AdminPanel listens to the same live feed)
      }
    }
    setGreenChats(prev => {
      let next = prev
      for (const [p, list] of byPhone) {
        const last = list.reduce((a, b) => ((b.timestamp || 0) >= (a.timestamp || 0) ? b : a))
        const k = tail9(p)
        const i = next.findIndex(c => tail9(c.phone) === k)
        const row = { chatId: `${p}@c.us`, phone: p, name: (i >= 0 ? next[i].name : '') || (last.type === 'incoming' ? last.senderName || '' : ''), timestamp: last.timestamp || 0, type: last.type, typeMessage: last.typeMessage, text: last.textMessage || last.caption || '' }
        if (i >= 0 && (next[i].timestamp || 0) > row.timestamp) continue
        next = i >= 0 ? next.map((c, j) => (j === i ? { ...c, ...row, name: c.name || row.name } : c)) : [row, ...next]
      }
      return next
    })
  }, []) // eslint-disable-line
  useEffect(() => onWaLive(applyLive), [applyLive])
  // The previews and unread marks of every recent chat come from one read of our own table (the last 3 weeks) — it used to
  // open 20 full Green histories + 20 Render calls on every visit to the tab (2026-11-03).
  useEffect(() => {
    if (Date.now() - seededAt < 10 * 60e3) return
    seededAt = Date.now()
    const since = new Date(Date.now() - 21 * 864e5).toISOString()
    fetch(`${CHAT_API}/chat-updates?since=${encodeURIComponent(since)}&limit=500`, { headers: AUTH_HEADER, signal: AbortSignal.timeout(15000) })
      .then(r => (r.ok ? r.json() : null)).then(d => { if (d?.messages?.length) applyLive(d.messages) }).catch(() => { seededAt = 0 })
  }, [applyLive])

  // The chat on screen gets no alert card for its own messages (src/lib/waNotify.js isViewing)
  useEffect(() => { setViewing('chats', contact?.phone || ''); return () => setViewing('chats', '') }, [contact?.phone])

  // Keep the currently-open chat marked read as new messages stream in
  useEffect(() => {
    if (contact?.phone) markRead(contact.phone)
  }, [contact?.phone, chats, markRead])

  // Auto-scroll: only when switching contact (always go bottom) or new messages arrive
  // while user is already near the bottom — never force-jump while reading old messages.
  useEffect(() => {
    if (!scrollRef.current || !contact?.phone) return
    const p    = intlPhone(contact.phone)
    const msgs = chats[p] || []
    const count = msgs.length
    if (count === 0) return
    if (count > prevMsgCount.current) {
      if (isNearBottom.current) {
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight
      }
      prevMsgCount.current = count
    }
  }, [chats, contact?.phone])

  // the keyboard opens or the message box grows: the newest message stays in view (it used to slide under the box)
  useEffect(() => {
    const el = scrollRef.current; if (!el || typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(() => { if (isNearBottom.current) el.scrollTo({ top: el.scrollHeight, behavior: 'instant' }) })
    ro.observe(el); return () => ro.disconnect()
  }, [contact?.phone])

  // ── Actions ──────────────────────────────────────────────────────────────
  const selectContact = (lead) => {
    setContact(lead)
    fetchMsgs(lead.phone)
    setEmoji(false)
    if (!isTouch()) setTimeout(() => inputRef.current?.focus(), 80)   // a phone opens the chat to read, without the keyboard
  }

  // override = a ready text (the template picker): sent as is, the typed draft and any attachment stay untouched
  // Files, like WhatsApp: each one uploaded to storage by the browser and sent by URL (src/lib/chatFiles.js — no size cap
  // from Vercel), the text as the first file's caption; a bubble per file; what failed stays in the tray to try again
  // fromTray = the box's own files (statuses in the tray, the text put back on failure); false = a template sent as is
  // (its files are already in storage — sent by URL, the typed draft and the tray untouched)
  // a send that failed returns its text to the box of ITS chat — another chat may be open by now
  const putBack = (p, msg, img, quoted) => {
    if (boxPhone.current === p) { setInput(cur => cur || msg); if (img) setTplImg(cur => cur || img); if (quoted) setReplyTo(cur => cur || quoted) }
    else if (!DRAFTS.get(p)) DRAFTS.set(p, { input: msg, tplImg: img || null, inserted: null, files: [] })
  }
  const sendFilesMsg = async (p, msg, files, { fromTray = true, quotedMessageId } = {}) => {
    const base = Date.now()
    setSending(true); setEmoji(false)
    if (fromTray) setInput('')
    setChats(prev => ({ ...prev, [p]: [...(prev[p] || []), ...files.map((f, i) => ({
      id: `opt-${base}-${i}`, direction: 'out', message: i === 0 ? msg : '',
      file: { name: f.name, type: f.type, preview: f.url ? (fileKind(f) === 'image' ? imageThumb(f.url, 240) : null) : f.type?.startsWith('image/') ? URL.createObjectURL(f) : null },
      created_at: new Date().toISOString(), status: 'sending',
    }))] }))
    // all uploaded first (3 at a time), then one request sends them back to back — the photos land as one album; the reply
    // quotes the first file only
    const r = await sendFiles(files, msg, null, (i, st) => {
      if (fromTray) att.setStatus(i, st)
      if (st === 'sent') setChats(prev => ({ ...prev, [p]: (prev[p] || []).map(m => (m.id === `opt-${base}-${i}` ? { ...m, status: 'sent' } : m)) }))
    }, { sendGroup: (items, caption) => sendGroupRequest(p, items, caption, { quotedMessageId }).then(x => { if (x.quota) setQuota(q => q || { blocked: true, at: new Date().toISOString() }); else if (x.ok) setQuota(null); return x }) })
    setSending(false)
    if (r.ok) {
      if (fromTray) { att.clear(); setTplImg(null) }
      if (!waLiveUp()) setTimeout(() => fetchMsgs(p), 3500)
      onSentMessageRef.current?.({ contactName: nameOf(contactView, lang), message: msg || files.map(f => f.name).join(', ') })
      return true
    }
    setChats(prev => ({ ...prev, [p]: (prev[p] || []).filter(m => !files.slice(r.sent).some((f, k) => m.id === `opt-${base}-${r.sent + k}`)) }))
    if (fromTray) {
      att.items.slice(0, r.sent).forEach(x => att.remove(x.id))
      att.items.slice(r.sent).forEach((x, k) => att.setStatus(r.sent + k, ''))
      if (r.sent === 0) putBack(p, msg)
    }
    alert('הקובץ לא נשלח.\n\n' + (/\b466\b|quota/i.test(r.error || '') ? QUOTA_MSG : (r.error || 'שליחה נכשלה')))
    return false
  }

  // opts.image = the template's picture (sent with the text as its caption); the box's own picture is tplImg
  const sendMsg = async (override, opts = {}) => {
    const fromPicker = typeof override === 'string'
    const msg  = (fromPicker ? override : input).trim()
    // a template sent as is brings its own files (opts.files — the picture first when it has both)
    const files = fromPicker ? (opts.files || []) : att.files
    const image = fromPicker ? (files.length ? '' : (opts.image || '')) : (files.length ? '' : (tplImg?.url || ''))
    const quoted = fromPicker ? null : replyTo
    // like WhatsApp: the box clears at once and stays open — the next message can go while this one is on its way
    // (only files lock it, while they upload)
    if ((!msg && !files.length && !image) || !contact || (files.length && sending)) return
    const p = intlPhone(contact.phone)
    if (!p) { alert('מספר טלפון לא תקין'); return }
    if (files.length) { if (quoted) setReplyTo(null); return sendFilesMsg(p, msg, fromPicker ? mediaFirst(files) : files, { fromTray: !fromPicker, quotedMessageId: quoted?.id }) }

    const optId = 'opt-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6)
    isNearBottom.current = true
    const boxImg = tplImg
    if (!fromPicker) { setInput(''); setTplImg(null); setReplyTo(null) }
    setEmoji(false)

    setChats(prev => ({
      ...prev,
      [p]: [...(prev[p]||[]), {
        id: optId, direction: 'out',
        message: msg, quoted: quoted ? { id: quoted.id, text: quoted.text, out: quoted.isOut } : undefined,
        file: image ? { name: lang === 'en' ? 'Picture' : 'תמונה', type: 'image/jpeg', preview: imageThumb(image, 120) } : null,
        created_at: new Date().toISOString(), status: 'sending',
      }]
    }))

    let ok = false, why = ''
    try {
      {
        const res = await sendViaGreenAPI(p, msg, image, undefined, quoted?.id).catch(e => ({ ok: false, error: e.name === 'TimeoutError' ? 'השרת לא ענה בזמן' : e.message }))
        ok = res.ok; why = res.error
        // the legacy Render route only helps when our own server is unreachable (it uses the same Green API line)
        if (!ok && !res.quota && API_BASE && !image && !quoted) {
          const r = await fetch(`${API_BASE}/api/chats/send`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` },
            body: JSON.stringify({ phone: p, message: msg }),
            signal: AbortSignal.timeout(15000),
          }).catch(() => null)
          if (r?.ok) ok = true
        }
      }

      if (ok) {
        // ✓ at once; ✓✓ / blue come live (green-hook → waLive), the bubble is swapped for the real one when it arrives.
        // Green's history is re-read only while the live feed is down.
        setChats(prev => ({ ...prev, [p]: (prev[p] || []).map(m => (m.id === optId ? { ...m, status: 'sent' } : m)) }))
        if (!waLiveUp()) setTimeout(() => fetchMsgs(p), 2000)
        const contactName = nameOf(contactView, lang)
        onSentMessageRef.current?.({ contactName, message: msg || (lang === 'en' ? 'Picture' : 'תמונה') })
      } else {
        throw new Error(/\b466\b|quota/i.test(why || '') ? QUOTA_MSG : (why || 'שליחה נכשלה'))
      }
    } catch (e) {
      alert('ההודעה לא נשלחה.\n\n' + e.message)
      setChats(prev => ({ ...prev, [p]: (prev[p]||[]).filter(m => m.id !== optId) }))
      if (!fromPicker) putBack(p, msg, boxImg, quoted)
    }
    return ok
  }

  const startNewChat = () => {
    const p = intlPhone(newPhone.trim())
    if (!p || p.length < 11) { alert('מספר לא תקין'); return }
    setNewChat(false); setNewPhone('')
    selectContact({ id: 'new-' + p, name: p, phone: p })
  }

  // ── Derived state ─────────────────────────────────────────────────────────
  const sl = search.toLowerCase()
  // every chat, newest first (the list below filters it; the forward window picks from all of it)
  const allContacts = useMemo(() => {
    // one row per number (the last 9 digits: 054…, +972-54… and 97254… are the same person) — lib: src/lib/waInbox.js chatRows
    const last = p => { const m = chats[p]; return m?.[m.length - 1] }
    return chatRows(leads, greenChats)
    .filter(l => l.phone && l.id !== deletingId)
    .sort((a, b) => rowTime(last(intlPhone(b.phone)), b) - rowTime(last(intlPhone(a.phone)), a))
  }, [leads, greenChats, chats, deletingId, lang]) // eslint-disable-line
  const contactList = useMemo(() => {
    if (!search) return allContacts
    const sd = search.replace(/\D/g, '')
    return allContacts.filter(l => !search || nameOf(l, lang).toLowerCase().includes(sl) || (l.waName||'').toLowerCase().includes(sl) || (sd.length >= 3 && (intlPhone(l.phone).includes(sd) || ('0' + intlPhone(l.phone).slice(3)).includes(sd))))
  }, [allContacts, search, sl, lang]) // eslint-disable-line

  // The selected contact as the list sees it (with names resolved from WhatsApp / leads)
  const contactView = useMemo(() => {
    if (!contact) return null
    const k = tail9(contact.phone)
    return contactList.find(c => c.id === contact.id) || contactList.find(c => tail9(c.phone) === k) || contact
  }, [contact, contactList])
  const chatPhone  = contact ? intlPhone(contact.phone) : null
  const msgs       = chatPhone ? (chats[chatPhone]||[]) : []
  const foldedMsgs = useMemo(() => foldReactions(msgs), [msgs])
  // the open chat's lead row (names, campaign, what they told us) — the templates are rendered for it
  const chatLead   = useMemo(() => {
    if (!contact) return null
    const row = leads.find(l => intlPhone(l.phone) === chatPhone) || contact
    return { ...row, name: row?.name && !/^[\d+\-\s]+$/.test(row.name) ? row.name : '', phone: contact.phone }
  }, [leads, contact, chatPhone])
  const formCard = useMemo(() => leadFormCard(chatLead, lang), [chatLead, lang])
  const [chatMsgLang] = useMsgLang(chatLead)   // the language this person is written to (src/lib/msgLang.js)
  // the CRM row itself: notes and follow-ups written here are the lead card's (src/FollowUpTask.jsx)
  const crmRow = useMemo(() => (contact ? leads.find(l => intlPhone(l.phone) === chatPhone) || null : null), [leads, contact, chatPhone])
  const projects = useProjects()
  // a chat that isn't a lead: the project its conversation is clearly about (the lead's own words weigh most — this screen can't tell our typed messages from automatic ones, so ours count least)
  const chatProjectHint = useMemo(() => {
    if (crmRow || !msgs.length || !projects?.length) return null
    const hit = projectFromChat(msgs.map(m => ({ direction: m.direction === 'in' ? 'in' : 'out', by_api: true, body: m.message || '' })), projects)
    const project = hit && projects.find(p => p.id === hit.id)
    return project ? { project, quote: hit.quote } : null
  }, [crmRow, msgs, projects])
  const cfgEff = cfgLocal || autoConfig
  // ── Reply / forward / react / select, like WhatsApp (src/ChatMsgMenu.jsx, src/ChatForward.jsx, lib/wa-actions.js) ──
  const msgRef = m => ({ id: m.id, isOut: m.direction === 'out', text: String(m.message || '').trim() || (m.file?.name ? `📎 ${m.file.name}` : (lang === 'en' ? 'Attachment' : 'קובץ מצורף')) })
  const toggleSel = m => setSelIds(cur => cur.some(x => x.id === m.id) ? cur.filter(x => x.id !== m.id) : cur.length >= FORWARD_MAX_MSGS ? cur : [...cur, msgRef(m)])
  const reactTo = async (m, emoji) => {
    const p = intlPhone(contact?.phone); if (!p || !m?.id) return
    const optId = 'opt-r-' + Date.now()
    setChats(prev => ({ ...prev, [p]: [...(prev[p] || []), { id: optId, kind: 'reactionMessage', direction: 'out', message: emoji, reactedTo: m.id, created_at: new Date().toISOString(), status: 'sent' }] }))
    const r = await fetch(`${CHAT_API}/chat-react`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...AUTH_HEADER }, body: JSON.stringify({ phone: p, id: m.id, reaction: emoji }), signal: AbortSignal.timeout(20000) }).catch(() => null)
    if (!r?.ok) {
      const d = await r?.json().catch(() => ({})) || {}
      setChats(prev => ({ ...prev, [p]: (prev[p] || []).filter(x => x.id !== optId) }))
      alert((lang === 'en' ? 'The reaction was not sent.\n\n' : 'התגובה לא נשלחה.\n\n') + (d.quota ? QUOTA_MSG : (d.error || 'שליחה נכשלה')))
    }
  }

  const putInBox = (text, tpl, tplLang) => {
    setInput(text); setQuickOpen(false)
    // a template with files (a property's brochure, plans, photos) puts them in the tray, its picture first
    const extra = templateAttachments(tpl)
    if (extra.length) { att.addRemote(extra); setTplImg(null) }
    else setTplImg(tpl?.image ? { url: tpl.image, title: tplLang === 'en' ? (tpl.en_title || tpl.he_title) : (tpl.he_title || tpl.en_title) } : null)
    setInserted(tpl ? { tpl, lang: tplLang, text, marked: renderTemplate(tpl, chatLead || {}, cfgEff || undefined, tplLang, { keys: true }) } : null)
    // on a phone the keyboard stays down, so the whole message can be read before it is sent
    if (!isTouch()) setTimeout(() => { const el = inputRef.current; if (el) { el.focus(); el.setSelectionRange(text.length, text.length) } }, 30)
  }
  // "שמירת תבנית": the edited text in the box takes the template's place, one click, with undo (src/lib/useTemplateSave.js)
  const tplSave = useTemplateSave({ lang, onSaved: next => { setCfgLocal(next); onAutoConfigSaved?.(next) } })
  const clearTplSave = tplSave.clear
  const beforeSave = useRef(null)
  const saveTemplate = async () => {
    const was = inserted, text = input
    const ok = await tplSave.save({ id: was.tpl.id, tplLang: was.lang, text, marked: was.marked, lead: chatLead })
    if (!ok) return
    const now = { tpl: ok.tpl, lang: was.lang, text, marked: ok.marked }
    beforeSave.current = { was, now }
    setInserted(cur => (cur === was ? now : cur))
  }
  const undoTemplate = async () => {
    const b = beforeSave.current
    if (await tplSave.undo() && b) setInserted(cur => (cur === b.now ? b.was : cur))
  }
  const openEdit = (tpl, initial, tplLang, fromChat) => setEditTpl({ tpl, initial, lang: tplLang, fromChat })
  const boxChanged = !!(inserted && input.trim() && input.trim() !== inserted.text.trim())
  // what is in the box belongs to its chat (2026-12-30): the text, its template / picture and the attached files used to stay when another
  // chat was opened, ready to go to the wrong person. Leaving a chat keeps its draft (this session), opening it brings it back.
  const boxRef = useRef(null), boxPhone = useRef(null)
  boxRef.current = { input, tplImg, inserted, files: sending ? [] : att.files }
  useLayoutEffect(() => {
    const was = boxPhone.current, b = boxRef.current
    if (was && was !== chatPhone) { if (b.input.trim() || b.tplImg || b.files.length) DRAFTS.set(was, b); else DRAFTS.delete(was) }
    if (was !== chatPhone) {
      const d = (chatPhone && DRAFTS.get(chatPhone)) || { input: '', tplImg: null, inserted: null, files: [] }
      boxPhone.current = chatPhone
      att.clear(); setInput(d.input); setTplImg(d.tplImg); setInserted(d.inserted)
      const remote = d.files.filter(f => f.url), local = d.files.filter(f => !f.url)
      if (remote.length) att.addRemote(remote); if (local.length) att.add(local)
    }
    clearTplSave(); setReplyTo(null); setQuickOpen(false); setSelMode(false); setSelIds([])
  }, [chatPhone])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { const p = boxPhone.current, b = boxRef.current; if (p && b?.input.trim()) DRAFTS.set(p, { ...b, files: [] }) }, [])
  useEffect(() => { setCfgLocal(null) }, [autoConfig])   // the parent's copy caught up (or the templates tab saved)
  useEffect(() => { if (!input.trim()) setInserted(null) }, [input])
  const contactIdx = contactList.findIndex(l => l.id === contact?.id)

  // Unread = incoming messages newer than the last time this chat was opened.
  // Chats never opened are baselined to page-load so old history isn't flagged.
  const unreadFor = useCallback((p) => {
    const base = lastRead[p] ? new Date(lastRead[p]).getTime() : pageLoadTimeRef.current
    return (chats[p] || []).reduce((n, m) =>
      (m.direction === 'in' && new Date(m.created_at).getTime() > base ? n + 1 : n), 0)
  }, [chats, lastRead])

  const totalUnread = useMemo(() => contactList.reduce((sum, lead) =>
    contact?.id === lead.id ? sum : sum + unreadFor(intlPhone(lead.phone)),
    0), [contactList, contact?.id, unreadFor])

  // Who waits for our answer: the last word in the chat is theirs (loaded messages or the chat list's last row)
  const gByTail = useMemo(() => new Map(greenChats.filter(c => c.phone).map(c => [tail9(c.phone), c])), [greenChats])
  // a chat marked "handled" (✓ — answered by phone, nothing to answer…) stays off the list until the lead writes again
  const waitStore = useWaiting()
  const waitOf = useCallback(lead => {
    if (lead.office || lead.self) return { waiting: false }
    const p = intlPhone(lead.phone)
    const last = lastOfChat(chats[p] || [], gByTail.get(tail9(p)) || null)
    const st = waitingState(last, now)
    if (st.waiting && handledAt(waitStore, p, last.ts)) return { waiting: false, handled: true }
    return st.waiting ? { ...st, ts: last.ts } : st
  }, [chats, gByTail, now, waitStore])
  const [waitSel, setWaitSel]   = useState(null)    // null = not selecting; Set of lead ids being marked handled
  const [handledUndo, setHandledUndo] = useState(null)   // { phones, n } — the undo bar after marking
  useEffect(() => { if (!handledUndo) return; const x = setTimeout(() => setHandledUndo(null), 9000); return () => clearTimeout(x) }, [handledUndo])
  useEffect(() => { if (listFilter !== 'waiting') setWaitSel(null) }, [listFilter])
  const markDone = async leadsList => {
    const items = leadsList.map(l => ({ phone: intlPhone(l.phone), ts: waitOf(l).ts })).filter(x => x.phone && x.ts)
    if (!items.length) return
    setWaitSel(null)
    setHandledUndo({ phones: items.map(x => x.phone), n: items.length })
    if (!(await markHandled(items))) { setHandledUndo(null); alert('השמירה נכשלה, נסו שוב') }
  }
  const counts = useMemo(() => {
    let unread = 0, waiting = 0
    for (const l of contactList) {
      if (contact?.id !== l.id && unreadFor(intlPhone(l.phone)) > 0) unread++
      if (waitOf(l).waiting) waiting++
    }
    return { unread, waiting }
  }, [contactList, contact?.id, unreadFor, waitOf])
  // stable row callbacks (the rows are memo'd — a new function per render would re-render them all)
  const rowFns = useRef({}); rowFns.current = { selectContact, markDone, handleDeleteClick, waitSel, setWaitSel, leads, onUpdateStatus }
  const pickRow = useCallback(lead => { const f = rowFns.current; if (f.waitSel) f.setWaitSel(cur => { const n = new Set(cur); if (n.has(lead.id)) n.delete(lead.id); else n.add(lead.id); return n }); else f.selectContact(lead) }, [])
  const doneRow = useCallback(lead => rowFns.current.markDone([lead]), [])
  const deleteRow = useCallback((e, lead) => rowFns.current.handleDeleteClick(e, lead), [])
  // a stage picked on a list row: the CRM lead behind it (by id, else by phone) through the admin's updateLeadStatus
  const stageRow = useCallback((row, st) => { const f = rowFns.current; const l = f.leads.find(x => String(x.id) === String(row.id)) || f.leads.find(x => x.phone && intlPhone(x.phone) === intlPhone(row.phone)); if (l) return f.onUpdateStatus?.(l, st) }, [])
  const shownList = useMemo(() => {
    if (listFilter === 'unread') return contactList.filter(l => l.id === contact?.id || unreadFor(intlPhone(l.phone)) > 0)
    if (listFilter === 'waiting') return contactList.map(l => [l, waitOf(l)]).filter(([, w]) => w.waiting).sort((a, b) => b[1].mins - a[1].mins).map(([l]) => l)
    return contactList
  }, [listFilter, contactList, contact?.id, unreadFor, waitOf])
  const [deskPerm, setDeskPerm] = useState(desktopPermission)
  useEffect(() => { const on = () => setDeskPerm(desktopPermission()); window.addEventListener('focus', on); return () => window.removeEventListener('focus', on) }, [])

  const blockedQuota = status === 'authorized' && quota?.blocked
  const statusColor = blockedQuota ? '#B98128' : status==='authorized' ? '#2F8A5F' : status==='notAuthorized' ? '#B8693A' : status==='error' ? '#B4453F' : '#8696A0'
  const statusLabel = blockedQuota ? 'מחובר · השליחה חסומה (מכסה)' : status==='authorized' ? 'מחובר' : status==='notAuthorized' ? 'לא מחובר (סרקו QR ב-Green API)' : status==='error' ? 'שגיאה' : status==='notConfigured' ? 'לא מוגדר ב-Vercel' : status==='yellowCard' ? 'מוגבל זמנית' : status==='blocked' ? 'חסום' : 'טוען...'

  // ── Render ────────────────────────────────────────────────────────────────
  // The conversation's bubbles are built only when the conversation itself changes — typing in the box (its state lives here)
  // used to rebuild all of them on every letter: ~190 ms a key at a slow phone's speed with 200 messages. Handlers that are
  // re-made every render are read through a ref, so the list never holds a stale one.
  const acts = useRef({})
  const showEarlier = () => {
    const el = scrollRef.current
    if (el) keepScroll.current = { h: el.scrollHeight, top: el.scrollTop }
    setShownN(n => n + PAGE_MSGS * 2)
  }
  acts.current = { toggleSel, reactTo, msgRef, chatLead, showEarlier }
  // earlier messages were added above: the reader stays on the message they were looking at (Safari has no scroll anchoring)
  useLayoutEffect(() => {
    const k = keepScroll.current, el = scrollRef.current
    if (!k || !el) return
    keepScroll.current = null
    el.scrollTop = el.scrollHeight - k.h + k.top
  }, [shownN])
  const contactLabel = hasName(contactView) ? nameOf(contactView, lang) : 'איש קשר'
  const bubbles = useMemo(() => {
                  const items = []
                  let lastDate = null
                  const hidden = Math.max(0, foldedMsgs.length - shownN)
                  const view = hidden ? foldedMsgs.slice(hidden) : foldedMsgs   // reactions drawn on the message they react to, like WhatsApp
                  if (hidden) items.push(
                    <div key="earlier" style={{ display:'flex', justifyContent:'center', margin:'8px 0 4px', flexShrink:0 }}>
                      <button type="button" onClick={() => acts.current.showEarlier()}
                        style={{ fontSize:12.5, fontWeight:600, color: WA.subText, background: isDark ? 'rgba(255,255,255,.06)' : 'rgba(255,255,255,.85)', border:'none', borderRadius:14, padding:'5px 14px', cursor:'pointer', boxShadow:'0 1px 0.5px rgba(0,0,0,.12)', fontFamily:'inherit', minHeight:0 }}>
                        {lang === 'en' ? `Earlier messages (${hidden})` : `הודעות קודמות (${hidden})`}
                      </button>
                    </div>
                  )
                  view.forEach((msg, i) => {
                    const isOut      = msg.direction === 'out'
                    const msgDateStr = new Date(msg.created_at).toDateString()
                    if (msgDateStr !== lastDate) {
                      lastDate = msgDateStr
                      items.push(
                        <div key={`date-${i}`} style={{ display:'flex', justifyContent:'center', margin:'14px 0 10px', flexShrink:0 }}>
                          <span style={{ fontSize:12.5, fontWeight:500, color: WA.dateSepText, background: WA.dateSepBg, borderRadius:8, padding:'5px 18px', boxShadow:'0 1px 0.5px rgba(0,0,0,.18)', userSelect:'none' }}>
                            {fmtDate(msg.created_at)}
                          </span>
                        </div>
                      )
                    }
                    const isLastInGroup = i === view.length-1
                      || view[i+1]?.direction !== msg.direction
                      || Math.abs(new Date(view[i+1]?.created_at) - new Date(msg.created_at)) > 60000
                    const isOptimistic  = msg.id?.startsWith?.('opt-')
                    const bubbleRadius  = isOut
                      ? (isLastInGroup ? '7.5px 7.5px 0 7.5px' : '7.5px')
                      : (isLastInGroup ? '7.5px 7.5px 7.5px 0' : '7.5px')
                    const bubbleColor   = isOut ? WA.bubbleOut : WA.bubbleIn
                    if (msg.orphan) {
                      items.push(
                        <div key={msg.id||i} style={{ display:'flex', justifyContent:isOut?'flex-end':'flex-start', margin:'2px 8px 6px', flexShrink:0, direction:'ltr' }}>
                          <span title={fmtTime(msg.created_at)} style={{ direction:'rtl', fontSize:12.5, color: WA.subText, background: isDark ? 'rgba(255,255,255,.06)' : 'rgba(255,255,255,.85)', borderRadius:12, padding:'3px 10px', boxShadow:'0 1px 0.5px rgba(0,0,0,.12)' }}>
                            {isOut ? 'הגבתם' : 'תגובה'} <span style={{ fontSize:16, verticalAlign:'-2px' }}>{msg.message}</span> · {fmtTime(msg.created_at)}
                          </span>
                        </div>
                      )
                      return
                    }
                    const hasReacts = msg.reactions?.length > 0

                    const selectable = selMode && !isOptimistic
                    const selOn = selectable && selIds.some(x => x.id === msg.id)
                    items.push(
                      <div key={msg.id||i}
                        {...(selectable ? { role: 'checkbox', 'aria-checked': selOn, tabIndex: 0, onClick: () => acts.current.toggleSel(msg), onKeyDown: e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); acts.current.toggleSel(msg) } } } : {})}
                        style={{ display:'flex', justifyContent:isOut?'flex-end':'flex-start', marginBottom:(isLastInGroup?6:2) + (hasReacts ? 16 : 0), flexShrink:0, direction:'ltr', paddingRight:isOut?8:0, paddingLeft:isOut?0:8,
                          ...(selectable ? { cursor:'pointer', position:'relative', paddingLeft: 44, background: selOn ? 'rgba(0,168,132,.14)' : 'transparent', borderRadius: 6 } : {}) }}>
                        {selectable && <span aria-hidden="true" style={{ position:'absolute', left:12, top:'50%', transform:'translateY(-50%)', width:20, height:20, borderRadius:5, border:`2px solid ${selOn ? WA.green : WA.subText}`, background: selOn ? WA.green : 'transparent', color:'#fff', fontSize:13, fontWeight:800, display:'flex', alignItems:'center', justifyContent:'center' }}>{selOn ? '✓' : ''}</span>}
                        <div className="wa-bubble" style={{
                          direction:'rtl',
                          maxWidth:'65%', minWidth:90,
                          padding:'6px 9px 22px 9px',
                          borderRadius: bubbleRadius,
                          background: bubbleColor,
                          color: WA.bodyText,
                          fontSize:14.2, lineHeight:1.55,
                          wordBreak:'break-word',
                          boxShadow:'0 1px 0.5px rgba(0,0,0,.18)',
                          position:'relative',
                          opacity: isOptimistic ? 0.75 : 1,
                          transition:'opacity .3s',
                        }}>
                          {!isOptimistic && !selMode && <ChatMsgMenu text={msg.message} isOut={isOut} WA={WA} lang={lang} bg={bubbleColor}
                            myReaction={msg.reactions?.find(r => r.dir === 'out')?.emoji || ''}
                            onReact={emo => acts.current.reactTo(msg, emo)}
                            onReply={() => { setReplyTo(acts.current.msgRef(msg)); setTimeout(() => inputRef.current?.focus(), 30) }}
                            onForward={() => setFwd([acts.current.msgRef(msg)])}
                            onSelect={() => { setSelMode(true); setSelIds([acts.current.msgRef(msg)]) }}
                            onSaveTemplate={text => {
                            const he = /[\u0590-\u05FF]/.test(text)
                            const lead = acts.current.chatLead || {}
                            const body = messageToTemplate(text, lead)
                            setEditTpl({ tpl: { cat: 'personal', he: '', en: '', he_title: '', en_title: '', project: leadProperty(lead) || '' }, initial: he ? { he: body, en: '' } : { he: '', en: body }, lang: he ? 'he' : 'en', create: true })
                          }}/>}
                          {/* our messages on the right (tail bottom-right), the contact's on the left (tail bottom-left) */}
                          {isLastInGroup && isOut && (
                            <svg style={{ position:'absolute', bottom:0, right:-8, width:9, height:13 }} viewBox="0 0 9 13" aria-hidden="true">
                              <path d="M0 0 Q0 10 9 13 L0 13 Z" fill={bubbleColor}/>
                            </svg>
                          )}
                          {isLastInGroup && !isOut && (
                            <svg style={{ position:'absolute', bottom:0, left:-8, width:9, height:13 }} viewBox="0 0 9 13" aria-hidden="true">
                              <path d="M9 0 Q9 10 0 13 L9 13 Z" fill={bubbleColor}/>
                            </svg>
                          )}
                          {msg.quoted && (
                            <div style={{ borderInlineStart:`4px solid ${msg.quoted.out ? WA.green : '#53BDEB'}`, background: isDark ? 'rgba(0,0,0,.22)' : 'rgba(0,0,0,.05)', borderRadius:6, padding:'5px 8px', marginBottom:5, fontSize:12.5, color: WA.subText, direction:'rtl', maxHeight:54, overflow:'hidden' }}>
                              <div style={{ fontWeight:700, color: msg.quoted.out ? WA.green : '#53BDEB', fontSize:12 }}>{msg.quoted.out ? 'אתם' : contactLabel}</div>
                              {msg.quoted.text}
                            </div>
                          )}
                          {msg.media && (msg.kind === 'imageMessage' || msg.kind === 'stickerMessage') && (
                            <button onClick={() => msg.media.url && setLightbox(msg.media.url)} style={{ display:'block', padding:0, border:'none', background:'none', cursor: msg.media.url ? 'zoom-in' : 'default', margin:'-2px -5px 4px', borderRadius:6, overflow:'hidden', minWidth:0, minHeight:0 }}>
                              <img src={msg.media.url || msg.media.thumb} alt="" loading="lazy" onError={e => { if (msg.media.thumb && e.currentTarget.src !== msg.media.thumb) e.currentTarget.src = msg.media.thumb }} style={{ display:'block', maxWidth:300, width:'100%', maxHeight:320, objectFit:'cover' }}/>
                            </button>
                          )}
                          {msg.media?.url && msg.kind === 'videoMessage' && (
                            <video src={msg.media.url} poster={msg.media.thumb || undefined} controls preload="none" style={{ display:'block', maxWidth:300, width:'100%', borderRadius:6, margin:'-2px -5px 4px' }}/>
                          )}
                          {msg.media?.url && msg.kind === 'audioMessage' && (
                            <audio src={msg.media.url} controls preload="none" style={{ display:'block', width:250, maxWidth:'100%', height:36, margin:'2px 0 4px' }}/>
                          )}
                          {msg.media?.url && msg.kind === 'documentMessage' && (
                            <a href={msg.media.url} target="_blank" rel="noreferrer" style={{ display:'flex', alignItems:'center', gap:9, padding:'8px 10px', marginBottom:4, background: isDark ? 'rgba(0,0,0,.22)' : 'rgba(0,0,0,.05)', borderRadius:6, color: WA.bodyText, textDecoration:'none' }}>
                              <BIcon name="doc" size={26} sw={1.4}/>
                              <span style={{ fontSize:13, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', maxWidth:200 }}>{msg.media.name || 'מסמך'}</span>
                              <span style={{ marginInlineStart:'auto', fontSize:12, color: WA.green, fontWeight:700 }}>הורדה</span>
                            </a>
                          )}
                          {msg.location?.latitude && (
                            <a href={`https://maps.google.com/?q=${msg.location.latitude},${msg.location.longitude}`} target="_blank" rel="noreferrer" style={{ display:'block', padding:'8px 10px', marginBottom:4, background: isDark ? 'rgba(0,0,0,.22)' : 'rgba(0,0,0,.05)', borderRadius:6, color: WA.bodyText, textDecoration:'none', fontSize:13 }}>
                              <BIcon name="pin" size={15} style={{ display:'inline-block', verticalAlign:'-3px', marginInlineEnd:4 }}/>{msg.location.nameLocation || msg.location.address || 'מיקום'} <span style={{ color: WA.green, fontWeight:700 }}>· פתיחה במפה</span>
                            </a>
                          )}
                          {msg.contactCard && (
                            <div style={{ padding:'8px 10px', marginBottom:4, background: isDark ? 'rgba(0,0,0,.22)' : 'rgba(0,0,0,.05)', borderRadius:6, fontSize:13 }}><BIcon name="person" size={15} style={{ display:'inline-block', verticalAlign:'-3px', marginInlineEnd:4 }}/>{msg.contactCard.displayName || 'איש קשר'}</div>
                          )}
                          {msg.file && (
                            <div style={{ display:'flex', alignItems:'center', gap:9, padding:'7px 9px', marginBottom: (msg.message && msg.message !== msg.file.name) ? 5 : 0, background: isDark ? 'rgba(0,0,0,.20)' : 'rgba(0,0,0,.05)', borderRadius:7, direction:'rtl' }}>
                            {msg.file.preview
                                ? <img src={msg.file.preview} alt="" style={{ width:40, height:40, borderRadius:5, objectFit:'cover', flexShrink:0 }}/>
                                : <span style={{ flexShrink:0 }}><BIcon name={msg.file.type?.startsWith('image/') ? 'image' : 'file'} size={24} sw={1.4}/></span>}
                              <span style={{ fontSize:12.5, color: WA.bodyText, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', maxWidth:180 }}>{msg.file.name}</span>
                            </div>
                          )}
                          {(!msg.file || (msg.message && msg.message !== msg.file.name)) && msg.message && (
                            <div style={{ direction:'rtl', unicodeBidi:'plaintext', textAlign:'right', wordBreak:'break-word', whiteSpace:'pre-wrap' }}><WAText text={msg.message}/></div>
                          )}
                          <div style={{ position:'absolute', bottom:5, left:8, display:'flex', alignItems:'center', gap:3, direction:'ltr', userSelect:'none' }}>
                            <span style={{ fontSize:11, color: WA.subText }}>{fmtTime(msg.created_at)}</span>
                            {isOut && <TickMark status={isOptimistic ? (msg.status === 'sent' ? 'sent' : 'sending') : (msg.status || 'sent')} WA={WA}/>}
                          </div>
                          {hasReacts && (
                            <div aria-label={`תגובות: ${msg.reactions.map(r => r.emoji).join(' ')}`} title={msg.reactions.map(r => `${r.dir === 'out' ? 'אתם' : contactLabel}: ${r.emoji}`).join('\n')}
                              style={{ position:'absolute', bottom:-17, [isOut ? 'right' : 'left']:10, display:'flex', alignItems:'center', gap:1, padding:'1px 6px', height:24, borderRadius:12, background: isDark ? '#202C33' : '#FFFFFF', border:`1px solid ${isDark ? '#0B141A' : '#E9EDEF'}`, boxShadow:'0 1px 3px rgba(11,20,26,.18)', fontSize:15, lineHeight:1, direction:'ltr', userSelect:'none' }}>
                              {msg.reactions.map(r => <span key={r.dir}>{r.emoji}</span>)}
                              {msg.reactions.length > 1 && <span style={{ fontSize:11.5, color: WA.subText, marginInlineStart:3 }}>{msg.reactions.length}</span>}
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })
                  return items
  }, [foldedMsgs, isDark, selMode, selIds, lang, contactLabel, shownN]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`wa-root${contact ? ' wa-has-contact' : ''}`} style={{
      display:'flex', flexDirection:'column',
      flex:1, minHeight:0,
      overflow:'hidden',
      fontFamily:'Rubik,"Segoe UI","Helvetica Neue","Noto Sans Hebrew",Arial,sans-serif',
      background: WA.panelBg,
      colorScheme: isDark ? 'dark' : 'light',
      transition: 'background .25s ease',
    }}>

      {/* ── CSS keyframes ─────────────────────────────────────────────────── */}
      <style>{`
        @keyframes wa-spin { to { transform: rotate(360deg); } }
        /* a bubble's ▾ menu (copy · save as a template) shows on hover, like WhatsApp Web */
        .wa-bubble .wa-bub-btn { opacity: 0; transition: opacity .12s; }
        .wa-bubble:hover .wa-bub-btn, .wa-bub-btn[aria-expanded="true"], .wa-bub-btn:focus-visible { opacity: 1; }
        @media (hover: none) { .wa-bubble .wa-bub-btn { opacity: .55; } }
        .wa-bub-item:hover { background: rgba(127,127,127,.12) !important; }
        .wa-done-btn { flex-shrink:0; width:24px; height:24px; min-height:0; min-width:0; padding:0; border-radius:50%; border:1px solid ${WA.border}; background:${WA.panelBg}; color:${WA.green}; font-size:13px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; opacity:0; transition:opacity .12s, background .12s, transform .12s; }
        .wa-row:hover .wa-done-btn, .wa-done-btn:focus-visible { opacity:1; }
        .wa-done-btn:hover { background:${WA.green}; color:#fff; border-color:${WA.green}; transform:scale(1.08); }
        @media (hover: none) { .wa-done-btn { opacity:.85; } }
        .wa-wb-btn { height:28px; min-height:0; padding:0 12px; border-radius:999px; border:1px solid ${WA.border}; background:transparent; color:${WA.bodyText}; font:inherit; font-size:12.5px; font-weight:700; cursor:pointer; white-space:nowrap; }
        .wa-wb-btn:hover:not(:disabled) { background:${WA.hoverRow}; }
        .wa-wb-btn.pri { background:${WA.green}; border-color:${WA.green}; color:#fff; }
        .wa-wb-btn:disabled { opacity:.45; cursor:default; }
        .wa-ibtn { width:34px; height:34px; min-width:0; min-height:0; padding:0; border-radius:50%; background:transparent; border:none; color:${WA.subText}; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0; transition:background .12s, color .12s; }
        .wa-ibtn:hover:not(:disabled) { background:${WA.hoverRow}; color:${WA.bodyText}; }
        .wa-ibtn:disabled { opacity:.35; cursor:default; }
        .wa-ibtn:focus-visible, .wa-wb-btn:focus-visible { outline:2px solid ${WA.green}; outline-offset:2px; }
        .wa-bub-emo { transition: transform .12s; } @media (hover:hover) and (pointer:fine){.wa-bub-emo:hover { transform: scale(1.22); }}
        ${SPLITTER_CSS}
        /* Phone: one pane at a time, like the WhatsApp app — the chat list, then the open chat with a back arrow */
        @media (max-width: 760px) {
          .wa-root .wa-rail, .wa-root .wa-acct, .wa-root .wa-nav, .wa-root .wa-spl { display: none !important; }
          .wa-root .wa-listpane { width: 100% !important; flex: 1 1 auto !important; border-left: none !important; }
          .wa-root.wa-has-contact .wa-listpane { display: none !important; }
          .wa-root:not(.wa-has-contact) .wa-chatpane { display: none !important; }
          .wa-root .wa-back, .wa-root .wa-call { display: flex !important; }
          .wa-root .wa-chathead { padding: 0 8px !important; gap: 8px !important; }
          .wa-root .wa-cname { min-width: 72px !important; }
          .wa-root .wa-chathead { overflow-x: auto; scrollbar-width: none; }
          /* the list header already says "connected": the strip above only took height from the conversation */
          .wa-root .wa-statusbar { display: none !important; }
        }
        @keyframes wa-toast-in { from { opacity:0; transform: translateX(-50%) translateY(16px); } to { opacity:1; transform: translateX(-50%) translateY(0); } }
        @keyframes wa-fade-in { from { opacity:0; } to { opacity:1; } }
        .wa-row-spinner { width:14px; height:14px; border-radius:50%; border:2px solid transparent; border-top-color:${WA.green}; animation:wa-spin 0.7s linear infinite; flex-shrink:0; }
        /* Smooth, comfortable scrolling for the contacts/names list */
        .wa-contacts-scroll {
          scroll-behavior: smooth;
          -webkit-overflow-scrolling: touch;
          overscroll-behavior: contain;
          scrollbar-width: thin;
          scrollbar-color: ${WA.subText}66 transparent;
          scrollbar-gutter: stable;
        }
        .wa-contacts-scroll::-webkit-scrollbar { width: 7px; }
        .wa-contacts-scroll::-webkit-scrollbar-track { background: transparent; }
        .wa-contacts-scroll::-webkit-scrollbar-thumb {
          background: ${WA.subText}55; border-radius: 8px;
          border: 2px solid transparent; background-clip: padding-box;
          transition: background-color .15s;
        }
        .wa-contacts-scroll:hover::-webkit-scrollbar-thumb { background: ${WA.green}; background-clip: padding-box; }
      `}</style>

      {/* Not configured on Vercel: say exactly what to set, instead of an empty chat */}
      {status === 'notConfigured' && (
        <div role="alert" style={{ flexShrink:0, direction:'rtl', padding:'10px 16px', background:'rgba(180,69,63,.12)', borderBottom:'1px solid rgba(180,69,63,.4)', color:'#FF9A9A', fontSize:13, lineHeight:1.6 }}>
          <BIcon name="alert" size={14} style={{ display:'inline-block', verticalAlign:'-2px' }}/> <b>Green API לא מחובר לאתר.</b> ב-Vercel → Settings → Environment Variables חסרים: <code dir="ltr">{(statusMissing.length ? statusMissing : ['WA_GREENAPI_INSTANCE', 'WA_GREENAPI_TOKEN']).join(', ')}</code>. בלי זה אין היסטוריה, אין שליחה ואין הודעה אוטומטית ללידים.
        </div>
      )}
      {lightbox && (
        <div onClick={() => setLightbox(null)} style={{ position:'fixed', inset:0, zIndex:10000, background:'rgba(0,0,0,.88)', display:'flex', alignItems:'center', justifyContent:'center', cursor:'zoom-out' }}>
          <img src={lightbox} alt="" style={{ maxWidth:'92vw', maxHeight:'90vh', borderRadius:8, boxShadow:'0 20px 60px rgba(0,0,0,.6)' }}/>
        </div>
      )}

      {/* ── Delete Confirmation Modal ─────────────────────────────────────── */}
      {deleteConfirm && (
        <div
          onClick={e => e.target===e.currentTarget && setDeleteConfirm(null)}
          style={{ position:'fixed', inset:0, zIndex:9999, background: WA.modalOverlay, display:'flex', alignItems:'center', justifyContent:'center', animation:'wa-fade-in .15s ease' }}>
          <div style={{ background: WA.modalBg, borderRadius:14, padding:28, width:360, direction:'rtl', boxShadow:'0 24px 64px rgba(0,0,0,.35)', border:`1px solid ${WA.border}` }}>
            <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:16 }}>
              <div style={{ width:42, height:42, borderRadius:'50%', background:'rgba(180,69,63,.15)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                <Icon path={ICONS.trash} size={20}/>
              </div>
              <div style={{ fontSize:17, fontWeight:700, color: WA.bodyText }}>מחק איש קשר?</div>
            </div>
            <div style={{ fontSize:14, color: WA.subText, lineHeight:1.7, marginBottom:22 }}>
              האם אתה בטוח שברצונך למחוק את <strong style={{ color: WA.bodyText }}>"{deleteConfirm.name||deleteConfirm.phone}"</strong>?<br/>
              פעולה זו תסיר את כל ההיסטוריה ולא ניתן לבטל אותה מיד.
            </div>
            <div style={{ display:'flex', gap:10 }}>
              <button
                onClick={confirmDeleteLead}
                style={{ flex:1, padding:'12px 0', background:'#B4453F', border:'none', borderRadius:9, color:'#fff', fontSize:14, fontWeight:700, cursor:'pointer', fontFamily:'inherit', transition:'filter .15s' }}
                onMouseEnter={e => e.currentTarget.style.filter='brightness(1.1)'}
                onMouseLeave={e => e.currentTarget.style.filter='brightness(1)'}>
                מחק
              </button>
              <button
                onClick={() => setDeleteConfirm(null)}
                style={{ flex:1, padding:'12px 0', background: WA.inputBg, border:`1px solid ${WA.border}`, borderRadius:9, color: WA.subText, fontSize:14, cursor:'pointer', fontFamily:'inherit' }}>
                ביטול
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── New Chat Modal ────────────────────────────────────────────────── */}
      {newChatOpen && (
        <div style={{ position:'fixed', inset:0, zIndex:9999, background: WA.modalOverlay, display:'flex', alignItems:'center', justifyContent:'center', animation:'wa-fade-in .15s ease' }}
          onClick={e => e.target===e.currentTarget && setNewChat(false)}>
          <div style={{ background: WA.modalBg, borderRadius:14, padding:28, width:380, direction:'rtl', boxShadow:'0 20px 60px rgba(0,0,0,.3)', border:`1px solid ${WA.border}` }}>
            <div style={{ fontSize:17, fontWeight:700, color: WA.bodyText, marginBottom:6 }}>שיחה חדשה</div>
            <div style={{ fontSize:12.5, color: WA.subText, marginBottom:16 }}>הכנס מספר טלפון</div>
            <input autoFocus value={newPhone} onChange={e=>setNewPhone(e.target.value)}
              onKeyDown={e=>e.key==='Enter'&&startNewChat()}
              placeholder="972XXXXXXXXX  או  05XXXXXXXX"
              style={{ width:'100%', padding:'12px 14px', border:`1.5px solid ${WA.border}`, borderRadius:8, color: WA.bodyText, background: WA.inputFieldBg, fontSize:14, fontFamily:'inherit', outline:'none', direction:'ltr', marginBottom:18, boxSizing:'border-box', transition:'border-color .15s' }}
              onFocus={e=>e.target.style.borderColor=WA.green}
              onBlur={e=>e.target.style.borderColor=WA.border}/>
            <div style={{ display:'flex', gap:10 }}>
              <button onClick={startNewChat}
                style={{ flex:1, padding:'12px 0', background: WA.green, border:'none', borderRadius:8, color:'#fff', fontSize:14, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>
                התחל שיחה
              </button>
              <button onClick={()=>{setNewChat(false);setNewPhone('')}}
                style={{ flex:1, padding:'12px 0', background: WA.inputBg, border:`1px solid ${WA.border}`, borderRadius:8, color: WA.subText, fontSize:14, cursor:'pointer', fontFamily:'inherit' }}>
                ביטול
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Undo Toast ────────────────────────────────────────────────────── */}
      {pendingDelete && (
        <div style={{
          position:'fixed', bottom:28, left:'50%', transform:'translateX(-50%)',
          zIndex:9998, background: isDark ? '#1A2B33' : '#2A2A2A',
          color:'#fff', borderRadius:10, padding:'13px 20px',
          display:'flex', gap:14, alignItems:'center',
          boxShadow:'0 6px 24px rgba(0,0,0,.35)',
          border:`1px solid ${isDark ? '#2D3E47' : '#444'}`,
          animation:'wa-toast-in .2s ease',
          whiteSpace:'nowrap',
        }}>
          <span style={{ fontSize:14 }}>"{pendingDelete.lead.name||pendingDelete.lead.phone}" נמחק</span>
          <button onClick={undoDelete}
            style={{ background: WA.green, border:'none', borderRadius:7, color:'#fff', fontSize:13, fontWeight:700, padding:'6px 14px', cursor:'pointer', fontFamily:'inherit' }}>
            בטל
          </button>
        </div>
      )}

      {/* ── Top Status Bar ───────────────────────────────────────────────── */}
      {status && status !== 'authorized' && !blockedQuota && <div className="wa-statusbar" style={{ height:48, background: WA.inputBg, borderBottom:`1px solid ${WA.topBorder}`, display:'flex', alignItems:'center', padding:'0 18px', gap:10, flexShrink:0, direction:'rtl', transition:'background .25s' }}>
        <svg width="18" height="18" viewBox="0 0 24 24" style={{ flexShrink:0 }}>
          <circle cx="12" cy="12" r="4.5" fill={statusColor}/>
          {[0,45,90,135,180,225,270,315].map(a => {
            const rad = (a * Math.PI) / 180
            return <line key={a} x1={12+Math.cos(rad)*6.5} y1={12+Math.sin(rad)*6.5} x2={12+Math.cos(rad)*9.5} y2={12+Math.sin(rad)*9.5} stroke={statusColor} strokeWidth="2" strokeLinecap="round"/>
          })}
        </svg>
        <span className="wa-acct" style={{ fontSize:13.5, fontWeight:600, color: WA.bodyText }}>{ACCOUNT_EMAIL}</span>
        <div style={{ flex:1 }}/>
        <span style={{ fontSize:12, color: WA.subText }}>Green API · </span>
        <span style={{ fontSize:12, fontWeight:600, color: statusColor }}>{statusLabel}</span>
        <button onClick={fetchStatus}
          style={{ width:28, height:28, borderRadius:'50%', background:'transparent', border:`1px solid ${WA.border}`, color: WA.subText, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', fontSize:14, marginRight:4 }}
          title="רענן סטטוס"
          onMouseEnter={e=>e.currentTarget.style.borderColor=WA.green}
          onMouseLeave={e=>e.currentTarget.style.borderColor=WA.border}>↻</button>
      </div>}

      {blockedQuota && (
        <div role="alert" style={{ display:'flex', alignItems:'center', gap:10, flexWrap:'wrap', padding:'10px 18px', background:'#FEF3C7', borderBottom:'1px solid #B98128', color:'#78350F', fontSize:13, lineHeight:1.5, direction:'rtl', flexShrink:0 }}>
          <BIcon name="alert" size={16}/>
          <span style={{ flex:1, minWidth:220 }}>
            <b>וואטסאפ מחובר, אבל אי אפשר לשלוח הודעות ללקוחות.</b> המכסה החודשית של התוכנית החינמית ב-Green API נגמרה{quota.since ? ` (מאז ${new Date(quota.since).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' })})` : ''}, ולכן כל שליחה למספר חדש נדחית.
            {' '}שדרגו את ה-Instance לתוכנית Business. מיד אחרי השדרוג השליחה חוזרת, והלידים שלא קיבלו הודעת פתיחה יופיעו ב"אוטומציות ← היום" לשליחה בלחיצה אחת.
          </span>
          <a href={GREEN_CONSOLE} target="_blank" rel="noopener noreferrer" style={{ background:'#8A5A12', color:'#fff', borderRadius:8, padding:'7px 14px', fontWeight:700, textDecoration:'none', whiteSpace:'nowrap' }}>לשדרוג ב-Green API ↗</a>
          <button onClick={fetchStatus} style={{ background:'transparent', border:'1px solid #8A5A12', color:'#78350F', borderRadius:8, padding:'6px 12px', fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>בדוק שוב</button>
        </div>
      )}

      {/* ── Main Layout ──────────────────────────────────────────────────── */}
      {/* flex:1, minHeight:0 — critical for contained scroll in flex child */}
      <div style={{ flex:1, minHeight:0, display:'flex', flexDirection:'row', overflow:'hidden', direction:'rtl', background: WA.panelBg }}>

        {/* ═══════════════ CHAT WINDOW (left, fills remaining space) ════════ */}
        {/* overflow:hidden isolates internal scroll from page scroll. order:3
            places it on the LEFT (names list sits on the right, RTL-correct).  */}
        <Splitter axis="x" className="wa-spl" style={{ order: 3 }} min={LIST_W[0]} grows={-1} label="גרירה לשינוי רוחב רשימת השיחות"
          max={() => Math.min(LIST_W[1], (listPaneRef.current?.parentElement?.getBoundingClientRect().width || 1200) - 420)}
          get={() => listPaneRef.current?.getBoundingClientRect().width || listW}
          apply={v => { if (listPaneRef.current) listPaneRef.current.style.width = `${v}px` }}
          commit={saveListW} reset={() => { if (listPaneRef.current) listPaneRef.current.style.width = `${LIST_DEFAULT}px`; saveListW(LIST_DEFAULT) }}/>
        <div className="wa-chatpane" {...(contact ? drop.bind : {})} style={{ order:3, flex:'1 1 0', minWidth:0, display:'flex', flexDirection:'column', overflow:'hidden', background: WA.chatBg, backgroundImage: DOODLE, backgroundRepeat:'repeat', transition:'background .25s', position:'relative' }}>
          <DropOverlay show={drop.dragging} lang={lang} WA={WA}/>
          {contact ? (
            <>
              {/* ── Chat Header (flex: 0 0 auto) ── */}
              <div className="wa-chathead" style={{ flexShrink:0, height:62, background: WA.inputBg, borderBottom:`1px solid ${WA.border}`, display:'flex', alignItems:'center', padding:'0 16px', gap:12, direction:'rtl', transition:'background .25s' }}>
                {/* Phone only: back to the chat list (the arrow points right in RTL, as in WhatsApp) */}
                <button className="wa-back" onClick={()=>setContact(null)} aria-label="חזרה לרשימת השיחות" title="חזרה"
                  style={{ display:'none', width:40, height:40, borderRadius:'50%', background:'transparent', border:'none', color: WA.bodyText, cursor:'pointer', alignItems:'center', justifyContent:'center', flexShrink:0, minWidth:0, minHeight:0, padding:0, marginInlineStart:-6 }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={lang === 'en' ? { transform:'scaleX(-1)' } : undefined}><path d="m9 18 6-6-6-6"/></svg>
                </button>
                <Avatar c={contactView} size={40} lang={lang}/>
                <div className="wa-cname" style={{ flex:1, minWidth:96, overflow:'hidden' }}>
                  <div style={{ fontWeight:600, fontSize:15, color: WA.bodyText, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                    {/* a click renames — in the CRM and in the office phone's WhatsApp contacts (lib/wa-book.js), both ways */}
                    {contactView?.office || contactView?.self ? nameOf(contactView, lang) : (
                      <ChatNameEdit name={hasName(contactView) ? nameOf(contactView, lang) : ''} lead={crmRow} phone={contact.phone} lang={lang} WA={WA}
                        project={(crmRow && leadProject(crmRow)) || leadProperty(chatLead || {}) || ''}
                        onUpdateLead={onUpdateLead}
                        onSaved={n => { if (!crmRow) setGreenChats(prev => prev.map(c => (tail9(c.phone) === tail9(contact.phone) ? { ...c, name: n } : c))) }}>
                        {nameOf(contactView, lang)}
                      </ChatNameEdit>
                    )}
                  </div>
                  <div style={{ fontSize:12, color: WA.subText, display:'flex', gap:6, alignItems:'center', minWidth:0 }}>
                    {nameOf(contactView, lang) !== fmtLocal(contact.phone) && <span dir="ltr" style={{ unicodeBidi:'isolate', flexShrink:0, whiteSpace:'nowrap' }}>{fmtLocal(contact.phone)}</span>}
                    {contactView?.waName && contactView.waName !== nameOf(contactView, lang) && <span style={{ overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>· ~{contactView.waName}</span>}
                  </div>
                </div>
                {/* desktop: one row next to the name that scrolls sideways when narrow (the name keeps its room); a phone: a second
                    row that scrolls sideways. Order = what the office does most: get back to them, the stage, the project, notes */}
                {/* a phone: calling is one tap from the conversation */}
                {!contactView?.office && !contactView?.self && <a className="wa-ibtn wa-call" href={`tel:+${intlPhone(contact.phone)}`} aria-label={`התקשרות ל${nameOf(contactView, lang)}`} style={{ display:'none', width:44, height:44, color: WA.bodyText }}><UIcon name="phone" size={21}/></a>}
                <div className="wa-head-tools">
                {!contactView?.office && !contactView?.self && (crmRow ? onUpdateLead : true) && (
                  // "לחזור אליהם": one click on a time = a follow-up task + a WhatsApp reminder; a chat that isn't a lead is
                  // saved as one with the task (social-wa-lead), so a callback never waits for "add as a lead" first
                  <FollowUpButton quick size="sm" lang={lang} label={lang === 'en' ? 'Get back to them' : 'לחזור אליהם'}
                    lead={crmRow || { name: hasName(contactView) ? nameOf(contactView, lang) : (contactView?.waName || ''), tasks: [] }}
                    onSave={crmRow ? (p => onUpdateLead(crmRow.id, p))
                      : ((p, task) => createChatLead({ phone: contact.phone, name: hasName(contactView) ? nameOf(contactView, lang) : (contactView?.waName || ''), leadStatus: 'new', task })
                        .then(d => { if (d.lead) onLeadAdded?.(d.lead); return true }))}/>
                )}
                <style>{LP_CSS}</style>
                {/* a chat that isn't a lead: picking a stage saves it as a lead in that stage */}
                {!crmRow && !contactView?.office && !contactView?.self && onLeadAdded && (
                  <StageMenu noLead lang={lang} stageLabels={stageLabels} WA={WA}
                    onChange={st => createChatLead({ phone: contact.phone, name: hasName(contactView) ? nameOf(contactView, lang) : (contactView?.waName || ''), leadStatus: st })
                      .then(d => { if (d.lead) onLeadAdded(d.lead) }).catch(() => {})}/>
                )}
                {crmRow && onUpdateLead && <>
                  {onUpdateStatus && <StageMenu lead={crmRow} lang={lang} stageLabels={stageLabels} WA={WA} onChange={st => onUpdateStatus(crmRow, st)}/>}
                  <ProjectChip lead={crmRow} projects={projects} lang={lang} onAssign={patch => onUpdateLead(crmRow.id, patch)}/>
                  <NotesButton lead={crmRow} lang={lang} size="sm" onSave={p => onUpdateLead(crmRow.id, p)}/>
                  <AiNoteButton lead={crmRow} lang={lang} stageLabels={stageLabels} WA={WA} onUpdateLead={onUpdateLead} onStage={st => onUpdateStatus?.(crmRow, st)}/>
                </>}
                {(() => { const w = waitOf(contactView || contact); return w.waiting ? (
                  <button type="button" className="wa-wb-btn" onClick={() => markDone([contactView || contact])} title={`ממתינים ${fmtWait(w.mins)} · להוריד מ״ממתינים לתשובה״ (יחזור אם יכתבו שוב)`}
                    style={{ height:32, flexShrink:0, color: WA.green, borderColor: `${WA.green}66` }}>✓ טופל</button>
                ) : null })()}
                {/* the templates live in the message box ("תבניות", the suggestions strip) — a third copy here only pushed the
                    lead's tools out of sight */}
                {onOpenLead && crmRow && (
                  <button type="button" className="wa-ibtn wa-card-btn" onClick={() => onOpenLead(crmRow)} title={lang === 'en' ? "Open the lead's card" : 'פתיחת כרטיס הליד'} aria-label={lang === 'en' ? "Open the lead's card" : 'פתיחת כרטיס הליד'}
                    style={{ border:`1px solid ${WA.border}` }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M15 8h3M15 12h3M6 16h12"/></svg>
                  </button>
                )}
                </div>
                {[
                  // a chat that isn't in the list (or the only one) has nowhere to go — the arrows used to look live and do nothing;
                  // in Hebrew "previous" points right
                  { delta:-1, disabled:contactIdx<=0,                                    d: lang === 'en' ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6', title: lang === 'en' ? 'Previous chat' : 'השיחה הקודמת ברשימה' },
                  { delta:+1, disabled:contactIdx<0 || contactIdx>=contactList.length-1, d: lang === 'en' ? 'm9 18 6-6-6-6' : 'm15 18-6-6 6-6', title: lang === 'en' ? 'Next chat' : 'השיחה הבאה ברשימה' },
                ].map(({ delta, disabled, d, title }) => (
                  <button key={delta} type="button" title={title} aria-label={title} disabled={disabled} className="wa-nav wa-ibtn"
                    onClick={()=>!disabled&&selectContact(contactList[contactIdx+delta])}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d}/></svg>
                  </button>
                ))}
                <button type="button" className="wa-nav wa-ibtn" onClick={()=>fetchMsgs(contact.phone)} title={lang === 'en' ? 'Reload the conversation' : 'רענון השיחה'} aria-label={lang === 'en' ? 'Reload the conversation' : 'רענון השיחה'}>
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/></svg>
                </button>
                <button type="button" className="wa-nav wa-ibtn" onClick={()=>setContact(null)} title={lang === 'en' ? 'Close the conversation' : 'סגירת השיחה'} aria-label={lang === 'en' ? 'Close the conversation' : 'סגירת השיחה'}>
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
                </button>
              </div>

              {/* a chat that isn't a lead: "עוד לא ליד" + "הוספה כליד" (name, project, stage, get back to them, note) and the
                  conversation's project in one click (src/ChatAddLead.jsx) */}
              {!crmRow && !contactView?.office && !contactView?.self && (
                <ChatNoLeadBar key={chatPhone} phone={contact.phone} name={hasName(contactView) ? nameOf(contactView, lang) : (contactView?.waName || '')}
                  projects={projects} suggest={chatProjectHint} lang={lang} stageLabels={stageLabels} WA={WA} isDark={isDark} onCreated={row => onLeadAdded?.(row)}/>
              )}

              {/* ── Messages Area (flex: 1 1 auto, ISOLATED SCROLL) ── */}
              <div ref={scrollRef} className="wa-msgs"
                onScroll={() => {
                  if (!scrollRef.current) return
                  const { scrollTop, scrollHeight, clientHeight } = scrollRef.current
                  isNearBottom.current = scrollHeight - scrollTop - clientHeight < 80
                  if (scrollTop < 120 && !keepScroll.current && foldedMsgs.length > shownN) acts.current.showEarlier()
                }}
                style={{
                  flex:'1 1 auto',
                  minHeight:0,           /* lets this shrink below content height */
                  overflowY:'auto',
                  overscrollBehavior:'contain',  /* prevents page scroll chain */
                  padding:'16px 7%',
                  display:'flex',
                  flexDirection:'column',
                  gap:0,
                  scrollBehavior:'smooth',
                }}>
                {fetchError && msgs.length > 0 && !loading && (
                  <div style={{ position:'sticky', top:0, zIndex:2, alignSelf:'center', marginBottom:8, padding:'6px 12px', borderRadius:20, background: isDark ? '#3B2A1A' : '#FFF4E0', color: isDark ? '#E3B566' : '#8A5A00', fontSize:12, fontWeight:600, direction:'rtl', boxShadow:'0 2px 6px rgba(0,0,0,.15)', display:'flex', gap:8, alignItems:'center' }}>
                    <BIcon name="alert" size={13} style={{ display:'inline-block', verticalAlign:'-2px' }}/> לא הצלחנו לרענן · מנסים שוב אוטומטית
                    <button onClick={() => fetchMsgs(contact.phone)} style={{ background:'none', border:'none', color:'inherit', textDecoration:'underline', cursor:'pointer', fontFamily:'inherit', fontSize:12, padding:0, minHeight:0, minWidth:0 }}>עכשיו</button>
                  </div>
                )}
                {!loading && <LeadFormCard card={formCard} WA={WA} isDark={isDark} lang={lang}/>}
                {loading ? (
                  <div style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center', flexDirection:'column', gap:16, color: WA.subText, minHeight:200 }}>
                    <div style={{ width:44, height:44, borderRadius:'50%', border:`4px solid ${WA.border}`, borderTopColor: WA.green, animation:'wa-spin 0.75s linear infinite' }}/>
                    <div style={{ fontSize:13.5, direction:'rtl' }}>טוען היסטוריית שיחה...</div>
                  </div>
                ) : msgs.length === 0 ? (
                  <div style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center', flexDirection:'column', gap:14, color: WA.subText, minHeight:200, padding:'0 24px' }}>
                    {fetchError ? (
                      <>
                        <div style={{ width:64, height:64, borderRadius:'50%', background:'rgba(180,69,63,.08)', display:'flex', alignItems:'center', justifyContent:'center' }}>
                          <BIcon name="alert" size={28} sw={1.4}/>
                        </div>
                        <div style={{ fontSize:14, fontWeight:600, color:'#B4453F', direction:'rtl', textAlign:'center' }}>לא ניתן לטעון את ההיסטוריה</div>
                        <div style={{ fontSize:12, color: WA.subText, direction:'rtl', textAlign:'center', lineHeight:1.6, maxWidth:280 }}>
                          {fetchError.includes('CORS')||fetchError.includes('fetch')||fetchError.includes('network')
                            ? 'שגיאת CORS — הדפדפן חוסם גישה ישירה ל-Green API. הפעל את הטוקן בשרת הביניים.'
                            : fetchError}
                        </div>
                        <button onClick={() => fetchMsgs(contact.phone, { showLoader: true })}
                          style={{ padding:'9px 20px', background: WA.green, border:'none', borderRadius:8, color:'#fff', fontSize:13, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>
                          נסה שוב
                        </button>
                        <div style={{ fontSize:11, color: WA.subText, direction:'rtl', textAlign:'center', opacity:.7 }}>chatId: {intlPhone(contact.phone)}@c.us</div>
                      </>
                    ) : (
                      <>
                        <div style={{ width:72, height:72, borderRadius:'50%', background: isDark ? 'rgba(255,255,255,.06)' : 'rgba(255,255,255,.8)', display:'flex', alignItems:'center', justifyContent:'center', boxShadow:'0 2px 8px rgba(0,0,0,.08)' }}>
                          <Icon path={ICONS.chat} size={32}/>
                        </div>
                        <div style={{ fontSize:14, textAlign:'center', direction:'rtl', lineHeight:1.7, color: WA.subText }}>
                          אין הודעות עדיין<br/>
                          <span style={{ fontSize:12, opacity:.6 }}>שלח הודעה ראשונה</span>
                        </div>
                        <button onClick={() => fetchMsgs(contact.phone, { showLoader: true })}
                          style={{ padding:'7px 18px', background:'transparent', border:`1.5px solid ${WA.border}`, borderRadius:8, color: WA.subText, fontSize:12, cursor:'pointer', fontFamily:'inherit' }}>
                          ↻ טען היסטוריה
                        </button>
                      </>
                    )}
                  </div>
                ) : bubbles}
              </div>

              {saveFiles && att.items.length > 0 && (
                <SaveFilesToTemplate WA={WA} lang={lang} items={att.items} text={input} autoConfig={cfgEff}
                  project={(crmRow && leadProject(crmRow)) || leadProperty(chatLead || {}) || ''}
                  onClose={() => setSaveFiles(false)}
                  onSaved={next => { setCfgLocal(next); onAutoConfigSaved?.(next) }}
                  onNewTemplate={x => { setSaveFiles(false); setEditTpl(x) }}/>
              )}
              {editTpl && (
                <TemplateQuickEdit WA={WA} lang={lang} lead={chatLead} tpl={editTpl.tpl} initial={editTpl.initial} initialLang={editTpl.lang} fromChat={editTpl.fromChat} create={!!editTpl.create}
                  autoConfig={cfgEff} onClose={() => setEditTpl(null)}
                  onSaved={(next, id) => {
                    setCfgLocal(next); onAutoConfigSaved?.(next)
                    // the box now holds the saved wording: no more "changed" note for it
                    if (editTpl.fromChat) setInserted(null)
                    setTplSaved(lang === 'en' ? 'The template was saved' : 'התבנית נשמרה')
                    setTimeout(() => setTplSaved(''), 3500)
                  }}/>
              )}

              {/* ── The templates window: categories · list · a preview of the message for this lead (send now / to the box) ── */}
              {quickOpen && (
                <ChatTemplatePicker WA={WA} lang={lang} msgs={msgs} autoConfig={cfgEff}
                    lead={chatLead}
                    onSend={(text, o) => sendMsg(text, o)}
                    onInsert={putInBox} onEdit={openEdit} onSaved={next => { setCfgLocal(next); onAutoConfigSaved?.(next) }}
                    onClose={() => { setQuickOpen(false); if (!isTouch()) setTimeout(() => inputRef.current?.focus(), 0) }}/>
              )}

              {/* ── Suggestions over the empty box: one click into the box, the round button sends ── */}
              {!quickOpen && !input.trim() && !att.items.length && !tplImg && !editTpl && (
                <ChatQuickChips WA={WA} lang={lang} lead={chatLead} msgs={msgs} autoConfig={cfgEff}
                  onSend={(text, o) => sendMsg(text, o)} onInsert={putInBox} onMore={() => { setQuickOpen(true); setEmoji(false) }}/>
              )}

              {/* ── The message box (always visible, never scrolled away) ── */}
              <input ref={fileRef} type="file" multiple accept={CHAT_ACCEPT} style={{ display:'none' }}
                onChange={e=>{ addFiles(e.target.files); e.target.value='' }}/>
              {selMode ? (
                <div role="toolbar" aria-label={lang === 'en' ? 'Selected messages' : 'הודעות שנבחרו'} style={{ display:'flex', alignItems:'center', gap:12, padding:'12px 16px', background: WA.inputBg, borderTop:`1px solid ${WA.border}`, flexShrink:0 }}>
                  <button type="button" onClick={() => { setSelMode(false); setSelIds([]) }} aria-label={lang === 'en' ? 'Cancel' : 'ביטול'} style={{ width:36, height:36, minHeight:0, borderRadius:'50%', border:'none', background:'transparent', color: WA.subText, cursor:'pointer', fontSize:18 }}>✕</button>
                  <b style={{ flex:1, fontSize:14, color: WA.bodyText }}>{lang === 'en' ? `${selIds.length} selected` : `${selIds.length} נבחרו`}<span style={{ fontWeight:400, fontSize:12, color: WA.subText, marginInlineStart:8 }}>{lang === 'en' ? `up to ${FORWARD_MAX_MSGS} · click messages to pick them` : `עד ${FORWARD_MAX_MSGS} · לחיצה על הודעה בוחרת אותה`}</span></b>
                  <button type="button" disabled={!selIds.length} onClick={() => { const order = new Map(msgs.map((m, k) => [m.id, k])); setFwd([...selIds].sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))) }}
                    style={{ display:'inline-flex', alignItems:'center', gap:8, height:40, padding:'0 18px', borderRadius:999, border:'none', background: WA.green, color:'#fff', fontFamily:'inherit', fontSize:14, fontWeight:700, cursor:'pointer', opacity: selIds.length ? 1 : .5, minHeight:0 }}>
                    <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M14 9V5l7 7-7 7v-4.1c-5 0-8.5 1.6-11 5.1 1-5 4-10 11-11Z"/></svg>
                    {lang === 'en' ? 'Forward' : 'העברה'}
                  </button>
                </div>
              ) : <>
              {replyTo && (
                <div style={{ display:'flex', alignItems:'center', gap:10, padding:'8px 14px 0', background: WA.inputBg, flexShrink:0 }} dir={lang === 'en' ? 'ltr' : 'rtl'}>
                  <div style={{ flex:1, minWidth:0, borderInlineStart:`4px solid ${replyTo.isOut ? WA.green : '#53BDEB'}`, background: isDark ? 'rgba(0,0,0,.22)' : 'rgba(0,0,0,.05)', borderRadius:7, padding:'6px 10px' }}>
                    <div style={{ fontSize:12, fontWeight:700, color: replyTo.isOut ? WA.green : '#53BDEB' }}>{replyTo.isOut ? (lang === 'en' ? 'You' : 'אתם') : (hasName(contactView) ? nameOf(contactView, lang) : (lang === 'en' ? 'Contact' : 'איש קשר'))}</div>
                    <div dir="auto" style={{ fontSize:13, color: WA.subText, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{replyTo.text}</div>
                  </div>
                  <button type="button" onClick={() => setReplyTo(null)} aria-label={lang === 'en' ? 'Cancel the reply' : 'ביטול התשובה'} style={{ width:32, height:32, minHeight:0, borderRadius:'50%', border:'none', background:'transparent', color: WA.subText, cursor:'pointer', fontSize:16 }}>✕</button>
                </div>
              )}
              <ChatComposer WA={WA} lang={lang} leadName={hasName(contactView) && !contactView?.office && !contactView?.self ? String(nameOf(contactView, lang)).split(/\s+/)[0] : ''}
                input={input} setInput={setInput} inputRef={inputRef} onSend={() => sendMsg()} sending={sending}
                canSend={!!(input.trim() || att.items.length || tplImg)}
                attachments={att} onAddFiles={addFiles} isDark={isDark} onSaveFilesToTemplate={() => setSaveFiles(true)}
                tplImg={tplImg && !att.items.length ? tplImg : null} onRemoveTplImg={() => setTplImg(null)}
                inserted={inserted ? { title: inserted.lang === 'en' ? (inserted.tpl.en_title || inserted.tpl.he_title) : (inserted.tpl.he_title || inserted.tpl.en_title) } : null}
                changed={boxChanged} onSaveTemplate={saveTemplate} onUndoTemplate={undoTemplate} saveState={tplSave.state}
                onEditTemplate={inserted ? () => openEdit(inserted.tpl, boxChanged ? { [inserted.lang]: savedWording(inserted.tpl, inserted.lang, input, inserted.marked, chatLead || {}) } : null, inserted.lang, boxChanged) : undefined}
                onClear={() => { setInput(''); setInserted(null); setTplImg(null); inputRef.current?.focus() }}
                savedNote={tplSaved}
                msgLang={chatLead ? chatMsgLang : undefined} bookingBase={cfgEff?.vars?.bookingLink}
                emojiOpen={emoji} onToggleEmoji={() => setEmoji(v => !v)} onPickFile={() => fileRef.current?.click()} onOpenGallery={() => { setGallery(true); setEmoji(false) }}
                templatesOpen={quickOpen} onToggleTemplates={() => { setQuickOpen(v => !v); setEmoji(false) }}/>
              {gallery && <PhotoGalleryPicker open lang={lang} onClose={() => setGallery(false)} room={MAX_FILES - att.items.length}
                project={(crmRow && leadProject(crmRow)) || leadProperty(chatLead || {}) || ''}
                leadName={hasName(contactView) && !contactView?.office && !contactView?.self ? nameOf(contactView, lang) : ''}
                onAdd={(files, links) => { att.addRemote(files, { from: 'gallery' }); setTplImg(null); if (links) setInput(cur => (cur.trim() ? `${cur.trimEnd()}\n\n` : '') + links); setTimeout(() => inputRef.current?.focus(), 30) }}/>}
              </>}
              {fwd && <ChatForward WA={WA} lang={lang} messages={fwd} fromPhone={contact?.phone} authHeader={AUTH_HEADER}
                contacts={allContacts.filter(c => !c.office && !c.self).map(c => ({ phone: c.phone, name: hasName(c) ? nameOf(c, lang) : '' }))}
                onClose={() => setFwd(null)} onDone={() => { setSelMode(false); setSelIds([]) }}/>}
            </>
          ) : (
            /* ── Empty state ── */
            <div style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center', flexDirection:'column', gap:22, color: WA.subText }}>
              <div style={{ width:100, height:100, borderRadius:'50%', background: isDark ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.75)', display:'flex', alignItems:'center', justifyContent:'center', boxShadow:'0 2px 16px rgba(0,0,0,.08)' }}>
                <svg width="54" height="54" viewBox="0 0 24 24" fill={WA.subText+'66'}><path d={ICONS.chat}/></svg>
              </div>
              <div style={{ textAlign:'center', direction:'rtl' }}>
                <div style={{ fontSize:22, fontWeight:300, color: WA.bodyText, letterSpacing:.3, marginBottom:10 }}>WhatsApp Web</div>
                <div style={{ fontSize:14, color: WA.subText, lineHeight:1.8, maxWidth:340 }}>
                  בחר שיחה מהרשימה כדי לצפות בהיסטוריה ולשלוח הודעות
                </div>
              </div>
              <div style={{ width:300, height:1, background: WA.border }}/>
              <div style={{ fontSize:12.5, color: WA.subText, display:'flex', alignItems:'center', gap:6, direction:'rtl' }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" style={{ flexShrink:0 }}><path d={ICONS.lock}/></svg>
                הודעות נשלחות ומתקבלות דרך Green API
              </div>
            </div>
          )}
        </div>

        {/* ═══════════════ CHAT LIST — names, on the RIGHT (340px) ═════════ */}
        {/* order:2 → sits just left of the icon rail, i.e. on the right side. */}
        <div className="wa-listpane" ref={listPaneRef} style={{ order:2, width:listW, flexShrink:0, display:'flex', flexDirection:'column', overflow:'hidden', background: WA.panelBg, borderLeft:`1px solid ${WA.border}`, transition:'background .25s' }}>

          {/* Panel header */}
          <div className={`wa-listhead${status === 'authorized' || !status ? ' is-ok' : ''}`} style={{ height:62, background: WA.inputBg, borderBottom:`1px solid ${WA.border}`, display:'flex', alignItems:'center', padding:'0 10px 0 10px', gap:8, flexShrink:0, direction:'rtl', transition:'background .25s' }}>
            <span style={{ fontWeight:700, fontSize:18, color: WA.bodyText, whiteSpace:'nowrap', flex:1 }}>{lang === 'en' ? 'WhatsApp' : 'וואטסאפ'}</span>
            <button type="button" onClick={fetchStatus} title={lang === 'en' ? 'Check the connection again' : 'בדיקת החיבור מחדש'} style={{ border:'none', cursor:'pointer', fontFamily:'inherit', minHeight:30, minWidth:0, display:'inline-flex', alignItems:'center', background: status==='authorized' ? WA.authBadgeBg : status==='notAuthorized' ? (isDark?'#3B1A1F':'#FEE8EC') : WA.inputBg, color: status==='authorized' ? WA.authBadgeTxt : status==='notAuthorized' ? '#B4485A' : WA.subText, fontSize:11.5, fontWeight:700, padding:'0 11px', lineHeight:1, borderRadius:15, whiteSpace:'nowrap' }}>
              {statusLabel}
            </button>
            {/* New chat */}
            <button onClick={()=>{setNewChat(true);setNewPhone('')}} title="שיחה חדשה"
              style={{ width:32, height:32, borderRadius:7, background:'transparent', border:`1.5px solid ${WA.border}`, color: WA.subText, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', fontSize:22, fontWeight:300, transition:'var(--tr-fast, all .15s)', flexShrink:0 }}
              onMouseEnter={e=>{ e.currentTarget.style.borderColor=WA.green; e.currentTarget.style.color=WA.green }}
              onMouseLeave={e=>{ e.currentTarget.style.borderColor=WA.border; e.currentTarget.style.color=WA.subText }}>+</button>
          </div>

          {activeNav === 'bell' ? <WaNotifySettings WA={WA} lang={lang} onBack={() => { setActiveNav('chats'); setDeskPerm(desktopPermission()) }}/> : <>
          {/* Search */}
          <div className="wa-listsearch" style={{ padding:'8px 10px', background: WA.panelBg, borderBottom:`1px solid ${WA.border}`, flexShrink:0, display:'flex', alignItems:'center', gap:8, direction:'rtl' }}>
            <div style={{ flex:1, minWidth:0, display:'flex', alignItems:'center', gap:8, background: WA.inputBg, borderRadius:9, padding:'8px 14px', direction:'rtl' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill={WA.subText} style={{ flexShrink:0 }}><path d={ICONS.search}/></svg>
              <input value={search} onChange={e=>setSearch(e.target.value)}
                placeholder="חיפוש"
                style={{ flex:1, background:'none', border:'none', outline:'none', fontSize:14, color: WA.bodyText, fontFamily:'inherit', direction:'rtl' }}/>
              {search && (
                <button onClick={()=>setSearch('')}
                  style={{ background:'none', border:'none', cursor:'pointer', color: WA.subText, padding:0, display:'flex', alignItems:'center', fontSize:16, lineHeight:1 }}>✕</button>
              )}
            </div>
            {/* a phone: the list's title row is gone, "new chat" sits next to the search */}
            <button type="button" className="wa-ibtn wa-newchat-m" onClick={() => { setNewChat(true); setNewPhone('') }} aria-label="שיחה חדשה" title="שיחה חדשה" style={{ display:'none', width:44, height:44, background: WA.inputBg, color: WA.bodyText }}><UIcon name="plus" size={22}/></button>
          </div>

          {/* Filters: all · unread · waiting for our answer (oldest wait first) */}
          <div className="wa-listtabs" role="tablist" aria-label="סינון שיחות" style={{ display:'flex', gap:6, padding:'8px 10px', borderBottom:`1px solid ${WA.border}`, flexShrink:0, direction:'rtl', overflowX:'auto' }}>
            {[['all', 'הכל', 0], ['unread', 'לא נקראו', counts.unread], ['waiting', 'ממתינים לתשובה', counts.waiting]].map(([id, label, n]) => {
              const on = listFilter === id
              return (
                <button key={id} type="button" role="tab" aria-selected={on} onClick={() => setListFilter(id)}
                  style={{ flexShrink:0, display:'inline-flex', alignItems:'center', gap:6, minHeight:0, padding:'5px 12px', borderRadius:999, border:'none', cursor:'pointer', fontFamily:'inherit', fontSize:13, fontWeight: on ? 700 : 500,
                    background: on ? (isDark ? '#0A332C' : '#D9FDD3') : WA.inputBg, color: on ? (isDark ? '#25D366' : '#0B6B3A') : WA.subText }}>
                  {label}
                  {n > 0 && <span style={{ minWidth:18, height:18, padding:'0 5px', borderRadius:9, display:'inline-flex', alignItems:'center', justifyContent:'center', fontSize:11, fontWeight:700, lineHeight:1, color:'#fff', background: id === 'waiting' ? '#A9741F' : '#1DA851' }}>{n > 99 ? '99+' : n}</span>}
                </button>
              )
            })}
          </div>

          {/* "ממתינים לתשובה": mark the ones that don't need an answer (one by one with ✓, or several at once) */}
          {listFilter === 'waiting' && shownList.length > 0 && (
            <div className="wa-waitbar" style={{ display:'flex', alignItems:'center', gap:8, padding:'7px 12px', borderBottom:`1px solid ${WA.border}`, flexShrink:0, direction:'rtl', background: WA.panelBg, fontSize:12.5 }}>
              {waitSel ? <>
                <label style={{ display:'inline-flex', alignItems:'center', gap:7, cursor:'pointer', color: WA.bodyText, fontWeight:600 }}>
                  <input type="checkbox" checked={waitSel.size === shownList.length} ref={el => { if (el) el.indeterminate = waitSel.size > 0 && waitSel.size < shownList.length }}
                    onChange={e => setWaitSel(e.target.checked ? new Set(shownList.map(l => l.id)) : new Set())} style={{ appearance:'auto', width:17, height:17, minHeight:0, accentColor: WA.green, margin:0 }}/>
                  {waitSel.size ? `נבחרו ${waitSel.size}` : 'בחירת הכל'}
                </label>
                <span style={{ flex:1 }}/>
                <button type="button" onClick={() => setWaitSel(null)} className="wa-wb-btn">ביטול</button>
                <button type="button" disabled={!waitSel.size} onClick={() => markDone(shownList.filter(l => waitSel.has(l.id)))} className="wa-wb-btn pri">✓ טופל{waitSel.size ? ` (${waitSel.size})` : ''}</button>
              </> : <>
                <span style={{ color: WA.subText, flex:1, minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>מי שלא צריך תשובה, ✓ מוריד מהרשימה</span>
                <button type="button" onClick={() => setWaitSel(new Set())} className="wa-wb-btn">בחירה</button>
              </>}
            </div>
          )}

          {/* Contact list — isolated, smooth scroll */}
          <div className="wa-contacts-scroll" style={{ flex:1, minHeight:0, overflowY:'auto', position:'relative' }}>
            {shownList.length === 0 ? (
              <div style={{ padding:28, textAlign:'center', color: WA.subText, fontSize:13, direction:'rtl', lineHeight:1.7 }}>
                {listFilter === 'waiting' && contactList.length ? 'אין מי שמחכה לתשובה. כל השיחות נענו'
                  : listFilter === 'unread' && contactList.length ? 'אין הודעות שלא נקראו'
                  : leads.filter(l=>l.phone).length === 0
                  ? <>אין לידים עם מספר טלפון<br/><span style={{ fontSize:11, opacity:.6 }}>הוסף ליד עם טלפון בלוח הלידים</span></>
                  : 'אין תוצאות לחיפוש'}
              </div>
            ) : shownList.map(lead => {
              const p = intlPhone(lead.phone), leadMsgs = chats[p] || [], lastMsg = rowLast(leadMsgs[leadMsgs.length-1], lead), isActive = contact?.id === lead.id || (!!contact?.phone && tail9(contact.phone) === tail9(lead.phone))
              return <ChatRow key={lead.id} lead={lead} lastMsg={lastMsg} isActive={isActive} isRowLoading={loadingPhones.has(p) && !lastMsg} unread={isActive ? 0 : unreadFor(p)} wait={waitOf(lead)}
                selMode={!!waitSel} selChecked={!!waitSel?.has(lead.id)} WA={WA} isDark={isDark} lang={lang} canDelete={!!onDeleteLead && !lead.waOnly} onPick={pickRow} onDone={doneRow} onDelete={deleteRow} onStage={onUpdateStatus ? stageRow : null} stageLabels={stageLabels}/>
            })}
            {handledUndo && (
              <div role="status" style={{ position:'sticky', bottom:10, margin:'10px 10px 0', display:'flex', alignItems:'center', gap:10, padding:'10px 14px', borderRadius:12, background: isDark ? '#E9EDEF' : '#1F2C34', color: isDark ? '#111B21' : '#fff', fontSize:13, fontWeight:600, boxShadow:'0 8px 24px rgba(0,0,0,.25)', direction:'rtl', zIndex:2 }}>
                <span style={{ flex:1 }}>{handledUndo.n === 1 ? 'הוסר מהממתינים לתשובה' : `${handledUndo.n} הוסרו מהממתינים לתשובה`}</span>
                <button type="button" onClick={() => { unmarkHandled(handledUndo.phones); setHandledUndo(null) }}
                  style={{ border:'none', background:'transparent', color: isDark ? '#008069' : '#25D366', fontWeight:800, fontSize:13, cursor:'pointer', fontFamily:'inherit', minHeight:0, padding:'2px 6px' }}>בטל</button>
              </div>
            )}
          </div>
          </>}
        </div>

        {/* ═══════════════ ICON SIDEBAR — far RIGHT in RTL (52px) ═════════ */}
        {/* order:1 → the rightmost panel, with the names list directly beside it. */}
        <div className="wa-rail" style={{ order:1, width:52, flexShrink:0, display:'flex', flexDirection:'column', background: WA.inputBg, borderLeft:`1px solid ${WA.border}`, alignItems:'center', padding:'8px 0', transition:'background .25s' }}>
          {[
            { id:'bell',     path:ICONS.bell,     title:'הגדרות התראות על הודעות' },
            { id:'chats',    path:ICONS.chat,     title:'שיחות'      },
            { id:'contacts', path:ICONS.contacts, title:'אנשי קשר'   },
            { id:'phone',    path:ICONS.phone,    title:'שיחות קול'  },
          ].map(({ id, path, title }) => {
            const active = activeNav === id
            return (
              <button key={id} title={title} onClick={()=>setActiveNav(id)}
                style={{ position:'relative', width:44, height:44, borderRadius:10, border:'none', background:active?WA.green+'18':'transparent', color:active?WA.green:WA.subText, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', transition:'var(--tr-fast, all .15s)', marginBottom:4 }}
                onMouseEnter={e=>{ if(!active){ e.currentTarget.style.background=WA.border; e.currentTarget.style.color=WA.bodyText } }}
                onMouseLeave={e=>{ e.currentTarget.style.background=active?WA.green+'18':'transparent'; e.currentTarget.style.color=active?WA.green:WA.subText }}>
                <Icon path={path} size={22}/>
                {id==='bell' && deskPerm !== 'granted' && deskPerm !== 'unsupported' && (
                  <span aria-label="התראות דסקטופ כבויות" style={{ position:'absolute', top:8, left:9, width:9, height:9, borderRadius:'50%', background:'#A9741F', border:`2px solid ${WA.inputBg}` }}/>
                )}
                {id==='chats' && totalUnread>0 && (
                  <span style={{ position:'absolute', top:3, left:3, minWidth:16, height:16, padding:'0 4px', borderRadius:8, background:'#B4453F', color:'#fff', fontSize:10, fontWeight:700, display:'flex', alignItems:'center', justifyContent:'center', lineHeight:1, border:`2px solid ${WA.inputBg}` }}>
                    {totalUnread>99?'99+':totalUnread}
                  </span>
                )}
              </button>
            )
          })}
          <div style={{ flex:1 }}/>
          <button title="הגדרות" onClick={()=>setActiveNav('settings')}
            style={{ width:44, height:44, borderRadius:10, border:'none', background:'transparent', color: WA.subText, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', transition:'var(--tr-fast, all .15s)', marginBottom:4 }}
            onMouseEnter={e=>{ e.currentTarget.style.background=WA.border; e.currentTarget.style.color=WA.bodyText }}
            onMouseLeave={e=>{ e.currentTarget.style.background='transparent'; e.currentTarget.style.color=WA.subText }}>
            <Icon path={ICONS.settings} size={22}/>
          </button>
          <div title="אפיק הנחל"
            style={{ width:36, height:36, borderRadius:'50%', background: WA.green, display:'flex', alignItems:'center', justifyContent:'center', fontSize:15, fontWeight:700, color:'#fff', cursor:'pointer', marginBottom:4, userSelect:'none' }}>
            א
          </div>
        </div>

      </div>{/* end main layout */}
    </div>
  )
}
