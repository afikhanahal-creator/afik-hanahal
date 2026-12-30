// WhatsApp page → the template library (lib/automations-shared.js), rendered for the open chat's lead (name in Hebrew, the
// campaign's short name, what the lead told us — lib/lead-needs.js). Three ways in, all built for one-click sending:
//  · ChatQuickChips — "הצעות" over the empty message box: the 3–4 messages that fit this lead now; a click puts one in the
//    box, the round send button sends it as is;
//  · ChatTemplateMenu — the header's "תבניות ▾" dropdown: search, recommended, every category; "שלח" on the active row;
//  · ChatTemplatePicker — the templates window: projects and stages · the list · a WhatsApp preview of the selected message.
//    On a computer it is one window over the whole screen height (every chat: the chats, the inbox, the Lead Center and the
//    lead card — squeezed above the message box of a short laptop its parts lay on top of each other); on a phone it sits over
//    the composer. The message is (editable, its picture can be left out) with "שלח עכשיו" and "הכנס לתיבה". It opens on the best message for the
//    lead, ↑ / ↓ move, Enter = to the box, Ctrl+Enter = send. Narrow screens show the list, then the preview.
// A template's picture (`image`) is sent with the text as its caption, its files (`files` — a property's brochure, plans,
// photos) after it: onSend(text, { image, files }) / onInsert(text, tpl, lang). A property's templates (`project`) come first
// for that property's leads, and "הודעות נכסים" next to the suggestions lists every property's templates.
// Templates already sent in this chat are marked. Icons are line icons (src/uiIcons.jsx), never emoji.
import { useState, useMemo, useEffect, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { templateList, renderTemplate, templateImage, templateFiles, CATEGORIES, stageCategory, leadProperty, sameProject } from '../lib/automations-shared.js'
import { templateAttachments } from './lib/chatFiles.js'
import { bestPersonalTemplateId } from '../lib/lead-needs.js'
import { savedWording } from '../lib/template-edit.js'
import { ofProject, priceClash } from '../lib/property-library.js'
import { SaveTemplateButton, SaveTemplateNote } from './SaveTemplateButton.jsx'
import { useTemplateSave } from './lib/useTemplateSave.js'
import { imageThumb } from './lib/templateImage.js'
import { Icon, CatTile } from './uiIcons.jsx'
import { useMsgLang } from './lib/msgLang.js'
import { openMessage, answersFor, questionsOf, askName, gist } from './lib/answerMatch.js'
import { usePhone } from './lib/useMedia.js'
import { projectGroups, projectSections, openingView, projectView, viewProject, templateMatches } from './lib/templateProjects.js'

const TR = {
  he: {
    title: 'תבניות', search: 'חיפוש לפי שם או מילה בהודעה', all: 'הכול', rec: 'מומלצות לליד', send: 'שלח עכשיו', sending: 'שולח…', insert: 'הכנס לתיבה',
    edit: 'עריכת התבנית', editTip: 'שינוי הנוסח של התבנית עצמה, לכל הלידים', sent: 'נשלח', sentNow: 'נשלח', reset: 'שחזור הנוסח', none: 'לא נמצאו תבניות',
    close: 'סגירה', back: 'חזרה לרשימה', preview: 'תצוגה מקדימה', for: n => (n ? `כך ${n} יקבלו את ההודעה` : 'כך הליד יקבל את ההודעה'),
    keys: 'Enter הכנסה לתיבה · Ctrl+Enter שליחה', auto: 'הודעת הפתיחה', filesToo: n => (n === 1 ? 'יישלח גם קובץ אחד' : `יישלחו גם ${n} קבצים`), count: n => `${n} תבניות`, noImg: 'בלי התמונה', withImg: 'עם התמונה', editable: 'אפשר לערוך את הטקסט כאן לפני השליחה',
    he: 'עברית', en: 'English', langLabel: 'שפת ההודעה', projects: 'פרויקטים', byProject: 'לפי פרויקט', byStage: 'לפי שלב', recShort: 'מומלצות', searchM: 'חיפוש בתבניות', replyTo: n => (n ? `תשובה ל${n}` : 'תשובה'), firstTo: n => (n ? `הודעה ל${n}` : 'הודעה חדשה'), answers: 'עונות על מה ששאלו', notYet: 'עוד לא ענינו', wrote: n => (n ? `ההודעה מ${n}` : 'ההודעה שקיבלנו'), asked: 'שאלו על', noFact: 'לא רשום בנכס', ours: 'התשובה שלכם', factsOf: 'המידע על הנכס', fromRec: 'הפרטים מתוך מה שרשום בנכס באתר', answered: 'כבר ענינו', media: 'קובץ או הודעה קולית', mine: 'של הליד', clashTag: 'לבדוק מחיר', clash: c => `כתוב כאן ₪${c.said.toLocaleString('en-US')}, ובנכס ${c.now ? `רשום ₪${c.now.toLocaleString('en-US')}` : 'המחיר מופיע "בפנייה"'}`, live: 'התשובות מתעדכנות לבד מפרטי הנכס', out: 'הסרה מהצ\'אט', outAsk: n => `להסיר מהצ'אט את כל ${n} התבניות של הפרויקט? הן לא נמחקות, ואפשר להחזיר אותן במסך התבניות.`, outYes: 'להסיר', outNo: 'ביטול', outDone: 'הפרויקט הוסר מהצ\'אט', projectTip: 'כל התבניות של הפרויקט, לפי סדר השיחה',
  },
  en: {
    title: 'Templates', search: 'Search by name or a word in the message', all: 'All', rec: 'Recommended', send: 'Send now', sending: 'Sending…', insert: 'Put in the box',
    edit: 'Edit the template', editTip: 'Change the template itself, for every lead', sent: 'Sent', sentNow: 'Sent', reset: 'Restore wording', none: 'No templates found',
    close: 'Close', back: 'Back to the list', preview: 'Preview', for: n => (n ? `What ${n} will receive` : 'What the lead will receive'),
    keys: 'Enter to the box · Ctrl+Enter send', auto: 'the welcome', filesToo: n => (n === 1 ? '1 file goes with it' : `${n} files go with it`), count: n => `${n} templates`, noImg: 'Without the picture', withImg: 'With the picture', editable: 'You can edit the text here before sending',
    he: 'עברית', en: 'English', langLabel: 'Message language', projects: 'Projects', byProject: 'By project', byStage: 'By stage', recShort: 'Suggested', searchM: 'Search templates', replyTo: n => (n ? `Reply to ${n}` : 'Reply'), firstTo: n => (n ? `Message to ${n}` : 'New message'), answers: 'Answers to what they asked', notYet: 'not answered yet', wrote: n => (n ? `Message from ${n}` : 'Their message'), asked: 'They asked about', noFact: 'not on record', ours: 'Your answer', factsOf: 'About the property', fromRec: 'The facts come from the property\'s record on the site', answered: 'already answered', media: 'A file or a voice message', mine: 'lead\'s', clashTag: 'Check the price', clash: c => `This says ₪${c.said.toLocaleString('en-US')}, and the property ${c.now ? `has ₪${c.now.toLocaleString('en-US')}` : 'shows "price on request"'}`, live: 'The answers follow the property\'s record by themselves', out: 'Remove from the chats', outAsk: n => `Remove all ${n} templates of this project from the chats? They are not deleted, and the templates screen brings them back.`, outYes: 'Remove', outNo: 'Cancel', outDone: 'The project was removed from the chats', projectTip: 'Every template of the project, in the conversation\'s order',
  },
}
const norm = s => String(s || '').replace(/\s+/g, ' ').trim()
// a line that identifies a sent template: the longest line that isn't the greeting or the closing question
const signature = text => norm(text.split('\n').filter((l, i, all) => !/^(שלום|hello|hi)\b/i.test(l.trim()) && (i < all.length - 1 || i === 0 || !/\?$/.test(l.trim()))).sort((a, b) => b.length - a.length)[0] || '').slice(0, 36)
const titleOf = (x, l) => (l === 'en' ? (x.en_title || x.he_title) : (x.he_title || x.en_title)) || ''
const catOf = id => CATEGORIES.find(c => c.id === id)
const firstName = lead => String(lead?.name || '').trim().split(/\s+/)[0] || ''

// "היום 20:12" · "אתמול 09:05" · "12.11 בשעה 15:44" (Israel time)
function whenOf(at, lang) {
  const d = new Date(at); if (!at || Number.isNaN(+d)) return ''
  const f = (x, o) => x.toLocaleString(lang === 'en' ? 'en-GB' : 'he-IL', { timeZone: 'Asia/Jerusalem', ...o }), day = x => f(x, { year: 'numeric', month: 'numeric', day: 'numeric' })
  const time = f(d, { hour: '2-digit', minute: '2-digit' }), en = lang === 'en'
  if (day(d) === day(new Date())) return `${en ? 'Today' : 'היום'} ${time}`
  if (day(d) === day(new Date(Date.now() - 864e5))) return `${en ? 'Yesterday' : 'אתמול'} ${time}`
  return `${f(d, { day: 'numeric', month: 'numeric' })} ${en ? 'at' : 'בשעה'} ${time}`
}

// The library rendered for one lead + what was already sent + what fits now (shared by the window, the menu and the chips)
function useTemplateData({ lead, msgs, autoConfig, tplLang }) {
  const cfg = autoConfig || undefined
  const all = useMemo(() => templateList(cfg).map(x => ({ ...x, image: templateImage(x, lead || undefined), files: templateFiles(x), clash: priceClash(x, cfg), text: renderTemplate(x, lead, cfg, tplLang) })), [cfg, lead, tplLang])
  // the templates saved for a property (their `project`), the lead's own property first
  const leadProp = leadProperty(lead || {})
  const propTpls = useMemo(() => all.filter(x => String(x.project || '').trim())
    .sort((a, b) => (ofProject(b, leadProp) ? 1 : 0) - (ofProject(a, leadProp) ? 1 : 0) || (a.pid ? 1 : 0) - (b.pid ? 1 : 0) || String(a.project).localeCompare(String(b.project), 'he')), [all, leadProp])
  const outText = useMemo(() => msgs.filter(m => m.direction === 'out').map(m => norm(m.message)).join('\n'), [msgs])
  const sentIds = useMemo(() => new Set(all.filter(x => { const sig = signature(x.text); return sig.length > 12 && outText.includes(sig) }).map(x => x.id)), [all, outText])
  // the lead's stage → the category that fits it now (lib/automations-shared.js stageCategory)
  const stageCat = useMemo(() => stageCategory(lead || {}, { hasOut: msgs.some(m => m.direction === 'out'), hasIn: msgs.some(m => m.direction === 'in') }), [lead, msgs])
  const recommended = useMemo(() => {
    const ids = []
    // the property's own messages (details, prices, the brochure) first, for a lead who asked about that property
    propTpls.filter(x => ofProject(x, leadProp)).slice(0, 3).forEach(x => ids.push(x.id))
    const best = bestPersonalTemplateId(lead, tplLang); if (best) ids.push(best)
    all.filter(x => !x.pid && x.cat === stageCat && !sentIds.has(x.id)).slice(0, 3).forEach(x => ids.push(x.id))
    return [...new Set(ids)].map(id => all.find(x => x.id === id)).filter(Boolean).slice(0, 5)
  }, [all, lead, sentIds, tplLang, stageCat, propTpls, leadProp])
  // the ready answers of a property (pid) show in its project and in the search, never in the general categories
  const general = useMemo(() => all.filter(x => !x.pid), [all])
  return { all, general, sentIds, recommended, stageCat, propTpls, leadProp }
}

// ── shared look: CSS variables from the WhatsApp palette, classes for hover / focus / selected states ──
const vars = WA => ({ '--ctp-green': WA.green, '--ctp-line': WA.border, '--ctp-sub': WA.subText, '--ctp-text': WA.bodyText, '--ctp-hover': WA.hoverRow, '--ctp-field': WA.inputFieldBg, '--ctp-panel': WA.panelBg, '--ctp-soft': WA.inputBg, '--ctp-chat': WA.chatBg, '--ctp-bubble': WA.bubbleOut, '--ctp-in': WA.bubbleIn })
const CSS = `
.ctp{color:var(--ctp-text);font-size:13px}
.ctp *{box-sizing:border-box}
.ctp-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:36px;padding:0 14px;border-radius:10px;font:inherit;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap;min-height:0;min-width:0;transition:background .15s ease,border-color .15s ease,color .15s ease,box-shadow .15s ease}
.ctp-btn:focus-visible,.ctp-ib:focus-visible,.ctp-chip button:focus-visible,.ctp-nav button:focus-visible,.ctp-seg button:focus-visible{outline:2px solid var(--ctp-green);outline-offset:2px}
.ctp-btn.pri{background:var(--ctp-green);color:#fff;border:1px solid transparent;box-shadow:0 1px 2px rgba(0,0,0,.12)}
.ctp-btn.pri:hover:not(:disabled){background:#019574}
.ctp-btn.sec{background:var(--ctp-panel);color:var(--ctp-text);border:1px solid var(--ctp-line)}
.ctp-btn.sec:hover:not(:disabled){border-color:var(--ctp-green);color:var(--ctp-green)}
.ctp-btn.ghost{background:transparent;color:var(--ctp-sub);border:1px solid transparent;padding:0 10px}
.ctp-btn.ghost:hover:not(:disabled){color:var(--ctp-text);background:var(--ctp-hover)}
.ctp-btn.sm{height:30px;padding:0 11px;font-size:12.5px;border-radius:8px}
.ctp-btn:disabled{opacity:.5;cursor:default}
.ctp-proj{display:flex;align-items:center;gap:7px;padding:6px 14px;font-size:12px;color:var(--ctp-sub);border-bottom:1px solid var(--ctp-line)}
.ctp-proj>span{flex:1;min-width:0}
.ctp-proj>svg{flex:none;color:var(--ctp-green)}
.ctp-proj .ctp-btn{flex:none;height:32px;min-height:0!important}
.ctp-proj.ask{background:var(--ctp-hover);color:var(--ctp-text);font-size:12.5px;line-height:1.45;padding-block:9px;flex-wrap:wrap}
.ctp-proj.ask>span{flex:1 1 220px}
.ctp-ib{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:9px;border:none;background:transparent;color:var(--ctp-sub);cursor:pointer;min-height:0;min-width:0;padding:0;flex:none}
.ctp-ib:hover{background:var(--ctp-hover);color:var(--ctp-text)}
.ctp-search{display:flex;align-items:center;gap:8px;height:38px;padding:0 12px;border-radius:10px;background:var(--ctp-field);border:1px solid var(--ctp-line);color:var(--ctp-sub);flex:1;min-width:0;transition:border-color .15s ease,box-shadow .15s ease}
.ctp-search:focus-within{border-color:var(--ctp-green);box-shadow:0 0 0 3px rgba(0,168,132,.14)}
.ctp-search input:focus,.ctp-search input:focus-visible,.ctp-bubble textarea:focus,.ctp-bubble textarea:focus-visible{outline:none!important;box-shadow:none!important}
.ctp-search input{flex:1;min-width:0;border:none;outline:none;background:transparent;color:var(--ctp-text);font:inherit;font-size:13.5px;height:100%;padding:0;min-height:0}
.ctp-seg{display:inline-flex;padding:2px;border-radius:9px;background:var(--ctp-soft);border:1px solid var(--ctp-line);flex:none}
.ctp-seg button{height:28px;min-width:38px;padding:0 9px;border:none;border-radius:7px;background:transparent;color:var(--ctp-sub);font:inherit;font-size:12px;font-weight:600;cursor:pointer;min-height:0}
.ctp-seg button[aria-pressed=true]{background:var(--ctp-panel);color:var(--ctp-text);box-shadow:0 1px 2px rgba(0,0,0,.12)}
.ctp-chips{display:flex;flex-wrap:wrap;gap:6px;padding:0 14px 10px}
.ctp-chips::-webkit-scrollbar{display:none}
.ctp-chips button{flex:none;height:30px;padding:0 12px;border-radius:999px;border:1px solid var(--ctp-line);background:transparent;color:var(--ctp-sub);font:inherit;font-size:12.5px;font-weight:500;cursor:pointer;min-height:0;display:inline-flex;align-items:center;gap:6px}
.ctp-chips button[aria-pressed=true]{border-color:var(--ctp-green);background:rgba(0,168,132,.10);color:var(--ctp-text);font-weight:600}
.ctp-plabel{flex:none;display:inline-flex;align-items:center;height:30px;font-size:11.5px;font-weight:700;color:var(--ctp-sub)}
.ctp-navh{padding:10px 9px 4px;font-size:11px;font-weight:700;color:var(--ctp-sub);letter-spacing:.01em}
.ctp-navh:first-child{padding-top:2px}
.ctp-ptile{display:inline-flex;width:24px;height:24px;align-items:center;justify-content:center;border-radius:7px;background:rgba(var(--brand-rgb,63,78,176),.12);color:var(--ctp-text);flex:none}
.ctp-pn{flex:none;display:inline-flex;align-items:center;justify-content:center;min-width:20px;height:18px;padding:0 6px;border-radius:999px;font-size:11px;font-weight:600;background:var(--ctp-soft);color:var(--ctp-sub);font-variant-numeric:tabular-nums}
[aria-pressed=true]>.ctp-pn{background:var(--ctp-panel)}
.ctp-ptag{flex:none;display:inline-flex;align-items:center;gap:3px;max-width:140px;height:18px;padding:0 7px;border-radius:999px;font-size:10.5px;font-weight:600;color:var(--ctp-sub);background:var(--ctp-soft);border:1px solid var(--ctp-line);overflow:hidden;white-space:nowrap}
.ctp-ptag span{overflow:hidden;text-overflow:ellipsis}
.ctp-stage{flex:none;white-space:nowrap;font-size:10.5px;font-weight:600;padding:0 6px;line-height:16px;border-radius:999px;background:rgba(0,168,132,.14);color:var(--ctp-green)}
.ctp-nav{display:flex;flex-direction:column;gap:2px;padding:10px 8px;overflow-y:auto;border-inline-end:1px solid var(--ctp-line)}
.ctp-nav button{display:flex;align-items:center;gap:9px;height:36px;padding:0 9px;border:none;border-radius:9px;background:transparent;color:var(--ctp-text);font:inherit;font-size:13px;cursor:pointer;text-align:start;min-height:0}
.ctp-nav button:hover{background:var(--ctp-hover)}
.ctp-nav button[aria-pressed=true]{background:rgba(0,168,132,.11);font-weight:600}
.ctp-nav .n{margin-inline-start:auto;font-size:11.5px;color:var(--ctp-sub);font-variant-numeric:tabular-nums}
.ctp-list{overflow-y:auto;min-height:0}
.ctp-sec{position:sticky;top:0;z-index:1;display:flex;align-items:center;gap:6px;padding:8px 14px 6px;font-size:11.5px;font-weight:700;color:var(--ctp-sub);background:var(--ctp-panel);letter-spacing:.01em}
.ctp-row{position:relative;display:flex;align-items:center;gap:11px;padding:9px 14px;cursor:pointer;border-radius:0}
.ctp-row:hover{background:var(--ctp-hover)}
.ctp-row[aria-selected=true]{background:rgba(0,168,132,.10)}
.ctp-row[aria-selected=true]::before{content:'';position:absolute;inset-block:8px;inset-inline-start:0;width:3px;border-radius:0 3px 3px 0;background:var(--ctp-green)}
.ctp-row .t{display:flex;align-items:center;gap:6px;font-size:13.5px;font-weight:600;min-width:0}
.ctp-row .t span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ctp-row .p{font-size:12.5px;color:var(--ctp-sub);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:2px}
.ctp-badge{flex:none;display:inline-flex;align-items:center;gap:3px;height:18px;padding:0 7px;border-radius:999px;font-size:10.5px;font-weight:700;color:var(--ctp-green);background:rgba(0,168,132,.12)}
.ctp-thumb{flex:none;border-radius:9px;object-fit:cover;background:var(--ctp-soft)}
.ctp-pv{display:flex;flex-direction:column;min-height:0;border-inline-start:1px solid var(--ctp-line);background:var(--ctp-soft)}
.ctp-chat{flex:1;min-height:0;overflow-y:auto;padding:18px 18px 14px;background:var(--ctp-chat);display:flex;flex-direction:column}
.ctp-bubble:focus-within{box-shadow:0 0 0 2px rgba(0,168,132,.45)}
.ctp-bubble{align-self:flex-end;max-width:min(420px,92%);background:var(--ctp-bubble);border-radius:12px 12px 12px 3px;box-shadow:0 1px .5px rgba(11,20,26,.13);padding:4px}
[dir=ltr] .ctp-bubble{border-radius:12px 12px 3px 12px}
.ctp-bubble img{display:block;width:100%;max-height:150px;object-fit:cover;border-radius:9px}
.ctp-bubble textarea{display:block;width:100%;border:none;outline:none;resize:none;background:transparent;color:var(--ctp-text);font:inherit;font-size:14.2px;line-height:1.5;padding:6px 8px 4px;min-height:0;overflow:hidden}
.ctp-imgbar{display:flex;align-items:center;gap:6px;padding:6px 8px 2px;font-size:11.5px;color:var(--ctp-sub)}
.ctp-acts{display:flex;flex-direction:column;gap:8px;padding:12px 14px 14px;border-top:1px solid var(--ctp-line);background:var(--ctp-panel)}
.ctp-chipsrow{display:flex;align-items:center;gap:8px;padding:8px 12px;overflow-x:auto;scrollbar-width:none}
.ctp-chipsrow::-webkit-scrollbar{display:none}
.ctp-chipsrow{padding-inline-end:32px;-webkit-mask-image:linear-gradient(to left,transparent 0,#000 28px);mask-image:linear-gradient(to left,transparent 0,#000 28px)}
.ctp-chipsrow[dir=rtl]{-webkit-mask-image:linear-gradient(to right,transparent 0,#000 28px);mask-image:linear-gradient(to right,transparent 0,#000 28px)}
.ctp-chip{flex:none;display:inline-flex;align-items:center;gap:2px;height:34px;padding:0 3px;padding-inline-start:4px;border-radius:999px;border:1px solid var(--ctp-line);background:var(--ctp-field);max-width:280px;transition:border-color .15s ease,box-shadow .15s ease}
.ctp-chip:hover{border-color:rgba(0,168,132,.55);box-shadow:0 1px 3px rgba(0,0,0,.08)}
.ctp-chip .pick{display:inline-flex;align-items:center;gap:7px;height:100%;padding:0 8px 0 4px;border:none;background:transparent;color:var(--ctp-text);font:inherit;font-size:12.5px;font-weight:600;cursor:pointer;min-width:0;min-height:0}
.ctp-chip .pick span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ctp-chip .go{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:50%;border:none;background:var(--ctp-green);color:#fff;cursor:pointer;flex:none;min-height:0;min-width:0;padding:0}
.ctp-chip .go:hover{background:#019574}
.ctp-mrow{display:flex;align-items:center;gap:10px;padding:8px 12px;cursor:pointer}
.ctp-mrow[aria-selected=true]{background:var(--ctp-hover)}
.ctp-mrow .acts{display:flex;gap:4px;align-items:center;opacity:0;transition:opacity .12s ease}
.ctp-mrow[aria-selected=true] .acts,.ctp-mrow:hover .acts{opacity:1}
@media (hover:none){.ctp-mrow .acts{opacity:1}}
.ctp-hbtn{display:inline-flex;align-items:center;gap:7px;height:34px;padding:0 12px;border-radius:10px;border:1px solid var(--ctp-line);background:var(--ctp-panel);color:var(--ctp-text);font:inherit;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap;flex:none;min-height:0;transition:border-color .15s ease,color .15s ease}
.ctp-hbtn:hover,.ctp-hbtn[aria-expanded=true]{border-color:var(--ctp-green);color:var(--ctp-green)}
@media (max-width:640px){.ctp-hbtn{display:none}}
/* the window on a computer: the whole screen height, three panes that never overlap */
.ctp-scrim{position:fixed;inset:0;z-index:2450;display:flex;align-items:center;justify-content:center;padding:16px 24px;background:rgba(11,20,26,.52)}
.ctp-win{width:min(1280px,100%);height:100%;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;background:var(--ctp-panel);box-shadow:0 24px 64px rgba(11,20,26,.34)}
.ctp-win .ctp-body{grid-template-rows:minmax(0,1fr)}
.ctp-win .ctp-list,.ctp-win .ctp-nav,.ctp-win .ctp-chat{overscroll-behavior:contain;scrollbar-width:thin}
.ctp-win .ctp-list{padding-bottom:10px}
.ctp-win .ctp-nav button{height:auto;min-height:36px;padding-block:5px;flex:none}
.ctp-win .ctp-nav .ctp-pname{white-space:normal!important;line-height:1.3}
.ctp-win .ctp-row{padding:11px 16px;align-items:flex-start}
.ctp-win .ctp-row .t{font-size:14.5px}
.ctp-win .ctp-row .p{font-size:13px;line-height:1.45;white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.ctp-win .ctp-chat{padding:24px}
.ctp-win .ctp-bubble{max-width:min(480px,100%);width:480px}
.ctp-win .ctp-bubble img{max-height:min(300px,29vh)}
.ctp-win .ctp-bubble textarea{font-size:15px;line-height:1.55}
.ctp-win .ctp-btn.pri,.ctp-win .ctp-btn.sec{height:42px;font-size:14px}
.ctp-note{align-self:flex-end;display:inline-flex;align-items:center;gap:6px;padding:8px 6px 0;font-size:12px;color:var(--ctp-sub)}
/* a phone: the whole screen (above the keyboard while it is open) */
@media (max-width:640px){.ctp-scrim{padding:0}}
.ctp-win.ph{border-radius:0;box-shadow:none;outline:none;padding-top:env(safe-area-inset-top,0px)}
html.kb-open .ctp-win.ph[role=dialog][aria-modal=true]{top:0!important;left:0!important;right:0!important;height:100dvh!important;max-height:none!important;border-radius:0!important}
html.kb-open .ctp-win.ph[role=dialog][aria-modal=true]:has(:is(input,textarea):focus){top:var(--vv-top,0px)!important;height:var(--app-h,100dvh)!important}
.ctp-win.ph.ctp-in{animation-name:ctpFade}
.ctp-mh{flex:none;border-bottom:1px solid var(--ctp-line)}
.ctp-mtop{display:flex;align-items:center;gap:8px;padding:8px 12px 0}
.ctp-axes{flex:1;min-width:0;display:flex;padding:3px;border-radius:12px;background:var(--ctp-soft)}
.ctp-axes button{flex:1 1 0;min-width:0;min-height:0;height:38px;padding:0 4px;border:none;border-radius:9px;background:transparent;color:var(--ctp-sub);font:inherit;font-size:14.5px;font-weight:500;cursor:pointer;white-space:nowrap}
.ctp-axes button[aria-selected=true]{background:var(--ctp-panel);color:var(--ctp-text);font-weight:600;box-shadow:0 1px 3px rgba(11,20,26,.16)}
.ctp-axes button:focus-visible,.ctp-mchips button:focus-visible{outline:2px solid var(--ctp-green);outline-offset:-2px}
.ph .ctp-ib{width:44px;height:44px;border-radius:50%;color:var(--ctp-text)}
.ph .ctp-search{height:44px;border:none;border-radius:12px;background:var(--ctp-soft)}
.ph .ctp-search input{font-size:16px;-webkit-appearance:none;appearance:none}
.ph .ctp-search input::-webkit-search-cancel-button{-webkit-appearance:none}
.ph .ctp-seg{height:44px;border:none;border-radius:12px;padding:3px}
.ph .ctp-seg button{height:38px;min-width:40px;font-size:14px;border-radius:9px}
.ctp-mchips{display:flex;gap:8px;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;padding:10px 12px;scroll-padding:12px}
.ctp-mchips::-webkit-scrollbar{display:none}
.ctp-mchips button{flex:none;display:inline-flex;align-items:center;gap:7px;min-height:0;height:36px;padding:0 14px;border:1px solid var(--ctp-line);border-radius:18px;background:transparent;color:var(--ctp-text);font:inherit;font-size:14px;cursor:pointer;white-space:nowrap}
.ctp-mchips button span{font-size:12.5px;color:var(--ctp-sub);font-variant-numeric:tabular-nums}
.ctp-mchips button[aria-pressed=true]{background:var(--ctp-text);border-color:var(--ctp-text);color:var(--ctp-panel);font-weight:600}
.ctp-mchips button[aria-pressed=true] span{color:inherit;opacity:.75}
.ctp-mtop:last-child{padding-bottom:10px}
.ctp-who{flex:1;min-width:0;line-height:1.3;padding-inline-start:4px}
.ctp-who b{display:block;font-size:18px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ctp-who span{display:block;font-size:13px;color:var(--ctp-sub);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ph .ctp-mtop .ctp-ib{width:40px}
.ctp-list>.ctp-axes{margin:12px 12px 0}
.ctp-ctxbox{margin-top:8px;padding:10px 12px;background:var(--ctp-chat)}
.ctp-lbl{display:block;margin-bottom:4px;font-size:13px;font-weight:600;color:var(--ctp-text)}
.ctp-chat .ctp-lbl.me{margin:6px 0 -6px}
.ctp-mh .ctp-ctx .ctp-lbl,.ctp-chat .ctp-ctx .ctp-lbl{width:88%;margin-left:0;margin-right:auto}
.ctp-asked{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:10px}.ctp-asked .ctp-lbl{margin:0;margin-inline-end:2px}
.ctp-asked button,.ctp-asked .no{display:inline-flex;align-items:center;gap:5px;min-height:0;height:36px;padding:0 12px;border:none;border-radius:18px;font:inherit;font-size:14px;font-weight:600}
.ctp-asked button{background:#00805F;color:#fff;cursor:pointer}.ctp-asked button:focus-visible{outline:2px solid var(--ctp-text);outline-offset:2px}
.ctp-asked .no{background:var(--ctp-panel);color:var(--ctp-sub);font-weight:500}
html.kb-open .ph .ctp-asked,html.kb-open .ph .ctp-lbl{display:none}
@media (max-height:700px){.ctp-mh .ctp-ctx .ctp-lbl{display:none}.ctp-ctxbox{padding-block:8px}.ctp-list>.ctp-axes{margin-top:8px}.ph .ctp-mchips{padding-block:8px}}
.ctp-facts{display:flex;flex-direction:column;gap:2px;margin:2px 12px 4px;padding:10px 14px;border-radius:12px;background:var(--ctp-soft);font-size:14px;line-height:1.4}
.ctp-facts b{font-size:15px;font-weight:600}
.ctp-ans{background:rgba(0,168,132,.07)}.ph .ctp-ans .ctp-sec{background:color-mix(in srgb,var(--ctp-green) 8%,var(--ctp-panel));color:var(--ctp-text)}
.ctp-mh .ctp-ctx{width:100%;padding:0;border:none;background:none;font:inherit;color:inherit;text-align:start;cursor:pointer}
.ctp-ctx{display:block;min-height:0}
.ctp-in-b{display:block;width:fit-content;max-width:88%;margin-left:0;margin-right:auto;padding:7px 11px 6px;border-radius:12px 12px 12px 3px;background:var(--ctp-in);box-shadow:0 1px .5px rgba(11,20,26,.13)}
.ctp-in-b .tx{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:15.5px;line-height:1.4;white-space:pre-line;overflow-wrap:anywhere}
.ctp-ctx.whole .tx{display:block;max-height:32vh;overflow-y:auto}
.ctp-in-b .tm{display:block;margin-top:2px;font-size:12px;color:var(--ctp-sub)}
html.kb-open .ph .ctp-ctx .tx{display:-webkit-box;-webkit-line-clamp:1;max-height:none;overflow:hidden}html.kb-open .ph .ctp-chat{padding-block:8px;gap:6px}html.kb-open .ph .ctp-pv .ctp-in-b .tm,html.kb-open .ph .ctp-more:not(:has(.stb)){display:none!important}
.ph .ctp-body{border-top:none!important}
.ph .ctp-list{padding-bottom:calc(16px + env(safe-area-inset-bottom,0px))}
.ph .ctp-row{padding:12px 16px;gap:12px}
.ph .ctp-row+.ctp-row{border-top:1px solid var(--ctp-line)}
.ph .ctp-row[aria-selected=true]{background:transparent}.ph .ctp-row[aria-selected=true]::before{content:none}
.ph .ctp-row:active{background:var(--ctp-hover)}
.ph .ctp-row .t{font-size:14px;font-weight:600;color:var(--ctp-sub);flex-wrap:wrap}.ph .ctp-row .t>span:first-child{white-space:normal;max-width:100%}
.ph .ctp-row .p{font-size:16px;line-height:1.45;margin-top:2px;color:var(--ctp-text);white-space:pre-line;-webkit-line-clamp:3}.ph .ctp-ans .p{-webkit-line-clamp:5}
.ph .ctp-sec{padding:12px 16px 6px;font-size:13px}
.ph .ctp-proj{margin-top:12px;padding:12px 16px;border-top:1px solid var(--ctp-line);border-bottom:none;font-size:13px;flex-wrap:wrap}
.ph .ctp-proj .ctp-btn{height:40px}
.ph .ctp-pv{border:none}
.ph .ctp-pv>div:first-child{padding:6px 6px 6px 14px!important}[dir=rtl] .ph .ctp-pv>div:first-child,.ph[dir=rtl] .ctp-pv>div:first-child{padding:6px 6px 6px 14px!important}
.ph .ctp-chat{padding:16px 12px}
.ph .ctp-chat{gap:10px}.ph .ctp-chat>*{flex:none}
.ph .ctp-bubble{align-self:auto;width:92%;max-width:none;margin-left:auto;margin-right:0;border-radius:12px 12px 3px 12px}
.ph .ctp-note,.ph .ctp-imgbar{align-self:auto!important;margin-left:auto;margin-right:0;padding-top:0}
.ph .ctp-bubble textarea{font-size:16px;line-height:1.5}
.ph .ctp-bubble img{max-height:34vh}
.ph .ctp-acts{gap:4px;padding:10px 12px calc(8px + env(safe-area-inset-bottom,0px))}
.ph .ctp-acts .ctp-btn.pri,.ph .ctp-acts .ctp-btn.sec{height:48px;font-size:16px;border-radius:14px}
.ph .ctp-btn.pri{background:#00805F}
.ph .ctp-more .ctp-btn{height:40px;font-size:14px}
html.kb-open .ph .ctp-more .ctp-btn:nth-child(n+2){display:none}
.ctp-msugg{display:flex;gap:8px;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;padding:8px 12px 2px}
.ctp-msugg::-webkit-scrollbar{display:none}
.ctp-msugg button{flex:none;min-height:0;height:36px;padding:0 14px;border:1px solid var(--ctp-line);border-radius:18px;background:var(--ctp-field);color:var(--ctp-text);font:inherit;font-size:14px;cursor:pointer;white-space:nowrap}
@media (prefers-reduced-motion:no-preference){.ctp-scrim{animation:ctpFade .14s ease-out}}
@keyframes ctpFade{from{opacity:0}to{opacity:1}}
@keyframes ctpIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.ctp-in{animation:ctpIn .16s ease-out}
@media (prefers-reduced-motion:reduce){.ctp-in{animation:none}}
`
let cssDone = false
function useCtpCss() {
  useLayoutEffect(() => {
    if (cssDone || typeof document === 'undefined') return
    const el = document.createElement('style'); el.id = 'ctp-css'; el.textContent = CSS; document.head.appendChild(el); cssDone = true
  }, [])
}
function useWidth(ref) {
  const [w, setW] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return
    setW(el.getBoundingClientRect().width)
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width)); ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return w
}

// The picture of a row: a rounded thumbnail (through the image CDN), or the category's icon on its color
function Thumb({ x, size = 36 }) {
  if (x.image) return <img className="ctp-thumb" src={imageThumb(x.image, size * 2)} alt="" width={size} height={size} loading="lazy" style={{ width: size, height: size }}/>
  const c = catOf(x.cat)
  return <CatTile cat={x.cat} color={c?.color} size={size}/>
}

// ── The templates window: one for every chat. A computer: three panes over the whole height. A phone (`ph`): the whole screen — what to look
//    through (by project · by stage · recommended) and the search on top, the messages under them, a tap opens the message to read, edit and send ──
export default function ChatTemplatePicker(props) {
  useCtpCss()
  // clicks, drops and pastes in the window never reach the chat under it (React events pass through a portal)
  const stop = e => e.stopPropagation()
  return createPortal(
    <div className="ctp-scrim" onMouseDown={stop} onPaste={stop} onDragEnter={stop} onDragOver={stop} onDrop={stop}
      onClick={e => { e.stopPropagation(); if (e.target === e.currentTarget) props.onClose?.() }}>
      <Picker {...props}/>
    </div>, document.body)
}

function Picker({ WA, lead, msgs = [], autoConfig, lang = 'he', onSend, onInsert, onEdit, onSaved, onClose, autoId = '', initialQuery = '' }) {
  const t = TR[lang] || TR.he
  const rtl = lang !== 'en'
  const rootRef = useRef(null), listRef = useRef(null), areaRef = useRef(null)
  const width = useWidth(rootRef)
  const ph = usePhone(), wide = !ph && width >= 820, split = !ph
  const [tplLang, setTplLang] = useMsgLang(lead)
  const [viewPick, setView] = useState('')            // '' = the category of the lead's stage
  const [q, setQ] = useState(initialQuery)
  const [selKey, setSelKey] = useState('')
  const [showPv, setShowPv] = useState(false)         // narrow screens: the preview instead of the list
  const [edits, setEdits] = useState({})               // id:lang → edited text
  const [noImg, setNoImg] = useState({})               // id → leave the picture out of this send
  const [busy, setBusy] = useState(null)
  const [justSent, setJustSent] = useState({})

  const { all, general, sentIds, recommended, stageCat, leadProp } = useTemplateData({ lead, msgs, autoConfig, tplLang })
  const ql = q.trim().toLowerCase()
  // a phone covers the conversation, so the window itself says what we are answering: their message on top (and over our reply), and the answers to it first
  const theirs = useMemo(() => (ph ? openMessage(msgs) : null), [ph, msgs])
  const answers = useMemo(() => (theirs?.text ? answersFor(theirs.text, all, leadProp) : []), [theirs, all, leadProp])
  const questions = useMemo(() => (theirs?.text ? questionsOf(theirs.text, all, leadProp) : []), [theirs, all, leadProp])
  const [finding, setFinding] = useState(!!initialQuery), [whole, setWhole] = useState(false)
  // the projects that have templates, the lead's own first; the window opens on it when it has any
  const projGroups = useMemo(() => projectGroups(all, leadProp), [all, leadProp])
  const view = viewPick || openingView({ groups: projGroups, stageCat, hasStage: general.some(x => x.cat === stageCat) })
  const viewProj = viewProject(view)
  const counts = useMemo(() => Object.fromEntries(CATEGORIES.map(c => [c.id, general.filter(x => x.cat === c.id).length])), [general])
  const sections = useMemo(() => {
    if (ql) return [{ id: 'q', items: all.filter(x => templateMatches(x, ql)) }]
    const first = answers.length && !viewPick ? [{ id: 'ans', label: t.answers, items: answers }] : []
    if (viewProj) return [...first, ...projectSections(all, viewProj, CATEGORIES, lang)]
    if (view === 'rec') return [{ id: 'rec', items: recommended }]
    if (view !== 'all') return [...first, { id: view, label: first.length ? (lang === 'en' ? catOf(view)?.en : catOf(view)?.he) : undefined, items: general.filter(x => x.cat === view) }]
    return [
      { id: 'rec', label: t.rec, star: true, items: recommended },
      ...CATEGORIES.map(c => ({ id: c.id, label: lang === 'en' ? c.en : c.he, color: c.color, items: general.filter(x => x.cat === c.id) })),
    ].filter(s => s.items.length)
  }, [all, general, recommended, ql, view, viewPick, viewProj, answers, lang, t.rec, t.answers])
  useEffect(() => { listRef.current && (listRef.current.scrollTop = 0) }, [view])
  const flat = useMemo(() => sections.flatMap(s => s.items.map(x => ({ x, key: `${s.id}:${x.id}` }))), [sections])
  const cur = flat.find(r => r.key === selKey) || flat[0] || null
  const sel = cur?.x || null
  useEffect(() => { if (cur && cur.key !== selKey) setSelKey(cur.key) }, [cur, selKey])
  useEffect(() => { listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }) }, [selKey])

  const ek = x => `${x.id}:${tplLang}`
  const textOf = x => edits[ek(x)] ?? x.text
  const imgOf = x => (noImg[x.id] ? '' : x.image)
  const changed = sel && edits[ek(sel)] != null && edits[ek(sel)] !== sel.text
  // "שמירת תבנית": the wording written in the preview takes the template's place, with undo
  const tplSave = useTemplateSave({ lang, onSaved })
  const markedOf = x => renderTemplate(x, lead, autoConfig || undefined, tplLang, { keys: true })
  const [savedKey, setSavedKey] = useState('')
  const saveTpl = async () => {
    const key = ek(sel), text = textOf(sel)
    if (await tplSave.save({ id: sel.id, tplLang, text, marked: markedOf(sel), lead })) { setSavedKey(key); setEdits(s => { const n = { ...s }; if (n[key] === text) delete n[key]; return n }) }
  }
  useLayoutEffect(() => { const el = areaRef.current; if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px` } }, [sel, edits, tplLang, width, showPv])

  const send = async x => {
    if (!x || busy || (!textOf(x).trim() && !imgOf(x))) return
    setBusy(x.id)
    const ok = await onSend?.(textOf(x), { id: x.id, image: imgOf(x), files: templateAttachments({ ...x, image: imgOf(x) }) })
    setBusy(null)
    if (ok) setJustSent(s => ({ ...s, [x.id]: true }))
    onClose?.()   // back to the conversation: the message (or why it wasn't sent) shows there
  }
  const insert = x => { if (x) onInsert?.(textOf(x), { ...x, image: imgOf(x) }, tplLang) }
  const move = d => {
    const i = Math.max(0, flat.findIndex(r => r.key === cur?.key))
    const n = flat[Math.min(flat.length - 1, Math.max(0, i + d))]; if (n) setSelKey(n.key)
  }
  const onKey = e => {
    const tag = e.target.tagName
    if (e.key === 'Tab') {   // the focus stays in the window
      const f = [...rootRef.current.querySelectorAll('button:not([disabled]),input,textarea')].filter(el => el.offsetParent !== null)
      const a = document.activeElement
      if (f.length && e.shiftKey && a === f[0]) { e.preventDefault(); f[f.length - 1].focus() }
      else if (f.length && !e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus() }
      return
    }
    if (e.key === 'Escape') { e.preventDefault(); if (showPv && !split) setShowPv(false); else onClose?.(); return }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(sel); return }
    if (tag === 'TEXTAREA' || tag === 'BUTTON') return
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1) }
    else if (e.key === 'Enter') { e.preventDefault(); if (!split && !showPv) setShowPv(true); else insert(sel) }
  }
  const pickView = v => { setView(v); setQ(''); setAskOut(false) }
  // a phone opens without the keyboard: the focus is on the window, not on the search box
  useEffect(() => { if (ph) rootRef.current?.focus({ preventScroll: true }) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const chipsRef = useRef(null)
  useEffect(() => { const el = chipsRef.current?.querySelector('[aria-pressed=true]'); if (el) el.scrollIntoView({ block: 'nearest', inline: 'center' }) }, [view, ph, ql === ''])
  const [askOut, setAskOut] = useState(false)          // "הסרה מהצ'אט": asked inside the list, no second window
  // the property these answers are about, in one line: what it is, its size, its price
  const rec = ph && viewProj ? (autoConfig?.propertyLib?.items || []).filter(i => sameProject(i.project, viewProj)) : []
  const facts = rec.length === 1 ? rec[0].vars?.[tplLang] || rec[0].vars?.he : null
  const openAnswer = x => { const s0 = sections.find(s => s.items.some(i => i.id === x.id)); if (s0) { setSelKey(`${s0.id}:${x.id}`); setShowPv(true) } }
  const projItems = viewProj ? all.filter(x => sameProject(x.project, viewProj)) : []
  const takeOut = async () => { const name = viewProj; setAskOut(false); if (await tplSave.setProject(name, true)) setView('') }

  // a button per category in the pipeline's order (פתיחה · נוצר קשר · מתעניין · רוצה להתקדם · לא ענה …), then recommended and all
  const views = [...CATEGORIES.filter(c => counts[c.id]).map(c => ({ id: c.id, label: lang === 'en' ? c.en_short : c.short, full: lang === 'en' ? c.en : c.he, n: counts[c.id], cat: c, stage: c.id === stageCat })), { id: 'rec', label: t.rec, n: recommended.length, icon: 'star' }, { id: 'all', label: t.all, n: general.length, icon: 'file' }].filter(v => v.n)
  const projViews = projGroups.map(g => ({ id: projectView(g.name), label: g.name, full: `${g.name} · ${t.projectTip}`, n: g.n, mine: g.mine }))
  const stageTag = <span className="ctp-stage">{lang === 'en' ? 'stage' : 'השלב'}</span>
  const mineTag = <span className="ctp-stage">{t.mine}</span>

  const axis = viewProj ? 'proj' : view === 'rec' ? 'rec' : 'stage'
  const axes = [projViews.length && ['proj', t.byProject, () => pickView(projViews[0].id)], ['stage', t.byStage, () => pickView(views.find(v => v.id === stageCat) ? stageCat : views[0]?.id || 'all')], recommended.length && ['rec', t.recShort, () => pickView('rec')]].filter(Boolean)
  const langSeg = (
    <div className="ctp-seg" role="group" aria-label={t.langLabel}>
      {['he', 'en'].map(l => <button key={l} type="button" aria-pressed={tplLang === l} aria-label={t[l]} title={'ההודעה תיכתב בשפה הזו · נשמר לאדם הזה, גם לאוטומציות'} onClick={() => setTplLang(l)}>{ph ? (l === 'he' ? 'עב' : 'EN') : t[l]}</button>)}
    </div>
  )
  const when = theirs ? whenOf(theirs.at, lang) : ''
  const theirsBubble = theirs && <span className="ctp-in-b"><span className="tx" dir="auto">{theirs.text || t.media}</span><span className="tm">{when}{when ? ', ' : ''}{theirs.waiting ? t.notYet : t.answered}</span></span>
  const header = ph ? (
    <div className="ctp-mh">
      {finding ? (
        <div className="ctp-mtop">
          <label className="ctp-search"><Icon name="search" size={18}/><input type="search" enterKeyHint="search" autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder={t.searchM} aria-label={t.search}/></label>
          <button type="button" className="ctp-ib" onClick={() => { setFinding(false); setQ('') }} aria-label={t.back}><Icon name="x" size={22}/></button>
        </div>
      ) : (
        <div className="ctp-mtop">
          <div className="ctp-who"><b><bdi>{theirs ? t.replyTo(firstName(lead)) : t.firstTo(firstName(lead))}</bdi></b>{leadProp && <span><bdi>{leadProp}</bdi></span>}</div>
          {langSeg}
          <button type="button" className="ctp-ib" onClick={() => setFinding(true)} aria-label={t.search}><Icon name="search" size={21}/></button>
          <button type="button" className="ctp-ib" onClick={onClose} aria-label={t.close}><Icon name="x" size={22}/></button>
        </div>
      )}
      {theirs && <div className="ctp-ctxbox">
        <button type="button" className={`ctp-ctx${whole ? ' whole' : ''}`} aria-expanded={whole} onClick={() => setWhole(v => !v)}><span className="ctp-lbl"><bdi>{t.wrote(firstName(lead))}</bdi></span>{theirsBubble}</button>
        {questions.length > 0 && <div className="ctp-asked"><span className="ctp-lbl">{t.asked}</span>{questions.map(q1 => q1.items[0]
          ? <button key={q1.id} type="button" onClick={() => openAnswer(q1.items[0])}><Icon name="check" size={14} sw={2.4}/>{askName(q1.id, lang)}</button>
          : <span key={q1.id} className="no">{askName(q1.id, lang)}, {t.noFact}</span>)}</div>}
      </div>}
    </div>
  ) : (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px 10px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 'none' }}>
        <span style={{ display: 'inline-flex', width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center', background: 'rgba(0,168,132,.12)', color: 'var(--ctp-green)' }}><Icon name="file" size={16}/></span>
        <div style={{ lineHeight: 1.2 }}><b style={{ fontSize: 14.5 }}>{t.title}</b><div style={{ fontSize: 11.5, color: 'var(--ctp-sub)' }}>{t.count(all.length)}</div></div>
      </div>
      <label className="ctp-search"><Icon name="search" size={16}/><input value={q} onChange={e => setQ(e.target.value)} placeholder={t.search} aria-label={t.search} autoFocus/></label>
      {langSeg}
      <button type="button" className="ctp-ib" onClick={onClose} aria-label={t.close} title={t.close}><Icon name="x" size={18}/></button>
    </div>
  )

  // a phone: where to look scrolls away with the list, their message stays
  const phNav = ph && !finding && <>
    <div className="ctp-axes" role="tablist" aria-label={t.title}>
      {axes.map(([id, label, go]) => <button key={id} type="button" role="tab" aria-selected={axis === id} onClick={go}>{label}</button>)}
    </div>
    {axis !== 'rec' && (
      <div ref={chipsRef} className="ctp-mchips" role="group" aria-label={axis === 'proj' ? t.projects : t.byStage}>
        {(axis === 'proj' ? projViews : views.filter(v => v.id !== 'rec')).map(v => <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => pickView(v.id)}><bdi>{v.label}</bdi><span>{v.n}</span></button>)}
      </div>
    )}
    {facts?.p_name && <div className="ctp-facts" role="note" aria-label={t.factsOf}><b><bdi>{facts.p_name}</bdi></b><span><bdi>{[facts.p_specs, facts.p_price].filter(Boolean).join(', ')}</bdi></span></div>}
  </>

  const outBar = !ql && viewProj && onSaved && projItems.length > 0 && (askOut
        ? <div className="ctp-proj ask" role="alertdialog" aria-label={t.out}><span>{t.outAsk(projItems.length)}</span><button type="button" className="ctp-btn sec sm" autoFocus onClick={takeOut}>{t.outYes}</button><button type="button" className="ctp-btn ghost sm" onClick={() => setAskOut(false)}>{t.outNo}</button></div>
        : <div className="ctp-proj">{projItems.some(x => x.pid) ? <><Icon name="check" size={14} sw={2.2}/><span>{t.live}</span></> : <span/>}<button type="button" className="ctp-btn ghost sm" onClick={() => setAskOut(true)}><Icon name="x" size={14}/>{t.out}</button></div>)

  const list = (
    <div ref={listRef} className="ctp-list">{phNav}<div role="listbox" aria-label={t.title}>
      {tplSave.state.phase === 'out' && <div role="status" className="ctp-proj"><Icon name="check" size={14} sw={2.4}/><span>{t.outDone} · <bdi>{tplSave.state.name}</bdi></span><button type="button" className="ctp-btn ghost sm" onClick={() => tplSave.setProject(tplSave.state.name, false)}><Icon name="undo" size={14}/>{lang === 'en' ? 'Undo' : 'החזרה'}</button></div>}
      {!ph && outBar}
      {!flat.length && <div style={{ padding: 28, textAlign: 'center', color: 'var(--ctp-sub)' }}>{t.none}</div>}
      {sections.map(s => (
        <div key={s.id} role="group" className={ph && s.id === 'ans' ? 'ctp-ans' : undefined} aria-label={s.label || undefined}>
          {s.label && <div className="ctp-sec">{s.star ? <span style={{ color: 'var(--ctp-green)' }}><Icon name="star" size={13} sw={2}/></span> : !ph && <span style={{ width: 7, height: 7, borderRadius: '50%', background: s.color }}/>}{s.label}<span style={{ fontWeight: 500 }}>{ph ? s.items.length : `· ${s.items.length}`}</span></div>}
          {s.items.map(x => {
            const key = `${s.id}:${x.id}`, on = cur?.key === key
            const wasSent = justSent[x.id] || sentIds.has(x.id)
            return (
              <div key={key} role="option" aria-selected={on} className="ctp-row"
                onClick={() => { setSelKey(key); if (!split) setShowPv(true) }} onDoubleClick={() => insert(x)}>
                {(!ph || x.image) && <Thumb x={x} size={ph ? 48 : 36}/>}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="t"><span>{titleOf(x, tplLang)}</span>{x.project && !viewProj && <span className="ctp-ptag" title={x.project}><Icon name="home" size={10}/><span>{x.project}</span></span>}{x.clash && <span className="ctp-badge" style={{ color: 'var(--au-amber-text)', background: 'rgba(192,138,46,.14)' }}>{t.clashTag}</span>}{x.id === autoId && <span className="ctp-badge"><Icon name="star" size={10} sw={2.4}/>{t.auto}</span>}{x.files?.length > 0 && <PaperClip n={x.files.length}/>}{wasSent && <span className="ctp-badge"><Icon name="check" size={11} sw={2.4}/>{t.sent}</span>}</div>
                  <div className="p">{(ph ? gist(edits[ek(x)] ?? x.text, tplLang) : (edits[ek(x)] ?? x.text).replace(/\n+/g, ' ')) || '—'}</div>
                </div>
              </div>
            )
          })}
        </div>
      ))}
      </div>{ph && outBar}
    </div>
  )

  const preview = sel && (
    <div className="ctp-pv">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', background: 'var(--ctp-panel)', borderBottom: '1px solid var(--ctp-line)' }}>
        {!split && <button type="button" className="ctp-ib" onClick={() => setShowPv(false)} aria-label={t.back} title={t.back}><Icon name="arrowBack" size={18} flip={!rtl}/></button>}
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: 13.5, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{titleOf(sel, tplLang)}</div>
          <div style={{ fontSize: ph ? 13 : 11.5, color: 'var(--ctp-sub)' }}>{ph ? (theirs ? t.replyTo : t.firstTo)(firstName(lead)) : t.for(firstName(lead))}</div>
        </div>
        {(justSent[sel.id] || sentIds.has(sel.id)) && <span className="ctp-badge"><Icon name="check" size={11} sw={2.4}/>{justSent[sel.id] ? t.sentNow : t.sent}</span>}
      </div>
      <div className="ctp-chat" dir={tplLang === 'en' ? 'ltr' : 'rtl'}>
        {ph && theirs && <div className="ctp-ctx whole"><span className="ctp-lbl"><bdi>{t.wrote(firstName(lead))}</bdi></span>{theirsBubble}</div>}
        {ph && <span className="ctp-lbl me">{t.ours}</span>}
        <div className="ctp-bubble ctp-in" key={sel.id + tplLang}>
          {imgOf(sel) && <img src={imageThumb(sel.image, 640).replace('&h=640&fit=cover', '')} alt=""/>}
          <textarea ref={areaRef} value={textOf(sel)} rows={1} dir={tplLang === 'en' ? 'ltr' : 'rtl'} aria-label={t.editable} title={t.editable}
            onChange={e => setEdits(s => ({ ...s, [ek(sel)]: e.target.value }))}/>
        </div>
        {sel.image && (
          <div className="ctp-imgbar" style={{ alignSelf: 'flex-end' }}>
            <button type="button" className="ctp-btn ghost sm" onClick={() => setNoImg(s => ({ ...s, [sel.id]: !s[sel.id] }))}>
              <Icon name={noImg[sel.id] ? 'image' : 'x'} size={14}/>{noImg[sel.id] ? t.withImg : t.noImg}
            </button>
          </div>
        )}
        {sel.clash && <div className="ctp-note" role="note" style={{ color: 'var(--au-amber-text)', fontWeight: 600 }}><Icon name="bolt" size={13}/>{t.clash(sel.clash)}</div>}
        {sel.files?.length > 0 && <div className="ctp-note"><Icon name="paperclip" size={13}/>{t.filesToo(sel.files.length)}</div>}
        {ph && sel.pid && sel.cat === 'answers' && !String(sel.id).endsWith('_check') && <div className="ctp-note"><Icon name="check" size={13} sw={2.2}/>{t.fromRec}</div>}
        <div className="ctp-note"><Icon name="pencil" size={13}/>{t.editable}</div>
      </div>
      <div className="ctp-acts">
        {((savedKey === ek(sel) && tplSave.state.phase !== 'out') || tplSave.state.phase === 'error') && <SaveTemplateNote lang={lang} state={tplSave.state} onUndo={tplSave.undo} color="var(--ctp-green)"/>}
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="ctp-btn pri" style={{ flex: 1.3 }} disabled={!!busy || (!textOf(sel).trim() && !imgOf(sel))} onClick={() => send(sel)}>
            {busy === sel.id ? t.sending : <><Icon name="send" size={16} flip={rtl}/>{t.send}</>}
          </button>
          <button type="button" className="ctp-btn sec" style={{ flex: 1 }} onClick={() => insert(sel)}><Icon name="insert" size={16} flip={rtl}/>{t.insert}</button>
        </div>
        <div className="ctp-more" style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
          {changed && onSaved && <SaveTemplateButton lang={lang} busy={tplSave.state.phase === 'saving'} onClick={saveTpl} color="var(--ctp-green)"/>}
          {onEdit && <button type="button" className="ctp-btn ghost sm" title={t.editTip} onClick={() => { onClose?.(); onEdit(sel, changed ? { [tplLang]: savedWording(sel, tplLang, textOf(sel), markedOf(sel), lead || {}) } : null, tplLang, !!changed) }}><Icon name="pencil" size={14}/>{t.edit}</button>}
          {changed && <button type="button" className="ctp-btn ghost sm" onClick={() => setEdits(s => { const n = { ...s }; delete n[ek(sel)]; return n })}><Icon name="undo" size={14}/>{t.reset}</button>}
          {split && <span style={{ marginInlineStart: 'auto', fontSize: 11.5, color: 'var(--ctp-sub)' }}>{t.keys}</span>}
        </div>
      </div>
    </div>
  )

  return (
    <div ref={rootRef} className={`ctp ctp-in ctp-win${ph ? ' ph' : ''}`} dir={rtl ? 'rtl' : 'ltr'} onKeyDown={onKey} tabIndex={-1} role="dialog" aria-modal aria-label={t.title} style={vars(WA)}>
      {!(ph && showPv && preview) && header}
      {!wide && !ph && projViews.length > 0 && (
        <div className="ctp-chips" role="group" aria-label={t.projects}>
          <span className="ctp-plabel">{t.projects}</span>
          {projViews.map(v => <button key={v.id} type="button" aria-pressed={!ql && view === v.id} title={v.full} onClick={() => pickView(v.id)}><Icon name="home" size={13}/><bdi>{v.label}</bdi><span className="ctp-pn">{v.n}</span>{v.mine && mineTag}</button>)}
        </div>
      )}
      {!wide && !ph && (
        <div className="ctp-chips" role="group" aria-label={t.byStage}>
          {views.map(v => <button key={v.id} type="button" aria-pressed={!ql && view === v.id} title={v.full} onClick={() => pickView(v.id)}>{v.icon === 'star' ? <span style={{ color: 'var(--ctp-green)' }}><Icon name="star" size={13} sw={2}/></span> : v.cat ? <span style={{ width: 7, height: 7, borderRadius: '50%', background: v.cat.color, flex: 'none' }}/> : null}{v.label} <span style={{ opacity: .7 }}>{v.n}</span>{v.stage && stageTag}</button>)}
        </div>
      )}
      <div className="ctp-body" style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: wide ? 'clamp(200px,19%,248px) minmax(0,1fr) minmax(320px,1.08fr)' : split ? 'minmax(0,1fr) minmax(280px,1fr)' : 'minmax(0,1fr)', borderTop: '1px solid var(--ctp-line)' }}>
        {wide && (
          <nav className="ctp-nav" aria-label={t.title}>
            {projViews.length > 0 && <>
              <div className="ctp-navh">{t.projects}</div>
              {projViews.map(v => (
                <button key={v.id} type="button" aria-pressed={!ql && view === v.id} title={v.full} onClick={() => pickView(v.id)}>
                  <span className="ctp-ptile"><Icon name="home" size={14}/></span>
                  <span className="ctp-pname" title={v.label} style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v.label}{v.mine && <> {mineTag}</>}</span><span className="n">{v.n}</span>
                </button>
              ))}
              <div className="ctp-navh">{t.byStage}</div>
            </>}
            {views.map(v => (
              <button key={v.id} type="button" aria-pressed={!ql && view === v.id} title={v.full} onClick={() => pickView(v.id)}>
                {v.cat ? <CatTile cat={v.cat.id} color={v.cat.color} size={24} radius={7}/> : <span style={{ display: 'inline-flex', width: 24, height: 24, alignItems: 'center', justifyContent: 'center', borderRadius: 7, background: 'rgba(0,168,132,.12)', color: 'var(--ctp-green)' }}><Icon name={v.icon} size={13} sw={2}/></span>}
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v.label}</span>{v.stage && stageTag}<span className="n">{v.n}</span>
              </button>
            ))}
          </nav>
        )}
        {split ? <>{list}{preview || <div className="ctp-pv"/>}</> : (showPv && preview ? preview : list)}
      </div>
    </div>
  )
}

// ── Over the empty message box: the messages that fit this lead now — a click puts one in the box, the arrow sends ──
const QT = {
  he: { label: 'הצעות', more: 'כל התבניות', sendTip: 'שליחה מיידית', putTip: 'להכניס לתיבה', props: 'לפי פרויקט', propsTip: 'התבניות של כל פרויקט, עם הקבצים והתמונות שלהן',
    files: n => (n === 1 ? 'קובץ אחד' : `${n} קבצים`), thisLead: 'הנכס של הליד', noProps: 'עוד אין הודעות לנכסים. שומרים הודעה כתבנית (▾ על הודעה → "שמירה כתבנית") ובוחרים לה נכס.', put: 'לתיבה', send: 'שלח' },
  en: { label: 'Suggested', more: 'All templates', sendTip: 'Send now', putTip: 'Put in the box', props: 'By project', propsTip: 'The templates of each project, with their files and pictures',
    files: n => (n === 1 ? '1 file' : `${n} files`), thisLead: "The lead's property", noProps: 'No property messages yet. Save a message as a template (▾ on a message → "Save as a template") and pick its property.', put: 'To the box', send: 'Send' },
}
const PaperClip = ({ n }) => n ? <span className="ctp-badge" style={{ gap: 3 }}><Icon name="paperclip" size={11}/>{n}</span> : null
export function ChatQuickChips({ WA, lead, msgs = [], autoConfig, lang = 'he', onSend, onInsert, onMore }) {
  useCtpCss()
  const t = QT[lang] || QT.he
  const rtl = lang !== 'en'
  const [tplLang] = useMsgLang(lead)
  const ph = usePhone()
  const { recommended, propTpls, leadProp } = useTemplateData({ lead, msgs, autoConfig, tplLang })
  const [busy, setBusy] = useState(null)
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState(null)
  const btnRef = useRef(null), popRef = useRef(null)
  useLayoutEffect(() => {
    if (!open) return
    const place = () => { const r = btnRef.current?.getBoundingClientRect(); if (!r) return; const w = Math.min(460, window.innerWidth - 16); setPos({ w, left: Math.max(8, Math.min(window.innerWidth - w - 8, rtl ? r.right - w : r.left)), bottom: window.innerHeight - r.top + 6 }) }
    place(); window.addEventListener('resize', place); return () => window.removeEventListener('resize', place)
  }, [open, rtl])
  useEffect(() => {
    if (!open) return
    const down = e => { if (!btnRef.current?.contains(e.target) && !popRef.current?.contains(e.target)) setOpen(false) }
    const key = e => { if (e.key === 'Escape') { e.preventDefault(); setOpen(false) } }
    document.addEventListener('pointerdown', down, true); document.addEventListener('keydown', key)
    return () => { document.removeEventListener('pointerdown', down, true); document.removeEventListener('keydown', key) }
  }, [open])
  const send = async x => { setBusy(x.id); await onSend?.(x.text, { image: x.image, files: templateAttachments(x) }); setBusy(null) }
  if (!recommended.length && !propTpls.length) return null
  // a phone: the suggestions alone, one line — "תבניות" is in the message box, and sending waits for the box (a chip that sends is easy to hit by mistake)
  if (ph) return recommended.length ? <div className="ctp ctp-chipsrow ctp-msugg" role="group" aria-label={t.label} dir={rtl ? 'rtl' : 'ltr'} style={vars(WA)}>{recommended.map(x => <button key={x.id} type="button" onClick={() => onInsert?.(x.text, x, tplLang)}>{titleOf(x, lang)}</button>)}</div> : null
  const groups = []
  for (const x of propTpls) { const g = groups.find(g => sameProject(g.project, x.project)); if (g) g.items.push(x); else groups.push({ project: String(x.project).trim(), items: [x] }) }
  const thumb = x => x.image ? <img className="ctp-thumb" src={imageThumb(x.image, 56)} alt="" width={26} height={26} style={{ borderRadius: '50%' }}/> : <CatTile cat={x.cat} color={catOf(x.cat)?.color} size={26} radius={13}/>
  return (
    <div className="ctp ctp-chipsrow" dir={rtl ? 'rtl' : 'ltr'} onWheel={e => { const el = e.currentTarget; if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && el.scrollWidth > el.clientWidth) el.scrollLeft += rtl ? -e.deltaY : e.deltaY }} style={{ ...vars(WA), flexShrink: 0, background: 'var(--ctp-soft)', borderTop: '1px solid var(--ctp-line)' }}>
      <span style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 600, color: 'var(--ctp-sub)' }}><Icon name="bolt" size={14}/>{t.label}</span>
      {/* "כל התבניות" first, right next to the label (on the right in Hebrew) — always in reach, never pushed to the far end */}
      {onMore && <button type="button" className="ctp-btn ghost sm" style={{ flex: 'none', color: 'var(--ctp-green)', fontWeight: 700, border: '1px solid rgba(0,168,132,.35)', background: 'rgba(0,168,132,.08)' }} onClick={onMore}><Icon name="file" size={14}/>{t.more}<Icon name={rtl ? 'chevronLeft' : 'chevronRight'} size={14}/></button>}
      <button ref={btnRef} type="button" className="ctp-btn ghost sm" aria-haspopup="dialog" aria-expanded={open} title={t.propsTip} onClick={() => setOpen(o => !o)}
        style={{ flex: 'none', fontWeight: 700, color: 'var(--ctp-text)', border: '1px solid var(--ctp-line)', background: open ? 'var(--ctp-hover)' : 'var(--ctp-panel)' }}>
        <Icon name="home" size={14}/>{t.props}{propTpls.length > 0 && <span className="ctp-badge">{propTpls.length}</span>}<span aria-hidden="true" style={{ fontSize: 9, opacity: .6 }}>▲</span>
      </button>
      {recommended.map(x => (
        <span key={x.id} className="ctp-chip">
          <button type="button" className="pick" title={`${t.putTip}\n\n${x.text}${x.files?.length ? `\n\n📎 ${x.files.map(f => f.name).join(', ')}` : ''}`} onClick={() => onInsert?.(x.text, x, tplLang)}>
            {thumb(x)}
            <span>{titleOf(x, lang)}</span>
            <PaperClip n={x.files?.length}/>
          </button>
          <button type="button" className="go" aria-label={`${t.sendTip}: ${titleOf(x, lang)}`} title={t.sendTip} disabled={!!busy} onClick={() => send(x)}>
            {busy === x.id ? <span style={{ fontSize: 12 }}>…</span> : <Icon name="send" size={14} flip={rtl}/>}
          </button>
        </span>
      ))}
      {open && pos && createPortal(
        <div ref={popRef} role="dialog" aria-label={t.props} className="ctp" dir={rtl ? 'rtl' : 'ltr'}
          style={{ ...vars(WA), position: 'fixed', left: pos.left, bottom: pos.bottom, width: pos.w, maxHeight: 'min(460px, 60vh)', overflowY: 'auto', zIndex: 3000, background: 'var(--ctp-panel)', border: '1px solid var(--ctp-line)', borderRadius: 12, boxShadow: '0 16px 40px rgba(0,0,0,.25)', padding: '4px 0' }}>
          {!groups.length && <div style={{ padding: 16, fontSize: 13, color: 'var(--ctp-sub)', lineHeight: 1.6 }}>{t.noProps}</div>}
          {groups.map(g => (
            <div key={g.project}>
              <div className="ctp-sec" style={{ background: 'var(--ctp-panel)' }}><Icon name="home" size={12}/>{g.project}{g.items.some(x => ofProject(x, leadProp)) && <span className="ctp-stage">{t.thisLead}</span>}</div>
              {g.items.map(x => (
                <div key={x.id} className="ctp-row" style={{ cursor: 'default' }}>
                  {thumb(x)}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="t"><span>{titleOf(x, lang)}</span>{x.files?.length > 0 && <span className="ctp-badge" title={x.files.map(f => f.name).join('\n')}><Icon name="paperclip" size={11}/>{t.files(x.files.length)}</span>}</div>
                    <div className="p" dir="auto">{x.text.replace(/\s+/g, ' ')}</div>
                  </div>
                  <button type="button" className="ctp-btn sec sm" onClick={() => { setOpen(false); onInsert?.(x.text, x, tplLang) }}>{t.put}</button>
                  <button type="button" className="ctp-btn pri sm" disabled={!!busy} onClick={async () => { await send(x); setOpen(false) }}>{busy === x.id ? '…' : t.send}</button>
                </div>
              ))}
            </div>
          ))}
        </div>, document.body)}
    </div>
  )
}

// ── Chat header → "תבניות ▾": every template in one dropdown (recommended, personal, then each category). A click puts
// the message in the box to review and send; "שלח" sends it as is. Arrow keys + Enter work (Ctrl+Enter sends), Esc closes.
const MT = {
  he: { button: 'תבניות', search: 'חיפוש תבנית', rec: 'מומלצות לליד', send: 'שלח', edit: 'עריכת התבנית', sending: '…', sent: 'נשלח', all: 'פתיחת חלון התבניות', none: 'לא נמצאו תבניות', hint: 'לחיצה מכניסה לתיבה · Ctrl+Enter שולח', sendTip: 'שליחה מיידית בלי עריכה', count: n => `${n} תבניות` },
  en: { button: 'Templates', search: 'Search templates', rec: 'Recommended', send: 'Send', edit: 'Edit the template', sending: '…', sent: 'Sent', all: 'Open the templates window', none: 'No templates found', hint: 'A click puts it in the box · Ctrl+Enter sends', sendTip: 'Send right away, as is', count: n => `${n} templates` },
}
export function ChatTemplateMenu({ WA, lead, msgs = [], autoConfig, lang = 'he', onSend, onInsert, onEdit, onOpenPanel }) {
  useCtpCss()
  const t = MT[lang] || MT.he
  const rtl = lang !== 'en'
  const [open, setOpen] = useState(false)
  const [tplLang, setTplLang] = useMsgLang(lead)
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const [busy, setBusy] = useState(null)
  const [pos, setPos] = useState(null)
  const btnRef = useRef(null), menuRef = useRef(null), listRef = useRef(null)
  const { all, general, sentIds, recommended, stageCat, leadProp } = useTemplateData({ lead, msgs, autoConfig, tplLang })

  // sections: recommended, the lead's project, then personal, then every other category (search = one flat list)
  const ql = q.trim().toLowerCase()
  const sections = useMemo(() => {
    if (ql) return [{ id: 'q', items: all.filter(x => templateMatches(x, ql)) }]
    // the lead's stage first (what fits now), then the pipeline's order; the lead's own project's templates right after the recommended
    const order = [stageCat, ...CATEGORIES.map(c => c.id).filter(id => id !== stageCat)]
    const mine = leadProp ? all.filter(x => ofProject(x, leadProp)) : []
    return [{ id: 'rec', label: t.rec, star: true, items: recommended }, ...(mine.length ? [{ id: 'proj', label: String(leadProp), home: true, items: mine }] : []), ...order.map(id => { const c = catOf(id); return { id, label: c ? (lang === 'en' ? c.en : c.he) : id, color: c?.color, items: general.filter(x => x.cat === id) } })].filter(sc => sc.items.length)
  }, [all, recommended, ql, lang, t.rec, stageCat, leadProp])
  const flat = sections.flatMap(sc => sc.items.map(x => ({ x, key: `${sc.id}:${x.id}` })))

  const place = () => {
    const r = btnRef.current?.getBoundingClientRect(); if (!r) return
    const w = Math.min(470, window.innerWidth - 16)
    const left = Math.min(Math.max(8, lang === 'en' ? r.left : r.right - w), window.innerWidth - w - 8)
    setPos({ left, top: r.bottom + 6, width: w, maxHeight: Math.max(260, window.innerHeight - r.bottom - 24) })
  }
  useLayoutEffect(() => { if (open) place() }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return
    const down = e => { if (!menuRef.current?.contains(e.target) && !btnRef.current?.contains(e.target)) setOpen(false) }
    const re = () => place()
    window.addEventListener('mousedown', down); window.addEventListener('resize', re)
    return () => { window.removeEventListener('mousedown', down); window.removeEventListener('resize', re) }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setActive(0) }, [q, tplLang])
  useEffect(() => { listRef.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' }) }, [active])

  const pick = x => { onInsert?.(x.text, x, tplLang); setOpen(false); setQ('') }
  const send = async x => {
    if (busy) return
    setBusy(x.id)
    const ok = await onSend?.(x.text, { image: x.image, files: templateAttachments(x) })
    setBusy(null)
    if (ok) { setOpen(false); setQ('') }
  }
  const onKey = e => {
    if (e.key === 'Escape') { setOpen(false); btnRef.current?.focus() }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive(i => Math.min(flat.length - 1, i + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(i => Math.max(0, i - 1)) }
    else if (e.key === 'Enter' && flat[active] && e.target.tagName !== 'BUTTON') { e.preventDefault(); if (e.ctrlKey || e.metaKey) send(flat[active].x); else pick(flat[active].x) }
  }

  let i = -1
  return (
    <>
      <button ref={btnRef} type="button" className="ctp-hbtn" style={vars(WA)} onClick={() => setOpen(v => !v)} aria-haspopup="listbox" aria-expanded={open}>
        <Icon name="file" size={16}/>{t.button}<Icon name="chevronDown" size={14}/>
      </button>
      {open && pos && (
        <div ref={menuRef} role="dialog" aria-label={t.button} dir={rtl ? 'rtl' : 'ltr'} onKeyDown={onKey} className="ctp ctp-in"
          style={{ ...vars(WA), position: 'fixed', zIndex: 3000, left: pos.left, top: pos.top, width: pos.width, maxHeight: Math.min(pos.maxHeight, 600), display: 'flex', flexDirection: 'column', background: 'var(--ctp-panel)', border: '1px solid var(--ctp-line)', borderRadius: 14, boxShadow: '0 16px 48px rgba(11,20,26,.22)', overflow: 'hidden' }}>
          <div style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 8, borderBottom: '1px solid var(--ctp-line)' }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <label className="ctp-search" style={{ height: 36 }}><Icon name="search" size={15}/><input value={q} onChange={e => setQ(e.target.value)} placeholder={t.search} autoFocus aria-label={t.search}/></label>
              <div className="ctp-seg" role="group" aria-label="שפת ההודעה">
                {['he', 'en'].map(l => <button key={l} type="button" aria-pressed={tplLang === l} title={'ההודעה תיכתב בשפה הזו · נשמר לאדם הזה, גם לאוטומציות'} onClick={() => setTplLang(l)}>{l === 'he' ? 'עברית' : 'English'}</button>)}
              </div>
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--ctp-sub)' }}>{t.count(all.length)}{typeof window !== 'undefined' && window.innerWidth > 700 ? ` · ${t.hint}` : ''}</div>
          </div>
          <div ref={listRef} role="listbox" style={{ overflowY: 'auto', flex: 1, minHeight: 0 }}>
            {!flat.length && <p style={{ textAlign: 'center', color: 'var(--ctp-sub)', fontSize: 13, padding: 22, margin: 0 }}>{t.none}</p>}
            {sections.map(sc => (
              <div key={sc.id}>
                {sc.label && <div className="ctp-sec">{sc.star ? <span style={{ color: 'var(--ctp-green)' }}><Icon name="star" size={13} sw={2}/></span> : sc.home ? <Icon name="home" size={12}/> : <span style={{ width: 7, height: 7, borderRadius: '50%', background: sc.color }}/>}{sc.label}<span style={{ fontWeight: 500 }}>· {sc.items.length}</span></div>}
                {sc.items.map(x => {
                  i += 1
                  const idx = i, on = idx === active
                  return (
                    <div key={sc.id + x.id} data-i={idx} role="option" aria-selected={on} className="ctp-mrow" onMouseEnter={() => setActive(idx)}>
                      <div onClick={() => pick(x)} title={x.text} style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
                        <Thumb x={x} size={32}/>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600 }}>
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{titleOf(x, tplLang)}</span>
                            {sentIds.has(x.id) && <span className="ctp-badge"><Icon name="check" size={10} sw={2.4}/>{t.sent}</span>}
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--ctp-sub)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: 1 }}>{x.text.replace(/\n+/g, ' · ')}</div>
                        </div>
                      </div>
                      <div className="acts">
                        {onEdit && <button type="button" className="ctp-ib" style={{ width: 30, height: 30 }} title={t.edit} aria-label={`${t.edit}: ${titleOf(x, tplLang)}`} onClick={() => { setOpen(false); onEdit(x, null, tplLang, false) }}><Icon name="pencil" size={14}/></button>}
                        <button type="button" className="ctp-btn pri sm" title={t.sendTip} onClick={() => send(x)} disabled={!!busy}>{busy === x.id ? t.sending : <><Icon name="send" size={13} flip={rtl}/>{t.send}</>}</button>
                      </div>
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
          {onOpenPanel && <button type="button" className="ctp-btn ghost" onClick={() => { setOpen(false); onOpenPanel() }}
            style={{ borderRadius: 0, borderTop: '1px solid var(--ctp-line)', height: 40, color: 'var(--ctp-green)', background: 'var(--ctp-soft)' }}>{t.all}<Icon name={rtl ? 'chevronLeft' : 'chevronRight'} size={14}/></button>}
        </div>
      )}
    </>
  )
}
