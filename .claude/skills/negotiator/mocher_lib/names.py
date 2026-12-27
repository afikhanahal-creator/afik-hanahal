"""Loose matching of Hebrew product and buyer names."""
import re
import unicodedata

from .base import BadInput

_FINALS = str.maketrans("ךםןףץ", "כמנפצ")
_FILLER = {"של", "את", "עם", "לי", "שלי", "הזה", "הזאת"}


def words_of(text):
    text = unicodedata.normalize("NFKC", text).lower()
    text = re.sub("[\u0591-\u05bd\u05bf-\u05c7]", "", text)
    text = re.sub("[\"'\u05f3\u05f4\u2018\u2019\u201c\u201d]", "", text)
    return re.findall(r"\w+", text)


def _root(word):
    """Same key for מיטה / מיטת / המיטה."""
    if len(word) > 3 and word.startswith("ה"):
        word = word[1:]
    if len(word) > 2 and word[-1] in "הת":
        word = word[:-1]
    return word.translate(_FINALS)


def key_words(name):
    words = words_of(name)
    return frozenset(_root(w) for w in words if w not in _FILLER) or frozenset(words)


def same_name(first, second):
    return key_words(first) == key_words(second)


def same_person(first, second):
    return words_of(first) == words_of(second)


def _closeness(query, name):
    """Higher is better; None means it is not a match."""
    if words_of(query) == words_of(name):
        return (3, 0)
    wanted, found = key_words(query), key_words(name)
    if wanted == found:
        return (2, 0)
    if wanted <= found or found <= wanted:
        return (1, len(wanted & found))
    return None


def is_close(query, name):
    return _closeness(query, name) is not None


def pick(query, items, what="מוצר"):
    """The single best match among dicts that have a `name`. Raises BadInput otherwise."""
    scored = [(score, item) for item in items
              for score in [_closeness(query, item["name"])] if score]
    if not scored:
        known = [item["name"] for item in items][:10]
        hint = " יש: " + ", ".join(known) + "." if known else " עוד אין מוצרים שמורים."
        raise BadInput('לא מצאתי {} בשם "{}".{}'.format(what, query, hint), options=known)
    top = max(score for score, _ in scored)
    best = [item for score, item in scored if score == top]
    if len(best) > 1:
        options = [item["name"] for item in best]
        raise BadInput('"{}" מתאים ליותר מאחד: {}. צריך שם מדויק יותר.'.format(
            query, ", ".join(options)), options=options)
    return best[0]
