// Marketplace Control Center, stage 4 — the server (rules: lib/market-refresh.js). Storage = app_settings, no new table:
//   rfp:<property id>  one property's plan        rfj:<job id>  one job of the queue, with its log
//   refresh_settings   { mode, paused, reason, tested }        refresh_running  the job being done (the row itself is the lock)
// The ads are the synced ones (mkl:*), and the computer's token is the one of lib/market-sync-server.js. The daily cap and the gap are the
// publishing guard's (lib/publish-guard.js), shared with every Marketplace publish that was marked by hand.
import * as M from './market-sync.js'
import * as R from './market-refresh.js'
import { adRef } from './market-leads.js'
import { accountState, cleanGuard, noteManual } from './publish-guard.js'

const PLAN = 'rfp:', JOB = 'rfj:', SET = 'refresh_settings', RUN = 'refresh_running', ACCOUNT = 'manual:fb_market'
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
const tell = (deps, text) => (deps.notify ? Promise.resolve(deps.notify(text)).catch(() => {}) : null)
const counted = (c, pid, now) => noteManual(c, { platform: 'fb_market', pid, by: 'agent', now })
async function limits(c, listings, plans, now) {
  const [s, log] = await Promise.all([get(c, 'publish_guard'), get(c, 'publish_guard_log')]), st = accountState({ log: log || [], settings: cleanGuard(s || {}), account: ACCOUNT, now })
  const used = st.used + R.postedToday(listings, plans, now), left = Math.max(0, st.cap - used)
  return { ...st, used, left, ...(st.ok && !left ? { ok: false, code: 'quota', reason: `היום כבר פורסמו או חודשו ${used} מודעות. המגבלה הפנימית שלנו היא ${st.cap} ביום` } : {}) }
}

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
    if (next.outcome === 'unknown' && !j.sim) await counted(c, j.pid, now)   // it may have happened: it counts
    if (j.test && next.status !== 'waiting') await endTest(c, j)
  }
  if (settings.paused || settings.mode === 'test' || !plans.some(p => p.enabled)) return { made: 0 }
  const { properties, listings } = w || (await world(c, deps)), { make, stop } = R.dueJobs({ plans, properties, listings, jobs, settings, now })
  for (const s of stop) await put(c, PLAN + s.pid, { ...plans.find(x => x.pid === s.pid), note: s.why })
  // insert, not upsert: two ticks at the same moment can't make the same job twice
  for (const j of make) await c.from('app_settings').insert({ key: JOB + j.id, value: j, updated_at: iso(now) })
  for (const j of jobs.filter(x => !R.OPEN.has(x.status)).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(R.JOBS_KEEP)) await del(c, JOB + j.id)
  const sold = stop.filter(s => R.offMarket(properties.find(p => String(p.id) === s.pid)))
  if (sold.length) await tell(deps, `⚠️ חידוש מודעות: ${sold.length === 1 ? 'נכס אחד' : `${sold.length} נכסים`} בתזמון כבר לא בשיווק. בדקו את המודעות בפייסבוק.`)
  return { made: make.length, stopped: stop.length }
}

/** GET market-refresh → the whole screen */
export async function desk(c, deps, { now = Date.now() } = {}) {
  const w = await world(c, deps)
  await tick(c, deps, w, { now })
  const [settings, plans, jobs] = await Promise.all([getSettings(c), all(c, PLAN), all(c, JOB)]), by = Object.fromEntries(plans.map(p => [p.pid, p]))
  const last = jobs.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))), open = new Map(last.filter(j => R.OPEN.has(j.status)).map(j => [j.pid, j.status]))
  return {
    settings, limits: await limits(c, w.listings, plans, now), at: iso(now),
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
      if (!plan.enabled || plan.paused) for (const j of (await all(c, `${JOB}${plan.pid}-`)).filter(x => x.status === 'waiting' && !x.test)) await put(c, JOB + j.id, { ...j, status: 'cancelled', endedAt: iso(now), note: 'התזמון הופסק' })
    }
    return { ok: true, count: pids.length }
  }
  if (b.op === 'job') {
    const j = await get(c, JOB + String(b.id || '').replace(/[^\w-]/g, ''))
    if (!j) return { error: 'המשימה לא נמצאה' }
    const plan = await planOf(c, j.pid), close = (status, decision) => put(c, JOB + j.id, { ...j, status, endedAt: j.endedAt || iso(now), decidedBy: by, decidedAt: iso(now), decision })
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
  const cur = await getSettings(c), drop = async why => { for (const j of (await all(c, JOB)).filter(x => x.status === 'waiting')) await put(c, JOB + j.id, { ...j, status: 'cancelled', endedAt: iso(now), note: why }) }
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

/** POST market-agent-next | -acting | -result — the local agent (its token was already checked) */
export async function agent(c, deps, what, b = {}, { now = Date.now() } = {}) {
  if (what === 'next') {
    const w = await world(c, deps)
    await tick(c, deps, w, { now })
    const s = await getSettings(c)
    if (s.paused) return { job: null, reason: `החידושים מושהים${s.reason ? `: ${s.reason}` : ''}` }
    const waiting = (await all(c, JOB)).filter(j => j.status === 'waiting' && j.sim === (s.mode === 'simulation') && !!j.test === (s.mode === 'test')).sort((x, y) => x.due.localeCompare(y.due))
    const lim = waiting.length ? await limits(c, w.listings, await all(c, PLAN), now) : null
    for (const j of waiting) {
      const plan = await planOf(c, j.pid), p = w.properties.find(x => String(x.id) === j.pid), { ad, why } = R.target({ ...plan, ref: j.ref }, p, w.listings, now)
      const no = why || (!j.test && (!plan.enabled || plan.paused) ? 'התזמון הופסק' : '')
      if (no) { await put(c, JOB + j.id, { ...j, status: 'cancelled', endedAt: iso(now), note: no }); if (j.test) await endTest(c, j); continue }
      if (!j.sim && !lim.ok) return { job: null, reason: lim.reason }
      // the row is the lock: of two agents asking at the same moment one gets the job
      const { error } = await c.from('app_settings').insert({ key: RUN, value: { id: j.id, at: iso(now) }, updated_at: iso(now) })
      if (error) {
        // a lock whose job is no longer running (the server died between the two writes) is cleared for the next call
        const run = await get(c, RUN), held = run && (await get(c, JOB + run.id))
        if (run && held?.status !== 'running' && now - Date.parse(run.at) > R.LEASE_MS) await del(c, RUN)
        return { job: null, reason: 'משימה אחרת בביצוע עכשיו' }
      }
      await put(c, JOB + j.id, { ...j, status: 'running', claimedAt: iso(now), seenAt: iso(now), attempts: (j.attempts || 0) + 1, acting: false })
      return { job: { id: j.id, simulation: j.sim, ...R.brief(p, ad) } }
    }
    return { job: null, reason: 'אין משימות שהגיע זמנן' }
  }
  const j = await get(c, JOB + String(b.id || '').replace(/[^\w-]/g, ''))
  if (!j || j.status !== 'running') return { error: 'המשימה לא בביצוע', code: 'stale' }
  const plan = await planOf(c, j.pid)
  if (what === 'acting') {
    // asked right before the click: the office may have paused, or sold the property, a moment ago
    const [s, w] = await Promise.all([getSettings(c), world(c, deps)]), right = s.mode === (j.test ? 'test' : j.sim ? 'simulation' : 'live')
    const no = j.sim ? 'הדמיה: לא לוחצים על חידוש' : s.paused ? 'החידושים הושהו' : !right ? 'מצב העבודה השתנה' : !j.test && (!plan.enabled || plan.paused) ? 'התזמון הופסק' : R.target({ ...plan, ref: j.ref }, w.properties.find(p => String(p.id) === j.pid), w.listings, now).why
    if (no) return { go: false, reason: no }
    await put(c, JOB + j.id, { ...j, acting: true, before: R.applyResult({ job: j, plan, report: { before: b.before }, now }).job.before, seenAt: iso(now) })
    return { go: true }
  }
  if (what !== 'result') return { error: 'פעולה לא מוכרת' }
  // a success that never asked for the go-ahead isn't believed
  const r = R.applyResult({ job: j, plan, report: b.outcome === 'refreshed' && !j.acting ? { ...b, verified: false } : b, now })
  // a click that was announced and then "failed" may still have gone through: a person looks before it is tried again
  if (j.acting && r.job.status === 'failed' && !r.pause) { r.job.status = 'approval'; r.job.outcome = 'unknown'; r.counted = true }
  await put(c, JOB + j.id, r.job); await put(c, PLAN + j.pid, r.plan); await del(c, RUN)
  if (r.counted || (j.acting && r.pause)) await counted(c, j.pid, now)
  if (j.test) await endTest(c, j, { ok: r.job.status === 'done', at: r.job.endedAt })
  if (r.pause) { await put(c, SET, { ...(await getSettings(c)), paused: true, reason: r.pause }); await tell(deps, `⛔ חידוש מודעות נעצר: ${r.pause}\nשום חידוש לא יתבצע עד שמישהו יבדוק ב-Chrome ויאשר להמשיך במסך "מרקטפלייס".`) }
  return { ok: true, status: r.job.status }
}
