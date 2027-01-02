// "SEO וחשיפה" → "שאלו את גוגל": a question in plain words, answered from the site's own Search Console (lib/seo-ask.js reads it through
// Google's MCP, with the official API behind it). Under the answer are the rows it stands on. Below it, the connection itself: the
// office's Google login, the MCP, the backup, each measured when the screen opens. Lives inside SeoTab's .seo styles.
import { useEffect, useRef, useState } from 'react'
import { BIcon } from './brandIcons.jsx'

const ORIGIN = 'https://www.afikhanahal.co.il', KEEP = 'afik_seo_ask_v1', MAX = 500
const TX = {
  he: {
    title: 'מה תרצו לדעת?', sub: 'שואלים במילים שלכם, והתשובה נכתבת מהנתונים של האתר בגוגל.', more: 'אפשר להמשיך לשאול',
    ph: 'למשל: למה ירדו הכניסות החודש?', ask: 'לשאול', asking: 'קורא את הנתונים…', slow: 'זה לוקח בין 10 ל-50 שניות.', clear: 'התחלה מחדש', label: 'השאלה',
    ideas: ['מה השתנה ב-28 הימים האחרונים לעומת התקופה שלפניהם?', 'אילו חיפושים על קרקעות ומגרשים קרובים לעמוד הראשון?', 'באילו עמודים רואים אותנו הרבה ולא לוחצים?', 'אילו עמודים מופיעים בתשובות ה-AI של גוגל?', 'על מה כדאי לעבוד השבוע?'],
    data: n => `המספרים שעליהם התשובה נשענת (${n})`, rows: (a, b) => (a < b ? `${a} מתוך ${b} שורות` : `${b} שורות`), aiOnly: 'רק תשובות ה-AI של גוגל',
    dim: { DATE: 'תאריך', QUERY: 'חיפוש', PAGE: 'עמוד', COUNTRY: 'מדינה', DEVICE: 'מכשיר', SEARCH_APPEARANCE: 'איך הופענו', BRANDED_CLASSIFICATION: 'עם השם שלנו או בלעדיו' }, total: 'סך הכול', col: ['קליקים', 'הופעות', 'שיעור הקלקה', 'מיקום'],
    v: { DESKTOP: 'מחשב', MOBILE: 'טלפון', TABLET: 'טאבלט', BRANDED: 'חיפשו את השם שלנו', NON_BRANDED: 'חיפשו בלי השם שלנו' },
    via: { mcp: 'נקרא דרך ה-MCP של גוגל', api: 'נקרא דרך ה-API הרשמי' },
    err: { start: 'Search Console עוד לא מחובר. מחברים אותו למעלה ואז שואלים.', expired: 'החיבור לחשבון Google פג. מחברים אותו מחדש למעלה.', no_site: 'בחשבון שחובר אין גישה לאתר הזה.', budget: 'הגענו לתקרת ה-AI היומית. אפשר לשאול שוב מחר.', rate: 'יש עומס כרגע. נסו שוב בעוד דקה.', slow: 'הקריאה לקחה יותר מדי זמן. נסו שאלה ממוקדת יותר.', no_key: 'חסר מפתח ה-AI בהגדרות השרת.', x: 'לא הצלחנו לענות הפעם. נסו שוב.' },
    conn: 'החיבור לגוגל', check: 'בדיקה חוזרת', checking: 'בודק…', s1: 'חשבון Google של המשרד', s2: 'ה-MCP של Search Console', s3: 'גיבוי: ה-API הרשמי של גוגל',
    s1ok: 'מחובר', allOk: 'מחובר לגוגל', open: 'פרטי החיבור', s1no: 'לא מחובר. לוחצים על "חיבור Search Console" ובוחרים את החשבון שבו האתר רשום.', s2ok: n => `עובד. ${n === 1 ? 'כלי אחד' : `${n} כלים`}, לקריאה בלבד.`, s2no: 'לא עונה כרגע. התשובות מגיעות דרך ה-API הרשמי, ואין מה לעשות.', s2off: 'ייבדק אחרי שהחשבון מחובר.',
    s3ok: 'עובד. המערכת עוברת אליו לבד כשה-MCP לא עונה.', s3no: 'לא עונה כרגע.', connect: 'חיבור Search Console', enable: 'הפעלת ה-API',
    note: 'גוגל לא הכריזה על ה-MCP הזה באופן רשמי ועשויה להסיר אותו. אם זה יקרה, המסך ימשיך לעבוד דרך ה-API.',
  },
  en: {
    title: 'What would you like to know?', sub: 'Ask in your own words; the answer is written from the site\'s data at Google.', more: 'Keep asking',
    ph: 'For example: why did visits drop this month?', ask: 'Ask', asking: 'Reading the data…', slow: 'This takes 10 to 50 seconds.', clear: 'Start over', label: 'Your question',
    ideas: ['What changed in the last 28 days compared with the period before?', 'Which searches about land and plots are close to page one?', 'Which pages are seen a lot but rarely clicked?', 'Which pages appear in Google\'s AI answers?', 'What should we work on this week?'],
    data: n => `The numbers behind the answer (${n})`, rows: (a, b) => (a < b ? `${a} of ${b} rows` : `${b} rows`), aiOnly: 'Google\'s AI answers only',
    dim: { DATE: 'Date', QUERY: 'Search', PAGE: 'Page', COUNTRY: 'Country', DEVICE: 'Device', SEARCH_APPEARANCE: 'Appearance', BRANDED_CLASSIFICATION: 'With or without our name' }, total: 'Total', col: ['Clicks', 'Impressions', 'CTR', 'Position'],
    v: { DESKTOP: 'Computer', MOBILE: 'Phone', TABLET: 'Tablet', BRANDED: 'Searched our name', NON_BRANDED: 'Searched without our name' },
    via: { mcp: 'Read through Google\'s MCP', api: 'Read through the official API' },
    err: { start: 'Search Console is not connected yet. Connect it above, then ask.', expired: 'The Google connection has expired. Connect it again above.', no_site: 'The connected account has no access to this site.', budget: 'Today\'s AI limit is reached. Ask again tomorrow.', rate: 'Busy right now. Try again in a minute.', slow: 'Reading took too long. Try a narrower question.', no_key: 'The AI key is missing on the server.', x: 'We could not answer this time. Try again.' },
    conn: 'The connection to Google', check: 'Check again', checking: 'Checking…', s1: 'The office\'s Google account', s2: 'Search Console MCP', s3: 'Backup: Google\'s official API',
    s1ok: 'Connected', allOk: 'Connected to Google', open: 'Connection details', s1no: 'Not connected. Press "Connect Search Console" and choose the account that owns the site.', s2ok: n => `Working. ${n === 1 ? 'One tool' : `${n} tools`}, read only.`, s2no: 'Not answering right now. Answers come through the official API; nothing to do.', s2off: 'Checked once the account is connected.',
    s3ok: 'Working. The system switches to it by itself when the MCP does not answer.', s3no: 'Not answering right now.', connect: 'Connect Search Console', enable: 'Enable the API',
    note: 'Google has not officially announced this MCP and may remove it. If that happens, this screen keeps working through the API.',
  },
}
const ICONS = ['trend', 'map', 'eye', 'spark', 'target']
const CSS = `
.seo-ask{width:100%;max-width:860px;margin:0 auto;display:grid;gap:20px;grid-template-columns:minmax(0,1fr)}
.seo-ask .top{padding-top:20px}.seo-ask .top h3{font-size:26px;line-height:1.25;margin:0 0 4px}.seo-ask .top p{margin:0;font-size:15px;color:var(--au-text2)}
.seo-ask .box{background:var(--au-pop);border:1px solid var(--au-line2);border-radius:16px;padding:8px}
.seo-ask .box:focus-within{border-color:var(--au-brand);box-shadow:0 0 0 3px rgba(var(--brand-rgb),.16)}
.seo-ask .box{display:flex;gap:8px;align-items:flex-end}
.seo.seo .seo-ask .box textarea{flex:1;min-width:0;resize:none;min-height:44px;max-height:160px;line-height:1.5;field-sizing:content;border:0;background:transparent;outline:none;box-shadow:none;font-size:16px;padding:10px 10px}
.seo-ask .box .btn{height:44px;flex:none;padding:0 18px}.seo-ask .btn{flex:none;white-space:nowrap}
.seo-ask .ideas{display:grid}
.seo-ask .ideas button{display:flex;gap:12px;align-items:center;width:100%;min-height:52px;padding:10px 4px;border:0;border-bottom:1px solid var(--au-line);background:none;color:var(--au-text);font:inherit;font-size:15px;line-height:1.45;text-align:start;cursor:pointer}
.seo-ask .ideas button:last-child{border-bottom:0}.seo-ask .ideas button>svg{flex:none;color:var(--au-text3)}.seo-ask .ideas button>span{flex:1;min-width:0}.seo-ask .ideas button>svg:first-child{color:var(--au-brand-text)}
.seo-ask button:focus-visible,.seo-ask summary:focus-visible{outline:2px solid var(--au-brand);outline-offset:2px;border-radius:8px}
@media(hover:hover) and (pointer:fine){.seo-ask .ideas button:hover{background:rgba(var(--brand-rgb),.05)}}
.seo-ask .more{display:flex;justify-content:space-between;align-items:center;gap:12px}.seo-ask .more h4{margin:0;font-size:15px;font-weight:700}
.seo-ask .qa h4{margin:0 0 12px;font-size:18px;line-height:1.4;font-weight:700;overflow-wrap:anywhere}
.seo-ask .ans{font-size:16px;line-height:1.7;max-width:68ch;overflow-wrap:anywhere}.seo-ask .ans p{margin:0 0 10px}.seo-ask .ans ul{margin:0 0 10px;padding-inline-start:20px}.seo-ask .ans li{margin-bottom:6px}
.seo-ask .ev{margin-top:12px;border-top:1px solid var(--au-line);padding-top:6px}.seo-ask .ev summary{cursor:pointer;font-size:14px;font-weight:600;color:var(--au-brand-text);min-height:40px;display:flex;align-items:center;gap:6px;list-style:none}.seo-ask .ev summary::-webkit-details-marker{display:none}
.seo-ask .ev summary svg{transition:transform .16s var(--ease-out,ease-out)}.seo-ask .ev[open] summary svg{transform:rotate(180deg)}
.seo-ask .ev .tw{max-height:320px;overflow:auto;margin:4px 0 18px}.seo-ask .ev td{overflow-wrap:anywhere}.seo-ask .ev td.num{overflow-wrap:normal}.seo-ask .ev th{position:sticky;top:0;background:var(--au-pop)}
.seo-ask .conn{font-size:13.5px;color:var(--au-text2)}.seo-ask .conn .ln{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center}.seo-ask .conn .ln>span{display:inline-flex;gap:8px;align-items:center;min-width:0;overflow-wrap:anywhere}
.seo-ask .lk{min-height:32px;padding:0;border:0;background:none;color:var(--au-brand-text);font:inherit;font-size:13.5px;font-weight:600;cursor:pointer}
.seo-ask .st{display:flex;gap:10px;padding:12px 0;border-bottom:1px solid var(--au-line)}.seo-ask .st>span:first-child{flex:none;margin-top:1px}.seo-ask .st b{display:block;font-size:14.5px;color:var(--au-text)}.seo-ask .st p{margin:2px 0 0;font-size:13.5px;line-height:1.55;color:var(--au-text2);overflow-wrap:anywhere}
@media(prefers-reduced-motion:reduce){.seo-ask .ev summary svg{transition:none}}
@media(max-width:640px){.seo-ask{gap:16px}.seo-ask .top{padding-top:8px}.seo-ask .top h3{font-size:22px}.seo-ask .top p{font-size:14px}.seo-ask .box .btn{padding:0 14px}
.seo-ask .ev thead{display:none}.seo-ask .ev tr{display:grid;grid-template-columns:repeat(4,auto);gap:4px 10px;padding:10px 0;border-bottom:1px solid var(--au-line)}.seo-ask .ev td{border:0;padding:0;grid-column:1/-1}
.seo-ask .ev td.num{grid-column:auto;font-size:13.5px}.seo-ask .ev td.num::before{content:attr(data-l);display:block;font-size:12px;color:var(--au-text3)}}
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
      <tbody>{r.rows.map((x, i) => <tr key={i}>{dims.length ? dims.map((d, j) => <td key={d}>{cell(d, x.keys[j])}</td>) : <td>{t.total}</td>}{[num(x.clicks), num(x.impressions), `${x.ctr}%`, x.position].map((v, j) => <td key={`n${j}`} className="num" data-l={t.col[j]}>{v}</td>)}</tr>)}</tbody></table></div>
  </div>
}

function Step({ ok, title, children }) {
  return <div className="st"><span style={{ color: ok ? 'var(--au-green-text)' : ok === false ? 'var(--au-amber-text)' : 'var(--au-text3)' }}><BIcon name={ok ? 'checkCircle' : ok === false ? 'alert' : 'clock'} size={20}/></span><div style={{ minWidth: 0 }}><b>{title}</b>{children}</div></div>
}

const Ideas = ({ list, all, en, send }) => <div className="ideas">{list.map(x => <button key={x} type="button" onClick={() => send(x)}><BIcon name={ICONS[all.indexOf(x)]} size={20}/><span>{x}</span><BIcon name={en ? 'chevronRight' : 'chevronLeft'} size={17}/></button>)}</div>

export default function SeoAsk({ lang = 'he', api, first, onFirst }) {
  const t = TX[lang === 'en' ? 'en' : 'he']
  const [q, setQ] = useState(''), [list, setList] = useState(load), [busy, setBusy] = useState(''), [err, setErr] = useState('')
  const [st, setSt] = useState(null), [going, setGoing] = useState(false), [open, setOpen] = useState(false)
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
  const sent = useRef(false)
  useEffect(() => { if (first && !sent.current) { sent.current = true; onFirst?.(); send(first) } }, [first])   // eslint-disable-line react-hooks/exhaustive-deps
  const connect = () => { setGoing(true); api('seo-gsc-connect', { method: 'POST', body: '{}' }).then(d => { window.location.href = d.url }, e => { setErr(e.message); setGoing(false) }) }
  const on = st?.connected, bad = !!st && (st.failed || !on || !(st.mcp?.ok || st.api?.ok)), en = lang === 'en'
  const left = t.ideas.filter(x => !list.some(y => y.q === x)).slice(0, 3)

  const steps = <div className="card">
    <div className="bar"><h3 style={{ margin: 0 }}>{t.conn}</h3><button type="button" className="btn" disabled={!st} onClick={check}>{st ? t.check : t.checking}</button></div>
    {st?.failed ? <div className="note" role="alert" style={{ marginTop: 12 }}>{st.failed}</div> : <div>
      <Step ok={st ? !!on : null} title={t.s1}><p>{!st ? t.checking : on ? <>{t.s1ok}{st.account ? <>: <bdi dir="ltr">{st.account}</bdi></> : null}</> : st.why === 'expired' ? t.err.expired : t.s1no}</p>
        {st && !on && <button type="button" className="btn pri" style={{ marginTop: 8 }} disabled={going || st.oauthReady === false} onClick={connect}>{t.connect}</button>}</Step>
      <Step ok={on ? !!st.mcp?.ok : null} title={t.s2}><p>{!st ? t.checking : !on ? t.s2off : st.mcp?.ok ? t.s2ok(st.mcp.tools.length) : t.s2no}</p></Step>
      <Step ok={on ? !!st.api?.ok : null} title={t.s3}><p>{!st ? t.checking : !on ? t.s2off : st.api?.ok ? t.s3ok : t.s3no}</p>
        {st?.api?.link ? <a className="btn" style={{ marginTop: 8 }} href={st.api.link} target="_blank" rel="noopener noreferrer">{t.enable}</a> : null}</Step>
    </div>}
    <p className="muted" style={{ margin: '12px 0 0', fontSize: 13, lineHeight: 1.6 }}>{t.note}</p>
  </div>

  return <div className="seo-ask">
    <style>{CSS}</style>
    {bad && steps}
    <div className="top"><h3>{t.title}</h3><p>{t.sub}</p></div>
    <div>
      <form className="box" onSubmit={e => { e.preventDefault(); send(q) }}>
        <textarea rows={1} name="q" dir={q ? 'auto' : undefined} value={q} maxLength={MAX} placeholder={t.ph} aria-label={t.label} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(q) } }}/>
        <button type="submit" className="btn pri" disabled={!!busy}>{t.ask}</button>
      </form>
      {err && <div className="note" role="alert" style={{ marginTop: 12 }}>{err}</div>}
    </div>
    <div aria-live="polite" style={{ display: busy ? 'block' : 'none' }}>
      {busy && <div className="card qa" aria-busy="true"><h4 dir="auto">{busy}</h4><p className="wait muted" style={{ margin: '0 0 14px', fontSize: 14 }}>{t.asking} {t.slow}</p>{[92, 78, 85].map(w => <span key={w} className="sk" style={{ height: 15, width: `${w}%`, margin: '10px 0' }}/>)}</div>}
    </div>
    {!busy && !list.length && <Ideas list={t.ideas} all={t.ideas} en={en} send={send}/>}
    {list.map((x, i) => <div key={x.at} className="card qa" ref={i ? null : newest}>
      <h4 dir="auto">{x.q}</h4><Answer text={x.answer}/>
      {x.reads?.length ? <details className="ev"><summary>{t.data(x.reads.length)}<BIcon name="chevronDown" size={16}/></summary>{x.reads.map((r, j) => <Read key={j} r={r} t={t}/>)}<div className="muted" style={{ fontSize: 13 }}>{t.via[x.via]}</div></details> : null}
    </div>)}
    {!busy && list.length > 0 && <div>
      <div className="more"><h4>{t.more}</h4><button type="button" className="lk" onClick={() => { keep([]); setErr('') }}>{t.clear}</button></div>
      <Ideas list={left} all={t.ideas} en={en} send={send}/>
    </div>}
    {!bad && <div className="conn">
      <div className="ln" role="status"><span>{st ? <BIcon name="checkCircle" size={17} style={{ color: 'var(--au-green-text)' }}/> : <BIcon name="clock" size={17}/>}{st ? t.allOk : t.checking}</span>
        {st && <button type="button" className="lk" aria-expanded={open} onClick={() => setOpen(!open)}>{t.open}</button>}</div>
      {open && <div style={{ marginTop: 12 }}>{steps}</div>}
    </div>}
  </div>
}
