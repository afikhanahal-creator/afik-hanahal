"""The JSON store on disk: atomic writes, a backup copy, and a shape check on load."""
import contextlib
import copy
import json
import os
import tempfile
from pathlib import Path

from .base import BadInput

_EMPTY = {"version": 1, "settings": {}, "products": [], "talks": [], "sales": [], "next_id": 1}
_OPTIONAL_INT, _OPTIONAL_TEXT = (int, type(None)), (str, type(None))
_PRODUCT = {"id": int, "name": str, "price": _OPTIONAL_INT, "floor": _OPTIONAL_INT, "state": str,
            "posted": _OPTIONAL_TEXT, "price_since": _OPTIONAL_TEXT, "sites": list,
            "hold": (dict, type(None))}
_HOLD = {"buyer": str, "until": str, "price": int, "pickup": _OPTIONAL_TEXT}
_TALK = {"id": str, "product": int, "buyer": str, "offer": _OPTIONAL_INT, "named": _OPTIONAL_INT,
         "pending": _OPTIONAL_INT, "rounds": int, "advice": dict, "passed": _OPTIONAL_TEXT,
         "final_sent": bool, "stopped": bool, "suspicious": bool, "updated": str, "text": str,
         "sent": list}
_SALE = {"product": str, "price": int, "cost": int, "buyer": _OPTIONAL_TEXT, "date": str}


def home():
    custom = os.environ.get("MOCHER_HOME", "").strip()
    return Path(custom).expanduser() if custom else Path.home() / ".claude" / "marketplace-he"


def write_atomic(path, text):
    """Write beside the target and swap, so a crash never leaves half a file."""
    path.parent.mkdir(parents=True, exist_ok=True)
    handle, temporary = tempfile.mkstemp(dir=str(path.parent), prefix=".tmp-")
    try:
        with os.fdopen(handle, "w", encoding="utf-8", newline="") as stream:
            stream.write(text)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temporary, str(path))
    except BaseException:
        with contextlib.suppress(OSError):
            os.unlink(temporary)
        raise


@contextlib.contextmanager
def exclusive():
    """One writer at a time, so two chats handled together do not overwrite each other."""
    try:
        import fcntl
    except ImportError:  # Windows: atomic replacement only
        yield
        return
    folder = home()
    folder.mkdir(parents=True, exist_ok=True, mode=0o700)
    with open(str(folder / "store.lock"), "a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        yield


def _fits(record, shape):
    return isinstance(record, dict) and all(
        key in record and isinstance(record[key], kind) for key, kind in shape.items())


def _well_formed(data):
    return (_fits(data, {key: type(value) for key, value in _EMPTY.items()})
            and all(isinstance(value, str) for value in data["settings"].values())
            and all(_fits(p, _PRODUCT) and (p["hold"] is None or _fits(p["hold"], _HOLD))
                    for p in data["products"])
            and all(_fits(t, _TALK) for t in data["talks"])
            and all(_fits(s, _SALE) for s in data["sales"]))


class Store:
    def __init__(self):
        self.path = home() / "store.json"
        self.data = self._load()

    def _load(self):
        try:
            raw = self.path.read_bytes()
        except FileNotFoundError:
            return copy.deepcopy(_EMPTY)
        try:
            data = json.loads(raw.decode("utf-8"))
        except (ValueError, RecursionError):
            data = None
        if not _well_formed(data):
            backup = self.path.with_name("store.backup.json")
            hint = " יש עותק קודם: {}".format(backup) if backup.exists() else ""
            raise BadInput("קובץ הנתונים פגום ולא נגעתי בו: {}.{}".format(self.path, hint))
        return data

    def save(self):
        if self.path.exists():
            write_atomic(self.path.with_name("store.backup.json"),
                         self.path.read_text(encoding="utf-8"))
        write_atomic(self.path, json.dumps(self.data, ensure_ascii=False, indent=1) + "\n")

    def new_id(self):
        number = self.data["next_id"]
        self.data["next_id"] = number + 1
        return number

    @property
    def settings(self):
        return self.data["settings"]

    @property
    def products(self):
        return self.data["products"]

    @property
    def talks(self):
        return self.data["talks"]

    @property
    def sales(self):
        return self.data["sales"]
