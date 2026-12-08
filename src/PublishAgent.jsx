// Afik AI Publishing Agent — the screen (2026-12-06). Inside the Marketing Center: pick the platforms, see what each one will get
// and how (direct API / guided manual), approve, and watch the agent work — every line of the log is something the server really
// did (lib/publish-agent-server.js); a platform is "published" only after the agent read the post back.
import { useCallback, useEffect, useRef, useState } from 'react'
import { BIcon } from './brandIcons.jsx'
import { AGENT_PLATFORMS, STEP_STATUS, JOB_STATUS_HE, METHOD_HE, stepActions } from '../lib/publish-agent.js'

// "עם מחיר / בלי מחיר" — chosen before anything is published (the Marketing Center's bar, its publish window, the agent's setup)
export function PriceChoice({ info, value, onChange, busy = false, compact = false }) {
  const real = info?.real ? `₪${Number(info.real).toLocaleString('he-IL')}` : ''
  return (
    <div className={`pa-price${compact ? ' compact' : ''}${value ? '' : ' unset'}`} role="radiogroup" aria-label="פרסום המחיר">
      <div className="pa-price-h"><b>פרסום המחיר</b><span>{value ? (value === 'hide' ? 'המודעות יתפרסמו בלי מחיר ("מחיר בפנייה")' : 'המודעות יתפרסמו עם המחיר') : 'בחרו לפני הפרסום: עם מחיר או בלי מחיר'}</span></div>
      <div className="pa-price-opts">
        <button type="button" role="radio" aria-checked={value === 'show'} className={value === 'show' ? 'on show' : ''} disabled={busy || !info?.canShow} onClick={() => onChange('show')} title={info?.canShow ? '' : 'אין מחיר בפרטי הנכס — אפשר להוסיף באשף'}>
          <span className="pa-dot"/><span><b>עם מחיר</b><small>{info?.canShow ? real : 'אין מחיר בנכס'}</small></span>
        </button>
        <button type="button" role="radio" aria-checked={value === 'hide'} className={value === 'hide' ? 'on hide' : ''} disabled={busy} onClick={() => onChange('hide')}>
          <span className="pa-dot"/><span><b>בלי מחיר</b><small>יופיע "מחיר בפנייה"</small></span>
        </button>
      </div>
    </div>
  )
}

const ACT_HE = { approve: 'אישור ופרסום', 'approve-warnings': 'המספרים נכונים, להמשיך', 'approve-deal': 'הטקסט נכון, להמשיך', retry: 'ניסיון חוזר', skip: 'דילוג', 'manual-done': 'סימון שפורסם' }
const LIVE = new Set(['running'])

export default function PublishAgent({ propertyId, preselect, kit, say, onChanged, onOpenTab }) {
  const { api, PIcon, when, copyText, Seg } = kit
  const [pv, setPv] = useState(null)
  const [err, setErr] = useState('')
  const [sel, setSel] = useState(null)
  const [mode, setMode] = useState('assisted')
  const [test, setTest] = useState(false)
  const [siteText, setSiteText] = useState(false)
  const [price, setPrice] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [job, setJob] = useState(null)
  const [busy, setBusy] = useState('')
  const [showSettings, setShowSettings] = useState(false)

  const load = useCallback(async () => {
    try {
      const r = await api(`agent-preview?id=${encodeURIComponent(propertyId)}`)
      if (!Array.isArray(r?.rows)) throw new Error(r?.error || 'השרת לא החזיר את הסיכום')
      setPv(r); setErr('')
      setMode(m => (pv ? m : r.settings?.mode || 'assisted'))
      setPrice(v => v || r.price?.chosen || '')
      setSel(s => s || new Set((preselect?.length ? preselect : r.settings?.active || []).filter(p => r.rows.some(x => x.platform === p))))
    } catch (e) { setErr(e.message) }
  }, [propertyId]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [load])

  // ── the run: while the job is working, the screen drives it (agent-run) and re-reads it; auto-tick carries it when closed ──
  const running = useRef(false)
  const drive = useCallback(async id => {
    if (running.current) return
    running.current = true
    try {
      for (let i = 0; i < 30; i++) {
        const r = await api('agent-run', { method: 'POST', body: JSON.stringify({ job: id }) })
        if (r?.job) setJob(r.job)
        if (!r?.job || !LIVE.has(r.job.status)) break
      }
    } catch (e) { say(`הסוכן: ${e.message}`) }
    finally { running.current = false; onChanged?.() }
  }, [api, say, onChanged])

  const startJob = async (again = false, platforms = null) => {
    const list = platforms || [...(sel || [])]
    if (!list.length) return
    const showPrice = again ? (job?.showPrice || price) : price
    if (!showPrice) { say('בחרו קודם: עם מחיר או בלי מחיר'); return }
    if (!test && !again && !confirm) { setConfirm(true); return }
    setBusy('start'); setConfirm(false)
    try {
      const r = await api('agent-start', { method: 'POST', body: JSON.stringify({ id: propertyId, platforms: list, mode, test, siteApplyText: siteText, again, showPrice }) })
      setJob(r.job); drive(r.job.id)
    } catch (e) { say(e.message) }
    finally { setBusy('') }
  }
  const openJob = async id => {
    try { const r = await api(`agent-job?job=${encodeURIComponent(id)}`); setJob(r.job); if (LIVE.has(r.job.status)) drive(id) } catch (e) { say(e.message) }
  }
  const act = async (platform, op, extra = {}) => {
    setBusy(`${platform}:${op}`)
    try {
      const r = await api('agent-action', { method: 'POST', body: JSON.stringify({ job: job.id, platform, op, ...extra }) })
      setJob(r.job)
      if (['approve', 'approve-warnings', 'approve-deal', 'retry', 'resume'].includes(op)) drive(job.id)
    } catch (e) { say(e.message) }
    finally { setBusy('') }
  }

  if (job) return <Run job={job} kit={kit} busy={busy} act={act} say={say} onBack={() => { setJob(null); load() }} onOpenTab={onOpenTab} onAgain={() => startJob(true, job.platforms)}/>
  if (err && !pv) return <div className="mc-pad"><div className="mc-note bad">לא הצלחנו לטעון את הסיכום: {err} <button className="mc-btn sm" onClick={load}>ניסיון חוזר</button></div></div>
  if (!pv) return <div className="mc-empty" role="status">הסוכן בודק את הנכס, את החשבונות ואת המוכנות של כל פלטפורמה…</div>

  const rows = pv.rows
  const picked = rows.filter(r => sel?.has(r.platform))
  const blocked = picked.filter(r => r.stop.length)
  const toggle = p => setSel(s => { const n = new Set(s); n.has(p) ? n.delete(p) : n.add(p); return n })
  const direct = picked.filter(r => r.method === 'direct').length
  return (
    <div className="mc-pad pa">
      <div className="pa-hero">
        <span className="pa-badge"><BIcon name="robot" size={20}/></span>
        <div>
          <h3 className="mc-h" style={{ margin: 0 }}>סוכן הפרסום של אפיק הנחל</h3>
          <div className="mc-sub">בוחרים פלטפורמות, מאשרים — והסוכן כותב מה שחסר, בודק שהתמונות נטענות, מפרסם דרך החיבורים הרשמיים, מאמת שהפוסט באמת עלה ומדווח. איפה שאין חיבור רשמי הוא מכין הכל להשלמה ידנית. שום דבר לא מתפרסם לפני האישור שלכם.</div>
        </div>
      </div>

      <div className="pa-sum">
        <div><span>הנכס</span><b>{pv.property.title || 'נכס'}</b></div>
        <div><span>באתר</span><b>{pv.property.published ? 'באוויר' : 'מוסתר'}</b></div>
        <div><span>תמונות</span><b>{pv.property.images}</b></div>
        <div><span>סרטונים</span><b>{pv.property.videos}</b></div>
      </div>

      <div style={{ marginTop: 14 }}><PriceChoice info={pv.price} value={price} onChange={v => { setPrice(v); setConfirm(false) }}/></div>

      <div className="mc-row" style={{ justifyContent: 'space-between', marginTop: 14 }}>
        <h3 className="mc-h" style={{ margin: 0 }}>איפה לפרסם</h3>
        <div className="mc-row">
          <button className="mc-link" onClick={() => setSel(new Set(rows.map(r => r.platform)))}>הכל</button>
          <button className="mc-link" onClick={() => setSel(new Set(rows.filter(r => r.method === 'direct').map(r => r.platform)))}>רק פרסום ישיר</button>
          <button className="mc-link" onClick={() => setSel(new Set())}>ניקוי</button>
        </div>
      </div>
      <div className="pa-list">
        {rows.map(r => {
          const on = sel?.has(r.platform)
          return (
            <label key={r.platform} className={`pa-pl${on ? ' on' : ''}${r.stop.length ? ' bad' : ''}`}>
              <input type="checkbox" checked={!!on} onChange={() => toggle(r.platform)}/>
              <span className="pa-pl-ic"><PIcon id={r.platform} size={20}/></span>
              <span className="pa-pl-b">
                <span className="pa-pl-t">{r.he} <span className={`mc-pill ${r.method === 'direct' ? 'brand' : ''}`}>{METHOD_HE[r.method]}</span></span>
                <span className="mc-sub">{r.method === 'direct' ? (r.platform === 'site' ? 'עמוד הנכס באתר' : r.account?.ok === false ? `החשבון: ${r.account.reason || 'לא מחובר'}` : r.account?.name ? `לחשבון: ${r.account.name}` : 'בודק חשבון…') : r.how}</span>
                <span className="mc-sub">{r.hasContent ? 'התוכן מוכן' : 'הסוכן יכתוב את התוכן'}{r.media ? ` · ${r.media} תמונות` : ''}</span>
                {r.stop.map((s, i) => <span key={i} className="pa-x red"><BIcon name="alert" size={13}/>{s}</span>)}
                {r.warn.map((s, i) => <span key={i} className="pa-x amber"><BIcon name="info" size={13}/>{s}</span>)}
                {r.stop.length > 0 && r.fix && <span className="mc-sub">{r.fix}{/חיבורים/.test(r.fix) && <> · <a className="mc-link" href="/admin-panel/connections" target="_blank" rel="noopener noreferrer">למסך החיבורים</a></>}</span>}
              </span>
              {r.text && <button type="button" className="mc-mini" onClick={e => { e.preventDefault(); onOpenTab?.(r.platform) }}>הטקסט</button>}
            </label>
          )
        })}
      </div>

      <h3 className="mc-h" style={{ marginTop: 16 }}>איך הסוכן עובד</h3>
      <Seg value={mode} onChange={setMode} options={[['assisted', 'אישור לכל פלטפורמה'], ['batch', 'אישור אחד לכולן']]}/>
      <div className="mc-sub" style={{ marginTop: 6 }}>{mode === 'batch' ? 'הסוכן מפרסם בכל הפלטפורמות שנבחרו ברצף, ועוצר רק כשמשהו לא צפוי קורה.' : 'הסוכן מכין כל פלטפורמה ועוצר לאישור שלכם לפני שהיא עולה.'}</div>
      <label className="pa-check"><input type="checkbox" checked={test} onChange={e => setTest(e.target.checked)}/> <span><b>מצב בדיקה</b> — הסוכן עובר את כל השלבים בחשבונות האמיתיים, אבל שום דבר לא מתפרסם לציבור: בפייסבוק נוצר פוסט לא מפורסם ונמחק מיד, באינסטגרם נוצר פריט שלא מפורסם, ובוואטסאפ נשלחת הודעה רק לקו של המשרד.</span></label>
      {sel?.has('site') && <label className="pa-check"><input type="checkbox" checked={siteText} onChange={e => setSiteText(e.target.checked)}/> <span>להחליף את התיאור באתר בתיאור שנכתב בטאב "האתר"</span></label>}

      {blocked.length > 0 && <div className="mc-note">ב-{blocked.length} מהפלטפורמות שנבחרו יש משהו שעוצר: הסוכן יעצור בהן ויראה מה לתקן, ושאר הפלטפורמות ימשיכו.</div>}
      {confirm && (
        <div className="mc-note pa-confirm">
          <b>אישור סופי:</b> הסוכן יפרסם לציבור ב-{direct} פלטפורמות עם חיבור ישיר{picked.length - direct ? ` ויכין ${picked.length - direct} להשלמה ידנית` : ''}{mode === 'assisted' ? ', ויעצור לאישור לפני כל אחת' : ''}, <b>{price === 'hide' ? 'בלי מחיר ("מחיר בפנייה")' : `עם המחיר (₪${Number(pv.price?.real || 0).toLocaleString('he-IL')})`}</b>.{sel?.has('site') && price === 'hide' && pv.price?.real ? ' באתר המחיר יוסתר ויופיע "מחיר בפנייה" (המחיר נשמר במערכת).' : ''}
          <div className="mc-row" style={{ marginTop: 8 }}>
            <button className="mc-btn go" onClick={() => startJob()} disabled={!!busy}><BIcon name="check" size={15}/>כן, להתחיל</button>
            <button className="mc-btn" onClick={() => setConfirm(false)}>ביטול</button>
          </div>
        </div>
      )}
      {!confirm && (
        <div className="pa-go">
          <button className="mc-btn pri pa-start" disabled={!picked.length || !price || !!busy} onClick={() => startJob()}>
            <BIcon name="robot" size={17}/>{busy === 'start' ? 'מתחיל…' : test ? `התחל בדיקה (${picked.length} פלטפורמות)` : 'התחל פרסום באמצעות AI Agent'}
          </button>
          <span className="mc-sub">{!price ? 'בחרו קודם: עם מחיר או בלי מחיר' : picked.length ? `${picked.length} פלטפורמות · ${direct} ישיר · ${picked.length - direct} ידני · ${price === 'hide' ? 'בלי מחיר' : 'עם מחיר'}` : 'בחרו לפחות פלטפורמה אחת'}</span>
        </div>
      )}

      <Jobs jobs={pv.jobs || []} when={when} onOpen={openJob}/>

      <button className="mc-link" style={{ marginTop: 16 }} onClick={() => setShowSettings(v => !v)}>{showSettings ? 'סגירת הגדרות הסוכן' : 'הגדרות הסוכן'}</button>
      {showSettings && <AgentSettings settings={pv.settings} api={api} say={say} onSaved={s => setPv(x => ({ ...x, settings: s }))}/>}
      <div className="mc-note" style={{ marginTop: 16 }}>
        <b>למה Marketplace, יד2 ו-Google Business ידניים?</b> ל-Marketplace וליד2 אין ממשק פרסום רשמי לנכסים, והתנאים שלהם אוסרים כניסה אוטומטית לחשבון — אז הסוכן מכין כל שדה, טקסט ותמונה, ואתם מדביקים ומפרסמים. ל-Google Business Profile צריך אישור גישה מ-Google שעוד אין. לא מסמנים "פורסם" בלי שזה באמת קרה.
      </div>
    </div>
  )
}

function Jobs({ jobs, when, onOpen }) {
  if (!jobs.length) return null
  return (
    <>
      <h3 className="mc-h" style={{ marginTop: 20 }}>משימות קודמות</h3>
      <div className="pa-jobs">
        {jobs.map(j => (
          <button key={j.id} className="pa-job" onClick={() => onOpen(j.id)}>
            <span>{when(j.createdAt)}</span>
            <span className={`mc-pill ${j.status === 'done' ? 'green' : j.status === 'waiting-you' || j.status === 'manual-left' ? 'amber' : ''}`}>{JOB_STATUS_HE[j.status] || j.status}</span>
            {j.test && <span className="mc-pill brand">בדיקה</span>}
            <span className="mc-sub">{j.platforms.length} פלטפורמות · {j.report.published} פורסמו{j.report.tested ? ` · ${j.report.tested} נבדקו` : ''}{j.report.manual ? ` · ${j.report.manual} ידני` : ''}{j.report.failed ? ` · ${j.report.failed} בטיפול` : ''}</span>
            <BIcon name="chevronLeft" size={15}/>
          </button>
        ))}
      </div>
    </>
  )
}

function Run({ job, kit, busy, act, say, onBack, onOpenTab, onAgain }) {
  const { PIcon, when } = kit
  const st = job.status
  const logRef = useRef(null)
  useEffect(() => { const el = logRef.current; if (el) el.scrollTop = el.scrollHeight }, [job.log?.length])
  return (
    <div className="mc-pad pa">
      <div className="mc-row" style={{ justifyContent: 'space-between' }}>
        <button className="mc-btn sm ghost" onClick={onBack}><BIcon name="chevronRight" size={15}/>חזרה</button>
        <div className="mc-row">
          {st === 'running' && <button className="mc-btn sm" onClick={() => act('', 'pause')}><BIcon name="pause" size={14}/>עצירה</button>}
          {st === 'paused' && <button className="mc-btn sm" onClick={() => act('', 'resume')}><BIcon name="play" size={14}/>המשך</button>}
          {!['cancelled', 'done'].includes(st) && <button className="mc-btn sm" onClick={() => { if (window.confirm('לבטל את המשימה? מה שכבר פורסם נשאר.')) act('', 'cancel') }}>ביטול המשימה</button>}
          {['done', 'manual-left', 'cancelled'].includes(st) && !job.test && <button className="mc-btn sm" onClick={() => { if (window.confirm('לפרסם שוב בכל הפלטפורמות של המשימה, כגרסה חדשה?')) onAgain() }}><BIcon name="refresh" size={14}/>פרסום מחדש כגרסה חדשה</button>}
        </div>
      </div>
      <div className="pa-runhd">
        <span className="pa-badge"><BIcon name="robot" size={20}/></span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="pa-runt">Afik AI Publishing Agent {job.test && <span className="mc-pill brand">מצב בדיקה</span>}{job.showPrice && <span className={`mc-pill ${job.showPrice === 'hide' ? 'red' : 'green'}`}>{job.showPrice === 'hide' ? 'בלי מחיר' : 'עם מחיר'}</span>}</div>
          <div className="mc-sub">{JOB_STATUS_HE[st] || st} · {job.mode === 'batch' ? 'אישור אחד לכולן' : 'אישור לכל פלטפורמה'} · התחיל {when(job.createdAt)}</div>
        </div>
        <b className="pa-pct">{job.progress ?? 0}%</b>
      </div>
      <div className="pa-bar" role="progressbar" aria-valuenow={job.progress ?? 0} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${job.progress ?? 0}%` }}/></div>
      {st === 'running' && <div className="mc-sub" style={{ marginTop: 6 }}>הסוכן עובד. אפשר לסגור את החלון — המשימה ממשיכה בשרת.</div>}

      <div className="pa-steps">
        {job.platforms.map(p => <Step key={p} p={p} step={job.steps[p]} job={job} kit={kit} busy={busy} act={act} say={say} onOpenTab={onOpenTab} PIcon={PIcon} when={when}/>)}
      </div>

      <h3 className="mc-h" style={{ marginTop: 18 }}>יומן פעולות</h3>
      <div className="pa-log" ref={logRef} aria-live="polite">
        {(job.log || []).map((l, i) => (
          <div key={i} className={`pa-ll ${l.kind}`}>
            <span className="pa-lt">{new Date(l.at).toLocaleTimeString('he-IL', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
            {l.platform && <span className="pa-lp">{AGENT_PLATFORMS[l.platform]?.he}</span>}
            <span>{l.text}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function Step({ p, step = {}, job, kit, busy, act, say, onOpenTab, PIcon, when }) {
  const { copyText } = kit
  const [url, setUrl] = useState('')
  const s = STEP_STATUS[step.status] || { he: step.status, tone: '' }
  const acts = stepActions(step, job)
  const pkg = step.package
  const copy = async (t, what) => say((await copyText(t)) ? `${what} הועתק` : 'ההעתקה נכשלה')
  return (
    <div className={`pa-step ${s.tone}`}>
      <div className="pa-step-h">
        <PIcon id={p} size={18}/>
        <b>{AGENT_PLATFORMS[p]?.he}</b>
        <span className={`mc-pill ${s.tone === 'mute' ? '' : s.tone}`}>{s.he}</span>
        {step.account && <span className="mc-sub">· {step.account}</span>}
        <span className="mc-sub pa-time">{step.startedAt ? when(step.startedAt) : ''}{step.endedAt ? ` – ${when(step.endedAt)}` : ''}</span>
      </div>
      {step.result?.url && <a className="mc-link" href={step.result.url} target="_blank" rel="noopener noreferrer"><BIcon name="external" size={13}/>{job.test ? 'פתיחת פריט הבדיקה' : 'צפייה בפוסט'}</a>}
      {step.result?.id && <span className="mc-sub" dir="ltr" style={{ marginInlineStart: 8 }}>ID {step.result.id}</span>}
      {step.verify?.checks?.length > 0 && (
        <ul className="pa-checks">{step.verify.checks.map((c, i) => <li key={i} className={c.ok ? 'ok' : c.soft ? 'soft' : 'no'}><BIcon name={c.ok ? 'check' : 'x'} size={13}/>{c.he}</li>)}</ul>
      )}
      {step.error && <div className="pa-x red"><BIcon name="alert" size={13}/>{step.error}</div>}
      {step.fix && <div className="mc-sub">{step.fix}</div>}
      {step.status === 'awaiting' && step.prepared?.text && (
        <details className="pa-prep"><summary>מה יתפרסם{step.prepared.media?.length ? ` (${step.prepared.media.length} תמונות)` : ''}</summary><div className="pa-text">{step.prepared.text}</div></details>
      )}
      {pkg && step.status === 'manual' && (
        <div className="pa-pkg">
          <div className="mc-row">
            {pkg.open && <a className="mc-btn sm pri" href={pkg.open} target="_blank" rel="noopener noreferrer"><BIcon name="external" size={14}/>פתיחת {AGENT_PLATFORMS[p]?.he}</a>}
            {pkg.text && <button className="mc-btn sm" onClick={() => copy(pkg.text, 'הטקסט')}><BIcon name="copy" size={14}/>העתקת הטקסט</button>}
            <button className="mc-btn sm" onClick={() => onOpenTab?.(p)}><BIcon name="image" size={14}/>התמונות והשדות בטאב</button>
          </div>
          {pkg.fields?.length > 0 && (
            <div className="pa-fields">{pkg.fields.filter(([, v]) => v).map(([label, v], i) => (
              <button key={i} className="pa-field" onClick={() => copy(String(v), label)} title="העתקה"><span>{label}</span><b>{String(v)}</b><BIcon name="copy" size={13}/></button>
            ))}</div>
          )}
        </div>
      )}
      {acts.length > 0 && (
        <div className="mc-row" style={{ marginTop: 8 }}>
          {acts.includes('manual-done') && <input className="pa-url" dir="ltr" placeholder="הקישור למודעה שפורסמה (לא חובה)" value={url} onChange={e => setUrl(e.target.value)}/>}
          {acts.map(op => (
            <button key={op} className={`mc-btn sm${op === 'approve' || op === 'manual-done' ? ' go' : ''}`} disabled={!!busy} onClick={() => act(p, op, op === 'manual-done' ? { url } : {})}>{busy === `${p}:${op}` ? '…' : ACT_HE[op]}</button>
          ))}
        </div>
      )}
      {p === 'whatsapp' && step.status === 'done' && <div className="mc-sub" style={{ marginTop: 6 }}>זו הודעת בדיקה לקו של המשרד. שליחה ללידים — במסך "שליחה מרובה", אחרי שבדקתם את ההודעה.</div>}
    </div>
  )
}

function AgentSettings({ settings, api, say, onSaved }) {
  const [s, setS] = useState(settings)
  const [saving, setSaving] = useState(false)
  const move = (i, d) => setS(x => { const o = [...x.order]; const j = i + d; if (j < 0 || j >= o.length) return x; [o[i], o[j]] = [o[j], o[i]]; return { ...x, order: o } })
  const toggle = p => setS(x => ({ ...x, active: x.active.includes(p) ? x.active.filter(y => y !== p) : [...x.active, p] }))
  const save = async () => {
    setSaving(true)
    try { const r = await api('agent-settings', { method: 'POST', body: JSON.stringify({ settings: s }) }); onSaved(r.settings); say('הגדרות הסוכן נשמרו') } catch (e) { say(e.code === 'role' ? 'רק מנהל ראשי או מנהל משרד משנים את הגדרות הסוכן' : e.message) }
    finally { setSaving(false) }
  }
  return (
    <div className="pa-set">
      <div className="mc-sub">סדר הפרסום ומה מסומן כברירת מחדל:</div>
      {s.order.map((p, i) => (
        <div key={p} className="pa-set-r">
          <input type="checkbox" checked={s.active.includes(p)} onChange={() => toggle(p)} aria-label={`ברירת מחדל: ${AGENT_PLATFORMS[p].he}`}/>
          <span style={{ flex: 1 }}>{i + 1}. {AGENT_PLATFORMS[p].he}</span>
          <button className="mc-mini" onClick={() => move(i, -1)} aria-label="למעלה" disabled={!i}><BIcon name="arrowUp" size={14}/></button>
          <button className="mc-mini" onClick={() => move(i, 1)} aria-label="למטה" disabled={i === s.order.length - 1}><BIcon name="arrowDown" size={14}/></button>
        </div>
      ))}
      <div className="mc-row" style={{ marginTop: 8 }}>
        <span className="mc-sub">מצב ברירת מחדל:</span>
        <select value={s.mode} onChange={e => setS(x => ({ ...x, mode: e.target.value }))}><option value="assisted">אישור לכל פלטפורמה</option><option value="batch">אישור אחד לכולן</option></select>
        <span className="mc-sub">כשפלטפורמה נכשלת:</span>
        <select value={s.onError} onChange={e => setS(x => ({ ...x, onError: e.target.value }))}><option value="continue">להמשיך לשאר</option><option value="stop">לעצור הכל</option></select>
      </div>
      <button className="mc-btn sm pri" style={{ marginTop: 10 }} onClick={save} disabled={saving}>{saving ? 'שומר…' : 'שמירת ההגדרות'}</button>
    </div>
  )
}

export const PA_CSS = `
.pa-price{border:1px solid var(--au-line2,rgba(46,40,32,.17));border-radius:14px;padding:12px 14px;background:var(--au-s1,#fff)}
.pa-price.unset{border-color:rgba(192,138,46,.6);box-shadow:0 0 0 3px rgba(192,138,46,.12)}
.pa-price-h{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;font-size:14px;margin-bottom:9px}
.pa-price-h span{font-size:12.8px;color:var(--au-text3)}.pa-price.unset .pa-price-h span{color:var(--au-amber-text,#8A5A12);font-weight:600}
.pa-price-opts{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.pa-price-opts button{display:flex;gap:10px;align-items:center;min-height:52px;padding:8px 12px;border-radius:11px;border:1.5px solid var(--au-line2,rgba(46,40,32,.17));background:transparent;color:inherit;font:inherit;cursor:pointer;text-align:start}
.pa-price-opts button span:last-child{display:flex;flex-direction:column;line-height:1.35}.pa-price-opts b{font-size:14.5px}.pa-price-opts small{font-size:12.3px;color:var(--au-text3);direction:rtl}
.pa-price-opts button[disabled]{opacity:.45;cursor:default}
.pa-dot{width:18px;height:18px;border-radius:50%;border:2px solid var(--au-line2,rgba(46,40,32,.3));flex:0 0 auto;display:grid;place-items:center}
.pa-price-opts button.on .pa-dot::after{content:'';width:8px;height:8px;border-radius:50%;background:currentColor}
.pa-price-opts button.on.show{border-color:#2F8A5F;background:rgba(47,138,95,.08);color:var(--au-green-text,#2A7A52)}
.pa-price-opts button.on.hide{border-color:#B4453F;background:rgba(180,69,63,.07);color:var(--au-red-text,#9E3A33)}
.pa-price-opts button.on small{color:inherit;opacity:.85}
.pa-price.compact{padding:10px 12px}.pa-price.compact .pa-price-opts button{min-height:44px}
.pa-hero{display:flex;gap:12px;align-items:flex-start;padding:14px 16px;border:1px solid rgba(var(--brand-rgb,47,58,143),.22);background:rgba(var(--brand-rgb,47,58,143),.05);border-radius:14px}
.pa-badge{width:40px;height:40px;border-radius:11px;background:var(--au-brand,#2F3A8F);color:#fff;display:grid;place-items:center;flex:0 0 auto}
.pa-sum{display:grid;grid-template-columns:2fr 1fr 1fr 1fr;gap:8px;margin-top:12px}
.pa-sum>div{border:1px solid var(--au-line,rgba(46,40,32,.1));border-radius:11px;padding:9px 12px;min-width:0}
.pa-sum span{display:block;font-size:12px;color:var(--au-text3)}.pa-sum b{display:block;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pa-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:8px;margin-top:10px}
.pa-pl{display:flex;gap:10px;align-items:flex-start;padding:11px 12px;border:1px solid var(--au-line,rgba(46,40,32,.12));border-radius:12px;cursor:pointer;background:var(--au-s1,#fff)}
.pa-pl.on{border-color:rgba(var(--brand-rgb,47,58,143),.55);box-shadow:0 0 0 1px rgba(var(--brand-rgb,47,58,143),.3)}
.pa-pl input{margin-top:3px;width:18px;height:18px;accent-color:var(--au-brand,#2F3A8F);flex:0 0 auto}
.pa-pl-ic{flex:0 0 auto;margin-top:1px}
.pa-pl-b{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.pa-pl-t{font-weight:700;font-size:14px;display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.pa-x{display:flex;gap:5px;align-items:flex-start;font-size:12.6px;line-height:1.5}
.pa-x.red{color:var(--au-red-text,#9E3A33)}.pa-x.amber{color:var(--au-amber-text,#8A5A12)}
.pa-x svg{flex:0 0 auto;margin-top:3px}
.pa-check{display:flex;gap:9px;align-items:flex-start;margin-top:12px;font-size:13.5px;line-height:1.55;cursor:pointer}
.pa-check input{margin-top:3px;width:18px;height:18px;accent-color:var(--au-brand,#2F3A8F);flex:0 0 auto}
.pa-go{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-top:16px}
.pa-start{min-height:46px;font-size:15px;padding:0 20px}
.pa-confirm{margin-top:14px}
.pa-jobs{display:flex;flex-direction:column;gap:6px}
.pa-job{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:9px 12px;border:1px solid var(--au-line);border-radius:11px;background:transparent;color:inherit;font:inherit;font-size:13px;cursor:pointer;text-align:start;min-height:0}
.pa-job>.mc-sub{flex:1}
.pa-runhd{display:flex;gap:12px;align-items:center;margin-top:12px}
.pa-runt{font-size:16.5px;font-weight:700;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.pa-pct{font-size:22px;font-variant-numeric:tabular-nums}
.pa-bar{height:8px;border-radius:99px;background:rgba(var(--ink,27,30,51),.08);margin-top:10px;overflow:hidden}
.pa-bar i{display:block;height:100%;background:var(--au-brand,#2F3A8F);border-radius:99px;transition:width .4s ease}
.pa-steps{display:flex;flex-direction:column;gap:8px;margin-top:14px}
.pa-step{border:1px solid var(--au-line,rgba(46,40,32,.12));border-inline-start:3px solid rgba(var(--ink,27,30,51),.15);border-radius:12px;padding:11px 14px;background:var(--au-s1,#fff)}
.pa-step.green{border-inline-start-color:#2F8A5F}.pa-step.amber{border-inline-start-color:#C08A2E}.pa-step.red{border-inline-start-color:#B4453F}.pa-step.brand{border-inline-start-color:var(--au-brand,#2F3A8F)}
.pa-step-h{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:4px}
.pa-time{margin-inline-start:auto}
.pa-checks{list-style:none;margin:6px 0 0;padding:0;display:flex;flex-direction:column;gap:2px;font-size:12.8px}
.pa-checks li{display:flex;gap:5px;align-items:center}.pa-checks li.soft{color:var(--au-amber-text,#8A5A12)}.pa-checks li.ok{color:var(--au-green-text,#2A7A52)}.pa-checks li.no{color:var(--au-red-text,#9E3A33)}
.pa-prep{margin-top:6px;font-size:13px}.pa-prep summary{cursor:pointer;color:var(--au-brand-text,#2A3383)}
.pa-text{white-space:pre-wrap;margin-top:6px;padding:10px 12px;border-radius:10px;background:rgba(var(--ov,46,40,32),.04);line-height:1.6}
.pa-pkg{margin-top:8px;display:flex;flex-direction:column;gap:8px}
.pa-fields{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(220px,46%),1fr));gap:6px}
.pa-field{display:flex;gap:6px;align-items:center;padding:7px 10px;border:1px solid var(--au-line);border-radius:9px;background:transparent;color:inherit;font:inherit;font-size:12.6px;cursor:pointer;text-align:start;min-height:0}
.pa-field span{color:var(--au-text3)}.pa-field b{flex:1;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pa-url{flex:1;min-width:200px;height:34px;border:1px solid var(--au-line2,rgba(46,40,32,.17));border-radius:9px;padding:0 10px;background:transparent;color:inherit;font:inherit;font-size:13px}
.pa-log{max-height:300px;overflow:auto;border:1px solid var(--au-line);border-radius:12px;padding:8px 10px;background:rgba(var(--ov,46,40,32),.025);font-size:12.8px;line-height:1.6}
.pa-ll{display:flex;gap:8px;padding:2px 0}.pa-ll.error{color:var(--au-red-text,#9E3A33)}.pa-ll.ok{color:var(--au-green-text,#2A7A52)}.pa-ll.warn{color:var(--au-amber-text,#8A5A12)}
.pa-lt{font-variant-numeric:tabular-nums;color:var(--au-text3);flex:0 0 auto}.pa-lp{font-weight:600;flex:0 0 auto}
.pa-set{margin-top:8px;border:1px solid var(--au-line);border-radius:12px;padding:12px 14px;max-width:560px}
.pa-set-r{display:flex;gap:8px;align-items:center;padding:3px 0;font-size:13.5px}
.pa-set select{height:34px;border-radius:9px;border:1px solid var(--au-line2);background:transparent;color:inherit;font:inherit;font-size:13px;padding:0 8px}
.mc-nav button.pa-nav{color:var(--au-brand-text,#2A3383);font-weight:700}
.mc-agent-cta{display:inline-flex}
@media (max-width:640px){.pa-sum{grid-template-columns:1fr 1fr}.pa-list{grid-template-columns:minmax(0,1fr)}.pa-start{width:100%;justify-content:center}.pa-time{margin-inline-start:0;width:100%}.pa-url{min-width:0;width:100%;font-size:16px}.pa-set select{font-size:16px}}
`
