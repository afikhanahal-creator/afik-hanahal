// Ready answers for every property on the site (pure, tested in lib/property-templates.test.mjs).
//
// A published property gets the templates below by itself: the questions people ask (price, size, floor, parking, entry …), answered from the
// property's own record. The texts hold placeholders ({p_price}, {p_entryLine} …) and the values are read again on every save of a property
// (lib/property-templates-server.js → app_settings `property_templates`), so a new price is in every message at once, also in a wording
// the office edited. A fact the record doesn't have = no such template: nothing is ever guessed. A property that is hidden, sold, rented
// or deleted takes its templates with it, and so do the hand-written templates of its project (`closed`). `cfg.hiddenProjects` = the
// projects the office took out of the chats by itself. The merge into the library is templateList() (lib/automations-shared.js).
// The same facts are what a chatbot can answer from later.
import { adFacts, inPlace } from './market-replies.js'
import { asAdvertised, priceMode } from './marketing.js'
import { specRows, entryText, amenitiesOf, isDone, isRental, photosOf, builtSqm, cityLabel } from './prop-view.js'
import { pricePerSqm } from './price-sqm.js'
import { PROPERTY_TEMPLATES } from './property-library.js'
import { projectKeys, projectsInText, normText } from './project-chat.js'

const s = v => String(v ?? '').replace(/\s+/g, ' ').trim()
const n = v => { const x = Number(String(v ?? '').replace(/[^\d.]/g, '')); return Number.isFinite(x) && x > 0 ? x : 0 }
const HE = /[\u0590-\u05FF]/
const SITE = 'https://www.afikhanahal.co.il'
const same = (a, b) => { const k = x => s(x).toLowerCase(); return !!k(a) && k(a) === k(b) }
const andJoin = (a, lang) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')}${lang === 'en' ? ' and ' : ' ו'}${lang !== 'en' && /^\d/.test(a[a.length - 1]) ? '-' : ''}${a[a.length - 1]}`)

const art = v => (/^(8|11|18)(\D|$)|^8\d/.test(String(n(v))) ? 'an' : 'a')
const COND_EN = { 'חדש': 'new', 'חדש מקבלן': 'new from the developer', 'משופץ': 'renovated', 'שמור': 'well kept', 'טוב': 'good', 'מצוין': 'excellent', 'דורש שיפוץ': 'needs renovation', 'דרוש שיפוץ': 'needs renovation', 'בבנייה': 'under construction' }

// the way people say it on the phone: "הבית בבן גוריון 17", "הדירה בגולדה מאיר 5", "המשרד במבוא קדם 5", "הקרקע בחדרה"
const THE = [[/קרקע/, 'הקרקע'], [/מגרש/, 'המגרש'], [/דופלקס גן/, 'דופלקס הגן'], [/דירת גן/, 'דירת הגן'], [/פנטהאוז/, 'הפנטהאוז'], [/דופלקס/, 'הדופלקס'], [/בית|משפחתי|קוטג|וילה/, 'הבית'], [/דירה|דירת/, 'הדירה'], [/משרד/, 'המשרד'], [/חנות/, 'החנות'], [/מחסן/, 'המחסן']]
function shortName(p, f, en) {
  if (en) return f.city && !HE.test(cityLabel(f.city, 'en')) ? `the ${f.kind === 'land' ? 'land' : f.whatEn} in ${cityLabel(f.city, 'en')}` : 'the property'
  const the = (THE.find(([re]) => re.test(s(p.type) || f.what)) || [0, f.kind === 'land' ? 'הקרקע' : 'הנכס'])[1]
  return `${the} ${f.street ? (/^ה/.test(f.street) ? `ברחוב ${f.street}` : `ב${f.street.replace(/^(רחוב|רח')\s+/, '')}`) : inPlace(f).split(',')[0]}`.trim()
}

/** when people can move in, said the way a person says it, from the entry date and today: "האכלוס צפוי בעוד כשנה." ('' = no date, or it
 *  has passed). Counted again on every refresh, so it never goes stale. */
export function handoverLine(date, { lang = 'he', now = Date.now() } = {}) {
  const t = /^\d{4}-\d{2}-\d{2}/.test(s(date)) ? Date.parse(s(date).slice(0, 10)) : NaN, m = (t - now) / (30.44 * 864e5), en = lang === 'en'
  if (!(m > 0.5)) return ''
  const r = Math.round(m), y = Math.round(m / 12)
  const he = r <= 1 ? 'כחודש' : r === 2 ? 'כחודשיים' : r <= 9 ? `כ-${r} חודשים` : m < 15 ? 'כשנה' : m < 21 ? 'כשנה וחצי' : m < 30 ? 'כשנתיים' : `כ-${y} שנים`
  const e = r <= 1 ? 'a month' : r <= 9 ? `${r} months` : m < 15 ? 'a year' : m < 21 ? 'a year and a half' : `${y} years`
  return en ? `Move-in is expected in about ${e}.` : `האכלוס צפוי בעוד ${he}.`
}

/** a property's values for the placeholders, one language, from its record only ('' = the record doesn't say) */
export function propertyVars(p0 = {}, { lang = 'he', showPrice = '', now = Date.now() } = {}) {
  const en = lang === 'en', p = asAdvertised(p0, priceMode({ showPrice }, p0)), f = adFacts(p), rent = isRental(p) || f.rent, land = f.kind === 'land', house = f.kind === 'house' || /בית פרטי|דו.?משפחתי|חד.?משפחתי|קוטג|וילה/.test(s(p.type))
  if (f.street && (same(f.street, f.neighborhood) || same(f.street, f.city))) f.street = ''
  if (p.said) f.what = s(p.type)
  const rows = specRows(p, lang, now).filter(([, v]) => !en || !HE.test(v)), row = k => (rows.find(r => r[0] === k) || [])[1] || ''
  const m2 = v => (n(v) ? `${n(v).toLocaleString('en-US')} ${en ? 'sqm' : 'מ"ר'}` : '')
  const money = f.price ? `₪${f.price.toLocaleString('en-US')}${rent ? (en ? ' a month' : ' לחודש') : ''}` : ''
  const cityEn = cityLabel(f.city, 'en'), city = en ? (HE.test(cityEn) ? '' : cityEn) : f.city
  const place = en ? (city ? `in ${city}` : '') : inPlace(f)
  const has = k => p[k] === true || (k === 'elevator' && n(p.elevators) > 0)
  const built = builtSqm(p), rooms = f.rooms && !['commercial', 'land'].includes(f.kind) ? f.rooms : ''
  const outdoor = land ? [] : [
    n(p.balconySqm) ? (en ? `${art(p.balconySqm)} ${m2(p.balconySqm)} balcony` : `מרפסת של ${m2(p.balconySqm)}`) : n(p.balconies) > 1 ? (en ? `${n(p.balconies)} balconies` : `${n(p.balconies)} מרפסות`) : has('balcony') || n(p.balconies) ? (en ? 'a balcony' : 'מרפסת') : '',
    n(p.gardenSqm) ? (en ? `${art(p.gardenSqm)} ${m2(p.gardenSqm)} garden` : `גינה של ${m2(p.gardenSqm)}`) : has('gardenPrivate') ? (en ? 'a private garden' : 'גינה פרטית') : has('garden') ? (en ? 'a garden' : 'גינה') : '',
    n(p.roofSqm) ? (en ? `${art(p.roofSqm)} ${m2(p.roofSqm)} roof terrace` : `גג של ${m2(p.roofSqm)}`) : has('roofTerrace') ? (en ? 'a roof terrace' : 'מרפסת גג') : '',
    has('pool') ? (en ? 'a pool' : 'בריכה') : ''].filter(Boolean)
  const pk = n(p.parkingCount), pkKind = has('undergroundParking') ? (en ? 'underground' : 'בחניון תת קרקעי') : has('coveredParking') ? (en ? 'covered' : pk > 1 ? 'מקורות' : 'מקורה') : ''
  const parking = land || !(pk || has('parking') || pkKind) ? '' : en ? `${pk > 1 ? `${pk} parking spaces` : 'parking'}${pkKind ? ` (${pkKind})` : ''}` : `${pk > 1 ? `${pk} חניות` : 'חניה'}${pkKind ? ` (${pkKind})` : ''}`
  const SHOWN = new Set(['parking', 'coveredParking', 'undergroundParking', 'balcony', 'roofTerrace', 'garden', 'gardenPrivate', 'pool'])
  const IS = { renovated: ['משופץ', 'renovated'], furnished: ['מרוהט', 'furnished'], accessible: ['נגיש לנכים', 'wheelchair accessible'] }   // what the property is, not what it has
  const is = land ? [] : Object.keys(IS).filter(k => has(k)).map(k => IS[k][en ? 1 : 0])
  const feats = amenitiesOf(p, lang).filter(a => !SHOWN.has(a.key) && !IS[a.key]).map(a => (en ? a.label.toLowerCase() : a.label.replace(/״/g, '"')))
  const fl = s(p.floor), tf = s(p.totalFloors), lift = has('elevator')
  const floorLine = land || house || !fl ? '' : `${/^-?\d+$/.test(fl) ? (en ? `Floor ${fl}${n(tf) ? ` of ${tf}` : ''}` : `קומה ${fl}${n(tf) ? ` מתוך ${tf}` : ''}`) : en ? '' : `קומה: ${fl}`}`
  const sizeBits = land ? [n(p.dunams) ? `${s(p.dunams)} ${en ? 'dunams' : 'דונם'}` : m2(p.size)] : [built && (en ? `${m2(built)} built` : `${m2(built)} בנוי`), rooms && (en ? `${rooms} rooms` : `${rooms} חדרים`)]
  const size = sizeBits.filter(Boolean)
  const extra = n(p.balconySqm) && !land ? (en ? `, plus ${art(p.balconySqm)} ${m2(p.balconySqm)} balcony` : `, ועוד מרפסת של ${m2(p.balconySqm)}`) : ''
  const entryRaw = land ? '' : s(entryText(p, lang, now)).replace(/[\u2066-\u2069]/g, ''), entry = en && HE.test(entryRaw) ? '' : entryRaw
  const q = !rent && !land && f.price ? pricePerSqm(p) : { value: 0 }
  const tax = n(p.propertyTax), com = n(p.houseCommittee), nis = v => `₪${v.toLocaleString('en-US')}`
  const costs = [tax && (en ? `Municipal tax: ${nis(tax)} a month.` : `ארנונה: ${nis(tax)} לחודש.`), com && (en ? `Building fee: ${nis(com)} a month.` : `ועד בית: ${nis(com)} לחודש.`)].filter(Boolean).join(' ')
  const lbl = (he, e) => row(en ? e : he).replace(/[\u2066-\u2069]/g, '').replace(/״/g, '"')
  const cap = v => (en && v ? v[0].toUpperCase() + v.slice(1) : v), what = cap(en ? (land ? (/חקלאי/.test(f.what) ? 'agricultural land' : 'plot') : f.whatEn) : f.what)
  const specs = [what, ...(land ? size : [rooms && (en ? `${rooms} rooms` : `${rooms} חדרים`), built && m2(built), floorLine && /^-?\d+$/.test(fl) && (en ? `floor ${fl}` : `קומה ${fl}`)])].filter(Boolean)
  const skip = new Set(['גוש / חלקה', 'Block / parcel', 'סוג העסקה', 'Deal'])
  const sheet = [...rows.filter(([k]) => !skip.has(k)).map(([k, v]) => `${k}: ${v.replace(/[\u2066-\u2069]/g, '').replace(/״/g, '"')}`), feats.length && `${en ? 'Also' : 'עוד בנכס'}: ${[...feats, ...is].join(', ')}`,
    `${rent ? (en ? 'Rent' : 'שכר דירה') : (en ? 'Price' : 'מחיר')}: ${money || (en ? 'on request' : 'בפנייה')}`].filter(Boolean)
  return {
    p_name: shortName(p, f, en), p_inPlace: place, p_deal: rent ? (en ? 'for rent' : 'להשכרה') : (en ? 'for sale' : 'למכירה'), p_price: money, p_priceNis: !en && f.price ? `${f.price.toLocaleString('en-US')} ש"ח${rent ? ' לחודש' : ''}` : money,
    p_handover: land ? '' : handoverLine(p.entryDate, { lang, now }),
    p_priceLine: money ? (en ? `${rent ? 'The rent' : 'The asking price'} is ${money}.` : `${rent ? 'שכר הדירה' : 'המחיר'} הוא ${money}.`) : (en ? 'It is better to talk about the price by phone.' : 'על המחיר עדיף לדבר בטלפון.'),
    p_sqm: q.value ? nis(q.value) : '', p_specs: specs.length > 1 ? specs.join(', ') : '', p_sheet: sheet.length > 2 ? sheet.join('\n') : '',
    p_sizeLine: size.length ? `${size[1] ? `${size[1]}, ` : ''}${size[0]}${extra}.` : '',
    p_floorLine: floorLine ? `${floorLine}${lift ? (en ? ', with an elevator' : ', ויש מעלית') : ''}.` : '',
    p_parking: parking, p_outdoor: andJoin(outdoor, lang), p_features: feats.length ? `${andJoin(feats, lang)}${is.length ? (en ? `. It is ${andJoin(is, lang)}` : `. הנכס ${andJoin(is, lang)}`) : ''}` : '', p_entry: entry,
    p_condition: en ? COND_EN[s(p.condition).replace(/^במצב /, '')] || lbl('מצב הנכס', 'Condition') : lbl('מצב הנכס', 'Condition'), p_buildYear: s(p.buildYear), p_directions: lbl('כיווני אוויר', 'Air directions'), p_view: lbl('נוף', 'View'),
    p_plot: land ? '' : m2(p.plotSqm), p_costs: costs, p_zoning: lbl('ייעוד', 'Zoning'), p_rights: lbl('זכויות בנייה', 'Building rights'), p_gush: lbl('גוש / חלקה', 'Block / parcel'),
    p_addressLine: en ? (city ? `The property is in ${city}. We will send the exact address when we set up a visit.` : '') : f.street ? `הכתובת: ${f.street}${f.city ? `, ${f.city}` : ''}.` : place ? `הנכס ${place}. את המיקום המדויק נשלח כשנתאם ביקור.` : '',
    p_link: `${SITE}/p/${p.id}${en ? '?lang=en' : ''}`, p_photos: photosOf(p).length ? String(photosOf(p).length) : '',
  }
}

/** the project a property belongs to: a known project's name when its street and number say so, else the property's own short name */
export function propertyProject(p = {}, known = []) {
  const street = s(p.street).replace(/\s+0$/, ''), text = `${street} . ${s(p.title)}`
  const list = known.filter(k => s(k.name)).map((k, i) => ({ id: String(i), name: k.name, aliases: (k.aliases || []).filter(a => /\d/.test(a)) }))
  const eq = list.find(k => [k.name, ...k.aliases].some(a => normText(a) === normText(street) || normText(a) === normText(p.title)))
  if (eq) return eq.name
  const hits = projectsInText(text, projectKeys(list.filter(k => /\d/.test(k.name) || k.aliases.length)))
  if (hits.size) return list[Number([...hits][0])].name
  if (street && !same(street, p.location) && !same(street, p.neighborhood)) return street.slice(0, 60)
  return [s(p.type) || 'נכס', s(p.neighborhood) && !same(p.neighborhood, p.location) ? s(p.neighborhood) : '', s(p.location)].filter(Boolean).join(', ').slice(0, 60)
}

/** questions nobody asks about this kind of property: a missing fact there isn't a gap */
function notAsked(p) {
  const f = adFacts(p), rent = isRental(p) || f.rent
  return new Set([...(rent ? ['sqm'] : []), ...(f.kind === 'land' ? ['details', 'sqm', 'floor', 'parking', 'outdoor', 'features', 'entry', 'condition', 'directions', 'plot', 'costs'] : f.kind === 'house' || /בית פרטי|דו.?משפחתי|חד.?משפחתי|קוטג|וילה/.test(s(p.type)) ? ['floor', 'zoning'] : f.kind === 'commercial' ? ['outdoor', 'directions', 'plot', 'zoning', 'gush'] : ['plot', 'zoning'])])
}
const live = p => !!p && p.id != null && p.published !== false && !isDone(p)
/**
 * What the chats need to know about the properties. `known` = the CRM's projects and the projects the templates name; `choices` = with or without the price
 * per property; `seen` = { [property id]: project } from the last time, so a deleted property still closes its project.
 * → { items: [{ pid, project, aliases, label, vars: { he, en }, gaps }], closed: [project], seen }
 */
export function buildPropertyLib({ properties: raw = [], known = [], choices = {}, types = {}, seen = {}, now = Date.now() } = {}) {
  const properties = raw.map(p => (types[p?.id] ? { ...p, type: types[p.id], said: true } : p))   // what the office calls it in messages (cfg.propertyTypes); the site's record stays
  const items = [], by = {}, nextSeen = {}
  for (const p of properties) if (p?.id != null) nextSeen[String(p.id)] = propertyProject(p, known)
  for (const p of properties.filter(live)) {
    const pid = String(p.id), vars = { he: propertyVars(p, { lang: 'he', showPrice: choices[pid], now }), en: propertyVars(p, { lang: 'en', showPrice: choices[pid], now }) }
    const label = [vars.he.p_specs.split(', ').slice(1, 3).join(', ') || s(p.type)].filter(Boolean).join('')
    items.push({ pid, project: nextSeen[pid], price: n(vars.he.p_price), rent: vars.he.p_deal === 'להשכרה', aliases: [...new Set([s(p.title), s(p.street)])].filter(a => a && !same(a, nextSeen[pid])).slice(0, 3), label, vars,
      ...(p.hideAddress ? { priv: true } : {}), gaps: PROPERTY_TEMPLATES.filter(t => t.needs.some(k => !vars.he[k]) && !notAsked(p).has(t.id)).map(t => t.id) })
  }
  for (const it of items) by[normText(it.project)] = (by[normText(it.project)] || 0) + 1
  for (const it of items) if (by[normText(it.project)] === 1) it.label = ''
  const all = { ...seen, ...nextSeen }, open = new Set(items.map(i => normText(i.project)))
  const archived = known.filter(k => k.archived).map(k => k.name)
  const closed = [...new Set([...Object.values(all).filter(v => s(v) && !open.has(normText(v))), ...archived])]
  return { items, closed, seen: Object.fromEntries(Object.entries(all).slice(-400)) }
}
