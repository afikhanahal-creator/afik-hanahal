import test from 'node:test'
import assert from 'node:assert/strict'
import { mergeServerProps } from './propMerge.js'

const NOW = 1796600000000
test('the server copy wins over an older local one, also with one more (deleted) property in the browser', () => {
  const prev = [{ id: 1, size: 154, updatedAt: 1796556893354 }, { id: 2, size: 9, updatedAt: '2026-12-01T00:00:00Z' }, { id: 3, size: 5, updatedAt: 1790000000000 }]
  const out = mergeServerProps(prev, [{ id: 1, size: 136, updatedAt: 1796590000000 }, { id: 2, size: 10, updatedAt: 1796500000000 }], NOW)
  assert.deepEqual(out.map(p => p.size), [136, 10])   // the deleted one (id 3) is gone
})
test('an equal stamp → the server; a local save newer than the server → the local copy', () => {
  assert.equal(mergeServerProps([{ id: 1, size: 154, updatedAt: 5e11 }], [{ id: 1, size: 136, updatedAt: 5e11 }], NOW)[0].size, 136)
  assert.equal(mergeServerProps([{ id: 1, size: 140, updatedAt: NOW }], [{ id: 1, size: 136, updatedAt: NOW - 1000 }], NOW)[0].size, 140)
})
test('a property just added in this browser (not on the server yet) stays for a while', () => {
  const out = mergeServerProps([{ id: NOW - 60e3, size: 1 }], [{ id: 1, size: 2 }], NOW)
  assert.equal(out.length, 2)
})
test('no local list → the server list', () => {
  const data = [{ id: 1 }]
  assert.equal(mergeServerProps([], data), data)
})
