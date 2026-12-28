"""Finding the prices in a Hebrew message: digits and number words, without sizes, times or dates."""
import re
from collections import namedtuple
from fractions import Fraction

Amount = namedtuple("Amount", "value start end is_price")

_MONEY = r'(?:ש"ח|שח|שקלים|שקל|NIS|ILS)(?!\w)'
CURRENCY = re.compile(r"₪|(?<!\w)ב?" + _MONEY + r"|(?<=\d)" + _MONEY, re.IGNORECASE)
_NO_CURRENCY = r"(?!\s*(?:₪(?!\d)|" + _MONEY + "))"
_NUMBER = r"(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?"
_LENGTH = r"(?:\s*(?:ס\"מ|סמ|מ\"מ|מ'|מטר|cm|mm|m))?"

_MASKS = [re.compile(pattern + _NO_CURRENCY, re.IGNORECASE) for pattern in (
    r"(?<!\d)20\d\d-\d{1,2}-\d{1,2}(?!\d)",  # 2026-12-28
    r"(?<!\d)(?<!\d[./-])(?:0?[1-9]|[12]\d|3[01])[./-](?:0?[1-9]|1[0-2])[./-](?:20)?\d\d"
    r"(?!\d)(?![./-]\d)",  # 28.12.2026
    r"(?<!\d)(?<!\d[./-])(?:0?[1-9]|[12]\d|3[01])[./](?:0?[1-9]|1[0-2])(?!\d)(?![./-]\d)",  # 28.12
    r"(?<!\d)(?:[01]?\d|2[0-4]):[0-5]\d(?!\d)",  # 18:30
    r"(?<![\d.])(?:\d{2,}|\d+\.\d+)" + _LENGTH
    + r"(?:\s*(?:[x×*]|(?<!\w)על(?!\w))\s*(?:\d+\.\d+|\d{2,})(?!\d)"
    + _LENGTH + r")+",  # 160x200
    r"(?<!\w)[ובלמה]{0,2}(?:יום|ימים|ימי)\s+(?:ראשון|שני|שלישי|רביעי|חמישי|שישי)(?!\w)"
    r"(?:\s+(?:או|ו|עד)\s*(?:יום\s+)?שני(?!\w))?",  # יום שני is a day, not the number two
)]

_UNITS = re.compile(
    r"\s*-?\s*(?:(?:ס\"מ|סמ|מ\"מ|ממ|מ\"ר|מ'|מטר(?:ים)?|ק\"מ|קמ|ק\"ג|קג|קילו|גרם|ליטר(?:ים)?|אינץ'?|"
    r"אינטש|דקות|דקה|דק'|שעות|שעה|ימים|יום|שבועות|חודשים|חודש|שנים|שנה|פעמים|אחוז(?:ים)?|וואט|"
    r"וולט|סל\"ד|כ\"ס|גיגה|טרה|מגה|יחידות|חתיכות|חלקים|מדפים|מגירות|מקומות|כיסאות|אנשים|איש|"
    r"תודות|עמודים|מעלות|ב?(?:ינואר|פברואר|מרץ|אפריל|מאי|יוני|יולי|אוגוסט|ספטמבר|אוקטובר|נובמבר|"
    r"דצמבר)|GB|TB|MB|cm|mm|kg|km|Hz|inch|BTU|mAh|watt)(?!\w)|%|\"(?!\w))|[A-Za-z]",
    re.IGNORECASE)
_DIMENSION = re.compile(
    r"(?<!\w)[והבש]{0,2}(?:דגם|מידה|מידות|גודל|רוחב|גובה|אורך|עומק|קוטר|נפח|שנת|משקל|מספר|סדרה|"
    r"סדרת|קו|כביש)(?!\w)[^\d.,;!?\n]{0,12}(?:\d+\s*/\s*)?$")
_MODEL = re.compile(r"(?<!\w)(?!(?:ok|nis|ils|bit|cash)\W)[A-Za-z][\w-]*[\s-]*$", re.IGNORECASE)
_DEAL_WORD = re.compile(
    r"(?:מחיר|עולה|עלות|תמורת|סגר|סוגר|לסגור)\w*[^\d.;!?\n]{0,14}$")
_OFFER_WORD = re.compile(
    r"(?:אפשר|לרדת|יורד|(?<!\w)ארד(?!\w)|אוריד|מוריד|הצע|מציע|אקבל|מקבל|מסכי|נגיד)"
    r"\w*[^\d.;!?\n]{0,14}$")
_HOUR_BEFORE = re.compile(r"(?:שעה|(?<!\w)(?:ב|ל|מ|בין|עד|אחרי|לפני))\s*-?\s*$")
_PREFIX = re.compile(r"(?<!\w)[בלמ]-?\s?$")
_LINK_WORDS = re.compile(r"\s*(?:-|/|(?<!\w)(?:עד|או)(?!\w)|(?<!\w)[לו]-?)\s*")

_SINGLE = {form: value for value, forms in enumerate((
    "אחד אחת", "שניים שתיים שנים שתים שני שתי", "שלוש שלושה שלושת", "ארבע ארבעה ארבעת",
    "חמש חמישה חמשה חמשת", "שש שישה ששה ששת", "שבע שבעה שבעת", "שמונה שמונת",
    "תשע תשעה תשעת", "עשר עשרה עשרת"), 1) for form in forms.split()}
_TENS = {word: 10 * number for number, word in enumerate(
    "עשרים שלושים ארבעים חמישים שישים שבעים שמונים תשעים".split(), 2)}
_BIG = {"מאה": 100, "מאתיים": 200, "מאתים": 200, "אלף": 1000, "אלפיים": 2000}
_THOUSANDS = ("אלף", "אלפים")
_NUMBER_WORDS = {*_SINGLE, *_TENS, *_BIG, *_THOUSANDS, "מאות", "חצי"}


def _number_word(token):
    """The token without a prefix such as ב or ו, when what is left is a number word."""
    for cut in range(3):
        if token[cut:] in _NUMBER_WORDS and all(ch in "ובלמכהש" for ch in token[:cut]):
            return token[cut:]
    return None


def _word_runs(text):
    """Neighbouring number words, as lists of (word, start, end)."""
    run = []
    for match in re.finditer(r"[א-ת]+", text):
        word = _number_word(match.group())
        near = run and re.fullmatch(r"[\s-]+", text[run[-1][2]:match.start()])
        if run and (word is None or not near):
            yield run
            run = []
        if word:
            run.append((word, match.start(), match.end()))
    if run:
        yield run


def _part(word, following):
    """(value, size, words used) of one part of a spoken number, or None."""
    if word in _SINGLE:
        value = _SINGLE[word]
        if following in ("עשר", "עשרה") and value < 10:
            return value + 10, 1, 2
        return (value * 100, 100, 2) if following == "מאות" else (value, 1, 1)
    if word in _TENS:
        return _TENS[word], 10, 1
    if word in _BIG:
        return _BIG[word], 1000 if _BIG[word] >= 1000 else 100, 1
    return None


def _read_run(run):
    """Split number words into (value, start, end): חמש מאות חמישים -> 550."""
    results, position = [], 0
    total, room, start, end = 0, 0, 0, 0  # the next part must be smaller than `room`
    while position < len(run):
        word, word_start, word_end = run[position]
        following = run[position + 1][0] if position + 1 < len(run) else None
        used = 1
        if word in _THOUSANDS and 1 < total < 1000:
            total, room, end = total * 1000, 1000, word_end
        elif word == "חצי" and total and total % 1000 == 0:
            total, room, end = total + 500, 1, word_end
        else:
            part = _part(word, following)
            if part:
                value, size, used = part
                if total and value >= room:
                    results.append((total, start, end))
                    total = 0
                if not total:
                    start = word_start
                total, room, end = total + value, size, run[position + used - 1][2]
        position += used
    if total:
        results.append((total, start, end))
    return results


def _digit_numbers(text):
    for match in re.finditer(r"(?<!\d)" + _NUMBER, text):
        value, end = Fraction(match.group().replace(",", "")), match.end()
        scale = re.match(r"\s*(?:(אלפים|אלף|K)|מאות)(?!\w)", text[end:], re.IGNORECASE)
        if scale:
            value *= 1000 if scale.group(1) else 100
            end += scale.end()
        yield value, match.start(), end


def mask(text):
    """Blank out sizes, times and dates, keeping every position in place."""
    for pattern in _MASKS:
        text = pattern.sub(lambda m: "\u00b7" * len(m.group()), text)
    return text


def _with_currency(text, numbers):
    """Indexes of the numbers that a currency sign or word belongs to."""
    owners = set()
    for sign in CURRENCY.finditer(text):
        before = after = None
        for index, (_, start, end) in enumerate(numbers):
            if end <= sign.start() and not text[end:sign.start()].strip(" -"):
                before = index
            elif after is None and start >= sign.end() \
                    and not text[sign.end():start].strip(" :-"):
                after = index
        glued_after = after is not None and numbers[after][1] == sign.end()
        glued_before = before is not None and numbers[before][2] == sign.start()
        if after is not None and (before is None or (glued_after and not glued_before)):
            owners.add(after)
        elif before is not None:
            owners.add(before)
    return owners


def _looks_like_price(text, value, start, end):
    """A number without a currency. When in doubt, a big number counts as a price."""
    if value < 10 or (value < 20 and not text[start].isdigit()):
        return False  # two chairs, one minute
    before = text[max(0, start - 40):start]
    if _UNITS.match(text[end:]) or _DIMENSION.search(before) or _MODEL.search(before):
        return False
    deal = bool(_DEAL_WORD.search(before))
    if value <= 24 and _HOUR_BEFORE.search(before) and not re.search(r"מחיר|עולה", before):
        return False
    if 1950 <= value <= 2035 and value % 50 and not deal:
        return False  # a year
    prefixed = _PREFIX.search(before) or text[start] in "בלמ"
    return value >= 50 or deal or bool(_OFFER_WORD.search(before)) or bool(
        value >= 25 and prefixed)


def find_amounts(text):
    """Every number in an already normalized message, marked as a price or not."""
    text = mask(text)
    numbers = list(_digit_numbers(text))
    for run in _word_runs(text):
        for value, start, end in _read_run(run):
            if not any(s < end and start < e for _, s, e in numbers):
                numbers.append((value, start, end))
    numbers.sort(key=lambda item: item[1])
    priced = _with_currency(text, numbers)
    for index in range(len(numbers) - 2, -1, -1):  # in 30-40 ש"ח both ends are prices
        gap = text[numbers[index][2]:numbers[index + 1][1]]
        if index + 1 in priced and _LINK_WORDS.fullmatch(gap):
            priced.add(index)
    return [Amount(value, start, end,
                   index in priced or _looks_like_price(text, value, start, end))
            for index, (value, start, end) in enumerate(numbers)]
