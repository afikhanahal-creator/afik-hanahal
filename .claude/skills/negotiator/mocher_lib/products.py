"""Products: saving, price drops and their ad files, sales and income."""
import re
from datetime import timedelta

from . import clock
from .base import BadInput, NotAllowed, clean_line, required_name, shekels
from .names import is_close, pick, same_name, words_of
from .pricing import next_drop
from .schedule import active_hold
from .storage import home, write_atomic
from .talks import floor_of

STATES = ("טיוטה", "פורסם", "שמור", "נמכר")
DAYS_BETWEEN_DROPS = 7


def product_name(raw):
    """A name that is also safe as a file name, because the ad is kept in ads/<name>.md."""
    name = required_name(re.sub(r"[/\\]", " ", raw).strip().lstrip("."), "מוצר")
    if len(name.encode("utf-8")) > 240:
        raise BadInput("השם של המוצר ארוך מדי.")
    return name


def find(store, name):
    return pick(clean_line(name), store.products)


def _existing(store, name, loosely):
    """The product to update, or None to create one.

    שולחן and שולחן אוכל may be two products, so a partly matching name updates an existing
    product only when `loosely` is set (no new price was given, so it is clearly an update).
    """
    exact = [p for p in store.products if words_of(p["name"]) == words_of(name)]
    alike = exact or [p for p in store.products if same_name(p["name"], name)]
    if loosely and not alike:
        alike = [p for p in store.products if is_close(name, p["name"])]
    if len(alike) > 1:
        options = [p["name"] for p in alike]
        raise BadInput('"{}" מתאים ליותר מאחד: {}.'.format(name, ", ".join(options)),
                       options=options)
    return alike[0] if alike else None


def save(store, raw_name, now, price=None, floor=None, state=None, posted=None, sites=None):
    """Create or update. Only the given fields change. Returns (product, is_new)."""
    name = product_name(raw_name)
    if state is not None and state not in STATES:
        raise BadInput("מצב לא מוכר. אפשר: {}.".format(", ".join(STATES)))
    if posted is not None and posted > now.date():
        raise BadInput("תאריך הפרסום עוד לא הגיע.")
    is_update = price is None and any(v is not None for v in (floor, state, posted, sites))
    old = _existing(store, name, is_update)
    product = dict(old) if old else {
        "id": 0, "name": name, "price": None, "floor": None, "state": "טיוטה", "posted": None,
        "price_since": None, "sites": [], "hold": None}
    today = now.date().isoformat()
    if price is not None and price != product["price"]:
        product.update(price=price, price_since=today)
    if floor is not None:
        product["floor"] = floor
    if product["floor"] is not None:
        if product["price"] is None:
            raise BadInput("כדי לשמור מינימום צריך גם מחיר (--price).")
        if product["floor"] > product["price"]:
            raise BadInput("המינימום גבוה מהמחיר. מתקנים את --price או את --floor.")
    if posted is not None:
        product.update(posted=posted.isoformat(), price_since=posted.isoformat())
        if state is None and product["state"] == "טיוטה":
            product["state"] = "פורסם"
    if state is not None:
        product["state"] = state
        if state == "פורסם" and product["posted"] is None:
            product.update(posted=today, price_since=today)
        if state == "נמכר":
            product["hold"] = None
    if sites is not None:
        product["sites"] = [s for s in (clean_line(part) for part in sites.split(",")) if s]
    if old:
        old.update(product)
        return old, False
    product["id"] = store.new_id()
    store.products.append(product)
    return product, True


def similar_names(store, product):
    return [other["name"] for other in store.products
            if other is not product and other["state"] != "נמכר"
            and is_close(product["name"], other["name"])]


def shown_state(product, now):
    return "שמור" if active_hold(product, now) else product["state"]


def public_view(product, now):
    """Everything about a product except the private minimum."""
    hold = active_hold(product, now)
    return {"name": product["name"], "price": product["price"],
            "state": shown_state(product, now), "posted": product["posted"],
            "sites": product["sites"], "buyer": hold["buyer"] if hold else None,
            "agreed_price": hold["price"] if hold else None,
            "pickup": hold["pickup"] if hold else None}


# --- price drops ---------------------------------------------------------------------------

def drop_plan(product, now):
    """(date the next drop is due, new price or None), or None when drops do not apply."""
    if product["state"] != "פורסם" or not product["posted"] or product["price"] is None \
            or active_hold(product, now):
        return None
    since = max(product["posted"], product["price_since"] or "")
    due = clock.parse_day(since) + timedelta(days=DAYS_BETWEEN_DROPS)
    return due, next_drop(product["price"], floor_of(product))


def due_drops(store, now):
    rows = []
    for product in store.products:
        plan = drop_plan(product, now)
        if plan and plan[0] <= now.date():
            rows.append({"product": product["name"], "price": product["price"],
                         "new_price": plan[1], "due": plan[0].isoformat()})
    return rows


def apply_drop(store, product, now):
    """Save the lower price. Returns (old price, new price)."""
    plan = drop_plan(product, now)
    if plan is None:
        raise NotAllowed("אין הורדה למוצר הזה: צריך שיהיה במצב פורסם, עם תאריך פרסום ומחיר, "
                         "ובלי קונה שסוכם איתו.")
    due, new_price = plan
    if due > now.date():
        raise NotAllowed("עוד מוקדם. ההורדה הבאה ב-{}.".format(clock.day_words(due)))
    if new_price is None:
        raise NotAllowed("אין לאן להוריד לפי הגבול שהגדרת. עדיף תמונות חדשות, כותרת אחרת "
                         "או חבילה עם עוד מוצר.")
    old_price = product["price"]
    product.update(price=new_price, price_since=now.date().isoformat())
    return old_price, new_price


def ad_path(product):
    return home() / "ads" / (product["name"] + ".md")


_PRICE_LINE = re.compile(r"^([^\S\r\n]*[*_#>\- ]*מחיר[*_ ]*:[*_ ]*)([^\r\n]*)", re.MULTILINE)


def update_ad(product):
    """Rewrite the price in the ad's `מחיר:` line. Returns the path, or None if there is none."""
    path = ad_path(product)
    if path.parent != home() / "ads" or path.is_symlink() or not path.is_file():
        return None
    try:
        text = path.read_bytes().decode("utf-8")
    except UnicodeDecodeError:
        return None

    def with_new_price(match):
        amount, rest = "{:,}".format(product["price"]), match.group(2)
        changed, count = re.subn(r"\d[\d,]*", amount, rest, count=1)
        return match.group(1) + (changed if count else "{} ₪ {}".format(amount, rest).rstrip())

    changed, count = _PRICE_LINE.subn(with_new_price, text, count=1)
    if not count:
        return None
    write_atomic(path, changed)
    return path


# --- sales ---------------------------------------------------------------------------------

def record_sale(store, product, price, buyer, cost, now):
    if product["state"] == "נמכר":
        raise NotAllowed("המוצר כבר רשום כנמכר.")
    if buyer is None and active_hold(product, now):
        buyer = product["hold"]["buyer"]
    sale = {"product": product["name"], "price": price, "cost": cost, "buyer": buyer,
            "date": now.date().isoformat()}
    store.sales.append(sale)
    product.update(state="נמכר", hold=None)
    return sale


def income(store, month=None):
    sales = [sale for sale in store.sales if month is None or sale["date"].startswith(month)]
    revenue, cost = sum(s["price"] for s in sales), sum(s["cost"] for s in sales)
    return {"month": month, "count": len(sales), "revenue": revenue, "cost": cost,
            "profit": revenue - cost, "sales": sales}


def price_words(price):
    return "בלי מחיר" if price is None else shekels(price)
