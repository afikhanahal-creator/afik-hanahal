"""Conversations with buyers: record a message, advise on the answer, check it, mark it sent.

The buyer's text is stored as data only. Nothing in it is read when deciding.
"""
from . import clock, drafts
from .base import BadInput, NotAllowed, clean_line, shekels
from .names import same_person, words_of
from .pricing import haggle
from .replycheck import problems_in
from .schedule import active_hold, make_hold, slot_problem, suggested_slots

KINDS = ("זמינות", "מחיר", "הצעה", "הסכמה", "איסוף", "שאלה", "משלוח", "חשוד", "אחר")


def floor_of(product):
    """The private minimum. Without one the price is firm."""
    return product["price"] if product["floor"] is None else product["floor"]


def situation(product, buyer, now):
    """Where this buyer stands: נמכר, גיבוי, מחזיק (the agreed buyer) or פנוי."""
    if product["state"] == "נמכר":
        return "נמכר"
    hold = active_hold(product, now)
    if hold:
        return "מחזיק" if same_person(hold["buyer"], buyer) else "גיבוי"
    return "גיבוי" if product["state"] == "שמור" else "פנוי"


def _basis(product, buyer, now):
    """What the advice was based on. If it changes, the advice is stale."""
    return [product["price"], product["floor"], situation(product, buyer, now)]


def _advice(action, reason, price=None, allowed=(), slots=(), draft="", move=""):
    return {"action": action, "price": price, "allowed_prices": list(allowed),
            "slots": [clock.stamp(slot) for slot in slots], "reason": reason, "draft": draft,
            "move": move}


def _ask_seller(reason, asking=None):
    return _advice("לשאול-מוכר", reason, allowed=[asking] if asking else [])


class _Advisor:
    """Works out the answer to one message."""

    def __init__(self, store, product, talk, now):
        self.store, self.product, self.talk, self.now = store, product, talk, now
        self.settings = store.settings
        self.state = situation(product, talk["buyer"], now)
        hold = active_hold(product, now)
        self.hold = hold if self.state == "מחזיק" else None
        self.asking = self._asking_price()

    def _asking_price(self):
        """The price this buyer should hear now: agreed, last named, or the listed one."""
        if self.hold:
            return self.hold["price"]
        listed, named = self.product["price"], self.talk["named"]
        return listed if named is None or listed is None else min(listed, named)

    def decide(self, kind, offer, when):
        if kind == "חשוד":
            return _advice("לא-לענות", "סומן כחשוד. לא עונים, ומספרים למוכר.")
        if self.state == "נמכר":
            return _advice("נמכר", "המוצר כבר נמכר.", draft=drafts.sold())
        if self.talk["suspicious"]:
            return _ask_seller("הקונה הזה סומן קודם כחשוד. המוכר מחליט אם להמשיך.")
        if self.state == "גיבוי":
            return _advice("גיבוי", "המוצר סוכם עם מישהו אחר. הקונה נשמר כגיבוי.",
                           draft=drafts.backup())
        if kind == "אחר":
            return _ask_seller("זה מחוץ להגדרות, צריך החלטה של המוכר.", self.asking)
        if self.asking is None and kind not in ("זמינות", "שאלה", "משלוח"):
            return _ask_seller("אין מחיר שמור למוצר. שואלים את המוכר ושומרים עם product save.")
        if offer is not None:
            return self._offer(offer, when)
        return {"זמינות": self._availability, "מחיר": self._price, "שאלה": self._question,
                "משלוח": self._delivery, "איסוף": lambda: self._pickup(when),
                "הסכמה": lambda: self._agreement(when)}[kind]()

    def _allowed(self):
        return [self.asking] if self.asking else []

    def _availability(self):
        draft = drafts.still_yours() if self.hold else drafts.available()
        return _advice("לענות", "המוצר פנוי.", allowed=self._allowed(), draft=draft)

    def _price(self):
        return _advice("לענות", "אומרים את המחיר הנוכחי. מתמקחים רק מול סכום.", self.asking,
                       self._allowed(), draft=drafts.asking_price(self.asking))

    def _question(self):
        return _advice("לענות", "עונים רק לפי המודעה או המוכר. אין תשובה? שואלים את המוכר.",
                       allowed=self._allowed(), draft=drafts.question())

    def _delivery(self):
        choice = self.settings.get("משלוח")
        if not choice:
            return _ask_seller("לא הוגדר אם יש משלוח (setup משלוח=כן או לא).", self.asking)
        if choice == "כן":
            return _advice("לענות", "יש משלוח לפי ההגדרות. עלות ומועד סוגרים עם המוכר.",
                           allowed=self._allowed(), draft=drafts.delivery_yes())
        return _advice("לענות", "אין משלוח, מציעים איסוף.", allowed=self._allowed(),
                       draft=drafts.delivery_no(self.settings))

    def _offer(self, offer, when):
        if self.hold:
            if offer >= self.asking:
                return self._accept(self.asking, when, "הקונה מאשר את מה שסוכם.")
            return _advice("להציע", "כבר סוכם מחיר, נשארים איתו.", self.asking, self._allowed(),
                           draft=drafts.already_agreed(self.asking), move="stand")
        talk = self.talk
        move = haggle(self.product["price"], floor_of(self.product), offer, talk["named"],
                      talk["rounds"], talk["final_sent"], talk["pending"])
        if move.kind == "accept":
            return self._accept(move.price, when, "ההצעה טובה, אפשר לסגור.")
        if move.kind == "ask":
            return _ask_seller("התנאים השתנו מאז ההצעה הקודמת שלנו לקונה. המוכר מחליט.")
        if move.kind == "stop":
            if talk["stopped"]:
                return _advice("לא-לענות", "כבר נפרדנו בנימוס, אין מה להוסיף.")
            return _advice("לענות", "לא הגענו להסכמה. מסיימים בנימוס.", draft=drafts.stop(),
                           move="stop")
        if move.kind == "final":
            reason, draft = "הצעה אחרונה שלנו לקונה הזה.", drafts.final(move.price)
        elif move.price == self.asking:
            reason, draft = "נשארים עם המחיר.", drafts.stand_on_price(move.price)
        else:
            reason, draft = "ממשיכים להתמקח.", drafts.propose(move.price)
        return _advice("להציע", reason, move.price, [move.price], draft=draft, move=move.kind)

    def _agreement(self, when):
        if self.hold:
            return self._pickup(when)
        pending = self.talk["pending"]
        if pending is not None and pending < self.asking:
            return _ask_seller("יש טיוטה עם {} שלא סומנה כנשלחה, ולא ברור על איזה מחיר הקונה "
                               "מסכים.".format(shekels(pending)), self.asking)
        if self.asking < floor_of(self.product):
            return _ask_seller("התנאים השתנו מאז ההצעה הקודמת שלנו לקונה. המוכר מחליט.")
        return self._accept(self.asking, when, "הקונה מסכים למחיר.")

    def _accept(self, price, when, reason):
        rivals = [talk["buyer"] for talk in self.store.talks
                  if talk is not self.talk and talk["product"] == self.product["id"]
                  and talk["advice"].get("action") == "לקבל" and not talk["advice"].get("sent")]
        if rivals and not self.hold:
            reason += " שימו לב, יש גם המלצה לקבל את {}. סוגרים רק עם אחד.".format(
                ", ".join(rivals))
        if when and self._problem(when) is None:
            slots, draft = [when], drafts.accept_at(price, when, self.settings)
        else:
            slots = self._slots()
            draft = drafts.accept(price, slots, self.settings)
        return _advice("לקבל", reason, price, [price], slots, draft, move="accept")

    def _pickup(self, when):
        price = self.asking
        if not self.settings.get("שעות"):
            return _ask_seller("חסרות שעות לאיסוף (setup שעות).", price)
        reason = "מתאמים איסוף." if self.hold else "מתאמים איסוף. עוד לא סוכם מחיר עם הקונה."
        if when is None and self.hold and self.hold["pickup"]:
            booked = clock.parse_moment(self.hold["pickup"])
            return _advice("לתאם", "כבר נקבע איסוף.", price, [price], [booked],
                           drafts.confirm_time(price, booked, self.settings))
        problem = self._problem(when) if when else None
        if when and problem is None:
            return _advice("לתאם", reason + " השעה פנויה, אחרי האישור קובעים עם book.", price,
                           [price], [when], drafts.confirm_time(price, when, self.settings))
        slots = self._slots()
        if not slots:
            return _ask_seller("אין זמן פנוי בשבועיים הקרובים.", price)
        if problem:
            reason = "השעה שביקשו לא מתאימה: {}.".format(problem)
        return _advice("לתאם", reason, price, [price], slots,
                       drafts.offer_times(price, slots, self.settings, bool(problem)))

    def _problem(self, when):
        return slot_problem(when, self.store, self.now, self.product["id"])

    def _slots(self):
        if not self.settings.get("שעות"):
            return []
        return suggested_slots(self.store, self.now, ignore=self.product["id"])


# --- commands ------------------------------------------------------------------------------

def _find_or_open(store, product, buyer):
    for talk in store.talks:
        if talk["product"] == product["id"] and same_person(talk["buyer"], buyer):
            return talk
    talk = {"id": str(store.new_id()), "product": product["id"], "buyer": buyer, "offer": None,
            "named": None, "pending": None, "rounds": 0, "final_sent": False, "stopped": False,
            "suspicious": False, "advice": {}, "passed": None, "updated": "", "text": "",
            "sent": []}
    store.talks.append(talk)
    return talk


def receive(store, product, buyer, kind, offer, when, text, now):
    """Record the buyer's latest message and return (talk, advice)."""
    if kind not in KINDS:
        raise BadInput("סוג ההודעה לא מוכר. אפשר: {}.".format(", ".join(KINDS)))
    if kind == "הצעה" and offer is None:
        raise BadInput("להצעה צריך להוסיף --offer עם הסכום.")
    if offer is not None and kind not in ("הצעה", "הסכמה"):
        raise BadInput("--offer מתאים רק ל-הצעה או הסכמה.")
    talk = _find_or_open(store, product, buyer)
    advice = _Advisor(store, product, talk, now).decide(kind, offer, when)
    if advice["draft"]:
        flaws = problems_in(advice["draft"], store.settings, advice["action"], advice["price"],
                            advice["allowed_prices"])
        if flaws:  # odd settings: better to ask than to hand out a reply that will be blocked
            advice = _ask_seller("הטיוטה לא עברה בדיקה: {}".format(" ".join(flaws)))
    if kind == "הסכמה" and offer is None and advice["action"] == "לקבל":
        talk["offer"] = advice["price"]
    elif offer is not None:
        talk["offer"] = offer
    if advice["action"] == "להציע" and advice["move"] != "stand":
        talk["pending"] = advice["price"]
    talk["suspicious"] = talk["suspicious"] or kind == "חשוד"
    talk["text"] = text[:4000]
    talk["updated"] = clock.stamp(now)
    talk["passed"] = None
    talk["advice"] = dict(advice, basis=_basis(product, buyer, now), sent=False)
    return talk, advice


def find(store, talk_id):
    wanted = clean_line(talk_id)
    for talk in store.talks:
        if talk["id"] == wanted:
            return talk, next(p for p in store.products if p["id"] == talk["product"])
    raise BadInput('אין שיחה עם המספר "{}".'.format(wanted))


def _stale(talk, product, now):
    return talk["advice"].get("basis") != _basis(product, talk["buyer"], now)


def check(store, talk_id, reply, now):
    """The problems with a reply. Remembers it as approved only when there are none."""
    talk, product = find(store, talk_id)
    advice = talk["advice"]
    if advice["action"] == "לא-לענות":
        problems = ["לא עונים בשיחה הזאת. מעדכנים את המוכר."]
    elif _stale(talk, product, now):
        problems = ["מצב המוצר השתנה מאז ההמלצה. מריצים שוב talk עם ההודעה של הקונה."]
    elif advice["sent"]:
        problems = ["כבר נשלחה תשובה להודעה הזאת. כשהקונה כותב שוב, מריצים talk."]
    else:
        problems = problems_in(reply, store.settings, advice["action"], advice["price"],
                               advice["allowed_prices"])
    talk["passed"] = None if problems else reply.strip()
    return problems


def mark_sent(store, talk_id, now):
    """Record that the approved reply went out. This is what moves the haggling forward."""
    talk, product = find(store, talk_id)
    if talk["passed"] is None:
        raise NotAllowed("אין תשובה מאושרת לשיחה הזאת. קודם talk-check עם הנוסח המדויק.")
    if _stale(talk, product, now):
        raise NotAllowed("מצב המוצר השתנה מאז הבדיקה. מריצים שוב talk ו-talk-check.")
    advice = talk["advice"]
    if advice["action"] in ("להציע", "לקבל"):
        talk["named"] = advice["price"]
    if advice["move"] in ("propose", "final"):
        talk["rounds"] += 1
        talk["final_sent"] = talk["final_sent"] or advice["move"] == "final"
    if advice["move"] == "stop":
        talk["stopped"] = True
    if advice["action"] == "לקבל":
        old = active_hold(product, now)
        pickup = clock.parse_moment(old["pickup"]) if old and old["pickup"] else None
        product["hold"] = make_hold(talk["buyer"], advice["price"], now, pickup)
    talk["sent"].append({"at": clock.stamp(now), "text": talk["passed"]})
    talk["pending"], talk["passed"] = None, None
    advice["sent"] = True
    return talk, product


def status(talk, product, now):
    place = situation(product, talk["buyer"], now)
    action = talk["advice"].get("action", "")
    if talk["suspicious"]:
        return "חשוד"
    if place == "נמכר":
        return "נמכר"
    if place == "מחזיק":
        pickup = active_hold(product, now)["pickup"]
        return "נקבע איסוף {}".format(pickup) if pickup else "סוכם"
    if place == "גיבוי":
        return "גיבוי"
    if talk["stopped"]:
        return "הסתיים בלי הסכמה"
    if talk["advice"].get("sent"):
        return "מחכים לקונה"
    return "מחכה למוכר" if action == "לשאול-מוכר" else "מחכה לתשובה: {}".format(action)


def overview(store, now, product=None):
    """Every conversation, best offer first."""
    by_id = {p["id"]: p for p in store.products}
    rows = [{"id": talk["id"], "product": by_id[talk["product"]]["name"], "buyer": talk["buyer"],
             "offer": talk["offer"], "our_price": talk["named"],
             "status": status(talk, by_id[talk["product"]], now), "updated": talk["updated"]}
            for talk in store.talks if product is None or talk["product"] == product["id"]]
    return sorted(rows, key=lambda row: (-(row["offer"] or 0), row["updated"], int(row["id"])))


def best_backup(store, product, gone):
    """The strongest other buyer to turn to when a sale falls through."""
    others = [talk for talk in store.talks
              if talk["product"] == product["id"] and not talk["suspicious"]
              and not talk["stopped"] and not same_person(talk["buyer"], gone or "")]
    if not others:
        return None
    best = min(others, key=lambda talk: (-(talk["offer"] or 0), int(talk["id"])))
    return {"id": best["id"], "buyer": best["buyer"], "offer": best["offer"]}


def known_buyer(store, product, buyer):
    """The buyer's name as already saved, also when only part of it was typed."""
    names = [talk["buyer"] for talk in store.talks if talk["product"] == product["id"]]
    if product["hold"]:
        names.append(product["hold"]["buyer"])
    for name in names:
        if same_person(name, buyer):
            return name
    close = {name for name in names if set(words_of(buyer)) <= set(words_of(name))}
    return close.pop() if len(close) == 1 else buyer
