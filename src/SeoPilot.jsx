// "SEO וחשיפה" → "סוכן הקידום": where we stand on Google and what the agent does about it (lib/seo-pilot-server.js). On top its state
// and the one thing it needs from a person; then the searches by place, its recommendations, and everything it changed, with undo.
import { useState } from 'react'
import { BIcon } from './brandIcons.jsx'
import Figures from './SeoFigures.jsx'
import { Days } from './SeoOverview.jsx'

const TX = {
  he: {
    on: 'הסוכן עובד', off: 'הסוכן כבוי', offS: 'הוא ממשיך להמליץ, אבל לא משנה כלום באתר.', last: 'בדיקה אחרונה', none: 'עוד לא רץ. הבדיקה הראשונה תרוץ לבד ביממה הקרובה.', daily: 'הוא עובר על הנתונים פעם ביום, כי גוגל מעדכן אותם פעם ביום.',
    run: 'להריץ עכשיו', running: 'עובד, עד דקה…', sw: 'הסוכן משנה את האתר לבד',
    stop: { gsc: 'גוגל לא נתן נתונים בבדיקה האחרונה, ולכן לא נעשה שינוי.', budget: 'התקציב היומי ל-AI נגמר. הסוכן ימשיך מחר.' },
    did: { snippet: 'כותרת חדשה', links: 'קישורים חדשים', answer: 'תשובה חדשה', live: 'עלו לאתר', measured: 'נמדדו', ideas: 'רעיונות חדשים' }, didNone: 'הבדיקה הסתיימה. אין היום משהו חדש לשנות.', didErr: 'הבדיקה הסתיימה, אבל חלק מהצעדים נכשלו והסוכן ינסה אותם שוב מחר.', later: 'השינוי יעלה עם העדכון הבא של האתר.', sent: 'האתר מתעדכן, השינוי יופיע בעוד כמה דקות.',
    road: 'הדרך לעמוד הראשון', roadS: n => `${n} החיפושים שגוגל פירט עליכם, לפי המקום שלכם בתוצאות`, bands: ['מקומות 1 עד 3', 'מקומות 4 עד 10', 'עמוד שני', 'עמוד שלישי והלאה'], figs: { page1: 'חיפושים בעמוד הראשון', top3: 'בשלושת הראשונים', page2: 'בעמוד השני', indexed: 'עמודים בגוגל', ai: 'שאלות שה-AI מזכיר אתכם' }, line: 'חיפושים בעמוד הראשון, לפי יום', lineNone: 'מהיום נשמר המצב של כל יום, והגרף יופיע כאן אחרי כמה ימים.',
    wait: 'מחכות לאישור שלכם', waitS: 'תשובות שהסוכן כתב לפי מה שכתוב בעמוד. כדאי לקרוא, לתקן אם צריך, ולאשר.', for: q => `לחיפוש "${q}"`, q: 'השאלה', a: 'התשובה', ok: 'לאשר ולהעלות', edit: 'לערוך', no: 'לא מתאים', see: 'לעמוד',
    recs: 'מה כדאי לעשות', recsS: 'מסודר לפי מה שיכול להביא הכי הרבה. כל מספר נמדד.', f: { all: 'הכול', you: 'אתם', agent: 'הסוכן', site: 'שינוי באתר' }, who: { you: 'לכם', agent: 'הסוכן יעשה', site: 'שינוי באתר' }, done: 'בוצע', skip: 'לא רלוונטי', open: 'לפתוח', more: n => `להציג את כל ה-${n}`, recsNone: 'אין כאן המלצות כרגע.', undone: 'הוסר מהרשימה.', back: 'להחזיר',
    what: 'מה הסוכן שינה', whatNone: 'עוד לא היו שינויים. הם יופיעו כאן עם הנוסח הקודם והחדש.', kind: { snippet: 'כותרת ותיאור בגוגל', links: 'קישורים לעמוד', answer: 'תשובה חדשה בעמוד' }, before: 'קודם', after: 'עכשיו', from: 'קישורים מהעמודים', undo: 'לבטל', undoAsk: 'לבטל את השינוי? העמוד יחזור למה שהיה קודם.',
    st: { queued: 'יעלה בעדכון הבא של האתר', live: n => (n ? `באוויר, עוד ${n} ימים למדידה` : 'באוויר, נמדד עכשיו'), worked: 'עזר', same: 'אין הבדל ברור', reverted: 'ירד, הנוסח הקודם הוחזר', undone: 'בוטל', waiting: 'מחכה לאישור' }, clicks: (a, b) => `${b} קליקים ב-28 יום, לפני השינוי ${a}`,
    set: 'הגדרות', setA: 'להעלות תשובות בלי לחכות לאישור', setAS: 'התשובה עדיין נבדקת: בלי מספר שלא כתוב בעמוד, ובלי הבטחות.', setW: 'סיכום שבועי בוואטסאפ של המשרד', setWS: 'ביום ראשון בבוקר: מה השתנה, מה עזר, ומה מחכה לכם.',
    how: 'איך הסוכן עובד', howL: ['לבד: עד 2 כותרות ו-3 עמודים מקושרים בשבוע. אחרי 30 יום הוא מודד, ואם כותרת הביאה פחות הוא מחזיר את הקודמת.', 'באישור שלכם: תשובות חדשות בעמודים.', 'אף פעם: מחירים, פרטי נכסים, דף הבית, עמודים חדשים וקנייה של קישורים.', 'מקום ראשון בגוגל אי אפשר להבטיח. גם שינוי טוב נראה בתוצאות אחרי כמה שבועות.'], log: 'יומן', err: 'הפעולה לא הצליחה',
  },
  en: {
    on: 'The agent is working', off: 'The agent is off', offS: 'It keeps recommending but changes nothing on the site.', last: 'Last pass', none: 'It has not run yet. The first pass runs by itself within a day.', daily: 'It goes over the data once a day, because Google updates it once a day.',
    run: 'Run now', running: 'Working, up to a minute…', sw: 'The agent changes the site by itself',
    stop: { gsc: 'Google gave no data in the last pass, so nothing was changed.', budget: "Today's AI budget is used up. The agent goes on tomorrow." },
    did: { snippet: 'new title', links: 'new links', answer: 'new answer', live: 'went live', measured: 'measured', ideas: 'new ideas' }, didNone: 'The pass is done. Nothing new to change today.', didErr: 'The pass is done, but some steps failed. The agent tries them again tomorrow.', later: 'The change goes up with the next update of the site.', sent: 'The site is updating. The change shows in a few minutes.',
    road: 'The road to page one', roadS: n => `The ${n} searches Google listed for you, by your place in the results`, bands: ['Places 1 to 3', 'Places 4 to 10', 'Page two', 'Page three and on'], figs: { page1: 'Searches on page one', top3: 'In the first three', page2: 'On page two', indexed: 'Pages on Google', ai: 'Questions where AI names you' }, line: 'Searches on page one, by day', lineNone: 'From today every day is kept, and the chart appears here after a few days.',
    wait: 'Waiting for your approval', waitS: 'Answers the agent wrote from what the page says. Read, correct if needed, and approve.', for: q => `For the search "${q}"`, q: 'The question', a: 'The answer', ok: 'Approve and publish', edit: 'Edit', no: 'Not suitable', see: 'Open page',
    recs: 'Worth doing', recsS: 'In order of what may bring the most. Every number is measured.', f: { all: 'All', you: 'You', agent: 'The agent', site: 'Site change' }, who: { you: 'For you', agent: 'The agent does it', site: 'Site change' }, done: 'Done', skip: 'Not relevant', open: 'Open', more: n => `Show all ${n}`, recsNone: 'No recommendations here right now.', undone: 'Removed from the list.', back: 'Put back',
    what: 'What the agent changed', whatNone: 'No changes yet. They show here with the old and the new text.', kind: { snippet: 'Title and description on Google', links: 'Links to the page', answer: 'A new answer on the page' }, before: 'Before', after: 'Now', from: 'Links from', undo: 'Undo', undoAsk: 'Undo the change? The page goes back to what it was.',
    st: { queued: 'Goes up with the next update', live: n => (n ? `Live, ${n} days left to measure` : 'Live, being measured'), worked: 'Helped', same: 'No clear difference', reverted: 'Did worse, the old text is back', undone: 'Undone', waiting: 'Waiting for approval' }, clicks: (a, b) => `${b} clicks in 28 days, ${a} before the change`,
    set: 'Settings', setA: 'Publish answers without waiting for approval', setAS: 'The answer is still checked: no number the page does not say, and no promises.', setW: 'A weekly summary to the office WhatsApp', setWS: 'Sunday morning: what changed, what helped, and what waits for you.',
    how: 'How the agent works', howL: ['By itself: up to 2 titles and links to 3 pages a week. It measures after 30 days, and when a title brought less it puts the old one back.', 'With your approval: new answers on pages.', 'Never: prices, property details, the homepage, new pages or paid links.', 'Nobody can promise first place on Google. Even a good change shows in the results after a few weeks.'], log: 'Log', err: 'The action failed',
  },
}
export const PILOT_CSS = `
.seo .pl-top{display:flex;flex-wrap:wrap;gap:12px 20px;align-items:center;justify-content:space-between}
.seo .pl-top h3{font-size:19px;margin:0 0 4px}.seo .pl-top p{margin:0;font-size:13.5px;line-height:1.55;color:var(--au-text2);max-width:64ch}
.seo .pl-act{display:flex;gap:14px;align-items:center;flex:none}
.seo .pl-sw{position:relative;width:46px;height:28px;min-height:0;flex:none;border:0;border-radius:14px;background:rgba(var(--ov),.22);cursor:pointer;padding:0;transition:background-color .16s var(--ease-out,ease-out)}
.seo .pl-sw::after{content:'';position:absolute;top:3px;inset-inline-start:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3);transition:transform .16s var(--ease-out,ease-out)}
.seo .pl-sw[aria-checked=true]{background:var(--au-brand)}.seo .pl-sw[aria-checked=true]::after{transform:translateX(-18px)}.seo[dir=ltr] .pl-sw[aria-checked=true]::after{transform:translateX(18px)}
.seo .pl-sw:focus-visible{outline:2px solid var(--au-brand);outline-offset:2px}.seo .pl-sw:disabled{opacity:.55}
.seo .pl-msg{margin-top:14px}
.seo .pl-band{display:flex;gap:2px;height:22px;margin:4px 0 10px;border-radius:6px;overflow:hidden}.seo .pl-band i{min-width:3px}
.seo .pl-key{display:flex;flex-wrap:wrap;gap:6px 18px;margin-bottom:16px;font-size:13px;color:var(--au-text2)}.seo .pl-key span{display:inline-flex;gap:6px;align-items:center}.seo .pl-key i{width:12px;height:12px;border-radius:3px;flex:none}.seo .pl-key b{color:var(--au-text);font-variant-numeric:tabular-nums}
.seo .pl-row{padding:14px 0;border-top:1px solid var(--au-line)}.seo .pl-row:first-of-type{border-top:0}
.seo .pl-h{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline;justify-content:space-between}.seo .pl-h strong{font-size:15px;line-height:1.4;overflow-wrap:anywhere}
.seo .pl-h a{min-width:0;min-height:0;font-size:13px;max-width:100%;overflow-wrap:anywhere}
.seo .pl-from{display:block;min-height:0;text-align:start;direction:ltr;width:fit-content;max-width:100%;overflow-wrap:anywhere}
.seo .pl-row p{margin:3px 0 0;font-size:13.5px;line-height:1.6;color:var(--au-text2);max-width:78ch;overflow-wrap:anywhere}
.seo .pl-btns{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.seo .pl-lab{display:block;font-size:13px;color:var(--au-text2);margin:10px 0 4px}.seo textarea.pl-a{resize:vertical;line-height:1.6;font-size:14.5px}
.seo .pl-qa{margin-top:8px;padding:12px 14px;border-radius:12px;background:rgba(var(--ov),.04);max-width:86ch}.seo .pl-qa b{display:block;font-size:14.5px;font-weight:600}.seo .pl-qa span{display:block;font-size:14px;line-height:1.65;color:var(--au-text2);margin-top:3px}
.seo .pl-ba{display:grid;gap:10px 24px;grid-template-columns:repeat(2,minmax(0,1fr));margin-top:10px}.seo .pl-ba>div{min-width:0;border:1px solid var(--au-line);border-radius:12px;padding:10px 12px}
.seo .pl-ba small{display:block;font-size:12.5px;color:var(--au-text3)}.seo .pl-ba b{display:block;font-size:14.5px;font-weight:600;color:var(--au-brand-text);line-height:1.4;margin:2px 0}.seo .pl-ba span{display:block;font-size:13px;line-height:1.5;color:var(--au-text2)}
.seo .pl-ba .old b{color:var(--au-text2);font-weight:500}
.seo .pl-set{display:flex;gap:14px;align-items:flex-start;justify-content:space-between;padding:12px 0;border-top:1px solid var(--au-line)}.seo .pl-set:first-of-type{border-top:0}.seo .pl-set strong{display:block;font-size:14px;font-weight:600}.seo .pl-set small{display:block;font-size:13px;color:var(--au-text3);line-height:1.5;margin-top:2px}
.seo .pl-how{margin:0;padding-inline-start:18px;font-size:13.5px;line-height:1.7;color:var(--au-text2);max-width:80ch}.seo .pl-how li{margin:4px 0}
@media(prefers-reduced-motion:reduce){.seo .pl-sw,.seo .pl-sw::after{transition:none}}
@media(max-width:640px){.seo .pl-act{width:100%;justify-content:space-between}.seo .pl-ba{grid-template-columns:minmax(0,1fr)}.seo .pl-btns .btn{height:40px}.seo textarea.pl-a{font-size:16px}}
`
const RAMP = [1, .62, .34, .15]   // one colour, lighter the further from page one
const tone = { worked: 'ok', reverted: 'bad', queued: 'draft', waiting: 'draft' }

function Wait({ i, t, busy, act }) {
  const [q, setQ] = useState(i.text.q), [a, setA] = useState(i.text.a), [edit, setEdit] = useState(false), ltr = i.key.endsWith('/en')
  return <div className="pl-row"><div className="pl-h"><strong>{t.for(i.query)}</strong><a className="ltr" href={i.path} target="_blank" rel="noopener noreferrer" style={{ fontSize: 13 }}>{i.path}</a></div>
    {!edit ? <div className="pl-qa" dir={ltr ? 'ltr' : 'rtl'}><b>{q}</b><span>{a}</span></div> : <><label className="pl-lab" htmlFor={`q${i.id}`}>{t.q}</label><input id={`q${i.id}`} className="q" dir={ltr ? 'ltr' : 'rtl'} value={q} onChange={e => setQ(e.target.value)}/>
    <label className="pl-lab" htmlFor={`a${i.id}`}>{t.a}</label><textarea id={`a${i.id}`} className="pl-a" rows={4} dir={ltr ? 'ltr' : 'rtl'} value={a} onChange={e => setA(e.target.value)}/></>}
    <div className="pl-btns"><button type="button" className="btn pri" disabled={busy} onClick={() => act({ op: 'approve', id: i.id, text: { q, a } })}>{t.ok}</button>{!edit && <button type="button" className="btn" disabled={busy} onClick={() => setEdit(true)}>{t.edit}</button>}<button type="button" className="btn" disabled={busy} onClick={() => act({ op: 'dismiss', id: i.id })}>{t.no}</button></div>
  </div>
}
function Change({ i, t, busy, act }) {
  const on = ['queued', 'live', 'worked', 'same'].includes(i.status)
  return <details className="issue"><summary><span style={{ flex: 1, minWidth: 0 }}><b style={{ display: 'block', fontSize: 14.5, overflowWrap: 'anywhere' }}>{i.kind === 'answer' ? i.text.q : i.kind === 'snippet' ? i.text.title : <span className="ltr">{i.path}</span>}</b><small className="muted" style={{ fontSize: 12.5 }}>{t.kind[i.kind]}</small></span>
    <span className={`chip ${tone[i.status] || ''}`}>{i.status === 'live' ? t.st.live(i.left) : t.st[i.status]}</span><BIcon name="chevronDown" size={16}/></summary>
    {i.kind === 'snippet' && <div className="pl-ba"><div className="old"><small>{t.before}</small><b dir="auto">{i.was?.title}</b><span dir="auto">{i.was?.desc}</span></div><div><small>{t.after}</small><b dir="auto">{i.text.title}</b><span dir="auto">{i.text.desc}</span></div></div>}
    {i.kind === 'answer' && <div className="fix" dir="auto">{i.text.a}</div>}
    {i.kind === 'links' && <div className="fix">{t.from}:{i.fromPaths.map(u => <a key={u} className="ltr pl-from" href={u} target="_blank" rel="noopener noreferrer">{u}</a>)}</div>}
    {i.reason && i.kind === 'snippet' && <div className="fix">{i.reason}</div>}
    {i.after && i.kind === 'snippet' && <div className="fix">{t.clicks(i.base?.clicks ?? 0, i.after.clicks)}</div>}
    <div className="pl-btns" style={{ margin: '6px 0 10px' }}><a className="btn" href={i.path} target="_blank" rel="noopener noreferrer">{t.see}</a>{on && <button type="button" className="btn" disabled={busy} onClick={() => window.confirm(t.undoAsk) && act({ op: 'undo', id: i.id })}>{t.undo}</button>}</div>
  </details>
}

export default function SeoPilot({ lang = 'he', d, err, api, setD, go, when }) {
  const en = lang === 'en', t = TX[en ? 'en' : 'he']
  const [busy, setBusy] = useState(''), [msg, setMsg] = useState(null), [f, setF] = useState('all'), [all, setAll] = useState(false), [allW, setAllW] = useState(false)
  if (!d) return <div className="card">{err ? <div className="note" role="alert">{err}</div> : <div role="status" aria-busy="true">{[46, 80, 64].map(w => <span key={w} className="sk" style={{ height: 20, width: `${w}%`, margin: '12px 0' }}/>)}</div>}</div>
  const act = async b => { setBusy(b.op); setMsg(null)
    try { const r = await api('seo-pilot-action', { method: 'POST', body: JSON.stringify(b) }); setD(r.view); setMsg(b.op === 'mark' ? { text: t.undone, rec: b.rec } : r.deploy ? { text: r.deploy === 'sent' ? t.sent : t.later } : null) } catch (e) { setMsg({ text: `${t.err}: ${e.message}`, bad: true }) } setBusy('') }
  const run = async () => { setBusy('run'); setMsg(null)
    try { const r = await api('seo-pilot', { method: 'POST', body: '{"run":true}' }); if (r.view) setD(r.view)
      const x = Object.entries(r.did || {}).filter(([k, n]) => t.did[k] && n).map(([k, n]) => `${t.did[k]}: ${n}`)
      setMsg({ text: !r.ok ? t.stop.gsc : x.length ? x.join(', ') : r.did?.errors?.length ? t.didErr : t.didNone, bad: !r.ok }) } catch (e) { setMsg({ text: `${t.err}: ${e.message}`, bad: true }) } setBusy('') }
  const S = d.settings, h = d.history || [], now = h[h.length - 1], old = h.filter(x => now && Date.parse(now.d) - Date.parse(x.d) >= 7 * 864e5).pop()
  const bands = now ? [now.top3, now.page1, now.page2, now.rest] : [], sum = bands.reduce((a, b) => a + b, 0), waiting = d.items.filter(i => i.status === 'waiting'), changes = d.items.filter(i => i.status !== 'waiting')
  const recs = d.recs.filter(r => f === 'all' || r.who === f), shown = all ? recs : recs.slice(0, 6), L = r => (en ? r.en : r.he)
  return <>
    <div className="card">
      <div className="pl-top">
        <div style={{ flex: '1 1 300px', minWidth: 0 }}><h3>{S.on ? t.on : t.off}</h3><p>{!S.on ? t.offS : d.at ? `${t.last}: ${when(d.at, lang)}. ${t.daily}` : t.none}</p></div>
        <div className="pl-act"><button type="button" role="switch" className="pl-sw" aria-checked={S.on} aria-label={t.sw} title={t.sw} disabled={!!busy} onClick={() => act({ op: 'settings', settings: { on: !S.on } })}/>
          <button type="button" className={`btn${waiting.length ? '' : ' pri'}`} disabled={!!busy} onClick={run}>{busy === 'run' ? t.running : t.run}</button></div>
      </div>
      {t.stop[d.note] && !msg && <div className="note pl-msg">{t.stop[d.note]}</div>}
      {msg && <div className="note pl-msg" role={msg.bad ? 'alert' : 'status'}>{msg.text}{msg.rec && <button type="button" className="so-link" style={{ marginInlineStart: 10 }} onClick={() => act({ op: 'unmark', rec: msg.rec }).then(() => setMsg(null))}>{t.back}</button>}</div>}
    </div>

    {waiting.length > 0 && <div className="card"><div className="so-h" style={{ marginBottom: 4 }}><h3>{t.wait}</h3><span>{waiting.length}</span></div><p className="ls-sub" style={{ marginTop: 0 }}>{t.waitS}</p>{(allW ? waiting : waiting.slice(0, 2)).map(i => <Wait key={i.id} {...{ i, t, act }} busy={!!busy}/>)}{!allW && waiting.length > 2 && <button type="button" className="btn ls-more" onClick={() => setAllW(true)}>{t.more(waiting.length)}</button>}</div>}

    {now && <div className="card">
      <div className="so-h" style={{ marginBottom: 8 }}><h3>{t.road}</h3></div><p className="ls-sub" style={{ marginTop: 0 }}>{t.roadS(sum)}</p>
      {sum > 0 && <><div className="pl-band" role="img" aria-label={t.bands.map((b, k) => `${b}: ${bands[k]}`).join(', ')}>{bands.map((n, k) => n > 0 && <i key={k} title={`${t.bands[k]}: ${n}`} style={{ flex: n, background: `rgba(var(--brand-rgb),${RAMP[k]})` }}/>)}</div>
        <div className="pl-key" aria-hidden="true">{bands.map((n, k) => <span key={k}><i style={{ background: `rgba(var(--brand-rgb),${RAMP[k]})` }}/>{t.bands[k]} <b>{n}</b></span>)}</div></>}
      <Figures lang={lang} items={[{ id: 'page1', label: t.figs.page1, v: now.top3 + now.page1, prev: old ? old.top3 + old.page1 : null, of: sum }, { id: 'top3', label: t.figs.top3, v: now.top3, prev: old?.top3 }, { id: 'page2', label: t.figs.page2, v: now.page2 },
        ...(now.indexed != null ? [{ id: 'indexed', label: t.figs.indexed, v: now.indexed, prev: old?.indexed, of: now.pages }] : []), ...(now.aiAll ? [{ id: 'ai', label: t.figs.ai, v: now.aiYes, prev: old?.aiYes, of: now.aiAll }] : [])]}/>
      {h.length > 3 ? <div style={{ marginTop: 20 }}><Days days={h.slice(-90).map(x => ({ date: x.d, n: x.top3 + x.page1 }))} k="n" label={t.line}/><p className="muted" style={{ margin: '4px 0 0', fontSize: 12.5 }}>{t.line}</p></div> : <p className="muted" style={{ margin: '14px 0 0', fontSize: 13 }}>{t.lineNone}</p>}
    </div>}

    <div className="card">
      <div className="ls-top"><h3 style={{ margin: 0, fontSize: 17 }}>{t.recs}</h3><div className="seg">{['all', 'you', 'agent', 'site'].map(k => <button key={k} type="button" aria-pressed={f === k} onClick={() => { setF(k); setAll(false) }}>{t.f[k]}<span className="n">{k === 'all' ? d.recs.length : d.recs.filter(r => r.who === k).length}</span></button>)}</div></div>
      <p className="ls-sub">{t.recsS}</p>
      {shown.map(r => <div key={r.id} className="pl-row"><div className="pl-h"><strong dir="auto">{L(r).t}</strong><span className={`chip${r.who === 'you' ? ' draft' : r.who === 'agent' ? ' ok' : ''}`}>{t.who[r.who]}</span></div>
        {L(r).why && <p>{L(r).why}</p>}{L(r).do && <p>{L(r).do}</p>}
        <div className="pl-btns">{r.view ? <button type="button" className="btn" onClick={() => go(r.view)}>{t.open}</button> : r.url ? <a className="btn" href={r.url} target="_blank" rel="noopener noreferrer">{t.open}</a> : null}
          {r.who !== 'agent' && <button type="button" className="btn" disabled={!!busy} onClick={() => act({ op: 'mark', rec: r.id, as: 'done' })}>{t.done}</button>}<button type="button" className="btn" disabled={!!busy} onClick={() => act({ op: 'mark', rec: r.id, as: 'no' })}>{t.skip}</button></div></div>)}
      {!recs.length && <div className="so-none">{t.recsNone}</div>}
      {recs.length > shown.length && <button type="button" className="btn ls-more" onClick={() => setAll(true)}>{t.more(recs.length)}</button>}
    </div>

    <div className="card"><div className="so-h" style={{ marginBottom: 4 }}><h3>{t.what}</h3></div>{changes.length ? changes.map(i => <Change key={i.id} {...{ i, t, act }} busy={!!busy}/>) : <div className="so-none">{t.whatNone}</div>}</div>

    <div className="so-two b">
      <div className="card"><div className="so-h" style={{ marginBottom: 4 }}><h3>{t.set}</h3></div>
        {[['answers', t.setA, t.setAS, S.answers === 'auto', v => ({ answers: v ? 'auto' : 'ask' })], ['notify', t.setW, t.setWS, S.notify, v => ({ notify: v })]].map(([k, l, s, v, to]) => <div key={k} className="pl-set"><div><strong>{l}</strong><small>{s}</small></div><button type="button" role="switch" className="pl-sw" aria-checked={v} aria-label={l} disabled={!!busy} onClick={() => act({ op: 'settings', settings: to(!v) })}/></div>)}
      </div>
      <div className="card"><div className="so-h" style={{ marginBottom: 8 }}><h3>{t.how}</h3></div><ul className="pl-how">{t.howL.map(x => <li key={x}>{x}</li>)}</ul>
        {d.log.length > 0 && <details className="issue" style={{ marginTop: 8 }}><summary><span style={{ flex: 1, color: 'var(--au-text2)' }}>{t.log}</span><BIcon name="chevronDown" size={16}/></summary>{d.log.map((l, k) => <div key={k} className="gsc-line"><span>{en ? l.en : l.he}</span><span className="num muted" style={{ fontSize: 12.5 }}>{when(l.at, lang)}</span></div>)}</details>}</div>
    </div>
  </>
}
