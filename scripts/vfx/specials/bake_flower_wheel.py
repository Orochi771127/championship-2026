"""Bakes the ferris wheel of the flower fairy's special (AW27, move 386) into the pixel part pack `flower-wheel`.

    python scripts/vfx/specials/bake_flower_wheel.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  wheel             the bare wheel, its hub a flower with a star: unfolds from the top like a fan (3), turns 7.5 degrees each
                    picture (6), white (1); 10
  stand             its two legs, the axle at the pivot, the floor 128 below: grows (1), stands (1), to pieces (2); 4
  moon, lantern     the cars, hung up at the pivot: a silver crescent with a star in it, a flower upside down: small, dark, lit (3 each)
  saw               the wheel with crescent blades for cars, turns 11.25 degrees each picture (4), to pieces (3); 7
  burst             the blow: a flower of light and moons that opens, hollow (7)
  bloom             a flower on the floor: bud, half open, open, withers (4)
  petal, glint      loose petals and sparks (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb, tongue

INK, UMBER, BRONZE, GOLD, STRAW, CREAM = rgb('24101e', '734d46', 'b4844a', 'e8b458', 'f8d17a', 'fff0cc')
DUSK, PLUM, VIOLET, LILAC, PINK, BLUSH = rgb('3c2058', '7440a8', 'a066e0', 'c998f7', 'e8c4f4', 'fbe4f0')
LEAD, STEEL, SILVER, PEARL, WHITE = rgb('54507c', '8480b0', 'b8b6dc', 'e6e6f8', 'ffffff')
LEAF, MOSS = rgb('4c9c6c', '2c6450')
X, Y = XX - OX, YY - OY
Q, A = np.hypot(X, Y), np.arctan2(Y, X)
GOLDS, SILVERS, VIOLETS = (UMBER, BRONZE, GOLD, STRAW, CREAM), (LEAD, STEEL, SILVER, PEARL, WHITE), (DUSK, PLUM, VIOLET, LILAC, PINK)


def onto(c, s, ink=INK):
    c.put(grown(s.on), ink)
    c.rgb[s.on] = s.rgb[s.on]


def hoop(c, r, w, tones):
    """A round bar bent to a ring, lit from the upper left."""
    s = (Q - r) / w
    lit = s * np.cos(A + 2.2) + .12
    step = np.clip(np.floor((lit + .8) / 1.6 * len(tones)), 0, len(tones) - 1).astype(int)
    c.put(np.abs(Q - r) < w + 1.3, INK)
    for k, tone in enumerate(tones):
        c.put((np.abs(s) < 1) & (step == k), tone)


def bar(c, x0, y0, x1, y1, r, tones):
    near_line(c, x0, y0, x1, y1, r + 1.3, INK)
    near_line(c, x0, y0, x1, y1, r, tones[1])
    near_line(c, x0 - .7, y0 - .7, x1 - .7, y1 - .7, max(.8, r * .5), tones[3])


def star5(c, x, y, r, turn, tones):
    p = lambda k, s: (x + math.cos(turn + k * math.pi / 5) * r * s * (1 if k % 2 == 0 else .48), y + math.sin(turn + k * math.pi / 5) * r * s * (1 if k % 2 == 0 else .48))
    for s, tone in ((1.3, INK), (1, tones[0]), (.72, tones[1]), (.4, tones[2])):
        c.poly([p(k, s) for k in range(10)], tone)


def structure(c, turn):
    """Rims, spokes and hub, turned by `turn`."""
    at = lambda r, a: (OX + math.cos(a + turn) * r, OY + math.sin(a + turn) * r)
    for k in range(16):  # the lattice between the two rims
        a = k * math.pi / 8
        bar(c, *at(64, a), *at(88, a + math.pi / 16), 1.4, SILVERS)
        bar(c, *at(64, a + math.pi / 8), *at(88, a + math.pi / 16), 1.4, SILVERS)
    for k in range(8):
        a = k * math.pi / 4
        for off in (-.1, .1):
            bar(c, *at(14, a + off * 5), *at(90, a + off * .55), 2, GOLDS)
        s, (x, y) = Canvas(), at(42, a)  # a leaf on each spoke
        for side in (-1, 1):
            tongue(s, x, y, a + turn + side * .7, 19, 5.5, side * 4, (MOSS, LEAF))
        onto(c, s)
    hoop(c, 65, 3.6, VIOLETS)
    hoop(c, 91, 5.6, GOLDS)
    for k in range(16):
        x, y = at(91, k * math.pi / 8)
        for r, tone in ((5.4, INK), (4, LILAC if k % 2 else CREAM), (2, WHITE)):
            c.dot(x, y, r + 1, lambda P, S: np.hypot(P - x + (r < 3), S - y + (r < 3)) < r, tone)
    for k in range(8):  # the flower at the hub
        s, a = Canvas(), k * math.pi / 4 + turn + math.pi / 8
        lit = math.cos(a + 2.2) > -.2
        tongue(s, OX + math.cos(a) * 5, OY + math.sin(a) * 5, a, 31, 10.5, 0, (PLUM, VIOLET, LILAC) if not lit else (VIOLET, LILAC, PINK))
        onto(c, s)
    star5(c, OX, OY, 15, turn - math.pi / 2, (BRONZE, STRAW, WHITE))


def whiten(c):
    bright = c.rgb.max(axis=2)
    edge, mid = c.on & (bright < 90), c.on & (bright >= 90) & (bright < 200)
    c.put(c.on & ~edge & ~mid, WHITE); c.put(mid, BLUSH); c.put(edge, LILAC)


def wheel(i):
    c = Canvas()
    structure(c, 0 if i < 3 else math.radians((i - 3) % 6 * 7.5))
    if i < 3:
        far = np.abs((A + math.pi / 2 + math.pi) % math.tau - math.pi)
        c.on &= (far < (.5, 1.35, 2.4)[i]) | (Q < 34)
    if i == 9:
        whiten(c)
    c.ink(INK if i != 9 else VIOLET)
    return c


def stand(i):
    c = Canvas()
    foot = 128
    for side in (-1, 1):
        bar(c, OX, OY, OX + side * 66, OY + foot - 6, 5, GOLDS)
        for k in range(4):  # a vine round it
            t = .24 + k * .2
            s = Canvas()
            tongue(s, OX + side * 66 * t, OY + foot * t, -.6 if (k + (side > 0)) % 2 else math.pi + .5, 19, 6, 4, (MOSS, LEAF))
            onto(c, s)
        x, y = OX + side * 66, OY + foot - 4
        c.poly([(x - 17, y + 5), (x - 11, y - 7), (x + 11, y - 7), (x + 17, y + 5)], INK)
        c.poly([(x - 15, y + 4), (x - 10, y - 5), (x + 10, y - 5), (x + 15, y + 4)], VIOLET)
        c.poly([(x - 15, y + 4), (x - 10, y - 5), (x + 1, y - 5), (x - 2, y + 4)], LILAC)
    bar(c, OX - 43, OY + 84, OX + 43, OY + 84, 3.4, SILVERS)
    if i == 0:
        c.on &= Y > 52 + 6 * np.sin(X * .3)
    if i > 1:
        c.on &= shards((i - 1) * .36, 17, 5)
    c.ink(INK)
    return c


def moon(i):
    c = Canvas()
    k = (.55, 1, 1)[i]
    y0 = 30 * k
    near_line(c, OX, OY, OX - 18 * k, OY + y0, 1.2, STEEL)
    near_line(c, OX, OY, OX + 18 * k, OY + y0, 1.2, STEEL)
    q, hole = np.hypot(X, Y - y0 + 2), np.hypot(X, Y - y0 + 14 * k)
    boat = (q < 25 * k) & (hole > 23 * k) & (Y > y0 - 13 * k)
    c.put(boat, SILVER)
    c.put(boat & (X < -2), PEARL)
    c.put(boat & (hole < 25.4 * k), WHITE)
    c.put(boat & (q > 21 * k) & (X > -8), STEEL)
    if i:
        for px, py, r in ((-9, 14, 2.6), (4, 18, 3), (12, 12, 2)):
            c.put(boat & (np.hypot(X - px, Y - y0 - py + 2) < r), STEEL)
    c.ink(INK)
    if i == 2:  # its star is lit
        for b in range(8):
            tongue(c, OX + math.cos(b * math.pi / 4) * 8, OY + y0 - 6 + math.sin(b * math.pi / 4) * 8, b * math.pi / 4, 16 if b % 2 else 12, 3.6, 0, (GOLD, CREAM))
    star5(c, OX, OY + y0 - 6 * k, (9, 14, 15)[i], -math.pi / 2, (GOLD, CREAM, WHITE) if i == 2 else (DUSK, PLUM, VIOLET))
    c.ink(INK if i < 2 else BRONZE)
    return c


def lantern(i):
    c, k = Canvas(), (.55, 1, 1)[i]
    near_line(c, OX, OY, OX, OY + 8 * k, 1.4, BRONZE)
    if i == 2:  # light under it
        for b in range(5):
            tongue(c, OX + (b - 2) * 7, OY + 40, math.pi / 2 - (b - 2) * .3, 24 - abs(b - 2) * 4, 5, 0, (GOLD, STRAW, WHITE))
        c.ink(BRONZE)
    tones = {-1: (PLUM, VIOLET, LILAC), 1: (DUSK, PLUM, VIOLET), 0: (PLUM, LILAC, PINK)} if i < 2 else {-1: (VIOLET, LILAC, BLUSH), 1: (PLUM, VIOLET, PINK), 0: (LILAC, STRAW, WHITE)}
    for side in (-1, 1, 0):  # three petals that hang down and turn out at the end
        s = Canvas()
        y = Y - 9 * k
        t = np.clip(y / (36 * k), 0, 1)
        mid = side * (4 + 13 * t ** 1.6) * k
        w = (4 + 9.5 * np.sin(np.clip(t, 0, 1) ** .8 * math.pi * .86)) * k
        on = (y > 0) & (np.abs(X - mid) < w) & (y < (40 - 10 * ((X - mid) / w) ** 2) * k)
        s.put(on, tones[side][0]); s.put(on & (np.abs(X - mid + 1) < w * .72), tones[side][1]); s.put(on & (np.abs(X - mid + 2.4 * k) < w * .3), tones[side][2])
        onto(c, s)
    s = Canvas()
    cap = np.abs(X) + np.abs(Y - 9 * k) * 1.1 < 11 * k
    s.put(cap, BRONZE); s.put(cap & (X < 2), GOLD); s.put(cap & (X < -2) & (Y < 9 * k), CREAM)
    onto(c, s)
    c.put(np.abs(X) + np.abs(Y - 49 * k) < 5.4 * k, STRAW if i < 2 else WHITE)
    c.ink(INK)
    return c


def saw(i):
    c = Canvas()
    turn = math.radians((i % 4) * 11.25)
    for k in range(8):  # crescents, their hollow side turned back
        a = turn + k * math.pi / 4
        x, y = math.cos(a) * 101, math.sin(a) * 101
        tx, ty = -math.sin(a), math.cos(a)
        s = Canvas()
        q, hole = np.hypot(X - x, Y - y), np.hypot(X - x + tx * 15 - math.cos(a) * 5, Y - y + ty * 15 - math.sin(a) * 5)
        on = (q < 34) & (hole > 31)
        s.put(on, SILVER); s.put(on & (q > 27), PEARL); s.put(on & (q > 31), WHITE); s.put(on & (hole < 35), LILAC); s.put(on & (hole < 33), VIOLET)
        onto(c, s)
    structure(c, turn)
    if i > 3:
        c.on &= shards((i - 3) * .25, 22, 8)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(14)
    r = (56, 90, 95, 104, 112, 119, 124)[i]
    for layer in (0, 1):
        for k in range(12):
            a = (k + .5 * layer) / 12 * math.tau + .1 * i * (1 - layer)
            start = r * (.16 if i < 2 else .5 + .07 * i)
            long = r * ((.98 if layer == 0 else .7) * (1 if i < 2 else .74 - .07 * i))
            s = Canvas()
            tongue(s, OX + math.cos(a) * start, OY + math.sin(a) * start * .92, a, long, (22, 24, 20, 16, 12, 8, 5)[i] * (1 if layer else .82), 10 * (i > 1), (PLUM, LILAC, BLUSH) if layer == 0 else (GOLD, STRAW, WHITE) if k % 2 else (VIOLET, PINK, WHITE))
            if s.on.any():
                onto(c, s)
    if i < 2:
        q = Q * (1 + .06 * np.sin(np.arctan2(Y, X) * 8))
        for share, tone in ((.6, GOLD), (.52, STRAW), (.4, WHITE)):
            c.put(q < r * share, tone)
    elif i < 6:  # small crescents between the petals
        for k in range(6):
            a = (k + .25) / 6 * math.tau - .14 * i
            x, y, m = math.cos(a) * r * (.72 + .07 * i), math.sin(a) * r * (.72 + .07 * i) * .92, (15, 14, 12, 9)[i - 2]
            on = (np.hypot(X - x, Y - y) < m) & (np.hypot(X - x + math.cos(a) * m * .5, Y - y + math.sin(a) * m * .5) > m * .86)
            c.put(grown(on), INK); c.put(on, PEARL); c.put(on & (X < x), WHITE)
    c.ink(INK)
    return c


def bloom(i):
    c = Canvas()
    if i == 0:
        tongue(c, OX, OY + 2, -math.pi / 2, 22, 7, 0, (PLUM, LILAC, PINK))
    else:
        for k in range(7):
            a = k / 7 * math.tau + .3
            s, r = Canvas(), (0, 17, 24, 22)[i]
            tongue(s, OX + math.cos(a) * 3, OY + math.sin(a) * 2 - 3, math.atan2(math.sin(a) * .55 - (.5 if i == 1 else .1), math.cos(a)), r * (1 - .25 * abs(math.sin(a))), (0, 5.5, 7.5, 3.6)[i], 0, (PLUM, LILAC, BLUSH) if i < 3 else (DUSK, PLUM, VIOLET))
            onto(c, s)
        c.put(np.hypot(X, (Y + 4) / .7) < (0, 5, 7, 4)[i], GOLD); c.put(np.hypot(X + 1, (Y + 5) / .7) < (0, 3, 4.4, 2)[i], CREAM)
    for side in (-1, 1):
        s = Canvas()
        tongue(s, OX + side * 3, OY + 3, .12 if side > 0 else math.pi - .12, 20, 4.6, side * -4, (MOSS, LEAF))
        c.put(grown(s.on) & ~c.on, INK)
        new = s.on & ~c.on | s.on & (c.rgb.max(axis=2) < 50)
        c.put(new, LEAF)
    c.ink(INK)
    return c


def petal(i):
    c, a = Canvas(), (.4, 1.3, 2.5, -.5)[i]
    tongue(c, OX - math.cos(a) * 10, OY - math.sin(a) * 7, math.atan2(math.sin(a) * 7, math.cos(a) * 10), (24, 18, 24, 20)[i], (7, 7.6, 6, 7.6)[i], (5, -4, -5, 4)[i], ((PLUM, LILAC, PINK), (VIOLET, PINK, WHITE), (BRONZE, STRAW, CREAM), (LILAC, BLUSH, WHITE))[i])
    c.ink(INK)
    return c


def glint(i):
    c, r = Canvas(), (14, 11, 8, 5)[i]
    for share, tone in ((1, LILAC), (.7, STRAW), (.42, WHITE)):
        c.put((np.abs(X) / (r * share)) ** .62 + (np.abs(Y) / (r * share)) ** .62 < 1, tone)
    c.ink(PLUM)
    return c


def main():
    clips = {}
    for name, maker, n in (('wheel', wheel, 10), ('stand', stand, 4), ('moon', moon, 3), ('lantern', lantern, 3), ('saw', saw, 7), ('burst', burst, 7), ('bloom', bloom, 4), ('petal', petal, 4), ('glint', glint, 4)):
        clips[name] = [(maker, i) for i in range(n)]
    bake('flower-wheel', clips)


if __name__ == '__main__':
    main()
