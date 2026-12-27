import { test } from 'node:test'
import assert from 'node:assert/strict'
import { factSheet, propertyKind, numberCheck, clicheCheck, buildPrompt, fullText, yad2Fields, marketplaceFields, withContent, overview, suggestPhotos, cleanSettings, SCHEMAS, PLATFORM_IDS, historyEntry, VERSIONS_MAX, ANGLES, ANGLES_SCHEMA, buildAnglesPrompt, cleanAngles, angleText, angleToContent } from './marketing.js'

const golda = { id: 1764000000001, title: 'דירה, 5.5 חד׳, 154 מ"ר + מרפסת 18 - הוד השרון', type: 'דירה', category: 'apartments', location: 'הוד השרון', street: 'גולדה מאיר 5',
  price: 4400000, rooms: 5.5, size: 154, balconySqm: 18, floor: '3', totalFloors: '8', parkingCount: 2, elevator: true, safeRoom: true, storage: true, condition: 'שמור',
  description: 'דירה מרווחת ומוארת עם מרפסת שמש גדולה, 3 כיווני אוויר, מטבח פתוח לסלון ויחידת הורים. הבניין מטופח ושקט.', images: ['https://x/1.jpg', 'https://x/2.jpg', 'https://x/3.jpg', 'https://x/4.jpg', 'https://x/5.jpg', 'https://x/6.jpg'], published: true }

test('kinds: the content changes with the property', () => {
  assert.equal(propertyKind(golda), 'resale')
  assert.equal(propertyKind({ type: 'מגרש', category: 'land' }), 'land')
  assert.equal(propertyKind({ type: 'פנטהאוז' }), 'penthouse')
  assert.equal(propertyKind({ type: 'דירת גן' }), 'garden')
  assert.equal(propertyKind({ type: 'בית פרטי' }), 'house')
  assert.equal(propertyKind({ type: 'דירה', condition: 'חדש מקבלן' }), 'new')
  assert.equal(propertyKind({ type: 'דירה', description: 'קבוצת רכישה בהוד השרון' }), 'group')
  assert.equal(propertyKind({ category: 'projects', type: 'פרויקט' }), 'project')
})

test('the fact sheet holds only the record, and says what is missing', () => {
  const s = factSheet(golda)
  const v = k => s.rows.find(r => r.key === k)?.value
  assert.equal(v('price'), '₪4,400,000')
  assert.equal(v('size'), '154')
  assert.match(v('amenities'), /מעלית.*מחסן.*ממ"ד|מעלית/)
  assert.equal(s.link, 'https://www.afikhanahal.co.il/p/1764000000001')
  assert.deepEqual(s.missing, [])
  const thin = factSheet({ id: 1, type: 'דירה', location: 'רעננה', images: [] })
  assert.ok(thin.missing.includes('מחיר') && thin.missing.includes('תמונות') && thin.missing.includes('מספר חדרים'))
  assert.equal(factSheet({ hideAddress: true, street: 'סודי 1' }).rows.some(r => r.key === 'street'), false)
})

test('a number that is not in the record is caught', () => {
  assert.deepEqual(numberCheck('דירת 5.5 חדרים, 154 מ"ר, קומה 3 מתוך 8, 4.4 מיליון ₪, 2 חניות', golda), [])
  assert.deepEqual(numberCheck('7 דקות מהים, 120 מ"ר', golda), ['7', '120'])
  assert.deepEqual(numberCheck('3 כיווני אוויר. טלפון 055-981-1814', golda), [])
})

test('clichés and the office words to avoid are caught', () => {
  assert.deepEqual(clicheCheck('פנינה אמיתית במיקום מנצח'), ['פנינה', 'מיקום מנצח'])
  assert.deepEqual(clicheCheck('דירה טובה', ['טובה']), ['טובה'])
})

test('every platform has a schema, the prompt carries the facts and the office settings', () => {
  for (const id of PLATFORM_IDS) assert.ok(SCHEMAS[id], id)
  const pr = buildPrompt('yad2', factSheet(golda), { style: 'luxury', audience: 'families', avoid: 'מציאה', luxury: 3 })
  assert.match(pr, /₪4,400,000/); assert.match(pr, /משפחות/); assert.match(pr, /מציאה/); assert.match(pr, /יוקרתי/)
  assert.deepEqual(cleanSettings({ style: 'x', luxury: 9, message: ' a ' }), { style: 'pro', audience: '', luxury: 2, message: 'a', highlights: '', cta: '', avoid: '', showPrice: '' })
})

test('full texts per platform', () => {
  const fb = { versions: [{ style: 'direct', hook: 'פתיחה', body: 'גוף', highlights: ['א', 'ב'], cta: 'דברו איתנו', hashtags: ['הוד השרון', '#דירה'] }] }
  const t = fullText('fb_page', fb, { link: 'https://l' })
  assert.match(t, /^פתיחה\n\nגוף\n\n• א\n• ב\n\nדברו איתנו\nhttps:\/\/l\n\n#הוד_השרון #דירה$/)
  assert.equal(fullText('whatsapp', { messages: [{ kind: 'new', text: 'ראו {link}' }] }, { variant: 'new', link: 'L' }), 'ראו L')
  assert.equal(fullText('yad2', { title: 'T', description: 'D' }), 'T\n\nD')
})

test('Yad2 and Marketplace fields come from the record', () => {
  const y = Object.fromEntries(yad2Fields(golda))
  assert.equal(y['מחיר'], '4400000'); assert.equal(y['מרפסת'], 'כן (18 מ"ר)'); assert.equal(y['מעלית'], 'כן'); assert.equal(y['חניות'], '2')
  const m = Object.fromEntries(marketplaceFields(golda))
  assert.equal(m['חדרי שינה'], '5'); assert.equal(m['מיקום'], 'הוד השרון')
  assert.ok(!('שטח מגרש (מ"ר)' in m))
  assert.equal(Object.fromEntries(marketplaceFields({ type: 'מגרש', category: 'land', dunams: 2 }))['שטח מגרש (מ"ר)'], '2000')
})

test('versions are kept, the overview counts, photos are suggested by category', () => {
  let d = withContent({}, { a: 1 }, { now: 1 })
  for (let i = 2; i < 15; i++) d = withContent(d, { a: i }, { now: i })
  assert.equal(d.content.a, 14); assert.equal(d.versions.length, VERSIONS_MAX); assert.equal(d.versions[0].content.a, 13)
  const o = overview({ fb_page: { status: 'published', content: {}, publishedAt: '2026-12-06' }, yad2: { content: {} }, instagram: { status: 'failed', content: {} } })
  assert.equal(o.published, 1); assert.equal(o.failed, 1); assert.equal(o.manual, 1); assert.equal(o.last, '2026-12-06')
  assert.deepEqual(suggestPhotos(['a', 'b', 'c'], { c: 'exterior', a: 'plan' }, 'fb_page'), ['c', 'b', 'a'])
  assert.equal(suggestPhotos(['a', 'b'], {}, 'gbp').length, 1)
  assert.match(historyEntry({ platform: 'fb_page', action: 'publish', status: 'published' }).id, /^h/)
})

test('editorial angles: the prompt asks for each angle with its why, the answer is cleaned and checked, any angle becomes the main text', () => {
  const sheet = factSheet(golda)
  const pr = buildAnglesPrompt('fb_page', sheet, {}, { ids: ['story', 'numbers'], have: ['טקסט קודם'] })
  assert.match(pr, /story: הסיפור/); assert.match(pr, /numbers: המספרים/); assert.match(pr, /why/); assert.match(pr, /טקסט קודם/)
  assert.ok(!pr.includes('questions:'), 'only the angles asked for')
  assert.ok(ANGLES.length >= 6 && ANGLES_SCHEMA.properties.angles)
  const got = cleanAngles([
    { angle: 'story', label: 'החיים בבית', why: 'מרפסת 18 מ"ר', audience: 'משפחות', hook: 'פתיחה', body: 'דירה של 154 מ"ר ומרפסת', cta: 'לפרטים', hashtags: ['הוד_השרון'] },
    { angle: 'story', label: 'כפול', body: 'x' }, { angle: 'nope', body: 'x' }, { angle: 'numbers', body: '' },
    { angle: 'teaser', label: 'טיזר', body: 'פנינה של 999 מ"ר' },
  ], golda)
  assert.deepEqual(got.map(a => a.angle), ['story', 'teaser'], 'known, unique, non-empty only')
  assert.deepEqual(got[1].checks.numbers, ['999'], 'a number that is not in the record is flagged')
  assert.ok(got[1].checks.cliches.includes('פנינה'))
  assert.match(angleText(got[0]), /^פתיחה[\s\S]*#הוד_השרון$/)
  const fb = angleToContent('fb_page', got[0], { versions: [{ style: 'direct', hook: 'ישן', body: 'ב', highlights: [], cta: '', hashtags: [] }] })
  assert.equal(fb.versions[0].style, 'story'); assert.equal(fb.versions[1].hook, 'ישן', 'the previous version stays')
  assert.equal(fullText('fb_page', fb, { variant: 0 }).split('\n')[0], 'פתיחה')
  assert.equal(angleToContent('yad2', got[0], {}).title, 'פתיחה')
  assert.match(angleToContent('instagram', got[0], {}).feed.caption, /לפרטים/)
  assert.equal(angleToContent('whatsapp', got[0], { messages: [{ kind: 'new', text: 'old' }, { kind: 'visit', text: 'v' }] }).messages.length, 2)
})

test('with the price or without it: the mode, the facts the writer gets, a leak of the price, the Yad2 field', async () => {
  const m = await import('./marketing.js')
  const p = { id: 7, price: 4400000, rooms: 5, location: 'הוד השרון' }
  assert.equal(m.priceMode({}, p), 'show')
  assert.equal(m.priceMode({ showPrice: 'hide' }, p), 'hide')
  assert.equal(m.priceMode({ showPrice: 'show' }, { ...p, price: 1 }), 'hide', 'a placeholder price is no price')
  assert.equal(m.priceInfo({}, { ...p, price: 0, _realPrice: 3000000 }).real, 3000000, 'the price the site hides is still known')
  const hidden = m.factSheet(m.asAdvertised(p, 'hide')).rows.find(r => r.key === 'price')
  assert.equal(hidden.value, 'מחיר בפנייה')
  assert.deepEqual(m.priceLeak('דירה ב-4.4 מיליון, 4,400,000 ₪, 5 חדרים', p), ['4.4', '4,400,000'])
  const c = m.checkContent('yad2', { title: 't', description: 'מחיר 4,400,000' }, p, { showPrice: 'hide' })
  assert.deepEqual(c.price, ['4,400,000']); assert.deepEqual(c.numbers, [])
  assert.deepEqual(m.checkContent('yad2', { title: 't', description: 'מחיר 4,400,000' }, p, { showPrice: 'show' }).price, [])
  assert.match(m.yad2Fields(m.asAdvertised(p, 'hide')).find(f => f[0] === 'מחיר')[1], /בלי מחיר/)
  assert.equal(m.cleanSettings({ showPrice: 'x' }).showPrice, '')
})

// ── sale or rent, said up front (2026-12-08) ──
import { dealOf, dealText, dealCheck, addDeal, checkContent } from './marketing.js'
test('sale or rent: the opening of every text names the deal, never the other one', () => {
  const sale = { category: 'apartments', type: 'דירה' }, rent = { category: 'rentals', type: 'דירה' }
  assert.equal(dealOf(sale), 'sale'); assert.equal(dealOf(rent), 'rent'); assert.equal(dealOf({ txType: 'השכרה' }), 'rent')
  // the screenshot's Instagram hook didn't say it
  const ig = { feed: { hook: '136 מ"ר, מרפסת 18 מ"ר ונוף פתוח למושבים. הוד השרון.', caption: 'דירת 5.5 חדרים בגולדה מאיר 5.', hashtags: ['הוד_השרון'] } }
  const c1 = dealCheck('instagram', ig, sale)
  assert.equal(c1.ok, false); assert.deepEqual(c1.missing, ['הפוסט'])
  const fixed = addDeal('instagram', ig, sale)
  assert.match(fixed.feed.hook, /^למכירה: 136/)
  assert.equal(dealCheck('instagram', fixed, sale).ok, true)
  // a rental whose hashtags say "for sale"
  const c2 = dealCheck('fb_page', { versions: [{ style: 'direct', hook: 'להשכרה: 4 חדרים בכפר סבא', body: 'x', hashtags: ['דירה_למכירה'] }] }, rent)
  assert.deepEqual(c2.missing, []); assert.deepEqual(c2.wrong, ['למכירה'])
  // "מכירה" in the second line counts; a sale that mentions renting a unit out is flagged only by "להשכרה"
  assert.equal(dealText('5 חדרים בהוד השרון\nדירה למכירה', sale).ok, true)
  assert.equal(dealText('דירה למכירה, חוזה שכירות קיים', sale).wrong.length, 0)
  // Marketplace title, the site, GBP and WhatsApp (after the greeting)
  assert.match(addDeal('fb_market', { title: 'דירת 4 חדרים', description: 'תיאור' }, rent).title, /^להשכרה · /)
  const wa = addDeal('whatsapp', { messages: [{ kind: 'seeker', text: 'היי {name},\nיש לנו דירה בדיוק כמו שחיפשתם.' }, { kind: 'visit', text: 'נוח מחר?' }] }, sale)
  assert.equal(wa.messages[0].text, 'היי {name},\nלמכירה: יש לנו דירה בדיוק כמו שחיפשתם.'); assert.equal(wa.messages[1].text, 'נוח מחר?')
  assert.equal(dealCheck('whatsapp', wa, sale).ok, true)
  // Yad2 has its own deal field: its text isn't asked to repeat it
  assert.equal(dealCheck('yad2', { title: 'מרפסת שמש', description: 'דירה מוארת' }, sale).ok, true)
  // checkContent carries it; the prompt asks for it
  assert.equal(checkContent('site', { headline: 'דירת גן בהוד השרון', lead: 'x' }, sale, {}).deal.ok, false)
  assert.match(buildPrompt('instagram', factSheet(rent), {}), /להשכרה" במפורש בשורה הראשונה/)
})

test('the entry date in a reader\'s form is the record\'s own date, another date is not', () => {
  const p = { entryDate: '2026-09-20', price: 2000000 }
  assert.deepEqual(numberCheck('כניסה: 20.09.2026, או 20.9.26, ספטמבר 2026 (09.2026)', p), [])
  assert.deepEqual(numberCheck('כניסה: 21.09.2026', p), ['21.09.2026'])
  assert.deepEqual(numberCheck('מחיר 1,900,000', p), ['1,900,000'])
})
