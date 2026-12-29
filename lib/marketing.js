// Marketing & Distribution Center — the rules (2026-12-06 — the office: "turn everything we got about a property into
// ready content for every platform, written like a copywriter, not like AI; one click to copy / publish"). Pure, shared by the
// server (lib/marketing-server.js) and the screen (src/MarketingCenter.jsx); tested in lib/marketing.test.mjs.
//
// Facts come ONLY from the property record (factSheet): the model is told to use nothing else, and every number it writes is
// checked against the record afterwards (numberCheck) — a number that isn't in the record is shown as a warning, never hidden.
// Nothing is published without a person pressing the button; a platform without an approved API is marked "manual" and gets a
// copy-ready package instead (we never pretend something was posted).

export const OFFICE = { name: 'אפיק הנחל', phone: '055-981-1814', whatsapp: '972559811814', site: 'https://www.afikhanahal.co.il' }

// mode: api = we can publish from here (when the connection allows it) · native = the site itself · manual = copy + open
export const PLATFORMS = [
  { id: 'fb_market', he: 'Facebook Marketplace', short: 'Marketplace', icon: 'facebook', mode: 'manual', open: 'https://www.facebook.com/marketplace/create/rental',
    why: 'Meta לא מאפשרת לפרסם מודעות נדל"ן ל-Marketplace דרך API ציבורי. מכינים כאן את כל השדות, מעתיקים ומדביקים בטופס של פייסבוק.' },
  { id: 'fb_page', he: 'עמוד הפייסבוק', short: 'Facebook', icon: 'facebook', mode: 'api', open: 'https://business.facebook.com/latest/composer' },
  { id: 'instagram', he: 'Instagram', short: 'Instagram', icon: 'instagram', mode: 'api', open: 'https://business.facebook.com/latest/composer' },
  { id: 'yad2', he: 'יד2', short: 'יד2', icon: 'home', mode: 'manual', open: 'https://www.yad2.co.il/realestate/publish',
    why: 'ליד2 אין API ציבורי לפרסום מודעות. השדות מוכנים לפי הטופס של יד2: מעתיקים שדה אחרי שדה, או הכל יחד.' },
  { id: 'site', he: 'אתר אפיק הנחל', short: 'האתר', icon: 'globe', mode: 'native' },
  { id: 'whatsapp', he: 'WhatsApp', short: 'WhatsApp', icon: 'whatsapp', mode: 'api' },
  { id: 'gbp', he: 'Google Business Profile', short: 'Google', icon: 'google', mode: 'manual', open: 'https://business.google.com/',
    why: 'פרסום פוסט ב-Google Business Profile דרך API דורש אישור גישה מ-Google לחשבון העסקי (עוד לא קיים). בינתיים: מעתיקים ומפרסמים מהפרופיל.' },
]
export const PLATFORM_IDS = PLATFORMS.map(p => p.id)
export const platformOf = id => PLATFORMS.find(p => p.id === id) || null

export const STATUS = {
  none: { he: 'עוד לא נוצר', tone: 'mute' },
  generating: { he: 'נוצר עכשיו…', tone: 'brand' },
  draft: { he: 'טיוטה מוכנה', tone: 'brand' },
  approved: { he: 'מאושר, ממתין לפרסום', tone: 'amber' },
  published: { he: 'פורסם', tone: 'green' },
  failed: { he: 'הפרסום נכשל', tone: 'red' },
  manual: { he: 'מוכן, דורש פרסום ידני', tone: 'amber' },
}

// ── the property, as facts ───────────────────────────────────────────────────────────────────────────────────────────
const num = v => { const n = Number(String(v ?? '').replace(/[^\d.]/g, '')); return Number.isFinite(n) && n > 0 ? n : 0 }
const txt = v => String(v ?? '').replace(/\s+/g, ' ').trim()
const fmt = n => Number(n).toLocaleString('he-IL')
export const AMENITY_HE = {
  elevator: 'מעלית', parking: 'חניה', storage: 'מחסן', safeRoom: 'ממ"ד', balcony: 'מרפסת', roofTerrace: 'מרפסת גג', pool: 'בריכה',
  airCon: 'מיזוג', solarBoiler: 'דוד שמש', bars: 'סורגים', unit: 'יחידת דיור', furnished: 'מרוהטת', renovated: 'משופצת', doorman: 'שומר / לובי מאויש',
  masterBedroom: 'יחידת הורים', gardenPrivate: 'גינה פרטית', jacuzzi: "ג'קוזי", gym: 'חדר כושר', laundryRoom: 'חדר כביסה', lobby: 'לובי',
  naturalGas: 'גז טבעי', evCharging: 'עמדת טעינה לרכב חשמלי', undergroundParking: 'חניון תת-קרקעי', sharedGarden: 'גינה משותפת', security24: 'אבטחה 24/7',
  accessible: 'נגישות', kitchenette: 'מטבחון', conferenceRoom: 'חדר ישיבות', separateEntrance: 'כניסה נפרדת', freightElevator: 'מעלית משא',
  mamak: 'ממ"ק', generator: 'גנרטור', yard: 'חצר', truckEntry: 'כניסה למשאיות',
}
const isRent = p => p.category === 'rentals' || /השכר|rent/i.test(`${p.txType || ''} ${p.dealType || ''}`)

// ── sale or rent, said in so many words (2026-12-08 — the office: "the content must make clear whether it's for sale or for rent,
// so we don't get unclear questions later"): the opening of every text names the deal, and never the other one ──────────────
export const dealOf = (p = {}) => (isRent(p) ? 'rent' : 'sale')
export const DEAL_HE = { sale: 'למכירה', rent: 'להשכרה' }
const DEAL_SAYS = { sale: /למכירה|מכירה|נמכר|מוכרים|for sale/i, rent: /להשכרה|השכרה|לשכירות|שכירות|משכירים|for rent/i }
const DEAL_WRONG = { sale: /להשכרה|for rent/gi, rent: /למכירה|for sale/gi }
/** the first lines a reader sees (two non-empty lines, ≤ 240 characters) */
const opening = t => String(t || '').split('\n').map(x => x.trim()).filter(Boolean).slice(0, 2).join(' ').slice(0, 240)
/** one text: does its opening name the deal, and does it name the other one anywhere */
export function dealText(text, p = {}, { anywhere = false } = {}) {
  const deal = dealOf(p), t = String(text || '')
  const wrong = [...new Set((t.match(DEAL_WRONG[deal]) || []).map(w => w.trim()))]
  return { deal, he: DEAL_HE[deal], ok: !t.trim() || DEAL_SAYS[deal].test(anywhere ? t : opening(t)), wrong }
}
/** the parts of a platform's content a reader meets first — each must say the deal (Yad2 has its own deal field) */
function dealParts(platform, c = {}) {
  const j = (...a) => a.filter(x => x != null && x !== '').join('\n')
  switch (platform) {
    case 'fb_market': return [{ key: 'title', he: 'המודעה', text: j(c.title, c.description) }]
    case 'fb_page': return (c.versions || []).map((v, i) => ({ key: `v${i}`, i, he: `גרסה "${FB_STYLE_HE[v.style] || i + 1}"`, text: j(v.hook, v.body) }))
    case 'instagram': return [
      ...(c.feed ? [{ key: 'feed', he: 'הפוסט', text: j(c.feed.hook, c.feed.caption) }] : []),
      ...(c.reel ? [{ key: 'reel', he: 'הריל', text: j(c.reel.hook, ...(c.reel.onScreen || []), c.reel.caption), anywhere: true }] : []),
      ...((c.stories || []).length ? [{ key: 'stories', he: 'הסטוריז', text: j(...c.stories.map(x => x.text)), anywhere: true }] : []),
    ]
    case 'site': return [{ key: 'site', he: 'עמוד הנכס', text: j(c.headline, c.lead) }]
    case 'whatsapp': return (c.messages || []).filter(m => ['new', 'seeker', 'clients'].includes(m.kind) && String(m.text || '').trim()).map(m => ({ key: m.kind, he: `הודעת "${WA_KIND_HE[m.kind]}"`, text: m.text, anywhere: true }))
    case 'gbp': return [{ key: 'gbp', he: 'הפוסט', text: j(c.title, c.text) }]
    default: return []
  }
}
/** a platform's content: which parts don't say the deal up front, and the other deal's words anywhere */
export function dealCheck(platform, c = {}, p = {}) {
  const deal = dealOf(p)
  const missing = dealParts(platform, c || {}).filter(x => !dealText(x.text, p, { anywhere: x.anywhere }).ok).map(x => x.he)
  const wrong = dealText(allText(platform, c || {}), p).wrong
  return { deal, he: DEAL_HE[deal], missing, wrong, ok: !missing.length && !wrong.length }
}
/** the quick fix: "למכירה" / "להשכרה" put at the start of every part that doesn't say it (no AI) */
export function addDeal(platform, c = {}, p = {}) {
  const deal = dealOf(p), he = DEAL_HE[deal]
  const says = (t, any) => dealText(t, p, { anywhere: any }).ok
  const pre = t => { const x = String(t || '').trim(); return x ? `${he}: ${x}` : he }
  const n = { ...(c || {}) }
  switch (platform) {
    case 'fb_market': if (!says([n.title, n.description].join('\n'))) n.title = `${he} · ${String(n.title || '').trim()}`.slice(0, 100); break
    case 'fb_page': n.versions = (n.versions || []).map(v => says([v.hook, v.body].join('\n')) ? v : { ...v, hook: pre(v.hook) }); break
    case 'instagram':
      if (n.feed && !says([n.feed.hook, n.feed.caption].join('\n'))) n.feed = { ...n.feed, hook: pre(n.feed.hook) }
      if (n.reel && !says([n.reel.hook, ...(n.reel.onScreen || []), n.reel.caption].join('\n'), true)) n.reel = { ...n.reel, onScreen: [he, ...(n.reel.onScreen || [])] }
      if ((n.stories || []).length && !says(n.stories.map(x => x.text).join('\n'), true)) n.stories = n.stories.map((x, i) => i ? x : { ...x, text: pre(x.text) })
      break
    case 'site': if (!says([n.headline, n.lead].join('\n'))) n.headline = pre(n.headline); break
    case 'gbp': if (!says([n.title, n.text].join('\n'))) n.title = pre(n.title).slice(0, 70); break
    case 'whatsapp': n.messages = (n.messages || []).map(m => !['new', 'seeker', 'clients'].includes(m.kind) || !String(m.text || '').trim() || says(m.text, true) ? m : (() => {
      const lines = String(m.text).split('\n'); const k = /^(היי|שלום)(?![א-ת])/.test(lines[0].trim()) && lines.length > 1 ? 1 : 0
      lines[k] = pre(lines[k]); return { ...m, text: lines.join('\n') }
    })()); break
  }
  return n
}

/** what kind of property this is — the content changes with it */
export function propertyKind(p = {}) {
  const t = `${p.type || ''} ${p.title || ''} ${p.condition || ''} ${p.status || ''} ${p.description || ''}`
  // a house "על מגרש 380 מ"ר" is a house: the title says land only when the type isn't a home or a business
  const built = /בית|דירה|דירת|משפחתי|קוטג|וילה|פנטהאוז|דופלקס|משרד|חנות|מחסן/.test(p.type || '')
  if (p.category === 'land' || /מגרש|קרקע|נחלה|דונם/.test(`${p.type || ''} ${built ? '' : p.title || ''}`)) return 'land'
  if (/קבוצת רכישה/.test(t)) return 'group'
  if (/לפני היתר|טרם היתר|ללא היתר/.test(t)) return 'prepermit'
  if (p.category === 'projects' || /בבנייה|בבניה|פרויקט/.test(`${p.type || ''} ${p.title || ''}`)) return 'project'
  if (p.category === 'commercial' || /משרד|חנות|מסחר|תעשי|מחסן לוגיסט/.test(p.type || '')) return 'commercial'
  if (/פנטהאוז|פנטהאוס|penthouse/i.test(t)) return 'penthouse'
  if (/דירת גן/.test(t)) return 'garden'
  if (/בית פרטי|וילה|קוטג|דו משפחתי|דו-משפחתי|חד משפחתי/.test(t)) return 'house'
  if (/חדש מקבלן|מקבלן/.test(t)) return 'new'
  return 'resale'
}
export const KIND_HE = { land: 'מגרש / קרקע', group: 'קבוצת רכישה', prepermit: 'פרויקט לפני היתר', project: 'פרויקט בבנייה', commercial: 'נכס מסחרי',
  penthouse: 'פנטהאוז', garden: 'דירת גן', house: 'בית פרטי', new: 'דירה חדשה מקבלן', resale: 'דירה יד שנייה' }

/** every fact the record has, labelled in Hebrew, plus what's missing for good marketing */
export function factSheet(p = {}, { origin = OFFICE.site } = {}) {
  const rows = []
  const add = (key, label, value) => { if (value !== '' && value != null && value !== 0 && value !== false) rows.push({ key, label, value: String(value) }) }
  const rent = isRent(p)
  add('deal', 'סוג עסקה', rent ? 'השכרה' : 'מכירה')
  add('kind', 'סוג הנכס (לפי הנתונים)', KIND_HE[propertyKind(p)])
  add('type', 'סוג נכס', txt(p.type))
  add('city', 'עיר', txt(p.location || p.city))
  add('neighborhood', 'שכונה', txt(p.neighborhood))
  add('street', 'רחוב', p.hideAddress ? '' : txt(p.street))
  add('region', 'אזור', txt(p.region))
  const price = num(p.price)
  add('price', rent ? 'שכר דירה לחודש' : 'מחיר', price ? `₪${fmt(price)}` : '')
  if (!price && /בפנייה/.test(p.priceDisplay || '')) add('price', 'מחיר', 'מחיר בפנייה')
  add('rooms', 'חדרים', num(p.rooms) || '')
  add('size', 'שטח בנוי (מ"ר, בלי המרפסת)', num(p.size) || num(p.buildSqm) || '')
  add('balconySqm', 'מרפסת (מ"ר)', num(p.balconySqm) || '')
  add('gardenSqm', 'גינה (מ"ר)', num(p.gardenSqm) || '')
  add('roofSqm', 'גג (מ"ר)', num(p.roofSqm) || '')
  add('plotSqm', 'שטח מגרש (מ"ר)', num(p.plotSqm) || '')
  add('dunams', 'דונם', num(p.dunams) || '')
  add('floor', 'קומה', txt(p.floor))
  add('totalFloors', 'מתוך קומות', txt(p.totalFloors))
  add('bathrooms', 'חדרי רחצה', num(p.bathrooms) || '')
  add('parkingCount', 'חניות', num(p.parkingCount) || (p.parking ? 'יש חניה' : ''))
  add('condition', 'מצב הנכס', txt(p.condition))
  add('entryDate', 'כניסה', txt(p.entryDate))
  add('direction', 'כיווני אוויר', Array.isArray(p.direction) ? p.direction.join(', ') : txt(p.direction))
  add('view', 'נוף', txt(p.view))
  const amen = Object.keys(AMENITY_HE).filter(k => p[k] === true).map(k => AMENITY_HE[k])
  add('amenities', 'מאפיינים', amen.join(', '))
  add('exclusive', 'בלעדיות', p.exclusive ? 'בבלעדיות של אפיק הנחל' : '')
  add('gush', 'גוש / חלקה', p.gush ? `${p.gush}${p.helka ? ` / ${p.helka}` : ''}` : '')
  add('description', 'תיאור שהמשרד כתב', txt(p.description).slice(0, 2500))
  const images = (Array.isArray(p.images) ? p.images : []).filter(u => typeof u === 'string' && /^https?:/.test(u))
  const videos = (Array.isArray(p.videos) ? p.videos : []).map(v => (typeof v === 'string' ? v : v?.url)).filter(Boolean)
  const link = p.id != null ? `${origin}/p/${p.id}` : ''
  const missing = []
  if (!price && !/בפנייה/.test(p.priceDisplay || '')) missing.push('מחיר')
  if (!txt(p.location || p.city)) missing.push('עיר')
  if (!['land', 'commercial'].includes(propertyKind(p)) && !num(p.rooms)) missing.push('מספר חדרים')
  if (!num(p.size) && !num(p.buildSqm) && !num(p.plotSqm) && !num(p.dunams)) missing.push('שטח')
  if (images.length < 5) missing.push(images.length ? `עוד תמונות (יש ${images.length})` : 'תמונות')
  if (!['land'].includes(propertyKind(p)) && !txt(p.floor) && !/בית|וילה|קוטג/.test(p.type || '')) missing.push('קומה')
  if (txt(p.description).length < 80) missing.push('תיאור של המשרד (פרטים שרק אתם יודעים: מצב, שיפוץ, שכנים, אור)')
  return { rows, missing, kind: propertyKind(p), rent, link, images, videos, price, title: txt(p.title), published: p.published !== false }
}
export const factsText = sheet => sheet.rows.map(r => `• ${r.label}: ${r.value}`).join('\n')

// ── the copywriter ──────────────────────────────────────────────────────────────────────────────────────────────────
// Phrases that make a text read as written by AI (or by a tired broker) — never used, and flagged if they slip in.
export const CLICHES = ['פנינה', 'הזדמנות של פעם בחיים', 'הזדמנות שלא חוזרת', 'הזדמנות נדירה', 'עוצר נשימה', 'עוצרת נשימה', 'מרהיב', 'מרהיבה',
  'חלום', 'מושלם', 'מושלמת', 'יהלום', 'אל תפספסו', 'לא תאמינו', 'יוקרה ללא פשרות', 'בלב הכל', 'מיקום מנצח', 'שילוב מנצח', 'גלו את', 'חוויית מגורים',
  'מעוצב בקפידה', 'מעוצבת בקפידה', 'בין אם', 'אינו רק', 'זה לא רק', 'בעולם של', 'מציאה', 'מחכה לכם', 'מחכה רק לכם', 'השקעה בטוחה', 'ללא תחרות']
export function clicheCheck(text, avoid = []) {
  const t = String(text || '')
  return [...new Set([...CLICHES, ...(avoid || []).map(txt).filter(Boolean)].filter(w => t.includes(w)))]
}

/** numbers in the text that are not in the record (a guard against invented facts) → [strings] */
export function numberCheck(text, p = {}) {
  const allowed = new Set()
  const addNum = v => { const n = num(v); if (n) { allowed.add(String(n)); allowed.add(String(Math.round(n))) } }
  for (const k of ['price', 'rooms', 'size', 'buildSqm', 'balconySqm', 'gardenSqm', 'roofSqm', 'plotSqm', 'dunams', 'floor', 'totalFloors', 'bathrooms', 'parkingCount', 'balconies', 'gush', 'helka', 'id']) addNum(p[k])
  const price = num(p.price)
  if (price >= 1e6) { allowed.add(String(price / 1e6)); allowed.add((price / 1e6).toFixed(1).replace(/\.0$/, '')); allowed.add((price / 1e6).toFixed(2).replace(/0$/, '').replace(/\.$/, '')) }
  if (price >= 1e3 && price < 1e6) allowed.add(String(price / 1e3))
  const own = `${p.description || ''} ${p.title || ''} ${p.entryDate || ''} ${p.street || ''} ${p.condition || ''} ${p.view || ''} ${OFFICE.phone} ${OFFICE.whatsapp}`
  for (const m of own.matchAll(/\d+(?:[.,]\d+)*/g)) { allowed.add(m[0].replace(/,/g, '')); addNum(m[0]) }
  // every number of the fact sheet the writer was given (a plot in dunams also reads in m², the floors line, the entry date…)
  let rows = []
  try { rows = factSheet(p).rows || [] } catch { rows = [] }
  for (const r of rows) for (const m of String(r.value ?? '').matchAll(/\d+(?:[.,]\d+)*/g)) { allowed.add(m[0].replace(/,/g, '')); addNum(m[0]) }
  const dn = num(p.dunams); if (dn) { allowed.add(String(Math.round(dn * 1000))) }
  // the entry date is kept as 2026-09-20 and written for a reader as 20.09.2026 / 20.9.26 / 09.2026: the same date, not an invented number
  const iso = String(p.entryDate || '').match(/^(\d{4})-(\d{2})(?:-(\d{2}))?/)
  if (iso) for (const y of [iso[1], iso[1].slice(2)]) for (const m of [iso[2], String(Number(iso[2]))]) for (const d of iso[3] ? [iso[3], String(Number(iso[3])), ''] : ['']) allowed.add([d, m, y].filter(Boolean).join('.'))
  const out = []
  for (const m of String(text || '').matchAll(/\d+(?:[.,]\d+)*/g)) {
    const raw = m[0], plain = raw.replace(/,/g, '')
    if (Number(plain) <= 2 && !/[.,]/.test(raw)) continue          // "1", "2" — ordinal / counting words
    if (allowed.has(plain) || allowed.has(String(Number(plain)))) continue
    if (/^05\d|^972/.test(plain)) continue
    out.push(raw)
  }
  return [...new Set(out)]
}

const STYLE_HE = { warm: 'חם ואישי', pro: 'מקצועי וענייני', luxury: 'יוקרתי ומאופק', energetic: 'אנרגטי וישיר' }
const AUDIENCE_HE = { families: 'משפחות', investors: 'משקיעים', young: 'זוגות צעירים', upgraders: 'משפרי דיור', builders: 'בונים לעצמם / יזמים', business: 'עסקים' }
export const DEFAULT_SETTINGS = { style: 'pro', audience: '', luxury: 2, message: '', highlights: '', cta: '', avoid: '', showPrice: '' }
export function cleanSettings(s = {}) {
  const o = { ...DEFAULT_SETTINGS }
  if (STYLE_HE[s.style]) o.style = s.style
  if (AUDIENCE_HE[s.audience]) o.audience = s.audience
  const l = Number(s.luxury); if (l >= 1 && l <= 3) o.luxury = l
  for (const k of ['message', 'highlights', 'cta', 'avoid']) o[k] = txt(s[k]).slice(0, 400)
  o.showPrice = s.showPrice === 'show' || s.showPrice === 'hide' ? s.showPrice : ''
  return o
}

// ── with the price or without it (2026-12-06 — the office: "a toggle in publishing and in the agent: the ad with the price or
// without it, chosen before publishing") ─────────────────────────────────────────────────────────────────────────────
// `settings.showPrice` = 'show' | 'hide' | '' (not chosen yet). The record's price may be 0 because the site hides it — the real
// price is then kept privately (`mkt:<id>:price`) and comes back as `p._realPrice`.
export const PRICE_CHOICES = [['show', 'עם מחיר'], ['hide', 'בלי מחיר ("מחיר בפנייה")']]
const priceOf = v => { const n = num(v); return n >= 100 ? n : 0 }   // ₪0 / ₪1 = a placeholder, not a price
export const realPrice = (p = {}) => priceOf(p.price) || priceOf(p._realPrice)
/** the mode in force: the office's choice, else what the record suggests (no price at all → without) */
export function priceMode(settings = {}, p = {}) {
  const v = settings?.showPrice
  if (v === 'hide') return 'hide'
  if (v === 'show') return realPrice(p) ? 'show' : 'hide'
  return realPrice(p) ? 'show' : 'hide'
}
/** what the office has to know about the choice → { mode, chosen, real, suggested, canShow } */
export function priceInfo(settings = {}, p = {}) {
  const real = realPrice(p)
  const chosen = settings?.showPrice === 'show' || settings?.showPrice === 'hide' ? settings.showPrice : ''
  return { mode: priceMode(settings, p), chosen, real, suggested: real ? 'show' : 'hide', canShow: !!real }
}
/** the property as it is advertised: without the price → no price anywhere, "מחיר בפנייה" instead */
export function asAdvertised(p = {}, mode = 'show') {
  if (mode === 'hide') return { ...p, price: 0, priceDisplay: 'מחיר בפנייה', pricePerSqm: 0, pricePerMeter: 0 }
  const real = realPrice(p)
  return real && !num(p.price) ? { ...p, price: real, priceDisplay: '' } : p
}
/** the property's price written in a text that should not carry it → the forms found */
export function priceLeak(text, p = {}) {
  const price = realPrice(p)
  if (!price) return []
  const forms = new Set([String(price)])
  if (price >= 1e6) { forms.add(String(price / 1e6)); forms.add((price / 1e6).toFixed(1).replace(/\.0$/, '')); forms.add((price / 1e6).toFixed(2).replace(/0$/, '').replace(/\.$/, '')) }
  if (price >= 1e3 && price < 1e6) forms.add(String(price / 1e3))
  const out = []
  for (const m of String(text || '').matchAll(/\d+(?:[.,]\d+)*/g)) {
    const plain = m[0].replace(/,/g, '')
    if (Number(plain) < 10 && !/\./.test(plain)) continue
    if (forms.has(plain) || forms.has(String(Number(plain)))) out.push(m[0])
  }
  return [...new Set(out)]
}

export const STYLE_OPTIONS = Object.entries(STYLE_HE)
export const AUDIENCE_OPTIONS = Object.entries(AUDIENCE_HE)

export const SYSTEM = `אתם קופירייטר בכיר לנדל"ן בישראל, שכותב בשביל משרד התיווך "אפיק הנחל" (השרון והמרכז). הטקסטים שלכם נקראים כאילו איש מקצוע ותיק כתב אותם ביד: ענייניים, חדים, עם קצב, בעברית טבעית של היום.

עובדות:
- משתמשים רק בעובדות שמופיעות ברשימת הנתונים. אסור להוסיף שום דבר שלא כתוב שם: לא מרחקים, לא בתי ספר, לא נוף, לא "קרוב לכל", לא שיפוץ, לא אור, לא שקט, לא תשואה, לא "ביקוש גבוה".
- כל מספר בטקסט חייב להופיע ברשימה. אין מספר? לא כותבים אותו.
- אם חסר משהו חשוב, פשוט לא מזכירים אותו. לא ממציאים ולא מנחשים.
- את "התיאור שהמשרד כתב" אפשר לנסח מחדש, לקצר ולחדד, בלי להוסיף עליו.

סוג העסקה:
- כבר בשורה הראשונה (הכותרת / שורת הפתיחה) של כל טקסט כתוב במפורש אם הנכס "למכירה" או "להשכרה", לפי "סוג עסקה" ברשימה. הקורא לא צריך לנחש.
- לא כותבים את סוג העסקה השני בשום מקום, גם לא בהאשטגים (#דירהלמכירה בנכס להשכרה זו טעות).
- בנכס להשכרה המחיר הוא שכירות חודשית ("₪8,500 לחודש"); בנכס למכירה מחיר מכירה.

סגנון:
- פותחים בפרט הכי חזק של הנכס הספציפי הזה (מה שבאמת מבדל אותו), לא במשפט כללי.
- משפטים קצרים. פעלים. פרטים מוחשיים במקום תארים.
- בלי קלישאות ובלי ביטויים של מודעות AI: ${CLICHES.join(', ')}.
- בלי שאלות רטוריות בפתיחה, בלי "לא רק... אלא גם", בלי שלושה תארים ברצף, בלי סימני קריאה כפולים.
- בלי מקפים ארוכים (—). פסיק או נקודה.
- פונים ברבים ("לכם", "תוכלו") או ניטרלי. לא בגוף יחיד.
- אימוג'י רק איפה שמבקשים, במשורה (עד 3 בפוסט, אף אחד במודעות יד2 / אתר / Marketplace).
- כל פלטפורמה בקול שלה: Marketplace ויד2 תכליתיים וקצרים; פייסבוק משפחתי וזורם; אינסטגרם קצבי וויזואלי; האתר מלא ומדויק; וואטסאפ אישי וקצר; גוגל עובדתי.
- מחיר כתוב "₪4,400,000" או "4.4 מיליון ₪" (רק אם קיים ברשימה). אם המחיר "בפנייה", כותבים "מחיר בפנייה".
- הנעה לפעולה אחת, ברורה, עם הטלפון של המשרד או הקישור.`

const PLATFORM_BRIEF = {
  fb_market: 'מודעה ל-Facebook Marketplace (קטגוריית נכסים). כותרת עד 90 תווים: "למכירה" / "להשכרה", סוג הנכס, חדרים, עיר והפרט הכי חזק. תיאור 400–700 תווים בשורות קצרות: מה יש בנכס, מספרים מהרשימה, מצב, כניסה, ולסיום "לפרטים ותיאום: אפיק הנחל, <טלפון>". בלי אימוג\'י, בלי האשטגים.',
  fb_page: 'שלוש גרסאות לפוסט בעמוד הפייסבוק של המשרד: direct (שיווקית ישירה), luxury (יוקרתית ומעוררת עניין, מאופקת), info (אינפורמטיבית ומקצועית). לכל גרסה: hook (שורת פתיחה חזקה, עד 90 תווים), body (2–4 פסקאות קצרות), highlights (3–5 יתרונות קצרים, רק מהרשימה), cta (שורה אחת), hashtags (4–7, בעברית ובאנגלית, של עיר/סוג נכס, בלי #נדלן_חלומות).',
  instagram: 'תוכן לאינסטגרם: feed { hook (שורה ראשונה שעוצרת גלילה, עד 70 תווים), caption (פסקאות קצרות, שורות רווח, עד 3 אימוג\'י), hashtags (8–15) }; reel { idea (רעיון הצילום במשפט), hook (משפט פתיחה של 2 שניות), voiceover (תסריט קריינות קצר, 20–35 שניות), onScreen (4–7 טקסטים קצרים לאורך הסרטון), caption, hashtags (6–12) }; stories (3–5 שקופיות: text עד 60 תווים, photo — איזו תמונה מתאימה: חוץ / סלון / מטבח / מרפסת / נוף / תוכנית / כללי).',
  yad2: 'מודעה ליד2: title (כותרת קצרה עד 40 תווים, מה שמבדל את הנכס) ו-description (תיאור חופשי 300–450 תווים, ענייני, בלי לחזור על השדות המובנים כמו חדרים/קומה/מחיר אלא אם זה חיוני, בלי אימוג\'י, בלי טלפון).',
  site: 'עמוד הנכס באתר: headline (כותרת שיווקית עד 70 תווים), lead (פסקת פתיחה של 2 משפטים), description (תיאור מלא 600–1100 תווים בפסקאות), highlights (4–6 נקודות קצרות, רק מהרשימה), seoTitle (עד 60 תווים: סוג נכס, "למכירה" / "להשכרה", חדרים, עיר), seoDescription (עד 155 תווים).',
  whatsapp: 'שש הודעות וואטסאפ קצרות (עד 5 שורות כל אחת, אישיות, בלי חתימת "צוות"): new (הצגת נכס חדש לרשימת תפוצה), seeker (ללקוח שמחפש בדיוק נכס כזה — פותחים ב"היי {name}"), clients (ללקוחות קיימים של המשרד), followup (מעקב אחרי מי שקיבל את הנכס), visit (הזמנה לתיאום ביקור עם שתי אפשרויות זמן כלליות: "מחר אחה"צ או ביום ראשון בבוקר"), price (עדכון מחיר — רק אם יש מחיר; אחרת השאירו ריק). בכל הודעה הקישור לעמוד הנכס {link} כשמתאים. אימוג\'י אחד לכל היותר.',
  gbp: 'פוסט עדכון ל-Google Business Profile: title (עד 58 תווים), text (עד 750 תווים, עובדתי, בלי האשטגים, בלי טלפון בגוף הטקסט — יש כפתור), cta: LEARN_MORE או CALL.',
}

const S = (props, req) => ({ type: 'object', additionalProperties: false, required: req || Object.keys(props), properties: props })
const str = { type: 'string' }, arr = { type: 'array', items: { type: 'string' } }
export const SCHEMAS = {
  fb_market: S({ title: str, description: str }),
  fb_page: S({ versions: { type: 'array', items: S({ style: { type: 'string', enum: ['direct', 'luxury', 'info'] }, hook: str, body: str, highlights: arr, cta: str, hashtags: arr }) } }),
  instagram: S({ feed: S({ hook: str, caption: str, hashtags: arr }), reel: S({ idea: str, hook: str, voiceover: str, onScreen: arr, caption: str, hashtags: arr }), stories: { type: 'array', items: S({ text: str, photo: str }) } }),
  yad2: S({ title: str, description: str }),
  site: S({ headline: str, lead: str, description: str, highlights: arr, seoTitle: str, seoDescription: str }),
  whatsapp: S({ messages: { type: 'array', items: S({ kind: { type: 'string', enum: ['new', 'seeker', 'clients', 'followup', 'visit', 'price'] }, text: str }) } }),
  gbp: S({ title: str, text: str, cta: { type: 'string', enum: ['LEARN_MORE', 'CALL'] } }),
}

/** the user message for one platform */
export function buildPrompt(platform, sheet, settings = DEFAULT_SETTINGS, { previous = '' } = {}) {
  const s = cleanSettings(settings)
  const lux = ['', 'פשוט ונגיש', 'מקצועי', 'יוקרתי'][s.luxury]
  return [
    `פלטפורמה: ${platformOf(platform)?.he || platform}`,
    `המשימה: ${PLATFORM_BRIEF[platform]}`,
    '',
    `סוג העסקה: ${sheet.rent ? 'להשכרה' : 'למכירה'} — כתבו "${sheet.rent ? 'להשכרה' : 'למכירה'}" במפורש בשורה הראשונה של כל טקסט (כותרת, שורת פתיחה, הודעה), ואל תכתבו "${sheet.rent ? 'למכירה' : 'להשכרה'}" בשום מקום.`,
    '',
    'נתוני הנכס (המקור היחיד לעובדות):',
    factsText(sheet),
    sheet.link && sheet.published ? `• קישור לעמוד הנכס: ${sheet.link}` : '• עמוד הנכס באתר: עוד לא פורסם (אל תכתבו קישור)',
    `• טלפון המשרד: ${OFFICE.phone}`,
    '',
    'הנחיות המשרד לנכס הזה:',
    `• טון: ${STYLE_HE[s.style]}; רמת יוקרה: ${lux}`,
    s.audience ? `• קהל יעד: ${AUDIENCE_HE[s.audience]}` : '• קהל יעד: לפי סוג הנכס',
    s.message ? `• המסר המרכזי: ${s.message}` : '',
    s.highlights ? `• להדגיש (רק אם זה ברשימת הנתונים): ${s.highlights}` : '',
    s.cta ? `• הנעה לפעולה מועדפת: ${s.cta}` : '',
    s.avoid ? `• מילים להימנע מהן: ${s.avoid}` : '',
    previous ? `\nזו גרסה חדשה: כתבו אחרת לגמרי מהגרסה הקודמת (פתיחה אחרת, מבנה אחר). הגרסה הקודמת:\n${previous.slice(0, 1500)}` : '',
  ].filter(x => x !== '').join('\n')
}

// ── assembling what gets copied / published ─────────────────────────────────────────────────────────────────────────
const tags = list => (Array.isArray(list) ? list : []).map(t => `#${String(t).replace(/^#+/, '').replace(/\s+/g, '_')}`).join(' ')
export const FB_STYLE_HE = { direct: 'שיווקית ישירה', luxury: 'יוקרתית', info: 'אינפורמטיבית', story: 'הסיפור', numbers: 'המספרים', questions: 'מה שקונים שואלים', scan: 'רשימה לסריקה', audience: 'לקהל הנכון', office: 'מילה מהמשרד', teaser: 'טיזר קצר' }
export const WA_KIND_HE = { new: 'נכס חדש', seeker: 'ללקוח שמחפש', clients: 'ללקוחות קיימים', followup: 'מעקב', visit: 'הזמנה לביקור', price: 'עדכון מחיר' }

/** the ready text of a platform's content (variant = a Facebook version index / an Instagram part / a WhatsApp kind) */
export function fullText(platform, c = {}, { variant = 0, link = '' } = {}) {
  const L = link ? `\n${link}` : ''
  switch (platform) {
    case 'fb_market': return [c.title, '', c.description].filter(x => x != null).join('\n').trim()
    case 'fb_page': {
      const v = (c.versions || [])[variant] || (c.versions || [])[0] || {}
      return [v.hook, '', v.body, '', ...(v.highlights || []).map(h => `• ${h}`), '', v.cta + (link && !String(v.cta || '').includes(link) ? L : ''), '', tags(v.hashtags)].join('\n').replace(/\n{3,}/g, '\n\n').trim()
    }
    case 'instagram': {
      if (variant === 'reel') { const r = c.reel || {}; return [r.caption, '', tags(r.hashtags)].join('\n').trim() }
      const f = c.feed || {}; return [f.hook, '', f.caption, '', tags(f.hashtags)].join('\n').replace(/\n{3,}/g, '\n\n').trim()
    }
    case 'yad2': return [c.title, '', c.description].join('\n').trim()
    case 'site': return [c.headline, '', c.lead, '', c.description, '', ...(c.highlights || []).map(h => `• ${h}`)].join('\n').replace(/\n{3,}/g, '\n\n').trim()
    case 'whatsapp': { const m = (c.messages || []).find(x => x.kind === variant) || (c.messages || [])[0] || {}; return String(m.text || '').replace(/\{link\}/g, link || '').trim() }
    case 'gbp': return [c.title, '', c.text].join('\n').trim()
    default: return ''
  }
}
/** every text of a content block, for the checks */
export function allText(platform, c = {}) {
  try { return JSON.stringify(c).replace(/\\n/g, ' ') } catch { return '' }
}
export const checkContent = (platform, c, p, settings) => ({ ...checkText(allText(platform, c), p, settings), deal: dealCheck(platform, c, p) })
/** a text against the record: invented numbers, clichés, and the price when the ad goes out without it */
export function checkText(t, p, settings) {
  const s = cleanSettings(settings)
  const mode = priceMode(s, p)
  const price = mode === 'hide' ? priceLeak(t, p) : []
  const d = dealText(t, p)
  return { numbers: numberCheck(t, asAdvertised(p, mode)).filter(n => !price.includes(n)), cliches: clicheCheck(t, String(s.avoid || '').split(/[,،\n]/)), price, priceMode: mode,
    deal: { deal: d.deal, he: d.he, missing: d.ok ? [] : ['הפתיחה'], wrong: d.wrong, ok: d.ok && !d.wrong.length } }
}

// ── Yad2 / Marketplace fields from the record (no AI: the record's own values) ─────────────────────────────────────────
export function yad2Fields(p = {}) {
  const sheet = factSheet(p)
  const v = k => (sheet.rows.find(r => r.key === k) || {}).value || ''
  const yes = b => (b ? 'כן' : 'לא')
  return [
    ['סוג עסקה', sheet.rent ? 'השכרה' : 'מכירה'], ['סוג נכס', txt(p.type)], ['עיר', v('city')], ['שכונה', v('neighborhood')],
    ['רחוב', v('street')], ['מחיר', num(p.price) ? String(num(p.price)) : 'בלי מחיר (להשאיר ריק או "מחיר בפנייה")'], ['חדרים', v('rooms')], ['שטח בנוי (מ"ר)', v('size')],
    ['שטח מגרש (מ"ר)', v('plotSqm')], ['קומה', v('floor')], ['סה"כ קומות בבניין', v('totalFloors')], ['חניות', num(p.parkingCount) ? String(num(p.parkingCount)) : (p.parking ? '1' : '')],
    ['מעלית', yes(p.elevator)], ['מרפסת', p.balcony || num(p.balconySqm) ? `כן${num(p.balconySqm) ? ` (${num(p.balconySqm)} מ"ר)` : ''}` : 'לא'], ['מחסן', yes(p.storage)],
    ['ממ"ד', yes(p.safeRoom)], ['מצב הנכס', v('condition')], ['תאריך כניסה', v('entryDate')],
  ].filter(([, val]) => val !== '')
}
export function marketplaceFields(p = {}) {
  const sheet = factSheet(p)
  const v = k => (sheet.rows.find(r => r.key === k) || {}).value || ''
  const kind = sheet.kind
  const rows = [['סוג מודעה', sheet.rent ? 'השכרה' : 'למכירה'], ['סוג נכס', txt(p.type)], ['מחיר', num(p.price) ? String(num(p.price)) : 'בלי מחיר (מחיר בפנייה)'],
    ['מיקום', [v('neighborhood'), v('city')].filter(Boolean).join(', ')]]
  if (kind !== 'land') rows.push(['חדרי שינה', num(p.rooms) ? String(Math.max(1, Math.round(num(p.rooms) - 1))) : ''], ['חדרי רחצה', v('bathrooms')], ['שטח (מ"ר)', v('size')], ['קומה', v('floor')], ['חניות', num(p.parkingCount) ? String(num(p.parkingCount)) : ''])
  if (num(p.plotSqm) || kind === 'land') rows.push(['שטח מגרש (מ"ר)', v('plotSqm') || (num(p.dunams) ? String(num(p.dunams) * 1000) : '')])
  rows.push(['מצב', v('condition')])
  return rows.filter(([, val]) => val !== '')
}

// ── state: per property, per platform ──────────────────────────────────────────────────────────────────────────────
export const VERSIONS_MAX = 8
export const HISTORY_MAX = 200
/** a platform's stored doc after new content arrives (the previous one kept as a version) */
export function withContent(doc = {}, content, { by = 'ai', checks = null, now = Date.now() } = {}) {
  const versions = [...(doc.versions || [])]
  if (doc.content) versions.unshift({ content: doc.content, at: doc.updatedAt || new Date(now).toISOString(), by: doc.by || '' })
  return { ...doc, content, by, checks, versions: versions.slice(0, VERSIONS_MAX), status: doc.status === 'published' ? 'published' : 'draft', updatedAt: new Date(now).toISOString(), error: null }
}
export function historyEntry({ platform, action, status, text = '', media = [], by = 'admin', externalId = '', url = '', error = '', now = Date.now() }) {
  return { id: `h${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`, at: new Date(now).toISOString(), platform, action, status, text: String(text).slice(0, 4000),
    media: (media || []).slice(0, 20), by, externalId: String(externalId || ''), url: String(url || ''), error: String(error || '').slice(0, 300) }
}
/** the overview's counts */
export function overview(docs = {}) {
  const out = { ready: 0, published: 0, approval: 0, manual: 0, failed: 0, none: 0, last: null }
  for (const p of PLATFORMS) {
    const d = docs[p.id] || {}
    const st = d.status || (d.content ? 'draft' : 'none')
    if (st === 'published') out.published++
    else if (st === 'approved') out.approval++
    else if (st === 'failed') out.failed++
    else if (st === 'none') out.none++
    else out.ready++
    if (p.mode === 'manual' && st !== 'published' && d.content) out.manual++
    if (d.publishedAt && (!out.last || d.publishedAt > out.last)) out.last = d.publishedAt
  }
  return out
}
/** photos suggested for a platform from the asset tags (lib/asset-sync.js PHOTO_CATS): exterior first for a feed, interiors next */
export function suggestPhotos(images = [], cats = {}, platform = 'fb_page') {
  const order = { fb_market: ['exterior', 'interior', 'view', 'render', 'plan', 'other', ''], yad2: ['exterior', 'interior', 'view', 'plan', 'render', 'other', ''],
    instagram: ['interior', 'view', 'exterior', 'render', 'other', '', 'plan'], fb_page: ['exterior', 'view', 'interior', 'render', 'other', '', 'plan'],
    site: ['exterior', 'interior', 'view', 'render', 'plan', 'other', ''], gbp: ['exterior', 'interior', 'view', 'render', 'other', '', 'plan'], whatsapp: ['exterior', 'interior', 'view', 'render', 'other', '', 'plan'] }[platform] || ['']
  const max = { fb_market: 20, yad2: 10, instagram: 10, fb_page: 10, site: 40, gbp: 1, whatsapp: 4 }[platform] || 10
  const rank = u => { const i = order.indexOf(cats[u] || ''); return i < 0 ? 99 : i }
  return images.map((u, i) => ({ u, i })).sort((a, b) => rank(a.u) - rank(b.u) || a.i - b.i).map(x => x.u).slice(0, max)
}

// ── More ways to present the property: editorial angles (2026-12-06 — the office: "more variations, as if someone edited and
// thought about the information before it goes out") ─────────────────────────────────────────────────────────────────────
// Each angle is a deliberate editorial choice, not a random rewrite: the same facts, told from another side, with a one-line
// editor's note on why it fits THIS property. The facts rule of SYSTEM still holds (nothing that isn't in the list).
export const ANGLES = [
  { id: 'story', he: 'הסיפור', hint: 'איך נראה יום בבית, רק מתוך הפרטים — מרחבים, חדרים, מרפסת, כניסה' },
  { id: 'numbers', he: 'המספרים', hint: 'קודם הנתונים: מחיר, שטחים, חדרים, קומה, מחיר למ"ר — לקונה שמשווה' },
  { id: 'questions', he: 'מה שקונים שואלים', hint: '3–5 שאלות שקונה באמת שואל, ותשובה קצרה לכל אחת מתוך הנתונים' },
  { id: 'scan', he: 'רשימה לסריקה', hint: 'שורת פתיחה ואחריה רשימה קצרה וחדה, לקריאה בשתי שניות' },
  { id: 'audience', he: 'לקהל הנכון', hint: 'פונה ישירות לקהל שהכי מתאים לנכס (משפחות / משקיעים / משדרגים / זוגות צעירים)' },
  { id: 'office', he: 'מילה מהמשרד', hint: 'בגוף ראשון רבים מהמשרד: למה בחרנו לשווק את הנכס, בלי סופרלטיבים' },
  { id: 'teaser', he: 'טיזר קצר', hint: '2–3 שורות שמסקרנות ומזמינות לשלוח הודעה, בלי לפרוס הכל' },
]
export const ANGLE_IDS = ANGLES.map(a => a.id)
export const angleOf = id => ANGLES.find(a => a.id === id) || null
// what an angle's text looks like on each platform
const ANGLE_FORM = {
  fb_page: 'פוסט לעמוד פייסבוק: hook עד 90 תווים, body ב-2–4 פסקאות קצרות, cta שורה אחת, hashtags 4–7.',
  instagram: 'פוסט לאינסטגרם: hook עד 70 תווים, body פסקאות קצרות עם שורות רווח (עד 3 אימוג\'י בכל הפוסט), cta, hashtags 8–15.',
  fb_market: 'מודעת Marketplace: hook = כותרת עד 90 תווים, body = תיאור 300–600 תווים בשורות קצרות, בלי אימוג\'י, hashtags ריק.',
  yad2: 'מודעת יד2: hook = כותרת עד 40 תווים, body = תיאור 250–450 תווים, בלי טלפון ובלי אימוג\'י, cta ריק, hashtags ריק.',
  site: 'עמוד הנכס באתר: hook = כותרת עד 70 תווים, body = 2–4 פסקאות, בלי אימוג\'י, hashtags ריק.',
  whatsapp: 'הודעת וואטסאפ: hook ריק, body עד 5 שורות קצרות ואישיות, cta עם {link} כשמתאים, אימוג\'י אחד לכל היותר, hashtags ריק.',
  gbp: 'עדכון ל-Google Business: hook = כותרת עד 58 תווים, body עד 700 תווים, עובדתי, בלי טלפון ובלי האשטגים.',
}
export const ANGLES_SCHEMA = S({ angles: { type: 'array', items: S({ angle: { type: 'string', enum: ANGLE_IDS }, label: str, why: str, audience: str, hook: str, body: str, cta: str, hashtags: arr }) } })

/** the prompt for several angles at once (`ids` = the ones wanted; `have` = texts already written, to stay different from) */
export function buildAnglesPrompt(platform, sheet, settings = DEFAULT_SETTINGS, { ids = ANGLE_IDS.slice(0, 5), have = [] } = {}) {
  const base = buildPrompt(platform, sheet, settings).split('\n').filter(l => !l.startsWith('המשימה:'))
  return [
    `המשימה: עורך תוכן בכיר מכין ${ids.length} דרכים שונות להציג את אותו נכס ב${platformOf(platform)?.he || platform}, לפני שמשהו מתפרסם.`,
    'לכל זווית: angle (המזהה), label (שם קצר לזווית, 2–4 מילים, למשל "החיים בבית" / "השורה התחתונה במספרים"), why (משפט אחד: למה הזווית הזו מתאימה לנכס הספציפי הזה, לפי הפרטים — כמו הערת עורך), audience (למי זה מכוון, 2–5 מילים), hook, body, cta, hashtags.',
    'הזוויות (כל אחת שונה באמת: פתיחה אחרת, מבנה אחר, קצב אחר):',
    ...ids.map(id => `• ${id}: ${angleOf(id)?.he} — ${angleOf(id)?.hint}`),
    `הצורה של כל טקסט: ${ANGLE_FORM[platform] || ANGLE_FORM.fb_page}`,
    'אם לזווית אין מספיק עובדות ברשימה (למשל "המספרים" בלי מחיר ושטח), כתבו אותה קצרה יותר מהנתונים שיש — לא ממציאים.',
    have.length ? `\nכבר נכתבו הטקסטים האלה — כתבו אחרת מהם:\n${have.map(t => `---\n${String(t).slice(0, 500)}`).join('\n')}` : '',
    '',
    ...base,
  ].filter(x => x !== '').join('\n')
}
/** the ready text of one angle */
export function angleText(a = {}, { link = '' } = {}) {
  const body = String(a.body || '').replace(/\{link\}/g, link || '')
  const cta = String(a.cta || '').replace(/\{link\}/g, link || '')
  return [a.hook, '', body, '', cta, '', tags(a.hashtags)].join('\n').replace(/\n{3,}/g, '\n\n').trim()
}
/** an angle made the platform's main content (the office's "use this") — the shape each platform's editor knows */
export function angleToContent(platform, a = {}, current = {}) {
  const c = current || {}
  const body = String(a.body || ''), cta = String(a.cta || '')
  switch (platform) {
    case 'fb_page': return { ...c, versions: [{ style: a.angle || 'direct', label: a.label || '', hook: a.hook || '', body, highlights: [], cta, hashtags: a.hashtags || [] }, ...(c.versions || [])].slice(0, 6) }
    case 'instagram': return { ...c, feed: { hook: a.hook || '', caption: [body, cta].filter(Boolean).join('\n\n'), hashtags: a.hashtags || [] } }
    case 'fb_market': return { ...c, title: a.hook || c.title || '', description: [body, cta].filter(Boolean).join('\n\n') }
    case 'yad2': return { ...c, title: a.hook || c.title || '', description: body }
    case 'site': return { ...c, headline: a.hook || c.headline || '', description: body }
    case 'gbp': return { ...c, title: a.hook || c.title || '', text: body }
    case 'whatsapp': return { ...c, messages: [{ kind: 'new', text: [body, cta].filter(Boolean).join('\n') }, ...((c.messages || []).filter(m => m.kind !== 'new'))] }
    default: return c
  }
}
/** clean angles from Claude: known ids only, one of each, the checks per angle */
export function cleanAngles(list = [], p = {}, settings = DEFAULT_SETTINGS) {
  const seen = new Set(), out = []
  for (const a of Array.isArray(list) ? list : []) {
    if (!a || !ANGLE_IDS.includes(a.angle) || seen.has(a.angle) || !String(a.body || '').trim()) continue
    seen.add(a.angle)
    const t = [a.hook, a.body, a.cta, (Array.isArray(a.hashtags) ? a.hashtags : []).join(' ')].join('\n')
    out.push({ angle: a.angle, label: String(a.label || angleOf(a.angle).he).slice(0, 60), why: String(a.why || '').slice(0, 300), audience: String(a.audience || '').slice(0, 60),
      hook: String(a.hook || '').slice(0, 200), body: String(a.body || '').slice(0, 2400), cta: String(a.cta || '').slice(0, 300), hashtags: (Array.isArray(a.hashtags) ? a.hashtags : []).map(String).slice(0, 15),
      checks: checkText(t, p, settings) })
  }
  return out
}
