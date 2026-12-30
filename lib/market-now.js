// Marketplace Control Center, stage 5 — what a person asks for with a button: renew an ad, take it down and publish it again, or publish a
// property that has no ad (pure rules, tested in lib/market-now.test.mjs; server lib/market-refresh-server.js; screen src/MarketAds.jsx).
// Also: is an ad running, in one word, and when a request is expected to happen. Taking an ad down can't be undone, so it happens only for ads
// a manager chose by name, once each; the repeating schedule (lib/market-refresh.js) only ever uses Facebook's own "Renew".
import { ilDay, isOpen, priceOf } from './market-sync.js'
import { adRef } from './market-leads.js'
import { readCover } from './market-cover.js'
import { priceProblem } from './market-price.js'
import { adProblem, offMarket, ilTime, OPEN, SEEN_MAX_MS } from './market-refresh.js'

export const KIND = { renew: 'חידוש', repost: 'הסרה והעלאה מחדש', publish: 'פרסום', remove: 'מחיקת מודעה', groups: 'פרסום בקבוצות', cover: 'החלפת תמונה ראשית', price: 'עדכון מחיר', edit: 'עריכת מודעה' }
/** kinds that use neither the day's cap of ads nor the hour between two (posting in groups has its own, stricter day: lib/market-groups.js) */
export const uncapped = kind => ['remove', 'groups', 'price', 'edit'].includes(kind)
/** the doorbell on the office's computer (agent/queue-watch.mjs, no AI) asks for due requests every 5 minutes in these hours; without it only the daily visits take them */
export const AGENT_HOURS = Array.from({ length: 14 }, (_, i) => i + 8), AGENT_EVERY = 5, VISITS = ['09:15', '13:15', '17:15'], GAP_MS = 60 * 60e3, LATE_MS = 75 * 60e3
/** an upload is done in the agent's own daily visits, one a visit; what the doorbell starts does the short actions (2026-12-30: every upload the doorbell
 * started went silent midway, every one in a visit was finished) */
export const UPLOADS = new Set(['publish', 'repost'])
const SLOTS = AGENT_HOURS.flatMap(h => Array.from({ length: 60 / AGENT_EVERY }, (_, i) => `${String(h).padStart(2, '0')}:${String(i * AGENT_EVERY).padStart(2, '0')}`))
export const REQUEST_MAX = 30, AHEAD_MAX_MS = 90 * 864e5, STALE_MS = 36 * 3600e3, REMOVE_MAX = 10
const NICE = { repost: 'המודעה החדשה', publish: 'המודעה', renew: 'החידוש', remove: 'המחיקה', cover: 'החלפת התמונה', price: 'עדכון המחיר', edit: 'העריכה' }
const txt = (v, n = 200) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n)

// ── is it running? ─────────────────────────────────────────────────────────────────────────────────
export const STATE = {
  live: { he: 'רצה', tone: 'green' }, review: { he: 'בבדיקה של פייסבוק', tone: 'amber' }, rejected: { he: 'פייסבוק חסמה', tone: 'red' }, pending: { he: 'לא רצה, בהמתנה', tone: 'amber' },
  sold: { he: 'לא רצה, נסגרה', tone: 'mute' }, out: { he: 'לא רצה, אזלה', tone: 'mute' }, gone: { he: 'לא רצה, הוסרה', tone: 'mute' }, none: { he: 'לא רצה, אין מודעה', tone: 'red' },
}
export function adState(l) {
  if (!l) return 'none'
  if (l.status === 'gone') return 'gone'
  if (l.rejected) return 'rejected'
  return l.status === 'active' ? (l.review ? 'review' : 'live') : STATE[l.status] ? l.status : 'none'
}
/** a property is as good as its best ad; one that only has closed ads isn't running */
export function propertyState(ads = []) { const s = ads.map(adState); return ['live', 'review', 'rejected', 'pending'].find(k => s.includes(k)) || 'none' }
/** nobody looked lately → what we say about it is a memory, not a fact */
export const isStale = (l, now = Date.now()) => !l?.seenAt || now - Date.parse(l.seenAt) > STALE_MS
export const adUrl = l => (l?.lid ? `https://www.facebook.com/marketplace/item/${l.lid}/` : `https://www.facebook.com/marketplace/you/selling?title_search=${encodeURIComponent(txt(l?.title, 40).split(' ').slice(0, 4).join(' '))}`)

// ── is the account really connected? ──
/** publishing, reposting and deleting need an account whose last read of Facebook was whole and fresh → '' or why not. A renewal changes nothing that can't be undone and doesn't ask. */
export function syncProblem(acc, now = Date.now()) {
  if (!acc) return 'החשבון בפייסבוק לא מחובר'
  if (acc.status !== 'connected') return 'החשבון בפייסבוק לא מחובר כרגע'
  if (!acc.syncedAt || now - Date.parse(acc.syncedAt) > STALE_MS) return 'אין סנכרון מהיום האחרון. לחצו "עדכון נתונים" וחכו שיסתיים'
  return acc.complete === true ? '' : 'הסנכרון האחרון לא היה מלא. לחצו "עדכון נתונים" וחכו שיסתיים'
}
/** the ad a person wrote or changed on the screen → { pack } in their words, with photos of this property only, or { error } */
export function cleanAd(p, ad = {}, by = '', now = Date.now(), symbolic = false) {
  const own = new Set(p?.images || []), photos = [...new Set(Array.isArray(ad.photos) ? ad.photos : [])].filter(u => own.has(u))
  if (txt(ad.title).length < 10) return { error: 'הכותרת קצרה מדי' }
  if (String(ad.text || '').trim().length < 20) return { error: 'התיאור קצר מדי' }
  if (!photos.length) return { error: 'צריך לבחור לפחות תמונה אחת' }
  const r = pack(p, { title: ad.title, text: ad.text, photos }, now, symbolic)
  return r?.photos.length ? { pack: { ...r, by: txt(by, 40) } } : { error: 'התמונות לא מתאימות לפרסום' }
}

// ── may this be done? ──────────────────────────────────────────────────────────────────────────────
/** `symbolic`: the ad goes up at ₪1, so the system's price isn't needed */
/** the town field holds the neighbourhood's name: Facebook's list of places doesn't have it, and the upload fails there (2026-12-18) */
const notTown = p => !!txt(p?.location) && txt(p.location) === txt(p.neighborhood)
export const missing = (p, symbolic = false) => [!symbolic && !priceOf(p) && 'מחיר', !txt(p?.location) ? 'עיר' : notTown(p) && `עיר (רשום "${txt(p.location, 40)}", שם השכונה)`, !(p?.images || []).length && 'תמונות'].filter(Boolean)
/** → '' or why not, in words for the screen */
export function problem(kind, p, ad, { listings = [], jobs = [], self = '', symbolic = false, now = Date.now() } = {}) {
  if (!KIND[kind]) return 'פעולה לא מוכרת'
  // a personal ad (not the office's real estate) may be bumped with Facebook's own Renew, and only that
  if (ad?.kind === 'personal') return personalProblem(kind, ad, jobs, self, now)
  if (!p) return 'המודעה לא משויכת לנכס'
  const off = offMarket(p), pid = String(p.id), busy = jobs.filter(j => OPEN.has(j.status) && !j.sim && j.id !== self && j.pid === pid && !(j.kind === 'groups' && j.status !== 'running'))
  // deleting is also for a property that was sold or hidden: that is when an ad should go
  if (kind === 'remove') {
    if (!ad || ad.pid !== pid || ad.kind === 'personal') return 'המודעה לא נמצאה'
    if (busy.some(j => j.ref === adRef(ad))) return 'כבר יש פעולה פתוחה למודעה הזו'
    if (!isOpen(ad)) return 'המודעה כבר סגורה'
    return !ad.seenAt || now - Date.parse(ad.seenAt) > SEEN_MAX_MS ? 'המודעה לא נבדקה ב-3 הימים האחרונים. צריך סנכרון' : ''
  }
  if (off) return off
  if (!['renew', 'cover', 'price', 'edit'].includes(kind)) { const m = missing(p, symbolic); if (m.length) return `חסר במערכת: ${m.join(', ')}` }
  if (kind === 'publish') {
    if (busy.length) return 'כבר יש פעולה פתוחה לנכס הזה'
    if (listings.some(l => l.pid === pid && isOpen(l))) return 'כבר יש מודעה פתוחה לנכס הזה'
    // published a moment ago and no read of Facebook since: the new ad just isn't on our list yet
    const last = Math.max(0, ...jobs.filter(j => j.pid === pid && j.status === 'done' && (j.kind === 'repost' || j.kind === 'publish')).map(j => Date.parse(j.endedAt) || 0))
    return last && now - last < 2 * 864e5 && !listings.some(l => Date.parse(l.seenAt) > last) ? 'פורסמה עכשיו. מחכים לסנכרון שיראה אותה' : ''
  }
  if (!ad || ad.pid !== pid) return 'המודעה לא נמצאה'
  // Facebook's Renew keeps the text and photos, so it can wait next to an edit of the same ad; anything that replaces or deletes the ad can't
  const beside = (a, b) => a !== b && ['edit', 'renew'].includes(a) && ['edit', 'renew'].includes(b)
  if (busy.some(j => j.ref === adRef(ad) && !beside(kind, j.kind))) return 'כבר יש פעולה פתוחה למודעה הזו'
  if (kind === 'price') return priceProblem(p, ad) || (!ad.seenAt || now - Date.parse(ad.seenAt) > SEEN_MAX_MS ? 'המודעה לא נבדקה ב-3 הימים האחרונים. צריך סנכרון' : '')
  if (kind === 'renew') return ad.status !== 'active' ? 'המודעה לא רצה, ולכן אין מה לחדש' : adProblem(p, ad, now)
  if (kind === 'edit') return adState(ad) !== 'live' ? 'אפשר לערוך רק מודעה שרצה עכשיו בפייסבוק' : !ad.lid ? 'המודעה בלי מזהה של פייסבוק. צריך סנכרון' : !ad.seenAt || now - Date.parse(ad.seenAt) > SEEN_MAX_MS ? 'המודעה לא נבדקה ב-3 הימים האחרונים. צריך סנכרון' : ''
  if (kind === 'cover') return adState(ad) !== 'live' ? 'המודעה לא רצה' : (p.images || []).length < 2 ? 'לנכס יש רק תמונה אחת במערכת' : adProblem(p, ad, now)
  if (!isOpen(ad)) return 'המודעה כבר סגורה'
  // a second open ad of the same property: Facebook holds the new one back as a duplicate (2026-12-19, 2026-12-20) → delete it first
  if (kind === 'repost' && twinsOf(pid, listings).some(l => adRef(l) !== adRef(ad) && !removing(l, jobs, self))) return TWIN_WHY
  return !ad.seenAt || now - Date.parse(ad.seenAt) > SEEN_MAX_MS ? 'המודעה לא נבדקה ב-3 הימים האחרונים. צריך סנכרון' : ''
}

// ── one open ad a property ─────────────────────────────────────────────────────────────────────────
export const TWIN_WHY = 'לנכס יש עוד מודעה פתוחה, ופייסבוק תחסום את החדשה ככפולה. קודם מוחקים את הכפולה'
/** the property's open ads (running or held): what Facebook compares a new ad with */
export const twinsOf = (pid, listings = []) => listings.filter(l => String(l.pid) === String(pid) && l.kind !== 'personal' && isOpen(l))
/** this ad already has its deletion asked for (the repost waits for it) */
const removing = (l, jobs = [], self = '') => jobs.some(j => j.kind === 'remove' && j.id !== self && j.ref === adRef(l) && (OPEN.has(j.status) || (j.status === 'done' && !untouched(j))))
/** "delete the duplicate, then upload again": the ad to delete is one of the property's open ads, and not the one that stays → '' or why not */
export function dedupeProblem(p, listings = [], keep = '', drop = '') {
  if (!p) return 'הנכס לא נמצא'
  const open = twinsOf(p.id, listings)
  if (!drop || !open.some(l => adRef(l) === drop)) return 'המודעה למחיקה לא נמצאה בין המודעות הפתוחות של הנכס'
  if (keep && keep === drop) return 'בוחרים למחיקה מודעה אחרת מזו שנשארת'
  if (keep && !open.some(l => adRef(l) === keep)) return 'המודעה שנשארת כבר לא פתוחה'
  return ''
}
/** a job that waits for another (the duplicate's deletion before a repost) → go once it was done, wait while it is open, cancel when it ended any other way */
export function afterState(job, jobs = []) {
  const ids = [].concat(job?.after || [])
  if (!ids.length) return { state: 'go', why: '' }
  const firsts = ids.map(id => jobs.find(j => j.id === id))
  if (firsts.every(f => f && f.status === 'done' && !untouched(f))) return { state: 'go', why: '' }
  if (firsts.every(f => f && (OPEN.has(f.status) || (f.status === 'done' && !untouched(f))))) return { state: 'wait', why: 'ממתינה שהמודעה הכפולה תימחק קודם' }
  return { state: 'cancel', why: 'המודעה הכפולה לא נמחקה, ולכן ההעלאה מחדש בוטלה כדי שפייסבוק לא תחסום אותה' }
}
/** it waits for a deletion that stopped and needs a person: until they decide it goes nowhere, so the screen gives it no time */
export const heldBy = (job, jobs = []) => jobs.find(x => x.status === 'approval' && [].concat(job?.after || []).includes(x.id)) || null
/** a deletion that didn't find its ad: a person who looked can say it is already gone, and what waited for it goes on */
export const maybeGone = j => j?.kind === 'remove' && j.status === 'approval' && j.outcome === 'not-found' && !j.acting
/** what a request that stopped asks of a person, in words (the computer's own note, with its ids, is the detail) */
export function askWhy(j) {
  if (maybeGone(j)) return 'המחשב לא מצא בפייסבוק את המודעה הישנה שביקשתם למחוק.'
  if (j?.outcome === 'not-found' && !j.acting) return 'המחשב לא מצא את המודעה בפייסבוק, ולא שינה כלום.'
  if (j?.outcome === 'mismatch' && !j.acting) return 'הפרטים במודעה לא תואמים למערכת, ולכן המחשב לא שינה כלום.'
  const n = txt(j?.note, 500); return n && n.length <= 110 && !/[A-Za-z]{4}|\d{9}/.test(n) ? n : 'לא ברור אם הפעולה הסתיימה. צריך לבדוק בפייסבוק.'
}
/** a personal ad: only Facebook's own Renew ("הקפצה"), on a running ad seen lately, one request at a time → '' or why not */
export function personalProblem(kind, ad, jobs = [], self = '', now = Date.now()) {
  if (kind !== 'renew') return 'בפריט אישי אפשר רק להקפיץ את המודעה (החידוש של פייסבוק)'
  if (jobs.some(j => OPEN.has(j.status) && !j.sim && j.id !== self && j.ref === adRef(ad))) return 'כבר יש פעולה פתוחה למודעה הזו'
  if (ad.status !== 'active') return 'המודעה לא רצה, ולכן אין מה להקפיץ'
  return !ad.seenAt || now - Date.parse(ad.seenAt) > SEEN_MAX_MS ? 'המודעה לא נבדקה ב-3 הימים האחרונים. צריך סנכרון' : ''
}
/** what the office's computer compares a personal ad with: the ad's own facts (there is no property) */
export const personalFacts = (ad = {}) => ({ id: '', type: 'פריט אישי', txType: 'sale', street: '', location: txt(ad.city || '', 60), price: Number(ad.price) || 0, rooms: '', size: '', status: '' })
/** when a person wants it: empty = as soon as possible → { due, error } */
export function dueOf(at, now = Date.now()) {
  if (!at?.day) return { due: new Date(now).toISOString() }
  const t = /^\d{4}-\d{2}-\d{2}$/.test(at.day) && /^([01]\d|2[0-3]):[0-5]\d$/.test(at.hour || '') ? ilTime(at.day, at.hour) : NaN
  if (!Number.isFinite(t)) return { error: 'התאריך או השעה לא תקינים' }
  if (t < now - 5 * 60e3) return { error: 'המועד שנבחר כבר עבר' }
  return t > now + AHEAD_MAX_MS ? { error: 'אפשר לתזמן עד 90 יום קדימה' } : { due: new Date(Math.max(t, now)).toISOString() }
}

// ── when will it happen? ───────────────────────────────────────────────────────────────────────────
/** the queue in order → { id: the visit of the agent it is expected in }. An estimate: the computer has to be on, and Facebook decides too. */
export function forecast(queue = [], { jobs = queue, cap = 3, left = 0, groupsLeft = 1, nextAt = null, now = Date.now(), fast = true, slots = fast ? SLOTS : VISITS } = {}) {
  const wait = queue.filter(j => j.status === 'waiting' && !j.sim && !heldBy(j, jobs)), out = {}, today = ilDay(now), visit = new Set(VISITS)
  let free = Date.parse(nextAt || 0) || 0   // an hour between two
  for (let d = 0; d < 120 && wait.length; d++) {
    const day = ilDay(Date.parse(`${today}T12:00:00Z`) + d * 864e5)
    let room = d ? cap : left, pass = d ? 1 : groupsLeft
    for (const h of slots) {
      const t = ilTime(day, h)
      // a deletion and a price use neither the day's cap nor the hour between two
      if (t > now) for (let k = wait.length - 1; k >= 0; k--) if (['remove', 'price', 'edit'].includes(wait[k].kind) && Date.parse(wait[k].due) <= t) out[wait.splice(k, 1)[0].id] = new Date(t).toISOString()
      const g = t > now && pass ? wait.findIndex(j => j.kind === 'groups' && Date.parse(j.due) <= t) : -1
      if (g >= 0) { out[wait.splice(g, 1)[0].id] = new Date(t).toISOString(); pass-- }
      const i = wait.findIndex(j => !uncapped(j.kind) && Date.parse(j.due) <= t && (visit.has(h) || !UPLOADS.has(j.kind)))
      if (t <= now || !room || i < 0 || free > t) continue
      out[wait.splice(i, 1)[0].id] = new Date(t).toISOString(); room--; free = t + GAP_MS
    }
  }
  return out
}

/** requests whose time came and nobody took, though the day's cap and the hour between two allowed it: the computer is off, or Chrome is closed */
export function late(jobs = [], { now = Date.now(), ok = true, fast = true } = {}) {
  const h = Number(new Date(now).toLocaleTimeString('en-GB', { hour: '2-digit', timeZone: 'Asia/Jerusalem' }).slice(0, 2))
  return !ok || h < AGENT_HOURS[0] + 2 || h > AGENT_HOURS[AGENT_HOURS.length - 1] ? [] : jobs.filter(j => j.status === 'waiting' && !j.sim && j.kind !== 'groups' && now - Date.parse(j.due) > (fast && !UPLOADS.has(j.kind) ? LATE_MS : 5 * 3600e3))
}
/** an ad at ₪1 says so in words: a buyer should never think it is the price */
export const ASK_LINE = 'המחיר בפנייה'
export const withAskLine = text => (/בפנייה|בהודעה פרטית|₪\s?\d[\d,.]{2,}|\d[\d,.]*\s?(₪|ש"ח|מיליון)|price on request/i.test(String(text || '')) ? String(text) : `${String(text || '').trim()}\n${ASK_LINE}`.trim())
/** what the cloud wrote → the ready ad: a title that names the street (that is how an ad is tied to its property), the text, the photos in order */
export function pack(p, { title = '', text = '', photos = [], warn = [] } = {}, now = Date.now(), symbolic = false) {
  const street = txt(p?.street, 60), t = txt(title, 100), need = street && !t.includes(street)
  if (!t || !String(text).trim()) return null
  return { at: new Date(now).toISOString(), price: priceOf(p), title: need ? `${t.slice(0, 98 - street.length).replace(/[\s,·|-]+$/, '')}, ${street}` : t, text: symbolic ? withAskLine(String(text).trim().slice(0, 2980)) : String(text).trim().slice(0, 3000), photos: photos.filter(u => /^https:/.test(String(u))).slice(0, 10), warn: warn.map(x => txt(x, 80)).filter(Boolean).slice(0, 5) }
}

// ── what happened ──────────────────────────────────────────────────────────────────────────────────
const snap = s => (s && typeof s === 'object' ? { title: txt(s.title, 160), price: Number(String(s.price ?? '').replace(/[^\d.]/g, '')) || 0, city: txt(s.city, 60), listedAt: txt(s.listedAt, 40), status: txt(s.status, 30) } : null)
const OK = { renew: 'refreshed', repost: 'reposted', publish: 'published', remove: 'removed', cover: 'covered', price: 'repriced', edit: 'edited' }
/** it stopped before touching anything: a person can close it, but it can't be told as done */
export const untouched = j => ['mismatch', 'not-found'].includes(j?.outcome) && !j.acting
/** a report on a person's request → { job, pause, counted }. Only a verified result is a success, and half a repost is never told as one. */
export function applyManual({ job, report = {}, now = Date.now() }) {
  const o = String(report.outcome || ''), note = txt(report.note, 500), at = new Date(now).toISOString()
  const seen = job.kind === 'cover' ? readCover(job, report.cover) : null
  const out = (status, n = note, x = {}) => ({ job: { ...job, ...(seen ? { covered: seen } : {}), status, endedAt: at, outcome: o || 'failed', note: n, before: snap(report.before) || job.before || null, after: snap(report.after) }, pause: '', counted: false, ...x })
  if (o === 'blocked') return out('failed', note, { pause: note || 'פייסבוק ביקשה אימות או הציגה אזהרה' })
  // a photo it wasn't given, or none named: somebody has to look at the ad
  if (o === 'covered' && job.kind === 'cover' && !seen) return out('approval', 'התמונה הראשית אולי הוחלפה, אבל לא ברור באיזו תמונה. בדקו בפייסבוק', { counted: true })
  if (o === 'unavailable' && job.kind === 'cover') return out('deferred', note || 'אין במודעה תמונה אחרת שמתאימה להיות ראשית')
  if (o === OK[job.kind]) { const counted = !uncapped(job.kind); return report.verified === true ? out('done', note, { counted }) : out('approval', note || `${NICE[job.kind]}: אולי בוצע, אבל לא אומת. בדקו בפייסבוק`, { counted }) }
  // the new ad is up and the old one is still there: two ads, and a person should know
  if (o === 'published' && job.kind === 'repost') return out('approval', note || 'המודעה החדשה עלתה, אבל הישנה לא הוסרה', { counted: true })
  // the old ad came down first and the new one didn't go up: the property has no ad now, and a person should know at once
  if (o === 'removed' && job.kind === 'repost') return out('approval', note || 'המודעה הישנה הוסרה, אבל החדשה לא עלתה. צריך לפרסם את הנכס', { counted: false })
  if (o === 'unavailable' && job.kind === 'renew') return out('deferred', note || `פייסבוק עוד לא מציעה חידוש למודעה הזו${/^\d{4}-\d{2}-\d{2}$/.test(report.availableOn || '') ? `. אפשר מ-${report.availableOn.split('-').reverse().join('.')}` : ''}`)
  if (o === 'mismatch' || o === 'not-found') return out('approval', note || (o === 'not-found' ? 'המודעה לא נמצאה בפייסבוק' : 'פרטי המודעה לא תואמים לנכס'))
  return out('failed', note || 'הפעולה לא בוצעה')
}

// ── Rule one before anything goes up: a main photo no other ad has (2026-12-20 — the office: "you must change the main photo and make
// sure it isn't in any other ad; that is rule number one before you publish or put in the queue") ──
// Every new ad and every repost gets a main photo that isn't the main photo of any other ad: not of the property's open ads (the one
// being replaced included), not of any other request in the queue, not of the property's ads of the last MAIN_DAYS days. It is never
// a way around Facebook's duplicate check: a property still has one open ad at a time (TWIN_WHY), and the old one is deleted first.
export const MAIN_DAYS = 60
const day0 = j => Date.parse(j.endedAt || j.createdAt || 0) || 0
const mainOfJob = j => j?.pack?.photos?.[0] || j?.edit?.photos?.[0] || j?.mainPhoto || ''
/** the photos in use as a main photo, for a request of property `p` → Set of addresses. `self` = the request itself (left out). */
export function mainsInUse(p, { jobs = [], listings = [], self = '', now = Date.now() } = {}) {
  const pid = String(p?.id ?? ''), used = new Set(), own = (p?.images || []).map(String)
  const put = u => { if (u) used.add(String(u)) }
  for (const j of jobs) {
    if (j.id === self || !['publish', 'repost', 'edit'].includes(j.kind)) continue
    const open = OPEN.has(j.status), done = j.status === 'done' && now - day0(j) < MAIN_DAYS * 864e5
    if (open || (done && String(j.pid) === pid)) put(mainOfJob(j))
  }
  const mine = listings.filter(l => String(l.pid) === pid && isOpen(l))
  for (const l of mine) {
    const c = Array.isArray(l.covers) ? l.covers.at(-1) : null
    if (c?.to) put(c.to)
  }
  // an open ad whose main photo the system never set (posted before this rule, or by hand): its first photo is the property's first one
  const known = jobs.some(j => String(j.pid) === pid && j.status === 'done' && ['publish', 'repost'].includes(j.kind) && mainOfJob(j) && now - day0(j) < MAIN_DAYS * 864e5)
  if (mine.some(l => !(Array.isArray(l.covers) && l.covers.length)) && !known && own[0]) put(own[0])
  return used
}
/** the order with a main photo nobody uses: the first photo of `photos` that isn't in `used` moves to the front → { photos, changed, was } | { error } */
export function freshMain(photos = [], used = new Set()) {
  const list = [...new Set(photos.map(String))]
  if (!list.length) return { error: 'אין תמונות לנכס' }
  if (!used.has(list[0])) return { photos: list, changed: false }
  const next = list.find(u => !used.has(u))
  if (!next) return { error: 'כל התמונות של הנכס כבר משמשות כתמונה ראשית במודעה אחרת. צריך להוסיף לנכס תמונה חדשה לפני הפרסום' }
  return { photos: [next, ...list.filter(u => u !== next)], changed: true, was: list[0] }
}

/**
 * …and when every photo was a main photo in the last MAIN_DAYS: the one that waited longest. Never the main photo of an ad that is open now or of another
 * request in the queue, and never the last one that was used, so an ad that goes up again always opens with another photo (2026-12-27).
 */
export function pickMain(photos = [], p, o = {}) {
  const first = freshMain(photos, mainsInUse(p, o))
  if (!first.error) return first
  const jobs = o.jobs || [], pid = String(p?.id ?? ''), own = jobs.filter(j => j.id !== o.self && String(j.pid) === pid && j.status === 'done' && ['publish', 'repost', 'edit'].includes(j.kind) && mainOfJob(j)).sort((a, b) => day0(b) - day0(a))
  const hard = mainsInUse(p, { ...o, jobs: [...jobs.filter(j => OPEN.has(j.status)), ...own.slice(0, 1)] }), last = u => own.filter(j => mainOfJob(j) === u).reduce((m, j) => Math.max(m, day0(j)), 0)
  const list = [...new Set(photos.map(String))], next = list.filter(u => !hard.has(u)).sort((a, b) => last(a) - last(b))[0]
  return next ? { photos: [next, ...list.filter(u => u !== next)], changed: next !== list[0], was: list[0], again: true } : first
}

// ── Editing an ad that runs (2026-12-20 — the office: "let me edit every ad: the text, the photos") ──
// The same ad stays on Facebook (its date, clicks and chats); the computer opens Facebook's own edit form and changes only what a person
// changed here: the title, the text, the photos (the property's own, ≤ 10, in this order). Price, city and the rest stay.
/** a person's edit → { edit: { title?, text?, photos? } } | { error } */
export function cleanEdit(p, ad = {}, e = {}, { symbolic = false } = {}) {
  const out = {}, own = new Set(p?.images || [])
  if (e.title != null && txt(e.title, 100) !== txt(ad.title, 100)) { const t = txt(e.title, 100); if (t.length < 10) return { error: 'הכותרת קצרה מדי' }; out.title = t }
  if (e.text != null && String(e.text).trim()) { const t = String(e.text).trim().slice(0, 3000); if (t.length < 20) return { error: 'התיאור קצר מדי' }; out.text = symbolic ? withAskLine(t) : t }
  if (Array.isArray(e.photos)) { const ph = [...new Set(e.photos.map(String))].filter(u => own.has(u)).slice(0, 10); if (!ph.length) return { error: 'צריך לבחור לפחות תמונה אחת' }; out.photos = ph }
  return Object.keys(out).length ? { edit: out } : { error: 'לא שונה דבר במודעה' }
}
