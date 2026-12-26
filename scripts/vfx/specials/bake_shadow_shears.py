"""Bakes the two pincers of shadow of the dark dragon's special (AW07, move 334) into the pixel part pack `shadow-shears`.

    python scripts/vfx/specials/bake_shadow_shears.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  left, right       a giant black pincer with a golden edge and red teeth, behind the foe; it stands on the floor 90 below the
                    pivot: grows out of the shadow (3), wide open (1), comes closer step by step (4), trembles (1), snaps (1), shut
                    and hot (1), shut (1), to pieces (3); 15 each
  shade             the shadow on the floor: spreads (4), lives (3), shrinks (3); 10
  gash              the bite, two rows of teeth of light (2)
  burst             the blow: black and red points, hollow (7)
  shard, wisp       splinters and flames of shadow (4 and 5)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, ease, grown, rgb, tongue

INK, BLACK, NIGHT, PLUM, VIOLET, LILAC = rgb('0c0812', '1c1426', '2e2042', '4c3470', '7450a4', 'b08cd8')
UMBER, BRONZE, OCHRE, GOLD, CREAM = rgb('4a2c18', '94622a', 'd09844', 'f8c868', 'fff0b8')
WINE, BLOOD, RED, CORAL, WHITE = rgb('580c20', '9c1830', 'e02840', 'ff7468', 'fff2ec')
FLOOR = OY + 90
#        grows          wide  closer                 trembles snap shut
OPEN = (31, 31, 31, 31, 27, 22, 17, 13, 14.5, 4, 0, 0, 0, 0, 0)
OUT = (0.3, 0.62, 0.9, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1)
P = np.array(((4, 14), (-80, -62), (-66, -206), (86, -226)), float)


def curve(t):
    k = np.array((1 - t) ** 3), 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3
    at = sum(P[i] * k[i] for i in range(4))
    d = 3 * (1 - t) ** 2 * (P[1] - P[0]) + 6 * t * (1 - t) * (P[2] - P[1]) + 3 * t * t * (P[3] - P[2])
    d = d / np.hypot(*d)
    return at, d, np.array((-d[1], d[0]))  # the last: towards the foe


def pincer(m, i):
    c, turn = Canvas(), math.radians(OPEN[i])
    hot, down = i == 10, (1 - OUT[i]) * 250
    wide = lambda t: 31 * math.sin(math.pi * (0.24 + 0.76 * t)) ** 0.85 + 0.2
    def on(p):
        x, y = p
        x, y = x * math.cos(turn) + y * math.sin(turn), -x * math.sin(turn) + y * math.cos(turn)
        return OX + m * x, FLOOR + y + down
    steps = [k / 44 for k in range(45)]
    def strip(lo, hi, tone, t0=0.0, t1=1.0, grow=0.0):
        a, b = [], []
        for t in steps:
            if t0 <= t <= t1:
                at, _, n = curve(t)
                w = wide(t)
                a.append(on(at + n * (w * lo - grow)))
                b.append(on(at + n * (w * hi + grow)))
        c.poly(a + b[::-1], tone)
    # Golden barbs on its back.
    for t, long in ((0.2, 26), (0.36, 32), (0.52, 30), (0.67, 22)):
        at, d, n = curve(t)
        w = wide(t)
        for grow, tone in ((2.4, INK), (0, BRONZE), (-3, GOLD if m > 0 else OCHRE)):
            c.poly([on(at - n * w * .7 - d * (13 + grow)), on(at - n * (w + long + grow * 1.6) + d * (19 + grow)), on(at - n * w * .7 + d * (12 + grow))], tone)
    # Red teeth on the inner side, each a hook; the longest in the middle.
    for k, t in enumerate((0.2, 0.33, 0.46, 0.58, 0.69, 0.79, 0.88)):
        at, d, n = curve(t)
        w, long = wide(t), (18, 28, 34, 33, 28, 22, 15)[k]
        tones = ((2.2, INK), (0, WINE), (-2.4, RED), (-5, CORAL)) if not hot else ((2.2, WINE), (0, RED), (-2.4, CORAL), (-4.4, WHITE))
        for grow, tone in tones:
            half = 11 * (long / 34) ** 0.5 + grow
            if half > 1:
                c.poly([on(at + n * w * .6 - d * half), on(at + n * (w + long * .6) - d * (half * .7 + 3)), on(at + n * (w + long + grow) - d * 9), on(at + n * (w + long * .5) + d * half * .42), on(at + n * w * .6 + d * half)], tone)
    # The body: ink, golden edges, black with a purple shine on the side of the light.
    strip(-1, 1, INK, grow=2.6)
    lit = -1 if m > 0 else 1  # which side looks up to the left: the back of the left one
    strip(-1, 1, BRONZE if not hot else GOLD)
    strip(-1, -0.86, (GOLD if m > 0 else OCHRE) if not hot else WHITE)
    strip(0.86, 1, (OCHRE if m > 0 else GOLD) if not hot else WHITE)
    strip(-0.74, 0.74, INK, 0, 0.97)
    strip(-0.68, 0.68, BLACK if not hot else WINE, 0, 0.96)
    lane = lambda a, b: (a, b) if lit < 0 else (-b, -a)
    strip(*lane(-0.62, 0.2), NIGHT if not hot else BLOOD, 0, 0.94)
    strip(*lane(-0.56, -0.12), PLUM if not hot else RED, 0.02, 0.9)
    strip(*lane(-0.5, -0.32), VIOLET if not hot else CORAL, 0.12, 0.8)
    strip(*lane(-0.46, -0.4), LILAC if not hot else WHITE, 0.3, 0.66)
    for k in range(9):  # joints of its shell
        t = 0.12 + k * 0.085
        at, d, n = curve(t)
        w = wide(t)
        q = lambda s, e: on(at + n * w * s + d * (e + 6 * s * s))
        c.poly([q(-.7, 0), q(0, 0), q(.7, 0), q(.7, 1.8), q(0, 1.8), q(-.7, 1.8)], INK if not hot else BLOOD)
    for t, r in ((0.16, 1), (0.5, 0.7)):  # golden crescents, like those on its body
        at, d, n = curve(t)
        x, y = on(at)
        for rad, tone in ((17, INK), (14.6, OCHRE), (13, GOLD)):
            c.put((np.hypot(XX - x, YY - y) < rad * r) & (np.hypot(XX - x - 5 * r, YY - y - 5 * r) > (rad * .72) * r if tone is not INK else True) & (YY < FLOOR), tone)
        c.put((np.hypot(XX - x - 5 * r, YY - y - 5 * r) < 9 * r), PLUM if not hot else CORAL)
    c.on &= YY < FLOOR - 1 + 2 * np.sin(XX * 0.4)
    c.on &= (YY < FLOOR - 12) | (np.abs(XX - on(curve(0.06)[0])[0]) < 62)
    if i > 11:
        c.on &= shards((i - 11) * 0.25, 24, 6 + m)
    c.ink(INK if not hot else WINE)
    return c


def shade(i):
    c = Canvas()
    grow, gone = (0.3, 0.58, 0.84, 1, 1, 1, 1, 0.86, 0.6, 0.3)[i], i > 6
    x, y = XX - OX, (YY - OY) / 0.36
    a, r = np.arctan2(y, x), np.hypot(x, y) / (188 * grow)
    # Long points run out of it like claws.
    edge = 0.72 + 0.26 * np.abs(((a * 11 / math.tau + 0.12 * np.sin(a * 3 + i)) % 1) * 2 - 1) ** 1.6 + 0.03 * np.sin(a * 7 + i * 1.6)
    for share, tone in ((1, VIOLET), (0.965, PLUM), (0.9, NIGHT), (0.8, BLACK), (0.62, INK)):
        c.put(r < edge * share, tone)
    swirl = np.abs((np.log(np.clip(r, 0.05, 2)) * 1.7 + a * 3 / math.tau - i * 0.22) % 1 - 0.5)
    c.put((r < edge * 0.74) & (r > 0.2) & (swirl < 0.055), PLUM)
    c.put((r < edge * 0.6) & (r > 0.24) & (swirl < 0.022), VIOLET)
    if gone:
        c.on &= shards((i - 6) * 0.16, 26, 3)
    c.ink(INK)
    return c


def gash(i):
    """Teeth of light from both sides."""
    c = Canvas()
    for m in (-1, 1):
        for k in range(5):
            y = OY - 58 + k * 29
            tip, root, half = (24, 34)[i] + 5 * abs(k - 2), (86, 74)[i], (7, 4)[i]
            for grow, tone in ((2.4, WINE), (0, RED), (-2.6, WHITE)):
                c.poly([(OX + m * root, y - 10 - half - grow), (OX + m * (tip - grow), y + 5), (OX + m * root, y - 10 + half + grow)], tone)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(7)
    r = (54, 84, 90, 99, 108, 115, 121)[i]
    n = 26
    for k in range(n):
        a = k / n * math.tau + rng.uniform(-0.09, 0.09)
        side = abs(math.cos(a)) ** 1.5  # it bursts to both sides more than up and down
        start = r * (0.24 if i < 2 else 0.5 + 0.07 * i)
        long = r * (0.36 + 0.5 * side + rng.uniform(0, 0.2)) * (1 if i < 4 else 0.62)
        tones = (WINE, RED, CORAL) if k % 3 == 0 else (BRONZE, GOLD, CREAM) if k % 6 == 1 else (BLACK, PLUM, VIOLET)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.92, a, long, (21, 20, 14, 11, 8, 6, 4)[i], 9 * (1 if k % 2 else -1), tones)
    if i < 2:
        a = np.arctan2(YY - OY, XX - OX)
        q = np.hypot(XX - OX, (YY - OY) / 0.92) / (1 + 0.16 * np.abs(((a * 13 / math.tau) % 1) * 2 - 1))
        for share, tone in ((0.76, BLOOD), (0.64, RED), (0.5, CORAL), (0.36, WHITE)):
            c.put(q < r * share, tone)
    c.ink(INK)
    return c


def shard(i):
    c, a = Canvas(), i * 1.1 + 0.4
    p = lambda b, r: (OX + math.cos(a + b) * r, OY + math.sin(a + b) * r)
    dark, light, edge = ((BLACK, PLUM, GOLD), (WINE, RED, CORAL), (NIGHT, VIOLET, OCHRE), (BRONZE, GOLD, CREAM))[i]
    c.poly([p(0, 13), p(1.7, 7), p(3.1, 9), p(4.5, 7)], dark)
    c.poly([p(0, 11), p(3.1, 7), p(4.5, 6)], light)
    c.poly([p(0, 13), p(1.7, 7), p(1.4, 4)], edge)
    c.ink(INK)
    return c


def wisp(i):
    c = Canvas()
    for s, tall in ((-9, .6), (9, .7), (0, 1)):
        tongue(c, OX + s, OY + 14, -math.pi / 2 + s * .03, (22, 36, 44, 36, 20)[i] * tall, (10, 13, 12, 8, 4)[i], (9, -9, 10, -10, 7)[i], (BLACK, PLUM, VIOLET) if i < 4 else (NIGHT, PLUM, PLUM))
    c.ink(INK)
    return c


def main():
    counts = {'shade': (shade, 10), 'gash': (gash, 2), 'burst': (burst, 7), 'shard': (shard, 4), 'wisp': (wisp, 5)}
    bake('shadow-shears', {'left': [(pincer, 1, i) for i in range(15)], 'right': [(pincer, -1, i) for i in range(15)], **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
