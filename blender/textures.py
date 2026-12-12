"""
Procedural textures for the Roblox-style shorts pipeline (no downloads needed).

    .venv/bin/python blender/textures.py          -> blender/textures/*.jpg

Clothing is painted into an R6 atlas (see lib/layout.py), faces are 2D decals,
ground materials get albedo + normal + roughness maps.
"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "lib"))
from layout import RECTS, ATLAS, PAD  # noqa: E402

OUT = os.path.join(HERE, "textures")
SERIF_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"
SS = 2  # supersampling for vector shapes


# ---------------------------------------------------------------- helpers
def C(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255.0


def resize_f(a, w, h):
    return np.asarray(Image.fromarray(a.astype(np.float32), "F").resize((w, h), Image.BICUBIC))


def noise(w, h, freq, rng):
    gw = max(2, int(freq))
    gh = max(2, int(round(freq * h / w)))
    return resize_f(rng.random((gh, gw)), w, h)


def fbm(w, h, freq, octaves, rng, gain=0.5):
    out = np.zeros((h, w), np.float32)
    amp, tot = 1.0, 0.0
    for _ in range(octaves):
        out += amp * noise(w, h, freq, rng)
        tot += amp
        amp *= gain
        freq *= 2
    return out / tot


def tile_noise(n, freq, rng):
    g = rng.random((freq, freq)).astype(np.float32)
    return ndimage.zoom(g, n / freq, order=3, mode="grid-wrap")


def tile_fbm(n, freq, octaves, rng, gain=0.5):
    out = np.zeros((n, n), np.float32)
    amp, tot = 1.0, 0.0
    for _ in range(octaves):
        out += amp * tile_noise(n, freq, rng)
        tot += amp
        amp *= gain
        freq *= 2
    out /= tot
    return (out - out.min()) / (out.max() - out.min() + 1e-6)


def mask(w, h, fn, blur=0):
    """Draw shapes with PIL at 2x and return a 0..1 float mask (h, w)."""
    im = Image.new("L", (w * SS, h * SS), 0)
    fn(ImageDraw.Draw(im), SS)
    im = im.resize((w, h), Image.LANCZOS)
    a = np.asarray(im, np.float32) / 255.0
    if blur:
        a = ndimage.gaussian_filter(a, blur)
    return a


def comp(img, m, col):
    m = m[..., None]
    return img * (1 - m) + np.asarray(col, np.float32) * m


def fabric(w, h, col, rng, grain=0.03, mottle=0.12):
    f = fbm(w, h, 6, 4, rng)
    img = np.ones((h, w, 3), np.float32) * col * (1 - mottle / 2 + mottle * f[..., None])
    img *= 1 + rng.normal(0, grain, (h, w, 1)).astype(np.float32)
    yy, xx = np.mgrid[0:h, 0:w]
    img *= 1 + 0.02 * (np.sin(xx * 2.1) * np.sin(yy * 2.1))[..., None]  # weave
    return img


def shade(img, side=0.16, bottom=0.08, top=0.0):
    h, w, _ = img.shape
    x = np.linspace(-1, 1, w)[None, :]
    y = np.linspace(0, 1, h)[:, None]
    f = 1 - side * np.abs(x) ** 3 - bottom * y ** 2 - top * (1 - y) ** 4
    return img * f[..., None]


def folds(img, lines, w, h, width=6, blur=5, dark=0.18, light=0.08):
    """Soft painted creases: a dark line with a light line beside it."""
    def dr(off):
        def fn(d, s):
            for (x0, y0, x1, y1) in lines:
                d.line([((x0 * w + off) * s, y0 * h * s), ((x1 * w + off) * s, y1 * h * s)], fill=255, width=width * s)
        return fn
    md = mask(w, h, dr(0), blur)
    ml = mask(w, h, dr(width * 1.2), blur)
    return img * (1 - dark * md[..., None]) * (1 + light * ml[..., None])


def stitches(d, s, pts, col_w=3, dash=10, gap=8):
    (x0, y0), (x1, y1) = pts
    L = max(1e-6, ((x1 - x0) ** 2 + (y1 - y0) ** 2) ** 0.5)
    t = 0.0
    while t < L:
        a, b = t / L, min(L, t + dash) / L
        d.line([((x0 + (x1 - x0) * a) * s, (y0 + (y1 - y0) * a) * s),
                ((x0 + (x1 - x0) * b) * s, (y0 + (y1 - y0) * b) * s)], fill=255, width=col_w * s)
        t += dash + gap


def save(img, name, quality=92):
    os.makedirs(OUT, exist_ok=True)
    im = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))
    im.save(os.path.join(OUT, name), quality=quality)
    print("  wrote", name, im.size)


# ---------------------------------------------------------------- outfit: Kai
SKINS = {"light": C("#efcaa4"), "tan": C("#d29a6a"), "brown": C("#8f5b3c")}

# An outfit: top style (hoodie | track | tee), sleeves (pinstripe | solid | stripes | short),
# emblem (("text", "K") | ("number", "23") | ("bolt",) | ("heart",) | ("star",) | None),
# pants (jeans | joggers | leggings), colors, and a skin tone from SKINS.
KAI = dict(
    skin=SKINS["light"], top="hoodie", sleeves="pinstripe", emblem=("text", "K"), star_patch=True, pants="jeans",
    jacket=C("#1d2a52"), jacket_light=C("#2a3b6d"), lining=C("#ecebe6"), sleeve=C("#f1f0ea"), stripe=C("#1d2a52"),
    emblem_color=C("#ecebe6"), denim=C("#8b9ab3"), shoe=C("#f3f3f1"), sole=C("#9c9fa6"), patch=C("#e8d9b8"),
)
OUTFITS = {
    "kai": KAI,
    "leo": dict(skin=SKINS["tan"], top="track", sleeves="stripes", emblem=("bolt",), pants="joggers",
                jacket=C("#f4c21f"), jacket_light=C("#ffd54a"), lining=C("#1b1b1f"), stripe=C("#1b1b1f"),
                emblem_color=C("#1b1b1f"), denim=C("#232428"), pants_stripe=C("#f4c21f"),
                shoe=C("#e3402f"), sole=C("#f2f2f2"), shoe_accent=C("#f2f2f2")),
    "mia": dict(skin=SKINS["tan"], top="tee", sleeves="short", emblem=("heart",), pants="leggings",
                jacket=C("#ff7eb6"), jacket_light=C("#ff9cc8"), lining=C("#ffffff"), emblem_color=C("#ffffff"),
                denim=C("#6b4fa0"), shoe=C("#f5f5f5"), sole=C("#d7d7dc"), shoe_accent=C("#ff7eb6")),
    "kid1": dict(skin=SKINS["brown"], top="tee", sleeves="short", emblem=("number", "23"), pants="jeans",
                 jacket=C("#3fae5a"), jacket_light=C("#5cc574"), lining=C("#ffffff"), emblem_color=C("#ffffff"),
                 denim=C("#3d5a80"), shoe=C("#f3f3f1"), sole=C("#9c9fa6"), shoe_accent=C("#3fae5a")),
    "kid2": dict(skin=SKINS["light"], top="hoodie", sleeves="solid", emblem=None, pants="joggers",
                 jacket=C("#ff8a3d"), jacket_light=C("#ffa05f"), lining=C("#fff1e0"), emblem_color=C("#ffffff"),
                 denim=C("#c9b48a"), shoe=C("#2b2b2b"), sole=C("#e8e8e8"), shoe_accent=C("#ffffff")),
    "teacher": dict(skin=SKINS["brown"], top="tee", sleeves="solid", emblem=("tie",), pants="leggings",
                    jacket=C("#f3f2ee"), jacket_light=C("#ffffff"), lining=C("#ffffff"), emblem_color=C("#b3243a"),
                    denim=C("#3a3d45"), shoe=C("#4a2f1f"), sole=C("#2a1a10"), shoe_accent=C("#4a2f1f")),
    "kid3": dict(skin=SKINS["tan"], top="tee", sleeves="short", emblem=("star",), pants="joggers",
                 jacket=C("#7a5cff"), jacket_light=C("#9479ff"), lining=C("#ffffff"), emblem_color=C("#ffd23f"),
                 denim=C("#1f2026"), pants_stripe=C("#ffffff"), shoe=C("#f3f3f1"), sole=C("#9c9fa6"), shoe_accent=C("#7a5cff")),
}
SANS_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def star_pts(cx, cy, R, inner=0.45):
    import math
    return [(cx + (R if i % 2 == 0 else R * inner) * math.cos(-math.pi / 2 + i * math.pi / 5),
             cy + (R if i % 2 == 0 else R * inner) * math.sin(-math.pi / 2 + i * math.pi / 5)) for i in range(10)]


def draw_emblem(img, w, h, emblem, cx, cy, size, col, outline):
    """Chest print: text/number, lightning bolt, heart or star, centred at (cx, cy) in pixels."""
    if not emblem:
        return img
    kind = emblem[0]
    if kind == "tie":  # collar points + necktie, drawn from the neckline down
        collar = [(cx - 0.32 * size, cy - 0.95 * size), (cx, cy - 0.62 * size), (cx + 0.32 * size, cy - 0.95 * size)]
        img = comp(img, mask(w, h, lambda d, s: d.line([(x * s, y * s) for x, y in collar], fill=255, width=int(7 * s))), outline)
        tie = [(cx - 0.1 * size, cy - 0.7 * size), (cx + 0.1 * size, cy - 0.7 * size), (cx + 0.18 * size, cy + 0.55 * size),
               (cx, cy + 0.75 * size), (cx - 0.18 * size, cy + 0.55 * size)]
        o = mask(w, h, lambda d, s: d.polygon([(x * s, y * s) for x, y in tie], fill=255, outline=255, width=5 * s))
        m = mask(w, h, lambda d, s: d.polygon([(x * s, y * s) for x, y in tie], fill=255))
        return comp(comp(img, o, outline), m, col)
    if kind in ("text", "number"):
        f = ImageFont.truetype(SERIF_BOLD if kind == "text" else SANS_BOLD, int(size * SS))
        o = mask(w, h, lambda d, s: d.text((cx * s, cy * s), emblem[1], font=f, anchor="mm", fill=255, stroke_width=5 * s))
        m = mask(w, h, lambda d, s: d.text((cx * s, cy * s), emblem[1], font=f, anchor="mm", fill=255))
    else:
        if kind == "bolt":
            pts = [(0.1, -0.5), (-0.28, 0.06), (0.0, 0.06), (-0.12, 0.5), (0.3, -0.12), (0.03, -0.12), (0.18, -0.5)]
            poly = [(cx + x * size, cy + y * size) for x, y in pts]
        elif kind == "star":
            poly = star_pts(cx, cy, size * 0.5)
        else:  # heart
            import math
            poly = [(cx + size * 0.5 * 16 * math.sin(t) ** 3 / 16,
                     cy - size * 0.5 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 16)
                    for t in np.linspace(0, 2 * math.pi, 60)]
        o = mask(w, h, lambda d, s: d.polygon([(x * s, y * s) for x, y in poly], fill=255, outline=255, width=6 * s))
        m = mask(w, h, lambda d, s: d.polygon([(x * s, y * s) for x, y in poly], fill=255))
    img = comp(img, o, outline)
    return comp(img, m, col)


def rib(w, h, col, rng, spacing=7):
    img = fabric(w, h, col, rng, grain=0.02)
    xx = np.arange(w)[None, :]
    img *= (1 - 0.12 * (np.sin(xx * 2 * np.pi / spacing) * 0.5 + 0.5))[..., None]
    return img


def draw_torso(face, w, h, rng, o):
    if o.get("top") == "track":
        return draw_track(face, w, h, rng, o)
    if o.get("top") == "tee":
        return draw_tee(face, w, h, rng, o)
    img = fabric(w, h, o["jacket"], rng)
    band = int(h * 0.11)
    if face in ("front", "back", "left", "right"):
        img[h - band:] = rib(w, band, o["jacket_light"] * 0.9, rng)
        seam = mask(w, h, lambda d, s: d.line([(0, (h - band) * s), (w * s, (h - band) * s)], fill=255, width=3 * s), 1)
        img = comp(img, seam, o["jacket"] * 0.55)
    if face == "front":
        # hood lining V at the neck
        v = mask(w, h, lambda d, s: d.polygon([(0.29 * w * s, 0), (0.5 * w * s, 0.33 * h * s), (0.71 * w * s, 0)], fill=255))
        lin = fabric(w, h, o["lining"], rng, grain=0.06, mottle=0.2)
        img = comp(img, v, 0) + lin * v[..., None]
        edge = mask(w, h, lambda d, s: d.line([(0.29 * w * s, 0), (0.5 * w * s, 0.33 * h * s), (0.71 * w * s, 0)], fill=255, width=5 * s), 2)
        img = comp(img, edge, o["jacket"] * 0.5)
        # zipper tape + teeth + pull
        zx = 0.5 * w
        tape = mask(w, h, lambda d, s: d.rectangle([(zx - 7) * s, 0.31 * h * s, (zx + 7) * s, (h - band) * s], fill=255))
        img = comp(img, tape, o["jacket"] * 0.45)
        def teeth(d, s):
            y = 0.33 * h
            while y < h - band:
                d.rectangle([(zx - 5) * s, y * s, (zx + 5) * s, (y + 3) * s], fill=255)
                y += 6
        img = comp(img, mask(w, h, teeth), C("#c9ccd4"))
        pull = mask(w, h, lambda d, s: d.rounded_rectangle([(zx - 7) * s, 0.34 * h * s, (zx + 7) * s, (0.34 * h + 30) * s], 4 * s, fill=255))
        img = comp(img, pull, C("#dfe2e8"))
        # slanted pockets
        for sgn in (-1, 1):
            cx = 0.5 + sgn * 0.31
            pk = [(cx - sgn * 0.06, 0.58, cx + sgn * 0.04, 0.84)]
            img = folds(img, pk, w, h, width=5, blur=1.2, dark=0.55, light=0.25)
        # chest print (original)
        img = draw_emblem(img, w, h, o.get("emblem"), 0.78 * w, 0.29 * h, 0.2 * h, o.get("emblem_color", o["lining"]), o["jacket"] * 0.6)
        img = folds(img, [(0.08, 0.18, 0.2, 0.42), (0.92, 0.18, 0.8, 0.42), (0.2, 0.86, 0.32, 0.72), (0.8, 0.86, 0.68, 0.72)],
                    w, h, width=7, blur=6, dark=0.22, light=0.1)
        img = shade(img, side=0.2, bottom=0.1)
    elif face == "back":
        hood = mask(w, h, lambda d, s: d.ellipse([0.2 * w * s, -0.3 * h * s, 0.8 * w * s, 0.46 * h * s], fill=255), 1)
        img = comp(img, hood, 0) + fabric(w, h, o["jacket_light"], rng) * hood[..., None]
        ring = mask(w, h, lambda d, s: d.ellipse([0.2 * w * s, -0.3 * h * s, 0.8 * w * s, 0.46 * h * s], outline=255, width=6 * s), 4)
        img = img * (1 - 0.45 * ring[..., None])
        lin = mask(w, h, lambda d, s: d.ellipse([0.3 * w * s, -0.28 * h * s, 0.7 * w * s, 0.13 * h * s], fill=255), 1)
        img = comp(img, lin, o["lining"] * 0.92)
        img = folds(img, [(0.5, 0.5, 0.5, 0.85)], w, h, width=4, blur=1, dark=0.35, light=0.1)
        img = shade(img, side=0.2, bottom=0.1)
    elif face in ("left", "right"):
        def sm(d, s):
            stitches(d, s, [(0.5 * w, 0), (0.5 * w, h - band)], dash=9, gap=7)
        img = comp(img, mask(w, h, sm), o["jacket"] * 0.6)
        img = shade(img, side=0.1, bottom=0.1)
    elif face == "top":
        nk = mask(w, h, lambda d, s: d.ellipse([0.3 * w * s, 0.15 * h * s, 0.7 * w * s, 0.85 * h * s], fill=255), 8)
        img = img * (1 - 0.5 * nk[..., None])
    return img


def draw_track(face, w, h, rng, o):
    img = fabric(w, h, o["jacket"], rng, grain=0.02, mottle=0.08)
    band, collar = int(h * 0.09), int(h * 0.1)
    if face in ("front", "back", "left", "right"):
        img[h - band:] = rib(w, band, o["jacket"] * 0.85, rng)
        img[:collar] = rib(w, collar, o["lining"], rng) if face == "back" else img[:collar]
    if face == "front":
        col = mask(w, h, lambda d, s: d.polygon([(0.3 * w * s, 0), (0.5 * w * s, 0.16 * h * s), (0.7 * w * s, 0),
                                                  (0.62 * w * s, 0), (0.5 * w * s, 0.08 * h * s), (0.38 * w * s, 0)], fill=255))
        img = comp(img, col, o["lining"])
        zx = 0.5 * w
        img = comp(img, mask(w, h, lambda d, s: d.rectangle([(zx - 5) * s, 0.12 * h * s, (zx + 5) * s, (h - band) * s], fill=255)), o["lining"])
        img = comp(img, mask(w, h, lambda d, s: [d.rectangle([(zx - 3) * s, y * s, (zx + 3) * s, (y + 2) * s], fill=255)
                                                  for y in range(int(0.14 * h), h - band, 6)]), C("#c9ccd4"))
        img = draw_emblem(img, w, h, o.get("emblem"), 0.75 * w, 0.3 * h, 0.22 * h, o.get("emblem_color", o["lining"]), o["jacket"] * 0.7)
        img = folds(img, [(0.1, 0.2, 0.22, 0.45), (0.9, 0.2, 0.78, 0.45)], w, h, width=7, blur=6, dark=0.18, light=0.1)
        img = shade(img, side=0.18, bottom=0.08)
    elif face == "back":
        img = draw_emblem(img, w, h, o.get("emblem"), 0.5 * w, 0.45 * h, 0.4 * h, o.get("emblem_color", o["lining"]), o["jacket"] * 0.7)
        img = shade(img, side=0.18, bottom=0.08)
    elif face in ("left", "right"):
        for x0 in (0.36, 0.56):
            img = comp(img, mask(w, h, lambda d, s, x0=x0: d.rectangle([x0 * w * s, 0, (x0 + 0.1) * w * s, (h - band) * s], fill=255)), o["stripe"])
        img = shade(img, side=0.1, bottom=0.08)
    elif face == "top":
        nk = mask(w, h, lambda d, s: d.ellipse([0.3 * w * s, 0.15 * h * s, 0.7 * w * s, 0.85 * h * s], fill=255), 8)
        img = img * (1 - 0.5 * nk[..., None])
    return img


def draw_tee(face, w, h, rng, o):
    img = fabric(w, h, o["jacket"], rng, grain=0.025, mottle=0.1)
    if face in ("front", "back", "left", "right"):
        hem = int(0.95 * h)
        img[hem:hem + 4] *= 0.75
    if face == "front":
        neck = mask(w, h, lambda d, s: d.ellipse([0.34 * w * s, -0.13 * h * s, 0.66 * w * s, 0.13 * h * s], fill=255))
        ring = mask(w, h, lambda d, s: d.ellipse([0.32 * w * s, -0.15 * h * s, 0.68 * w * s, 0.15 * h * s], fill=255))
        img = comp(img, ring, o["jacket_light"] * 0.9)
        img = comp(img, neck, o["skin"] * 0.85)
        img = draw_emblem(img, w, h, o.get("emblem"), 0.5 * w, 0.48 * h, 0.36 * h, o.get("emblem_color", o["lining"]), o["jacket"] * 0.6)
        img = folds(img, [(0.12, 0.25, 0.25, 0.5), (0.88, 0.25, 0.75, 0.5), (0.3, 0.92, 0.42, 0.8)], w, h, width=7, blur=6, dark=0.16, light=0.1)
        img = shade(img, side=0.18, bottom=0.06)
    elif face == "back":
        ring = mask(w, h, lambda d, s: d.ellipse([0.36 * w * s, -0.08 * h * s, 0.64 * w * s, 0.08 * h * s], fill=255))
        img = comp(img, ring, o["jacket_light"] * 0.9)
        img = shade(img, side=0.18, bottom=0.06)
    elif face in ("left", "right"):
        img = comp(img, mask(w, h, lambda d, s: stitches(d, s, [(0.5 * w, 0), (0.5 * w, 0.95 * h)], dash=9, gap=7)), o["jacket"] * 0.6)
        img = shade(img, side=0.1, bottom=0.06)
    elif face == "top":
        nk = mask(w, h, lambda d, s: d.ellipse([0.3 * w * s, 0.15 * h * s, 0.7 * w * s, 0.85 * h * s], fill=255), 8)
        img = comp(img, nk * 0.9, o["skin"] * 0.7)
    return img


def pinstripe(w, h, o, rng):
    img = fabric(w, h, o["sleeve"], rng, grain=0.025)
    st = mask(w, h, lambda d, s: [d.line([(x * s, 0), (x * s, h * s)], fill=255, width=3 * s) for x in range(9, w, 19)], 0.4)
    return comp(img, st * 0.9, o["stripe"])


def draw_arm(part, face, w, h, rng, o):
    if face == "bottom":
        return fabric(w, h, o["skin"], rng, grain=0.01, mottle=0.05) * 0.92
    style = o.get("sleeves", "pinstripe")
    skin = lambda ww, hh: fabric(ww, hh, o["skin"], rng, grain=0.01, mottle=0.05)
    if style == "short":  # tee sleeve over a bare arm
        if face == "top":
            return shade(fabric(w, h, o["jacket"], rng), side=0.1)
        img = skin(w, h)
        s1 = int(0.3 * h)
        img[:s1] = fabric(w, s1, o["jacket"], rng)
        img[s1 - 8:s1] = img[s1 - 8:s1] * 0.8
        img[s1:s1 + 10] *= 0.85  # sleeve shadow
        img[int(0.9 * h):int(0.9 * h) + 3] *= 0.85  # wrist crease
        return shade(img, side=0.12, bottom=0.03)
    img = pinstripe(w, h, o, rng) if style == "pinstripe" else fabric(w, h, o["jacket"], rng)
    if style == "stripes" and ((part == "LeftArm" and face == "left") or (part == "RightArm" and face == "right")):
        for x0 in (0.3, 0.56):
            img = comp(img, mask(w, h, lambda d, s, x0=x0: d.rectangle([x0 * w * s, 0, (x0 + 0.14) * w * s, 0.8 * h * s], fill=255)), o["stripe"])
    if face == "top":
        return shade(img, side=0.1)
    c0, c1 = int(0.80 * h), int(0.90 * h)
    img[c0:c1] = rib(w, c1 - c0, o["jacket"] if style == "pinstripe" else o["jacket"] * 0.85, rng)
    img[c1:] = fabric(w, h - c1, o["skin"], rng, grain=0.01, mottle=0.05)
    img[c1:c1 + 6] *= 0.75  # cuff shadow on the hand
    img = folds(img, [(0.1, 0.47, 0.5, 0.52), (0.55, 0.53, 0.9, 0.47), (0.2, 0.74, 0.8, 0.77)], w, h,
                width=5, blur=4, dark=0.2, light=0.08)
    if o.get("star_patch") and part == "LeftArm" and face == "left":  # star patch on the outer sleeve
        pts = star_pts(0.5 * w, 0.3 * h, 0.36 * w)
        sh = mask(w, h, lambda d, s: d.polygon([((x + 3) * s, (y + 5) * s) for x, y in pts], fill=255), 3)
        img = img * (1 - 0.35 * sh[..., None])
        st = mask(w, h, lambda d, s: d.polygon([(x * s, y * s) for x, y in pts], fill=255))
        img = comp(img, st, 0) + fabric(w, h, o["patch"], rng, grain=0.05, mottle=0.15) * st[..., None]
        ol = mask(w, h, lambda d, s: d.polygon([(x * s, y * s) for x, y in pts], outline=255, width=3 * s), 0.5)
        img = comp(img, ol, o["patch"] * 0.55)
    return shade(img, side=0.14, bottom=0.05)


def draw_leg(part, face, w, h, rng, o):
    if face == "bottom":
        img = fabric(w, h, C("#3b3d42"), rng)
        tr = mask(w, h, lambda d, s: [d.line([(0, y * s), (w * s, y * s)], fill=255, width=4 * s) for y in range(10, h, 22)])
        return comp(img, tr, C("#2a2c30"))
    pants = o.get("pants", "jeans")
    yy, xx = np.mgrid[0:h, 0:w]
    if pants == "jeans":
        img = fabric(w, h, o["denim"], rng, grain=0.05, mottle=0.18)
        img *= (1 + 0.05 * np.sin((xx + yy) * 1.3))[..., None]                   # twill
        img *= (0.94 + 0.12 * fbm(w, h, 3, 3, rng)[..., None] * (1 + 0.3 * np.sin(xx * 0.9))[..., None])
    else:
        img = fabric(w, h, o["denim"], rng, grain=0.025 if pants == "joggers" else 0.012, mottle=0.1)
    if face == "top":
        return img
    if pants != "jeans":
        outer = (part == "LeftLeg" and face == "left") or (part == "RightLeg" and face == "right")
        if pants == "joggers":
            if outer and o.get("pants_stripe") is not None:
                img = comp(img, mask(w, h, lambda d, s: d.rectangle([0.42 * w * s, 0, 0.58 * w * s, 0.72 * h * s], fill=255)), o["pants_stripe"])
            c0 = int(0.72 * h)
            img[c0:int(0.8 * h)] = rib(w, int(0.8 * h) - c0, o["denim"] * 0.9, rng)
            img = folds(img, [(0.1, 0.5, 0.9, 0.52), (0.2, 0.66, 0.8, 0.68)], w, h, width=4, blur=4, dark=0.18, light=0.1)
        hem = int(0.79 * h)
    elif face == "front":
        fade = np.exp(-(((xx - 0.5 * w) / (0.28 * w)) ** 2 + ((yy - 0.3 * h) / (0.22 * h)) ** 2))
        img = img * (1 + 0.22 * fade[..., None])
        img = folds(img, [(0.25, 0.55, 0.75, 0.57), (0.3, 0.6, 0.7, 0.62), (0.5, 0.05, 0.5, 0.45)], w, h,
                    width=5, blur=4, dark=0.18, light=0.15)
    seam_x = 0.5 * w
    if pants == "jeans" and face in ("left", "right"):
        img = comp(img, mask(w, h, lambda d, s: d.line([(seam_x * s, 0), (seam_x * s, 0.78 * h * s)], fill=255, width=4 * s), 1),
                   o["denim"] * 0.65)
        img = comp(img, mask(w, h, lambda d, s: stitches(d, s, [(seam_x + 6, 0), (seam_x + 6, 0.78 * h)], col_w=2, dash=7, gap=5)),
                   C("#c9a25a"))
    if pants == "jeans":
        img = folds(img, [(0.1, 0.62, 0.9, 0.6), (0.15, 0.7, 0.85, 0.72)], w, h, width=4, blur=4, dark=0.15, light=0.1)
    hem = int(0.79 * h)
    img[hem - 4:hem] *= 0.7
    # sneakers
    s0, s1 = int(0.81 * h), int(0.93 * h)
    img[hem:s0] = img[hem:s0] * 0.9
    img[s0:] = fabric(w, h - s0, o["shoe"], rng, grain=0.015, mottle=0.06)
    img[s1:] = fabric(w, h - s1, o["sole"], rng, grain=0.02)
    img[s1:s1 + 3] *= 0.7
    img[s0:s0 + 5] *= 0.8
    if face == "front":
        lc = mask(w, h, lambda d, s: [d.line([(0.36 * w * s, y * s), (0.64 * w * s, y * s)], fill=255, width=4 * s)
                                       for y in range(s0 + 10, s1 - 6, 12)])
        img = comp(img, lc, C("#b8bcc4"))
    if (part == "LeftLeg" and face == "left") or (part == "RightLeg" and face == "right"):
        sw = mask(w, h, lambda d, s: d.line([(0.15 * w * s, (s1 - 8) * s), (0.5 * w * s, (s0 + 18) * s), (0.85 * w * s, (s0 + 10) * s)],
                                             fill=255, width=9 * s, joint="curve"))
        img = comp(img, sw, o.get("shoe_accent", o["jacket"]))
    return shade(img, side=0.14, bottom=0.0)


def clothing_atlas(o, name):
    rng = np.random.default_rng(7)
    atlas = np.zeros((ATLAS, ATLAS, 3), np.float32) + o["jacket"]
    for (part, face), (x, y, w, h) in RECTS.items():
        if part == "Torso":
            img = draw_torso(face, w, h, rng, o)
        elif "Arm" in part:
            img = draw_arm(part, face, w, h, rng, o)
        else:
            img = draw_leg(part, face, w, h, rng, o)
        # bleed: stretch edges into the padding so filtering never picks up a neighbour
        big = np.stack([resize_f(img[..., c], w + PAD, h + PAD) for c in range(3)], -1)
        atlas[y - PAD // 2:y + h + PAD // 2, x - PAD // 2:x + w + PAD // 2] = big
        atlas[y:y + h, x:x + w] = img
    save(atlas, name)


# ---------------------------------------------------------------- faces (head front decal)
def face_tex(kind, skin, name, n=1024):
    S = n * SS
    im = Image.new("RGB", (S, S), tuple(int(c * 255) for c in skin))
    d = ImageDraw.Draw(im)
    K = (18, 14, 16)
    lw = int(0.016 * S)

    def P(u, v):
        return (u * S, v * S)

    def ell(cx, cy, rx, ry, **kw):
        d.ellipse([P(cx - rx, cy - ry), P(cx + rx, cy + ry)], **kw)

    if kind == "worried":
        for cx in (0.36, 0.64):
            ell(cx, 0.5, 0.12, 0.135, fill=(250, 250, 250), outline=K, width=lw)
            ell(cx + (0.025 if cx < 0.5 else -0.025), 0.535, 0.034, 0.037, fill=K)
            ell(cx + (0.015 if cx < 0.5 else -0.035), 0.517, 0.01, 0.01, fill=(255, 255, 255))
        d.line([P(0.25, 0.33), P(0.43, 0.28)], fill=K, width=int(lw * 1.3))
        d.line([P(0.75, 0.33), P(0.57, 0.28)], fill=K, width=int(lw * 1.3))
        ell(0.5, 0.77, 0.05, 0.045, fill=(70, 30, 34), outline=K, width=int(lw * 0.8))
    elif kind == "grin":
        for cx in (0.36, 0.64):
            ell(cx, 0.48, 0.068, 0.09, fill=K)
            ell(cx - 0.018, 0.45, 0.02, 0.022, fill=(255, 255, 255))
        d.line([P(0.24, 0.32), P(0.44, 0.385)], fill=K, width=int(lw * 1.6))
        d.line([P(0.76, 0.32), P(0.56, 0.385)], fill=K, width=int(lw * 1.6))
        # big toothy grin
        box = [P(0.24, 0.40), P(0.76, 0.86)]
        mouth = Image.new("L", (S, S), 0)
        ImageDraw.Draw(mouth).chord(box, 8, 172, fill=255)
        teeth = Image.new("RGB", (S, S), (252, 250, 244))
        td = ImageDraw.Draw(teeth)
        td.line([P(0.25, 0.705), P(0.5, 0.715), P(0.75, 0.705)], fill=K, width=int(lw * 0.55))
        for i in range(-5, 6):
            u = 0.5 + i * 0.045
            td.line([P(u, 0.6), P(u + 0.004 * i, 0.86)], fill=(120, 116, 112), width=int(lw * 0.35))
        im.paste(teeth, (0, 0), mouth)
        d.chord(box, 8, 172, outline=K, width=lw)
    elif kind == "sob":  # squeezed-shut eyes, worried brows, wobbly open mouth, flushed cheeks, droplet tears
        blush = Image.new("L", (S, S), 0)
        bd = ImageDraw.Draw(blush)
        for cx in (0.27, 0.73):
            bd.ellipse([P(cx - 0.09, 0.56), P(cx + 0.09, 0.66)], fill=110)
        from PIL import ImageFilter
        blush = blush.filter(ImageFilter.GaussianBlur(S * 0.02))
        im.paste(Image.new("RGB", (S, S), (226, 92, 92)), (0, 0), blush)
        d = ImageDraw.Draw(im)
        for cx, sg in ((0.36, 1), (0.64, -1)):  # squeezed-shut eyes: > <
            tip = cx + sg * 0.05
            d.line([P(cx - sg * 0.06, 0.43), P(tip, 0.485), P(cx - sg * 0.06, 0.54)], fill=K, width=int(lw * 1.5), joint="curve")
        d.line([P(0.25, 0.37), P(0.42, 0.31)], fill=K, width=int(lw * 1.4))   # brows up in the middle
        d.line([P(0.75, 0.37), P(0.58, 0.31)], fill=K, width=int(lw * 1.4))
        mouth = [P(0.41, 0.74), P(0.45, 0.70), P(0.5, 0.72), P(0.55, 0.70), P(0.59, 0.74), P(0.57, 0.82), P(0.5, 0.84), P(0.43, 0.82)]
        d.polygon(mouth, fill=(84, 28, 34), outline=K, width=int(lw * 0.8))
        d.chord([P(0.45, 0.77), P(0.55, 0.86)], 200, 340, fill=(214, 96, 110))
        tear = (110, 196, 255)
        for cx, sg in ((0.31, -1), (0.69, 1)):  # tear streams: tapered, curving outward, with drops
            pts = [P(cx + sg * 0.004 * k ** 1.4, 0.53 + 0.035 * k) for k in range(9)]
            for k in range(len(pts) - 1):
                d.line([pts[k], pts[k + 1]], fill=tear, width=int(lw * (2.4 - 0.15 * k)))
            for k, (dx, dy, r) in enumerate(((sg * 0.03, 0.88, 0.018), (sg * 0.05, 0.95, 0.013))):
                d.ellipse([P(cx + dx - r, dy - r), P(cx + dx + r, dy + r * 1.4)], fill=tear)
            d.line([P(cx - 0.006, 0.55), P(cx - 0.006 + sg * 0.01, 0.66)], fill=(220, 240, 255), width=int(lw * 0.35))
    elif kind == "smile":
        for cx in (0.36, 0.64):
            ell(cx, 0.47, 0.06, 0.085, fill=K)
            ell(cx - 0.016, 0.44, 0.018, 0.02, fill=(255, 255, 255))
        d.arc([P(0.26, 0.24), P(0.44, 0.34)], 200, 340, fill=K, width=int(lw * 1.1))
        d.arc([P(0.56, 0.24), P(0.74, 0.34)], 200, 340, fill=K, width=int(lw * 1.1))
        box = [P(0.33, 0.52), P(0.67, 0.82)]
        d.chord(box, 10, 170, fill=(70, 26, 30), outline=K, width=lw)
        d.chord([P(0.4, 0.74), P(0.6, 0.86)], 200, 340, fill=(232, 110, 120))
    elif kind == "serious":
        for cx in (0.36, 0.64):
            ell(cx, 0.48, 0.062, 0.075, fill=K)
            ell(cx - 0.016, 0.455, 0.016, 0.018, fill=(255, 255, 255))
        d.line([P(0.25, 0.33), P(0.44, 0.37)], fill=K, width=int(lw * 1.6))
        d.line([P(0.75, 0.33), P(0.56, 0.37)], fill=K, width=int(lw * 1.6))
        d.line([P(0.42, 0.72), P(0.58, 0.715)], fill=K, width=int(lw * 1.1))
    elif kind == "cry":
        for cx in (0.35, 0.65):
            d.rectangle([P(cx - 0.035, 0.5), P(cx + 0.035, 0.98)], fill=(84, 182, 255))
            d.line([P(cx - 0.01, 0.52), P(cx - 0.01, 0.98)], fill=(190, 230, 255), width=int(lw * 0.8))
            ell(cx, 0.44, 0.11, 0.12, fill=(250, 250, 250), outline=K, width=lw)
            ell(cx, 0.46, 0.06, 0.065, fill=K)
            ell(cx - 0.022, 0.43, 0.02, 0.022, fill=(255, 255, 255))
        d.line([P(0.25, 0.27), P(0.42, 0.22)], fill=K, width=lw)
        d.line([P(0.75, 0.27), P(0.58, 0.22)], fill=K, width=lw)
        d.arc([P(0.42, 0.72), P(0.58, 0.84)], 200, 340, fill=K, width=lw)
    im = im.resize((n, n), Image.LANCZOS)
    im.save(os.path.join(OUT, name), quality=93)
    print("  wrote", name)


def cap_tex(name, n=512):
    rng = np.random.default_rng(3)
    img = fabric(n, n, C("#f2f1ed"), rng, grain=0.03)
    import math
    cx, cy, R = 0.5 * n, 0.58 * n, 0.17 * n
    ring = mask(n, n, lambda d, s: d.ellipse([(cx - R) * s, (cy - R) * s, (cx + R) * s, (cy + R) * s], outline=255, width=int(0.03 * n * s)))
    bolt = [(0.03, -0.14), (-0.06, 0.02), (0.0, 0.02), (-0.03, 0.14), (0.07, -0.03), (0.01, -0.03), (0.05, -0.14)]
    bm = mask(n, n, lambda d, s: d.polygon([((cx + x * n) * s, (cy + y * n) * s) for x, y in bolt], fill=255))
    img = comp(img, ring, C("#c81f2e"))
    img = comp(img, bm, C("#c81f2e"))
    seam = mask(n, n, lambda d, s: stitches(d, s, [(0.5 * n, 0), (0.5 * n, 0.36 * n)], col_w=2, dash=8, gap=6))
    img = comp(img, seam, C("#c8c6c0"))
    save(img, name)


# ---------------------------------------------------------------- ground
def normal_from_height(hgt, strength):
    gy, gx = np.gradient(hgt)
    n = np.stack([-gx * strength, gy * strength, np.ones_like(hgt)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n * 0.5 + 0.5


def flagstone(n=2048, cells=11):
    rng = np.random.default_rng(11)
    g = np.stack(np.meshgrid(np.arange(cells), np.arange(cells)), -1).reshape(-1, 2)
    pts = ((g + 0.5 + rng.uniform(-0.38, 0.38, g.shape)) / cells) % 1.0
    tree = cKDTree(pts, boxsize=1.0)
    yy, xx = np.mgrid[0:n, 0:n]
    q = np.stack([xx.ravel(), yy.ravel()], -1).astype(np.float64) / n
    # warp the lookup so stones get irregular, rounded outlines
    warp = np.stack([tile_fbm(n, 8, 3, rng), tile_fbm(n, 8, 3, rng)], -1).reshape(-1, 2) - 0.5
    qw = (q + warp * 0.035) % 1.0
    dist, idx = tree.query(qw, k=2, workers=-1)
    d1, d2 = dist[:, 0], dist[:, 1]
    p1, p2 = pts[idx[:, 0]], pts[idx[:, 1]]
    dp = p2 - p1
    dp -= np.round(dp)
    edge = ((d2 ** 2 - d1 ** 2) / (2 * np.linalg.norm(dp, axis=1) + 1e-9)).reshape(n, n)
    cid = idx[:, 0].reshape(n, n)

    gap = 0.005
    stone = np.clip((edge - gap) / 0.0025, 0, 1)                   # crisp stone/mortar mask
    bev = np.clip((edge - gap) / 0.022, 0, 1)
    profile = bev * bev * (3 - 2 * bev)                             # rounded edges
    dome = np.clip(1 - (d1.reshape(n, n) / 0.1) ** 2, 0, 1) * 0.25  # cobbles bulge a little
    detail = tile_fbm(n, 32, 5, rng)
    big = tile_fbm(n, 4, 3, rng)
    pits = tile_fbm(n, 128, 2, rng)
    height = stone * (profile + dome) + 0.06 * detail + 0.03 * pits

    palette = np.array([C("#cfc6b2"), C("#bdb8ad"), C("#dcd3bf"), C("#b1ab9f"), C("#c8b9a0"), C("#c3bfb5"), C("#d3cab7")])
    cell_col = palette[rng.integers(0, len(palette), len(pts))] * rng.uniform(0.92, 1.06, (len(pts), 1))
    col = cell_col[cid]
    col = col * (0.9 + 0.16 * detail[..., None]) * (0.95 + 0.08 * pits[..., None])
    col *= (0.88 + 0.12 * profile)[..., None]                           # soft darkening at the rim
    mortar = C("#8f887e") * (0.75 + 0.35 * tile_fbm(n, 48, 3, rng)[..., None])
    alb = col * stone[..., None] + mortar * (1 - stone[..., None])
    alb *= (0.92 + 0.1 * big[..., None])
    save(alb, "flagstone_albedo.jpg")
    save(normal_from_height(ndimage.gaussian_filter(height, 2.0), 26), "flagstone_normal.jpg")
    rough = 0.68 + 0.22 * (1 - stone) + 0.1 * detail
    save(np.repeat(rough[..., None], 3, -1), "flagstone_rough.jpg")


def grass(n=1024):
    rng = np.random.default_rng(5)
    a = tile_fbm(n, 8, 5, rng)
    b = tile_fbm(n, 64, 3, rng)
    blades = tile_fbm(n, 128, 2, rng)
    base = C("#4f8f3a") * (1 - a[..., None]) + C("#78ad48") * a[..., None]
    alb = base * (0.8 + 0.35 * blades[..., None]) * (0.9 + 0.15 * b[..., None])
    save(alb, "grass_albedo.jpg")
    save(normal_from_height(blades, 25), "grass_normal.jpg")


def sand(n=1024):
    rng = np.random.default_rng(9)
    a = tile_fbm(n, 6, 5, rng)
    s = tile_fbm(n, 256, 2, rng)
    alb = C("#d8c7a2") * (0.85 + 0.2 * a[..., None]) * (0.9 + 0.15 * s[..., None])
    save(alb, "sand_albedo.jpg")
    save(normal_from_height(s * 0.5 + a * 0.5, 30), "sand_normal.jpg")


def plastic_normal(n=512):
    rng = np.random.default_rng(13)
    h = tile_fbm(n, 64, 3, rng)
    save(normal_from_height(h, 6), "plastic_normal.jpg")


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    only = sys.argv[1:]  # optional: names of outfits to (re)build
    for name, o in OUTFITS.items():
        if not only or name in only:
            print("clothing", name); clothing_atlas(o, f"{name}_clothing.jpg")
    print("faces")
    for skin, col in SKINS.items():
        for k in ("worried", "grin", "cry", "smile", "serious", "sob"):
            face_tex(k, col, f"face_{k}.jpg" if skin == "light" else f"face_{k}_{skin}.jpg")
    if not only:
        print("cap"); cap_tex("kai_cap.jpg")
        print("ground"); flagstone(); grass(); sand(); plastic_normal()
