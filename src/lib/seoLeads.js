// Where a lead came from, for the "SEO וחשיפה" screen: organic search (Google / Bing / DuckDuckGo… without ad parameters),
// AI answer engines (ChatGPT, Perplexity, Copilot, Gemini, Claude), paid, social, direct. Read from what the site's forms save:
// crm_data.origin { page, referrer, utm } (api/contacts.js sanitizeOrigin) and the source ('page_<type>_<slug>' = a content page's
// form). Pure; tested in seoLeads.test.mjs.
const AI = /(^|\.)(chatgpt\.com|chat\.openai\.com|perplexity\.ai|copilot\.microsoft\.com|gemini\.google\.com|claude\.ai|you\.com|meta\.ai)$/i
const SEARCH = /(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com|search\.yahoo\.com|yandex\.[a-z]+|ecosia\.org|search\.brave\.com)$/i
const SOCIAL = /(^|\.)(facebook\.com|fb\.com|instagram\.com|l\.instagram\.com|lm\.facebook\.com|t\.co|x\.com|linkedin\.com|whatsapp\.com|tiktok\.com|youtube\.com)$/i
const hostOf = u => { try { return new URL(u).host.toLowerCase() } catch { return '' } }
const pathOf = u => { try { return new URL(u, 'https://www.afikhanahal.co.il').pathname } catch { return String(u || '').split('?')[0] } }

export function leadChannel(lead) {
  const o = lead?.origin || lead?.crm_data?.origin || {}
  const utm = o.utm || {}
  const src = String(lead?.source || '')
  if (utm.gclid || /cpc|paid|ppc|ads?$/i.test(utm.utm_medium || '')) return 'paid'
  if (src === 'meta' || utm.fbclid || /facebook|instagram|meta/i.test(utm.utm_source || '')) return 'social'
  const h = hostOf(o.referrer)
  if (h && AI.test(h)) return 'ai'
  if (/chatgpt|openai|perplexity|copilot|gemini|claude/i.test(utm.utm_source || '')) return 'ai'
  if (h && SEARCH.test(h)) return 'organic'
  if (h && SOCIAL.test(h)) return 'social'
  if (h && !/afikhanahal\.co\.il$/.test(h)) return 'referral'
  if (/^(booking|whatsapp|manual_|messenger|instagram|kurkoos)/.test(src)) return 'other'
  return o.page || o.referrer !== undefined || /^(website|page_)/.test(src) ? 'direct' : 'other'
}
export const CHANNEL_HE = { organic: 'חיפוש אורגני', ai: 'מנועי AI', paid: 'ממומן', social: 'רשתות חברתיות', referral: 'אתרים מפנים', direct: 'ישיר', other: 'אחר' }

/** leads of the last `days` → { total, byChannel: {channel: n}, landing: [{ page, n, organic, ai }] (search + AI landings first) } */
export function leadSourceStats(leads, { days = 90, now = Date.now() } = {}) {
  const from = now - days * 864e5
  const byChannel = {}, landing = new Map()
  let total = 0
  for (const l of leads || []) {
    const ts = Number(l?.ts) || Date.parse(l?.created_at || '') || 0
    if (!ts || ts < from) continue
    total++
    const ch = leadChannel(l)
    byChannel[ch] = (byChannel[ch] || 0) + 1
    const o = l.origin || l.crm_data?.origin || {}
    const src = String(l.source || '')
    const page = o.page ? pathOf(o.page) : src.startsWith('page_') ? src : ''
    if (!page) continue
    const r = landing.get(page) || { page, n: 0, organic: 0, ai: 0 }
    r.n++; if (ch === 'organic') r.organic++; if (ch === 'ai') r.ai++
    landing.set(page, r)
  }
  const list = [...landing.values()].sort((a, b) => (b.organic + b.ai) - (a.organic + a.ai) || b.n - a.n).slice(0, 30)
  return { total, byChannel, landing: list }
}
