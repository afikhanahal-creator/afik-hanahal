// How a property reads on the public site: the price, the place, one line of facts, the labels. One set of rules for the app's cards and
// window (src/site), the homepage's first screen (lib/home-page.js) and the tests. Pure, Hebrew and English.
import { dropActive } from './price-history.js'
import { pricePerSqm } from './price-sqm.js'
const n = v => { const x = Number(String(v ?? '').replace(/[^\d.]/g, '')); return Number.isFinite(x) ? x : 0 }
const s = v => (v == null || v === false ? '' : String(v).replace(/\s+/g, ' ').trim())
export const CATS = {
  projects: { he: 'פרויקטים בשיווק', en: 'Projects' }, land: { he: 'מגרשים וקרקעות', en: 'Plots & land' }, apartments: { he: 'דירות ובתים למכירה', en: 'Homes for sale' },
  rentals: { he: 'להשכרה', en: 'For rent' }, commercial: { he: 'מסחרי', en: 'Commercial' },
}
export const CITY_EN = {
  'הוד השרון': 'Hod HaSharon', 'כפר סבא': 'Kfar Saba', 'רעננה': "Ra'anana", 'הרצליה': 'Herzliya', 'רמת השרון': 'Ramat HaSharon',
  'באר יעקב': "Be'er Ya'akov", 'חדרה': 'Hadera', 'יהוד-מונסון': 'Yehud-Monosson', 'יהוד': 'Yehud', 'אור ים': 'Or Yam', 'נתניה': 'Netanya',
  'תל אביב': 'Tel Aviv', 'תל אביב-יפו': 'Tel Aviv-Yafo', 'ראש העין': 'Rosh HaAyin', 'כפר יונה': 'Kfar Yona', 'אבן יהודה': 'Even Yehuda',
  'פתח תקווה': 'Petah Tikva', 'ראשון לציון': 'Rishon LeZion', 'קיסריה': 'Caesarea', 'צור יצחק': 'Tzur Yitzhak', 'כוכב יאיר': 'Kochav Yair',
}
export const cityLabel = (city, lang) => (lang === 'en' && CITY_EN[s(city)]) || s(city)
const TYPE_EN = {
  'דירה': 'Apartment', 'פנטהאוז': 'Penthouse', 'דירת גן': 'Garden apartment', 'דופלקס': 'Duplex', 'דופלקס גן': 'Garden duplex', 'וילה': 'Villa', 'קוטג׳': 'Cottage', 'בית פרטי': 'House', 'דו משפחתי': 'Semi-detached house',
  'בנייה רוויה': 'Apartment buildings', 'פרויקט חדש': 'New project', 'נכס מסחרי': 'Commercial property', 'דיור מוגן': 'Senior living', 'קרקע חקלאית': 'Agricultural land', 'מגרש לבנייה': 'Building plot',
  'קרקע מסחרית': 'Commercial land', 'מגרש פינתי': 'Corner plot', 'קרקע יזמית': 'Development land', 'קרקע': 'Land', 'מגרש': 'Plot', 'משרד': 'Office', 'חנות': 'Shop', 'מסחר ושירותים': 'Retail and services',
  'בית פרטי / קוטג׳': 'House / cottage', 'מחסן / לוגיסטיקה': 'Warehouse / logistics', 'מבנה תעשייתי': 'Industrial building', 'אולם אירועים': 'Event hall', 'מתחם מסחרי': 'Commercial complex',
}
const ZONE_EN = { 'חקלאי': 'Agricultural', 'חקלאית': 'Agricultural', 'מגורים': 'Residential', 'מסחרי': 'Commercial', 'מסחר': 'Commercial', 'תעשייה': 'Industrial', 'תעסוקה': 'Employment', 'משרדים': 'Offices', 'מעורב': 'Mixed use' }
const zone = (p, lang) => (lang === 'en' && ZONE_EN[s(p?.zoning)]) || iso(p?.zoning, lang)
export const typeLabel = (t, lang) => (lang === 'en' && TYPE_EN[s(t)]) || s(t)
export const isRental = p => p?.txType === 'rent' || p?.category === 'rentals' || p?.status === 'הושכר' || p?.status === 'להשכרה'
/** ₪0 / ₪1 (a placeholder in the record) = no price */
export const priceNum = p => { const x = Math.round(n(p?.price)); return x >= 100 ? x : 0 }
export function priceText(p, lang = 'he') {
  const x = priceNum(p)
  if (!x) return lang === 'en' ? 'Price on request' : 'מחיר בפנייה'
  const num = x.toLocaleString('en-US')
  return `${lang === 'en' ? `₪${num}` : `${num} ₪`}${isRental(p) ? (lang === 'en' ? ' / month' : ' לחודש') : ''}`
}
/** street only when the office didn't hide it */
/** a Hebrew name inside an English line keeps to itself, or the commas and numbers around it change places */
export const iso = (v, lang) => (lang === 'en' && /[\u0590-\u05FF]/.test(s(v)) ? `\u2068${s(v)}\u2069` : s(v))
export const placeText = (p, lang = 'he') => [iso(cityLabel(p?.location, lang), lang), iso(p?.neighborhood, lang)].filter(Boolean).join(', ')
/** "5.5 חדרים · 136 מ״ר · מרפסת 18 מ״ר · קומה 2" */
export function factLine(p = {}, lang = 'he', max = 4) {
  const en = lang === 'en', land = p.category === 'land'
  return [
    n(p.rooms) > 0 && (en ? `${s(p.rooms)} rooms` : `${s(p.rooms)} חדרים`),
    n(p.size) > 0 && (en ? `${s(p.size)} m²` : `${s(p.size)} מ״ר`),
    n(p.balconySqm) > 0 && (en ? `${s(p.balconySqm)} m² balcony` : `מרפסת ${s(p.balconySqm)} מ״ר`),
    n(p.dunams) > 0 && (en ? `${s(p.dunams)} dunams` : `${s(p.dunams)} דונם`),
    n(p.plotSqm) > 0 && !land && (en ? `${s(p.plotSqm)} m² plot` : `מגרש ${s(p.plotSqm)} מ״ר`),
    s(p.floor) && !land && (en ? `floor ${s(p.floor)}` : `קומה ${s(p.floor)}`),
    land && zone(p, lang),
  ].filter(Boolean).slice(0, max)
}
const createdTs = p => Date.parse(p?.createdAt || '') || (typeof p?.createdAt === 'number' ? p.createdAt : 0)
export const isNew = (p, now = Date.now()) => { const t = createdTs(p); return !!t && now - t < 14 * 86400000 }
export const isDone = p => p?.status === 'נמכר' || p?.status === 'הושכר'
/** what is worth saying on the photo: sold / rented, or new and exclusive — never "available", every listing is */
export function flags(p = {}, lang = 'he', now = Date.now()) {
  const en = lang === 'en'
  if (p.status === 'נמכר') return [en ? 'Sold' : 'נמכר']
  if (p.status === 'הושכר') return [en ? 'Rented' : 'הושכר']
  return [isNew(p, now) && (en ? 'New' : 'חדש'), p.status === 'בבדיקה' && (en ? 'Under offer' : 'בבדיקה'), p.exclusive && (en ? 'Exclusive' : 'בבלעדיות')].filter(Boolean).slice(0, 2)
}
/** what a visitor sees among the listings: published, and not sold / rented — unless the office wants it shown with its label (showSold) */
export const onSite = p => !!p && p.published !== false && (!isDone(p) || !!p.showSold)
export const photosOf = p => (p?.images || []).filter(u => typeof u === 'string' && u.length > 4)
/** the property of the opening screen: the first in the site's order that has a photo and is still for sale or rent */
export const featured = list => (list || []).find(p => onSite(p) && !isDone(p) && photosOf(p).some(u => !u.startsWith('data:'))) || null

// ── A listing as people read it on Israel's listing sites: the street is the name, then what and where, then the numbers ──────────────
/** "גולדה מאיר 5"; '' when the office hides it or there is none ("שביל התפוזים 0" is a street without a number) */
export const streetOf = p => (p?.hideAddress ? '' : s(p?.street).replace(/\s+0$/, ''))
/** a plan's number typed as the neighbourhood reads as one: "1200" → "מתחם 1200" */
const hood = (p, lang) => { const v = s(p?.neighborhood); return /^\d{3,4}$/.test(v) ? (lang === 'en' ? `Compound ${v}` : `מתחם ${v}`) : iso(v, lang) }
export function headline(p, lang = 'he') {
  if (lang === 'en') return [typeLabel(p?.type, 'en') || 'Property', cityLabel(p?.location, 'en') && `in ${iso(cityLabel(p?.location, 'en'), 'en')}`].filter(Boolean).join(' ')
  const st = streetOf(p)
  return (st && st !== s(p?.location) && p?.category !== 'land' ? st : s(p?.type)) || s(p?.title)
}
export function subline(p, lang = 'he') {
  const h = headline(p, lang), parts = lang === 'en' ? [iso(streetOf(p), 'en'), hood(p, 'en')] : [s(p?.type), hood(p, 'he'), cityLabel(p?.location, 'he')]
  return parts.filter((v, i, a) => v && v !== h && a.indexOf(v) === i && !(lang === 'en' && v === iso(p?.location, 'en'))).join(', ')
}
/** where it is, in one line, the street first */
export const addressText = (p, lang = 'he') => [iso(streetOf(p), lang), hood(p, lang), iso(cityLabel(p?.location, lang), lang)].filter((v, i, a) => v && a.indexOf(v) === i).join(', ')

/** { was, by } while a real drop is fresh; the office can keep it to itself (hidePriceDrop) */
export function priceDrop(p, now = Date.now()) {
  if (!p || p.hidePriceDrop || isDone(p) || !dropActive(p, now)) return null
  const was = priceNum({ price: p.priceWas }), by = was - priceNum(p)
  return by >= was * 0.005 ? { was, by } : null
}
/** what a mortgage of 75% over 25 years costs a month; 0 where it says nothing (rent, land, business, no price) */
export const MORTGAGE = { rate: 5.07, years: 25, own: 0.25 }
export const monthlyOf = (loan, years = MORTGAGE.years, rate = MORTGAGE.rate) => { const r = rate / 1200, m = years * 12; return loan > 0 ? Math.round(loan * r * (1 + r) ** m / ((1 + r) ** m - 1)) : 0 }
export const monthly = p => (isRental(p) || isDone(p) || ['land', 'commercial'].includes(p?.category) ? 0 : Math.round(monthlyOf(priceNum(p) * (1 - MORTGAGE.own)) / 100) * 100)

/** the built area without the balcony: a record whose built area is size + balcony has the balcony counted in it */
export const builtSqm = p => { const b = n(p?.buildSqm), z = n(p?.size), k = n(p?.balconySqm); return b && z && k && Math.abs(b - z - k) < 1 ? z : b || z }
const MONTHS = { he: ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'], en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] }
/** "2028-01-10" → "ינואר 2028"; a day that has passed → "מיידית"; words stay words */
export function entryText(p, lang = 'he', now = Date.now()) {
  const v = s(p?.entryDate), m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v)
  if (!m) return lang === 'en' ? ({ 'מיידית': 'Immediate', 'מיידי': 'Immediate', 'גמיש': 'Flexible', 'כניסה גמישה': 'Flexible', 'לפי הסכם': 'By agreement' })[v] || iso(v, 'en') : v
  if (Date.parse(v) <= now) return lang === 'en' ? 'Immediate' : 'מיידית'
  return `${MONTHS[lang === 'en' ? 'en' : 'he'][+m[2] - 1]} ${m[1]}`
}
const count = (v, one, many) => { const x = n(v); return x > 0 ? (x === 1 ? one : `${x} ${many}`) : '' }
/** the full specification, [label, value] rows; only what the record says */
export function specRows(p = {}, lang = 'he', now = Date.now()) {
  const en = lang === 'en', t = (he, e) => (en ? e : he), m2 = v => (n(v) ? `${n(v).toLocaleString('en-US')} ${t('מ״ר', 'm²')}` : ''), land = p.category === 'land', b = builtSqm(p)
  const money = v => (n(v) ? (en ? `₪${n(v).toLocaleString('en-US')}` : `${n(v).toLocaleString('en-US')} ₪`) : '')
  const dir = n(p.direction), names = s(p.directionNames)
  return [
    [t('סוג הנכס', 'Type'), typeLabel(p.type, lang)],
    [t('סוג העסקה', 'Deal'), isRental(p) ? t('השכרה', 'For rent') : t('מכירה', 'For sale')],
    [t('מצב הנכס', 'Condition'), !land && s(p.condition).replace(/^במצב /, '')],
    [land ? t('שטח הקרקע', 'Land area') : t('שטח בנוי', 'Built area'), m2(land ? p.size : b)],
    [t('מרפסת', 'Balcony'), m2(p.balconySqm) || count(p.balconies, t('מרפסת אחת', '1 balcony'), t('מרפסות', 'balconies'))],
    [t('גינה', 'Garden'), m2(p.gardenSqm)], [t('גג', 'Roof'), m2(p.roofSqm)], [t('שטח המגרש', 'Plot'), !land && m2(p.plotSqm)],
    [t('קומה', 'Floor'), !land && s(p.floor) && (n(p.totalFloors) && !/-/.test(s(p.floor)) ? `${s(p.floor)} ${t('מתוך', 'of')} ${s(p.totalFloors)}` : s(p.floor))],
    [t('חדרי רחצה', 'Bathrooms'), n(p.bathrooms) || ''], [t('חניה', 'Parking'), count(p.parkingCount, t('חניה אחת', '1 space'), t('חניות', 'spaces')) || (p.parking ? t('יש', 'Yes') : '')],
    [t('כיווני אוויר', 'Air directions'), !land && (names ? (en ? iso(names, 'en') : names) : dir > 0 && dir < 5 ? String(dir) : iso(p.direction, lang))],
    [t('נוף', 'View'), !land && iso(p.view, lang)],
    [t('תאריך כניסה', 'Entry'), !land && !isDone(p) && entryText(p, lang, now)], [t('שנת בנייה', 'Built in'), s(p.buildYear)],
    [t('ייעוד', 'Zoning'), zone(p, lang)], [t('זכויות בנייה', 'Building rights'), iso(p.buildingRights, lang)],
    [t('ארנונה לחודש', 'Municipal tax a month'), money(p.propertyTax)], [t('ועד בית לחודש', 'Building fee a month'), money(p.houseCommittee)],
    [t('יחידות דיור', 'Units'), n(p.numUnits) || ''],
    [t('גוש / חלקה', 'Block / parcel'), s(p.gush) && [s(p.gush), s(p.helka)].filter(Boolean).join(' / ')],
  ].filter(x => x[1]).map(([k, v]) => [k, String(v)])
}
/** key, Hebrew, English: what a property can have. `also` keys that say the same thing less exactly give way (AMEN_OVER) */
export const AMENITIES = [
  ['safeRoom', 'ממ״ד', 'Safe room'], ['mamak', 'ממ״ק', 'Floor safe room'], ['elevator', 'מעלית', 'Elevator'], ['coveredParking', 'חניה מקורה', 'Covered parking'], ['undergroundParking', 'חניון תת קרקעי', 'Underground parking'], ['parking', 'חניה', 'Parking'],
  ['balcony', 'מרפסת', 'Balcony'], ['roofTerrace', 'מרפסת גג', 'Roof terrace'], ['gardenPrivate', 'גינה פרטית', 'Private garden'], ['garden', 'גינה', 'Garden'], ['sharedGarden', 'גינה משותפת', 'Shared garden'], ['pool', 'בריכה', 'Pool'],
  ['storage', 'מחסן', 'Storage room'], ['masterBedroom', 'יחידת הורים', 'Master suite'], ['unit', 'יחידת דיור', 'Separate unit'], ['airCon', 'מיזוג אוויר', 'Air conditioning'], ['tornadoAC', 'מזגן טורנדו', 'Tornado A/C'], ['renovated', 'משופץ', 'Renovated'],
  ['furnished', 'מרוהט', 'Furnished'], ['accessible', 'גישה לנכים', 'Wheelchair access'], ['solarBoiler', 'דוד שמש', 'Solar water heater'], ['boiler', 'דוד חשמל', 'Electric boiler'], ['naturalGas', 'גז טבעי', 'Natural gas'], ['evCharging', 'טעינה לרכב חשמלי', 'EV charging'],
  ['intercom', 'אינטרקום', 'Intercom'], ['bars', 'סורגים', 'Window bars'], ['kosher', 'מטבח כשר', 'Kosher kitchen'], ['doorman', 'שוער', 'Doorman'], ['lobby', 'לובי', 'Lobby'], ['gym', 'חדר כושר', 'Gym'], ['jacuzzi', 'ג׳קוזי', 'Jacuzzi'], ['laundryRoom', 'חדר כביסה', 'Laundry room'],
  ['security24', 'אבטחה 24/7', '24/7 security'], ['cameras', 'מצלמות אבטחה', 'Security cameras'], ['alarm', 'אזעקה', 'Alarm'], ['kitchenette', 'מטבחון', 'Kitchenette'], ['conferenceRoom', 'חדר ישיבות', 'Meeting room'], ['openSpace', 'מרחב פתוח', 'Open space'],
  ['commRoom', 'חדר תקשורת', 'Server room'], ['serverRoom', 'חדר שרתים', 'Server room'], ['wifi', 'אינטרנט מהיר', 'Fast internet'], ['separateEntrance', 'כניסה נפרדת', 'Separate entrance'], ['separateRestrooms', 'שירותים נפרדים', 'Separate restrooms'], ['freightElevator', 'מעלית משא', 'Freight elevator'],
  ['loadingDock', 'רציף פריקה', 'Loading dock'], ['truckEntry', 'כניסה למשאיות', 'Truck access'], ['yard', 'חצר', 'Yard'], ['fireSystem', 'מערכת כיבוי אש', 'Fire system'], ['generator', 'גנרטור', 'Generator'],
]
const AMEN_OVER = { parking: ['coveredParking', 'undergroundParking'], garden: ['gardenPrivate'], airCon: ['tornadoAC'], serverRoom: ['commRoom'] }
export const amenitiesOf = (p = {}, lang = 'he') => (p.category === 'land' ? [] : AMENITIES.filter(([k]) => p[k] && !(AMEN_OVER[k] || []).some(x => p[x])).map(([key, he, en]) => ({ key, label: lang === 'en' ? en : he })))
/** rooms, floor, area: the order people compare listings in */
export function cardFacts(p = {}, lang = 'he') {
  const en = lang === 'en', m2 = v => (en ? `${n(v).toLocaleString('en-US')} m²` : `${n(v).toLocaleString('en-US')} מ״ר`)
  if (p.category === 'land') return [n(p.dunams) > 0 ? (en ? `${s(p.dunams)} dunams` : `${s(p.dunams)} דונם`) : n(p.size) > 0 && m2(p.size), zone(p, lang)].filter(Boolean).slice(0, 2)
  const z = builtSqm(p)
  return [n(p.rooms) > 0 && (en ? `${s(p.rooms)} rooms` : `${s(p.rooms)} חדרים`), s(p.floor) && (en ? `floor ${s(p.floor)}` : `קומה ${s(p.floor)}`), z > 0 && m2(z), !s(p.floor) && n(p.plotSqm) > 0 && (en ? `${m2(p.plotSqm)} plot` : `מגרש ${m2(p.plotSqm)}`)].filter(Boolean)
}
/** everything a card says, for the app's card and the one in the HTML (lib/site-static.js) */
export function cardOf(p, lang = 'he', now = Date.now()) {
  const en = lang === 'en', d = priceDrop(p, now), q = pricePerSqm(p).value, money = v => (en ? `₪${v.toLocaleString('en-US')}` : `${v.toLocaleString('en-US')} ₪`)
  return {
    head: headline(p, lang), sub: subline(p, lang), facts: cardFacts(p, lang), tags: quickTags(p, lang), flags: flags(p, lang, now), price: priceText(p, lang),
    drop: d ? (en ? `Down ${money(d.by)}` : `ירד ב־${money(d.by)}`) : '',
    sqm: q && !d && !isDone(p) && p.category !== 'land' ? (en ? `${money(q)} per m²${isRental(p) ? ' a month' : ''}` : `${money(q)} למ״ר${isRental(p) ? ' לחודש' : ''}`) : '',
  }
}
/** the strip of projects over the list; '' of them when there are fewer than two (they are in the list anyway) */
export const projectStrip = list => { const a = (list || []).filter(p => p.category === 'projects' && !isDone(p) && photosOf(p).length); return a.length > 1 ? a.slice(0, 3) : [] }
/** the few features a buyer scans for, on a row of the list */
const QUICK = ['safeRoom', 'elevator', 'coveredParking', 'undergroundParking', 'parking', 'gardenPrivate', 'garden', 'pool', 'roofTerrace', 'balcony', 'storage', 'renovated']
export const quickTags = (p, lang = 'he', max = 4) => { const a = amenitiesOf(p, lang), out = QUICK.map(k => a.find(x => x.key === k)).filter(Boolean).filter(x => !(x.key === 'balcony' && n(p.balconySqm))).map(x => x.label); if (p.priceNegotiable && !isDone(p) && priceNum(p)) out.unshift(lang === 'en' ? 'Flexible price' : 'מחיר גמיש'); return out.slice(0, max) }
/** the number to say on the phone; the admin's search finds it (it is the end of the record's id) */
export const listingNo = p => String(p?.id ?? '').slice(-6)
/** "עודכן היום" … only while it says something good */
export function updatedText(p, lang = 'he', now = Date.now()) {
  const t = Math.max(createdTs(p), Number(p?.updatedAt) || Date.parse(p?.updatedAt || '') || 0), d = Math.floor((now - t) / 86400000)
  if (!t || d > 60) return ''
  return lang === 'en' ? (d < 1 ? 'Updated today' : d === 1 ? 'Updated yesterday' : `Updated ${d} days ago`) : d < 1 ? 'עודכן היום' : d === 1 ? 'עודכן אתמול' : d === 2 ? 'עודכן לפני יומיים' : `עודכן לפני ${d} ימים`
}
/** what buyers look for and this listing doesn't say yet (the admin's gallery): [{ key, he }] */
export function listingGaps(p = {}) {
  const land = p.category === 'land', shop = p.category === 'commercial', g = []
  const need = (ok, key, he) => { if (!ok) g.push({ key, he }) }
  need(photosOf(p).length >= 5, 'photos', photosOf(p).length ? 'עוד תמונות' : 'תמונות')
  need(priceNum(p), 'price', 'מחיר'); need(s(p.location), 'city', 'עיר'); need(s(p.neighborhood) || land, 'hood', 'שכונה'); need(s(p.street) || land, 'street', 'רחוב')
  need(n(p.size) || n(p.buildSqm) || n(p.dunams), 'size', 'שטח'); need(s(p.description).length >= 120, 'desc', 'תיאור מלא')
  if (!land) { need(s(p.floor), 'floor', 'קומה'); need(s(p.entryDate), 'entry', 'תאריך כניסה'); need(s(p.condition), 'cond', 'מצב הנכס') }
  if (!land && !shop) { need(n(p.rooms), 'rooms', 'חדרים'); need(!p.balcony || n(p.balconySqm), 'balcony', 'גודל המרפסת'); need(s(p.direction), 'dir', 'כיווני אוויר') }
  need(s(p.mapsUrl) || s(p.gush), 'map', 'מיקום במפה')
  return g
}
