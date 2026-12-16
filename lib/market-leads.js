// Marketplace Control Center, stage 2 — which ad brought a lead (pure rules, tested in lib/market-leads.test.mjs).
// Two sources only, and the screen always says which: the ad's own tracking link (/m/<property code>-<ad code>, kept on the lead as
// utm_content), or a person's choice on the lead card, which always wins. A lead that came from Marketplace without either one belongs to
// no ad ("לא משויך"): the property, the time or the words of a chat are never used to guess one.
import { adCode, parseCode, ORIGIN } from './ads.js'
import { hash } from './market-sync.js'

/** an ad's own code. It comes from its row's key, so a new title, price or property doesn't change it */
export const adTag = l => hash(`${l.account}:${l.key}`)
export const adRef = l => `${l.account}:${l.key}`
/** the link for the ad's text: opens the property's page and says which ad it came from ('' until the ad has a property) */
export function linkOf(l, origin = ORIGIN) {
  const base = l?.pid ? adCode(l.pid, 'fb_market') : ''
  return base ? `${origin}/m/${base}-${adTag(l)}` : ''
}
/** the language an ad is written in, from its title */
export const langOf = t => (/[א-ת]/.test(t || '') ? 'he' : /[éèêàçù]|\b(maison|appartement|villa à|vendre|pièces)\b/i.test(t || '') ? 'fr' : 'en')
/**
 * A ready answer for Facebook's chat with the ad's own link, for a person to paste and send. Facebook shows a link inside an ad's text as plain
 * text (checked 2026-12-15), so the chat is where it can be opened. Only the property's address is in it: no price, no fact that can go stale.
 */
export function replyOf(l, place = '') {
  const link = linkOf(l)
  if (!link) return ''
  const he = `היי, תודה על הפנייה.\nכל התמונות והפרטים${place ? ` על ${place}` : ' על הנכס'} נמצאים כאן, ואפשר להשאיר שם טלפון ונחזור אליכם:`
  return `${{ he, en: 'Hi, thanks for your message.\nAll the photos and details are here. You can leave your phone number there and we will call you back:', fr: 'Bonjour, merci pour votre message.\nToutes les photos et les informations sont ici. Vous pouvez y laisser votre numéro et nous vous rappellerons :' }[langOf(l.title)]}\n${link}${langOf(l.title) === 'he' ? '' : '?lang=en'}`
}
/**
 * lead → { ref, how, pid, market }: how = person | link | none (a person said "not from an ad") | '' (no certain source).
 * `market` = it did come from Marketplace; `pid` = the property whose link was used, when the link wasn't one ad's.
 */
export function sourceOf(lead, ads = []) {
  const crm = lead?.crm_data || lead || {}, mark = crm.marketAd
  if (mark?.none) return { ref: '', how: 'none', pid: '', market: false }
  if (mark?.ref) return { ref: String(mark.ref), how: 'person', pid: '', market: true }
  const raw = String(crm.origin?.utm?.utm_content || '').toLowerCase(), c = raw.startsWith('ad-') ? parseCode(raw.slice(3)) : null
  if (!c || c.platform !== 'fb_market') return { ref: '', how: '', pid: '', market: String(crm.origin?.utm?.utm_medium || '') === 'marketplace' }
  const ad = c.ad ? ads.find(l => (l.tag || adTag(l)) === c.ad) : null
  return ad ? { ref: adRef(ad), how: 'link', pid: String(ad.pid || ''), market: true } : { ref: '', how: '', pid: c.pid, market: true }
}
export const LEAD_HOW = { link: 'לפי קישור המעקב', person: 'נבחר ידנית', none: 'סומן: לא ממודעה', '': 'לא משויך' }

const GOOD = new Set(['meeting', 'negotiating', 'won'])
/** a qualified lead: marked by a person, else it reached a meeting, a negotiation or a deal */
export function isQualified(lead) {
  const crm = lead?.crm_data || lead || {}
  if (crm.qualified === 'yes' || crm.qualified === 'no') return crm.qualified === 'yes'
  return GOOD.has(crm.leadStatus)
}
/** leads per ad: { byAd: { ref: { total, link, person, qualified, last, ids } }, loose: [ids], total }. One lead counts once, on one ad. */
export function leadsPerAd(leads = [], ads = []) {
  const byAd = {}, loose = [], seen = new Set()
  let total = 0
  for (const l of leads) {
    const id = String(l.id)
    if (seen.has(id)) continue
    seen.add(id)
    const s = sourceOf(l, ads)
    if (!s.market) continue
    total++
    if (!s.ref) { loose.push(id); continue }
    const a = (byAd[s.ref] ||= { total: 0, link: 0, person: 0, qualified: 0, last: '', ids: [] })
    a.total++; a[s.how]++; a.ids.push(id)
    if (isQualified(l)) a.qualified++
    if (String(l.created_at || '') > a.last) a.last = String(l.created_at)
  }
  return { byAd, loose, total }
}
/** is the ad's link known to be in its text? A person said so, or somebody already clicked it. Without it "0 leads" means nothing. */
export const linkIn = (l, clicks) => !!l?.linkedAt || Number(clicks?.total) > 0
