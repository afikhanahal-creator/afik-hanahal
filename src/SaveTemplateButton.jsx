// The button "שמירת תבנית" and the line that says it was saved (with "ביטול") — the same in every message box
// (LeadConversation, ChatComposer, the templates window). The work is src/lib/useTemplateSave.js.
import { Icon } from './uiIcons.jsx'

const TR = {
  he: { save: 'שמירת תבנית', saving: 'שומר…', tip: 'הנוסח שבתיבה יחליף את נוסח התבנית בכל המערכת, גם בהודעות האוטומטיות. השם של הליד נשמר כמשתנה.', saved: 'התבנית עודכנה', undo: 'ביטול', undone: 'הנוסח הקודם חזר' },
  en: { save: 'Save template', saving: 'Saving…', tip: 'The wording in the box replaces the template everywhere, automatic messages included. The lead\'s name is kept as a variable.', saved: 'The template was updated', undo: 'Undo', undone: 'The previous wording is back' },
}
const G = { text: 'var(--stb-c, #008069)', tint: 'rgba(0,168,132,.13)' }

export function SaveTemplateButton({ lang = 'he', busy = false, onClick, height = 30, color }) {
  const t = TR[lang] || TR.he
  return (
    <button type="button" className="stb" title={t.tip} disabled={busy} onMouseDown={e => e.preventDefault()} onClick={onClick}
      style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', gap: 6, height, minHeight: 0, minWidth: 0, padding: '0 12px', borderRadius: 999, border: `1px solid ${color || G.text}`, background: G.tint, color: color || G.text, font: 'inherit', fontSize: 12.5, fontWeight: 600, whiteSpace: 'nowrap', cursor: busy ? 'default' : 'pointer', opacity: busy ? .6 : 1 }}>
      <Icon name="save" size={14}/>{busy ? t.saving : t.save}
    </button>
  )
}
export function SaveTemplateNote({ lang = 'he', state, onUndo, color, errorColor = '#C2283E', style }) {
  const t = TR[lang] || TR.he
  if (!['saved', 'undone', 'error'].includes(state?.phase)) return null
  const bad = state.phase === 'error', c = bad ? errorColor : (color || G.text)
  return (
    <div role={bad ? 'alert' : 'status'} style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600, color: c, minWidth: 0, ...style }}>
      {!bad && <Icon name="check" size={15} sw={2.4}/>}
      <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: bad ? 'normal' : 'nowrap' }}>{bad ? state.msg : state.phase === 'undone' ? t.undone : <>{t.saved}{state.title ? <> · <bdi>{state.title}</bdi></> : null}</>}</span>
      {state.phase === 'saved' && <button type="button" onClick={onUndo} style={{ flex: 'none', border: 'none', background: 'transparent', color: c, font: 'inherit', fontWeight: 700, textDecoration: 'underline', textUnderlineOffset: 3, cursor: 'pointer', padding: '4px 6px', minHeight: 0, minWidth: 0 }}>{t.undo}</button>}
    </div>
  )
}
