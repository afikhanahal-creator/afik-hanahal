// "מאחורי הקלעים" (/admin-panel/behind): what the system did today, whether every background job is alive, what the AI and the storage
// use, and what needs a person. Read from GET /api/meta/ops (lib/ops-server.js; rules lib/ops.js). A number that could not be read says
// "לא זמין" — never 0. The office: "add more data so it is easy to understand what happens behind the scenes".
import { useCallback, useEffect, useMemo, useState } from 'react'
import { adminToken } from './adminAuth.js'
import { BIcon } from './brandIcons.jsx'

const TR = {
  he: {
    title: 'מאחורי הקלעים', sub: 'מה המערכת עשתה היום, אילו עבודות רצות ברקע, וכמה זה צורך.', updated: 'עודכן', refresh: 'רענון', retry: 'ניסיון חוזר', na: 'לא זמין',
    need: 'מה דורש טיפול', allOk: 'הכול עובד. אין כרגע שום דבר שדורש טיפול.', open: 'פתיחה',
    today: 'היום', yesterday: 'אתמול', week: '7 ימים', activity: 'מה קרה במערכת',
    rows: { leads: 'לידים חדשים', waIn: 'הודעות וואטסאפ שקיבלנו', waPhone: 'הודעות שכתבתם מהטלפון', waSystem: 'הודעות שיצאו מהמערכת', autoSent: 'מהן אוטומטיות', failed: 'הודעות שנכשלו', bookings: 'פגישות שנקבעו באתר', docsSent: 'מסמכים שנשלחו לחתימה', docsSigned: 'מסמכים שנחתמו' },
    jobs: 'עבודות שרצות ברקע', states: { ok: 'תקין', late: 'מתעכב', bad: 'נכשל', none: 'עוד לא נרשם', unknown: 'לא זמין' },
    ai: 'עלות ה-AI', aiToday: 'היום', aiAuto: 'מתוכו אוטומטי', of: 'מתוך', aiDays: 'דולרים ליום, 14 ימים', aiTotal: 'סך הכול ב-14 ימים', aiWhat: 'על מה', calls: n => (n === 1 ? 'פעולה אחת' : `${n} פעולות`), aiNone: 'לא היו פעולות AI ב-14 הימים האחרונים.', auto: 'אוטומטי',
    storage: 'מכסות Supabase', db: 'מסד הנתונים', files: 'קבצים', free: 'מהמכסה החינמית',
    seo: 'האתר בחיפוש', score: 'ציון SEO', pages: 'עמודים שנסרקו', broken: 'קישורים שבורים', organic: 'כניסות מחיפוש, 28 ימים', aiVisits: 'כניסות ממנועי AI', before: 'קודם', clicks: 'קליקים ב-Google', gscNo: 'Search Console עוד לא מחובר.', gscGo: 'חיבור',
    events: 'מה קרה לאחרונה', noEvents: 'עוד אין פעילות להצגה.',
    ev: { message: 'נשלחה הודעה', messageAuto: 'הודעה אוטומטית', failed: 'הודעה נכשלה', booking: 'נקבעה פגישה', login: 'כניסה למערכת', doc_sent_whatsapp: 'מסמך נשלח בוואטסאפ', doc_sent_email: 'מסמך נשלח במייל', doc_opened: 'מסמך נפתח', doc_signed: 'מסמך נחתם', doc_partial_signed: 'חותם אחד חתם', doc_send_failed: 'שליחת מסמך נכשלה', doc_expired: 'מסמך פג תוקף' },
    owner: 'המנהל הראשי', ago: (n, u) => (u === 'm' ? (n < 1 ? 'עכשיו' : n === 1 ? 'לפני דקה' : `לפני ${n} דקות`) : u === 'h' ? (n === 1 ? 'לפני שעה' : n === 2 ? 'לפני שעתיים' : `לפני ${n} שעות`) : n === 1 ? 'לפני יום' : n === 2 ? 'לפני יומיים' : `לפני ${n} ימים`),
  },
  en: {
    title: 'Behind the scenes', sub: 'What the system did today, which background jobs run, and what it all uses.', updated: 'Updated', refresh: 'Refresh', retry: 'Try again', na: 'Not available',
    need: 'What needs attention', allOk: 'Everything works. Nothing needs attention right now.', open: 'Open',
    today: 'Today', yesterday: 'Yesterday', week: '7 days', activity: 'What happened in the system',
    rows: { leads: 'New leads', waIn: 'WhatsApp messages received', waPhone: 'Messages typed on the phone', waSystem: 'Messages sent from the system', autoSent: 'of them automatic', failed: 'Failed messages', bookings: 'Meetings booked on the site', docsSent: 'Documents sent to sign', docsSigned: 'Documents signed' },
    jobs: 'Background jobs', states: { ok: 'Working', late: 'Late', bad: 'Failed', none: 'Not recorded yet', unknown: 'Not available' },
    ai: 'AI cost', aiToday: 'Today', aiAuto: 'Automatic part', of: 'of', aiDays: 'Dollars a day, 14 days', aiTotal: 'Total over 14 days', aiWhat: 'What it was for', calls: n => `${n} ${n === 1 ? 'call' : 'calls'}`, aiNone: 'No AI calls in the last 14 days.', auto: 'automatic',
    storage: 'Supabase limits', db: 'Database', files: 'Files', free: 'of the free plan',
    seo: 'The site in search', score: 'SEO score', pages: 'Pages crawled', broken: 'Broken links', organic: 'Visits from search, 28 days', aiVisits: 'Visits from AI engines', before: 'before', clicks: 'Google clicks', gscNo: 'Search Console is not connected yet.', gscGo: 'Connect',
    events: 'Latest events', noEvents: 'Nothing to show yet.',
    ev: { message: 'Message sent', messageAuto: 'Automatic message', failed: 'Message failed', booking: 'Meeting booked', login: 'Signed in', doc_sent_whatsapp: 'Document sent on WhatsApp', doc_sent_email: 'Document sent by email', doc_opened: 'Document opened', doc_signed: 'Document signed', doc_partial_signed: 'One signer signed', doc_send_failed: 'Document not sent', doc_expired: 'Document expired' },
    owner: 'Main admin', ago: (n, u) => (u === 'm' ? (n < 1 ? 'just now' : `${n} min ago`) : u === 'h' ? `${n} h ago` : `${n} ${n === 1 ? 'day' : 'days'} ago`),
  },
}
const EV_ICON = { message: 'chat', failed: 'alert', booking: 'calendar', login: 'key' }
const EV_TAB = { message: 'chats', failed: 'automations', booking: 'bookings' }

const CSS = `
.bh{display:flex;flex-direction:column;gap:16px;color:var(--au-text)}
.bh-h{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;flex-wrap:wrap}
.bh-h h2{margin:0;font-size:22px;font-weight:700}.bh-h p{margin:4px 0 0;font-size:14px;color:var(--au-text2)}
.bh-up{display:flex;align-items:center;gap:10px;font-size:12.5px;color:var(--au-text3)}
.bh-btn{display:inline-flex;align-items:center;gap:6px;min-height:36px;padding:0 14px;border-radius:10px;border:1px solid var(--au-line);background:var(--au-pop);color:var(--au-text);font:inherit;font-size:13px;font-weight:600;cursor:pointer}
.bh-btn:disabled{opacity:.6;cursor:default}
.bh-cols{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:16px;align-items:start}.bh-col{display:flex;flex-direction:column;gap:16px;min-width:0}
.bh-c{background:var(--au-card);border:1px solid var(--au-line);border-radius:16px;padding:18px;min-width:0}
.bh-c h3{margin:0 0 12px;font-size:15px;font-weight:700}
.bh-need{list-style:none;margin:0;padding:0}.bh-need li{display:flex;align-items:center;gap:10px;padding:8px 0;font-size:14px;line-height:1.5;border-top:1px solid var(--au-line)}.bh-need li:first-child{border-top:0;padding-top:0}.bh-need li>span:nth-child(2){flex:1;min-width:0}
.bh-dot{width:9px;height:9px;border-radius:50%;flex:none;background:var(--au-text3)}.bh-dot.ok{background:var(--au-green-text)}.bh-dot.warn,.bh-dot.late{background:var(--au-amber-text)}.bh-dot.bad{background:var(--au-red-text)}.bh-dot.none,.bh-dot.unknown{background:transparent;border:1.5px solid var(--au-text3)}
.bh-lk{background:none;border:0;min-width:0;min-height:32px;padding:0 6px;font:inherit;font-size:13px;font-weight:700;color:var(--au-brand-text);cursor:pointer;flex:none}
.bh-tb{width:100%;border-collapse:collapse;font-size:14px}.bh-tb th{font-size:12px;font-weight:600;color:var(--au-text3);text-align:start;padding:0 0 8px}.bh-tb td,.bh-tb tbody th{padding:9px 0;border-top:1px solid var(--au-line);font-size:14px;font-weight:400;color:var(--au-text)}
.bh-tb .n{text-align:end;font-variant-numeric:tabular-nums;width:64px;color:var(--au-text2)}.bh-tb td.n:nth-child(2){font-weight:700;color:var(--au-text)}.bh-tb thead .n{color:var(--au-text3)}
.bh-tb .in th{padding-inline-start:16px;color:var(--au-text2)}.bh-tb td.n.red{color:var(--au-red-text)!important}
.bh-job{display:flex;align-items:flex-start;gap:12px;padding:11px 0;border-top:1px solid var(--au-line)}.bh-job:first-of-type{border-top:0;padding-top:0}.bh-job .bh-dot{margin-top:6px}
.bh-job b{font-size:14px;font-weight:600}.bh-job small{display:block;font-size:12.5px;color:var(--au-text3);line-height:1.5;margin-top:1px}.bh-job>div{flex:1;min-width:0}
.bh-when{text-align:end;flex:none;font-size:12.5px;color:var(--au-text2)}.bh-when b{display:block;font-size:12.5px;font-weight:600}.bh-when .late{color:var(--au-amber-text)}.bh-when .bad{color:var(--au-red-text)}
.bh-m{margin-bottom:14px}.bh-m div:first-child{display:flex;justify-content:space-between;gap:10px;font-size:13.5px;margin-bottom:6px}.bh-m b{font-variant-numeric:tabular-nums}.bh-m .mt{height:8px;border-radius:999px;background:rgba(var(--ov),.08);overflow:hidden}.bh-m .mt i{display:block;height:100%;border-radius:999px;background:var(--au-brand)}.bh-m .mt i.warn{background:var(--au-amber-text)}.bh-m .mt i.bad{background:var(--au-red-text)}
.bh-ch{display:flex;align-items:flex-end;gap:2px;height:84px;border-bottom:1px solid var(--au-line)}
.bh-ch button{flex:1;min-width:0;min-height:0;height:100%;padding:0;border:0;background:none;display:flex;align-items:flex-end;justify-content:center;cursor:default}.bh-ch i{display:block;width:100%;max-width:22px;border-radius:4px 4px 0 0;background:var(--au-brand);opacity:.75}.bh-ch button:hover i,.bh-ch button:focus-visible i{opacity:1}.bh-ch button:hover,.bh-ch button:focus-visible{background:rgba(var(--ov),.05)}
.bh-chh{display:flex;justify-content:space-between;gap:10px;font-size:12.5px;color:var(--au-text3);margin:4px 0 8px;font-variant-numeric:tabular-nums}
.bh-ln{display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding:8px 0;border-top:1px solid var(--au-line);font-size:13.5px}.bh-ln>span:first-child{min-width:0}.bh-ln small{unicode-bidi:isolate;color:var(--au-text3);font-size:12px}.bh-ln b{font-variant-numeric:tabular-nums;font-weight:600;flex:none}
.bh-e{display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--au-line);font-size:13.5px}.bh-e:first-of-type{border-top:0}.bh-e>svg{flex:none;color:var(--au-text3)}.bh-e.failed>svg,.bh-e.doc_send_failed>svg{color:var(--au-red-text)}.bh-e div{flex:1;min-width:0;overflow-wrap:anywhere}.bh-e time{flex:none;font-size:12px;color:var(--au-text3)}.bh-e b{font-weight:600}
.bh-mute{font-size:13.5px;color:var(--au-text3);line-height:1.6}
.bh-sk{height:180px;border-radius:16px;background:rgba(var(--ov),.05)}
@media (max-width:1000px){.bh-cols{grid-template-columns:minmax(0,1fr)}}
@media (max-width:640px){.bh{gap:12px}.bh-c{padding:14px}.bh-h{justify-content:flex-start}.bh-up{width:100%;justify-content:space-between}.bh-tb .n{width:52px}}
`

const usd = n => <bdi dir="ltr">${n >= 10 ? n.toFixed(1) : n.toFixed(2)}</bdi>

function Meter({ label, value, pct }) {
  const p = Math.max(0, Math.min(100, pct || 0))
  return <div className="bh-m"><div><span>{label}</span><b>{value}</b></div><div className="mt" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p)}><i className={p >= 90 ? 'bad' : p >= 70 ? 'warn' : ''} style={{ width: `${p}%` }}/></div></div>
}

function AiCard({ ai, t, lang }) {
  const [sel, setSel] = useState(-1)
  if (!ai) return <section className="bh-c"><h3>{t.ai}</h3><div className="bh-mute">{t.na}</div></section>
  const max = Math.max(...ai.days.map(d => d.usd), 0.01), d = ai.days[sel]
  const day = x => new Date(`${x.day}T12:00:00Z`).toLocaleDateString(lang === 'en' ? 'en-GB' : 'he-IL', { day: 'numeric', month: 'numeric' })
  return (
    <section className="bh-c"><h3>{t.ai}</h3>
      <Meter label={t.aiToday} value={<>{usd(ai.today.usd)} {t.of} {usd(ai.budget.totalUsd)}</>} pct={ai.today.usd / (ai.budget.totalUsd || 1) * 100}/>
      <Meter label={t.aiAuto} value={<>{usd(ai.today.auto)} {t.of} {usd(ai.budget.autoUsd)}</>} pct={ai.today.auto / (ai.budget.autoUsd || 1) * 100}/>
      {!ai.features.length ? <div className="bh-mute">{t.aiNone}</div> : <>
        <div className="bh-chh" aria-live="polite"><span>{d ? day(d) : t.aiDays}</span><span>{d ? <>{usd(d.usd)} · {t.calls(d.calls)}</> : <>{t.aiTotal}: {usd(ai.total)}</>}</span></div>
        <div className="bh-ch" onMouseLeave={() => setSel(-1)}>{ai.days.map((x, k) => <button key={x.day} type="button" aria-label={`${day(x)}: $${x.usd.toFixed(2)}, ${t.calls(x.calls)}`} onMouseEnter={() => setSel(k)} onFocus={() => setSel(k)} onBlur={() => setSel(-1)} onClick={() => setSel(k)}><i style={{ height: x.usd ? `${Math.max(3, x.usd / max * 100)}%` : 0 }}/></button>)}</div>
        <div className="bh-chh"><span>{day(ai.days[0])}</span><span>{day(ai.days[13])}</span></div>
        <h3 style={{ margin: '14px 0 4px' }}>{t.aiWhat}</h3>
        {ai.features.slice(0, 8).map(f => <div key={f.id} className="bh-ln"><span><bdi>{lang === 'en' ? f.en : f.he}</bdi> <small>{t.calls(f.calls)}{f.auto ? ` · ${t.auto}` : ''}</small></span><b>{usd(f.usd)}</b></div>)}
      </>}
    </section>
  )
}

export default function BehindTab({ lang = 'he', leads = [], setTab }) {
  const t = TR[lang] || TR.he
  const [d, setD] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const load = useCallback(async fresh => {
    setBusy(true); setErr('')
    try {
      const r = await fetch(`/api/meta/ops${fresh ? '?fresh=1' : ''}`, { headers: { Authorization: `Bearer ${adminToken()}` } })
      const x = await r.json().catch(() => ({}))
      if (!r.ok || !x.activity) throw new Error(x.error || `HTTP ${r.status}`)
      setD(x)
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }, [])
  useEffect(() => {
    load()
    const back = () => { if (!document.hidden) load() }   // fresh when the window comes back; no polling
    document.addEventListener('visibilitychange', back)
    return () => document.removeEventListener('visibilitychange', back)
  }, [load])
  const names = useMemo(() => new Map(leads.map(l => [String(l.id), l.name])), [leads])
  const ago = iso => { const m = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60000)); return m < 60 ? t.ago(m, 'm') : m < 1440 ? t.ago(Math.floor(m / 60), 'h') : t.ago(Math.floor(m / 1440), 'd') }
  const full = iso => new Date(iso).toLocaleString(lang === 'en' ? 'en-GB' : 'he-IL', { timeZone: 'Asia/Jerusalem', dateStyle: 'short', timeStyle: 'short' })
  const n = v => (v == null ? <span title={t.na}>—</span> : v.toLocaleString('en-US'))
  const L = x => (lang === 'en' ? x.en : x.he)

  const head = <div className="bh-h"><div className="adm-intro"><h2>{t.title}</h2><p>{t.sub}</p></div>
    <div className="bh-up">{d && <span>{t.updated} {ago(d.at)}</span>}<button type="button" className="bh-btn" disabled={busy} onClick={() => load(true)}><BIcon name="refresh" size={15}/>{t.refresh}</button></div></div>
  if (!d) return <div className="bh"><style>{CSS}</style>{head}{err ? <div className="bh-c" role="alert"><p style={{ margin: '0 0 12px' }}>{err}</p><button type="button" className="bh-btn" onClick={() => load(true)}>{t.retry}</button></div> : <div className="bh-cols" role="status" aria-label={t.title}><div className="bh-col"><div className="bh-sk"/><div className="bh-sk"/></div><div className="bh-col"><div className="bh-sk"/><div className="bh-sk"/></div></div>}</div>

  const s = d.seo
  return (
    <div className="bh"><style>{CSS}</style>{head}
      {err && <div className="bh-mute" role="alert">{err}</div>}
      <section className="bh-c"><h3>{t.need}</h3>
        <ul className="bh-need">{d.attention.length ? d.attention.map((a, k) => <li key={k}><span aria-hidden="true" className={`bh-dot ${a.level}`}/><span>{L(a)}</span>{a.tab && <button type="button" className="bh-lk" onClick={() => setTab(a.tab)}>{t.open}</button>}</li>)
          : <li><span aria-hidden="true" className="bh-dot ok"/><span>{t.allOk}</span></li>}</ul>
      </section>
      <div className="bh-cols">
        <div className="bh-col">
          <section className="bh-c"><h3>{t.activity}</h3>
            <table className="bh-tb"><thead><tr><th/><th className="n">{t.today}</th><th className="n">{t.yesterday}</th><th className="n">{t.week}</th></tr></thead><tbody>
              {Object.keys(t.rows).map(k => { const a = d.activity[k] || {}; return <tr key={k} className={k === 'autoSent' ? 'in' : ''}><th scope="row">{t.rows[k]}</th><td className={`n ${k === 'failed' && a.today > 0 ? 'red' : ''}`}>{n(a.today)}</td><td className="n">{n(a.yesterday)}</td><td className="n">{n(a.week)}</td></tr> })}
            </tbody></table>
          </section>
          <section className="bh-c"><h3>{t.jobs}</h3>
            {d.jobs.map(j => <div key={j.id} className="bh-job"><span aria-hidden="true" className={`bh-dot ${j.state}`}/><div><b>{L(j)}</b><small>{lang === 'en' ? j.en_about : j.about}{j.note && lang !== 'en' ? ` · ${j.note}` : ''}</small></div>
              <div className="bh-when"><b className={j.state}>{t.states[j.state]}</b>{j.at && <time dateTime={j.at} title={full(j.at)}>{ago(j.at)}</time>}</div></div>)}
          </section>
          <section className="bh-c"><h3>{t.events}</h3>
            {!d.events.length ? <div className="bh-mute">{t.noEvents}</div> : d.events.map((e, k) => { const who = names.get(String(e.leadId)) || e.name || (e.kind === 'login' ? t.owner : ''); return (
              <div key={k} className={`bh-e ${e.kind}`}><BIcon name={EV_ICON[e.kind] || (/failed/.test(e.kind) ? 'alert' : 'sign')} size={17}/><div>{e.kind === 'message' && e.auto ? t.ev.messageAuto : t.ev[e.kind] || e.kind}{who ? <> · <b><bdi>{who}</bdi></b></> : null}</div>
                {EV_TAB[e.kind] || /^doc_/.test(e.kind) ? <button type="button" className="bh-lk" onClick={() => setTab(EV_TAB[e.kind] || 'docs')}>{t.open}</button> : null}<time dateTime={e.at} title={full(e.at)}>{ago(e.at)}</time></div>) })}
          </section>
        </div>
        <div className="bh-col">
          <AiCard ai={d.ai} t={t} lang={lang}/>
          <section className="bh-c"><h3>{t.storage}</h3>
            {!d.supabase ? <div className="bh-mute">{t.na}</div> : <>
              {[['db', t.db], ['storage', t.files]].map(([k, l]) => <Meter key={k} label={l} pct={d.supabase[k].pct} value={<><bdi dir="ltr">{d.supabase[k].mb} MB</bdi> {t.of} <bdi dir="ltr">{d.supabase[k].limitMb}</bdi></>}/>)}
              <div className="bh-mute" style={{ fontSize: 12.5 }}>{Math.max(d.supabase.db.pct, d.supabase.storage.pct)}% {t.free}</div></>}
          </section>
          <section className="bh-c"><h3>{t.seo}</h3>
            {!s ? <div className="bh-mute">{t.na}</div> : <>
              <div className="bh-ln" style={{ borderTop: 0, paddingTop: 0 }}><span>{t.score}</span><b>{s.score == null ? '—' : <bdi dir="ltr">{s.score}/100</bdi>}</b></div>
              <div className="bh-ln"><span>{t.pages}</span><b>{n(s.pages)}</b></div>
              <div className="bh-ln"><span>{t.broken}</span><b>{n(s.broken)}</b></div>
              <div className="bh-ln"><span>{t.organic}{s.organic?.prevSessions != null ? <> <small>{t.before} {s.organic.prevSessions}</small></> : null}</span><b>{n(s.organic?.sessions)}</b></div>
              <div className="bh-ln"><span>{t.aiVisits}</span><b>{n(s.aiVisits?.sessions)}</b></div>
              {s.gsc ? <div className="bh-ln"><span>{t.clicks}</span><b>{n(s.gsc.clicks)}</b></div> : <div className="bh-ln"><span className="bh-mute">{t.gscNo}</span><button type="button" className="bh-lk" onClick={() => { try { sessionStorage.setItem('afik_seo_view', 'gsc') } catch {} setTab('seo') }}>{t.gscGo}</button></div>}
              <div style={{ marginTop: 8 }}><button type="button" className="bh-lk" style={{ paddingInline: 0 }} onClick={() => setTab('seo')}>{t.open}</button></div></>}
          </section>
        </div>
      </div>
    </div>
  )
}
