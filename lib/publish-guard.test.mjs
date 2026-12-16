// The publishing guard with an in-memory app_settings (insert refuses an existing key, like the real primary key).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { cleanGuard, accountState, isStop, isUnknown, guarded, noteManual, status, save, LOCK_MS } from './publish-guard.js'

const NOW = Date.parse('2026-12-16T08:00:00Z'), MIN = 60e3
function fakeDb({ failRead = '', failWrite = '' } = {}) {
  const rows = new Map()
  return { rows, from: () => ({
    select: () => ({ eq: (_, k) => ({ maybeSingle: async () => (k === failRead ? { error: { message: 'down' } } : { data: rows.has(k) ? { value: structuredClone(rows.get(k).value) } : null }) }) }),
    upsert: async r => (r.key === failWrite ? { error: { message: 'down' } } : (rows.set(r.key, structuredClone(r)), {})),
    insert: async r => (rows.has(r.key) ? { error: { code: '23505', message: 'duplicate key' } } : (rows.set(r.key, structuredClone(r)), {})),
    delete: () => ({ eq: (_, k) => { const p = { lt: async (_c, t) => { if (rows.has(k) && rows.get(k).updated_at < t) rows.delete(k); return {} }, then: (ok, no) => { rows.delete(k); return Promise.resolve({}).then(ok, no) }, catch: f => Promise.resolve().catch(f) }; return p } }),
  }) }
}
const A = { account: 'fb:1', name: 'העמוד', platform: 'fb_page', pid: '5', by: 'admin' }
const ok = async () => ({ ok: true, id: 'p1', url: 'https://facebook.com/p1' })

test('settings: live by default, the gap never under an hour, the cap 1–10', () => {
  assert.deepEqual(cleanGuard({}), { mode: 'live', dailyCap: 3, gapMin: 60, halted: {} })
  const s = cleanGuard({ dailyCap: 99, gapMin: 1 })
  assert.deepEqual([s.dailyCap, s.gapMin], [10, 60])
})
test('the cap and the gap are per account; a failure is free; an unknown answer counts', () => {
  const e = (min, o = {}) => ({ account: 'a', result: 'published', at: new Date(NOW - min * MIN).toISOString(), ...o })
  assert.equal(accountState({ log: [e(10)], account: 'a', now: NOW }).code, 'gap')
  assert.equal(accountState({ log: [e(10)], account: 'b', now: NOW }).ok, true)
  assert.equal(accountState({ log: [e(61), e(130), e(200)], account: 'a', now: NOW }).code, 'quota')
  assert.equal(accountState({ log: [e(61), e(130), e(11 * 60)], account: 'a', now: NOW }).left, 1)     // the third was yesterday in Israel
  assert.equal(accountState({ log: [e(5, { result: 'failed' }), e(5, { result: 'simulated' })], account: 'a', now: NOW }).used, 0)
  assert.equal(accountState({ log: [e(5, { result: 'unknown' })], account: 'a', now: NOW }).code, 'gap')
})
test('which errors stop an account', () => {
  for (const c of [4, 10, 190, 200, 368, 613, 80002]) assert.equal(isStop(c), true, String(c))
  for (const c of [undefined, 1, 2, 100, 324]) assert.equal(isStop(c), false, String(c))
  assert.equal(isUnknown({ name: 'TimeoutError' }), true)
  assert.equal(isUnknown({ message: 'Invalid image' }), false)
})
test('a publish goes out once, then the hour holds — and the lock is always released', async () => {
  const db = fakeDb(); let sent = 0
  const send = async () => { sent++; return ok() }
  assert.equal((await guarded(db, { ...A, now: NOW }, send)).ok, true)
  assert.equal((await guarded(db, { ...A, now: NOW + MIN }, send)).code, 'gap')
  assert.equal((await guarded(db, { ...A, account: 'ig:1', now: NOW + MIN }, send)).ok, true)
  assert.equal((await guarded(db, { ...A, now: NOW + 61 * MIN }, send)).ok, true)
  assert.equal(sent, 3)
  assert.equal(db.rows.has('publish_guard_lock'), false)
})
test('two at the same moment: one goes out; a lock left by a dead function frees itself', async () => {
  const db = fakeDb(); let sent = 0
  const slow = async () => { sent++; await new Promise(r => setTimeout(r, 20)); return ok() }
  const r = await Promise.all([guarded(db, { ...A, now: NOW }, slow), guarded(db, { ...A, account: 'ig:1', now: NOW }, slow)])
  assert.equal(sent, 1)
  assert.deepEqual(r.map(x => x.code || 'ok').sort(), ['busy', 'ok'])
  db.rows.set('publish_guard_lock', { key: 'publish_guard_lock', value: {}, updated_at: new Date(NOW).toISOString() })
  assert.equal((await guarded(db, { ...A, account: 'x', now: NOW + MIN }, ok)).code, 'busy')
  assert.equal((await guarded(db, { ...A, account: 'x', now: NOW + LOCK_MS + 1 }, ok)).ok, true)
})
test('simulation: checked and logged, nothing sent, and never told as published', async () => {
  const db = fakeDb(); let sent = 0
  await save(db, { mode: 'simulation' })
  const r = await guarded(db, { ...A, now: NOW }, async () => { sent++; return ok() })
  assert.deepEqual([r.ok, r.code, sent], [false, 'simulation', 0])
  assert.equal((await status(db, [A], { now: NOW })).log[0].result, 'simulated')
})
test('a limit or a permission error stops that account only, until a manager resumes', async () => {
  const db = fakeDb(), told = []
  const r = await guarded(db, { ...A, now: NOW }, async () => ({ ok: false, error: 'blocked', metaCode: 368 }), { onHalt: async h => told.push(h.account) })
  assert.equal(r.halted, true); assert.deepEqual(told, ['fb:1'])
  assert.equal((await guarded(db, { ...A, now: NOW + 5 * 60 * MIN }, ok)).code, 'halted')
  assert.equal((await guarded(db, { ...A, account: 'ig:1', now: NOW + MIN }, ok)).ok, true)
  await save(db, { resume: 'fb:1' })
  assert.equal((await guarded(db, { ...A, now: NOW + 5 * 60 * MIN }, ok)).ok, true)
})
test('an ordinary failure neither stops nor counts; a timeout counts and says the post may be up', async () => {
  const db = fakeDb()
  assert.equal((await guarded(db, { ...A, now: NOW }, async () => ({ ok: false, error: 'bad image', metaCode: 324 }))).halted, undefined)
  const r = await guarded(db, { ...A, now: NOW }, async () => { const e = new Error('The operation was aborted due to timeout'); e.name = 'TimeoutError'; throw e })
  assert.match(r.error, /ייתכן שהפוסט עלה/)
  assert.equal((await guarded(db, { ...A, now: NOW + MIN }, ok)).code, 'gap')
})
test('fails closed: unreadable state sends nothing; an unsaved log stops the account', async () => {
  for (const k of ['publish_guard', 'publish_guard_log']) {
    let sent = 0
    assert.equal((await guarded(fakeDb({ failRead: k }), { ...A, now: NOW }, async () => { sent++; return ok() })).code, 'guard')
    assert.equal(sent, 0)
  }
  const db = fakeDb({ failWrite: 'publish_guard_log' })
  assert.equal((await guarded(db, { ...A, now: NOW }, ok)).ok, true)
  assert.equal((await guarded(db, { ...A, now: NOW + 5 * 60 * MIN }, ok)).code, 'halted')
})
test('a manual publish is recorded and counted, never refused; settings keep a halted account halted', async () => {
  const db = fakeDb()
  for (let i = 0; i < 4; i++) await noteManual(db, { platform: 'fb_market', pid: '5', now: NOW })
  assert.equal((await status(db, [{ account: 'manual:fb_market' }], { now: NOW })).accounts[0].used, 4)
  await guarded(db, { ...A, now: NOW }, async () => ({ ok: false, error: 'x', metaCode: 190 }))
  assert.ok((await save(db, { dailyCap: 2, halted: {} })).halted['fb:1'])
})
test('no path around the guard: every call that makes a public post in api/meta.js is one the guard wraps', () => {
  const src = readFileSync(new URL('../api/meta.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
  assert.equal((src.match(/\/feed`, tok/g) || []).length, 2)
  assert.equal((src.match(/\/media_publish`, tok/g) || []).length, 2)
  assert.equal((src.match(/mktPublishRaw\(/g) || []).length, 3)      // its definition + the two uses inside the guarded wrapper
  assert.match(src, /function agentDeps\(\) \{\n\s+const d = agentDepsRaw\(\)/)
  assert.equal((src.match(/agentDepsRaw\(/g) || []).length, 2)
})
