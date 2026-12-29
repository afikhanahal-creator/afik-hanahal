// Marketplace Control Center, stage 13 — new words for every upload (pure rules, tested in lib/market-words.test.mjs; the writer is `freshAd` in
// lib/marketing-server.js). The office (2026-12-27): "every ad is refreshed every few days and goes up again with different wording and photos; the price is
// always the one we set". Until now an upload again took the same saved text every time. The facts and the price never change here, only how they are told.
// It is for readers who already saw the ad, not a way past Facebook's duplicate check: an ad Facebook held is left for a person (lib/market-pilot.js).
import { dealText, numberCheck, clicheCheck, priceLeak, realPrice, propertyKind } from './marketing.js'
import { priceOf } from './market-sync.js'
import { priceText } from './market-price.js'

export const TURNS = ['scan', 'numbers', 'audience', 'questions', 'office'], KEEP = 5
const norm = s => String(s || '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const stamp = x => String(x.at || '')

/** what was already published or is waiting for this property, newest first → { titles, texts, count } (`count` = uploads with a text of ours) */
export function saidBefore(pid, { jobs = [], listings = [], self = '' } = {}) {
  const mine = jobs.filter(j => j.id !== self && String(j.pid) === String(pid) && ['publish', 'repost', 'edit'].includes(j.kind) && j.status !== 'cancelled')
  const words = mine.map(j => ({ at: j.endedAt || j.createdAt, title: j.pack?.title || j.edit?.title || '', text: j.pack?.text || j.edit?.text || '' })).filter(x => x.title || x.text)
  const ads = listings.filter(l => String(l.pid) === String(pid) && l.kind !== 'personal' && l.title).map(l => ({ at: l.listedAt, title: l.title, text: '' }))
  const all = [...words, ...ads].sort((a, b) => stamp(b).localeCompare(stamp(a))), uniq = list => [...new Map(list.filter(Boolean).map(t => [norm(t), t])).values()].slice(0, KEEP)
  return { titles: uniq(all.map(x => x.title)), texts: uniq(all.map(x => x.text)), count: words.length }
}
/** each upload tells it from another side, in turn */
export const turnOf = count => TURNS[count % TURNS.length]

/** may these words go up? → [] or what is wrong. A number the record doesn't have includes any other price. */
export function wordsProblems({ title = '', text = '' } = {}, p = {}, { said = { titles: [], texts: [] }, hidePrice = false } = {}) {
  const all = `${title}\n${text}`, out = [], deal = dealText(all, p)
  if (norm(title).length < 10 || title.length > 100) out.push('כותרת')
  if (text.trim().length < 80) out.push('תיאור קצר')
  if (!deal.ok || deal.wrong.length) out.push('סוג העסקה')
  // a house is never called a plot (2026-12-29: the words for a semi-detached villa came back titled "מגרש למכירה")
  if (propertyKind(p) !== 'land' && /מגרש|קרקע/.test(title)) out.push('סוג הנכס')
  if (hidePrice ? priceLeak(all, p).length : realPrice(p) && !priceLeak(text, p).length) out.push('מחיר')
  if (numberCheck(all, p).filter(n => !(hidePrice && priceLeak(n, p).length)).length) out.push('מספר שלא מופיע בנכס')
  if (clicheCheck(all).length) out.push('ביטוי שחוק')
  if (said.titles.some(t => norm(t) === norm(title)) || said.texts.some(t => norm(t) === norm(text))) out.push('אותו נוסח')
  return out
}
/** without AI: another title from the facts, and the middle of the office's own text in another order. The first and last paragraphs stay in place. */
export function turnWords(base = {}, titles = [], said = { titles: [] }, count = 0) {
  const used = new Set(said.titles.map(norm)), title = titles.find(t => !used.has(norm(t))) || base.title || ''
  const parts = String(base.text || '').split(/\n\s*\n/).map(s => s.trim()).filter(Boolean)
  if (parts.length < 4) return { title, text: String(base.text || '') }
  const mid = parts.slice(1, -1), k = 1 + (count % (mid.length - 1))
  return { title, text: [parts[0], ...mid.slice(k), ...mid.slice(0, k), parts.at(-1)].join('\n\n') }
}

/**
 * The price lock: words that were written while the property had another price → { ok } · { pack } (a person's words, with the number replaced) ·
 * { rewrite } (the cloud's words are written again) · { why } (a person has to look). The price field itself always comes from the system.
 */
export function lockPrice(pack, p) {
  const now = priceOf(p), was = Number(pack?.price) || 0
  if (!pack || pack.price == null || was === now) return { ok: true }
  if (!pack.by) return { rewrite: true }
  const next = { ...pack, title: priceText(pack.title, was, now), text: priceText(pack.text, was, now), price: now }
  return was && priceLeak(`${next.title}\n${next.text}`, { price: was }).length ? { why: 'המחיר במערכת השתנה, ובטקסט של המודעה עדיין כתוב המחיר הקודם. ערכו את המודעה' } : { pack: next }
}
