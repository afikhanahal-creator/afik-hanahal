import test from 'node:test'
import assert from 'node:assert/strict'
import { buildPropertyLib, propertyVars, propertyProject, handoverLine } from './property-templates.js'
import { PROPERTY_TEMPLATES, PROPERTY_VARS, propertyTemplates, projectOut, setProjectOut, priceClash, EN_FALLBACK } from './property-library.js'
import { templateList, getTemplate, mergeConfig, renderTemplate, unknownPlaceholders, CATEGORIES, templateImage, DEFAULT_TEMPLATES, welcomeTemplateId } from './automations-shared.js'
import { withTemplate, savedWording, overwriteWording, setOpening } from './template-edit.js'

const NOW = Date.parse('2026-12-29T10:00:00Z')
const flat = { id: 1764000000001, title: 'דירת 5 חדרים', type: 'דירה', category: 'apartments', location: 'הוד השרון', neighborhood: 'גני צבי', street: 'השקד 5', price: 4650000, rooms: 5, size: 136, balconySqm: 18, floor: '3', totalFloors: '7', elevator: true, parkingCount: 2, safeRoom: true, condition: 'משופץ', entryDate: '2027-03-01', images: ['https://a.co/1.jpg'], published: true }
const office = { id: 1764000000002, title: 'משרד', type: 'משרד', category: 'rentals', txType: 'rent', location: 'הוד השרון', street: 'מבוא האלון 5', price: 39000, size: 520, floor: '2', propertyTax: 5000, images: [] }
const land = { id: 1764000000003, title: 'קרקע', type: 'קרקע חקלאית', category: 'land', location: 'חדרה', dunams: 2, price: 0, images: [] }
const house = { id: 1764000000004, title: 'בית', type: 'בית פרטי', category: 'apartments', location: 'הוד השרון', street: 'התאנה 22', hideAddress: true, price: 9900000, rooms: 7, size: 300, plotSqm: 380, pool: true, entryDate: '2028-01-10' }
const known = [{ name: 'התאנה 22-24' }, { name: 'חבצלת השרון - מגרש 605' }]
const lib = (properties, o = {}) => buildPropertyLib({ properties, known, now: NOW, ...o })
const cfgOf = (l, extra = {}) => mergeConfig({ propertyLib: l, ...extra })
const say = (cfg, pid, k, lang = 'he', lead = { name: 'רונן כהן' }) => { const t = getTemplate(cfg, `pt_${pid}_${k}`); return t && renderTemplate(t, lead, cfg, lang) }

test('every published property has its answers, from its record only', () => {
  const cfg = cfgOf(lib([flat, office, land, house]))
  assert.match(say(cfg, flat.id, 'price'), /₪4,650,000/)
  assert.equal(say(cfg, flat.id, 'floor').split('\n')[0], 'קומה 3 מתוך 7, ויש מעלית.')
  assert.equal(say(cfg, flat.id, 'size').split('\n')[0], '5 חדרים, 136 מ"ר בנוי, ועוד מרפסת של 18 מ"ר.')
  assert.match(say(cfg, flat.id, 'entry'), /מרץ 2027/)
  assert.match(say(cfg, flat.id, 'first'), /^היי רונן, לגבי הדירה בהשקד 5:|^היי רונן, לגבי הדירה ברחוב השקד 5:/)
  assert.match(say(cfg, office.id, 'price'), /שכר הדירה הוא ₪39,000 לחודש/)
  assert.match(say(cfg, office.id, 'available'), /להשכרה/)
  assert.match(say(cfg, office.id, 'where'), /מבוא האלון 5/)
  // land is said as it is: agricultural land is never called a building plot
  assert.match(say(cfg, land.id, 'first'), /קרקע חקלאית, 2 דונם/); assert.doesNotMatch(say(cfg, land.id, 'first'), /מגרש/)
})

test('a fact the record does not have has no template, and nothing is guessed', () => {
  const l = lib([flat, office, land, house]), cfg = cfgOf(l)
  for (const [p, k] of [[flat, 'costs'], [flat, 'plot'], [office, 'parking'], [office, 'entry'], [office, 'outdoor'], [land, 'floor'], [land, 'flexible'], [land, 'sqm'], [house, 'parking']]) assert.equal(getTemplate(cfg, `pt_${p.id}_${k}`), null, `${p.id} ${k}`)
  assert.match(say(cfg, land.id, 'price'), /על המחיר עדיף לדבר בטלפון/)
  assert.ok(l.items[0].gaps.includes('costs')); assert.ok(!l.items[0].gaps.includes('plot'))   // nobody asks a flat for its plot
  // no rendered text has an open placeholder, an empty value or a number that isn't the property's
  for (const t of templateList(cfg).filter(t => t.pid)) for (const lang of ['he', 'en']) {
    const x = renderTemplate(t, { name: 'רונן כהן' }, cfg, lang)
    assert.doesNotMatch(x, /[{}]|\[\[|undefined|NaN|null| ,|\.\.|: \./, `${t.id} ${lang}: ${x}`)
    if (lang === 'en') assert.doesNotMatch(x, /[א-ת]/, `${t.id}: ${x}`)
  }
})

test('the hidden address and the hidden price stay hidden', () => {
  const l = lib([house, flat], { choices: { [flat.id]: 'hide' } }), cfg = cfgOf(l)
  for (const t of templateList(cfg).filter(t => t.pid === String(house.id))) assert.doesNotMatch(renderTemplate(t, {}, cfg, 'he'), /התאנה/, t.id)
  for (const t of templateList(cfg).filter(t => t.pid === String(flat.id))) assert.doesNotMatch(renderTemplate(t, {}, cfg, 'he'), /4,650,000|למ"ר\./, t.id)
})

test('a changed price reaches every message, also in a wording the office edited', () => {
  let cfg = cfgOf(lib([flat])); const id = `pt_${flat.id}_price`, lead = { name: 'רונן כהן' }, t = getTemplate(cfg, id)
  const box = renderTemplate(t, lead, cfg, 'he') + '\nרונן, אפשר גם מחר בבוקר.'
  const text = savedWording(t, 'he', box, renderTemplate(t, lead, cfg, 'he', { keys: true }), lead)
  assert.match(text, /\{p_priceLine\}/); assert.match(text, /\{name\}, אפשר גם מחר/)
  const { next } = overwriteWording(cfg, t, 'he', text)
  cfg = mergeConfig({ ...next, propertyLib: lib([{ ...flat, price: 4500000 }]) })
  assert.match(say(cfg, flat.id, 'price', 'he', { name: 'דנה לוי' }), /₪4,500,000[\s\S]*דנה, אפשר גם מחר/)
  // the same wording saved as a template of its own keeps following the property, and leaves with it
  const own = withTemplate(cfg, getTemplate(cfg, id), { id: 'c_own', he: 'המחיר: {p_price}' })
  assert.equal(renderTemplate(getTemplate(own, 'c_own'), {}, own, 'he'), 'המחיר: ₪4,500,000')
  assert.equal(getTemplate({ ...own, propertyLib: lib([{ ...flat, status: 'נמכר' }]) }, 'c_own'), null)
})

test('hidden, sold, rented or deleted: the property and its project leave the chats, and come back with it', () => {
  const hand = { c_1: { cat: 'general', he: 'טקסט', en: 'x', he_title: 'שלנו', project: 'התאנה 22-24' }, c_2: { cat: 'general', he: 'טקסט', en: 'x', he_title: 'אחר', project: 'חבצלת השרון - מגרש 605' } }
  const on = lib([flat, house]), ids = l => templateList(cfgOf(l, { templates: hand })).map(t => t.id)
  assert.ok(ids(on).includes('c_1') && ids(on).some(i => i.startsWith(`pt_${house.id}_`)))
  for (const gone of [{ ...house, published: false }, { ...house, status: 'נמכר' }, { ...house, status: 'הושכר' }]) {
    const l = lib([flat, gone]); assert.ok(!ids(l).includes('c_1') && !ids(l).some(i => i.startsWith(`pt_${house.id}_`))); assert.ok(ids(l).includes('c_2'))
  }
  const del = lib([flat], { seen: on.seen }); assert.ok(!ids(del).includes('c_1')); assert.ok(ids(del).includes('c_2'))
  assert.ok(ids(lib([flat, house], { seen: del.seen })).includes('c_1'))
  // an archived CRM project leaves too
  assert.ok(!templateList(cfgOf(buildPropertyLib({ properties: [flat], known: [{ name: 'חבצלת השרון - מגרש 605', archived: true }], now: NOW }), { templates: hand })).some(t => t.id === 'c_2'))
})

test('the office takes a project out of the chats and brings it back; nothing is deleted', () => {
  const cfg = cfgOf(lib([flat, house]), { templates: { c_1: { cat: 'general', he: 'a', en: 'b', he_title: 'c', project: 'התאנה 22-24' } } })
  const out = setProjectOut(cfg, 'התאנה 22-24', true)
  assert.equal(projectOut(out, 'התאנה 22-24'), 'hidden'); assert.equal(templateList(out).filter(t => t.project === 'התאנה 22-24').length, 0)
  assert.ok(out.templates.c_1 && templateList(out, { out: true }).some(t => t.id === 'c_1'))
  assert.equal(templateList(setProjectOut(out, 'התאנה 22-24', false)).length, templateList(cfg).length)
  // a project whose property left the site can still be kept by hand (its own templates; never the property's answers)
  const closed = cfgOf(lib([flat, { ...house, published: false }]), { templates: cfg.templates }), kept = setProjectOut(closed, 'התאנה 22-24', false)
  assert.ok(!templateList(closed).some(t => t.id === 'c_1')); assert.ok(templateList(kept).some(t => t.id === 'c_1')); assert.ok(!templateList(kept).some(t => t.pid === String(house.id)))
})

test('real records: a house on a plot is a house, "0" is no house number, what it is and what it has', () => {
  const semi = { ...house, hideAddress: false, title: 'דו משפחתי על מגרש 380 מ"ר', type: 'דו משפחתי', floor: '0-3', furnished: true, accessible: true, storage: true, airCon: true }
  const cfg = cfgOf(lib([semi, { ...land, id: 7, street: 'שביל התפוזים 0', location: 'הוד השרון' }, { ...flat, coveredParking: true }]))
  assert.match(say(cfg, semi.id, 'size'), /7 חדרים, 300 מ"ר בנוי/); assert.equal(getTemplate(cfg, `pt_${semi.id}_floor`), null)
  assert.match(say(cfg, semi.id, 'plot'), /380/); assert.equal(say(cfg, semi.id, 'features').split('\n')[0], 'יש מחסן ומיזוג אוויר. הנכס מרוהט ונגיש לנכים.')
  assert.equal(say(cfg, 7, 'where').split('\n')[0], 'הכתובת: שביל התפוזים, הוד השרון.'); assert.match(say(cfg, 7, 'still'), /הקרקע בשביל התפוזים\?/)
  assert.equal(say(cfg, flat.id, 'parking').split('\n')[0], 'כן, 2 חניות (מקורות).')
})

test('a property is called the way people say it, and has follow-ups of its own', () => {
  const cfg = cfgOf(lib([flat, office, land, house]))
  assert.match(say(cfg, office.id, 'still'), /^היי רונן, עדיין חושבים על המשרד במבוא האלון 5\?\nהנכס עוד להשכרה/)
  assert.match(say(cfg, land.id, 'come'), /את הקרקע ב/)
  assert.doesNotMatch(say(cfg, house.id, 'still'), /התאנה/); assert.match(say(cfg, house.id, 'still'), /הבית ב/)   // a hidden address stays hidden
  assert.match(say(cfg, flat.id, 'range'), /מבקשים ₪4,650,000/); assert.equal(getTemplate(cfg, `pt_${land.id}_range`), null)   // no price, no question about it
  assert.match(say(cfg, flat.id, 'timing'), /כניסה מרץ 2027/)
})

test('a hand-written template with another price than the property is marked', () => {
  const t = he => ({ id: 'c', project: 'השקד 5', he }), on = cfgOf(lib([flat])), off = cfgOf(lib([flat], { choices: { [flat.id]: 'hide' } }))
  assert.equal(priceClash(t('המחיר ₪4,650,000'), on), null); assert.equal(priceClash(t('המחיר 4.65 מיליון'), on), null); assert.equal(priceClash(t('יש 2 חניות, קומה 3'), on), null)
  assert.deepEqual(priceClash(t('המחיר ₪4,900,000'), on), { said: 4900000, now: 4650000 })
  assert.deepEqual(priceClash(t('המחיר ₪4,650,000'), off), { said: 4650000, now: 0 })
  assert.equal(priceClash({ id: 'c', project: 'חבצלת השרון - מגרש 605', he: '₪4,650,000' }, on), null)
})

test('a property finds its project by street and number, else it is its own', () => {
  assert.equal(propertyProject(house, known), 'התאנה 22-24')
  assert.equal(propertyProject({ ...house, street: 'התאנה 30' }, known), 'התאנה 30')
  assert.equal(propertyProject(land, known), 'קרקע חקלאית, חדרה')
  const two = lib([flat, { ...flat, id: 9, rooms: 3, size: 80 }]); assert.ok(two.items.every(i => i.label)); assert.notEqual(two.items[0].label, two.items[1].label)
})

test('the texts: known placeholders, both languages, plural, no emoji', () => {
  const vars = new Set(PROPERTY_VARS.map(v => v[0]))
  assert.deepEqual(Object.keys(propertyVars(flat, { now: NOW })).filter(k => !vars.has(k)), [])
  for (const t of PROPERTY_TEMPLATES) {
    assert.ok(t.he && t.en && t.he_title && t.en_title && CATEGORIES.some(c => c.id === t.cat), t.id)
    for (const x of [t.he, t.en]) { assert.deepEqual(unknownPlaceholders(x), [], t.id); assert.doesNotMatch(x, /\p{Extended_Pictographic}|[–•]/u, t.id) }
    for (const k of t.needs) assert.ok(vars.has(k), k)
  }
  assert.equal(propertyTemplates(null).length, 0); assert.ok(EN_FALLBACK)
})

test('the price answer with the move-in: the exact price, the time counted from today, the picture always goes', () => {
  const at = (d, lang) => handoverLine(d, { lang, now: Date.parse('2026-12-30T10:00:00Z') })
  assert.equal(at('2028-01-10'), 'האכלוס צפוי בעוד כשנה.'); assert.equal(at('2028-01-10', 'en'), 'Move-in is expected in about a year.')
  assert.equal(at('2027-07-01'), 'האכלוס צפוי בעוד כ-6 חודשים.'); assert.equal(at('2027-03-01'), 'האכלוס צפוי בעוד כחודשיים.'); assert.equal(at('2028-07-01'), 'האכלוס צפוי בעוד כשנה וחצי.'); assert.equal(at('2028-12-30'), 'האכלוס צפוי בעוד כשנתיים.')
  for (const d of ['', 'לפי הסכם', '2026-07-01']) assert.equal(at(d), '')
  const home = { ...flat, id: 1764000000009, street: 'האלון 41', type: 'דירת גן', price: 7500000, entryDate: '2028-01-10' }, id = `pt_${home.id}_price`, pic = 'https://x.co/a.jpg'
  const he = '[[המחיר של {p_name} הוא {p_priceNis}.\n]][[{p_handover}\n]]רוצים לבוא לראות, או לדבר קודם בטלפון?'
  const cfg = withTemplate(cfgOf(lib([home, flat])), { id }, { cat: 'answers', he, en: '[[The price of {p_name} is {p_price}.\n]][[{p_handover}\n]]When works?', he_title: 'מה המחיר?', image: pic })
  assert.equal(say(cfg, home.id, 'price'), 'המחיר של דירת הגן בהאלון 41 הוא 7,500,000 ש"ח.\nהאכלוס צפוי בעוד כשנה.\nרוצים לבוא לראות, או לדבר קודם בטלפון?'.replace('בהאלון', /ברחוב האלון/.test(say(cfg, home.id, 'price')) ? 'ברחוב האלון' : 'בהאלון'))
  assert.match(say(cfg, home.id, 'price', 'en'), /₪7,500,000/)
  const t = getTemplate(cfg, id)
  for (const lead of [undefined, { name: 'א' }, { projectName: 'פרויקט אחר' }, { projectName: 'האלון 41' }]) assert.equal(templateImage(t, lead), pic)
  assert.equal(templateImage(getTemplate(cfg, `pt_${flat.id}_price`), { name: 'א' }), '')
})

test('only an opening asks when to talk: an answer ends the way a person ends it, and no message of ours offers a day or an hour', () => {
  const ASK = /מתי נוח לכם לדבר|good time for you to talk/, all = [...DEFAULT_TEMPLATES, ...PROPERTY_TEMPLATES]
  assert.deepEqual(all.filter(t => ASK.test(t.he) || ASK.test(t.en)).map(t => t.id).sort(), ['welcome', 'welcome_prop'])
  // an answer says what was asked and stops there
  for (const t of PROPERTY_TEMPLATES.filter(x => x.cat === 'answers')) for (const x of [t.he, t.en]) assert.doesNotMatch(x, /\?/, t.id)
  // and no other closing line took its place in every message
  const ends = {}; for (const t of all) { const l = t.he.split('\n').pop(); if (t.he.includes('\n') && !/[{}]/.test(l)) ends[l] = (ends[l] || 0) + 1 }
  for (const [l, n] of Object.entries(ends)) assert.ok(n <= 3, `${n} × ${l}`)
  const push = /(נתקשר|נדבר|לדבר|להמשיך|להתקשר)[^\n?]*(היום|מחר|עכשיו|השבוע|\d{1,2}:\d{2})[^\n?]*\?|היום או מחר|או מחר בבוקר|ראשון או שלישי/
  for (const t of [...DEFAULT_TEMPLATES, ...PROPERTY_TEMPLATES]) assert.doesNotMatch(t.he, push, t.id)
})
test('a value the stored library does not have yet never leaves a hole in a sentence', () => {
  const l = lib([flat]); for (const i of l.items) { delete i.vars.he.p_priceNis; delete i.vars.he.p_handover }
  const id = `pt_${flat.id}_price`, cfg = withTemplate(cfgOf(l), { id }, { cat: 'answers', he: '[[המחיר הוא {p_priceNis}.\n]][[{p_handover}\n]]מתי נוח לכם לדבר?', en: 'x', he_title: 'מה המחיר?' })
  assert.equal(say(cfg, flat.id, 'price'), 'מתי נוח לכם לדבר?')
})

test("a project's own opening: its leads start with it, the ready first answer steps aside, and the messages call the property what the office calls it", () => {
  const p = { ...flat, type: 'דירת גן', street: 'השקד 5' }, id = String(p.id)
  assert.match(say(cfgOf(lib([p])), id, 'available') + propertyVars(p, {}).p_name, /דירת הגן ברחוב השקד 5$/)
  const c0 = cfgOf(lib([p]), { rules: { welcome: { byProject: { 'השקד 5': 'welcome', 'אחר 7': 'welcome' } } }, templates: { c_x: { cat: 'welcome', project: 'השקד 5', he: 'פתיחה', en: 'Hi' } } })
  const r = setOpening(c0, { opening: { 'השקד 5': 'c_x' }, drop: [`pt_${id}_first`, 'welcome'], types: { [id]: 'דופלקס גן' } })
  assert.equal(welcomeTemplateId(r.cfg, { projectName: 'השקד 5' }), 'c_x')
  assert.equal(r.cfg.rules.welcome.byProject['אחר 7'], 'welcome')
  assert.equal(getTemplate(r.cfg, `pt_${id}_first`), null); assert.ok(getTemplate(r.cfg, `pt_${id}_price`) && getTemplate(r.cfg, 'welcome'))
  const l = lib([p], { types: r.cfg.propertyTypes }), v = l.items[0].vars
  assert.equal(v.he.p_name, 'דופלקס הגן ברחוב השקד 5'); assert.match(v.en.p_name, /garden duplex/); assert.match(v.he.p_specs, /^דופלקס גן/)
  assert.equal(p.type, 'דירת גן')   // the site's record stays
  assert.ok(setOpening(c0, { opening: { 'השקד 5': 'nope' } }).error)
})
