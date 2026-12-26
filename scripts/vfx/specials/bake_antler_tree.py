"""Bakes the golden antlers of the plain horned rider's special (MA27, move 206) into the pixel part pack `antler-tree`.

    python scripts/vfx/specials/bake_antler_tree.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  tree              two golden antlers from one root, as high as a house, with leaves of jade: grow out of the floor (5), stand,
                    a gleam runs up them (3), shine (1), go to pieces (4); 13
  sun               a sun that ripens on a point: a bud (2), swells (2), ripe, its flames turn (2), about to fall (1); 7
  spear-<turn>      a spear of sunlight, its point is the pivot, that comes down upright or 15, 30, 45 degrees from the left:
                    flies (1), sticks in the floor (1), breaks (1); 3 each
  wreath            a ring of golden leaves on the floor: grows (3), glows (2), withers (2); 7
  burst             the blow: sunlight, hollow (7)
  leaf, mote        what flies (4 each)
"""
import math
import random

import numpy as np

from bake_root_hands import Scene, fling, over, unit
from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, ray, rgb, tongue

INK, UMBER, BRONZE, BRASS, GOLD, SUN, PALE, WHITE = rgb('1c120c', '6a3f18', '9c6420', 'cf9128', 'f2ba3c', 'ffdc6c', 'fff4bc', 'ffffff')
PINE, JADE, MINT, SPRING = rgb('123c30', '1f6a4c', '3aa070', '8ee0a0')
WOOL, CREAM = rgb('bfa68c', 'f4e6d2')
EMBER, ORANGE, AMBER = rgb('b84a10', 'f0801c', 'ffb02c')
HORN, LIT, FUR, GREEN = (UMBER, BRONZE, BRASS, GOLD, SUN), (BRASS, GOLD, SUN, PALE, WHITE), (WOOL, WOOL, CREAM, CREAM, WHITE), (PINE, PINE, JADE, MINT, SPRING)
# One antler: its beam, then its points, each with where on the beam it begins to grow.
BEAM = ((7, -6, 0), (14, 30, 4), (34, 66, 0), (66, 100, -8), (84, 142, -8), (78, 186, 0), (58, 212, 6))
POINTS = ((.2, ((18, 38, 6), (48, 46, 26), (74, 62, 30), (88, 92, 26))), (.46, ((56, 92, -6), (92, 98, 6), (120, 116, 12), (132, 148, 10))),
          (.58, ((72, 112, -6), (56, 124, 14), (38, 142, 22), (30, 172, 20))), (.74, ((84, 146, -8), (104, 158, -14), (120, 178, -16), (120, 206, -14))))
TIPS = [row[-1] for _, row in POINTS]


def along(points, k):
    """A smooth way through the points, `k` from 0 to 1."""
    p = np.array(points, float)
    x = min(max(k, 0), .9999) * (len(p) - 1)
    n = int(x)
    f = x - n
    a, b, c, d = p[max(0, n - 1)], p[n], p[n + 1], p[min(len(p) - 1, n + 2)]
    return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3)


def tree(i):
    s, rng = Scene(-1), random.Random(3)
    g = (.24, .46, .7, .88, 1)[i] if i < 5 else 1
    gleam = {5: .15, 6: .5, 7: .85}.get(i)

    def tones(h):  # a gleam goes up the horn
        return LIT if i >= 8 or gleam is not None and abs(h / 212 - gleam) < .11 else HORN
    for side in (-1, 1):
        m = np.array((side, 1, 1))
        for j in range(int(150 * g)):
            k = j / 150
            p = along(BEAM, k)
            r = max(2.2, (15 - 9.5 * k) * min(1, (g - k) / .16 + .16)) + .9 * (j % 9 < 2)
            s.egg(p * m, np.eye(3) * r, tones(p[1]), 2 + (side > 0))
        for n, (start, row) in enumerate(POINTS):
            q = min(1, max(0, (g - start - .06) / .3))
            for j in range(int(64 * q)):
                k = j / 64
                p = along(row, k)
                s.egg(p * m, np.eye(3) * max(1.7, (9.4 - 6.4 * k) * min(1, (q - k) / .2 + .14)), tones(p[1]), 4 + n * 2 + (side > 0))
            if q > .5:  # leaves of jade where it forks
                p = along(BEAM, start + .02) * m
                for b in (.5, 2.3):
                    d = unit((side * math.cos(b), math.sin(b) * .8, .7))
                    s.egg(p + d * 14, np.array((unit(np.cross(d, (0, 0, 1))) * 4.6, d * 11, (0, 0, 3))), GREEN, 20 + n * 4 + (side > 0) * 2 + (b > 1))
    # The root: bands of gold with a stone of jade, a collar of white wool, roots that hold the ground.
    for k in range(9):
        b = k / 9 * math.tau + .2
        d = np.array((math.cos(b), 0, math.sin(b)))
        s.spike(d * 12 + np.array((0, 10, 0)), d + np.array((0, -.12, 0)), 44 * min(1, g + .3), 8, 40 + k, HORN, bend=(0, -12, 0))
    for k in range(13):
        b = (k + .5) / 13 * math.tau
        d = np.array((math.cos(b), .35, math.sin(b)))
        s.spike(d * 11 + np.array((0, 15, 0)), d, 27, 8.6, 50 + k, FUR, bend=(0, -9, 0))
    s.egg((0, 24, 18), np.diag((11, 12, 7)), HORN, 64)
    s.egg((0, 24, 23), np.diag((7, 8, 5)), GREEN if i < 8 else (JADE, MINT, SPRING, WHITE, WHITE), 65)
    c = s.canvas()
    if i < 9:  # broken floor
        e = Canvas()
        for k in range(11):
            u = (k / 10 - .5) * 2
            x, y, up = OX + u * (52 if i else 60), OY + 24 - 16 * u * u, rng.uniform(7, 14) * (1.5 if i < 2 else 1)
            e.poly([(x - 9, y + 5), (x - 2 + u * 8, y - up), (x + 9, y + 5)], UMBER)
            e.poly([(x - 9, y + 5), (x - 2 + u * 8, y - up), (x - 1, y + 5)], BRONZE)
        over(c, e)
    c.ink(INK)
    return fling(c, (.16, .42, .68, .9)[i - 9], 25, 6, (OX, OY - 90), 80, 120, OY + 26) if i > 8 else c


def sun(i):
    c = Canvas()
    r = (4.6, 7, 10, 13, 15, 15, 17)[i]
    if i > 1:
        for k in range(12):
            a = k / 12 * math.tau + (i % 2) * .26
            tongue(c, OX + math.cos(a) * r * .7, OY + math.sin(a) * r * .7, a, r * (1.05 if k % 2 else .8), r * .3, r * .28, (EMBER, ORANGE, AMBER) if i < 6 else (ORANGE, SUN, WHITE))
    disc(c, OX, OY, r, ((1, EMBER if i < 6 else ORANGE), (.88, ORANGE if i < 6 else AMBER)))
    disc(c, OX - r * .08, OY - r * .1, r * .76, ((1, AMBER if i < 6 else SUN),))
    disc(c, OX - r * .16, OY - r * .2, r * .54, ((1, SUN if i < 6 else PALE),))
    disc(c, OX - r * .26, OY - r * .3, r * .28, ((1, PALE if i < 6 else WHITE),))
    if i < 2:  # a bud still has its leaves
        for a in (.5, 2.6):
            tongue(c, OX, OY + r * .8, a, r * 2.1, r * .6, 0, (JADE, MINT))
    c.ink(INK)
    return c


def spear(turn, i):
    c, a = Canvas(), math.radians(90 - turn)  # the way it flies; its point is the pivot
    ux, uy = math.cos(a), math.sin(a)
    tip = 9 if i else 0
    p = lambda k, w: (OX - ux * (k - tip) - uy * w, OY - uy * (k - tip) + ux * w)
    lit = -1 if uy * .6 + ux * -.8 > 0 else 1
    if i < 2:  # light that streams off behind it
        for w, long in ((-7, 34), (7, 38), (0, 58)):
            tongue(c, *p(118, w), a + math.pi, long if i == 0 else long * .5, 7, 3 * w / 7, (AMBER, SUN, WHITE))
    c.poly([p(36, -3.6), p(128, -3), p(128, 3), p(36, 3.6)], BRASS)
    c.poly([p(36, 3.6 * lit), p(128, 3 * lit), p(128, 0), p(36, 0)], PALE)
    for k in (70, 94):
        c.poly([p(k, -6), p(k + 6, -6), p(k + 6, 6), p(k, 6)], GOLD)
        c.poly([p(k, 6 * lit), p(k + 6, 6 * lit), p(k + 6, 2 * lit), p(k, 2 * lit)], WHITE)
    c.poly([p(0, 0), p(20, -10), p(42, -5), p(47, 0), p(42, 5), p(20, 10)], GOLD)  # its blade
    c.poly([p(0, 0), p(20, 10 * lit), p(42, 5 * lit), p(47, 0)], PALE)
    c.poly([p(8, 0), p(20, 4 * lit), p(38, 1.4 * lit), p(40, 0)], WHITE)
    for s in (-1, 1):  # two horns under it, like its master's
        c.poly([p(44, s * 2), p(52, s * 11), p(38, s * 19), p(47, s * 12), p(49, s * 7)], SUN if s == lit else BRASS)
    x, y = p(128, 0)  # a small sun at its end
    for k in range(8):
        b = k / 8 * math.tau + a
        ray(c, x, y, b, 5, 15, .34, (ORANGE, AMBER))
    disc(c, x, y, 8, ((1, ORANGE), (.8, SUN), (.46, WHITE)))
    if i:  # the floor is thrown up round it
        for k in range(5):
            u = (k - 2) / 2
            tongue(c, OX + u * 15, OY + 5 - 3 * u * u, -1.57 + u * .9, 17 - 5 * abs(u), 5, 3 * u, (ORANGE, SUN, WHITE))
    c.ink(INK)
    if i == 2:
        c.on &= shards(.5, 15, 2)
        c.ink(INK)
    return c


def wreath(i):
    """Leaves of gold in a ring on the floor, two rows, the ends of all turned one way round."""
    c = Canvas()
    n = 22
    seen, big = (.4, .75, 1, 1, 1, 1, .8)[i], (.7, .9, 1, 1.05, 1, .8, .5)[i]
    tones = ((BRONZE, GOLD, SUN), (BRONZE, GOLD, SUN), (BRASS, SUN, PALE), (GOLD, SUN, WHITE), (BRASS, SUN, PALE), (BRONZE, BRASS, GOLD), (UMBER, BRONZE, BRASS))[i]
    a, d = np.arctan2((YY - OY) / .42, XX - OX), np.hypot(XX - OX, (YY - OY) / .42)
    for half, tone in ((4, BRONZE), (2, tones[2])):
        c.put((np.abs(d - 104) < half) & (((a + 2.4) % math.tau) / math.tau < seen) & (i < 6), tone)
    for row, r0 in ((0, 112), (1, 95)):
        for k in range(n):
            if k / n >= seen:
                continue
            b = -2.4 + (k + .5 * row) / n * math.tau
            x, y = OX + math.cos(b) * r0, OY + math.sin(b) * r0 * .42
            t = b + 1.57 + (-.6 if row == 0 else .6)
            tongue(c, x, y, math.atan2(math.sin(t) * .42, math.cos(t)), 30 * big * (.62 + .38 * abs(math.cos(t))), 6.4 * big, 4, (PINE, JADE, MINT) if k % 5 == 0 and row and i < 5 else tones)
    c.ink(INK)
    if i > 4:
        c.on &= shards((i - 4) * .26, 15, 3)
        c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(7)
    r = (54, 92, 106, 116, 123, 128, 131)[i]
    for k in range(16):  # flames
        a = (k + .5) / 16 * math.tau
        r0 = r * (.1 if i < 2 else .47 + .07 * i)
        tongue(c, OX + math.cos(a) * r0, OY + math.sin(a) * r0 * .88, a, r * (.72 - .09 * i), (16, 19, 12, 9, 6.6, 4.6, 3)[i], r * .12 * (1 if k % 2 else -1), (EMBER, ORANGE, SUN))
    for k in range(20):  # long rays and short ones by turns, a flame between them
        a = k / 20 * math.tau + rng.uniform(-.05, .05)
        r0 = r * (.1 if i < 2 else .46 + .07 * i)
        r1 = r * (1.3 if k % 4 == 0 else 1.02 if k % 2 == 0 else .86) * rng.uniform(.94, 1.06)
        r1 = min(r1, r * .96) if i < 2 else r1
        if r1 > r0 + 4:
            ray(c, OX, OY, a, r0, r1, (.2, .2, .19, .15, .11, .075, .045)[i], (AMBER, PALE) if k % 2 == 0 else (ORANGE, SUN), .88)
    if i < 2:
        a = np.arctan2(YY - OY, XX - OX)
        for share, tone in ((.76, AMBER), (.62, SUN), (.46, PALE), (.3, WHITE)):
            c.put(np.hypot(XX - OX, (YY - OY) / .88) < r * share * (1 + .07 * np.sin(a * 10 + i)), tone)
    c.ink(INK)
    return c


def leaf(i):
    c, a, w = Canvas(), i * .9 + .3, (5.6, 3.6, 6, 2.8)[i]
    x, y = OX - math.cos(a) * 11, OY - math.sin(a) * 11
    tongue(c, x, y, a, 23, w, 3, (JADE, MINT, SPRING) if i % 2 else (BRASS, SUN, PALE))
    near_line(c, x - math.cos(a) * 4, y - math.sin(a) * 4, OX, OY, .9, PINE if i % 2 else UMBER)
    c.ink(INK)
    return c


def mote(i):
    c, r = Canvas(), (12, 9.6, 7.4, 5)[i]
    x, y = np.abs(XX - OX), np.abs(YY - OY)
    for share, tone in ((1, ORANGE), (.76, SUN), (.44, WHITE)):
        c.put(np.sqrt(x / (r * share)) + np.sqrt(y / (r * share)) < 1.14, tone)
        c.put(np.hypot(x, y) < r * .44 * share, tone)
    c.ink(INK)
    return c


def main():
    print('tips on the screen, right side:', [(round(x), round(-.8 * y + .6 * z)) for x, y, z in TIPS])
    counts = {'tree': (tree, 13), 'sun': (sun, 7), 'wreath': (wreath, 7), 'burst': (burst, 7), 'leaf': (leaf, 4), 'mote': (mote, 4)}
    bake('antler-tree', {**{f'spear-{turn}': [(spear, turn, i) for i in range(3)] for turn in (0, 15, 30, 45)}, **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
