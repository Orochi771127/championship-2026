"""Bakes the castle of the rock-shield tortoise's special (MA45, move 240) into the pixel part pack `falling-castle`.

    python scripts/vfx/specials/bake_falling_castle.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  castle            a whole castle on a lump of rock and moss with golden crystals for roofs, the pivot is the foot of the rock:
                    falls (2), has hit the floor (1), stands (1), flies apart (6); 10
  keep              the little castle of its back (1), with dust and sparks under it (2)
  shadow            what falls from above, as a shadow on the floor: a round keep with battlements (5)
  crack             the floor broken in rays, seen at a slant (5)
  slam              the blow: slabs of the floor stand up in a ring, hollow (7)
  dust              billows that roll over the floor, hollow (8)
  tower             a loose tower: leans three ways (3), goes to pieces (3)
  stone, gem        lumps of rock, golden crystals (4 each)
"""
import math
import random

import numpy as np

from bake_thunder_paw import LIGHT, VIEW, unit
from bake_toy_fortress import Works, bricks
from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, grown, near_line, rgb

INK = rgb('1c1618')[0]
STONE = rgb('4a3f42', '6e6163', '94878a', 'b8aaa8', 'dccfc8')
DARK = rgb('2e262a', '453a3e', '64575a', '84777a', 'a4979a')
MOSS = rgb('34441c', '526a24', '76922e', '98b43e', 'bcd45c')
SAND = rgb('7a5636', 'a87c4c', 'd2a468', 'ecc88c', 'fff0c4')
GOLD = rgb('9c4a0e', 'd87a14', 'ffaa24', 'ffd052', 'fff3b8')
HOT = rgb('d87a14', 'ffaa24', 'ffd052', 'fff3b8', 'ffffff')
UP = np.array((0, 1.0, 0))


def tone_of(n):
    return int(np.digitize(unit(VIEW @ np.asarray(n, float)) @ LIGHT, (-.2, .22, .58, .86)))


def facets(axes, tones, seed, count=16):
    """`paint` for an egg: it looks hewn, with a few flat sides instead of a round one."""
    rng = np.random.default_rng(seed)
    ways = rng.normal(size=(count, 3))
    ways /= np.linalg.norm(ways, axis=1)[:, None]
    m = np.linalg.inv(np.asarray(axes, float))  # normals of a stretched ball
    tone = [tone_of(w @ m.T) for w in ways]
    def paint(q):
        side = np.tensordot(ways, q, 1).argmax(0)
        for k in range(count):
            yield side == k, [tones[tone[k]]] * 5
    return paint


def boulder(w, at, size, tones, who, seed):
    rng = np.random.default_rng(seed)
    a = rng.uniform(-.5, .5)
    x, y, z = size
    axes = np.array(((x * math.cos(a), y * .3 * math.sin(a), 0), (-x * .3 * math.sin(a), y * math.cos(a), 0), (0, 0, z)))
    w.egg(at, axes, tones, who, facets(axes, tones, seed))


def gem(w, at, way, long, r, tones, who, sides=6):
    """A crystal: a short foot that gets wider, a long point; flat sides, a light edge."""
    way = unit(way)
    u = unit(np.cross(way, UP if abs(way[1]) < .9 else (0, 0, 1)))
    v = np.cross(way, u)
    def paint(end, s, turn, _):
        k = np.floor((turn / math.tau % 1) * sides).astype(int)
        for n in range(sides):
            b = (n + .5) / sides * math.tau
            t = tone_of(u * math.cos(b) + v * math.sin(b) + way * .25)
            yield k == n, tones[t]
        yield ((turn / math.tau * sides) % 1 < .12), tones[4]
    w.tube(at, way, long * .28, r * .62, r, tones, who, paint)
    w.tube(np.asarray(at, float) + way * long * .28, way, long * .72, r, .4, tones, who, paint)


def tower(w, at, r, tall, who, u=1.0, up=UP, roof=GOLD, turn=.2, window=True):
    """A round tower with battlements and a crystal for a roof, `at` its foot."""
    at, up = np.asarray(at, float), unit(up)
    x = unit(np.cross(up, (0, 0, 1)))
    z = np.cross(x, up)
    def wall(end, q, a, _):
        yield (end == 0) & bricks(a * r + 40, q, 15 * u, 11 * u), STONE[1]
        if window:
            # Its frame has x to the left or right of the viewer: the window looks to him.
            side = a * r
            for c in (-math.pi / 2, math.pi / 2):
                d = np.abs((a - c + math.pi) % math.tau - math.pi) * r
                for high in ((.62,) if tall < 70 * u else (.36, .74)):
                    yield (end == 0) & (d < 6.4 * u) & (np.abs(q - tall * high) < 10 * u), STONE[4]
                    yield (end == 0) & (d < 4.4 * u) & (np.abs(q - tall * high) < 8.4 * u), INK
        yield (end == 0) & (np.abs(q - tall + 4 * u) < 2.4 * u), DARK[1]
    w.tube(at, up, tall, r * 1.1, r, STONE, who, wall)
    w.tube(at + up * tall, up, 11 * u, r, r * 1.28, STONE, who)
    for k in range(8):
        b = k / 8 * math.tau + turn
        o = x * math.cos(b) + z * math.sin(b)
        w.box(at + up * (tall + 17 * u) + o * r * 1.06, (r * .3, 7 * u, 3.6 * u), STONE, who + 1 + k, np.stack([np.cross(up, o), up, o]))
    gem(w, at + up * (tall + 6 * u), up, r * 2.1, r * .74, roof, who + 9)


def castle(i):
    w = Works()
    hot = i == 2
    jewel = HOT if hot else GOLD
    who = 1
    # The lump it stands on: rows of hewn boulders, wider to the top.
    for y, r, n, s in ((4, 30, 7, 21), (24, 46, 9, 24), (46, 60, 11, 25), (66, 72, 13, 21), (0, 0, 1, 38), (40, 0, 1, 56), (36, 0, 1, 50)):
        for k in range(n):
            a = (k + .5 * (y > 20)) / n * math.tau + y
            seed = int(y * 100 + k)
            j = .86 + .3 * np.random.default_rng(seed).random()
            boulder(w, (r * math.cos(a), y, r * math.sin(a)), (s * j, s * .8 * j, s * j), STONE if (k * 7 + y) % 5 else DARK, who, seed)
            who += 1
    # Moss over its edge, and a yard of sand.
    rng = np.random.default_rng(8)
    for k in range(46):  # tufts of moss that hang over its edge
        a, s = k / 46 * math.tau, 6 + 7 * rng.random()
        w.egg((79 * math.cos(a), 80 - 9 * rng.random() ** 2 * (1 + (k % 5 == 0)), 79 * math.sin(a)), np.diag((s, 6 + 5 * rng.random(), s)), MOSS, who + k // 10)
    w.egg((0, 73, 0), np.diag((82, 14, 82)), MOSS, who + 5)
    who += 6
    for a, y, long, lean in ((.42, 34, 46, .35), (1.12, 14, 40, .1), (2.0, 20, 44, .2), (2.7, 40, 50, .4), (3.5, 48, 40, .5), (-.3, 50, 40, .5)):  # crystals that grow out of the rock
        o = np.array((math.cos(a), 0, math.sin(a)))
        for side, short in ((0, 1), (.36, .66)):
            p = np.array((math.cos(a + side), 0, math.sin(a + side)))
            gem(w, p * (44 + y * .5) + UP * y, p + UP * lean, long * short, 11 * short, jewel, who)
            who += 1
    # Walls between four towers, a gate to the viewer, the keep in the middle.
    spots = [(-56, 34), (56, 34), (50, -38), (-50, -38)]
    base = 82
    for n in range(4):
        (x0, z0), (x1, z1) = spots[n], spots[(n + 1) % 4]
        d = np.array((x1 - x0, 0, z1 - z0), float)
        long, d = np.linalg.norm(d), unit(d)
        out = np.array((-d[2], 0, d[0]))
        mid = np.array(((x0 + x1) / 2, base + 17, (z0 + z1) / 2))
        frame = np.stack([d, UP, out])
        def face(axis, q, front=n == 0):
            yield (axis == 2) & bricks(q[0] + 60, q[1] + 20), STONE[1]
            if front:
                for grow, tone in ((3.4, STONE[4]), (1.4, INK), (0, SAND[0])):
                    yield (axis == 2) & (np.abs(q[0]) < 13 + grow) & (q[1] < -1 + np.sqrt(np.maximum((13 + grow) ** 2 - q[0] ** 2, 0))), tone
                yield (axis == 2) & (np.abs(q[0]) < 13) & (q[1] < -1 + np.sqrt(np.maximum(169 - q[0] ** 2, 0))) & ((q[0] % 5 < 1.4) | (q[1] % 8 < 1.4)), INK
        w.box(mid, (long / 2, 18, 6), STONE, who, frame, face)
        for k in range(-3, 4):
            w.box(mid + d * k * long / 8.4 + UP * 24, (long / 26, 6, 5), STONE, who + 1 + (k + 3) % 2, frame)
        who += 4
    for (x, z), tall in zip(spots, (46, 46, 60, 60)):
        tower(w, (x, base - 4, z), 17, tall, who, roof=jewel)
        who += 10
    tower(w, (0, base, -6), 26, 86, who, 1.15, roof=jewel)
    who += 10
    # A banner on the keep.
    c = w.canvas()
    if i in (0, 1):  # it falls: air tears along its sides
        s = Canvas()
        for k, (x, y0, long) in enumerate(((-112, -60, 96), (-98, -150, 60), (114, -70, 86), (101, -150, 56), (-124, -30, 40), (125, -20, 46))):
            y = y0 - (12 if (k + i) % 2 else 0)
            s.poly([(OX + x - 4, OY + y), (OX + x + 4, OY + y), (OX + x, max(4, OY + y - long))], SAND[3])
            s.poly([(OX + x - 1.5, OY + y - 3), (OX + x + 1.5, OY + y - 3), (OX + x, max(4, OY + y - long * .8))], SAND[4])
        s.ink(SAND[1])
        s.rgb[c.on], s.on[c.on] = c.rgb[c.on], True
        c = s
    if i > 3:
        c = apart(c, w.who, (i - 3) / 6, 41)
    return c


def apart(c, who, k, seed, wide=74, high=40, drop=112, middle=70):
    """The solids of a scene fly off, each on its own way, and get smaller; some are gone sooner."""
    out, keep = Canvas(), shards(k * .5, 34, seed)
    rng = np.random.default_rng(seed)
    luck = rng.random((int(who.max()) + 1, 3))
    who = np.where(c.on, who, 0)
    for n in np.unique(who[who > 0]):
        at = (who == n) & keep
        if luck[n, 0] < k * 1.06 - .3 or at.sum() < 12:
            continue
        ys, xs = np.nonzero(at)
        x, y = xs.mean() - OX, OY - ys.mean()
        far = math.hypot(x, y - middle) or 1
        dx = x / far * wide * k ** .8 * (.6 + .8 * luck[n, 1])
        dy = -(y - middle) / far * high * k ** .8 * (.6 + .8 * luck[n, 2]) - 46 * k + drop * k * k * (.7 + .5 * luck[n, 1])
        tx, ty = np.round(xs + dx).astype(int), np.round(np.minimum(ys + dy, OY + 34 * luck[n, 2] + (ys - ys.mean()) * .8)).astype(int)
        ok = (tx > 2) & (tx < 437) & (ty > 2) & (ty < 437)
        one = Canvas()
        one.rgb[ty[ok], tx[ok]], one.on[ty[ok], tx[ok]] = c.rgb[ys[ok], xs[ok]], True
        out.put(grown(one.on), INK)
        out.rgb[one.on] = one.rgb[one.on]
    out.ink(INK)
    return out


def keep(i):
    """What it carries on its back: three towers on a bit of moss."""
    w = Works()
    w.egg((0, 0, 0), np.diag((34, 11, 22)), MOSS, 1)
    for k, (x, z) in enumerate(((-24, 8), (22, 10), (4, 13))):
        boulder(w, (x, -4, z), (13, 9, 11), STONE, 2 + k, k + 4)
    tower(w, (-23, 4, 2), 8, 24, 10, .56)
    tower(w, (24, 4, 2), 8, 18, 20, .56)
    tower(w, (0, 4, -4), 13, 36, 30, .7)
    c = w.canvas()
    if i:
        s, rng = Canvas(), random.Random(i)
        for share, tone in ((1, GOLD[0]), (.7, GOLD[2]), (.4, GOLD[4])):
            for x in (-20, 0, 20):
                long = (62 if x == 0 else 42) * (1 if (i + (x > 0)) % 2 else .8)
                s.poly([(OX + x - 11 * share, OY + 4), (OX + x + 11 * share, OY + 4), (OX + x, OY + 6 + long * share)], tone)
        s.ink(INK)
        s.rgb[c.on], s.on[c.on] = c.rgb[c.on], True
        c = s
    return c


def shadow(i):
    """A keep seen from right above, as a flat shadow: round, with battlements."""
    c, r = Canvas(), (34, 56, 78, 96, 108)[i]
    d, a = np.hypot(XX - OX, (YY - OY) / .46), np.arctan2((YY - OY) / .46, XX - OX)
    wall = d < r * (1 + .1 * (np.sin(a * 12) > 0))
    for k in range(4):
        b = (k + .5) * math.pi / 2
        x, y = OX + math.cos(b) * r * .86, OY + math.sin(b) * r * .86 * .46
        e, f = np.hypot(XX - x, (YY - y) / .46), np.arctan2((YY - y) / .46, XX - x)
        wall |= e < r * .32 * (1 + .14 * (np.sin(f * 8) > 0))
    c.put(wall, INK)
    return c


def crack(i):
    c, rng = Canvas(), random.Random(9)
    long, fat = (70, 128, 128, 128, 128)[i], (7, 7, 5.4, 3.6, 2)[i]
    for k in range(11):
        a = (k + rng.uniform(-.25, .25)) / 11 * math.tau
        x, y, far = 0.0, 0.0, long * rng.uniform(.72, 1.1)
        for n in range(4):
            b = a + rng.uniform(-.5, .5)
            nx, ny = x + math.cos(b) * far / 4, y + math.sin(b) * far / 4
            q = fat * (1 - n / 4.4)
            for r, tone in ((q, INK), (q * .5, GOLD[1] if i < 3 else GOLD[0]), (q * .22, GOLD[3])):
                if tone is INK or i < 4:
                    near_line(c, OX + x, OY + y * .5, OX + nx, OY + ny * .5, r, tone)
            x, y = nx, ny
    return c


def slam(i):
    """Slabs of the floor, thrown up round the foot of the rock: they stand, lean out, fly."""
    c, rng = Canvas(), random.Random(12)
    out, high, size = (84, 108, 122, 134, 144, 152, 158)[i], (2, 8, 18, 24, 22, 10, -4)[i], (.8, 1.2, 1.24, 1.06, .84, .56, .3)[i]
    slabs = []
    for k in range(17):
        a = (k + rng.uniform(-.2, .2)) / 17 * math.tau
        slabs.append((math.sin(a), math.cos(a), rng.uniform(.7, 1.25), rng.uniform(-6, 6)))
    for s, co, q, off in sorted(slabs):
        x, y = OX + co * (out + off), OY + s * (out + off) * .46 - high * q * (.8 + .4 * (off > 0))
        t, wide, lean = 50 * size * q, 21 * size * q, co * 34 * size
        tip = x + lean + off * .8
        low = [(x - wide, y + 3), (x - wide * .3, y + 9 * size), (x + wide * .5, y + 7 * size), (x + wide, y + 1)]
        s2 = Canvas()
        s2.poly([*low, (x + wide * .72 + lean * .5, y - t * .46), (tip + wide * .2, y - t * .94), (tip, y - t), (x - wide * .74 + lean * .45, y - t * .5)], STONE[1])
        s2.poly([low[0], low[1], (tip + wide * .1, y - t * .84), (tip, y - t), (x - wide * .74 + lean * .45, y - t * .5)], STONE[3])
        s2.poly([low[1], (x + wide * .16, y + 6 * size), (tip + wide * .2, y - t * .94), (tip + wide * .02, y - t * .86)], STONE[2])
        s2.poly([low[0], low[1], low[2], low[3], (x + wide * .82 + lean * .16, y - t * .13), (x + wide * .1, y - t * .02), (x - wide * .3, y - t * .16), (x - wide * .9 + lean * .16, y - t * .14)], SAND[1])
        s2.poly([low[0], low[1], (x - wide * .3, y - t * .16), (x - wide * .9 + lean * .16, y - t * .14)], SAND[2])
        s2.ink(INK)
        c.rgb[s2.on], c.on[s2.on] = s2.rgb[s2.on], True
    return c


def dust(i):
    c, rng = Canvas(), random.Random(23)
    ring, fat = (74, 96, 114, 128, 140, 150, 158, 164)[i], (20, 29, 31, 29, 24, 18, 11, 6)[i]
    puffs = []
    for k in range(34):
        a = k / 34 * math.tau + rng.uniform(-.1, .1)
        s = rng.uniform(.8, 1.15) if k % 3 == 0 else rng.uniform(.42, .74)
        far = ring * rng.choice((.9, 1, 1.1))
        puffs.append((OX + math.cos(a) * far, OY + math.sin(a) * far * .42 - fat * s * .5, fat * s))
    puffs.sort(key=lambda p: p[1])
    for share, dx, dy, tone in ((1.08, 0, .08, SAND[0]), (.94, -.04, -.08, SAND[1]), (.7, -.14, -.28, SAND[2]), (.4, -.24, -.48, SAND[3])):
        for x, y, r in puffs:
            disc(c, x + dx * r, y + dy * r, r * share, ((1, tone),), .86)
    c.ink(INK)
    return c


def loose(i):
    w = Works()
    lean = ((-.5, .85), (.62, .8), (-.12, 1))[i % 3] if i < 3 else (-.5, .85)
    up = unit((lean[0], lean[1], .12))
    tower(w, -up * 8, 21, 62, 1, .9, up)
    for k in range(6):
        a = k / 6 * math.tau
        boulder(w, (27 * math.cos(a), -4, 27 * math.sin(a)), (12, 9, 11), STONE if k % 2 else DARK, 20 + k, k + 30)
    c = w.canvas()
    return apart(c, w.who, (0, 0, 0, .3, .6, .88)[i], 8, 50, 26, 70, 34) if i > 2 else c


def stone(i):
    w = Works()
    a = i * 1.5
    axes = np.array(((17 * math.cos(a), 17 * math.sin(a), 0), (-13 * math.sin(a), 13 * math.cos(a), 0), (0, 0, 14)))
    w.egg((0, 0, 0), axes, STONE, 1, facets(axes, STONE, 3, 12))
    if i % 2:
        w.egg((-4, 9, 3), np.diag((9, 5, 8)), MOSS, 2)
    return w.canvas()


def jewel(i):
    w, a = Works(), i * math.pi / 2 + .5
    d = np.array((math.cos(a), math.sin(a), .3))
    gem(w, -d * 15, d, 36, 9, GOLD, 1)
    return w.canvas()


def main():
    counts = {'castle': (castle, 10), 'keep': (keep, 3), 'shadow': (shadow, 5), 'crack': (crack, 5), 'slam': (slam, 7), 'dust': (dust, 8), 'tower': (loose, 6), 'stone': (stone, 4), 'gem': (jewel, 4)}
    bake('falling-castle', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
