import { test } from 'node:test'
import assert from 'node:assert/strict'
import { specFor, projectForSpec, ensureSourceProjects, nameForProject, sourcePatch, withSourceProject, assignSourceProjects, renameInTemplates, SOURCE_PROJECTS } from './source-project.js'
import { projectOfLead, NONE } from './projects.js'
import { contactProject, contactName } from './lead-contact-sync.js'
import { englishProject } from './english-values.js'

const site = (extra = {}) => ({ id: 1, name: 'דנה כהן', phone: '0501234567', source: 'page_project_605', prop_title: 'מגרש 605, חבצלת השרון', crm_data: { origin: { page: '/605-Havatzelet-HaSharon-Netanya/' } }, ...extra })

test('a lead from the 605 page, its English page or a booking made from it belongs to the project', () => {
  assert.equal(specFor(site())?.key, 'p605')
  assert.equal(specFor({ source: 'website', crm_data: { origin: { page: '/605-Havatzelet-HaSharon-Netanya/en/#contact' } } })?.key, 'p605')
  assert.equal(specFor({ source: 'booking', crm_data: { origin: { channel: 'booking', ref: 'page_project_605' } } })?.key, 'p605')
  assert.equal(specFor({ source: 'website', crm_data: { origin: { page: '/' } } }), null)
  assert.equal(specFor({ source: 'meta', crm_data: {} }), null)
})

test('the project is made once, named as the office asked, and an existing one keeps the office\'s name on the automatic passes', () => {
  const a = ensureSourceProjects([], { now: 1 })
  assert.deepEqual(a.created, ['חבצלת השרון - מגרש 605', 'מרכז רפואי איזקסון'])
  assert.equal(a.projects.length, 2)
  assert.ok(a.projects[0].aliases.includes('מגרש 605, חבצלת השרון'))
  const again = ensureSourceProjects(a.projects, { now: 2 })
  assert.equal(again.changed, false)
  const old = [{ id: 'p_old605', name: 'מגרש 605', color: '#3B82F6', aliases: [], status: 'active' }]
  const auto = ensureSourceProjects(old)
  assert.equal(auto.projects[0].name, 'מגרש 605')                   // not renamed by itself
  assert.deepEqual(auto.created, ['מרכז רפואי איזקסון'])      // only the project that was missing
  const run = ensureSourceProjects(old, { rename: true })
  assert.equal(run.projects[0].name, 'חבצלת השרון - מגרש 605')
  assert.ok(run.projects[0].aliases.includes('מגרש 605'))
  assert.deepEqual(run.renamed, [{ from: 'מגרש 605', to: 'חבצלת השרון - מגרש 605' }])
})

test('a lead is put in the project with the project in its name; the office\'s own choice is never overwritten', () => {
  const P = ensureSourceProjects([{ id: 'p_zr15', name: 'זרובבל 15', color: '#16A34A', aliases: [], status: 'active' }], { now: 5 }).projects
  const p605 = projectForSpec(SOURCE_PROJECTS[0], P)
  const pt = sourcePatch(site(), P)
  assert.deepEqual(pt, { projectId: p605.id, projectName: 'חבצלת השרון - מגרש 605', name: 'דנה כהן · חבצלת השרון - מגרש 605' })
  assert.equal(sourcePatch(site({ crm_data: { projectId: NONE } }), P), null)                 // taken out by hand
  assert.equal(sourcePatch(site({ crm_data: { projectId: 'p_zr15' } }), P), null)            // put elsewhere by hand
  assert.equal(sourcePatch(site({ name: 'דנה כהן · חבצלת השרון - מגרש 605', crm_data: { projectId: p605.id, projectName: p605.name } }), P), null)
  assert.equal(sourcePatch(site({ name: 'Dana' }), P).name, 'Dana')                          // a Latin name waits for the Hebrew pass
  assert.equal(sourcePatch(site(), P, { projectInName: false }).name, 'דנה כהן')
  assert.equal(nameForProject('דנה · מגרש 605', p605), 'דנה · חבצלת השרון - מגרש 605')         // the old name of the same project
  assert.equal(nameForProject('דנה · זרובבל 15', p605), 'דנה · זרובבל 15')                  // another project's suffix stays
})

test('a new row is saved in the project, and every screen and the phone\'s contact follow', () => {
  const P = ensureSourceProjects([], { now: 9 }).projects
  const row = withSourceProject({ name: 'דנה כהן', phone: '0501234567', source: 'page_project_605', prop_title: 'מגרש 605, חבצלת השרון', crm_data: { origin: {} } }, P)
  assert.equal(row.name, 'דנה כהן · חבצלת השרון - מגרש 605')
  assert.equal(row.crm_data.projectName, 'חבצלת השרון - מגרש 605')
  assert.equal(projectOfLead({ ...row, ...row.crm_data }, P)?.name, 'חבצלת השרון - מגרש 605')
  assert.equal(contactProject(row, P), 'חבצלת השרון - מגרש 605')
  assert.equal(contactName(row, contactProject(row, P)), 'דנה כהן · חבצלת השרון - מגרש 605')
  // an older lead with only the page's listing title finds the project by its alias
  assert.equal(projectOfLead({ source: 'website', prop_title: 'מגרש 605, חבצלת השרון', crm_data: {} }, P)?.name, 'חבצלת השרון - מגרש 605')
  assert.equal(englishProject('חבצלת השרון - מגרש 605'), 'Plot 605, Havatzelet HaSharon')
})

// a tiny supabase-js stand-in: app_settings + contacts
function fakeDb(contacts, settings = {}) {
  const tables = { contacts: contacts.map(r => ({ ...r })), app_settings: Object.entries(settings).map(([key, value]) => ({ key, value })), meta_leads: [] }
  return {
    tables,
    from(t) {
      const q = { t, f: [], r: null, op: 'select', vals: null }
      const rows = () => tables[t].filter(r => q.f.every(([k, v, op]) => (op === 'gte' ? String(r[k] || '') >= v : String(r[k]) === String(v))))
      const api = {
        select() { return api }, range(a, b) { q.r = [a, b]; return api }, eq(k, v) { q.f.push([k, v, 'eq']); return api }, gte(k, v) { q.f.push([k, v, 'gte']); return api },
        maybeSingle() { const x = rows()[0]; return Promise.resolve({ data: x ? { ...x } : null }) },
        update(vals) { q.op = 'update'; q.vals = vals; return api },
        upsert(row) { const i = tables[t].findIndex(r => r.key === row.key); if (i >= 0) tables[t][i] = row; else tables[t].push(row); return Promise.resolve({ error: null }) },
        then(res, rej) {
          if (q.op === 'update') { for (const r of rows()) Object.assign(r, q.vals); return Promise.resolve({ error: null }).then(res, rej) }
          const all = rows(); const out = q.r ? all.slice(q.r[0], q.r[1] + 1) : all
          return Promise.resolve({ data: out.map(r => ({ ...r })), error: null }).then(res, rej)
        },
      }
      return api
    },
  }
}

test('the pass: the project is made, the page\'s leads are put in it and renamed, others and hand-picked ones stay', async () => {
  const now = Date.parse('2026-12-21T10:00:00Z'), u = '2026-12-21T09:00:00Z'
  const db = fakeDb([
    { id: 1, name: 'דנה כהן', phone: '0501111111', source: 'page_project_605', prop_title: 'מגרש 605, חבצלת השרון', crm_data: {}, updated_at: u },
    { id: 2, name: 'רון לוי', phone: '0502222222', source: 'booking', crm_data: { origin: { ref: 'page_project_605' }, note: 'keep' }, updated_at: u },
    { id: 3, name: 'מיכל', phone: '0503333333', source: 'website', crm_data: {}, updated_at: u },
    { id: 4, name: 'יוסי', phone: '0504444444', source: 'page_project_605', crm_data: { projectId: NONE }, updated_at: u },
  ], { lead_projects: [] })
  const dry = await assignSourceProjects(db, { all: true, dry: true, now })
  assert.equal(dry.matched, 3); assert.equal(dry.assigned, 2); assert.equal(dry.manual, 1)
  assert.equal(db.tables.app_settings[0].value.length, 0)                      // a dry run writes nothing
  const r = await assignSourceProjects(db, { all: true, rename: true, now })
  assert.deepEqual(r.created, ['חבצלת השרון - מגרש 605', 'מרכז רפואי איזקסון'])
  assert.equal(r.assigned, 2); assert.equal(r.renamed, 2)
  const c = Object.fromEntries(db.tables.contacts.map(x => [x.id, x]))
  assert.equal(c[1].name, 'דנה כהן · חבצלת השרון - מגרש 605')
  assert.equal(c[2].crm_data.note, 'keep')                                      // the rest of crm_data stays
  assert.equal(c[2].crm_data.projectName, 'חבצלת השרון - מגרש 605')
  assert.equal(c[3].name, 'מיכל')
  assert.equal(c[4].crm_data.projectId, NONE)
  const again = await assignSourceProjects(db, { all: true, now })
  assert.equal(again.assigned, 0); assert.equal(again.already, 2)
})

test('a lead from the Isaacson medical center page, its English page or a booking made from it belongs to that project', () => {
  assert.equal(specFor({ source: 'page_project_isaacson', crm_data: {} })?.key, 'isaacson')
  assert.equal(specFor({ source: 'website', crm_data: { origin: { page: '/Isaacson-Medical-Center-Hod-HaSharon/en/#contact' } } })?.key, 'isaacson')
  assert.equal(specFor({ source: 'booking', crm_data: { origin: { channel: 'booking', ref: 'page_project_isaacson' } } })?.key, 'isaacson')
  assert.equal(specFor(site())?.key, 'p605')
})

test('a renamed project: the leads already in it and its templates follow, on the one-time run only', async () => {
  const now = Date.parse('2026-12-27T10:00:00Z'), u = '2026-12-27T09:00:00Z', OLD = 'חבצלת השרון גוש 605', NEW = 'חבצלת השרון - מגרש 605'
  const mk = () => fakeDb([
    { id: 1, name: `רון · ${OLD}`, source: 'whatsapp', crm_data: { projectId: 'p_hav605', projectName: OLD, note: 'keep' }, updated_at: u },
    { id: 2, name: 'מיכל', source: 'manual_phone', crm_data: { projectId: 'p_hav605', projectName: OLD }, updated_at: u },
    { id: 3, name: `יוסי · זרובבל 15`, source: 'meta', crm_data: { projectId: 'p_zr15', projectName: 'זרובבל 15' }, updated_at: u },
  ], { lead_projects: [{ id: 'p_hav605', name: OLD, color: '#3B82F6', aliases: ['מגרש 605'], status: 'active' }, { id: 'p_zr15', name: 'זרובבל 15', color: '#16A34A', aliases: [], status: 'active' }] })
  const quiet = mk(), q = await assignSourceProjects(quiet, { all: true, now })
  assert.equal(q.assigned, 0); assert.equal(quiet.tables.contacts[0].crm_data.projectName, OLD)
  const db = mk(), r = await assignSourceProjects(db, { all: true, rename: true, now })
  assert.deepEqual(r.projectRenamed, [{ from: OLD, to: NEW }]); assert.deepEqual(r.ids, [1, 2])
  const [a, b, c] = db.tables.contacts, p = db.tables.app_settings[0].value.find(x => x.id === 'p_hav605')
  assert.equal(a.name, `רון · ${NEW}`); assert.equal(a.crm_data.projectName, NEW); assert.equal(a.crm_data.note, 'keep')
  assert.equal(b.name, 'מיכל'); assert.equal(b.crm_data.projectName, NEW)       // a name without the project stays as it is
  assert.equal(c.name, 'יוסי · זרובבל 15'); assert.ok(p.aliases.includes(OLD))
  assert.equal(projectOfLead({ source: 'meta', campaignName: `${NEW} - v2`, crm_data: {} }, [p])?.id, 'p_hav605')
  const cfg = { x: 1, rules: { welcome: { templateId: 'w', byProject: { [OLD]: 'h1' } } }, templates: { h1: { project: OLD, he: 'a', images: { [OLD]: 'https://a/b.jpg' } }, z: { project: 'זרובבל 15' }, g: { he: 'b' } } }
  const t = renameInTemplates(cfg, p)
  assert.equal(t.changed, 2); assert.equal(t.cfg.templates.h1.project, NEW); assert.deepEqual(Object.keys(t.cfg.templates.h1.images), [NEW])
  assert.deepEqual(t.cfg.rules.welcome, { templateId: 'w', byProject: { [NEW]: 'h1' } }); assert.equal(t.cfg.templates.z.project, 'זרובבל 15')
  assert.equal(renameInTemplates(t.cfg, p).changed, 0)
})
