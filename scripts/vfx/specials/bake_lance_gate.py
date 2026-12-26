"""Bakes the shield gate of the holy-blade maiden's special (MA40, move 225) into the pixel part pack `lance-gate`.

    python scripts/vfx/specials/bake_lance_gate.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  gate-<way>        her shield as a gate as tall as a house, turned to the foe, the floor is 120 under the pivot. UR (seen from
                    behind), R, DR, D: rises (1), stands with its wings shut (1), they open (2), its doors open (2), are shut
                    again (1), to pieces (2); 9 each
  lance, tip        her lance, 300 long, the pivot is its middle; and the front half of it as it comes out of the light: turned
                    to the angles -90 to 90 by 15; 13 each
  burst             the blow: a star of light with four long points, hollow (6)
  feather, glint    (3 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import ANGLES, OX, OY, XX, YY, Canvas, bake, grown, rgb, seen_length, tongue

INK, NAVY, INDIGO, BLUE = rgb('15101f', '262a52', '3a4078', '5a68ac')
UMBER, BRASS, GOLD, SUN, PALE = rgb('7c4a1c', 'c07c26', 'f2b23c', 'ffd968', 'fff4b4')
DEEP, AZURE, SKY, ICE, WHITE = rgb('2f6cb4', '5cb0ee', '9ce0fc', 'd4f6ff', 'ffffff')
SHADE, SILVER, SNOW = rgb('9a98b6', 'd0d0e2', 'f6f6fc')
WAYS = {'UR': -42, 'R': 34, 'DR': 60, 'D': 90}
FLOOR, HIGH = OY + 120, 236


def over(c, s, ink=INK):
    """Puts one drawing on another with its own dark line."""
    c.put(grown(s.on), ink)
    c.rgb[s.on] = s.rgb[s.on]


def half(v, less=0):
    """Half the width of the shield `v` above the floor: a pointed arch."""
    return max(0, 72 * math.sin(math.pi * min(1, max(0, (v + 58) / (HIGH + 58 - less * 1.4)))) ** .8 - less)


def gate(way, i):
    c, a = Canvas(), math.radians(WAYS[way])
    ax, ay, sx, sy = math.cos(a), math.sin(a), -math.sin(a), math.cos(a)
    at = lambda u, v, d=0: (OX + u * sx + d * ax, FLOOR + (u * sy + d * ay) * .6 - v * .94)
    wings, doors = (0, 0, .5, 1, 1, 1, .8, .8, .8)[i], (0, 0, 0, 0, .45, 1, 0, 0, 0)[i]
    # The wings: six ice-blue feathers on each side, short white ones over their roots.
    for side in (-1, 1):
        for row, (n, tones) in enumerate(((7, (DEEP, AZURE, SKY, ICE)), (4, (SHADE, SILVER, SNOW, WHITE)))):
            for k in range(n):
                q = k / (n - 1)
                b = math.radians(84 - (12 + 104 * q) * (.16 + .84 * wings))
                long = ((128 - 62 * q) if row == 0 else (58 - 20 * q)) * (.62 + .38 * wings)
                u0, v0, wide = side * (40 + 6 * q), 158 - 44 * q, (13 if row == 0 else 9)
                p = lambda t, w: at(u0 + side * (math.cos(b) * long * t + math.sin(b) * w), v0 + math.sin(b) * long * t - math.cos(b) * w - 13 * t * t * wings, -8)
                edge = [(t, wide * (.5 + .62 * math.sin(math.pi * min(1, t * .92) ** 1.3)) * (1 if t < .86 else .62)) for t in (0, .2, .4, .6, .75, .87, .96)]
                s = Canvas()
                s.poly([p(t, w) for t, w in edge] + [p(1.04, -2)] + [p(t, -w) for t, w in edge[::-1]], tones[1])
                s.poly([p(t, -w * .1) for t, w in edge] + [p(1.04, -2)] + [p(t, -w) for t, w in edge[::-1]], tones[2])
                s.poly([p(t, -w * .56) for t, w in edge[1:-1]] + [p(t, -w * .9) for t, w in edge[-2:0:-1]], tones[3])
                s.poly([p(t, w * .62) for t, w in edge[:-1]] + [p(t, w) for t, w in edge[-2::-1]], tones[0])
                over(c, s)
    ring = lambda less, d=0, low=0: [at(half(v, less), v, d) for v in np.linspace(low, HIGH - less * 1.2, 26)] + [at(-half(v, less), v, d) for v in np.linspace(HIGH - less * 1.2, low, 26)]
    front = ay > 0

    def leaves():
        """The two doors, navy, with half of the golden star on each."""
        for side in ((-1, 1) if sy < 0 else (1, -1)):
            t = math.radians(112 * doors)
            hinge = 55
            turn = lambda u, v: at(side * (hinge - (hinge - abs(u)) * math.cos(t)), v, (hinge - abs(u)) * math.sin(t))
            rows = np.linspace(4, HIGH - 27, 24)
            s = Canvas()
            s.poly([turn(half(v, 17), v) for v in rows] + [turn(0, v) for v in rows[::-1]], NAVY)
            s.poly([turn(half(v, 21), v) for v in rows[1:-3]] + [turn(3, v) for v in rows[1:-3][::-1]], INDIGO if (side < 0) == (sx < 0) else BLUE if doors else NAVY)
            for less, tone in ((25, GOLD), (28, NAVY)):  # a thin golden line along the edge
                s.poly([turn(half(v, less), v) for v in rows[1:-4]] + [turn(6 if less == 25 else 9, v) for v in rows[1:-4][::-1]], tone)
            for grow, tone in ((1.12, BRASS), (1, GOLD), (.66, SUN), (.34, PALE)):
                s.poly([turn(0, 118 + 66 * grow), turn(9 * grow, 118 + 11 * grow), turn(38 * grow, 118), turn(9 * grow, 118 - 11 * grow), turn(0, 118 - 66 * grow)], tone)
            over(c, s)

    if doors and not front:
        leaves()
    # The body of the shield, thick, then its golden rim and the white band.
    depth = range(-14, 1) if front else range(0, -15, -1)
    for d in depth:
        c.poly(ring(-2, d), INK)
    for d in depth:
        c.poly(ring(0, d), UMBER if d in (-14, -13, -1, 0) else BRASS)
    face = 0 if front else -14
    for less, tone in ((0, UMBER), (1.5, GOLD), (4, SUN), (6, GOLD), (8.5, BRASS), (10, INK), (11.5, SHADE), (12, SNOW), (16, INK)):
        c.poly(ring(less, face), tone)
    for k in range(9):  # studs on the rim
        for side in (-1, 1):
            v = 16 + k * 23
            x, y = at(side * half(v, 5), v, face)
            c.dot(x, y, 3, lambda X, Y: np.abs(X - x) + np.abs(Y - y) < 2.8, PALE if k % 2 else WHITE)
    if doors:
        for less, tone in ((17, AZURE), (22, SKY), (29, ICE), (37, WHITE)) if doors == 1 else ((17, DEEP), (25, AZURE), (34, SKY), (44, ICE)):
            c.poly(ring(less, face), tone)
        if front:
            leaves()
    else:
        leaves() if front else None
        if not front:  # its back: white leather with golden bands
            c.poly(ring(17, face), INDIGO)
            c.poly(ring(21, face), NAVY)
            for v in (58, 118, 172):
                w = half(v, 17)
                c.poly([at(-w, v - 5, face), at(w, v - 5, face), at(w, v + 5, face), at(-w, v + 5, face)], BRASS)
                c.poly([at(-w, v, face), at(w, v, face), at(w, v + 4, face), at(-w, v + 4, face)], SUN)
    # A golden crest with a blue stone at its top.
    for side in (-1, 1):
        s = Canvas()
        s.poly([at(0, HIGH - 26, face), at(side * 30, HIGH - 8, face), at(side * 44, HIGH + 26, face), at(side * 22, HIGH + 8, face), at(0, HIGH + 6, face)], GOLD if side * sx > 0 else SUN)
        over(c, s)
    s = Canvas()
    s.poly([at(0, HIGH - 32, face), at(11, HIGH - 12, face), at(0, HIGH + 22, face), at(-11, HIGH - 12, face)], AZURE)
    s.poly([at(0, HIGH - 32, face), at(0, HIGH + 22, face), at(-11 if sx > 0 else 11, HIGH - 12, face)], ICE)
    over(c, s)
    if i == 0:  # the lower half is still in the ground, light where it comes out
        c.rgb, c.on = np.roll(c.rgb, 112, 0), np.roll(c.on, 112, 0)
        c.on[:112] = False
    c.on &= YY < FLOOR + 30 * abs(sy) + 6
    if i == 0:
        c.on &= YY < FLOOR + 2 + (XX - OX) * (sy * .6 / sx if abs(sx) > .3 else 0) * (abs(XX - OX) < 80)
        for k in range(15):
            u = (k / 14 - .5) * 2
            x, y = at(u * 74, 0, 4)
            tongue(c, x, y + 4, -math.pi / 2 + u * .3, 26 + 20 * (k * 7 % 3), 8, 3, (AZURE, ICE, WHITE))
    if i > 6:
        c.on &= shards((i - 6) * .34, 30, 6)
    c.ink(INK)
    return c


def lance(angle, only_tip):
    c, a = Canvas(), math.radians(angle)
    k = seen_length(angle) * .5 + .5
    ux, uy = math.cos(a), math.sin(a)
    at = lambda l, w: (OX + ux * l * k * 1.12 - uy * w * 1.25, OY + uy * l * k * 1.12 + ux * w * 1.25)
    lit = -1 if uy * .6 - ux * .8 < 0 else 1  # the side to the upper left

    def bar(l0, l1, w0, w1, tones):
        s = Canvas()
        s.poly([at(l0, -w0), at(l1, -w1), at(l1, w1), at(l0, w0)], tones[1])
        s.poly([at(l0, -lit * w0 * -.3), at(l1, -lit * w1 * -.3), at(l1, -lit * -w1), at(l0, -lit * -w0)], tones[2])
        s.poly([at(l0, lit * w0 * .55), at(l1, lit * w1 * .55), at(l1, lit * w1 * .8), at(l0, lit * w0 * .8)], tones[3])
        s.poly([at(l0, -lit * w0 * .5), at(l1, -lit * w1 * .5), at(l1, -lit * w1), at(l0, -lit * w0)], tones[0])
        over(c, s)
    gold, white = (UMBER, BRASS, GOLD, PALE), (SHADE, SILVER, SNOW, WHITE)
    if not only_tip:
        bar(-150, 0, 7, 9, gold)
        for l in (-128, -96, -64, -32):
            bar(l, l + 12, 9.5, 10, white)
        s = Canvas()
        s.poly([at(-150, 0), at(-160, 11), at(-176, 0), at(-160, -11)], AZURE)
        s.poly([at(-150, 0), at(-160, 11 * lit), at(-176, 0)], ICE)
        over(c, s)
    else:
        bar(-22, 0, 8.6, 9, gold)
    # A guard of three feathers on each side, swept back.
    for side in (-lit, lit):
        for j, (long, off) in enumerate(((58, 0), (46, 9), (34, 18))):
            s = Canvas()
            l0 = 18 - off
            pts = [at(l0, side * 7), at(l0 - 8, side * 22), at(l0 - long, side * (45 - j * 8)), at(l0 - long * .66, side * (24 - j * 4)), at(l0 - 20, side * 7)]
            s.poly(pts, SKY if side == lit else AZURE)
            s.poly([pts[0], pts[1], pts[2], at(l0 - long * .5, side * 27)], ICE if side == lit else SKY)
            over(c, s)
    bar(2, 34, 15, 11, gold)
    # The blade: a long leaf, a blue stone in it, a ridge down the middle.
    leaf = [(26, 9), (44, 25), (66, 28), (100, 19), (132, 8), (156, 0)]
    s = Canvas()
    s.poly([at(l, w) for l, w in leaf] + [at(l, -w) for l, w in leaf[::-1]], SILVER)
    s.poly([at(l, lit * w) for l, w in leaf] + [at(l, 0) for l, w in leaf[::-1]], SNOW)
    s.poly([at(l, -lit * w) for l, w in leaf] + [at(l, -lit * w * .62) for l, w in leaf[::-1]], SHADE)
    s.poly([at(l, lit * w * .94) for l, w in leaf[1:]] + [at(l, lit * w * .66) for l, w in leaf[:0:-1]], WHITE)
    for grow, tone in ((1.25, BRASS), (1.05, SUN), (.8, DEEP), (.6, AZURE)):
        s.poly([at(68 - 34 * grow, 0), at(62, 12 * grow), at(68 + 40 * grow, 0), at(62, -12 * grow)], tone)
    s.poly([at(48, 0), at(62, 7 * lit), at(92, 0)], ICE)
    over(c, s)
    c.ink(INK)
    if only_tip:  # its rear end is still light
        rng = random.Random(3)
        x, y = at(-26, 0)
        for j in range(16):
            b = j / 16 * math.tau + rng.uniform(-.1, .1)
            tongue(c, x, y, b, rng.uniform(26, 48), 8, 3, (SKY, ICE, WHITE))
        for share, tone in ((26, SKY), (22, ICE), (17, WHITE)):
            c.dot(x, y, 28, lambda X, Y: np.hypot(X - x, Y - y) < share + 2.5 * np.sin(np.arctan2(Y - y, X - x) * 8), tone)
        c.ink(AZURE)
    return c


def burst(i):
    """Four long points and many short ones; from the third picture on hollow."""
    c = Canvas()
    r, thin = (70, 118, 134, 148, 160, 168)[i], (1.2, 1.4, 1.5, 1.2, .8, .45)[i]
    for k in range(24):
        a = k / 24 * math.tau
        long, tones = (r * 1.26, (BRASS, SUN, WHITE)) if k % 6 == 0 else (r * .94, (AZURE, ICE, WHITE)) if k % 6 == 3 else (r * (.86 if k % 2 else .74), (DEEP, SKY, WHITE) if k % 2 else (BRASS, GOLD, PALE))
        start = r * (.08 if i < 2 else .3 + .08 * i)
        wide = (17 if k % 3 == 0 else 11) * thin
        for share, tone in zip((1, .66, .32), tones):
            p = lambda l, w: (OX + math.cos(a) * l - math.sin(a) * w, OY + (math.sin(a) * l + math.cos(a) * w) * .9)
            c.poly([p(start, 0), p(start + (long - start) * .3, wide * share), p(start + (long - start) * (.72 + .28 * share), 0), p(start + (long - start) * .3, -wide * share)], tone)
    if i < 2:
        d = np.abs(XX - OX) ** .9 + np.abs(YY - OY) ** .9
        for share, tone in ((.9, SKY), (.74, ICE), (.58, WHITE)):
            c.put(d < (r * share) ** .9, tone)
    c.ink(INK)
    return c


def feather(i):
    c, a = Canvas(), (.4, 1.3, 2.5)[i]
    x, y = OX - math.cos(a) * 15, OY - math.sin(a) * 15
    tongue(c, x, y, a, 32, 7.5, 6, (AZURE, SKY, WHITE))
    c.ink(INK)
    return c


def glint(i):
    c, r = Canvas(), (13, 9, 5)[i]
    for grow, tone in ((1, GOLD), (.68, PALE), (.36, WHITE)):
        c.put((np.abs(XX - OX) / (r * grow)) ** .7 + (np.abs(YY - OY) / (r * grow)) ** .7 < 1, tone)
    c.ink(BRASS)
    return c


def main():
    clips = {f'gate-{way}': [(gate, way, i) for i in range(9)] for way in WAYS}
    bake('lance-gate', {**clips, 'lance': [(lance, a, False) for a in ANGLES], 'tip': [(lance, a, True) for a in ANGLES], 'burst': [(burst, i) for i in range(6)], 'feather': [(feather, i) for i in range(3)], 'glint': [(glint, i) for i in range(3)]})


if __name__ == '__main__':
    main()
