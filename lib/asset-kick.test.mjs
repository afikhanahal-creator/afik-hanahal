import test from 'node:test'
import assert from 'node:assert/strict'
import { nextHop, MAX_HOPS } from './asset-kick.js'
test('the background backup calls itself again only while it makes progress', () => {
  assert.equal(nextHop({ ok: true, done: false, uploaded: 3 }, 0), true)
  assert.equal(nextHop({ ok: true, done: false, moved: 1 }, 5), true)
  assert.equal(nextHop({ ok: true, done: true, uploaded: 3 }, 0), false)          // finished
  assert.equal(nextHop({ ok: true, done: false, uploaded: 0, moved: 0 }, 0), false) // stuck (failures, Drive refused): stop
  assert.equal(nextHop({ ok: false, skipped: 'not-connected' }, 0), false)
  assert.equal(nextHop({ ok: true, done: false, uploaded: 2 }, MAX_HOPS), false)   // a hard cap
})
