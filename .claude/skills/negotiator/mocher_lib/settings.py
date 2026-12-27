"""The seller's settings: which keys exist, what they may hold, and what is still missing."""
import re

from .base import BadInput, clean_line
from .replycheck import PAYMENT_WORDS, problems_in
from .schedule import parse_hours

DEFAULTS = {"שליחה": "ידנית"}
CHOICES = {"משלוח": ("כן", "לא"), "שבת": ("כן", "לא"), "שליחה": ("ידנית", "אוטומטית")}
EXPLAIN = {
    "מקום": "נקודת מפגש ציבורית, בלי כתובת הבית",
    "שעות": 'מתי נוח שיבואו, למשל "א-ה 18:00-21:00, ו 9:00-13:00"',
    "תשלום": "ביט, פייבוקס, מזומן, העברה",
    "משלוח": "כן או לא",
    "שבת": "כן אם שומרים שבת",
    "שליחה": "ידנית או אוטומטית",
    "אזור": "אזור כללי, למשל רמת גן",
}


def _payments(value):
    chosen = [part.strip() for part in re.split(r"[,/+]", value) if part.strip()]
    unknown = [part for part in chosen if part not in PAYMENT_WORDS]
    if unknown or not chosen:
        raise BadInput("אמצעי תשלום לא מוכר: {}. אפשר: {}.".format(
            ", ".join(unknown) or value, ", ".join(PAYMENT_WORDS)))
    return ", ".join(method for method in PAYMENT_WORDS if method in chosen)


def _public_place(key, value):
    """The place goes into replies as is, so it has to pass the same check as a reply."""
    if problems_in(value, {"משלוח": "כן", "תשלום": ",".join(PAYMENT_WORDS)}):
        raise BadInput("{}: כותבים מקום ציבורי או אזור כללי, בלי כתובת מדויקת, מספרים, "
                       "טלפון או קישור.".format(key))
    return value


def _checked(key, value):
    if key not in EXPLAIN:
        raise BadInput('אין הגדרה בשם "{}". אפשר: {}.'.format(key, ", ".join(EXPLAIN)))
    if not value:
        raise BadInput("{}: חסר ערך. {}.".format(key, EXPLAIN[key]))
    if len(value) > 200:
        raise BadInput("{}: הערך ארוך מדי.".format(key))
    if key in CHOICES:
        if value not in CHOICES[key]:
            raise BadInput("{}: אפשר רק {}.".format(key, " או ".join(CHOICES[key])))
        return value
    if key == "שעות":
        parse_hours(value)
        return value
    return _payments(value) if key == "תשלום" else _public_place(key, value)


def parse_pairs(pairs):
    """KEY=VALUE texts to a checked dict. Fails before anything is saved."""
    changes = {}
    for pair in pairs:
        key, sign, value = pair.partition("=")
        if not sign:
            raise BadInput('כותבים שם=ערך, למשל משלוח=לא. קיבלתי "{}".'.format(clean_line(pair)))
        key = clean_line(key)
        changes[key] = _checked(key, clean_line(value).strip("\"'"))
    return changes


def view(settings):
    """All settings with defaults, and the keys the seller has not answered yet."""
    current = {key: settings.get(key, DEFAULTS.get(key)) for key in EXPLAIN}
    return current, [key for key, value in current.items() if value is None]
