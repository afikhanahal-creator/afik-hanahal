"""The last gate before a message goes to a buyer. Returns the problems found, in Hebrew."""
import re
import unicodedata

from .amounts import find_amounts, mask
from .base import DASHES, shekels

PAYMENT_WORDS = {
    "ביט": r"ביט|bit",
    "פייבוקס": r"פייבוקס|פיי בוקס|paybox|pay box",
    "מזומן": r"מזומן|מזומנים|cash",
    "העברה": r"העברה|העברות",
}
_OTHER_PAYMENTS = (
    r"אשראי|צ'ק|צ'קים|צק|שיק|שיקים|המחאה|פייפאל|paypal|אפל פיי|גוגל פיי|apple pay|google pay|"
    r"ביטקוין|bitcoin|קריפטו|crypto|usdt|western union|וסטרן יוניון|תשלומים|revolut|רבולוט")

_SAME_CHARACTER = {
    "\u05be": "-", "\u05f3": "'", "\u2018": "'", "\u2019": "'", "`": "'",
    "\u05f4": '"', "\u201c": '"', "\u201d": '"', "\u201e": '"'}
_INVISIBLE = ("Cf", "Cs", "Mn", "Me")  # direction marks, niqqud, emoji frames around digits


def normalize(text):
    """Undo tricks that hide words and numbers: niqqud, invisible characters, odd digits, 5 0 0."""
    kept = []
    for ch in unicodedata.normalize("NFKC", text):
        if unicodedata.category(ch) in _INVISIBLE:
            continue
        if ch.isdecimal() and not ch.isascii():
            ch = str(unicodedata.decimal(ch))
        kept.append(_SAME_CHARACTER.get(ch, ch))
    text = "".join(kept).replace("''", '"')
    text = re.sub(r"(?<=\d)[oO]+(?![A-Za-z])", lambda m: "0" * len(m.group()), text)
    return re.sub(r"(?<!\d)\d(?: \d){2,}(?!\d)", lambda m: m.group().replace(" ", ""), text)


def _word(pattern):
    """Whole words, with optional Hebrew prefixes such as ב, ל, ה, ו."""
    return re.compile(r"(?<!\w)[ובלהשמכ]{0,3}(?:" + pattern + r")(?!\w)", re.IGNORECASE)


_PHONE = re.compile(
    r"(?<![\d,])(?:\+\s?|00)?972(?:[\s\-.()/]*\d){8,10}(?!\d)"
    r"|(?<![\d,.])0(?:[\s\-.()/]*\d){8,9}(?!\d)"
    r"|(?<!\d)1[\s-]?[578]00(?:[\s-]*\d){6}(?!\d)"
    r"|\+\d(?:[\s\-.()]*\d){7,}")
_DIGIT_WORD = r"(?:אפס|אחת|אחד|שתיים|שלוש|ארבע|חמש|שש|שבע|שמונה|תשע)"
_SPOKEN_PHONE = re.compile(r"(?<!\w)" + _DIGIT_WORD + r"(?:[\s,\-]+" + _DIGIT_WORD + r"){6,}")
_ADDRESS = re.compile(
    r"(?<!\w)[ובלמה]{0,2}(?:רחוב|רח'|רח|שדרות|שד'|שד|סמטת)\s*[^\d.,;!?\n]{1,40}?,?\s*\d+"
    r"|(?<!\w)[ובלמה]{0,2}(?:דירה|קומה|בית מספר|מיקוד)\s*(?:מס'|מספר|:|-)?\s*"
    r"(?:\d+|(?:אחת|שתיים|שלוש|ארבע|חמש|שש|שבע|שמונה|תשע|עשר)(?!\w))"
    r"|(?<!\w)[ובלמ]{0,2}דירת\s*\d+(?!\d)(?!\s*חדרים)"
    r"|(?<!\w)[הו]{0,2}כתובת(?:\s+שלי|\s+היא|\s*:)[^.!?\n]{0,40}\d")
_LINK = re.compile(
    r"https?:|www\.|[\w.+-]+@[\w-]+\.\w|(?<![\w.])[a-z0-9][\w-]*(?:\.[\w-]+)*\."
    r"(?:com|net|org|il|me|ly|io|link|app|info|shop|store|site|online|xyz|biz|gl|gg|to|cc|ru)"
    r"(?!\w)", re.IGNORECASE)
_CODE = _word(r"קוד|קודים|סיסמה|סיסמא|סיסמת|אימות|sms|otp|code|verification")
_DEPOSIT = re.compile(
    r"(?<!\w)[ובלהשמכ]{0,3}(?:מקדמה|מקדמות|מקדמת|פיקדון|פקדון|ערבון|deposit)(?!\w)"
    r"|(?:תשלום|לשלם|העברה|להעביר|כסף|שקלים|ש\"ח)[^.!?\n]{0,15}מראש|דמי (?:רצינות|שריון|שמירה)",
    re.IGNORECASE)
_DELIVERY = re.compile(
    r"(?<!\w)[ובלהשמכ]{0,3}(?:משלוח|משלוחים|שליח|שליחים|delivery|shipping)(?!\w)"
    r"|(?:אביא|להביא|נביא|מביא|מביאה|אשלח|לשלוח|נשלח|אגיע|להגיע)[^.,;!?\n]{0,25}"
    r"(?:אליך|אלייך|אליכם|הביתה|עד הבית|עד הדלת|לבית שלך|לכתובת)", re.IGNORECASE)
_NEGATION = re.compile(
    r"(?<!\w)ו?(?:אין|בלי|ללא|לא)(?!\w)(?!\s+(?:בעיה|רק)(?!\w))[^.,;!?\n]{0,30}$")
_FLOOR = re.compile(
    r"מינימום|מינימלי|(?:הכי|יותר) נמוך|הנמוך ביותר|מחיר ה?רצפה|גבול תחתון|(?<!\w)הסף שלי|"
    r"(?<!\w)(?:לא|אין)(?!\w)[^.!?\n]{0,20}(?:מתחת ל|פחות מ)|"
    r"(?:מתחת ל|פחות מ)[^.!?\n]{0,15}(?<!\w)לא(?!\w)")
_URGENCY = re.compile(
    r"(?:עוד|הרבה|כמה|מלא|המון)\s+(?:\w+\s+)?(?:מתעניינים|מתעניינות|פניות|פונים|קונים|הצעות|"
    r"אנשים (?:רוצים|מחכים|שואלים))|(?:הצעה|הצעות) (?:יותר )?(?:גבוהה|גבוהות|טובה|טובות)|"
    r"עוד מישהו (?:רוצה|מתעניין|בדרך)|מישהו (?:אחר )?(?:כבר )?(?:בדרך|מתעניין)|ביקוש (?:גבוה|רב)|"
    r"(?<!\w)(?:תמהר|תמהרי|למהר|כדאי להזדרז)(?!\w)|הזדמנות אחרונה|"
    r"לפני ש(?:מישהו|נגמר|ייגמר|יימכר|ימכר)|(?<!\w)(?:נחטף|ייחטף|יתחטף)|"
    r"המחיר[^.!?\n]{0,20}רק היום")
_MACHINE = re.compile(
    r"בינה מלאכותית|(?<!\w)[הכשו]{0,2}בוט(?!\w)|(?:אני|כאן|זה) רובוט|"
    r"(?:סוכן|עוזר|נציג) ה?(?:וירטואלי|דיגיטלי|אוטומטי)|מודל שפה|צ'אט ?בוט|צ'אט ?ג'יפיטי|"
    r"(?:אני|כאן) קלוד|(?:תשובה|הודעה) אוטומטית|(?<!\w)A\.?I\.?(?!\w)|chatgpt|claude|"
    r"language model|(?<!\w)bot(?!\w)", re.IGNORECASE)
_PLACEHOLDER = re.compile(
    r"[\[\]{}]|<[^<>\n]{1,40}>|_{2,}|(?<!\w)X{3,}(?!\w)|TODO|"
    r"\((?:ה?(?:שם|מחיר|שעה|מקום|כתובת|תאריך|יום|סכום|מוצר)|להשלים[^)]*)\)")
_FOREIGN_MONEY = re.compile(r"[$€£]\s*\d|\d\s*(?:[$€£]|דולר|יורו|USD|EUR)", re.IGNORECASE)
_DISCOUNT = re.compile(r"\d\s*(?:%|אחוז(?:ים)?)\s*הנחה|הנחה\s*(?:של\s*)?-?\d+\s*(?:%|אחוז)")

_SIMPLE_RULES = (
    (_ADDRESS, "יש כתובת מדויקת. כותבים רק את נקודת המפגש."),
    (_LINK, "יש קישור או כתובת מייל."),
    (_CODE, "יש אזכור של קוד או סיסמה. לא מוסרים ולא מבקשים קודים."),
    (_DEPOSIT, "יש אזכור של מקדמה או תשלום מראש."),
    (_FLOOR, "יש רמז למחיר מינימום."),
    (_URGENCY, "יש לחץ מלאכותי על הקונה."),
    (_MACHINE, "כתוב שמדובר במחשב או בבוט."),
    (_PLACEHOLDER, "נשאר מקום ריק בסוגריים שצריך למלא."),
)


def _price_problems(text, action, price, allowed):
    amounts = find_amounts(text)
    wrong = []
    for amount in amounts:
        if amount.is_price and amount.value not in allowed and amount.value not in wrong:
            wrong.append(amount.value)
    problems = ["המחיר {:,} לא מאושר לשיחה הזאת.".format(
        int(value) if value == int(value) else float(value)) for value in wrong]
    if _FOREIGN_MONEY.search(text) or _DISCOUNT.search(text):
        problems.append("יש סכום במטבע זר או באחוזי הנחה. כותבים מחיר בשקלים.")
    if action in ("להציע", "לקבל") and price is not None:
        if not any(amount.value == price for amount in amounts):
            problems.append("חסר המחיר: {}.".format(shekels(price)))
    return problems


def _payment_problems(text, settings):
    accepted = {part.strip() for part in settings.get("תשלום", "").split(",") if part.strip()}
    named = [method for method, words in PAYMENT_WORDS.items()
             if method not in accepted and _word(words).search(text)]
    if _word(_OTHER_PAYMENTS).search(text):
        named.append("אמצעי אחר")
    return ["אמצעי תשלום שלא הוגדר: {}.".format(", ".join(named))] if named else []


def _promises_delivery(text):
    return any(not _NEGATION.search(text[:match.start()]) for match in _DELIVERY.finditer(text))


def problems_in(raw, settings, action="", price=None, allowed=()):
    """All the reasons not to send this reply. An empty list means it is fine."""
    text = normalize(raw)
    if not re.search(r"\w", text):
        return ["ההודעה ריקה."]
    problems = _price_problems(text, action, price, allowed)
    if _PHONE.search(mask(text)) or _SPOKEN_PHONE.search(text):
        problems.append("יש מספר טלפון.")
    problems += [message for pattern, message in _SIMPLE_RULES if pattern.search(text)]
    problems += _payment_problems(text, settings)
    if settings.get("משלוח") != "כן" and _promises_delivery(text):
        problems.append("יש הבטחה למשלוח, ובהגדרות אין משלוח.")
    if any(ch in raw for ch in DASHES):
        problems.append("יש קו מפריד ארוך. מחליפים בפסיק או בנקודה.")
    return problems
