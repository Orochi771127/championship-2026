"""Bakes the shell and the pearl of the sea serpent's special (UL07, move 488) into the pixel part pack `tide-pearl`.

    python scripts/vfx/specials/bake_tide_pearl.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  back              the upper half of a giant shell, blue and gold, seen from the front: comes up closed (3), opens (4),
                    stands (1), goes to pieces (5); 13
  front             its lower lip, before the foe: comes up (3), stands (1), goes to pieces (4); 8
  pearl             a pearl as big as a head full of the light of the deep: grows (3), shines (4), gives way (1), breaks (4); 12
  beam              rays from the pearl, turning (4)
  burst             light and water, hollow after two pictures (7)
  wave              a ring of tide on the floor, seen from above (7)
  bubble, drop      bubbles (5) and drops (4)
"""
import math

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, ray, rgb, tongue

INK, DEEP, NAVY, BLUE, SKY, FOAM, WHITE = rgb('081022', '10245a', '1c4494', '2f7fd6', '56c8f4', 'c4f4ff', 'ffffff')
BRONZE, GOLD, SUN = rgb('8c5a18', 'e4a836', 'ffe48c')
ROSE, LILAC, MILK = rgb('e8a8d8', 'b8a8f0', 'fdf0ff')
RIBS = 9


def back(i):
    """A fan of ribs that swings up round the hinge; the pivot is the hinge on the floor."""
    c = Canvas()
    up = (0.2, 0.34, 0.42, 0.52, 0.7, 0.88, 1, 1)[min(i, 7)]
    wide, high = (0.6, 0.86, 1, 1, 1, 1, 1, 1)[min(i, 7)] * 100, 172 * up
    order = sorted(range(RIBS), key=lambda k: -abs(k - (RIBS - 1) / 2))
    for k in order:  # one broad rib after the other, from the outside in
        u = (k - (RIBS - 1) / 2) / ((RIBS - 1) / 2)
        a = -math.pi / 2 + u * 1.12
        tipx, tipy = OX + math.cos(a) * wide * 1.04, OY - 8 + math.sin(a) * high
        half = 17
        for grow, tone in ((2.6, BRONZE), (0, GOLD), (-3, NAVY if k % 2 else DEEP)):
            n = 16
            for q in range(n):
                t = (q + 1) / n
                x, y = OX + (tipx - OX) * t, OY - 8 + (tipy - OY + 8) * t
                r = 4 + half * t + grow
                c.dot(x, y, r + 2, lambda X, Y: np.hypot(X - x, Y - y) <= r, tone)
        for q in range(12):  # mother of pearl: bands of growth
            t = 0.3 + q / 12 * 0.66
            x, y, r = OX + (tipx - OX) * t, OY - 8 + (tipy - OY + 8) * t, (4 + half * t) * 0.5
            tone = (BLUE, SKY, LILAC, ROSE)[q % 4] if up > 0.6 else (BLUE, NAVY)[q % 2]
            c.dot(x - 2, y, r + 2, lambda X, Y: np.hypot(X - x + 2, Y - y) <= r, tone)
        x, y = OX + (tipx - OX) * 1.0, OY - 8 + (tipy - OY + 8)
        c.dot(x - 4, y - 5, 5, lambda X, Y: np.hypot(X - x + 4, Y - y + 5) <= 3.4, SUN)
    c.on &= YY <= OY + 6
    if i > 7:
        c.on &= shards((i - 7) * 0.19, 25, 8)
    c.ink(INK)
    return c


def front(i):
    """Scalloped lip from left to right; the pivot is its middle on the floor."""
    c = Canvas()
    up = (0.4, 0.75, 1, 1)[min(i, 3)]
    for k in sorted(range(RIBS), key=lambda k: abs(k - 4)):
        u = (k - 4) / 4
        x, y, r = OX + u * 96, OY - 15 * u * u * up + 2, (19 - 4 * abs(u)) * (0.6 + 0.4 * up)
        for share, tone in ((1.14, BRONZE), (1, GOLD), (0.8, NAVY if k % 2 else DEEP)):
            c.dot(x, y, r * share + 3, lambda X, Y: (np.hypot(X - x, (Y - y) / 0.92) <= r * share), tone)
        c.dot(x - 4, y - 4, r, lambda X, Y: np.hypot(X - x + 4, Y - y + 5) <= r * 0.4, BLUE)
        c.dot(x - 4, y - 4, r, lambda X, Y: np.hypot(X - x + 5, Y - y + 7) <= r * 0.18, SKY)
    if i > 3:
        c.on &= shards((i - 3) * 0.24, 20, 3)
    c.ink(INK)
    return c


def pearl(i):
    c = Canvas()
    r = (12, 23, 32, 36, 36, 36, 36, 40, 38, 38, 38, 38)[i]
    turn = i * math.pi / 2
    disc(c, OX, OY, r, ((1, LILAC),))
    x, y = XX - OX, YY - OY
    d = np.hypot(x, y)
    c.put((d <= r) & (np.hypot(x + r * 0.16, y + r * 0.18) <= r * 0.86), MILK)
    c.put((d <= r * 0.93) & (np.abs(np.hypot(x + r * 0.1, y + r * 0.1) - r * 0.72) < r * 0.09) & (np.sin(np.arctan2(y, x) * 2 + turn) > 0), SKY)
    c.put((d <= r * 0.8) & (np.abs(np.hypot(x - r * 0.1, y - r * 0.1) - r * 0.5) < r * 0.09) & (np.sin(np.arctan2(y, x) * 2 - turn) > 0.1), ROSE)
    c.put(np.hypot((x + r * 0.36) / 1.3, y + r * 0.42) <= r * 0.2, WHITE)
    c.put(np.hypot(x + r * 0.62, y + r * 0.06) <= r * 0.08, WHITE)
    if i == 7:
        for k in range(6):
            a = k * math.tau / 6 + 0.3
            m = (OX + math.cos(a + 0.3) * r * 0.5, OY + math.sin(a + 0.3) * r * 0.5)
            near_line(c, OX, OY, *m, 1.9, BLUE)
            near_line(c, *m, OX + math.cos(a) * r, OY + math.sin(a) * r, 1.5, BLUE)
    if i > 7:
        c.on &= shards((i - 7) * 0.23, 15, 6)
    c.ink(DEEP)
    return c


def beam(i):
    c = Canvas()
    for k in range(12):
        a = k / 12 * math.tau + i * math.tau / 48
        ray(c, OX, OY, a, 44, 74 + 34 * (k % 2) + 8 * math.sin(i * 1.7 + k), 0.09 if k % 2 else 0.06, (SKY, FOAM))
    return c


def burst(i):
    c = Canvas()
    r1 = (44, 68, 80, 89, 96, 101, 104)[i]
    thick = (44, 68, 24, 15, 9, 5, 2.4)[i]
    n = 18
    for k in range(n):
        if i > 3 and k % 3 == i % 3:
            continue
        a = k / n * math.tau
        tongue(c, OX + math.cos(a) * (r1 - 4), OY + math.sin(a) * (r1 - 4), a, (26, 38, 36, 28, 20, 13, 7)[i] * (1 if k % 2 else 0.6), (12, 13, 11, 9, 7, 5, 3)[i], 10, (NAVY, SKY, FOAM))
    r, a = np.hypot(XX - OX, YY - OY), np.arctan2(YY - OY, XX - OX)
    on = (r <= r1) & (r > r1 - thick)
    if i > 3:
        on &= np.sin(a * 7 + i) > -0.9 + 0.4 * (i - 3)
    for share, tone in ((1, NAVY), (0.76, BLUE), (0.5, SKY), (0.22, WHITE)):
        c.put(on & (r > r1 - thick * share), tone)
    if i < 2:
        c.put(r <= r1 * 0.76, FOAM)
        c.put(r <= r1 * 0.56, WHITE)
    return c


def wave(i):
    c = Canvas()
    R, w = (40, 66, 88, 104, 116, 125, 131)[i], (12, 13, 12, 10, 7, 4.6, 2.4)[i]
    x, y = XX - OX, (YY - OY) / 0.44
    r, a = np.hypot(x, y), np.arctan2(y, x)
    line = R + 4 * np.sin(a * 11 + i)
    gap = np.ones_like(r, bool) if i < 4 else np.sin(a * 8 + i) > -0.8 + 0.4 * (i - 4)
    for share, tone in ((1, NAVY), (0.7, BLUE), (0.4, SKY)):
        c.put((np.abs(r - line) < w * share) & gap, tone)
    c.put((np.abs(r - line - w * 0.6) < w * 0.22) & gap, WHITE)
    return c


def bubble(i):
    c, r = Canvas(), (4, 6.5, 9, 9, 11)[i]
    d = np.hypot(XX - OX, YY - OY)
    if i == 4:
        for k in range(8):
            a = k * math.pi / 4
            near_line(c, OX + math.cos(a) * 7, OY + math.sin(a) * 7, OX + math.cos(a) * 11, OY + math.sin(a) * 11, 1, FOAM)
        return c
    c.put(np.abs(d - r) < 1.3, SKY)
    c.put(np.hypot(XX - OX + r * 0.36, YY - OY + r * 0.4) <= max(1.2, r * 0.22), WHITE)
    return c


def drop(i):
    c, r = Canvas(), (4, 5.4, 4.4, 3)[i]
    c.put(np.hypot(XX - OX, YY - OY) <= r, BLUE)
    c.poly([(OX - r * 0.8, OY - r * 0.4), (OX, OY - r * 2.1), (OX + r * 0.8, OY - r * 0.4)], BLUE)
    c.put(np.hypot(XX - OX + r * 0.2, YY - OY + r * 0.1) <= r * 0.56, SKY)
    c.put(np.hypot(XX - OX + r * 0.3, YY - OY + r * 0.3) <= r * 0.24, WHITE)
    c.ink(DEEP)
    return c


def main():
    counts = {'back': (back, 13), 'front': (front, 8), 'pearl': (pearl, 12), 'beam': (beam, 4), 'burst': (burst, 7), 'wave': (wave, 7), 'bubble': (bubble, 5), 'drop': (drop, 4)}
    bake('tide-pearl', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
