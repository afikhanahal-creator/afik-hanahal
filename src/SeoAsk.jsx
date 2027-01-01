// "SEO וחשיפה" → "שאלו את גוגל": a question in plain words, answered from the site's own Search Console (lib/seo-ask.js reads it through
// Google's MCP, with the official API behind it). Under the answer are the rows it stands on. Below it, the connection itself: the
// office's Google login, the MCP, the backup, each measured when the screen opens. Lives inside SeoTab's .seo styles.
import { useEffect, useRef, useState } from 'react'
import { BIcon } from './brandIcons.jsx'

const ORIGIN = 'https://www.afikhanahal.co.il', KEEP = 'afik_seo_ask_v1', MAX = 500
const TX = {
  he: {
    title: 'שאלו את גוגל', sub: 'שואלים במילים שלכם, והתשובה נכתבת מהנתונים של האתר ב-Search Console.',
    ph: 'למשל: למה ירדו הכניסות החודש?', ask: 'לשאול', asking: 'קורא את הנתונים…', slow: 'זה לוקח בין 10 ל-50 שניות.', clear: 'התחלה מחדש', label: 'השאלה',
    ideas: ['מה השתנה ב-28 הימים האחרונים לעומת התקופה שלפניהם?', 'אילו חיפושים על קרקעות ומגרשים קרובים לעמוד הראשון?', 'באילו עמודים רואים אותנו הרבה ולא לוחצים?', 'אילו עמודים מופיעים בתשובות ה-AI של גוגל?', 'על מה כדאי לעבוד השבוע?'],
    data: n => `המספרים שעליהם התשובה נשענת (${n})`, rows: (a, b) => (a < b ? `${a} מתוך ${b} שורות` : `${b} שורות`), aiOnly: 'רק תשובות ה-AI של גוגל',
    dim: { DATE: 'תאריך', QUERY: 'חיפוש', PAGE: 'עמוד', COUNTRY: 'מדינה', DEVICE: 'מכשיר', SEARCH_APPEARANCE: 'איך הופענו', BRANDED_CLASSIFICATION: 'עם השם שלנו או בלעדיו' }, total: 'סך הכול', col: ['קליקים', 'הופעות', 'שיעור הקלקה', 'מיקום'],
    v: { DESKTOP: 'מחשב', MOBILE: 'טלפון', TABLET: 'טאבלט', BRANDED: 'חיפשו את השם שלנו', NON_BRANDED: 'חיפשו בלי השם שלנו' },
    via: { mcp: 'נקרא דרך ה-MCP של גוגל', api: 'נקרא דרך ה-API הרשמי' },
    err: { start: 'Search Console עוד לא מחובר. מחברים אותו למטה ואז שואלים.', expired: 'החיבור לחשבון Google פג. מחברים אותו מחדש למטה.', no_site: 'בחשבון שחובר אין גישה לאתר הזה.', budget: 'הגענו לתקרת ה-AI היומית. אפשר לשאול שוב מחר.', rate: 'יש עומס כרגע. נסו שוב בעוד דקה.', slow: 'הקריאה לקחה יותר מדי זמן. נסו שאלה ממוקדת יותר.', no_key: 'חסר מפתח ה-AI בהגדרות השרת.', x: 'לא הצלחנו לענות הפעם. נסו שוב.' },
    conn: 'החיבור לגוגל', check: 'בדיקה חוזרת', checking: 'בודק…', s1: 'חשבון Google של המשרד', s2: 'ה-MCP של Search Console', s3: 'גיבוי: ה-API הרשמי של גוגל',
    s1ok: 'מחובר', s1no: 'לא מחובר. לוחצים על "חיבור Search Console" ובוחרים את החשבון שבו האתר רשום.', s2ok: n => `עובד. ${n === 1 ? 'כלי אחד' : `${n} כלים`}, לקריאה בלבד.`, s2no: 'לא עונה כרגע. התשובות מגיעות דרך ה-API הרשמי, ואין מה לעשות.', s2off: 'ייבדק אחרי שהחשבון מחובר.',
    s3ok: 'עובד. המערכת עוברת אליו לבד כשה-MCP לא עונה.', s3no: 'לא עונה כרגע.', connect: 'חיבור Search Console', enable: 'הפעלת ה-API',
    note: 'גוגל לא הכריזה על ה-MCP הזה באופן רשמי ועשויה להסיר אותו. אם זה יקרה, המסך ימשיך לעבוד דרך ה-API.',
  },
  en: {
    title: 'Ask Google', sub: 'Ask in your own words; the answer is written from the site\'s data in Search Console.',
    ph: 'For example: why did visits drop this month?', ask: 'Ask', asking: 'Reading the data…', slow: 'This takes 10 to 50 seconds.', clear: 'Start over', label: 'Your question',
    ideas: ['What changed in the last 28 days compared with the period before?', 'Which searches about land and plots are close to page one?', 'Which pages are seen a lot but rarely clicked?', 'Which pages appear in Google\'s AI answers?', 'What should we work on this week?'],
    data: n => `The numbers behind the answer (${n})`, rows: (a, b) => (a < b ? `${a} of ${b} rows` : `${b} rows`), aiOnly: 'Google\'s AI answers only',
    dim: { DATE: 'Date', QUERY: 'Search', PAGE: 'Page', COUNTRY: 'Country', DEVICE: 'Device', SEARCH_APPEARANCE: 'Appearance', BRANDED_CLASSIFICATION: 'With or without our name' }, total: 'Total', col: ['Clicks', 'Impressions', 'CTR', 'Position'],
    v: { DESKTOP: 'Computer', MOBILE: 'Phone', TABLET: 'Tablet', BRANDED: 'Searched our name', NON_BRANDED: 'Searched without our name' },
    via: { mcp: 'Read through Google\'s MCP', api: 'Read through the official API' },
    err: { start: 'Search Console is not connected yet. Connect it below, then ask.', expired: 'The Google connection has expired. Connect it again below.', no_site: 'The connected account has no access to this site.', budget: 'Today\'s AI limit is reached. Ask again tomorrow.', rate: 'Busy right now. Try again in a minute.', slow: 'Reading took too long. Try a narrower question.', no_key: 'The AI key is missing on the server.', x: 'We could not answer this time. Try again.' },
    conn: 'The connection to Google', check: 'Check again', checking: 'Checking…', s1: 'The office\'s Google account', s2: 'Search Console MCP', s3: 'Backup: Google\'s official API',
    s1ok: 'Connected', s1no: 'Not connected. Press "Connect Search Console" and choose the account that owns the site.', s2ok: n => `Working. ${n === 1 ? 'One tool' : `${n} tools`}, read only.`, s2no: 'Not answering right now. Answers come through the official API; nothing to do.', s2off: 'Checked once the account is connected.',
    s3ok: 'Working. The system switches to it by itself when the MCP does not answer.', s3no: 'Not answering right now.', connect: 'Connect Search Console', enable: 'Enable the API',
    note: 'Google has not officially announced this MCP and may remove it. If that happens, this screen keeps working through the API.',
  },
}
const CSS = `
.seo-ask{display:grid;gap:14px;grid-template-columns:minmax(0,1fr)}
@media(min-width:1100px){.seo-ask{grid-template-columns:minmax(0,1fr) 340px;align-items:start}}
.seo-ask form{display:flex;gap:8px;align-items:flex-end}.seo-ask form textarea{flex:1;min-width:0;resize:none;min-height:44px;max-height:140px;line-height:1.5;field-sizing:content}
.seo-ask form .btn{height:44px;flex:none}.seo-ask .btn{flex:none;white-space:nowrap}.seo-ask .bar{flex-wrap:nowrap}.seo-ask .bar>div{min-width:0}.seo-ask .btn:disabled{opacity:.5;cursor:default}
.seo-ask .ideas{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}
.seo-ask .ideas button{min-height:36px;padding:6px 12px;border-radius:10px;border:1px solid var(--au-line);background:transparent;color:var(--au-text2);font:inherit;font-size:13px;text-align:start;cursor:pointer}
@media(hover:hover){.seo-ask .ideas button:hover{background:rgba(var(--brand-rgb),.07);color:var(--au-text)}}
.seo-ask .qa{padding:16px 0;border-top:1px solid var(--au-line);margin-top:16px}.seo-ask .qa h4{margin:0 0 8px;font-size:15px;font-weight:700;overflow-wrap:anywhere}
.seo-ask .ans{font-size:15px;line-height:1.7;max-width:68ch;overflow-wrap:anywhere}.seo-ask .ans p{margin:0 0 8px}.seo-ask .ans ul{margin:0 0 8px;padding-inline-start:20px}.seo-ask .ans li{margin-bottom:4px}
.seo-ask .ev{margin-top:6px}.seo-ask .ev summary{cursor:pointer;font-size:13px;font-weight:600;color:var(--au-brand-text);min-height:32px;display:flex;align-items:center}
.seo-ask .ev .tw{max-height:280px;overflow:auto;border:1px solid var(--au-line);border-radius:10px;margin:6px 0 14px}.seo-ask .ev td{overflow-wrap:anywhere}.seo-ask .ev td.num{overflow-wrap:normal}
.seo-ask .st{display:flex;gap:10px;padding:12px 0;border-bottom:1px solid var(--au-line)}.seo-ask .st>span:first-child{flex:none;margin-top:1px}.seo-ask .st b{display:block;font-size:14px}.seo-ask .st p{margin:2px 0 0;font-size:13px;line-height:1.55;color:var(--au-text2);overflow-wrap:anywhere}
.seo-ask .wait{display:flex;gap:8px;align-items:center;margin-top:14px;font-size:13.5px;color:var(--au-text2)}
@media(max-width:640px){.seo-ask .ideas button{min-height:40px}}
`
const load = () => { try { const v = JSON.parse(sessionStorage.getItem(KEEP)); return Array.isArray(v) ? v : [] } catch { return [] } }
const num = n => Number(n || 0).toLocaleString('he-IL')

/** The answer's own small marks: "- " lines, **bold** and a path of the site as a link */
function inline(s) {
  return String(s).split(/(\*\*[^*]+\*\*|\(\/[a-zA-Z0-9\-_/.?=&%]*\))/).map((x, i) => {
    if (/^\*\*.+\*\*$/.test(x)) return <b key={i}>{x.slice(2, -2)}</b>
    if (/^\(\//.test(x)) { const p = x.slice(1, -1); return <span key={i}>(<a className="ltr" href={ORIGIN + p} target="_blank" rel="noopener noreferrer">{p}</a>)</span> }
    return x
  })
}
function Answer({ text }) {
  const out = []
  for (const l of String(text).split('\n').map(x => x.trim()).filter(Boolean)) {
    const li = /^(?:[-•]|\d+[.)])\s+(.*)$/.exec(l), last = out[out.length - 1]
    if (li) { if (last?.ul) last.ul.push(li[1]); else out.push({ ul: [li[1]] }) } else out.push({ p: l.replace(/^#+\s*/, '') })
  }
  return <div className="ans">{out.map((b, i) => (b.ul ? <ul key={i}>{b.ul.map((x, j) => <li key={j}>{inline(x)}</li>)}</ul> : <p key={i}>{inline(b.p)}</p>))}</div>
}

function Read({ r, t }) {
  const dims = r.dimensions || []
  const cell = (d, v) => (d === 'PAGE' ? <a className="ltr" href={v} target="_blank" rel="noopener noreferrer">{String(v).replace(ORIGIN, '') || '/'}</a> : d === 'DATE' ? <bdi dir="ltr">{v}</bdi> : t.v[String(v).toUpperCase()] || v)
  return <div>
    <div className="muted" style={{ fontSize: 12.5 }}><bdi dir="ltr">{r.startDate} – {r.endDate}</bdi>, {t.rows(r.rows.length, r.found)}{r.ai ? `, ${t.aiOnly}` : ''}</div>
    <div className="tw"><table><thead><tr>{dims.length ? dims.map(d => <th key={d}>{t.dim[d] || d}</th>) : <th>{t.total}</th>}{t.col.map(c => <th key={c}>{c}</th>)}</tr></thead>
      <tbody>{r.rows.map((x, i) => <tr key={i}>{dims.length ? dims.map((d, j) => <td key={d}>{cell(d, x.keys[j])}</td>) : <td>{t.total}</td>}<td className="num">{num(x.clicks)}</td><td className="num">{num(x.impressions)}</td><td className="num">{x.ctr}%</td><td className="num">{x.position}</td></tr>)}</tbody></table></div>
  </div>
}

function Step({ ok, title, children }) {
  return <div className="st"><span style={{ color: ok ? 'var(--au-green-text)' : ok === false ? 'var(--au-amber-text)' : 'var(--au-text3)' }}><BIcon name={ok ? 'checkCircle' : ok === false ? 'alert' : 'clock'} size={20}/></span><div style={{ minWidth: 0 }}><b>{title}</b>{children}</div></div>
}

export default function SeoAsk({ lang = 'he', api }) {
  const t = TX[lang === 'en' ? 'en' : 'he']
  const [q, setQ] = useState(''), [list, setList] = useState(load), [busy, setBusy] = useState(''), [err, setErr] = useState('')
  const [st, setSt] = useState(null), [going, setGoing] = useState(false)
  const alive = useRef(true), newest = useRef(null)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const check = () => { setSt(null); api('seo-mcp').then(d => alive.current && setSt(d), e => alive.current && setSt({ failed: e.message })) }
  useEffect(check, [])   // eslint-disable-line react-hooks/exhaustive-deps
  const keep = l => { setList(l); try { sessionStorage.setItem(KEEP, JSON.stringify(l.slice(0, 8))) } catch {} }

  const send = async text => {
    const s = String(text || '').trim()
    if (!s || busy) return
    setBusy(s); setErr(''); setQ('')
    try {
      const d = await api('seo-ask', { method: 'POST', body: JSON.stringify({ q: s, lang, history: list.slice(0, 3).reverse().map(x => ({ q: x.q, a: x.answer })) }) })
      if (!alive.current) return
      if (d.error) { setErr(t.err[d.code] || t.err.x); setQ(s) }
      else { keep([{ q: s, answer: d.answer, reads: d.reads, via: d.via, at: Date.now() }, ...list]); setTimeout(() => newest.current?.scrollIntoView({ block: 'nearest' }), 60) }
    } catch (e) { if (alive.current) { setErr(/^HTTP|fetch|JSON/i.test(e.message) ? t.err.x : e.message); setQ(s) } }
    if (alive.current) setBusy('')
  }
  const connect = () => { setGoing(true); api('seo-gsc-connect', { method: 'POST', body: '{}' }).then(d => { window.location.href = d.url }, e => { setErr(e.message); setGoing(false) }) }
  const on = st?.connected

  return <div className="seo-ask">
    <style>{CSS}</style>
    <div className="card">
      <div className="bar"><div><h3 style={{ marginBottom: 2 }}>{t.title}</h3><div className="muted" style={{ fontSize: 13 }}>{t.sub}</div></div>
        {list.length > 0 && <button type="button" className="btn" disabled={!!busy} onClick={() => { keep([]); setErr('') }}>{t.clear}</button>}</div>
      <form style={{ marginTop: 14 }} onSubmit={e => { e.preventDefault(); send(q) }}>
        <textarea rows={1} dir={q ? 'auto' : undefined} value={q} maxLength={MAX} placeholder={t.ph} aria-label={t.label} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(q) } }}/>
        <button type="submit" className="btn pri" disabled={!q.trim() || !!busy}><BIcon name="search" size={16}/>{t.ask}</button>
      </form>
      {!busy && !list.length && <div className="ideas">{t.ideas.map(x => <button key={x} type="button" onClick={() => send(x)}>{x}</button>)}</div>}
      <div aria-live="polite">
        {busy && <div className="qa" style={{ paddingBottom: 0 }}><h4 dir="auto">{busy}</h4><div className="wait" style={{ marginTop: 0 }}><BIcon name="clock" size={17}/>{t.asking} {t.slow}</div></div>}
        {err && <div className="note" role="alert" style={{ marginTop: 14 }}>{err}</div>}
      </div>
      {list.map((x, i) => <div key={x.at} className="qa" ref={i ? null : newest}>
        <h4 dir="auto">{x.q}</h4><Answer text={x.answer}/>
        {x.reads?.length ? <details className="ev"><summary>{t.data(x.reads.length)}</summary>{x.reads.map((r, j) => <Read key={j} r={r} t={t}/>)}<div className="muted" style={{ fontSize: 12.5 }}>{t.via[x.via]}</div></details> : null}
      </div>)}
      {!busy && list.length > 0 && <div className="ideas">{t.ideas.filter(x => !list.some(y => y.q === x)).slice(0, 3).map(x => <button key={x} type="button" onClick={() => send(x)}>{x}</button>)}</div>}
    </div>

    <div className="card">
      <div className="bar"><h3 style={{ margin: 0 }}>{t.conn}</h3><button type="button" className="btn" disabled={!st} onClick={check}>{st ? t.check : t.checking}</button></div>
      {st?.failed ? <div className="note" role="alert" style={{ marginTop: 12 }}>{st.failed}</div> : <div role="list">
        <Step ok={st ? !!on : null} title={`1. ${t.s1}`}><p>{!st ? t.checking : on ? <>{t.s1ok}{st.account ? <>: <bdi dir="ltr">{st.account}</bdi></> : null}</> : st.why === 'expired' ? t.err.expired : t.s1no}</p>
          {st && !on && <button type="button" className="btn pri" style={{ marginTop: 8 }} disabled={going || st.oauthReady === false} onClick={connect}>{t.connect}</button>}</Step>
        <Step ok={on ? !!st.mcp?.ok : null} title={`2. ${t.s2}`}><p>{!st ? t.checking : !on ? t.s2off : st.mcp?.ok ? t.s2ok(st.mcp.tools.length) : t.s2no}</p></Step>
        <Step ok={on ? !!st.api?.ok : null} title={`3. ${t.s3}`}><p>{!st ? t.checking : !on ? t.s2off : st.api?.ok ? t.s3ok : t.s3no}</p>
          {st?.api?.link ? <a className="btn" style={{ marginTop: 8 }} href={st.api.link} target="_blank" rel="noopener noreferrer">{t.enable}</a> : null}</Step>
      </div>}
      <p className="muted" style={{ margin: '12px 0 0', fontSize: 12.5, lineHeight: 1.6 }}>{t.note}</p>
    </div>
  </div>
}
