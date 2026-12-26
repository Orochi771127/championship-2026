"""Bakes the cross of the red eagle's special (UL10, move 496) into the pixel part pack `wing-cross`.

    python scripts/vfx/specials/bake_wing_cross.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  mark              four golden corners that close in on the foe (6)
  fall, sweep       a bar of light cut from above, and one from the side: cut (3), standing (2); a wing's feathers along it
  cross             both, with a jewel where they meet: standing (2), opening outwards into four arms (6), hollow
  plume-r, -w       a red and a white feather, rocking (6 each)
  glint             golden sparks (4)
"""
import math
import random

import numpy as np

from pixel_kit import OX, OY, XX, YY, Canvas, bake, ease, ray, rgb, tongue

INK, NAVY, WINE, RED, SCARLET = rgb('1a1424', '24254a', '7a1420', 'b81e2c', 'e23c3c')
BRONZE, GOLD, SUN, WHITE = rgb('b06a1c', 'f2b632', 'ffe48a', 'fffdf2')


def mark(i):
    c = Canvas()
    r = (96, 82, 70, 62, 58, 58)[i]
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = OX + sx * r, OY + sy * r
            for w, tone in ((7, BRONZE), (4.6, GOLD), (2, SUN)):
                c.poly([(x + sx * w, y + sy * w), (x - sx * 34, y + sy * w * 0.5), (x - sx * 34, y - sy * w * 0.5), (x - sx * w, y - sy * w), (x - sx * w * 0.5, y - sy * 34), (x + sx * w * 0.5, y - sy * 34)], tone)
    if i == 5:
        ray(c, OX, OY, 0, 0, 26, 0.12, (GOLD, WHITE))
        for k in range(4):
            ray(c, OX, OY, k * math.pi / 2, 2, 20, 0.2, (GOLD, WHITE))
    c.ink(INK)
    return c


def bar(c, up, p, q, wide, flying):
    """One arm of light from p to q along the axis (px from the middle), feathers off its trailing side."""
    rng = random.Random(3 if up else 8)
    span = q - p
    for n in range(int(abs(span) // 17)):
        s = p + (n + 0.6) * 17 * np.sign(span)
        for side in (-1, 1):
            x, y = (OX + side * wide * 0.4, OY + s) if up else (OX + s, OY + side * wide * 0.4)
            head = (-math.pi / 2 if up else math.pi) + side * (0.62 if up else -0.62)
            long = (34 + 14 * rng.random()) * (0.6 + 0.4 * flying)
            tongue(c, x, y, head, long, 8, 0, (WINE, RED, SCARLET) if n % 2 else (BRONZE, GOLD, SUN))
    along, across = (YY - OY, XX - OX) if up else (XX - OX, YY - OY)
    t = np.clip((along - p) / (span or 1), 0, 1)
    k = np.minimum(1, np.minimum(t * 7, (1 - t) * 5)) ** 0.7
    on = (along >= min(p, q)) & (along <= max(p, q))
    for w, tone in ((1, BRONZE), (0.8, GOLD), (0.55, SUN), (0.32, WHITE)):
        c.put(on & (np.abs(across) < wide * w * k), tone)


def cut(up, i):
    c = Canvas()
    reach = 104
    if i < 3:
        q = (-30, 50, reach)[i]
        bar(c, up, -reach, q, (9, 13, 15)[i], 1)
    else:
        bar(c, up, -reach, reach, (12, 10)[i - 3], 0.4)
    c.ink(INK)
    return c


def cross(i):
    c = Canvas()
    if i < 2:
        bar(c, False, 104, -104, (17, 14)[i], 0.7)
        bar(c, True, -104, 104, (17, 14)[i], 0.7)
        for r, tone in (((30, 25)[i], INK), ((27, 22)[i], GOLD), ((22, 17)[i], RED), ((16, 11)[i], SCARLET), ((7, 5)[i], WHITE)):
            c.poly([(OX, OY - r), (OX + r, OY), (OX, OY + r), (OX - r, OY)], tone)
    else:
        t = (i - 1) / 6.4
        gap = 26 + 58 * ease(t)
        long = 84 * (1 - 0.68 * t)
        for k in range(4):
            a = k * math.pi / 2
            ux, uy = round(math.cos(a)), round(math.sin(a))
            for m, tone in ((1, BRONZE), (0.8, GOLD), (0.56, SUN), (0.32, WHITE)):
                w = 21 * (1 - 0.66 * t) * m
                tip, tail = gap + long * (0.5 + 0.5 * m), gap + 9 * (1 - m)
                mid = gap + long * 0.34
                c.poly([(OX + ux * tip, OY + uy * tip), (OX + ux * mid - uy * w, OY + uy * mid + ux * w), (OX + ux * tail, OY + uy * tail), (OX + ux * mid + uy * w, OY + uy * mid - ux * w)], tone)
            for side in (-1, 1):  # two feathers swept off each arm
                x, y = OX + ux * (gap + long * 0.2) - uy * side * 12, OY + uy * (gap + long * 0.2) + ux * side * 12
                tongue(c, x, y, a + side * 0.7, 48 * (1 - 0.6 * t), 9 * (1 - 0.5 * t), side * 5, (WINE, RED, SCARLET))
    c.ink(INK)
    return c


def plume(kind, i):
    c = Canvas()
    a = math.radians((20, 0, -22, -36, -18, 6)[i]) + (0 if kind == 0 else math.pi)
    tongue(c, OX - math.cos(a) * 12, OY - math.sin(a) * 12, a, 25, (5.6, 6.2, 5, 3.4, 5, 6)[i], (4, 0, -4, -6, -3, 1)[i], (WINE, RED, SCARLET) if kind == 0 else (NAVY, SUN, WHITE))
    c.ink(INK)
    return c


def glint(i):
    c = Canvas()
    for k in range(4):
        ray(c, OX, OY, k * math.pi / 2 + i * 0.12, (0, 1, 3, 5)[i], (13, 11, 9, 8)[i], (0.5, 0.42, 0.3, 0.2)[i], (GOLD, WHITE))
    c.ink(BRONZE)
    return c


def main():
    clips = {'mark': [(mark, i) for i in range(6)], 'fall': [(cut, True, i) for i in range(5)], 'sweep': [(cut, False, i) for i in range(5)], 'cross': [(cross, i) for i in range(8)]}
    clips.update({'plume-r': [(plume, 0, i) for i in range(6)], 'plume-w': [(plume, 1, i) for i in range(6)], 'glint': [(glint, i) for i in range(4)]})
    bake('wing-cross', clips)


if __name__ == '__main__':
    main()
