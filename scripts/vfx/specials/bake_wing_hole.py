"""Bakes the winged black hole of the black-white mech dragon's special (AW39, move 413) into the pixel part pack `wing-hole`.

    python scripts/vfx/specials/bake_wing_hole.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  wings             two wings of black plates with cream armour and magenta blades, the pivot is the middle of the round frame they
                    fold to: spread (3), fold (2), stand and glow (2), clap (2), go to pieces (3); 12
  hole              the black hole inside: opens (3), turns (6), is squeezed (2); 11
  pit               the floor under it: tiles come loose over magenta light: (2), stands (2), goes out (2); 6
  tile              a slab of the floor that turns over itself (6)
  burst             the blow: black shards with magenta light, hollow (7)
  spark             (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb

INK, COAL, SLATE, STEEL, ASH = rgb('140a16', '2c2230', '453a48', '665868', '94848e')
BONE, SAND, CREAM, WHITE = rgb('a5826e', 'd8b89c', 'f8e4cc', 'fffaf0')
PLUM, WINE, PINK, ROSE, BLUSH = rgb('4a0c3a', '981058', 'f0248c', 'ff6cb8', 'ffd0ec')
VOID, DUSK = rgb('07030c', '22082a')
R = 88  # the round frame
#         bent, grown, narrow, how steep they stand at the root
FOLD = ((.2, .34, 1, .75), (.16, .56, 1, .85), (.16, .72, 1, .88), (.46, .84, 1, .6), (.8, .94, 1, .24), (1, 1, 1, 0), (1, 1, 1, 0), (1, 1, .76, 0), (1, 1, .54, 0),
        (.9, 1, .8, 0), (.86, 1, .95, 0), (.84, 1, 1.05, 0))


def lay(c, part, ink=INK):
    """One solid thing over all before it, with its own dark line."""
    c.put(grown(part.on), ink)
    c.put(part.on, ink)
    c.rgb[part.on] = part.rgb[part.on]


def blade(c, at, x, y, a, long, wide, hot):
    """A pointed plate, black at the root and magenta to its tip, with a ridge."""
    ux, uy = math.cos(a), math.sin(a)
    p = lambda k, w: at(x + ux * long * k - uy * wide * w, y + uy * long * k + ux * wide * w)
    s = Canvas()
    lit = -1 if (uy * .6 - ux * .8) * 1 > 0 else 1  # which half looks to the upper left
    if not (uy * lit * .6 - ux * lit * .8) < 0:
        lit = -lit
    for side in (lit, -lit):
        up = side == lit
        s.poly([p(0, 0), p(-.02, .62 * side), p(.46, side), p(1, .1), p(.4, 0)], STEEL if up else SLATE)
        s.poly([p(.54, 0), p(.62, .78 * side), p(1, .1)], (ROSE if hot else PINK) if up else (PINK if hot else WINE))
        if up:
            s.poly([p(.04, .4 * side), p(.46, .82 * side), p(.52, .5 * side), p(.08, .2 * side)], ASH)
            s.poly([p(.63, .46 * side), p(.67, .6 * side), p(.92, .16)], BLUSH if hot else ROSE)
        else:
            s.poly([p(.02, .2 * side), p(.46, .5 * side), p(.5, 0), p(0, 0)], COAL)
    lay(c, s)


def wings(i):
    c = Canvas()
    bent, big, narrow, steep = FOLD[i]
    hot = i in (6, 7, 8)
    for side in (1, -1):
        def at(x, y, side=side):
            return OX + x * side * narrow, OY + y
        long, row, x, y, u, step = math.pi * R * big, [], 0, R, 0, 1.0
        while u < long:
            h = steep + u / R * bent
            row.append((x, y, h))
            x, y, u = x + math.cos(h) * step, y - math.sin(h) * step, u + step
        node = lambda k: row[min(len(row) - 1, int(k * len(row)))]
        out = lambda h, r: (math.sin(h) * r, math.cos(h) * r)
        # Feathers of plate, the highest first; each lies over the next higher one.
        for j in range(8, -1, -1):
            x, y, h = node((j + .55) / 9.2)
            a = math.atan2(math.cos(h), math.sin(h)) - (.66 + .075 * j)
            size = big ** .6 * (40, 56, 72, 88, 102, 112, 116, 106, 80)[j]
            ox, oy = out(h, 4)
            blade(c, at, x + ox, y + oy, a, size, 16 + 5 * math.sin(j / 8 * math.pi), hot)
        # The arm: a black tube with a line of light on its inside, cream plates over it, magenta stones at the joints.
        s = Canvas()
        dots = row[::4]
        for (x0, y0, _), (x1, y1, _) in zip(dots, dots[1:]):
            near_line(s, *at(x0, y0), *at(x1, y1), 11 * big ** .5, COAL)
        for (x0, y0, h0), (x1, y1, h1) in zip(dots, dots[1:]):
            a, b = out(h0, -7), out(h1, -7)
            near_line(s, *at(x0 + a[0], y0 + a[1]), *at(x1 + b[0], y1 + b[1]), 2.6, BLUSH if hot else PINK)
        lay(c, s)
        for j in range(7):
            s = Canvas()
            p = lambda k, w, j=j: (lambda q: at(q[0] + out(q[2], w)[0], q[1] + out(q[2], w)[1]))(node((j + k) / 7.05))
            s.poly([p(.12, -3), p(.1, 11), p(.5, 15), p(.94, 9), p(.98, 1), p(.7, -3)], SAND)
            s.poly([p(.14, 1), p(.14, 10), p(.5, 14), p(.88, 9), p(.6, 5)], CREAM)
            if side < 0 or j > 3:
                s.poly([p(.2, 7), p(.22, 10), p(.5, 13), p(.7, 11), p(.5, 9)], WHITE)
            if side > 0 or j < 2:
                s.poly([p(.2, -3), p(.5, 1), p(.95, 2), p(.98, 0), p(.7, -3)], BONE)
            lay(c, s)
        for k in (.29, .575, .86):
            x, y = at(*node(k)[:2])
            s = Canvas()
            for r, tone in ((10, SLATE), (8, PLUM), (6.6, WINE if not hot else PINK), (4.6, PINK if not hot else ROSE)):
                s.dot(x, y, 12, lambda X, Y: np.maximum(np.abs(X - x), np.abs(Y - y)) + .5 * np.minimum(np.abs(X - x), np.abs(Y - y)) < r, tone)
            s.dot(x - 2, y - 2, 6, lambda X, Y: np.abs(X - x + 2) + np.abs(Y - y + 2) < 3, BLUSH)
            lay(c, s)
    c.ink(INK)
    if i > 8:
        c.on &= shards((i - 8) * .25, 34, 4)
        c.ink(INK)
    return c


def hole(i):
    c = Canvas()
    r, narrow = ((26, 1), (54, 1), (76, 1), *((82, 1),) * 6, (76, .7), (50, .5))[i]
    turn = i / 6
    dx, dy = (XX - OX) / narrow, YY - OY
    d, a = np.hypot(dx, dy) / r, np.arctan2(dy, dx) / math.tau
    swirl = (a * 3 + .55 * np.log(np.maximum(d, .02)) * 3 - turn) % 1  # three arms that wind in
    fine = (a * 7 + 1.1 * np.log(np.maximum(d, .02)) * 3 - turn * 2) % 1
    edge = 1 + .035 * np.sin((a * 9 - turn) * math.tau)
    c.put(d < edge, PINK)
    c.put(d < .9 * edge, WINE)
    c.put((d < .9) & (swirl < .5), PLUM)
    c.put((d < .95) & (swirl > .72) & (d > .42), PINK)
    c.put((d < .93) & (swirl > .82) & (swirl < .95) & (d > .5), ROSE)
    c.put((d < .84) & (fine < .16) & (swirl < .7), DUSK)
    c.put((d < .97) & (d > .88) & (fine > .7), BLUSH)
    core = .42 if i < 9 else .3
    c.put(d < core + .07, ROSE if i < 9 else WHITE)
    c.put(d < core + .03, BLUSH if i < 9 else WHITE)
    c.put(d < core, VOID)
    c.put((d < core * .9) & (np.abs(d - core * .72) < .035) & (swirl > .6), PLUM)
    c.ink(INK)
    return c


def pit(i):
    c, rng = Canvas(), random.Random(3)
    r = (62, 112, 128, 128, 128, 112)[i]
    light = (WINE, PINK, PINK, ROSE, WINE, PLUM)[i]
    px, py = XX - OX, (YY - OY) / .42
    d, a = np.hypot(px, py), np.arctan2(py, px)
    rag = r * (.9 + .1 * np.sign(np.sin(a * 11 + 1)))
    c.put(d < rag, light)
    c.put(d < rag * .5, BLUSH if i == 3 else light)
    slabs = Canvas()
    for ring, (r0, r1, n) in enumerate(((22, 52, 6), (55, 88, 10), (91, 126, 14))):
        for k in range(n):
            if i > 1 and rng.random() < (.5, .3, .22)[ring] or r0 > r - 14:
                rng.random()
                continue
            up = 5 * rng.random() * (1 if i in (2, 3) else .3) + (2 if i == 3 else 0)
            a0, a1 = (k + .06 + .25 * ring) / n * math.tau, (k + .94 + .25 * ring) / n * math.tau
            p = lambda q, b, y=0: (OX + math.cos(b) * min(q, r), OY + math.sin(b) * min(q, r) * .42 - up + y)
            slabs.poly([p(r0, a0, 5), p(r1, a0, 5), p(r1, (a0 + a1) / 2, 5), p(r1, a1, 5), p(r0, a1, 5)], INK)
            slabs.poly([p(r0, a0), p(r1, a0), p(r1, (a0 + a1) / 2), p(r1, a1), p(r0, a1)], (SLATE, STEEL)[(k + ring) % 2])
            slabs.poly([p(r0 + 3, a0 + .05), p(r1 - 5, a0 + .05), p(r1 - 5, (a0 + a1) / 2)], (STEEL, ASH)[(k + ring) % 2])
    c.put(slabs.on, INK)
    c.rgb[slabs.on] = slabs.rgb[slabs.on]
    c.ink(INK)
    if i > 3:
        c.on &= shards((i - 3) * .3, 20, 8)
        c.ink(INK)
    return c


def tile(i):
    c, a = Canvas(), i / 6 * math.pi
    u = np.array((math.cos(a) * 17, math.sin(a) * 12))
    v = np.array((-math.sin(a) * 13 - 4, math.cos(a) * 9 + 3))
    t = np.array((3, 7))
    p = lambda k, m, h=0: tuple(np.array((OX, OY)) + u * k + v * m + t * h)
    c.poly([p(-1, -1, 1), p(1, -.8, 1), p(1.1, .9, 1), p(-.8, 1.1, 1)], COAL)
    for q, w in (((-1, -1), (1, -.8)), ((1, -.8), (1.1, .9)), ((1.1, .9), (-.8, 1.1)), ((-.8, 1.1), (-1, -1))):
        c.poly([p(*q), p(*w), p(*w, 1), p(*q, 1)], COAL)
    c.poly([p(-1, -1), p(1, -.8), p(1.1, .9), p(-.8, 1.1)], STEEL)
    c.poly([p(-.8, -.8), p(.8, -.6), p(-.6, .7)], ASH)
    near_line(c, *p(-.2, -.8), *p(.1, .2), 1, PINK)
    near_line(c, *p(.1, .2), *p(.8, .6), 1, PINK)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(8)
    r = (56, 96, 108, 118, 126, 132, 136)[i]
    n = 18
    for k in range(n):
        a, great = k / n * math.tau + rng.uniform(-.1, .1), k % 3 == 0
        r0, r1 = r * (.1 if i < 2 else .5 + .07 * i), r * (1.35 if great else rng.uniform(.86, 1.1))
        w = (17, 19, 16, 12, 9, 6, 4)[i] * (1.2 if great else .75)
        q = a + .16  # they lean the way it turned
        p = lambda k2, s: (OX + math.cos(a + (q - a) * k2) * (r0 + (r1 - r0) * k2) - math.sin(a) * w * s, OY + (math.sin(a + (q - a) * k2) * (r0 + (r1 - r0) * k2) + math.cos(a) * w * s) * .92)
        s = Canvas()
        tones = (PINK, ROSE, BLUSH) if k % 2 else (WINE, COAL, SLATE)
        s.poly([p(0, 0), p(.3, 1), p(1, 0), p(.3, -1)], tones[0])
        s.poly([p(.08, 0), p(.32, .62), p(.88, 0), p(.32, -.62)], tones[1])
        s.poly([p(.16, 0), p(.32, .3), p(.7, 0), p(.3, -.3)], tones[2])
        lay(c, s)
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .92)
        jag = .74 + .26 * np.abs((a / math.tau * 13 + d / r * .7) % 1 - .5) * 2
        for share, tone in ((.92, WINE), (.8, PINK), (.62, BLUSH), (.46, WHITE)):
            c.put(d < r * share * jag, tone)
    c.ink(INK)
    return c


def spark(i):
    c, r = Canvas(), (9, 7.4, 5.6, 3.6)[i]
    for share, tone in ((1, WINE), (.72, PINK), (.4, WHITE)):
        c.put(np.sqrt(np.abs(XX - OX)) + np.sqrt(np.abs(YY - OY)) < math.sqrt(r * share) * 1.28, tone)
    c.ink(INK)
    return c


def main():
    counts = {'wings': (wings, 12), 'hole': (hole, 11), 'pit': (pit, 6), 'tile': (tile, 6), 'burst': (burst, 7), 'spark': (spark, 4)}
    bake('wing-hole', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
