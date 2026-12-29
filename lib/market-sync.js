// Marketplace Control Center, stage 1 — the accounts, every ad on them, and which property each one sells (pure rules, tested in
// lib/market-sync.test.mjs; server lib/market-sync-server.js; screen src/MarketTab.jsx; the local reader agent/README.md).
// The ads are read on the office's computer by Claude Code + the Claude in Chrome extension, in a visible, signed-in Chrome, and sent here.
// Nothing is guessed: an ad is tied to a property only by its street, or by facts that fit one property alone; the rest waits for a person.
// A number Facebook doesn't show is null ("לא זמין"), never 0, and a partial read is never told as a full one.
import { addStart } from './market-since.js'
import { projectKeys, projectsInText, normText } from './project-chat.js'

const txt = (v, n = 200) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n)
const count = v => (v == null || v === '' || !Number.isFinite(Number(v)) || Number(v) < 0 ? null : Math.round(Number(v)))
const isDay = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && Number.isFinite(Date.parse(v))
export const ilDay = t => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t))
export const DAYS_KEEP = 400, LISTINGS_MAX = 400

// ── accounts ───────────────────────────────────────────────────────────────────────────────────────
export const ACCOUNT_STATUS = {
  connected: { he: 'מחובר ומאומת', tone: 'green' }, expired: { he: 'נדרשת התחברות מחדש', tone: 'red' }, permission: { he: 'חסרות הרשאות', tone: 'red' },
  chrome: { he: 'Chrome לא זמין', tone: 'amber' }, verify: { he: 'נדרשת בדיקה ידנית', tone: 'red' }, error: { he: 'תקלה', tone: 'red' }, stale: { he: 'לא נבדק לאחרונה', tone: 'amber' }, never: { he: 'עוד לא נבדק', tone: 'mute' },
}
/** the checks in order — the first that failed is the account's status; a check nobody made is not a pass */
export const CHECKS = [['chrome', 'Chrome פתוח', 'chrome'], ['extension', 'תוסף Claude פעיל', 'chrome'], ['facebook', 'פייסבוק מחוברת', 'expired'], ['identity', 'החשבון זוהה', 'verify'], ['marketplace', 'גישה למרקטפלייס', 'permission'], ['listings', 'המודעות נקראות', 'permission']]
export function cleanChecks(c = {}) { return Object.fromEntries(CHECKS.map(([k]) => [k, c?.[k] === true ? true : c?.[k] === false ? false : null])) }
export function statusOf(checks = {}, { blocked = false } = {}) {
  if (blocked) return 'verify'
  for (const [k, , st] of CHECKS) if (checks[k] !== true) return checks[k] === false ? st : 'error'
  return 'connected'
}
/** "connected" is only as good as its last real check */
export function shownStatus(acc, now = Date.now(), maxAgeMs = 30 * 3600e3) {
  if (!acc?.checkedAt) return 'never'
  return acc.status === 'connected' && now - Date.parse(acc.checkedAt) > maxAgeMs ? 'stale' : acc.status
}

// ── listings ───────────────────────────────────────────────────────────────────────────────────────
export const LISTING_STATUS = { active: 'פעילה', pending: 'בהמתנה', sold: 'נמכרה / נסגרה', out: 'אזלה', gone: 'לא מופיעה יותר' }
export const isLive = l => l?.status === 'active'
export const isOpen = l => l?.status === 'active' || l?.status === 'pending'
const digits = v => (/^\d{6,25}$/.test(String(v || '')) ? String(v) : '')
/** Facebook's photo address → the photo's own file name (the same photo keeps it; the address's signature changes), or '' */
export const picKey = u => { const m = /^https:\/\/[\w.-]+\.(?:fbcdn\.net|facebook\.com)\/[^?#]*\/([\w.-]{8,160}\.(?:jpe?g|png|webp))(?:[?#]|$)/i.exec(String(u || '')); return m ? m[1].replace(/[^\w.-]/g, '').slice(0, 120) : '' }
/** the ads whose photo should be copied now: a photo was read and it isn't the one already kept */
export const picsDue = (rows, max = 20) => rows.filter(l => l.pic && picKey(l.pic) && picKey(l.pic) !== l.thumbKey).slice(0, max)
export function cleanListing(r = {}) {
  return {
    post: digits(r.post), lid: digits(r.lid), title: txt(r.title, 200), price: count(r.price), was: count(r.was), status: ['active', 'pending', 'sold', 'out'].includes(r.status) ? r.status : 'active',
    listedAt: isDay(r.listedAt) ? r.listedAt : '', clicks: count(r.clicks), groups: r.groups === true, rental: r.rental === true, review: r.review === true, rejected: r.rejected === true,
    ...(picKey(r.pic) ? { pic: String(r.pic).slice(0, 1500) } : {}),
  }
}
/**
 * What was read against what is stored → { next, added, changed, gone }. The same ad is recognised by its Facebook id; an ad without one
 * (sold, pending) by its title and date, then by a title only one ad carries — so an edited title or a closed ad never makes a second row.
 */
export function reconcile({ stored = [], incoming = [], account, complete = false, now = Date.now() }) {
  const day = ilDay(now), at = new Date(now).toISOString()
  const rows = incoming.map(cleanListing).filter(r => r.title).slice(0, LISTINGS_MAX)
  const left = new Map(stored.map(s => [s.key, s])), pair = new Map()
  const pass = same => rows.forEach((r, i) => {
    if (pair.has(i)) return
    const hits = [...left.values()].filter(s => same(r, s))
    if (hits.length) { pair.set(i, hits[0]); left.delete(hits[0].key) }
  })
  pass((r, s) => !!r.post && r.post === s.post)
  pass((r, s) => !!r.lid && r.lid === s.lid)
  const clash = (r, s) => !!r.post && !!s.post && r.post !== s.post        // two ids = two ads, whatever the title says
  pass((r, s) => !clash(r, s) && r.title === s.title && r.listedAt === s.listedAt)
  pass((r, s) => !clash(r, s) && r.title === s.title && rows.filter(x => x.title === r.title).length === 1 && stored.filter(x => x.title === r.title).length === 1)
  const taken = new Set(stored.map(s => s.key)), next = [], added = [], changed = []
  rows.forEach((r, i) => {
    const s = pair.get(i)
    let key = s?.key
    if (!key) { const base = r.post || r.lid || `t${hash(`${r.title}|${r.listedAt}`)}`; key = base; for (let n = 2; taken.has(key); n++) key = `${base}-${n}`; taken.add(key) }
    const days = { ...(s?.days || {}) }
    if (r.clicks != null) days[day] = r.clicks
    const keep = Object.keys(days).sort().slice(-DAYS_KEEP)
    const titles = [...new Set([...(s?.titles || []), ...(s && s.title !== r.title ? [s.title] : [])])].slice(-8)
    const starts = s ? addStart(s, r.listedAt) : addStart({}, r.listedAt)
    const row = { ...(s || { firstSeen: at, pid: '', how: '', kind: '' }), ...r, key, account, post: r.post || s?.post || '', lid: r.lid || s?.lid || '', titles, starts, days: Object.fromEntries(keep.map(k => [k, days[k]])), seenAt: at, goneAt: null }
    if (!s) added.push(key)
    else {
      const diff = ['title', 'price', 'status'].filter(k => s[k] !== r[k])
      if (diff.length) { changed.push(key); row.changes = [...(s.changes || []), { at, ...Object.fromEntries(diff.map(k => [k, [s[k] ?? null, r[k]]])) }].slice(-30) }
    }
    next.push(row)
  })
  // an ad that wasn't there is "gone" only when the whole list was really read
  const gone = []
  for (const s of left.values()) {
    if (complete && s.status !== 'gone') { gone.push(s.key); next.push({ ...s, status: 'gone', goneAt: at, changes: [...(s.changes || []), { at, status: [s.status, 'gone'] }].slice(-30) }) } else next.push(s)
  }
  return { next, added, changed, gone }
}
export function hash(s) { let h = 0x811c9dc5; for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0 } return h.toString(36) }
/** a "full" read that lost most of what was there a moment ago is not believed */
export const suspicious = (incoming, stored) => { const had = stored.filter(s => s.status !== 'gone').length; return had >= 6 && incoming < had * 0.5 }

// ── which property an ad sells ─────────────────────────────────────────────────────────────────────
// real-estate words; an ad with none of them (a car, furniture) is not the office's
const RE_WORDS = /(?:^|[^א-ת])ה?(?:דיר[הת]|דירות|בית|בתים|משרדי?ם?|מגרשי?ם?|חנו(?:ת|יות)|דופלקס|טריפלקס|סטודיו|יחידת דיור|מיני פנטהאוז|קרקע|נכס|ויל[הת]|קוטג|פנטהאוז|דו.?משפחתי|נחלה|חדרים|חד['׳])(?![א-ת])|\bbeds?\b|\bbaths?\b|apartment|condo|\b(?:house|villa|townhouse|penthouse|duplex|cottage|bedrooms?|real estate)\b|maison|appartement|pièces/i
export const looksRealEstate = t => RE_WORDS.test(` ${t} `)
const nums = t => (String(t).replace(/,/g, '').match(/\d+(?:\.\d+)?/g) || []).map(Number)
const streetLabel = p => txt(p.street, 80).replace(/\s+0$/, '').replace(/^ה(?=[א-ת]{3,}\s+\d)/, '')
export function matcher(properties = []) {
  // a street without a number ("אור ים") is recognised too; a street named with and without ה is the same street
  const labels = properties.filter(p => txt(p.street)).map(p => ({ id: String(p.id), name: streetLabel(p), aliases: [txt(p.street, 80).replace(/\s+0$/, '')] }))
  const keys = projectKeys(labels)
  return title => {
    const byStreet = [...projectsInText(title, keys)]
    if (byStreet.length === 1) return { pid: byStreet[0], how: 'street', sure: true }
    if (byStreet.length > 1) return { options: byStreet }
    // no street: the city with the rooms and the built area, when exactly one property has all three
    const t = normText(title), n = nums(title)
    const fit = properties.filter(p => txt(p.location) && t.includes(normText(p.location).split(' ')[0]) && Number(p.rooms) > 0 && n.includes(Number(p.rooms)) && Number(p.size) > 0 && n.includes(Number(p.size)))
    if (fit.length === 1) return { pid: String(fit[0].id), how: 'facts', sure: true }
    // the record keeps m² and the ad says dunams (2026-12-29: "31.94 דונם" for 31,941 m² was "not on the air"): either one counts
    const sizeIn = (v, list) => v > 0 && list.some(x => x === v || (v >= 1000 && Math.abs(x - v / 1000) < 0.006))
    // land has no rooms and often no street: the city with its size in dunams or m², when exactly one plot has it
    const figure = v => Number(String(v ?? '').replace(/[^\d.]/g, '')) || 0, land = /קרקע|מגרש|דונם|חלקה/.test(t) ? properties.filter(p => !Number(p.rooms) && txt(p.location) && t.includes(normText(p.location)) && [p.dunams, p.plotSqm, p.size].some(v => sizeIn(figure(v), n))) : []
    if (land.length === 1) return { pid: String(land[0].id), how: 'facts', sure: true }
    return { options: [...new Set([...fit, ...land].map(p => String(p.id)))] }
  }
}
export const HOW = { street: 'לפי הרחוב', facts: 'לפי עיר ושטח', person: 'שויכה ידנית' }
/** every ad's kind and property; what a person decided is never touched */
export function assign(listings, properties) {
  const match = matcher(properties), ids = new Set(properties.map(p => String(p.id)))
  return listings.map(l => {
    if (l.how === 'person' && (!l.pid || ids.has(l.pid))) return l
    const m = match([l.title, ...(l.titles || [])].find(t => match(t).sure) || l.title)
    if (m.sure) return { ...l, pid: m.pid, how: m.how, kind: 'property', options: [] }
    return { ...l, pid: '', how: '', kind: looksRealEstate(l.title) ? 'unassigned' : 'personal', options: m.options || [] }
  })
}

// ── chats: how many, per ad title — never who or what ──────────────────────────────────────────────
/** [{ title, n }] from the inbox → chats per property; a title we don't know is only counted, its text is not kept */
export function chatCounts(list = [], listings = [], properties = []) {
  const byTitle = new Map(), match = matcher(properties)
  for (const l of listings) for (const t of [l.title, ...(l.titles || [])]) { const k = normText(t).slice(0, 40), had = byTitle.get(k); if (!had || (!had.pid && l.pid)) byTitle.set(k, l) }
  const out = { total: 0, byProperty: {}, personal: 0, unassigned: 0, unknown: 0 }
  for (const c of Array.isArray(list) ? list.slice(0, 300) : []) {
    const n = count(c?.n) || 0, title = txt(c?.title, 200)
    if (!n) continue
    out.total += n
    const l = byTitle.get(normText(title).slice(0, 40)), pid = l ? l.pid : (match(title).sure ? match(title).pid : '')
    if (pid) out.byProperty[pid] = (out.byProperty[pid] || 0) + n
    else if (l) out[l.kind === 'personal' ? 'personal' : 'unassigned'] += n
    else out.unknown += n
  }
  return out
}

// ── the report ─────────────────────────────────────────────────────────────────────────────────────
export const onMarket = p => !!p && p.published !== false && /בשיווק/.test(String(p.status || ''))
export const priceOf = p => { const n = Number(String(p?.price ?? '').replace(/[^\d.]/g, '')); return n >= 100 ? n : 0 }
/** ₪1 in an ad = the office chose not to show the price; it is never a mistake to correct */
export const SYMBOLIC = 1
export function report({ accounts = [], listings = [], properties = [], now = Date.now() }) {
  const here = listings.filter(l => l.status !== 'gone'), ours = here.filter(l => l.kind !== 'personal'), open = ours.filter(isOpen)
  const per = new Map()
  for (const l of open) if (l.pid) per.set(l.pid, [...(per.get(l.pid) || []), l])
  const market = properties.filter(onMarket)
  return {
    accounts: accounts.length, verified: accounts.filter(a => shownStatus(a, now) === 'connected').length,
    found: here.length, live: ours.filter(isLive).length, personal: here.length - ours.length, gone: listings.length - here.length,
    matched: ours.filter(l => l.pid).length, properties: per.size, unassigned: ours.filter(l => !l.pid).map(l => l.key),
    without: market.filter(p => !per.has(String(p.id))).map(p => ({ pid: String(p.id), missing: [!(p.images || []).length && 'תמונות'].filter(Boolean) })),
    duplicates: [...per].filter(([, l]) => l.length > 1).map(([pid, l]) => ({ pid, n: l.length })),
    noData: ours.filter(l => l.clicks == null).length,
    priceGaps: open.filter(l => { const p = properties.find(x => String(x.id) === l.pid); return p && priceOf(p) && l.price != null && l.price !== SYMBOLIC && l.price !== priceOf(p) }).map(l => l.key),
    offMarket: open.filter(l => l.pid && !onMarket(properties.find(p => String(p.id) === l.pid))).map(l => l.key),
  }
}
/** how often the list is read: 4 = at every visit of the agent (three a day) · 12 · 24 · 0 (only by hand) — and whether a read is due now */
export const cleanEvery = v => ([0, 4, 12, 24].includes(Number(v)) ? Number(v) : 4)
export function syncDue({ every = 4, lastAt = null, requestedAt = null }, now = Date.now()) {
  if (requestedAt && (!lastAt || Date.parse(requestedAt) > Date.parse(lastAt))) return 'requested'
  if (!every) return ''
  return !lastAt || now - Date.parse(lastAt) >= every * 3600e3 - 30 * 60e3 ? 'scheduled' : ''
}
/** the long part (every ad's statistics, the chats) is read once a day; the list alone is short, so it can be read at every visit */
export const statsDue = ({ statsAt = null }, now = Date.now()) => !statsAt || now - Date.parse(statsAt) >= 23.5 * 3600e3
