// Which Marketplace ad brought a lead: the links, the rules, and the server end to end with an in-memory database. All names are made up.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { adTag, adRef, linkOf, sourceOf, isQualified, leadsPerAd, linkIn, replyOf, langOf } from './market-leads.js'
import { parseCode, goTarget, leadsByCode, clicksByBase, adCode } from './ads.js'
import * as S from './market-sync-server.js'

const PID = '1765000000123', AD = (key, o = {}) => ({ account: '1000000001', key, title: `מודעה ${key}`, pid: PID, kind: 'property', how: 'person', status: 'active', listedAt: '2026-12-01', clicks: 3, days: {}, titles: [], ...o })
const A = AD('111111'), B = AD('222222'), ads = [A, B]
const via = l => ({ origin: { utm: { utm_medium: 'marketplace', utm_content: new URL(goTarget(linkOf(l).split('/m/')[1])).searchParams.get('utm_content') } } })
const L = (id, crm, at = '2026-12-10T10:00:00Z') => ({ id, name: `ליד ${id}`, created_at: at, crm_data: crm })

test('every ad has a link of its own that opens the property and says which ad it was', () => {
  assert.notEqual(linkOf(A), linkOf(B)); assert.equal(linkOf({ ...A, pid: '' }), '')
  assert.equal(linkOf({ ...A, title: 'כותרת אחרת', price: 1 }), linkOf(A))
  const c = parseCode(linkOf(A).split('/m/')[1])
  assert.deepEqual([c.pid, c.platform, c.ad, c.base], [PID, 'fb_market', adTag(A), adCode(PID, 'fb_market')])
  assert.ok(goTarget(c.code).includes(`/p/${PID}?`)); assert.ok(c.code.length <= 30)
  assert.equal(parseCode(`${adCode(PID, 'fb_page')}-abc`), null)          // only Marketplace has several ads of one property
})
test('the link names the ad, a person wins, and nothing is guessed', () => {
  assert.deepEqual(sourceOf(L(1, via(A)), ads), { ref: adRef(A), how: 'link', pid: PID, market: true })
  assert.equal(sourceOf(L(1, { ...via(A), marketAd: { ref: adRef(B) } }), ads).ref, adRef(B))
  assert.deepEqual(sourceOf(L(1, { ...via(A), marketAd: { none: true } }), ads), { ref: '', how: 'none', pid: '', market: false })
  // the property's general Marketplace link: from Marketplace, but which ad is not known, even when the property has a single ad
  const general = L(1, { origin: { utm: { utm_content: `ad-${adCode(PID, 'fb_market')}` } } })
  assert.deepEqual(sourceOf(general, [A]), { ref: '', how: '', pid: PID, market: true })
  for (const crm of [{}, { origin: { utm: { utm_content: `ad-${adCode(PID, 'fb_page')}` } } }, { origin: { utm: { utm_source: 'facebook' } }, propTitle: A.title }]) assert.equal(sourceOf(L(1, crm), ads).market, false)
  assert.equal(sourceOf(L(1, via(AD('999999'))), ads).ref, '')             // an ad we don't have
  assert.equal(sourceOf(L(1, via(A)), [{ ...A, pid: '5' }]).ref, adRef(A)) // the ad moved to another property: still that ad
})
test('the ready answer: the ad\'s own link, in the ad\'s language, with no price', () => {
  const t = replyOf({ ...A, title: 'דירה בנשר', price: 3350000 }, 'נשר 9, כפר סבא')
  assert.ok(t.includes('נשר 9, כפר סבא') && t.endsWith(linkOf(A))); assert.ok(!/3,?350|₪/.test(t))
  const en = replyOf({ ...A, title: '5 Beds 4 Baths House' }, 'נשר 9')
  assert.ok(!/[א-ת]/.test(en) && en.endsWith('?lang=en')); assert.equal(langOf('Maison à vendre, 5 pièces'), 'fr')
  assert.equal(replyOf({ ...A, pid: '' }), '')
  assert.ok(goTarget(linkOf(A).split('/m/')[1], undefined, 'en').endsWith('&lang=en')); assert.ok(!goTarget(linkOf(A).split('/m/')[1]).includes('lang'))
})
test('a lead is counted once, on one ad; qualified = the stage, unless a person said otherwise', () => {
  const r = leadsPerAd([L(1, { ...via(A), leadStatus: 'meeting' }), L(1, via(A)), L(2, { ...via(A), marketAd: { ref: adRef(B) }, leadStatus: 'won', qualified: 'no' }), L(3, { origin: { utm: { utm_medium: 'marketplace' } } }), L(4, {})], ads)
  assert.deepEqual([r.total, r.loose.length, r.byAd[adRef(A)].total, r.byAd[adRef(A)].qualified, r.byAd[adRef(B)].person, r.byAd[adRef(B)].qualified], [3, 1, 1, 1, 1, 0])
  assert.deepEqual([isQualified({ leadStatus: 'new' }), isQualified({ leadStatus: 'new', qualified: 'yes' }), isQualified({ leadStatus: 'negotiating' })], [false, true, true])
  assert.deepEqual([linkIn(A, null), linkIn(A, { total: 1 }), linkIn({ ...A, linkedAt: 'x' }, null)], [false, true, true])
})
test('the ads screen keeps counting a property as a whole', () => {
  const base = adCode(PID, 'fb_market'), code = `${base}-${adTag(A)}`
  assert.deepEqual(leadsByCode([{ id: 1, utm_content: `ad-${code}` }, { id: 2, utm_content: `ad-${base}` }])[base].map(x => x.id), [1, 2])
  const r = clicksByBase({ [base]: { total: 2, days: { '2026-12-10': 2 } }, [code]: { total: 3, days: { '2026-12-10': 1, '2026-12-11': 2 } }, x1f: { total: 9 } })
  assert.deepEqual([r[base].total, r[base].days, r.x1f.total, Object.keys(r).length], [5, { '2026-12-10': 3, '2026-12-11': 2 }, 9, 2])
})

export function fakeDb(contacts = []) {
  const rows = new Map()
  const from = table => {
    const f = []; let one = false, op = '', range = null
    const run = () => {
      if (table === 'contacts') { if (contacts === null) return { error: { message: 'down' } }; return { data: structuredClone(contacts.filter(c => f.every(t => t(c))).slice(range[0], range[1] + 1)) } }
      const ks = [...rows.keys()].filter(k => f.every(t => t(k)))
      if (op === 'delete') { ks.forEach(k => rows.delete(k)); return {} }
      const data = ks.map(k => ({ key: k, value: structuredClone(rows.get(k)) }))
      return { data: one ? data[0] || null : data }
    }
    const rx = v => new RegExp(`^${v.replace(/%/g, '.*')}$`)
    const q = { select: () => q, order: () => q, range: (a, b) => { range = [a, b]; return q }, delete: () => { op = 'delete'; return q }, eq: (_, v) => { f.push(k => k === v); return q },
      like: (_, v) => { f.push(x => rx(v).test(table === 'contacts' ? x.crm_data?.origin?.utm?.utm_content || '' : x)); return q }, not: () => { f.push(x => x.crm_data?.marketAd !== undefined); return q },
      maybeSingle: () => { one = true; return q }, upsert: async r => { for (const x of [r].flat()) rows.set(x.key, structuredClone(x.value)); return {} }, then: (a, b) => Promise.resolve(run()).then(a, b) }
    return q
  }
  return { rows, from }
}
const deps = { properties: async () => [{ id: PID, title: 'נכס', street: 'נשר 9', location: 'כפר סבא', price: 5000000, status: 'בשיווק', images: [] }] }
const fill = db => { for (const l of ads) db.rows.set(`mkl:${adRef(l)}`, l); return db }

test('the screen: leads and link clicks per ad; a failed read is "not available", not zero', async () => {
  const db = fill(fakeDb([L(1, via(A)), L(2, { ...via(A), marketAd: { ref: adRef(B) } }), L(3, { name: 'לא קשור' })]))
  db.rows.set(`adclk:${linkOf(A).split('/m/')[1]}`, { total: 4 })
  const d = await S.desk(db, deps), row = k => d.listings.find(l => l.key === k)
  assert.deepEqual([row('111111').leads.total, row('111111').linkClicks, row('111111').linkIn, row('222222').leads.person, row('222222').linkIn], [1, 4, true, 1, false])
  assert.deepEqual([d.leads.total, d.leads.loose, d.leads.people.length], [2, 0, 2])                     // lead 2 fits both reads and counts once
  assert.equal(JSON.stringify(d).includes('לא קשור'), false)
  const down = await S.desk(fill(fakeDb(null)), deps)
  assert.deepEqual([down.leads, down.listings[0].leads], [null, null])
})
test('"the link is in the ad" is kept by the next sync; the lead card gets the office\'s ads only', async () => {
  const db = fill(fakeDb()); db.rows.set('mkl:1000000001:333333', AD('333333', { title: 'רכב', pid: '', kind: 'personal' }))
  await S.act(db, deps, { op: 'linked', account: A.account, key: A.key, on: true })
  await S.agent(db, deps, 'sync', { account: { id: A.account, name: 'x' }, checks: { chrome: true, extension: true, facebook: true, identity: true, marketplace: true, listings: true }, complete: true, listings: [{ title: A.title, listedAt: A.listedAt, status: 'active', clicks: 9 }, { title: B.title, listedAt: B.listedAt, status: 'active' }] })
  assert.ok(db.rows.get(`mkl:${adRef(A)}`).linkedAt)
  assert.ok((await S.act(db, deps, { op: 'linked', account: 'x', key: 'y', on: true })).error)
  assert.deepEqual((await S.pick(db, deps)).ads.map(a => [a.ref, a.property]), [[adRef(A), 'נשר 9, כפר סבא'], [adRef(B), 'נשר 9, כפר סבא']])
})
