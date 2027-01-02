// The long lists of "SEO וחשיפה", each as one table that is filtered, searched and sorted in place instead of a stack of tables:
// Google's searches and pages (SearchTable), the keyword map (Keywords) and what an AI engine answers (AiAnswers). On a phone every
// row is a small block with its numbers named. Lives inside SeoTab's .seo styles.
import { useMemo, useState } from 'react'
import { BIcon } from './brandIcons.jsx'

const ORIGIN = 'https://www.afikhanahal.co.il', STEP = 20
const TX = {
  he: {
    near: 'קרובים לעמוד הראשון', nearS: 'מיקום 8 עד 20. שיפור קטן בעמוד יכול להעלות אותם.', low: 'רואים ולא לוחצים', lowS: 'אנחנו בעמוד הראשון ומעט לוחצים. כדאי לשפר את הכותרת והתיאור.', land: 'קרקעות ומגרשים', landS: 'החיפושים של מי שמחפש לקנות או למכור קרקע.', queries: 'כל החיפושים', queriesS: 'החיפושים המובילים ב-28 הימים האחרונים.', pages: 'עמודים', pagesS: 'העמודים שגוגל הציג הכי הרבה.',
    q: 'חיפוש', page: 'עמוד', clicks: 'קליקים', impressions: 'הופעות', ctr: 'שיעור הקלקה', position: 'מיקום', was: v => `היה ${v}`, find: 'חיפוש ברשימה', none: 'אין כאן שורות.', more: n => `להציג את כל ה-${n}`, sort: 'מיון לפי',
    all: 'הכול', seen: 'נמדדו בגוגל', gap: 'בלי עמוד', kw: 'ביטוי', pr: 'עדיפות', conv: 'פוטנציאל פניות', noPage: 'עוד אין עמוד', draft: 'טיוטה', prio: { P0: 'ראשונה', P1: 'גבוהה', P2: 'בינונית', P3: 'נמוכה' }, cv: {},
    no: 'לא מזכירים אותנו', yes: 'מזכירים אותנו', cited: 'האתר מצוטט', wait: 'עוד לא נבדקו', m: n => `מתוך ${n} שאלות`, who: 'מי מופיע במקומנו', whoS: n => (n === 1 ? 'בשאלה אחת' : `ב-${n} שאלות`), here: 'בתשובה הזו', answer: 'התשובה', how: 'איך זה נבדק', noRuns: 'עוד אין תוצאות. הסוכן שואל פעם בשבוע, ביום ראשון.',
  },
  en: {
    near: 'Close to page one', nearS: 'Position 8 to 20. A small improvement to the page can lift them.', low: 'Seen, not clicked', lowS: 'We are on page one and few click. A better title and description would help.', land: 'Land and plots', landS: 'What people buying or selling land search for.', queries: 'All searches', queriesS: 'The top searches of the last 28 days.', pages: 'Pages', pagesS: 'The pages Google showed the most.',
    q: 'Search', page: 'Page', clicks: 'Clicks', impressions: 'Impressions', ctr: 'Click rate', position: 'Position', was: v => `was ${v}`, find: 'Search this list', none: 'No rows here.', more: n => `Show all ${n}`, sort: 'Sort by',
    all: 'All', seen: 'Measured at Google', gap: 'No page yet', kw: 'Keyword', pr: 'Priority', conv: 'Lead potential', noPage: 'No page yet', draft: 'Draft', prio: { P0: 'First', P1: 'High', P2: 'Medium', P3: 'Low' }, cv: { 'גבוה': 'High', 'בינוני': 'Medium', 'נמוך': 'Low' },
    no: 'Not mentioned', yes: 'Mentioned', cited: 'Site cited', wait: 'Not checked yet', m: n => `of ${n} questions`, who: 'Who appears instead', whoS: n => (n === 1 ? 'in one question' : `in ${n} questions`), here: 'In this answer', answer: 'The answer', how: 'How this is checked', noRuns: 'No results yet. The agent asks once a week, on Sunday.',
  },
}
export const LISTS_CSS = `
.seo .ls-top{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between}
.seo .ls-top input.q{width:240px;flex:none;height:40px}
.seo .ls-sub{margin:12px 0 6px;font-size:13.5px;color:var(--au-text2)}
.seo .rs th{position:sticky;top:0;background:var(--au-pop);z-index:1}.seo .rs th button{min-height:32px;padding:0;border:0;background:none;color:inherit;font:inherit;cursor:pointer;display:inline-flex;gap:3px;align-items:center}
.seo .rs th[aria-sort] button{color:var(--au-text)}.seo .rs td:first-child{width:46%;overflow-wrap:anywhere}.seo .rs td b{font-weight:600;font-size:14.5px}.seo .rs td.num{white-space:nowrap}
.seo .rs small{display:block;font-size:12.5px;color:var(--au-text3)}.seo .rs small.up{color:var(--au-green-text)}.seo .rs small.down{color:var(--au-amber-text)}
.seo .rs td:first-child a{display:inline-block;min-height:0;font-size:13px;margin-top:2px}
@media(hover:hover) and (pointer:fine){.seo .rs tbody tr:hover{background:rgba(var(--brand-rgb),.04)}}
.seo .ls-more{margin-top:12px}
.seo .ls-g{margin:20px 0 4px;font-size:15px;font-weight:700}.seo .ls-g span{font-weight:500;color:var(--au-text3);margin-inline-start:6px}
.seo .issue summary>svg{flex:none;color:var(--au-text3);transition:transform .16s var(--ease-out,ease-out)}.seo .issue[open] summary>svg{transform:rotate(180deg)}
.seo .ls-who{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:0 28px}
@media(prefers-reduced-motion:reduce){.seo .issue summary>svg{transition:none}}
@media(max-width:640px){.seo .ls-top{flex-wrap:nowrap;flex-direction:column;align-items:stretch}.seo .ls-top input.q{width:100%;height:44px}
.seo .rs thead{display:none}.seo .rs tr{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px 10px;padding:12px 0;border-bottom:1px solid var(--au-line)}.seo .rs tr:last-child{border-bottom:0}
.seo .rs td,.seo .rs td:first-child{border:0;padding:0;width:auto}.seo .rs td:first-child{grid-column:1/-1}
.seo .rs td[data-l]::before{content:attr(data-l);display:block;font-size:12px;color:var(--au-text3)}}
`
const num = n => (n == null ? '—' : Number(n).toLocaleString('he-IL'))
const rel = u => { const p = String(u || '').replace(ORIGIN, '') || '/'; try { return decodeURI(p) } catch { return p } }
const flat = s => String(s || '').toLowerCase().replace(/["'״׳]/g, '')
const hit = (s, q) => flat(q).split(/\s+/).filter(Boolean).every(w => flat(s).includes(w))

/** cols: [{ k, label, get(row), cell(row), num }]; the first column names the row */
function Rows({ rows, cols, first, t, id }) {
  const [by, setBy] = useState(null), [all, setAll] = useState(false)
  const list = useMemo(() => { if (!by) return rows; const c = cols.find(x => x.k === by.k); return [...rows].sort((a, b) => { const x = c.get(a), y = c.get(b); return x == null ? 1 : y == null ? -1 : by.up ? x - y : y - x }) }, [rows, by])   // eslint-disable-line react-hooks/exhaustive-deps
  if (!rows.length) return <div className="so-none">{t.none}</div>
  const press = c => setBy(b => (b?.k === c.k ? { k: c.k, up: !b.up } : { k: c.k, up: !!c.low }))
  return <>
    <div className="tw"><table className="rs"><thead><tr><th scope="col">{first.label}</th>{cols.map(c => <th key={c.k} scope="col" aria-sort={by?.k === c.k ? (by.up ? 'ascending' : 'descending') : undefined}>
      {c.get ? <button type="button" title={`${t.sort} ${c.label}`} onClick={() => press(c)}>{c.label}{by?.k === c.k && <BIcon name="chevronDown" size={13} style={by.up ? { transform: 'rotate(180deg)' } : undefined}/>}</button> : c.label}</th>)}</tr></thead>
      <tbody>{(all ? list : list.slice(0, STEP)).map(r => <tr key={id(r)}><td>{first.cell(r)}</td>{cols.map(c => <td key={c.k} className={c.get ? 'num' : undefined} data-l={c.label}>{c.cell(r)}</td>)}</tr>)}</tbody></table></div>
    {!all && rows.length > STEP && <button type="button" className="btn ls-more" onClick={() => setAll(true)}>{t.more(rows.length)}</button>}
  </>
}
const Pos = ({ r, t }) => <>{r.position}{r.prevPosition != null && r.prevPosition !== r.position && <small className={r.position < r.prevPosition ? 'up' : 'down'}>{t.was(r.prevPosition)}</small>}</>

export function SearchTable({ gsc, lang }) {
  const t = TX[lang === 'en' ? 'en' : 'he']
  const sets = [['near', gsc.nearTop], ['low', gsc.lowCtr], ['land', gsc.land], ['queries', gsc.queries], ['pages', gsc.pages]].filter(s => s[1]?.length)
  const [pick, setPick] = useState(''), [q, setQ] = useState('')
  const [k, rows] = sets.find(s => s[0] === pick) || sets[0] || []
  if (!k) return <div className="so-none">{t.none}</div>
  const pages = k === 'pages', found = q ? rows.filter(r => hit(`${r.key} ${r.page || ''}`, q)) : rows
  return <>
    <div className="ls-top">
      <div className="seg">{sets.map(([id, l]) => <button key={id} type="button" aria-pressed={id === k} onClick={() => setPick(id)}>{t[id]}<span className="n">{l.length}</span></button>)}</div>
      <input className="q" type="search" name="find" value={q} placeholder={t.find} aria-label={t.find} onChange={e => setQ(e.target.value)}/>
    </div>
    <p className="ls-sub">{t[`${k}S`]}</p>
    <Rows key={k} t={t} rows={found} id={r => r.key} first={{ label: pages ? t.page : t.q, cell: r => (pages ? <a className="ltr" href={r.key} target="_blank" rel="noopener noreferrer">{rel(r.key)}</a> : <><b dir="auto">{r.key}</b>{r.page && <div><a className="ltr" href={r.page} target="_blank" rel="noopener noreferrer">{rel(r.page)}</a></div>}</>) }}
      cols={[{ k: 'impressions', label: t.impressions, get: r => r.impressions, cell: r => num(r.impressions) }, { k: 'clicks', label: t.clicks, get: r => r.clicks, cell: r => num(r.clicks) }, { k: 'ctr', label: t.ctr, get: r => r.ctr, cell: r => `${r.ctr}%` }, { k: 'position', label: t.position, low: true, get: r => r.position, cell: r => <Pos r={r} t={t}/> }]}/>
  </>
}

export function Keywords({ list, measured, lang }) {
  const en = lang === 'en', t = TX[en ? 'en' : 'he']
  const [f, setF] = useState('all'), [q, setQ] = useState('')
  // what Google measured comes first, the most seen on top; the rest keep the plan's own order
  const rows = useMemo(() => list.map((k, i) => ({ ...k, i, g: measured.get(k.kw) || null })).sort((a, b) => (b.g?.impressions || 0) - (a.g?.impressions || 0) || a.i - b.i), [list, measured])
  const sets = [['all', rows], ['seen', rows.filter(r => r.g)], ['gap', rows.filter(r => r.status !== 'live')]].filter(s => s[1].length)
  const shown = (sets.find(s => s[0] === f) || sets[0])[1].filter(r => !q || hit(`${r.kw} ${r.url || ''}`, q))
  const any = rows.some(r => r.g), rank = { P0: 0, P1: 1, P2: 2, P3: 3 }, cv = { 'גבוה': 3, 'בינוני': 2, 'נמוך': 1 }
  return <>
    <div className="ls-top">
      <div className="seg">{sets.map(([id, l]) => <button key={id} type="button" aria-pressed={f === id} onClick={() => setF(id)}>{t[id]}<span className="n">{l.length}</span></button>)}</div>
      <input className="q" type="search" name="find" value={q} placeholder={t.find} aria-label={t.find} onChange={e => setQ(e.target.value)}/>
    </div>
    <div style={{ marginTop: 10 }}><Rows key={f} t={t} rows={shown} id={r => r.kw} first={{ label: t.kw, cell: r => <><b dir="auto">{r.kw}</b><div>{r.url ? <a className="ltr" href={(r.status === 'draft' ? '/drafts' : '') + r.url} target="_blank" rel="noopener noreferrer">{r.url}</a> : null}{r.status !== 'live' && <span className="chip draft" style={{ marginInlineStart: r.url ? 8 : 0 }}>{r.status === 'draft' ? t.draft : t.noPage}</span>}</div>{r.note && <small>{en ? r.noteEn : r.note}</small>}</> }}
      cols={[...(any ? [{ k: 'impressions', label: t.impressions, get: r => r.g?.impressions ?? null, cell: r => num(r.g?.impressions) }, { k: 'position', label: t.position, low: true, get: r => r.g?.position ?? null, cell: r => (r.g ? <Pos r={r.g} t={t}/> : '—') }] : []),
        { k: 'pr', label: t.pr, low: true, get: r => rank[r.pr] ?? 9, cell: r => t.prio[r.pr] || r.pr }, { k: 'conv', label: t.conv, get: r => cv[r.conv] || 0, cell: r => t.cv[r.conv] || r.conv }]}/></div>
  </>
}

export function AiAnswers({ list, note, when, lang }) {
  const t = TX[lang === 'en' ? 'en' : 'he']
  const done = list.filter(x => x.run), S = x => x.run.summary || {}
  const no = done.filter(x => !S(x).mentioned), yes = done.filter(x => S(x).mentioned), wait = list.filter(x => !x.run)
  const who = useMemo(() => { const m = new Map(); for (const x of done) for (const d of new Set(S(x).competitors || [])) m.set(d, (m.get(d) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]).slice(0, 9) }, [list])   // eslint-disable-line react-hooks/exhaustive-deps
  const one = x => <details key={x.id} className="issue"><summary><span style={{ flex: 1, minWidth: 0, fontSize: 14.5 }}>{x.q}</span>{S(x).cited && <span className="chip ok">{t.cited}</span>}<BIcon name="chevronDown" size={16}/></summary>
    {(S(x).competitors || []).length ? <div className="fix"><b>{t.here}:</b> <span className="ltr">{S(x).competitors.join(', ')}</span></div> : null}
    {S(x).answer ? <div className="fix" style={{ whiteSpace: 'pre-wrap' }}><b>{t.answer}:</b> {S(x).answer}</div> : null}
    <div className="muted" style={{ fontSize: 12.5 }}>{when(x.run.at, lang)}</div></details>
  const group = (title, rows, draw) => (rows.length ? <><h4 className="ls-g">{title}<span>{rows.length}</span></h4>{rows.map(draw)}</> : null)
  return <>
    {done.length ? <div className="so-figs sm">
      <div className="so-fig"><b>{yes.length}</b><span>{t.yes}</span><small>{t.m(done.length)}</small></div>
      <div className="so-fig"><b>{done.filter(x => S(x).cited).length}</b><span>{t.cited}</span><small>{t.m(done.length)}</small></div>
    </div> : <div className="so-none">{t.noRuns}</div>}
    <details className="issue" style={{ marginTop: 10 }}><summary><span style={{ flex: 1, color: 'var(--au-text2)' }}>{t.how}</span><BIcon name="chevronDown" size={16}/></summary><div className="fix">{note}</div></details>
    {who.length > 0 && <><h4 className="ls-g">{t.who}</h4><div className="ls-who">{who.map(([d, n]) => <div key={d} className="gsc-line"><bdi dir="ltr">{d}</bdi><span className="num muted" style={{ fontSize: 13 }}>{t.whoS(n)}</span></div>)}</div></>}
    {group(t.no, no, one)}{group(t.yes, yes, one)}
    {group(t.wait, wait, x => <div key={x.id} className="gsc-line"><span>{x.q}</span></div>)}
  </>
}
