// The ready answers of every property on the site: the texts, and how they join the template library (templateList() in
// lib/automations-shared.js). Light on purpose: every chat screen loads it. The values come from lib/property-templates.js (server), read
// from the property's record on every save. Tested in lib/property-templates.test.mjs.
const s = v => String(v ?? '').replace(/\s+/g, ' ').trim()
const same = (a, b) => { const k = x => s(x).toLowerCase(); return !!k(a) && k(a) === k(b) }

// Only an opening asks "מתי נוח לכם לדבר?" (the office, 2026-12-30): an answer ends the way a person ends it, with a question about the thing
// itself, a next step, or nothing.
/** id · category · which facts it needs · title and text in both languages. Without one of `needs` the property has no such template. */
export const PROPERTY_TEMPLATES = [
  { id: 'first', cat: 'welcome', needs: ['p_inPlace'], he_title: 'תשובה ראשונה עם הפרטים', en_title: 'First reply with the details',
    he: 'היי {name}, לגבי {p_name}:\n[[{p_specs}.\n]]{p_priceLine}\nתמונות: {p_link}\nמה הכי חשוב לכם לדעת?',
    en: 'Hi {name}, about {p_name}:\n[[{p_specs}.\n]]{p_priceLine}\nPhotos: {p_link}\nWhat matters most for you to know?' },
  { id: 'details', cat: 'answers', needs: ['p_sheet'], he_title: 'אפשר את כל הפרטים?', en_title: 'Can I have all the details?',
    he: 'הנה הכול על {p_name}:\n{p_sheet}\nתמונות: {p_link}\nאם חסר לכם פרט, תגידו.', en: 'Here is everything about {p_name}:\n{p_sheet}\nPhotos: {p_link}\nIf anything is missing, tell us.' },
  { id: 'price', cat: 'answers', needs: ['p_priceLine'], he_title: 'מה המחיר?', en_title: 'What is the price?',
    he: '{p_priceLine}[[\n{p_priceAsk}]]', en: '{p_priceLine}[[\n{p_priceAsk}]]' },
  { id: 'sqm', cat: 'answers', needs: ['p_sqm'], he_title: 'כמה יוצא למטר?', en_title: 'What is the price per sqm?', he: 'יוצא {p_sqm} למ"ר.\nאתם משווים לעוד נכסים באזור?', en: 'It comes to {p_sqm} per sqm.\nAre you comparing it with others in the area?' },
  { id: 'flexible', cat: 'answers', needs: ['p_price'], he_title: 'המחיר גמיש?', en_title: 'Is the price flexible?',
    he: 'מבקשים {p_price}.\nתבואו קודם לראות, ואם זה מתאים לכם נדבר גם על המחיר.', en: 'They are asking {p_price}.\nCome and see it first, and if it suits you we will talk about the price too.' },
  { id: 'available', cat: 'answers', needs: ['p_deal'], he_title: 'זה עדיין רלוונטי?', en_title: 'Is it still available?',
    he: 'כן, עדיין {p_deal}.\nרוצים לבוא לראות?', en: 'Yes, still {p_deal}.\nWould you like to come and see it?' },
  { id: 'size', cat: 'answers', needs: ['p_sizeLine'], he_title: 'מה הגודל וכמה חדרים?', en_title: 'What is the size?', he: '{p_sizeLine}\nזה הגודל שחיפשתם?', en: '{p_sizeLine}\nIs that the size you had in mind?' },
  { id: 'floor', cat: 'answers', needs: ['p_floorLine'], he_title: 'באיזו קומה זה?', en_title: 'Which floor?', he: '{p_floorLine}\nמתאים לכם?', en: '{p_floorLine}\nDoes that work for you?' },
  { id: 'parking', cat: 'answers', needs: ['p_parking'], he_title: 'יש חניה?', en_title: 'Is there parking?', he: 'כן, {p_parking}.\nכמה חניות אתם צריכים?', en: 'Yes, it has {p_parking}.\nHow many do you need?' },
  { id: 'outdoor', cat: 'answers', needs: ['p_outdoor'], he_title: 'יש מרפסת או גינה?', en_title: 'Is there a balcony or a garden?', he: 'כן, {p_outdoor}.\nהתמונות כאן: {p_link}', en: 'Yes, it has {p_outdoor}.\nThe photos are here: {p_link}' },
  { id: 'features', cat: 'answers', needs: ['p_features'], he_title: 'מה עוד יש בנכס?', en_title: 'What else does it have?', he: 'יש {p_features}.\nיש משהו מסוים שאתם חייבים?', en: 'It has {p_features}.\nIs there anything you must have?' },
  { id: 'entry', cat: 'answers', needs: ['p_entry'], he_title: 'מתי אפשר להיכנס?', en_title: 'When is the entry?', he: 'כניסה: {p_entry}.\nזה מסתדר לכם?', en: 'Entry: {p_entry}.\nDoes that work for you?' },
  { id: 'condition', cat: 'answers', needs: ['p_condition'], he_title: 'מה מצב הנכס?', en_title: 'What condition is it in?', he: 'המצב: {p_condition}[[, נבנה ב-{p_buildYear}]].\nהכי טוב לבוא ולראות בעיניים.', en: 'Condition: {p_condition}[[, built in {p_buildYear}]].\nThe best thing is to come and see for yourselves.' },
  { id: 'directions', cat: 'answers', needs: ['p_directions'], he_title: 'מה כיווני האוויר?', en_title: 'Which directions does it face?', he: 'כיווני אוויר: {p_directions}[[. הנוף: {p_view}]].', en: 'Air directions: {p_directions}.' },
  { id: 'plot', cat: 'answers', needs: ['p_plot'], he_title: 'מה גודל המגרש?', en_title: 'How big is the plot?', he: 'המגרש בגודל {p_plot}.', en: 'The plot is {p_plot}.' },
  { id: 'costs', cat: 'answers', needs: ['p_costs'], he_title: 'כמה ארנונה וועד בית?', en_title: 'What are the monthly costs?', he: '{p_costs}', en: '{p_costs}' },
  { id: 'zoning', cat: 'answers', needs: ['p_zoning'], he_title: 'מה הייעוד והזכויות?', en_title: 'What is the zoning?',
    he: 'רשום אצלנו ייעוד {p_zoning}[[. זכויות בנייה: {p_rights}]].\nלפני שמחליטים, כדאי לבדוק את זה גם מול הוועדה המקומית.', en: 'The zoning we have on record is {p_zoning}.\nBefore you decide, it is worth checking with the local planning committee too.' },
  { id: 'gush', cat: 'answers', needs: ['p_gush'], he_title: 'מה הגוש והחלקה?', en_title: 'What are the block and parcel?', he: 'גוש / חלקה: {p_gush}.\nאפשר לבדוק לפי זה באתר GovMap ובטאבו.', en: 'Block / parcel: {p_gush}.\nYou can look it up on GovMap and in the Tabu registry.' },
  { id: 'where', cat: 'answers', needs: ['p_addressLine'], he_title: 'איפה זה בדיוק?', en_title: 'Where exactly is it?', he: '{p_addressLine}\nהמפה והתמונות: {p_link}\nאתם מכירים את האזור?', en: '{p_addressLine}\nThe map and the photos: {p_link}\nDo you know the area?' },
  { id: 'photos', cat: 'answers', needs: ['p_photos'], he_title: 'אפשר עוד תמונות?', en_title: 'Can I see more photos?', he: 'כל התמונות של {p_name} כאן:\n{p_link}\nמה אתם אומרים?', en: 'All the photos of {p_name} are here:\n{p_link}\nWhat do you think?' },
  { id: 'check', cat: 'answers', needs: [], he_title: 'אין לנו תשובה מיד', en_title: 'We need to check', he: 'נבדוק את זה ונחזור אליכם עם תשובה מדויקת.', en: 'We will check this and get back to you with an exact answer.' },
  { id: 'visit', cat: 'progress', needs: ['p_inPlace'], he_title: 'רוצים לבוא לראות', en_title: 'They want to see it',
    he: 'בשמחה.\nאיזה יום ושעה נוחים לכם לבוא לראות את {p_name}?', en: 'Gladly.\nWhich day and time suit you to come and see {p_name}?' },
  { id: 'after', cat: 'after', needs: ['p_inPlace'], he_title: 'אחרי הביקור', en_title: 'After the visit',
    he: 'היי {name}, אחרי שראיתם את {p_name}, מה אתם אומרים?\nגם אם משהו הפריע לכם, תגידו.', en: 'Hi {name}, now that you\'ve seen {p_name}, what do you say?\nIf something bothered you, tell us too.' },
  { id: 'still', cat: 'after', needs: ['p_inPlace', 'p_deal'], he_title: 'עדיין חושבים על זה?', en_title: 'Still thinking about it?',
    he: 'היי {name}, עדיין חושבים על {p_name}?\nהנכס עוד {p_deal}, רוצים לבוא לראות?', en: 'Hi {name}, still thinking about {p_name}?\nIt\'s still {p_deal}. Want to come and see it?' },
  { id: 'range', cat: 'after', needs: ['p_inPlace', 'p_price'], he_title: 'המחיר מתאים לכם?', en_title: 'Does the price work?',
    he: 'היי {name}, לגבי {p_name}: מבקשים {p_price}.\nזה בטווח שלכם, או גבוה מדי?', en: 'Hi {name}, about {p_name}: they are asking {p_price}.\nIs that in your range, or too high?' },
  { id: 'timing', cat: 'after', needs: ['p_inPlace', 'p_entry'], he_title: 'הכניסה מסתדרת לכם?', en_title: 'Does the entry date work?',
    he: 'היי {name}, לגבי {p_name}: כניסה {p_entry}.\nזה מסתדר לכם?', en: 'Hi {name}, about {p_name}: entry {p_entry}.\nDoes that work for you?' },
  { id: 'followup', cat: 'followup', needs: ['p_inPlace'], he_title: 'לא ענו לנו', en_title: 'No answer yet',
    he: 'היי {name}, ראיתם את מה ששלחנו על {p_name}?\nאם זה מעניין, תכתבו שעה ונתקשר.', en: 'Hi {name}, did you see what we sent about {p_name}?\nIf it interests you, send us a time and we\'ll call.' },
  { id: 'come', cat: 'followup', needs: ['p_inPlace'], he_title: 'לא ענו, להציע ביקור', en_title: 'No answer, offer a visit',
    he: 'היי {name}, רוצים פשוט לבוא לראות את {p_name}?\nתכתבו יום ונסתדר.', en: 'Hi {name}, want to just come and see {p_name}?\nSend us a day and we\'ll make it work.' },
]
export const EN_FALLBACK = 'We will check and get back to you with an exact answer.'
const OLD_EN_FALLBACK = `${EN_FALLBACK}\nWhen is a good time for you to talk?`

/** the placeholders, with the name the editor shows */
export const PROPERTY_VARS = [['p_name', 'הנכס בקצרה'], ['p_inPlace', 'איפה הנכס'], ['p_deal', 'למכירה / להשכרה'], ['p_price', 'המחיר'], ['p_priceNis', 'המחיר, ש"ח במילה'], ['p_handover', 'צפי האכלוס (בעוד כמה זמן)'], ['p_priceLine', 'שורת המחיר'], ['p_priceAsk', 'שאלת המשך על המחיר'], ['p_sqm', 'מחיר למ"ר'], ['p_specs', 'סוג, חדרים, שטח, קומה'],
  ['p_sheet', 'כל הפרטים, שורה לכל פרט'], ['p_sizeLine', 'שורת הגודל'], ['p_floorLine', 'שורת הקומה'], ['p_parking', 'חניה'], ['p_outdoor', 'מרפסת / גינה / גג'], ['p_features', 'מאפיינים'],
  ['p_entry', 'מועד הכניסה'], ['p_condition', 'מצב הנכס'], ['p_buildYear', 'שנת בנייה'], ['p_directions', 'כיווני אוויר'], ['p_view', 'נוף'], ['p_plot', 'שטח המגרש'], ['p_costs', 'ארנונה וועד בית'],
  ['p_zoning', 'ייעוד'], ['p_rights', 'זכויות בנייה'], ['p_gush', 'גוש / חלקה'], ['p_addressLine', 'שורת הכתובת'], ['p_link', 'קישור לנכס'], ['p_photos', 'מספר התמונות']]

/** the lib → templates, for templateList(): `over` = the office's edits by template id */
export function propertyTemplates(lib, over = {}) {
  const out = []
  for (const it of lib?.items || []) for (const d of PROPERTY_TEMPLATES) {
    if (d.needs.some(k => !it.vars?.he?.[k])) continue
    const id = `pt_${it.pid}_${d.id}`, own = { ...(over[id] || {}) }, tail = it.label ? ` · ${it.label}` : ''
    if ([EN_FALLBACK, OLD_EN_FALLBACK].includes(own.en)) delete own.en   // our own stand-in, saved along with an edit of the Hebrew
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
