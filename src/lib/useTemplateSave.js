// "שמירת תבנית" — one click in any message box: the edited wording takes the template's place everywhere (chats, automations,
// bulk sends), with "ביטול" for a few seconds. The rules are lib/template-edit.js savedWording() / overwriteWording().
import { useState, useRef, useEffect, useCallback } from 'react'
import { autoApi } from '../AutomationsApi.jsx'
import { getTemplate, mergeConfig, renderTemplate } from '../../lib/automations-shared.js'
import { setProjectOut } from '../../lib/property-library.js'
import { savedWording, overwriteWording, undoOverwrite } from '../../lib/template-edit.js'

const TXT = {
  he: { gone: 'התבנית הזו נמחקה בינתיים', empty: 'אין טקסט לשמור', fail: 'התבנית לא נשמרה', undoFail: 'הביטול לא נשמר' },
  en: { gone: 'This template was deleted meanwhile', empty: 'There is no text to save', fail: 'The template was not saved', undoFail: 'The undo was not saved' },
}
// the config as it is on the server now — never this screen's copy, so a change made elsewhere isn't written over
const fresh = async () => { const d = await autoApi.get('auto-config'); if (!d?.config) throw new Error('no config'); return d.config }

export function useTemplateSave({ lang = 'he', onSaved }) {
  const t = TXT[lang] || TXT.he
  const [state, setState] = useState({ phase: 'idle' })
  const timer = useRef(null), last = useRef(null), cb = useRef(onSaved)
  cb.current = onSaved
  useEffect(() => () => clearTimeout(timer.current), [])
  const show = (s, ms = 0) => { clearTimeout(timer.current); setState(s); if (ms) timer.current = setTimeout(() => setState({ phase: 'idle' }), ms) }
  const clear = useCallback(() => { clearTimeout(timer.current); setState({ phase: 'idle' }) }, [])

  /** → { tpl, marked } of the saved template (for the box to compare with), or null */
  const save = async ({ id, tplLang = 'he', text, marked, lead }) => {
    if (!String(text || '').trim()) { show({ phase: 'error', msg: t.empty }, 6000); return null }
    show({ phase: 'saving' })
    try {
      const cfg = await fresh()
      const tpl = getTemplate(mergeConfig(cfg), id)
      if (!tpl) { show({ phase: 'error', msg: t.gone }, 8000); return null }
      const { next, prev } = overwriteWording(cfg, tpl, tplLang, savedWording(tpl, tplLang, text, marked, lead || {}))
      await autoApi.post('auto-config', { config: next })
      last.current = { id, prev }
      cb.current?.(next)
      show({ phase: 'saved', title: (tplLang === 'en' ? tpl.en_title || tpl.he_title : tpl.he_title || tpl.en_title) || '' }, 14000)
      const now = getTemplate(mergeConfig(next), id)
      return { tpl: now, marked: renderTemplate(now, lead || {}, mergeConfig(next), tplLang, { keys: true }) }
    } catch (e) { show({ phase: 'error', msg: `${t.fail}: ${e.message}` }, 10000); return null }
  }
  const undo = async () => {
    const l = last.current; if (!l) return false
    show({ phase: 'saving' })
    try {
      const next = undoOverwrite(await fresh(), l.id, l.prev)
      await autoApi.post('auto-config', { config: next })
      last.current = null; cb.current?.(next); show({ phase: 'undone' }, 4000)
      return true
    } catch (e) { show({ phase: 'error', msg: `${t.undoFail}: ${e.message}` }, 10000); return false }
  }
  /** a project's templates out of the chats (or back in) — they are never deleted */
  const setProject = async (name, out) => {
    show({ phase: 'saving' })
    try {
      const next = setProjectOut(await fresh(), name, out)
      await autoApi.post('auto-config', { config: next })
      cb.current?.(next)
      show({ phase: out ? 'out' : 'idle', name }, 14000)
      return true
    } catch (e) { show({ phase: 'error', msg: e.message }, 10000); return false }
  }
  return { state, save, undo, clear, setProject }
}
