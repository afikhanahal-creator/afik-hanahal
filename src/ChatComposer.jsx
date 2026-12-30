// The WhatsApp page's message box (src/GreenAPIChat.jsx owns the state; this draws it): one card with
//  · a line naming the template the text came from (changed → "שמירת תבנית", one click with undo; the pencil opens the editor; ✕ clears the box),
//  · the attachment or the template's picture (thumbnail, name, remove),
//  · the text (grows with it; Enter sends, Shift+Enter = a new line),
// A phone (≤ 640 px) gets one row instead — "+" · the text · "תבניות" · send (src/ChatPlus.jsx) — and the return key makes a new line there.
//  · a toolbar: emoji · attach · "תבניות" … and a labelled send button that says what will go out.
// Line icons from src/uiIcons.jsx; the colors are the chat's WhatsApp palette.
import { useLayoutEffect, useState } from 'react'
import { Icon } from './uiIcons.jsx'
import { SaveTemplateButton, SaveTemplateNote } from './SaveTemplateButton.jsx'
import { insertBooking } from './lib/bookingLink.js'
import { AttachTray, pasteFiles } from './ChatAttachments.jsx'
import { imageThumb } from './lib/templateImage.js'
import { usePhone, isTouch } from './lib/useMedia.js'
import { PlusButton, PlusTiles, TemplatesPill, plusVars, useChatPlusCss, isLong } from './ChatPlus.jsx'

const TR = {
  he: {
    ph: n => (n ? `הודעה ל${/^[A-Za-z]/.test(n) ? '-' : ''}\u2068${n}\u2069…` : 'כתבו הודעה…'), send: 'שלח', sendImg: 'שלח עם תמונה', sendFiles: n => (n === 1 ? 'שלח קובץ' : `שלח ${n} קבצים`), sending: 'שולח…', emoji: 'אימוג׳י', book: 'קישור לקביעת שיחה', bookTip: 'הוספת קישור לעמוד קביעת השיחה עם אפיק הנחל', gallery: 'גלריה', galleryTip: 'גלריית הנכסים: לבחור תמונות של נכסים מהאתר ולשלוח אותן', attach: 'צירוף קבצים: תמונות, סרטונים, PDF, Word, Excel (אפשר גם לגרור או להדביק)', templates: 'תבניות',
    filesM: 'קבצים ותמונות', galleryM: 'גלריית הנכסים', bookM: 'קישור לשיחה',
    hint: 'Enter שליחה · Shift+Enter שורה חדשה', from: 'מתבנית', edited: 'נערך', editTpl: 'עריכת התבנית, או שמירה כתבנית חדשה',
    clear: 'ניקוי ההודעה', remove: 'הסרה', tplPic: 'תמונה מהתבנית', caption: 'הטקסט יופיע מתחתיה', image: 'תמונה', doc: 'מסמך',
  },
  en: {
    ph: n => (n ? `Message \u2068${n}\u2069…` : 'Write a message…'), send: 'Send', sendImg: 'Send with picture', sendFiles: n => (n === 1 ? 'Send file' : `Send ${n} files`), sending: 'Sending…', emoji: 'Emoji', book: 'Booking link', bookTip: 'Add the link to book a call with Afik Hanahal', gallery: 'Gallery', galleryTip: 'Property gallery: pick photos of the properties on the site and send them', attach: 'Attach files: photos, videos, PDF, Word, Excel (or drag / paste them)', templates: 'Templates',
    filesM: 'Files and photos', galleryM: 'Property gallery', bookM: 'Booking link',
    hint: 'Enter to send · Shift+Enter new line', from: 'From template', edited: 'edited', editTpl: 'Edit the template, or save it as a new one',
    clear: 'Clear the message', remove: 'Remove', tplPic: 'Picture from the template', caption: 'The text goes under it', image: 'Picture', doc: 'Document',
  },
}
export const EMOJI = ['😊', '🙂', '👍', '🙏', '✅', '📞', '📅', '📍', '🏠', '🔑', '💰', '📄', '👏', '💪', '❤️', '🤝', '⭐', '🎉']

const CSS = `
.ccm{flex-shrink:0;padding:8px 12px 12px;background:var(--ccm-soft);border-top:1px solid var(--ccm-line)}
.ccm *{box-sizing:border-box}
.ccm-card{background:var(--ccm-field);border:1px solid var(--ccm-line);border-radius:16px;box-shadow:0 1px 2px rgba(11,20,26,.06);transition:border-color .15s ease,box-shadow .15s ease;overflow:hidden}
.ccm-card:focus-within{border-color:var(--ccm-green);box-shadow:0 0 0 3px rgba(0,168,132,.13)}
.ccm-strip{display:flex;align-items:center;gap:8px;padding:7px 10px 7px 12px;font-size:12.5px;color:var(--ccm-sub);border-bottom:1px solid var(--ccm-line);background:var(--ccm-tint)}
.ccm-strip b{color:var(--ccm-text);font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.ccm-att{display:flex;align-items:center;gap:10px;margin:10px 10px 0;padding:6px;padding-inline-end:4px;border:1px solid var(--ccm-line);border-radius:12px;background:var(--ccm-soft);max-width:420px}
.ccm-att img{width:44px;height:44px;border-radius:9px;object-fit:cover;flex:none;display:block}
.ccm-att .doc{width:44px;height:44px;border-radius:9px;flex:none;display:inline-flex;align-items:center;justify-content:center;background:rgba(0,168,132,.12);color:var(--ccm-green)}
.ccm textarea{display:block;width:100%;border:none;outline:none;resize:none;background:transparent;color:var(--ccm-text);font:inherit;font-size:14.5px;line-height:1.5;padding:12px 14px 6px;min-height:0;max-height:180px;overflow-y:auto}
.ccm textarea::placeholder{color:var(--ccm-sub)}
.ccm textarea:focus,.ccm textarea:focus-visible{outline:none!important;box-shadow:none!important}
.ccm-bar{display:flex;align-items:center;gap:2px;padding:4px 6px 6px}
.ccm-ib{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:10px;border:none;background:transparent;color:var(--ccm-sub);cursor:pointer;min-height:0;min-width:0;padding:0;flex:none;transition:background .15s ease,color .15s ease}
.ccm-ib:hover,.ccm-ib[aria-pressed=true]{background:var(--ccm-hover);color:var(--ccm-text)}
.ccm-ib[aria-pressed=true]{color:var(--ccm-green)}
.ccm-tpl{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 11px;margin-inline-start:4px;border-radius:999px;border:1px solid var(--ccm-line);background:transparent;color:var(--ccm-text);font:inherit;font-size:12.5px;font-weight:600;cursor:pointer;min-height:0;flex:none;transition:border-color .15s ease,color .15s ease,background .15s ease}
.ccm-tpl:hover{border-color:var(--ccm-green);color:var(--ccm-green)}
.ccm-tpl[aria-pressed=true]{border-color:var(--ccm-green);background:rgba(0,168,132,.10);color:var(--ccm-green)}
.ccm-hint{margin-inline-start:auto;padding-inline-end:10px;font-size:11.5px;color:var(--ccm-sub);white-space:nowrap}
.ccm-send{display:inline-flex;align-items:center;gap:8px;height:38px;padding:0 18px;border-radius:999px;border:none;background:var(--ccm-green);color:#fff;font:inherit;font-size:13.5px;font-weight:700;cursor:pointer;min-height:0;flex:none;box-shadow:0 2px 6px rgba(0,168,132,.35);transition:background .15s ease,box-shadow .15s ease,opacity .15s ease}
.ccm-send:hover:not(:disabled){background:#019574}
.ccm-send:disabled{background:var(--ccm-hover);color:var(--ccm-sub);box-shadow:none;cursor:default}
.ccm-ib:focus-visible,.ccm-tpl:focus-visible,.ccm-send:focus-visible,.ccm-link:focus-visible{outline:2px solid var(--ccm-green);outline-offset:2px}
.ccm-link{border:none;background:transparent;color:var(--ccm-green);font:inherit;font-size:12.5px;font-weight:600;cursor:pointer;padding:3px 6px;border-radius:6px;min-height:0;white-space:nowrap}
.ccm-link:hover{background:rgba(0,168,132,.10)}
.ccm-emoji{display:grid;grid-template-columns:repeat(auto-fill,minmax(38px,1fr));gap:2px;margin-top:8px;padding:6px;border:1px solid var(--ccm-line);border-radius:14px;background:var(--ccm-field)}
.ccm-emoji button{height:38px;border:none;border-radius:9px;background:transparent;font-size:21px;cursor:pointer;min-height:0;padding:0;line-height:1}
.ccm-emoji button:hover{background:var(--ccm-hover)}
.ccm-ok{display:flex;align-items:center;gap:6px;margin:0 4px 7px;font-size:12.5px;font-weight:600;color:var(--ccm-green)}
`
let cssDone = false

export default function ChatComposer({
  WA, lang = 'he', leadName = '', input, setInput, inputRef, onSend, sending, canSend,
  attachments, onAddFiles, isDark = false, tplImg, onRemoveTplImg,
  inserted, changed, onSaveTemplate, onUndoTemplate, onEditTemplate, saveState, onClear, savedNote,
  emojiOpen, onToggleEmoji, onPickFile, onOpenGallery, templatesOpen, onToggleTemplates, msgLang, bookingBase, onSaveFilesToTemplate,
}) {
  const t = TR[lang] || TR.he
  const rtl = lang !== 'en'
  const phone = usePhone()
  const [plus, setPlus] = useState(false)
  useChatPlusCss()
  // the booking page link, at the cursor (src/lib/bookingLink.js)
  const addBooking = () => {
    const el = inputRef?.current
    const r = insertBooking(input || '', el?.selectionStart ?? (input || '').length, el?.selectionEnd, msgLang || lang, bookingBase)
    setInput(r.text)
    setTimeout(() => { const x = inputRef?.current; if (x) { x.focus(); x.setSelectionRange(r.cursor, r.cursor) } }, 20)
  }
  useLayoutEffect(() => {
    if (!cssDone && typeof document !== 'undefined') { const el = document.createElement('style'); el.id = 'ccm-css'; el.textContent = CSS; document.head.appendChild(el); cssDone = true }
  }, [])
  // the box grows with its text (up to its max height)
  useLayoutEffect(() => { const el = inputRef?.current; if (el) { el.style.height = 'auto'; el.style.height = `${Math.min(phone ? 260 : 180, el.scrollHeight)}px` } }, [input, inputRef, phone])
  const v = { '--ccm-green': WA.green, '--ccm-line': WA.border, '--ccm-sub': WA.subText, '--ccm-text': WA.bodyText, '--ccm-hover': WA.hoverRow, '--ccm-field': WA.inputFieldBg, '--ccm-soft': WA.inputBg, '--ccm-tint': WA.panelBg }
  const files = attachments?.items || []
  const pic = tplImg ? imageThumb(tplImg.url, 96) : null
  const withPic = !!tplImg && !files.length

  const tall = !!inserted || isLong(input)
  const tplBtn = <TemplatesPill compact={!!input && !tall} open={templatesOpen} onClick={onToggleTemplates} label={t.templates}/>
  const sendLabel = files.length ? t.sendFiles(files.length) : withPic ? t.sendImg : t.send
  const box = (
    <textarea ref={inputRef} rows={1} value={input} onChange={e => setInput(e.target.value)} dir={input ? 'auto' : (lang === 'en' ? 'ltr' : 'rtl')} autoComplete="off"
      placeholder={t.ph(leadName)} aria-label={t.ph(leadName)} disabled={sending} onPaste={onAddFiles ? pasteFiles(onAddFiles) : undefined} onFocus={() => setPlus(false)}
      onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && !isTouch()) { e.preventDefault(); onSend() } }}/>
  )
  return (
    <div className={`ccm${phone ? ` cpl${isDark ? ' dark' : ''}` : ''}`} dir={rtl ? 'rtl' : 'ltr'} style={phone ? { ...v, ...plusVars(WA) } : v}>
      {savedNote && <div className="ccm-ok" role="status"><Icon name="check" size={15} sw={2.4}/>{savedNote}</div>}
      <SaveTemplateNote lang={lang} state={saveState} onUndo={onUndoTemplate} color={WA.green} errorColor={isDark ? '#F15C6D' : '#C2283E'} style={{ margin: '0 4px 7px' }}/>
      <div className={phone ? `cpl-row${tall ? ' tall' : ''}` : undefined}>
      {phone && <PlusButton open={plus || emojiOpen} lang={lang} onToggle={() => { if (emojiOpen) { onToggleEmoji(); setPlus(false) } else setPlus(o => !o) }}/>}
      <div className="ccm-card cpl-card">
        {inserted && (
          <div className="ccm-strip">
            <Icon name="file" size={14}/>
            <span style={{ flex: 'none' }}>{t.from}</span>
            <b>{inserted.title}</b>
            {changed && <span style={{ flex: 'none' }}>· {t.edited}</span>}
            <span style={{ flex: 1 }}/>
            {changed && onSaveTemplate && <SaveTemplateButton lang={lang} busy={saveState?.phase === 'saving'} onClick={onSaveTemplate} color={WA.green}/>}
            {onEditTemplate && <button type="button" className="ccm-ib" style={{ width: 28, height: 28 }} onClick={onEditTemplate} aria-label={t.editTpl} title={t.editTpl}><Icon name="pencil" size={15}/></button>}
            <button type="button" className="ccm-ib" style={{ width: 28, height: 28 }} onClick={onClear} aria-label={t.clear} title={t.clear}><Icon name="x" size={15}/></button>
          </div>
        )}
        <AttachTray items={files} onRemove={attachments?.remove} lang={lang} WA={WA} isDark={isDark} notice={attachments?.notice} onDismissNotice={() => attachments?.setNotice('')} onSaveToTemplate={onSaveFilesToTemplate}/>
        {tplImg && !files.length && (
          <div className="ccm-att">
            <img src={pic} alt=""/>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--ccm-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.tplPic}</div>
              <div style={{ fontSize: 11.5, color: 'var(--ccm-sub)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{`${tplImg.title} · ${t.caption}`}</div>
            </div>
            <button type="button" className="ccm-ib" onClick={onRemoveTplImg} aria-label={t.remove} title={t.remove}><Icon name="x" size={16}/></button>
          </div>
        )}
        {phone ? <div className="cpl-line">{box}{!tall && tplBtn}</div> : box}
        {!phone && <div className="ccm-bar">
          <button type="button" className="ccm-ib" aria-pressed={!!emojiOpen} onClick={onToggleEmoji} aria-label={t.emoji} title={t.emoji}><Icon name="smile" size={20}/></button>
          <button type="button" className="ccm-ib" onClick={onPickFile} aria-label={t.attach} title={t.attach}><Icon name="paperclip" size={19}/></button>
          {onOpenGallery && <button type="button" className="ccm-ib" onClick={onOpenGallery} aria-label={t.gallery} title={t.galleryTip}><Icon name="image" size={19}/></button>}
          <button type="button" className="ccm-ib" onClick={addBooking} aria-label={t.book} title={t.bookTip}><Icon name="calendar" size={19}/></button>
          <button type="button" className="ccm-tpl" aria-pressed={!!templatesOpen} onClick={onToggleTemplates}><Icon name="file" size={15}/>{t.templates}</button>
          <span className="ccm-hint">{t.hint}</span>
          <button type="button" className="ccm-send" onClick={() => onSend()} disabled={!canSend || sending} aria-label={sendLabel}>
            {sending ? <span className="lbl">{t.sending}</span> : <><span className="lbl">{sendLabel}</span><Icon name="send" size={17} flip={rtl}/></>}
          </button>
        </div>}
      </div>
      {phone && tall && tplBtn}
      {phone && <button type="button" className="cpl-send ccm-send-m" onMouseDown={e => e.preventDefault()} onClick={() => onSend()} disabled={!canSend || sending} aria-label={sending ? t.sending : sendLabel}>{tall && (sending ? t.sending : sendLabel)}<Icon name="send" size={tall ? 18 : 20} flip={rtl}/></button>}
      </div>
      {phone && plus && !emojiOpen && <PlusTiles lang={lang} items={[
        { icon: 'paperclip', label: t.filesM, onClick: () => { setPlus(false); onPickFile() } },
        onOpenGallery && { icon: 'image', label: t.galleryM, onClick: () => { setPlus(false); onOpenGallery() } },
        { icon: 'calendar', label: t.bookM, onClick: () => { setPlus(false); addBooking() } },
        { icon: 'smile', label: t.emoji, onClick: onToggleEmoji },
      ]}/>}
      {emojiOpen && (
        <div className="ccm-emoji" role="group" aria-label={t.emoji}>
          {EMOJI.map(em => <button key={em} type="button" onClick={() => { setInput(x => x + em); inputRef?.current?.focus() }} aria-label={em}>{em}</button>)}
        </div>
      )}
    </div>
  )
}
