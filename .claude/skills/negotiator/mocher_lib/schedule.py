"""Pickup hours, free slots, calendar files, and good times to post."""
import re
from datetime import datetime, time, timedelta

from . import clock
from .base import BadInput, NotAllowed, file_stem, plain_dashes, shekels
from .hebcal import closed_day
from .names import words_of
from .storage import home, write_atomic

MEETING = timedelta(minutes=30)
GAP = timedelta(minutes=45)
NOTICE = timedelta(hours=2)
HOLD = timedelta(hours=24)
HOLD_AFTER_PICKUP = timedelta(hours=3)
SHABBAT_START, SHABBAT_END = time(14, 0), time(20, 0)

_DAY_LETTERS = "אבגדהוש"  # Sunday to Saturday
_WINDOW = re.compile(
    r"([אבגדהוש][אבגדהוש'\s,-]*?)\s*(\d{1,2}(?::\d{2})?)\s*-\s*(\d{1,2}(?::\d{2})?)(?!\d|:)")
_BIG_FURNITURE = set(
    "ספה ספת ספות מיטה מיטת מיטות ארון ארונות שולחן שולחנות מזנון שידה שידת קומודה כורסה "
    "כורסת כורסא ספרייה ספריית ספריה ויטרינה כוננית מזרן מזרון שזלונג".split())
_LEADING_WORDS = {"סט", "זוג", "פינת", "מערכת", "סלון"}


# --- opening hours -------------------------------------------------------------------------

def _minutes(text):
    hours, _, minutes = text.partition(":")
    total = int(hours) * 60 + int(minutes or 0)
    if int(minutes or 0) > 59 or total > 24 * 60:
        raise BadInput('שעה לא קיימת: "{}".'.format(text))
    return total


def _days(text):
    chosen = []
    for piece in filter(None, re.split(r"[,\s]+", re.sub(r"\s*-\s*", "-", text.replace("'", "")))):
        ends = piece.split("-")
        if len(ends) > 2 or any(len(end) != 1 for end in ends):
            raise BadInput('לא הבנתי את הימים "{}". לדוגמה: א-ה'.format(text.strip()))
        first, last = _DAY_LETTERS.index(ends[0]), _DAY_LETTERS.index(ends[-1])
        if first > last:
            raise BadInput('טווח הימים "{}" הפוך.'.format(piece))
        chosen += range(first, last + 1)
    return chosen


def parse_hours(text):
    """'א-ה 18:00-21:00, ו 9:00-13:00' -> [(day, start, end)], day 0 is Sunday, in minutes."""
    source = re.sub("[\u05f3\u2019]", "'", plain_dashes(text)).replace("שבת", "ש")
    source = re.sub(r"(?<!\w)(?:ימים|יום|בשעות|שעות)(?!\w)", " ", source).strip(" ,;.")
    windows, position = [], 0
    for match in _WINDOW.finditer(source):
        if source[position:match.start()].strip(" ,;"):
            break
        start, end = _minutes(match.group(2)), _minutes(match.group(3))
        if start >= end:
            raise BadInput("שעת הסיום צריכה להיות אחרי שעת ההתחלה: {}.".format(match.group()))
        windows += [(day, start, end) for day in _days(match.group(1))]
        position = match.end()
    if not windows or source[position:].strip(" ,;"):
        raise BadInput('לא הבנתי את השעות. כותבים כך: שעות="א-ה 18:00-21:00, ו 9:00-13:00"')
    return sorted(set(windows))


# --- what is closed ------------------------------------------------------------------------

def _touches_shabbat(start, end):
    friday = start.date() - timedelta(days=(start.weekday() - 4) % 7)
    begins = datetime.combine(friday, SHABBAT_START)
    finishes = datetime.combine(friday + timedelta(days=1), SHABBAT_END)
    return start < finishes and end > begins


def closed_reason(start, end, settings):
    holiday = closed_day(start.date())
    if holiday:
        return holiday
    if settings.get("שבת") == "כן" and _touches_shabbat(start, end):
        return "שבת"
    return None


# --- holds and bookings --------------------------------------------------------------------

def active_hold(product, now):
    """The hold on a product, if it has not run out yet."""
    hold = product["hold"]
    if hold and product["state"] != "נמכר" and now < clock.parse_moment(hold["until"]):
        return hold
    return None


def make_hold(buyer, price, now, pickup=None):
    until = pickup + HOLD_AFTER_PICKUP if pickup else now + HOLD
    return {"buyer": buyer, "price": price, "until": clock.stamp(until),
            "pickup": clock.stamp(pickup) if pickup else None}


def booked_times(products, now, ignore=None):
    return [clock.parse_moment(hold["pickup"]) for product in products
            for hold in [active_hold(product, now)]
            if hold and hold["pickup"] and product["id"] != ignore]


# --- slots ---------------------------------------------------------------------------------

def hours_of(settings):
    if not settings.get("שעות"):
        raise NotAllowed('חסרות שעות לאיסוף. לדוגמה: setup שעות="א-ה 18:00-21:00"')
    return parse_hours(settings["שעות"])


def slot_problem(moment, store, now, ignore=None):
    """Why this pickup time is not possible, or None."""
    if moment < now + NOTICE:
        return "צריך לפחות שעתיים מראש"
    closed = closed_reason(moment, moment + MEETING, store.settings)
    if closed:
        return "אין איסוף: {}".format(closed)
    if store.settings.get("שעות"):
        day, minute = (moment.weekday() + 1) % 7, moment.hour * 60 + moment.minute
        length = MEETING.seconds // 60
        if not any(day == d and start <= minute and minute + length <= end
                   for d, start, end in parse_hours(store.settings["שעות"])):
            return "מחוץ לשעות שהוגדרו"
    if any(abs(moment - other) < GAP for other in booked_times(store.products, now, ignore)):
        return "יש איסוף אחר קרוב מדי"
    return None


def free_slots(store, now, days=7, ignore=None):
    windows, found = hours_of(store.settings), set()
    for offset in range(days + 1):
        midnight = datetime.combine(now.date() + timedelta(days=offset), time())
        for day, start, end in windows:
            if day == (midnight.weekday() + 1) % 7:
                found.update(midnight + timedelta(minutes=m) for m in range(start, end, 60))
    return [moment for moment in sorted(found) if moment <= now + timedelta(days=days)
            and slot_problem(moment, store, now, ignore) is None]


def suggested_slots(store, now, count=3, ignore=None):
    """A few slots to offer a buyer, on different days when possible."""
    slots = free_slots(store, now, 14, ignore)
    first_of_day = {}
    for moment in slots:
        first_of_day.setdefault(moment.date(), moment)
    chosen = list(first_of_day.values())[:count]
    chosen += [moment for moment in slots if moment not in chosen][:count - len(chosen)]
    return sorted(chosen)


# --- calendar file -------------------------------------------------------------------------

def _fold(line):
    """Split a line to at most 75 bytes, never inside a character."""
    pieces, current, size = [], "", 0
    for ch in line:
        width = len(ch.encode("utf-8"))
        if size + width > 75:
            pieces.append(current)
            current, size = " ", 1
        current += ch
        size += width
    return "\r\n".join(pieces + [current])


def _escape(text):
    return re.sub(r"([\\;,])", r"\\\1", text).replace("\n", "\\n")


def calendar_path(product):
    return home() / "calendar" / (file_stem(product["id"], product["name"]) + ".ics")


def write_calendar(product, hold, settings, now):
    start = clock.parse_moment(hold["pickup"])

    def utc(moment):
        return clock.to_utc(moment).strftime("%Y%m%dT%H%M%SZ")

    title = _escape("איסוף: {} ({})".format(product["name"], hold["buyer"]))
    details = "מחיר: {}".format(shekels(hold["price"]))
    if settings.get("תשלום"):
        details += "\nתשלום: {}".format(settings["תשלום"])
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//AI Master//Marketplace Hebrew//HE",
             "CALSCALE:GREGORIAN", "BEGIN:VEVENT",
             "UID:pickup-{}-{}@marketplace-he".format(product["id"], utc(start)),
             "DTSTAMP:" + utc(now), "DTSTART:" + utc(start), "DTEND:" + utc(start + MEETING),
             "SUMMARY:" + title, "DESCRIPTION:" + _escape(details)]
    if settings.get("מקום"):
        lines.append("LOCATION:" + _escape(settings["מקום"]))
    lines += ["BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-PT1H", "DESCRIPTION:" + title,
              "END:VALARM", "END:VEVENT", "END:VCALENDAR"]
    path = calendar_path(product)
    write_atomic(path, plain_dashes("\r\n".join(_fold(line) for line in lines) + "\r\n"))
    return path


# --- when to post --------------------------------------------------------------------------

def is_big_furniture(name):
    words = [word[1:] if word.startswith("ה") else word for word in words_of(name)]
    if words and words[0] in _LEADING_WORDS:
        return words[0] == "פינת" or any(word in _BIG_FURNITURE for word in words[1:2])
    return bool(words) and words[0] in _BIG_FURNITURE


def posting_times(name, settings, now, count=3):
    """The next good windows to post as (start, end, reason)."""
    big = bool(name) and is_big_furniture(name)
    if big:
        plan = {3: ("10:30", "12:00", "לקראת סוף השבוע מתכננים הובלה של רהיט גדול"),
                4: ("10:30", "12:00", "שישי בבוקר יש זמן לחפש רהיטים ולתאם הובלה"),
                5: ("20:30", "22:00", "במוצאי שבת הרבה אנשים בבית וגוללים")}
    else:
        evening = ("19:30", "21:00", "ערב באמצע השבוע, אנשים בבית עם הטלפון")
        plan = {6: evening, 0: evening, 1: evening, 2: evening}
    found = []
    for offset in range(60):
        day = now.date() + timedelta(days=offset)
        if day.weekday() not in plan:
            continue
        first, last, reason = plan[day.weekday()]
        start = max(datetime.combine(day, time(*map(int, first.split(":")))), now)
        end = datetime.combine(day, time(*map(int, last.split(":"))))
        if end - start >= timedelta(minutes=15) and not closed_reason(start, end, settings):
            found.append((start, end, reason))
        if len(found) == count:
            break
    return found
