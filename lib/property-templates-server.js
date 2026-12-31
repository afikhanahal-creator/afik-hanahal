// Keeps app_settings `property_templates` = what the chats know about every property on the site (rules: lib/property-templates.js).
// Runs after every saved / published / hidden / deleted property (POST wa-catalog-kick), with the panel's and the tick's background runs, and
// when a CRM project changes. It writes only when something changed. A failed or empty read of the properties changes nothing: an outage
// must never empty the chats.
import { getSetting, putSetting, loadConfig } from './automations.js'
import { buildPropertyLib } from './property-templates.js'
import { cleanProjects } from './projects.js'

export const KEY = 'property_templates'

async function priceChoices(client) {
  const { data, error } = await client.from('app_settings').select('key,value').like('key', 'mkt:%:settings')
  if (error) throw new Error(error.message)
  return Object.fromEntries((data || []).filter(r => r.value?.showPrice).map(r => [String(r.key).split(':')[1], r.value.showPrice]))
}

/** deps = { client, properties() → every property or null } → { ok, changed, items, closed } | { ok: false, error } */
export async function syncPropertyTemplates(deps, { dry = false, now = Date.now() } = {}) {
  const [list, prev, projects, { cfg }, choices] = await Promise.all([deps.properties(), getSetting(KEY), getSetting('lead_projects'), loadConfig(), priceChoices(deps.client)])
  if (!Array.isArray(list) || !list.length) return { ok: false, error: 'no properties read' }
  if (prev.error || projects.error) return { ok: false, error: 'settings not read' }
  const crm = cleanProjects(projects.value || []).map(p => ({ name: p.name, aliases: p.aliases, archived: p.status === 'archived' }))
  const named = [...new Set(Object.values(cfg.templates || {}).map(t => String(t?.project || '').trim()).filter(Boolean))].map(name => ({ name }))
  const old = prev.value || {}
  const lib = buildPropertyLib({ properties: list, known: [...crm, ...named], choices, types: cfg.propertyTypes || {}, seen: old.seen || {}, now })
  const changed = JSON.stringify([lib.items, lib.closed, lib.seen]) !== JSON.stringify([old.items, old.closed, old.seen])
  if (changed && !dry) await putSetting(KEY, { ...lib, at: new Date(now).toISOString() })
  return { ok: true, changed, ...lib }
}
