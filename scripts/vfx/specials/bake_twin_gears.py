"""Bakes the two gears of the star-ring gear spirit's special (GR26, move 107) into the pixel part pack `twin-gears`.

    python scripts/vfx/specials/bake_twin_gears.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  gold, red         a gear with golden teeth and one with dark red teeth, each with a star and a ruby: turns a quarter round, the
                    one against the other, so that tooth fits into gap where they meet (12), breaks up through the floor (3),
                    goes to pieces (4); 19 each. Their middles are 2 x 88 apart when they mesh, and 99 above the floor
  shower            sparks that spray up and down from between them (6)
  burst             the blow: a flash of metal, then a ring of splinters, hollow (7)
  tooth, cog, spark, dust    broken teeth, small gears, sparks (4 each), dust of the floor (5)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, grown, near_line, rgb

INK, BLACK, WINE, MAROON, CRIMSON, SCARLET, BLUSH = rgb('170a10', '300f1a', '561526', '841f38', 'b42c46', 'e8485a', 'ffa08c')
BROWN, BRONZE, GOLD, HONEY, SHINE = rgb('5a3010', 'a0641c', 'dc9c30', 'fbca54', 'fff2b0')
SAND, CREAM, WHITE = rgb('cbb49a', 'f4e6d0', 'fffcf2')
ORANGE, AMBER, YOLK = rgb('f4602a', 'ffa432', 'ffe069')
DUST = rgb('5c4a48', '8c7468', 'bca48e', 'e4d2b8')
GOLDEN, RED = (BROWN, BRONZE, GOLD, HONEY, SHINE), (BLACK, WINE, MAROON, CRIMSON, SCARLET)
TIP, ROOT = 99, 77


def moved(mask, dx, dy):
    return np.roll(mask, (dy, dx), (0, 1))


def relief(c, mask, tones, k=2, sunk=False):
    """A flat piece of metal with a lit and a dark edge; `sunk`: it lies lower than what is round it."""
    dark, low, flat, high, shine = tones
    c.put(mask, flat)
    lit, dim = mask & ~moved(mask, k, k), mask & ~moved(mask, -k, -k)
    c.put(lit, low if sunk else high)
    c.put(dim, high if sunk else low)
    c.put(mask & ~moved(mask, 1, 1), dark if sunk else shine)
    c.put(mask & ~moved(mask, -1, -1), flat if sunk else dark)


def gear(kind, turn, drop=0):
    c = Canvas()
    metal, field = (GOLDEN, RED) if kind == 'gold' else (RED, GOLDEN)
    cy = OY + drop
    def shape(ox, oy, cut=0.0):
        r, t = np.hypot(XX - OX - ox, YY - cy - oy), np.arctan2(YY - cy - oy, XX - OX - ox) - turn
        off = np.abs((t / (math.tau / 12) + 0.5) % 1 - 0.5) * math.tau / 12  # how far from the middle of the nearest tooth
        k = np.clip((r - ROOT) / (TIP - ROOT), 0, 1)
        return (r < ROOT - cut) | (r < TIP - cut) & (off * r < 13.4 - 5.6 * k - cut), r, t, off
    body, r, t, off = shape(0, 0)
    # Windows between the four arms, through which one sees.
    quarter = np.abs((t / (math.tau / 4)) % 1 - 0.5) * math.tau / 4
    window = lambda more: (r > 33 - more) & (r < 56 + more) & (quarter * r < (r - 14) * 0.62 + more)
    whole = body & ~window(0) & (YY < 424)
    side = np.zeros_like(body)
    for d in range(1, 11):  # how thick it is, down to the right
        side |= moved(whole, d, int(d * 0.8))
    c.put(side, metal[0])
    c.put(side & moved(whole, 4, 3), metal[1])
    c.put(side & ~moved(side, -1, -1), INK)
    c.put(grown(whole), INK)
    relief(c, whole, metal, 3)
    # A plate on every tooth, a sunk ring of the other colour with studs, the raised rim round the windows.
    relief(c, (r > 80) & (r < 93) & (off * r < 4.6), field, 1, True)
    relief(c, (r > 60) & (r < 73), field, 2, True)
    for k in range(12):
        a = turn + (k + 0.5) * math.tau / 12
        x, y = OX + math.cos(a) * 66.5, cy + math.sin(a) * 66.5
        disc(c, x + 0.7, y + 0.7, 4.4, ((1, metal[0]),))
        disc(c, x, y, 3.8, ((1, metal[3]),))
        disc(c, x - 1, y - 1, 1.6, ((1, metal[4] if kind == 'gold' else BLUSH),))
    # The star: four long points along the arms, cream like its wings, half of each in the shade.
    for k in range(4):
        a = turn + k * math.pi / 2
        p = lambda rr, b=0.0: (OX + math.cos(a + b) * rr, cy + math.sin(a + b) * rr)
        c.poly([p(20, -0.9), p(58), p(20, 0.9)], INK)
        for s in (-1, 1):
            bright = math.cos(a + s * math.pi / 2) * -0.6 + math.sin(a + s * math.pi / 2) * -0.8 > 0
            c.poly([p(18, s * 0.8), p(54.5), p(10)], CREAM if bright else SAND)
        near_line(c, *p(20), *p(50), 0.7, WHITE)
    # Hub and ruby.
    for rr, tone in ((27, INK), (25.4, metal[1]), (24.4, metal[2])):
        disc(c, OX, cy, rr, ((1, tone),))
    disc(c, OX - 1.4, cy - 1.6, 22, ((1, metal[3]), (0.94, metal[2])))
    for k in range(8):
        a = turn + k * math.tau / 8
        disc(c, OX + math.cos(a) * 20.4, cy + math.sin(a) * 20.4, 1.9, ((1, metal[4]),))
    for rr, d, tone in ((16.6, 0, INK), (15, 0, MAROON), (13, -0.8, CRIMSON), (9, -2.4, SCARLET)):
        disc(c, OX + d, cy + d, rr, ((1, tone),))
    q = turn * 2
    c.poly([(OX + math.cos(q + k * math.pi / 4) * (9.4 if k % 2 == 0 else 3), cy + math.sin(q + k * math.pi / 4) * (9.4 if k % 2 == 0 else 3)) for k in range(8)], YOLK)
    disc(c, OX - 6, cy - 6.4, 2.6, ((1, WHITE),))
    return c


def one_of(kind, i):
    base, way = (0, 1) if kind == 'gold' else (math.radians(15), -1)
    step = math.radians(7.5)
    if i < 12:
        c = gear(kind, base + way * i * step)
    elif i < 15:  # comes up through the floor, which breaks
        k = i - 12
        c = gear(kind, base + way * (k - 3) * step, (138, 84, 34)[k])
        c.on &= YY < OY + 94
        half = math.sqrt(max(0, TIP ** 2 - (94 - (138, 84, 34)[k]) ** 2))
        for n in range(15):
            u = (n / 14 - 0.5) * 2
            x, y, s = OX + u * (half + 14), OY + 98 - 7 * (1 - u * u), 9 + 5 * ((n * 7) % 3)
            c.poly([(x - s, y + 4), (x - s * 0.4 + u * 7, y - s * 1.3), (x + s * 0.7 + u * 5, y - s * 0.5), (x + s, y + 4)], DUST[n % 2])
            c.poly([(x - s * 0.7, y + 2), (x - s * 0.4 + u * 7, y - s * 1.1), (x + u * 4, y)], DUST[2])
    else:
        c = gear(kind, base + way * 2 * step)
        c.on &= shards((i - 14) * 0.21, 30, 4 if kind == 'gold' else 9)
    c.ink(INK)
    return c


def shower(i):
    """Sparks that fly off in long bows, up and down; free in the middle."""
    c = Canvas()
    for layer in range(2):
        rng = random.Random(31)
        for k in range(40):
            down = k % 3 == 2
            a = (math.pi / 2 if down else -math.pi / 2) + rng.uniform(-0.75, 0.75)
            speed, start = rng.uniform(0.7, 1.15), rng.random()
            t = (start + i / 6) % 1
            if t > 0.92:
                continue
            at = lambda q: (OX + math.cos(a) * (34 + 150 * speed * q), OY + math.sin(a) * (38 + (92 if down else 160) * speed * q) + (0 if down else 74 * q * q))
            p, q = at(t), at(max(0, t - 0.13))
            wide = 3.6 * (1 - t) + 1.2
            dx, dy = p[0] - q[0], p[1] - q[1]
            n = math.hypot(dx, dy) or 1
            nx, ny = -dy / n * wide, dx / n * wide
            tone, core = ((YOLK, WHITE) if t < 0.36 else (AMBER, YOLK) if t < 0.68 else (ORANGE, AMBER))
            if layer == 0:
                c.poly([q, (p[0] + nx, p[1] + ny), (p[0] + dx / n * wide * 1.6, p[1] + dy / n * wide * 1.6), (p[0] - nx, p[1] - ny)], tone)
            else:
                near_line(c, p[0], p[1], p[0] - dx * 0.4, p[1] - dy * 0.4, wide * 0.4, core)
        if layer == 0:
            c.ink(MAROON)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(23)
    r = (58, 94, 88, 97, 106, 113, 118)[i]
    if i < 2:
        for share, tone in ((1.1, CRIMSON), (0.98, ORANGE), (0.82, YOLK), (0.56, WHITE)):
            c.poly([(OX + math.cos(k / 32 * math.tau) * r * share * ((1.42 if k % 8 == 0 else 1.0 + 0.16 * (k % 4 == 0)) if k % 2 == 0 else 0.68), OY + math.sin(k / 32 * math.tau) * r * share * ((1.42 if k % 8 == 0 else 1.0 + 0.16 * (k % 4 == 0)) if k % 2 == 0 else 0.68)) for k in range(32)], tone)
        c.ink(INK)
        return c
    for k in range(20):  # splinters: long four-edged needles, white hot
        a = k / 20 * math.tau + rng.uniform(-0.09, 0.09)
        start, long = r * (0.5 + 0.075 * i), r * rng.uniform(0.44, 0.86) * (0, 0, 1, 1, 0.86, 0.6, 0.36)[i]
        half = (0, 0, 9, 8, 6.4, 4.6, 3)[i] * rng.uniform(0.8, 1.2)
        ux, uy = math.cos(a), math.sin(a)
        p = lambda s, w: (OX + ux * (start + s * long) - uy * w, OY + uy * (start + s * long) * 0.9 + ux * w)
        tones = ((ORANGE, YOLK, WHITE), (SCARLET, AMBER, YOLK), (AMBER, WHITE, WHITE))[k % 3]
        lit = 1 if -uy * -0.6 + ux * -0.8 > 0 else -1
        c.poly([p(0, 0), p(0.32, half), p(1, 0), p(0.32, -half)], tones[0])
        c.poly([p(0, 0), p(0.32, half * lit), p(1, 0)], tones[1])
        near_line(c, *p(0.14, half * lit * 0.2), *p(0.6, half * lit * 0.2), 0.9, tones[2])
    c.ink(INK)
    return c


def tooth(i):
    c, a = Canvas(), i * 1.1 + 0.3
    tones = GOLDEN if i % 2 == 0 else RED
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
    c.poly([p(-12, 12), p(-7, -11), p(8, -11), p(15, 9), p(6, 15)], tones[1])
    c.poly([p(-12, 10), p(-7, -11), p(5, -11), p(8, 9), p(0, 12)], tones[2])
    c.poly([p(-10, 8), p(-6, -10), p(-1, -10), p(-3, 9)], tones[3])
    near_line(c, *p(-9, 5), *p(-6, -8), 0.9, tones[4])
    c.ink(INK)
    return c


def cog(i):
    c, a, w = Canvas(), i * 0.2, (1, 0.78, 0.44, 0.78)[i]
    for off, tones in ((3, (BROWN, BROWN, BROWN)), (0, (GOLD, HONEY, CREAM))):
        for k in range(8):
            t = a + k / 8 * math.tau
            c.poly([(OX + off + math.cos(t + d) * r * w, OY + math.sin(t + d) * r) for d, r in ((-0.27, 12), (-0.17, 21), (0.17, 21), (0.27, 12))], tones[0])
        for r, tone in ((16, tones[0]), (13.6, tones[1]), (10.4, tones[2])):
            c.dot(OX + off, OY, 22, lambda X, Y: np.hypot((X - OX - off) / w, Y - OY) < r, tone)
    c.poly([(OX + math.cos(k * math.pi / 4) * (9 if k % 2 == 0 else 3.4) * w, OY + math.sin(k * math.pi / 4) * (9 if k % 2 == 0 else 3.4)) for k in range(8)], CRIMSON)
    c.ink(INK)
    return c


def spark(i):
    c, r = Canvas(), (15, 12, 8.5, 5)[i]
    for share, tone in ((1, ORANGE), (0.76, YOLK), (0.42, WHITE)):
        c.poly([(OX + math.cos(k * math.pi / 4) * r * share * (1 if k % 2 == 0 else 0.3), OY + math.sin(k * math.pi / 4) * r * share * (1 if k % 2 == 0 else 0.3)) for k in range(8)], tone)
    c.ink(MAROON)
    return c


def dust(i):
    c, r = Canvas(), (10, 15, 16, 12, 6)[i]
    spots = ((-13, 1, 0.8), (12, 2, 0.86), (0, -6, 1.05))
    for (share, d), tone in zip(((1, 0), (0.86, -0.1), (0.62, -0.24), (0.3, -0.42)), DUST):
        for x, y, s in spots:
            disc(c, OX + x * (1 + i * 0.22) + d * r, OY + y - i * 2 + d * r, r * s * share, ((1, tone),), 0.9)
    c.ink(INK)
    return c


def main():
    clips = {kind: [(one_of, kind, i) for i in range(19)] for kind in ('gold', 'red')}
    for name, maker, n in (('shower', shower, 6), ('burst', burst, 7), ('tooth', tooth, 4), ('cog', cog, 4), ('spark', spark, 4), ('dust', dust, 5)):
        clips[name] = [(maker, i) for i in range(n)]
    bake('twin-gears', clips)


if __name__ == '__main__':
    main()
