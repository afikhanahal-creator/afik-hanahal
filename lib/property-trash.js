// Deleted properties are kept, and come back in one click (2026-12-06 — the office asked for "automatic restore of a
// deleted property"). Every delete (POST /api/properties?remove=<id>) first copies the whole property — the stored
// row, else the admin's copy sent with the request — into app_settings.property_trash; GET ?trash=1 lists it and
// POST ?restore=<id> writes it back into the properties table (the site follows, Render re-reads the table).
// Kept 180 days, at most 80 properties (the newest copy of each). The photos are never deleted by a property delete,
// so a restored property has them all. Pure helpers tested in lib/property-trash.test.mjs.

export const TRASH_KEY = 'property_trash'
export const TRASH_DAYS = 180
export const TRASH_MAX = 80

const sameId = (a, b) => String(a) === String(b)

export function trashPrune(list, now = Date.now()) {
  const keep = (Array.isArray(list) ? list : []).filter(x => x && x.property && x.id != null && now - Date.parse(x.at || 0) < TRASH_DAYS * 86400e3)
  return keep.slice(-TRASH_MAX)
}
/** the property goes in (an older copy of the same id is replaced) */
export function trashAdd(list, property, { now = Date.now(), by = '' } = {}) {
  if (!property || property.id == null) return trashPrune(list, now)
  const rest = trashPrune(list, now).filter(x => !sameId(x.id, property.id))
  return trashPrune([...rest, { id: property.id, at: new Date(now).toISOString(), by: String(by || '').slice(0, 40), property }], now)
}
export const trashFind = (list, id) => (Array.isArray(list) ? list : []).find(x => x && sameId(x.id, id)) || null
export const trashRemove = (list, id) => (Array.isArray(list) ? list : []).filter(x => x && !sameId(x.id, id))

/** the list as the screen needs it: newest first, a few words each, the whole property for the restore */
export function trashView(list, now = Date.now()) {
  return trashPrune(list, now).slice().reverse().map(x => {
    const p = x.property || {}
    const img = (Array.isArray(p.images) ? p.images : []).find(u => typeof u === 'string' && /^https?:/.test(u)) || ''
    return { id: x.id, at: x.at, by: x.by || '', title: String(p.title || '').trim() || `נכס ${x.id}`, city: p.city || '', street: p.street || '',
      price: Number(p.price) || 0, category: p.category || '', published: p.published !== false, image: img,
      photos: (Array.isArray(p.images) ? p.images : []).length, daysLeft: Math.max(0, Math.ceil(TRASH_DAYS - (now - Date.parse(x.at)) / 86400e3)) }
  })
}

/** the stored list, through Supabase REST (app_settings, service key) */
export function createTrash({ supaUrl, supaKey, fetchImpl = fetch } = {}) {
  const base = `${String(supaUrl || '').replace(/\/$/, '')}/rest/v1/app_settings`
  const H = extra => ({ apikey: supaKey, Authorization: `Bearer ${supaKey}`, Accept: 'application/json', ...extra })
  async function read() {
    if (!supaUrl || !supaKey) return []
    const r = await fetchImpl(`${base}?key=eq.${TRASH_KEY}&select=value`, { headers: H(), signal: AbortSignal.timeout(6000) })
    if (!r.ok) throw new Error(`trash read: HTTP ${r.status}`)
    const rows = await r.json()
    const v = rows?.[0]?.value
    return Array.isArray(v) ? v : []
  }
  async function write(list) {
    const r = await fetchImpl(`${base}?on_conflict=key`, { method: 'POST', headers: H({ 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }),
      body: JSON.stringify({ key: TRASH_KEY, value: list, updated_at: new Date().toISOString() }), signal: AbortSignal.timeout(8000) })
    if (!r.ok) throw new Error(`trash write: HTTP ${r.status}`)
  }
  return {
    read,
    async add(property, opts) { const next = trashAdd(await read(), property, opts); await write(next); return next.length },
    async take(id) { const list = await read(); const hit = trashFind(list, id); if (hit) await write(trashRemove(list, id)); return hit },
    async put(list) { await write(list) },
  }
}
