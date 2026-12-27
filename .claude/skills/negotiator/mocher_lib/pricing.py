"""All the arithmetic of prices. Pure functions, exact fractions, no store and no clock."""
import math
from collections import namedtuple
from fractions import Fraction
from statistics import median

Move = namedtuple("Move", "kind price")  # kind: accept, propose, final, stop, ask


def step_for(value):
    if value < 100:
        return 5
    if value < 300:
        return 10
    return 25 if value < 2000 else 50


def round_near(value):
    step = step_for(value)
    return math.floor(Fraction(value) / step + Fraction(1, 2)) * step


def round_down(value):
    step = step_for(value)
    return math.floor(Fraction(value) / step) * step


def round_up(value):
    step = step_for(value)
    return math.ceil(Fraction(value) / step) * step


def _round_between(target, floor, offer, ceiling):
    """The round price nearest to target that is >= floor, > offer and <= ceiling, or None."""
    price = min(round_near(target), round_down(ceiling))
    if price < floor or price <= offer:
        price = round_up(max(floor, offer + 1))
    return price if price <= ceiling else None


def haggle(price, floor, offer, last=None, rounds=0, final_sent=False, pending=None):
    """Answer one offer.

    last: the price we last named to this buyer (sent), rounds: how many proposals were sent,
    final_sent: the closing proposal was sent, pending: a drafted proposal that was never marked
    as sent. The buyer may have seen a pending price, so we never go above it.
    """
    standing = price if last is None else min(last, price)
    if standing < floor:  # the seller raised the minimum after we already named a lower price
        return Move("accept", offer) if offer >= floor else Move("ask", None)
    if offer >= standing:
        return Move("accept", offer)
    ceiling = standing if pending is None or pending < floor else min(standing, pending)

    if rounds >= 2:
        if offer >= floor:
            return Move("accept", offer)
        return _closing(floor, offer, ceiling, final_sent)
    if rounds == 0:
        target = (Fraction(offer + price, 2) if offer >= floor
                  else price - Fraction(price - floor, 4))
    else:
        if offer < floor and round_up(floor) >= standing:
            return _closing(floor, offer, ceiling, final_sent)  # nothing left to give
        target = Fraction(standing + max(offer, floor), 2)
    proposal = _round_between(target, floor, offer, ceiling)
    if proposal is not None:
        return Move("propose", proposal)
    if offer >= floor:
        return Move("accept", offer)
    return Move("propose", ceiling)  # no round price fits: stand on the price already named


def _closing(floor, offer, ceiling, final_sent):
    if final_sent:
        return Move("stop", None)
    return Move("final", _round_between(floor, floor, offer, ceiling) or ceiling)


def price_range(asks, new_price=None):
    middle = Fraction(median([Fraction(a) for a in asks]))
    kept = [a for a in asks if middle * Fraction(4, 10) <= a <= middle * Fraction(5, 2)]
    dropped = [a for a in asks if a not in kept]
    recommended = max(5, round_near(median([Fraction(a) for a in kept])))
    capped = False
    if new_price is not None and recommended * 10 > new_price * 7:
        cap = Fraction(new_price * 7, 10)
        recommended, capped = round_down(cap) or max(1, math.floor(cap)), True
    floor = min(recommended, round_near(Fraction(recommended * 83, 100)) or recommended)
    return {"kept": kept, "dropped": dropped, "price": recommended, "floor": floor,
            "capped_by_new": capped}


def next_drop(price, floor):
    """The price after an 8% cut, or None when there is no lower round price to go to."""
    cut = max(round_down(Fraction(price * 92, 100)), round_up(floor))
    return cut if cut < price else None


def lot_price(parts):
    """parts: (price, minimum or None). Never under the minimums that were given."""
    count = len(parts)
    percent = 10 if count <= 3 else 15 if count <= 7 else 20

    def after_discount(price):
        return Fraction(price * (100 - percent), 100)

    total = sum(price for price, _ in parts)
    least = sum(after_discount(price) if minimum is None else minimum for price, minimum in parts)
    price = round_near(after_discount(total)) or total
    limited = after_discount(total) < least
    if limited or (price < least and any(minimum is not None for _, minimum in parts)):
        price = round_up(least)
    return {"separately": total, "percent": percent, "price": min(price, total),
            "limited": limited}


def resale(buy, asks, extra=0):
    value = math.floor(Fraction(median([Fraction(a) for a in asks])) * Fraction(85, 100))
    spent = buy + extra
    profit = value - spent
    most = min(value - extra - 100, value * 10 // 13 - extra)
    return {"value": value, "spent": spent, "profit": profit,
            "worth_it": profit >= 100 and profit * 10 >= spent * 3,
            "max_buy": most if most >= 0 else None}
