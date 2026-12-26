"""Bakes the bird king of the peacock's special (AW19, move 362) into the pixel part pack `heaven-beak`.

    python scripts/vfx/specials/bake_heaven_beak.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  head              the head of the king of birds that comes down out of a cloud of feathers, his golden beak to the lower right:
                    the cloud gathers (2), he looks out (1), cries (1), draws back (1), comes down (1), pecks (1), stays (1), is
                    feathers again (3); 11. The tip of his beak at the blow is TIP from the pivot
  plume-a, -b       a long train feather with an eye that stands in the floor, upright and bent outwards: falls (1), sticks and
                    shivers (2), sways (2), its eye shines (1), falls to down (2); 8 each
  crack             the floor where he pecks: breaks, light in the cracks, goes dark (5)
  burst             the blow: feathers and light, hollow (7)
  feather, gleam    what flies (4 each)
"""
import math
import random

import numpy as np

from bake_circus_hoop import Scene, unit
from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, SOOT, STONE, ROCK = rgb('180a14', '3a2a38', '66505c', '9c8490')
DARK, WINE, ROSE, PINK = rgb('5c0f34', 'a81c50', 'd8386e', 'ff86a4')
UMBER, BRONZE, GOLD, SUN, PALE, WHITE = rgb('7a481a', 'c48a30', 'f6c452', 'ffe084', 'fff6cc', 'ffffff')
FAWN, CREAM, MILK = rgb('c8a088', 'f8dcc0', 'fff4e4')
NIGHT, PETROL, TEAL, MINT, BLUE = rgb('062f42', '06607a', '12a4b0', '8ce8dc', '1c5cd0')
BEAK, RED, FACE, GREEN = (UMBER, BRONZE, GOLD, SUN, PALE), (DARK, WINE, WINE, ROSE, PINK), (FAWN, FAWN, CREAM, MILK, WHITE), (NIGHT, PETROL, PETROL, TEAL, MINT)
VANES = {'red': (DARK, WINE, ROSE, PINK), 'gold': (UMBER, BRONZE, GOLD, PALE), 'white': (FAWN, CREAM, MILK, WHITE), 'green': (NIGHT, PETROL, TEAL, MINT)}


def feather(c, x, y, angle, long, wide, kind, curl=0, eye=0, stem=.12, shine=False):
    """One feather from its root: a dark edge, two sides of the vane, slits, the shaft; `eye`: the size of the eye at its end."""
    ux, uy = math.cos(angle), math.sin(angle)
    k = ((XX - x) * ux + (YY - y) * uy) / long
    q = np.clip(k, 0, 1)
    v = -(XX - x) * uy + (YY - y) * ux - curl * q * q
    near = (np.abs(v) < wide + eye + 3) & (k > -.03) & (k < 1.12)
    if not near.any():
        return
    f = np.clip((q - stem) / (1 - stem), 0, 1)
    body = wide * np.sin(np.clip(f * .92 + .08, 0, 1) ** .8 * math.pi) ** .62 * (k > stem) * (k < 1)
    slit = np.abs(((k * long / 13 + np.abs(v) / wide * .9) % 1) - .5) < .06
    up = v * (1 if ux > 0 else -1) < 0  # the side to the light
    dark, low, high, pale = VANES[kind]
    c.put(near & (np.abs(v) < body + 1.8) & (body > 0), INK)
    c.put(near & (np.abs(v) < body), dark)
    c.put(near & (np.abs(v) < body * .84) & ~slit, low)
    c.put(near & (np.abs(v) < body * .84) & up & ~slit, high)
    c.put(near & (np.abs(v + (1.5 if ux > 0 else -1.5)) < body * .3) & up & (f > .15) & ~slit, pale)
    c.put(near & (np.abs(v) < 1.7) & (k > 0) & (k < .93), pale if stem < .3 else UMBER)
    c.put(near & (np.abs(v) < .9) & (k > 0) & (k < .93), pale)
    if eye:
        ex, ey = x + ux * long * (.84 if stem < .3 else .76) - uy * curl * .64, y + uy * long * (.84 if stem < .3 else .76) + ux * curl * .64
        a, b = (XX - ex) * ux + (YY - ey) * uy, -(XX - ex) * uy + (YY - ey) * ux
        egg = np.hypot(a / 1.24, b) + .22 * a * (a < 0)
        rows = ((1.12, INK), (1.02, BRONZE), (.94, SUN if not shine else WHITE), (.76, PETROL), (.7, TEAL if not shine else MINT), (.5, WINE), (.44, ROSE), (.34, BLUE), (.16, WHITE if shine else MINT))
        for share, tone in rows:
            c.put(egg < eye * share, tone)


#        head turned down (degrees), how far he has come out (0-1), beak open, cloud
POSE = ((10, None, 0, .5), (10, None, 0, .86), (14, .36, 0, 1), (4, .5, 1, 1), (-16, .2, .2, 1), (28, .7, .4, 1), (46, 1, 0, 1), (46, 1, .1, .96), (46, 1, .1, .9), (46, 1, .1, .7), (46, 1, .1, .5))
ROOT = np.array((-52.0, 142.0, 0))  # x right, y up from the pivot: the middle of the cloud


def place(i):
    turn, out, *_ = POSE[i]
    a = math.radians(turn)
    skull = ROOT + np.array((10 + 30 * out, -42 - 158 * out, 0))
    return skull, np.array((math.cos(a), -math.sin(a), 0)), np.array((math.sin(a), math.cos(a), 0))


def tip(i):
    skull, F, T = place(i)
    return skull + F * 119 - T * 44


def head(i):
    c, rng = Canvas(), random.Random(12)
    turn, out, gape, cloud = POSE[i]
    rx, ry = OX + ROOT[0], OY - ROOT[1]

    def ring(row):
        # The cloud: feathers heaped over each other, all of them outwards; the front of it hangs over the neck.
        many, wide, tall = ((22, 74, 34), (17, 56, 26), (12, 30, 15))[row]
        spots = sorted((math.sin(k * 2.4) * (k + .8) ** .5 / many ** .5, math.cos(k * 2.4) * (k + .8) ** .5 / many ** .5, k) for k in range(many))
        for v, u, k in spots:
            x, y = rx + u * wide * cloud, ry + v * tall * cloud
            a = math.atan2(v * tall + 5, u * wide * .8) + rng.uniform(-.35, .35) + .07 * math.sin(i * 1.7 + k)
            size = cloud * rng.uniform(.8, 1.2)
            feather(c, x, y, a, 44 * size, 12.5 * size, ('red', 'white', 'gold', 'green', 'white')[(k + row) % 5], 9 * math.sin(k * 2.1), stem=.02)
        if not row:
            disc(c, rx, ry, 52 * cloud, ((1, DARK),), .5)
    ring(0)
    if out is None:
        if i == 1:
            tongue(c, rx + 16, ry + 14, .8, 74, 15, 16, (INK, BRONZE, SUN))
        ring(1)
        ring(2)
        c.ink(INK)
        return c
    skull, F, T = place(i)
    s, Z = Scene(INK, 0), np.array((0, 0, 1.0))
    at = lambda f, t, z=0: skull + F * f + T * t + Z * z
    flat = lambda p: (OX + p[0], OY - p[1])
    way = lambda d: math.atan2(-d[1], d[0])
    # The crest behind the head: long feathers with eyes, short ones between.
    for k in range(9):
        b = math.radians(-14 + k * 19)
        d = -F * math.cos(b) * .95 + T * math.sin(b)
        x, y = flat(at(-6, 16) + d * 14)
        long = (62, 104, 72, 116, 78, 116, 70, 96, 52)[k]
        feather(c, x, y, way(d), long, 11 if k % 2 else 10, ('red', 'green', 'gold', 'red', 'white', 'green', 'gold', 'red', 'gold')[k], (-16 + k * 3) * (1.6 if i in (5, 6) else 1), 15 if k % 2 else 0, stem=.04, shine=i in (3, 6, 7))
    # The neck: rows of feathers over each other.
    pit, chest = ROOT + np.array((0, -20, -6)), at(-24, -4)
    s.limb([pit, pit * .5 + chest * .5 + np.array((-9, 0, 0)), chest], (31, 29, 34), 1, FACE)
    span = np.linalg.norm(chest - pit)
    for j in range(int(span / 19) + 1):
        q = pit + (chest - pit) * min(1, (j + .4) * 19 / span) + np.array((-7, 0, 0))
        for b in np.linspace(-1.35, 1.35, 7):
            side = np.array((math.sin(b), 0, math.cos(b)))
            s.spike(q + side * 25, unit(pit - chest) * -.92 + side * .34, 30, 11.5, 2 + j * 7 + int(b * 2 + 3), (RED, FACE, BEAK, FACE)[(j + (abs(b) > .9)) % 4], fat=.6)
    # The skull, its mask of wine, the brow of gold.
    s.egg(at(0, 0), (F * 40, T * 35, Z * 32), FACE, 90)
    s.egg(at(10, 7, 8), (F * 31, T * 17, Z * 27), RED, 91)
    s.limb([at(36, 8, 27), at(18, 18, 30), at(-22, 30, 22)], (6, 8, 3), 92, BEAK)
    for k, tones in enumerate((RED, GREEN, BEAK, RED)):  # cheek feathers
        s.spike(at(-2 - k * 5, -4 - k * 8, 24), -F * (1 - k * .12) - T * (.1 + k * .22) + Z * .12, 48 - k * 5, 10, 93 + k, tones, bend=T * 6, fat=.6)
    s.egg(at(15, 7, 32), (F * 12.5, T * 10, Z * 5), (UMBER, BRONZE, SUN, PALE, WHITE), 98)
    s.egg(at(17, 7, 35.5), (F * 8, T * 7.8, Z * 4), GREEN if i not in (3, 6, 7) else (TEAL, MINT, WHITE, WHITE, WHITE), 99)
    if i not in (3, 6, 7):
        s.egg(at(18, 7, 39), 2.8, (INK,) * 5, 100)
        s.egg(at(15.5, 9.6, 40), 1.6, (WHITE,) * 5, 101)
    # The beak.
    curve = lambda *rows: ([at(*p[:-1]) for p in rows], [p[-1] for p in rows])
    way2, thick = curve((24, 2, 0, 27), (46, 8, 0, 27), (70, 8, 0, 23), (92, 0, 0, 17), (108, -14, 0, 10), (117, -30, 0, 5), (119, -44, 0, 1.4))
    s.limb(way2, thick, 102, BEAK, 1)
    way2, thick = curve((30, 14, 14, 13), (60, 20, 11, 10), (86, 12, 8, 7), (105, -3, 5, 3))
    s.limb(way2, thick, 102, (GOLD, GOLD, SUN, PALE, WHITE), 1)
    g = gape * .6
    turn2 = lambda f, w: (24 + (f - 24) * math.cos(g) + (w + 16) * math.sin(g), -16 + (w + 16) * math.cos(g) - (f - 24) * math.sin(g))
    way2, thick = curve(*((*turn2(f, w), 0, n) for f, w, n in ((22, -15, 16), (48, -18, 15), (72, -19, 11), (90, -17, 6), (99, -13, 1.6))))
    s.limb(way2, thick, 104, (UMBER, UMBER, BRONZE, GOLD, SUN), 1)
    if gape > .5:
        s.spike(at(30, -14, 2), F - T * .3, 62, 8, 105, RED, bend=T * 16)
    s.egg(at(48, 14, 28), (F * 6, T * 3, Z * 4), (INK,) * 5, 106)
    for k in range(3):  # a diadem before the crest
        s.spike(at(22 - k * 15, 28 + k * 2, 8), T + F * (.5 - k * .34), 30 - abs(k - 1) * 7, 7, 107 + k, BEAK)
        s.egg(at(22 - k * 15, 30 + k * 2, 15), 4.4, GREEN, 110)
    d = s.canvas()
    c.put(d.on, INK)
    c.rgb[d.on] = d.rgb[d.on]
    ring(1)
    ring(2)
    c.ink(INK)
    if i > 7:
        gone = (.24, .52, .82)[i - 8]
        c.on &= shards(gone, 30, 4)
        for k in range(20 - (i - 8) * 5):
            q = ROOT + (skull + F * 60 - ROOT) * rng.uniform(-.1, 1.2) + np.array((rng.uniform(-64, 64), rng.uniform(-26, 26), 0))
            feather(c, OX + q[0], OY - q[1], rng.uniform(.6, 2.5), rng.uniform(24, 40), rng.uniform(6, 9), ('red', 'gold', 'white', 'green')[k % 4], 8, stem=.05)
        c.ink(INK)
    return c


def plume(kind, i):
    c = Canvas()
    lean = (0, .30)[kind == 'b'] + (.10, .13, -.09, .03, -.03, .0, .02, .02)[i]
    lift, tall = 26 if i == 0 else 0, 168 if kind == 'a' else 158
    a = -math.pi / 2 + lean
    for k in range(9):  # loose barbs along the bare shaft
        q = .1 + k * .06
        x, y = OX + math.cos(a) * tall * q, OY - lift + math.sin(a) * tall * q
        for side in (-1, 1):
            tongue(c, x, y, a + side * .75, 15 + k * 1.6, 2.6, side * -5, (PETROL, TEAL) if k % 3 else (BRONZE, SUN))
    c.ink(INK)
    feather(c, OX, OY - lift, a, tall, 31, 'green' if kind == 'a' else 'red', 15 + (0, 4, -4, 2, -2, 0, 0, 0)[i], 17, stem=.42, shine=i == 5)
    if i:  # where it stands in the floor
        for k in range(5):
            u = k / 2 - 1
            up = (19, 16, 13, 12, 12, 12, 9, 6)[i]
            c.poly([(OX + u * 13 - 6, OY + 5), (OX + u * 18, OY - up * (.6 + .4 * (k % 2))), (OX + u * 13 + 6, OY + 5)], STONE if k % 2 else SOOT)
            c.poly([(OX + u * 13 - 6, OY + 5), (OX + u * 18, OY - up * (.6 + .4 * (k % 2))), (OX + u * 13 - 1, OY + 5)], ROCK)
    c.ink(INK)
    if i > 5:
        c.on &= shards((i - 5) * .33, 17, 5)
        c.ink(INK)
    return c


def crack(i):
    c, rng = Canvas(), random.Random(3)
    r = (50, 92, 100, 100, 96)[i]
    for k in range(11):
        a = k / 11 * math.tau + rng.uniform(-.15, .15)
        x, y, w, long = OX, OY, (8, 8, 7, 5, 4)[i], r * rng.uniform(.7, 1.15) / 4
        for j in range(4):
            b = a + rng.uniform(-.5, .5)
            nx, ny = x + math.cos(b) * long, y + math.sin(b) * long * .5
            for share, tone in ((1, INK), (.55, (SUN, GOLD, BRONZE, UMBER, INK)[i]), (.25, (WHITE, PALE, SUN, BRONZE, INK)[i])):
                near_line(c, x, y, nx, ny, max(.8, w * share * (1 - j * .22)), tone)
            x, y = nx, ny
    for k in range(9):  # slabs turned up round the hole
        a = k / 9 * math.tau + .2
        x, y, up = OX + math.cos(a) * 33, OY + math.sin(a) * 17, (26, 24, 19, 15, 9)[i] * (1 if k % 2 else .7)
        c.poly([(x - 12, y + 5), (x + math.cos(a) * 14, y - up), (x + 12, y + 6)], STONE)
        c.poly([(x - 12, y + 5), (x + math.cos(a) * 14, y - up), (x - 1, y + 6)], ROCK)
    c.ink(INK)
    if i > 3:
        c.on &= shards(.45, 18, 2)
        c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(21)
    r = (66, 104, 114, 122, 128, 131, 133)[i]
    start = r * ((.12, .2)[i] if i < 2 else .46 + .07 * i)
    for k in range(20):
        a = k / 20 * math.tau + rng.uniform(-.05, .05)
        x, y, long = OX + math.cos(a) * start, OY + math.sin(a) * start * .9, (r * rng.uniform(.95, 1.22) - start * .55) * (1 if i < 3 else 1 - .13 * (i - 2))
        if k % 2:
            tongue(c, x, y, a, long * .92, (14, 16, 14, 11, 8, 5, 3)[i], 0, (BRONZE, SUN, WHITE))
        else:
            feather(c, x, y, a, long, (15, 17, 15, 13, 10, 7, 5)[i], ('red', 'green', 'white')[k // 2 % 3], 12 * (1 if k % 4 else -1), stem=.03)
    if i < 2:
        a = np.arctan2(YY - OY, XX - OX)
        jag = .74 + .26 * np.abs((a / math.tau * 12) % 1 - .5) * 2
        for share, tone in ((.84, GOLD), (.7, PALE), (.5, WHITE)):
            c.put(np.hypot(XX - OX, (YY - OY) / .9) < r * share * jag, tone)
    c.ink(INK)
    return c


def small(i):
    c, a = Canvas(), (.4, 1.3, 2.5, 3.6)[i]
    long = 38
    feather(c, OX - math.cos(a) * long / 2, OY - math.sin(a) * long / 2, a, long, (9, 6, 9, 5)[i], ('red', 'gold', 'white', 'green')[i], 8 * (1 if i % 2 else -1), stem=.08)
    c.ink(INK)
    return c


def gleam(i):
    c, r = Canvas(), (13, 11, 8, 5)[i]
    dx, dy = np.abs(XX - OX), np.abs(YY - OY)
    for share, tone in ((1, BRONZE), (.74, SUN), (.42, WHITE)):
        c.put((np.sqrt(dx / (r * share)) + np.sqrt(dy / (r * share)) < 1.12) | (np.hypot(dx, dy) < r * .4 * share), tone)
    c.ink(INK)
    return c


def main():
    print('TIP', [tuple(np.round(tip(i)[:2] * (1, -1))) for i in range(2, 8)])
    clips = {name: [(maker, i) for i in range(n)] for name, maker, n in (('head', head, 11), ('crack', crack, 5), ('burst', burst, 7), ('feather', small, 4), ('gleam', gleam, 4))}
    bake('heaven-beak', {**clips, **{f'plume-{kind}': [(plume, kind, i) for i in range(8)] for kind in 'ab'}})


if __name__ == '__main__':
    main()
