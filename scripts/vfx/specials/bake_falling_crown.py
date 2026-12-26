"""Bakes the crown of the lion king's special (AW31, move 462) into the pixel part pack `falling-crown`.

    python scripts/vfx/specials/bake_falling_crown.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  back, front       a giant open crown of gold with red stones that stands round the foe, its high crest behind it; its floor is 90
                    below the pivot: cold (1), lit by the fires (2), struck (1), cracked (1), glowing in all cracks (1), to pieces
                    (3); 9 each
  sign              a sun of fire on the floor, like the medal on his breast: is drawn (3), burns (2), fades (1); 6
  fire              a flame on one of the points (4)
  rake, swipe       three claws of fire, steep and level: strike (1), whole (1), burn out (3); 5 each
  burst             the first blow, hollow (7)
  chunk, ember      pieces of the crown and sparks (4 and 4)

`POINTS` below: where the flames sit, from the pivot (x, y), from the front on the left round the back to the front on the right.
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, rgb, tongue

INK, UMBER, BRONZE, OCHRE, GOLD, YELLOW, CREAM = rgb('2c0e08', '6a3210', 'a4601a', 'd8942a', 'f8c040', 'ffe272', 'fffad0')
WINE, BLOOD, RED, ORANGE, AMBER, WHITE = rgb('5a0e10', 'a01c16', 'e23a1c', 'fb7a20', 'ffb432', 'fff6cc')
FLOOR, N, FLAT = OY + 90, 9, .36
LOW, BAND = 114, 32


def high(t):
    """How high the point at the angle `t` stands over the band (0 in front, pi at the back)."""
    return 34 + 84 * ((1 - math.cos(t)) / 2) ** 1.4


def on(t, h):
    r = LOW + h * .15 + (5 if h < 8 or 26 < h < 32 else 0)
    return OX + math.sin(t) * r, FLOOR + math.cos(t) * r * FLAT - h * .94


def tip(k):
    t = (k + .5) / N * math.tau
    return on(t, BAND + high(t) + (26 if k == N // 2 else 0))


POINTS = [(round(x - OX), round(y - OY)) for x, y in map(tip, range(N))]


def cracks(size=34, seed=7):
    """How far each pixel is from the nearest crack: the same pieces into which `shards` breaks it."""
    rng = np.random.default_rng(seed)
    cols, rows = int(XX.max() // size) + 3, int(YY.max() // size) + 3
    px, py = rng.random((rows, cols)), rng.random((rows, cols))
    away = sorted_two(np.stack([np.hypot(XX - (ix + px[iy, ix]) * size, YY - (iy + py[iy, ix]) * size) for iy in range(rows) for ix in range(cols)]))
    return away[1] - away[0]


def sorted_two(stack):
    return np.partition(stack, 1, axis=0)[:2]


def crown(front, i):
    c = Canvas()
    glow = (0, 1, 2, 3, 1, 3, 1, 1, 1)[i]
    steps = 60 * N
    order = sorted(range(steps), key=lambda s: math.cos((s + .5) / steps * math.tau))
    for s in order:
        t0, t1 = s / steps * math.tau, (s + 1.3) / steps * math.tau
        t = (t0 + t1) / 2
        face = math.cos(t) > 0  # its outer side is seen; else we look at the inside
        if face != front:
            continue
        k = int(t / math.tau * N) % N
        q = (t / math.tau * N - k - .5) * 2  # -1 to 1 over one point
        nx, nz = (math.sin(t), math.cos(t)) if face else (-math.sin(t), -math.cos(t))
        light = -.62 * nx + .5 * nz + .34
        top = 13 + (high((k + .5) / N * math.tau) + (26 if k == N // 2 else 0) - 13) * (1 - abs(q)) ** 1.35
        base = 1.6 + 2.2 * light + (.5 if glow == 2 else 0)
        tones = (UMBER, BRONZE, OCHRE, GOLD, YELLOW, CREAM) if glow < 3 else (ORANGE, AMBER, YELLOW, YELLOW, CREAM, WHITE)
        shade = lambda v: tones[int(max(0, min(5, v)))]
        side = .75 if (q < 0) == face else -.55  # each point has a ridge
        rows = [(0, 7, base + 1.3), (7, 8.6, -9), (8.6, 25, base - .3), (25, 26.6, -9), (26.6, BAND, base + 1.5), (BAND, BAND + 1.6, -9), (BAND + 1.6, BAND + top, base + side)]
        if abs(q) < .62:  # a sunk field in each point
            rows.append((BAND + 6, BAND + 1.6 + (top - 7) * .8, base + side - 1.1))
        if glow and not face:  # firelight on the inside
            rows.append((BAND + top - 7, BAND + top, base + side + 1.5))
        for lo, hi, v in rows:
            if hi > lo:
                c.poly([on(t0, lo), on(t1, lo), on(t1, hi), on(t0, hi)], INK if v == -9 else shade(v))
    # Stones: one large under each point, a small one between, and one in each point.
    for k in sorted(range(2 * N), key=lambda k: math.cos((k + 1) / (2 * N) * math.tau)):
        t = (k + 1) / (2 * N) * math.tau
        if (math.cos(t) > 1e-6) != front:
            continue
        wide = max(.34, abs(math.cos(t)))
        big = k % 2 == 0
        spots = [(16.8, 9.2 if big else 4.6)]
        if big:
            spots.append((BAND + 13 + high(t) * .16, 6 + high(t) * .035))
        for h, r in spots:
            x, y = on(t, h)
            deep, mid, lit = (BLOOD, RED, AMBER) if big else (BRONZE, YELLOW, WHITE)
            if glow == 3:
                deep, mid, lit = ORANGE, AMBER, WHITE
            for sh, dx, dy, tone in ((1.34, 0, 0, INK), (1.12, 0, 0, GOLD if front or glow > 1 else OCHRE), (.86, 0, 0, INK), (.72, 0, 0, deep), (.5, -.08, -.12, mid), (.2, -.24, -.3, lit)):
                a, b = r * sh * wide * (.86 if h > 20 else 1), r * sh * (1.5 if h > 20 else 1)
                c.put(np.abs((XX - x - dx * r * wide) / a) ** 1.5 + np.abs((YY - y - dy * r) / b) ** 1.5 < 1, tone)
    for k in range(N):  # a knob on each tip
        t = (k + .5) / N * math.tau
        if (math.cos(t) > 0) == front:
            x, y = tip(k)
            r = 6.4 if k != N // 2 else 8.4
            for sh, d, tone in ((1.3, 0, INK), (1, 0, BLOOD), (.76, -.8, RED), (.36, -2, AMBER if glow < 2 else WHITE)):
                c.put(np.hypot(XX - x - d, YY - y - d) < r * sh, tone)
    if i in (4, 5):
        gap = cracks()
        for wide, tone in ((3.4, WINE), (2.2, ORANGE), (1, WHITE)) if i == 4 else ((5, RED), (3.6, AMBER), (2, WHITE)):
            c.put(c.on & (gap < wide), tone)
    if i > 5:
        c.on &= shards((i - 5) * .24, 34, 7)
        c.put(c.on & grown(grown(~c.on)), ORANGE)
    c.ink(INK)
    return c


def sign(i):
    """A sun on the floor, drawn with fire."""
    c = Canvas()
    x, y = XX - OX, (YY - OY) / .42
    a, r = np.arctan2(y, x), np.hypot(x, y)
    part = (.34, .7, 1, 1, 1, 1)[i]
    seen = ((a + math.pi / 2) % math.tau) < math.tau * part
    turn = (0, 0, 0, 0, .13, .2)[i]
    ray_ = np.abs((((a + turn) / math.tau * 14) % 1) - .5) * 2
    edge = 104 + 50 * (1 - ray_) ** 1.2
    for grow, tone in ((5, BLOOD), (0, RED), (-6, ORANGE), (-12, AMBER)):
        c.put(seen & (r > 112 - grow) & (r < edge + grow) & (ray_ < .86 + grow * .02), tone)
    for lo, hi, tone in ((80, 102, BLOOD), (83, 99, ORANGE), (87, 96, YELLOW), (46, 60, BLOOD), (48, 58, ORANGE), (51, 56, YELLOW)):
        c.put(seen & (r > lo) & (r < hi), tone)
    if i == 5:
        c.on &= shards(.5, 20, 3)
    c.ink(INK)
    return c


def fire(i):
    c = Canvas()
    for tone_set, k in (((BLOOD, RED), 1), ((ORANGE, AMBER, WHITE), .74)):
        for s, tall in ((-9, .62), (9, .7), (0, 1)):
            tongue(c, OX + s * k, OY + 8, -math.pi / 2 + s * .03, (52, 60, 54, 62)[i] * tall * k, (15 if s == 0 else 11) * k, (12, -9, -13, 8)[i] * (1 if s >= 0 else -.8), tone_set)
        if k == 1:
            c.ink(INK)
    return c


def claws(level, i):
    """Three claws of fire that rake from the upper right to the lower left."""
    c, rng = Canvas(), random.Random(3 + level)
    lean = math.radians(158 if level else 122)
    ux, uy = math.cos(lean), math.sin(lean)
    lo, hi, wide = ((-.1, .62, 15), (0, 1, 19), (.12, 1, 12), (.3, 1, 7.5), (.5, 1, 4))[i]
    for n, (off, long, start) in enumerate(((-44, 214, 14), (0, 252, 0), (44, 206, 20))):
        x0, y0 = OX - ux * 126 - uy * off * -1 + ux * start, OY - uy * 126 - ux * off + uy * start
        k = ((XX - x0) * ux + (YY - y0) * uy) / long
        v = -(XX - x0) * uy + (YY - y0) * ux + 30 * np.sin(np.clip(k, 0, 1) * math.pi) - 15
        q = np.clip((k - lo) / (hi - lo), 0, 1)
        shape = np.sin(q ** 1.5 * math.pi) ** .75
        for t in np.arange(max(0, lo) + .08, hi - .1, .15):  # it burns along its back
            bow = -30 * math.sin(t * math.pi) + 15
            w = wide * math.sin(((t - lo) / (hi - lo)) ** 1.5 * math.pi) ** .75
            tongue(c, x0 + ux * long * t - uy * (bow - w * .3), y0 + uy * long * t + ux * (bow - w * .3), lean + math.pi + .42, 26 + w * 1.7 + rng.uniform(0, 12), 4 + w * .42, 7, (BLOOD, RED, ORANGE) if i < 4 else (WINE, BLOOD, RED))
        for share, tone in ((1, BLOOD), (.84, RED), (.66, ORANGE), (.46, YELLOW), (.26, WHITE)) if i < 3 else ((1, BLOOD), (.8, RED), (.5, AMBER)):
            c.put((k > lo) & (k < hi) & (np.abs(v) < wide * share * shape), tone)
    if i > 2:
        c.on &= shards((i - 2) * .16, 18, 4)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(15)
    r = (52, 84, 90, 99, 108, 115, 121)[i]
    n = 26
    for k in range(n):
        a = k / n * math.tau + rng.uniform(-.07, .07)
        start, long = r * (.2 if i < 2 else .5 + .07 * i), r * (.78 if k % 2 == 0 else rng.uniform(.4, .56)) * (1 if i < 4 else .62)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .92, a, long, (20, 20, 15, 12, 8.5, 6, 4)[i] * (1 if k % 2 == 0 else .8), 10, (RED, ORANGE, YELLOW) if k % 2 == 0 else (BRONZE, GOLD, CREAM) if k % 4 == 1 else (WINE, BLOOD, RED))
    if i < 2:
        a = np.arctan2(YY - OY, XX - OX)
        q = np.hypot(XX - OX, (YY - OY) / .92) / (1 + .22 * np.abs(((a * 13 / math.tau) % 1) * 2 - 1))
        for share, tone in ((.76, ORANGE), (.62, AMBER), (.48, YELLOW), (.34, WHITE)):
            c.put(q < r * share, tone)
    c.ink(INK)
    return c


def chunk(i):
    """A broken piece of the crown: a point, a stone in its setting, a piece of the band."""
    c, a = Canvas(), (.5, 1.9, -.6, 2.6)[i]
    p = lambda pts: [(OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a)) for x, y in pts]
    if i % 2 == 0:
        c.poly(p([(-13, 12), (0, -26), (12, 10), (5, 15), (-3, 9)]), OCHRE)
        c.poly(p([(-13, 12), (0, -26), (0, 8), (-3, 9)]), YELLOW)
        c.poly(p([(-13, 12), (-3, 9), (5, 15), (12, 10), (10, 6), (0, 6), (-10, 7)]), ORANGE)
        c.poly(p([(-4, -2), (0, -10), (4, -2), (0, 4)]), BLOOD)
        c.poly(p([(-3, -2), (0, -8), (0, 2)]), RED)
    else:
        c.poly(p([(-17, -9), (-4, -11), (15, -8), (18, 3), (9, 10), (-12, 9)]), BRONZE)
        c.poly(p([(-17, -9), (-4, -11), (15, -8), (15, -3), (-15, -3)]), GOLD)
        c.poly(p([(-14, 4), (14, 4), (9, 10), (-12, 9)]), OCHRE)
        c.poly(p([(-6, 0), (0, -6), (6, 0), (0, 6)]), INK)
        c.poly(p([(-4, 0), (0, -4), (4, 0), (0, 4)]), RED)
        c.poly(p([(15, -8), (18, 3), (9, 10), (12, 0)]), ORANGE)
    c.ink(INK)
    return c


def ember(i):
    c, r = Canvas(), (6, 5, 3.8, 2.6)[i]
    for share, tone in ((1, RED), (.72, AMBER), (.4, WHITE)):
        c.put(np.abs(XX - OX) * 1.2 + np.abs(YY - OY) * .8 < r * share * 1.3, tone)
    c.ink(INK)
    return c


def main():
    counts = {'sign': (sign, 6), 'fire': (fire, 4), 'burst': (burst, 7), 'chunk': (chunk, 4), 'ember': (ember, 4)}
    print(POINTS)
    bake('falling-crown', {'back': [(crown, False, i) for i in range(9)], 'front': [(crown, True, i) for i in range(9)], 'rake': [(claws, 0, i) for i in range(5)], 'swipe': [(claws, 1, i) for i in range(5)], **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
