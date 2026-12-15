import { test } from 'node:test'
import assert from 'node:assert/strict'
import { adCode, parseCode, trackUrl, adLink, goTarget, isBot, addClick, clicksBetween, applyPublish, cleanAdSettings, refreshDue, refreshChecks, nextMedia, nextAngle, dueNotice, leadsByCode, adMetrics, adsTotals, recommendations, stopReason, FILTERS, DAY, AD_CHANNEL_IDS } from './ads.js'

const PID = '1765000000123'
const prop = (x = {}) => ({ id: Number(PID), title: 'גולדה מאיר 5, הוד השרון', price: 4650000, published: true, status: 'בשיווק', images: ['https://s/a.jpg', 'https://s/b.jpg', 'https://s/c.jpg', 'https://s/d.jpg'], ...x })

test('tracking codes: short, reversible, per channel; unknown ones refused', () => {
  const c = adCode(PID, 'fb_page')
  assert.ok(/^[0-9a-z]+f$/.test(c) && c.length <= 10)
  assert.deepEqual(parseCode(c), { pid: PID, platform: 'fb_page', code: c })
  assert.equal(parseCode(c.toUpperCase()).pid, PID)
  assert.equal(parseCode('abc!'), null); assert.equal(parseCode('12q'), null); assert.equal(adCode(PID, 'site'), '')
  assert.equal(trackUrl(PID, 'fb_market'), `https://www.afikhanahal.co.il/m/${adCode(PID, 'fb_market')}`)
  // the link in a text: tracked where a link can be clicked, the page elsewhere (Instagram captions, Yad2)
  const page = `https://www.afikhanahal.co.il/p/${PID}`
  assert.ok(adLink(page, 'fb_page', PID).includes('/m/'))
  assert.equal(adLink(page, 'instagram', PID), page); assert.equal(adLink(page, 'yad2', PID), page); assert.equal(adLink('', 'fb_page', PID), '')
  const t = new URL(goTarget(c))
  assert.equal(t.pathname, `/p/${PID}`)
  assert.equal(t.searchParams.get('utm_content'), `ad-${c}`); assert.equal(t.searchParams.get('utm_campaign'), `prop-${PID}`); assert.equal(t.searchParams.get('utm_source'), 'facebook')
  assert.equal(new URL(goTarget('zz!')).pathname, '/properties/')
})

test('clicks: people counted by day, previews and bots apart', () => {
  assert.ok(isBot('facebookexternalhit/1.1') && isBot('WhatsApp/2.23') && isBot('') && isBot('Googlebot'))
  assert.ok(!isBot('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 [FBAN/FBIOS'))
  const t0 = Date.parse('2026-12-10T10:00:00Z')
  let r = addClick({}, t0); r = addClick(r, t0 + 3600e3); r = addClick(r, t0 + DAY); r = addClick(r, t0, true)
  assert.equal(r.total, 3); assert.equal(r.bots, 1); assert.equal(Object.keys(r.days).length, 2)
  assert.equal(clicksBetween(r, t0 + DAY - 3600e3), 1); assert.equal(clicksBetween(r, 0), 3)
  for (let i = 0; i < 200; i++) r = addClick(r, t0 + i * DAY)
  assert.equal(Object.keys(r.days).length, 120)
})

test('registry: a publish makes the ad, the next one adds a version, a repeat of the same post is ignored', () => {
  const t = Date.parse('2026-12-01T10:00:00Z')
  let ad = applyPublish(null, { pid: PID, platform: 'fb_page', property: prop(), entry: { at: '2026-12-01T10:00:00Z', text: 'א', media: ['https://s/a.jpg'], externalId: 'p_1', url: 'https://facebook.com/p_1' }, now: t })
  assert.equal(ad.key, `${PID}:fb_page`); assert.equal(ad.status, 'live'); assert.equal(ad.versions.length, 1); assert.equal(ad.price, 4650000)
  assert.equal(applyPublish(ad, { pid: PID, platform: 'fb_page', property: prop(), entry: { at: '2026-12-02T10:00:00Z', text: 'א', externalId: 'p_1' } }).versions.length, 1)
  ad = applyPublish(ad, { pid: PID, platform: 'fb_page', property: prop(), entry: { at: '2026-12-05T10:00:00Z', text: 'ב', externalId: 'p_2' }, refresh: true, angle: 'numbers' })
  assert.equal(ad.versions.length, 2); assert.equal(ad.publishedAt, '2026-12-05T10:00:00Z'); assert.equal(ad.firstAt, '2026-12-01T10:00:00Z'); assert.ok(ad.versions[1].refresh)
  // settings: a cycle from the list only, automatic only where there is an API
  assert.equal(cleanAdSettings(ad, { refreshDays: 9 }).refreshDays, 0)
  assert.equal(cleanAdSettings(ad, { refreshDays: 5, auto: true }).auto, true)
  assert.equal(cleanAdSettings({ ...ad, platform: 'fb_market' }, { auto: true }).auto, false)
  assert.equal(cleanAdSettings(ad, { paused: true }).status, 'paused')
  assert.equal(cleanAdSettings({ ...ad, status: 'paused' }, { paused: false }).status, 'live')
})

test('refresh: due on its cycle, never for a sold / hidden property, a duplicate or while paused; a price change needs approval', () => {
  const now = Date.parse('2026-12-10T10:00:00Z')
  const ad = { key: `${PID}:fb_market`, pid: PID, platform: 'fb_market', status: 'live', refreshDays: 3, publishedAt: '2026-12-06T10:00:00Z', versions: [{ price: 4650000, media: ['https://s/a.jpg'] }] }
  assert.ok(refreshDue(ad, now)); assert.ok(!refreshDue({ ...ad, refreshDays: 0 }, now)); assert.ok(!refreshDue({ ...ad, refreshDays: 7 }, now)); assert.ok(!refreshDue({ ...ad, status: 'paused' }, now))
  assert.deepEqual(refreshChecks(ad, { property: prop() }), { ok: true, stop: [], approve: [] })
  assert.match(refreshChecks(ad, { property: prop({ status: 'נמכר' }) }).stop[0], /נמכר/)
  assert.match(refreshChecks(ad, { property: prop({ published: false }) }).stop[0], /מוסתר/)
  assert.match(refreshChecks(ad, { property: null }).stop[0], /נמחק/)
  assert.ok(refreshChecks(ad, { property: prop(), settings: { paused: true } }).stop.length)
  assert.ok(refreshChecks(ad, { property: prop(), ads: [{ ...ad, key: 'other' }] }).stop.some(s => /עוד מודעה/.test(s)))
  const pc = refreshChecks(ad, { property: prop({ price: 4500000 }) })
  assert.ok(!pc.ok && !pc.stop.length && /המחיר השתנה/.test(pc.approve[0]))
  assert.equal(stopReason(prop({ status: 'הושכר' })), 'הנכס הושכר')
})

test('the next version: another main photo, the set changes, no repeats; an unused angle', () => {
  const ad = { versions: [{ media: ['https://s/a.jpg', 'https://s/b.jpg'] }] }
  const m = nextMedia(ad, [...prop().images, 'https://s/a.jpg?x=1'])
  assert.notEqual(m[0], 'https://s/a.jpg'); assert.equal(new Set(m.map(u => u.split('?')[0])).size, m.length); assert.equal(m.length, 4)
  assert.ok(m.indexOf('https://s/c.jpg') < m.indexOf('https://s/b.jpg') || m[0] === 'https://s/c.jpg')
  assert.deepEqual(nextMedia(ad, []), [])
  assert.equal(nextAngle({ versions: [{ angle: 'story' }] }, [{ angle: 'story' }, { angle: 'numbers' }]).angle, 'numbers')
  assert.equal(nextAngle({ versions: [] }, []), null)
  const n = dueNotice([{ title: 'גולדה מאיר 5', platform: 'fb_market', pid: PID }])
  assert.ok(n.includes('מודעה אחת מחכה') && n.includes('Marketplace') && n.includes('/admin-panel/ads'))
  assert.equal(dueNotice([]), '')
})

test('numbers: clicks, leads and reach stay separate; versions compared; recommendations only from real numbers', () => {
  const now = Date.parse('2026-12-15T10:00:00Z')
  const code = adCode(PID, 'fb_page')
  let clicks = {}
  for (let i = 0; i < 30; i++) clicks = addClick(clicks, Date.parse('2026-12-02T10:00:00Z') + (i % 5) * DAY)   // 30 in the first version
  for (let i = 0; i < 4; i++) clicks = addClick(clicks, Date.parse('2026-12-09T10:00:00Z') + i * DAY)           // 4 in the second
  const leads = leadsByCode([{ id: 1, created_at: '2026-12-03T10:00:00Z', crm_data: { origin: { utm: { utm_content: `ad-${code}` } } } }, { id: 2, created_at: '2026-12-03T10:00:00Z', crm_data: { origin: { utm: { utm_content: 'spring' } } } }])
  assert.deepEqual(Object.keys(leads), [code])
  const ad = { key: `${PID}:fb_page`, pid: PID, platform: 'fb_page', status: 'live', title: 'גולדה מאיר 5', firstAt: '2026-12-01T10:00:00Z', publishedAt: '2026-12-08T10:00:00Z',
    versions: [{ at: '2026-12-01T10:00:00Z', text: `x https://www.afikhanahal.co.il/m/${code}` }, { at: '2026-12-08T10:00:00Z', refresh: true, text: `y https://www.afikhanahal.co.il/m/${code}` }], insights: { reach: 900, clicks: 4, likes: 5, comments: 1, shares: 0 } }
  const m = adMetrics(ad, { clicks, leads: leads[code], now })
  assert.equal(m.clicks.total, 34); assert.equal(m.leads.total, 1); assert.equal(m.conv, 2.9); assert.equal(m.reach, 900); assert.equal(m.engagement, 6)
  assert.equal(m.versions.length, 2); assert.equal(m.versions[0].clicks, 30); assert.equal(m.versions[1].clicks, 4)
  const rows = [{ ad, m, property: prop() }]
  const recs = recommendations(rows, { now })
  assert.ok(recs.some(r => r.kind === 'version')); assert.ok(recs.some(r => r.kind === 'hook'))
  // sold → the first and only advice for that ad is to take it down
  const sold = recommendations([{ ad, m, property: prop({ status: 'נמכר' }) }], { now })
  assert.equal(sold.length, 1); assert.equal(sold[0].kind, 'stop')
  // many clicks, no leads
  const noLead = adMetrics({ ...ad, versions: [{ at: '2026-12-01T10:00:00Z', text: `/m/${code}` }] }, { clicks, leads: [], now })
  assert.ok(recommendations([{ ad, m: noLead, property: prop() }], { now }).some(r => r.kind === 'leads'))
  // a tracked ad with no click after 5 days; an old manual ad with no cycle
  const quiet = { ...ad, platform: 'fb_market', key: 'q', insights: null, versions: [{ at: '2026-12-01T10:00:00Z', text: `/m/${adCode(PID, 'fb_market')}` }], publishedAt: '2026-12-01T10:00:00Z' }
  // an ad posted before the tracking links: no click count, no "no clicks" advice
  const old = adMetrics({ ...quiet, versions: [{ at: '2026-12-01T10:00:00Z', text: 'https://www.afikhanahal.co.il/p/1' }] }, { now })
  assert.ok(!old.tracked && old.linkMissing)
  assert.ok(!recommendations([{ ad: quiet, m: old, property: prop() }], { now }).some(r => r.kind === 'quiet'))
  const qr = recommendations([{ ad: quiet, m: adMetrics(quiet, { now }), property: prop() }], { now })
  assert.ok(qr.some(r => r.kind === 'quiet') && qr.some(r => r.kind === 'refresh'))
  const t = adsTotals(rows.map(r => ({ ...r, m })))
  assert.equal(t.clicks, 34); assert.equal(t.leads, 1); assert.equal(t.reach, 900); assert.equal(t.live, 1)
  assert.ok(FILTERS.stale.test({ ad, m }) && !FILTERS.removed.test({ ad, m }))
  assert.ok(AD_CHANNEL_IDS.includes('fb_market') && !AD_CHANNEL_IDS.includes('whatsapp'))
})
