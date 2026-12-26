"""Bakes the floor that is shaken like a carpet, for the rock pangolin's special (AW10, move 457), into the part pack `floor-carpet`.

    python scripts/vfx/specials/bake_floor_carpet.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  claw              a paw of rock that reaches over the edge of the floor: breaks out (3), grips (1), pulls up (2), to pieces (3); 9
  row-<way>         a row of slabs across the way to R, DR, D, UR, U: lies (1), is lifted (1), high on lava (1), falls (1), breaks (1); 5
  fist              an arm and a fist of slabs with lava between them, pivot on the floor: folds up (3), stands (1), glows (1), leans
                    back (1), comes down (2), lies (1), to pieces (3); 12
  burst             the blow: slabs and lava thrown out, hollow (7)
  chip, ember       (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, rgb, tongue

INK, COAL, PLUM, DUSK, STONE, ASH = rgb('150e16', '2c2230', '443846', '5e5060', '7c6c7a', 'a2929c')
UMBER, OCHRE, SAND, CREAM, PALE = rgb('6e4420', 'a8742e', 'dca24c', 'f8cc80', 'fff0c4')
BLOOD, RED, ORANGE, AMBER, YOLK, WHITE = rgb('7a1810', 'd23a10', 'ff6a14', 'ffa42c', 'ffe068', 'fffbe0')
ROCK, HORN, LAVA = (COAL, PLUM, DUSK, STONE, ASH), (UMBER, OCHRE, SAND, CREAM, PALE), (RED, ORANGE, AMBER, YOLK, WHITE)
WAYS = {'R': 0, 'DR': 45, 'D': 90, 'UR': -45, 'U': -90}
VIEW = np.array(((1, 0, 0), (0, -.8, .6), (0, .6, .8)))  # from x right, y up, z to the viewer: to the screen and its depth
LIGHT = np.array((-.5, .74, .44))
unit = lambda v: np.asarray(v, float) / (np.linalg.norm(v) or 1)
SEEDS = np.random.default_rng(4).random((9, 7, 7, 2))


def cracks(x, y, seed, wide):
    """Lines between the cells of a stone face; x, y in the measure of the picture, `wide` too."""
    x, y, best = x / 23 + 3.5, y / 23 + 3.5, []
    for m in range(7):
        for n in range(7):
            a, b = SEEDS[seed % 9][m, n]
            best.append(np.hypot(x - m - a, y - n - b))
    d = np.partition(np.array(best), 1, 0)
    return d[1] - d[0] < wide / 11


class Scene:
    """Solid stones, seen from above at a slant, in flat tones with a dark line where one ends before another."""

    def __init__(self, floor=-1e9):
        self.floor = floor
        self.deep, self.who, self.rgb, self.count = np.full(XX.shape, -1e9), np.zeros(XX.shape, int), np.zeros((*XX.shape, 3), np.uint8), 0

    def face(self, at, a, b, tones, who, seed=0, hot=0, lines=LAVA, corner=None):
        """A flat face `at` +- a +- b (`corner`: only a triangle with its point at +b)."""
        n = unit(np.cross(a, b))
        n = n if VIEW[2] @ n > 0 else -n
        if VIEW[2] @ n < .02:
            return
        p, pa, pb = VIEW @ at, VIEW @ a, VIEW @ b
        det = pa[0] * pb[1] - pa[1] * pb[0]
        if abs(det) < 1e-6:
            return
        rx, ry = abs(pa[0]) + abs(pb[0]) + 2, abs(pa[1]) + abs(pb[1]) + 2
        x0, x1, y0, y1 = (int(np.clip(v, 0, 440)) for v in (OX + p[0] - rx, OX + p[0] + rx, OY + p[1] - ry, OY + p[1] + ry))
        if x1 <= x0 or y1 <= y0:
            return
        box = np.s_[y0:y1, x0:x1]
        dx, dy = XX[box] - OX - p[0], YY[box] - OY - p[1]
        u, v = (dx * pb[1] - dy * pb[0]) / det, (dy * pa[0] - dx * pa[1]) / det
        deep = p[2] + u * pa[2] + v * pb[2]
        on = (np.abs(v) <= 1) & (np.abs(u) <= (1 if corner is None else (1 - v) / 2)) & (deep > self.deep[box])
        on &= deep * .6 - (dy + p[1]) * .8 > self.floor
        tone = int(np.digitize(n @ LIGHT, (.12, .42, .66, .9)))
        colour = np.empty((*u.shape, 3), np.uint8)
        colour[:] = tones[min(tone, 3)]
        colour[(u + v * .6 > .9)] = tones[max(0, min(tone, 3) - 1)]
        edge = (u * a[0] < 0) & (np.abs(u) > 1 - 3 / max(6, np.linalg.norm(a))) | (np.abs(v) > 1 - 3 / max(6, np.linalg.norm(b))) & (v * pb[1] < 0)
        if corner is None:
            colour[edge] = tones[min(4, tone + 1)]
            if hot:
                la, lb = np.linalg.norm(a), np.linalg.norm(b)
                colour[cracks(u * la, v * lb, seed, (1.8, 2.1, 2.6)[hot - 1])] = BLOOD if hot < 3 else RED
                colour[cracks(u * la, v * lb, seed, (.8, 1, 1.4)[hot - 1])] = lines[hot]
        else:
            colour[u < -.12 * (1 - v)] = tones[min(4, tone + 1)]
        self.deep[box][on], self.who[box][on], self.rgb[box][on] = deep[on], who, colour[on]

    def block(self, at, a, b, h, tones=ROCK, hot=0, who=None):
        """A box from its middle and its three half sides."""
        self.count += 1
        who = who or self.count
        at, a, b, h = (np.asarray(v, float) for v in (at, a, b, h))
        for k, (n, p, q) in enumerate(((a, b, h), (b, a, h), (h, a, b))):
            for s in (-1, 1):
                self.face(at + n * s, p, q, tones, who, self.count + k * 2, hot)

    def thorn(self, at, way, long, wide, side, tones=HORN):
        """A pointed plate of horn: a pyramid."""
        self.count += 1
        at, way = np.asarray(at, float), unit(way)
        s = unit(np.cross(way, side)) * wide
        t = unit(np.cross(way, s)) * wide * .7
        tip = at + way * long
        for k in range(4):
            a, b = ((s, t), (t, -s), (-s, -t), (-t, s))[k]
            foot = at + (a + b) / 2
            self.face((foot + tip) / 2, (a - b) / 2, (tip - foot) / 2, tones, self.count, corner=True)

    def canvas(self, c=None):
        c = c or Canvas()
        on = self.who > 0
        line = np.zeros_like(on)
        for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):
            other, deep = np.roll(self.who, step, axis), np.roll(self.deep, step, axis)
            line |= on & (other > 0) & (other != self.who) & (deep > self.deep + .4)
        c.rgb[on], c.on[on] = self.rgb[on], True
        c.put(line, INK)
        c.ink(INK)
        return c


def spin(axis, a):
    x, y, z = unit(axis)
    k = np.array(((0, -z, y), (z, 0, -x), (-y, x, 0)))
    return np.eye(3) + math.sin(a) * k + (1 - math.cos(a)) * k @ k


def broken_floor(c, wide, y0, seed, hot=True):
    for k in range(13):
        u = (k / 12 - .5) * 2
        x, y, up = OX + u * wide, y0 + 13 * (1 - u * u), (12, 23, 16, 19)[(k * 3 + seed) % 4]
        c.poly([(x - 11, y + 7), (x - 3 + u * 8, y - up), (x + 11, y + 6)], PLUM)
        c.poly([(x - 11, y + 7), (x - 3 + u * 8, y - up), (x - 1, y + 6)], STONE)
        if hot and k % 2:
            c.poly([(x + 2, y + 8), (x + 5, y - up * .4), (x + 9, y + 7)], ORANGE)
    c.ink(INK)


def claw(i):
    """The paw comes up behind the edge, bends over it, and its claws are driven into the slab before it."""
    s = Scene(-1)
    sunk, pull = (74, 34, 0, 0, -10, -18, -8, -4, 0)[i], (0, 0, 0, 0, .1, .2, .1, 0, 0)[i]
    hot = 2 if i in (4, 5) else 1
    X, R = np.array((1.0, 0, 0)), spin((1, 0, 0), -pull)
    at = lambda x, y, z: R @ np.array((x, y, z)) + np.array((0, -sunk, 0))
    turn = lambda x, y, z: R @ np.array((x, y, z), float)
    for k, (y, z, w, h, d, r) in enumerate(((8, -34, 32, 17, 24, .12), (38, -34, 29, 16, 22, -.1), (64, -26, 33, 13, 23, .08))):
        q = spin((0, 1, 0), r) @ spin((1, 0, 0), .16 * k)
        s.block(at(0, y, z), R @ q @ (w, 0, 0), R @ q @ (0, h, 0), R @ q @ (0, 0, d), hot=hot)
        s.thorn(at(0, y + 4, z - d), turn(0, .7, -.7), 30, 11, X)
    s.block(at(0, 78, 0), turn(46, 0, 0), turn(0, 14, -4), turn(0, 6, 26), hot=hot)
    for b in (-1, 1):
        s.thorn(at(b * 40, 88, -8), turn(b * .5, .8, -.4), 34, 12, turn(0, 0, 1))
        s.thorn(at(b * 14, 93, -10), turn(b * .1, .9, -.4), 38, 12, X)
    for k, x in enumerate((-37, -12.5, 12.5, 37)):
        out = x * .1
        s.block(at(x + out, 66, 32), turn(10.5, 0, 0), turn(0, 12, 5), turn(0, -7, 13), hot=hot)
        s.block(at(x + out * 1.6, 42, 46), turn(9.6, 0, 0), turn(0, 15, -2), turn(0, 1, 9), hot=0)
        s.thorn(at(x + out * 1.8, 30, 48), turn(out * .02, -1, .16), 46, 14, X)
    c = s.canvas()
    broken_floor(c, 60, OY + 25, 1)
    if i > 5:
        c.on &= shards((i - 5) * .26, 26, 3)
        c.ink(INK)
    return c


def row(way, i):
    a = math.radians(WAYS[way])
    F, S, Y = np.array((math.cos(a), 0, math.sin(a))), np.array((-math.sin(a), 0, math.cos(a))), np.array((0, 1.0, 0))
    lift, tilt = (0, 26, 66, 30, 0)[i], (0, .38, 0, -.42, 0)[i]
    c, s, rng = Canvas(), Scene(-13), random.Random(3)
    if lift:  # the lava that carries it
        glow = Scene(-1)
        glow.block(Y * lift * .42, S * 72, F * 13, Y * lift * .5, LAVA)
        glow.canvas(c)
        for k in range(12):
            u = (k + .5) / 6 - 1
            x, y = OX + (S * u * 74)[0] + F[0] * 4, OY + (S * u * 74)[2] * .6 + F[2] * 3 + 4
            tongue(c, x, y, -math.pi / 2 + rng.uniform(-.2, .2), lift * rng.uniform(.6, .95) + 8, 8, 5 * (1 if k % 2 else -1), (RED, ORANGE, YOLK))
        c.ink(BLOOD)
    q = spin(S, tilt)
    for k in range(4):
        u, h = (k - 1.5) * 39, rng.uniform(-3, 3) if i else rng.uniform(-1, 1)
        r = q @ spin((0, 1, 0), rng.uniform(-.07, .07)) @ spin(F, rng.uniform(-.09, .09) if lift else 0)
        s.block(S * u + Y * (lift + h - 4) + F * rng.uniform(-3, 3), r @ S * 18.4, r @ F * (17.5 + rng.uniform(-1.5, 1.5)), r @ Y * 7.5, hot=(1, 1, 2, 1, 1)[i])
        if lift and k in (0, 3):
            s.thorn(S * u + Y * (lift + 6), Y + S * (.4 if k else -.4), 24, 10, F)
    s.canvas(c)
    if i == 4:
        c.on &= shards(.42, 20, 5)
        c.ink(INK)
    return c


PITCH = (0, 0, 0, 0, 0, -22, 30, 62, 90, 90, 90, 90)


def fist(i):
    s, X, K = Scene(-2), np.array((1.0, 0, 0)), 1.18
    p = math.radians(PITCH[i])
    F, N = np.array((0, math.cos(p), math.sin(p))), np.array((0, -math.sin(p), math.cos(p)))
    lift = np.array((0, 34 * max(0, math.sin(p)), 0)) + (F * -14 if i < 2 else 0)
    hot, loose = (2, 2, 2, 1, 3, 3, 3, 3, 2, 1, 1, 1)[i], (1.25, 1.2, 1.12, 1, 1, 1, 1, 1, 1, 1, 1, 1)[i]
    at = lambda x, f, n: (X * x + F * f + N * n) * K * loose + lift
    v = lambda x, f, n: (X * x + F * f + N * n) * K
    core = LAVA if hot > 2 else (RED, RED, ORANGE, AMBER, YOLK)
    # The arm: slabs in a pile, lava between them.
    for k in range(5 if i else 2):
        r = spin(F, (.16, -.2, .1, -.14, .2)[k]) @ spin(N, (.05, -.06, .07, -.04, .03)[k])
        w = (38, 33, 31, 29, 33)[k]
        s.block(at((2, -3, 3, -2, 1)[k], 9 + k * 20, 0), r @ v(w, 0, 0), r @ v(0, 8, 0), r @ v(0, 0, w * .76), hot=hot)
        if i > 1 or k < (1, 4)[i]:
            s.block(at(0, 19 + k * 20, 0), v(22, 0, 0), v(0, 4, 0), v(0, 0, 18), core)
        if k in (1, 3):
            for b in (-1, 1):
                s.thorn(at(b * w * .9, 9 + k * 20, -4), v(b, .55, -.2), 30, 11, N)
    if i > 1:
        s.block(at(0, 126, -5), v(47, 0, 0), v(0, 22, 0), v(0, 0, 25), hot=hot)
        s.block(at(0, 126, 21), v(41, 0, 0), v(0, 19, 0), v(0, 0, 5), core)
        for k, x in enumerate((-37.5, -12.5, 12.5, 37.5)):
            up = (0, 5, 4, -2)[k]
            s.block(at(x, 148 + up, 13), v(11.3, 0, 0), v(0, 11, 2), v(0, -2, 21), hot=hot)
            s.block(at(x, 128 + up, 37), v(11.3, 0, 0), v(0, 19, 0), v(0, 0, 9), hot=hot if k % 2 else 0)
            s.block(at(x, 108 + up, 30), v(10.5, 0, 0), v(0, 6, 0), v(0, 0, 13), hot=0)
            s.thorn(at(x, 158 + up, 6), v(x * .004, 1, -.1), 30, 12, X)
        s.block(at(-14, 111, 47), spin(N, -.24) @ v(28, 0, 0), spin(N, -.24) @ v(0, 9, 0), v(0, 0, 8), hot=hot)
        s.thorn(at(12, 105, 47), v(1, -.24, .1), 20, 11, N)
    c = Canvas()
    if i == 4 or i == 5:  # it burns round the knuckles
        rng, back = random.Random(i), at(0, 140, 0)
        x0, y0 = OX, OY + (VIEW @ back)[1]
        for k in range(12):
            a = math.pi * (1.02 + .96 * (k + .5) / 12)
            tongue(c, x0 + math.cos(a) * 50, y0 + math.sin(a) * 40, a * .5 - math.pi * .25, rng.uniform(34, 54), 12, 8 * (1 if k % 2 else -1), (RED, ORANGE, YOLK))
        c.ink(BLOOD)
    s.canvas(c)
    if i < 7:
        broken_floor(c, 62, OY + 12, 2)
    if i > 8:
        c.on &= shards((i - 8) * .26, 30, 7)
        c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(12)
    r = (46, 78, 92, 104, 114, 121, 126)[i]
    for k in range(16):
        a = k / 16 * math.tau + rng.uniform(-.1, .1)
        start = r * (.25 if i < 2 else .54 + .06 * i)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .84, a, r * rng.uniform(.5, .8) * (1 if i < 4 else .7), (19, 19, 16, 12, 9, 6, 3)[i], 8 * (1 if k % 2 else -1), (RED, ORANGE, YOLK) if i < 5 else (BLOOD, RED, ORANGE))
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .86)
        jag = .76 + .24 * np.abs((a / math.tau * 10) % 1 - .5) * 2
        for share, tone in ((.86, AMBER), (.66, YOLK), (.46, WHITE)):
            c.put(d < r * share * jag, tone)
    c.ink(BLOOD)
    s = Scene()
    for k in range(9):
        a = (k + .5) / 9 * math.tau + rng.uniform(-.12, .12)
        d, big = r * rng.uniform(.74, 1.02), rng.uniform(10, 17) * (.8, 1, 1, .94, .8, .62, .42)[i]
        q = spin((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1)), rng.uniform(0, 3) + i * .5)
        s.block((math.cos(a) * d, -math.sin(a) * d * .86 / .8, 0), q @ (big, 0, 0), q @ (0, big * .8, 0), q @ (0, 0, big * .42), hot=2 if i < 5 else 1)
    s.canvas(c)
    return c


def chip(i):
    s, q = Scene(), spin((.4, .5, .8), i * 1.3 + .4)
    s.block((0, 0, 0), q @ (8.5, 0, 0), q @ (0, 6.5, 0), q @ (0, 0, 4))
    return s.canvas()


def ember(i):
    c, r = Canvas(), (6, 5, 3.8, 2.6)[i]
    for share, tone in ((1, RED), (.72, AMBER), (.4, WHITE)):
        c.put(np.abs(XX - OX) + np.abs(YY - OY) < r * share * 1.3, tone)
    c.ink(INK)
    return c


def main():
    clips = {'claw': [(claw, i) for i in range(9)], **{f'row-{way}': [(row, way, i) for i in range(5)] for way in WAYS}}
    for name, maker, n in (('fist', fist, 12), ('burst', burst, 7), ('chip', chip, 4), ('ember', ember, 4)):
        clips[name] = [(maker, i) for i in range(n)]
    bake('floor-carpet', clips)


if __name__ == '__main__':
    main()
