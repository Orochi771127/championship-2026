"""Bakes the hammer on a chain of the crystal-chain armour dragon's special (MA04, move 159) into the pixel part pack
`crystal-hammer`.

    python scripts/vfx/specials/bake_crystal_hammer.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  head              a hammer of plated stone with crystal faces, its ring towards the chain; picture i: the chain comes from
                    the opposite of i x 22.5 degrees (0 right, 90 down); 16
  stuck             the hammer in the floor, face down, the chain at the left: stands (1), to pieces (3); 4
  link              a link of the chain, i x 22.5 degrees, seen flat (8), on its edge (8); 16
  sweep             the trail of the head on a circle of 118, it ends at i x 45 degrees and runs clockwise; 8
  crack             the floor broken open, blue light in it: opens (2), glows (1), closes (2); 5
  spikes-b, -f      crystals out of the floor behind and before the foe: shoot up (3), stand (1), to pieces (3); 7 each
  burst             the blow: crystals and stones, hollow (7)
  shard, stone      what flies (4 and 3)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, rgb

INK, SOOT, UMBER, CLAY, SAND, CREAM = rgb('1b1722', '3f3640', '6b5b60', '9a8580', 'c8ae9f', 'ead8c8')
NAVY, COBALT, BLUE, AZURE, ICE, WHITE = rgb('16245e', '1f4fd0', '2f80ff', '5ab2ff', 'b4e6ff', 'ffffff')
COLD, CLEAR, GLOW = (NAVY, COBALT, BLUE, AZURE, ICE), (COBALT, BLUE, AZURE, ICE, WHITE), (BLUE, AZURE, ICE, WHITE, WHITE)
LIGHT = (-.6, -.8)


def prism(c, x, y, a, long, wide, tones=CLEAR, tip=.4, root=.8):
    """A crystal from its root at (x, y): three long faces and a cut point, lit from the upper left."""
    ux, uy = math.cos(a), math.sin(a)
    p = lambda k, v: (x + ux * long * k - uy * wide * v, y + uy * long * k + ux * wide * v)
    lit = 1 if uy * .6 - ux * .8 > 0 else -1
    s, top, e, r = 1 - tip, (1, -.1 * lit), .36 * lit, -.42 * lit
    m = 1.7 / max(wide, 1)
    c.poly([p(-.02, -root - m), p(s, -1 - m), p(1 + 2.6 / max(long, 8), 0), p(s, 1 + m), p(-.02, root + m)], INK)
    c.poly([p(0, -root), p(s, -1), p(*top), p(s, 1), p(0, root)], tones[0])
    c.poly([p(0, r * root), p(s, r), p(*top), p(s + tip * .1, lit), p(0, lit * root)], tones[1])
    c.poly([p(0, e * root), p(s - tip * .06, e), p(s, lit), p(0, lit * root)], tones[2])
    c.poly([p(s - tip * .06, e), p(*top), p(s, lit)], tones[3])
    c.poly([p(s, r), p(*top), p(s - tip * .06, e)], tones[2])
    if wide > 4:
        c.poly([p(.08, .84 * lit * root), p(s - .06, .86 * lit), p(s - .1, .56 * lit), p(.14, .56 * lit * root)], tones[4])


def tone(row, nx, ny, more=0.0):
    """The tone of a face whose outward side looks to (nx, ny) on the screen."""
    v = (nx * LIGHT[0] + ny * LIGHT[1]) * .5 + .5 + more
    return row[max(0, min(len(row) - 1, int(v * len(row))))]


def hammer(c, a, tones=CLEAR):
    """`a`: from the chain to the hammer. e runs that way, f along the hammer from face to face."""
    e, f = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
    shaft = lambda u, v: (OX + e[0] * u + f[0] * v, OY + e[1] * u + f[1] * v)
    at = lambda u, v: shaft(u * .84, v * 1.26)  # longer than it is deep
    side = lambda u, v: (e[0] * u + f[0] * v, e[1] * u + f[1] * v)
    rock = (SOOT, UMBER, CLAY, SAND, CREAM)
    # Crystals on its back, like those of its master, the neck and the ring.
    for v, long, w, lean in ((-24, 22, 9, -.3), (24, 22, 9, .3), (0, 38, 13, 0)):
        prism(c, *at(30, v), a + lean, long, w, tones)
    c.poly([shaft(-24, -13), shaft(-62, -10.5), shaft(-62, 10.5), shaft(-24, 13)], INK)
    c.poly([shaft(-24, -10.5), shaft(-60, -8), shaft(-60, 8), shaft(-24, 10.5)], UMBER)
    up = -1 if side(0, -1)[0] * LIGHT[0] + side(0, -1)[1] * LIGHT[1] > 0 else 1
    c.poly([shaft(-24, up * 10.5), shaft(-60, up * 8), shaft(-60, 0), shaft(-24, 0)], CLAY)
    c.poly([shaft(-24, up * 9), shaft(-60, up * 7), shaft(-60, up * 4), shaft(-24, up * 5.4)], CREAM)
    for u in (-55, -46, -37):  # plates, as on its tail
        c.poly([shaft(u, -10), shaft(u + 2.6, -10), shaft(u + 2.6, 10), shaft(u, 10)], INK)
    rx, ry = shaft(-71, 0)
    d = np.hypot(XX - rx, YY - ry)
    c.put((d < 14) & (d > 4), INK)
    c.put((d < 12) & (d > 6), CLAY)
    c.put((d < 12) & (d > 6) & ((XX - rx) * .6 + (YY - ry) * .8 < -3), CREAM)
    # The crystal faces: a ring of short points round a big cut stone.
    for s in (-1, 1):
        for u, long, w, lean in ((-27, 30, 9, -.42), (27, 30, 9, .42), (-13, 36, 9, -.16), (13, 36, 9, .16)):
            prism(c, *at(u, s * 34), math.atan2(f[1] * s, f[0] * s) + lean * -s, long, w, tones, .5)
        face = [(-27, 33), (-20, 58), (-8, 66), (8, 66), (20, 58), (27, 33)]
        c.poly([at(u * 1.09, s * (v + (2 if v > 40 else 0))) for u, v in face], INK)
        facets = (((-27, 33), (-20, 58), (-8, 46), (-11, 33)), ((-20, 58), (-8, 66), (8, 66), (-8, 46)), ((-11, 33), (-8, 46), (8, 66), (11, 33)), ((8, 66), (20, 58), (11, 33)), ((20, 58), (27, 33), (11, 33)))
        for quad, (nu, nv) in zip(facets, ((-1, .3), (-.3, 1), (-.1, .3), (.5, .8), (1, .2))):
            c.poly([at(u, s * v) for u, v in quad], tone(tones, *side(nu, nv * s)))
        c.poly([at(-16, s * 40), at(-14, s * 54), at(-9, s * 50), at(-11, s * 38)], WHITE)
    # The block: eight-sided, three plates to be seen, a seam of crystal between them.
    block = [(-34, -22), (-22, -36), (22, -36), (34, -22), (34, 22), (22, 36), (-22, 36), (-34, 22)]
    c.poly([at(u * 1.07, v * 1.06) for u, v in block], INK)
    for (u0, u1), nu in (((-34, -14), -1), ((-14, 14), 0), ((14, 34), 1)):
        for (v0, v1), nv in (((-36, -13), -.5), ((-13, 13), 0), ((13, 36), .5)):
            cut = 11 if nu and nv else 0
            quad = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
            if cut:
                cu, cv = (u0 if nu < 0 else u1), (v0 if nv < 0 else v1)
                quad = [q for (u, v) in quad for q in ([(u, v)] if (u, v) != (cu, cv) else ([(cu, cv - cut * np.sign(nv)), (cu - cut * nu, cv)] if (nu * nv > 0) else [(cu - cut * nu, cv), (cu, cv - cut * np.sign(nv))]))]
            c.poly([at(u, v) for u, v in quad], tone(rock, *side(nu * .9, nv * .7), .1 if not nu and not nv else 0))
            mu, mv = sum(q[0] for q in quad) / len(quad), sum(q[1] for q in quad) / len(quad)
            # A lighter bevel towards the light and a dark one away from it.
            for k in range(len(quad)):
                (pu, pv), (qu, qv) = quad[k], quad[(k + 1) % len(quad)]
                hu, hv = (pu + qu) / 2 - mu, (pv + qv) / 2 - mv
                g = math.hypot(hu, hv) or 1
                lit = tone((0, 1, 2), *side(hu / g, hv / g))
                if lit != 1:
                    inner = [(u + (mu - u) * .3, v + (mv - v) * .3) for u, v in ((qu, qv), (pu, pv))]
                    c.poly([at(pu, pv), at(qu, qv), *(at(u, v) for u, v in inner)], tone(rock, *side(nu * .9, nv * .7), .22 if lit == 2 else -.2))
    for v in (-13, 13):
        c.poly([at(-34, v - 1.6), at(34, v - 1.6), at(34, v + 1.6), at(-34, v + 1.6)], INK)
    for u in (-14, 14):
        c.poly([at(u - 1.2, -36), at(u + 1.2, -36), at(u + 1.2, 36), at(u - 1.2, 36)], INK)
    # A blue stone set in its middle.
    gem = [(-10, 0), (0, -11), (10, 0), (0, 11)]
    c.poly([at(u * 1.3, v * 1.3) for u, v in gem], INK)
    for k in range(4):
        (pu, pv), (qu, qv) = gem[k], gem[(k + 1) % 4]
        c.poly([at(pu, pv), at(qu, qv), at(0, 0)], tone(tones[1:], *side(pu + qu, pv + qv), 0) if False else tone(tones, *side((pu + qu) / 21, (pv + qv) / 21)))


def head(i):
    c = Canvas()
    hammer(c, i * math.pi / 8)
    c.ink(INK)
    return c


def stuck(i):
    c = Canvas()
    hammer(c, 0, GLOW if i == 0 else CLEAR)
    c.on &= YY < OY + 66 + 3 * np.sin(XX * .5)
    if i:
        c.on &= shards(i * .25, 26, 9)
    c.ink(INK)
    return c


def link(i):
    c, a = Canvas(), i % 8 * math.pi / 8
    u, v = (XX - OX) * math.cos(a) + (YY - OY) * math.sin(a), -(XX - OX) * math.sin(a) + (YY - OY) * math.cos(a)
    lit = -math.sin(a) * LIGHT[0] + math.cos(a) * LIGHT[1] > 0
    up = v if lit else -v
    long = np.hypot(np.maximum(np.abs(u) - 7, 0), v)
    if i < 8:
        c.put((long < 9.6) & (long > 2.4), INK)
        c.put((long < 7.8) & (long > 4), CLAY)
        c.put((long < 7.8) & (long > 4) & (up > 1), SAND)
        c.put((long < 7.4) & (long > 5.4) & (up > 4), CREAM)
    else:
        long = np.hypot(np.maximum(np.abs(u) - 11, 0), v)
        c.put(long < 5.2, INK)
        c.put(long < 3.5, UMBER)
        c.put((long < 3.5) & (up > -.6), SAND)
        c.put((long < 3.2) & (up > 1.4), CREAM)
    return c


def sweep(i):
    """A crescent that gets thinner towards its tail, torn at the end."""
    c, a1 = Canvas(), i * math.pi / 4
    x, y = XX - OX, YY - OY
    back = (a1 - np.arctan2(y, x)) % math.tau
    t, r = back / 1.9, np.hypot(x, y)
    torn = .13 * np.sin(r * .55 + i) + .06 * np.sin(r * 1.3)
    for share, lim, col in ((1, 1, COBALT), (.72, .8, AZURE), (.44, .6, ICE), (.18, .42, WHITE)):
        w = 31 * share * np.clip(1 - t / lim, 0, 1) ** .7
        c.put((t + torn < lim) & (r < 121 + w * .8) & (r > 121 - w * 1.2), col)
    c.ink(NAVY)
    return c


def crack(i):
    c, rng = Canvas(), random.Random(12)
    grow, wide = (.5, .86, 1, 1, 1)[i], (.7, 1, 1, .6, .3)[i]
    arms = []
    for k in range(13):
        a = k / 13 * math.tau + rng.uniform(-.14, .14)
        x, y, r, row = OX, OY, 0, [(OX, OY)]
        far = rng.uniform(96, 176) * grow
        while r < far:
            r += rng.uniform(16, 26)
            b = a + rng.uniform(-.2, .2)
            row.append((OX + math.cos(b) * r, OY + math.sin(b) * r * .42))
        arms.append(row)
    for w, col in ((8.4, INK), (5.4, COBALT), (3.6, AZURE), (1.7, WHITE)):
        for row in arms:
            for k, (p, q) in enumerate(zip(row, row[1:])):
                near_line(c, *p, *q, max(.5, w * wide * (1 - .75 * k / len(row))), col if i < 3 or col is INK else (NAVY if i == 4 else COBALT))
    # Slabs of floor that stand up round the middle.
    for k in range(14):
        a = k / 14 * math.tau + .1
        r = rng.uniform(62, 92) * grow
        x, y, h = OX + math.cos(a) * r, OY + math.sin(a) * r * .42, rng.uniform(11, 21) * wide
        w, lean = rng.uniform(11, 18), math.cos(a) * 9
        quad = [(x - w, y + 4), (x - w * .5 + lean, y - h), (x + w * .6 + lean, y - h * .8), (x + w, y + 3)]
        c.poly([(px + (px - x) * .16, py + (1.8 if py > y else -1.8)) for px, py in quad], INK)
        c.poly(quad, CLAY if a % math.tau < math.pi else UMBER)
        c.poly([quad[1], quad[2], (x + w * .4 + lean * .6, y - h * .45), (x - w * .6 + lean * .6, y - h * .55)], CREAM if math.cos(a) < .3 else SAND)
    if i > 2:
        c.on &= shards((i - 2) * .32, 18, 4)
        c.ink(INK)
    return c


def spikes(near, i):
    c, rng = Canvas(), random.Random(3 if near else 2)
    up = (.36, .8, 1.08, 1, 1, 1, 1)[i]
    rows = []
    n = 12 if near else 13
    for k in range(n):
        u = (k / (n - 1) - .5) * 2 + rng.uniform(-.04, .04)
        if near:
            rows.append((OX + u * 128, OY + 104 + 22 - 26 * u * u, (18 + 74 * abs(u) ** 1.5) * rng.uniform(.8, 1.2), 7 + 8 * abs(u), u * .62))
        else:
            rows.append((OX + u * 132, OY + 104 - 26 + 26 * u * u, (170 - 86 * abs(u) ** 1.3) * (1 if k % 2 else .66), 17 - 4 * abs(u), u * .66))
    for k, (x, y, long, w, lean) in sorted(enumerate(rows), key=lambda q: q[1][1] if near else -q[1][2]):
        a = -math.pi / 2 + lean
        prism(c, x, y, a, long * up, w, GLOW if i < 2 else (CLEAR if k % 3 else GLOW), .34)
        prism(c, x + math.cos(a) * 4 + w * .9, y + 3, a + .36, long * up * .42, w * .55, COLD, .4)
    for k in range(17):  # broken stone at their feet
        u = (k / 16 - .5) * 2
        x, y = OX + u * 138, OY + 104 + (24 - 26 * u * u if near else -22 + 26 * u * u)
        w, h = rng.uniform(7, 12), rng.uniform(7, 14)
        c.poly([(x - w - 1.6, y + 5), (x - w * .4, y - h - 2), (x + w * .8, y - h * .6 - 1.6), (x + w + 1.6, y + 5)], INK)
        c.poly([(x - w, y + 4), (x - w * .4, y - h), (x + w * .7, y - h * .6), (x + w, y + 4)], UMBER if k % 2 else CLAY)
        c.poly([(x - w, y + 4), (x - w * .4, y - h), (x, y + 2)], SAND)
    c.ink(INK)
    if i > 3:
        q = i - 3
        c.on &= shards(q * .25, 26, 5 + near)
        c.on, c.rgb = np.roll(c.on, q * 5, 0), np.roll(c.rgb, q * 5, 0)  # and what is left sinks
        c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(9)
    r = (56, 94, 110, 121, 129, 135, 139)[i]
    n = 18
    for k in sorted(range(n), key=lambda k: math.sin(k / n * math.tau)):
        a = k / n * math.tau + rng.uniform(-.1, .1)
        r0, far = r * (.06 if i < 2 else .48 + .07 * i), r * (rng.uniform(1.05, 1.3) if k % 2 else rng.uniform(.8, 1))
        b = math.atan2(math.sin(a) * .8, math.cos(a))
        if k % 3 == 0 and i > 1:  # a lump of the floor among them
            x, y, s = OX + math.cos(a) * r * .9, OY + math.sin(a) * r * .74, (0, 0, 15, 13, 10, 7, 4)[i]
            pts = [(x + math.cos(b + q * math.tau / 6) * s * g, y + math.sin(b + q * math.tau / 6) * s * g) for q, g in enumerate((1.1, .8, 1.05, .9, 1.1, .75))]
            c.poly([(x + (p[0] - x) * (1 + 2 / s), y + (p[1] - y) * (1 + 2 / s)) for p in pts], INK)
            c.poly(pts, UMBER)
            c.poly(sorted(pts, key=lambda p: p[0] + p[1])[:3] + [(x, y)], CREAM)
            c.poly([pts[1], pts[2], (x, y)], CLAY)
            continue
        prism(c, OX + math.cos(a) * r0, OY + math.sin(a) * r0 * .8, b, max(9, far - r0), (17, 19, 16, 13, 10, 7, 4)[i] * rng.uniform(.75, 1.15), GLOW if i < 3 else CLEAR, .5, .4)
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .8)
        jags = .7 + .3 * np.abs((a / math.tau * 12) % 1 - .5) * 2
        for share, col in ((.78, BLUE), (.66, ICE), (.48, WHITE)):
            c.put(d < r * share * jags, col)
    c.ink(INK)
    return c


def shard(i):
    c, a = Canvas(), i * 1.5 + .5
    prism(c, OX - math.cos(a) * 13, OY - math.sin(a) * 13, a, 27, 7, GLOW if i % 2 else CLEAR, .42, .55)
    c.ink(INK)
    return c


def stone(i):
    c, a = Canvas(), i * 2 + .3
    pts = [(OX + math.cos(a + k * math.tau / 6) * r, OY + math.sin(a + k * math.tau / 6) * r) for k, r in enumerate((13, 9, 13, 10, 12, 8))]
    c.poly(pts, UMBER)
    c.poly([pts[1], pts[2], pts[3], (OX, OY)], CLAY)
    c.poly(sorted(pts, key=lambda p: p[0] + p[1])[:3] + [(OX, OY)], CREAM)
    c.ink(INK)
    return c


def main():
    counts = {'head': (head, 16), 'stuck': (stuck, 4), 'link': (link, 16), 'sweep': (sweep, 8), 'crack': (crack, 5), 'burst': (burst, 7), 'shard': (shard, 4), 'stone': (stone, 3)}
    bake('crystal-hammer', {**{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}, 'spikes-b': [(spikes, False, i) for i in range(7)], 'spikes-f': [(spikes, True, i) for i in range(7)]})


if __name__ == '__main__':
    main()
