// The SEO plan the "SEO וחשיפה" screen shows next to the live data (research of 2026-12-05: competitors, the questions buyers
// and landowners ask, crawler rules). Search volumes are NOT in here — no keyword tool is connected (Google Ads Keyword Planner
// isn't linked), so the screen shows Search Console impressions / position for a keyword once it exists, and "לא נמדד"
// otherwise. status: live (a page answers it) · draft (written, waiting for approval in /drafts/) · gap (no page yet).
export const KEYWORDS = [
  // commercial — people about to buy / sell land
  { kw: 'מגרשים למכירה', cluster: 'רכישה', intent: 'מסחרי', url: '/services/land-for-sale/', status: 'live', pr: 'P1', conv: 'גבוה' },
  { kw: 'קרקעות למכירה', cluster: 'רכישה', intent: 'מסחרי', url: '/services/land-for-sale/', status: 'live', pr: 'P1', conv: 'גבוה' },
  { kw: 'מגרשים למכירה בשרון', cluster: 'אזורי', intent: 'מסחרי-מקומי', url: '/services/land-for-sale/', status: 'live', pr: 'P1', conv: 'גבוה' },
  { kw: 'מגרשים למכירה בהוד השרון', cluster: 'אזורי', intent: 'מסחרי-מקומי', url: '/areas/hod-hasharon/', status: 'live', pr: 'P1', conv: 'גבוה', note: 'העמוד כללי — כדאי עמוד קרקעות ייעודי לעיר', noteEn: 'The page is general — a land page for the city would fit better' },
  { kw: 'קרקעות למכירה במרכז', cluster: 'אזורי', intent: 'מסחרי-מקומי', url: '/areas/central-israel/', status: 'live', pr: 'P1', conv: 'גבוה' },
  { kw: 'מגרש לבית פרטי', cluster: 'רכישה', intent: 'מסחרי', url: '/services/land-for-sale/', status: 'live', pr: 'P1', conv: 'גבוה' },
  { kw: 'קרקעות להשקעה', cluster: 'השקעה', intent: 'מסחרי', url: '/services/land-investment/', status: 'live', pr: 'P1', conv: 'בינוני' },
  { kw: 'מכירת קרקע / יש לי קרקע למכירה', cluster: 'בעלי קרקע', intent: 'מסחרי', url: '/services/land-brokerage/', status: 'live', pr: 'P1', conv: 'גבוה' },
  { kw: 'חברה למכירה וקנייה של קרקעות ומגרשים', cluster: 'רכישה', intent: 'מסחרי', url: '/services/land-brokerage/', status: 'live', pr: 'P1', conv: 'גבוה' },
  { kw: 'אילו חברות מוכרות קרקע להשקעה בהוד השרון', cluster: 'אזורי', intent: 'מסחרי-מקומי', url: '/services/land-brokerage/', status: 'live', pr: 'P1', conv: 'גבוה' },
  { kw: 'מתווך קרקעות בשרון', cluster: 'בעלי קרקע', intent: 'מסחרי-מקומי', url: '/services/land-brokerage/', status: 'live', pr: 'P1', conv: 'גבוה' },
  // questions people ask before buying
  { kw: 'מה לבדוק לפני קניית מגרש', cluster: 'רכישה', intent: 'מידע', url: '/guides/land-due-diligence-checklist/', status: 'live', pr: 'P2', conv: 'בינוני' },
  { kw: 'איך בודקים זכויות בנייה במגרש', cluster: 'תכנון', intent: 'מידע', url: '/guides/how-to-check-building-rights/', status: 'live', pr: 'P2', conv: 'בינוני' },
  { kw: 'מה ההבדל בין קרקע חקלאית לקרקע לבנייה', cluster: 'תכנון', intent: 'מידע', url: '/guides/agricultural-vs-residential-land/', status: 'live', pr: 'P2', conv: 'בינוני' },
  { kw: 'קרקע בהפשרה', cluster: 'השקעה', intent: 'מידע', url: '/guides/rezoning-process/', status: 'live', pr: 'P2', conv: 'בינוני', note: 'להוסיף טבלת שלבים וזמנים', noteEn: 'Add a table of stages and timings' },
  { kw: 'השקעה בקרקע חקלאית סיכונים', cluster: 'השקעה', intent: 'מידע', url: '/guides/land-investment-red-flags/', status: 'live', pr: 'P2', conv: 'בינוני' },
  { kw: 'כמה עולה מגרש', cluster: 'רכישה', intent: 'מידע', url: '/guides/plot-price-components/', status: 'live', pr: 'P2', conv: 'בינוני' },
  { kw: 'מכרזי רמ"י מגרשים / בנה ביתך', cluster: 'רכישה', intent: 'מידע', url: '/guides/rmi-tenders-and-private-land/', status: 'live', pr: 'P2', conv: 'בינוני' },
  { kw: 'מס רכישה על קרקע', cluster: 'מיסוי', intent: 'מידע', url: '/tools/purchase-tax-calculator/', status: 'live', pr: 'P2', conv: 'נמוך' },
  { kw: 'היטל השבחה מי משלם', cluster: 'מיסוי', intent: 'מידע', url: '/guides/betterment-levy-guide/', status: 'live', pr: 'P3', conv: 'נמוך' },
  { kw: 'מגרש במושע', cluster: 'תכנון', intent: 'מידע', url: '/guides/undivided-land-musha/', status: 'live', pr: 'P3', conv: 'נמוך' },
  { kw: 'מגרשים לבנייה עצמית — מה לבדוק', cluster: 'רכישה', intent: 'מידע', url: '/guides/self-build-plot-checklist/', status: 'live', pr: 'P2', conv: 'בינוני' },
  { kw: 'נחלה למכירה בשרון', cluster: 'אזורי', intent: 'מסחרי-מקומי', url: '/guides/buying-a-nahala/', status: 'live', pr: 'P3', conv: 'גבוה' },
  { kw: 'איך מוכרים קרקע / מגרש', cluster: 'בעלי קרקע', intent: 'מסחרי', url: '/guides/how-to-sell-land/', status: 'live', pr: 'P1', conv: 'גבוה' },
  { kw: 'עסקת קומבינציה לבעלי קרקע', cluster: 'בעלי קרקע', intent: 'מסחרי', url: '/guides/combination-deal-for-landowners/', status: 'live', pr: 'P1', conv: 'גבוה' },
  { kw: 'קרקע בטאבו או קרקע מינהל', cluster: 'תכנון', intent: 'מידע', url: '/guides/tabu-vs-ila-leasehold/', status: 'live', pr: 'P2', conv: 'בינוני' },
  { kw: 'קרקע להשקעה בהוד השרון / מתחם 1202', cluster: 'אזורי', intent: 'מסחרי-מקומי', url: '/guides/hod-hasharon-1202-land/', status: 'live', pr: 'P1', conv: 'גבוה', note: 'סטטוס תכנוני מתוארך — לעדכן אחרי כל החלטה בוועדה', noteEn: 'Dated planning status — update after every committee decision' },
  { kw: 'קרקע להשקעה בכפר סבא / בן יהודה צפון / תמ"ל 3014', cluster: 'אזורי', intent: 'מסחרי-מקומי', url: '/guides/kfar-saba-ben-yehuda-north-land/', status: 'live', pr: 'P1', conv: 'גבוה', note: 'סטטוס תכנוני מתוארך — לעדכן אחרי כל דיון בוותמ"ל', noteEn: 'Dated planning status — update after every Vatmal hearing' },
  { kw: 'קרקע ברעננה / מערב רעננה / דיפו רעננה', cluster: 'אזורי', intent: 'מסחרי-מקומי', url: '/guides/raanana-west-land/', status: 'live', pr: 'P1', conv: 'גבוה', note: 'סטטוס תכנוני מתוארך — לעדכן כשרע/מק/2020 מאושרת', noteEn: 'Dated planning status — update when RA/MK/2020 is approved' },
  { kw: 'מגרשים למכירה בכפר סבא / ברעננה / ברמת השרון', cluster: 'אזורי', intent: 'מסחרי-מקומי', url: '', status: 'gap', pr: 'P2', conv: 'גבוה', note: 'רק אם יש היצע אמיתי בעיר', noteEn: 'Only with real supply in the city' },
  // English
  { kw: 'land for sale Israel / buy plot Israel', cluster: 'English', intent: 'commercial', url: '/en/services/land-for-sale/', status: 'live', pr: 'P2', conv: 'בינוני' },
  { kw: 'buying land in Israel as a foreigner', cluster: 'English', intent: 'informational', url: '/en/guides/buying-land-in-israel-as-a-foreigner/', status: 'live', pr: 'P2', conv: 'בינוני' },
  { kw: 'combination deal Israel landowner', cluster: 'English', intent: 'commercial', url: '/en/guides/combination-deal-for-landowners/', status: 'live', pr: 'P3', conv: 'בינוני' },
  { kw: 'betterment levy Israel', cluster: 'English', intent: 'informational', url: '/en/guides/betterment-levy-guide/', status: 'live', pr: 'P3', conv: 'נמוך' },
  { kw: 'נדל"ן בנתניה / דירות חדשות בנתניה', cluster: 'אזורי', intent: 'מסחרי-מקומי', url: '/areas/netanya/', status: 'live', pr: 'P1', conv: 'גבוה' },
  { kw: 'אילו מסמכים צריך כדי למכור דירה', cluster: 'מוכרים', intent: 'מידע', url: '/guides/documents-to-sell-property/', status: 'live', pr: 'P2', conv: 'גבוה' },
  { kw: 'דירות ברעננה', cluster: 'אזורי', intent: 'מסחרי-מקומי', url: '/areas/raanana/', status: 'live', pr: 'P1', conv: 'גבוה' },
  { kw: 'בתים למכירה ברמת השרון', cluster: 'אזורי', intent: 'מסחרי-מקומי', url: '/areas/ramat-hasharon/', status: 'live', pr: 'P1', conv: 'גבוה' },
  { kw: 'הדרך למכירת נכס', cluster: 'מוכרים', intent: 'מידע', url: '/guides/how-to-sell-property/', status: 'live', pr: 'P1', conv: 'גבוה' },
  { kw: 'דמי תיווך', cluster: 'מוכרים', intent: 'מידע', url: '/glossary/brokerage-fee/', status: 'live', pr: 'P2', conv: 'בינוני' },
  { kw: 'איתור כתובת לפי גוש חלקה', cluster: 'תכנון', intent: 'מידע', url: '/glossary/gush-helka/', status: 'live', pr: 'P3', conv: 'נמוך' },
  { kw: 'selling property in Israel', cluster: 'English', intent: 'commercial', url: '/en/guides/how-to-sell-property/', status: 'live', pr: 'P1', conv: 'גבוה' },
  // brand
  { kw: 'אפיק הנחל', cluster: 'מותג', intent: 'מותג', url: '/', status: 'live', pr: 'P1', conv: 'גבוה' },
]

// Link and mention opportunities — from the competitor research (domains seen ranking for land queries) and the standard
// local / directory profiles. Nothing here was contacted; outreach waits for the office's approval.
export const LINKS = [
  { site: 'Google Business Profile', kind: 'פרופיל עסקי', why: 'מפות גוגל וחיפוש מקומי ("מתווך קרקעות בהוד השרון")', action: 'לוודא שהפרופיל מאומת, קטגוריה "מתווך נדל"ן", קישור לאתר, תמונות, ביקורות אמיתיות', en: { kind: 'Business profile', why: 'Google Maps and local search ("land broker in Hod Hasharon")', action: 'Verify the profile, category "Real estate agent", website link, photos, genuine reviews' }, pr: 'P1' },
  { site: 'Bing Places + Bing Webmaster Tools', kind: 'פרופיל עסקי', why: 'Bing מזין את Copilot וחלק מחיפושי ChatGPT', action: 'לפתוח, לאמת את האתר ולשלוח את מפת האתר', en: { kind: 'Business profile', why: 'Bing feeds Copilot and part of ChatGPT search', action: 'Open, verify the site and submit the sitemap' }, pr: 'P1' },
  { site: 'madlan.co.il', kind: 'פורטל', why: 'מדורג על כל חיפוש "מגרשים למכירה בעיר"; כבר מציג את אפיק הנחל כמשווק', action: 'דף משרד מלא עם קישור לאתר, ומודעה לכל מגרש', en: { kind: 'Portal', why: 'Ranks for every "plots for sale in <city>" search; already shows Afik Hanahal as marketer', action: 'A full office page with a website link, and a listing per plot' }, pr: 'P1' },
  { site: 'yad2.co.il', kind: 'פורטל', why: 'מדורג על "קרקעות למכירה" ו"מגרשים למכירה"', action: 'פרופיל משרד, מודעות קרקע עם קישור לעמוד הנכס /p/<id>', en: { kind: 'Portal', why: 'Ranks for "land for sale" and "plots for sale"', action: 'Office profile, land listings linking to the property page /p/<id>' }, pr: 'P1' },
  { site: 'nadlancenter.co.il', kind: 'תוכן', why: 'המתחרה החזק בתוכן על קרקעות', action: 'הצעת מאמר אורח / ראיון מומחה על בדיקת קרקע בשרון', en: { kind: 'Content', why: 'The strongest content competitor on land', action: 'Offer a guest article / expert interview on checking land in the Sharon' }, pr: 'P2' },
  { site: 'midrag.co.il', kind: 'שאלות ותשובות', why: 'מדורג על שאלות צרות (היטל השבחה, מושע, תב"ע)', action: 'פרופיל מומחה ותשובות מקצועיות עם קישור למדריכים', en: { kind: 'Q&A', why: 'Ranks for narrow questions (betterment levy, undivided land, zoning)', action: 'Expert profile and professional answers linking to the guides' }, pr: 'P3' },
  { site: 'לשכת המתווכים בישראל', kind: 'איגוד מקצועי', why: 'אמינות וקישור מאתר מקצועי', action: 'לבדוק חברות ורישום במדריך החברים', en: { kind: 'Professional association', why: 'Trust and a link from a professional site', action: 'Check membership and the members directory' }, pr: 'P3' },
  { site: 'אתרי חדשות מקומיים בשרון', kind: 'תקשורת מקומית', why: 'קישורים מקומיים ואזכורי מותג', action: 'פרסום הסבר מקצועי (למשל סימני אזהרה בהשקעה בקרקע) — ללא תוכן ממומן', en: { kind: 'Local media', why: 'Local links and brand mentions', action: 'Publish a professional explainer (e.g. land investment red flags) — no sponsored content' }, pr: 'P3' },
  { site: 'דפי זהב / B144', kind: 'מדריך עסקים', why: 'עקביות פרטי העסק (שם, כתובת, טלפון) ברשת', action: 'לוודא רשומה מעודכנת עם קישור לאתר', en: { kind: 'Business directory', why: 'Consistent business details (name, address, phone) across the web', action: 'Make sure the listing is current with a website link' }, pr: 'P3' },
]

export const OUTREACH_DRAFT = {
  en: 'Hello,\nWe are Afik Hanahal, a land marketing and brokerage office in Hod Hasharon. We wrote practical guides on checking building rights and on red flags in land investment offers, and would be glad to offer you an original article on the subject (unpaid, no marketing content), or an expert interview.\nIf relevant, we will send a draft.\nThank you,\nIsrael Ben-Yehuda, Afik Hanahal',
  he: 'שלום,\nאנחנו אפיק הנחל, משרד לשיווק ותיווך קרקעות בהוד השרון. כתבנו מדריך מעשי על בדיקת זכויות בנייה ועל סימני אזהרה בהצעות להשקעה בקרקע, ונשמח להציע לכם מאמר מקורי בנושא (ללא תשלום ובלי תוכן שיווקי), או להתראיין כמומחים.\nאם זה רלוונטי, נשלח טיוטה.\nתודה,\nישראל בן יהודה, אפיק הנחל',
}
