"""Bakes the jaw of the crag-tusk ogre's special (MA10, move 172) into the pixel part pack `magma-tusks`.

    python scripts/vfx/specials/bake_magma_tusks.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  pit               the floor breaks open under the foe: cracks (2), lava in it (3), cools (3); 8
  jaw-b             two tusks of rock as tall as a house, the back of a demon's lower jaw between them: comes up (3), stands
                    with glowing veins (2), white hot (1), the tusks hook inwards (1), cools (2), flies to pieces (4); 13
  jaw-f             the front of the same jaw with its teeth, before the foe: the same 13
  spout             lava that shoots up between the tusks, 200 high: begins (2), stands (4), falls (3); 9
  burst             the blow: tongues of lava, hollow (7)
  lump, drop, ember (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, grown, near_line, rgb, tongue

INK, PITCH, HIDE, FUR, ASH = rgb('150d12', '2b2029', '453640', '63505a', '86707a')
UMBER, BARK, STONE, SAND, PALE = rgb('4c3a38', '7c6152', 'b08d6c', 'dcba90', 'f4dcb8')
HORN, BONE, CREAM, SNOW = rgb('a88a7c', 'd8bfac', 'f8e6d4', 'fffaf0')
RUST, RED, ORANGE, AMBER, YOLK, WHITE = rgb('6c1c14', 'c8340f', 'f4681c', 'ffa62e', 'ffe06a', 'fffbe0')
DARK, ROCK, IVORY = (PITCH, HIDE, FUR, ASH, ASH), (UMBER, BARK, STONE, SAND, PALE), (BARK, HORN, BONE, CREAM, SNOW)
VIEW = np.array(((1, 0, 0), (0, -.8, .6), (0, .6, .8)))  # from x right, y up, z to the viewer: to the screen and its depth
LIGHT = np.array((-.48, -.64, .6))
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)


def over(c, s, ink=INK):
    """Puts one drawing on another with its own dark line."""
    c.put(grown(s.on), ink)
    c.rgb[s.on] = s.rgb[s.on]


def fling(src, q, size, seed, mid, out, drop, floor):
    """A solid thing in pieces: every piece flies its own way, falls to the floor and gets smaller."""
    rng = np.random.default_rng(seed)
    n = 440 // size + 3
    px, py, luck = rng.random((n, n)), rng.random((n, n)), rng.random(n * n)
    gx, gy = (XX // size).astype(int), (YY // size).astype(int)
    near, nxt, who = np.full(XX.shape, 1e9), np.full(XX.shape, 1e9), np.zeros(XX.shape, int)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            ix, iy = np.clip(gx + dx, 0, n - 1), np.clip(gy + dy, 0, n - 1)
            d = np.hypot(XX - (gx + dx + px[iy, ix]) * size, YY - (gy + dy + py[iy, ix]) * size)
            closer = d < near
            nxt, who, near = np.where(closer, near, np.minimum(nxt, d)), np.where(closer, iy * n + ix, who), np.where(closer, d, near)
    solid, c = src.on & (nxt - near > size * 0.5 * q ** 1.4), Canvas()
    for k in np.unique(who[solid]):
        if luck[k] < q * 0.7 - 0.2:
            continue
        ys, xs = np.nonzero(solid & (who == k))
        x, y = xs.mean() - mid[0], ys.mean() - mid[1]
        far = math.hypot(x, y) or 1
        go, up = out * q * (0.6 + 0.7 * luck[k]), 60 * q * (0.5 + luck[k])
        ty = ys + y / far * go * 0.6 - up + drop * q * q
        ty = np.round(ty - max(0, ty.max() - floor)).astype(int)
        tx = np.round(xs + x / far * go).astype(int)
        ok = (tx > 2) & (tx < 437) & (ty > 2) & (ty < 437)
        c.rgb[ty[ok], tx[ok]], c.on[ty[ok], tx[ok]] = src.rgb[ys[ok], xs[ok]], True
    c.ink(INK)
    return c


class Scene:
    """Round solids, seen from above at a slant, in a few flat tones with a dark line where one ends before another."""

    def __init__(self, floor=-1e9):
        self.floor = floor
        self.deep, self.who, self.rgb = np.full(XX.shape, -1e9), np.zeros(XX.shape, int), np.zeros((*XX.shape, 3), np.uint8)

    def egg(self, at, axes, tones, who, paint=None):
        a, m = VIEW @ np.asarray(at, float), np.linalg.inv(VIEW @ np.asarray(axes, float).T)
        reach = np.abs(VIEW @ np.asarray(axes, float).T).max() * 1.75 + 2
        x0, x1, y0, y1 = (int(np.clip(v, 0, 440)) for v in (OX + a[0] - reach, OX + a[0] + reach, OY + a[1] - reach, OY + a[1] + reach))
        if x1 <= x0 or y1 <= y0:
            return
        box = np.s_[y0:y1, x0:x1]
        dx, dy = XX[box] - OX - a[0], YY[box] - OY - a[1]
        k = m[:, 0, None, None] * dx + m[:, 1, None, None] * dy
        g = m[:, 2]
        qa, qb, qc = g @ g, 2 * np.tensordot(g, k, 1), (k * k).sum(0) - 1
        root = qb * qb - 4 * qa * qc
        on = root > 0
        d = (-qb + np.sqrt(np.maximum(root, 0))) / (2 * qa)
        on &= d + a[2] > self.deep[box]
        on &= (d + a[2]) * .6 - (dy + a[1]) * .8 > self.floor  # what is still in the ground is not seen
        q = k + g[:, None, None] * d
        n = np.tensordot(m.T, q, 1)
        lit = np.tensordot(LIGHT, n / (np.linalg.norm(n, axis=0) + 1e-9), 1)
        tone = np.digitize(lit, (-.12, .3, .66, .9))
        colour = np.array(tones)[tone]
        if paint:
            for mask, other in paint(q):
                colour[mask] = np.array(other)[tone[mask]]
        self.deep[box][on], self.who[box][on], self.rgb[box][on] = (d + a[2])[on], who, colour[on]

    def spike(self, at, way, long, r, who, tones, bend=(0, 0, 0), n=11, fat=.8):
        """Balls that get smaller along a bent line; `tones(k)` or one row of tones."""
        at, way, bend = np.asarray(at, float), unit(way), np.asarray(bend, float)
        steps = max(n, int(long / 1.5))
        for j in range(steps):
            k = j / steps
            rr = max(r * (1 - k) ** fat, 1.2)
            self.egg(at + way * long * k + bend * k * k, np.eye(3) * rr, tones(k) if callable(tones) else tones, who)

    def canvas(self):
        c = Canvas()
        on = self.who > 0
        line = np.zeros_like(on)
        for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):
            other, deep = np.roll(self.who, step, axis), np.roll(self.deep, step, axis)
            line |= on & (other > 0) & (other != self.who) & (deep > self.deep + 1.5)
        c.rgb[on], c.on[on] = self.rgb[on], True
        c.put(line, INK)
        c.ink(INK)
        return c


def cells(size, seed):
    """Blocks of rock: the number of each pixel's block, and how far the next one is."""
    rng = np.random.default_rng(seed)
    n = 440 // size + 3
    px, py = .15 + .7 * rng.random((n, n)), .15 + .7 * rng.random((n, n))
    gx, gy = (XX // size).astype(int), (YY // size).astype(int)
    near, nxt, who = np.full(XX.shape, 1e9), np.full(XX.shape, 1e9), np.zeros(XX.shape, int)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            ix, iy = np.clip(gx + dx, 0, n - 1), np.clip(gy + dy, 0, n - 1)
            d = np.hypot(XX - (gx + dx + px[iy, ix]) * size, YY - (gy + dy + py[iy, ix]) * size)
            closer = d < near
            nxt, who, near = np.where(closer, near, np.minimum(nxt, d)), np.where(closer, iy * n + ix, who), np.where(closer, d, near)
    return who, nxt - near


#       sunk, tusks bent, heat of the veins
POSES = ((190, .7, 1), (96, .74, 1), (0, .8, 1), (0, .8, 1), (0, .82, 2), (0, .72, 3), (0, .98, 3), (0, .98, 2), (0, .96, 0))
HOT = ((UMBER, PITCH), (RED, ORANGE), (ORANGE, YOLK), (AMBER, WHITE))


def jaw(front, i):
    s, (sunk, bent, heat) = Scene(-1), POSES[min(i, 8)]
    veined = []
    put = lambda x, y, z, r, tones, who: s.egg((x, y - sunk * .8, z), np.eye(3) * r, tones, who)
    if not front:
        for side in (-1, 1):
            # A tusk: out a little, up, and over to the inside; rock below, ivory at its point.
            x, y, z, a, n, long = side * 112, -14.0, 6.0, -.3, 110, 268
            for k in range(n):
                q = k / n
                r = 38 * (1 - q) ** .74 + 1.5 + 1.8 * math.sin(k * .55) * (q < .6)
                rock = q < .56
                put(x, y, z, r, ROCK if rock else IVORY, (2 if rock else 4) + (side > 0))
                a += bent * (.55 + 1.5 * q) * 1.55 / n
                x, y, z = x - side * math.sin(a) * long / n, y + math.cos(a) * long / n, z + 8 / n
            veined += [2 + (side > 0)]
            for k, (dx, dy, dz, r) in enumerate(((22, 6, 20, 25), (-24, 4, 22, 21), (26, 28, 2, 18), (-20, 30, 12, 15), (4, 8, 34, 23), (30, 4, -14, 20))):  # boulders hold it
                put(side * (112 + dx), dy, 6 + dz, r, DARK if k % 2 else ROCK, 10 + k + (side > 0) * 6)
        for k in range(23):  # the back of the jaw and its molars
            b = math.pi * (k + .5) / 23
            put(math.cos(b) * 98, 6, -math.sin(b) * 54, 17 + 3 * (k % 2), DARK, 30)
        for k in range(6):
            b = math.pi * (k + .8) / 6.6
            x, z = math.cos(b) * 90, -math.sin(b) * 48
            s.spike((x, 12 - sunk * .8, z), (-math.cos(b) * .2, 1, .1), 36 if k % 2 else 28, 13, 31 + k, IVORY, n=9, fat=.6)
    else:
        for k in range(37):  # the lip, thick in the middle like a chin
            b = math.pi * (k + .5) / 37
            put(math.cos(b) * 112, 2, math.sin(b) * 58 + 6, 17 + 5 * math.sin(b) ** 2, DARK, 40)
        for k in range(9):  # plates of stone on it
            b = math.pi * (k + .5) / 9
            o = np.array((math.cos(b) * .9, .1, math.sin(b)))
            s.egg((math.cos(b) * 120, 1 - sunk * .8, math.sin(b) * 66 + 8), np.array((np.cross(unit(o), (0, 1, 0)) * 17, (0, 15, 0), unit(o) * 9)), ROCK, 41 + k)
            veined += [41 + k]
        for k, long in enumerate((30, 25, 36, 24, 24, 36, 25, 30)):  # and its teeth
            b = math.pi * (k + 1.1) / 9.2
            s.spike((math.cos(b) * 100, 14 - sunk * .8, math.sin(b) * 50 + 4), (-math.cos(b) * .3, 1, -.05), long, 10.5, 60 + k, IVORY, n=9, fat=.62)
    c = s.canvas()
    # Veins of lava in the rock.
    who, gap = cells(25, 7)
    rock = np.isin(s.who, veined)
    height = np.clip((OY - YY) / 130, 0, 1)
    wide = (1.2, 2, 2.8, 4)[heat] * (1.15 - .7 * height)
    c.put(rock & (gap < wide + 1.7), INK if heat < 3 else RED)
    c.put(rock & (gap < wide), HOT[heat][0])
    c.put(rock & (gap < wide * .5), HOT[heat][1])
    if heat > 1 and not front and i < 9:  # flames along the outside of the tusks, like its mane
        f, rng = Canvas(), random.Random(i)
        for side in (-1, 1):
            for k in range(4):
                tongue(f, OX + side * (143 - k * 3), OY - 26 - k * 30, -math.pi / 2 + side * (.75 - k * .12), rng.uniform(26, 38) * (.8 + .2 * heat - k * .06), 11, -8 * side, (RED, ORANGE, YOLK) if k % 2 else (HORN, CREAM, SNOW))
        f.ink(INK)
        f.rgb[c.on], f.on[c.on] = c.rgb[c.on], True
        c = f
    if i < 9:  # broken floor
        e, rng = Canvas(), random.Random(3)
        for k in range(26 if front else 8):
            if front:
                b = math.pi * (k + .5) / 26
                x, y = OX + math.cos(b) * 138, OY + math.sin(b) * 50 + 6
            else:
                x, y = OX + (-1 if k < 4 else 1) * (96 + (k % 4) * 19), OY + 13 - 3 * (k % 4)
            up = rng.uniform(8, 16) * (1.5 if i < 2 else 1)
            u = (x - OX) / 140
            e.poly([(x - 9, y + 6), (x - 2 + u * 8, y - up), (x + 9, y + 6)], PITCH if u > .2 else HIDE)
            e.poly([(x - 9, y + 6), (x - 2 + u * 8, y - up), (x - 1, y + 6)], FUR)
        over(c, e)
    c.ink(INK)
    return fling(c, (.14, .38, .64, .9)[i - 9], 30, 5, (OX, OY - 40), 70, 130, OY + (56 if front else 26)) if i > 8 else c


def pit(i):
    c = Canvas()
    grow, heat = (.45, .8, 1, 1, 1, 1, 1, 1)[i], (0, 0, 1, 2, 3, 1, 0, 0)[i]
    dx, dy = XX - OX, (YY - OY - 2) / .46
    d, a = np.hypot(dx, dy), np.arctan2(dy, dx)
    edge = 104 * grow * (1 + .06 * np.sin(a * 7 + 1) + .05 * np.sin(a * 13))
    if i > 1:
        for share, down, tone in ((1.1, 0, FUR), (1.03, 0, HIDE), (.97, 0, INK), (.9, 3, RUST), (.8, 4, (RED, RED, ORANGE, AMBER)[heat]), (.62, 5, (RUST, ORANGE, AMBER, YOLK)[heat]), (.36, 6, (RUST, ORANGE, YOLK, WHITE)[heat])):
            dd = np.hypot(dx, (YY - OY - 2 - down) / .46)
            c.put(dd < edge * share * (1 + .04 * np.sin(a * 5 + i * 1.3) * (share < .85)), tone)
        rng = random.Random(3)
        for k in range(9):  # crusts that swim on it
            b, r = rng.uniform(0, math.tau), rng.uniform(20, 82)
            x, y, w = OX + math.cos(b) * r, OY + 5 + math.sin(b) * r * .46, rng.uniform(8, 15)
            c.poly([(x - w, y), (x - w * .4, y - w * .34), (x + w * .8, y - w * .22), (x + w, y + w * .1), (x, y + w * .4)], PITCH)
            c.poly([(x - w * .7, y - 1), (x - w * .3, y - w * .28), (x + w * .7, y - w * .2), (x, y)], HIDE)
    rng = random.Random(8)
    for k in range(11):  # cracks that run out from it
        b = k / 11 * math.tau + rng.uniform(-.15, .15)
        r0, r1 = (6 if i < 2 else 96), (112 if i < 2 else rng.uniform(116, 140)) * grow
        m = (r0 + r1) / 2
        p = [(OX + math.cos(b + t) * r, OY + 2 + math.sin(b + t) * r * .46) for r, t in ((r0, 0), (m, .09), (r1, -.03))]
        for w, tone in ((5.4 * grow, INK), (2.6 * grow, (RED, ORANGE, RED, ORANGE, AMBER, RED, RUST, RUST)[i])):
            near_line(c, *p[0], *p[1], w, tone)
            near_line(c, *p[1], *p[2], w * .5, tone)
    if i > 5:
        c.on &= shards((i - 5) * .34, 24, 2)
    c.ink(INK)
    return c


def molten(c, blobs, tones=(RUST, RED, ORANGE, AMBER, YOLK, WHITE), shares=(1.16, 1, .82, .62, .42, .22)):
    """Lava: all drops at once in each tone, so that they melt into one body."""
    for share, tone in zip(shares, tones):
        for x, y, r in blobs:
            q = r * share if r > 8.6 or share > .6 else 0
            if q > .8:
                c.dot(x - r * .1, y - r * .12, q + 1, lambda X, Y: np.hypot(X - x + r * .1, Y - y + r * .12) < q, tone)


def spout(i):
    c, rng = Canvas(), random.Random(4)
    tall, fat = (90, 170, 196, 200, 196, 202, 150, 96, 40)[i], (.8, 1, 1.05, 1, 1.05, 1, .74, .5, .34)[i]
    blobs = []
    for k in range(60):  # the column: it swells in waves that run up
        q = k / 59
        wave = math.sin(q * 15 - i * 1.57)
        blobs.append((OX + 4 * math.sin(q * 8 - i * 1.57) * q, OY + 4 - q * tall * .84, (24 - 5 * q + 1.7 * wave) * fat))
    for side in (-1, 1):  # tongues of it leap up beside the column
        for k in range(5 if i < 7 else 2):
            long = (54 + 17 * ((k * 3 + i) % 4)) * (.5 + .5 * fat) * (1 - .07 * k)
            tongue(c, OX + side * (8 + k * 9), OY + 9 - k * .8, -math.pi / 2 + side * (.05 + .13 * k), long, 14, side * 8, (RED, ORANGE, AMBER))
    c.ink(RUST)
    top = OY + 4 - tall * .82
    for k, (side, reach, high, deep) in enumerate(((-1, 34, 22, 40), (1, 40, 26, 58), (-1, 62, 30, 74), (1, 68, 24, 64), (-1, 90, 20, 92), (1, 94, 28, 100), (-1, 12, 26, 6), (1, 16, 18, 10))):
        t1 = (.42, .74, .96, 1, .93, 1, 1, 1, 1)[i]  # its crown falls to both sides in thick ropes
        for j in range(60):
            t = j / 59 * t1
            x = OX + side * reach * t ** .85 * (1 if i < 6 else 1.2)
            y = top - high * math.sin(math.pi * min(1, t * 1.2)) * (tall / 196) + deep * t ** 2.2 * (1 if i < 6 else 1.5)
            blobs.append((x, min(y, OY + 8), (12 - 6.4 * t + 1.5 * math.sin(j * .3 - i * 1.57) + 4.4 * math.exp(-((t - t1) / .05) ** 2)) * fat))
    for k in range(7):  # loose drops
        a = rng.uniform(-2.6, -.5)
        r = (60 + 50 * rng.random()) * (.6 + .4 * min(1, i / 2))
        blobs.append((OX + math.cos(a + i * .11) * r, top + 14 + math.sin(a + i * .11) * r * .7, rng.uniform(4, 7) * fat))
    molten(c, blobs)
    c.on &= YY > 6
    if i > 6:
        c.on &= shards((i - 6) * .24, 26, 3)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(5)
    r = (42, 72, 84, 94, 102, 110, 116)[i]
    for k in range(17):
        a = k / 17 * math.tau + rng.uniform(-.12, .12)
        start = r * (.5 if i < 2 else .58 + .05 * i)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .86, a, r * rng.uniform(.52, .86) * (1 if i < 5 else .6), (20, 21, 16, 13, 9, 6, 3.6)[i], 8 * (1 if k % 2 else -1), (RED, ORANGE, YOLK) if i < 5 else (RUST, RED, ORANGE))
        if i > 1:
            d = start + r * .5
            disc(c, OX + math.cos(a + .1) * d, OY + math.sin(a + .1) * d * .86, (0, 0, 8, 7, 6, 4.4, 3)[i] * rng.uniform(.6, 1.2), ((1, RED), (.7, AMBER), (.36, WHITE)))
    if i < 2:
        disc(c, OX, OY, r * .84, ((1, AMBER), (.78, YOLK), (.54, WHITE)), .9)
    c.ink(INK)
    return c


def lump(i):
    c, a = Canvas(), i * math.pi / 2 + .3
    pts = [(OX + math.cos(a + k * math.tau / 6) * r, OY + math.sin(a + k * math.tau / 6) * r) for k, r in enumerate((15, 11, 16, 12, 15, 10))]
    c.poly(pts, BARK if i % 2 else HIDE)
    lit = sorted(pts, key=lambda p: p[0] + p[1])[:3]
    c.poly([*lit, (OX - 1, OY - 1)], SAND if i % 2 else FUR)
    for k in (3, 5, 1):
        near_line(c, *pts[k], OX, OY, 2, RED)
        near_line(c, *pts[k], OX, OY, 1, YOLK)
    c.ink(INK)
    return c


def drop(i):
    c, r = Canvas(), (9, 8, 6.4, 4.4)[i]
    molten(c, [(OX, OY, r), (OX, OY - r * .9, r * .66), (OX, OY - r * 1.7, r * .34)], (RUST, RED, ORANGE, YOLK), (1.1, .9, .62, .32))
    c.ink(INK)
    return c


def ember(i):
    c, r = Canvas(), (5.6, 4.6, 3.4, 2.3)[i]
    for share, tone in ((1, RED), (.72, AMBER), (.4, WHITE)):
        c.put(np.abs(XX - OX) + np.abs(YY - OY) < r * share * 1.3, tone)
    c.ink(INK)
    return c


def main():
    counts = {'pit': (pit, 8), 'spout': (spout, 9), 'burst': (burst, 7), 'lump': (lump, 4), 'drop': (drop, 4), 'ember': (ember, 4)}
    bake('magma-tusks', {**{name: [(jaw, front, i) for i in range(13)] for name, front in (('jaw-b', False), ('jaw-f', True))}, **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
