// "מרקטפלייס" → "מה עולה ומתי" (2026-12-23 — the office: "make it easy to understand which properties we publish, which one goes up and when,
// and show the photos and our personal items"). Pure rules: one row per PROPERTY (not per ad) with what is on air now and what goes up next,
// the coming uploads in order, and the account's personal items. The screen is src/MarketNow.jsx. Tested in lib/market-lineup.test.mjs.
import { isOpen } from './market-sync.js'

/** the actions that put an ad in front of people again; an edit, a price, a deletion or a pass in groups isn't "going up" */
export const GOES_UP = new Set(['publish', 'repost', 'renew'])
const RANK = ['live', 'review', 'pending', 'rejected']
const refOf = l => `${l.account}:${l.key}`

/** cards = MarketAds' cards ({ p, l, state, own }), order = queueOrder(), upOf(card) → the day its ad last went up */
export function lineup({ cards = [], order = [], jobs = [], upOf = c => c.l?.listedAt || '' } = {}) {
  const by = new Map()
  for (const c of cards) { if (!by.has(c.p.id)) by.set(c.p.id, []); by.get(c.p.id).push(c) }
  const rows = [...by.values()].map(list => {
    const p = list[0].p, ads = list.filter(c => c.l), best = RANK.map(s => ads.filter(c => c.state === s)).find(x => x.length) || ads
    const newest = [...best].sort((a, b) => String(upOf(b)).localeCompare(String(upOf(a))))[0] || null
    const mine = order.filter(x => x.job.pid === p.id && x.job.status !== 'approval'), next = mine.find(x => GOES_UP.has(x.job.kind)) || null
    const ask = jobs.find(j => j.pid === p.id && j.status === 'approval') || null
    return { id: p.id, p, card: newest || list[0], state: newest?.state || 'none', ads: ads.length, onAir: ads.some(c => c.state === 'live'), up: newest ? upOf(newest) : '', next, other: mine.filter(x => x !== next).length, ask }
  })
  const group = r => (r.next ? 0 : r.ask ? 1 : !r.ads ? 2 : 3)
  return rows.sort((a, b) => group(a) - group(b) || (a.next?.pos ?? 0) - (b.next?.pos ?? 0) || String(a.up || '9').localeCompare(String(b.up || '9')))
}

/** the coming uploads, in the order they will run, with the photo each goes up with: [{ job, at, running, pos, p, l, photo, photos }] */
export function upcoming({ order = [], properties = [], listings = [] } = {}) {
  return order.filter(x => GOES_UP.has(x.job.kind) && x.job.status !== 'approval').map(x => {
    const j = x.job, p = properties.find(z => z.id === j.pid) || null, l = listings.find(z => refOf(z) === j.ref) || null
    // a renewal keeps the ad's own photos; a new ad and an upload again take the request's, else the property's
    const list = j.kind !== 'renew' && j.pack?.photos?.length ? j.pack.photos : p?.images?.length ? p.images : [p?.image || l?.thumb].filter(Boolean)
    return { ...x, p, l, photo: list[0] || l?.thumb || '', photos: list.length }
  })
}

/** the account's ads that aren't real estate: the open ones (running first, newest first) and the ones that were sold or closed */
export function personalItems({ listings = [], order = [] } = {}) {
  const all = listings.filter(l => l.kind === 'personal' && l.status !== 'gone').map(l => ({ l, ref: refOf(l), next: order.find(x => x.job.ref === refOf(l) && x.job.status !== 'approval') || null }))
  const newest = (a, b) => String(b.l.listedAt || '').localeCompare(String(a.l.listedAt || ''))
  return {
    open: all.filter(x => isOpen(x.l)).sort((a, b) => Number(b.l.status === 'active') - Number(a.l.status === 'active') || newest(a, b)),
    closed: all.filter(x => !isOpen(x.l)).sort(newest),
  }
}
