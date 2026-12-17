import { BIcon, IconText } from './brandIcons.jsx'
import { adminToken } from './adminAuth.js'
// The chats tab's header tools for the open chat's CRM lead: the pipeline stage (the same change as dragging on the board —
// AdminPanel's updateLeadStatus: stage log, nurture follow-up, stage automations) and "סיכום AI": Claude reads the chat
// (POST /api/meta/chat-summary → lib/chat-summary.js), the summary is saved on the lead by itself as a note (crm_data.notes,
// kind 'wa') + crm_data.chatSummary, and the suggested stage / follow-up are one click away.
import { useState, useRef, useEffect, useLayoutEffect } from 'react'
import { createPortal } from 'react-dom'
import { PIPELINE, stageLabel, summaryNote } from './lib/pipelineStages.js'
import { StageList, useStageCss } from './StagePicker.jsx'
import { addNote } from './lib/leadNotes.js'
import { addFollowUp } from '../lib/follow-up.js'
import { toggleProjectInName } from './lib/leadFields.js'

const H = { 'Content-Type': 'application/json', get Authorization() { return `Bearer ${adminToken()}` } }
const TXT = {
  he: { stage: 'שלב', ai: 'סיכום AI', aiTip: 'Claude קורא את השיחה, שומר סיכום כהערה על הליד ומציע שלב ופולו אפ', busy: 'מסכם…', saved: 'הסיכום נשמר כהערה',
    move: s => `להעביר ל"${s}"`, fu: d => d === 0 ? 'פולו אפ היום' : d === 1 ? 'פולו אפ מחר' : `פולו אפ בעוד ${d} ימים`, why: 'למה', close: 'סגירה', done: 'בוצע',
    errs: { empty: 'אין עדיין שיחה לסכם.', no_key: 'לא הוגדר מפתח Claude ב-Vercel.', auth: 'מפתח Claude לא תקין, או שנגמר הקרדיט בחשבון Anthropic.', rate: 'יותר מדי בקשות כרגע, נסו שוב בעוד דקה.', other: 'הסיכום נכשל' } },
  en: { stage: 'Stage', ai: 'AI summary', aiTip: 'Claude reads the chat, saves a summary as a note on the lead and suggests a stage and a follow-up', busy: 'Summarizing…', saved: 'Saved as a note',
    move: s => `Move to "${s}"`, fu: d => d === 0 ? 'Follow up today' : d === 1 ? 'Follow up tomorrow' : `Follow up in ${d} days`, why: 'Why', close: 'Close', done: 'Done',
    errs: { empty: 'There is no conversation to summarize yet.', no_key: 'The Claude key is not set in Vercel.', auth: 'The Claude key is invalid, or the Anthropic account is out of credit.', rate: 'Too many requests right now, try again in a minute.', other: 'The summary failed' } },
}

function usePop(open, anchor, w) {
  const [pos, setPos] = useState(null)
  useLayoutEffect(() => {
    if (!open || !anchor.current) return
    const place = () => { const r = anchor.current.getBoundingClientRect(); const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.right - w)); setPos({ top: r.bottom + 6, left }) }
    place(); window.addEventListener('resize', place); window.addEventListener('scroll', place, true)
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true) }
  }, [open, anchor, w])
  return pos
}
function useOutside(open, refs, close) {
  useEffect(() => {
    if (!open) return
    const down = e => { if (!refs.some(r => r.current?.contains(e.target))) close() }
    const key = e => { if (e.key === 'Escape') { e.preventDefault(); close() } }
    document.addEventListener('pointerdown', down, true); document.addEventListener('keydown', key)
    return () => { document.removeEventListener('pointerdown', down, true); document.removeEventListener('keydown', key) }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
}

const pill = (WA, extra = {}) => ({ display: 'inline-flex', alignItems: 'center', gap: 6, height: 32, padding: '0 12px', borderRadius: 999, border: `1px solid ${WA.border}`, background: WA.inputBg, color: WA.bodyText, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0, minHeight: 0, ...extra })
const panel = WA => ({ position: 'fixed', zIndex: 3000, background: WA.modalBg || WA.panelBg || 'var(--au-pop)', color: WA.bodyText, border: `1px solid ${WA.border}`, borderRadius: 12, boxShadow: '0 16px 40px rgba(0,0,0,.25)', padding: 6 })

// The stage, from the chats: a pill in the header (or a small chip on a chat list row) that opens the same grouped list as the
// lead card (StageList: the sales process numbered, then the other statuses). A chat that isn't a lead yet shows "שלב: עוד לא
// ליד" — picking a stage saves it as a lead in that stage (onChange is the caller's). On a phone the list is a bottom sheet.
export function StageMenu({ lead, lang = 'he', stageLabels = {}, onChange, WA = {}, size = 'pill', noLead = false }) {
  const t = TXT[lang === 'en' ? 'en' : 'he']
  const en = lang === 'en'
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const btn = useRef(null), pop = useRef(null)
  const phone = typeof window !== 'undefined' && window.innerWidth <= 640
  const pos = usePop(open && !phone, btn, 260)
  useOutside(open, [btn, pop], () => setOpen(false))
  useStageCss()
  const cur = noLead ? null : (PIPELINE.find(p => p.id === (lead?.leadStatus || 'new')) || PIPELINE[0])
  const name = cur ? stageLabel(cur, lang, stageLabels) : (en ? 'Not a lead yet' : 'עוד לא ליד')
  const pick = async (id, on) => {
    setOpen(false)
    if (on) return
    try { setBusy(true); await onChange(id) } finally { setBusy(false) }
  }
  const stop = e => e.stopPropagation()
  const color = cur?.color || '#8E8A80'
  const chip = size === 'chip'
  const style = chip
    ? { display: 'inline-flex', alignItems: 'center', gap: 5, height: 22, padding: '0 8px', borderRadius: 999, border: `1px solid ${color}55`, background: `${color}14`, color: WA.bodyText || 'var(--au-text)', fontSize: 11, fontWeight: 600, fontFamily: 'inherit', cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0, minHeight: 0, minWidth: 0, maxWidth: 130 }
    : pill(WA, { borderColor: noLead ? `${WA.border}` : `${color}88`, background: noLead ? 'transparent' : `${color}14`, borderStyle: noLead ? 'dashed' : 'solid', opacity: busy ? .6 : 1 })
  const label = en ? `Stage: ${name} — change` : `שלב: ${name} — שינוי`
  return (<>
    <button ref={btn} type="button" className={chip ? 'stg-chipbtn' : undefined} aria-haspopup="listbox" aria-expanded={open} aria-label={label} title={label} disabled={busy}
      onClick={e => { stop(e); setOpen(o => !o) }} style={style}>
      <span aria-hidden="true" style={{ width: chip ? 7 : 8, height: chip ? 7 : 8, borderRadius: '50%', background: noLead ? 'transparent' : color, border: noLead ? `1.5px dashed ${WA.subText || '#8E8A80'}` : 'none', flexShrink: 0 }}/>
      {!chip && <span style={{ fontWeight: 500, opacity: .7 }}>{t.stage}:</span>}
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{busy ? '…' : name}</span>
      {!chip && <span aria-hidden="true" style={{ fontSize: 9, opacity: .6 }}>▼</span>}
    </button>
    {open && (phone || pos) && createPortal(
      phone ? (
        <div onClick={e => { stop(e); if (e.target === e.currentTarget) setOpen(false) }} style={{ position: 'fixed', inset: 0, zIndex: 3000, background: 'var(--au-overlay, rgba(0,0,0,.35))' }}>
          <div ref={pop} role="listbox" aria-label={t.stage} dir={en ? 'ltr' : 'rtl'} onClick={stop}
            style={{ position: 'absolute', insetInline: 0, bottom: 0, maxHeight: '82dvh', overflow: 'auto', background: 'var(--au-pop, #fff)', color: 'var(--au-text)', borderRadius: '18px 18px 0 0', padding: '8px 12px calc(14px + env(safe-area-inset-bottom))', fontFamily: 'Rubik, sans-serif' }}>
            <div aria-hidden="true" style={{ width: 40, height: 4, borderRadius: 2, background: 'rgba(var(--ov,0,0,0),.18)', margin: '2px auto 8px' }}/>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 4px 6px' }}>
              <b style={{ flex: 1, fontSize: 15 }}>{noLead ? (en ? 'Save as a lead in the stage' : 'שמירה כליד בשלב') : (en ? 'Pipeline stage' : 'שלב בפייפליין')}</b>
              <button type="button" aria-label={en ? 'Close' : 'סגירה'} onClick={() => setOpen(false)} style={{ width: 34, height: 34, minHeight: 0, minWidth: 0, padding: 0, borderRadius: '50%', border: 'none', background: 'rgba(var(--ov,0,0,0),.07)', color: 'inherit', cursor: 'pointer' }}>✕</button>
            </div>
            <StageList current={cur?.id || ''} lang={lang} stageLabels={stageLabels} onPick={pick}/>
          </div>
        </div>
      ) : (
        <div ref={pop} role="listbox" aria-label={t.stage} dir={en ? 'ltr' : 'rtl'} onClick={stop}
          style={{ ...panel(WA), background: 'var(--au-pop, #fff)', color: 'var(--au-text)', top: Math.max(8, Math.min(pos.top, window.innerHeight - 556)), left: pos.left, width: 260, maxHeight: 'min(calc(100vh - 16px), 548px)', overflow: 'auto', fontFamily: 'Rubik, sans-serif' }}>
          {noLead && <div style={{ fontSize: 12, color: 'var(--au-text3)', padding: '4px 10px 2px' }}>{en ? 'Picking a stage saves this chat as a lead' : 'בחירת שלב שומרת את השיחה כליד'}</div>}
          <StageList current={cur?.id || ''} lang={lang} stageLabels={stageLabels} onPick={pick}/>
        </div>
      ), document.body)}
  </>)
}

export function AiNoteButton({ lead, lang = 'he', stageLabels = {}, onUpdateLead, onStage, WA }) {
  const t = TXT[lang === 'en' ? 'en' : 'he']
  const [busy, setBusy] = useState(false)
  const [res, setRes] = useState(null)        // { sum } | { err }
  const btn = useRef(null), pop = useRef(null)
  const pos = usePop(!!res, btn, 360)
  useOutside(!!res, [btn, pop], () => setRes(null))
  useEffect(() => { setRes(null) }, [lead.id])
  const run = async () => {
    setBusy(true); setRes(null)
    try {
      const { enrichment: _e, ...clean } = lead
      const r = await fetch('/api/meta/chat-summary', { method: 'POST', headers: H, body: JSON.stringify({ lead: clean }), signal: AbortSignal.timeout(70000) })
      const d = await r.json().catch(() => ({}))
      if (!d.ok) { setRes({ err: t.errs[d.code] || `${t.errs.other}${d.error ? `: ${d.error}` : ''}` }); return }
      const n = addNote(lead, null, summaryNote(d.summary, lang), { kind: 'wa' })
      await onUpdateLead(lead.id, { ...(n?.patch || {}), chatSummary: d.summary })
      setRes({ sum: d.summary })
    } catch (e) { setRes({ err: `${t.errs.other}: ${e.name === 'TimeoutError' ? 'timeout' : e.message}` }) }
    finally { setBusy(false) }
  }
  const sum = res?.sum
  const sug = sum?.suggestedStage && sum.suggestedStage !== (lead.leadStatus || 'new') ? PIPELINE.find(p => p.id === sum.suggestedStage) : null
  const [did, setDid] = useState({})
  useEffect(() => { setDid({}) }, [res])
  return (<>
    <button ref={btn} type="button" title={t.aiTip} disabled={busy} onClick={run} style={pill(WA, { opacity: busy ? .6 : 1 })}>
      <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2l1.8 5.2L19 9l-5.2 1.8L12 16l-1.8-5.2L5 9l5.2-1.8L12 2Zm6 11l.9 2.6L21.5 16l-2.6.9L18 19.5l-.9-2.6L14.5 16l2.6-.9L18 13ZM6 14l.7 1.8L8.5 16.5l-1.8.7L6 19l-.7-1.8L3.5 16.5l1.8-.7L6 14Z"/></svg>
      {busy ? t.busy : t.ai}
    </button>
    {res && pos && createPortal(
      <div ref={pop} role="dialog" aria-label={t.ai} dir={lang === 'en' ? 'ltr' : 'rtl'} style={{ ...panel(WA), top: pos.top, left: pos.left, width: 360, padding: 14, display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13, lineHeight: 1.6 }}>
        {res.err ? <div role="alert" style={{ color: '#B4453F', fontWeight: 600 }}>{res.err}</div> : <>
          <div style={{ fontSize: 12, fontWeight: 800, color: '#128C4A' }}>✓ {t.saved}</div>
          <div>{sum.summary}</div>
          {sum.nextStep && <div style={{ fontWeight: 700 }}>→ {sum.nextStep}</div>}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {sug && <button type="button" disabled={did.stage} onClick={() => { onStage(sug.id); setDid(x => ({ ...x, stage: true })) }} title={sum.stageReason ? `${t.why}: ${sum.stageReason}` : undefined}
              style={pill(WA, { borderColor: `${sug.color}aa`, opacity: did.stage ? .55 : 1 })}><span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: sug.color }}/>{did.stage ? `${t.done} ✓` : t.move(stageLabel(sug, lang, stageLabels))}</button>}
            {sum.followUpDays >= 0 && <button type="button" disabled={did.fu} onClick={() => {
              const d = new Date(); d.setDate(d.getDate() + sum.followUpDays); d.setHours(10, 0, 0, 0)
              const p = addFollowUp(lead, { due: d.toISOString(), text: sum.nextStep || '', remind: true })
              if (p) onUpdateLead(lead.id, p.patch)
              setDid(x => ({ ...x, fu: true }))
            }} style={pill(WA, { opacity: did.fu ? .55 : 1 })}>{did.fu ? `${t.done} ✓` : t.fu(sum.followUpDays)}</button>}
          </div>
        </>}
        <button type="button" onClick={() => setRes(null)} style={{ alignSelf: 'flex-end', background: 'none', border: 'none', color: 'inherit', opacity: .7, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12, minHeight: 0 }}>{t.close}</button>
      </div>, document.body)}
  </>)
}

// The chat header's name, editable like the Lead Center's: a click opens a box with "+ הוספת הפרויקט: <project>" (or "הסרת
// שם הפרויקט"); Enter saves, Esc cancels. A lead's rename goes through the admin's updateLead (PATCH /api/contacts: the CRM,
// the Lead Center and the office phone's WhatsApp contacts — lib/wa-book.js); a chat that isn't a lead saves the name in the
// phone's contacts only (POST /api/meta/chat-contact-name). A name changed in the phone's WhatsApp comes back by itself
// (auto-tick / auto-run → syncBookNames).
const NT = {
  he: { edit: 'שינוי שם (מתעדכן גם באנשי הקשר של הוואטסאפ בטלפון)', save: 'שמירה', cancel: 'ביטול', add: p => `+ הוספת הפרויקט: ${p}`, remove: 'הסרת שם הפרויקט', saving: 'שומר…', saved: 'נשמר גם בוואטסאפ ✓', savedLead: 'נשמר ✓', err: 'השמירה נכשלה',
    onPhone: n => `בוואטסאפ של המשרד: ${n} ✓`, notOnPhone: 'נשמר במערכת, אבל וואטסאפ בטלפון עוד לא שמר את השם', checking: 'בודק מה הטלפון שמר…',
    how: 'איך מתקנים?', syncHint: 'בטלפון של המשרד: וואטסאפ → הגדרות → פרטיות → אנשי קשר → להדליק סנכרון אנשי קשר. אחרי זה כל שינוי שם מכאן יופיע גם שם.' },
  en: { edit: "Rename (the office phone's WhatsApp contacts follow)", save: 'Save', cancel: 'Cancel', add: p => `+ Add the project: ${p}`, remove: 'Remove the project', saving: 'Saving…', saved: 'Saved in WhatsApp too ✓', savedLead: 'Saved ✓', err: 'Saving failed',
    onPhone: n => `On the office WhatsApp: ${n} ✓`, notOnPhone: "Saved here, but the phone's WhatsApp hasn't taken the name yet", checking: 'Checking what the phone saved…',
    how: 'How to fix', syncHint: "On the office phone: WhatsApp → Settings → Privacy → Contacts → turn contact sync on. Every rename from here then shows there too." },
}
export function ChatNameEdit({ name = '', project = '', lead = null, phone, lang = 'he', WA, onUpdateLead, onRename, onSaved, savedText = '', children }) {
  const t = NT[lang === 'en' ? 'en' : 'he']
  const [edit, setEdit] = useState(false)
  const [val, setVal] = useState(name)
  const [st, setSt] = useState(null)          // null | 'saving' | { ok, msg }
  const inp = useRef(null), anchor = useRef(null), pop = useRef(null)
  const pos = usePop(edit, anchor, 360)
  useOutside(edit, [anchor, pop], () => setEdit(false))
  useEffect(() => { setEdit(false); setSt(null) }, [phone])
  useEffect(() => { if (edit) setTimeout(() => { inp.current?.focus(); inp.current?.select() }, 20) }, [edit])
  useEffect(() => { if (st && st !== 'saving' && st.ok && !st.warn && st.msg !== t.checking) { const x = setTimeout(() => setSt(null), 4000); return () => clearTimeout(x) } }, [st]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setHint('') }, [phone])
  const p = String(project || '').trim()
  const tg = toggleProjectInName(val, p)
  const [hint, setHint] = useState('')
  // after a save by any path, read what the office phone's WhatsApp holds now (GET chat-contact-name) and say so
  const verify = async next => {
    if (!phone) return
    setSt({ ok: true, msg: t.checking })
    try {
      const r = await fetch(`/api/meta/chat-contact-name?phone=${encodeURIComponent(phone)}`, { headers: H, signal: AbortSignal.timeout(20000) })
      const d = r.ok ? await r.json().catch(() => ({})) : {}
      if (d.saved && d.saved === next) { setSt({ ok: true, msg: t.onPhone(d.saved) }); setHint('') }
      else if (d.saved) { setSt({ ok: true, msg: t.onPhone(d.saved) }); setHint(t.syncHint) }
      else { setSt({ ok: true, warn: true, msg: t.notOnPhone }); setHint(t.syncHint) }
    } catch { setSt({ ok: true, msg: savedText || t.saved }) }
  }
  const save = async () => {
    const next = val.replace(/\s+/g, ' ').trim()
    if (!next || next === name) { setEdit(false); return }
    setSt('saving'); setHint('')
    try {
      let d = null
      if (onRename) { await onRename(next); setSt({ ok: true, msg: savedText || t.saved }) }
      else if (lead?.id && onUpdateLead) { await onUpdateLead(lead.id, { name: next }); setSt({ ok: true, msg: t.saved }) }
      else {
        const r = await fetch('/api/meta/chat-contact-name', { method: 'POST', headers: H, body: JSON.stringify({ phone, name: next }), signal: AbortSignal.timeout(20000) })
        d = await r.json().catch(() => ({}))
        if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`)
        setSt({ ok: true, msg: t.saved })
      }
      onSaved?.(next); setEdit(false)
      if (d && 'saved' in d) { if (d.saved === next || d.synced) { setSt({ ok: true, msg: t.onPhone(d.saved || next) }); setHint('') } else { setSt({ ok: true, warn: true, msg: t.notOnPhone }); setHint(t.syncHint) } }
      else verify(next)
    } catch (e) { setSt({ ok: false, msg: `${t.err}: ${e.message}` }) }
  }
  return (<>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
      <button ref={anchor} type="button" onClick={() => { setVal(name); setSt(null); setEdit(e => !e) }} title={t.edit} aria-label={t.edit} aria-expanded={edit} className="wa-name-btn"
        style={{ border: 'none', background: 'transparent', padding: 0, margin: 0, font: 'inherit', color: 'inherit', cursor: 'text', minHeight: 0, minWidth: 0, textAlign: 'start', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>
        {children || name}
      </button>
      {!edit && st && st !== 'saving' && (hint
        ? <button type="button" role="status" className="wa-name-warn" title={hint} onClick={() => { setVal(name); setEdit(true) }}
            style={{ border: 'none', background: 'transparent', padding: 0, margin: 0, font: 'inherit', fontSize: 11.5, fontWeight: 600, color: '#8A5A12', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0, minHeight: 0, cursor: 'pointer', textDecoration: 'underline dotted' }}><BIcon name="alert" size={12} style={{ display:'inline-block', verticalAlign:'-2px', marginInlineEnd:4 }}/>{st.msg} · {t.how}</button>
        : <span role="status" style={{ fontSize: 11.5, fontWeight: 600, color: st.ok ? '#128C4A' : '#B04A45', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>{st.msg}</span>)}
    </div>
    {edit && pos && createPortal(
      <div ref={pop} role="dialog" aria-label={t.edit} dir={lang === 'en' ? 'ltr' : 'rtl'} style={{ ...panel(WA), top: pos.top, left: pos.left, width: 360, padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: WA.subText }}>{t.edit}</div>
        <input ref={inp} value={val} onChange={e => setVal(e.target.value)} maxLength={80} aria-label={t.edit} dir="auto"
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); save() } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setEdit(false) } }}
          style={{ width: '100%', boxSizing: 'border-box', height: 38, borderRadius: 9, border: `1px solid ${WA.green}`, background: WA.inputFieldBg || WA.panelBg, color: WA.bodyText, padding: '0 11px', font: 'inherit', fontSize: 15, fontWeight: 600, outline: 'none' }}/>
        {p && <button type="button" onClick={() => setVal(tg.next)} style={{ alignSelf: 'flex-start', border: 'none', background: 'transparent', color: WA.green, font: 'inherit', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', padding: 0, minHeight: 0 }}>{tg.has ? t.remove : t.add(p)}</button>}
        {st && st !== 'saving' && !st.ok && <span role="alert" style={{ fontSize: 12, color: '#B04A45' }}>{st.msg}</span>}
        {hint && <div role="note" className="wa-name-hint" style={{ fontSize: 12, color: '#8A5A12', lineHeight: 1.45, background: 'rgba(138,90,18,.08)', borderRadius: 8, padding: '7px 9px' }}><BIcon name="alert" size={13} style={{ display:'inline-block', verticalAlign:'-2px', marginInlineEnd:4 }}/>{t.notOnPhone}. {hint}</div>}
        <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
          <button type="button" onClick={() => setEdit(false)} style={pill(WA)}>{t.cancel}</button>
          <button type="button" onClick={save} disabled={st === 'saving'} style={pill(WA, { background: WA.green, color: '#fff', borderColor: WA.green })}>{st === 'saving' ? t.saving : t.save}</button>
        </div>
      </div>, document.body)}
  </>)
}
