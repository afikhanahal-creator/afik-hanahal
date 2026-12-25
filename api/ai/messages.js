// Vercel serverless — proxies AI messages POST to Render backend
import { recordAiUsage } from '../../lib/ai-usage.js'

const RENDER = process.env.RENDER_URL || 'https://afik-hanahal-server.onrender.com'

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,anthropic-version')
  if (req.method === 'OPTIONS') return res.status(200).end()
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const authHeader       = req.headers.authorization || ''
  const anthropicVersion = req.headers['anthropic-version'] || '2023-06-01'

  try {
    const r = await fetch(`${RENDER}/api/ai/messages`, {
      method:  'POST',
      headers: {
        'Content-Type':      'application/json',
        Authorization:       authHeader,
        'anthropic-version': anthropicVersion,
      },
      body:   JSON.stringify(req.body),
      signal: AbortSignal.timeout(30000),
    })
    const data = await r.json().catch(() => ({}))
    if (r.ok) await recordAiUsage({ feature: 'property-text', usage: data.usage, model: data.model || req.body?.model })
    return res.status(r.status).json(data)
  } catch (e) {
    console.error('[ai/messages vercel] error:', e.message)
    return res.status(502).json({ error: e.message })
  }
}
