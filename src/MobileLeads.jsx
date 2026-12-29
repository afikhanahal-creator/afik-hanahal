// The leads on a phone: one flat list, a lead per row (who, project, stage, the last word, how long ago), a call in one tap, and the rest
// of the actions behind a swipe or the ⋯ button — so a screen shows seven leads, not one and a half. LeadsBoard.jsx owns the data,
// the filters and every window; this is only how a phone draws them. Admin tokens only, RTL first.
import { memo, useEffect, useRef, useState } from 'react'
import WaFace from './WaFace.jsx'
import WaitingChip from './WaitingChip.jsx'
import { BIcon } from './brandIcons.jsx'
import { leadProject, prettyLeadText } from './lib/leadFields.js'
import { asNotes } from './lib/leadNotes.js'
import { describeDue, dueIso, openFollowUps } from '../lib/follow-up.js'

const L = (lang, he, en) => (lang === 'en' ? en : he)
export const ML_CSS = `
.ml-top{flex:none;background:var(--au-pop);border-bottom:1px solid var(--au-line);padding:10px 12px 0;display:flex;flex-direction:column;gap:10px}
.ml-r{display:flex;align-items:center;gap:8px;min-width:0}
.ml-search{flex:1;min-width:0;height:44px;display:flex;align-items:center;gap:8px;padding:0 12px;border-radius:12px;background:rgba(var(--ov),.05);border:1px solid transparent;color:var(--au-text3)}
.ml-search:focus-within{background:var(--au-pop);border-color:var(--au-brand);color:var(--au-brand-text)}
.ml-search input{flex:1;min-width:0;border:none!important;background:none!important;outline:none!important;box-shadow:none!important;padding:0!important;height:42px;font:inherit;font-size:16px;color:var(--au-text)}
.ml-search input::-webkit-search-cancel-button{display:none}
.ml-ib{flex:none;min-width:0;min-height:0;width:44px;height:44px;padding:0;border:none;border-radius:12px;background:rgba(var(--ov),.05);color:var(--au-text2);display:inline-flex;align-items:center;justify-content:center;cursor:pointer}
.ml-ib:disabled{opacity:.5}
.ml-seg{display:grid;grid-template-columns:repeat(3,1fr);padding:3px;border-radius:11px;background:rgba(var(--ov),.06)}
.ml-seg button{min-width:0;min-height:0;height:36px;padding:0 4px;border:none;border-radius:9px;background:none;color:var(--au-text2);font:inherit;font-size:13.5px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap}
.ml-seg button[aria-selected=true]{background:var(--au-card-solid,var(--au-pop));color:var(--au-text);box-shadow:0 1px 3px rgba(0,0,0,.12)}
.ml-seg em{font-style:normal;font-size:11px;font-weight:700;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:rgba(var(--brand-rgb),.14);color:var(--au-brand-text);display:inline-flex;align-items:center;justify-content:center}
.ml-seg em.late{background:rgba(180,69,63,.14);color:var(--au-red-text)}
.ml-filter{margin:0 -12px;padding:0 12px 10px;gap:8px}
.ml-proj{flex:none;max-width:46%}
.ml-proj .lp-bar,.ml-proj .lp-bar-row{padding:0!important;margin:0!important;border:none!important;background:none!important;min-width:0;overflow:visible!important;flex-wrap:nowrap}
.ml-proj .lp-tab,.ml-proj .lp-bar-sep,.ml-proj .lp-bar-btn,.ml-proj .lp-sum,.ml-proj .lp-dd-lbl small,.ml-proj .lp-dd-btn em{display:none!important}
.ml-proj .lp-dd-btn{height:36px!important;min-height:0;padding:0 10px!important;border-radius:999px!important;max-width:100%;min-width:0;gap:6px;font-size:13px}
.ml-proj .lp-dd-lbl{min-width:0}.ml-proj .lp-dd-lbl bdi{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:block;font-size:13px}
.ml-chips{flex:1;min-width:0;display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin-inline-end:-12px;padding-inline-end:12px}
.ml-chips::-webkit-scrollbar{display:none}
.ml-chip{flex:none;min-width:0;min-height:0;height:36px;padding:0 12px;border-radius:999px;border:1px solid var(--au-line2,var(--au-line));background:transparent;color:var(--au-text2);font:inherit;font-size:13px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
.ml-chip i{width:8px;height:8px;border-radius:50%;background:var(--c)}
.ml-chip span{font-size:12px;font-weight:600;color:var(--au-text3);font-feature-settings:'tnum'}
.ml-chip[aria-pressed=true]{background:rgba(var(--brand-rgb),.12);border-color:rgba(var(--brand-rgb),.45);color:var(--au-brand-text)}
.ml-chip[aria-pressed=true] span{color:inherit}
.ml-list{list-style:none;margin:0;padding:0;background:var(--au-pop)}
.ml-row{position:relative;overflow:hidden;border-bottom:1px solid var(--au-line);content-visibility:auto;contain-intrinsic-size:auto 84px}
.ml-in{position:relative;z-index:1;display:flex;align-items:center;gap:12px;min-height:76px;padding:10px 12px 10px 8px;background:var(--au-pop);touch-action:pan-y;cursor:pointer;transition:transform .24s var(--ease-out,cubic-bezier(.23,1,.32,1))}
[dir=ltr] .ml-in{padding:10px 8px 10px 12px}
.ml-row.drag .ml-in{transition:none}
.ml-row:not(.open):not(.drag) .ml-in:active{background:rgba(var(--ov),.03)}
[dir=rtl] .ml-n b{text-align:right}
.ml-n b:focus-visible{outline:2px solid var(--au-brand);outline-offset:2px;border-radius:4px}
.ml-face{width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:600;background:rgba(var(--brand-rgb),.12);color:var(--au-brand-text)}
.ml-t{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.ml-n{display:flex;align-items:baseline;gap:8px;min-width:0}
.ml-n b{flex:1;min-width:0;min-height:0!important;font-size:15.5px;font-weight:600;line-height:1.3;color:var(--au-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ml-n time{flex:none;font-size:12px;color:var(--au-text3);font-feature-settings:'tnum'}
.ml-s{display:flex;align-items:center;gap:6px;min-width:0;font-size:13px;line-height:1.35;color:var(--au-text2)}
.ml-s>i{flex:none;width:8px;height:8px;border-radius:50%;background:var(--c)}
.ml-s>span{flex:none}
.ml-s>bdi{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ml-s .dot{flex:none;opacity:.5}
.ml-l{font-size:12.5px;line-height:1.4;color:var(--au-text3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ml-x{display:flex;align-items:center;gap:6px;min-width:0;flex-wrap:wrap}
.ml-due{display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:600;color:var(--au-amber-text)}
.ml-due.late{color:var(--au-red-text)}
.ml-e{flex:none;display:flex;align-items:center}
.ml-call{flex:none;width:42px;height:42px;min-height:0;min-width:0;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;color:var(--au-brand-text);background:rgba(var(--brand-rgb),.1)}
.ml-more{flex:none;width:34px;height:44px;min-height:0;min-width:0;padding:0;border:none;background:none;color:var(--au-text3);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;border-radius:10px}
.ml-tray{position:absolute;inset-block:0;inset-inline-end:0;display:flex;visibility:hidden}
.ml-row.open .ml-tray,.ml-row.drag .ml-tray{visibility:visible}
.ml-tray button{min-width:0;min-height:0;width:68px;padding:0 2px;border:none;border-radius:0;color:#fff;font:inherit;font-size:12px;font-weight:600;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px}
.ml-tray .wa{background:#2B7D56}.ml-tray .su{background:var(--au-brand)}.ml-tray .st{background:#80613A}.ml-tray .de{background:#A83E38}
.ml-none{padding:56px 28px;text-align:center;color:var(--au-text2);font-size:14px;line-height:1.6}
.ml-none b{display:block;font-size:17px;color:var(--au-text);margin-bottom:4px}
.ml-foot{padding:16px 12px 28px;text-align:center;font-size:12.5px;color:var(--au-text3)}
@media (prefers-reduced-motion:reduce){.ml-in{transition:none}}
`

/** "עכשיו" · "5 דק׳" · "3 שע׳" · "אתמול" · "24.12" */
export function shortAgo(at, now = Date.now(), lang = 'he') {
  const t = typeof at === 'number' ? at : Date.parse(at || '')
  if (!Number.isFinite(t) || !t) return ''
  const m = Math.max(0, Math.round((now - t) / 60e3)), d = new Date(t), y = new Date(now); y.setDate(y.getDate() - 1)
  if (m < 2) return L(lang, 'עכשיו', 'now')
  if (m < 60) return L(lang, `${m} דק׳`, `${m} min`)
  if (d.toDateString() === new Date(now).toDateString()) return L(lang, `${Math.round(m / 60)} שע׳`, `${Math.round(m / 60)} h`)
  if (d.toDateString() === y.toDateString()) return L(lang, 'אתמול', 'Yesterday')
  return `${d.getDate()}.${d.getMonth() + 1}${d.getFullYear() !== new Date(now).getFullYear() ? `.${String(d.getFullYear()).slice(2)}` : ''}`
}

const TRAY = 68 * 4
let closeOther = null   // one open tray at a time

const Row = memo(function Row({ lead, stage, lang, now, onOpen, onStage, onChat, onSummary, onDelete }) {
  const [open, setOpen] = useState(false), [x, setX] = useState(null)
  const g = useRef(null), moved = useRef(false)
  const rtl = lang !== 'en', sign = rtl ? 1 : -1
  const close = useRef(() => setOpen(false)).current
  const toggle = v => { if (v) { if (closeOther && closeOther !== close) closeOther(); closeOther = close } else if (closeOther === close) closeOther = null; setOpen(v) }
  useEffect(() => () => { if (closeOther === close) closeOther = null }, [close])
  const down = e => { if (e.pointerType === 'mouse' && e.button) return; g.current = { x: e.clientX, y: e.clientY, from: open ? TRAY : 0, on: false, id: e.pointerId, t: e.timeStamp }; moved.current = false }
  const move = e => {
    const s = g.current; if (!s || s.id !== e.pointerId) return
    const dx = (e.clientX - s.x) * sign, dy = Math.abs(e.clientY - s.y)
    if (!s.on) { if (Math.abs(dx) < 9 || Math.abs(dx) < dy) { if (dy > 12) g.current = null; return } s.on = true; moved.current = true; try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* the pointer is gone */ } }
    const v = s.from + dx
    setX(v < 0 ? 0 : v > TRAY ? TRAY + (v - TRAY) * .2 : v)   // past the end it resists
  }
  const up = e => {
    const s = g.current; g.current = null
    if (!s?.on) return
    const dx = (e.clientX - s.x) * sign, v = dx / Math.max(1, e.timeStamp - s.t)
    toggle(Math.abs(v) > .35 ? v > 0 : s.from + dx > TRAY / 2); setX(null)
  }
  const click = e => {
    if (moved.current) { moved.current = false; return }
    if (open) { toggle(false); return }
    if (!e.target.closest('button,a')) onOpen(lead)
  }
  const act = f => () => { toggle(false); f(lead) }
  const last = asNotes(lead.notes).sort((a, b) => (b.ts || 0) - (a.ts || 0))[0]
  const proj = leadProject(lead) || (lead.source === 'website' ? L(lang, 'מהאתר', 'Website') : '')
  const next = openFollowUps(lead.tasks).map(t => dueIso(t.due)).sort()[0]
  const late = next && Date.parse(next) < now - 10 * 60e3, word = last?.text || (lead.msg ? prettyLeadText(lead.msg, lang) : '')
  const name = lead.name || L(lang, 'ליד בלי שם', 'No name')
  const px = x ?? (open ? TRAY : 0)
  return (
    <li className={`ml-row${open ? ' open' : ''}${x != null ? ' drag' : ''}`} style={{ '--c': stage.color }}>
      <div className="ml-tray" aria-hidden={!open}>
        {onChat && lead.phone && <button type="button" className="wa" tabIndex={open ? 0 : -1} onClick={act(onChat)}><BIcon name="chat" size={20}/>{L(lang, 'וואטסאפ', 'WhatsApp')}</button>}
        <button type="button" className="su" tabIndex={open ? 0 : -1} onClick={act(onSummary)}><BIcon name="note" size={20}/>{L(lang, 'סיכום', 'Summary')}</button>
        <button type="button" className="st" tabIndex={open ? 0 : -1} onClick={act(onStage)}><BIcon name="flag" size={20}/>{L(lang, 'שלב', 'Stage')}</button>
        <button type="button" className="de" tabIndex={open ? 0 : -1} onClick={act(l => onDelete(l.id))}><BIcon name="trash" size={20}/>{L(lang, 'מחיקה', 'Delete')}</button>
      </div>
      <div className="ml-in" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { g.current = null; setX(null) }} onClick={click}
        style={px ? { transform: `translateX(${px * sign}px)` } : undefined}>
        <WaFace phone={lead.phone} lead={lead} name={name} size={44} lang={lang} zoom={false}><span className="ml-face">{name.trim().charAt(0)}</span></WaFace>
        <div className="ml-t">
          <div className="ml-n"><b role="button" tabIndex={0} dir="auto" aria-label={L(lang, `כרטיס הליד של ${name}`, `Lead card: ${name}`)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(lead) } }}>{name}</b><time>{shortAgo(lead.ts || lead.created_at, now, lang)}</time></div>
          <div className="ml-s"><i aria-hidden="true"/><span>{L(lang, stage.label, stage.en)}</span>{proj && <><span className="dot" aria-hidden="true">·</span><bdi>{proj}</bdi></>}</div>
          {word && <div className="ml-l" dir="auto">{word}</div>}
          <div className="ml-x">
            <WaitingChip phone={lead.phone} lang={lang} onOpen={onChat ? () => onChat(lead) : undefined}/>
            {next && <span className={`ml-due${late ? ' late' : ''}`}><BIcon name="bell" size={13}/>{describeDue(next, { now, lang })}</span>}
          </div>
        </div>
        <div className="ml-e">
          {lead.phone && <a className="ml-call" href={`tel:${lead.phone}`} aria-label={L(lang, `התקשרות ל${name}`, `Call ${name}`)}><BIcon name="phone" size={19}/></a>}
          <button type="button" className="ml-more" aria-expanded={open} aria-label={L(lang, `פעולות על ${name}`, `Actions for ${name}`)} onClick={e => { e.stopPropagation(); if (!moved.current) toggle(!open); moved.current = false }}><BIcon name="more" size={18}/></button>
        </div>
      </div>
    </li>
  )
})

export function MobileLeadList({ leads, stages, lang, onOpen, onStage, onChat, onSummary, onDelete, step = 60 }) {
  // stable handlers, so a row draws again only when its own lead changes
  const h = useRef({}); h.current = { onOpen, onStage, onChat, onSummary, onDelete }
  const [fn] = useState(() => ({ open: l => h.current.onOpen(l), stage: l => h.current.onStage(l), chat: l => h.current.onChat(l), sum: l => h.current.onSummary(l), del: id => h.current.onDelete(id) }))
  const [now, setNow] = useState(Date.now), [n, setN] = useState(step), end = useRef(null)
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 60e3); return () => clearInterval(t) }, [])
  const more = n < leads.length
  useEffect(() => {
    if (!more || !end.current) return
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) setN(x => x + step) }, { rootMargin: '600px' })
    io.observe(end.current); return () => io.disconnect()
  }, [more, n, step])
  return <>
    <ul className="ml-list">{leads.slice(0, n).map(l => <Row key={l.id} lead={l} stage={stages.find(s => s.id === (l.leadStatus || 'new')) || stages[0]} lang={lang} now={now}
      onOpen={fn.open} onStage={fn.stage} onChat={onChat ? fn.chat : undefined} onSummary={fn.sum} onDelete={fn.del}/>)}</ul>
    <div ref={end} className="ml-foot">{!more && leads.length > 7 ? L(lang, `${leads.length} לידים`, `${leads.length} leads`) : ''}</div>
  </>
}
