import test from 'node:test'
import assert from 'node:assert/strict'
import { queueOrder, queueIndex, queueOf, matchText, filterItems, facets, activeChips, activeCount, toggle, cleanFilter, jobSource } from './market-filter.js'

const J = (id, o = {}) => ({ id, pid: '1', ref: '', kind: 'repost', status: 'waiting', due: '2026-12-16T08:00:00Z', manual: true, ...o })

test('the queue: running first, then by the expected time, then a person before the autopilot before the schedule', () => {
  const jobs = [J('a', { due: '2026-12-16T10:00:00Z' }), J('b', { status: 'running', due: '2026-12-16T12:00:00Z' }), J('c', { pilot: true, due: '2026-12-16T09:00:00Z' }),
    J('d', { manual: false, due: '2026-12-16T09:00:00Z' }), J('e', { due: '2026-12-16T09:00:00Z' }), J('f', { status: 'done' }), J('g', { sim: true })]
  const o = queueOrder(jobs, {})
  assert.deepEqual(o.map(x => x.job.id), ['b', 'e', 'c', 'd', 'a'])
  assert.deepEqual(o.map(x => x.pos), [1, 2, 3, 4, 5])
  assert.equal(o[0].running, true)
  const late = queueOrder([J('x', { due: '2026-12-16T08:00:00Z' }), J('y', { due: '2026-12-16T09:00:00Z' })], { x: '2026-12-16T11:00:00Z' })
  assert.deepEqual(late.map(x => x.job.id), ['y', 'x'], 'the forecast moves a job later')
  assert.equal(late[1].at, '2026-12-16T11:00:00Z')
})

test('an ad and a property find their place in the queue', () => {
  const idx = queueIndex(queueOrder([J('a', { ref: 'acc:1' }), J('b', { pid: '2', kind: 'publish', due: '2026-12-16T09:00:00Z' })]))
  assert.equal(queueOf(idx, '1', 'acc:1').pos, 1)
  assert.equal(queueOf(idx, '2', '').pos, 2)
  assert.equal(queueOf(idx, '1', 'acc:9'), null)
  assert.equal(jobSource(J('p', { pilot: true })), 'pilot')
})

test('search: every word in any order, quotes and final letters forgiven', () => {
  assert.ok(matchText('רמח"ל 6, רעננה', 'רעננה רמחל'))
  assert.ok(matchText('גולדה מאיר 5', 'גולדה-מאיר'))
  assert.ok(matchText('הוד השרון', 'הודהשרון'))
  assert.ok(!matchText('הוד השרון', 'רעננה'))
  assert.ok(matchText('x', ''))
})

const items = [{ city: 'הוד השרון', deal: 'sale', q: 'repost' }, { city: 'הוד השרון', deal: 'rent', q: 'none' }, { city: 'רעננה', deal: 'sale', q: 'none' }]
const fields = [{ key: 'city', label: 'עיר', of: x => x.city }, { key: 'deal', label: 'עסקה', of: x => x.deal, labels: { sale: 'למכירה', rent: 'להשכרה' }, order: ['sale', 'rent'] }, { key: 'q', label: 'בתור', of: x => x.q }]

test('filters and their counts (each field counted with the others applied)', () => {
  const f = { deal: ['sale'] }
  assert.equal(filterItems(items, fields, f).length, 2)
  const fc = facets(items, fields, f)
  const city = fc.find(x => x.key === 'city').options
  assert.deepEqual(city.map(o => [o.value, o.n]), [['הוד השרון', 1], ['רעננה', 1]])
  const deal = fc.find(x => x.key === 'deal').options
  assert.deepEqual(deal.map(o => [o.label, o.n, o.on]), [['למכירה', 2, true], ['להשכרה', 1, false]])
  assert.equal(filterItems(items, fields, { city: ['רעננה', 'הוד השרון'], q: [] }).length, 3)
  assert.equal(filterItems(items, fields, { q: 'רעננה' }, x => x.city).length, 1)
})

test('chips, toggling, a count and a stored filter', () => {
  let f = toggle({}, 'deal', 'rent')
  assert.deepEqual(f.deal, ['rent'])
  f = toggle(f, 'deal', 'rent')
  assert.deepEqual(f.deal, [])
  f = { deal: ['rent'], q: 'הוד' }
  assert.deepEqual(activeChips(fields, f).map(c => c.label), ['להשכרה'])
  assert.equal(activeCount(fields, f), 2)
  assert.deepEqual(cleanFilter({ q: 'x', deal: ['sale', 3], bad: ['y'], sort: 'queue' }, fields, ['sort']), { q: 'x', deal: ['sale'], sort: 'queue' })
  assert.equal(facets(items, fields, { city: ['באר שבע'] }).find(x => x.key === 'city').options.find(o => o.value === 'באר שבע').n, 0, 'a chosen value stays, with 0')
})
