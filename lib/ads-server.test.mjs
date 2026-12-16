// The ads engine end to end with an in-memory app_settings / contacts and fake Meta / WhatsApp (lib/ads-server.js).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as Ads from './ads-server.js'
import { adCode, DAY } from './ads.js'

function fakeDb({ contacts = [] } = {}) {
  const rows = new Map()
  const q = (table) => {
    const st = { table, filters: [], single: false }
    const run = () => {
      if (table === 'contacts') return { data: contacts.map(c => ({ id: c.id, created_at: c.created_at, utm: c.crm_data?.origin?.utm?.utm_content })).filter(r => String(r.utm || '').startsWith('ad-')), error: null }
      let list = [...rows.entries()].map(([key, value]) => ({ key, value }))
      for (const [k, op, v] of st.filters) list = list.filter(r => op === 'eq' ? r[k] === v : new RegExp('^' + v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*') + '$').test(r[k]))
      return st.single ? { data: list[0] || null, error: null } : { data: list, error: null }
    }
    const api = {
      select() { return api }, eq(k, v) { st.filters.push([k, 'eq', v]); return api }, like(k, v) { if (table !== 'contacts') st.filters.push([k, 'like', v]); return api },
      limit() { return api }, maybeSingle() { st.single = true; return api },
      upsert(row) { rows.set(row.key, structuredClone(row.value)); return Promise.resolve({ error: null }) },
      then(ok, fail) { return Promise.resolve(run()).then(ok, fail) },
    }
    return api
  }
  return { from: q, rows }
}
const PID = '1765000000123'
const property = (x = {}) => ({ id: Number(PID), title: 'גולדה מאיר 5, הוד השרון', price: 4650000, published: true, status: 'בשיווק', images: ['https://s/a.jpg', 'https://s/b.jpg', 'https://s/c.jpg'], ...x })
function deps(db, prop, calls) {
  return {
    getProperty: async () => prop.current,
    mktState: async () => ({ property: prop.current, sheet: { published: true, link: `https://www.afikhanahal.co.il/p/${PID}`, images: prop.current?.images || [] }, docs: { fb_page: { content: { versions: [{ hook: 'למכירה: 5.5 חדרים בהוד השרון', body: 'גוף', cta: 'לפרטים', hashtags: [] }] }, angles: { items: [{ angle: 'numbers', label: 'המספרים', hook: 'למכירה: המספרים', body: 'גוף אחר {link}', cta: 'דברו איתנו', hashtags: [] }] } } } }),
    publish: async (pid, platform, { text, media }) => { calls.push(['publish', platform, text, media]); return { ok: true, id: `p_${calls.length}`, url: `https://facebook.com/p_${calls.length}` } },
    record: async (pid, platform, entry) => { calls.push(['record', platform, entry.action]); return {} },
    removePost: async id => { calls.push(['delete', id]); return { ok: true } },
    insights: async () => ({ reach: 500, clicks: 3, likes: 4 }),
    notify: async text => { calls.push(['notify', text]); return { ok: true } },
  }
}

test('tick: an automatic refresh held by the hour / the daily cap waits for the next tick — not "due", no notice; a real failure is due', async () => {
  for (const [code, status] of [['gap', 'live'], ['quota', 'live'], ['', 'due']]) {
    const db = fakeDb(), prop = { current: property() }, calls = []
    await Ads.saveSettings(db, { backfilled: true })
    await Ads.registerPublish(db, PID, 'fb_page', { status: 'published', action: 'publish', text: 'א', media: ['https://s/a.jpg'], externalId: 'p_0', at: new Date(Date.now() - 4 * DAY).toISOString() }, prop.current)
    const d = { ...deps(db, prop, calls), publish: async () => ({ ok: false, code, error: 'x' }), insights: null }
    await Ads.act(db, { key: `${PID}:fb_page`, op: 'settings', patch: { refreshDays: 3, auto: true } }, d)
    await Ads.tick(db, d)
    assert.equal((await Ads.readAd(db, `${PID}:fb_page`)).status, status)
    assert.equal(calls.some(c => c[0] === 'notify'), status === 'due')
  }
})

test('a publish registers the ad; list shows it with its tracking link and numbers; a test or the site never does', async () => {
  const code = adCode(PID, 'fb_page')
  const db = fakeDb({ contacts: [{ id: 9, created_at: new Date().toISOString(), crm_data: { origin: { utm: { utm_content: `ad-${code}` } } } }] })
  const prop = { current: property() }
  await Ads.saveSettings(db, { backfilled: true })
  assert.equal(await Ads.registerPublish(db, PID, 'fb_page', { status: 'published', action: 'test', text: 'x' }), null)
  assert.equal(await Ads.registerPublish(db, PID, 'site', { status: 'published', action: 'publish', text: 'x' }), null)
  await Ads.registerPublish(db, PID, 'fb_page', { status: 'published', action: 'publish', text: `א https://www.afikhanahal.co.il/m/${code}`, media: ['https://s/a.jpg'], externalId: 'p_0', url: 'https://facebook.com/p_0', at: new Date(Date.now() - 2 * DAY).toISOString() }, prop.current)
  db.rows.set(`adclk:${code}`, { total: 5, days: { [new Date().toISOString().slice(0, 10)]: 5 } })
  const l = await Ads.list(db, { getProperty: async () => prop.current })
  assert.equal(l.ads.length, 1)
  const a = l.ads[0]
  assert.equal(a.key, `${PID}:fb_page`); assert.ok(a.trackUrl.endsWith(`/m/${code}`)); assert.equal(a.m.clicks.total, 5); assert.equal(a.m.leads.total, 1)
  assert.equal(l.totals.live, 1); assert.equal(l.totals.leads, 1)
})

test('refresh: prepare picks a new angle and photos; publish goes out on the page; mark on a manual channel; a price change waits for approval', async () => {
  const db = fakeDb(), prop = { current: property() }, calls = []
  await Ads.saveSettings(db, { backfilled: true })
  await Ads.registerPublish(db, PID, 'fb_page', { status: 'published', action: 'publish', text: 'א', media: ['https://s/a.jpg'], externalId: 'p_0' }, prop.current)
  const key = `${PID}:fb_page`
  const p = await Ads.act(db, { key, op: 'prepare' }, deps(db, prop, calls))
  assert.ok(p.ok && p.ad.prepared.angle === 'numbers' && p.ad.prepared.text.includes('/m/') && p.ad.prepared.media[0] !== 'https://s/a.jpg')
  const r = await Ads.act(db, { key, op: 'publish' }, deps(db, prop, calls))
  assert.ok(r.ok); assert.equal(r.ad.versions.length, 2); assert.ok(r.ad.versions[1].refresh); assert.equal(r.ad.prepared, null)
  assert.ok(calls.some(c => c[0] === 'publish') && calls.some(c => c[0] === 'record' && c[2] === 'refresh'))
  // the price changed → refused until approved
  prop.current = property({ price: 4500000 })
  const w = await Ads.act(db, { key, op: 'publish' }, deps(db, prop, calls))
  assert.equal(w.code, 'approve')
  assert.ok((await Ads.act(db, { key, op: 'publish', approve: true }, deps(db, prop, calls))).ok)
  // Marketplace: no API → "publish" refused, "mark" records the new version
  prop.current = property()
  await Ads.registerPublish(db, PID, 'fb_market', { status: 'manual-published', action: 'manual', text: 'מ' }, prop.current)
  assert.equal((await Ads.act(db, { key: `${PID}:fb_market`, op: 'publish' }, deps(db, prop, calls))).code, 'manual')
  const mk = await Ads.act(db, { key: `${PID}:fb_market`, op: 'mark', url: 'https://facebook.com/marketplace/item/1' }, deps(db, prop, calls))
  assert.ok(mk.ok && mk.ad.versions.length === 2 && mk.ad.url.includes('marketplace'))
  // a sold property: nothing goes out
  prop.current = property({ status: 'נמכר' })
  assert.equal((await Ads.act(db, { key, op: 'publish', approve: true }, deps(db, prop, calls))).code, 'stop')
})

test('remove: a page post is deleted on Facebook and a copy kept; bulk actions report each ad', async () => {
  const db = fakeDb(), prop = { current: property() }, calls = []
  await Ads.saveSettings(db, { backfilled: true })
  await Ads.registerPublish(db, PID, 'fb_page', { status: 'published', action: 'publish', text: 'א', externalId: `${PID}_77` }, prop.current)
  await Ads.registerPublish(db, PID, 'yad2', { status: 'manual-published', action: 'manual', text: 'י' }, prop.current)
  const r = await Ads.actMany(db, { keys: [`${PID}:fb_page`, `${PID}:yad2`, 'nope:x'], op: 'remove' }, deps(db, prop, calls))
  assert.deepEqual(r.results.map(x => x.ok), [true, true, false])
  assert.ok(calls.some(c => c[0] === 'delete' && c[1] === `${PID}_77`))
  const ad = await Ads.readAd(db, `${PID}:fb_page`)
  assert.equal(ad.status, 'removed'); assert.equal(ad.versions[0].text, 'א')
})

test('tick: a due ad is prepared and the office hears once; auto publishes by itself; a sold property stops its ads; paused = nothing', async () => {
  const db = fakeDb(), prop = { current: property() }, calls = []
  await Ads.saveSettings(db, { backfilled: true })
  const old = new Date(Date.now() - 4 * DAY).toISOString()
  await Ads.registerPublish(db, PID, 'fb_market', { status: 'manual-published', action: 'manual', text: 'מ', at: old }, prop.current)
  await Ads.registerPublish(db, PID, 'fb_page', { status: 'published', action: 'publish', text: 'א', externalId: 'p_0', at: old }, prop.current)
  await Ads.act(db, { key: `${PID}:fb_market`, op: 'settings', patch: { refreshDays: 3 } }, deps(db, prop, calls))
  await Ads.act(db, { key: `${PID}:fb_page`, op: 'settings', patch: { refreshDays: 3, auto: true } }, deps(db, prop, calls))
  // paused → nothing
  await Ads.saveSettings(db, { paused: true })
  assert.ok((await Ads.tick(db, deps(db, prop, calls))).paused)
  await Ads.saveSettings(db, { paused: false })
  const t = await Ads.tick(db, deps(db, prop, calls))
  assert.equal(t.due, 1); assert.equal(t.auto, 1); assert.equal(t.notified, 1); assert.ok(t.insights >= 1)
  assert.equal((await Ads.readAd(db, `${PID}:fb_market`)).status, 'due')
  assert.ok(calls.find(c => c[0] === 'notify')[1].includes('Marketplace'))
  const page = await Ads.readAd(db, `${PID}:fb_page`)
  assert.equal(page.versions.length, 2); assert.equal(page.insights.reach, 500)
  // the same due ad doesn't notify again
  const n0 = calls.filter(c => c[0] === 'notify').length
  await Ads.tick(db, deps(db, prop, calls))
  assert.equal(calls.filter(c => c[0] === 'notify').length, n0)
  // sold → stop + notice
  prop.current = property({ status: 'נמכר' })
  const s = await Ads.tick(db, deps(db, prop, calls))
  assert.equal(s.stopped, 2)
  assert.equal((await Ads.readAd(db, `${PID}:fb_page`)).status, 'stop')
  assert.ok(calls.filter(c => c[0] === 'notify').pop()[1].includes('נמכר'))
})

test('backfill: the Marketing Center history becomes ads once', async () => {
  const db = fakeDb()
  db.rows.set(`mkt:${PID}:history`, [{ at: '2026-12-01T10:00:00Z', platform: 'fb_page', action: 'publish', status: 'published', text: 'א', externalId: 'p_1' }, { at: '2026-12-02T10:00:00Z', platform: 'fb_page', action: 'test', status: 'published', text: 'ט' }, { at: '2026-12-03T10:00:00Z', platform: 'yad2', action: 'manual', status: 'manual-published', text: 'י' }, { at: '2026-12-04T10:00:00Z', platform: 'whatsapp', action: 'send', status: 'sent', text: 'w' }])
  const l = await Ads.list(db, { getProperty: async () => property() })
  assert.deepEqual(l.ads.map(a => a.platform).sort(), ['fb_page', 'yad2'])
  assert.equal(l.ads.find(a => a.platform === 'fb_page').versions.length, 1)
  assert.ok(l.settings.backfilled)
})
