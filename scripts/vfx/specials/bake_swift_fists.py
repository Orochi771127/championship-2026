"""Bakes the fist of 疾拳 (pb-170) and the wind of 旋風疾轉 (pb-222), two 3v3 moves, into the pixel part pack `swift-fists`.

    python scripts/vfx/specials/bake_swift_fists.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  mach-fist         a gauntlet flies to the right in a cone of torn air; 4, pivot at its knuckles
  mach-hit          the same gauntlet stands in the blow while the air is pressed out round it, then it thins out; 7, pivot at the contact
  gale-rear         bands of wind behind a turning body; 6, pivot in the middle of the body
  gale-front        the same bands in front of it; 6
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, ray, rgb, tongue

INK, RUST, COPPER, AMBER, GOLD, CREAM, WHITE = rgb('2c140a', '7a3214', 'b85a1c', 'e88c24', 'ffc24a', 'ffe9a8', 'ffffff')
STORM, STEEL, MIST = rgb('28406a', '7ba0cc', 'd4e8f8')
DEEP, TEAL, MINT, PALE = rgb('0d3c46', '1f8a8c', '5fd0bc', 'c0f6e6')


def gauntlet(c, x, y, size=1.0):
    """A closed hand seen from the side, its knuckles at (x, y), the cuff behind."""
    p = lambda rows: [(x + a * size, y + b * size) for a, b in rows]
    c.poly(p([(-92, -24), (-58, -21), (-58, 23), (-92, 26)]), RUST)
    c.poly(p([(-90, -22), (-60, -19), (-60, 4), (-90, 4)]), COPPER)
    c.poly(p([(-90, -20), (-60, -17), (-60, -8), (-90, -9)]), GOLD)
    for a in (-84, -68):
        c.poly(p([(a - 5, -29), (a + 5, -29), (a + 5, 30), (a - 5, 30)]), INK)
        c.poly(p([(a - 3, -27), (a + 3, -27), (a + 3, 28), (a - 3, 28)]), AMBER)
        c.poly(p([(a - 3, -27), (a + 3, -27), (a + 3, -12), (a - 3, -12)]), CREAM)
    c.poly(p([(-60, -26), (-40, -36), (-14, -36), (-14, 34), (-42, 34), (-60, 24)]), RUST)
    c.poly(p([(-58, -24), (-39, -33), (-14, -33), (-14, 12), (-58, 12)]), COPPER)
    c.poly(p([(-56, -22), (-38, -31), (-14, -31), (-14, -6), (-54, -8)]), AMBER)
    c.poly(p([(-52, -21), (-37, -29), (-16, -29), (-16, -20), (-50, -17)]), CREAM)
    for k in range(4):  # the four fingers, one over the other
        yy = y + (-27 + k * 17.5) * size
        for w, tone in ((10.4, INK), (8.6, RUST), (7.6, COPPER)):
            near_line(c, x - 24 * size, yy, x - (10 + (k in (0, 3)) * 3) * size, yy, w * size, tone)
        near_line(c, x - 24 * size, yy - 2 * size, x - (11 + (k in (0, 3)) * 3) * size, yy - 2 * size, 5 * size, AMBER)
        near_line(c, x - 20 * size, yy - 4 * size, x - (12 + (k in (0, 3)) * 3) * size, yy - 4 * size, 2.2 * size, CREAM)
    for w, tone in ((9.6, INK), (7.8, COPPER), (5, AMBER)):  # the thumb lies across them
        near_line(c, x - 48 * size, y + 14 * size, x - 26 * size, y + 6 * size, w * size, tone)
    near_line(c, x - 44 * size, y + 10 * size, x - 30 * size, y + 4 * size, 2 * size, CREAM)


def flying(i):
    c, rng = Canvas(), random.Random(4 + i)
    for tone, share in ((STORM, 1), (STEEL, 0.74), (MIST, 0.42)):  # torn air behind it
        r = random.Random(4 + i)
        for k in range(9):
            v = (k - 4) / 4
            tongue(c, OX - 46 - 16 * abs(v), OY + v * 40, math.pi + v * 0.12, r.uniform(74, 142) * (1 - 0.32 * abs(v)) * (0.6 + 0.4 * share), 9.5 * share, r.uniform(-7, 7), (tone,))
    gauntlet(c, OX, OY)
    a, d = np.arctan2(YY - OY, XX - OX + 62), np.hypot(XX - OX + 62, (YY - OY) * 0.92)
    for lo, hi, tone in ((80, 88, STEEL), (81, 86, WHITE)):  # the air it pushes on
        c.put((np.abs(a) < 0.72 - 0.05 * (i % 2)) & (d + 26 * a * a > lo + i % 2 * 2) & (d + 26 * a * a < hi + i % 2 * 2), tone)
    for _ in range(6):
        x, y = OX - rng.uniform(40, 150), OY + rng.uniform(-52, 52)
        near_line(c, x, y, x - rng.uniform(12, 34), y, 1.5, WHITE)
    c.ink(INK)
    return c


def landing(i):
    c, rng = Canvas(), random.Random(6)
    r = (46, 82, 106, 118, 126, 131, 134)[i]
    thin = (1, 1, 0.8, 0.58, 0.38, 0.22, 0.12)[i]
    for k in range(13):  # what goes on past the foe
        b = (k - 6) * 0.23 + rng.uniform(-0.06, 0.06)
        ray(c, OX, OY, b, r * (0.2, 0.2, 0.34, 0.54, 0.7, 0.82, 0.9)[i], r * rng.uniform(0.78, 1.14), 0.105 * thin, (COPPER, GOLD) if k % 2 else (AMBER, CREAM))
    for n in range(2):  # rings of pressed air stand across the way
        far, tall = -8 + n * 24 + i * 9, r * (0.8 - 0.22 * n)
        e = np.hypot((XX - OX - far) / 0.3, YY - OY)
        w = 13 * thin
        c.put(np.abs(e - tall) < w, STEEL)
        c.put(np.abs(e - tall) < w * 0.55, WHITE)
    if i < 6:
        squeeze = (0.92, 1.06, 1.08, 1.04, 1.02, 1)[i]
        hand = Canvas()
        gauntlet(hand, OX + (4, 10, 10, 6, 2, 0)[i], OY, squeeze)
        if i > 3:
            hand.on &= shards((i - 3) * 0.36, 11, 3)
        c.put(hand.on, INK)
        c.rgb[hand.on] = hand.rgb[hand.on]
    if i < 3:
        disc(c, OX + 8, OY, (24, 16, 8)[i], ((1, CREAM), (0.7, WHITE)))
    for k in range(12):
        b, e = rng.uniform(-1.9, 1.9), r * rng.uniform(0.6, 1.2)
        disc(c, OX + math.cos(b) * e, OY + math.sin(b) * e, rng.uniform(1.8, 4) * (1 - i * 0.1), ((1, AMBER), (0.6, WHITE)))
    c.ink(INK)
    return c


BANDS = ((-62, 46, 9), (-38, 74, 12), (-10, 92, 14), (18, 78, 12), (40, 48, 9))


def gale(i, front):
    c, turn = Canvas(), i / 6 * math.tau / 2
    for n, (up, r, thick) in enumerate(BANDS if front else BANDS[::-1]):
        n = n if front else 4 - n
        tilt = 0.1 * math.sin(n * 1.7)
        x, y = XX - OX, YY - OY - up - tilt * (XX - OX)
        a, d = np.arctan2(y / 0.32, x), np.hypot(x, y / 0.32)
        q = np.mod((a - turn * (1 if n % 2 else 1) - n * 1.3) / math.tau * 2, 1)  # two streaks a band, thin at the tail
        w = thick * np.sin(np.clip(q, 0, 1) ** 1.6 * math.pi * 0.9) * (0.6 + 0.4 * np.abs(np.sin(a)))
        half = (np.sin(a) > -0.05) if front else (np.sin(a) < 0.05)
        gap = np.abs(y / 0.32 - np.sin(a) * r) * 0.32 + np.abs(d - r) * 0.18
        on = half & (q > 0.1) & (np.abs(d - r) < r * 0.4)
        for share, tone in (((1.25, DEEP), (1, TEAL), (0.72, MINT), (0.44, PALE), (0.2, WHITE)) if front else ((1.2, DEEP), (0.95, TEAL), (0.5, MINT))):
            c.put(on & (gap < w * share * 0.7), tone)
    rng = random.Random(2)
    if front:
        for k in range(12):
            b, h = turn * 2 + k * 0.9 + rng.uniform(0, 1), rng.uniform(-70, 50)
            r = rng.uniform(80, 112)
            x, y = OX + math.cos(b) * r, OY + h + math.sin(b) * r * 0.3
            near_line(c, x, y, x - math.sin(b) * 9, y + math.cos(b) * 3, 1.7, PALE)
    return c


if __name__ == '__main__':
    bake('swift-fists', {
        'mach-fist': [(flying, i) for i in range(4)], 'mach-hit': [(landing, i) for i in range(7)],
        'gale-rear': [(gale, i, False) for i in range(6)], 'gale-front': [(gale, i, True) for i in range(6)],
    })
