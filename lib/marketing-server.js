// Marketing & Distribution Center — the server side (lib/marketing.js has the rules). Storage = app_settings, one row per
// property and platform (`mkt:<property id>:<platform>`), plus `mkt:<id>:settings` and `mkt:<id>:history` — separate rows, so two
// platforms generated at the same time never overwrite each other. No new table: it works with the database as it is.
// The Meta calls (page / Instagram publishing) live in api/meta.js next to the Graph helpers they reuse; this file has the AI
// writing, the state and the auto-generation tick.
import { claudeJson } from './claude-json.js'
import { createStore } from './property-store.js'
import { registerPublish } from './ads-server.js'
import { SYSTEM, SCHEMAS, PLATFORM_IDS, factSheet, buildPrompt, withContent, checkContent, cleanSettings, priceInfo, priceMode, asAdvertised, realPrice, overview, historyEntry, HISTORY_MAX, fullText, ANGLES_SCHEMA, ANGLE_IDS, buildAnglesPrompt, cleanAngles, angleText, angleOf } from './marketing.js'
import { turnOf, wordsProblems } from './market-words.js'

const SUPA_URL = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
const SUPA_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''
let _store = null
const store = () => (_store ||= createStore({ supaUrl: SUPA_URL, supaKey: SUPA_KEY, timeoutMs: 8000 }))
export const MODEL = 'claude-opus-5-5'
const key = (id, part) => `mkt:${id}:${part}`
const cleanId = id => String(id || '').replace(/[^\d]/g, '').slice(0, 20)

async function readAll(client, id) {
  const { data, error } = await client.from('app_settings').select('key,value,updated_at').like('key', `mkt:${id}:%`)
  if (error) throw new Error(error.message)
  const out = { docs: {}, settings: null, history: [], price: null }
  for (const r of data || []) {
    const part = r.key.slice(`mkt:${id}:`.length)
    if (part === 'settings') out.settings = r.value
    else if (part === 'history') out.history = Array.isArray(r.value) ? r.value : []
    else if (part === 'price') out.price = r.value || null
    else if (PLATFORM_IDS.includes(part)) out.docs[part] = r.value || {}
  }
  return out
}
async function write(client, id, part, value) {
  const { error } = await client.from('app_settings').upsert({ key: key(id, part), value, updated_at: new Date().toISOString() }, { onConflict: 'key' })
  if (error) throw new Error(error.message)
}
export async function getProperty(id) { return store().one(cleanId(id), { timeout: 8000 }) }
/** the record + the real price the site hides (kept privately in `mkt:<id>:price` when the ad goes out without it) */
const withReal = (property, all) => (property && all?.price?.value && !realPrice(property) ? { ...property, _realPrice: all.price.value } : property)
/** the facts the writer gets: the record as advertised (with the price, or "מחיר בפנייה") */
const sheetFor = (property, settings) => factSheet(asAdvertised(property, priceMode(settings, property)))
/** the site hides / shows the price: the price itself is kept here while the site shows "מחיר בפנייה" */
export async function storeRealPrice(client, id, value) { await write(client, cleanId(id), 'price', value ? { value: Number(value), at: new Date().toISOString() } : null) }
export async function storedPrice(client, id) { return (await readAll(client, cleanId(id))).price?.value || 0 }

/** GET mkt-state?id= → everything the screen needs */
export async function state(client, id) {
  const pid = cleanId(id)
  const [raw, all] = await Promise.all([getProperty(pid), readAll(client, pid)])
  if (!raw) return { error: 'not found' }
  const property = withReal(raw, all)
  const settings = cleanSettings(all.settings || {})
  const sheet = sheetFor(property, settings)
  // the checks are read again against the record and the price choice as they are now (a stored check can be stale)
  const docs = Object.fromEntries(Object.entries(all.docs).map(([k, d]) => [k, d?.content ? { ...d, checks: checkContent(k, d.content, property, settings) } : d]))
  const tags = (await client.from('app_settings').select('value').eq('key', 'asset_tags').maybeSingle()).data?.value?.[`p:${pid}`] || {}
  return { property, sheet, docs, settings, price: priceInfo(settings, property), history: all.history.slice().reverse(), overview: overview(all.docs), photoTags: tags, ai: !!process.env.ANTHROPIC_API_KEY }
}

/** one platform written by Claude → the saved doc */
export async function generate(client, id, platform, { settings = null, fresh = false, auto = false } = {}) {
  const pid = cleanId(id)
  if (!SCHEMAS[platform]) return { error: 'unknown platform' }
  const all = await readAll(client, pid)
  const property = withReal(await getProperty(pid), all)
  if (!property) return { error: 'not found' }
  const s = cleanSettings(settings || all.settings || {})
  if (settings) await write(client, pid, 'settings', s)
  const doc = all.docs[platform] || {}
  const sheet = sheetFor(property, s)
  const previous = fresh && doc.content ? fullText(platform, doc.content, { link: sheet.link }) : ''
  const r = await claudeJson({ system: SYSTEM, user: buildPrompt(platform, sheet, s, { previous }), schema: SCHEMAS[platform], model: MODEL, effort: 'medium', maxTokens: 8000, timeout: 55000, feature: auto ? 'marketing-auto' : 'marketing', auto })
  if (r.error) {
    await write(client, pid, platform, { ...doc, error: r.code === 'no_key' ? 'חסר ANTHROPIC_API_KEY ב-Vercel' : r.error, errorAt: new Date().toISOString() }).catch(() => {})
    return { error: r.code === 'no_key' ? 'כתיבה אוטומטית צריכה את ANTHROPIC_API_KEY ב-Vercel' : r.error }
  }
  const content = r.data
  const next = withContent(doc, content, { by: 'ai', checks: checkContent(platform, content, property, s) })
  await write(client, pid, platform, next)
  return { doc: next }
}

/** the same facts in other words, for an ad that goes up again on Marketplace (lib/market-words.js) → { title, text } | { error }. Nothing is saved. */
export async function freshAd(client, id, { said } = {}) {
  const pid = cleanId(id), all = await readAll(client, pid), property = withReal(await getProperty(pid), all)
  if (!property) return { error: 'not found' }
  const s = cleanSettings(all.settings || {}), sheet = sheetFor(property, s), side = angleOf(turnOf(said.count)), hidePrice = priceMode(s, property) === 'hide'
  const user = [buildPrompt('fb_market', sheet, s, { previous: said.texts.slice(0, 3).join('\n———\n') }), '', `הפעם: ${side.he}. ${side.hint}.`, 'המודעה עולה מחדש. כתבו כותרת ותיאור בניסוח ובסדר אחרים מהקודמים. כל העובדות, המספרים והמחיר נשארים בדיוק כמו ברשימה, בלי להוסיף, לעגל או לרמוז על גמישות במחיר.',
    said.titles.length ? `כותרות שכבר היו:\n${said.titles.map(t => `- ${t}`).join('\n')}` : ''].join('\n')
  const r = await claudeJson({ system: SYSTEM, user, schema: SCHEMAS.fb_market, model: 'claude-sonnet-5-5', effort: 'low', maxTokens: 4000, timeout: 50000, feature: 'market-words', auto: true })
  if (r.error) return { error: r.error }
  const ad = { title: String(r.data?.title || '').trim(), text: String(r.data?.description || '').trim() }, bad = wordsProblems(ad, property, { said, hidePrice })
  return bad.length ? { error: bad.join(', ') } : ad
}

/**
 * More ways to present the property on one platform (lib/marketing.js ANGLES): mode `new` = the first five angles (replacing),
 * `more` = the angles not written yet (added), `one` + angle = that angle again. Stored on the platform's doc as `angles`.
 */
export async function generateAngles(client, id, platform, { mode = 'new', angle = '' } = {}) {
  const pid = cleanId(id)
  if (!SCHEMAS[platform]) return { error: 'unknown platform' }
  const all = await readAll(client, pid)
  const property = withReal(await getProperty(pid), all)
  if (!property) return { error: 'not found' }
  const s = cleanSettings(all.settings || {})
  const doc = all.docs[platform] || {}
  const sheet = sheetFor(property, s)
  const cur = Array.isArray(doc.angles?.items) ? doc.angles.items : []
  const ids = mode === 'one' && ANGLE_IDS.includes(angle) ? [angle]
    : mode === 'more' ? ANGLE_IDS.filter(x => !cur.some(a => a.angle === x))
    : ANGLE_IDS.slice(0, 5)
  if (!ids.length) return { doc, note: 'כל הזוויות כבר נכתבו' }
  const have = [...(doc.content ? [fullText(platform, doc.content, { link: sheet.link })] : []), ...cur.filter(a => mode !== 'one' || a.angle === angle).map(a => angleText(a))].slice(0, 6)
  const r = await claudeJson({ system: SYSTEM, user: buildAnglesPrompt(platform, sheet, s, { ids, have }), schema: ANGLES_SCHEMA, model: MODEL, effort: 'medium', maxTokens: 9000, timeout: 58000, feature: 'marketing-angles' })
  if (r.error) return { error: r.code === 'no_key' ? 'כתיבה אוטומטית צריכה את ANTHROPIC_API_KEY ב-Vercel' : r.error }
  const fresh = cleanAngles(r.data?.angles, property, s)
  const items = mode === 'new' ? fresh
    : mode === 'more' ? [...cur, ...fresh]
    : cur.map(a => fresh.find(f => f.angle === a.angle) || a).concat(fresh.filter(f => !cur.some(a => a.angle === f.angle)))
  const next = { ...doc, angles: { items, at: new Date().toISOString() } }
  await write(client, pid, platform, next)
  return { doc: next }
}

/** the office's own edit / media choice / status → saved */
export async function saveDoc(client, id, platform, patch = {}) {
  const pid = cleanId(id)
  if (!PLATFORM_IDS.includes(platform)) return { error: 'unknown platform' }
  const all = await readAll(client, pid)
  let doc = all.docs[platform] || {}
  if (patch.content) {
    const property = withReal(await getProperty(pid), all)
    const checks = property ? checkContent(platform, patch.content, property, all.settings || {}) : null
    // typing autosaves: an edit within 10 minutes of the office's previous one replaces it (one version per editing session)
    doc = patch.minor && doc.by === 'admin' && Date.now() - Date.parse(doc.updatedAt || 0) < 600e3
      ? { ...doc, content: patch.content, checks, updatedAt: new Date().toISOString() }
      : withContent(doc, patch.content, { by: 'admin', checks })
  }
  if (Array.isArray(patch.angles)) doc = { ...doc, angles: { ...(doc.angles || {}), items: patch.angles.filter(a => a && ANGLE_IDS.includes(a.angle)).slice(0, ANGLE_IDS.length) } }
  if (Array.isArray(patch.media)) doc = { ...doc, media: patch.media.filter(u => typeof u === 'string' && /^https:/.test(u)).slice(0, 40) }
  if (typeof patch.variant !== 'undefined') doc = { ...doc, variant: patch.variant }
  if (patch.status && ['draft', 'approved'].includes(patch.status)) doc = { ...doc, status: patch.status }
  if (patch.restore != null && doc.versions?.[patch.restore]) doc = withContent(doc, doc.versions[patch.restore].content, { by: 'admin' })
  await write(client, pid, platform, doc)
  return { doc }
}
export async function saveSettings(client, id, settings) { const s = cleanSettings(settings); await write(client, cleanId(id), 'settings', s); return { settings: s } }

/** a publish / send / manual mark → the history and the platform's status */
export async function record(client, id, platform, entry) {
  const pid = cleanId(id)
  const all = await readAll(client, pid)
  const h = historyEntry({ platform, ...entry })
  await write(client, pid, 'history', [...all.history, h].slice(-HISTORY_MAX))
  // every real publish / manual mark is an ad in the registry (lib/ads-server.js); a refresh registers itself there
  if (['published', 'manual-published'].includes(entry.status) && entry.action !== 'test' && entry.action !== 'refresh') await registerPublish(client, pid, platform, h, await getProperty(pid).catch(() => null)).catch(() => {})
  const doc = all.docs[platform] || {}
  if (['published', 'failed', 'manual-published', 'sent'].includes(entry.status)) {
    const ok = entry.status !== 'failed'
    await write(client, pid, platform, { ...doc, status: ok && entry.action !== 'test' ? 'published' : ok ? doc.status || 'draft' : 'failed', ...(ok && entry.action !== 'test' ? { publishedAt: h.at, liveUrl: entry.url || doc.liveUrl || '' } : {}), lastError: ok ? null : entry.error || '' })
  }
  return { entry: h }
}

// ── auto-generation: a property that has no drafts gets them, one platform per call (auto-tick, every 15 min; and right
// after a save from the screen — mkt-autogen). Only properties added in the last 30 days, so the old catalogue isn't billed.
const ORDER = ['fb_page', 'instagram', 'yad2', 'fb_market', 'whatsapp', 'site', 'gbp']
export async function autoGenerate(client, { id = '', budgetMs = 20000, maxDays = 30 } = {}) {
  if (!process.env.ANTHROPIC_API_KEY) return { skipped: 'no ai key' }
  const t0 = Date.now(), done = []
  // A platform that failed is not tried again on every tick (each try is a paid call): the tick rests 6 hours after a failure
  if (!id) {
    const { data: pause } = await client.from('app_settings').select('value').eq('key', 'mkt_auto_pause').maybeSingle()
    if (Number(pause?.value?.until) > Date.now()) return { skipped: 'paused after a failure', until: pause.value.until }
  }
  let list
  if (id) { const p = await getProperty(id); list = p ? [p] : [] }
  else list = ((await store().list({ timeout: 8000 }).catch(() => [])) || []).filter(p => p && p.published !== false && Date.now() - (Date.parse(p.createdAt) || Number(p.id) || 0) < maxDays * 86400e3)
  for (const p of list) {
    const { data } = await client.from('app_settings').select('key').like('key', `mkt:${p.id}:%`)
    const have = new Set((data || []).map(r => r.key.split(':')[2]))
    for (const platform of ORDER) {
      if (have.has(platform)) continue
      if (Date.now() - t0 > budgetMs) return { done, more: true }
      const r = await generate(client, p.id, platform, { auto: true }).catch(e => ({ error: e.message }))
      done.push({ id: p.id, platform, ok: !r.error })
      if (r.error) {
        if (!id) await client.from('app_settings').upsert({ key: 'mkt_auto_pause', value: { until: Date.now() + 6 * 3600e3, error: String(r.error).slice(0, 200) }, updated_at: new Date().toISOString() }).then(() => null, () => null)
        return { done, error: r.error }
      }
      if (!id) return { done }   // the tick: one platform a run
    }
  }
  return { done }
}
