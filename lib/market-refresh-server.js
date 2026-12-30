// Marketplace Control Center, stage 4 — the server (rules: lib/market-refresh.js). Storage = app_settings, no new table:
//   rfp:<property id>  one property's plan        rfj:<job id>  one job of the queue, with its log
//   mkg:<property id>  the Facebook groups a manager approved for it, and when it was last in each      mkt_groups  the groups the account is in
//   refresh_settings   { mode, paused, reason, tested }        refresh_running  the job being done (the row itself is the lock)
// The ads are the synced ones (mkl:*), and the computer's token is the one of lib/market-sync-server.js. The daily cap and the gap are the
// publishing guard's (lib/publish-guard.js), shared with every Marketplace publish that was marked by hand.
import * as M from './market-sync.js'
import * as M2 from './market-sync-server.js'
import * as R from './market-refresh.js'
import * as N from './market-now.js'
import * as G from './market-groups.js'
import * as P from './market-pilot.js'
import { checkPrice, priceAds } from './market-price.js'
import { lockPrice, saidBefore } from './market-words.js'
import { addCover, nextCover, photosOf } from './market-cover.js'
import { adRef } from './market-leads.js'
import { addStart, sinceAll } from './market-since.js'
import { accountState, cleanGuard, noteManual } from './publish-guard.js'

const PLAN = 'rfp:', JOB = 'rfj:', SET = 'refresh_settings', RUN = 'refresh_running', BELL = 'market_bell', TICKED = 'market_ticked', TOLD = 'market_late_told', ASKED = 'market_asked', ACCOUNT = 'manual:fb_market', GRANT = 'mkg:', GROUPS = 'mkt_groups', PILOT = 'mkt_pilot'
const iso = t => new Date(t).toISOString()
async function get(c, key) { const { data, error } = await c.from('app_settings').select('value').eq('key', key).maybeSingle(); if (error) throw new Error(error.message); return data?.value ?? null }
async function put(c, key, value) { const { error } = await c.from('app_settings').upsert({ key, value, updated_at: iso(Date.now()) }, { onConflict: 'key' }); if (error) throw new Error(error.message) }
async function all(c, prefix) { const { data, error } = await c.from('app_settings').select('key,value').like('key', `${prefix}%`); if (error) throw new Error(error.message); return (data || []).map(r => r.value).filter(Boolean) }
const del = (c, key) => c.from('app_settings').delete().eq('key', key)
export const getSettings = async c => R.cleanSettings((await get(c, SET)) || R.DEFAULT_SETTINGS)
// an unreadable properties table must never look like "every property is gone"
async function world(c, deps) {
  const properties = await deps.properties()
  if (!Array.isArray(properties) || !properties.length) throw new Error('לא הצלחנו לקרוא את הנכסים מהמערכת')
  return { properties, listings: M.assign(await all(c, 'mkl:'), properties) }
}
const planOf = async (c, pid) => (await get(c, PLAN + pid)) || { ...R.DEFAULT_PLAN, pid }
/** the Facebook accounts that were read, and which one publishes when nobody chose */
async function accounts(c) { const [list, set] = await Promise.all([all(c, 'mka:'), get(c, 'mkt_sync')]); return { list, main: list.find(a => a.id === set?.defaultAccount) || list[0] || null } }
const needsSync = kind => ['publish', 'repost', 'remove', 'groups', 'cover', 'edit'].includes(kind)
const groupList = async c => (await get(c, GROUPS))?.list || []
/** the property is (or may be) in these groups now: it rests there */
async function markPosted(c, pid, ids, now) { if (!ids.length) return; const g = await get(c, GRANT + pid); if (g) await put(c, GRANT + pid, { ...g, posted: { ...g.posted, ...Object.fromEntries(ids.map(id => [id, iso(now)])) } }) }
const getPilot = async c => ({ ...P.DEFAULT_PILOT, ...((await get(c, PILOT)) || {}) })
const pilotWorld = (pilot, w, jobs, now) => ({ pilot, ...w, jobs, advice: Object.fromEntries(sinceAll(w.listings, { now }).map(x => [x.ref, x.advice])), now })
/** the autopilot's own requests for today; an account that can't be trusted right now (not connected, no whole sync) gets none */
async function fly(c, w, jobs, now) {
  const pilot = await getPilot(c)
  if (!pilot.on) return []
  const acc = await accounts(c), made = []
  for (const r of P.pilotDue(pilotWorld(pilot, w, jobs, now))) {
    const ad = w.listings.find(l => adRef(l) === r.ref) || null, from = ad ? acc.list.find(a => a.id === ad.account) : acc.main, due = r.day > M.ilDay(now) ? iso(R.ilTime(r.day, '08:00')) : iso(now)
    if (N.syncProblem(from, now)) continue
    // the id holds the ad and the day, and it is inserted: two clocks at the same moment can't ask twice
    const j = R.newJob(`${r.pid}-${r.day}-pilot-${r.kind}${ad ? `-${ad.key}` : ''}`.replace(/[^\w-]/g, ''), { pid: r.pid }, ad, { sim: false, manual: true, pilot: true, kind: r.kind, due, createdAt: iso(now), by: `${P.PILOT_BY} (${pilot.by})`, account: from.id, ...(r.symbolic && ['repost', 'publish'].includes(r.kind) ? { symbolic: true } : {}) })
    const { error } = await c.from('app_settings').insert({ key: JOB + j.id, value: j, updated_at: iso(now) })
    if (!error) { made.push(j.id); jobs.push(j) }
  }
  return made
}
/** a request for an ad that was replaced since (another upload of the same property): it goes to the property's one open ad, unless that one is new */
function aim(j, listings, jobs, now) {
  if (!j.manual || !['repost', 'renew'].includes(j.kind) || !j.pid || listings.some(l => adRef(l) === j.ref && ['active', 'pending'].includes(l.status))) return
  const open = N.twinsOf(j.pid, listings), last = Math.max(0, ...jobs.filter(x => x.pid === j.pid && x.status === 'done' && N.UPLOADS.has(x.kind)).map(x => Date.parse(x.endedAt) || 0))
  if (open.length !== 1 || now - Math.max(last, Date.parse(`${open[0].listedAt || '1970-01-01'}T00:00:00Z`)) < FRESH_MS) return
  Object.assign(j, { was: j.ref, ref: adRef(open[0]), title: String(open[0].title || '').slice(0, 160) })
}
const FRESH_MS = 3 * 864e5
/** another main photo: it still fits only while the ad is weak (or its earlier photo did better) → { pick } or { why } */
const coverNow = (p, ad, listings, jobs, now) => { const pick = ad && nextCover(p, ad, { advice: sinceAll(listings, { now }).find(x => x.ref === adRef(ad))?.advice, jobs, now }); return pick ? { pick } : { why: 'המודעה כבר לא צריכה תמונה ראשית אחרת' } }
/** one request for a pass over the property's approved groups; a second one while the first waits changes nothing */
async function queuePass(c, pid, o, now) {
  if ((await all(c, `${JOB}${pid}-`)).some(j => j.kind === 'groups' && R.OPEN.has(j.status))) return ''
  const j = { ...R.newJob(`${pid}-${M.ilDay(now)}-groups-${now.toString(36)}`, { pid }, null, { sim: false, manual: true, kind: 'groups', createdAt: iso(now) }), ...o }
  const { error } = await c.from('app_settings').insert({ key: JOB + j.id, value: j, updated_at: iso(now) })
  return error ? '' : j.id
}
const tell = (deps, text) => (deps.notify ? Promise.resolve(deps.notify(text)).catch(() => {}) : null)
const counted = (c, pid, now) => noteManual(c, { platform: 'fb_market', pid, by: 'agent', now })
async function limits(c, listings, plans, now, jobs = null) {
  const [s, log] = await Promise.all([get(c, 'publish_guard'), get(c, 'publish_guard_log')]), st = accountState({ log: log || [], settings: cleanGuard(s || {}), account: ACCOUNT, now })
  const used = st.used + R.postedToday(listings, plans, now, jobs || (await all(c, JOB))), left = Math.max(0, st.cap - used)
  return { ...st, used, left, ...(st.ok && !left ? { ok: false, code: 'quota', reason: `היום כבר פורסמו או חודשו ${used} מודעות. המגבלה הפנימית שלנו היא ${st.cap} ביום` } : {}) }
}

/** a person's request was really done: the CRM asks for a fresh read, so the screen soon shows Facebook and not our memory of it */
const wantSync = async (c, now) => put(c, 'mkt_sync', { ...((await get(c, 'mkt_sync')) || {}), requestedAt: iso(now) })
/** a renewal that was seen starts a new count of clicks on the ad (lib/market-since.js) */
async function renewed(c, ref, now) { const l = ref && (await get(c, `mkl:${ref}`)); if (l) await put(c, `mkl:${ref}`, { ...l, starts: addStart(l, M.ilDay(now)) }) }

/**
 * The cloud's part of a request: the ad's title, text and order of photos are written the moment it is asked for, so the computer only has to
 * post it. `deps.write(pid)` → { title, text, photos, warn } | { error }. One that failed is tried again by the clock, three times.
 */
export async function prepare(c, deps, ids = null, { now = Date.now(), max = 2 } = {}) {
  const jobs = (await all(c, JOB)).filter(j => j.manual && j.status === 'waiting' && ['publish', 'repost'].includes(j.kind) && !j.pack && (j.packTries || 0) < 3 && (!ids || ids.includes(j.id))).sort((x, y) => String(x.due).localeCompare(String(y.due))).slice(0, max)   // what goes up first is written first
  if (!jobs.length || !deps.write) return { made: 0 }
  const w = await world(c, deps), list = w.properties, done = {}, every = await all(c, JOB), pilot = await getPilot(c)
  let made = 0
  for (const j of jobs) {
    const p = list.find(x => String(x.id) === j.pid), r = done[j.pid] || (done[j.pid] = await deps.write(j.pid, j.pilot && pilot.words === false ? {} : { said: saidBefore(j.pid, { jobs: every, listings: w.listings, self: j.id }), symbolic: j.symbolic === true }).catch(e => ({ error: e.message })))
    let pack = r.error ? null : N.pack(p, r, now, j.symbolic === true)
    const cur = await get(c, JOB + j.id)   // it may have been taken or cancelled while the text was written
    if (cur?.status !== 'waiting') continue
    // rule one: a main photo that no other ad has
    const fm = pack ? N.pickMain(pack.photos, p, { jobs: every, listings: w.listings, self: j.id, now }) : null
    if (fm?.error) { await put(c, JOB + j.id, { ...cur, status: 'approval', note: fm.error, packTries: (cur.packTries || 0) + 1 }); continue }
    if (fm) pack = { ...pack, photos: fm.photos, ...(fm.changed ? { mainFrom: fm.was } : {}) }
    const next = { ...cur, ...(pack ? { pack } : {}), packTries: (cur.packTries || 0) + 1 }
    await put(c, JOB + j.id, next)
    const k = every.findIndex(x => x.id === j.id); if (k >= 0) every[k] = next
    if (pack) made++
  }
  return { made }
}
/** the cloud's clock (every 15 minutes, with the rest of auto-tick): missing texts, the schedule's new jobs, and one message a day when nobody takes the queue */
/** the queue's own clock, at most once in 50 minutes, whoever rings first. It used to need GitHub's tick to fall in the first quarter of an hour, and GitHub
 * fires a few times a day at any minute, so the autopilot's turns and the jobs that went silent waited for somebody to open the screen. */
async function hourly(c, deps, now) {
  if (now - Date.parse((await get(c, TICKED))?.at || 0) < 50 * 60e3) return false
  await put(c, TICKED, { at: iso(now) })
  await tick(c, deps, null, { now })
  return true
}
export async function watch(c, deps, { now = Date.now() } = {}) {
  const s = await getSettings(c)
  if (s.stopped) return { stopped: true }
  if ((s.mode !== 'test' && !s.paused) || (await getPilot(c)).on) await hourly(c, deps, now)
  const jobs = (await all(c, JOB)).filter(j => j.status === 'waiting')
  if (!jobs.length) return { waiting: 0 }
  const p = await prepare(c, deps, null, { now, max: 1 })
  const fast = M2.runnerOf(await get(c, 'mkt_agent'), now) === 'ok'
  let slow = N.late(jobs, { now, fast })
  if (slow.length) slow = N.late(jobs, { now, fast, ok: (await limits(c, (await world(c, deps)).listings, await all(c, PLAN), now)).ok })
  if (slow.length && (await get(c, TOLD))?.day !== M.ilDay(now)) {
    await put(c, TOLD, { day: M.ilDay(now) })
    await tell(deps, `⏳ מרקטפלייס: ${slow.length === 1 ? 'פעולה אחת מחכה' : `${slow.length} פעולות מחכות`} והמחשב במשרד לא לקח אותן. בדקו שהמחשב דולק, ושאפליקציית Claude ו-Chrome פתוחים.`)
  }
  return { waiting: jobs.length, late: slow.length, ...p }
}

/** …and what it means for the property's schedule. A verified renewal is also the proof the automatic schedule waits for. */
async function manualDone(c, j, now) {
  if (j.kind === 'groups') return
  if (j.kind === 'renew') await renewed(c, j.ref, now)
  if (j.kind === 'price') {   // the same ad, with the price that was seen on it
    const l = await get(c, `mkl:${j.ref}`), to = j.after?.price || j.to
    if (l && to && l.price !== to) await put(c, `mkl:${j.ref}`, { ...l, price: to, was: l.price, changes: [...(l.changes || []), { at: j.endedAt || iso(now), price: [l.price, to] }].slice(-30) })
    return
  }
  if (j.kind === 'edit') {   // the same ad: its new title (the next read of Facebook brings the rest), and its main photo when the photos changed
    const l = await get(c, `mkl:${j.ref}`)
    if (l) await put(c, `mkl:${j.ref}`, { ...l, ...(j.edit?.title ? { title: j.edit.title } : {}), ...(j.edit?.photos?.[0] ? { covers: [...(Array.isArray(l.covers) ? l.covers : []), { day: M.ilDay(Date.parse(j.endedAt) || now), from: '', to: j.edit.photos[0], back: false, before: null, edit: true }].slice(-12) } : {}), changes: [...(l.changes || []), { at: j.endedAt || iso(now), edit: Object.keys(j.edit || {}) }].slice(-30) })
    return
  }
  if (j.kind === 'cover') {   // the same ad, so nothing else changes: only what its main photo was, and is
    const l = j.covered && (await get(c, `mkl:${j.ref}`))
    if (l) await put(c, `mkl:${j.ref}`, addCover(l, j.covered, Date.parse(j.endedAt) || now))
    return
  }
  const plan = await get(c, PLAN + j.pid), at = j.endedAt || iso(now)
  if (j.kind === 'renew') {
    if (plan) await put(c, PLAN + j.pid, { ...plan, lastAt: at, lastRef: j.ref, notBefore: null, note: '' })
    const s = await getSettings(c)
    if (!s.tested) await put(c, SET, { ...s, tested: { at, pid: j.pid, job: j.id } })
  } else {
    const old = j.ref ? await get(c, `mkl:${j.ref}`) : null   // the agent saw it go; if it didn't, the next read brings it back
    if (old && old.status !== 'gone') await put(c, `mkl:${j.ref}`, { ...old, ...(j.after?.title ? { replacedBy: { title: j.after.title, day: M.ilDay(Date.parse(at)) } } : {}), status: 'gone', goneAt: at, changes: [...(old.changes || []), { at, status: [old.status, 'gone'] }].slice(-30) })
  }
  if (j.kind !== 'renew' && plan?.ref && plan.ref === j.ref) await put(c, PLAN + j.pid, { ...plan, ref: '', note: '' })   // the ad it pointed at is gone
  await wantSync(c, now)
  // the new ad goes to the groups that were approved for the property, once the next read shows it is running
  if (['repost', 'publish'].includes(j.kind) && (await get(c, GRANT + j.pid))?.auto) await queuePass(c, j.pid, { due: iso(now + G.AFTER_MS), by: j.by, account: j.account || '', auto: true }, now)
}

/** how many times an upload that went silent goes back to the queue by itself */
const TRIES_MAX = 2
/** the one real trial is over: back to a paused simulation; only a verified renewal opens the way to the automatic schedule */
async function endTest(c, j, { ok = false, at = '' } = {}) {
  const s = await getSettings(c)
  await put(c, SET, { ...s, mode: 'simulation', paused: true, reason: ok ? 'הבדיקה האמיתית הצליחה. אפשר להפעיל חידוש אוטומטי' : 'הבדיקה האמיתית הסתיימה בלי חידוש מאומת', tested: ok ? { at, pid: j.pid, job: j.id } : s.tested })
}
/** the queue moves by itself: silent jobs expire, due ones are made (the screen and the agent's own calls) */
export async function tick(c, deps, w = null, { now = Date.now() } = {}) {
  const settings = await getSettings(c), [plans, jobs] = await Promise.all([all(c, PLAN), all(c, JOB)])
  for (const j of jobs) {
    const next = R.expire(j, now)
    if (!next) continue
    Object.assign(j, next); await put(c, JOB + j.id, next)
    if ((await get(c, RUN))?.id === j.id) await del(c, RUN)
    if (next.outcome === 'unknown' && !j.sim && !N.uncapped(j.kind)) await counted(c, j.pid, now)   // it may have happened: it counts
    if (next.outcome === 'unknown' && j.kind === 'groups') await markPosted(c, j.pid, (j.groups || []).map(g => g.id), now)
    if (j.test && next.status !== 'waiting') await endTest(c, j)
  }
  for (const j of jobs.filter(x => !R.OPEN.has(x.status)).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(R.JOBS_KEEP)) await del(c, JOB + j.id)
  if (settings.stopped) return { made: 0 }
  // an upload that ended unclear is closed by what a later whole read of Facebook shows, instead of blocking its property until a person comes
  const unclear = jobs.filter(j => j.status === 'approval' && j.acting && !j.sim)
  if (unclear.length) {
    w ||= await world(c, deps)
    const acc = await accounts(c)
    for (const j of unclear) {
      const how = P.settle(j, { listings: w.listings, acc: acc.list.find(a => a.id === j.account) || null, now })
      if (!how) continue
      const ended = j.endedAt || iso(now), other = jobs.some(x => x !== j && x.pid === j.pid && x.status === 'waiting' && N.UPLOADS.has(x.kind)), tries = (j.tries || 0) + 1, seen = { settledAt: iso(now), endedAt: ended }
      const again = text => ({ status: 'waiting', acting: false, oldRemoving: false, outcome: '', endedAt: '', claimedAt: '', attempts: 0, tries, settledAt: iso(now), due: iso(now), note: '', log: [...(j.log || []), { at: iso(now), text }].slice(-30) })
      Object.assign(j, how === 'done' ? { ...seen, status: 'done', note: 'המודעה החדשה נראתה בסנכרון ופועלת' }
        : other ? { ...seen, status: 'cancelled', note: 'לא בוצע, וכבר מתוזמנת לנכס העלאה אחרת' }
        : tries > TRIES_MAX ? { ...seen, status: 'failed', outcome: 'failed', note: `המחשב נותק באמצע ההעלאה ${tries} פעמים. ${how === 'back' ? 'המודעה הקיימת עדיין רצה' : 'לנכס אין עכשיו מודעה'}` }
        : how === 'back' ? again('הסנכרון הראה שהמודעה הקיימת עדיין רצה ולא עלתה חדשה. חוזרת לתור')
        : j.pilot ? { ...seen, status: 'cancelled', note: 'בסנכרון אין מודעה פתוחה לנכס. הטייס יפרסם אותו שוב' }
        : { ...again('הסנכרון הראה שאין לנכס מודעה. חוזרת לתור כמודעה חדשה'), kind: 'publish', ref: '' })
      await put(c, JOB + j.id, j)
      if (how === 'done') await manualDone(c, j, now)
    }
  }
  const flown = (await getPilot(c)).on ? await fly(c, (w ||= await world(c, deps)), jobs, now) : []
  if (settings.paused || settings.mode === 'test' || !plans.some(p => p.enabled)) return { made: flown.length }
  const { properties, listings } = w || (await world(c, deps)), { make, stop } = R.dueJobs({ plans, properties, listings, jobs, settings, now })
  for (const s of stop) await put(c, PLAN + s.pid, { ...plans.find(x => x.pid === s.pid), note: s.why })
  // insert, not upsert: two ticks at the same moment can't make the same job twice
  for (const j of make) await c.from('app_settings').insert({ key: JOB + j.id, value: j, updated_at: iso(now) })
  const sold = stop.filter(s => R.offMarket(properties.find(p => String(p.id) === s.pid)))
  if (sold.length) await tell(deps, `⚠️ חידוש מודעות: ${sold.length === 1 ? 'נכס אחד' : `${sold.length} נכסים`} בתזמון כבר לא בשיווק. בדקו את המודעות בפייסבוק.`)
  return { made: make.length, stopped: stop.length }
}

/** POST market-draft { pid } → the ad as the cloud would write it, for a person to change before it is published. Nothing is saved and nothing is published. */
export async function draft(c, deps, b = {}, { now = Date.now() } = {}) {
  const p = ((await deps.properties()) || []).find(x => String(x.id) === String(b.pid || ''))
  if (!p) return { error: 'הנכס לא נמצא' }
  const bad = R.offMarket(p) || (N.missing(p, true).length ? `חסר במערכת: ${N.missing(p, true).join(', ')}` : '')
  if (bad) return { error: bad }
  const r = deps.write ? await deps.write(String(p.id)).catch(e => ({ error: e.message })) : { error: 'x' }, k = r.error ? null : N.pack(p, r, now)
  const photos = (p.images || []).filter(u => /^https:/.test(String(u)))
  const w = await world(c, deps), used = N.mainsInUse(p, { jobs: await all(c, JOB), listings: w.listings, now }), fm = N.freshMain(k?.photos?.length ? k.photos : photos.slice(0, 10), used)
  return { ok: true, title: k?.title || '', text: k?.text || '', photos: fm.photos || photos.slice(0, 10), all: photos, used: [...used].filter(u => photos.includes(u)), price: M.priceOf(p), warn: k?.warn || [], note: k ? '' : 'הטיוטה לא נכתבה הפעם. אפשר לכתוב כאן ידנית' }
}

/**
 * POST market-price { pid, price, sure } (managers): the property's one price. `deps.savePrice(pid, price)` writes it in the system and on the site; then every
 * open ad that shows another price gets a job. What was stopped because of the old price is closed, and a text the cloud wrote with it is written again.
 */
export async function setPrice(c, deps, b = {}, { by = 'admin', now = Date.now() } = {}) {
  const pid = String(b.pid || '').replace(/\D/g, ''), w = await world(c, deps), p = w.properties.find(x => String(x.id) === pid)
  if (!p) return { error: 'הנכס לא נמצא' }
  const { price, error, sure } = checkPrice(p, b.price, { sure: b.sure === true })
  if (error) return { error, sure }
  const changed = M.priceOf(p) !== price
  if (changed) { const r = await deps.savePrice(pid, price); if (r?.error) return r }
  const now_ = { ...p, price }, jobs = (await all(c, `${JOB}${pid}-`)).filter(j => R.OPEN.has(j.status))
  for (const j of jobs) {
    if (j.status === 'approval' && N.untouched(j)) { Object.assign(j, { status: 'cancelled', decision: 'נקבע מחיר אחד לנכס', decidedBy: by, decidedAt: iso(now) }); await put(c, JOB + j.id, j) }
    else if (changed && j.status === 'waiting' && j.pack && !j.pack.by) { const { pack, ...x } = j; await put(c, JOB + j.id, { ...x, packTries: 0 }) }
  }
  const made = [], refused = [], ads = priceAds(now_, w.listings)
  for (const [i, ad] of ads.entries()) {
    const why = N.problem('price', now_, ad, { listings: w.listings, jobs, now })
    if (why) { refused.push({ ref: adRef(ad), why }); continue }
    const j = R.newJob(`${pid}-${M.ilDay(now)}-price-${now.toString(36)}${i.toString(36)}`, { pid }, ad, { sim: false, manual: true, kind: 'price', due: iso(now), createdAt: iso(now), by, account: ad.account, from: ad.price, to: price })
    const { error: e } = await c.from('app_settings').insert({ key: JOB + j.id, value: j, updated_at: iso(now) })
    if (e) refused.push({ ref: adRef(ad), why: 'הבקשה לא נשמרה. נסו שוב' }); else made.push(j.id)
  }
  return { ok: true, price, changed, made, refused }
}

/** what a person asked for goes before the autopilot, and the autopilot before the old schedule */
const rank = j => (j.pilot ? 1 : j.kind === 'price' ? 3 : j.manual ? 2 : 0), order = (x, y) => rank(y) - rank(x) || String(x.due).localeCompare(String(y.due)) || String(x.id).localeCompare(String(y.id))
/** POST market-refresh-now { kind: 'groups', pid, ref, groups: [key], auto, post } (managers): which groups this property may go to, and now or only from the next upload */
async function askGroups(c, deps, b, { by, now }) {
  const pid = String(b.pid || '').replace(/\D/g, ''), w = await world(c, deps), p = w.properties.find(x => String(x.id) === pid)
  if (!p) return { error: 'הנכס לא נמצא' }
  const list = await groupList(c), { grant, error } = G.cleanGrant(pid, b, (await get(c, GRANT + pid)) || {}, list, { by, now })
  if (error) return { error }
  if (b.post === true) {
    if ((await getSettings(c)).stopped) return { error: 'הכול עצור עכשיו. קודם לוחצים "להמשיך לעבוד"' }
    const ad = w.listings.find(l => adRef(l) === b.ref && l.pid === pid), acc = await accounts(c), jobs = await all(c, JOB)
    const can = G.passOf({ job: { ref: b.ref, due: iso(now) }, p, grant, list, listings: w.listings, jobs: jobs.filter(j => j.kind !== 'groups'), now })
    const why = can.cancel || can.hold || N.syncProblem(acc.list.find(a => a.id === (ad || can.ad)?.account), now)
    if (why) return { error: why }
    await put(c, GRANT + pid, grant)
    const id = await queuePass(c, pid, { ref: can.ad ? adRef(can.ad) : '', title: String(can.ad.title || '').slice(0, 160), account: can.ad.account, due: iso(now), by }, now)
    return id ? { ok: true, made: [id], refused: [] } : { error: 'הבחירה נשמרה. פרסום בקבוצות של הנכס הזה כבר מחכה בתור' }
  }
  await put(c, GRANT + pid, grant)
  if (!grant.groups.length) for (const j of (await all(c, `${JOB}${pid}-`)).filter(x => x.kind === 'groups' && x.status === 'waiting')) await put(c, JOB + j.id, { ...j, status: 'cancelled', endedAt: iso(now), note: 'הקבוצות הוסרו' })
  return { ok: true, made: [], refused: [] }
}
/** POST market-refresh-now { kind, items: [{ pid, ref }], at: { day, hour } | null } (managers) → what went into the queue, and what didn't and why */
export async function ask(c, deps, b = {}, { by = 'admin', now = Date.now() } = {}) {
  if (b.dedupe) return dedupe(c, deps, b, { by, now })
  if (!N.KIND[b.kind] || ['cover', 'price'].includes(b.kind)) return { error: 'פעולה לא מוכרת' }
  if (b.kind === 'groups') return askGroups(c, deps, b, { by, now })
  const items = [...new Map((Array.isArray(b.items) ? b.items : []).map(x => ({ pid: String(x?.pid || '').replace(/\D/g, ''), ref: String(x?.ref || '').slice(0, 90) })).map(x => [`${x.pid}|${x.ref}`, x])).values()]
  if (!items.length) return { error: 'לא נבחרו מודעות' }
  if (items.length > N.REQUEST_MAX) return { error: `אפשר לבחור עד ${N.REQUEST_MAX} בפעם אחת` }
  const { due, error } = N.dueOf(b.at, now)
  if (error) return { error }
  if ((await getSettings(c)).stopped) return { error: 'הכול עצור עכשיו. קודם לוחצים "להמשיך לעבוד"' }
  if (b.kind === 'remove' && items.length > N.REMOVE_MAX) return { error: `אפשר למחוק עד ${N.REMOVE_MAX} מודעות בפעם אחת` }
  // deleting can't be undone: the screen's own confirmation has to come with the request
  if (b.kind === 'remove' && b.sure !== true) return { error: 'צריך לאשר שהמחיקה סופית' }
  if (b.ad && (items.length > 1 || !['publish', 'repost'].includes(b.kind))) return { error: 'עורכים מודעה אחת בכל פעם' }
  if (b.kind === 'edit' && (items.length > 1 || !b.edit)) return { error: 'עורכים מודעה אחת בכל פעם' }
  const w = await world(c, deps), jobs = await all(c, JOB), made = [], refused = [], rotated = [], acc = await accounts(c)
  const symbolic = b.symbolic === true && ['publish', 'repost'].includes(b.kind)
  const main = b.account ? acc.list.find(a => a.id === String(b.account)) : acc.main
  for (const [i, x] of items.entries()) {
    const p = w.properties.find(y => String(y.id) === x.pid), ad = b.kind === 'publish' ? null : w.listings.find(l => adRef(l) === x.ref) || null
    const from = ad ? acc.list.find(a => a.id === ad.account) : main, own = b.ad && p ? N.cleanAd(p, b.ad, by, now, symbolic) : null
    const ed = b.kind === 'edit' && p && ad ? N.cleanEdit(p, ad, b.edit, { symbolic: ad.price === M.SYMBOLIC }) : null
    // rule one in an edit: the new main photo isn't any OTHER ad's (this ad's own main photo may stay)
    const fm = own?.pack ? N.freshMain(own.pack.photos, N.mainsInUse(p, { jobs, listings: w.listings, now })) : ed?.edit?.photos ? N.freshMain(ed.edit.photos, N.mainsInUse(p, { jobs, listings: w.listings.filter(l => adRef(l) !== adRef(ad)), now })) : null
    const why = N.problem(b.kind, p, ad, { listings: w.listings, jobs, symbolic, now }) || (needsSync(b.kind) ? N.syncProblem(from, now) : '') || own?.error || ed?.error || fm?.error
    if (why) { refused.push({ ...x, why }); continue }
    if (fm?.changed) { if (own) own.pack = { ...own.pack, photos: fm.photos, mainFrom: fm.was }; else ed.edit.photos = fm.photos; rotated.push({ pid: x.pid, from: fm.was, to: fm.photos[0] }) }
    const j = R.newJob(`${x.pid}-${M.ilDay(now)}-${b.kind}-${now.toString(36)}${i.toString(36)}`, { pid: x.pid }, ad, { sim: false, manual: true, kind: b.kind, due, createdAt: iso(now), by, account: from?.id || '', ...(symbolic ? { symbolic } : {}), ...(own ? { pack: own.pack } : {}), ...(ed?.edit ? { edit: ed.edit } : {}), ...(b.after ? { after: [].concat(b.after).map(x => String(x).replace(/[^\w-]/g, '').slice(0, 90)).filter(Boolean).slice(0, 5) } : {}) })
    const { error: e } = await c.from('app_settings').insert({ key: JOB + j.id, value: j, updated_at: iso(now) })
    if (e) { refused.push({ ...x, why: 'הבקשה לא נשמרה. נסו שוב' }); continue }
    jobs.push(j); made.push(j.id)
  }
  // a property whose last open ad the office deletes leaves everything (2026-12-30): its other waiting requests are cancelled and the autopilot drops it
  if (b.kind === 'remove' && !b.dup && made.length) {
    const mine = jobs.filter(j => made.includes(j.id)), gone = new Set(mine.map(j => j.ref))
    const pids = [...new Set(mine.map(j => String(j.pid)))].filter(pid => !w.listings.some(l => String(l.pid) === pid && l.kind !== 'personal' && M.isOpen(l) && !gone.has(adRef(l))))
    for (const pid of pids) for (const j of jobs.filter(x => String(x.pid) === pid && x.status === 'waiting' && x.kind !== 'remove')) await put(c, JOB + j.id, { ...j, status: 'cancelled', endedAt: iso(now), note: 'המודעה של הנכס נמחקה לבקשת המשרד' })
    const pilot = await getPilot(c)
    if (pids.some(pid => pilot.pids.includes(pid))) await put(c, PILOT, { ...pilot, pids: pilot.pids.filter(x => !pids.includes(x)) })
    if (pids.length) return { ok: true, made, refused, rotated, leftAll: pids }
  }
  return made.length ? { ok: true, made, refused, rotated } : { error: refused.length === 1 ? refused[0].why : 'אף אחת מהמודעות שנבחרו לא מתאימה לפעולה הזו', refused }
}

/** POST market-refresh-now { dedupe: true, pid, drop: ref | [refs], keep, repost, sure, at, ad, symbolic } — "delete the duplicate, then upload again"
 * (2026-12-20): the property's other open ads are deleted for good, and the repost of the ad that stays waits for those deletions (`after`): all
 * done → it goes, one failed or closed → it is cancelled, so Facebook never sees two of the same property. Without `repost` only the deletion. */
async function dedupe(c, deps, b, { by, now }) {
  const pid = String(b.pid || '').replace(/\D/g, ''), drops = [...new Set([].concat(b.drop || []).map(x => String(x).slice(0, 90)))].slice(0, 5), keep = String(b.keep || '').slice(0, 90)
  if (b.sure !== true) return { error: 'צריך לאשר שהמחיקה סופית' }
  if (!drops.length) return { error: 'לא נבחרה מודעה למחיקה' }
  const w = await world(c, deps), p = w.properties.find(x => String(x.id) === pid), why = drops.map(d => N.dedupeProblem(p, w.listings, keep, d)).find(Boolean)
  if (why) return { error: why }
  const gone = await ask(c, deps, { kind: 'remove', items: drops.map(ref => ({ pid, ref })), sure: true, at: b.at, dup: true }, { by, now })
  if (gone.error) return gone
  if (gone.refused?.length) return { ok: true, made: gone.made, removed: gone.made, refused: [...gone.refused, ...(b.repost && keep ? [{ pid, ref: keep, why: 'לא כל הכפולות נכנסו למחיקה, ולכן ההעלאה מחדש לא נכנסה' }] : [])] }
  if (!b.repost || !keep) return { ok: true, made: gone.made, removed: gone.made, refused: [] }
  const up = await ask(c, deps, { kind: 'repost', items: [{ pid, ref: keep }], at: b.at, ad: b.ad, symbolic: b.symbolic, after: gone.made }, { by, now })
  // the deletion alone still stands: the screen says the upload didn't enter, and why
  if (up.error) return { ok: true, made: gone.made, removed: gone.made, refused: [{ pid, ref: keep, why: up.error }] }
  return { ok: true, made: [...gone.made, ...up.made], removed: gone.made, reposted: up.made, refused: [] }
}

/** GET market-refresh → the whole screen */
export async function desk(c, deps, { now = Date.now() } = {}) {
  const w = await world(c, deps)
  await tick(c, deps, w, { now })
  const [settings, plans, jobs] = await Promise.all([getSettings(c), all(c, PLAN), all(c, JOB)]), by = Object.fromEntries(plans.map(p => [p.pid, p]))
  const last = jobs.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))), acc = await accounts(c), open = new Map(last.filter(j => R.OPEN.has(j.status) && j.kind !== 'groups').map(j => [j.pid, j.status]))
  const lim = await limits(c, w.listings, plans, now, jobs), groupsLeft = G.passedToday(jobs, now) ? 0 : 1, [known, grants] = await Promise.all([get(c, GROUPS), all(c, GRANT)]), runner = M2.runnerOf(await get(c, 'mkt_agent'), now), fast = runner === 'ok', queue = last.filter(j => j.status === 'waiting').sort(order), pilot = await getPilot(c)
  return {
    pilot: { ...pilot, held: pilot.on && pilot.fresh ? P.heldBack(pilot, w.listings, now) : 0, done: P.pilotDone(jobs, 7, now), rows: P.pilotPlan(pilotWorld(pilot.on ? pilot : { ...pilot, pids: w.properties.filter(p => !R.offMarket(p)).map(p => String(p.id)) }, w, jobs, now)) },
    groups: { at: known?.at || '', list: (known?.list || []).map(({ id, name, members, private: closed, twin, blocked }) => ({ id, name, members, private: closed, twin, blocked: blocked || '' })) }, grants: Object.fromEntries(grants.map(g => [g.pid, g])),
    settings, limits: { ...lim, groupsLeft }, at: iso(now), fast, runner, account: acc.main?.id || '', accounts: acc.list.map(a => ({ id: a.id, name: a.name, why: N.syncProblem(a, now) })), eta: settings.stopped ? {} : N.forecast(queue, { jobs, cap: lim.cap, left: lim.left, groupsLeft, nextAt: lim.nextAt, now, fast }),
    rows: w.properties.map(p => {
      const pid = String(p.id), plan = { ...R.DEFAULT_PLAN, ...by[pid], pid }, off = R.offMarket(p), ads = w.listings.filter(l => l.pid === pid && l.status === 'active'), { ad, why } = R.target(plan, p, w.listings, now)
      if (off && !plan.enabled) return null
      return { ...plan, off, why, ad: ad ? adRef(ad) : '', ads: ads.map(l => ({ ref: adRef(l), title: l.title, listedAt: l.listedAt, clicks: l.clicks, problem: R.adProblem(p, l, now) })), nextAt: plan.paused || why ? null : R.nextAt(plan, ad), job: open.get(pid) || '' }
    }).filter(Boolean),
    jobs: [...last.filter(j => R.OPEN.has(j.status)), ...last.filter(j => !R.OPEN.has(j.status)).slice(0, 40)],
  }
}

/** POST market-refresh-action { op } — the office */
export async function act(c, deps, b = {}, { by = 'admin', now = Date.now() } = {}) {
  if (b.op === 'plans') {   // several ads, one rhythm: every property gets its own chosen ad
    const items = (Array.isArray(b.items) ? b.items : []).slice(0, N.REQUEST_MAX)
    if (!items.length) return { error: 'לא נבחרו מודעות' }
    for (const x of items) { const r = await act(c, deps, { op: 'plan', pid: x.pid, patch: { ...(b.patch || {}), ref: x.ref || '' } }, { by, now }); if (r.error) return r }
    return { ok: true, count: items.length }
  }
  if (b.op === 'plan') {
    const pids = [...new Set((Array.isArray(b.pids) ? b.pids : [b.pid]).map(x => String(x || '').replace(/\D/g, '')).filter(Boolean))].slice(0, 300)
    const known = new Set(((await deps.properties()) || []).map(p => String(p.id)))
    if (!pids.length || pids.some(p => !known.has(p))) return { error: 'הנכס לא נמצא' }
    if (pids.length > 1 && b.patch?.ref != null) return { error: 'מודעה בוחרים לכל נכס בנפרד' }
    const next = []
    for (const pid of pids) { const { plan, errors } = R.cleanPlan(pid, b.patch || {}, (await get(c, PLAN + pid)) || {}, { now }); if (errors.length) return { error: errors.join(' · ') }; next.push(plan) }
    for (const plan of next) {
      await put(c, PLAN + plan.pid, plan)
      // switched off or paused: what waits in the queue goes too (a job already running is told not to act, and reports)
      if (!plan.enabled || plan.paused) for (const j of (await all(c, `${JOB}${plan.pid}-`)).filter(x => x.status === 'waiting' && !x.test && !x.manual)) await put(c, JOB + j.id, { ...j, status: 'cancelled', endedAt: iso(now), note: 'התזמון הופסק' })
    }
    return { ok: true, count: pids.length }
  }
  if (b.op === 'job') {
    const j = await get(c, JOB + String(b.id || '').replace(/[^\w-]/g, ''))
    if (!j) return { error: 'המשימה לא נמצאה' }
    const plan = await planOf(c, j.pid), close = (status, decision) => put(c, JOB + j.id, { ...j, status, endedAt: j.endedAt || iso(now), decidedBy: by, decidedAt: iso(now), decision })
    // the calendar (2026-12-20): a request still waiting moves to another day and hour. Only its earliest time changes; the cap, the hour
    // between two, the duplicate rule and a deletion it waits for (`after`) still decide when it really runs.
    if (b.do === 'move') {
      if (j.status !== 'waiting' || j.acting) return { error: 'אפשר להזיז רק פעולה שעוד מחכה בתור' }
      if (j.test) return { error: 'את ניסיון החידוש לא מזיזים' }
      if (!b.at?.day) return { error: 'צריך לבחור יום ושעה' }
      const { due, error } = N.dueOf(b.at, now)
      if (error) return { error }
      await put(c, JOB + j.id, { ...j, due, movedBy: by, movedAt: iso(now), log: [...(j.log || []), { at: iso(now), text: `הוזזה ל-${b.at.day} ${b.at.hour} (${by})` }].slice(-30) })
      return { ok: true, due }
    }
    if (j.manual) {
      if (b.do === 'cancel' && j.status === 'waiting') { await close('cancelled', 'בוטלה'); return { ok: true } }
      if (j.status !== 'approval') return { error: 'הפעולה כבר לא מחכה להחלטה' }
      if (b.do === 'gone') {   // a deletion that found nothing: the person looked and the ad isn't there, so whatever waited for it may go on
        if (!N.maybeGone(j)) return { error: 'אפשר לסמן כך רק מחיקה שלא מצאה את המודעה' }
        const done = { ...j, status: 'done', outcome: 'removed', endedAt: iso(now), decidedBy: by, decidedAt: iso(now), decision: 'אדם בדק: המודעה כבר לא קיימת' }
        await put(c, JOB + j.id, done); await manualDone(c, done, now); return { ok: true }
      }
      if (b.do === 'happened' && N.untouched(j)) return { error: 'הפעולה הזו נעצרה לפני שנגעה במודעה, ולכן אי אפשר לסמן שבוצעה. סגרו אותה' }
      if (b.do === 'happened') { await close('done', 'אדם בדק ואישר שבוצע'); await manualDone(c, { ...j, endedAt: j.endedAt || iso(now) }, now); return { ok: true } }
      if (b.do === 'close') {
        await close('cancelled', 'נסגרה אחרי בדיקה')
        // a person looked and it isn't there: these groups don't have to rest
        if (j.kind === 'groups') { const g = await get(c, GRANT + j.pid), no = new Set((j.groups || []).filter(x => !x.result || x.result === 'unknown').map(x => x.id)); if (g) await put(c, GRANT + j.pid, { ...g, posted: Object.fromEntries(Object.entries(g.posted || {}).filter(([k]) => !no.has(k))) }) } else await wantSync(c, now)
        return { ok: true }
      }
      return { error: 'הפעולה לא מתאימה לבקשה הזו' }
    }
    if (b.do === 'cancel' && j.status === 'waiting') { await close('cancelled', 'בוטלה'); if (j.test) await endTest(c, j); else await put(c, PLAN + j.pid, { ...plan, notBefore: iso(now + 864e5) }); return { ok: true } }
    if (j.status !== 'approval') return { error: 'המשימה כבר לא מחכה להחלטה' }
    if (b.do === 'happened' && !j.sim && ['refreshed', 'unknown'].includes(j.outcome)) {
      const at = j.endedAt || j.seenAt || iso(now)
      await close('done', 'אדם אישר שהחידוש בוצע'); await put(c, PLAN + j.pid, { ...plan, lastAt: at, lastRef: j.ref, notBefore: null, note: '' })
      if (j.test) await endTest(c, j, { ok: true, at })
      return { ok: true }
    }
    if (b.do === 'close') { await close('cancelled', 'נסגרה אחרי בדיקה'); await put(c, PLAN + j.pid, { ...plan, note: '' }); return { ok: true } }
    return { error: 'הפעולה לא מתאימה למשימה הזו' }
  }
  return { error: 'פעולה לא מוכרת' }
}

/** POST market-refresh-settings (managers): { paused } · { mode: simulation | live } · { test: <property id> } = one real renewal, now */
export async function settings(c, deps, b = {}, { by = 'admin', now = Date.now() } = {}) {
  if (b.pilot) {
    const { pilot, error } = P.cleanPilot(b.pilot, await getPilot(c), { known: ((await deps.properties()) || []).map(p => p.id), by: String(by).slice(0, 40), now })
    if (error) return { error }
    await put(c, PILOT, pilot)
    // a new choice starts clean: what the pilot asked for and nobody took yet is dropped, and asked again only if it still fits
    for (const j of (await all(c, JOB)).filter(x => x.pilot && x.status === 'waiting')) await del(c, JOB + j.id)
    if (pilot.on) await tick(c, deps, null, { now })
    return { ok: true, pilot }
  }
  const cur = await getSettings(c), drop = async why => { for (const j of (await all(c, JOB)).filter(x => x.status === 'waiting' && !x.manual)) await put(c, JOB + j.id, { ...j, status: 'cancelled', endedAt: iso(now), note: why }) }
  if (typeof b.stopped === 'boolean') { await put(c, SET, R.cleanSettings({ ...cur, stopped: b.stopped, stopReason: b.stopped ? `נעצר ידנית (${String(by).slice(0, 40)})` : '' })); return { ok: true, settings: await getSettings(c) } }
  if ((b.test || b.mode) && (await all(c, JOB)).some(j => j.status === 'running')) return { error: 'משימה בביצוע עכשיו. נסו שוב כשתסתיים' }
  if (b.test) {
    const w = await world(c, deps), pid = String(b.test), p = w.properties.find(x => String(x.id) === pid), plan = { ...(await planOf(c, pid)), pid }, { ad, why } = R.target(plan, p, w.listings, now)
    if (why) return { error: why }
    const lim = await limits(c, w.listings, await all(c, PLAN), now)
    if (!lim.left) return { error: lim.reason }
    await drop('הוחלפה בבדיקה אמיתית')
    const job = R.newJob(`${pid}-${M.ilDay(now)}-test-${now.toString(36)}`, plan, ad, { sim: false, test: true, due: iso(now), createdAt: iso(now), by })
    await put(c, JOB + job.id, job); await put(c, SET, { ...cur, mode: 'test', paused: false })
    return { ok: true, settings: await getSettings(c), job: job.id }
  }
  if (b.mode === 'live' && !cur.tested) return { error: 'קודם צריך חידוש אמיתי אחד שהצליח ואומת' }
  // simulated jobs never become real ones, and the other way round
  if (b.mode && b.mode !== cur.mode) await drop('מצב העבודה השתנה')
  if (b.paused === true && cur.mode === 'test') await drop('הושהה ידנית')
  const mode = b.mode === 'live' ? 'live' : b.mode === 'simulation' || (b.paused === true && cur.mode === 'test') ? 'simulation' : cur.mode
  await put(c, SET, R.cleanSettings({ ...cur, mode, paused: b.paused ?? cur.paused, reason: b.paused === true ? 'הושהה ידנית' : cur.reason }))
  return { ok: true, settings: await getSettings(c) }
}

/** a warning of Facebook: everything stops until a person looks */
async function halt(c, deps, why) {
  await put(c, SET, { ...(await getSettings(c)), paused: true, reason: why, stopped: true, stopReason: why })
  await tell(deps, `⛔ העבודה במרקטפלייס נעצרה: ${why}\nשום דבר לא יתבצע עד שמישהו יבדוק ב-Chrome ויאשר להמשיך במסך "מרקטפלייס".`)
}
/** what an agent on its own visit is told together with the answer to `beat` and `sync`: an upload is due, and it is the one who takes it. From 27.12 the
 * visits stopped asking for the queue (they left it to the doorbell), and since 30.12 the doorbell may not take uploads: nobody took them. '' = nothing to take. */
export async function visitHint(c, deps, { now = Date.now() } = {}) {
  const r = await agent(c, deps, 'look', { version: 99 }, { now })
  return r.ready && !r.simulation ? { ready: true, action: r.action, id: r.id, do: 'A request of the office is due and waits for this visit; the doorbell does not take uploads. When the read is sent (or before it), run: node market-agent.mjs next, and carry out the job it gives by the section "A job from the queue" in sync-guide.md. One job a visit.' } : null
}
/** POST market-agent-next | -acting | -result | -groups — the local agent (its token was already checked) */
export async function agent(c, deps, what, b = {}, { now = Date.now() } = {}) {
  if (what === 'next') {   // who asked last and what they were told: without it "nobody asked" and "nothing to give" look the same
    const r = await hand(c, deps, what, b, { now })
    await put(c, ASKED, { at: iso(now), version: String(b.version || '').slice(0, 10), job: r.job?.id || '', reason: r.job ? '' : String(r.reason || r.error || '').slice(0, 200) })
    return r
  }
  return hand(c, deps, what, b, { now })
}
async function hand(c, deps, what, b, { now }) {
  if (what === 'groups') {   // the groups Facebook's own window offers for the office's ads
    if (!Array.isArray(b.list) || !b.list.length) return { error: 'לא התקבלו קבוצות' }
    const list = G.mergeGroups(await groupList(c), b.list, now)
    await put(c, GROUPS, { at: iso(now), list })
    return { ok: true, read: b.list.length, known: list.length }
  }
  if (what === 'ready') {
    await M2.beat(c, b, now)
    // asked every 5 minutes: with nothing due it ends after one small read, before the properties and the ads
    if (!(await all(c, JOB)).some(j => j.status === 'waiting' && !j.sim && Date.parse(j.due) <= now)) { await hourly(c, deps, now); return { ready: false, reason: 'אין משימות שהגיע זמנן' } }
  }
  const peek = what === 'ready' || what === 'look'   // only a look: nothing is taken
  if (what === 'next' || peek) {
    const w = await world(c, deps)
    await tick(c, deps, w, { now })
    const s = await getSettings(c)
    if (s.stopped) return { job: null, reason: `הכול עצור${s.stopReason ? `: ${s.stopReason}` : ''}` }
    // what a person asked for doesn't depend on the schedule's mode; an agent that doesn't know how to publish gets only renewals
    const jobs = await all(c, JOB), asked = jobs.filter(j => j.manual && j.status === 'waiting' && Date.parse(j.due) <= now), able = asked.filter(j => j.kind === 'renew' || Number(b.version) >= (j.kind === 'edit' ? 9 : j.kind === 'price' ? 8 : j.kind === 'cover' ? 7 : j.kind === 'groups' ? 6 : j.symbolic ? 5 : j.kind === 'remove' ? 4 : 3))
    const waiting = [...able, ...(s.paused ? [] : jobs.filter(j => !j.manual && j.status === 'waiting' && j.sim === (s.mode === 'simulation') && !!j.test === (s.mode === 'test')))].sort(order)
    if (!waiting.length && asked.length) return { job: null, reason: 'הסוכן במחשב בגרסה ישנה ולא יודע לבצע את זה. צריך לעדכן אותו' }
    if (!waiting.length && s.paused) return { job: null, reason: `החידושים מושהים${s.reason ? `: ${s.reason}` : ''}` }
    const lim = waiting.length ? await limits(c, w.listings, await all(c, PLAN), now) : null, acc = waiting.length ? await accounts(c) : null, known = waiting.some(j => j.kind === 'groups') ? await groupList(c) : []
    // started by the doorbell a moment ago (or asked by it): the short actions only, an upload waits for the agent's own visit
    const bell = what === 'ready' || (now - Date.parse((await get(c, BELL))?.at || 0) < 35 * 60e3 && now - Date.parse((await get(c, 'market_visit'))?.at || 0) > 60 * 60e3)
    let held = ''   // why the first one that can't go now waits; one behind it may still go
    for (const j of waiting) {
      if (bell && N.UPLOADS.has(j.kind)) { held ||= `ההעלאה מחכה לכניסה הבאה של הסוכן (${N.VISITS.join(', ')})`; continue }
      aim(j, w.listings, jobs, now)
      const plan = await planOf(c, j.pid), p = w.properties.find(x => String(x.id) === j.pid), pass = j.kind === 'groups' ? G.passOf({ job: j, p, grant: await get(c, GRANT + j.pid), list: known, listings: w.listings, jobs, now }) : null
      const ad = pass ? pass.ad || null : j.manual ? w.listings.find(l => adRef(l) === j.ref) || null : R.target({ ...plan, ref: j.ref }, p, w.listings, now).ad
      const why = pass ? pass.cancel || '' : j.manual ? N.problem(j.kind, p, ad, { listings: w.listings, jobs, self: j.id, symbolic: j.symbolic === true, now }) : R.target({ ...plan, ref: j.ref }, p, w.listings, now).why
      // a repost that waits for its duplicate's deletion: not before it was done, and never when it wasn't
      const dep = N.afterState(j, jobs)
      if (dep.state === 'wait') { held ||= dep.why; continue }
      if (dep.state === 'cancel') { await put(c, JOB + j.id, { ...j, status: 'cancelled', endedAt: iso(now), note: dep.why }); continue }
      const cover = !why && j.kind === 'cover' ? coverNow(p, ad, w.listings, jobs, now) : null
      // the price lock: the words were written with another price than the system has now
      const lock = !why && j.pack && p && ['publish', 'repost'].includes(j.kind) ? lockPrice(j.pack, p) : { ok: true }
      if (lock.why) { await put(c, JOB + j.id, { ...j, status: 'approval', note: lock.why }); continue }
      if (lock.rewrite) { const { pack: _old, ...x } = j; await put(c, JOB + j.id, { ...x, packTries: 0 }); held ||= 'המחיר השתנה, והמודעה נכתבת מחדש'; continue }
      if (lock.pack) j.pack = lock.pack
      // rule one, once more at the last moment: the main photo isn't any other ad's (another request may have taken it meanwhile)
      const fm = !why && p && ['publish', 'repost'].includes(j.kind) ? N.pickMain(j.pack?.photos?.length ? j.pack.photos : photosOf(p).slice(0, 10), p, { jobs, listings: w.listings, self: j.id, now }) : null
      if (fm?.error) { await put(c, JOB + j.id, { ...j, status: 'approval', note: fm.error }); continue }
      if (fm) { j.mainPhoto = fm.photos[0]; if (j.pack) j.pack = { ...j.pack, photos: fm.photos, ...(fm.changed ? { mainFrom: fm.was } : {}) }; else j.order = fm.photos }
      const no = why || cover?.why || (!j.manual && !j.test && (!plan.enabled || plan.paused) ? 'התזמון הופסק' : '')
      if (no) { await put(c, JOB + j.id, { ...j, status: 'cancelled', endedAt: iso(now), note: no }); if (j.test) await endTest(c, j); continue }
      const from = acc.list.find(a => a.id === (ad?.account || j.account)) || (j.account ? null : acc.main), stale = j.manual && needsSync(j.kind) ? N.syncProblem(from, now) : ''
      // a pass over groups has its own day, but it waits an hour after an ad went up, like anything else the account posts
      const wait = pass ? pass.hold || (lim.nextAt || lim.code === 'halted' ? lim.reason : '') : ''
      if (stale || wait || (!j.sim && !N.uncapped(j.kind) && !lim.ok)) { held ||= wait || stale || lim.reason; continue }
      // only a look, before Chrome is opened: nothing is taken
      if (what === 'ready') { const free = !((await get(c, RUN)) && jobs.some(x => x.status === 'running')); if (free) await put(c, BELL, { at: iso(now), id: j.id }) }
      if (peek) return (await get(c, RUN)) && jobs.some(x => x.status === 'running') ? { ready: false, reason: 'משימה אחרת בביצוע עכשיו' } : { ready: true, id: j.id, action: j.kind || 'renew', simulation: j.sim }
      // the row is the lock: of two agents asking at the same moment one gets the job
      const { error } = await c.from('app_settings').insert({ key: RUN, value: { id: j.id, at: iso(now) }, updated_at: iso(now) })
      if (error) {
        // a lock whose job is no longer running (the server died between the two writes) is cleared for the next call
        const run = await get(c, RUN), held = run && (await get(c, JOB + run.id))
        if (run && held?.status !== 'running' && now - Date.parse(run.at) > R.LEASE_MS) await del(c, RUN)
        return { job: null, reason: 'משימה אחרת בביצוע עכשיו' }
      }
      await put(c, JOB + j.id, { ...j, status: 'running', claimedAt: iso(now), seenAt: iso(now), attempts: (j.attempts || 0) + 1, acting: false, ...(cover ? { cover: { ...cover.pick, list: photosOf(p) } } : {}), ...(pass ? { ref: adRef(ad), title: String(ad.title || '').slice(0, 160), groups: pass.groups.map(g => ({ id: g.id, name: g.name })) } : {}) })
      return { job: { id: j.id, action: j.kind || 'renew', simulation: j.sim, account: from ? { id: from.id, name: from.name } : null, ...(j.manual ? { askedBy: j.by, askedAt: j.createdAt } : {}), ...R.brief(p || (ad?.kind === 'personal' ? N.personalFacts(ad) : p), ad), ...(ad?.kind === 'personal' ? { personal: true } : {}), ...(cover ? { cover: cover.pick } : {}), ...(j.kind === 'price' ? { price: { from: ad.price, to: M.priceOf(p) } } : {}), ...(j.kind === 'edit' && j.edit ? { edit: { ...(j.edit.title ? { title: j.edit.title } : {}), ...(j.edit.text ? { text: j.edit.text } : {}), ...(j.edit.photos ? { order: j.edit.photos.map(u => (p.images || []).indexOf(u) + 1).filter(Boolean) } : {}) } } : {}), ...(pass ? { groups: G.briefGroups(pass.groups, now) } : {}), ...(j.symbolic ? { askPrice: M.SYMBOLIC } : {}), ...(j.pack ? { pack: { title: j.pack.title, text: j.pack.text, warn: j.pack.warn, ...(j.pack.by ? { writtenBy: j.pack.by } : {}), order: j.pack.photos.map(u => (p.images || []).indexOf(u) + 1).filter(Boolean) } } : j.order ? { order: j.order.map(u => (p.images || []).indexOf(u) + 1).filter(Boolean) } : {}) } }
    }
    return { job: null, reason: held || 'אין משימות שהגיע זמנן' }
  }
  const j = await get(c, JOB + String(b.id || '').replace(/[^\w-]/g, ''))
  if (!j || j.status !== 'running') return { error: 'המשימה לא בביצוע', code: 'stale' }
  const plan = await planOf(c, j.pid)
  if (what === 'acting') {
    // asked right before the click: the office may have paused, or sold the property, a moment ago
    const [s, w] = await Promise.all([getSettings(c), world(c, deps)]), right = s.mode === (j.test ? 'test' : j.sim ? 'simulation' : 'live')
    if (j.kind === 'groups') {
      const grant = await get(c, GRANT + j.pid), r = G.passOf({ job: j, p: w.properties.find(p => String(p.id) === j.pid), grant, list: await groupList(c), listings: w.listings, jobs: await all(c, JOB), now })
      const why = s.stopped ? 'הכול עצור' : r.cancel || r.hold || (adRef(r.ad) !== j.ref ? 'המודעה כבר לא פעילה' : j.groups.some(g => !grant.groups.includes(g.id)) ? 'הקבוצות שאושרו השתנו' : '')
      if (why) return { go: false, reason: why }
      await put(c, JOB + j.id, { ...j, acting: true, seenAt: iso(now) })
      return { go: true, step: 'act' }
    }
    if (j.manual) {
      // the autopilot may have been switched off, or told not to replace ads, since this was asked
      const fly = j.pilot ? await getPilot(c) : null, off = fly && b.step !== 'remove' && (!fly.on || !fly.pids.includes(j.pid) || (j.kind === 'repost' && !fly.relist) || (j.kind === 'cover' && !fly.cover)) ? 'הטייס האוטומטי כובה או שונה' : ''
      const why = s.stopped ? 'הכול עצור' : off || N.problem(j.kind, w.properties.find(p => String(p.id) === j.pid), w.listings.find(l => adRef(l) === j.ref) || null, { listings: w.listings, jobs: await all(c, JOB), self: j.id, symbolic: j.symbolic === true, now })
      // a repost takes the old ad down first, then puts the new one up (2026-12-24 — the office: "remove the old one and upload a new one, then
      // there is no block"): while the old ad runs, Facebook holds the new one back as a duplicate. The go-ahead for the job comes first.
      const remove = b.step === 'remove', bad = remove && (j.kind !== 'repost' || !j.acting) ? 'קודם מאשרים את המשימה (acting)' : ''
      if (why || bad) return { go: false, reason: why || bad }
      await put(c, JOB + j.id, { ...j, acting: true, seenAt: iso(now), ...(remove ? { oldRemoving: true, log: [...(j.log || []), { at: iso(now), text: 'המודעה הישנה יורדת, ואחריה עולה החדשה' }] } : {}) })
      return { go: true, step: remove ? 'remove' : 'act' }
    }
    const no = s.stopped ? 'הכול עצור' : j.sim ? 'הדמיה: לא לוחצים על חידוש' : s.paused ? 'החידושים הושהו' : !right ? 'מצב העבודה השתנה' : !j.test && (!plan.enabled || plan.paused) ? 'התזמון הופסק' : R.target({ ...plan, ref: j.ref }, w.properties.find(p => String(p.id) === j.pid), w.listings, now).why
    if (no) return { go: false, reason: no }
    await put(c, JOB + j.id, { ...j, acting: true, before: R.applyResult({ job: j, plan, report: { before: b.before }, now }).job.before, seenAt: iso(now) })
    return { go: true }
  }
  if (what !== 'result') return { error: 'פעולה לא מוכרת' }
  if (j.kind === 'groups') {
    const r = G.applyPass({ job: j, report: b, now })
    await put(c, JOB + j.id, r.job); await del(c, RUN); await markPosted(c, j.pid, r.mark, now)
    if (r.read.length) { const k = await get(c, GROUPS); await put(c, GROUPS, { ...k, list: (k?.list || []).map(g => (r.read.includes(g.id) ? { ...g, rulesAt: iso(now), blocked: r.blocked[g.id] || '' } : g)) }) }
    if (r.pause) await halt(c, deps, r.pause)
    return { ok: true, status: r.job.status }
  }
  // a success that never asked for the go-ahead isn't believed
  const told = ['refreshed', 'reposted', 'published', 'removed', 'covered', 'repriced', 'edited'].includes(b.outcome) && !j.acting ? { ...b, verified: false } : b
  const r = j.manual ? N.applyManual({ job: j, report: told, now }) : R.applyResult({ job: j, plan, report: told, now })
  // a click that was announced and then "failed" may still have gone through: a person looks before it is tried again
  if (j.acting && r.job.status === 'failed' && !r.pause) { r.job.status = 'approval'; r.job.outcome = 'unknown'; r.counted = !N.uncapped(j.kind) }
  await put(c, JOB + j.id, r.job); if (r.plan) await put(c, PLAN + j.pid, r.plan); await del(c, RUN)
  if (j.manual && r.job.status === 'done') await manualDone(c, r.job, now)
  if (!j.manual && !j.sim && r.job.status === 'done') await renewed(c, j.ref, now)
  if (r.counted || (j.acting && r.pause && j.kind !== 'remove')) await counted(c, j.pid, now)
  if (j.test) await endTest(c, j, { ok: r.job.status === 'done', at: r.job.endedAt })
  if (r.pause) await halt(c, deps, r.pause)
  return { ok: true, status: r.job.status }
}

/**
 * POST market-photos { pid, photos } (managers) — the order of the property's photos on Marketplace (2026-12-20 — the office: "let
 * me arrange the photos in a new ad too, and in the ads I upload again and refresh"). Saved as the Marketing Center's own
 * fb_market photo choice (`deps.savePhotos`), which every cloud-written ad takes from then on (`marketWrite`): a new ad, a repost,
 * the autopilot, a series. The property's requests that wait in the queue with a pack get the new order at once; a running one
 * is left alone. Only the property's own photos, ≤ 10, the first is the main one.
 */
export async function setPhotos(c, deps, b = {}, { now = Date.now() } = {}) {
  const pid = String(b.pid || '').replace(/\D/g, ''), w = await world(c, deps), p = w.properties.find(x => String(x.id) === pid)
  if (!p) return { error: 'הנכס לא נמצא' }
  // no `photos`: only read the order in use now (what the next ad would take), with every photo of the property
  // `ref`: the ad being edited in place — its own main photo may stay, so it isn't counted
  const every = await all(c, JOB), used = N.mainsInUse(p, { jobs: every, listings: b.ref ? w.listings.filter(l => adRef(l) !== String(b.ref)) : w.listings, now })
  if (!Array.isArray(b.photos)) return { ok: true, photos: deps.photosOf ? await deps.photosOf(pid) : (p.images || []).slice(0, 10), all: p.images || [], used: [...used].filter(u => (p.images || []).includes(u)) }
  const own = new Set(p.images || []), photos = [...new Set(b.photos)].filter(u => own.has(u)).slice(0, 10)
  if (!photos.length) return { error: 'צריך לבחור לפחות תמונה אחת' }
  if (deps.savePhotos) { const r = await deps.savePhotos(pid, photos); if (r?.error) return r }
  let updated = 0
  for (const j of every.filter(x => x.pid === pid && x.status === 'waiting' && x.pack && ['publish', 'repost'].includes(x.kind))) {
    const fm = N.freshMain(photos, N.mainsInUse(p, { jobs: every, listings: w.listings, self: j.id, now }))
    if (fm.error) continue
    const next = { ...j, pack: { ...j.pack, photos: fm.photos, at: iso(now), ...(fm.changed ? { mainFrom: fm.was } : {}) } }
    await put(c, JOB + j.id, next); every[every.indexOf(j)] = next; updated++
  }
  return { ok: true, photos, updated }
}

/**
 * POST market-job-edit { id, ad: { title, text, photos } } (managers) — a new ad or a repost that waits in the queue, edited before it goes up
 * (2026-12-20 — the office: "let me edit every ad: the text, the photos"). The same rules as an ad written by a person (`cleanAd`: the
 * property's own photos, a title and a text, the street in the title, ₪1 told in the text) and rule one (`freshMain`). A request the
 * computer already took is never changed. A request held for a photo (no free main photo) goes back to the queue once it has one.
 */
export async function editJob(c, deps, b = {}, { by = 'admin', now = Date.now() } = {}) {
  const j = await get(c, JOB + String(b.id || '').replace(/[^\w-]/g, ''))
  if (!j || !['publish', 'repost'].includes(j.kind)) return { error: 'הבקשה לא נמצאה' }
  // a request that stopped and waits for a person (2026-12-22 — the office: "let me put the ad back in the queue, move it, and know when
  // it is scheduled"): it is edited, and goes back to the queue only when a person says nothing went up on Facebook (`sure`)
  const held = j.status === 'approval' && !j.acting && /תמונ/.test(j.note || ''), stopped = j.status === 'approval' && j.manual
  if (j.status !== 'waiting' && !held && !stopped) return { error: j.status === 'running' ? 'המחשב כבר מבצע את הבקשה. אי אפשר לשנות אותה עכשיו' : 'הבקשה כבר לא בתור' }
  const back = j.status === 'approval' && (held || b.requeue === true)
  if (j.status === 'approval' && b.requeue === true && !held && b.sure !== true) return { error: 'לפני ההחזרה לתור, בדקו בפייסבוק שלא עלתה מודעה חדשה, וסמנו שבדקתם' }
  const at = b.at?.day ? N.dueOf(b.at, now) : null
  if (at?.error) return at
  const w = await world(c, deps), p = w.properties.find(x => String(x.id) === String(j.pid))
  if (!p) return { error: 'הנכס לא נמצא' }
  if (back) {
    const jobs = await all(c, JOB)
    if (jobs.some(x => x.id !== j.id && String(x.pid) === String(j.pid) && R.OPEN.has(x.status) && ['publish', 'repost', 'remove'].includes(x.kind))) return { error: 'כבר יש לנכס בקשה פתוחה אחרת בתור. בטלו אותה קודם' }
    if (w.listings.filter(l => String(l.pid) === String(j.pid) && ['active', 'pending'].includes(l.status)).length > 1) return { error: N.TWIN_WHY }
  }
  const own = N.cleanAd(p, b.ad || {}, by, now, j.symbolic === true)
  if (own.error) return own
  const fm = N.pickMain(own.pack.photos, p, { jobs: await all(c, JOB), listings: w.listings, self: j.id, now })
  if (fm.error) return fm
  const cur = await get(c, JOB + j.id)   // taken meanwhile?
  if (cur?.status !== j.status) return { error: 'הבקשה השתנתה בינתיים. רעננו את המסך' }
  const due = at?.due || (back && Date.parse(cur.due || 0) < now ? iso(now) : cur.due)
  const reset = back ? { status: 'waiting', note: '', acting: undefined, outcome: undefined, endedAt: undefined, decision: undefined, requeuedBy: by, requeuedAt: iso(now) } : {}
  const line = [back && 'הוחזרה לתור', at && `מועד ${b.at.day} ${b.at.hour}`].filter(Boolean).join(', ')
  await put(c, JOB + j.id, { ...cur, ...reset, due, pack: { ...own.pack, photos: fm.photos, ...(fm.changed ? { mainFrom: fm.was } : {}) }, editedBy: by, editedAt: iso(now), ...(line ? { log: [...(cur.log || []), { at: iso(now), text: `${line} (${by})` }].slice(-30) } : {}) })
  return { ok: true, due, requeued: back, rotated: fm.changed ? { from: fm.was, to: fm.photos[0] } : null }
}

/** read only: everything that decides whether ads go up, for a live diagnosis (auto-tick?ads=market:<public key>, answered sealed) */
export async function health(c, deps, { now = Date.now() } = {}) {
  const [asked, visit, settings, pilot, jobs, plans, agent, sync, runs, run, told, guard, glog] = await Promise.all([get(c, ASKED), get(c, 'market_visit'), getSettings(c), getPilot(c), all(c, JOB), all(c, PLAN), get(c, 'mkt_agent'), get(c, 'mkt_sync'), get(c, 'mkt_sync_runs'), get(c, RUN), get(c, TOLD), get(c, 'publish_guard'), get(c, 'publish_guard_log')])
  const w = await world(c, deps), acc = await accounts(c), brief = j => ({ id: j.id, by: j.by || '', manual: !!j.manual, tries: j.tries || 0, settledAt: j.settledAt || '', movedAt: j.movedAt || '', ...(j.after ? { after: j.after } : {}), pid: j.pid, ref: j.ref, kind: j.kind || 'renew', sim: !!j.sim, pilot: !!j.pilot, status: j.status, outcome: j.outcome || '', due: j.due, createdAt: j.createdAt, claimedAt: j.claimedAt || '', endedAt: j.endedAt || '', attempts: j.attempts || 0, acting: !!j.acting, oldRemoving: !!j.oldRemoving, pack: !!j.pack, packTries: j.packTries || 0, note: j.note || '' })
  return {
    at: iso(now), asked, visit, settings, pilot, plan: P.pilotPlan(pilotWorld(pilot, w, jobs, now)), due: P.pilotDue(pilotWorld(pilot, w, jobs, now)).map(r => [r.pid, r.kind, r.day]), limits: await limits(c, w.listings, plans, now, jobs), guard, guardLog: (glog || []).slice(-12),
    agent: agent ? { paired: !!agent.token, beat: agent.beat || null } : null, sync, runs: (runs || []).slice(0, 14), run, told,
    accounts: acc.list.map(a => ({ id: a.id, status: a.status, complete: a.complete, syncedAt: a.syncedAt, checkedAt: a.checkedAt, name: a.name, note: a.note || '', checks: a.checks, why: N.syncProblem(a, now) })), main: acc.main?.id || '',
    jobs: jobs.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 60).map(brief),
    ads: w.listings.filter(l => l.kind !== 'personal').map(l => ({ key: l.key, lid: l.lid || '', pid: l.pid, status: l.status, listedAt: l.listedAt, seenAt: l.seenAt, review: !!l.review, rejected: !!l.rejected, clicks: l.clicks ?? null, title: String(l.title || '').slice(0, 60), price: l.price })),
    properties: w.properties.map(p => ({ id: String(p.id), street: p.street, city: p.location, price: p.price, off: R.offMarket(p), publish: N.problem('publish', p, null, { listings: w.listings, jobs, now }) })),
  }
}
