#!/usr/bin/env node
// The local side of the Marketplace sync: pairs this computer with the CRM and sends what Claude read in Chrome. It never opens a browser
// and never talks to Facebook (agent/README.md). The token is kept only on this computer, in the user's own folder.
//   node market-agent.mjs pair <code>     once, with the code from the CRM screen
//   node market-agent.mjs beat            am I needed? → prints { due }
//   node market-agent.mjs sync <folder>   listings.txt + ids.txt + read.json [+ chats.txt] [+ stats.txt] → parsed, checked, sent
//   node market-agent.mjs check <folder>  the same, but only prints what would be sent
//   node market-agent.mjs next            the next renewal to do, or why there is none
//   node market-agent.mjs acting <id>     right before the click: { go } — without go: true nothing is pressed
//   node market-agent.mjs removing <id> <file.json>   a repost only, after acting: may the old ad come down now (before the new one goes up)? { go }
//   node market-agent.mjs result <id> <file.json>   what happened: { outcome, verified, note, availableOn, before, after }
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const VERSION = '9'
const API = process.env.AFIK_API || 'https://www.afikhanahal.co.il/api/meta'
const FILE = join(homedir(), '.afik', 'market-agent.json')

const STATUS = { Active: 'active', 'In stock': 'active', Pending: 'pending', Sold: 'sold', Rented: 'sold', 'Out of Stock': 'out', 'Out of stock': 'out' }
const MONEY = /^₪[\d,]+(?:₪[\d,]+)?$/
const clicksOf = s => { const m = /^([\d,.]+)\s*(K)?\s+clicks? on listing$/i.exec(s); return m ? Math.round(Number(m[1].replace(/,/g, '')) * (m[2] ? 1000 : 1)) : null }
/** "12/15" has no year: the latest such day that isn't in the future */
export function dayOf(md, today) {
  const m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/.exec(md || '')
  if (!m) return ''
  const p = n => String(n).padStart(2, '0')
  if (m[3]) return `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${p(m[1])}-${p(m[2])}`
  const y = Number(today.slice(0, 4)), d = `${y}-${p(m[1])}-${p(m[2])}`
  return d <= today ? d : `${y - 1}-${p(m[1])}-${p(m[2])}`
}
/** the text of "Your listings" as Chrome shows it → the ads. An ad it can't read is counted in `skipped`, never made up. */
export function parseListings(text, { ids = [], today }) {
  const lines = String(text).split(/\r?\n/).map(s => s.trim()).filter(s => s && s !== '·')
  const out = []
  let skipped = 0, boosts = 0
  for (let i = 0; i < lines.length; i++) {
    if (!MONEY.test(lines[i])) continue
    const [price, was] = lines[i].match(/₪[\d,]+/g).map(x => Number(x.replace(/[₪,]/g, '')))
    const title = lines[i - 1], status = STATUS[lines[i + 1]], listed = /^·?\s*Listed on (\S+)/.exec(lines[i + 2] || '')
    // up to the next ad: where it is listed, its clicks, its buttons
    const rest = []
    for (let k = i + 2; k < lines.length && !(MONEY.test(lines[k]) && k > i + 2); k++) rest.push(lines[k])
    const boost = rest.includes('Boost listing')
    const post = boost ? ids[boosts++] || '' : ''
    if (!title || !status || !listed) { skipped++; continue }
    const clicks = rest.map(clicksOf).find(x => x != null)
    // Facebook's own line above the title. The duplicate line was seen on 2026-12-16; for other refusals the usual words are looked for
    const notice = lines[i - 2] || '', review = /^This listing is being reviewed/i.test(notice), rejected = /^(This|Your) listing .*(reject|declin|not approved|removed|goes against|violat)|looks like a duplicate|didn['’]t post it/i.test(notice)
    out.push({ post, title, price, ...(was ? { was } : {}), status, listedAt: dayOf(listed[1], today), clicks: clicks ?? null, groups: rest.some(r => /at least 1 group/.test(r)), rental: rest.includes('Mark as rented'), review, rejected })
  }
  return { listings: out, skipped, boosts }
}
/** Facebook's own "18 active listings" beside the list, or null when it isn't shown: the proof that no ad was missed */
export const declaredOf = text => { const m = /^([\d,]+) active listings?$/m.exec(String(text).replace(/\r/g, '')); return m ? Number(m[1].replace(/,/g, '')) : null }
/** "<count>\t<title>" per line — titles and counts only */
export const parseChats = text => String(text).split(/\r?\n/).map(l => /^\s*(\d+)\t(.+)$/.exec(l)).filter(Boolean).map(m => ({ n: Number(m[1]), title: m[2].trim().slice(0, 200) }))

/** "<Boost id>\t<photo address>" per line (pics.txt): the ad's first photo as "Your listings" shows it. Facebook's address expires in days, so the CRM keeps a copy */
const FB_PIC = /^https:\/\/[\w.-]+\.(?:fbcdn\.net|facebook\.com)\//
/** "<Boost id or ->\t<title>\t<price line>\t<photo address>" per card, in the page's order: every ad has a photo, a Boost button or not (sold, pending, out of stock) */
export const parsePicCards = text => String(text).split(/\r?\n/).map(l => l.split('\t').map(x => x.trim())).filter(p => p.length === 4 && p[1] && FB_PIC.test(p[3])).map(([id, title, price, pic]) => ({ id: /^\d{6,25}$/.test(id) ? id : '', title: title.slice(0, 200), price: Number((/₪([\d,]+)/.exec(price) || [])[1]?.replace(/,/g, '') ?? NaN), pic: pic.slice(0, 1500) }))
/** each ad gets its own photo: by its Boost id, else the next unused card with the same title and price */
export function attachPics(listings, text, aligned) {
  const byId = aligned ? parsePics(text) : new Map(), cards = parsePicCards(text), used = new Set()
  for (const l of listings) {
    if (l.post && byId.has(l.post)) { l.pic = byId.get(l.post); continue }
    const i = cards.findIndex((c, k) => !used.has(k) && c.title === l.title && c.price === l.price && (!c.id || !aligned || c.id === l.post))
    if (i >= 0) { used.add(i); l.pic = cards[i].pic }
  }
  return listings.filter(l => l.pic).length
}
export const parsePics = text => new Map(String(text).split(/\r?\n/).map(l => l.split('\t').map(x => x.trim())).filter(p => /^\d{6,25}$/.test(p[0]) && /^https:\/\/[\w.-]+\.(?:fbcdn\.net|facebook\.com)\//.test(p[1] || '')).map(p => [p[0], p[1].slice(0, 1500)]))
/** "<listing id>" of every ad whose window was opened, by its Boost id — the seventh column of stats.txt: the ad's own page on Facebook */
export const parseLids = text => new Map(String(text).split(/\r?\n/).map(l => l.split('\t')).filter(p => /^\d{6,25}$/.test(p[0]) && /^\d{6,25}$/.test((p[6] || '').trim())).map(p => [p[0], p[6].trim()]))
/** "<id>\t<title>\t<days>\t<clicks>\t<saves>\t<shares>[\t<listing id>]" per line, from each ad's statistics window; a number that wasn't there stays empty */
export const parseStats = text => String(text).split(/\r?\n/).map(l => l.split('\t')).filter(p => (p.length === 6 || p.length === 7) && /^\d+$/.test(p[2])).map(([post, title, days, clicks, saves, shares]) => { const n = v => (/^\d+$/.test(v.trim()) ? Number(v) : null); return { post: /^\d{6,25}$/.test(post) ? post : '', title: title.replace(/^[·\s]+/, '').trim().slice(0, 200), days: Number(days), clicks: n(clicks), saves: n(saves), shares: n(shares) } })

/** "<name>\t<4.6K members>\t<Public|Private>[\t<group id or address name>]" per line, from the "List to more places" window */
export const parseGroups = text => String(text).split(/\r?\n/).map(l => l.split('\t').map(x => x.trim())).filter(p => p[0] && /members?/i.test(p[1] || '')).map(([name, m, kind = '', fb = '']) => {
  const [, n, k] = m.match(/([\d.,]+)\s*([KM])?\s+member/i) || []
  return { name: name.slice(0, 200), members: Math.round(Number(String(n || 0).replace(/,/g, '')) * ({ K: 1e3, M: 1e6 }[String(k).toUpperCase()] || 1)) || 0, private: /private/i.test(kind), ...(fb ? { fb } : {}) }
})

export function build(dir, { today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date()) } = {}) {
  const file = n => (existsSync(join(dir, n)) ? readFileSync(join(dir, n), 'utf8') : null)
  const read = JSON.parse(file('read.json') || '{}'), text = file('listings.txt')
  const ids = (file('ids.txt') || '').split(/[\s,]+/).filter(x => /^\d{6,25}$/.test(x))
  const body = { version: VERSION, account: read.account, checks: read.checks, blocked: read.blocked === true, note: read.note || '', insights: read.insights || null }
  if (text == null) return body
  const p = parseListings(text, { ids, today })
  // an id is tied to its ad by order, so when the counts differ none is used rather than a wrong one
  const aligned = p.boosts === ids.length
  if (!aligned) for (const l of p.listings) l.post = ''
  // fewer running ads than Facebook counts = the page wasn't read to its end, whatever read.json says
  const declared = declaredOf(text), running = p.listings.filter(l => l.status === 'active').length, whole = declared == null || running >= declared
  const chats = file('chats.txt'), stats = file('stats.txt')
  const pics = file('pics.txt')
  if (pics != null) attachPics(p.listings, pics, aligned)
  if (stats != null) { const lids = parseLids(stats); for (const l of p.listings) if (l.post && lids.has(l.post)) l.lid = lids.get(l.post) }
  return { ...body, listings: p.listings, expected: p.listings.length + p.skipped, complete: read.complete === true && p.skipped === 0 && aligned && whole, note: [body.note, p.skipped ? `${p.skipped} מודעות לא נקראו` : '', aligned ? '' : 'מזהי המודעות לא תאמו', whole ? '' : `בפייסבוק ${declared} מודעות פעילות, ונקראו ${running}`].filter(Boolean).join(' · '), ...(chats != null ? { chats: parseChats(chats), chatsComplete: read.chatsComplete === true } : {}), ...(stats != null ? { periods: parseStats(stats) } : {}) }
}

export async function post(path, body, token) {
  const r = await fetch(`${API}/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body), signal: AbortSignal.timeout(45000) })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`)
  return d
}
async function main([cmd, arg, file]) {
  if (cmd === 'check') { const b = build(arg); return { account: b.account, checks: b.checks, complete: b.complete, note: b.note, listings: b.listings?.length, withId: b.listings?.filter(l => l.post).length, noClicks: b.listings?.filter(l => l.clicks == null).length, pics: b.listings?.filter(l => l.pic).length ?? null, chats: b.chats?.reduce((n, c) => n + c.n, 0) ?? null, stats: b.periods?.length ?? null } }
  if (cmd === 'pair') {
    if (!arg) throw new Error('חסר קוד. מפיקים אותו במסך "מרקטפלייס" ← חיבור מחשב')
    const { token } = await post('market-agent-pair', { code: arg })
    mkdirSync(join(homedir(), '.afik'), { recursive: true }); writeFileSync(FILE, JSON.stringify({ token }), { mode: 0o600 })
    return { ok: true, he: 'המחשב חובר ל-CRM' }
  }
  if (!existsSync(FILE)) throw new Error('המחשב עוד לא חובר ל-CRM. מפיקים קוד במסך "מרקטפלייס" ומריצים pair')
  const { token } = JSON.parse(readFileSync(FILE, 'utf8'))
  if (cmd === 'beat') return post('market-agent-beat', { version: VERSION }, token)
  if (cmd === 'sync') return post('market-agent-sync', build(arg), token)
  if (cmd === 'ready') return post('market-agent-ready', { version: VERSION }, token)
  if (cmd === 'next') return post('market-agent-next', { version: VERSION }, token)
  if (cmd === 'groups' && arg) return post('market-agent-groups', { list: parseGroups(readFileSync(arg, 'utf8')) }, token)
  if (cmd === 'acting' && arg) return post('market-agent-acting', { id: arg }, token)
  if (cmd === 'removing' && arg && file) return post('market-agent-acting', { id: arg, step: 'remove', newAd: JSON.parse(readFileSync(file, 'utf8')) }, token)
  if (cmd === 'result' && arg && file) return post('market-agent-result', { ...JSON.parse(readFileSync(file, 'utf8')), id: arg }, token)
  throw new Error('pair <code> | beat | check <folder> | sync <folder> | next | ready | acting <id> | removing <id> <file.json> | result <id> <file.json> | groups <file.txt>')
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2)).then(r => console.log(JSON.stringify(r, null, 1)), e => { console.error(e.message); process.exitCode = 1 })
