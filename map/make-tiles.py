"""Cuts the two public-domain Earth images into map tiles.

Usage: python3 make-tiles.py NATURAL_EARTH.tif BLUE_MARBLE.jpg WATER_MASK.png OUT_DIR
  Water is saved partly see-through, so the theme colors the sea and the land keeps its real colors.
  Natural Earth II (NE2_50M_SR_W.tif): naturalearthdata.com, public domain -> terrain/
  Blue Marble (NASA), public domain -> satellite/, with Natural Earth's finer relief added
"""
import os, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageFilter

Image.MAX_IMAGE_PIXELS = None
SIZE, MAX_ZOOM = 512, 4
WATER_ALPHA = 0.5
WORLD = SIZE * 2 ** MAX_ZOOM


def to_mercator(img):
    """Plate carree -> square web mercator, WORLD x WORLD."""
    w = img.resize((WORLD, img.height), Image.LANCZOS) if img.width != WORLD else img
    a = np.asarray(w, dtype=np.float32)
    y = (np.arange(WORLD) + 0.5) / WORLD
    lat = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * y))))
    row = np.clip((90 - lat) / 180 * a.shape[0] - 0.5, 0, a.shape[0] - 1.001)
    i = row.astype(int)
    f = (row - i)[:, None, None].astype(np.float32)
    return Image.fromarray((a[i] * (1 - f) + a[i + 1] * f).clip(0, 255).astype(np.uint8))


def satellite(blue, relief):
    blue = blue.resize((WORLD, WORLD // 2), Image.BICUBIC)
    grey = relief.resize((WORLD, WORLD // 2), Image.LANCZOS).convert('L')
    detail = np.asarray(grey, np.float32) - np.asarray(grey.filter(ImageFilter.GaussianBlur(5)), np.float32)
    a = np.asarray(blue, np.float32)
    a = 255 * (a / 255) ** 0.82  # the original is very dark on a phone
    return Image.fromarray((a * (1 + detail[..., None] / 110)).clip(0, 255).astype(np.uint8))


def with_water(img, mask):
    water = np.asarray(mask.resize(img.size, Image.BICUBIC), np.float32) / 255
    alpha = Image.fromarray((255 * (1 - water * (1 - WATER_ALPHA))).clip(0, 255).astype(np.uint8))
    img = img.copy()
    img.putalpha(alpha)
    return img


def cut(job):
    path, out = job
    img = Image.open(path)
    for z in range(MAX_ZOOM, -1, -1):
        n = 2 ** z
        level = img if z == MAX_ZOOM else img.resize((SIZE * n, SIZE * n), Image.LANCZOS)
        for x in range(n):
            os.makedirs(f'{out}/{z}/{x}', exist_ok=True)
            for y in range(n):
                box = (x * SIZE, y * SIZE, (x + 1) * SIZE, (y + 1) * SIZE)
                level.crop(box).save(f'{out}/{z}/{x}/{y}.webp', quality=72, method=4)


if __name__ == '__main__':
    relief, blue, out = Image.open(sys.argv[1]).convert('RGB'), Image.open(sys.argv[2]).convert('RGB'), sys.argv[4]
    mask = Image.open(sys.argv[3]).convert('L')
    os.makedirs(out, exist_ok=True)
    jobs = []
    for name, img in (('terrain', relief), ('satellite', satellite(blue, relief))):
        tmp = f'{out}/{name}.tmp.png'
        to_mercator(with_water(img, mask)).save(tmp, compress_level=1)
        jobs.append((tmp, f'{out}/{name}'))
    with ProcessPoolExecutor() as pool:
        list(pool.map(cut, jobs))
    for tmp, _ in jobs:
        os.remove(tmp)
