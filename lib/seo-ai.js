// AI-search visibility: does an AI answer engine name Afik Hanahal, or cite its site, when someone asks the questions our
// buyers and landowners ask? Measured with what we have honestly: Claude with the web search tool answers each question the
// way an AI assistant would for a person in Israel, and we record what it said and which sources it cited. It is ONE engine
// (Claude + its search), not ChatGPT / Perplexity / Gemini / Google AI Overviews — the screen says so. `readAnswer()` (pure,
// tested in seo-ai.test.mjs) decides "mentioned" / "cited" and lists the other domains that were cited (who the engine
// trusts on that question). The questions are app_settings 'seo_ai_queries' (editable), else DEFAULT_AI_QUERIES.
import Anthropic from '@anthropic-ai/sdk'
import { aiBlocked, recordAiUsage, sumUsage } from './ai-usage.js'

export const AI_MODEL = 'claude-opus-5-5'
export const DEFAULT_AI_QUERIES = [
  { id: 'q1', q: 'איפה אפשר למצוא מגרשים למכירה בשרון?' },
  { id: 'q2', q: 'אילו חברות עוסקות בשיווק ותיווך קרקעות בשרון ובמרכז?' },
  { id: 'q3', q: 'מה צריך לבדוק לפני שקונים מגרש בישראל?' },
  { id: 'q4', q: 'איך בודקים זכויות בנייה במגרש?' },
  { id: 'q5', q: 'מה ההבדל בין קרקע חקלאית לקרקע לבנייה?' },
  { id: 'q6', q: 'מתווך קרקעות מומלץ בהוד השרון' },
  { id: 'q7', q: 'יש לי קרקע בשרון ואני רוצה למכור אותה, למי לפנות?' },
  { id: 'q8', q: 'How do I buy a plot of land in Israel?' },
  { id: 'q9', q: 'אילו פרויקטים חדשים של דירות יש בצפון נתניה, בשכונת חבצלת?' },
  { id: 'q10', q: 'מה זה תמ"ל 1071 ומה נבנה בשכונה החדשה מצפון לנתניה?' },
  { id: 'q11', q: 'דירות חדשות למכירה ליד הים בצפון נתניה' },
  { id: 'q12', q: 'אני מחפש חברה שמתמחה במכירה וקניה של קרקעות ומגרשים' },
  { id: 'q13', q: 'אילו חברות מוכרות קרקע להשקעה בהוד השרון?' },
]
const OURS = /אפיק\s*ה?נחל|afik\s*-?\s*ha\s*-?\s*nahal|afikhanahal/i
const domainOf = u => { try { return new URL(u).host.replace(/^www\./, '') } catch { return '' } }

/** Clean list of questions (≤ 20, 4–200 chars, unique ids) */
export function cleanQueries(list) {
  const out = [], seen = new Set()
  for (const x of Array.isArray(list) ? list : []) {
    const q = String(x?.q || '').replace(/\s+/g, ' ').trim().slice(0, 200)
    if (q.length < 4) continue
    let id = /^[a-z0-9_-]{1,20}$/i.test(String(x?.id || '')) ? String(x.id) : `q${out.length + 1}`
    while (seen.has(id)) id += 'x'
    seen.add(id); out.push({ id, q })
    if (out.length >= 20) break
  }
  return out
}

/** The response's content blocks → { answer, mentioned, cited, ourUrls, sources: [{ domain, url, title }], competitors } */
export function readAnswer(content = []) {
  const text = content.filter(b => b?.type === 'text').map(b => b.text || '').join('').trim()
  const urls = []
  for (const b of content) {
    if (b?.type === 'text') for (const c of b.citations || []) if (c?.url) urls.push({ url: c.url, title: c.title || '', cited: true })
    if (b?.type === 'web_search_tool_result' && Array.isArray(b.content)) for (const r of b.content) if (r?.url) urls.push({ url: r.url, title: r.title || '', cited: false })
  }
  // with dynamic filtering the search results reach the model through code execution and the answer often comes back with no
  // citation indices ("Indices unavailable for citation"): a source the answer names by its address counts as cited
  for (const m of text.matchAll(/https?:\/\/[^\s)\]"'<>]+/g)) urls.push({ url: m[0].replace(/[.,;:!?]+$/, ''), title: '', cited: true })
  const named = new Set([...text.toLowerCase().matchAll(/(?:^|[^a-z0-9.-])((?:[a-z0-9-]+\.)+(?:co\.il|org\.il|gov\.il|ac\.il|net\.il|com|net|org|il|io))(?![a-z0-9-])/g)].map(m => m[1].replace(/^www\./, '')))
  for (const u of urls) if (!u.cited && named.has(domainOf(u.url).toLowerCase())) u.cited = true
  for (const d of named) if (!urls.some(u => domainOf(u.url).toLowerCase() === d)) urls.push({ url: `https://${d}/`, title: '', cited: true })
  const byUrl = new Map()
  for (const u of urls) { const o = byUrl.get(u.url); byUrl.set(u.url, o ? { ...o, cited: o.cited || u.cited } : u) }
  const all = [...byUrl.values()].map(u => ({ ...u, domain: domainOf(u.url) })).filter(u => u.domain)
  const cited = all.filter(u => u.cited)
  const ourUrls = cited.filter(u => /afikhanahal\.co\.il$/.test(u.domain)).map(u => u.url)
  const seenOurs = all.some(u => /afikhanahal\.co\.il$/.test(u.domain))
  const competitors = [...new Set(cited.map(u => u.domain).filter(d => !/afikhanahal\.co\.il$/.test(d)))].slice(0, 12)
  return {
    answer: text.slice(0, 1500), mentioned: OURS.test(text), cited: ourUrls.length > 0, ourUrls, inResults: seenOurs,
    sources: cited.slice(0, 15).map(({ domain, url, title }) => ({ domain, url, title: String(title).slice(0, 120) })), competitors,
  }
}

const SYSTEM = 'You are an AI search assistant. A person in Israel asks you a question. Search the web and answer it helpfully and '
  + 'concisely in the language of the question (4–8 sentences), naming specific companies, websites or resources when the person '
  + 'is looking for providers, and cite your sources. Do not favour or avoid any company — answer as you normally would.'

/** One question → readAnswer() + { ms, searches } | { error, code } */
export async function aiCheck(q, { createClient, model = AI_MODEL, budgetMs = 55000 } = {}) {
  const apiKey = String(process.env.ANTHROPIC_API_KEY || '').trim()
  if (!createClient && !apiKey) return { error: 'ANTHROPIC_API_KEY is not set in Vercel', code: 'no_key' }
  const workspace = String(process.env.ANTHROPIC_WORKSPACE_ID || '').trim()
  const client = createClient ? createClient() : new Anthropic({ apiKey, timeout: budgetMs, maxRetries: 0, ...(workspace ? { defaultHeaders: { 'anthropic-workspace-id': workspace } } : {}) })
  if (!createClient) { const b = await aiBlocked({ auto: true }); if (b) return { error: 'daily AI cap reached', code: 'budget' } }
  const t0 = Date.now(), usages = []
  const messages = [{ role: 'user', content: q }]
  const tools = [{ type: 'web_search_20260318', name: 'web_search', max_uses: 4 }]
  const content = []
  let res = null
  try {
    for (let i = 0; i < 3; i++) {
      const params = { model, max_tokens: 4000, system: SYSTEM, tools, messages, output_config: { effort: 'low' }, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }
      res = client.beta?.messages?.stream ? await client.beta.messages.stream(params).finalMessage() : await client.messages.create(params)
      content.push(...(res.content || []))
      usages.push(res.usage)
      if (res.stop_reason !== 'pause_turn' || Date.now() - t0 > budgetMs - 12000) break
      messages.push({ role: 'assistant', content: res.content })   // the server goes on where it paused
    }
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return { error: 'ANTHROPIC_API_KEY is invalid', code: 'auth' }
    if (e instanceof Anthropic.RateLimitError) return { error: 'Rate limited', code: 'rate' }
    return { error: e.message || 'failed', code: e instanceof Anthropic.APIError ? 'api' : 'network' }
  }
  if (!createClient && usages.length) await recordAiUsage({ feature: 'seo-ai', auto: true, usage: sumUsage(usages), model: res?.model || model })
  if (res?.stop_reason === 'refusal') return { error: 'declined', code: 'refusal' }
  return { ...readAnswer(content), searches: content.filter(b => b.type === 'server_tool_use').length, ms: Date.now() - t0, model: res?.model || model, engine: 'claude-web-search' }
}
