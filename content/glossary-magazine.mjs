// The glossary as a magazine (/glossary/): its chapters, one plain line per term, the words people type for it, and the
// comparisons. The terms themselves (definition, article, FAQ) stay in content/glossary.mjs. Every string has he + en.
// `one` = the shortest honest answer, taken from the term's own article; no new facts are introduced here.
export const CHAPTERS = [
  { id: 'land', color: '#e6d5b3', art: '#e6c78c', lead: 'tabu', slugs: ['tabu', 'gush-helka', 'private-land', 'agricultural-land'],
    he: { nav: 'קרקע ורישום', title: 'קרקע ורישום', intro: 'לפני המחיר ולפני התוכניות: מה בדיוק נמכר, ועל שם מי זה רשום.' },
    en: { nav: 'Land & title', title: 'Land and title', intro: 'Before the price and before the plans: what exactly is being sold, and whose name is on it.' } },
  { id: 'planning', color: '#b9c3f3', lead: 'taba', slugs: ['taba', 'building-rights', 'building-permit', 'rezoning', 'land-thawing', 'local-committee', 'district-committee', 'vatmal'], compare: 'permit',
    he: { nav: 'תכנון והיתרים', title: 'תכנון והיתרים', intro: 'מה מותר לבנות, כמה, ומי מחליט. כאן נקבע רוב הערך של קרקע.' },
    en: { nav: 'Planning', title: 'Planning and permits', intro: 'What may be built, how much, and who decides. This is where most of a plot’s value is set.' } },
  { id: 'deal', color: '#ecdfc8', art: '#e6bf78', flip: true, lead: 'brokerage-fee', slugs: ['brokerage-fee', 'exclusivity', 'memorandum-of-understanding', 'caveat', 'appraiser', 'combination-deal', 'purchase-group'],
    he: { nav: 'העסקה', title: 'העסקה', intro: 'המסמכים, האנשים והמבנים שבין לחיצת היד לבין המפתח.' },
    en: { nav: 'The deal', title: 'The deal', intro: 'The documents, people and structures between the handshake and the keys.' } },
  { id: 'money', color: '#a4b0ec', art: '#7f8cdb', lead: 'betterment-levy', slugs: ['betterment-levy', 'capital-gains-tax', 'purchase-tax', 'yield'], compare: 'taxes',
    he: { nav: 'מיסים ותשואה', title: 'מיסים ותשואה', intro: 'שלושה תשלומים עם שמות דומים, ומספר אחד שאומר אם זה השתלם.' },
    en: { nav: 'Tax & yield', title: 'Tax and yield', intro: 'Three payments with confusingly similar names, and the one number that says whether it paid off.' } },
  { id: 'homes', color: '#dfc598', art: '#d3a763', lead: 'penthouse', slugs: ['penthouse', 'detached-house', 'boutique-project', 'developer', 'contractor', 'supervisor'],
    he: { nav: 'בתים ובונים', title: 'בתים, ומי שבונה אותם', intro: 'סוגי הבתים שתפגשו במודעות, ושלושת האנשים שאחראים על כל פרויקט.' },
    en: { nav: 'Homes & builders', title: 'Homes, and who builds them', intro: 'The kinds of homes you meet in listings, and the three people behind every project.' } },
  { id: 'renewal', color: '#cfd6fa', art: '#a9b5f0', flip: true, lead: 'pinui-binui', slugs: ['pinui-binui', 'urban-renewal', 'tama-38'],
    he: { nav: 'התחדשות עירונית', title: 'התחדשות עירונית', intro: 'בניין ישן, זכויות חדשות. מה עוד אפשרי אחרי שתמ"א 38 הסתיימה.' },
    en: { nav: 'Urban renewal', title: 'Urban renewal', intro: 'An old building, new rights. What is still possible now that TAMA 38 has ended.' } },
]

/** color = the chapter's ground; art = the stronger tone its drawings are marked with; flip = the lead drawing on the other side */
/** one = the line on the hub; find = what people type when they mean this term */
export const TERMS = {
  tabu: { he: { one: 'המרשם שמראה מי הבעלים, ומה רובץ על הנכס.', find: 'נסח טאבו, לשכת רישום המקרקעין, רישום בטאבו, בעלות, משכנתה' }, en: { one: 'The register that shows who owns a property, and what is registered against it.', find: 'land registry, nesach, extract, ownership, title deed' } },
  'gush-helka': { he: { one: 'תעודת הזהות של כל קרקע בישראל.', find: 'מספר גוש, מספר חלקה, איתור כתובת, תת חלקה, מפה' }, en: { one: 'The ID number of every piece of land in Israel.', find: 'gush helka, parcel number, block number, address lookup' } },
  'private-land': { he: { one: 'קרקע שרשומה בטאבו על שם אנשים, לא על שם המדינה.', find: 'טאבו פרטי, רשות מקרקעי ישראל, רמי, חכירה, מינהל' }, en: { one: 'Land registered to people, not to the state.', find: 'freehold, israel land authority, ila, leasehold' } },
  'agricultural-land': { he: { one: 'קרקע לעיבוד. בלי שינוי ייעוד לא בונים עליה בית.', find: 'שדה, השקעה בקרקע, חקלאי, מושב, נחלה' }, en: { one: 'Land for farming. Without rezoning, no house goes up on it.', find: 'farmland, field, land investment, moshav' } },
  taba: { he: { one: 'חוקת המגרש: מה מותר לבנות, ואיפה.', find: 'תבע, תוכנית בניין עיר, תשריט, תקנון, תוכנית מפורטת, תוכנית מתאר' }, en: { one: 'The plot’s constitution: what may be built, and where.', find: 'zoning plan, town plan, tochnit binyan ir, outline plan' } },
  'building-rights': { he: { one: 'כמה מותר לבנות על המגרש: שטחים, קומות ויחידות דיור.', find: 'אחוזי בנייה, שטח עיקרי, שטח שירות, תכסית, קווי בניין, יחידות דיור' }, en: { one: 'How much may be built on the plot: floor area, storeys and units.', find: 'far, floor area, coverage, setbacks, building percentages' } },
  'building-permit': { he: { one: 'הרישיון לבנות. בלעדיו אסור להתחיל.', find: 'היתר, רישיון בנייה, טופס 4, תעודת גמר, רישוי זמין, תיק מידע' }, en: { one: 'The licence to build. Without it, work may not start.', find: 'heter bniya, form 4, completion certificate, licence' } },
  rezoning: { he: { one: 'הרגע שבו קרקע מקבלת שימוש חדש.', find: 'שינוי יעוד, שינוי תבע, מחקלאות למגורים' }, en: { one: 'The moment land is given a new use.', find: 'change of use, land use, shinui yiud' } },
  'land-thawing': { he: { one: 'מילה של השוק לשינוי ייעוד, לא מונח משפטי.', find: 'קרקע מופשרת, הפשרה, קרקע בהפשרה' }, en: { one: 'The market’s word for rezoning, not a legal term.', find: 'hafshara, thawed land, released land' } },
  'local-committee': { he: { one: 'נותנת היתרים, וגובה את היטל ההשבחה.', find: 'ועדה מקומית, עירייה, הנדסה, מהנדס העיר, הקלה' }, en: { one: 'Issues permits, and collects the betterment levy.', find: 'municipality, planning department, city engineer' } },
  'district-committee': { he: { one: 'הדרג שמעל: כאן מאשרים שינוי ייעוד.', find: 'ועדה מחוזית, מחוז מרכז, ערר, התנגדויות, הפקדה' }, en: { one: 'One level up: where rezoning is approved.', find: 'district planning, appeal, objections' } },
  vatmal: { he: { one: 'המסלול הארצי המהיר לשכונות גדולות.', find: 'ותמל, מתחמים מועדפים לדיור, הוועדה הארצית' }, en: { one: 'The fast national track for large new neighbourhoods.', find: 'preferred housing sites, national committee' } },
  'brokerage-fee': { he: { one: 'כמה משלמים למתווך, ומתי הוא זכאי לזה.', find: 'עמלת תיווך, עמלה, מתווך, כמה לוקח מתווך, אחוז' }, en: { one: 'What a broker is paid, and when the fee is due.', find: 'commission, agent fee, realtor, percent' } },
  exclusivity: { he: { one: 'מתווך אחד, לתקופה מוגדרת, שחייב לשווק באמת.', find: 'הסכם בלעדיות, מתווך בלעדי, חוזה בלעדיות' }, en: { one: 'One broker, for a set period, who is obliged to market.', find: 'exclusive agreement, exclusive broker, sole agent' } },
  'memorandum-of-understanding': { he: { one: 'דף אחד שעלול להיות חוזה לכל דבר.', find: 'זכרון דברים, הסכם ראשוני, חוזה מכר, מקדמה' }, en: { one: 'One page that can turn out to be a binding contract.', find: 'zichron dvarim, mou, preliminary agreement' } },
  caveat: { he: { one: 'שלט בטאבו שאומר: הנכס כבר הובטח למישהו.', find: 'הערת אזהרה, רישום הערה, הגנה על הקונה' }, en: { one: 'A sign in the register that says: already promised to someone.', find: 'hearat azhara, warning note, cautionary note' } },
  appraiser: { he: { one: 'מי שקובע כמה הנכס שווה, ויכול להסביר למה.', find: 'שמאי, שומה, הערכת שווי, כמה שווה הדירה' }, en: { one: 'The person who says what it is worth, and can explain why.', find: 'valuation, valuer, how much is my home worth' } },
  'combination-deal': { he: { one: 'נותנים קרקע, מקבלים דירות.', find: 'קומבינציה, עסקה עם יזם, אחוזי קומבינציה, בעלי קרקע' }, en: { one: 'You give land, you get apartments.', find: 'kombinatzia, land for apartments, landowner' } },
  'purchase-group': { he: { one: 'קונים ובונים יחד, ונושאים יחד בסיכון.', find: 'קבוצת רכישה, התארגנות, חברי קבוצה' }, en: { one: 'Buying and building together, and carrying the risk together.', find: 'kvutzat rechisha, buyers group' } },
  'betterment-levy': { he: { one: 'חצי מעליית הערך שיצרה תוכנית חדשה.', find: 'היטל השבחה, השבחה, מס השבחה, תשלום לעירייה' }, en: { one: 'Half of the value a new plan added.', find: 'heitel hashbacha, improvement levy, municipality' } },
  'capital-gains-tax': { he: { one: 'מס על הרווח מהמכירה, לא על המחיר.', find: 'מס שבח, שבח, פטור ממס שבח, מכירת דירה, מיסוי מקרקעין' }, en: { one: 'Tax on the profit from a sale, not on the price.', find: 'mas shevach, appreciation tax, selling tax' } },
  'purchase-tax': { he: { one: 'המס של הקונה. דירה יחידה וקרקע הן סיפור אחר.', find: 'מס רכישה, מדרגות מס רכישה, דירה ראשונה, דירה שנייה' }, en: { one: 'The buyer’s tax. A first home and a plot are different stories.', find: 'mas rechisha, stamp duty, brackets, second home' } },
  yield: { he: { one: 'כמה הנכס מכניס בשנה, ביחס למה שעלה.', find: 'תשואה, תשואה משכירות, החזר השקעה, נטו ברוטו' }, en: { one: 'What a property earns in a year, against what it cost.', find: 'return, roi, rental yield, gross net' } },
  penthouse: { he: { one: 'הקומה האחרונה, עם גג פרטי. היתר הם מונחי שיווק.', find: 'מיני פנטהאוז, דופלקס גג, דירת גג, מרפסת גג' }, en: { one: 'The top floor, with a private roof. The rest is marketing.', find: 'mini penthouse, roof apartment, duplex, terrace' } },
  'detached-house': { he: { one: 'בית על מגרש משלו, וחלק גדול מהערך הוא הקרקע.', find: 'וילה, קוטג, דו משפחתי, צמוד קרקע, בית פרטי' }, en: { one: 'A house on its own plot, and much of the value is the land.', find: 'villa, cottage, semi detached, private house' } },
  'boutique-project': { he: { one: 'מעט דירות, הרבה תשומת לב.', find: 'בניין בוטיק, פרויקט קטן, פרויקט חדש' }, en: { one: 'Few homes, a lot of attention.', find: 'boutique building, small project, new project' } },
  developer: { he: { one: 'מי שמחבר קרקע, תכנון, כסף ובנייה, ונושא בסיכון.', find: 'יזם, יזמות, חברה יזמית' }, en: { one: 'The one who joins land, planning, money and construction, and carries the risk.', find: 'yazam, entrepreneur, development company' } },
  contractor: { he: { one: 'מי שבונה בפועל, לפי חוזה, מפרט ולוח זמנים.', find: 'קבלן, קבלן רשום, פנקס הקבלנים, קבלן ביצוע' }, en: { one: 'The one who actually builds, to a contract, a specification and a schedule.', find: 'kablan, builder, registered contractor' } },
  supervisor: { he: { one: 'העיניים שלכם באתר הבנייה.', find: 'מפקח, פיקוח בנייה, ניהול פרויקט, פיקוח על קבלן' }, en: { one: 'Your eyes on the building site.', find: 'site inspector, construction supervision, project manager' } },
  'pinui-binui': { he: { one: 'הורסים מתחם שלם וחוזרים לדירה חדשה.', find: 'פינוי בינוי, הריסה, דייר סרבן, מתחם' }, en: { one: 'A whole compound comes down, and residents return to new homes.', find: 'evacuate rebuild, demolition, compound' } },
  'urban-renewal': { he: { one: 'השם הכולל לכל המסלולים שמחדשים בניין ישן.', find: 'התחדשות, חיזוק מבנים, הריסה ובנייה' }, en: { one: 'The umbrella name for every track that renews an old building.', find: 'renewal, regeneration, reinforcement' } },
  'tama-38': { he: { one: 'הסתיימה במאי 2026. מה בא במקומה.', find: 'תמא 38, תמ"א, חיזוק מפני רעידות אדמה, תוכנית חליפית' }, en: { one: 'Ended in May 2026. What replaces it.', find: 'tama 38, earthquake, seismic, replacement plan' } },
}

/** three things people mix up, side by side; every cell repeats what the terms' own articles say */
export const COMPARE = {
  permit: {
    slugs: ['taba', 'building-rights', 'building-permit'],
    he: { title: 'תוכנית, זכויות, היתר', p: 'שלושה שלבים שנשמעים אותו דבר. כל אחד עונה על שאלה אחרת.', rows: [
      ['השאלה', ['מה מותר לבנות כאן בכלל?', 'כמה מותר לבנות?', 'אפשר להתחיל לבנות?']],
      ['מי קובע', ['מוסדות התכנון, בתוכנית מאושרת', 'התב"ע שחלה על המגרש', 'הוועדה המקומית']],
      ['איפה בודקים', ['אתר מינהל התכנון, לפי גוש וחלקה', 'תיק מידע מהוועדה המקומית', 'מערכת רישוי זמין']]] },
    en: { title: 'Plan, rights, permit', p: 'Three stages that sound alike. Each one answers a different question.', rows: [
      ['The question', ['What may be built here at all?', 'How much may be built?', 'May we start building?']],
      ['Who decides', ['The planning institutions, in an approved plan', 'The TABA that applies to the plot', 'The local committee']],
      ['Where to check', ['The Planning Administration site, by block and parcel', 'An information file from the local committee', 'The Rishui Zamin system']]] },
  },
  taxes: {
    slugs: ['betterment-levy', 'capital-gains-tax', 'purchase-tax'],
    he: { title: 'שלושה תשלומים, שלושה כיסים', p: 'השמות דומים. מי משלם, למי ועל מה: לגמרי לא.', rows: [
      ['מי משלם', ['בעל הנכס, במכירה או בקבלת היתר', 'המוכר', 'הקונה']],
      ['למי', ['לוועדה המקומית', 'למדינה', 'למדינה']],
      ['על מה', ['עליית השווי שיצרה תוכנית', 'הרווח מהמכירה', 'מחיר הקנייה']],
      ['כמה', ['50% מעליית השווי', '25% מהשבח הריאלי, ליחיד', 'מדרגות לדירה, 6% על קרקע']]] },
    en: { title: 'Three payments, three pockets', p: 'The names are alike. Who pays, to whom and on what are not.', rows: [
      ['Who pays', ['The owner, on a sale or a permit', 'The seller', 'The buyer']],
      ['To whom', ['The local committee', 'The state', 'The state']],
      ['On what', ['The value a plan added', 'The profit from the sale', 'The purchase price']],
      ['How much', ['50% of the increase in value', '25% of the real gain, for an individual', 'Brackets for a home, 6% on land']]] },
  },
}

export const COPY = {
  he: {
    search: 'איזה מונח לחפש?', searchHint: 'למשל: נסח טאבו, מס שבח, מיני פנטהאוז', none: 'אין אצלנו מונח כזה עדיין.', noneAsk: 'שאלו אותנו בוואטסאפ', noneText: 'שלום, חיפשתי במילון שלכם הסבר על המונח: ', results: n => (n === 1 ? 'מונח אחד' : `${n} מונחים`), clear: 'ניקוי החיפוש',
    count: n => `${n} מונחים`, updated: 'עודכן', town: 'תשעה מונחים גרים בעיר הזו. לחצו על שלט.', chapters: 'פרקים', full: 'לערך המלא',
    az: 'מא׳ עד ת׳', azP: 'כל המונחים, עם ההגדרה המלאה.', letters: 'קפיצה לאות',
    quoteFrom: 'מתוך', quote: { slug: 'land-thawing', text: 'כשאומרים שהקרקע מופשרת, השאלה הנכונה היא: איזו תוכנית, באיזה שלב, ומי אישר אותה.' },
    listH: 'מהמילון לשטח', listP: 'נכסים שאנחנו משווקים עכשיו.', listAll: 'לכל הנכסים',
    p605: { h: 'מגרש 605, חבצלת השרון', p: 'הפרויקט שלנו בצפון נתניה: דירות חדשות במתחם שתוכנן במסלול הוותמ"ל. כל מה שקראתם כאן על תכנון והיתרים, בפרויקט אחד.', a: 'לעמוד הפרויקט', alt: 'הדמיה של פרויקט מגרש 605 בחבצלת השרון, בשעת ערב', credit: 'הדמיה' },
    guidesH: 'רוצים להעמיק?', guides: ['how-to-sell-property', 'land-due-diligence-checklist', 'property-valuation'],
    toc: 'בעמוד הזה', other: 'מחפשים מונח אחר?', next: 'המונח הבא', prev: 'המונח הקודם', back: 'לכל המונחים', portrait: 'ישראל בן-יהודה, מייסד אפיק הנחל', here: t => `נכסים אצלנו: ${t}`,
  },
  en: {
    search: 'Which term are you looking for?', searchHint: 'For example: Tabu extract, purchase tax, penthouse', none: 'We do not have that term yet.', noneAsk: 'Ask us on WhatsApp', noneText: 'Hello, I was looking in your glossary for an explanation of: ', results: n => (n === 1 ? '1 term' : `${n} terms`), clear: 'Clear the search',
    count: n => `${n} terms`, updated: 'Updated', town: 'Nine of the terms live in this town. Pick a sign.', chapters: 'Chapters', full: 'Read the full entry',
    az: 'A to Z', azP: 'Every term, with its full definition.', letters: 'Jump to a letter',
    quoteFrom: 'From', quote: { slug: 'land-thawing', text: 'When someone says the land is “thawed”, the right question is: which plan, at what stage, and who approved it.' },
    listH: 'From the glossary to the ground', listP: 'Properties we are marketing now.', listAll: 'All properties',
    p605: { h: 'Plot 605, Havatzelet HaSharon', p: 'Our project in north Netanya: new apartments in a compound planned on the Vatmal track. Everything you read here about planning and permits, in one project.', a: 'See the project', alt: 'Rendering of the Plot 605 project in Havatzelet HaSharon at dusk', credit: 'Rendering' },
    guidesH: 'Want to go deeper?', guides: ['how-to-sell-property', 'land-due-diligence-checklist', 'property-valuation'],
    toc: 'On this page', other: 'Looking for another term?', next: 'Next term', prev: 'Previous term', back: 'All terms', portrait: 'Israel Ben-Yehuda, founder of Afik Hanahal', here: t => `On our books: ${t}`,
  },
}

/** the short name on a sign of the cover and in the search */
export const SHORT = {
  he: { 'local-committee': 'ועדה מקומית', 'detached-house': 'בית פרטי', 'building-permit': 'היתר בנייה' },
  en: { 'local-committee': 'Local committee', 'detached-house': 'Detached house', 'gush-helka': 'Gush-helka' },
}
/** which of our own properties belong on a term's page (lib/area-listings.js glossaryListings) */
export const LISTING_KIND = { penthouse: 'penthouse', 'detached-house': 'house', 'private-land': 'land', 'agricultural-land': 'land', 'building-rights': 'land', rezoning: 'land' }

export const chapterOf = slug => CHAPTERS.find(c => c.slugs.includes(slug))
/** what is missing or doubled between this file and content/glossary.mjs ([] = complete); the build fails on anything here */
export function magazineErrors(glossary, plates) {
  const errs = [], all = CHAPTERS.flatMap(c => c.slugs), known = new Set(glossary.map(t => t.slug))
  for (const s of known) {
    if (all.filter(x => x === s).length !== 1) errs.push(`${s}: must be in exactly one chapter`)
    for (const l of ['he', 'en']) if (!TERMS[s]?.[l]?.one || !TERMS[s]?.[l]?.find) errs.push(`${s}: missing ${l} line`)
    if (plates && !plates[s]) errs.push(`${s}: no drawing in lib/glossary-art.js`)
  }
  for (const s of [...all, ...Object.keys(TERMS)]) if (!known.has(s)) errs.push(`${s}: not a term in content/glossary.mjs`)
  for (const c of CHAPTERS) if (!c.slugs.includes(c.lead)) errs.push(`${c.id}: the lead term is not in the chapter`)
  return errs
}
