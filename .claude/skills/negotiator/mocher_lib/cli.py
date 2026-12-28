"""Command line: reads the arguments, runs one command, prints Hebrew text or JSON."""
import argparse
import json
import sys

from . import clock, commands
from .base import BadInput, ToolError, clean_line, plain_dashes
from .storage import Store, exclusive

HELP = """mocher: עוזר למכירה במרקטפלייס

setup [שם=ערך ...]                     הגדרות
product list | save "שם" | show "שם"   מוצרים (--price --floor --state --posted --sites)
talk "מוצר" "קונה" --kind סוג          הודעה מקונה (--offer --when --text)
talk-check מספר                        בדיקת תשובה (הטקסט נכנס ב-stdin)
talk-sent מספר                         סימון שהתשובה נשלחה
talks [--product "שם"]                 כל השיחות
free [--days 7]                        זמנים פנויים לאיסוף
book "מוצר" "קונה" --when --price      קביעת איסוף
unbook "מוצר"                          ביטול איסוף
price-range מחיר מחיר מחיר [--new N]   מחיר מומלץ
post-time ["מוצר"]                     מתי לפרסם
drops [--apply "מוצר"]                 הורדות מחיר
sold "מוצר" --price N                  רישום מכירה (--buyer --cost)
income [--month YYYY-MM]               סיכום הכנסות
lot "שם" --parts "שם=מחיר/מינימום" ... חבילה (--save)
resale --buy N --asks N N N            האם כדאי לקנות ולמכור (--extra)
sort-home קובץ                         מיון של מה שיש בבית
photo-text [--scene רצפה]              הנחיה לעריכת תמונה
photo-compare "מוצר" לפני אחרי         השוואת תמונות

--json בכל פקודה מחזיר JSON."""

_SINGLE_VALUE_FLAGS = {
    "--price", "--floor", "--state", "--posted", "--sites", "--kind", "--text", "--offer",
    "--when", "--product", "--days", "--new", "--apply", "--buyer", "--cost", "--month", "--buy",
    "--extra", "--scene"}

_HEBREW_NAMES = {
    "name": "שם", "product": "שם המוצר", "buyer": "שם הקונה", "id": "מספר השיחה",
    "prices": "מחירים", "file": "קובץ", "before": "תמונה לפני", "after": "תמונה אחרי",
    "פקודה": "פקודה"}


class _Parser(argparse.ArgumentParser):
    def __init__(self, *args, **kwargs):
        kwargs.update(allow_abbrev=False)
        super().__init__(*args, **kwargs)

    def format_help(self):
        return HELP + "\n"

    def error(self, message):
        for english, hebrew in (("the following arguments are required: ", "חסר: "),
                                ("unrecognized arguments: ", "לא מוכר: ")):
            if message.startswith(english):
                names = clean_line(message[len(english):]).split(", ")
                raise BadInput(hebrew + ", ".join(_HEBREW_NAMES.get(n, n) for n in names))
        if "expected" in message:
            raise BadInput("חסר ערך: {}".format(clean_line(message.split(":")[0]).split()[-1]))
        raise BadInput("הפקודה לא מובנת. mocher.py --help מראה את כל הפקודות.")


def _build_parser():
    parser = _Parser(prog="mocher.py")
    commands_group = parser.add_subparsers(dest="command", metavar="פקודה", required=True)

    def command(name, function, *positional, group=commands_group, **flags):
        """flags: name=default, or name=required to insist on it."""
        sub = group.add_parser(name)
        sub.set_defaults(run=function)
        for item in positional:
            sub.add_argument(item)
        for flag, default in flags.items():
            sub.add_argument("--" + flag, default=None if default is required else default,
                             required=default is required)
        return sub

    required = object()
    command("setup", commands.setup).add_argument("pairs", nargs="*")
    product = commands_group.add_parser("product").add_subparsers(
        dest="action", metavar="list/save/show", required=True)
    command("list", commands.product_list, group=product)
    command("show", commands.product_show, "name", group=product)
    command("save", commands.product_save, "name", group=product, price=None, floor=None,
            state=None, posted=None, sites=None)
    command("talk", commands.talk, "product", "buyer", kind=required, text="", offer=None,
            when=None)
    command("talk-check", commands.talk_check, "id")
    command("talk-sent", commands.talk_sent, "id")
    command("talks", commands.talk_list, product=None)
    command("free", commands.free, days="7")
    command("book", commands.book, "product", "buyer", when=required, price=required)
    command("unbook", commands.unbook, "product")
    command("price-range", commands.price_range, new=None).add_argument("prices", nargs="+")
    command("post-time", commands.post_time).add_argument("product", nargs="?")
    command("drops", commands.drops, apply=None)
    command("sold", commands.sold, "product", price=required, buyer=None, cost=None)
    command("income", commands.income, month=None)
    lot = command("lot", commands.lot, "name")
    lot.add_argument("--parts", nargs="+", action="extend", required=True)
    lot.add_argument("--save", action="store_true")
    command("resale", commands.resale, buy=required, extra=None).add_argument(
        "--asks", nargs="+", action="extend", required=True)
    command("sort-home", commands.sort_home, "file")
    command("photo-text", commands.photo_text, scene="רצפה")
    command("photo-compare", commands.photo_compare, "product", "before", "after")
    return parser


def _tidy_arguments(raw):
    """Take --json out, and glue values to their flags so a value may start with a hyphen."""
    arguments, as_json, position = [], False, 0
    while position < len(raw):
        item = raw[position].encode("utf-8", "replace").decode("utf-8")
        if item == "--json":
            as_json = True
        elif item in _SINGLE_VALUE_FLAGS and position + 1 < len(raw):
            following = raw[position + 1].encode("utf-8", "replace").decode("utf-8")
            if item != "--text" and following.startswith("--"):
                raise BadInput("חסר ערך: {}".format(item))
            arguments.append("{}={}".format(item, following))
            position += 1
        else:
            arguments.append(item)
        position += 1
    return arguments, as_json


def _execute(arguments, read_stdin):
    if not arguments or arguments[0] in ("-h", "--help", "help"):
        return commands.Reply({"help": HELP}, [HELP], 0)
    options = _build_parser().parse_args(arguments)
    now = clock.now()
    if options.run is commands.talk_check:
        reply = read_stdin()  # before taking the lock, it may wait for the writer
        with exclusive():
            return options.run(Store(), options, now, reply)
    with exclusive():
        return options.run(Store(), options, now)


def run(raw_arguments, read_stdin=lambda: ""):
    """Run one command and return (exit code, text to print)."""
    as_json = "--json" in raw_arguments
    try:
        arguments, as_json = _tidy_arguments(raw_arguments)
        reply = _execute(arguments, read_stdin)
    except ToolError as error:
        reply = commands.Reply(dict(error.details, error=error.message), [error.message],
                               error.code)
    except OSError as error:
        reason = "לא הצלחתי לקרוא או לכתוב קובץ: {}".format(error.filename or error.strerror)
        reply = commands.Reply({"error": reason}, [reason], 2)
    except Exception as error:  # last resort: a short message, never a traceback
        reason = "משהו השתבש ({}). שום דבר לא נשלח לקונה.".format(type(error).__name__)
        reply = commands.Reply({"error": reason}, [reason], 2)
    if as_json:
        text = json.dumps(reply.data, ensure_ascii=False, indent=2)
    else:
        text = "\n".join(reply.lines)
    return reply.code, plain_dashes(text)


def _read_stdin():
    if sys.stdin is None or sys.stdin.isatty():
        return ""
    return sys.stdin.buffer.read(200_000).decode("utf-8", "replace")


def main(raw_arguments):
    code, text = run(raw_arguments, _read_stdin)
    as_json = "--json" in raw_arguments
    stream = sys.stdout if code != 2 or as_json else sys.stderr
    try:
        stream.reconfigure(encoding="utf-8", errors="replace")
        print(text, file=stream, flush=True)
    except BrokenPipeError:
        sys.stderr = None  # the reader closed early, nothing left to say
    return code
