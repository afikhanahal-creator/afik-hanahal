// Vercel serverless — proxies stats GET/POST to the Render backend (single source of truth)
const RENDER = process.env.RENDER_URL || 'https://afik-hanahal-server.onrender.com'

import { statsFromTable } from '../lib/site-stats.js'

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization')
  if (req.method === 'OPTIONS') return res.status(200).end()

  const authHeader = req.headers.authorization || ''

  // ── POST: admin saving updated stats ────────────────────────────────────────
  if (req.method === 'POST') {
    try {
      const r = await fetch(`${RENDER}/api/stats`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', Authorization: authHeader },
        body:    JSON.stringify(req.body),
        signal:  AbortSignal.timeout(12000),
      })
      const data = await r.json()
      return res.status(r.status).json(data)
    } catch (e) {
      console.error('[stats vercel] POST error:', e.message)
      return res.status(502).json({ error: e.message })
    }
  }

  // ── GET for a visitor: straight from the table Render itself reads (site_config). A visitor never wakes a
  //    sleeping Render, so its free instance is enough (2027-01-01). Render stays the way back when the table is silent.
  if (!authHeader) {
    const t = await statsFromTable()
    if (t) { res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=86400'); return res.status(200).json(t) }
  }

  // ── GET: public fetch of latest stats ───────────────────────────────────────
  try {
    const r = await fetch(`${RENDER}/api/stats`, {
      headers: { Authorization: authHeader },
      signal:  AbortSignal.timeout(8000),
    })
    if (r.ok) {
      const data = await r.json()
      // Public read: served from Vercel's edge for 10 minutes (Render's bandwidth is metered — every visitor
      // used to hit it). Admins read stats straight from Render and always see their edit at once.
      res.setHeader('Cache-Control', authHeader ? 'no-cache, no-store, must-revalidate' : 'public, s-maxage=600, stale-while-revalidate=86400')
      return res.status(200).json(data)
    }
    console.warn('[stats vercel] Render returned', r.status)
  } catch (e) {
    console.error('[stats vercel] GET error:', e.message)
  }

  // Cached briefly at the edge too: while Render sleeps / is down, every visitor would otherwise run this function
  // (and wait on Render) — Vercel meters function invocations and transfer
  if (!authHeader) res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600')
  return res.status(502).json({ error: 'Stats unavailable' })
}
