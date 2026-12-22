// Which Vercel deployments to delete so Deployment Storage (Hobby: 10 GB, every kept deployment counts) never fills up.
// Pure — scripts/vercel-cleanup.mjs lists every project's deployments through the Vercel API and deletes what this returns,
// daily from .github/workflows/vercel-cleanup.yml (needs the VERCEL_TOKEN secret). Rules:
// - production: keep the newest `keepProd` ready ones (the live one and a few to roll back to) and everything younger than
//   `prodDays`; delete the rest;
// - preview: delete when older than `previewDays`;
// - errored / canceled: delete when older than `failedDays`;
// - never touch one that is still building / queued, or one without an id or a time.

const DAY = 864e5
// 2026-11-16: 75 % again — two sites deploy ~12 times a day together, and 7 days of production deployments was ~84 kept
// ones. Now the 3 newest live ones of each project (the live one and two to roll back to) + whatever is younger than a day.
export const CLEANUP_DEFAULTS = { keepProd: 3, prodDays: 1, previewDays: 1, failedDays: 1 }

const stateOf = d => String(d.readyState || d.state || '').toUpperCase()
const timeOf = d => Number(d.created || d.createdAt || 0)
const isProd = d => String(d.target || '').toLowerCase() === 'production'

export function pickDeletions(deployments = [], now = Date.now(), opts = {}) {
  const o = { ...CLEANUP_DEFAULTS, ...opts }
  const list = (Array.isArray(deployments) ? deployments : []).filter(d => d && (d.uid || d.id) && timeOf(d) > 0)
  const keep = new Set(
    list.filter(d => isProd(d) && stateOf(d) === 'READY').sort((a, b) => timeOf(b) - timeOf(a)).slice(0, Math.max(1, o.keepProd)).map(d => d.uid || d.id)
  )
  const out = []
  for (const d of list) {
    const id = d.uid || d.id
    const st = stateOf(d)
    const age = now - timeOf(d)
    if (keep.has(id)) continue
    if (['BUILDING', 'QUEUED', 'INITIALIZING'].includes(st)) continue
    let why = ''
    if (st === 'ERROR' || st === 'CANCELED') { if (age > o.failedDays * DAY) why = st.toLowerCase() }
    else if (isProd(d)) { if (st === 'READY' && age > o.prodDays * DAY) why = 'old-production' }
    else if (age > o.previewDays * DAY) why = 'old-preview'
    if (why) out.push({ id, why, created: timeOf(d) })
  }
  return out
}

/** Counts for the log (the repository is public: no URLs, no ids) */
export function summarize(deployments = [], deletions = []) {
  const by = {}
  for (const d of deletions) by[d.why] = (by[d.why] || 0) + 1
  return { total: (deployments || []).length, delete: deletions.length, keep: (deployments || []).length - deletions.length, by }
}

/** Which projects to clean: every project the token sees, or only the names / ids in VERCEL_PROJECT (comma separated) */
export function pickProjects(projects = [], only = '') {
  const want = String(only || '').split(',').map(x => x.trim()).filter(Boolean)
  const list = (Array.isArray(projects) ? projects : []).filter(p => p && p.id)
  return want.length ? list.filter(p => want.includes(p.id) || want.includes(p.name)) : list
}

// Whole projects to delete (DELETE_PROJECTS = exact names, comma-separated). Deleting a project can't be undone, so a name
// is taken only when it matches exactly AND the project is clearly abandoned: no Git repository linked and no deployment
// for `minIdleDays` — a typo or a live site (afik-hanahal, kurkoos-group: linked, deployed today) is never deleted.
export const PROTECTED_PROJECTS = ['afik-hanahal', 'kurkoos-group', 'kurkoos-group.md']
export function pickProjectDeletions(projects = [], names = '', lastDeploy = {}, now = Date.now(), minIdleDays = 60) {
  const want = new Set(String(names || '').split(',').map(s => s.trim()).filter(Boolean))
  const out = []
  for (const p of projects) {
    if (!p?.id || !want.has(p.name)) continue
    if (PROTECTED_PROJECTS.includes(p.name)) { out.push({ project: p, ok: false, why: 'protected' }); continue }
    if (p.link?.type) { out.push({ project: p, ok: false, why: 'linked-to-repo' }); continue }
    const last = lastDeploy[p.id] || p.updatedAt || p.createdAt || 0
    const idle = last ? (now - last) / 864e5 : Infinity
    if (idle < minIdleDays) { out.push({ project: p, ok: false, why: `active-${Math.round(idle)}d` }); continue }
    out.push({ project: p, ok: true, idleDays: Number.isFinite(idle) ? Math.round(idle) : null })
  }
  for (const n of want) if (!projects.some(p => p?.name === n)) out.push({ project: { name: n }, ok: false, why: 'not-found' })
  return out
}
