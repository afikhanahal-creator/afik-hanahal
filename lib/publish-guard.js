// The publishing guard: every post that goes out to a Facebook page / Instagram account passes here, whoever sent it (the ads screen,
// the Marketing Center, the publishing agent, the tick). Tested in lib/publish-guard.test.mjs.
//   one post at a time · a daily cap and a gap per account · stop on a permission / limit / block error until a manager resumes ·
//   simulation (checked and logged, nothing sent, and never reported as published) · an audit log of every attempt.
// It fails closed: when the guard's own state can't be read or written, nothing is published. It never retries.
// Storage = app_settings, no new table: publish_guard (settings + halted accounts) · publish_guard_log · publish_guard_lock.

export const DEFAULT_GUARD = { mode: 'live', dailyCap: 3, gapMin: 60, halted: {} }
export const CAP_MAX = 10, GAP_MIN = 60, LOCK_MS = 3 * 60e3, LOG_MAX = 400
const SET = 'publish_guard', LOG = 'publish_guard_log', LOCK = 'publish_guard_lock'
const int = (v, lo, hi, d) => { const n = Number(v); return v !== '' && v != null && Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : d }

export function cleanGuard(s = {}) {
  const halted = {}
  for (const [k, v] of Object.entries(s.halted || {})) if (v?.at) halted[String(k).slice(0, 60)] = { at: v.at, reason: String(v.reason || '').slice(0, 300), name: String(v.name || '').slice(0, 80) }
  return { mode: s.mode === 'simulation' ? 'simulation' : 'live', dailyCap: int(s.dailyCap, 1, CAP_MAX, 3), gapMin: int(s.gapMin, GAP_MIN, 1440, 60), halted }
}
/** the day in Israel — the cap is per Israel day, whatever the server's clock */
export const ilDay = t => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t))

// what counts against the account: a post that went out, one that may have (the answer never came), and one a person made by hand
const COUNTS = new Set(['published', 'unknown', 'manual'])
/** where an account stands now → { used, left, cap, nextAt, ok, code, reason } */
export function accountState({ log = [], settings = DEFAULT_GUARD, account, now = Date.now() }) {
  const s = cleanGuard(settings)
  const mine = log.filter(e => e.account === account && COUNTS.has(e.result))
  const used = mine.filter(e => ilDay(Date.parse(e.at)) === ilDay(now)).length
  const last = mine.reduce((m, e) => Math.max(m, Date.parse(e.at) || 0), 0)
  const nextAt = last ? last + s.gapMin * 60e3 : 0
  const base = { used, cap: s.dailyCap, left: Math.max(0, s.dailyCap - used), nextAt: nextAt > now ? new Date(nextAt).toISOString() : null }
  const no = (code, reason) => ({ ...base, ok: false, code, reason })
  if (s.halted[account]) return no('halted', `הפרסום בחשבון נעצר: ${s.halted[account].reason || 'Meta החזירה הגבלה'}. מנהל צריך לבדוק ולאשר להמשיך`)
  if (!base.left) return no('quota', `נוצלה המכסה היומית לחשבון (${s.dailyCap} פרסומים). אפשר שוב מחר`)
  if (nextAt > now) return no('gap', `צריך להמתין עוד ${Math.ceil((nextAt - now) / 60e3)} דקות בין פרסומים באותו חשבון`)
  return { ...base, ok: true, code: '', reason: '' }
}

// Meta's error codes that mean "stop", not "try again": 4 / 17 / 32 / 341 / 613 and 80001–80009 rate limits · 10 / 190 / 200–299 permission and
// token · 368 blocked for policy · 9 (Instagram) and 506 / 1390008 posting too much or the same post again
const STOP_CODES = new Set([4, 9, 10, 17, 32, 102, 190, 341, 368, 506, 613, 1390008])
export const isStop = code => { const c = Number(code); return STOP_CODES.has(c) || (c >= 200 && c <= 299) || (c >= 80000 && c <= 80014) }
/** the answer never came: the post may be up, so it counts and nobody sends it again blindly */
export const isUnknown = e => ['TimeoutError', 'AbortError'].includes(e?.name) || /aborted|timeout|fetch failed|socket|ECONNRESET/i.test(String(e?.message || e?.error || ''))

async function read(client, key) { const { data, error } = await client.from('app_settings').select('value').eq('key', key).maybeSingle(); if (error) throw new Error(error.message); return data?.value ?? null }
async function write(client, key, value) { const { error } = await client.from('app_settings').upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' }); if (error) throw new Error(error.message) }
// the key is the table's primary key, so of two inserts at the same moment exactly one succeeds
async function lock(client, now) {
  const token = `${now.toString(36)}${Math.random().toString(36).slice(2, 10)}`
  await client.from('app_settings').delete().eq('key', LOCK).lt('updated_at', new Date(now - LOCK_MS).toISOString())
  const { error } = await client.from('app_settings').insert({ key: LOCK, value: { token }, updated_at: new Date(now).toISOString() })
  return error ? null : token
}
const unlock = client => client.from('app_settings').delete().eq('key', LOCK)
const entryOf = (o, now) => ({ at: new Date(now).toISOString(), account: String(o.account || ''), name: String(o.name || '').slice(0, 80), platform: o.platform || '', pid: String(o.pid || ''), by: String(o.by || '').slice(0, 60), result: o.result, id: String(o.id || ''), url: String(o.url || ''), error: String(o.error || '').slice(0, 300) })
async function append(client, entry) { const log = (await read(client, LOG)) || []; await write(client, LOG, [entry, ...log].slice(0, LOG_MAX)) }

/**
 * Publish through the guard. `send` does the real call and answers { ok, id, url, … } or { ok: false, error, metaCode? }.
 * Refused → { ok: false, code: busy | quota | gap | halted | simulation | guard, error } and nothing was sent.
 */
export async function guarded(client, { account, name = '', platform = '', pid = '', by = '', now = Date.now() }, send, { onHalt = null } = {}) {
  const meta = { account, name, platform, pid, by }
  let token
  try { token = await lock(client, now) } catch (e) { return { ok: false, code: 'guard', error: `בקרת הפרסום לא זמינה, ולכן לא פורסם דבר: ${e.message}` } }
  if (!token) return { ok: false, code: 'busy', error: 'פרסום אחר רץ עכשיו. נסו שוב בעוד כמה דקות' }
  try {
    let settings
    try {
      settings = cleanGuard((await read(client, SET)) || {})
      const st = accountState({ log: (await read(client, LOG)) || [], settings, account, now })
      if (!st.ok) return { ok: false, code: st.code, error: st.reason, nextAt: st.nextAt }
      if (settings.mode === 'simulation') { await append(client, entryOf({ ...meta, result: 'simulated' }, now)); return { ok: false, code: 'simulation', error: 'מצב סימולציה: כל הבדיקות עברו, ושום דבר לא פורסם' } }
    } catch (e) { return { ok: false, code: 'guard', error: `בקרת הפרסום לא זמינה, ולכן לא פורסם דבר: ${e.message}` } }
    const r = await Promise.resolve().then(send).catch(e => ({ ok: false, error: e.message, metaCode: e.metaCode, unknown: isUnknown(e) }))
    const result = r.ok ? 'published' : r.unknown || (!r.metaCode && isUnknown(r)) ? 'unknown' : 'failed'
    // the post is already up (or not) — a log that can't be written must not turn it into a failure, but nothing more goes out
    const stop = !r.ok && isStop(r.metaCode)
    let logged = true
    try { await append(client, entryOf({ ...meta, result, id: r.id, url: r.url, error: r.error }, now)) } catch { logged = false }
    if (stop || !logged) {
      const reason = stop ? r.error : 'יומן הפרסומים לא נשמר'
      await write(client, SET, { ...settings, halted: { ...settings.halted, [account]: { at: new Date(now).toISOString(), reason, name } } }).catch(() => {})
      if (onHalt) await Promise.resolve(onHalt({ ...meta, reason })).catch(() => {})
    }
    if (result === 'unknown') return { ...r, ok: false, error: `לא התקבלה תשובה מ-Meta, וייתכן שהפוסט עלה. בדקו בחשבון לפני ניסיון נוסף (${r.error})` }
    return stop ? { ...r, halted: true } : r
  } finally { await Promise.resolve(unlock(client)).catch(() => {}) }
}

/** a publish a person made by hand (Marketplace, Yad2): already done, so it is recorded and counted, never refused */
export async function noteManual(client, { platform, pid = '', by = '', url = '', now = Date.now() }) {
  await append(client, entryOf({ account: `manual:${platform}`, name: platform, platform, pid, by, url, result: 'manual' }, now))
}

/** the screen: settings, every account's state, the latest log lines */
export async function status(client, accounts = [], { now = Date.now() } = {}) {
  const settings = cleanGuard((await read(client, SET)) || {}), log = (await read(client, LOG)) || []
  return { settings, accounts: accounts.map(a => ({ ...a, ...accountState({ log, settings, account: a.account, now }) })), log: log.slice(0, 30) }
}
export async function save(client, patch = {}) {
  const cur = cleanGuard((await read(client, SET)) || {})
  const halted = { ...cur.halted }
  if (patch.resume) delete halted[String(patch.resume)]
  const next = cleanGuard({ mode: patch.mode ?? cur.mode, dailyCap: patch.dailyCap ?? cur.dailyCap, gapMin: patch.gapMin ?? cur.gapMin, halted })
  await write(client, SET, next)
  return next
}
