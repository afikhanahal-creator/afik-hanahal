"""Shared basics: errors, cleaning of text, and reading and printing amounts of money."""
import re
import unicodedata

MAX_AMOUNT = 10_000_000
DASHES = "\u2012\u2013\u2014\u2015\u2212\u2e3a\u2e3b\ufe58"
_DASH_TO_HYPHEN = {ord(ch): "-" for ch in DASHES}


class ToolError(Exception):
    """A problem to show the user in Hebrew. `code` is the exit code."""

    code = 2

    def __init__(self, message, **details):
        super().__init__(message)
        self.message = message
        self.details = details


class BadInput(ToolError):
    code = 2


class NotAllowed(ToolError):
    code = 1


def plain_dashes(text):
    return text.translate(_DASH_TO_HYPHEN)


def clean_line(text):
    """One tidy line: no control or direction characters, single spaces, plain hyphens."""
    kept = []
    for ch in text:
        category = unicodedata.category(ch)
        if category in ("Cc", "Zl", "Zp"):
            kept.append(" ")
        elif category not in ("Cf", "Cs"):
            kept.append(ch)
    return " ".join(plain_dashes("".join(kept)).split())


def required_name(text, what):
    name = clean_line(text)
    if not re.search(r"\w", name):
        raise BadInput("חסר שם של {}.".format(what))
    if len(name) > 120:
        raise BadInput("השם של ה{} ארוך מדי (עד 120 תווים).".format(what))
    return name


def parse_amount(raw, what, minimum=1):
    """Whole shekels out of text such as 1200, 1,200 or 1200 ש"ח."""
    text = clean_line(str(raw))
    text = re.sub(r'\s*(₪|ש["״]ח|שקלים|שקל)\s*', "", text)
    if not re.fullmatch(r"(\d{1,3}(,\d{3})+|\d+)(\.0+)?", text, re.ASCII):
        raise BadInput('{}: צריך מספר שלם בשקלים, קיבלתי "{}".'.format(what, clean_line(str(raw))))
    digits = text.split(".")[0].replace(",", "")
    if len(digits.lstrip("0")) > 8 or int(digits) > MAX_AMOUNT:
        raise BadInput("{}: המספר גדול מדי.".format(what))
    value = int(digits)
    if value < minimum:
        raise BadInput("{}: צריך להיות לפחות {}.".format(what, minimum))
    return value


def shekels(amount):
    return '{:,} ש"ח'.format(amount)


def file_stem(number, name):
    """A safe and unique file name for a product."""
    safe = re.sub(r"[^\w\- ]+", " ", name)
    return "{}-{}".format(number, " ".join(safe.split())[:60].strip() or "product")
