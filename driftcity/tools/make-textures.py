#!/usr/bin/env python3
"""DRIFT CITY: makes web/assets/textures/ from Poly Haven photo textures (CC0, free for any use, polyhaven.com).
Usage (from driftcity/):  python3 tools/make-textures.py <folder for the downloads>      needs Pillow and numpy
Each photo is evened out (so its repeats do not show), toned to the game's colours, shrunk and saved as WebP."""
import os, sys, urllib.request
import numpy as np
from PIL import Image, ImageFilter
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'assets', 'textures')
src = sys.argv[1]; os.makedirs(src, exist_ok=True); os.makedirs(OUT, exist_ok=True)
def get(name, kind='diff'):
    p = os.path.join(src, f'{name}_{kind}.jpg')
    if not os.path.exists(p):
        q = urllib.request.Request(f'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/{name}/{name}_{kind}_1k.jpg', headers={'User-Agent': 'texture-fetch'})
        open(p, 'wb').write(urllib.request.urlopen(q, timeout=60).read())
    return Image.open(p).convert('RGB')
def even(im, keep=0.35):
    """takes out most of the large light and dark blotches (wrapping round, so it still tiles)"""
    a = np.asarray(im, float); h, w, _ = a.shape
    big = Image.fromarray(np.tile(a, (3, 3, 1)).astype('uint8')).resize((w // 4 * 3, h // 4 * 3)).filter(ImageFilter.GaussianBlur(w / 4 / 7))
    b = np.asarray(big.crop((w // 4, h // 4, w // 2, h // 2)).resize((w, h), Image.BICUBIC), float)
    m = a.mean((0, 1)); return a * (keep + (1 - keep) * m / np.maximum(b, 8))
def tone(a, target, contrast=1.0, grey=0.0):
    if grey: g = a.mean(2, keepdims=True); a = a * (1 - grey) + g * grey
    m = a.mean((0, 1)); return np.clip((a / m - 1) * contrast * np.array(target) + np.array(target), 0, 255)
def save(a, name, size, q=72):
    p = os.path.join(OUT, name + '.webp'); Image.fromarray(np.uint8(a)).resize((size, size), Image.LANCZOS).save(p, quality=q, method=6); print(name, size, os.path.getsize(p) // 1024, 'KB')
save(tone(even(get('asphalt_04')), (78, 79, 83), 1.25, 0.9), 'asphalt', 768)
save(np.asarray(get('asphalt_04', 'nor_gl'), float), 'asphalt-normal', 512, 80)
save(tone(even(get('brick_wall_006')), (122, 74, 60), 0.9), 'brick', 768)
save(tone(even(get('painted_plaster_wall')), (128, 128, 128), 1.5, 1), 'plaster', 512)      # grey: laid over any wall colour
save(tone(even(get('concrete_wall_008')), (128, 128, 128), 1.5, 1), 'concrete', 512)
save(tone(even(get('concrete_pavement')), (128, 125, 120), 1.35, 0.75), 'pavement', 512)
save(tone(even(get('hexagonal_concrete_paving')), (172, 160, 142), 0.9, 0.2), 'paving', 512)
save(tone(even(get('white_plaster_02')), (157, 154, 148), 1.1, 0.7), 'rough', 384)
save(tone(even(get('leafy_grass')), (74, 104, 48), 1.0, 0.35), 'grass', 512, 66)
