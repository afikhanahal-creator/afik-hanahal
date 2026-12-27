// A lead that comes from a project's own landing page belongs to that project from its first second (2026-12-21 — the office:
// "everyone who leaves details on the new Havatzelet HaSharon landing page goes into the CRM, under a new project 'חבצלת השרון גוש
// 605', with the names updated in WhatsApp and in the system"). A site form lead used to keep only its listing title ("מגרש 605,
// חבצלת השרון") and no project, so the board, the chats and the office phone's contacts never named it.
//
// SOURCE_PROJECTS says which leads belong to which project: the form's `source`, a booking made from the page (`/book?ref=…`), or
// the page address in the lead's origin. Pure rules (tested in lib/source-project.test.mjs) + the pass over the leads table
// (`assignSourceProjects`, any supabase-js–like client).
import { sameProject } from './automations-shared.js'
import { cleanProjects, newProject, NONE } from './projects.js'
import { nameWithProject } from './wa-intel.js'

export const SOURCE_PROJECTS = [
  {
    key: 'p605',
    name: 'חבצלת השרון - מגרש 605',   // the office's name since 2026-12-27; before that "חבצלת השרון גוש 605" (an alias now)
    town: 'נתניה',
    sources: ['page_project_605'],
    pages: ['/605-havatzelet-hasharon-netanya'],
    // what earlier leads / campaigns called it: the page's listing title and the short forms people use
    // "חבצלת השרון" alone is what shortCampaign() leaves of a Meta campaign with the project's name
    aliases: ['חבצלת השרון גוש 605', 'חבצלת השרון', 'מגרש 605, חבצלת השרון', 'מגרש 605', 'חבצלת השרון 605', 'חבצלת השרון מגרש 605', 'מגרש 605 חבצלת השרון', 'פרויקט 605', 'חבצלת 605'],
    // words a person writes about it — the page's WhatsApp button sends "שלום, הגעתי דרך הפרוייקט של חבצלת השרון מגרש 605, …".
    // "חבצלת" alone is a street in many towns, so it needs "השרון" or the plot's number.
    phrases: [/חבצלת\s*ה?שרון/, /(?:מגרש|גוש|פרו?ייקט|פרויקט)\s*605/, /havatzelet/i, /plot\s*605/i, /605-havatzelet/i],
  },
  {
    // 2026-12-21: the landing page of the planned medical center at Jabotinsky and Derech Ramatayim, Hod HaSharon
    key: 'isaacson',
    name: 'מרכז רפואי איזקסון',
    town: 'הוד השרון',
    sources: ['page_project_isaacson'],
    pages: ['/isaacson-medical-center-hod-hasharon'],
    aliases: ['מרכז רפואי איזקסון, הוד השרון', 'מרכז רפואי איזקסון הוד השרון', 'מתחם איזקסון'],
  },
]

const crmOf = l => (l?.crm_data && typeof l.crm_data === 'object' ? l.crm_data : {})
const low = s => String(s || '').trim().toLowerCase()
const names = spec => [spec.name, ...spec.aliases]

/** The SOURCE_PROJECTS entry a lead belongs to by where it came from, or null */
export function specFor(lead, specs = SOURCE_PROJECTS) {
  const c = crmOf(lead), o = c.origin && typeof c.origin === 'object' ? c.origin : {}
  const src = low(lead?.source || c.source), ref = low(o.ref || c.booking?.ref)
  const page = low(o.page).split(/[?#]/)[0].replace(/\/en(\/|$)/, '/')
  return specs.find(s =>
    s.sources.includes(src) || (ref && s.sources.includes(ref)) || s.pages.some(p => page === p || page.startsWith(p + '/'))) || null
}

/** The SOURCE_PROJECTS entry a person's own words name (a WhatsApp message), or null */
export function specForText(text, specs = SOURCE_PROJECTS) {
  const t = String(text || '')
  return t ? specs.find(s => (s.phrases || []).some(re => re.test(t))) || null : null
}

/** The stored project for a spec: its name or one of its aliases, as the name or an alias of a stored project */
export function projectForSpec(spec, projects = []) {
  const want = names(spec)
  return (projects || []).find(p => want.some(n => sameProject(p.name, n) || (p.aliases || []).some(a => sameProject(a, n)))) || null
}

/**
 * Every spec has a project → { projects, changed, created: [names], renamed: [{ from, to }] }. A missing project is made; an existing
 * one gets the spec's aliases it lacks. `rename: true` (the one-time run the office asked for) also gives it the spec's name, the
 * old name kept as an alias — never on the automatic passes, so a project the office renames later stays renamed.
 */
export function ensureSourceProjects(projects = [], { rename = false, now = Date.now(), specs = SOURCE_PROJECTS } = {}) {
  let list = cleanProjects(projects)
  const out = { changed: false, created: [], renamed: [] }
  for (const spec of specs) {
    const p = projectForSpec(spec, list)
    if (!p) {
      const np = newProject({ name: spec.name, town: spec.town, aliases: spec.aliases }, list, now)
      list = [...list, np]
      out.created.push(np.name); out.changed = true
      continue
    }
    let next = { ...p, aliases: [...p.aliases] }
    if (rename && !sameProject(p.name, spec.name) && !list.some(x => x.id !== p.id && sameProject(x.name, spec.name))) {
      next.aliases.push(p.name); next.name = spec.name
      out.renamed.push({ from: p.name, to: spec.name })
    }
    for (const a of spec.aliases) if (!sameProject(next.name, a) && !next.aliases.some(x => sameProject(x, a))) next.aliases.push(a)
    if (!next.town && spec.town) next.town = spec.town
    next = cleanProjects([next])[0] || p
    if (JSON.stringify(next) !== JSON.stringify(p)) { list = list.map(x => (x.id === p.id ? next : x)); out.changed = true }
  }
  return { projects: list, ...out }
}

/** The name with the project: "דנה כהן · חבצלת השרון גוש 605"; a suffix that is another name of the same project is replaced */
export function nameForProject(name, project) {
  const n = String(name || '').replace(/\s+/g, ' ').trim()
  if (!n || !project) return n
  const i = n.lastIndexOf(' · ')
  if (i > 0) {
    const tail = n.slice(i + 3)
    const same = sameProject(tail, project.name) || (project.aliases || []).some(a => sameProject(a, tail))
    return same ? `${n.slice(0, i)} · ${project.name}` : n
  }
  return nameWithProject(n, project.name)
}

/**
 * What to change on one lead → null (nothing / not ours to touch) or { projectId, projectName, name }
 *   a lead the office took out of every project (`__none`) or put in another project by hand is left alone
 */
export function sourcePatch(lead, projects = [], { projectInName = true, specs = SOURCE_PROJECTS } = {}) {
  const spec = specFor(lead, specs)
  if (!spec) return null
  const p = projectForSpec(spec, projects)
  if (!p) return null
  const c = crmOf(lead)
  if (c.projectId === NONE) return null
  if (c.projectId && c.projectId !== p.id && (projects || []).some(x => x.id === c.projectId)) return null
  const name0 = String(lead.name || '').replace(/\s+/g, ' ').trim()
  const name = projectInName && name0 && !/[A-Za-z]/.test(name0) && !/^[+\d\s()-]+$/.test(name0) ? nameForProject(name0, p) : name0
  if (c.projectId === p.id && c.projectName === p.name && name === name0) return null
  return { projectId: p.id, projectName: p.name, name }
}

/** After a project got a new name: a lead already in it (from WhatsApp, by hand …) follows — its project's name and its own suffix — or null */
export function renamePatch(lead, projects = []) {
  const c = crmOf(lead), p = c.projectId && (projects || []).find(x => x.id === c.projectId)
  if (!p) return null
  const name0 = String(lead.name || '').replace(/\s+/g, ' ').trim(), name = / · /.test(name0) ? nameForProject(name0, p) : name0
  return c.projectName === p.name && name === name0 ? null : { projectId: p.id, projectName: p.name, name }
}

/** The templates follow a renamed project: their group, their picture per project and the project's own welcome → { cfg, changed } */
export function renameInTemplates(cfg = {}, project) {
  const old = s => !!s && !sameProject(s, project.name) && (project.aliases || []).some(a => sameProject(a, s))
  const keys = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [old(k) ? project.name : k, v]))
  let changed = 0
  const templates = Object.fromEntries(Object.entries(cfg.templates || {}).map(([id, t]) => {
    if (!t || typeof t !== 'object') return [id, t]
    const n = { ...t, ...(old(t.project) ? { project: project.name } : {}), ...(old(t.imageProject) ? { imageProject: project.name } : {}), ...(t.images && Object.keys(t.images).some(old) ? { images: keys(t.images) } : {}) }
    if (JSON.stringify(n) !== JSON.stringify(t)) changed++
    return [id, n]
  }))
  const w = cfg.rules?.welcome, by = w?.byProject
  const rules = by && Object.keys(by).some(old) ? { ...cfg.rules, welcome: { ...w, byProject: keys(by) } } : cfg.rules
  if (rules !== cfg.rules) changed++
  return changed ? { cfg: { ...cfg, templates, ...(rules ? { rules } : {}) }, changed } : { cfg, changed: 0 }
}

/** A row about to be inserted → the same row in its project (crm_data and name), when it belongs to one */
export function withSourceProject(row, projects = [], opts = {}) {
  const pt = sourcePatch(row, projects, opts)
  if (!pt) return row
  return { ...row, name: pt.name || row.name, crm_data: { ...crmOf(row), projectId: pt.projectId, projectName: pt.projectName } }
}

/**
 * The pass over the leads table: the projects made / named first, then every matching lead put in its project with its name.
 * { hours } = leads changed in the last N hours (the automatic passes), { all: true } = every lead. Counts only in the answer.
 */
export async function assignSourceProjects(client, { hours = 72, all = false, dry = false, rename = false, projectInName = true, max = 3000, now = Date.now() } = {}) {
  if (!client) return { skipped: 'no client' }
  const out = { leads: 0, matched: 0, assigned: 0, renamed: 0, already: 0, manual: 0, created: [], projectRenamed: [], ids: [] }
  const { data: st } = await client.from('app_settings').select('value').eq('key', 'lead_projects').maybeSingle()
  const ens = ensureSourceProjects(st?.value || [], { rename, now })
  out.created = ens.created; out.projectRenamed = ens.renamed
  if (ens.changed && !dry) {
    const { error } = await client.from('app_settings').upsert({ key: 'lead_projects', value: ens.projects })
    if (error) return { ...out, error: error.message }
  }
  const projects = ens.projects
  // the one-time run also takes the leads already in one of these projects to its new name; the automatic passes never do
  const ours = new Set(rename ? SOURCE_PROJECTS.map(s => projectForSpec(s, projects)?.id).filter(Boolean) : [])
  const patchOf = l => (specFor(l) ? sourcePatch(l, projects, { projectInName }) : renamePatch(l, projects))
  for (let from = 0; from < max; from += 1000) {
    let q = client.from('contacts').select('id,name,phone,source,prop_title,crm_data,updated_at').range(from, from + 999)
    if (!all) q = q.gte('updated_at', new Date(now - hours * 3600e3).toISOString())
    const { data, error } = await q
    if (error) return { ...out, error: error.message }
    for (const l of data || []) {
      out.leads++
      if (!specFor(l) && !ours.has(crmOf(l).projectId)) continue
      out.matched++
      const pt = patchOf(l)
      if (!pt) {
        const c = crmOf(l), p = specFor(l) ? projectForSpec(specFor(l), projects) : { id: c.projectId }
        if (p && c.projectId === p.id) out.already++; else out.manual++
        continue
      }
      if (dry) { out.assigned++; if (pt.name !== String(l.name || '').trim()) out.renamed++; continue }
      // read the row again right before writing, so a note or a stage saved a moment ago is never overwritten
      const { data: cur } = await client.from('contacts').select('name,crm_data').eq('id', l.id).maybeSingle()
      if (!cur) continue
      const fresh = patchOf({ ...l, name: cur.name, crm_data: cur.crm_data })
      if (!fresh) { out.already++; continue }
      const c = { ...(cur.crm_data || {}), projectId: fresh.projectId, projectName: fresh.projectName, ...(fresh.name ? { name: fresh.name } : {}) }
      const upd = { crm_data: c, ...(fresh.name && fresh.name !== cur.name ? { name: fresh.name } : {}) }
      const { error: e2 } = await client.from('contacts').update(upd).eq('id', l.id)
      if (e2) continue
      out.assigned++; out.ids.push(l.id)
      if (upd.name) {
        out.renamed++
        if (c.metaLeadId) await client.from('meta_leads').update({ name: upd.name }).eq('id', c.metaLeadId).then(() => {}, () => {})
      }
    }
    if ((data || []).length < 1000) break
  }
  return out
}
