// How the content pages are laid out: which guides sit together, which drawing or picture opens each page, and the few words the
// layout itself needs. The pages' own texts stay in guides / services / areas / tools / company. Every string has he + en.
export const GUIDE_GROUPS = [
  { id: 'buy', color: '#e6d5b3', lead: 'land-due-diligence-checklist', slugs: ['land-due-diligence-checklist', 'agricultural-vs-residential-land', 'plot-price-components', 'self-build-plot-checklist', 'agricultural-land-investment', 'land-investment-red-flags', 'tabu-vs-ila-leasehold', 'undivided-land-musha', 'buying-a-nahala', 'rmi-tenders-and-private-land', 'buying-land-in-israel-as-a-foreigner'],
    he: { title: 'קונים קרקע', p: 'מה בודקים, מה משלמים ומתי עדיף לוותר.' }, en: { title: 'Buying land', p: 'What to check, what you pay, and when to walk away.' } },
  { id: 'sell', color: '#b9c3f3', lead: 'how-to-sell-property', slugs: ['how-to-sell-property', 'documents-to-sell-property', 'property-valuation', 'how-to-sell-land', 'betterment-levy-guide', 'combination-deal-for-landowners'],
    he: { title: 'מוכרים נכס', p: 'מהמחיר הראשון ועד הרישום על שם הקונה.' }, en: { title: 'Selling a property', p: 'From the first price to registration in the buyer’s name.' } },
  { id: 'build', color: '#dfc598', lead: 'rezoning-process', slugs: ['rezoning-process', 'how-to-check-building-rights', 'what-is-real-estate-development', 'developer-vs-contractor', 'construction-supervision'],
    he: { title: 'מתכננים ובונים', p: 'זכויות, אישורים, ומי אחראי על מה באתר.' }, en: { title: 'Planning and building', p: 'Rights, approvals, and who answers for what on site.' } },
  { id: 'local', color: '#cfd6fa', lead: 'havatzelet-north-netanya-tamal-1071', slugs: ['havatzelet-north-netanya-tamal-1071', 'hod-hasharon-1202-land', 'kfar-saba-ben-yehuda-north-land', 'raanana-west-land'],
    he: { title: 'תוכניות בשרון', p: 'ארבעה מתחמים, ואיפה כל תוכנית עומדת.' }, en: { title: 'Plans in the Sharon', p: 'Four compounds, and where each plan stands.' } },
]
export const groupOf = slug => GUIDE_GROUPS.find(g => g.slugs.includes(slug))

/** what opens each page: plate = a drawing (lib/glossary-art.js, or one of the three extra ones there), map = the Sharon map on that town, img = a picture of ours */
export const ART = {
  guide: {
    'land-due-diligence-checklist': { plate: 'tabu' }, 'agricultural-vs-residential-land': { plate: 'land-thawing' }, 'plot-price-components': { plate: 'purchase-tax' }, 'self-build-plot-checklist': { plate: 'detached-house' },
    'agricultural-land-investment': { plate: 'agricultural-land' }, 'land-investment-red-flags': { plate: 'caveat' }, 'tabu-vs-ila-leasehold': { plate: 'local-committee' }, 'undivided-land-musha': { plate: 'musha' },
    'buying-a-nahala': { plate: 'nahala' }, 'rmi-tenders-and-private-land': { plate: 'gush-helka' }, 'buying-land-in-israel-as-a-foreigner': { plate: 'foreign-buyer' },
    'how-to-sell-property': { plate: 'exclusivity' }, 'documents-to-sell-property': { plate: 'memorandum-of-understanding' }, 'property-valuation': { plate: 'appraiser' }, 'how-to-sell-land': { plate: 'private-land' },
    'betterment-levy-guide': { plate: 'betterment-levy' }, 'combination-deal-for-landowners': { plate: 'combination-deal' },
    'rezoning-process': { plate: 'rezoning' }, 'how-to-check-building-rights': { plate: 'building-rights' }, 'what-is-real-estate-development': { plate: 'developer' }, 'developer-vs-contractor': { plate: 'contractor' }, 'construction-supervision': { plate: 'supervisor' },
    'havatzelet-north-netanya-tamal-1071': { map: 'netanya' }, 'hod-hasharon-1202-land': { map: 'hod-hasharon' }, 'kfar-saba-ben-yehuda-north-land': { map: 'kfar-saba' }, 'raanana-west-land': { map: 'raanana' },
  },
  service: {
    'land-brokerage': { plate: 'private-land' }, 'real-estate-development': { plate: 'rezoning' }, 'sell-your-property': { plate: 'exclusivity' }, 'rent-your-property': { plate: 'yield' },
    'land-investment': { plate: 'land-thawing' }, 'project-marketing': { plate: 'boutique-project' }, 'project-management-supervision': { plate: 'contractor' }, 'land-for-sale': { plate: 'gush-helka' },
  },
  tool: { 'purchase-tax-calculator': { plate: 'purchase-tax' }, 'seller-net-proceeds-calculator': { plate: 'capital-gains-tax' } },
}
/** the photographs of the towns (the same ones the homepage shows) */
export const TOWN_PHOTO = { 'hod-hasharon': ['/img/hod-hasharon.webp', 798, 580], 'kfar-saba': ['/img/kfar-saba.webp', 765, 519], raanana: ['/img/raanana.webp', 694, 424], herzliya: ['/img/herzliya.webp', 900, 606] }

export const COPY = {
  he: {
    menu: 'תפריט', map: 'מפה סכמטית', sea: 'הים התיכון', km: 'ק״מ', view: name => `מבט על ${name}`, inThis: 'בעמוד הזה',
    guides: n => `${n} מדריכים`, qa: n => `${n} שאלות`, find: 'חיפוש בשאלות', findHint: 'למשל: מס שבח, תב״ע, בלעדיות', none: 'לא מצאנו שאלה כזו.', noneAsk: 'שאלו אותנו בוואטסאפ', noneText: 'שלום, חיפשתי באתר תשובה לשאלה: ', found: n => (n === 1 ? 'שאלה אחת' : `${n} שאלות`),
    fullPage: 'לעמוד המלא', trust: 'למה אפיק הנחל', openTool: 'למחשבון', call: 'חייגו', footLine: 'הנגר 24, הוד השרון',
  },
  en: {
    menu: 'Menu', map: 'Sketch map', sea: 'Mediterranean', km: 'km', view: name => `A view of ${name}`, inThis: 'On this page',
    guides: n => `${n} guides`, qa: n => `${n} questions`, find: 'Search the questions', findHint: 'For example: purchase tax, zoning, exclusivity', none: 'We do not have that question yet.', noneAsk: 'Ask us on WhatsApp', noneText: 'Hello, I was looking on your site for an answer to: ', found: n => (n === 1 ? '1 question' : `${n} questions`),
    fullPage: 'Read the full page', trust: 'Why Afik Hanahal', openTool: 'Open the calculator', call: 'Call', footLine: '24 HaNagar St., Hod Hasharon',
  },
}

/** the build fails on a guide without a group or a page without a picture */
export function pageErrors({ guides, services, tools, plates }) {
  const errs = [], n = new Map()
  for (const g of GUIDE_GROUPS) { if (!g.slugs.includes(g.lead)) errs.push(`${g.id}: the lead is not one of its guides`); for (const s of g.slugs) n.set(s, (n.get(s) || 0) + 1) }
  for (const p of guides) if (n.get(p.slug) !== 1) errs.push(`guide ${p.slug}: must be in exactly one group of GUIDE_GROUPS (content/site-pages.mjs)`)
  for (const s of n.keys()) if (!guides.some(p => p.slug === s)) errs.push(`GUIDE_GROUPS: no such guide ${s}`)
  for (const [type, list] of [['guide', guides], ['service', services], ['tool', tools]]) for (const p of list) {
    const a = ART[type][p.slug]
    if (!a) errs.push(`${type} ${p.slug}: no picture in ART (content/site-pages.mjs)`)
    else if (a.plate && !plates[a.plate]) errs.push(`${type} ${p.slug}: no drawing called ${a.plate}`)
  }
  return errs
}
