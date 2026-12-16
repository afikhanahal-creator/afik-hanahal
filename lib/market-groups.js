// Marketplace Control Center, stage 9 — an ad also goes to Facebook groups (pure rules, tested in lib/market-groups.test.mjs; server
// lib/market-refresh-server.js; screen src/MarketGroups.jsx; the agent: "groups" in agent/README.md).
// Only through Facebook's own "List to more places" on the ad, only in groups the account is already in, and only in those a manager chose for that
// property. Few and relevant on purpose: PASS groups a time, one pass a day for the whole account, and a property rests REST_DAYS in each group.
import { adRef } from './market-leads.js'
import { ilDay } from './market-sync.js'
import { offMarket } from './market-refresh.js'

export const PASS = 5, REST_DAYS = 30, CHOOSE_MAX = 20, RULES_DAYS = 60, WAIT_AD_MS = 4 * 864e5, AFTER_MS = 60 * 60e3
const DAY = 864e5
const txt = (v, n = 200) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n)

/** Facebook's window shows no group ids, so a group is known by its name; two of the same name can't be told apart and are never used */
export function groupKey(name) {
  let a = 0xdeadbeef, b = 0x41c6ce57
  for (const ch of txt(name).toLowerCase()) { const c = ch.codePointAt(0); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677) }
  return `g${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`
}
/** what the agent read ∪ what was known: the window may show other groups for another ad, so nothing is dropped for not being seen once */
export function mergeGroups(old = [], read = [], now = Date.now()) {
  const by = new Map(old.map(g => [g.id, g])), seen = new Map()
  for (const r of (Array.isArray(read) ? read : []).slice(0, 1000)) { const name = txt(r?.name); if (name) seen.set(name, [...(seen.get(name) || []), r]) }
  for (const [name, rows] of seen) {
    const id = groupKey(name), r = rows[0], was = by.get(id) || {}, fb = /^[\w.-]{3,80}$/.test(r.fb || '') ? String(r.fb) : was.fb || ''
    by.set(id, { ...was, id, name, members: Math.max(0, Math.round(Number(r.members) || 0)) || was.members || 0, private: r.private === true, fb, twin: rows.length > 1, seenAt: new Date(now).toISOString() })
  }
  return [...by.values()]
}

// ── which groups fit a property ────────────────────────────────────────────────────────────────────
/** groups that say in their own name that a brokerage isn't welcome */
export const noBrokers = name => /(ללא|בלי|אין)\s+(דמי\s+)?תיווך|ללא מתווכ|אין כניסה למתווכ|ישירות מהבעל|אסור לפרסם|הודעות מתיווך|no (agents|brokers)/i.test(name)
const CITY = [
  ['הוד השרון', /הוד[- ]?השרון|הוד["״]ש/, 'sharon'], ['כפר סבא', /כפר[- ]?סבא|כפ?["״]ס|kfar ?saba/i, 'sharon'], ['רעננה', /רעננה|ra'?anana/i, 'sharon'],
  ['הרצליה', /הרצליה|hert?zell?i?ya/i, 'sharon'], ['רמת השרון', /רמת[- ]?השרון|רמה["״]ש/, 'sharon'], ['יהוד', /יהוד(?![א-ת])/, 'ono'], ['חדרה', /חדרה/, 'hadera'],
]
const AREA = { sharon: /(^|[^א-ת])[בה]?ה?שרון/, ono: /בקעת אונו/, hadera: /חוף הכרמל|מנשה/ }
const ELSEWHERE = /תל[- ]?אביב|ת["״]א|tel ?aviv|רמת[- ]?גן|גבעתיים|גוש דן|ראשון|ראשל|חולון|בת[- ]?ים|רחובות|באר יעקב|רמלה|לוד|נתניה|netanya|לב השרון|פתח|ירושלים|חיפה|חריש|דרום|צפון|דימונה|אשדוד|אור יהודה|קריי?ת אונו|גני תקווה|מרכז/i
const ESTATE = /נדל|דיר[הת](?![א-ת])|דירות|בתים|נכסים|וילות|השכרה|real ?estate|property|apartment|משרדים|מגרשים|immobilier/i
const OTHER = /רכב|רהיט|ריהוט|יד ?2|יד[- ]שני|נופש|דרושים|מסיבות|קבלנ|שותפים בלבד|פרסום עסקים/
const SALE = /מכירה|לקנות|קני[יה]|רכישה|sale|immobilier/i, RENT = /שכרה|rent/i
const WORK = /משרד|מסחרי|חנו[ית]|לוגיסט|תעשי|קליניק|office/i, HOME = /דיר|בתים|וילות|יוקרה|apartment/i, LAND = /מגרש|קרקע|נחל|משקים|land/i
/** how well a group fits, 0 = doesn't. The place first, then sale or rent, then homes, offices or land, and only then its size. */
export function fit(g = {}, p = {}) {
  const n = txt(g.name), at = `${p.location || ''}`, type = `${p.type || ''} ${p.title || ''}`
  if (!ESTATE.test(n) || OTHER.test(n) || noBrokers(n) || g.twin || g.blocked) return 0
  const rent = p.txType === 'rent'
  if (rent ? SALE.test(n) && !RENT.test(n) : RENT.test(n) && !SALE.test(n)) return 0
  const work = WORK.test(type), land = !work && LAND.test(p.type || '')
  if (work ? !WORK.test(n) && HOME.test(n) : (WORK.test(n) && !HOME.test(n))) return 0
  if (land ? HOME.test(n) && !LAND.test(n) : LAND.test(n) && !HOME.test(n)) return 0
  const city = CITY.find(([he]) => at.includes(he)), rest = n.replace(/(הוד|רמת|לב|חבצלת|גני)[- ]?השרון/g, ' ')
  const near = city?.[1].test(n) ? 10 : city && AREA[city[2]].test(rest) ? 6 : 0
  if (!near && (ELSEWHERE.test(n) || CITY.some(([, re]) => re.test(n)) || Object.values(AREA).some(re => re.test(rest)))) return 0
  return (near || 2) + (work && WORK.test(n) ? 4 : 0) + (land && LAND.test(n) ? 4 : 0) + Math.min(2, Math.log10((g.members || 1) / 1000 + 1))
}
export const suggest = (list = [], p = {}) => list.map(g => ({ g, s: fit(g, p) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).map(x => x.g)

// ── a property's groups ────────────────────────────────────────────────────────────────────────────
/** grant = { pid, groups: [key], auto, posted: { key: iso } } — what a manager approved, and when the property was last in each group */
export function cleanGrant(pid, b = {}, cur = {}, list = [], { by = '', now = Date.now() } = {}) {
  const known = new Map(list.map(g => [g.id, g])), want = [...new Set((Array.isArray(b.groups) ? b.groups : []).map(String))]
  if (want.length > CHOOSE_MAX) return { error: `אפשר לבחור עד ${CHOOSE_MAX} קבוצות לנכס` }
  const bad = want.find(k => !known.has(k) || known.get(k).twin || known.get(k).blocked || noBrokers(known.get(k).name))
  if (bad) return { error: known.has(bad) ? `אי אפשר לפרסם בקבוצה "${known.get(bad).name}"` : 'אחת הקבוצות כבר לא ברשימה. רעננו את הדף' }
  return { grant: { posted: {}, ...cur, pid: String(pid), groups: want, auto: b.auto === true, by: txt(by, 40), at: new Date(now).toISOString() } }
}
export const restsUntil = (grant, id) => { const t = Date.parse(grant?.posted?.[id] || ''); return Number.isFinite(t) ? t + REST_DAYS * DAY : 0 }
/** the groups of the next pass: approved, still allowed, not resting; those the property has never been in go first */
export function nextPass(list = [], grant = {}, now = Date.now()) {
  const known = new Map(list.map(g => [g.id, g]))
  return (grant?.groups || []).map(k => known.get(k)).filter(g => g && !g.twin && !g.blocked && !noBrokers(g.name) && restsUntil(grant, g.id) <= now)
    .sort((a, b) => restsUntil(grant, a.id) - restsUntil(grant, b.id)).slice(0, PASS)
}
/** one pass a day for the account: also one that may have happened */
export const passedToday = (jobs = [], now = Date.now()) => jobs.some(j => j.kind === 'groups' && j.acting && j.status !== 'running' && ilDay(Date.parse(j.endedAt || j.seenAt)) === ilDay(now))
/** may this pass go now? → { cancel } never · { hold } not yet · { ad, groups } */
export function passOf({ job, p, grant, list = [], listings = [], jobs = [], now = Date.now() }) {
  const off = offMarket(p)
  if (off) return { cancel: off }
  if (!grant?.groups?.length) return { cancel: 'לא אושרו קבוצות לנכס' }
  const groups = nextPass(list, grant, now)
  if (!groups.length) return { cancel: `הנכס כבר פורסם בכל הקבוצות שאושרו ב-${REST_DAYS} הימים האחרונים` }
  // an ad that is about to be replaced isn't sent anywhere; its new one will be
  if (jobs.some(j => j.id !== job?.id && j.pid === String(p.id) && ['repost', 'publish', 'remove'].includes(j.kind) && (j.status === 'running' || (j.status === 'waiting' && Date.parse(j.due) <= now + DAY)))) return { hold: 'קודם מסתיימת הפעולה האחרת בנכס' }
  const ads = listings.filter(l => l.pid === String(p.id) && l.status === 'active' && !l.review && !l.rejected && !(l.rental && p.txType !== 'rent')).sort((a, b) => String(b.listedAt).localeCompare(String(a.listedAt)) || (b.clicks || 0) - (a.clicks || 0))
  const ad = ads.find(l => adRef(l) === job?.ref) || ads[0]
  if (!ad) return now - Date.parse(job?.due || now) > WAIT_AD_MS ? { cancel: 'לא נמצאה מודעה פעילה לנכס' } : { hold: 'מחכים שהמודעה תופיע כפעילה בסנכרון' }
  return passedToday(jobs, now) ? { hold: 'היום כבר פורסם בקבוצות. ממשיכים מחר' } : { ad, groups }
}
/** what the agent gets about each group; rules that were read lately aren't read again */
export const briefGroups = (groups, now = Date.now()) => groups.map(g => ({ id: g.id, name: g.name, url: g.fb ? `https://www.facebook.com/groups/${g.fb}/about` : '', rulesRead: !!g.rulesAt && now - Date.parse(g.rulesAt) < RULES_DAYS * DAY }))

// ── what happened ──────────────────────────────────────────────────────────────────────────────────
/**
 * A report on a pass → { job, pause, mark: [key] = the property is (or may be) there now, read: [key], blocked: { key: why } }. A group the report
 * says nothing about after the go-ahead counts as posted, so nothing is ever posted twice on a guess.
 */
export function applyPass({ job, report = {}, now = Date.now() }) {
  const o = String(report.outcome || ''), note = txt(report.note, 400), by = new Map((Array.isArray(report.groups) ? report.groups : []).map(x => [String(x?.id || ''), x]))
  const rows = (job.groups || []).map(g => { const x = by.get(g.id), r = ['posted', 'pending', 'skipped', 'failed'].includes(x?.result) ? x.result : job.acting ? 'unknown' : 'skipped'; return { id: g.id, name: g.name, result: r === 'posted' || r === 'pending' ? (job.acting ? r : 'unknown') : r, why: txt(x?.why, 120), rules: x?.rules } })
  const is = (...r) => rows.filter(x => r.includes(x.result)), up = is('posted', 'pending'), unsure = is('unknown')
  const left = is('skipped', 'failed').filter(x => x.why).map(x => `${x.name}: ${x.why}`).join(' · ')
  const n = k => (k === 1 ? 'קבוצה אחת' : `${k} קבוצות`)
  const told = [up.length && `פורסם ב${up.length === 1 ? 'קבוצה אחת' : `-${n(up.length)}`}`, is('pending').length && `ב-${is('pending').length} מהן מחכים לאישור של מנהל הקבוצה`, left && `לא פורסם: ${left}`, note].filter(Boolean).join('. ')
  const out = (status, text, pause = '') => ({
    job: { ...job, groups: rows.map(({ rules, ...x }) => x), status, outcome: o || 'failed', note: txt(text, 600), endedAt: new Date(now).toISOString() }, pause,
    mark: [...up, ...unsure].map(x => x.id), read: rows.filter(x => x.rules === 'ok' || x.rules === 'no').map(x => x.id), blocked: Object.fromEntries(rows.filter(x => x.rules === 'no').map(x => [x.id, x.why || 'כללי הקבוצה לא מאפשרים'])),
  })
  if (o === 'blocked') return out('failed', told, note || 'פייסבוק ביקשה אימות או הציגה אזהרה')
  if (unsure.length || (up.length && (report.verified !== true || o !== 'grouped'))) return out('approval', `${told ? `${told}. ` : ''}אולי פורסם, אבל לא אומת. בדקו בפייסבוק`)
  return up.length ? out('done', told) : out('failed', told || 'לא פורסם באף קבוצה')
}
