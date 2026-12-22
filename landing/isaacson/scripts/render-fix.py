# Restores the architects' rendering, which came at 640 px: the glass volumes are drawn again on their own lines (the same edges, floors and fins), and the sky and hills behind get rid of the enlargement's patches.
# Run: python scripts/render-fix.py <in 2560x1504> <out.png>; then scripts/render-fix.mjs makes the page's files.
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
OX, SS = 400, 3
src = Image.open(sys.argv[1]).convert("RGB"); A = np.asarray(src, np.float32) / 255; H, W, _ = A.shape
rgb = lambda h: np.array([int(h[i:i+2], 16) for i in (0, 2, 4)], np.float32) / 255
blur = lambda a, s: np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(s)), np.float32) / 255
def mask(pts, soft=.8):
    m = Image.new("L", (W * 2, H * 2)); ImageDraw.Draw(m).polygon([((x + OX) * 2, y * 2) for x, y in pts], fill=255); return np.asarray(m.resize((W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(soft)), np.float32)[..., None] / 255
out = A.copy()
# 1. the sky and the hills between the tower and the open view: the clean view on the right, mirrored
x0, x1 = 628 + OX, 1112 + OX; ys = 432; mir = A[:ys, x1:x1 + (x1 - x0)][:, ::-1]
area = np.zeros((H, W, 1), np.float32); area[:ys, x0:x1] = 1; area[ys - 26:ys] *= np.linspace(1, 0, 26)[:, None, None]
brick = mask([(711, 520), (711, 271), (722, 268), (722, 233), (735, 221), (737, 208), (788, 208), (788, 198), (874, 198), (874, 212), (893, 222), (893, 233), (912, 236), (912, 251), (925, 253), (925, 267), (941, 271), (941, 520)])
back = out.copy(); back[:ys, x0:x1] = mir; out = out * (1 - area * (1 - brick)) + back * area * (1 - brick)
# the autumn patch of forest joins the green around it
g = np.zeros((H, W, 1), np.float32); g[400:560, 660 + OX:1330 + OX] = 1; warm = np.clip((out[..., :1] - out[..., 1:2] - .03) * 9, 0, 1) * blur(np.repeat(g, 3, 2), 14)[..., :1] * (1 - brick)
roofs = np.clip((np.arange(H) - 498) / 14, 0, 1)[:, None, None]; warm = warm * (1 - roofs)
L = out @ np.array([.3, .59, .11], np.float32); out = out * (1 - warm) + (L[..., None] * np.array([.93, 1.03, .78], np.float32)) * warm
# 2. the glass
rng = np.random.default_rng(3)
TEX = blur(A[8:905, 6:452], 1.6) # sky, city, park: what the tower faces
def face(near_x, far_x, near, far, floors, fins, lit, fin_w, cut=0.0, bright=1.0, span=(.02, .98)):
    """near / far: (top, bottom) of the volume's edge at near_x and far_x. Drawn SS times larger, then brought down: every line stays clean."""
    global out
    lo, hi = min(near_x, far_x) - 8, max(near_x, far_x) + 8; t0, t1 = int(min(near[0], far[0])) - 8, int(max(near[1], far[1])) + 8; t0c = max(t0, 0)
    w, h = hi - lo, t1 - t0; im = Image.new("RGBA", (w * SS, h * SS)); d = ImageDraw.Draw(im)
    zn, zf = 1.0, (near[1] - near[0]) / (far[1] - far[0])
    persp = lambda t: t * zf / ((1 - t) * zn + t * zf)
    P = lambda s, v: (((near_x + (far_x - near_x) * s) - lo) * SS, ((near[0] + (far[0] - near[0]) * s) * (1 - v) + (near[1] + (far[1] - near[1]) * s) * v - t0) * SS)
    us = [persp(i / fins) for i in range(fins + 1)]; vs = [cut + (1 - cut) * j / floors for j in range(floors + 1)]
    # the glass: the picture's own sky, city and park, mirrored; every pane sits at a hair's angle of its own, as in a real curtain wall
    yy, xx = np.mgrid[t0:t1, lo:hi].astype(np.float32); sc = np.clip((xx - near_x) / (far_x - near_x), 0, 1); tt = (sc / zf) / ((1 - sc) / zn + sc / zf)
    yt = near[0] + (far[0] - near[0]) * sc; yb = near[1] + (far[1] - near[1]) * sc; v = np.clip((yy - yt) / (yb - yt), 0, .9999)
    pi = np.clip((tt * fins).astype(int), 0, fins - 1); pj = np.clip((v * floors).astype(int), 0, floors - 1); jx = rng.normal(0, .011, (floors, fins)); jy = rng.normal(0, .007, (floors, fins)); jb = rng.normal(1, .035, (floors, fins))
    th, tw, _ = TEX.shape; a, b = span; ty = np.clip((a + (b - a) * v + jy[pj, pi]) * th, 0, th - 1).astype(int); tx = np.clip((.04 + .92 * (1 - sc if near_x < far_x else sc) + jx[pj, pi]) * tw, 0, tw - 1).astype(int)
    ref = TEX[ty, tx]; gl = (ref @ np.array([.3, .59, .11], np.float32))[..., None]; ref = ref * .55 + gl * np.array([.93, 1.0, 1.02], np.float32) * .45
    room = (rgb("35474a") if not lit else rgb("a5b5b5")) * (1.06 - .3 * v[..., None]); fr = .62 if not lit else .5
    glass = (ref * fr + room * (1 - fr)) * jb[pj, pi][..., None] * bright
    fv = v * floors - pj; glass = glass * (1 - (.26 if not lit else .13) * np.exp(-(fv / .16) ** 2))[..., None] * (1 + .05 * (fv[..., None] - .5)) # the ceiling's shade behind the glass
    white, shade = ((232, 237, 236, 255) if lit else (206, 216, 217, 255)), (18, 28, 28, 110 if not lit else 60)
    line = lambda a, b, col, ww: d.line([a, b], fill=col, width=max(1, round(ww * SS)))
    for q in vs: line(P(0, q), P(1, q), white[:3] + (190,), 1.4)
    for i, u in enumerate(us):
        ww = fin_w * (1 - .28 * u); off = ww * .75 * SS; a, b = P(u, cut), P(u, 1)
        line((a[0] + off, a[1]), (b[0] + off, b[1]), shade, ww * .7); line(a, b, white, ww)
    for a, b, ww in ((P(0, 1), P(1, 1), 6), (P(0, 0), P(1, 0), 4.5), (P(0, 0), P(0, 1), 4), (P(1, 0), P(1, 1), 3.5)):
        line(a, b, (240, 243, 242, 255), ww)
    pm = Image.new("L", im.size); ImageDraw.Draw(pm).polygon([P(0, 0), P(1, 0), P(1, 1), P(0, 1)], fill=255); pa = np.asarray(pm.resize((w, h), Image.LANCZOS), np.float32)[..., None] / 255
    o = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32) / 255; la = o[..., 3:]; o = np.concatenate([glass * (1 - la) + o[..., :3] * la, np.maximum(pa, la)], 2); o = o[t0c - t0:]; y1 = min(H, t0c + o.shape[0]); o = o[:y1 - t0c]; al = o[..., 3:]
    reg = out[t0c:y1, lo + OX:hi + OX]
    # the light of the rendering stays: its broad tones tint the new glass
    lb = np.asarray(Image.fromarray((A * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(46)), np.float32)[t0c:y1, lo + OX:hi + OX] / 255; tone = lb / (lb.mean((0, 1), keepdims=True) + 1e-6)
    out[t0c:y1, lo + OX:hi + OX] = reg * (1 - al) + np.clip(o[..., :3] * (1 + (tone - 1) * .22), 0, 1) * al
# the slim volume behind, on the right: its edge was only a smear
side = [(626, 122), (667, 131), (667, 884), (626, 872)]; m = mask(side); smear = np.zeros((H, W, 1), np.float32); smear[100:432, 626 + OX:704 + OX] = 1
face(626, 667, (122, 872), (131, 884), 19, 4, False, 1.6, bright=.86)
face(232, 630, (368, 905), (380, 858), 13, 27, False, 3.3, span=(.1, 1))
face(232, 68, (368, 905), (395, 850), 13, 15, True, 2.8, span=(.1, 1))
face(236, 630, (-22, 298), (2, 319), 8, 27, False, 3.3, bright=1.06, span=(0, .46))
face(236, 62, (-22, 298), (30, 335), 8, 15, True, 2.8, span=(0, .46))
face(231, 68, (971, 1171), (916, 1068), 5, 15, True, 2.6, bright=1.0, span=(.5, .74)) # the podium
face(420, 312, (1066, 1168), (1032, 1123), 3, 8, True, 2.2, bright=.96, span=(.6, .73)) # the low wing
face(420, 908, (1066, 1168), (1004, 1102), 3, 24, False, 2.8, bright=1.12, span=(.6, .73))
# 3. the violet cast of the enlargement
mx, mn = out.max(2), out.min(2); viol = np.clip((np.minimum(out[..., 0], out[..., 2]) - out[..., 1]) * 14, 0, 1)[..., None]; L = (out @ np.array([.3, .59, .11], np.float32))[..., None]
low = np.clip((np.arange(H) - 440) / 40, 0, 1)[:, None, None]; out = out * (1 - viol * .72 * low) + L * np.array([1.01, 1.0, .975], np.float32) * viol * .72 * low
Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).save(sys.argv[2])
