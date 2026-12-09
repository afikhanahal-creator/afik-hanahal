// A picture per project (2026-12-09 — the office: "the template about Henrietta Szold goes with its own picture, not
// Zerubavel's"): one template, a different picture for each project's leads. `images` { "<project>": url } and the project the
// main picture belongs to (`imageProject`, '' = every lead). The rule that picks the picture for a lead is
// lib/automations-shared.js templateImage(tpl, lead). Used by the templates tab's editor and the chat's quick editor.
import { useEffect, useRef, useState } from 'react'
import TemplateImageField from './TemplateImageField.jsx'
import { Icon } from './uiIcons.jsx'
import { useProjects } from './lib/projectsStore.js'

const TR = {
  he: { owner: 'התמונה הראשית נשלחת ל', all: 'כל הלידים', only: p => `רק ללידים של ${p}`, title: 'תמונה אחרת לכל פרויקט', add: '+ תמונה לפרויקט', project: 'פרויקט',
    pick: 'שם הפרויקט (כמו שהוא מופיע אצל הליד)', remove: 'הסרה', imgFor: p => `התמונה ל${p || 'פרויקט'}`,
    hint: 'ליד מפרויקט שיש לו תמונה כאן מקבל את התמונה שלו. כשהתמונה הראשית שייכת לפרויקט, ליד מפרויקט אחר בלי תמונה משלו מקבל את ההודעה בלי תמונה — אף פעם לא תמונה של פרויקט אחר.' },
  en: { owner: 'The main picture goes to', all: 'every lead', only: p => `only the leads of ${p}`, title: 'A different picture per project', add: '+ Picture for a project', project: 'Project',
    pick: 'Project name (as on the lead)', remove: 'Remove', imgFor: p => `Picture for ${p || 'the project'}`,
    hint: 'A lead of a project listed here gets its own picture. When the main picture belongs to a project, a lead of another project with no picture of its own gets the text only — never another project\'s picture.' },
}
const rowsOf = m => Object.entries(m || {}).map(([p, u], i) => ({ k: `r${i}`, p, u }))
const mapOf = rows => { const o = {}; for (const r of rows) { const p = r.p.replace(/\s+/g, ' ').trim(); if (p && r.u) o[p] = r.u } return o }

export default function TemplateProjectImages({ image = '', images = {}, imageProject = '', onChange, projects = [], lang = 'he', pal = {}, compact = false }) {
  const t = TR[lang] || TR.he
  const P = { text: 'var(--au-text)', sub: 'var(--au-text3)', line: 'rgba(var(--ink),.14)', bg: 'rgba(var(--ov),.03)', accent: 'var(--au-brand-text)', ...pal }
  const [rows, setRows] = useState(() => rowsOf(images))
  const seq = useRef(rows.length)
  const sent = useRef(JSON.stringify(images || {}))
  // a new template opened in the same editor → its own rows
  useEffect(() => { const j = JSON.stringify(images || {}); if (j !== sent.current) { sent.current = j; setRows(rowsOf(images)) } }, [images])
  const push = (next, owner = imageProject) => { setRows(next); const m = mapOf(next); sent.current = JSON.stringify(m); onChange?.({ images: m, imageProject: owner }) }
  // the office's projects (the leads board's list) first, then the ones the templates / leads already name
  const office = useProjects()
  const officeNames = (Array.isArray(office) ? office : office?.list || []).filter(x => x && x.status !== 'archived').map(x => x.name)
  const names = [...new Set([...officeNames, ...projects.map(x => (typeof x === 'string' ? x : x?.name)), ...(imageProject ? [imageProject] : [])].map(x => String(x || '').trim()).filter(Boolean))]
  const listId = useRef(`tpi-${Math.random().toString(36).slice(2, 8)}`).current
  const field = { width: '100%', boxSizing: 'border-box', height: 36, borderRadius: 8, border: `1px solid ${P.line}`, background: P.bg, color: P.text, padding: '0 10px', fontSize: 13.5, fontFamily: 'inherit' }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }} data-tpl-project-images>
      <datalist id={listId}>{names.map(n => <option key={n} value={n}/>)}</datalist>
      {image && (
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 12.5, color: P.sub, fontWeight: 600 }}>{t.owner}
          <select value={imageProject} onChange={e => push(rows, e.target.value)} style={{ ...field, width: 'auto', minWidth: 180, flex: '1 1 180px', height: 34 }} aria-label={t.owner}>
            <option value="">{t.all}</option>
            {names.map(n => <option key={n} value={n}>{t.only(n)}</option>)}
          </select>
        </label>
      )}
      <div style={{ fontSize: 12, fontWeight: 700, color: P.sub, display: 'flex', alignItems: 'center', gap: 6 }}><Icon name="layers" size={14}/>{t.title}</div>
      {rows.map(r => (
        <div key={r.k} style={{ border: `1px solid ${P.line}`, borderRadius: 12, padding: 10, display: 'flex', flexDirection: 'column', gap: 8, background: P.bg }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input list={listId} value={r.p} placeholder={t.pick} aria-label={t.project} dir="auto" style={field}
              onChange={e => push(rows.map(x => (x.k === r.k ? { ...x, p: e.target.value } : x)))}/>
            <button type="button" onClick={() => push(rows.filter(x => x.k !== r.k))} aria-label={`${t.remove} ${r.p}`} title={t.remove}
              style={{ flex: 'none', width: 34, height: 34, borderRadius: 8, border: `1px solid ${P.line}`, background: 'transparent', color: P.sub, cursor: 'pointer', display: 'grid', placeItems: 'center', minHeight: 0, padding: 0 }}><Icon name="x" size={14}/></button>
          </div>
          <TemplateImageField value={r.u} onChange={u => push(rows.map(x => (x.k === r.k ? { ...x, u: u || '' } : x)))} lang={lang} pal={pal} compact={compact} label={t.imgFor(r.p.trim())}/>
        </div>
      ))}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <button type="button" onClick={() => { seq.current++; setRows([...rows, { k: `n${seq.current}`, p: '', u: '' }]) }}
          style={{ border: `1px dashed ${P.line}`, background: 'transparent', color: P.accent, borderRadius: 8, padding: '6px 12px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', minHeight: 0 }}>{t.add}</button>
      </div>
      {(rows.length > 0 || imageProject) && <div style={{ fontSize: 11.5, color: P.sub, lineHeight: 1.5 }}>{t.hint}</div>}
    </div>
  )
}
