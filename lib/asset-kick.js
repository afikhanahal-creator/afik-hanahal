// Start the Drive backup in the background (2026-12-06). Vercel Hobby has no scheduler worth the name and GitHub fires the
// "every 15 minutes" tick only every few hours, so the backup of a new property used to wait hours and move 6 files a run.
// Now a saved / approved / published property, a photo added in the gallery, the panel's auto-run and every tick call
// POST /api/meta/assets-kick: it answers at once and copies in the background (≤ 45 s), and while files are left and the run
// made progress it calls itself again (≤ MAX_HOPS) — so a property's whole folder reaches Drive within minutes.
import { internalToken } from './admin-auth.js'

export const MAX_HOPS = 40
/** decide whether a finished run should call the next one */
export const nextHop = (r, hop) => !!(r && r.ok && !r.done && ((r.uploaded || 0) + (r.moved || 0)) > 0 && hop < MAX_HOPS)

/** fire the kick at this site (server side; never throws) */
export async function kickAssetSync(host, hop = 0) {
  const h = String(host || process.env.SITE_HOST || 'www.afikhanahal.co.il').split(',')[0].trim()
  if (!h) return false
  try {
    const r = await fetch(`https://${h}/api/meta/assets-kick?hop=${Number(hop) || 0}`, { method: 'POST', headers: { Authorization: `Bearer ${internalToken()}`, 'Content-Type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(8000) })
    return r.ok
  } catch { return false }
}

/** the WhatsApp Business catalog after a property was saved (lib/wa-catalog-server.js; never throws) */
export async function kickCatalog(host) {
  const h = String(host || process.env.SITE_HOST || 'www.afikhanahal.co.il').split(',')[0].trim()
  if (!h) return false
  try {
    const r = await fetch(`https://${h}/api/meta/wa-catalog-kick`, { method: 'POST', headers: { Authorization: `Bearer ${internalToken()}`, 'Content-Type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(8000) })
    return r.ok
  } catch { return false }
}
