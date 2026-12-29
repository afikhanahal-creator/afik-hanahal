// The ready answers of every property on the site: the texts, and how they join the template library (templateList() in
// lib/automations-shared.js). Light on purpose: every chat screen loads it. The values come from lib/property-templates.js (server), read
// from the property's record on every save. Tested in lib/property-templates.test.mjs.
const s = v => String(v ?? '').replace(/\s+/g, ' ').trim()
const same = (a, b) => { const k = x => s(x).toLowerCase(); return !!k(a) && k(a) === k(b) }

/** id · category · which facts it needs · title and text in both languages. Without one of `needs` the property has no such template. */
export const PROPERTY_TEMPLATES = [
  { id: 'first', cat: 'welcome', needs: ['p_inPlace'], he_title: 'תשובה ראשונה עם הפרטים', en_title: 'First reply with the details',
    he: 'היי {name}, תודה על הפנייה על הנכס {p_inPlace}.\n[[{p_specs}.\n]]{p_priceLine}\nתמונות ופרטים: {p_link}\nנוח לכם שנתקשר היום?',
    en: 'Hi {name}, thank you for asking about the property {p_inPlace}.\n[[{p_specs}.\n]]{p_priceLine}\nPhotos and details: {p_link}\nWould you like us to call you today?' },
  { id: 'details', cat: 'answers', needs: ['p_sheet'], he_title: 'אפשר את כל הפרטים?', en_title: 'Can I have all the details?',
    he: 'אלה כל הפרטים על הנכס {p_inPlace}:\n{p_sheet}\nתמונות: {p_link}', en: 'Here are all the details of the property {p_inPlace}:\n{p_sheet}\nPhotos: {p_link}' },
  { id: 'price', cat: 'answers', needs: ['p_priceLine'], he_title: 'מה המחיר?', en_title: 'What is the price?',
    he: '{p_priceLine}\nרוצים שנתאם ביקור, או שנעבור על הפרטים בטלפון?', en: '{p_priceLine}\nWould you like to arrange a visit, or go over the details by phone?' },
  { id: 'sqm', cat: 'answers', needs: ['p_sqm'], he_title: 'כמה יוצא למטר?', en_title: 'What is the price per sqm?', he: 'המחיר למ"ר הוא {p_sqm}.', en: 'The price per sqm is {p_sqm}.' },
  { id: 'flexible', cat: 'answers', needs: ['p_price'], he_title: 'המחיר גמיש?', en_title: 'Is the price flexible?',
    he: 'המחיר המבוקש הוא {p_price}.\nכדאי קודם לראות את הנכס, ואז נדבר גם על המחיר. מתי נוח לכם לבוא?', en: 'The asking price is {p_price}.\nIt is best to see the property first, and then we can talk about the price. When can you come?' },
  { id: 'available', cat: 'answers', needs: ['p_deal'], he_title: 'זה עדיין רלוונטי?', en_title: 'Is it still available?',
    he: 'כן, הנכס {p_inPlace} עדיין {p_deal}.\nמתי נוח לכם לבוא לראות?', en: 'Yes, the property {p_inPlace} is still {p_deal}.\nWhen can you come to see it?' },
  { id: 'size', cat: 'answers', needs: ['p_sizeLine'], he_title: 'מה הגודל וכמה חדרים?', en_title: 'What is the size?', he: '{p_sizeLine}', en: '{p_sizeLine}' },
  { id: 'floor', cat: 'answers', needs: ['p_floorLine'], he_title: 'באיזו קומה זה?', en_title: 'Which floor?', he: '{p_floorLine}', en: '{p_floorLine}' },
  { id: 'parking', cat: 'answers', needs: ['p_parking'], he_title: 'יש חניה?', en_title: 'Is there parking?', he: 'כן, יש {p_parking}.', en: 'Yes, it has {p_parking}.' },
  { id: 'outdoor', cat: 'answers', needs: ['p_outdoor'], he_title: 'יש מרפסת או גינה?', en_title: 'Is there a balcony or a garden?', he: 'כן, יש {p_outdoor}.', en: 'Yes, it has {p_outdoor}.' },
  { id: 'features', cat: 'answers', needs: ['p_features'], he_title: 'מה עוד יש בנכס?', en_title: 'What else does it have?', he: 'בנכס יש {p_features}.', en: 'The property has: {p_features}.' },
  { id: 'entry', cat: 'answers', needs: ['p_entry'], he_title: 'מתי אפשר להיכנס?', en_title: 'When is the entry?', he: 'מועד הכניסה: {p_entry}.\nמתי אתם צריכים להיכנס?', en: 'Entry: {p_entry}.\nWhen do you need to move in?' },
  { id: 'condition', cat: 'answers', needs: ['p_condition'], he_title: 'מה מצב הנכס?', en_title: 'What condition is it in?', he: 'מצב הנכס: {p_condition}[[, שנת בנייה {p_buildYear}]].', en: 'Condition: {p_condition}[[, built in {p_buildYear}]].' },
  { id: 'directions', cat: 'answers', needs: ['p_directions'], he_title: 'מה כיווני האוויר?', en_title: 'Which directions does it face?', he: 'כיווני אוויר: {p_directions}[[. הנוף: {p_view}]].', en: 'Air directions: {p_directions}.' },
  { id: 'plot', cat: 'answers', needs: ['p_plot'], he_title: 'מה גודל המגרש?', en_title: 'How big is the plot?', he: 'שטח המגרש הוא {p_plot}.', en: 'The plot is {p_plot}.' },
  { id: 'costs', cat: 'answers', needs: ['p_costs'], he_title: 'כמה ארנונה וועד בית?', en_title: 'What are the monthly costs?', he: '{p_costs}', en: '{p_costs}' },
  { id: 'zoning', cat: 'answers', needs: ['p_zoning'], he_title: 'מה הייעוד והזכויות?', en_title: 'What is the zoning?',
    he: 'הייעוד שרשום אצלנו: {p_zoning}[[. זכויות בנייה: {p_rights}]].\nאת המסמכים נשמח להראות ולעבור עליהם יחד.', en: 'The zoning we have on record: {p_zoning}.\nWe will be glad to go over the documents together.' },
  { id: 'gush', cat: 'answers', needs: ['p_gush'], he_title: 'מה הגוש והחלקה?', en_title: 'What are the block and parcel?', he: 'גוש / חלקה: {p_gush}.', en: 'Block / parcel: {p_gush}.' },
  { id: 'where', cat: 'answers', needs: ['p_addressLine'], he_title: 'איפה זה בדיוק?', en_title: 'Where exactly is it?', he: '{p_addressLine}\nהמפה והתמונות: {p_link}', en: '{p_addressLine}\nThe map and the photos: {p_link}' },
  { id: 'photos', cat: 'answers', needs: ['p_photos'], he_title: 'אפשר עוד תמונות?', en_title: 'Can I see more photos?', he: 'כל התמונות של הנכס {p_inPlace} כאן:\n{p_link}', en: 'All the photos of the property {p_inPlace} are here:\n{p_link}' },
  { id: 'check', cat: 'answers', needs: [], he_title: 'אין לנו תשובה מיד', en_title: 'We need to check', he: 'שאלה טובה, נבדוק ונחזור אליכם עם תשובה מדויקת.', en: 'Good question. We will check and get back to you with an exact answer.' },
  { id: 'visit', cat: 'progress', needs: ['p_inPlace'], he_title: 'רוצים לבוא לראות', en_title: 'They want to see it',
    he: 'בשמחה, נתאם ביקור בנכס {p_inPlace}.\nאיזה יום ושעה נוחים לכם השבוע?', en: 'Gladly, let\'s arrange a visit to the property {p_inPlace}.\nWhich day and time suit you this week?' },
  { id: 'after', cat: 'interested', needs: ['p_inPlace'], he_title: 'אחרי ביקור', en_title: 'After a visit',
    he: 'היי {name}, מה חשבתם על הנכס {p_inPlace}?\nאם נשארו שאלות, אפשר לכתוב לנו כאן.', en: 'Hi {name}, what did you think of the property {p_inPlace}?\nIf you have any questions, write to us here.' },
  { id: 'followup', cat: 'followup', needs: ['p_inPlace'], he_title: 'לא ענו לנו', en_title: 'No answer yet',
    he: 'היי {name}, ראיתם את הפרטים על הנכס {p_inPlace}?\nנוח לכם שנדבר היום או מחר?', en: 'Hi {name}, did you see the details of the property {p_inPlace}?\nWould today or tomorrow suit you for a call?' },
]
export const EN_FALLBACK = 'We will check and get back to you with an exact answer.'

/** the placeholders, with the name the editor shows */
export const PROPERTY_VARS = [['p_inPlace', 'איפה הנכס'], ['p_deal', 'למכירה / להשכרה'], ['p_price', 'המחיר'], ['p_priceLine', 'שורת המחיר'], ['p_sqm', 'מחיר למ"ר'], ['p_specs', 'סוג, חדרים, שטח, קומה'],
  ['p_sheet', 'כל הפרטים, שורה לכל פרט'], ['p_sizeLine', 'שורת הגודל'], ['p_floorLine', 'שורת הקומה'], ['p_parking', 'חניה'], ['p_outdoor', 'מרפסת / גינה / גג'], ['p_features', 'מאפיינים'],
  ['p_entry', 'מועד הכניסה'], ['p_condition', 'מצב הנכס'], ['p_buildYear', 'שנת בנייה'], ['p_directions', 'כיווני אוויר'], ['p_view', 'נוף'], ['p_plot', 'שטח המגרש'], ['p_costs', 'ארנונה וועד בית'],
  ['p_zoning', 'ייעוד'], ['p_rights', 'זכויות בנייה'], ['p_gush', 'גוש / חלקה'], ['p_addressLine', 'שורת הכתובת'], ['p_link', 'קישור לנכס'], ['p_photos', 'מספר התמונות']]

/** the lib → templates, for templateList(): `over` = the office's edits by template id */
export function propertyTemplates(lib, over = {}) {
  const out = []
  for (const it of lib?.items || []) for (const d of PROPERTY_TEMPLATES) {
    if (d.needs.some(k => !it.vars?.he?.[k])) continue
    const id = `pt_${it.pid}_${d.id}`, own = { ...(over[id] || {}) }, tail = it.label ? ` · ${it.label}` : ''
    if (own.en === EN_FALLBACK) delete own.en   // our own stand-in, saved along with an edit of the Hebrew
    out.push({ id, cat: d.cat, he: d.he, en: d.cat !== 'answers' || d.needs.every(k => it.vars?.en?.[k]) ? d.en : EN_FALLBACK, he_title: d.he_title + tail, en_title: d.en_title, ...own,
      project: it.project, aliases: it.aliases || [], pid: it.pid, vars: it.vars, builtIn: true })
  }
  return out
}
/** a template of this project (its name, or another name of its property) */
export const ofProject = (t, name) => same(t?.project, name) || (t?.aliases || []).some(a => same(a, name))
const has = (list, name) => (list || []).some(h => same(h, name))
/** a project whose templates are out of the chats: 'hidden' = the office took it out · 'closed' = its property left the site (unless
 *  the office kept it, `keptProjects`) · '' = in */
export const projectOut = (cfg, name) => (!s(name) ? '' : has(cfg?.hiddenProjects, name) ? 'hidden' : has(cfg?.propertyLib?.closed, name) && !has(cfg?.keptProjects, name) ? 'closed' : '')
/** the office's button: take a project's templates out of the chats / bring them back (the texts are never deleted) → a new config */
export function setProjectOut(cfg = {}, name = '', out = true) {
  const drop = l => (l || []).filter(h => !same(h, name))
  return { ...cfg, hiddenProjects: out ? [...drop(cfg.hiddenProjects), s(name)] : drop(cfg.hiddenProjects), keptProjects: out ? drop(cfg.keptProjects) : has(cfg.propertyLib?.closed, name) ? [...drop(cfg.keptProjects), s(name)] : drop(cfg.keptProjects) }
}

/** a hand-written template that says another price than its property has now (or says one while the property is "מחיר בפנייה") → { said, now }
 *  (now 0 = on request), else null. Only for a project with one property, so a project of many homes never warns. */
export function priceClash(t, cfg) {
  if (!t || t.vars || !t.project) return null
  const its = (cfg?.propertyLib?.items || []).filter(i => same(i.project, t.project))
  if (its.length !== 1) return null
  const { price = 0, rent } = its[0], min = rent ? 2000 : 300000
  const said = [...String(t.he || '').matchAll(/₪\s?([\d,.]{4,})|([\d,.]{4,})\s?(?:₪|ש"ח|שקל)/g)].map(m => Number((m[1] || m[2]).replace(/[^\d]/g, ''))).concat([...String(t.he || '').matchAll(/(\d+(?:\.\d+)?)\s?מיליון/g)].map(m => Math.round(Number(m[1]) * 1e6)))
    .filter(x => x >= min)
  if (!said.length || (price && said.some(x => Math.abs(x - price) < price * 0.02))) return null
  return { said: said[0], now: price }
}
