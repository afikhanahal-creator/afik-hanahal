// "SEO וחשיפה" → "סקירה": what the office needs on one screen. A question to Google on top, the last 28 days of Google search with a line per
// day, what is worth doing now (every row is counted from the data and opens its own view), what the visits brought, and the site check.
// The data is loaded by SeoTab; anything that wasn't read says so and is never drawn as 0.
import { useRef, useState } from 'react'
import { BIcon } from './brandIcons.jsx'

const TX = {
  he: {
    ph: 'מה תרצו לדעת? למשל: למה ירדו הכניסות החודש?', ask: 'לשאול', askL: 'שאלה לגוגל',
    google: 'החיפוש בגוגל', clicks: 'קליקים', impressions: 'הופעות', position: 'מיקום ממוצע', ctr: 'שיעור הקלקה', was: v => `היה ${v}`, perDay: { clicks: 'קליקים ביום', impressions: 'הופעות ביום' }, more: 'לכל החיפושים והעמודים',
    off: 'Search Console עוד לא מחובר, ולכן אין כאן נתונים מגוגל.', connect: 'לחיבור', fail: 'גוגל לא ענה כרגע.',
    now: 'מה כדאי לעשות עכשיו', clear: 'אין כרגע משהו שמחכה לכם.', wait: 'בודק מה מחכה…',
    urgent: 'תקלות חשובות באתר', urgentS: 'לתקן לפני הכול', broken: 'קישורים שבורים', brokenS: 'מי שלוחץ עליהם לא מגיע לשום מקום', index: 'עמודים שעוד לא בגוגל', indexS: 'אפשר לבקש עד 10 ביום',
    near: 'חיפושים קרובים לעמוד הראשון', nearS: (q, p) => <>הכי נפוץ: {q}, מיקום <bdi>{p}</bdi></>, low: 'חיפושים שרואים אותנו ולא לוחצים', lowS: 'כדאי לשפר כותרת ותיאור', draft: 'עמודים מחכים לאישור', draftS: 'כתובים ומוכנים לפרסום',
    ai: 'שאלות שה-AI לא הזכיר אותנו בהן', aiS: n => `מתוך ${n} שאלות במעקב`, small: 'שיפורים קטנים', smallS: 'בעיקר כותרות ותיאורים',
    got: 'מה החיפוש הביא', gotS: '28 הימים האחרונים, לפי Google Analytics', s1: 'כניסות מחיפוש', s2: 'פניות מחיפוש', s3: 'כניסות מעוזרי AI', s4: 'פניות מעוזרי AI', gotNone: 'עוד אין נתוני Analytics.',
    check: 'בדיקת האתר', score: 'ציון מתוך 100', pages: 'עמודים נבדקו', links: 'קישורים שבורים', ms: 'זמן תגובה', never: 'הבדיקה עוד לא רצה.', hist: 'הציון לאורך זמן', issues: 'לכל הבעיות',
  },
  en: {
    ph: 'What would you like to know? For example: why did visits drop this month?', ask: 'Ask', askL: 'A question for Google',
    google: 'Google search', clicks: 'Clicks', impressions: 'Impressions', position: 'Average position', ctr: 'Click rate', was: v => `was ${v}`, perDay: { clicks: 'Clicks a day', impressions: 'Impressions a day' }, more: 'All searches and pages',
    off: 'Search Console is not connected yet, so there is no data from Google here.', connect: 'Connect', fail: 'Google did not answer just now.',
    now: 'Worth doing now', clear: 'Nothing is waiting for you right now.', wait: 'Checking what is waiting…',
    urgent: 'Important problems on the site', urgentS: 'Fix these first', broken: 'Broken links', brokenS: 'A click on them leads nowhere', index: 'Pages not on Google yet', indexS: 'You can request up to 10 a day',
    near: 'Searches close to page one', nearS: (q, p) => <>Most frequent: {q}, position <bdi>{p}</bdi></>, low: 'Searches where we are seen, not clicked', lowS: 'A better title and description would help', draft: 'Pages waiting for approval', draftS: 'Written and ready to publish',
    ai: 'Questions where AI did not mention us', aiS: n => `Of ${n} tracked questions`, small: 'Small improvements', smallS: 'Mostly titles and descriptions',
    got: 'What search brought', gotS: 'The last 28 days, from Google Analytics', s1: 'Visits from search', s2: 'Contacts from search', s3: 'Visits from AI assistants', s4: 'Contacts from AI assistants', gotNone: 'No Analytics data yet.',
    check: 'The site check', score: 'Score out of 100', pages: 'Pages checked', links: 'Broken links', ms: 'Response time', never: 'The check has not run yet.', hist: 'Score over time', issues: 'All issues',
  },
}

export const OVERVIEW_CSS = `
.seo .so-ask{display:flex;gap:8px;align-items:center;background:var(--au-pop);border:1px solid var(--au-line2);border-radius:14px;padding:6px;padding-inline-start:14px;color:var(--au-text3)}
.seo .so-ask:focus-within{border-color:var(--au-brand);box-shadow:0 0 0 3px rgba(var(--brand-rgb),.16)}
.seo .so-ask input{flex:1;min-width:0;height:40px;border:0;background:transparent;color:var(--au-text);font:inherit;font-size:16px;outline:none;box-shadow:none;padding:0}
.seo .so-ask input::placeholder{color:var(--au-text3)}.seo .so-ask .btn{height:40px;flex:none}
.seo .so-two{display:grid;gap:16px;grid-template-columns:minmax(0,1fr)}
@media(min-width:1000px){.seo .so-two.a{grid-template-columns:minmax(0,1.75fr) minmax(300px,1fr)}.seo .so-two.b{grid-template-columns:repeat(2,minmax(0,1fr))}}
.seo .so-h{display:flex;gap:12px;align-items:center;min-height:32px;justify-content:space-between;margin-bottom:14px}.seo .so-h h3{margin:0;font-size:17px}.seo .so-h span,.seo .so-h bdi{font-size:13px;color:var(--au-text3)}
.seo .so-figs{display:flex;flex-wrap:wrap;gap:14px 32px}
.seo .so-fig{min-width:0;padding:0;border:0;background:none;color:inherit;font:inherit;text-align:start;min-height:0}
.seo .so-fig b{display:block;font-size:30px;line-height:1.15;font-weight:700;font-variant-numeric:tabular-nums}.seo .so-fig span{display:block;font-size:13px;color:var(--au-text2)}.seo .so-fig small{display:block;font-size:12.5px;color:var(--au-text3);margin-top:1px}
.seo .so-fig small.up{color:var(--au-green-text)}.seo .so-fig small.down{color:var(--au-amber-text)}
.seo .so-figs.sm .so-fig b{font-size:24px}
.seo .so-chart{position:relative;height:190px;margin-top:8px;direction:ltr;touch-action:pan-y}
.seo .so-chart svg{position:absolute;inset:6px 0 22px 0;width:100%;height:calc(100% - 28px);overflow:visible}
.seo .so-chart .ax{position:absolute;font-size:12px;color:var(--au-text3);font-variant-numeric:tabular-nums;pointer-events:none}
.seo .so-chart .tip{position:absolute;top:0;transform:translateX(-50%);background:var(--au-text);color:var(--au-page);border-radius:8px;padding:5px 9px;font-size:12.5px;white-space:nowrap;pointer-events:none;font-variant-numeric:tabular-nums}
.seo .so-foot{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;justify-content:space-between;margin-top:14px}
.seo .so-link{min-height:32px;padding:0;border:0;background:none;color:var(--au-brand-text);font:inherit;font-size:13.5px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:4px}
.seo .so-link:focus-visible,.seo .so-do:focus-visible{outline:2px solid var(--au-brand);outline-offset:2px;border-radius:8px}
.seo .so-do{display:grid;grid-template-columns:46px minmax(0,1fr) auto;gap:2px 10px;align-items:center;width:100%;min-height:58px;padding:9px 0;border:0;border-top:1px solid var(--au-line);background:none;color:inherit;font:inherit;text-align:start;cursor:pointer}
.seo .so-do:first-of-type{border-top:0}
.seo .so-do>b{font-size:20px;font-weight:700;font-variant-numeric:tabular-nums;color:var(--au-brand-text)}.seo .so-do.hot>b{color:var(--au-red-text)}
.seo .so-do strong{display:block;font-size:14.5px;font-weight:600;line-height:1.35}.seo .so-do small{display:block;font-size:12.5px;color:var(--au-text3);line-height:1.45;overflow-wrap:anywhere}.seo .so-do svg{color:var(--au-text3)}
@media(hover:hover) and (pointer:fine){.seo .so-do:hover strong,.seo .so-link:hover{text-decoration:underline;text-underline-offset:3px}}
.seo .so-none{padding:20px 0;color:var(--au-text2);font-size:14px;line-height:1.6}
.seo .sk{display:block;border-radius:8px;background:rgba(var(--ov),.07);animation:seo-sk 1.4s ease-in-out infinite alternate}
@keyframes seo-sk{to{opacity:.45}}
@media(prefers-reduced-motion:reduce){.seo .sk{animation:none}}
@media(max-width:640px){.seo .so-ask{padding-inline-start:12px}.seo .so-ask>svg{display:none}.seo .so-ask input{text-overflow:ellipsis}
.seo .so-figs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.seo .so-fig b{font-size:26px}.seo .so-chart{height:160px}.seo .so-foot .seg{-webkit-mask-image:none;mask-image:none}.seo .so-two{gap:12px}}
`
const num = n => (n == null ? '—' : Number(n).toLocaleString('he-IL'))
const dm = s => { const [, m, d] = String(s || '').split('-'); return d ? `${+d}.${+m}` : '' }
/** The next round number above the busiest day, so the axis reads in whole steps */
const top = v => { if (v <= 4) return 4; const p = 10 ** Math.floor(Math.log10(v)); for (const k of [1, 1.5, 2, 3, 4, 5, 6, 8, 10]) if (k * p >= v) return k * p; return v }

function Days({ days, k, label }) {
  const box = useRef(null), [at, setAt] = useState(-1)
  const n = days.length, max = top(Math.max(...days.map(d => d[k]))), x = i => (i / (n - 1)) * 100, y = v => 100 - (v / max) * 100
  const move = e => { const r = box.current.getBoundingClientRect(); setAt(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1))))) }
  const d = days[at]
  return <div ref={box} className="so-chart" role="img" aria-label={`${label}: ${dm(days[0].date)} ${num(days[0][k])}, ${dm(days[n - 1].date)} ${num(days[n - 1][k])}`} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(-1)}>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {[0, 50, 100].map(v => <line key={v} x1="0" x2="100" y1={v} y2={v} stroke="var(--au-line)" strokeWidth="1" vectorEffect="non-scaling-stroke"/>)}
      <polyline fill="none" stroke="var(--au-brand-text)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" points={days.map((r, i) => `${x(i)},${y(r[k])}`).join(' ')}/>
      {d && <line x1={x(at)} x2={x(at)} y1="0" y2="100" stroke="var(--au-text3)" strokeWidth="1" vectorEffect="non-scaling-stroke"/>}
    </svg>
    {!d && <span className="ax" style={{ left: 0, top: -12 }}>{num(max)}</span>}
    <span className="ax" style={{ left: 0, bottom: 0 }}>{dm(days[0].date)}</span><span className="ax" style={{ right: 0, bottom: 0 }}>{dm(days[n - 1].date)}</span>
    {d && <span className="tip" style={{ left: `clamp(52px, ${x(at)}%, calc(100% - 52px))` }}>{dm(d.date)}: {num(d[k])}</span>}
  </div>
}

function Fig({ v, label, was, good, t }) {
  return <div className="so-fig"><b><bdi>{v}</bdi></b><span>{label}</span>{was != null && <small className={good == null ? '' : good ? 'up' : 'down'}>{t.was(was)}</small>}</div>
}
const Wait = ({ h = 180 }) => <div role="status" aria-busy="true"><span className="sk" style={{ height: 34, width: '55%', marginBottom: 14 }}/><span className="sk" style={{ height: h }}/></div>

export default function SeoOverview({ lang = 'he', latest, history = [], groups = [], gsc, ga, gaReady, index, drafts, ai = [], at, go, onAsk }) {
  const t = TX[lang === 'en' ? 'en' : 'he']
  const [q, setQ] = useState(''), [k, setK] = useState('impressions')
  const S = latest?.summary || {}, c = S.counts || {}, T = gsc?.totals, P = gsc?.prevTotals, near = gsc?.nearTop || [], low = gsc?.lowCtr || []
  const out = index?.counts?.checked ? index.counts.checked - index.counts.in : 0, aiNo = ai.filter(x => !x.run.summary?.mentioned).length, small = (c.P2 || 0) + (c.P3 || 0), urgent = (c.P0 || 0) + (c.P1 || 0)
  const todo = [
    [urgent, t.urgent, t.urgentS, 'issues', true], [S.broken || 0, t.broken, t.brokenS, 'issues', true], [drafts?.length || 0, t.draft, t.draftS, 'content'],
    [near.length, t.near, near[0] && t.nearS(near[0].key, near[0].position), 'gsc'], [out, t.index, t.indexS, 'index'], [low.length, t.low, t.lowS, 'gsc'],
    [aiNo, t.ai, t.aiS(ai.length), 'ai'], [small, t.small, t.smallS, 'issues'],
  ].filter(r => r[0] > 0).slice(0, 6)
  const loading = !gsc || !index
  const pts = history.map(h => h.summary?.score).filter(v => v != null)

  return <>
    <form className="so-ask" onSubmit={e => { e.preventDefault(); if (q.trim()) onAsk(q.trim()) }}>
      <BIcon name="search" size={20}/>
      <input name="q" autoComplete="off" value={q} maxLength={500} placeholder={t.ph} aria-label={t.askL} onChange={e => setQ(e.target.value)}/>
      <button type="submit" className="btn pri">{t.ask}</button>
    </form>

    <div className="so-two a">
      <div className="card">
        <div className="so-h"><h3>{t.google}</h3>{gsc?.range && <bdi dir="ltr">{dm(gsc.range.startDate)} – {dm(gsc.range.endDate)}</bdi>}</div>
        {!gsc ? <Wait/> : !T ? <div className="so-none">{gsc.setup ? t.off : t.fail}{gsc.setup && <div style={{ marginTop: 12 }}><button type="button" className="btn pri" onClick={() => go('gsc')}>{t.connect}</button></div>}</div> : <>
          <div className="so-figs">
            <Fig t={t} v={num(T.clicks)} label={t.clicks} was={P && num(P.clicks)} good={P && P.clicks !== T.clicks ? T.clicks > P.clicks : null}/>
            <Fig t={t} v={num(T.impressions)} label={t.impressions} was={P && num(P.impressions)} good={P && P.impressions !== T.impressions ? T.impressions > P.impressions : null}/>
            <Fig t={t} v={T.position} label={t.position} was={P?.position || null} good={P?.position && P.position !== T.position ? T.position < P.position : null}/>
            <Fig t={t} v={`${T.ctr}%`} label={t.ctr} was={P ? `${P.ctr}%` : null} good={P && P.ctr !== T.ctr ? T.ctr > P.ctr : null}/>
          </div>
          {gsc.days?.length > 2 && <div style={{ marginTop: 22 }}><Days days={gsc.days} k={k} label={t.perDay[k]}/></div>}
          <div className="so-foot">
            <div className="seg">{['impressions', 'clicks'].map(x => <button key={x} type="button" aria-pressed={k === x} onClick={() => setK(x)}>{t.perDay[x]}</button>)}</div>
            <button type="button" className="so-link" onClick={() => go('gsc')}>{t.more}</button>
          </div>
        </>}
      </div>

      <div className="card">
        <div className="so-h" style={{ marginBottom: 4 }}><h3>{t.now}</h3></div>
        {todo.map(([n, title, sub, to, hot]) => <button key={title} type="button" className={`so-do${hot ? ' hot' : ''}`} onClick={() => go(to)}>
          <b>{num(n)}</b><span><strong>{title}</strong>{sub && <small>{sub}</small>}</span><BIcon name={lang === 'en' ? 'chevronRight' : 'chevronLeft'} size={18}/></button>)}
        {loading ? <div className="so-none" role="status">{t.wait}</div> : !todo.length && <div className="so-none">{t.clear}</div>}
      </div>
    </div>

    <div className="so-two b">
      <div className="card">
        <div className="so-h"><h3>{t.got}</h3></div>
        {ga ? <div className="so-figs sm">
          <Fig t={t} v={num(ga.organic?.sessions)} label={t.s1} was={ga.organic?.prevSessions != null ? num(ga.organic.prevSessions) : null} good={ga.organic?.prevSessions != null && ga.organic.prevSessions !== ga.organic.sessions ? ga.organic.sessions > ga.organic.prevSessions : null}/>
          <Fig t={t} v={num(ga.organic?.contacts)} label={t.s2}/>
          <Fig t={t} v={num(ga.aiTotal?.sessions)} label={t.s3} was={ga.aiTotal?.prevSessions != null ? num(ga.aiTotal.prevSessions) : null}/>
          <Fig t={t} v={num(ga.aiTotal?.contacts)} label={t.s4}/>
        </div> : gaReady ? <div className="so-none">{t.gotNone}</div> : <Wait h={24}/>}
        <p className="muted" style={{ margin: '14px 0 0', fontSize: 12.5 }}>{t.gotS}</p>
      </div>
      <div className="card">
        <div className="so-h"><h3>{t.check}</h3>{groups.length > 0 && <button type="button" className="so-link" onClick={() => go('issues')}>{t.issues}</button>}</div>
        {!latest ? <div className="so-none">{t.never}</div> : <>
          <div className="so-figs sm">
            <Fig t={t} v={num(S.score)} label={t.score}/><Fig t={t} v={num(S.pages)} label={t.pages}/><Fig t={t} v={num(S.broken)} label={t.links}/><Fig t={t} v={S.avgMs ? `${S.avgMs} ms` : '—'} label={t.ms}/>
          </div>
          {pts.length > 1 && <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={`${t.hist}: ${pts[0]}, ${pts[pts.length - 1]}`} style={{ display: 'block', width: '100%', height: 28, marginTop: 14, overflow: 'visible' }}>
            <polyline fill="none" stroke="var(--au-brand-text)" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" points={pts.map((v, i) => `${(i / (pts.length - 1)) * 100},${100 - ((v - Math.min(...pts, 90)) / Math.max(1, 100 - Math.min(...pts, 90))) * 100}`).join(' ')}/></svg>}
          <p className="muted" style={{ margin: '14px 0 0', fontSize: 12.5 }}>{at}</p>
        </>}
      </div>
    </div>
  </>
}
