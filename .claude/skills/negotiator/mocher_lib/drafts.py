"""Ready Hebrew replies. Short, warm, and without guessing anyone's gender."""
from .base import shekels
from .clock import moment_words


def _join(*sentences):
    return " ".join(sentence for sentence in sentences if sentence)


def _place(settings):
    return "נקודת המפגש: {}.".format(settings["מקום"]) if settings.get("מקום") else ""


def _payment(settings):
    return "תשלום: {}.".format(settings["תשלום"]) if settings.get("תשלום") else ""


def _times(slots):
    return "אפשר {}.".format(" או ".join(moment_words(slot) for slot in slots)) if slots else ""


def available():
    return "היי, כן, עדיין רלוונטי. מתי נוח לבוא לראות?"


def still_yours():
    return "היי, כן, שמור כמו שסיכמנו."


def asking_price(price):
    return "היי, המחיר {}. מתי נוח לבוא לראות?".format(shekels(price))


def propose(price):
    return "תודה על ההצעה! אפשר לסגור על {}. מתאים?".format(shekels(price))


def stand_on_price(price):
    return "תודה על ההצעה. המחיר {}. אם זה מתאים, נתאם איסוף.".format(shekels(price))


def final(price):
    return "תודה, אפשר לסגור על {}, ועם זה אשאר. אם זה מתאים, נתאם איסוף.".format(shekels(price))


def already_agreed(price):
    return "היי, סיכמנו על {} ונשארים עם זה. מתי נוח לאסוף?".format(shekels(price))


def stop():
    return "תודה על ההצעה, הפעם זה לא יסתדר. אם משהו ישתנה, אפשר תמיד לכתוב לי כאן."


def accept(price, slots, settings):
    return _join("מעולה, סגרנו על {}. מתי נוח לאסוף?".format(shekels(price)),
                 _times(slots), _place(settings), _payment(settings))


def accept_at(price, moment, settings):
    return _join("מעולה, סגרנו על {}.".format(shekels(price)),
                 "{} מתאים, נוח גם לך?".format(moment_words(moment)),
                 _place(settings), _payment(settings))


def offer_times(price, slots, settings, asked_time_failed):
    opening = "בזמן הזה לא מסתדר לי, אבל יש זמנים אחרים." if asked_time_failed else "בשמחה."
    return _join(opening, _times(slots), "מה נוח?", "המחיר {}.".format(shekels(price)),
                 _place(settings))


def confirm_time(price, moment, settings):
    return _join("{} מתאים.".format(moment_words(moment)), "המחיר {}.".format(shekels(price)),
                 _place(settings), _payment(settings))


def question():
    return "היי, תודה על השאלה. אבדוק ואחזור עם תשובה."


def delivery_yes():
    return "היי, כן, אפשר גם משלוח. לאיזה אזור?"


def delivery_no(settings):
    return _join("היי, אין משלוח, רק איסוף עצמי.", _place(settings), "מתי נוח לבוא?")


def backup():
    return "היי, כרגע זה כבר סוכם עם מישהו אחר. אם זה יתפנה, אכתוב לך כאן."


def sold():
    return "היי, תודה על ההתעניינות. זה כבר נמכר."
