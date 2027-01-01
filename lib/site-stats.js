// The numbers of the home page (stats, sharon, govmap token), read from `site_config`, in the shape Render's /api/stats gives.
// null = the table did not answer or holds no numbers: the caller asks Render.
export function shapeStats(rows) {
  const out = { stats: null, sharon: null, govmapToken: '', updatedAt: null }
  for (const r of Array.isArray(rows) ? rows : []) {
    if (r.key === 'stats' && Array.isArray(r.value)) out.stats = r.value
    else if (r.key === 'sharon' && Array.isArray(r.value)) out.sharon = r.value
    else if (r.key === 'govmap_token') out.govmapToken = typeof r.value === 'string' ? r.value : r.value?.token || ''
    else continue
    if (r.updated_at && (!out.updatedAt || r.updated_at > out.updatedAt)) out.updatedAt = r.updated_at
  }
  return out.stats?.length && out.sharon?.length ? out : null
}
export async function statsFromTable({ url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_KEY, fetchImpl = fetch } = {}) {
  if (!url || !key) return null
  try {
    const r = await fetchImpl(`${String(url).replace(/\/$/, '')}/rest/v1/site_config?key=in.(stats,sharon,govmap_token)&select=key,value,updated_at`, { headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: 'application/json' }, signal: AbortSignal.timeout(4000) })
    return r.ok ? shapeStats(await r.json()) : null
  } catch { return null }
}
