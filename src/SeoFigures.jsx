// The figures of "SEO וחשיפה": each is pressed to read what it says, and one explanation is always open under the row, so no number
// stands without words. The words are lib/seo-explain.js. Figures: items = [{ id, v, show, label, prev, was, of, lower }]
import { useId, useState } from 'react'
import { BIcon } from './brandIcons.jsx'
import { explain } from '../lib/seo-explain.js'

const TX = {
  he: { was: v => `היה ${v}`, what: 'מה זה', read: 'מה המספר אומר', next: 'מה מזיז אותו', hint: 'לחיצה על מספר מסבירה אותו', good: 'טוב', mid: 'יש לאן לעלות', low: 'דורש עבודה' },
  en: { was: v => `was ${v}`, what: 'What it is', read: 'What it says', next: 'What moves it', hint: 'Press a number to read what it means', good: 'Good', mid: 'Room to grow', low: 'Needs work' },
}
export const FIGURES_CSS = `
.seo .fg{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:6px}
.seo .fg>button{min-width:0;min-height:0;padding:10px 12px;border:1px solid transparent;border-radius:12px;background:none;color:inherit;font:inherit;text-align:start;cursor:pointer}
.seo .fg>button b{display:block;font-size:28px;line-height:1.15;font-weight:700;font-variant-numeric:tabular-nums}.seo .fg.sm>button b{font-size:23px}
.seo .fg>button span{display:block;font-size:13px;color:var(--au-text2);line-height:1.35}.seo .fg>button small{display:block;font-size:12.5px;color:var(--au-text3);margin-top:1px}
.seo .fg>button small.up{color:var(--au-green-text)}.seo .fg>button small.down{color:var(--au-amber-text)}
.seo .fg>button[aria-pressed=true]{background:rgba(var(--brand-rgb),.07);border-color:rgba(var(--brand-rgb),.24)}
.seo .fg>button:focus-visible{outline:2px solid var(--au-brand);outline-offset:1px}
@media(hover:hover) and (pointer:fine){.seo .fg>button:hover:not([aria-pressed=true]){background:rgba(var(--ov),.04)}}
.seo .fx{margin-top:10px;padding:12px 14px;border-radius:12px;background:rgba(var(--ov),.04);font-size:13.5px;line-height:1.6;color:var(--au-text2)}
.seo .fx p{margin:0;max-width:72ch}.seo .fx p+p{margin-top:6px}.seo .fx b{color:var(--au-text);font-weight:600}.seo .fx .read{color:var(--au-text)}
.seo .fx-h{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center;margin-bottom:4px}.seo .fx-h strong{font-size:14px;color:var(--au-text)}
.seo .fx-h i{font-style:normal;font-size:12.5px;font-weight:600}.seo .fx-h i.good{color:var(--au-green-text)}.seo .fx-h i.mid{color:var(--au-amber-text)}.seo .fx-h i.low{color:var(--au-red-text)}
@media(max-width:640px){.seo .fg{grid-template-columns:repeat(2,minmax(0,1fr))}.seo .fg>button{padding:9px 10px}.seo .fg>button b{font-size:25px}}
`
const num = n => (n == null ? '—' : Number(n).toLocaleString('he-IL'))

export default function Figures({ items, lang = 'he', small = false, start = 0, onPick }) {
  const t = TX[lang === 'en' ? 'en' : 'he'], id = useId()
  const [at, setAt] = useState(items[start]?.id)
  const on = items.find(i => i.id === at) || items[0], e = on && explain(on.id, { v: on.v ?? null, prev: on.prev ?? null, of: on.of ?? null }, lang)
  return <div>
    <div className={`fg${small ? ' sm' : ''}`} role="group" aria-label={t.hint}>{items.map(i => {
      const d = i.prev == null || i.v == null || i.prev === i.v ? '' : (i.lower ? i.v < i.prev : i.v > i.prev) ? 'up' : 'down'
      return <button key={i.id} type="button" aria-pressed={i === on} aria-controls={id} onClick={() => { setAt(i.id); onPick?.(i.id) }}>
        <b><bdi>{i.show ?? num(i.v)}</bdi></b><span>{i.label}</span>{i.prev != null && <small className={d}>{t.was(i.was ?? num(i.prev))}</small>}</button> })}</div>
    {e && <div className="fx" id={id} aria-live="polite">
      <div className="fx-h"><strong>{on.label}</strong>{e.tone && <i className={e.tone}>{t[e.tone]}</i>}</div>
      <p>{e.what}</p>{e.read && <p className="read">{e.read}</p>}{e.next && <p>{e.next}</p>}
    </div>}
  </div>
}
/** How to read a table: the same words, folded */
export function Legend({ title, ids, labels, lang }) {
  return <details className="issue"><summary><span style={{ flex: 1, color: 'var(--au-text2)' }}>{title}</span><BIcon name="chevronDown" size={16}/></summary>
    {ids.map(k => <div key={k} className="fix"><b>{labels[k]}:</b> {explain(k, { v: null }, lang).what}</div>)}</details>
}
