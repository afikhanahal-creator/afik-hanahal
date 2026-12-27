"""Current time and parsing of dates. Times are kept as naive local (Israel) datetimes."""
import os
import re
from datetime import datetime, timezone

from .base import BadInput

DAY_NAMES = ("שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת", "ראשון")  # by date.weekday()


def israel_zone():
    """The Israeli time zone, or None when this computer has no time zone data."""
    try:
        from zoneinfo import ZoneInfo
        return ZoneInfo("Asia/Jerusalem")
    except Exception:  # missing module or missing data: use the computer's own zone
        return None


def now():
    fixed = os.environ.get("MOCHER_NOW", "").strip()
    if fixed:
        return parse_moment(fixed, "MOCHER_NOW")
    zone = israel_zone()
    current = datetime.now(zone) if zone else datetime.now()
    return current.replace(tzinfo=None, second=0, microsecond=0)


def to_utc(moment):
    zone = israel_zone()
    local = moment.replace(tzinfo=zone) if zone else moment.astimezone()
    return local.astimezone(timezone.utc)


def _parse(text, pattern, formats, what, example):
    value = " ".join(str(text).split())
    if re.fullmatch(pattern, value, re.ASCII):
        for form in formats:
            try:
                return datetime.strptime(value, form)
            except ValueError:
                pass
    raise BadInput('{}: לא הבנתי את "{}". כותבים כך: {}'.format(what, value, example))


def parse_moment(text, what="מועד"):
    return _parse(text, r"20\d\d-\d{1,2}-\d{1,2}[ T]\d{1,2}:\d\d",
                  ("%Y-%m-%d %H:%M", "%Y-%m-%dT%H:%M"), what, "2026-12-28 18:00")


def parse_day(text, what="תאריך"):
    return _parse(text, r"20\d\d-\d{1,2}-\d{1,2}", ("%Y-%m-%d",), what, "2026-12-28").date()


def parse_month(text):
    return _parse(text, r"20\d\d-\d{1,2}", ("%Y-%m",), "חודש", "2026-12").strftime("%Y-%m")


def stamp(moment):
    return moment.strftime("%Y-%m-%d %H:%M")


def day_words(day):
    name = DAY_NAMES[day.weekday()]
    return "{} {}.{}".format(name if name == "שבת" else "יום " + name, day.day, day.month)


def moment_words(moment):
    return "{} בשעה {:%H:%M}".format(day_words(moment), moment)
