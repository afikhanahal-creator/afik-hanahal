// Tell the site that properties changed, so the public snapshot and the instant landing pages
// (/p/<id>) follow right away — see lib/site-rebuild.js. Batched: one call 15 s after the last change,
// so a burst of edits costs one rebuild; a pending call is still sent if the admin closes the tab.
let timer = null
let pendingToken = null

// The admin panel's copy of the property list, offered to the server as the public snapshot. The server keeps
// it only when Render can't answer for itself (suspended / down) — so even then the site, the shared links
// and the next deploy have every property. Sent at most once per list per session.
let lastPushed = ''
export async function pushSnapshot(list, token) {
  if (!token || !Array.isArray(list) || !list.length) return null
  const pub = list.filter(p => p && p.id != null && p.published !== false)
  const sig = pub.map(p => `${p.id}:${p.updatedAt || ''}`).join(',')
  if (!pub.length || sig === lastPushed) return null
  lastPushed = sig
  try {
    const r = await fetch('/api/properties?snapshot=1', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ list: pub }) })
    return await r.json().catch(() => null)
  } catch { return null }
}

// The durable copy of a property: the properties table in Supabase, written through Vercel (lib/property-store.js).
// The site reads that table, and Render's own write to it fails silently — so every save is mirrored here, and
// while Render is down this IS the save. → { ok, saved: [ids], errors } | null (network)
export async function mirrorProperty(prop, token) {
  if (!token || !prop || prop.id == null) return null
  try {
    const r = await fetch('/api/properties?upsert=1', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(prop), signal: AbortSignal.timeout(20000) })
    return await r.json().catch(() => null)
  } catch { return null }
}
export async function mirrorProperties(list, token) {
  if (!token || !Array.isArray(list) || !list.length) return null
  try {
    const r = await fetch('/api/properties?upsert=1', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ list }), signal: AbortSignal.timeout(25000) })
    return await r.json().catch(() => null)
  } catch { return null }
}
// the admin's copy goes with it, so the server can keep it in the trash even if the table never had it (lib/property-trash.js)
export async function mirrorDelete(id, token, property = null) {
  if (!token || id == null) return null
  try {
    const r = await fetch(`/api/properties?remove=${encodeURIComponent(id)}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(property ? { property } : {}), signal: AbortSignal.timeout(15000) })
    return await r.json().catch(() => null)
  } catch { return null }
}

async function send(token) {
  pendingToken = null
  try {
    const r = await fetch('/api/properties?changed=1', { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
    const d = await r.json().catch(() => null)
    // the chats' ready answers follow the property (lib/property-templates-server.js): the open admin reads them again in a moment
    if (r.ok && typeof window !== 'undefined') setTimeout(() => window.dispatchEvent(new Event('afik:property-templates')), 9000)
    if (d && d.rebuild === 'throttled' && d.retryInMs) notifyPropertiesChanged(token, d.retryInMs + 2000)
  } catch {}
}

export function notifyPropertiesChanged(token, delay = 15000) {
  if (!token) return
  clearTimeout(timer)
  pendingToken = token
  timer = setTimeout(() => send(token), delay)
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    if (!pendingToken || !navigator.sendBeacon) return
    clearTimeout(timer)
    navigator.sendBeacon(`/api/properties?changed=1&key=${encodeURIComponent(pendingToken)}`)
    pendingToken = null
  })
}
