"""Small helpers: sorting what is at home, photo instructions, and the before/after page."""
import html
from pathlib import Path

from .base import BadInput, clean_line, file_stem, parse_amount, plain_dashes
from .storage import home, write_atomic

GROUPS = ("למכור לבד", "לחבילה", "למסירה באגורה", "לבדוק")
SIZES = ("קטן", "בינוני", "גדול")
_CHECK_WORDS = ("בטיחות", "ריקול", "תוקף")

SCENES = {
    "רצפה": "a clean light wooden floor against a plain off-white wall",
    "שולחן": "a tidy light wooden table with a plain softly blurred wall behind it",
    "אפור": "a seamless neutral light grey studio backdrop",
    "לבן": "a seamless pure white studio backdrop",
}
_PROMPT = (
    "Edit this photo of a second-hand item that is for sale. Change only the background and the "
    "light.\n"
    "Background: {scene}.\n"
    "Light: soft, even daylight with a natural shadow under the item.\n"
    "Keep the item itself exactly as it is in the photo: same shape, size, proportions, colors, "
    "materials, text, logos and camera angle.\n"
    "The buyer has to see its real condition, so all scratches, stains, dents, cracks and tears "
    "must still be visible in the same spots, and nothing may look newer than it is.\n"
    "Do not add or remove parts, accessories, people, text, logos or watermarks.\n"
    "Show the whole item, realistic, like a photo taken with a phone.")

_IMAGE_TYPES = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".heic", ".heif", ".avif"}
_PAGE = """<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{name}</title>
<style>
body {{ margin: 24px; font-family: system-ui, sans-serif; background: #f6f6f6; color: #111; }}
main {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px; }}
figure {{ margin: 0; padding: 12px; background: #fff; border-radius: 12px; }}
img {{ width: 100%; height: auto; display: block; }}
figcaption {{ padding-bottom: 8px; font-weight: 700; }}
</style>
</head>
<body>
<h1>{name}</h1>
<p>בודקים שהמוצר זהה: צורה, צבע, וכל שריטה או כתם. משהו נעלם או השתנה? לא משתמשים בתמונה.</p>
<main>
<figure><figcaption>לפני</figcaption><img src="{before}" alt="לפני"></figure>
<figure><figcaption>אחרי</figcaption><img src="{after}" alt="אחרי"></figure>
</main>
</body>
</html>
"""


def photo_prompt(scene):
    if scene not in SCENES:
        raise BadInput("רקע לא מוכר. אפשר: {}.".format(", ".join(SCENES)))
    return _PROMPT.format(scene=SCENES[scene])


def _image(raw):
    path = Path(raw).expanduser()
    if not path.is_file():
        raise BadInput("לא מצאתי את התמונה: {}".format(clean_line(raw)))
    if path.suffix.lower() not in _IMAGE_TYPES:
        raise BadInput("זה לא קובץ תמונה: {}".format(clean_line(raw)))
    return html.escape(path.resolve().as_uri(), quote=True)


def compare_page(number, name, before, after):
    page = _PAGE.format(name=html.escape(name), before=_image(before), after=_image(after))
    path = home() / "compare" / (file_stem(number, name) + ".html")
    write_atomic(path, plain_dashes(page))
    return path


def _sort_line(line):
    """One line of the home list to (group, item)."""
    fields = [clean_line(field) for field in line.split(";")] + [""] * 5
    name, low, high, size, note = fields[0], fields[1], fields[2], fields[3], fields[4]
    item = {"name": name or "בלי שם", "value": None, "size": size, "note": note}
    try:
        values = [parse_amount(raw, "ערך", minimum=0) for raw in (low, high) if raw]
    except BadInput:
        return "לבדוק", dict(item, why="המחיר לא ברור")
    if not values or not any(values):
        return "לבדוק", dict(item, why="אין הערכת מחיר")
    item["value"] = sum(values) // len(values)
    if any(word in note for word in _CHECK_WORDS):
        return "לבדוק", dict(item, why="לבדוק בטיחות, ריקול או תוקף לפני שמוכרים")
    if not name or size not in SIZES:
        return "לבדוק", dict(item, why="חסר שם או גודל (קטן, בינוני, גדול)")
    if item["value"] >= (120 if size == "גדול" else 80):
        return "למכור לבד", item
    return ("למסירה באגורה" if size == "גדול" else "לחבילה"), item


def sort_home(raw_path):
    path = Path(raw_path).expanduser()
    try:
        if path.stat().st_size > 2_000_000:
            raise BadInput("הקובץ גדול מדי.")
        text = path.read_text(encoding="utf-8-sig")
    except (OSError, UnicodeDecodeError, ValueError):
        raise BadInput("לא הצלחתי לקרוא את הקובץ: {}".format(clean_line(raw_path))) from None
    groups = {group: [] for group in GROUPS}
    for line in text.splitlines():
        if not line.strip(" ;\t") or line.lstrip().startswith("#") \
                or [f.strip() for f in line.split(";")[:3]] == ["שם", "נמוך", "גבוה"]:
            continue
        group, item = _sort_line(line)
        groups[group].append(item)
    if not any(groups.values()):
        raise BadInput("אין שורות בקובץ. כל שורה: שם;נמוך;גבוה;גודל;הערה")
    groups["למכור לבד"].sort(key=lambda item: -item["value"])
    return groups
