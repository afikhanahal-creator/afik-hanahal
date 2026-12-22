# The menu's background: the real view from the drone film (the city's skyline over the junction), turned to dusk in the page's colours.
# Run: python scripts/menu-dusk.py <frame.png> public/media/menu-dusk.webp, then node scripts/avif.mjs-like versions (see the end of images.mjs)
import sys, numpy as np
from PIL import Image, ImageFilter
rng = np.random.default_rng(7); W, H, HZ = 2560, 1500, 630
src = Image.open(sys.argv[1]).convert("RGB"); src = src.crop((round(src.width * .215), 0, src.width, src.height)); src = src.resize((W, round(W * src.height / src.width)), Image.LANCZOS)
hz = round(src.height * .325); a = np.asarray(src, np.float32) / 255
hexc = lambda h: np.array([int(h[i:i+2], 16) for i in (0, 2, 4)], np.float32) / 255
def ramp(x, stops):
    p = [s[0] for s in stops]; c = np.stack([hexc(s[1]) for s in stops]); return np.stack([np.interp(x, p, c[:, k]) for k in range(3)], -1)
up = HZ - hz; full = np.concatenate([a[:1].repeat(up, 0), a], 0)[:H]
if up > 0: # the sky above the frame: the frame's own sky mirrored, so no line shows
    full[:up] = a[:up][::-1]
    im = Image.fromarray((full * 255).astype(np.uint8)); w = np.clip((up + 130 - np.arange(H)) / 260, 0, 1)[:, None, None]
    full = full * (1 - w) + np.asarray(im.filter(ImageFilter.GaussianBlur(38)), np.float32) / 255 * w
im = Image.fromarray((full * 255).astype(np.uint8)); w = np.clip((np.arange(H) - HZ - 230) / 260, 0, 1)[:, None, None]
full = full * (1 - w) + np.asarray(im.filter(ImageFilter.GaussianBlur(16)), np.float32) / 255 * w # the car park melts into the dark
L = full @ np.array([.42, .42, .16], np.float32)
y = np.arange(H, dtype=np.float32)
tone = ramp(L, [(0, "050d0a"), (.25, "12301f"), (.5, "1d4a3b"), (.75, "5f8b7a"), (1, "a9c9bc")])
light = np.interp(y, [0, HZ * .45, HZ * .85, HZ, HZ + 90, HZ + 330, H], [.22, .5, .82, .85, .5, .13, .06])[:, None, None]
out = tone * light
# the last warm light along the horizon, stronger on what is bright (clouds, facades)
glow = np.exp(-((y - HZ) / np.where(y < HZ, 210, 46)) ** 2)[:, None, None]
out = 1 - (1 - out) * (1 - np.array([1, .52, .27], np.float32) * glow * (.12 + .62 * L[..., None] ** 1.2))
out = hexc("0b1a14") * .9 + out * (1 - hexc("0b1a14") * .9) # never black: the page's own dark
li = np.zeros((H, W), np.float32)
for _ in range(900):
    t = rng.beta(1.0, 4.0); yy = int(HZ + 4 + t * 300); xx = rng.integers(8, W - 8); r = 1 + int(t * 3); li[yy:yy + r, xx:xx + r] = rng.uniform(.4, 1)
f = lambda b: np.asarray(Image.fromarray((np.clip(li, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(b)), np.float32) / 255
out += (li * .6 + f(2) * 1.8 + f(8) * 4)[..., None] * hexc("ffc98c")
Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).save(sys.argv[2], quality=88)
