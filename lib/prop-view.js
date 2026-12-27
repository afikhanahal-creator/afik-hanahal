// How a property reads on the public site: the price, the place, one line of facts, the labels. One set of rules for the app's cards and
// window (src/site), the homepage's first screen (lib/home-page.js) and the tests. Pure, Hebrew and English.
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
  'דירה': 'Apartment', 'פנטהאוז': 'Penthouse', 'דירת גן': 'Garden apartment', 'דופלקס': 'Duplex', 'וילה': 'Villa', 'קוטג׳': 'Cottage', 'בית פרטי': 'House', 'דו משפחתי': 'Semi-detached house',
  'בנייה רוויה': 'Apartment buildings', 'פרויקט חדש': 'New project', 'נכס מסחרי': 'Commercial property', 'דיור מוגן': 'Senior living', 'קרקע חקלאית': 'Agricultural land', 'מגרש לבנייה': 'Building plot',
  'קרקע מסחרית': 'Commercial land', 'מגרש פינתי': 'Corner plot', 'קרקע יזמית': 'Development land', 'קרקע': 'Land', 'מגרש': 'Plot', 'משרד': 'Office', 'חנות': 'Shop', 'מסחר ושירותים': 'Retail and services',
  'מחסן / לוגיסטיקה': 'Warehouse / logistics', 'מבנה תעשייתי': 'Industrial building', 'אולם אירועים': 'Event hall', 'מתחם מסחרי': 'Commercial complex',
}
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
    land && iso(p.zoning, lang),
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
export const photosOf = p => (p?.images || []).filter(u => typeof u === 'string' && u.length > 4)
/** the property of the opening screen: the first in the site's order that has a photo and is still for sale or rent */
export const featured = list => (list || []).find(p => p && p.published !== false && !isDone(p) && photosOf(p).some(u => !u.startsWith('data:'))) || null
