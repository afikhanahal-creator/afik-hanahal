// Marketplace replies and titles (pure, tested in lib/market-replies.test.mjs).
// Replies: 15 ready answers for a buyer who wrote about an ad in Facebook's chat, each filled from the property's own record and the ad's tracking
// link, so nothing in them can be invented or stale (the record is read when the window opens). The office edits the wording once for every
// ad (`app_settings.market_replies`), and can still change one copy before copying it.
// Titles: new title ideas for an ad that doesn't work. The rule-based ones use the record's facts only; "worked" lists our own ads' titles by
// clicks a day, the only evidence we have. A title is never published from here: it goes out through a repost the person confirms.
import { AMENITY_HE, KIND_HE, propertyKind, numberCheck, clicheCheck, OFFICE } from './marketing.js'
import { englishTown, hasHebrew } from './english-values.js'

const num = v => { const n = Number(String(v ?? '').replace(/[^\d.]/g, '')); return Number.isFinite(n) && n > 0 ? n : 0 }
const txt = (v, max = 200) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
const fmt = n => Number(n).toLocaleString('he-IL')
const isRentP = p => p.category === 'rentals' || p.rent === true || /השכר|rent/i.test(`${p.txType || ''} ${p.dealType || ''}`)

const NOUN = { land: 'מגרש', group: 'דירה בקבוצת רכישה', prepermit: 'דירה בפרויקט', project: 'דירה בפרויקט', commercial: 'נכס מסחרי', penthouse: 'פנטהאוז',
  garden: 'דירת גן', house: 'בית פרטי', new: 'דירה חדשה', resale: 'דירה' }
const NOUN_EN = { land: 'plot', group: 'apartment in a purchase group', prepermit: 'apartment in a project', project: 'apartment in a project',
  commercial: 'commercial property', penthouse: 'penthouse', garden: 'garden apartment', house: 'private house', new: 'new apartment', resale: 'apartment' }
const TYPE_EN = [[/משרד/, 'office'], [/חנות/, 'shop'], [/מחסן/, 'warehouse'], [/פנטהאוז/, 'penthouse'], [/דירת גן/, 'garden apartment'], [/וילה|בית פרטי/, 'private house'],
  [/דופלקס גן/, 'garden duplex'], [/דופלקס/, 'duplex'], [/קוטג/, 'cottage'], [/מגרש|קרקע/, 'plot'], [/דירה/, 'apartment']]

/** the facts a reply or a title may use, from the property's record only (the address only when it may be shown) */
export function adFacts(p = {}) {
  const kind = propertyKind(p), rent = isRentP(p), type = txt(p.type, 30)
  const what = kind === 'land' ? (type && type.length <= 20 && !/^(אחר|other)$/i.test(type) ? type : NOUN.land) : type && type.length <= 20 && !/^(אחר|other)$/i.test(type) && !['resale', 'new'].includes(kind) && kind !== 'land' ? type : NOUN[kind] || 'נכס'
  const price = num(p.price) >= 100 ? num(p.price) : 0
  const amen = Object.keys(AMENITY_HE).filter(k => p[k] === true && !['balcony', 'parking'].includes(k)).map(k => AMENITY_HE[k])
  const parking = num(p.parkingCount) ? (num(p.parkingCount) === 1 ? 'חניה' : `${num(p.parkingCount)} חניות`) : p.parking ? 'חניה' : ''
  return {
    kind, rent, what, whatEn: (TYPE_EN.find(([re]) => re.test(type)) || [])[1] || NOUN_EN[kind] || 'property',
    city: txt(p.location || p.city, 40), neighborhood: txt(p.neighborhood, 40), street: p.hideAddress ? '' : txt(p.street, 50).replace(/\s+0$/, ''),
    price, rooms: num(p.rooms) || '', size: num(p.size) || num(p.buildSqm) || '', balcony: num(p.balconySqm) || '', garden: num(p.gardenSqm) || '',
    plot: num(p.plotSqm) || '', dunams: num(p.dunams) || '', floor: txt(p.floor, 10), floors: txt(p.totalFloors, 10), parking,
    entry: txt(p.entryDate, 40), condition: txt(p.condition, 30), features: amen.slice(0, 5),
  }
}

/** "ברחוב גולדה מאיר 5, הוד השרון" · "בשכונת נווה נאמן, הוד השרון" · "בהוד השרון" · '' */
export function inPlace(f) {
  if (f.street) return `${/^(רח'|רחוב|שד'|שדרות|דרך|כיכר|סמטת|מבוא|סמטה|שביל)/.test(f.street) ? 'ב' : 'ברחוב '}${f.street}${f.city ? `, ${f.city}` : ''}`
  if (f.neighborhood) return `בשכונת ${f.neighborhood}${f.city ? `, ${f.city}` : ''}`
  return f.city ? `ב${f.city}` : ''
}
const specsHe = f => [f.rooms && `${f.rooms} חדרים`, f.size && `${f.size} מ"ר`, f.balcony && `מרפסת ${f.balcony} מ"ר`, f.garden && `גינה ${f.garden} מ"ר`,
  f.plot && `מגרש ${f.plot} מ"ר`, f.dunams && `${f.dunams} דונם`, f.floor && `קומה ${f.floor}${f.floors ? ` מתוך ${f.floors}` : ''}`].filter(Boolean)
const specsEn = f => [f.rooms && `${f.rooms} rooms`, f.size && `${f.size} sqm`, f.balcony && `${f.balcony} sqm balcony`, f.garden && `${f.garden} sqm garden`,
  f.plot && `${f.plot} sqm plot`, f.dunams && `${f.dunams} dunams`, f.floor && /^\d+$/.test(f.floor) && `floor ${f.floor}${/^\d+$/.test(f.floors) ? ` of ${f.floors}` : ''}`].filter(Boolean)

/**
 * The values a reply is filled with. `symbolic` = the ad shows ₪1 by the office's choice: the price is then never written. `link` = the ad's
 * own tracking link (English gets ?lang=en).
 */
export function replyCtx(f = {}, { lang = 'he', link = '', symbolic = false, phone = OFFICE.phone } = {}) {
  const price = symbolic ? 0 : f.price
  if (lang === 'en') {
    const city = englishTown(f.city), money = price ? `₪${Number(price).toLocaleString('en-US')}${f.rent ? ' a month' : ''}` : ''
    const specs = specsEn(f).join(' · ')
    return {
      deal: f.rent ? 'for rent' : 'for sale', what: f.whatEn, aWhat: `${/^[aeiou]/i.test(f.whatEn) ? 'An' : 'A'} ${f.whatEn}`, inPlace: city ? `in ${city}` : '', city, specs, price: money, priceShort: money || 'price on request',
      priceLine: money ? `The asking price is ${money}.` : 'We will be glad to give you the price on a short call.', rooms: f.rooms, size: f.size, balcony: f.balcony,
      floor: /^\d+$/.test(f.floor) ? f.floor : '', parking: f.parking ? 'parking' : '', features: '', neighborhood: '', entry: hasHebrew(f.entry) ? '' : f.entry,
      entryLine: f.entry && !hasHebrew(f.entry) ? `Entry: ${f.entry}.` : 'We will check the entry date with the owners and get back to you.',
      featureLine: specs ? `It has ${specs}${f.parking ? ', with parking' : ''}.` : 'We will be glad to go over every detail on a short call.',
      addressLine: city ? `The property is in ${city}. We will send the exact address when we set up a visit.` : 'We will send the exact address when we set up a visit.',
      link: link ? `${link}${link.includes('?') ? '&' : '?'}lang=en` : '', phone,
    }
  }
  const money = price ? `₪${fmt(price)}${f.rent ? ' לחודש' : ''}` : '', specs = specsHe(f).join(' · '), feats = [f.parking, ...(f.features || [])].filter(Boolean)
  return {
    deal: f.rent ? 'להשכרה' : 'למכירה', what: f.what, aWhat: f.what, inPlace: inPlace(f), city: f.city, neighborhood: f.neighborhood, specs, price: money, priceShort: money || 'המחיר בפנייה',
    priceLine: money ? `${f.rent ? 'שכר הדירה' : 'המחיר המבוקש'}: ${money}.` : 'את המחיר נשמח למסור בשיחה קצרה.',
    rooms: f.rooms, size: f.size, balcony: f.balcony, floor: f.floor ? `${f.floor}${f.floors ? ` מתוך ${f.floors}` : ''}` : '', parking: f.parking,
    features: feats.join(', '), entry: f.entry,
    entryLine: f.entry ? `הכניסה: ${f.entry}.` : 'את מועד הכניסה נבדוק מול הבעלים ונחזור אליכם.',
    featureLine: feats.length ? `יש ${feats.join(', ')}.` : 'את כל המאפיינים נשמח לפרט בשיחה קצרה.',
    addressLine: f.street ? `הכתובת: ${f.street}${f.city ? `, ${f.city}` : ''}.` : `הנכס ${inPlace(f) || 'באזור'}. את הכתובת המדויקת נשלח כשנתאם ביקור.`,
    link, phone,
  }
}

/** what a person may put in a reply, with its name on the editor's chips */
export const PLACEHOLDERS = [['what', 'סוג הנכס'], ['deal', 'למכירה / להשכרה'], ['inPlace', 'איפה'], ['specs', 'חדרים, שטח, קומה'], ['price', 'המחיר'],
  ['priceLine', 'שורת המחיר'], ['rooms', 'חדרים'], ['size', 'שטח'], ['balcony', 'מרפסת'], ['floor', 'קומה'], ['parking', 'חניה'], ['features', 'מאפיינים'],
  ['entryLine', 'שורת כניסה'], ['addressLine', 'שורת כתובת'], ['city', 'עיר'], ['link', 'קישור המודעה'], ['phone', 'טלפון המשרד']]

export const REPLIES = [
  { id: 'first', title: 'תשובה ראשונה עם הפרטים', en_title: 'First reply with the details', when: 'מישהו כתב "מעוניין" או "פרטים?"',
    he: 'היי, תודה על הפנייה.\n{what} {deal} {inPlace}[[: {specs}]].\n{priceLine}\nכל התמונות והפרטים כאן: {link}\nנוח לכם שנתקשר היום?',
    en: 'Hi, thanks for your message.\n{aWhat} {deal} {inPlace}[[: {specs}]].\n{priceLine}\nAll the photos and details: {link}\nWould you like us to call you today?' },
  { id: 'details', title: 'כל הפרטים ברשימה', en_title: 'All the details as a list', when: 'ביקשו את כל הפרטים',
    he: 'הנה הפרטים על {what} {deal} {inPlace}:\n[[• {rooms} חדרים\n]][[• {size} מ"ר בנוי\n]][[• מרפסת {balcony} מ"ר\n]][[• קומה {floor}\n]][[• {features}\n]][[• כניסה: {entry}\n]]• {priceShort}\nכל התמונות כאן: {link}',
    en: 'Here are the details of the {what} {deal} {inPlace}:\n[[• {rooms} rooms\n]][[• {size} sqm built\n]][[• {balcony} sqm balcony\n]][[• Floor {floor}\n]]• {priceShort}\nAll the photos: {link}' },
  { id: 'price', title: 'שאלו כמה זה עולה', en_title: 'They asked for the price', when: '"מה המחיר?"',
    he: '{priceLine}\n[[מדובר ב{what} {inPlace}, {specs}.\n]]רוצים שנשלח עוד פרטים, או שנתאם ביקור?',
    en: '{priceLine}\n[[It is {aWhat} {inPlace}, {specs}.\n]]Would you like more details, or to arrange a visit?' },
  { id: 'available', title: 'עדיין רלוונטי?', en_title: 'Is it still available?', when: '"עדיין רלוונטי?"',
    he: 'כן, הנכס עדיין {deal}.\n{what} {inPlace}[[, {specs}]].\nנשמח לתאם ביקור. מתי נוח לכם?',
    en: 'Yes, it is still {deal}.\n{aWhat} {inPlace}[[, {specs}]].\nWe will be glad to arrange a visit. When suits you?' },
  { id: 'visit', title: 'תיאום ביקור', en_title: 'Arranging a visit', when: 'רוצים לראות את הנכס',
    he: 'בשמחה, נתאם ביקור.\nמתאים לכם מחר אחר הצהריים, או ביום ראשון בבוקר?\nאפשר גם להשאיר כאן מספר טלפון ונחזור אליכם.',
    en: 'Gladly, let\'s arrange a visit.\nDoes tomorrow afternoon work for you, or Sunday morning?\nYou can also leave your phone number here and we will call you.' },
  { id: 'phone', title: 'לדבר בטלפון', en_title: 'Talk on the phone', when: 'מעדיפים שיחה',
    he: 'נשמח לדבר. אפשר להשאיר כאן מספר טלפון ונחזור אליכם עוד היום, או להתקשר אלינו: {phone}',
    en: 'We will be glad to talk. Leave your phone number here and we will call you today, or call us: {phone}' },
  { id: 'where', title: 'איפה זה בדיוק', en_title: 'Where exactly is it', when: 'שאלו על המיקום',
    he: '{addressLine}\nהמפה והתמונות כאן: {link}',
    en: '{addressLine}\nThe map and the photos: {link}' },
  { id: 'photos', title: 'עוד תמונות', en_title: 'More photos', when: 'ביקשו תמונות',
    he: 'כל התמונות, הפרטים והמפה כאן:\n{link}\nאפשר להשאיר שם טלפון ונחזור אליכם.',
    en: 'All the photos, the details and the map are here:\n{link}\nYou can leave your phone number there and we will call you.' },
  { id: 'flexible', title: 'המחיר גמיש?', en_title: 'Is the price flexible?', when: '"יש גמישות במחיר?"',
    he: 'את המחיר[[ ({price})]] קבעו הבעלים. על גמישות נשמח לדבר בטלפון, אחרי שתראו את הנכס.\nמתי נוח לכם לבוא?',
    en: 'The owners set the price[[ ({price})]]. We will be glad to talk about flexibility on the phone, after you see the property.\nWhen can you come?' },
  { id: 'entry', title: 'מתי אפשר להיכנס', en_title: 'When is the entry', when: 'שאלו על מועד הכניסה',
    he: '{entryLine}\nרוצים לתאם ביקור?',
    en: '{entryLine}\nWould you like to arrange a visit?' },
  { id: 'features', title: 'חניה, מעלית ומה עוד יש', en_title: 'Parking and what else', when: 'שאלו על חניה, מעלית, ממ"ד',
    he: '{featureLine}\nרוצים שנשלח עוד פרטים, או שנתאם ביקור?',
    en: '{featureLine}\nWould you like more details, or to arrange a visit?' },
  { id: 'followup', title: 'לא ענו לנו', en_title: 'No answer yet', when: 'כתבנו ולא חזרו',
    he: 'היי, רק בודקים אם ראיתם את הפרטים על הנכס {inPlace}.\nנשמח לענות על כל שאלה או לתאם ביקור.',
    en: 'Hi, just checking whether you saw the details of the property {inPlace}.\nWe will be glad to answer any question or arrange a visit.' },
  { id: 'after', title: 'אחרי ביקור', en_title: 'After a visit', when: 'אחרי שראו את הנכס',
    he: 'תודה שבאתם לראות את הנכס. מה חשבתם?\nאם יש שאלות נשמח לענות, ואם זה מתאים, נעבור יחד על השלבים הבאים.',
    en: 'Thank you for coming to see the property. What did you think?\nWe will be glad to answer any question, and if it suits you, go over the next steps together.' },
  { id: 'taken', title: 'הנכס כבר לא פנוי', en_title: 'No longer available', when: 'הנכס נמכר או הושכר',
    he: 'תודה על הפנייה. הנכס הזה כבר לא פנוי, אבל יש לנו נכסים דומים[[ ב{city}]].\nמה אתם מחפשים? חדרים, תקציב ואזור, ונשלח מה שמתאים.',
    en: 'Thank you for your message. This property is no longer available, but we have similar ones[[ in {city}]].\nWhat are you looking for? Rooms, budget and area, and we will send what fits.' },
  { id: 'broker', title: 'פנה מתווך', en_title: 'A broker wrote', when: 'מתווך שואל על שיתוף פעולה',
    he: 'תודה על הפנייה. אנחנו משווקים את הנכס, ונשמח לשתף פעולה עם מתווכים.\nאפשר להשאיר מספר טלפון ונדבר על הפרטים.',
    en: 'Thank you for your message. We are marketing this property and will be glad to work with brokers.\nLeave your phone number and we will talk about the details.' },
]

/** a template's text filled in: a [[ … ]] part stays only when every placeholder in it is known; an unknown placeholder elsewhere is empty */
export function renderReply(text, ctx = {}) {
  const val = k => { const v = ctx[k]; return v == null ? '' : String(v) }
  let out = String(text || '').replace(/\[\[([\s\S]*?)\]\]/g, (_, part) => ([...part.matchAll(/\{(\w+)\}/g)].every(m => val(m[1]).trim()) ? part : ''))
  out = out.replace(/\{(\w+)\}/g, (_, k) => val(k))
  return out.split('\n').map(l => l.replace(/[ \t]{2,}/g, ' ').replace(/\s+([,.:?])/g, '$1').replace(/\(\s*\)/g, '').replace(/^\s*[:,]\s*/, '').trim())
    .filter(l => l && !/^(•|[:.,])$/.test(l)).join('\n').trim()
}

/** the library as the office sees it: the built-ins with the office's edits, then its own */
export function replyList(edits = {}) {
  const e = edits && typeof edits === 'object' ? edits : {}
  const base = REPLIES.filter(r => e[r.id] !== null).map(r => (e[r.id] ? { ...r, ...pick(e[r.id]), edited: true } : r))
  const own = Object.entries(e).filter(([id, v]) => id.startsWith('r_') && v).map(([id, v]) => ({ id, when: '', ...pick(v), custom: true }))
  return [...base, ...own.sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')))]
}
const pick = v => ({ title: txt(v.title, 80) || 'תבנית', en_title: txt(v.en_title, 80), he: String(v.he || '').slice(0, 1500), en: String(v.en || '').slice(0, 1500), at: v.at || '' })

/** ops = [{ id, title, en_title, he, en } | { id, reset: true } (a built-in back to ours) | { id, remove: true }] → the new edits map */
export function applyReplyOps(cur = {}, ops = [], now = new Date().toISOString()) {
  const out = { ...(cur && typeof cur === 'object' ? cur : {}) }, ids = new Set(REPLIES.map(r => r.id))
  for (const op of (Array.isArray(ops) ? ops : []).slice(0, 40)) {
    const id = String(op?.id || '')
    if (!/^(r_[a-z0-9]{4,16}|[a-z]{2,20})$/.test(id) || (!ids.has(id) && !id.startsWith('r_'))) continue
    if (op.reset) { delete out[id]; continue }
    if (op.remove) { if (ids.has(id)) out[id] = null; else delete out[id]; continue }
    const v = pick(op)
    if (!v.he.trim() && !v.en.trim()) continue
    out[id] = { ...v, at: out[id]?.at || now }
  }
  if (Object.keys(out).filter(k => k.startsWith('r_')).length > 40) throw new Error('יותר מ-40 תבניות משלכם')
  return out
}

// ── titles ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const TITLE_MAX = 100
const shortPlace = f => (f.street ? `${/\d/.test(f.street) ? '' : "רח' "}${f.street}${f.city ? `, ${f.city}` : ''}` : f.neighborhood ? `${f.neighborhood}, ${f.city}` : f.city)
/**
 * Title ideas from the record's facts, each with why it may draw more people. Facebook cuts a title in the feed after ~40 characters, so the first
 * words carry the deal and what it is. Never a fact the record doesn't have.
 */
export function titleIdeas(f = {}, { symbolic = false } = {}) {
  const deal = f.rent ? 'להשכרה' : 'למכירה', place = shortPlace(f), city = f.city, price = symbolic ? 0 : f.price
  const money = price ? `₪${fmt(price)}${f.rent ? ' לחודש' : ''}` : '', rooms = f.rooms ? `${f.rooms} חד'` : '', size = f.size ? `${f.size} מ"ר` : ''
  const feat = [f.balcony && `מרפסת ${f.balcony} מ"ר`, f.garden && `גינה ${f.garden} מ"ר`, f.parking, ...(f.features || [])].filter(Boolean)
  const what = f.what, out = []
  const add = (title, why) => { const t = title.replace(/\s+/g, ' ').replace(/\s*\|\s*$/, '').replace(/,\s*$/, '').trim(); if (t.length >= 12 && t.length <= TITLE_MAX && !out.some(x => x.title === t)) out.push({ title: t, why }) }
  add(`${what} ${deal}${rooms ? ` ${rooms}` : ''} ב${place}`, 'הכתובת המלאה: מי שמחפש ברחוב או בשכונה מזהה מיד.')
  if (rooms || size) add(`${[rooms && `${f.rooms} חדרים`, size].filter(Boolean).join(', ')} ${deal} ב${city}${f.balcony ? ` + מרפסת ${f.balcony} מ"ר` : ''}`, 'המספרים בהתחלה: קונים סורקים חדרים ושטח לפני כל דבר.')
  if (money) add(`${money} | ${what}${rooms ? ` ${rooms}` : ''} ${deal} ב${city}`, 'המחיר בפתיחה: מי שלוחץ כבר יודע את המחיר, והפניות רציניות יותר.')
  if (feat.length >= 2) add(`${what} ${deal} ב${city} עם ${feat[0]} ו${/^\d/.test(feat[1]) ? '-' : ''}${feat[1]}`, 'שני יתרונות אמיתיים מהנכס בכותרת עצמה.')
  if (size && f.kind === 'commercial') add(`${what} ${size} ${deal} ב${place}`, 'בנכס מסחרי השטח הוא הנתון הראשון שמחפשים.')
  if (f.condition) add(`${what} ${f.condition} ${deal} ב${city}${rooms ? `, ${rooms}` : ''}`, 'מצב הנכס בכותרת עונה מראש על שאלה שכולם שואלים.')
  if (f.floor && f.floors && f.kind !== 'house') add(`${deal}: ${what}${rooms ? ` ${rooms}` : ''} בקומה ${f.floor} מתוך ${f.floors}, ${city}`, 'קומה גבוהה או נמוכה חשובה לרבים, וחוסכת שאלות.')
  if (f.entry && !/הסכם|גמיש/.test(f.entry)) add(`${what} ${deal} ב${city}, כניסה ${f.entry}`, 'מועד הכניסה עוזר למי שצריך לעבור בתאריך מסוים.')
  if (f.neighborhood && f.street) add(`${what} ${deal} בשכונת ${f.neighborhood}, ${city}`, 'שם השכונה: הרבה מחפשים לפי שכונה ולא לפי רחוב.')
  if (f.plot || f.dunams) add(`${what} ${deal} ב${city}: ${f.plot ? `${f.plot} מ"ר מגרש` : `${f.dunams} דונם`}`, 'גודל המגרש הוא מה שמחפשים במגרש או בבית פרטי.')
  add(`${deal} ב${city}: ${what}${rooms ? ` ${rooms}` : ''}${size ? `, ${size}` : ''}`, 'העסקה והעיר בשלוש המילים הראשונות, שנראות בכל מקום.')
  return out.slice(0, 8)
}

/** checks for a title before it goes out: too long, no sale / rent word, a number the record doesn't have, a cliché */
export function titleCheck(title, p = {}, f = adFacts(p)) {
  const t = txt(title, 300), out = []
  if (t.length > TITLE_MAX) out.push(`ארוכה מדי (${t.length} תווים, עד ${TITLE_MAX})`)
  if (!(f.rent ? /להשכרה|השכרה|שכירות/ : /למכירה|מכירה/).test(t)) out.push(`לא כתוב "${f.rent ? 'להשכרה' : 'למכירה'}"`)
  if ((f.rent ? /למכירה/ : /להשכרה/).test(t)) out.push(`כתוב "${f.rent ? 'למכירה' : 'להשכרה'}" על נכס ${f.rent ? 'להשכרה' : 'למכירה'}`)
  const nums = numberCheck(t, p).filter(n => n !== '1')
  if (nums.length) out.push(`מספר שלא מופיע בנכס: ${nums.join(', ')}`)
  const cl = clicheCheck(t)
  if (cl.length) out.push(`ביטוי שחוק: ${cl.join(', ')}`)
  return out
}

/** our own ads by clicks a day (Facebook's 14-day number over the days the ad has been up), the titles that worked for us */
export function workedTitles(listings = [], { now = Date.now(), min = 3 } = {}) {
  return listings.filter(l => l && l.kind !== 'personal' && txt(l.title) && l.clicks != null && l.listedAt).map(l => {
    const age = Math.max(1, Math.min(14, Math.round((now - Date.parse(l.listedAt)) / 864e5)))
    return { title: txt(l.title, 200), clicks: Number(l.clicks) || 0, days: age, perDay: Math.round(((Number(l.clicks) || 0) / age) * 10) / 10, pid: l.pid || '', open: l.status === 'active' }
  }).filter(x => x.days >= min).sort((a, b) => b.perDay - a.perDay)
}

/** what Claude is asked for title ideas: the facts, the ad's own numbers and ours, never a fact to invent */
export function titlesPrompt(p, f, { current = '', clicks = null, worked = [] } = {}) {
  const facts = [`עסקה: ${f.rent ? 'השכרה' : 'מכירה'}`, `סוג: ${f.what} (${KIND_HE[f.kind] || ''})`, f.city && `עיר: ${f.city}`, f.neighborhood && `שכונה: ${f.neighborhood}`,
    f.street && `רחוב: ${f.street}`, f.price && `מחיר: ₪${fmt(f.price)}${f.rent ? ' לחודש' : ''}`, f.rooms && `חדרים: ${f.rooms}`, f.size && `שטח בנוי: ${f.size} מ"ר`,
    f.balcony && `מרפסת: ${f.balcony} מ"ר`, f.garden && `גינה: ${f.garden} מ"ר`, f.plot && `מגרש: ${f.plot} מ"ר`, f.floor && `קומה: ${f.floor}${f.floors ? ` מתוך ${f.floors}` : ''}`,
    f.parking && `חניה: ${f.parking}`, f.features?.length && `מאפיינים: ${f.features.join(', ')}`, f.condition && `מצב: ${f.condition}`, f.entry && `כניסה: ${f.entry}`,
    txt(p.description, 900) && `תיאור המשרד: ${txt(p.description, 900)}`].filter(Boolean).join('\n')
  const w = worked.slice(0, 8).map(x => `• "${x.title}": ${x.perDay} לחיצות ביום`).join('\n')
  return `כותרת למודעה במרקטפלייס של פייסבוק, לנכס של משרד תיווך.\n\nהעובדות (רק אלה; אסור להמציא שום פרט או מספר):\n${facts}\n\n` +
    `${current ? `הכותרת הנוכחית: "${current}"${clicks != null ? `, ${clicks} לחיצות ב-14 הימים האחרונים` : ''}. היא לא מביאה מספיק לחיצות.\n\n` : ''}` +
    `${w ? `הכותרות של המודעות שלנו, לפי לחיצות ביום (ממספרי פייסבוק):\n${w}\n\n` : ''}` +
    `כתבו 8 כותרות שונות זו מזו, כל אחת מזווית אחרת (מספרים, מחיר, מיקום, יתרון, קהל, מצב, כניסה). כללים: עד 90 תווים; "${f.rent ? 'להשכרה' : 'למכירה'}" בכל כותרת ולא המילה ההפוכה; ` +
    `המילים החשובות ב-40 התווים הראשונים (פייסבוק חותכת שם); בלי אימוג'י, בלי סימני קריאה, בלי אותיות גדולות באנגלית, בלי מילים כמו "פנינה", "הזדמנות", "חלום", "מושלם"; ` +
    `עברית טבעית של מתווך מנוסה. לכל כותרת: angle (הזווית במילה או שתיים) ו-why (משפט קצר: למה זה ימשוך לחיצות של אנשים רלוונטיים).`
}
export const TITLES_SCHEMA = { type: 'object', additionalProperties: false, required: ['titles'], properties: { titles: { type: 'array', items: {
  type: 'object', additionalProperties: false, required: ['title', 'angle', 'why'], properties: { title: { type: 'string' }, angle: { type: 'string' }, why: { type: 'string' } } } } } }
/** Claude's titles, cleaned and checked against the record */
export function cleanTitles(list, p, f = adFacts(p)) {
  const seen = new Set()
  return (Array.isArray(list) ? list : []).map(x => ({ title: txt(x?.title, 140).replace(/[!]+/g, ''), angle: txt(x?.angle, 30), why: txt(x?.why, 200) }))
    .filter(x => x.title.length >= 10 && !seen.has(x.title) && seen.add(x.title)).slice(0, 10).map(x => ({ ...x, warn: titleCheck(x.title, p, f) }))
}

/** the record's numbers back in a property's shape, for checking a title in the browser (which gets the facts only) */
export const factsToProp = f => ({ price: f.price, rooms: f.rooms, size: f.size, balconySqm: f.balcony, gardenSqm: f.garden, plotSqm: f.plot, dunams: f.dunams,
  floor: f.floor, totalFloors: f.floors, parkingCount: Number(String(f.parking || '').match(/\d+/)?.[0]) || (f.parking ? 1 : 0), street: f.street, entryDate: f.entry,
  condition: f.condition, location: f.city, type: f.what, category: f.rent ? 'rentals' : '', txType: f.rent ? 'rent' : 'sale' })
