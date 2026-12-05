// DRAFTS — pages written for the land / plots search demand (research 2026-12-05: competitor and query gaps), waiting for the
// office's approval. The build renders them at /drafts/<hub>/<slug>/ with "noindex, nofollow" (and the X-Robots-Tag header,
// vercel.json; robots.txt disallows /drafts/), never in the sitemap, the hubs or llms.txt. To publish one: move its object into
// the matching file (guides.mjs / services.mjs), drop `draft` / `target` / `why`, and set `updated`.
// Facts only from what is general and verifiable (planning law terms, official systems); no prices, no promised returns.
const U = '2026-12-05'
export const DRAFTS = [
  // ── 1. buyers looking for a plot (commercial intent: "מגרשים למכירה" / "קרקעות למכירה") ───────────────────────────────
  {
    type: 'service', slug: 'land-for-sale', cta: 'buy', updated: U, draft: true, listings: true,
    target: { he: 'מגרשים למכירה בשרון · קרקעות למכירה במרכז', en: 'plots / land for sale in Israel' },
    why: 'אין עמוד שמדבר אל מי שמחפש לקנות מגרש. יד2 ומדלן מדורגים עם מודעות בודדות שמתחלפות; עמוד קבוע עם ההיצע העדכני, מה בודקים והטופס יכול להחזיק את הביטוי.',
    related: { services: ['land-brokerage', 'land-investment'], areas: ['sharon-region', 'hod-hasharon', 'central-israel'], guides: ['land-due-diligence-checklist', 'agricultural-land-investment'], glossary: ['private-land', 'agricultural-land', 'taba', 'building-rights', 'tabu'], tools: ['purchase-tax-calculator'] },
    he: {
      h1: 'מגרשים וקרקעות למכירה בשרון ובמרכז', cardTitle: 'מגרשים וקרקעות למכירה',
      metaTitle: 'מגרשים וקרקעות למכירה בשרון ובמרכז | אפיק הנחל',
      description: 'מגרשים וקרקעות פרטיות למכירה בשרון ובמרכז: ההיצע שאנחנו משווקים כרגע, מה בודקים לפני שקונים מגרש, ואיך מקבלים התראה על מגרש שמתאים לכם.',
      summary: 'אנחנו משווקים מגרשים וקרקעות פרטיות בשרון ובמרכז מטעם הבעלים, ובודקים כל קרקע **לפני** שהיא מוצעת: בעלות בטאבו, ייעוד לפי התב"ע וזכויות בנייה. כאן מופיע ההיצע העדכני; כשאין מגרש שמתאים לכם, משאירים פרטים ואנחנו חוזרים כשמגיע אחד.',
      sections: [
        { h2: 'מה מוצע עכשיו', html: '<div id="land-now" data-lang="he"><p><a href="/properties/">לכל הנכסים שבשיווק →</a></p></div>' },
        { h2: 'איזה מגרש אתם מחפשים?', bullets: [
          '**מגרש לבית פרטי** — מגרש בייעוד מגורים עם זכויות בנייה מאושרות, שאפשר להגיש עליו בקשה להיתר.',
          '**קרקע להשקעה** — קרקע שייעודה עוד לא מגורים. יכולה להשתלם, אבל רק כשיש תוכנית מאושרת או מקודמת שאפשר לבדוק במסמכים. [מה חשוב לדעת](/guides/agricultural-land-investment/).',
          '**קרקע לפרויקט** — לחברות ולקבוצות: קרקע עם זכויות לבנייה רוויה, או בעלי קרקע שמחפשים שותף.',
        ] },
        { h2: 'מה אנחנו בודקים לפני שמגרש מוצע', steps: [
          '**בעלות** — נסח טאבו עדכני, שעבודים והערות אזהרה, ומבנה הבעלות (חלקה נפרדת או מושע).',
          '**ייעוד וזכויות** — התב"ע שחלה על החלקה, מה מותר לבנות, וכמה.',
          '**מגבלות** — דרכים, תשתיות, שימור וכל מה שיכול לשנות את השווי.',
          '**מחיר** — השוואה לעסקאות דומות, לא "מחיר לפי פוטנציאל".',
        ], paras: ['את הבדיקות האלה כדאי לעשות גם בעצמכם, עם עורך דין מקרקעין. [הצ\'קליסט המלא](/guides/land-due-diligence-checklist/).'] },
        { h2: 'כמה זה עולה מעבר למחיר', paras: ['למחיר הקרקע מתווספים מס רכישה (על קרקע — 6% מהמחיר, [מחשבון](/tools/purchase-tax-calculator/)), שכר עורך דין, ולעיתים היטלי פיתוח והיטל השבחה. בקרקע שאינה בייעוד מגורים, מימון בנקאי קשה יותר להשגה.'] },
      ],
      faq: [
        { q: 'איפה אפשר למצוא מגרשים למכירה בשרון?', a: 'אצל משווקי קרקעות מטעם בעלים, באתרי מודעות, ובמכרזים של רשות מקרקעי ישראל (לקרקע מדינה). אנחנו משווקים מגרשים וקרקעות פרטיות בשרון ובמרכז, ומעדכנים מי שהשאיר פרטים כשמגיע מגרש שמתאים לו.' },
        { q: 'מה ההבדל בין מגרש לבנייה לקרקע להשקעה?', a: 'מגרש לבנייה הוא בייעוד מגורים עם זכויות בנייה מאושרות. קרקע להשקעה היא בדרך כלל קרקע שייעודה עדיין לא מגורים (למשל חקלאית), והשווי שלה תלוי בשינוי ייעוד שלא בטוח שיקרה. [ההשוואה המלאה](/guides/agricultural-vs-residential-land/).' },
        { q: 'האם אתם גובים דמי תיווך מהקונה?', a: 'בכל עסקה חותמים על הזמנת שירותי תיווך בכתב לפני שמציגים את הנכס, ושם מופיעים התנאים. אפשר לשאול אותנו מראש.' },
      ],
    },
    en: {
      h1: 'Plots and land for sale in the Sharon region and Central Israel', cardTitle: 'Plots and land for sale',
      metaTitle: 'Plots and Land for Sale in the Sharon and Central Israel | Afik Hanahal',
      description: 'Private plots and land for sale in the Sharon region and Central Israel: what we are marketing now, what to check before buying a plot, and how to hear first when a matching plot comes up.',
      summary: 'We market private plots and land in the Sharon region and Central Israel on behalf of the owners, and check every property **before** it is offered: Tabu ownership, zoning designation and building rights. Current listings are below; if nothing fits yet, leave your details and we will get back to you when one does.',
      sections: [
        { h2: 'Available now', html: '<div id="land-now" data-lang="en"><p><a href="/en/properties/">All listings →</a></p></div>' },
        { h2: 'What kind of plot are you looking for?', bullets: [
          '**A plot for a private home** — residential designation with approved building rights, ready for a permit application.',
          '**Land as an investment** — land not yet designated for housing. It can pay off, but only where an approved or advancing plan can be checked in documents. [What to know](/en/guides/agricultural-land-investment/).',
          '**Land for a project** — for companies and groups: land with rights for multi-unit building, or owners looking for a partner.',
        ] },
        { h2: 'What we check before a plot is offered', steps: [
          '**Ownership** — a current Tabu extract, liens and caveats, and the ownership structure (a separate parcel or undivided shares).',
          '**Designation and rights** — the zoning plan that applies, what may be built and how much.',
          '**Constraints** — roads, infrastructure, conservation and anything else that changes value.',
          '**Price** — comparable deals, not "price by potential".',
        ], paras: ['Do these checks yourself too, with a real estate lawyer. [The full checklist](/en/guides/land-due-diligence-checklist/).'] },
        { h2: 'What it costs beyond the price', paras: ['On top of the price: purchase tax (on land, 6% of the price — [calculator](/en/tools/purchase-tax-calculator/)), legal fees, and sometimes development levies and a betterment levy. Bank financing is harder to obtain for land not designated for housing.'] },
      ],
      faq: [
        { q: 'Where can I find plots for sale in the Sharon region?', a: 'Through land marketers acting for owners, listing sites, and Israel Land Authority tenders (for state land). We market private plots and land in the Sharon and Central Israel and update people who left their details when a matching plot comes up.' },
        { q: 'What is the difference between a building plot and investment land?', a: 'A building plot is designated for housing with approved building rights. Investment land is usually land not yet designated for housing (for example agricultural), and its value depends on a rezoning that may not happen.' },
        { q: 'Do buyers pay a brokerage fee?', a: 'Every deal starts with a written brokerage order signed before a property is shown, which states the terms. Ask us in advance.' },
      ],
    },
  },

  // ── 2. "איך בודקים זכויות בנייה במגרש" — a step-by-step how-to (question intent, owned by info sites today) ──────────
  {
    type: 'guide', slug: 'how-to-check-building-rights', cta: 'land', updated: U, draft: true,
    target: { he: 'איך בודקים זכויות בנייה במגרש', en: 'how to check building rights on a plot in Israel' },
    why: 'שאלה שחוזרת אצל כל מי שקונה מגרש; היום עונים עליה אתרי מידע כלליים. אצלנו היא מופיעה רק כשאלה אחת בצ\'קליסט.',
    related: { services: ['land-brokerage', 'land-for-sale'], guides: ['land-due-diligence-checklist', 'rezoning-process'], glossary: ['taba', 'building-rights', 'gush-helka', 'local-committee', 'building-permit', 'vatmal'] },
    he: {
      h1: 'איך בודקים זכויות בנייה במגרש — שלב אחר שלב',
      metaTitle: 'איך בודקים זכויות בנייה במגרש? מדריך שלב אחר שלב | אפיק הנחל',
      description: 'איך יודעים מה מותר לבנות על מגרש: מאתרים גוש וחלקה, מוצאים את התב"ע שחלה עליו, קוראים את ההוראות והתשריט, ומאמתים מול הוועדה המקומית. מדריך מעשי.',
      summary: 'זכויות הבנייה של מגרש קבועות **בתוכנית (תב"ע) שחלה עליו**, לא בדברי המוכר. בודקים בארבעה שלבים: מאתרים את **הגוש והחלקה**, מוצאים את **התוכניות** שחלות עליהם, קוראים את **ההוראות והתשריט** (ייעוד, שטחים, קומות, קווי בניין, יחידות), ומאמתים מול **הוועדה המקומית** — שם גם רואים תוכניות בהכנה שעשויות לשנות את התמונה.',
      sections: [
        { h2: '1. מאתרים גוש וחלקה', paras: ['מתחילים מהכתובת או מהמיקום על המפה. במפת GovMap הממשלתית אפשר לסמן את המגרש ולראות את מספר הגוש והחלקה. את אותם מספרים צריך לראות גם בנסח הטאבו — אם הם לא תואמים, עוצרים ובודקים.'] },
        { h2: '2. מוצאים את התוכניות שחלות על החלקה', paras: ['במערכת התכנון של מינהל התכנון (iplan.gov.il) מחפשים לפי גוש וחלקה או לפי מיקום, ורואים את התוכניות המאושרות שחלות על המקום ואת אלה שנמצאות בהליך. לרוב חלות כמה תוכניות יחד — תוכנית מקומית, תוכנית מתאר כוללנית ולפעמים תוכנית נקודתית שמשנה אותן.'] },
        { h2: '3. קוראים את ההוראות והתשריט', paras: ['בהוראות התוכנית יש טבלת זכויות. אלה המונחים שכדאי להכיר:'], bullets: [
          '**ייעוד** — מגורים, חקלאי, מסחר, שטח ציבורי. זה הדבר הראשון.',
          '**שטח עיקרי ושטחי שירות** — כמה מ"ר מותר לבנות (לפעמים באחוזים משטח המגרש).',
          '**מספר יחידות דיור** — כמה דירות או בתים מותר.',
          '**תכסית** — כמה משטח המגרש מותר לכסות בבנייה.',
          '**קומות וגובה** — מספר הקומות המותר וגובה הבניין.',
          '**קווי בניין** — המרחק המחייב מגבולות המגרש.',
          '**הוראות מיוחדות** — חניה, הפקעות לדרך או לשטח ציבורי, שימור, תנאים להיתר.',
        ] },
        { h2: '4. מאמתים מול הוועדה המקומית', paras: ['בוועדה המקומית לתכנון ובנייה אפשר לבקש **מידע תכנוני** לחלקה ולראות את **תיק הבניין** — היתרים שניתנו, חריגות והליכים פתוחים. שם גם מתברר אם יש תוכנית בהכנה שמשנה את הזכויות לטובה או לרעה.'] },
        { h2: 'מה התוכנית לא תגיד לכם', bullets: ['אם הבנייה הקיימת חוקית (תיק הבניין).', 'כמה תעלה הבנייה, כולל היטלי פיתוח והיטל השבחה.', 'אם הגישה לחלקה מוסדרת בפועל.'], paras: ['בעסקה אמיתית — אדריכל או שמאי מקרקעין בודקים את הזכויות, ועורך דין מקרקעין את הבעלות. [כך אנחנו עובדים](/services/land-brokerage/).'] },
      ],
      faq: [
        { q: 'איפה רואים את זכויות הבנייה של מגרש?', a: 'בהוראות התוכנית (התב"ע) שחלה על החלקה, שזמינות במערכת התכנון של מינהל התכנון (iplan.gov.il) ובוועדה המקומית. המידע התכנוני מהוועדה המקומית מאמת אותן.' },
        { q: 'מה ההבדל בין שטח עיקרי לשטחי שירות?', a: 'שטח עיקרי הוא השטח למגורים עצמם; שטחי שירות הם ממ"ד, מחסן, חדר מדרגות וחניה מקורה, לפי מה שהתוכנית קובעת. התוכנית מגדירה לכל אחד מהם כמות נפרדת.' },
        { q: 'האם המוכר יכול להבטיח זכויות בנייה?', a: 'לא. הזכויות קבועות בתוכנית המאושרת. הבטחה על זכויות "שיגיעו" שווה רק מה שכתוב בתוכנית שאושרה או שהופקדה.' },
      ],
    },
    en: {
      h1: 'How to check building rights on a plot — step by step',
      metaTitle: 'How to Check Building Rights on a Plot in Israel | Afik Hanahal',
      description: 'How to know what may be built on a plot: find the block and parcel, find the zoning plan that applies, read its provisions and map, and verify with the local committee. A practical guide.',
      summary: 'A plot\'s building rights are set by **the zoning plan (TABA) that applies to it**, not by the seller. Check in four steps: find the **block and parcel**, find the **plans** that apply, read the **provisions and map** (designation, areas, storeys, setbacks, units), and verify with the **local committee** — where you also see plans in preparation that may change the picture.',
      sections: [
        { h2: '1. Find the block and parcel', paras: ['Start from the address or the location on the map. The government GovMap shows the block (gush) and parcel (helka) numbers. The same numbers must appear in the Tabu extract — if they don\'t match, stop and check.'] },
        { h2: '2. Find the plans that apply', paras: ['In the Planning Administration\'s system (iplan.gov.il) search by block and parcel or by location to see the approved plans that apply and those in process. Usually several apply together — a local plan, a comprehensive master plan and sometimes a site-specific plan that changes them.'] },
        { h2: '3. Read the provisions and the map', paras: ['The plan provisions include a rights table. The terms worth knowing:'], bullets: [
          '**Designation** — residential, agricultural, commercial, public. This comes first.',
          '**Main and service areas** — how many square metres may be built (sometimes as a percentage of the plot).',
          '**Housing units** — how many homes are allowed.',
          '**Coverage** — how much of the plot may be covered by building.',
          '**Storeys and height** — the permitted number of floors and building height.',
          '**Setbacks** — the required distance from the plot boundaries.',
          '**Special provisions** — parking, expropriation for roads or public space, conservation, permit conditions.',
        ] },
        { h2: '4. Verify with the local committee', paras: ['The local planning and building committee provides **planning information** for the parcel and the **building file** — permits issued, deviations and open proceedings. That is also where you learn whether a plan in preparation will change the rights for better or worse.'] },
        { h2: 'What the plan will not tell you', bullets: ['Whether existing structures are legal (the building file).', 'What building will cost, including development levies and the betterment levy.', 'Whether access to the parcel is actually arranged.'], paras: ['In a real deal, an architect or appraiser checks the rights and a real estate lawyer the ownership. [How we work](/en/services/land-brokerage/).'] },
      ],
      faq: [
        { q: 'Where can I see a plot\'s building rights?', a: 'In the provisions of the zoning plan (TABA) that applies to the parcel, available in the Planning Administration\'s system (iplan.gov.il) and at the local committee. The committee\'s planning information verifies them.' },
        { q: 'What is the difference between main area and service areas?', a: 'Main area is the living space itself; service areas are the safe room, storage, stairwell and covered parking, as the plan defines. The plan sets a separate amount for each.' },
        { q: 'Can a seller guarantee building rights?', a: 'No. Rights are set by the approved plan. A promise of rights "on the way" is worth only what an approved or deposited plan says.' },
      ],
    },
  },

  // ── 3. "קרקע חקלאית או קרקע לבנייה" — a comparison table (question intent) ──────────────────────────────────────────
  {
    type: 'guide', slug: 'agricultural-vs-residential-land', cta: 'buy', updated: U, draft: true,
    target: { he: 'מה ההבדל בין קרקע חקלאית לקרקע לבנייה', en: 'agricultural land vs residential land Israel' },
    why: 'שאלת השוואה ששואלים לפני כל רכישה; אין לה היום טבלה ברורה אצל המתחרים. משלים את המדריך על השקעה בקרקע חקלאית.',
    related: { services: ['land-investment', 'land-for-sale'], guides: ['agricultural-land-investment', 'rezoning-process', 'land-due-diligence-checklist'], glossary: ['agricultural-land', 'land-thawing', 'rezoning', 'taba', 'betterment-levy', 'purchase-tax'] },
    he: {
      h1: 'קרקע חקלאית או קרקע לבנייה — מה ההבדל, ומה זה אומר עליכם',
      metaTitle: 'קרקע חקלאית או קרקע לבנייה: ההבדלים בטבלה אחת | אפיק הנחל',
      description: 'ההבדל בין קרקע חקלאית לקרקע לבנייה: מה מותר לבנות, ממה נגזר המחיר, כמה זמן ייקח, מימון, מיסוי וסיכון — בטבלה אחת, ומתי כל אחת מהן מתאימה.',
      summary: 'קרקע לבנייה היא קרקע **שהתוכנית המאושרת כבר קובעת לה ייעוד מגורים וזכויות**, ואפשר להגיש עליה בקשה להיתר. על קרקע חקלאית **אי אפשר לבנות מגורים** בלי שינוי ייעוד, שהוא הליך תכנוני ארוך ולא ודאי. לכן קרקע חקלאית זולה בהרבה — והפער במחיר משקף בעיקר את הזמן ואת הסיכון.',
      sections: [
        { h2: 'ההבדלים בטבלה', table: { head: ['', 'קרקע לבנייה (מגורים)', 'קרקע חקלאית'], rows: [
          ['ייעוד בתב"ע', 'מגורים, עם זכויות מוגדרות', 'חקלאי'],
          ['מה אפשר לבנות היום', 'לפי הזכויות, אחרי היתר', 'מגורים — לא; רק מה שהייעוד החקלאי מתיר'],
          ['ממה נגזר המחיר', 'מהזכויות ומהמיקום', 'מהסיכוי לשינוי ייעוד ומהזמן עד שיקרה'],
          ['זמן', 'מהיתר לבנייה — שנים בודדות', 'שינוי ייעוד, אם יקרה — לרוב שנים רבות'],
          ['מימון בנקאי', 'זמין יחסית', 'קשה להשגה'],
          ['מס רכישה', '6% על קרקע (ייתכן החזר 1% בבנייה למגורים בתוך 24 חודשים)', '6%'],
          ['היטל השבחה', 'כשהשווי עולה בגלל תוכנית או הקלה', 'אם וכאשר הייעוד ישתנה — על עליית השווי'],
          ['הסיכון העיקרי', 'מחיר, עלויות בנייה, מגבלות בתוכנית', 'שהייעוד לא ישתנה, או ישתנה לשימוש אחר'],
        ] } },
        { h2: 'מתי מתאימה כל אחת', bullets: [
          '**קרקע לבנייה** — אם אתם רוצים לבנות בית בשנים הקרובות, או לפתח פרויקט עם ודאות תכנונית.',
          '**קרקע חקלאית** — רק כהשקעה לטווח ארוך, בכסף שלא תצטרכו, וכשיש מסמכים תכנוניים שמראים שהאזור מתקדם לשינוי ייעוד. [מה בודקים](/guides/agricultural-land-investment/).',
        ] },
        { h2: 'מצב ביניים: "בהפשרה" ובתכנון', paras: ['קרקע שנכללת בתוכנית מתאר או בתוכנית שהופקדה נמצאת במצב ביניים: היא עדיין לא קרקע לבנייה, אבל הדרך כבר רשומה. כאן ההבדל בין השקעה סבירה להבטחה ריקה הוא אם יש מסמך תכנוני — ובאיזה שלב הוא. [איך שינוי ייעוד עובד](/guides/rezoning-process/).'] },
      ],
      faq: [
        { q: 'אפשר לבנות בית על קרקע חקלאית?', a: 'בית מגורים — לא, כל עוד הייעוד חקלאי. צריך קודם שינוי ייעוד בתוכנית מאושרת ואחר כך היתר בנייה.' },
        { q: 'למה קרקע חקלאית זולה כל כך?', a: 'כי אין עליה זכויות לבנות מגורים, ושינוי הייעוד, אם יקרה, לוקח לרוב שנים רבות ואינו מובטח. המחיר משקף את הזמן ואת הסיכון.' },
        { q: 'מה זה קרקע בהפשרה?', a: 'כינוי לקרקע חקלאית שנכללת בתהליך תכנוני לשינוי ייעוד. כדי שהכינוי יהיה שווה משהו צריך לראות את התוכנית עצמה ואת השלב שלה — הפקדה או אישור.' },
      ],
    },
    en: {
      h1: 'Agricultural land or building land — the difference, and what it means for you',
      metaTitle: 'Agricultural vs Building Land in Israel: The Differences | Afik Hanahal',
      description: 'The difference between agricultural land and building land in Israel: what may be built, what drives the price, timing, financing, taxes and risk — in one table, and when each fits.',
      summary: 'Building land is land **whose approved plan already designates it for housing with rights**, ready for a permit application. On agricultural land **you cannot build homes** without a rezoning, a long and uncertain planning process. That is why agricultural land is much cheaper — the price gap mostly reflects time and risk.',
      sections: [
        { h2: 'The differences in one table', table: { head: ['', 'Building land (residential)', 'Agricultural land'], rows: [
          ['Zoning designation', 'Residential, with defined rights', 'Agricultural'],
          ['What can be built today', 'Per the rights, after a permit', 'Homes — no; only what agricultural use allows'],
          ['What drives the price', 'The rights and the location', 'The chance of rezoning and the time until it happens'],
          ['Time', 'From permit to building — a few years', 'Rezoning, if it happens — usually many years'],
          ['Bank financing', 'Relatively available', 'Hard to obtain'],
          ['Purchase tax', '6% on land (a 1% refund may apply when a home is built within 24 months)', '6%'],
          ['Betterment levy', 'When value rises due to a plan or relief', 'If and when rezoned — on the increase in value'],
          ['Main risk', 'Price, building costs, plan constraints', 'That the designation does not change, or changes to another use'],
        ] } },
        { h2: 'When each one fits', bullets: [
          '**Building land** — if you want to build a home in the coming years, or develop a project with planning certainty.',
          '**Agricultural land** — only as a long-term investment, with money you will not need, and where planning documents show the area advancing toward rezoning. [What to check](/en/guides/agricultural-land-investment/).',
        ] },
        { h2: 'In between: "thawing" and in planning', paras: ['Land included in a master plan or a deposited plan is in between: not building land yet, but the route is on record. The difference between a reasonable investment and an empty promise is whether there is a planning document — and at which stage. [How rezoning works](/en/guides/rezoning-process/).'] },
      ],
      faq: [
        { q: 'Can I build a house on agricultural land?', a: 'A home — no, while the designation is agricultural. It first needs rezoning in an approved plan, then a building permit.' },
        { q: 'Why is agricultural land so cheap?', a: 'Because it carries no rights to build homes, and rezoning, if it happens, usually takes many years and is not guaranteed. The price reflects the time and the risk.' },
        { q: 'What is "land in thawing"?', a: 'A term for agricultural land included in a planning process toward rezoning. For the term to mean something you need to see the plan itself and its stage — deposited or approved.' },
      ],
    },
  },

  // ── 4. red flags in land-investment offers (honest content nobody in the market publishes) ─────────────────────────
  {
    type: 'guide', slug: 'land-investment-red-flags', cta: 'buy', updated: U, draft: true,
    target: { he: 'השקעה בקרקע חקלאית סיכונים · עוקץ קרקעות', en: 'land investment scam Israel red flags' },
    why: 'שאלות "האם זה עוקץ" נשלטות היום בידי אתרי חדשות. אף משווק קרקעות לא מפרסם עמוד כזה — עמוד הוגן בונה אמון ומבדל אותנו.',
    related: { services: ['land-investment', 'land-brokerage'], guides: ['agricultural-land-investment', 'land-due-diligence-checklist', 'rezoning-process'], glossary: ['agricultural-land', 'land-thawing', 'caveat', 'tabu', 'appraiser'] },
    he: {
      h1: 'סימני אזהרה בהצעות להשקעה בקרקע — ומה לבדוק לפני שחותמים',
      metaTitle: 'השקעה בקרקע: 8 סימני אזהרה ומה בודקים לפני שחותמים | אפיק הנחל',
      description: 'הבטחה לשינוי ייעוד, חלק במושע עם עשרות משקיעים, מחיר שנמדד מול דירות, לחץ לחתום — סימני האזהרה בהצעות להשקעה בקרקע, ומה בודקים לפני כל עסקה.',
      summary: 'רוב ההצעות להשקעה בקרקע חקלאית נשענות על הבטחה אחת: **שהייעוד ישתנה**. לפני שחותמים מבקשים לראות את המסמך התכנוני שמראה את זה, את נסח הטאבו, ואת מספר השותפים בחלקה. מי שלא יכול להציג אותם — מוכר הבטחה, לא קרקע.',
      sections: [
        { h2: 'שמונה סימני אזהרה', steps: [
          '**"שינוי הייעוד בדרך" בלי מסמך** — אין תוכנית שהופקדה או אושרה שאפשר לראות במערכת התכנון.',
          '**תאריך מובטח** — אף אחד לא יכול להבטיח מתי ועדה תאשר תוכנית.',
          '**מחיר שמושווה למחירי דירות** — "תקנו במאית ממחיר מגרש למגורים" מניח שהשינוי כבר קרה.',
          '**חלק במושע עם עשרות או מאות שותפים** — אין לכם מגרש מוגדר, וכל החלטה דורשת הסכמה רחבה.',
          '**שיווק לציבור רחב של משקיעים** — הצעה לציבור עשויה לחייב תשקיף לפי חוק ניירות ערך; רשות ניירות ערך פרסמה בעבר אזהרות בנושא.',
          '**לחץ זמן** — "נשארו שתי חלקות", הנחה רק היום, חתימה לפני בדיקה.',
          '**המוכר אינו רשום כבעלים** — או שהזכויות עוברות דרך חברה בלי הערת אזהרה לטובתכם.',
          '**אין עורך דין שמייצג אתכם** — רק עורך הדין של המשווק.',
        ] },
        { h2: 'מה בודקים, בסדר הזה', bullets: [
          'נסח טאבו עדכני: מי הבעלים, כמה שותפים, אילו הערות רשומות.',
          'התוכניות שחלות על החלקה ובאיזה שלב הן, במערכת התכנון (iplan.gov.il) ובוועדה המקומית.',
          'אילו זכויות יהיו לכם בפועל: איזה חלק, ואיך הוא יתורגם למגרש אם הייעוד ישתנה.',
          'שמאי מקרקעין עצמאי שיעריך את השווי היום — לא "אחרי ההפשרה".',
          'עורך דין מקרקעין שמייצג רק אתכם.',
        ], paras: ['[הצ\'קליסט המלא לבדיקת קרקע](/guides/land-due-diligence-checklist/).'] },
        { h2: 'איך אנחנו עובדים', paras: ['גם אנחנו משווקים קרקעות. לכן כל קרקע שאנחנו מציעים מגיעה עם נסח טאבו, התוכנית שחלה עליה ושלב התכנון שלה, כפי שהם — כולל כשהתשובה היא "עדיין אין תוכנית".'] },
      ],
      faq: [
        { q: 'איך יודעים אם הצעה להשקעה בקרקע אמינה?', a: 'מבקשים לראות מסמך תכנוני שמראה את שינוי הייעוד והשלב שלו, נסח טאבו עם מספר השותפים, ומקבלים הערכת שווי משמאי עצמאי ובדיקה של עורך דין שמייצג אתכם בלבד.' },
        { q: 'מה הבעיה בקניית חלק במושע?', a: 'אתם מחזיקים אחוז מחלקה גדולה, לא מגרש. כדי לבנות או למכור "מגרש" צריך הסכם שיתוף או חלוקה, ועם שותפים רבים זה קשה ואיטי.' },
        { q: 'האם מותר לשווק קרקע לעשרות משקיעים?', a: 'הצעה לציבור עשויה להיחשב הצעת ניירות ערך שמחייבת תשקיף. במקרה של ספק כדאי לבדוק את הנושא מול עורך דין ואת אזהרות רשות ניירות ערך.' },
      ],
    },
    en: {
      h1: 'Red flags in land investment offers — and what to check before signing',
      metaTitle: 'Land Investment in Israel: 8 Red Flags and What to Check | Afik Hanahal',
      description: 'A promised rezoning, a share in undivided land with dozens of investors, a price compared to apartments, pressure to sign — the red flags in land investment offers, and what to check first.',
      summary: 'Most agricultural land investment offers rest on one promise: **that the designation will change**. Before signing, ask to see the planning document that shows it, the Tabu extract, and the number of co-owners in the parcel. A seller who cannot show them is selling a promise, not land.',
      sections: [
        { h2: 'Eight red flags', steps: [
          '**"Rezoning is coming" with no document** — no deposited or approved plan you can see in the planning system.',
          '**A guaranteed date** — nobody can guarantee when a committee will approve a plan.',
          '**A price compared to apartment prices** — "buy at a fraction of a residential plot" assumes the change has already happened.',
          '**A share in undivided land with dozens or hundreds of co-owners** — you have no defined plot, and every decision needs broad agreement.',
          '**Marketing to a wide public of investors** — a public offering may require a prospectus under the Securities Law; the Israel Securities Authority has published warnings on this.',
          '**Time pressure** — "two parcels left", a discount only today, signing before checks.',
          '**The seller is not the registered owner** — or rights pass through a company with no caveat in your favour.',
          '**No lawyer representing you** — only the marketer\'s lawyer.',
        ] },
        { h2: 'What to check, in this order', bullets: [
          'A current Tabu extract: who owns it, how many co-owners, which notes are registered.',
          'The plans that apply to the parcel and their stage, in the planning system (iplan.gov.il) and at the local committee.',
          'What rights you will actually hold: which share, and how it would become a plot if rezoned.',
          'An independent appraiser valuing it today — not "after rezoning".',
          'A real estate lawyer representing only you.',
        ], paras: ['[The full land due diligence checklist](/en/guides/land-due-diligence-checklist/).'] },
        { h2: 'How we work', paras: ['We market land too. So every property we offer comes with its Tabu extract, the plan that applies and its planning stage, as they are — including when the answer is "there is no plan yet".'] },
      ],
      faq: [
        { q: 'How do I know if a land investment offer is reliable?', a: 'Ask for a planning document showing the rezoning and its stage, a Tabu extract with the number of co-owners, and get an independent appraisal and a check by a lawyer who represents only you.' },
        { q: 'What is the problem with buying a share in undivided land?', a: 'You hold a percentage of a large parcel, not a plot. Building on or selling "a plot" needs a sharing or division agreement, which is hard and slow with many co-owners.' },
        { q: 'Is it allowed to market land to dozens of investors?', a: 'A public offering may be treated as a securities offering that requires a prospectus. If in doubt, check with a lawyer and the Israel Securities Authority\'s warnings.' },
      ],
    },
  },

  // ── 5. Israel Land Authority tenders and "build your own home" (state land) ────────────────────────────────────────
  {
    type: 'guide', slug: 'rmi-tenders-and-private-land', cta: 'buy', updated: U, draft: true,
    target: { he: 'מכרזי רמ"י מגרשים · בנה ביתך · קרקע פרטית או רמ"י', en: 'Israel Land Authority tenders plots' },
    why: 'חיפושי מכרזי רמ"י ו"בנה ביתך" גדולים, ומי שמחפש בהם הוא בדיוק קונה מגרש. העמוד מסביר את ההבדל מול קרקע פרטית — מה שאנחנו משווקים.',
    related: { services: ['land-for-sale', 'land-brokerage'], guides: ['land-due-diligence-checklist', 'how-to-check-building-rights'], glossary: ['private-land', 'tabu', 'purchase-tax', 'building-permit'] },
    he: {
      h1: 'מכרזי רמ"י, "בנה ביתך" או קרקע פרטית — איך קונים מגרש בישראל',
      metaTitle: 'מכרזי רמ"י, בנה ביתך או קרקע פרטית: איך קונים מגרש | אפיק הנחל',
      description: 'שתי הדרכים לקנות מגרש בישראל: מכרזים של רשות מקרקעי ישראל (חכירה) או קרקע פרטית (בעלות). מה ההבדל, איך עובד מכרז, ומה בודקים בכל אחת.',
      summary: 'רוב הקרקע בישראל מנוהלת בידי **רשות מקרקעי ישראל (רמ"י)** ומשווקת במכרזים ובהגרלות, לרוב **בחכירה** לתקופה ארוכה. השאר הוא **קרקע פרטית** שנקנית מבעליה **בבעלות** ונרשמת בטאבו. במכרז קובעים את הכללים מראש ומתחרים על המחיר; בקרקע פרטית מתמקחים — ובודקים הכל בעצמכם.',
      sections: [
        { h2: 'ההבדל בטבלה', table: { head: ['', 'מגרש של רמ"י', 'קרקע פרטית'], rows: [
          ['הזכות', 'חכירה לתקופה ארוכה (לרוב עשרות שנים)', 'בעלות, רשומה בטאבו'],
          ['איך קונים', 'מכרז או הגרלה, לפי תנאי סף', 'משא ומתן עם הבעלים'],
          ['מחיר', 'נקבע בהצעות במכרז; לעיתים מחיר מפוקח בתוכניות מסוימות', 'לפי השוק'],
          ['התחייבויות', 'לעיתים לוח זמנים לבנייה וערבות', 'לפי ההסכם'],
          ['זמינות', 'כשמפורסם מכרז באזור', 'כשבעלים מוכרים'],
        ] } },
        { h2: 'איך עובד מכרז של רמ"י', steps: [
          'המכרזים מתפרסמים באתר רשות מקרקעי ישראל, עם חוברת מכרז לכל אתר.',
          'קוראים בחוברת את תנאי הסף, המגרשים, הזכויות, הוצאות הפיתוח ולוחות הזמנים.',
          'מגישים הצעה עם ערבות עד המועד; הזוכים נקבעים לפי כללי המכרז.',
          'לאחר הזכייה משלמים לפי הלוח, חותמים על הסכם ומתחילים בתכנון ובבקשה להיתר.',
        ], paras: ['בתוכניות "בנה ביתך" מגרשים לבנייה עצמית משווקים ליחידים, לעיתים בהגרלה ובתנאים מיוחדים. הפרטים משתנים מתוכנית לתוכנית — החוברת היא המקור.'] },
        { h2: 'ובקרקע פרטית', paras: ['בקרקע פרטית אין חוברת מכרז שמרכזת את המידע, ולכן הבדיקות עליכם: נסח טאבו, מבנה הבעלות, התוכנית והזכויות. [איך בודקים זכויות בנייה](/guides/how-to-check-building-rights/) · [הצ\'קליסט המלא](/guides/land-due-diligence-checklist/).'] },
      ],
      faq: [
        { q: 'איפה מתפרסמים מכרזי מגרשים של רמ"י?', a: 'באתר רשות מקרקעי ישראל, במערכת המכרזים שלה, עם חוברת מכרז לכל אתר שמפרטת תנאים, מגרשים, זכויות ומועדים.' },
        { q: 'מה ההבדל בין חכירה לבעלות?', a: 'בחכירה מקבלים זכות שימוש לתקופה ארוכה בקרקע שבבעלות המדינה, לפי תנאי ההסכם עם רמ"י. בבעלות הקרקע שלכם ונרשמת על שמכם בטאבו.' },
        { q: 'אפשר לקנות מגרש בלי מכרז?', a: 'כן — קרקע פרטית נקנית ישירות מבעליה. אנחנו משווקים מגרשים וקרקעות פרטיות בשרון ובמרכז.' },
      ],
    },
    en: {
      h1: 'Israel Land Authority tenders, "build your own home" or private land — how to buy a plot in Israel',
      metaTitle: 'ILA Tenders vs Private Land: How to Buy a Plot in Israel | Afik Hanahal',
      description: 'The two ways to buy a plot in Israel: Israel Land Authority tenders (leasehold) or private land (freehold). The difference, how a tender works, and what to check in each.',
      summary: 'Most land in Israel is managed by the **Israel Land Authority (ILA)** and marketed through tenders and lotteries, usually as a **long-term lease**. The rest is **private land** bought from its owners as **freehold** and registered in Tabu. In a tender the rules are set in advance and you compete on price; with private land you negotiate — and check everything yourself.',
      sections: [
        { h2: 'The difference in one table', table: { head: ['', 'ILA plot', 'Private land'], rows: [
          ['The right', 'A long-term lease (usually decades)', 'Freehold, registered in Tabu'],
          ['How you buy', 'Tender or lottery, by eligibility terms', 'Negotiation with the owner'],
          ['Price', 'Set by bids; sometimes a controlled price in certain programmes', 'Market price'],
          ['Obligations', 'Sometimes a building timetable and a guarantee', 'As agreed'],
          ['Availability', 'When a tender is published in the area', 'When owners sell'],
        ] } },
        { h2: 'How an ILA tender works', steps: [
          'Tenders are published on the Israel Land Authority website, with a tender booklet for each site.',
          'The booklet sets the eligibility terms, plots, rights, development costs and timetables.',
          'You submit a bid with a guarantee by the deadline; winners are set by the tender rules.',
          'After winning you pay on schedule, sign an agreement and start design and the permit application.',
        ], paras: ['In "build your own home" programmes, self-build plots are marketed to individuals, sometimes by lottery and on special terms. The details vary — the booklet is the source.'] },
        { h2: 'And with private land', paras: ['Private land has no tender booklet gathering the information, so the checks are yours: Tabu extract, ownership structure, the plan and the rights. [The full checklist](/en/guides/land-due-diligence-checklist/).'] },
      ],
      faq: [
        { q: 'Where are ILA plot tenders published?', a: 'On the Israel Land Authority website, in its tenders system, with a booklet for each site detailing terms, plots, rights and dates.' },
        { q: 'What is the difference between leasehold and freehold?', a: 'Leasehold gives a long-term right to use state-owned land under the ILA agreement. Freehold means the land is yours and registered in your name in Tabu.' },
        { q: 'Can I buy a plot without a tender?', a: 'Yes — private land is bought directly from its owners. We market private plots and land in the Sharon region and Central Israel.' },
      ],
    },
  },

  // ── 6. "כמה עולה מגרש" — what the price is made of (no invented prices) ─────────────────────────────────────────────
  {
    type: 'guide', slug: 'plot-price-components', cta: 'buy', updated: U, draft: true,
    target: { he: 'כמה עולה מגרש', en: 'how much does a plot cost in Israel' },
    why: 'שאלת המחיר היא החיפוש הנפוץ ביותר סביב מגרשים, ואף אחד לא מפרק אותה לרכיבים. בלי מחירים מומצאים — ממה המחיר מורכב, מה משתנה, ואיפה רואים עסקאות אמיתיות.',
    related: { services: ['land-for-sale', 'land-brokerage'], guides: ['how-to-check-building-rights', 'land-due-diligence-checklist'], glossary: ['purchase-tax', 'betterment-levy', 'building-rights', 'appraiser'], tools: ['purchase-tax-calculator'] },
    he: {
      h1: 'כמה עולה מגרש? ממה המחיר מורכב ומה עוד משלמים',
      metaTitle: 'כמה עולה מגרש בישראל? ממה המחיר מורכב ומה עוד משלמים | אפיק הנחל',
      description: 'מחיר מגרש נקבע בעיקר מהזכויות שעליו ומהמיקום. ממה עוד מורכבת העלות: מס רכישה, היטלי פיתוח, היטל השבחה, עורך דין ושמאי — ואיפה רואים עסקאות אמיתיות.',
      summary: 'אין "מחיר למגרש" אחד: המחיר נגזר בעיקר מ**כמה מותר לבנות** עליו ומ**המיקום**, ולכן משווים לפי מטר בנוי ולא לפי מטר קרקע. מעל המחיר משלמים **מס רכישה** (6% על קרקע), ולפעמים **היטלי פיתוח** ו**היטל השבחה**, ועוד שכר טרחה. את המחירים בפועל רואים בעסקאות שנרשמו באזור.',
      sections: [
        { h2: 'מה קובע את המחיר', bullets: [
          '**הזכויות** — כמה מ"ר ויחידות מותר לבנות. שני מגרשים באותו גודל יכולים להיות שונים מאוד במחיר.',
          '**המיקום** — העיר, השכונה, הסביבה והנגישות.',
          '**הוודאות התכנונית** — מגרש עם תוכנית מאושרת שווה יותר ממגרש שמחכה לתוכנית.',
          '**מצב הבעלות** — חלקה נפרדת שווה יותר מחלק במושע.',
          '**מוכנות לבנייה** — פיתוח, תשתיות וגישה.',
        ] },
        { h2: 'מה משלמים מעבר למחיר', table: { head: ['עלות', 'מתי', 'כמה'], rows: [
          ['מס רכישה', 'ברכישה', '6% על קרקע ([מחשבון](/tools/purchase-tax-calculator/))'],
          ['היטלי פיתוח / אגרות', 'לרוב בהוצאת היתר', 'לפי הרשות המקומית'],
          ['היטל השבחה', 'כשהשווי עולה בגלל תוכנית או הקלה, במימוש', '50% מעליית השווי, לפי שומה'],
          ['עורך דין מקרקעין', 'בעסקה', 'לפי הסכם'],
          ['שמאי / אדריכל', 'לפני הרכישה', 'לפי הסכם'],
        ] } },
        { h2: 'איפה רואים מחירים אמיתיים', paras: ['עסקאות מקרקעין שנרשמו מתפרסמות במאגר של רשות המסים, ואפשר לחפש לפי גוש וחלקה או אזור. משווים לעסקאות של מגרשים עם זכויות דומות — לא למחירי דירות ולא למחיר מבוקש במודעה.'] },
      ],
      faq: [
        { q: 'כמה עולה מגרש בשרון?', a: 'אין מחיר אחד: הוא תלוי בעיקר בזכויות הבנייה ובמיקום. כדי להעריך מגרש מסוים משווים לעסקאות שנרשמו במאגר רשות המסים במגרשים עם זכויות דומות, ובעסקה גדולה — שמאי מקרקעין.' },
        { q: 'כמה מס רכישה משלמים על מגרש?', a: '6% ממחיר הקרקע. בקרקע לבנייה למגורים ייתכן החזר של 1% אם מתקבל היתר לבניית דירה בתוך 24 חודשים.' },
        { q: 'מי משלם היטל השבחה?', a: 'הבעלים, כשהשווי של הקרקע עולה בגלל אישור תוכנית, הקלה או שימוש חורג — ובדרך כלל במועד המימוש (היתר או מכירה). השיעור הוא מחצית מעליית השווי.' },
      ],
    },
    en: {
      h1: 'How much does a plot cost? What the price is made of, and what else you pay',
      metaTitle: 'How Much Does a Plot Cost in Israel? What You Pay | Afik Hanahal',
      description: 'A plot\'s price is set mainly by its building rights and location. What else the cost includes: purchase tax, development levies, betterment levy, lawyer and appraiser — and where to see real deals.',
      summary: 'There is no single "plot price": it derives mainly from **how much may be built** and **where**, so compare per built square metre, not per square metre of land. On top of the price come **purchase tax** (6% on land), sometimes **development levies** and a **betterment levy**, and professional fees. Real prices are in the deals registered in the area.',
      sections: [
        { h2: 'What sets the price', bullets: [
          '**The rights** — how many square metres and units may be built. Two plots of the same size can differ widely in price.',
          '**The location** — the town, neighbourhood, surroundings and access.',
          '**Planning certainty** — a plot with an approved plan is worth more than one waiting for a plan.',
          '**Ownership** — a separate parcel is worth more than a share in undivided land.',
          '**Readiness to build** — development, infrastructure and access.',
        ] },
        { h2: 'What you pay beyond the price', table: { head: ['Cost', 'When', 'How much'], rows: [
          ['Purchase tax', 'On purchase', '6% on land ([calculator](/en/tools/purchase-tax-calculator/))'],
          ['Development levies / fees', 'Usually with the permit', 'Set by the local authority'],
          ['Betterment levy', 'When value rises due to a plan or relief, on realisation', '50% of the increase, by assessment'],
          ['Real estate lawyer', 'In the deal', 'By agreement'],
          ['Appraiser / architect', 'Before buying', 'By agreement'],
        ] } },
        { h2: 'Where to see real prices', paras: ['Registered real estate deals are published in the Tax Authority\'s database, searchable by block and parcel or area. Compare with plots of similar rights — not with apartment prices, and not with an asking price in an ad.'] },
      ],
      faq: [
        { q: 'How much does a plot cost in the Sharon region?', a: 'There is no single price: it depends mainly on the building rights and the location. To value a specific plot, compare with deals in the Tax Authority\'s database for plots with similar rights, and for a large deal use an appraiser.' },
        { q: 'How much purchase tax is paid on a plot?', a: '6% of the land price. On residential building land a 1% refund may apply if a permit to build a home is issued within 24 months.' },
        { q: 'Who pays the betterment levy?', a: 'The owner, when the land\'s value rises because of an approved plan, relief or non-conforming use — usually at realisation (permit or sale). The rate is half the increase in value.' },
      ],
    },
  },
]
