import { test } from 'node:test'
import assert from 'node:assert/strict'
import { heToEn, swapCase, passwordCandidates, typingHints, rateCheck, LOGIN_LIMIT, codeFromBytes, cleanCode, addLink, useLink, canSendLink, pruneLinks, LINK_GAP_MS, LINK_DAY_MAX, linkMessage, linkEmail } from './admin-login.js'

test('the keyboard left on Hebrew reads as the English keys', () => {
  assert.equal(heToEn('ךםעןמ'), 'login')
  assert.equal(heToEn('ןמכם123'), 'info123')
  assert.equal(heToEn('abc'), 'abc')            // nothing Hebrew → unchanged
  assert.equal(heToEn("ש'ק"), 'awe')            // the apostrophe key is w on the Hebrew layout
})

test('Caps Lock flips every letter', () => {
  assert.equal(swapCase('Afik2026'), 'aFIK2026')
})

test('password candidates: exact first, trimmed, Hebrew layout, Caps Lock — no repeats', () => {
  assert.deepEqual(passwordCandidates(''), [])
  const c = passwordCandidates(' Secret1 ')
  assert.equal(c[0], ' Secret1 ')
  assert.ok(c.includes('Secret1'))
  assert.ok(c.includes('sECRET1'))
  assert.ok(passwordCandidates('ךםעןמ').includes('login'))
  assert.ok(passwordCandidates('ךםעןמ').includes('LOGIN'))
  assert.equal(new Set(passwordCandidates('abc')).size, passwordCandidates('abc').length)
  assert.ok(passwordCandidates('x'.repeat(5)).length <= 6)
})

test('typing hints say what may have gone wrong, never the password', () => {
  assert.deepEqual(typingHints('ךםע'), ['hebrew'])
  assert.deepEqual(typingHints('abc ', { caps: true }), ['caps', 'spaces'])
  assert.deepEqual(typingHints('abc'), [])
})

test('rate limit: 10 refused tries in 15 minutes, then a wait', () => {
  let rec = null, now = 1_000_000
  for (let i = 0; i < LOGIN_LIMIT.tries; i++) { const r = rateCheck(rec, now, { fail: true }); rec = r.rec }
  const r = rateCheck(rec, now + 1000)
  assert.equal(r.ok, false)
  assert.ok(r.waitMs > 0 && r.waitMs <= LOGIN_LIMIT.windowMs)
  assert.equal(rateCheck(rec, now + LOGIN_LIMIT.windowMs + 1).ok, true)   // the window passed
  assert.equal(rateCheck(null, now).left, LOGIN_LIMIT.tries)
})

test('login links: random code, one use, expire, one a minute, a day cap', () => {
  const code = codeFromBytes(Buffer.from(Array.from({ length: 24 }, (_, i) => i * 37)))
  assert.equal(code.length, 24)
  assert.match(code, /^[a-z2-9]+$/)
  assert.equal(cleanCode(' AB-cd 12 '), 'abcd12')
  let now = 5_000_000
  let list = addLink([], 'h1', now)
  assert.equal(canSendLink(list, now + 1000).ok, false)
  assert.equal(canSendLink(list, now + LINK_GAP_MS + 1).ok, true)
  assert.equal(useLink(list, 'nope', now).why, 'unknown')
  const u = useLink(list, 'h1', now + 1000)
  assert.equal(u.ok, true)
  assert.equal(useLink(u.list, 'h1', now + 2000).why, 'used')
  assert.equal(useLink(list, 'h1', now + 21 * 60e3).why, 'expired')
  let many = []
  for (let i = 0; i < LINK_DAY_MAX; i++) many = addLink(many, `h${i}`, now + i * LINK_GAP_MS * 2)
  assert.equal(canSendLink(many, now + LINK_DAY_MAX * LINK_GAP_MS * 2 + LINK_GAP_MS).why, 'day')
  assert.equal(pruneLinks(many, now + 3 * 86400e3).length, 0)
})

test('the link message says what it is and how long it lasts', () => {
  const t = linkMessage('https://example.test/admin-panel?login=abc')
  assert.match(t, /קישור כניסה/)
  assert.match(t, /20 דקות/)
  const e = linkEmail('https://example.test/admin-panel?login=a"b')
  assert.ok(!e.html.includes('a"b'))
  assert.match(e.html, /dir="rtl"/)
})
