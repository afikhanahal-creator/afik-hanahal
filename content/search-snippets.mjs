// Search-result snippets (title + meta description) for pages that ALREADY rank on Google's first page but get few clicks.
// Evidence (Search Console, 17.11–4.12.2026): position ≤ 15, ≥ 60 impressions, CTR ≤ 2%. The page's own description stays the
// card text and DefinedTerm text; only the <title> / meta description / og change. Rules (checked by scripts/build-content.mjs):
// the page must exist, title (optional) ≤ 60 characters, description 70–155, both languages are independent (only the ranking one is listed).
// Lost in a bad merge on 2026-12-06 and restored on 2026-12-27. That morning 13 of these pages got newer titles written for their
// exact searches, so only their description is here; an entry without `title` keeps the page's own metaTitle.
// Every promise in a snippet must be on the page itself. Re-check CTR in Search Console ~4 weeks after a change before touching again.
export const SEARCH_SNIPPETS = {
  // pos 5.1 · 762 impressions · 0.9% CTR
  'guide/developer-vs-contractor/en': {
    desc: 'The developer owns the project and its risk; the contractor builds it for a price. A comparison table, liability to buyers, and tips for landowners.',
  },
  // pos 8.7 · 368 impressions · 0.5%
  'glossary/penthouse/he': {
    desc: 'פנטהאוז אמיתי = הקומה העליונה, לרוב דירה אחת עם גג פרטי. מה נחשב מיני-פנטהאוז ומה כדאי לבדוק לפני שקונים.',
  },
  // pos 14.1 · 254 impressions · 1.2%
  'glossary/brokerage-fee/he': {
    desc: 'כ-2% + מע"מ ממחיר המכירה מכל צד, ובשכירות חודש שכירות + מע"מ. מתי חייבים לשלם, ומתי לא: הזמנה בכתב והגורם היעיל.',
  },
  // pos 10.3 · 125 impressions · 0%
  'tool/purchase-tax-calculator/en': {
    title: 'Israel Purchase Tax Calculator 2026 | Afik Hanahal',
    desc: 'Work out Israeli purchase tax in seconds: single home, additional home or land (6%). Bracket-by-bracket breakdown and effective rate. Free, no sign-up.',
  },
  // pos 10 · 117 impressions · 0%
  'glossary/exclusivity/he': {
    desc: 'מתווך אחד משווק את הנכס לתקופה קצובה, ובתמורה החוק מחייב אותו בפעולות שיווק ממשיות. מה לבדוק לפני שחותמים.',
  },
  // pos 7.9 · 116 impressions · 0.9%
  'glossary/tama-38/en': {
    desc: 'TAMA 38 gave extra building rights for reinforcing old buildings. It has expired: what that means for owners and which local plans replaced it.',
  },
  // pos 9.8 · 108 impressions · 1.9%
  'glossary/brokerage-fee/en': {
    desc: 'About 2% + VAT of the sale price from each side, or one month\'s rent + VAT for rentals. When the fee is owed and when it is not.',
  },
  // pos 6.1 · 108 impressions · 0%
  'glossary/urban-renewal/en': {
    desc: 'How urban renewal works in Israel: pinui-binui, TAMA 38 (now ended) and its local alternatives, and what a developer gets in return for the rebuild.',
  },
  // pos 6.8 · 105 impressions · 1%
  'glossary/betterment-levy/en': {
    desc: 'The local committee takes 50% of the rise in land value from a new plan or relief, paid on sale or building permit. How it is worked out, in plain English.',
  },
  // pos 9 · 80 impressions · 0%
  'glossary/supervisor/en': {
    title: 'Construction Supervisor in Israel: Do You Need One?',
    desc: 'A supervisor works for you, not the contractor: checks the build against the drawings and contract, approves invoices and tracks schedule and quality.',
  },
  // pos 10.5 · 79 impressions · 0%
  'glossary/agricultural-land/en': {
    desc: 'Not without rezoning. What agricultural zoning means, why buying it is a bet on future planning, and what to check before you invest.',
  },
  // pos 9.6 · 76 impressions · 0%
  'glossary/tabu/en': {
    desc: 'The Tabu is Israel\'s Land Registry. A Tabu extract shows who owns a property and which mortgages, liens and notes are registered on it.',
  },
  // pos 5.2 · 72 impressions · 2.8%
  'glossary/gush-helka/en': {
    desc: 'Every plot in Israel has a block (gush) and parcel (helka) number. What they mean, how to find them, and how to use them to pull a Tabu extract.',
  },
  // pos 8.5 · 63 impressions · 0%
  'glossary/exclusivity/en': {
    desc: 'One broker markets your property for a set period, and the law requires real marketing work in return. What it obliges and what to check before signing.',
  },
  // pos 11.5 · 63 impressions · 0%
  'glossary/penthouse/en': {
    desc: 'A true penthouse is the top floor, usually one unit with a private roof. What counts as a mini-penthouse and what to check before you buy.',
  },
}

export const SNIPPET_LIMITS = { title: 60, descMin: 70, descMax: 155 }
