"""
Procedural textures for the school set (classroom).

    .venv/bin/python blender/textures_school.py     -> blender/textures/school_*.jpg

Reuses the helpers in textures.py (noise, fabric, masks, normal maps).
"""
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from textures import C, OUT, SS, comp, fbm, mask, normal_from_height, save, tile_fbm  # noqa: E402

SANS = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
SERIF = "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"


def floor_tiles(n=1024, tiles=8):
    """Shiny vinyl-composite floor: two-tone checker with speckles and recessed grout."""
    rng = np.random.default_rng(21)
    yy, xx = np.mgrid[0:n, 0:n]
    cell = n // tiles
    ix, iy = xx // cell, yy // cell
    checker = ((ix + iy) % 2).astype(np.float32)[..., None]
    a, b = C("#ece4cf"), C("#cfc8b8")
    col = a * (1 - checker) + b * checker
    tint = rng.uniform(0.95, 1.04, (tiles, tiles))[iy, ix][..., None]
    speck = (rng.random((n, n)) > 0.985).astype(np.float32)[..., None]
    col = col * tint * (0.96 + 0.06 * tile_fbm(n, 16, 3, rng)[..., None]) * (1 - 0.18 * speck)
    gx, gy = xx % cell, yy % cell
    grout = ((gx < 3) | (gy < 3)).astype(np.float32)
    col = col * (1 - grout[..., None]) + C("#a39d90") * grout[..., None]
    save(col, "school_floor.jpg")
    save(normal_from_height(1 - grout * 0.8 + 0.02 * tile_fbm(n, 64, 2, rng), 8), "school_floor_normal.jpg")
    rough = 0.28 + 0.4 * grout + 0.08 * tile_fbm(n, 32, 2, rng)
    save(np.repeat(rough[..., None], 3, -1), "school_floor_rough.jpg")


def wood(n=1024, name="school_wood.jpg", base="#b07a46"):
    rng = np.random.default_rng(5)
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
    warp = tile_fbm(n, 4, 3, rng) * 18
    rings = np.sin((yy / n * 2 * np.pi * 14) + warp) * 0.5 + 0.5
    grain = tile_fbm(n, 128, 2, rng)
    k = (0.78 + 0.16 * rings + 0.1 * grain)[..., None]
    col = C(base) * k
    planks = ((xx // (n / 4)) % 2)[..., None]
    col *= 0.96 + 0.06 * planks
    seam = ((xx % (n / 4)) < 3)[..., None]
    col = col * (1 - 0.35 * seam)
    save(col, name)


def chalkboard(w=2048, h=768):
    """Green chalkboard with smudges and chalk writing that sets up the story."""
    rng = np.random.default_rng(8)
    img = np.ones((h, w, 3), np.float32) * C("#2e4a3b")
    img *= 0.9 + 0.15 * fbm(w, h, 5, 4, rng)[..., None]
    smudge = fbm(w, h, 3, 4, rng)
    img += (np.clip(smudge - 0.55, 0, 1) * 0.35)[..., None] * C("#cfd8cf")
    f_title = ImageFont.truetype(SERIF, int(130 * SS))
    f_body = ImageFont.truetype(SANS, int(76 * SS))

    def chalk_text(img, xy, text, font, col="#f3f1e6"):
        m = mask(w, h, lambda d, s: d.text((xy[0] * s, xy[1] * s), text, font=font, fill=255))
        rough = np.clip(fbm(w, h, 220, 2, rng) * 1.6 - 0.25, 0, 1)
        return comp(img, m * rough * 0.92, C(col))

    img = chalk_text(img, (90, 60), "SUPERPOWERS 101", f_title)
    img = chalk_text(img, (110, 260), "Rule #1: you can only use it ONCE", f_body)
    img = chalk_text(img, (110, 380), "Use it twice = GONE FOREVER", f_body, "#ffd166")
    img = chalk_text(img, (110, 500), "Quiz on Friday!", f_body, "#9fd3ff")
    # chalk lightning bolt doodle
    pts = [(1720, 330), (1640, 470), (1700, 470), (1650, 620), (1790, 430), (1730, 430), (1790, 330)]
    m = mask(w, h, lambda d, s: d.line([(x * s, y * s) for x, y in pts + pts[:1]], fill=255, width=10 * s))
    img = comp(img, m * 0.85, C("#f3f1e6"))
    save(img, "school_chalkboard.jpg")


def locker(w=256, h=1024):
    """One locker door (the locker bank repeats it); painted metal, vents, handle, number plate."""
    rng = np.random.default_rng(3)
    img = np.ones((h, w, 3), np.float32) * C("#2f6fb5")
    img *= 0.93 + 0.1 * fbm(w, h, 4, 3, rng)[..., None]
    edge = mask(w, h, lambda d, s: d.rectangle([6 * s, 6 * s, (w - 6) * s, (h - 6) * s], outline=255, width=6 * s), 1)
    img = img * (1 - 0.35 * edge[..., None])
    for k in range(6):
        y = 60 + k * 26
        img = comp(img, mask(w, h, lambda d, s, y=y: d.rounded_rectangle([50 * s, y * s, (w - 50) * s, (y + 12) * s], 5 * s, fill=255)), C("#173a63"))
    img = comp(img, mask(w, h, lambda d, s: d.rounded_rectangle([(w - 70) * s, 470 * s, (w - 40) * s, 600 * s], 8 * s, fill=255)), C("#c9ccd4"))
    img = comp(img, mask(w, h, lambda d, s: d.rectangle([90 * s, 260 * s, 166 * s, 300 * s], fill=255)), C("#e8e3d3"))
    save(img, "school_locker.jpg")


def cork(w=1024, h=512):
    rng = np.random.default_rng(11)
    img = np.ones((h, w, 3), np.float32) * C("#b98a5a")
    img *= 0.82 + 0.3 * fbm(w, h, 64, 3, rng)[..., None]
    papers = [(80, 60, 300, 330, "#fff7a8"), (360, 90, 560, 380, "#ffffff"), (620, 50, 840, 300, "#bfe3ff"),
              (870, 120, 990, 420, "#ffc8d8"), (150, 360, 420, 480, "#d9f7c8")]
    for (x0, y0, x1, y1, col) in papers:
        sh = mask(w, h, lambda d, s, a=(x0, y0, x1, y1): d.rectangle([(a[0] + 6) * s, (a[1] + 8) * s, (a[2] + 6) * s, (a[3] + 8) * s], fill=255), 4)
        img = img * (1 - 0.35 * sh[..., None])
        img = comp(img, mask(w, h, lambda d, s, a=(x0, y0, x1, y1): d.rectangle([a[0] * s, a[1] * s, a[2] * s, a[3] * s], fill=255)), C(col))
        for k in range(int((y1 - y0 - 50) / 28)):  # scribbled lines
            yy = y0 + 40 + k * 28
            img = comp(img, mask(w, h, lambda d, s, yy=yy, a=(x0, x1): d.line([((a[0] + 20) * s, yy * s), ((a[1] - 30) * s, yy * s)], fill=255, width=4 * s)), C("#8a8f9c"))
        img = comp(img, mask(w, h, lambda d, s, a=(x0, y0, x1): d.ellipse([((a[0] + a[2]) / 2 - 10) * s, (a[1] + 4) * s, ((a[0] + a[2]) / 2 + 10) * s, (a[1] + 24) * s], fill=255)), C("#d33f49"))
    save(img, "school_cork.jpg")


def clock(n=512):
    img = Image.new("RGB", (n * SS, n * SS), (40, 40, 44))
    d = ImageDraw.Draw(img)
    S = n * SS
    d.ellipse([S * 0.04, S * 0.04, S * 0.96, S * 0.96], fill=(248, 247, 242))
    f = ImageFont.truetype(SANS, int(S * 0.09))
    for h in range(1, 13):
        a = math.radians(h * 30 - 90)
        d.text((S / 2 + math.cos(a) * S * 0.36, S / 2 + math.sin(a) * S * 0.36), str(h), font=f, anchor="mm", fill=(30, 30, 34))
    for ang, L, wdt in ((math.radians(10 * 30 - 90 + 5), 0.24, 0.03), (math.radians(10 * 6 - 90), 0.34, 0.02)):  # 10:10
        d.line([S / 2, S / 2, S / 2 + math.cos(ang) * S * L, S / 2 + math.sin(ang) * S * L], fill=(30, 30, 34), width=int(S * wdt))
    d.ellipse([S * 0.48, S * 0.48, S * 0.52, S * 0.52], fill=(200, 40, 40))
    img.resize((n, n), Image.LANCZOS).save(os.path.join(OUT, "school_clock.jpg"), quality=92)
    print("  wrote school_clock.jpg")


def banner(w=2048, h=320, text="BIYAHE ACADEMY"):
    img = Image.new("RGB", (w * SS, h * SS), (196, 40, 52))
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, w * SS, 22 * SS], fill=(255, 210, 63))
    d.rectangle([0, (h - 22) * SS, w * SS, h * SS], fill=(255, 210, 63))
    f = ImageFont.truetype(SERIF, int(h * 0.55 * SS))
    d.text((w * SS / 2, h * SS / 2 + 6 * SS), text, font=f, anchor="mm", fill=(255, 255, 255), stroke_width=6 * SS, stroke_fill=(120, 20, 30))
    img.resize((w, h), Image.LANCZOS).save(os.path.join(OUT, "school_banner.jpg"), quality=92)
    print("  wrote school_banner.jpg")


def poster(w=512, h=720):
    img = Image.new("RGB", (w * SS, h * SS), (255, 214, 64))
    d = ImageDraw.Draw(img)
    S = SS
    d.rectangle([14 * S, 14 * S, (w - 14) * S, (h - 14) * S], outline=(30, 30, 34), width=10 * S)
    d.ellipse([140 * S, 90 * S, 372 * S, 322 * S], outline=(214, 40, 52), width=22 * S)
    bolt = [(276, 120), (206, 226), (250, 226), (222, 300), (306, 190), (262, 190), (296, 120)]
    d.polygon([(x * S, y * S) for x, y in bolt], fill=(30, 30, 34))
    d.line([(172 * S, 290 * S), (340 * S, 122 * S)], fill=(214, 40, 52), width=22 * S)
    f = ImageFont.truetype(SANS, 62 * S)
    for i, line in enumerate(["NO POWERS", "IN THE", "HALLWAY!"]):
        d.text((w * S / 2, (420 + i * 78) * S), line, font=f, anchor="mm", fill=(30, 30, 34))
    img.resize((w, h), Image.LANCZOS).save(os.path.join(OUT, "school_poster.jpg"), quality=92)
    print("  wrote school_poster.jpg")


def ceiling(n=512, tiles=4):
    rng = np.random.default_rng(2)
    img = np.ones((n, n, 3), np.float32) * C("#f1efe8")
    img *= 0.94 + 0.08 * tile_fbm(n, 64, 2, rng)[..., None]
    pits = (rng.random((n, n)) > 0.97)[..., None]
    img *= 1 - 0.12 * pits
    yy, xx = np.mgrid[0:n, 0:n]
    cell = n // tiles
    grid = (((xx % cell) < 5) | ((yy % cell) < 5))[..., None]
    img = img * (1 - grid) + C("#d9d6ce") * grid
    save(img, "school_ceiling.jpg")


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    floor_tiles(); wood(); chalkboard(); locker(); cork(); clock(); banner(); poster(); ceiling()
