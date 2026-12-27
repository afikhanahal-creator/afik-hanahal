"""Hebrew holidays by arithmetic: the mean new moon (molad) and the postponement rules."""
from datetime import date, timedelta
from functools import lru_cache

PARTS_PER_HOUR = 1080
PARTS_PER_DAY = 24 * PARTS_PER_HOUR
PARTS_PER_MONTH = 29 * PARTS_PER_DAY + 12 * PARTS_PER_HOUR + 793
# The first molad: Monday, 5 hours and 204 parts. Day 1 of the count is a Sunday, so day % 7
# gives 0=Saturday, 1=Sunday ... 6=Friday.
FIRST_MOLAD = 2 * PARTS_PER_DAY + 5 * PARTS_PER_HOUR + 204
COUNT_TO_ORDINAL = -1373429  # turns that day count into Python's date.toordinal()


def _is_leap(year):
    return (7 * year + 1) % 19 < 7


@lru_cache(maxsize=None)
def rosh_hashana(year):
    """The Gregorian date of 1 Tishrei of a Hebrew year."""
    months_before = (235 * (year - 1) + 1) // 19
    day, parts = divmod(FIRST_MOLAD + months_before * PARTS_PER_MONTH, PARTS_PER_DAY)
    weekday = day % 7
    if parts >= 18 * PARTS_PER_HOUR:
        day += 1  # the molad is at noon or later
    elif weekday == 3 and parts >= 9 * PARTS_PER_HOUR + 204 and not _is_leap(year):
        day += 1  # otherwise this year would be too long
    elif weekday == 2 and parts >= 15 * PARTS_PER_HOUR + 589 and _is_leap(year - 1):
        day += 1  # otherwise the previous year would be too short
    if day % 7 in (1, 4, 6):
        day += 1  # never on Sunday, Wednesday or Friday
    return date.fromordinal(day + COUNT_TO_ORDINAL)


def pesach(year):
    """15 Nisan. From it to the next Rosh Hashana there are always 163 days."""
    return rosh_hashana(year + 1) - timedelta(days=163)


def tisha_beav(year):
    """9 Av, 112 days after Pesach. When it falls on Shabbat it is kept on Sunday."""
    day = pesach(year) + timedelta(days=112)
    return day + timedelta(days=1) if day.weekday() == 5 else day


def independence_day(year):
    """5 Iyar, moved so that neither it nor Memorial Day touches Shabbat."""
    day = pesach(year) + timedelta(days=20)
    shift = {4: -1, 5: -2, 0: 1}.get(day.weekday(), 0)  # Friday, Saturday, Monday
    return day + timedelta(days=shift)


@lru_cache(maxsize=None)
def _closed_days(year):
    """Date to Hebrew name for every day of a Hebrew year without pickups or posts."""
    new_year, spring = rosh_hashana(year), pesach(year)
    feasts = (
        (new_year, "ראש השנה"),
        (new_year + timedelta(days=9), "יום כיפור"),
        (new_year + timedelta(days=14), "סוכות"),
        (new_year + timedelta(days=21), "שמחת תורה"),
        (spring, "פסח"),
        (spring + timedelta(days=6), "שביעי של פסח"),
        (spring + timedelta(days=50), "שבועות"),
    )
    days = {}
    for day, name in feasts:
        days[day - timedelta(days=1)] = "ערב " + name
        days[day] = name
    days[new_year + timedelta(days=1)] = "ראש השנה"
    days[tisha_beav(year)] = "תשעה באב"
    independence = independence_day(year)
    days[independence - timedelta(days=1)] = "יום הזיכרון"
    days[independence] = "יום העצמאות"
    return days


def closed_day(day):
    """The holiday's name when this date is off limits, otherwise None."""
    for year in (day.year + 3760, day.year + 3761, day.year + 3762):
        name = _closed_days(year).get(day)
        if name:
            return name
    return None
