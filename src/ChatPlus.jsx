// The phone's message box is one row, like WhatsApp: "+" · the text · "תבניות" · send. Everything else the desktop toolbar has (files, the
// property gallery, the booking link, emoji) waits behind the "+" as tiles with words, so while typing the conversation keeps the room.
// Shared by the chats (ChatComposer) and by the Lead Center / inbox / lead card conversation (LeadConversation).
import { useLayoutEffect } from 'react'
import { Icon } from './uiIcons.jsx'

const CSS = `
.cpl{--cpl-green:#0B6B3A;--cpl-tint:rgba(0,168,132,.12)}
.cpl.dark{--cpl-green:#3DDC97;--cpl-tint:rgba(0,168,132,.2)}
.cpl *{box-sizing:border-box}
.cpl-row{display:flex;align-items:flex-end;gap:6px}
.cpl-row>.cpl-card{flex:1 1 0;min-width:0}
.cpl-line{display:flex;align-items:flex-end;min-width:0}
.cpl-line>textarea{flex:1 1 0;min-width:0;width:auto}
.cpl button{min-width:0;min-height:0}
.cpl-b{display:inline-flex;align-items:center;justify-content:center;flex:none;width:44px;height:44px;padding:0;border:none;border-radius:50%;background:transparent;color:var(--cpl-sub);cursor:pointer}
.cpl-b>svg{flex:none;transition:transform .18s var(--ease-out,ease-out)}
.cpl-b[aria-expanded=true]{color:var(--cpl-text)}.cpl-b[aria-expanded=true]>svg{transform:rotate(45deg)}
.cpl-tpl{display:inline-flex;align-items:center;justify-content:center;gap:6px;flex:none;height:34px;margin:5px;padding:0 13px;border:none;border-radius:17px;background:var(--cpl-tint);color:var(--cpl-green);font:inherit;font-size:14px;font-weight:600;cursor:pointer}
.cpl-tpl.ico{width:34px;padding:0;background:transparent;color:var(--cpl-sub)}
.cpl .cpl-send{display:inline-flex;align-items:center;justify-content:center;gap:8px;flex:none;min-width:44px;height:44px;padding:0;border:none;border-radius:22px;background:#00805F;color:#fff;font:inherit;font-size:14.5px;font-weight:600;cursor:pointer}
/* a template or a long message: the text gets the whole width, the buttons move under it */
.cpl-row.tall{flex-wrap:wrap}.cpl-row.tall>.cpl-card{order:-1;flex:1 1 100%}
.cpl-row.tall>.cpl-send{margin-inline-start:auto;padding:0 18px}
.cpl .cpl-send:disabled{background:var(--cpl-off);color:var(--cpl-sub);cursor:default}
.cpl :is(.cpl-b,.cpl-tpl,.cpl-send):focus-visible,.cpl-tile:focus-visible{outline:2px solid var(--cpl-green);outline-offset:2px}
.cpl-tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;padding:10px 0 2px}
.cpl-tile{display:flex;flex-direction:column;align-items:center;gap:7px;padding:8px 2px;border:none;border-radius:14px;background:transparent;color:var(--cpl-text);font:inherit;font-size:12.5px;line-height:1.25;text-align:center;cursor:pointer}
.cpl-tile>span{display:inline-flex;align-items:center;justify-content:center;width:52px;height:52px;border-radius:50%;background:var(--cpl-field);border:1px solid var(--cpl-line);color:var(--cpl-green)}
@media (prefers-reduced-motion:reduce){.cpl-b>svg{transition:none}}
`
let done = false
export function useChatPlusCss() {
  useLayoutEffect(() => { if (done || typeof document === 'undefined') return; const el = document.createElement('style'); el.id = 'cpl-css'; el.textContent = CSS; document.head.appendChild(el); done = true }, [])
}
export const plusVars = WA => ({ '--cpl-sub': WA.subText, '--cpl-text': WA.bodyText, '--cpl-line': WA.border, '--cpl-field': WA.inputFieldBg, '--cpl-off': WA.hoverRow })

export function PlusButton({ open, onToggle, lang = 'he' }) {
  const label = lang === 'en' ? 'Files, photos and more' : 'קבצים, תמונות ועוד'
  // the tiles take the keyboard's place: the box loses the focus, so the phone puts the keyboard away
  return <button type="button" className="cpl-b" aria-expanded={!!open} aria-label={label} onClick={() => { if (!open) document.activeElement?.blur?.(); onToggle() }}><Icon name="plus" size={25}/></button>
}
export function TemplatesPill({ compact, open, onClick, label, btnRef }) {
  return <button ref={btnRef} type="button" className={`cpl-tpl${compact ? ' ico' : ''}`} aria-haspopup="dialog" aria-expanded={!!open} aria-label={label} onClick={onClick}>{compact ? <Icon name="file" size={20}/> : label}</button>
}
// long enough to need the whole width of the screen
export const isLong = text => String(text || '').length > 110
export function PlusTiles({ items, lang = 'he' }) {
  return (
    <div className="cpl-tiles" role="group" aria-label={lang === 'en' ? 'Add to the message' : 'הוספה להודעה'}>
      {items.filter(Boolean).map(x => <button key={x.icon} type="button" className="cpl-tile" onClick={x.onClick}><span><Icon name={x.icon} size={22}/></span>{x.label}</button>)}
    </div>
  )
}
