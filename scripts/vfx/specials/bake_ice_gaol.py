"""Bakes the gaol of ice and the lance of the frost-hell devil wing's special (MA01, move 294) into the pixel part pack `ice-gaol`.

    python scripts/vfx/specials/bake_ice_gaol.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  rime              frost on the floor in long points: grows (4), melts (3); 7
  pillar, bar       a pillar of ice for the back and a thin one for the front, the pivot is its foot: rises (3), stands (2),
                    white (1), falls to pieces (4); 10 each
  hoop-b, hoop-f    the thorny hoop that ties the pillars, its far and its near half: grows (2), whole (1), breaks (2); 5 each
  wing              one frost wing, its root on the back is 130 right of and 100 below the pivot: unfolds (4), open (2), frozen white (1), folds up (1); 8
  lance-<angle>     the lance, 230 long, on the screen from -90 to 90 by 15 degrees; 1 each
  burst             the blow: points of ice, hollow (7)
  shard             what flies (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import ANGLES, OX, OY, XX, YY, Canvas, bake, rgb

INK, NIGHT, PLUM, IRIS, LILAC, SKY, FROST, WHITE = rgb('15121e', '2c2738', '4a4468', '6468d0', '8f95ff', 'a4d6fa', 'd2f0ff', 'ffffff')
STEEL, BONE = rgb('5f86c8', 'e4dce6')
ICE = (IRIS, LILAC, SKY, FROST, WHITE)
COLD = (LILAC, SKY, FROST, WHITE, WHITE)
FLOOR = OY + 100  # tall things stand on this line, and their pivot is 100 above it


def prism(c, x, y, a, long, wide, tones=ICE, tip=.3, root=.8, flat_end=False):
    """A crystal from its root at (x, y): three long faces and a cut point, lit from the upper left."""
    ux, uy = math.cos(a), math.sin(a)
    p = lambda k, v: (x + ux * long * k - uy * wide * v, y + uy * long * k + ux * wide * v)
    lit = 1 if uy * .6 - ux * .8 > 0 else -1  # the side that looks to the light
    s, top = 1 - tip, (1, -.1 * lit)
    e, r = .36 * lit, -.42 * lit
    c.poly([p(0, -root), p(s, -1), p(*top), p(s, 1), p(0, root)], tones[0])
    c.poly([p(0, r * root), p(s, r), p(*top), p(s + tip * .1, lit), p(0, lit * root)], tones[1])
    c.poly([p(0, e * root), p(s - tip * .06, e), p(s, lit), p(0, lit * root)], tones[2])
    c.poly([p(s - tip * .06, e), p(*top), p(s, lit)], tones[3])
    c.poly([p(s, r), p(*top), p(s - tip * .06, e)], tones[2])
    c.poly([p(.06, .82 * lit * root), p(s - .06, .86 * lit), p(s - .1, .6 * lit), p(.12, .6 * lit * root)], tones[4])


def blade(c, x, y, a, long, wide, bend, tones, n=12):
    """A long feather of ice: a bent leaf with a ridge, its lit half in lighter tones."""
    left, right, mid = [], [], []
    for k in range(n + 1):
        q = k / n
        b, w = a + bend * q, wide * min(1, .45 + 2.4 * q) * (1 - q ** 2.6)
        nx, ny = -math.sin(b), math.cos(b)
        left.append((x + nx * w, y + ny * w)), right.append((x - nx * w, y - ny * w)), mid.append((x, y))
        x, y = x + math.cos(b) * long / n, y + math.sin(b) * long / n
    lit = right if math.cos(a + bend / 2) * .8 - math.sin(a + bend / 2) * .6 > 0 else left
    g = lambda row, s: [(m[0] + (p[0] - m[0]) * s, m[1] + (p[1] - m[1]) * s) for p, m in zip(row, mid)]
    grow = [(p[0] + (p[0] - m[0]) * 1.9 / max(wide, 1), p[1] + (p[1] - m[1]) * 1.9 / max(wide, 1)) for p, m in zip(left + right[::-1], mid + mid[::-1])]
    c.poly(grow, INK)
    c.poly(left + right[::-1], tones[0])
    c.poly(lit + mid[::-1], tones[1])
    c.poly(g(lit, .86) + g(lit, .4)[::-1], tones[2])


def rime(i):
    c, rng = Canvas(), random.Random(3)
    grow, thin = (.34, .62, .86, 1, 1, 1, 1)[i], (0, 0, 0, 0, .3, .56, .8)[i]
    x, y = XX - OX, (YY - OY) / .42
    a, d = np.arctan2(y, x), np.hypot(x, y)
    n = 26
    edge = np.zeros_like(a)
    for k in range(n):  # one point after the other
        b = k / n * math.tau + rng.uniform(-.08, .08)
        off = np.abs((a - b + math.pi) % math.tau - math.pi)
        edge = np.maximum(edge, rng.uniform(112, 178) * grow - off * 520)
    edge = np.maximum(edge, 84 * grow)
    for lo, tone in ((0, STEEL), (12, SKY), (26, FROST)):
        c.put(d < edge - lo, tone)
    vein = np.abs(np.sin(a * 13 + .5 * np.sin(d * .09))) < .16
    c.put(vein & (d < edge - 16) & (d > 20), WHITE)
    c.put(~vein & (np.sin(a * 13 + 1.1) > .7) & (d < edge - 32), SKY)
    if i > 3:
        c.on &= shards(thin, 22, 5)
    c.ink(INK)
    return c


def column(wide, tall, i):
    c, rng = Canvas(), random.Random(int(wide))
    stand = i < 6
    tones = COLD if i == 5 else ICE
    if stand:
        up = (.3, .66, 1.05, 1, 1, 1)[i]
        # A bundle: thinner crystals lean against the main one.
        for s, share, off in ((-1, .56, .95), (1, .7, .9)):
            prism(c, OX + s * wide * off, FLOOR, -math.pi / 2 + s * .05, tall * share * up, wide * .62, tones, .2)
            c.ink(INK)
        prism(c, OX, FLOOR, -math.pi / 2, tall * up, wide, tones, .2)
        c.ink(INK)
        if i == 4:
            for k in range(3):
                y = FLOOR - tall * (.24 + .24 * k)
                c.poly([(OX - wide * .5, y), (OX + wide * .1, y - 13), (OX + wide * .3, y - 13), (OX - wide * .3, y)], WHITE)
        for k in range(7):  # crystals and snow at its foot
            u = (k / 6 - .5) * 2
            prism(c, OX + u * wide * 1.7, FLOOR + 5 - 3 * abs(u), -math.pi / 2 + u * .7, (20, 30, 24)[k % 3] * min(1, up + .3), 6, tones, .5)
        c.ink(INK)
        return c
    # It comes down in blocks that turn, spread and get smaller.
    q = (.16, .42, .7, .94)[i - 6]
    n = 6
    for k in range(n):
        h, s = (k + .5) / n, 1 if k % 2 else -1
        fall = tall * h * (1 - .2 * q) - 90 * q * q * (.6 + h)
        if fall < 6:
            fall = 6 + rng.uniform(0, 8)
        size = 1 - .72 * q ** 1.4
        a = -math.pi / 2 + s * q * (1.3 + rng.random())
        long = tall / n * 1.35 * size
        x, y = OX + s * q * (14 + 42 * rng.random()) * (1 if wide > 12 else .7), FLOOR - fall
        prism(c, x - math.cos(a) * long / 2, y - math.sin(a) * long / 2, a, long, wide * size, tones if q > .3 else COLD, .4, .7)
    c.ink(INK)
    return c


def hoop(near, i):
    c = Canvas()
    rx, ry, share = 104, 40, (.36, .74, 1, 1, 1)[i]
    x, y = (XX - OX) / rx, (YY - OY) / ry
    side = y > 0 if near else y <= 0
    band = np.abs(np.hypot(x, y) - 1) * np.hypot(x * rx, y * ry) / np.maximum(np.hypot(x, y), .01)
    a = np.arctan2(np.abs(y), x)
    grown_ = (a < share * math.pi / 2) | (a > math.pi - share * math.pi / 2)
    for k in range(9):  # thorns
        b = (k + .5) / 9 * math.pi
        if b < share * math.pi / 2 or b > math.pi - share * math.pi / 2:
            sx, sy = OX + math.cos(b) * rx, OY + (1 if near else -1) * math.sin(b) * ry
            prism(c, sx, sy, -math.pi / 2 + (math.cos(b)) * .8, 25 if k % 2 else 17, 4.6, ICE, .7)
    c.ink(INK)
    twist = np.sin(a * 22 + band * .5)
    for w, tone in ((5.4, INK), (4, IRIS), (3.4, LILAC)):
        c.put(side & grown_ & (band < w), tone)
    c.put(side & grown_ & (band < 3.2) & (twist > -.1), SKY)
    c.put(side & grown_ & (band < 2) & (twist > .5), WHITE)
    if i > 2:
        c.on &= shards((.3, .62)[i - 3], 16, 6)
        c.ink(INK)
    return c


def wing(i):
    """It stands up from the shoulder, to the left: the master looks to the right."""
    c = Canvas()
    open_ = (.1, .4, .74, 1.06, 1, .96, 1, .16)[i]
    size = (.55, .8, .95, 1.04, 1, 1, 1, .92)[i]
    frozen = i > 5
    dark, mid_, light = ((LILAC, SKY, FROST) if frozen else (NIGHT, PLUM, LILAC))
    bx, by = OX + 130, OY + 100
    a0 = -math.pi / 2 - .30 - .22 * open_  # the arm
    ex, ey = bx + math.cos(a0) * 118 * size, by + math.sin(a0) * 118 * size
    a1 = a0 - .74 * open_
    hx, hy = ex + math.cos(a1) * 66 * size, ey + math.sin(a1) * 66 * size
    # Blades from behind to the front: those at the hand are longest.
    rows = []
    for k in range(7):
        q = k / 6
        rx, ry = (bx + (ex - bx) * min(1, q * 1.9), by + (ey - by) * min(1, q * 1.9)) if q < .53 else (ex + (hx - ex) * (q - .53) / .47, ey + (hy - ey) * (q - .53) / .47)
        a = math.pi / 2 + .1 + (.3 + .86 * q) * open_ + (0 if i != 7 else -.05)
        long = (74 + 112 * q ** .8) * size * (.72 + .28 * open_)
        rows.append((rx, ry, a, long, 17 - 3 * q, .22 * open_))
    for k, (x, y, a, long, w, bend) in enumerate(rows):
        blade(c, x, y, a, long, w, -bend, (LILAC, FROST, WHITE) if frozen else ((IRIS, LILAC, SKY) if k % 2 else (LILAC, SKY, FROST)))
    # The dark skin over their roots.
    skin = [(bx + 9, by + 6), (ex + 6, ey), (hx, hy)]
    for k, (x, y, a, long, w, bend) in reversed(list(enumerate(rows))):
        d = .46 if k % 2 else .26
        skin.append((x + math.cos(a - .04) * long * d, y + math.sin(a - .04) * long * d))
    c.poly([(x + (2.5 if x > OX + 70 else -2.5), y + 1) for x, y in skin], INK)
    c.poly(skin, dark)
    cx, cy = sum(p[0] for p in skin) / len(skin), sum(p[1] for p in skin) / len(skin)
    c.poly([(ex + (p[0] - ex) * .72 - 4, ey + (p[1] - ey) * .72 + 5) for p in skin[2:]], mid_)
    # The arm, two bones and a horn-like claw of ice at the bend.
    for (x0, y0, x1, y1, w) in ((bx, by, ex, ey, 11), (ex, ey, hx, hy, 8)):
        a, long = math.atan2(y1 - y0, x1 - x0), math.hypot(x1 - x0, y1 - y0)
        for g, tones in ((2, None), (0, 1)):
            if tones is None:
                blade(c, x0 - math.cos(a) * 6, y0 - math.sin(a) * 6, a, long + 16, w, 0, (INK, INK, INK))
            else:
                blade(c, x0 - math.cos(a) * 6, y0 - math.sin(a) * 6, a, long + 16, w, 0, (SKY, FROST, WHITE) if frozen else (PLUM, STEEL, BONE))
    blade(c, ex, ey + 4, a0 + .5, 52 * size, 9, -1.0, (LILAC, SKY, WHITE))
    blade(c, hx, hy, a1 + .15, 44 * size, 8, -.7, (LILAC, SKY, WHITE))
    c.ink(INK)
    if frozen:
        rng = random.Random(4)
        for _ in range(9 if i == 6 else 5):
            x, y = rng.uniform(OX - 70, OX + 120), rng.uniform(OY - 90, OY + 120)
            r = rng.uniform(4, 9)
            if c.on[int(y), int(x)]:
                c.dot(x, y, r + 1, lambda X, Y: np.sqrt(np.abs(X - x)) + np.sqrt(np.abs(Y - y)) < math.sqrt(r), WHITE)
    return c


def lance(deg):
    """A knight's lance of ice: a long three-edged point, a guard of six feathers, a dark grip with a stone."""
    c, a = Canvas(), math.radians(deg)
    ux, uy = math.cos(a), math.sin(a)
    at = lambda k, v=0: (OX + ux * k - uy * v, OY + uy * k + ux * v)
    lit = 1 if uy * .6 - ux * .8 > 0 else -1
    # Grip and pommel.
    prism(c, *at(-66), a + math.pi, 50, 8, (INK, NIGHT, PLUM, STEEL, STEEL), .3)
    prism(c, *at(-104), a + math.pi, 20, 9, ICE, .6)
    # The guard: feathers that sweep back.
    for v, long, w in ((1.02, 92, 11), (.66, 78, 11), (.3, 58, 10)):
        for s in (-lit, lit):
            blade(c, *at(-34 - 16 * (1 - v), s * 9), a + math.pi - s * v, long, w, s * .55, (IRIS, LILAC, SKY) if s != lit else (LILAC, SKY, WHITE))
    c.ink(INK)
    # The point.
    p = [at(-56, -11), at(-40, -21), at(112, 0), at(-40, 21), at(-56, 11)]
    c.poly([at(-58, -13), at(-41, -24), at(116, 0), at(-41, 24), at(-58, 13)], INK)
    c.poly(p, LILAC)
    c.poly([at(-56, -11 * lit), at(-40, -21 * lit), at(112, 0), at(-50, -7 * lit)], IRIS)
    c.poly([at(-56, 11 * lit), at(-40, 21 * lit), at(112, 0), at(-50, 2 * lit)], SKY)
    c.poly([at(-40, 19 * lit), at(108, 0), at(-44, 9 * lit)], FROST)
    c.poly([at(-30, 16 * lit), at(66, 5 * lit), at(-30, 11 * lit)], WHITE)
    for k in range(6):  # a groove winds round it
        b = -36 + k * 21
        w = 20 * (1 - (b + 40) / 152)
        c.poly([at(b, -w * lit), at(b + 13, w * .1 * lit), at(b + 15, w * .86 * lit), at(b + 10, w * .9 * lit), at(b + 7, w * .1 * lit), at(b - 5, -w * lit)], STEEL)
        c.poly([at(b + 6, w * .1 * lit), at(b + 10, w * .9 * lit), at(b + 5, w * .94 * lit), at(b + 2, w * .1 * lit)], WHITE)
    # The stone in the middle of the guard.
    prism(c, *at(-66), a, 32, 12, (NIGHT, NIGHT, PLUM, STEEL, BONE), .5)
    c.poly([at(-58, -5), at(-47, 0), at(-58, 5), at(-65, 0)], LILAC)
    c.poly([at(-60, lit * 3), at(-54, lit), at(-60, 0)], WHITE)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(11)
    r = (54, 92, 108, 118, 126, 132, 136)[i]
    n = 19
    for k in sorted(range(n), key=lambda k: math.sin(k / n * math.tau)):
        a = k / n * math.tau + rng.uniform(-.1, .1)
        r0, far = r * (.06 if i < 2 else .46 + .07 * i), r * rng.uniform(.84, 1.3)
        w = (15, 17, 14, 11, 8.4, 6, 3.6)[i] * rng.uniform(.75, 1.15)
        prism(c, OX + math.cos(a) * r0, OY + math.sin(a) * r0 * .86, math.atan2(math.sin(a) * .86, math.cos(a)), max(8, far - r0), w, COLD if i < 3 else ICE, .6, .34)
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .86)
        jags = .7 + .3 * np.abs((a / math.tau * 13) % 1 - .5) * 2
        for share, tone in ((.8, SKY), (.64, FROST), (.46, WHITE)):
            c.put(d < r * share * jags, tone)
    c.ink(INK)
    return c


def shard(i):
    c, a = Canvas(), i * 1.45 + .4
    prism(c, OX - math.cos(a) * 11, OY - math.sin(a) * 11, a, 24, 6, ICE if i % 2 else COLD, .45, .5)
    c.ink(INK)
    return c


def main():
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in {'rime': (rime, 7), 'wing': (wing, 8), 'burst': (burst, 7), 'shard': (shard, 4)}.items()}
    clips.update({'pillar': [(column, 16, 196, i) for i in range(10)], 'bar': [(column, 8.5, 158, i) for i in range(10)], 'hoop-b': [(hoop, False, i) for i in range(5)], 'hoop-f': [(hoop, True, i) for i in range(5)]})
    bake('ice-gaol', {**clips, **{f'lance-{deg}': [(lance, deg)] for deg in ANGLES}})


if __name__ == '__main__':
    main()
