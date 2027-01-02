// What "סוכן הקידום" put on the site, read at every deploy (scripts/build-content.mjs). Kept apart from the agent itself so the build loads no AI code.
import { liveFile } from './seo-pilot.js'

/** The build's side: what the site shows now. No database, or a failed read → what the last deploy showed (dist/seo-live.json) */
export async function liveForBuild({ url, key, site = 'https://www.afikhanahal.co.il', fetchImpl = fetch } = {}) {
  if (url && key) try {
    const r = await fetchImpl(`${url}/rest/v1/app_settings?key=eq.seo_pilot&select=value`, { headers: { apikey: key, Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(8000) })
    if (r.ok) return { from: 'database', live: liveFile((await r.json())?.[0]?.value?.items || []) }
  } catch {}
  try { const r = await fetchImpl(`${site}/seo-live.json`, { signal: AbortSignal.timeout(8000) }); if (r.ok && /json/.test(r.headers.get('content-type') || '')) return { from: 'last deploy', live: await r.json() } } catch {}
  return { from: 'none', live: {} }
}
