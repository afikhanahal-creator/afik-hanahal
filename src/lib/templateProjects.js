// Templates by project (2026-12-21 — the office: "templates sorted by project, so we can pick easily"): every template window
// (the chats' window, the Lead Center / lead card / inbox quick replies) shows a row of the projects that have templates —
// the lead's own project first — and opens on that project when it has any. Pure, tested in templateProjects.test.mjs.
import { sameProject } from '../../lib/automations-shared.js'
import { ofProject } from '../../lib/property-library.js'

const clean = s => String(s || '').replace(/\s+/g, ' ').trim()

/** The projects that have templates: [{ name, n, mine }] — the lead's project first, then the fullest, then by name. */
export function projectGroups(items = [], leadProject = '') {
  const out = []
  for (const x of items) {
    const name = clean(x?.project)
    if (!name) continue
    const g = out.find(p => sameProject(p.name, name))
    const mine = !!leadProject && ofProject(x, leadProject)
    if (g) { g.n++; g.mine = g.mine || mine }
    else out.push({ name, n: 1, mine })
  }
  return out.sort((a, b) => (b.mine - a.mine) || (b.n - a.n) || a.name.localeCompare(b.name, 'he'))
}

/** The view key of a project, and back (views are strings: a category id, 'rec', 'all' or 'p:<project>'). */
export const projectView = name => `p:${clean(name)}`
export const viewProject = view => (String(view || '').startsWith('p:') ? String(view).slice(2) : '')

/** A project's templates, sectioned by category in the given order (the pipeline's), each section labelled. */
export function projectSections(items = [], project = '', categories = [], lang = 'he') {
  const mine = items.filter(x => sameProject(x?.project, project))
  // the first message, then the answers to what people ask, then the pipeline's order
  const ids = categories.map(c => c.id), order = ['welcome', 'answers'].filter(id => ids.includes(id)).concat(ids.filter(id => id !== 'welcome' && id !== 'answers'))
  for (const x of mine) if (!order.includes(x.cat)) order.push(x.cat)
  return order.map(id => {
    const c = categories.find(k => k.id === id)
    return { id: `${projectView(project)}:${id}`, cat: id, label: c ? (lang === 'en' ? c.en : c.he) : id, color: c?.color, items: mine.filter(x => x.cat === id) }
  }).filter(s => s.items.length)
}

/** Where a window opens: the lead's project when it has templates, else the stage's category, else everything. */
export function openingView({ groups = [], stageCat = '', hasStage = false } = {}) {
  const mine = groups.find(g => g.mine)
  if (mine) return projectView(mine.name)
  return hasStage ? stageCat : 'all'
}

/** Search: a template matches by its title, its text or its project's name. */
export const templateMatches = (x, q) => `${x?.he_title || ''} ${x?.en_title || ''} ${x?.title || ''} ${x?.text || ''} ${x?.project || ''}`.toLowerCase().includes(String(q || '').trim().toLowerCase())
