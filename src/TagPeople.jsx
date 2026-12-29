// "@name" in every note and task box: MentionPicker (the list that opens at "@", with adding a person in place), TagButton (the same from
// a button), RemindDates (one time, several, or day after day), TagReminders (the block under a note: who gets the WhatsApp reminder and
// when) and MentionText (a note drawn with its tags). Rules: lib/tag-people.js; the server sends: lib/automations.js remindTasks().
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import DateTimePicker from './DateTimePicker.jsx'
import { BIcon } from './brandIcons.jsx'
import { useTagPeople, saveTagPerson, removeTagPerson } from './lib/tagPeopleStore.js'
import { mentionAt, matchPeople, insertMention, taggedIn, mentionParts, seriesDates, nextDay, cleanDues, tagReminderText, withoutTags, tagTasks, runOf, withFirst, hasPast, MAX_REMINDERS } from '../lib/tag-people.js'
import { followUpPresets, dueParts, dueFromNow } from '../lib/follow-up.js'
import { leadProject } from './lib/leadFields.js'

const L = (lang, he, en) => (lang === 'en' ? en : he)
const CSS = `
.tgp{position:fixed;z-index:4600;background:var(--au-pop,var(--au-s1));color:var(--au-text);border:1px solid rgba(var(--ink),.12);border-radius:12px;box-shadow:0 14px 36px rgba(0,0,0,.2);display:flex;flex-direction:column;overflow:hidden;font-size:13.5px}
.tgp-list{overflow-y:auto;overscroll-behavior:contain;padding:4px}
.tgp-row{display:flex;align-items:center;border-radius:8px}
.tgp-row[data-on="true"]{background:rgba(var(--brand-rgb),.12)}
.tgp-opt{flex:1;min-width:0;min-height:42px;display:flex;align-items:center;gap:10px;padding:5px 8px;border:none;background:none;color:inherit;font:inherit;text-align:start;cursor:pointer}
.tgp-ini{flex:none;width:28px;height:28px;border-radius:50%;background:rgba(var(--brand-rgb),.14);color:var(--au-brand-text);font-size:12.5px;font-weight:700;display:inline-flex;align-items:center;justify-content:center}
.tgp-opt b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tgp-opt small{margin-inline-start:auto;flex:none;font-size:11.5px;color:var(--au-text3);font-feature-settings:'tnum'}
.tgp-ib{flex:none;min-width:0;min-height:0;width:32px;height:36px;padding:0;border:none;border-radius:8px;background:none;color:var(--au-text3);cursor:pointer;display:inline-flex;align-items:center;justify-content:center}
.tgp-ib:hover{color:var(--au-text);background:rgba(var(--ov),.07)}
.tgp-add{display:flex;align-items:center;gap:8px;min-height:42px;padding:0 12px;border:none;border-top:1px solid rgba(var(--ink),.08);background:none;color:var(--au-brand-text);font:inherit;font-weight:600;cursor:pointer;text-align:start}
.tgp-add:hover{background:rgba(var(--brand-rgb),.06)}
.tgp-none{padding:12px;color:var(--au-text2);line-height:1.5;font-size:13px}
.tgp-form{display:flex;flex-direction:column;gap:8px;padding:12px}
.tgp-form label{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600;color:var(--au-text2)}
.tgp-form p{margin:0;font-size:12px;line-height:1.45;color:var(--au-text2)}
.tgp-form .err{color:var(--au-red-text)}
.tgp-btns{display:flex;gap:8px;align-items:center}
.tgp-in{height:40px;box-sizing:border-box;width:100%;padding:0 10px;border-radius:9px;border:1px solid var(--au-s3-line);background:var(--au-s3);color:var(--au-text);font:inherit;font-size:14px}
.tgp-in:focus{outline:2px solid var(--au-brand);outline-offset:0;border-color:transparent}
.tgp-go,.tgp-no{min-height:0;height:38px;padding:0 14px;border-radius:9px;font:inherit;font-size:13px;font-weight:600;cursor:pointer}
.tgp-go{border:none;background:var(--au-brand);color:#fff;flex:1}.tgp-go:disabled{opacity:.5;cursor:default}
.tgp-no{border:1px solid var(--au-s3-line);background:none;color:var(--au-text2)}
.tgb{min-height:0;min-width:0;height:34px;padding:0 11px;border-radius:9px;border:1px solid var(--au-s3-line);background:transparent;color:var(--au-text2);font:inherit;font-size:12.5px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
.tgb:hover{color:var(--au-text);border-color:rgba(var(--brand-rgb),.45)}
.tgb.sm{width:36px;padding:0;justify-content:center;flex:none}
.tgb i{font-style:normal;font-size:14px;color:var(--au-brand-text)}
.tgr{display:flex;flex-direction:column;gap:12px;margin-top:10px;padding:12px;border-radius:12px;background:rgba(var(--brand-rgb),.05);border:1px solid rgba(var(--brand-rgb),.2)}
.tgr-h{display:flex;align-items:flex-start;gap:9px;font-size:13.5px;line-height:1.45;color:var(--au-text)}
.tgr-h svg{flex:none;margin-top:1px;color:var(--au-brand-text)}
.tgr-h b{font-weight:600}
.tgr-h small{display:block;font-size:12px;color:var(--au-text2)}
.tgr details{font-size:12.5px;color:var(--au-text2)}
.tgr summary{cursor:pointer;font-weight:600;color:var(--au-brand-text);width:max-content;min-height:24px;display:list-item}
.tgr-msg{margin:8px 0 0;padding:9px 11px;border-radius:10px;white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;font-size:13px;line-height:1.5;color:var(--au-text);background:var(--au-card-solid,var(--au-s3));border:1px solid var(--au-s3-line)}
.tgd{display:flex;flex-direction:column;gap:10px;min-width:0}
.tgd-row{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.tgd-lbl{font-size:12px;font-weight:600;color:var(--au-text2);margin-inline-end:4px}
.tgd-c{min-height:0;min-width:0;height:32px;padding:0 11px;border-radius:999px;border:1px solid var(--au-s3-line);background:var(--au-card-solid,var(--au-s3));color:var(--au-text);font:inherit;font-size:12.5px;font-weight:500;cursor:pointer;white-space:nowrap}
.tgd-c:hover{border-color:rgba(var(--brand-rgb),.45)}
.tgd-c[aria-pressed="true"]{background:var(--au-brand);border-color:var(--au-brand);color:#fff;font-weight:600}
.tgd-c:disabled{opacity:.45;cursor:default}
.tgd-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(236px,1fr));gap:6px;margin:0;padding:0;list-style:none}
.tgd-list li{display:flex;align-items:center;gap:4px;min-width:0}
.tgd-list li>:first-child{flex:1;min-width:0}
.tgd-one{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.tgd-one>:first-child{flex:1 1 200px;min-width:0}
.tgd-rel{font-size:12px;font-weight:600;color:var(--au-brand-text);white-space:nowrap}
.tgd-past{font-size:12.5px;font-weight:600;color:var(--au-red-text)}
.tgx{color:var(--au-brand-text);font-weight:600;background:rgba(var(--brand-rgb),.1);border-radius:5px;padding:0 3px}
.tgt{display:inline-flex;align-items:center;gap:4px;padding:1px 7px;border-radius:999px;font-size:11px;font-weight:600;background:rgba(var(--brand-rgb),.1);color:var(--au-brand-text)}
.tgt.bad{background:rgba(180,69,63,.1);color:var(--au-red-text)}
@media (pointer:coarse){.tgp-in{font-size:16px}.tgd-c,.tgb{height:36px}}
`
let cssIn = false
const useCss = () => { if (!cssIn && typeof document !== 'undefined') { cssIn = true; const el = document.createElement('style'); el.id = 'tag-css'; el.textContent = CSS; document.head.appendChild(el) } }

/** Add / edit a person: name + mobile. The phone is never shown whole again (an edit keeps it unless a new one is typed) */
function PersonForm({ lang, person, name0 = '', onDone, onCancel }) {
  const [name, setName] = useState(person?.name || name0), [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), [ask, setAsk] = useState(false)
  const nameRef = useRef(null), phoneRef = useRef(null)
  useEffect(() => { (name0 && !person ? phoneRef : nameRef).current?.focus() }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  const run = async f => { if (busy) return; setBusy(true); setErr(''); try { await f() } catch (e) { setErr(e.message); setBusy(false) } }
  const save = () => run(async () => onDone(await saveTagPerson({ id: person?.id, name, phone })))
  const key = e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); save() } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onCancel() } }
  return (
    <div className="tgp-form" onKeyDown={key}>
      <label>{L(lang, 'שם לתיוג', 'Name to tag')}<input ref={nameRef} className="tgp-in" value={name} maxLength={40} autoComplete="off" onChange={e => setName(e.target.value)}/></label>
      <label>{L(lang, 'נייד עם וואטסאפ', 'Mobile with WhatsApp')}<input ref={phoneRef} className="tgp-in" dir="ltr" inputMode="tel" autoComplete="off" value={phone} placeholder={person?.phone || '050-1234567'} onChange={e => setPhone(e.target.value)}/></label>
      {err ? <p className="err" role="alert">{err}</p> : <p>{L(lang, 'לכאן יגיעו התזכורות מהקו של המשרד. המספר נשמר במערכת ולא מוצג במלואו.', 'Reminders from the office line go here. The number is stored and never shown in full.')}</p>}
      <div className="tgp-btns">
        <button type="button" className="tgp-go" disabled={busy || !name.trim() || (!person && !phone.trim())} onClick={save}>{busy ? L(lang, 'שומר…', 'Saving…') : L(lang, 'שמירה', 'Save')}</button>
        {person && <button type="button" className="tgp-no" disabled={busy} onClick={() => (ask ? run(async () => { await removeTagPerson(person.id); onCancel() }) : setAsk(true))}>{ask ? L(lang, 'למחוק?', 'Delete?') : L(lang, 'מחיקה', 'Delete')}</button>}
        <button type="button" className="tgp-no" onClick={onCancel}>{L(lang, 'ביטול', 'Cancel')}</button>
      </div>
    </div>
  )
}

/** Watches a text box (`inputRef`, controlled by value / onChange) and opens the people at "@" */
export function MentionPicker({ inputRef, value, onChange, lang = 'he' }) {
  useCss()
  const people = useTagPeople(), id = useId()
  const [at, setAt] = useState(null)               // { start, query, caret }
  const [i, setI] = useState(0), [pos, setPos] = useState(null)
  const [form, setForm] = useState(null)           // { person } | { name }
  const pop = useRef(null), want = useRef(null)
  const list = at ? matchPeople(people, at.query) : []
  const open = !!at && (form || !at.query || list.length > 0 || (at.query.length >= 2 && !at.query.includes(' ')))
  const st = useRef({}); st.current = { at, list, i, form, value, open, people }
  const dead = useRef(-1)                          // the "@" that Esc closed: it stays closed until the caret leaves it
  const close = () => { setAt(null); setForm(null); setI(0) }
  const pick = p => {
    const { at: a, value: v } = st.current
    if (!a || !p) return
    const r = insertMention(v, a, a.caret, p.name)
    want.current = r.caret; onChange(r.text); close()
  }
  const act = useRef({}); act.current = { close, pick, onChange }
  // the caret goes right after the inserted name once the box shows the new text
  useLayoutEffect(() => { const el = inputRef?.current; if (want.current != null && el) { el.focus(); el.setSelectionRange?.(want.current, want.current); want.current = null } }, [value, inputRef])
  useEffect(() => {
    const el = inputRef?.current
    if (!el) return
    const look = () => setTimeout(() => {
      if (st.current.form || document.activeElement !== el) return
      const caret = el.selectionStart, m = el.selectionEnd === caret ? mentionAt(el.value, caret) : null
      const same = st.current.at
      if (!m) dead.current = -1
      // after a whole name and a space the tag is finished
      if (!m || m.start === dead.current || st.current.people.some(p => m.query.toLowerCase().startsWith(`${p.name.toLowerCase()} `))) { if (same) act.current.close(); return }
      if (!same || same.query !== m.query || same.start !== m.start) { setAt({ ...m, caret }); setI(0) }
    }, 0)
    const key = e => {
      const s = st.current
      if (!s.open || s.form || e.isComposing) return
      const stop = () => { e.preventDefault(); e.stopImmediatePropagation() }
      if (e.key === 'ArrowDown' && s.list.length) { stop(); setI(x => (x + 1) % s.list.length) }
      else if (e.key === 'ArrowUp' && s.list.length) { stop(); setI(x => (x - 1 + s.list.length) % s.list.length) }
      else if ((e.key === 'Enter' || e.key === 'Tab') && !e.ctrlKey && !e.metaKey && s.list[s.i]) { stop(); act.current.pick(s.list[s.i]) }
      else if (e.key === 'Escape') { stop(); dead.current = s.at.start; act.current.close() }
    }
    el.addEventListener('input', look); el.addEventListener('click', look); el.addEventListener('keyup', look); el.addEventListener('keydown', key, true)
    return () => { el.removeEventListener('input', look); el.removeEventListener('click', look); el.removeEventListener('keyup', look); el.removeEventListener('keydown', key, true) }
  }, [inputRef?.current])   // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (!open) return
    const el = inputRef.current
    const place = () => {
      const r = el?.getBoundingClientRect(); if (!r) return
      const vv = window.visualViewport, top = vv?.offsetTop || 0, h = vv?.height || window.innerHeight
      const w = Math.min(300, window.innerWidth - 16), left = Math.max(8, Math.min(window.innerWidth - w - 8, lang === 'en' ? r.left : r.right - w))
      const below = top + h - r.bottom - 10, above = r.top - top - 10, up = below < 240 && above > below
      setPos({ left, width: w, ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }), maxHeight: Math.max(170, Math.min(300, up ? above : below)) })
    }
    place()
    const out = e => { if (!pop.current?.contains(e.target) && e.target !== el) act.current.close() }
    window.addEventListener('resize', place); window.addEventListener('scroll', place, true); window.visualViewport?.addEventListener('resize', place)
    document.addEventListener('pointerdown', out, true)
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); window.visualViewport?.removeEventListener('resize', place); document.removeEventListener('pointerdown', out, true) }
  }, [open, lang, inputRef])
  // the box says it has an open list (a dialog around it leaves Esc to it, a screen reader hears the choice)
  useEffect(() => {
    const el = inputRef?.current
    if (!open || !el) return
    const old = ['aria-expanded', 'aria-controls', 'aria-activedescendant'].map(k => [k, el.getAttribute(k)])
    el.setAttribute('aria-expanded', 'true'); el.setAttribute('aria-controls', `${id}l`)
    if (list[i]) el.setAttribute('aria-activedescendant', `${id}${i}`)
    return () => { for (const [k, v] of old) v == null ? el.removeAttribute(k) : el.setAttribute(k, v) }
  }, [open, i, list.length, id, inputRef])
  if (!open || !pos) return null
  return createPortal(
    <div ref={pop} className="tgp tpi-pop" dir={lang === 'en' ? 'ltr' : 'rtl'} style={pos} onClick={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()} onMouseDown={e => { if (!form) e.preventDefault() }}>
      {form
        ? <PersonForm lang={lang} person={form.person} name0={form.name} onDone={p => (p && !form.person ? pick(p) : setForm(null))} onCancel={() => { setForm(null); inputRef.current?.focus() }}/>
        : <>
          <div className="tgp-list" role="listbox" id={`${id}l`} aria-label={L(lang, 'את מי לתייג', 'Who to tag')}>
            {list.map((p, k) => (
              <div key={p.id} className="tgp-row" data-on={k === i} onMouseEnter={() => setI(k)}>
                <button type="button" role="option" id={`${id}${k}`} aria-selected={k === i} tabIndex={-1} className="tgp-opt" onClick={() => pick(p)}>
                  <span className="tgp-ini" aria-hidden="true">{p.name.charAt(0)}</span><b><bdi>{p.name}</bdi></b><small dir="ltr">{p.phone}</small>
                </button>
                {!p.fixed && <button type="button" className="tgp-ib" tabIndex={-1} aria-label={L(lang, `עריכת ${p.name}`, `Edit ${p.name}`)} title={L(lang, 'עריכה', 'Edit')} onClick={() => setForm({ person: p })}><BIcon name="pencil" size={15}/></button>}
              </div>
            ))}
            {!list.length && <div className="tgp-none">{at.query ? L(lang, `אין ברשימה מי שנקרא "${at.query}".`, `Nobody called "${at.query}" yet.`) : L(lang, 'עוד אין את מי לתייג. הוסיפו שם ונייד פעם אחת, והם יישארו ברשימה.', 'Nobody to tag yet. Add a name and a mobile once and they stay on the list.')}</div>}
          </div>
          <button type="button" className="tgp-add" tabIndex={-1} onClick={() => setForm({ name: list.length ? '' : at.query })}><BIcon name="plus" size={15}/>{!list.length && at.query ? L(lang, `הוספת ${at.query}`, `Add ${at.query}`) : L(lang, 'הוספת איש קשר', 'Add a person')}</button>
        </>}
    </div>, document.body)
}

/** "@ תיוג": puts "@" at the caret, which opens the list */
export function TagButton({ inputRef, value, onChange, lang = 'he', compact = false }) {
  useCss()
  const go = () => {
    const el = inputRef.current; if (!el) return
    const c = document.activeElement === el || el.selectionStart ? el.selectionStart ?? value.length : value.length
    const gap = c > 0 && !/\s/.test(value[c - 1]) ? ' ' : ''
    onChange(`${value.slice(0, c)}${gap}@${value.slice(c)}`)
    setTimeout(() => { el.focus(); el.setSelectionRange?.(c + gap.length + 1, c + gap.length + 1); el.dispatchEvent(new Event('keyup')) }, 0)
  }
  return <button type="button" className={`tgb${compact ? ' sm' : ''}`} onMouseDown={e => e.preventDefault()} onClick={go} aria-label={L(lang, 'תיוג', 'Tag')} title={L(lang, 'תיוג מישהו שיקבל תזכורת בוואטסאפ', 'Tag someone who gets a WhatsApp reminder')}><i aria-hidden="true">@</i>{!compact && L(lang, 'תיוג', 'Tag')}</button>
}
/** A note box with tags: who is tagged, when they are reminded, and the patch that saves both with the note (`note` = the new entry inside
 *  patch.notes) */
export function useNoteTags(text, lang = 'he') {
  const tagged = useTagged(text)
  const [dues, setDues] = useState(() => [defaultDue(lang)])
  const apply = (lead, patch, note, body = text) => {
    if (!tagged.length) return patch
    note.tags = tagged.map(p => p.name)
    const r = tagTasks(lead, { text: body, people: tagged, dues, noteId: note.id })
    return r ? { ...patch, ...r.patch } : patch
  }
  return { tagged, dues, setDues, apply, reset: () => setDues([defaultDue(lang)]), blocked: tagged.length > 0 && hasPast(dues), count: tagged.length ? dues.length : 0 }
}
/** the words added to a save button: " · 3 תזכורות" */
export const countText = (n, lang) => (n === 1 ? L(lang, ' ותזכורת', ' and remind') : n > 1 ? L(lang, ` ו-${n} תזכורות`, ` and ${n} reminders`) : '')
/** who is tagged in a text right now */
export function useTagged(text) { const people = useTagPeople(); return taggedIn(text, people) }

const CHIPS = ['1h', 'today17', 'tom9', '2d', '1w']
export const defaultDue = (lang = 'he') => followUpPresets(Date.now(), lang).find(p => p.id === 'tom9')?.at || ''
/** One or more reminder times. `first` = the first time is chosen elsewhere (the follow-up box has its own "when") */
export function RemindDates({ dues, onChange, lang = 'he', first = false, allowNone = false }) {
  useCss()
  const presets = followUpPresets(Date.now(), lang), min = new Date().toISOString().slice(0, 10)
  const run = runOf(dues), setFirst = v => { if (v) onChange(withFirst(dues, v)) }
  const label = n => (n === 1 ? L(lang, 'פעם אחת', 'Once') : n === 2 ? L(lang, 'יומיים ברצף', '2 days') : L(lang, `${n} ימים ברצף`, `${n} days`))
  const row = (d, k) => <DateTimePicker value={d} onChange={v => (k === 0 ? setFirst(v) : v && onChange(cleanDues(dues.map((x, j) => (j === k ? v : x)))))} format="iso" lang={lang} presets={presets} min={min} clearable={false} label={L(lang, `תזכורת ${k + 1}`, `Reminder ${k + 1}`)} style={{ width: '100%' }}/>
  return (
    <div className="tgd">
      {!first && <>
        <div className="tgd-row" role="group" aria-label={L(lang, 'מתי', 'When')}>
          {presets.filter(p => CHIPS.includes(p.id)).map(p => <button key={p.id} type="button" className="tgd-c" aria-pressed={!!dues[0] && Math.abs(Date.parse(dues[0]) - Date.parse(p.at)) < 60e3} onClick={() => (dues.length ? setFirst(p.at) : onChange([p.at]))}>{p.label}</button>)}
        </div>
        {dues.length === 1 && <div className="tgd-one">{row(dues[0], 0)}<span className="tgd-rel">{dueFromNow(dues[0], Date.now(), lang)}</span></div>}
      </>}
      {dues.length > 0 && <div className="tgd-row" role="group" aria-label={L(lang, 'כמה תזכורות', 'How many reminders')}>
        <span className="tgd-lbl">{L(lang, 'כמה פעמים', 'How often')}</span>
        {[1, 2, 3, 5, 7].map(n => <button key={n} type="button" className="tgd-c" aria-pressed={run === n} onClick={() => onChange(seriesDates(dues[0], n))}>{label(n)}</button>)}
        <button type="button" className="tgd-c" disabled={dues.length >= MAX_REMINDERS} onClick={() => onChange(cleanDues([...dues, nextDay(dues[dues.length - 1])]))}>{L(lang, '+ תאריך נוסף', '+ Another date')}</button>
        {allowNone && <button type="button" className="tgd-c" onClick={() => onChange([])}>{L(lang, 'בלי תזכורת', 'No reminder')}</button>}
      </div>}
      {dues.length > 1 && <ul className="tgd-list" aria-label={L(lang, 'התזכורות', 'The reminders')}>
        {dues.map((d, k) => (first && k === 0 ? null : (
          <li key={d}>{row(d, k)}<button type="button" className="tgp-ib" aria-label={L(lang, `הסרת תזכורת ${k + 1}`, `Remove reminder ${k + 1}`)} title={L(lang, 'הסרה', 'Remove')} onClick={() => onChange(dues.filter((_, j) => j !== k))}><BIcon name="x" size={14}/></button></li>
        )))}
      </ul>}
      {hasPast(dues) && <div role="alert" className="tgd-past">{L(lang, 'השעה שנבחרה כבר עברה. בחרו שעה מאוחרת יותר.', 'That time has passed. Pick a later one.')}</div>}
    </div>
  )
}
export const whoText = people => people.map(p => p.name).join(', ')
const bold = t => t.split(/\*([^*\n]+)\*/).map((x, k) => (k % 2 ? <b key={k}>{x}</b> : x))
/** The message a tagged person will get, folded */
export function TagPreview({ lead, text, people, due, of = 1, kind = 'followup', lang = 'he' }) {
  useCss()
  if (!people.length || !due) return null
  return (
    <details><summary>{L(lang, 'ההודעה שתישלח', 'The message')}</summary>
      <pre className="tgr-msg" dir="rtl">{bold(tagReminderText({ ...lead, campaign: leadProject(lead, 'he') }, { text: withoutTags(text, people), due, kind, n: 1, of }, people[0], { now: Date.parse(due) }))}</pre>
    </details>
  )
}
/** Under a note with a tag: who gets the reminder and when. `dues` empty = only the tag */
export function TagReminders({ lead, text, tagged, dues, onDues, lang = 'he' }) {
  useCss()
  if (!tagged.length) return null
  const who = whoText(tagged), p = dues[0] && dueParts(dues[0], lang), many = tagged.length > 1
  return (
    <div className="tgr" role="group" aria-label={L(lang, 'תזכורת למי שתויג', 'Reminder for the tagged person')}>
      <div className="tgr-h"><BIcon name="bell" size={17}/><span aria-live="polite">
        {dues.length ? <><b>{L(lang, many ? `${who} יקבלו תזכורת בוואטסאפ` : `תזכורת בוואטסאפ תגיע ל${who}`, `${who} will get a WhatsApp reminder`)}</b>
          <small>{dues.length > 1 ? L(lang, `${dues.length} תזכורות, הראשונה ב${p.full} בשעה ${p.time}`, `${dues.length} reminders, the first on ${p.full} at ${p.time}`) : L(lang, `ב${p.full} בשעה ${p.time}, מהקו של אפיק הנחל`, `On ${p.full} at ${p.time}, from the office line`)}</small></>
          : <><b>{L(lang, `${who}: תיוג בלבד, בלי תזכורת`, `${who}: tagged, no reminder`)}</b><small>{L(lang, 'בחרו מתי, כדי שתישלח הודעה', 'Pick a time to send a message')}</small></>}
      </span></div>
      <RemindDates dues={dues} onChange={onDues} lang={lang} allowNone/>
      <TagPreview lead={lead} text={text} people={tagged} due={dues[0]} of={dues.length} lang={lang}/>
    </div>
  )
}
/** A note's text with its tags marked */
export function MentionText({ text, names }) {
  useCss()
  return mentionParts(text, names).map((x, k) => (x.tag ? <span key={k} className="tgx">{x.t}</span> : x.t))
}
/** On a task: who was tagged, which one in the series, and whether it reached them */
export function TagChips({ task, lang = 'he' }) {
  useCss()
  const ids = Array.isArray(task?.notify) ? task.notify : [], names = task?.notifyNames || []
  if (!ids.length && !(task?.of > 1)) return null
  return <>
    {ids.map((id, k) => { const s = task.notified?.[id], bad = s === 'failed' || s === 'gone'; return (
      <span key={id} className={`tgt${bad ? ' bad' : ''}`} title={bad ? L(lang, s === 'gone' ? 'כבר לא ברשימת התיוג, ההודעה לא נשלחה' : 'וואטסאפ לא קיבל את ההודעה אחרי שלושה ניסיונות', 'The message did not go out') : s === 'sent' ? L(lang, 'התזכורת בוואטסאפ נשלחה', 'The WhatsApp reminder was sent') : L(lang, 'תישלח תזכורת בוואטסאפ', 'Will get a WhatsApp reminder')}>
        @{names[k] || ''}{s === 'sent' ? ' ✓' : bad ? L(lang, ' · לא נשלח', ' · not sent') : ''}</span>) })}
    {task.of > 1 && <span className="tgt">{L(lang, `תזכורת ${task.n} מתוך ${task.of}`, `Reminder ${task.n} of ${task.of}`)}</span>}
  </>
}
