// The pipeline stages, drawn the same way everywhere (2026-12-17 — the office: "the stages must be identical on desktop and
// on a phone, clearer, and changeable from the chats"). Two groups, in the board's order:
//   · the sales process (new → contacted → discovery → meeting → negotiating → won), numbered, the steps already passed marked;
//   · other statuses (partnerships, no answer, not relevant, back in a few months).
// StagePicker = every stage on screen (the lead card's header); StageList = the same groups as a menu (the chats' stage pill,
// the chat list's stage chip, the inbox). The layout follows the space it has (a container query), not the device, so a phone and
// a narrow desktop window show the very same grid.
import { useEffect } from 'react'
import { PIPELINE, stageLabel } from './lib/pipelineStages.js'

export const FLOW_IDS = ['new', 'contacted', 'discovery', 'meeting', 'negotiating', 'won']
export const OTHER_IDS = ['partner', 'lost', 'irrelevant', 'nurture']

/** The stages with the office's names: [{ id, color, name, flow, n }] — the board's own list wins when given (its names are already applied) */
export function stageItems(stageLabels = {}, lang = 'he', stages = null) {
  const own = Array.isArray(stages) && stages.length ? stages : null
  const name = st => {
    const o = own?.find(x => x.id === st.id)
    if (o) return (lang === 'en' ? o.en : o.label) || stageLabel(st, lang, stageLabels)
    return stageLabel(st, lang, stageLabels)
  }
  return PIPELINE.map(st => {
    const i = FLOW_IDS.indexOf(st.id)
    const o = own?.find(x => x.id === st.id)
    return { id: st.id, color: o?.color || st.color, name: name(st), flow: i >= 0, n: i + 1 }
  })
}

const TX = {
  he: { flow: 'תהליך המכירה', other: 'סטטוס אחר', stage: 'שלב בפייפליין', passed: 'עבר' },
  en: { flow: 'Sales process', other: 'Other status', stage: 'Pipeline stage', passed: 'Passed' },
}

export const STAGE_CSS = `
.stp{container-type:inline-size;width:100%;margin-top:10px;display:flex;flex-direction:column;gap:8px}
.stp-flow{display:flex;gap:4px}
.stp-flow>.stp-btn{flex:1 1 auto;justify-content:flex-start}
.stp-other{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.stp-k{font-size:11px;font-weight:600;color:var(--au-text3);margin-inline-end:2px;white-space:nowrap}
.stp-btn{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;gap:7px;min-height:36px;padding:6px 10px;border-radius:10px;
  border:1px solid var(--au-line,rgba(46,40,32,.12));background:var(--au-card-solid,var(--au-s2,#fff));color:var(--au-text2);font-family:inherit;
  font-size:12.5px;font-weight:500;line-height:1.25;transition:background .12s,border-color .12s,color .12s;min-width:0}
.stp-btn:hover{border-color:color-mix(in srgb,var(--sc) 55%,transparent);color:var(--au-text)}
.stp-btn:focus-visible{outline:2px solid var(--sc);outline-offset:2px}
.stp-btn .stp-n{flex:none;width:20px;height:20px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;
  background:color-mix(in srgb,var(--sc) 14%,transparent);color:var(--sc)}
.stp-btn .stp-dot{flex:none;width:8px;height:8px;border-radius:50%;background:var(--sc)}
.stp-btn .stp-t{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.stp-btn.done{background:color-mix(in srgb,var(--sc) 7%,var(--au-card-solid,#fff));border-color:color-mix(in srgb,var(--sc) 22%,transparent);color:var(--au-text)}
.stp-btn.done .stp-n{background:var(--sc);color:#fff}
.stp-btn[aria-checked=true]{background:var(--sc);border-color:var(--sc);color:#fff;font-weight:700;cursor:default;box-shadow:0 2px 8px color-mix(in srgb,var(--sc) 30%,transparent)}
.stp-btn[aria-checked=true] .stp-n{background:#fff;color:var(--sc)}
.stp-btn[aria-checked=true] .stp-dot{background:#fff}
.stp-other .stp-btn{min-height:32px;padding:4px 11px;border-radius:999px}
@container (max-width:620px){
  .stp-flow{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}
  /* the other statuses: one row of pills that scrolls sideways (they used to take two rows of big buttons) */
  .stp-other{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin-inline:-2px;padding:2px}
  .stp-other::-webkit-scrollbar{display:none}
  .stp-other>*{flex:none}
  .stp-btn{min-height:40px}
  .stp-other .stp-btn{min-height:34px}
  .stp-flow .stp-btn .stp-t{white-space:normal;overflow:visible}
}
@container (max-width:420px){
  .stp-flow{gap:5px}
  .stp-flow .stp-btn{padding:6px 7px;gap:5px;font-size:12px}
}
/* a short window (a laptop at 1366 × 620): the same grid, slimmer, so the card keeps room for the conversation */
@media (max-height:780px){
  .stp{margin-top:6px;gap:5px}
  .stp-btn{min-height:30px;padding:3px 8px;font-size:12px}
  .stp-btn .stp-n{width:18px;height:18px;font-size:10.5px}
  .stp-other .stp-btn{min-height:26px;padding:2px 10px}
}
/* the menu (chats, inbox) */
.stl{display:flex;flex-direction:column;gap:1px;font-family:inherit}
.stl-h{font-size:11px;font-weight:700;color:var(--au-text3);padding:8px 10px 4px;letter-spacing:.01em}
.stl-h:first-child{padding-top:4px}
.stl-o{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;gap:10px;min-height:40px;padding:6px 10px;border-radius:9px;font-size:13.5px;font-weight:500;color:inherit}
.stl-o:hover,.stl-o:focus-visible{background:rgba(var(--brand-rgb,63,78,176),.08)}
.stl-o .stp-n{flex:none;width:22px;height:22px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:11.5px;font-weight:700;
  background:color-mix(in srgb,var(--sc) 14%,transparent);color:var(--sc)}
.stl-o.done .stp-n{background:var(--sc);color:#fff}
.stl-o .stp-dot{flex:none;width:10px;height:10px;border-radius:50%;background:var(--sc);margin-inline:6px}
.stl-o[aria-selected=true]{background:color-mix(in srgb,var(--sc) 13%,transparent);font-weight:700}
.stl-o .stl-ck{margin-inline-start:auto;color:var(--sc);font-weight:800}

/* the stage chip in a chat row: 22 px to the eye, 28 px for a finger */
@media (pointer:coarse){.stg-chipbtn{height:28px!important;min-height:28px!important;padding:0 10px!important}}
`
let cssIn = false
export function useStageCss() {
  useEffect(() => {
    if (cssIn || typeof document === 'undefined') return
    cssIn = true
    const el = document.createElement('style'); el.id = 'stp-css'; el.textContent = STAGE_CSS; document.head.appendChild(el)
  }, [])
}

/** Every stage on screen, as one group of radios. current = stage id; onPick(id) */
export function StagePicker({ current = 'new', onPick, lang = 'he', stageLabels = {}, stages = null }) {
  useStageCss()
  const t = TX[lang === 'en' ? 'en' : 'he']
  const items = stageItems(stageLabels, lang, stages)
  const cur = items.find(s => s.id === current) || items[0]
  const flow = items.filter(s => s.flow), other = items.filter(s => !s.flow)
  const btn = (s, extra = '') => {
    const on = s.id === cur.id
    const done = cur.flow && s.flow && s.n < cur.n
    return (
      <button key={s.id} type="button" role="radio" aria-checked={on} className={`stp-btn${done ? ' done' : ''}${extra}`} style={{ '--sc': s.color }}
        title={done ? `${s.name} · ${t.passed}` : s.name} onClick={() => !on && onPick?.(s.id)}>
        {s.flow ? <span className="stp-n" aria-hidden="true">{done ? '✓' : s.n}</span> : <span className="stp-dot" aria-hidden="true"/>}
        <span className="stp-t">{s.name}</span>
      </button>
    )
  }
  return (
    <div className="stp" role="radiogroup" aria-label={t.stage}>
      <div className="stp-flow" role="group" aria-label={t.flow}>{flow.map(s => btn(s))}</div>
      <div className="stp-other" role="group" aria-label={t.other}><span className="stp-k">{t.other}:</span>{other.map(s => btn(s))}</div>
    </div>
  )
}

/** The same stages as a menu's options (role="listbox" on the container is the caller's) */
export function StageList({ current = '', onPick, lang = 'he', stageLabels = {} }) {
  useStageCss()
  const t = TX[lang === 'en' ? 'en' : 'he']
  const items = stageItems(stageLabels, lang)
  const cur = items.find(s => s.id === current) || null
  const opt = s => {
    const on = cur?.id === s.id
    const done = cur?.flow && s.flow && s.n < cur.n
    return (
      <button key={s.id} type="button" role="option" aria-selected={on} className={`stl-o${done ? ' done' : ''}`} style={{ '--sc': s.color }} onClick={() => onPick?.(s.id, on)}>
        {s.flow ? <span className="stp-n" aria-hidden="true">{done ? '✓' : s.n}</span> : <span className="stp-dot" aria-hidden="true"/>}
        <span>{s.name}</span>{on && <span className="stl-ck" aria-hidden="true">✓</span>}
      </button>
    )
  }
  return (
    <div className="stl">
      <div className="stl-h">{t.flow}</div>
      {items.filter(s => s.flow).map(opt)}
      <div className="stl-h">{t.other}</div>
      {items.filter(s => !s.flow).map(opt)}
    </div>
  )
}
