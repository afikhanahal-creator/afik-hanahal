// "SEO וחשיפה" → "אינדוקס": every address of the site with Google's own answer about it (lib/index-status.js), and the addresses to
// ask Google for today, in order of worth. Google takes "Request indexing" only by hand, about ten a day, so the button opens that
// very address in Search Console and remembers it was asked. Lives inside SeoTab's .seo styles.
import { useEffect, useMemo, useState } from 'react'
import { GROUPS, inspectLink } from '../lib/index-status.js'

const A_DAY = 10, AGAIN = 14 * 864e5
const TX = {
  he: {
    allN: n => `להציג את כל ה-${n}`, loading: 'טוען…', err: 'לא נטען', inIdx: 'באינדקס של גוגל', out: 'לא באינדקס', unk: 'עוד לא נבדקו', total: 'עמודים באתר', sm: 'מפת האתר', smOk: 'נמסרה לגוגל', smNo: 'עוד לא נמסרה',
    today: 'לבקש מגוגל היום', todayNote: 'גוגל מקבל בקשת אינדוקס רק ידנית, כ-10 כתובות ביום. הכפתור פותח את הכתובת ב-Search Console, ושם לוחצים "בקשה להוספה לאינדקס". העמודים שמביאים פניות מופיעים ראשונים.',
    home: 'עמוד הבית', open: 'בקשה בגוגל', done: 'אין כרגע כתובות לבקש. כל העמודים באינדקס או שכבר ביקשתם אותם.', asked: 'ביקשתם', all: 'הכול', check: 'בדיקה עכשיו', checking: n => `בודק… נשארו ${n}`, last: 'בדיקה אחרונה',
    connect: 'חיבור Search Console', need: 'כדי לדעת בוודאות אילו עמודים באינדקס צריך לחבר את Search Console. עד אז אפשר לבקש אינדוקס לעמודים לפי הסדר שכאן.', page: 'עמוד', state: 'מצב בגוגל', crawl: 'נסרק', what: 'מה עושים', never: 'לא נבדק', shows: 'גוגל מציג',
    why: { no_access: 'Search Console לא מחובר.', expired: 'החיבור ל-Search Console פג.', api_off: 'ה-Search Console API לא מופעל בפרויקט של Google.', no_site: 'האתר לא רשום בחשבון שחובר.', login_error: 'Google לא אישר את החיבור כרגע.' }, stop: 'גוגל עצר את הבדיקה להיום, ההמשך מחר.',
  },
  en: {
    allN: n => `Show all ${n}`, loading: 'Loading…', err: 'Could not load', inIdx: 'In Google\'s index', out: 'Not indexed', unk: 'Not checked yet', total: 'Pages on the site', sm: 'Sitemap', smOk: 'handed to Google', smNo: 'not handed over yet',
    today: 'Ask Google today', todayNote: 'Google takes indexing requests only by hand, about 10 addresses a day. The button opens the address in Search Console; press "Request indexing" there. Pages that bring inquiries come first.',
    home: 'Home page', open: 'Ask Google', done: 'Nothing to ask for right now: every page is indexed or already requested.', asked: 'Requested', all: 'All', check: 'Check now', checking: n => `Checking… ${n} left`, last: 'Last check',
    connect: 'Connect Search Console', need: 'To know for certain which pages are indexed, connect Search Console. Until then you can request indexing in the order shown here.', page: 'Page', state: 'State at Google', crawl: 'Crawled', what: 'What to do', never: 'Not checked', shows: 'Google shows',
    why: { no_access: 'Search Console is not connected.', expired: 'The Search Console connection expired.', api_off: 'The Search Console API is off in the Google project.', no_site: 'The site is not in the connected account.', login_error: 'Google did not accept the connection just now.' }, stop: 'Google stopped the check for today; it continues tomorrow.',
  },
}
const day = (iso, en) => (iso ? new Date(iso).toLocaleDateString(en ? 'en-GB' : 'he-IL', { day: 'numeric', month: 'short', timeZone: 'Asia/Jerusalem' }) : '')
const rel = u => { const p = String(u).replace(/^https?:\/\/[^/]+/, '') || '/'; try { return decodeURI(p) } catch { return p } }

export default function SeoIndex({ lang = 'he', api, onConnect }) {
  const en = lang === 'en', t = TX[en ? 'en' : 'he']
  const [d, setD] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(null), [why, setWhy] = useState(''), [f, setF] = useState('all'), [all, setAll] = useState(false)
  const load = () => api('seo-index').then(x => setD({ ...x, rows: x.rows || [], counts: x.counts || { total: 0, checked: 0, in: 0 } }), e => setErr(e.message))
  useEffect(() => { load() }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  const post = body => api('seo-index', { method: 'POST', body: JSON.stringify(body) })
  const check = async () => {
    setWhy(''); setErr(''); setBusy('…')
    try {
      for (let k = 0; k < 10; k++) {
        const r = await post({ run: true })
        if (r.setup) { setWhy(t.why[r.setup.why] || t.why.no_access); break }
        if (r.error) { setErr(r.error); break }
        if (r.stop) { setWhy(t.stop); break }
        setBusy(r.left); await load()
        if (!r.left || !r.checked) break
      }
    } catch (e) { setErr(e.message) }
    setBusy(null)
  }
  const ask = r => { const at = new Date().toISOString(); setD(x => ({ ...x, rows: x.rows.map(y => (y.u === r.u ? { ...y, asked: at } : y)) })); post({ asked: r.u }).catch(e => setErr(e.message)) }
  const rows = d?.rows || [], c = d?.counts || {}
  const today = useMemo(() => {
    const fresh = r => r.asked && Date.now() - Date.parse(r.asked) < AGAIN
    return rows.filter(r => !fresh(r) && (!r.g || GROUPS[r.g]?.ask)).slice(0, A_DAY)
  }, [rows])
  const kinds = useMemo(() => { const m = new Map(); for (const r of rows) m.set(r.g || 'none', (m.get(r.g || 'none') || 0) + 1); return [...m] }, [rows])
  if (!d) return <div className="muted" role="status">{err ? `${t.err}: ${err}` : t.loading}</div>
  const name = g => (g === 'none' ? t.never : GROUPS[g]?.[en ? 'en' : 'he'] || g)
  const shown = rows.filter(r => f === 'all' || (r.g || 'none') === f)
  return <>
    <div className="kpis">
      <div className="kpi"><span>{t.total}</span><b>{c.total}</b></div>
      <div className="kpi"><span>{t.inIdx}</span><b>{c.checked ? c.in : '—'}</b></div>
      <div className="kpi"><span>{t.out}</span><b>{c.checked ? c.checked - c.in : '—'}</b></div>
      <div className="kpi"><span>{t.unk}</span><b>{c.total - c.checked}</b></div>
    </div>
    <div className="bar">
      <span className="muted" style={{ fontSize: 12.5 }}>{d.at ? `${t.last}: ${day(d.at, en)}. ` : ''}{t.sm}: {d.sitemap?.ok ? `${t.smOk} (${day(d.sitemap.at, en)})` : t.smNo}</span>
      <button type="button" className="btn" disabled={busy != null} onClick={check}>{busy != null ? t.checking(busy) : t.check}</button>
    </div>
    {err && <div className="note" role="alert">{t.err}: {err}</div>}
    {(why || !c.checked) && <div className="note" role="status" style={{ display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}><span style={{ flex: '1 1 260px' }}>{why ? `${why} ` : ''}{!c.checked ? t.need : ''}</span>{why !== t.stop && <button type="button" className="btn pri" onClick={onConnect}>{t.connect}</button>}</div>}

    <div className="card"><h3>{t.today}</h3>
      <p className="muted" style={{ margin: '0 0 8px', fontSize: 13, lineHeight: 1.6 }}>{t.todayNote}</p>
      {!today.length ? <div className="muted">{t.done}</div> : today.map(r => <div key={r.u} className="gsc-line" style={{ alignItems: 'center' }}>
        <div>{rel(r.u) === '/' ? t.home : <bdi dir="ltr">{rel(r.u)}</bdi>}{r.g && <span className="gsc-pg">{name(r.g)}</span>}</div>
        <a className="btn" style={{ flex: 'none', textDecoration: 'none' }} href={inspectLink(r.u, d.site)} target="_blank" rel="noopener noreferrer" onClick={() => ask(r)}>{t.open}</a>
      </div>)}
    </div>

    <div className="card">
      <div className="seg" style={{ marginBottom: 10 }}>{[['all', rows.length], ...kinds].map(([k, n]) => <button key={k} type="button" aria-pressed={f === k} onClick={() => { setF(k); setAll(false) }}>{k === 'all' ? t.all : name(k)}<span className="n">{n}</span></button>)}</div>
      {(all ? shown : shown.slice(0, 30)).map(r => { const g = GROUPS[r.g]; return <div key={r.u} className="gsc-line">
        <div><a href={r.u} target="_blank" rel="noopener noreferrer"><bdi dir="ltr">{rel(r.u)}</bdi></a>
          {(g?.fix || r.canon || r.asked) && <span className="gsc-pg">{[en ? g?.fixEn : g?.fix, r.canon && `${t.shows}: ${rel(r.canon)}`, r.asked && `${t.asked} ${day(r.asked, en)}`].filter(Boolean).join('. ')}</span>}</div>
        <span style={{ flex: 'none', textAlign: 'end' }}><span className={`chip ${g?.tone || ''}`} title={r.c || undefined}>{name(r.g || 'none')}</span>{r.crawl && <span className="gsc-pg">{t.crawl} {day(r.crawl, en)}</span>}</span>
      </div> })}
      {!all && shown.length > 30 && <button type="button" className="btn ls-more" onClick={() => setAll(true)}>{t.allN(shown.length)}</button>}
    </div>
  </>
}
