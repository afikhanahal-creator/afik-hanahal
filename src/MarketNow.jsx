// "מרקטפלייס" → "מה עולה ומתי", the first tab (2026-12-23 — the office: "easy to understand which properties we publish, which goes up and
// when; show the photos and our personal items"). Top to bottom: one sentence, the coming uploads as photos in their order, every property as one
// row (its photos, on air since when, going up when, one action), and the personal items. Rules: lib/market-lineup.js. The windows it opens
// (an ad, an edit, a schedule) are MarketAds' own, which renders this view.
import { useMemo, useState } from 'react'
import { BIcon } from './brandIcons.jsx'
import { STATE } from '../lib/market-now.js'
import { lineup, upcoming, personalItems } from '../lib/market-lineup.js'
import { dayWord } from './MarketPilot.jsx'

const TZ = { timeZone: 'Asia/Jerusalem' }
const dayKey = t => new Intl.DateTimeFormat('en-CA', TZ).format(new Date(t))
const clock = iso => new Date(iso).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', ...TZ })
const short = k => (k ? k.split('-').reverse().map(Number).slice(0, 2).join('.') : '')
const ago = k => { const n = Math.max(0, Math.round((Date.parse(dayKey(Date.now())) - Date.parse(k)) / 864e5)); return n === 0 ? 'היום' : n === 1 ? 'אתמול' : `לפני ${n} ימים` }
const money = n => (n > 1 ? `₪${Number(n).toLocaleString('he-IL')}` : 'בלי מחיר')
const pic = (u, w, h) => (/wsrv|property-media\/market\//.test(u) ? u : `https://wsrv.nl/?url=${encodeURIComponent(u)}&w=${w}&h=${h}&fit=cover&output=webp`)
const DOES = { publish: 'מודעה חדשה', repost: 'העלאה מחדש', renew: 'חידוש המודעה' }
const at = x => (x.running ? 'עולה עכשיו' : x.at ? `${dayWord(dayKey(x.at))}, ${clock(x.at)}` : 'בביקור הבא של המחשב')
// the time a person chose, when the queue can't keep it (2026-12-29 — the office moved an upload to 17:00 three times and the screen kept
// showing tomorrow 08:00: the day's cap of uploads was already used). It says what was asked and why it moved, never silently.
const asked = x => { const d = Date.parse(x.job?.due || 0), t = Date.parse(x.at || 0); return !x.running && d > Date.now() - 60e3 && t - d > 45 * 60e3 ? `ביקשתם ${dayWord(dayKey(d))}, ${clock(new Date(d).toISOString())}. נדחה כי באותו יום כבר מלאה המכסה (עד 3 העלאות ביום, שעה בין שתיים)` : '' }
const SHOW = [['all', 'כל הנכסים', () => true], ['next', 'עולים בקרוב', r => !!r.next], ['air', 'באוויר', r => r.onAir], ['off', 'לא באוויר', r => !r.onAir]]

export const NOW_CSS = `
.mn{display:flex;flex-direction:column;gap:32px;padding-bottom:80px}.mn button,.mn summary{font-family:inherit}.mn h3{margin:0;font-size:18px;font-weight:700;text-wrap:balance}
.mn-top{display:flex;gap:12px 20px;align-items:center;flex-wrap:wrap}.mn-top .mk-btn{margin-inline-start:auto}.mn-top p{margin:0;flex:1 1 320px;font-size:17px;line-height:1.55;color:var(--au-text);max-width:70ch}
.mn-sec{display:flex;flex-direction:column;gap:12px}.mn-sh{display:flex;gap:8px 14px;align-items:baseline;flex-wrap:wrap}.mn-sh small{font-size:13px;color:var(--au-text2)}.mn-sh .end{margin-inline-start:auto}
.mn-link{border:0;background:none;padding:0;min-height:32px;color:var(--au-brand-text);font-size:13.5px;font-weight:600;cursor:pointer;text-decoration:underline;text-underline-offset:4px}
.mn-up{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(212px,1fr));gap:20px 16px}
.mn-up li{display:flex;flex-direction:column;gap:8px;min-width:0}.mn-when{font-size:15px;font-weight:700;color:var(--au-text);font-variant-numeric:tabular-nums}.mn-when.run{color:var(--au-amber-text)}
.mn-ph{position:relative;display:block;width:100%;padding:0;border:0;border-radius:12px;overflow:hidden;background:rgba(var(--ov),.07);cursor:pointer;color:var(--au-text3)}.mn-ph img{display:block;width:100%;height:100%;object-fit:cover}
.mn-up .mn-ph,.mn-it .mn-ph{aspect-ratio:4/3}.mn-ph .none{display:flex;align-items:center;justify-content:center;width:100%;height:100%}
.mn-ph:focus-visible,.mn-link:focus-visible,.mn summary:focus-visible{outline:2px solid var(--au-brand);outline-offset:2px}
.mn-t{display:flex;flex-direction:column;gap:2px;min-width:0}.mn-t b{font-size:14.5px;line-height:1.35;overflow-wrap:anywhere}.mn-t span{font-size:13px;color:var(--au-text2)}
.mn-seg{display:flex;gap:6px;flex-wrap:wrap}.mn-seg button{display:inline-flex;align-items:center;gap:7px;min-height:36px;padding:0 13px;border:1px solid var(--au-line2);border-radius:999px;background:transparent;color:var(--au-text);font-size:13.5px;font-weight:600;cursor:pointer}.mn-seg button[aria-pressed=true]{background:var(--au-brand);border-color:transparent;color:#fff}.mn-seg b{font-variant-numeric:tabular-nums;font-weight:700}
.mn-tbl{border:1px solid var(--au-line);border-radius:14px;background:var(--au-s1);overflow:hidden}
.mn-r{display:grid;grid-template-columns:240px minmax(0,1.5fr) minmax(0,1fr) minmax(0,1.2fr) 148px;gap:18px;align-items:center;padding:12px 16px;border-top:1px solid var(--au-line)}.mn-r:first-child{border-top:0}
.mn-r.head{padding-block:9px;font-size:12.5px;font-weight:600;color:var(--au-text2);background:rgba(var(--ov),.03)}
.mn-ps{display:grid;grid-template-columns:104px 60px 60px;gap:6px;align-items:stretch}.mn-ps>*{height:78px}.mn-ps .s{position:relative;border-radius:9px;overflow:hidden;background:rgba(var(--ov),.07)}.mn-ps .s img{display:block;width:100%;height:100%;object-fit:cover}.mn-ps .s em{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(15,16,28,.58);color:#fff;font-style:normal;font-size:13px;font-weight:700}
.mn-c{display:flex;flex-direction:column;gap:3px;min-width:0;font-size:14px;color:var(--au-text)}.mn-c b{font-weight:700}.mn-c small{font-size:13px;color:var(--au-text2);line-height:1.45}.mn-c .big{font-size:15px;font-variant-numeric:tabular-nums}.mn-c .lbl{display:none}
.mn-st{display:inline-flex;align-items:center;gap:7px;font-weight:600}.mn-st i{width:9px;height:9px;border-radius:50%;flex:none;background:var(--au-text3)}.mn-st i.green{background:#2F8A5F}.mn-st i.amber{background:#C08A2E}.mn-st i.red{background:#B4453F}
.mn-no{color:var(--au-text2)}.mn-warn{color:var(--au-amber-text);font-weight:700}
.mn-r .mk-btn{justify-content:center;width:100%}
.mn-its{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:20px 16px}.mn-it{display:flex;flex-direction:column;gap:8px;min-width:0}
.mn-asked{display:block;margin-top:4px;color:var(--au-amber-text);font-size:12.5px;line-height:1.45}.mn details[open] summary svg{transform:rotate(180deg)}.mn details summary{display:inline-flex;align-items:center;gap:7px;min-height:40px;cursor:pointer;font-size:14px;font-weight:600;color:var(--au-text)}.mn details .mn-its{grid-template-columns:repeat(auto-fill,minmax(132px,1fr));margin-top:8px}.mn details .mn-t b{font-size:13px;font-weight:600}
.mn-empty{margin:0;padding:18px 0;font-size:14px;color:var(--au-text2);line-height:1.6;max-width:65ch}
@media(max-width:1240px){.mn-r{grid-template-columns:104px minmax(0,1.4fr) minmax(0,1fr) minmax(0,1.1fr) 132px;gap:14px}.mn-ps{grid-template-columns:104px}.mn-ps .s{display:none}}
@media(max-width:760px){.mn{gap:28px}.mn-top p{font-size:16px}.mn-top .mk-btn{margin-inline-start:0;min-height:44px}.mn-up,.mn-its{grid-template-columns:repeat(2,minmax(0,1fr));gap:18px 12px}.mn details .mn-its{grid-template-columns:repeat(3,minmax(0,1fr));gap:14px 10px}
.mn-r.head{display:none}.mn-r{grid-template-columns:104px minmax(0,1fr);gap:10px 12px;padding:14px 12px}.mn-r .mn-c.air,.mn-r .mn-c.nx{grid-column:1/-1;display:grid;grid-template-columns:104px minmax(0,1fr);gap:0 12px}.mn-c .lbl{display:block;grid-row:1/9;font-size:13px;color:var(--au-text2)}.mn-c.air>:not(.lbl),.mn-c.nx>:not(.lbl){grid-column:2}.mn-r .mk-btn{grid-column:1/-1;min-height:44px}}
`

const Photo = ({ src, w, h, label, onClick }) => <button type="button" className="mn-ph" onClick={onClick} aria-label={label}>{src ? <img src={pic(src, w, h)} alt="" loading="lazy"/> : <span className="none"><BIcon name="image" size={24}/></span>}</button>

export default function MarketNow({ d, cards, order, jobs, name, upOf, stopped, can, off, lock, whyOf, onOpen, onEdit, onDate, onWrite, onNew, onView, notes, dialogs }) {
  const [show, setShow] = useState('all')
  const rows = useMemo(() => lineup({ cards, order, jobs, upOf }), [cards, order, jobs, upOf])
  const ups = useMemo(() => upcoming({ order, properties: d.properties, listings: d.listings }), [order, d])
  const own = useMemo(() => personalItems({ listings: d.listings, order }), [d, order])
  const cardOf = x => cards.find(c => c.own?.id === x.job.id) || cards.find(c => c.p.id === x.job.pid)
  const air = rows.filter(r => r.onAir).length, first = ups[0], rest = order.filter(x => x.job.status !== 'approval').length - ups.length
  const title = x => name(x.p) || x.l?.title || x.job.title || 'פריט אישי'
  const openUp = x => { const c = cardOf(x); if (c) onOpen(c.id); else onView(x.job.pid ? 'plan' : 'personal') }
  const list = rows.filter(SHOW.find(s => s[0] === show)[2])

  const next = r => r.next ? <><b className="big">{at(r.next)}</b><small>{DOES[r.next.job.kind]}{r.other ? `, ועוד ${r.other === 1 ? 'פעולה אחת' : `${r.other} פעולות`} בתור` : ''}</small>{asked(r.next) && <small className="mn-asked">{asked(r.next)}</small>}</>
    : r.ask ? <><span className="mn-warn">מחכה להחלטה שלכם</span><small>ההעלאה נעצרה באמצע</small></>
    : !r.p.onMarket ? <span className="mn-no">הנכס לא בשיווק</span> : <span className="mn-no">לא מתוזמן</span>
  const act = r => {
    if (r.next) return ['publish', 'repost'].includes(r.next.job.kind) && r.next.job.status === 'waiting' && onEdit ? <button type="button" className="mk-btn" onClick={() => onEdit(r.next.job)} aria-label={`עריכה ומועד: ${name(r.p)}`}><BIcon name="pencil" size={15}/> עריכה ומועד</button> : <button type="button" className="mk-btn" onClick={() => onOpen(r.card.id)}>פתיחה</button>
    if (r.ask) return <button type="button" className="mk-btn pri" onClick={() => onOpen(r.card.id)} aria-label={`לבדיקה: ${name(r.p)}`}>לבדיקה</button>
    if (!r.p.onMarket) return <button type="button" className="mk-btn" onClick={() => onOpen(r.card.id)}>פתיחה</button>
    if (!r.ads) { const no = whyOf('publish', r.card); return <button type="button" className="mk-btn pri" disabled={off || !!no} title={no || lock} onClick={() => onWrite(r.card)} aria-label={`יצירת מודעה: ${name(r.p)}`}><BIcon name="upload" size={15}/> יצירת מודעה</button> }
    const no = whyOf('repost', r.card)
    return no ? <button type="button" className="mk-btn" onClick={() => onOpen(r.card.id)} title={no} aria-label={`פתיחה: ${name(r.p)}`}>פתיחה</button> : <button type="button" className="mk-btn" disabled={off} title={lock} onClick={() => onDate(r.card)} aria-label={`תזמון: ${name(r.p)}`}><BIcon name="calendar" size={15}/> תזמון</button>
  }
  const item = x => { const { l } = x, live = l.status === 'active'; return <li key={x.ref} className="mn-it">
    <Photo src={l.thumb} w={360} h={270} label={`לניהול הפריט: ${l.title}`} onClick={() => onView('personal')}/>
    <div className="mn-t"><b dir="auto" style={{ textAlign: 'right' }}>{l.title}</b><span>{money(l.price)}</span>
      <span className="mn-st" style={{ fontWeight: 500 }}><i className={live ? 'green' : 'amber'}/>{live ? 'באוויר' : 'בהמתנה'}{l.listedAt ? ` מאז ${short(l.listedAt)}` : ''}</span>
      {x.next && <span><b>{at(x.next)}</b> {DOES.renew}</span>}</div></li> }

  return <div className="mn"><style>{NOW_CSS}</style>
    <div className="mn-sec"><div className="mn-top"><p>{air === 1 ? 'נכס אחד באוויר עכשיו' : `${air} נכסים באוויר עכשיו`}. {stopped ? 'הכול עצור, ולכן שום דבר לא יעלה עד שתמשיכו.' : first ? <>{first.running ? 'עולה עכשיו' : 'הבא לעלות'}: <b>{title(first)}</b>{first.running ? '' : <>, <b>{at(first)}</b></>}.</> : 'שום דבר לא מתוזמן לעלות.'}</p>
      {can && <button type="button" className="mk-btn pri" disabled={off} onClick={onNew}><BIcon name="plus" size={16}/> מודעה חדשה</button>}</div>
    {notes}</div>

    <section className="mn-sec" aria-labelledby="mn-up"><div className="mn-sh"><h3 id="mn-up">מה עולה בקרוב</h3>{!!ups.length && <small>לפי הסדר. השעות משוערות, וזה קורה כשמחשב המשרד דולק ו-Chrome פתוח</small>}<button type="button" className="mn-link end" onClick={() => onView('plan')}>{rest > 0 ? `לוח הזמנים, עם עוד ${rest === 1 ? 'פעולה אחת' : `${rest} פעולות`}` : 'לוח הזמנים'}</button></div>
      {!ups.length ? <p className="mn-empty">אין כרגע מודעות בתור. לוחצים "תזמון" ליד נכס ברשימה למטה, ובוחרים יום ושעה.</p>
        : <ol className="mn-up">{ups.map(x => <li key={x.job.id}><span className={`mn-when${x.running ? ' run' : ''}`}>{at(x)}</span>
          <Photo src={x.photo} w={480} h={360} label={`פתיחת המודעה: ${title(x)}`} onClick={() => openUp(x)}/>
          <div className="mn-t"><b dir="auto" style={{ textAlign: 'right' }}>{title(x)}</b><span>{DOES[x.job.kind]}{x.photos > 1 ? `, ${x.photos} תמונות` : ''}</span></div></li>)}</ol>}
    </section>

    <section className="mn-sec" aria-labelledby="mn-all"><div className="mn-sh"><h3 id="mn-all">הנכסים שאנחנו מפרסמים</h3></div>
      <div className="mn-seg" role="group" aria-label="אילו נכסים להציג">{SHOW.map(([k, he, fn]) => <button type="button" key={k} aria-pressed={show === k} onClick={() => setShow(k)}>{he} <b>{rows.filter(fn).length}</b></button>)}</div>
      {!list.length ? <p className="mn-empty">{show === 'next' ? 'אף נכס לא מתוזמן כרגע.' : show === 'off' ? 'כל הנכסים באוויר.' : show === 'air' ? 'אין כרגע נכסים באוויר.' : 'אין נכסים בשיווק. נכס מופיע כאן אחרי שמפרסמים אותו באתר.'}</p> : <div className="mn-tbl">
        <div className="mn-r head" aria-hidden="true"><span>תמונות</span><span>נכס</span><span>באוויר</span><span>עולה בפעם הבאה</span><span/></div>
        {list.map(r => { const im = r.p.images?.length ? r.p.images : [r.p.image || r.card.l?.thumb].filter(Boolean), st = STATE[r.state] || STATE.none; return <article className="mn-r" key={r.id} aria-label={name(r.p)}>
          <div className="mn-ps"><Photo src={im[0]} w={208} h={156} label={`כל התמונות והפרטים: ${name(r.p)}`} onClick={() => onOpen(r.card.id)}/>{im.slice(1, 3).map((u, i) => <span className="s" key={u}><img src={pic(u, 120, 156)} alt="" loading="lazy"/>{i === 1 && im.length > 3 && <em><bdi dir="ltr">+{im.length - 3}</bdi></em>}</span>)}</div>
          <div className="mn-c"><b style={{ fontSize: 15 }}>{name(r.p)}</b><small>{[r.p.rent ? 'להשכרה' : 'למכירה', r.p.type, r.p.price > 1 && money(r.p.price)].filter(Boolean).join(' · ')}</small></div>
          <div className="mn-c air"><span className="lbl">באוויר</span><span className="mn-st"><i className={st.tone}/>{r.onAir ? 'באוויר' : r.ads ? st.he : 'לא באוויר'}</span>{r.up && <small>עלתה {ago(r.up)}, {short(r.up)}</small>}{r.ads > 1 && <small>{r.ads} מודעות פתוחות</small>}</div>
          <div className="mn-c nx"><span className="lbl">הפעם הבאה</span>{next(r)}</div>
          {act(r)}</article> })}</div>}
    </section>

    {!!(own.open.length || own.closed.length) && <section className="mn-sec" aria-labelledby="mn-own"><div className="mn-sh"><h3 id="mn-own">הפריטים האישיים שלנו</h3><small>לא נכללים בנתוני הנדל"ן</small><button type="button" className="mn-link end" onClick={() => onView('personal')}>ניהול והקפצה</button></div>
      {own.open.length ? <ul className="mn-its">{own.open.map(item)}</ul> : <p className="mn-empty">אין כרגע פריטים אישיים באוויר.</p>}
      {!!own.closed.length && <details><summary><BIcon name="chevronDown" size={16}/> כבר נמכרו או נסגרו ({own.closed.length})</summary><ul className="mn-its">{own.closed.map(({ l, ref }) => <li key={ref} className="mn-it"><Photo src={l.thumb} w={264} h={198} label={`לניהול הפריט: ${l.title}`} onClick={() => onView('personal')}/><div className="mn-t"><b dir="auto" style={{ textAlign: 'right' }}>{l.title}</b><span>{money(l.price)}</span></div></li>)}</ul></details>}
    </section>}
    {dialogs}
  </div>
}
