import test from 'node:test'
import assert from 'node:assert/strict'
import { priceText, placeText, factLine, flags, featured, typeLabel, isRental } from './prop-view.js'
import * as V from './prop-view.js'
const P = { title: 'א', location: 'הוד השרון', neighborhood: 'גני צבי', category: 'apartments', rooms: '5.5', size: '136', balconySqm: 18, floor: '2', price: '4,650,000', images: ['https://x/1.jpg'] }
test('price: whole number, per month for rent, on request for a placeholder', () => {
  assert.equal(priceText(P), '4,650,000 ₪'); assert.equal(priceText(P, 'en'), '₪4,650,000')
  assert.equal(priceText({ price: '1' }), 'מחיר בפנייה'); assert.equal(priceText({ price: 0 }, 'en'), 'Price on request')
  assert.equal(priceText({ price: 9500, category: 'rentals' }), '9,500 ₪ לחודש'); assert.ok(isRental({ status: 'להשכרה' }))
})
test('place and facts in both languages; an English line has no Hebrew labels', () => {
  assert.equal(placeText(P), 'הוד השרון, גני צבי')
  assert.deepEqual(factLine(P), ['5.5 חדרים', '136 מ״ר', 'מרפסת 18 מ״ר', 'קומה 2'])
  assert.doesNotMatch(factLine(P, 'en').join(' '), /[א-ת]/); assert.equal(typeLabel('פנטהאוז', 'en'), 'Penthouse')
  assert.deepEqual(factLine({ category: 'land', dunams: 2, floor: 3, zoning: 'מגורים' }), ['2 דונם', 'מגורים'])
})
test('labels on the photo and the opening property', () => {
  assert.deepEqual(flags({ status: 'נמכר', exclusive: true }), ['נמכר']); assert.deepEqual(flags({ status: 'זמין' }), [])
  assert.deepEqual(flags({ createdAt: '2026-12-20', exclusive: true }, 'he', Date.parse('2026-12-27')), ['חדש', 'בבלעדיות'])
  assert.equal(featured([{ ...P, id: 1, status: 'נמכר' }, { ...P, id: 2, images: [] }, { ...P, id: 3, published: false }, { ...P, id: 4 }]).id, 4); assert.equal(featured([]), null)
})

const golda = { id: 1796543765011, type: 'דירה', category: 'apartments', street: 'גולדה מאיר 5', neighborhood: '1200', location: 'הוד השרון', rooms: '5.5', size: 136, buildSqm: '154', balconySqm: 18, floor: '2', totalFloors: '18', price: 4650000, parking: true, coveredParking: true, parkingCount: '2', safeRoom: true, elevator: true, balcony: true, balconies: 0, direction: '3', directionNames: 'צפון, מערב, מזרח', condition: 'משופץ', entryDate: '2028-01-10', priceNegotiable: true }
test('a listing reads like a listing: the street, then what and where', () => {
  assert.equal(V.headline(golda), 'גולדה מאיר 5'); assert.equal(V.subline(golda), 'דירה, מתחם 1200, הוד השרון')
  assert.equal(V.headline(golda, 'en'), 'Apartment in Hod HaSharon')
  assert.equal(V.headline({ ...golda, hideAddress: true }), 'דירה'); assert.equal(V.subline({ ...golda, hideAddress: true }), 'מתחם 1200, הוד השרון')
  assert.equal(V.headline({ type: 'קרקע חקלאית', category: 'land', street: 'שביל התפוזים 0', location: 'הוד השרון' }), 'קרקע חקלאית')
  assert.equal(V.addressText({ street: 'שביל התפוזים 0', location: 'הוד השרון' }), 'שביל התפוזים, הוד השרון')
  assert.equal(V.headline({ type: 'בית פרטי / קוטג׳', street: 'אור ים', location: 'אור ים', neighborhood: 'אור ים' }), 'בית פרטי / קוטג׳')
})
test('the specification says only what the record says, and counts the balcony once', () => {
  const r = Object.fromEntries(V.specRows(golda, 'he', Date.UTC(2026, 11, 27)))
  assert.equal(r['שטח בנוי'], '136 מ״ר'); assert.equal(r['מרפסת'], '18 מ״ר'); assert.equal(r['קומה'], '2 מתוך 18'); assert.equal(r['חניה'], '2 חניות')
  assert.equal(r['כיווני אוויר'], 'צפון, מערב, מזרח'); assert.equal(r['תאריך כניסה'], 'ינואר 2028'); assert.ok(!('גינה' in r))
  assert.equal(V.entryText({ entryDate: '2026-07-01' }, 'he', Date.UTC(2026, 11, 27)), 'מיידית')
  const l = V.specRows({ category: 'land', type: 'קרקע', size: '31,941', condition: 'חדש מקבלן', entryDate: 'גמיש', zoning: 'חקלאי' }).map(x => x[0])
  assert.ok(l.includes('שטח הקרקע') && l.includes('ייעוד') && !l.includes('מצב הנכס') && !l.includes('תאריך כניסה'))
  assert.deepEqual(V.amenitiesOf(golda).map(a => a.key), ['safeRoom', 'elevator', 'coveredParking', 'balcony'])
  assert.deepEqual(V.quickTags(golda), ['מחיר גמיש', 'ממ״ד', 'מעלית', 'חניה מקורה'])
})
test('sold and rented leave the listings unless the office wants them shown', () => {
  assert.equal(V.onSite({ status: 'נמכר' }), false); assert.equal(V.onSite({ status: 'הושכר' }), false); assert.equal(V.onSite({ status: 'נמכר', showSold: true }), true)
  assert.equal(V.onSite({ status: 'בשיווק' }), true); assert.equal(V.onSite({ published: false, showSold: true }), false)
})
test('a price drop is real, fresh and the office can hide it; the monthly payment is for homes with a price', () => {
  const now = Date.UTC(2026, 11, 27), p = { price: 4650000, priceWas: 4750000, priceDropAt: now - 86400000 }
  assert.deepEqual(V.priceDrop(p, now), { was: 4750000, by: 100000 }); assert.equal(V.priceDrop({ ...p, hidePriceDrop: true }, now), null); assert.equal(V.priceDrop({ ...p, status: 'נמכר' }, now), null)
  assert.equal(V.priceDrop(p, now + 70 * 86400000), null); assert.equal(V.priceDrop({ price: 5e6 }, now), null)
  assert.ok(V.monthly(golda) > 19000 && V.monthly(golda) < 22000); assert.equal(V.monthly({ ...golda, price: 0 }), 0); assert.equal(V.monthly({ ...golda, category: 'land' }), 0); assert.equal(V.monthly({ ...golda, txType: 'rent' }), 0)
})
test('what a listing still lacks', () => {
  assert.deepEqual(V.listingGaps({ ...golda, images: ['a', 'b', 'c', 'd', 'e'].map(x => `https://x/${x}.jpg`), description: 'א'.repeat(130) }).map(g => g.key), ['map'])
  assert.ok(V.listingGaps({ ...golda, balconySqm: '' }).some(g => g.key === 'balcony'))
})

test('a big photo is never cut, and a street number never joins the price beside it', async () => {
  const fs = await import('node:fs'), at = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8')
  // the viewer's stage has one row of its own size: without it a photo is drawn at its natural height, under the strip and past the screen
  assert.match(at('./listings-style.js'), /\.vw-s\{[^}]*grid-template:minmax\(0,1fr\)\/minmax\(0,1fr\)/)
  // "גולדה מאיר 5" + "4,650,000 ₪" with nothing between read as 54,650,000: each is isolated
  assert.match(at('../src/listings/PropertyWindow.jsx'), /<bdi>\{name\}<\/bdi><i><bdi dir=/)
})
