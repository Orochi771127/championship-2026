"""Bakes the golden egg of the phoenix's special (UL31, move 542) into the pixel part pack `phoenix-egg`.

    python scripts/vfx/specials/bake_phoenix_egg.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  ash               the heap of ashes with embers in it: falls together (3), glows (2), blown away (3)
  egg               the golden egg: rises out of the ash (3), beats (2), cracks (3), its upper half thrown off (3)
  wings             two wings of light out of the egg, as wide as two houses: folded (2), rising (2), spread (2), going out to
                    feathers (5); the pivot is where they join
  ray               holy light from above on the foe, a tall flame of gold (6), hollow after two
  halo              a ring of light with plumes on it (6)
  feather-r, -g     a red and a golden feather, rocking (6 each); ember (4); shell (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, ease, near_line, rgb, tongue

INK, WINE, RED, FLAME, ORANGE = rgb('34101a', '9c1a22', 'e02f26', 'ff6a2a', 'ff9a30')
BRONZE, GOLD, SUN, CREAM, WHITE = rgb('b86a18', 'ffb92e', 'ffe07a', 'fff2c8', 'ffffff')
SOOT, GREY, DUST = rgb('3a3038', '6a5a5e', 'a08c88')


def ash(i):
    c, rng = Canvas(), random.Random(7)
    size = (0.5, 0.8, 1, 1, 1, 0.9, 0.66, 0.36)[i]
    x, y = (XX - OX) / size, (YY - OY) / size
    edge = 3 * np.sin(XX * 0.23) + 2 * np.sin(XX * 0.61 + 1)
    for w, h, tone in ((66, 32, SOOT), (58, 27, GREY), (38, 19, DUST)):
        c.put((np.abs(x) < w) & (y < 4) & (-y < h * np.sqrt(np.clip(1 - (x / w) ** 2, 0, 1)) + edge * 0.7), tone)
    for n in range(9):
        px, py = OX + rng.uniform(-50, 50) * size, OY - rng.uniform(1, 20) * size
        lit = (n + i) % 3
        c.dot(px, py, 5, lambda X, Y: np.hypot((X - px) / 4, (Y - py) / 2.2) < 1, (RED, ORANGE, SUN)[lit])
    if i > 4:
        c.on &= shards((i - 4) / 4, 13, 3)
    c.ink(INK)
    return c


def egg(i):
    c = Canvas()
    up = (26, 58, 82, 84, 84, 84, 84, 84, 84, 84, 84)[i]
    size = (0.6, 0.86, 1, 1, 1.05, 1.02, 1.04, 1.06, 1, 1, 1)[i]
    x, y = (XX - OX) / size, (YY - OY + up * 0.64) / size
    # An egg: narrower above.
    half = 37 * np.sqrt(np.clip(1 - (y / 52) ** 2, 0, 1)) * (1 + 0.16 * y / 52)
    on = (np.abs(x) < half) & (np.abs(y) < 52)
    zig = -4 + 9 * np.abs((x / 11) % 2 - 1)
    lit = i in (4, 6, 7)
    c.put(on, BRONZE)
    c.put(on & (np.hypot((x + 3) / 0.76, y + 3) < 48), GOLD)
    c.put(on & (np.hypot((x + 9) / 0.7, y + 9) < 36), SUN if not lit else CREAM)
    c.put(on & (np.hypot((x + 14) / 0.6, y + 18) < 15), CREAM if not lit else WHITE)
    for y0 in (-20, 20):  # a band of flames painted on it
        wave = y - y0 - 5 * np.sin(x * 0.28)
        c.put(on & (np.abs(wave) < 3.2), RED)
        c.put(on & (np.abs(wave) < 1.2), ORANGE)
    for k in (-1, 0, 1):
        c.put(on & (np.abs(x - k * 19) / 6 + np.abs(y) / 11 < 1), RED)
        c.put(on & (np.abs(x - k * 19) / 3.4 + np.abs(y) / 6.6 < 1), SUN)
    if i >= 5:
        reach = (0.45, 0.8, 1, 1, 1, 1)[i - 5]
        crack = on & (np.abs(y - zig) < (1.4, 2, 3)[min(i - 5, 2)]) & (np.abs(x) < 40 * reach)
        c.put(on & (np.abs(y - zig) < 4.4) & (np.abs(x) < 38 * reach), INK)
        c.put(crack, WHITE)
        for px, s in ((-14, 1), (12, -1)):
            line = on & (np.abs(x - px - s * 4 * np.sin(y * 0.4)) < 1.4) & (y > zig) & (y < zig + 26 * reach)
            c.put(line, WHITE)
    if i >= 8:
        c.on &= y > zig - 1
        glow = (np.abs(x) < half * 0.92) & (y > zig - 10) & (y < zig)
        c.put(glow, SUN)
        c.put(glow & (np.abs(x) < 20), WHITE)
        c.on &= shards((i - 8) / 3.2, 19, 6) if i > 8 else True
    c.on &= YY < OY + 3
    c.ink(INK)
    return c


def wing(c, s, lift, span, gone, rng):
    """One wing: a bowed arm that rises and reaches out, and three rows of quills that hang from it, the longest at its tip."""
    def arm(t):  # t from the shoulder to the tip
        x = 8 + 86 * span * t
        y = -lift * math.sin(math.pi * min(1, t * 0.74)) ** 0.9
        return OX + s * x, OY + y

    for count, long, wide, start, tones in ((12, 112, 11.5, 0.0, (WINE, RED, FLAME, ORANGE)), (11, 74, 10.5, 0.04, (RED, FLAME, GOLD)), (10, 42, 9, 0.06, (BRONZE, GOLD, CREAM))):
        for k in range(count):
            t = start + (1 - start) * k / (count - 1)
            if gone and rng.random() < gone * 0.8:
                continue
            x, y = arm(t)
            # Down at the shoulder, outwards and up at the tip.
            deg = 100 - 118 * t ** 1.25 * (0.35 + 0.65 * span)
            h = math.radians(deg) if s > 0 else math.pi - math.radians(deg)
            size = long * (0.5 + 0.5 * t ** 0.8) * (0.62 + 0.38 * span)
            out = 46 * gone
            tongue(c, x + math.cos(h) * out, y + math.sin(h) * out + 34 * gone * gone, h, size * (1 - 0.5 * gone), wide * (1 - 0.45 * gone), -s * 13, tones)
    if gone < 0.3:
        spots = [arm(k / 16) for k in range(17)]
        for w, tone in ((8, BRONZE), (6, GOLD), (2.6, CREAM)):
            for k in range(16):
                near_line(c, *spots[k], *spots[k + 1], w * (1 - 0.6 * k / 16), tone)


def wings(i):
    c = Canvas()
    lift, span = ((44, 0.26), (74, 0.42), (96, 0.66), (92, 0.88), (78, 1), (70, 1.02))[i] if i < 6 else (68, 1.02)
    gone = max(0, i - 5) / 5.4
    for s in (-1, 1):
        wing(c, s, lift, span, gone, random.Random(5))
    c.ink(INK)
    if not c.on.any():
        c.dot(OX, OY, 4, lambda X, Y: np.hypot(X - OX, Y - OY) < 3, GOLD)
    return c


def light(i):
    c = Canvas()
    if i < 2:
        w = (16, 34)[i]
        up = OY - YY
        for share, tone in ((1, GOLD), (0.8, SUN)):
            c.put(np.hypot((XX - OX) / (w * 1.8 * share), (YY - OY) / (w * 0.72 * share)) < 1, tone)
        for share, tone in ((1, ORANGE), (0.82, GOLD), (0.62, SUN), (0.4, WHITE)):
            c.put((np.abs(XX - OX) < w * share * (1 - np.clip(up / 206, 0, 1) ** 2.6)) & (up > -8 * share) & (up < 206), tone)
    else:
        t = (i - 1) / 4.7
        rng = random.Random(4)
        for s in (-1, 1):
            for k in range(4):
                x = OX + s * (36 + 46 * ease(t) + k * 11)
                tongue(c, x, OY + 6 - 74 * t * t, -math.pi / 2 + s * 0.06 * k, (186 - 34 * k) * (1 - 0.55 * t) * rng.uniform(0.86, 1.06), 10 * (1 - 0.6 * t), s * 6, (FLAME, GOLD, CREAM))
    c.ink(BRONZE)
    return c


def halo(i):
    c = Canvas()
    r = 34 + 74 * ease(i / 5)
    d = np.hypot(XX - OX, YY - OY)
    w = (9, 8, 6.4, 5, 3.4, 1.8)[i]
    for k in range(16):
        a = k / 16 * math.tau
        tongue(c, OX + math.cos(a) * r, OY + math.sin(a) * r, a, (22, 36, 40, 34, 24, 13)[i] * (1 if k % 2 else 0.66), 8 * (1 - i / 8), 4, (RED, ORANGE, SUN) if k % 2 else (BRONZE, GOLD, CREAM))
    c.put(np.abs(d - r) < w, GOLD)
    c.put(np.abs(d - r) < w * 0.6, CREAM)
    c.ink(INK)
    return c


def bit(kind, i):
    c = Canvas()
    if kind < 2:
        a = math.radians((20, 0, -22, -36, -18, 6)[i]) + math.pi * kind
        tongue(c, OX - math.cos(a) * 13, OY - math.sin(a) * 13, a, 27, (6, 6.6, 5.4, 3.6, 5.4, 6.4)[i], (5, 0, -5, -7, -4, 1)[i], ((WINE, RED, ORANGE), (BRONZE, GOLD, CREAM))[kind])
        c.ink(INK)
    elif kind == 2:
        r = (5, 4.4, 3.4, 2.2)[i]
        for share, tone in ((1, FLAME), (0.66, SUN)):
            c.put(np.abs(XX - OX) + np.abs(YY - OY) * 0.8 < r * share * 1.3, tone)
    else:
        a = i * 0.9
        c.poly([(OX + math.cos(a + b) * r, OY + math.sin(a + b) * r) for b, r in ((0, 13), (1.1, 6), (2.2, 11), (3.6, 7), (4.9, 9))], BRONZE)
        c.poly([(OX + math.cos(a + b) * r, OY + math.sin(a + b) * r) for b, r in ((0, 11), (1.1, 5), (2.2, 9), (3.6, 4))], SUN)
        c.ink(INK)
    return c


def main():
    counts = {'ash': (ash, 8), 'egg': (egg, 11), 'wings': (wings, 11), 'ray': (light, 6), 'halo': (halo, 6)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bake('phoenix-egg', {**clips, 'feather-r': [(bit, 0, i) for i in range(6)], 'feather-g': [(bit, 1, i) for i in range(6)], 'ember': [(bit, 2, i) for i in range(4)], 'shell': [(bit, 3, i) for i in range(4)]})


if __name__ == '__main__':
    main()
