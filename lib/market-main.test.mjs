import test from 'node:test'
import assert from 'node:assert/strict'
import { mainsInUse, freshMain } from './market-now.js'

const P = { id: 7, images: ['https://x/1.jpg', 'https://x/2.jpg', 'https://x/3.jpg'] }
const now = Date.parse('2026-12-20T10:00:00Z')
const ad = (o = {}) => ({ pid: '7', key: 'a', account: 'x', status: 'active', ...o })

test('the main photo of an open ad, of a queued request and of a recent ad is in use', () => {
  const jobs = [
    { id: 'q', pid: '9', kind: 'repost', status: 'waiting', pack: { photos: ['https://y/9.jpg'] } },
    { id: 'd', pid: '7', kind: 'repost', status: 'done', endedAt: '2026-12-10T10:00:00Z', pack: { photos: ['https://x/2.jpg', 'https://x/1.jpg'] } },
    { id: 'old', pid: '7', kind: 'publish', status: 'done', endedAt: '2026-08-01T10:00:00Z', pack: { photos: ['https://x/3.jpg'] } },
    { id: 'me', pid: '7', kind: 'repost', status: 'waiting', pack: { photos: ['https://x/1.jpg'] } },
  ]
  const used = mainsInUse(P, { jobs, listings: [ad()], self: 'me', now })
  assert.ok(used.has('https://y/9.jpg'))
  assert.ok(used.has('https://x/2.jpg'))
  assert.ok(!used.has('https://x/3.jpg'), 'older than 60 days')
  assert.ok(!used.has('https://x/1.jpg'), 'the request itself, and the open ad is known')
})
test('an open ad the system never posted: its main photo is the property\'s first one', () => {
  assert.ok(mainsInUse(P, { listings: [ad()], now }).has('https://x/1.jpg'))
  assert.ok(!mainsInUse(P, { listings: [ad({ status: 'sold' })], now }).has('https://x/1.jpg'))
  assert.ok(mainsInUse(P, { listings: [ad({ covers: [{ to: 'https://x/3.jpg' }] })], now }).has('https://x/3.jpg'))
})
test('a fresh main photo: the first unused moves to the front, nothing unused → refused', () => {
  assert.deepEqual(freshMain(P.images, new Set()), { photos: P.images, changed: false })
  const r = freshMain(P.images, new Set(['https://x/1.jpg', 'https://x/2.jpg']))
  assert.deepEqual(r.photos, ['https://x/3.jpg', 'https://x/1.jpg', 'https://x/2.jpg'])
  assert.equal(r.changed, true)
  assert.equal(r.was, 'https://x/1.jpg')
  assert.match(freshMain(P.images, new Set(P.images)).error, /תמונה חדשה/)
})
