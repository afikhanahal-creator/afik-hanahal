// the ads' own photos: read by the agent from "Your listings", kept once by the CRM (lib/market-sync-server.js keepPics)
import test from 'node:test'
import assert from 'node:assert/strict'
import { picKey, picsDue, cleanListing } from './market-sync.js'
import { parsePics, attachPics } from '../agent/market-agent.mjs'
import { keepPics } from './market-sync-server.js'

const U = 'https://scontent.ftlv6-1.fna.fbcdn.net/v/t45.5328-4/975231196_190992_n.jpg?stp=c0.0&_nc_ht=x&oh=00_A&oe=6B2EA8DE'
test('picKey: the photo file name, not its expiring signature', () => {
  assert.equal(picKey(U), '975231196_190992_n.jpg')
  assert.equal(picKey(U.replace('oe=6B2EA8DE', 'oe=7C000000')), '975231196_190992_n.jpg')
  for (const bad of ['', 'http://scontent.x.fbcdn.net/v/a/12345678.jpg', 'https://evil.com/v/12345678.jpg', 'https://scontent.x.fbcdn.net.evil.com/a/12345678.jpg', 'javascript:alert(1)']) assert.equal(picKey(bad), '', bad)
})
test('cleanListing keeps only a Facebook photo address', () => {
  assert.equal(cleanListing({ title: 'כיסא', pic: U }).pic, U)
  assert.equal(cleanListing({ title: 'כיסא', pic: 'https://evil.com/a.jpg' }).pic, undefined)
})
test('picsDue: a photo is copied once, again only when it changed', () => {
  const rows = [{ key: 'a', pic: U }, { key: 'b', pic: U, thumbKey: '975231196_190992_n.jpg' }, { key: 'c', pic: U.replace('975231196', '111111111'), thumbKey: '975231196_190992_n.jpg' }, { key: 'd' }]
  assert.deepEqual(picsDue(rows).map(r => r.key), ['a', 'c'])
})
test('parsePics: Boost id → photo, nothing else', () => {
  const m = parsePics(`27451351291228612\t${U}\n123\t${U}\n29383034578054971\thttps://evil.com/x.jpg\n`)
  assert.deepEqual([...m.keys()], ['27451351291228612'])
})
test('keepPics: copied to storage, the row keeps our address and never the signed one', async () => {
  const up = []
  const st = { from: () => ({ upload: async (path, buf, o) => { up.push({ path, n: buf.length, o }); return {} }, getPublicUrl: p => ({ data: { publicUrl: `https://x.supabase.co/storage/v1/object/public/property-media/${p}` } }) }) }
  const deps = { storage: () => st, fetch: async u => ({ ok: true, arrayBuffer: async () => new Uint8Array(4000).buffer, u }) }
  const rows = [{ key: '27451351291228612', pic: U }, { key: 't9', pic: U, thumbKey: '975231196_190992_n.jpg', thumb: 'old' }, { key: 'x' }]
  const r = await keepPics({}, deps, '1000', rows)
  assert.deepEqual(r, { kept: 1, failed: 0 })
  assert.equal(up[0].path, 'market/1000/27451351291228612-975231196_190992_n.jpg')
  assert.equal(up[0].o.cacheControl, '31536000')
  assert.match(rows[0].thumb, /property-media\/market\/1000\//)
  assert.equal(rows[1].thumb, 'old')
  assert.ok(rows.every(l => !('pic' in l)))
})
test('keepPics: a failed download keeps nothing and breaks nothing', async () => {
  const deps = { storage: () => ({ from: () => ({}) }), fetch: async () => ({ ok: false, status: 403 }) }
  const rows = [{ key: 'a', pic: U }]
  assert.deepEqual(await keepPics({}, deps, '1', rows), { kept: 0, failed: 1 })
  assert.equal(rows[0].thumb, undefined); assert.ok(!('pic' in rows[0]))
})

test('an edit can wait next to a renewal of the same ad, not next to another edit or a repost', async () => {
  const { problem } = await import('./market-now.js')
  const p = { id: 7, status: 'בשיווק', price: 1000000, images: ['https://x/a.jpg'], location: 'כפר סבא' }
  const ad = { account: 'a', key: 'k', pid: '7', status: 'active', lid: '123456789', price: 1000000, seenAt: new Date().toISOString(), title: 'דירה בכפר סבא' }
  const j = kind => ({ id: kind, pid: '7', ref: 'a:k', kind, status: 'waiting' })
  assert.equal(problem('edit', p, ad, { listings: [ad], jobs: [j('renew')] }), '')
  assert.equal(problem('renew', p, ad, { listings: [ad], jobs: [j('edit')] }), '')
  assert.equal(problem('edit', p, ad, { listings: [ad], jobs: [j('edit')] }), 'כבר יש פעולה פתוחה למודעה הזו')
  assert.equal(problem('edit', p, ad, { listings: [ad], jobs: [j('repost')] }), 'כבר יש פעולה פתוחה למודעה הזו')
})

test('attachPics: every card gets its photo, also the sold ones with no Boost button', () => {
  const V = U.replace('975231196', '222222222'), W = U.replace('975231196', '333333333')
  const ls = [{ post: '27451351291228612', title: 'וילה', price: 9900000 }, { post: '', title: 'מקרן קול JBL', price: 400 }, { post: '', title: 'משרד 165', price: 10750 }, { post: '', title: 'משרד 165', price: 10750 }]
  const text = `27451351291228612\tוילה\t₪9,900,000\t${U}\n-\tמקרן קול JBL\t₪400₪700\t${V}\n-\tמשרד 165\t₪10,750\t${W}\n-\tמשרד 165\t₪10,750\t${U}\n-\tאחר\t₪5\thttps://evil.com/x.jpg`
  assert.equal(attachPics(ls, text, true), 4)
  assert.deepEqual(ls.map(l => l.pic), [U, V, W, U])
  const two = [{ post: '', title: 'לא קיים', price: 1 }]
  assert.equal(attachPics(two, text, true), 0)
})
