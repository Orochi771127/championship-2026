"""Bakes the torn sky of the feathered dragon's special (UL15, move 575) into the pixel part pack `sky-rift`.

    python scripts/vfx/specials/bake_sky_rift.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  rift              a cut in the air that opens like an eye on a blue sky with clouds: the cut (2), opens (4), stands, its
                    clouds drift (3), shuts (4); 13
  blade             a crescent of blue wind as high as a house, edge down: whole (2), goes to pieces (5); 7
  cut               the line it leaves in the floor (6)
  gust              wind thrown to both sides, open in the middle (7)
  feather, puff     feathers (6) and small clouds (5)
"""
import math

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, NAVY, BLUE, SKY, PALE, WHITE = rgb('0b1433', '1c3a86', '2f74dc', '62bcf6', 'c9eeff', 'ffffff')
BRONZE, GOLD, SUN = rgb('946018', 'ecb23c', 'ffe890')


def rift(i):
    c = Canvas()
    open_ = (0.02, 0.07, 0.3, 0.6, 0.86, 1, 1, 1, 1, 0.8, 0.5, 0.2, 0.05)[i]
    long = (70, 118, 124, 128, 130, 130, 130, 130, 130, 130, 128, 118, 90)[i]
    a = math.radians(-9)
    u = (XX - OX) * math.cos(a) + (YY - OY) * math.sin(a)
    v = -(XX - OX) * math.sin(a) + (YY - OY) * math.cos(a)
    q = np.clip(1 - np.abs(u / long), 0, 1)
    jag = 5 * open_ * (np.abs(((u + 200) / 19) % 2 - 1) - 0.5)  # torn, not cut with scissors
    half = 54 * open_ * q ** 0.62 + jag * (q > 0.06)
    inside = (np.abs(v) <= half) & (q > 0)
    for w, tone in ((9, NAVY), (6.4, GOLD), (3.6, WHITE)):
        c.put((np.abs(v) <= half + w * np.minimum(1, q * 5)) & (q > 0), tone)
    c.put(inside, BLUE)
    c.put(inside & (v > -14 * open_), SKY)
    c.put(inside & (v > 16 * open_), PALE)
    if open_ > 0.25:
        sky = c.on & inside
        k = Canvas()
        shift = (i - 5) * 5
        for x, y, r in ((-70, 8, 13), (-54, 2, 16), (-37, 9, 12), (6, 22, 15), (24, 14, 20), (46, 21, 15), (62, 25, 10), (-14, -19, 9), (-2, -22, 11), (12, -18, 8)):
            disc(k, OX + x + shift, OY + y * open_, r, ((1, PALE), (0.82, WHITE)))
        low = k.on & sky
        c.rgb[low] = k.rgb[low]
        for x, y in ((-26, -24), (66, -12), (40, -28)):  # birds, very far away
            for s in (-1, 1):
                k2 = Canvas()
                near_line(k2, OX + x, OY + y * open_, OX + x + s * 7, OY + y * open_ - 4, 1.1, NAVY)
                c.put(k2.on & sky, NAVY)
    c.ink(INK)
    return c


def blade(i):
    """Pivot = the lowest point of its edge."""
    c = Canvas()
    R = 100
    cx, cy = OX, OY - R
    d1, d2 = np.hypot(XX - cx, YY - cy), np.hypot((XX - cx) / 1.04, YY - cy + 46)
    on = (d1 <= R) & (d2 > 88)
    x = XX - cx
    depth = R - d1
    c.put(on, NAVY)
    for w, tone in ((3, BLUE), (12, SKY)):
        c.put(on & (depth < 46 - w * 0.2) & (depth >= 0) & (d2 > 88 + w), tone)
    c.put(on & (depth < 13), PALE)
    c.put(on & (depth < 7), WHITE)
    for k in range(-4, 5):  # quills of light in it, like a wing
        b = math.pi / 2 - k * 0.24
        x0, y0 = cx + math.cos(b) * (R - 14), cy + math.sin(b) * (R - 14)
        x1, y1 = cx + math.cos(b - k * 0.03) * (R - 40), cy + math.sin(b - k * 0.03) * (R - 40)
        k2 = Canvas()
        near_line(k2, x0, y0, x1, y1, 2.2, BLUE if i == 0 else PALE)
        m = k2.on & on
        c.rgb[m] = k2.rgb[m]
    for s in (-1, 1):  # golden tips
        c.put(on & (s * x > 78), GOLD)
        c.put(on & (s * x > 78) & (depth < 6), SUN)
    if i > 1:
        c.on &= shards((i - 1) * 0.19, 22, 13)
    c.ink(INK)
    return c


def cut(i):
    c = Canvas()
    long, w = (70, 122, 130, 132, 134, 134)[i], (6, 10, 8, 5.6, 3.4, 1.6)[i]
    u = XX - OX
    v = YY - OY - 0.12 * u
    q = np.clip(1 - (u / long) ** 2, 0, 1)
    gap = np.ones_like(q, bool) if i < 3 else np.sin(u * 0.13 + i) > -0.85 + 0.35 * (i - 3)
    for share, tone in ((1.5, NAVY), (1, SKY), (0.5, WHITE)):
        c.put((np.abs(v) < w * q * share) & (np.abs(u) < long) & gap, tone)
    return c


def gust(i):
    c = Canvas()
    out, w = (0.42, 0.7, 0.9, 1.04, 1.16, 1.25, 1.3)[i], (11, 13, 11, 9, 6.6, 4.4, 2.4)[i]
    for s in (-1, 1):
        for row, (lift, long) in enumerate(((-6, 82), (-34, 70), (-60, 50))):
            x = OX + s * (26 + 38 * out + row * 6)
            tongue(c, x, OY + lift * out, (0 if s > 0 else math.pi) - s * (0.12 + 0.24 * row), long * (0.6 + 0.4 * min(1, out)), w * (1 - 0.14 * row), -s * 22, (NAVY, SKY, WHITE))
    if i > 3:
        c.on &= np.sin(XX * 0.12 + YY * 0.05 + i) > -0.9 + 0.36 * (i - 3)
    return c


def feather(i):
    c, a = Canvas(), -0.9 + i * 0.36
    ux, uy = math.cos(a), math.sin(a)
    wide = (7, 5.6, 3.4, 5.6, 7, 4.4)[i]
    P = lambda k, s: (OX + ux * k - uy * s, OY + uy * k + ux * s)
    c.poly([P(-15, 0), P(-6, -wide), P(8, -wide * 0.8), P(17, 0), P(8, wide * 0.8), P(-6, wide)], WHITE)
    c.poly([P(-15, 0), P(-6, wide), P(8, wide * 0.8), P(17, 0)], SKY if i % 2 else PALE)
    c.poly([P(9, -wide * 0.75), P(17, 0), P(9, wide * 0.75)], GOLD)
    near_line(c, *P(-20, 0), *P(10, 0), 0.9, BLUE)
    c.ink(INK)
    return c


def puff(i):
    c, r = Canvas(), (7, 10, 11, 9, 5)[i]
    for x, y, q in ((-0.7, 0.2, 0.7), (0.7, 0.25, 0.65), (0, -0.2, 0.9)):
        disc(c, OX + x * r, OY + y * r, r * q, ((1, PALE), (0.7, WHITE)))
    if i > 2:
        c.on &= shards((i - 2) * 0.28, 9, 4)
    return c


def main():
    counts = {'rift': (rift, 13), 'blade': (blade, 7), 'cut': (cut, 6), 'gust': (gust, 7), 'feather': (feather, 6), 'puff': (puff, 5)}
    bake('sky-rift', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
