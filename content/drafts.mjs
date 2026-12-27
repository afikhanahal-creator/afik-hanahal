// DRAFTS — pages written for the land / plots search demand (research 2026-12-05: competitor and query gaps), waiting for the
// office's approval. The build renders them at /drafts/<hub>/<slug>/ with "noindex, nofollow" (and the X-Robots-Tag header,
// vercel.json; robots.txt disallows /drafts/), never in the sitemap, the hubs or llms.txt. To publish one: move its object into
// the matching file (guides.mjs / services.mjs), drop `draft` / `target` / `why`, and set `updated`.
// Facts only from what is general and verifiable (planning law terms, official systems); no prices, no promised returns.
const U = '2026-12-27'
// Published so far: the six land pages of 2026-12-05 (services.mjs: land-for-sale; guides.mjs: the five land guides).
// Waiting (2026-12-27): Netanya (the office markets Plot 605 there and the site had no page about the city — on publishing add
// `netanya: ['נתניה']` to AREA_TOWNS in lib/area-listings.js) and the seller's documents checklist.
export const DRAFTS = [
  {
    type: 'area', slug: 'netanya', cta: 'buy', updated: U, image: '/605-Havatzelet-HaSharon-Netanya/media/og.jpg',
    target: 'דירות חדשות בנתניה · נדל"ן בנתניה', why: 'אנחנו משווקים פרויקט בצפון נתניה, ואין באתר עמוד על העיר',
    related: { services: ['project-marketing', 'sell-your-property', 'land-investment'], areas: ['sharon-region', 'herzliya', 'central-israel'], guides: ['havatzelet-north-netanya-tamal-1071', 'rmi-tenders-and-private-land', 'how-to-sell-property'], glossary: ['vatmal', 'purchase-tax', 'penthouse'] },
    he: {
      h1: 'נדל"ן בנתניה: דירות חדשות, מכירת נכסים וקרקעות', cardTitle: 'נתניה', placeName: 'נתניה',
      metaTitle: 'נדל"ן בנתניה: דירות חדשות ומכירת נכסים | אפיק הנחל',
      description: 'מה כדאי לדעת לפני שקונים או מוכרים נכס בנתניה: אזורי העיר, השכונה החדשה בצפון, תחבורה ומה בודקים בדירה חדשה או יד שנייה.',
      summary: 'נתניה היא העיר הגדולה בשרון, על חוף הים, עם כ-230 אלף תושבים. יש בה בנייה ותיקה במרכז, שכונות חדשות בדרום ושכונה חדשה שמתוכננת בצפון, **מתחם חבצלת**. אפיק הנחל משווקת שם את [מגרש 605](/605-Havatzelet-HaSharon-Netanya/), ומלווה מוכרים, קונים ובעלי קרקע בעיר ובסביבתה.',
      sections: [
        { h2: 'איך העיר בנויה', bullets: [
          '**מרכז העיר** — בנייה ותיקה ליד החוף ורחובות המסחר. כאן כדאי לבדוק את מצב הבניין, ואם יש תוכנית להתחדשות עירונית.',
          '**הדרום והמזרח** — שכונות חדשות יותר, ובהן קריית השרון, ששוכנת בין כביש 2 לכביש 4. ([ynet](https://www.ynet.co.il/articles/0,7340,L-4740755,00.html))',
          '**הצפון** — מתחם חבצלת (תמ״ל 1071), שכונה חדשה בתכנון ובבנייה בין נתניה לחבצלת השרון. ריכזנו את כל מה שידוע עליה [במדריך נפרד](/guides/havatzelet-north-netanya-tamal-1071/).',
        ] },
        { h2: 'תחבורה', paras: [
          'את העיר משרתות שלוש תחנות רכבת: **נתניה**, ליד מחלף נתניה שבו כביש 2 פוגש את כביש 57, **נתניה ספיר** באזור התעשייה הדרומי, ו**בית יהושע** מדרום לעיר. ([ויקיפדיה](https://en.wikipedia.org/wiki/Netanya_railway_station)) המרחק מתחנה משתנה מאוד בין שכונה לשכונה, ולכן כדאי לבדוק את הדרך מהכתובת עצמה ובשעה שבה נוסעים בפועל.',
        ] },
        { h2: 'לפני שקונים דירה בנתניה', bullets: [
          '**דירה חדשה** — מה שלב ההיתר, מי היזם והקבלן, אילו בטוחות מקבלים על כל תשלום ומה כלול במחיר.',
          '**דירה יד שנייה** — נסח טאבו או אישור זכויות, התאמה להיתר, מצב הבניין, ומה מתוכנן במגרשים שמסביב.',
          '**קרבה לים** — לבדוק את הבניין מבחוץ: באזור החוף הבטון, המעקות והמערכות נשחקים מהר יותר.',
          '**נוף** — לבדוק בתוכניות מה מותר לבנות מול החלון, לא רק מה בנוי היום.',
          '**מס רכישה** — [המחשבון שלנו](/tools/purchase-tax-calculator/) נותן אומדן לפי מצב הקונה.',
        ] },
        { h2: 'לפני שמוכרים נכס בנתניה', bullets: [
          'משווים לעסקאות שנסגרו באותה שכונה, ורצוי באותו רחוב: ההבדלים בין אזורי העיר גדולים.',
          'מציינים במודעה מה מיוחד בדירה הזו: כיוון, קומה, חניה, ממ״ד ומרפסת, עם השטחים המדויקים.',
          'בודקים מראש מס שבח, היטל השבחה ומשכנתא. [איך מוכרים נכס, שלב אחר שלב](/guides/how-to-sell-property/).',
        ] },
        { h2: 'מה אנחנו עושים בנתניה', bullets: [
          'שיווק [מגרש 605 במתחם חבצלת](/605-Havatzelet-HaSharon-Netanya/): 132 דירות בחמישה בניינים בצפון העיר.',
          'תיווך ושיווק דירות, בתים ונכסים למכירה ולהשכרה.',
          'ליווי בעלי קרקע ומשקיעים בעיר ובעמק חפר.',
        ] },
      ],
      faq: [
        { q: 'איפה בונים דירות חדשות בנתניה?', a: 'בין השאר במתחם חבצלת בצפון העיר (תמ״ל 1071), שבו כמה יזמים מתכננים ובונים במקביל. גם בשכונות אחרות יש בנייה חדשה ופרויקטים של התחדשות עירונית. את מצב ההיתר של כל בניין בודקים מול הוועדה המקומית לתכנון ובנייה.' },
        { q: 'מה ההבדל בין צפון נתניה לדרום העיר?', a: 'בצפון מתוכננת שכונה חדשה לגמרי, כך שחלק מהשירותים ומהכבישים ייבנו יחד עם הבתים. בדרום יש שכונות שכבר מאוכלסות, קרוב לאזורי התעסוקה ולתחנת נתניה ספיר. מי שצריך לעבור בקרוב יעדיף לרוב שכונה קיימת.' },
        { q: 'האם מס הרכישה בנתניה שונה מערים אחרות?', a: 'לא. מדרגות מס הרכישה הן ארציות ותלויות במצב הקונה (דירה יחידה, דירה נוספת, עולה חדש או תושב חוץ) ולא בעיר.' },
      ],
    },
    en: {
      h1: 'Real estate in Netanya: new apartments, selling property and land', cardTitle: 'Netanya', placeName: 'Netanya',
      metaTitle: 'Netanya Real Estate: New Apartments & Selling | Afik Hanahal',
      description: 'What to know before you buy or sell in Netanya: the parts of the city, the new northern neighbourhood, transport, and what to check in a new or resale home.',
      summary: 'Netanya is the largest city in the Sharon region, on the Mediterranean coast, with about 230,000 residents. It has older buildings in the centre, newer neighbourhoods in the south, and a new neighbourhood planned in the north, the **Havatzelet compound**. Afik Hanahal markets [Plot 605](/605-Havatzelet-HaSharon-Netanya/en/) there and works with sellers, buyers and landowners in and around the city.',
      sections: [
        { h2: 'How the city is laid out', bullets: [
          '**The centre** — older buildings near the beach and the shopping streets. Check the state of the building and whether an urban renewal plan exists.',
          '**South and east** — newer neighbourhoods, among them Kiryat HaSharon, which sits between Highway 2 and Route 4. ([ynet, Hebrew](https://www.ynet.co.il/articles/0,7340,L-4740755,00.html))',
          '**The north** — the Havatzelet compound (TAMAL 1071), a new neighbourhood being planned and built between Netanya and Havatzelet HaSharon. Everything known about it is in [a separate guide](/en/guides/havatzelet-north-netanya-tamal-1071/).',
        ] },
        { h2: 'Getting around', paras: [
          'Three railway stations serve the city: **Netanya**, near the interchange where Highway 2 meets Route 57, **Netanya Sapir** in the southern industrial zone, and **Beit Yehoshua** south of the city. ([Wikipedia](https://en.wikipedia.org/wiki/Netanya_railway_station)) The distance to a station varies a lot between neighbourhoods, so check the trip from the exact address, at the hour you will really travel.',
        ] },
        { h2: 'Before you buy in Netanya', bullets: [
          '**A new apartment** — the permit stage, who the developer and contractor are, what security you receive for each payment, and what the price includes.',
          '**A resale apartment** — the Tabu extract or rights confirmation, whether it matches its permit, the state of the building, and what is planned on the plots around it.',
          '**Close to the sea** — look at the building from outside: concrete, railings and systems wear faster near the coast.',
          '**A view** — check in the plans what may be built in front of the window, not only what stands there today.',
          '**Purchase tax** — [our calculator](/en/tools/purchase-tax-calculator/) gives an estimate for your situation.',
        ] },
        { h2: 'Before you sell in Netanya', bullets: [
          'Compare with deals closed in the same neighbourhood, ideally the same street: the parts of the city differ widely.',
          'Say in the listing what is special about this home: orientation, floor, parking, safe room and balcony, with exact areas.',
          'Check capital gains tax, betterment levy and the mortgage in advance. [How to sell a property, step by step](/en/guides/how-to-sell-property/).',
        ] },
        { h2: 'What we do in Netanya', bullets: [
          'Marketing [Plot 605 in the Havatzelet compound](/605-Havatzelet-HaSharon-Netanya/en/): 132 apartments in five buildings in the north of the city.',
          'Brokerage and marketing of apartments, houses and other property, for sale and for rent.',
          'Working with landowners and investors in the city and in Emek Hefer.',
        ] },
      ],
      faq: [
        { q: 'Where are new apartments being built in Netanya?', a: 'Among other places, in the Havatzelet compound in the north of the city (TAMAL 1071), where several developers plan and build side by side. Other neighbourhoods also have new construction and urban renewal projects. The permit status of a building is checked with the local planning committee.' },
        { q: 'What is the difference between the north and the south of the city?', a: 'The north is getting an entirely new neighbourhood, so some of its services and roads will be built together with the homes. The south has neighbourhoods that are already lived in, close to the business areas and Netanya Sapir station. Anyone who needs to move soon will usually prefer an existing neighbourhood.' },
        { q: 'Is purchase tax different in Netanya?', a: 'No. The brackets are national and depend on the buyer (only home, additional home, new immigrant or non-resident), not on the city.' },
      ],
    },
  },
  {
    type: 'guide', slug: 'documents-to-sell-property', cta: 'sell', updated: U,
    target: 'מסמכים למכירת דירה · אילו מסמכים צריך כדי למכור דירה', why: 'שאלה שמוכרים מחפשים ממש לפני שהם פונים למתווך, ואין באתר תשובה מסודרת',
    related: { services: ['sell-your-property'], areas: ['hod-hasharon', 'kfar-saba', 'raanana'], guides: ['how-to-sell-property', 'betterment-levy-guide', 'tabu-vs-ila-leasehold', 'property-valuation'], glossary: ['tabu', 'capital-gains-tax', 'betterment-levy', 'caveat'], tools: ['seller-net-proceeds-calculator'] },
    he: {
      h1: 'אילו מסמכים צריך כדי למכור דירה או בית', cardTitle: 'מסמכים למכירת דירה',
      metaTitle: 'מסמכים למכירת דירה או בית: הרשימה המלאה | אפיק הנחל',
      description: 'רשימת המסמכים למכירת דירה או בית: מה מכינים לפני הפרסום, מה לפני החוזה, ומה נדרש כדי להעביר את הנכס על שם הקונה, ומאיפה משיגים כל מסמך.',
      summary: 'לפני שמפרסמים צריך שלושה דברים: **מסמך שמוכיח מי הבעלים** (נסח טאבו או אישור זכויות), **היתר הבנייה והתוכנית**, ו**מצב המשכנתא**. את אישורי המיסים והעירייה מוציאים אחרי החתימה. מי שמכין את המסמכים מראש חוסך עיכובים בדיוק כשיש קונה.',
      sections: [
        { h2: 'לפני שמפרסמים', table: { head: ['מסמך', 'למה צריך אותו', 'מאיפה משיגים'], rows: [
          ['נסח טאבו עדכני', 'מראה מי הבעלים, ואם יש משכנתא, עיקול או הערת אזהרה', 'הזמנה באינטרנט ממשרד המשפטים, בתשלום'],
          ['אישור זכויות', 'במקום נסח, כשהדירה לא רשומה בטאבו', 'רשות מקרקעי ישראל או החברה המשכנת'],
          ['היתר בנייה ותוכנית', 'להשוות בין מה שאושר למה שבנוי בפועל', 'תיק הבניין בוועדה המקומית'],
          ['יתרת משכנתא לסילוק', 'לדעת כמה יורד מהתמורה', 'הבנק'],
          ['חוזה הרכישה שלכם', 'עוזר לחישוב מס שבח ולתיאור הנכס', 'אצלכם או אצל עורך הדין מהרכישה'],
          ['חשבונות ארנונה וועד בית', 'קונים שואלים, ומספר מדויק בונה אמון', 'העירייה וועד הבית'],
        ] }, paras: ['את הנסח [מזמינים באתר הממשלתי](https://www.gov.il/he/service/land_registration_extract), וכל אחד יכול להזמין נסח על כל נכס. בדקו שהשם, החלקה והשטח מתאימים, ושאין הערה ישנה שכבר אפשר למחוק.'] },
        { h2: 'לפני החתימה על החוזה', bullets: [
          '**תעודות זהות של כל הבעלים.** אם הדירה רשומה על שניים, שניהם חותמים.',
          '**ייפוי כוח** אם אחד הבעלים לא יכול להגיע. עורך הדין מכין את הנוסח.',
          '**צו ירושה או צו קיום צוואה**, אם הנכס עבר בירושה ועוד לא נרשם על שם היורשים.',
          '**רשימת מה שנשאר בדירה**: מזגנים, מטבח, ארונות. כותבים אותה בחוזה.',
          '**פירוט של ליקויים ידועים**: רטיבות, תוספת בלי היתר, מחלוקת עם שכן. גילוי מראש עדיף על ויכוח אחרי החתימה.',
        ] },
        { h2: 'אחרי החתימה: מה נדרש כדי להעביר את הבעלות', bullets: [
          '**דיווח לרשות המסים** בתוך 30 יום מיום העסקה, בדרך כלל דרך עורך הדין. ([טופס 7000](https://www.gov.il/he/service/real-estate-tax-7000))',
          '**אישור מס שבח**, אחרי תשלום המס או אישור הפטור.',
          '**אישור עירייה לטאבו**, שמעיד שאין חובות לעירייה על הנכס. ([דוגמה: עיריית תל אביב](https://www.tel-aviv.gov.il/Residents/Assets/Pages/TransferringRights.aspx))',
          '**היטל השבחה**, אם אושרה תוכנית שהעלתה את ערך הנכס. [מתי משלמים וכמה](/guides/betterment-levy-guide/).',
          '**מכתב מהבנק** על סילוק המשכנתא ומחיקתה מהרישום.',
          '**שטר מכר** חתום, ומסירת החזקה בפרוטוקול עם קריאת מונים.',
        ] },
        { h2: 'שלושה עיכובים נפוצים, ואיך נמנעים מהם', bullets: [
          '**הדירה לא רשומה בטאבו.** מבררים מראש מי מנהל את הרישום וכמה זמן לוקח אישור זכויות. [ההבדל בין טאבו לרמ״י](/guides/tabu-vs-ila-leasehold/).',
          '**מרפסת או חדר בלי היתר.** בודקים את תיק הבניין לפני הפרסום ולא אחרי שהקונה מצא.',
          '**חוב ישן לעירייה.** מבקשים פירוט חובות מוקדם, כי בלי האישור אי אפשר להעביר את הבעלות.',
        ] },
        { h2: 'איך אנחנו עוזרים', paras: ['כשאנחנו משווקים נכס, אנחנו עוברים אתכם על הרשימה הזו לפני הפרסום, כדי שלא תגיעו לחתימה עם מסמך חסר. [איך אנחנו מוכרים נכס](/services/sell-your-property/). המידע כאן כללי ולא מחליף ייעוץ של עורך דין לעסקה שלכם.'] },
      ],
      faq: [
        { q: 'אילו מסמכים צריך כדי למכור דירה?', a: 'לפני הפרסום: נסח טאבו או אישור זכויות, היתר בנייה ותוכנית, ויתרת משכנתא. לחתימה: תעודות זהות של כל הבעלים וייפוי כוח אם צריך. להעברת הבעלות: אישור מס שבח, אישור עירייה לטאבו ומכתב סילוק משכנתא.' },
        { q: 'אפשר למכור דירה שלא רשומה בטאבו?', a: 'כן. במקום נסח טאבו מציגים אישור זכויות מרשות מקרקעי ישראל או מהחברה המשכנת. התהליך יכול להיות ארוך יותר, ולכן כדאי לבקש את האישור עוד לפני שמפרסמים.' },
        { q: 'תוך כמה זמן מדווחים לרשות המסים על המכירה?', a: 'בתוך 30 יום מיום העסקה. בדרך כלל עורך הדין מגיש את הדיווח.' },
        { q: 'מי משלם את היטל ההשבחה, המוכר או הקונה?', a: 'לפי החוק, מי שהיה הבעלים (או החוכר לדורות) כשאושרה התוכנית. בחוזה אפשר להסכים אחרת, ולכן חשוב לכתוב את זה במפורש.' },
      ],
    },
    en: {
      h1: 'What documents do you need to sell a home in Israel', cardTitle: 'Documents for selling a home',
      metaTitle: 'Documents Needed to Sell a Home in Israel | Afik Hanahal',
      description: 'The documents for selling an apartment or house in Israel: what to prepare before listing, before the contract and for the transfer, and where to get each one.',
      summary: 'Before you list you need three things: **proof of ownership** (a Tabu extract or a rights confirmation), **the building permit and plan**, and **the mortgage balance**. Tax and municipal confirmations are obtained after signing. Preparing the papers early avoids delays exactly when you have a buyer.',
      sections: [
        { h2: 'Before you list', table: { head: ['Document', 'Why you need it', 'Where to get it'], rows: [
          ['A current Tabu extract', 'Shows the owner and any mortgage, attachment or caveat', 'Ordered online from the Ministry of Justice, for a fee'],
          ['Rights confirmation', 'Instead of an extract, when the home is not registered in the Tabu', 'The Israel Land Authority or the housing company'],
          ['Building permit and plan', 'To compare what was approved with what was built', 'The building file at the local planning committee'],
          ['Mortgage payoff balance', 'To know how much comes off the proceeds', 'The bank'],
          ['Your own purchase contract', 'Helps with capital gains tax and the description of the property', 'Your files, or the lawyer who handled your purchase'],
          ['Municipal tax and building committee bills', 'Buyers ask, and an exact figure builds trust', 'The municipality and the building committee'],
        ] }, paras: ['The extract is [ordered on the government website](https://www.gov.il/he/service/land_registration_extract), and anyone may order one for any property. Check that the name, parcel and area are right, and that no old note is still there that could be removed.'] },
        { h2: 'Before you sign the contract', bullets: [
          '**ID of every owner.** If two people are registered, both sign.',
          '**Power of attorney** if an owner cannot attend. The lawyer drafts it.',
          '**An inheritance or probate order**, if the property was inherited and is not yet registered to the heirs.',
          '**A list of what stays**: air conditioners, kitchen, wardrobes. It goes into the contract.',
          '**Known defects in writing**: damp, an addition without a permit, a dispute with a neighbour. Telling the buyer first is better than an argument after signing.',
        ] },
        { h2: 'After signing: what the transfer of ownership needs', bullets: [
          '**Reporting to the Tax Authority** within 30 days of the deal, usually through the lawyer. ([Form 7000, Hebrew](https://www.gov.il/he/service/real-estate-tax-7000))',
          '**Capital gains tax confirmation**, after payment or an exemption.',
          '**A municipal confirmation for the Tabu**, showing no debts to the municipality on the property. ([Example: Tel Aviv, Hebrew](https://www.tel-aviv.gov.il/Residents/Assets/Pages/TransferringRights.aspx))',
          '**Betterment levy**, if a plan that raised the property\'s value was approved. [When it is due and how much](/en/guides/betterment-levy-guide/).',
          '**A bank letter** on paying off the mortgage and removing it from the register.',
          '**A signed deed of sale**, and a handover record with meter readings.',
        ] },
        { h2: 'Three common delays, and how to avoid them', bullets: [
          '**The home is not registered in the Tabu.** Find out early who keeps the records and how long a rights confirmation takes. [Tabu versus Israel Land Authority](/en/guides/tabu-vs-ila-leasehold/).',
          '**A balcony or room without a permit.** Check the building file before listing, not after the buyer finds it.',
          '**An old municipal debt.** Ask for a statement early: without the confirmation, ownership cannot be transferred.',
        ] },
        { h2: 'How we help', paras: ['When we market a property we go through this list with you before it is listed, so that you never reach signing with a document missing. [How we sell a property](/en/services/sell-your-property/). This is general information and does not replace a lawyer\'s advice on your own deal.'] },
      ],
      faq: [
        { q: 'What documents do I need to sell an apartment in Israel?', a: 'Before listing: a Tabu extract or rights confirmation, the building permit and plan, and the mortgage balance. For signing: ID of every owner and a power of attorney if needed. For the transfer: capital gains tax confirmation, a municipal confirmation for the Tabu and a mortgage payoff letter.' },
        { q: 'Can I sell a home that is not registered in the Tabu?', a: 'Yes. Instead of a Tabu extract you present a rights confirmation from the Israel Land Authority or the housing company. It can take longer, so ask for it before you list.' },
        { q: 'How soon must the sale be reported to the Tax Authority?', a: 'Within 30 days of the deal. The lawyer usually files the report.' },
        { q: 'Who pays the betterment levy, the seller or the buyer?', a: 'By law, whoever owned the property (or held the long lease) when the plan was approved. The contract may agree otherwise, so write it down explicitly.' },
      ],
    },
  },
]
