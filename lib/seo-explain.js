// What every number on "SEO וחשיפה" says, in words (pure, tested in lib/seo-explain.test.mjs; drawn by src/SeoFigures.jsx).
// explain(id, x, lang) → { what, read, next, tone } : what is counted · what this value means, good or not · what moves it.
// x = { v, prev, of, imp }. The reading comes from the value itself; where nobody can say "good" or "bad" it says so. tone: good | mid | low | ''
const nf = n => Number(n || 0).toLocaleString('en-US')
const pct = (v, p) => Math.round(Math.abs(v - p) / p * 100)
/** Against the 28 days before. Under 20 a change is mostly chance, and it says that */
function against(v, p, en) {
  if (p == null || v == null) return ''
  if (v === p) return en ? 'The same as the 28 days before.' : 'אותו מספר כמו ב-28 הימים שלפני.'
  const up = v > p
  if (Math.max(v, p) < 20 || !p) return en ? `${up ? 'More' : 'Fewer'} than before (${nf(p)}), but on numbers this small it may be chance.` : `${up ? 'יותר' : 'פחות'} מקודם (${nf(p)}), אבל במספרים כאלה קטנים זה יכול להיות מקרי.`
  return en ? `${up ? 'Up' : 'Down'} ${pct(v, p)}% from the 28 days before (${nf(p)}).` : `${up ? 'עלייה' : 'ירידה'} של ${pct(v, p)}% לעומת 28 הימים שלפני (${nf(p)}).`
}
const trend = (v, p) => (p == null || v === p || Math.max(v, p) < 20 ? '' : v > p ? 'good' : 'low')
const one = (n, of) => Math.round(of / n)

const X = {
  clicks: (x, en) => ({
    what: en ? 'How many times someone saw your site in the Google results, clicked, and came in.' : 'כמה פעמים מישהו ראה את האתר שלכם בתוצאות של גוגל, לחץ ונכנס.',
    read: [x.v >= 28 ? (en ? `About ${Math.round(x.v / 28)} visits a day.` : `בערך ${Math.round(x.v / 28)} כניסות ביום.`) : '', against(x.v, x.prev, en)].filter(Boolean).join(' '), tone: trend(x.v, x.prev),
    next: en ? 'It grows in two ways: a higher place on Google, and a title people want to click.' : 'המספר עולה בשתי דרכים: מקום גבוה יותר בגוגל, וכותרת שמזמינה ללחוץ.',
  }),
  impressions: (x, en) => ({
    what: en ? 'How many times a page of yours appeared in the results of a search, also when nobody clicked.' : 'כמה פעמים עמוד שלכם הופיע בתוצאות של חיפוש, גם אם אף אחד לא לחץ.',
    read: against(x.v, x.prev, en), tone: trend(x.v, x.prev),
    next: en ? 'More impressions mean Google shows you for more searches. It is the first step: clicks come after it.' : 'יותר הופעות אומר שגוגל מציג אתכם ביותר חיפושים. זה הצעד הראשון, והקליקים באים אחריו.',
  }),
  position: (x, en) => ({
    what: en ? 'Your average place in the results, over every search you appeared in. 1 is the top, and a page of results has about 10.' : 'המקום הממוצע שלכם בתוצאות, בכל החיפושים שהופעתם בהם. 1 הוא הראשון, ובכל עמוד תוצאות יש בערך 10.',
    read: [x.v ? (en ? `${x.v} is about page ${Math.ceil(x.v / 10)}.` : `${x.v} זה בערך עמוד ${Math.ceil(x.v / 10)}.`) : '', x.prev ? (Math.abs(x.v - x.prev) < 1 ? (en ? 'Almost unchanged.' : 'כמעט בלי שינוי.') : x.v < x.prev ? (en ? `Better than before (${x.prev}): lower is higher up.` : `טוב מקודם (${x.prev}): מספר נמוך יותר הוא מקום גבוה יותר.`) : (en ? `Worse than before (${x.prev}).` : `פחות טוב מקודם (${x.prev}).`)) : ''].filter(Boolean).join(' '),
    tone: !x.v ? '' : x.v <= 10 ? 'good' : x.v <= 20 ? 'mid' : 'low',
    next: en ? 'The average also holds searches you hardly appear in, so it moves slowly. "Searches on page one" says more.' : 'הממוצע כולל גם חיפושים שאתם בקושי מופיעים בהם, ולכן הוא זז לאט. "חיפושים בעמוד הראשון" אומר יותר.',
  }),
  ctr: (x, en) => ({
    what: en ? 'Out of everyone who saw you on Google, how many clicked.' : 'מכל מי שראה אתכם בגוגל, כמה לחצו.',
    read: x.v > 0 ? (en ? `One click for every ${nf(Math.round(100 / x.v))} impressions.` : `קליק אחד על כל ${nf(Math.round(100 / x.v))} הופעות.`) : (en ? 'No clicks yet.' : 'עוד אין קליקים.'), tone: '',
    next: en ? 'It is low mostly because of the place: hardly anyone reaches page two or three. On a page that is already high, a better title raises it.' : 'הוא נמוך בעיקר בגלל המקום: כמעט אף אחד לא מגיע לעמוד השני או השלישי. בעמוד שכבר גבוה, כותרת טובה יותר מעלה אותו.',
  }),
  page1: (x, en) => ({
    what: en ? 'How many different searches show you among the first 10 results.' : 'בכמה חיפושים שונים אתם מופיעים בין 10 התוצאות הראשונות.',
    read: [x.of ? (en ? `Out of ${nf(x.of)} searches Google listed for you.` : `מתוך ${nf(x.of)} חיפושים שגוגל פירט עליכם.`) : '', x.prev == null ? '' : x.v === x.prev ? (en ? 'No change.' : 'בלי שינוי.') : (en ? `It was ${nf(x.prev)}.` : `קודם היו ${nf(x.prev)}.`)].filter(Boolean).join(' '), tone: x.prev == null || x.v === x.prev ? '' : x.v > x.prev ? 'good' : 'low',
    next: en ? 'This is the number to follow: almost every click on Google happens on page one.' : 'זה המספר שכדאי לעקוב אחריו: כמעט כל הקליקים בגוגל קורים בעמוד הראשון.',
  }),
  top3: (x, en) => ({
    what: en ? 'How many searches show you in one of the first three places.' : 'בכמה חיפושים אתם באחד משלושת המקומות הראשונים.',
    read: en ? 'Some are searches for your own name or very narrow ones, so a place here does not always bring many visits.' : 'חלק מהם חיפושים של השם שלכם או חיפושים נדירים, ולכן מקום גבוה לא תמיד מביא הרבה כניסות.', tone: '',
    next: en ? 'The first three places get most of the clicks. That is where the agent tries to bring the land searches.' : 'שלושת המקומות הראשונים מקבלים את רוב הקליקים. לשם הסוכן מנסה להביא את החיפושים על קרקעות.',
  }),
  page2: (x, en) => ({
    what: en ? 'Searches that show you in places 11 to 20, on the second page.' : 'חיפושים שאתם מופיעים בהם במקומות 11 עד 20, בעמוד השני.',
    read: en ? 'The nearest chance: a small improvement to the page can move them to page one.' : 'זו ההזדמנות הקרובה ביותר: שיפור קטן בעמוד יכול להעביר אותם לעמוד הראשון.', tone: 'mid',
    next: en ? 'The agent adds answers and links to these pages first.' : 'לעמודים האלה הסוכן מוסיף קודם תשובות וקישורים.',
  }),
  indexed: (x, en) => ({
    what: en ? 'How many pages of the site Google keeps in its index. A page that is not there cannot appear in any search.' : 'כמה מעמודי האתר שמורים אצל גוגל. עמוד שלא שמור שם לא יכול להופיע באף חיפוש.',
    read: x.of ? (en ? `${Math.round(x.v / x.of * 100)}% of ${nf(x.of)} pages. ${nf(x.of - x.v)} are missing.` : `${Math.round(x.v / x.of * 100)}% מתוך ${nf(x.of)} עמודים. חסרים ${nf(x.of - x.v)}.`) : '', tone: !x.of ? '' : x.v / x.of >= .85 ? 'good' : x.v / x.of >= .6 ? 'mid' : 'low',
    next: en ? 'Google takes requests only from a person, about 10 a day, in Search Console. The agent adds links that help it find them.' : 'גוגל מקבל בקשות רק מאדם, בערך 10 ביום, דרך Search Console. הסוכן מוסיף קישורים שעוזרים לו למצוא אותם.',
  }),
  ai: (x, en) => ({
    what: en ? 'We ask an AI engine fixed questions your clients might ask, and check whether the answer names you.' : 'אנחנו שואלים מנוע AI שאלות קבועות שלקוחות עשויים לשאול, ובודקים אם התשובה מזכירה אתכם.',
    read: x.of ? (en ? `Named in ${x.v} of ${x.of} questions.` : `מוזכרים ב-${x.v} מתוך ${x.of} שאלות.`) : (en ? 'Not checked yet.' : 'עוד לא נבדק.'), tone: !x.of ? '' : x.v / x.of >= .5 ? 'good' : x.v / x.of >= .25 ? 'mid' : 'low',
    next: en ? 'These engines name businesses they meet in several places: clear pages on your site, a Google profile, reviews and professional directories. It is one engine, checked once a week.' : 'המנועים מזכירים עסקים שהם פוגשים בכמה מקומות: עמודים ברורים באתר, פרופיל בגוגל, ביקורות ואתרים מקצועיים. זה מנוע אחד, שנבדק פעם בשבוע.',
  }),
  visits: (x, en) => ({
    what: en ? 'Visits by people who came from a search engine. It is counted on the site itself, so it differs a little from the clicks Google reports.' : 'כניסות של אנשים שהגיעו ממנוע חיפוש. הספירה נעשית באתר עצמו, ולכן היא שונה קצת מהקליקים שגוגל מדווח.',
    read: against(x.v, x.prev, en), tone: trend(x.v, x.prev),
    next: en ? 'Visits from ads or from a link somebody sent are not counted here.' : 'כניסות ממודעות או מקישור שמישהו שלח לא נספרות כאן.',
  }),
  contacts: (x, en) => ({
    what: en ? 'Visitors from search who did something: left details, called, or opened WhatsApp or an email.' : 'מבקרים מחיפוש שעשו פעולה: השאירו פרטים, חייגו, או פתחו וואטסאפ או מייל.',
    read: x.v && x.of ? (en ? `One contact for every ${nf(one(x.v, x.of))} visits.` : `פנייה אחת על כל ${nf(one(x.v, x.of))} כניסות.`) : x.v === 0 ? (en ? 'None in these 28 days.' : 'לא היו ב-28 הימים האלה.') : '', tone: '',
    next: en ? 'This is the number that matters most in the end. When visits grow and contacts do not, the page needs a clearer call to get in touch.' : 'בסוף זה המספר הכי חשוב. אם הכניסות עולות והפניות לא, צריך בעמוד הזמנה ברורה יותר ליצור קשר.',
  }),
  aiVisits: (x, en) => ({
    what: en ? 'Visits by people who clicked a link to you inside an answer of ChatGPT, Gemini, Perplexity and the like.' : 'כניסות של אנשים שלחצו על קישור אליכם בתוך תשובה של ChatGPT, Gemini, Perplexity ודומיהם.',
    read: against(x.v, x.prev, en), tone: trend(x.v, x.prev),
    next: en ? 'The real influence is larger: many read the name in the answer and then search for it.' : 'ההשפעה האמיתית גדולה יותר: הרבה אנשים קוראים את השם בתשובה ואז מחפשים אותו.',
  }),
  aiContacts: (x, en) => ({
    what: en ? 'Contacts by people who came from an AI answer.' : 'פניות של אנשים שהגיעו מתשובה של AI.',
    read: x.v && x.of ? (en ? `One contact for every ${nf(one(x.v, x.of))} visits.` : `פנייה אחת על כל ${nf(one(x.v, x.of))} כניסות.`) : x.v === 0 ? (en ? 'None in these 28 days.' : 'לא היו ב-28 הימים האלה.') : '', tone: '',
    next: en ? 'Few people, but they arrive after they read about you.' : 'מעט אנשים, אבל הם מגיעים אחרי שכבר קראו עליכם.',
  }),
  score: (x, en) => ({
    what: en ? 'A technical score of our own, not of Google: 100 means the daily check found nothing to fix.' : 'ציון טכני שלנו, לא של גוגל: 100 אומר שהבדיקה היומית לא מצאה מה לתקן.',
    read: x.v == null ? '' : x.v >= 90 ? (en ? 'The site is in good shape. What is missing now is not technical.' : 'האתר במצב טוב. מה שחסר עכשיו הוא לא טכני.') : x.v >= 70 ? (en ? 'There are things worth fixing.' : 'יש דברים שכדאי לתקן.') : (en ? 'Fix this before anything else.' : 'את זה מתקנים לפני הכול.'), tone: x.v == null ? '' : x.v >= 90 ? 'good' : x.v >= 70 ? 'mid' : 'low',
    next: en ? 'A high score does not lift you on Google by itself. It means nothing is holding you back.' : 'ציון גבוה לא מעלה אתכם לבדו בגוגל. הוא אומר ששום דבר טכני לא עוצר אתכם.',
  }),
  pages: (x, en) => ({
    what: en ? 'How many pages of the site the check opened, one by one.' : 'כמה עמודים באתר הבדיקה פתחה, אחד אחד.', read: '', tone: '',
    next: en ? 'A new page or property joins the check by itself.' : 'עמוד או נכס חדש נכנס לבדיקה לבד.',
  }),
  broken: (x, en) => ({
    what: en ? 'Links inside the site that lead to a page that does not exist.' : 'קישורים בתוך האתר שמובילים לעמוד שלא קיים.',
    read: x.v === 0 ? (en ? 'None, as it should be.' : 'אין, וזה מצוין.') : (en ? 'Every one of them stops a visitor and Google.' : 'כל אחד מהם עוצר גם גולש וגם את גוגל.'), tone: x.v === 0 ? 'good' : 'low', next: '',
  }),
  ms: (x, en) => ({
    what: en ? 'How long the server takes to start answering. 1,000 ms is one second.' : 'כמה זמן לוקח לשרת להתחיל לענות. 1,000 ms הם שנייה אחת.',
    read: !x.v ? '' : x.v <= 800 ? (en ? 'Fast.' : 'מהיר.') : x.v <= 1800 ? (en ? 'Could be faster.' : 'יכול להיות מהיר יותר.') : (en ? 'Slow: people leave before the page opens.' : 'איטי: אנשים עוזבים לפני שהעמוד נפתח.'), tone: !x.v ? '' : x.v <= 800 ? 'good' : x.v <= 1800 ? 'mid' : 'low',
    next: en ? 'Google counts up to 800 as good.' : 'גוגל מחשיב עד 800 כטוב.',
  }),
}
export const EXPLAINED = Object.keys(X)
export function explain(id, x = {}, lang = 'he') {
  if (!X[id] || x.v === undefined) return null
  return X[id](x, lang === 'en')
}
