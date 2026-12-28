"""One function per command. Each returns a Reply: data for --json, Hebrew lines, exit code."""
from collections import namedtuple

from . import clock, extras, pricing, products, schedule, settings, talks
from .base import (BadInput, NotAllowed, clean_line, parse_amount, plain_dashes, required_name,
                   shekels)

Reply = namedtuple("Reply", "data lines code")


def _reply(data, *lines, **options):
    return Reply(data, [line for line in lines if line], options.get("code", 0))


def _amount(raw, what, minimum=1):
    return None if raw is None else parse_amount(raw, what, minimum)


def _slot_lines(slots):
    return ["  {} ({})".format(clock.moment_words(slot), clock.stamp(slot)) for slot in slots]


# --- settings and products -----------------------------------------------------------------

def setup(store, args, now):
    if args.pairs:
        store.settings.update(settings.parse_pairs(args.pairs))
        store.save()
    current, missing = settings.view(store.settings)
    lines = ["נשמר."] if args.pairs else []
    lines += ["{}: {}".format(key, value) for key, value in current.items() if value]
    if missing:
        lines.append("חסר:")
        lines += ["  {}: {}".format(key, settings.EXPLAIN[key]) for key in missing]
    return _reply({"settings": current, "missing": missing}, *lines)


def product_list(store, args, now):
    rows = [products.public_view(product, now) for product in store.products]
    lines = ["{} | {} | {}".format(row["name"], products.price_words(row["price"]), row["state"])
             for row in rows]
    return _reply({"products": rows}, *(lines or ["עוד אין מוצרים שמורים."]))


def product_save(store, args, now):
    product, is_new = products.save(
        store, args.name, now, _amount(args.price, "מחיר"), _amount(args.floor, "מינימום"),
        clean_line(args.state) if args.state is not None else None,
        clock.parse_day(args.posted, "posted") if args.posted is not None else None, args.sites)
    store.save()
    row = products.public_view(product, now)
    similar = products.similar_names(store, product) if is_new else []
    ad = products.ad_path(product)
    ad.parent.mkdir(parents=True, exist_ok=True)
    return _reply(dict(row, created=is_new, similar=similar, ad_file=str(ad)),
                  "{}: {}".format("נוצר מוצר חדש" if is_new else "עודכן", product["name"]),
                  "{} | {}".format(products.price_words(product["price"]), row["state"]),
                  "" if product["floor"] is not None or product["price"] is None
                  else "לא הוגדר מינימום, אז המחיר נחשב סופי.",
                  "שם דומה כבר שמור: {}. אותו מוצר? משתמשים בשם המלא.".format(", ".join(similar))
                  if similar else "",
                  "קובץ המודעה: {}".format(ad))


def product_show(store, args, now):
    product = products.find(store, args.name)
    row, floor = products.public_view(product, now), talks.floor_of(product)
    return _reply(dict(row, floor=floor, floor_private=True, ad_file=str(products.ad_path(product))),
                  product["name"], "מחיר: {}".format(products.price_words(product["price"])),
                  "מינימום: {} (פרטי, לא מוסרים לקונה)".format(shekels(floor)) if floor else "",
                  "מצב: {}".format(row["state"]),
                  "פורסם: {}".format(product["posted"]) if product["posted"] else "",
                  "אתרים: {}".format(", ".join(product["sites"])) if product["sites"] else "",
                  "סוכם עם {} על {}".format(row["buyer"], shekels(row["agreed_price"]))
                  if row["buyer"] else "",
                  "איסוף: {}".format(row["pickup"]) if row["pickup"] else "",
                  "קובץ המודעה: {}".format(products.ad_path(product)))


# --- conversations -------------------------------------------------------------------------

def talk(store, args, now):
    product = products.find(store, args.product)
    talk_record, advice = talks.receive(
        store, product, required_name(args.buyer, "קונה"), clean_line(args.kind),
        _amount(args.offer, "הצעה"),
        clock.parse_moment(args.when, "when") if args.when is not None else None,
        args.text or "", now)
    store.save()
    data = {"id": talk_record["id"]}
    data.update((key, advice[key])
                for key in ("action", "price", "allowed_prices", "slots", "reason", "draft"))
    return _reply(data, "שיחה {}: {}".format(data["id"], data["action"]), data["reason"],
                  "מחיר: {}".format(shekels(data["price"])) if data["price"] else "",
                  "זמנים: {}".format(", ".join(data["slots"])) if data["slots"] else "",
                  "טיוטה: {}".format(data["draft"]) if data["draft"] else "")


def talk_check(store, args, now, reply):
    problems = talks.check(store, args.id, reply, now)
    store.save()
    data = {"ok": not problems, "problems": problems}
    return _reply(data, *(problems or ["תקין"]), code=1 if problems else 0)


def talk_sent(store, args, now):
    talk_record, product = talks.mark_sent(store, args.id, now)
    store.save()
    status = talks.status(talk_record, product, now)
    return _reply({"id": talk_record["id"], "status": status}, "נרשם שנשלח. מצב: {}".format(status))


def talk_list(store, args, now):
    product = products.find(store, args.product) if args.product is not None else None
    rows = talks.overview(store, now, product)
    lines = ["{} | {} | {} | הציע: {} | הצענו: {} | {}".format(
        row["id"], row["product"], row["buyer"], shekels(row["offer"]) if row["offer"] else "אין",
        shekels(row["our_price"]) if row["our_price"] else "אין", row["status"]) for row in rows]
    return _reply({"talks": rows}, *(lines or ["אין שיחות."]))


# --- pickups -------------------------------------------------------------------------------

def free(store, args, now):
    days = _amount(args.days, "days")
    if days > 60:
        raise BadInput("אפשר לבדוק עד 60 ימים קדימה.")
    slots = schedule.free_slots(store, now, days)
    return _reply({"slots": [clock.stamp(slot) for slot in slots]},
                  *(["זמנים פנויים:"] + _slot_lines(slots) if slots
                    else ["אין זמן פנוי ב-{} הימים הקרובים.".format(days)]))


def book(store, args, now):
    product = products.find(store, args.product)
    buyer = talks.known_buyer(store, product, required_name(args.buyer, "קונה"))
    moment, price = clock.parse_moment(args.when, "when"), _amount(args.price, "מחיר")
    place = talks.situation(product, buyer, now)
    if place == "נמכר":
        raise NotAllowed("המוצר כבר נמכר.")
    hold = schedule.active_hold(product, now)
    if place == "גיבוי" and hold:
        raise NotAllowed("המוצר סוכם עם {}. קודם unbook אם זה בוטל.".format(hold["buyer"]))
    floor = talks.floor_of(product)
    if floor is not None and price < floor:
        raise NotAllowed("המחיר נמוך ממה שהגדרת למוצר. אם זה בכוונה, מעדכנים ב-product save.")
    problem = schedule.slot_problem(moment, store, now, product["id"])
    if problem:
        other = schedule.suggested_slots(store, now, ignore=product["id"]) \
            if store.settings.get("שעות") else []
        raise NotAllowed("אי אפשר לקבוע: {}.{}".format(
            problem, " אפשר: {}.".format(", ".join(map(clock.stamp, other))) if other else ""),
            slots=[clock.stamp(slot) for slot in other])
    product["hold"] = schedule.make_hold(buyer, price, now, moment)
    path = schedule.write_calendar(product, product["hold"], store.settings, now)
    store.save()
    return _reply({"product": product["name"], "buyer": buyer, "when": clock.stamp(moment),
                   "price": price, "place": store.settings.get("מקום"), "calendar": str(path)},
                  "נקבע: {} עם {}".format(product["name"], buyer),
                  "{} | {}".format(clock.moment_words(moment), shekels(price)),
                  "מקום: {}".format(store.settings["מקום"]) if store.settings.get("מקום") else "",
                  "קובץ ליומן: {}".format(path))


def unbook(store, args, now):
    product = products.find(store, args.product)
    if product["state"] == "נמכר":
        raise NotAllowed("המוצר כבר נמכר.")
    hold = product["hold"]
    if hold is None and product["state"] != "שמור":
        raise NotAllowed("המוצר לא שמור לאף אחד.")
    gone = hold["buyer"] if hold else None
    product["hold"] = None
    if product["state"] == "שמור":
        product["state"] = "פורסם" if product["posted"] else "טיוטה"
    store.save()
    calendar = schedule.calendar_path(product)
    if calendar.is_file():
        calendar.unlink()  # our own file; an event already added to a calendar stays there
    backup = talks.best_backup(store, product, gone)
    if backup:
        line = "הגיבוי הטוב ביותר: {} (שיחה {}{})".format(
            backup["buyer"], backup["id"],
            ", הציע {}".format(shekels(backup["offer"])) if backup["offer"] else "")
    else:
        line = "אין כרגע קונה אחר בהמתנה."
    return _reply({"product": product["name"], "cancelled": gone, "backup": backup},
                  "{} שוב פנוי.".format(product["name"]), line,
                  "אם הוספת את האיסוף ליומן, מוחקים אותו משם."
                  if hold and hold["pickup"] else "")


# --- prices and timing ---------------------------------------------------------------------

def price_range(store, args, now):
    asks = [parse_amount(raw, "מחיר") for raw in args.prices]
    new = _amount(args.new, "מחיר חדש")
    note = "אלה מחירים מבוקשים, לא מחירים שבהם באמת נמכר."
    if len(asks) < 3:
        return _reply({"count": len(asks), "price": None, "floor": None, "note": note},
                      "יש רק {} מחירים. זה מעט מדי להמלצה, צריך לפחות 3.".format(len(asks)), note)
    result = pricing.price_range(asks, new)
    kept = result["kept"]
    data = dict(result, count=len(asks), low=min(kept), high=max(kept), note=note)
    return _reply(data, "מבקשים בין {} ל-{} ({} מודעות).".format(
        shekels(min(kept)), shekels(max(kept)), len(kept)),
        "לא נספרו, רחוקים מדי מהשאר: {}.".format(", ".join(map(shekels, result["dropped"])))
        if result["dropped"] else "",
        "מחיר מומלץ: {}".format(shekels(result["price"])),
        "מינימום מומלץ: {} (פרטי)".format(shekels(result["floor"])),
        "הוגבל ל-70% ממחיר חדש." if result["capped_by_new"] else "", note)


def post_time(store, args, now):
    note = "זה כלל אצבע, לא נתון מדוד."
    if args.product is None:
        wanted = [("רהיט גדול", "ארון"), ("כל השאר", None)]
    else:
        try:
            name = products.find(store, args.product)["name"]
        except BadInput:  # not saved yet, the name itself is enough
            name = required_name(args.product, "מוצר")
        wanted = [("רהיט גדול" if schedule.is_big_furniture(name) else "כל השאר", name)]
    rows, lines = [], []
    for kind, name in wanted:
        lines.append("{}:".format(kind))
        for start, end, reason in schedule.posting_times(name, store.settings, now):
            rows.append({"for": kind, "from": clock.stamp(start), "to": clock.stamp(end),
                         "reason": reason})
            lines.append("  {} עד {:%H:%M}. {}".format(clock.moment_words(start), end, reason))
    return _reply({"times": rows, "note": note}, *(lines + [note]))


def drops(store, args, now):
    if args.apply is not None:
        product = products.find(store, args.apply)
        old, new = products.apply_drop(store, product, now)
        store.save()
        ad = products.update_ad(product)
        return _reply({"product": product["name"], "old_price": old, "new_price": new,
                       "ad": str(ad) if ad else None},
                      "{}: {} במקום {}".format(product["name"], shekels(new), shekels(old)),
                      "המודעה עודכנה: {}".format(ad) if ad
                      else "לא מצאתי מודעה עם שורת מחיר, מעדכנים אותה ידנית.",
                      "עכשיו מעדכנים את המחיר גם באתרים.")
    rows = products.due_drops(store, now)
    lines = ["{}: {} במקום {}".format(row["product"], shekels(row["new_price"]),
                                      shekels(row["price"])) if row["new_price"]
             else "{}: הגענו לגבול שהגדרת. עדיף תמונות חדשות, כותרת אחרת או חבילה.".format(
                 row["product"]) for row in rows]
    return _reply({"due": rows}, *(lines or ["אין כרגע מוצר שהגיע הזמן להוריד לו מחיר."]))


# --- money ---------------------------------------------------------------------------------

def sold(store, args, now):
    product = products.find(store, args.product)
    buyer = None
    if args.buyer is not None:
        buyer = talks.known_buyer(store, product, required_name(args.buyer, "קונה"))
    sale = products.record_sale(store, product, _amount(args.price, "מחיר", 0), buyer,
                                _amount(args.cost, "עלות", 0) or 0, now)
    store.save()
    return _reply(dict(sale, profit=sale["price"] - sale["cost"]),
                  "נמכר: {} ב-{}".format(product["name"], shekels(sale["price"])),
                  "רווח אחרי עלות: {}".format(shekels(sale["price"] - sale["cost"]))
                  if sale["cost"] else "", "לא לשכוח להוריד את המודעות.")


def income(store, args, now):
    month = clock.parse_month(args.month) if args.month is not None else None
    data = products.income(store, month)
    if not data["count"]:
        return _reply(data, "אין מכירות{}.".format(" בחודש הזה" if month else " רשומות"))
    lines = ["{} | {} | {}".format(sale["date"], sale["product"], shekels(sale["price"]))
             for sale in data["sales"]]
    return _reply(data, *(lines + [
        "סך הכל {} מכירות: {}".format(data["count"], shekels(data["revenue"])),
        "עלויות: {}. נשאר: {}.".format(shekels(data["cost"]), shekels(data["profit"]))
        if data["cost"] else ""]))


def _lot_part(store, raw):
    name, sign, amounts = clean_line(raw).rpartition("=")
    if not sign or not name.strip():
        raise BadInput('חלק בחבילה כותבים כך: שם=מחיר/מינימום. קיבלתי "{}".'.format(
            clean_line(raw)))
    price_text, slash, floor_text = amounts.partition("/")
    price = parse_amount(price_text, "מחיר של {}".format(name))
    floor = parse_amount(floor_text, "מינימום של {}".format(name)) if slash else None
    if floor is not None and floor > price:
        raise BadInput("{}: המינימום גבוה מהמחיר.".format(name))
    return {"name": name.strip(), "price": price, "floor": floor}


def lot(store, args, now):
    name = products.product_name(args.name)
    parts = [_lot_part(store, raw) for raw in args.parts]
    if len(parts) < 2:
        raise BadInput("חבילה צריכה לפחות שני חלקים.")
    result = pricing.lot_price([(part["price"], part["floor"]) for part in parts])
    data = dict(result, name=name, parts=len(parts), saved=False)
    if args.save:
        floors = [part["floor"] for part in parts]
        floor = None if None in floors else sum(floors)
        products.save(store, name, now, price=result["price"], floor=floor)
        store.save()
        data["saved"] = True
    cut = result["separately"] - result["price"]
    return _reply(data, "{}: {}".format(name, shekels(result["price"])),
                  "בנפרד: {}. חיסכון לקונה: {}.".format(shekels(result["separately"]),
                                                        shekels(cut)),
                  "ההנחה קטנה מ-{}% כדי לא לרדת מתחת למינימום של החלקים (פרטי).".format(
                      result["percent"]) if result["limited"] else "",
                  "נשמר כמוצר." if args.save else "")


def resale(store, args, now):
    result = pricing.resale(_amount(args.buy, "מחיר קנייה", 0),
                            [parse_amount(raw, "מחיר") for raw in args.asks],
                            _amount(args.extra, "הוצאות", 0) or 0)
    note = "זאת הערכה לפי מחירים מבוקשים, לא הבטחה."
    return _reply(dict(result, note=note),
                  "כנראה יימכר בסביבות {}.".format(shekels(result["value"])),
                  "רווח משוער: {} על הוצאה של {}.".format(shekels(result["profit"]),
                                                          shekels(result["spent"])),
                  "משתלם." if result["worth_it"] else "לא משתלם במחיר הזה.",
                  "הכי הרבה שכדאי לשלם: {}.".format(shekels(result["max_buy"]))
                  if result["max_buy"] is not None else "לא משתלם בשום מחיר.", note)


# --- home, photos --------------------------------------------------------------------------

def sort_home(store, args, now):
    groups = extras.sort_home(args.file)
    lines = []
    for group, items in groups.items():
        if items:
            lines.append("{}:".format(group))
            lines += ["  {}{}{}".format(
                item["name"], " | {}".format(shekels(item["value"])) if item["value"] else "",
                " | {}".format(item.get("why") or item["note"])
                if item.get("why") or item["note"] else "") for item in items]
    return _reply({"groups": groups}, *lines)


def photo_text(store, args, now):
    scene = clean_line(args.scene)
    prompt = extras.photo_prompt(scene)
    return _reply({"scene": scene, "prompt": prompt}, prompt)


def photo_compare(store, args, now):
    try:
        product = products.find(store, args.product)
        number, name = product["id"], product["name"]
    except BadInput:  # photos are often made before the product is saved
        number, name = 0, required_name(plain_dashes(args.product), "מוצר")
    path = extras.compare_page(number, name, args.before, args.after)
    return _reply({"product": name, "page": str(path)}, "פותחים בדפדפן ומשווים: {}".format(path))
