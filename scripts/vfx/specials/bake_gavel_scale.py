"""Bakes the scales and the gavel of the angel lancer's special (AW33, move 398) into the pixel part pack `gavel-scale`.

    python scripts/vfx/specials/bake_gavel_scale.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  scale             golden scales with white wings, behind the foe; they stand on the floor 90 below the pivot, a blue stone lies on
                    the right pan: rise (2), level (1), feathers come on the left pan and it sinks (4), swings on (1), lit (1), to
                    pieces (3); 12
  gavel             a giant golden gavel, the pivot is the end of its handle, the head to the upper left: raised (1), drawn back (1),
                    swings (3), on the floor and hot (1), lies (1), to pieces (3); 10
  ring              the ring of light that runs out over the floor (5)
  burst             the blow: feathers of light, hollow (7)
  feather, chip, spark   what falls and flies (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, rgb, tongue

INK, UMBER, BRONZE, OCHRE, GOLD, YELLOW, CREAM = rgb('1e1218', '5e3c1c', '94682a', 'c89840', 'ecc060', 'ffe08c', 'fff8d0')
SHADE, LILAC, MIST, SNOW, WHITE = rgb('6c628c', '9c94c4', 'c8c4e4', 'ece8f8', 'ffffff')
NAVY, BLUE, AZURE, ICE = rgb('1a2470', '2850dc', '5c98ff', 'd0e8ff')
FLOOR, ARM, BEAM, CHAIN = OY + 90, 112, 226, 116
TILT = (0, 0, 0, 5, 10, 15, 20, 25, 20, 20, 20, 20)
LAIN = (0, 0, 0, 1, 3, 5, 7, 8, 8, 8, 8, 8)
X, Y = XX - OX, YY - OY
METAL = (UMBER, BRONZE, OCHRE, GOLD, YELLOW, CREAM)


def quill(c, x, y, a, long, wide, curl=0, tones=(MIST, SNOW, WHITE), vane=True):
    """A white feather with a shaft and a cut in its vane."""
    tongue(c, x, y, a, long + 3, wide + 2, curl, (INK,))
    tongue(c, x, y, a, long, wide, curl, tones)
    if vane and long > 16:
        q = lambda k, off: (x + math.cos(a) * long * k - math.sin(a) * (off + curl * k * k), y + math.sin(a) * long * k + math.cos(a) * (off + curl * k * k))
        near_line(c, *q(-.12, 0), *q(.7, 0), .7, LILAC)
        c.poly([q(.52, wide * .3), q(.62, wide * 1.1), q(.46, wide * 1.1)], SHADE)


def rod(c, x0, y0, x1, y1, r, tones=(BRONZE, OCHRE, GOLD, CREAM)):
    near_line(c, x0, y0, x1, y1, r + 2, INK)
    for k, tone in enumerate(tones):
        near_line(c, x0 - k * r * .16, y0 - k * r * .18, x1 - k * r * .16, y1 - k * r * .18, r * (1 - k * .26), tone)


def gem(c, x, y, r, tall=1.3):
    for sh, tone in ((1.5, INK), (1.24, OCHRE), (1.12, YELLOW), (.94, INK), (.8, NAVY), (.68, BLUE)):
        c.put(np.abs(XX - x) + np.abs(YY - y) / tall < r * sh, tone)
    c.poly([(x - r * .62, y), (x, y - r * .62 * tall), (x, y)], AZURE)
    c.poly([(x - r * .4, y - r * .1), (x, y - r * .5 * tall), (x - r * .05, y - r * .1)], ICE)


def scale(i):
    c = Canvas()
    tilt, lit = math.radians(TILT[i]), i in (7, 8)
    metal = METAL if not lit else (BRONZE, OCHRE, GOLD, YELLOW, CREAM, WHITE)
    cx, top = OX, FLOOR - BEAM
    # White wings behind the top of the column.
    for m in (-1, 1):
        for k in range(7):
            a = -math.pi / 2 + m * (1.78 - k * .215)
            quill(c, cx + m * (8 + k * .5), top + 10 - k * 1.5, a, 60 + 7 * math.sin(k / 6 * math.pi) + k * 2, 11, -12 * m, (MIST, SNOW, WHITE) if m < 0 else (LILAC, MIST, SNOW), k % 2 == 0)
        for k in range(4):
            quill(c, cx + m * 5, top + 8 - k * 2, -math.pi / 2 + m * (1.6 - k * .34), 32, 6.5, -4 * m, (OCHRE, GOLD, CREAM), False)
    # The foot and the column.
    for k, (w, h, y) in enumerate(((62, 12, 0), (48, 11, 12), (33, 12, 23))):
        q = X / w
        body = (np.abs(X) < w) & (YY > FLOOR - y - h) & (YY <= FLOOR - y)
        c.put((np.abs(X) < w + 2) & (YY > FLOOR - y - h - 2) & (YY <= FLOOR - y), INK)
        for lo, tone in ((2, metal[1]), (.55, metal[2]), (.1, metal[3]), (-.35, metal[4]), (-.62, metal[3])):
            c.put(body & (q < lo), tone)
        c.put(body & (YY < FLOOR - y - h + 2.4), metal[5] if k < 2 else metal[4])
    for y0, y1, w in ((35, 214, 9.5),):
        body = (np.abs(X) < w) & (YY > FLOOR - y1) & (YY < FLOOR - y0)
        c.put((np.abs(X) < w + 2.2) & (YY > FLOOR - y1) & (YY < FLOOR - y0), INK)
        for lo, tone in ((9, LILAC), (5, MIST), (1.5, SNOW), (-3, WHITE), (-7.4, MIST)):
            c.put(body & (X < lo), tone)
        c.put(body & (np.abs((X * .9 + YY) % 34 - 17) < 3.4), metal[3])
        c.put(body & (np.abs((X * .9 + YY) % 34 - 17) < 1.4), metal[5])
    for y, w in ((42, 16), (122, 15), (200, 17)):
        rod(c, cx - w, FLOOR - y, cx + w, FLOOR - y, 5.4)
    gem(c, cx, FLOOR - 122, 12)
    # The chains and the pans; the left one takes the feathers.
    for m in (1, -1):
        ex, ey = cx + m * ARM * math.cos(tilt), top - m * ARM * math.sin(tilt)
        px, py = ex, ey + CHAIN
        for s in (-1, 1, 0):  # the chains, link by link
            for n in range(13):
                k = n / 12
                x, y = ex + s * 40 * k, ey + 6 + (CHAIN - 8 - (7 if s else -2)) * k
                c.dot(x, y, 6, lambda A, B: np.hypot(A - x, (B - y) * .75) < 4.2, INK)
            for n in range(13):
                k = n / 12
                x, y = ex + s * 40 * k, ey + 6 + (CHAIN - 8 - (7 if s else -2)) * k
                c.dot(x, y, 5, lambda A, B: np.hypot(A - x, (B - y) * .75) < 2.7, metal[4] if n % 2 else metal[2])
        in_pan = lambda g: ((XX - px) / (46 + g)) ** 2 + ((YY - py + 2) / (30 + g)) ** 2 < 1
        lip = lambda g: ((XX - px) / (47 + g)) ** 2 + ((YY - py) / (11 + g)) ** 2 < 1
        c.put(in_pan(2.4) & (YY > py), INK)
        for g, dx, tone in ((0, 0, metal[1]), (-3, -4, metal[2]), (-8, -9, metal[3]), (-15, -13, metal[4])):
            c.put((((XX - px - dx) / (46 + g)) ** 2 + ((YY - py + 2) / (30 + g)) ** 2 < 1) & in_pan(0) & (YY > py), tone)
        for g, tone in ((2, INK), (0, metal[4]), (-2, metal[5]), (-3.6, INK), (-5, metal[1])):
            c.put(lip(g), tone)
        c.put(lip(-5) & (YY > py + 1), metal[2])
        if m > 0:  # the stone
            for grow, tone in ((2.4, INK), (0, NAVY)):
                c.poly([(px - 17 - grow, py - 12), (px - 8, py - 27 - grow), (px + 9, py - 27 - grow), (px + 18 + grow, py - 12), (px + 4, py + 6 + grow), (px - 4, py + 6 + grow)], tone)
            c.poly([(px - 17, py - 12), (px - 8, py - 27), (px - 1, py - 14), (px - 3, py + 6)], AZURE)
            c.poly([(px - 1, py - 14), (px - 8, py - 27), (px + 9, py - 27), (px + 7, py - 14)], ICE)
            c.poly([(px - 1, py - 14), (px + 7, py - 14), (px + 2, py + 6), (px - 3, py + 6)], BLUE)
        else:
            rng = random.Random(6)
            for n in range(LAIN[i]):
                a = (-.5, -2.6, -.9, -2.2, -1.5, -.3, -2.8, -1.2)[n]
                quill(c, px + rng.uniform(-14, 14) - math.cos(a) * 12, py + 2 - n * 2.2, a, 40 + rng.uniform(-3, 6), 8, 6 if n % 2 else -6)
        # The front of the lip and a pendant.
        c.put(lip(2) & ~lip(-4.6) & (YY > py + 1), INK)
        c.put(lip(0) & ~lip(-3.4) & (YY > py + 1), metal[4])
        c.put(lip(-.6) & ~lip(-2.2) & (YY > py + 1) & (XX < px + 14), metal[5])
        rod(c, px, py + 30, px, py + 37, 3)
        gem(c, px, py + 17, 6, 1.1)
    # The beam, a bow of gold that is thick in the middle.
    ux, uy = math.cos(tilt), -math.sin(tilt)
    s, v = X * ux + (YY - top) * uy, -X * uy + (YY - top) * ux
    bow = v + 9 * np.cos(np.clip(s / ARM, -1, 1) * math.pi) - 4
    thick = 8.5 - 4 * np.abs(s / ARM)
    for g, d, tone in ((2.4, 0, INK), (0, 0, metal[2]), (-1.2, -1, metal[3]), (-2.8, -2, metal[5])):
        c.put((np.abs(s) < ARM + g) & (np.abs(bow - d) < thick + g), tone)
    for m in (-1, 1):
        ex, ey = cx + m * ARM * ux, top + m * ARM * uy
        for r, d, tone in ((9.4, 0, INK), (7.4, 0, metal[2]), (5.6, -1, metal[4]), (2.6, -2, metal[5])):
            c.put(np.hypot(XX - ex - d, YY - ey - d) < r, tone)
    # Its crown: three golden points and a stone where the beam turns.
    for m, long in ((-1, 27), (1, 27), (0, 40)):
        for g, tone in ((2.4, INK), (0, metal[2] if m > 0 else metal[3])):
            c.poly([(cx + m * 11 - 6 - g, top - 8), (cx + m * 20, top - 10 - long - g * 2), (cx + m * 11 + 6 + g, top - 8)], tone)
        c.poly([(cx + m * 11 - 5, top - 9), (cx + m * 20, top - 9 - long), (cx + m * 11, top - 9)], metal[5])
    for r, d, tone in ((18, 0, INK), (15.6, 0, metal[2]), (13.4, -1, metal[4])):
        c.put(np.hypot(X - d, YY - top - d) < r, tone)
    gem(c, cx, top, 8, 1.1)
    if i < 2:  # it comes out of the floor
        down = (170, 70)[i]
        c.on, c.rgb = np.roll(c.on, down, 0), np.roll(c.rgb, down, 0)
        c.on[:down] = False
        c.on &= YY < FLOOR + 2 * np.sin(XX * .5)
    if i > 8:
        c.on &= shards((i - 8) * .24, 28, 8)
    c.ink(INK)
    return c


SWING = (-95, -72, -112, -142, -168, -180, -180, -180, -180, -180)
REACH, HEAD = 134, 50


def gavel(i):
    c, a = Canvas(), math.radians(SWING[i])
    hot = i == 5
    metal = METAL if not hot else (OCHRE, GOLD, YELLOW, CREAM, WHITE, WHITE)
    ux, uy, sx, sy = math.cos(a), math.sin(a), math.sin(a), -math.cos(a)  # along the handle; the way it strikes
    u, v = X * ux + Y * uy, X * sx + Y * sy
    at = lambda p, q: (OX + ux * p + sx * q, OY + uy * p + sy * q)
    if i in (3, 4):  # light left behind by the head
        behind, d = (np.arctan2(Y, X) - a + math.pi) % math.tau - math.pi, np.hypot(X, Y)
        for off, w, far in ((-30, 9, .9), (2, 15, 1.25), (33, 9, 1)):
            for share, tone in ((1, OCHRE), (.7, YELLOW), (.36, WHITE)):
                c.put((behind > 0) & (behind < far) & (np.abs(d - REACH - off) < w * share * (1 - behind / far)), tone)
        c.ink(BRONZE)
    def bar(p0, p1, r, tones, axis=0):
        """A round bar: along the handle (axis 0) or along the way it strikes (axis 1)."""
        w, q, l = (u, v, -.6 * sx - .8 * sy) if not axis else (v, u - REACH, -.6 * ux - .8 * uy)
        on = (w > p0) & (w < p1) & (np.abs(q) < r)
        c.put((w > p0 - 2.2) & (w < p1 + 2.2) & (np.abs(q) < r + 2.2), INK)
        n = np.clip(q / r, -1, 1)
        light = n * l * .85 + np.sqrt(1 - n * n) * .62
        for k, tone in enumerate(tones):
            c.put(on & (light > -.5 + k * 1.42 / len(tones)) | on & (k == 0), tone)
    white = (SHADE, LILAC, MIST, SNOW, WHITE) if not hot else (MIST, SNOW, WHITE, WHITE, WHITE)
    # The handle: white with golden bands, a stone at its end.
    bar(6, REACH - 20, 8.6, white)
    for p, w, r in ((11, 8, 12), (38, 4, 11), (66, 4, 11), (REACH - 43, 9, 13)):
        bar(p, p + w, r, metal[1:])
    gem(c, OX, OY, 12, 1)
    # A golden point beyond the head.
    for g, tone in ((2.4, INK), (0, metal[2])):
        c.poly([at(REACH + 28, -11 - g), at(REACH + 54 + g * 2, 0), at(REACH + 28, 11 + g)], tone)
    c.poly([at(REACH + 28, -10 if ux * 0 - sy > 0 else 10), at(REACH + 53, 0), at(REACH + 28, 0)], metal[4])
    # The head, a drum lying across.
    bar(-34, 34, 34, white, 1)
    for p0, p1, r, tones in ((-35, -28, 37, metal[1:]), (28, 35, 37, metal[1:]), (-HEAD, -37, 42, metal), (37, HEAD, 42, metal)):
        bar(p0, p1, r, tones, 1)
    for m in (-1, 1):  # grooves in the outer bands
        c.put((np.abs(v - m * 43.5) < 1) & (np.abs(u - REACH) < 41), UMBER if not hot else OCHRE)
    # The end that is turned up shows its face.
    if -sy < 0 or i > 2:
        for g, tone in ((2.2, INK), (0, metal[4]), (-4, metal[2]), (-7, metal[3])):
            c.put(((u - REACH) / (42 + g)) ** 2 + ((v + HEAD) / (9 + g * .6)) ** 2 < 1, tone)
    # Its sign: a blue stone in a golden star.
    for k in range(8):
        b = k / 8 * math.tau
        long = 27 if k % 2 == 0 else 17
        for g, tone in ((2, INK), (0, metal[3] if k in (0, 1, 2, 7) else metal[4])):
            hub = (REACH, 0)
            c.poly([at(hub[0] + math.cos(b - .5) * (9 + g), hub[1] + math.sin(b - .5) * (9 + g)), at(hub[0] + math.cos(b) * (long + g * 2), hub[1] + math.sin(b) * (long + g * 2)), at(hub[0] + math.cos(b + .5) * (9 + g), hub[1] + math.sin(b + .5) * (9 + g))], tone)
    gem(c, *at(REACH, 0), 10, 1)
    if i > 6:
        c.on &= shards((i - 6) * .24, 28, 5)
    c.ink(INK)
    return c


def ring(i):
    """Light that runs out over the floor in points, broad at first, then thin."""
    c = Canvas()
    r, w = (52, 92, 128, 158, 180)[i], (24, 24, 18, 11, 6)[i]
    y = Y / .42
    a, d = np.arctan2(y, X), np.hypot(X, y)
    n = 22
    point = np.abs(((a / math.tau * n + i * .5) % 1) - .5) * 2
    out = r + w * (.4 + 1.1 * (1 - point) ** 1.3)
    for g, tone in ((4, BRONZE), (0, GOLD), (-w * .22, YELLOW), (-w * .42, WHITE)):
        c.put((d > r - w * .55 - g) & (d < out + g), tone)
    if i > 2:
        c.on &= point < (.86, .62)[i - 3]
    c.ink(UMBER)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(17)
    r = (50, 82, 88, 97, 106, 113, 119)[i]
    n = 24
    for k in range(n):
        a = k / n * math.tau + rng.uniform(-.05, .05)
        start, long = r * (.2 if i < 2 else .52 + .07 * i), r * (.78 if k % 2 == 0 else .5) * (1 if i < 4 else .64)
        w = (17, 18, 14, 11, 8, 6, 4)[i]
        x, y = OX + math.cos(a) * start, OY + math.sin(a) * start * .92
        if k % 2 == 0:
            quill(c, x, y, a, long, w * .95, 9, (LILAC, SNOW, WHITE) if k % 4 else (NAVY, BLUE, ICE), False)
        else:
            tongue(c, x, y, a, long, w * .8, -5, (OCHRE, YELLOW, WHITE))
    if i < 2:
        a = np.arctan2(Y, X)
        q = np.hypot(X, Y / .92) / (1 + .22 * np.abs(((a * 12 / math.tau) % 1) * 2 - 1))
        for share, tone in ((.76, GOLD), (.64, YELLOW), (.5, CREAM), (.36, WHITE)):
            c.put(q < r * share, tone)
    c.ink(INK)
    return c


def feather(i):
    c, a = Canvas(), (.35, .05, -.3, .02)[i] + math.pi
    quill(c, OX - math.cos(a) * 22, OY - math.sin(a) * 22 + 3, a, 46, (10, 8, 10, 9)[i], (8, 5, -7, 3)[i])
    c.ink(INK)
    return c


def chip(i):
    c, a = Canvas(), i * 1.3 + .4
    p = lambda b, r: (OX + math.cos(a + b) * r, OY + math.sin(a + b) * r)
    dark, light, edge = ((BRONZE, GOLD, CREAM), (LILAC, SNOW, WHITE), (OCHRE, YELLOW, WHITE), (NAVY, BLUE, ICE))[i]
    c.poly([p(0, 15), p(1.7, 8), p(3.1, 11), p(4.5, 8)], dark)
    c.poly([p(0, 13), p(3.1, 9), p(4.5, 7)], light)
    c.poly([p(0, 15), p(1.7, 8), p(1.4, 4)], edge)
    c.ink(INK)
    return c


def spark(i):
    c, r = Canvas(), (9, 7, 5, 3.2)[i]
    for share, tone in ((1, OCHRE), (.76, YELLOW), (.42, WHITE)):
        c.put(np.sqrt(np.abs(X) / .8) + np.sqrt(np.abs(Y)) < math.sqrt(r * share * 1.7), tone)
    c.ink(INK)
    return c


def main():
    counts = {'scale': (scale, 12), 'gavel': (gavel, 10), 'ring': (ring, 5), 'burst': (burst, 7), 'feather': (feather, 4), 'chip': (chip, 4), 'spark': (spark, 4)}
    bake('gavel-scale', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
