"""Bakes the avalanche of the frost-mane ape's special (MA55, move 258) into the pixel part pack `avalanche`.

    python scripts/vfx/specials/bake_avalanche.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  mountain          a snowy peak with blue ice crystals in its ridge like those on its master's back; the pivot is 120 above the
                    floor: piles up (4), stands (2), the snow cracks (1), slides off (2), the bare rock goes to pieces (3); 12
  roll              a billow of snow that rolls on, broken ice in it (6)
  block             a block of ice that tumbles (6)
  heap              the snow heaped up behind the foe, blocks of ice in it, the pivot is 60 above the floor: heaps up (3), lies (2),
                    sinks (4); 9
  lip               the low bank of it before the foe: comes (2), lies (1), sinks (3); 6
  burst             the blow: snow and splinters of ice thrown up, hollow (7)
  puff, flake       powder snow that thins out, and small bits (5 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, rgb

INK, NIGHT, SLATE, STONE, ASH, FOG = rgb('16162a', '2c2c44', '454560', '62627e', '8a8aa4', 'a8a8c0')
SHADE, LILAC, MIST, SNOW, WHITE = rgb('6e78b0', 'a0a6d6', 'ccccea', 'ece8f6', 'ffffff')
DEEP, BLUE, SKY, CYAN, PALE = rgb('1c4cb8', '2f86ee', '58baf8', '98ecff', 'e2fcff')
ROCK, FIRN, ICE = (NIGHT, SLATE, STONE, ASH, FOG), (SHADE, LILAC, MIST, SNOW, WHITE), (DEEP, BLUE, SKY, CYAN, PALE)
LIGHT = np.array((-.56, .62, .55))
unit = lambda v: np.asarray(v, float) / (np.linalg.norm(v) or 1)
PEAKS = ((-10, 0, 258, 2.5, .3), (-66, 4, 178, 2.5, 1.2), (52, -4, 206, 2.6, 2.4), (92, 12, 112, 1.9, .8), (-108, 16, 78, 1.6, 2), (22, 32, 132, 2, .5), (-34, 36, 98, 1.8, 1.7), (-4, 50, 66, 1.2, 1))


def relief(x, z):
    """The height of the mountain over the floor: a few peaks, each with sharp ridges and gullies between them."""
    h = -14.0
    for px, pz, top, steep, turn in PEAKS:
        dx, dz = x - px, (z - pz) * 1.35
        a, d = math.atan2(dz, dx) + turn, math.hypot(dx, dz)
        h = max(h, top - steep * d * (.72 + .56 * abs((a / math.tau * 5) % 1 - .5) * 2) - 7 * abs(math.sin(d * .09 + turn)))
    return h


def facets():
    """The mountain as flat faces, from far to near: (corners, height of the middle, how much light)."""
    rng, rows = random.Random(21), []
    nx, nz = 25, 13
    for j in range(nz):
        row = []
        for k in range(nx):
            x, z = (k / (nx - 1) - .5) * 290 + (j % 2 - .5) * 6 + rng.uniform(-3.4, 3.4), (j / (nz - 1) - .5) * 150 + rng.uniform(-3, 3)
            for px, pz, *_ in PEAKS:  # every peak keeps its point
                if abs(x - px) < 6.1 and abs(z - pz) < 6.3:
                    x, z = px, pz
            row.append(np.array((x, max(relief(x, z), -14), z)))
        rows.append(row)
    out = []
    for j in range(nz - 1):
        for k in range(nx - 1):
            p, q, r, s = rows[j][k], rows[j][k + 1], rows[j + 1][k], rows[j + 1][k + 1]
            for t in ((p, q, r), (q, s, r)) if (j + k) % 2 else ((p, q, s), (p, s, r)):
                mid = sum(t) / 3
                if max(v[1] for v in t) > -8:
                    n = unit(np.cross(t[1] - t[0], t[2] - t[0]))
                    out.append((t, mid[1], float((n if n[1] > 0 else -n) @ unit(LIGHT)), mid[2]))
    return sorted(out, key=lambda f: f[3])


def crystal(c, x, y, a, long, wide, tones=ICE):
    """A six-sided crystal from its root, lit on its upper left side."""
    ux, uy = math.cos(a), math.sin(a)
    p = lambda k, w: (x + ux * long * k - uy * wide * w, y + uy * long * k + ux * wide * w)
    up = -1 if ux * .8 - uy * .6 > 0 else 1  # which side looks to the light
    grow = [(x + ux * (long * k) - uy * wide * w * 1.0, y + uy * long * k + ux * wide * w) for k, w in ((-.02, -.8), (.7, -1), (1, 0), (.7, 1), (-.02, .8))]
    d = Canvas()
    d.poly(grow, INK)
    c.put(grown(d.on), INK)
    c.poly([p(0, -.8), p(.7, -1), p(1, 0), p(.7, 1), p(0, .8)], tones[1])
    c.poly([p(0, .8 * up), p(.7, up), p(1, 0), p(.62, .3 * up), p(0, .24 * up)], tones[3])
    c.poly([p(0, -.8 * up), p(.7, -up), p(.62, -.42 * up), p(0, -.34 * up)], tones[0])
    c.poly([p(.7, up), p(1, 0), p(.62, .3 * up)], tones[4])
    c.poly([p(.7, -up), p(1, 0), p(.62, -.42 * up)], tones[2])


def mountain(i):
    c = Canvas()
    rise = (.3, .62, .86, 1, 1, 1, 1, 1, 1, .94, .86, .8)[i]
    gone = (0, 0, 0, 0, 0, 0, 0, .45, 1, 1, 1, 1)[i]
    floor, rng = OY + 120, random.Random(2)
    for corners, high, lit, _ in facets():
        line = 78 + rng.uniform(-22, 22) + gone * 240
        firn = high > line or gone < .3 and high > line - 44 and lit > .72  # snow lies on the ledges below it, too
        tone = int(np.digitize(lit, (.02, .32, .58, .8))) + (1 if firn and .1 < lit < .58 else 0)
        c.poly([(OX + x, floor + z * .42 - max(h, 0) * rise) for x, h, z in corners], (FIRN if firn else ROCK)[min(4, tone)])
    c.ink(INK)
    # Crystals of ice in the ridges, like the ones on its master's back.
    if i > 1:
        k = (0, 0, .6, 1)[min(i, 3)]
        for px, py, a, long, wide in ((-46, -128, -2.0, 50, 13), (-26, -150, -1.75, 34, 9), (52, -138, -1.1, 54, 14), (74, -112, -.75, 36, 10), (-88, -44, -2.3, 40, 11), (92, -36, -.8, 42, 12), (18, -40, -1.35, 44, 13), (-2, -26, -1.8, 30, 9)):
            crystal(c, OX + px, floor + py * rise, a, long * k, wide * k)
            snow = i < 8 and py < -40
            lumps(c, [(OX + px + (n - 1) * wide * .7 * k - math.cos(a) * 3, floor + py * rise + abs(n - 1) * 2 + 3, wide * (.62, .8, .56)[n] * k) for n in range(3)], FIRN if snow else (NIGHT, SLATE, STONE, STONE, ASH))
        c.ink(INK)
    if i in (6, 7):  # the snow tears off along a crooked line
        pts = [(OX - 92 + k * 15, floor - 104 - 62 * math.sin(k / 12 * math.pi) + (7 if k % 2 else -7)) for k in range(13)]
        for w, tone in ((5, NIGHT), (2, BLUE)):
            for (ax, ay), (bx, by) in zip(pts, pts[1:]):
                d = Canvas()
                d.poly([(ax, ay - w), (bx, by - w), (bx, by + w), (ax, ay + w)], tone)
                c.put(d.on & c.on, tone)
    if i > 8:
        c.on &= shards((i - 8) * .25, 30, 6)
        c.ink(INK)
    return c


def lumps(c, balls, tones=FIRN):
    """Heaped snow: the dark whole first, then every lighter tone over the whole shape, so that the balls run into one."""
    for share, off, tone in ((1, 0, tones[0]), (.95, .07, tones[1]), (.86, .15, tones[2]), (.74, .24, tones[3]), (.5, .38, tones[4])):
        for n, (x, y, r) in enumerate(balls):
            if r * share > 1:
                def inside(X, Y):
                    dx, dy = X - x + r * off * .7, Y - y + r * off
                    return np.hypot(dx, dy) <= r * share * (1 + .07 * np.sin(np.arctan2(dy, dx) * 5 + n * 2) + .04 * np.sin(np.arctan2(dy, dx) * 11 + n))
                c.dot(x, y, r * 1.15 + 2, inside, tone)


def cube(c, x, y, r, turn, tones=ICE):
    """A block of ice turned about two axes: three of its sides are seen."""
    a, b = turn, .5 + .35 * math.sin(turn * 1.3)
    A = np.array((math.cos(a), math.sin(a), 0))
    B = np.array((-math.sin(a) * math.cos(b), math.cos(a) * math.cos(b), math.sin(b)))
    C = np.cross(A, B)
    sides = [(v * s, u, w) for v, u, w in ((A * 1.15, B * .9, C), (B * .9, C, A * 1.15), (C, A * 1.15, B * .9)) for s in (-1, 1)]
    s = Canvas()
    for n, u, w in sorted(sides, key=lambda q: q[0][2]):
        if n[2] <= 0:
            continue
        at = lambda p, q, k=1: (x + (n[0] + (u[0] * p + w[0] * q) * k) * r, y + (n[1] + (u[1] * p + w[1] * q) * k) * r)
        lit = unit(n) @ np.array((-.5, -.66, .56))
        t = 0 if lit < 0 else 1 if lit < .35 else 2 if lit < .62 else 3
        s.poly([at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], tones[t])
        s.poly([at(-1, -1, .78), at(1, -1, .78), at(1, 1, .78), at(-1, 1, .78)], tones[min(4, t + 1)])
        s.poly([at(-.5, -.7), at(-.1, -.7), at(-.6, .5), at(-.8, .5)], PALE)
    c.put(grown(s.on), INK)
    c.rgb[s.on] = s.rgb[s.on]


def roll(i):
    c, rng, turn = Canvas(), random.Random(8), -i / 6 * math.tau / 3
    balls = []
    for k in range(9):
        a = turn + k / 9 * math.tau
        balls.append((OX + math.cos(a) * 34, OY + math.sin(a) * 28, (19, 15, 22)[k % 3]))
    for k in range(5):
        a = -turn * 1.6 + k / 5 * math.tau
        balls.append((OX + math.cos(a) * 15, OY + math.sin(a) * 13, 18))
    lumps(c, balls)
    for k in range(3):  # curls in it show how it rolls
        a = turn * 1.5 + k / 3 * math.tau
        for n in range(26):
            b, r = a + n * .055, 34 - n * .55
            c.dot(OX + math.cos(b) * r, OY + math.sin(b) * r * .84, 4, lambda X, Y: np.hypot(X - OX - math.cos(b) * r, Y - OY - math.sin(b) * r * .84) < 2.2 - n * .05, SHADE)
    c.ink(INK)
    for k in range(3):
        a = turn * 1.5 + .8 + k / 3 * math.tau
        cube(c, OX + math.cos(a) * 38, OY + math.sin(a) * 31, (11, 8, 9)[k], a * 1.4 + k)
    return c


def block(i):
    c = Canvas()
    cube(c, OX, OY, 21, i / 6 * math.tau * .5 + .3)
    c.dot(OX - 8, OY - 14, 12, lambda X, Y: ((Y < OY - 9 + 2 * np.sin(X)) & (np.hypot(X - OX + 6, (Y - OY + 13) * 1.6) < 11)), SNOW)
    c.ink(INK)
    return c


HEAP = ((-126, 22, 20), (-98, 6, 30), (-66, -18, 38), (-30, -44, 42), (12, -56, 45), (50, -36, 42), (84, -8, 34), (114, 10, 26), (136, 26, 15), (-44, 14, 40), (0, 0, 46), (46, 12, 40), (-86, 28, 22), (90, 28, 22))


def heap(i):
    c, floor = Canvas(), OY + 60
    up = (.42, .78, 1.08, 1, 1, .84, .64, .44, .24)[i]
    lumps(c, [(OX + x, floor + (y - 42) * up + 6, r * (.62 + .38 * up)) for x, y, r in HEAP])
    c.on &= YY < floor + 14 + 5 * np.sin(XX * .09)
    c.ink(INK)
    if i < 7:
        for x, y, a, long, wide in ((-92, -44, -2.2, 56, 15), (-58, -78, -1.85, 74, 19), (74, -74, -1.2, 78, 20), (104, -38, -.8, 52, 15), (30, -112, -1.4, 50, 14)):
            crystal(c, OX + x * (.8 + .2 * up), floor + y * up, a, long * min(1, up + .1), wide * min(1, up + .1))
        for x, y, r, turn in ((-22, -108, 19, .5), (-112, -16, 14, 1.1), (54, -92, 13, 2.2), (118, -8, 13, .2), (4, -66, 15, 1.7)):
            cube(c, OX + x, floor + y * up, r * min(1, up + .15), turn + i * (.3 if i < 3 else 0))
        # Snow again over their feet.
        lumps(c, [(OX + x, floor + (y - 34) * up + 8, r * .7 * (.6 + .4 * up)) for x, y, r in ((-108, 10, 24), (-78, -4, 27), (-40, -18, 32), (-2, -26, 34), (36, -24, 34), (74, -8, 30), (106, 10, 24), (-56, 18, 34), (-14, 12, 38), (30, 14, 38), (70, 20, 30))])
        c.on &= YY < floor + 14 + 5 * np.sin(XX * .09)
    c.ink(INK)
    if i > 5:
        c.on &= shards((i - 5) * .2, 24, 3)
        c.ink(INK)
    return c


def lip(i):
    c, up = Canvas(), (.5, 1.1, 1, .8, .55, .3)[i]
    lumps(c, [(OX + x, OY + y * up + 6 * (1 - up), r * (.4 + .6 * up)) for x, y, r in ((-84, -2, 13), (-62, 2, 17), (-36, 8, 17), (-10, 11, 16), (16, 11, 17), (42, 7, 17), (66, 1, 17), (88, -3, 12))])
    c.on &= YY < OY + 22 - 10 * ((XX - OX) / 96) ** 2 + 2 * np.sin(XX * .2)
    for x, y, r, t in ((-52, -6, 9, .4), (56, -8, 10, 1.4), (76, 2, 6, 2.5)):
        if i < 5:
            cube(c, OX + x, OY + y * up, r * up, t)
    c.ink(INK)
    if i > 2:
        c.on &= shards((i - 2) * .2, 16, 5)
        c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(12)
    r = (44, 76, 92, 104, 113, 120, 124)[i]
    balls = [(OX, OY, r * .62)] if i < 2 else []
    for k in range(11):  # plumes of snow, each its own length, and splinters of ice between them
        a = (k + .5) / 11 * math.tau + rng.uniform(-.12, .12)
        far, fat = rng.uniform(.62, .95) + (.34 if k % 3 == 1 else 0) + .14 * max(0, -math.sin(a)), rng.uniform(.85, 1.2)
        b = a + math.tau / 22 + rng.uniform(-.07, .07)
        r0, long = r * (.2 if i < 2 else .6 + .06 * i), r * rng.uniform(.55, .95) * (1 if i < 3 else .74 if i < 5 else .5)
        crystal(c, OX + math.cos(b) * r0, OY + math.sin(b) * r0 * .86, b, long, (10, 13, 12, 10, 8, 5.4, 3.4)[i])
        for n in range(6):
            d = r * ((.3 + .16 * n) * far + .2 if i < 2 else .56 + .06 * i + n * .13 * far)
            s = (15, 19, 18, 15, 11, 7, 3.8)[i] * fat * (.62, .95, 1, .8, .58, .36)[n]
            balls.append((OX + math.cos(a + .05 * n * (-1) ** k) * d, OY + math.sin(a + .05 * n * (-1) ** k) * d * .86, s))
    lumps(c, balls)
    c.ink(INK)
    return c


def puff(i):
    c, rng = Canvas(), random.Random(3)
    r, s = (8, 13, 17, 20, 22)[i], (9, 10, 9, 6.4, 3.4)[i]
    lumps(c, [(OX + math.cos(k * 1.05 + .3) * r, OY + math.sin(k * 1.05 + .3) * r * .6 - i, s * (1, .8, .9, .7, 1, .75)[k]) for k in range(6)] + ([(OX, OY, s)] if i < 3 else []))
    c.ink(INK)
    return c


def flake(i):
    c = Canvas()
    if i % 2:
        crystal(c, OX - 6 * math.cos(i), OY - 6 * math.sin(i), i, 14, 4)
    else:
        lumps(c, [(OX, OY, 6.5 - i), (OX + 4, OY + 2, 4)])
    c.ink(INK)
    return c


def main():
    counts = {'mountain': (mountain, 12), 'roll': (roll, 6), 'block': (block, 6), 'heap': (heap, 9), 'lip': (lip, 6), 'burst': (burst, 7), 'puff': (puff, 5), 'flake': (flake, 4)}
    bake('avalanche', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
