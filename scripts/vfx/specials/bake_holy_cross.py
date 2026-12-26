"""Bakes the cross and the shells of the rabbit's special (UL16, move 509) into the pixel part pack `holy-cross`.

    python scripts/vfx/specials/bake_holy_cross.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  cross             a cross of gold and green glass as high as a house, a ring round its middle, small wings: drawn in light (4),
                    whole (3), lit (2), goes to pieces (5); 14. Its middle at the pivot
  shell             a round of light with two wings, points right, its nose at the pivot (4)
  muzzle            the flash at the cannon (4)
  mark              the sight on the foe: a ring and four hooks (4)
  burst             light in the shape of a cross, hollow after two pictures (7)
  feather, spark    feathers (6) and sparks (4)
"""
import math

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, ray, rgb

INK, FOREST, GREEN, MINT = rgb('14241f', '1d6a4c', '34b878', '9cf4c4')
BRONZE, GOLD, SUN, PALE, WHITE = rgb('8f6018', 'e8ae34', 'ffe078', 'fffad8', 'ffffff')
BLUE, SKY, PEARL = rgb('2e6ee0', '8cd8ff', 'dce8f4')


def feather(c, x, y, a, long, wide, tones):
    ux, uy = math.cos(a), math.sin(a)
    P = lambda k, s: (x + ux * k - uy * s, y + uy * k + ux * s)
    c.poly([P(-1, -wide * 0.6), P(long * 0.7, -wide), P(long, 0), P(long * 0.6, wide), P(-1, wide * 0.6)], INK)
    c.poly([P(0, -wide * 0.4), P(long * 0.68, -wide * 0.7), P(long - 3, 0), P(long * 0.58, wide * 0.7), P(0, wide * 0.4)], tones[0])
    c.poly([P(0, 0), P(long - 3, 0), P(long * 0.58, wide * 0.7), P(0, wide * 0.4)], tones[1])


def arm(c, a, long, wide, tones):
    """One arm from the middle: it widens to a split end."""
    ux, uy = math.cos(a), math.sin(a)
    P = lambda k, s: (OX + ux * k - uy * s, OY + uy * k + ux * s)
    for grow, tone in ((5, tones[0]), (2, tones[1])):
        c.poly([P(0, -wide * 0.6 - grow), P(long * 0.66, -wide * 0.7 - grow), P(long + grow, -wide * 1.7 - grow), P(long - 8 + grow, 0), P(long + grow, wide * 1.7 + grow), P(long * 0.66, wide * 0.7 + grow), P(0, wide * 0.6 + grow)], tone)
    c.poly([P(0, -wide * 0.6), P(long * 0.66, -wide * 0.7), P(long - 3, -wide * 1.45), P(long - 12, 0), P(long - 3, wide * 1.45), P(long * 0.66, wide * 0.7), P(0, wide * 0.6)], tones[2])
    c.poly([P(8, -wide * 0.3), P(long * 0.64, -wide * 0.42), P(long * 0.74, 0), P(long * 0.64, wide * 0.42), P(8, wide * 0.3)], tones[3])
    c.poly([P(8, -wide * 0.3), P(long * 0.64, -wide * 0.42), P(long * 0.7, 0), P(8, 0)], tones[4])


def cross(i):
    c = Canvas()
    grow = (0.3, 0.62, 0.88, 1)[min(i, 3)]
    lit = i in (7, 8)
    if i < 3:
        tones = (SUN, PALE, WHITE, PALE, WHITE)
    else:
        tones = (BRONZE, SUN if lit else GOLD, SUN if not lit else PALE, GREEN if not lit else MINT, MINT if not lit else WHITE)
    if i > 1:
        for s in (-1, 1):
            for k in range(5):
                a = math.radians(-56 + k * 20)
                a = a if s > 0 else math.pi - a
                feather(c, OX + math.cos(a) * 34, OY + math.sin(a) * 34, a, (58 - k * 4) * grow, 9, (WHITE, PEARL))
    for a, long in ((math.pi / 2, 108), (0, 72), (math.pi, 72), (-math.pi / 2, 82)):
        arm(c, a, long * grow, 14, tones)
    r = np.hypot(XX - OX, YY - OY)
    R = 44 * grow
    c.put(np.abs(r - R) < 6.4, BRONZE if i > 2 else SUN)
    c.put(np.abs(r - R) < 4.4, (PALE if lit else GOLD) if i > 2 else PALE)
    c.put((np.abs(r - R) < 4.4) & (YY < OY - 8), SUN if i > 2 else WHITE)
    c.put(r < 20 * grow, BRONZE if i > 2 else SUN)
    c.put(r < 17 * grow, SKY if lit else BLUE)
    c.put((r < 17 * grow) & (np.abs(XX - OX) + np.abs(YY - OY) < 15 * grow), WHITE if lit else SKY)
    if lit:
        c.put(np.abs(r - R - 13 - 4 * (i - 7)) < 1.6, PALE)
    if i > 8:
        c.on &= shards((i - 8) * 0.19, 23, 5)
    if i > 2:
        c.ink(INK)
    return c


def shell(i):
    c = Canvas()
    P = lambda u, v: (OX - u, OY + v)
    for s in (-1, 1):
        for k in range(4):
            a = math.pi - s * (0.36 + k * 0.24 + 0.09 * math.sin(i * 1.6))
            feather(c, *P(30 + k * 3, s * 9), a, 52 - k * 9, 7, (WHITE, PEARL))
    for v in (-9, 0, 9):
        near_line(c, *P(40, v), *P(76 + 12 * ((i + v) % 3), v * 1.3), 4, MINT if v else SUN)
        near_line(c, *P(40, v), *P(64, v * 1.2), 2, WHITE)
    c.poly([P(0, 0), P(16, -15), P(46, -17), P(46, 17), P(16, 15)], BRONZE)
    c.poly([P(3, 0), P(17, -12), P(43, -14), P(43, 14), P(17, 12)], GOLD)
    c.poly([P(3, 0), P(17, -12), P(43, -14), P(43, -3)], SUN)
    c.poly([P(24, -13), P(33, -14), P(33, 14), P(24, 13)], GREEN)
    c.poly([P(24, -13), P(33, -14), P(33, -3), P(24, -3)], MINT)
    c.poly([P(4, 0), P(14, -7), P(20, -4), P(16, 0)], WHITE)
    c.ink(INK)
    return c


def muzzle(i):
    c = Canvas()
    long = (46, 70, 54, 28)[i]
    for a, share in ((0, 1), (0.6, 0.6), (-0.6, 0.6), (1.4, 0.34), (-1.4, 0.34)):
        u, v = long * share, 13 * share + 4
        P = lambda k, s: (OX + math.cos(a) * k - math.sin(a) * s, OY + math.sin(a) * k + math.cos(a) * s)
        c.poly([P(0, -v), P(u, 0), P(0, v)], GOLD)
        c.poly([P(0, -v * 0.6), P(u * 0.8, 0), P(0, v * 0.6)], PALE)
    r = np.hypot(XX - OX, YY - OY)
    R = (18, 22, 24, 26)[i]
    c.put((r < R) & (r > (0, 6, 15, 23)[i]), SUN)
    c.put((r < R * 0.7) & (r > (0, 6, 15, 23)[i]), WHITE)
    return c


def mark(i):
    c = Canvas()
    R = (66, 54, 48, 46)[i]
    r, a = np.hypot(XX - OX, YY - OY), np.degrees(np.arctan2(YY - OY, XX - OX))
    c.put((np.abs(r - R) < 4) & (np.abs(((a + i * 12) % 90) - 45) > 12), FOREST)
    c.put((np.abs(r - R) < 2.4) & (np.abs(((a + i * 12) % 90) - 45) > 12), SUN if i < 3 else WHITE)
    for k in range(4):
        ray(c, OX, OY, k * math.pi / 2, R - 14, R + 16, 0.2, (GOLD, PALE))
    return c


def burst(i):
    c = Canvas()
    r1 = (42, 62, 74, 83, 90, 95, 98)[i]
    thick = (42, 62, 24, 15, 9, 5, 2.4)[i]
    long = (60, 116, 122, 108, 84, 52, 24)[i]
    for k in range(4):
        ray(c, OX, OY, k * math.pi / 2, r1 * 0.9 if i > 1 else 0, r1 + long * (0.8 if k % 2 == 0 else 1), 0.13, (GOLD, WHITE))
        if i < 5:
            ray(c, OX, OY, k * math.pi / 2 + math.pi / 4, r1 - 5, r1 + long * 0.3, 0.14, (GREEN, MINT))
    r, a = np.hypot(XX - OX, YY - OY), np.arctan2(YY - OY, XX - OX)
    on = (r <= r1) & (r > r1 - thick)
    if i > 3:
        on &= np.sin(a * 7 + i) > -0.9 + 0.4 * (i - 3)
    for share, tone in ((1, GREEN), (0.76, MINT), (0.5, SUN), (0.26, WHITE)):
        c.put(on & (r > r1 - thick * share), tone)
    if i < 2:
        c.put(r <= r1 * 0.76, PALE)
        c.put(r <= r1 * 0.56, WHITE)
    c.on &= (np.abs(XX - OX) < 210) & (np.abs(YY - OY) < 210)
    return c


def plume(i):
    c = Canvas()
    a = -0.8 + i * 0.36
    feather(c, OX - math.cos(a) * 16, OY - math.sin(a) * 16, a, 32, (7, 5.4, 3.4, 5.4, 7, 4.2)[i], (WHITE, PEARL if i % 2 else MINT))
    return c


def spark(i):
    c, r = Canvas(), (5, 7.4, 5, 2.4)[i]
    x, y = np.abs(XX - OX), np.abs(YY - OY)
    c.put(np.minimum(x * 4 + y, x + y * 4) <= r * 1.6, GOLD if i % 2 else MINT)
    c.put(np.minimum(x * 6 + y, x + y * 6) <= r * 1.2, WHITE)
    return c


def main():
    counts = {'cross': (cross, 14), 'shell': (shell, 4), 'muzzle': (muzzle, 4), 'mark': (mark, 4), 'burst': (burst, 7), 'feather': (plume, 6), 'spark': (spark, 4)}
    bake('holy-cross', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
