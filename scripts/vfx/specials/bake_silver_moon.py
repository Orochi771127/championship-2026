"""Bakes the silver moon of the wolf count's special (UL32, move 547) into the pixel part pack `silver-moon`.

    python scripts/vfx/specials/bake_silver_moon.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  moon              a thin silver crescent as high as a house with a golden rose window in it: comes (4), stands (2),
                    is cut in three (1), its pieces fall (5); 12
  shade             the count's own drawings as shades of moonlight: runs (1), strikes (1), each fading (3 more); 8
  slash             three cuts of a claw, thin after two pictures (7)
  veil              moonlight on the floor: opens (3), lies there (1), goes out (3); 7
  glint, sliver     lights and slivers of the moon (4 each)
"""
import math
import os

import numpy as np
from PIL import Image

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, rgb

INK, NIGHT, NAVY, STEEL, SKY = rgb('0c1020', '1a2240', '2c3f7a', '6f86b8', '49b4f2')
SILVER, PALE, WHITE, GOLD, SUN = rgb('b7c6e4', 'e2ebfb', 'ffffff', 'd9a441', 'ffe09a')


def moon(i):
    c = Canvas()
    size = (0.5, 0.78, 0.94, 1)[i] if i < 4 else 1
    R, cx, cy = 98 * size, OX, OY - 104
    x, y = XX - cx, YY - cy
    out, hole = np.hypot(x, y), np.hypot(x - 34 * size, y + 8 * size)
    on = (out <= R) & (hole > 80 * size)
    c.put(on, SILVER)
    c.put(on & (out > R - 5), PALE)
    c.put(on & (hole < 86 * size), STEEL)
    c.put(on & (np.hypot(x + 4, y + 5) <= R * 0.94) & (np.hypot(x - 24 * size, y + 4) > 86 * size), PALE)
    for px, py, q in ((-72, -10, 9), (-64, 34, 6), (-40, 66, 8), (-58, -46, 6), (-80, 12, 4)):
        c.put(on & (np.hypot(x - px * size, y - py * size) <= q * size), STEEL)
        c.put(on & (np.hypot(x - px * size - 1.5, y - py * size - 1.5) <= (q - 2) * size), SILVER)
    if i > 1:  # a rose window in the hollow of the crescent
        wx, wy = cx + 34 * size, cy - 8 * size
        far = np.hypot(XX - wx, YY - wy)
        for k in range(8):
            a = k * math.pi / 4 + 0.2
            near_line(c, wx + math.cos(a) * 20, wy + math.sin(a) * 20, wx + math.cos(a) * 76, wy + math.sin(a) * 76, 1.9, GOLD)
            px, py = wx + math.cos(a + math.pi / 8) * 62, wy + math.sin(a + math.pi / 8) * 62
            c.dot(px, py, 8, lambda X, Y: np.abs(X - px) + np.abs(Y - py) <= 7, SKY)
            c.dot(px, py, 8, lambda X, Y: np.abs(X - px) + np.abs(Y - py) <= 3, WHITE)
        for q, w in ((20, 2.4), (48, 1.7), (77, 2.8)):
            c.put(np.abs(far - q) < w, GOLD)
            c.put(np.abs(far - q) < w * 0.45, SUN)
    if i == 5:
        c.put(on & (np.abs(x + y * 0.5 + 60) < 6), WHITE)
    if i >= 6:  # three cuts right through it
        for k in (-1, 0, 1):
            c.on &= np.abs(x * 0.5 + y * 0.87 - k * 42) > (2.4 if i == 6 else 4)
    if i > 6:
        c.on &= shards((i - 6) * 0.19, 26, 3)
    c.ink(INK)
    return c


def drawing(name):
    """One of the count's own action drawings, from the folder they were made in (SPECIAL_DRAWINGS)."""
    path = f"{os.environ['SPECIAL_DRAWINGS']}/UL32/px/{name}.png"
    return np.array(Image.open(path).convert('RGBA'))


def shade(i):
    c, a = Canvas(), drawing('p3' if i < 4 else 'p5')
    gone = i % 4
    h, w = a.shape[:2]
    scale = min(1, 150 / h, 200 / w)
    if scale < 1:
        a = np.array(Image.fromarray(a).resize((round(w * scale), round(h * scale)), Image.NEAREST))
        h, w = a.shape[:2]
    lum = np.zeros(XX.shape)
    solid = np.zeros(XX.shape, bool)
    y0, x0 = OY - h, OX - w // 2
    solid[y0:y0 + h, x0:x0 + w] = a[..., 3] > 127
    lum[y0:y0 + h, x0:x0 + w] = a[..., :3].astype(float) @ [0.3, 0.59, 0.11]
    c.put(solid, NAVY)
    c.put(solid & (lum > 70), STEEL)
    c.put(solid & (lum > 130), SILVER)
    c.put(solid & (lum > 200), WHITE)
    edge = solid & ~(np.roll(solid, 1, 1) & np.roll(solid, -1, 1) & np.roll(solid, 1, 0) & np.roll(solid, -1, 0))
    c.put(edge, SKY)
    if gone:  # it goes into strips of moonlight from its tail
        c.on &= (np.sin(YY * 0.55 + 0.6 * np.sin(XX * 0.1)) > -1 + gone * 0.55) & ((XX - x0) < w * (1.08 - 0.17 * gone) + 8 * np.sin(YY * 0.4))
    return c


def slash(i):
    c = Canvas()
    long, wide = (64, 98, 104, 108, 111, 113, 115)[i], (11, 12, 7, 4.6, 3, 2, 1.1)[i]
    a = math.radians(62)
    for k in (-1, 0, 1):
        x, y = XX - OX - k * 32, YY - OY + k * 6
        u, v = x * math.cos(a) + y * math.sin(a), -x * math.sin(a) + y * math.cos(a)
        v = v - (u / long) ** 2 * 16 + 6
        q = np.clip(1 - (u / long) ** 2, 0, 1)
        gap = np.ones_like(q, bool) if i < 3 else np.sin(u * 0.12 + k + i) > -0.86 + 0.4 * (i - 3)
        for share, tone in ((1, NAVY), (0.74, SKY), (0.5, PALE), (0.26, WHITE)):
            c.put((np.abs(u) < long) & (np.abs(v) < wide * q * share) & gap, tone)
    return c


def veil(i):
    c = Canvas()
    x, y = XX - OX, (YY - OY) / 0.44
    r = np.hypot(x, y)
    R = 96 * (0.4, 0.76, 0.96, 1, 1, 1, 1)[i]
    c.put(np.abs(r - R) < 4, STEEL)
    c.put(np.abs(r - R) < 1.7, WHITE)
    inner = (r < R - 9) & (np.hypot(x - R * 0.3, y + R * 0.06) > R * 0.74)
    c.put(inner, NAVY)
    c.put(inner & (r > R - 15), SILVER)
    for k in range(12):
        a = k * math.pi / 6
        px, py = OX + math.cos(a) * R, OY + math.sin(a) * R * 0.44
        c.dot(px, py, 8, lambda X, Y: np.abs(X - px) + np.abs(Y - py) * 1.6 <= (7 if k % 3 == 0 else 4), GOLD if k % 3 == 0 else PALE)
    if i > 3:
        c.on &= shards((i - 3) * 0.27, 18, 8)
    return c


def glint(i):
    c, r = Canvas(), (5, 8, 5.4, 2.6)[i]
    x, y = np.abs(XX - OX), np.abs(YY - OY)
    c.put(np.minimum(x * 4 + y, x + y * 4) <= r * 1.6, SKY)
    c.put(np.minimum(x * 6 + y, x + y * 6) <= r * 1.2, WHITE)
    return c


def sliver(i):
    c, a = Canvas(), i * 0.8 + 0.3
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
    c.poly([p(-11, 2), p(-3, -6), p(11, -2), p(2, 6)], SILVER)
    c.poly([p(-11, 2), p(-3, -6), p(8, -2), p(-2, 0)], WHITE)
    c.ink(INK)
    return c


def main():
    counts = {'moon': (moon, 12), 'shade': (shade, 8), 'slash': (slash, 7), 'veil': (veil, 7), 'glint': (glint, 4), 'sliver': (sliver, 4)}
    bake('silver-moon', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
