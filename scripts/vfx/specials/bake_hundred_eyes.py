"""Bakes the fan of eyes of the red-crested wind bird's special (MA03, move 305) into the pixel part pack `hundred-eyes`.

    python scripts/vfx/specials/bake_hundred_eyes.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  fan               a wheel of red feathers with an eye at the end of each, its middle is 96 below the pivot: opens (5), the
                    eyes open (2), burns away (3); 10
  fan-<way>         all eyes look to R, DR, D, UR, U: look (1), flare (1); 2 each
  glance-<angle>    a look that flies: an eye slit of fire, on the screen from -90 to 90 by 15 degrees; 1 each
  mark              a slit of fire in the floor under the foe: opens (3), burns (2), goes out (2); 7
  blaze             flames like tall feathers behind the foe: shoot up (2), stand (3), go out (4); 9
  lick              low flames before it: come (1), burn (3), go out (2); 6
  burst             the blow: fire, hollow (7)
  ember, plume      what flies (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import ANGLES, OX, OY, XX, YY, Canvas, bake, rgb, tongue

INK, WINE, BLOOD, RED, FLAME, ORANGE, AMBER, SUN, PALE = rgb('2c0a14', '641020', 'a4161e', 'e42a20', 'f8541e', 'ff8a22', 'ffb930', 'ffe05c', 'fff8cc')
ACID, NIGHT = rgb('f2f27a', '18060e')
CY = OY + 96
BIG, SMALL = 168, 117  # how far the eyes of the two rows are from the middle


def spread(i):
    return (9, 44, 104, 166, 183, 180, 180)[min(i, 6)]


def feather(c, a, r0, r1, wide, tones):
    """A broad feather with burning barbs: root at r0, tip at r1 from the middle of the wheel."""
    ux, uy = math.cos(a), math.sin(a)
    at = lambda r, v: (OX + ux * r - uy * v, CY + uy * r + ux * v)
    lit = 1 if uy * .6 - ux * .8 > 0 else -1
    long = r1 - r0
    def outline(share, out):
        rows = {}
        for s in (-1, 1):
            row = [at(r0, s * 3 * share)]
            n = 9
            for k in range(n):
                q = (k + .3) / n
                w = wide * share * (.24 + .8 * math.sin(min(1, q * 1.02) ** 1.5 * math.pi * .74))
                row.append(at(r0 + long * q * (1 - (1 - share) * .2), s * w * .74))
                row.append(at(r0 + long * (q + .125) * (1 - (1 - share) * .2) + out * .4, s * (w + out * .55)))
            rows[s] = row
        return rows[-1] + [at(r1 - long * (1 - share) * .26, 0)] + rows[1][::-1], rows
    full, _ = outline(1.12, 3.4)
    c.poly(full, INK)
    for share, tone in zip((1, .74, .48), tones):
        c.poly(outline(share, 2.4 * share)[0], tone)
    # The lit half of it.
    _, rows = outline(.92, 1.6)
    c.poly(rows[lit] + [at(r1 - 6, 0), at(r0, 0)], tones[1])
    _, rows = outline(.6, 1)
    c.poly(rows[lit] + [at(r1 - 22, 0), at(r0, 0)], tones[2])
    c.poly([at(r0, -2.4), at(r1 - 30, -1), at(r1 - 30, 1), at(r0, 2.4)], tones[2] if tones[0] is WINE else WINE)


def eye(c, a, r, w, open_, look, flare):
    """An eye on the feather, across it; `look`: where it looks on the screen."""
    x, y = OX + math.cos(a) * r, CY + math.sin(a) * r
    ux, uy = -math.sin(a), math.cos(a)  # across, and `v` towards the tip
    x0, x1, y0, y1 = int(x - w * 1.9), int(x + w * 1.9) + 2, int(y - w * 1.9), int(y + w * 1.9) + 2
    at = np.s_[max(0, y0):y1, max(0, x0):x1]
    X, Y = XX[at] - x, YY[at] - y
    u, v = X * ux + Y * uy, X * math.cos(a) + Y * math.sin(a)
    def put(mask, colour):
        c.rgb[at][mask], c.on[at][mask] = colour, True
    bow = np.clip(1 - np.abs(u / w) ** 1.8, 0, 1)
    lid = lambda more: (np.abs(u) < w + more) & (np.abs(v) < w * .78 * np.clip(1 - np.abs(u / (w + more)) ** 1.8, 0, 1) + more * .5)
    put(lid(5.4), INK)
    put(lid(3.4), SUN if flare else BLOOD)
    put(lid(1.6), WINE)
    if open_ < .1:
        put(lid(1.6), RED)
        put(lid(1.6) & (v > 1), FLAME)
        put((np.abs(u) < w) & (np.abs(v + w * .34 * bow - 1) < 1.5), NIGHT)
        return
    gap = np.abs(v) < w * .78 * bow * open_
    put(gap, AMBER)
    put(gap & (np.abs(v - .8) < w * .66 * bow * open_), PALE if flare else ACID)
    lx, ly = look[0] * w * .34, look[1] * w * .26
    d = np.hypot(X - lx, Y - ly)
    for share, tone in ((.7, INK), (.62, RED), (.5, FLAME if not flare else ORANGE), (.36, AMBER if not flare else SUN)):
        put(gap & (d < w * share), tone)
    put(gap & (np.abs(X - lx) < w * (.17 if not flare else .1) * np.clip(1 - ((Y - ly) / (w * .66)) ** 2, 0, 1)), NIGHT)
    put(gap & (np.hypot(X - lx + w * .26, Y - ly + w * .26) < w * .15), PALE)


LOOKS = {'R': (1, .1), 'DR': (.75, .7), 'D': (0, 1), 'UR': (.75, -.75), 'U': (0, -1)}


def fan(i, way=None, flare=False):
    c = Canvas()
    full, grow = spread(i), (.5, .72, .9, 1, 1)[min(i, 4)]
    look = LOOKS[way] if way else (0, .2)
    rows = []
    for k in range(11):
        rows.append((abs(k - 5), -90 + (k / 10 - .5) * full, BIG, 24, 1))
    for k in range(10):
        rows.append((abs(k - 4.5), -90 + ((k + .5) / 10 - .5) * full, SMALL, 19, 0))
    for deep in (1, 0):
        for off, deg, r, wide, row in sorted(rows, key=lambda q: -q[0]):
            if row == deep:
                feather(c, math.radians(deg), 14, (r + (26 if row else 20)) * grow, wide * (.7 if i < 2 else 1), ((RED, ORANGE, SUN) if row else (BLOOD, RED, ORANGE)) if flare else (BLOOD, RED, FLAME) if row else (WINE, BLOOD, RED))
    for off, deg, r, wide, row in sorted(rows, key=lambda q: (-q[4], -q[0])):
        # They open from the middle outwards.
        open_ = 0 if i < 5 else clamp01((1.5 - off * .34) if i == 5 else (2.6 - off * .3)) if i < 7 else 1
        if i > 0:
            eye(c, math.radians(deg), r * grow - 2, (16.5 if row else 12) * (.8 if i < 3 else 1), open_, look, flare)
    # The knot in which they meet: small flames.
    for k in range(9):
        a = math.radians(-90 + (k / 8 - .5) * min(full + 20, 190))
        tongue(c, OX, CY, a, 44 if k % 2 else 36, 9, 5, (RED, ORANGE, SUN))
    c.ink(INK)
    if i > 6:
        c.on &= shards((i - 6) * .24, 26, 12)
        rng = random.Random(i)
        for _ in range(16):  # small flames eat it
            a, r = rng.uniform(-math.pi, 0), rng.uniform(40, 178)
            tongue(c, OX + math.cos(a) * r, CY + math.sin(a) * r, -math.pi / 2, (30, 26, 18)[i - 7] * rng.uniform(.7, 1.2), (8, 7, 5)[i - 7], 5, (FLAME, AMBER, PALE))
        c.ink(INK)
    return c


def clamp01(v):
    return max(0, min(1, v))


def glance(deg):
    """A look on its way: a slit of fire with a pupil, a short tail behind it."""
    c, a = Canvas(), math.radians(deg)
    for s, long, curl in ((-.34, 34, 6), (.34, 34, -6), (0, 46, 0)):
        tongue(c, OX + math.cos(a) * 6, OY + math.sin(a) * 6, a + math.pi + s, long, 7.5, curl, (RED, ORANGE, AMBER))
    u, v = (XX - OX) * math.cos(a) + (YY - OY) * math.sin(a), -(XX - OX) * math.sin(a) + (YY - OY) * math.cos(a)
    bow = lambda w, h: (np.abs(u) < w) & (np.abs(v) < h * np.clip(1 - np.abs(u / w) ** 1.7, 0, 1))
    for w, h, tone in ((24, 12.5, RED), (22, 10.5, AMBER), (20, 8.6, PALE)):
        c.put(bow(w, h), tone)
    c.put(bow(20, 8.6) & (np.hypot(u - 3, v) < 6.6), RED)
    c.put(bow(20, 8.6) & (np.hypot((u - 3) * 2.4, v) < 6), NIGHT)
    c.ink(INK)
    return c


def mark(i):
    """The slit in the floor, seen at a slant, with small flames round it."""
    c = Canvas()
    w, open_ = (80, 122, 146, 146, 146, 146, 140)[i], (.2, .6, 1, .94, 1, .5, .16)[i]
    u, v = (XX - OX) / w, (YY - OY - 4) / 52
    bow = np.clip(1 - np.abs(u) ** 1.7, 0, 1) * open_
    flick = .07 * np.sin(XX * .31 + i * 2.1) + .05 * np.sin(XX * .73 - i)
    on = lambda more: (np.abs(u) < 1 + more * .3) & (np.abs(v) < bow * (1 + more) + flick * bow ** .5 + more * .24 * (np.abs(u) < 1))
    for more, tone in ((.26, WINE), (.13, RED), (0, ORANGE), (-.12, AMBER)):
        c.put(on(more), tone)
    c.put(on(-.2), BLOOD)
    d = np.hypot(XX - OX, (YY - OY - 4) / .52)
    for r, tone in ((64, INK), (60, RED), (48, FLAME), (34, ORANGE)):
        c.put(on(-.2) & (d + 3 * np.sin(np.arctan2(YY - OY, XX - OX) * 16) < r), tone)
    c.put(on(-.2) & (np.abs(XX - OX) < 11 * np.clip(1 - v * v / max(open_, .1) ** 2, 0, 1)), NIGHT)
    if i > 4:
        c.on &= shards((i - 4) * .26, 20, 5)
    c.ink(INK)
    return c


def blaze(i):
    """Flames that stand like the feathers of the wheel, the tallest in the middle."""
    c, rng = Canvas(), random.Random(6)
    tall = (.5, 1.04, 1, 1.03, .98, .8, .58, .36, .17)[i]
    fat = (.8, 1.1, 1, 1, 1, .8, .62, .44, .28)[i]
    rows = []
    for k in range(15):
        u = (k / 14 - .5) * 2 + rng.uniform(-.05, .05)
        rows.append((u, (236 - 150 * abs(u) ** 1.2) * (1 if k % 2 else .8), rng.uniform(.85, 1.1)))
    base = OY + 104
    for share, tone in ((1, RED), (.78, FLAME), (.54, AMBER), (.25, PALE)):
        for n, (u, long, w) in enumerate(sorted(rows, key=lambda q: abs(q[0]))[::-1]):
            sway = 15 * math.sin(i * 1.9 + n * 1.3)
            tongue(c, OX + u * 92 * (.6 + .4 * fat), base - (1 - share) * 6, -math.pi / 2 + u * .26, long * tall * (.34 + .66 * share), 27 * w * fat * share, sway + u * 16, (tone,))
        if share == 1:
            c.ink(INK)
    if i > 5:  # it tears off the floor
        c.on &= (YY < base - (i - 5) * 9 + 6 * np.sin(XX * .2)) & shards((i - 5) * .15, 30, 4)
        c.ink(INK)
    # Loose tongues over it.
    for k in range(5):
        u, h = rng.uniform(-.8, .8), rng.uniform(.5, .95)
        if 0 < i < 8:
            tongue(c, OX + u * 110, base - 210 * h * tall - 10, -math.pi / 2, 24 * fat, 6 * fat, 6, (RED, ORANGE, SUN))
    c.ink(INK)
    return c


def lick(i):
    c, rng = Canvas(), random.Random(8)
    tall = (.5, 1, .92, 1.02, .6, .3)[i]
    rows = [((k / 16 - .5) * 2, rng.uniform(.7, 1.1)) for k in range(17)]
    for share, tone in ((1, RED), (.74, ORANGE), (.5, SUN), (.28, PALE)):
        for n, (u, w) in enumerate(rows):
            y = OY + 12 - 24 * u * u
            long = (20 + 46 * abs(u) ** 1.3 + (9 if (n + i) % 2 else 0)) * tall * w
            tongue(c, OX + u * 104, y, -math.pi / 2 - u * .12, long * (.36 + .64 * share), 12.5 * w * share * (.6 + .4 * tall), 8 * math.sin(i * 2 + n), (tone,))
        if share == 1:
            c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(4)
    r = (52, 88, 104, 114, 122, 128, 132)[i]
    rows = [(k / 17 * math.tau + rng.uniform(-.1, .1), rng.uniform(.6, 1.0), 1 if k % 2 else -1) for k in range(17)]
    for share, tone in zip((1, .74, .46), (RED, ORANGE, PALE) if i < 4 else (BLOOD, FLAME, AMBER)):
        for a, w, s in rows:
            start = r * (.1 if i < 2 else .5 + .055 * i)
            tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .88, a, r * w * (.4 + .6 * share) * (1 if i < 4 else .8), (25, 25, 20, 16, 12, 8, 4)[i] * share, 11 * s, (tone,))
        if share == 1:
            c.ink(INK)
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .88)
        c.put(d < r * (.5 + .12 * np.sin(a * 9 + i)), SUN)
        c.put(d < r * (.36 + .1 * np.sin(a * 9 + i)), PALE)
    return c


def ember(i):
    c, r = Canvas(), (6.4, 5.2, 3.8, 2.5)[i]
    for share, tone in ((1, RED), (.7, AMBER), (.38, PALE)):
        c.put(np.abs(XX - OX) + np.abs(YY - OY) < r * share * 1.3, tone)
    c.ink(INK)
    return c


def plume(i):
    """A small burning feather that tumbles."""
    c, a = Canvas(), (.3, 1.2, 2.1, 2.9)[i]
    x, y = OX - math.cos(a) * 17, OY - math.sin(a) * 17
    tongue(c, x, y, a, 36, (8, 6, 8, 5)[i], (6, -5, 6, -5)[i], (BLOOD, RED, AMBER))
    tongue(c, x, y, a, 26, 2, (4, -3, 4, -3)[i], (WINE,))
    c.ink(INK)
    return c


def main():
    counts = {'mark': (mark, 7), 'blaze': (blaze, 9), 'lick': (lick, 6), 'burst': (burst, 7), 'ember': (ember, 4), 'plume': (plume, 4)}
    bake('hundred-eyes', {'fan': [(fan, i) for i in range(10)], **{f'fan-{way}': [(fan, 6, way), (fan, 6, way, True)] for way in LOOKS}, **{f'glance-{deg}': [(glance, deg)] for deg in ANGLES}, **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
