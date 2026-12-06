import test from 'node:test'
import assert from 'node:assert/strict'
import { buildSiteProperty, publishChecks, canPublishNow, pricePublish } from './intake-property.js'
import { pricePerSqm } from './price-sqm.js'

// The shape of the Golda Meir case (2026-12-06), with made-up contact details
const row = {
  id: 1, ref: 'AH-TEST', submitted_at: '2026-12-04T10:00:00Z', owner_verified_at: '2026-12-04T11:00:00Z', overrides: {},
  answers: {
    x_purpose: 'sale', p_type: 'apartment', p_rooms: '5.5', d_ask: '4650000', d_flex: 'little', d_vacate: 'y1',
    p_area: { built: '154', balcony: '18' }, p_floor: { floor: '2', totalFloors: '18' },
    p_address: { city: 'הוד השרון', street: 'גולדה מאיר ', number: '5', neighborhood: '1200' },
    c_privacy: { showAddress: true }, f_parking: { parking: 2 },
    m_pros: 'שקט לחלוטין, נוף פתוח למושבים', m_unique: 'שקט ופסטורלי, קרוב להכל', m_love: 'הכל', m_story: 'מיקום הטוב ביותר',
  },
}
const media = { images: ['https://x/1.jpg', 'https://x/2.jpg', 'https://x/3.jpg'], videos: [] }

test('the balcony goes into the listing and the price per m²', () => {
  const p = buildSiteProperty(row, media)
  assert.equal(p.balconySqm, 18)
  assert.match(p.title, /154 מ"ר \+ מרפסת 18/)
  assert.equal(pricePerSqm(p).value, 28528)
})
test('the entry date is the seller\'s answer, not "by agreement"', () => {
  assert.equal(buildSiteProperty(row, media).entryDate, 'בעוד 6–12 חודשים')
})
test('the street has no double space and a one-word answer stays out of the description', () => {
  const p = buildSiteProperty(row, media)
  assert.equal(p.street, 'גולדה מאיר 5')
  assert.ok(!p.description.split('\n\n').includes('הכל'))
  assert.ok(p.description.includes('מיקום הטוב ביותר'))
})
test('the office can correct the balcony', () => {
  assert.equal(buildSiteProperty({ ...row, overrides: { balconySqm: '12' } }, media).balconySqm, 12)
})
test('checks: a property with a city and photos can be published; a draft or no city cannot', () => {
  const p = buildSiteProperty(row, media)
  assert.ok(canPublishNow(publishChecks(row, p)))
  assert.ok(!canPublishNow(publishChecks({ ...row, submitted_at: null }, p)))
  const noCity = { ...row, answers: { ...row.answers, p_address: {} } }
  assert.ok(publishChecks(noCity, buildSiteProperty(noCity, media)).some(c => c.id === 'city' && c.level === 'stop'))
  assert.ok(publishChecks(row, buildSiteProperty(row, { images: [], videos: [] })).some(c => c.id === 'photos'))
})

test('publish with the price or without it: the seller decides, the office can override, the checks say so', () => {
  const row = (ans, ov = {}) => ({ id: 1, ref: 'A1', submitted_at: '2026-12-06T10:00:00Z', owner_verified_at: '2026-12-06T10:00:00Z', answers: { x_purpose: 'sale', p_type: 'apartment', p_address: { city: 'הוד השרון', street: 'גולדה מאיר', number: '5' }, d_ask: 3500000, ...ans }, overrides: ov })
  const show = buildSiteProperty(row({ d_show_price: 'show' }))
  assert.equal(show.price, 3500000)
  const hide = buildSiteProperty(row({ d_show_price: 'hide' }))
  assert.equal(hide.price, 0, 'without the price = nothing public')
  assert.equal(hide.priceDisplay, 'מחיר בפנייה')
  assert.equal(buildSiteProperty(row({ d_show_price: 'hide' }, { showPrice: true })).price, 3500000, 'the office may decide otherwise')
  assert.equal(buildSiteProperty(row({ d_show_price: 'show' }, { showPrice: false })).price, 0)
  assert.equal(buildSiteProperty(row({})).price, 3500000, 'an older form without the question keeps the price')
  assert.equal(pricePublish({ d_show_price: 'hide' }).tone, 'red')
  assert.equal(pricePublish({ d_show_price: 'advise' }).tone, 'amber')
  assert.equal(pricePublish({}).v, '')
  const ids = r => publishChecks(r, buildSiteProperty(r)).map(c => c.id)
  assert.ok(!ids(row({ d_show_price: 'hide' })).includes('price'), 'no "no price" warning when the seller asked for it')
  assert.ok(ids(row({ d_show_price: 'hide' }, { showPrice: true })).includes('price-against'))
  assert.ok(ids(row({ d_show_price: 'advise' })).includes('price-advise'))
  assert.ok(!ids(row({ d_show_price: 'advise' }, { showPrice: false })).includes('price-advise'), 'decided → no more nagging')
})
