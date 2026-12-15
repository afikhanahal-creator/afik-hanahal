// The chats tab, for a chat whose number isn't a CRM lead: a slim bar under the header — "<name> עוד לא ליד במערכת" with
// "הוספה כליד" (a short form: name, project, stage, "לחזור אליהם?" with one-click times, a note) and, when the conversation
// names one project clearly, "לשייך ל<project>?" in one click. Everything goes through POST /api/meta/social-wa-lead
// (manualLeadRow: source whatsapp, the chat's last messages as the first note, an optional follow-up task with a WhatsApp
// reminder — cleanTask / withTask in lib/manual-lead.js). The new lead is handed up at once (onCreated), so the header turns
// into the lead's tools without waiting for the change bus.
import { useState } from 'react'
import { adminToken } from './adminAuth.js'
import { ProjectSelect } from './LeadProjects.jsx'
import { PIPELINE, stageLabel } from './lib/pipelineStages.js'
import { followUpPresets, defaultFollowUpText, describeDue } from '../lib/follow-up.js'

const L = (lang, he, en) => (lang === 'en' ? en : he)
const STAGE_IDS = ['new', 'contacted', 'discovery', 'meeting', 'nurture', 'partner']
const WHEN_IDS = ['1h', 'today17', 'tom9', 'tom14', '2d']

/** POST social-wa-lead → { lead, existing, task } (throws with the server's words) */
export async function createChatLead(body) {
  const r = await fetch('/api/meta/social-wa-lead', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` },
    body: JSON.stringify(body), signal: AbortSignal.timeout(25000),
  })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`)
  return d
}

const CSS = `
.wnl{flex-shrink:0;border-bottom:1px solid var(--wnl-line);background:var(--wnl-bg);direction:inherit;font-size:13px;color:var(--wnl-text)}
.wnl-row{display:flex;align-items:center;gap:10px;padding:8px 16px;min-height:50px;flex-wrap:wrap}
.wnl-ico{width:32px;height:32px;border-radius:10px;flex:none;display:inline-flex;align-items:center;justify-content:center;background:rgba(37,211,102,.14);color:#128C4A}
.wnl-t{flex:1 1 200px;min-width:0;display:flex;flex-direction:column;gap:1px;line-height:1.35}
.wnl-t b{font-weight:700;font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wnl-t small{font-size:11.5px;color:var(--wnl-sub)}
.wnl-acts{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.wnl-btn{min-height:0;height:34px;padding:0 14px;border-radius:999px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:6px;white-space:nowrap;border:1px solid transparent;transition:filter .12s,background .12s,border-color .12s}
.wnl-btn.pri{background:#25D366;color:#063B1E}
.wnl-btn.pri:hover:not(:disabled){filter:brightness(1.06)}
.wnl-btn.sec{background:transparent;border-color:var(--wnl-line);color:var(--wnl-text)}
.wnl-btn.sec:hover:not(:disabled){border-color:#25D366}
.wnl-btn:disabled{opacity:.55;cursor:default}
.wnl-btn:focus-visible,.wnl-chip:focus-visible{outline:2px solid #25D366;outline-offset:2px}
.wnl-dot{width:9px;height:9px;border-radius:50%;flex:none}
.wnl-form{padding:2px 16px 14px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px 14px;max-height:min(62vh,520px);overflow-y:auto}
.wnl-f{display:flex;flex-direction:column;gap:6px;min-width:0}
.wnl-f.wide{grid-column:1/-1}
.wnl-f>span{font-size:12px;font-weight:600;color:var(--wnl-sub)}
.wnl-in{width:100%;box-sizing:border-box;min-width:0;height:40px;padding:0 12px;border-radius:10px;border:1px solid var(--wnl-line);background:var(--wnl-field);color:var(--wnl-text);font:inherit;font-size:14px;outline:none}
textarea.wnl-in{height:auto;min-height:60px;padding:8px 12px;resize:vertical;line-height:1.5}
.wnl-in:focus{border-color:#25D366;box-shadow:0 0 0 3px rgba(37,211,102,.18)}
.wnl-chips{display:flex;flex-wrap:wrap;gap:6px}
.wnl-chip{min-height:0;height:32px;padding:0 12px;border-radius:999px;border:1px solid var(--wnl-line);background:var(--wnl-field);color:var(--wnl-text);font:inherit;font-size:12.5px;font-weight:500;cursor:pointer;display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
.wnl-chip[aria-pressed="true"]{border-color:#25D366;background:rgba(37,211,102,.14);font-weight:700}
.wnl-foot{grid-column:1/-1;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.wnl-foot .wnl-btn.pri{height:42px;padding:0 20px;font-size:14px}
.wnl-err{grid-column:1/-1;font-size:12.5px;color:#B04A45;font-weight:600}
.wnl-ok{display:flex;align-items:center;gap:8px;padding:10px 16px;font-weight:600;color:#128C4A}
@media (max-width:640px){
  .wnl-row{padding:8px 12px;gap:8px;min-height:0}
  .wnl-t small{display:none}
  .wnl-ico{width:28px;height:28px}
  .wnl-form{grid-template-columns:minmax(0,1fr);padding:2px 12px 12px;max-height:56vh}
  .wnl-in{font-size:16px}
  .wnl-foot .wnl-btn.pri{flex:1;justify-content:center}
}
`

const UserPlus = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/></svg>
const Check = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>

/** The bar for a chat that isn't a lead. `suggest` = { project, quote } from the conversation (lib/project-chat.js) */
export default function ChatNoLeadBar({ phone, name = '', projects = [], suggest = null, lang = 'he', stageLabels = {}, WA = {}, isDark = false, onCreated }) {
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ name, projectId: suggest?.project?.id || '', leadStatus: 'new', note: '' })
  const [picked, setPicked] = useState(null)
  const [due, setDue] = useState('')
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [done, setDone] = useState('')
  const presets = followUpPresets(Date.now(), lang).filter(p => WHEN_IDS.includes(p.id))
  const vars = {
    '--wnl-bg': isDark ? 'rgba(37,211,102,.06)' : '#F1FBF5', '--wnl-line': WA.border || 'rgba(0,0,0,.12)', '--wnl-text': WA.bodyText || 'inherit',
    '--wnl-sub': WA.subText || 'rgba(0,0,0,.55)', '--wnl-field': WA.inputBg || '#fff',
  }
  const shown = name || L(lang, 'המספר הזה', 'This number')

  const save = async (over = {}) => {
    const project = over.project || projects.find(x => x.id === f.projectId) || (picked?.id === f.projectId ? picked : null)
    const nm = String(over.name ?? f.name).trim()
    const body = { phone, name: nm, leadStatus: over.leadStatus || f.leadStatus, note: over.note ?? f.note, projectId: project?.id || '', projectName: project?.name || '' }
    if (!over.quick && due) body.task = { text: defaultFollowUpText({ name: nm }, lang), due, remind: true, kind: 'followup' }
    setBusy(over.quick ? 'suggest' : 'form'); setErr('')
    try {
      const d = await createChatLead(body)
      setDone(d.existing ? L(lang, 'המספר כבר ליד במערכת', 'This number is already a lead')
        : [L(lang, 'נשמר כליד', 'Saved as a lead'), project && L(lang, `בפרויקט ${project.name}`, `in ${project.name}`), body.task && L(lang, `· תזכורת ${describeDue(due, { lang })}`, `· reminder ${describeDue(due, { lang })}`)].filter(Boolean).join(' '))
      if (d.lead) onCreated?.(d.lead)
    } catch (e) { setErr(L(lang, 'לא נשמר: ', 'Not saved: ') + e.message) }
    setBusy('')
  }

  if (done) return (
    <div className="wnl" style={vars} dir={lang === 'en' ? 'ltr' : 'rtl'}>
      <style>{CSS}</style>
      <div className="wnl-ok" role="status"><Check/>{done} ✓</div>
    </div>
  )
  return (
    <div className="wnl" style={vars} dir={lang === 'en' ? 'ltr' : 'rtl'} data-testid="wa-nolead">
      <style>{CSS}</style>
      <div className="wnl-row">
        <span className="wnl-ico"><UserPlus/></span>
        <span className="wnl-t">
          <b><bdi>{shown}</bdi> {L(lang, 'עוד לא ליד במערכת', 'is not a lead yet')}</b>
          <small>{L(lang, 'שמירה כליד מכניסה אותו ללידים, לפייפליין ולתזכורות', 'Saving adds them to the leads, the pipeline and the reminders')}</small>
        </span>
        <span className="wnl-acts">
          {suggest && !open && (
            <button type="button" className="wnl-btn sec" disabled={!!busy} onClick={() => save({ project: suggest.project, quick: true })}
              title={(L(lang, 'לפי השיחה: ', 'From the conversation: ')) + (suggest.quote || '')}>
              <span className="wnl-dot" style={{ background: suggest.project.color }}/>
              {busy === 'suggest' ? L(lang, 'שומר…', 'Saving…') : L(lang, `ליד ב${suggest.project.name}`, `Lead in ${suggest.project.name}`)}
            </button>
          )}
          <button type="button" className={`wnl-btn ${open ? 'sec' : 'pri'}`} aria-expanded={open} onClick={() => { setOpen(o => !o); setErr('') }}>
            {open ? L(lang, 'סגירה', 'Close') : <><UserPlus/>{L(lang, 'הוספה כליד', 'Add as a lead')}</>}
          </button>
        </span>
      </div>
      {err && !open && <div className="wnl-err" role="alert" style={{ padding: '0 16px 8px' }}>{err}</div>}
      {open && (
        <div className="wnl-form" role="form" aria-label={L(lang, 'ליד חדש מהשיחה', 'A new lead from this chat')}>
          <label className="wnl-f"><span>{L(lang, 'שם', 'Name')}</span>
            <input className="wnl-in" value={f.name} autoFocus onChange={e => setF(x => ({ ...x, name: e.target.value }))} placeholder={L(lang, 'שם הליד', "The lead's name")}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); save() } }}/>
          </label>
          <div className="wnl-f"><span>{L(lang, 'פרויקט / נכס', 'Project / property')}</span>
            <ProjectSelect projects={projects} value={f.projectId} lang={lang} onChange={(id, x) => { setF(v => ({ ...v, projectId: id })); setPicked(x) }}/>
          </div>
          <div className="wnl-f wide"><span>{L(lang, 'שלב בפייפליין', 'Pipeline stage')}</span>
            <div className="wnl-chips" role="group">
              {PIPELINE.filter(s => STAGE_IDS.includes(s.id)).map(s => (
                <button key={s.id} type="button" className="wnl-chip" aria-pressed={f.leadStatus === s.id} onClick={() => setF(x => ({ ...x, leadStatus: s.id }))}>
                  <span className="wnl-dot" style={{ background: s.color }}/>{stageLabel(s, lang, stageLabels)}
                </button>
              ))}
            </div>
          </div>
          <div className="wnl-f wide"><span>{L(lang, 'לחזור אליהם? (משימה + תזכורת בוואטסאפ)', 'Get back to them? (a task + a WhatsApp reminder)')}</span>
            <div className="wnl-chips" role="group">
              <button type="button" className="wnl-chip" aria-pressed={!due} onClick={() => setDue('')}>{L(lang, 'בלי', 'No')}</button>
              {presets.map(p => <button key={p.id} type="button" className="wnl-chip" aria-pressed={due === p.at} onClick={() => setDue(p.at)}>{p.label}</button>)}
            </div>
          </div>
          <label className="wnl-f wide"><span>{L(lang, 'הערה (לא חובה)', 'Note (optional)')}</span>
            <textarea className="wnl-in" rows={2} value={f.note} onChange={e => setF(x => ({ ...x, note: e.target.value }))}
              placeholder={L(lang, 'מה מחפשים, תקציב, מאיפה הגיעו… ההודעות האחרונות נשמרות בכל מקרה', 'What they look for, budget, where they came from… the last messages are saved anyway')}/>
          </label>
          {err && <div className="wnl-err" role="alert">{err}</div>}
          <div className="wnl-foot">
            <button type="button" className="wnl-btn pri" disabled={!!busy} onClick={() => save()}>
              {busy === 'form' ? L(lang, 'שומר…', 'Saving…') : <><Check/>{L(lang, 'שמירה כליד', 'Save as a lead')}{due && <span style={{ fontWeight: 500, opacity: .8 }}>· {L(lang, 'תזכורת', 'reminder')} {describeDue(due, { lang })}</span>}</>}
            </button>
            <button type="button" className="wnl-btn sec" onClick={() => setOpen(false)}>{L(lang, 'ביטול', 'Cancel')}</button>
          </div>
        </div>
      )}
    </div>
  )
}
