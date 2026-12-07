// The property the site gets from an intake submission ("נכסים שנקלטו" → "פרסום באתר"): the seller's answers plus
// the office's overrides, mapped to the property generator's shape. Pure, shared by the API (api/seller-form.js —
// the real publish) and the admin screen (src/SellerSubmissionsTab.jsx — "כך זה ייראה באתר" before approving), so
// what the office approves is exactly what goes live. Tested in lib/intake-property.test.mjs.
import { STEPS, purposeOf, roomsOf, directionsText } from '../src/sellerFormSchema.js'
import { numericId } from './property-store.js'

const now = () => new Date().toISOString()
const num = v => (v === undefined || v === null || v === '' || Number.isNaN(Number(v))) ? null : Number(v)
export const OFFICE_CONTACT = { name: 'אפיק הנחל', phone: '055-981-1814' }

const TYPE_HE = { apartment: 'דירה', garden: 'דירת גן', penthouse: 'פנטהאוז', duplex: 'דופלקס', cottage: 'קוטג׳', house: 'בית פרטי', land: 'מגרש לבנייה', office: 'משרד', commercial: 'נכס מסחרי', other: 'דירה' }
const CATEGORY = (t, rental) => t === 'land' ? 'land' : (t === 'commercial' || t === 'office') ? 'commercial' : rental ? 'rentals' : 'apartments'
// labels must match the wizard's CONDITIONS / VIEWS / DIRECTIONS so a prepared property opens fully selected
const CONDITION_HE = { new: 'חדש מקבלן', secondhand: 'במצב שמור', renovated: 'משופץ', needs: 'דרוש שיפוץ' }
const VIEW_WIZ = { sea: 'ים', park: 'פארק', urban: 'עיר', open: 'טבע', hills: 'טבע', garden: 'טבע', sunset: 'טבע', none: 'ללא' }
// the seller's own answer (d_vacate) — it used to read "לפי הסכם" for every answer but these two
const ENTRY_HE = { immediate: 'מיידית', m3: 'תוך 3 חודשים', m6: 'בעוד 3–6 חודשים', y1: 'בעוד 6–12 חודשים', later: 'בעוד יותר משנה', flexible: 'כניסה גמישה' }
const clean = v => String(v ?? '').replace(/\s+/g, ' ').trim()
const optLabelHe = (id, v) => { const st = STEPS.find(s => s.id === id); const o = st?.opts?.find(x => x.v === v); return o ? o.l : '' }
/**
 * The seller's answer to "publish with the price or without it?" (d_show_price) + the office's decision (overrides.showPrice)
 * → { v: show | hide | advise | '', he, en, short, tone: green | red | amber | mute, show: will the site show a price }
 */
export function pricePublish(answers = {}, overrides = {}) {
  const v = ['show', 'hide', 'advise'].includes(answers.d_show_price) ? answers.d_show_price : ''
  const office = overrides.showPrice
  const show = office !== undefined && office !== null ? !!office : v !== 'hide'
  const T = {
    show: { he: 'המוכר ביקש לפרסם עם המחיר', en: 'The seller asked to publish with the price', short: 'לפרסם עם מחיר', tone: 'green' },
    hide: { he: 'המוכר ביקש לפרסם בלי מחיר ("מחיר בפנייה")', en: 'The seller asked to publish without the price ("price on request")', short: 'בלי מחיר', tone: 'red' },
    advise: { he: 'המוכר עוד לא החליט — מבקש המלצה שלנו על המחיר בפרסום', en: 'The seller has not decided and asks for our advice', short: 'מבקש המלצה', tone: 'amber' },
    '': { he: 'לא נשאל (טופס ישן) — כדאי לברר עם המוכר', en: 'Not asked (an older form): check with the seller', short: 'לא נשאל', tone: 'mute' },
  }[v]
  return { v, ...T, show, decided: office !== undefined && office !== null }
}

export function buildSiteProperty(row, media = { images: [], videos: [] }) {
  const a = row.answers || {}
  const ov = row.overrides || {}
  const addr = a.p_address || {}
  const priv = a.c_privacy || {}
  const typeHe = ov.type || TYPE_HE[a.p_type] || (a.p_type === 'other' ? (a.p_type_other || 'נכס') : 'נכס')
  const rooms = ov.rooms ?? roomsOf(a) ?? ''
  const size = ov.size ?? a.p_area?.built ?? ''
  const pp = pricePublish(a, ov)
  const price = pp.show ? (num(ov.price) ?? num(a.d_ask) ?? 0) : 0   // "without the price" = 0 → the site shows "מחיר בפנייה"
  const showAddress = ov.showAddress !== undefined ? !!ov.showAddress : !!priv.showAddress
  const showPhone = ov.showPhone !== undefined ? !!ov.showPhone : !!priv.publishPhone
  // the seller's marketing answers; a one-word answer ("הכל" to "what do you love most") reads as a typo in the listing
  const marketing = [a.m_pros, a.m_unique, a.m_love, a.m_story].map(clean).filter(t => t && t.split(' ').length >= 2).join('\n\n')
  const has = (arr, v) => Array.isArray(arr) && arr.includes(v)
  const pk = Number(a.f_parking?.parking || 0)
  const rental = purposeOf(a) === 'rental'
  const balconySqm = num(ov.balconySqm) ?? num(a.p_area?.balcony)
  return {
    id: numericId(row.published_property_id) || Date.now(),   // the properties table's key is a BIGINT (lib/property-store.js)
    category: ov.category || CATEGORY(a.p_type, purposeOf(a) === 'rental'),
    title: ov.title || `${typeHe}${rooms ? `, ${rooms} חד׳` : ''}${size ? `, ${size} מ"ר` : ''}${balconySqm ? ` + מרפסת ${balconySqm}` : ''} - ${clean(addr.city)}`.trim(),
    type: typeHe,
    txType: rental ? 'rent' : 'sale',
    purpose: rental ? 'rental' : 'sale',
    location: clean(addr.city),
    street: showAddress ? [clean(addr.street), clean(addr.number)].filter(Boolean).join(' ') : '',
    neighborhood: clean(addr.neighborhood),
    region: ov.region || 'השרון',
    floor: a.p_floor?.floor ?? '',
    totalFloors: a.p_floor?.totalFloors ?? '',
    rooms: rooms,
    bathrooms: a.p_baths?.bathrooms ?? '',
    size: size,
    buildSqm: ov.size ?? a.p_area?.built ?? '',   // the office's correction (e.g. a built area typed with the balcony inside it) wins
    // outdoor areas, each shown in the listing; the balcony also counts at half in the price per m² (lib/price-sqm.js)
    balconySqm: balconySqm ?? '',
    gardenSqm: num(a.p_area?.garden) ?? '',
    roofSqm: num(a.p_area?.roof) ?? '',
    dunams: a.p_area?.plot ? +(Number(a.p_area.plot) / 1000).toFixed(3) : '',
    condition: CONDITION_HE[a.p_state] || '',
    direction: Array.isArray(a.p_directions) && a.p_directions.length ? String(Math.min(4, a.p_directions.length)) : '',
    directionNames: (Array.isArray(a.p_directions) ? a.p_directions : []).map(d => optLabelHe('p_directions', d)).join(', '),
    directionText: a.p_directions_note || directionsText(a.p_directions, 'he'),
    view: (Array.isArray(a.p_view) ? a.p_view : []).map(v => VIEW_WIZ[v]).filter(Boolean).find(v => v !== 'ללא') || (a.p_view?.length ? 'ללא' : ''),
    viewNames: (Array.isArray(a.p_view) ? a.p_view : []).map(v => optLabelHe('p_view', v)).join(', '),
    buildYear: a.p_year || '',
    houseCommittee: a.b_fees?.vaad ? String(a.b_fees.vaad) : '',
    price,
    priceDisplay: price ? `₪${price.toLocaleString('he-IL')}${rental ? ' לחודש' : ''}` : 'מחיר בפנייה',
    priceNegotiable: a.d_flex ? a.d_flex !== 'firm' : false,
    entryDate: rental ? ({ now: 'מיידית', flex: 'כניסה גמישה' }[a.d_timeline] || (a.d_timeline ? 'לפי הסכם' : '')) : (ENTRY_HE[a.d_vacate] || (a.d_vacate ? 'לפי הסכם' : '')),
    description: ov.description || marketing,
    // amenities (same keys the wizard / site cards use)
    parking: pk > 0, parkingCount: pk ? String(pk) : '',
    coveredParking: has(a.f_parking_type, 'covered') || has(a.f_parking_type, 'underground'),
    balcony: !!num(a.p_area?.balcony) || has(a.f_rooms, 'balcony'),
    elevator: !!a.f_elevator && a.f_elevator !== 'no',
    storage: a.f_storage === 'yes',
    pool: has(a.f_rooms, 'pool') || has(a.b_amenities, 'pool'),
    garden: !!num(a.p_area?.garden) || has(a.f_rooms, 'garden'),
    safeRoom: a.f_mamad === 'yes',
    airCon: !!a.f_climate && a.f_climate !== 'none',
    furnished: ['partial', 'full'].includes(a.f_furniture),
    renovated: a.k_renovated === 'yes' || a.p_state === 'renovated',
    accessible: has(a.f_systems, 'accessible') || has(a.b_amenities, 'accessible'),
    solarBoiler: has(a.f_water, 'solar'),
    boiler: has(a.f_water, 'electric'),
    bars: has(a.f_systems, 'bars'),
    doorman: has(a.b_amenities, 'guard'),
    unit: has(a.f_rooms, 'unit'),
    images: media.images,
    videos: media.videos,
    videoUrl: media.videos[0]?.url || '',
    // the site card / wizard always has a contact: the owner when they allowed it, otherwise the office
    contactName: showPhone && a.c_name ? a.c_name : OFFICE_CONTACT.name,
    contactPhone: showPhone && a.c_phone ? a.c_phone : OFFICE_CONTACT.phone,
    status: rental ? 'להשכרה' : 'בשיווק',
    published: true,
    source: 'intake',
    intakeRef: row.ref,
    intakeId: row.id,
    createdAt: row.published_at || now(),
    updatedAt: now(),
  }
}

// Never on the site, whatever the office approves: the seller's floor price and internal numbers, the office's
// notes, the legal answers and every document.
export const NEVER_PUBLISHED = [
  { he: 'מחיר מינימום ומחירים פנימיים', en: 'Minimum and internal prices' },
  { he: 'הערות פנימיות של המשרד', en: "The office's internal notes" },
  { he: 'המידע המשפטי (טאבו, משכנתא, היתרים)', en: 'Legal details (Tabu, mortgage, permits)' },
  { he: 'מסמכים ותוכניות', en: 'Documents and plans' },
]

// What the office should look at before approving. `level`: 'stop' blocks publishing, 'warn' asks for a second look.
export function publishChecks(row, prop) {
  const out = []
  const a = (row && row.answers) || {}
  if (!row || !row.submitted_at) out.push({ id: 'draft', level: 'stop', he: 'הטופס עוד לא נשלח על ידי המוכר', en: 'The seller has not sent the form yet' })
  if (!prop.location) out.push({ id: 'city', level: 'stop', he: 'חסרה עיר: בלי עיר הנכס לא יופיע בחיפוש באתר', en: 'No city: the property would not show in the site search' })
  if (!String(prop.title || '').trim()) out.push({ id: 'title', level: 'stop', he: 'חסרה כותרת', en: 'No title' })
  if (!prop.images || !prop.images.length) out.push({ id: 'photos', level: 'warn', he: 'אין תמונות: הנכס יופיע באתר בלי תמונה', en: 'No photos: the property will show without a picture' })
  else if (prop.images.length < 3) out.push({ id: 'few', level: 'warn', he: `רק ${prop.images.length} תמונות: מומלץ לפחות 5`, en: `Only ${prop.images.length} photos: 5 or more recommended` })
  const pp = pricePublish(a, (row && row.overrides) || {})
  if (pp.v === 'hide' && prop.price) out.push({ id: 'price-against', level: 'warn', he: 'המוכר ביקש לפרסם בלי מחיר, אבל באתר יופיע מחיר', en: 'The seller asked for no price, but the site will show one' })
  else if (pp.v === 'advise' && !pp.decided) out.push({ id: 'price-advise', level: 'warn', he: 'המוכר מבקש המלצה: החליטו אם לפרסם עם מחיר או בלי', en: 'The seller asks for advice: decide whether to show the price' })
  else if (!prop.price && pp.v !== 'hide') out.push({ id: 'price', level: 'warn', he: 'אין מחיר: באתר יופיע "מחיר בפנייה"', en: 'No price: the site will show "price on request"' })
  if (!String(prop.description || '').trim()) out.push({ id: 'desc', level: 'warn', he: 'אין תיאור לנכס', en: 'No description' })
  else if (String(prop.description).trim().length < 80) out.push({ id: 'short', level: 'warn', he: 'התיאור קצר מאוד', en: 'The description is very short' })
  if (row && row.submitted_at && !row.owner_verified_at) out.push({ id: 'owner', level: 'warn', he: 'הבעלים עוד לא אישרו את הפרטים בדף הסיכום', en: 'The owner has not verified the details yet' })
  if (a.m_hide) out.push({ id: 'hide', level: 'warn', he: `המוכר ביקש לא לפרסם: ${String(a.m_hide).slice(0, 120)}`, en: `The seller asked not to publish: ${String(a.m_hide).slice(0, 120)}` })
  return out
}
export const canPublishNow = checks => !checks.some(c => c.level === 'stop')
