import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dayOf, newest, pageDay, raiseLastmod, MOVED } from './sitemap-dates.js'

test('a property says when it changed, never "today" because its time is in milliseconds', () => {
  assert.equal(dayOf(1779830330799), '2026-05-26'); assert.equal(dayOf('1779830330799'), '2026-05-26')
  assert.equal(dayOf('2026-12-06T10:00:00Z'), '2026-12-06'); assert.equal(dayOf(undefined, null, 1779830330799), '2026-05-26')
  assert.equal(dayOf('', 'x'), '')
})
test('a page is never older than the move to www, and a newer one keeps its own date', () => {
  assert.equal(pageDay('2026-09-16'), MOVED); assert.equal(pageDay('2026-12-27'), '2026-12-27'); assert.equal(pageDay(undefined), MOVED)
  assert.equal(newest(['2026-01-01', ''], '2026-02-01', undefined), '2026-02-01')
})
test('raiseLastmod: only the addresses asked for, only upwards', () => {
  const x = '<url><loc>https://a/</loc><lastmod>2026-12-06</lastmod></url><url><loc>https://a/b/</loc><lastmod>2026-12-06</lastmod></url>'
  assert.equal(raiseLastmod(x, '2026-12-20', l => l === 'https://a/'), x.replace('2026-12-06', '2026-12-20'))
  assert.equal(raiseLastmod(x, '2026-11-01', () => true), x); assert.equal(raiseLastmod(x, '', () => true), x)
})
